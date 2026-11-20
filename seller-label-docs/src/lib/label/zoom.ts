// 라벨 미리보기 확대·축소(2026-11-20). 화면 폭에 맞춘 배율(fit)을 기준으로 단계만 곱한다 — 인쇄 크기와 무관(미리보기 전용).
export const ZOOM_STEPS = [1, 1.5, 2, 3] as const;
const MAX_SCALE = 3; // 실제 크기의 3배까지
const FALLBACK_FIT = 0.5;

/** 단계 번호를 0 ~ 마지막 사이 정수로 */
export function clampZoomStep(step: number): number {
  if (!Number.isFinite(step)) return 0;
  return Math.min(ZOOM_STEPS.length - 1, Math.max(0, Math.round(step)));
}

/** 축소(-1)·확대(+1) 다음 단계 */
export function nextZoomStep(step: number, dir: -1 | 1): number {
  return clampZoomStep(clampZoomStep(step) + dir);
}

/** 미리보기 배율 = 맞춤 배율 × 단계 배수(상한 3). 맞춤 배율이 이상하면(0·음수·숫자 아님) 기본 0.5 */
export function previewScale(fit: number, step: number): number {
  const base = Number.isFinite(fit) && fit > 0 ? fit : FALLBACK_FIT;
  return Math.min(MAX_SCALE, base * ZOOM_STEPS[clampZoomStep(step)]);
}

/** 단계 이름(버튼 가운데 표시) */
export function zoomLabel(step: number): string {
  const i = clampZoomStep(step);
  return i === 0 ? "맞춤" : `${Math.round(ZOOM_STEPS[i] * 100)}%`;
}
