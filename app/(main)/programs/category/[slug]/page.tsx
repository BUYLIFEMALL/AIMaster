import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import ProgramCard from "@/components/programs/ProgramCard";
import CategoryNav from "@/components/programs/CategoryNav";
import ProgramSearch from "@/components/programs/ProgramSearch";
import { createClient } from "@/lib/supabase/server";
import { getProgramAccessMap } from "@/lib/access/getProgramAccessMap";
import { getLikedProgramIds } from "@/lib/programs/likes";
import { getIsAdmin } from "@/lib/access/getIsAdmin";
import { getVisibleCategories, isCatalogExcludedCategory } from "@/lib/programs/visibleCategories";
import { canViewInternalForCurrentUser } from "@/lib/programs/internalCategories";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; sort?: string }>;
}

function safeDecode(v: string): string {
  try { return decodeURIComponent(v); } catch { return v; }
}

// 비공개(내부, 예: REA) 카테고리는 관리자·내부 열람 계정에게만 열린다(docs/REA_CATEGORY_POLICY.md)
// 레퍼런스 싸이트(reference)는 별도 /references 메뉴 전용이므로 프로그램 카테고리에서 제외(2026-12-07 주인님 지시)
async function getCategory(slug: string, canViewInternal: boolean) {
  if (isCatalogExcludedCategory({ slug })) return null;
  const supabase = await createClient();
  let query = supabase.from("categories").select("*").eq("slug", slug);
  if (!canViewInternal) query = query.eq("is_public", true);
  const { data } = await query.single();
  return data;
}

async function getCategories(canViewInternal: boolean) {
  const supabase = await createClient();
  return getVisibleCategories(supabase, canViewInternal);
}

async function getPrograms(categoryId: string, query?: string, sort?: string) {
  const supabase = await createClient();

  let dbQuery = supabase
    .from("programs")
    .select("*, category:categories(*), pricing_plans(*)")
    .eq("is_active", true)
    .eq("category_id", categoryId);

  if (query) {
    dbQuery = dbQuery.or(`name.ilike.%${query}%,short_desc.ilike.%${query}%`);
  }

  switch (sort) {
    case "newest":
      dbQuery = dbQuery.order("created_at", { ascending: false });
      break;
    case "price_low":
    case "price_high":
      dbQuery = dbQuery.order("sort_order");
      break;
    default:
      dbQuery = dbQuery.order("sort_order");
  }

  const { data } = await dbQuery;
  let programs = data ?? [];

  if (sort === "price_low" || sort === "price_high") {
    programs = programs.sort((a, b) => {
      const aMin = Math.min(...(a.pricing_plans?.filter((p: { is_active: boolean }) => p.is_active).map((p: { price: number }) => p.price) ?? [Infinity]));
      const bMin = Math.min(...(b.pricing_plans?.filter((p: { is_active: boolean }) => p.is_active).map((p: { price: number }) => p.price) ?? [Infinity]));
      return sort === "price_low" ? aMin - bMin : bMin - aMin;
    });
  }

  return programs;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  // 2026-10-21: slug에 &가 있는 카테고리(scraping&plan)는 주소에서 %26으로 넘어와 404가 났다 → 디코딩해서 찾는다
  const slug = safeDecode((await params).slug);
  const canViewInternal = await canViewInternalForCurrentUser(await createClient());
  const category = await getCategory(slug, canViewInternal);
  if (!category) return { title: "카테고리를 찾을 수 없습니다" };
  if (category.is_public === false) return { title: `${category.name} (내부)`, robots: { index: false, follow: false } };

  return {
    title: `${category.name} 프로그램`,
    description: `${category.name} 카테고리의 AI 마케팅 자동화 프로그램을 확인하세요.`,
    openGraph: {
      title: `${category.name} | AI Master`,
      description: `${category.name} 카테고리의 AI 마케팅 자동화 프로그램을 확인하세요.`,
    },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  // 2026-10-21: slug에 &가 있는 카테고리(scraping&plan)는 주소에서 %26으로 넘어와 404가 났다 → 디코딩해서 찾는다
  const slug = safeDecode((await params).slug);
  // 2026-12-16 주인님 지시: Class 카테고리는 별도 /class 페이지에서 운영·관리한다
  if (slug === "class") redirect("/class");
  const sp = await searchParams;

  const supabase = await createClient();
  const canViewInternal = await canViewInternalForCurrentUser(supabase);
  const category = await getCategory(slug, canViewInternal);
  if (!category) notFound();

  const [programs, categories] = await Promise.all([
    getPrograms(category.id, sp.q, sp.sort),
    getCategories(canViewInternal),
  ]);
  const accessByProgramId = await getProgramAccessMap(supabase, programs);
  const isAdmin = await getIsAdmin(supabase);
  const { loggedIn, liked: likedSet } = await getLikedProgramIds(supabase);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10">
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">
          {category.name}
        </h1>
        <p className="text-subtext text-lg">
          {category.name} 카테고리의 마케팅 자동화 프로그램
        </p>
      </div>

      {/* Search + Sort */}
      <Suspense>
        <div className="mb-6">
          <ProgramSearch basePath={`/programs/category/${encodeURIComponent(slug)}`} />
        </div>
      </Suspense>

      {/* Category Filter */}
      <Suspense>
        <div className="mb-8">
          <CategoryNav categories={categories} activeSlug={slug} />
        </div>
      </Suspense>

      {/* Results count */}
      {sp.q && (
        <p className="text-subtext text-sm mb-4">
          &quot;{sp.q}&quot; 검색 결과: {programs.length}개
        </p>
      )}

      {/* Programs Grid */}
      {programs.length === 0 ? (
        <div className="text-center py-20 text-subtext">
          {sp.q ? (
            <>
              <p className="text-xl mb-2">&quot;{sp.q}&quot; 검색 결과가 없습니다</p>
              <p className="text-sm">다른 키워드로 검색해보세요</p>
            </>
          ) : (
            <>
              <p className="text-xl mb-2">이 카테고리에 등록된 프로그램이 없습니다</p>
              <p className="text-sm">곧 새로운 프로그램이 업로드될 예정입니다</p>
            </>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {programs.map((program) => (
            <ProgramCard key={program.id} program={program} hasAccess={accessByProgramId.get(program.id)} isAdmin={isAdmin} liked={likedSet.has(program.id)} loggedIn={loggedIn} />
          ))}
        </div>
      )}
    </div>
  );
}
