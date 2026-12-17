export interface ClassSubCategory {
  id: string;
  name: string;
}

export interface ClassCardSetting {
  slug: string;
  categoryId: string | null;
  hidden?: boolean;
}

export interface ClassLayout {
  heroBadge: string;
  heroTitle: string;
  heroDescription: string;
  categories: ClassSubCategory[];
  cards: ClassCardSetting[];
}

export const DEFAULT_CLASS_CATEGORIES: readonly ClassSubCategory[] = [
  { id: "prompt-dict", name: "사전 · 프롬프트" },
  { id: "analysis", name: "분석 · 설계" },
  { id: "practice", name: "실전 활용" },
];

export const DEFAULT_CLASS_LAYOUT: ClassLayout = {
  heroBadge: "AI Class · 바이브코딩 교육",
  heroTitle: "바이브코딩 교육에 바로 쓰는 실전 자동화 도구",
  heroDescription:
    "프롬프트 생성, 화면·기능 분석, 실제 활용까지 바이브코딩 수업과 실습에서 사용하는 자동화 프로그램을 한곳에 모았습니다.",
  categories: DEFAULT_CLASS_CATEGORIES.map((c) => ({ ...c })),
  cards: [],
};

const MAX_CATEGORIES = 20;

function cleanText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function parseClassLayout(raw: unknown): ClassLayout {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_CLASS_LAYOUT,
      categories: DEFAULT_CLASS_LAYOUT.categories.map((c) => ({ ...c })),
      cards: [],
    };
  }

  const obj = raw as Record<string, unknown>;
  const heroBadge = cleanText(obj.heroBadge, DEFAULT_CLASS_LAYOUT.heroBadge, 80);
  const heroTitle = cleanText(obj.heroTitle, DEFAULT_CLASS_LAYOUT.heroTitle, 140);
  const heroDescription = cleanText(
    obj.heroDescription,
    DEFAULT_CLASS_LAYOUT.heroDescription,
    400
  );

  const categories: ClassSubCategory[] = [];
  const seenCatIds = new Set<string>();
  if (Array.isArray(obj.categories)) {
    for (const entry of obj.categories) {
      if (categories.length >= MAX_CATEGORIES) break;
      if (!entry || typeof entry !== "object") continue;
      const item = entry as Record<string, unknown>;
      const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
      const name = typeof item.name === "string" ? item.name.trim().slice(0, 40) : "";
      if (!id || !name || seenCatIds.has(id)) continue;
      seenCatIds.add(id);
      categories.push({ id, name });
    }
  } else {
    for (const c of DEFAULT_CLASS_CATEGORIES) {
      seenCatIds.add(c.id);
      categories.push({ ...c });
    }
  }

  const cards: ClassCardSetting[] = [];
  const seenSlugs = new Set<string>();
  if (Array.isArray(obj.cards)) {
    for (const entry of obj.cards) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as Record<string, unknown>;
      const slug = typeof item.slug === "string" ? item.slug.trim() : "";
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      const rawCatId =
        typeof item.categoryId === "string" && seenCatIds.has(item.categoryId)
          ? item.categoryId
          : null;
      cards.push({
        slug,
        categoryId: rawCatId,
        hidden: Boolean(item.hidden),
      });
    }
  }

  return {
    heroBadge,
    heroTitle,
    heroDescription,
    categories,
    cards,
  };
}

/**
 * 저장된 레이아웃의 카드 순서·소분류·숨김 설정을 현재 DB의 Class 프로그램 목록과 합친다.
 * - DB에서 사라진 slug는 제외
 * - 새로 등록된 Class 프로그램은 맨 뒤에 자동 추가(숨김 해제, 미분류)
 */
export function mergeClassLayout(
  layout: ClassLayout,
  programSlugs: readonly string[]
): ClassCardSetting[] {
  const validSlugs = new Set(programSlugs);
  const validCatIds = new Set(layout.categories.map((c) => c.id));
  const merged: ClassCardSetting[] = [];
  const seen = new Set<string>();

  for (const card of layout.cards) {
    if (!validSlugs.has(card.slug) || seen.has(card.slug)) continue;
    seen.add(card.slug);
    merged.push({
      slug: card.slug,
      categoryId: card.categoryId && validCatIds.has(card.categoryId) ? card.categoryId : null,
      hidden: Boolean(card.hidden),
    });
  }

  for (const slug of programSlugs) {
    if (seen.has(slug)) continue;
    seen.add(slug);
    merged.push({ slug, categoryId: null, hidden: false });
  }

  return merged;
}

export function moveItem<T>(items: readonly T[], index: number, delta: -1 | 1): T[] {
  const nextIndex = index + delta;
  if (index < 0 || index >= items.length || nextIndex < 0 || nextIndex >= items.length) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(index, 1);
  copy.splice(nextIndex, 0, moved);
  return copy;
}

export function createCategoryId(name: string, existingIds: readonly string[]): string {
  const existing = new Set(existingIds);
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9가-힣]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "group";
  if (!existing.has(base)) return base;
  let n = 2;
  while (existing.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
