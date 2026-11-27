import { NextResponse, after } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { createAdminClient } from "@/lib/supabase/admin";
import { backfillThumbs, createHistoryPhotoGate, deleteHistory, getHistory, postHistory, updateHistoryCaptions } from "@/lib/historyStore";
import { makeHistoryThumb } from "@/lib/historyThumb";
import { loadRetentionExemptIdsStrict } from "@/lib/retentionExempt";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// v1.20 작업 히스토리를 회원 계정에 저장 — 표 aif_history(본인 읽기만, 쓰기는 이 서버만) + 비공개 버킷 aif-history.
// 회원당 최근 30개, 생성 30일 지나면 목록을 불러올 때 지운다. 플랜 docs/PLAN_20261020_HISTORY_DB.md
// 2026-11-18 W01b: 보관 연장·열외 회원(retention_exempt)은 자동 삭제 제외, 예외 확인 실패 시 자동 삭제 안 함 — 처리 로직은 src/lib/historyStore.ts

function deps(userId: string) {
  const admin = createAdminClient();
  return { admin, userId, photoGate: createHistoryPhotoGate(admin), loadExemptIds: () => loadRetentionExemptIdsStrict(admin) };
}

/** GET — 내 히스토리(최근 30개, 이미지는 1시간 서명 주소) */
export async function GET() {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const d = deps(access.user.id);
  const r = await getHistory(d);
  // 예전 큰 사진의 작은 사진은 응답을 보낸 뒤에 만든다(다음에 열 때부터 보임)
  if (r.status === 200) after(async () => { await backfillThumbs({ ...d, makeThumb: makeHistoryThumb }); });
  return NextResponse.json(r.body, { status: r.status });
}

/** POST — 히스토리 한 건 저장. body: { image: "data:image/(png|jpeg|webp);base64,…", captions: string[], config: object, summary: string } */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await request.json().catch(() => null);
  const r = await postHistory({ ...deps(access.user.id), makeThumb: makeHistoryThumb }, body);
  return NextResponse.json(r.body, { status: r.status });
}

/** PATCH — 생성 직후 서버가 저장한 줄에 캡션 잇기. body: { id, captions } */
export async function PATCH(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const body = await request.json().catch(() => null);
  const r = await updateHistoryCaptions({ admin: createAdminClient(), userId: access.user.id }, body);
  return NextResponse.json(r.body, { status: r.status });
}

/** DELETE — ?id=한 건 / ?all=1 전체 */
export async function DELETE(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.json({ error: access.error }, { status: access.status });
  const url = new URL(request.url);
  const cursors = url.searchParams.getAll("after");
  if (cursors.length > 1) {
    return NextResponse.json({ error: "삭제를 이어갈 위치는 하나만 입력해 주세요." }, { status: 400 });
  }
  const r = await deleteHistory(deps(access.user.id), {
    id: url.searchParams.get("id"), all: url.searchParams.get("all") === "1", after: cursors[0],
  });
  return NextResponse.json(r.body, { status: r.status });
}
