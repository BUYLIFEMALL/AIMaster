import assert from "node:assert/strict";
import { register } from "node:module";
import test, { mock } from "node:test";

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier === "./config" && context.parentURL?.endsWith("/lib/tiktok/oauth.ts")) {
      return nextResolve("./config.ts", context);
    }
    return nextResolve(specifier, context);
  }
`));

const { resolveTikTokMode } = await import("../src/lib/tiktok/config.ts");
const { hasExactTikTokScopes, prepareTikTokOAuth, validateTikTokOAuthCallback } = await import("../src/lib/tiktok/oauth.ts");

const MEMBER = "11111111-1111-4111-8111-111111111111";
const OTHER_MEMBER = "22222222-2222-4222-8222-222222222222";
const ENV = { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: MEMBER };
const ORIGIN = "https://ai-influencer.buylife.xyz";
const CALLBACK = `${ORIGIN}/api/tiktok/callback`;
const NOW = Date.parse("2026-11-26T03:00:00Z");
const EXPIRES = NOW + 600_000;
const CLIENT_KEY = "synthetic-key&scope=video.publish";
const SCOPES = "user.info.basic,video.upload";
const INPUT = { memberId: MEMBER, keyGeneration: 3, requestOrigin: ORIGIN, clientKey: CLIENT_KEY };

test("TikTok stays off without an exact sandbox switch and an allowlisted member", () => {
  for (const mode of [undefined, "", "on", "production", "Sandbox", "sandbox "]) {
    assert.equal(resolveTikTokMode(MEMBER, { ...ENV, AIF_TIKTOK_MODE: mode }), null);
  }
  assert.equal(resolveTikTokMode(MEMBER, { AIF_TIKTOK_MODE: "sandbox" }), null);
  assert.equal(resolveTikTokMode(OTHER_MEMBER, ENV), null);
  assert.equal(resolveTikTokMode("member", { ...ENV, AIF_TIKTOK_TEST_MEMBER_IDS: "member" }), null);
  assert.equal(resolveTikTokMode(MEMBER, ENV), "sandbox");
  assert.equal(resolveTikTokMode(MEMBER, { ...ENV, AIF_TIKTOK_TEST_MEMBER_IDS: `${OTHER_MEMBER}, ${MEMBER}` }), "sandbox");
});

function start() {
  const entropy = mock.fn((size) => Buffer.alloc(size, entropy.mock.callCount() + 1));
  const prepared = prepareTikTokOAuth(INPUT, { env: ENV, now: () => NOW, entropy });
  assert.ok(prepared);
  const state = new URL(prepared.authorizeUrl).searchParams.get("state");
  return { ...prepared, entropy, state };
}

function callback({ query, url, browserNonce, context } = {}) {
  const prepared = start();
  const params = new URLSearchParams({ state: prepared.state, code: "one+two%2B", scopes: SCOPES });
  query?.(params);
  const input = {
    memberId: MEMBER,
    keyGeneration: 3,
    requestUrl: url ?? `${CALLBACK}?${params}`,
    browserNonce: browserNonce === undefined ? prepared.browserNonce : browserNonce,
    ...context,
  };
  return { input, record: prepared.record };
}

test("start uses the fixed TikTok URL and bounds the stored challenge to ten minutes", () => {
  const prepared = start();
  const url = new URL(prepared.authorizeUrl);
  assert.equal(`${url.origin}${url.pathname}`, "https://www.tiktok.com/v2/auth/authorize/");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    client_key: CLIENT_KEY, response_type: "code", scope: SCOPES, redirect_uri: CALLBACK, state: prepared.state,
  });
  assert.equal([...url.searchParams].length, 5);
  assert.deepEqual(prepared.entropy.mock.calls.map((call) => call.arguments), [[32], [32]]);
  assert.match(prepared.state, /^[\w-]{43}$/);
  assert.match(prepared.browserNonce, /^[\w-]{43}$/);
  assert.notEqual(prepared.state, prepared.browserNonce);
  assert.equal(prepared.record.expiresAt, EXPIRES);
  assert.equal(prepared.record.consumedAt, null);
  assert.match(prepared.record.stateHash, /^[0-9a-f]{64}$/);
  assert.match(prepared.record.browserNonceHash, /^[0-9a-f]{64}$/);
  assert.notEqual(prepared.record.stateHash, prepared.record.browserNonceHash);
});

test("start never serializes extra request fields, server secrets or the browser nonce into the authorization URL", () => {
  const forbidden = ["marker-secret", "marker-access-token", "marker-refresh-token", "https://untrusted.example/callback"];
  const prepared = prepareTikTokOAuth({
    ...INPUT, clientSecret: forbidden[0], accessToken: forbidden[1], refreshToken: forbidden[2],
    callbackUri: forbidden[3], host: "untrusted.example", mode: "production", scope: "video.publish",
  }, { env: { ...ENV, TIKTOK_CLIENT_SECRET: forbidden[0] }, now: () => NOW });
  assert.ok(prepared);
  const url = new URL(prepared.authorizeUrl);
  const state = url.searchParams.get("state");
  assert.equal(url.searchParams.get("redirect_uri"), CALLBACK);
  assert.equal(url.searchParams.get("scope"), SCOPES);
  assert.equal(prepared.record.mode, "sandbox");
  assert.doesNotMatch(prepared.authorizeUrl, /marker-|untrusted|client_secret|access_token|refresh_token/);
  assert.ok(!prepared.authorizeUrl.includes(prepared.browserNonce));
  const record = JSON.stringify(prepared.record);
  for (const value of [...forbidden, CLIENT_KEY, prepared.browserNonce, state]) assert.ok(!record.includes(value));
  assert.equal(typeof state, "string");
  assert.notEqual(state, new URL(prepareTikTokOAuth(INPUT, { env: ENV }).authorizeUrl).searchParams.get("state"));
});

test("start rejects disabled mode, another member, unexpected origin and malformed app key before drawing entropy", () => {
  const entropy = mock.fn(() => assert.fail("unexpected entropy"));
  for (const requestOrigin of [null, "null", "http://ai-influencer.buylife.xyz", `${ORIGIN}/`, "https://ai-influencer.buylife.xyz.evil.example", "https://www.buylife.xyz"]) {
    assert.equal(prepareTikTokOAuth({ ...INPUT, requestOrigin }, { env: ENV, entropy }), null);
  }
  for (const input of [{ ...INPUT, memberId: OTHER_MEMBER }, { ...INPUT, keyGeneration: 0 }, { ...INPUT, clientKey: "key\nvalue" }, { ...INPUT, clientKey: "" }, { ...INPUT, clientKey: null }]) {
    assert.equal(prepareTikTokOAuth(input, { env: ENV, entropy }), null);
  }
  assert.equal(prepareTikTokOAuth(INPUT, { env: { ...ENV, AIF_TIKTOK_MODE: "production" }, entropy }), null);
  assert.equal(entropy.mock.callCount(), 0);
});

test("a matched callback only yields the exact row conditions to consume before exchanging its code", async () => {
  const { input, record } = callback();
  const loadState = mock.fn(async () => record);
  const verdict = await validateTikTokOAuthCallback(input, { env: ENV, now: () => EXPIRES - 1, loadState });
  assert.deepEqual(loadState.mock.calls[0].arguments, [{ memberId: MEMBER, mode: "sandbox", stateHash: record.stateHash }]);
  assert.deepEqual(verdict, { kind: "match", expected: record, outcome: { kind: "code", code: "one+two%2B" } });
  assert.equal(record.consumedAt, null);
});

test("a callback cannot match at expiry, after use or under a different member, browser, mode, app or callback URI", async () => {
  const { input, record } = callback();
  const check = (saved, request = input, now = NOW, env = ENV) =>
    validateTikTokOAuthCallback(request, { env, now: () => now, loadState: async () => saved });
  const someoneElse = { ...ENV, AIF_TIKTOK_TEST_MEMBER_IDS: `${MEMBER},${OTHER_MEMBER}` };
  assert.deepEqual(await check(record, input, EXPIRES), { kind: "invalid" });
  assert.deepEqual(await check(record, input, EXPIRES + 1), { kind: "invalid" });
  assert.deepEqual(await check(record, { ...input, memberId: OTHER_MEMBER }, NOW, someoneElse), { kind: "invalid" });
  assert.deepEqual(await check(record, { ...input, keyGeneration: 4 }), { kind: "invalid" });
  assert.deepEqual(await check(record, { ...input, browserNonce: Buffer.alloc(32, 9).toString("base64url") }), { kind: "invalid" });
  assert.deepEqual(await check(record, input, NOW, { ...ENV, AIF_TIKTOK_MODE: "production" }), { kind: "invalid" });
  for (const saved of [null, { ...record, consumedAt: NOW }, { ...record, mode: "production" }, { ...record, expiresAt: NaN }, { ...record, callbackUri: `${CALLBACK}/extra` }, { ...record, stateHash: "a".repeat(64) }, { ...record, browserNonceHash: "malformed" }, { ...record, browserNonceHash: [record.browserNonceHash] }]) {
    assert.deepEqual(await check(saved), { kind: "invalid" });
  }
});

test("a wrong URL, missing cookie or ambiguous callback parameters never look up state", async () => {
  const { input } = callback();
  const loadState = mock.fn(async () => assert.fail("callback incorrectly reached state lookup"));
  const check = (request) => validateTikTokOAuthCallback(request, { env: ENV, now: () => NOW, loadState });
  for (const bad of [
    input.requestUrl.replace(ORIGIN, "https://evil.example"), input.requestUrl.replace(ORIGIN, `https://evil@${ORIGIN.slice(8)}`),
    input.requestUrl.replace(ORIGIN, "https://ai-influencer.buylife.xyz:443"), input.requestUrl.replace("/callback?", "/../tiktok/callback?"),
    input.requestUrl.replace("/callback?", "/callback/?"), `${input.requestUrl}#out`, `${input.requestUrl}&state=duplicate`,
    `${input.requestUrl}&code=duplicate`, `${input.requestUrl}&error=access_denied`, `${input.requestUrl}&scopes=video.upload`,
  ]) {
    assert.deepEqual(await check({ ...input, requestUrl: bad }), { kind: "invalid" }, bad);
  }
  assert.deepEqual(await check({ ...input, browserNonce: null }), { kind: "invalid" });
  assert.equal(loadState.mock.callCount(), 0);
});

test("denial or an invalid scope set yields a consume-only result without a code or provider error", async () => {
  for (const value of ["video.upload", `${SCOPES},video.publish`, "video.upload,video.upload", "", null]) {
    assert.equal(hasExactTikTokScopes(value), false);
    if (value === null) continue;
    const { input, record } = callback({ query: (params) => params.set("scopes", value) });
    const verdict = await validateTikTokOAuthCallback(input, { env: ENV, now: () => NOW, loadState: async () => record });
    assert.deepEqual(verdict, { kind: "match", expected: record, outcome: { kind: "scope_rejected" } });
  }
  assert.equal(hasExactTikTokScopes("video.upload,user.info.basic"), true);
  const denied = callback({ query: (params) => {
    params.delete("code");
    params.delete("scopes");
    params.set("error", "access_denied");
    params.set("error_description", "raw private error");
  } });
  const verdict = await validateTikTokOAuthCallback(denied.input, { env: ENV, now: () => NOW, loadState: async () => denied.record });
  assert.deepEqual(verdict, { kind: "match", expected: denied.record, outcome: { kind: "denied" } });
});

test("a callback without scopes can be matched, but the token must still report the exact grants", async () => {
  const { input, record } = callback({ query: (params) => params.delete("scopes") });
  const verdict = await validateTikTokOAuthCallback(input, { env: ENV, now: () => NOW, loadState: async () => record });
  assert.equal(verdict.outcome.kind, "code");
  assert.equal(hasExactTikTokScopes(undefined), false);
  assert.equal(hasExactTikTokScopes(SCOPES), true);
});
