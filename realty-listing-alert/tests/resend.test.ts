// 받는 곳별 못 보낸 변동 다시 보내기(2026-11-24): 순수 함수만, 외부 호출 0.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHANNELS, RESEND_KEY, errStatus, freshPending, isRetryable, mergePending, nextPending, pendingLine, remember } from "../extension/lib/resend.js";
import { ACCOUNT_KEYS } from "../extension/lib/ownership.js";

const ev = (no: string, type = "new") => ({ type, item: { no, priceText: "5억" } });
const NOW = Date.parse("2026-11-24T00:00:00Z");

test("확실한 실패만 다시 보냄: 429·5xx", () => {
  assert.equal(isRetryable(429), true);
  assert.equal(isRetryable(500), true);
  assert.equal(isRetryable(503), true);
  for (const s of [0, 400, 401, 403, 404]) assert.equal(isRetryable(s), false, String(s));
  assert.equal(errStatus({ status: 502 }), 502);
  assert.equal(errStatus(new Error("x")), 0);
});

test("카톡만 5xx 실패 → 다음 회차 카톡에 이번 변동과 한 통으로", () => {
  const run1 = [{ name: "백송", total: 10, events: [ev("a"), ev("b")], firstRun: false }];
  const pend = nextPending(false, 502, run1, NOW);
  assert.equal(pend.length, 2);
  const run2 = [{ name: "백송", total: 11, events: [ev("c")], firstRun: false }];
  const { perTarget, count } = mergePending(run2, freshPending(pend, NOW + 3600e3));
  assert.equal(count, 2);
  assert.deepEqual(perTarget[0].events.map((e: { item: { no: string } }) => e.item.no), ["b", "a", "c"]);
  assert.match(pendingLine(count), /2건/);
  // 원본 perTarget은 바뀌지 않음(다른 받는 곳에 섞이지 않게)
  assert.equal(run2[0].events.length, 1);
});

test("성공·불확실(네트워크)·다시 해도 실패(401·403·400)는 비움", () => {
  const run = [{ name: "백송", total: 1, events: [ev("a")], firstRun: false }];
  assert.deepEqual(nextPending(true, 0, run, NOW), []);
  for (const s of [0, 400, 401, 403]) assert.deepEqual(nextPending(false, s, run, NOW), [], String(s));
});

test("24시간 지나면 버리고, 다시 실패해도 처음 실패 시각 유지", () => {
  const pend = remember([{ name: "백송", total: 1, events: [ev("a")], firstRun: false }], NOW);
  const merged = mergePending([], pend).perTarget;
  const again = remember(merged, NOW + 23 * 3600e3);
  assert.equal(again[0].at, new Date(NOW).toISOString());
  assert.deepEqual(freshPending(again, NOW + 25 * 3600e3), []);
});

test("받는 곳마다 50건 상한·같은 매물은 한 번만·없는 단지는 새 줄", () => {
  const many = [{ name: "A", total: 60, events: Array.from({ length: 60 }, (_, i) => ev(String(i))), firstRun: false }];
  assert.equal(remember(many, NOW).length, 50);
  const pend = remember([{ name: "B", total: 3, events: [ev("x")], firstRun: false }], NOW);
  const { perTarget, count } = mergePending([{ name: "A", total: 1, events: [], firstRun: false }], [...pend, ...pend]);
  assert.equal(count, 1);
  assert.equal(perTarget[1].name, "B");
});

test("계정별 칸에 들어 있어 계정을 바꾸면 지워짐", () => {
  assert.ok(ACCOUNT_KEYS.includes(RESEND_KEY));
  assert.deepEqual(CHANNELS, ["telegram", "kakao", "email"]);
});
