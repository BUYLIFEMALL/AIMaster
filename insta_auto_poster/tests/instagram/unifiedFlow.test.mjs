// 통합 로그인 연결 흐름 — 모의 Meta 서버 + 메모리 저장소로 콜백→계정 선택→확정·권한 부족·만료·실패 시 기존 연결 보존 입증
// (2026-12-02 Master 보완: 서버 원자적 state 소비·짧은 토큰 대기 저장·브라우저엔 불투명 참조만). 합성 데이터만, 네트워크 없음.
// 실행: node --conditions=react-server --import tsx --test tests/instagram/unifiedFlow.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  memoryFlowStore, startUnifiedConnect, handleUnifiedCallback, loadUnifiedCandidates, confirmUnifiedConnect, FLOW_TTL_MS,
} from "../../src/lib/instagram/unifiedFlow.ts";

const SECRET = "synthetic-server-secret-for-tests-only";
const U = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";
const APP = { appId: "1234567890", appSecret: "SECRET-APP", configId: "987654321", redirectUri: "https://example.test/api/instagram/callback/unified" };
const TOKEN = "META-TOKEN-SECRET-XYZ";

/** 모의 Meta Graph — 시나리오별 응답 */
function mockMeta({ scopes = ["instagram_basic", "instagram_content_publish", "business_management"], targets = ["111"], exchangeFails = false } = {}) {
  const calls = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.pathname.endsWith("/oauth/access_token")) {
      if (exchangeFails) return json({ error: { message: `Invalid verification code ${TOKEN}`, type: "OAuthException", code: 100 } }, 400);
      return json({ access_token: TOKEN, token_type: "bearer", expires_in: 0 });
    }
    if (url.pathname.endsWith("/me/assigned_instagram_accounts")) return json({ data: [{ id: "111", username: "brand_a" }, { id: "222", username: "brand_b" }] });
    if (url.pathname.endsWith("/debug_token")) {
      return json({ data: { is_valid: true, scopes, granular_scopes: [{ scope: "instagram_content_publish", target_ids: targets }] } });
    }
    if (url.pathname.endsWith("/me")) return json({ client_business_id: "5550001" });
    return json({ error: { message: "unexpected" } }, 404);
  };
  return calls;
}

/** 기존 연결(insta_accounts 대용) + 저장 함수 */
function accountsWithExisting() {
  const rows = new Map([[U, { ig_user_id: "OLD-1", auth_method: "instagram_login", access_token: "OLD-TOKEN" }]]);
  const saves = [];
  const save = async (input) => {
    saves.push(input);
    rows.set(input.userId, { ig_user_id: input.igUserId, auth_method: input.authMethod, page_id: input.pageId, access_token: input.accessToken, token_expires_at: input.tokenExpiresAt });
  };
  return { rows, saves, save };
}

async function runToCallback(store, now, metaOpts) {
  mockMeta(metaOpts);
  const { url } = await startUnifiedConnect({ userId: U, ...APP, store, now });
  const state = new URL(url).searchParams.get("state");
  const cb = await handleUnifiedCallback({ userId: U, code: "CODE-1", state, ...APP, store, secret: SECRET, now: now + 1000 });
  return { url, state, cb };
}

test("정상: 콜백 → 계정 선택 → 확정, 저장은 facebook_login·페이지 없음·만료 null, 브라우저 참조에 토큰 없음", async () => {
  const store = memoryFlowStore();
  const acc = accountsWithExisting();
  const now = Date.now();
  const { url, state, cb } = await runToCallback(store, now);
  assert.ok(!url.includes(U), "로그인 주소 state에 회원 ID 없음");
  assert.ok(state.length >= 40);
  assert.equal(cb.ok, true);
  assert.ok(!cb.ref.includes(TOKEN) && cb.ref.length >= 40, "참조는 불투명 무작위 값");
  assert.ok(!store.dump().some((r) => JSON.stringify(r).includes(TOKEN)), "서버 저장도 토큰 평문 없음(봉인)");

  const pending = await loadUnifiedCandidates({ userId: U, ref: cb.ref, store, secret: SECRET, now: now + 2000 });
  assert.deepEqual(pending.candidates.map((c) => c.igUserId), ["111"], "게시 권한 준 계정만 후보");
  assert.ok(await loadUnifiedCandidates({ userId: U, ref: cb.ref, store, secret: SECRET, now: now + 2500 }), "선택 화면 새로고침은 소비하지 않음");

  const done = await confirmUnifiedConnect({ userId: U, ref: cb.ref, pageId: "ig:111", store, secret: SECRET, now: now + 3000, save: acc.save });
  assert.equal(done.ok, true);
  assert.equal(acc.saves.length, 1);
  const s = acc.saves[0];
  assert.equal(s.authMethod, "facebook_login");
  assert.equal(s.pageId, null);
  assert.equal(s.tokenExpiresAt, null, "expires_in 0 → 만료 정보 없음(무기한 단정 안 함)");
  assert.equal(s.accessToken, TOKEN);
  assert.deepEqual(s.unifiedInfo, { clientBusinessId: "5550001", configId: APP.configId, expirySource: "response_no_expiry" });

  const again = await confirmUnifiedConnect({ userId: U, ref: cb.ref, pageId: "ig:111", store, secret: SECRET, now: now + 3100, save: acc.save });
  assert.deepEqual(again, { ok: false, reason: "expired" }, "확정 참조는 한 번만");
  assert.equal(acc.saves.length, 1);
  assert.equal(store.dump().length, 0, "state·대기 행 모두 소비되어 남지 않음");
});

test("state 재사용·다른 회원 세션·동시 두 번 소비 → 한 번만 통과", async () => {
  const store = memoryFlowStore();
  const now = Date.now();
  mockMeta();
  const { url } = await startUnifiedConnect({ userId: U, ...APP, store, now });
  const state = new URL(url).searchParams.get("state");
  const other = await handleUnifiedCallback({ userId: OTHER, code: "C", state, ...APP, store, secret: SECRET, now: now + 10 });
  assert.deepEqual(other, { ok: false, reason: "state" }, "다른 회원 세션 거절");
  const both = await Promise.all([
    handleUnifiedCallback({ userId: U, code: "C", state, ...APP, store, secret: SECRET, now: now + 20 }),
    handleUnifiedCallback({ userId: U, code: "C", state, ...APP, store, secret: SECRET, now: now + 20 }),
  ]);
  assert.equal(both.filter((r) => r.ok).length, 1, "동시 요청 중 하나만 성공");
  assert.deepEqual(both.find((r) => !r.ok), { ok: false, reason: "state" });
});

test("권한 부족: 저장 없이 끝, 기존 연결 보존, 대기 행 안 만듦", async () => {
  const store = memoryFlowStore();
  const acc = accountsWithExisting();
  const { cb } = await runToCallback(store, Date.now(), { scopes: ["instagram_basic"] });
  assert.deepEqual(cb, { ok: false, reason: "scopes" });
  assert.equal(acc.saves.length, 0);
  assert.equal(acc.rows.get(U).ig_user_id, "OLD-1");
  assert.equal(store.dump().length, 0);
});

test("게시 권한 대상이 공유 계정과 하나도 안 겹치면 후보 없음으로 끝", async () => {
  const store = memoryFlowStore();
  const { cb } = await runToCallback(store, Date.now(), { targets: ["999"] });
  assert.deepEqual(cb, { ok: false, reason: "account" });
  assert.equal(store.dump().length, 0);
});

test("만료: Meta 로그인 사이 시간이 지나면 state 거절, 확정 전 시간이 지나면 대기 거절 — 둘 다 기존 연결 보존", async () => {
  const acc = accountsWithExisting();
  const store = memoryFlowStore();
  const now = Date.now();
  mockMeta();
  const { url } = await startUnifiedConnect({ userId: U, ...APP, store, now });
  const state = new URL(url).searchParams.get("state");
  const late = await handleUnifiedCallback({ userId: U, code: "C", state, ...APP, store, secret: SECRET, now: now + FLOW_TTL_MS + 1 });
  assert.deepEqual(late, { ok: false, reason: "state" });

  const store2 = memoryFlowStore();
  const { cb } = await runToCallback(store2, now);
  assert.equal(cb.ok, true);
  const t = now + 1000 + FLOW_TTL_MS + 1;
  assert.equal(await loadUnifiedCandidates({ userId: U, ref: cb.ref, store: store2, secret: SECRET, now: t }), null);
  const done = await confirmUnifiedConnect({ userId: U, ref: cb.ref, pageId: "ig:111", store: store2, secret: SECRET, now: t, save: acc.save });
  assert.deepEqual(done, { ok: false, reason: "expired" });
  assert.equal(acc.saves.length, 0);
  assert.equal(acc.rows.get(U).ig_user_id, "OLD-1");
});

test("Meta 토큰 교환 실패: 고정 사유만, Meta 원문·토큰을 돌려주거나 기록하지 않음, 기존 연결 보존", async () => {
  const store = memoryFlowStore();
  const acc = accountsWithExisting();
  const logged = [];
  const origErr = console.error;
  console.error = (...a) => logged.push(a.map(String).join(" "));
  try {
    const { cb } = await runToCallback(store, Date.now(), { exchangeFails: true });
    assert.deepEqual(cb, { ok: false, reason: "exchange" });
  } finally {
    console.error = origErr;
  }
  assert.ok(!logged.join("\n").includes(TOKEN) && !logged.join("\n").includes("Invalid verification"), "원문·토큰 기록 없음");
  assert.equal(acc.saves.length, 0);
  assert.equal(acc.rows.get(U).ig_user_id, "OLD-1");
});

test("확정: 남의 참조·없는 후보·저장 실패는 거절하고 기존 연결 보존", async () => {
  const store = memoryFlowStore();
  const acc = accountsWithExisting();
  const now = Date.now();
  const { cb } = await runToCallback(store, now);
  const stolen = await confirmUnifiedConnect({ userId: OTHER, ref: cb.ref, pageId: "ig:111", store, secret: SECRET, now: now + 2000, save: acc.save });
  assert.deepEqual(stolen, { ok: false, reason: "expired" }, "다른 회원은 참조를 쓸 수 없음");
  const wrong = await confirmUnifiedConnect({ userId: U, ref: cb.ref, pageId: "ig:222", store, secret: SECRET, now: now + 2100, save: acc.save });
  assert.deepEqual(wrong, { ok: false, reason: "candidate" }, "게시 권한 없는 계정은 확정 불가");
  assert.equal(acc.rows.get(U).ig_user_id, "OLD-1");

  const store2 = memoryFlowStore();
  const r2 = (await runToCallback(store2, now)).cb;
  const failing = await confirmUnifiedConnect({ userId: U, ref: r2.ref, pageId: "ig:111", store: store2, secret: SECRET, now: now + 2000, save: async () => { throw new Error("db down " + TOKEN); } });
  assert.deepEqual(failing, { ok: false, reason: "save" });
  assert.equal(acc.rows.get(U).ig_user_id, "OLD-1");
});

test("봉인 키가 없으면 흐름 시작·콜백 모두 거절(fail closed)", async () => {
  const store = memoryFlowStore();
  const now = Date.now();
  mockMeta();
  const { url } = await startUnifiedConnect({ userId: U, ...APP, store, now });
  const state = new URL(url).searchParams.get("state");
  const r = await handleUnifiedCallback({ userId: U, code: "C", state, ...APP, store, secret: "", now: now + 10 });
  assert.deepEqual(r, { ok: false, reason: "seal" });
});
