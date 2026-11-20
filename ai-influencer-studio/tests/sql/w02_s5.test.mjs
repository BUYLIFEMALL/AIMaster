// W02-W00 S5 후보(신뢰 근거 접수 ID 등록·무효화·조회 후보·늦은 권한 근거)의 격리 시험 (2026-11-21, CC-SNS-01, Master msg_07c25e12ee5e).
// 실행: node --test tests/sql/w02_s5.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02s5_20261121만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + 대역 + W01 4개 + U1~U5a + S1 A2 + S2 A4 + 시험 키 1 + S3 A2 + S4 A2 + S5.
// ★ 합성: 신뢰 근거는 시험(postgres = 서버 대역)이 넣는 fixture뿐. 실제 공급자 호출·실제 키 0. 공급자 'synth'. 통화 XTS.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02s5_20261121";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4", "u5"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const S1 = rd("candidates", "aif_w02_s1_candidate.sql");
const S2 = rd("candidates", "aif_w02_s2_candidate.sql");
const S3 = rd("candidates", "aif_w02_s3_candidate.sql");
const S4 = rd("candidates", "aif_w02_s4_candidate.sql");
const CANDIDATE = rd("candidates", "aif_w02_s5_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_s5_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("S5 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

const EXTRA_FIXTURE = `
create table auth.users (id uuid primary key, email text);
create table public.aif_projects (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), revision integer not null default 1);
create table public.qa_gate (name text primary key);
grant select on public.qa_gate to service_role;`;

const TARGET = requireLocalFixtureTarget();
const AVAILABLE = TARGET.available;
const SKIP = AVAILABLE ? {} : { skip: TARGET.reason };
const psqlArgs = (db) => TARGET.docker.psqlArgs(db);
function run(sql, db = DB) {
  const r = TARGET.docker.runSync(psqlArgs(db), { input: sql });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}
function q(sql, db = DB) { const r = run(sql, db); assert.equal(r.ok, true, `SQL 실패: ${r.err}\n${sql.slice(0, 300)}`); return r.out; }
function session(sql) {
  const started = Date.now();
  return new Promise((resolve) => {
    const p = TARGET.docker.spawn(psqlArgs(DB)); let out = "", err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim(), ms: Date.now() - started }));
    p.stdin.end(sql);
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const errOf = (r) => r.err.replace(/^[\s\S]*?ERROR:\s*/, "").split("\n")[0];
const lines = (s) => s.split("\n").filter((l) => l !== "");
const lastLine = (s) => { const l = lines(s); return l[l.length - 1]; };
const firstJson = (s) => JSON.parse(lines(s).find((l) => l.startsWith("{")));
async function poll(sql, ok, label, ms = 8000) {
  const until = Date.now() + ms;
  for (;;) { const v = q(sql); if (ok(v)) return v; if (Date.now() > until) throw new Error(`확인 지점 시간 초과: ${label} (${v})`); await wait(50); }
}
async function runQuiet(sql) {
  for (let i = 0; i < 20; i++) {
    const r = run(sql);
    if (r.ok || !/could not obtain lock on relation/.test(errOf(r))) return r;
    assert.equal(q(`select count(*) from pg_stat_activity where datname = '${DB}' and backend_type = 'client backend' and pid <> pg_backend_pid();`), "0", "다른 시험 연결이 잠금을 쥐고 있습니다");
    await wait(200);
  }
  throw new Error("시험 밖 잠금이 4초 넘게 계속됩니다");
}

let seq = 0;
const uid = () => `00000000-0000-4000-8000-${(++seq).toString(16).padStart(12, "0")}`;
function newMember({ account = null } = {}) {
  const id = uid();
  q(`insert into auth.users (id, email) values ('${id}', 'u${seq}@example.test');
     insert into public.profiles (id) values ('${id}');
     insert into public.qa_quota (user_id, quota_bytes, retention_days, unlimited_retention) values ('${id}', null, 30, false);
     insert into public.aif_member_exec_state (user_id, consent_version) values ('${id}', 1);
     insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${id}', 'XTS', 1000, 'Etc/UTC');`);
  const acct = account ?? `acct-${seq}`;
  q(`insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${acct}', '${id}');`);
  return { id, acct };
}
const call = (name, args) => JSON.parse(lastLine(q(`set role service_role;\nselect public.aif_w02_${name}(${args});`)));
const GRAPH = `[{"step_key": "img", "estimated_cost": 2}, {"step_key": "vid", "estimated_cost": 3, "after": "img"}]`;
let keyN = 0;
function startedStep(m, { authorize = true } = {}) {
  const p = q(`insert into public.aif_projects (user_id) values ('${m}') returning id;`);
  const pf = call("preflight", `'${m}', '${p}', '{}'::jsonb, '${GRAPH}'::jsonb, 'XTS', 600`);
  const job = call("start", `'${m}', '${p}', '${pf.preflight_id}', 'u5b-key-${++keyN}-000'`).job_id;
  const step = q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`);
  const tok = call("claim", `'${m}', '${step}', 'server', 300`).fencing_token;
  if (authorize) assert.equal(call("authorize_submit", `'${m}', '${step}', 1, ${tok}`).authorized, true);
  return { job, step, tok, rk: q(`select request_key from public.aif_job_steps where id = '${step}';`) };
}
const sig = (rk, extra = []) => JSON.stringify([...(rk ? [{ kind: "request_key", value: rk }] : []), ...extra]);
const recon = (acct, line, signals, { cur = "XTS", amount = "2.5", src = "fixture:batch-1" } = {}) =>
  call("reconcile_invoice_line", `'synth', '${acct}', '${line}', '${signals}'::jsonb, '${cur}', ${amount}, '${src}'`);
const reconSql = (acct, line, signals, { cur = "XTS", amount = "2.5", src = "fixture:batch-1" } = {}) =>
  `select public.aif_w02_reconcile_invoice_line('synth', '${acct}', '${line}', '${signals}'::jsonb, '${cur}', ${amount}, '${src}');`;
const entry = (s) => q(`select cost_status || ':' || amount::numeric(12,4) || ':' || budget_day from public.aif_budget_entries where step_id = '${s}';`);
const ledger = () => q(`select (select count(*) from public.aif_invoice_lines) || '/' || (select count(*) from public.aif_invoice_lines where outcome = 'applied')
  || '|' || (select count(*) from public.aif_cost_conflicts) || '|' || (select count(*) from public.aif_budget_entries where cost_status = 'confirmed');`);
const lineOf = (acct, line) => q(`select outcome || ':' || coalesce(reason, '-') || ':' || (step_id is not null) from public.aif_invoice_lines where provider = 'synth' and account = '${acct}' and line_no = '${line}';`);
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)) || ':' || coalesce(proacl::text, '-'), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%'), '-')
  || '|' || coalesce((select string_agg(tgname || ':' || tgenabled::text, ',' order by tgname) from pg_trigger where tgrelid = 'public.aif_job_steps'::regclass and not tgisinternal), '-');`);

let gateSeq = 0;
const waitGate = (g, tag) => `/* ${tag} */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${g}') loop perform pg_sleep(0.02); end loop; end $g$;`;
async function gatedRace({ aSql, bSql }) {
  const n = ++gateSeq, ga = `a${n}`, gb = `b${n}`;
  const a = session(`set application_name = 's1_a';\nset role service_role;\nbegin;\n${aSql}\n${waitGate(ga, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's1_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const baseline = ledger();
  const b = session(`set application_name = 's1_b';\nset role service_role;\nbegin;\n${bSql}\n${waitGate(gb, "qa_wait_b")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 's1_b' and a.application_name = 's1_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const whileBlocked = ledger();
  q(`insert into public.qa_gate (name) values ('${ga}');`);
  const ra = await a;
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's1_b' and query like '%qa_wait_b%';`, (v) => v === "1", "B 관문 도착");
  const afterA = ledger();
  q(`insert into public.qa_gate (name) values ('${gb}');`);
  const rb = await b;
  assert.equal(ra.ok, true, ra.err); assert.equal(rb.ok, true, rb.err);
  return { a: ra, b: rb, baseline, whileBlocked, afterA, final: ledger() };
}
async function lockOrderProbe({ holdSql, bSql, probes, extra = null }) {
  const n = ++gateSeq, gx = `x${n}`;
  const x = session(`set application_name = 's1_x';\nbegin;\n${holdSql}\n${waitGate(gx, "qa_wait_x")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's1_x' and query like '%qa_wait_x%';`, (v) => v === "1", "X 관문 도착");
  const b = session(`set application_name = 's1_b';\nset role service_role;\n${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity x where b.datname = '${DB}' and x.datname = '${DB}'
      and b.application_name = 's1_b' and x.application_name = 's1_x' and b.wait_event_type = 'Lock' and x.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 X에 막힘");
  const held = {};
  for (const [label, table, id] of probes) {
    const where = table === "aif_billing_bind_locks" ? `provider = 'synth' and account = '${id}'`
      : `${["aif_member_exec_state", "aif_budget_limits"].includes(table) ? "user_id" : "id"} = '${id}'`;
    held[label] = !run(`begin;\nselect 1 from public.${table} where ${where} for update nowait;\nrollback;`).ok;
  }
  const extraOut = extra ? q(extra) : null;
  q(`insert into public.qa_gate (name) values ('${gx}');`);
  const rx = await x, rb = await b;
  assert.equal(rx.ok, true, rx.err); assert.equal(rb.ok, true, rb.err);
  return { held, b: rb, extra: extraOut };
}

let createdOid = null, PRE = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(A1_FIXTURE); q(EXTRA_FIXTURE);
  for (const w of W01) q(w);
  for (const u of [...UNITS, S1, S2]) q(`begin;\n${u}\ncommit;`);
  q(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (1, decode(repeat('11', 32), 'hex'));`);
  q(`begin;\n${S3}\ncommit;`);
  q(`begin;\n${S4}\ncommit;`);
  PRE = shape();
});
after(() => {
  if (!AVAILABLE) return;
  if (!createdOid) throw new Error(`[수동 확인 필요] ${DB}를 이 실행이 만들었으나 oid를 확보하지 못해 자동 삭제하지 않았습니다.`);
  const now = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!now.ok) throw new Error(`${DB}의 oid를 다시 읽지 못했습니다 — 지우지 않았습니다: ${now.err}`);
  if (now.out !== createdOid) throw new Error(`${DB}의 oid가 만든 것(${createdOid})과 다릅니다(${now.out || "없음"}) — 지우지 않았습니다.`);
  const drop = run(`drop database ${DB} with (force);`, "postgres");
  if (!drop.ok) throw new Error(`${DB}를 지우지 못했습니다: ${drop.err}`);
  const left = run(`select count(*) from pg_database where datname = '${DB}' or oid = ${createdOid};`, "postgres");
  if (!left.ok || left.out !== "0") throw new Error(`${DB}가 남아 있습니다: ${left.err || left.out}`);
});

// ── S2 도우미 ──
const target = (m, s, acct) => q(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'synth', '${acct}');`);
const authArgs = (m, s) => `'${m}', '${s.step}', 1, ${s.tok}`;
const authorize = (m, s) => call("authorize_submit", authArgs(m, s));
const authSql = (m, s) => `select public.aif_w02_authorize_submit(${authArgs(m, s)});`;
// 등록부는 원문이 없으므로 그 시도의 행을 단계로 찾고, 차단 키가 고정 키로 다시 계산한 값과 같은지 대조
const regOf = (s) => q(`select coalesce(string_agg(b.provider || '/' || b.account || '/' || b.kind || '/' || (b.binding_digest = public.aif_w02_s2_digest(b.digest_version, b.key_version, b.kind, b.provider, b.account, st.request_key))
    || '/' || (b.step_id = st.id) || '/' || b.attempt || '/' || (b.user_id = st.user_id) || '/' || (b.invalidated_at is null), ','), '-')
  from public.aif_binding_signals b join public.aif_job_steps st on st.id = '${s.step}' where b.step_id = st.id;`);
const regRows = (acct) => q(`select count(*) from public.aif_binding_signals where account = '${acct}';`);
const digestOf = (acct, value, dv = 1, kv = 1) => `public.aif_w02_s2_digest(${dv}::smallint, ${kv}::smallint, 'request_key', 'synth', '${acct}', '${value}')`;
// 시험이 등록부에 직접 넣는 합성 행(차단 키 = v1·키 1)
const synthRow = (acct, value, step, m, extra = "") => `insert into public.aif_binding_signals (binding_digest, digest_version, key_version, kind, provider, account, step_id, attempt, user_id${extra ? ", " + extra.split("=")[0] : ""})
  values (${digestOf(acct, value)}, 1, 1, 'request_key', 'synth', '${acct}', '${step}', 1, '${m}'${extra ? ", " + extra.split("=")[1] : ""});`;
const regAll = () => q(`select count(*) || '/' || count(*) filter (where tombstoned_at is not null) from public.aif_binding_signals;`);
const deleteJobsSql = (jobs) => `select public.aif_w02_s2_delete_jobs(array[${jobs.map((j) => `'${j}'`).join(", ")}]::uuid[]);`;
const regConf = (acct) => q(`select coalesce(string_agg(reason, ',' order by reason), '-') from public.aif_binding_register_conflicts where account = '${acct}';`);
const lockRows = (acct) => q(`select count(*) from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}';`);
const intentOf = (s) => q(`select (submit_intent_at is not null)::text from public.aif_job_steps where id = '${s.step}';`);
const lockRowSql = (acct) => `insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;
      select 1 from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}' for update;`;
const s2snap = () => q(`select (select count(*) from public.aif_step_billing_targets) || '|' || (select count(*) from public.aif_binding_signals)
  || '|' || (select count(*) from public.aif_binding_register_conflicts) || '|' || (select count(*) from public.aif_billing_bind_locks)
  || '|' || (select count(*) from public.aif_job_steps where submit_intent_at is not null);`);

// ── S3 도우미 ──
const backfill = (s) => q(`select public.aif_w02_s3_backfill_attempt('${s.step}', 1);`);
const backfillSql = (s) => `select public.aif_w02_s3_backfill_attempt('${s.step}', 1);`;
const unregistered = () => q(`select coalesce(string_agg(step_id::text, ',' order by provider, account, step_id), '-') from public.aif_w02_s3_find_unregistered();`);
const mapOff = (acct) => q(`delete from public.aif_billing_accounts where provider = 'synth' and account = '${acct}';`);
const mapOn = (acct, m) => q(`insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${acct}', '${m}');`);
// 매핑을 잠시 빼 둔 채 허가 → 등록이 건너뛰어진(허가됨·대상 동결·미등록) 시도를 만든다
function unregisteredAttempt(m, acct) {
  const s = startedStep(m, { authorize: false }); target(m, s, acct);
  mapOff(acct); assert.equal(authorize(m, s).authorized, true); mapOn(acct, m);
  assert.equal(regOf(s), "-"); assert.equal(intentOf(s), "true");
  return s;
}
async function twoConn({ aSql, aRole, bSql, bRole, probe = null }) {
  const g = `tc${++gateSeq}`;
  const setRole = (r) => (r ? `set role ${r};\n` : "");
  const a = session(`set application_name = 's5_a';\n${setRole(aRole)}begin;\n${aSql}\n${waitGate(g, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's5_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 's5_b';\n${setRole(bRole)}${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 's5_b' and a.application_name = 's5_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const probed = probe ? probe() : null;
  q(`insert into public.qa_gate (name) values ('${g}');`);
  return { a: await a, b: await b, probed };
}
const heldNow = (table, where) => !run(`begin;\nselect 1 from public.${table} where ${where} for update nowait;\nrollback;`).ok;
const outOf = (r) => lines(r.out).find((l) => /^[a-z_]+$/.test(l));

// ── S4 도우미 ──
const recon4 = (acct, line, signals, { cur = "XTS", amount = "2.5", src = "fixture:batch-1" } = {}) =>
  call("s4_reconcile_invoice_line", `'synth', '${acct}', '${line}', '${signals}'::jsonb, '${cur}', ${amount}, '${src}'`);
const recon4Sql = (acct, line, signals, { cur = "XTS", amount = "2.5", src = "fixture:batch-1" } = {}) =>
  `select public.aif_w02_s4_reconcile_invoice_line('synth', '${acct}', '${line}', '${signals}'::jsonb, '${cur}', ${amount}, '${src}');`;
function registered(m, acct) { const s = startedStep(m, { authorize: false }); target(m, s, acct); assert.equal(authorize(m, s).authorized, true); assert.notEqual(regOf(s), "-"); return s; }
const notesOf = (acct, line) => q(`select coalesce(string_agg(note, ',' order by note), '-') from public.aif_w02_s4_line_notes where account = '${acct}' and line_no = '${line}';`);
const lineSnap = () => q(`select (select count(*) from public.aif_invoice_lines) || '|' || (select count(*) from public.aif_cost_conflicts) || '|' || (select count(*) from public.aif_billing_bind_locks)
  || '|' || (select count(*) from public.aif_w02_s4_line_notes) || '|' || (select count(*) from public.aif_budget_entries where cost_status = 'confirmed');`);
const keyLoss = () => q(`alter table public.aif_w02_s2_hmac_keys disable trigger aif_w02_s2_hmac_keys_guard; delete from public.aif_w02_s2_hmac_keys where key_version = 1;
     alter table public.aif_w02_s2_hmac_keys enable trigger aif_w02_s2_hmac_keys_guard;`);
const keyRestore = () => q(`alter table public.aif_w02_s2_hmac_keys disable trigger aif_w02_s2_hmac_keys_guard; insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (1, decode(repeat('11', 32), 'hex'));
     alter table public.aif_w02_s2_hmac_keys enable trigger aif_w02_s2_hmac_keys_guard;`);

// ── S5 도우미 ──
// 신뢰 근거(fixture) 한 건 넣기: 기본은 그 시도의 정확한 값(시도·회원·고정 요청 키·청구 대상 계정)
function evidence(m, s, acct, value, { key = null, attempt = 1, user = null, account = null, expires = "now() + interval '1 hour'", source = "fixture_self_send_response", issued = "now()" } = {}) {
  return q(`insert into public.aif_w02_s5_binding_evidence (step_id, attempt, user_id, provider, account, kind, value, source, correlation_request_key, issued_at, expires_at)
    values ('${s.step}', ${attempt}, '${user ?? m}', 'synth', '${account ?? acct}', 'provider_request_id', '${value}', '${source}', '${key ?? s.rk}', ${issued}, ${expires}) returning id;`);
}
const SOURCES = ["fixture_self_send_response", "fixture_poll_correlation"];
const snapPick = (s) => { const x = s.split("|"); return [x[0], x[1], x[2], x[3], x[5]]; }; // 등록·충돌·늦은 근거·승격·잠금 행(근거 소비 수 제외)
const regPid = (ev) => q(`select public.aif_w02_s5_register_provider_id('${ev}');`);
const regPidSql = (ev) => `select public.aif_w02_s5_register_provider_id('${ev}');`;
const evState = (ev) => q(`select coalesce(result, '-') || ':' || (consumed_at is not null) from public.aif_w02_s5_binding_evidence where id = '${ev}';`);
const pidRow = (acct, value) => q(`select coalesce((select (case when tombstoned_at is not null then 'tomb' when invalidated_at is not null then 'inv' else 'live' end) || ':' || coalesce(step_id::text, '-')
    from public.aif_binding_signals where binding_digest in (select public.aif_w02_s2_digest(v::smallint, k.key_version, 'provider_request_id', 'synth', '${acct}', '${value}')
      from unnest(array[1, 2]) v, public.aif_w02_s2_hmac_keys k where k.secret is not null)), '-');`);
const pidSig = (value) => JSON.stringify([{ kind: "provider_request_id", value }]);
const lateCount = (acct) => q(`select count(*) from public.aif_late_authority_records where account = '${acct}';`);
const invalidate = (acct, value, kind = "provider_request_id") => q(`select public.aif_w02_s5_invalidate('synth', '${acct}', '${kind}', '${value}', 'fixture:reason');`);
const s5snap = () => q(`select (select count(*) from public.aif_binding_signals) || '|' || (select count(*) from public.aif_binding_register_conflicts) || '|' || (select count(*) from public.aif_late_authority_records)
  || '|' || (select count(*) from public.aif_lookup_candidates where promoted_at is not null) || '|' || (select count(*) from public.aif_w02_s5_binding_evidence where consumed_at is not null)
  || '|' || (select count(*) from public.aif_billing_bind_locks);`);
let pidN = 0;
const pid = () => `pid-${++pidN}-${Date.now() % 100000}`;

// ── 적용 전·전제 ──
test("적용 전: S5 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, async () => {
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S5_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE);
});

test("이전 객체 가드: S4·S3·S2·S1 기록이 고정판·지금 지문과 다르거나 S2 가드 자기 일관 변형·S5 객체 선존재면 무변경 중단", SKIP, () => {
  for (const [sql, re] of [
    [`update public.aif_w02_s4_objects set fingerprint = 'x' where object_name = 'aif_w02_s4_resolve';`, /AIF_W02_S5_PREREQ_DRIFT: S4 fixed definition/],
    [`grant execute on function public.aif_w02_s4_resolve(text, text, jsonb) to service_role;`, /AIF_W02_S5_PREREQ_DRIFT: S4$/],
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_s2_signal_update_guard()'::regprocedure), 'raise exception ''AIF_IMMUTABLE', 'raise exception  ''AIF_IMMUTABLE'); end $d$;
      update public.aif_w02_s2_objects set fingerprint = (select md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
        from pg_proc p where p.proname = 'aif_w02_s2_signal_update_guard') where object_name = 'aif_w02_s2_signal_update_guard';`, /AIF_W02_S5_PREREQ_DRIFT: S2 fixed definition/],
    [`update public.aif_w02_s3_objects set fingerprint = 'x' where object_kind = 'table';`, /AIF_W02_S5_PREREQ_DRIFT: S3 fixed definition/],
    [`grant execute on function public.aif_w02_s1_row_immutable() to service_role;`, /AIF_W02_S5_PREREQ_DRIFT: S1$/],
    [`create table public.aif_lookup_candidates (id int);`, /S5 objects already exist/],
  ]) {
    const r = run(`begin;\n${sql}\n${CANDIDATE}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re, sql);
  }
  assert.equal(shape(), PRE);
});

test("적용: 한 트랜잭션으로 성공 — S5 함수 API 실행 0, 표 7개 RLS·API 권한 0, S2 가드 덮어쓰기(이전 md5·ACL 백업, ACL 보존), 지문 12행", SKIP, () => {
  const before = q(`select md5(pg_get_functiondef('public.aif_w02_s2_signal_update_guard()'::regprocedure)) || '|' || proacl::text from pg_proc where proname = 'aif_w02_s2_signal_update_guard';`);
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(before, "b17037553dfb5bc5243ccc0634058927|{postgres=X/postgres}");
  assert.equal(q(`select definition_md5 || '|' || acl_before || '|' || (applied_md5 <> definition_md5) from public.aif_w02_s5_overlay_backup;`), "b17037553dfb5bc5243ccc0634058927|{postgres=X/postgres}|true");
  assert.equal(q(`select proacl::text from pg_proc where proname = 'aif_w02_s2_signal_update_guard';`), "{postgres=X/postgres}");
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon','authenticated','service_role']) r(role)
    where n.nspname = 'public' and p.proname like 'aif\\_w02\\_s5\\_%' and has_function_privilege(r.role, p.oid, 'execute');`), "0");
  const T7 = ['aif_w02_s5_binding_evidence','aif_lookup_candidates','aif_late_authority_records','aif_w02_s5_invalidations','aif_w02_s5_invalidation_plan','aif_w02_s5_overlay_backup','aif_w02_s5_objects'];
  assert.equal(q(`select count(*) filter (where relrowsecurity) || '/' || count(*) from pg_class where relname in (${T7.map((x) => `'${x}'`).join(",")});`), "7/7");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r, unnest(array[${T7.map((x) => `'public.${x}'`).join(",")}]) t
    where has_table_privilege(r, t, 'select') or has_table_privilege(r, t, 'insert') or has_table_privilege(r, t, 'update');`), "0");
  assert.equal(q(`select string_agg(object_kind || '=' || n, ',' order by object_kind) from (select object_kind, count(*) n from public.aif_w02_s5_objects group by object_kind) x;`), "function=5,table=7");
});

// ── 등록 판정표 ──
test("등록 판정표: registered(근거 소비) / 같은 근거 재실행 already_consumed(0쓰기) / 같은 시도 다른 근거 idempotent / 다른 시도 이미 유효 other_attempt / 상관 키·회원·시도 불일치 mismatch(소비) / 만료 expired(소비) / 단계 사라짐 step_missing", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct), b = registered(m, acct);
  const v1 = pid();
  const e1 = evidence(m, a, acct, v1);
  assert.equal(regPid(e1), "registered"); assert.equal(evState(e1), "registered:true"); assert.equal(pidRow(acct, v1), `live:${a.step}`);
  const snap = s5snap();
  assert.equal(regPid(e1), "already_consumed"); assert.equal(s5snap(), snap);
  const e2 = evidence(m, a, acct, ` ${v1} `, { source: "fixture_poll_correlation" });
  assert.equal(regPid(e2), "idempotent"); assert.equal(evState(e2), "idempotent:true");
  const e3 = evidence(m, b, acct, v1);
  assert.equal(regPid(e3), "other_attempt"); assert.equal(pidRow(acct, v1), `live:${a.step}`);
  assert.equal(q(`select count(*) from public.aif_binding_register_conflicts where step_id = '${b.step}' and reason = 'other_attempt';`), "1");
  const before = s5snap();
  const e4 = evidence(m, b, acct, pid(), { key: "rk-wrong-0000" }); assert.equal(regPid(e4), "mismatch"); assert.equal(evState(e4), "mismatch:true");
  const { id: other } = newMember();
  const e5 = evidence(m, b, acct, pid(), { user: other }); assert.equal(regPid(e5), "mismatch"); assert.equal(evState(e5), "mismatch:true");
  const e6 = evidence(m, b, acct, pid(), { attempt: 2 }); assert.equal(regPid(e6), "mismatch");
  const e7 = evidence(m, b, acct, pid(), { expires: "now() + interval '1 millisecond'" }); q(`select pg_sleep(0.02);`);
  assert.equal(regPid(e7), "expired"); assert.equal(evState(e7), "expired:true");
  const after = s5snap().split("|"), bb = before.split("|");
  assert.deepEqual([after[0], after[1], after[2], after[3], after[5]], [bb[0], bb[1], bb[2], bb[3], bb[5]]);
  const gone = registered(m, acct); const eg = evidence(m, gone, acct, pid());
  q(deleteJobsSql([gone.job]));
  assert.equal(regPid(eg), "step_missing"); assert.equal(evState(eg), "step_missing:true");
});

test("재시도 가능 0쓰기: 청구 대상 없음 no_target / 근거 계정 ≠ 대상 계정 target_mismatch / 매핑 없음 unmapped / 키 유실 key_missing / 회원 정책 행 없음 member_state_missing — 근거 미소비·등록·잠금 행 불변, 원인 복구 뒤 registered", SKIP, () => {
  const { id: m, acct } = newMember();
  const nt = startedStep(m); // 허가됐지만 대상 없음
  const e1 = evidence(m, nt, acct, pid());
  const a = registered(m, acct);
  const before = s5snap();
  assert.equal(regPid(e1), "no_target"); assert.equal(evState(e1), "-:false");
  const e2 = evidence(m, a, acct, pid(), { account: `${acct}-other` }); assert.equal(regPid(e2), "target_mismatch");
  const v = pid(); const e3 = evidence(m, a, acct, v);
  mapOff(acct); assert.equal(regPid(e3), "unmapped"); mapOn(acct, m);
  keyLoss(); assert.equal(regPid(e3), "key_missing"); keyRestore();
  const pol = q(`select consent_version::text from public.aif_member_exec_state where user_id = '${m}';`);
  q(`delete from public.aif_member_exec_state where user_id = '${m}';`);
  assert.equal(regPid(e3), "member_state_missing");
  q(`insert into public.aif_member_exec_state (user_id, consent_version) values ('${m}', ${pol});`);
  const after = s5snap().split("|"), bb = before.split("|");
  assert.deepEqual([after[0], after[1], after[2], after[4]], [bb[0], bb[1], bb[2], bb[4]]);
  assert.equal(evState(e3), "-:false");
  assert.equal(regPid(e3), "registered"); assert.equal(pidRow(acct, v), `live:${a.step}`);
});

test("조회 후보는 근거 아님: A의 후보 값이 B의 검증 등록을 막지 않음, A 후보는 승격 0·B 후보는 승격 / 등록 전 S4 청구 unresolved, 등록 뒤 새 항목은 B로 applied", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct), b = registered(m, acct);
  const v = pid();
  q(`insert into public.aif_lookup_candidates (step_id, attempt, provider, account, kind, value, reported_by) values ('${a.step}', 1, 'synth', '${acct}', 'provider_request_id', '${v}', 'executor'),
     ('${b.step}', 1, 'synth', '${acct}', 'provider_request_id', '${v}', 'caller');`);
  assert.equal(recon4(acct, "CAND-1", pidSig(v)).reason, "unresolved");
  assert.equal(pidRow(acct, v), "-");
  assert.equal(regPid(evidence(m, b, acct, v)), "registered");
  assert.equal(q(`select string_agg((step_id = '${b.step}')::text || ':' || (promoted_at is not null), ',' order by (step_id = '${b.step}')) from public.aif_lookup_candidates where value = '${v}';`), "false:false,true:true");
  const ap = recon4(acct, "CAND-2", pidSig(v)); assert.equal(ap.outcome, "applied"); assert.equal(ap.step_id, b.step);
  const upd = run(`update public.aif_lookup_candidates set promoted_at = null where value = '${v}';`);
  assert.equal(upd.ok, false); assert.match(errOf(upd), /AIF_IMMUTABLE: aif_lookup_candidates/);
});

test("늦은 권한 근거(I18·I21): 청구 먼저(unresolved) → 등록 → 같은 계정·종류·값 원장마다 1건, 원장·충돌·비용·재개 0 / 재실행·추가 근거로 2건째 0 / 다른 계정·다른 종류 같은 문자열 0 / 등록이 먼저면 기록 0·청구 applied", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct);
  const v = pid();
  assert.equal(recon4(acct, "LATE-1", pidSig(v)).reason, "unresolved");
  assert.equal(recon4(acct, "LATE-2", JSON.stringify([{ kind: "provider_request_id", value: v }, { kind: "request_key", value: "rk-unknown-0001" }])).reason, "unresolved");
  const { id: m2, acct: acct2 } = newMember();
  assert.equal(recon4(acct2, "LATE-X", pidSig(v)).reason, "unresolved");     // 다른 계정
  assert.equal(recon4(acct, "LATE-K", sig(v)).reason, "unresolved");         // 같은 문자열, 다른 종류
  void m2;
  const lines0 = q(`select string_agg(to_jsonb(l)::text, '|' order by l.account, l.line_no) from public.aif_invoice_lines l where l.account in ('${acct}', '${acct2}');`);
  const conf0 = q(`select count(*) from public.aif_cost_conflicts where account in ('${acct}', '${acct2}');`);
  assert.equal(regPid(evidence(m, a, acct, v)), "registered");
  assert.equal(lateCount(acct), "2"); assert.equal(lateCount(acct2), "0");
  assert.equal(q(`select string_agg(line_no, ',' order by line_no) from public.aif_late_authority_records where account = '${acct}';`), "LATE-1,LATE-2");
  assert.equal(q(`select string_agg(to_jsonb(l)::text, '|' order by l.account, l.line_no) from public.aif_invoice_lines l where l.account in ('${acct}', '${acct2}');`), lines0);
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where account in ('${acct}', '${acct2}');`), conf0);
  assert.match(entry(a.step), /^reserved:/);
  assert.equal(regPid(evidence(m, a, acct, v)), "idempotent"); assert.equal(lateCount(acct), "2");
  assert.equal(recon4(acct, "LATE-1", pidSig(v)).replay, true);
  // 등록이 먼저
  const b = registered(m, acct); const w = pid();
  assert.equal(regPid(evidence(m, b, acct, w)), "registered"); const c0 = lateCount(acct);
  assert.equal(recon4(acct, "LATE-3", pidSig(w)).outcome, "applied"); assert.equal(lateCount(acct), c0);
  const upd = run(`update public.aif_late_authority_records set line_no = 'x' where account = '${acct}';`);
  assert.equal(upd.ok, false); assert.match(errOf(upd), /AIF_IMMUTABLE: aif_late_authority_records/);
});

test("무효화(한 방향): 유효 접수 ID 무효 표시·기록 → S4 청구 invalidated, 같은 값 등록 invalidated 충돌, 재무효화 already_invalidated / 되돌리기·계획 없는 직접 수정·삭제 거절 / 묘비 값은 변화 0, 무효 상태는 묘비가 돼도 유지", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct), b = registered(m, acct);
  const v = pid(); assert.equal(regPid(evidence(m, a, acct, v)), "registered");
  assert.equal(invalidate(acct, v), "invalidated"); assert.equal(pidRow(acct, v), `inv:${a.step}`);
  assert.equal(q(`select count(*) from public.aif_w02_s5_invalidations i join public.aif_binding_signals b on b.binding_digest = i.binding_digest where b.step_id = '${a.step}' and i.reason = 'fixture:reason';`), "1");
  assert.equal(invalidate(acct, v), "already_invalidated");
  assert.equal(recon4(acct, "INV-1", pidSig(v)).reason, "invalidated");
  assert.equal(regPid(evidence(m, b, acct, v)), "invalidated");
  assert.equal(invalidate(acct, pid()), "not_registered");
  assert.equal(q(`select public.aif_w02_s5_invalidate('synth', ' ${acct}', 'provider_request_id', 'x', 'r');`), "noncanonical");
  const err = (sql) => { const r = run(sql); assert.equal(r.ok, false, sql); return errOf(r); };
  const dig = q(`select binding_digest from public.aif_binding_signals where step_id = '${a.step}' and kind = 'provider_request_id';`);
  assert.match(err(`update public.aif_binding_signals set invalidated_at = null where binding_digest = '${dig}';`), /AIF_IMMUTABLE: aif_binding_signals/);
  const w = pid(); assert.equal(regPid(evidence(m, b, acct, w)), "registered");
  const dw = q(`select binding_digest from public.aif_binding_signals where step_id = '${b.step}' and kind = 'provider_request_id';`);
  assert.match(err(`update public.aif_binding_signals set invalidated_at = now() where binding_digest = '${dw}';`), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.match(err(`begin;\ninsert into public.aif_w02_s5_invalidation_plan (txid, binding_digest) values (pg_current_xact_id(), '${dw}');\nupdate public.aif_binding_signals set invalidated_at = now(), registered_at = now() where binding_digest = '${dw}';\ncommit;`), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.match(err(`delete from public.aif_binding_signals where binding_digest = '${dig}';`), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.match(err(`set role service_role;\nupdate public.aif_binding_signals set invalidated_at = now() where binding_digest = '${dw}';`), /permission denied/);
  // 무효 행의 작업을 지우면 묘비가 되어도 무효 상태 유지, 묘비 값 무효화는 변화 0
  assert.match(q(deleteJobsSql([a.job])), /"tombstoned": \d/);
  assert.equal(pidRow(acct, v), "tomb:-");
  assert.equal(q(`select (invalidated_at is not null)::text from public.aif_binding_signals where binding_digest = '${dig}';`), "true");
  assert.equal(invalidate(acct, v), "tombstoned");
});

test("실패 전체 원복: 늦은 권한 기록·후보 승격·근거 소비 각 지점 실패 주입 → 등록·기록·승격·소비 전부 그대로, 제거 뒤 registered", SKIP, () => {
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;`);
  for (const [on, table] of [["before insert on public.aif_late_authority_records", "aif_late_authority_records"],
    ["before update on public.aif_lookup_candidates", "aif_lookup_candidates"], ["after update on public.aif_w02_s5_binding_evidence", "aif_w02_s5_binding_evidence"]]) {
    const { id: m, acct } = newMember(); const a = registered(m, acct); const v = pid();
    assert.equal(recon4(acct, "F-1", pidSig(v)).reason, "unresolved");
    q(`insert into public.aif_lookup_candidates (step_id, attempt, provider, account, kind, value, reported_by) values ('${a.step}', 1, 'synth', '${acct}', 'provider_request_id', '${v}', 'executor');`);
    const e = evidence(m, a, acct, v);
    q(`create trigger qa_boom_t ${on} for each row execute function public.qa_boom();`);
    const before = s5snap();
    const r = run(regPidSql(e)); assert.equal(r.ok, false, on); assert.match(errOf(r), /QA_BOOM/, on);
    assert.equal(s5snap(), before, on); assert.equal(pidRow(acct, v), "-", on); assert.equal(evState(e), "-:false", on);
    q(`drop trigger qa_boom_t on public.${table};`);
    assert.equal(regPid(e), "registered", on); assert.equal(lateCount(acct), "1", on);
  }
  q(`drop function public.qa_boom();`);
});

test("송신 허가(§26-5 결합 확인 (가)(나)): 두 출처 각각 — 허가 없는 단계(대상 미리 심음)·허가 전 시각 근거는 not_authorized(근거만 소비, 등록·충돌·늦은 근거·승격·잠금 행 0) / 과잉 거절 없음: 허가 뒤 근거는 uncertain+hold_reason·작업 취소 시도에서도 registered", SKIP, () => {
  const { id: m, acct } = newMember();
  const u = startedStep(m, { authorize: false }); target(m, u, acct);
  const a = registered(m, acct);
  const before = s5snap();
  for (const source of SOURCES) {
    const e1 = evidence(m, u, acct, pid(), { source });
    assert.equal(regPid(e1), "not_authorized", source); assert.equal(evState(e1), "not_authorized:true", source);
    const e2 = evidence(m, a, acct, pid(), { source, issued: "now() - interval '1 hour'" });
    assert.equal(regPid(e2), "not_authorized", source); assert.equal(evState(e2), "not_authorized:true", source);
  }
  assert.deepEqual(snapPick(s5snap()), snapPick(before));
  assert.equal(intentOf(u), "false");
  for (const source of SOURCES) {
    const h = registered(m, acct), c = registered(m, acct);
    q(`update public.aif_job_steps set status = 'uncertain', hold_reason = 'global_pause' where id = '${h.step}';`);
    q(`update public.aif_jobs set cancel_requested_at = now() where id = '${c.job}';`);
    const vh = pid(), vc = pid();
    assert.equal(regPid(evidence(m, h, acct, vh, { source })), "registered", source); assert.equal(pidRow(acct, vh), `live:${h.step}`, source);
    assert.equal(regPid(evidence(m, c, acct, vc, { source })), "registered", source); assert.equal(pidRow(acct, vc), `live:${c.step}`, source);
  }
});

test("값 정규형(S2 공통 aif_w02_s2_canon_account = 공백 제거 + NFC): 원장·후보 NFD, 근거 NFC → 늦은 근거 1(정규형 키)·후보 승격 / 다른 계정·다른 종류의 같은 문자열 0 / 원장·서명·충돌 불변 / NFD 근거 재등록은 idempotent·기록 증가 0 / 뒤 NFC 청구는 applied", SKIP, () => {
  const { id: m, acct } = newMember(); const { acct: acct2 } = newMember();
  const a = registered(m, acct);
  const base = `nf${++pidN}`;
  const nfdJson = (kind) => `[{"kind":"${kind}","value":" ${base}-e\\u0301\\u1100\\u1161 "}]`;      // jsonb가 \\u를 풀어 NFD 문자 + 앞뒤 공백
  const nfcSql = `${base}-' || U&'\\00E9\\AC00' || '`;                                             // 근거·조회 값(NFC)
  const nfdSql = `${base}-' || U&'\\0065\\0301\\1100\\1161' || '`;
  assert.equal(q(`select (U&'\\0065\\0301\\1100\\1161' <> U&'\\00E9\\AC00')::text || ':' || (public.aif_w02_s2_canon_account(U&' \\0065\\0301\\1100\\1161 ') = U&'\\00E9\\AC00')::text;`), "true:true");
  assert.equal(recon4(acct, "NF-1", nfdJson("provider_request_id")).reason, "unresolved");
  assert.equal(recon4(acct2, "NF-X", nfdJson("provider_request_id")).reason, "unresolved");
  assert.equal(recon4(acct, "NF-K", nfdJson("request_key")).reason, "unresolved");
  q(`insert into public.aif_lookup_candidates (step_id, attempt, provider, account, kind, value, reported_by) values ('${a.step}', 1, 'synth', '${acct}', 'provider_request_id', '${nfdSql}', 'executor');`);
  const lines0 = q(`select string_agg(to_jsonb(l)::text, '|' order by l.account, l.line_no) from public.aif_invoice_lines l where l.account in ('${acct}', '${acct2}');`);
  const conf0 = q(`select count(*) from public.aif_cost_conflicts where account in ('${acct}', '${acct2}');`);
  assert.equal(regPid(evidence(m, a, acct, nfcSql)), "registered");
  assert.equal(lateCount(acct), "1"); assert.equal(lateCount(acct2), "0");
  assert.equal(q(`select line_no || ':' || (record_key = md5(jsonb_build_array('synth', '${acct}', 'NF-1', 'provider_request_id', '${nfcSql}', 'late_authority')::text))::text
    from public.aif_late_authority_records where account = '${acct}';`), "NF-1:true");
  assert.equal(q(`select (promoted_at is not null)::text from public.aif_lookup_candidates where step_id = '${a.step}';`), "true");
  assert.equal(q(`select string_agg(to_jsonb(l)::text, '|' order by l.account, l.line_no) from public.aif_invoice_lines l where l.account in ('${acct}', '${acct2}');`), lines0);
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where account in ('${acct}', '${acct2}');`), conf0);
  assert.equal(regPid(evidence(m, a, acct, nfdSql)), "idempotent"); assert.equal(lateCount(acct), "1");
  assert.equal(pidRow(acct, nfcSql), `live:${a.step}`); assert.equal(pidRow(acct, nfdSql), `live:${a.step}`);
  const ap = recon4(acct, "NF-2", `[{"kind":"provider_request_id","value":"${base}-\\u00e9\\uac00"}]`); assert.equal(ap.outcome, "applied"); assert.equal(ap.step_id, a.step);
});

// ── 두 연결 ──
test("두 연결(C9l): 결합 잠금 행 대기 중 유효기간 경과 → expired(근거만 소비)·등록·충돌·늦은 근거·승격 0·잠금 행 수 불변 / 설정 행 FOR UPDATE 대기 중 경과 → 같음 / 충분한 유효기간이면 대기 뒤 registered", SKIP, async () => {
  const { id: m, acct } = newMember();
  const untilExpired = (e) => () => q(`select pg_sleep(greatest(0, extract(epoch from expires_at - clock_timestamp())) + 0.2) from public.aif_w02_s5_binding_evidence where id = '${e}';
    select (expires_at < clock_timestamp())::text from public.aif_w02_s5_binding_evidence where id = '${e}';`);
  const holds = { bind: `select 1 from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}' for update;`, config: `select 1 from public.aif_w02_s2_digest_config for update;` };
  for (const [label, aSql] of Object.entries(holds)) {
    const a = registered(m, acct); const v = pid();
    const e = evidence(m, a, acct, v, { expires: "now() + interval '3 seconds'" });
    const before = s5snap();
    const r = await twoConn({ aSql, aRole: null, bSql: regPidSql(e), bRole: null, probe: untilExpired(e) });
    assert.equal(lastLine(r.probed), "true", label);
    assert.equal(r.b.ok, true, r.b.err); assert.equal(outOf(r.b), "expired", label); assert.equal(evState(e), "expired:true", label);
    assert.deepEqual(snapPick(s5snap()), snapPick(before), label); assert.equal(pidRow(acct, v), "-", label);
  }
  const a = registered(m, acct); const v = pid(); const e = evidence(m, a, acct, v);
  const r = await twoConn({ aSql: holds.bind, aRole: null, bSql: regPidSql(e), bRole: null, probe: () => q(`select pg_sleep(0.5);`) });
  assert.equal(outOf(r.b), "registered"); assert.equal(pidRow(acct, v), `live:${a.step}`);
});

test("두 연결(C9l, 새 결합 행): 그 계정 결합 잠금 행이 없는 상태에서 등록이 새 행을 만든 뒤 설정 행 대기 중 만료 → expired·근거만 소비, 새 결합 행은 되돌려져 재등장 0(대기 중·끝난 뒤 모두 0), 등록·충돌·늦은 근거·승격 불변", SKIP, async () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct); const v = pid();
  q(`delete from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}';`);   // 준비: 이 계정은 결합 잠금 행 없음
  assert.equal(lockRows(acct), "0");
  const e = evidence(m, a, acct, v, { expires: "now() + interval '3 seconds'" });
  const before = s5snap();
  const r = await twoConn({ aSql: `select 1 from public.aif_w02_s2_digest_config for update;`, aRole: null, bSql: regPidSql(e), bRole: null,
    probe: () => {
      // B는 새 결합 행을 이미 삽입(그 표 RowExclusiveLock 보유)했고, 설정 행을 쥔 A에 막혀 있다
      const blockedAt = q(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
        and b.application_name = 's5_b' and a.application_name = 's5_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid))
        and exists (select 1 from pg_locks l where l.pid = b.pid and l.granted and l.mode = 'RowExclusiveLock' and l.relation = 'public.aif_billing_bind_locks'::regclass);`);
      q(`select pg_sleep(greatest(0, extract(epoch from expires_at - clock_timestamp())) + 0.2) from public.aif_w02_s5_binding_evidence where id = '${e}';`);
      return [blockedAt, lockRows(acct), q(`select (expires_at < clock_timestamp())::text from public.aif_w02_s5_binding_evidence where id = '${e}';`)];
    } });
  assert.deepEqual(r.probed, ["1", "0", "true"]);   // 설정 행에서 대기 · 다른 연결에서 새 행 안 보임 · 해제 전 만료
  assert.equal(r.b.ok, true, r.b.err); assert.equal(outOf(r.b), "expired"); assert.equal(evState(e), "expired:true");
  assert.equal(lockRows(acct), "0");
  assert.deepEqual(snapPick(s5snap()), snapPick(before)); assert.equal(pidRow(acct, v), "-");
});

test("두 연결: 등록이 결합 잠금 행을 쥐면 S4 청구는 자기 회원·작업·단계를 쥔 채 대기 → 등록 뒤 applied / 같은 값 두 시도 근거 동시 → 하나 registered·하나 other_attempt / 무효화 먼저 → 등록은 대기 뒤 invalidated", SKIP, async () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct), b = registered(m, acct), c = registered(m, acct);
  const v = pid(); const ea = evidence(m, a, acct, v);
  let r = await twoConn({ aSql: regPidSql(ea), aRole: null, bSql: recon4Sql(acct, "TC-1", sig(c.rk)), bRole: "service_role",
    probe: () => [heldNow("aif_jobs", `id = '${c.job}'`), heldNow("aif_job_steps", `id = '${c.step}'`)] });
  assert.equal(outOf(r.a), "registered"); assert.deepEqual(r.probed, [true, true]); assert.equal(firstJson(r.b.out).outcome, "applied");
  const w = pid(); const e1 = evidence(m, a, acct, w), e2 = evidence(m, b, acct, w);
  r = await twoConn({ aSql: regPidSql(e1), aRole: null, bSql: regPidSql(e2), bRole: null });
  assert.equal(outOf(r.a), "registered"); assert.equal(outOf(r.b), "other_attempt"); assert.equal(pidRow(acct, w), `live:${a.step}`);
  const x = pid(); assert.equal(regPid(evidence(m, a, acct, x)), "registered");
  const ex = evidence(m, b, acct, x);
  r = await twoConn({ aSql: `select public.aif_w02_s5_invalidate('synth', '${acct}', 'provider_request_id', '${x}', 'fixture:r');`, aRole: null, bSql: regPidSql(ex), bRole: null });
  assert.equal(outOf(r.a), "invalidated"); assert.equal(outOf(r.b), "invalidated");
});

test("두 연결: 삭제가 먼저 작업을 쥐면 등록은 작업 행 대기 뒤 step_missing / 등록이 먼저면 삭제는 대기 뒤 새 행을 묘비로 / 키 회전 먼저면 등록은 설정 행 대기 뒤 새 현재 키로 등록", SKIP, async () => {
  const { id: m, acct } = newMember();
  const d = registered(m, acct); const ed = evidence(m, d, acct, pid());
  let r = await twoConn({ aSql: deleteJobsSql([d.job]), aRole: null, bSql: regPidSql(ed), bRole: null });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(outOf(r.b), "step_missing");
  const g = registered(m, acct); const vg = pid(); const eg = evidence(m, g, acct, vg);
  r = await twoConn({ aSql: regPidSql(eg), aRole: null, bSql: deleteJobsSql([g.job]), bRole: null });
  assert.equal(outOf(r.a), "registered"); assert.match(r.b.out, /"tombstoned": 2/); assert.equal(pidRow(acct, vg), "tomb:-");
  const h = registered(m, acct); const vh = pid(); const eh = evidence(m, h, acct, vh);
  q(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (3, decode(repeat('33', 32), 'hex'));`);
  r = await twoConn({ aSql: `update public.aif_w02_s2_digest_config set current_key_version = 3;`, aRole: null, bSql: regPidSql(eh), bRole: null });
  assert.equal(outOf(r.b), "registered");
  assert.equal(q(`select key_version::text from public.aif_binding_signals where step_id = '${h.step}' and kind = 'provider_request_id';`), "3");
  q(`update public.aif_w02_s2_digest_config set current_key_version = 1;`);
});

// ── 원복 ──
test("S5 원복: 잔존(근거·후보·늦은 근거·무효화 기록) 거절 / 트랜잭션 밖 / 등록 쓰는 중 55P03 / 드리프트 / 정상 원복 → S2 가드 백업 정의 복원(md5·ACL 일치), 모양 = S5 전", SKIP, async () => {
  const applied = shape();
  const r0 = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r0.ok, false); assert.match(errOf(r0), /durable S5 state exists/);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const { id: m, acct } = newMember(); const a = registered(m, acct); const e = evidence(m, a, acct, pid());
  const inflight = session(`set application_name = 's5_inflight';\nbegin;\n${regPidSql(e)}\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's5_inflight' and state = 'active' and wait_event = 'PgSleep';`, (v) => v === "1", "실행 중 등록");
  const t0 = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 1500);
  assert.equal((await inflight).ok, true);
  q(`alter table public.aif_w02_s5_binding_evidence disable trigger aif_w02_s5_binding_evidence_guard; delete from public.aif_w02_s5_binding_evidence;
     alter table public.aif_w02_s5_binding_evidence enable trigger aif_w02_s5_binding_evidence_guard;
     delete from public.aif_lookup_candidates; delete from public.aif_late_authority_records; delete from public.aif_w02_s5_invalidations; delete from public.aif_w02_s5_invalidation_plan;`);
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_s5_register_provider_id(uuid) to service_role;`, /applied state drift/],
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_s2_signal_update_guard()'::regprocedure), '-- (S5 추가) 한 방향 무효화', '-- (S5 추가) 한 방향 무효화.'); end $d$;`, /applied state drift/],
    [`delete from public.aif_w02_s5_objects where object_kind = 'table';`, /object record invalid/],
  ]) {
    const x = await runQuiet(`begin;\n${sql}\n${ROLLBACK}\ncommit;`);
    assert.equal(x.ok, false, sql); assert.match(errOf(x), re, sql);
  }
  assert.equal(shape(), applied);
  const done = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(done.ok, true, done.err);
  assert.equal(shape(), PRE);
  assert.equal(q(`select md5(pg_get_functiondef('public.aif_w02_s2_signal_update_guard()'::regprocedure)) || '|' || proacl::text from pg_proc where proname = 'aif_w02_s2_signal_update_guard';`), "b17037553dfb5bc5243ccc0634058927|{postgres=X/postgres}");
});
