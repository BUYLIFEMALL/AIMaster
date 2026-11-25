import assert from "node:assert/strict";
import { createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { register } from "node:module";
import test from "node:test";

register("data:text/javascript," + encodeURIComponent(
  'export function resolve(specifier, context, next) { if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true }; return next(specifier, context); }',
));

const { createTikTokCredentialCrypto } = await import("../src/lib/tiktok/credentials.ts");

const KEY = "tiktok_sandbox_client_key";
const SECRET = "tiktok_sandbox_client_secret";
const PREFIX = "box:v1:";
const scope = { memberId: "11111111-1111-4111-8111-111111111111", mode: "sandbox", keyGeneration: 3 };
const otherScope = { ...scope, memberId: "22222222-2222-4222-8222-222222222222" };
const laterScope = { ...scope, keyGeneration: 4 };
const pair = { clientKey: "synthetic-client-key-fixture", clientSecret: "synthetic-client-secret-fixture" };
const fixtureKey = () => randomBytes(32).toString("base64");
const keys = { encryptionKey: fixtureKey(), fingerprintKey: fixtureKey() };

function fixture(fields = keys) {
  const crypto = createTikTokCredentialCrypto(fields);
  assert.ok(crypto);
  return crypto;
}

function seal(crypto, member = scope, credentials = pair) {
  const sealed = crypto.sealPair(member, credentials);
  assert.ok(sealed);
  return sealed;
}

function bytesOf(box) {
  assert.ok(box.startsWith(PREFIX));
  return Buffer.from(box.slice(PREFIX.length), "base64url");
}

const encodeBox = (bytes) => PREFIX + bytes.toString("base64url");

function bytesWithBitFlipped(box, index) {
  const bytes = bytesOf(box);
  bytes[index] ^= 1;
  return bytes;
}

function independentlyFrame(fields) {
  return Buffer.concat(fields.map((field) => {
    const body = Buffer.from(field);
    const framed = Buffer.alloc(4 + body.length);
    framed.writeUInt32BE(body.length);
    body.copy(framed, 4);
    return framed;
  }));
}

test("seals the exact two providers with AES-256-GCM and opens the complete pair", () => {
  const crypto = fixture();
  const sealed = seal(crypto);
  assert.deepEqual(Object.keys(sealed).sort(), ["boxes", "fingerprint"]);
  assert.deepEqual(Object.keys(sealed.boxes).sort(), [KEY, SECRET]);
  assert.match(sealed.fingerprint, /^[0-9a-f]{64}$/);
  for (const [provider, expected] of [[KEY, pair.clientKey], [SECRET, pair.clientSecret]]) {
    const row = bytesOf(sealed.boxes[provider]);
    const decoder = createDecipheriv("aes-256-gcm", Buffer.from(keys.encryptionKey, "base64"), row.subarray(16, 28), { authTagLength: 16 });
    decoder.setAuthTag(row.subarray(28, 44));
    decoder.setAAD(independentlyFrame([
      "aif:tiktok:app-credential:v1", scope.memberId, "sandbox", provider, "3", row.subarray(0, 16),
    ]));
    assert.equal(Buffer.concat([decoder.update(row.subarray(44)), decoder.final()]).toString("utf8") === expected, true);
    assert.equal(sealed.boxes[provider].includes(expected), false);
  }
  assert.equal(JSON.stringify(crypto.openPair(scope, sealed.boxes)) === JSON.stringify(pair), true);
});

test("both rows share an authenticated pair ID and use independent nonces for every write", () => {
  const crypto = fixture();
  const first = seal(crypto);
  const second = seal(crypto);
  const rows = [first, second].map(({ boxes }) => [bytesOf(boxes[KEY]), bytesOf(boxes[SECRET])]);
  assert.equal(rows[0][0].subarray(0, 16).equals(rows[0][1].subarray(0, 16)), true);
  assert.equal(rows[1][0].subarray(0, 16).equals(rows[1][1].subarray(0, 16)), true);
  assert.equal(rows[0][0].subarray(0, 16).equals(rows[1][0].subarray(0, 16)), false);
  assert.equal(new Set(rows.flat().map((row) => row.subarray(16, 28).toString("hex"))).size, 4);
  assert.equal(first.fingerprint, second.fingerprint);
});

test("uses a separate length-framed HMAC for member, environment and ordered credential values", () => {
  const crypto = fixture();
  const first = seal(crypto);
  const expected = createHmac("sha256", Buffer.from(keys.fingerprintKey, "base64"))
    .update(independentlyFrame(["aif:tiktok:app-pair:v1", scope.memberId, "sandbox", pair.clientKey, pair.clientSecret]))
    .digest("hex");
  assert.equal(first.fingerprint, expected);
  assert.equal(seal(crypto, laterScope).fingerprint, first.fingerprint);
  assert.notEqual(seal(crypto, otherScope).fingerprint, first.fingerprint);
  assert.notEqual(seal(crypto, scope, { clientKey: pair.clientSecret, clientSecret: pair.clientKey }).fingerprint, first.fingerprint);
  assert.notEqual(seal(crypto, scope, { clientKey: "éa", clientSecret: "b" }).fingerprint,
    seal(crypto, scope, { clientKey: "é", clientSecret: "ab" }).fingerprint);
  const otherFingerprintKey = fixture({ ...keys, fingerprintKey: fixtureKey() });
  assert.notEqual(seal(otherFingerprintKey).fingerprint, first.fingerprint);
  assert.equal(JSON.stringify(otherFingerprintKey.openPair(scope, first.boxes)) === JSON.stringify(pair), true);
  const otherEncryptionKey = fixture({ ...keys, encryptionKey: fixtureKey() });
  assert.equal(seal(otherEncryptionKey).fingerprint, first.fingerprint);
  assert.equal(otherEncryptionKey.openPair(scope, first.boxes), null);
});

test("does not construct the module with missing, malformed, noncanonical or reused server keys", () => {
  const bytes = Buffer.from(keys.encryptionKey, "base64");
  const standardBase64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const digit = standardBase64.indexOf(keys.encryptionKey.at(-2));
  const noncanonical = keys.encryptionKey.slice(0, -2) + standardBase64[digit + 1] + "=";
  assert.equal(Buffer.from(noncanonical, "base64").equals(bytes), true);
  for (const value of [undefined, null, "", "invalid", bytes, randomBytes(31).toString("base64"),
    randomBytes(33).toString("base64"), keys.encryptionKey.slice(0, -1), keys.encryptionKey + "\n", noncanonical]) {
    assert.equal(createTikTokCredentialCrypto({ ...keys, encryptionKey: value }), null);
    assert.equal(createTikTokCredentialCrypto({ ...keys, fingerprintKey: value }), null);
  }
  for (const value of [undefined, null, [], "invalid", {}, { encryptionKey: keys.encryptionKey, fingerprintKey: keys.encryptionKey }]) {
    assert.equal(createTikTokCredentialCrypto(value), null);
  }
});

test("rejects wrong member, environment, generation and provider row swaps", () => {
  const crypto = fixture();
  const { boxes } = seal(crypto);
  for (const wrongScope of [otherScope, laterScope, { ...scope, mode: "production" }, { ...scope, mode: "Sandbox" }]) {
    assert.equal(crypto.openPair(wrongScope, boxes), null);
  }
  assert.equal(crypto.openPair(scope, { [KEY]: boxes[SECRET], [SECRET]: boxes[KEY] }), null);
  assert.equal(crypto.openPair(scope, { [KEY]: boxes[KEY], [SECRET]: boxes[KEY] }), null);
});

test("rejects a single foreign row even when the original member and generation match", () => {
  const crypto = fixture();
  const { boxes } = seal(crypto);
  const second = seal(crypto, scope, { ...pair, clientSecret: "synthetic-other-secret" });
  for (const provider of [KEY, SECRET]) {
    assert.equal(crypto.openPair(scope, { ...boxes, [provider]: second.boxes[provider] }), null);
    const forged = bytesOf(second.boxes[provider]);
    bytesOf(boxes[provider]).copy(forged, 0, 0, 16);
    assert.equal(crypto.openPair(scope, { ...boxes, [provider]: encodeBox(forged) }), null);
  }
  assert.equal(crypto.openPair(scope, { ...boxes, [SECRET]: seal(crypto).boxes[SECRET] }), null);
  assert.equal(crypto.openPair(scope, { ...boxes, [SECRET]: seal(crypto, laterScope).boxes[SECRET] }), null);
  assert.equal(crypto.openPair(scope, { ...boxes, [KEY]: seal(crypto, otherScope).boxes[KEY] }), null);
});

test("authenticated decryption rejects tampering with the pair ID, nonce, tag or ciphertext", () => {
  const crypto = fixture();
  const { boxes } = seal(crypto);
  for (const provider of [KEY, SECRET]) {
    for (const byteIndex of [0, 16, 28, 44]) {
      const forged = encodeBox(bytesWithBitFlipped(boxes[provider], byteIndex));
      assert.equal(crypto.openPair(scope, { ...boxes, [provider]: forged }), null);
    }
  }
  // Changing both IDs consistently still fails authentication.
  assert.equal(crypto.openPair(scope, {
    [KEY]: encodeBox(bytesWithBitFlipped(boxes[KEY], 0)),
    [SECRET]: encodeBox(bytesWithBitFlipped(boxes[SECRET], 0)),
  }), null);
});

test("rejects absent rows and unknown or noncanonical envelope formats", () => {
  const crypto = fixture();
  const { boxes } = seal(crypto, scope, { ...pair, clientKey: "ab" });
  const encoded = boxes[KEY].slice(PREFIX.length);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const digit = alphabet.indexOf(encoded.at(-1));
  const noncanonical = encoded.slice(0, -1) + alphabet[digit + 1];
  assert.equal(Buffer.from(noncanonical, "base64url").equals(bytesOf(boxes[KEY])), true);
  for (const forged of [undefined, null, [], "box:v1:", "v1:" + encoded, "box:v2:" + encoded,
    PREFIX + noncanonical, PREFIX + encoded + "=", PREFIX + encoded + "\n", PREFIX + "A".repeat(1500),
    encodeBox(bytesOf(boxes[KEY]).subarray(0, 44)), encodeBox(bytesOf(boxes[KEY]).subarray(0, -1))]) {
    assert.equal(crypto.openPair(scope, { ...boxes, [KEY]: forged }), null);
  }
  for (const missing of [undefined, null, [], {}, { [KEY]: boxes[KEY] }, { [SECRET]: boxes[SECRET] }, Object.create(boxes)]) {
    assert.equal(crypto.openPair(scope, missing), null);
  }
});

test("rejects invalid input and retains canonical byte-exact values at supported boundaries", () => {
  const crypto = fixture();
  const { boxes } = seal(crypto);
  for (const invalidScope of [undefined, null, [], {}, { ...scope, memberId: "invalid" },
    { ...scope, memberId: scope.memberId + "\n" }, ...[0, -1, 1.5, NaN, Infinity, "3", Number.MAX_SAFE_INTEGER + 1].map(
      (keyGeneration) => ({ ...scope, keyGeneration }),
    )]) {
    assert.equal(crypto.sealPair(invalidScope, pair), null);
    assert.equal(crypto.openPair(invalidScope, boxes), null);
  }
  for (const invalid of [undefined, null, "", [], 1, " leading", "a b", "a\nb", "\0", "\u0085",
    "\ud800", "x".repeat(1025), "é".repeat(513)]) {
    assert.equal(crypto.sealPair(scope, { ...pair, clientKey: invalid }), null);
    assert.equal(crypto.sealPair(scope, { ...pair, clientSecret: invalid }), null);
  }
  const boundaryScope = { ...scope, keyGeneration: Number.MAX_SAFE_INTEGER };
  const boundaryPair = { clientKey: "É_-+=/!?", clientSecret: "é".repeat(512) };
  const boundary = seal(crypto, boundaryScope, boundaryPair);
  assert.equal(JSON.stringify(crypto.openPair(boundaryScope, boundary.boxes)) === JSON.stringify(boundaryPair), true);
});

test("reports only null for bad input and never logs internal exceptions or returned plaintext", (t) => {
  const diagnostics = ["log", "debug", "info", "warn", "error"].map((method) => t.mock.method(console, method, () => {}));
  const crypto = fixture();
  const { boxes } = seal(crypto);
  const fault = () => { throw new Error("synthetic-private-exception"); };
  assert.equal(createTikTokCredentialCrypto({ get encryptionKey() { return fault(); } }), null);
  assert.equal(crypto.sealPair(scope, { get clientKey() { return fault(); } }), null);
  assert.equal(crypto.sealPair(scope, { ...pair, get clientSecret() { return fault(); } }), null);
  assert.equal(crypto.openPair(scope, { ...boxes, get [SECRET]() { return fault(); } }), null);
  assert.equal(crypto.openPair(scope, { ...boxes, [SECRET]: encodeBox(bytesWithBitFlipped(boxes[SECRET], 28)) }), null);
  for (const output of diagnostics) assert.equal(output.mock.callCount(), 0);
});
