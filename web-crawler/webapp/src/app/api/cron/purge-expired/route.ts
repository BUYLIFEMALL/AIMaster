import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

// 생성 데이터 30일 자동 삭제 (최상위 규칙, 2026-10-17 주인님 승인).
// Vercel Cron이 매일 1번 호출한다(vercel.json). 결과 엑셀은 Storage에 있고 Storage는 SQL로 직접
// 지울 수 없게 보호돼 있어서, Storage API로 파일을 먼저 지운 뒤 작업 기록(web_crawler_jobs)을 지운다.
// 파일 경로는 service/pipeline.py `_upload_result`와 같은 `${user_id}/${job_id}.xlsx`.
const RESULT_BUCKET = "web-crawler-results";
const RETENTION_DAYS = 30;
const BATCH = 500;
// 한 번 실행에서 훑는 최대 묶음 수(최대 2,500행 조회). 보호 행이 이보다 많이 앞에 있으면 이번 실행에서는 일반 행에 못 닿을 수 있다(한계).
const MAX_PAGES = 5;
// 보관 예외 회원 수 상한(not in 주소 길이 한계). 넘으면 삭제 0으로 멈춘다.
const MAX_EXEMPT = 300;

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();

  // 2026-11-20 보관 예외 보호(Master msg_b48a5bbf1695): profiles.retention_exempt = true 회원(관리자·시험 계정)의
  // 작업 기록·결과 파일은 지우지 않는다(루트 보관 규칙, 다운로드·미리보기의 resultRetention.ts와 같은 기준).
  // 예외 회원 목록을 먼저 빼고 고른다 — 예외 회원의 오래된 작업이 한 번에 처리하는 500개를 차지해 일반 정리가 멈추지 않게.
  // 어떤 조회든 실패하거나 모양이 이상하면 아무것도 지우지 않는다(다음 실행에서 다시 시도).
  const { data: exemptRows, error: exemptError } = await admin
    .from("profiles")
    .select("id")
    .eq("retention_exempt", true);
  if (exemptError || !Array.isArray(exemptRows)) {
    return NextResponse.json({ error: "보관 예외 회원을 확인하지 못해 삭제하지 않았습니다." }, { status: 500 });
  }
  // profiles는 이 앱 DB 타입에 없어 모양을 직접 검사한다(unknown으로 받음).
  const exemptIds = (exemptRows as unknown[])
    .map((row) => (row && typeof row === "object" ? (row as { id?: unknown }).id : undefined))
    .filter((id): id is string => typeof id === "string" && id.length > 0);
  if (exemptIds.length !== exemptRows.length) {
    return NextResponse.json({ error: "보관 예외 회원 목록이 올바르지 않아 삭제하지 않았습니다." }, { status: 500 });
  }

  // 예외 목록이 너무 크면 not in 주소가 길어진다(PostgREST 요청 주소 한계) — 이 경우 삭제 0으로 멈추고 알린다(한계 분리).
  if (exemptIds.length > MAX_EXEMPT) {
    return NextResponse.json({ error: `보관 예외 회원이 ${MAX_EXEMPT}명을 넘어 이번 실행은 삭제하지 않았습니다.` }, { status: 500 });
  }

  // 2026-11-20 진행 보장(Master msg_3ac8292ab000): 프로필이 없거나 판정 불명인 회원의 작업은 보호(삭제 안 함)하는데,
  // 그런 작업이 앞쪽 BATCH를 차지하면 매번 같은 행만 읽어 뒤의 일반 작업이 영원히 안 지워진다.
  // → id 오름차순 커서로 최대 MAX_PAGES 묶음을 이어 읽으며 보호 행은 건너뛰고, 확인된 일반 회원 작업을 BATCH까지 모은다.
  //   삭제는 모은 뒤 한 번에(파일 → 기록). 어느 묶음이든 조회 오류·모양 이상이면 그때까지 모은 것도 지우지 않는다.
  const targets: { id: string; user_id: string }[] = [];
  let protectedJobs = 0;
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES && targets.length < BATCH; page++) {
    let query = admin.from("web_crawler_jobs").select("id, user_id").lt("created_at", cutoff);
    if (exemptIds.length > 0) query = query.not("user_id", "in", `(${exemptIds.join(",")})`);
    if (cursor) query = query.gt("id", cursor);
    const { data: rows, error } = await query.order("id", { ascending: true }).limit(BATCH);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    // 배열이 아닌 응답은 「끝」이 아니라 실패다 — 이미 모은 대상이 있어도 삭제 0(Mac msg_7cf8e01155ba).
    if (!Array.isArray(rows)) {
      return NextResponse.json({ error: "작업 목록 응답이 올바르지 않아 삭제하지 않았습니다." }, { status: 500 });
    }
    if (rows.length === 0) break;

    // 후보 회원을 한 번 더 확인 — retention_exempt가 false로 확인된 회원의 작업만 지운다.
    const candidateUsers = [...new Set(rows.map((row) => row.user_id))];
    const { data: checked, error: checkError } = await admin
      .from("profiles")
      .select("id, retention_exempt")
      .in("id", candidateUsers);
    if (checkError || !Array.isArray(checked)) {
      return NextResponse.json({ error: "회원 보관 기준을 확인하지 못해 삭제하지 않았습니다." }, { status: 500 });
    }
    const deletable = new Set(
      (checked as unknown[])
        .map((p) => (p && typeof p === "object" ? (p as { id?: unknown; retention_exempt?: unknown }) : {}))
        .filter((p) => typeof p.id === "string" && p.retention_exempt === false)
        .map((p) => p.id as string)
    );
    for (const row of rows) {
      if (deletable.has(row.user_id) && targets.length < BATCH) targets.push(row);
      else if (!deletable.has(row.user_id)) protectedJobs++;
    }
    cursor = rows[rows.length - 1].id;
    if (rows.length < BATCH) break;
  }
  if (targets.length === 0) {
    return NextResponse.json({ deletedJobs: 0, deletedFiles: 0, protectedJobs });
  }

  const paths = targets.map((row) => `${row.user_id}/${row.id}.xlsx`);
  const { data: removed, error: storageError } = await admin.storage.from(RESULT_BUCKET).remove(paths);
  if (storageError) {
    // 파일을 못 지웠으면 기록도 남겨 둔다 — 다음 실행에서 다시 시도한다(파일만 남는 일을 막음).
    return NextResponse.json({ error: storageError.message }, { status: 500 });
  }

  const { error: deleteError } = await admin
    .from("web_crawler_jobs")
    .delete()
    .in(
      "id",
      targets.map((row) => row.id),
    );
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  return NextResponse.json({ deletedJobs: targets.length, deletedFiles: removed?.length ?? 0, protectedJobs });
}
