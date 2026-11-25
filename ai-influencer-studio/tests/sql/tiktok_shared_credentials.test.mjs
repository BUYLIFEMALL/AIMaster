// Run separately: node --test tests/sql/tiktok_shared_credentials.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const DB = "qa_aif_tiktok_shared_creds_20261126";
const OWNER = "aif_tt_cred_lab_owner";
const CONNECTOR = "aif_tt_cred_lab_connector";
const AUTH_DELETE = "aif_tt_cred_lab_auth_delete";
const ROLES = [OWNER, CONNECTOR, AUTH_DELETE];
const KEYS = "public.user_api_keys";
const GENERATIONS = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const CREDENTIALS = "aif_tiktok_credentials";
const KEY = "tiktok_sandbox_client_key";
const SECRET = "tiktok_sandbox_client_secret";
const REJECT_SECOND = "box:v1:reject-second";
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const nowMs = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const sqlFile = (name) => readFileSync(new URL(`./candidates/${name}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fixedCandidates = [
  ["aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"],
  ["aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"],
  ["aif_tiktok_oauth_state_lookup_candidate.sql", "b101ccff04b3ffaf2a0e05af31827be3b5adc4b6b298ced84cd6d97f01a0eb5f"],
].map(([name, expected]) => {
  const sql = sqlFile(name);
  assert.equal(sha256(sql), expected, `${name} bytes changed`);
  return sql;
}).join("\n");

const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };
let createdDb = false;
let dbOid = "";
const roleOids = new Map();
let nextMember = 0;
let nextChallenge = 0;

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

function literal(value) {
  if (value === null) return "null";
  if (typeof value === "number") return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

function asRole(role, sql, member) {
  const claim = member ? `set request.jwt.claim.sub = ${literal(member)};` : "";
  return `set session authorization ${role}; ${claim} ${sql}`;
}

function denied(sql, errorPattern) {
  const result = run(sql);
  assert.equal(result.ok, false, `Expected SQL rejection: ${result.out}`);
  assert.match(result.err, errorPattern);
}

function addMember() {
  nextMember += 1;
  const member = `00000003-0000-4000-8000-${String(nextMember).padStart(12, "0")}`;
  q(`insert into auth.users (id) values (${literal(member)});`);
  return member;
}

// Opaque stand-ins only. No encryption material or third-party values.
const pair = (version) => [`box:v1:key-${version}`, `box:v1:secret-${version}`, sha256(`fixture-fingerprint-${version}`)];
const disabled = [null, null, null];

function changeSql(member, expected, boxes = pair("one"), environment = "sandbox") {
  const args = [member, environment, expected, ...boxes].map(literal).join(", ");
  return asRole(CONNECTOR, `select ${CREDENTIALS}.set_app_pair(${args});`);
}

const change = (...params) => q(changeSql(...params));
const removeMember = (member) => asRole(AUTH_DELETE, `delete from auth.users where id = ${literal(member)} returning id;`);

function pairSql(member, generation, environment = "sandbox") {
  return `select * from ${CREDENTIALS}.get_app_pair(${[member, environment, generation].map(literal).join(", ")});`;
}

function issue(member, generation) {
  nextChallenge += 1;
  const digest = sha256(`fixture-shared-state-${nextChallenge}`);
  const nonce = sha256(`fixture-shared-nonce-${nextChallenge}`);
  const base = [member, "sandbox", generation, digest, nonce, CALLBACK].map(literal).join(", ");
  const expiry = q(`select ${nowMs} + 60000;`);
  const args = `${base}, ${expiry}`;
  assert.equal(q(asRole("service_role", `select public.aif_tiktok_issue_oauth_state(${args});`)), "t");
  return {
    args,
    digest,
    lookup: () => q(asRole("service_role", `select count(*) from public.aif_tiktok_get_pending_oauth_state(${literal(member)}, 'sandbox', ${literal(digest)});`)),
    consume: () => q(asRole("service_role", `select public.aif_tiktok_consume_oauth_state(${args});`)),
  };
}

function snapshot(member) {
  const id = literal(member);
  return JSON.parse(q(`select json_build_object(
    'member', exists (select 1 from auth.users where id = ${id}),
    'app', (select row_to_json(g) from ${GENERATIONS} g where user_id = ${id}),
    'keys', array(select provider || '=' || api_key from ${KEYS} where user_id = ${id} order by provider),
    'states', coalesce((select json_agg(s order by state_hash) from ${STATES} s where user_id = ${id}), '[]'::json)
  );`));
}

const dbOidSql = `select oid from pg_database where datname = '${DB}';`;
const roleNames = ROLES.map(literal).join(", ");
const roleOidSql = `select rolname, oid from pg_roles where rolname in (${roleNames}) order by rolname;`;

before(() => {
  if (!target.available) return;
  assert.equal(q(dbOidSql, "postgres"), "", `Refusing an existing database named ${DB}`);
  assert.equal(q(roleOidSql, "postgres"), "", "Refusing existing fixture role names");
  assert.equal(q(`select count(*) from pg_roles where not rolsuper and not rolcanlogin and (
    (rolname in ('anon', 'authenticated') and not rolbypassrls) or (rolname = 'service_role' and rolbypassrls)
  );`, "postgres"), "3", "The local browser and bypass role shapes are required");
  q(`create database ${DB} template template0;`, "postgres");
  createdDb = true;
  dbOid = q(dbOidSql, "postgres");
  assert.match(dbOid, /^[0-9]+$/);

  // Roles are cluster objects. Create fresh NOLOGIN names for this one DB,
  // record their OIDs, and remove them after dropping the DB.
  const newRoles = q(`begin;
    ${ROLES.map((role) => `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`).join("\n")}
    ${roleOidSql}
    commit;`);
  for (const row of newRoles.split(/\r?\n/)) {
    const [role, oid] = row.split("|");
    assert.ok(ROLES.includes(role));
    assert.match(oid, /^[0-9]+$/);
    roleOids.set(role, oid);
  }
  assert.equal(roleOids.size, ROLES.length);

  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable set search_path = '' as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated, ${AUTH_DELETE};
    grant select (id), delete on auth.users to ${AUTH_DELETE};
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create table ${KEYS} (
      user_id uuid not null references auth.users (id) on delete cascade,
      provider text collate "C" not null,
      api_key text not null,
      constraint user_api_keys_provider_check check (provider in ('openai', 'anthropic')),
      constraint fixture_second_row_rejection check (api_key <> '${REJECT_SECOND}'),
      primary key (user_id, provider)
    );
    alter table ${KEYS} enable row level security;
    create policy fixture_own_keys on ${KEYS} for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid());
    create function public.fixture_generic_key_write(p_user_id uuid, p_provider text)
    returns void language sql security definer set search_path = '' as $$
      insert into ${KEYS} (user_id, provider, api_key) values (p_user_id, p_provider, 'synthetic-generic');
    $$;
    revoke all on function public.fixture_generic_key_write(uuid,text) from public, anon, authenticated;
    grant execute on function public.fixture_generic_key_write(uuid,text) to service_role;
    ${fixedCandidates}
    ${sqlFile("aif_tiktok_shared_credentials_candidate.sql")}
    commit;`);
});

after(() => {
  if (!createdDb) return;
  assert.match(dbOid, /^[0-9]+$/);
  assert.equal(q(dbOidSql, "postgres"), dbOid, "Do not drop a different database");
  const roleRows = [...roleOids].map(([role, oid]) => `${role}|${oid}`).sort().join("\n");
  assert.equal(q(roleOidSql, "postgres").replace(/\r\n/g, "\n"), roleRows, "Do not drop a different role");
  assert.equal(q(`select count(*) from pg_stat_activity where datname = '${DB}';`, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (roleOids.size > 0) q(`drop role ${[...roleOids.keys()].join(", ")};`, "postgres");
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${dbOid};`, "postgres"), "0");
  const removedOids = [...roleOids.values()].join(", ");
  const oidCondition = removedOids ? `or oid in (${removedOids})` : "";
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roleNames}) ${oidCondition};`, "postgres"), "0");
  console.log("Fixture cleanup verified: database and role names/OIDs absent, no fixture connections");
});

test("an authenticated member keeps own legacy read, insert, upsert and delete", fixture, () => {
  const member = addMember();
  const other = addMember();
  const own = (sql) => q(asRole("authenticated", sql, member));
  q(`insert into ${KEYS} values (${literal(other)}, 'openai', 'legacy-other');`);
  own(`insert into ${KEYS} values (${literal(member)}, 'openai', 'legacy-one');`);
  own(`insert into ${KEYS} values (${literal(member)}, 'openai', 'legacy-two')
    on conflict (user_id, provider) do update set api_key = excluded.api_key;`);
  assert.equal(own(`select api_key from ${KEYS};`), "legacy-two");
  denied(asRole("authenticated", `insert into ${KEYS} values (${literal(other)}, 'anthropic', 'legacy-denied');`, member), /row-level security/);
  assert.equal(own(`delete from ${KEYS} returning provider;`), "openai");
  assert.deepEqual(snapshot(other).keys, ["openai=legacy-other"]);
});

test("browser roles cannot see or mutate the two reserved providers", fixture, () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  q(`insert into ${KEYS} values (${literal(member)}, 'openai', 'legacy');`);
  const beforeWrite = snapshot(member);
  for (const role of ["anon", "authenticated"]) {
    const own = (sql) => asRole(role, sql, member);
    assert.equal(q(own(`select count(*) from ${KEYS} where provider in ('${KEY}', '${SECRET}');`)), "0");
    assert.equal(q(own(`update ${KEYS} set provider = 'anthropic' where provider = '${SECRET}' returning provider;`)), "");
    assert.equal(q(own(`delete from ${KEYS} where provider = '${KEY}' returning provider;`)), "");
    for (const suffix of ["", "on conflict (user_id, provider) do update set api_key = excluded.api_key"]) {
      denied(own(`insert into ${KEYS} values (${literal(member)}, '${SECRET}', 'box:v1:tampered') ${suffix};`),
        /reserved TikTok credential row|row-level security/);
    }
  }
  denied(`begin; alter table ${KEYS} disable trigger aif_tiktok_protect_pair;
    ${asRole("authenticated", `update ${KEYS} set provider = '${KEY}' where provider = 'openai';`, member)}`, /row-level security/);
  assert.deepEqual(snapshot(member), beforeWrite);
});

test("service role can observe only fixture boxes, while generic writes and provider conversions fail", fixture, () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const id = literal(member);
  const service = (sql) => asRole("service_role", sql);
  q(service(`select public.fixture_generic_key_write(${id}, 'openai');`));
  assert.equal(q(service(`select api_key from ${KEYS} where user_id = ${id} and provider in ('${KEY}', '${SECRET}') order by provider;`)), pair("one").slice(0, 2).join("\n"));
  const beforeWrite = snapshot(member);
  for (const sql of [
    `insert into ${KEYS} values (${id}, '${KEY}', 'box:v1:tampered')`,
    `insert into ${KEYS} values (${id}, '${SECRET}', 'box:v1:tampered') on conflict (user_id, provider) do update set api_key = excluded.api_key`,
    `update ${KEYS} set api_key = 'box:v1:tampered' where user_id = ${id} and provider = '${KEY}'`,
    `update ${KEYS} set provider = '${SECRET}' where user_id = ${id} and provider = 'openai'`,
    `update ${KEYS} set provider = 'anthropic' where user_id = ${id} and provider = '${SECRET}'`,
    `delete from ${KEYS} where user_id = ${id} and provider = '${SECRET}'`,
    `select public.fixture_generic_key_write(${id}, '${KEY}')`,
  ]) denied(service(`${sql};`), /reserved TikTok credential row/);
  denied(service(`truncate ${KEYS};`), /permission denied for table/);
  denied(service(`alter table ${KEYS} disable trigger aif_tiktok_protect_pair;`), /must be owner/);
  denied(service("set session_replication_role = replica;"), /permission denied/);
  assert.deepEqual(snapshot(member), beforeWrite);
  assert.equal(q(service(`delete from ${KEYS} where user_id = ${id} and provider = 'openai' returning provider;`)), "openai");
});

test("only the narrow connector can call the three app functions and it has no direct table access", fixture, () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const generationSql = `select * from ${CREDENTIALS}.get_app_generation(${literal(member)}, 'sandbox');`;
  assert.equal(q(asRole(CONNECTOR, generationSql)), "1|t");
  assert.equal(q(asRole(CONNECTOR, pairSql(member, 1))), pair("one").slice(0, 2).join("|"));
  assert.equal(q(asRole(CONNECTOR, pairSql(member, 2))), "");
  assert.equal(q(asRole(CONNECTOR, pairSql(member, 1, "production"))), "");
  const connectorSql = `select ${CREDENTIALS}.set_app_pair(${literal(member)}, 'sandbox', 1, null, null, null);`;
  for (const role of ["anon", "authenticated", "service_role", AUTH_DELETE]) {
    for (const sql of [generationSql, pairSql(member, 1), connectorSql]) {
      denied(asRole(role, sql), /permission denied for (schema|function)/);
    }
    denied(asRole(role, `set role ${OWNER};`), /permission denied to set role/);
    denied(asRole(role, `set role ${CONNECTOR};`), /permission denied to set role/);
  }
  for (const table of [KEYS, GENERATIONS, STATES, "auth.users"]) {
    denied(asRole(CONNECTOR, `select * from ${table};`), /permission denied for (schema|table)/);
  }
  denied(asRole(CONNECTOR, `insert into ${KEYS} values (${literal(member)}, '${KEY}', 'box:v1:tampered');`),
    /permission denied for table/);
  denied(asRole(CONNECTOR, `update ${GENERATIONS} set generation = 2;`), /permission denied for table/);
  denied(asRole(CONNECTOR, `select ${CREDENTIALS}.lock_member(${literal(member)});`), /permission denied for function/);
  denied(asRole(CONNECTOR, `set role ${OWNER};`), /permission denied to set role/);
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = '${CREDENTIALS}' and 'search_path=""' = any(p.proconfig)
      and not exists (select 1 from aclexplode(p.proacl) where grantee = 0);`), "6");
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roleNames}) and not (
    rolcanlogin or rolinherit or rolsuper or rolcreatedb or rolcreaterole or rolreplication or rolbypassrls
  );`), "3");
});

test("identical pairs leave the boxes, generation and the pending challenge unchanged", fixture, () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const pending = issue(member, 1);
  const beforeWrite = snapshot(member);
  const differentBoxesSameFingerprint = [...pair("fresh-nonce").slice(0, 2), pair("one")[2]];
  assert.equal(change(member, 1, differentBoxesSameFingerprint), "t");
  assert.equal(change(member, 0), "f");
  assert.equal(change(member, 1, pair("one"), "production"), "f");
  assert.equal(change(member, 1, ["box:v1:one", null, pair("one")[2]]), "f");
  assert.deepEqual(snapshot(member), beforeWrite);
  assert.equal(pending.lookup(), "1");
  assert.equal(pending.consume(), "t");
});

test("failure on the second row rolls back both first registration and later rotation", fixture, () => {
  const member = addMember();
  const bad = [pair("two")[0], REJECT_SECOND, pair("two")[2]];
  const beforeFirst = snapshot(member);
  denied(changeSql(member, 0, bad), /fixture_second_row_rejection/);
  assert.deepEqual(snapshot(member), beforeFirst);
  assert.equal(change(member, 0), "t");
  const pending = issue(member, 1);
  const beforeRotation = snapshot(member);
  denied(changeSql(member, 1, bad), /fixture_second_row_rejection/);
  assert.deepEqual(snapshot(member), beforeRotation);
  assert.equal(pending.lookup(), "1");
});

test("rotation and disable advance the generation, invalidate pending states and retain consumed history", fixture, () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const consumed = issue(member, 1);
  assert.equal(consumed.consume(), "t");
  const original = issue(member, 1);
  assert.equal(change(member, 1, pair("two")), "t");
  let saved = snapshot(member);
  assert.equal(saved.app.generation, 2);
  assert.equal(saved.app.pair_fingerprint, pair("two")[2]);
  assert.deepEqual(saved.keys, [`${KEY}=${pair("two")[0]}`, `${SECRET}=${pair("two")[1]}`]);
  assert.ok(saved.states.find((state) => state.state_hash === original.digest).invalidated_at);
  assert.equal(saved.states.find((state) => state.state_hash === consumed.digest).invalidated_at, null);
  assert.equal(original.lookup(), "0");
  assert.equal(original.consume(), "f");

  const pending = issue(member, 2);
  assert.equal(change(member, 2, disabled), "t");
  saved = snapshot(member);
  assert.deepEqual([saved.app.enabled, saved.app.generation, saved.app.pair_fingerprint], [false, 3, null]);
  assert.deepEqual(saved.keys, []);
  assert.ok(saved.states.find((state) => state.state_hash === pending.digest).invalidated_at);
  assert.equal(pending.lookup(), "0");
  assert.equal(pending.consume(), "f");
  assert.equal(change(member, 3, disabled), "t");
  assert.deepEqual(snapshot(member), saved);
  assert.equal(change(member, 3), "t");
  assert.equal(snapshot(member).app.generation, 4);
});

test("bare FK delete is rejected, while the parent hook deletes just its own pair and existing children", fixture, () => {
  const member = addMember();
  const other = addMember();
  assert.equal(change(member, 0), "t");
  assert.equal(change(other, 0), "t");
  q(`insert into ${KEYS} values (${literal(member)}, 'openai', 'legacy');`);
  issue(member, 1);
  issue(other, 1);
  const beforeDelete = snapshot(member);
  const beforeOther = snapshot(other);
  denied(`begin; alter table auth.users disable trigger aif_tiktok_delete_member_pair; ${removeMember(member)}`,
    /reserved TikTok credential row/);
  assert.deepEqual(snapshot(member), beforeDelete);
  assert.equal(q(removeMember(member)), member);
  assert.deepEqual(snapshot(member), { member: false, app: null, keys: [], states: [] });
  assert.deepEqual(snapshot(other), beforeOther);
  assert.equal(change(member, 0), "f");
});

function openTransaction(name, sql) {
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
  let finished;
  done.then((result) => { finished = result; });
  child.stdin.write(`set application_name = '${name}';
    set statement_timeout = '15s'; set idle_in_transaction_session_timeout = '20s';
    begin;\n${sql}\n`);
  return {
    done,
    checkRunning() {
      assert.equal(finished, undefined, finished?.err || `${name} ended before the expected lock`);
    },
    end(command) {
      if (!child.stdin.writableEnded && !child.stdin.destroyed) child.stdin.end(`${command};\n`);
    },
  };
}

async function waitFor(sql, ...sessions) {
  const deadline = Date.now() + 8000;
  while (q(sql) !== "t") {
    for (const session of sessions) session.checkRunning();
    assert.ok(Date.now() < deadline, "Expected fixture transactions to take and wait on row locks");
    await wait(40);
  }
}

async function race(holderSql, waiterSql, observeBlocked) {
  const holder = openTransaction("aif_tt_cred_holder", holderSql);
  let caller;
  try {
    await waitFor(`select exists (select 1 from pg_stat_activity
      where datname = current_database() and application_name = 'aif_tt_cred_holder' and state = 'idle in transaction');`, holder);
    caller = openTransaction("aif_tt_cred_waiter", waiterSql);
    caller.end("commit");
    await waitFor(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
      and a.application_name = 'aif_tt_cred_holder' and b.application_name = 'aif_tt_cred_waiter'
      and a.pid = any(pg_blocking_pids(b.pid)));`, holder, caller);
    observeBlocked?.();
    holder.end("commit");
    const results = await Promise.all([holder.done, caller.done]);
    for (const result of results) assert.equal(result.ok, true, result.err);
    return results.map(({ out }) => out);
  } finally {
    holder.end("rollback");
    caller?.end("rollback");
    await Promise.all([holder.done, caller?.done]);
  }
}

test("concurrent first registrations have one winner and a complete pair", fixture, async () => {
  const member = addMember();
  assert.deepEqual(await race(changeSql(member, 0), changeSql(member, 0, pair("two"))), ["t", "f"]);
  const saved = snapshot(member);
  assert.equal(saved.app.generation, 1);
  assert.deepEqual(saved.keys, [`${KEY}=${pair("one")[0]}`, `${SECRET}=${pair("one")[1]}`]);
});

test("a concurrent callback sees the old snapshot until rotation commits and then cannot consume it", fixture, async () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const pending = issue(member, 1);
  const beforeRotation = snapshot(member);
  const consumeSql = asRole("service_role", `select public.aif_tiktok_consume_oauth_state(${pending.args});`);
  assert.deepEqual(await race(changeSql(member, 1, pair("two")), consumeSql, () => {
    assert.deepEqual(snapshot(member), beforeRotation);
    assert.equal(pending.lookup(), "1");
  }), ["t", "f"]);
  assert.equal(snapshot(member).app.generation, 2);
  assert.equal(pending.lookup(), "0");
});

test("deletion first prevents a concurrent registration from leaving orphan rows", fixture, async () => {
  const member = addMember();
  assert.deepEqual(await race(removeMember(member), changeSql(member, 0)), [member, "f"]);
  assert.deepEqual(snapshot(member), { member: false, app: null, keys: [], states: [] });
});

test("registration first lets concurrent deletion clean up the committed pair", fixture, async () => {
  const member = addMember();
  assert.deepEqual(await race(changeSql(member, 0), removeMember(member)), ["t", member]);
  assert.deepEqual(snapshot(member), { member: false, app: null, keys: [], states: [] });
});
