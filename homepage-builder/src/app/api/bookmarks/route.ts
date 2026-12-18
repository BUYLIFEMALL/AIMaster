import { checkProgramAccessApi } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

type Item = { kind: "template" | "block"; id: number; title?: string };
const valid = (b: Partial<Item>): b is Item => (b.kind === "template" || b.kind === "block") && Number.isInteger(b.id) && (b.id as number) > 0;

/** 내 북마크 목록(회원 본인 것만, RLS). */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return Response.json({ error: access.error }, { status: access.status });
  const sb = await createClient();
  const { data, error } = await sb.from("homepage_builder_bookmarks").select("kind, item_id, title, created_at").eq("user_id", access.user.id).order("created_at", { ascending: false });
  if (error) return Response.json({ error: "북마크를 불러오지 못했습니다." }, { status: 500 });
  return Response.json({ items: data.map((r) => ({ kind: r.kind, id: r.item_id, title: r.title, at: Date.parse(r.created_at) })) });
}

/** 북마크 담기(여러 개 한 번에도 가능 — 브라우저에 있던 것 옮기기용). */
export async function POST(req: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return Response.json({ error: access.error }, { status: access.status });
  const body = (await req.json().catch(() => null)) as { items?: Partial<Item>[] } & Partial<Item> | null;
  const raw: Partial<Item>[] = Array.isArray(body?.items) ? body.items : body ? [body] : [];
  const list = raw.filter(valid).slice(0, 500);
  if (!list.length) return Response.json({ error: "담을 항목이 없습니다." }, { status: 400 });
  const sb = await createClient();
  const rows = list.map((b) => ({ user_id: access.user.id, kind: b.kind, item_id: b.id, title: String(b.title ?? "").slice(0, 200) }));
  const { error } = await sb.from("homepage_builder_bookmarks").upsert(rows, { onConflict: "user_id,kind,item_id", ignoreDuplicates: true });
  if (error) return Response.json({ error: "북마크를 저장하지 못했습니다." }, { status: 500 });
  return Response.json({ ok: true });
}

/** 북마크 빼기: /api/bookmarks?kind=block&id=123 */
export async function DELETE(req: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return Response.json({ error: access.error }, { status: access.status });
  const u = new URL(req.url);
  const b = { kind: u.searchParams.get("kind") as Item["kind"], id: Number(u.searchParams.get("id")) };
  if (!valid(b)) return Response.json({ error: "잘못된 요청입니다." }, { status: 400 });
  const sb = await createClient();
  const { error } = await sb.from("homepage_builder_bookmarks").delete().eq("user_id", access.user.id).eq("kind", b.kind).eq("item_id", b.id);
  if (error) return Response.json({ error: "북마크를 빼지 못했습니다." }, { status: 500 });
  return Response.json({ ok: true });
}
