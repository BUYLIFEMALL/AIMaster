// Run separately: node --test tests/sql/tiktok_pending_state_binding.test.mjs
// AIF-TIKTOK-PENDING-STATE-BINDING-FIXTURE (2026-11-27, Claude-sns CC-SNS-01, Master msg_85e26f756878).
// Isolated PostgreSQL fixture only. The trusted server supplies the verified member, the sandbox mode and the
// state digest. The read returns the issued binding only while it still matches the current approval, app
// generation and connection revision; otherwise it returns no row. No token or key column is read or returned.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

const DB = "qa_aif_tiktok_pending_binding_20261127";
const LAB = "aif_tiktok_first_link_lab";
const APPROVER = "aif_tt_first_link_approver";
const RUNNER = "aif_tt_first_link_runner";
const APP = "public.aif_tiktok_oauth_app_generations";
const FN = `${LAB}.get_pending_binding`;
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
const lookupSql = fixed("./candidates/aif_tiktok_oauth_state_lookup_candidate.sql", "b101ccff04b3ffaf2a0e05af31827be3b5adc4b6b298ced84cd6d97f01a0eb5f");
const firstLinkSql = fixed("./candidates/aif_tiktok_first_link_candidate.sql", "22a03c4289fd09057a8663953ab4e82b0419c76f58999129f3b8482ed50161fc");
const bindingSql = read("./candidates/aif_tiktok_pending_state_binding_candidate.sql");
fixed("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
const { requireLocalFixtureTarget } = await import("./_fixtureGuard.mjs");
const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };

const privateSession = `\\set VERBOSITY sqlstate
set log_statement = 'none';
set log_min_error_statement = 'panic';
set log_min_messages = 'panic';
set standard_conforming_strings = on;
set statement_timeout = '12s';`;

const sqlState = (stderr) => /\b(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b/.exec(stderr ?? "")?.[1] ?? null;
const run = (query, db = DB) =>
  target.docker.runSync(target.docker.psqlArgs(db), { input: `${privateSession}\n${query}\n`, timeout: 18_000 });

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
const call = (operation, args, role = RUNNER) => asRole(role, `select ${LAB}.${operation}(${args.map(lit).join(", ")});`);
const roles = [APPROVER, RUNNER];
const database = `select oid || '|' || (pg_get_userbyid(datdba) = current_user)::text from pg_database where datname = '${DB}';`;
const connections = `select count(*) from pg_stat_activity where datname = '${DB}';`;
const roleRecord = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit and not rolcreatedb
  and not rolcreaterole and not rolreplication and not rolbypassrls)::text from pg_roles where rolname = '${role}';`;

// Everything about the raw tables, their policies, schema ACLs and every pre-existing function.
const SNAPSHOT = `select coalesce(json_agg(x order by x), '[]') from (
  select 't|' || c.oid::regclass::text || '|' || c.relrowsecurity || '|' || c.relforcerowsecurity || '|' || coalesce(c.relacl::text, '') as x
    from pg_class c where c.relnamespace in ('public'::regnamespace, '${LAB}'::regnamespace) and c.relkind in ('r', 'p', 'v', 'm')
  union all select 'p|' || schemaname || '.' || tablename || '|' || policyname || '|' || cmd || '|' || roles::text || '|' ||
    coalesce(qual, '') || '|' || coalesce(with_check, '') from pg_policies where schemaname in ('public', '${LAB}')
  union all select 'n|' || nspname || '|' || coalesce(nspacl::text, '') from pg_namespace where nspname in ('public', '${LAB}', 'auth')
  union all select 'f|' || p.oid::regprocedure::text || '|' || coalesce(p.proacl::text, '') || '|' || p.prosecdef || '|' ||
    coalesce(p.proconfig::text, '') || '|' || md5(p.prosrc)
    from pg_proc p where p.pronamespace in ('public'::regnamespace, '${LAB}'::regnamespace) and p.proname <> 'get_pending_binding'
) s;`;

let dbRecord;
let roleRecords = [];
let snapshotBefore;
let snapshotAfter;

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
    ${lookupSql}
    ${firstLinkSql}
    -- Hostile defaults: any function created later in the lab schema would be executable by everyone.
    alter default privileges in schema ${LAB} grant execute on functions to public, anon, authenticated, service_role, ${APPROVER};
    commit;`);
  snapshotBefore = q(SNAPSHOT);
  q(`begin;\n${bindingSql}\ncommit;`);
  snapshotAfter = q(SNAPSHOT);
});

after(() => {
  if (dbRecord === undefined) return;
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

const scope = (member) => [member.id, "sandbox", member.generation, member.app];
const basis = (attempt) => [...scope(attempt.member), attempt.epoch, attempt.revision, attempt.state];
const subject = Buffer.from("synthetic-open/É", "utf8");
const otherSubject = Buffer.from("synthetic-open/É", "utf8");
const setApproval = (member, epoch, active = true) => q(call("set_approval", [...scope(member), epoch, active], APPROVER));
const stateDetails = (attempt) => [attempt.nonce, CALLBACK, attempt.expires];

function newMember(app = "fixture-app") {
  const member = { id: randomUUID(), generation: 3, app };
  q(`insert into auth.users values (${lit(member.id)});
    insert into ${APP} values (${lit(member.id)}, 'sandbox', ${member.generation}, true);`);
  assert.equal(setApproval(member, 0), "t");
  return member;
}

function newAttempt(member, { epoch = 1, revision = 0, ttl = 60_000 } = {}) {
  const attempt = { member, epoch, revision, state: digest(randomBytes(32)), nonce: digest(randomBytes(32)), expires: Number(q(`select ${NOW_MS};`)) + ttl };
  assert.equal(q(call("issue", [...basis(attempt), ...stateDetails(attempt)])), "t");
  return attempt;
}

function consume(attempt, proof) {
  return q(call("consume", [...basis(attempt), ...stateDetails(attempt), digest(proof)]));
}

function save(attempt, proof, providerId) {
  return q(call("save", [...basis(attempt), proof, providerId, randomBytes(32), randomBytes(32), attempt.expires + 60_000, attempt.expires + 60_000]));
}

// Pending lookup as the runner. Returns parsed rows.
function lookup(user, environment, state, role = RUNNER) {
  return JSON.parse(q(asRole(role, `select coalesce(json_agg(json_build_array(r.app_generation, r.callback_uri, r.browser_nonce_hash,
    r.expires_at_ms, r.app_scope, r.approval_epoch, r.expected_revision, pg_catalog.encode(r.subject, 'hex'))), '[]')
    from ${FN}(${[user, environment, state].map(lit).join(", ")}) as r;`)));
}

const expected = (attempt, subjectBytes = null) => [[attempt.member.generation, CALLBACK, attempt.nonce, attempt.expires,
  attempt.member.app, attempt.epoch, attempt.revision, subjectBytes === null ? null : subjectBytes.toString("hex")]];
const own = (attempt) => lookup(attempt.member.id, "sandbox", attempt.state);

test("first link: the issued binding comes back exactly while it is current", fixture, () => {
  const attempt = newAttempt(newMember());
  assert.deepEqual(own(attempt), expected(attempt));
});

test("relink: issued subject and revision come back after a save, and stop matching when either changes", fixture, () => {
  const member = newMember();
  const first = newAttempt(member);
  const proof = randomBytes(32);
  assert.equal(consume(first, proof), "t");
  assert.equal(save(first, proof, subject), "t");
  const second = newAttempt(member, { revision: 1 });
  assert.deepEqual(own(second), expected(second, subject));

  q(`update ${LAB}.connections set revision = 2 where user_id = ${lit(member.id)};`);
  assert.deepEqual(own(second), [], "Changed connection revision must not return the issued binding");
  q(`update ${LAB}.connections set revision = 1 where user_id = ${lit(member.id)};`);
  assert.deepEqual(own(second), expected(second, subject));
  q(`update ${LAB}.approvals set subject = ${lit(otherSubject)} where user_id = ${lit(member.id)};`);
  assert.deepEqual(own(second), [], "Changed approved subject must not return the issued binding");
});

test("consumed, invalidated and expired states return no row", fixture, async () => {
  const member = newMember();
  const consumed = newAttempt(member);
  assert.equal(consume(consumed, randomBytes(32)), "t");
  assert.deepEqual(own(consumed), []);

  const other = newMember();
  const replaced = newAttempt(other);
  const replacement = newAttempt(other);
  assert.deepEqual(own(replaced), [], "A superseded (invalidated) state must not return");
  assert.deepEqual(own(replacement), expected(replacement));

  const short = newAttempt(newMember(), { ttl: 800 });
  assert.deepEqual(own(short), expected(short));
  await wait(1_100);
  assert.deepEqual(own(short), [], "An expired state must not return");
});

test("a revision reserved by an earlier unsaved consumption blocks the new state's binding", fixture, () => {
  const member = newMember();
  const ambiguous = newAttempt(member);
  assert.equal(consume(ambiguous, randomBytes(32)), "t");
  const next = newAttempt(member);
  assert.deepEqual(own(next), [], "Reserved epoch/revision must not be handed to another state");
});

test("approval revocation, re-approval and app generation changes return no row", fixture, () => {
  const revoked = newMember();
  const a = newAttempt(revoked);
  assert.equal(setApproval(revoked, 1, false), "t");
  assert.deepEqual(own(a), [], "Revoked approval");
  assert.equal(setApproval(revoked, 2, true), "t");
  assert.deepEqual(own(a), [], "Re-approval starts a new approval generation");

  const reapproved = newMember();
  const b = newAttempt(reapproved);
  assert.equal(setApproval(reapproved, 1, true), "t");
  assert.deepEqual(own(b), [], "Same-app re-approval changes the approval generation");

  const rotated = newMember();
  const c = newAttempt(rotated);
  q(`update ${APP} set generation = 4 where user_id = ${lit(rotated.id)};`);
  assert.deepEqual(own(c), [], "Rotated app generation");

  const disabled = newMember();
  const d = newAttempt(disabled);
  q(`update ${APP} set enabled = false where user_id = ${lit(disabled.id)};`);
  assert.deepEqual(own(d), [], "Disabled app");
});

test("another member, non-sandbox modes and malformed inputs return no row", fixture, () => {
  const attempt = newAttempt(newMember());
  const stranger = newMember();
  newAttempt(stranger);
  assert.deepEqual(lookup(stranger.id, "sandbox", attempt.state), []);
  for (const mode of ["production", "Sandbox", "sandbox ", "", null]) assert.deepEqual(lookup(attempt.member.id, mode, attempt.state), [], String(mode));
  assert.deepEqual(lookup(null, "sandbox", attempt.state), []);
  assert.deepEqual(lookup(attempt.member.id, "sandbox", null), []);
  assert.deepEqual(lookup(attempt.member.id, "sandbox", attempt.state.toUpperCase()), []);
  assert.deepEqual(own(attempt), expected(attempt), "The owner still sees the binding");
});

test("only the runner may execute; ordinary roles and the approver are refused despite hostile defaults", fixture, () => {
  const sig = `'${FN}(uuid, text, text)'::regprocedure`;
  const allowed = q(`select json_agg(json_build_array(r, has_function_privilege(r, ${sig}, 'EXECUTE')) order by r)
    from unnest(array['anon', 'authenticated', 'service_role', '${APPROVER}', '${RUNNER}']) as r;`);
  assert.deepEqual(JSON.parse(allowed), [["aif_tt_first_link_approver", false], ["aif_tt_first_link_runner", true],
    ["anon", false], ["authenticated", false], ["service_role", false]]);
  const grantees = q(`select json_agg(g order by g) from (select distinct coalesce(nullif(a.grantee, 0)::regrole::text, 'PUBLIC') as g
    from pg_proc p, aclexplode(p.proacl) a where p.oid = ${sig} and a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) s;`);
  assert.deepEqual(JSON.parse(grantees), [RUNNER]);

  const attempt = newAttempt(newMember());
  for (const role of ["anon", "authenticated", "service_role", APPROVER]) {
    const result = run(asRole(role, `select * from ${FN}(${lit(attempt.member.id)}, 'sandbox', ${lit(attempt.state)});`));
    assert.notEqual(result.status, 0, role);
    assert.equal(sqlState(result.stderr), "42501", role);
  }
  for (const table of [`${LAB}.attempts`, `${LAB}.approvals`, `${LAB}.connections`, "public.aif_tiktok_oauth_states"]) {
    const result = run(asRole(RUNNER, `select count(*) from ${table};`));
    assert.equal(sqlState(result.stderr), "42501", `runner must not read ${table} directly`);
  }
});

test("definition is a fixed-path security definer with exact inputs and no token or key columns", fixture, () => {
  const meta = JSON.parse(q(`select json_build_array(p.prosecdef, p.proconfig, p.proretset, p.provolatile,
    pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid)) from pg_proc p where p.oid = '${FN}(uuid, text, text)'::regprocedure;`));
  assert.deepEqual(meta, [true, ["search_path=\"\""], true, "v", "p_user uuid, p_environment text, p_state text",
    "TABLE(app_generation bigint, callback_uri text, browser_nonce_hash text, expires_at_ms bigint, app_scope text, approval_epoch bigint, expected_revision bigint, subject bytea)"]);
  for (const banned of ["access_box", "refresh_box", "access_expires", "refresh_expires", "client_secret", "secret"]) {
    assert.ok(!bindingSql.toLowerCase().includes(banned), `candidate references ${banned}`);
  }
  assert.equal(q(`select count(*) from pg_proc where proname = 'get_pending_binding';`), "1");
});

test("installing the candidate leaves raw tables, policies, schema ACLs and existing functions unchanged", fixture, () => {
  assert.ok(JSON.parse(snapshotBefore).length > 10);
  assert.equal(snapshotAfter, snapshotBefore);
});
