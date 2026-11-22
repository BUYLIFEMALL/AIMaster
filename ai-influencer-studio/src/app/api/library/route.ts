import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { BUCKET } from "@/lib/historyStore";
import { deleteLibrary, getLibraryItem, listLibrary, saveLibrary } from "@/lib/library/store";
import { JSON_BODY_MAX_BYTES, readJsonBodyLimited } from "@/lib/referenceImage";
import { checkStorageQuota } from "@/lib/storage/storageQuota";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

function deps(userId: string) {
  const admin = createAdminClient();
  return { bucket: admin.storage.from(BUCKET), userId, checkQuota: (bytes: number) => checkStorageQuota(admin, userId, bytes) };
}

/** GET — 내 목록 / ?id= 한 건과 사진 */
export async function GET(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const id = new URL(request.url).searchParams.get("id");
  const r = id ? await getLibraryItem(deps(access.user.id), id) : await listLibrary(deps(access.user.id));
  return NextResponse.json(r.body, { status: r.status });
}

/** POST — 등록·수정 */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await readJsonBodyLimited(request, JSON_BODY_MAX_BYTES);
  if (!body.ok) return NextResponse.json({ error: "보낸 내용이 올바르지 않거나 너무 큽니다." }, { status: body.status });
  const r = await saveLibrary(deps(access.user.id), body.value);
  return NextResponse.json(r.body, { status: r.status });
}

/** DELETE — ?id= */
export async function DELETE(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const r = await deleteLibrary(deps(access.user.id), new URL(request.url).searchParams.get("id"));
  return NextResponse.json(r.body, { status: r.status });
}
