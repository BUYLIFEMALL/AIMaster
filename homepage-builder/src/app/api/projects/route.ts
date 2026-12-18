import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTemplate, findBlock } from "@/lib/catalog";
import { cleanupUser } from "@/lib/userFiles";
import { MAX_PROJECTS, newUid, sanitizeDoc, type ProjectBlock, type ProjectDoc } from "@/lib/project";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET() {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  await cleanupUser(a.user.id).catch(() => 0); // 30일 지난 회원 파일 정리(화면 진입 때)
  const { data } = await createAdminClient().from("homepage_builder_projects").select("id, name, published_url, created_at, updated_at, doc").eq("user_id", a.user.id).order("updated_at", { ascending: false }).limit(MAX_PROJECTS);
  return NextResponse.json({ items: (data ?? []).map(({ doc, ...r }) => ({ ...r, blocks: Array.isArray((doc as ProjectDoc)?.blocks) ? (doc as ProjectDoc).blocks.length : 0 })) });
}

/** 새 프로젝트: { name, templateId? } 또는 { name, blockIds? } 또는 빈 페이지. */
export async function POST(req: Request) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const body = (await req.json().catch(() => ({}))) as { name?: string; templateId?: number; blockIds?: number[] };
  const admin = createAdminClient();
  const { count } = await admin.from("homepage_builder_projects").select("id", { count: "exact", head: true }).eq("user_id", a.user.id);
  if ((count ?? 0) >= MAX_PROJECTS) return NextResponse.json({ error: `프로젝트는 ${MAX_PROJECTS}개까지 만들 수 있습니다. 안 쓰는 프로젝트를 지워 주세요.` }, { status: 400 });
  let blocks: ProjectBlock[] = [];
  let title = (body.name ?? "").trim();
  const t = body.templateId ? getTemplate(Number(body.templateId)) : undefined;
  if (t) {
    const header = t.blocks.find((b) => b.area === "header");
    const footer = t.blocks.find((b) => b.area === "footer");
    const content = t.blocks.filter((b) => b.area === "content");
    blocks = [...(header ? [header] : []), ...content, ...(footer ? [footer] : [])].map((b) => ({ uid: newUid(), blockId: b.id, area: b.area }));
    title ||= t.name;
  } else if (Array.isArray(body.blockIds)) {
    for (const id of body.blockIds.slice(0, 40)) { const f = findBlock(Number(id)); if (f) blocks.push({ uid: newUid(), blockId: f.block.id, area: f.block.area }); }
  }
  title ||= "새 홈페이지";
  const doc = sanitizeDoc({ title, blocks })!;
  const { data, error } = await admin.from("homepage_builder_projects").insert({ user_id: a.user.id, name: title.slice(0, 80), doc }).select("id").single();
  if (error || !data) return NextResponse.json({ error: "프로젝트를 만들지 못했습니다." }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
