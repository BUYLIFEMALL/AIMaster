// W02-U5a 후보(늦게 도착한 결과 기록)의 격리 시험 (2026-11-21, CC-SNS-01, Master msg_3221a1980693, 계약 W00_BASELINE §26-4·26-5).
// 실행: node --test tests/sql/w02_u5.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02u5_20261121만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + auth.users·aif_projects 대역 + W01 실제 마이그레이션 4개 + U1 + U2 + U3 + U4(파일 그대로) + U5a. 운영·공유 DB 0, 공급자 호출 0.
// ★ 신뢰 근거: 시험(postgres)만 aif_completion_evidence에 fixture_trusted 행을 넣는다. server_cost·server_currency도 시험이 넣는 합성 값이다(실제 비용·통화 정책 아님).
// ★ 두 연결: qa_gate로 A·B 둘 다 커밋 직전 대기. 잠금 순서는 한 행을 쥔 채 NOWAIT 탐침으로 확인한다. 진행 중 연결은 application_name으로만 식별한다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02u5_20261121";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const CANDIDATE = rd("candidates", "aif_w02_u5_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_u5_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("U5 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
function newMember() {
  const id = uid();
  q(`insert into auth.users (id, email) values ('${id}', 'u${seq}@example.test');
     insert into public.profiles (id) values ('${id}');
     insert into public.qa_quota (user_id, quota_bytes, retention_days, unlimited_retention) values ('${id}', null, 30, false);
     insert into public.aif_member_exec_state (user_id, consent_version) values ('${id}', 1);
     insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${id}', 'XTS', 1000, 'Etc/UTC');`);
  return id;
}
const call = (name, args) => JSON.parse(lastLine(q(`set role service_role;\nselect public.aif_w02_${name}(${args});`)));
const GRAPH = `[{"step_key": "img", "estimated_cost": 2}, {"step_key": "vid", "estimated_cost": 3, "after": "img"}, {"step_key": "cap", "estimated_cost": 0.5, "after": "img"}]`;
let keyN = 0;
function authorizedStep(m) {
  const p = q(`insert into public.aif_projects (user_id) values ('${m}') returning id;`);
  const pf = call("preflight", `'${m}', '${p}', '{}'::jsonb, '${GRAPH}'::jsonb, 'XTS', 600`);
  const job = call("start", `'${m}', '${p}', '${pf.preflight_id}', 'u5-key-${++keyN}-0000'`).job_id;
  const step = q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`);
  const tok = call("claim", `'${m}', '${step}', 'server', 300`).fencing_token;
  assert.equal(call("authorize_submit", `'${m}', '${step}', 1, ${tok}`).authorized, true);
  return { job, step, tok };
}
function readyAsset(m, kind = "generated") {
  const [id, path] = q(`select asset_id || '|' || path from public.aif_asset_reserve('${m}', '${kind}', 'image/png', 'png', 1000, '${"a".repeat(64)}');`).split("|");
  const obj = q(`insert into storage.objects (bucket_id, name, metadata) values ('aif-assets', '${path}', '{"size": 1000}'::jsonb) returning id;`);
  assert.equal(q(`select public.aif_asset_finalize('${id}', '${m}', '${obj}');`), "ready");
  return { id, obj };
}
const mint = (ctx, m, asset, { cost = null, cur = null, requestKey = null } = {}) => q(`insert into public.aif_completion_evidence
  (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at, server_cost, server_currency)
  select '${m}', '${ctx.job}', '${ctx.step}', 1, ${requestKey ? `'${requestKey}'` : "request_key"}, 'fixture_trusted', 'succeeded', '${asset}', clock_timestamp(),
    ${cost === null ? "null" : cost}, ${cur === null ? "null" : `'${cur}'`} from public.aif_job_steps where id = '${ctx.step}' returning id;`);
const late = (m, ctx, attempt = 1) => call("record_late_outcome", `'${m}', '${ctx.step}', ${attempt}`);
const complete = (m, ctx) => call("complete_step", `'${m}', '${ctx.step}', 1, ${ctx.tok}`);
const stepRow = (s) => q(`select status || '|' || coalesce(late_outcome, '-') || '|' || (late_asset_id is not null) || '|' || coalesce(hold_reason, '-') from public.aif_job_steps where id = '${s}';`);
const entry = (s) => q(`select cost_status || ':' || amount::numeric(12,4) || ':' || budget_day from public.aif_budget_entries where step_id = '${s}';`);
const followups = (job) => q(`select (select count(*) from public.aif_followups where job_id = '${job}') || '/' || (select count(*) from public.aif_outbox o join public.aif_followups f on f.id = o.followup_id where f.job_id = '${job}');`);
const ledger = () => q(`select (select count(*) from public.aif_job_steps where late_recorded_at is not null) || '/' || (select count(*) from public.aif_job_steps where status = 'completed')
  || '|' || (select count(*) from public.aif_completion_evidence where consumed_at is not null) || '|' || (select count(*) from public.aif_followups) || '/' || (select count(*) from public.aif_outbox)
  || '|' || (select count(*) from public.aif_budget_entries where cost_status = 'estimated') || '|' || (select count(*) from public.aif_late_outcome_events);`);
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)) || ':' || coalesce(proacl::text, '-'), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%'), '-')
  || '|' || coalesce((select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = 'public.aif_job_steps'::regclass and attnum > 0 and not attisdropped), '-')
  || '|' || coalesce((select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = 'public.aif_completion_evidence'::regclass and attnum > 0 and not attisdropped), '-');`);

let gateSeq = 0;
const waitGate = (g, tag) => `/* ${tag} */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${g}') loop perform pg_sleep(0.02); end loop; end $g$;`;
async function gatedRace({ aSql, bSql, roleA = "service_role", roleB = "service_role" }) {
  const n = ++gateSeq, ga = `a${n}`, gb = `b${n}`;
  const asRole = (r) => (r === "postgres" ? "" : `set role ${r};\n`);
  const a = session(`set application_name = 'u5_a';\n${asRole(roleA)}begin;\n${aSql}\n${waitGate(ga, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const baseline = ledger();
  const b = session(`set application_name = 'u5_b';\n${asRole(roleB)}begin;\n${bSql}\n${waitGate(gb, "qa_wait_b")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 'u5_b' and a.application_name = 'u5_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const waitTypes = q(`select coalesce(string_agg(distinct l.locktype, ','), '-') from pg_locks l join pg_stat_activity b on b.pid = l.pid where b.datname = '${DB}' and b.application_name = 'u5_b' and not l.granted;`);
  const whileBlocked = ledger();
  q(`insert into public.qa_gate (name) values ('${ga}');`);
  const ra = await a;
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5_b' and query like '%qa_wait_b%';`, (v) => v === "1", "B 관문 도착");
  const afterA = ledger();
  q(`insert into public.qa_gate (name) values ('${gb}');`);
  const rb = await b;
  assert.equal(ra.ok, true, ra.err); assert.equal(rb.ok, true, rb.err);
  return { a: ra, b: rb, baseline, whileBlocked, afterA, final: ledger(), waitTypes };
}
async function lockOrderProbe({ holdSql, bSql, probes, extra = null }) {
  const n = ++gateSeq, gx = `x${n}`;
  const x = session(`set application_name = 'u5_x';\nbegin;\n${holdSql}\n${waitGate(gx, "qa_wait_x")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5_x' and query like '%qa_wait_x%';`, (v) => v === "1", "X 관문 도착");
  const b = session(`set application_name = 'u5_b';\nset role service_role;\n${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity x where b.datname = '${DB}' and x.datname = '${DB}'
      and b.application_name = 'u5_b' and x.application_name = 'u5_x' and b.wait_event_type = 'Lock' and x.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 X에 막힘");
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

let createdOid = null, PRE_U5 = null;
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
  PRE_U5 = shape();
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
test("적용 전: U5 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, async () => {
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U5_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE_U5);
});

test("정확한 이전 객체 가드: U3 완료 함수 정의·권한, U4 덮어쓴 함수·새 함수·제약, U4 보관 표 집합·필수 칸·review 함수 혼재 중 하나라도 다르면 무변경 중단", SKIP, () => {
  const cases = [
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_complete_step'::regproc), 'EVIDENCE_MISSING', 'EVIDENCE_MISSING2'); end $d$;`, /AIF_W02_U5_PREREQ_DRIFT: aif_w02_complete_step/],
    [`grant execute on function public.aif_w02_complete_step(uuid, uuid, integer, bigint) to authenticated;`, /AIF_W02_U5_PREREQ_DRIFT: aif_w02_complete_step/],
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_claim'::regproc), 'REVIEW_PENDING', 'REVIEW_PENDING2'); end $d$;`, /AIF_W02_U5_PREREQ_DRIFT: aif_w02_claim/],
    [`grant execute on function public.aif_w02_review_pass(uuid, uuid) to anon;`, /AIF_W02_U5_PREREQ_DRIFT: aif_w02_review_pass/],
    [`alter table public.aif_followups drop constraint aif_followups_reason_check; alter table public.aif_followups add constraint aif_followups_reason_check check (true);`, /AIF_W02_U5_PREREQ_DRIFT: aif_followups_reason_check/],
    [`alter table public.aif_job_steps add column late_outcome text;`, /U5 objects already exist/],
    // A2: U4 보관 표 자체의 집합·필수 칸·혼재
    [`delete from public.aif_w02_u4_overlay_backup where object_name = 'aif_w02_review_reject';`, /U4 backup set/],
    [`update public.aif_w02_u4_overlay_backup set object_name = 'aif_w02_review_other' where object_name = 'aif_w02_review_reject';`, /U4 backup set/],
    [`update public.aif_w02_u4_overlay_backup set definition = null where object_name = 'aif_w02_claim';`, /U4 backup row/],
    [`update public.aif_w02_u4_overlay_backup set acl = '{postgres=X/postgres}' where object_name = 'aif_w02_job_cancel';`, /U4 backup row/],
    [`update public.aif_w02_u4_overlay_backup set owner_name = 'postgres' where object_name = 'aif_w02_review_enter';`, /U4 backup row/],
    [`update public.aif_w02_u4_overlay_backup set applied_md5 = null where object_kind = 'constraint';`, /U4 backup row/],
    // A3: 이전 지문 칸 단독 NULL(NULL 안전 판정)
    [`update public.aif_w02_u4_overlay_backup set definition_md5 = null where object_name = 'aif_w02_claim';`, /U4 backup row/],
    [`update public.aif_w02_u4_overlay_backup set definition_md5 = null where object_kind = 'constraint';`, /U4 backup row/],
    [`create function public.aif_w02_review_extra() returns int language sql as 'select 1';`, /U4 review functions mixed/],
  ];
  for (const [sql, re] of cases) {
    const r = run(`begin;\n${sql}\n${CANDIDATE}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re);
  }
  assert.equal(shape(), PRE_U5);
});

test("적용: 한 트랜잭션으로 성공 — 새 함수 service_role만, U5 객체 지문 기록 13개(함수 1·제약 5·표 2·칸 5), 새 표 RLS 켬·API 권한 0, 서버 비용 칸은 정확한 정밀도·통화 모양·쌍만 허용", SKIP, () => {
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select has_function_privilege('anon', 'public.aif_w02_record_late_outcome(uuid,uuid,integer)', 'execute') || ':' || has_function_privilege('authenticated', 'public.aif_w02_record_late_outcome(uuid,uuid,integer)', 'execute') || ':' || has_function_privilege('service_role', 'public.aif_w02_record_late_outcome(uuid,uuid,integer)', 'execute');`), "false:false:true");
  assert.equal(q(`select string_agg(object_kind || '=' || n, ',' order by object_kind) from (select object_kind, count(*) n from public.aif_w02_u5_objects group by object_kind) x;`), "column=5,constraint=5,function=1,table=2");
  assert.equal(q(`select fingerprint like md5(pg_get_functiondef('public.aif_w02_record_late_outcome'::regproc)) || '|postgres|%' from public.aif_w02_u5_objects where object_kind = 'function';`), "t");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r, unnest(array['public.aif_late_outcome_events','public.aif_w02_u5_objects']) t where has_table_privilege(r, t, 'select') or has_table_privilege(r, t, 'insert');`), "0");
  assert.equal(q(`select string_agg(relname || ':' || relrowsecurity, ',' order by relname) from pg_class where relname in ('aif_late_outcome_events','aif_w02_u5_objects');`), "aif_late_outcome_events:true,aif_w02_u5_objects:true");
  const m = newMember(), c = authorizedStep(m), a = readyAsset(m);
  for (const [cost, cur] of [["1.23456", "'XTS'"], ["-1", "'XTS'"], ["1000001", "'XTS'"], ["1", "'xts'"], ["1", "null"], ["null", "'XTS'"]]) {
    const r = run(`insert into public.aif_completion_evidence (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at, server_cost, server_currency)
      select '${m}', '${c.job}', '${c.step}', 1, request_key, 'fixture_trusted', 'succeeded', '${a.id}', clock_timestamp(), ${cost}, ${cur} from public.aif_job_steps where id = '${c.step}';`);
    assert.equal(r.ok, false, `${cost}/${cur}`);
  }
  assert.equal(q(`select count(*) from public.aif_completion_evidence where step_id = '${c.step}';`), "0");
});

// ── 경계: 정상 완료 vs 늦은 기록 ──
test("상호 배제: 정상 조건이면 늦은 기록 NORMAL_PATH_REQUIRED(무변경) → 완료 → 늦은 기록 ALREADY_COMPLETED / 취소 뒤 늦은 기록 → U3 완료는 근거 소비로 무변경", SKIP, () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "1.5", cur: "XTS" });
  const before = ledger();
  assert.equal(late(m, c).code, "NORMAL_PATH_REQUIRED");
  assert.equal(ledger(), before);
  assert.equal(complete(m, c).ok, true);
  assert.equal(late(m, c).code, "ALREADY_COMPLETED");
  assert.match(entry(c.step), /^reserved:2\.0000:/);
  const m2 = newMember(), d = authorizedStep(m2); mint(d, m2, readyAsset(m2).id, { cost: "1.5", cur: "XTS" });
  call("job_cancel", `'${m2}', '${d.job}'`);
  const r = late(m2, d);
  assert.equal(r.ok, true); assert.equal(r.cost_status, "estimated");
  assert.equal(complete(m2, d).code, "EVIDENCE_MISMATCH");
  assert.equal(stepRow(d.step), "running|succeeded|true|-");
  assert.equal(followups(d.job), "0/0");
});

test("늦은 기록(T6 취소·M20h-2 반려·M27 hold·T3 이전 시도): 단계 상태·후속·outbox·게시 변화 0, 회수 자리 1번, 비용 reserved→estimated(서버 금액)·budget_day 그대로", SKIP, () => {
  const cases = [];
  { const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "1.2345", cur: "XTS" }); call("job_cancel", `'${m}', '${c.job}'`); cases.push(["취소", m, c, "running|succeeded|true|-"]); }
  { const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "1.2345", cur: "XTS" });
    call("review_enter", `'${m}', '${c.job}'`); call("review_reject", `'${m}', '${c.job}'`);
    assert.equal(complete(m, c).code, "LATE_RESULT_DEFERRED"); cases.push(["반려", m, c, "running|succeeded|true|-"]); }
  { const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "1.2345", cur: "XTS" }); call("member_pause", `'${m}'`);
    assert.equal(complete(m, c).code, "LATE_RESULT_DEFERRED"); cases.push(["hold", m, c, "running|succeeded|true|global_pause"]); }
  { const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "1.2345", cur: "XTS" });
    q(`insert into public.aif_job_steps (job_id, user_id, step_key, attempt, request_key, estimated_cost) values ('${c.job}', '${m}', 'img', 2, 'rq-a2-${c.job}', 2);`);
    assert.equal(complete(m, c).code, "LATE_RESULT_DEFERRED"); cases.push(["이전 시도", m, c, "running|succeeded|true|-"]); }
  for (const [label, m, c, row] of cases) {
    q(`update public.aif_budget_entries set budget_day = '2000-01-01' where step_id = '${c.step}';`);
    const r = late(m, c);
    assert.equal(r.ok, true, label); assert.equal(r.cost_status, "estimated", label);
    assert.equal(stepRow(c.step), row, label);
    assert.equal(entry(c.step), "estimated:1.2345:2000-01-01", label);
    assert.equal(followups(c.job), "0/0", label);
    assert.equal(late(m, c).replay, true, label);
    assert.equal(entry(c.step), "estimated:1.2345:2000-01-01", label);
  }
  assert.equal(q(`select status || ':' || coalesce(late_outcome, '-') from public.aif_job_steps where step_key = 'img' and attempt = 2;`), "queued:-");
});

test("비용 전이: 서버 금액 없음 → 지금 금액으로 estimated / confirmed → 그대로·참고 기록 / released → 그대로·충돌 기록 / 통화 다름 → COST_CURRENCY_MISMATCH(무변경)", SKIP, () => {
  const mk = (o) => { const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, o); call("job_cancel", `'${m}', '${c.job}'`); return [m, c]; };
  { const [m, c] = mk({}); assert.equal(late(m, c).cost_status, "estimated"); assert.match(entry(c.step), /^estimated:2\.0000:/); }
  { const [m, c] = mk({ cost: "9", cur: "XTS" });
    q(`update public.aif_budget_entries set cost_status = 'confirmed', amount = 2.5 where step_id = '${c.step}';`);
    const r = late(m, c); assert.equal(r.cost_status, "confirmed"); assert.equal(r.event, "confirmed_reference");
    assert.match(entry(c.step), /^confirmed:2\.5000:/);
    assert.equal(q(`select kind || ':' || server_cost || ':' || server_currency from public.aif_late_outcome_events where step_id = '${c.step}';`), "confirmed_reference:9:XTS"); }
  { const [m, c] = mk({ cost: "9", cur: "XTS" });
    q(`update public.aif_budget_entries set cost_status = 'released', release_reason = 'local_no_send', released_at = now() where step_id = '${c.step}';`);
    const r = late(m, c); assert.equal(r.cost_status, "released"); assert.equal(r.event, "released_conflict");
    assert.match(entry(c.step), /^released:2\.0000:/); assert.equal(stepRow(c.step), "running|succeeded|true|-"); }
  { const [m, c] = mk({ cost: "1", cur: "XXX" }); const before = ledger();
    assert.equal(late(m, c).code, "COST_CURRENCY_MISMATCH"); assert.equal(ledger(), before); assert.match(entry(c.step), /^reserved:2\.0000:/); }
});

test("회수 자산·근거 검사(무변경): W01 만료 자산·남의 자산·ref 자산 ASSET_NOT_READY, 근거 없음·위조 request_key·이전 시각, 남의 호출·시도 불일치·NULL", SKIP, () => {
  const before0 = () => ledger();
  const mk = (asset, o = {}) => { const m = newMember(), c = authorizedStep(m); const a = asset(m); if (a) mint(c, m, a, o); call("job_cancel", `'${m}', '${c.job}'`); return [m, c]; };
  { const m = newMember(), c = authorizedStep(m), a = readyAsset(m); mint(c, m, a.id); call("job_cancel", `'${m}', '${c.job}'`);
    q(`update storage.objects set created_at = now() - interval '40 days' where id = '${a.obj}';`); assert.equal(q(`select public.aif_asset_expire('${a.id}', '${m}');`), "expired");
    const b = before0(); assert.equal(late(m, c).code, "ASSET_NOT_READY"); assert.equal(ledger(), b); }
  { const other = newMember(); const [m, c] = mk(() => readyAsset(other).id); const b = before0(); assert.equal(late(m, c).code, "ASSET_NOT_READY"); assert.equal(ledger(), b); }
  { const [m, c] = mk((x) => readyAsset(x, "ref_face").id); const b = before0(); assert.equal(late(m, c).code, "ASSET_NOT_READY"); assert.equal(ledger(), b); }
  { const [m, c] = mk(() => null); assert.equal(late(m, c).code, "EVIDENCE_MISSING"); }
  { const [m, c] = mk((x) => readyAsset(x).id, { requestKey: "rq:forged" }); assert.equal(late(m, c).code, "EVIDENCE_MISMATCH"); }
  { const [m, c] = mk((x) => readyAsset(x).id);
    const other = newMember();
    assert.equal(call("record_late_outcome", `'${other}', '${c.step}', 1`).code, "NOT_FOUND");
    assert.equal(late(m, c, 2).code, "ATTEMPT_MISMATCH");
    assert.equal(call("record_late_outcome", `null, '${c.step}', 1`).code, "INVALID_INPUT");
    assert.equal(stepRow(c.step), "running|-|false|-"); }
});

test("원자성(실패 주입 4곳): 예약 행 갱신·충돌 기록 삽입·회수 자리 갱신·근거 소비 중 어디서 실패해도 단계·근거·비용·기록 전부 그대로, 실패 제거 뒤 정상", SKIP, () => {
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;`);
  const points = [
    ["예약 행 갱신", `before update on public.aif_budget_entries`, "aif_budget_entries", "reserved"],
    ["충돌 기록 삽입", `before insert on public.aif_late_outcome_events`, "aif_late_outcome_events", "released"],
    ["회수 자리 갱신", `before update of late_outcome on public.aif_job_steps`, "aif_job_steps", "reserved"],
    ["근거 소비", `before update of consumed_at on public.aif_completion_evidence`, "aif_completion_evidence", "reserved"],
  ];
  for (const [label, on, table, costState] of points) {
    const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "3", cur: "XTS" }); call("job_cancel", `'${m}', '${c.job}'`);
    if (costState === "released") q(`update public.aif_budget_entries set cost_status = 'released', release_reason = 'local_no_send', released_at = now() where step_id = '${c.step}';`);
    q(`create trigger qa_boom_t ${on} for each row execute function public.qa_boom();`);
    const before = ledger(), e0 = entry(c.step), s0 = stepRow(c.step);
    const ev0 = q(`select coalesce(consumed_at::text, '-') from public.aif_completion_evidence where step_id = '${c.step}';`);
    const r = run(`set role service_role;\nselect public.aif_w02_record_late_outcome('${m}', '${c.step}', 1);`);
    assert.equal(r.ok, false, label); assert.match(errOf(r), /QA_BOOM/, label);
    assert.equal(ledger(), before, label); assert.equal(entry(c.step), e0, label); assert.equal(stepRow(c.step), s0, label);
    assert.equal(q(`select coalesce(consumed_at::text, '-') from public.aif_completion_evidence where step_id = '${c.step}';`), ev0, label);
    q(`drop trigger qa_boom_t on public.${table};`);
    assert.equal(late(m, c).ok, true, label);
  }
  q(`drop function public.qa_boom();`);
});

test("최신 uncertain(A2): 송신 허가 뒤 임대 만료로 uncertain인 최신 시도는 U3 완료 대상이 아님(STATE_NOT_COMPLETABLE) → 결합 근거가 있으면 늦은 기록만, 단계 uncertain·후속·outbox 그대로 / 근거 없으면 쓰기 0", SKIP, () => {
  const mk = () => { const m = newMember(), c = authorizedStep(m);
    q(`update public.aif_job_steps set lease_until = now() - interval '1 second' where id = '${c.step}';`);
    assert.equal(call("expire_lease", `'${m}', '${c.step}'`).status, "uncertain"); return [m, c]; };
  const [m, c] = mk(); mint(c, m, readyAsset(m).id, { cost: "1.5", cur: "XTS" });
  assert.equal(complete(m, c).code, "STATE_NOT_COMPLETABLE");
  const r = late(m, c);
  assert.equal(r.ok, true); assert.equal(r.cost_status, "estimated");
  assert.equal(stepRow(c.step), "uncertain|succeeded|true|-"); assert.equal(followups(c.job), "0/0");
  assert.match(entry(c.step), /^estimated:1\.5000:/);
  const [m2, d] = mk();
  const before = ledger();
  assert.equal(late(m2, d).code, "EVIDENCE_MISSING");
  assert.equal(ledger(), before); assert.equal(stepRow(d.step), "uncertain|-|false|-");
  // 정상 조건의 running은 그대로 정상 완료 몫
  const m3 = newMember(), e = authorizedStep(m3); mint(e, m3, readyAsset(m3).id);
  assert.equal(late(m3, e).code, "NORMAL_PATH_REQUIRED");
});

test("예산 상한 행 없음(A2): 고정 코드 BUDGET_LIMIT_MISSING·쓰기 0(회수 자리·근거 소비·비용·기록 모두), 상한 행을 만들지 않음", SKIP, () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "2", cur: "XTS" }); call("job_cancel", `'${m}', '${c.job}'`);
  q(`delete from public.aif_budget_limits where user_id = '${m}';`);
  const before = ledger(), e0 = entry(c.step);
  assert.equal(late(m, c).code, "BUDGET_LIMIT_MISSING");
  assert.equal(ledger(), before); assert.equal(entry(c.step), e0); assert.equal(stepRow(c.step), "running|-|false|-");
  assert.equal(q(`select (select count(*) from public.aif_budget_limits where user_id = '${m}') || ':' || (select count(*) from public.aif_completion_evidence where step_id = '${c.step}' and consumed_at is null);`), "0:1");
});

// ── 두 연결 ──
test("두 연결 완료↔늦은 기록: 완료 먼저 → 늦은 기록은 작업 행에서 막힌 뒤 ALREADY_COMPLETED / 취소+늦은 기록 먼저 → 완료는 막힌 뒤 무변경", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "1", cur: "XTS" });
  const r1 = await gatedRace({ aSql: `select public.aif_w02_complete_step('${m}', '${c.step}', 1, ${c.tok});`, bSql: `select public.aif_w02_record_late_outcome('${m}', '${c.step}', 1);` });
  assert.equal(firstJson(r1.b.out).code, "ALREADY_COMPLETED"); assert.equal(r1.final, r1.afterA);
  const m2 = newMember(), d = authorizedStep(m2); mint(d, m2, readyAsset(m2).id, { cost: "1", cur: "XTS" });
  const r2 = await gatedRace({ aSql: `select public.aif_w02_job_cancel('${m2}', '${d.job}');\nselect public.aif_w02_record_late_outcome('${m2}', '${d.step}', 1);`,
    bSql: `select public.aif_w02_complete_step('${m2}', '${d.step}', 1, ${d.tok});` });
  assert.equal(firstJson(r2.b.out).code, "EVIDENCE_MISMATCH"); assert.equal(r2.final, r2.afterA);
  assert.equal(stepRow(d.step), "running|succeeded|true|-"); assert.equal(followups(d.job), "0/0");
});

test("두 연결 W01 경계: 만료 먼저 → 늦은 기록은 advisory에서 막힌 뒤 ASSET_NOT_READY(무변경) / 늦은 기록 먼저 → 만료는 advisory에서 막혔다가 W01 규칙대로 진행", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m), a = readyAsset(m); mint(c, m, a.id); call("job_cancel", `'${m}', '${c.job}'`);
  q(`update storage.objects set created_at = now() - interval '40 days' where id = '${a.obj}';`);
  const r1 = await gatedRace({ aSql: `select public.aif_asset_expire('${a.id}', '${m}');`, bSql: `select public.aif_w02_record_late_outcome('${m}', '${c.step}', 1);` });
  assert.equal(r1.waitTypes, "advisory"); assert.equal(firstJson(r1.b.out).code, "ASSET_NOT_READY"); assert.equal(r1.final, r1.afterA);
  const m2 = newMember(), d = authorizedStep(m2), a2 = readyAsset(m2); mint(d, m2, a2.id); call("job_cancel", `'${m2}', '${d.job}'`);
  q(`update storage.objects set created_at = now() - interval '40 days' where id = '${a2.obj}';`);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_record_late_outcome('${m2}', '${d.step}', 1);`, bSql: `select public.aif_asset_expire('${a2.id}', '${m2}');` });
  assert.equal(r2.waitTypes, "advisory"); assert.equal(firstJson(r2.a.out).ok, true); assert.deepEqual(lines(r2.b.out), ["expired"]);
  assert.equal(q(`select state from public.aif_assets where id = '${a2.id}';`), "expired");
  assert.equal(stepRow(d.step), "running|succeeded|true|-");
});

test("두 연결 반려↔완료 → 늦은 기록(M20h-2): 반려 먼저면 완료는 LATE_RESULT_DEFERRED, 이어서 늦은 기록이 회수·비용만 반영", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id, { cost: "2.5", cur: "XTS" });
  call("review_enter", `'${m}', '${c.job}'`);
  const r = await gatedRace({ aSql: `select public.aif_w02_review_reject('${m}', '${c.job}');`, bSql: `select public.aif_w02_complete_step('${m}', '${c.step}', 1, ${c.tok});` });
  assert.equal(firstJson(r.b.out).code, "LATE_RESULT_DEFERRED");
  assert.equal(late(m, c).ok, true);
  assert.equal(stepRow(c.step), "running|succeeded|true|-"); assert.match(entry(c.step), /^estimated:2\.5000:/); assert.equal(followups(c.job), "0/0");
});

test("잠금 순서: 늦은 기록이 예산 상한에서 막히면 작업·단계·근거는 이미 잡았고 W01 advisory 2개 보유", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m), a = readyAsset(m);
  const ev = mint(c, m, a.id, { cost: "1", cur: "XTS" }); call("job_cancel", `'${m}', '${c.job}'`);
  const p = await lockOrderProbe({ holdSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;`, bSql: `select public.aif_w02_record_late_outcome('${m}', '${c.step}', 1);`,
    probes: [["job", "aif_jobs", c.job], ["step", "aif_job_steps", c.step], ["evidence", "aif_completion_evidence", ev]],
    extra: `select count(*) from pg_locks l join pg_stat_activity b on b.pid = l.pid where b.datname = '${DB}' and b.application_name = 'u5_b' and l.locktype = 'advisory' and l.granted;` });
  assert.deepEqual(p.held, { job: true, step: true, evidence: true });
  assert.equal(p.extra, "2");
  assert.equal(firstJson(p.b.out).ok, true);
});

// ── 원복 ──
test("U5 원복: 잔존 상태 거절 / 트랜잭션 밖 거절 / 실행 중 기록 → 즉시 55P03 / 객체 드리프트 거절 / 잔존 상태 작업을 지우면 U5만 걷어 내고 U1~U4·W01 그대로", SKIP, async () => {
  const applied = shape();
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /durable U5 state exists/);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m).id); call("job_cancel", `'${m}', '${c.job}'`);
  const inflight = session(`set application_name = 'u5_inflight';\nset role service_role;\nbegin;\nselect public.aif_w02_record_late_outcome('${m}', '${c.step}', 1);\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u5_inflight' and state = 'active' and wait_event = 'PgSleep';`, (v) => v === "1", "실행 중 기록");
  const t0 = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 1500);
  assert.equal((await inflight).ok, true);
  q(`delete from public.aif_jobs where id in (select job_id from public.aif_job_steps where late_recorded_at is not null)
       or id in (select job_id from public.aif_completion_evidence where server_cost is not null)
       or id in (select s.job_id from public.aif_late_outcome_events e join public.aif_job_steps s on s.id = e.step_id);`);
  for (const [sql, re] of [
    [`grant execute on function public.aif_w02_record_late_outcome(uuid, uuid, integer) to authenticated;`, /applied state drift/],
    [`create function public.aif_w02_record_late_outcome(p int) returns int language sql as 'select 1';`, /applied state drift/],
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_record_late_outcome'::regproc), 'COST_ENTRY_MISSING', 'COST_ENTRY_MISSING2'); end $d$;`, /applied state drift/],
    [`alter table public.aif_job_steps drop constraint aif_job_steps_late_fields; alter table public.aif_job_steps add constraint aif_job_steps_late_fields check (true);`, /applied state drift/],
    [`alter table public.aif_completion_evidence drop constraint aif_completion_evidence_server_cost_value;`, /applied state drift/],
    [`alter table public.aif_late_outcome_events add column extra int;`, /applied state drift/],
    [`grant select on public.aif_late_outcome_events to authenticated;`, /applied state drift/],
    [`create policy qa_p on public.aif_late_outcome_events for select using (true);`, /applied state drift/],
    [`alter table public.aif_job_steps alter column late_outcome type varchar(20);`, /applied state drift/],
    [`delete from public.aif_w02_u5_objects where object_kind = 'column' and object_name like '%late_asset_id';`, /object record invalid/],
    [`update public.aif_w02_u5_objects set fingerprint = 'x' where object_kind = 'table' and object_name = 'aif_late_outcome_events';`, /applied state drift/],
    // A3: 원복으로 함께 사라지는 것 — 추가 칸의 기본값·칸 ACL·걸린 인덱스/제약/트리거, 새 표의 칸 기본값·칸 ACL·인덱스·규칙
    [`alter table public.aif_job_steps alter column late_asset_id set default gen_random_uuid();`, /applied state drift/],
    [`grant select (late_outcome) on public.aif_job_steps to authenticated;`, /applied state drift/],
    [`create index qa_idx_late on public.aif_job_steps (late_outcome);`, /applied state drift/],
    [`create index qa_idx_pred on public.aif_job_steps (id) where late_recorded_at is not null;`, /applied state drift/],
    [`alter table public.aif_job_steps add constraint qa_extra check (late_outcome is distinct from 'x');`, /applied state drift/],
    [`create function public.qa_tgf() returns trigger language plpgsql as $f$ begin return new; end $f$; create trigger qa_tg before update of server_cost on public.aif_completion_evidence for each row execute function public.qa_tgf();`, /applied state drift/],
    [`create index qa_ev_idx on public.aif_late_outcome_events (created_at);`, /applied state drift/],
    [`alter table public.aif_late_outcome_events alter column server_cost set default 0;`, /applied state drift/],
    [`grant select (kind) on public.aif_late_outcome_events to authenticated;`, /applied state drift/],
    [`create rule qa_r as on insert to public.aif_late_outcome_events do also nothing;`, /applied state drift/],
  ]) {
    const x = await runQuiet(`begin;\n${sql}\n${ROLLBACK}\ncommit;`);
    assert.equal(x.ok, false, sql); assert.match(errOf(x), re);
  }
  assert.equal(shape(), applied);
  // 대상 정의 보존(실제 커밋): 추가 칸에 인덱스를 걸어 둔 채 원복 → 첫 변경 전 거절, 인덱스·U5 칸 그대로 → 인덱스를 지운 뒤에만 진행
  q(`create index qa_idx_kept on public.aif_job_steps (late_recorded_at);`);
  const held = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(held.ok, false); assert.match(errOf(held), /applied state drift/);
  assert.equal(q(`select (to_regclass('public.qa_idx_kept') is not null) || ':' || (select count(*) from pg_attribute where attrelid = 'public.aif_job_steps'::regclass and attname = 'late_recorded_at' and not attisdropped);`), "true:1");
  q(`drop index public.qa_idx_kept;`);
  assert.equal(shape(), applied);
  const restSql = `select (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_completion_evidence) || '/' || (select count(*) from public.aif_budget_entries)
    || '|' || (select string_agg(id::text || ':' || status || ':' || fencing_token, ',' order by id) from public.aif_job_steps)
    || '|' || (select string_agg(id::text || ':' || state, ',' order by id) from public.aif_assets)
    || '|' || (select string_agg(object_name || ':' || coalesce(applied_md5, '-'), ',' order by object_name) from public.aif_w02_u4_overlay_backup);`;
  const rest = q(restSql);
  const done = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(done.ok, true, done.err);
  assert.equal(shape(), PRE_U5);
  assert.equal(q(restSql), rest);
});
