// Run separately: node --test tests/sql/tiktok_first_link_context.test.mjs
// AIF-TIKTOK-FIRST-LINK-CONTEXT-FIXTURE (2026-11-27, Claude-sns CC-SNS-01, Master msg_115293792316).
// Isolated PostgreSQL fixture only. The trusted server supplies the verified member, the sandbox mode and the
// expected app generation (the same value it will pass to loadAppPair(expectedGeneration) when assembling the
// key in the next step). The read returns at most one row: the active approval's app scope and epoch plus the
// current connection revision and subject, only when they form a binding that readBinding and issue accept.
// It reads no key, token or envelope column and changes no state.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";

const DB = "qa_aif_tiktok_first_link_context_20261127";
const LAB = "aif_tiktok_first_link_lab";
const APPROVER = "aif_tt_first_link_approver";
const RUNNER = "aif_tt_first_link_runner";
const APP = "public.aif_tiktok_oauth_app_generations";
const FN = `${LAB}.get_first_link_context`;
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const NOW_MS = "pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint";
const MAX_ISSUABLE_REVISION = 9007199254740990; // Number.MAX_SAFE_INTEGER - 1, the readBinding and issue upper bound
const digest = (value) => createHash("sha256").update(value).digest("hex");
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

function fixed(file, hash) {
  const sql = read(file);
  assert.equal(digest(sql), hash, `Fixed fixture dependency changed: ${file}`);
  return sql;
}

const stateSql = fixed("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7");
const issueSql = fixed("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff");
const firstLinkSql = fixed("./candidates/aif_tiktok_first_link_candidate.sql", "22a03c4289fd09057a8663953ab4e82b0419c76f58999129f3b8482ed50161fc");
const contextSql = read("./candidates/aif_tiktok_first_link_context_candidate.sql");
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

const SNAPSHOT = `select coalesce(json_agg(x order by x), '[]') from (
  select 't|' || c.oid::regclass::text || '|' || c.relrowsecurity || '|' || c.relforcerowsecurity || '|' || coalesce(c.relacl::text, '') as x
    from pg_class c where c.relnamespace in ('public'::regnamespace, '${LAB}'::regnamespace) and c.relkind in ('r', 'p', 'v', 'm')
  union all select 'p|' || schemaname || '.' || tablename || '|' || policyname || '|' || cmd || '|' || roles::text || '|' ||
    coalesce(qual, '') || '|' || coalesce(with_check, '') from pg_policies where schemaname in ('public', '${LAB}')
  union all select 'n|' || nspname || '|' || coalesce(nspacl::text, '') from pg_namespace where nspname in ('public', '${LAB}', 'auth')
  union all select 'f|' || p.oid::regprocedure::text || '|' || coalesce(p.proacl::text, '') || '|' || p.prosecdef || '|' ||
    coalesce(p.proconfig::text, '') || '|' || md5(p.prosrc)
    from pg_proc p where p.pronamespace in ('public'::regnamespace, '${LAB}'::regnamespace) and p.proname <> 'get_first_link_context'
) s;`;
// Every row of every table the read could touch, to prove reading changes nothing.
const DATA = `select md5(concat_ws('#',
  (select string_agg(t::text, ',' order by t::text) from ${APP} t),
  (select string_agg(t::text, ',' order by t::text) from public.aif_tiktok_oauth_states t),
  (select string_agg(t::text, ',' order by t::text) from ${LAB}.approvals t),
  (select string_agg(t::text, ',' order by t::text) from ${LAB}.attempts t),
  (select string_agg(t::text, ',' order by t::text) from ${LAB}.connections t)));`;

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
    ${firstLinkSql}
    -- Hostile defaults: any function created later in the lab schema would be executable by everyone.
    alter default privileges in schema ${LAB} grant execute on functions to public, anon, authenticated, service_role, ${APPROVER};
    commit;`);
  snapshotBefore = q(SNAPSHOT);
  q(`begin;\n${contextSql}\ncommit;`);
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

const subject = Buffer.from("synthetic-open/É", "utf8");
const otherSubject = Buffer.from("synthetic-open/É", "utf8");
const scope = (member) => [member.id, "sandbox", member.generation, member.app];

function newMember(app = "fixture-app") {
  const member = { id: randomUUID(), generation: 3, app };
  q(`insert into auth.users values (${lit(member.id)});
    insert into ${APP} values (${lit(member.id)}, 'sandbox', ${member.generation}, true);`);
  assert.equal(q(call("set_approval", [...scope(member), 0, true], APPROVER)), "t");
  return member;
}

function context(user, environment, generation, role = RUNNER) {
  return JSON.parse(q(asRole(role, `select coalesce(json_agg(json_build_array(r.app_generation, r.app_scope, r.approval_epoch,
    r.current_revision, pg_catalog.encode(r.subject, 'hex'))), '[]')
    from ${FN}(${[user, environment, generation].map(lit).join(", ")}) as r;`)));
}
const own = (member, generation = member.generation) => context(member.id, "sandbox", generation);
const row = (member, epoch, revision, subjectBytes, generation = member.generation) =>
  [[generation, member.app, epoch, revision, subjectBytes === null ? null : subjectBytes.toString("hex")]];

// The returned row is the issue/consume/save basis: issuing with exactly these values must be accepted.
function issueWith(member, ctx) {
  const [[generation, app, epoch, revision]] = ctx;
  const expires = Number(q(`select ${NOW_MS};`)) + 60_000;
  const state = digest(randomBytes(32));
  const nonce = digest(randomBytes(32));
  return { state, nonce, expires, epoch, revision, member,
    ok: q(call("issue", [member.id, "sandbox", generation, app, epoch, revision, state, nonce, CALLBACK, expires])) };
}

// Seed a real first link through the existing issue, consume and save contract.
function link(member, ctx) {
  const attempt = issueWith(member, ctx);
  assert.equal(attempt.ok, "t");
  const proof = randomBytes(32);
  const basis = [member.id, "sandbox", member.generation, member.app, attempt.epoch, attempt.revision, attempt.state];
  assert.equal(q(call("consume", [...basis, attempt.nonce, CALLBACK, attempt.expires, digest(proof)])), "t");
  assert.equal(q(call("save", [...basis, proof, subject, randomBytes(32), randomBytes(32), attempt.expires + 60_000, attempt.expires + 60_000])), "t");
}

test("first link: one row with revision 0 and no subject, accepted unchanged by issue", fixture, () => {
  const member = newMember();
  const ctx = own(member);
  assert.deepEqual(ctx, row(member, 1, 0, null));
  assert.equal(issueWith(member, ctx).ok, "t");
});

test("connected: current revision and subject, accepted unchanged by issue", fixture, () => {
  const member = newMember();
  link(member, own(member));
  const ctx = own(member);
  assert.deepEqual(ctx, row(member, 1, 1, subject));
  assert.equal(issueWith(member, ctx).ok, "t");
});

test("expected generation boundary: only the exact enabled current generation returns a row", fixture, () => {
  const member = newMember();
  for (const generation of [2, 4, 0, -1, null]) assert.deepEqual(own(member, generation), [], String(generation));
  assert.deepEqual(own(member, 3), row(member, 1, 0, null));

  q(`update ${APP} set generation = 4 where user_id = ${lit(member.id)};`);
  assert.deepEqual(own(member, 3), [], "Replaced generation");
  assert.deepEqual(own(member, 4), [], "Approval still bound to the old generation");
  assert.equal(q(call("set_approval", [member.id, "sandbox", 4, member.app, 1, true], APPROVER)), "t");
  const rotated = { ...member, generation: 4 };
  assert.deepEqual(own(rotated, 4), row(rotated, 2, 0, null, 4));
  assert.equal(issueWith(rotated, own(rotated, 4)).ok, "t");

  q(`update ${APP} set enabled = false where user_id = ${lit(member.id)};`);
  assert.deepEqual(own(rotated, 4), [], "Disabled app");
});

test("revoked approval returns nothing; re-approval returns the new epoch", fixture, () => {
  const member = newMember();
  assert.equal(q(call("set_approval", [...scope(member), 1, false], APPROVER)), "t");
  assert.deepEqual(own(member), []);
  assert.equal(q(call("set_approval", [...scope(member), 2, true], APPROVER)), "t");
  assert.deepEqual(own(member), row(member, 3, 0, null));
});

test("another member, non-sandbox modes and missing members return nothing", fixture, () => {
  const member = newMember();
  const stranger = { id: randomUUID() };
  q(`insert into auth.users values (${lit(stranger.id)});`);
  assert.deepEqual(context(stranger.id, "sandbox", 3), [], "Member without an app or approval");
  for (const mode of ["production", "Sandbox", "sandbox ", "", null]) assert.deepEqual(context(member.id, mode, 3), [], String(mode));
  assert.deepEqual(context(null, "sandbox", 3), []);
  const other = newMember("other-app");
  assert.deepEqual(own(other), row(other, 1, 0, null), "Each member only sees their own approval");
});

test("revision range and subject pairing match readBinding: inconsistent or unissuable bindings return nothing", fixture, () => {
  const unlinkedWithSubject = newMember();
  q(`update ${LAB}.approvals set subject = ${lit(subject)} where user_id = ${lit(unlinkedWithSubject.id)};`);
  assert.deepEqual(own(unlinkedWithSubject), [], "Revision 0 must not carry a subject");

  const member = newMember();
  link(member, own(member));
  const where = `where user_id = ${lit(member.id)}`;
  q(`update ${LAB}.approvals set subject = null ${where};`);
  assert.deepEqual(own(member), [], "A connected revision needs a subject");
  q(`update ${LAB}.approvals set subject = ${lit(otherSubject)} ${where};`);
  assert.deepEqual(own(member), [], "Approval subject must equal the connected subject");
  q(`update ${LAB}.approvals set subject = ${lit(subject)} ${where};`);
  assert.deepEqual(own(member), row(member, 1, 1, subject));

  q(`update ${LAB}.connections set revision = ${MAX_ISSUABLE_REVISION} ${where};`);
  const top = own(member);
  assert.deepEqual(top, row(member, 1, MAX_ISSUABLE_REVISION, subject), "Highest issuable revision still returns");
  assert.equal(issueWith(member, top).ok, "t", "Issue accepts the highest revision");
  q(`update ${LAB}.connections set revision = ${MAX_ISSUABLE_REVISION + 1} ${where};`);
  assert.deepEqual(own(member), [], "A revision issue would reject must not return");
});

test("reading changes no data and takes no write path", fixture, () => {
  const member = newMember();
  link(member, own(member));
  const before = q(DATA);
  for (let i = 0; i < 3; i += 1) {
    own(member);
    own(member, 9);
    context(member.id, "production", 3);
  }
  assert.equal(q(DATA), before);
  const body = q(`select prosrc from pg_proc where oid = '${FN}(uuid, text, bigint)'::regprocedure;`).toLowerCase();
  assert.ok(!/\b(insert|update|delete|merge|truncate|lock)\b|for\s+(update|share|no\s+key|key\s+share)/.test(body), "Read-only body");
});

test("only the runner may execute; ordinary roles and the approver are refused despite hostile defaults", fixture, () => {
  const sig = `'${FN}(uuid, text, bigint)'::regprocedure`;
  const allowed = q(`select json_agg(json_build_array(r, has_function_privilege(r, ${sig}, 'EXECUTE')) order by r)
    from unnest(array['anon', 'authenticated', 'service_role', '${APPROVER}', '${RUNNER}']) as r;`);
  assert.deepEqual(JSON.parse(allowed), [["aif_tt_first_link_approver", false], ["aif_tt_first_link_runner", true],
    ["anon", false], ["authenticated", false], ["service_role", false]]);
  const grantees = q(`select json_agg(g order by g) from (select distinct coalesce(nullif(a.grantee, 0)::regrole::text, 'PUBLIC') as g
    from pg_proc p, aclexplode(p.proacl) a where p.oid = ${sig} and a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) s;`);
  assert.deepEqual(JSON.parse(grantees), [RUNNER]);

  const member = newMember();
  for (const role of ["anon", "authenticated", "service_role", APPROVER]) {
    const result = run(asRole(role, `select * from ${FN}(${lit(member.id)}, 'sandbox', 3);`));
    assert.notEqual(result.status, 0, role);
    assert.equal(sqlState(result.stderr), "42501", role);
  }
  for (const table of [`${LAB}.approvals`, `${LAB}.connections`, `${LAB}.attempts`, APP]) {
    const result = run(asRole(RUNNER, `select count(*) from ${table};`));
    assert.equal(sqlState(result.stderr), "42501", `runner must not read ${table} directly`);
  }
});

test("definition is a fixed-path security definer with exact inputs and no key, token or envelope columns", fixture, () => {
  const meta = JSON.parse(q(`select json_build_array(p.prosecdef, p.proconfig, p.proretset, p.provolatile,
    pg_get_function_identity_arguments(p.oid), pg_get_function_result(p.oid)) from pg_proc p where p.oid = '${FN}(uuid, text, bigint)'::regprocedure;`));
  assert.deepEqual(meta, [true, ["search_path=\"\""], true, "v", "p_user uuid, p_environment text, p_expected_generation bigint",
    "TABLE(app_generation bigint, app_scope text, approval_epoch bigint, current_revision bigint, subject bytea)"]);
  for (const banned of ["access_box", "refresh_box", "access_expires", "refresh_expires", "_box", "client_key", "secret", "receipt", "attempts"]) {
    assert.ok(!contextSql.toLowerCase().includes(banned), `candidate references ${banned}`);
  }
  assert.equal(q(`select count(*) from pg_proc where proname = 'get_first_link_context';`), "1");
});

test("installing the candidate leaves raw tables, policies, schema ACLs and existing functions unchanged", fixture, () => {
  assert.ok(JSON.parse(snapshotBefore).length > 10);
  assert.equal(snapshotAfter, snapshotBefore);
});
