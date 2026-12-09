// Meta 통합 로그인(Unified login, 2026-12-02) 순수 함수 시험 — 합성 데이터만
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildUnifiedLoginUrl,
  parseAssignedInstagramAccounts,
  instagramIdsFromDebugToken,
  grantedScopesFromDebugToken,
  unifiedTokenExpiresAt,
  toUnifiedCandidates,
  isUnifiedCandidateKey,
  igUserIdFromCandidateKey,
  isValidConfigId,
  unifiedExpirySource,
  parseClientBusinessId,
} from "../../src/lib/instagram/unifiedLogin.ts";

test("로그인 주소: 공식 형식(버전 없는 dialog/oauth)·config_id·code·prompt=login, scope 없음", () => {
  const u = new URL(buildUnifiedLoginUrl({ appId: "123", configId: " 987654321 ", redirectUri: "https://x.example/api/instagram/callback/unified", state: "user-1" }));
  assert.equal(u.origin + u.pathname, "https://www.facebook.com/dialog/oauth");
  assert.equal(u.searchParams.get("client_id"), "123");
  assert.equal(u.searchParams.get("config_id"), "987654321");
  assert.equal(u.searchParams.get("response_type"), "code");
  assert.equal(u.searchParams.get("prompt"), "login");
  assert.equal(u.searchParams.get("redirect_uri"), "https://x.example/api/instagram/callback/unified");
  assert.equal(u.searchParams.get("state"), "user-1");
  assert.equal(u.searchParams.has("scope"), false);
});

test("구성 ID 검사: 숫자 5~30자리만", () => {
  assert.equal(isValidConfigId("1234567890123456"), true);
  assert.equal(isValidConfigId(" 1234567890 "), true);
  assert.equal(isValidConfigId("abc"), false);
  assert.equal(isValidConfigId(""), false);
  assert.equal(isValidConfigId("12"), false);
});

test("assigned_instagram_accounts 응답 해석: id·username, 중복·빈 id 제거", () => {
  const out = parseAssignedInstagramAccounts({ data: [{ id: "17841", username: "a" }, { id: "17841", username: "a" }, { id: "", username: "x" }, { id: "17842" }] });
  assert.deepEqual(out, [{ igUserId: "17841", igUsername: "a" }, { igUserId: "17842", igUsername: "" }]);
  assert.deepEqual(parseAssignedInstagramAccounts(null), []);
  assert.deepEqual(parseAssignedInstagramAccounts({ error: { message: "x" } }), []);
});

test("debug_token: 인스타 권한의 target_ids만 모음, 받은 권한 목록", () => {
  const dbg = { data: { scopes: ["instagram_basic", "instagram_content_publish", "business_management"], granular_scopes: [
    { scope: "instagram_basic", target_ids: ["17841", "17843"] },
    { scope: "instagram_content_publish", target_ids: ["17841"] },
    { scope: "pages_show_list", target_ids: ["999"] },
  ] } };
  assert.deepEqual(instagramIdsFromDebugToken(dbg), ["17841", "17843"]);
  assert.deepEqual(grantedScopesFromDebugToken(dbg), ["instagram_basic", "instagram_content_publish", "business_management"]);
  assert.deepEqual(instagramIdsFromDebugToken({}), []);
});

test("만료: 응답 expires_in 양수면 그 시각, 0·없음이면 null과 근거(response_no_expiry)", () => {
  const now = Date.UTC(2026, 11, 2);
  assert.equal(unifiedTokenExpiresAt(undefined, now), null);
  assert.equal(unifiedTokenExpiresAt(0, now), null);
  assert.equal(unifiedTokenExpiresAt(3600, now), new Date(now + 3600 * 1000).toISOString());
  assert.equal(unifiedExpirySource(undefined), "response_no_expiry");
  assert.equal(unifiedExpirySource(5184000), "response_expires_in");
});

test("client_business_id 응답 해석", () => {
  assert.equal(parseClientBusinessId({ client_business_id: "242572975435700", id: "1" }), "242572975435700");
  assert.equal(parseClientBusinessId({ id: "1" }), null);
  assert.equal(parseClientBusinessId({ client_business_id: "x" }), null);
});

test("선택 화면 후보: 페이지 대신 인스타 계정 키, 키에서 계정 번호 복원", () => {
  const c = toUnifiedCandidates([{ igUserId: "17841", igUsername: "buylife" }]);
  assert.equal(c.length, 1);
  assert.equal(isUnifiedCandidateKey(c[0].pageId), true);
  assert.equal(igUserIdFromCandidateKey(c[0].pageId), "17841");
  assert.equal(c[0].igUsername, "buylife");
  assert.equal(isUnifiedCandidateKey("1234567"), false);
  assert.equal(igUserIdFromCandidateKey("1234567"), null);
});
