import { pinnedCategoryName, pinnedNameKey, pinnedTrim } from "./canon/pinnedName";
import { pinnedParseUrl } from "./canon/pinnedUrl";

export const referenceSites = [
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

export const ALLOWED_REFERENCE_BADGES = [
  "free",
  "new",
  "best",
  "sale",
  "recommended",
  "premium",
  "coming",
] as const;

export type ReferenceBadgeKey = (typeof ALLOWED_REFERENCE_BADGES)[number];
const ALLOWED_BADGE_SET = new Set<string>(ALLOWED_REFERENCE_BADGES);

export type ReferenceCategory = { id: string; name: string };
export type ReferenceCardPosition = {
  slug: string;
  categoryId: string | null;
  href?: string;
  hidden?: boolean;
  requiredGradeId?: string | null;
  badges?: string[];
};
export type ReferenceLayout = {
  heroBadge?: string;
  heroTitle?: string;
  heroDescription?: string;
  categories: ReferenceCategory[];
  cards: ReferenceCardPosition[];
};

export const DEFAULT_REFERENCE_HERO = {
  heroBadge: "레퍼런스",
  heroTitle: "AI 자동화로 구축되는 나만의 비즈니스 사이트를 경험해 보세요",
  heroDescription:
    "기획부터 디자인·운영 자동화까지, 실제 구축되어 운영 중인 레퍼런스 사이트를 직접 둘러보세요.",
} as const;

export const defaultReferenceLayout: ReferenceLayout = {
  ...DEFAULT_REFERENCE_HERO,
  categories: [
    { id: "education-real-estate", name: "교육 · 부동산" },
    { id: "content-video", name: "콘텐츠 · 영상" },
    { id: "industrial-parts", name: "제조 · 산업부품" },
  ],
  cards: referenceSites.map(({ slug, categoryId }) => ({ slug, categoryId })),
};

const idPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// 분류 이름·주소는 판을 고정한 규칙으로만 정한다(공통 판정 계약 ref-catalog-v1, lib/references/canon).
export function categoryName(value: string) {
  return pinnedCategoryName(value);
}

const URL_PRECHECK = (value: string) =>
  value.length <= 2048 && /^https?:\/\/[^/\\?#]/i.test(value) &&
  !/[\u0000-\u0020\u007f\\]/.test(value) && !/^https?:\/\/[^/?#]*@/i.test(value);

export function normalizeReferenceUrl(input: string): string | null {
  const value = pinnedTrim(input);
  if (!URL_PRECHECK(value)) return null;
  const url = pinnedParseUrl(value);
  if (!url || !url.hostname || url.username || url.password || url.href.length > 2048) return null;
  return url.href;
}

function parseHeroText(value: unknown, fallback: string, maxLen: number): string | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export type ReferenceNameStatus =
  | { status: "ok" }
  | { status: "legacy_conflict"; pairs: Array<[string, string]> }; // 분류 ID 쌍(정렬)

type NameMode =
  | { kind: "strict" }
  | { kind: "stored" }
  | { kind: "save"; previous: ReferenceLayout | null };

type CoreResult =
  | { ok: true; layout: ReferenceLayout; nameStatus: ReferenceNameStatus }
  | { ok: false; newConflict?: [string, string] };

function parseCore(input: unknown, mode: NameMode): CoreResult {
  if (!isRecord(input) || !Array.isArray(input.categories) || input.categories.length > 100 ||
      !Array.isArray(input.cards) || input.cards.length > 250) return { ok: false };

  const heroBadge = parseHeroText(input.heroBadge, DEFAULT_REFERENCE_HERO.heroBadge, 80);
  const heroTitle = parseHeroText(input.heroTitle, DEFAULT_REFERENCE_HERO.heroTitle, 140);
  const heroDescription = parseHeroText(input.heroDescription, DEFAULT_REFERENCE_HERO.heroDescription, 400);
  if (heroBadge === null || heroTitle === null || heroDescription === null) return { ok: false };

  // 저장 모드: 직전 저장본에서 같은 ID·같은 바이트로 남은 분류와 카드 주소는 그대로 둔다(기존 값 보존).
  const prevNames = new Map<string, string>();
  const prevHrefs = new Map<string, string>();
  if (mode.kind === "save" && mode.previous) {
    for (const c of mode.previous.categories) prevNames.set(c.id, c.name);
    for (const c of mode.previous.cards) if (c.href) prevHrefs.set(c.slug, c.href);
  }

  const categories: ReferenceCategory[] = [];
  const cards: ReferenceCardPosition[] = [];
  const ids = new Set<string>();
  const reserved = new Set([pinnedNameKey("전체"), pinnedNameKey("미분류")]);
  const owner = new Map<string, string>(); // 이름 키 → 먼저 나온 분류 ID
  const unchanged = new Set<string>();     // 직전 저장본과 같은 바이트인 분류 ID
  const legacyPairs: Array<[string, string]> = [];
  for (const category of input.categories) {
    if (!isRecord(category) || typeof category.id !== "string" || !idPattern.test(category.id) ||
        ids.has(category.id) || typeof category.name !== "string") return { ok: false };
    let name: string;
    if (mode.kind === "stored") {
      name = category.name; // 읽기: 저장된 바이트 그대로(다시 정규화·중복 판정하지 않음)
      if (name.length < 1 || name.length > 50) return { ok: false };
      ids.add(category.id);
      categories.push({ id: category.id, name });
      continue;
    }
    if (mode.kind === "save" && prevNames.get(category.id) === category.name) {
      name = category.name;
      unchanged.add(category.id);
    } else {
      name = pinnedCategoryName(category.name);
    }
    const key = pinnedNameKey(name);
    if (name.length < 1 || name.length > 50 || reserved.has(key)) return { ok: false };
    const other = owner.get(key);
    if (other !== undefined) {
      // 기존 충돌: 두 분류 모두 직전 저장본과 같은 ID·같은 바이트일 때만 유지 허용. 그 밖의 충돌은 새 충돌로 거부.
      if (mode.kind === "save" && unchanged.has(other) && unchanged.has(category.id)) {
        legacyPairs.push(other < category.id ? [other, category.id] : [category.id, other]);
      } else {
        return { ok: false, newConflict: [other, category.id] };
      }
    } else {
      owner.set(key, category.id);
    }
    ids.add(category.id);
    categories.push({ id: category.id, name });
  }
  const slugs = new Set<string>();
  for (const card of input.cards) {
    if (!isRecord(card) || typeof card.slug !== "string" || !idPattern.test(card.slug) || slugs.has(card.slug) ||
        (card.categoryId !== null && (typeof card.categoryId !== "string" || !ids.has(card.categoryId)))) return { ok: false };
    slugs.add(card.slug);
    const position: ReferenceCardPosition = { slug: card.slug, categoryId: card.categoryId };
    if (card.href !== undefined) {
      let href: string | null = null;
      if (typeof card.href === "string") {
        if (mode.kind === "stored") href = URL_PRECHECK(card.href) ? card.href : null; // 읽기: 저장값 그대로
        else if (mode.kind === "save" && prevHrefs.get(card.slug) === card.href) href = card.href; // 바꾸지 않은 주소 보존
        else href = normalizeReferenceUrl(card.href);
      }
      if (!href) return { ok: false };
      position.href = href;
    }
    if (card.hidden !== undefined) {
      if (typeof card.hidden !== "boolean") return { ok: false };
      if (card.hidden) position.hidden = true;
    }
    if (card.requiredGradeId !== undefined && card.requiredGradeId !== null) {
      if (typeof card.requiredGradeId !== "string" || card.requiredGradeId.length > 100) return { ok: false };
      const trimmedGrade = pinnedTrim(card.requiredGradeId);
      if (trimmedGrade) position.requiredGradeId = trimmedGrade;
    }
    if (card.badges !== undefined) {
      if (!Array.isArray(card.badges) || card.badges.length > 20) return { ok: false };
      const validBadges: string[] = [];
      const seenBadges = new Set<string>();
      for (const b of card.badges) {
        if (typeof b !== "string") return { ok: false };
        if (ALLOWED_BADGE_SET.has(b) && !seenBadges.has(b)) {
          seenBadges.add(b);
          validBadges.push(b);
        }
      }
      if (validBadges.length > 0) position.badges = validBadges;
    }
    cards.push(position);
  }
  legacyPairs.sort((a, b) => (a[0] + "\u0000" + a[1]).localeCompare(b[0] + "\u0000" + b[1]));
  return {
    ok: true,
    layout: { heroBadge, heroTitle, heroDescription, categories, cards },
    nameStatus: legacyPairs.length ? { status: "legacy_conflict", pairs: legacyPairs } : { status: "ok" },
  };
}

// 엄격 검사(직전 저장본 없음): 충돌은 모두 거부.
export function parseReferenceLayout(input: unknown): ReferenceLayout | null {
  const r = parseCore(input, { kind: "strict" });
  return r.ok ? r.layout : null;
}

// 읽기: 저장된 이름·주소 바이트를 그대로 둔다(기존 데이터 무변경 호환). 권한 데이터는 DB 판정 결과와 결속된 값.
export function parseStoredReferenceLayout(input: unknown): ReferenceLayout | null {
  const r = parseCore(input, { kind: "stored" });
  return r.ok ? r.layout : null;
}

// 저장: 직전 저장본 기준으로 기존 충돌은 유지 허용, 새 충돌은 거부(분류 ID로 식별, 순서 무관).
export function parseReferenceLayoutForSave(input: unknown, previous: ReferenceLayout | null):
  | { ok: true; layout: ReferenceLayout; nameStatus: ReferenceNameStatus }
  | { ok: false; newConflict?: [string, string] } {
  return parseCore(input, { kind: "save", previous });
}

// 레퍼런스에서 빠진 AI Class 전용 분류(12-16 기능 사전 카드 제거). 옛 저장본에 남아 있어도
// 그 분류에 남은 카드가 없으면 화면에서 숨긴다 — 저장값(DB)은 바꾸지 않는다.
const RETIRED_CATEGORY_IDS = new Set(["aimaster-class"]);

export function mergeReferenceLayout(layout: ReferenceLayout): ReferenceLayout {
  const currentSlugs = new Set(referenceSites.map(({ slug }) => slug));
  const cards = layout.cards.filter(({ slug }) => currentSlugs.has(slug));
  const usedCategoryIds = new Set(cards.map(({ categoryId }) => categoryId));
  const categories = layout.categories.filter(
    ({ id }) => !RETIRED_CATEGORY_IDS.has(id) || usedCategoryIds.has(id)
  );
  const saved = new Set(cards.map(({ slug }) => slug));

  for (const site of referenceSites) {
    if (saved.has(site.slug)) continue;
    let category = categories.find(({ id }) => id === site.categoryId);
    // Add the default category when introducing Edward to a previously saved layout.
    if (!category && site.slug === "edward-parts-platform") {
      const initial = defaultReferenceLayout.categories.find(({ id }) => id === site.categoryId);
      if (initial) {
        category = categories.find(({ name }) => pinnedNameKey(name) === pinnedNameKey(initial.name));
        if (!category && categories.length < 100) {
          category = initial;
          categories.push(category);
        }
      }
    }
    cards.push({ slug: site.slug, categoryId: category?.id ?? null });
  }
  return {
    heroBadge: layout.heroBadge?.trim() || DEFAULT_REFERENCE_HERO.heroBadge,
    heroTitle: layout.heroTitle?.trim() || DEFAULT_REFERENCE_HERO.heroTitle,
    heroDescription: layout.heroDescription?.trim() || DEFAULT_REFERENCE_HERO.heroDescription,
    categories,
    cards,
  };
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
