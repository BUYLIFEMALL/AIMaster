// Run separately: node --test tests/sql/tiktok_oauth_first_link_store_commit.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import test, { after, before } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

const DB = "qa_aif_tiktok_first_link_store_20261126";
const LAB = "aif_tiktok_first_link_lab";
// These exact roles are named in the fixed SQL. Concurrent use of those roles is refused.
const APPROVER = "aif_tt_first_link_approver";
const RUNNER = "aif_tt_first_link_runner";
const APP = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const DB_NOW = "pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint";
const hash = (value) => createHash("sha256").update(value).digest("hex");

function fixed(file, expected) {
  const content = readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(hash(content), expected, `Fixed fixture dependency changed: ${file}`);
  return content;
}

const sql = [
  fixed("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"),
  fixed("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"),
  fixed("./candidates/aif_tiktok_first_link_candidate.sql", "22a03c4289fd09057a8663953ab4e82b0419c76f58999129f3b8482ed50161fc"),
].join("\n");
fixed("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
fixed("../../src/lib/tiktok/firstLinkTokenConnectionStore.ts", "e19d677a6fa40dcc109fcd1e0bcc8fd7ceab2f69a7b3296d13e59425bd3a76cf");
fixed("../../src/lib/tiktok/firstLinkTokenEnvelopes.ts", "ff09386e50cb6c6ae07cdf1a624164e82d3372dd25eeff323c91b1d77c4d7764");
fixed("../../src/lib/tiktok/config.ts", "7f9f725575e7e484c0d89f377f62e9c1c870f586c7fb4335dd7ea3dc977e6f2b");
const rpcFields = Object.fromEntries(["consume", "save"].map((operation) => {
  const signature = new RegExp(`create function ${LAB}\\.${operation}\\(([\\s\\S]+?)\\)`).exec(sql);
  assert.ok(signature);
  return [operation, signature[1].trim().split(/,\s*/).map((param) => param.split(/\s+/)[0])];
}));

const { requireLocalFixtureTarget } = await import("./_fixtureGuard.mjs");
const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };
let modules;
if (target.available) {
  register("data:text/javascript," + encodeURIComponent(`
    export function resolve(specifier, context, next) {
      if (!(context.parentURL ?? "").includes("/lib/tiktok/")) return next(specifier, context);
      if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true };
      if (["./config", "./firstLinkTokenEnvelopes"].includes(specifier)) return next(specifier + ".ts", context);
      return next(specifier, context);
    }
  `));
  modules = Object.assign({}, await import("../../src/lib/tiktok/firstLinkTokenConnectionStore.ts"),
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
set client_encoding = 'UTF8';
set standard_conforming_strings = on;
set statement_timeout = '12s';
set idle_in_transaction_session_timeout = '20s';`;

const sqlState = (stderr) => /\b(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b/.exec(stderr ?? "")?.[1] ?? null;

function q(statement, db = DB) {
  const result = target.docker.runSync(target.docker.psqlArgs(db), { input: `${privateSession}\n${statement}\n`, timeout: 18_000 });
  assert.ok(result.status === 0, `Fixture query failed (${sqlState(result.stderr) ?? "no SQLSTATE"})`);
  return result.stdout.trim();
}

function literal(value) {
  if (Number.isSafeInteger(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Buffer.isBuffer(value)) return `pg_catalog.decode('${value.toString("hex")}', 'hex')`;
  assert.ok(typeof value === "string", "Unexpected fixture SQL argument type");
  return "'" + value.replaceAll("'", "''") + "'";
}

function call(operation, args, role = RUNNER) {
  return `set session authorization ${role}; select ${LAB}.${operation}(${args.map(literal).join(", ")});`;
}

const roles = [APPROVER, RUNNER];
const database = `select oid || '|' || (pg_get_userbyid(datdba) = current_user)::text from pg_database where datname = '${DB}';`;
const connections = `select count(*) from pg_stat_activity where datname = '${DB}';`;
const roleIdentity = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit and not rolcreatedb and not rolcreaterole
  and not rolreplication and not rolbypassrls)::text from pg_roles where rolname = '${role}';`;
const children = new Set();
let databaseRecord;
let roleRecords = [];

before(() => {
  if (!target.available) return;
  assert.equal(q(database, "postgres"), "", "Refuse an existing fixture database");
  assert.equal(q(connections, "postgres"), "0", "Refuse existing fixture sessions");
  for (const role of roles) assert.equal(q(roleIdentity(role), "postgres"), "", "Refuse an existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");

  q(`create database ${DB} template template0;`, "postgres");
  databaseRecord = q(database, "postgres");
  assert.match(databaseRecord, /^\d+\|true$/);
  const createRoles = roles.map((role) => `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`);
  roleRecords = q(`begin;\n${createRoles.join("\n")}\n${roles.map(roleIdentity).join("\n")}\ncommit;`, "postgres").split(/\r?\n/);
  assert.equal(roleRecords.length, roles.length);
  for (const record of roleRecords) assert.match(record, /^\d+\|true$/);

  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${sql}
    commit;`);
});

after(async () => {
  if (databaseRecord === undefined) return;
  const ownChildren = [...children];
  for (const child of ownChildren) child.end("rollback");
  await Promise.all(ownChildren.map((child) => child.done));
  assert.equal(children.size, 0);
  assert.match(databaseRecord, /^\d+\|true$/);
  assert.equal(q(database, "postgres"), databaseRecord, "Refuse a different database or owner");
  for (const [index, record] of roleRecords.entries()) {
    assert.equal(q(roleIdentity(roles[index]), "postgres"), record, "Refuse a different fixture role");
  }
  assert.equal(q(connections, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (roleRecords.length === roles.length) q(`drop role ${roles.join(", ")};`, "postgres");
  const ids = roleRecords.map((row) => row.split("|")[0]);
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${databaseRecord.split("|")[0]};`, "postgres"), "0");
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roles.map(literal).join(", ")})
    ${ids.length ? `or oid in (${ids.join(", ")})` : ""};`, "postgres"), "0");
  assert.equal(q(connections, "postgres"), "0");
  console.log("Fixture cleanup verified: database/roles absent by name and OID, zero children and connections, no fixture files created");
});

let nextCheckout = 0;

function openSession(statement) {
  const lease = `aif_first_store_${++nextCheckout}`;
  const process = target.docker.spawn(target.docker.psqlArgs(DB));
  let stdout = "";
  let stderr = "";
  process.stdout.on("data", (data) => { stdout += data; });
  process.stderr.on("data", (data) => { stderr += data; });
  process.stdin.on("error", () => {});
  const done = new Promise((resolve) => {
    process.once("close", (status) => resolve({ status, stdout, state: sqlState(stderr) }));
  });
  process.once("error", () => {}); // `close` still reports the failed spawn; never print child diagnostics.
  const session = { lease, done, end(command = "commit", hideTag = false) {
    if (process.stdin.writableEnded || process.stdin.destroyed) return;
    process.stdin.end(`${hideTag ? "" : "\\set QUIET off\n"}${command};\n\\set QUIET on\nselect pg_backend_pid();\n`);
  } };
  children.add(session);
  done.then(() => { children.delete(session); });
  process.stdin.write(`${privateSession}\nset application_name = ${literal(lease)};\nbegin;\nselect pg_backend_pid();\n${statement}\n`);
  return session;
}

function frame(raw, lease, operation, receiptHash) {
  const observed = /^([1-9]\d*)\r?\n([tf])\r?\n(COMMIT|ROLLBACK)\r?\n([1-9]\d*)\r?\n$/.exec(raw.stdout);
  const tag = observed?.[3] ?? null;
  const value = observed?.[2] ?? null;
  const sameBackend = observed !== null && observed[1] === observed[4];
  const clean = raw.status === 0 && raw.state === null;
  const ack = clean && sameBackend && tag === "COMMIT" ? {
    data: value === "t", error: null, completion: "committed", operation, receiptHash,
    statementSessionId: `${lease}:${observed[1]}`, commitSessionId: `${lease}:${observed[4]}`, commitTag: tag,
  } : undefined;
  const tagHidden = clean && /^([1-9]\d*)\r?\n[tf]\r?\n\1\r?\n$/.test(raw.stdout);
  return { ack, tag, value, sameBackend, tagHidden };
}

const tokenKeys = { keyId: "isolated-first-link-store", firstLinkTokenKey: randomBytes(32).toString("base64") };
const tokens = { accessToken: "synthetic-first-store-access", refreshToken: "synthetic-first-store-refresh" };
const subject = Buffer.from([0x00, 0xff, 0x13, 0xc3, 0xa9, 0x80]);
const privateError = "synthetic driver/provider diagnostic";
const appScope = "Synthetic app É/🍀's";

function member() {
  const identity = { memberId: randomUUID(), mode: "sandbox", keyGeneration: 3, appScope };
  q(`insert into auth.users values (${literal(identity.memberId)});
    insert into ${APP} values (${literal(identity.memberId)}, 'sandbox', ${identity.keyGeneration}, true);`);
  approval(identity, 0);
  return identity;
}

const scopeParams = (binding) => [binding.memberId, binding.mode, binding.keyGeneration, binding.appScope];
const memberFilter = (binding) => `user_id = ${literal(binding.memberId)} and environment = 'sandbox'`;

function approval(binding, epoch, active = true) {
  assert.equal(q(call("set_approval", [...scopeParams(binding), epoch, active], APPROVER)), "t");
}

function loadAuthority(identity) {
  const row = q(`select json_build_object('memberId',a.user_id,'mode',a.environment,'keyGeneration',a.app_generation,'appScope',a.app_scope,
      'approvalGeneration',a.epoch,'expectedRevision',coalesce(c.revision,0),'subject',pg_catalog.encode(a.subject,'hex'))
    from ${LAB}.approvals a join ${APP} g using (user_id,environment)
    left join ${LAB}.connections c on c.user_id=a.user_id and c.environment=a.environment
    where a.user_id=${literal(identity.memberId)} and a.environment='sandbox' and a.active and g.enabled and g.generation=a.app_generation;`);
  if (!row) return null;
  const binding = JSON.parse(row);
  binding.subject = binding.subject === null ? null : Buffer.from(binding.subject, "hex");
  return { allowed: true, binding };
}

function attempt(identity = member()) {
  const binding = loadAuthority(identity)?.binding;
  assert.ok(binding, "Expected an active synthetic approval");
  const now = Number(q(`select ${DB_NOW};`));
  const state = {
    memberId: binding.memberId, mode: binding.mode, keyGeneration: binding.keyGeneration, callbackUri: modules.TIKTOK_CALLBACK_URI,
    stateHash: hash(randomBytes(32)), browserNonceHash: hash(randomBytes(32)), expiresAt: now + 120_000, consumedAt: null,
  };
  assert.equal(q(call("issue", [
    ...scopeParams(binding), binding.approvalGeneration, binding.expectedRevision, state.stateHash, state.browserNonceHash, state.callbackUri, state.expiresAt,
  ])), "t");
  return { identity, binding, now, state };
}

function databaseStatus(f) {
  const filter = memberFilter(f.identity);
  const state = `and state_hash = ${literal(f.state.stateHash)}`;
  return JSON.parse(q(`select json_build_array(
    (select consumed_at is not null from ${STATES} where ${filter} ${state}),
    (select receipt_hash is not null from ${LAB}.attempts where ${filter} ${state}),
    (select saved_at is not null from ${LAB}.attempts where ${filter} ${state}),
    (select revision from ${LAB}.connections where ${filter}));`));
}

function wire(f, options = {}) {
  const events = [];
  const receipts = [];
  const frames = [];
  const writes = [];
  const store = modules.createTikTokFirstLinkTokenConnectionStore(f.binding, {
    kind: "direct-sql",
    async call(operation, args) {
      events.push(operation);
      assert.deepEqual(Object.keys(args), rpcFields[operation]);
      const receiptHash = operation === "consume" ? args.p_receipt_hash : hash(args.p_receipt);
      if (operation === "save") {
        assert.equal(args.p_receipt.length, 32);
        receipts.push(args.p_receipt);
        assert.ok(receiptHash === writes[0].receiptHash, "Store changed the original receipt");
      }
      writes.push(operation === "consume" ? { receiptHash } : {
        receiptHash, access: hash(args.p_access), refresh: hash(args.p_refresh), subject: hash(args.p_subject),
      });
      await options.beforeSql?.(operation);
      const session = openSession(call(operation, rpcFields[operation].map((field) => args[field])));
      try {
        await options.onSession?.(operation, session.lease);
      } finally {
        session.end(options.rollback === operation ? "rollback" : "commit", options.hide === operation);
      }
      const observed = frame(await session.done, session.lease, operation, receiptHash);
      frames.push({ operation, ...observed });
      return options.mutateAck ? options.mutateAck(operation, observed.ack) : observed.ack;
    },
  }, { tokenKeys, now: () => f.now });
  return { events, receipts, frames, writes, complete() {
    return store.complete(f.state, {
      async checkCurrent() { events.push("authority"); return loadAuthority(f.identity); },
      async onConsumed() { events.push("expire"); await options.onConsumed?.(); },
      async exchange(context) {
        events.push("exchange");
        assert.ok(context.stateHash === f.state.stateHash && context.appScope === f.binding.appScope && context.memberId === f.binding.memberId);
        await options.beforeProvider?.();
        return { kind: "confirmed", ...context, subject, ...tokens, scopes: [...modules.TIKTOK_SCOPES],
          accessExpiresAtMs: f.now + 180_000, refreshExpiresAtMs: f.now + 360_000 };
      },
    });
  } };
}

function loadActiveConnection(identity) {
  const data = q(`select json_build_object('memberId',c.user_id,'mode',c.environment,'keyGeneration',c.app_generation,
      'appScope',c.app_scope,'approvalGeneration',c.epoch,'revision',c.revision,'subject',pg_catalog.encode(c.subject,'hex'),
      'accessExpiresAtMs',c.access_expires_ms,'refreshExpiresAtMs',c.refresh_expires_ms,
      'access',pg_catalog.encode(c.access_box,'hex'),'refresh',pg_catalog.encode(c.refresh_box,'hex'))
    from ${LAB}.connections c join ${LAB}.approvals a using(user_id,environment)
    join ${APP} g using(user_id,environment)
    where c.user_id=${literal(identity.memberId)} and c.environment='sandbox' and g.enabled and a.active
      and c.app_generation=g.generation and c.app_generation=a.app_generation and c.epoch=a.epoch
      and c.subject=a.subject and c.app_scope=a.app_scope;`);
  if (!data) return null;
  const { access, refresh, subject: subjectHex, appScope: storedApp, ...rest } = JSON.parse(data);
  const boxes = { accessBox: Buffer.from(access, "hex").toString("utf8"), refreshBox: Buffer.from(refresh, "hex").toString("utf8") };
  return { binding: { ...rest, appScope: Buffer.from(storedApp, "utf8"), subject: Buffer.from(subjectHex, "hex"), scopes: modules.TIKTOK_SCOPES }, boxes };
}

async function useStored(f, saved, purpose, expected) {
  let uses = 0;
  const envelopes = modules.createTikTokFirstLinkTokenEnvelopes(tokenKeys);
  const result = await envelopes.useToken(saved.binding, saved.boxes, purpose, {
    async loadActiveConnection(identity) { return loadActiveConnection(identity); },
    now: () => f.now,
    async consume(value) { uses++; return value === tokens[`${purpose}Token`]; },
  });
  assert.equal(result, expected);
  assert.equal(uses, expected ? 1 : 0);
}

async function verifyStored(f, transport) {
  const current = loadActiveConnection(f.identity);
  assert.ok(current, "Missing committed pair");
  const { binding, boxes } = current;
  const write = transport.writes[1];
  assert.ok(binding.appScope.equals(Buffer.from(f.binding.appScope, "utf8")) && binding.subject.equals(subject));
  assert.equal(binding.revision, f.binding.expectedRevision + 1);
  assert.equal(binding.approvalGeneration, f.binding.approvalGeneration);
  assert.equal(binding.accessExpiresAtMs, f.now + 180_000);
  assert.equal(binding.refreshExpiresAtMs, f.now + 360_000);
  assert.ok(hash(boxes.accessBox) === write.access && hash(boxes.refreshBox) === write.refresh && hash(binding.subject) === write.subject);
  assert.equal(q(`select receipt_hash = ${literal(write.receiptHash)} and saved_at is not null from ${LAB}.attempts
    where ${memberFilter(f.identity)} and state_hash=${literal(f.state.stateHash)};`), "t");
  for (const purpose of ["access", "refresh"]) {
    assert.ok(boxes[`${purpose}Box`].startsWith(`token-box:v2:${tokenKeys.keyId}:`));
    await useStored(f, current, purpose, true);
  }
  assert.ok(transport.receipts[0].equals(Buffer.alloc(32)), "Store retained the raw receipt");
  return current;
}

async function waitFor(query) {
  const deadline = Date.now() + 8_000;
  while (q(query) !== "t") {
    assert.ok(Date.now() < deadline, "Expected fixture transaction lock evidence was absent");
    await wait(40);
  }
}

function compareFrame(observed, value, tag) {
  assert.ok(observed && observed.sameBackend && observed.tag === tag && observed.value === value, "Wrong PostgreSQL transaction evidence");
  assert.equal(Boolean(observed.ack), tag === "COMMIT");
}

const consumedFlow = ["authority", "consume", "expire", "authority", "exchange", "authority", "save"];

test("actual consume and save commits persist the original subject and exact next-revision v2 pair", fixture, async () => {
  const f = attempt();
  const transport = wire(f);
  assert.deepEqual(await transport.complete(), { ok: true });
  assert.deepEqual(transport.events, consumedFlow);
  compareFrame(transport.frames[0], "t", "COMMIT");
  compareFrame(transport.frames[1], "t", "COMMIT");
  assert.ok(transport.frames[0].ack.statementSessionId !== transport.frames[1].ack.statementSessionId);
  assert.deepEqual(databaseStatus(f), [true, true, true, 1]);
  await verifyStored(f, transport);
});

test("a real rolled-back or hidden consume ACK grants no cookie expiry or exchange", fixture, async () => {
  for (const options of [{ rollback: "consume" }, { hide: "consume" }]) {
    const f = attempt();
    const transport = wire(f, options);
    assert.deepEqual(await transport.complete(), { ok: false, reason: "unconfirmed" });
    if (options.rollback) compareFrame(transport.frames[0], "t", "ROLLBACK");
    else assert.ok(transport.frames[0].tagHidden && transport.frames[0].ack === undefined);
    assert.deepEqual(databaseStatus(f), [Boolean(options.hide), Boolean(options.hide), false, null]);
    assert.deepEqual(await transport.complete(), { ok: false, reason: "already_attempted" });
    assert.deepEqual(transport.events, ["authority", "consume"]);
    if (options.hide) {
      const replay = wire(f);
      assert.deepEqual(await replay.complete(), { ok: false, reason: "rejected" });
      compareFrame(replay.frames[0], "f", "COMMIT");
      assert.deepEqual(replay.events, ["authority", "consume"]);
    }
  }
});

test("a real rolled-back or hidden save ACK never reports success or retries exchange", fixture, async () => {
  for (const options of [{ rollback: "save" }, { hide: "save" }]) {
    const f = attempt();
    const transport = wire(f, options);
    assert.deepEqual(await transport.complete(), { ok: false, reason: "unconfirmed" });
    compareFrame(transport.frames[0], "t", "COMMIT");
    if (options.rollback) compareFrame(transport.frames[1], "t", "ROLLBACK");
    else assert.ok(transport.frames[1].tagHidden && transport.frames[1].ack === undefined);
    assert.deepEqual(databaseStatus(f), [true, true, Boolean(options.hide), options.hide ? 1 : null]);
    if (options.hide) await verifyStored(f, transport);
    else assert.equal(loadActiveConnection(f.identity), null);
    assert.deepEqual(await transport.complete(), { ok: false, reason: "already_attempted" });
    assert.deepEqual(transport.events, consumedFlow);
    const replay = wire(f);
    assert.deepEqual(await replay.complete(), { ok: false, reason: "rejected" });
    assert.ok(!replay.events.includes("exchange") && !replay.events.includes("expire"));
  }
});

test("independent PostgreSQL checkouts actually contend and only one callback exchanges and saves", { ...fixture, timeout: 28_000 }, async () => {
  const f = attempt();
  let announce;
  let release;
  const ready = new Promise((resolve) => { announce = resolve; });
  const held = new Promise((resolve) => { release = resolve; });
  const winner = wire(f, { onSession: (operation, lease) => {
    if (operation === "consume") { announce(lease); return held; }
  } });
  const winning = winner.complete();
  let losing;
  let contender;
  try {
    const lease = await Promise.race([ready, winning.then(() => null)]);
    assert.ok(lease, "Expected holder checkout");
    await waitFor(`select exists(select 1 from pg_stat_activity where datname='${DB}' and application_name=${literal(lease)}
      and state='idle in transaction' and query like '%${LAB}.consume%');`);
    contender = wire(f, { async onSession(operation, waiter) {
      if (operation !== "consume") return;
      await waitFor(`select exists(select 1 from pg_stat_activity a, pg_stat_activity b
        where a.datname='${DB}' and b.datname=a.datname and a.application_name=${literal(waiter)} and b.application_name=${literal(lease)}
          and b.pid=any(pg_blocking_pids(a.pid)));`);
      release();
    } });
    losing = contender.complete();
    assert.deepEqual(await losing, { ok: false, reason: "rejected" });
  } finally {
    release();
    await Promise.all([winning, losing]);
  }
  assert.deepEqual(await winning, { ok: true });
  assert.deepEqual(winner.events, consumedFlow);
  assert.deepEqual(contender.events, ["authority", "consume"]);
  compareFrame(contender.frames[0], "f", "COMMIT");
  assert.deepEqual(databaseStatus(f), [true, true, true, 1]);
  await verifyStored(f, winner);
});

test("crossed actual commit evidence cannot start either member's exchange", fixture, async () => {
  const left = attempt();
  const right = attempt();
  let releaseLeft;
  let releaseRight;
  const leftAck = new Promise((resolve) => { releaseLeft = resolve; });
  const rightAck = new Promise((resolve) => { releaseRight = resolve; });
  const one = wire(left, { mutateAck: (_, ack) => { releaseLeft(ack); return rightAck; } });
  const two = wire(right, { mutateAck: (_, ack) => { releaseRight(ack); return leftAck; } });
  const finishOne = one.complete().finally(() => releaseLeft(undefined));
  const finishTwo = two.complete().finally(() => releaseRight(undefined));
  for (const outcome of await Promise.all([finishOne, finishTwo])) assert.deepEqual(outcome, { ok: false, reason: "unconfirmed" });
  for (const transport of [one, two]) {
    compareFrame(transport.frames[0], "t", "COMMIT");
    assert.deepEqual(transport.events, ["authority", "consume"]);
  }
  assert.deepEqual(databaseStatus(left), [true, true, false, null]);
  assert.deepEqual(databaseStatus(right), [true, true, false, null]);
});

test("revocation before exchange and at the SQL save boundary reject the outstanding proof", fixture, async () => {
  const before = attempt();
  const early = wire(before, { onConsumed: () => approval(before.identity, before.binding.approvalGeneration, false) });
  assert.deepEqual(await early.complete(), { ok: false, reason: "rejected" });
  assert.deepEqual(early.events, ["authority", "consume", "expire", "authority"]);
  assert.deepEqual(databaseStatus(before), [true, true, false, null]);

  const after = attempt();
  const late = wire(after, { beforeSql(operation) {
    if (operation === "save") approval(after.identity, after.binding.approvalGeneration, false);
  } });
  assert.deepEqual(await late.complete(), { ok: false, reason: "rejected" });
  compareFrame(late.frames[1], "f", "COMMIT");
  assert.deepEqual(late.events, consumedFlow);
  assert.deepEqual(databaseStatus(after), [true, true, false, null]);
  assert.deepEqual(await late.complete(), { ok: false, reason: "already_attempted" });
});

test("a newer approval rejects stale storage while its same-subject replacement uses the next revision", fixture, async () => {
  const first = attempt();
  const initial = wire(first);
  assert.deepEqual(await initial.complete(), { ok: true });
  const prior = await verifyStored(first, initial);
  approval(first.identity, first.binding.approvalGeneration);

  const stale = attempt(first.identity);
  const interrupted = wire(stale, { beforeSql(operation) {
    if (operation === "save") approval(stale.identity, stale.binding.approvalGeneration);
  } });
  assert.deepEqual(await interrupted.complete(), { ok: false, reason: "rejected" });
  compareFrame(interrupted.frames[1], "f", "COMMIT");
  assert.deepEqual(databaseStatus(stale), [true, true, false, 1]);
  await useStored(stale, prior, "access", false);

  const newer = attempt(first.identity);
  const replacement = wire(newer);
  assert.deepEqual(await replacement.complete(), { ok: true });
  assert.deepEqual(databaseStatus(newer), [true, true, true, 2]);
  await verifyStored(newer, replacement);
  await useStored(newer, prior, "refresh", false);
});

test("an injected private failure after confirmed consume exposes only the fixed result", fixture, async (t) => {
  const outputs = ["log", "warn", "error"].map((level) => t.mock.method(console, level, () => {}));
  const f = attempt();
  const transport = wire(f, { beforeProvider() { throw new Error(privateError); } });
  const result = await transport.complete();
  assert.deepEqual(result, { ok: false, reason: "exception" });
  assert.deepEqual(transport.events, ["authority", "consume", "expire", "authority", "exchange"]);
  compareFrame(transport.frames[0], "t", "COMMIT");
  assert.deepEqual(databaseStatus(f), [true, true, false, null]);
  assert.ok(outputs.every((output) => output.mock.callCount() === 0));
  const publicText = JSON.stringify(result);
  assert.ok([privateError, tokenKeys.firstLinkTokenKey, ...Object.values(tokens)].every((value) => !publicText.includes(value)));
});
