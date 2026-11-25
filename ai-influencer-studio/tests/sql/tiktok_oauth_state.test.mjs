// Run separately: node --test tests/sql/tiktok_oauth_state.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const DB = "qa_aif_tiktok_oauth_state_20261126";
const GENERATIONS = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const CONSUME = "public.aif_tiktok_consume_oauth_state";
const SIGNATURE = `${CONSUME}(uuid,text,bigint,text,text,text,bigint)`;
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const DB_NOW_MS = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const BLOCKER = "aif_tiktok_state_blocker";
const WAITER = "aif_tiktok_state_waiter";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const candidate = readFileSync(new URL("./candidates/aif_tiktok_oauth_state_candidate.sql", import.meta.url), "utf8").replace(/\r\n/g, "\n");
assert.equal(sha256(candidate), "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7", "candidate bytes changed");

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

function newChallenge({ generation = 1, enabled = true, validForMs = 60_000 } = {}) {
  serial += 1;
  const member = `00000000-0000-4000-8000-${String(serial).padStart(12, "0")}`;
  const stateHash = sha256(`synthetic-state-${serial}`);
  const nonceHash = sha256(`synthetic-nonce-${serial}`);
  const expiry = Number(q(`
    insert into auth.users (id) values ('${member}');
    insert into ${GENERATIONS} (user_id, environment, generation, enabled) values ('${member}', 'sandbox', ${generation}, ${enabled});
    insert into ${STATES} (user_id, environment, app_generation, state_hash, browser_nonce_hash, callback_uri, expires_at_ms)
    values ('${member}', 'sandbox', ${generation}, '${stateHash}', '${nonceHash}', '${CALLBACK}', (${DB_NOW_MS}) + (${validForMs}))
    returning expires_at_ms;
  `));
  return { member, environment: "sandbox", generation, stateHash, nonceHash, callbackUri: CALLBACK, expiry };
}

function consumeSql(challenge, override = {}) {
  const { member, environment, generation, stateHash, nonceHash, callbackUri, expiry } = { ...challenge, ...override };
  const args = [member, environment, generation, stateHash, nonceHash, callbackUri, expiry].map(sqlValue);
  return `select ${CONSUME}(${args.join(", ")});`;
}

const consume = (challenge, override) => q(`set role service_role; ${consumeSql(challenge, override)}`);
const stateWhere = ({ member, stateHash }) => `user_id = '${member}' and environment = 'sandbox' and state_hash = '${stateHash}'`;
const state = (challenge) => q(`select (consumed_at is not null)::text || '|' || (invalidated_at is not null)::text from ${STATES} where ${stateWhere(challenge)};`);
const rotate = ({ member }) => `update ${GENERATIONS} set generation = generation + 1 where user_id = '${member}' and environment = 'sandbox';`;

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

async function withBlockedWaiter(blockerSql, waiterSql, { end = "commit", onBlocked } = {}) {
  const blocker = openSession(BLOCKER, blockerSql);
  let waiter;
  try {
    await waitForTrue(`select exists(select 1 from pg_stat_activity
      where datname = current_database() and application_name = '${BLOCKER}' and state = 'idle in transaction');`, "blocker took its locks");
    waiter = openSession(WAITER, waiterSql);
    waiter.end("commit");
    await waitForTrue(`select exists(select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
        and a.application_name = '${BLOCKER}' and b.application_name = '${WAITER}'
        and a.pid = any(pg_blocking_pids(b.pid)));`, "independent waiter is blocked by the test transaction");
    await onBlocked?.(waiter);
    blocker.end(end);
    const first = await blocker.done;
    assert.equal(first.ok, true, first.err);
    return [first, await waiter.done];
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
    ${candidate}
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

test("only service_role can execute the consumer and neither client nor service roles can access its tables", fixture, () => {
  for (const table of [GENERATIONS, STATES]) {
    assert.equal(q(`select relrowsecurity::text || '|' || not exists (
      select 1 from aclexplode(relacl) where grantee <> relowner
    ) from pg_class where oid = '${table}'::regclass;`), "true|true");
    for (const role of ["anon", "authenticated", "service_role"]) {
      const result = run(`set role ${role}; select * from ${table};`);
      assert.equal(result.ok, false);
      assert.match(result.err, /permission denied for table/);
    }
  }
  assert.equal(q(`select prosecdef::text || '|' || proconfig[1] || '|' || not exists (
      select 1 from aclexplode(proacl) where grantee = 0
    ) from pg_proc where oid = '${SIGNATURE}'::regprocedure;`), 'true|search_path=""|true');

  const challenge = newChallenge();
  for (const role of ["anon", "authenticated"]) {
    const result = run(`set role ${role}; ${consumeSql(challenge)}`);
    assert.equal(result.ok, false);
    assert.match(result.err, /permission denied for function/);
  }
  assert.equal(state(challenge), "false|false");
  assert.equal(consume(challenge), "t");
  assert.equal(state(challenge), "true|false");
  assert.equal(consume(challenge), "f");
});

test("member, environment, generation, hashes, exact callback and exact expiry must all match", fixture, () => {
  const challenge = newChallenge();
  const other = newChallenge();
  for (const override of [
    { member: other.member }, { member: null }, { environment: "production" }, { environment: null },
    { generation: 2 }, { generation: null }, { stateHash: other.stateHash }, { nonceHash: other.nonceHash },
    { callbackUri: `${CALLBACK}/` }, { callbackUri: "https://example.test/api/tiktok/callback" },
    { expiry: challenge.expiry - 1 }, { expiry: challenge.expiry + 1 }, { expiry: null },
  ]) assert.equal(consume(challenge, override), "f", JSON.stringify(override));
  assert.equal(state(challenge), "false|false");
  assert.equal(state(other), "false|false");
  assert.equal(consume(challenge), "t");
});

test("DB expiry and disabled apps leave state unchanged", fixture, () => {
  const expired = newChallenge({ validForMs: 0 });
  const disabled = newChallenge({ enabled: false });
  for (const challenge of [expired, disabled]) {
    assert.equal(consume(challenge), "f");
    assert.equal(state(challenge), "false|false");
  }
});

test("one pending state per member and environment, and invalidation blocks consumption", fixture, () => {
  const challenge = newChallenge();
  const replacementHash = sha256("synthetic-replacement");
  const replacement = `insert into ${STATES} (user_id, environment, app_generation, state_hash, browser_nonce_hash, callback_uri, expires_at_ms)
    values ('${challenge.member}', 'sandbox', ${challenge.generation}, '${replacementHash}', '${challenge.nonceHash}', '${CALLBACK}', ${challenge.expiry});`;
  const duplicate = run(replacement);
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.err, /aif_tiktok_oauth_states_pending_uidx/);
  q(`begin;
    select 1 from ${GENERATIONS} where user_id = '${challenge.member}' and environment = 'sandbox' for update;
    update ${STATES} set invalidated_at = clock_timestamp() where ${stateWhere(challenge)};
    ${replacement}
    commit;`);
  assert.equal(consume(challenge), "f");
  assert.equal(state(challenge), "false|true");
  assert.equal(consume(challenge, { stateHash: replacementHash }), "t");
});

test("two concurrent valid callbacks for the same challenge have one committed winner", fixture, async () => {
  const challenge = newChallenge();
  const unrelated = newChallenge();
  const sql = `set role service_role; ${consumeSql(challenge)}`;
  const [first, second] = await withBlockedWaiter(sql, sql, {
    onBlocked: () => assert.equal(consume(unrelated), "t", "a different member is not blocked"),
  });
  assert.equal(first.out, "t");
  assert.equal(second.ok, true, second.err);
  assert.equal(second.out, "f");
  assert.equal(state(challenge), "true|false");
});

test("rotate first prevents a previously valid callback from using the old generation", fixture, async () => {
  const challenge = newChallenge();
  const [, second] = await withBlockedWaiter(rotate(challenge), `set role service_role; ${consumeSql(challenge)}`);
  assert.equal(second.ok, true, second.err);
  assert.equal(second.out, "f");
  assert.equal(state(challenge), "false|false");
  assert.equal(consume(challenge, { generation: 2 }), "f", "the old challenge is bound to its generation");
});

test("a committed consumer holds the generation lock until rotation can proceed", fixture, async () => {
  const challenge = newChallenge();
  const [first, rotation] = await withBlockedWaiter(`set role service_role; ${consumeSql(challenge)}`, rotate(challenge));
  assert.equal(first.out, "t");
  assert.equal(rotation.ok, true, rotation.err);
  assert.equal(q(`select generation from ${GENERATIONS} where user_id = '${challenge.member}';`), "2");
  assert.equal(state(challenge), "true|false");
});

test("rolling back a generation change leaves the previously valid callback eligible", fixture, async () => {
  const challenge = newChallenge();
  const [, second] = await withBlockedWaiter(rotate(challenge), `set role service_role; ${consumeSql(challenge)}`, { end: "rollback" });
  assert.equal(second.ok, true, second.err);
  assert.equal(second.out, "t");
  assert.equal(q(`select generation from ${GENERATIONS} where user_id = '${challenge.member}';`), "1");
  assert.equal(state(challenge), "true|false");
});

test("consume checks the DB wall clock after waiting for a row lock", fixture, async () => {
  const challenge = newChallenge({ validForMs: 6000 });
  const [, second] = await withBlockedWaiter(
    `select 1 from ${GENERATIONS} where user_id = '${challenge.member}' and environment = 'sandbox' for update;`,
    `set role service_role; ${consumeSql(challenge)}`,
    { onBlocked: async () => {
      assert.equal(q(`select (${DB_NOW_MS}) < ${challenge.expiry};`), "t", "waiter must have begun before expiry");
      await waitForTrue(`select (${DB_NOW_MS}) >= ${challenge.expiry};`, "DB clock reaches expiry");
    } },
  );
  assert.equal(second.ok, true, second.err);
  assert.equal(second.out, "f");
  assert.equal(state(challenge), "false|false");
});

test("rolling back an initial consume lets the waiting transaction become the committed winner", fixture, async () => {
  const challenge = newChallenge();
  const sql = `set role service_role; ${consumeSql(challenge)}`;
  const [first, second] = await withBlockedWaiter(sql, sql, {
    end: "rollback",
    onBlocked: () => assert.equal(state(challenge), "false|false", "the uncommitted result is invisible"),
  });
  assert.equal(first.out, "t", "true was returned before the first transaction rolled back");
  assert.equal(second.ok, true, second.err);
  assert.equal(second.out, "t");
  assert.equal(state(challenge), "true|false");
  assert.equal(consume(challenge), "f");
});

test("canceling the blocked fixture callback leaves its challenge available", fixture, async () => {
  const challenge = newChallenge();
  const [, second] = await withBlockedWaiter(
    `select 1 from ${GENERATIONS} where user_id = '${challenge.member}' and environment = 'sandbox' for update;`,
    `set role service_role; ${consumeSql(challenge)}`,
    { onBlocked: async (waiter) => {
      assert.equal(q(`select pg_cancel_backend(b.pid) from pg_stat_activity a, pg_stat_activity b
        where a.datname = current_database() and b.datname = current_database()
          and a.application_name = '${BLOCKER}' and b.application_name = '${WAITER}'
          and a.pid = any(pg_blocking_pids(b.pid));`), "t");
      await waiter.done;
    } },
  );
  assert.equal(second.ok, false);
  assert.match(second.err, /canceling statement due to user request/);
  assert.equal(state(challenge), "false|false");
  assert.equal(consume(challenge), "t");
});
