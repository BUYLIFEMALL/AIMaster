import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { contentHash, requireAdmin, ROLE_ID_RE } from "@/lib/devDocs/admin";
import { fetchRepoText, isAllowedDocPath } from "@/lib/devDocs/github";
import { BASE_COLUMNS, LIST_COLUMNS, isMissingColumn, loadDevRequests } from "@/lib/devDocs/requests";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const MAX_CONTENT = 400 * 1024;
const MAX_NOTE = 20000;
/** GET — 전체 미처리와 최근 처리 이력. ?id= 이면 수정본 원문까지. */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const service = createServiceClient();

  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    let { data, error } = await service.from("admin_dev_requests").select(`${LIST_COLUMNS}, proposed_content`).eq("id", id).single();
    if (isMissingColumn(error)) ({ data, error } = await service.from("admin_dev_requests").select(`${BASE_COLUMNS}, proposed_content`).eq("id", id).single());
    if (error) return NextResponse.json({ error: error.message }, { status: 404 });
    return NextResponse.json({ request: data });
  }
  const { data, error } = await loadDevRequests(service);
  if (error) return NextResponse.json({ error: "관리자 요청 목록을 읽지 못했습니다." }, { status: 500 });
  return NextResponse.json({ requests: data });
}

/** POST — 수정안(doc_edit) · 관리자 지시(doc_comment) · 역할 메모(role_note) 저장 */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({}));
  const kind = String(body.kind ?? "");
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (note.length > MAX_NOTE) return NextResponse.json({ error: "메모가 너무 깁니다." }, { status: 400 });

  const row: Record<string, unknown> = { kind, note: note || null, created_by: auth.userId };

  if (kind === "doc_edit" || kind === "doc_comment") {
    const path = String(body.target_path ?? "");
    if (!isAllowedDocPath(path) || !path.endsWith(".md")) return NextResponse.json({ error: "허용되지 않는 문서 경로입니다." }, { status: 400 });
    row.target_path = path;
    if (kind === "doc_comment" && !note) return NextResponse.json({ error: "지시 내용을 입력해 주세요." }, { status: 400 });
    if (kind === "doc_edit") {
      const proposed = typeof body.proposed_content === "string" ? body.proposed_content : "";
      if (!proposed.trim()) return NextResponse.json({ error: "수정본이 비어 있습니다." }, { status: 400 });
      if (new TextEncoder().encode(proposed).length > MAX_CONTENT) return NextResponse.json({ error: "문서가 너무 커서 화면에서 고칠 수 없습니다." }, { status: 400 });
      const expectedHash = typeof body.base_hash === "string" ? body.base_hash : "";
      if (!/^[a-f0-9]{64}$/.test(expectedHash)) return NextResponse.json({ error: "편집 기준을 확인할 수 없습니다. 수정안을 복사한 뒤 문서를 다시 열어 주세요." }, { status: 400 });
      const base = await fetchRepoText(path, 0);
      if (base == null) return NextResponse.json({ error: "원문을 읽지 못했습니다." }, { status: 502 });
      const baseHash = contentHash(base);
      if (baseHash !== expectedHash) return NextResponse.json({ error: "편집하는 동안 원문이 바뀌었습니다. 수정안을 복사하고 최신 원문을 다시 열어 변경을 합쳐 주세요." }, { status: 409 });
      if (baseHash === contentHash(proposed)) return NextResponse.json({ error: "바뀐 내용이 없습니다." }, { status: 400 });
      row.base_content = base;
      row.base_hash = baseHash;
      row.proposed_content = proposed;
    }
  } else if (kind === "role_note") {
    const role = String(body.target_role ?? "");
    if (!ROLE_ID_RE.test(role)) return NextResponse.json({ error: "역할 ID가 올바르지 않습니다." }, { status: 400 });
    if (!note) return NextResponse.json({ error: "메모 내용을 입력해 주세요." }, { status: 400 });
    row.target_role = role;
  } else {
    return NextResponse.json({ error: "kind는 doc_edit·doc_comment·role_note 중 하나" }, { status: 400 });
  }

  const service = createServiceClient();
  // 관리자가 저장하는 요청에는 0044 칸이 없어도 되므로 기본 칸만 돌려준다(0044 적용 전에도 저장 가능)
  const { data, error } = await service.from("admin_dev_requests").insert(row).select(BASE_COLUMNS).single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ request: data });
}

/** PATCH { id, action? } — open 요청 처리.
 *  action 없음/"cancel": 관리자가 낸 요청 취소(rejected)
 *  "done": 「주인님이 해 줄 일」(owner_action)을 주인님이 처리함(applied)
 *  "dismiss": 「주인님이 해 줄 일」이 필요 없어짐(rejected) */
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id, action = "cancel" } = await req.json().catch(() => ({}));
  if (!id) return NextResponse.json({ error: "id 필요" }, { status: 400 });
  const patch =
    action === "done" ? { status: "applied", reject_reason: null }
    : action === "dismiss" ? { status: "rejected", reject_reason: "주인님: 필요 없음" }
    : action === "cancel" ? { status: "rejected", reject_reason: "관리자 취소" }
    : null;
  if (!patch) return NextResponse.json({ error: "action은 cancel·done·dismiss 중 하나" }, { status: 400 });
  const service = createServiceClient();
  const run = (cols: string) => {
    let q = service.from("admin_dev_requests").update({ ...patch, handled_by: "admin", handled_at: new Date().toISOString() }).eq("id", id).eq("status", "open");
    if (action !== "cancel") q = q.eq("kind", "owner_action");
    return q.select(cols).single();
  };
  // 칸이 없으면 PostgREST가 요청 전체를 거절하므로(갱신도 안 됨) 기본 칸으로 다시 보내도 안전하다
  let { data, error } = await run(LIST_COLUMNS);
  if (isMissingColumn(error)) ({ data, error } = await run(BASE_COLUMNS));
  if (error?.code === "PGRST116") return NextResponse.json({ error: "이미 반영됐거나 없는 요청입니다. 목록을 새로고침해 주세요." }, { status: 409 });
  if (error) return NextResponse.json({ error: "요청을 처리하지 못했습니다. 잠시 뒤 상태를 다시 확인해 주세요." }, { status: 500 });
  return NextResponse.json({ request: data });
}
