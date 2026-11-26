// Run separately: node --test tests/sql/tiktok_oauth_first_link.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

const DB = "qa_aif_tiktok_first_link_20261126";
const LAB = "aif_tiktok_first_link_lab";
const APPROVER = "aif_tt_first_link_approver";
const RUNNER = "aif_tt_first_link_runner";
const APP = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const NOW_MS = "pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint";
const digest = (value) => createHash("sha256").update(value).digest("hex");
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

function fixed(file, hash) {
  const sql = read(file);
  assert.equal(digest(sql), hash, `Fixed fixture dependency changed: ${file}`);
  return sql;
}

const stateSql = fixed("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7");
const issueSql = fixed("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff");
fixed("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
const { requireLocalFixtureTarget } = await import("./_fixtureGuard.mjs");
const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };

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

function run(query, db = DB) {
  return target.docker.runSync(target.docker.psqlArgs(db), { input: `${privateSession}\n${query}\n`, timeout: 18_000 });
}

function q(query, db = DB) {
  const result = run(query, db);
  assert.ok(result.status === 0, `Fixture query failed (${sqlState(result.stderr) ?? "no SQLSTATE"})`);
  return result.stdout.trim();
}

function lit(value) {
  if (Number.isSafeInteger(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === null) return "null";
  if (Buffer.isBuffer(value)) return `pg_catalog.decode('${value.toString("hex")}', 'hex')`;
  assert.equal(typeof value, "string", "Unexpected fixture argument type");
  return "'" + value.replaceAll("'", "''") + "'";
}

const asRole = (role, query) => `set session authorization ${role}; ${query}`;
function call(operation, args, role = RUNNER) {
  return asRole(role, `select ${LAB}.${operation}(${args.map(lit).join(", ")});`);
}

const roles = [APPROVER, RUNNER];
const database = `select oid || '|' || (pg_get_userbyid(datdba) = current_user)::text from pg_database where datname = '${DB}';`;
const connections = `select count(*) from pg_stat_activity where datname = '${DB}';`;
const roleRecord = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit and not rolcreatedb
  and not rolcreaterole and not rolreplication and not rolbypassrls)::text from pg_roles where rolname = '${role}';`;
let dbRecord;
let roleRecords = [];

before(() => {
  if (!target.available) return;
  assert.equal(q(database, "postgres"), "", "Refuse existing fixture database");
  assert.equal(q(connections, "postgres"), "0", "Refuse existing fixture sessions");
  for (const role of roles) assert.equal(q(roleRecord(role), "postgres"), "", "Refuse existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");

  q(`create database ${DB} template template0;`, "postgres");
  dbRecord = q(database, "postgres");
  assert.match(dbRecord, /^\d+\|true$/);
  const create = roles.map((role) => `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`);
  roleRecords = q(`begin;\n${create.join("\n")}\n${roles.map(roleRecord).join("\n")}\ncommit;`, "postgres").split(/\r?\n/);
  assert.equal(roleRecords.length, roles.length);
  for (const row of roleRecords) assert.match(row, /^\d+\|true$/);
  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${stateSql}
    ${issueSql}
    ${read("./candidates/aif_tiktok_first_link_candidate.sql")}
    create function ${LAB}.fixture_fail_insert() returns trigger language plpgsql set search_path = '' as $$
    begin
      if current_setting('aif_lab.reject_save', true) = 'on' then
        raise exception using errcode = 'AIF42', message = 'Isolated save failure';
      end if;
      return new;
    end;
    $$;
    revoke all on function ${LAB}.fixture_fail_insert() from public;
    create trigger fixture_fail_insert before insert on ${LAB}.connections
      for each row execute function ${LAB}.fixture_fail_insert();
    commit;`);
});

after(() => {
  if (dbRecord === undefined) return;
  assert.match(dbRecord, /^\d+\|true$/);
  assert.equal(q(database, "postgres"), dbRecord, "Refuse a different fixture database or owner");
  for (const [index, role] of roles.entries()) {
    assert.equal(q(roleRecord(role), "postgres"), roleRecords[index] ?? "", "Refuse a different fixture role");
  }
  assert.equal(q(connections, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (roleRecords.length === roles.length) q(`drop role ${roles.join(", ")};`, "postgres");
  const roleOids = roleRecords.map((row) => row.split("|")[0]);
  const oidCondition = roleOids.length ? `or oid in (${roleOids.join(", ")})` : "";
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${dbRecord.split("|")[0]};`, "postgres"), "0");
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roles.map(lit).join(", ")}) ${oidCondition};`, "postgres"), "0");
  assert.equal(q(connections, "postgres"), "0");
  console.log("Fixture cleanup verified: database and both roles absent by name and OID, zero fixture connections");
});

function openSession(query, name = "aif_first_link_rpc") {
  const child = target.docker.spawn(target.docker.psqlArgs(DB));
  let stdout = "";
  let stderr = "";
  let finished = false;
  child.stdout.on("data", (data) => { stdout += data; });
  child.stderr.on("data", (data) => { stderr += data; });
  child.stdin.on("error", () => {});
  const done = new Promise((resolve) => {
    child.once("error", () => resolve({ status: null, stdout: "", state: null }));
    child.once("close", (status) => resolve({ status, stdout, state: sqlState(stderr) }));
  });
  done.then(() => { finished = true; });
  child.stdin.write(`${privateSession}\nset application_name = ${lit(name)};\nbegin;\n${query}\n`);
  return {
    done,
    assertWaiting() { assert.ok(!finished, "Fixture session ended before the observed lock"); },
    end(command = "commit", hideTag = false) {
      if (!child.stdin.writableEnded && !child.stdin.destroyed) {
        child.stdin.end(`${hideTag ? "" : "\\set QUIET off\n"}${command};\n`);
      }
    },
  };
}

function ack(raw, operation, proof) {
  const frame = /^([tf])\r?\nCOMMIT(?:\r?\n)?$/.exec(raw.stdout);
  if (raw.status !== 0 || raw.state !== null || !frame) return null;
  return { operation, proof, value: frame[1] === "t" };
}

function accepted(value, operation, proof) {
  return value?.operation === operation && value.proof === proof && value.value === true;
}

async function transaction(query, operation, proof, { command = "commit", hideTag = false } = {}) {
  const session = openSession(query);
  session.end(command, hideTag);
  const raw = await session.done;
  return { ack: ack(raw, operation, proof), raw };
}

const scope = (member) => [member.id, "sandbox", member.generation, member.app];
const basis = (attempt) => [...scope(attempt.member), attempt.epoch, attempt.revision, attempt.state];
const receipt = () => randomBytes(32);
const subject = Buffer.from("synthetic-open/É", "utf8");
const otherSubject = Buffer.from("synthetic-open/E\u0301", "utf8");
const boxes = () => [randomBytes(32), randomBytes(32)];

function newMember(app = "fixture-app") {
  const member = { id: randomUUID(), generation: 3, app };
  q(`insert into auth.users values (${lit(member.id)});
    insert into ${APP} values (${lit(member.id)}, 'sandbox', ${member.generation}, true);`);
  assert.equal(setApproval(member, 0), "t");
  return member;
}

const setApproval = (member, epoch, active = true) => q(call("set_approval", [...scope(member), epoch, active], APPROVER));
const stateDetails = (attempt) => [attempt.nonce, CALLBACK, attempt.expires];
const consume = (attempt, proof, overrides = attempt) => call("consume", [...basis(overrides), ...stateDetails(attempt), digest(proof)]);

function newAttempt(member, { epoch = 1, revision = 0, ttl = 60_000 } = {}) {
  const attempt = { member, epoch, revision, state: digest(randomBytes(32)), nonce: digest(randomBytes(32)), expires: Number(q(`select ${NOW_MS};`)) + ttl };
  assert.equal(q(call("issue", [...basis(attempt), ...stateDetails(attempt)])), "t");
  return attempt;
}

function save(attempt, proof, providerId, encrypted, expires = attempt.expires + 60_000) {
  return call("save", [...basis(attempt), proof, providerId, ...encrypted, expires, expires]);
}

function view(attempt) {
  const key = `user_id = ${lit(attempt.member.id)} and environment = 'sandbox'`;
  const state = `and state_hash = ${lit(attempt.state)}`;
  return JSON.parse(q(`select json_build_array(
    (select subject is not null from ${LAB}.approvals where ${key}),
    (select consumed_at is not null from ${STATES} where ${key} ${state}),
    (select receipt_hash is not null from ${LAB}.attempts where ${key} ${state}),
    (select saved_at is not null from ${LAB}.attempts where ${key} ${state}),
    (select revision from ${LAB}.connections where ${key}));`));
}

function stored(attempt, expected, encrypted) {
  const result = q(`select c.subject = ${lit(expected)} and a.subject = c.subject and c.app_scope = ${lit(attempt.member.app)}
    and c.app_generation = ${attempt.member.generation} and c.epoch = ${attempt.epoch} and c.revision = ${attempt.revision + 1}
    and c.access_box = ${lit(encrypted[0])} and c.refresh_box = ${lit(encrypted[1])}
    from ${LAB}.connections c join ${LAB}.approvals a using (user_id, environment)
    where c.user_id = ${lit(attempt.member.id)} and c.environment = 'sandbox';`);
  assert.equal(result, "t");
}

// Only the injected provider supplies the subject. These bytes have no real provider format.
async function complete(attempt, proof, { exchange, consumeOptions, saveOptions }) {
  const evidence = digest(proof);
  const claimed = await transaction(consume(attempt, proof), "consume", evidence, consumeOptions);
  if (!accepted(claimed.ack, "consume", evidence)) return false;
  const verified = exchange();
  if (verified?.confirmed !== true || verified.app !== attempt.member.app || !Buffer.isBuffer(verified.subject)) return false;
  const saved = await transaction(save(attempt, proof, verified.subject, verified.boxes), "save", evidence, saveOptions);
  return accepted(saved.ack, "save", evidence);
}

function provider(attempt, id, encrypted) {
  return { confirmed: true, app: attempt.member.app, subject: id, boxes: encrypted };
}

async function waitForActivity(query, sessions, message) {
  const deadline = Date.now() + 8_000;
  while (q(query) !== "t") {
    for (const session of sessions) session.assertWaiting();
    assert.ok(Date.now() < deadline, message);
    await wait(40);
  }
}

async function contend(holderQuery, waiterQuery) {
  const holding = openSession(holderQuery, "aif_first_link_holder");
  let waiting;
  try {
    await waitForActivity(`select exists (select 1 from pg_stat_activity where datname = '${DB}'
      and application_name = 'aif_first_link_holder' and state = 'idle in transaction' and query like '%${LAB}.%');`,
    [holding], "Expected first session to finish its write inside the transaction");
    waiting = openSession(waiterQuery, "aif_first_link_waiter");
    waiting.end();
    await waitForActivity(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = '${DB}' and b.datname = a.datname and a.application_name = 'aif_first_link_waiter'
        and b.application_name = 'aif_first_link_holder' and b.pid = any(pg_blocking_pids(a.pid)));`,
    [holding, waiting], "Expected PostgreSQL row-lock wait was not observed");
  } finally {
    holding.end();
    await Promise.all([holding.done, waiting?.done]);
  }
  return Promise.all([holding.done, waiting.done]);
}

test("fixture roles have only their respective entry points and the fixed OAuth grants stay intact", fixture, () => {
  const denied = ["public", "anon", "authenticated", "service_role"];
  const invalidGrants = q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    cross join (values ${denied.map((role) => `(${lit(role)})`).join(", ")}) r(name)
    where n.nspname = '${LAB}' and has_function_privilege(r.name, p.oid, 'execute');`);
  assert.equal(invalidGrants, "0");
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = '${LAB}' and has_function_privilege('${RUNNER}', p.oid, 'execute');`), "3");
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = '${LAB}' and has_function_privilege('${APPROVER}', p.oid, 'execute');`), "1");
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    and p.proname in ('aif_tiktok_issue_oauth_state','aif_tiktok_consume_oauth_state')
    and has_function_privilege('service_role', p.oid, 'execute') and not has_function_privilege('${RUNNER}', p.oid, 'execute');`), "2");
  for (const role of roles) {
    const blocked = run(asRole(role, `select * from ${LAB}.connections;`));
    assert.equal(sqlState(blocked.stderr), "42501");
    assert.equal(q(`select pg_has_role('${role}', (select datdba from pg_database where datname = current_database()), 'MEMBER');`), "f");
  }
});

test("only a verified synthetic provider result can bind an initially empty approval, revision and both boxes", fixture, async () => {
  const pending = newAttempt(newMember());
  const evidence = receipt();
  const encrypted = boxes();
  assert.deepEqual(view(pending), [false, false, false, false, null]);
  assert.equal(q(save(pending, evidence, subject, encrypted)), "f");
  let exchanges = 0;
  const exchange = () => { exchanges++; return provider(pending, subject, encrypted); };
  const unrelatedBrowserField = { ...pending, openId: otherSubject };
  assert.equal(await complete(unrelatedBrowserField, evidence, { exchange }), true);
  assert.equal(await complete(pending, evidence, { exchange }), false);
  assert.equal(exchanges, 1);
  assert.equal(q(save(pending, evidence, subject, encrypted)), "f");
  assert.deepEqual(view(pending), [true, true, true, true, 1]);
  stored(pending, subject, encrypted);

  const unverified = newAttempt(newMember());
  assert.equal(await complete(unverified, receipt(), { exchange: () => ({ ...provider(unverified, subject, boxes()), confirmed: false }) }), false);
  assert.deepEqual(view(unverified), [false, true, true, false, null]);
  const wrongProviderApp = newAttempt(newMember());
  assert.equal(await complete(wrongProviderApp, receipt(), { exchange: () => ({ ...provider(wrongProviderApp, subject, boxes()), app: "other-app" }) }), false);
  assert.deepEqual(view(wrongProviderApp), [false, true, true, false, null]);
});

test("reapproval preserves the exact account bytes and increments the existing revision", fixture, async () => {
  const member = newMember();
  const first = newAttempt(member);
  const original = boxes();
  assert.equal(await complete(first, receipt(), { exchange: () => provider(first, subject, original) }), true);
  assert.equal(setApproval({ ...member, app: "different-app" }, 1), "f");
  assert.equal(setApproval(member, 1), "t");

  const foreign = newAttempt(member, { epoch: 2, revision: 1 });
  assert.equal(await complete(foreign, receipt(), { exchange: () => provider(foreign, otherSubject, boxes()) }), false);
  stored(first, subject, original);
  assert.deepEqual(view(foreign), [true, true, true, false, 1]);

  assert.equal(setApproval(member, 2), "t");
  const same = newAttempt(member, { epoch: 3, revision: 1 });
  const updated = boxes();
  assert.equal(await complete(same, receipt(), { exchange: () => provider(same, subject, updated) }), true);
  stored(same, subject, updated);
  assert.deepEqual(view(same), [true, true, true, true, 2]);
});

test("wrong receipt, member, app, generation, revision, state or invalid subject cannot consume or overwrite", fixture, () => {
  const member = newMember();
  const pending = newAttempt(member);
  const foreign = newMember();
  const otherAttempt = newAttempt(foreign);
  const evidence = receipt();
  const proposal = boxes();
  assert.equal(q(consume(pending, evidence, { ...pending, member: foreign })), "f");
  assert.equal(q(consume(pending, evidence, { ...pending, member: { ...member, app: "other-app" } })), "f");
  assert.equal(q(consume(pending, evidence, { ...pending, member: { ...member, generation: 4 } })), "f");
  assert.equal(q(consume(pending, evidence, { ...pending, epoch: 2 })), "f");
  assert.equal(q(consume({ ...pending, nonce: digest("incorrect nonce") }, evidence)), "f");
  assert.deepEqual(view(pending), [false, false, false, false, null]);
  assert.equal(q(consume(pending, evidence)), "t");

  for (const invalid of [
    save(pending, receipt(), subject, proposal), save(otherAttempt, evidence, subject, proposal),
    save({ ...pending, member: { ...member, app: "other-app" } }, evidence, subject, proposal),
    save({ ...pending, member: { ...member, generation: 4 } }, evidence, subject, proposal),
    save({ ...pending, revision: 1 }, evidence, subject, proposal),
    save({ ...pending, epoch: 2 }, evidence, subject, proposal),
    save(pending, evidence, null, proposal), save(pending, evidence, Buffer.alloc(0), proposal),
    save(pending, evidence, Buffer.alloc(1025), proposal), save(pending, evidence, subject, [proposal[0], null]),
    save(pending, evidence, subject, proposal, 1),
  ]) assert.equal(q(invalid), "f");
  assert.deepEqual(view(pending), [false, true, true, false, null]);
  assert.deepEqual(view(otherAttempt), [false, false, false, false, null]);
});

test("two sessions claiming the same state can only hand off one confirmed receipt", { ...fixture, timeout: 25_000 }, async () => {
  const pending = newAttempt(newMember());
  const winner = receipt();
  const contender = receipt();
  const [holding, waiting] = await contend(consume(pending, winner), consume(pending, contender));
  assert.equal(accepted(ack(holding, "consume", digest(winner)), "consume", digest(winner)), true);
  assert.equal(ack(waiting, "consume", digest(contender))?.value, false);
  const encrypted = boxes();
  assert.equal(q(save(pending, contender, subject, encrypted)), "f");
  assert.equal(q(save(pending, winner, subject, encrypted)), "t");
  stored(pending, subject, encrypted);
});

test("a different state racing an active first claim cannot get its own receipt", { ...fixture, timeout: 25_000 }, async () => {
  const member = newMember();
  const first = newAttempt(member);
  const second = { ...first, state: digest(randomBytes(32)), nonce: digest(randomBytes(32)) };
  const winner = receipt();
  const contender = receipt();
  const issueAndConsume = `${call("issue", [...basis(second), ...stateDetails(second)])}\n${consume(second, contender)}`;
  const [holding, secondResult] = await contend(consume(first, winner), issueAndConsume);
  assert.equal(ack(holding, "consume", digest(winner))?.value, true);
  assert.equal(secondResult.status, 0);
  assert.match(secondResult.stdout, /^t\r?\nf\r?\nCOMMIT\r?\n$/);
  assert.deepEqual(view(second), [false, false, false, false, null]);
  assert.equal(q(save(second, contender, subject, boxes())), "f");
  assert.equal(q(save(first, winner, subject, boxes())), "t");
  assert.equal(q(consume(second, contender)), "f");
});

test("withdrawal races block the follow-up save and an old issued state stays invalid after reapproval", { ...fixture, timeout: 25_000 }, async () => {
  const member = newMember();
  const pending = newAttempt(member);
  const evidence = receipt();
  assert.equal(q(consume(pending, evidence)), "t");
  const revoke = call("set_approval", [...scope(member), 1, false], APPROVER);
  const [holding, waiting] = await contend(revoke, save(pending, evidence, subject, boxes()));
  assert.equal(ack(holding, "revoke", "epoch-1")?.value, true);
  assert.equal(ack(waiting, "save", digest(evidence))?.value, false);
  assert.deepEqual(view(pending), [false, true, true, false, null]);
  assert.equal(setApproval(member, 2), "t");
  assert.equal(q(save({ ...pending, epoch: 3 }, evidence, subject, boxes())), "f");
  const older = newAttempt(member, { epoch: 3 });
  assert.equal(setApproval(member, 3, false), "t");
  let exchanges = 0;
  assert.equal(await complete(older, receipt(), { exchange: () => { exchanges++; } }), false);
  assert.equal(exchanges, 0);
  assert.equal(setApproval(member, 4), "t");
  assert.equal(q(consume(older, receipt(), { ...older, epoch: 5 })), "f");
  q(`update ${APP} set generation = 4 where user_id = ${lit(member.id)};`);
  assert.equal(q(save(pending, evidence, subject, boxes())), "f");
});

test("PostgreSQL time prevents both new consume and final save after state expiry", { ...fixture, timeout: 25_000 }, () => {
  const member = newMember();
  const pending = newAttempt(member, { ttl: 3500 });
  const evidence = receipt();
  assert.equal(q(consume(pending, evidence)), "t");
  const unclaimed = newAttempt(newMember(), { ttl: 3500 });
  q(`select pg_sleep(greatest(0, (${Math.max(pending.expires, unclaimed.expires)} - ${NOW_MS}) / 1000.0) + 0.03);`);
  assert.equal(q(consume(unclaimed, receipt())), "f");
  assert.equal(q(save(pending, evidence, subject, boxes())), "f");
  assert.deepEqual(view(pending), [false, true, true, false, null]);
});

test("real rollback and a late SQL failure cannot leave any part of a new binding", fixture, async () => {
  const pending = newAttempt(newMember());
  const evidence = receipt();
  const claimed = await transaction(consume(pending, evidence), "consume", digest(evidence), { command: "rollback" });
  assert.match(claimed.raw.stdout, /^t\r?\nROLLBACK\r?\n$/);
  assert.equal(claimed.ack, null);
  assert.deepEqual(view(pending), [false, false, false, false, null]);
  assert.equal(q(consume(pending, evidence)), "t");
  const proposal = boxes();
  const rolledBack = await transaction(save(pending, evidence, subject, proposal), "save", digest(evidence), { command: "rollback" });
  assert.match(rolledBack.raw.stdout, /^t\r?\nROLLBACK\r?\n$/);
  assert.equal(rolledBack.ack, null);
  assert.deepEqual(view(pending), [false, true, true, false, null]);
  const rejected = await transaction(`set local aif_lab.reject_save = 'on';\n${save(pending, evidence, subject, proposal)}`, "save", digest(evidence));
  assert.equal(rejected.raw.state, "AIF42");
  assert.equal(rejected.ack, null);
  assert.deepEqual(view(pending), [false, true, true, false, null]);
});

test("a real committed write with the ACK hidden does not trigger exchange, success, or replay", fixture, async () => {
  const hiddenClaim = newAttempt(newMember());
  const firstProof = receipt();
  let exchanges = 0;
  const unexpectedExchange = () => { exchanges++; };
  assert.equal(await complete(hiddenClaim, firstProof, { exchange: unexpectedExchange, consumeOptions: { hideTag: true } }), false);
  assert.deepEqual(view(hiddenClaim), [false, true, true, false, null]);
  assert.equal(await complete(hiddenClaim, receipt(), { exchange: unexpectedExchange }), false);
  assert.equal(exchanges, 0);

  const hiddenSave = newAttempt(newMember());
  const evidence = receipt();
  const encrypted = boxes();
  const exchange = () => { exchanges++; return provider(hiddenSave, subject, encrypted); };
  assert.equal(await complete(hiddenSave, evidence, { exchange, saveOptions: { hideTag: true } }), false);
  assert.deepEqual(view(hiddenSave), [true, true, true, true, 1]);
  stored(hiddenSave, subject, encrypted);
  assert.equal(await complete(hiddenSave, evidence, { exchange }), false);
  assert.equal(exchanges, 1);
  const unrelated = ack({ status: 0, stdout: "t\nCOMMIT\n", state: null }, "save", digest(evidence));
  assert.equal(accepted(unrelated, "consume", digest(evidence)), false);
  assert.equal(accepted(unrelated, "save", digest(firstProof)), false);
});
