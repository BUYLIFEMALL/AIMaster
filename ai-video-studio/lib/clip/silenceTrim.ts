// 공용 모듈 browser-silence-trim (기준: ai-video-studio, 2026-11-25 영상 자동화 플랜 M1 — docs/PLAN_20261125_VIDEO_AUTOMATION_TECH.md)
// 화면·서버와 무관한 순수 함수만 둔다. 사본은 이 파일을 그대로 복사해 쓴다(docs/SHARED_MODULES.md).
// v1.27(V1)의 무음 찾기·문장 사이 긴 쉼 줄이기를 옮기고, 회원이 고르는 기준(자를 쉼·남길 쉼)을 받게 했다. 기본값은 예전과 같다.

export type Silence = [number, number];

/** 무음으로 보는 소리 크기(dBFS, 50ms 창 RMS) */
export const SILENCE_DB = -35;
/** 기본: 이보다 긴 쉼을 줄인다(초) */
export const SILENCE_MIN_S = 1.2;
/** 기본: 줄인 쉼에 남길 길이(초, 앞뒤 반씩) */
export const KEEP_GAP_S = 0.3;

/** 회원이 고를 수 있는 범위 */
export const MIN_SILENCE_RANGE = { min: 0.2, max: 1.2, step: 0.1 } as const;
export const KEEP_GAP_RANGE = { min: 0.1, max: 0.3, step: 0.05 } as const;

export type SilenceTrimOptions = { minSilence: number; keepGap: number };
export const DEFAULT_SILENCE_TRIM: SilenceTrimOptions = { minSilence: SILENCE_MIN_S, keepGap: KEEP_GAP_S };

const round = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * 옵션 정리: 범위 밖·숫자 아님은 기본값/경계로, 남길 쉼은 자를 쉼보다 항상 짧게(줄였는데 길어지는 일 방지).
 */
export function normalizeSilenceTrim(raw?: Partial<SilenceTrimOptions> | null): SilenceTrimOptions {
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const minSilence = round(clamp(num(raw?.minSilence, SILENCE_MIN_S), MIN_SILENCE_RANGE.min, MIN_SILENCE_RANGE.max));
  let keepGap = round(clamp(num(raw?.keepGap, KEEP_GAP_S), KEEP_GAP_RANGE.min, KEEP_GAP_RANGE.max));
  keepGap = round(Math.max(KEEP_GAP_RANGE.min, Math.min(keepGap, minSilence - 0.05)));
  return { minSilence, keepGap };
}

/** 문장 사이 쉼(gap초)을 줄일지 — 자를 쉼보다 길 때만. 1ms 단위로 비교해 소수 오차(4.20-4.00=0.2000…02)로 같은 값이 잘리지 않게(Mac 반례 2026-11-25) */
export const shouldTrimGap = (gap: number, opts: SilenceTrimOptions) => Math.round(gap * 1000) > Math.round(opts.minSilence * 1000);

/** 남길 쉼을 0.01초 단위 앞·뒤 몫으로 나눔(합이 정확히 남길 쉼) — 최종 시간표에서도 고른 값 그대로 남게 */
export function keepGapHalves(opts: SilenceTrimOptions): { headCs: number; tailCs: number } {
  const keepCs = Math.round(opts.keepGap * 100);
  const headCs = Math.floor(keepCs / 2);
  return { headCs, tailCs: keepCs - headCs };
}

/** 소리(모노)에서 무음 구간 찾기 — 50ms 창의 RMS가 dB 기준보다 작은 상태가 minS 이상 이어진 곳 */
export function findSilences(samples: Float32Array, rate: number, db = SILENCE_DB, minS = SILENCE_MIN_S): Silence[] {
  const win = Math.max(1, Math.round(rate * 0.05));
  const limit = Math.pow(10, db / 20);
  const out: Silence[] = [];
  let quietFrom = -1;
  const total = Math.ceil(samples.length / win);
  for (let w = 0; w < total; w++) {
    let sum = 0;
    const from = w * win, to = Math.min(samples.length, from + win);
    for (let i = from; i < to; i++) sum += samples[i] * samples[i];
    const quiet = Math.sqrt(sum / Math.max(1, to - from)) < limit;
    if (quiet && quietFrom < 0) quietFrom = w;
    if ((!quiet || w === total - 1) && quietFrom >= 0) {
      const endW = quiet ? w + 1 : w;
      const s = (quietFrom * win) / rate, e = Math.min(samples.length, endW * win) / rate;
      if (e - s >= minS) out.push([round(s), round(e)]);
      quietFrom = -1;
    }
  }
  return out;
}

/** 화면 문구: 「1.2초 넘는 쉼을 0.3초로」 */
export const silenceTrimLabel = (opts: SilenceTrimOptions) => `${opts.minSilence}초 넘는 쉼을 ${opts.keepGap}초로`;
