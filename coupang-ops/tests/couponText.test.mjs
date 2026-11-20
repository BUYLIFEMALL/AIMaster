// 쿠폰 결과 문구 시험(2026-11-20, 2026-10-31 쓰기 시험 개선). 외부 호출 없음.
import { test } from "node:test";
import assert from "node:assert/strict";
import { couponRequestText, normalizeRequest } from "../src/lib/coupang/coupons.ts";
import { dlStatus, dlStatusText } from "../src/lib/coupang/downloadCoupon.ts";

const req = (c) => normalizeRequest({ data: { content: c } });

test("즉시할인 — 파기는 성공 0·실패 0 대신 「파기 완료」", () => {
  const r = req({ status: "DONE", couponId: 0, succeeded: 0, failed: 0 });
  assert.equal(couponRequestText("expire", r), "✅ 파기 완료");
  assert.doesNotMatch(couponRequestText("expire", r), /성공 0|실패 0/);
  assert.match(couponRequestText("expire", req({ status: "FAIL" })), /파기 실패/);
});

test("즉시할인 — 만들기·옵션 추가 성공 문구", () => {
  assert.equal(couponRequestText("create", req({ status: "DONE", couponId: 77, succeeded: 3, failed: 0 })), "✅ 쿠폰 만들기 완료 (쿠폰 #77) · 옵션 성공 3개");
  assert.equal(couponRequestText("items", req({ status: "DONE", succeeded: 2, failed: 1, failedVendorItems: [{ vendorItemId: 123456, reason: "Invalid discount price" }] })), "✅ 옵션 추가 완료 · 옵션 성공 2개 · 실패 1개 · 실패한 옵션 123456");
});

test("즉시할인 — 실패는 쉬운 말, 쿠팡 영어 사유는 보이지 않고 옵션 번호만", () => {
  const t = couponRequestText("create", req({ status: "FAIL", succeeded: 0, failed: 2, failedVendorItems: [{ vendorItemId: 111111, reason: "Discount exceeds the allowed range" }, { vendorItemId: 222222, reason: "Item not found" }] }));
  assert.match(t, /^❌ 적용 실패 · 실패한 옵션 111111, 222222/);
  assert.doesNotMatch(t, /[A-Za-z]{3,}/); // 영어 원문 없음
});

test("즉시할인 — 처리 중·잘린 실패 목록·옵션 11개 이상", () => {
  assert.match(couponRequestText("create", req({ status: "REQUESTED" })), /처리 중/);
  assert.match(couponRequestText("create", req({ status: "" })), /처리 중/);
  // 300자에서 잘린 JSON 이어도 숫자만 뽑고 예외 없음
  const cut = { ...req({ status: "FAIL" }), failedItems: '[{"vendorItemId":333333,"reason":"Some long Eng' };
  assert.equal(couponRequestText("create", cut), "❌ 적용 실패 · 실패한 옵션 333333 — 할인 금액·기간·옵션을 확인해 다시 시도해 주세요.");
  const many = req({ status: "DONE", succeeded: 1, failed: 12, failedVendorItems: Array.from({ length: 12 }, (_, i) => ({ vendorItemId: 100000 + i })) });
  assert.match(couponRequestText("items", many), /100009 외 2개$/);
});

const st = (t) => dlStatus({ transactionStatusResponse: t });

test("다운로드 — FAIL 은 「적용 실패 · 쿠팡이 쿠폰 파기 · 할인 금액 조정」, 영어 사유 숨김", () => {
  const t = dlStatusText("create", st({ status: "FAIL", couponId: 9, succeeded: 0, failed: 1, couponFailedVendorItemIdResponses: [{ vendorItemId: 555555, failureReason: "discount price is lower than minimum" }] }));
  assert.equal(t, "❌ 적용 실패 — 쿠팡이 쿠폰을 파기했습니다 · 실패한 옵션 555555. 할인 금액을 조정해 새로 만들어 주세요.");
  assert.doesNotMatch(t, /discount|minimum/);
});

test("다운로드 — 성공·파기·처리 중", () => {
  assert.equal(dlStatusText("create", st({ status: "DONE", couponId: 9, succeeded: 2, failed: 0 })), "✅ 다운로드 쿠폰 적용 완료 (쿠폰 #9) · 옵션 성공 2개");
  assert.equal(dlStatusText("expire", st({ status: "DONE", succeeded: 0, failed: 0 })), "✅ 파기 완료");
  assert.match(dlStatusText("expire", st({ status: "FAIL" })), /파기 실패/);
  assert.match(dlStatusText("create", st({ status: "IN_PROGRESS" })), /처리 중/);
  assert.match(dlStatusText("create", dlStatus(undefined)), /처리 중/);
});
