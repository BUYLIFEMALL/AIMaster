// AIF-TIKTOK-CODE-EXCHANGE-MOCK-LOCAL (2026-11-27, Claude-sns CC-SNS-01, Master msg_c9ca578990e2).
// Official contract: https://developers.tiktok.com/docs/en/oauth-get-a-user-access-token (page "Last updated November 5, 2026").
// Only an injected fake fetch is ever called. All keys, codes and tokens are synthetic. No route, provider or global fetch.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";

const lf = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const blob = (text) => createHash("sha1").update(`blob ${Buffer.byteLength(text)}\0`).update(text).digest("hex");
for (const [file, expected] of [
  ["../src/lib/tiktok/firstLinkTokenConnectionStore.ts", "5376ed601602"],
  ["../src/lib/tiktok/firstLinkOAuthHttp.ts", "5f1543c62c66"],
  ["../src/lib/tiktok/config.ts", "80ca566aee38"],
]) assert.equal(blob(lf(file)).slice(0, 12), expected, `Fixed dependency changed: ${file}`);

register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    if (!(context.parentURL ?? "").includes("/lib/tiktok/")) return next(specifier, context);
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier.startsWith("./") && !/\\.[a-z]+$/.test(specifier)) return next(specifier + ".ts", context);
    return next(specifier, context);
  }
`));
const { createTikTokFirstLinkCodeExchange, TIKTOK_TOKEN_URL } = await import("../src/lib/tiktok/firstLinkCodeExchange.ts");
const { TIKTOK_CALLBACK_URI, TIKTOK_SCOPES } = await import("../src/lib/tiktok/config.ts");

const NOW = 1_795_636_800_000;
const memberId = "11111111-1111-4111-8111-111111111111";
const clientKey = "synthetic-public-client-key";
const clientSecret = "synthetic-private-client-secret";
const code = "synthetic private/code+=?&";
const stateHash = "a".repeat(64);
const context = { memberId, mode: "sandbox", keyGeneration: 3, appScope: "synthetic-app-É", approvalGeneration: 1, expectedRevision: 0, stateHash };
const PRIVATE = [clientSecret, code, "synthetic-private-diagnostic", "synthetic-log-id"];
const success = {
  access_token: "act.synthetic-private-access", expires_in: 7200, refresh_token: "rft.synthetic-private-refresh",
  refresh_expires_in: 15_552_000, open_id: "synthetic-open-É", scope: "user.info.basic,video.upload", token_type: "Bearer",
};

function json(body, init = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body),
    { status: init.status ?? 200, headers: { "content-type": init.type ?? "application/json; charset=utf-8", ...init.headers } });
}

function harness(options = {}) {
  const calls = { fetch: [], pair: [] };
  const deps = {
    now: () => NOW,
    timeoutMs: options.timeoutMs ?? 200,
    async loadAppPair(scope, expectedGeneration) {
      calls.pair.push([{ ...scope }, expectedGeneration]);
      if (options.noPair) return null;
      return { keyGeneration: options.pairGeneration ?? expectedGeneration, clientKey: options.pairKey ?? clientKey, clientSecret };
    },
    fetch: async (url, init) => {
      calls.fetch.push({ url, init });
      if (options.fetch) return options.fetch(url, init);
      return json(options.body ?? success, options.init);
    },
    ...options.deps,
  };
  if (options.noFetch) delete deps.fetch;
  return { calls, exchange: createTikTokFirstLinkCodeExchange(deps) };
}

const input = (patch = {}) => ({ code, clientKey, redirectUri: TIKTOK_CALLBACK_URI, context: { ...context }, ...patch });
const unconfirmed = { kind: "unconfirmed" };
// The exact EXCHANGE_FIELDS list of the pinned store, read from its source.
const storeFields = JSON.parse(/const EXCHANGE_FIELDS = (\[[^\]]+\])/.exec(lf("../src/lib/tiktok/firstLinkTokenConnectionStore.ts"))[1].replace(/\s+/g, " "));

function noPrivate(value) {
  const text = JSON.stringify(value, (_k, v) => (v instanceof Uint8Array ? Buffer.from(v).toString("hex") : v));
  for (const secret of PRIVATE) assert.ok(!text.includes(secret), `leaked ${secret}`);
}

test("request: one server POST to the fixed HTTPS token URL with exactly the official form fields", async () => {
  const h = harness();
  await h.exchange(input());
  assert.equal(TIKTOK_TOKEN_URL, "https://open.tiktokapis.com/v2/oauth/token/");
  assert.equal(h.calls.fetch.length, 1);
  const { url, init } = h.calls.fetch[0];
  assert.equal(url, TIKTOK_TOKEN_URL);
  assert.equal(init.method, "POST");
  assert.equal(init.redirect, "error");
  assert.equal(init.cache, "no-store");
  assert.ok(init.signal instanceof AbortSignal);
  assert.deepEqual(init.headers, { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" });
  assert.equal(typeof init.body, "string");
  const form = new URLSearchParams(init.body);
  assert.deepEqual([...form.keys()].sort(), ["client_key", "client_secret", "code", "grant_type", "redirect_uri"]);
  assert.deepEqual(Object.fromEntries(form), { client_key: clientKey, client_secret: clientSecret, code, grant_type: "authorization_code", redirect_uri: TIKTOK_CALLBACK_URI });
  assert.ok(!init.body.includes("code_verifier"), "Web flow sends no PKCE verifier");
  assert.deepEqual(h.calls.pair, [[{ memberId, mode: "sandbox" }, 3]], "Secret re-read for the same member and generation only");
});

test("success maps to the store's exchange contract with correlated identity, state hash and absolute expiries", async () => {
  const result = await harness().exchange(input());
  assert.deepEqual(Object.keys(result).sort(), [...storeFields].sort());
  assert.deepEqual({ ...result, subject: null }, {
    kind: "confirmed", ...context, subject: null, accessToken: success.access_token, refreshToken: success.refresh_token,
    scopes: ["user.info.basic", "video.upload"], accessExpiresAtMs: NOW + 7_200_000, refreshExpiresAtMs: NOW + 15_552_000_000,
  });
  assert.ok(Buffer.isBuffer(result.subject) && result.subject.equals(Buffer.from(success.open_id, "utf8")));
  noPrivate(result);
  assert.ok(!JSON.stringify(result).includes(clientKey), "Client key is not part of the exchange result");
});

test("scope list is passed through as granted so the store decides scope rejection", async () => {
  const reversed = await harness({ body: { ...success, scope: "video.upload,user.info.basic" } }).exchange(input());
  assert.deepEqual(reversed.scopes, ["video.upload", "user.info.basic"]);
  const narrower = await harness({ body: { ...success, scope: "user.info.basic" } }).exchange(input());
  assert.equal(narrower.kind, "confirmed");
  assert.deepEqual(narrower.scopes, ["user.info.basic"]);
  assert.deepEqual(TIKTOK_SCOPES, ["user.info.basic", "video.upload"]);
});

test("invalid inputs make no network call", async () => {
  const bad = [
    input({ redirectUri: "https://evil.example/cb" }), input({ code: "" }), input({ code: 7 }), input({ code: "x".repeat(2049) }),
    input({ clientKey: "" }), input({ context: { ...context, stateHash: "A".repeat(64) } }), input({ context: { ...context, mode: "production" } }),
    input({ context: { ...context, memberId: "not-a-uuid" } }), input({ context: { ...context, keyGeneration: 0 } }),
    input({ context: { ...context, approvalGeneration: 0 } }), input({ context: { ...context, expectedRevision: -1 } }),
    input({ context: { ...context, appScope: "" } }), input({ context: null }), null,
  ];
  for (const value of bad) {
    const h = harness();
    assert.deepEqual(await h.exchange(value), unconfirmed, JSON.stringify(value));
    assert.equal(h.calls.fetch.length, 0);
  }
});

test("missing secret, a different generation or a rotated client key makes no network call", async () => {
  for (const options of [{ noPair: true }, { pairGeneration: 4 }, { pairKey: "rotated-synthetic-client-key" }]) {
    const h = harness(options);
    assert.deepEqual(await h.exchange(input()), unconfirmed, JSON.stringify(options));
    assert.equal(h.calls.fetch.length, 0);
  }
});

test("no injected fetch means no exchange and no global fetch fallback", async () => {
  const original = globalThis.fetch;
  let globalCalls = 0;
  globalThis.fetch = async () => { globalCalls += 1; return json(success); };
  try {
    assert.deepEqual(await harness({ noFetch: true }).exchange(input()), unconfirmed);
    assert.deepEqual(await harness({ deps: { fetch: "not-a-function" } }).exchange(input()), unconfirmed);
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(globalCalls, 0);
});

test("provider errors, redirects and abnormal responses are unconfirmed after exactly one call (no retry)", async () => {
  const cases = [
    { init: { status: 400 }, body: { error: "invalid_request", error_description: "synthetic-private-diagnostic", log_id: "synthetic-log-id" } },
    { body: { ...success, error: "invalid_grant" } },
    { init: { status: 500 }, body: success },
    { init: { status: 302, headers: { location: "https://evil.example/" } }, body: "" },
    { fetch: () => { const r = json(success); Object.defineProperty(r, "redirected", { value: true }); return r; } },
    { fetch: () => { const r = json(success); Object.defineProperty(r, "url", { value: "https://evil.example/token" }); return r; } },
    { init: { type: "text/html" }, body: "<html>synthetic-private-diagnostic</html>" },
    { body: "not json" },
    { body: JSON.stringify(success) + " ".repeat(70_000) },
    { body: [success] },
    { fetch: () => { throw new Error("synthetic-private-diagnostic"); } },
    { fetch: () => null },
  ];
  for (const options of cases) {
    const h = harness(options);
    const result = await h.exchange(input());
    assert.deepEqual(result, unconfirmed, JSON.stringify(options.init ?? options.body ?? "fetch").slice(0, 80));
    assert.equal(h.calls.fetch.length, 1);
    noPrivate(result);
  }
});

test("success fields outside the official contract or the existing expiry rules are unconfirmed", async () => {
  const bad = [
    { token_type: "bearer" }, { token_type: "MAC" }, { access_token: "" }, { access_token: 5 }, { refresh_token: "" },
    { access_token: "has space" }, { access_token: "fixture-box:x" }, { refresh_token: "token-box:x" }, { access_token: "a".repeat(4097) },
    { open_id: "" }, { open_id: "é".repeat(513) }, { open_id: 1 }, { scope: 5 }, { scope: "" },
    { expires_in: 0 }, { expires_in: -1 }, { expires_in: 1.5 }, { expires_in: "7200" }, { expires_in: 86_401 },
    { refresh_expires_in: 0 }, { refresh_expires_in: 31_536_001 }, { refresh_expires_in: 3_600 }, { drop: "open_id" }, { drop: "token_type" },
  ];
  for (const patch of bad) {
    const body = { ...success, ...patch };
    if (patch.drop) delete body[patch.drop];
    delete body.drop;
    assert.deepEqual(await harness({ body }).exchange(input()), unconfirmed, JSON.stringify(patch).slice(0, 60));
  }
  const now = await harness({ deps: { now: () => 0 } }).exchange(input());
  assert.deepEqual(now, unconfirmed, "Clock must be a positive time");
});

test("timeout aborts the single request and a late provider answer is ignored", async () => {
  let resolveLate;
  let aborted = false;
  const h = harness({
    timeoutMs: 30,
    fetch: (_url, init) => new Promise((resolve) => {
      init.signal.addEventListener("abort", () => { aborted = true; });
      resolveLate = () => resolve(json(success));
    }),
  });
  const started = Date.now();
  assert.deepEqual(await h.exchange(input()), unconfirmed);
  assert.ok(Date.now() - started < 1_000);
  assert.equal(aborted, true);
  resolveLate();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(h.calls.fetch.length, 1);
});

test("nothing is logged on any path", async () => {
  const seen = [];
  const original = { error: console.error, warn: console.warn, log: console.log, info: console.info, debug: console.debug };
  for (const level of Object.keys(original)) console[level] = (...args) => seen.push(args);
  try {
    await harness().exchange(input());
    await harness({ init: { status: 400 }, body: { error: "invalid_request", error_description: "synthetic-private-diagnostic" } }).exchange(input());
    await harness({ fetch: () => { throw new Error("synthetic-private-diagnostic"); } }).exchange(input());
  } finally {
    Object.assign(console, original);
  }
  assert.deepEqual(seen, []);
});

test("source stays server-only, fixed-target and free of fallbacks", () => {
  const source = lf("../src/lib/tiktok/firstLinkCodeExchange.ts");
  assert.ok(source.startsWith('import "server-only";'));
  for (const banned of ["globalThis", "process.env", "console.", "retry", "code_verifier", "undici", "http://"]) {
    assert.ok(!source.includes(banned), `source references ${banned}`);
  }
  assert.ok(!/[^.\w]fetch\(/.test(source), "No bare global fetch call");
  assert.equal((source.match(/https:\/\//g) ?? []).length, 1, "Exactly one fixed HTTPS target");
});
