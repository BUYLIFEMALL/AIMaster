// W02-U5b-1 후보(request_key 청구 대조)의 격리 시험 (2026-11-21, CC-SNS-01, Master msg_5ef47d43c91f, 계약 W00_BASELINE §26-4 「라」).
// 실행: node --test tests/sql/w02_u5b.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02u5b_20261121만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + auth.users·aif_projects 대역 + W01 실제 마이그레이션 4개 + U1~U5a(파일 그대로) + U5b-1. 운영·공유 DB 0, 공급자 호출 0.
// ★ 합성: 청구 계정 ↔ 회원 매핑은 시험(postgres)만 넣는다. 청구 입력은 service_role로 부르는 시험 전용 신뢰 수집기 대역이다. 통화 XTS·금액은 합성 값.
// ★ 두 연결: qa_gate로 A·B 둘 다 커밋 직전 대기. 잠금 순서는 한 행을 쥔 채 NOWAIT 탐침. 진행 중 연결은 application_name으로만 식별.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02u5b_20261121";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4", "u5"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const CANDIDATE = rd("candidates", "aif_w02_u5b_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_u5b_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("U5b 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
  || '|' || coalesce((select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)) || ':' || coalesce(proacl::text, '-'), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%'), '-');`);

let gateSeq = 0;
const waitGate = (g, tag) => `/* ${tag} */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${g}') loop perform pg_sleep(0.02); end loop; end $g$;`;
async function gatedRace({ aSql, bSql }) {
  const n = ++gateSeq, ga = `a${n}`, gb = `b${n}`;
  const a = session(`set application_name = 'u5b_a';\nset role service_role;\nbegin;\n${aSql}\n${waitGate(ga, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5b_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const baseline = ledger();
  const b = session(`set application_name = 'u5b_b';\nset role service_role;\nbegin;\n${bSql}\n${waitGate(gb, "qa_wait_b")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 'u5b_b' and a.application_name = 'u5b_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const whileBlocked = ledger();
  q(`insert into public.qa_gate (name) values ('${ga}');`);
  const ra = await a;
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5b_b' and query like '%qa_wait_b%';`, (v) => v === "1", "B 관문 도착");
  const afterA = ledger();
  q(`insert into public.qa_gate (name) values ('${gb}');`);
  const rb = await b;
  assert.equal(ra.ok, true, ra.err); assert.equal(rb.ok, true, rb.err);
  return { a: ra, b: rb, baseline, whileBlocked, afterA, final: ledger() };
}
async function lockOrderProbe({ holdSql, bSql, probes, extra = null }) {
  const n = ++gateSeq, gx = `x${n}`;
  const x = session(`set application_name = 'u5b_x';\nbegin;\n${holdSql}\n${waitGate(gx, "qa_wait_x")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5b_x' and query like '%qa_wait_x%';`, (v) => v === "1", "X 관문 도착");
  const b = session(`set application_name = 'u5b_b';\nset role service_role;\n${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity x where b.datname = '${DB}' and x.datname = '${DB}'
      and b.application_name = 'u5b_b' and x.application_name = 'u5b_x' and b.wait_event_type = 'Lock' and x.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 X에 막힘");
  const held = {};
  for (const [label, table, id] of probes) {
    const col = ["aif_member_exec_state", "aif_budget_limits"].includes(table) ? "user_id" : "id";
    held[label] = !run(`begin;\nselect 1 from public.${table} where ${col} = '${id}' for update nowait;\nrollback;`).ok;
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
  for (const u of UNITS) q(`begin;\n${u}\ncommit;`);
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

// ── 적용 전·전제 ──
test("적용 전: U5b 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, async () => {
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U5B_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE);
});

test("이전 객체 가드: U5a 객체(정의·칸·기록)·U4 보관 집합/필수 칸/review 혼재/현재 제약/덮어쓰기 적용 상태가 다르거나 U5b 객체가 이미 있으면 무변경 중단", SKIP, () => {
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_record_late_outcome(uuid, uuid, integer) to authenticated;`, /AIF_W02_U5B_PREREQ_DRIFT: U5a/],
    [`alter table public.aif_job_steps alter column late_asset_id set default gen_random_uuid();`, /AIF_W02_U5B_PREREQ_DRIFT: U5a/],
    [`update public.aif_w02_u5_objects set fingerprint = 'x' where object_kind = 'function';`, /AIF_W02_U5B_PREREQ_DRIFT: U5a/],
    [`delete from public.aif_w02_u5_objects where object_kind = 'column' and object_name like '%late_outcome';`, /AIF_W02_U5B_PREREQ_MISSING: U5a/],
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_claim'::regproc), 'REVIEW_PENDING', 'REVIEW_PENDING2'); end $d$;`, /AIF_W02_U5B_PREREQ_DRIFT: aif_w02_claim/],
    [`update public.aif_w02_u4_overlay_backup set owner_name = null where object_name = 'aif_w02_claim';`, /AIF_W02_U5B_PREREQ_DRIFT: U4 backup row/],
    [`update public.aif_w02_u4_overlay_backup set object_name = 'aif_w02_review_other' where object_name = 'aif_w02_review_pass';`, /AIF_W02_U5B_PREREQ_DRIFT: U4 backup set/],
    [`create function public.aif_w02_review_extra() returns integer language sql as 'select 1';`, /AIF_W02_U5B_PREREQ_DRIFT: U4 review functions mixed/],
    [`alter table public.aif_followups drop constraint aif_followups_reason_check; alter table public.aif_followups add constraint aif_followups_reason_check check (reason is not null) not valid;`, /AIF_W02_U5B_PREREQ_DRIFT: aif_followups_reason_check/],
    [`create table public.aif_invoice_lines (id int);`, /U5b objects already exist/],
  ]) {
    const r = run(`begin;\n${sql}\n${CANDIDATE}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re);
  }
  assert.equal(shape(), PRE);
});

test("적용: 한 트랜잭션으로 성공 — 대조 함수 service_role만·불변 트리거 함수 실행 0, 새 표 4개 RLS 켬·API 권한 0, 객체 지문 7행", SKIP, () => {
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select string_agg(proname || ':' || has_function_privilege('anon', p.oid, 'execute') || has_function_privilege('authenticated', p.oid, 'execute') || has_function_privilege('service_role', p.oid, 'execute'), ',' order by proname)
    from pg_proc p where proname in ('aif_w02_reconcile_invoice_line', 'aif_w02_u5b_row_immutable', 'aif_w02_resolve_invoice_signals');`),
    "aif_w02_reconcile_invoice_line:falsefalsetrue,aif_w02_resolve_invoice_signals:falsefalsefalse,aif_w02_u5b_row_immutable:falsefalsefalse");
  assert.equal(q(`select string_agg(relname || ':' || relrowsecurity, ',' order by relname) from pg_class where relname in ('aif_billing_accounts','aif_invoice_lines','aif_cost_conflicts','aif_w02_u5b_objects');`),
    "aif_billing_accounts:true,aif_cost_conflicts:true,aif_invoice_lines:true,aif_w02_u5b_objects:true");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r, unnest(array['public.aif_billing_accounts','public.aif_invoice_lines','public.aif_cost_conflicts','public.aif_w02_u5b_objects']) t
    where has_table_privilege(r, t, 'select') or has_table_privilege(r, t, 'insert') or has_table_privilege(r, t, 'update');`), "0");
  assert.equal(q(`select string_agg(object_kind || '=' || n, ',' order by object_kind) from (select object_kind, count(*) n from public.aif_w02_u5b_objects group by object_kind) x;`), "function=3,table=4");
});

// ── 판정 ──
test("입력 모양: 통화·금액 정밀도·신호 모양·종류가 어긋나면 INVALID_INPUT, 원장·충돌·비용 0", SKIP, () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  const before = ledger();
  for (const [signals, o] of [
    [sig(c.rk), { cur: "xts" }], [sig(c.rk), { amount: "1.23456" }], [sig(c.rk), { amount: "-1" }], [sig(c.rk), { amount: "1000001" }],
    [`{"kind": "request_key"}`, {}], [`[{"kind": "request_key"}]`, {}], [`[{"kind": "other", "value": "x"}]`, {}],
    [`[{"kind": "request_key", "value": ""}]`, {}], [`[{"kind": "request_key", "value": 1}]`, {}], [`[{"kind": "request_key", "value": "x", "extra": 1}]`, {}],
    [sig(c.rk), { src: "bad ref" }], [sig(c.rk), { src: "x".repeat(201) }],
  ]) assert.equal(recon(acct, "bad-1", signals, o).code, "INVALID_INPUT", signals);
  assert.equal(ledger(), before); assert.match(entry(c.step), /^reserved:/);
});

test("applied: 매핑된 회원 자신의 request_key 하나로 수렴 → 예약(reserved) → confirmed(청구 금액)·budget_day 그대로·이전 금액 기록, 재전달은 0쓰기", SKIP, () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  q(`update public.aif_budget_entries set budget_day = '2000-01-01' where step_id = '${c.step}';`);
  const r = recon(acct, "L-1", sig(c.rk), { amount: "2.3456" });
  assert.equal(r.outcome, "applied"); assert.equal(r.step_id, c.step);
  assert.equal(entry(c.step), "confirmed:2.3456:2000-01-01");
  assert.equal(q(`select prior_amount::numeric(12,4) from public.aif_invoice_lines where line_no = 'L-1' and account = '${acct}';`), "2.0000");
  const before = ledger();
  const again = recon(acct, "L-1", sig(c.rk), { amount: "2.3456" });
  assert.equal(again.replay, true); assert.equal(again.outcome, "applied");
  assert.equal(ledger(), before);
  // 신호 순서·공백이 달라도 같은 결합 서명(정규화)
  assert.equal(recon(acct, "L-1", JSON.stringify([{ kind: "request_key", value: ` ${c.rk} ` }, { kind: "request_key", value: c.rk }]), { amount: "2.3456" }).replay, true);
});

test("estimated(늦은 기록 뒤) → confirmed: 청구 금액이 추정 금액을 이긴다·차이는 prior_amount로 남김", SKIP, () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  const [path] = q(`select asset_id || '|' || path from public.aif_asset_reserve('${m}', 'generated', 'image/png', 'png', 1000, '${"a".repeat(64)}');`).split("|").slice(1);
  const asset = q(`select asset_id from public.aif_asset_reserve('${m}', 'generated', 'image/png', 'png', 1000, '${"b".repeat(64)}');`);
  const p2 = q(`select path from public.aif_assets where id = '${asset}';`);
  const obj = q(`insert into storage.objects (bucket_id, name, metadata) values ('aif-assets', '${p2}', '{"size": 1000}'::jsonb) returning id;`);
  q(`select public.aif_asset_finalize('${asset}', '${m}', '${obj}');`);
  void path;
  q(`insert into public.aif_completion_evidence (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at, server_cost, server_currency)
     select '${m}', '${c.job}', '${c.step}', 1, request_key, 'fixture_trusted', 'succeeded', '${asset}', clock_timestamp(), 1.75, 'XTS' from public.aif_job_steps where id = '${c.step}';`);
  call("job_cancel", `'${m}', '${c.job}'`);
  assert.equal(call("record_late_outcome", `'${m}', '${c.step}', 1`).cost_status, "estimated");
  assert.match(entry(c.step), /^estimated:1\.7500:/);
  assert.equal(recon(acct, "L-est", sig(c.rk), { amount: "1.9" }).outcome, "applied");
  assert.match(entry(c.step), /^confirmed:1\.9000:/);
  assert.equal(q(`select prior_amount::numeric(12,4) from public.aif_invoice_lines where line_no = 'L-est';`), "1.7500");
});

test("다른 결합·내용의 재전달: 결합 서명 다름 → binding_changed 1건(재발생 1), 내용만 다름 → content_changed 1건 — 원장 원본·비용 불변, 원장 행 수정 불가", SKIP, () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  recon(acct, "L-2", sig(c.rk), { amount: "2" });
  const e0 = entry(c.step), l0 = q(`select source_signals::text || binding_signature || content_signature || amount from public.aif_invoice_lines where line_no = 'L-2';`);
  const { id: other } = newMember(); const oc = startedStep(other);
  const changed = sig(c.rk, [{ kind: "provider_request_id", value: "p-secret-1" }, { kind: "request_key", value: oc.rk }]);
  const b1 = recon(acct, "L-2", changed, { amount: "2", src: "fixture:batch-2" });
  assert.equal(b1.conflict, "binding_changed"); assert.equal(b1.outcome, "applied"); assert.equal(b1.step_id, undefined);
  recon(acct, "L-2", changed, { amount: "2", src: "fixture:batch-3" });
  const c1 = recon(acct, "L-2", sig(c.rk), { amount: "3", cur: "XTS", src: "fixture:batch-4" });
  assert.equal(c1.conflict, "content_changed");
  recon(acct, "L-2", sig(c.rk), { amount: "3", src: "fixture:batch-5" });
  assert.equal(q(`select string_agg(kind, ',' order by kind) from public.aif_cost_conflicts where line_no = 'L-2';`), "binding_changed,content_changed");
  // 수동 대조용 근거: 첫 전달의 출처·통화·금액·서명·종류별 개수와 비교 기준(저장 원장 서명) — 신호 원문·다른 회원 키는 없음
  const ev = (k) => q(`select x.source_ref || '|' || x.delivered_currency || '|' || x.delivered_amount::numeric(12,4) || '|' || x.delivered_signal_counts::text
      || '|' || (x.stored_binding_signature = l.binding_signature) || '|' || (x.stored_content_signature = l.content_signature)
      || '|' || (x.delivered_binding_signature = l.binding_signature) || '|' || (x.delivered_content_signature = l.content_signature)
    from public.aif_cost_conflicts x join public.aif_invoice_lines l on l.provider = x.provider and l.account = x.account and l.line_no = x.line_no
    where x.line_no = 'L-2' and x.kind = '${k}';`);
  assert.equal(ev("binding_changed"), `fixture:batch-2|XTS|2.0000|{"request_key": 2, "provider_request_id": 1}|true|true|false|true`);
  assert.equal(ev("content_changed"), `fixture:batch-4|XTS|3.0000|{"request_key": 1}|true|true|true|false`);
  assert.equal(q(`select count(*) from public.aif_cost_conflicts x where x.line_no = 'L-2' and (to_jsonb(x)::text like '%p-secret-1%' or to_jsonb(x)::text like '%${oc.rk}%' or to_jsonb(x)::text like '%${oc.step}%');`), "0");
  const cu = run(`update public.aif_cost_conflicts set delivered_amount = 0 where line_no = 'L-2';`);
  assert.equal(cu.ok, false); assert.match(errOf(cu), /AIF_IMMUTABLE: aif_cost_conflicts/);
  assert.equal(entry(c.step), e0);
  assert.equal(q(`select source_signals::text || binding_signature || content_signature || amount from public.aif_invoice_lines where line_no = 'L-2';`), l0);
  const upd = run(`update public.aif_invoice_lines set amount = 0 where line_no = 'L-2';`);
  assert.equal(upd.ok, false); assert.match(errOf(upd), /AIF_IMMUTABLE: aif_invoice_lines/);
});

test("귀속 안 됨(비용 0): 신호 0 → nonbound(충돌 0) / 다른 회원의 request_key·매핑 없는 계정·공급자 접수 ID 섞임 → ambiguous(unresolved) / 같은 회원 두 시도 → ambiguous(split) — 단계 식별자 응답 0", SKIP, () => {
  const { id: a, acct: aAcct } = newMember(); const { id: b, acct: bAcct } = newMember();
  const ca = startedStep(a), ca2 = startedStep(a), cb = startedStep(b);
  void bAcct;
  const before = ledger();
  const nb = recon(aAcct, "N-1", "[]"); assert.equal(nb.outcome, "nonbound"); assert.equal(nb.step_id, undefined);
  const other = recon(aAcct, "N-2", sig(cb.rk)); assert.equal(other.outcome, "ambiguous"); assert.equal(other.reason, "unresolved"); assert.equal(other.step_id, undefined);
  const unmapped = recon("no-such-acct", "N-3", sig(ca.rk)); assert.equal(unmapped.reason, "unresolved"); assert.equal(unmapped.step_id, undefined);
  const mixed = recon(aAcct, "N-4", sig(ca.rk, [{ kind: "provider_request_id", value: "p-9" }])); assert.equal(mixed.reason, "unresolved");
  const split = recon(aAcct, "N-5", JSON.stringify([{ kind: "request_key", value: ca.rk }, { kind: "request_key", value: ca2.rk }])); assert.equal(split.reason, "split"); assert.equal(split.step_id, undefined);
  for (const s of [ca.step, ca2.step, cb.step]) assert.match(entry(s), /^reserved:/);
  const [l0, c0, f0] = before.split("|");
  assert.equal(ledger(), `${Number(l0.split("/")[0]) + 5}/${l0.split("/")[1]}|${Number(c0) + 4}|${f0}`);
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where line_no = 'N-1';`), "0");
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where line_no in ('N-2','N-3','N-4','N-5') and step_id is null;`), "4");
});

test("bound_conflict(비용 0·충돌 1): 송신 허가 없음 no_send(released보다 먼저 — 격리 가정) / 의도 있는 시도의 released / 이미 다른 청구로 confirmed / 통화 다름", SKIP, () => {
  const { id: m, acct } = newMember();
  const ns = startedStep(m, { authorize: false });
  call("job_cancel", `'${m}', '${ns.job}'`);
  assert.match(entry(ns.step), /^released:/);
  const r1 = recon(acct, "B-1", sig(ns.rk)); assert.equal(r1.outcome, "bound_conflict"); assert.equal(r1.reason, "no_send");
  const rel = startedStep(m);
  q(`update public.aif_budget_entries set cost_status = 'released', release_reason = 'local_no_send', released_at = now() where step_id = '${rel.step}';`);
  assert.equal(recon(acct, "B-2", sig(rel.rk)).reason, "released");
  const dup = startedStep(m);
  assert.equal(recon(acct, "B-3a", sig(dup.rk), { amount: "2" }).outcome, "applied");
  const r3 = recon(acct, "B-3b", sig(dup.rk), { amount: "2.5" }); assert.equal(r3.reason, "already_confirmed");
  assert.match(entry(dup.step), /^confirmed:2\.0000:/);
  const cur = startedStep(m);
  assert.equal(recon(acct, "B-4", sig(cur.rk), { cur: "XXX" }).reason, "currency"); assert.match(entry(cur.step), /^reserved:/);
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where kind = 'bound_conflict' and line_no in ('B-1','B-2','B-3b','B-4');`), "4");
});

test("0쓰기 거절: 귀속 회원의 예산 상한 행 없음 BUDGET_LIMIT_MISSING / 예약 행 없음 COST_ENTRY_MISSING / 회원 실행 정책 행 없음 MEMBER_STATE_MISSING — 원장·충돌·비용 0, 재시도 가능", SKIP, () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  q(`delete from public.aif_budget_limits where user_id = '${m}';`);
  const before = ledger();
  assert.equal(recon(acct, "Z-1", sig(c.rk)).code, "BUDGET_LIMIT_MISSING");
  assert.equal(ledger(), before); assert.match(entry(c.step), /^reserved:/);
  q(`insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${m}', 'XTS', 1000, 'Etc/UTC');`);
  const d = startedStep(m);
  q(`delete from public.aif_budget_entries where step_id = '${d.step}';`);
  assert.equal(recon(acct, "Z-2", sig(d.rk)).code, "COST_ENTRY_MISSING");
  assert.equal(ledger(), before);
  assert.equal(recon(acct, "Z-1", sig(c.rk)).outcome, "applied");
  const { id: m2, acct: acct2 } = newMember(); const e = startedStep(m2);
  q(`delete from public.aif_member_exec_state where user_id = '${m2}';`);
  const b2 = ledger();
  assert.equal(recon(acct2, "Z-3", sig(e.rk)).code, "MEMBER_STATE_MISSING");
  assert.equal(ledger(), b2);
});

test("원자성: 예약 행 갱신·충돌 기록 삽입 실패 주입 → 원장·충돌·비용 전부 그대로, 실패 제거 뒤 정상", SKIP, () => {
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;`);
  for (const [label, on, table, mk] of [
    ["예약 행 갱신", "before update on public.aif_budget_entries", "aif_budget_entries", (m) => startedStep(m)],
    ["충돌 기록 삽입", "before insert on public.aif_cost_conflicts", "aif_cost_conflicts", (m) => startedStep(m, { authorize: false })],
  ]) {
    const { id: m, acct } = newMember(); const c = mk(m);
    q(`create trigger qa_boom_t ${on} for each row execute function public.qa_boom();`);
    const before = ledger(), e0 = entry(c.step);
    const r = run(`set role service_role;\n${reconSql(acct, "A-1", sig(c.rk))}`);
    assert.equal(r.ok, false, label); assert.match(errOf(r), /QA_BOOM/, label);
    assert.equal(ledger(), before, label); assert.equal(entry(c.step), e0, label);
    q(`drop trigger qa_boom_t on public.${table};`);
    assert.equal(recon(acct, "A-1", sig(c.rk)).ok, true, label);
  }
  q(`drop function public.qa_boom();`);
});

// ── 두 연결 ──
test("두 연결: 같은 청구 항목 두 전달 동시 → 한쪽 applied, 다른 쪽은 기다린 뒤 재전달(0쓰기) / 같은 시도의 다른 청구 두 개 동시 → 한쪽 applied, 다른 쪽 already_confirmed", SKIP, async () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  const s = reconSql(acct, "R-1", sig(c.rk));
  const r1 = await gatedRace({ aSql: s, bSql: s });
  assert.equal(firstJson(r1.a.out).outcome, "applied"); assert.equal(firstJson(r1.b.out).replay, true);
  assert.equal(r1.whileBlocked, r1.baseline); assert.equal(r1.final, r1.afterA);
  const d = startedStep(m);
  const r2 = await gatedRace({ aSql: reconSql(acct, "R-2a", sig(d.rk), { amount: "2" }), bSql: reconSql(acct, "R-2b", sig(d.rk), { amount: "3" }) });
  assert.equal(firstJson(r2.a.out).outcome, "applied"); assert.equal(firstJson(r2.b.out).reason, "already_confirmed");
  assert.match(entry(d.step), /^confirmed:2\.0000:/);
});

test("두 연결 청구↔늦은 기록: 청구 먼저 → confirmed 뒤 늦은 기록은 참고 기록만 / 늦은 기록 먼저 → estimated 뒤 청구가 confirmed(청구 금액 우선)", SKIP, async () => {
  const mkLate = (m, c, cost) => {
    const asset = q(`select asset_id from public.aif_asset_reserve('${m}', 'generated', 'image/png', 'png', 1000, '${"c".repeat(64)}');`);
    const p = q(`select path from public.aif_assets where id = '${asset}';`);
    const obj = q(`insert into storage.objects (bucket_id, name, metadata) values ('aif-assets', '${p}', '{"size": 1000}'::jsonb) returning id;`);
    q(`select public.aif_asset_finalize('${asset}', '${m}', '${obj}');`);
    q(`insert into public.aif_completion_evidence (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at, server_cost, server_currency)
       select '${m}', '${c.job}', '${c.step}', 1, request_key, 'fixture_trusted', 'succeeded', '${asset}', clock_timestamp(), ${cost}, 'XTS' from public.aif_job_steps where id = '${c.step}';`);
    call("job_cancel", `'${m}', '${c.job}'`);
  };
  const { id: m, acct } = newMember(); const c = startedStep(m); mkLate(m, c, "1.1");
  const r1 = await gatedRace({ aSql: reconSql(acct, "LT-1", sig(c.rk), { amount: "2.2" }), bSql: `select public.aif_w02_record_late_outcome('${m}', '${c.step}', 1);` });
  assert.equal(firstJson(r1.a.out).outcome, "applied"); assert.equal(firstJson(r1.b.out).event, "confirmed_reference");
  assert.match(entry(c.step), /^confirmed:2\.2000:/);
  const { id: m2, acct: acct2 } = newMember(); const d = startedStep(m2); mkLate(m2, d, "1.1");
  const r2 = await gatedRace({ aSql: `select public.aif_w02_record_late_outcome('${m2}', '${d.step}', 1);`, bSql: reconSql(acct2, "LT-2", sig(d.rk), { amount: "2.2" }) });
  assert.equal(firstJson(r2.a.out).cost_status, "estimated"); assert.equal(firstJson(r2.b.out).outcome, "applied");
  assert.match(entry(d.step), /^confirmed:2\.2000:/);
  assert.equal(q(`select prior_amount::numeric(12,4) from public.aif_invoice_lines where line_no = 'LT-2';`), "1.1000");
});

test("잠금 순서: 청구 대조가 예산 상한에서 막히면 회원·작업은 이미 잡았고 결합 advisory 1개 보유·원장 행은 아직 없음", SKIP, async () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  const p = await lockOrderProbe({ holdSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;`, bSql: reconSql(acct, "LK-1", sig(c.rk)),
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", c.job]],
    extra: `select (select count(*) from pg_locks l join pg_stat_activity b on b.pid = l.pid where b.datname = '${DB}' and b.application_name = 'u5b_b' and l.locktype = 'advisory' and l.granted)
      || ':' || (select count(*) from public.aif_invoice_lines where line_no = 'LK-1');` });
  assert.deepEqual(p.held, { member: true, job: true });
  assert.equal(p.extra, "1:0");
  assert.equal(firstJson(p.b.out).outcome, "applied");
});

// ── A2: 기존 원장 우선·잠금 뒤 재해석 ──
test("기존 원장 행은 지금 회원 정책·상한·예약 누락과 무관: 재전달 0쓰기·내용/결합 변경은 충돌 1건, 정책 행 없는 회원으로 수렴하는 변경 신호도 충돌로 기록", SKIP, () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  assert.equal(recon(acct, "EX-1", sig(c.rk), { amount: "2" }).outcome, "applied");
  const c3 = startedStep(m);
  q(`delete from public.aif_member_exec_state where user_id = '${m}'; delete from public.aif_budget_limits where user_id = '${m}';
     delete from public.aif_budget_entries where step_id = '${c.step}';`);
  const l0 = q(`select to_jsonb(l)::text from public.aif_invoice_lines l where line_no = 'EX-1';`);
  const before = ledger();
  const rp = recon(acct, "EX-1", sig(c.rk), { amount: "2" });
  assert.equal(rp.replay, true); assert.equal(rp.outcome, "applied"); assert.equal(ledger(), before);
  assert.equal(recon(acct, "EX-1", sig(c.rk), { amount: "4" }).conflict, "content_changed");
  // 정책 행이 없는 회원(m)의 다른 단계 하나로 수렴하는 변경 신호 — 신규 분기라면 MEMBER_STATE_MISSING이지만 기존 항목이므로 결합 충돌
  assert.equal(recon(acct, "EX-1", sig(c3.rk), { amount: "2" }).conflict, "binding_changed");
  assert.match(entry(c3.step), /^reserved:/);
  assert.equal(q(`select to_jsonb(l)::text from public.aif_invoice_lines l where line_no = 'EX-1';`), l0);
  assert.equal(q(`select count(*) from public.aif_cost_conflicts where line_no = 'EX-1';`), "2");
});

test("두 연결 — 대기 중 매핑 교체: 잠근 후보(원래 회원)는 쓰지 않고 결합 잠금 뒤 재해석 → 새 매핑 회원의 키가 아니므로 ambiguous(unresolved)·원래 회원 예약 그대로", SKIP, async () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  const { id: m2 } = newMember();
  const p = await lockOrderProbe({
    holdSql: `select pg_advisory_xact_lock(hashtext('aif_bind:synth:${acct}'));
      delete from public.aif_billing_accounts where provider = 'synth' and account = '${acct}';
      insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${acct}', '${m2}');`,
    bSql: reconSql(acct, "MC-1", sig(c.rk)),
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", c.job]],
    extra: `select string_agg(l.locktype || ':' || l.granted, ',' order by l.locktype) from pg_locks l join pg_stat_activity b on b.pid = l.pid
      where b.datname = '${DB}' and b.application_name = 'u5b_b' and l.locktype = 'advisory';` });
  assert.deepEqual(p.held, { member: true, job: true });
  assert.equal(p.extra, "advisory:false");
  const r = firstJson(p.b.out);
  assert.equal(r.outcome, "ambiguous"); assert.equal(r.reason, "unresolved"); assert.equal(r.step_id, undefined);
  assert.match(entry(c.step), /^reserved:/);
});

test("두 연결 — 대기 중 고정 키 변경: 단계 행에서 기다린 뒤 최신 키로 재해석 → 옛 키는 미해결, 귀속·비용 0", SKIP, async () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  const p = await lockOrderProbe({
    holdSql: `update public.aif_job_steps set request_key = 'rk-rotated-${c.step}' where id = '${c.step}';`,
    bSql: reconSql(acct, "KC-1", sig(c.rk)),
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", c.job]],
    extra: `select count(*) from pg_locks l join pg_stat_activity b on b.pid = l.pid where b.datname = '${DB}' and b.application_name = 'u5b_b' and l.locktype = 'advisory';` });
  assert.deepEqual(p.held, { member: true, job: true });
  assert.equal(p.extra, "0");
  const r = firstJson(p.b.out);
  assert.equal(r.outcome, "ambiguous"); assert.equal(r.reason, "unresolved");
  assert.match(entry(c.step), /^reserved:/);
});

test("두 연결 — 대기 중 매핑 생김: 잠그기 전엔 미해결(회원 잠금 없음) → 결합 잠금 뒤 한 시도로 수렴 → 역순 잠금 없이 BINDING_CHANGED_RETRY 0쓰기, 다시 부르면 applied", SKIP, async () => {
  const { id: m } = newMember({ account: "tmp-unused" }); const c = startedStep(m);
  const acct = `late-${c.step.slice(-6)}`;
  const before = ledger();
  const p = await lockOrderProbe({
    holdSql: `select pg_advisory_xact_lock(hashtext('aif_bind:synth:${acct}'));
      insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', '${acct}', '${m}');`,
    bSql: reconSql(acct, "NM-1", sig(c.rk)),
    probes: [["member", "aif_member_exec_state", m]] });
  assert.deepEqual(p.held, { member: false });
  assert.equal(firstJson(p.b.out).code, "BINDING_CHANGED_RETRY");
  assert.equal(ledger(), before); assert.match(entry(c.step), /^reserved:/);
  assert.equal(recon(acct, "NM-1", sig(c.rk)).outcome, "applied");
});

test("두 연결 — 기존 원장 행 잠금: 다른 연결이 그 행을 FOR UPDATE로 쥐면 재전달은 결합 advisory를 잡은 뒤 원장 행에서 기다리고, 풀린 뒤 0쓰기 재전달", SKIP, async () => {
  const { id: m, acct } = newMember(); const c = startedStep(m);
  assert.equal(recon(acct, "LR-1", sig(c.rk)).outcome, "applied");
  const before = ledger();
  const p = await lockOrderProbe({
    holdSql: `select 1 from public.aif_invoice_lines where provider = 'synth' and account = '${acct}' and line_no = 'LR-1' for update;`,
    bSql: reconSql(acct, "LR-1", sig(c.rk)),
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", c.job]],
    extra: `select (select count(*) from pg_locks l join pg_stat_activity b on b.pid = l.pid where b.datname = '${DB}' and b.application_name = 'u5b_b' and l.locktype = 'advisory' and l.granted)
      || ':' || (select count(*) from pg_locks l join pg_stat_activity b on b.pid = l.pid where b.datname = '${DB}' and b.application_name = 'u5b_b' and not l.granted and l.locktype in ('transactionid', 'tuple'));` });
  assert.deepEqual(p.held, { member: true, job: true });
  assert.equal(p.extra, "1:1");
  assert.equal(firstJson(p.b.out).replay, true);
  assert.equal(ledger(), before);
});

// ── 원복 ──
test("U5b 원복: 잔존 거절 / 트랜잭션 밖 거절 / 실행 중 대조 → 즉시 55P03 / 객체 드리프트 거절 / 잔존 행을 지우면 U5b만 걷어 냄·U1~U5a 그대로", SKIP, async () => {
  const applied = shape();
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /durable U5b state exists/);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const { id: m, acct } = newMember(); const c = startedStep(m);
  const inflight = session(`set application_name = 'u5b_inflight';\nset role service_role;\nbegin;\n${reconSql(acct, "IF-1", sig(c.rk))}\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5b_inflight' and state = 'active' and wait_event = 'PgSleep';`, (v) => v === "1", "실행 중 대조");
  const t0 = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 1500);
  assert.equal((await inflight).ok, true);
  q(`delete from public.aif_cost_conflicts; alter table public.aif_invoice_lines disable trigger aif_invoice_lines_immutable; delete from public.aif_invoice_lines;
     alter table public.aif_invoice_lines enable trigger aif_invoice_lines_immutable; delete from public.aif_billing_accounts;`);
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_reconcile_invoice_line(text, text, text, jsonb, text, numeric, text) to authenticated;`, /applied state drift/],
    [`create index qa_il on public.aif_invoice_lines (created_at);`, /applied state drift/],
    [`alter table public.aif_invoice_lines disable trigger aif_invoice_lines_immutable;`, /applied state drift/],
    [`alter table public.aif_cost_conflicts alter column reason set default 'x';`, /applied state drift/],
    [`grant select (provider) on public.aif_billing_accounts to authenticated;`, /applied state drift/],
    [`delete from public.aif_w02_u5b_objects where object_kind = 'table' and object_name = 'aif_cost_conflicts';`, /object record invalid/],
  ]) {
    const x = await runQuiet(`begin;\n${sql}\n${ROLLBACK}\ncommit;`);
    assert.equal(x.ok, false, sql); assert.match(errOf(x), re);
  }
  assert.equal(shape(), applied);
  const restSql = `select (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_budget_entries)
    || '|' || (select string_agg(id::text || ':' || cost_status || ':' || amount::text || ':' || budget_day, ',' order by id) from public.aif_budget_entries)
    || '|' || (select string_agg(object_kind || ':' || object_name || ':' || fingerprint, ',' order by object_kind, object_name) from public.aif_w02_u5_objects);`;
  const rest = q(restSql);
  const done = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(done.ok, true, done.err);
  assert.equal(shape(), PRE);
  assert.equal(q(restSql), rest);
});
