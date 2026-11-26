import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";

const sha = (value) => createHash("sha256").update(value).digest("hex");
const pinned = (file, digest) => {
  const value = readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(sha(value), digest, `Fixture dependency changed: ${file}`);
  return value;
};
pinned("../src/lib/tiktok/firstLinkTokenEnvelopes.ts", "ff09386e50cb6c6ae07cdf1a624164e82d3372dd25eeff323c91b1d77c4d7764");
pinned("../src/lib/tiktok/tokenEnvelopes.ts", "efb987c4148e9a5a17539767df1b2b1f1bf4680063f50eef3bdec488fb633e57");
pinned("../src/lib/tiktok/flow.ts", "90ede6caf33cc60a50c679eed9f14a20742fbd3e5149a940f308ded89101a8cb");
const sql = pinned("./sql/candidates/aif_tiktok_first_link_candidate.sql", "22a03c4289fd09057a8663953ab4e82b0419c76f58999129f3b8482ed50161fc");
const sqlFields = Object.fromEntries(["consume", "save"].map((name) => {
  const signature = new RegExp(`create function aif_tiktok_first_link_lab\\.${name}\\(([\\s\\S]+?)\\)`).exec(sql);
  assert.ok(signature);
  return [name, signature[1].trim().split(/,\s*/).map((param) => param.split(/\s+/)[0])];
}));

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    if ((context.parentURL ?? "").includes("/lib/tiktok/")) {
      if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
      if (specifier === "./config" || specifier === "./firstLinkTokenEnvelopes") return next(specifier + ".ts", context);
    }
    return next(specifier, context);
  }
`));
const { createTikTokFirstLinkTokenConnectionStore } = await import("../src/lib/tiktok/firstLinkTokenConnectionStore.ts");
const { createTikTokFirstLinkTokenEnvelopes } = await import("../src/lib/tiktok/firstLinkTokenEnvelopes.ts");
const { TIKTOK_CALLBACK_URI, TIKTOK_SCOPES } = await import("../src/lib/tiktok/config.ts");

const now = 1_795_636_800_000;
const scope = {
  memberId: "11111111-1111-4111-8111-111111111111", mode: "sandbox", keyGeneration: 3,
  appScope: "Synthetic app É/🍀", approvalGeneration: 5, expectedRevision: 0, subject: null,
};
const subject = Buffer.from([0, 255, 0x41, 0x80]);
const anotherMember = "22222222-2222-4222-8222-222222222222";
const keys = { keyId: "synthetic-first-link-store", firstLinkTokenKey: randomBytes(32).toString("base64") };
const tokens = { accessToken: "synthetic-private-access", refreshToken: "synthetic-private-refresh" };
const serverError = "synthetic private failure including provider and SQL details";

function stateFor(binding = scope, label = "first") {
  return {
    memberId: binding.memberId, mode: binding.mode, keyGeneration: binding.keyGeneration,
    callbackUri: TIKTOK_CALLBACK_URI, stateHash: sha(`state:${label}`), browserNonceHash: sha(`nonce:${label}`),
    expiresAt: now + 60_000, consumedAt: null,
  };
}

function providerResult(context, actualSubject = subject) {
  return {
    ...context, kind: "confirmed", subject: actualSubject, ...tokens, scopes: [...TIKTOK_SCOPES].reverse(),
    accessExpiresAtMs: now + 5000, refreshExpiresAtMs: now + 10_000,
  };
}

function fixture({ binding = scope, state = stateFor(binding), current, reply, exchange, clock = () => now,
  key = keys, transportKind = "direct-sql", onConsumed } = {}) {
  const events = [];
  const writes = [];
  const receipts = [];
  let checks = 0;
  let writeCounter = 0;
  const transport = {
    kind: transportKind,
    async call(operation, args) {
      events.push(operation);
      assert.deepEqual(Object.keys(args), sqlFields[operation]);
      if (operation === "save") receipts.push(args.p_receipt);
      const captured = Object.fromEntries(Object.entries(args).map(([field, value]) => [field, Buffer.isBuffer(value) ? Buffer.from(value) : value]));
      writes.push(captured);
      const receiptHash = operation === "consume" ? args.p_receipt_hash : sha(args.p_receipt);
      const session = `isolated-lease:${++writeCounter}`;
      const ack = { data: true, error: null, completion: "committed", operation, receiptHash,
        statementSessionId: session, commitSessionId: session, commitTag: "COMMIT" };
      return reply ? reply(operation, ack, captured) : ack;
    },
  };
  const callbacks = {
    onConsumed() { events.push("expire"); return onConsumed?.(); },
    async checkCurrent() {
      events.push("authority");
      return current ? current(++checks) : { allowed: true, binding };
    },
    async exchange(context) {
      events.push("exchange");
      return exchange ? exchange(context) : providerResult(context);
    },
  };
  const store = createTikTokFirstLinkTokenConnectionStore(binding, transport, { tokenKeys: key, now: clock });
  return { events, writes, receipts, complete: (input = state) => store.complete(input, callbacks) };
}

function safeResult(result, expected) {
  assert.deepEqual(result, expected);
  assert.ok([...Object.values(tokens), keys.firstLinkTokenKey, serverError, scope.appScope].every((value) => !JSON.stringify(result).includes(value)));
}

async function useStored(save, binding, actualSubject = subject) {
  assert.deepEqual(save.p_subject, actualSubject);
  assert.equal(save.p_app_scope, binding.appScope);
  const boxes = { accessBox: save.p_access.toString("ascii"), refreshBox: save.p_refresh.toString("ascii") };
  for (const [column, value] of [[save.p_access, boxes.accessBox], [save.p_refresh, boxes.refreshBox]]) {
    assert.ok(Buffer.isBuffer(column) && column.equals(Buffer.from(value, "ascii")) && column.length <= 16_384);
    assert.match(value, /^token-box:v2:synthetic-first-link-store:[A-Za-z0-9_-]+$/);
  }
  const confirmed = { ...binding, appScope: Buffer.from(save.p_app_scope, "utf8"), subject: Buffer.from(save.p_subject),
    revision: binding.expectedRevision + 1, scopes: [...TIKTOK_SCOPES],
    accessExpiresAtMs: save.p_access_expiry, refreshExpiresAtMs: save.p_refresh_expiry };
  const envelopes = createTikTokFirstLinkTokenEnvelopes(keys);
  assert.ok(envelopes);
  for (const purpose of ["access", "refresh"]) {
    let uses = 0;
    const result = await envelopes.useToken(confirmed, boxes, purpose, {
      async loadActiveConnection(identity) {
        assert.deepEqual(identity, { memberId: binding.memberId, mode: "sandbox" });
        return { binding: confirmed, boxes };
      },
      now: () => now,
      async consume(value) { uses++; return value === tokens[`${purpose}Token`]; },
    });
    assert.equal(result, true);
    assert.equal(uses, 1);
  }
  let oldUses = 0;
  const old = { ...confirmed, revision: binding.expectedRevision };
  assert.equal(await envelopes.useToken(old, boxes, "access", {
    async loadActiveConnection() { return { binding: old, boxes }; }, now: () => now,
    async consume() { oldUses++; return true; },
  }), false);
  assert.equal(oldUses, 0);
}

test("first association confirms the raw receipt and saves exact SQL arguments with next-revision v2 boxes", async () => {
  const f = fixture({ exchange: (context) => {
    assert.deepEqual(context, { memberId: scope.memberId, mode: scope.mode, keyGeneration: scope.keyGeneration,
      appScope: scope.appScope, approvalGeneration: scope.approvalGeneration, expectedRevision: 0, stateHash: stateFor().stateHash });
    return providerResult(context, subject);
  } });
  safeResult(await f.complete({ ...stateFor(), subject: Buffer.from("browser-supplied") }), { ok: true });
  assert.deepEqual(f.events, ["authority", "consume", "expire", "authority", "exchange", "authority", "save"]);
  const [consume, save] = f.writes;
  assert.equal(save.p_receipt.length, 32);
  assert.equal(sha(save.p_receipt), consume.p_receipt_hash);
  assert.notEqual(sha(save.p_receipt.toString("base64url")), consume.p_receipt_hash);
  assert.ok(f.receipts[0].equals(Buffer.alloc(32)), "in-memory receipt was retained");
  assert.equal(consume.p_callback, TIKTOK_CALLBACK_URI);
  assert.equal(consume.p_nonce_hash, stateFor().browserNonceHash);
  assert.equal(consume.p_expiry, stateFor().expiresAt);
  assert.equal(save.p_revision, 0);
  const stored = JSON.stringify(f.writes);
  assert.ok([...Object.values(tokens), keys.firstLinkTokenKey, serverError, "browser-supplied"].every((value) => !stored.includes(value)));
  await useStored(save, scope);
});

test("the store rejects lossy, empty, NUL and oversized SQL text but preserves valid app scope and bytea endpoints", async () => {
  for (const appScope of ["", "prefix\0suffix", "bad\ud800", "bad\udc00", "é".repeat(513), "x".repeat(1025), Buffer.from("bytes")]) {
    const f = fixture({ binding: { ...scope, appScope } });
    safeResult(await f.complete(), { ok: false, reason: "invalid" });
    assert.deepEqual(f.events, []);
  }
  for (const [appScope, actualSubject] of [["\uFFFD", Uint8Array.of(255)], ["é".repeat(512), Buffer.alloc(1024, 0xff)]]) {
    const binding = { ...scope, appScope };
    const f = fixture({ binding, exchange: (context) => providerResult(context, actualSubject) });
    safeResult(await f.complete(), { ok: true });
    await useStored(f.writes[1], binding, Buffer.from(actualSubject));
  }
});

test("reapproval seals the next revision only for the same opaque account bytes", async () => {
  const binding = { ...scope, expectedRevision: 19, approvalGeneration: 7, subject: Buffer.from("subject/É") };
  const f = fixture({ binding, exchange: (context) => providerResult(context, Buffer.from(binding.subject)) });
  safeResult(await f.complete(), { ok: true });
  assert.equal(f.writes[1].p_revision, 19);
  assert.equal(f.writes[1].p_epoch, 7);
  await useStored(f.writes[1], binding, binding.subject);

  const different = fixture({ binding, exchange: (context) => providerResult(context, Buffer.from("subject/E\u0301")) });
  safeResult(await different.complete(), { ok: false, reason: "invalid" });
  assert.deepEqual(different.events, ["authority", "consume", "expire", "authority", "exchange"]);
  for (const invalid of [{ ...scope, subject }, { ...binding, subject: null }, { ...binding, subject: Buffer.alloc(1025) }]) {
    const blocked = fixture({ binding: invalid });
    safeResult(await blocked.complete(), { ok: false, reason: "invalid" });
    assert.deepEqual(blocked.events, []);
  }
});

test("forged, rolled back and missing consume acknowledgements never expire the cookie or exchange", async () => {
  const edits = [
    () => undefined, () => ({ data: true, error: null, status: 200 }), (ack) => ({ ...ack, data: "true" }),
    (ack) => ({ ...ack, data: false }), (ack) => ({ ...ack, error: serverError }), (ack) => ({ ...ack, completion: "read" }),
    (ack) => ({ ...ack, operation: "save" }), (ack) => ({ ...ack, receiptHash: "a".repeat(64) }),
    (ack) => ({ ...ack, commitSessionId: "different-lease" }), (ack) => ({ ...ack, statementSessionId: "", commitSessionId: "" }),
    (ack) => ({ ...ack, commitTag: "ROLLBACK" }), (ack) => ({ ...ack, commitTag: "COMMI" }), (ack) => ({ ...ack, status: 200 }),
  ];
  for (const patch of edits) {
    const f = fixture({ reply: (_, ack) => patch(ack) });
    const result = await f.complete();
    assert.equal(result.ok, false);
    assert.ok(["rejected", "unconfirmed"].includes(result.reason));
    safeResult(result, { ok: false, reason: result.reason });
    assert.deepEqual(f.events, ["authority", "consume"]);
    safeResult(await f.complete(), { ok: false, reason: "already_attempted" });
    assert.deepEqual(f.events, ["authority", "consume"]);
  }
});

test("save requires its own receipt-bound commit ACK and uncertain writes are not retried", async () => {
  for (const patch of [() => undefined, (_, consume) => consume, (ack) => ({ ...ack, receiptHash: "a".repeat(64) }),
    (ack) => ({ ...ack, commitTag: "ROLLBACK" }), (ack) => ({ ...ack, commitSessionId: "other-lease" }),
    (ack) => ({ ...ack, data: false })]) {
    let consume;
    const f = fixture({ reply: (op, ack) => op === "consume" ? (consume = ack) : patch(ack, consume) });
    const result = await f.complete();
    assert.equal(result.ok, false);
    assert.ok(["rejected", "unconfirmed"].includes(result.reason));
    safeResult(result, { ok: false, reason: result.reason });
    const expected = ["authority", "consume", "expire", "authority", "exchange", "authority", "save"];
    assert.deepEqual(f.events, expected);
    safeResult(await f.complete(), { ok: false, reason: "already_attempted" });
    assert.deepEqual(f.events, expected);
    assert.ok(f.receipts[0].equals(Buffer.alloc(32)));
  }
});

test("the verified callback state and current member, app, approval and revision gate each phase", async () => {
  for (const patch of [{ memberId: anotherMember }, { mode: "production" }, { keyGeneration: 4 }, { callbackUri: "https://wrong.example" },
    { browserNonceHash: stateFor().stateHash }, { stateHash: "bad" }, { consumedAt: now }, { expiresAt: now }]) {
    const f = fixture();
    safeResult(await f.complete({ ...stateFor(), ...patch }), { ok: false, reason: "invalid" });
    assert.deepEqual(f.events, []);
  }
  const phases = [["authority"], ["authority", "consume", "expire", "authority"],
    ["authority", "consume", "expire", "authority", "exchange", "authority"]];
  for (const [index, expected] of phases.entries()) {
    for (const change of [() => null, () => ({ allowed: false, binding: scope }),
      ...[{ memberId: anotherMember }, { mode: "production" }, { keyGeneration: 4 }, { appScope: scope.appScope.normalize("NFD") },
        { approvalGeneration: 6 }, { expectedRevision: 1, subject }].map((patch) => () => ({ allowed: true, binding: { ...scope, ...patch } }))]) {
      const f = fixture({ current: (reads) => reads === index + 1 ? change() : { allowed: true, binding: scope } });
      safeResult(await f.complete(), { ok: false, reason: "rejected" });
      assert.deepEqual(f.events, expected);
    }
  }
  const bound = { ...scope, expectedRevision: 1, subject: Buffer.from([0, 255]) };
  const changed = fixture({ binding: bound, current: (reads) => ({ allowed: true,
    binding: reads === 2 ? { ...bound, subject: Buffer.from([0, 254]) } : bound }) });
  safeResult(await changed.complete(), { ok: false, reason: "rejected" });
  assert.deepEqual(changed.events, phases[1]);
});

test("the server exchange response must match the request and carry exact scopes, opaque bytes and live tokens", async () => {
  const cases = [
    [{ kind: "unconfirmed" }, "unconfirmed"], [{ stateHash: stateFor(scope, "other").stateHash }, "invalid"],
    [{ memberId: anotherMember }, "invalid"], [{ mode: "production" }, "invalid"], [{ appScope: scope.appScope.normalize("NFD") }, "invalid"],
    [{ keyGeneration: 4 }, "invalid"], [{ approvalGeneration: 6 }, "invalid"], [{ expectedRevision: 1 }, "invalid"],
    [{ subject: "supplied-text" }, "invalid"], [{ subject: Buffer.alloc(0) }, "invalid"], [{ subject: Buffer.alloc(1025) }, "invalid"],
    [{ scopes: [TIKTOK_SCOPES[0]] }, "scope_rejected"], [{ scopes: [TIKTOK_SCOPES[0], TIKTOK_SCOPES[0]] }, "scope_rejected"],
    [{ scopes: [...TIKTOK_SCOPES, "video.publish"] }, "scope_rejected"], [{ accessToken: "fixture-box:not-a-token" }, "invalid"],
    [{ refreshToken: "token-box:v1:not-a-token" }, "invalid"], [{ refreshToken: " " }, "invalid"],
    [{ accessExpiresAtMs: now }, "invalid"], [{ refreshExpiresAtMs: now }, "invalid"],
  ];
  for (const [patch, reason] of cases) {
    const f = fixture({ exchange: (context) => ({ ...providerResult(context), ...patch }) });
    safeResult(await f.complete(), { ok: false, reason });
    assert.equal(f.events.filter((value) => value === "exchange").length, 1);
    assert.deepEqual(f.events.slice(0, 5), ["authority", "consume", "expire", "authority", "exchange"]);
    assert.equal(f.writes.length, 1);
  }
});

test("one mock commit winner handles concurrent callbacks and crossed receipts cannot start exchange", async () => {
  let pending = true;
  const reply = (op, ack) => {
    if (op === "save") return ack;
    const winner = pending;
    pending = false;
    return { ...ack, data: winner };
  };
  const one = fixture({ reply });
  const two = fixture({ reply });
  const outcomes = await Promise.all([one.complete(), two.complete(), one.complete()]);
  assert.deepEqual(outcomes, [{ ok: true }, { ok: false, reason: "rejected" }, { ok: false, reason: "already_attempted" }]);
  assert.equal([...one.events, ...two.events].filter((event) => event === "exchange").length, 1);
  assert.equal([...one.events, ...two.events].filter((event) => event === "save").length, 1);
  assert.equal([...one.events, ...two.events].filter((event) => event === "expire").length, 1);

  let exchangeAck;
  const delayed = new Promise((resolve) => { exchangeAck = resolve; });
  const left = fixture({ reply: (_, ack) => delayed.then((rightAck) => ({ ...ack, receiptHash: rightAck.receiptHash })) });
  const right = fixture({ state: stateFor(scope, "other"), reply: (_, ack) => { exchangeAck(ack); return undefined; } });
  const crossed = await Promise.all([left.complete(), right.complete()]);
  assert.deepEqual(crossed, [{ ok: false, reason: "unconfirmed" }, { ok: false, reason: "unconfirmed" }]);
  assert.deepEqual(left.events, ["authority", "consume"]);
  assert.deepEqual(right.events, ["authority", "consume"]);
});

test("expiry, snapshotting, missing injection and exceptions fail closed without diagnostics", async () => {
  let time = now;
  const expired = fixture({ clock: () => time, onConsumed: () => { time = stateFor().expiresAt; } });
  safeResult(await expired.complete(), { ok: false, reason: "rejected" });
  assert.deepEqual(expired.events, ["authority", "consume", "expire", "authority"]);
  const afterExchange = fixture({ clock: () => time, exchange: (context) => { time = stateFor().expiresAt; return providerResult(context); } });
  time = now;
  safeResult(await afterExchange.complete(), { ok: false, reason: "rejected" });
  assert.deepEqual(afterExchange.events, ["authority", "consume", "expire", "authority", "exchange", "authority"]);

  const mutable = Buffer.from(subject);
  const initial = { ...scope, subject: mutable, expectedRevision: 2 };
  const immutable = { ...initial, subject: Buffer.from(subject) };
  const snapped = fixture({ binding: initial, current: () => ({ allowed: true, binding: immutable }) });
  mutable.fill(0);
  safeResult(await snapped.complete(), { ok: true });
  await useStored(snapped.writes[1], immutable);

  for (const unusable of [{ key: { tokenKey: "v1-only" } }, { transportKind: "postgrest" }]) {
    const f = fixture(unusable);
    safeResult(await f.complete(), { ok: false, reason: "invalid" });
    assert.deepEqual(f.events, []);
  }
  const throws = () => { throw new Error(serverError); };
  for (const fault of [{ current: throws }, { reply: throws }, { onConsumed: async () => throws() }, { exchange: throws },
    { reply: (op, ack) => op === "save" ? throws() : ack }]) {
    const f = fixture(fault);
    safeResult(await f.complete(), { ok: false, reason: "exception" });
    const events = [...f.events];
    safeResult(await f.complete(), { ok: false, reason: "already_attempted" });
    assert.deepEqual(f.events, events);
  }
});
