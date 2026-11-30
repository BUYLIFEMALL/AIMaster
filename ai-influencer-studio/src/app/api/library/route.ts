import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { BUCKET } from "@/lib/historyStore";
import { deleteLibrary, getLibraryItem, listLibrary, saveLibrary } from "@/lib/library/store";
import { deleteVersioned, getVersioned, listVersioned, markReadOnly, personaStoreMode, readModeBlock, saveVersioned, versionedEnabled, type ItemRow, type VersionedDeps } from "@/lib/library/versioned";
import { JSON_BODY_MAX_BYTES, readJsonBodyLimited } from "@/lib/referenceImage";
import { checkStorageQuota } from "@/lib/storage/storageQuota";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

function deps(userId: string) {
  const admin = createAdminClient();
  return { bucket: admin.storage.from(BUCKET), userId, checkQuota: (bytes: number) => checkStorageQuota(admin, userId, bytes) };
}

/** 버전 저장(스위치 AIF_PERSONA_STORE=v2일 때만, 기본 꺼짐) — 페르소나·장소·프롬프트, 회원 번호는 세션 값만 */
function versionedDeps(userId: string): VersionedDeps {
  const admin = createAdminClient();
  return {
    bucket: admin.storage.from(BUCKET),
    userId,
    checkQuota: (bytes: number) => checkStorageQuota(admin, userId, bytes),
    rpc: async (name, args) => {
      const { data, error } = await admin.rpc(name, args);
      if (error) throw new Error("AIF_LIBRARY_RPC");
      return (data ?? {}) as Record<string, unknown>;
    },
    // 같은 요청 먼저(공용 신규 예약) — 세션 회원 + 요청 번호, 서버 키. 실패는 던져 503 unknown(기존 경로로 넘어가지 않음)
    getRequestRow: async (requestId: string) => {
      const { data, error } = await admin.from("aif_library_requests").select("fingerprint, status, result_rev")
        .eq("user_id", userId).eq("request_id", requestId).maybeSingle();
      if (error) throw new Error("AIF_LIBRARY_REQUESTS");
      return (data ?? null) as { fingerprint: string; status: string; result_rev: number | null } | null;
    },
  };
}
const hasRequestId = (v: unknown) => !!v && typeof v === "object" && typeof (v as { requestId?: unknown }).requestId === "string";

/** 새 표의 이 회원 행(세션 회원만, 서버 키) — 조회 실패는 던져 listVersioned가 500으로 */
// 읽기 경계(Master msg_578a51652633): 전체 행(영구 삭제 표식 포함)을 한 번에 읽지 않는다 — 활성 행 / 구형 후보 id의 행 / 한 건 직접.
const ROW_COLUMNS = "id, kind, rev, state, current_json_path, current_photo_path";
function readRows(userId: string) {
  const table = () => createAdminClient().from("aif_library_items");
  return {
    listActiveRows: async (limit: number) => {
      const { data, error } = await table().select(ROW_COLUMNS).eq("user_id", userId).eq("state", "active").limit(limit);
      if (error) throw new Error("AIF_LIBRARY_ITEMS");
      return (data ?? []) as ItemRow[];
    },
    rowsForIds: async (ids: string[]) => {
      const { data, error } = await table().select(ROW_COLUMNS).eq("user_id", userId).in("id", ids).limit(ids.length);
      if (error) throw new Error("AIF_LIBRARY_ITEMS");
      return (data ?? []) as ItemRow[];
    },
    getItemRow: async (id: string) => {
      const { data, error } = await table().select(ROW_COLUMNS).eq("user_id", userId).eq("id", id).maybeSingle();
      if (error) throw new Error("AIF_LIBRARY_ITEMS");
      return (data ?? null) as ItemRow | null;
    },
  };
}

/** GET — 내 목록 / ?id= 한 건과 사진 */
export async function GET(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const id = new URL(request.url).searchParams.get("id");
  // read·v2 모두 새 표+구형 합쳐 읽기(R1 — v2 → read 롤백 때 v2에서 만든 항목이 계속 보이게)
  const mode = personaStoreMode(process.env);
  if (mode !== "off") {
    const userId = access.user.id;
    const legacy = { list: () => listLibrary(deps(userId)), get: (x: string) => getLibraryItem(deps(userId), x) };
    const rd = { ...versionedDeps(userId), ...readRows(userId) };
    const v = id ? await getVersioned(rd, legacy, id) : await listVersioned(rd, legacy);
    // read 모드: 새 표 항목은 화면에서 수정·삭제 버튼을 숨기도록 readOnly 표시(4-2). 서버 409 차단은 그대로.
    return NextResponse.json(mode === "read" && v.status === 200 ? markReadOnly(v.body) : v.body, { status: v.status });
  }
  const r = id ? await getLibraryItem(deps(access.user.id), id) : await listLibrary(deps(access.user.id));
  return NextResponse.json(r.body, { status: r.status });
}

/** POST — 등록·수정 */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await readJsonBodyLimited(request, JSON_BODY_MAX_BYTES);
  if (!body.ok) return NextResponse.json({ error: "보낸 내용이 올바르지 않거나 너무 큽니다." }, { status: body.status });
  // 요청 번호가 있는 요청만 새 경로 — 없으면(행 없는 구형 항목 수정 등) 구형 store.ts
  if (versionedEnabled(process.env) && hasRequestId(body.value)) {
    const v = await saveVersioned(versionedDeps(access.user.id), body.value).catch(() => ({ status: 503, body: { error: "저장 결과를 확인하지 못했습니다.", status: "unknown" } }));
    if (v) return NextResponse.json(v.body, { status: v.status });
  }
  // read: 쓰기는 구형, 새 표에 행이 있는 항목의 수정은 거부(구형 사본이 생겨 숨겨지는 일 방지).
  // 화면 buildSave는 새 표 항목 수정을 itemId(+baseRev)로, 구형 항목 수정을 id로 보낸다 — 둘 다 검사(맥 검수 msg_67c5a0ded8ae)
  if (personaStoreMode(process.env) === "read") {
    const v = (body.value ?? {}) as { id?: unknown; itemId?: unknown };
    for (const candidate of [v.id, v.itemId]) {
      const blocked = await readModeBlock(readRows(access.user.id).getItemRow, candidate);
      if (blocked) return NextResponse.json(blocked.body, { status: blocked.status });
    }
  }
  const r = await saveLibrary(deps(access.user.id), body.value);
  return NextResponse.json(r.body, { status: r.status });
}

/** DELETE — ?id= (스위치가 켜져 있고 requestId·baseRev가 오면 버전 삭제, kind는 실제 종류) */
export async function DELETE(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const q = new URL(request.url).searchParams;
  if (versionedEnabled(process.env) && q.get("requestId")) {
    const v = await deleteVersioned(versionedDeps(access.user.id), { itemId: q.get("id"), requestId: q.get("requestId"), baseRev: Number(q.get("baseRev")), kind: q.get("kind") ?? undefined })
      .catch(() => ({ status: 503, body: { error: "삭제 결과를 확인하지 못했습니다.", status: "unknown" } }));
    return NextResponse.json(v.body, { status: v.status });
  }
  if (personaStoreMode(process.env) === "read") {
    const blocked = await readModeBlock(readRows(access.user.id).getItemRow, q.get("id"));
    if (blocked) return NextResponse.json(blocked.body, { status: blocked.status });
  }
  const r = await deleteLibrary(deps(access.user.id), q.get("id"));
  return NextResponse.json(r.body, { status: r.status });
}
