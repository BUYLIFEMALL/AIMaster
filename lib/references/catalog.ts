export const referenceSites = [
  {
    slug: "aimaster-class",
    name: "프로그램 기능 주문 사전",
    categoryId: "aimaster-class",
    keywords: "AIMaster Class 프로그램 기능 주문 사전 150 기능 사전 문제 검색 주문서 복사 BUYLIFE",
    description: "일상어로 기능을 찾고 적용 전후를 비교한 뒤, 내 프로그램에 맞는 주문서를 복사하는 150종 기능 사전입니다.",
    href: "/references/aimaster-class",
    image: "/references/aimaster-class.png",
    imageAlt: "AIMaster Class 프로그램 기능 주문 사전 표지",
  },
  {
    slug: "shinhwa-ai",
    name: "신화AI 중개실무",
    categoryId: "education-real-estate",
    keywords: "신화AI shinhwa ai 부동산 공인중개사 중개실무 교육 강의 자료",
    description: "공인중개사를 위한 AI 실무 강의와 업무 자료를 제공하는 교육 사이트입니다.",
    href: "https://shinhwa.xyz/",
    image: "/references/shinhwa-ai.png",
    imageAlt: "햇빛이 드는 상담실 책상 위 아파트 모형과 설계 도면",
  },
  {
    slug: "dream-ai-studio",
    name: "드림AI 스튜디오",
    categoryId: "content-video",
    keywords: "드림AI Dream AI Studio 영상 제작 편집 프로젝트 스튜디오",
    description: "AI 영상 제작 작업을 프로젝트별로 관리하는 스튜디오입니다.",
    href: "https://dream-ai-studio-orpin.vercel.app/",
    image: "/references/dream-ai-studio.png",
    imageAlt: "해안 영상과 편집 타임라인이 놓인 모니터",
  },
  {
    slug: "edward-parts-platform",
    name: "에드워드 파츠 앤 콤포넌츠",
    categoryId: "industrial-parts",
    keywords: "에드워드 파츠 Edward 산업 부품 자동화 FA 금형 도면 가공 견적 소싱",
    description: "자동화·금형 등 산업용 부품을 검색하고 도면 기반 맞춤 가공 견적을 요청하는 기업용 플랫폼입니다.",
    href: "https://edward-parts-platform.vercel.app/",
    image: "/references/edward-parts-platform.png",
    imageAlt: "작업대 위에 놓인 금속 볼트·너트·와셔와 부품 규격 측정기",
  },
];

export type ReferenceCategory = { id: string; name: string };
export type ReferenceCardPosition = { slug: string; categoryId: string | null; href?: string };
export type ReferenceLayout = { categories: ReferenceCategory[]; cards: ReferenceCardPosition[] };

export const defaultReferenceLayout: ReferenceLayout = {
  categories: [
    { id: "aimaster-class", name: "AIMaster Class" },
    { id: "education-real-estate", name: "교육 · 부동산" },
    { id: "content-video", name: "콘텐츠 · 영상" },
    { id: "industrial-parts", name: "제조 · 산업부품" },
  ],
  cards: referenceSites.map(({ slug, categoryId }) => ({ slug, categoryId })),
};

const idPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function categoryName(value: string) {
  return value.trim().normalize("NFC");
}

export function normalizeReferenceUrl(input: string): string | null {
  const value = input.trim();
  if (value.length > 2048 || !/^https?:\/\/[^/\\?#]/i.test(value) ||
      /[\u0000-\u0020\u007f\\]/.test(value) || /^https?:\/\/[^/?#]*@/i.test(value)) return null;

  try {
    const url = new URL(value);
    if (!url.hostname || url.username || url.password || url.href.length > 2048) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function parseReferenceLayout(input: unknown): ReferenceLayout | null {
  if (!isRecord(input) || !Array.isArray(input.categories) || input.categories.length > 100 ||
      !Array.isArray(input.cards) || input.cards.length > 250) return null;

  const categories: ReferenceCategory[] = [];
  const cards: ReferenceCardPosition[] = [];
  const ids = new Set<string>();
  const names = new Set(["전체", "미분류"]);
  const slugs = new Set<string>();
  for (const category of input.categories) {
    if (!isRecord(category) || typeof category.id !== "string" || !idPattern.test(category.id) ||
        ids.has(category.id) || typeof category.name !== "string") return null;
    const name = categoryName(category.name);
    const normalized = name.toLocaleLowerCase("ko");
    if (name.length < 1 || name.length > 50 || names.has(normalized)) return null;
    ids.add(category.id);
    names.add(normalized);
    categories.push({ id: category.id, name });
  }
  for (const card of input.cards) {
    if (!isRecord(card) || typeof card.slug !== "string" || !idPattern.test(card.slug) || slugs.has(card.slug) ||
        (card.categoryId !== null && (typeof card.categoryId !== "string" || !ids.has(card.categoryId)))) return null;
    slugs.add(card.slug);
    const position = { slug: card.slug, categoryId: card.categoryId };
    if (card.href === undefined) {
      cards.push(position);
    } else {
      const href = typeof card.href === "string" ? normalizeReferenceUrl(card.href) : null;
      if (!href) return null;
      cards.push({ ...position, href });
    }
  }
  return { categories, cards };
}

export function mergeReferenceLayout(layout: ReferenceLayout): ReferenceLayout {
  const currentSlugs = new Set(referenceSites.map(({ slug }) => slug));
  const categories = [...layout.categories];
  const cards = layout.cards.filter(({ slug }) => currentSlugs.has(slug));
  const saved = new Set(cards.map(({ slug }) => slug));

  for (const site of referenceSites) {
    if (saved.has(site.slug)) continue;
    let category = categories.find(({ id }) => id === site.categoryId);
    // Add the default category when introducing Edward to a previously saved layout.
    if (!category && site.slug === "edward-parts-platform") {
      const initial = defaultReferenceLayout.categories.find(({ id }) => id === site.categoryId);
      if (initial) {
        category = categories.find(({ name }) => name.toLocaleLowerCase("ko") === initial.name.toLocaleLowerCase("ko"));
        if (!category && categories.length < 100) {
          category = initial;
          categories.push(category);
        }
      }
    }
    cards.push({ slug: site.slug, categoryId: category?.id ?? null });
  }
  return { categories, cards };
}

export function hasEveryReferenceCard(layout: ReferenceLayout) {
  const slugs = new Set(layout.cards.map(({ slug }) => slug));
  return slugs.size === referenceSites.length && referenceSites.every(({ slug }) => slugs.has(slug));
}

export function moveItem<T>(items: T[], position: number, direction: -1 | 1): T[] {
  const destination = position + direction;
  if (position < 0 || position >= items.length || destination < 0 || destination >= items.length) return items;
  const result = [...items];
  [result[position], result[destination]] = [result[destination], result[position]];
  return result;
}
