// 휴대폰 결과 바로가기 버튼 표시·문구 시험
import test from "node:test";
import assert from "node:assert/strict";
import { resultJumpLabel } from "../src/lib/resultJump.ts";

const base = { running: false, count: 0, resultInView: false, zoomOpen: false };

test("결과도 진행도 없으면 숨김", () => {
  assert.equal(resultJumpLabel(base), null);
});

test("만드는 중이면 결과 칸으로 안내", () => {
  assert.equal(resultJumpLabel({ ...base, running: true }), "⏳ 만드는 중 · 결과 칸으로");
});

test("결과가 있으면 장수와 함께", () => {
  assert.equal(resultJumpLabel({ ...base, count: 3 }), "✨ 결과 보기 3장");
});

test("결과 카드가 보이거나 확대 창이 열렸으면 숨김", () => {
  assert.equal(resultJumpLabel({ ...base, count: 2, resultInView: true }), null);
  assert.equal(resultJumpLabel({ ...base, running: true, zoomOpen: true }), null);
});
