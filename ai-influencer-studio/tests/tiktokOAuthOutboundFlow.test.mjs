import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";

const hash = (value) => createHash("sha256").update(value).digest("hex");
for (const [file, expected] of [
  ["tokenEnvelopes.ts", "efb987c4148e9a5a17539767df1b2b1f1bf4680063f50eef3bdec488fb633e57"],
  ["config.ts", "7f9f725575e7e484c0d89f377f62e9c1c870f586c7fb4335dd7ea3dc977e6f2b"],
]) {
  const source = readFileSync(new URL(`../src/lib/tiktok/${file}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(hash(source), expected, `${file} differs from the approved bytes`);
}

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    const parent = context.parentURL ?? "";
    const flow = parent.endsWith("/lib/tiktok/outboundFlow.ts");
    const envelopes = parent.endsWith("/lib/tiktok/tokenEnvelopes.ts");
    if (specifier === "server-only" && (flow || envelopes || parent.endsWith("/lib/tiktok/config.ts"))) {
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    }
    if ((specifier === "./config" && (flow || envelopes)) || (specifier === "./tokenEnvelopes" && flow)) {
      return next(specifier + ".ts", context);
    }
    return next(specifier, context);
  }
`));
const { createTikTokOutboundFlow } = await import("../src/lib/tiktok/outboundFlow.ts");
const { createTikTokTokenEnvelopes } = await import("../src/lib/tiktok/tokenEnvelopes.ts");

const now = 1_795_636_800_000;
const memberId = "11111111-1111-4111-8111-111111111111";
const otherMember = "22222222-2222-4222-8222-222222222222";
const intent = { attemptId: "33333333-3333-4333-8333-333333333333", mediaId: "44444444-4444-4444-8444-444444444444" };
const otherIntent = { ...intent, attemptId: "55555555-5555-4555-8555-555555555555" };
const binding = {
  ...intent, memberId, mode: "sandbox", accountId: "fixture-account-primary", keyGeneration: 3, approvalGeneration: 7, revision: 2,
  scopes: ["user.info.basic", "video.upload"], accessExpiresAtMs: now + 10_000, refreshExpiresAtMs: now + 20_000,
};
const tokenKeys = { keyId: "fixture-outbound-flow", tokenKey: randomBytes(32).toString("base64") };
const values = { accessToken: "synthetic-access-transport-only", refreshToken: "synthetic-refresh-never-dispatched" };
const publishId = "synthetic-provider-id-private";
const uploadUrl = "https://fixture.invalid/upload?token=private-fixture";
const errorText = "synthetic-provider-error-private";
const accepted = { httpStatus: 200, error: { code: "ok" }, data: { publish_id: publishId, upload_url: uploadUrl } };
const rejected = { httpStatus: 401, error: { code: "access_token_invalid", message: errorText } };
const noHandoff = { kind: "blocked", handoff: "not_started" };
const unconfirmedClaim = { kind: "unconfirmed", handoff: "not_started" };
const unconfirmedInit = { kind: "unconfirmed", handoff: "attempted" };

const ack = (proofHash, data = true) => ({ data, error: null, completion: "committed", proofHash });

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

function sealed(scope = binding) {
  const crypto = createTikTokTokenEnvelopes(tokenKeys);
  assert.ok(crypto);
  const boxes = crypto.sealPair(scope, values, now);
  assert.ok(boxes);
  return boxes;
}

function fixture(options = {}) {
  const calls = [];
  const claims = [];
  const activeReads = [];
  const dispatches = [];
  const observations = [];
  const proofs = [];
  const committed = new Map();
  const state = {
    access: { allowed: true, memberId }, conflict: false, binding, clock: now,
    env: { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: `${memberId},${otherMember}` },
  };
  const boxes = options.boxes ?? sealed();
  const deps = {
    env: state.env,
    tokenKeys,
    now: () => state.clock,
    async checkAccess() { calls.push("access"); return state.access; },
    async loadDraft(scope, request) {
      calls.push("draft");
      if (options.draft) return options.draft(scope, request);
      return { binding: { ...binding, ...request }, boxes };
    },
    async claimAttempt(claim) {
      calls.push("claim");
      claims.push(claim);
      // Like the fixture SQL, an unresolved member attempt and a repeated stable ID cannot win again.
      const won = !state.conflict && !committed.has(claim.attemptId) &&
        !Array.from(committed.values()).some((row) => row.memberId === claim.memberId && row.mode === claim.mode);
      if (won) committed.set(claim.attemptId, claim);
      const response = ack(claim.proofHash, won);
      return options.claim ? options.claim(claim, response) : response;
    },
    async loadActiveAttempt(claim) {
      calls.push("current");
      activeReads.push(claim);
      const row = committed.get(claim.attemptId);
      const snapshot = state.binding && row ? {
        binding: { ...state.binding, attemptId: row.attemptId, mediaId: row.mediaId },
        proofHash: row.proofHash,
        blockedByConflict: state.conflict,
      } : null;
      return options.current ? options.current(snapshot, activeReads.length, state) : snapshot;
    },
    async init(input) {
      calls.push("init");
      // Keep only comparisons in test-visible evidence; the bearer value lives in the consumer.
      dispatches.push({ attemptId: input.attemptId, mediaId: input.mediaId, accessOnly: input.accessToken === values.accessToken &&
        Object.keys(input).sort().join(",") === "accessToken,attemptId,mediaId" });
      return options.init ? options.init(input) : accepted;
    },
    async recordObservation({ proof, ...row }) {
      calls.push("observe");
      proofs.push(proof);
      const digest = hash(proof);
      observations.push({ ...row, validProof: committed.get(row.attemptId)?.proofHash === digest });
      return options.observe ? options.observe(row, digest) : ack(digest);
    },
  };
  return { state, calls, claims, activeReads, dispatches, observations, proofs, deps, start: createTikTokOutboundFlow(deps).start };
}

function hiddenOutput(value, proofs = []) {
  const serialized = JSON.stringify(value);
  assert.ok([tokenKeys.tokenKey, ...Object.values(values), publishId, uploadUrl, errorText, ...proofs]
    .every((privateValue) => !serialized.includes(privateValue)), "Private fixture data escaped public output");
}

test("a confirmed claim and two live checks permit one init with only the access token", async () => {
  const f = fixture();
  const result = await f.start(intent);
  assert.deepEqual(result, { kind: "accepted", handoff: "attempted" });
  assert.deepEqual(f.calls.filter((name) => name !== "access"), ["draft", "claim", "current", "current", "init", "observe", "current"]);
  assert.deepEqual(f.dispatches, [{ ...intent, accessOnly: true }]);
  const { proofHash, ...expected } = f.claims[0];
  assert.match(proofHash, /^[0-9a-f]{64}$/);
  assert.deepEqual(expected, { ...intent, memberId, mode: "sandbox", accountId: binding.accountId, keyGeneration: 3, approvalGeneration: 7, revision: 2 });
  assert.deepEqual(f.observations, [{ ...expected, outcome: "accepted", validProof: true }]);
  assert.ok(f.activeReads.every((read) => read.proofHash === proofHash));
  hiddenOutput({ result, calls: f.calls }, f.proofs);
});

test("the caller cannot supply authority, and disabled access or sandbox prevents draft lookup and claim", async () => {
  const f = fixture();
  for (const input of [undefined, {}, { ...intent, memberId }, { ...intent, mode: "sandbox" }, { ...intent, mediaId: uploadUrl }]) {
    assert.deepEqual(await f.start(input), noHandoff);
  }
  assert.deepEqual(f.calls, []);
  f.state.access = { allowed: false };
  assert.deepEqual(await f.start(intent), noHandoff);
  f.state.access = { allowed: true, memberId };
  f.state.env.AIF_TIKTOK_MODE = "production";
  assert.deepEqual(await f.start(intent), noHandoff);
  f.state.env.AIF_TIKTOK_MODE = "sandbox";
  f.state.env.AIF_TIKTOK_TEST_MEMBER_IDS = otherMember;
  assert.deepEqual(await f.start(intent), noHandoff);
  assert.deepEqual(f.calls, ["access", "access", "access"]);
});

test("the server draft cannot substitute a member, media, intent, scope or expired access binding", async () => {
  const boxes = sealed();
  for (const patch of [{ memberId: otherMember }, { ...otherIntent }, { mediaId: otherMember }, { mode: "production" },
    { scopes: ["video.upload"] }, { accessExpiresAtMs: now }, { approvalGeneration: 0 }, { revision: 0 }]) {
    const f = fixture({ draft: () => ({ binding: { ...binding, ...patch }, boxes }) });
    assert.deepEqual(await f.start(intent), noHandoff);
    assert.equal(f.claims.length, 0);
    assert.equal(f.dispatches.length, 0);
  }
  const reassigned = fixture({ draft() {
    reassigned.state.access = { allowed: true, memberId: otherMember };
    return { binding, boxes };
  } });
  assert.deepEqual(await reassigned.start(intent), noHandoff);
  assert.equal(reassigned.claims.length, 0);
});

test("only exact boolean, same-session commit and the originating proof can unlock use", async () => {
  for (const claim of [(input) => ack(input.proofHash, false), () => undefined, () => true,
    (_, reply) => ({ ...reply, data: "t" }), (_, reply) => ({ ...reply, completion: "rolled_back" }),
    (_, reply) => ({ ...reply, completion: undefined }), (_, reply) => ({ ...reply, error: errorText }),
    (_, reply) => ({ ...reply, status: 200 }), (_, reply) => ({ ...reply, proofHash: "a".repeat(64) }),
    () => { throw new Error(errorText); }]) {
    const f = fixture({ claim });
    const result = await f.start(intent);
    assert.ok(["blocked", "unconfirmed"].includes(result.kind));
    assert.equal(result.handoff, "not_started");
    assert.equal(f.claims.length, 1);
    assert.equal(f.activeReads.length, 0);
    assert.equal(f.dispatches.length, 0);
    assert.equal(f.observations.length, 0);
    hiddenOutput(result);
  }
});

test("a real-looking lost claim acknowledgement neither consults the row nor sends after caller restart", async () => {
  const f = fixture({ claim: (_, reply) => reply.data === true ? undefined : reply });
  assert.deepEqual(await f.start(intent), unconfirmedClaim);
  const restarted = createTikTokOutboundFlow(f.deps);
  assert.deepEqual(await restarted.start(intent), noHandoff);
  assert.deepEqual(await restarted.start(otherIntent), noHandoff);
  assert.equal(f.claims.length, 3); // Each is a new explicit call, never a recovery or automatic replay.
  assert.equal(f.activeReads.length, 0);
  assert.equal(f.dispatches.length, 0);
  assert.equal(f.observations.length, 0);
});

test("concurrent calls for the same intent have one acknowledged winner and one handoff", { timeout: 5000 }, async () => {
  const waiting = deferred();
  const release = deferred();
  const f = fixture({ claim: async (_, reply) => {
    if (reply.data) { waiting.resolve(); await release.promise; }
    return reply;
  } });
  const winner = f.start(intent);
  await waiting.promise;
  assert.deepEqual(await f.start(intent), noHandoff);
  assert.deepEqual(await f.start(otherIntent), noHandoff);
  assert.equal(f.dispatches.length, 0);
  release.resolve();
  assert.deepEqual(await winner, { kind: "accepted", handoff: "attempted" });
  assert.equal(new Set(f.claims.map((claim) => claim.proofHash)).size, 3);
  assert.equal(f.dispatches.length, 1);
  assert.equal(f.observations.length, 1);
});

test("an unverified sibling box, authentic boxes for an older binding or a dropped permit stops before init", async () => {
  const box = sealed();
  const prefix = `token-box:v1:${tokenKeys.keyId}:`;
  const changed = Buffer.from(box.refreshBox.slice(prefix.length), "base64url");
  changed[28] ^= 1;
  for (const boxes of [{ ...box, refreshBox: prefix + changed.toString("base64url") },
    { ...box, refreshBox: sealed().refreshBox }, sealed({ ...binding, revision: 1 }), {}, { ...box, accessBox: "fixture-box:v1:access" }]) {
    const f = fixture({ boxes });
    assert.deepEqual(await f.start(intent), noHandoff);
    assert.equal(f.dispatches.length, 0);
    assert.equal(f.observations.length, 0);
  }

  for (const change of [(snapshot) => ({ ...snapshot, proofHash: "b".repeat(64) }), () => null,
    (snapshot) => ({ ...snapshot, blockedByConflict: true }), (snapshot) => ({ ...snapshot, blockedByConflict: undefined }),
    (snapshot) => Object.assign(Object.create({ blockedByConflict: false }), { proofHash: snapshot.proofHash, binding: snapshot.binding }),
    ...[{ memberId: otherMember }, { accountId: "fixture-account-other" }, { keyGeneration: 4 }, { approvalGeneration: 8 },
      { revision: 3 }, { scopes: ["video.upload"] }, { accessExpiresAtMs: now }, otherIntent, { mediaId: otherMember }]
      .map((patch) => (snapshot) => ({ ...snapshot, binding: { ...snapshot.binding, ...patch } }))]) {
    const f = fixture({ current: (snapshot, lookup) => lookup === 2 ? change(snapshot) : snapshot });
    assert.deepEqual(await f.start(intent), noHandoff);
    assert.equal(f.activeReads.length, 2);
    assert.equal(f.dispatches.length, 0);
  }
});

test("changed session, expired access or disabled sandbox at the last read prevents handoff", async () => {
  for (const fault of ["session", "expiry", "mode"]) {
    const f = fixture({ current: (snapshot, lookup, state) => {
      if (fault === "session" && lookup === 1) state.access = { allowed: true, memberId: otherMember };
      if (fault === "expiry" && lookup === 2) state.clock = binding.accessExpiresAtMs;
      if (fault === "mode" && lookup === 2) state.env.AIF_TIKTOK_MODE = "off";
      return snapshot;
    } });
    assert.deepEqual(await f.start(intent), noHandoff);
    assert.equal(f.dispatches.length, 0);
  }
});

test("identical response loss after a possible handoff remains unconfirmed regardless of synthetic application", async (t) => {
  const logs = [];
  for (const level of ["log", "warn", "error", "info", "debug"]) t.mock.method(console, level, (...args) => logs.push(args));
  for (const applied of [false, true]) {
    let effects = 0;
    const f = fixture({ init(input) {
      effects += Number(applied);
      throw new Error(`${errorText} ${uploadUrl} ${input.accessToken}`);
    } });
    const result = await f.start(intent);
    assert.deepEqual(result, unconfirmedInit);
    assert.equal(effects, Number(applied));
    assert.equal(f.dispatches.length, 1);
    assert.equal(f.observations.length, 1);
    assert.equal(f.observations[0].outcome, "unconfirmed");
    assert.equal(f.observations[0].validProof, true);
    assert.deepEqual(await f.start(intent), noHandoff);
    assert.equal(f.dispatches.length, 1);
    hiddenOutput({ logs, result, calls: f.calls }, f.proofs);
  }
  assert.equal(logs.length, 0);
});

test("late known responses update only original observations after revocation or conflict", { timeout: 5000 }, async () => {
  for (const [response, outcome, changed] of [[accepted, "accepted", "approval"], [rejected, "rejected", "conflict"]]) {
    const entered = deferred();
    const deliver = deferred();
    const f = fixture({ init: () => { entered.resolve(); return deliver.promise; } });
    const result = f.start(intent);
    await entered.promise;
    if (changed === "approval") f.state.binding = { ...binding, approvalGeneration: 8, revision: 3 };
    else f.state.conflict = true;
    deliver.resolve(response);
    assert.deepEqual(await result, { kind: "inactive", handoff: "attempted" });
    assert.equal(f.dispatches.length, 1);
    assert.equal(f.observations.length, 1);
    assert.equal(f.observations[0].approvalGeneration, 7);
    assert.equal(f.observations[0].revision, 2);
    assert.equal(f.observations[0].outcome, outcome);
    assert.equal(f.observations[0].validProof, true);
    assert.deepEqual(await f.start(intent), noHandoff);
    assert.equal(f.dispatches.length, 1);
  }
});

test("a captured last snapshot can still race revocation but never proves a remote effect", { timeout: 5000 }, async () => {
  const captured = deferred();
  const deliver = deferred();
  const f = fixture({
    async current(snapshot, lookup) {
      if (lookup === 2) { captured.resolve(); await deliver.promise; }
      return snapshot;
    },
    init: () => undefined,
  });
  const result = f.start(intent);
  await captured.promise;
  f.state.binding = null;
  deliver.resolve();
  assert.deepEqual(await result, unconfirmedInit);
  assert.equal(f.dispatches.length, 1);
  assert.equal(f.observations[0].outcome, "unconfirmed");
  assert.equal(f.activeReads.length, 2);
});

test("explicit provider rejection, malformed success and unknown observation commit stay distinguishable", async () => {
  const failed = fixture({ init: () => rejected });
  assert.deepEqual(await failed.start(intent), { kind: "rejected", handoff: "attempted" });
  assert.equal(failed.observations[0].outcome, "rejected");
  const malformed = fixture({ init: () => ({ ...accepted, data: { publish_id: publishId } }) });
  assert.deepEqual(await malformed.start(intent), unconfirmedInit);
  assert.equal(malformed.observations[0].outcome, "unconfirmed");
  for (const observe of [() => undefined, () => { throw new Error(errorText); }]) {
    const uncertain = fixture({ observe });
    const result = await uncertain.start(intent);
    assert.deepEqual(result, unconfirmedInit);
    assert.equal(uncertain.observations[0].outcome, "accepted");
    assert.equal(uncertain.observations.length, 1);
    assert.equal(uncertain.dispatches.length, 1);
    hiddenOutput(result, uncertain.proofs);
  }
});

test("blank success evidence leaves a single original observation unconfirmed", async () => {
  for (const patch of [{ publish_id: "   " }, { upload_url: " \t " }, { publish_id: "\u00a0", upload_url: "\t\n" }]) {
    const data = Object.freeze({ ...accepted.data, ...patch });
    const f = fixture({ init: () => ({ ...accepted, data }) });
    const result = await f.start(intent);
    assert.deepEqual(result, unconfirmedInit);
    const { proofHash, ...original } = f.claims[0];
    assert.match(proofHash, /^[0-9a-f]{64}$/);
    assert.deepEqual(f.observations, [{ ...original, outcome: "unconfirmed", validProof: true }]);
    assert.deepEqual(f.dispatches, [{ ...intent, accessOnly: true }]);
    hiddenOutput(result, f.proofs);

    const beforeReplay = f.calls.length;
    assert.deepEqual(await f.start(intent), noHandoff);
    assert.deepEqual(f.calls.slice(beforeReplay), ["access", "draft", "access", "claim"]);
    assert.equal(f.dispatches.length, 1);
    assert.equal(f.observations.length, 1);
  }
});

test("nonblank success evidence is accepted without changing or recording the provider values", async () => {
  const data = Object.freeze({ publish_id: ` ${publishId} `, upload_url: `\t${uploadUrl} ` });
  const f = fixture({ init: () => ({ ...accepted, data }) });
  const result = await f.start(intent);
  assert.deepEqual(result, { kind: "accepted", handoff: "attempted" });
  assert.deepEqual(f.dispatches, [{ ...intent, accessOnly: true }]);
  const { proofHash, ...original } = f.claims[0];
  assert.match(proofHash, /^[0-9a-f]{64}$/);
  assert.deepEqual(f.observations, [{ ...original, outcome: "accepted", validProof: true }]);
  hiddenOutput({ result, observations: f.observations }, f.proofs);
});
