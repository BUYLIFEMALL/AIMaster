import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { register } from "node:module";
import test from "node:test";

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    if ((context.parentURL ?? "").includes("/lib/tiktok/")) {
      if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
      if (specifier === "./config") return next("./config.ts", context);
    }
    return next(specifier, context);
  }
`));
const { createTikTokFirstLinkTokenEnvelopes } = await import("../src/lib/tiktok/firstLinkTokenEnvelopes.ts");
const { createTikTokTokenEnvelopes } = await import("../src/lib/tiktok/tokenEnvelopes.ts");

const now = 1_795_636_800_000;
const scopes = ["user.info.basic", "video.upload"];
const verified = {
  memberId: "11111111-1111-4111-8111-111111111111", mode: "sandbox",
  appScope: Buffer.from([0x61, 0x00, 0xff]), keyGeneration: 3, subject: Buffer.from("synthetic/É", "utf8"),
  approvalGeneration: 4, revision: 2, scopes, accessExpiresAtMs: now + 1000, refreshExpiresAtMs: now + 5000,
};
const tokens = { accessToken: "synthetic-access-private", refreshToken: "synthetic-refresh-private" };
const keys = { keyId: "synthetic-first-link", firstLinkTokenKey: randomBytes(32).toString("base64") };
const prefix = `token-box:v2:${keys.keyId}:`;

function fixture(key = keys) {
  const envelopes = createTikTokFirstLinkTokenEnvelopes(key);
  assert.ok(envelopes);
  return envelopes;
}

function seal(envelopes, binding = verified, pair = tokens) {
  const boxes = envelopes.sealPair(binding, pair, now);
  assert.ok(boxes);
  return boxes;
}

function independentFrame(fields) {
  const buffers = fields.map((field) => Buffer.from(field));
  const result = Buffer.alloc(buffers.reduce((size, buffer) => size + 4 + buffer.length, 0));
  let offset = 0;
  for (const buffer of buffers) {
    result.writeUInt32BE(buffer.length, offset);
    buffer.copy(result, offset + 4);
    offset += 4 + buffer.length;
  }
  return result;
}

function reader(boxes, { binding = verified, lookup, clock = () => now, expected } = {}) {
  let reads = 0;
  let uses = 0;
  const requests = [];
  return {
    requests,
    get uses() { return uses; },
    deps: {
      async loadActiveConnection(scope) {
        requests.push(scope);
        reads++;
        return lookup ? lookup(reads) : { binding, boxes };
      },
      now: clock,
      async consume(...values) {
        uses++;
        return expected !== undefined && values.length === 1 && values[0] === expected;
      },
    },
  };
}

async function refused(envelopes, boxes, { binding = verified, purpose = "access", ...options } = {}) {
  const read = reader(boxes, { binding, ...options });
  assert.equal(await envelopes.useToken(binding, boxes, purpose, read.deps), false);
  assert.equal(read.uses, 0);
}

test("v2 authenticates the original binary identity and both purposes with independent AES-GCM", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes, { ...verified, scopes: [...scopes].reverse() });
  const pairIds = [];
  const nonces = [];
  for (const purpose of ["access", "refresh"]) {
    const box = boxes[`${purpose}Box`];
    assert.ok(box.startsWith(prefix));
    const row = Buffer.from(box.slice(prefix.length), "base64url");
    pairIds.push(row.subarray(0, 16));
    nonces.push(row.subarray(16, 28));
    const decipher = createDecipheriv("aes-256-gcm", Buffer.from(keys.firstLinkTokenKey, "base64"), nonces.at(-1), { authTagLength: 16 });
    decipher.setAAD(independentFrame([
      "aif:tiktok:token:v2", keys.keyId, verified.memberId, "sandbox", verified.appScope, "3", verified.subject,
      "4", "2", String(verified.accessExpiresAtMs), String(verified.refreshExpiresAtMs), ...scopes, purpose, pairIds.at(-1),
    ]));
    decipher.setAuthTag(row.subarray(28, 44));
    const value = Buffer.concat([decipher.update(row.subarray(44)), decipher.final()]);
    const expected = tokens[`${purpose}Token`];
    assert.ok(value.toString("utf8") === expected);
    value.fill(0);

    const read = reader({ ...boxes }, { expected });
    assert.equal(await envelopes.useToken(verified, boxes, purpose, read.deps), true);
    assert.equal(read.uses, 1);
    assert.deepEqual(read.requests, Array.from({ length: 2 }, () => ({ memberId: verified.memberId, mode: "sandbox" })));
  }
  assert.ok(pairIds[0].equals(pairIds[1]) && !nonces[0].equals(nonces[1]));
  assert.ok(Object.values(tokens).every((token) => !JSON.stringify(boxes).includes(token)));
});

test("v1 opens an independently generated legacy pair and v2 never accepts v1 keys or boxes", async () => {
  const legacyBinding = { ...verified, accountId: "fixture-account-primary" };
  const legacyKey = Buffer.alloc(32, 25);
  const v1 = createTikTokTokenEnvelopes({ keyId: keys.keyId, tokenKey: legacyKey.toString("base64") });
  assert.ok(v1);
  const makeLegacyBox = (purpose, nonce) => {
    const pair = Buffer.alloc(16, 26);
    const cipher = createCipheriv("aes-256-gcm", legacyKey, nonce, { authTagLength: 16 });
    cipher.setAAD(independentFrame([
      "aif:tiktok:token:v1", keys.keyId, verified.memberId, "sandbox", "3", legacyBinding.accountId, "2", "4",
      String(verified.accessExpiresAtMs), String(verified.refreshExpiresAtMs), ...scopes, purpose, pair,
    ]));
    const payload = Buffer.concat([cipher.update(tokens[`${purpose}Token`], "utf8"), cipher.final()]);
    return `token-box:v1:${keys.keyId}:` + Buffer.concat([pair, nonce, cipher.getAuthTag(), payload]).toString("base64url");
  };
  const legacy = { accessBox: makeLegacyBox("access", Buffer.alloc(12, 1)), refreshBox: makeLegacyBox("refresh", Buffer.alloc(12, 2)) };
  let consumed = 0;
  const v1Reader = {
    async loadActiveBinding() { return legacyBinding; },
    now: () => now,
    async consume(token) { consumed++; return token === tokens.accessToken; },
  };
  assert.equal(await v1.useToken(legacyBinding, legacy, "access", v1Reader), true);
  const envelopes = fixture();
  await refused(envelopes, legacy);
  const relabeled = Object.fromEntries(Object.entries(legacy).map(([name, box]) => [name, box.replace(":v1:", ":v2:")]));
  await refused(fixture({ ...keys, firstLinkTokenKey: legacyKey.toString("base64") }), relabeled);
  assert.equal(await v1.useToken(legacyBinding, seal(envelopes), "access", v1Reader), false);
  assert.equal(consumed, 1);
  assert.equal(createTikTokFirstLinkTokenEnvelopes({ keyId: keys.keyId, tokenKey: legacyKey.toString("base64") }), null);
  assert.equal(createTikTokTokenEnvelopes(keys), null);
  assert.equal(createTikTokFirstLinkTokenEnvelopes({ ...keys, firstLinkTokenKey: "invalid" }), null);
  assert.equal(createTikTokFirstLinkTokenEnvelopes({ ...keys, keyId: "unknown:id" }), null);
});

test("only the exact committed pair for the active binding may reach the consumer", async () => {
  const envelopes = fixture();
  const committed = seal(envelopes);
  const another = seal(envelopes);
  const committedOnly = () => ({ binding: verified, boxes: committed });
  await refused(envelopes, another, { lookup: committedOnly });
  await refused(envelopes, { accessBox: committed.accessBox, refreshBox: another.refreshBox });
  await refused(envelopes, { accessBox: committed.refreshBox, refreshBox: committed.accessBox });
  await refused(envelopes, committed, { lookup: (reads) => reads === 1 ? committedOnly() : { binding: verified, boxes: another } });
  await refused(envelopes, committed, { lookup: () => ({ binding: verified }) });
  await refused(envelopes, committed, { lookup: () => null });
  await refused(envelopes, committed, { lookup: (reads) => reads === 1 ? committedOnly() : null });

  const reapproved = { ...verified, approvalGeneration: verified.approvalGeneration + 1, revision: verified.revision + 1 };
  const current = seal(envelopes, reapproved);
  await refused(envelopes, committed, { binding: reapproved });
  const read = reader(current, { binding: reapproved, expected: tokens.accessToken });
  assert.equal(await envelopes.useToken(reapproved, current, "access", read.deps), true);
  assert.equal(read.uses, 1);
});

test("each authority field and its exact bytes are cryptographically bound", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes);
  const changes = [
    { memberId: "22222222-2222-4222-8222-222222222222" }, { mode: "production" }, { keyGeneration: 4 },
    { appScope: Buffer.from([0x61, 0x00, 0xfe]) }, { subject: Buffer.from("synthetic/E\u0301") },
    { approvalGeneration: 5 }, { revision: 3 }, { accessExpiresAtMs: now + 2000 }, { refreshExpiresAtMs: now + 6000 },
    { scopes: [scopes[0], scopes[0]] }, { scopes: [scopes[0]] }, { scopes: [...scopes, "video.publish"] },
  ];
  for (const patch of changes) await refused(envelopes, boxes, { binding: { ...verified, ...patch } });
  await refused(envelopes, boxes, { lookup: () => ({ binding: { ...verified, keyGeneration: 4 }, boxes }) });
  await refused(envelopes, boxes, { lookup: (reads) => ({ binding: reads === 1 ? verified : { ...verified, approvalGeneration: 5 }, boxes }) });
  await refused(fixture({ ...keys, keyId: "other-key-id" }), boxes);
  await refused(fixture({ ...keys, firstLinkTokenKey: randomBytes(32).toString("base64") }), boxes);
});

test("v2 accepts bounded byte arrays, including views, and snapshots identities before awaiting authority", async () => {
  const envelopes = fixture();
  for (const field of ["appScope", "subject"]) {
    for (const invalid of [null, "as-text", [1], new Uint16Array([1]), Buffer.alloc(0), Buffer.alloc(1025)]) {
      assert.equal(envelopes.sealPair({ ...verified, [field]: invalid }, tokens, now), null);
    }
    for (const size of [1, 1024]) {
      const original = Uint8Array.from(Buffer.alloc(size + 2, 0xab)).subarray(1, size + 1);
      const binding = { ...verified, [field]: original };
      const boxes = seal(envelopes, binding);
      const read = reader(boxes, { binding: { ...binding, [field]: Buffer.from(original) }, expected: tokens.accessToken });
      assert.equal(await envelopes.useToken(binding, boxes, "access", read.deps), true);
    }
  }
  const binding = { ...verified, subject: Buffer.from(verified.subject) };
  const boxes = seal(envelopes, binding);
  const read = reader(boxes, { lookup: () => {
    binding.subject.fill(0);
    return { binding: verified, boxes };
  }, expected: tokens.accessToken });
  assert.equal(await envelopes.useToken(binding, boxes, "access", read.deps), true);
});

test("length framing prevents app-scope and subject concatenation collisions", async () => {
  const envelopes = fixture();
  const binding = { ...verified, appScope: Buffer.from("a3"), subject: Buffer.from("b") };
  const ambiguous = { ...binding, appScope: Buffer.from("a"), subject: Buffer.from("3b") };
  const unframed = ({ appScope, subject }) => Buffer.concat([appScope, Buffer.from("3"), subject]);
  assert.ok(unframed(binding).equals(unframed(ambiguous)));
  const boxes = seal(envelopes, binding);
  await refused(envelopes, boxes, { binding: ambiguous });
});

test("corrupt formats or either GCM tag prevent all plaintext use", async () => {
  const envelopes = fixture();
  const boxes = seal(envelopes);
  for (const offset of [0, 16, 28, 44]) {
    for (const field of ["accessBox", "refreshBox"]) {
      const bytes = Buffer.from(boxes[field].slice(prefix.length), "base64url");
      bytes[offset] ^= 1;
      await refused(envelopes, { ...boxes, [field]: prefix + bytes.toString("base64url") });
    }
  }
  for (const accessBox of [boxes.accessBox + "=", prefix + "+", prefix + "a".repeat(17_000), boxes.accessBox.slice(0, -4),
    boxes.accessBox.replace(":v2:", ":v9:")]) await refused(envelopes, { ...boxes, accessBox });
  await refused(envelopes, boxes, { purpose: "other" });
  await refused(envelopes, boxes, { lookup: () => { throw new Error("synthetic-private-provider-data"); } });
});

test("requires both expiries at seal and checks the selected purpose's live expiry at use", async () => {
  const envelopes = fixture();
  assert.equal(envelopes.sealPair({ ...verified, refreshExpiresAtMs: now }, tokens, now), null);
  assert.equal(envelopes.sealPair({ ...verified, accessExpiresAtMs: now }, tokens, now), null);
  assert.equal(envelopes.sealPair({ ...verified, revision: Number.MAX_SAFE_INTEGER + 1 }, tokens, now), null);
  assert.equal(envelopes.sealPair(verified, { ...tokens, refreshToken: "t".repeat(8193) }, now), null);
  const maximum = seal(envelopes, verified, { ...tokens, refreshToken: "t".repeat(8192) });
  assert.ok(Buffer.byteLength(maximum.refreshBox, "utf8") <= 16_384);

  const boxes = seal(envelopes);
  await refused(envelopes, boxes, { clock: () => verified.accessExpiresAtMs });
  let checks = 0;
  await refused(envelopes, boxes, { clock: () => ++checks === 1 ? now : verified.accessExpiresAtMs });
  const refresh = reader(boxes, { clock: () => verified.accessExpiresAtMs, expected: tokens.refreshToken });
  assert.equal(await envelopes.useToken(verified, boxes, "refresh", refresh.deps), true);
  assert.equal(refresh.uses, 1);
  await refused(envelopes, boxes, { purpose: "refresh", clock: () => verified.refreshExpiresAtMs });
});
