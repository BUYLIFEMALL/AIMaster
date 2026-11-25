// Run separately: node --test tests/sql/tiktok_oauth_connection.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const DB = "qa_aif_tiktok_connection_20261126";
const WRITER = "aif_tt_connection_lab_writer";
const NAMESPACE = "aif_tiktok_connection_lab";
const APP = "public.aif_tiktok_oauth_app_generations";
const STATE = "public.aif_tiktok_oauth_states";
const ACCOUNT = "public.aif_tiktok_oauth_test_accounts";
const PROOF = "public.aif_tiktok_oauth_connection_receipts";
const CONNECTION = "public.aif_tiktok_oauth_connections";
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const NOW_MS = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const ACCOUNT_A = "fixture-account-first";
const ACCOUNT_B = "fixture-account-other";
const DBA_DENIED = "42501";
const REJECT_BOX = "fixture-box:v1:deny-after-receipt";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const sqlFile = (name) => readFileSync(new URL(`./candidates/${name}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fixedCandidates = [
  ["aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"],
  ["aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"],
  ["aif_tiktok_oauth_state_lookup_candidate.sql", "b101ccff04b3ffaf2a0e05af31827be3b5adc4b6b298ced84cd6d97f01a0eb5f"],
].map(([name, expected]) => {
  const sql = sqlFile(name);
  assert.equal(sha256(sql), expected, name + " differs from the accepted bytes");
  return sql;
}).join("\n");

const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };
let createTikTokConnectionStore;
if (target.available) {
  register("data:text/javascript," + encodeURIComponent(`
    export function resolve(specifier, context, next) {
      const parent = context.parentURL ?? "";
      const store = parent.endsWith("/lib/tiktok/connectionStore.ts");
      if (specifier === "server-only" && (store || parent.endsWith("/lib/tiktok/config.ts"))) {
        return { url: "data:text/javascript,export {}", shortCircuit: true };
      }
      if (specifier === "./config" && store) return next("./config.ts", context);
      return next(specifier, context);
    }
  `));
  ({ createTikTokConnectionStore } = await import("../../src/lib/tiktok/connectionStore.ts"));
}
const dbOidSql = `select oid from pg_database where datname = '${DB}';`;
const roleOidSql = `select oid from pg_roles where rolname = '${WRITER}';`;
let dbCreated = false;
let databaseOid = "";
let writerOid = "";
let memberSerial = 0;
let stateSerial = 0;

// Report only SQLSTATE and discard server diagnostics. Per connection only.
const privateSession = `\\set VERBOSITY sqlstate
set log_statement = 'none';
set log_duration = off;
set log_min_duration_statement = -1;
set log_min_duration_sample = -1;
set log_transaction_sample_rate = 0;
set log_min_error_statement = 'panic';
set log_min_messages = 'panic';`;
const sqlState = (stderr) => /\b(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b/.exec(stderr ?? "")?.[1] ?? null;

function run(sql, db = DB) {
  const result = target.docker.runSync(target.docker.psqlArgs(db), {
    input: `${privateSession}\nset statement_timeout = '12s';\n${sql}\n`, timeout: 15_000,
  });
  return { ok: result.status === 0, out: result.stdout?.trim() ?? "", state: sqlState(result.stderr) };
}

function q(sql, db = DB) {
  const result = run(sql, db);
  assert.ok(result.ok, `Fixture command failed (${result.state ?? "no SQLSTATE"})`);
  return result.out;
}

function denied(sql, expected = DBA_DENIED) {
  const result = run(sql);
  assert.equal(result.ok, false, "Expected a fixture command failure");
  assert.equal(result.state, expected);
}

function literal(value) {
  if (value === null) return "null";
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return `array[${value.map(literal).join(", ")}]::text[]`;
  return "'" + value.replaceAll("'", "''") + "'";
}

const asRole = (role, sql) => `set session authorization ${role}; ${sql}`;
const selectCall = (role, name, values) => asRole(role, `select ${name}(${values.map(literal).join(", ")});`);

before(() => {
  if (!target.available) return;
  assert.equal(q(dbOidSql, "postgres"), "", "Refuse an existing fixture database");
  assert.equal(q(roleOidSql, "postgres"), "", "Refuse an existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");
  q(`create database ${DB} template template0;`, "postgres");
  dbCreated = true;
  databaseOid = q(dbOidSql, "postgres");
  assert.match(databaseOid, /^[0-9]+$/);
  writerOid = q(`begin;
    create role ${WRITER} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
    ${roleOidSql}
    commit;`);
  assert.match(writerOid, /^[0-9]+$/);
  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${fixedCandidates}
    ${sqlFile("aif_tiktok_oauth_connection_candidate.sql")}
    alter table ${CONNECTION} add constraint fixture_reject_connection_after_receipt check (access_box <> '${REJECT_BOX}');
    commit;`);
});

after(() => {
  if (!dbCreated) return;
  assert.match(databaseOid, /^[0-9]+$/);
  assert.equal(q(dbOidSql, "postgres"), databaseOid, "Refuse to drop a different database");
  assert.equal(q(`select pg_get_userbyid(datdba) = current_user from pg_database where oid = ${databaseOid};`, "postgres"),
    "t", "Refuse to drop a database with a different owner");
  assert.equal(q(roleOidSql, "postgres"), writerOid, "Refuse to drop a different role");
  assert.equal(q(`select count(*) from pg_stat_activity where datname = '${DB}';`, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (writerOid) q(`drop role ${WRITER};`, "postgres");
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${databaseOid};`, "postgres"), "0");
  const oidCheck = writerOid ? `or oid = ${writerOid}` : "";
  assert.equal(q(`select count(*) from pg_roles where rolname = '${WRITER}' ${oidCheck};`, "postgres"), "0");
  console.log("Fixture cleanup verified: database and role names/OIDs absent, no fixture connections");
});

function addMember() {
  memberSerial += 1;
  const member = "00000004-0000-4000-8000-" + String(memberSerial).padStart(12, "0");
  const id = literal(member);
  q(`insert into auth.users (id) values (${id});
    insert into ${APP} (user_id, environment, generation, enabled) values (${id}, 'sandbox', 1, true);
    insert into ${ACCOUNT} values (${id}, 'sandbox', 1, '${ACCOUNT_A}'), (${id}, 'sandbox', 1, '${ACCOUNT_B}');`);
  return member;
}

function stateValues(attempt) {
  return [attempt.member, attempt.mode, attempt.generation, attempt.stateHash, attempt.nonceHash, attempt.callback, attempt.expiresAt];
}

function issue(member, generation = 1, expectedRevision = 0, accountId = ACCOUNT_A) {
  stateSerial += 1;
  const now = Number(q(`select ${NOW_MS};`));
  const attempt = {
    member, mode: "sandbox", generation, expectedRevision, accountId,
    stateHash: sha256("synthetic-state-" + stateSerial),
    nonceHash: sha256("synthetic-nonce-" + stateSerial),
    callback: CALLBACK, expiresAt: now + 60_000, receipt: randomBytes(32).toString("base64url"),
    accessBox: "fixture-box:v1:access-" + stateSerial, refreshBox: "fixture-box:v1:refresh-" + stateSerial,
    scopes: ["user.info.basic", "video.upload"], accessExpiry: now + 120_000, refreshExpiry: now + 240_000,
  };
  assert.equal(q(selectCall("service_role", "public.aif_tiktok_issue_oauth_state", stateValues(attempt))), "t");
  return attempt;
}

function claimSql(attempt, role = WRITER) {
  return selectCall(role, NAMESPACE + ".consume_with_receipt",
    [...stateValues(attempt), sha256(attempt.receipt), attempt.accountId, attempt.expectedRevision]);
}

function saveSql(attempt, role = WRITER) {
  return selectCall(role, NAMESPACE + ".save_connection",
    [attempt.member, attempt.mode, attempt.generation, attempt.stateHash, attempt.receipt, attempt.expectedRevision,
      attempt.accountId, attempt.accessBox, attempt.refreshBox, attempt.scopes, attempt.accessExpiry, attempt.refreshExpiry]);
}

const claim = (attempt) => q(claimSql(attempt));
const save = (attempt) => q(saveSql(attempt));

function approvalWhere(attempt) {
  return `where user_id = ${literal(attempt.member)} and environment = ${literal(attempt.mode)}
    and app_generation = ${attempt.generation} and account_id = ${literal(attempt.accountId)}`;
}

const revokeApproval = (attempt) => `delete from ${ACCOUNT} ${approvalWhere(attempt)} returning true;`;
const lockNowait = (table, where) => `select true from ${table} ${where} for update nowait;`;

function snapshot(member) {
  const id = literal(member);
  return JSON.parse(q(`select json_build_object(
    'connection', (select json_build_object('generation', c.app_generation, 'revision', c.revision,
      'account_hash', encode(sha256(convert_to(c.account_id, 'UTF8')), 'hex'),
      'access_hash', encode(sha256(convert_to(c.access_box, 'UTF8')), 'hex'),
      'refresh_hash', encode(sha256(convert_to(c.refresh_box, 'UTF8')), 'hex'),
      'access_expiry', c.access_expires_at_ms, 'refresh_expiry', c.refresh_expires_at_ms, 'scopes', c.granted_scopes)
      from ${CONNECTION} c where c.user_id = ${id}),
    'states', (select count(*) from ${STATE} s where s.user_id = ${id}),
    'consumed', (select count(*) from ${STATE} s where s.user_id = ${id} and s.consumed_at is not null),
    'receipts', (select count(*) from ${PROOF} r where r.user_id = ${id}),
    'used', (select count(*) from ${PROOF} r where r.user_id = ${id} and r.saved_at is not null)
  );`));
}

function assertConnection(attempt, revision) {
  assert.deepEqual(snapshot(attempt.member).connection, {
    generation: attempt.generation, revision,
    account_hash: sha256(attempt.accountId), access_hash: sha256(attempt.accessBox), refresh_hash: sha256(attempt.refreshBox),
    access_expiry: attempt.accessExpiry, refresh_expiry: attempt.refreshExpiry, scopes: attempt.scopes,
  });
}

test("the dedicated fixture role can execute only the new functions and has no direct table access", fixture, () => {
  const attempt = issue(addMember());
  for (const role of ["anon", "authenticated", "service_role"]) {
    denied(claimSql(attempt, role));
    denied(saveSql(attempt, role));
    denied(asRole(role, `set role ${WRITER};`));
  }
  for (const role of [WRITER, "anon", "authenticated", "service_role"]) {
    for (const table of [ACCOUNT, PROOF, CONNECTION]) denied(asRole(role, `select * from ${table};`));
    denied(asRole(role, `delete from ${CONNECTION};`));
  }
  denied(selectCall(WRITER, NAMESPACE + ".lock_approved_app", [attempt.member, attempt.mode, attempt.generation, attempt.accountId]));
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = '${NAMESPACE}' and p.prosecdef and 'search_path=""' = any(p.proconfig)
      and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0);`), "2");
  assert.equal(claim(attempt), "t");
  assert.equal(save(attempt), "t");
});

test("pending and standard boolean-consumed rows cannot be used as connection receipts", fixture, () => {
  const attempt = issue(addMember());
  assert.equal(save(attempt), "f");
  assert.equal(q(selectCall("service_role", "public.aif_tiktok_consume_oauth_state", stateValues(attempt))), "t");
  assert.equal(claim(attempt), "f");
  assert.equal(save(attempt), "f");
  assert.deepEqual(snapshot(attempt.member), { connection: null, states: 1, consumed: 1, receipts: 0, used: 0 });
});

test("the same request must satisfy the existing consume checks and approved account before receiving a proof", fixture, () => {
  const attempt = issue(addMember());
  const beforeClaim = snapshot(attempt.member);
  for (const invalid of [
    { ...attempt, accountId: "fixture-account-unapproved" },
    { ...attempt, generation: 2 }, { ...attempt, mode: "production" },
    { ...attempt, nonceHash: sha256("wrong-nonce") },
    { ...attempt, expiresAt: attempt.expiresAt + 1 },
    { ...attempt, callback: CALLBACK + "/" }, { ...attempt, expectedRevision: -1 },
    { ...attempt, expectedRevision: Number.MAX_SAFE_INTEGER },
  ]) assert.equal(claim(invalid), "f");
  assert.deepEqual(snapshot(attempt.member), beforeClaim);
  assert.equal(claim(attempt), "t");
  assert.equal(claim({ ...attempt, receipt: randomBytes(32).toString("base64url") }), "f");
  assert.deepEqual(snapshot(attempt.member), { connection: null, states: 1, consumed: 1, receipts: 1, used: 0 });
});

test("a confirmed receipt saves once and cannot authorize another revision", fixture, () => {
  const attempt = issue(addMember());
  assert.equal(claim(attempt), "t");
  assert.equal(save(attempt), "t");
  assertConnection(attempt, 1);
  const afterSave = snapshot(attempt.member);
  assert.deepEqual([afterSave.receipts, afterSave.used], [1, 1]);
  assert.equal(save(attempt), "f");
  assert.equal(save({ ...attempt, expectedRevision: 1 }), "f");
  assert.deepEqual(snapshot(attempt.member), afterSave);
});

test("a proof cannot cross actor, environment, generation, state, expected revision or approved target", fixture, () => {
  const source = issue(addMember());
  const foreign = issue(addMember());
  assert.equal(claim(source), "t");
  assert.equal(claim(foreign), "t");
  const beforeSource = snapshot(source.member);
  const beforeForeign = snapshot(foreign.member);
  for (const invalid of [
    { ...source, member: foreign.member }, { ...source, mode: "production" }, { ...source, generation: 2 },
    { ...source, stateHash: foreign.stateHash }, { ...source, receipt: foreign.receipt },
    { ...source, receipt: sha256(source.receipt) }, { ...source, expectedRevision: 1 }, { ...source, accountId: ACCOUNT_B },
    { ...foreign, receipt: source.receipt },
  ]) assert.equal(save(invalid), "f");
  assert.deepEqual(snapshot(source.member), beforeSource);
  assert.deepEqual(snapshot(foreign.member), beforeForeign);
});

test("issuing a proof with the same receipt digest for a second state rolls its consumption back", fixture, () => {
  const member = addMember();
  const first = issue(member);
  assert.equal(claim(first), "t");
  const second = issue(member);
  const beforeClaim = snapshot(member);
  denied(claimSql({ ...second, receipt: first.receipt }), "23505");
  assert.deepEqual(snapshot(member), beforeClaim);
  assert.equal(claim(second), "t");
});

test("same-account reconnection changes one revision; stale and different-account writes make no changes", fixture, () => {
  const member = addMember();
  const first = issue(member);
  assert.equal(claim(first), "t");
  assert.equal(save(first), "t");
  const alternate = issue(member, 1, 1, ACCOUNT_B);
  assert.equal(claim(alternate), "t");
  const beforeAlternate = snapshot(member);
  assert.equal(save(alternate), "f");
  assert.deepEqual(snapshot(member), beforeAlternate);
  const next = issue(member, 1, 1);
  assert.equal(claim(next), "t");
  const stale = issue(member, 1, 1);
  assert.equal(claim(stale), "t");
  assert.equal(save(next), "t");
  assertConnection(next, 2);
  const afterSave = snapshot(member);
  assert.equal(save(stale), "f");
  assert.deepEqual(snapshot(member), afterSave);
});

test("rotation, disable and a withdrawn target cannot save under a previously confirmed proof", fixture, () => {
  for (const change of ["rotation", "disable", "target"]) {
    const attempt = issue(addMember());
    assert.equal(claim(attempt), "t");
    const beforeSave = snapshot(attempt.member);
    const id = literal(attempt.member);
    if (change === "rotation") q(`update ${APP} set generation = 2 where user_id = ${id};`);
    if (change === "disable") q(`update ${APP} set enabled = false where user_id = ${id};`);
    if (change === "target") q(`delete from ${ACCOUNT} where user_id = ${id} and account_id = '${ACCOUNT_A}';`);
    assert.equal(save(attempt), "f");
    assert.deepEqual(snapshot(attempt.member), beforeSave);
  }
});

test("an expired receipt or invalid scopes, boxes or expiries do not mark the proof used", fixture, () => {
  const attempt = issue(addMember());
  assert.equal(claim(attempt), "t");
  const beforeSave = snapshot(attempt.member);
  for (const invalid of [
    { ...attempt, scopes: ["video.upload"] }, { ...attempt, scopes: ["video.upload", "video.upload"] },
    { ...attempt, scopes: null }, { ...attempt, accessBox: "plain-value" }, { ...attempt, refreshBox: null },
    { ...attempt, accessExpiry: 1 }, { ...attempt, refreshExpiry: 1 },
  ]) assert.equal(save(invalid), "f");
  assert.deepEqual(snapshot(attempt.member), beforeSave);
  q(`update ${STATE} set expires_at_ms = (${NOW_MS}) - 1 where user_id = ${literal(attempt.member)};`);
  assert.equal(save(attempt), "f");
  assert.deepEqual(snapshot(attempt.member), beforeSave);
});

test("failure in the connection write rolls back receipt marking and both initial and replacement writes", fixture, () => {
  const member = addMember();
  const initial = issue(member);
  assert.equal(claim(initial), "t");
  const beforeFirst = snapshot(member);
  denied(saveSql({ ...initial, accessBox: REJECT_BOX }), "23514");
  assert.deepEqual(snapshot(member), beforeFirst);

  const successful = issue(member);
  assert.equal(claim(successful), "t");
  assert.equal(save(successful), "t");
  const replacement = issue(member, 1, 1);
  assert.equal(claim(replacement), "t");
  const beforeReplacement = snapshot(member);
  denied(saveSql({ ...replacement, accessBox: REJECT_BOX }), "23514");
  assert.deepEqual(snapshot(member), beforeReplacement);
  assertConnection(successful, 1);
});

function openSession(name, sql, captureTransaction = false) {
  const child = target.docker.spawn(target.docker.psqlArgs(DB));
  let out = "";
  let err = "";
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => { err += chunk; });
  child.stdin.on("error", () => {});
  let settled;
  const done = new Promise((resolve) => {
    child.once("error", () => resolve({ ok: false, value: "", state: null }));
    child.once("close", (code) => {
      const response = (captureTransaction ? /^([tf])\r?\n(COMMIT|ROLLBACK)$/ : /^([tf])$/).exec(out.trim());
      resolve({ ok: code === 0, value: response?.[1] ?? "", transaction: response?.[2] ?? null, state: sqlState(err) });
    });
  });
  done.then((result) => { settled = result; });
  child.stdin.write(`${privateSession}\nset application_name = '${name}';
    set statement_timeout = '15s';
    set idle_in_transaction_session_timeout = '20s';
    begin isolation level read committed;\n${sql}\n`);
  return {
    done,
    assertWaiting() {
      assert.ok(!settled, `Fixture session ended before the expected lock (${settled?.state ?? "no SQLSTATE"})`);
    },
    end(command) {
      if (!child.stdin.writableEnded && !child.stdin.destroyed) {
        const showTag = captureTransaction ? "\\set QUIET off\n" : "";
        child.stdin.end(`${showTag}${command};\n`);
      }
    },
  };
}

async function waitForLock(sql, ...sessions) {
  const deadline = Date.now() + 8000;
  while (q(sql) !== "t") {
    for (const session of sessions) session.assertWaiting();
    assert.ok(Date.now() < deadline, "Timed out before observing the fixture lock");
    await wait(40);
  }
}

async function race(firstSql, secondSql, observeBlocked, holderEnd = "commit") {
  const holder = openSession("aif_connection_holder", firstSql);
  let waiter;
  try {
    await waitForLock(`select exists (select 1 from pg_stat_activity
      where datname = current_database() and application_name = 'aif_connection_holder' and state = 'idle in transaction');`, holder);
    waiter = openSession("aif_connection_waiter", secondSql);
    waiter.end("commit");
    await waitForLock(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
        and a.application_name = 'aif_connection_holder' and b.application_name = 'aif_connection_waiter'
        and a.pid = any(pg_blocking_pids(b.pid)));`, holder, waiter);
    observeBlocked?.();
    holder.end(holderEnd);
    const results = await Promise.all([holder.done, waiter.done]);
    for (const result of results) assert.ok(result.ok, `Fixture race failed (${result.state ?? "no SQLSTATE"})`);
    return results.map(({ value }) => value);
  } finally {
    holder.end("rollback");
    waiter?.end("rollback");
    await Promise.all([holder.done, waiter?.done]);
  }
}

test("concurrent first writes with different proofs serialize on the authority and save one connection", fixture, async () => {
  const member = addMember();
  const first = issue(member);
  assert.equal(claim(first), "t");
  const second = issue(member);
  assert.equal(claim(second), "t");
  assert.deepEqual(await race(saveSql(first), saveSql(second)), ["t", "f"]);
  assertConnection(first, 1);
  assert.equal(snapshot(member).used, 1);
});

test("two concurrent saves of the same proof cannot produce two changes", fixture, async () => {
  const member = addMember();
  const first = issue(member);
  assert.equal(claim(first), "t");
  assert.equal(save(first), "t");
  const replacement = issue(member, 1, 1);
  assert.equal(claim(replacement), "t");
  assert.deepEqual(await race(saveSql(replacement), saveSql(replacement)), ["t", "f"]);
  assertConnection(replacement, 2);
  assert.equal(snapshot(member).used, 2);
});

test("the writer locks authority and approval before the receipt, then locks the connection", fixture, async () => {
  const member = addMember();
  const first = issue(member);
  assert.equal(claim(first), "t");
  assert.equal(save(first), "t");
  const whereMember = `where user_id = ${literal(member)} and environment = 'sandbox'`;
  const lock = (table, where = whereMember, nowait = false) => `select true from ${table} ${where} for update${nowait ? " nowait" : ""};`;
  const onProof = (attempt) => `${whereMember} and state_hash = ${literal(attempt.stateHash)}`;

  const second = issue(member, 1, 1);
  assert.equal(claim(second), "t");
  assert.deepEqual(await race(lock(PROOF, onProof(second)), saveSql(second), () => {
    denied(lock(APP, whereMember, true), "55P03");
    denied(lockNowait(ACCOUNT, approvalWhere(second)), "55P03");
    assert.equal(q(lock(CONNECTION, whereMember, true)), "t");
  }), ["t", "t"]);

  const third = issue(member, 1, 2);
  assert.equal(claim(third), "t");
  assert.deepEqual(await race(lock(CONNECTION), saveSql(third), () => {
    denied(lock(APP, whereMember, true), "55P03");
    denied(lockNowait(ACCOUNT, approvalWhere(third)), "55P03");
    denied(lock(PROOF, onProof(third), true), "55P03");
  }), ["t", "t"]);
  assertConnection(third, 3);
});

test("approval withdrawal commits first and the waiting save makes no connection or receipt changes", fixture, async () => {
  const attempt = issue(addMember());
  assert.equal(claim(attempt), "t");
  const beforeSave = snapshot(attempt.member);
  const memberWhere = `where user_id = ${literal(attempt.member)}`;
  assert.deepEqual(await race(revokeApproval(attempt), saveSql(attempt), () => {
    denied(lockNowait(APP, memberWhere), "55P03");
    assert.equal(q(lockNowait(PROOF, memberWhere)), "t");
  }), ["t", "f"]);
  assert.deepEqual(snapshot(attempt.member), beforeSave);
  assert.equal(q(`select count(*) from ${ACCOUNT} ${approvalWhere(attempt)};`), "0");
});

test("a save that locks approval first commits before the waiting approval withdrawal", fixture, async () => {
  const attempt = issue(addMember());
  assert.equal(claim(attempt), "t");
  const beforeSave = snapshot(attempt.member);
  assert.deepEqual(await race(saveSql(attempt), revokeApproval(attempt), () => {
    assert.deepEqual(snapshot(attempt.member), beforeSave);
    assert.equal(q(`select count(*) from ${ACCOUNT} ${approvalWhere(attempt)};`), "1");
  }), ["t", "t"]);
  assertConnection(attempt, 1);
  assert.equal(snapshot(attempt.member).used, 1);
  assert.equal(q(`select count(*) from ${ACCOUNT} ${approvalWhere(attempt)};`), "0");
});

test("approval withdrawal commits first and the waiting consume leaves its state and receipt unchanged", fixture, async () => {
  const attempt = issue(addMember());
  const beforeClaim = snapshot(attempt.member);
  const memberWhere = `where user_id = ${literal(attempt.member)}`;
  assert.deepEqual(await race(revokeApproval(attempt), claimSql(attempt), () => {
    denied(lockNowait(APP, memberWhere), "55P03");
    assert.equal(q(lockNowait(STATE, memberWhere)), "t");
  }), ["t", "f"]);
  assert.deepEqual(snapshot(attempt.member), beforeClaim);
  assert.equal(q(`select count(*) from ${ACCOUNT} ${approvalWhere(attempt)};`), "0");
});

test("a consume holding approval makes withdrawal wait, and rollback clears the consume and receipt", fixture, async () => {
  const attempt = issue(addMember());
  const beforeClaim = snapshot(attempt.member);
  const memberWhere = `where user_id = ${literal(attempt.member)}`;
  assert.deepEqual(await race(claimSql(attempt), revokeApproval(attempt), () => {
    denied(lockNowait(APP, memberWhere), "55P03");
    denied(lockNowait(STATE, memberWhere), "55P03");
    assert.deepEqual(snapshot(attempt.member), beforeClaim);
  }, "rollback"), ["t", "t"]);
  assert.deepEqual(snapshot(attempt.member), beforeClaim);
  assert.equal(claim(attempt), "f");
  assert.equal(q(`select count(*) from ${ACCOUNT} ${approvalWhere(attempt)};`), "0");
});

// The fixture caller treats acknowledgement as part of the current request.
// In particular it never recovers success by inspecting a committed row later.
async function finishAttempt(consume, exchange, store) {
  if (await consume() !== true || await exchange() !== "confirmed") return false;
  return await store() === true;
}

test("unknown consume, exchange or save acknowledgements stop the attempt without automatic retries", fixture, async () => {
  for (const phase of ["consume", "exchange", "save"]) {
    const attempt = issue(addMember());
    const calls = [];
    const success = await finishAttempt(
      () => { calls.push("consume"); const ok = claim(attempt) === "t"; return phase === "consume" ? undefined : ok; },
      () => { calls.push("exchange"); return phase === "exchange" ? undefined : "confirmed"; },
      () => { calls.push("save"); assert.equal(save(attempt), "t"); return undefined; },
    );
    assert.equal(success, false);
    assert.deepEqual(calls, ["consume", "exchange", "save"].slice(0, ["consume", "exchange", "save"].indexOf(phase) + 1));
    const observed = snapshot(attempt.member);
    assert.equal(observed.consumed, 1);
    assert.equal(observed.used, phase === "save" ? 1 : 0);
    assert.equal(observed.connection?.revision ?? null, phase === "save" ? 1 : null);
  }
});

const CONSUME = "consume_with_receipt";
const SAVE = "save_connection";
const rpcParameters = {
  [CONSUME]: ["p_user_id", "p_environment", "p_app_generation", "p_state_hash", "p_browser_nonce_hash",
    "p_callback_uri", "p_expected_expiry_ms", "p_receipt_hash", "p_account_id", "p_expected_revision"],
  [SAVE]: ["p_user_id", "p_environment", "p_app_generation", "p_state_hash", "p_receipt", "p_expected_revision",
    "p_account_id", "p_access_box", "p_refresh_box", "p_scopes", "p_access_expires_at_ms", "p_refresh_expires_at_ms"],
};

function connectionAttempt(attempt, {
  sessionName = "aif_commit_delivery", holdConsume = false, rollback, lose, beforeExchange,
} = {}) {
  const binding = {
    memberId: attempt.member, mode: attempt.mode, keyGeneration: attempt.generation,
    accountId: attempt.accountId, expectedRevision: attempt.expectedRevision,
  };
  const state = {
    ...binding, stateHash: attempt.stateHash, browserNonceHash: attempt.nonceHash,
    callbackUri: attempt.callback, expiresAt: attempt.expiresAt, consumedAt: null,
  };
  const calls = [];
  const transactions = [];
  let heldConsume;
  const store = createTikTokConnectionStore(binding, { kind: "direct-sql", async call(operation, values) {
    calls.push(operation);
    if (!Object.hasOwn(rpcParameters, operation)) return undefined;
    const args = rpcParameters[operation].map((key) => values[key]);
    const session = openSession(sessionName, selectCall(WRITER, NAMESPACE + "." + operation, args), true);
    if (holdConsume && operation === CONSUME) heldConsume = session;
    else session.end(rollback === operation ? "rollback" : "commit");
    const result = await session.done;
    transactions.push({ operation, ...result });
    if (lose === operation) return undefined;
    const data = result.value === "" ? null : result.value === "t";
    const completion = result.ok && data !== null && result.transaction === "COMMIT" ? "committed" : undefined;
    return { data, error: result.ok ? null : result.state ?? "fixture command failed", completion };
  } });
  return {
    calls, transactions,
    get heldConsume() { return heldConsume; },
    complete: () => store.complete(state, async (verified) => {
      calls.push("exchange");
      beforeExchange?.();
      if (lose === "exchange") return undefined;
      return {
        ...verified, kind: "confirmed", accessBox: attempt.accessBox, refreshBox: attempt.refreshBox,
        scopes: attempt.scopes, accessExpiresAtMs: attempt.accessExpiry, refreshExpiresAtMs: attempt.refreshExpiry,
      };
    }),
  };
}

const finished = (operation, value = "t", transaction = "COMMIT") => ({ operation, ok: true, value, transaction, state: null });

async function assertNoRepeat(attempt, calls) {
  assert.deepEqual(await attempt.complete(), { ok: false, reason: "already_attempted" });
  assert.deepEqual(attempt.calls, calls);
}

test("the connection store succeeds only after its own consume and save commits", fixture, async () => {
  const attempt = issue(addMember());
  const call = connectionAttempt(attempt, { beforeExchange() {
    const seen = snapshot(attempt.member);
    assert.deepEqual([seen.consumed, seen.receipts, seen.used, seen.connection], [1, 1, 0, null]);
  } });
  assert.deepEqual(await call.complete(), { ok: true });
  assert.deepEqual(call.transactions, [finished(CONSUME), finished(SAVE)]);
  await assertNoRepeat(call, [CONSUME, "exchange", SAVE]);
  assertConnection(attempt, 1);
  assert.equal(snapshot(attempt.member).used, 1);
});

test("the connection store exchanges and saves only for the committed winner of concurrent consumption", fixture, async () => {
  const attempt = issue(addMember());
  const holder = connectionAttempt(attempt, { sessionName: "aif_commit_holder", holdConsume: true });
  const waiter = connectionAttempt(attempt, { sessionName: "aif_commit_waiter" });
  const first = holder.complete();
  let second;
  try {
    assert.ok(holder.heldConsume, "The first consume must open its transaction");
    await waitForLock(`select exists (select 1 from pg_stat_activity where datname = current_database()
      and application_name = 'aif_commit_holder' and state = 'idle in transaction');`, holder.heldConsume);
    assert.deepEqual(holder.calls, [CONSUME]);
    assert.equal(snapshot(attempt.member).consumed, 0);
    second = waiter.complete();
    await waitForLock(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
        and a.application_name = 'aif_commit_holder' and b.application_name = 'aif_commit_waiter'
        and a.pid = any(pg_blocking_pids(b.pid)));`, holder.heldConsume);
    holder.heldConsume.end("commit");
    assert.deepEqual(await Promise.all([first, second]), [{ ok: true }, { ok: false, reason: "rejected" }]);
  } finally {
    holder.heldConsume?.end("rollback");
    await Promise.allSettled([first, second]);
  }
  assert.deepEqual(holder.transactions, [finished(CONSUME), finished(SAVE)]);
  assert.deepEqual(waiter.transactions, [finished(CONSUME, "f")]);
  await assertNoRepeat(holder, [CONSUME, "exchange", SAVE]);
  await assertNoRepeat(waiter, [CONSUME]);
  assertConnection(attempt, 1);
  const seen = snapshot(attempt.member);
  assert.deepEqual([seen.consumed, seen.receipts, seen.used], [1, 1, 1]);
});

test("the connection store rejects actual withdrawal before consume or before save", fixture, async () => {
  const unapproved = issue(addMember());
  const before = snapshot(unapproved.member);
  assert.equal(q(revokeApproval(unapproved)), "t");
  const blocked = connectionAttempt(unapproved);
  assert.deepEqual(await blocked.complete(), { ok: false, reason: "rejected" });
  assert.deepEqual(blocked.transactions, [finished(CONSUME, "f")]);
  await assertNoRepeat(blocked, [CONSUME]);
  assert.deepEqual(snapshot(unapproved.member), before);

  const attempt = issue(addMember());
  const call = connectionAttempt(attempt, { beforeExchange: () => assert.equal(q(revokeApproval(attempt)), "t") });
  assert.deepEqual(await call.complete(), { ok: false, reason: "rejected" });
  assert.deepEqual(call.transactions, [finished(CONSUME), finished(SAVE, "f")]);
  await assertNoRepeat(call, [CONSUME, "exchange", SAVE]);
  assert.deepEqual(snapshot(attempt.member), { connection: null, states: 1, consumed: 1, receipts: 1, used: 0 });
});

test("a true result followed by rollback never acknowledges consume or save", fixture, async () => {
  for (const rollback of [CONSUME, SAVE]) {
    const attempt = issue(addMember());
    const call = connectionAttempt(attempt, { rollback });
    assert.deepEqual(await call.complete(), { ok: false, reason: "unconfirmed" });
    const consumed = rollback === SAVE ? 1 : 0;
    assert.deepEqual(call.transactions, consumed ? [finished(CONSUME), finished(SAVE, "t", "ROLLBACK")]
      : [finished(CONSUME, "t", "ROLLBACK")]);
    await assertNoRepeat(call, consumed ? [CONSUME, "exchange", SAVE] : [CONSUME]);
    assert.deepEqual(snapshot(attempt.member), { connection: null, states: 1, consumed, receipts: consumed, used: 0 });
  }
});

test("a real connection write error rolls the receipt back and does not cause a retry", fixture, async () => {
  const attempt = { ...issue(addMember()), accessBox: REJECT_BOX };
  const call = connectionAttempt(attempt);
  assert.deepEqual(await call.complete(), { ok: false, reason: "unconfirmed" });
  assert.deepEqual(call.transactions, [finished(CONSUME), {
    operation: SAVE, ok: false, value: "", transaction: null, state: "23514",
  }]);
  await assertNoRepeat(call, [CONSUME, "exchange", SAVE]);
  assert.deepEqual(snapshot(attempt.member), { connection: null, states: 1, consumed: 1, receipts: 1, used: 0 });
});

test("losing committed consume or save results, or the mock exchange, cannot recover caller success", fixture, async () => {
  for (const lose of [CONSUME, "exchange", SAVE]) {
    const attempt = issue(addMember());
    const call = connectionAttempt(attempt, { lose });
    assert.deepEqual(await call.complete(), { ok: false, reason: "unconfirmed" });
    assert.deepEqual(call.transactions, lose === SAVE ? [finished(CONSUME), finished(SAVE)] : [finished(CONSUME)]);
    const expectedCalls = [CONSUME, "exchange", SAVE];
    await assertNoRepeat(call, expectedCalls.slice(0, expectedCalls.indexOf(lose) + 1));
    const seen = snapshot(attempt.member);
    const saved = lose === SAVE ? 1 : 0;
    assert.deepEqual([seen.consumed, seen.receipts, seen.used, seen.connection?.revision ?? 0], [1, 1, saved, saved]);
    if (saved) assertConnection(attempt, 1);
  }
});
