// 공용 모듈 browser-loudness (기준: shorts-onestop-studio, 2026-11-25 영상 자동화 플랜 M2-1 — docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md, Master msg_dbb6dea31c9d)
// 화면·서버·Web Audio와 무관한 순수 함수만 둔다(Float32Array 채널 배열 입력). 사본은 글자 그대로 쓴다.
// 측정: ITU-R BS.1770(최신 BS.1770-5) 통합 소리 크기 — K-가중 필터 2단 + 400ms 블록(100ms 간격, 75% 겹침) + 절대 게이트 -70 LUFS·상대 게이트 -10 LU.
//   근거 https://www.itu.int/rec/R-REC-BS.1770 . 필터 계수는 표본률에 맞춰 계산(libebur128과 같은 식) — 48kHz에서 표준 표 값과 같다.
// 피크: 이 모듈은 「샘플 피크」(표본 절댓값 최대)만 잰다. true peak(4배 오버샘플링)는 계산하지 않으므로 화면·기록에서 true peak로 부르지 않는다.
// 목표: 회원이 켤 때 기본 -14 LUFS(우리 제안값, 플랫폼 공통 규격이라는 뜻 아님) · 샘플 피크 상한 -1 dBFS · 최대 키움 +12 dB.

export interface LoudnessResult {
  /** 통합 소리 크기(LUFS). 400ms 블록이 없거나 모두 게이트에서 빠지면 null(측정 불가) */
  lufs: number | null;
  /** 샘플 피크(0~, 표본 절댓값 최대) — true peak 아님 */
  samplePeak: number;
  /** 샘플 피크(dBFS). 전부 0이면 null */
  samplePeakDb: number | null;
  /** 계산에 쓴 400ms 블록 수(게이트 전) */
  blocks: number;
  /** 측정 불가 이유(측정됐으면 없음) */
  unmeasurable?: UnmeasurableReason;
}

/** 측정 불가 이유: 입력 검사 실패(rate·channels·length·nonfinite)는 할당·필터 전에 걸러진다 */
export type UnmeasurableReason = "rate" | "channels" | "length" | "nonfinite" | "short" | "silent";

/** 지원 범위(2026-11-25 Master msg_b3215b3d78cb 경계 보완) — 원스톱 실제 경로는 48kHz 2채널 */
export const SUPPORTED_RATE = { min: 8000, max: 192000 } as const;
export const SUPPORTED_CHANNELS = { min: 1, max: 2 } as const;

/**
 * 입력 검사 — 통과하면 null, 아니면 이유. 할당·필터 전에 부른다.
 * 표본률: 유한한 8000~192000Hz(400ms·100ms 블록이 1표본 이상, K-가중 필터가 나이퀴스트 아래에서 동작) ·
 * 채널: Float32Array 1~2개(모노·스테레오만, 가중치 1.0) · 길이: 모든 채널 같고 1표본 이상 · 표본: 모두 유한한 수(NaN·Infinity 없음)
 */
export function checkLoudnessInput(channels: unknown, rate: unknown): Exclude<UnmeasurableReason, "short" | "silent"> | null {
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate < SUPPORTED_RATE.min || rate > SUPPORTED_RATE.max) return "rate";
  if (!Array.isArray(channels) || channels.length < SUPPORTED_CHANNELS.min || channels.length > SUPPORTED_CHANNELS.max) return "channels";
  // 빈 슬롯(Array(1)·Object.assign(Array(2), {0: x}))은 every·map이 건너뛰므로 숫자 인덱스마다 직접 확인한다(Mac·Master 재현 2026-11-25)
  for (let k = 0; k < channels.length; k++) if (!(channels[k] instanceof Float32Array)) return "channels";
  const list = channels as Float32Array[];
  const n = list[0].length;
  if (n < 1) return "length";
  for (let k = 1; k < list.length; k++) if (list[k].length !== n) return "length";
  for (let k = 0; k < list.length; k++) { const c = list[k]; for (let i = 0; i < n; i++) if (!Number.isFinite(c[i])) return "nonfinite"; }
  return null;
}

export interface LoudnessTarget {
  /** 목표 통합 소리 크기(LUFS) */
  target: number;
  /** 샘플 피크 상한(dBFS) */
  peakCeilingDb: number;
  /** 최대 키움(dB) — 아주 작은 소리·소음을 지나치게 키우지 않게 */
  maxGainDb: number;
}

/** 기본: 끔(첫 배포), 켜면 -14 LUFS · 샘플 피크 -1 dBFS · 최대 +12 dB */
export const LOUDNESS_DEFAULTS: LoudnessTarget = { target: -14, peakCeilingDb: -1, maxGainDb: 12 };

export type GainLimit = "unmeasurable" | "target" | "peak" | "max";
export interface GainPlan { gain: number; gainDb: number; limitedBy: GainLimit }

const BLOCK_S = 0.4;
const HOP_S = 0.1;
const ABS_GATE = -70;
const REL_GATE = -10;
const toDb = (v: number) => 20 * Math.log10(v);
const fromDb = (db: number) => Math.pow(10, db / 20);
const lufsOf = (meanSquareSum: number) => -0.691 + 10 * Math.log10(meanSquareSum);

type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number };

/** BS.1770 K-가중 계수(1단 고음 선반 + 2단 고역 통과), 표본률별 */
export function kWeighting(rate: number): [Biquad, Biquad] {
  // 1단: 머리 효과 고음 선반
  let f0 = 1681.974450955533, Q = 0.7071752369554196;
  const G = 3.999843853973347;
  let K = Math.tan((Math.PI * f0) / rate);
  const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416);
  let a0 = 1 + K / Q + K * K;
  const shelf: Biquad = {
    b0: (Vh + (Vb * K) / Q + K * K) / a0,
    b1: (2 * (K * K - Vh)) / a0,
    b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0,
    a2: (1 - K / Q + K * K) / a0,
  };
  // 2단: RLB 고역 통과
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / rate);
  a0 = 1 + K / Q + K * K;
  const hp: Biquad = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  return [shelf, hp];
}

function filter(x: Float32Array, f: Biquad): Float64Array {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const o = f.b0 * v + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o;
  }
  return y;
}

function filter64(x: Float64Array, f: Biquad): Float64Array {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const o = f.b0 * v + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o;
  }
  return y;
}

/** 샘플 피크(표본 절댓값 최대, 모든 채널) — true peak 아님 */
export function samplePeak(channels: Float32Array[]): number {
  let p = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > p) p = a; }
  return p;
}

/**
 * 통합 소리 크기(BS.1770). 채널 가중치는 모두 1.0(모노·스테레오용 — 서라운드 가중치 1.41은 다루지 않음).
 * 입력 배열은 바꾸지 않는다.
 */
export function measureLoudness(channels: Float32Array[], rate: number): LoudnessResult {
  // 잘못된 입력은 할당·필터 전에 측정 불가(→ gainForTarget 배율 1)
  const bad = checkLoudnessInput(channels, rate);
  if (bad) return { lufs: null, samplePeak: 0, samplePeakDb: null, blocks: 0, unmeasurable: bad };
  const peak = samplePeak(channels);
  const samplePeakDb = peak > 0 ? toDb(peak) : null;
  if (peak === 0) return { lufs: null, samplePeak: 0, samplePeakDb: null, blocks: 0, unmeasurable: "silent" };
  const n = channels[0].length;
  const blockLen = Math.round(BLOCK_S * rate), hop = Math.round(HOP_S * rate);
  if (n < blockLen) return { lufs: null, samplePeak: peak, samplePeakDb, blocks: 0, unmeasurable: "short" };
  const [shelf, hp] = kWeighting(rate);
  // 채널별 K-가중 제곱의 누적합 → 블록 평균 제곱을 빨리 구한다
  const cum = channels.map((ch) => {
    const y = filter64(filter(ch, shelf), hp);
    const c = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) c[i + 1] = c[i] + y[i] * y[i];
    return c;
  });
  const count = Math.floor((n - blockLen) / hop) + 1;
  const z = new Float64Array(count); // 블록별 채널 평균 제곱의 합(가중치 1)
  for (let j = 0; j < count; j++) {
    const a = j * hop, b = a + blockLen;
    let s = 0;
    for (const c of cum) s += (c[b] - c[a]) / blockLen;
    z[j] = s;
  }
  const absKept: number[] = [];
  for (let j = 0; j < count; j++) if (z[j] > 0 && lufsOf(z[j]) > ABS_GATE) absKept.push(z[j]);
  if (!absKept.length) return { lufs: null, samplePeak: peak, samplePeakDb, blocks: count, unmeasurable: "silent" };
  const relGate = lufsOf(absKept.reduce((x, y) => x + y, 0) / absKept.length) + REL_GATE;
  const kept = absKept.filter((v) => lufsOf(v) > relGate);
  const lufs = kept.length ? lufsOf(kept.reduce((x, y) => x + y, 0) / kept.length) : null;
  return lufs === null ? { lufs, samplePeak: peak, samplePeakDb, blocks: count, unmeasurable: "silent" } : { lufs, samplePeak: peak, samplePeakDb, blocks: count };
}

/** 목표까지의 배율 — 목표·샘플 피크 상한·최대 키움 중 가장 작은 값. 측정 불가면 1(그대로) */
export function gainForTarget(m: LoudnessResult, t: LoudnessTarget = LOUDNESS_DEFAULTS): GainPlan {
  if (m.lufs === null) return { gain: 1, gainDb: 0, limitedBy: "unmeasurable" };
  let gainDb = t.target - m.lufs;
  let limitedBy: GainLimit = "target";
  if (gainDb > t.maxGainDb) { gainDb = t.maxGainDb; limitedBy = "max"; }
  if (m.samplePeakDb !== null && m.samplePeakDb + gainDb > t.peakCeilingDb) { gainDb = t.peakCeilingDb - m.samplePeakDb; limitedBy = "peak"; }
  return { gain: fromDb(gainDb), gainDb, limitedBy };
}

/** 최종 혼합 버퍼 모양(AudioBuffer가 그대로 맞음) */
export interface LoudnessBuffer {
  readonly numberOfChannels: number;
  readonly sampleRate: number;
  readonly length: number;
  getChannelData(channel: number): Float32Array;
}

/** 회원 설정(voice.ts normalizeAudio가 만든 값) */
export interface LoudnessSetting { on: boolean; target: number }

/** 버퍼 적용 결과 — 화면 표시·기록용(버퍼 자체는 같은 객체) */
export interface LoudnessStage {
  /** 표본을 실제로 바꿨는지 */
  applied: boolean;
  /** 끔·버퍼 없음이면 측정하지 않아 null */
  measured: LoudnessResult | null;
  plan: GainPlan | null;
}

/**
 * 최종 혼합 버퍼에 소리 크기 맞춤 적용(2026-11-25 MOV-M2-1-EXPORT, Master msg_3e3d660e1e9c 제안 A).
 * - 설정이 명시적으로 켜진 경우만 측정. 끔·설정 없음·버퍼 null이면 측정 없이 바로 반환(표본 읽기 0).
 * - 측정 불가이거나 배율이 1(|배율 dB| < 1e-6)이면 표본 쓰기 없이 그대로.
 * - 그 밖에는 버퍼를 **그 자리에서** 배율만 곱한다 — 최종 버퍼는 호출한 쪽이 새로 만든 것이라 전체 복사하지 않는다.
 *   길이·채널 수·표본률·버퍼 객체는 그대로(시간표·반환 계약 보존). 목표는 설정값, 샘플 피크 -1 dBFS·최대 +12 dB는 LOUDNESS_DEFAULTS.
 */
export function applyLoudnessToBuffer(buffer: LoudnessBuffer | null, setting?: LoudnessSetting | null): LoudnessStage {
  if (!buffer || setting?.on !== true) return { applied: false, measured: null, plan: null };
  const channels: Float32Array[] = [];
  for (let k = 0; k < buffer.numberOfChannels; k++) channels.push(buffer.getChannelData(k)); // 사본 아님(같은 메모리)
  const measured = measureLoudness(channels, buffer.sampleRate);
  const plan = gainForTarget(measured, { ...LOUDNESS_DEFAULTS, target: setting.target });
  if (measured.lufs === null || !Number.isFinite(plan.gain) || plan.gain <= 0 || Math.abs(plan.gainDb) < 1e-6) return { applied: false, measured, plan };
  for (const ch of channels) for (let i = 0; i < ch.length; i++) ch[i] *= plan.gain;
  return { applied: true, measured, plan };
}

/** 완성 카드 표시값(2026-11-25 MOV-M2-1-UI) — 인코딩 전 최종 혼합 PCM 기준(MP4 실측 아님) */
export type LoudnessReport =
  | { kind: "measured"; lufs: number; samplePeakDb: number | null; target: number; gainDb: number; reachedTarget: boolean; limitedBy: GainLimit }
  | { kind: "unmeasurable"; reason: UnmeasurableReason };

/**
 * 표시값 계산 — 꺼짐·측정 안 함(버퍼 없음)은 null(표시 없음).
 * 배율을 실제로 적용했으면 **조정 뒤 버퍼를 다시 잰다**(Master msg_0821ab7186d3: 측정값 + dB는 키운 뒤 -70 LUFS 절대 게이트를 새로 넘는 구간이 생기면 틀림).
 * 배율 1(적용 안 함)이면 기존 측정을 그대로 쓴다. 표시값은 인코딩 전 최종 혼합 PCM 값이며 MP4 실측이 아니다. 상한으로 목표에 못 미쳐도 실제 값만 낸다.
 * 이 함수는 결과를 보여 줄 화면(보고 콜백)이 있을 때만 부른다 — 묶음 만들기는 부르지 않아 추가 측정 0.
 */
export function loudnessReport(stage: LoudnessStage, setting: LoudnessSetting | null | undefined, buffer: LoudnessBuffer | null): LoudnessReport | null {
  if (setting?.on !== true || !stage.measured) return null;
  const m = stage.measured;
  if (m.lufs === null) return { kind: "unmeasurable", reason: m.unmeasurable ?? "silent" };
  const gainDb = stage.applied && stage.plan ? stage.plan.gainDb : 0;
  let after: LoudnessResult = m;
  if (stage.applied && buffer) {
    const chs: Float32Array[] = [];
    for (let k = 0; k < buffer.numberOfChannels; k++) chs.push(buffer.getChannelData(k));
    after = measureLoudness(chs, buffer.sampleRate);
  }
  if (after.lufs === null) return { kind: "unmeasurable", reason: after.unmeasurable ?? "silent" };
  return {
    kind: "measured", lufs: after.lufs, samplePeakDb: after.samplePeakDb,
    target: setting.target, gainDb, reachedTarget: Math.abs(after.lufs - setting.target) < 0.05,
    limitedBy: stage.plan?.limitedBy ?? "target",
  };
}

/** 배율을 곱한 새 채널 배열(입력은 바꾸지 않음, 길이·채널 수 그대로) */
export function applyGain(channels: Float32Array[], gain: number): Float32Array[] {
  // 배율이 유한한 양수가 아니면 그대로(복사본) — 잘못된 배율로 소리를 망치지 않게
  if (!Number.isFinite(gain) || gain <= 0) gain = 1;
  return channels.map((ch) => { const out = new Float32Array(ch.length); for (let i = 0; i < ch.length; i++) out[i] = ch[i] * gain; return out; });
}
