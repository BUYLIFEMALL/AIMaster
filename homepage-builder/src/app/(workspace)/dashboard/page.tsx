import { requireProgramAccess } from "@/lib/access";
import { getKinds, getTemplates } from "@/lib/catalog";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_PROJECTS, type ProjectDoc } from "@/lib/project";
import { DashboardClient, type DashboardProject } from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const CAT_ORDER = ["싱글 페이지", "메인 페이지", "랜딩 페이지", "멀티 페이지", "웹사이트", "쇼핑몰", "모바일"];

export default async function DashboardPage() {
  const user = await requireProgramAccess();
  const admin = createAdminClient();

  const [{ data: projectRows }, { data: keyRows }] = await Promise.all([
    admin
      .from("homepage_builder_projects")
      .select("id, name, published_url, created_at, updated_at, doc")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(MAX_PROJECTS),
    admin
      .from("user_api_keys")
      .select("provider")
      .eq("user_id", user.id),
  ]);

  const projects: DashboardProject[] = (projectRows ?? []).map((r) => {
    const doc = r.doc as ProjectDoc | null;
    const blocks = Array.isArray(doc?.blocks) ? doc.blocks.length : 0;
    const pages = 1 + (Array.isArray(doc?.pages) ? doc.pages.length : 0);
    return {
      id: r.id,
      name: r.name,
      published_url: r.published_url ?? null,
      blocks,
      pages,
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  });

  const providers = new Set((keyRows ?? []).map((k: { provider: string }) => k.provider));
  const hasApiKey = providers.has("gemini") || providers.has("openai") || providers.has("anthropic");
  const hasVercelToken = providers.has("vercel");

  const templates = getTemplates();
  const blockTotal = getKinds().reduce((sum, k) => sum + k.count, 0);

  const counts = new Map<string, number>();
  for (const t of templates) {
    for (const c of t.category) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const categoryStats = [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => ((CAT_ORDER.indexOf(a.name) + 99) % 99) - ((CAT_ORDER.indexOf(b.name) + 99) % 99));

  const templateMap: Record<number, { name: string; category: string[]; blockCount: number }> = {};
  for (const t of templates) {
    templateMap[t.id] = { name: t.name, category: t.category, blockCount: t.blocks.length };
  }

  const featuredTemplates = templates
    .filter((t) => t.blocks.length >= 8 && !t.name.includes("블랭크") && !t.name.includes("와이어프레임"))
    .slice(0, 4)
    .map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      category: t.category,
      blockCount: t.blocks.length,
    }));

  return (
    <DashboardClient
      userEmail={user.email ?? ""}
      projects={projects}
      templateTotal={templates.length}
      blockTotal={blockTotal}
      featuredTemplates={featuredTemplates}
      templateMap={templateMap}
      categoryStats={categoryStats}
      hasApiKey={hasApiKey}
      hasVercelToken={hasVercelToken}
    />
  );
}
