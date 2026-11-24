// 층 진단 요약 카드(2026-11-24): 순수 함수만, 외부 호출 0.
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchRate, nextStepReady, stopText, summarize } from "../src/lib/trades/floorProbeSummary.ts";

const T = (o = {}) => ({ found: 0, ambiguous: 0, none: 0, too_large: 0, skipped: 0, error: 0, not_tried: 0, ...o });

test("맞춤률 분모는 찾음·여러 층·없음만", () => {
  assert.equal(matchRate(T({ found: 3, ambiguous: 1, none: 2, too_large: 9, error: 5, not_tried: 7, skipped: 4 })), 50);
  assert.equal(matchRate(T({ too_large: 3, error: 2 })), null);
});

test("판정 0건이면 판정할 거래 없음 문구, 다음 단계 아님", () => {
  const s = summarize({ sampled: 5, lots: 0, calls: 0, stoppedReason: null, seconds: 1, tally: T({ skipped: 5 }) });
  assert.equal(s.rateText, "판정할 거래가 없어요");
  assert.equal(s.nextStep, false);
  assert.equal(s.cells.length, 7);
  assert.equal(s.cells.find((c) => c.key === "skipped").value, 5);
});

test("멈춤 사유 문구 3가지", () => {
  assert.match(stopText("rate_limited"), /호출 한도/);
  assert.match(stopText("time"), /4분/);
  assert.equal(stopText(null), "끝까지 진행했어요.");
});

test("맞춤률 50% 이상이면 다음 단계 대상", () => {
  assert.equal(nextStepReady(T({ found: 1, none: 1 })), true);
  assert.equal(nextStepReady(T({ found: 1, none: 2 })), false);
});
