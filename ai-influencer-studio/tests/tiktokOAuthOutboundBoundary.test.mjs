import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { describe, test } from "node:test";

for (const [file, expected] of [
  ["tokenEnvelopes.ts", "efb987c4148e9a5a17539767df1b2b1f1bf4680063f50eef3bdec488fb633e57"],
  ["config.ts", "7f9f725575e7e484c0d89f377f62e9c1c870f586c7fb4335dd7ea3dc977e6f2b"],
]) {
  const source = readFileSync(new URL(`../src/lib/tiktok/${file}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(createHash("sha256").update(source).digest("hex"), expected, `${file} differs from the approved bytes`);
}

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    const parent = context.parentURL ?? "";
    const tokenModule = parent.endsWith("/lib/tiktok/tokenEnvelopes.ts");
    if (specifier === "server-only" && (tokenModule || parent.endsWith("/lib/tiktok/config.ts"))) {
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    }
    if (specifier === "./config" && tokenModule) return next("./config.ts", context);
    return next(specifier, context);
  }
`));
const { createTikTokTokenEnvelopes } = await import("../src/lib/tiktok/tokenEnvelopes.ts");

const checkedAt = 1_795_636_800_000;
const binding = {
  memberId: "11111111-1111-4111-8111-111111111111", mode: "sandbox", keyGeneration: 3,
  accountId: "fixture-account-primary", revision: 2, approvalGeneration: 7,
  scopes: ["user.info.basic", "video.upload"], accessExpiresAtMs: checkedAt + 10_000, refreshExpiresAtMs: checkedAt + 20_000,
};
const replacement = { ...binding, revision: 3, approvalGeneration: 8 };
const tokenKey = randomBytes(32).toString("base64");
const tokens = { accessToken: "synthetic-access-private", refreshToken: "synthetic-refresh-private" };
const receipt = "synthetic-receipt-private";
const publishId = "synthetic-publish-id-private";
const uploadUrl = "https://fixture.invalid/object?upload_token=synthetic-upload-private";
const providerDiagnostic = "synthetic-provider-description-private";

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

function sealedFixture() {
  const module = createTikTokTokenEnvelopes({ keyId: "synthetic-outbound-01", tokenKey });
  assert.ok(module);
  const boxes = module.sealPair(binding, tokens, checkedAt);
  assert.ok(boxes);
  return { module, boxes };
}

describe("approved useToken implementation", { timeout: 5000 }, () => {
  test("withdrawal or generation change before the second snapshot prevents token consumption", async () => {
    const { module, boxes } = sealedFixture();
    for (const changed of [null, replacement]) {
      const secondLookup = deferred();
      const resumeLookup = deferred();
      let current = binding;
      let lookups = 0;
      let consumed = 0;
      const result = module.useToken(binding, boxes, "access", {
        now: () => checkedAt,
        async loadActiveBinding() {
          if (++lookups === 2) {
            secondLookup.resolve();
            await resumeLookup.promise;
          }
          return current;
        },
        async consume() { consumed += 1; return true; },
      });
      await secondLookup.promise;
      current = changed;
      resumeLookup.resolve();
      assert.equal(await result, false);
      assert.equal(lookups, 2);
      assert.equal(consumed, 0);
    }
  });

  test("withdrawal after the second snapshot can still reach the internal consumer", async () => {
    const { module, boxes } = sealedFixture();
    const captured = deferred();
    const deliver = deferred();
    let current = binding;
    let lookups = 0;
    let consumed = 0;
    const result = module.useToken(binding, boxes, "access", {
      now: () => checkedAt,
      async loadActiveBinding() {
        const snapshot = current;
        if (++lookups === 2) {
          captured.resolve();
          await deliver.promise;
        }
        return snapshot;
      },
      async consume(token) {
        consumed += 1;
        return current === null && token === tokens.accessToken;
      },
    });
    await captured.promise;
    current = null;
    deliver.resolve();
    assert.equal(await result, true);
    assert.equal(lookups, 2);
    assert.equal(consumed, 1);
  });

  test("false can mean no consumer call or a consumer that already ran", async () => {
    const { module, boxes } = sealedFixture();
    for (const phase of ["denied", "bad-tag", "consumer-false", "consumer-threw"]) {
      let consumed = 0;
      const input = { ...boxes };
      if (phase === "bad-tag") {
        const prefix = "token-box:v1:synthetic-outbound-01:";
        const bytes = Buffer.from(boxes.refreshBox.slice(prefix.length), "base64url");
        bytes[28] ^= 1;
        input.refreshBox = prefix + bytes.toString("base64url");
      }
      const result = await module.useToken(binding, input, "access", {
        now: () => checkedAt,
        loadActiveBinding: async () => phase === "denied" ? null : binding,
        async consume() {
          consumed += 1;
          if (phase === "consumer-threw") throw new Error(providerDiagnostic);
          return false;
        },
      });
      assert.equal(result, false);
      assert.equal(consumed, phase.startsWith("consumer-") ? 1 : 0);
    }
  });
});

// The remainder is a model of the proposed policy. It does not invoke any product
// transport, SQL, persistence or endpoint, and its claim is an in-memory double.
const attemptId = "fixture-attempt-1";
const verifiedClaim = { data: true, completion: "committed" };
const accepted = { httpStatus: 200, error: { code: "ok" }, data: { publish_id: publishId, upload_url: uploadUrl } };
const rejected = { httpStatus: 401, error: { code: "access_token_invalid", message: providerDiagnostic } };
const stageOf = new Map([
  ["PROCESSING_UPLOAD", "processing"], ["SEND_TO_USER_INBOX", "inbox"],
  ["PUBLISH_COMPLETE", "published"], ["FAILED", "failed"],
]);
const nonterminalOrder = new Map([["unobserved", 0], ["processing", 1], ["inbox", 2]]);

function recordPostObservation(row, stage) {
  // Request order does not establish provider event order. Keep the furthest stage observed.
  const current = nonterminalOrder.get(row.post);
  const incoming = nonterminalOrder.get(stage);
  if (current === undefined) {
    // Published and failed are contradictory terminal observations. Keep the first and record the conflict.
    if (incoming === undefined && stage !== row.post) row.postConflict = stage;
  } else if (incoming === undefined || incoming > current) {
    row.post = stage;
  }
}

function sameAuthority(first, second) {
  return first !== null && second !== null &&
    ["memberId", "mode", "keyGeneration", "accountId", "revision", "approvalGeneration"].every((key) => first[key] === second[key]);
}

function createPolicyModel(transport) {
  let authority = binding;
  const rows = new Map();
  const matches = (scope) => sameAuthority(authority, scope);
  function permittedRow(id, scope) {
    const row = rows.get(id);
    return row && matches(scope) && sameAuthority(row.binding, scope) ? row : null;
  }

  async function request(step, argument) {
    try { return await transport(step, argument); } catch { return null; }
  }

  async function start(id, scope, confirmClaim = async () => verifiedClaim) {
    if (!matches(scope) || rows.has(id)) return false;
    const row = { binding: { ...scope }, claim: "pending", init: "not_handed_off", upload: "not_handed_off", post: "unobserved" };
    rows.set(id, row);
    let confirmation;
    try { confirmation = await confirmClaim(); } catch { /* No confirmation reached the caller. */ }
    if (confirmation?.data !== true || confirmation?.completion !== "committed") {
      if (confirmation?.completion === "committed" && confirmation.data === false) row.claim = "rejected";
      else if (confirmation?.completion === "rolled_back") row.claim = "rolled_back";
      else row.claim = "unconfirmed";
      return false;
    }
    if (!matches(row.binding)) {
      row.claim = "blocked";
      return false;
    }
    row.claim = "confirmed";
    row.init = "unconfirmed";
    const response = await request("init");
    if (response?.httpStatus === 200 && response.error?.code === "ok" &&
        typeof response.data?.publish_id === "string" && response.data.publish_id.length > 0 &&
        typeof response.data?.upload_url === "string" && response.data.upload_url.length > 0) {
      row.init = "accepted";
      if (matches(row.binding)) {
        row.publishId = response.data.publish_id;
        row.uploadUrl = response.data.upload_url;
      }
    } else if (response?.httpStatus === 401 && response.error?.code === "access_token_invalid") {
      row.init = "rejected";
    }
    return row.init === "accepted" && matches(row.binding);
  }

  async function upload(id, scope) {
    const row = permittedRow(id, scope);
    if (!row || row.init !== "accepted" || row.upload !== "not_handed_off") return false;
    row.upload = "unconfirmed";
    if ((await request("upload", row.uploadUrl))?.httpStatus === 201) row.upload = "complete";
    return row.upload === "complete" && matches(row.binding);
  }

  async function readStatus(id, scope) {
    const row = permittedRow(id, scope);
    if (!row?.publishId) return false;
    const response = await request("status", row.publishId);
    const stage = response?.httpStatus === 200 && response.error?.code === "ok" && stageOf.get(response.data?.status);
    if (!stage) return false;
    recordPostObservation(row, stage);
    return matches(row.binding);
  }

  function observe(id) {
    const row = rows.get(id);
    if (!row) return null;
    const observation = { claim: row.claim, init: row.init, upload: row.upload, post: row.post, activeForAttempt: matches(row.binding) };
    if (row.postConflict) observation.postConflict = row.postConflict;
    return observation;
  }

  return {
    start, upload, readStatus, observe,
    revoke() { authority = null; },
    reconnect() { authority = replacement; },
    isActive: matches,
  };
}

const stillUnsent = {
  claim: "unconfirmed", init: "not_handed_off", upload: "not_handed_off", post: "unobserved", activeForAttempt: true,
};

async function queuedStatusModel() {
  const calls = [];
  const replies = [];
  const model = createPolicyModel(async (step) => {
    calls.push(step);
    if (step === "init") return accepted;
    const reply = deferred();
    replies.push(reply);
    return reply.promise;
  });
  assert.equal(await model.start(attemptId, binding), true);
  return {
    model, calls,
    poll() {
      const index = replies.length;
      const result = model.readStatus(attemptId, binding);
      assert.equal(replies.length, index + 1);
      return { result, deliver: (status) => replies[index].resolve({ httpStatus: 200, error: { code: "ok" }, data: { status } }) };
    },
  };
}

describe("test-only outbound policy model", { timeout: 5000 }, () => {
  test("withdrawal before the local claim blocks transport before and during preparation", async () => {
    let calls = 0;
    const model = createPolicyModel(async () => { calls += 1; return accepted; });
    const claimCaptured = deferred();
    const confirm = deferred();
    const pending = model.start(attemptId, binding, () => {
      claimCaptured.resolve();
      return confirm.promise;
    });
    await claimCaptured.promise;
    assert.equal(calls, 0);
    model.revoke();
    assert.equal(await model.start("fixture-other-attempt", binding), false);
    confirm.resolve(verifiedClaim);
    assert.equal(await pending, false);
    assert.equal(calls, 0);
    assert.deepEqual(model.observe(attemptId), { ...stillUnsent, claim: "blocked", activeForAttempt: false });
    assert.equal(model.observe("fixture-other-attempt"), null);
  });

  test("unconfirmed, rejected or rolled-back locally reserved attempts never reach transport", async () => {
    for (const [confirmation, claim] of [
      [undefined, "unconfirmed"], [{ data: false, completion: "committed" }, "rejected"],
      [{ data: true, completion: "rolled_back" }, "rolled_back"],
    ]) {
      let calls = 0;
      const model = createPolicyModel(async () => { calls += 1; return accepted; });
      assert.equal(await model.start(attemptId, binding, async () => confirmation), false);
      assert.equal(await model.start(attemptId, binding), false);
      assert.equal(calls, 0);
      assert.deepEqual(model.observe(attemptId), { ...stillUnsent, claim });
    }
  });

  test("overlapping starts reserve once, then hand off exactly once after a confirmed claim", async () => {
    const waiting = deferred();
    const handedOff = deferred();
    const deliver = deferred();
    const calls = [];
    const model = createPolicyModel(async (step) => {
      calls.push(step);
      handedOff.resolve();
      return deliver.promise;
    });
    const first = model.start(attemptId, binding, () => waiting.promise);
    assert.equal(await model.start(attemptId, binding), false);
    assert.equal(model.observe(attemptId).claim, "pending");
    assert.deepEqual(calls, []);
    waiting.resolve(verifiedClaim);
    await handedOff.promise;
    assert.equal(await model.start(attemptId, binding), false);
    assert.equal(model.observe(attemptId).init, "unconfirmed");
    deliver.resolve(accepted);
    assert.equal(await first, true);
    assert.deepEqual(calls, ["init"]);
    assert.equal(model.observe(attemptId).init, "accepted");
    assert.equal(model.observe(attemptId).post, "unobserved");
  });

  test("response loss stays unconfirmed whether the mock provider applied the request or not", async () => {
    const outcomes = [];
    for (const applies of [true, false]) {
      let applied = 0;
      const calls = [];
      const model = createPolicyModel(async (step) => {
        calls.push(step);
        applied += Number(applies);
        throw new Error(providerDiagnostic);
      });
      const result = await model.start(attemptId, binding);
      assert.equal(result, false);
      assert.equal(await model.start(attemptId, binding), false);
      assert.equal(await model.upload(attemptId, binding), false);
      assert.equal(await model.readStatus(attemptId, binding), false);
      assert.equal(applied, applies ? 1 : 0);
      assert.deepEqual(calls, ["init"]);
      assert.equal(model.observe(attemptId).init, "unconfirmed");
      outcomes.push({ result, observation: model.observe(attemptId) });
    }
    assert.deepEqual(outcomes[0], outcomes[1]);
  });

  test("late init acceptance or rejection after withdrawal changes only the original observation", async () => {
    for (const [late, observation, reapproveBeforeResponse] of [
      [accepted, "accepted", false], [accepted, "accepted", true], [rejected, "rejected", true],
    ]) {
      const sent = deferred();
      const deliver = deferred();
      const calls = [];
      const model = createPolicyModel(async (step) => {
        calls.push(step);
        sent.resolve();
        return deliver.promise;
      });
      const pending = model.start(attemptId, binding);
      await sent.promise;
      model.revoke();
      if (reapproveBeforeResponse) model.reconnect();
      deliver.resolve(late);
      assert.equal(await pending, false);
      assert.equal(model.observe(attemptId).init, observation);
      assert.equal(model.isActive(binding), false);
      assert.equal(model.isActive(replacement), reapproveBeforeResponse);
      assert.equal(await model.upload(attemptId, binding), false);
      assert.equal(await model.readStatus(attemptId, binding), false);

      model.reconnect();
      assert.equal(await model.upload(attemptId, replacement), false);
      assert.equal(await model.readStatus(attemptId, replacement), false);
      assert.equal(await model.start(attemptId, replacement), false);
      assert.equal(model.isActive(binding), false);
      assert.equal(model.isActive(replacement), true);
      assert.equal(model.observe(attemptId).activeForAttempt, false);
      assert.deepEqual(calls, ["init"]);
    }
  });

  test("a live matching attempt can read its own remote ID and distinguishes upload, inbox and publish", async () => {
    const responses = [
      { httpStatus: 200, error: { code: "ok" }, data: { status: "PROCESSING_UPLOAD" } },
      { httpStatus: 200, error: { code: "not_authorized" }, data: { status: "PUBLISH_COMPLETE" } },
      { httpStatus: 200, error: { code: "ok" }, data: { status: "SEND_TO_USER_INBOX" } },
      { httpStatus: 200, error: { code: "ok" }, data: { status: "PUBLISH_COMPLETE" } },
    ];
    const calls = [];
    const model = createPolicyModel(async (step, argument) => {
      calls.push(step);
      if (step === "init") return accepted;
      if (step === "upload") {
        assert.equal(argument === uploadUrl, true, "Use the original upload destination");
        return { httpStatus: 201 };
      }
      assert.equal(argument === publishId, true, "Use the original private remote ID");
      return responses.shift();
    });
    assert.equal(await model.start(attemptId, binding), true);
    for (const scope of [{ ...binding, memberId: "22222222-2222-4222-8222-222222222222" }, { ...binding, revision: 3 }, replacement]) {
      assert.equal(await model.readStatus(attemptId, scope), false);
    }
    assert.equal(await model.readStatus("fixture-other-attempt", binding), false);
    assert.deepEqual(calls, ["init"]);
    assert.equal(await model.upload(attemptId, binding), true);
    assert.equal(await model.upload(attemptId, binding), false);
    assert.equal(model.observe(attemptId).upload, "complete");
    assert.equal(model.observe(attemptId).post, "unobserved");
    for (const [known, stage] of [[true, "processing"], [false, "processing"], [true, "inbox"], [true, "published"]]) {
      assert.equal(await model.readStatus(attemptId, binding), known);
      assert.equal(model.observe(attemptId).post, stage);
    }
    assert.deepEqual(calls, ["init", "upload", "status", "status", "status", "status"]);
  });

  test("an earlier processing reply cannot undo a later confirmed publish", async () => {
    const { model, calls, poll } = await queuedStatusModel();
    const earlier = poll();
    const later = poll();
    later.deliver("PUBLISH_COMPLETE");
    assert.equal(await later.result, true);
    assert.equal(model.observe(attemptId).post, "published");
    earlier.deliver("PROCESSING_UPLOAD");
    assert.equal(await earlier.result, true);
    assert.equal(model.observe(attemptId).post, "published");
    assert.deepEqual(calls, ["init", "status", "status"]);
  });

  test("a stronger observation advances the attempt regardless of request order", async () => {
    const { model, calls, poll } = await queuedStatusModel();
    const earlier = poll();
    const later = poll();
    later.deliver("PROCESSING_UPLOAD");
    assert.equal(await later.result, true);
    assert.equal(model.observe(attemptId).post, "processing");
    earlier.deliver("SEND_TO_USER_INBOX");
    assert.equal(await earlier.result, true);
    assert.equal(model.observe(attemptId).post, "inbox");
    const newest = poll();
    newest.deliver("PROCESSING_UPLOAD");
    assert.equal(await newest.result, true);
    assert.equal(model.observe(attemptId).post, "inbox");
    assert.deepEqual(calls, ["init", "status", "status", "status"]);
  });

  test("conflicting terminal observations preserve the first and are recorded on the same attempt", async () => {
    for (const [first, conflicting, expected, conflict] of [
      ["PUBLISH_COMPLETE", "FAILED", "published", "failed"],
      ["FAILED", "PUBLISH_COMPLETE", "failed", "published"],
    ]) {
      const { model, calls, poll } = await queuedStatusModel();
      const earlier = poll();
      const later = poll();
      later.deliver(first);
      assert.equal(await later.result, true);
      assert.equal(model.observe(attemptId).post, expected);
      assert.equal(model.observe(attemptId).postConflict, undefined);
      earlier.deliver(conflicting);
      assert.equal(await earlier.result, true);
      const observation = { ...model.observe(attemptId) };
      assert.equal(observation.post, expected);
      assert.equal(observation.postConflict, conflict);
      const duplicate = poll();
      duplicate.deliver(first);
      assert.equal(await duplicate.result, true);
      assert.deepEqual(model.observe(attemptId), observation);
      assert.deepEqual(calls, ["init", "status", "status", "status"]);
    }
  });

  test("a status already in flight can update old evidence after withdrawal without enabling another request", async () => {
    const started = deferred();
    const deliver = deferred();
    const calls = [];
    const model = createPolicyModel(async (step) => {
      calls.push(step);
      if (step === "init") return accepted;
      started.resolve();
      return deliver.promise;
    });
    assert.equal(await model.start(attemptId, binding), true);
    const read = model.readStatus(attemptId, binding);
    await started.promise;
    model.revoke();
    deliver.resolve({ httpStatus: 200, error: { code: "ok" }, data: { status: "SEND_TO_USER_INBOX" } });
    assert.equal(await read, false);
    assert.equal(model.observe(attemptId).post, "inbox");
    assert.equal(model.observe(attemptId).activeForAttempt, false);
    assert.equal(await model.readStatus(attemptId, binding), false);
    assert.equal(await model.upload(attemptId, binding), false);
    assert.deepEqual(calls, ["init", "status"]);
  });

  test("a lost upload is not repeated and explicit failure for the original attempt is an observation", async (t) => {
    const consoleCalls = [];
    for (const level of ["log", "warn", "error", "info", "debug"]) t.mock.method(console, level, (...args) => consoleCalls.push(args));
    const calls = [];
    const model = createPolicyModel(async (step) => {
      calls.push(step);
      if (step === "init") return accepted;
      if (step === "upload") throw new Error(`${tokenKey} ${receipt} ${uploadUrl} ${tokens.accessToken}`);
      return { httpStatus: 200, error: { code: "ok", message: providerDiagnostic }, data: { status: "FAILED", publishId } };
    });
    const start = await model.start(attemptId, binding);
    const upload = await model.upload(attemptId, binding);
    assert.equal(start, true);
    assert.equal(upload, false);
    assert.equal(await model.upload(attemptId, binding), false);
    assert.equal(model.observe(attemptId).upload, "unconfirmed");
    assert.equal(await model.readStatus(attemptId, binding), true);
    assert.equal(model.observe(attemptId).post, "failed");
    assert.deepEqual(calls, ["init", "upload", "status"]);
    assert.equal(consoleCalls.length, 0);
    const output = JSON.stringify({ calls, start, upload, observation: model.observe(attemptId), consoleCalls });
    assert.ok([tokenKey, ...Object.values(tokens), receipt, publishId, uploadUrl, providerDiagnostic]
      .every((privateValue) => !output.includes(privateValue)), "Private fixture material escaped public output");
  });
});
