import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { allBlocks, sanitizeDoc } from "@/lib/project";
import { allRefs, loadProject, saveProjectDoc } from "@/lib/projectServer";
import { ownsRef, signRefs } from "@/lib/userFiles";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const p = await loadProject(a.user.id, (await params).id);
  if (!p) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  const signed = Object.fromEntries(await signRefs(a.user.id, allRefs(p.doc)));
  return NextResponse.json({ ...p, signed });
}

export async function PUT(req: Request, { params }: Ctx) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const id = (await params).id;
  const body = (await req.json().catch(() => ({}))) as { doc?: unknown; name?: string };
  const doc = sanitizeDoc(body.doc);
  if (!doc) return NextResponse.json({ error: "저장할 내용이 올바르지 않습니다." }, { status: 400 });
  // 회원 파일 참조는 본인 것만 남긴다(다른 회원 파일을 가리키지 못하게).
  const mine = (v?: string) => !v || !v.startsWith("obj:") || ownsRef(a.user.id, v);
  for (const b of allBlocks(doc)) {
    if (b.images) for (const [k, v] of Object.entries(b.images)) if (!mine(v)) delete b.images[k];
    if (b.opts?.bgImage && !mine(b.opts.bgImage)) delete b.opts.bgImage;
  }
  for (const seo of [doc.seo, doc.site?.seo, ...(doc.pages ?? []).map((pg) => pg.seo)]) if (seo?.ogImage && !mine(seo.ogImage)) delete seo.ogImage;
  if (doc.site?.favicon && !mine(doc.site.favicon)) delete doc.site.favicon;
  if (!(await loadProject(a.user.id, id))) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  const err = await saveProjectDoc(a.user.id, id, doc, body.name?.trim() || undefined);
  return err ? NextResponse.json({ error: err }, { status: 500 }) : NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  const admin = createAdminClient();
  const { data: files } = await admin.storage.from("homepage-builder-user").list(`${a.user.id}/${id}`, { limit: 1000 });
  if (files?.length) await admin.storage.from("homepage-builder-user").remove(files.map((f) => `${a.user.id}/${id}/${f.name}`));
  const { data: vers } = await admin.storage.from("homepage-builder-user").list(`${a.user.id}/versions-${id}`, { limit: 1000 });
  if (vers?.length) await admin.storage.from("homepage-builder-user").remove(vers.map((f) => `${a.user.id}/versions-${id}/${f.name}`));
  await admin.from("homepage_builder_projects").delete().eq("id", id).eq("user_id", a.user.id);
  return NextResponse.json({ ok: true });
}
