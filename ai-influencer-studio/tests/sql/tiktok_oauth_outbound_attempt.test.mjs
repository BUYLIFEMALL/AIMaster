// Run separately: node --test tests/sql/tiktok_oauth_outbound_attempt.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";

const DB = "qa_aif_tiktok_token_envelopes_20261126";
const WRITER = "aif_tt_token_lab_writer";
const READER = "aif_tt_token_lab_reader";
const CLAIM = "aif_tt_attempt_lab_claim";
const OBSERVE = "aif_tt_attempt_lab_observe";
const RECOVER = "aif_tt_attempt_lab_recover";
const roles = [WRITER, READER, CLAIM, OBSERVE, RECOVER];
const LAB = "aif_tiktok_outbound_attempt_lab";
const TOKENS = "aif_tiktok_token_envelope_lab";
const APP = "public.aif_tiktok_oauth_app_generations";
const ACCOUNT = "fixture-account-primary";
const BOX = "token-box:v1:fixture:" + "A".repeat(60);
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const NOW_MS = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";

const sha = (value) => createHash("sha256").update(value).digest("hex");
const proof = () => randomBytes(32).toString("base64url");
const source = (file) => readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
function pinned(file, expected) {
  const text = source(file);
  assert.equal(sha(text), expected, `${file} differs from the approved bytes`);
  return text;
}
const sql = [
  pinned("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"),
  pinned("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"),
  pinned("./candidates/aif_tiktok_token_envelope_candidate.sql", "88d33ddd4cacbe2f2a6523786582e132b566e3bc95664b65b555ecb537d2d543"),
  source("./candidates/aif_tiktok_outbound_attempt_candidate.sql"),
].join("\n");
pinned("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
pinned("../tiktokOAuthOutboundBoundary.test.mjs", "7f489dce1275e72874c0273afcdc89c015030868f31aaebcdb99a8f338f1fe56");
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
const diagnostic = (status, stdout, stderr) => ({ ok: status === 0, out: stdout?.trim() ?? "", state: sqlState(stderr) });

function run(query, db = DB) {
  const result = target.docker.runSync(target.docker.psqlArgs(db), { input: `${privateSession}\n${query}\n`, timeout: 15_000 });
  return diagnostic(result.status, result.stdout, result.stderr);
}

function q(query, db = DB) {
  const result = run(query, db);
  assert.ok(result.ok, `Fixture command failed (${result.state ?? "no SQLSTATE"})`);
  return result.out;
}

function denied(query, state = "42501") {
  const result = run(query);
  assert.equal(result.ok, false);
  assert.equal(result.state, state);
}

function lit(value) {
  if (value === null) return "null";
  if (typeof value === "boolean" || Number.isSafeInteger(value)) return String(value);
  assert.ok(typeof value === "string", "Invalid fixture SQL value type");
  return "'" + value.replaceAll("'", "''") + "'";
}

const asRole = (role, query) => `set session authorization ${role}; ${query}`;
const call = (role, name, args) => asRole(role, `select ${name}(${args.map(lit).join(", ")});`);
const databaseInfo = `select oid || '|' || (pg_get_userbyid(datdba) = current_user)::text from pg_database where datname = '${DB}';`;
const connectionCount = `select count(*) from pg_stat_activity where datname = '${DB}';`;
const roleInfo = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit
  and not rolcreatedb and not rolcreaterole and not rolreplication and not rolbypassrls)::text
  from pg_roles where rolname = '${role}';`;
let databaseCreated = false;
let databaseRecord;
let roleRecords = [];

before(() => {
  if (!target.available) return;
  assert.equal(q(databaseInfo, "postgres"), "", "Refuse an existing fixture database");
  assert.equal(q(connectionCount, "postgres"), "0", "Refuse existing connections for the fixture database");
  for (const role of roles) assert.equal(q(roleInfo(role), "postgres"), "", "Refuse an existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");

  q(`create database ${DB} template template0;`, "postgres");
  databaseCreated = true;
  databaseRecord = q(databaseInfo, "postgres");
  assert.match(databaseRecord, /^\d+\|true$/);
  const definitions = roles.map((role) =>
    `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`);
  roleRecords = q(`begin;\n${definitions.join("\n")}\n${roles.map(roleInfo).join("\n")}\ncommit;`).split(/\r?\n/);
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

after(() => {
  if (!databaseCreated) return;
  assert.match(databaseRecord ?? "", /^\d+\|true$/);
  assert.equal(q(databaseInfo, "postgres"), databaseRecord, "Refuse a different database or owner");
  for (const [index, role] of roles.entries()) {
    assert.equal(q(roleInfo(role), "postgres"), roleRecords[index] ?? "", "Refuse a different fixture role");
  }
  assert.equal(q(connectionCount, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (roleRecords.length === roles.length) q(`drop role ${roles.join(", ")};`, "postgres");
  const ids = roleRecords.map((record) => record.split("|")[0]);
  const oidMatch = ids.length ? `or oid in (${ids.join(", ")})` : "";
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${databaseRecord.split("|")[0]};`, "postgres"), "0");
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roles.map(lit).join(", ")}) ${oidMatch};`, "postgres"), "0");
  console.log("Fixture cleanup verified: database and five role names/OIDs absent, no fixture connections");
});

function provision(scope) {
  const { member, app, approval, revision, account, mode } = scope;
  const now = Number(q(`select ${NOW_MS};`));
  const stateHash = sha(randomUUID());
  const nonceHash = sha(randomUUID());
  const state = [member, mode, app, stateHash, nonceHash, CALLBACK, now + 90_000];
  const receipt = proof();
  assert.equal(q(call("service_role", "public.aif_tiktok_issue_oauth_state", state)), "t");
  assert.equal(q(call(WRITER, `${TOKENS}.consume_with_receipt`, [...state, sha(receipt), account, revision - 1, approval])), "t");
  const save = asRole(WRITER, `select ${TOKENS}.save_connection(${[
    member, mode, app, stateHash, receipt, revision - 1, account, approval, BOX, BOX,
  ].map(lit).join(", ")}, array['user.info.basic','video.upload']::text[], ${now + 180_000}, ${now + 360_000});`);
  assert.equal(q(save), "t");
}

function startFixture() {
  const scope = { member: randomUUID(), mode: "sandbox", app: 1, account: ACCOUNT, approval: 1, revision: 1 };
  q(`insert into auth.users values (${lit(scope.member)});
     insert into ${APP} (user_id, environment, generation, enabled) values (${lit(scope.member)}, 'sandbox', 1, true);
     insert into ${TOKENS}.approvals values (${lit(scope.member)}, 'sandbox', 1, '${ACCOUNT}', 1, true);`);
  provision(scope);
  return { ...scope, id: randomUUID(), proof: proof() };
}

function attemptArgs(a) {
  return [a.member, a.mode, a.id, a.app, a.account, a.approval, a.revision];
}

const claim = (a, role = CLAIM) => call(role, `${LAB}.claim_attempt`, [...attemptArgs(a), sha(a.proof)]);
const observe = (a, stage, role = OBSERVE) => call(role, `${LAB}.record_observation`, [...attemptArgs(a), a.proof, stage]);
const recoverSql = (a, role = RECOVER) => asRole(role,
  `select row_to_json(s) from ${LAB}.recover_attempt(${attemptArgs(a).map(lit).join(", ")}) s;`);

function transition(a, active) {
  return `with actor as materialized (select user_id, environment, generation from ${APP}
    where user_id = ${lit(a.member)} and environment = 'sandbox' for update)
    update ${TOKENS}.approvals p set active = ${active}, approval_generation = p.approval_generation + ${active ? 1 : 0}
      from actor where p.user_id = actor.user_id and p.environment = actor.environment and p.app_generation = actor.generation
        and p.account_id = ${lit(a.account)} and p.active = ${!active} returning true;`;
}

function count(a) {
  return Number(q(`select count(*) from ${LAB}.attempts where user_id = ${lit(a.member)};`));
}

const finish = (verb) => `\\set QUIET off\n${verb};\n`;
function completion({ ok, out, state }) {
  const lines = out.split(/\r?\n/);
  const tag = lines.pop();
  return { ok, state, value: lines.join("\n"), tag: tag === "COMMIT" || tag === "ROLLBACK" ? tag : null };
}
const transact = (query, verb = "commit") => completion(run(`begin;\n${query}\n${finish(verb)}`));
function acknowledged(result) {
  if (!result?.ok || result.tag !== "COMMIT") return null;
  if (result.value === "t") return true;
  if (result.value === "f") return false;
  return null;
}

function open(name, query) {
  const proc = target.docker.spawn(target.docker.psqlArgs(DB));
  let stdout = "";
  let stderr = "";
  let settled;
  proc.stdout.on("data", (data) => { stdout += data; });
  proc.stderr.on("data", (data) => { stderr += data; });
  proc.stdin.on("error", () => {});
  const done = new Promise((resolve) => {
    proc.once("error", () => resolve(completion(diagnostic(1, "", ""))));
    proc.once("close", (code) => resolve(completion(diagnostic(code, stdout, stderr))));
  });
  done.then((result) => { settled = result; });
  proc.stdin.write(`${privateSession}\nset application_name = '${name}';\nbegin;\n${query}\n`);
  return {
    done,
    assertWaiting() { assert.ok(!settled, `Session ended before the expected lock (${settled?.state ?? "no SQLSTATE"})`); },
    end(verb) { if (!proc.stdin.writableEnded && !proc.stdin.destroyed) proc.stdin.end(finish(verb)); },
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

async function race(first, second, whileWaiting = () => {}) {
  const holder = open("aif_attempt_holder", first);
  let waiter;
  try {
    await waitForLock(`select exists (select 1 from pg_stat_activity where datname = current_database()
      and application_name = 'aif_attempt_holder' and state = 'idle in transaction');`, holder);
    waiter = open("aif_attempt_waiter", second);
    waiter.end("commit");
    await waitForLock(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
        and a.application_name = 'aif_attempt_holder' and b.application_name = 'aif_attempt_waiter'
        and a.pid = any(pg_blocking_pids(b.pid)));`, holder, waiter);
    whileWaiting();
    holder.end("commit");
    const results = await Promise.all([holder.done, waiter.done]);
    for (const result of results) assert.ok(result.ok, `Race command failed (${result.state ?? "no SQLSTATE"})`);
    return results.map(acknowledged);
  } finally {
    holder.end("rollback");
    waiter?.end("rollback");
    await Promise.all([holder.done, waiter?.done]);
  }
}

function safeView(a) {
  const row = q(recoverSql(a));
  if (row === "") return null;
  try { return JSON.parse(row); } catch { assert.fail("Malformed redacted observation row"); }
}

function afterRestart(scope) {
  // A simulated new process gets only this scope and a fresh connection using RECOVER.
  assert.equal(Object.hasOwn(scope, "proof"), false);
  const row = safeView(scope);
  return { observation: row?.observation ?? "unconfirmed", conflict: row?.conflict ?? null };
}

const pending = { observation: "unconfirmed", conflict: null };

function publicScope({ member, mode, id, app, account, approval, revision }) {
  return { member, mode, id, app, account, approval, revision };
}

test("each new role has one purpose and the prior token roles have no access to attempts", fixture, () => {
  const a = startFixture();
  const paths = [[CLAIM, claim], [OBSERVE, (attempt, role) => observe(attempt, "inbox", role)], [RECOVER, recoverSql]];
  for (const role of ["anon", "authenticated", "service_role", ...roles]) {
    for (const [allowed, fn] of paths) if (role !== allowed) denied(fn(a, role));
    denied(asRole(role, `select * from ${LAB}.attempts;`));
    denied(asRole(role, `select * from ${LAB}.attempt_gates;`));
  }
  for (const role of [CLAIM, OBSERVE, RECOVER]) {
    denied(call(role, `${TOKENS}.read_for_use`, [a.member, a.mode, a.app, a.account, a.approval, a.revision, "access"]));
    denied(call(role, `${TOKENS}.lock_approval`, [a.member, a.mode, a.app, a.account, a.approval, true]));
  }
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = '${LAB}' and p.prosecdef and 'search_path=""' = any(p.proconfig)
      and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0);`), "3");
  assert.equal(acknowledged(transact(claim(a))), true);
  assert.deepEqual(safeView(a), pending);
  assert.equal(q(observe(a, "processing")), "t");
  assert.deepEqual(safeView(a), { observation: "processing", conflict: null });
});

test("two sessions yield a single committed claim and another request ID cannot evade an unresolved attempt", fixture, async () => {
  const a = startFixture();
  const duplicate = { ...a, proof: proof() };
  const handoffs = [];
  const result = await race(claim(a), claim(duplicate), () => assert.equal(count(a), 0));
  for (const [index, acquired] of result.entries()) if (acquired === true) handoffs.push(index);
  assert.deepEqual(result, [true, false]);
  assert.deepEqual(handoffs, [0]);
  assert.equal(acknowledged(transact(claim({ ...a, id: randomUUID(), proof: proof() }))), false);
  assert.equal(q(observe(duplicate, "published")), "f");
  assert.deepEqual(safeView(a), pending);
  assert.equal(count(a), 1);
});

test("claim needs the active account, approval, connection revision and live access grant", fixture, () => {
  const a = startFixture();
  for (const patch of [{ mode: "production" }, { app: 2 }, { account: "fixture-account-other" }, { approval: 2 }, { revision: 0 }, { revision: 2 }]) {
    assert.equal(acknowledged(transact(claim({ ...a, ...patch }))), false);
  }
  assert.equal(q(call(CLAIM, `${LAB}.claim_attempt`, [...attemptArgs(a), "bad"])), "f");
  q(`update ${TOKENS}.connections set access_expires_at_ms = (${NOW_MS}) where user_id = ${lit(a.member)};`);
  assert.equal(acknowledged(transact(claim(a))), false);
  assert.equal(count(a), 0);
});

test("revocation first blocks claim, while a claim first leaves only the original pending attempt", fixture, async () => {
  const blocked = startFixture();
  assert.deepEqual(await race(transition(blocked, false), claim(blocked)), [true, false]);
  assert.equal(count(blocked), 0);
  assert.equal(safeView(blocked), null);

  const acquired = startFixture();
  assert.deepEqual(await race(claim(acquired), transition(acquired, false)), [true, true]);
  assert.deepEqual(afterRestart(publicScope(acquired)), pending);
  assert.equal(acknowledged(transact(claim(acquired))), false);
  assert.equal(q(transition(acquired, true)), "t");
  const replacement = { ...acquired, approval: 2, revision: 2, proof: proof() };
  provision(replacement);
  assert.equal(acknowledged(transact(claim(replacement))), false);
  assert.equal(acknowledged(transact(claim({ ...replacement, id: randomUUID() }))), false);
  assert.equal(safeView(replacement), null);
  assert.deepEqual(safeView(acquired), pending);
  assert.equal(count(acquired), 1);
});

test("real commit acknowledgement loss, rollback and a lost transport result never re-enter claim on recovery", fixture, () => {
  const outcomes = [];
  for (const fault of ["missing-commit-ack", "rollback", "stopped-before-handoff", "lost-after-handoff"]) {
    const a = startFixture();
    const command = fault === "rollback" ? "rollback" : "commit";
    const actual = transact(claim(a), command);
    assert.ok(actual.ok && actual.value === "t" && actual.tag === command.toUpperCase());
    const visible = fault === "missing-commit-ack" ? undefined : actual;
    const initial = acknowledged(visible);
    assert.equal(initial, fault === "missing-commit-ack" || fault === "rollback" ? null : true);

    // The first process's transport is synthetic. No acknowledgement or result is published here.
    const handoffs = [];
    if (initial === true && fault !== "stopped-before-handoff") handoffs.push("handed_off");
    assert.equal(handoffs.length, fault === "lost-after-handoff" ? 1 : 0);
    const ownedRows = fault === "rollback" ? 0 : 1;
    assert.equal(count(a), ownedRows);
    const copy = publicScope(a);
    assert.deepEqual(safeView(copy), ownedRows ? pending : null);
    outcomes.push(afterRestart(copy), afterRestart(copy));
    assert.equal(count(a), ownedRows);
    assert.equal(handoffs.length, fault === "lost-after-handoff" ? 1 : 0);
    denied(claim(a, RECOVER));
  }
  assert.deepEqual(outcomes, Array.from({ length: 8 }, () => pending));
});

test("reverse-arriving observations cannot downgrade progress and concurrent terminal evidence preserves the first", fixture, async () => {
  for (const [first, second] of [["published", "failed"], ["failed", "published"]]) {
    const a = startFixture();
    assert.equal(acknowledged(transact(claim(a))), true);
    const lateProcessing = observe(a, "processing");
    assert.equal(q(observe(a, "inbox")), "t");
    assert.equal(q(lateProcessing), "t");
    assert.deepEqual(safeView(a), { observation: "inbox", conflict: null });
    assert.deepEqual(await race(observe(a, first), observe(a, second)), [true, true]);
    const recorded = { observation: first, conflict: second };
    assert.deepEqual(safeView(a), recorded);
    assert.equal(q(lateProcessing), "t");
    assert.equal(q(observe(a, first)), "t");
    assert.deepEqual(safeView(a), recorded);
  }
});

test("an unresolved terminal conflict blocks a new attempt ID and proof, including after reapproval", fixture, () => {
  const original = startFixture();
  assert.equal(acknowledged(transact(claim(original))), true);
  assert.equal(q(observe(original, "published")), "t");
  assert.equal(q(observe(original, "failed")), "t");
  const conflicted = { observation: "published", conflict: "failed" };
  assert.deepEqual(safeView(original), conflicted);

  const next = { ...original, id: randomUUID(), proof: proof() };
  assert.equal(acknowledged(transact(claim(next))), false, "A new ID and proof must not bypass an unresolved conflict");
  assert.equal(safeView(next), null);
  assert.equal(q(transition(original, false)), "t");
  assert.equal(q(transition(original, true)), "t");
  const reapproved = { ...next, approval: 2, revision: 2, proof: proof() };
  provision(reapproved);
  assert.equal(acknowledged(transact(claim(reapproved))), false);
  assert.equal(acknowledged(transact(claim({ ...reapproved, id: original.id }))), false);
  assert.deepEqual(safeView(original), conflicted);
  assert.equal(count(original), 1);
});

test("when a terminal conflict commits first, a waiting claim is denied without blocking another member", fixture, async () => {
  const original = startFixture();
  const other = startFixture();
  assert.equal(acknowledged(transact(claim(original))), true);
  assert.equal(q(observe(original, "failed")), "t");
  const next = { ...original, id: randomUUID(), proof: proof() };
  const results = await race(observe(original, "published"), claim(next), () => {
    assert.deepEqual(safeView(original), { observation: "failed", conflict: null });
    assert.equal(count(original), 1);
    assert.equal(acknowledged(transact(claim(other))), true);
  });
  assert.deepEqual(results, [true, false]);
  assert.deepEqual(safeView(original), { observation: "failed", conflict: "published" });
  assert.equal(safeView(next), null);
  assert.deepEqual(safeView(other), pending);
  assert.equal(count(original), 1);
});

test("a claim acquired after an uncontested terminal survives late conflict, and completed newer work does not unblock claims", fixture, async () => {
  const original = startFixture();
  assert.equal(acknowledged(transact(claim(original))), true);
  assert.equal(q(observe(original, "published")), "t");
  assert.equal(q(observe({ ...original, proof: proof() }, "failed")), "f");
  const rolledBack = transact(observe(original, "failed"), "rollback");
  assert.ok(rolledBack.ok && rolledBack.value === "t" && rolledBack.tag === "ROLLBACK");
  assert.deepEqual(safeView(original), { observation: "published", conflict: null });
  const next = { ...original, id: randomUUID(), proof: proof() };
  const results = await race(claim(next), observe(original, "failed"), () => {
    assert.equal(safeView(next), null);
    assert.deepEqual(safeView(original), { observation: "published", conflict: null });
  });
  assert.deepEqual(results, [true, true]);
  assert.deepEqual(safeView(next), pending);
  assert.deepEqual(safeView(original), { observation: "published", conflict: "failed" });
  assert.equal(q(observe(next, "published")), "t");
  assert.deepEqual(safeView(next), { observation: "published", conflict: null });
  assert.equal(acknowledged(transact(claim({ ...next, id: randomUUID(), proof: proof() }))), false);
  assert.equal(acknowledged(transact(claim({ ...next, proof: proof() }))), false);
  assert.equal(count(original), 2);
});

test("late evidence applies only to the original row and recovery filters scope and private fields", fixture, () => {
  const a = startFixture();
  const other = { ...startFixture(), id: a.id };
  assert.equal(acknowledged(transact(claim(a))), true);
  assert.equal(acknowledged(transact(claim(other))), true);
  assert.equal(q(transition(a, false)), "t");
  assert.equal(q(transition(a, true)), "t");
  const current = { ...a, approval: 2, revision: 2 };
  provision(current);
  for (const invalid of [{ ...other, proof: a.proof }, { ...a, proof: proof() }, { ...a, id: randomUUID() }, current]) {
    assert.equal(q(observe(invalid, "published")), "f");
  }
  assert.equal(q(observe(a, "synthetic-provider-diagnostic")), "f");
  assert.equal(q(observe(a, "published")), "t");
  assert.equal(q(observe(a, "failed")), "t");
  assert.equal(acknowledged(transact(claim(current))), false);
  assert.equal(safeView(current), null);
  assert.deepEqual(safeView(other), pending);
  assert.equal(count(a), 1);
  const redacted = q(recoverSql(a));
  assert.ok(![a.member, a.id, a.account, a.proof, sha(a.proof), BOX, "synthetic-provider-diagnostic"]
    .some((privatePart) => redacted.includes(privatePart)), "Fixture recovery exposed private fields");
  assert.deepEqual(afterRestart(publicScope(a)), { observation: "published", conflict: "failed" });
});
