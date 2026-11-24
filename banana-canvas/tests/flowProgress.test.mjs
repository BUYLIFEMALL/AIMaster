// 좌측 메뉴 3단계 진행 표시 판정·전달 시험
import test from "node:test";
import assert from "node:assert/strict";
import { EMPTY_FLOW, computeFlow, getFlow, publishFlow, subscribeFlow } from "../src/lib/flowProgress.ts";

test("처음엔 모두 todo", () => {
  assert.deepEqual(computeFlow({ hasSource: false, running: false, hasResult: false }), EMPTY_FLOW);
});

test("원본 올림 → 1단계 ✓", () => {
  assert.deepEqual(computeFlow({ hasSource: true, running: false, hasResult: false }), { source: "done", run: "todo", result: "todo" });
});

test("실행 중 → 2단계 진행 중, 3단계는 아직(앞 결과가 있어도)", () => {
  assert.deepEqual(computeFlow({ hasSource: true, running: true, hasResult: true }), { source: "done", run: "running", result: "todo" });
});

test("결과 나옴 → 2·3단계 ✓, 글로만 만든 결과는 1단계 todo 유지", () => {
  assert.deepEqual(computeFlow({ hasSource: true, running: false, hasResult: true }), { source: "done", run: "done", result: "done" });
  assert.deepEqual(computeFlow({ hasSource: false, running: false, hasResult: true }), { source: "todo", run: "done", result: "done" });
});

test("같은 상태를 다시 알리면 구독자를 부르지 않고, 바뀌면 부름·해지 뒤엔 안 부름", () => {
  let n = 0;
  const off = subscribeFlow(() => { n += 1; });
  publishFlow(EMPTY_FLOW);
  assert.equal(n, 0);
  publishFlow({ source: "done", run: "todo", result: "todo" });
  assert.equal(n, 1);
  assert.equal(getFlow().source, "done");
  off();
  publishFlow(EMPTY_FLOW);
  assert.equal(n, 1);
  assert.deepEqual(getFlow(), EMPTY_FLOW);
});
