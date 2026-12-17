import type { Category } from "@/types/database.types";

type SupabaseLike = {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

type CategorySlugRef = { slug?: string | null } | { slug?: string | null }[] | null | undefined;

/**
 * 2026-12-07 주인님 지시: 「레퍼런스 싸이트」(slug: reference)는 별도 /references 메뉴 전용이므로
 * 메인 홈(/)과 프로그램 목록(/programs)의 카테고리 칩·프로그램 목록에 추가·노출하지 않는다.
 */
export const CATALOG_EXCLUDED_CATEGORY_SLUGS = new Set(["reference"]);

export function isCatalogExcludedCategory(category: CategorySlugRef): boolean {
  const c = Array.isArray(category) ? category[0] : category;
  return Boolean(c?.slug && CATALOG_EXCLUDED_CATEGORY_SLUGS.has(c.slug));
}

/**
 * 2026-12-16 주인님 지시: 「Class」(slug: class)는 별도 /class 페이지에서 운영·관리하므로
 * 메인 홈(/)과 프로그램 목록(/programs)의 일반 카탈로그·카테고리 칩에서는 분리한다.
 * 단, 개별 상세 페이지(/programs/[slug])·회원 대시보드·구독·검색엔진 색인은 그대로 유지한다.
 */
export const DEDICATED_CATALOG_CATEGORY_SLUGS = new Set(["reference", "class"]);

export function isDedicatedCatalogCategory(category: CategorySlugRef): boolean {
  const c = Array.isArray(category) ? category[0] : category;
  return Boolean(c?.slug && DEDICATED_CATALOG_CATEGORY_SLUGS.has(c.slug));
}

/**
 * 공개 프로그램이 1개 이상 있는 공개 상위 카테고리만 돌려준다(2026-10-24 주인님 결정). 관리자 화면은 쓰지 않는다.
 * canViewInternal(관리자·내부 열람 계정)이면 비공개(내부용, 예: REA) 카테고리도 함께 돌려준다(2026-11-11, docs/REA_CATEGORY_POLICY.md).
 */
export async function getVisibleCategories(supabase: SupabaseLike, canViewInternal = false) {
  let categoryQuery = supabase.from("categories").select("*").is("parent_id", null);
  if (!canViewInternal) categoryQuery = categoryQuery.eq("is_public", true);
  const [{ data: categories }, { data: programs }] = await Promise.all([
    categoryQuery.order("sort_order"),
    supabase.from("programs").select("category_id").eq("is_active", true),
  ]);
  const used = new Set((programs ?? []).map((p: { category_id: string | null }) => p.category_id));
  return ((categories ?? []) as Category[]).filter((c) => used.has(c.id) && !isDedicatedCatalogCategory(c));
}
