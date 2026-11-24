// W02-W00 C9k-2 후보(청구 판정 다시 시도 3회 · 소진 시 AIF01 RESOLUTION_UNSTABLE)의 격리 시험 (2026-11-24, CC-SNS-01, 주인님 결정 2026-11-22 1번, 설계 msg_910dc1c68cfa·msg_4711dc7fab3e).
// 실행: node --test tests/sql/w02_c9k2.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02c9k2_20261124만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + 대역 + W01 4개 + U1~U5a + S1 + S2 + 시험 키 1 + S3 + S4 + S5 + C9k-1, 그 위에 C9k-2를 시험 안에서 적용한다.
// 흔들림 재현: 시험 안에서만 S4 해석 함수(aif_w02_s4_resolve)를 감싸, 정해 둔 호출 차례에 「미해결」을 돌려준다. 호출 차례는 시퀀스로 센다
//   (시퀀스는 하위 블록 되돌림에도 줄지 않으므로 실제 시도 횟수 = 호출 수 / 2). 원래 해석 함수는 시험이 끝나면 정의 그대로 되돌린다.
// ★ 합성: 공급자 'synth', 통화 XTS. 실제 공급자 호출·실제 키 0. 운영 DB 0.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02c9k2_20261124";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4", "u5"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const [S1, S2, S3, S4, S5] = ["s1", "s2", "s3", "s4", "s5"].map((s) => rd("candidates", `aif_w02_${s}_candidate.sql`));
const C9K = rd("candidates", "aif_w02_c9k_candidate.sql");
const CANDIDATE = rd("candidates", "aif_w02_c9k2_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_c9k2_rollback.sql");
const C9K_ROLLBACK = rd("candidates", "aif_w02_c9k_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("C9k-2 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

const EXTRA_FIXTURE = `
create table auth.users (id uuid primary key, email text);
create table public.aif_projects (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), revision integer not null default 1);
create table public.qa_gate (name text primary key);
grant select on public.qa_gate to service_role;
create sequence public.qa_resolve_calls;
create table public.qa_flip (n bigint primary key);`;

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
  return new Promise((resolve) => {
    const p = TARGET.docker.spawn(psqlArgs(DB)); let out = "", err = "";
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => resolve({ ok: code === 0, out: out.trim(), err: err.trim() }));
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

let seq = 0;
const uid = () => `00000000-0000-4000-8000-${(++seq).toString(16).padStart(12, "0")}`;
const call = (name, args) => JSON.parse(lastLine(q(`set role service_role;\nselect public.aif_w02_${name}(${args});`)));
function newMember() {
  const id = uid();
  q(`insert into auth.users (id, email) values ('${id}', 'u${seq}@example.test');
     insert into public.profiles (id) values ('${id}');
     insert into public.qa_quota (user_id, quota_bytes, retention_days, unlimited_retention) values ('${id}', null, 30, false);
     insert into public.aif_member_exec_state (user_id, consent_version) values ('${id}', 1);
     insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${id}', 'XTS', 1000, 'Etc/UTC');`);
  const acct = `acct-${seq}`;
  const ops = `'${JSON.stringify([{ provider: "synth", account: acct, user_id: id }])}'::jsonb`;
  assert.equal(call("c9k_set_mapping", ops).results[0].result, "bound");
  return { id, acct };
}
const GRAPH = `[{"step_key": "img", "estimated_cost": 2}, {"step_key": "vid", "estimated_cost": 3, "after": "img"}]`;
let keyN = 0;
function startedStep(m) {
  const p = q(`insert into public.aif_projects (user_id) values ('${m}') returning id;`);
  const pf = call("preflight", `'${m}', '${p}', '{}'::jsonb, '${GRAPH}'::jsonb, 'XTS', 600`);
  const job = call("start", `'${m}', '${p}', '${pf.preflight_id}', 'c9k2-key-${++keyN}-000'`).job_id;
  const step = q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`);
  const tok = call("claim", `'${m}', '${step}', 'server', 300`).fencing_token;
  return { job, step, tok, rk: q(`select request_key from public.aif_job_steps where id = '${step}';`) };
}
const target = (m, s, acct) => q(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'synth', '${acct}');`);
const authorize = (m, s) => call("authorize_submit", `'${m}', '${s.step}', 1, ${s.tok}`);
const regOf = (s) => q(`select count(*) from public.aif_binding_signals where step_id = '${s.step}';`);
const intentOf = (s) => q(`select (submit_intent_at is not null)::text from public.aif_job_steps where id = '${s.step}';`);
function registered(m, acct) { const s = startedStep(m); target(m, s, acct); assert.equal(authorize(m, s).authorized, true); assert.notEqual(regOf(s), "0"); return s; }
// C9k-1 뒤에는 매핑 직접 DML이 막혀 있다 — 시험 준비에서만 소유자가 보호 트리거를 잠시 끄고 매핑을 뺐다가 되돌려 「허가됨·대상 동결·미등록」 시도를 만든다
function unregisteredAttempt(m, acct) {
  const s = startedStep(m); target(m, s, acct);
  q(`alter table public.aif_billing_accounts disable trigger aif_billing_accounts_c9k_guard;
     delete from public.aif_billing_accounts where provider = 'synth' and account = '${acct}';
     alter table public.aif_billing_accounts enable trigger aif_billing_accounts_c9k_guard;`);
  assert.equal(authorize(m, s).authorized, true);
  q(`alter table public.aif_billing_accounts disable trigger aif_billing_accounts_c9k_guard;
     insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${acct}', '${m}');
     alter table public.aif_billing_accounts enable trigger aif_billing_accounts_c9k_guard;`);
  assert.equal(regOf(s), "0"); assert.equal(intentOf(s), "true");
  return s;
}
const backfillSql = (s) => `select public.aif_w02_s3_backfill_attempt('${s.step}', 1);`;
const sig = (rk, extra = []) => JSON.stringify([...(rk ? [{ kind: "request_key", value: rk }] : []), ...extra]);
const recon4 = (acct, line, signals, { cur = "XTS", amount = "2.5", src = "fixture:batch-1" } = {}) =>
  call("s4_reconcile_invoice_line", `'synth', '${acct}', '${line}', '${signals}'::jsonb, '${cur}', ${amount}, '${src}'`);
const recon4Sql = (acct, line, signals, { cur = "XTS", amount = "2.5", src = "fixture:batch-1" } = {}) =>
  `select public.aif_w02_s4_reconcile_invoice_line('synth', '${acct}', '${line}', '${signals}'::jsonb, '${cur}', ${amount}, '${src}');`;
const entry = (s) => q(`select cost_status || ':' || amount::numeric(12,4) from public.aif_budget_entries where step_id = '${s.step}';`);
const lineOf = (acct, line) => q(`select coalesce((select outcome || ':' || coalesce(reason, '-') from public.aif_invoice_lines where provider = 'synth' and account = '${acct}' and line_no = '${line}'), '-');`);
const lineSnap = () => q(`select (select count(*) from public.aif_invoice_lines) || '|' || (select count(*) from public.aif_cost_conflicts) || '|' || (select count(*) from public.aif_billing_bind_locks)
  || '|' || (select count(*) from public.aif_w02_s4_line_notes) || '|' || (select count(*) from public.aif_budget_entries where cost_status = 'confirmed');`);
const driftRows = () => q(`select (select count(*) from public.aif_invoice_lines where reason = 'drift') || '|' || (select count(*) from public.aif_cost_conflicts where reason = 'drift');`);
const REG4 = `'public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text)'::regprocedure`;
const fp4 = () => q(`select md5(pg_get_functiondef(p.oid)) || '|' || pg_get_userbyid(p.proowner) || '|' || coalesce(p.proacl::text, '-') from pg_proc p where p.oid = ${REG4};`);
const fp4Recorded = () => q(`select fingerprint from public.aif_w02_s4_objects where object_kind = 'function' and object_name = 'aif_w02_s4_reconcile_invoice_line';`);
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)) || ':' || coalesce(proacl::text, '-'), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%'), '-');`);

// ── 흔들림 주입(시험 전용) ──
let RESOLVE_DEF = null;
function flip(ns) {
  q(`delete from public.qa_flip; ${ns.map((n) => `insert into public.qa_flip (n) values (${n});`).join(" ")} alter sequence public.qa_resolve_calls restart;`);
  q(`create or replace function public.aif_w02_s4_resolve(p_provider text, p_account text, p_norm jsonb) returns jsonb
     language plpgsql volatile security definer set search_path = pg_catalog, pg_temp as $f$
     declare v_n bigint := nextval('public.qa_resolve_calls');
     begin
       if exists (select 1 from public.qa_flip where n = v_n) then
         return jsonb_build_object('member', null, 'unresolved', true, 'invalidated', false, 'targets', '[]'::jsonb, 'notes', '[]'::jsonb);
       end if;
       return public.qa_resolve_real(p_provider, p_account, p_norm);
     end $f$;`);
}
const unflip = () => q(RESOLVE_DEF);
const calls = () => q(`select case when is_called then last_value else 0 end from public.qa_resolve_calls;`);

let gateSeq = 0;
const waitGate = (g, tag) => `/* ${tag} */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${g}') loop perform pg_sleep(0.02); end loop; end $g$;`;
async function twoConn({ aSql, aRole = null, bSql, bRole = null }) {
  const g = `tc${++gateSeq}`;
  const setRole = (r) => (r ? `set role ${r};\n` : "");
  const a = session(`set application_name = 'c9k2_a';\n${setRole(aRole)}begin;\n${aSql}\n${waitGate(g, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'c9k2_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 'c9k2_b';\n${setRole(bRole)}${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 'c9k2_b' and a.application_name = 'c9k2_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  q(`insert into public.qa_gate (name) values ('${g}');`);
  return { a: await a, b: await b };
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
  for (const s of [S3, S4, S5, C9K]) q(`begin;\n${s}\ncommit;`);
  RESOLVE_DEF = q(`select pg_get_functiondef('public.aif_w02_s4_resolve(text, text, jsonb)'::regprocedure);`);
  q(`select 1; ${RESOLVE_DEF.replace("FUNCTION public.aif_w02_s4_resolve(", "FUNCTION public.qa_resolve_real(")}`);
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

test("적용 전제: 원복은 「적용돼 있지 않다」 / S4 청구 함수가 기록과 다르면 거절(0변경) / 정상 적용 → 함수 1개만 바뀌고 소유자·권한 그대로, 기록 3행 / 두 번 적용 거절", SKIP, () => {
  const r0 = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r0.ok, false); assert.match(errOf(r0), /AIF_W02_C9K2_ROLLBACK_REFUSED: candidate is not applied/);
  q(`alter function public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) set work_mem = '64kB';`);
  const r1 = run(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(r1.ok, false); assert.match(errOf(r1), /AIF_W02_C9K2_PREREQ_DRIFT: S4 reconcile/);
  q(`alter function public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) reset work_mem;`);
  assert.equal(shape(), PRE); assert.equal(fp4(), fp4Recorded());
  // P3(2026-11-24 독립 검수): C9k-1 물건이 기록과 다르면(행 수 10은 그대로) 0쓰기 거절 — 함수 하나·트리거 하나를 각각 바꿔 본다
  for (const [change, undo] of [
    [`alter function public.aif_w02_c9k_set_mapping(jsonb) set work_mem = '64kB';`, `alter function public.aif_w02_c9k_set_mapping(jsonb) reset work_mem;`],
    [`alter table public.aif_billing_accounts disable trigger aif_billing_accounts_c9k_guard;`, `alter table public.aif_billing_accounts enable trigger aif_billing_accounts_c9k_guard;`],
  ]) {
    q(change);
    assert.equal(q(`select count(*) from public.aif_w02_c9k_objects;`), "10");
    const rc = run(`begin;\n${CANDIDATE}\ncommit;`);
    assert.equal(rc.ok, false); assert.match(errOf(rc), /AIF_W02_C9K2_PREREQ_DRIFT: C9k-1$/);
    q(undo);
    assert.equal(q(`select to_regclass('public.aif_w02_c9k2_objects') is null and to_regclass('public.aif_w02_c9k2_s4_backup') is null;`), "t");
    assert.equal(fp4(), fp4Recorded());
  }
  assert.equal(shape(), PRE);
  const acl = q(`select coalesce(proacl::text, '-') || '|' || pg_get_userbyid(proowner) from pg_proc where oid = ${REG4};`);
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select count(*) from public.aif_w02_c9k2_objects;`), "3");
  assert.equal(q(`select coalesce(proacl::text, '-') || '|' || pg_get_userbyid(proowner) from pg_proc where oid = ${REG4};`), acl);
  assert.notEqual(fp4(), fp4Recorded());
  assert.equal(q(`select string_agg(r || ':' || has_function_privilege(r, ${REG4}, 'execute'), ',' order by r) from unnest(array['anon', 'authenticated', 'service_role']) r;`),
    "anon:false,authenticated:false,service_role:true");
  // 바뀐 함수는 시험 대상 하나뿐(나머지 aif_w02_* 함수 정의·권한은 그대로)
  const fnPart = (s) => s.split("|")[1].split(",").filter((f) => !f.startsWith("aif_w02_s4_reconcile_invoice_line:")).join(",");
  assert.equal(fnPart(shape()), fnPart(PRE));
  const r2 = run(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(r2.ok, false); assert.match(errOf(r2), /AIF_W02_C9K2_PREREQ_DRIFT: C9k-2 objects already exist/);
});

test("흔들림 없음: applied·재전달·처음 보는 신호 unresolved는 S4 그대로, 다시 시도 0(해석 호출 수 그대로)", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct);
  flip([]);
  assert.equal(recon4(acct, "N-1", sig(a.rk)).outcome, "applied"); assert.equal(calls(), "2");
  flip([]);
  assert.equal(recon4(acct, "N-1", sig(a.rk)).replay, true); assert.equal(calls(), "1");
  flip([]);
  const u = recon4(acct, "N-2", sig("no-such-key-000000000000"));
  assert.equal(u.outcome, "ambiguous"); assert.equal(u.reason, "unresolved"); assert.equal(calls(), "2");
  unflip();
  assert.equal(driftRows(), "0|0");
});

test("다시 시도: (가) 사전 후보 → 잠금 아래 미해결 1번 → 2번째 시도 applied / (나) 사전 후보 없음 → 잠금 아래 단일 대상 → applied / 2번 흔들려도 3번째에 applied", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct), b = registered(m, acct), c = registered(m, acct);
  flip([2]);
  const ra = recon4(acct, "R-1", sig(a.rk)); unflip();
  assert.equal(ra.outcome, "applied"); assert.equal(ra.step_id, a.step); assert.equal(calls(), "4");
  flip([1]);
  const rb = recon4(acct, "R-2", sig(b.rk)); unflip();
  assert.equal(rb.outcome, "applied"); assert.equal(rb.step_id, b.step); assert.equal(calls(), "4");
  flip([2, 4]);
  const rc = recon4(acct, "R-3", sig(c.rk)); unflip();
  assert.equal(rc.outcome, "applied"); assert.equal(calls(), "6");
  assert.match(entry(a), /^confirmed:2\.5000/); assert.match(entry(c), /^confirmed:2\.5000/);
  // 되돌린 시도는 흔적이 없다: 원장 3행(모두 applied)·충돌 0·메모 0·drift 0
  assert.equal(q(`select count(*) || ':' || count(*) filter (where outcome = 'applied') from public.aif_invoice_lines where account = '${acct}';`), "3:3");
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where account = '${acct}';`), "0");
  assert.equal(driftRows(), "0|0");
});

test("소진: 3번 모두 흔들리면 하위 블록 밖에서 AIF01 RESOLUTION_UNSTABLE(예외) → 원장·충돌·결합 잠금 행·메모·비용 0쓰기, 4번째 시도 없음 / 흔들림이 멎으면 같은 항목 재전달은 처음 처리로 applied", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct);
  const before = lineSnap(); const cost = entry(a);
  flip([2, 4, 6]);
  const r = run(`\\set VERBOSITY verbose\nset role service_role;\n${recon4Sql(acct, "U-1", sig(a.rk))}`);
  assert.equal(r.ok, false); assert.match(r.err, /ERROR:\s+AIF01: RESOLUTION_UNSTABLE/);
  assert.equal(calls(), "6");
  unflip();
  assert.equal(lineSnap(), before); assert.equal(entry(a), cost); assert.equal(lineOf(acct, "U-1"), "-");
  // 흔들림이 멎은 뒤 같은 line_no 재전달 → 처음 처리
  flip([]);
  const again = recon4(acct, "U-1", sig(a.rk)); unflip();
  assert.equal(again.outcome, "applied"); assert.equal(again.replay, false); assert.match(entry(a), /^confirmed:2\.5000/);
  assert.equal(driftRows(), "0|0");
});

test("소진 0쓰기(새 결합 잠금 행): 결합 잠금 행이 없는 계정에서 3번 흔들려도 새 잠금 행·원장 0", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = registered(m, acct);
  q(`delete from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}';`);
  const lockRows = () => q(`select count(*) from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}';`);
  assert.equal(lockRows(), "0");
  flip([2, 4, 6]);
  const r = run(`set role service_role;\n${recon4Sql(acct, "L-1", sig(a.rk))}`);
  unflip();
  assert.equal(r.ok, false); assert.match(errOf(r), /RESOLUTION_UNSTABLE/);
  assert.equal(lockRows(), "0"); assert.equal(lineOf(acct, "L-1"), "-"); assert.match(entry(a), /^reserved:/);
});

test("두 연결: 백필이 먼저 결합 잠금 행을 쥐면 사전 후보 없던 청구는 대기 → (S4는 drift 기록) C9k-2는 다시 시도해 applied", SKIP, async () => {
  const { id: m, acct } = newMember();
  const y = unregisteredAttempt(m, acct);
  const r = await twoConn({ aSql: backfillSql(y), bSql: recon4Sql(acct, "D-2", sig(y.rk)), bRole: "service_role" });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err);
  const o = firstJson(r.b.out); assert.equal(o.outcome, "applied"); assert.equal(o.step_id, y.step);
  assert.match(entry(y), /^confirmed:2\.5000/);
  assert.equal(lineOf(acct, "D-2"), "applied:-"); assert.equal(driftRows(), "0|0");
});

test("되돌리기 순서(P3): C9k-2가 적용된 채 C9k-1만 원복하면 거절, 모양·기록·매핑 FK 그대로", SKIP, () => {
  const before = shape();
  const fk = () => q(`select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey';`);
  const fkBefore = fk();
  const r = run(`begin;\n${C9K_ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_C9K_ROLLBACK_REFUSED: C9k-2 is applied - roll back C9k-2 first/);
  assert.equal(shape(), before); assert.equal(fk(), fkBefore); assert.equal(fkBefore, "FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT");
  assert.equal(q(`select (select count(*) from public.aif_w02_c9k_objects) || '|' || (select count(*) from public.aif_w02_c9k2_objects);`), "10|3");
});

test("C9k-2 원복: 함수가 적용 뒤 바뀌면 거절(0변경) / 정상 원복 → S4 기록 지문으로 복원·C9k-2 표 0·모양 = 적용 전, 흔들림은 다시 drift로 기록(이전 규칙)", SKIP, () => {
  q(`alter function public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) set work_mem = '64kB';`);
  const r1 = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r1.ok, false); assert.match(errOf(r1), /AIF_W02_C9K2_ROLLBACK_REFUSED: applied state drift/);
  q(`alter function public.aif_w02_s4_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) reset work_mem;`);
  const r2 = run(ROLLBACK);
  assert.equal(r2.ok, false, "트랜잭션 밖 원복은 임시 표(on commit drop) 단계에서 멈춰야 합니다");
  q(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(fp4(), fp4Recorded()); assert.equal(shape(), PRE);
  const { id: m, acct } = newMember();
  const a = registered(m, acct);
  flip([2]);
  const o = recon4(acct, "B-1", sig(a.rk)); unflip();
  assert.equal(o.outcome, "ambiguous"); assert.equal(o.reason, "drift"); assert.equal(calls(), "2");
});

test("되돌리기 순서(P3): C9k-2 원복 뒤에는 C9k-1 원복이 정상 → C9k 물건 0·매핑 FK cascade 복원, 매핑 행은 그대로", SKIP, () => {
  assert.equal(q(`select to_regclass('public.aif_w02_c9k2_objects') is null;`), "t");
  const maps = q(`select count(*) from public.aif_billing_accounts;`);
  q(`begin;\n${C9K_ROLLBACK}\ncommit;`);
  assert.equal(q(`select to_regclass('public.aif_w02_c9k_objects') is null and to_regclass('public.aif_w02_c9k_map_plan') is null;`), "t");
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'aif\_w02\_c9k\_%';`), "0");
  assert.equal(q(`select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey';`),
    "FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE");
  assert.equal(q(`select count(*) from public.aif_billing_accounts;`), maps);
});
