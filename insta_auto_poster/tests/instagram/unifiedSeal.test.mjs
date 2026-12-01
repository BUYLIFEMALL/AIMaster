// 통합 로그인 일회용 state·봉인 쿠키(2026-12-02 Master 보완 ①) — 합성 데이터만
import test from "node:test";
import assert from "node:assert/strict";
import { sealJson, openJson, newStateNonce, STATE_PURPOSE, PENDING_PURPOSE, hasPublishScopes, readUnifiedPending } from "../../src/lib/instagram/unifiedSeal.ts";

const KEY = "synthetic-server-secret-for-tests-only";
const U = "00000000-0000-4000-8000-0000000000aa";

test("봉인: 같은 키로만 열리고, 내용은 암호문에서 보이지 않음", () => {
  const sealed = sealJson({ purpose: PENDING_PURPOSE, userId: U, accessToken: "TOKEN-123", exp: Date.now() + 60000 }, KEY);
  assert.ok(!sealed.includes("TOKEN-123") && !sealed.includes(U));
  assert.equal(openJson(sealed, KEY).accessToken, "TOKEN-123");
  assert.equal(openJson(sealed, "other-key"), null);
});

test("봉인: 한 글자라도 바뀌면 열리지 않음(변조 차단)", () => {
  const sealed = sealJson({ a: 1 }, KEY);
  const i = Math.floor(sealed.length / 2);
  const tampered = sealed.slice(0, i) + (sealed[i] === "A" ? "B" : "A") + sealed.slice(i + 1);
  assert.equal(openJson(tampered, KEY), null);
  assert.equal(openJson("garbage", KEY), null);
  assert.equal(openJson("", KEY), null);
});

test("키가 없으면 봉인·열기 모두 실패(fail closed)", () => {
  assert.throws(() => sealJson({ a: 1 }, ""));
  assert.equal(openJson(sealJson({ a: 1 }, KEY), ""), null);
});

test("state: 무작위·충분한 길이·회원 ID를 담지 않음", () => {
  const a = newStateNonce();
  const b = newStateNonce();
  assert.notEqual(a, b);
  assert.ok(a.length >= 40 && /^[A-Za-z0-9_-]+$/.test(a));
  assert.ok(!a.includes(U));
});

test("확정 대기 정보: 같은 회원·용도·만료 전·게시 권한·후보가 있을 때만 열림", () => {
  const now = Date.now();
  const good = {
    purpose: PENDING_PURPOSE, userId: U, exp: now + 60000, accessToken: "T",
    candidates: [{ pageId: "ig:111", pageName: "x", igUserId: "111", igUsername: "a" }],
    tokenExpiresAt: null, expirySource: "response_no_expiry", clientBusinessId: null, configId: "12345",
    grantedScopes: ["instagram_basic", "instagram_content_publish"],
  };
  assert.equal(readUnifiedPending(sealJson(good, KEY), U, KEY, now)?.accessToken, "T");
  assert.equal(readUnifiedPending(sealJson(good, KEY), "other", KEY, now), null, "다른 회원");
  assert.equal(readUnifiedPending(sealJson({ ...good, exp: now - 1 }, KEY), U, KEY, now), null, "만료");
  assert.equal(readUnifiedPending(sealJson({ ...good, purpose: STATE_PURPOSE }, KEY), U, KEY, now), null, "용도");
  assert.equal(readUnifiedPending(sealJson({ ...good, grantedScopes: ["instagram_basic"] }, KEY), U, KEY, now), null, "권한 부족");
  assert.equal(readUnifiedPending(sealJson({ ...good, candidates: [] }, KEY), U, KEY, now), null, "후보 없음");
  assert.equal(readUnifiedPending(JSON.stringify(good), U, KEY, now), null, "봉인 안 된 일반 JSON 쿠키는 신뢰 안 함");
});

test("게시 권한: instagram_basic·instagram_content_publish 둘 다 있어야", () => {
  assert.equal(hasPublishScopes(["instagram_basic", "instagram_content_publish", "business_management"]), true);
  assert.equal(hasPublishScopes(["instagram_basic"]), false);
  assert.equal(hasPublishScopes([]), false, "권한 확인 실패(빈 목록)는 통과 아님");
});
