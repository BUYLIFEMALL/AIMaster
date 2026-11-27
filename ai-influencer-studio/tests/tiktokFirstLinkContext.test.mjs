// AIF-TIKTOK-FIRST-LINK-CONTEXT-COMPOSITION-LOCAL (2026-11-27, Claude-sns CC-SNS-01, Master msg_95ecc296da0e).
// Synthetic dependencies only: no database, key, provider or route. The loader receives only the scope that the
// adapter derived from the verified session, reads the member's current app pair once through the existing
// credential store, and looks up the first-link context only for that returned generation.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test from "node:test";

const sha = (value) => createHash("sha256").update(value).digest("hex");
const lf = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
for (const [file, expected] of [
  ["../src/lib/tiktok/credentialStore.ts", "ada11d30817d"],
  ["../src/lib/tiktok/firstLinkOAuthHttp.ts", "5f1543c62c66"],
  ["../src/lib/tiktok/config.ts", "80ca566aee38"],
  ["./sql/candidates/aif_tiktok_first_link_context_candidate.sql", "82a37a860377"],
]) {
  const blob = createHash("sha1").update(`blob ${Buffer.byteLength(lf(file))}\0`).update(lf(file)).digest("hex");
  assert.equal(blob.slice(0, 12), expected, `Fixed dependency changed: ${file}`);
}

register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    if (!(context.parentURL ?? "").includes("/lib/tiktok/")) return next(specifier, context);
    if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier.startsWith("./") && !/\\.[a-z]+$/.test(specifier)) return next(specifier + ".ts", context);
    return next(specifier, context);
  }
`));
const { createTikTokFirstLinkContextLoader } = await import("../src/lib/tiktok/firstLinkContext.ts");
const { createTikTokFirstLinkOAuthHttp } = await import("../src/lib/tiktok/firstLinkOAuthHttp.ts");
const { TIKTOK_SANDBOX_ORIGIN, TIKTOK_AUTHORIZE_URL } = await import("../src/lib/tiktok/config.ts");

const memberId = "11111111-1111-4111-8111-111111111111";
const otherMember = "22222222-2222-4222-8222-222222222222";
const clientKey = "synthetic-public-client-key";
const clientSecret = "synthetic-private-client-secret";
const boxes = { key: "synthetic-sealed-key-box", secret: "synthetic-sealed-secret-box" };
const subject = Buffer.from([0, 0xff, 9, 0x80]);
const PRIVATE = [clientSecret, boxes.key, boxes.secret, "synthetic-private-diagnostic"];

function harness(options = {}) {
  const calls = { credentials: [], context: [], crypto: [] };
  const app = { generation: 3, enabled: true, ...options.app };
  let generationReads = 0;
  let contextRow = { app_generation: "3", app_scope: "synthetic-app-É", approval_epoch: "1", current_revision: "0", subject: null, ...options.row };
  const credentialTransport = {
    kind: "direct-sql",
    async call(name, args) {
      calls.credentials.push([name, { ...args }]);
      if (options.credentialThrow) throw new Error("synthetic-private-diagnostic");
      if (name === "get_app_generation") {
        generationReads += 1;
        // rotateAfter: the member re-registers the app after that many generation reads.
        const generation = options.rotateAfter !== undefined && generationReads > options.rotateAfter ? app.generation + 1 : app.generation;
        return { data: options.noApp ? [] : [{ generation: String(generation), enabled: app.enabled }], error: null, completion: "read" };
      }
      if (name === "get_app_pair") return { data: [{ client_key_box: boxes.key, client_secret_box: boxes.secret }], error: null, completion: "read" };
      return { data: null, error: { message: "unexpected" }, completion: "read" };
    },
  };
  const crypto = {
    openPair(meta, sealed) {
      calls.crypto.push({ ...meta });
      return sealed.tiktok_sandbox_client_key === boxes.key && sealed.tiktok_sandbox_client_secret === boxes.secret
        ? { clientKey, clientSecret } : null;
    },
  };
  const contextTransport = {
    kind: "direct-sql",
    async call(name, args) {
      calls.context.push([name, { ...args }]);
      if (options.contextThrow) throw new Error("synthetic-private-diagnostic");
      if (options.contextResult) return options.contextResult(contextRow);
      return { data: options.rows ?? [contextRow], error: null, completion: "read" };
    },
  };
  const loadContext = createTikTokFirstLinkContextLoader({
    credentials: { transport: options.credentialTransport ?? credentialTransport, crypto },
    context: Object.hasOwn(options, "contextTransport") ? options.contextTransport : contextTransport,
  });
  return { calls, loadContext, setRow(patch) { contextRow = { ...contextRow, ...patch }; } };
}

const scope = { memberId, mode: "sandbox" };
const firstBinding = { memberId, mode: "sandbox", appScope: "synthetic-app-É", keyGeneration: 3, approvalGeneration: 1, expectedRevision: 0, subject: null };

function noPrivate(value) {
  const text = JSON.stringify(value, (_k, v) => (v instanceof Uint8Array ? Buffer.from(v).toString("hex") : v));
  for (const secret of PRIVATE) assert.ok(!text.includes(secret), `leaked ${secret}`);
}

test("first link: verified scope reaches both reads unchanged and only binding + client key come back", async () => {
  const h = harness();
  const result = await h.loadContext({ ...scope });
  assert.deepEqual(Object.keys(result).sort(), ["binding", "clientKey"]);
  assert.equal(result.clientKey, clientKey);
  assert.deepEqual(result.binding, firstBinding);
  assert.deepEqual(Object.keys(result.binding).sort(), ["appScope", "approvalGeneration", "expectedRevision", "keyGeneration", "memberId", "mode", "subject"]);
  noPrivate(result);
  assert.deepEqual(h.calls.credentials, [
    ["get_app_generation", { p_user_id: memberId, p_environment: "sandbox" }],
    ["get_app_pair", { p_user_id: memberId, p_environment: "sandbox", p_generation: 3 }],
  ]);
  assert.deepEqual(h.calls.crypto, [{ memberId, mode: "sandbox", keyGeneration: 3 }]);
  assert.deepEqual(h.calls.context, [["get_first_link_context", { p_user: memberId, p_environment: "sandbox", p_expected_generation: 3 }]]);
});

test("connected: revision and subject come back as an independent copy", async () => {
  const raw = Buffer.from(subject);
  const h = harness({ row: { current_revision: 4, approval_epoch: 2, subject: raw } });
  const result = await h.loadContext({ ...scope });
  assert.deepEqual({ ...result.binding, subject: null }, { ...firstBinding, approvalGeneration: 2, expectedRevision: 4 });
  assert.ok(Buffer.isBuffer(result.binding.subject) && result.binding.subject.equals(subject));
  raw.fill(0);
  assert.ok(result.binding.subject.equals(subject), "Caller-visible subject must not alias transport bytes");
});

test("scope extras cannot steer the generation, member or mode used for either read", async () => {
  const h = harness();
  const result = await h.loadContext({ ...scope, keyGeneration: 99, generation: 99, expectedGeneration: 99, p_user: otherMember });
  assert.equal(result.binding.keyGeneration, 3);
  assert.equal(h.calls.context[0][1].p_expected_generation, 3);
  assert.equal(h.calls.context[0][1].p_user, memberId);
  for (const [, args] of h.calls.credentials) assert.equal(args.p_user_id, memberId);
});

test("invalid or unverified scopes make no reads", async () => {
  for (const bad of [null, undefined, {}, { memberId }, { mode: "sandbox" }, { memberId: "not-a-uuid", mode: "sandbox" },
    { memberId: "AAAAAAAA-1111-4111-8111-111111111111", mode: "sandbox" }, { memberId: ` ${memberId}`, mode: "sandbox" },
    { memberId, mode: "production" }, { memberId, mode: "Sandbox" }]) {
    const h = harness();
    assert.equal(await h.loadContext(bad), null, JSON.stringify(bad));
    assert.deepEqual([h.calls.credentials.length, h.calls.context.length], [0, 0]);
  }
});

test("no usable app pair: no context lookup", async () => {
  for (const options of [{ noApp: true }, { app: { enabled: false } }, { credentialThrow: true }]) {
    const h = harness(options);
    assert.equal(await h.loadContext({ ...scope }), null, JSON.stringify(options));
    assert.equal(h.calls.context.length, 0);
  }
});

test("generation mismatch, replaced generation or empty context returns null", async () => {
  for (const options of [{ row: { app_generation: 4 } }, { row: { app_generation: "2" } }, { rows: [] }]) {
    const h = harness(options);
    assert.equal(await h.loadContext({ ...scope }), null, JSON.stringify(options));
  }
});

test("malformed read envelopes return null", async () => {
  const results = [
    (row) => ({ data: [row], error: { message: "synthetic-private-diagnostic" }, completion: "read" }),
    (row) => ({ data: [row], error: null, completion: "committed" }),
    (row) => ({ data: [row], error: null, completion: "read", status: 200 }),
    (row) => ({ data: [row], error: null }),
    (row) => ({ data: [row, row], error: null, completion: "read" }),
    (row) => ({ data: row, error: null, completion: "read" }),
    () => null,
  ];
  for (const contextResult of results) assert.equal(await harness({ contextResult }).loadContext({ ...scope }), null);
  assert.equal(await harness({ contextTransport: { kind: "postgrest", call: async () => ({}) } }).loadContext({ ...scope }), null);
  assert.equal(await harness({ contextTransport: null }).loadContext({ ...scope }), null);
});

test("row values outside the readBinding and SQL contract return null", async () => {
  const bad = [
    { extra: 1 }, { subject: undefined, current_revision: 0, app_scope: "x", approval_epoch: 1, app_generation: 3, drop: "subject" },
    { approval_epoch: 0 }, { approval_epoch: "-1" }, { approval_epoch: 1.5 }, { current_revision: -1 },
    { current_revision: Number.MAX_SAFE_INTEGER }, { current_revision: "9007199254740991" }, { current_revision: "01" },
    { current_revision: 0, subject }, { current_revision: 1, subject: null }, { current_revision: 1, subject: Buffer.alloc(0) },
    { current_revision: 1, subject: Buffer.alloc(1025, 1) }, { current_revision: 1, subject: "\\x00ff" },
    { app_scope: "" }, { app_scope: "a".repeat(1025) }, { app_scope: "é".repeat(513) }, { app_scope: "a\0b" }, { app_scope: 7 },
  ];
  for (const patch of bad) {
    const row = { app_generation: 3, app_scope: "synthetic-app-É", approval_epoch: 1, current_revision: 0, subject: null, ...patch };
    if (patch.drop) delete row[patch.drop];
    delete row.drop;
    assert.equal(await harness({ rows: [row] }).loadContext({ ...scope }), null, JSON.stringify(patch));
  }
  const top = harness({ row: { current_revision: "9007199254740990", subject } });
  assert.equal((await top.loadContext({ ...scope })).binding.expectedRevision, 9007199254740990, "Highest issuable revision");
});

test("exceptions are swallowed without logging any diagnostic", async () => {
  const seen = [];
  const original = { error: console.error, warn: console.warn, log: console.log, info: console.info };
  for (const level of Object.keys(original)) console[level] = (...args) => seen.push(args);
  try {
    assert.equal(await harness({ contextThrow: true }).loadContext({ ...scope }), null);
    assert.equal(await harness({ credentialThrow: true }).loadContext({ ...scope }), null);
  } finally {
    Object.assign(console, original);
  }
  assert.deepEqual(seen, []);
});

test("source stays read-only and secret-free", () => {
  const source = lf("../src/lib/tiktok/firstLinkContext.ts");
  for (const banned of ["clientSecret", "process.env", "console.", "register(", "disable(", "set_app_pair", "writeState", "issue", "consume", "fetch("]) {
    assert.ok(!source.includes(banned), `source references ${banned}`);
  }
  assert.ok(source.startsWith('import "server-only";'));
});

function adapter(h) {
  const verified = new WeakSet();
  const issued = [];
  let contextLoads = 0;
  let draw = 0;
  const handlers = createTikTokFirstLinkOAuthHttp({
    env: { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: memberId },
    tokenKeys: { keyId: "synthetic-compose-v1", firstLinkTokenKey: Buffer.alloc(32, 7).toString("base64") },
    now: () => 1_795_636_800_000,
    entropy: (size) => Buffer.alloc(size, ++draw),
    transport: { kind: "direct-sql", async call() { throw new Error("start must not call the token transport"); } },
    async checkAccess(request) { return verified.has(request) ? { allowed: true, memberId } : { allowed: false }; },
    async loadContext(s) { contextLoads += 1; return h.loadContext(s); },
    // After recheck the adapter confirms its own issued state is still visible; return exactly what was issued.
    async loadPendingState(lookup) {
      const hit = issued.find((i) => i.stateHash === lookup.stateHash && i.binding.memberId === lookup.memberId && lookup.mode === "sandbox");
      return hit ? { state: { ...hit.state }, binding: { ...hit.binding } } : null;
    },
    async writeState(operation, { binding, state }) {
      issued.push({ operation, binding: { ...binding, subject: binding.subject }, stateHash: state.stateHash, state: { ...state } });
      const session = "synthetic-checkout:1";
      return { data: true, error: null, completion: "committed", operation, stateHash: state.stateHash,
        statementSessionId: session, commitSessionId: session, commitTag: "COMMIT" };
    },
    async exchangeCode() { throw new Error("start must not exchange"); },
  });
  const startRequest = (verify = true) => {
    const request = new Request(`${TIKTOK_SANDBOX_ORIGIN}/api/tiktok/start`, { method: "POST", headers: { Origin: TIKTOK_SANDBOX_ORIGIN } });
    if (verify) verified.add(request);
    return handlers.start(request);
  };
  return { startRequest, issued, loads: () => contextLoads };
}

test("the existing adapter accepts the composed context and starts the sandbox flow; recheck reloads the same context", async () => {
  const h = harness();
  const { startRequest, issued, loads } = adapter(h);
  const response = await startRequest();
  assert.equal(response.status, 303);
  const location = new URL(response.headers.get("location"));
  assert.equal(location.origin + location.pathname, TIKTOK_AUTHORIZE_URL);
  assert.equal(location.searchParams.get("client_key"), clientKey);
  assert.deepEqual(issued.map((i) => [i.operation, i.binding]), [["issue", firstBinding]]);
  assert.equal(loads(), 2, "current() before issue and recheck() after it");
  assert.deepEqual(h.calls.context.map(([, args]) => args.p_expected_generation), [3, 3]);
  for (const [name] of h.calls.context) assert.equal(name, "get_first_link_context");
  noPrivate([...response.headers]);

  const before = h.calls.credentials.length;
  assert.equal((await startRequest(false)).status, 403);
  assert.equal(h.calls.credentials.length, before, "Rejected access must not read the app pair");
});

test("an app re-registration between issue and recheck makes the adapter refuse the start", async () => {
  // Two generation reads in current(); the third (recheck) sees the next generation, whose context row is absent.
  const h = harness({ rotateAfter: 1 });
  const { startRequest, issued, loads } = adapter(h);
  const response = await startRequest();
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("location"), null);
  assert.deepEqual(issued.map((i) => i.binding.keyGeneration), [3], "Issued under generation 3 only");
  assert.equal(loads(), 2);
  assert.deepEqual(h.calls.context.map(([, args]) => args.p_expected_generation), [3, 4], "Recheck asked only for the new generation");
});
