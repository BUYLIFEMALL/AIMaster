// 갤러리·캡션 보존의 순수 함수 — 2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_GALLERY.md.

/** 캡션은 한 번에 3개(감성·위트·질문)씩 만들어진다 */
export const CAPTION_SET_SIZE = 3;
/** 서버가 받는 10개 안에서 묶음 3개 */
const KEEP = CAPTION_SET_SIZE * 3;

export const CAPTION_SAVE_FAILED = "캡션을 갤러리에 저장하지 못했습니다. 필요한 글은 복사해 두세요.";

/** 새로 만든 캡션을 맨 앞에. 넘치면 가운데를 빼고 처음 만든 묶음은 남긴다 */
export function keepCaptions(fresh: string[], previous: string[]): string[] {
  if (!fresh.length || fresh.every((c, i) => c === previous[i])) return previous;
  const all = [...fresh, ...previous];
  return all.length <= KEEP ? all : [...all.slice(0, KEEP - CAPTION_SET_SIZE), ...all.slice(-CAPTION_SET_SIZE)];
}

export function captionSets(captions: string[]): { title: string; items: string[] }[] {
  const count = Math.ceil(captions.length / CAPTION_SET_SIZE);
  return Array.from({ length: count }, (_, i) => ({
    title: count === 1 ? "캡션" : i === 0 ? "최근 캡션" : i === count - 1 ? "처음 만든 캡션" : "이전 캡션",
    items: captions.slice(i * CAPTION_SET_SIZE, (i + 1) * CAPTION_SET_SIZE),
  }));
}

/** 나이·장소가 빈 채로 저장된 예전 요약(「세 모델 ·」)을 보기 좋게 */
export function gallerySummary(summary: string): string {
  return summary.trim().replace(/^세 /, "").replace(/\s*·$/, "") || "AI 인플루언서 화보";
}

/** 새로 받은 목록에 저장 중인 항목(hist_)과 아직 서버에 닿지 않은 캡션을 얹는다 */
export function mergeHistoryList<T extends { id: string; captions: string[] }>(fresh: T[], local: T[]): T[] {
  const before = new Map(local.map((h) => [h.id, h.captions]));
  return [
    ...local.filter((h) => h.id.startsWith("hist_")),
    ...fresh.map((h) => (h.captions.length ? h : { ...h, captions: before.get(h.id) ?? [] })),
  ];
}
