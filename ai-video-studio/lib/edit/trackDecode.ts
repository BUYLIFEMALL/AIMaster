// AVS 「영상 합치기」 트랙 소리 풀기(디코드) 격리 모듈 — 2026-11-25 MOV-M2-2-TRACK-DECODE(Master msg_d379fd744f0a)
// 브라우저 메모리 안의 blob: 파일만 읽어 trackLoudness의 측정·제안 함수에 넘긴다. 원격 조회 0, 화면·볼륨 적용·저장·렌더와 연결하지 않음.
// 디코더는 주입 가능(시험은 합성 디코더). 기본 디코더는 기존 의존성 mediabunny(Input + BlobSource → AudioSampleSink)를 필요할 때만 불러온다.
import {
  MAX_TRACK_MEASURE_S, TRACK_DEFAULTS, currentVolume, measureTrack, planTrackSources, proposeVolume,
  type DecodedPart, type TrackHold, type TrackKind, type TrackPart, type TrackProposal,
} from "./trackLoudness";
import type { EditProject } from "./timeline";

/** 디코드 단계 보류 이유: noaudio(소리 트랙 없음) · decode(손상·해독 불가·예외) · cancelled(취소·새 요청) · too-long(누적 180초 초과) */
export type DecodeHold = "noaudio" | "decode" | "cancelled" | "too-long";
export type DecodeProposal = Omit<TrackProposal, "hold"> & { hold?: TrackHold | DecodeHold };

/** 디코더: blob과 들리는 구간을 받아 채널 배열을 돌려주거나 보류. remainingSeconds를 넘게 풀기 전에 too-long으로 멈춘다 */
export type TrackDecoder = (blob: Blob, part: { from?: number; to?: number }, ctx: { signal: AbortSignal; remainingSeconds: number }) => Promise<DecodedPart | { hold: DecodeHold }>;
/** blob: 주소 → Blob(브라우저 메모리 안). 원격 주소는 부르지 않는다 */
export type BlobLoader = (src: string) => Promise<Blob>;

export interface DecodeDeps { decode?: TrackDecoder; loadBlob?: BlobLoader }

export const defaultLoadBlob: BlobLoader = async (src) => {
  if (!src.startsWith("blob:")) throw new Error("blob: 주소만 읽습니다");
  return (await fetch(src)).blob();
};

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

/** 디코드 표본 묶음 모양(mediabunny AudioSample과 같은 필드만) */
export interface SampleLike {
  timestamp: number; numberOfFrames: number; numberOfChannels: number; sampleRate: number;
  copyTo(dest: Float32Array, opts: { planeIndex: number; format: "f32-planar"; frameOffset: number; frameCount: number }): void;
  close(): void;
}

/** 한 묶음에서 들리는 구간 [from, to)에 해당하는 표본 위치 — 묶음 중간에 걸린 경계도 표본 단위로 자른다 */
export function sampleWindow(s: Pick<SampleLike, "timestamp" | "numberOfFrames">, rate: number, from?: number, to?: number): { start: number; end: number } {
  let start = 0, end = s.numberOfFrames;
  if (from !== undefined) start = Math.min(end, Math.max(0, Math.round((from - s.timestamp) * rate)));
  if (to !== undefined) end = Math.min(end, Math.max(start, Math.round((to - s.timestamp) * rate)));
  return { start, end };
}

/**
 * 표본 묶음들을 들리는 구간만 모아 채널 배열로(디코더 공통). 묶음마다 close, 취소·형식 바뀜·상한 초과는 바로 멈춤.
 * 결과에는 from/to를 넣지 않는다 — 이미 잘랐으므로 측정 단계(measureTrack)에서 다시 자르지 않게.
 */
export async function collectSamples(samples: AsyncIterable<SampleLike>, part: { from?: number; to?: number }, ch: number, rate: number, ctx: { signal: AbortSignal; remainingSeconds: number }): Promise<DecodedPart | { hold: DecodeHold }> {
  const limit = Math.round(ctx.remainingSeconds * rate);
  const chunks: Float32Array[][] = Array.from({ length: ch }, () => []);
  let frames = 0;
  for await (const s of samples) {
    try {
      if (ctx.signal.aborted) return { hold: "cancelled" };
      if (s.numberOfChannels !== ch || s.sampleRate !== rate) return { hold: "decode" };
      const { start, end } = sampleWindow(s, rate, part.from, part.to);
      const n = end - start;
      if (n <= 0) continue;
      if (frames + n > limit) return { hold: "too-long" };
      for (let k = 0; k < ch; k++) {
        const buf = new Float32Array(n);
        s.copyTo(buf, { planeIndex: k, format: "f32-planar", frameOffset: start, frameCount: n });
        chunks[k].push(buf);
      }
      frames += n;
    } finally { s.close(); }
  }
  const channels = chunks.map((list) => { const out = new Float32Array(frames); let at = 0; for (const c of list) { out.set(c, at); at += c.length; } return out; });
  return { channels, rate };
}

/** 기본 디코더(mediabunny) — 들리는 구간만 읽고(collectSamples), 입력은 실패·취소까지 닫는다 */
export const mediabunnyDecode: TrackDecoder = async (blob, part, ctx) => {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return { hold: "noaudio" };
    if (!(await track.canDecode())) return { hold: "decode" };
    const sink = new mb.AudioSampleSink(track);
    return await collectSamples(sink.samples(part.from, part.to) as AsyncIterable<SampleLike>, part, track.numberOfChannels, track.sampleRate, ctx);
  } finally { input.dispose(); }
};

function holdProposal(kind: TrackKind, hold: TrackHold | DecodeHold, cur: number, music?: EditProject["music"]): DecodeProposal {
  const base = proposeVolume(kind, { hold: "none" }, cur, TRACK_DEFAULTS, music); // 지금 값 유지·mixNotes 규칙 그대로 쓰고 이유만 바꿈
  return { ...base, hold };
}

/** 한 트랙: 조각마다 blob 읽기 → 누적 상한 안에서 디코드 → measureTrack → proposeVolume. 문제는 이 트랙만 보류 */
async function measureOne(kind: TrackKind, parts: TrackPart[], p: Pick<EditProject, "clipVolume" | "voiceVolume" | "music">, deps: Required<DecodeDeps>, signal: AbortSignal): Promise<DecodeProposal> {
  const cur = currentVolume(kind, p);
  const music = kind === "music" ? p.music : undefined;
  const decoded: DecodedPart[] = [];
  let usedSeconds = 0;
  try {
    for (const part of parts) {
      if (signal.aborted) return holdProposal(kind, "cancelled", cur, music);
      if (!part.src.startsWith("blob:")) return holdProposal(kind, "unavailable", cur, music); // 원격 조회 0
      const blob = await deps.loadBlob(part.src);
      // Blob을 기다리는 동안 취소·다음 요청 전환이 있었으면 늦게 온 Blob으로 디코드를 시작하지 않는다(Master msg_10de117b1d7a)
      if (signal.aborted) return holdProposal(kind, "cancelled", cur, music);
      const remainingSeconds = MAX_TRACK_MEASURE_S - usedSeconds;
      const r = await deps.decode(blob, { from: part.from, to: part.to }, { signal, remainingSeconds });
      if (signal.aborted) return holdProposal(kind, "cancelled", cur, music);
      if ("hold" in r) return holdProposal(kind, r.hold, cur, music);
      decoded.push({ channels: r.channels, rate: r.rate }); // 디코더가 이미 잘랐으므로 from/to를 넘기지 않음(측정 단계 재자르기 0)
      usedSeconds += (r.channels[0]?.length ?? 0) / r.rate;
    }
  } catch (e) {
    return holdProposal(kind, isAbort(e) || signal.aborted ? "cancelled" : "decode", cur, music);
  }
  const m = measureTrack(decoded);
  return proposeVolume(kind, m, cur, TRACK_DEFAULTS, music);
}

/** 프로젝트의 세 트랙을 차례로 잰다(원음 on/off·들리는 구간·사진 제외·미확인은 planTrackSources 그대로) */
export async function measureProjectTracks(p: Pick<EditProject, "clips" | "clipAudio" | "music" | "clipVolume" | "voiceVolume">, signal: AbortSignal, deps: DecodeDeps = {}): Promise<Record<TrackKind, DecodeProposal>> {
  const d: Required<DecodeDeps> = { decode: deps.decode ?? mediabunnyDecode, loadBlob: deps.loadBlob ?? defaultLoadBlob };
  const plan = planTrackSources(p);
  const out = {} as Record<TrackKind, DecodeProposal>;
  for (const kind of ["clip", "voice", "music"] as TrackKind[]) {
    const src = plan[kind];
    out[kind] = "parts" in src && src.parts ? await measureOne(kind, src.parts, p, d, signal) : holdProposal(kind, src.hold!, currentVolume(kind, p), kind === "music" ? p.music : undefined);
  }
  return out;
}

/**
 * 요청 순번 관리 — 새 요청이 오면 이전 요청을 취소하고, 늦게 끝난 이전 결과는 null로 버린다(더 새 요청에 늦은 결과가 반영되지 않게).
 */
export function createTrackMeasureRunner(deps: DecodeDeps = {}) {
  let seq = 0;
  let current: AbortController | null = null;
  return {
    async run(p: Parameters<typeof measureProjectTracks>[0]): Promise<{ requestId: number; results: Record<TrackKind, DecodeProposal> } | null> {
      const id = ++seq;
      current?.abort();
      const ac = new AbortController();
      current = ac;
      const results = await measureProjectTracks(p, ac.signal, deps);
      if (id !== seq) return null;
      if (current === ac) current = null;
      return { requestId: id, results };
    },
    cancel() { seq++; current?.abort(); current = null; },
    get latest() { return seq; },
  };
}
