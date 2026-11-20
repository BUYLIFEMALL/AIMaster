// W02-W00 S3 후보(허가·동결 대상이 있는 미등록 시도의 재실행 안전 백필)의 격리 시험 (2026-11-21, CC-SNS-01, Master msg_316f1089309f).
// 실행: node --test tests/sql/w02_s3.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02s3_20261121만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + auth.users·aif_projects 대역 + W01 실제 마이그레이션 4개 + U1~U5a + S1 A2 + S2 A4(파일 그대로) + 시험 전용 HMAC 키 1 + S3.
// ★ 합성: 청구 계정 매핑·청구 대상·등록부 합성 행·키 유실 흉내는 시험(postgres = 서버 대역)만 한다. 공급자 'synth'. 통화 XTS. 운영·공유 DB 0.
// ★ 두 연결: qa_gate로 커밋 직전 대기. 잠금 순서는 한 행을 쥔 채 NOWAIT 탐침. 진행 중 연결은 application_name으로만 식별.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02s3_20261121";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4", "u5"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const S1 = rd("candidates", "aif_w02_s1_candidate.sql");
const S2 = rd("candidates", "aif_w02_s2_candidate.sql");
const CANDIDATE = rd("candidates", "aif_w02_s3_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_s3_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("S3 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
  const a = session(`set application_name = 's3_a';\n${setRole(aRole)}begin;\n${aSql}\n${waitGate(g, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's3_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 's3_b';\n${setRole(bRole)}${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 's3_b' and a.application_name = 's3_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const probed = probe ? probe() : null;
  q(`insert into public.qa_gate (name) values ('${g}');`);
  return { a: await a, b: await b, probed };
}
const heldNow = (table, where) => !run(`begin;\nselect 1 from public.${table} where ${where} for update nowait;\nrollback;`).ok;
const outOf = (r) => lines(r.out).find((l) => /^[a-z_]+$/.test(l));

// ── 적용 전·전제 ──
test("적용 전: S3 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, async () => {
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S3_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE);
});

test("이전 객체 가드: S2·S1 기록이 지금 지문·고정판(742080bf8·ed39747ef)과 다르거나 S3 객체가 이미 있으면 무변경 중단", SKIP, () => {
  for (const [sql, re] of [
    [`update public.aif_w02_s2_objects set fingerprint = 'x' where object_name = 'aif_w02_s2_register';`, /AIF_W02_S3_PREREQ_DRIFT: S2$/],
    [`alter table public.aif_job_steps disable trigger aif_job_steps_s2_register;`, /AIF_W02_S3_PREREQ_DRIFT: S2$/],
    [`delete from public.aif_w02_s2_objects where object_kind = 'trigger' and object_name = 'aif_job_steps_s2_tombstone';`, /AIF_W02_S3_PREREQ_MISSING: S2/],
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_s2_digest(smallint, smallint, text, text, text, text)'::regprocedure), 'declare v_secret bytea;', 'declare v_secret bytea; /* variant */'); end $d$;
      update public.aif_w02_s2_objects set fingerprint = (select md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
        from pg_proc p where p.proname = 'aif_w02_s2_digest') where object_name = 'aif_w02_s2_digest';`, /AIF_W02_S3_PREREQ_DRIFT: S2 fixed definition/],
    [`update public.aif_w02_s1_objects set fingerprint = 'x' where object_name = 'aif_w02_s1_row_immutable';`, /AIF_W02_S3_PREREQ_DRIFT: S1$/],
    [`create function public.aif_w02_s3_extra() returns integer language sql as 'select 1';`, /S3 objects already exist/],
  ]) {
    const r = run(`begin;\n${sql}\n${CANDIDATE}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re, sql);
  }
  assert.equal(shape(), PRE);
});

test("적용: 한 트랜잭션으로 성공 — S3 함수 2개 API 실행 0, 기록 표 RLS·API 권한 0, 지문 3행, 기존 함수·트리거 무변경", SKIP, () => {
  const fnBefore = q(`select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%';`);
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%' and proname not like 'aif\\_w02\\_s3\\_%';`), fnBefore);
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon','authenticated','service_role']) r(role)
    where n.nspname = 'public' and p.proname like 'aif\\_w02\\_s3\\_%' and has_function_privilege(r.role, p.oid, 'execute');`), "0");
  assert.equal(q(`select relrowsecurity::text from pg_class where relname = 'aif_w02_s3_objects';`), "true");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r where has_table_privilege(r, 'public.aif_w02_s3_objects', 'select');`), "0");
  assert.equal(q(`select string_agg(object_kind || '=' || n, ',' order by object_kind) from (select object_kind, count(*) n from public.aif_w02_s3_objects group by object_kind) x;`), "function=2,table=1");
});

// ── 백필 ──
test("누락 조회·백필: 허가됨·대상 동결·미등록 시도만 조회되고, 백필하면 S2와 같은 등록 행(그 시도·그 회원·유효)·조회 0, 재실행은 idempotent·행 수 불변 / 허가 상태·비용·S1 원장 무변경", SKIP, () => {
  const { id: m, acct } = newMember();
  const x = unregisteredAttempt(m, acct), y = unregisteredAttempt(m, acct);
  const done = startedStep(m, { authorize: false }); target(m, done, acct); assert.equal(authorize(m, done).authorized, true); // 이미 등록된 시도
  const notAuth = startedStep(m, { authorize: false }); target(m, notAuth, acct); // 허가 전
  const noTarget = startedStep(m); // 대상 없음
  const ids = [x.step, y.step].sort();
  assert.equal(unregistered().split(",").filter((s) => ids.includes(s)).sort().join(","), ids.join(","));
  for (const s of [done, notAuth, noTarget]) assert.equal(unregistered().includes(s.step), false);
  const costs = q(`select string_agg(cost_status || amount::text, ',' order by step_id) from public.aif_budget_entries where step_id in ('${x.step}', '${y.step}');`);
  const intents = q(`select string_agg(submit_intent_at::text, ',' order by id) from public.aif_job_steps where id in ('${x.step}', '${y.step}');`);
  const lines0 = q(`select count(*) from public.aif_invoice_lines;`);
  assert.equal(backfill(x), "registered"); assert.equal(backfill(y), "registered");
  for (const s of [x, y]) assert.equal(regOf(s), `synth/${acct}/request_key/true/true/1/true/true`);
  assert.equal(unregistered().includes(x.step) || unregistered().includes(y.step), false);
  const rows = regAll();
  assert.equal(backfill(x), "idempotent"); assert.equal(backfill(done), "idempotent");
  assert.equal(regAll(), rows);
  assert.equal(q(`select string_agg(cost_status || amount::text, ',' order by step_id) from public.aif_budget_entries where step_id in ('${x.step}', '${y.step}');`), costs);
  assert.equal(q(`select string_agg(submit_intent_at::text, ',' order by id) from public.aif_job_steps where id in ('${x.step}', '${y.step}');`), intents);
  assert.equal(q(`select count(*) from public.aif_invoice_lines;`), lines0);
});

test("건너뜀(0쓰기): 허가 전 → skipped_not_authorized, 대상 없음 → skipped_no_target(추정·생성 0), 없는 시도 → skipped_missing, 잘못된 입력 → invalid_input — 등록·충돌·대상·잠금 행 스냅샷 불변", SKIP, () => {
  const { id: m, acct } = newMember();
  const notAuth = startedStep(m, { authorize: false }); target(m, notAuth, acct);
  const noTarget = startedStep(m);
  const before = s2snap();
  assert.equal(backfill(notAuth), "skipped_not_authorized");
  assert.equal(backfill(noTarget), "skipped_no_target");
  assert.equal(q(`select public.aif_w02_s3_backfill_attempt('00000000-0000-4000-8000-ffffffffffff', 1);`), "skipped_missing");
  assert.equal(q(`select public.aif_w02_s3_backfill_attempt('${notAuth.step}', 9);`), "skipped_missing");
  assert.equal(q(`select public.aif_w02_s3_backfill_attempt(null, 1);`), "invalid_input");
  assert.equal(s2snap(), before); assert.equal(lockRows(acct), "0");
  assert.equal(q(`select count(*) from public.aif_step_billing_targets where step_id = '${noTarget.step}';`), "0");
});

test("등록 경계 결과 그대로(A18): 같은 값이 다른 시도에 → other_attempt 1건·재실행해도 1건 / 보존된 무효값 → invalidated / 묘비 값 → tombstoned — 등록 행 추가 0, 충돌 있는 시도는 누락 조회에서 빠짐", SKIP, () => {
  const { id: m, acct } = newMember();
  const x = unregisteredAttempt(m, acct); const other = startedStep(m, { authorize: false });
  q(synthRow(acct, x.rk, other.step, m));
  assert.equal(backfill(x), "other_attempt"); assert.equal(backfill(x), "other_attempt");
  assert.equal(q(`select count(*) from public.aif_binding_register_conflicts where step_id = '${x.step}' and reason = 'other_attempt';`), "1");
  const y = unregisteredAttempt(m, acct);
  q(synthRow(acct, y.rk, y.step, m, "invalidated_at=now()"));
  assert.equal(backfill(y), "invalidated");
  // 묘비: 같은 값을 다른 시도 z의 행으로 넣고 z의 작업을 전용 함수로 지움 → 묘비로 남은 값
  const w = unregisteredAttempt(m, acct); const z = startedStep(m, { authorize: false });
  q(synthRow(acct, w.rk, z.step, m));
  assert.match(q(deleteJobsSql([z.job])), /"tombstoned": 1/);
  const rows = regAll();
  assert.equal(backfill(w), "tombstoned"); assert.equal(regAll(), rows);
  for (const s of [x, y, w]) assert.equal(unregistered().includes(s.step), false);
});

test("회원 정책 행 없음(A2): 다른 조건이 모두 유효한 미등록 시도라도 S2 진입 전 skipped_member_state_missing — 결합 잠금 행·등록·충돌·비용·의도 불변, 정책 행 복구 뒤에만 registered", SKIP, () => {
  const { id: m, acct } = newMember(); const s = unregisteredAttempt(m, acct);
  const policy = q(`select consent_version::text from public.aif_member_exec_state where user_id = '${m}';`);
  q(`delete from public.aif_member_exec_state where user_id = '${m}';`);
  const snap = () => `${s2snap()}|${lockRows(acct)}|${q(`select cost_status || amount::text from public.aif_budget_entries where step_id = '${s.step}';`)}|${q(`select submit_intent_at::text from public.aif_job_steps where id = '${s.step}';`)}`;
  const before = snap();
  assert.equal(lockRows(acct), "0");
  assert.equal(backfill(s), "skipped_member_state_missing"); assert.equal(backfill(s), "skipped_member_state_missing");
  assert.equal(snap(), before); assert.equal(regOf(s), "-");
  assert.equal(unregistered().includes(s.step), true);
  q(`insert into public.aif_member_exec_state (user_id, consent_version) values ('${m}', ${policy});`);
  assert.equal(backfill(s), "registered"); assert.equal(regOf(s), `synth/${acct}/request_key/true/true/1/true/true`);
});

test("등록 경계 거절(0쓰기): 필수 키 유실 → key_missing, 매핑 없음 → unmapped — 등록·충돌·새 잠금 행 0, 원인을 고치면 같은 시도 registered", SKIP, () => {
  const { id: m, acct } = newMember();
  const s = unregisteredAttempt(m, acct);
  const secret1 = q(`select encode(secret, 'hex') from public.aif_w02_s2_hmac_keys where key_version = 1;`);
  q(`alter table public.aif_w02_s2_hmac_keys disable trigger aif_w02_s2_hmac_keys_guard; delete from public.aif_w02_s2_hmac_keys where key_version = 1;
     alter table public.aif_w02_s2_hmac_keys enable trigger aif_w02_s2_hmac_keys_guard;`);
  let before = s2snap();
  assert.equal(backfill(s), "key_missing"); assert.equal(s2snap(), before);
  q(`alter table public.aif_w02_s2_hmac_keys disable trigger aif_w02_s2_hmac_keys_guard; insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (1, decode('${secret1}', 'hex'));
     alter table public.aif_w02_s2_hmac_keys enable trigger aif_w02_s2_hmac_keys_guard;`);
  const { id: m2, acct: acct2 } = newMember();
  const t = unregisteredAttempt(m2, acct2); mapOff(acct2);
  before = s2snap();
  assert.equal(backfill(t), "unmapped"); assert.equal(s2snap(), before); assert.equal(lockRows(acct2), "0");
  mapOn(acct2, m2);
  assert.equal(backfill(s), "registered"); assert.equal(backfill(t), "registered");
});

test("실패 전체 원복: 등록부 삽입 실패 주입 → 백필 오류·등록·충돌·잠금 행 그대로, 제거 뒤 registered", SKIP, () => {
  const { id: m, acct } = newMember(); const s = unregisteredAttempt(m, acct);
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;
     create trigger qa_boom_t before insert on public.aif_binding_signals for each row execute function public.qa_boom();`);
  const before = s2snap();
  const r = run(backfillSql(s));
  assert.equal(r.ok, false); assert.match(errOf(r), /QA_BOOM/); assert.equal(s2snap(), before); assert.equal(lockRows(acct), "0");
  q(`drop trigger qa_boom_t on public.aif_binding_signals; drop function public.qa_boom();`);
  assert.equal(backfill(s), "registered");
});

// ── 두 연결 ──
test("두 연결: 백필 ↔ 새 송신 허가(같은 계정) — 뒤 호출은 결합 잠금 행에서 대기, 둘 다 등록 / 같은 시도 백필 두 개 → 뒤는 idempotent", SKIP, async () => {
  const { id: m, acct } = newMember();
  q(`insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;`);
  const x = unregisteredAttempt(m, acct); const p = startedStep(m, { authorize: false }); target(m, p, acct);
  let r = await twoConn({ aSql: backfillSql(x), aRole: null, bSql: authSql(m, p), bRole: "service_role",
    probe: () => [heldNow("aif_jobs", `id = '${p.job}'`), heldNow("aif_job_steps", `id = '${p.step}'`)] });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]);
  assert.equal(regOf(x), `synth/${acct}/request_key/true/true/1/true/true`); assert.equal(regOf(p), `synth/${acct}/request_key/true/true/1/true/true`);
  const y = unregisteredAttempt(m, acct);
  r = await twoConn({ aSql: backfillSql(y), aRole: null, bSql: backfillSql(y), bRole: null });
  assert.equal(outOf(r.a), "registered"); assert.equal(outOf(r.b), "idempotent");
  assert.equal(q(`select count(*) from public.aif_binding_signals where step_id = '${y.step}';`), "1");
});

test("두 연결: S1 청구 대조가 결합 잠금 행 보유 → 백필은 회원·작업·단계(share)를 쥔 채 잠금 행 대기 → 청구 applied·백필 registered(청구 판정 불변)", SKIP, async () => {
  const { id: m, acct } = newMember();
  q(`insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;`);
  const c = startedStep(m); const x = unregisteredAttempt(m, acct);
  const r = await twoConn({ aSql: reconSql(acct, "S3-R", sig(c.rk)), aRole: "service_role", bSql: backfillSql(x), bRole: null,
    probe: () => [heldNow("aif_jobs", `id = '${x.job}'`), heldNow("aif_job_steps", `id = '${x.step}'`)] });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]);
  assert.equal(lineOf(acct, "S3-R"), "applied:-:true"); assert.equal(outOf(r.b), "registered");
});

test("두 연결 삭제 경합: 삭제가 먼저 작업을 쥐면 백필은 작업 행에서 대기 뒤 skipped_missing(새 행 0) / 백필이 먼저면 삭제는 작업 행에서 대기 뒤 방금 등록된 행을 묘비로", SKIP, async () => {
  const { id: m, acct } = newMember();
  q(`insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;`);
  const reg = startedStep(m, { authorize: false }); target(m, reg, acct); assert.equal(authorize(m, reg).authorized, true);
  const x = unregisteredAttempt(m, acct);
  // x는 아직 등록 행이 없어 직접 삭제도 가능하지만, 운영과 같은 순서를 쓰도록 전용 삭제 함수로 경합시킨다
  const before = regAll();
  let r = await twoConn({ aSql: deleteJobsSql([x.job]), aRole: null, bSql: backfillSql(x), bRole: null });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(outOf(r.b), "skipped_missing"); assert.equal(regAll(), before);
  const y = unregisteredAttempt(m, acct);
  r = await twoConn({ aSql: backfillSql(y), aRole: null, bSql: deleteJobsSql([y.job]), bRole: null });
  assert.equal(outOf(r.a), "registered"); assert.match(r.b.out, /"tombstoned": 1/);
  assert.equal(regAll(), `${Number(before.split("/")[0]) + 1}/${Number(before.split("/")[1]) + 1}`);
});

// ── 원복 ──
test("S3 원복: 트랜잭션 밖 거절 / 등록 쓰는 중이면 55P03 / 객체 드리프트 거절 / 정상 원복은 S3만 걷어 냄 — 백필이 만든 S2 등록 행·S2·S1 기록 그대로", SKIP, async () => {
  const applied = shape();
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const { id: m, acct } = newMember(); const s = unregisteredAttempt(m, acct);
  const inflight = session(`set application_name = 's3_inflight';\nbegin;\n${backfillSql(s)}\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's3_inflight' and state = 'active' and wait_event = 'PgSleep';`, (v) => v === "1", "실행 중 백필");
  const t0 = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 1500);
  assert.equal((await inflight).ok, true);
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_s3_backfill_attempt(uuid, integer) to service_role;`, /applied state drift/],
    [`create or replace function public.aif_w02_s3_find_unregistered() returns table (step_id uuid, attempt integer, provider text, account text) language sql stable security definer set search_path = pg_catalog, pg_temp as $f$ select null::uuid, null::integer, null::text, null::text where false $f$;`, /applied state drift/],
    [`delete from public.aif_w02_s3_objects where object_kind = 'table';`, /object record invalid/],
  ]) {
    const x = await runQuiet(`begin;\n${sql}\n${ROLLBACK}\ncommit;`);
    assert.equal(x.ok, false, sql); assert.match(errOf(x), re, sql);
  }
  assert.equal(shape(), applied);
  const restSql = `select (select count(*) from public.aif_binding_signals) || '|' || (select string_agg(object_kind || object_name || fingerprint, ',' order by object_kind, object_name) from public.aif_w02_s2_objects)
    || '|' || (select string_agg(object_kind || object_name || fingerprint, ',' order by object_kind, object_name) from public.aif_w02_s1_objects);`;
  const rest = q(restSql);
  const done = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(done.ok, true, done.err);
  assert.equal(shape(), PRE);
  assert.equal(q(restSql), rest);
});
