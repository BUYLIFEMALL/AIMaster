import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const envelopesSource = readFileSync(new URL("../src/lib/tiktok/tokenEnvelopes.ts", import.meta.url), "utf8").replace(/\r\n/g, "\n");
assert.equal(hash(envelopesSource), "efb987c4148e9a5a17539767df1b2b1f1bf4680063f50eef3bdec488fb633e57");

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    if ((context.parentURL ?? "").includes("/lib/tiktok/")) {
      if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
      if (["./config", "./flow", "./oauth", "./connectionStore", "./tokenEnvelopes"].includes(specifier)) {
        return next(specifier + ".ts", context);
      }
    }
    return next(specifier, context);
  }
`));
const { createTikTokOAuthFlow } = await import("../src/lib/tiktok/flow.ts");
const { createTikTokOAuthHttp } = await import("../src/lib/tiktok/http.ts");
const { createTikTokTokenConnectionStore } = await import("../src/lib/tiktok/tokenConnectionStore.ts");
const { createTikTokTokenEnvelopes } = await import("../src/lib/tiktok/tokenEnvelopes.ts");
const { TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, TIKTOK_SCOPES } = await import("../src/lib/tiktok/config.ts");

const now = 1_795_636_800_000;
const memberId = "11111111-1111-4111-8111-111111111111";
const otherMember = "22222222-2222-4222-8222-222222222222";
const code = "synthetic-token-connection-code";
const fault = "synthetic-private-provider-fault";
const app = { keyGeneration: 3, clientKey: "synthetic-token-app-client", clientSecret: "synthetic-token-app-secret" };
const target = { accountId: "fixture-account-primary", approvalGeneration: 7, expectedRevision: 2 };
const tokenKeys = { keyId: "fixture-callback-token", tokenKey: randomBytes(32).toString("base64") };
const values = { accessToken: "synthetic-access-value-for-sealing", refreshToken: "synthetic-refresh-value-for-sealing" };
const expiry = { accessExpiresAtMs: now + 600_000, refreshExpiresAtMs: now + 1_200_000 };
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const consumeName = "consume_with_receipt";
const saveName = "save_connection";
const ack = (operation, receiptHash, data = true) => ({ operation, receiptHash, data, error: null, completion: "committed" });

function confirmed(input) {
  const { memberId, mode, keyGeneration, accountId, approvalGeneration, expectedRevision } = input;
  return { kind: "confirmed", memberId, mode, keyGeneration, accountId, approvalGeneration, expectedRevision,
    scopes: [...TIKTOK_SCOPES].reverse(), ...values, ...expiry };
}

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

function fixture(options = {}) {
  const rows = new Map();
  const receipts = new Map();
  const operations = [];
  const deliveries = [];
  const expired = [];
  const inputs = [];
  const writes = [];
  const control = { at: now, access: { allowed: true, memberId }, app: { ...app }, target: { ...target }, contexts: 0 };
  const targetArgs = (args) => control.target && args.p_account_id === control.target.accountId &&
    args.p_approval_generation === control.target.approvalGeneration && args.p_expected_revision === control.target.expectedRevision;

  function consume(state) {
    const row = rows.get(state.stateHash);
    if (!row || row.consumedAt !== null || row.memberId !== state.memberId || row.mode !== state.mode ||
        row.keyGeneration !== state.keyGeneration || control.app?.keyGeneration !== state.keyGeneration ||
        row.browserNonceHash !== state.browserNonceHash || row.expiresAt !== state.expiresAt || row.expiresAt <= control.at ||
        row.callbackUri !== state.callbackUri) return false;
    row.consumedAt = control.at;
    return true;
  }

  const transport = {
    kind: "direct-sql",
    async call(name, args) {
      operations.push(name);
      inputs.push({ name, args });
      if (name === consumeName) {
        const won = targetArgs(args) && consume({ memberId: args.p_user_id, mode: args.p_environment, keyGeneration: args.p_app_generation,
          stateHash: args.p_state_hash, browserNonceHash: args.p_browser_nonce_hash, expiresAt: args.p_expected_expiry_ms,
          callbackUri: args.p_callback_uri });
        if (won) receipts.set(args.p_state_hash, args.p_receipt_hash);
        const response = ack(name, args.p_receipt_hash, Boolean(won));
        return options.consumeAck ? options.consumeAck(response, control) : response;
      }
      assert.equal(name, saveName);
      const digest = hash(args.p_receipt);
      const allowed = targetArgs(args) && receipts.get(args.p_state_hash) === digest;
      if (allowed) {
        receipts.delete(args.p_state_hash);
        writes.push(args);
      }
      const response = ack(name, digest, Boolean(allowed));
      return options.saveAck ? options.saveAck(response, control) : response;
    },
  };

  control.transport = transport;
  let entropy = 0;
  const deps = {
    env: { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: `${memberId},${otherMember}` },
    now: () => control.at,
    entropy: (size) => Buffer.alloc(size, ++entropy),
    checkAccess: async () => control.access,
    storesForMember: (scope) => ({
      credentials: { loadAppPair: async (expected) => control.app && (expected === undefined || control.app.keyGeneration === expected)
        ? { ...control.app } : null },
      state: {
        async issueState(row) { rows.set(row.stateHash, { ...row }); return { ok: true }; },
        async loadState(lookup) {
          const row = rows.get(lookup.stateHash);
          const snapshot = row?.memberId === scope.memberId ? { ...row } : null;
          await options.afterLoad?.();
          return snapshot;
        },
        async consumeState(row) {
          operations.push("ordinary_consume");
          return consume(row) && !options.ordinaryUnknown ? { ok: true } : { ok: false };
        },
      },
    }),
    deliverStart: (value) => { deliveries.push(value); },
    expireConsumedCookie: (name) => { operations.push("expire"); expired.push(name); },
    loadConnectionContext: async () => { operations.push("marker_context"); return null; },
    exchangeCode: async () => { operations.push("marker_exchange"); return null; },
    tokenConnection: {
      async loadContext(scope) {
        assert.deepEqual(Object.keys(scope).sort(), ["keyGeneration", "memberId", "mode"]);
        control.contexts += 1;
        return control.target && { ...scope, ...control.target, transport: control.transport };
      },
      openStore: (binding, transport, clock) => createTikTokTokenConnectionStore(binding, transport, {
        tokenKeys: Object.hasOwn(options, "tokenKeys") ? options.tokenKeys : tokenKeys, now: clock,
      }),
      async exchangeCode(input) {
        operations.push("exchange");
        assert.ok(input.clientKey === app.clientKey && input.clientSecret === app.clientSecret && input.code === code);
        assert.equal(input.redirectUri, TIKTOK_CALLBACK_URI);
        assert.equal(input.approvalGeneration, target.approvalGeneration);
        return options.exchange ? options.exchange(input, control) : confirmed(input);
      },
    },
  };
  return { flow: createTikTokOAuthFlow(deps), http: createTikTokOAuthHttp(deps), deps, control, operations, expired, deliveries, inputs, writes, rows };
}

function redirectUrl(location, params = { code, scopes: TIKTOK_SCOPES.join(",") }) {
  const state = new URL(location).searchParams.get("state");
  return TIKTOK_CALLBACK_URI + "?" + new URLSearchParams({ state, ...params }).toString();
}

async function request(f, params) {
  assert.deepEqual(await f.flow.start(TIKTOK_SANDBOX_ORIGIN), { kind: "started" });
  const { location, cookie } = f.deliveries.at(-1);
  return { url: redirectUrl(location, params), cookie, read: (name) => name === cookie.name ? [cookie.value] : [] };
}

function fixedResult(result, kind) {
  assert.deepEqual(result, { kind, returnPath: "/", headers });
}

function noSecrets(result, extra = []) {
  const serialized = JSON.stringify(result);
  assert.ok([app.clientSecret, code, fault, tokenKeys.tokenKey, ...Object.values(values), ...extra].every((value) => !serialized.includes(value)),
    "Private synthetic material escaped the result boundary");
}

test("the confirmed lifecycle saves only authenticated ciphertext at the next revision with the same receipt", async () => {
  const f = fixture();
  const pending = await request(f);
  const result = await f.flow.callback(pending.url, pending.read);
  fixedResult(result, "exchanged");
  assert.deepEqual(f.operations, [consumeName, "expire", "exchange", saveName]);
  assert.deepEqual(f.expired, [pending.cookie.name]);
  assert.equal(f.control.contexts, 3);
  assert.equal(f.writes.length, 1);
  const consume = f.inputs[0].args;
  const save = f.writes[0];
  assert.deepEqual(Object.keys(consume).sort(), ["p_account_id", "p_app_generation", "p_approval_generation", "p_browser_nonce_hash",
    "p_callback_uri", "p_environment", "p_expected_expiry_ms", "p_expected_revision", "p_receipt_hash", "p_state_hash", "p_user_id"]);
  assert.deepEqual(Object.keys(save).sort(), ["p_access_box", "p_access_expires_at_ms", "p_account_id", "p_app_generation",
    "p_approval_generation", "p_environment", "p_expected_revision", "p_receipt", "p_refresh_box", "p_refresh_expires_at_ms",
    "p_scopes", "p_state_hash", "p_user_id"]);
  assert.equal(save.p_user_id, memberId);
  assert.equal(save.p_approval_generation, target.approvalGeneration);
  assert.equal(save.p_expected_revision, target.expectedRevision);
  assert.equal(save.p_state_hash, consume.p_state_hash);
  assert.equal(consume.p_browser_nonce_hash, hash(pending.cookie.value));
  assert.equal(consume.p_callback_uri, TIKTOK_CALLBACK_URI);
  assert.ok(consume.p_receipt_hash === hash(save.p_receipt));
  assert.deepEqual(save.p_scopes, TIKTOK_SCOPES);
  noSecrets(result, [save.p_receipt, consume.p_receipt_hash, pending.cookie.value, save.p_access_box, save.p_refresh_box]);
  assert.ok(!JSON.stringify(save).includes(values.accessToken) && !JSON.stringify(save).includes(values.refreshToken));

  const crypto = createTikTokTokenEnvelopes(tokenKeys);
  const binding = { memberId, mode: "sandbox", keyGeneration: app.keyGeneration, accountId: target.accountId,
    approvalGeneration: target.approvalGeneration, revision: target.expectedRevision + 1, scopes: TIKTOK_SCOPES, ...expiry };
  const boxes = { accessBox: save.p_access_box, refreshBox: save.p_refresh_box };
  for (const purpose of ["access", "refresh"]) {
    assert.equal(await crypto.useToken(binding, boxes, purpose, {
      loadActiveBinding: async () => binding, now: () => now, consume: async (token) => token === values[`${purpose}Token`],
    }), true);
  }
  for (const stale of [{ ...binding, revision: target.expectedRevision }, { ...binding, approvalGeneration: target.approvalGeneration + 1 }]) {
    assert.equal(await crypto.useToken(stale, boxes, "access", {
      loadActiveBinding: async () => stale, now: () => now, consume: async () => true,
    }), false);
  }
});

test("wrong member, nonce, callback URI, expiry, duplicate state or missing access stops before either consume", async () => {
  for (const change of ["member", "nonce", "uri", "expiry", "duplicate", "access"]) {
    const f = fixture();
    const pending = await request(f);
    let { url, read } = pending;
    if (change === "member") f.control.access = { allowed: true, memberId: otherMember };
    if (change === "nonce") read = () => ["A".repeat(43)];
    if (change === "uri") url = url.replace("/callback?", "/callback/?");
    if (change === "expiry") f.control.at = Array.from(f.rows.values())[0].expiresAt;
    if (change === "duplicate") url += "&state=" + new URL(url).searchParams.get("state");
    if (change === "access") f.control.access = { allowed: false };
    fixedResult(await f.flow.callback(url, read), "invalid");
    assert.deepEqual(f.operations, []);
    assert.equal(f.control.contexts, 0);
  }
});

test("reported denial or under-scope callback uses ordinary consume once and never opens the ciphertext path", async () => {
  for (const [params, kind] of [[{ error: "access_denied" }, "denied"], [{ code, scopes: "video.upload" }, "scope_rejected"]]) {
    for (const ordinaryUnknown of [false, true]) {
      const f = fixture({ ordinaryUnknown });
      const pending = await request(f, params);
      fixedResult(await f.flow.callback(pending.url, pending.read), ordinaryUnknown ? "failed" : kind);
      assert.deepEqual(f.operations, ordinaryUnknown ? ["ordinary_consume"] : ["ordinary_consume", "expire"]);
      assert.equal(f.control.contexts, 0);
    }
  }
});

test("missing or invalid injected authority, key or transport fails without marker or ordinary fallback", async () => {
  for (const change of ["missing-context", "invalid-generation", "unsafe-revision", "different-transport", "missing-key"]) {
    const f = fixture(change === "missing-key" ? { tokenKeys: null } : {});
    const pending = await request(f);
    if (change === "missing-context") f.control.target = null;
    if (change === "invalid-generation") f.control.target.approvalGeneration = 0;
    if (change === "unsafe-revision") f.control.target.expectedRevision = Number.MAX_SAFE_INTEGER;
    if (change === "different-transport") f.control.transport = { ...f.control.transport, kind: "postgrest" };
    fixedResult(await f.flow.callback(pending.url, pending.read), "failed");
    assert.deepEqual(f.operations, []);
  }
});

test("unknown or unrelated consume acknowledgements never exchange or expire the cookie", async (t) => {
  const logs = [];
  for (const level of ["log", "warn", "error", "info", "debug"]) t.mock.method(console, level, (...args) => logs.push(args));
  for (const consumeAck of [() => undefined, (reply) => ({ ...reply, data: false }), (reply) => ({ ...reply, data: "t" }),
    (reply) => ({ ...reply, completion: "rolled_back" }), (reply) => ({ ...reply, operation: saveName }),
    (reply) => ({ ...reply, receiptHash: "a".repeat(64) }), (reply) => ({ ...reply, status: 200 }),
    () => { throw new Error(fault); }]) {
    const f = fixture({ consumeAck });
    const pending = await request(f);
    const result = await f.flow.callback(pending.url, pending.read);
    fixedResult(result, "failed");
    fixedResult(await f.flow.callback(pending.url, pending.read), "invalid");
    assert.deepEqual(f.operations, [consumeName]);
    assert.deepEqual(f.expired, []);
    noSecrets({ result, logs }, [pending.cookie.value, f.inputs[0].args.p_receipt_hash]);
  }
  assert.equal(logs.length, 0);
});

test("the verified consume expires only its cookie even if membership, approval, target or transport changes before exchange", async () => {
  for (const mutate of [(c) => { c.access = { allowed: false }; }, (c) => { c.app.clientSecret = fault; },
    (c) => { c.target = null; }, (c) => { c.target.approvalGeneration += 1; },
    (c) => { c.target.accountId = "fixture-account-other"; }, (c) => { c.target.expectedRevision += 1; },
    (c) => { c.transport = { ...c.transport, call: async () => { throw new Error(fault); } }; }]) {
    const f = fixture({ consumeAck: (reply, control) => { mutate(control); return reply; } });
    const pending = await request(f);
    fixedResult(await f.flow.callback(pending.url, pending.read), "failed");
    assert.deepEqual(f.operations, [consumeName, "expire"]);
    assert.deepEqual(f.expired, [pending.cookie.name]);
  }
});

test("changed approval, membership, app, account, revision or state expiry during exchange prevents any save", async () => {
  for (const mutate of [(c) => { c.target = null; }, (c) => { c.target.approvalGeneration += 1; },
    (c) => { c.target.expectedRevision += 1; }, (c) => { c.target.accountId = "fixture-account-other"; },
    (c) => { c.app.keyGeneration += 1; }, (c) => { c.access = { allowed: true, memberId: otherMember }; },
    (c) => { c.at = now + 600_000; }]) {
    const f = fixture({ exchange: (input, control) => { mutate(control); return confirmed(input); } });
    const pending = await request(f);
    fixedResult(await f.flow.callback(pending.url, pending.read), "failed");
    assert.deepEqual(f.operations, [consumeName, "expire", "exchange"]);
  }
});

test("marker envelopes, exchange loss, mismatched authority, expired tokens and partial scopes never save", async () => {
  const invalid = [undefined, { accountId: "fixture-account-other" }, { approvalGeneration: 8 }, { expectedRevision: 1 },
    { memberId: otherMember }, { mode: "production" }, { keyGeneration: 4 }, { accessExpiresAtMs: now },
    { refreshExpiresAtMs: now }, { accessToken: "fixture-box:v1:access" }, { refreshToken: "Token\nValue" }];
  const exchanges = [
    ...invalid.map((patch) => [(input) => patch ? { ...confirmed(input), ...patch } : undefined, "failed"]),
    [(input) => ({ ...confirmed(input), scopes: ["video.upload"] }), "scope_rejected"],
    [(input) => ({ ...confirmed(input), scopes: ["video.upload", "video.upload"] }), "scope_rejected"],
    [(input) => ({ ...confirmed(input), accessBox: "fixture-box:v1:access", refreshBox: "fixture-box:v1:refresh" }), "failed"],
    [() => { throw new Error(fault); }, "failed"],
  ];
  for (const [exchange, kind] of exchanges) {
    const f = fixture({ exchange });
    const pending = await request(f);
    const result = await f.flow.callback(pending.url, pending.read);
    fixedResult(result, kind);
    assert.deepEqual(f.operations, [consumeName, "expire", "exchange"]);
    noSecrets(result);
  }
});

test("save needs its own exact commit acknowledgement and a replay never uses the existing row as success", async () => {
  for (const saveAck of [() => undefined, (reply) => ({ ...reply, data: false }),
    (reply) => ({ ...reply, operation: consumeName }), (reply) => ({ ...reply, completion: "rolled_back" }),
    (reply) => ({ ...reply, receiptHash: "b".repeat(64) }), () => { throw new Error(fault); }]) {
    const f = fixture({ saveAck });
    const pending = await request(f);
    const result = await f.flow.callback(pending.url, pending.read);
    fixedResult(result, "failed");
    fixedResult(await f.flow.callback(pending.url, pending.read), "invalid");
    assert.deepEqual(f.operations, [consumeName, "expire", "exchange", saveName]);
    assert.deepEqual(f.expired, [pending.cookie.name]);
    assert.equal(f.writes.length, 1);
    noSecrets(result, [f.writes[0].p_receipt]);
  }
});

test("concurrent callbacks for the same state get one consume winner, one exchange and one save", { timeout: 5000 }, async () => {
  const bothLoaded = deferred();
  const release = deferred();
  let loads = 0;
  const f = fixture({ async afterLoad() {
    if (++loads === 2) bothLoaded.resolve();
    await release.promise;
  } });
  const pending = await request(f);
  const first = f.flow.callback(pending.url, pending.read);
  const second = f.flow.callback(pending.url, pending.read);
  await bothLoaded.promise;
  release.resolve();
  const results = await Promise.all([first, second]);
  assert.deepEqual(results.map(({ kind }) => kind).sort(), ["exchanged", "failed"]);
  assert.equal(f.operations.filter((operation) => operation === consumeName).length, 2);
  assert.equal(f.operations.filter((operation) => operation === "exchange").length, 1);
  assert.equal(f.operations.filter((operation) => operation === saveName).length, 1);
  assert.deepEqual(f.expired, [pending.cookie.name]);
});

test("the existing in-memory HTTP wrapper keeps fixed headers and expires only the matched tab after confirmed consumption", async () => {
  for (const loseConsume of [true, false]) {
    const f = fixture(loseConsume ? { consumeAck: () => undefined } : { saveAck: () => undefined });
    const start = await f.http.start(new Request(TIKTOK_SANDBOX_ORIGIN + "/api/tiktok/start", {
      method: "POST", headers: { Origin: TIKTOK_SANDBOX_ORIGIN },
    }));
    assert.equal(start.status, 303);
    const ownCookie = start.headers.get("Set-Cookie").split(";")[0];
    const [name, nonce] = ownCookie.split("=");
    const otherCookie = "__Host-aif-tiktok-" + "c".repeat(64);
    const callback = await f.http.callback(new Request(redirectUrl(start.headers.get("Location")), {
      headers: { Cookie: `${otherCookie}=unrelated; ${ownCookie}` },
    }));
    assert.equal(callback.status, 303);
    assert.equal(callback.headers.get("location"), TIKTOK_SANDBOX_ORIGIN + "/");
    assert.equal(callback.headers.get("cache-control"), "no-store");
    assert.equal(callback.headers.get("referrer-policy"), "no-referrer");
    assert.equal(callback.headers.get("set-cookie"), loseConsume ? null :
      `${name}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`);
    assert.equal(await callback.text(), "");
    noSecrets(Array.from(callback.headers), [nonce, otherCookie]);
  }
});
