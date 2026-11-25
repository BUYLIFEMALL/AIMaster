// Run separately: node --test tests/sql/tiktok_oauth_state_lookup.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test, { after, before } from "node:test";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const DB = "qa_aif_tiktok_state_lookup_20261126";
const GENERATIONS = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const ISSUE = "public.aif_tiktok_issue_oauth_state";
const CONSUME = "public.aif_tiktok_consume_oauth_state";
const LOOKUP = "public.aif_tiktok_get_pending_oauth_state";
const LOOKUP_SIGNATURE = `${LOOKUP}(uuid,text,text)`;
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const NOW_MS = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const sha256 = (input) => createHash("sha256").update(input).digest("hex");
const candidateFiles = [
  ["aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"],
  ["aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"],
  ["aif_tiktok_oauth_state_lookup_candidate.sql", "b101ccff04b3ffaf2a0e05af31827be3b5adc4b6b298ced84cd6d97f01a0eb5f"],
];
const candidates = candidateFiles.map(([name, expected]) => {
  const sql = readFileSync(new URL(`./candidates/${name}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.equal(sha256(sql), expected, `${name} bytes changed`);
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

function issueState(member, generation = 1, validForMs = 60_000) {
  serial += 1;
  const challenge = {
    member, environment: "sandbox", generation, callbackUri: CALLBACK,
    stateHash: sha256(`synthetic-lookup-state-${serial}`), nonceHash: sha256(`synthetic-lookup-nonce-${serial}`),
    expiresAt: Number(q(`select (${NOW_MS}) + (${validForMs});`)),
  };
  assert.equal(q(`set role service_role; select ${ISSUE}(${stateArgs(challenge)});`), "t");
  return challenge;
}

function seed({ generation = 1, validForMs = 60_000 } = {}) {
  const member = `00000002-0000-4000-8000-${String(serial + 1).padStart(12, "0")}`;
  q(`insert into auth.users (id) values ('${member}');
    insert into ${GENERATIONS} (user_id, environment, generation, enabled) values ('${member}', 'sandbox', ${generation}, true);`);
  return issueState(member, generation, validForMs);
}

function stateArgs({ member, environment, generation, stateHash, nonceHash, callbackUri, expiresAt }) {
  return [member, environment, generation, stateHash, nonceHash, callbackUri, expiresAt].map(sqlValue).join(", ");
}

function lookupSource({ member, environment, stateHash }) {
  return `${LOOKUP}(${[member, environment, stateHash].map(sqlValue).join(", ")})`;
}

function lookup(challenge) {
  return JSON.parse(q(`begin read only; set local role service_role;
    select coalesce(json_agg(state), '[]'::json) from ${lookupSource(challenge)} as state;
    commit;`));
}

const consume = (challenge) => q(`set role service_role; select ${CONSUME}(${stateArgs(challenge)});`);
const snapshot = (member) => q(`select json_build_object(
  'app', (select row_to_json(g) from ${GENERATIONS} g where user_id = '${member}'),
  'states', (select json_agg(s order by state_hash) from ${STATES} s where user_id = '${member}')
);`);
const expected = ({ generation, callbackUri, nonceHash, expiresAt }) => [{
  app_generation: generation, callback_uri: callbackUri, browser_nonce_hash: nonceHash, expires_at_ms: expiresAt,
}];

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

test("an active exact lookup returns only four fields in a read-only transaction", fixture, () => {
  const challenge = seed({ generation: 7 });
  const beforeRead = snapshot(challenge.member);
  assert.deepEqual(lookup(challenge), expected(challenge));
  assert.deepEqual(lookup(challenge), expected(challenge));
  assert.equal(snapshot(challenge.member), beforeRead);
});

test("member, sandbox and full state digest must match", fixture, () => {
  const challenge = seed();
  const other = seed();
  const beforeFirst = snapshot(challenge.member);
  const beforeOther = snapshot(other.member);
  for (const change of [
    { member: other.member }, { member: null }, { environment: "production" }, { environment: "Sandbox" },
    { environment: "sandbox " }, { environment: null }, { stateHash: other.stateHash },
    { stateHash: challenge.stateHash.toUpperCase() }, { stateHash: challenge.stateHash.slice(0, -1) },
    { stateHash: `${challenge.stateHash} ` }, { stateHash: null },
  ]) assert.deepEqual(lookup({ ...challenge, ...change }), [], JSON.stringify(change));
  assert.deepEqual(lookup(other), expected(other));
  assert.equal(snapshot(challenge.member), beforeFirst);
  assert.equal(snapshot(other.member), beforeOther);
});

test("only service_role executes lookup and neither role class can directly read either table", fixture, () => {
  const challenge = seed();
  const beforeRead = snapshot(challenge.member);
  assert.equal(q(`select prosecdef::text || '|' || proconfig[1] || '|' || coalesce((
    select string_agg(a.grantee::regrole::text, ',' order by a.grantee)
    from aclexplode(p.proacl) a where a.grantee <> p.proowner and a.privilege_type = 'EXECUTE'
  ), '') from pg_proc p where oid = '${LOOKUP_SIGNATURE}'::regprocedure;`), 'true|search_path=""|service_role');
  for (const role of ["anon", "authenticated"]) {
    const result = run(`set role ${role}; select * from ${lookupSource(challenge)};`);
    assert.equal(result.ok, false);
    assert.match(result.err, /permission denied for function/);
  }
  for (const table of [STATES, GENERATIONS]) {
    assert.equal(q(`select relrowsecurity and not exists (
      select 1 from aclexplode(relacl) where grantee <> relowner
    ) from pg_class where oid = '${table}'::regclass;`), "t");
    for (const role of ["anon", "authenticated", "service_role"]) {
      const result = run(`set role ${role}; select * from ${table};`);
      assert.equal(result.ok, false);
      assert.match(result.err, /permission denied for table/);
    }
  }
  assert.deepEqual(lookup(challenge), expected(challenge));
  assert.equal(snapshot(challenge.member), beforeRead);
});

test("an already consumed challenge is hidden and cannot be consumed again", fixture, () => {
  const challenge = seed();
  assert.deepEqual(lookup(challenge), expected(challenge));
  assert.equal(consume(challenge), "t");
  const afterConsume = snapshot(challenge.member);
  assert.deepEqual(lookup(challenge), []);
  assert.equal(consume(challenge), "f");
  assert.equal(snapshot(challenge.member), afterConsume);
});

test("issuing a replacement after lookup makes the previously read state unusable", fixture, () => {
  const challenge = seed();
  assert.deepEqual(lookup(challenge), expected(challenge));
  const next = issueState(challenge.member);
  const afterIssue = snapshot(challenge.member);
  assert.deepEqual(lookup(challenge), []);
  assert.equal(consume(challenge), "f");
  assert.deepEqual(lookup(next), expected(next));
  assert.equal(snapshot(challenge.member), afterIssue);
});

test("an app generation change or disable after lookup invalidates that read", fixture, () => {
  const rotated = seed();
  const disabled = seed();
  assert.deepEqual(lookup(rotated), expected(rotated));
  assert.deepEqual(lookup(disabled), expected(disabled));
  q(`update ${GENERATIONS} set generation = generation + 1 where user_id = '${rotated.member}';
    update ${GENERATIONS} set enabled = false where user_id = '${disabled.member}';`);
  for (const challenge of [rotated, disabled]) {
    const afterChange = snapshot(challenge.member);
    assert.deepEqual(lookup(challenge), []);
    assert.equal(consume(challenge), "f");
    assert.equal(snapshot(challenge.member), afterChange);
  }
  assert.equal(consume({ ...rotated, generation: 2 }), "f", "old state is bound to its original generation");
});

test("lookup uses the DB wall clock even within one read-only transaction", fixture, () => {
  const challenge = seed({ validForMs: 6000 });
  const beforeRead = snapshot(challenge.member);
  const count = `select count(*) from ${lookupSource(challenge)};`;
  const result = q(`begin read only; set local role service_role;
    ${count}
    select pg_sleep(greatest(0, (${challenge.expiresAt} - (${NOW_MS}) + 25) / 1000.0));
    ${count}
    commit;`);
  assert.deepEqual(result.split(/\r?\n/).filter(Boolean), ["1", "0"]);
  assert.equal(consume(challenge), "f");
  assert.equal(snapshot(challenge.member), beforeRead);
});
