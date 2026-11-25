// AVS 「영상 합치기」 트랙별 소리 크기 제안 — 순수 계산(2026-11-25 MOV-M2-2-TRACK-PLAN, Master msg_0475eb887319)
// 이 파일은 화면·디코드·저장과 무관하다. 소리 배열(Float32Array)과 프로젝트 상태만 받아 「무엇을 잴지」와 「볼륨 제안」을 계산한다.
// 측정은 공용 browser-loudness 사본(../audio/loudness, 기준 shorts-onestop-studio d45159d1c).
// 수치는 **트랙 단위**(원음·내레이션·배경음악을 각각 볼륨 1로 잰 값)이며, 실제 최종 혼합(배경음악 duck·페이드아웃, 트랙 겹침)과 다르다.
import { LOUDNESS_DEFAULTS, SUPPORTED_CHANNELS, SUPPORTED_RATE, measureLoudness, type LoudnessResult, type UnmeasurableReason } from "../audio/loudness";
import { MAX_TOTAL_S, MIN_CLIP_S, normalizeVolume, type EditProject } from "./timeline";

export type TrackKind = "clip" | "voice" | "music";
/** 제안 보류 이유: off(원음 꺼짐) · none(트랙 없음) · unavailable(내려받지 않음·blob 아님 — 미확인) · mismatch(장면끼리 표본률·채널 수 다름)
 *  · invalid(빈 채널 칸·채널 길이 다름·지원 밖 표본률/채널·잘못된 구간 — 이어 붙이기 전에 걸러짐) · too-long(이어 붙인 길이가 시간표 상한 180초 초과) · 측정 불가 이유 */
export type TrackHold = "off" | "none" | "unavailable" | "mismatch" | "invalid" | "too-long" | UnmeasurableReason;

/** 한 트랙에서 이어 붙여 재는 최대 길이(초) = 시간표 총 길이 상한(timeline.ts MAX_TOTAL_S) */
export const MAX_TRACK_MEASURE_S = MAX_TOTAL_S;

/** 잴 조각: 원음은 장면별 실제로 들리는 구간(초, 원본 기준), 내레이션·배경음악은 파일 전체(from/to 없음) */
export interface TrackPart { clipId?: string; src: string; from?: number; to?: number }
export type TrackSource = { kind: TrackKind; hold: TrackHold } | { kind: TrackKind; hold?: undefined; parts: TrackPart[] };

const isLocal = (src: unknown) => typeof src === "string" && src.startsWith("blob:");

/** 원음에서 실제로 들리는 원본 구간 [from, to] — timeline.ts clipSeconds와 같은 경계(최소 장면 MIN_CLIP_S) */
export function audibleRange(c: { duration: number; trimStart: number; trimEnd: number }): { from: number; to: number } {
  const d = Number.isFinite(c.duration) && c.duration > 0 ? c.duration : 0;
  if (d <= MIN_CLIP_S) return { from: 0, to: d };
  const from = Math.min(Math.max(Number(c.trimStart) || 0, 0), d - MIN_CLIP_S);
  const end = Math.min(Math.max(Number(c.trimEnd) || 0, 0), d - from - MIN_CLIP_S);
  return { from, to: d - end };
}

/**
 * 무엇을 잴지(프로젝트 상태만 읽음, 디코드 없음). 한 트랙의 조각 하나라도 내려받지 않았으면(blob: 아님) 그 트랙 전체를 보류한다 —
 * 볼륨은 트랙 전체에 하나라 일부만 잰 값으로 제안하지 않는다. 사진 장면은 원음이 없어 원음 조각에서 뺀다.
 */
export function planTrackSources(p: Pick<EditProject, "clips" | "clipAudio" | "music">): Record<TrackKind, TrackSource> {
  const videos = p.clips.filter((c) => c.kind !== "image");
  let clip: TrackSource;
  if (!p.clipAudio) clip = { kind: "clip", hold: "off" };
  else if (!videos.length) clip = { kind: "clip", hold: "none" };
  else if (videos.some((c) => !isLocal(c.src))) clip = { kind: "clip", hold: "unavailable" };
  else clip = { kind: "clip", parts: videos.map((c) => ({ clipId: c.id, src: c.src, ...audibleRange(c) })) };
  const voiced = p.clips.filter((c) => c.voice);
  const voice: TrackSource = !voiced.length ? { kind: "voice", hold: "none" }
    : voiced.some((c) => !isLocal(c.voice!.src)) ? { kind: "voice", hold: "unavailable" }
      : { kind: "voice", parts: voiced.map((c) => ({ clipId: c.id, src: c.voice!.src })) };
  const music: TrackSource = !p.music ? { kind: "music", hold: "none" } : !isLocal(p.music.src) ? { kind: "music", hold: "unavailable" } : { kind: "music", parts: [{ src: p.music.src }] };
  return { clip, voice, music };
}

/** 풀어 낸 소리 한 조각 */
export interface DecodedPart { channels: Float32Array[]; rate: number; from?: number; to?: number }

/** 구간만 잘라 보기(복사 없음, subarray) — 범위는 0~길이로 자름 */
export function sliceRange(channels: Float32Array[], rate: number, from?: number, to?: number): Float32Array[] {
  const n = channels[0]?.length ?? 0;
  const a = from === undefined ? 0 : Math.min(n, Math.max(0, Math.round(from * rate)));
  const b = to === undefined ? n : Math.min(n, Math.max(a, Math.round(to * rate)));
  return channels.map((ch) => ch.subarray(a, b));
}

/**
 * 한 트랙의 조각들을 이어 붙여 한 번에 잰다(여러 장면). 장면끼리 표본률·채널 수가 다르면 보류(mismatch).
 * 긴 원음도 실제로 들리는 구간만 이어 붙이므로 입력 길이는 시간표의 장면 초 합 이하(총 길이 상한 MAX_TOTAL_S 180초).
 */
export function measureTrack(parts: DecodedPart[]): LoudnessResult | { hold: "mismatch" | "none" | "invalid" | "too-long" } {
  if (!Array.isArray(parts) || !parts.length) return { hold: "none" };
  // 입력 검사(할당 전): 조각·채널 칸마다 직접 확인(빈 칸은 every·map이 건너뛰므로 인덱스 반복), 조각 안 채널 길이 같음, 지원 표본률·채널 수, 구간 값
  const okSec = (v: unknown) => v === undefined || (typeof v === "number" && Number.isFinite(v));
  for (let p = 0; p < parts.length; p++) {
    const q = parts[p];
    if (!q || typeof q !== "object" || !Array.isArray(q.channels)) return { hold: "invalid" };
    if (typeof q.rate !== "number" || !Number.isFinite(q.rate) || q.rate < SUPPORTED_RATE.min || q.rate > SUPPORTED_RATE.max) return { hold: "invalid" };
    if (q.channels.length < SUPPORTED_CHANNELS.min || q.channels.length > SUPPORTED_CHANNELS.max) return { hold: "invalid" };
    for (let k = 0; k < q.channels.length; k++) if (!(q.channels[k] instanceof Float32Array)) return { hold: "invalid" };
    for (let k = 1; k < q.channels.length; k++) if (q.channels[k].length !== q.channels[0].length) return { hold: "invalid" };
    if (!okSec(q.from) || !okSec(q.to)) return { hold: "invalid" };
  }
  const rate = parts[0].rate, chCount = parts[0].channels.length;
  if (parts.some((q) => q.rate !== rate || q.channels.length !== chCount)) return { hold: "mismatch" };
  const pieces = parts.map((q) => sliceRange(q.channels, q.rate, q.from, q.to));
  const total = pieces.reduce((n, pc) => n + (pc[0]?.length ?? 0), 0);
  // 측정 길이 상한(이어 붙인 프레임 수, 할당 전)
  if (total > Math.round(MAX_TRACK_MEASURE_S * rate)) return { hold: "too-long" };
  const joined = Array.from({ length: chCount }, (_, k) => {
    const out = new Float32Array(total); let at = 0;
    for (const pc of pieces) { out.set(pc[k], at); at += pc[k].length; }
    return out;
  });
  return measureLoudness(joined, rate);
}

export interface TrackProposal {
  kind: TrackKind;
  /** 트랙 단위(볼륨 1 기준) 수치 — 최종 혼합 아님 */
  scope: "track";
  status: "hold" | "keep" | "change";
  hold?: TrackHold;
  /** 지금 볼륨(원음 clipVolume·내레이션 voiceVolume·배경음악 music.volume) */
  current: number;
  /** 제안 볼륨 0~1(0.01 단위), 보류면 지금 값 */
  proposed: number;
  /** 볼륨 1에서 잰 통합 LUFS·샘플 피크 */
  rawLufs?: number;
  rawPeakDb?: number | null;
  /** 제안 볼륨을 적용했을 때 이 트랙만의 통합 LUFS(선형 볼륨이라 dB만큼 이동 — 트랙 단위 근사) */
  trackLufsAtProposed?: number;
  limitedBy?: "target" | "peak" | "no-amplify";
  /** 배경음악: 최종 혼합에서는 내레이션 구간 duck·끝 페이드아웃으로 이 수치보다 작아짐 */
  mixNotes?: ("duck" | "fadeOut")[];
}

export interface TrackTarget { target: number; peakCeilingDb: number }
export const TRACK_DEFAULTS: TrackTarget = { target: LOUDNESS_DEFAULTS.target, peakCeilingDb: LOUDNESS_DEFAULTS.peakCeilingDb };

/**
 * 한 눈금(0.01) 이상 다르면 변경 — 백만분의 1 단위 정수로 비교해 소수 오차(0.29-0.28 = 0.00999…)로 같은 한 눈금이 엇갈리지 않게(Master msg_64e6b6d143b1).
 * 0·같은 값·0.01보다 작은 차이는 유지.
 */
export function isVolumeChange(current: number, proposed: number): boolean {
  return Math.abs(Math.round(proposed * 1e6) - Math.round(current * 1e6)) >= 1e4;
}

/** 지금 볼륨 읽기(기존 상태 재사용) */
export function currentVolume(kind: TrackKind, p: Pick<EditProject, "clipVolume" | "voiceVolume" | "music">): number {
  if (kind === "clip") return normalizeVolume(p.clipVolume);
  if (kind === "voice") return normalizeVolume(p.voiceVolume);
  return normalizeVolume(p.music?.volume);
}

/**
 * 볼륨 제안 — 0~1, 키우기 없음(Remotion 볼륨 1 위 불가), 샘플 피크 상한. 보류·측정 불가면 지금 값 그대로.
 * measured는 그 트랙을 볼륨 1로 잰 값(measureTrack 결과) 또는 보류 이유.
 */
export function proposeVolume(kind: TrackKind, measured: LoudnessResult | { hold: TrackHold }, current: number, t: TrackTarget = TRACK_DEFAULTS, music?: { duck?: boolean; fadeOut?: boolean } | null): TrackProposal {
  const cur = normalizeVolume(current);
  const notes = kind === "music" && music ? ([music.duck !== false ? "duck" : null, music.fadeOut !== false ? "fadeOut" : null].filter(Boolean) as ("duck" | "fadeOut")[]) : undefined;
  const held = (hold: TrackHold): TrackProposal => ({ kind, scope: "track", status: "hold", hold, current: cur, proposed: cur, ...(notes?.length ? { mixNotes: notes } : {}) });
  if ("hold" in measured && !("lufs" in measured)) return held(measured.hold);
  const m = measured as LoudnessResult;
  if (m.lufs === null) return held(m.unmeasurable ?? "silent");
  const desired = Math.pow(10, (t.target - m.lufs) / 20);
  const peakCap = m.samplePeakDb === null ? Infinity : Math.pow(10, (t.peakCeilingDb - m.samplePeakDb) / 20);
  let v = Math.min(1, desired, peakCap);
  const limitedBy: TrackProposal["limitedBy"] = v === peakCap && peakCap < Math.min(1, desired) ? "peak" : desired > 1 && v === 1 ? "no-amplify" : "target";
  v = Math.max(0, Math.min(1, Math.floor(v * 100) / 100)); // 0.01 단위, 내림(피크 상한을 넘지 않게)
  const trackLufsAtProposed = v > 0 ? m.lufs + 20 * Math.log10(v) : -Infinity;
  return {
    kind, scope: "track", status: isVolumeChange(cur, v) ? "change" : "keep", current: cur, proposed: v,
    rawLufs: m.lufs, rawPeakDb: m.samplePeakDb, trackLufsAtProposed, limitedBy, ...(notes?.length ? { mixNotes: notes } : {}),
  };
}
