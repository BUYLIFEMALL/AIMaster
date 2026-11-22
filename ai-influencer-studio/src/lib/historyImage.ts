// 히스토리에 보낼 원본 판정 — 2026-11-23, CC-SNS-01, 주인님 「원본 그대로 저장되게 하고 싶은데」.
// 줄이거나 다시 압축하지 않는다. 상한은 서버(historyStore.ts MAX_IMAGE_BYTES)와 같고, 시험이 두 값을 대조한다.

/** 요청 본문 4.5MB 한도 안(base64로 약 4.2MB) */
export const HISTORY_ORIGINAL_MAX_BYTES = 3 * 1024 * 1024;

/** 그대로 저장할 수 있는 data URL이면 그 글자 그대로, 아니면 null(부르는 쪽이 사본을 만든다) */
export function originalForHistory(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const m = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src);
  if (!m || m[1].length % 4 !== 0) return null;
  const pad = m[1].endsWith("==") ? 2 : m[1].endsWith("=") ? 1 : 0;
  return (m[1].length / 4) * 3 - pad <= HISTORY_ORIGINAL_MAX_BYTES ? src : null;
}
