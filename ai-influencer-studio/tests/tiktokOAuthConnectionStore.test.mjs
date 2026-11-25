import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { register } from "node:module";
import test, { mock } from "node:test";

register("data:text/javascript," + encodeURIComponent(
  'export function resolve(s, c, next) { if (s === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true }; if ((c.parentURL ?? "").endsWith("/lib/tiktok/connectionStore.ts") && s === "./config") return next("./config.ts", c); return next(s, c); }',
));
const { createTikTokConnectionStore } = await import("../src/lib/tiktok/connectionStore.ts");
const { TIKTOK_CALLBACK_URI } = await import("../src/lib/tiktok/config.ts");

const binding = {
  memberId: "11111111-1111-4111-8111-111111111111", mode: "sandbox",
  keyGeneration: 3, accountId: "fixture-account-primary", expectedRevision: 2,
};
const otherMember = "22222222-2222-4222-8222-222222222222";
const otherAccount = "fixture-account-other";
const stateHash = "a".repeat(64);
const nonceHash = "b".repeat(64);
const now = 1_795_636_800_000;
const state = {
  memberId: binding.memberId, mode: binding.mode, keyGeneration: binding.keyGeneration, stateHash,
  browserNonceHash: nonceHash, callbackUri: TIKTOK_CALLBACK_URI, expiresAt: now + 60_000, consumedAt: null,
};
const grants = ["user.info.basic", "video.upload"];
const sealed = {
  ...binding, kind: "confirmed", accessBox: "fixture-box:v1:opaque-access", refreshBox: "fixture-box:v1:opaque-refresh",
  scopes: grants, accessExpiresAtMs: now + 120_000, refreshExpiresAtMs: now + 240_000,
};
const rawProviderValue = "synthetic-private-provider-value";
const privateFault = new Error(rawProviderValue);
const success = { ok: true };
const invalid = { ok: false, reason: "invalid" };
const used = { ok: false, reason: "already_attempted" };
const rejected = { ok: false, reason: "rejected" };
const uncertain = { ok: false, reason: "unconfirmed" };
const exception = { ok: false, reason: "exception" };

const HTTP = (data, status = 200, error = null) => ({ data, error, status });
const SQL = (data, completion = "committed", error = null) => ({ data, error, completion });
const hash = (value) => createHash("sha256").update(value).digest("hex");
const operations = (call) => call.mock.calls.map(({ arguments: args }) => args[0]);

function fixture(responses, options = {}) {
  const { kind = "postgrest", verified = binding } = options;
  const exchangeReply = Object.hasOwn(options, "exchangeReply") ? options.exchangeReply : sealed;
  const events = [];
  let index = 0;
  const call = mock.fn(async (name) => {
    events.push(name);
    const value = responses[index++];
    if (value instanceof Error) throw value;
    return value;
  });
  const exchange = mock.fn(async () => {
    events.push("exchange");
    if (exchangeReply instanceof Error) throw exchangeReply;
    return exchangeReply;
  });
  return { store: createTikTokConnectionStore(verified, { kind, call }), call, exchange, events };
}

function assertCommon(values, expected = binding) {
  assert.ok(values.p_user_id === expected.memberId && values.p_environment === expected.mode &&
    values.p_app_generation === expected.keyGeneration && values.p_account_id === expected.accountId &&
    values.p_expected_revision === expected.expectedRevision && values.p_state_hash === stateHash);
}

function assertReceipt(consume, save) {
  assert.ok(typeof consume.p_receipt_hash === "string" && /^[a-f0-9]{64}$/.test(consume.p_receipt_hash));
  assert.ok(typeof save.p_receipt === "string" && /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(save.p_receipt));
  assert.ok(hash(save.p_receipt) === consume.p_receipt_hash, "Save must use exactly the receipt committed by consume");
}

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

test("maps the accepted fixture function names, exact parameters and the same single-use receipt", async () => {
  const { store, call, exchange, events } = fixture([HTTP(true), HTTP(true)]);
  const outcome = await store.complete(state, exchange);
  assert.deepEqual(outcome, success);
  assert.deepEqual(Object.keys(store), ["complete"]);
  assert.deepEqual(events, ["consume_with_receipt", "exchange", "save_connection"]);
  const [, consume] = call.mock.calls[0].arguments;
  const [, save] = call.mock.calls[1].arguments;
  assert.deepEqual(Object.keys(consume).sort(), [
    "p_account_id", "p_app_generation", "p_browser_nonce_hash", "p_callback_uri", "p_environment",
    "p_expected_expiry_ms", "p_expected_revision", "p_receipt_hash", "p_state_hash", "p_user_id",
  ]);
  assert.deepEqual(Object.keys(save).sort(), [
    "p_access_box", "p_access_expires_at_ms", "p_account_id", "p_app_generation", "p_environment",
    "p_expected_revision", "p_receipt", "p_refresh_box", "p_refresh_expires_at_ms", "p_scopes", "p_state_hash", "p_user_id",
  ]);
  assertCommon(consume);
  assertCommon(save);
  assertReceipt(consume, save);
  assert.ok(consume.p_browser_nonce_hash === nonceHash && consume.p_callback_uri === TIKTOK_CALLBACK_URI &&
    consume.p_expected_expiry_ms === state.expiresAt);
  assert.ok(save.p_access_box === sealed.accessBox && save.p_refresh_box === sealed.refreshBox &&
    save.p_access_expires_at_ms === sealed.accessExpiresAtMs && save.p_refresh_expires_at_ms === sealed.refreshExpiresAtMs);
  assert.deepEqual(save.p_scopes, grants);
  assert.deepEqual(exchange.mock.calls[0].arguments, [binding]);
  assert.deepEqual(await store.complete(state, exchange), used);
  assert.deepEqual(operations(call), ["consume_with_receipt", "save_connection"]);
});

test("captures the verified binding and state fields before any injected callback can mutate their sources", async () => {
  const input = { ...binding };
  const row = { ...state };
  const call = mock.fn(async (name, args) => {
    assertCommon(args);
    if (name === "consume_with_receipt") {
      row.stateHash = "c".repeat(64);
      row.memberId = otherMember;
      args.p_state_hash = row.stateHash;
      args.p_user_id = otherMember;
      args.p_expected_revision = 99;
    }
    return HTTP(true);
  });
  const store = createTikTokConnectionStore(input, { kind: "postgrest", call });
  input.accountId = otherAccount;
  input.expectedRevision = 77;
  input.keyGeneration = 9;
  const exchange = mock.fn(async (verified) => {
    assert.deepEqual(verified, binding);
    verified.accountId = otherAccount;
    return sealed;
  });
  assert.deepEqual(await store.complete(row, exchange), success);
  assert.deepEqual(operations(call), ["consume_with_receipt", "save_connection"]);
});

test("bad server membership, sandbox, account, app generation or revision cannot invoke the transport", async () => {
  for (const verified of [
    null, { ...binding, memberId: "bad" }, { ...binding, mode: "production" },
    { ...binding, keyGeneration: 0 }, { ...binding, keyGeneration: 2 ** 53 }, { ...binding, accountId: "invalid" },
    { ...binding, expectedRevision: -1 }, { ...binding, expectedRevision: 0.5 },
    { ...binding, expectedRevision: "2" }, { ...binding, expectedRevision: Number.MAX_SAFE_INTEGER },
  ]) {
    const { store, call, exchange } = fixture([], { verified });
    assert.deepEqual(await store.complete(state, exchange), invalid);
    assert.equal(call.mock.callCount(), 0);
    assert.equal(exchange.mock.callCount(), 0);
  }
  const { store, call, exchange } = fixture([], { kind: "unknown" });
  assert.deepEqual(await store.complete(state, exchange), invalid);
  assert.equal(call.mock.callCount(), 0);
});

test("a wrong or already-consumed state cannot exchange, save or authorize a second call", async () => {
  for (const wrong of [
    null, { ...state, memberId: otherMember }, { ...state, mode: "production" }, { ...state, keyGeneration: 4 },
    { ...state, callbackUri: TIKTOK_CALLBACK_URI + "/" }, { ...state, stateHash: "invalid" },
    { ...state, browserNonceHash: "invalid" }, { ...state, expiresAt: 0 }, { ...state, expiresAt: 2 ** 53 },
    { ...state, consumedAt: now }, { ...state, consumedAt: undefined },
  ]) {
    const { store, call, exchange } = fixture([]);
    assert.deepEqual(await store.complete(wrong, exchange), invalid);
    assert.deepEqual(await store.complete(state, exchange), used);
    assert.equal(call.mock.callCount(), 0);
    assert.equal(exchange.mock.callCount(), 0);
  }
});

test("a pending consume acknowledgement blocks exchange and a parallel call to the request store", { timeout: 2000 }, async () => {
  const pending = deferred();
  const entered = deferred();
  const call = mock.fn(async (name) => {
    if (name === "consume_with_receipt") {
      entered.resolve();
      return pending.promise;
    }
    return HTTP(true);
  });
  const exchange = mock.fn(async () => sealed);
  const store = createTikTokConnectionStore(binding, { kind: "postgrest", call });
  const first = store.complete(state, exchange);
  await entered.promise;
  assert.equal(exchange.mock.callCount(), 0);
  assert.deepEqual(operations(call), ["consume_with_receipt"]);
  assert.deepEqual(await store.complete(state, exchange), used);
  assert.equal(exchange.mock.callCount(), 0);
  pending.resolve(HTTP(true));
  assert.deepEqual(await first, success);
  assert.equal(exchange.mock.callCount(), 1);
  assert.deepEqual(operations(call), ["consume_with_receipt", "save_connection"]);
});

const badHttp = [
  undefined, null, true, {}, HTTP(null), HTTP("true"), HTTP([true]), HTTP({ ok: true }),
  HTTP(true, 202), HTTP(true, 204), HTTP(true, 205), HTTP(true, 503), HTTP(true, 200.5), HTTP(true, "200"),
  HTTP(true, 200, privateFault), { data: true, status: 200 }, { data: true, error: null }, Object.create(HTTP(true)),
  SQL(true), { ...HTTP(true), completion: "committed" },
];

test("unconfirmed or rejected PostgREST consumption never exchanges, reads back or retries", async () => {
  for (const [response, expected] of [...badHttp.map((value) => [value, uncertain]), [HTTP(false), rejected], [privateFault, exception]]) {
    const { store, call, exchange } = fixture([response]);
    assert.deepEqual(await store.complete(state, exchange), expected);
    assert.deepEqual(await store.complete(state, exchange), used);
    assert.deepEqual(operations(call), ["consume_with_receipt"]);
    assert.equal(exchange.mock.callCount(), 0);
  }
});

const badSql = [
  undefined, null, true, SQL(null), SQL("true"), SQL({ ok: true }), SQL(true, "read"), SQL(true, "rolled-back"),
  { data: true, error: null }, { data: true, completion: "committed" }, SQL(true, "committed", privateFault),
  HTTP(true), { ...SQL(true), status: 200 }, Object.create(SQL(true)),
];

test("direct SQL consumption requires its own exact commit acknowledgement before exchange", async () => {
  for (const [response, expected] of [...badSql.map((value) => [value, uncertain]), [SQL(false), rejected], [privateFault, exception]]) {
    const { store, call, exchange } = fixture([response], { kind: "direct-sql" });
    assert.deepEqual(await store.complete(state, exchange), expected);
    assert.deepEqual(operations(call), ["consume_with_receipt"]);
    assert.equal(exchange.mock.callCount(), 0);
  }
});

test("direct SQL and revision boundaries use the same mapping after confirmed commit", async () => {
  for (const expectedRevision of [0, Number.MAX_SAFE_INTEGER - 1]) {
    const verified = { ...binding, expectedRevision };
    const exchangeReply = { ...sealed, expectedRevision, scopes: ["video.upload", "user.info.basic"] };
    const { store, call, exchange } = fixture([SQL(true), SQL(true)], { kind: "direct-sql", verified, exchangeReply });
    assert.deepEqual(await store.complete(state, exchange), success);
    const [, first] = call.mock.calls[0].arguments;
    const [, last] = call.mock.calls[1].arguments;
    assertCommon(first, verified);
    assertCommon(last, verified);
    assertReceipt(first, last);
    assert.deepEqual(last.p_scopes, grants);
  }
});

test("unknown exchange results and raw provider objects never start a storage call", async () => {
  for (const reply of [undefined, null, true, { ok: true }, { kind: "unconfirmed" }, { access_token: rawProviderValue },
    Object.create(sealed), privateFault]) {
    const { store, call, exchange } = fixture([HTTP(true)], { exchangeReply: reply });
    assert.deepEqual(await store.complete(state, exchange), reply === privateFault ? exception : uncertain);
    assert.deepEqual(await store.complete(state, exchange), used);
    assert.deepEqual(operations(call), ["consume_with_receipt"]);
    assert.equal(exchange.mock.callCount(), 1);
  }
});

test("mismatched member, app, account, revision or malformed sealed exchange metadata cannot be saved", async () => {
  for (const reply of [
    { ...sealed, memberId: otherMember }, { ...sealed, mode: "production" },
    { ...sealed, keyGeneration: 4 }, { ...sealed, accountId: otherAccount }, { ...sealed, expectedRevision: 3 },
    { ...sealed, accessBox: rawProviderValue }, { ...sealed, refreshBox: null }, { ...sealed, accessToken: rawProviderValue },
    { ...sealed, scopes: "user.info.basic,video.upload" }, { ...sealed, scopes: ["video.upload"] },
    { ...sealed, scopes: ["video.upload", "video.upload"] }, { ...sealed, scopes: [...grants, "video.publish"] },
    { ...sealed, accessExpiresAtMs: 0 }, { ...sealed, refreshExpiresAtMs: 2 ** 53 },
  ]) {
    const { store, call, exchange } = fixture([HTTP(true)], { exchangeReply: reply });
    assert.deepEqual(await store.complete(state, exchange), invalid);
    assert.deepEqual(operations(call), ["consume_with_receipt"]);
    assert.equal(exchange.mock.callCount(), 1);
  }
});

test("PostgREST save only reports exact success and response loss cannot be recovered or retried", async () => {
  for (const [response, expected] of [...badHttp.map((value) => [value, uncertain]), [HTTP(false), rejected], [privateFault, exception]]) {
    const { store, call, exchange, events } = fixture([HTTP(true), response, HTTP(true)]);
    assert.deepEqual(await store.complete(state, exchange), expected);
    assert.deepEqual(await store.complete(state, exchange), used);
    assert.deepEqual(events, ["consume_with_receipt", "exchange", "save_connection"]);
    assert.equal(call.mock.callCount(), 2);
  }
});

test("direct SQL save requires the actual commit result and rejects an HTTP or unconfirmed reply", async () => {
  for (const [response, expected] of [...badSql.map((value) => [value, uncertain]), [SQL(false), rejected], [privateFault, exception]]) {
    const { store, call, exchange } = fixture([SQL(true), response], { kind: "direct-sql" });
    assert.deepEqual(await store.complete(state, exchange), expected);
    assert.deepEqual(await store.complete(state, exchange), used);
    assert.deepEqual(operations(call), ["consume_with_receipt", "save_connection"]);
    assert.equal(exchange.mock.callCount(), 1);
  }
});

test("verification at save can reject a withdrawn approval or changed target without another operation", async () => {
  let approved = true;
  const call = mock.fn(async (name, args) => {
    assertCommon(args);
    return HTTP(approved);
  });
  const store = createTikTokConnectionStore(binding, { kind: "postgrest", call });
  const exchange = mock.fn(async () => { approved = false; return sealed; });
  assert.deepEqual(await store.complete(state, exchange), rejected);
  assert.deepEqual(await store.complete(state, exchange), used);
  assert.deepEqual(operations(call), ["consume_with_receipt", "save_connection"]);
  assert.equal(exchange.mock.callCount(), 1);
});

test("competing request stores rely on the single consuming winner and create independent receipt digests", async () => {
  const waiting = deferred();
  let winningDigest;
  const digests = [];
  const call = mock.fn(async (name, args) => {
    if (name === "consume_with_receipt") {
      digests.push(args.p_receipt_hash);
      if (winningDigest !== undefined) return HTTP(false);
      winningDigest = args.p_receipt_hash;
      return waiting.promise;
    }
    assert.ok(hash(args.p_receipt) === winningDigest, "A losing receipt reached save");
    return HTTP(true);
  });
  const transport = { kind: "postgrest", call };
  const first = createTikTokConnectionStore(binding, transport);
  const second = createTikTokConnectionStore(binding, transport);
  const exchange = mock.fn(async () => sealed);
  const pending = first.complete(state, exchange);
  assert.deepEqual(await second.complete(state, exchange), rejected);
  assert.equal(exchange.mock.callCount(), 0);
  waiting.resolve(HTTP(true));
  assert.deepEqual(await pending, success);
  assert.equal(new Set(digests).size, 2);
  assert.deepEqual(operations(call), ["consume_with_receipt", "consume_with_receipt", "save_connection"]);
  assert.equal(exchange.mock.callCount(), 1);
});

test("a new request store cannot recover an earlier lost acknowledgement by replaying the state", async () => {
  for (const lost of ["consume", "save"]) {
    let consumed = false;
    let saved = false;
    const call = mock.fn(async (name) => {
      if (name === "consume_with_receipt") {
        if (consumed) return HTTP(false);
        consumed = true;
        return lost === "consume" ? undefined : HTTP(true);
      }
      assert.equal(name, "save_connection");
      saved = true;
      return undefined;
    });
    const transport = { kind: "postgrest", call };
    const exchange = mock.fn(async () => sealed);
    assert.deepEqual(await createTikTokConnectionStore(binding, transport).complete(state, exchange), uncertain);
    assert.deepEqual(await createTikTokConnectionStore(binding, transport).complete(state, exchange), rejected);
    assert.equal(saved, lost === "save");
    assert.equal(exchange.mock.callCount(), lost === "save" ? 1 : 0);
    const expected = lost === "save" ? ["consume_with_receipt", "save_connection", "consume_with_receipt"] :
      ["consume_with_receipt", "consume_with_receipt"];
    assert.deepEqual(operations(call), expected);
  }
});

test("public outcomes and logging never carry the receipt, sealed fixture values or provider errors", async (t) => {
  const logs = ["log", "debug", "info", "warn", "error"].map((name) => t.mock.method(console, name, () => {}));
  const { store, call, exchange } = fixture([HTTP(true), privateFault]);
  const outcome = await store.complete(state, exchange);
  assert.deepEqual(outcome, exception);
  const [, args] = call.mock.calls[1].arguments;
  const safe = JSON.stringify(outcome);
  for (const value of [args.p_receipt, sealed.accessBox, sealed.refreshBox, rawProviderValue, binding.accountId]) {
    assert.ok(!safe.includes(value), "Private data reached the public result");
  }
  for (const log of logs) assert.equal(log.mock.callCount(), 0);
});
