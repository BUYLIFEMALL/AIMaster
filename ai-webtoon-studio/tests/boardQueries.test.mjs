// 상황판 전용 조회(/api/instagram/board) — 가짜 DB로 질의 구성과 구역별 오류 처리를 시험(무료, 외부 호출 없음)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadBoard, boardWeekStartIso, BOARD_COLUMNS } from "../src/lib/boardQueries.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/** 질의 사슬을 기록하고, answer(calls)로 결과를 돌려주는 가짜 DB */
function fakeDb(answer) {
  const log = [];
  return {
    log,
    from(table) {
      const calls = [["from", table]];
      log.push(calls);
      const q = {
        then(res, rej) { return Promise.resolve().then(() => answer(calls)).then(res, rej); },
      };
      for (const m of ["select", "eq", "gte", "not", "order", "limit"]) q[m] = (...a) => { calls.push([m, ...a]); return q; };
      return q;
    },
  };
}
const has = (calls, ...want) => calls.some((c) => JSON.stringify(c) === JSON.stringify(want));
const NOW = Date.parse("2026-12-07T05:00:00.000Z");
const ISO = new Date(NOW).toISOString();

test("다가오는 예약: 본인·예약 상태·예약 시각이 지금 이후만, 가까운 순 5건 + 같은 조건의 정확한 전체 수", async () => {
  const db = fakeDb((calls) => (has(calls, "select", "id", { count: "exact", head: true }) ? { count: 41, error: null } : { data: [], error: null }));
  const r = await loadBoard(db, "wts_insta_posts", "U1", NOW);
  const up = db.log.filter((c) => has(c, "eq", "status", "scheduled"));
  assert.equal(up.length, 2, "목록 + 전체 수");
  for (const c of up) {
    assert.ok(has(c, "from", "wts_insta_posts"));
    assert.ok(has(c, "eq", "user_id", "U1"), "본인 행만");
    assert.ok(has(c, "gte", "scheduled_at", ISO), "지난 예약 제외");
  }
  assert.ok(up.some((c) => has(c, "order", "scheduled_at", { ascending: true }) && has(c, "limit", 5)));
  assert.deepEqual(r.upcoming, { ok: true, data: { count: 41, items: [] } }, "게시 기록 최신 30건과 무관한 전체 수");
});

test("모든 조회는 본인 행만, 쓰기 메서드는 부르지 않음", async () => {
  const db = fakeDb(() => ({ data: [], count: 0, error: null }));
  await loadBoard(db, "wts_insta_posts", "U1", NOW);
  assert.equal(db.log.length, 5);
  for (const c of db.log) {
    assert.ok(has(c, "eq", "user_id", "U1"));
    assert.ok(!c.some(([m]) => ["insert", "update", "upsert", "delete"].includes(m)));
  }
});

test("최근 7일·최근 게시·최근 실패 질의 구성", async () => {
  const db = fakeDb(() => ({ data: [], count: 0, error: null }));
  await loadBoard(db, "wts_insta_posts", "U1", NOW);
  const week = db.log.find((c) => has(c, "gte", "published_at", boardWeekStartIso(NOW)));
  assert.ok(week && has(week, "eq", "status", "published") && has(week, "limit", 500));
  assert.equal(boardWeekStartIso(NOW), "2026-11-30T15:00:00.000Z");
  const recent = db.log.find((c) => has(c, "not", "published_at", "is", null));
  assert.ok(recent && has(recent, "limit", 3) && has(recent, "order", "published_at", { ascending: false }), "주소 조건 없음(주소 없는 성공 기록 포함)");
  assert.ok(!recent.some(([m, col]) => col === "permalink"));
  const fail = db.log.find((c) => has(c, "eq", "status", "failed"));
  assert.ok(fail && has(fail, "order", "updated_at", { ascending: false, nullsFirst: false }), "최근 실패는 updated_at 최신순");
  assert.ok(BOARD_COLUMNS.includes("updated_at"));
});

test("구역별 오류는 { ok:false } — 7일 오류가 「0건」이 되지 않음, 다른 구역은 그대로", async () => {
  const db = fakeDb((calls) => (has(calls, "gte", "published_at", boardWeekStartIso(NOW)) ? { data: null, error: { message: "x" } } : { data: [{ id: "f", status: "failed", error_message: "  " }, { id: "g", status: "failed", error_message: "토큰 만료" }], count: 2, error: null }));
  const r = await loadBoard(db, "t", "U1", NOW);
  assert.deepEqual(r.week, { ok: false });
  assert.equal(r.recent.ok, true);
  assert.equal(r.failure.data.id, "g", "사유가 있는 첫 실패");
  const boom = fakeDb(() => { throw new Error("network"); });
  const r2 = await loadBoard(boom, "t", "U1", NOW);
  assert.deepEqual(r2, { upcoming: { ok: false }, week: { ok: false }, recent: { ok: false }, failure: { ok: false } });
  const noCount = fakeDb(() => ({ data: [], count: null, error: null }));
  assert.deepEqual((await loadBoard(noCount, "t", "U1", NOW)).upcoming, { ok: false }, "전체 수를 모르면 오류로");
});

test("라우트: 권한 확인·캐시 금지 두 줄·schedulerConfig 표 이름, 공용 기준 posts 라우트는 그대로", () => {
  const route = read("src/app/api/instagram/board/route.ts");
  assert.match(route, /checkProgramAccessApi\(\)/);
  assert.match(route, /export const dynamic = "force-dynamic";/);
  assert.match(route, /export const fetchCache = "force-no-store";/);
  assert.match(route, /SCHEDULER_POSTS_TABLE/);
  assert.match(route, /access\.user\.id/);
  assert.doesNotMatch(route, /export async function (POST|PUT|PATCH|DELETE)/);
});
