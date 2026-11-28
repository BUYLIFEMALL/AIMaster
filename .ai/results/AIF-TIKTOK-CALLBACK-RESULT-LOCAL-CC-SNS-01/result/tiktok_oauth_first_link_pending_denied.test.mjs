// Run separately: node --test tests/sql/tiktok_oauth_first_link_pending_denied.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

const DB = "qa_aif_tiktok_first_link_pending_20261126";
const LAB = "aif_tiktok_first_link_lab";
const APP = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const RUNNER = "aif_tt_first_link_runner";
const APPROVER = "aif_tt_first_link_approver";
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const CLOCK = "pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) * 1000)::bigint";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");

function pinned(file, digest) {
  const text = read(file);
  assert.equal(hash(text), digest, `Fixed fixture dependency changed: ${file}`);
  return text;
}

const baseSql = [
  pinned("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"),
  pinned("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"),
  pinned("./candidates/aif_tiktok_oauth_state_lookup_candidate.sql", "b101ccff04b3ffaf2a0e05af31827be3b5adc4b6b298ced84cd6d97f01a0eb5f"),
  pinned("./candidates/aif_tiktok_first_link_candidate.sql", "22a03c4289fd09057a8663953ab4e82b0419c76f58999129f3b8482ed50161fc"),
].join("\n");
pinned("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
pinned("../../src/lib/tiktok/firstLinkOAuthHttp.ts", "845264319744bd7ce40955b4162ec099a8c4bcd09488be1e5ad7c40bd5d27bf3");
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
set client_encoding = 'UTF8';
set bytea_output = 'hex';
set default_transaction_isolation = 'read committed';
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

const asRole = (role, statement) => `set session authorization ${role}; ${statement}`;
const invoke = (name, args) => `${name}(${args.map(literal).join(", ")})`;
const call = (name, args, role = RUNNER) => asRole(role, `select ${invoke(`${LAB}.${name}`, args)};`);
const dbIdentity = `select oid || '|' || (pg_get_userbyid(datdba) = current_user)::text from pg_database where datname='${DB}';`;
const connections = `select count(*) from pg_stat_activity where datname='${DB}';`;
const roles = [APPROVER, RUNNER];
const roleIdentity = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit and not rolcreatedb and not rolcreaterole
  and not rolreplication and not rolbypassrls)::text from pg_roles where rolname='${role}';`;
const catalog = `select category, name, fingerprint from (
  select 'function' as category, n.nspname || '.' || p.proname as name,
    md5(pg_get_functiondef(p.oid)) || '|' || p.proowner || '|' || coalesce(p.proacl::text, '-') as fingerprint
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public', '${LAB}') and p.proname not in ('load_pending','consume_denied')
  union all select 'table', n.nspname || '.' || c.relname,
    c.relowner || '|' || c.relrowsecurity || '|' || c.relforcerowsecurity || '|' || coalesce(c.relacl::text, '-')
  from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','${LAB}') and c.relkind='r'
  union all select 'schema', nspname, nspowner || '|' || coalesce(nspacl::text, '-')
  from pg_namespace where nspname in ('public','${LAB}')
) s order by category, name;`;
let dbRecord;
let roleRecords = [];
let fixedCatalog;
const children = new Set();

before(() => {
  if (!target.available) return;
  assert.equal(q(dbIdentity, "postgres"), "", "Refuse an existing fixture database");
  assert.equal(q(connections, "postgres"), "0", "Refuse existing fixture connections");
  for (const role of roles) assert.equal(q(roleIdentity(role), "postgres"), "", "Refuse an existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");
  q(`create database ${DB} template template0;`, "postgres");
  dbRecord = q(dbIdentity, "postgres");
  assert.match(dbRecord, /^\d+\|true$/);
  const create = roles.map((role) => `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`);
  roleRecords = q(`begin;\n${create.join("\n")}\n${roles.map(roleIdentity).join("\n")}\ncommit;`, "postgres").split(/\r?\n/);
  assert.equal(roleRecords.length, roles.length);
  for (const row of roleRecords) assert.match(row, /^\d+\|true$/);

  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${baseSql}
    commit;`);
  fixedCatalog = q(catalog);
  q(`begin;\n${read("./candidates/aif_tiktok_first_link_pending_denied_candidate.sql")}\ncommit;`);
});

after(async () => {
  if (dbRecord === undefined) return;
  const own = [...children];
  for (const session of own) session.end("rollback");
  await Promise.all(own.map((session) => session.done));
  assert.equal(children.size, 0);
  assert.match(dbRecord, /^\d+\|true$/);
  assert.equal(q(dbIdentity, "postgres"), dbRecord, "Refuse a different fixture database or owner");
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
  console.log("Fixture cleanup verified: database and roles absent by name and OID, zero connections and children, no fixture files created");
});

let sessionIndex = 0;
function openSession(statement) {
  const lease = `aif_pending_denied_${++sessionIndex}`;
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

function observed(raw, lease, operation, stateHash) {
  const lines = /^([1-9]\d*)\r?\n([tf])\r?\n(COMMIT|ROLLBACK)\r?\n([1-9]\d*)\r?\n$/.exec(raw.stdout);
  const clean = raw.status === 0 && raw.sqlstate === null;
  const sameSession = clean && lines !== null && lines[1] === lines[4];
  const tag = sameSession ? lines[3] : null;
  const value = sameSession ? lines[2] === "t" : null;
  return { tag, value, hidden: clean && /^([1-9]\d*)\r?\n[tf]\r?\n\1\r?\n$/.test(raw.stdout), ack: tag === "COMMIT" ? {
    data: value, error: null, completion: "committed", operation, stateHash, commitTag: tag,
    statementSessionId: `${lease}:${lines[1]}`, commitSessionId: `${lease}:${lines[4]}`,
  } : null };
}

function authorizeCookie(ack, stateHash) {
  return ack?.operation === "consumeDenied" && ack.stateHash === stateHash && ack.data === true && ack.error === null &&
    ack.completion === "committed" && ack.commitTag === "COMMIT" && typeof ack.statementSessionId === "string" &&
    ack.statementSessionId === ack.commitSessionId;
}

async function waitFor(query, ...sessions) {
  const deadline = Date.now() + 8_000;
  while (q(query) !== "t") {
    assert.ok(sessions.every((session) => children.has(session)), "Fixture checkout ended before lock observation");
    assert.ok(Date.now() < deadline, "Expected PostgreSQL lock evidence was absent");
    await wait(40);
  }
}

async function contend(first, second, { rollback = false, whileBlocked } = {}) {
  const holder = openSession(first);
  let waiter;
  try {
    await waitFor(`select exists(select 1 from pg_stat_activity where datname='${DB}' and application_name=${literal(holder.lease)}
      and state='idle in transaction' and query not like '%pg_backend_pid()%');`, holder);
    waiter = openSession(second);
    waiter.end();
    await waitFor(`select exists(select 1 from pg_stat_activity a, pg_stat_activity b where a.datname='${DB}' and b.datname=a.datname
      and a.application_name=${literal(waiter.lease)} and b.application_name=${literal(holder.lease)} and b.pid=any(pg_blocking_pids(a.pid)));`, holder, waiter);
    await whileBlocked?.();
  } finally {
    holder.end(rollback ? "rollback" : "commit");
    await Promise.all([holder.done, waiter?.done]);
  }
  return [holder, waiter];
}

const scope = (member) => [member.id, "sandbox", member.generation, member.app];
const filter = (member) => `user_id=${literal(member.id)} and environment='sandbox'`;
const approval = (member, epoch, active = true) => call("set_approval", [...scope(member), epoch, active], APPROVER);
const subject = Buffer.from([0, 0xff, 0x80, 0xc3, 0xa9]);

function newMember() {
  const member = { id: randomUUID(), generation: 3, app: "synthetic app É/🍀" };
  q(`insert into auth.users values(${literal(member.id)}); insert into ${APP} values(${literal(member.id)},'sandbox',${member.generation},true);`);
  assert.equal(q(approval(member, 0)), "t");
  return member;
}

const binding = (attempt) => [...scope(attempt.member), attempt.epoch, attempt.revision];
const stateArgs = (attempt) => [attempt.state, attempt.nonce, attempt.callback ?? CALLBACK, attempt.expiry];

function challenge(member, { epoch = 1, revision = 0, expectedSubject = null, ttl = 60_000 } = {}) {
  return { member, epoch, revision, expectedSubject, state: hash(randomBytes(32)), nonce: hash(randomBytes(32)), expiry: Number(q(`select ${CLOCK};`)) + ttl };
}

const issue = (attempt) => call("issue", [...binding(attempt), ...stateArgs(attempt)]);
function pending(member, options) {
  const attempt = challenge(member, options);
  assert.equal(q(issue(attempt)), "t");
  return attempt;
}

const deny = (attempt, environment = "sandbox") => {
  const identity = binding(attempt);
  identity[1] = environment;
  return call("consume_denied", [...identity, attempt.expectedSubject, ...stateArgs(attempt)]);
};
const code = (attempt, proof) => call("consume", [...binding(attempt), ...stateArgs(attempt), hash(proof)]);

function lookup(attempt, environment = "sandbox") {
  const fn = invoke(`${LAB}.load_pending`, [attempt.member.id, environment, attempt.state]);
  const result = q(asRole(RUNNER, `select row_to_json(p) from ${fn} p;`));
  return result ? JSON.parse(result) : null;
}

function status(attempt) {
  const owner = filter(attempt.member);
  const state = `and state_hash=${literal(attempt.state)}`;
  return JSON.parse(q(`select json_build_array(
    (select consumed_at is not null from ${STATES} where ${owner} ${state}),
    (select count(*) from ${LAB}.attempts where ${owner}),
    (select count(*) from ${LAB}.attempts where ${owner} and receipt_hash is not null),
    (select count(*) from ${LAB}.attempts where ${owner} and saved_at is not null),
    (select revision from ${LAB}.connections where ${owner}));`));
}

function legacyLookup(attempt) {
  const fn = invoke("public.aif_tiktok_get_pending_oauth_state", [attempt.member.id, "sandbox", attempt.state]);
  return q(asRole("service_role", `select count(*) from ${fn};`));
}

function expectLookup(attempt) {
  assert.deepEqual(lookup(attempt), {
    app_generation: attempt.member.generation, app_scope: attempt.member.app, approval_epoch: attempt.epoch,
    expected_revision: attempt.revision, expected_subject: attempt.expectedSubject === null ? null : `\\x${attempt.expectedSubject.toString("hex")}`,
    browser_nonce_hash: attempt.nonce, callback_uri: CALLBACK, expires_at_ms: attempt.expiry,
  });
}

function seedConnection(member) {
  const first = pending(member);
  const proof = randomBytes(32);
  assert.equal(q(code(first, proof)), "t");
  assert.equal(q(call("save", [...binding(first), first.state, proof, subject, randomBytes(32), randomBytes(32),
    first.expiry + 60_000, first.expiry + 120_000])), "t");
  assert.equal(lookup(first), null);
  return first;
}

const connectionFingerprint = (member) => q(`select md5(row_to_json(c)::text) from ${LAB}.connections c where ${filter(member)};`);

test("two new definer functions have runner-only execution and preserve the fixed catalog", fixture, () => {
  assert.equal(q(catalog), fixedCatalog);
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='${LAB}' and p.proname in ('load_pending','consume_denied') and p.prosecdef
      and pg_get_userbyid(p.proowner)=current_user and p.proconfig=array['search_path=""']
      and has_function_privilege('${RUNNER}',p.oid,'execute');`), "2");
  const deniedRoles = ["public", "anon", "authenticated", "service_role", APPROVER];
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    cross join (values ${deniedRoles.map((role) => `(${literal(role)})`).join(", ")}) r(name)
    where n.nspname='${LAB}' and p.proname in ('load_pending','consume_denied') and has_function_privilege(r.name,p.oid,'execute');`), "0");
  const member = newMember();
  const attempt = pending(member);
  for (const role of deniedRoles.slice(1)) {
    const lookupFn = invoke(`${LAB}.load_pending`, [member.id, "sandbox", attempt.state]);
    assert.equal(sqlState(run(asRole(role, `select * from ${lookupFn};`)).stderr), "42501");
  }
  for (const query of [`select * from ${LAB}.attempts;`, `select * from ${LAB}.connections;`, `select * from ${STATES};`,
    `select ${invoke(`${LAB}.lock_app`, [member.id, "sandbox", member.generation])};`]) {
    assert.equal(sqlState(run(asRole(RUNNER, query)).stderr), "42501");
  }
  assert.deepEqual(status(attempt), [false, 1, 0, 0, null]);
});

test("pending lookup returns only the exact active first-link projection and rejects v1, wrong member, environment and hash", fixture, () => {
  const member = newMember();
  const attempt = pending(member);
  const other = newMember();
  expectLookup(attempt);
  assert.equal(lookup({ ...attempt, member: other }), null);
  assert.equal(lookup(attempt, "production"), null);
  assert.equal(lookup({ ...attempt, state: "wrong" }), null);
  assert.deepEqual(status(attempt), [false, 1, 0, 0, null]);
  const legacy = challenge(other);
  const legacyIssue = invoke("public.aif_tiktok_issue_oauth_state", [other.id, "sandbox", other.generation, ...stateArgs(legacy)]);
  assert.equal(q(asRole("service_role", `select ${legacyIssue};`)), "t");
  assert.equal(legacyLookup(legacy), "1");
  assert.equal(lookup(legacy), null);
  assert.equal(q(deny(legacy)), "f");
  assert.deepEqual(status(legacy), [false, 0, 0, 0, null]);
});

test("same-app reapproval reads the retained revision and subject and denial changes only the state", fixture, () => {
  const member = newMember();
  seedConnection(member);
  const stored = connectionFingerprint(member);
  assert.ok(stored);
  assert.equal(q(approval(member, 1)), "t");
  const latest = pending(member, { epoch: 2, revision: 1, expectedSubject: subject });
  expectLookup(latest);
  assert.equal(q(deny({ ...latest, expectedSubject: Buffer.from([0, 0xff, 0x81, 0xc3, 0xa9]) })), "f");
  assert.equal(q(deny({ ...latest, revision: 0, expectedSubject: null })), "f");
  assert.deepEqual(status(latest), [false, 2, 1, 1, 1]);
  assert.equal(q(deny(latest)), "t");
  assert.equal(lookup(latest), null);
  assert.equal(q(deny(latest)), "f");
  assert.deepEqual(status(latest), [true, 2, 1, 1, 1]);
  assert.equal(connectionFingerprint(member), stored);
});

test("lookup and denial reject stale live app, approval, revision and raw subject even when legacy state is pending", fixture, () => {
  const disable = pending(newMember());
  q(`update ${APP} set enabled=false where ${filter(disable.member)};`);
  assert.equal(lookup(disable), null);
  assert.equal(q(deny(disable)), "f");

  const rotated = pending(newMember());
  q(`update ${APP} set generation=generation+1 where ${filter(rotated.member)};`);
  assert.equal(lookup(rotated), null);
  assert.equal(q(deny(rotated)), "f");

  const revoked = pending(newMember());
  assert.equal(q(approval(revoked.member, 1, false)), "t");
  assert.equal(legacyLookup(revoked), "1");
  assert.equal(lookup(revoked), null);
  assert.equal(q(deny(revoked)), "f");
  assert.equal(q(approval(revoked.member, 2)), "t");
  assert.equal(q(deny({ ...revoked, epoch: 3 })), "f");

  const member = newMember();
  seedConnection(member);
  assert.equal(q(approval(member, 1)), "t");
  const current = pending(member, { epoch: 2, revision: 1, expectedSubject: subject });
  expectLookup(current);
  q(`update ${LAB}.connections set revision=2 where ${filter(member)};`);
  assert.equal(legacyLookup(current), "1");
  assert.equal(lookup(current), null);
  assert.equal(q(deny(current)), "f");
  q(`update ${LAB}.connections set revision=1, subject=${literal(Buffer.from([0, 1]))} where ${filter(member)};`);
  assert.equal(lookup(current), null);
  assert.equal(q(deny(current)), "f");
  assert.deepEqual(status(current), [false, 2, 1, 1, 1]);
});

test("denial requires the exact verified nonce, callback, expiry and authority and never adds a reservation", fixture, () => {
  const member = newMember();
  const earlier = pending(member);
  assert.equal(q(code(earlier, randomBytes(32))), "t");
  const current = pending(member);
  expectLookup(current);
  assert.equal(lookup(earlier), null);
  for (const patch of [{ member: newMember() }, { member: { ...member, app: member.app.normalize("NFD") } },
    { member: { ...member, generation: 4 } }, { epoch: 2 }, { state: "a".repeat(64) }, { nonce: "a".repeat(64) },
    { callback: CALLBACK + "/" }, { expiry: current.expiry + 1 }, { expectedSubject: subject }]) assert.equal(q(deny({ ...current, ...patch })), "f");
  assert.equal(q(deny(current, "production")), "f");
  assert.deepEqual(status(current), [false, 2, 1, 0, null]);
  assert.equal(q(deny(current)), "t");
  assert.deepEqual(status(current), [true, 2, 1, 0, null]);
});

test("one checkout wins real deny/code contention in each direction, including rollback of the denial winner", { ...fixture, timeout: 30_000 }, async () => {
  for (const [first, rollback] of [["consumeDenied", false], ["consume", false], ["consumeDenied", true]]) {
    const attempt = pending(newMember());
    const proof = randomBytes(32);
    const statements = { consumeDenied: deny(attempt), consume: code(attempt, proof) };
    const second = first === "consumeDenied" ? "consume" : "consumeDenied";
    const [holder, waiter] = await contend(statements[first], statements[second], { rollback });
    const early = observed(await holder.done, holder.lease, first, attempt.state);
    const late = observed(await waiter.done, waiter.lease, second, attempt.state);
    assert.equal(early.tag, rollback ? "ROLLBACK" : "COMMIT");
    assert.equal(early.value, true);
    assert.equal(late.tag, "COMMIT");
    assert.equal(late.value, rollback);
    assert.equal(authorizeCookie(early.ack, attempt.state), first === "consumeDenied" && !rollback);
    assert.equal(authorizeCookie(late.ack, attempt.state), false);
    assert.deepEqual(status(attempt), [true, 1, first === "consume" || rollback ? 1 : 0, 0, null]);
    assert.equal(lookup(attempt), null);
  }
});

test("a current pending snapshot loses write authority after a concurrent next issue or withdrawal commits", { ...fixture, timeout: 25_000 }, async () => {
  for (const operation of ["issue", "revoke"]) {
    const member = newMember();
    const older = pending(member);
    const latest = challenge(member);
    const [holder, waiter] = await contend(operation === "issue" ? issue(latest) : approval(member, 1, false), deny(older), {
      whileBlocked() { expectLookup(older); },
    });
    const changed = observed(await holder.done, holder.lease, operation, older.state);
    const refused = observed(await waiter.done, waiter.lease, "consumeDenied", older.state);
    assert.equal(changed.value, true);
    assert.equal(changed.tag, "COMMIT");
    assert.equal(refused.value, false);
    assert.equal(authorizeCookie(refused.ack, older.state), false);
    assert.equal(lookup(older), null);
    assert.deepEqual(status(older), [false, operation === "issue" ? 2 : 1, 0, 0, null]);
    if (operation === "issue") expectLookup(latest);
  }
});

test("DB wall clock denies an attempt that expires while waiting for the app lock", { ...fixture, timeout: 25_000 }, async () => {
  const member = newMember();
  const attempt = pending(member, { ttl: 4000 });
  const lock = `select ${invoke(`${LAB}.lock_app`, [member.id, "sandbox", member.generation])};`;
  const [, waiter] = await contend(lock, deny(attempt), { whileBlocked() {
    assert.equal(q(`select ${CLOCK} < ${attempt.expiry};`), "t");
    q(`select pg_sleep(greatest(0, (${attempt.expiry} - ${CLOCK}) / 1000.0) + 0.03);`);
  } });
  const denied = observed(await waiter.done, waiter.lease, "consumeDenied", attempt.state);
  assert.equal(denied.value, false);
  assert.equal(lookup(attempt), null);
  assert.deepEqual(status(attempt), [false, 1, 0, 0, null]);
});

test("actual rollback and a hidden COMMIT cannot authorize expiry without matching same-session evidence", fixture, async () => {
  for (const mode of ["rollback", "hidden", "commit"]) {
    const attempt = pending(newMember());
    const session = openSession(deny(attempt));
    session.end(mode === "rollback" ? "rollback" : "commit", mode === "hidden");
    const result = observed(await session.done, session.lease, "consumeDenied", attempt.state);
    assert.equal(result.value, mode === "hidden" ? null : true);
    assert.equal(result.hidden, mode === "hidden");
    assert.equal(authorizeCookie(result.ack, attempt.state), mode === "commit");
    if (result.ack) {
      assert.equal(authorizeCookie(result.ack, "a".repeat(64)), false);
      assert.equal(authorizeCookie({ ...result.ack, commitSessionId: "different-synthetic-checkout" }, attempt.state), false);
      assert.equal(authorizeCookie({ ...result.ack, operation: "issue" }, attempt.state), false);
    }
    assert.deepEqual(status(attempt), [mode !== "rollback", 1, 0, 0, null]);
    if (mode === "rollback") expectLookup(attempt);
    else {
      assert.equal(lookup(attempt), null);
      assert.equal(q(deny(attempt)), "f");
    }
  }
});
