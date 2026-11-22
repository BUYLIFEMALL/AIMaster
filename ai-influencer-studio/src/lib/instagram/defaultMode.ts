// 예약 실행 방식의 기본값 = 내 cron-job.org (2026-11-23 주인님). 이 앱만의 파일 — 공용 사본(memberScheduler.ts)은 고치지 않는다.
// 남은 예약이 있는 회원은 바꾸지 않는다(사이트 예약 실행에서 빠져 예약이 멈추므로).

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

export async function startWithOwnCron(admin: Admin, userId: string, table: string, countRemaining: () => Promise<number>): Promise<void> {
  try {
    const { data, error } = await admin.from(table).select("user_id").eq("user_id", userId).maybeSingle();
    if (error || data || (await countRemaining()) > 0) return;
    await admin.from(table).upsert(
      { user_id: userId, token_hash: `unset-${userId}`, mode: "cronjob", active: false, paused: false },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  } catch {
    /* 확인하지 못하면 화면은 그대로 연다 */
  }
}
