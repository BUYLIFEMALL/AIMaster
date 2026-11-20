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

  let query = admin.from("web_crawler_jobs").select("id, user_id").lt("created_at", cutoff);
  if (exemptIds.length > 0) query = query.not("user_id", "in", `(${exemptIds.join(",")})`);
  const { data: rows, error } = await query.limit(BATCH);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!rows || rows.length === 0) {
    return NextResponse.json({ deletedJobs: 0, deletedFiles: 0 });
  }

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
  const targets = rows.filter((row) => deletable.has(row.user_id));
  const protectedJobs = rows.length - targets.length;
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
