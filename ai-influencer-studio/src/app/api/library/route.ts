import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { BUCKET } from "@/lib/historyStore";
import { deleteLibrary, getLibraryItem, listLibrary, saveLibrary } from "@/lib/library/store";
import { deleteVersioned, getVersioned, listVersioned, saveVersioned, versionedEnabled, type ItemRow, type VersionedDeps } from "@/lib/library/versioned";
import { JSON_BODY_MAX_BYTES, readJsonBodyLimited } from "@/lib/referenceImage";
import { checkStorageQuota } from "@/lib/storage/storageQuota";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

function deps(userId: string) {
  const admin = createAdminClient();
  return { bucket: admin.storage.from(BUCKET), userId, checkQuota: (bytes: number) => checkStorageQuota(admin, userId, bytes) };
}

/** 페르소나 버전 저장(스위치 AIF_PERSONA_STORE=v2일 때만, 기본 꺼짐) — 회원 번호는 세션 값만 */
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
  };
}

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
  if (versionedEnabled(process.env)) {
    const userId = access.user.id;
    const legacy = { list: () => listLibrary(deps(userId)), get: (x: string) => getLibraryItem(deps(userId), x) };
    const rd = { ...versionedDeps(userId), ...readRows(userId) };
    const v = id ? await getVersioned(rd, legacy, id) : await listVersioned(rd, legacy);
    return NextResponse.json(v.body, { status: v.status });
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
  if (versionedEnabled(process.env)) {
    const v = await saveVersioned(versionedDeps(access.user.id), body.value).catch(() => ({ status: 503, body: { error: "저장 결과를 확인하지 못했습니다.", status: "unknown" } }));
    if (v) return NextResponse.json(v.body, { status: v.status });
  }
  const r = await saveLibrary(deps(access.user.id), body.value);
  return NextResponse.json(r.body, { status: r.status });
}

/** DELETE — ?id= (스위치가 켜져 있고 requestId·baseRev가 오면 페르소나 버전 삭제) */
export async function DELETE(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const q = new URL(request.url).searchParams;
  if (versionedEnabled(process.env) && q.get("requestId")) {
    const v = await deleteVersioned(versionedDeps(access.user.id), { itemId: q.get("id"), requestId: q.get("requestId"), baseRev: Number(q.get("baseRev")) })
      .catch(() => ({ status: 503, body: { error: "삭제 결과를 확인하지 못했습니다.", status: "unknown" } }));
    return NextResponse.json(v.body, { status: v.status });
  }
  const r = await deleteLibrary(deps(access.user.id), q.get("id"));
  return NextResponse.json(r.body, { status: r.status });
}
