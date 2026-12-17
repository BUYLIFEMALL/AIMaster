// AI Class 목록 정렬 — 화면(class-catalog.tsx)과 시험이 같은 규칙을 쓴다.
// 동률이면 관리자가 정한 기본 순서(원래 목록 순서)를 지킨다.
export type ClassSortKey = "default" | "newest" | "likes" | "bookmarks";

export interface SortableClassItem {
  program: { id: string; created_at: string; like_count?: number | null };
}

export function sortClassItems<T extends SortableClassItem>(
  allItems: readonly T[],
  filtered: readonly T[],
  sort: ClassSortKey,
  options: { favorites?: readonly string[]; likeCounts?: Readonly<Record<string, number>> } = {}
): T[] {
  if (sort === "default") return [...filtered];
  const order = new Map(allItems.map((item, i) => [item.program.id, i]));
  const byDefault = (a: T, b: T) => (order.get(a.program.id) ?? 0) - (order.get(b.program.id) ?? 0);
  const time = (item: T) => new Date(item.program.created_at).getTime() || 0;
  // 저장이 성공한 추천 수가 있으면 그것을, 없으면 처음 받은 수를 쓴다.
  const likes = (item: T) => options.likeCounts?.[item.program.id] ?? item.program.like_count ?? 0;
  const fav = new Set(options.favorites ?? []);
  return [...filtered].sort((a, b) => {
    if (sort === "newest") return time(b) - time(a) || byDefault(a, b);
    if (sort === "likes") return likes(b) - likes(a) || byDefault(a, b);
    return Number(fav.has(b.program.id)) - Number(fav.has(a.program.id)) || byDefault(a, b);
  });
}
