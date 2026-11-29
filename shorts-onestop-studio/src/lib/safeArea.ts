/**
 * 2026-11-29 MOV-ONESTOP-CAPTION-SAFEAREA E안: 쇼츠·릴스·틱톡 공통 안전 영역(1080×1920 기준, 미리보기 전용 표시).
 * 근거: HyperFrames 검사기 SOCIAL_SAFE_AREAS를 1080×1920으로 환산한 세 플랫폼의 교집합
 * (TikTok 240~1260·120~960, Reels 269~1248·65~1015, Shorts 288~1248·48~888 → 288~1248·120~888).
 * 상세: .ai/results/MOV-ONESTOP-CAPTION-SAFEAREA-CC-MOVIE-01/RESULT.md
 */
export const SAFE_AREA = { top: 288, bottom: 1248, left: 120, right: 888 } as const;

const FRAME_H = 1920;
const CAPTION_PX = 58; // scene.ts 자막 기본 글자 크기(px) × captions.size
const HALF_RATIO = 0.8; // 띠형 상자 반높이 0.775배를 넉넉히 올림

/** 자막 아래 끝 높이(px, 위에서 잼). y는 화면 아래에서 잰 자막 가운데 높이(scene.ts `H - captions.y`) */
export function captionBottom(y: number, size: number): number {
  return FRAME_H - y + Math.ceil(CAPTION_PX * size * HALF_RATIO);
}

/** 세 플랫폼 모두에서 아래쪽 버튼·글에 가리지 않는 가장 작은 y */
export function minSafeCaptionY(size: number): number {
  return FRAME_H - SAFE_AREA.bottom + Math.ceil(CAPTION_PX * size * HALF_RATIO);
}

export function captionInSafeArea(y: number, size: number): boolean {
  return captionBottom(y, size) <= SAFE_AREA.bottom;
}
