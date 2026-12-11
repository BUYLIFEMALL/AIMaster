import type { MetadataRoute } from "next";
import { createServiceClient } from "@/lib/supabase/service";
import { hideInternalByJoinedCategory } from "@/lib/programs/internalCategories";
import { isCatalogExcludedCategory } from "@/lib/programs/visibleCategories";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.buylife.xyz";
  const now = new Date();

  // 1. 기본 정적 페이지 목록
  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/programs`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/guides`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/references`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/revenue-share`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/custom`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/support`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/support/faq`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/support/notice`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/refund`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/data-deletion`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  try {
    const supabase = createServiceClient();

    // 2. 활성화된 모든 프로그램 상세 페이지 (/programs/[slug])
    const { data: programs } = await supabase
      .from("programs")
      .select("slug, updated_at, category:categories(is_public, slug)")
      .eq("is_active", true);

    // 비공개(내부, 예: REA) 및 레퍼런스 전용(reference) 카테고리는 일반 프로그램 목록에서 제외
    const programPages: MetadataRoute.Sitemap = hideInternalByJoinedCategory(programs ?? [], false)
      .filter((p) => !isCatalogExcludedCategory(p.category))
      .map((p) => ({
        url: `${baseUrl}/programs/${p.slug}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.8,
      }));

    // 3. 활성화된 모든 이용 가이드 상세 페이지 (/guides/[id])
    const { data: guides } = await supabase
      .from("platform_guides")
      .select("id, updated_at")
      .eq("is_active", true);

    const guidePages: MetadataRoute.Sitemap = (guides ?? []).map((g) => ({
      url: `${baseUrl}/guides/${g.id}`,
      lastModified: g.updated_at ? new Date(g.updated_at) : now,
      changeFrequency: "monthly",
      priority: 0.8,
    }));

    return [...staticPages, ...programPages, ...guidePages];
  } catch (err) {
    console.error("sitemap generation fallback error:", err);
    return staticPages;
  }
}
