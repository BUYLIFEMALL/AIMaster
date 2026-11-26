// Run separately: node --test tests/sql/tiktok_oauth_token_callback_commit.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";

const DB = "qa_aif_tiktok_token_envelopes_20261126";
const WRITER = "aif_tt_token_lab_writer";
const READER = "aif_tt_token_lab_reader";
const LAB = "aif_tiktok_token_envelope_lab";
const APP = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const ACCOUNT = "fixture-account-primary";
const NOW_MS = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const CONSUME = "consume_with_receipt";
const SAVE = "save_connection";
const hash = (value) => createHash("sha256").update(value).digest("hex");

function pinned(file, expected) {
  const text = readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(hash(text), expected, `${file} differs from the approved bytes`);
  return text;
}
const sql = [
  pinned("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"),
  pinned("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"),
  pinned("./candidates/aif_tiktok_token_envelope_candidate.sql", "88d33ddd4cacbe2f2a6523786582e132b566e3bc95664b65b555ecb537d2d543"),
].join("\n");
pinned("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
for (const [file, digest] of [
  ["flow.ts", "90ede6caf33cc60a50c679eed9f14a20742fbd3e5149a940f308ded89101a8cb"],
  ["tokenConnectionStore.ts", "89da78dac8c6c67f740ff0cdf93a5f641048d2a2016cddc1b5e5a4886913202f"],
  ["tokenEnvelopes.ts", "efb987c4148e9a5a17539767df1b2b1f1bf4680063f50eef3bdec488fb633e57"],
  ["http.ts", "7044b9bfdbdbe675f0e84229963b78cf8dfaa56cfceef1cbaf832751f8cce940"],
  ["config.ts", "7f9f725575e7e484c0d89f377f62e9c1c870f586c7fb4335dd7ea3dc977e6f2b"],
  ["oauth.ts", "e294a2e76392bf73d4132f70a52bc4c4c341106bec8c8e38667cdc136c0692ff"],
  ["connectionStore.ts", "f66a4cc1ea174de23d2b30c058a947f03fb94d12094732fc24ed869933929c6e"],
]) pinned(`../../src/lib/tiktok/${file}`, digest);

const { requireLocalFixtureTarget } = await import("./_fixtureGuard.mjs");
const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };
let modules;
if (target.available) {
  register("data:text/javascript," + encodeURIComponent(`
    export function resolve(specifier, context, next) {
      if ((context.parentURL ?? "").includes("/lib/tiktok/")) {
        if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
        if (["./config", "./flow", "./oauth", "./connectionStore", "./tokenEnvelopes"].includes(specifier)) {
          return next(specifier + ".ts", context);
        }
      }
      return next(specifier, context);
    }
  `));
  modules = Object.assign({}, await import("../../src/lib/tiktok/flow.ts"), await import("../../src/lib/tiktok/http.ts"),
    await import("../../src/lib/tiktok/tokenConnectionStore.ts"), await import("../../src/lib/tiktok/tokenEnvelopes.ts"),
    await import("../../src/lib/tiktok/config.ts"));
}

const privateSession = `\\set VERBOSITY sqlstate
set log_statement = 'none';
set log_duration = off;
set log_min_duration_statement = -1;
set log_min_duration_sample = -1;
set log_transaction_sample_rate = 0;
set log_min_error_statement = 'panic';
set log_min_messages = 'panic';
set standard_conforming_strings = on;
set statement_timeout = '12s';
set idle_in_transaction_session_timeout = '20s';`;
const sqlState = (stderr) => /\b(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b/.exec(stderr ?? "")?.[1] ?? null;

function q(query, db = DB) {
  const result = target.docker.runSync(target.docker.psqlArgs(db), { input: `${privateSession}\n${query}\n`, timeout: 15_000 });
  assert.ok(result.status === 0, `Fixture query failed (${sqlState(result.stderr) ?? "no SQLSTATE"})`);
  return result.stdout?.trim() ?? "";
}

function lit(value) {
  if (Number.isSafeInteger(value)) return String(value);
  if (Array.isArray(value)) return `array[${value.map(lit).join(", ")}]::text[]`;
  assert.ok(typeof value === "string", "Invalid fixture SQL argument type");
  return "'" + value.replaceAll("'", "''") + "'";
}

const asRole = (role, query) => `set session authorization ${role}; ${query}`;
const invocation = (name, args) => `${name}(${args.map(lit).join(", ")})`;
const call = (role, name, args) => asRole(role, `select ${invocation(name, args)};`);
const roles = [WRITER, READER];
const dbInfo = `select oid || '|' || (pg_get_userbyid(datdba) = current_user)::text from pg_database where datname = '${DB}';`;
const connections = `select count(*) from pg_stat_activity where datname = '${DB}';`;
const roleInfo = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit
  and not rolcreatedb and not rolcreaterole and not rolreplication and not rolbypassrls)::text
  from pg_roles where rolname = '${role}';`;
let created = false;
let dbRecord;
let roleRecords = [];

before(() => {
  if (!target.available) return;
  assert.equal(q(dbInfo, "postgres"), "", "Refuse an existing fixture database");
  assert.equal(q(connections, "postgres"), "0", "Refuse existing fixture connections");
  for (const role of roles) assert.equal(q(roleInfo(role), "postgres"), "", "Refuse an existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");
  q(`create database ${DB} template template0;`, "postgres");
  created = true;
  dbRecord = q(dbInfo, "postgres");
  assert.match(dbRecord, /^\d+\|true$/);
  const create = roles.map((role) => `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`);
  roleRecords = q(`begin;\n${create.join("\n")}\n${roles.map(roleInfo).join("\n")}\ncommit;`).split(/\r?\n/);
  assert.equal(roleRecords.length, roles.length);
  for (const row of roleRecords) assert.match(row, /^\d+\|true$/);
  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${sql}
    commit;`);
});

after(() => {
  if (!created) return;
  assert.match(dbRecord ?? "", /^\d+\|true$/);
  assert.equal(q(dbInfo, "postgres"), dbRecord, "Refuse a different fixture database or owner");
  for (const [index, role] of roles.entries()) {
    assert.equal(q(roleInfo(role), "postgres"), roleRecords[index] ?? "", "Refuse a different fixture role");
  }
  assert.equal(q(connections, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (roleRecords.length === roles.length) q(`drop role ${roles.join(", ")};`, "postgres");
  const roleOids = roleRecords.map((row) => row.split("|")[0]);
  const ids = roleOids.length ? `or oid in (${roleOids.join(", ")})` : "";
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${dbRecord.split("|")[0]};`, "postgres"), "0");
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roles.map(lit).join(", ")}) ${ids};`, "postgres"), "0");
  console.log("Fixture cleanup verified: database and both role names/OIDs absent, no fixture connections");
});

function parseFrame(raw) {
  const frame = /^([tf])\r?\n(COMMIT|ROLLBACK)(?:\r?\n)?$/.exec(raw.stdout);
  return { ok: raw.status === 0, value: frame?.[1] ?? null, tag: frame?.[2] ?? null, state: raw.state };
}

function commitAck(raw, operation, receiptHash) {
  const { ok, value, tag } = parseFrame(raw);
  if (!ok || value === null || tag !== "COMMIT") return undefined;
  return { data: value === "t", error: null, completion: "committed", operation, receiptHash };
}

function openSession(query, name) {
  const child = target.docker.spawn(target.docker.psqlArgs(DB));
  let stdout = "";
  let stderr = "";
  let settled;
  child.stdout.on("data", (data) => { stdout += data; });
  child.stderr.on("data", (data) => { stderr += data; });
  child.stdin.on("error", () => {});
  const done = new Promise((resolve) => {
    child.once("error", () => resolve({ status: null, stdout: "", state: null }));
    child.once("close", (status) => resolve({ status, stdout, state: sqlState(stderr) }));
  });
  done.then((raw) => { settled = parseFrame(raw); });
  child.stdin.write(`${privateSession}\nset application_name = '${name}';\nbegin;\n${query}\n`);
  return {
    done,
    assertWaiting() { assert.ok(!settled, `Fixture session ended before expected lock (${settled?.state ?? "no SQLSTATE"})`); },
    end(command) {
      if (!child.stdin.writableEnded && !child.stdin.destroyed) child.stdin.end(`\\set QUIET off\n${command};\n`);
    },
  };
}

async function waitForLock(query, ...sessions) {
  const deadline = Date.now() + 8000;
  while (q(query) !== "t") {
    for (const session of sessions) session.assertWaiting();
    assert.ok(Date.now() < deadline, "Expected isolated PostgreSQL lock was not observed");
    await wait(40);
  }
}

const rpcParams = {
  [CONSUME]: ["p_user_id", "p_environment", "p_app_generation", "p_state_hash", "p_browser_nonce_hash", "p_callback_uri",
    "p_expected_expiry_ms", "p_receipt_hash", "p_account_id", "p_expected_revision", "p_approval_generation"],
  [SAVE]: ["p_user_id", "p_environment", "p_app_generation", "p_state_hash", "p_receipt", "p_expected_revision",
    "p_account_id", "p_approval_generation", "p_access_box", "p_refresh_box", "p_scopes", "p_access_expires_at_ms", "p_refresh_expires_at_ms"],
};
const code = "synthetic-isolated-token-callback-code";
const app = { keyGeneration: 3, clientKey: "synthetic-isolated-app-client-key", clientSecret: "synthetic-isolated-app-client-secret" };
const tokenKeys = { keyId: "isolated-callback-box", tokenKey: randomBytes(32).toString("base64") };
const tokens = { accessToken: "synthetic-only-callback-access", refreshToken: "synthetic-only-callback-refresh" };
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

function parseRow(out) {
  if (out === "") return null;
  try { return JSON.parse(out); } catch { assert.fail("Expected a single private fixture row"); }
}

function stateArgs(state) {
  return [state.memberId, state.mode, state.keyGeneration, state.stateHash, state.browserNonceHash, state.callbackUri, state.expiresAt];
}

function snapshot(id) {
  return JSON.parse(q(`select json_build_array(
    (select count(*) from ${STATES} where user_id = ${lit(id)} and consumed_at is not null),
    (select count(*) from ${LAB}.receipts where user_id = ${lit(id)}),
    (select count(*) from ${LAB}.receipts where user_id = ${lit(id)} and saved_at is not null),
    (select revision from ${LAB}.connections where user_id = ${lit(id)}));`));
}

function revoke(id) {
  assert.equal(q(`with app as materialized (select user_id, environment from ${APP}
    where user_id = ${lit(id)} and environment = 'sandbox' for update)
    update ${LAB}.approvals a set active = false from app
    where a.user_id = app.user_id and a.environment = app.environment and a.account_id = ${lit(ACCOUNT)} returning true;`), "t");
}

function prepare(options = {}) {
  const { TIKTOK_CALLBACK_URI, TIKTOK_SCOPES } = modules;
  const memberId = randomUUID();
  const checkedAt = Number(q(`select ${NOW_MS};`));
  q(`insert into auth.users values (${lit(memberId)});
    insert into ${APP} (user_id, environment, generation, enabled) values (${lit(memberId)}, 'sandbox', ${app.keyGeneration}, true);
    insert into ${LAB}.approvals values (${lit(memberId)}, 'sandbox', ${app.keyGeneration}, ${lit(ACCOUNT)}, 7, true);`);
  const events = [];
  const transactions = [];
  const deliveries = [];
  const cookies = [];
  const receiptHashes = [];
  let held;
  let holderStarted = false;

  const transport = { kind: "direct-sql", async call(operation, args) {
    events.push(operation);
    const digest = operation === CONSUME ? args.p_receipt_hash : hash(args.p_receipt);
    receiptHashes.push(digest);
    await options.beforeCall?.(operation, memberId);
    const hold = options.race && operation === CONSUME && !holderStarted;
    if (hold) holderStarted = true;
    const name = hold ? "aif_callback_holder" : options.race && operation === CONSUME ? "aif_callback_waiter" : "aif_callback_rpc";
    const session = openSession(call(WRITER, `${LAB}.${operation}`, rpcParams[operation].map((field) => args[field])), name);
    if (hold) held = session;
    else session.end(options.rollback === operation ? "rollback" : "commit");
    const raw = await session.done;
    transactions.push({ operation, ...parseFrame(raw) });
    if (options.revokeAfterConsume && operation === CONSUME) revoke(memberId);
    if (options.hide === operation) return undefined;
    const frame = options.fragment === operation ? { ...raw, stdout: raw.stdout.replace("COMMIT", "COMMI") } : raw;
    const ack = commitAck(frame, operation, digest);
    return ack && options.changeAck ? options.changeAck(ack) : ack;
  } };

  const deps = {
    env: { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: memberId },
    now: () => checkedAt,
    entropy: randomBytes,
    checkAccess: async () => ({ allowed: true, memberId }),
    storesForMember: (scope) => {
      assert.deepEqual(scope, { memberId, mode: "sandbox" });
      return {
        credentials: { loadAppPair: async (expected) => expected === undefined || expected === app.keyGeneration ? { ...app } : null },
        state: {
          async issueState(row) {
            return { ok: q(call("service_role", "public.aif_tiktok_issue_oauth_state", stateArgs(row))) === "t" };
          },
          async loadState(lookup) {
            return parseRow(q(`select json_build_object('memberId', user_id, 'mode', environment, 'keyGeneration', app_generation,
                'stateHash', state_hash, 'browserNonceHash', browser_nonce_hash, 'callbackUri', callback_uri,
                'expiresAt', expires_at_ms, 'consumedAt', consumed_at)
              from ${STATES} where user_id = ${lit(lookup.memberId)} and environment = ${lit(lookup.mode)} and state_hash = ${lit(lookup.stateHash)}
                and consumed_at is null and invalidated_at is null;`));
          },
          async consumeState(row) {
            events.push("ordinary_consume");
            return { ok: q(call("service_role", "public.aif_tiktok_consume_oauth_state", stateArgs(row))) === "t" };
          },
        },
      };
    },
    deliverStart: (delivery) => { deliveries.push(delivery); },
    expireConsumedCookie: (name) => { events.push("expire"); cookies.push(name); },
    loadConnectionContext: async () => { events.push("marker_context"); return null; },
    exchangeCode: async () => { events.push("marker_exchange"); return null; },
    tokenConnection: {
      async loadContext(scope) {
        const active = parseRow(q(`select json_build_object('accountId', a.account_id, 'approvalGeneration', a.approval_generation,
            'expectedRevision', coalesce(c.revision, 0))
          from ${APP} g join ${LAB}.approvals a using (user_id, environment)
          left join ${LAB}.connections c on c.user_id = g.user_id and c.environment = g.environment
          where g.user_id = ${lit(scope.memberId)} and g.environment = ${lit(scope.mode)} and g.generation = ${scope.keyGeneration}
            and g.enabled and a.active and a.app_generation = g.generation and a.account_id = ${lit(ACCOUNT)};`));
        return active && { ...scope, ...active, transport };
      },
      openStore: (binding, transport, now) => modules.createTikTokTokenConnectionStore(binding, transport, { tokenKeys, now }),
      async exchangeCode(input) {
        events.push("exchange");
        assert.ok(input.code === code && input.clientSecret === app.clientSecret && input.redirectUri === TIKTOK_CALLBACK_URI);
        if (options.revokeDuringExchange) revoke(memberId);
        const { memberId: member, mode, keyGeneration, accountId, approvalGeneration, expectedRevision } = input;
        return { kind: "confirmed", memberId: member, mode, keyGeneration, accountId, approvalGeneration, expectedRevision,
          scopes: [...TIKTOK_SCOPES].reverse(), ...tokens, accessExpiresAtMs: checkedAt + 180_000, refreshExpiresAtMs: checkedAt + 360_000 };
      },
    },
  };
  return { memberId, checkedAt, flow: modules.createTikTokOAuthFlow(deps), http: modules.createTikTokOAuthHttp(deps),
    events, transactions, deliveries, cookies, receiptHashes, get held() { return held; } };
}

function callbackUrl(location, replacements = { code, scopes: modules.TIKTOK_SCOPES.join(",") }) {
  const state = new URL(location).searchParams.get("state");
  return modules.TIKTOK_CALLBACK_URI + "?" + new URLSearchParams({ state, ...replacements }).toString();
}

async function start(f, replacements) {
  assert.deepEqual(await f.flow.start(modules.TIKTOK_SANDBOX_ORIGIN), { kind: "started" });
  const { location, cookie } = f.deliveries.at(-1);
  return { url: callbackUrl(location, replacements), cookie, read: (name) => name === cookie.name ? [cookie.value] : [] };
}

function publicResult(result, kind, privateValues = []) {
  assert.deepEqual(result, { kind, returnPath: "/", headers });
  const output = JSON.stringify(result);
  assert.ok([app.clientSecret, code, tokenKeys.tokenKey, ...Object.values(tokens), ...privateValues].every((value) => !output.includes(value)),
    "Private fixture material escaped the public response");
}

function transaction(operation, value = "t", tag = "COMMIT") {
  return { operation, ok: true, value, tag, state: null };
}

function ciphertextRow(memberId, revision) {
  const read = invocation(`${LAB}.read_for_use`, [memberId, "sandbox", app.keyGeneration, ACCOUNT, 7, revision, "access"]);
  return parseRow(q(asRole(READER, `select row_to_json(r) from ${read} r;`)));
}

test("only an exact boolean and complete same-session commit tag with normal exit form an acknowledgement", fixture, () => {
  const digest = hash("synthetic-proof-digest-test");
  const frame = { status: 0, stdout: "t\nCOMMIT\n", state: null };
  assert.deepEqual(commitAck(frame, CONSUME, digest), { data: true, error: null, completion: "committed", operation: CONSUME, receiptHash: digest });
  assert.equal(commitAck({ ...frame, stdout: "f\r\nCOMMIT\r\n" }, SAVE, digest).data, false);
  for (const invalid of [{ status: 2 }, { status: null }, { stdout: "true\nCOMMIT\n" }, { stdout: "COMMIT\n" },
    { stdout: "t\nCOMMI" }, { stdout: "t\nROLLBACK\n" }, { stdout: "t\nCOMMIT\nother" }]) {
    assert.equal(commitAck({ ...frame, ...invalid }, CONSUME, digest), undefined);
  }
});

test("the real committed consume and save permit exchange once and the scoped reader authenticates both boxes", fixture, async () => {
  const f = prepare();
  const pending = await start(f);
  const result = await f.flow.callback(pending.url, pending.read);
  publicResult(result, "exchanged", [pending.cookie.value, ...f.receiptHashes]);
  assert.deepEqual(f.events, [CONSUME, "expire", "exchange", SAVE]);
  assert.deepEqual(f.cookies, [pending.cookie.name]);
  assert.deepEqual(f.transactions, [transaction(CONSUME), transaction(SAVE)]);
  assert.ok(f.receiptHashes[0] === f.receiptHashes[1], "Consume and save must be tied to the same proof");
  assert.deepEqual(snapshot(f.memberId), [1, 1, 1, 1]);
  const row = ciphertextRow(f.memberId, 1);
  assert.ok(row?.access_box?.startsWith(`token-box:v1:${tokenKeys.keyId}:`) && row?.refresh_box?.startsWith(`token-box:v1:${tokenKeys.keyId}:`));
  assert.ok(!JSON.stringify(row).includes(tokens.accessToken) && !JSON.stringify(row).includes(tokens.refreshToken));
  assert.equal(row.approval_generation, 7);
  assert.deepEqual(row.granted_scopes, modules.TIKTOK_SCOPES);
  const binding = { memberId: f.memberId, mode: "sandbox", keyGeneration: app.keyGeneration, accountId: ACCOUNT,
    approvalGeneration: row.approval_generation, revision: row.revision, scopes: row.granted_scopes,
    accessExpiresAtMs: row.access_expires_at_ms, refreshExpiresAtMs: row.refresh_expires_at_ms };
  const boxes = { accessBox: row.access_box, refreshBox: row.refresh_box };
  const crypto = modules.createTikTokTokenEnvelopes(tokenKeys);
  for (const purpose of ["access", "refresh"]) {
    assert.equal(await crypto.useToken(binding, boxes, purpose, {
      loadActiveBinding: async () => binding, now: () => f.checkedAt, consume: async (value) => value === tokens[`${purpose}Token`],
    }), true);
  }
  assert.equal(ciphertextRow(f.memberId, 2), null);
  publicResult(await f.flow.callback(pending.url, pending.read), "invalid");
  assert.deepEqual(f.events, [CONSUME, "expire", "exchange", SAVE]);
});

test("parallel callbacks actually contend in PostgreSQL and only the committed winner expires, exchanges and saves", { ...fixture, timeout: 25_000 }, async () => {
  const f = prepare({ race: true });
  const pending = await start(f);
  const first = f.flow.callback(pending.url, pending.read);
  let second;
  try {
    await waitForLock(`select exists (select 1 from pg_stat_activity where datname = current_database()
      and application_name = 'aif_callback_holder' and state = 'idle in transaction');`);
    assert.ok(f.held);
    assert.deepEqual(f.events, [CONSUME]);
    assert.deepEqual(snapshot(f.memberId), [0, 0, 0, null]);
    second = f.flow.callback(pending.url, pending.read);
    await waitForLock(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
        and a.application_name = 'aif_callback_holder' and b.application_name = 'aif_callback_waiter'
        and a.pid = any(pg_blocking_pids(b.pid)));`, f.held);
    assert.deepEqual(f.events, [CONSUME, CONSUME]);
    f.held.end("commit");
    publicResult(await first, "exchanged");
    publicResult(await second, "failed");
  } finally {
    f.held?.end("rollback");
    await Promise.allSettled([first, second]);
  }
  assert.deepEqual(f.events, [CONSUME, CONSUME, "expire", "exchange", SAVE]);
  assert.deepEqual(f.cookies, [pending.cookie.name]);
  assert.equal(f.transactions.filter((row) => row.operation === CONSUME && row.value === "t" && row.tag === "COMMIT").length, 1);
  assert.equal(f.transactions.filter((row) => row.operation === CONSUME && row.value === "f" && row.tag === "COMMIT").length, 1);
  assert.equal(f.transactions.filter((row) => row.operation === SAVE && row.value === "t" && row.tag === "COMMIT").length, 1);
  assert.deepEqual(snapshot(f.memberId), [1, 1, 1, 1]);
});

test("a real true followed by ROLLBACK never unlocks exchange or success", fixture, async () => {
  for (const rollback of [CONSUME, SAVE]) {
    const f = prepare({ rollback });
    const pending = await start(f);
    const result = await f.flow.callback(pending.url, pending.read);
    publicResult(result, "failed");
    const ready = rollback === SAVE;
    assert.deepEqual(f.events, ready ? [CONSUME, "expire", "exchange", SAVE] : [CONSUME]);
    assert.deepEqual(f.transactions, ready ? [transaction(CONSUME), transaction(SAVE, "t", "ROLLBACK")]
      : [transaction(CONSUME, "t", "ROLLBACK")]);
    assert.deepEqual(f.cookies, ready ? [pending.cookie.name] : []);
    assert.deepEqual(snapshot(f.memberId), ready ? [1, 1, 0, null] : [0, 0, 0, null]);
  }
});

test("lost, incomplete or mismatched acknowledgements after real commits do not recover success or retry", fixture, async () => {
  for (const [operation, options] of [
    [CONSUME, { hide: CONSUME }], [SAVE, { hide: SAVE }],
    [CONSUME, { fragment: CONSUME }], [SAVE, { fragment: SAVE }],
    [CONSUME, { changeAck: (ack) => ({ ...ack, receiptHash: "d".repeat(64) }) }],
    [SAVE, { changeAck: (ack) => ack.operation === SAVE ? { ...ack, operation: CONSUME } : ack }],
  ]) {
    const f = prepare(options);
    const pending = await start(f);
    const result = await f.flow.callback(pending.url, pending.read);
    publicResult(result, "failed", [pending.cookie.value, ...f.receiptHashes]);
    publicResult(await f.flow.callback(pending.url, pending.read), "invalid");
    const saved = operation === SAVE;
    assert.deepEqual(f.events, saved ? [CONSUME, "expire", "exchange", SAVE] : [CONSUME]);
    assert.deepEqual(f.transactions, saved ? [transaction(CONSUME), transaction(SAVE)] : [transaction(CONSUME)]);
    assert.deepEqual(f.cookies, saved ? [pending.cookie.name] : []);
    assert.deepEqual(snapshot(f.memberId), saved ? [1, 1, 1, 1] : [1, 1, 0, null]);
  }
});

test("withdrawal before exchange, during exchange or at the SQL save boundary cannot persist a token", fixture, async () => {
  for (const options of [
    { revokeAfterConsume: true }, { revokeDuringExchange: true },
    { beforeCall: (operation, member) => { if (operation === SAVE) revoke(member); } },
  ]) {
    const f = prepare(options);
    const pending = await start(f);
    publicResult(await f.flow.callback(pending.url, pending.read), "failed");
    const extra = options.revokeAfterConsume ? [] : options.revokeDuringExchange ? ["exchange"] : ["exchange", SAVE];
    assert.deepEqual(f.events, [CONSUME, "expire", ...extra]);
    assert.deepEqual(f.transactions, options.beforeCall ? [transaction(CONSUME), transaction(SAVE, "f")] : [transaction(CONSUME)]);
    assert.deepEqual(f.cookies, [pending.cookie.name]);
    assert.deepEqual(snapshot(f.memberId), [1, 1, 0, null]);
  }
});

test("provider denial and callback scope rejection use the ordinary SQL consume with no receipt", fixture, async () => {
  for (const [replacements, kind] of [[{ error: "access_denied" }, "denied"], [{ code, scopes: "video.upload" }, "scope_rejected"]]) {
    const f = prepare();
    const pending = await start(f, replacements);
    publicResult(await f.flow.callback(pending.url, pending.read), kind);
    assert.deepEqual(f.events, ["ordinary_consume", "expire"]);
    assert.deepEqual(f.cookies, [pending.cookie.name]);
    assert.deepEqual(snapshot(f.memberId), [1, 0, 0, null]);
  }
});

test("in-memory HTTP returns fixed headers and expires only the matched tab after a confirmed consume", fixture, async (t) => {
  const logs = [];
  for (const level of ["log", "warn", "error", "info", "debug"]) t.mock.method(console, level, (...args) => logs.push(args));
  for (const lost of [CONSUME, SAVE]) {
    const f = prepare({ hide: lost });
    const origin = modules.TIKTOK_SANDBOX_ORIGIN;
    const launch = await f.http.start(new Request(origin + "/api/tiktok/start", { method: "POST", headers: { Origin: origin } }));
    assert.equal(launch.status, 303);
    const cookie = launch.headers.get("set-cookie").split(";")[0];
    const [name, nonce] = cookie.split("=");
    const other = "__Host-aif-tiktok-" + "b".repeat(64);
    const response = await f.http.callback(new Request(callbackUrl(launch.headers.get("location")), {
      headers: { Cookie: `${other}=other-tab; ${cookie}` },
    }));
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), origin + "/");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("set-cookie"), lost === CONSUME ? null :
      `${name}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`);
    assert.equal(await response.text(), "");
    const output = JSON.stringify({ headers: Array.from(response.headers), logs });
    assert.ok([nonce, other, app.clientSecret, code, ...Object.values(tokens), tokenKeys.tokenKey, ...f.receiptHashes]
      .every((value) => !output.includes(value)), "Private fixture material escaped HTTP output or logs");
    assert.deepEqual(f.events, lost === CONSUME ? [CONSUME] : [CONSUME, "exchange", SAVE]);
  }
  assert.equal(logs.length, 0);
});
