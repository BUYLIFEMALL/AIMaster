// PLAN6 §3-1 게시용 MP4 머리 검사 — 순수 파서·목적지별 판정 국소 시험(2026-11-24, CC-SNS-01, Master msg_951de1819573 ①).
// 합성 바이트만 쓴다. 실제 파일·업로드·HTTP Range·외부 API 0.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const M = await import("../src/lib/mp4Inspect.ts").catch(() => ({}));

// ---------- 합성 상자 만들기 ----------
const enc = new TextEncoder();
const cat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0); const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v); return b; };
const u64 = (v) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v)); return b; };
const box = (type, ...kids) => { const body = cat(...kids); return cat(u32(8 + body.length), enc.encode(type), body); };
const bigBox = (type, ...kids) => { const body = cat(...kids); return cat(u32(1), enc.encode(type), u64(16 + body.length), body); };
const zeros = (n) => new Uint8Array(n);

const mvhd0 = (timescale, duration) => box("mvhd", new Uint8Array([0, 0, 0, 0]), zeros(8), u32(timescale), u32(duration), zeros(80));
const mvhd1 = (timescale, duration) => box("mvhd", new Uint8Array([1, 0, 0, 0]), zeros(16), u32(timescale), u64(duration), zeros(80));
const hdlr = (kind) => box("hdlr", zeros(4), zeros(4), enc.encode(kind), zeros(12), new Uint8Array([0]));
const stsd = (entry) => box("stsd", zeros(4), u32(1), box(entry, zeros(28)));
const trak = (kind, entry) => box("trak", box("tkhd", zeros(84)), box("mdia", box("mdhd", zeros(24)), hdlr(kind), box("minf", box("stbl", stsd(entry)))));
const moov = (...traks) => box("moov", mvhd0(1000, 12_000), ...traks);
const ftyp = box("ftyp", enc.encode("isom"), zeros(4), enc.encode("isommp41"));
const mdatHead = (len) => cat(u32(8 + len), enc.encode("mdat")); // 내용은 읽지 않으므로 머리만

/** 목차 앞 파일: [ftyp][moov][mdat 머리 + len 바이트]. 반환: 읽은 앞부분 bytes와 전체 크기 */
function file(moovBox, mdatLen = 64) {
  const head = cat(ftyp, moovBox, mdatHead(mdatLen));
  return { bytes: head, total: head.length + mdatLen };
}
const video = trak("vide", "avc1");

// ---------- 기본 5종 ----------
test("AAC 소리 + 목차 앞 → aac, moovBeforeMdat, 길이 12초", () => {
  const f = file(moov(video, trak("soun", "mp4a")));
  assert.deepEqual(M.inspectMp4Head(f.bytes, f.total), { audio: "aac", moovBeforeMdat: true, durationSec: 12 });
});

test("Opus 소리 → opus", () => {
  const f = file(moov(video, trak("soun", "Opus")));
  assert.equal(M.inspectMp4Head(f.bytes, f.total).audio, "opus");
});

test("소리 트랙 없음 → none", () => {
  const f = file(moov(video));
  assert.equal(M.inspectMp4Head(f.bytes, f.total).audio, "none");
});

test("목차 뒤 파일(mdat가 앞, moov가 앞 범위 밖) → unknown·moovBeforeMdat false", () => {
  const len = 5000;
  const bytes = cat(ftyp, mdatHead(len), zeros(100)); // 앞부분만 읽음 — moov 머리를 못 찾음
  const r = M.inspectMp4Head(bytes, ftyp.length + 8 + len + 300);
  assert.equal(r.audio, "unknown");
  assert.equal(r.moovBeforeMdat, false);
});

test("잘린 파일(moov가 읽은 범위 밖으로 잘림) → unknown", () => {
  const f = file(moov(video, trak("soun", "mp4a")));
  const cut = f.bytes.slice(0, ftyp.length + 40);
  assert.equal(M.inspectMp4Head(cut, f.total).audio, "unknown");
});

// ---------- 경계(2026-11-24 검수 반영) ----------
test("size=1 + largesize<16 → unknown", () => {
  const bad = cat(u32(1), enc.encode("free"), u64(12));
  const bytes = cat(ftyp, bad, moov(video, trak("soun", "mp4a")));
  assert.equal(M.inspectMp4Head(bytes, bytes.length).audio, "unknown");
});

test("largesize가 2^53−1을 넘음 → unknown", () => {
  const bad = cat(u32(1), enc.encode("free"), u64(2n ** 53n + 10n));
  const bytes = cat(ftyp, bad);
  assert.equal(M.inspectMp4Head(bytes, Number.MAX_SAFE_INTEGER).audio, "unknown");
});

test("largesize를 쓴 정상 상자는 건너뛰고 계속 읽는다", () => {
  const head = cat(ftyp, bigBox("free", zeros(10)), moov(video, trak("soun", "mp4a")), mdatHead(32));
  assert.equal(M.inspectMp4Head(head, head.length + 32).audio, "aac");
});

test("moov 안 자식 상자 size=0 → unknown", () => {
  const z = cat(u32(0), enc.encode("udta"));
  const bad = box("moov", mvhd0(1000, 1000), video, z);
  const f = file(bad);
  assert.equal(M.inspectMp4Head(f.bytes, f.total).audio, "unknown");
});

test("최상위 size=0(마지막 mdat, 파일 끝까지)은 허용", () => {
  const head = cat(ftyp, moov(video, trak("soun", "mp4a")), u32(0), enc.encode("mdat"));
  const r = M.inspectMp4Head(head, head.length + 9999);
  assert.equal(r.audio, "aac");
  assert.equal(r.moovBeforeMdat, true);
});

test("size<8(1·0 아님) → unknown", () => {
  const bytes = cat(ftyp, u32(4), enc.encode("free"));
  assert.equal(M.inspectMp4Head(bytes, bytes.length).audio, "unknown");
});

test("상자 끝이 부모 범위(전체 크기)를 넘으면 unknown", () => {
  const f = file(moov(video, trak("soun", "mp4a")), 64);
  assert.equal(M.inspectMp4Head(f.bytes, f.total - 10).audio, "unknown", "mdat 끝 > 전체 크기");
});

test("mvhd version 0·1 각각의 timescale·duration 위치", () => {
  const v0 = file(box("moov", mvhd0(600, 1800), video));
  assert.equal(M.inspectMp4Head(v0.bytes, v0.total).durationSec, 3);
  const v1 = file(box("moov", mvhd1(90000, 90000 * 7), video));
  assert.equal(M.inspectMp4Head(v1.bytes, v1.total).durationSec, 7);
});

test("timescale=0·길이 모름(모든 비트 1)·안전 정수 초과 → 길이 비움", () => {
  for (const m of [mvhd0(0, 100), mvhd0(1000, 0xffffffff), mvhd1(1000, 2n ** 64n - 1n), mvhd1(1000, 2n ** 53n + 5n)]) {
    const f = file(box("moov", m, video));
    const r = M.inspectMp4Head(f.bytes, f.total);
    assert.equal(r.durationSec, undefined);
  }
});

test("mvhd 다른 version 값 → 길이 비움", () => {
  const bad = box("mvhd", new Uint8Array([2, 0, 0, 0]), zeros(100));
  const f = file(box("moov", bad, video));
  assert.equal(M.inspectMp4Head(f.bytes, f.total).durationSec, undefined);
});

test("앞 2MB만 읽은 정상 파일: 뒤 mdat가 수십 MB여도 합격(totalSize 사용)", () => {
  const big = 40 * 1024 * 1024;
  const f = file(moov(video, trak("soun", "mp4a")), big);
  assert.equal(f.bytes.length < 2 * 1024 * 1024, true);
  const r = M.inspectMp4Head(f.bytes, f.total);
  assert.equal(r.audio, "aac");
  assert.equal(r.moovBeforeMdat, true);
});

test("소리 트랙 2개 중 하나가 Opus → opus(릴스·쓰레드 불합격, 유튜브 합격)", () => {
  const f = file(moov(video, trak("soun", "mp4a"), trak("soun", "Opus")));
  const r = M.inspectMp4Head(f.bytes, f.total);
  assert.equal(r.audio, "opus");
  assert.equal(M.audioOkFor(r.audio, ["reels"]), false);
  assert.equal(M.audioOkFor(r.audio, ["youtube"]), true);
});

test("소리 트랙이 알 수 없는 형식 → unknown", () => {
  const f = file(moov(video, trak("soun", "ac-3")));
  assert.equal(M.inspectMp4Head(f.bytes, f.total).audio, "unknown");
});

test("조각 MP4(moof) → unknown", () => {
  const bytes = cat(ftyp, moov(video, trak("soun", "mp4a")), box("moof", zeros(8)), mdatHead(10));
  assert.equal(M.inspectMp4Head(bytes, bytes.length + 10).audio, "unknown");
});

test("빈 입력·이상한 크기 → unknown(던지지 않음)", () => {
  assert.equal(M.inspectMp4Head(new Uint8Array(0), 0).audio, "unknown");
  assert.equal(M.inspectMp4Head(new Uint8Array(3), 3).audio, "unknown");
  assert.equal(M.inspectMp4Head(ftyp, -1).audio, "unknown");
});

// ---------- 목적지별 판정표 4행 × 2열 ----------
test("목적지별 소리 판정표", () => {
  const strict = ["reels", "youtube"];
  const yt = ["youtube"];
  const table = { aac: [true, true], opus: [false, true], none: [true, true], unknown: [false, false] };
  for (const [audio, [s, y]] of Object.entries(table)) {
    assert.equal(M.audioOkFor(audio, strict), s, `${audio} 릴스·쓰레드 포함`);
    assert.equal(M.audioOkFor(audio, yt), y, `${audio} 유튜브만`);
  }
  assert.equal(M.audioOkFor("aac", ["threads"]), true);
  assert.equal(M.audioOkFor("opus", ["threads"]), false);
  assert.equal(M.audioOkFor("aac", []), false, "목적지가 없으면 불합격");
});

// ---------- 실제 앱이 쓰는 mp4-muxer로 만든 파일(가짜 코덱 데이터, 상자 구조는 실물) ----------
const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
function muxed(codec, fastStart) {
  const target = new ArrayBufferTarget();
  const mux = new Muxer({ target, fastStart, video: { codec: "avc", width: 64, height: 64 }, audio: { codec, numberOfChannels: 2, sampleRate: 48000 } });
  for (let i = 0; i < 30; i++) mux.addVideoChunkRaw(new Uint8Array(200), i === 0 ? "key" : "delta", i * 33333, 33333,
    i === 0 ? { decoderConfig: { codec: "avc1.42001f", codedWidth: 64, codedHeight: 64, description: new Uint8Array([1, 66, 0, 31, 255, 225, 0, 0]) } } : undefined);
  for (let i = 0; i < 47; i++) mux.addAudioChunkRaw(new Uint8Array(50), "key", i * 21333, 21333,
    i === 0 ? { decoderConfig: { codec: codec === "aac" ? "mp4a.40.2" : "opus", numberOfChannels: 2, sampleRate: 48000, description: codec === "aac" ? new Uint8Array([17, 144]) : undefined } } : undefined);
  mux.finalize();
  return new Uint8Array(target.buffer);
}

test("mp4-muxer 실물 구조: 게시용(fastStart in-memory) AAC → aac·목차 앞·길이 약 1초", () => {
  const b = muxed("aac", "in-memory");
  const r = M.inspectMp4Head(b, b.length);
  assert.equal(r.audio, "aac");
  assert.equal(r.moovBeforeMdat, true);
  assert.ok(r.durationSec > 0.9 && r.durationSec < 1.1, String(r.durationSec));
  assert.equal(M.audioOkFor(r.audio, ["reels", "threads"]), true);
});

test("mp4-muxer 실물 구조: Opus → opus(릴스·쓰레드 불합격, 유튜브 합격)", () => {
  const b = muxed("opus", "in-memory");
  const r = M.inspectMp4Head(b, b.length);
  assert.equal(r.audio, "opus");
  assert.equal(M.audioOkFor(r.audio, ["threads"]), false);
  assert.equal(M.audioOkFor(r.audio, ["youtube"]), true);
});

test("mp4-muxer 실물 구조: 내 PC 저장용(fastStart false, 목차 뒤) → 앞부분만 읽으면 unknown·목차 앞 아님", () => {
  const b = muxed("aac", false);
  const r = M.inspectMp4Head(b.slice(0, 64), b.length);
  assert.equal(r.audio, "unknown");
  assert.equal(r.moovBeforeMdat, false);
});

// ---------- Mac 독립 검수 반례(2026-11-24 msg_ccf48763cad7, Master msg_f33c4957906c) ----------
test("반례 1: 파일 전체에 mdat가 없으면 목차 앞 판정 거짓(소리 형식은 그대로 읽음)", () => {
  const whole = cat(ftyp, moov(video, trak("soun", "mp4a")));
  const r = M.inspectMp4Head(whole, whole.length);
  assert.equal(r.moovBeforeMdat, false, "실제 mdat 머리를 보지 못함");
  assert.equal(r.audio, "aac");
});

test("반례 1-2: moov 끝까지만 읽어 mdat 머리를 못 봤으면 목차 앞 판정 거짓(추측하지 않음)", () => {
  const f = file(moov(video, trak("soun", "mp4a")), 5000);
  const cut = f.bytes.slice(0, f.bytes.length - 8); // mdat 머리 8바이트 직전에서 끊음
  assert.equal(M.inspectMp4Head(cut, f.total).moovBeforeMdat, false);
});

test("유지: moov 뒤 free 상자를 지나 mdat 머리를 보면 목차 앞 참, 큰 mdat는 머리만 읽음", () => {
  const head = cat(ftyp, moov(video, trak("soun", "mp4a")), box("free", zeros(16)), mdatHead(50 * 1024 * 1024));
  const r = M.inspectMp4Head(head, head.length + 50 * 1024 * 1024);
  assert.equal(r.moovBeforeMdat, true);
  assert.equal(r.audio, "aac");
});

const trakWithStsd = (stsdBox) => box("trak", box("tkhd", zeros(84)), box("mdia", box("mdhd", zeros(24)), hdlr("soun"), box("minf", box("stbl", stsdBox))));

test("반례 2: stsd 첫 항목의 선언 크기가 stsd 경계를 넘으면 unknown", () => {
  const over = box("stsd", zeros(4), u32(1), cat(u32(1000), enc.encode("mp4a"), zeros(28)));
  const f = file(moov(video, trakWithStsd(over)));
  assert.equal(M.inspectMp4Head(f.bytes, f.total).audio, "unknown");
});

test("반례 2-2: stsd 첫 항목 크기가 8 미만이면 unknown, 정확히 맞으면 aac", () => {
  const tiny = box("stsd", zeros(4), u32(1), cat(u32(4), enc.encode("mp4a"), zeros(28)));
  const f1 = file(moov(video, trakWithStsd(tiny)));
  assert.equal(M.inspectMp4Head(f1.bytes, f1.total).audio, "unknown");
  const exact = box("stsd", zeros(4), u32(1), cat(u32(8 + 28), enc.encode("mp4a"), zeros(28)));
  const f2 = file(moov(video, trakWithStsd(exact)));
  assert.equal(M.inspectMp4Head(f2.bytes, f2.total).audio, "aac");
});

// ---------- 한 번 더 읽을 길이(2026-11-24 Master msg_d45d70dd3914, 릴스 Range 읽기용) ----------
const padBox = (n) => box("udta", zeros(n));
const moovBig = (pad) => box("moov", mvhd0(1000, 12_000), video, trak("soun", "mp4a"), padBox(pad));

test("추가 읽기: moov가 읽은 범위 밖으로 잘리면 moov 끝 + 머리 여유(32)까지", () => {
  const m = moovBig(5000);
  const full = cat(ftyp, m, mdatHead(64));
  const cut = full.slice(0, ftyp.length + 100);
  assert.equal(M.mp4MoreBytesNeeded(cut, full.length + 64), ftyp.length + m.length + 32);
});

test("추가 읽기: moov는 다 읽었는데 다음 상자 머리가 잘리면 그 머리 위치 + 32", () => {
  const m = moov(video, trak("soun", "mp4a"));
  const full = cat(ftyp, m, mdatHead(64));
  const cut = full.slice(0, ftyp.length + m.length + 3);
  assert.equal(M.mp4MoreBytesNeeded(cut, full.length + 64), ftyp.length + m.length + 32);
});

test("추가 읽기: 이미 moov 뒤 mdat 머리를 봤으면 null(충분)", () => {
  const f = file(moov(video, trak("soun", "mp4a")), 5000);
  assert.equal(M.mp4MoreBytesNeeded(f.bytes, f.total), null);
});

test("추가 읽기: moov 머리를 못 찾으면(목차 뒤 파일) null — 더 읽지 않음", () => {
  const bytes = cat(ftyp, mdatHead(5000), zeros(100));
  assert.equal(M.mp4MoreBytesNeeded(bytes, ftyp.length + 8 + 5000 + 300), null);
});

test("추가 읽기: 필요한 길이는 파일 전체 크기를 넘지 않음, 규격 위반·조각 MP4는 null", () => {
  const m = moovBig(5000);
  const full = cat(ftyp, m); // 파일 끝이 moov 끝
  assert.equal(M.mp4MoreBytesNeeded(full.slice(0, 200), full.length), full.length);
  assert.equal(M.mp4MoreBytesNeeded(cat(ftyp, u32(4), enc.encode("free")), 1000), null, "size<8");
  assert.equal(M.mp4MoreBytesNeeded(cat(ftyp, box("moof", zeros(8))), 2000), null, "moof");
  assert.equal(M.mp4MoreBytesNeeded(ftyp, -1), null);
});

test("두 값 버전: need = 머리 8바이트 필수, want = 여유 32, 둘 다 전체 크기 상한, 기존 함수는 want", () => {
  const m = moovBig(5000);
  const full = cat(ftyp, m, mdatHead(64));
  const cut = full.slice(0, ftyp.length + 100);
  const end = ftyp.length + m.length;
  assert.deepEqual(M.mp4MoreBytes(cut, full.length + 64), { need: end + 8, want: end + 32 });
  assert.equal(M.mp4MoreBytesNeeded(cut, full.length + 64), end + 32);
  const fileEnd = cat(ftyp, m);
  assert.deepEqual(M.mp4MoreBytes(fileEnd.slice(0, 200), fileEnd.length), { need: fileEnd.length, want: fileEnd.length });
  const f = file(moov(video, trak("soun", "mp4a")), 5000);
  assert.equal(M.mp4MoreBytes(f.bytes, f.total), null);
});

test("두 값 버전: 잘린 위치에 기본 8바이트가 읽혀 있고 size32=1(확장 머리)이면 need = 위치+16", () => {
  const m = moov(video, trak("soun", "mp4a"));
  const ext = cat(u32(1), enc.encode("mdat"), u64(16 + 64), zeros(64));
  const full = cat(ftyp, m, ext);
  const pos = ftyp.length + m.length;
  for (const k of [8, 11, 15]) assert.deepEqual(M.mp4MoreBytes(full.slice(0, pos + k), full.length), { need: pos + 16, want: pos + 32 }, `${k}바이트`);
  assert.deepEqual(M.mp4MoreBytes(full.slice(0, pos + 7), full.length), { need: pos + 8, want: pos + 32 }, "7바이트는 크기 미확인 → +8");
  assert.equal(M.mp4MoreBytes(full.slice(0, pos + 16), full.length), null, "16바이트면 mdat 머리 확인 — 충분");
});
