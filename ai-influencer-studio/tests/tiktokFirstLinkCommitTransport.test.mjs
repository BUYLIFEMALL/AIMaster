import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";

register("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, next) {
    if (!(context.parentURL ?? "").includes("/lib/tiktok/")) return next(specifier, context);
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier.startsWith("./")) return next(specifier + ".ts", context);
    return next(specifier, context);
  }
`));
const { createTikTokFirstLinkCommitTransport } = await import("../src/lib/tiktok/firstLinkCommitTransport.ts");
const { createTikTokFirstLinkOAuthHttp } = await import("../src/lib/tiktok/firstLinkOAuthHttp.ts");
const { TIKTOK_CALLBACK_URI, TIKTOK_SANDBOX_ORIGIN, TIKTOK_SCOPES } = await import("../src/lib/tiktok/config.ts");

const hash = (value) => createHash("sha256").update(value).digest("hex");
const now = 1_795_636_800_000;
const memberId = "11111111-1111-4111-8111-111111111111";
const appScope = "synthetic-app-'é";
const binding = { memberId, mode: "sandbox", keyGeneration: 3, appScope, approvalGeneration: 4,
  expectedRevision: 0, subject: null };
const state = { memberId, mode: "sandbox", keyGeneration: 3, stateHash: hash("synthetic state"),
  browserNonceHash: hash("synthetic nonce"), callbackUri: TIKTOK_CALLBACK_URI, expiresAt: now + 60_000, consumedAt: null };
const receipt = Buffer.from(Array.from({ length: 32 }, (_, i) => 255 - i));
const receiptHash = hash(receipt);
const subject = Buffer.from([0, 255, 128, 1]);
const accessBox = Buffer.from("synthetic-access-box");
const refreshBox = Buffer.from("synthetic-refresh-box");
const common = { p_user: memberId, p_environment: "sandbox", p_generation: 3, p_app_scope: appScope,
  p_epoch: 4, p_revision: 0, p_state: state.stateHash };
const consume = { ...common, p_nonce_hash: state.browserNonceHash, p_callback: TIKTOK_CALLBACK_URI,
  p_expiry: state.expiresAt, p_receipt_hash: receiptHash };
const save = { ...common, p_receipt: receipt, p_subject: subject, p_access: accessBox, p_refresh: refreshBox,
  p_access_expiry: now + 180_000, p_refresh_expiry: now + 360_000 };

const signatureFiles = {
  main: readFileSync(new URL("./sql/candidates/aif_tiktok_first_link_candidate.sql", import.meta.url), "utf8"),
  pending: readFileSync(new URL("./sql/candidates/aif_tiktok_first_link_pending_denied_candidate.sql", import.meta.url), "utf8"),
};

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function driverFixture({ observe, reuse = false, timeoutMs, release } = {}) {
  const leases = [];
  const statements = [];
  const commands = [];
  const events = [];
  let checkouts = 0;
  const driver = {
    async checkout() {
      checkouts++;
      if (reuse && leases.length) return leases[0];
      const id = leases.length + 1;
      let active = true;
      const lease = {
        isActive: () => active,
        release() {
          events.push([id, "release"]);
          if (!release || release()) active = false;
        },
        discard() {
          events.push([id, "discard"]);
          active = false;
        },
        async execute(command) {
          const { phase, text, values } = command;
          commands.push(command);
          events.push([id, phase]);
          if (phase === "statement") {
            statements.push({ text, values: values.map((value) => Buffer.isBuffer(value) ? Buffer.from(value) : value) });
          }
          const tags = { begin: "BEGIN", statement: "SELECT 1", commit: "COMMIT", rollback: "ROLLBACK" };
          const inTransaction = phase === "begin" || phase === "statement";
          const frames = [
            { checkout: lease, command, kind: "complete", tag: tags[phase],
              ...(phase === "statement" ? { rows: [[true]] } : {}) },
            { checkout: lease, command, kind: "ready", status: inTransaction ? "T" : "I" },
          ];
          return observe ? observe(command, frames, lease) : frames;
        },
      };
      leases.push(lease);
      return lease;
    },
  };
  return { ...createTikTokFirstLinkCommitTransport(driver, timeoutMs), driver, events, leases, statements, commands,
    get checkouts() { return checkouts; } };
}

const names = [
  ["issue", "issue", "main"],
  ["consumeDenied", "consume_denied", "pending"],
  ["consume", "consume", "main"],
  ["save", "save", "main"],
];

test("binds the four fixed SQL signatures and emits the existing exact ACK shapes", async () => {
  const f = driverFixture({
    observe(command, frames) {
      return command.phase === "statement" && command.run.operation === "consumeDenied"
        ? [{ ...frames[0], rows: [[false]] }, frames[1]] : frames;
    },
  });
  const denialBinding = { ...binding, expectedRevision: 2, subject };
  const replies = [
    await f.writeState("issue", { binding, state }),
    await f.writeState("consumeDenied", { binding: denialBinding, state }),
    await f.transport.call("consume", consume),
    await f.transport.call("save", save),
  ];

  const authority = [memberId, "sandbox", 3, appScope, 4, 0];
  const stateParams = [state.stateHash, state.browserNonceHash, TIKTOK_CALLBACK_URI, state.expiresAt];
  const values = [
    [...authority, ...stateParams],
    [...authority.slice(0, -1), 2, subject, ...stateParams],
    [...authority, ...stateParams, receiptHash],
    [...authority, state.stateHash, receipt, subject, accessBox, refreshBox, save.p_access_expiry, save.p_refresh_expiry],
  ];
  for (const [index, [operation, fn, source]] of names.entries()) {
    const signature = new RegExp(`create function aif_tiktok_first_link_lab\\.${fn}\\(([\\s\\S]+?)\\)\\s*returns boolean`).exec(signatureFiles[source]);
    assert.ok(signature);
    const casts = signature[1].trim().split(/,\s*/).map((formal, i) => `$${i + 1}::${formal.trim().split(/\s+/)[1]}`);
    assert.equal(f.statements[index].text, `SELECT aif_tiktok_first_link_lab.${fn}(${casts.join(", ")})`);
    assert.deepEqual(f.statements[index].values, values[index]);
    const { statementSessionId } = replies[index];
    assert.match(statementSessionId, /^[0-9a-f-]{36}$/);
    assert.deepEqual(replies[index], { data: index !== 1, error: null, completion: "committed", operation,
      ...(index < 2 ? { stateHash: state.stateHash } : { receiptHash }),
      statementSessionId, commitSessionId: statementSessionId, commitTag: "COMMIT" });
    assert.deepEqual(f.events.filter(([id]) => id === index + 1).map(([, phase]) => phase),
      ["begin", "statement", "commit", "release"]);
  }
  assert.notEqual(receiptHash, hash(receipt.toString("hex")));
  assert.ok(signatureFiles.main.includes("pg_catalog.encode(pg_catalog.sha256(p_receipt), 'hex')"));
  assert.equal(new Set(replies.map((ack) => ack.statementSessionId)).size, 4);
  assert.equal(f.checkouts, 4);
});

test("rejects unknown operations and mismatched binding, digest and receipt inputs before checkout", async () => {
  const f = driverFixture();
  assert.equal(await f.writeState("constructor", { binding, state }), null);
  assert.equal(await f.writeState("issue", { binding: { ...binding, keyGeneration: 5 }, state }), null);
  assert.equal(await f.transport.call("issue", consume), null);
  assert.equal(await f.transport.call("save", consume), null);
  assert.equal(await f.transport.call("consume", { ...consume, p_receipt_hash: "other" }), null);
  assert.equal(await f.transport.call("save", { ...save, p_receipt: Buffer.alloc(31) }), null);
  assert.equal(f.checkouts, 0);
});

test("copies the binary pair before checkout and clears its own copies after binding", async () => {
  const wait = deferred();
  const f = driverFixture();
  const adapter = createTikTokFirstLinkCommitTransport({ async checkout() {
    await wait.promise;
    return f.driver.checkout();
  } });
  const candidate = { ...save, p_receipt: Buffer.from(receipt), p_access: Buffer.from(accessBox), p_refresh: Buffer.from(refreshBox) };
  const result = adapter.transport.call("save", candidate);
  candidate.p_receipt.fill(17);
  candidate.p_access.fill(18);
  candidate.p_refresh.fill(19);
  wait.resolve();
  assert.equal((await result).receiptHash, receiptHash);
  assert.deepEqual(f.statements[0].values.slice(7, 11), [receipt, subject, accessBox, refreshBox]);
  const params = f.commands.find(({ phase }) => phase === "statement").values;
  assert.ok(params.slice(7, 11).every((bytes) => bytes.every((byte) => byte === 0)));
  assert.ok(candidate.p_access.every((byte) => byte === 18));
});

for (const [name, rows] of [
  ["no rows", []], ["multiple rows", [[true], [false]]], ["multiple columns", [[true, false]]],
  ["string boolean", [["t"]]], ["null boolean", [[null]]], ["named columns", [{ result: true }]],
]) {
  test(`rejects ${name} and rolls back only an observed open transaction`, async () => {
    const f = driverFixture({ observe: ({ phase }, frames) => phase === "statement" ? [{ ...frames[0], rows }, frames[1]] : frames });
    assert.equal(await f.transport.call("consume", consume), null);
    assert.deepEqual(f.events.map(([, phase]) => phase), ["begin", "statement", "rollback", "discard"]);
  });
}

for (const [name, phase, corrupt] of [
  ["idle during begin", "begin", ([done, ready]) => [done, { ...ready, status: "I" }]],
  ["idle before commit", "statement", ([done, ready]) => [done, { ...ready, status: "I" }]],
  ["missing command complete from commit", "commit", ([, ready]) => [ready]],
  ["missing ready from commit", "commit", ([done]) => [done]],
  ["idle before command complete", "commit", ([done, ready]) => [ready, done]],
  ["unexpected extra frame", "commit", ([done, ready]) => [done, ready, ready]],
  ["rollback returned for commit", "commit", ([done, ready]) => [{ ...done, tag: "ROLLBACK" }, ready]],
  ["error state after commit", "commit", ([done, ready]) => [done, { ...ready, status: "E" }]],
  ["transaction still active after commit", "commit", ([done, ready]) => [done, { ...ready, status: "T" }]],
  ["same metadata on an unrelated command", "commit", ([done, ready]) => [{ ...done, command: { ...done.command } }, ready]],
  ["foreign checkout idle on commit", "commit", ([done, ready]) => [done, { ...ready, checkout: {} }]],
  ["binary pair proof from another operation", "statement", ([done, ready]) =>
    [{ ...done, command: { ...done.command, run: { ...done.command.run, receiptHash: hash("another receipt") } } }, ready]],
  ["unavailable result with sensitive driver diagnostics", "commit", () => { throw new Error("synthetic private driver diagnostic"); }],
]) {
  test(`discards on ${name} without another attempt`, async () => {
    const f = driverFixture({ observe: (command, frames) => phase === command.phase ? corrupt(frames) : frames });
    assert.equal(await f.transport.call("save", save), null);
    const stages = ["begin", "statement", "commit"];
    assert.deepEqual(f.events.map(([, event]) => event), [...stages.slice(0, stages.indexOf(phase) + 1), "discard"]);
    assert.equal(f.checkouts, 1);
  });
}

test("discards a checkout returned during the statement, before attempting commit", async () => {
  const f = driverFixture({ observe({ phase }, frames, lease) {
    if (phase === "statement") lease.release();
    return frames;
  } });
  assert.equal(await f.transport.call("consume", consume), null);
  assert.deepEqual(f.events.map(([, phase]) => phase), ["begin", "statement", "release", "discard"]);
});

test("a release that failed to retire the checkout emits no ACK", async () => {
  const f = driverFixture({ release: () => false });
  assert.equal(await f.transport.call("consume", consume), null);
  assert.deepEqual(f.events.map(([, phase]) => phase), ["begin", "statement", "commit", "release", "discard"]);
});

test("immediately redelivering a released checkout invokes no lease methods and emits no ACK", async () => {
  const f = driverFixture({ reuse: true });
  assert.equal((await f.transport.call("consume", consume)).data, true);
  const eventsAfterRelease = [...f.events];
  assert.equal(await f.transport.call("save", save), null);
  assert.deepEqual(f.events, eventsAfterRelease);
});

test("redelivering a released checkout leaves an unrelated active checkout alone", async () => {
  const beganStatement = deferred();
  const resume = deferred();
  const f = driverFixture({ async observe({ phase, run }, frames) {
    if (phase === "statement" && run.operation === "save") {
      beganStatement.resolve();
      await resume.promise;
    }
    return frames;
  } });
  let acquisitions = 0;
  const { transport, writeState } = createTikTokFirstLinkCommitTransport({
    async checkout() {
      return ++acquisitions === 3 ? f.leases[0] : f.driver.checkout();
    },
  });
  assert.equal((await transport.call("consume", consume)).data, true);
  const pending = transport.call("save", save);
  await beganStatement.promise;
  const eventsBeforeDuplicate = [...f.events];
  const duplicate = await writeState("issue", { binding, state });
  resume.resolve();
  const saved = await pending;
  assert.equal(duplicate, null);
  assert.equal(saved?.data, true);
  assert.deepEqual(f.events, [...eventsBeforeDuplicate, [2, "commit"], [2, "release"]]);
});

test("a released checkout redelivered after an acquisition timeout invokes no lease methods", async () => {
  const f = driverFixture();
  const late = deferred();
  let first = true;
  const { transport } = createTikTokFirstLinkCommitTransport({
    async checkout() {
      if (!first) return late.promise;
      first = false;
      return f.driver.checkout();
    },
  }, 20);
  assert.equal((await transport.call("consume", consume)).data, true);
  const eventsAfterRelease = [...f.events];
  assert.equal(await transport.call("save", save), null);
  late.resolve(f.leases[0]);
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(f.events, eventsAfterRelease);
});

test("a throwing release remains unconfirmed and permits one discard", async () => {
  const f = driverFixture({ reuse: true, release() { throw new Error("synthetic release failure"); } });
  assert.equal(await f.transport.call("consume", consume), null);
  assert.equal(await f.transport.call("save", save), null);
  assert.deepEqual(f.events.map(([, phase]) => phase), ["begin", "statement", "commit", "release", "discard"]);
});

test("a throwing rollback remains unconfirmed and permits one discard", async () => {
  const f = driverFixture({ reuse: true, observe({ phase }, frames) {
    if (phase === "statement") return [{ ...frames[0], rows: [] }, frames[1]];
    if (phase === "rollback") throw new Error("synthetic rollback failure");
    return frames;
  } });
  assert.equal(await f.transport.call("consume", consume), null);
  assert.equal(await f.transport.call("save", save), null);
  assert.deepEqual(f.events.map(([, phase]) => phase), ["begin", "statement", "rollback", "discard"]);
});

test("concurrent reuse of one active lease invalidates both attempts", async () => {
  const wait = deferred();
  const beganStatement = deferred();
  const f = driverFixture({ reuse: true, async observe({ phase }, frames) {
    if (phase === "statement") {
      beganStatement.resolve();
      await wait.promise;
    }
    return frames;
  } });
  const first = f.transport.call("consume", consume);
  await beganStatement.promise;
  assert.equal(await f.transport.call("save", save), null);
  wait.resolve();
  assert.equal(await first, null);
  assert.deepEqual(f.events.map(([, phase]) => phase), ["begin", "statement", "discard"]);
});

test("the same operation and digest on concurrent leases cannot swap completion and idle", async () => {
  const observations = [];
  const f = driverFixture({ observe({ phase }, frames) {
    if (phase !== "commit") return frames;
    const wait = deferred();
    observations.push({ frames, wait });
    if (observations.length === 2) {
      const [first, second] = observations;
      first.wait.resolve([first.frames[0], second.frames[1]]);
      second.wait.resolve([first.frames[0], second.frames[1]]);
    }
    return wait.promise;
  } });
  assert.deepEqual(await Promise.all([f.transport.call("consume", consume), f.transport.call("consume", consume)]), [null, null]);
  assert.deepEqual(f.events.filter(([, phase]) => ["discard", "release"].includes(phase)), [[1, "discard"], [2, "discard"]]);
});

test("timed out checkout is discarded if it arrives late, with zero commands", async () => {
  const f = driverFixture();
  const late = deferred();
  const result = createTikTokFirstLinkCommitTransport({ checkout: () => late.promise }, 20).transport.call("consume", consume);
  assert.equal(await result, null);
  late.resolve(await f.driver.checkout());
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(f.events, [[1, "discard"]]);
});

for (const stalledPhase of ["statement", "commit"]) {
  test(`a late ${stalledPhase} after timeout cannot restore evidence`, async () => {
    const late = deferred();
    let sent;
    const f = driverFixture({ timeoutMs: 20, observe({ phase }, frames) {
      if (phase !== stalledPhase) return frames;
      sent = frames;
      return late.promise;
    } });
    assert.equal(await f.transport.call("consume", consume), null);
    const stages = stalledPhase === "commit" ? ["begin", "statement", "commit"] : ["begin", "statement"];
    assert.deepEqual(f.events.map(([, phase]) => phase), [...stages, "discard"]);
    late.resolve(sent);
    await new Promise((done) => setImmediate(done));
    assert.deepEqual(f.events.map(([, phase]) => phase), [...stages, "discard"]);
  });
}

function sandboxHttp({ loseCommitFor, returnFalseFor, denied } = {}) {
  let pendingState;
  let exchangeCount = 0;
  let serial = 0;
  const f = driverFixture({ observe(command, frames) {
    if (command.phase === "statement" && command.run.operation === "issue") {
      pendingState = { ...state, stateHash: command.values[6], browserNonceHash: command.values[7], expiresAt: command.values[9] };
    }
    if (command.phase === "statement" && command.run.operation === returnFalseFor) {
      return [{ ...frames[0], rows: [[false]] }, frames[1]];
    }
    return command.phase === "commit" && command.run.operation === loseCommitFor ? [frames[0]] : frames;
  } });
  const handlers = createTikTokFirstLinkOAuthHttp({
    transport: f.transport,
    writeState: f.writeState,
    env: { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: memberId },
    now: () => now,
    entropy: (size) => Buffer.alloc(size, ++serial),
    tokenKeys: { keyId: "synthetic-checkout", firstLinkTokenKey: Buffer.alloc(32, 29).toString("base64") },
    async checkAccess() { return { allowed: true, memberId }; },
    async loadContext() { return { binding, clientKey: "synthetic-key" }; },
    async loadPendingState(lookup) {
      return lookup.stateHash === pendingState?.stateHash ? { binding, state: pendingState } : null;
    },
    async exchangeCode({ context }) {
      exchangeCount++;
      return { ...context, kind: "confirmed", subject, accessToken: "synthetic-access", refreshToken: "synthetic-refresh",
        scopes: TIKTOK_SCOPES, accessExpiresAtMs: now + 180_000, refreshExpiresAtMs: now + 360_000 };
    },
  });
  return {
    ...f,
    get exchangeCount() { return exchangeCount; },
    async start() {
      return handlers.start(new Request(`${TIKTOK_SANDBOX_ORIGIN}/api/tiktok/start`, {
        method: "POST", headers: { Origin: TIKTOK_SANDBOX_ORIGIN },
      }));
    },
    async callback(start) {
      const token = new URL(start.headers.get("Location")).searchParams.get("state");
      const params = new URLSearchParams(denied ? { state: token, error: "access_denied" }
        : { state: token, code: "synthetic-code", scopes: TIKTOK_SCOPES.join(",") });
      return handlers.callback(new Request(`${TIKTOK_CALLBACK_URI}?${params}`, {
        headers: { Cookie: start.headers.get("Set-Cookie").split(";", 1)[0] },
      }));
    },
  };
}

// Fixed guidance addresses are written here as test data (Master msg_ae8f557bbd81), not read from the implementation.
for (const [description, options, operations, outcome, expired, exchanged, location] of [
  ["success", {}, ["issue", "consume", "save"], "exchanged", true, 1, "https://ai-influencer.buylife.xyz/?tiktok=connected"],
  ["denial", { denied: true }, ["issue", "consumeDenied"], "denied", true, 0, "https://ai-influencer.buylife.xyz/?tiktok=cancelled"],
  ["denial without proof", { denied: true, loseCommitFor: "consumeDenied" }, ["issue", "consumeDenied"], "failed", false, 0, "https://ai-influencer.buylife.xyz/?tiktok=failed"],
  ["committed false consume", { returnFalseFor: "consume" }, ["issue", "consume"], "failed", false, 0, "https://ai-influencer.buylife.xyz/?tiktok=failed"],
  ["consume without proof", { loseCommitFor: "consume" }, ["issue", "consume"], "failed", false, 0, "https://ai-influencer.buylife.xyz/?tiktok=failed"],
  ["save without proof", { loseCommitFor: "save" }, ["issue", "consume", "save"], "failed", true, 1, "https://ai-influencer.buylife.xyz/?tiktok=failed"],
]) {
  test(`preserves HTTP and store behavior for ${description}`, async () => {
    const f = sandboxHttp(options);
    const start = await f.start();
    assert.equal(start.status, 303);
    const { outcome: actualOutcome, response: result } = await f.callback(start);
    assert.equal(actualOutcome, outcome);
    assert.equal(result.status, 303);
    assert.equal(result.headers.get("Location"), location);
    assert.equal(result.headers.get("Set-Cookie")?.includes("Max-Age=0") ?? false, expired);
    assert.equal(result.headers.get("Cache-Control"), "no-store");
    assert.equal(result.headers.get("Referrer-Policy"), "no-referrer");
    const headers = JSON.stringify([...result.headers]);
    assert.ok(["synthetic-access", "synthetic-refresh", "synthetic-code", "synthetic-key", receiptHash]
      .every((value) => !headers.includes(value)));
    assert.equal(f.exchangeCount, exchanged);
    assert.deepEqual(f.commands.filter(({ phase }) => phase === "statement").map(({ run }) => run.operation), operations);
    const consumeCommand = f.commands.find(({ phase, run }) => phase === "statement" && run.operation === "consume");
    const saveCommand = f.commands.find(({ phase, run }) => phase === "statement" && run.operation === "save");
    if (saveCommand) {
      assert.equal(consumeCommand.run.receiptHash, saveCommand.run.receiptHash);
      assert.equal(hash(f.statements.at(-1).values[7]), saveCommand.run.receiptHash);
    }
  });
}

test("HTTP never issues a nonce for an unconfirmed commit", async () => {
  const f = sandboxHttp({ loseCommitFor: "issue" });
  const result = await f.start();
  assert.equal(result.status, 403);
  assert.equal(result.headers.get("Set-Cookie"), null);
  assert.equal(f.exchangeCount, 0);
  assert.deepEqual(f.events.map(([, phase]) => phase), ["begin", "statement", "commit", "discard"]);
});
