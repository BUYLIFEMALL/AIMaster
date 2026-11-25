import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { register } from "node:module";
import test from "node:test";

register("data:text/javascript," + encodeURIComponent(
  'export function resolve(s, c, next) { if (s === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true }; if ((c.parentURL ?? "").includes("/lib/tiktok/") && ["./config","./flow","./oauth","./connectionStore"].includes(s)) return next(s + ".ts", c); return next(s, c); }',
));
const { createTikTokOAuthHttp } = await import("../src/lib/tiktok/http.ts");
const { TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, TIKTOK_AUTHORIZE_URL } = await import("../src/lib/tiktok/config.ts");

const startUri = TIKTOK_SANDBOX_ORIGIN + "/api/tiktok/start";
const home = TIKTOK_SANDBOX_ORIGIN + "/";
const memberId = "11111111-1111-4111-8111-111111111111";
const otherMember = "22222222-2222-4222-8222-222222222222";
const app = { keyGeneration: 2, clientKey: "synthetic-http-app", clientSecret: "synthetic-http-secret" };
const scope = "user.info.basic,video.upload";
const code = "synthetic-http-code";
const providerError = "synthetic-private-provider-detail";
const confirmed = { ok: true };
const rejected = { ok: false, reason: "rejected" };
const unconfirmed = { ok: false, reason: "unconfirmed" };
const rpc = (data, status = 200) => ({ data, status, error: null });
const digest = (value) => createHash("sha256").update(value).digest("hex");

function sealed(input) {
  const { memberId, mode, keyGeneration, accountId, expectedRevision } = input;
  return { kind: "confirmed", memberId, mode, keyGeneration, accountId, expectedRevision,
    accessBox: "fixture-box:v1:http-access", refreshBox: "fixture-box:v1:http-refresh", scopes: scope.split(","),
    accessExpiresAtMs: 1_795_637_400_000, refreshExpiresAtMs: 1_795_638_000_000 };
}

function fixture() {
  const env = { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: memberId + "," + otherMember };
  const control = {
    env, at: 1_795_636_800_000, access: { allowed: true, memberId }, app: { ...app },
    rows: new Map(), proofs: new Map(), calls: [], exchanges: [], saves: [],
    target: { accountId: "fixture-account-http", expectedRevision: 0 },
  };
  function consume(expected) {
    control.beforeConsume?.();
    const row = control.rows.get(expected.stateHash);
    if (!row || row.memberId !== expected.memberId || row.mode !== expected.mode || row.consumedAt !== null ||
        row.expiresAt <= control.at || row.keyGeneration !== control.app?.keyGeneration || row.keyGeneration !== expected.keyGeneration ||
        row.browserNonceHash !== expected.browserNonceHash || row.expiresAt !== expected.expiresAt ||
        row.callbackUri !== expected.callbackUri) return false;
    row.consumedAt = control.at;
    return true;
  }
  const transport = { kind: "postgrest", call: async (name, args) => {
    control.calls.push(name);
    if (args.p_account_id !== control.target?.accountId || args.p_expected_revision !== control.target.expectedRevision ||
        control.app?.keyGeneration !== args.p_app_generation) return rpc(false);
    if (name === "consume_with_receipt") {
      if (!consume({ memberId: args.p_user_id, mode: args.p_environment, keyGeneration: args.p_app_generation,
        stateHash: args.p_state_hash, browserNonceHash: args.p_browser_nonce_hash, callbackUri: args.p_callback_uri,
        expiresAt: args.p_expected_expiry_ms })) return rpc(false);
      control.proofs.set(args.p_state_hash, args.p_receipt_hash);
      return control.receiptAck ? control.receiptAck() : rpc(true);
    }
    if (control.proofs.get(args.p_state_hash) !== digest(args.p_receipt)) return rpc(false);
    control.proofs.delete(args.p_state_hash);
    control.saves.push(args);
    return control.saveAck ? control.saveAck() : rpc(true);
  } };
  let entropy = 0;
  const http = createTikTokOAuthHttp({
    env, now: () => control.at, entropy: (size) => Buffer.alloc(size, ++entropy),
    checkAccess: async () => { control.calls.push("access"); return control.access; },
    storesForMember: (owner) => ({
      credentials: { loadAppPair: async (expected) => {
        control.calls.push("app");
        const active = control.app;
        return active && (expected === undefined || active.keyGeneration === expected) ? { ...active } : null;
      } },
      state: {
        issueState: async (row) => {
          control.calls.push("issue");
          assert.ok(owner.memberId === row.memberId && owner.mode === row.mode);
          for (const [hash, old] of control.rows) {
            if (old.memberId === owner.memberId && old.consumedAt === null) control.rows.delete(hash);
          }
          control.rows.set(row.stateHash, { ...row });
          return control.issueAck ? control.issueAck() : confirmed;
        },
        loadState: async (args) => {
          control.calls.push("load");
          assert.ok(owner.memberId === args.memberId && owner.mode === args.mode);
          const row = control.rows.get(args.stateHash);
          const snapshot = row?.memberId === owner.memberId ? { ...row } : null;
          if (control.afterLoad) await control.afterLoad();
          return snapshot;
        },
        consumeState: async (expected) => {
          control.calls.push("consume");
          if (!consume(expected)) return rejected;
          return control.ordinaryAck ? control.ordinaryAck() : confirmed;
        },
      },
    }),
    loadConnectionContext: async (binding) => {
      control.calls.push("context");
      return control.target ? { ...binding, ...control.target, transport } : null;
    },
    exchangeCode: async (value) => {
      control.calls.push("exchange");
      control.exchanges.push(value);
      return control.exchangeResult ? control.exchangeResult(value) : sealed(value);
    },
  });
  return { http, control };
}

function requestStart({ method = "POST", origin = TIKTOK_SANDBOX_ORIGIN, url = startUri, headers = {} } = {}) {
  return new Request(url, { method, headers: origin === null ? headers : { ...headers, Origin: origin } });
}

function requestCallback(url, cookie, { method = "GET", headers = {} } = {}) {
  return new Request(url, { method, headers: cookie === undefined ? headers : { ...headers, Cookie: cookie } });
}

function callbackUrl(start, values = { code, scopes: scope }) {
  const state = start.searchParams.get("state");
  return TIKTOK_CALLBACK_URI + "?" + new URLSearchParams({ state, ...values }).toString();
}

async function safeResponse(response, status) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
  assert.ok((await response.text()) === "", "HTTP body must exclude connection data");
}

function cookiesOf(response) {
  return response.headers.getSetCookie();
}

function assertCookie(response, maxAge, expectedName) {
  const all = cookiesOf(response);
  assert.equal(all.length, 1);
  const [pair, ...flags] = all[0].split("; ");
  const equals = pair.indexOf("=");
  assert.ok(equals > 0, "Cookie header is malformed");
  const name = pair.slice(0, equals);
  const value = pair.slice(equals + 1);
  assert.ok(name === expectedName && /^__Host-aif-tiktok-[a-f0-9]{64}$/.test(name));
  assert.ok(!flags.some((flag) => /^Domain=/i.test(flag)));
  const expected = ["Path=/", "Secure", "HttpOnly", "SameSite=Lax", "Max-Age=" + maxAge];
  if (maxAge === 0) expected.push("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  assert.deepEqual(flags, expected);
  assert.ok(maxAge === 0 ? value === "" : /^[A-Za-z0-9_-]{43}$/.test(value));
  return { name, value };
}

async function started(setup, afterSeconds = 600) {
  const response = await setup.http.start(requestStart());
  await safeResponse(response, 303);
  const url = new URL(response.headers.get("Location"));
  const cookie = assertCookie(response, afterSeconds, "__Host-aif-tiktok-" + digest(url.searchParams.get("state")));
  return { url, cookie };
}

async function safeCallback(response, expireName) {
  await safeResponse(response, 303);
  assert.ok(response.headers.get("Location") === home, "Callback must return to the fixed home URI");
  if (expireName) assertCookie(response, 0, expireName);
  else assert.equal(cookiesOf(response).length, 0);
}

const pair = ({ name, value }) => name + "=" + value;

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

test("unsupported methods terminate before access, state reads, consumption or exchange", async () => {
  const setup = fixture();
  const { http, control } = setup;
  const { url, cookie } = await started(setup);
  control.calls.length = 0;
  for (const method of ["HEAD", "OPTIONS", "POST", "DELETE"]) {
    const response = await http.callback(requestCallback(callbackUrl(url), pair(cookie), { method }));
    await safeResponse(response, 405);
    assert.equal(response.headers.get("Allow"), "GET");
    assert.equal(cookiesOf(response).length, 0);
    assert.ok(response.headers.get("Location") === null);
  }
  for (const method of ["HEAD", "OPTIONS", "GET", "DELETE"]) {
    const response = await http.start(requestStart({ method }));
    await safeResponse(response, 405);
    assert.equal(response.headers.get("Allow"), "POST");
    assert.equal(cookiesOf(response).length, 0);
  }
  assert.deepEqual(control.calls, []);
  await safeCallback(await http.callback(requestCallback(callbackUrl(url), pair(cookie))), cookie.name);
  assert.equal(control.exchanges.length, 1);
  assert.equal(control.saves.length, 1);
});

test("start requires the fixed endpoint, exact Origin, a verified entitlement and sandbox membership", async () => {
  const { http, control } = fixture();
  for (const url of ["https://wrong.test/api/tiktok/start", startUri + "/", startUri + "?returnTo=other"]) {
    const response = await http.start(requestStart({ url }));
    await safeResponse(response, 404);
    assert.equal(cookiesOf(response).length, 0);
  }
  for (const origin of [null, TIKTOK_SANDBOX_ORIGIN + "/", "https://wrong.test", TIKTOK_SANDBOX_ORIGIN + ", https://wrong.test"]) {
    const response = await http.start(requestStart({ origin, headers: { "X-Forwarded-Host": "ai-influencer.buyLife.xyz" } }));
    await safeResponse(response, 403);
    assert.equal(cookiesOf(response).length, 0);
  }
  assert.deepEqual(control.calls, []);
  for (const access of [null, { allowed: false }, { allowed: true, memberId: "bad" }]) {
    control.access = access;
    const response = await http.start(requestStart());
    await safeResponse(response, 403);
    assert.equal(cookiesOf(response).length, 0);
    assert.ok(response.headers.get("Location") === null);
  }
  control.access = { allowed: true, memberId };
  control.env.AIF_TIKTOK_MODE = "off";
  await safeResponse(await http.start(requestStart()), 403);
  control.env.AIF_TIKTOK_MODE = "sandbox";
  control.env.AIF_TIKTOK_TEST_MEMBER_IDS = otherMember;
  const unlisted = await http.start(requestStart());
  await safeResponse(unlisted, 403);
  assert.equal(cookiesOf(unlisted).length, 0);
  assert.deepEqual(control.calls, Array(5).fill("access"));
});

test("confirmed issue produces just the fixed 303 and one host-only cookie for the remaining TTL", { timeout: 2000 }, async () => {
  const { http, control } = fixture();
  const issue = deferred();
  const issued = deferred();
  control.issueAck = () => { issued.resolve(); return issue.promise; };
  const responsePromise = http.start(requestStart({
    headers: { Host: "wrong.test", "X-Forwarded-Host": "wrong.test", Cookie: "session=synthetic-session" },
  }));
  let settled = false;
  responsePromise.then(() => { settled = true; });
  await issued.promise;
  assert.equal(settled, false);
  assert.deepEqual(control.calls, ["access", "app", "issue"]);

  control.at += 4_000;
  issue.resolve(confirmed);
  const response = await responsePromise;
  await safeResponse(response, 303);
  const location = new URL(response.headers.get("Location"));
  assert.ok(location.origin + location.pathname === TIKTOK_AUTHORIZE_URL);
  assert.deepEqual([...location.searchParams.keys()].sort(), ["client_key", "redirect_uri", "response_type", "scope", "state"]);
  assert.ok(location.searchParams.get("client_key") === app.clientKey && location.searchParams.get("redirect_uri") === TIKTOK_CALLBACK_URI);
  assert.ok(location.searchParams.get("scope") === scope && location.searchParams.get("response_type") === "code");
  const hash = digest(location.searchParams.get("state"));
  const nonce = assertCookie(response, 596, "__Host-aif-tiktok-" + hash);
  assert.ok(digest(nonce.value) === control.rows.get(hash).browserNonceHash);
  assert.ok(!location.href.includes(app.clientSecret) && !location.href.includes(nonce.value) && !location.href.includes("wrong.test"));
  assert.deepEqual(control.calls, ["access", "app", "issue", "app"]);
});

test("start response loss or rotation withholds both redirect and cookie without recovering a recorded result", async () => {
  for (const mode of ["unconfirmed", "contradictory", "exception", "rotate"]) {
    const { http, control } = fixture();
    control.issueAck = () => {
      if (mode === "unconfirmed") return unconfirmed;
      if (mode === "contradictory") return { ok: true, reason: "unconfirmed" };
      if (mode === "exception") throw new Error(providerError);
      control.app.keyGeneration += 1;
      return confirmed;
    };
    const response = await http.start(requestStart());
    await safeResponse(response, 403);
    assert.equal(cookiesOf(response).length, 0);
    assert.ok(response.headers.get("Location") === null);
    assert.equal(control.rows.size, 1);
    assert.deepEqual(control.calls, mode === "rotate" ? ["access", "app", "issue", "app"] : ["access", "app", "issue"]);
  }
});

test("the fixed cross-site callback accepts a missing Origin and expires just the consumed tab cookie", async () => {
  const setup = fixture();
  const { http, control } = setup;
  const older = await started(setup);
  const newer = await started(setup);
  const jar = new Map([[older.cookie.name, older.cookie.value], [newer.cookie.name, newer.cookie.value],
    ["session", "synthetic-session"]]);
  assert.ok(older.cookie.name !== newer.cookie.name && older.cookie.value !== newer.cookie.value);
  const cookieHeader = () => [...jar].map(([key, value]) => key + "=" + value).join("; ");

  const replaced = await http.callback(requestCallback(callbackUrl(older.url), cookieHeader(), {
    headers: { "Sec-Fetch-Site": "cross-site" },
  }));
  await safeCallback(replaced);
  const accepted = await http.callback(requestCallback(callbackUrl(newer.url, {
    code, scopes: scope, returnTo: "https://wrong.test/escape", client_key: "untrusted",
  }), cookieHeader(), { headers: { "Sec-Fetch-Site": "cross-site", "X-Forwarded-Host": "wrong.test" } }));
  await safeCallback(accepted, newer.cookie.name);
  const deletion = cookiesOf(accepted)[0].split("=")[0];
  jar.delete(deletion);
  assert.ok(jar.get(older.cookie.name) === older.cookie.value && jar.get("session") === "synthetic-session" && !jar.has(newer.cookie.name));
  assert.equal(control.exchanges.length, 1);
  const exchange = control.exchanges[0];
  assert.ok(exchange.code === code && exchange.clientSecret === app.clientSecret && exchange.clientKey === app.clientKey);
  assert.equal(exchange.redirectUri, TIKTOK_CALLBACK_URI);
});

test("a callback never consumes on an incorrect URL, session, stale state or missing nonce", async () => {
  const setup = fixture();
  const { http, control } = setup;
  const { url, cookie } = await started(setup);
  const target = callbackUrl(url);
  control.calls.length = 0;
  for (const invalid of [
    target.replace(TIKTOK_CALLBACK_URI, "http://ai-influencer.buylife.xyz/api/tiktok/callback"),
    target.replace(TIKTOK_CALLBACK_URI, "https://wrong.test/api/tiktok/callback"),
    target.replace(TIKTOK_CALLBACK_URI, TIKTOK_CALLBACK_URI + "/"), target + "&state=duplicate",
  ]) await safeCallback(await http.callback(requestCallback(invalid, pair(cookie), { headers: {
    Host: "ai-influencer.buylife.xyz", "X-Forwarded-Host": "ai-influencer.buylife.xyz",
  } })));
  assert.deepEqual(control.calls, []);
  for (const access of [null, { allowed: false }, { allowed: true, memberId: otherMember }]) {
    control.access = access;
    await safeCallback(await http.callback(requestCallback(target, pair(cookie))));
  }
  control.access = { allowed: true, memberId };
  await safeCallback(await http.callback(requestCallback(target)));
  control.at += 600_000;
  await safeCallback(await http.callback(requestCallback(target, pair(cookie))));
  assert.ok(!control.calls.includes("consume"));
  assert.equal(control.exchanges.length, 0);
});

test("raw duplicate or malformed nonce entries are rejected without deleting or collapsing cookies", async () => {
  const setup = fixture();
  const { http, control } = setup;
  const first = await started(setup);
  const { url, cookie } = await started(setup);
  control.calls.length = 0;
  const name = cookie.name;
  const valid = pair(cookie);
  const wrong = name + "=" + first.cookie.value;
  for (const header of [
    valid + "; " + valid, wrong + "; " + valid, valid + "; " + wrong, valid + "; " + name,
    valid + "; " + name + " =broken", valid + ", " + wrong, wrong, name + '="' + cookie.value + '"',
    name + "=%41" + cookie.value.slice(1), "session=synthetic-session",
  ]) await safeCallback(await http.callback(requestCallback(callbackUrl(url), header)));
  assert.ok(!control.calls.includes("consume"));
  assert.equal(control.exchanges.length, 0);
  await safeCallback(await http.callback(requestCallback(callbackUrl(url), "session=synthetic-session; " + valid)), name);
});

test("confirmed denied or under-scoped callbacks expire only their own cookie and make no exchange", async () => {
  for (const query of [{ error: "access_denied", error_description: providerError }, { code, scopes: "video.upload" }]) {
    const setup = fixture();
    const { http, control } = setup;
    const { url, cookie } = await started(setup);
    await safeCallback(await http.callback(requestCallback(callbackUrl(url, query), pair(cookie))), cookie.name);
    assert.equal(control.exchanges.length, 0);
    assert.equal(control.calls.filter((value) => value === "consume").length, 1);
    assert.ok(!control.calls.includes("consume_with_receipt") && control.saves.length === 0);
  }
});

test("an unconfirmed ordinary consume of a denial keeps its cookie and issues no receipt", async () => {
  const setup = fixture();
  const { http, control } = setup;
  const { url, cookie } = await started(setup);
  control.ordinaryAck = () => unconfirmed;
  await safeCallback(await http.callback(requestCallback(callbackUrl(url, { error: "access_denied" }), pair(cookie))));
  assert.equal(control.calls.filter((name) => name === "consume").length, 1);
  assert.ok(!control.calls.includes("consume_with_receipt") && control.exchanges.length === 0 && control.saves.length === 0);
});

test("a missing or lost consume acknowledgement never produces cookie expiry or an exchange", async () => {
  for (const result of [rpc(false), rpc(true, 202), rpc(null, 204), undefined, { ok: true }, new Error(providerError)]) {
    const setup = fixture();
    const { http, control } = setup;
    const { url, cookie } = await started(setup);
    control.receiptAck = () => {
      if (result instanceof Error) throw result;
      return result;
    };
    const callback = () => http.callback(requestCallback(callbackUrl(url), pair(cookie)));
    await safeCallback(await callback());
    await safeCallback(await callback());
    assert.equal(control.calls.filter((value) => value === "consume_with_receipt").length, 1);
    assert.ok(!control.calls.includes("consume") && control.saves.length === 0);
    assert.equal(control.exchanges.length, 0);
  }
});

test("a concurrent replay preserves cookie scope and only the confirmed consumer can expire or exchange", { timeout: 2000 }, async () => {
  const setup = fixture();
  const { http, control } = setup;
  const { url, cookie } = await started(setup);
  const wait = deferred();
  const consumed = deferred();
  control.receiptAck = () => { consumed.resolve(); return wait.promise; };
  const callback = () => http.callback(requestCallback(callbackUrl(url), pair(cookie)));
  const first = callback();
  await consumed.promise;
  await safeCallback(await callback());
  assert.equal(control.exchanges.length, 0);
  wait.resolve(rpc(true));
  await safeCallback(await first, cookie.name);
  assert.equal(control.exchanges.length, 1);
  assert.equal(control.saves.length, 1);
});

test("ordinary and receipt callbacks racing on one pending state can expire only the winning request's cookie", { timeout: 2000 }, async () => {
  for (const codeWins of [true, false]) {
    const setup = fixture();
    const { http, control } = setup;
    const older = await started(setup);
    const { url, cookie } = await started(setup);
    const header = [pair(older.cookie), pair(cookie), "session=synthetic-session"].join("; ");
    const firstRead = deferred();
    const secondRead = deferred();
    const winnerCheck = deferred();
    const loserCheck = deferred();
    const claimed = deferred();
    const acknowledgement = deferred();
    let reads = 0;
    control.afterLoad = () => {
      reads += 1;
      if (reads === 1) { firstRead.resolve(); return winnerCheck.promise; }
      secondRead.resolve();
      return loserCheck.promise;
    };
    const afterConsume = () => { claimed.resolve(); return acknowledgement.promise; };
    if (codeWins) control.receiptAck = afterConsume;
    else control.ordinaryAck = afterConsume;
    const submit = (codeBranch) => http.callback(requestCallback(
      codeBranch ? callbackUrl(url) : callbackUrl(url, { error: "access_denied" }), header,
    ));
    const winner = submit(codeWins);
    await firstRead.promise;
    const loser = submit(!codeWins);
    await secondRead.promise;
    winnerCheck.resolve();
    await claimed.promise;
    loserCheck.resolve();
    await safeCallback(await loser);
    assert.equal(control.exchanges.length, 0);
    acknowledgement.resolve(codeWins ? rpc(true) : confirmed);
    await safeCallback(await winner, cookie.name);
    assert.equal(control.calls.filter((name) => name === "consume").length, 1);
    assert.equal(control.calls.filter((name) => name === "consume_with_receipt").length, 1);
    assert.equal(control.exchanges.length, codeWins ? 1 : 0);
    assert.equal(control.saves.length, codeWins ? 1 : 0);
  }
});

test("uncertain save keeps the fixed response and expires only the already confirmed receipt's tab", async () => {
  for (const disposition of [undefined, rpc(true, 202), rpc(null, 204)]) {
    const setup = fixture();
    const { http, control } = setup;
    const older = await started(setup);
    const { url, cookie } = await started(setup);
    control.saveAck = () => disposition;
    const submit = () => http.callback(requestCallback(callbackUrl(url), [pair(older.cookie), pair(cookie), "session=synthetic-session"].join("; ")));
    const response = await submit();
    await safeCallback(response, cookie.name);
    const [attempt] = control.saves;
    const header = JSON.stringify([...response.headers]);
    assert.ok(![attempt.p_receipt, attempt.p_access_box, attempt.p_refresh_box, older.cookie.name].some((value) => header.includes(value)));
    await safeCallback(await submit());
    assert.equal(control.exchanges.length, 1);
    assert.equal(control.saves.length, 1);
    assert.ok(!control.calls.includes("consume"));
  }
});

test("rotation before an unconfirmed consume keeps the cookie, rotation after consume expires only that cookie", async () => {
  for (const rotateAt of ["before-consume", "before-exchange", "during-exchange"]) {
    const setup = fixture();
    const { http, control } = setup;
    const { url, cookie } = await started(setup);
    if (rotateAt === "before-consume") control.beforeConsume = () => { control.app.keyGeneration += 1; };
    if (rotateAt === "before-exchange") control.receiptAck = () => { control.app.keyGeneration += 1; return rpc(true); };
    if (rotateAt === "during-exchange") control.exchangeResult = (input) => { control.app.keyGeneration += 1; return sealed(input); };
    const response = await http.callback(requestCallback(callbackUrl(url), pair(cookie)));
    await safeCallback(response, rotateAt === "before-consume" ? undefined : cookie.name);
    assert.equal(control.exchanges.length, rotateAt === "during-exchange" ? 1 : 0);
    assert.equal(control.saves.length, 0);
  }
});

test("callback response and logs never expose code, nonce, token, keys or provider diagnostics", async (t) => {
  const logs = ["log", "info", "debug", "warn", "error"].map((method) => t.mock.method(console, method, () => {}));
  const setup = fixture();
  const { http, control } = setup;
  const { url, cookie } = await started(setup);
  const syntheticToken = "synthetic-private-token";
  control.exchangeResult = (input) => ({ ...sealed(input), access_token: syntheticToken, error_description: providerError });
  const response = await http.callback(requestCallback(callbackUrl(url, { code, scopes: scope, error_description: providerError }), pair(cookie)));
  await safeCallback(response, cookie.name);
  const headers = JSON.stringify([...response.headers]);
  for (const value of [code, cookie.value, url.searchParams.get("state"), syntheticToken, app.clientKey, app.clientSecret, providerError]) {
    assert.ok(!headers.includes(value), "A private callback value reached response headers");
  }
  assert.equal(control.exchanges.length, 1);
  assert.equal(control.saves.length, 0);
  for (const log of logs) assert.equal(log.mock.callCount(), 0);
});
