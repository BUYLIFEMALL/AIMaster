// 게시용 MP4 머리 검사 — 순수 함수(2026-11-24, CC-SNS-01, Master msg_951de1819573 ①).
// 설계: docs/analysis-ai-influencer-20261118/PLAN6_SUPPLEMENT_20261119.md §3-1(검수 P2·P3 반영판).
// 브라우저(Blob 앞부분)·서버(앞 범위 읽기)가 같은 함수를 쓴다. 이 파일은 바이트를 받기만 하고 네트워크·파일을 열지 않는다.
// 원칙: 상자를 못 찾거나 규격을 벗어나면 추측으로 통과시키지 않고 "unknown"(불합격)으로 둔다.

export type Mp4Audio = "aac" | "opus" | "none" | "unknown";
export type Mp4Destination = "reels" | "threads" | "youtube";
export type Mp4HeadResult = { audio: Mp4Audio; moovBeforeMdat: boolean; durationSec?: number };

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const UNKNOWN: Mp4HeadResult = { audio: "unknown", moovBeforeMdat: false };

class Bad extends Error {}

type Box = { type: string; start: number; content: number; end: number };

function type4(b: Uint8Array, at: number): string {
  return String.fromCharCode(b[at], b[at + 1], b[at + 2], b[at + 3]);
}

/**
 * at 위치의 상자 머리를 읽는다. 머리가 읽은 바이트 안에 없으면 null(더 읽지 못함).
 * parentEnd = 부모 범위 끝(최상위는 실제 파일 크기), topLevel이면 size=0을 「파일 끝까지」로 허용.
 */
function readBox(b: Uint8Array, view: DataView, at: number, parentEnd: number, topLevel: boolean): Box | null {
  if (at + 8 > b.length) return null;
  const size32 = view.getUint32(at);
  const type = type4(b, at + 4);
  let header = 8;
  let end: number;
  if (size32 === 1) {
    if (at + 16 > b.length) return null;
    const large = view.getBigUint64(at + 8);
    if (large > MAX_SAFE || large < BigInt(16)) throw new Bad("largesize");
    header = 16;
    end = at + Number(large);
  } else if (size32 === 0) {
    if (!topLevel) throw new Bad("size0 in child");
    end = parentEnd;
  } else {
    if (size32 < 8) throw new Bad("size<8");
    end = at + size32;
  }
  if (end > parentEnd) throw new Bad("past parent");
  return { type, start: at, content: at + header, end };
}

/** 부모 내용 범위의 자식 상자들(부모는 읽은 바이트 안에 다 들어 있어야 한다) */
function children(b: Uint8Array, view: DataView, parent: Box): Box[] {
  const out: Box[] = [];
  let at = parent.content;
  while (at < parent.end) {
    const box = readBox(b, view, at, parent.end, false);
    if (!box) throw new Bad("child header cut");
    out.push(box);
    at = box.end;
  }
  return out;
}

const child = (b: Uint8Array, view: DataView, parent: Box, type: string) => children(b, view, parent).find((c) => c.type === type);

/** mvhd → 길이(초). 알 수 없으면 undefined */
function durationOf(view: DataView, mvhd: Box): number | undefined {
  const c = mvhd.content;
  const len = mvhd.end - c;
  if (len < 4) return undefined;
  const version = view.getUint8(c);
  let timescale: number;
  let duration: bigint;
  if (version === 0) {
    if (len < 20) return undefined;
    timescale = view.getUint32(c + 12);
    const d = view.getUint32(c + 16);
    if (d === 0xffffffff) return undefined;
    duration = BigInt(d);
  } else if (version === 1) {
    if (len < 32) return undefined;
    timescale = view.getUint32(c + 20);
    duration = view.getBigUint64(c + 24);
    if (duration === BigInt("0xffffffffffffffff") || duration > MAX_SAFE) return undefined;
  } else {
    return undefined;
  }
  if (timescale === 0) return undefined;
  return Number(duration) / timescale;
}

/** 트랙 하나의 소리 형식. 소리 트랙이 아니면 null */
function trackAudio(b: Uint8Array, view: DataView, trak: Box): Mp4Audio | null {
  const mdia = child(b, view, trak, "mdia");
  if (!mdia) return "unknown";
  const kids = children(b, view, mdia);
  const hdlr = kids.find((k) => k.type === "hdlr");
  if (!hdlr || hdlr.end - hdlr.content < 12) return "unknown";
  if (type4(b, hdlr.content + 8) !== "soun") return null;
  const minf = kids.find((k) => k.type === "minf");
  const stbl = minf && child(b, view, minf, "stbl");
  const stsd = stbl && child(b, view, stbl, "stsd");
  if (!stsd || stsd.end - stsd.content < 16) return "unknown";
  if (view.getUint32(stsd.content + 4) < 1) return "unknown";
  // 첫 항목 상자의 선언 크기가 8 이상이고 stsd 경계 안이어야 한다(2026-11-24 Mac 검수 반례 — 넘으면 형식을 믿지 않음)
  const entryStart = stsd.content + 8;
  const entrySize = view.getUint32(entryStart);
  if (entrySize < 8 || entryStart + entrySize > stsd.end) return "unknown";
  const entry = type4(b, stsd.content + 12);
  return entry === "mp4a" ? "aac" : entry === "Opus" ? "opus" : "unknown";
}

/** 여러 소리 트랙 중 가장 엄격한 쪽(unknown > opus > aac). 소리 트랙이 없으면 none */
function worst(list: Mp4Audio[]): Mp4Audio {
  if (list.length === 0) return "none";
  if (list.includes("unknown")) return "unknown";
  if (list.includes("opus")) return "opus";
  return "aac";
}

/**
 * MP4 앞부분 바이트를 읽어 소리 형식·목차 위치·길이를 돌려준다.
 * bytes = 읽은 앞부분, totalSize = 실제 파일 전체 크기(Blob.size 또는 Content-Range 전체 길이) — 둘은 따로 받는다.
 * 읽은 범위를 넘는 상자(mdat 등)는 크기만 알고 내용은 읽지 않는다.
 */
export function inspectMp4Head(bytes: Uint8Array, totalSize: number): Mp4HeadResult {
  if (!Number.isSafeInteger(totalSize) || totalSize < bytes.length || bytes.length < 8) return UNKNOWN;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    let at = 0;
    let moov: Box | null = null;
    let seenMdat = false;
    let moovFirst = false; // mdat보다 moov를 먼저 만났는가
    let moovBeforeMdat = false; // 그리고 moov 뒤에서 실제 mdat 머리를 확인했는가(2026-11-24 Mac 검수 반례 — mdat 없음은 거짓)
    while (at < totalSize) {
      const box = readBox(bytes, view, at, totalSize, true);
      if (!box) break; // 읽은 범위 끝 — 더 읽지 않음
      if (box.type === "moof") return UNKNOWN; // 조각 MP4는 게시 경로에서 쓰지 않음
      if (box.type === "moov") {
        if (box.end > bytes.length) return UNKNOWN; // 목차가 읽은 범위 밖으로 잘림
        if (!seenMdat) moovFirst = true;
        moov = box;
      } else if (box.type === "mdat") {
        seenMdat = true;
        if (moov) {
          moovBeforeMdat = moovFirst;
          break; // 목차를 다 읽고 mdat 머리까지 확인 — mdat 내용은 읽지 않는다
        }
      }
      at = box.end;
    }
    if (!moov) return { ...UNKNOWN, moovBeforeMdat: false };
    const kids = children(bytes, view, moov);
    const mvhd = kids.find((k) => k.type === "mvhd");
    const durationSec = mvhd ? durationOf(view, mvhd) : undefined;
    const audios = kids.filter((k) => k.type === "trak").map((t) => trackAudio(bytes, view, t)).filter((a): a is Mp4Audio => a !== null);
    const result: Mp4HeadResult = { audio: worst(audios), moovBeforeMdat };
    if (durationSec !== undefined) result.durationSec = durationSec;
    return result;
  } catch (e) {
    if (e instanceof Bad || e instanceof RangeError) return UNKNOWN;
    throw e;
  }
}

/** 목적지별 소리 판정표: 릴스·쓰레드가 있으면 AAC만(소리 없음은 [미확인] 통과), 유튜브만이면 AAC·Opus. unknown·목적지 없음은 불합격 */
export function audioOkFor(audio: Mp4Audio, destinations: readonly Mp4Destination[]): boolean {
  if (destinations.length === 0 || audio === "unknown") return false;
  const strict = destinations.includes("reels") || destinations.includes("threads");
  if (audio === "opus") return !strict;
  return true; // aac, none
}
