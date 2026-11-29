/**
 * 2026-11-29 MOV-ONESTOP-CAPTION-SAFEAREA E안: 쇼츠·릴스·틱톡 공통 안전 영역(1080×1920 기준, 미리보기 전용 표시).
 * 근거: HyperFrames 검사기 SOCIAL_SAFE_AREAS를 1080×1920으로 환산한 세 플랫폼의 교집합
 *   TikTok  y 240~840 → x 120~960, y 840~1260 → x 120~780(아래쪽 오른쪽 버튼 줄이 더 넓음)
 *   Reels   y 269~1248 → x 65~1015
 *   Shorts  y 288~1248 → x 48~888
 *   → 공통: 위 구간 y 288~840 · x 120~888, 아래 구간 y 840~1248 · x 120~780.
 * 2026-11-29 MOV-ONESTOP-SAFEAREA-LOWER-BAND-FIX: 사각형 하나(right=888)로 잡아 아래 구간 x 780~888이
 *   안전으로 보이던 것을 구간별로 고쳤다. 상세: .ai/results/MOV-ONESTOP-CAPTION-SAFEAREA-CC-MOVIE-01/RESULT.md
 */
export type SafeSegment = { top: number; bottom: number; left: number; right: number };
export type Box = { left: number; right: number; top: number; bottom: number };

/** 위에서 아래 순서. 한 구간은 세로 [top, bottom) */
export const SAFE_SEGMENTS: readonly SafeSegment[] = [
  { top: 288, bottom: 840, left: 120, right: 888 },
  { top: 840, bottom: 1248, left: 120, right: 780 },
];
export const SAFE_TOP = SAFE_SEGMENTS[0].top;
export const SAFE_BOTTOM = SAFE_SEGMENTS[SAFE_SEGMENTS.length - 1].bottom;

const FRAME_W = 1080;
const FRAME_H = 1920;
const CENTER_X = FRAME_W / 2; // 자막은 가운데 정렬(scene.ts)
const CAPTION_PX = 58; // scene.ts 자막 기본 글자 크기(px) × captions.size
const HALF_RATIO = 0.8; // 띠형 상자 반높이 0.775배를 넉넉히 올림

/** 세로 [top, bottom]이 걸치는 구간들. 아래 끝이 구간 위 끝과 같으면 걸치지 않음 */
function overlapping(top: number, bottom: number): SafeSegment[] {
  return SAFE_SEGMENTS.filter((s) => bottom > s.top && top < s.bottom);
}

/** 상자가 공통 안전 영역 안에 있는가 — 걸치는 모든 구간의 가로 한계를 함께 지켜야 한다(구간 경계를 넘는 상자 포함) */
export function boxInSafeArea(b: Box): boolean {
  if (b.top < SAFE_TOP || b.bottom > SAFE_BOTTOM) return false;
  return overlapping(b.top, b.bottom).every((s) => b.left >= s.left && b.right <= s.right);
}

/** 점(x, y)이 가리는 영역인가(미리보기 빨간 칠과 같은 판정) */
export function pointObscured(x: number, y: number): boolean {
  const s = SAFE_SEGMENTS.find((seg) => y >= seg.top && y < seg.bottom);
  return !s || x < s.left || x >= s.right;
}

/** 미리보기에 빨갛게 칠할 사각형 [x, y, w, h] — pointObscured와 같은 영역 */
export function safeOverlayZones(w = FRAME_W, h = FRAME_H): [number, number, number, number][] {
  const zones: [number, number, number, number][] = [[0, 0, w, SAFE_TOP], [0, SAFE_BOTTOM, w, h - SAFE_BOTTOM]];
  for (const s of SAFE_SEGMENTS) {
    zones.push([0, s.top, s.left, s.bottom - s.top]);
    zones.push([s.right, s.top, w - s.right, s.bottom - s.top]);
  }
  return zones;
}

function halfHeight(size: number): number {
  return Math.ceil(CAPTION_PX * size * HALF_RATIO);
}

/** 자막 상자(가운데 정렬). y는 화면 아래에서 잰 자막 가운데 높이(scene.ts `H - captions.y`), width는 상자 너비 */
export function captionBox(y: number, size: number, width: number): Box {
  const cy = FRAME_H - y, half = halfHeight(size);
  return { left: CENTER_X - width / 2, right: CENTER_X + width / 2, top: cy - half, bottom: cy + half };
}

/** 자막 아래 끝 높이(px, 위에서 잼) */
export function captionBottom(y: number, size: number): number {
  return FRAME_H - y + halfHeight(size);
}

/** 세 플랫폼 모두에서 아래쪽 버튼·글에 가리지 않는 가장 작은 y(세로만) */
export function minSafeCaptionY(size: number): number {
  return FRAME_H - SAFE_BOTTOM + halfHeight(size);
}

/** 이 높이에서 가운데 정렬 자막이 가리지 않는 최대 너비(px). 세로로 벗어나면 0 */
export function maxCaptionWidth(y: number, size: number): number {
  const cy = FRAME_H - y, half = halfHeight(size), top = cy - half, bottom = cy + half;
  if (top < SAFE_TOP || bottom > SAFE_BOTTOM) return 0;
  return Math.min(...overlapping(top, bottom).map((s) => 2 * Math.min(CENTER_X - s.left, s.right - CENTER_X)));
}

/** 세로 위치가 안전한가(위·아래 끝 모두). width를 주면 그 너비의 가로까지 구간별로 함께 본다 */
export function captionInSafeArea(y: number, size: number, width?: number): boolean {
  if (width === undefined) return captionBottom(y, size) <= SAFE_BOTTOM && FRAME_H - y - halfHeight(size) >= SAFE_TOP;
  return boxInSafeArea(captionBox(y, size, width));
}
