// Run separately: node --test tests/sql/tiktok_oauth_token_envelope.test.mjs
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import test, { after, before } from "node:test";

const DB = "qa_aif_tiktok_token_envelopes_20261126";
const WRITER = "aif_tt_token_lab_writer";
const READER = "aif_tt_token_lab_reader";
const NAMESPACE = "aif_tiktok_token_envelope_lab";
const APP = "public.aif_tiktok_oauth_app_generations";
const STATE = "public.aif_tiktok_oauth_states";
const APPROVAL = `${NAMESPACE}.approvals`;
const RECEIPT = `${NAMESPACE}.receipts`;
const CONNECTION = `${NAMESPACE}.connections`;
const CALLBACK = "https://ai-influencer.buylife.xyz/api/tiktok/callback";
const NOW_MS = "floor(extract(epoch from clock_timestamp()) * 1000)::bigint";
const ACCOUNT = "fixture-account-primary";
const WRITE_REJECTED_ACCOUNT = "fixture-account-write-failure";
const SCOPES = ["user.info.basic", "video.upload"];
const KEY_ID = "fixture-token-key".padEnd(32, "x");
const PREFIX = `token-box:v1:${KEY_ID}:`;
const TOKENS = { accessToken: "synthetic-db-access-value", refreshToken: "synthetic-db-refresh-value" };

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function readSource(relative) {
  return readFileSync(new URL(relative, import.meta.url), "utf8").replace(/\r\n/g, "\n");
}
function fixedSource(relative, hash) {
  const text = readSource(relative);
  assert.equal(sha256(text), hash, `${relative} differs from the approved bytes`);
  return text;
}
const fixedSql = [
  fixedSource("./candidates/aif_tiktok_oauth_state_candidate.sql", "6ba4c21f797c22076dacdb4bd3805cbbccaf2d5339e588e3c164757f4a53c6b7"),
  fixedSource("./candidates/aif_tiktok_oauth_issue_candidate.sql", "5c4ee037044ecb6286f239e6ff95c680593531080fa43c5d0a965c3ebffdb0ff"),
].join("\n");
fixedSource("./_fixtureGuard.mjs", "1e6265a203d4bf97f17344ea5d8171eddd484cb1512763f774aea674b7098b2b");
fixedSource("../../src/lib/tiktok/tokenEnvelopes.ts", "efb987c4148e9a5a17539767df1b2b1f1bf4680063f50eef3bdec488fb633e57");
fixedSource("../../src/lib/tiktok/config.ts", "7f9f725575e7e484c0d89f377f62e9c1c870f586c7fb4335dd7ea3dc977e6f2b");

const { requireLocalFixtureTarget } = await import("./_fixtureGuard.mjs");
const target = requireLocalFixtureTarget();
const fixture = target.available ? {} : { skip: target.reason };
let envelopes;
let tokenKey;
if (target.available) {
  register("data:text/javascript," + encodeURIComponent(`
    export function resolve(specifier, context, next) {
      const parent = context.parentURL ?? "";
      const tokenModule = parent.endsWith("/lib/tiktok/tokenEnvelopes.ts");
      if (specifier === "server-only" && (tokenModule || parent.endsWith("/lib/tiktok/config.ts"))) {
        return { url: "data:text/javascript,export {}", shortCircuit: true };
      }
      if (specifier === "./config" && tokenModule) return next("./config.ts", context);
      return next(specifier, context);
    }
  `));
  const { createTikTokTokenEnvelopes } = await import("../../src/lib/tiktok/tokenEnvelopes.ts");
  tokenKey = randomBytes(32).toString("base64");
  envelopes = createTikTokTokenEnvelopes({ keyId: KEY_ID, tokenKey });
  assert.ok(envelopes);
}

// Never forward raw PostgreSQL diagnostics or private pipe output to the runner.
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
const diagnostic = (status, out, err) => ({ ok: status === 0, out: out?.trim() ?? "", state: sqlState(err) });

function run(sql, db = DB) {
  const result = target.docker.runSync(target.docker.psqlArgs(db), {
    input: `${privateSession}\n${sql}\n`, timeout: 15_000,
  });
  return diagnostic(result.status, result.stdout, result.stderr);
}

function q(sql, db = DB) {
  const result = run(sql, db);
  assert.ok(result.ok, `Fixture command failed (${result.state ?? "no SQLSTATE"})`);
  return result.out;
}

function denied(sql, state = "42501") {
  const result = run(sql);
  assert.equal(result.ok, false);
  assert.equal(result.state, state);
}

function literal(value) {
  if (value === null) return "null";
  if (typeof value === "boolean") return String(value);
  if (typeof value === "number" && Number.isSafeInteger(value)) return String(value);
  if (Array.isArray(value)) return `array[${value.map(literal).join(", ")}]::text[]`;
  assert.ok(typeof value === "string", "Unexpected SQL fixture argument type");
  return "'" + value.replaceAll("'", "''") + "'";
}

const asRole = (role, sql) => `set session authorization ${role}; ${sql}`;
const fn = (name, values) => `${name}(${values.map(literal).join(", ")})`;
const selectCall = (role, name, values) => asRole(role, `select ${fn(name, values)};`);
const databaseInfo = `select oid || '|' || (pg_get_userbyid(datdba) = current_user)::text
  from pg_database where datname = '${DB}';`;
const roleInfo = (role) => `select oid || '|' || (not rolcanlogin and not rolsuper and not rolinherit
  and not rolcreatedb and not rolcreaterole and not rolreplication and not rolbypassrls)::text
  from pg_roles where rolname = '${role}';`;
let databaseCreated = false;
let databaseRecord;
let roleRecords = [];
let memberSequence = 0;
let stateSequence = 0;

before(() => {
  if (!target.available) return;
  assert.equal(q(databaseInfo, "postgres"), "", "Refuse an existing fixture database");
  for (const role of [WRITER, READER]) assert.equal(q(roleInfo(role), "postgres"), "", "Refuse an existing fixture role");
  assert.equal(q("select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and not rolsuper;", "postgres"), "3");

  q(`create database ${DB} template template0;`, "postgres");
  databaseCreated = true;
  databaseRecord = q(databaseInfo, "postgres");
  assert.match(databaseRecord, /^\d+\|true$/);
  const createRole = (role) => `create role ${role} nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;`;
  roleRecords = q(`begin;
    ${createRole(WRITER)} ${createRole(READER)}
    ${roleInfo(WRITER)} ${roleInfo(READER)}
    commit;`).split(/\r?\n/);
  assert.equal(roleRecords.length, 2);
  for (const record of roleRecords) assert.match(record, /^\d+\|true$/);

  q(`begin;
    create schema auth;
    create table auth.users (id uuid primary key);
    alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    ${fixedSql}
    ${readSource("./candidates/aif_tiktok_token_envelope_candidate.sql")}
    alter table ${CONNECTION} add constraint fixture_reject_write check (account_id <> '${WRITE_REJECTED_ACCOUNT}');
    commit;`);
});

after(() => {
  if (!databaseCreated) return;
  assert.match(databaseRecord ?? "", /^\d+\|true$/);
  assert.equal(q(databaseInfo, "postgres"), databaseRecord, "Refuse a different database or owner");
  for (const [index, role] of [WRITER, READER].entries()) {
    assert.equal(q(roleInfo(role), "postgres"), roleRecords[index] ?? "", "Refuse a different fixture role");
  }
  assert.equal(q(`select count(*) from pg_stat_activity where datname = '${DB}';`, "postgres"), "0");
  q(`drop database ${DB};`, "postgres");
  if (roleRecords.length === 2) q(`drop role ${WRITER}, ${READER};`, "postgres");
  const [dbOid] = databaseRecord.split("|");
  const roleOids = roleRecords.map((record) => record.split("|")[0]);
  const oidMatch = roleOids.length ? `or oid in (${roleOids.join(", ")})` : "";
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}' or oid = ${dbOid};`, "postgres"), "0");
  assert.equal(q(`select count(*) from pg_roles where rolname in ('${WRITER}', '${READER}') ${oidMatch};`, "postgres"), "0");
  console.log("Fixture cleanup verified: database and both role names/OIDs absent, no fixture connections");
});

function addMember(accountId = ACCOUNT) {
  const memberId = "00000005-0000-4000-8000-" + String(++memberSequence).padStart(12, "0");
  q(`insert into auth.users (id) values (${literal(memberId)});
    insert into ${APP} (user_id, environment, generation, enabled) values (${literal(memberId)}, 'sandbox', 1, true);
    insert into ${APPROVAL} values (${literal(memberId)}, 'sandbox', 1, ${literal(accountId)}, 1, true);`);
  return memberId;
}

function issue(memberId, expectedRevision = 0, approvalGeneration = 1, accountId = ACCOUNT) {
  const checkedAt = Number(q(`select ${NOW_MS};`));
  const serial = ++stateSequence;
  const attempt = {
    binding: { memberId, mode: "sandbox", keyGeneration: 1, accountId, approvalGeneration, revision: expectedRevision + 1,
      scopes: SCOPES, accessExpiresAtMs: checkedAt + 180_000, refreshExpiresAtMs: checkedAt + 360_000 },
    expectedRevision, checkedAt, stateHash: sha256(`fixture-state-${serial}`), nonceHash: sha256(`fixture-nonce-${serial}`),
    expiresAt: checkedAt + 120_000, receipt: randomBytes(32).toString("base64url"),
  };
  assert.equal(q(selectCall("service_role", "public.aif_tiktok_issue_oauth_state", stateArgs(attempt))), "t");
  return attempt;
}

function stateArgs({ binding, stateHash, nonceHash, expiresAt }) {
  return [binding.memberId, binding.mode, binding.keyGeneration, stateHash, nonceHash, CALLBACK, expiresAt];
}

const claimSql = (attempt, role = WRITER) => selectCall(role, `${NAMESPACE}.consume_with_receipt`, [
  ...stateArgs(attempt), sha256(attempt.receipt), attempt.binding.accountId, attempt.expectedRevision, attempt.binding.approvalGeneration,
]);

function saveSql(attempt, boxes, role = WRITER) {
  const { binding, expectedRevision, receipt, stateHash } = attempt;
  return selectCall(role, `${NAMESPACE}.save_connection`, [binding.memberId, binding.mode, binding.keyGeneration, stateHash,
    receipt, expectedRevision, binding.accountId, binding.approvalGeneration, boxes.accessBox, boxes.refreshBox,
    binding.scopes, binding.accessExpiresAtMs, binding.refreshExpiresAtMs]);
}

function readSql(binding, purpose, role = READER) {
  const name = fn(`${NAMESPACE}.read_for_use`, [binding.memberId, binding.mode, binding.keyGeneration,
    binding.accountId, binding.approvalGeneration, binding.revision, purpose]);
  return asRole(role, `select row_to_json(r) from ${name} r;`);
}

function read(binding, purpose = "access") {
  const out = q(readSql(binding, purpose));
  if (out === "") return null;
  let row;
  try { row = JSON.parse(out); } catch { assert.fail("Expected a single private ciphertext row"); }
  return {
    binding: { memberId: row.user_id, mode: row.environment, keyGeneration: row.app_generation,
      accountId: row.account_id, approvalGeneration: row.approval_generation, revision: row.revision,
      scopes: row.granted_scopes, accessExpiresAtMs: row.access_expires_at_ms, refreshExpiresAtMs: row.refresh_expires_at_ms },
    boxes: { accessBox: row.access_box, refreshBox: row.refresh_box },
  };
}

function seal(attempt, values = TOKENS) {
  const result = envelopes.sealPair(attempt.binding, values, attempt.checkedAt);
  assert.ok(result, "Fixture seal failed");
  return result;
}

function transitionSql(binding, active) {
  const member = literal(binding.memberId);
  return `with actor as materialized (select user_id, environment, generation from ${APP}
    where user_id = ${member} and environment = 'sandbox' for update)
    update ${APPROVAL} a set active = ${active}, approval_generation = a.approval_generation + ${active ? 1 : 0}
    from actor where a.user_id = actor.user_id and a.environment = actor.environment and a.app_generation = actor.generation
      and a.account_id = ${literal(binding.accountId)} and a.active = ${!active} returning true;`;
}

function snapshot(memberId) {
  const member = literal(memberId);
  return JSON.parse(q(`select json_build_array(
    (select count(*) from ${STATE} where user_id = ${member} and consumed_at is not null),
    (select count(*) from ${RECEIPT} where user_id = ${member}),
    (select count(*) from ${RECEIPT} where user_id = ${member} and saved_at is not null),
    (select revision from ${CONNECTION} where user_id = ${member}));`));
}

async function use(row, purpose, beforeLookup = () => {}, expected = TOKENS) {
  let lookups = 0;
  let uses = 0;
  const ok = await envelopes.useToken(row.binding, row.boxes, purpose, {
    async loadActiveBinding({ memberId, mode }) {
      await beforeLookup(++lookups);
      return read({ ...row.binding, memberId, mode }, purpose)?.binding;
    },
    now: Date.now,
    async consume(token) {
      uses += 1;
      return token === expected[`${purpose}Token`];
    },
  });
  return { ok, lookups, uses };
}

function endSql(command) {
  return `\\set QUIET off\n${command};\n`;
}

function completion({ ok, out, state }) {
  const lines = out.split(/\r?\n/);
  const transaction = lines.pop();
  return {
    ok, state,
    transaction: transaction === "COMMIT" || transaction === "ROLLBACK" ? transaction : null,
    value: lines.join("\n"),
  };
}

function transact(sql, command = "commit") {
  return completion(run(`begin;\n${sql}\n${endSql(command)}`));
}

function acknowledged(result) {
  if (!result?.ok || result.transaction !== "COMMIT") return null;
  if (result.value === "t") return true;
  if (result.value === "f") return false;
  return null;
}

function openSession(name, sql) {
  const child = target.docker.spawn(target.docker.psqlArgs(DB));
  let out = "";
  let stderr = "";
  let settled;
  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.stdin.on("error", () => {});
  const done = new Promise((resolve) => {
    child.once("error", () => resolve(completion(diagnostic(1, "", ""))));
    child.once("close", (code) => resolve(completion(diagnostic(code, out, stderr))));
  });
  done.then((result) => { settled = result; });
  child.stdin.write(`${privateSession}\nset application_name = '${name}';\nbegin;\n${sql}\n`);
  return {
    done,
    assertWaiting() { assert.ok(!settled, `Session ended before the expected lock (${settled?.state ?? "no SQLSTATE"})`); },
    end(command) {
      if (!child.stdin.writableEnded && !child.stdin.destroyed) child.stdin.end(endSql(command));
    },
  };
}

async function waitForLock(sql, ...sessions) {
  const deadline = Date.now() + 8000;
  while (q(sql) !== "t") {
    for (const session of sessions) session.assertWaiting();
    assert.ok(Date.now() < deadline, "Timed out observing isolated PostgreSQL lock");
    await wait(40);
  }
}

async function race(firstSql, secondSql, whileBlocked = () => {}) {
  const holder = openSession("aif_box_holder", firstSql);
  let waiter;
  try {
    await waitForLock(`select exists (select 1 from pg_stat_activity where datname = current_database()
      and application_name = 'aif_box_holder' and state = 'idle in transaction');`, holder);
    waiter = openSession("aif_box_waiter", secondSql);
    waiter.end("commit");
    await waitForLock(`select exists (select 1 from pg_stat_activity a, pg_stat_activity b
      where a.datname = current_database() and b.datname = current_database()
        and a.application_name = 'aif_box_holder' and b.application_name = 'aif_box_waiter'
        and a.pid = any(pg_blocking_pids(b.pid)));`, holder, waiter);
    whileBlocked();
    holder.end("commit");
    const results = await Promise.all([holder.done, waiter.done]);
    for (const result of results) assert.ok(result.ok, `Race command failed (${result.state ?? "no SQLSTATE"})`);
    return results;
  } finally {
    holder.end("rollback");
    waiter?.end("rollback");
    await Promise.all([holder.done, waiter?.done]);
  }
}

function persist(attempt, boxes = seal(attempt)) {
  assert.equal(acknowledged(transact(claimSql(attempt))), true);
  assert.equal(acknowledged(transact(saveSql(attempt, boxes))), true);
  return boxes;
}

test("only the writer can consume or save and only the reader can read ciphertext", fixture, () => {
  const attempt = issue(addMember());
  const boxes = seal(attempt);
  for (const role of ["anon", "authenticated", "service_role", READER]) {
    denied(claimSql(attempt, role));
    denied(saveSql(attempt, boxes, role));
  }
  for (const role of ["anon", "authenticated", "service_role", WRITER]) denied(readSql(attempt.binding, "access", role));
  for (const role of ["anon", "authenticated", "service_role", WRITER, READER]) {
    for (const table of [APPROVAL, RECEIPT, CONNECTION]) denied(asRole(role, `select * from ${table};`));
  }
  denied(selectCall(WRITER, `${NAMESPACE}.box_key_id`, [boxes.accessBox]));
  denied(selectCall(READER, `${NAMESPACE}.lock_approval`, [attempt.binding.memberId, "sandbox", 1, ACCOUNT, 1, false]));
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = '${NAMESPACE}' and p.prosecdef and 'search_path=""' = any(p.proconfig)
      and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0);`), "3");
  persist(attempt, boxes);
  assert.ok(read(attempt.binding), "Approved reader could not load a committed row");
});

test("stores both real envelopes at the committed revision and releases only the selected purpose", fixture, async () => {
  const attempt = issue(addMember());
  const boxes = persist(attempt);
  for (const purpose of ["access", "refresh"]) {
    const row = read(attempt.binding, purpose);
    assert.ok(row);
    assert.ok(row.boxes.accessBox === boxes.accessBox && row.boxes.refreshBox === boxes.refreshBox, "Ciphertext changed on round trip");
    assert.deepEqual(row.binding, attempt.binding);
    assert.deepEqual(await use(row, purpose), { ok: true, lookups: 2, uses: 1 });
  }
  for (const patch of [
    { memberId: addMember() }, { mode: "production" }, { keyGeneration: 2 }, { accountId: "fixture-account-other" },
    { approvalGeneration: 2 }, { revision: 0 }, { revision: 2 },
  ]) assert.ok(read({ ...attempt.binding, ...patch }) === null);
  assert.ok(read(attempt.binding, "publish") === null);
  assert.deepEqual(snapshot(attempt.binding.memberId), [1, 1, 1, 1]);
});

test("rejects wrong formats, sizes, noncanonical final bits and mismatched key IDs before marking the receipt", fixture, () => {
  const attempt = issue(addMember());
  const values = { accessToken: "a", refreshToken: "é".repeat(4096) };
  const boxes = seal(attempt, values);
  assert.equal(boxes.accessBox.length - PREFIX.length, 60);
  assert.equal(boxes.refreshBox.length, 11028);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const last = alphabet.indexOf(boxes.refreshBox.at(-1));
  assert.equal(last % 16, 0);
  const alias = boxes.refreshBox.slice(0, -1) + alphabet[last + 1];
  const size = (payload) => PREFIX + payload;
  const damaged = [
    { accessBox: "fixture-box:v1:marker" }, { accessBox: "box:v1:" + "A".repeat(60) },
    { accessBox: boxes.accessBox.replace(":v1:", ":v2:") }, { accessBox: PREFIX + "A".repeat(59) },
    { accessBox: size("A".repeat(61)) }, { accessBox: size("A".repeat(10983)) },
    { accessBox: `${boxes.accessBox}=` }, { accessBox: `${boxes.accessBox}\n` }, { accessBox: `${boxes.accessBox}:a` },
    { accessBox: boxes.accessBox.replace(KEY_ID, "other") }, { accessBox: boxes.accessBox.replace(KEY_ID, "x".repeat(33)) },
    { accessBox: null }, { refreshBox: alias }, { refreshBox: size("A".repeat(62) + "B") },
  ];
  assert.equal(acknowledged(transact(claimSql(attempt))), true);
  for (const patch of damaged) assert.equal(acknowledged(transact(saveSql(attempt, { ...boxes, ...patch }))), false);
  assert.deepEqual(snapshot(attempt.binding.memberId), [1, 1, 0, null]);
  assert.equal(acknowledged(transact(saveSql(attempt, boxes))), true);
  const row = read(attempt.binding);
  assert.ok(row?.boxes.accessBox === boxes.accessBox && row?.boxes.refreshBox === boxes.refreshBox);
});

test("well-formed tampering and mixed ciphertext are rejected at the server authentication boundary", fixture, async () => {
  for (const kind of ["tag", "pair", "metadata"]) {
    const attempt = issue(addMember());
    const original = seal(attempt);
    const bytes = Buffer.from(original.refreshBox.slice(PREFIX.length), "base64url");
    bytes[28] ^= 1;
    const refreshBox = kind === "tag" ? PREFIX + bytes.toString("base64url") : seal(attempt).refreshBox;
    const boxes = kind === "metadata" ? seal({ ...attempt, binding: { ...attempt.binding, revision: 2 } })
      : { accessBox: original.accessBox, refreshBox };
    persist(attempt, boxes);
    const row = read(attempt.binding);
    assert.ok(row, "Syntactically valid ciphertext should reach the private reader");
    const result = await use(row, "access");
    assert.equal(result.ok, false);
    assert.equal(result.uses, 0);
  }
});

test("the same state has one committed receipt winner and the loser cannot save", fixture, async () => {
  const attempt = issue(addMember());
  const alternative = { ...attempt, receipt: randomBytes(32).toString("base64url") };
  const results = await race(claimSql(attempt), claimSql(alternative), () => {
    assert.deepEqual(snapshot(attempt.binding.memberId), [0, 0, 0, null]);
  });
  assert.deepEqual(results.map(acknowledged), [true, false]);
  assert.equal(acknowledged(transact(saveSql(alternative, seal(alternative)))), false);
  assert.equal(acknowledged(transact(saveSql(attempt, seal(attempt)))), true);
  assert.deepEqual(snapshot(attempt.binding.memberId), [1, 1, 1, 1]);
});

test("save holds the app, approval and receipt before waiting on the connection", fixture, async () => {
  const member = addMember();
  persist(issue(member));
  const replacement = issue(member, 1);
  assert.equal(acknowledged(transact(claimSql(replacement))), true);
  const where = `where user_id = ${literal(member)} and environment = 'sandbox'`;
  const blocker = `select true from ${CONNECTION} ${where} for update;`;
  const results = await race(blocker, saveSql(replacement, seal(replacement)), () => {
    for (const table of [APP, APPROVAL, RECEIPT]) {
      const proofFilter = table === RECEIPT ? ` and state_hash = ${literal(replacement.stateHash)}` : "";
      denied(`select true from ${table} ${where}${proofFilter} for update nowait;`, "55P03");
    }
    assert.deepEqual(snapshot(member), [2, 2, 1, 1]);
  });
  assert.deepEqual(results.map(acknowledged), [true, true]);
  assert.deepEqual(snapshot(member), [2, 2, 2, 2]);
});

test("reapproval of the same account hides the old row and rejects old proof even with relabeled approval and revision", fixture, async () => {
  const member = addMember();
  const original = issue(member);
  const oldBoxes = persist(original);
  const pending = issue(member, 1);
  assert.equal(acknowledged(transact(claimSql(pending))), true);
  assert.equal(q(transitionSql(original.binding, false)), "t");
  assert.ok(read(original.binding) === null);

  const [reapproval, stale] = await race(transitionSql(original.binding, true), readSql(original.binding, "access"));
  assert.equal(acknowledged(reapproval), true);
  assert.equal(stale.transaction, "COMMIT");
  assert.ok(stale.value === "", "Stale read unexpectedly returned a row");
  const relabeled = { ...pending, binding: { ...pending.binding, approvalGeneration: 2 } };
  assert.ok(read({ ...original.binding, approvalGeneration: 2 }) === null);
  assert.equal(acknowledged(transact(saveSql(pending, seal(pending)))), false);
  assert.equal(acknowledged(transact(saveSql(relabeled, seal(relabeled)))), false);
  assert.equal(acknowledged(transact(saveSql({ ...relabeled, expectedRevision: 0 }, seal(relabeled)))), false);

  const next = issue(member, 1, 2);
  persist(next);
  const row = read(next.binding);
  assert.ok(row);
  assert.deepEqual(await use(row, "refresh"), { ok: true, lookups: 2, uses: 1 });
  const staleUse = await use({ ...row, boxes: oldBoxes }, "access");
  assert.equal(staleUse.ok, false);
  assert.equal(staleUse.uses, 0);
  assert.deepEqual(snapshot(member), [3, 3, 2, 2]);
});

test("withdrawal holds the app lock before waiting writes and an already-read row is rechecked before use", fixture, async () => {
  const attempt = issue(addMember());
  persist(attempt);
  const row = read(attempt.binding);
  assert.ok(row);
  const pending = issue(attempt.binding.memberId, 1);
  assert.equal(acknowledged(transact(claimSql(pending))), true);
  let afterRevoke;
  const result = await use(row, "access", async (lookup) => {
    if (lookup !== 2) return;
    const raced = await race(transitionSql(attempt.binding, false), saveSql(pending, seal(pending)));
    afterRevoke = raced.map(acknowledged);
  });
  assert.deepEqual(afterRevoke, [true, false]);
  assert.deepEqual(result, { ok: false, lookups: 2, uses: 0 });
  assert.deepEqual(snapshot(attempt.binding.memberId), [2, 2, 1, 1]);
});

test("a shared reader makes withdrawal wait and a fresh read after withdrawal returns no row", fixture, async () => {
  const attempt = issue(addMember());
  persist(attempt);
  const [reader, revoke] = await race(readSql(attempt.binding, "access"), transitionSql(attempt.binding, false));
  assert.ok(reader.transaction === "COMMIT" && reader.value.length > 0, "First reader did not observe an active row");
  assert.equal(acknowledged(revoke), true);
  assert.ok(read(attempt.binding) === null);
});

test("read uses the purpose-specific expiry, active app generation and exact permissions", fixture, async () => {
  const attempt = issue(addMember());
  attempt.binding.accessExpiresAtMs = Number(q(`select ${NOW_MS};`)) + 4000;
  const bad = { ...attempt, binding: { ...attempt.binding, scopes: ["video.upload"] } };
  assert.equal(acknowledged(transact(claimSql(attempt))), true);
  const boxes = seal(attempt);
  assert.equal(acknowledged(transact(saveSql(bad, boxes))), false);
  assert.equal(acknowledged(transact(saveSql(attempt, boxes))), true);
  const delay = `select pg_sleep(greatest(0, (${attempt.binding.accessExpiresAtMs} - (${NOW_MS}))/1000.0));`;
  q(delay);
  assert.ok(read(attempt.binding, "access") === null);
  const row = read(attempt.binding, "refresh");
  assert.ok(row);
  assert.deepEqual(await use(row, "refresh"), { ok: true, lookups: 2, uses: 1 });
  q(`update ${APP} set generation = 2 where user_id = ${literal(attempt.binding.memberId)};`);
  assert.ok(read(attempt.binding, "refresh") === null);

  const expiring = issue(addMember());
  persist(expiring);
  q(`update ${CONNECTION} set refresh_expires_at_ms = (${NOW_MS}) where user_id = ${literal(expiring.binding.memberId)};`);
  assert.ok(read(expiring.binding, "refresh") === null);
  const metadataChanged = read(expiring.binding, "access");
  assert.ok(metadataChanged);
  assert.equal((await use(metadataChanged, "access")).uses, 0);
});

test("a failed write and a true result followed by rollback leave the receipt and connection unchanged", fixture, () => {
  const rejected = issue(addMember(WRITE_REJECTED_ACCOUNT), 0, 1, WRITE_REJECTED_ACCOUNT);
  assert.equal(acknowledged(transact(claimSql(rejected))), true);
  const failure = transact(saveSql(rejected, seal(rejected)));
  assert.equal(failure.ok, false);
  assert.equal(failure.state, "23514");
  assert.equal(acknowledged(failure), null);
  assert.deepEqual(snapshot(rejected.binding.memberId), [1, 1, 0, null]);

  const rolledBack = issue(addMember());
  const consume = transact(claimSql(rolledBack), "rollback");
  assert.ok(consume.value === "t" && consume.transaction === "ROLLBACK");
  assert.equal(acknowledged(consume), null);
  assert.deepEqual(snapshot(rolledBack.binding.memberId), [0, 0, 0, null]);
  assert.equal(acknowledged(transact(claimSql(rolledBack))), true);
  const save = transact(saveSql(rolledBack, seal(rolledBack)), "rollback");
  assert.ok(save.value === "t" && save.transaction === "ROLLBACK");
  assert.equal(acknowledged(save), null);
  assert.deepEqual(snapshot(rolledBack.binding.memberId), [1, 1, 0, null]);
});

function completeWithoutRetry(attempt, lose) {
  const events = [];
  function contact(phase, operation) {
    events.push(phase);
    const response = operation();
    return lose === phase ? undefined : response;
  }
  const consume = contact("consume", () => transact(claimSql(attempt)));
  if (acknowledged(consume) !== true) return { ok: false, events };
  const exchange = contact("exchange", () => TOKENS);
  if (!exchange) return { ok: false, events };
  const save = contact("save", () => transact(saveSql(attempt, seal(attempt, exchange))));
  return { ok: acknowledged(save) === true, events };
}

test("a lost consume, mock exchange or save result never repeats work or discloses private values", fixture, () => {
  const phases = ["consume", "exchange", "save"];
  for (const lose of [null, ...phases]) {
    const attempt = issue(addMember());
    const outcome = completeWithoutRetry(attempt, lose);
    assert.deepEqual(outcome, { ok: lose === null, events: lose === null ? phases : phases.slice(0, phases.indexOf(lose) + 1) });
    const saved = lose === "save" || lose === null;
    assert.deepEqual(snapshot(attempt.binding.memberId), [1, 1, Number(saved), saved ? 1 : null]);
    const result = JSON.stringify(outcome);
    assert.ok([tokenKey, attempt.receipt, ...Object.values(TOKENS)].every((value) => !result.includes(value)), "Private material escaped");
  }
});
