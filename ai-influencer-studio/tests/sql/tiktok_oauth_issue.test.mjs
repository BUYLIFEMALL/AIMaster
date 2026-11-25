// Run separately: node --test tests/sql/tiktok_oauth_issue.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const DB = "qa_aif_tiktok_oauth_issue_20261126";
const GENERATIONS = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const ISSUE = "public.aif_tiktok_issue_oauth_state";
const CONSUME = "public.aif_tiktok_consume_oauth_state";
const ISSUE_SIGNATURE = `${ISSUE}(uuid,text,bigint,text,text,text,bigint)`;
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const NOW_MS = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const BLOCKER = "aif_tiktok_issue_blocker";
const WAITER = "aif_tiktok_issue_waiter";
const sha256 = (input) => createHash("sha256").update(input).digest("hex");
const candidateFiles = [
  ["aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"],
  ["aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"],
];
const candidates = candidateFiles.map(([filename, expected]) => {
  const sql = readFileSync(new URL(`./candidates/${filename}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(sha256(sql), expected, `${filename} bytes changed`);
  return sql;
}).join("\n");

const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };
let created = false;
let createdOid = "";
let serial = 0;

function run(sql, db = DB) {
  const result = target.docker.runSync(target.docker.psqlArgs(db), {
    input: `set statement_timeout = '12s';\n${sql}\n`, timeout: 15_000,
  });
  return { ok: result.status === 0, out: (result.stdout ?? "").trim(), err: result.error?.message ?? (result.stderr ?? "").trim() };
}

function q(sql, db = DB) {
  const result = run(sql, db);
  assert.equal(result.ok, true, result.err);
  return result.out;
}

function sqlValue(value) {
  if (value === null) return "null";
  if (typeof value === "number") return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

function newChallenge(member, expiresAt, generation = 1) {
  serial += 1;
  return {
    member, environment: "sandbox", generation,
    stateHash: sha256(`synthetic-issue-state-${serial}`), nonceHash: sha256(`synthetic-issue-nonce-${serial}`),
    callbackUri: CALLBACK, expiresAt,
  };
}

function seed({ enabled = true, validForMs = 60_000 } = {}) {
  const member = `00000001-0000-4000-8000-${String(serial + 1).padStart(12, "0")}`;
  const old = newChallenge(member, Number(q(`select (${NOW_MS}) + (${validForMs});`)));
  q(`insert into auth.users (id) values ('${member}');
    insert into ${GENERATIONS} (user_id, environment, generation, enabled) values ('${member}', 'sandbox', 1, ${enabled});
    insert into ${STATES} (user_id, environment, app_generation, state_hash, browser_nonce_hash, callback_uri, expires_at_ms)
    values ('${member}', 'sandbox', 1, '${old.stateHash}', '${old.nonceHash}', '${CALLBACK}', ${old.expiresAt});`);
  return old;
}

const replacementFor = (old, validForMs = 60_000, generation = old.generation) =>
  newChallenge(old.member, Number(q(`select (${NOW_MS}) + (${validForMs});`)), generation);

function callSql(name, challenge) {
  const { member, environment, generation, stateHash, nonceHash, callbackUri, expiresAt } = challenge;
  const args = [member, environment, generation, stateHash, nonceHash, callbackUri, expiresAt].map(sqlValue);
  return `select ${name}(${args.join(", ")});`;
}

const serviceSql = (name, challenge) => `set role service_role; ${callSql(name, challenge)}`;
const issue = (challenge) => q(serviceSql(ISSUE, challenge));
const consume = (challenge) => q(serviceSql(CONSUME, challenge));
const rotateSql = (member) => `update ${GENERATIONS} set generation = generation + 1 where user_id = '${member}' and environment = 'sandbox';`;
const snapshot = (member) => q(`select coalesce(json_agg(s order by state_hash), '[]'::json) from ${STATES} s where user_id = '${member}';`);
const row = (challenge) => JSON.parse(snapshot(challenge.member)).find((entry) => entry.state_hash === challenge.stateHash);
const isPending = (entry) => entry.consumed_at === null && entry.invalidated_at === null;

function openSession(name, sql) {
  const child = target.docker.spawn(target.docker.psqlArgs(DB));
  let out = "";
  let err = "";
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => { err += chunk; });
  child.stdin.on("error", (error) => { err += error.message; });
  const done = new Promise((resolve) => {
    child.once("error", (error) => resolve({ ok: false, out: out.trim(), err: error.message }));
    child.once("close", (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
  });
  child.stdin.write(`set application_name = '${name}';
    set statement_timeout = '15s'; set idle_in_transaction_session_timeout = '20s';
    begin isolation level read committed;\n${sql}\n`);
  return {
    done,
    end(command) {
      if (!child.stdin.writableEnded && !child.stdin.destroyed) child.stdin.end(`${command};\n`);
    },
  };
}

async function waitForTrue(sql, label, timeout = 8000) {
  const deadline = Date.now() + timeout;
  while (q(sql) !== "t") {
    assert.ok(Date.now() < deadline, `Timed out: ${label}`);
    await wait(40);
  }
}

async function race(blockerSql, waiterSql, { end = "commit", onBlocked } = {}) {
  const blocker = openSession(BLOCKER, blockerSql);
  let waiter;
  try {
    await waitForTrue(`select exists (select 1 from pg_stat_activity
      where datname = current_database() and application_name = '${BLOCKER}' and state = 'idle in transaction');`, "holder took its locks");
    waiter = openSession(WAITER, waiterSql);
    waiter.end("commit");
    await waitForTrue(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
        and a.application_name = '${BLOCKER}' and b.application_name = '${WAITER}'
        and a.pid = any(pg_blocking_pids(b.pid)));`, "waiter is blocked by the fixture holder");
    await onBlocked?.();
    blocker.end(end);
    const initial = await blocker.done;
    const waiting = await waiter.done;
    assert.equal(initial.ok, true, initial.err);
    assert.equal(waiting.ok, true, waiting.err);
    return [initial.out, waiting.out];
  } finally {
    blocker.end("rollback");
    waiter?.end("rollback");
    await Promise.all([blocker.done, waiter?.done]);
  }
}

const dbOidQuery = `select oid from pg_database where datname = '${DB}';`;
before(() => {
  if (!target.available) return;
  assert.equal(q(dbOidQuery, "postgres"), "", `Refusing to use existing DB ${DB}`);
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon', 'authenticated', 'service_role');", "postgres"), "3");
  q(`create database ${DB} template template0;`, "postgres");
  created = true;
  createdOid = q(dbOidQuery, "postgres");
  assert.match(createdOid, /^[0-9]+$/);
  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${candidates}
    commit;`);
});

after(() => {
  if (!created) return;
  assert.match(createdOid, /^[0-9]+$/, `No verified OID for cleanup of ${DB}`);
  assert.equal(q(dbOidQuery, "postgres"), createdOid, "DB identity changed; do not drop");
  assert.equal(q(`select count(*) from pg_stat_activity where datname = '${DB}';`, "postgres"), "0", "Fixture sessions are still open; do not force disconnect");
  q(`drop database ${DB};`, "postgres");
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${createdOid};`, "postgres"), "0");
  console.log(`Fixture cleanup verified: ${DB} absent`);
});

test("issue ACL grants only the service role and client calls produce no effect", fixture, () => {
  const old = seed();
  const next = replacementFor(old);
  const beforeIssue = snapshot(old.member);
  assert.equal(q(`select prosecdef::text || '|' || proconfig[1] || '|' || not exists (
    select 1 from aclexplode(proacl) where grantee = 0
  ) from pg_proc where oid = '${ISSUE_SIGNATURE}'::regprocedure;`), 'true|search_path=""|true');
  for (const role of ["anon", "authenticated"]) {
    const result = run(`set role ${role}; ${callSql(ISSUE, next)}`);
    assert.equal(result.ok, false);
    assert.match(result.err, /permission denied for function/);
  }
  for (const table of [GENERATIONS, STATES]) {
    const direct = run(`set role service_role; select * from ${table};`);
    assert.equal(direct.ok, false);
    assert.match(direct.err, /permission denied for table/);
  }
  assert.equal(snapshot(old.member), beforeIssue);
  assert.equal(issue(next), "t");
});

test("invalid binding, hash or expiry leaves existing rows unchanged", fixture, () => {
  const old = seed();
  const disabled = seed({ enabled: false });
  const next = replacementFor(old);
  const oldBefore = snapshot(old.member);
  const disabledBefore = snapshot(disabled.member);
  const tooFar = replacementFor(old, 610_000);
  const expired = replacementFor(old, 0);
  const absentMember = "00000001-0000-4000-8000-999999999999";
  for (const invalid of [
    { ...next, member: absentMember }, { ...next, member: null }, { ...next, environment: "production" },
    { ...next, generation: 2 }, { ...next, generation: null }, { ...next, callbackUri: `${CALLBACK}/` },
    { ...next, stateHash: next.stateHash.toUpperCase() }, { ...next, stateHash: next.stateHash.slice(1) },
    { ...next, nonceHash: null }, { ...next, nonceHash: "g".repeat(64) }, { ...next, nonceHash: next.stateHash },
    { ...next, expiresAt: null }, tooFar, expired, { ...next, member: disabled.member },
  ]) assert.equal(issue(invalid), "f");
  assert.equal(snapshot(old.member), oldBefore);
  assert.equal(snapshot(disabled.member), disabledBefore);
  assert.equal(snapshot(absentMember), "[]");
});

test("an expired pending state is replaced only by a valid issuance and the exact expiry is preserved", fixture, () => {
  const old = seed({ validForMs: -5000 });
  const next = replacementFor(old, 600_000);
  const beforeIssue = snapshot(old.member);
  assert.equal(issue({ ...next, expiresAt: old.expiresAt }), "f");
  assert.equal(snapshot(old.member), beforeIssue);
  assert.equal(issue(next), "t");
  assert.equal(row(old).consumed_at, null);
  assert.ok(row(old).invalidated_at);
  assert.equal(row(old).expires_at_ms, old.expiresAt);
  assert.equal(row(next).expires_at_ms, next.expiresAt);
  assert.equal(consume(next), "t");
});

test("duplicate state digests, including consumed history and another member, never invalidate a pending row", fixture, () => {
  const old = seed();
  const other = seed();
  const next = replacementFor(old);
  assert.equal(consume(other), "t");
  const beforeIssue = snapshot(old.member);
  const otherBefore = snapshot(other.member);
  assert.equal(issue({ ...next, stateHash: old.stateHash }), "f");
  assert.equal(issue({ ...next, stateHash: other.stateHash }), "f");
  assert.equal(snapshot(old.member), beforeIssue);
  assert.equal(snapshot(other.member), otherBefore);
});

test("an unexpected insert error rolls back the preceding invalidation", fixture, () => {
  const old = seed();
  const next = replacementFor(old);
  const beforeIssue = snapshot(old.member);
  q(`alter table ${STATES} add constraint qa_reject_new_digest check (state_hash <> '${next.stateHash}') not valid;`);
  const failed = run(serviceSql(ISSUE, next));
  assert.equal(failed.ok, false);
  assert.match(failed.err, /qa_reject_new_digest/);
  assert.equal(snapshot(old.member), beforeIssue);
  q(`alter table ${STATES} drop constraint qa_reject_new_digest;`);
  assert.equal(issue(next), "t");
});

test("two issuances for one member serialize and leave only the newest pending", fixture, async () => {
  const old = seed();
  const first = replacementFor(old);
  const second = replacementFor(old);
  const separate = replacementFor(seed());
  assert.deepEqual(await race(serviceSql(ISSUE, first), serviceSql(ISSUE, second), {
    onBlocked: () => assert.equal(issue(separate), "t", "issuance for another member is unaffected"),
  }), ["t", "t"]);
  assert.ok(row(old).invalidated_at);
  assert.ok(row(first).invalidated_at);
  assert.deepEqual(JSON.parse(snapshot(old.member)).filter(isPending).map((entry) => entry.state_hash), [second.stateHash]);
});

test("a concurrent cross-member digest collision preserves the losing member's old state", fixture, async () => {
  const oldA = seed();
  const oldB = seed();
  const first = replacementFor(oldA);
  const second = { ...replacementFor(oldB), stateHash: first.stateHash };
  const beforeB = snapshot(oldB.member);
  assert.deepEqual(await race(serviceSql(ISSUE, first), serviceSql(ISSUE, second)), ["t", "f"]);
  assert.ok(isPending(row(first)));
  assert.equal(snapshot(oldB.member), beforeB);
});

test("issuance first invalidates the old state before its waiting callback can consume it", fixture, async () => {
  const old = seed();
  const next = replacementFor(old);
  assert.deepEqual(await race(serviceSql(ISSUE, next), serviceSql(CONSUME, old)), ["t", "f"]);
  assert.ok(row(old).invalidated_at);
  assert.equal(consume(next), "t");
});

test("consumption first preserves the old receipt and lets issuance add a new pending state", fixture, async () => {
  const old = seed();
  const next = replacementFor(old);
  assert.deepEqual(await race(serviceSql(CONSUME, old), serviceSql(ISSUE, next)), ["t", "t"]);
  assert.ok(row(old).consumed_at);
  assert.equal(row(old).invalidated_at, null);
  assert.ok(isPending(row(next)));
});

test("rotation first rejects issuance for the previous generation without invalidating the old state", fixture, async () => {
  const old = seed();
  const next = replacementFor(old);
  const beforeIssue = snapshot(old.member);
  assert.deepEqual(await race(rotateSql(old.member), serviceSql(ISSUE, next)), ["", "f"]);
  assert.equal(snapshot(old.member), beforeIssue);
  assert.equal(issue({ ...next, generation: 2 }), "t");
});

test("issuance first holds the generation lock and a later rotation makes that issued state stale", fixture, async () => {
  const old = seed();
  const next = replacementFor(old);
  assert.deepEqual(await race(serviceSql(ISSUE, next), rotateSql(old.member)), ["t", ""]);
  assert.ok(isPending(row(next)));
  assert.equal(consume(next), "f");
  assert.equal(consume({ ...next, generation: 2 }), "f");
});

test("rolling back issuance retains the old challenge for its waiting callback", fixture, async () => {
  const old = seed();
  const next = replacementFor(old);
  assert.deepEqual(await race(serviceSql(ISSUE, next), serviceSql(CONSUME, old), { end: "rollback" }), ["t", "t"]);
  assert.ok(row(old).consumed_at);
  assert.equal(row(old).invalidated_at, null);
  assert.equal(row(next), undefined);
});

test("an issue that expires while waiting for a conflicting digest cannot replace the previous state", fixture, async () => {
  const oldA = seed();
  const oldB = seed();
  const first = replacementFor(oldA);
  const second = { ...replacementFor(oldB, 6000), stateHash: first.stateHash };
  const beforeA = snapshot(oldA.member);
  const beforeB = snapshot(oldB.member);
  assert.deepEqual(await race(serviceSql(ISSUE, first), serviceSql(ISSUE, second), {
    end: "rollback",
    onBlocked: async () => {
      assert.equal(q(`select (${NOW_MS}) < ${second.expiresAt};`), "t", "waiter entered before expiry");
      await waitForTrue(`select (${NOW_MS}) >= ${second.expiresAt};`, "waiter expires while the digest is held");
    },
  }), ["t", "f"]);
  assert.equal(snapshot(oldA.member), beforeA);
  assert.equal(snapshot(oldB.member), beforeB);
});
