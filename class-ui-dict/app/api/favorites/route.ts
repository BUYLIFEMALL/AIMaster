// © BUYLIFE (buylife.xyz). 「즐겨찾는 UI」 회원별 서버 저장(어느 기기·브라우저에서나 같은 목록).
// 표: public.ui_dict_favorites (supabase/migrations/20261216160000_ui_dict_favorites.sql), RLS로 본인 줄만.
// 표가 아직 없거나 DB가 응답하지 않으면 503 { ok:false } — 화면(app.js)은 브라우저 저장으로 그대로 동작한다.
import { checkProgramAccessApi } from "@/lib/access";
import { findItem } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const runtime = "nodejs";

const MAX = 400;
const HEAD = { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD });

/** 사전에 있는 slug만, 처음 나온 순서대로, 겹침 없이, 최대 400개 */
function clean(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const out: string[] = [];
  for (const s of v) {
    if (typeof s !== "string" || s.length > 80 || out.includes(s) || !findItem(s)) continue;
    out.push(s);
    if (out.length >= MAX) break;
  }
  return out;
}

/** 같은 사이트에서 보낸 요청만 받는다(Origin이 있으면 Host와 같아야 함) */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Row = { slugs: string[] | null; updated_at: string | null };
const TABLE = "ui_dict_favorites";

/** 저장 순서 표식(at) = updated_at. 쓸 때마다 서버가 새 값을 정하고, 화면은 마지막으로 받은 값을 다음 저장에 함께 보낸다 */
const view = (row: Row | null) => ({ slugs: row ? clean(row.slugs) ?? [] : null, at: row?.updated_at ?? null });

/**
 * 새 표식은 이전 표식보다 반드시 크게 정한다(R5).
 * 서버 시계만 쓰면 같은 밀리초에 쓴 저장이 이전과 같은 표식을 가져, 같은 표식으로 온 두 번째 저장도 「확인하고 쓰기」를 통과했다.
 * 이전 표식 + 1ms 이상이면 먼저 쓴 저장이 표식을 바꿔 놓으므로, 같은 표식으로 온 나머지는 반드시 409가 된다.
 */
function nextAt(prev: string | null, nowMs: number = Date.now()): string {
  const p = prev ? Date.parse(prev) : NaN;
  return new Date(Number.isFinite(p) ? Math.max(nowMs, p + 1) : nowMs).toISOString();
}

export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return json({ ok: false, error: access.error }, access.status);
  const supabase = await createClient();
  const { data, error } = await supabase.from(TABLE).select("slugs, updated_at").eq("user_id", access.user.id).maybeSingle();
  if (error) return json({ ok: false, error: "서버 저장을 쓸 수 없습니다." }, 503);
  // slugs: null = 아직 저장한 적 없음(화면이 브라우저 목록을 올리거나 기본 다섯 가지를 씀)
  return json({ ok: true, ...view(data as Row | null) });
}

/**
 * 저장. body = { slugs, at }
 *   at: 화면이 마지막으로 받은 순서 표식(줄이 없다고 알면 null). 서버의 지금 표식과 같을 때만 쓴다(확인하고 쓰기).
 *       다르면 409 { conflict:true, slugs, at } — 늦게 닿은 이전 저장이 새 목록을 덮지 못하게.
 *   at이 아예 없으면(R4 전 화면): 줄이 없을 때만 새로 넣는다. 줄이 이미 있으면 409 — 표식 없는 늦은 저장이 새 목록을 덮지 못하게(R5).
 */
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, error: "허용되지 않은 요청입니다." }, 403);
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return json({ ok: false, error: "JSON으로 보내 주세요." }, 415);
  }
  const access = await checkProgramAccessApi();
  if (!access.allowed) return json({ ok: false, error: access.error }, access.status);
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "내용을 읽을 수 없습니다." }, 400);
  }
  const b = (body ?? {}) as { slugs?: unknown; at?: unknown };
  const slugs = clean(b.slugs);
  if (!slugs) return json({ ok: false, error: "slugs 목록이 필요합니다." }, 400);
  const hasAt = typeof body === "object" && body !== null && Object.prototype.hasOwnProperty.call(body, "at");
  if (hasAt && b.at !== null && (typeof b.at !== "string" || b.at.length > 64)) {
    return json({ ok: false, error: "at 값이 올바르지 않습니다." }, 400);
  }
  const uid = access.user.id;
  const supabase = await createClient();
  const fail = () => json({ ok: false, error: "서버 저장을 쓸 수 없습니다." }, 503);
  const conflict = async () => {
    const { data, error } = await supabase.from(TABLE).select("slugs, updated_at").eq("user_id", uid).maybeSingle();
    if (error) return fail();
    return json({ ok: false, conflict: true, error: "다른 저장이 먼저 반영됐습니다.", ...view(data as Row | null) }, 409);
  };

  if (!hasAt || b.at === null) {
    // 줄이 없다고 알고 보냄(또는 표식 없는 R4 전 화면) → 새로 넣기만. 줄이 이미 있으면(23505) 409
    const { data, error } = await supabase.from(TABLE).insert({ user_id: uid, slugs, updated_at: nextAt(null) }).select("slugs, updated_at").single();
    if (error) return error.code === "23505" ? conflict() : fail();
    return json({ ok: true, ...view(data as Row) });
  }
  // 알던 표식과 지금 표식이 같을 때만 바꿈. 새 표식은 알던 표식보다 반드시 크므로,
  // 같은 표식으로 동시에 온 저장은 한 문장 UPDATE의 행 잠금 뒤 다시 비교할 때 맞지 않아 하나만 성공한다
  const { data, error } = await supabase
    .from(TABLE)
    .update({ slugs, updated_at: nextAt(b.at as string) })
    .eq("user_id", uid)
    .eq("updated_at", b.at as string)
    .select("slugs, updated_at");
  if (error) return fail();
  if (!data || data.length !== 1) return conflict();
  return json({ ok: true, ...view(data[0] as Row) });
}
