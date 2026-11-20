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

test("적용: 한 트랜잭션으로 성공 — S2 함수 16개 API 실행 0, 새 표 7개 RLS 켬·API 권한 0, aif_job_steps 트리거 4개, 객체 지문 27행, 기존 함수 정의 무변경 / 시험 전용 HMAC 키 1 등록", SKIP, () => {
  const fnBefore = q(`select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%';`);
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%' and proname not like 'aif\\_w02\\_s2\\_%';`), fnBefore);
  assert.equal(q(`select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace, unnest(array['anon','authenticated','service_role']) r(role)
    where n.nspname = 'public' and p.proname like 'aif\\_w02\\_s2\\_%' and has_function_privilege(r.role, p.oid, 'execute');`), "0");
  const T7 = ['aif_step_billing_targets','aif_w02_s2_hmac_keys','aif_w02_s2_digest_config','aif_binding_signals','aif_binding_register_conflicts','aif_w02_s2_delete_plan','aif_w02_s2_objects'];
  assert.equal(q(`select count(*) filter (where relrowsecurity) || '/' || count(*) from pg_class where relname in (${T7.map((x) => `'${x}'`).join(",")});`), "7/7");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r, unnest(array[${T7.map((x) => `'public.${x}'`).join(",")}]) t
    where has_table_privilege(r, t, 'select') or has_table_privilege(r, t, 'insert') or has_table_privilege(r, t, 'update') or has_table_privilege(r, t, 'delete');`), "0");
  assert.equal(q(`select string_agg(object_kind || '=' || n, ',' order by object_kind) from (select object_kind, count(*) n from public.aif_w02_s2_objects group by object_kind) x;`), "function=16,table=7,trigger=4");
  assert.equal(q(`select current_digest_version || '/' || current_key_version from public.aif_w02_s2_digest_config;`), "1/1");
  q(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (1, decode(repeat('11', 32), 'hex'));`);
});

// ── A3: 고정 인코딩·HMAC ──
test("고정 인코딩·HMAC(A3): RFC 4231 시험 값 2건 / 바이트열 'AIFB'‖버전‖종류‖(길이‖UTF-8)×3 / UTF-8 바이트 길이 경계 / NFC 동일 / 필드 경계 모호성 0 / v1·v2 차이", SKIP, () => {
  assert.equal(q(`select encode(public.aif_w02_s2_hmac_sha256('Jefe'::bytea, 'what do ya want for nothing?'::bytea), 'hex');`), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
  assert.equal(q(`select encode(public.aif_w02_s2_hmac_sha256(decode(repeat('aa', 131), 'hex'), 'Test Using Larger Than Block-Size Key - Hash Key First'::bytea), 'hex');`), "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54");
  assert.equal(q(`select encode(public.aif_w02_s2_encode(1::smallint, 'request_key', ' Synth ', ' a1 ', 'K'), 'hex');`),
    "41494642" + "0001" + "0001" + "00000005" + "73796e7468" + "00000002" + "6131" + "00000001" + "4b");
  assert.equal(q(`select encode(public.aif_w02_s2_encode(1::smallint, 'provider_request_id', 'synth', 'a', 'v'), 'hex');`).slice(0, 16), "4149464200010002");
  const lenErr = (sql) => { const r = run(sql); assert.equal(r.ok, false, sql); assert.match(errOf(r), /AIF_ENCODING_LENGTH/); };
  lenErr(`select public.aif_w02_s2_encode(1::smallint, 'request_key', 'synth', 'a', repeat('가', 67));`);
  assert.equal(q(`select length(public.aif_w02_s2_encode(1::smallint, 'request_key', 'synth', 'a', repeat('가', 66)));`), String(4 + 2 + 2 + 4 + 5 + 4 + 1 + 4 + 198));
  lenErr(`select public.aif_w02_s2_encode(1::smallint, 'request_key', repeat('p', 101), 'a', 'v');`);
  lenErr(`select public.aif_w02_s2_encode(1::smallint, 'request_key', 'synth', '  ', 'v');`);
  assert.equal(q(`select (public.aif_w02_s2_encode(1::smallint, 'request_key', 'synth', 'a', U&'\\00E9') = public.aif_w02_s2_encode(1::smallint, 'request_key', 'synth', 'a', U&'e\\0301'))::text;`), "true");
  assert.equal(q(`select (${digestOf("ab", "c")} = ${digestOf("a", "bc")})::text;`), "false");
  // A4: v2는 바이트 배치만 다름(AIF2·값→계정→공급자), 동등관계(정규형)는 v1과 같음 — 대소문자 다른 값은 두 버전 모두에서 구별
  assert.equal(q(`select encode(public.aif_w02_s2_encode(2::smallint, 'request_key', ' Synth ', ' a1 ', 'K'), 'hex');`),
    "41494632" + "0002" + "0001" + "00000001" + "4b" + "00000002" + "6131" + "00000005" + "73796e7468");
  assert.equal(q(`select (${digestOf("a", "Abc", 1)} = ${digestOf("a", "Abc", 2)})::text || '/' || (${digestOf("a", "abc", 1)} = ${digestOf("a", "abc", 2)})::text;`), "false/false");
  assert.equal(q(`select (public.aif_w02_s2_encode(2::smallint, 'request_key', 'synth', 'a', 'Abc') = public.aif_w02_s2_encode(2::smallint, 'request_key', 'synth', 'a', 'abc'))::text
    || '/' || (public.aif_w02_s2_encode(1::smallint, 'request_key', 'synth', 'a', 'Abc') = public.aif_w02_s2_encode(1::smallint, 'request_key', 'synth', 'a', 'abc'))::text
    || '/' || (public.aif_w02_s2_encode(2::smallint, 'request_key', 'synth', 'a', U&'\\00E9') = public.aif_w02_s2_encode(2::smallint, 'request_key', 'synth', 'a', U&'e\\0301'))::text;`), "false/false/true");
  assert.equal(q(`select (public.aif_w02_s2_digest(1::smallint, 9::smallint, 'request_key', 'synth', 'a', 'v') is null)::text;`), "true");
});

test("구/신 버전 재등록 차단(A3): v1·키1로 등록된 신호는 인코딩 v2·키2로 바뀐 뒤에도 다른 시도가 다시 등록 못함(other_attempt)·같은 시도는 멱등, 새 시도는 현재 v2·키2로 등록", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = startedStep(m, { authorize: false }); target(m, a, acct); assert.equal(authorize(m, a).authorized, true);
  const b = startedStep(m, { authorize: false });
  const reg = (s, value) => q(`select public.aif_w02_s2_register('synth', '${acct}', 'request_key', '${value}', '${s.step}', 1, '${m}');`);
  q(`update public.aif_w02_s2_digest_config set current_digest_version = 2;`);
  assert.equal(reg(b, a.rk), "other_attempt"); assert.equal(reg(a, a.rk), "idempotent");
  q(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (2, decode(repeat('22', 32), 'hex')); update public.aif_w02_s2_digest_config set current_key_version = 2;`);
  assert.equal(reg(b, a.rk), "other_attempt");
  assert.equal(regRows(acct), "1");
  const c = startedStep(m, { authorize: false }); target(m, c, acct); assert.equal(authorize(m, c).authorized, true);
  assert.equal(q(`select digest_version || '/' || key_version from public.aif_binding_signals where step_id = '${c.step}';`), "2/2");
  assert.equal(regOf(c), `synth/${acct}/request_key/true/true/1/true/true`);
  assert.equal(regConf(acct), "other_attempt");
  // A4: 계약상 다른 값(대소문자만 다른 값)은 v2·키2에서도 다른 신호로 등록됨(동등관계 불변)
  const e = startedStep(m, { authorize: false });
  assert.equal(reg(e, a.rk.toUpperCase() === a.rk ? a.rk.toLowerCase() : a.rk.toUpperCase()), "registered");
  q(`update public.aif_w02_s2_digest_config set current_digest_version = 1, current_key_version = 1;`);
});

test("키 버전 불변·퇴역 규칙(A4): 비밀 변경·삭제 거절, 최대 이하 번호 재사용 거절, 현재 키·등록부가 쓰는 키 퇴역 거절, 미사용 키만 퇴역(번호 기억), 설정은 퇴역·없는 키를 현재로 못 둠, 설정 행 추가·삭제 거절", SKIP, () => {
  const err = (sql) => { const r = run(sql); assert.equal(r.ok, false, sql); return errOf(r); };
  assert.match(err(`update public.aif_w02_s2_hmac_keys set secret = decode(repeat('44', 32), 'hex') where key_version = 1;`), /AIF_KEY_IMMUTABLE/);
  assert.match(err(`delete from public.aif_w02_s2_hmac_keys where key_version = 2;`), /AIF_KEY_IMMUTABLE/);
  assert.match(err(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (1, decode(repeat('44', 32), 'hex'));`), /AIF_KEY_VERSION_REUSE/);
  q(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (5, decode(repeat('55', 32), 'hex'));`);
  assert.match(err(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (4, decode(repeat('44', 32), 'hex'));`), /AIF_KEY_VERSION_REUSE/);
  q(`update public.aif_w02_s2_hmac_keys set secret = null, retired_at = now() where key_version = 5;`);
  assert.match(err(`insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (5, decode(repeat('55', 32), 'hex'));`), /AIF_KEY_VERSION_REUSE/);
  assert.match(err(`update public.aif_w02_s2_hmac_keys set secret = null, retired_at = now() where key_version = 1;`), /AIF_KEY_IN_USE/);
  assert.match(err(`update public.aif_w02_s2_hmac_keys set secret = null, retired_at = now() where key_version = 2;`), /AIF_KEY_IN_USE/);
  assert.match(err(`update public.aif_w02_s2_digest_config set current_key_version = 5;`), /AIF_KEY_NOT_ACTIVE/);
  assert.match(err(`update public.aif_w02_s2_digest_config set current_key_version = 9;`), /AIF_KEY_NOT_ACTIVE/);
  assert.match(err(`delete from public.aif_w02_s2_digest_config;`), /AIF_IMMUTABLE: aif_w02_s2_digest_config/);
  assert.equal(q(`select string_agg(key_version || ':' || (secret is not null), ',' order by key_version) from public.aif_w02_s2_hmac_keys;`), "1:true,2:true,5:false");
});

test("단일 정규형(A4): 청구 대상은 정규형 공급자·계정만, 정규형이 다른 S1 매핑과는 일치 0, 정규형 아닌 직접 등록은 잠금 행·등록 0으로 거절", SKIP, () => {
  const { id: m, acct } = newMember(); const s = startedStep(m, { authorize: false });
  const err = (sql) => { const r = run(sql); assert.equal(r.ok, false, sql); return errOf(r); };
  assert.match(err(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'Synth', '${acct}');`), /AIF_BILLING_TARGET_NONCANONICAL/);
  assert.match(err(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'synth', ' ${acct}');`), /AIF_BILLING_TARGET_NONCANONICAL/);
  // 트리거를 꺼도 검사 제약이 같은 정규형을 강제(이중 경계)
  assert.match(err(`begin;\nalter table public.aif_step_billing_targets disable trigger aif_step_billing_targets_guard;
    insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'Synth', '${acct}');\ncommit;`), /aif_step_billing_targets_canonical/);
  const raw = `${acct}-z `;
  q(`insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${raw}', '${m}');`); // S1 표의 비정규 매핑(수정하지 않음)
  assert.match(err(`insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'synth', '${acct}-z');`), /AIF_BILLING_TARGET_ACCOUNT_MISMATCH/);
  const before = s2snap();
  assert.match(err(`select public.aif_w02_s2_register('synth', '${raw}', 'request_key', '${s.rk}', '${s.step}', 1, '${m}');`), /BINDING_NONCANONICAL/);
  assert.match(err(`select public.aif_w02_s2_register('SYNTH', '${acct}', 'request_key', '${s.rk}', '${s.step}', 1, '${m}');`), /BINDING_NONCANONICAL/);
  assert.equal(s2snap(), before); assert.equal(lockRows(raw), "0");
  target(m, s, acct); assert.equal(authorize(m, s).authorized, true); assert.equal(regOf(s), `synth/${acct}/request_key/true/true/1/true/true`);
});

test("두 연결 키·설정 경계(A4): 회전(설정 FOR UPDATE)이 먼저면 송신 허가는 결합 잠금 행·단계를 쥔 채 설정 행에서 대기 → 회전 뒤 새 현재 키로 등록 / 등록이 설정 FOR SHARE를 쥐면 키 추가·퇴역은 대기 후 진행", SKIP, async () => {
  const { id: m, acct } = newMember();
  q(`insert into public.aif_billing_bind_locks (provider, account) values ('synth', '${acct}') on conflict do nothing;`);
  const a = startedStep(m, { authorize: false }); target(m, a, acct);
  let r = await twoConn({ aSql: `update public.aif_w02_s2_digest_config set current_key_version = 2;`, aRole: null, bSql: authSql(m, a), bRole: "service_role",
    probe: () => [heldNow("aif_billing_bind_locks", `provider = 'synth' and account = '${acct}'`), heldNow("aif_job_steps", `id = '${a.step}'`)] });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]);
  assert.equal(q(`select key_version::text from public.aif_binding_signals where step_id = '${a.step}';`), "2");
  q(`update public.aif_w02_s2_digest_config set current_key_version = 1;`);
  const b = startedStep(m, { authorize: false }); target(m, b, acct);
  r = await twoConn({ aSql: authSql(m, b), aRole: "service_role", bSql: `insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (7, decode(repeat('77', 32), 'hex'));
      update public.aif_w02_s2_hmac_keys set secret = null, retired_at = now() where key_version = 7;`, bRole: null });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err);
  assert.equal(q(`select key_version::text from public.aif_binding_signals where step_id = '${b.step}';`), "1");
  assert.equal(q(`select (secret is null)::text from public.aif_w02_s2_hmac_keys where key_version = 7;`), "true");
});

test("필요한 옛 키 누락(A3·A4): 키 가드로는 쓰는 키를 지울 수 없음 — 소유자가 가드를 끄고 지운 「유실」을 흉내 내면 송신 허가는 true지만 등록·충돌·새 잠금 행 0, 키를 되돌리면 다음 허가는 등록 / 없는 키를 현재로 지정 불가", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = startedStep(m, { authorize: false }); target(m, a, acct); assert.equal(authorize(m, a).authorized, true);
  const secret1 = q(`select encode(secret, 'hex') from public.aif_w02_s2_hmac_keys where key_version = 1;`);
  q(`alter table public.aif_w02_s2_hmac_keys disable trigger aif_w02_s2_hmac_keys_guard; delete from public.aif_w02_s2_hmac_keys where key_version = 1;
     alter table public.aif_w02_s2_hmac_keys enable trigger aif_w02_s2_hmac_keys_guard;`);
  const { id: m2, acct: acct2 } = newMember();
  const d = startedStep(m2, { authorize: false }); target(m2, d, acct2);
  const b4 = s2snap();
  assert.equal(authorize(m2, d).authorized, true); assert.equal(intentOf(d), "true");
  const after = s2snap().split("|"), bb = b4.split("|");
  assert.deepEqual([after[1], after[2], after[3]], [bb[1], bb[2], bb[3]]);
  assert.equal(regRows(acct2), "0"); assert.equal(lockRows(acct2), "0");
  const r = run(`update public.aif_w02_s2_digest_config set current_key_version = 1;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_KEY_NOT_ACTIVE/);
  // 키 복구(소유자 우회로 같은 번호 되돌림) → 등록
  q(`alter table public.aif_w02_s2_hmac_keys disable trigger aif_w02_s2_hmac_keys_guard;
     insert into public.aif_w02_s2_hmac_keys (key_version, secret) values (1, decode('${secret1}', 'hex'));
     alter table public.aif_w02_s2_hmac_keys enable trigger aif_w02_s2_hmac_keys_guard;`);
  const f = startedStep(m2, { authorize: false }); target(m2, f, acct2);
  assert.equal(authorize(m2, f).authorized, true); assert.equal(regOf(f), `synth/${acct2}/request_key/true/true/1/true/true`);
});

// ── A3: 단계 삭제·묘비 ──
test("묘비(A3): 전용 삭제 함수로 작업을 지우면 등록부 행은 남고 식별자(공급자·계정·시도·회원)만 지워짐, 차단 키·버전·무효 상태 유지 → 같은 신호 재등록 0(tombstoned 충돌)", SKIP, () => {
  const { id: m, acct } = newMember();
  const x = startedStep(m, { authorize: false }); target(m, x, acct); assert.equal(authorize(m, x).authorized, true);
  const y = startedStep(m, { authorize: false });
  q(synthRow(acct, y.rk, y.step, m, "invalidated_at=now()"));
  const dx = q(`select binding_digest from public.aif_binding_signals where step_id = '${x.step}';`);
  const dy = q(`select binding_digest from public.aif_binding_signals where step_id = '${y.step}';`);
  const r = JSON.parse(q(`${deleteJobsSql([x.job, y.job])}`));
  assert.deepEqual(r, { jobs: 2, tombstoned: 2 });
  assert.equal(q(`select count(*) from public.aif_jobs where id in ('${x.job}', '${y.job}');`), "0");
  for (const d of [dx, dy]) {
    assert.equal(q(`select (provider is null and account is null and step_id is null and attempt is null and user_id is null and tombstoned_at is not null)::text || '/' || digest_version || '/' || key_version from public.aif_binding_signals where binding_digest = '${d}';`), "true/1/1");
  }
  assert.equal(q(`select (invalidated_at is not null)::text from public.aif_binding_signals where binding_digest = '${dy}';`), "true");
  assert.equal(q(`select count(*) from public.aif_w02_s2_delete_plan;`), "0");
  assert.equal(q(`select count(*) from public.aif_step_billing_targets where step_id = '${x.step}';`), "0");
  const z = startedStep(m, { authorize: false });
  assert.equal(q(`select public.aif_w02_s2_register('synth', '${acct}', 'request_key', '${x.rk}', '${z.step}', 1, '${m}');`), "tombstoned");
  assert.equal(q(`select count(*) from public.aif_binding_signals where binding_digest = '${dx}';`), "1");
  assert.equal(q(`select count(*) from public.aif_binding_register_conflicts where reason = 'tombstoned' and step_id = '${z.step}';`), "1");
});

test("권한·상태 전환 거절(A3): API 역할의 등록부 쓰기·삭제 함수 실행 0 / 단계가 남아 있으면 소유자도 묘비 전환 불가(계획을 손으로 넣어도) / 묘비 재수정·삭제 불가 / 계획 없는 직접·대량·연쇄 삭제 명시 거절", SKIP, () => {
  const { id: m, acct } = newMember();
  const s = startedStep(m, { authorize: false }); target(m, s, acct); assert.equal(authorize(m, s).authorized, true);
  const s2 = startedStep(m, { authorize: false }); target(m, s2, acct); assert.equal(authorize(m, s2).authorized, true);
  const err = (sql) => { const r = run(sql); assert.equal(r.ok, false, sql); return errOf(r); };
  for (const role of ["service_role", "authenticated"]) {
    assert.match(err(`set role ${role};\nupdate public.aif_binding_signals set tombstoned_at = now() where account = '${acct}';`), /permission denied/);
    assert.match(err(`set role ${role};\ndelete from public.aif_binding_signals where account = '${acct}';`), /permission denied/);
    assert.match(err(`set role ${role};\n${deleteJobsSql([s.job])}`), /permission denied/);
  }
  const tomb = `update public.aif_binding_signals set provider = null, account = null, step_id = null, attempt = null, user_id = null, tombstoned_at = now() where step_id = '${s.step}';`;
  assert.match(err(tomb), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.match(err(`begin;\ninsert into public.aif_w02_s2_delete_plan (txid, provider, account) values (pg_current_xact_id(), 'synth', '${acct}');\n${tomb}\ncommit;`), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.match(err(`delete from public.aif_jobs where id = '${s.job}';`), /AIF_UNPLANNED_BINDING_DELETE/);
  assert.match(err(`delete from public.aif_job_steps where id = '${s.step}';`), /AIF_UNPLANNED_BINDING_DELETE/);
  assert.match(err(`delete from public.aif_jobs where id in ('${s.job}', '${s2.job}');`), /AIF_UNPLANNED_BINDING_DELETE/);
  // 다른(이미 끝난) 트랜잭션 번호의 계획은 효력 없음
  q(`insert into public.aif_w02_s2_delete_plan (txid, provider, account) values (pg_current_xact_id(), 'synth', '${acct}');`);
  assert.match(err(`delete from public.aif_jobs where id = '${s.job}';`), /AIF_UNPLANNED_BINDING_DELETE/);
  q(`delete from public.aif_w02_s2_delete_plan;`);
  assert.equal(regRows(acct), "2");
  // 등록되지 않은 단계(대상 없음)는 계획 없이도 지울 수 있음
  const free = startedStep(m);
  q(`delete from public.aif_jobs where id = '${free.job}';`);
  q(deleteJobsSql([s.job]));
  const d = q(`select binding_digest from public.aif_binding_signals where tombstoned_at is not null order by tombstoned_at desc limit 1;`);
  assert.match(err(`update public.aif_binding_signals set registered_at = now() where binding_digest = '${d}';`), /AIF_IMMUTABLE: aif_binding_signals/);
  assert.match(err(`delete from public.aif_binding_signals where binding_digest = '${d}';`), /AIF_IMMUTABLE: aif_binding_signals/);
});

test("실패 전체 원복(A3): 삭제 함수 안의 계획 기록·묘비 전환 실패 주입 → 작업·단계·등록부(살아 있음)·계획·잠금 행 모두 그대로", SKIP, () => {
  const { id: m, acct } = newMember();
  const s = startedStep(m, { authorize: false }); target(m, s, acct); assert.equal(authorize(m, s).authorized, true);
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;`);
  for (const [on, table] of [["before insert on public.aif_w02_s2_delete_plan", "aif_w02_s2_delete_plan"], ["after update on public.aif_binding_signals", "aif_binding_signals"]]) {
    q(`create trigger qa_boom_t ${on} for each row execute function public.qa_boom();`);
    const before = `${s2snap()}|${regOf(s)}|${q(`select count(*) from public.aif_jobs where id = '${s.job}';`)}`;
    const r = run(deleteJobsSql([s.job]));
    assert.equal(r.ok, false, on); assert.match(errOf(r), /QA_BOOM/);
    assert.equal(`${s2snap()}|${regOf(s)}|${q(`select count(*) from public.aif_jobs where id = '${s.job}';`)}`, before, on);
    q(`drop trigger qa_boom_t on public.${table};`);
  }
  q(`drop function public.qa_boom();`);
  assert.deepEqual(JSON.parse(q(deleteJobsSql([s.job]))), { jobs: 1, tombstoned: 1 });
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
  // A3: 등록된 단계의 직접 작업 삭제(연쇄)는 계획이 없어 명시 거절, 전용 함수로만 지움 → 등록 행은 묘비로 남고 대상은 연쇄로 사라짐
  assert.match(err(`delete from public.aif_jobs where id = '${s.job}';`), /AIF_UNPLANNED_BINDING_DELETE/);
  const all0 = regAll();
  q(deleteJobsSql([s.job]));
  assert.equal(regRows(acct), "0");
  assert.equal(regAll(), `${all0.split("/")[0]}/${Number(all0.split("/")[1]) + 1}`);
  assert.equal(q(`select count(*) from public.aif_step_billing_targets where step_id = '${s.step}';`), "0");
});

test("유일 충돌(A18): 같은 값이 다른 시도에 이미 등록 → 등록 0·other_attempt 1건, 무효화된 값 → invalidated 1건, 같은 시도에 이미 유효 → 멱등(기록 0) — 셋 다 송신 허가는 유지", SKIP, () => {
  const { id: m, acct } = newMember();
  const a = startedStep(m, { authorize: false }), b = startedStep(m, { authorize: false }); target(m, a, acct);
  q(synthRow(acct, a.rk, b.step, m));
  assert.equal(authorize(m, a).authorized, true);
  assert.equal(q(`select (step_id = '${b.step}')::text from public.aif_binding_signals where binding_digest = ${digestOf(acct, a.rk)};`), "true");
  assert.equal(regConf(acct), "other_attempt");
  assert.equal(q(`select (step_id = '${a.step}' and attempt = 1)::text from public.aif_binding_register_conflicts where account = '${acct}';`), "true");
  const c = startedStep(m, { authorize: false }); target(m, c, acct);
  q(synthRow(acct, c.rk, c.step, m, "invalidated_at=now()"));
  assert.equal(authorize(m, c).authorized, true);
  assert.equal(regConf(acct), "invalidated,other_attempt");
  assert.equal(q(`select (invalidated_at is not null)::text from public.aif_binding_signals where binding_digest = ${digestOf(acct, c.rk)};`), "true");
  const d = startedStep(m, { authorize: false }); target(m, d, acct);
  q(synthRow(acct, d.rk, d.step, m, "registered_at='2000-01-01'"));
  assert.equal(authorize(m, d).authorized, true);
  assert.equal(regConf(acct), "invalidated,other_attempt");
  assert.equal(q(`select registered_at::date::text from public.aif_binding_signals where binding_digest = ${digestOf(acct, d.rk)};`), "2000-01-01");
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
async function twoConn({ aSql, aRole, bSql, bRole, probe = null }) {
  const g = `tc${++gateSeq}`;
  const setRole = (r) => (r ? `set role ${r};\n` : "");
  const a = session(`set application_name = 's2_a';\n${setRole(aRole)}begin;\n${aSql}\n${waitGate(g, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 's2_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 's2_b';\n${setRole(bRole)}${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 's2_b' and a.application_name = 's2_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const probed = probe ? probe() : null;
  q(`insert into public.qa_gate (name) values ('${g}');`);
  return { a: await a, b: await b, probed };
}
const heldNow = (table, where) => !run(`begin;\nselect 1 from public.${table} where ${where} for update nowait;\nrollback;`).ok;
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

test("두 연결 삭제 경계(A3): 삭제(작업·단계 → 결합 잠금 행)가 먼저면 같은 계정 송신 허가는 잠금 행에서 대기 후 등록 / 허가가 잠금 행을 쥐면 삭제는 자기 작업·단계를 이미 잡은 채 잠금 행에서 대기 / 청구 대조도 같음 / 삭제 대상 작업의 허가는 작업 행 대기 뒤 NOT_FOUND·등록 0", SKIP, async () => {
  const { id: m, acct } = newMember();
  const mk = (auth) => { const s = startedStep(m, { authorize: false }); target(m, s, acct); if (auth) assert.equal(authorize(m, s).authorized, true); return s; };
  // 삭제 먼저 → 다른 작업의 허가가 잠금 행에서 대기
  const d1 = mk(true), p1 = mk(false);
  let r = await twoConn({ aSql: deleteJobsSql([d1.job]), aRole: null, bSql: authSql(m, p1), bRole: "service_role",
    probe: () => [heldNow("aif_jobs", `id = '${p1.job}'`), heldNow("aif_job_steps", `id = '${p1.step}'`)] });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]);
  assert.match(r.b.out, /"authorized": true/); assert.equal(regOf(p1), `synth/${acct}/request_key/true/true/1/true/true`);
  // 허가가 잠금 행 보유 → 삭제는 자기 작업·단계를 이미 잡은 채 잠금 행 대기(그 뒤 새 작업·단계 잠금 없음)
  const d2 = mk(true), p2 = mk(false);
  r = await twoConn({ aSql: authSql(m, p2), aRole: "service_role", bSql: deleteJobsSql([d2.job]), bRole: null,
    probe: () => [heldNow("aif_jobs", `id = '${d2.job}'`), heldNow("aif_job_steps", `id = '${d2.step}'`)] });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]);
  assert.match(r.b.out, /"tombstoned": 1/); assert.equal(regOf(p2), `synth/${acct}/request_key/true/true/1/true/true`);
  // 청구 대조가 잠금 행 보유 → 삭제 대기(자기 작업·단계 보유), 청구 applied
  const d3 = mk(true), c3 = mk(true);
  r = await twoConn({ aSql: reconSql(acct, "S2-DEL", sig(c3.rk)), aRole: "service_role", bSql: deleteJobsSql([d3.job]), bRole: null,
    probe: () => [heldNow("aif_jobs", `id = '${d3.job}'`), heldNow("aif_job_steps", `id = '${d3.step}'`)] });
  assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]); assert.equal(lineOf(acct, "S2-DEL"), "applied:-:true");
  // 삭제 대상 작업의 단계 허가 → 작업 행에서 대기, 삭제 뒤 NOT_FOUND·등록 0
  const d4 = mk(true);
  const before = regAll();
  r = await twoConn({ aSql: deleteJobsSql([d4.job]), aRole: null, bSql: `select public.aif_w02_authorize_submit('${m}', '${d4.step}', 1, ${d4.tok});`, bRole: "service_role" });
  assert.equal(r.b.ok, true, r.b.err); assert.match(r.b.out, /"authorized": false/); assert.match(r.b.out, /NOT_FOUND/);
  assert.equal(regAll(), `${before.split("/")[0]}/${Number(before.split("/")[1]) + 1}`);
});

test("두 연결 대량 삭제(A3): 두 대량 삭제가 계정 두 개를 같은 순서로 공유 → 뒤 삭제는 자기 작업들을 쥔 채 잠금 행에서 대기, 교착 0·전부 묘비", SKIP, async () => {
  const { id: m, acct: accA } = newMember();
  const accB = `${accA}-b`;
  q(`insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${accB}', '${m}');`);
  const mk = (acct) => { const s = startedStep(m, { authorize: false }); target(m, s, acct); assert.equal(authorize(m, s).authorized, true); return s; };
  const xa = mk(accA), xb = mk(accB), ya = mk(accA), yb = mk(accB);
  const before = regAll();
  const r = await twoConn({ aSql: deleteJobsSql([xb.job, xa.job]), aRole: null, bSql: deleteJobsSql([yb.job, ya.job]), bRole: null,
    probe: () => [heldNow("aif_jobs", `id = '${ya.job}'`), heldNow("aif_jobs", `id = '${yb.job}'`)] });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.deepEqual(r.probed, [true, true]);
  assert.match(r.a.out, /"tombstoned": 2/); assert.match(r.b.out, /"tombstoned": 2/);
  assert.equal(regAll(), `${before.split("/")[0]}/${Number(before.split("/")[1]) + 4}`);
  assert.equal(regRows(accA) + "/" + regRows(accB), "0/0");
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
  // 시험 키가 남아 있으면 잔존으로 거절, 지우면 통과 단계로
  const rk = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(rk.ok, false); assert.match(errOf(rk), /durable S2 state exists/);
  q(`update public.aif_w02_s2_digest_config set current_key_version = 2;`);
  const dropKeys = `alter table public.aif_w02_s2_hmac_keys disable trigger aif_w02_s2_hmac_keys_guard; delete from public.aif_w02_s2_hmac_keys;
     alter table public.aif_w02_s2_hmac_keys enable trigger aif_w02_s2_hmac_keys_guard;`;
  const rc = await runQuiet(`begin;\n${dropKeys}\n${ROLLBACK}\ncommit;`);
  assert.equal(rc.ok, false); assert.match(errOf(rc), /durable S2 state exists/);
  q(`update public.aif_w02_s2_digest_config set current_key_version = 1;\n${dropKeys}`);
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_s2_register_request_key() to service_role;`, /applied state drift/],
    [`alter table public.aif_job_steps disable trigger aif_job_steps_s2_register;`, /applied state drift/],
    [`alter table public.aif_job_steps disable trigger aif_job_steps_s2_delete_guard;`, /applied state drift/],
    [`grant execute on function public.aif_w02_s2_delete_jobs(uuid[]) to service_role;`, /applied state drift/],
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
