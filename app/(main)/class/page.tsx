import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getProgramAccessMap } from "@/lib/access/getProgramAccessMap";
import { getLikedProgramIds } from "@/lib/programs/likes";
import { getIsAdmin } from "@/lib/access/getIsAdmin";
import { DEFAULT_CLASS_LAYOUT, mergeClassLayout } from "@/lib/class/catalog";
import { readClassSettings } from "@/lib/class/settings";
import type { Program } from "@/types/database.types";
import ClassCatalog, { type ClassCatalogItem } from "./class-catalog";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export const metadata: Metadata = {
  title: "AI Class · 바이브코딩 교육 자동화 프로그램",
  description:
    "바이브코딩 교육에 사용하는 프롬프트 생성, 분석, 실전 활용 자동화 프로그램을 한곳에서 만나보세요.",
};

export default async function ClassPage() {
  const supabase = await createClient();

  const [{ data: classCategory }, settingsResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id")
      .eq("slug", "class")
      .maybeSingle(),
    readClassSettings().catch(() => ({ layout: DEFAULT_CLASS_LAYOUT, revision: null })),
  ]);

  let rawPrograms: Array<Record<string, unknown> & { id: string; slug: string }> = [];
  if (classCategory?.id) {
    const { data } = await supabase
      .from("programs")
      .select("*, category:categories(*), pricing_plans(*)")
      .eq("is_active", true)
      .eq("category_id", classCategory.id)
      .order("sort_order");
    rawPrograms = (data ?? []) as Array<Record<string, unknown> & { id: string; slug: string }>;
  }

  const [accessByProgramId, isAdmin, likeState] = await Promise.all([
    getProgramAccessMap(supabase, rawPrograms),
    getIsAdmin(supabase),
    getLikedProgramIds(supabase),
  ]);

  const programs = rawPrograms as unknown as Program[];
  const layout = settingsResult.layout;
  const mergedCards = mergeClassLayout(
    layout,
    programs.map((p) => p.slug)
  );
  const programBySlug = new Map(programs.map((p) => [p.slug, p]));

  const items: ClassCatalogItem[] = [];
  for (const card of mergedCards) {
    if (card.hidden) continue;
    const program = programBySlug.get(card.slug);
    if (!program) continue;
    items.push({
      program,
      categoryId: card.categoryId,
      hasAccess: Boolean(accessByProgramId.get(program.id)),
      liked: likeState.liked.has(program.id),
    });
  }

  return (
    <ClassCatalog
      layout={layout}
      items={items}
      isAdmin={isAdmin}
      loggedIn={likeState.loggedIn}
    />
  );
}
