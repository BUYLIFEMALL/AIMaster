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

const fail = (error: string) => NextResponse.json({ error }, { status: 500 });
// Postgres uuid 표준 출력 형식(소문자 8-4-4-4-12 16진수). 파일 경로·삭제 조건에 그대로 쓰이므로 이 모양만 받는다.
// 대문자는 같은 uuid라도 Storage 경로(`${user_id}/${id}.xlsx`)가 달라지므로 받지 않는다(Master msg_f412d1790880).
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();

  // 2026-11-20 보관 예외 보호 + 「가」안(주인님 「가부터 해」): profiles.retention_exempt = true 회원(관리자·시험 계정)과
  // 프로필 없는 회원의 작업 기록·결과 파일은 지우지 않는다(루트 보관 규칙, 다운로드·미리보기 resultRetention.ts와 같은 기준).
  // 고르기는 DB 함수 web_crawler_purge_candidates(마이그레이션 20261120_web_crawler_purge_candidates.sql)가
  // 「retention_exempt = false로 확인된 회원의 30일 지난 작업」만 id 순으로 돌려준다 — 보호 작업이 몇 개 쌓여도 일반 정리가 밀리지 않는다.
  // 함수가 없거나(마이그레이션 미적용) 어떤 조회든 실패·모양 이상이면 아무것도 지우지 않는다(다음 실행에서 다시 시도).
  // 한계: 후보 선택(재확인 포함) ~ 삭제 사이에 회원이 예외로 바뀌는 동시 변경은 막지 못한다(같은 요청 안의 수 초).
  const { data: candidates, error: rpcError } = await admin.rpc("web_crawler_purge_candidates" as never, {
    p_cutoff: cutoff,
    p_limit: BATCH,
  } as never);
  if (rpcError) {
    return fail("정리 후보를 조회하지 못해 삭제하지 않았습니다.");
  }
  if (!Array.isArray(candidates)) {
    return fail("정리 후보 응답이 올바르지 않아 삭제하지 않았습니다.");
  }
  // 모양 검사 — id·user_id 모두 SQL 반환 스키마(uuid)와 같은 UUID 문자열이어야 한다(삭제·파일 경로에 그대로 쓰임).
  // 하나라도 어긋나면 전체 삭제 0(Mac msg_7855a6741a1e).
  const rows: { id: string; user_id: string }[] = [];
  for (const raw of candidates as unknown[]) {
    const row = raw && typeof raw === "object" ? (raw as { id?: unknown; user_id?: unknown }) : null;
    if (!row || !isUuid(row.id) || !isUuid(row.user_id)) {
      return fail("정리 후보 응답이 올바르지 않아 삭제하지 않았습니다.");
    }
    rows.push({ id: row.id, user_id: row.user_id });
  }
  if (rows.length === 0) {
    return NextResponse.json({ deletedJobs: 0, deletedFiles: 0 });
  }
  if (rows.length > BATCH) {
    return fail("정리 후보가 요청한 수보다 많아 삭제하지 않았습니다.");
  }

  // 한 번 더 확인(방어) — retention_exempt === false로 다시 확인된 회원의 작업만 지운다. profiles는 이 앱 DB 타입에 없어 unknown으로 받는다.
  const candidateUsers = [...new Set(rows.map((row) => row.user_id))];
  const { data: checked, error: checkError } = await admin
    .from("profiles")
    .select("id, retention_exempt")
    .in("id", candidateUsers);
  if (checkError || !Array.isArray(checked)) {
    return fail("회원 보관 기준을 확인하지 못해 삭제하지 않았습니다.");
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
