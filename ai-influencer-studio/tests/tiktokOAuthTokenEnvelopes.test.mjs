import assert from "node:assert/strict";
import { createDecipheriv, randomBytes } from "node:crypto";
import { register } from "node:module";
import test from "node:test";

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier === "./config" && (context.parentURL ?? "").endsWith("/lib/tiktok/tokenEnvelopes.ts")) {
      return next("./config.ts", context);
    }
    return next(specifier, context);
  }
`));
const { createTikTokTokenEnvelopes } = await import("../src/lib/tiktok/tokenEnvelopes.ts");
const { createTikTokCredentialCrypto } = await import("../src/lib/tiktok/credentials.ts");

const time = 1_795_636_800_000;
const scopes = ["user.info.basic", "video.upload"];
const binding = {
  memberId: "11111111-1111-4111-8111-111111111111", mode: "sandbox", keyGeneration: 3,
  accountId: "fixture-account-primary", revision: 2, approvalGeneration: 7, scopes,
  accessExpiresAtMs: time + 10_000, refreshExpiresAtMs: time + 20_000,
};
const tokens = { accessToken: "synthetic-access-token-never-returned", refreshToken: "synthetic-refresh-token-never-returned" };
const fixtureKey = () => randomBytes(32).toString("base64");
const keys = { keyId: "synthetic-tokens-01", tokenKey: fixtureKey() };
const prefix = `token-box:v1:${keys.keyId}:`;
const proof = "synthetic-private-receipt-never-returned";

function fixture(key = keys) {
  const envelopes = createTikTokTokenEnvelopes(key);
  assert.ok(envelopes);
  return envelopes;
}

function seal(envelopes, scope = binding, values = tokens) {
  const boxes = envelopes.sealPair(scope, values, time);
  assert.ok(boxes);
  return boxes;
}

function bytesOf(box) {
  assert.ok(box.startsWith(prefix));
  return Buffer.from(box.slice(prefix.length), "base64url");
}

const boxOf = (bytes) => prefix + bytes.toString("base64url");

function independentFrame(fields) {
  return Buffer.concat(fields.map((field) => {
    const bytes = Buffer.from(field);
    const framed = Buffer.alloc(4 + bytes.length);
    framed.writeUInt32BE(bytes.length, 0);
    bytes.copy(framed, 4);
    return framed;
  }));
}

function reader({ current = () => binding, now = () => time, accept = async () => true } = {}) {
  const lookups = [];
  let uses = 0;
  return {
    lookups,
    get uses() { return uses; },
    deps: {
      async loadActiveBinding(scope) {
        lookups.push(scope);
        return current(lookups.length);
      },
      now,
      async consume(token) {
        uses += 1;
        return accept(token);
      },
    },
  };
}

async function refused(envelopes, boxes, { scope = binding, purpose = "access", ...options } = {}) {
  const read = reader({ current: () => scope, ...options });
  assert.equal(await envelopes.useToken(scope, boxes, purpose, read.deps), false);
  assert.equal(read.uses, 0);
  return read;
}

test("seals both purposes with independently verifiable AES-256-GCM and returns one value only to the consumer", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes, { ...binding, scopes: [...scopes].reverse() });
  assert.deepEqual(Object.keys(boxes), ["accessBox", "refreshBox"]);
  for (const purpose of ["access", "refresh"]) {
    const expected = tokens[`${purpose}Token`];
    const row = bytesOf(boxes[`${purpose}Box`]);
    const decoder = createDecipheriv("aes-256-gcm", Buffer.from(keys.tokenKey, "base64"), row.subarray(16, 28), { authTagLength: 16 });
    decoder.setAuthTag(row.subarray(28, 44));
    decoder.setAAD(independentFrame([
      "aif:tiktok:token:v1", keys.keyId, binding.memberId, "sandbox", "3", binding.accountId, "2", "7",
      String(binding.accessExpiresAtMs), String(binding.refreshExpiresAtMs), ...scopes, purpose, row.subarray(0, 16),
    ]));
    assert.equal(Buffer.concat([decoder.update(row.subarray(44)), decoder.final()]).toString("utf8") === expected, true);
    const read = reader({ accept: async (...values) => values.length === 1 && values[0] === expected });
    assert.equal(await envelopes.useToken(binding, boxes, purpose, read.deps), true);
    assert.equal(read.uses, 1);
    assert.deepEqual(read.lookups, Array.from({ length: 2 }, () => ({ memberId: binding.memberId, mode: "sandbox" })));
  }
  assert.equal(JSON.stringify(boxes).includes(tokens.accessToken) || JSON.stringify(boxes).includes(tokens.refreshToken), false);
});

test("each seal shares a fresh pair ID and produces independent nonces", () => {
  const envelopes = fixture();
  const rows = [seal(envelopes), seal(envelopes)].map(({ accessBox, refreshBox }) => [bytesOf(accessBox), bytesOf(refreshBox)]);
  for (const [access, refresh] of rows) assert.ok(access.subarray(0, 16).equals(refresh.subarray(0, 16)));
  assert.equal(rows[0][0].subarray(0, 16).equals(rows[1][0].subarray(0, 16)), false);
  assert.equal(new Set(rows.flat().map((row) => row.subarray(16, 28).toString("hex"))).size, 4);
});

test("accepts only a canonical injected token key and authenticates the selected key ID", async () => {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const noncanonical = keys.tokenKey.slice(0, -2) + alphabet[alphabet.indexOf(keys.tokenKey.at(-2)) + 1] + "=";
  for (const key of [undefined, null, {}, { keyId: keys.keyId, encryptionKey: fixtureKey() },
    { ...keys, keyId: "bad:id" }, { ...keys, keyId: "x".repeat(33) },
    { ...keys, tokenKey: fixtureKey().slice(0, -1) }, { ...keys, tokenKey: noncanonical }]) {
    assert.equal(createTikTokTokenEnvelopes(key) === null, true);
  }
  const boxes = seal(fixture());
  await refused(fixture({ ...keys, tokenKey: fixtureKey() }), boxes);
  const other = fixture({ ...keys, keyId: "synthetic-tokens-02" });
  await refused(other, boxes);
  const relabeled = Object.fromEntries(Object.entries(boxes).map(([field, value]) =>
    [field, value.replace(keys.keyId, "synthetic-tokens-02")]));
  await refused(other, relabeled);
});

test("keeps direct app credential boxes and synthetic SQL markers outside the token format", async () => {
  const app = createTikTokCredentialCrypto({ encryptionKey: fixtureKey(), fingerprintKey: fixtureKey() });
  assert.ok(app);
  const sealed = app.sealPair(binding, { clientKey: "synthetic-app-key", clientSecret: "synthetic-app-secret" });
  assert.ok(sealed);
  const envelopes = fixture();
  const boxes = seal(envelopes);
  await refused(envelopes, { accessBox: sealed.boxes.tiktok_sandbox_client_key, refreshBox: sealed.boxes.tiktok_sandbox_client_secret });
  await refused(envelopes, { ...boxes, accessBox: "fixture-box:v1:access-marker" });
  assert.equal(app.openPair(binding, {
    tiktok_sandbox_client_key: boxes.accessBox, tiktok_sandbox_client_secret: boxes.refreshBox,
  }) === null, true);
});

test("both tokens must authenticate within their original pair and purpose", async () => {
  const envelopes = fixture();
  const first = seal(envelopes);
  const second = seal(envelopes);
  const adoptedHeader = bytesOf(second.refreshBox);
  bytesOf(first.accessBox).copy(adoptedHeader, 0, 0, 16);
  for (const boxes of [
    { ...first, accessBox: second.accessBox }, { ...first, refreshBox: second.refreshBox },
    { ...first, refreshBox: boxOf(adoptedHeader) }, { accessBox: first.accessBox },
    { refreshBox: first.refreshBox }, { ...first, refreshBox: first.accessBox },
    { accessBox: first.refreshBox, refreshBox: first.accessBox },
  ]) {
    await refused(envelopes, boxes);
    await refused(envelopes, boxes, { purpose: "refresh" });
  }
});

test("rejects changed headers, nonce, tag, payload, malformed and noncanonical envelope encodings", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes);
  for (const offset of [0, 16, 28, 44]) {
    const changed = bytesOf(boxes.refreshBox);
    changed[offset] ^= 1;
    await refused(envelopes, { ...boxes, refreshBox: boxOf(changed) });
  }
  const shortBoxes = seal(envelopes, binding, { ...tokens, refreshToken: "rt" });
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const last = alphabet.indexOf(shortBoxes.refreshBox.at(-1));
  const alias = shortBoxes.refreshBox.slice(0, -1) + alphabet[last + 1];
  assert.ok(bytesOf(alias).equals(bytesOf(shortBoxes.refreshBox)));
  await refused(envelopes, { ...shortBoxes, refreshBox: alias });
  for (const accessBox of [boxes.accessBox + "=", boxes.accessBox + "\n", prefix + "!", prefix,
    boxes.accessBox.replace(":v1:", ":v2:"), boxOf(Buffer.alloc(44)), boxOf(Buffer.alloc(44 + 8193))]) {
    await refused(envelopes, { ...boxes, accessBox });
  }
});

test("authenticates member, environment, app generation, account, stored revision, approval, grants and both expiries", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes);
  for (const changed of [
    { memberId: "22222222-2222-4222-8222-222222222222" }, { mode: "production" }, { keyGeneration: 4 },
    { accountId: "fixture-account-other" }, { revision: 3 }, { approvalGeneration: 8 },
    { scopes: ["video.upload"] }, { scopes: ["video.upload", "video.upload"] }, { scopes: [...scopes, "video.publish"] },
    { accessExpiresAtMs: binding.accessExpiresAtMs + 1 }, { refreshExpiresAtMs: binding.refreshExpiresAtMs + 1 },
  ]) await refused(envelopes, boxes, { scope: { ...binding, ...changed } });
  await refused(envelopes, boxes, { purpose: "publish" });
});

test("bounds token bytes, revisions and expiration at seal time", async () => {
  const envelopes = fixture();
  const maxLength = "é".repeat(4096);
  const boxes = seal(envelopes, binding, { accessToken: maxLength, refreshToken: "R" });
  const read = reader({ accept: async (value) => value === maxLength });
  assert.equal(await envelopes.useToken(binding, boxes, "access", read.deps), true);
  for (const accessToken of [undefined, "", "a\nb", "x\u0000", "\ud800", maxLength + "a"]) {
    assert.equal(envelopes.sealPair(binding, { ...tokens, accessToken }, time) === null, true);
  }
  for (const changed of [{ revision: 0 }, { revision: Number.MAX_SAFE_INTEGER + 1 }, { approvalGeneration: 0 },
    { keyGeneration: 1.5 }, { accessExpiresAtMs: time }, { refreshExpiresAtMs: time }, { refreshExpiresAtMs: Infinity }]) {
    assert.equal(envelopes.sealPair({ ...binding, ...changed }, tokens, time) === null, true);
  }
  assert.equal(envelopes.sealPair(binding, tokens, NaN) === null, true);
});

test("checks the selected expiry again immediately before use", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes);
  const atAccessExpiry = () => binding.accessExpiresAtMs;
  await refused(envelopes, boxes, { now: atAccessExpiry });
  const refresh = reader({ now: atAccessExpiry, accept: async (token) => token === tokens.refreshToken });
  assert.equal(await envelopes.useToken(binding, boxes, "refresh", refresh.deps), true);
  await refused(envelopes, boxes, { purpose: "refresh", now: () => binding.refreshExpiresAtMs });
  await refused(envelopes, boxes, { now: () => NaN });
  let tick = 0;
  const elapsed = await refused(envelopes, boxes, { now: () => (++tick === 1 ? time : binding.accessExpiresAtMs) });
  assert.equal(elapsed.lookups.length, 2);
});

test("a stale read is refused after revocation, reapproval of the same account or either generation changes", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes);
  const reapproved = { ...binding, approvalGeneration: binding.approvalGeneration + 1 };
  for (const changed of [null, reapproved, { ...binding, revision: 3 }, { ...binding, keyGeneration: 4 },
    { ...binding, accountId: "fixture-account-other" }, { ...binding, scopes: ["video.upload"] }]) {
    const read = await refused(envelopes, boxes, { current: (lookups) => (lookups === 1 ? binding : changed) });
    assert.equal(read.lookups.length, 2);
  }
  await refused(envelopes, boxes, { current: () => null });
  await refused(envelopes, boxes, { scope: reapproved });
  const next = { ...reapproved, revision: binding.revision + 1 };
  const reconnect = reader({ current: () => next });
  assert.equal(await envelopes.useToken(next, seal(envelopes, next), "access", reconnect.deps), true);
});

// Ordered handoffs are local doubles. The accepted SQL and connection adapter only accept their own markers.
async function completeFixture(envelopes, consume, exchange, save, nextBinding) {
  try {
    if (await consume() !== "committed") return "failed";
    const pair = await exchange();
    const boxes = envelopes.sealPair(nextBinding, pair, time);
    if (!boxes) return "failed";
    return await save(nextBinding.revision - 1, boxes) === "committed" ? "saved" : "failed";
  } catch {
    return "failed";
  }
}

function assertPrivate(value) {
  const visible = JSON.stringify(value);
  for (const hidden of [...Object.values(tokens), keys.tokenKey, proof]) {
    assert.equal(visible.includes(hidden), false, "Private fixture material escaped the expected boundary");
  }
}

test("the mock handoff sends only next-revision ciphertext and never repeats exchange or save after error or ambiguity", async () => {
  const envelopes = fixture();
  for (const fault of [null, "consume", "exchange", "exchange-error", "scopes", "save", "save-error"]) {
    const events = [];
    let committed;
    let sent;
    const next = fault === "scopes" ? { ...binding, scopes: ["video.upload"] } : binding;
    const result = await completeFixture(envelopes,
      async () => { events.push("consume"); return fault === "consume" ? undefined : "committed"; },
      async () => {
        events.push("exchange");
        if (fault === "exchange-error") throw new Error(proof);
        return fault === "exchange" ? undefined : tokens;
      },
      async (expectedRevision, boxes) => {
        events.push("save");
        sent = { expectedRevision, boxes };
        if (fault === "save-error") throw new Error(proof);
        committed = true;
        return fault === "save" ? undefined : "committed";
      }, next);
    assert.equal(result, fault === null ? "saved" : "failed");
    const reachesSave = fault === null || fault === "save" || fault === "save-error";
    assert.deepEqual(events, ["consume", "exchange", "save"].slice(0, reachesSave ? 3 : fault === "consume" ? 1 : 2));
    assert.equal(committed === true, fault === null || fault === "save");
    assertPrivate({ result, sent, events });
    if (sent) {
      assert.ok(sent.expectedRevision === binding.revision - 1);
      await refused(envelopes, sent.boxes, { scope: { ...binding, revision: sent.expectedRevision } });
      const read = reader({ accept: async (value) => value === tokens.accessToken });
      assert.equal(await envelopes.useToken(binding, sent.boxes, "access", read.deps), true);
    }
  }
});

test("read failure and thrown private diagnostics leave only fixed outcomes without logging", async (t) => {
  const logs = [];
  for (const method of ["log", "warn", "error", "info", "debug"]) t.mock.method(console, method, (...args) => logs.push(args));
  const envelopes = fixture();
  const boxes = seal(envelopes);
  const loadError = await refused(envelopes, boxes, { current: () => { throw new Error(proof); } });
  const useError = reader({ accept: async () => { throw new Error(tokens.accessToken); } });
  const result = await envelopes.useToken(binding, boxes, "access", useError.deps);
  assert.equal(result, false);
  assert.equal(useError.uses, 1);
  assertPrivate({ result, lookups: loadError.lookups, logs });
  assert.equal(logs.length, 0);
});
