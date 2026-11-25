import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { register } from "node:module";
import test, { mock } from "node:test";

register("data:text/javascript," + encodeURIComponent(
  'export function resolve(specifier, context, next) { if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true }; return next(specifier, context); }',
));

const { createTikTokCredentialStore } = await import("../src/lib/tiktok/credentialStore.ts");
const { createTikTokCredentialCrypto } = await import("../src/lib/tiktok/credentials.ts");

const memberId = "11111111-1111-4111-8111-111111111111";
const otherMember = "22222222-2222-4222-8222-222222222222";
const scope = { memberId, mode: "sandbox" };
const identity = { p_user_id: memberId, p_environment: "sandbox" };
const KEY = "tiktok_sandbox_client_key";
const SECRET = "tiktok_sandbox_client_secret";
const generationRow = { generation: 3, enabled: true };
const credentials = { clientKey: "synthetic-store-key", clientSecret: "synthetic-store-secret" };
const privateError = new Error("synthetic-private-transport-failure");
const crypto = createTikTokCredentialCrypto({
  encryptionKey: randomBytes(32).toString("base64"),
  fingerprintKey: randomBytes(32).toString("base64"),
});
assert.ok(crypto, "Fixture crypto initialization failed");

const noWrite = { ok: false, reason: "invalid" };
const unconfirmed = { ok: false, reason: "unconfirmed" };
const rejected = { ok: false, reason: "rejected" };
const exception = { ok: false, reason: "exception" };

const http = (data, status = 200, error = null) => ({ data, status, error });
const sql = (data, completion = "read", error = null) => ({ data, completion, error });
const operations = (call) => call.mock.calls.map(({ arguments: args }) => args[0]);

function fixture(responses, { kind = "postgrest", member = scope, module = crypto } = {}) {
  let current = 0;
  const call = mock.fn(async () => {
    const value = responses[current++];
    if (value instanceof Error) throw value;
    return value;
  });
  return { store: createTikTokCredentialStore(member, { kind, call }, module), call };
}

function sealedAt(keyGeneration, member = scope, pair = credentials) {
  const result = crypto.sealPair({ ...member, keyGeneration }, pair);
  assert.ok(result, "Fixture pair could not be sealed");
  return result;
}

function rowFor(sealed) {
  return { client_key_box: sealed.boxes[KEY], client_secret_box: sealed.boxes[SECRET] };
}

function isFixturePair(value, generation) {
  return value?.clientKey === credentials.clientKey && value.clientSecret === credentials.clientSecret &&
    (generation === undefined || value.keyGeneration === generation);
}

function assertWriteScope(call, expectedGeneration) {
  const args = call.mock.calls[1].arguments[1];
  assert.deepEqual(Object.keys(args).sort(), [
    "p_client_key_box", "p_client_secret_box", "p_environment", "p_expected_generation", "p_fingerprint", "p_user_id",
  ]);
  assert.equal(args.p_user_id, memberId);
  assert.equal(args.p_environment, "sandbox");
  assert.equal(args.p_expected_generation, expectedGeneration);
  return args;
}

test("fixed server scope cannot be changed by caller input, transport arguments or a mutated scope object", async () => {
  const mutable = { ...scope };
  const call = mock.fn(async (name, args) => {
    assert.ok(args.p_user_id === memberId && args.p_environment === "sandbox", "Unbound RPC identity");
    args.p_user_id = otherMember;
    args.p_environment = "production";
    return http(name === "get_app_generation" ? [] : true);
  });
  const store = createTikTokCredentialStore(mutable, { kind: "postgrest", call }, crypto);
  mutable.memberId = otherMember;
  mutable.mode = "production";
  assert.deepEqual(await store.getStatus(), { registered: false });
  assert.deepEqual(await store.register({
    ...credentials, memberId: otherMember, mode: "production", keyGeneration: 900, expectedGeneration: 900,
  }), { ok: true });
  assert.deepEqual(operations(call), ["get_app_generation", "get_app_generation", "set_app_pair"]);
});

test("rejects invalid member scope, sandbox mode or transport before invoking any method", async () => {
  for (const member of [null, {}, { ...scope, mode: "production" }, { ...scope, memberId: memberId + "\n" }]) {
    const { store, call } = fixture([], { member });
    assert.equal(await store.getStatus(), null);
    assert.equal(await store.loadAppPair(), null);
    assert.deepEqual(await store.register(credentials), noWrite);
    assert.deepEqual(await store.disable(), noWrite);
    assert.equal(call.mock.callCount(), 0);
  }
  const { store, call } = fixture([], { kind: "unknown" });
  assert.equal(await store.getStatus(), null);
  assert.deepEqual(await store.register(credentials), noWrite);
  assert.equal(call.mock.callCount(), 0);
});

test("public status returns just registration state from a confirmed zero or one exact generation row", async () => {
  for (const [rows, registered] of [[[], false], [[generationRow], true],
    [[{ generation: "9007199254740991", enabled: false }], false]]) {
    const { store, call } = fixture([http(rows)]);
    assert.deepEqual(await store.getStatus(), { registered });
    assert.deepEqual(operations(call), ["get_app_generation"]);
    assert.deepEqual(call.mock.calls[0].arguments[1], identity);
  }
});

test("ambiguous read results are neither an unregistered status nor permission to attempt a write", async () => {
  const rows = [generationRow];
  const wrongGenerations = [null, 0, -1, 1.5, Infinity, 2 ** 53, "03", " 3", "3e0", "9007199254740992"];
  const badReads = [
    null, [generationRow], { data: [] }, http(rows, 503), http(rows, 204), http(rows, "200"), http(rows, 200, privateError),
    http(null), http(generationRow), http([null]), http([generationRow, generationRow]), http([Object.create(generationRow)]),
    http([{ ...generationRow, enabled: "true" }]), http([{ ...generationRow, unexpected: true }]),
    ...wrongGenerations.map((generation) => http([{ generation, enabled: true }])),
  ];
  for (const response of badReads) {
    const { store, call } = fixture([response, response, response, response]);
    assert.equal(await store.getStatus(), null);
    assert.ok(await store.loadAppPair() === null, "Invalid read supplied a pair");
    assert.deepEqual(await store.register(credentials), unconfirmed);
    assert.deepEqual(await store.disable(), unconfirmed);
    assert.deepEqual(operations(call), Array(4).fill("get_app_generation"));
  }
});

test("initial and existing registrations bind both sealed rows to the verified next generation", async () => {
  const previousMaximum = Number.MAX_SAFE_INTEGER - 1;
  for (const [rowSet, expected] of [[[], 0], [[{ generation: "3", enabled: false }], 3],
    [[{ generation: String(previousMaximum), enabled: true }], previousMaximum]]) {
    const { store, call } = fixture([http(rowSet), http(true)]);
    assert.deepEqual(await store.register(credentials), { ok: true });
    assert.deepEqual(operations(call), ["get_app_generation", "set_app_pair"]);
    const args = assertWriteScope(call, expected);
    const boxes = { [KEY]: args.p_client_key_box, [SECRET]: args.p_client_secret_box };
    const next = expected + 1;
    assert.ok(isFixturePair(crypto.openPair({ ...scope, keyGeneration: next }, boxes)), "Next generation did not open");
    assert.ok(crypto.openPair({ ...scope, keyGeneration: expected }, boxes) === null, "Old generation opened new pair");
    assert.ok(crypto.openPair({ ...scope, memberId: otherMember, keyGeneration: next }, boxes) === null, "Other member opened pair");
    assert.ok(args.p_fingerprint === sealedAt(next).fingerprint, "Write fingerprint differs from the actual crypto module");
    const serialized = JSON.stringify(args);
    assert.ok(!serialized.includes(credentials.clientKey) && !serialized.includes(credentials.clientSecret), "RPC contained plaintext");
  }
});

test("invalid registration cannot become a disable and the maximum generation has no write effects", async () => {
  for (const invalid of [null, {}, { ...credentials, clientKey: null }, { ...credentials, clientSecret: " " }]) {
    const { store, call } = fixture([http([generationRow])]);
    assert.deepEqual(await store.register(invalid), noWrite);
    assert.deepEqual(operations(call), ["get_app_generation"]);
  }
  const { store, call } = fixture([
    http([{ generation: Number.MAX_SAFE_INTEGER, enabled: true }]),
    http([{ generation: String(Number.MAX_SAFE_INTEGER), enabled: false }]),
  ]);
  assert.deepEqual(await store.register(credentials), noWrite);
  assert.deepEqual(await store.disable(), noWrite);
  assert.deepEqual(operations(call), ["get_app_generation", "get_app_generation"]);
});

test("explicit disable looks up the trusted generation and sends exactly three null values", async () => {
  for (const [rows, expected] of [[[], 0], [[generationRow], 3], [[{ generation: 4, enabled: false }], 4]]) {
    const { store, call } = fixture([http(rows), http(true)], { module: null });
    assert.deepEqual(await store.register(credentials), noWrite);
    assert.ok(await store.loadAppPair() === null, "Missing crypto returned a pair");
    assert.deepEqual(await store.disable(), { ok: true });
    assert.deepEqual(operations(call), ["get_app_generation", "set_app_pair"]);
    const args = assertWriteScope(call, expected);
    assert.deepEqual([args.p_client_key_box, args.p_client_secret_box, args.p_fingerprint], [null, null, null]);
  }
});

test("server pair lookup pins the active generation and only returns the two authenticated values", async () => {
  const row = rowFor(sealedAt(3));
  const { store, call } = fixture([http([{ ...generationRow, generation: "3" }]), http([row])]);
  const result = await store.loadAppPair(3);
  assert.ok(isFixturePair(result, 3), "Expected authenticated server pair");
  assert.deepEqual(Object.keys(result).sort(), ["clientKey", "clientSecret", "keyGeneration"]);
  assert.deepEqual(operations(call), ["get_app_generation", "get_app_pair"]);
  assert.deepEqual(call.mock.calls[1].arguments[1], { ...identity, p_generation: 3 });
});

test("inactive, absent or changed generations end without looking up a pair or retrying", async () => {
  const { store, call } = fixture([http([]), http([{ ...generationRow, enabled: false }]), http([{ ...generationRow, generation: 4 }])]);
  for (const invalid of [0, -1, "3", Number.MAX_SAFE_INTEGER + 1]) {
    assert.ok(await store.loadAppPair(invalid) === null);
  }
  assert.equal(call.mock.callCount(), 0);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    assert.ok(await store.loadAppPair(3) === null);
  }
  assert.deepEqual(operations(call), Array(3).fill("get_app_generation"));
});

test("a missing, duplicated, malformed, stale, mixed or swapped pair returns no server values", async () => {
  const row = rowFor(sealedAt(3));
  const sameScopeDifferentPair = rowFor(sealedAt(3));
  const replies = [
    http([]), http([row, row]), http([null]), http(row), http([Object.create(row)]),
    http([{ client_key_box: row.client_key_box }]), http([{ ...row, client_secret_box: null }]),
    http([{ ...row, unexpected: true }]), http([rowFor(sealedAt(4))]), http([rowFor(sealedAt(3, { ...scope, memberId: otherMember }))]),
    http([{ ...row, client_secret_box: sameScopeDifferentPair.client_secret_box }]),
    http([{ client_key_box: row.client_secret_box, client_secret_box: row.client_key_box }]),
    http([row], 500), { data: [row], error: null }, privateError,
  ];
  for (const response of replies) {
    const { store, call } = fixture([http([generationRow]), response]);
    assert.ok(await store.loadAppPair() === null, "Rejected rows supplied a server pair");
    assert.deepEqual(operations(call), ["get_app_generation", "get_app_pair"]);
  }
});

test("PostgREST writes require original HTTP status, explicit null error and an exact boolean", async () => {
  for (const [response, expected] of [
    [http(true), { ok: true }], [http(false), rejected],
    [undefined, unconfirmed], [true, unconfirmed], [http("true"), unconfirmed], [http([true]), unconfirmed],
    [{ data: true, status: 200 }, unconfirmed], [{ data: true, error: null }, unconfirmed],
    [http(true, 202), unconfirmed], [http(true, 204), unconfirmed], [http(true, 205), unconfirmed],
    [http(true, 500), unconfirmed], [http(true, 200.5), unconfirmed], [http(true, "200"), unconfirmed],
    [http(true, 200, privateError), unconfirmed], [sql(true, "committed"), unconfirmed],
    [{ ...http(true), completion: "committed" }, unconfirmed],
    [Object.create(http(true)), unconfirmed], [privateError, exception],
  ]) {
    const { store, call } = fixture([http([generationRow]), response]);
    assert.deepEqual(await store.register(credentials), expected);
    assert.deepEqual(operations(call), ["get_app_generation", "set_app_pair"]);
  }
});

test("direct SQL writes require explicit commit acknowledgement and cannot inherit HTTP success", async () => {
  for (const [response, expected] of [
    [sql(true, "committed"), { ok: true }], [sql(false, "committed"), rejected],
    [sql(true, "read"), unconfirmed], [sql(false, "rolled-back"), unconfirmed],
    [sql("true", "committed"), unconfirmed], [sql(true, "committed", privateError), unconfirmed],
    [{ data: true, error: null }, unconfirmed], [{ data: true, completion: "committed" }, unconfirmed],
    [http(true), unconfirmed], [{ ...sql(true, "committed"), status: 200 }, unconfirmed],
    [privateError, exception],
  ]) {
    const { store, call } = fixture([sql([generationRow]), response], { kind: "direct-sql" });
    assert.deepEqual(await store.disable(), expected);
    assert.deepEqual(operations(call), ["get_app_generation", "set_app_pair"]);
    const args = assertWriteScope(call, 3);
    assert.deepEqual([args.p_client_key_box, args.p_client_secret_box, args.p_fingerprint], [null, null, null]);
  }
});

test("direct SQL reads accept confirmed reads only and use the same authenticated pair mapping", async () => {
  const row = rowFor(sealedAt(3));
  const { store, call } = fixture([sql([generationRow]), sql([row])], { kind: "direct-sql" });
  assert.ok(isFixturePair(await store.loadAppPair(3), 3), "Direct SQL read did not return an authenticated pair");
  assert.deepEqual(operations(call), ["get_app_generation", "get_app_pair"]);
  for (const bad of [http([]), sql([], "committed"), sql([], "pending"), { error: null, data: [] }]) {
    const invalid = fixture([bad, bad], { kind: "direct-sql" });
    assert.deepEqual(await invalid.store.register(credentials), unconfirmed);
    assert.equal(await invalid.store.getStatus(), null);
    assert.deepEqual(operations(invalid.call), ["get_app_generation", "get_app_generation"]);
  }
});

test("errors, ciphertext and fixture secrets are not logged or returned through public outcomes", async (t) => {
  const outputs = ["log", "info", "debug", "warn", "error"].map((method) => t.mock.method(console, method, () => {}));
  const { store, call } = fixture([privateError, privateError, privateError, http([generationRow]), privateError]);
  assert.equal(await store.getStatus(), null);
  assert.ok(await store.loadAppPair() === null);
  assert.deepEqual(await store.register(credentials), exception);
  assert.deepEqual(await store.disable(), exception);
  assert.deepEqual(operations(call), [...Array(4).fill("get_app_generation"), "set_app_pair"]);
  for (const output of outputs) assert.equal(output.mock.callCount(), 0);
});
