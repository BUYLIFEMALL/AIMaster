import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { findRefs, newUid, sanitizeDoc, type ProjectBlock } from "@/lib/project";
import { assertQuota, ownsRef, QuotaError, signRefs, USER_BUCKET } from "@/lib/userFiles";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 내 블록: 회원이 고친 블록을 회원 본인 폴더(<회원>/myblocks/<id>.json)에 저장해 다른 프로젝트에서 다시 쓴다.
// 회원 파일과 같은 보관 규칙(일반 회원 30일, 보관 연장 회원 제외)을 따른다.
const MAX_MY_BLOCKS = 50;
const ID_RE = /^[a-z0-9]{8,20}$/;
type MyBlock = { id: string; title: string; savedAt: string; block: Omit<ProjectBlock, "uid"> };
const dir = (uid: string) => `${uid}/myblocks`;

async function readAll(userId: string): Promise<MyBlock[]> {
  const st = createAdminClient().storage.from(USER_BUCKET);
  const { data } = await st.list(dir(userId), { limit: 100, sortBy: { column: "created_at", order: "desc" } });
  const out: MyBlock[] = [];
  for (const f of (data ?? []).filter((x) => x.id && x.name.endsWith(".json")).slice(0, MAX_MY_BLOCKS)) {
    const { data: blob } = await st.download(`${dir(userId)}/${f.name}`);
    if (!blob) continue;
    try { const j = JSON.parse(await blob.text()) as MyBlock; if (j?.block?.blockId) out.push(j); } catch { /* 깨진 파일은 건너뜀 */ }
  }
  return out;
}

/** 내 블록 목록(본인 것만). 그림 참조는 잠시 쓸 수 있는 주소표(signed)를 같이 준다. */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return Response.json({ error: access.error }, { status: access.status });
  const items = await readAll(access.user.id);
  const refs = items.flatMap((m) => findRefs(`${m.block.html ?? ""} ${m.block.css ?? ""} ${m.block.opts?.bgImage ?? ""}`));
  const signed = Object.fromEntries(await signRefs(access.user.id, refs));
  return Response.json({ items, signed });
}

/** 블록 하나를 내 블록으로 저장: { title, block } */
export async function POST(req: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return Response.json({ error: access.error }, { status: access.status });
  const body = (await req.json().catch(() => null)) as { title?: unknown; block?: unknown } | null;
  const uid = access.user.id;
  const doc = sanitizeDoc({ v: 1, title: "x", blocks: [{ ...(body?.block as object), uid: "tmp" }] });
  const b = doc?.blocks[0];
  if (!b) return Response.json({ error: "저장할 블록이 없습니다." }, { status: 400 });
  // 남의 파일 참조는 빼고 저장한다.
  const scrub = (s?: string) => (s ? s.replace(/obj:[^\s"'()<>]+/g, (r) => (ownsRef(uid, r) ? r : "")) : s);
  const { uid: _drop, ...rest } = b;
  void _drop;
  const opts = rest.opts ? { ...rest.opts } : undefined;
  if (opts?.bgImage?.startsWith("obj:") && !ownsRef(uid, opts.bgImage)) delete opts.bgImage;
  const block = { ...rest, html: scrub(rest.html), css: scrub(rest.css), ...(opts ? { opts } : {}) };
  const title = String(body?.title ?? "").trim().slice(0, 60) || "내 블록";
  const existing = await createAdminClient().storage.from(USER_BUCKET).list(dir(uid), { limit: 100 });
  if ((existing.data ?? []).filter((x) => x.id).length >= MAX_MY_BLOCKS) return Response.json({ error: `내 블록은 ${MAX_MY_BLOCKS}개까지 저장할 수 있습니다. 안 쓰는 블록을 지운 뒤 다시 저장해 주세요.` }, { status: 400 });
  const item: MyBlock = { id: newUid(), title, savedAt: new Date().toISOString(), block };
  const data = new TextEncoder().encode(JSON.stringify(item));
  try { await assertQuota(uid, data.length); } catch (e) { if (e instanceof QuotaError) return Response.json({ error: e.message }, { status: 413 }); throw e; }
  const { error } = await createAdminClient().storage.from(USER_BUCKET).upload(`${dir(uid)}/${item.id}.json`, data, { contentType: "application/json", upsert: false });
  if (error) return Response.json({ error: "내 블록을 저장하지 못했습니다." }, { status: 500 });
  return Response.json({ item });
}

/** 내 블록 지우기: /api/myblocks?id=… */
export async function DELETE(req: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return Response.json({ error: access.error }, { status: access.status });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ID_RE.test(id)) return Response.json({ error: "잘못된 요청입니다." }, { status: 400 });
  const { error } = await createAdminClient().storage.from(USER_BUCKET).remove([`${dir(access.user.id)}/${id}.json`]);
  if (error) return Response.json({ error: "지우지 못했습니다." }, { status: 500 });
  return Response.json({ ok: true });
}
