// 카드뉴스 인스타 예약 — 「시간 변경」과 자동 게시 「가져가기」의 경합 처리(v1.87, 2026-12-07 주인님 지시, Master msg_2011e97ad6f8).
// 두 동작 모두 조건부 update 한 번으로 끝내 어느 쪽이 먼저 오든 한쪽만 성공한다.
// - 가져가기: 조회했던 scheduled_at이 그대로일 때만 scheduled → publishing (시간이 먼저 바뀌었으면 옛 조회는 게시하지 못함)
// - 시간 변경: 내 글 · 아직 scheduled · 재시도 대기 아님(error_message 없음)일 때만 scheduled_at을 바꾼다
//   재시도 대기 건은 중복 게시 확인이 error_message와 실패 당시 updated_at을 함께 쓰므로 서버에서 거부한다.
// 서버 전용 모듈을 불러오지 않는다(시험에서 가짜 DB로 그대로 불러옴).

type Row = { id: string } & Record<string, unknown>;
// 쓰는 메서드만 좁게 적는다(실제로는 Supabase 서버 클라이언트).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any };

const TABLE = "cns_insta_posts";

export const RETRY_PENDING_MESSAGE =
  "한 번 실패해 10분 뒤 자동으로 다시 시도하는 예약이라 시간을 바꿀 수 없습니다. 다시 시도가 끝난 뒤 게시 기록에서 결과를 확인해 주세요.";
export const NOT_CHANGEABLE_MESSAGE = "이미 게시 중이거나 끝난 예약이라 시간을 바꿀 수 없습니다.";
/** DB 처리 오류(상태 경합 409와 구분, 다시 시도 가능) */
export const DB_ERROR_MESSAGE = "저장 결과를 확인하지 못했습니다. 게시 기록에서 현재 예약 시간을 확인해 주세요.";

/** 자동 게시가 예약 한 건을 가져간다. 조회 뒤 시간이 바뀌었거나 다른 실행이 먼저 가져갔으면 false. */
export async function claimScheduledPost(db: Db, post: { id: string; scheduled_at: string | null }, nowIso: string = new Date().toISOString()): Promise<boolean> {
  let q = db.from(TABLE).update({ status: "publishing", updated_at: nowIso }).eq("id", post.id).eq("status", "scheduled");
  q = post.scheduled_at === null ? q.is("scheduled_at", null) : q.eq("scheduled_at", post.scheduled_at);
  const { data } = await q.select("id").maybeSingle();
  return !!(data as Row | null);
}

export type RescheduleResult = { ok: true; scheduledAt: string } | { ok: false; status: number; error: string; retryPending?: boolean; retryable?: boolean };

/** 내 예약 한 건의 시각을 바꾼다(검사된 ISO 시각을 받는다). */
export async function rescheduleScheduledPost(db: Db, input: { userId: string; id: string; scheduledAtIso: string; nowIso?: string }): Promise<RescheduleResult> {
  const dbError: RescheduleResult = { ok: false, status: 503, error: DB_ERROR_MESSAGE, retryable: true };
  let res;
  try {
    res = await db
      .from(TABLE)
      .update({ scheduled_at: input.scheduledAtIso, updated_at: input.nowIso ?? new Date().toISOString() })
      .eq("id", input.id)
      .eq("user_id", input.userId)
      .eq("status", "scheduled")
      .is("error_message", null)
      .select("id, scheduled_at")
      .maybeSingle();
  } catch {
    return dbError;
  }
  if (res.error) return dbError;
  if (res.data) return { ok: true, scheduledAt: input.scheduledAtIso };
  // 왜 안 바뀌었는지 — 내 글만 다시 읽는다(다른 회원 글은 존재 여부도 알려 주지 않음)
  let check;
  try {
    check = await db.from(TABLE).select("status, error_message").eq("id", input.id).eq("user_id", input.userId).maybeSingle();
  } catch {
    return dbError;
  }
  if (check.error) return dbError;
  const row = check.data;
  if (row && row.status === "scheduled" && row.error_message) return { ok: false, status: 409, error: RETRY_PENDING_MESSAGE, retryPending: true };
  return { ok: false, status: 409, error: NOT_CHANGEABLE_MESSAGE };
}

/** ISO → 한국 시간 datetime-local 값 「YYYY-MM-DDTHH:mm」 (kstLocalToIso의 반대) */
export function isoToKstLocal(iso: string | null | undefined): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return "";
  return new Date(t + 9 * 60 * 60 * 1000).toISOString().slice(0, 16);
}
