import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeReferralCode, resolveReferralCode } from "./referralCode.ts";

test("형식이 맞으면 대문자로 정리한다", () => {
  assert.equal(normalizeReferralCode(" abcd1234 "), "ABCD1234");
  assert.equal(normalizeReferralCode("ABCD1234"), "ABCD1234");
});

test("형식이 틀리면 null", () => {
  for (const v of [null, undefined, "", "ABC", "ABCD12345", "ABCD-123", "x'; drop", "가나다라마바사아"]) {
    assert.equal(normalizeReferralCode(v), null, String(v));
  }
});

test("주소 ?ref=가 쿠키보다 먼저", () => {
  assert.equal(resolveReferralCode("aaaa1111", "BBBB2222"), "AAAA1111");
});

test("주소 값이 없거나 틀리면 쿠키 사용", () => {
  assert.equal(resolveReferralCode(null, "bbbb2222"), "BBBB2222");
  assert.equal(resolveReferralCode("bad", "BBBB2222"), "BBBB2222");
});

test("둘 다 없으면 null", () => {
  assert.equal(resolveReferralCode(null, null), null);
  assert.equal(resolveReferralCode("bad", "bad"), null);
});
