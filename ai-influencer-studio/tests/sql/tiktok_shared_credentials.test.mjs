// Run separately: node --test tests/sql/tiktok_shared_credentials.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const DB = "qa_aif_tiktok_envelope_20261126";
const OWNER = "aif_tt_envelope_lab_owner";
const CONNECTOR = "aif_tt_envelope_lab_connector";
const AUTH_DELETE = "aif_tt_envelope_lab_auth_delete";
const ROLES = [OWNER, CONNECTOR, AUTH_DELETE];
const KEYS = "public.user_api_keys";
const GENERATIONS = "public.aif_tiktok_oauth_app_generations";
const STATES = "public.aif_tiktok_oauth_states";
const CREDENTIALS = "aif_tiktok_credentials";
const KEY = "tiktok_sandbox_client_key";
const SECRET = "tiktok_sandbox_client_secret";
const PREFIX = "box:v1:";
const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const nowMs = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const cryptoModule = new URL("../../src/lib/tiktok/credentials.ts", import.meta.url);
assert.equal(sha256(readFileSync(cryptoModule, "utf8").replace(/\r\n/g, "\n")),
  "486154006f2872408cd9a39f1ce11c43c0c77413a04de3942d365d1e67f5105d", "638d04f37 credential module bytes changed");
register("data:text/javascript," + encodeURIComponent(
  'export function resolve(specifier, context, next) { if (specifier === "server-only") return { url: "data:text/javascript,export {}", shortCircuit: true }; return next(specifier, context); }',
));
const { createTikTokCredentialCrypto } = await import(cryptoModule.href);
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
let crypto;

// Per-connection only. Bind before any statement carrying a fixture envelope.
const privateSession = `\\set VERBOSITY sqlstate
set log_statement = 'none';
set log_duration = off;
set log_min_duration_statement = -1;
set log_min_duration_sample = -1;
set log_transaction_sample_rate = 0;
set log_min_error_statement = 'panic';
set log_min_messages = 'panic';`;

function sqlState(stderr) {
  return /\b(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b/.exec(stderr ?? "")?.[1] ?? null;
}

function run(sql, db = DB) {
  const result = target.docker.runSync(target.docker.psqlArgs(db), {
    input: `${privateSession}\nset statement_timeout = '12s';\n${sql}\n`, timeout: 15_000,
  });
  return { ok: result.status === 0, out: (result.stdout ?? "").trim(), state: sqlState(result.stderr) };
}

function q(sql, db = DB) {
  const result = run(sql, db);
  assert.equal(result.ok, true, `Fixture SQL failed (${result.state ?? "no SQLSTATE"})`);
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

function denied(sql, expectedState = INSUFFICIENT_PRIVILEGE) {
  const result = run(sql);
  assert.equal(result.ok, false, "Expected SQL rejection");
  assert.equal(result.state, expectedState);
}

function addMember() {
  nextMember += 1;
  const member = `00000003-0000-4000-8000-${String(nextMember).padStart(12, "0")}`;
  q(`insert into auth.users (id) values (${literal(member)});`);
  return member;
}

const scope = (memberId, keyGeneration) => ({ memberId, mode: "sandbox", keyGeneration });
const plaintext = (version) => ({ clientKey: `synthetic-key-${version}`, clientSecret: `synthetic-secret-${version}` });
const disabled = [null, null, null];

function sealPair(member, generation, version = "one", credentials = plaintext(version)) {
  const sealed = crypto.sealPair(scope(member, generation), credentials);
  assert.ok(sealed !== null, "Fixture pair could not be sealed");
  return [sealed.boxes[KEY], sealed.boxes[SECRET], sealed.fingerprint];
}

function changeSql(member, expected, boxes = sealPair(member, expected + 1), environment = "sandbox", rejectSecond = false) {
  const args = [member, environment, expected, ...boxes].map(literal).join(", ");
  const fault = rejectSecond ? `set aif_envelope_fixture.reject_second = '${sha256(boxes[1])}';` : "";
  return asRole(CONNECTOR, `${fault} select ${CREDENTIALS}.set_app_pair(${args});`);
}

const change = (...params) => q(changeSql(...params));
const removeMember = (member) => asRole(AUTH_DELETE, `delete from auth.users where id = ${literal(member)} returning id;`);

function pairSql(member, generation, environment = "sandbox") {
  return `select * from ${CREDENTIALS}.get_app_pair(${[member, environment, generation].map(literal).join(", ")});`;
}

function readBoxes(member, generation) {
  const rows = q(asRole(CONNECTOR, pairSql(member, generation))).split("|");
  assert.ok(rows.length === 2 && rows.every((box) => box.startsWith(PREFIX)), "Expected two fixture envelopes");
  return { [KEY]: rows[0], [SECRET]: rows[1] };
}

function assertOpens(member, generation, expected) {
  const decoded = crypto.openPair(scope(member, generation), readBoxes(member, generation));
  assert.ok(decoded?.clientKey === expected.clientKey && decoded.clientSecret === expected.clientSecret,
    "Server did not reproduce the paired fixture values");
}

function boxDigests([keyBox, secretBox]) {
  return [`${KEY}=${sha256(keyBox)}`, `${SECRET}=${sha256(secretBox)}`];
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
    'keys', array(select provider || '=' || encode(sha256(convert_to(api_key, 'UTF8')), 'hex')
      from ${KEYS} where user_id = ${id} order by provider),
    'states', coalesce((select json_agg(s order by state_hash) from ${STATES} s where user_id = ${id}), '[]'::json)
  );`));
}

const dbOidSql = `select oid from pg_database where datname = '${DB}';`;
const roleNames = ROLES.map(literal).join(", ");
const roleOidSql = `select rolname, oid from pg_roles where rolname in (${roleNames}) order by rolname;`;

before(() => {
  if (!target.available) return;
  crypto = createTikTokCredentialCrypto({
    encryptionKey: randomBytes(32).toString("base64"),
    fingerprintKey: randomBytes(32).toString("base64"),
  });
  assert.ok(crypto !== null, "Fixture keys could not initialize crypto");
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
      constraint fixture_second_row_rejection check (provider <> '${SECRET}' or
        encode(sha256(convert_to(api_key, 'UTF8')), 'hex') is distinct from current_setting('aif_envelope_fixture.reject_second', true)),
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
  assert.ok(own(`select api_key from ${KEYS};`) === "legacy-two", "Legacy key read did not match fixture input");
  denied(asRole("authenticated", `insert into ${KEYS} values (${literal(other)}, 'anthropic', 'legacy-denied');`, member));
  assert.equal(own(`delete from ${KEYS} returning provider;`), "openai");
  assert.deepEqual(snapshot(other).keys, [`openai=${sha256("legacy-other")}`]);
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
      denied(own(`insert into ${KEYS} values (${literal(member)}, '${SECRET}', 'box:v1:tampered') ${suffix};`));
    }
  }
  denied(`begin; alter table ${KEYS} disable trigger aif_tiktok_protect_pair;
    ${asRole("authenticated", `update ${KEYS} set provider = '${KEY}' where provider = 'openai';`, member)}`);
  assert.deepEqual(snapshot(member), beforeWrite);
});

test("service role can observe only fixture boxes, while generic writes and provider conversions fail", fixture, () => {
  const member = addMember();
  const initial = sealPair(member, 1);
  assert.equal(change(member, 0, initial), "t");
  const id = literal(member);
  const service = (sql) => asRole("service_role", sql);
  q(service(`select public.fixture_generic_key_write(${id}, 'openai');`));
  const boxes = q(service(`select api_key from ${KEYS} where user_id = ${id} and provider in ('${KEY}', '${SECRET}') order by provider;`));
  assert.ok(boxes === initial.slice(0, 2).join("\n"), "Service role should observe exactly the stored envelopes");
  const beforeWrite = snapshot(member);
  for (const sql of [
    `insert into ${KEYS} values (${id}, '${KEY}', 'box:v1:tampered')`,
    `insert into ${KEYS} values (${id}, '${SECRET}', 'box:v1:tampered') on conflict (user_id, provider) do update set api_key = excluded.api_key`,
    `update ${KEYS} set api_key = 'box:v1:tampered' where user_id = ${id} and provider = '${KEY}'`,
    `update ${KEYS} set provider = '${SECRET}' where user_id = ${id} and provider = 'openai'`,
    `update ${KEYS} set provider = 'anthropic' where user_id = ${id} and provider = '${SECRET}'`,
    `delete from ${KEYS} where user_id = ${id} and provider = '${SECRET}'`,
    `select public.fixture_generic_key_write(${id}, '${KEY}')`,
  ]) denied(service(`${sql};`));
  denied(service(`truncate ${KEYS};`));
  denied(service(`alter table ${KEYS} disable trigger aif_tiktok_protect_pair;`));
  denied(service("set session_replication_role = replica;"));
  assert.deepEqual(snapshot(member), beforeWrite);
  assert.equal(q(service(`delete from ${KEYS} where user_id = ${id} and provider = 'openai' returning provider;`)), "openai");
});

test("only the narrow connector can call the three app functions and it has no direct table access", fixture, () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const generationSql = `select * from ${CREDENTIALS}.get_app_generation(${literal(member)}, 'sandbox');`;
  assert.equal(q(asRole(CONNECTOR, generationSql)), "1|t");
  assertOpens(member, 1, plaintext("one"));
  assert.ok(q(asRole(CONNECTOR, pairSql(member, 2))) === "", "Generation mismatch returned rows");
  assert.ok(q(asRole(CONNECTOR, pairSql(member, 1, "production"))) === "", "Environment mismatch returned rows");
  const connectorSql = `select ${CREDENTIALS}.set_app_pair(${literal(member)}, 'sandbox', 1, null, null, null);`;
  for (const role of ["anon", "authenticated", "service_role", AUTH_DELETE]) {
    for (const sql of [generationSql, pairSql(member, 1), connectorSql]) {
      denied(asRole(role, sql));
    }
    denied(asRole(role, `set role ${OWNER};`));
    denied(asRole(role, `set role ${CONNECTOR};`));
  }
  for (const table of [KEYS, GENERATIONS, STATES, "auth.users"]) {
    denied(asRole(CONNECTOR, `select * from ${table};`));
  }
  denied(asRole(CONNECTOR, `insert into ${KEYS} values (${literal(member)}, '${KEY}', 'box:v1:tampered');`));
  denied(asRole(CONNECTOR, `update ${GENERATIONS} set generation = 2;`));
  denied(asRole(CONNECTOR, `select ${CREDENTIALS}.lock_member(${literal(member)});`));
  denied(asRole(CONNECTOR, `set role ${OWNER};`));
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = '${CREDENTIALS}' and 'search_path=""' = any(p.proconfig)
      and not exists (select 1 from aclexplode(p.proacl) where grantee = 0);`), "5");
  assert.equal(q(`select count(*) from pg_roles where rolname in (${roleNames}) and not (
    rolcanlogin or rolinherit or rolsuper or rolcreatedb or rolcreaterole or rolreplication or rolbypassrls
  );`), "3");
});

test("the DB round-trips the shortest and longest canonical v1 envelopes byte-for-byte", fixture, () => {
  const member = addMember();
  const values = { clientKey: "z", clientSecret: "é".repeat(512) };
  const sealed = sealPair(member, 1, "one", values);
  assert.deepEqual(sealed.slice(0, 2).map((box) => box.length - PREFIX.length), [60, 1424]);
  assert.equal(change(member, 0, sealed), "t");
  const stored = readBoxes(member, 1);
  assert.ok(stored[KEY] === sealed[0] && stored[SECRET] === sealed[1], "Stored envelopes changed bytes");
  assertOpens(member, 1, values);
});

test("invalid v1 prefixes, alphabet, lengths and trailing bits are rejected without storing a partial pair", fixture, () => {
  const member = addMember();
  const values = { clientKey: "ab", clientSecret: "abc" };
  const sealed = sealPair(member, 1, "one", values);
  const ciphertext = sealed[0].slice(PREFIX.length);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const beforeWrite = snapshot(member);
  for (const invalid of ["box:v2:" + ciphertext, "box:v1:" + "A".repeat(59), PREFIX + "A".repeat(61),
    PREFIX + "A".repeat(1425), PREFIX + ciphertext.slice(0, -1) + "+", PREFIX + ciphertext + "=",
    PREFIX + ciphertext + "\n"]) {
    assert.equal(change(member, 0, [invalid, sealed[1], sealed[2]]), "f");
    assert.equal(change(member, 0, [sealed[0], invalid, sealed[2]]), "f");
  }
  for (const index of [0, 1]) {
    const encoded = sealed[index].slice(PREFIX.length);
    assert.equal(encoded.length % 4, index + 2);
    const noncanonical = encoded.slice(0, -1) + alphabet[alphabet.indexOf(encoded.at(-1)) + 1];
    assert.ok(Buffer.from(noncanonical, "base64url").equals(Buffer.from(encoded, "base64url")));
    const invalid = [...sealed];
    invalid[index] = PREFIX + noncanonical;
    assert.equal(change(member, 0, invalid), "f");
  }
  assert.deepEqual(snapshot(member), beforeWrite);
  assert.equal(change(member, 0, sealed), "t");
  assertOpens(member, 1, values);
});

test("the module rejects stored tampering, member or generation swaps, and mixed pairs after the DB shape gate", fixture, () => {
  const tamperedMember = addMember();
  const tampered = sealPair(tamperedMember, 1);
  const raw = Buffer.from(tampered[1].slice(PREFIX.length), "base64url");
  raw[raw.length - 1] ^= 1;
  tampered[1] = PREFIX + raw.toString("base64url");

  const source = addMember();
  const copied = sealPair(source, 1);
  assert.equal(change(source, 0, copied), "t");
  const foreignMember = addMember();
  const staleMember = addMember();
  const stale = sealPair(staleMember, 2);
  const mixedMember = addMember();
  const mixed = sealPair(mixedMember, 1);
  mixed[1] = sealPair(mixedMember, 1, "two")[1];

  for (const [member, values] of [[tamperedMember, tampered], [foreignMember, copied], [staleMember, stale], [mixedMember, mixed]]) {
    assert.equal(change(member, 0, values), "t");
    const stored = readBoxes(member, 1);
    assert.ok(crypto.openPair(scope(member, 1), stored) === null, "Server returned values for an unauthenticated pair");
  }
  assertOpens(source, 1, plaintext("one"));
});

test("identical pairs leave the boxes, generation and the pending challenge unchanged", fixture, () => {
  const member = addMember();
  const initial = sealPair(member, 1);
  assert.equal(change(member, 0, initial), "t");
  const pending = issue(member, 1);
  const beforeWrite = snapshot(member);
  const next = sealPair(member, 2);
  assert.ok(next[0] !== initial[0] && next[1] !== initial[1] && next[2] === initial[2]);
  assert.equal(change(member, 1, next), "t");
  assert.equal(change(member, 0), "f");
  assert.equal(change(member, 1, next, "production"), "f");
  assert.equal(change(member, 1, [next[0], null, next[2]]), "f");
  assert.deepEqual(snapshot(member), beforeWrite);
  assertOpens(member, 1, plaintext("one"));
  assert.equal(pending.lookup(), "1");
  assert.equal(pending.consume(), "t");
});

test("failure on the second row rolls back both first registration and later rotation", fixture, () => {
  const member = addMember();
  const beforeFirst = snapshot(member);
  denied(changeSql(member, 0, sealPair(member, 1), "sandbox", true), CHECK_VIOLATION);
  assert.deepEqual(snapshot(member), beforeFirst);
  assert.equal(change(member, 0), "t");
  const pending = issue(member, 1);
  const beforeRotation = snapshot(member);
  denied(changeSql(member, 1, sealPair(member, 2, "two"), "sandbox", true), CHECK_VIOLATION);
  assert.deepEqual(snapshot(member), beforeRotation);
  assertOpens(member, 1, plaintext("one"));
  assert.equal(pending.lookup(), "1");
});

test("rotation and disable advance the generation, invalidate pending states and retain consumed history", fixture, () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const consumed = issue(member, 1);
  assert.equal(consumed.consume(), "t");
  const original = issue(member, 1);
  const rotated = sealPair(member, 2, "two");
  assert.equal(change(member, 1, rotated), "t");
  let saved = snapshot(member);
  assert.equal(saved.app.generation, 2);
  assert.ok(saved.app.pair_fingerprint === rotated[2], "Rotated fingerprint did not match the sealed pair");
  assert.deepEqual(saved.keys, boxDigests(rotated));
  assertOpens(member, 2, plaintext("two"));
  assert.ok(q(asRole(CONNECTOR, pairSql(member, 1))) === "", "Old generation returned rows after rotation");
  assert.ok(saved.states.find((state) => state.state_hash === original.digest).invalidated_at);
  assert.equal(saved.states.find((state) => state.state_hash === consumed.digest).invalidated_at, null);
  assert.equal(original.lookup(), "0");
  assert.equal(original.consume(), "f");

  const pending = issue(member, 2);
  assert.equal(change(member, 2, disabled), "t");
  saved = snapshot(member);
  assert.deepEqual([saved.app.enabled, saved.app.generation, saved.app.pair_fingerprint], [false, 3, null]);
  assert.deepEqual(saved.keys, []);
  assert.ok(q(asRole(CONNECTOR, pairSql(member, 3))) === "", "Disabled pair returned rows");
  assert.ok(saved.states.find((state) => state.state_hash === pending.digest).invalidated_at);
  assert.equal(pending.lookup(), "0");
  assert.equal(pending.consume(), "f");
  assert.equal(change(member, 3, disabled), "t");
  assert.deepEqual(snapshot(member), saved);
  assert.equal(change(member, 3), "t");
  assert.equal(snapshot(member).app.generation, 4);
  assertOpens(member, 4, plaintext("one"));
});

// Plan A (Master msg_8fde1d9834b4): no TikTok trigger on auth.users. The reserved-row guard admits only the
// origin-mode FK cascade after the parent row is gone; a live parent keeps every direct delete refused.
test("an origin FK delete removes just this member's pair and children, with no auth.users trigger", fixture, () => {
  const member = addMember();
  const other = addMember();
  assert.equal(change(member, 0), "t");
  assert.equal(change(other, 0), "t");
  q(`insert into ${KEYS} values (${literal(member)}, 'openai', 'legacy');`);
  issue(member, 1);
  issue(other, 1);
  assert.equal(q(`select count(*) from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal;`), "0");
  const beforeDelete = snapshot(member);
  const beforeOther = snapshot(other);
  // A live parent: even the table owner cannot delete the reserved rows directly.
  denied(`delete from ${KEYS} where user_id = ${literal(member)} and provider = '${KEY}';`);
  assert.deepEqual(snapshot(member), beforeDelete);
  // A failed member deletion restores everything.
  assert.equal(run(`begin; ${removeMember(member)} select 1 / 0; commit;`).ok, false);
  assert.deepEqual(snapshot(member), beforeDelete);
  assert.equal(q(removeMember(member)), member);
  assert.deepEqual(snapshot(member), { member: false, app: null, keys: [], states: [] });
  assert.deepEqual(snapshot(other), beforeOther);
  assert.equal(change(member, 0), "f");
});

test("the candidate refuses any database other than its isolated fixture and leaves it unchanged", fixture, () => {
  const wrongDb = `${DB}_wrong_target`;
  assert.equal(q(`select count(*) from pg_database where datname = '${wrongDb}';`, "postgres"), "0", "Refusing an existing wrong-target database");
  q(`create database ${wrongDb} template template0;`, "postgres");
  try {
    const result = run(`begin; ${sqlFile("aif_tiktok_shared_credentials_candidate.sql")} commit;`, wrongDb);
    assert.equal(result.ok, false, "Candidate must stop outside its fixture database");
    assert.equal(result.state, "P0001");
    assert.equal(q(`select count(*) from pg_namespace where nspname = '${CREDENTIALS}';`, wrongDb), "0");
  } finally {
    q(`drop database ${wrongDb};`, "postgres");
  }
  assert.equal(q(`select count(*) from pg_database where datname = '${wrongDb}';`, "postgres"), "0");
});

function openTransaction(name, sql) {
  const child = target.docker.spawn(target.docker.psqlArgs(DB));
  let out = "";
  let err = "";
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => { err += chunk; });
  child.stdin.on("error", () => {});
  const done = new Promise((resolve) => {
    child.once("error", () => resolve({ ok: false, out: "", state: null }));
    child.once("close", (code) => {
      const safeResult = /^(?:[tf]|[0-9a-f-]{36})$/.test(out.trim()) ? out.trim() : "";
      resolve({ ok: code === 0, out: safeResult, state: sqlState(err) });
    });
  });
  let finished;
  done.then((result) => { finished = result; });
  child.stdin.write(`${privateSession}\nset application_name = '${name}';
    set statement_timeout = '15s'; set idle_in_transaction_session_timeout = '20s';
    begin;\n${sql}\n`);
  return {
    done,
    checkRunning() {
      assert.equal(finished, undefined, `${name} ended before the expected lock (${finished?.state ?? "no SQLSTATE"})`);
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
    for (const result of results) assert.equal(result.ok, true, `Fixture race failed (${result.state ?? "no SQLSTATE"})`);
    return results.map(({ out }) => out);
  } finally {
    holder.end("rollback");
    caller?.end("rollback");
    await Promise.all([holder.done, caller?.done]);
  }
}

test("concurrent first registrations have one winner and a complete pair", fixture, async () => {
  const member = addMember();
  const first = sealPair(member, 1);
  assert.deepEqual(await race(changeSql(member, 0, first), changeSql(member, 0, sealPair(member, 1, "two"))), ["t", "f"]);
  const saved = snapshot(member);
  assert.equal(saved.app.generation, 1);
  assert.deepEqual(saved.keys, boxDigests(first));
  assertOpens(member, 1, plaintext("one"));
});

test("a concurrent callback sees the old snapshot until rotation commits and then cannot consume it", fixture, async () => {
  const member = addMember();
  assert.equal(change(member, 0), "t");
  const pending = issue(member, 1);
  const beforeRotation = snapshot(member);
  const consumeSql = asRole("service_role", `select public.aif_tiktok_consume_oauth_state(${pending.args});`);
  assert.deepEqual(await race(changeSql(member, 1, sealPair(member, 2, "two")), consumeSql, () => {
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
