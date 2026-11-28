import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";

const hash = (value) => createHash("sha256").update(value).digest("hex");
for (const [file, expected] of [
  ["http.ts", "7044b9bfdbdbe675f0e84229963b78cf8dfaa56cfceef1cbaf832751f8cce940"],
  ["flow.ts", "90ede6caf33cc60a50c679eed9f14a20742fbd3e5149a940f308ded89101a8cb"],
  ["config.ts", "7f9f725575e7e484c0d89f377f62e9c1c870f586c7fb4335dd7ea3dc977e6f2b"],
  ["oauth.ts", "e294a2e76392bf73d4132f70a52bc4c4c341106bec8c8e38667cdc136c0692ff"],
  ["firstLinkTokenConnectionStore.ts", "e19d677a6fa40dcc109fcd1e0bcc8fd7ceab2f69a7b3296d13e59425bd3a76cf"],
]) {
  const content = readFileSync(new URL(`../src/lib/tiktok/${file}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(hash(content), expected, `Fixture dependency changed: ${file}`);
}

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    if (!(context.parentURL ?? "").includes("/lib/tiktok/")) return next(specifier, context);
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (["./config", "./oauth", "./firstLinkTokenEnvelopes", "./firstLinkTokenConnectionStore"].includes(specifier)) return next(specifier + ".ts", context);
    return next(specifier, context);
  }
`));
const { createTikTokFirstLinkOAuthHttp } = await import("../src/lib/tiktok/firstLinkOAuthHttp.ts");
const { TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, TIKTOK_SCOPES, TIKTOK_AUTHORIZE_URL } = await import("../src/lib/tiktok/config.ts");

const origin = TIKTOK_SANDBOX_ORIGIN;
const startUri = `${origin}/api/tiktok/start`;
const at = 1_795_636_800_000;
const memberId = "11111111-1111-4111-8111-111111111111";
const anotherMember = "22222222-2222-4222-8222-222222222222";
const clientKey = "synthetic-public-client-key";
const code = "synthetic-private-code";
const tokens = { accessToken: "synthetic-private-access", refreshToken: "synthetic-private-refresh" };
const subject = Buffer.from([0, 0xff, 9, 0x80]);
const tokenKeys = { keyId: "synthetic-http-v2", firstLinkTokenKey: randomBytes(32).toString("base64") };
const diagnostic = "synthetic private upstream error";
const otherCookie = "__Host-aif-tiktok-first-link-" + "d".repeat(64) + "=untouched";

function fixture(options = {}) {
  const records = new Map();
  const verifiedSessions = new WeakMap();
  const events = [];
  const saves = [];
  const env = { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: memberId };
  let binding = { memberId, mode: "sandbox", appScope: "synthetic-app-É", keyGeneration: 3,
    approvalGeneration: 1, expectedRevision: 0, subject: null };
  let activeKey = clientKey;
  let currentTime = at;
  let draw = 0;
  let lease = 0;
  let lookups = 0;
  const receive = (operation, proof) => {
    const session = `synthetic-checkout:${++lease}`;
    return { data: true, error: null, completion: "committed", operation, ...proof,
      statementSessionId: session, commitSessionId: session, commitTag: "COMMIT" };
  };
  const matches = (value) => value.memberId === binding.memberId && value.keyGeneration === binding.keyGeneration &&
    value.mode === binding.mode && value.appScope === binding.appScope && value.approvalGeneration === binding.approvalGeneration &&
    value.expectedRevision === binding.expectedRevision && (value.subject === null ? binding.subject === null :
      binding.subject !== null && Buffer.from(value.subject).equals(binding.subject));

  const deps = {
    env, tokenKeys, now: () => currentTime, entropy: (size) => Buffer.alloc(size, ++draw),
    async checkAccess(request) {
      events.push("access");
      return verifiedSessions.has(request) ? { allowed: true, memberId: verifiedSessions.get(request) } : { allowed: false };
    },
    async loadContext(scope) {
      events.push("context");
      return scope.memberId === binding.memberId && scope.mode === binding.mode ? { clientKey: activeKey, binding: { ...binding } } : null;
    },
    async loadPendingState(lookup) {
      events.push("lookup");
      options.beforeLookup?.();
      const record = records.get(lookup.stateHash);
      const visible = record && record.state.memberId === lookup.memberId && !record.consumed && !record.invalidated && matches(record.binding)
        ? { state: { ...record.state }, binding: { ...record.binding } } : null;
      await options.onLookup?.(++lookups);
      return options.pendingState ? options.pendingState(visible) : visible;
    },
    async writeState(operation, { state, binding: issued }) {
      events.push(operation);
      const ack = receive(operation, { stateHash: state.stateHash });
      const record = records.get(state.stateHash);
      await options.beforeStateWrite?.(operation);
      if (!matches(issued) || currentTime >= state.expiresAt ||
          (operation === "consumeDenied" && (!record || record.consumed || record.invalidated || !matches(record.binding)))) return { ...ack, data: false };
      if (operation === "issue") {
        for (const pending of records.values()) {
          if (pending.state.memberId === state.memberId && !pending.consumed) pending.invalidated = true;
        }
        records.set(state.stateHash, { state: { ...state }, binding: { ...issued }, consumed: false });
      } else record.consumed = true;
      return options.stateAck ? options.stateAck(operation, ack, state) : ack;
    },
    transport: {
      kind: "direct-sql",
      async call(operation, args) {
        events.push(operation);
        const receiptHash = operation === "consume" ? args.p_receipt_hash : hash(args.p_receipt);
        const ack = receive(operation, { receiptHash });
        const record = records.get(args.p_state);
        if (!record || record.invalidated || !matches(record.binding) || args.p_user !== record.state.memberId) return { ...ack, data: false };
        if (operation === "consume") {
          if (record.consumed) return { ...ack, data: false };
          record.consumed = true;
          record.receipt = receiptHash;
        } else {
          if (!record.consumed || record.receipt !== receiptHash || record.saved) return { ...ack, data: false };
          record.saved = true;
          saves.push({ subject: Buffer.from(args.p_subject), access: args.p_access.toString("ascii"), refresh: args.p_refresh.toString("ascii") });
        }
        return options.transportAck ? options.transportAck(operation, ack) : ack;
      },
    },
    async exchangeCode(input) {
      events.push("exchange");
      assert.ok(input.code === code && input.clientKey === clientKey && input.redirectUri === TIKTOK_CALLBACK_URI);
      assert.ok(typeof input.context.stateHash === "string" && input.context.memberId === memberId);
      const result = { ...input.context, kind: "confirmed", subject, ...tokens, scopes: [...TIKTOK_SCOPES],
        accessExpiresAtMs: at + 1_000_000, refreshExpiresAtMs: at + 2_000_000 };
      return options.exchange ? options.exchange(result) : result;
    },
  };

  const handlers = createTikTokFirstLinkOAuthHttp({ ...deps, ...options.deps });
  return {
    env, records, events, saves,
    changeBinding(patch) { binding = { ...binding, ...patch }; },
    rotateKey() { activeKey = "rotated-synthetic-client-key"; },
    setNow(value) { currentTime = value; },
    start(request, verified = true) {
      if (verified) verifiedSessions.set(request, memberId);
      return handlers.start(request);
    },
    callback(request, verified = memberId) {
      if (verified) verifiedSessions.set(request, verified);
      return handlers.callback(request);
    },
  };
}

function startRequest({ method = "POST", url = startUri, requestOrigin = origin, headers = {}, body } = {}) {
  return new Request(url, { method, body, headers: { ...(requestOrigin ? { Origin: requestOrigin } : {}), ...headers } });
}

function callbackRequest(flow, { url = flow.callbackUrl, cookie = flow.cookie, headers = {}, method = "GET" } = {}) {
  return new Request(url, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...headers } });
}

function safeHeaders(response) {
  assert.equal(response.body, null);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}

function blockedStart(response, status = 403) {
  safeHeaders(response);
  assert.equal(response.status, status);
  assert.equal(response.headers.get("location"), null);
  assert.equal(response.headers.get("set-cookie"), null);
}

async function launch(f, request = startRequest(), maxAge = 600) {
  const response = await f.start(request);
  safeHeaders(response);
  assert.equal(response.status, 303);
  const location = new URL(response.headers.get("location"));
  assert.equal(location.origin + location.pathname, TIKTOK_AUTHORIZE_URL);
  assert.equal(location.searchParams.get("redirect_uri"), TIKTOK_CALLBACK_URI);
  assert.equal(location.searchParams.get("scope"), TIKTOK_SCOPES.join(","));
  assert.equal(location.searchParams.get("client_key"), clientKey);
  const state = location.searchParams.get("state");
  const header = response.headers.get("set-cookie");
  const [cookie, ...flags] = header.split("; ");
  const [name, nonce] = cookie.split("=");
  assert.equal(name, `__Host-aif-tiktok-first-link-${hash(state)}`);
  assert.ok(/^[A-Za-z0-9_-]{43}$/.test(nonce) && state !== nonce);
  assert.deepEqual(flags, ["Path=/", "Secure", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAge}`]);
  assert.ok(!location.href.includes(nonce));
  const callbackUrl = `${TIKTOK_CALLBACK_URI}?` + new URLSearchParams({ state, code, scopes: TIKTOK_SCOPES.join(",") });
  return { name, nonce, cookie, state, callbackUrl };
}

// Guidance only (Master msg_dad23904079a): one fixed same-origin address per allowed result.
// Connection status is decided later from server state, never from this query value.
const RESULT_LOCATION = Object.freeze({
  exchanged: `${origin}/?tiktok=connected`,
  denied: `${origin}/?tiktok=cancelled`,
  scope_rejected: `${origin}/?tiktok=scope_rejected`,
  invalid: `${origin}/?tiktok=invalid`,
  failed: `${origin}/?tiktok=failed`,
});

function callbackResult(result, outcome, flow, expires = false) {
  const { response } = result;
  assert.equal(result.outcome, outcome);
  safeHeaders(response);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), RESULT_LOCATION[outcome]);
  assert.equal(response.headers.get("set-cookie"), expires
    ? `${flow.name}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT` : null);
  const serialized = JSON.stringify([...response.headers]);
  assert.ok([code, flow.nonce, tokenKeys.firstLinkTokenKey, ...Object.values(tokens), diagnostic, "untouched"].every((value) => !serialized.includes(value)));
}

test("both handlers are closed by default and the start validates method, origin and fixed observed address", async () => {
  const disabled = fixture({ deps: { env: undefined } });
  blockedStart(await disabled.start(startRequest()));
  const working = fixture();
  const flow = await launch(working);
  callbackResult(await disabled.callback(callbackRequest(flow)), "invalid", flow);
  assert.deepEqual(disabled.events, []);
  for (const env of [{ AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: anotherMember }, { AIF_TIKTOK_MODE: "production" }]) {
    const f = fixture({ deps: { env } });
    blockedStart(await f.start(startRequest()));
    assert.ok(!f.events.includes("context") && !f.events.includes("issue"));
  }
  const f = fixture();
  for (const [request, status] of [[startRequest({ method: "GET" }), 405], [startRequest({ url: startUri + "?extra=1" }), 404],
    [startRequest({ requestOrigin: null, headers: { Host: new URL(origin).host, Forwarded: `host=${new URL(origin).host}` } }), 403],
    [startRequest({ requestOrigin: `${origin}/` }), 403]]) {
    const result = await f.start(request);
    blockedStart(result, status);
    if (status === 405) assert.equal(result.headers.get("allow"), "POST");
  }
  const wrongMethod = await f.callback(callbackRequest(flow, { method: "POST" }));
  blockedStart(wrongMethod.response, 405);
  assert.equal(wrongMethod.response.headers.get("allow"), "GET");
  assert.deepEqual(f.events, []);
  blockedStart(await f.start(startRequest({ body: JSON.stringify({ memberId, appScope: "attacker" }) }), false));
  assert.deepEqual(f.events, ["access"]);
});

test("confirmed issue uses server ownership and one v2 tab cookie, then confirmed save is internally exchanged", async () => {
  const f = fixture({ stateAck: (operation, ack) => {
    if (operation === "issue") f.setNow(at + 1400);
    return ack;
  } });
  const flow = await launch(f, startRequest({ body: JSON.stringify({ memberId: anotherMember, appScope: "forged" }),
    headers: { Host: "untrusted.example", Forwarded: "host=untrusted.example" } }), 598);
  assert.equal(f.records.get(hash(flow.state)).binding.memberId, memberId);
  f.events.length = 0;
  callbackResult(await f.callback(callbackRequest(flow, { cookie: `${flow.cookie}; ${otherCookie}` })), "exchanged", flow, true);
  assert.deepEqual(f.events, ["access", "context", "lookup", "access", "context", "consume", "access", "context", "exchange", "access", "context", "save"]);
  assert.equal(f.saves.length, 1);
  assert.ok(f.saves[0].subject.equals(subject));
  assert.ok(f.saves[0].access.startsWith("token-box:v2:") && f.saves[0].refresh.startsWith("token-box:v2:"));
  callbackResult(await f.callback(callbackRequest(flow)), "invalid", flow);
  assert.equal(f.events.filter((name) => name === "exchange").length, 1);
});

test("issue must identify its exact state and checkout, and current authority and TTL are rechecked", async () => {
  for (const patch of [() => undefined, (ack) => ({ ...ack, data: false }), (ack) => ({ ...ack, data: "true" }),
    (ack) => ({ ...ack, operation: "consumeDenied" }), (ack) => ({ ...ack, stateHash: "a".repeat(64) }),
    (ack) => ({ ...ack, commitTag: "ROLLBACK" }), (ack) => ({ ...ack, commitSessionId: "other-session" }),
    (ack) => ({ ...ack, stateHash: "invalid", status: 200 })]) {
    const f = fixture({ stateAck: (_, ack) => patch(ack) });
    blockedStart(await f.start(startRequest()));
    assert.deepEqual(f.events, ["access", "context", "issue"]);
  }
  for (const move of [
    (f) => f.setNow(at + 599_500), (f) => f.rotateKey(), (f) => { f.env.AIF_TIKTOK_TEST_MEMBER_IDS = anotherMember; },
    (f) => f.changeBinding({ keyGeneration: 4 }), (f) => f.changeBinding({ approvalGeneration: 2 }),
    (f) => f.changeBinding({ expectedRevision: 1, subject }), (f) => f.changeBinding({ appScope: "another-app" }),
  ]) {
    const f = fixture({ stateAck: (_, ack) => { move(f); return ack; } });
    blockedStart(await f.start(startRequest()));
    assert.equal(f.events.filter((event) => event === "issue").length, 1);
  }
  const f = fixture({ stateAck: (_, ack, state) => {
    state.stateHash = "f".repeat(64);
    return { ...ack, stateHash: state.stateHash };
  } });
  blockedStart(await f.start(startRequest()));
});

test("a late ACK for a superseded issue cannot put the earlier tab on the provider redirect", async () => {
  let markIssued;
  let releaseAck;
  const firstIssued = new Promise((resolve) => { markIssued = resolve; });
  const firstAck = new Promise((resolve) => { releaseAck = resolve; });
  const f = fixture({ stateAck(operation, ack) {
    if (operation === "issue" && f.records.size === 1) {
      markIssued(ack.stateHash);
      return firstAck.then(() => ack);
    }
    return ack;
  } });
  const earlier = f.start(startRequest());
  let later;
  try {
    const earlierState = await Promise.race([firstIssued, earlier.then(() => null)]);
    assert.ok(earlierState, "Expected earlier issue to commit before its ACK");
    later = await launch(f);
    assert.equal(f.records.get(earlierState).invalidated, true);
    assert.ok(f.records.get(hash(later.state)) && hash(later.state) !== earlierState);
  } finally {
    releaseAck();
  }
  blockedStart(await earlier);
  assert.equal(f.events.filter((event) => event === "issue").length, 2);
  assert.equal(f.events.filter((event) => event === "lookup").length, 2);
  callbackResult(await f.callback(callbackRequest(later)), "exchanged", later, true);
});

test("the final pending lookup must match the issued state, owner, authority, nonce and expiry exactly", async () => {
  const changeState = (patch) => (pending) => ({ ...pending, state: { ...pending.state, ...patch } });
  const changeBinding = (patch) => (pending) => ({ ...pending, binding: { ...pending.binding, ...patch } });
  for (const pendingState of [
    () => null, () => { throw new Error(diagnostic); },
    ...[{ memberId: anotherMember }, { mode: "production" }, { keyGeneration: 4 }, { stateHash: "e".repeat(64) },
      { browserNonceHash: "a".repeat(64) }, { callbackUri: `${TIKTOK_CALLBACK_URI}/` }, { expiresAt: at + 600_001 },
      { consumedAt: at }].map(changeState),
    ...[{ memberId: anotherMember }, { appScope: "other-app" }, { approvalGeneration: 2 },
      { expectedRevision: 1, subject }, { subject }].map(changeBinding),
  ]) {
    const f = fixture({ pendingState });
    blockedStart(await f.start(startRequest()));
    assert.deepEqual(f.events, ["access", "context", "issue", "access", "context", "lookup"]);
  }

  const reapproved = fixture({ pendingState: changeBinding({ subject: Buffer.from([0xff, 0x00]) }) });
  reapproved.changeBinding({ expectedRevision: 2, subject });
  blockedStart(await reapproved.start(startRequest()));

  const expired = fixture({ onLookup() { expired.setNow(at + 600_000); } });
  blockedStart(await expired.start(startRequest()));
  const replaced = fixture({ beforeLookup() { replaced.changeBinding({ approvalGeneration: 2 }); } });
  blockedStart(await replaced.start(startRequest()));
  const disabled = fixture({ onLookup() { disabled.env.AIF_TIKTOK_MODE = "off"; } });
  blockedStart(await disabled.start(startRequest()));
});

test("callback rejects wrong observed URLs, duplicate query/cookies, wrong session, expired or stale state", async () => {
  const f = fixture();
  const flow = await launch(f);
  const malformed = [
    { url: flow.callbackUrl.replace("https:", "http:") }, { url: flow.callbackUrl.replace("/callback?", "/%63allback?") },
    { url: flow.callbackUrl + "#fragment" }, { url: flow.callbackUrl + `&st%61te=${flow.state}` },
    { url: flow.callbackUrl + "&code=duplicate" }, { url: flow.callbackUrl + "&error=denied" },
    { url: flow.callbackUrl.replace(`code=${code}`, "error=denied&error=second") }, { url: flow.callbackUrl + "&scopes=duplicate" },
    { cookie: `${flow.cookie}; ${flow.cookie}` }, { cookie: `${flow.cookie}, ${otherCookie}` },
    { cookie: `${flow.name}; ${flow.cookie}` }, { cookie: `${flow.name}=` }, { cookie: `${flow.name}=%2F` },
    { cookie: flow.cookie.replace("first-link-", "") }, { cookie: otherCookie }, { cookie: `${flow.name}=${"Z".repeat(43)}` },
  ];
  f.events.length = 0;
  for (const input of malformed) callbackResult(await f.callback(callbackRequest(flow, input)), "invalid", flow);
  callbackResult(await f.callback(callbackRequest(flow), anotherMember), "invalid", flow);
  callbackResult(await f.callback(callbackRequest(flow), null), "invalid", flow);
  f.setNow(at + 600_000);
  callbackResult(await f.callback(callbackRequest(flow)), "invalid", flow);
  f.setNow(at);
  f.changeBinding({ approvalGeneration: 2 });
  callbackResult(await f.callback(callbackRequest(flow)), "invalid", flow);
  assert.ok(["consume", "consumeDenied", "save", "exchange"].every((operation) => !f.events.includes(operation)));
});

test("the synthetic handler sees Request.url after WHATWG normalization, not a Next/proxy raw request target", async () => {
  const f = fixture();
  const flow = await launch(f);
  const transmitted = flow.callbackUrl.replace("ai-influencer.buylife.xyz", "AI-INFLUENCER.BUYLIFE.XYZ:443");
  const request = callbackRequest(flow, { url: transmitted, headers: { Forwarded: "host=ignored.example" } });
  assert.notEqual(request.url, transmitted);
  assert.equal(request.url, flow.callbackUrl);
  callbackResult(await f.callback(request), "exchanged", flow, true);
});

test("two issued tabs have separate nonces and only the current one can expire its cookie", async () => {
  const f = fixture();
  const old = await launch(f);
  const latest = await launch(f);
  assert.notEqual(old.name, latest.name);
  assert.notEqual(old.nonce, latest.nonce);
  f.events.length = 0;
  const cookies = `${old.cookie}; ${latest.cookie}`;
  callbackResult(await f.callback(callbackRequest(old, { cookie: cookies })), "invalid", old);
  callbackResult(await f.callback(callbackRequest(latest, { cookie: `${latest.name}=${old.nonce}` })), "invalid", latest);
  callbackResult(await f.callback(callbackRequest(latest, { cookie: cookies })), "exchanged", latest, true);
  assert.equal(f.events.filter((name) => name === "consume").length, 1);
  assert.equal(f.saves.length, 1);
});

const deniedUrl = (flow) => flow.callbackUrl.replace(`code=${code}`, `error=${encodeURIComponent(diagnostic)}`);

test("a denial or a deficient query scope uses only the ordinary atomic state adapter", async () => {
  for (const kind of ["denied", "scope_rejected"]) {
    const f = fixture();
    const flow = await launch(f);
    f.events.length = 0;
    const url = kind === "denied" ? deniedUrl(flow) : `${TIKTOK_CALLBACK_URI}?state=${flow.state}&code=${code}&scopes=user.info.basic`;
    callbackResult(await f.callback(callbackRequest(flow, { url, cookie: `${otherCookie}; ${flow.cookie}` })), kind, flow, true);
    assert.deepEqual(f.events, ["access", "context", "lookup", "access", "context", "consumeDenied"]);
    assert.equal(f.records.get(hash(flow.state)).receipt, undefined);
    callbackResult(await f.callback(callbackRequest(flow, { url })), "invalid", flow);
    assert.ok(!f.events.includes("consume") && !f.events.includes("exchange") && f.saves.length === 0);
  }

  for (const lost of [() => undefined, (ack) => ({ ...ack, completion: "unknown" }), (ack) => ({ ...ack, operation: "issue" }),
    (ack) => ({ ...ack, stateHash: "a".repeat(64) }), (ack) => ({ ...ack, commitSessionId: "other-session" }),
    (ack) => ({ ...ack, commitTag: "ROLLBACK" })]) {
    const f = fixture({ stateAck: (operation, ack) => operation === "issue" ? ack : lost(ack) });
    const flow = await launch(f);
    callbackResult(await f.callback(callbackRequest(flow, { url: deniedUrl(flow) })), "failed", flow);
    assert.equal(f.events.filter((operation) => operation === "consumeDenied").length, 1);
    assert.ok(!f.events.includes("consume") && !f.events.includes("exchange"));
  }

  const changed = fixture({ beforeStateWrite(operation) {
    if (operation === "consumeDenied") changed.changeBinding({ approvalGeneration: 2 });
  } });
  const flow = await launch(changed);
  callbackResult(await changed.callback(callbackRequest(flow, { url: deniedUrl(flow) })), "failed", flow);
  assert.equal(changed.records.get(hash(flow.state)).consumed, false);
});

test("unconfirmed code consume leaves its cookie while unconfirmed save expires just that tab", async () => {
  for (const phase of ["consume", "save"]) {
    for (const corrupt of [() => undefined, (ack) => ({ ...ack, commitTag: "ROLLBACK" }),
      (ack) => ({ ...ack, commitSessionId: "other-checkout" }), (ack) => ({ ...ack, receiptHash: "b".repeat(64) })]) {
      const f = fixture({ transportAck: (operation, ack) => operation === phase ? corrupt(ack) : ack });
      const flow = await launch(f);
      const expired = phase === "save";
      callbackResult(await f.callback(callbackRequest(flow, { cookie: `${flow.cookie}; ${otherCookie}` })), "failed", flow, expired);
      callbackResult(await f.callback(callbackRequest(flow)), "invalid", flow);
      assert.equal(f.events.filter((operation) => operation === "consume").length, 1);
      assert.equal(f.events.filter((operation) => operation === "exchange").length, expired ? 1 : 0);
      assert.equal(f.events.filter((operation) => operation === "save").length, expired ? 1 : 0);
      assert.ok(!f.events.includes("consumeDenied"));
    }
  }
});

test("authority change, expiry or a bad verified provider result stops subsequent code effects", async () => {
  for (const move of [
    (f) => { f.env.AIF_TIKTOK_MODE = "off"; }, (f) => f.setNow(at + 600_000),
    (f) => f.rotateKey(), (f) => f.changeBinding({ appScope: "another-app" }),
  ]) {
    const f = fixture({ transportAck: (operation, ack) => { if (operation === "consume") move(f); return ack; } });
    const flow = await launch(f);
    callbackResult(await f.callback(callbackRequest(flow)), "failed", flow, true);
    assert.ok(!f.events.includes("exchange") && !f.events.includes("save"));
  }
  for (const patch of [{ approvalGeneration: 2 }, { expectedRevision: 1, subject }, { keyGeneration: 4 }]) {
    const f = fixture({ exchange: (result) => { f.changeBinding(patch); return result; } });
    const flow = await launch(f);
    callbackResult(await f.callback(callbackRequest(flow)), "failed", flow, true);
    assert.ok(f.events.includes("exchange") && !f.events.includes("save"));
  }

  const noQueryScopes = fixture({ exchange: (result) => ({ ...result, scopes: [TIKTOK_SCOPES[0]] }) });
  const flow = await launch(noQueryScopes);
  const url = `${TIKTOK_CALLBACK_URI}?state=${flow.state}&code=${code}`;
  callbackResult(await noQueryScopes.callback(callbackRequest(flow, { url })), "scope_rejected", flow, true);
  assert.ok(noQueryScopes.events.includes("exchange") && !noQueryScopes.events.includes("save"));
});

test("concurrent denial and code callbacks share the pending state and at most one tab expires", async () => {
  let lookups = 0;
  let release;
  const bothRead = new Promise((resolve) => { release = resolve; });
  const f = fixture({ onLookup: (read) => {
    if (read === 1) return; // The start rechecks the pending row before returning its redirect.
    if (++lookups === 2) release();
    return bothRead;
  } });
  const flow = await launch(f);
  const [deny, exchange] = await Promise.all([
    f.callback(callbackRequest(flow, { url: deniedUrl(flow) })), f.callback(callbackRequest(flow, { cookie: `${flow.cookie}; ${otherCookie}` })),
  ]);
  const winnerIsDenial = deny.outcome === "denied";
  callbackResult(deny, winnerIsDenial ? "denied" : "failed", flow, winnerIsDenial);
  callbackResult(exchange, winnerIsDenial ? "failed" : "exchanged", flow, !winnerIsDenial);
  assert.equal(f.events.filter((event) => event === "exchange").length, winnerIsDenial ? 0 : 1);
  assert.equal(f.saves.length, winnerIsDenial ? 0 : 1);
});

test("crossed commit receipts cannot expire either tab or call the provider", async () => {
  let left;
  let right;
  const leftAck = new Promise((resolve) => { left = resolve; });
  const rightAck = new Promise((resolve) => { right = resolve; });
  const a = fixture({ transportAck: (_, ack) => { left(ack); return rightAck; } });
  const b = fixture({ transportAck: (_, ack) => { right(ack); return leftAck; } });
  const one = await launch(a);
  const two = await launch(b);
  const [first, second] = await Promise.all([
    a.callback(callbackRequest(one)).finally(() => left(undefined)), b.callback(callbackRequest(two)).finally(() => right(undefined)),
  ]);
  callbackResult(first, "failed", one);
  callbackResult(second, "failed", two);
  for (const f of [a, b]) assert.ok(f.events.includes("consume") && !f.events.includes("exchange") && f.saves.length === 0);
});

test("injected exceptions return fixed outcomes and never expose upstream diagnostics", async (t) => {
  const mocks = ["log", "warn", "error"].map((level) => t.mock.method(console, level, () => {}));
  const fail = () => { throw new Error(diagnostic); };
  const init = fixture({ stateAck: fail });
  blockedStart(await init.start(startRequest()));
  for (const [options, expired] of [[{ onLookup: (read) => { if (read > 1) fail(); } }, false], [{ transportAck: fail }, false], [{ exchange: fail }, true]]) {
    const f = fixture(options);
    const flow = await launch(f);
    callbackResult(await f.callback(callbackRequest(flow)), "failed", flow, expired);
    assert.equal(f.saves.length, 0);
  }
  assert.ok(mocks.every((mock) => mock.mock.callCount() === 0));
});

test("each callback result maps to one fixed same-origin guidance address carrying only the result value", async () => {
  const seen = new Set();
  for (const [outcome, href] of Object.entries(RESULT_LOCATION)) {
    const url = new URL(href);
    assert.equal(url.origin, origin);
    assert.equal(url.pathname, "/");
    assert.equal(url.hash, "");
    assert.deepEqual([...url.searchParams.keys()], ["tiktok"]);
    const value = url.searchParams.get("tiktok");
    assert.match(value, /^[a-z_]{1,20}$/);
    assert.ok(!seen.has(value), `duplicate guidance value for ${outcome}`);
    seen.add(value);
  }
  assert.equal(seen.size, 5);
  // Extra query parameters (a foreign return address, a forged result value) are ignored by the callback
  // and never reach Location: the success address stays the fixed one.
  const f = fixture();
  const flow = await launch(f);
  const hostile = `${flow.callbackUrl}&next=${encodeURIComponent("https://evil.example/")}&tiktok=failed`;
  const result = await f.callback(callbackRequest(flow, { url: hostile }));
  callbackResult(result, "exchanged", flow, true);
  assert.ok(!result.response.headers.get("location").includes("evil.example"));
});
