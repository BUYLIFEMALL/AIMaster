// 상황판 전용 게시 기록 조회(2026-12-07 보완, Master msg_9fee4afe5dbb·msg_48a4819592da) — 순수 조회 구성만, 시험 tests/boardQueries.test.mjs.
// 공용 기준 코드 insta-posts-route(/api/instagram/posts)는 고치지 않고, 상황판이 한 번의 GET(/api/instagram/board)으로 필요한 것만 읽는다.
// 모든 조회는 본인(user_id) 행만. 구역마다 따로 실패할 수 있어 { ok:false }로 돌려준다(화면은 「0건」이 아니라 오류로 표시).
// 다른 파일을 불러오지 않는다(Node 시험이 .ts를 바로 불러옴).

/** 게시 기록 표에서 상황판이 읽는 칸(updated_at 포함 — 최근 실패 정렬) */
export const BOARD_COLUMNS = "id, title, caption, image_paths, status, scheduled_at, published_at, permalink, error_message, created_at, updated_at";
export const BOARD_UPCOMING_LIMIT = 5;
export const BOARD_WEEK_LIMIT = 500;
export const BOARD_RECENT_LIMIT = 3;
const FAILURE_SCAN = 5;

export type BoardRow = Record<string, unknown>;
export type Section<T> = { ok: true; data: T } | { ok: false };
export type BoardPayload = {
  upcoming: Section<{ count: number; items: BoardRow[] }>;
  week: Section<BoardRow[]>;
  recent: Section<BoardRow[]>;
  failure: Section<BoardRow | null>;
};

type Result = { data?: unknown; error?: unknown; count?: number | null };
// supabase-js 질의 사슬 중 여기서 쓰는 것만(시험은 가짜 객체로 대신한다)
type Query = PromiseLike<Result> & {
  select(cols: string, opts?: { count?: "exact"; head?: boolean }): Query;
  eq(col: string, v: unknown): Query;
  gte(col: string, v: unknown): Query;
  not(col: string, op: string, v: unknown): Query;
  order(col: string, opts: { ascending: boolean; nullsFirst?: boolean }): Query;
  limit(n: number): Query;
};
export type BoardDb = { from(table: string): Query };

/** 한국 시간 6일 전 0시(UTC ISO) — lib/weekChart/bucket.ts weekStartIso와 같은 계산 */
export function boardWeekStartIso(now = Date.now()): string {
  const KST = 9 * 3600_000;
  const k = new Date(now + KST);
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) - KST - 6 * 86400_000).toISOString();
}

const rows = (r: Result): BoardRow[] | null => (r.error ? null : Array.isArray(r.data) ? (r.data as BoardRow[]) : []);
async function run<T>(q: PromiseLike<Result>, pick: (r: Result) => T | null): Promise<Section<T>> {
  try {
    const v = pick(await q);
    return v === null ? { ok: false } : { ok: true, data: v };
  } catch {
    return { ok: false };
  }
}

/** 상황판 한 번에 필요한 네 구역을 본인 행만 읽는다 */
export async function loadBoard(db: BoardDb, table: string, userId: string, now = Date.now()): Promise<BoardPayload> {
  const nowIso = new Date(now).toISOString();
  const mine = () => db.from(table).select(BOARD_COLUMNS).eq("user_id", userId);
  // 다가오는 예약: 본인·예약 상태·예약 시각이 지금 이후(지난 예약 제외), 가까운 순 5건 + 같은 조건의 정확한 전체 수
  const upItems = mine().eq("status", "scheduled").gte("scheduled_at", nowIso).order("scheduled_at", { ascending: true }).limit(BOARD_UPCOMING_LIMIT);
  const upCount = db.from(table).select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "scheduled").gte("scheduled_at", nowIso);
  // 최근 7일 게시 완료(그래프·숫자 카드가 함께 씀 — GET 한 번)
  const week = mine().eq("status", "published").gte("published_at", boardWeekStartIso(now)).order("published_at", { ascending: false }).limit(BOARD_WEEK_LIMIT);
  // 최근 게시(7일보다 오래된 것도, 주소 없는 성공 기록 포함)
  const recent = mine().eq("status", "published").not("published_at", "is", null).order("published_at", { ascending: false }).limit(BOARD_RECENT_LIMIT);
  // 최근 실패: 마지막 변경(updated_at) 최신순으로 몇 건 읽어 사유가 있는 첫 건
  const failure = mine().eq("status", "failed").order("updated_at", { ascending: false, nullsFirst: false }).limit(FAILURE_SCAN);

  const [itemsS, countS, weekS, recentS, failureS] = await Promise.all([
    run(upItems, rows),
    run(upCount, (r) => (r.error || typeof r.count !== "number" ? null : r.count)),
    run(week, rows),
    run(recent, rows),
    run(failure, (r) => {
      const list = rows(r);
      if (!list) return null;
      return { first: list.find((p) => typeof p.error_message === "string" && p.error_message.trim().length > 0) ?? null };
    }),
  ]);
  return {
    upcoming: itemsS.ok && countS.ok ? { ok: true, data: { count: countS.data, items: itemsS.data } } : { ok: false },
    week: weekS,
    recent: recentS,
    failure: failureS.ok ? { ok: true, data: failureS.data.first } : { ok: false },
  };
}
