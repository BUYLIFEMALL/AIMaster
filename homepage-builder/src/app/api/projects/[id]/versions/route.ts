import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeDoc } from "@/lib/project";
import { loadProject } from "@/lib/projectServer";
import { assertQuota, QuotaError, USER_BUCKET } from "@/lib/userFiles";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
type Ctx = { params: Promise<{ id: string }> };

// 버전 기록: 저장된 프로젝트 문서를 회원 폴더(<회원>/versions-<프로젝트>/<시각>.json)에 사본으로 남긴다.
// 프로젝트마다 최근 20개만 두고, 회원 파일과 같은 보관 규칙(일반 회원 30일)을 따른다.
const MAX_VERSIONS = 20;
const NAME_RE = /^\d{13}(-[a-z0-9]{1,8})?\.json$/;
const folder = (uid: string, pid: string) => `${uid}/versions-${pid}`;

async function list(uid: string, pid: string) {
  const { data } = await createAdminClient().storage.from(USER_BUCKET).list(folder(uid, pid), { limit: 200, sortBy: { column: "name", order: "desc" } });
  return (data ?? []).filter((f) => f.id && NAME_RE.test(f.name));
}

/** 목록, 또는 ?v=<이름> 으로 그 버전 문서 하나. */
export async function GET(req: Request, { params }: Ctx) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const pid = (await params).id;
  if (!(await loadProject(a.user.id, pid))) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  const v = new URL(req.url).searchParams.get("v");
  if (v) {
    if (!NAME_RE.test(v)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    const { data } = await createAdminClient().storage.from(USER_BUCKET).download(`${folder(a.user.id, pid)}/${v}`);
    if (!data) return NextResponse.json({ error: "버전을 찾을 수 없습니다." }, { status: 404 });
    const j = JSON.parse(await data.text()) as { doc?: unknown };
    const doc = sanitizeDoc(j.doc);
    return doc ? NextResponse.json({ doc }) : NextResponse.json({ error: "버전 내용이 올바르지 않습니다." }, { status: 422 });
  }
  const files = await list(a.user.id, pid);
  const items = await Promise.all(files.map(async (f) => {
    const { data } = await createAdminClient().storage.from(USER_BUCKET).download(`${folder(a.user.id, pid)}/${f.name}`);
    let label = "";
    try { label = String(((JSON.parse((await data?.text()) ?? "{}") as { label?: string }).label) ?? ""); } catch { /* 이름 없음 */ }
    return { name: f.name, at: Number(f.name.slice(0, 13)), label };
  }));
  return NextResponse.json({ items });
}

/** 지금 저장된 문서를 버전으로 남긴다: { label } */
export async function POST(req: Request, { params }: Ctx) {
  const a = await checkProgramAccessApi();
  if (!a.allowed) return NextResponse.json({ error: a.error }, { status: a.status });
  const pid = (await params).id;
  const p = await loadProject(a.user.id, pid);
  if (!p) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { label?: unknown };
  const label = String(body.label ?? "").trim().slice(0, 40);
  const data = new TextEncoder().encode(JSON.stringify({ label, doc: p.doc }));
  try { await assertQuota(a.user.id, data.length); } catch (e) { if (e instanceof QuotaError) return NextResponse.json({ error: e.message }, { status: 413 }); throw e; }
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`;
  const st = createAdminClient().storage.from(USER_BUCKET);
  const { error } = await st.upload(`${folder(a.user.id, pid)}/${name}`, data, { contentType: "application/json", upsert: false });
  if (error) return NextResponse.json({ error: "버전을 저장하지 못했습니다." }, { status: 500 });
  const old = (await list(a.user.id, pid)).slice(MAX_VERSIONS).map((f) => `${folder(a.user.id, pid)}/${f.name}`);
  if (old.length) await st.remove(old);
  return NextResponse.json({ name });
}
