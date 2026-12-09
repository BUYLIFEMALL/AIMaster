// 카드뉴스 인스타 예약 「시간 변경」 ↔ 자동 게시 「가져가기」 경합 모의 시험(v1.87, Master msg_2011e97ad6f8)
import test from "node:test";
import assert from "node:assert/strict";
import { claimScheduledPost, rescheduleScheduledPost, isoToKstLocal, RETRY_PENDING_MESSAGE, NOT_CHANGEABLE_MESSAGE, DB_ERROR_MESSAGE } from "../../src/lib/cardnews/instagram/reschedule.ts";

// 조건부 update/select만 흉내 내는 가짜 DB(한 행씩 원자적으로 처리)
function fakeDb(rows) {
  return {
    rows,
    from() {
      const filters = [];
      let patch = null;
      const api = {
        update(p) { patch = p; return api; },
        select() { return api; },
        eq(k, v) { filters.push((r) => r[k] === v); return api; },
        is(k, v) { filters.push((r) => (r[k] ?? null) === v); return api; },
        async maybeSingle() {
          const hit = rows.filter((r) => filters.every((f) => f(r)));
          if (hit.length > 1) throw new Error("여러 행");
          if (!hit.length) return { data: null };
          if (patch) Object.assign(hit[0], patch);
          return { data: { ...hit[0] } };
        },
      };
      return api;
    },
  };
}

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const POST = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OLD = "2026-12-07T04:41:00.000Z";
const NEW = "2026-12-08T01:00:00.000Z";
const row = (extra = {}) => ({ id: POST, user_id: A, status: "scheduled", scheduled_at: OLD, error_message: null, updated_at: "2026-12-07T03:00:00.000Z", ...extra });

test("시간 변경 먼저 → 옛 조회로는 가져가지 못함(게시 안 됨)", async () => {
  const db = fakeDb([row()]);
  const seen = { id: POST, scheduled_at: OLD }; // 자동 게시가 먼저 조회해 둔 값
  const r = await rescheduleScheduledPost(db, { userId: A, id: POST, scheduledAtIso: NEW });
  assert.equal(r.ok, true);
  assert.equal(await claimScheduledPost(db, seen), false);
  assert.equal(db.rows[0].status, "scheduled");
  assert.equal(db.rows[0].scheduled_at, NEW);
  // 새 시각으로 다시 조회한 실행은 가져갈 수 있음
  assert.equal(await claimScheduledPost(db, { id: POST, scheduled_at: NEW }), true);
  assert.equal(db.rows[0].status, "publishing");
});

test("가져가기 먼저 → 시간 변경 거부(게시 중)", async () => {
  const db = fakeDb([row()]);
  assert.equal(await claimScheduledPost(db, { id: POST, scheduled_at: OLD }), true);
  const r = await rescheduleScheduledPost(db, { userId: A, id: POST, scheduledAtIso: NEW });
  assert.equal(r.ok, false);
  assert.equal(r.status, 409);
  assert.equal(r.error, NOT_CHANGEABLE_MESSAGE);
  assert.equal(db.rows[0].scheduled_at, OLD);
});

test("두 실행이 같은 조회로 가져가기 → 한쪽만 성공", async () => {
  const db = fakeDb([row()]);
  const seen = { id: POST, scheduled_at: OLD };
  assert.equal(await claimScheduledPost(db, seen), true);
  assert.equal(await claimScheduledPost(db, seen), false);
});

test("다른 회원 예약은 바꾸지 못하고 상태도 알려 주지 않음", async () => {
  const db = fakeDb([row()]);
  const r = await rescheduleScheduledPost(db, { userId: B, id: POST, scheduledAtIso: NEW });
  assert.equal(r.ok, false);
  assert.equal(r.error, NOT_CHANGEABLE_MESSAGE);
  assert.equal(r.retryPending, undefined);
  assert.equal(db.rows[0].scheduled_at, OLD);
});

test("자동 재시도 대기 건은 거부 — error_message·실패 당시 updated_at 보존", async () => {
  const failedAt = "2026-12-07T04:42:00.000Z";
  const db = fakeDb([row({ error_message: "1차 실패 — 10분 뒤 한 번 더 시도합니다.", updated_at: failedAt, scheduled_at: "2026-12-07T04:52:00.000Z" })]);
  const r = await rescheduleScheduledPost(db, { userId: A, id: POST, scheduledAtIso: NEW });
  assert.equal(r.ok, false);
  assert.equal(r.retryPending, true);
  assert.equal(r.error, RETRY_PENDING_MESSAGE);
  assert.equal(db.rows[0].updated_at, failedAt);
  assert.equal(db.rows[0].scheduled_at, "2026-12-07T04:52:00.000Z");
});

test("끝난·취소된 예약은 거부", async () => {
  for (const status of ["published", "failed", "canceled"]) {
    const db = fakeDb([row({ status })]);
    const r = await rescheduleScheduledPost(db, { userId: A, id: POST, scheduledAtIso: NEW });
    assert.equal(r.ok, false);
    assert.equal(db.rows[0].scheduled_at, OLD);
  }
});

test("한국 시간 입력값 변환", () => {
  assert.equal(isoToKstLocal("2026-12-07T04:41:00.000Z"), "2026-12-07T13:41");
  assert.equal(isoToKstLocal("2026-12-07T16:05:00.000Z"), "2026-12-08T01:05");
  assert.equal(isoToKstLocal(null), "");
  assert.equal(isoToKstLocal("잘못된 값"), "");
});

test("DB 오류는 상태 경합(409)과 구분해 다시 시도 가능 안내(503)", async () => {
  const errDb = { from() { const api = { update: () => api, select: () => api, eq: () => api, is: () => api, maybeSingle: async () => ({ data: null, error: { message: "timeout" } }) }; return api; } };
  const r = await rescheduleScheduledPost(errDb, { userId: A, id: POST, scheduledAtIso: NEW });
  assert.equal(r.ok, false);
  assert.equal(r.status, 503);
  assert.equal(r.retryable, true);
  assert.equal(r.error, DB_ERROR_MESSAGE);
});

test("DB 호출 예외도 503 다시 시도 가능으로", async () => {
  const throwDb = { from() { const api = { update: () => api, select: () => api, eq: () => api, is: () => api, maybeSingle: async () => { throw new Error("network"); } }; return api; } };
  const r = await rescheduleScheduledPost(throwDb, { userId: A, id: POST, scheduledAtIso: NEW });
  assert.equal(r.status, 503);
  assert.equal(r.retryable, true);
});

test("재시도 대기 안내에 「취소 후 새로 예약」 문구 없음(중복 게시 방지)", () => {
  assert.equal(/취소/.test(RETRY_PENDING_MESSAGE), false);
});
