// W02-W00 S2 후보(송신 허가와 같은 트랜잭션의 고정 request_key 명시 등록)의 격리 시험 (2026-11-21, CC-SNS-01, Master msg_fac77316a2d4).
// 실행: node --test tests/sql/w02_s2.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02s2_20261121만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + auth.users·aif_projects 대역 + W01 실제 마이그레이션 4개 + U1~U5a + S1 A2(파일 그대로) + S2. 운영·공유 DB 0, 공급자 호출 0.
// ★ 합성: 청구 계정 매핑·단계별 청구 대상은 시험(postgres = 서버 대역)이 넣는다. 공급자 'synth'. 통화 XTS.
// ★ 두 연결: qa_gate로 커밋 직전 대기. 잠금 순서는 한 행을 쥔 채 NOWAIT 탐침. 진행 중 연결은 application_name으로만 식별.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02s2_20261121";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4", "u5"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const S1 = rd("candidates", "aif_w02_s1_candidate.sql");
const CANDIDATE = rd("candidates", "aif_w02_s2_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_s2_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("S2 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
  for (const u of [...UNITS, S1]) q(`begin;\n${u}\ncommit;`);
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
const regOf = (s) => q(`select coalesce(string_agg(provider || '/' || account || '/' || kind || '/' || (value = st.request_key) || '/' || (b.step_id = st.id) || '/' || b.attempt || '/' || (b.user_id = st.user_id) || '/' || (invalidated_at is null), ','), '-')
  from public.aif_binding_signals b join public.aif_job_steps st on st.id = '${s.step}' where b.value = st.request_key;`);
const regRows = (acct) => q(`select count(*) from public.aif_binding_signals where account = '${acct}';`);
const regConf = (acct) => q(`select coalesce(string_agg(reason, ',' order by reason), '-') from public.aif_binding_register_conflicts where account = '${acct}';`);
const lockRows = (acct) => q(`select count(*) from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}';`);
const intentOf = (s) => q(`select (submit_intent_at is not null)::text from public.aif_job_steps where id = '${s.step}';`);
const lockRowSql = (acct) => `insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;
      select 1 from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}' for update;`;
const s2snap = () => q(`select (select count(*) from public.aif_step_billing_targets) || '|' || (select count(*) from public.aif_binding_signals)
  || '|' || (select count(*) from public.aif_binding_register_conflicts) || '|' || (select count(*) from public.aif_billing_bind_locks)
  || '|' || (select count(*) from public.aif_job_steps where submit_intent_at is not null);`);

// ── 적용 전·전제 ──
test("적용 전: S2 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, async () => {
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_S2_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE);
});

test("이전 객체 가드: S1(지문·기록)·U5a·U4 적용 상태가 다르거나 S2 객체가 이미 있으면 무변경 중단", SKIP, () => {
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) to authenticated;`, /AIF_W02_S2_PREREQ_DRIFT: S1/],
    [`alter table public.aif_invoice_lines disable trigger aif_invoice_lines_immutable;`, /AIF_W02_S2_PREREQ_DRIFT: S1/],
    [`delete from public.aif_w02_s1_objects where object_kind = 'table' and object_name = 'aif_billing_bind_locks';`, /AIF_W02_S2_PREREQ_MISSING: S1/],
    [`update public.aif_w02_s1_objects set fingerprint = 'x' where object_kind = 'function' and object_name = 'aif_w02_resolve_invoice_signals';`, /AIF_W02_S2_PREREQ_DRIFT: S1/],
    [`grant execute on function public.aif_w02_record_late_outcome(uuid, uuid, integer) to authenticated;`, /AIF_W02_S2_PREREQ_DRIFT: U5a/],
    [`update public.aif_w02_u4_overlay_backup set owner_name = null where object_name = 'aif_w02_claim';`, /AIF_W02_S2_PREREQ_DRIFT: U4 backup row/],
    [`create table public.aif_binding_signals (id int);`, /S2 objects already exist/],
    [`create function public.aif_w02_s2_extra() returns integer language sql as 'select 1';`, /S2 objects already exist/],
    // A2: 자기 기록과 일관되게 맞춘 S1 변형(정의 바꾸고 기록도 갱신) → 자기 대조는 통과하지만 고정판 비교에서 거절
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_resolve_invoice_signals'::regproc), 'v_unresolved boolean := false;', 'v_unresolved boolean := false; /* variant */'); end $d$;
      update public.aif_w02_s1_objects set fingerprint = (select md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-')
        from pg_proc p where p.proname = 'aif_w02_resolve_invoice_signals') where object_name = 'aif_w02_resolve_invoice_signals';`, /AIF_W02_S2_PREREQ_DRIFT: S1 fixed definition/],
  ]) {
    const r = run(`begin;\n${sql}\n${CANDIDATE}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re, sql);
  }
  assert.equal(shape(), PRE);
});

test("적용: 한 트랜잭션으로 성공 — S2 함수 5개 API 실행 0, 새 표 4개 RLS 켬·API 권한 0, aif_job_steps 트리거 2개, 객체 지문 11행, 기존 함수 정의 무변경", SKIP, () => {
  const fnBefore = q(`select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%';`);
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%' and proname not like 'aif\\_w02\\_s2\\_%';`), fnBefore);
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon','authenticated','service_role']) r(role)
    where n.nspname = 'public' and p.proname like 'aif\\_w02\\_s2\\_%' and has_function_privilege(r.role, p.oid, 'execute');`), "0");
  assert.equal(q(`select string_agg(relname || ':' || relrowsecurity, ',' order by relname) from pg_class where relname in ('aif_step_billing_targets','aif_binding_signals','aif_binding_register_conflicts','aif_w02_s2_objects');`),
    "aif_binding_register_conflicts:true,aif_binding_signals:true,aif_step_billing_targets:true,aif_w02_s2_objects:true");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r, unnest(array['public.aif_step_billing_targets','public.aif_binding_signals','public.aif_binding_register_conflicts','public.aif_w02_s2_objects']) t
    where has_table_privilege(r, t, 'select') or has_table_privilege(r, t, 'insert') or has_table_privilege(r, t, 'update') or has_table_privilege(r, t, 'delete');`), "0");
  assert.equal(q(`select string_agg(object_kind || '=' || n, ',' order by object_kind) from (select object_kind, count(*) n from public.aif_w02_s2_objects group by object_kind) x;`), "function=5,table=4,trigger=2");
});

// ── 등록 경계 ──
test("송신 허가 + 청구 대상 있음: 같은 트랜잭션에서 고정 request_key 1행 등록(그 시도·그 회원·유효), S1 결합 잠금 행 생성, 충돌 0 / 같은 트랜잭션을 되돌리면 등록·잠금 행·의도 모두 0", SKIP, () => {
  const { id: m, acct } = newMember(); const s = startedStep(m, { authorize: false });
  target(m, s, acct);
  const before = s2snap();
  const rb = run(`set role service_role;\nbegin;\n${authSql(m, s)}\nrollback;`);
  assert.equal(rb.ok, true, rb.err); assert.match(rb.out, /"authorized": true/);
  assert.equal(s2snap(), before); assert.equal(intentOf(s), "false"); assert.equal(lockRows(acct), "0");
  assert.equal(authorize(m, s).authorized, true);
  assert.equal(regOf(s), `synth/${acct}/request_key/true/true/1/true/true`);
  assert.equal(lockRows(acct), "1"); assert.equal(regConf(acct), "-"); assert.equal(intentOf(s), "true");
});

test("청구 대상 없음(계정 미확정): 송신 허가 결과는 기존과 같고 등록·귀속·잠금 행 0 / 송신 허가 거절 경로(토큰 불일치)도 등록 0", SKIP, () => {
  const { id: m, acct } = newMember(); const s = startedStep(m, { authorize: false });
  const before = s2snap();
  const r = authorize(m, s);
  assert.equal(r.authorized, true); assert.equal(r.step_id, s.step);
  assert.equal(regRows(acct), "0"); assert.equal(lockRows(acct), "0"); assert.equal(regConf(acct), "-");
  const after = s2snap().split("|"); const b = before.split("|");
  assert.deepEqual([after[0], after[1], after[2], after[3]], [b[0], b[1], b[2], b[3]]);
  const s2 = startedStep(m, { authorize: false }); target(m, s2, acct);
  const bad = call("authorize_submit", `'${m}', '${s2.step}', 1, ${s2.tok + 1}`);
  assert.equal(bad.authorized, false); assert.equal(bad.code, "STALE_FENCING");
  assert.equal(regRows(acct), "0"); assert.equal(lockRows(acct), "0"); assert.equal(intentOf(s2), "false");
});

test("등록 실패 주입: 등록부 삽입이 실패하면 송신 허가 트랜잭션 전체가 되돌아감(의도·등록·잠금 행 0), 실패 제거 뒤 같은 시도 허가·등록 1", SKIP, () => {
  const { id: m, acct } = newMember(); const s = startedStep(m, { authorize: false }); target(m, s, acct);
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;
     create trigger qa_boom_t before insert on public.aif_binding_signals for each row execute function public.qa_boom();`);
  const before = s2snap();
  const r = run(`set role service_role;\n${authSql(m, s)}`);
  assert.equal(r.ok, false); assert.match(errOf(r), /QA_BOOM/);
  assert.equal(s2snap(), before); assert.equal(intentOf(s), "false"); assert.equal(lockRows(acct), "0");
  q(`drop trigger qa_boom_t on public.aif_binding_signals; drop function public.qa_boom();`);
  assert.equal(authorize(m, s).authorized, true); assert.equal(regRows(acct), "1");
});

test("고정 키·대상 변경 거절: 단계 request_key·시도 변경, 청구 대상 수정·허가 뒤 추가/삭제, 다른 회원·없는 계정 대상, 등록부 직접 수정/삭제 — 단계가 지워질 때의 연쇄 삭제만 허용", SKIP, () => {
  const { id: m, acct } = newMember(); const s = startedStep(m, { authorize: false }); target(m, s, acct);
  const { acct: otherAcct } = newMember();
  const err = (sql) => { const r = run(sql); assert.equal(r.ok, false, sql); return errOf(r); };
  assert.match(err(`update public.aif_job_steps set request_key = 'rk-changed-${s.step}' where id = '${s.step}';`), /AIF_STEP_IDENTITY_IMMUTABLE/);
  assert.match(err(`update public.aif_job_steps set attempt = 9 where id = '${s.step}';`), /AIF_STEP_IDENTITY_IMMUTABLE/);
  assert.match(err(`update public.aif_step_billing_targets set account = '${otherAcct}' where step_id = '${s.step}';`), /AIF_IMMUTABLE: aif_step_billing_targets/);
  const s2 = startedStep(m, { authorize: false });
  assert.match(err(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s2.step}', 1, '${m}', 'synth', '${otherAcct}');`), /AIF_BILLING_TARGET_ACCOUNT_MISMATCH/);
  assert.match(err(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s2.step}', 1, '${m}', 'synth', 'no-such-acct');`), /AIF_BILLING_TARGET_ACCOUNT_MISMATCH/);
  target(m, s2, acct); q(`delete from public.aif_step_billing_targets where step_id = '${s2.step}';`);
  assert.equal(authorize(m, s).authorized, true);
  assert.match(err(`delete from public.aif_step_billing_targets where step_id = '${s.step}';`), /AIF_BILLING_TARGET_FROZEN/);
  const s3 = startedStep(m); // 이미 허가된 시도
  assert.match(err(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s3.step}', 1, '${m}', 'synth', '${acct}');`), /AIF_BILLING_TARGET_FROZEN/);
  assert.match(err(`update public.aif_binding_signals set invalidated_at = now() where account = '${acct}';`), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.match(err(`delete from public.aif_binding_signals where account = '${acct}';`), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.equal(regRows(acct), "1");
  q(`delete from public.aif_jobs where id = '${s.job}';`);
  assert.equal(regRows(acct), "0");
  assert.equal(q(`select count(*) from public.aif_step_billing_targets where step_id = '${s.step}';`), "0");
});

test("유일 충돌(A18): 같은 값이 다른 시도에 이미 등록 → 등록 0·other_attempt 1건, 무효화된 값 → invalidated 1건, 같은 시도에 이미 유효 → 멱등(기록 0) — 셋 다 송신 허가는 유지", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = startedStep(m, { authorize: false }), b = startedStep(m, { authorize: false }); target(m, a, acct);
  q(`insert into public.aif_binding_signals (provider, account, kind, value, step_id, attempt, user_id) values ('synth', '${acct}', 'request_key', '${a.rk}', '${b.step}', 1, '${m}');`);
  assert.equal(authorize(m, a).authorized, true);
  assert.equal(q(`select (step_id = '${b.step}')::text from public.aif_binding_signals where value = '${a.rk}';`), "true");
  assert.equal(regConf(acct), "other_attempt");
  assert.equal(q(`select (step_id = '${a.step}' and attempt = 1)::text from public.aif_binding_register_conflicts where account = '${acct}';`), "true");
  const c = startedStep(m, { authorize: false }); target(m, c, acct);
  q(`insert into public.aif_binding_signals (provider, account, kind, value, step_id, attempt, user_id, invalidated_at) values ('synth', '${acct}', 'request_key', '${c.rk}', '${c.step}', 1, '${m}', now());`);
  assert.equal(authorize(m, c).authorized, true);
  assert.equal(regConf(acct), "invalidated,other_attempt");
  assert.equal(q(`select (invalidated_at is not null)::text from public.aif_binding_signals where value = '${c.rk}';`), "true");
  const d = startedStep(m, { authorize: false }); target(m, d, acct);
  q(`insert into public.aif_binding_signals (provider, account, kind, value, step_id, attempt, user_id, registered_at) values ('synth', '${acct}', 'request_key', '${d.rk}', '${d.step}', 1, '${m}', '2000-01-01');`);
  assert.equal(authorize(m, d).authorized, true);
  assert.equal(regConf(acct), "invalidated,other_attempt");
  assert.equal(q(`select registered_at::date::text from public.aif_binding_signals where value = '${d.rk}';`), "2000-01-01");
  assert.equal(regRows(acct), "3");
  const upd = run(`update public.aif_binding_register_conflicts set reason = 'invalidated' where account = '${acct}';`);
  assert.equal(upd.ok, false); assert.match(errOf(upd), /AIF_IMMUTABLE: aif_binding_register_conflicts/);
});

// ── 두 연결 ──
test("두 연결: 같은 새 계정의 두 송신 허가 동시 → 뒤 호출은 앞 호출의 잠금 행 생성을 기다림, 둘 다 허가·등록 2행·잠금 행 1·교착 0", SKIP, async () => {
  const { id: m, acct } = newMember(); const a = startedStep(m, { authorize: false }), b = startedStep(m, { authorize: false });
  target(m, a, acct); target(m, b, acct);
  const r = await gatedRace({ aSql: authSql(m, a), bSql: authSql(m, b) });
  assert.match(r.a.out, /"authorized": true/); assert.match(r.b.out, /"authorized": true/);
  assert.equal(regRows(acct), "2"); assert.equal(lockRows(acct), "1"); assert.equal(regConf(acct), "-");
});

test("두 연결 잠금 순서: 결합 잠금 행을 다른 연결(S1 청구 대조)이 쥐고 있으면 송신 허가는 회원·작업·단계를 잡은 채 잠금 행에서 기다리고, 풀린 뒤 허가·등록", SKIP, async () => {
  const { id: m, acct } = newMember(); const c = startedStep(m); const s = startedStep(m, { authorize: false }); target(m, s, acct);
  q(`insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;`);
  const p = await lockOrderProbe({ holdSql: `${lockRowSql(acct)}\n${reconSql(acct, "S2-LK", sig(c.rk))}`, bSql: authSql(m, s),
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", s.job], ["step", "aif_job_steps", s.step]],
    extra: `select count(*) from public.aif_binding_signals where account = '${acct}';` });
  assert.deepEqual(p.held, { member: true, job: true, step: true });
  assert.equal(p.extra, "0");
  assert.match(p.b.out, /"authorized": true/);
  assert.equal(regRows(acct), "1"); assert.equal(lineOf(acct, "S2-LK"), "applied:-:true");
});

// ── A2: 매핑 재확인·대상 동결 경합 ──
// 역할 지정 두 연결: A는 커밋 직전 관문에서 대기, B는 자동 커밋으로 실행 → B가 A에 막힌 것을 확인한 뒤 A를 풀고 둘 다 기다린다
async function twoConn({ aSql, aRole, bSql, bRole }) {
  const g = `tc${++gateSeq}`;
  const setRole = (r) => (r ? `set role ${r};\n` : "");
  const a = session(`set application_name = 's2_a';\n${setRole(aRole)}begin;\n${aSql}\n${waitGate(g, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's2_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 's2_b';\n${setRole(bRole)}${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 's2_b' and a.application_name = 's2_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  q(`insert into public.qa_gate (name) values ('${g}');`);
  return { a: await a, b: await b };
}
const targetSql = (m, s, acct) => `insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'synth', '${acct}');`;
const moveMapSql = (acct, to) => `${lockRowSql(acct)}
      delete from public.aif_billing_accounts where provider = 'synth' and account = '${acct}';
      ${to ? `insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${acct}', '${to}');` : ""}`;

test("결합 잠금 아래 매핑 재확인(A2): 대상 저장 뒤 매핑이 사라지거나 다른 회원으로 넘어가면 등록·귀속·새 잠금 행 0, 송신 허가는 그대로 true / 이미 있던 잠금 행은 그대로", SKIP, () => {
  const { id: m, acct } = newMember(); const { id: m2 } = newMember();
  const s = startedStep(m, { authorize: false }); target(m, s, acct);
  q(moveMapSql(acct, m2));
  const r = authorize(m, s); assert.equal(r.authorized, true); assert.equal(intentOf(s), "true");
  assert.equal(regRows(acct), "0"); assert.equal(regConf(acct), "-"); assert.equal(lockRows(acct), "1"); // 잠금 행은 매핑 이전 때 이미 생김
  const { id: m3, acct: acct3 } = newMember();
  const s3 = startedStep(m3, { authorize: false }); target(m3, s3, acct3);
  q(`delete from public.aif_billing_accounts where provider = 'synth' and account = '${acct3}';`);
  assert.equal(lockRows(acct3), "0");
  assert.equal(authorize(m3, s3).authorized, true);
  assert.equal(regRows(acct3), "0"); assert.equal(lockRows(acct3), "0");
});

test("두 연결 매핑 경계(A2): 매핑 이전이 결합 잠금 행을 쥔 동안 송신 허가는 회원·작업·단계를 잡은 채 대기 → 이전 반영 뒤 등록 0·허가 true / 반대로 허가가 먼저 잠금 행을 쥐면 매핑 이전이 기다리고 허가는 이전 전 매핑으로 등록 1", SKIP, async () => {
  const { id: m, acct } = newMember(); const { id: m2 } = newMember();
  const s = startedStep(m, { authorize: false }); target(m, s, acct);
  q(`insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;`);
  const p = await lockOrderProbe({ holdSql: moveMapSql(acct, m2), bSql: authSql(m, s),
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", s.job], ["step", "aif_job_steps", s.step]] });
  assert.deepEqual(p.held, { member: true, job: true, step: true });
  assert.match(p.b.out, /"authorized": true/); assert.equal(regRows(acct), "0");
  const { id: n, acct: nacct } = newMember(); const { id: n2 } = newMember();
  const t = startedStep(n, { authorize: false }); target(n, t, nacct);
  q(`insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${nacct}') on conflict do nothing;`);
  const r = await twoConn({ aSql: authSql(n, t), aRole: "service_role", bSql: moveMapSql(nacct, n2), bRole: null });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.match(r.a.out, /"authorized": true/);
  assert.equal(regOf(t), `synth/${nacct}/request_key/true/true/1/true/true`);
  assert.equal(q(`select (user_id = '${n2}')::text from public.aif_billing_accounts where account = '${nacct}';`), "true");
});

test("두 연결 대상 동결(A2): 대상 넣기·지우기와 송신 허가가 같은 단계 행 잠금을 공유 — 허가 먼저면 대상 쓰기는 기다린 뒤 FROZEN(대상 변화 0), 대상 쓰기 먼저면 허가는 기다린 뒤 최신 대상으로 등록/미등록", SKIP, async () => {
  const { id: m, acct } = newMember();
  // 허가 먼저 → 대상 넣기 FROZEN
  const a1 = startedStep(m, { authorize: false });
  let r = await twoConn({ aSql: authSql(m, a1), aRole: "service_role", bSql: targetSql(m, a1, acct), bRole: null });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, false); assert.match(errOf(r.b), /AIF_BILLING_TARGET_FROZEN/);
  assert.equal(q(`select count(*) from public.aif_step_billing_targets where step_id = '${a1.step}';`), "0"); assert.equal(regOf(a1), "-");
  // 허가 먼저 → 대상 지우기 FROZEN(등록 유지)
  const a2 = startedStep(m, { authorize: false }); target(m, a2, acct);
  r = await twoConn({ aSql: authSql(m, a2), aRole: "service_role", bSql: `delete from public.aif_step_billing_targets where step_id = '${a2.step}';`, bRole: null });
  assert.equal(r.b.ok, false); assert.match(errOf(r.b), /AIF_BILLING_TARGET_FROZEN/);
  assert.equal(q(`select count(*) from public.aif_step_billing_targets where step_id = '${a2.step}';`), "1"); assert.equal(regOf(a2), `synth/${acct}/request_key/true/true/1/true/true`);
  // 대상 넣기 먼저 → 허가가 기다린 뒤 그 대상으로 등록
  const a3 = startedStep(m, { authorize: false });
  r = await twoConn({ aSql: targetSql(m, a3, acct), aRole: null, bSql: authSql(m, a3), bRole: "service_role" });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.match(r.b.out, /"authorized": true/);
  assert.equal(regOf(a3), `synth/${acct}/request_key/true/true/1/true/true`);
  // 대상 지우기 먼저 → 허가가 기다린 뒤 대상 없음으로 미등록
  const a4 = startedStep(m, { authorize: false }); target(m, a4, acct);
  r = await twoConn({ aSql: `delete from public.aif_step_billing_targets where step_id = '${a4.step}';`, aRole: null, bSql: authSql(m, a4), bRole: "service_role" });
  assert.equal(r.b.ok, true, r.b.err); assert.match(r.b.out, /"authorized": true/); assert.equal(regOf(a4), "-");
});

// ── S1 회귀(같은 DB) ──
test("S1 회귀: S2 설치 뒤에도 청구 대조는 단계 고정 키로 판정(등록된 시도·청구 대상 없는 시도 모두 applied), 대기 중 매핑 교체는 drift 그대로", SKIP, async () => {
  const { id: m, acct } = newMember();
  const reg = startedStep(m, { authorize: false }); target(m, reg, acct); assert.equal(authorize(m, reg).authorized, true);
  const plain = startedStep(m);
  assert.equal(recon(acct, "S2-R1", sig(reg.rk)).outcome, "applied");
  assert.equal(recon(acct, "S2-R2", sig(plain.rk)).outcome, "applied");
  const { id: m2 } = newMember(); const c = startedStep(m);
  const p = await lockOrderProbe({
    holdSql: `${lockRowSql(acct)}
      delete from public.aif_billing_accounts where provider = 'synth' and account = '${acct}';
      insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${acct}', '${m2}');`,
    bSql: reconSql(acct, "S2-R3", sig(c.rk)), probes: [["member", "aif_member_exec_state", m]] });
  assert.deepEqual(p.held, { member: true });
  const r = firstJson(p.b.out); assert.equal(r.outcome, "ambiguous"); assert.equal(r.reason, "drift");
  assert.match(entry(c.step), /^reserved:/);
});

// ── 원복 ──
test("S2 원복: 잔존 거절 / 트랜잭션 밖 거절 / 실행 중 송신 허가 → 즉시 55P03 / 객체 드리프트 거절 / 잔존 행을 지우면 S2만 걷어 냄·U1~U5a·S1 그대로", SKIP, async () => {
  const applied = shape();
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /durable S2 state exists/);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const { id: m, acct } = newMember(); const s = startedStep(m, { authorize: false }); target(m, s, acct);
  const inflight = session(`set application_name = 's1_inflight';\nset role service_role;\nbegin;\n${authSql(m, s)}\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's1_inflight' and state = 'active' and wait_event = 'PgSleep';`, (v) => v === "1", "실행 중 송신 허가");
  const t0 = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 1500);
  assert.equal((await inflight).ok, true);
  q(`alter table public.aif_step_billing_targets disable trigger aif_step_billing_targets_guard; delete from public.aif_step_billing_targets;
     alter table public.aif_step_billing_targets enable trigger aif_step_billing_targets_guard;
     alter table public.aif_binding_signals disable trigger aif_binding_signals_no_delete; delete from public.aif_binding_signals;
     alter table public.aif_binding_signals enable trigger aif_binding_signals_no_delete;
     delete from public.aif_binding_register_conflicts;`);
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_s2_register_request_key() to service_role;`, /applied state drift/],
    [`alter table public.aif_job_steps disable trigger aif_job_steps_s2_register;`, /applied state drift/],
    [`create index qa_s2_idx on public.aif_binding_signals (registered_at);`, /applied state drift/],
    [`alter table public.aif_step_billing_targets alter column created_at drop default;`, /applied state drift/],
    [`delete from public.aif_w02_s2_objects where object_kind = 'trigger';`, /object record invalid/],
  ]) {
    const x = await runQuiet(`begin;\n${sql}\n${ROLLBACK}\ncommit;`);
    assert.equal(x.ok, false, sql); assert.match(errOf(x), re, sql);
  }
  assert.equal(shape(), applied);
  const restSql = `select (select count(*) from public.aif_job_steps where submit_intent_at is not null) || '|' || (select count(*) from public.aif_billing_bind_locks)
    || '|' || (select string_agg(object_kind || ':' || object_name || ':' || fingerprint, ',' order by object_kind, object_name) from public.aif_w02_s1_objects);`;
  const rest = q(restSql);
  const done = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(done.ok, true, done.err);
  assert.equal(shape(), PRE);
  assert.equal(q(restSql), rest);
});
