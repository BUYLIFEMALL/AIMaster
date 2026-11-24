// 결과 크게 보기의 확대·이동 계산(순수 함수 — 브라우저 없이 시험)
// 그림의 왼쪽 위를 기준점(transform-origin: 0 0)으로 translate(x, y) scale(s)를 건다.

export interface ZoomView { s: number; x: number; y: number }

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 8;
export const ZOOM_IDENTITY: ZoomView = { s: 1, x: 0, y: 0 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** (px, py)는 그림 원래 자리 왼쪽 위 기준 화면 좌표. 그 점이 확대 전후 같은 자리에 머물게 한다 */
export function zoomAt(v: ZoomView, px: number, py: number, factor: number): ZoomView {
  const s = clamp(v.s * factor, ZOOM_MIN, ZOOM_MAX);
  if (s === ZOOM_MIN) return ZOOM_IDENTITY;
  const k = s / v.s;
  return { s, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

/** 휠 한 칸(deltaY)을 배율로 — 아래로 굴리면 축소, 위로 굴리면 확대(트랙패드의 작은 값도 부드럽게) */
export function wheelFactor(deltaY: number): number {
  return Math.exp(clamp(-deltaY, -300, 300) * 0.0015);
}

/** 끌어서 이동 — 1배일 때는 움직이지 않는다 */
export function panBy(v: ZoomView, dx: number, dy: number): ZoomView {
  if (v.s <= ZOOM_MIN) return ZOOM_IDENTITY;
  return { s: v.s, x: v.x + dx, y: v.y + dy };
}

/** 두 번 누르기: 1배면 그 점을 중심으로 2배, 확대돼 있으면 원래대로 */
export function toggleAt(v: ZoomView, px: number, py: number): ZoomView {
  return v.s > ZOOM_MIN ? ZOOM_IDENTITY : zoomAt(v, px, py, 2);
}

export type ZoomKey = "in" | "out" | "reset" | "close" | null;
export function zoomKey(key: string): ZoomKey {
  if (key === "+" || key === "=") return "in";
  if (key === "-" || key === "_") return "out";
  if (key === "0") return "reset";
  if (key === "Escape") return "close";
  return null;
}
