// W02-W00 S4 후보(등록부 해석 합성 단일 청구 경로)의 격리 시험 (2026-11-21, CC-SNS-01, Master msg_1cb08717fbd2).
// 실행: node --test tests/sql/w02_s4.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02s4_20261121만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + auth.users·aif_projects 대역 + W01 실제 마이그레이션 4개 + U1~U5a + S1 A2 + S2 A4 + 시험 전용 HMAC 키 1 + S3 A2 + S4.
// ★ 합성: 청구 계정 매핑·청구 대상·등록부 합성 행·키 유실 흉내는 시험(postgres = 서버 대역)만 한다. 공급자 'synth'. 통화 XTS. 운영·공유 DB 0.
// ★ S1 청구 함수 실행 권한 회수는 이 격리 DB에서만 — 운영의 진행 중 호출 소진을 입증하지 않는다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02s4_20261121";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4", "u5"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const S1 = rd("candidates", "aif_w02_s1_candidate.sql");
const S2 = rd("candidates", "aif_w02_s2_candidate.sql");
const S3 = rd("candidates", "aif_w02_s3_candidate.sql");
const CANDIDATE = rd("candidates", "aif_w02_s4_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_s4_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("S4 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
  const a = session(`set application_name = 's4_a';\n${setRole(aRole)}begin;\n${aSql}\n${waitGate(g, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's4_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 's4_b';\n${setRole(bRole)}${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 's4_b' and a.application_name = 's4_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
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

// ── 적용 전·전제 ──
test("적용 전: S4 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, async () => {
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S4_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE);
});

test("이전 객체 가드: S1·S2·S3 기록이 지금 지문·고정판과 다르거나(자기 일관 변형 포함) S4 객체가 이미 있으면 무변경 중단", SKIP, () => {
  for (const [sql, re] of [
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_s3_find_unregistered()'::regprocedure), 'order by t.provider', 'order by  t.provider'); end $d$;
      update public.aif_w02_s3_objects set fingerprint = (select md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
        from pg_proc p where p.proname = 'aif_w02_s3_find_unregistered') where object_name = 'aif_w02_s3_find_unregistered';`, /AIF_W02_S4_PREREQ_DRIFT: S3 fixed definition/],
    [`grant execute on function public.aif_w02_s3_backfill_attempt(uuid, integer) to service_role;`, /AIF_W02_S4_PREREQ_DRIFT: S3$/],
    [`update public.aif_w02_s2_objects set fingerprint = 'x' where object_name = 'aif_w02_s2_register';`, /AIF_W02_S4_PREREQ_DRIFT: S2$/],
    [`update public.aif_w02_s1_objects set fingerprint = 'x' where object_name = 'aif_w02_s1_row_immutable';`, /AIF_W02_S4_PREREQ_DRIFT: S1$/],
    [`create table public.aif_w02_s4_line_notes (id int);`, /S4 objects already exist/],
  ]) {
    const r = run(`begin;\n${sql}\n${CANDIDATE}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re, sql);
  }
  assert.equal(shape(), PRE);
});

test("적용 조건(예외 수용 0): 백필 누락 / 대상 없는 허가 시도의 미확정 비용 / 등록 충돌 시도의 미확정 비용 / 매핑 불일치 / 키 미준비 — 각각 하나만 있어도 무변경 중단, 원인을 없애면 다음 조건으로", SKIP, () => {
  const tryApply = () => run(`begin;\n${CANDIDATE}\ncommit;`);
  const { id: m, acct } = newMember();
  // (가) 백필 누락
  const u = unregisteredAttempt(m, acct);
  let r = tryApply(); assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S4_PREREQ_NOT_READY: unregistered/);
  assert.equal(backfill(u), "registered");
  // (나) 허가됨·대상 없음·미확정 비용
  const nt = startedStep(m);
  r = tryApply(); assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S4_PREREQ_NOT_READY: no_target_open_cost/);
  q(`delete from public.aif_jobs where id = '${nt.job}';`);
  // (다) 등록 충돌 + 미확정 비용
  const x = unregisteredAttempt(m, acct); const other = startedStep(m, { authorize: false });
  q(synthRow(acct, x.rk, other.step, m));
  assert.equal(backfill(x), "other_attempt");
  r = tryApply(); assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S4_PREREQ_NOT_READY: conflict_open_cost/);
  q(`update public.aif_budget_entries set cost_status = 'released', release_reason = 'local_no_send', released_at = now() where step_id = '${x.step}';`);
  // (라) 매핑 불일치
  const { id: m2 } = newMember();
  mapOff(acct); mapOn(acct, m2);
  r = tryApply(); assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S4_PREREQ_NOT_READY: mapping_mismatch/);
  mapOff(acct); mapOn(acct, m);
  // (마) 키 미준비
  keyLoss();
  r = tryApply(); assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S4_PREREQ_NOT_READY: keys/);
  keyRestore();
  assert.equal(shape(), PRE);
});

// A2: S1 시절 원장(비정규 계정 포함)을 적용 전에 S1 함수로 만들어 두고, S4 적용 뒤·원복 뒤 값을 대조한다
const OLD = {};
const oldJson = () => q(`select string_agg(to_jsonb(l)::text, '|' order by l.account, l.line_no) from public.aif_invoice_lines l
  where (l.account = '${OLD.raw}' and l.line_no = 'OLD-1') or (l.account = '${OLD.acct}' and l.line_no = 'OLD-2')
     or (l.account in ('${OLD.dupRaw}', '${OLD.dupCanon}') and l.line_no = 'DUP-1');`);
const lineOne = (acct, line) => q(`select to_jsonb(l)::text from public.aif_invoice_lines l where l.account = '${acct}' and l.line_no = '${line}';`);
test("적용 전 S1 원장 준비(A2): 비정규 계정(뒤 공백)과 정규 계정에 S1 청구 함수로 원장을 만든다", SKIP, () => {
  const { id: m, acct } = newMember(); const s = registered(m, acct);
  const raw = `${acct}-r `;
  mapOn(raw, m);
  assert.equal(recon(raw, "OLD-1", sig(s.rk), { amount: "2" }).outcome, "applied");
  assert.equal(recon(acct, "OLD-2", "[]").outcome, "nonbound");
  // P3: 같은 공급자·같은 줄 번호로 비정규 계정(dupRaw)과 그 정확한 정규형(dupCanon = canon(dupRaw))에 서로 다른 내용의 S1 원장
  const dupCanon = `${acct}-q`, dupRaw = ` ${dupCanon} `;
  assert.equal(q(`select public.aif_w02_s2_canon_account('${dupRaw}') = '${dupCanon}';`), "t");
  assert.equal(recon(dupRaw, "DUP-1", "[]", { amount: "1" }).outcome, "nonbound");
  assert.equal(recon(dupCanon, "DUP-1", "[]", { amount: "5" }).outcome, "nonbound");
  Object.assign(OLD, { m, acct, raw, s, dupRaw, dupCanon });
  OLD.json = oldJson();
  assert.equal(lockRows(raw), "1");
});

test("적용 일관성(A2): 관련 표를 쓰는 중인 트랜잭션이 있으면 적용은 기다리지 않고 즉시 55P03·무변경 / 적용이 경계를 쥔 동안 송신 허가는 기다렸다가 적용 커밋 뒤 진행(그 사이 준비 기준 변화 0)", SKIP, async () => {
  const g = `w${++gateSeq}`;
  const w = session(`set application_name = 's4_w';\nbegin;\nupdate public.aif_budget_entries set amount = amount where step_id = '${OLD.s.step}';\n${waitGate(g, "qa_wait_w")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's4_w' and query like '%qa_wait_w%';`, (v) => v === "1", "쓰기 관문 도착");
  const t0 = Date.now();
  const r = run(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 2000);
  q(`insert into public.qa_gate (name) values ('${g}');`);
  assert.equal((await w).ok, true);
  assert.equal(shape(), PRE);
  assert.equal(q(`select count(*) from public.aif_w02_s1_objects;`), "9");
});

test("적용: 경계를 쥔 채 한 트랜잭션으로 성공(그동안 송신 허가는 대기 후 진행) — S4 청구 함수만 service_role 실행, S1 청구 함수 실행 권한 회수(이전 값 기록), 표 RLS·API 권한 0, 지문 7행", SKIP, async () => {
  const { id: pm, acct: pacct } = newMember(); const p = startedStep(pm, { authorize: false }); target(pm, p, pacct);
  const g = `ap${++gateSeq}`;
  const a = session(`set application_name = 's4_apply';\nbegin;\n${CANDIDATE}\n${waitGate(g, "qa_wait_apply")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's4_apply' and query like '%qa_wait_apply%';`, (v) => v === "1", "적용 관문 도착");
  const b = session(`set application_name = 's4_b';\nset role service_role;\n${authSql(pm, p)}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 's4_b' and a.application_name = 's4_apply' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "허가가 적용에 막힘");
  assert.equal(q(`select count(*) from public.aif_binding_signals where step_id = '${p.step}';`), "0");
  q(`insert into public.qa_gate (name) values ('${g}');`);
  const ra = await a, rb = await b;
  assert.equal(ra.ok, true, ra.err); assert.equal(rb.ok, true, rb.err); assert.match(rb.out, /"authorized": true/);
  assert.equal(regOf(p), `synth/${pacct}/request_key/true/true/1/true/true`);
  const priv = (fn) => q(`select has_function_privilege('service_role', '${fn}'::regprocedure, 'execute')::text;`);
  assert.equal(priv("public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)"), "true");
  assert.equal(priv("public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)"), "false");
  assert.equal(priv("public.aif_w02_s4_resolve(text, text, jsonb)"), "false"); assert.equal(priv("public.aif_w02_s4_keys_ready()"), "false");
  assert.equal(q(`select acl_before from public.aif_w02_s4_s1_grant_backup;`), "{postgres=X/postgres,service_role=X/postgres}");
  assert.equal(q(`select count(*) filter (where relrowsecurity) || '/' || count(*) from pg_class where relname in ('aif_w02_s4_line_notes','aif_w02_s4_s1_grant_backup','aif_w02_s4_objects');`), "3/3");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r, unnest(array['public.aif_w02_s4_line_notes','public.aif_w02_s4_s1_grant_backup','public.aif_w02_s4_objects']) t where has_table_privilege(r, t, 'select');`), "0");
  assert.equal(q(`select string_agg(object_kind || '=' || n, ',' order by object_kind) from (select object_kind, count(*) n from public.aif_w02_s4_objects group by object_kind) x;`), "function=4,table=3");
  const s1 = run(`set role service_role;\n${reconSql("x", "x", "[]")}`);
  assert.equal(s1.ok, false); assert.match(errOf(s1), /permission denied for function aif_w02_reconcile_invoice_line/);
});

test("S1 이전 원장 호환(A2): 비정규 계정의 이전 원장은 정확한 원래 키로만 재전달·변경 판정(잠금 행 새로 0), 정규형 계정과 교차 0, 새 비정규 항목은 잠금 행·원장·비용 0쓰기 / 정규 계정 이전 원장은 S4로 재전달", SKIP, () => {
  const { acct, raw, s } = OLD;
  const locks0 = q(`select count(*) from public.aif_billing_bind_locks;`);
  const r1 = recon4(raw, "OLD-1", sig(s.rk), { amount: "2" }); assert.equal(r1.replay, true); assert.equal(r1.outcome, "applied");
  const r2 = recon4(raw, "OLD-1", sig(s.rk), { amount: "3" }); assert.equal(r2.conflict, "content_changed");
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where account = '${raw}' and line_no = 'OLD-1' and kind = 'content_changed';`), "1");
  assert.equal(recon4(acct, "OLD-2", "[]").replay, true);
  // 같은 줄 번호라도 정규형 계정은 별개 원장(교차 0) — 이미 S1이 확정한 시도라 already_confirmed
  const c = recon4(acct, "OLD-1", sig(s.rk), { amount: "2" }); assert.notEqual(c.replay, true); assert.equal(c.reason, "already_confirmed");
  const before = lineSnap();
  const n1 = recon4(raw, "NEW-R", sig(s.rk)); assert.equal(n1.code, "INVALID_INPUT"); assert.equal(n1.reason, "noncanonical");
  const n2 = recon4(raw, "OLD-2", "[]"); assert.equal(n2.reason, "noncanonical");
  assert.equal(lineSnap(), before);
  assert.equal(q(`select count(*) from public.aif_billing_bind_locks;`), locks0); // 두 계정 모두 이미 잠금 행이 있었음 — 새로 생긴 잠금 행 0
  assert.equal(q(`select to_jsonb(l)::text from public.aif_invoice_lines l where account = '${raw}' and line_no = 'OLD-1';`), OLD.json.split("|").find((x) => x.includes('"line_no": "OLD-1"') && x.includes(`"account": "${raw}"`)));
});

test("정규화 동치 원장 분리(P3): 같은 공급자·같은 줄 번호의 비정규 계정과 그 정확한 정규형 계정 S1 원장은 각자 정확 키로만 재전달·변경 판정 — 상대 행의 서명·충돌·값과 섞이지 않음", SKIP, () => {
  const { dupRaw, dupCanon } = OLD;
  const raw0 = lineOne(dupRaw, "DUP-1"), canon0 = lineOne(dupCanon, "DUP-1");
  const conf = (acct) => q(`select coalesce(string_agg(kind || ':' || delivered_amount::numeric(12,4) || ':' || (stored_content_signature = (select content_signature from public.aif_invoice_lines where account = '${acct}' and line_no = 'DUP-1')), ',' order by kind), '-')
    from public.aif_cost_conflicts where account = '${acct}' and line_no = 'DUP-1';`);
  // 각자 자기 내용으로 재전달 → replay
  assert.equal(recon4(dupRaw, "DUP-1", "[]", { amount: "1" }).replay, true);
  assert.equal(recon4(dupCanon, "DUP-1", "[]", { amount: "5" }).replay, true);
  // 상대 행의 내용(금액)으로 보내면 replay가 아니라 자기 행 기준 content_changed — 비교 기준도 자기 행 서명
  assert.equal(recon4(dupRaw, "DUP-1", "[]", { amount: "5" }).conflict, "content_changed");
  assert.equal(recon4(dupCanon, "DUP-1", "[]", { amount: "1" }).conflict, "content_changed");
  assert.equal(conf(dupRaw), "content_changed:5.0000:true");
  assert.equal(conf(dupCanon), "content_changed:1.0000:true");
  // 행 값은 둘 다 불변, 줄 수도 그대로(새 원장 0)
  assert.equal(lineOne(dupRaw, "DUP-1"), raw0); assert.equal(lineOne(dupCanon, "DUP-1"), canon0);
  assert.equal(q(`select count(*) from public.aif_invoice_lines where line_no = 'DUP-1' and account in ('${dupRaw}', '${dupCanon}');`), "2");
  // 비정규 계정의 새 줄은 여전히 0쓰기 거절(정규형 계정 행이 있어도 끌어오지 않음)
  assert.equal(recon4(dupRaw, "DUP-2", "[]").reason, "noncanonical");
});

// ── 판정표 ──
test("판정표: 등록된 시도 → applied(청구 금액·이전 금액·budget_day 유지) / 신호 0 → nonbound / 미등록 값·provider_request_id → unresolved / 무효 표시 → invalidated / 묘비 → invalidated+tombstoned / 매핑 불일치 → unresolved+mapping_mismatch / 두 시도 → split / 무효가 split보다 앞", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct);
  q(`update public.aif_budget_entries set budget_day = '2000-01-01' where step_id = '${a.step}';`);
  const r1 = recon4(acct, "T-1", sig(a.rk), { amount: "2.3456" });
  assert.equal(r1.outcome, "applied"); assert.equal(r1.step_id, a.step);
  assert.equal(entry(a.step), "confirmed:2.3456:2000-01-01");
  assert.equal(q(`select prior_amount::numeric(12,4) from public.aif_invoice_lines where line_no = 'T-1' and account = '${acct}';`), "2.0000");
  assert.equal(recon4(acct, "T-2", "[]").outcome, "nonbound");
  const plain = startedStep(m); // 허가됐지만 등록 안 됨(대상 없음 — 적용 뒤 생긴 시도)
  const u = recon4(acct, "T-3", sig(plain.rk)); assert.equal(u.outcome, "ambiguous"); assert.equal(u.reason, "unresolved"); assert.equal(u.step_id, undefined);
  assert.equal(recon4(acct, "T-4", JSON.stringify([{ kind: "provider_request_id", value: "pid-1" }])).reason, "unresolved");
  const iv = startedStep(m, { authorize: false }); q(synthRow(acct, iv.rk, iv.step, m, "invalidated_at=now()"));
  assert.equal(recon4(acct, "T-5", sig(iv.rk)).reason, "invalidated");
  const tb = registered(m, acct); assert.match(q(deleteJobsSql([tb.job])), /"tombstoned": 1/);
  const t6 = recon4(acct, "T-6", sig(tb.rk)); assert.equal(t6.reason, "invalidated"); assert.equal(notesOf(acct, "T-6"), "tombstoned");
  const b = registered(m, acct), c = registered(m, acct);
  assert.equal(recon4(acct, "T-7", JSON.stringify([{ kind: "request_key", value: b.rk }, { kind: "request_key", value: c.rk }])).reason, "split");
  assert.equal(recon4(acct, "T-8", JSON.stringify([{ kind: "request_key", value: b.rk }, { kind: "request_key", value: c.rk }, { kind: "request_key", value: tb.rk }])).reason, "invalidated");
  for (const s of [b, c, plain]) assert.match(entry(s.step), /^reserved:/);
  const { id: m2 } = newMember(); const d = registered(m, acct);
  mapOff(acct); mapOn(acct, m2);
  const t9 = recon4(acct, "T-9", sig(d.rk)); assert.equal(t9.reason, "unresolved"); assert.equal(notesOf(acct, "T-9"), "mapping_mismatch"); assert.match(entry(d.step), /^reserved:/);
  mapOff(acct); mapOn(acct, m);
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where account = '${acct}' and kind = 'ambiguous' and user_id is null and step_id is null;`), "7");
});

test("0쓰기 거절(재시도 가능): 비정규 공급자·계정 → INVALID_INPUT(noncanonical)·잠금 행 0 / 키 미준비 → KEY_UNAVAILABLE·항목·충돌·메모·새 잠금 행 0 — 그 사이 기존 원장 재전달·변경 충돌은 정상, 키 복구 뒤 같은 항목 applied", SKIP, () => {
  const { id: m, acct } = newMember();
  const nc = recon4(`${acct} `, "N-1", "[]"); assert.equal(nc.code, "INVALID_INPUT"); assert.equal(nc.reason, "noncanonical");
  assert.equal(lockRows(`${acct} `), "0");
  assert.equal(call("s4_reconcile_invoice_line", `'Synth', '${acct}', 'N-2', '[]'::jsonb, 'XTS', 1, 'fixture:b'`).reason, "noncanonical");
  const a = registered(m, acct), b = registered(m, acct);
  assert.equal(recon4(acct, "K-1", sig(a.rk), { amount: "2" }).outcome, "applied");
  keyLoss();
  const before = lineSnap();
  const k = recon4(acct, "K-2", sig(b.rk)); assert.equal(k.ok, false); assert.equal(k.code, "KEY_UNAVAILABLE");
  assert.equal(lineSnap(), before); assert.match(entry(b.step), /^reserved:/);
  const { acct: fresh } = newMember();
  assert.equal(recon4(fresh, "K-3", "[]").code, "KEY_UNAVAILABLE"); assert.equal(lockRows(fresh), "0");
  assert.equal(recon4(acct, "K-1", sig(a.rk), { amount: "2" }).replay, true);
  assert.equal(recon4(acct, "K-1", sig(a.rk), { amount: "3" }).conflict, "content_changed");
  keyRestore();
  assert.equal(recon4(acct, "K-2", sig(b.rk)).outcome, "applied");
});

test("I13: 등록 전 청구 → unresolved로 기록, 그 뒤 백필로 등록돼도 같은 항목 재전달은 재개 0, 새 항목만 applied", SKIP, () => {
  const { id: m, acct } = newMember();
  const x = unregisteredAttempt(m, acct);
  assert.equal(recon4(acct, "I-1", sig(x.rk)).reason, "unresolved");
  assert.equal(backfill(x), "registered");
  const again = recon4(acct, "I-1", sig(x.rk)); assert.equal(again.replay, true); assert.equal(again.reason, "unresolved");
  assert.match(entry(x.step), /^reserved:/);
  assert.equal(recon4(acct, "I-2", sig(x.rk)).outcome, "applied");
});

// ── S1 계약 회귀 ──
test("C1/C11b·중복·통화(S1 계약): 의도 없음+로컬 해제 → released(intent_absent) / 의도 없음 → no_intent / 같은 시도 다른 청구 → already_confirmed / 통화 다름 → currency — 비용·해제 기록 불변", SKIP, () => {
  const { id: m, acct } = newMember();
  const seen = (line) => q(`select reason || '|' || seen_cost_status || '|' || coalesce(seen_release_reason, '-') || '|' || intent_absent from public.aif_cost_conflicts where kind = 'bound_conflict' and line_no = '${line}' and account = '${acct}';`);
  const ns = startedStep(m, { authorize: false }); call("job_cancel", `'${m}', '${ns.job}'`); q(synthRow(acct, ns.rk, ns.step, m));
  assert.equal(recon4(acct, "C-1", sig(ns.rk)).reason, "released"); assert.equal(seen("C-1"), "released|released|local_no_send|true");
  const ni = startedStep(m, { authorize: false }); q(synthRow(acct, ni.rk, ni.step, m));
  assert.equal(recon4(acct, "C-2", sig(ni.rk)).reason, "no_intent"); assert.equal(seen("C-2"), "no_intent|reserved|-|true");
  const d = registered(m, acct);
  assert.equal(recon4(acct, "C-3a", sig(d.rk), { amount: "2" }).outcome, "applied");
  assert.equal(recon4(acct, "C-3b", sig(d.rk), { amount: "2.5" }).reason, "already_confirmed"); assert.match(entry(d.step), /^confirmed:2\.0000:/);
  const cu = registered(m, acct);
  assert.equal(recon4(acct, "C-4", sig(cu.rk), { cur: "XXX" }).reason, "currency"); assert.match(entry(cu.step), /^reserved:/);
});

test("누락 0쓰기 거절(S1 계약): 회원 정책·상한·예약 행 없음 → 코드 반환, 처음 보는 계정이면 잠금 행도 0 / 기존 원장 재전달은 누락과 무관 / 예약 갱신 실패 주입 → 전부 그대로", SKIP, () => {
  const mk = () => { const { id: m, acct } = newMember(); const s = startedStep(m, { authorize: false }); q(synthRow(acct, s.rk, s.step, m)); return { m, acct, s }; };
  for (const [code, brk] of [["MEMBER_STATE_MISSING", (m) => q(`delete from public.aif_member_exec_state where user_id = '${m}';`)],
    ["BUDGET_LIMIT_MISSING", (m) => q(`delete from public.aif_budget_limits where user_id = '${m}';`)],
    ["COST_ENTRY_MISSING", (m, s) => q(`delete from public.aif_budget_entries where step_id = '${s.step}';`)]]) {
    const { m, acct, s } = mk(); brk(m, s);
    const before = lineSnap();
    assert.equal(recon4(acct, `Z-${code}`, sig(s.rk)).code, code); assert.equal(lineSnap(), before); assert.equal(lockRows(acct), "0");
  }
  const { id: m, acct } = newMember(); const a = registered(m, acct);
  assert.equal(recon4(acct, "Z-EX", sig(a.rk)).outcome, "applied");
  q(`delete from public.aif_member_exec_state where user_id = '${m}'; delete from public.aif_budget_limits where user_id = '${m}';`);
  assert.equal(recon4(acct, "Z-EX", sig(a.rk)).replay, true);
  const { id: m3, acct: acct3 } = newMember(); const b = registered(m3, acct3);
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;
     create trigger qa_boom_t before update on public.aif_budget_entries for each row execute function public.qa_boom();`);
  const before = lineSnap();
  const r = run(`set role service_role;\n${recon4Sql(acct3, "Z-AT", sig(b.rk))}`);
  assert.equal(r.ok, false); assert.match(errOf(r), /QA_BOOM/); assert.equal(lineSnap(), before);
  q(`drop trigger qa_boom_t on public.aif_budget_entries; drop function public.qa_boom();`);
  assert.equal(recon4(acct3, "Z-AT", sig(b.rk)).outcome, "applied");
});

// ── 두 연결 ──
test("두 연결: 등록(송신 허가)이 결합 잠금 행을 쥐면 청구는 자기 회원·작업·단계를 쥔 채 잠금 행 대기 → applied / 키 회전(설정 FOR UPDATE)이 먼저면 청구는 설정 행에서 대기 → 회전 뒤에도 옛 키 행을 찾아 applied", SKIP, async () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct); const p = startedStep(m, { authorize: false }); target(m, p, acct);
  let r = await twoConn({ aSql: authSql(m, p), aRole: "service_role", bSql: recon4Sql(acct, "W-1", sig(a.rk)), bRole: "service_role",
    probe: () => [heldNow("aif_jobs", `id = '${a.job}'`), heldNow("aif_job_steps", `id = '${a.step}'`)] });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]);
  assert.equal(firstJson(r.b.out).outcome, "applied");
  const c = registered(m, acct);
  q(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (2, decode(repeat('22', 32), 'hex'));`);
  r = await twoConn({ aSql: `update public.aif_w02_s2_digest_config set current_key_version = 2;`, aRole: null, bSql: recon4Sql(acct, "W-2", sig(c.rk)), bRole: "service_role",
    probe: () => [heldNow("aif_billing_bind_locks", `provider = 'synth' and account = '${acct}'`)] });
  assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true]); assert.equal(firstJson(r.b.out).outcome, "applied");
  q(`update public.aif_w02_s2_digest_config set current_key_version = 1;`);
});

test("두 연결: 삭제(묘비 전환)가 먼저 작업을 쥐면 청구는 작업 행 대기 → invalidated+tombstoned·비용 0 / 백필이 먼저 결합 잠금 행을 쥐면 사전 후보 없던 청구는 대기 뒤 drift(C9b)", SKIP, async () => {
  const { id: m, acct } = newMember();
  const x = registered(m, acct);
  let r = await twoConn({ aSql: deleteJobsSql([x.job]), aRole: null, bSql: recon4Sql(acct, "D-1", sig(x.rk)), bRole: "service_role" });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err);
  const o = firstJson(r.b.out); assert.equal(o.outcome, "ambiguous"); assert.equal(o.reason, "invalidated"); assert.equal(notesOf(acct, "D-1"), "tombstoned");
  const y = unregisteredAttempt(m, acct);
  r = await twoConn({ aSql: backfillSql(y), aRole: null, bSql: recon4Sql(acct, "D-2", sig(y.rk)), bRole: "service_role" });
  assert.equal(outOf(r.a), "registered"); const o2 = firstJson(r.b.out); assert.equal(o2.reason, "drift"); assert.equal(o2.step_id, undefined);
  assert.match(entry(y.step), /^reserved:/);
});

// ── 원복 ──
test("S4 원복: 판정 메모 잔존 거절 / 트랜잭션 밖 거절 / 청구 쓰는 중 55P03 / 드리프트 거절 / 정상 원복 → S4 제거·S1 청구 함수 service_role 실행 권한 복구(모양 = S4 전)", SKIP, async () => {
  const applied = shape();
  const r0 = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r0.ok, false); assert.match(errOf(r0), /durable S4 state exists/);
  q(`delete from public.aif_w02_s4_line_notes;`);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const { id: m, acct } = newMember(); const a = registered(m, acct);
  const inflight = session(`set application_name = 's4_inflight';\nset role service_role;\nbegin;\n${recon4Sql(acct, "RB-1", sig(a.rk))}\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's4_inflight' and state = 'active' and wait_event = 'PgSleep';`, (v) => v === "1", "실행 중 청구");
  const t0 = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 1500);
  assert.equal((await inflight).ok, true);
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_s4_resolve(text, text, jsonb) to service_role;`, /applied state drift/],
    [`grant execute on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) to authenticated;`, /applied state drift/],
    [`delete from public.aif_w02_s4_objects where object_kind = 'table';`, /object record invalid/],
  ]) {
    const x = await runQuiet(`begin;\n${sql}\n${ROLLBACK}\ncommit;`);
    assert.equal(x.ok, false, sql); assert.match(errOf(x), re, sql);
  }
  assert.equal(shape(), applied);
  const done = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(done.ok, true, done.err);
  assert.equal(shape(), PRE);
  assert.equal(q(`select has_function_privilege('service_role', 'public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure, 'execute')::text;`), "true");
  // A2: 원복 뒤 S1 시절 원장 값 불변(S4가 그 사이 재전달·변경 충돌만 남김)
  assert.equal(oldJson(), OLD.json);
});
