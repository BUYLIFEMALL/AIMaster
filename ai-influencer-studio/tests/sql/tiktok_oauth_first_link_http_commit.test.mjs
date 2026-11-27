// Run separately: node --test tests/sql/tiktok_oauth_first_link_http_commit.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test, { after, before } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

const DB = "qa_aif_tiktok_first_link_http_commit_20261126";
const LAB = "aif_tiktok_first_link_lab";
const APP = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const APPROVER = "aif_tt_first_link_approver";
const RUNNER = "aif_tt_first_link_runner";
const clock = "pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint";
const hash = (value) => createHash("sha256").update(value).digest("hex");

function fixed(file, expected) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(hash(source), expected, `Fixed fixture dependency changed: ${file}`);
  return source;
}

const sql = [
  fixed("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"),
  fixed("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"),
  fixed("./candidates/aif_tiktok_first_link_candidate.sql", "22a03c4289fd09057a8663953ab4e82b0419c76f58999129f3b8482ed50161fc"),
  fixed("./candidates/aif_tiktok_first_link_pending_denied_candidate.sql", "d43f69843b89160f4ac9297e8a22caea8b5312896e62800235e6c936e8c09203"),
].join("\n");
fixed("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
for (const [file, expected] of [
  ["firstLinkOAuthHttp.ts", "845264319744bd7ce40955b4162ec099a8c4bcd09488be1e5ad7c40bd5d27bf3"],
  ["firstLinkTokenConnectionStore.ts", "e19d677a6fa40dcc109fcd1e0bcc8fd7ceab2f69a7b3296d13e59425bd3a76cf"],
  ["firstLinkTokenEnvelopes.ts", "ff09386e50cb6c6ae07cdf1a624164e82d3372dd25eeff323c91b1d77c4d7764"],
  ["oauth.ts", "e294a2e76392bf73d4132f70a52bc4c4c341106bec8c8e38667cdc136c0692ff"],
  ["config.ts", "7f9f725575e7e484c0d89f377f62e9c1c870f586c7fb4335dd7ea3dc977e6f2b"],
]) fixed(`../../src/lib/tiktok/${file}`, expected);

const { requireLocalFixtureTarget } = await import("./_fixtureGuard.mjs");
const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };
let modules;
if (target.available) {
  register("data:text/javascript," + encodeURIComponent(`
    export function resolve(specifier, context, next) {
      if (!(context.parentURL ?? "").includes("/lib/tiktok/")) return next(specifier, context);
      if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
      if (["./config", "./oauth", "./firstLinkTokenConnectionStore", "./firstLinkTokenEnvelopes"].includes(specifier)) return next(specifier + ".ts", context);
      return next(specifier, context);
    }
  `));
  modules = Object.assign({}, await import("../../src/lib/tiktok/firstLinkOAuthHttp.ts"),
    await import("../../src/lib/tiktok/firstLinkTokenEnvelopes.ts"), await import("../../src/lib/tiktok/config.ts"));
}

const privateSession = `\\set VERBOSITY sqlstate
set log_statement = 'none';
set log_duration = off;
set log_min_duration_statement = -1;
set log_min_duration_sample = -1;
set log_transaction_sample_rate = 0;
set log_min_error_statement = 'panic';
set log_min_messages = 'panic';
set default_transaction_isolation = 'read committed';
set client_encoding = 'UTF8';
set bytea_output = 'hex';
set standard_conforming_strings = on;
set statement_timeout = '12s';
set idle_in_transaction_session_timeout = '20s';`;

const sqlState = (stderr) => /\b(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b/.exec(stderr ?? "")?.[1] ?? null;
const run = (query, db = DB) => target.docker.runSync(target.docker.psqlArgs(db), { input: `${privateSession}\n${query}\n`, timeout: 18_000 });
function q(query, db = DB) {
  const result = run(query, db);
  assert.ok(result.status === 0, `Fixture query failed (${sqlState(result.stderr) ?? "no SQLSTATE"})`);
  return result.stdout.trim();
}

function literal(value) {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Number.isSafeInteger(value)) return String(value);
  if (Buffer.isBuffer(value)) return `pg_catalog.decode('${value.toString("hex")}', 'hex')`;
  assert.equal(typeof value, "string", "Unexpected fixture SQL argument type");
  return "'" + value.replaceAll("'", "''") + "'";
}

const asRole = (role, sql) => `set session authorization ${role}; ${sql}`;
const invoke = (name, args) => `${LAB}.${name}(${args.map(literal).join(", ")})`;
const call = (name, args, role = RUNNER) => asRole(role, `select ${invoke(name, args)};`);
const database = `select oid || '|' || (pg_get_userbyid(datdba)=current_user)::text from pg_database where datname='${DB}';`;
const connections = `select count(*) from pg_stat_activity where datname='${DB}';`;
const roles = [APPROVER, RUNNER];
const roleIdentity = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit and not rolcreatedb and not rolcreaterole
  and not rolreplication and not rolbypassrls)::text from pg_roles where rolname='${role}';`;
let dbRecord;
let roleRecords = [];
const children = new Set();

before(() => {
  if (!target.available) return;
  assert.equal(q(database, "postgres"), "", "Refuse an existing fixture database");
  assert.equal(q(connections, "postgres"), "0", "Refuse existing fixture connections");
  for (const role of roles) assert.equal(q(roleIdentity(role), "postgres"), "", "Refuse an existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");
  q(`create database ${DB} template template0;`, "postgres");
  dbRecord = q(database, "postgres");
  assert.match(dbRecord, /^\d+\|true$/);
  const create = roles.map((role) => `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`);
  roleRecords = q(`begin;\n${create.join("\n")}\n${roles.map(roleIdentity).join("\n")}\ncommit;`, "postgres").split(/\r?\n/);
  assert.equal(roleRecords.length, roles.length);
  for (const row of roleRecords) assert.match(row, /^\d+\|true$/);
  q(`begin; create schema auth; create table auth.users(id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${sql}
    commit;`);
});

after(async () => {
  if (dbRecord === undefined) return;
  const own = [...children];
  for (const session of own) session.end("rollback");
  await Promise.all(own.map((session) => session.done));
  assert.equal(children.size, 0);
  assert.match(dbRecord, /^\d+\|true$/);
  assert.equal(q(database, "postgres"), dbRecord, "Refuse a different database or owner");
  for (const [index, record] of roleRecords.entries()) {
    assert.equal(q(roleIdentity(roles[index]), "postgres"), record, "Refuse a different fixture role");
  }
  assert.equal(q(connections, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (roleRecords.length === roles.length) q(`drop role ${roles.join(", ")};`, "postgres");
  const ids = roleRecords.map((row) => row.split("|")[0]);
  assert.equal(q(`select count(*) from pg_database where datname='${DB}' or oid=${dbRecord.split("|")[0]};`, "postgres"), "0");
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roles.map(literal).join(", ")}) ${ids.length ? `or oid in (${ids.join(", ")})` : ""};`, "postgres"), "0");
  assert.equal(q(connections, "postgres"), "0");
  console.log("Fixture cleanup verified: names and OIDs absent, zero connections and children, no fixture files created");
});

let checkout = 0;
function openSession(statement) {
  const lease = `aif_first_http_${++checkout}`;
  const child = target.docker.spawn(target.docker.psqlArgs(DB));
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (data) => { stdout += data; });
  child.stderr.on("data", (data) => { stderr += data; });
  child.stdin.on("error", () => {});
  child.once("error", () => {});
  const done = new Promise((resolve) => {
    child.once("close", (status) => resolve({ status, stdout, sqlstate: sqlState(stderr) }));
  });
  const session = { lease, done, end(command = "commit", hide = false) {
    if (!child.stdin.writableEnded && !child.stdin.destroyed) {
      child.stdin.end(`${hide ? "" : "\\set QUIET off\n"}${command};\n\\set QUIET on\nselect pg_backend_pid();\n`);
    }
  } };
  children.add(session);
  done.then(() => { children.delete(session); });
  child.stdin.write(`${privateSession}\nset application_name=${literal(lease)};\nbegin;\nselect pg_backend_pid();\n${statement}\n`);
  return session;
}

function recognize(raw, lease, operation, proof) {
  const result = /^([1-9]\d*)\r?\n([tf])\r?\n(COMMIT|ROLLBACK)\r?\n([1-9]\d*)\r?\n$/.exec(raw.stdout);
  const clean = raw.status === 0 && raw.sqlstate === null;
  const consistent = clean && result !== null && result[1] === result[4];
  const tag = consistent ? result[3] : null;
  const value = consistent ? result[2] === "t" : null;
  const hidden = clean && /^([1-9]\d*)\r?\n[tf]\r?\n\1\r?\n$/.test(raw.stdout);
  const ack = tag === "COMMIT" ? { data: value, error: null, completion: "committed", operation, ...proof,
    statementSessionId: `${lease}:${result[1]}`, commitSessionId: `${lease}:${result[4]}`, commitTag: tag } : undefined;
  return { tag, value, hidden, ack };
}

const clientKey = "synthetic-first-link-http-client";
const keys = { keyId: "synthetic-pg-http", firstLinkTokenKey: randomBytes(32).toString("base64") };
const subject = Buffer.from([0, 255, 0xc3, 0xa9, 0x80]);
const tokens = { accessToken: "synthetic-private-pg-http-access", refreshToken: "synthetic-private-pg-http-refresh" };
const code = "synthetic-private-pg-http-code";
const diagnostic = "synthetic-private-pg-http-diagnostic";
const unrelatedCookie = `__Host-aif-tiktok-first-link-${"d".repeat(64)}=other-tab`;

function member() {
  const identity = { memberId: randomUUID(), mode: "sandbox", keyGeneration: 3, appScope: "synthetic HTTP É/🍀's" };
  q(`insert into auth.users values(${literal(identity.memberId)}); insert into ${APP} values(${literal(identity.memberId)}, 'sandbox', 3, true);`);
  assert.equal(q(call("set_approval", [identity.memberId, identity.mode, identity.keyGeneration, identity.appScope, 0, true], APPROVER)), "t");
  return identity;
}

const owner = (identity) => `user_id=${literal(identity.memberId)} and environment='sandbox'`;
const bytes = (value) => value === null ? null : Buffer.from(value.slice(2), "hex");

function loadContext(identity) {
  const row = q(`select json_build_object('memberId',a.user_id,'mode',a.environment,'appScope',a.app_scope,'keyGeneration',a.app_generation,
      'approvalGeneration',a.epoch,'expectedRevision',coalesce(c.revision,0),'subject',a.subject)
    from ${LAB}.approvals a join ${APP} g using(user_id,environment) left join ${LAB}.connections c using(user_id,environment)
    where a.user_id=${literal(identity.memberId)} and a.environment='sandbox' and a.active and g.enabled and a.app_generation=g.generation;`);
  if (!row) return null;
  const binding = JSON.parse(row);
  return { clientKey, binding: { ...binding, subject: bytes(binding.subject) } };
}

function pending(lookup) {
  const raw = q(asRole(RUNNER, `select row_to_json(p) from ${invoke("load_pending", [lookup.memberId, lookup.mode, lookup.stateHash])} p;`));
  if (!raw) return null;
  const row = JSON.parse(raw);
  return {
    state: { ...lookup, keyGeneration: row.app_generation, browserNonceHash: row.browser_nonce_hash,
      callbackUri: row.callback_uri, expiresAt: row.expires_at_ms, consumedAt: null },
    binding: { memberId: lookup.memberId, mode: lookup.mode, keyGeneration: row.app_generation, appScope: row.app_scope,
      approvalGeneration: row.approval_epoch, expectedRevision: row.expected_revision, subject: bytes(row.expected_subject) },
  };
}

function status(identity, stateHash) {
  const filter = owner(identity);
  const state = `and state_hash=${literal(stateHash)}`;
  return JSON.parse(q(`select json_build_array(
    (select consumed_at is not null from ${STATES} where ${filter} ${state}),
    (select invalidated_at is not null from ${STATES} where ${filter} ${state}),
    (select receipt_hash is not null from ${LAB}.attempts where ${filter} ${state}),
    (select saved_at is not null from ${LAB}.attempts where ${filter} ${state}),
    (select revision from ${LAB}.connections where ${filter}));`));
}

const rpcFields = Object.fromEntries(["consume", "save"].map((operation) => {
  const signature = new RegExp(`create function ${LAB}\\.${operation}\\(([\\s\\S]+?)\\)`).exec(sql);
  assert.ok(signature);
  return [operation, signature[1].trim().split(/,\s*/).map((param) => param.split(/\s+/)[0])];
}));

function wire(identity, options = {}) {
  const events = [];
  const frames = [];
  const reads = [];
  let savedDigests;
  const verified = new WeakSet();
  const now = Number(q(`select ${clock};`));

  async function write(operation, statement, proof, stateHash) {
    events.push(operation);
    const session = openSession(statement);
    try {
      await options.onCheckout?.(operation, session.lease);
    } finally {
      session.end(options.rollback === operation ? "rollback" : "commit", options.hide === operation);
    }
    const frame = recognize(await session.done, session.lease, operation, proof);
    frames.push({ operation, stateHash, ...frame });
    await options.afterCommit?.(operation, frame);
    return options.reply ? options.reply(operation, frame.ack) : frame.ack;
  }

  const handlers = modules.createTikTokFirstLinkOAuthHttp({
    env: { AIF_TIKTOK_MODE: "sandbox", AIF_TIKTOK_TEST_MEMBER_IDS: identity.memberId }, now: () => now, tokenKeys: keys,
    async checkAccess(request) { return verified.has(request) ? { allowed: true, memberId: identity.memberId } : null; },
    async loadContext(scope) { return loadContext(scope); },
    async loadPendingState(lookup) {
      const row = pending(lookup);
      reads.push({ stateHash: lookup.stateHash, available: row !== null });
      await options.afterLookup?.(lookup, reads.length);
      return row;
    },
    async writeState(operation, { binding, state }) {
      const authority = [binding.memberId, binding.mode, binding.keyGeneration, binding.appScope, binding.approvalGeneration, binding.expectedRevision];
      const args = [...authority, ...(operation === "consumeDenied" ? [binding.subject] : []),
        state.stateHash, state.browserNonceHash, state.callbackUri, state.expiresAt];
      return write(operation, call(operation === "consumeDenied" ? "consume_denied" : "issue", args),
        { stateHash: state.stateHash }, state.stateHash);
    },
    transport: { kind: "direct-sql", async call(operation, args) {
      assert.deepEqual(Object.keys(args), rpcFields[operation]);
      if (operation === "save") {
        assert.equal(args.p_receipt.length, 32);
        savedDigests = { access: hash(args.p_access), refresh: hash(args.p_refresh) };
      }
      const receiptHash = operation === "consume" ? args.p_receipt_hash : hash(args.p_receipt);
      return write(operation, call(operation, rpcFields[operation].map((field) => args[field])), { receiptHash }, args.p_state);
    } },
    async exchangeCode(input) {
      events.push("exchange");
      assert.ok(input.code === code && input.clientKey === clientKey && input.redirectUri === modules.TIKTOK_CALLBACK_URI);
      assert.ok(input.context.memberId === identity.memberId && input.context.appScope === identity.appScope);
      await options.afterExchange?.();
      return { ...input.context, kind: "confirmed", subject, ...tokens, scopes: [...modules.TIKTOK_SCOPES],
        accessExpiresAtMs: now + 180_000, refreshExpiresAtMs: now + 360_000 };
    },
  });

  return { identity, now, events, frames, reads, get savedDigests() { return savedDigests; }, start() {
    const request = new Request(`${modules.TIKTOK_SANDBOX_ORIGIN}/api/tiktok/start`, { method: "POST", headers: { Origin: modules.TIKTOK_SANDBOX_ORIGIN } });
    verified.add(request);
    return handlers.start(request);
  }, callback(flow, { denied = false, cookie = `${flow.cookie}; ${unrelatedCookie}`, authenticated = true } = {}) {
    const query = denied ? { state: flow.state, error: diagnostic } : { state: flow.state, code, scopes: modules.TIKTOK_SCOPES.join(",") };
    const request = new Request(`${modules.TIKTOK_CALLBACK_URI}?${new URLSearchParams(query)}`, { headers: { Cookie: cookie } });
    if (authenticated) verified.add(request);
    return handlers.callback(request);
  } };
}

function safeHeaders(response) {
  assert.equal(response.body, null);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}

function readStart(response) {
  safeHeaders(response);
  assert.equal(response.status, 303);
  const location = new URL(response.headers.get("location"));
  assert.equal(location.origin + location.pathname, modules.TIKTOK_AUTHORIZE_URL);
  assert.equal(location.searchParams.get("redirect_uri"), modules.TIKTOK_CALLBACK_URI);
  assert.equal(location.searchParams.get("scope"), modules.TIKTOK_SCOPES.join(","));
  const state = location.searchParams.get("state");
  const [cookie, ...flags] = response.headers.get("set-cookie").split("; ");
  const [name, nonce] = cookie.split("=");
  const stateHash = hash(state);
  assert.ok(name === `__Host-aif-tiktok-first-link-${stateHash}` && /^[A-Za-z0-9_-]{43}$/.test(nonce) && nonce !== state);
  assert.deepEqual(flags, ["Path=/", "Secure", "HttpOnly", "SameSite=Lax", "Max-Age=600"]);
  return { state, stateHash, cookie, name, nonce };
}

function blockedStart(response) {
  safeHeaders(response);
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("location"), null);
  assert.equal(response.headers.get("set-cookie"), null);
}

// Fixed guidance addresses as test data (Master msg_8aeb73928d3f), not read from the implementation.
const EXPECTED_CALLBACK_LOCATION = Object.freeze({
  exchanged: "https://ai-influencer.buylife.xyz/?tiktok=connected",
  denied: "https://ai-influencer.buylife.xyz/?tiktok=cancelled",
  scope_rejected: "https://ai-influencer.buylife.xyz/?tiktok=scope_rejected",
  invalid: "https://ai-influencer.buylife.xyz/?tiktok=invalid",
  failed: "https://ai-influencer.buylife.xyz/?tiktok=failed",
});

function expectCallback(result, outcome, flow, expires = false) {
  assert.equal(result.outcome, outcome);
  const { response } = result;
  safeHeaders(response);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), EXPECTED_CALLBACK_LOCATION[outcome]);
  assert.equal(response.headers.get("set-cookie"), expires
    ? `${flow.name}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT` : null);
  const output = JSON.stringify([...response.headers]);
  assert.ok([code, diagnostic, flow.nonce, ...Object.values(tokens), keys.firstLinkTokenKey, "other-tab"].every((value) => !output.includes(value)));
}

function expectFrame(frame, tag, value) {
  assert.ok(frame && frame.tag === tag && frame.value === value && Boolean(frame.ack) === (tag === "COMMIT"), "Unexpected SQL session evidence");
}

async function waitFor(query, ...leases) {
  const deadline = Date.now() + 8_000;
  while (q(query) !== "t") {
    assert.ok(leases.every((lease) => [...children].some((session) => session.lease === lease)), "Expected checkout ended before the lock observation");
    assert.ok(Date.now() < deadline, "Expected PostgreSQL lock evidence was absent");
    await wait(40);
  }
}

function activeConnection(identity) {
  const row = q(`select json_build_object('memberId',c.user_id,'mode',c.environment,'keyGeneration',c.app_generation,
      'appScope',c.app_scope,'approvalGeneration',c.epoch,'revision',c.revision,'subject',c.subject,
      'accessExpiresAtMs',c.access_expires_ms,'refreshExpiresAtMs',c.refresh_expires_ms,'access',c.access_box,'refresh',c.refresh_box)
    from ${LAB}.connections c join ${LAB}.approvals a using(user_id,environment) join ${APP} g using(user_id,environment)
    where c.user_id=${literal(identity.memberId)} and c.environment='sandbox' and a.active and g.enabled
      and c.epoch=a.epoch and c.app_generation=a.app_generation and c.app_generation=g.generation and c.subject=a.subject and c.app_scope=a.app_scope;`);
  if (!row) return null;
  const { access, refresh, appScope, subject: stored, ...fields } = JSON.parse(row);
  const boxes = { accessBox: bytes(access).toString("utf8"), refreshBox: bytes(refresh).toString("utf8") };
  return { binding: { ...fields, appScope: Buffer.from(appScope, "utf8"), subject: bytes(stored), scopes: modules.TIKTOK_SCOPES }, boxes };
}

async function verifyStored(f, flow) {
  const committed = activeConnection(f.identity);
  assert.ok(committed && committed.binding.subject.equals(subject) && committed.binding.appScope.equals(Buffer.from(f.identity.appScope, "utf8")));
  assert.equal(committed.binding.revision, 1);
  assert.ok(hash(committed.boxes.accessBox) === f.savedDigests.access && hash(committed.boxes.refreshBox) === f.savedDigests.refresh);
  const consume = f.frames.find((frame) => frame.operation === "consume");
  const save = f.frames.find((frame) => frame.operation === "save");
  const receiptHash = consume.ack.receiptHash;
  if (save.ack) assert.ok(receiptHash === save.ack.receiptHash);
  assert.equal(q(`select receipt_hash=${literal(receiptHash)} and saved_at is not null
    from ${LAB}.attempts where ${owner(f.identity)} and state_hash=${literal(flow.stateHash)};`), "t");
  const envelopes = modules.createTikTokFirstLinkTokenEnvelopes(keys);
  for (const purpose of ["access", "refresh"]) {
    assert.match(committed.boxes[`${purpose}Box`], /^token-box:v2:synthetic-pg-http:[A-Za-z0-9_-]+$/);
    let reached = 0;
    const result = await envelopes.useToken(committed.binding, committed.boxes, purpose, {
      async loadActiveConnection(scope) { return activeConnection(scope); }, now: () => f.now,
      async consume(value) { reached++; return value === tokens[`${purpose}Token`]; },
    });
    assert.equal(result, true);
    assert.equal(reached, 1);
  }
}

function deferred() {
  let resolve;
  const promise = new Promise((finish) => { resolve = finish; });
  return { promise, resolve };
}

test("fixed fixture ACL permits only the runner entry points and preserves row security", fixture, () => {
  const other = ["public", "anon", "authenticated", "service_role", APPROVER];
  const rpc = `n.nspname='${LAB}' and p.proname in ('issue','load_pending','consume_denied','consume','save')`;
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where ${rpc} and has_function_privilege('${RUNNER}',p.oid,'execute');`), "5");
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    cross join (values ${other.map((role) => `(${literal(role)})`).join(", ")}) r(name)
    where ${rpc} and has_function_privilege(r.name,p.oid,'execute');`), "0");
  assert.equal(q(`select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relrowsecurity
    and ((n.nspname='${LAB}' and c.relname in ('approvals','attempts','connections')) or
      (n.nspname='public' and c.relname in ('aif_tiktok_oauth_states','aif_tiktok_oauth_app_generations')));`), "5");
  for (const table of [`${LAB}.attempts`, `${LAB}.connections`, STATES]) {
    assert.equal(sqlState(run(asRole(RUNNER, `select * from ${table};`)).stderr), "42501");
  }
});

test("confirmed issue reloads the pending row and committed denial expires only its tab without storage", fixture, async () => {
  const identity = member();
  const f = wire(identity);
  const flow = readStart(await f.start());
  expectFrame(f.frames[0], "COMMIT", true);
  assert.deepEqual(f.reads, [{ stateHash: flow.stateHash, available: true }]);
  const other = wire(member());
  expectCallback(await other.callback(flow, { denied: true }), "invalid", flow);
  assert.deepEqual(other.events, []);

  expectCallback(await f.callback(flow, { denied: true }), "denied", flow, true);
  expectFrame(f.frames[1], "COMMIT", true);
  assert.ok(f.frames[1].ack.stateHash === flow.stateHash && !Object.hasOwn(f.frames[1].ack, "receiptHash"));
  assert.deepEqual(status(identity, flow.stateHash), [true, false, false, false, null]);
  expectCallback(await f.callback(flow), "invalid", flow);
  assert.deepEqual(f.events, ["issue", "consumeDenied"]);
});

test("finished code consume and save produce authenticated v2 boxes for the original subject and next revision", fixture, async () => {
  const f = wire(member());
  const flow = readStart(await f.start());
  expectCallback(await f.callback(flow), "exchanged", flow, true);
  assert.deepEqual(f.events, ["issue", "consume", "exchange", "save"]);
  for (const frame of f.frames) expectFrame(frame, "COMMIT", true);
  assert.ok(f.frames[1].ack.statementSessionId !== f.frames[2].ack.statementSessionId);
  assert.deepEqual(status(f.identity, flow.stateHash), [true, false, true, true, 1]);
  await verifyStored(f, flow);
  expectCallback(await f.callback(flow), "invalid", flow);
  assert.deepEqual(f.events, ["issue", "consume", "exchange", "save"]);
});

test("a real first issue COMMIT with delayed evidence cannot redirect an invalidated tab", fixture, async () => {
  const issued = deferred();
  const release = deferred();
  let issueCount = 0;
  const f = wire(member(), { afterCommit(operation, frame) {
    if (operation === "issue" && ++issueCount === 1) {
      issued.resolve(frame.ack?.stateHash);
      return release.promise;
    }
  } });
  const earlier = f.start();
  let olderHash;
  let latest;
  try {
    olderHash = await Promise.race([issued.promise, earlier.then(() => null)]);
    assert.ok(olderHash, "First issue did not commit");
    latest = readStart(await f.start());
    expectFrame(f.frames[0], "COMMIT", true);
    assert.deepEqual(status(f.identity, olderHash), [false, true, false, false, null]);
  } finally {
    release.resolve();
    await earlier;
  }
  blockedStart(await earlier);
  assert.deepEqual(f.reads, [{ stateHash: latest.stateHash, available: true }, { stateHash: olderHash, available: false }]);
  assert.deepEqual(f.events, ["issue", "issue"]);
  expectCallback(await f.callback(latest, { denied: true }), "denied", latest, true);
});

test("an older committed lookup snapshot cannot consume after a superseding issue", fixture, async () => {
  const observed = deferred();
  const continuation = deferred();
  const f = wire(member(), { afterLookup(_, count) {
    if (count === 2) { observed.resolve(true); return continuation.promise; }
  } });
  const earlier = readStart(await f.start());
  const oldCallback = f.callback(earlier, { denied: true });
  let latest;
  try {
    assert.equal(await Promise.race([observed.promise, oldCallback.then(() => false)]), true);
    assert.ok(f.reads[1].available);
    latest = readStart(await f.start());
  } finally {
    continuation.resolve();
    await oldCallback;
  }
  expectCallback(await oldCallback, "failed", earlier);
  expectFrame(f.frames.find((frame) => frame.operation === "consumeDenied"), "COMMIT", false);
  assert.deepEqual(status(f.identity, earlier.stateHash), [false, true, false, false, null]);
  expectCallback(await f.callback(latest, { denied: true }), "denied", latest, true);
  assert.ok(!f.events.includes("exchange") && !f.events.includes("save"));
});

test("denial and code callbacks actually contend for a row and one checkout wins in either order", { ...fixture, timeout: 30_000 }, async () => {
  for (const first of ["consumeDenied", "consume"]) {
    const announced = deferred();
    const unblock = deferred();
    const second = first === "consumeDenied" ? "consume" : "consumeDenied";
    const f = wire(member(), { async onCheckout(operation, lease) {
      if (operation === first) {
        announced.resolve(lease);
        return unblock.promise;
      }
      if (operation !== second) return;
      const holder = await announced.promise;
      await waitFor(`select exists(select 1 from pg_stat_activity a, pg_stat_activity b where a.datname='${DB}' and b.datname=a.datname
        and a.application_name=${literal(lease)} and b.application_name=${literal(holder)} and b.pid=any(pg_blocking_pids(a.pid)));`, holder, lease);
      unblock.resolve();
    } });
    const flow = readStart(await f.start());
    const losingIsDenial = second === "consumeDenied";
    const winner = f.callback(flow, { denied: !losingIsDenial });
    let loser;
    try {
      const holder = await Promise.race([announced.promise, winner.then(() => null)]);
      assert.ok(holder, "Expected first callback checkout");
      await waitFor(`select exists(select 1 from pg_stat_activity where datname='${DB}' and application_name=${literal(holder)}
        and state='idle in transaction' and query like '%${LAB}.consume%');`, holder);
      loser = f.callback(flow, { denied: losingIsDenial });
      expectCallback(await loser, "failed", flow);
    } finally {
      unblock.resolve();
      await Promise.all([winner, loser]);
    }
    expectCallback(await winner, losingIsDenial ? "exchanged" : "denied", flow, true);
    expectFrame(f.frames.find((frame) => frame.operation === first), "COMMIT", true);
    expectFrame(f.frames.find((frame) => frame.operation === second), "COMMIT", false);
    assert.deepEqual(status(f.identity, flow.stateHash), [true, false, losingIsDenial, losingIsDenial, losingIsDenial ? 1 : null]);
    assert.equal(f.events.filter((event) => event === "exchange").length, losingIsDenial ? 1 : 0);
    assert.equal(f.events.filter((event) => event === "save").length, losingIsDenial ? 1 : 0);
  }
});

test("rollback and hidden COMMIT in actual issue or denial never release a redirect or unauthorized cookie", { ...fixture, timeout: 30_000 }, async () => {
  for (const fault of ["rollback", "hide"]) {
    const issue = wire(member(), { [fault]: "issue" });
    blockedStart(await issue.start());
    const evidence = issue.frames[0];
    if (fault === "rollback") expectFrame(evidence, "ROLLBACK", true);
    else assert.ok(evidence.hidden && !evidence.ack);
    assert.deepEqual(issue.events, ["issue"]);
    assert.equal(issue.reads.length, 0);
    assert.deepEqual(status(issue.identity, evidence.stateHash), fault === "rollback" ? [null, null, null, null, null] : [false, false, false, false, null]);

    const denial = wire(member(), { [fault]: "consumeDenied" });
    const flow = readStart(await denial.start());
    expectCallback(await denial.callback(flow, { denied: true }), "failed", flow);
    const denied = denial.frames[1];
    if (fault === "rollback") expectFrame(denied, "ROLLBACK", true);
    else assert.ok(denied.hidden && !denied.ack);
    assert.deepEqual(denial.events, ["issue", "consumeDenied"]);
    assert.deepEqual(status(denial.identity, flow.stateHash), [fault === "hide", false, false, false, null]);
    if (fault === "hide") {
      expectCallback(await denial.callback(flow), "invalid", flow);
      assert.deepEqual(denial.events, ["issue", "consumeDenied"]);
    }
  }
});

test("code consume and save need their own real ACK; rollback or lost tags do not retry", { ...fixture, timeout: 30_000 }, async () => {
  for (const operation of ["consume", "save"]) {
    for (const fault of ["rollback", "hide"]) {
      const f = wire(member(), { [fault]: operation });
      const flow = readStart(await f.start());
      const afterConsume = operation === "save";
      expectCallback(await f.callback(flow), "failed", flow, afterConsume);
      const evidence = f.frames.at(-1);
      if (fault === "rollback") expectFrame(evidence, "ROLLBACK", true);
      else assert.ok(evidence.hidden && !evidence.ack);
      const consumed = afterConsume || fault === "hide";
      const saved = afterConsume && fault === "hide";
      assert.deepEqual(status(f.identity, flow.stateHash), [consumed, false, consumed, saved, saved ? 1 : null]);
      const events = afterConsume ? ["issue", "consume", "exchange", "save"] : ["issue", "consume"];
      assert.deepEqual(f.events, events);
      if (consumed) {
        expectCallback(await f.callback(flow), "invalid", flow);
        assert.deepEqual(f.events, events);
      }
      if (saved) await verifyStored(f, flow);
    }
  }
});

test("a committed issue ACK cannot confirm denial, and provider exception details never escape", fixture, async (t) => {
  const mocks = ["log", "warn", "error"].map((level) => t.mock.method(console, level, () => {}));
  let issueAck;
  const f = wire(member(), { reply(operation, ack) {
    if (operation === "issue") issueAck = ack;
    return operation === "consumeDenied" ? issueAck : ack;
  } });
  const flow = readStart(await f.start());
  expectCallback(await f.callback(flow, { denied: true }), "failed", flow);
  expectFrame(f.frames[1], "COMMIT", true);
  assert.deepEqual(status(f.identity, flow.stateHash), [true, false, false, false, null]);
  assert.deepEqual(f.events, ["issue", "consumeDenied"]);

  const failed = wire(member(), { afterExchange() { throw new Error(diagnostic); } });
  const next = readStart(await failed.start());
  expectCallback(await failed.callback(next), "failed", next, true);
  assert.deepEqual(failed.events, ["issue", "consume", "exchange"]);
  assert.deepEqual(status(failed.identity, next.stateHash), [true, false, true, false, null]);
  assert.ok(mocks.every((mock) => mock.mock.callCount() === 0));
});
