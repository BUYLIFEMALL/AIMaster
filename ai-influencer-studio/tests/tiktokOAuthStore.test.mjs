import assert from "node:assert/strict";
import { register } from "node:module";
import test, { mock } from "node:test";

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    const parent = context.parentURL ?? "";
    if (specifier === "./config" && (parent.endsWith("/lib/tiktok/oauth.ts") || parent.endsWith("/lib/tiktok/store.ts"))) {
      return nextResolve("./config.ts", context);
    }
    return nextResolve(specifier, context);
  }
`));

const { createTikTokOAuthStore } = await import("../src/lib/tiktok/store.ts");
const { prepareTikTokOAuth, validateTikTokOAuthCallback } = await import("../src/lib/tiktok/oauth.ts");

const memberId = "11111111-1111-4111-8111-111111111111";
const otherMember = "22222222-2222-4222-8222-222222222222";
const scope = { memberId, mode: "sandbox" };
const callbackUri = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const now = Date.parse("2026-11-26T03:00:00Z");
const expiresAt = now + 600_000;
const stateHash = "a".repeat(64);
const browserNonceHash = "b".repeat(64);
const lookup = { ...scope, stateHash };
const record = { ...lookup, keyGeneration: 3, callbackUri, browserNonceHash, expiresAt, consumedAt: null };
const lookupArgs = { p_user_id: memberId, p_environment: "sandbox", p_state_hash: stateHash };
const writeArgs = { ...lookupArgs, p_app_generation: 3, p_browser_nonce_hash: browserNonceHash, p_callback_uri: callbackUri };
const row = { app_generation: 3, callback_uri: callbackUri, browser_nonce_hash: browserNonceHash, expires_at_ms: expiresAt };
const success = (data) => ({ error: null, data });

function mockStore(response) {
  const rpc = mock.fn(async () => response);
  return { store: createTikTokOAuthStore(scope, rpc), rpc };
}

test("loadState maps only the four SQL fields and reuses the server-established lookup identity", async () => {
  for (const data of [row, { ...row, app_generation: "3", expires_at_ms: String(expiresAt) }]) {
    const { store, rpc } = mockStore({ ...success([data]), status: 200 });
    assert.deepEqual(await store.loadState(lookup), record);
    assert.deepEqual(rpc.mock.calls.map(({ arguments: args }) => args), [["aif_tiktok_get_pending_oauth_state", lookupArgs]]);
  }
  const maximum = { ...row, app_generation: String(Number.MAX_SAFE_INTEGER) };
  assert.equal((await mockStore(success([maximum])).store.loadState(lookup)).keyGeneration, Number.MAX_SAFE_INTEGER);
});

test("loadState rejects zero or multiple rows, an ambiguous envelope and RPC errors without a retry", async () => {
  const privateMarker = "synthetic-internal-provider-error";
  for (const response of [null, success(null), success([]), success(row), success([null]), success([row, row]),
    [row], { data: [row] }, { data: [row], error: { message: privateMarker } }, { ...success([row]), status: 500 }]) {
    const { store, rpc } = mockStore(response);
    assert.equal(await store.loadState(lookup), null);
    assert.equal(rpc.mock.callCount(), 1);
  }
  const rpc = mock.fn(async () => { throw new Error(privateMarker); });
  assert.equal(await createTikTokOAuthStore(scope, rpc).loadState(lookup), null);
  assert.equal(rpc.mock.callCount(), 1);
});

test("loadState rejects unsafe integers, wrong callbacks, malformed digests or additional fields", async () => {
  const unsafe = [0, -1, 1.5, true, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, "9007199254740992", "03", "3e0", " 3", null];
  for (const value of unsafe) {
    for (const key of ["app_generation", "expires_at_ms"]) {
      assert.equal(await mockStore(success([{ ...row, [key]: value }])).store.loadState(lookup), null);
    }
  }
  for (const data of [{ ...row, callback_uri: `${callbackUri}/` }, { ...row, callback_uri: "https://example.test/api/tiktok/callback" },
    { ...row, browser_nonce_hash: browserNonceHash.toUpperCase() }, { ...row, browser_nonce_hash: browserNonceHash.slice(1) },
    { ...row, browser_nonce_hash: null }, { ...row, user_id: otherMember }, { ...row, access_token: "synthetic-hidden" },
    { callback_uri: callbackUri, browser_nonce_hash: browserNonceHash, expires_at_ms: expiresAt }, Object.create(row)]) {
    assert.equal(await mockStore(success([data])).store.loadState(lookup), null);
  }
});

test("the bound member and sandbox prevent mismatched or malformed input from reaching RPC", async () => {
  const mutableScope = { ...scope };
  const rpc = mock.fn(async () => success([row]));
  const store = createTikTokOAuthStore(mutableScope, rpc);
  mutableScope.memberId = otherMember;
  for (const invalid of [{ ...lookup, memberId: otherMember }, { ...lookup, mode: "production" }, { ...lookup, stateHash: "bad" }]) {
    assert.equal(await store.loadState(invalid), null);
    const state = { ...record, ...invalid };
    assert.deepEqual(await store.issueState(state), { ok: false, reason: "invalid" });
    assert.deepEqual(await store.consumeState(state), { ok: false, reason: "invalid" });
  }
  assert.equal(await createTikTokOAuthStore({ ...scope, memberId: "malformed" }, rpc).loadState(lookup), null);
  assert.equal(rpc.mock.callCount(), 0);
  assert.deepEqual(await store.loadState(lookup), record);
});

test("issue and consume use their exact fixed RPC arguments and never serialize extra secrets", async () => {
  const { store, rpc } = mockStore(success(true));
  const state = { ...record, clientSecret: "synthetic-credential", token: "synthetic-token", code: "synthetic-code" };
  assert.deepEqual(await store.issueState(state), { ok: true });
  assert.deepEqual(await store.consumeState(state), { ok: true });
  assert.deepEqual(rpc.mock.calls.map(({ arguments: args }) => args), [
    ["aif_tiktok_issue_oauth_state", { ...writeArgs, p_expires_at_ms: expiresAt }],
    ["aif_tiktok_consume_oauth_state", { ...writeArgs, p_expected_expiry_ms: expiresAt }],
  ]);
});

test("writes keep confirmed false, unconfirmed responses and thrown errors distinct with no retry", async () => {
  const privateMarker = "synthetic-provider-detail";
  const scenarios = [
    [success(false), "rejected"], [success("true"), "unconfirmed"], [success([true]), "unconfirmed"],
    [success(null), "unconfirmed"], [null, "unconfirmed"], [{ data: true }, "unconfirmed"],
    [{ ...success(true), status: 500 }, "unconfirmed"], [{ ...success(true), status: "200" }, "unconfirmed"],
    [{ data: true, error: { message: privateMarker } }, "unconfirmed"],
    [{ data: false, error: { message: privateMarker } }, "unconfirmed"],
  ];
  for (const method of ["issueState", "consumeState"]) {
    for (const [response, reason] of scenarios) {
      const { store, rpc } = mockStore(response);
      assert.deepEqual(await store[method](record), { ok: false, reason });
      assert.equal(rpc.mock.callCount(), 1);
    }
    const rpc = mock.fn(async () => { throw new Error(privateMarker); });
    assert.deepEqual(await createTikTokOAuthStore(scope, rpc)[method](record), { ok: false, reason: "exception" });
    assert.equal(rpc.mock.callCount(), 1);
  }
});

test("invalid write conditions never reach the database adapter", async () => {
  const rpc = mock.fn(() => assert.fail("invalid state reached RPC"));
  const store = createTikTokOAuthStore(scope, rpc);
  for (const change of [{ keyGeneration: 0 }, { keyGeneration: "3" }, { expiresAt: Number.MAX_SAFE_INTEGER + 1 },
    { expiresAt: null }, { consumedAt: now }, { callbackUri: `${callbackUri}?altered=1` }, { browserNonceHash: "malformed" }]) {
    const state = { ...record, ...change };
    assert.deepEqual(await store.issueState(state), { ok: false, reason: "invalid" });
    assert.deepEqual(await store.consumeState(state), { ok: false, reason: "invalid" });
  }
  assert.equal(rpc.mock.callCount(), 0);
});

test("the OAuth validator can use loadState without authorizing or triggering a consume on lookup", async () => {
  const env = { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: memberId };
  const prepared = prepareTikTokOAuth({ memberId, keyGeneration: 3,
    requestOrigin: "https://ai-influencer.buylife.xyz", clientKey: "synthetic-app-id" }, { env, now: () => now });
  assert.ok(prepared);
  const state = new URL(prepared.authorizeUrl).searchParams.get("state");
  const rpc = mock.fn(async (name) => {
    assert.equal(name, "aif_tiktok_get_pending_oauth_state");
    return success([{ ...row, browser_nonce_hash: prepared.record.browserNonceHash }]);
  });
  const store = createTikTokOAuthStore(scope, rpc);
  const input = { memberId, keyGeneration: 3, browserNonce: prepared.browserNonce, requestUrl: `${callbackUri}?state=${state}&code=synthetic-code` };
  const deps = { env, now: () => now, loadState: store.loadState };
  const matched = await validateTikTokOAuthCallback(input, deps);
  assert.equal(matched.kind, "match");
  assert.deepEqual(matched.expected, prepared.record);
  assert.deepEqual(await validateTikTokOAuthCallback({ ...input, keyGeneration: 4 }, deps), { kind: "invalid" });
  assert.equal(rpc.mock.callCount(), 2);
});
