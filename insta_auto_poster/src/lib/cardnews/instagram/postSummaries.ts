// 보관함 카드 상태용 게시 기록 읽기(v1.87 후보). 회원 본인 기록만(user_id 조건) 읽는다.
// 목록 API의 「최근 30건」 제한 때문에 예약이 빠지지 않도록, 대기 예약·게시 중은 따로 모두 읽고 끝난 기록은 프로젝트 묶음으로 읽는다.
// 서버 전용 모듈을 불러오지 않는다(시험에서 가짜 DB로 그대로 불러옴).
import { summarizeByProject, type PostSummary, type SlimPost } from "../projectStatus";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

const COLUMNS = "project_id, status, scheduled_at, published_at, created_at, permalink, error_message";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 한 번에 묶어 읽는 프로젝트 수(보관함 최대 100개) */
export const MAX_SUMMARY_PROJECTS = 100;

/** 쉼표로 받은 프로젝트 id 중 올바른 것만(중복 제거, 최대 100개) */
export function parseProjectIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return Array.from(new Set(raw.split(",").map((s) => s.trim()).filter((s) => UUID.test(s)))).slice(0, MAX_SUMMARY_PROJECTS);
}

type Row = SlimPost & { project_id: string | null };

/** 프로젝트별 게시 요약. 읽기 실패는 null(화면은 상태 없이 보관함만 보여 줌) */
export async function loadPostSummaries(db: Db, userId: string, projectIds: string[]): Promise<Record<string, PostSummary> | null> {
  if (!projectIds.length) return {};
  try {
    // 대기 예약·게시 중은 기간·건수 제한 없이(회원당 대기 예약 상한이 있어 많지 않음)
    const active = await db.from("cns_insta_posts").select(COLUMNS).eq("user_id", userId).in("status", ["scheduled", "publishing"]).in("project_id", projectIds).limit(1000);
    if (active.error) return null;
    // 끝난 기록(게시됨·실패) — 기록은 30일 보관이라 묶음 안 최신 순으로 충분히
    const done = await db
      .from("cns_insta_posts")
      .select(COLUMNS)
      .eq("user_id", userId)
      .in("status", ["published", "failed"])
      .in("project_id", projectIds)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (done.error) return null;
    return summarizeByProject([...((active.data ?? []) as Row[]), ...((done.data ?? []) as Row[])]);
  } catch {
    return null;
  }
}
