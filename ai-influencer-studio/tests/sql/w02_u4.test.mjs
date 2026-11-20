// W02-U4 후보(검수 관문 덮어쓰기 — 검수 대기·통과·최종 반려)의 격리 시험
// (2026-11-20, CC-SNS-01, Master msg_0fe81265cba1 선택 A, 계약 W00_BASELINE §26-3 A7~A9·26-6 3-4·3-5·E2/E2b).
// 실행: node --test tests/sql/w02_u4.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02u4_20261120만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + auth.users·aif_projects 대역 + W01 실제 마이그레이션 4개 + U1 + U2 + U3(파일 그대로) + U4. 운영·공유 DB 0, 공급자 호출 0.
// ★ 검수자: 시험 전용 합성 권한 — 작업 소유자(p_user)가 service_role로 진입·통과·반려를 부른다. 실제 검수자 권한은 정하지 않는다.
// ★ 신뢰 근거: U3와 같이 시험(postgres)만 aif_completion_evidence에 fixture_trusted 행을 넣는다.
// ★ 두 연결: qa_gate로 A·B 둘 다 커밋 직전 대기(U3 A2와 같은 방식). 잠금 순서는 한 행을 쥔 채 NOWAIT 탐침으로 확인한다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02u4_20261120";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const CANDIDATE = rd("candidates", "aif_w02_u4_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_u4_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("U4 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
const GRAPH = `[{"step_key": "img", "estimated_cost": 2}, {"step_key": "vid", "estimated_cost": 3, "after": "img"}, {"step_key": "cap", "estimated_cost": 0.5, "after": "img"}, {"step_key": "post", "estimated_cost": 1, "after": "vid"}]`;
let keyN = 0;
function startJob(m) {
  const p = q(`insert into public.aif_projects (user_id) values ('${m}') returning id;`);
  const pf = call("preflight", `'${m}', '${p}', '{}'::jsonb, '${GRAPH}'::jsonb, 'XTS', 600`);
  const job = call("start", `'${m}', '${p}', '${pf.preflight_id}', 'u4-key-${++keyN}-0000'`).job_id;
  return { job, step: q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`) };
}
function claimedStep(m) { const c = startJob(m); c.tok = call("claim", `'${m}', '${c.step}', 'server', 300`).fencing_token; return c; }
function authorizedStep(m) { const c = claimedStep(m); assert.equal(call("authorize_submit", `'${m}', '${c.step}', 1, ${c.tok}`).authorized, true); return c; }
function readyAsset(m) {
  const [id, path] = q(`select asset_id || '|' || path from public.aif_asset_reserve('${m}', 'generated', 'image/png', 'png', 1000, '${"a".repeat(64)}');`).split("|");
  const obj = q(`insert into storage.objects (bucket_id, name, metadata) values ('aif-assets', '${path}', '{"size": 1000}'::jsonb) returning id;`);
  assert.equal(q(`select public.aif_asset_finalize('${id}', '${m}', '${obj}');`), "ready");
  return id;
}
const mint = (ctx, m, asset) => q(`insert into public.aif_completion_evidence (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at)
  select '${m}', '${ctx.job}', '${ctx.step}', 1, request_key, 'fixture_trusted', 'succeeded', '${asset}', clock_timestamp() from public.aif_job_steps where id = '${ctx.step}' returning id;`);
const stepRow = (s) => q(`select status || '|' || fencing_token || '|' || array_to_string(pause_reasons, ',') || '|' || (submit_intent_at is not null) from public.aif_job_steps where id = '${s}';`);
const entry = (s) => q(`select coalesce(string_agg(cost_status || ':' || budget_day, ',' order by created_at), '-') from public.aif_budget_entries where step_id = '${s}';`);
const jobView = (job) => q(`select coalesce((select string_agg(step_key || ':' || status, ',' order by step_key) from public.aif_job_steps where job_id = '${job}'), '-')
  || '|' || coalesce((select string_agg(next_step_key || ':' || state || ':' || coalesce(reason, '-'), ',' order by next_step_key) from public.aif_followups where job_id = '${job}'), '-')
  || '|' || coalesce((select review_state from public.aif_jobs where id = '${job}'), '-');`);
const eventsOf = (job) => lines(q(`select o.event_key from public.aif_outbox o join public.aif_followups f on f.id = o.followup_id where f.job_id = '${job}' order by f.next_step_key;`));
const stepOf = (job, key) => q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = '${key}';`);
const ledger = () => q(`select (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_job_steps where status = 'completed')
  || '|' || (select count(*) from public.aif_followups) || '/' || (select count(*) from public.aif_followups where state = 'enqueued')
  || '|' || (select count(*) from public.aif_budget_entries) || '/' || (select count(*) from public.aif_budget_entries where cost_status = 'reserved');`);
const OVERLAID = "('aif_w02_claim','aif_w02_authorize_submit','aif_w02_judge_followup','aif_w02_job_cancel')";
const defs = () => q(`select (select string_agg(proname || ':' || md5(pg_get_functiondef(oid)) || ':' || pg_get_userbyid(proowner) || ':' || coalesce(proacl::text, '-'), ',' order by proname) from pg_proc
    where proname in ${OVERLAID})
  || '|' || (select md5(pg_get_constraintdef(oid)) from pg_constraint where conrelid = 'public.aif_followups'::regclass and conname = 'aif_followups_reason_check');`);
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = 'public.aif_jobs'::regclass and attnum > 0 and not attisdropped), '-');`);

let gateSeq = 0;
const waitGate = (g, tag) => `/* ${tag} */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${g}') loop perform pg_sleep(0.02); end loop; end $g$;`;
async function gatedRace({ aSql, bSql, roleA = "service_role", roleB = "service_role" }) {
  const n = ++gateSeq, ga = `a${n}`, gb = `b${n}`;
  const asRole = (r) => (r === "postgres" ? "" : `set role ${r};\n`);
  const a = session(`set application_name = 'u4_a';\n${asRole(roleA)}begin;\n${aSql}\n${waitGate(ga, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u4_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const baseline = ledger();
  const b = session(`set application_name = 'u4_b';\n${asRole(roleB)}begin;\n${bSql}\n${waitGate(gb, "qa_wait_b")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 'u4_b' and a.application_name = 'u4_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const whileBlocked = ledger();
  q(`insert into public.qa_gate (name) values ('${ga}');`);
  const ra = await a;
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u4_b' and query like '%qa_wait_b%';`, (v) => v === "1", "B 관문 도착");
  const afterA = ledger();
  q(`insert into public.qa_gate (name) values ('${gb}');`);
  const rb = await b;
  assert.equal(ra.ok, true, ra.err); assert.equal(rb.ok, true, rb.err);
  return { a: ra, b: rb, baseline, whileBlocked, afterA, final: ledger() };
}
async function lockOrderProbe({ holdSql, bSql, probes }) {
  const n = ++gateSeq, gx = `x${n}`;
  const x = session(`set application_name = 'u4_x';\nbegin;\n${holdSql}\n${waitGate(gx, "qa_wait_x")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u4_x' and query like '%qa_wait_x%';`, (v) => v === "1", "X 관문 도착");
  const b = session(`set application_name = 'u4_b';\nset role service_role;\n${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity x where b.datname = '${DB}' and x.datname = '${DB}'
      and b.application_name = 'u4_b' and x.application_name = 'u4_x' and b.wait_event_type = 'Lock' and x.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 X에 막힘");
  const held = {};
  for (const [label, table, id] of probes) {
    const col = ["aif_member_exec_state", "aif_budget_limits"].includes(table) ? "user_id" : "id";
    held[label] = !run(`begin;\nselect 1 from public.${table} where ${col} = '${id}' for update nowait;\nrollback;`).ok;
  }
  q(`insert into public.qa_gate (name) values ('${gx}');`);
  const rx = await x, rb = await b;
  assert.equal(rx.ok, true, rx.err); assert.equal(rb.ok, true, rb.err);
  return { held, b: rb };
}

let createdOid = null, PRE_U4_SHAPE = null, PRE_U4_DEFS = null;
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
  PRE_U4_SHAPE = shape(); PRE_U4_DEFS = defs();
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

/** 연결 하나로 원복을 부를 때: NOWAIT가 시험 밖 잠금(자동 정리 autovacuum 등)과 겹쳐 「잠금을 얻지 못함」이 나면,
 *  그 순간 이 DB에 다른 클라이언트 연결이 없음(= 시험 연결이 잡은 잠금이 아님)을 확인한 뒤 잠시 뒤 다시 시도한다. 그 밖의 결과는 그대로 돌려준다. */
async function runQuiet(sql) {
  for (let i = 0; i < 20; i++) {
    const r = run(sql);
    if (r.ok || !/could not obtain lock on relation/.test(errOf(r))) return r;
    assert.equal(q(`select count(*) from pg_stat_activity where datname = '${DB}' and backend_type = 'client backend' and pid <> pg_backend_pid();`), "0",
      "다른 시험 연결이 잠금을 쥐고 있습니다");
    await wait(200);
  }
  throw new Error("시험 밖 잠금이 4초 넘게 계속됩니다");
}

// ── 적용 전·전제 ──
test("적용 전: U4 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, async () => {
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U4_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE_U4_SHAPE);
});

test("전제 어긋남이면 멈춤(무변경): 덮어쓸 함수 정의가 한 글자라도 다르면 / 제약 정의가 다르면 AIF_W02_U4_PREREQ_DRIFT", SKIP, () => {
  const fnDrift = run(`begin;\ndo $d$ begin execute replace(pg_get_functiondef('public.aif_w02_claim'::regproc), 'p_lease_seconds < 1 or', 'p_lease_seconds <  1 or'); end $d$;\n${CANDIDATE}\ncommit;`);
  assert.equal(fnDrift.ok, false); assert.match(errOf(fnDrift), /AIF_W02_U4_PREREQ_DRIFT: aif_w02_claim/);
  const conDrift = run(`begin;\nalter table public.aif_followups drop constraint aif_followups_reason_check;\nalter table public.aif_followups add constraint aif_followups_reason_check check (reason in ('paused','consent','generation','source_not_current','source_held','job_cancelled','other'));\n${CANDIDATE}\ncommit;`);
  assert.equal(conDrift.ok, false); assert.match(errOf(conDrift), /AIF_W02_U4_PREREQ_DRIFT: aif_followups_reason_check/);
  // A2: 정의는 같아도 권한·소유자·실효 권한이 기준과 다르면 무변경 중단
  const drift = [
    [`grant execute on function public.aif_w02_claim(uuid, uuid, text, integer) to authenticated;`, /AIF_W02_U4_PREREQ_ACL: aif_w02_claim/],
    [`revoke execute on function public.aif_w02_authorize_submit(uuid, uuid, integer, bigint) from service_role;`, /AIF_W02_U4_PREREQ_ACL: aif_w02_authorize_submit/],
    [`grant execute on function public.aif_w02_judge_followup(uuid) to service_role;`, /AIF_W02_U4_PREREQ_ACL: aif_w02_judge_followup/],
    [`grant execute on function public.aif_w02_job_cancel(uuid, uuid) to public;`, /AIF_W02_U4_PREREQ_ACL: aif_w02_job_cancel/],
    [`alter function public.aif_w02_claim(uuid, uuid, text, integer) owner to service_role;`, /AIF_W02_U4_PREREQ_OWNER: aif_w02_claim/],
    [`create function public.aif_w02_review_enter() returns int language sql as 'select 1';`, /AIF_W02_U4_PREREQ_DRIFT: review functions already exist/],
  ];
  for (const [sql, re] of drift) {
    const r = run(`begin;\n${sql}\n${CANDIDATE}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re);
  }
  assert.equal(defs(), PRE_U4_DEFS); assert.equal(shape(), PRE_U4_SHAPE);
});

test("적용: 한 트랜잭션으로 성공 — 보관 8행(이전 원문·소유자·권한 = 적용 전, 적용 직후 지문 기록), 덮어쓴 4함수 소유자·권한 그대로·검수 검사 삽입, 제약에 review 사유, 검수 함수 3개 service_role만", SKIP, () => {
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select string_agg(object_name || ':' || definition_md5 || ':' || owner_name || ':' || coalesce(acl, '-'), ',' order by object_name) from public.aif_w02_u4_overlay_backup where object_kind = 'overlay_function';`),
    PRE_U4_DEFS.split("|")[0]);
  assert.equal(q(`select definition_md5 from public.aif_w02_u4_overlay_backup where object_kind = 'constraint';`), PRE_U4_DEFS.split("|")[1]);
  assert.equal(q(`select count(*) || '/' || count(applied_md5) from public.aif_w02_u4_overlay_backup;`), "8/8");
  assert.equal(q(`select string_agg(proname || ':' || pg_get_userbyid(proowner) || ':' || coalesce(proacl::text, '-'), ',' order by proname) from pg_proc where proname in ${OVERLAID};`),
    PRE_U4_DEFS.split("|")[0].split(",").map((x) => x.replace(/:[0-9a-f]{32}:/, ":")).join(","));
  assert.equal(q(`select string_agg(proname || ':' || ((length(pg_get_functiondef(oid)) - length(replace(pg_get_functiondef(oid), 'review_state', ''))) / length('review_state')), ',' order by proname) from pg_proc where proname in ${OVERLAID};`),
    "aif_w02_authorize_submit:1,aif_w02_claim:1,aif_w02_job_cancel:2,aif_w02_judge_followup:2");
  assert.match(q(`select pg_get_constraintdef(oid) from pg_constraint where conname = 'aif_followups_reason_check';`), /review_pending.*review_rejected/);
  assert.equal(q(`select string_agg(proname || ':' || has_function_privilege('anon', p.oid, 'execute') || has_function_privilege('authenticated', p.oid, 'execute') || has_function_privilege('service_role', p.oid, 'execute'), ',' order by proname)
    from pg_proc p where proname like 'aif_w02_review_%';`), "aif_w02_review_enter:falsefalsetrue,aif_w02_review_pass:falsefalsetrue,aif_w02_review_reject:falsefalsetrue");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r where has_table_privilege(r, 'public.aif_w02_u4_overlay_backup', 'select');`), "0");
});

test("원복 전 대조(A2·A3): 적용 뒤 정의·권한·제약이 바뀌었거나 섞인 객체가 있거나 보관 표가 훼손됐으면 원복은 첫 삭제 전에 무변경 거절", SKIP, async () => {
  const applied = shape(), appliedDefs = defs();
  const cases = [
    [`do $d$ begin execute replace(pg_get_functiondef('public.aif_w02_claim'::regproc), 'REVIEW_PENDING', 'REVIEW_PENDING2'); end $d$;`, /applied state drift aif_w02_claim/],
    [`grant execute on function public.aif_w02_review_enter(uuid, uuid) to authenticated;`, /applied state drift aif_w02_review_enter/],
    [`revoke execute on function public.aif_w02_job_cancel(uuid, uuid) from service_role;`, /applied state drift aif_w02_job_cancel/],
    [`alter table public.aif_followups drop constraint aif_followups_reason_check; alter table public.aif_followups add constraint aif_followups_reason_check check (reason is not null or reason is null);`, /applied state drift aif_followups_reason_check/],
    [`create function public.aif_w02_review_extra() returns int language sql as 'select 1';`, /unexpected review functions/],
    [`create function public.aif_w02_claim(p int) returns int language sql as 'select 1';`, /object count drift aif_w02_claim/],
    [`delete from public.aif_w02_u4_overlay_backup where object_kind = 'new_function' and object_name = 'aif_w02_review_pass';`, /backup incomplete/],
    // A3: 보관 표 자체의 훼손 — 필수 칸 NULL 각각, 원문·지문 훼손, 행 수 유지한 이름·종류 교체
    ...["definition", "definition_md5", "owner_name", "acl", "applied_md5", "applied_owner", "applied_acl"].map((col) =>
      [`update public.aif_w02_u4_overlay_backup set ${col} = null where object_name = 'aif_w02_claim';`, /backup row invalid/]),
    ...["applied_md5", "applied_owner", "applied_acl"].map((col) =>
      [`update public.aif_w02_u4_overlay_backup set ${col} = null where object_name = 'aif_w02_review_enter';`, /backup row invalid/]),
    ...["definition", "definition_md5", "applied_md5"].map((col) =>
      [`update public.aif_w02_u4_overlay_backup set ${col} = null where object_kind = 'constraint';`, /backup row invalid/]),
    [`update public.aif_w02_u4_overlay_backup set owner_name = 'postgres' where object_name = 'aif_w02_review_pass';`, /backup row invalid/],
    [`update public.aif_w02_u4_overlay_backup set definition = definition || ' ' where object_name = 'aif_w02_judge_followup';`, /backup row invalid/],
    [`update public.aif_w02_u4_overlay_backup set definition = replace(definition, 'REVIEW', 'REVIEW'), definition_md5 = md5('x') where object_name = 'aif_w02_job_cancel';`, /backup row invalid/],
    [`update public.aif_w02_u4_overlay_backup set acl = '{postgres=X/postgres}' where object_name = 'aif_w02_claim';`, /backup row invalid/],
    [`update public.aif_w02_u4_overlay_backup set object_name = 'aif_w02_review_other' where object_name = 'aif_w02_review_pass';`, /backup incomplete/],
    [`update public.aif_w02_u4_overlay_backup set object_kind = 'new_function' where object_name = 'aif_w02_claim';`, /backup incomplete/],
  ];
  for (const [sql, re] of cases) {
    const r = await runQuiet(`begin;\n${sql}\n${ROLLBACK}\ncommit;`);
    assert.equal(r.ok, false, sql); assert.match(errOf(r), re);
  }
  assert.equal(shape(), applied); assert.equal(defs(), appliedDefs);
});

// ── 취소(A2·A3 — job_cancel 덮어쓰기는 검수 대기·반려 중에만) ──
test("취소: 검수 중 취소는 아직 연결 없는 후속 줄을 같은 트랜잭션에서 denied(job_cancelled), 연결된 줄·허가 시도·그 비용 보존, 무전송 예약만 해제 / 검수와 무관한 취소는 U1/U3 그대로(취소 직후 후속 줄 pending 유지 → 소비 때 E2 denied)", SKIP, () => {
  const m = newMember(), c = authorizedStep(m);
  mint(c, m, readyAsset(m)); call("complete_step", `'${m}', '${c.step}', 1, ${c.tok}`);
  const [, evVid] = eventsOf(c.job);
  call("consume_outbox", `'${m}', '${evVid}'`);
  const vid = stepOf(c.job, "vid");
  call("claim", `'${m}', '${vid}', 'server', 60`);
  call("review_enter", `'${m}', '${c.job}'`);
  const x = call("job_cancel", `'${m}', '${c.job}'`);
  assert.equal(x.changed, true); assert.equal(x.cancelled_steps, 1); assert.equal(x.released_entries, 1); assert.equal(x.kept_sent_steps, 1);
  assert.equal(jobView(c.job), "img:completed,vid:cancelled|cap:denied:job_cancelled,vid:enqueued:-|pending");
  assert.match(entry(vid), /^released:/); assert.match(entry(c.step), /^reserved:/);
  const m2 = newMember(), d = authorizedStep(m2);
  mint(d, m2, readyAsset(m2)); call("complete_step", `'${m2}', '${d.step}', 1, ${d.tok}`);
  const y = call("job_cancel", `'${m2}', '${d.job}'`);
  assert.deepEqual([y.changed, y.cancelled_steps, y.released_entries, y.kept_sent_steps], [true, 0, 0, 1]);
  assert.equal(jobView(d.job), "img:completed|cap:pending:-,vid:pending:-|-");
  const [evC, evV] = eventsOf(d.job);
  assert.equal(call("consume_outbox", `'${m2}', '${evV}'`).reason, "job_cancelled");
  assert.equal(call("consume_outbox", `'${m2}', '${evC}'`).reason, "job_cancelled");
  assert.equal(jobView(d.job), "img:completed|cap:denied:job_cancelled,vid:denied:job_cancelled|-");
  assert.equal(call("job_cancel", `'${m2}', '${d.job}'`).changed, false);
});

test("반려 회귀: 반려가 job_cancel을 다시 불러도 후속 줄 사유는 review_rejected 그대로(취소 쪽 닫기 0건), 취소 결과·예약 해제 동작 동일", SKIP, () => {
  const m = newMember(), c = authorizedStep(m);
  mint(c, m, readyAsset(m)); call("complete_step", `'${m}', '${c.step}', 1, ${c.tok}`);
  call("review_enter", `'${m}', '${c.job}'`);
  const r = call("review_reject", `'${m}', '${c.job}'`);
  assert.equal(r.denied_followups, 2);
  assert.deepEqual([r.cancel.changed, r.cancel.cancelled_steps, r.cancel.released_entries, r.cancel.kept_sent_steps], [true, 0, 0, 1]);
  assert.equal(jobView(c.job), "img:completed|cap:denied:review_rejected,vid:denied:review_rejected|rejected");
});

// ── 검수 대기: 새 claim·허가 거절, 토큰 무효, 허가된 시도는 그대로 ──
test("검수 대기: queued·paused 단계 claim은 REVIEW_PENDING(예약 0) / 무전송 running은 paused(review_pending)·토큰+1·임대 해제·같은 예약 → 옛 토큰 허가 STALE_FENCING / 송신 허가된 시도는 그대로", SKIP, () => {
  const m = newMember();
  const q1 = startJob(m);
  assert.equal(call("review_enter", `'${m}', '${q1.job}'`).changed, true);
  assert.equal(call("claim", `'${m}', '${q1.step}', 'server', 60`).code, "REVIEW_PENDING");
  assert.equal(entry(q1.step), "-"); assert.equal(stepRow(q1.step), "queued|0||false");
  assert.equal(call("review_enter", `'${m}', '${q1.job}'`).changed, false);
  const r1 = claimedStep(m);
  const e = call("review_enter", `'${m}', '${r1.job}'`);
  assert.equal(e.paused_steps, 1);
  assert.equal(stepRow(r1.step), "paused|2|review_pending|false");
  assert.equal(q(`select lease_until is null from public.aif_job_steps where id = '${r1.step}';`), "t");
  assert.match(entry(r1.step), /^reserved:/);
  assert.equal(call("authorize_submit", `'${m}', '${r1.step}', 1, ${r1.tok}`).code, "STALE_FENCING");
  assert.equal(call("claim", `'${m}', '${r1.step}', 'server', 60`).code, "REVIEW_PENDING");
  const a1 = authorizedStep(m);
  assert.equal(call("review_enter", `'${m}', '${a1.job}'`).paused_steps, 0);
  assert.equal(stepRow(a1.step), "running|1||true");
});

test("검수 중 완료(M20g)·후속 보류(M14)·이어서 진행으로도 안 풀림(M14c) → 통과 때 판단 1번으로 enqueued", SKIP, () => {
  const m = newMember(), c = authorizedStep(m);
  mint(c, m, readyAsset(m));
  call("review_enter", `'${m}', '${c.job}'`);
  const done = call("complete_step", `'${m}', '${c.step}', 1, ${c.tok}`);
  assert.equal(done.ok, true); assert.equal(done.followups, 2);
  const [, evVid] = eventsOf(c.job);
  assert.equal(call("consume_outbox", `'${m}', '${evVid}'`).reason, "review_pending");
  call("member_pause", `'${m}'`); call("member_resume", `'${m}'`);
  const rr = call("job_resume_and_reevaluate", `'${m}', '${c.job}', 0`);
  assert.equal(rr.enqueued, 0);
  assert.equal(jobView(c.job), "img:completed|cap:blocked_policy:review_pending,vid:blocked_policy:review_pending|pending");
  const p = call("review_pass", `'${m}', '${c.job}'`);
  assert.equal(p.judged, 2); assert.equal(p.enqueued, 2);
  assert.equal(jobView(c.job), "cap:queued,img:completed,vid:queued|cap:enqueued:-,vid:enqueued:-|-");
});

test("멈춤 사유 여러 개: 전체 중지(global_pause) + 검수 대기 → 통과는 review_pending만 지우고 paused 유지 / 예약 재사용: 통과 뒤 재claim은 새 토큰·같은 예약 행·저장된 budget_day 그대로", SKIP, () => {
  const m = newMember(), c = claimedStep(m);
  call("member_pause", `'${m}'`);
  assert.equal(stepRow(c.step), "paused|2|global_pause|false");
  assert.equal(call("review_enter", `'${m}', '${c.job}'`).marked_steps, 1);
  assert.equal(stepRow(c.step), "paused|2|global_pause,review_pending|false");
  const p = call("review_pass", `'${m}', '${c.job}'`);
  assert.equal(p.cleared_steps, 1); assert.equal(p.requeued_steps, 0);
  assert.equal(stepRow(c.step), "paused|2|global_pause|false");
  const m2 = newMember(), d = claimedStep(m2);
  call("review_enter", `'${m2}', '${d.job}'`);
  q(`update public.aif_budget_entries set budget_day = '2000-01-01' where step_id = '${d.step}';`);
  assert.equal(call("review_pass", `'${m2}', '${d.job}'`).requeued_steps, 1);
  assert.equal(stepRow(d.step), "queued|2||false");
  const re = call("claim", `'${m2}', '${d.step}', 'server', 60`);
  assert.equal(re.ok, true); assert.equal(re.fencing_token, 3); assert.equal(re.budget_day, "2000-01-01");
  assert.equal(entry(d.step), "reserved:2000-01-01");
});

test("최종 반려: 후속 D(무전송)는 cancelled·예약 released, 송신 허가된 시도·완료 시도는 비용 그대로, D 없는 후속 줄 denied(review_rejected), enqueued 줄 연결 보존 / 사유 겹침(M20i)도 released / 반려 뒤 통과·진입 거절", SKIP, () => {
  const m = newMember(), c = authorizedStep(m);
  mint(c, m, readyAsset(m)); call("complete_step", `'${m}', '${c.step}', 1, ${c.tok}`);
  const [, evVid] = eventsOf(c.job);
  call("consume_outbox", `'${m}', '${evVid}'`);
  const vid = stepOf(c.job, "vid");
  call("claim", `'${m}', '${vid}', 'server', 60`);
  call("review_enter", `'${m}', '${c.job}'`);
  assert.equal(stepRow(vid), "paused|2|review_pending|false");
  const r = call("review_reject", `'${m}', '${c.job}'`);
  assert.equal(r.changed, true); assert.equal(r.denied_followups, 1);
  assert.equal(jobView(c.job), "img:completed,vid:cancelled|cap:denied:review_rejected,vid:enqueued:-|rejected");
  assert.match(entry(vid), /^released:/); assert.match(entry(c.step), /^reserved:/);
  assert.equal(q(`select release_reason from public.aif_budget_entries where step_id = '${vid}';`), "local_no_send");
  assert.equal(call("review_pass", `'${m}', '${c.job}'`).code, "JOB_CANCELLED");
  assert.equal(call("review_enter", `'${m}', '${c.job}'`).code, "JOB_CANCELLED");
  assert.equal(call("review_reject", `'${m}', '${c.job}'`).changed, false);
  // 송신 허가 뒤(의도 있음) 시도는 반려에도 상태·비용 그대로(M20f-3)
  const m2 = newMember(), w = authorizedStep(m2);
  call("review_enter", `'${m2}', '${w.job}'`); call("review_reject", `'${m2}', '${w.job}'`);
  assert.equal(stepRow(w.step), "running|1||true"); assert.match(entry(w.step), /^reserved:/);
  // 사유 겹침(M20i)
  const m3 = newMember(), o = claimedStep(m3);
  call("member_pause", `'${m3}'`); call("review_enter", `'${m3}', '${o.job}'`);
  call("review_reject", `'${m3}', '${o.job}'`);
  assert.equal(stepRow(o.step).split("|")[0], "cancelled"); assert.match(entry(o.step), /^released:/);
});

test("격리·입력: 남의 진입·통과·반려 NOT_FOUND(무변경), NULL INVALID_INPUT, 검수 아닌 작업 통과 NOT_IN_REVIEW", SKIP, () => {
  const m = newMember(), other = newMember(), c = claimedStep(m);
  const before = jobView(c.job) + stepRow(c.step);
  for (const f of ["review_enter", "review_pass", "review_reject"]) {
    assert.equal(call(f, `'${other}', '${c.job}'`).code, "NOT_FOUND");
    assert.equal(call(f, `null, '${c.job}'`).code, "INVALID_INPUT");
    assert.equal(call(f, `'${m}', null`).code, "INVALID_INPUT");
  }
  assert.equal(call("review_pass", `'${m}', '${c.job}'`).code, "NOT_IN_REVIEW");
  assert.equal(jobView(c.job) + stepRow(c.step), before);
});

// ── 두 연결(관문 경합) ──
test("두 연결 진입↔claim: 진입 먼저 → claim은 작업 행에서 막힌 뒤 REVIEW_PENDING·예약 0 / claim 먼저 → 진입은 막혔다가 그 시도를 paused(review_pending)·토큰+1", SKIP, async () => {
  const m = newMember(), c = startJob(m);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_review_enter('${m}', '${c.job}');`, bSql: `select public.aif_w02_claim('${m}', '${c.step}', 'server', 60);` });
  assert.equal(firstJson(r1.b.out).code, "REVIEW_PENDING"); assert.equal(entry(c.step), "-");
  assert.equal(r1.final, r1.afterA);
  const m2 = newMember(), d = startJob(m2);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_claim('${m2}', '${d.step}', 'server', 60);`, bSql: `select public.aif_w02_review_enter('${m2}', '${d.job}');` });
  assert.equal(firstJson(r2.a.out).ok, true); assert.equal(firstJson(r2.b.out).paused_steps, 1);
  assert.equal(stepRow(d.step), "paused|2|review_pending|false"); assert.match(entry(d.step), /^reserved:/);
});

test("두 연결 진입↔송신 허가: 허가 먼저 → 진입은 그 시도를 건드리지 않음 / 진입 먼저 → 허가는 막힌 뒤 STALE_FENCING·의도 0", SKIP, async () => {
  const m = newMember(), c = claimedStep(m);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_authorize_submit('${m}', '${c.step}', 1, ${c.tok});`, bSql: `select public.aif_w02_review_enter('${m}', '${c.job}');` });
  assert.equal(firstJson(r1.a.out).authorized, true); assert.equal(firstJson(r1.b.out).paused_steps, 0);
  assert.equal(stepRow(c.step), "running|1||true");
  const m2 = newMember(), d = claimedStep(m2);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_review_enter('${m2}', '${d.job}');`, bSql: `select public.aif_w02_authorize_submit('${m2}', '${d.step}', 1, ${d.tok});` });
  assert.equal(firstJson(r2.b.out).code, "STALE_FENCING");
  assert.equal(stepRow(d.step), "paused|2|review_pending|false");
});

test("두 연결 반려↔통과(M20f-4): 반려 먼저 → 통과 JOB_CANCELLED·무변경 / 통과 먼저 → 반려가 그 뒤 정리", SKIP, async () => {
  const m = newMember(), c = claimedStep(m);
  call("review_enter", `'${m}', '${c.job}'`);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_review_reject('${m}', '${c.job}');`, bSql: `select public.aif_w02_review_pass('${m}', '${c.job}');` });
  assert.equal(firstJson(r1.b.out).code, "JOB_CANCELLED");
  assert.equal(jobView(c.job), "img:cancelled|-|rejected"); assert.equal(r1.final, r1.afterA);
  const m2 = newMember(), d = claimedStep(m2);
  call("review_enter", `'${m2}', '${d.job}'`);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_review_pass('${m2}', '${d.job}');`, bSql: `select public.aif_w02_review_reject('${m2}', '${d.job}');` });
  assert.equal(firstJson(r2.a.out).requeued_steps, 1); assert.equal(firstJson(r2.b.out).changed, true);
  assert.equal(jobView(d.job), "img:cancelled|-|rejected"); assert.match(entry(d.step), /^released:/);
});

test("두 연결 통과↔전체 중지(M24): 어느 순서든 단계는 queued(검수 사유만 지움)·회원은 중지 → 이후 claim은 PAUSED", SKIP, async () => {
  for (const passFirst of [true, false]) {
    const m = newMember(), c = claimedStep(m);
    call("review_enter", `'${m}', '${c.job}'`);
    const ps = `select public.aif_w02_review_pass('${m}', '${c.job}');`, zs = `select public.aif_w02_member_pause('${m}');`;
    await gatedRace(passFirst ? { aSql: ps, bSql: zs } : { aSql: zs, bSql: ps });
    assert.equal(stepRow(c.step), "queued|2||false", `passFirst=${passFirst}`);
    assert.equal(call("claim", `'${m}', '${c.step}', 'server', 60`).code, "PAUSED");
  }
});

test("두 연결 반려↔완료: 반려 먼저 → 완료는 막힌 뒤 LATE_RESULT_DEFERRED(효과 0) / 완료 먼저 → completed 유지, 반려가 후속 줄을 denied(review_rejected)", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m));
  call("review_enter", `'${m}', '${c.job}'`);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_review_reject('${m}', '${c.job}');`, bSql: `select public.aif_w02_complete_step('${m}', '${c.step}', 1, ${c.tok});` });
  assert.equal(firstJson(r1.b.out).code, "LATE_RESULT_DEFERRED");
  assert.equal(jobView(c.job), "img:running|-|rejected"); assert.equal(r1.final, r1.afterA);
  const m2 = newMember(), d = authorizedStep(m2); mint(d, m2, readyAsset(m2));
  call("review_enter", `'${m2}', '${d.job}'`);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_complete_step('${m2}', '${d.step}', 1, ${d.tok});`, bSql: `select public.aif_w02_review_reject('${m2}', '${d.job}');` });
  assert.equal(firstJson(r2.a.out).ok, true); assert.equal(firstJson(r2.b.out).denied_followups, 2);
  assert.equal(jobView(d.job), "img:completed|cap:denied:review_rejected,vid:denied:review_rejected|rejected");
});

test("두 연결 일반 취소↔통과: 취소 먼저 → 통과 JOB_CANCELLED·무변경 / 통과 먼저 → 취소가 그 뒤 정리(후속 줄 즉시 denied)", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m));
  call("complete_step", `'${m}', '${c.step}', 1, ${c.tok}`); call("review_enter", `'${m}', '${c.job}'`);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_job_cancel('${m}', '${c.job}');`, bSql: `select public.aif_w02_review_pass('${m}', '${c.job}');` });
  assert.equal(firstJson(r1.b.out).code, "JOB_CANCELLED"); assert.equal(r1.final, r1.afterA);
  assert.equal(jobView(c.job), "img:completed|cap:denied:job_cancelled,vid:denied:job_cancelled|pending");
  const m2 = newMember(), d = authorizedStep(m2); mint(d, m2, readyAsset(m2));
  call("complete_step", `'${m2}', '${d.step}', 1, ${d.tok}`); call("review_enter", `'${m2}', '${d.job}'`);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_review_pass('${m2}', '${d.job}');`, bSql: `select public.aif_w02_job_cancel('${m2}', '${d.job}');` });
  assert.equal(firstJson(r2.a.out).enqueued, 2); assert.equal(firstJson(r2.b.out).changed, true);
  assert.equal(jobView(d.job), "cap:cancelled,img:completed,vid:cancelled|cap:enqueued:-,vid:enqueued:-|-");
});

test("두 연결 검수 중 취소↔완료: 취소 먼저 → 완료 LATE_RESULT_DEFERRED(효과 0) / 완료 먼저 → 취소가 새 후속 줄을 같은 트랜잭션에서 denied(job_cancelled)", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m));
  call("review_enter", `'${m}', '${c.job}'`);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_job_cancel('${m}', '${c.job}');`, bSql: `select public.aif_w02_complete_step('${m}', '${c.step}', 1, ${c.tok});` });
  assert.equal(firstJson(r1.b.out).code, "LATE_RESULT_DEFERRED"); assert.equal(r1.final, r1.afterA);
  assert.equal(jobView(c.job), "img:running|-|pending");
  const m2 = newMember(), d = authorizedStep(m2); mint(d, m2, readyAsset(m2));
  call("review_enter", `'${m2}', '${d.job}'`);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_complete_step('${m2}', '${d.step}', 1, ${d.tok});`, bSql: `select public.aif_w02_job_cancel('${m2}', '${d.job}');` });
  assert.equal(firstJson(r2.a.out).followups, 2); assert.equal(firstJson(r2.b.out).changed, true);
  assert.equal(jobView(d.job), "img:completed|cap:denied:job_cancelled,vid:denied:job_cancelled|pending");
});

// ── 공통 잠금 순서 실측 ──
test("잠금 순서 — 검수 중 취소: 예산 상한에서 막히면 회원·작업·단계·후속 줄까지 잡음(후속 줄이 예산보다 먼저)", SKIP, async () => {
  const m = newMember(), c = authorizedStep(m); mint(c, m, readyAsset(m));
  call("review_enter", `'${m}', '${c.job}'`);
  call("complete_step", `'${m}', '${c.step}', 1, ${c.tok}`);
  const f = lines(q(`select id from public.aif_followups where job_id = '${c.job}' order by id;`));
  const p = await lockOrderProbe({ holdSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;`, bSql: `select public.aif_w02_job_cancel('${m}', '${c.job}');`,
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", c.job], ["step", "aif_job_steps", c.step], ["followup", "aif_followups", f[0]]] });
  assert.deepEqual(p.held, { member: true, job: true, step: true, followup: true });
  assert.equal(firstJson(p.b.out).changed, true);
});

test("잠금 순서: 진입은 단계에서 막히면 회원·작업 잡음 / 통과는 후속 줄에서 막히면 회원·작업·단계 잡음 / 반려는 예산 상한에서 막히면 단계·후속 줄까지 잡음", SKIP, async () => {
  const m = newMember(), c = claimedStep(m);
  const p1 = await lockOrderProbe({ holdSql: `select 1 from public.aif_job_steps where id = '${c.step}' for update;`, bSql: `select public.aif_w02_review_enter('${m}', '${c.job}');`,
    probes: [["member", "aif_member_exec_state", m], ["job", "aif_jobs", c.job]] });
  assert.deepEqual(p1.held, { member: true, job: true });
  const m2 = newMember(), d = authorizedStep(m2); mint(d, m2, readyAsset(m2));
  call("review_enter", `'${m2}', '${d.job}'`); call("complete_step", `'${m2}', '${d.step}', 1, ${d.tok}`);
  const f = lines(q(`select id from public.aif_followups where job_id = '${d.job}' order by id;`));
  const p2 = await lockOrderProbe({ holdSql: `select 1 from public.aif_followups where id = '${f[0]}' for update;`, bSql: `select public.aif_w02_review_pass('${m2}', '${d.job}');`,
    probes: [["member", "aif_member_exec_state", m2], ["job", "aif_jobs", d.job], ["step", "aif_job_steps", d.step], ["limit", "aif_budget_limits", m2]] });
  assert.deepEqual(p2.held, { member: true, job: true, step: true, limit: false });
  const m3 = newMember(), e = authorizedStep(m3); mint(e, m3, readyAsset(m3));
  call("review_enter", `'${m3}', '${e.job}'`); call("complete_step", `'${m3}', '${e.step}', 1, ${e.tok}`);
  const g = lines(q(`select id from public.aif_followups where job_id = '${e.job}' order by id;`));
  const p3 = await lockOrderProbe({ holdSql: `select 1 from public.aif_budget_limits where user_id = '${m3}' for update;`, bSql: `select public.aif_w02_review_reject('${m3}', '${e.job}');`,
    probes: [["job", "aif_jobs", e.job], ["step", "aif_job_steps", e.step], ["followup", "aif_followups", g[0]]] });
  assert.deepEqual(p3.held, { job: true, step: true, followup: true });
});

// ── 원복 ──
test("U4 원복: U4 상태가 남아 있으면 거절 / 트랜잭션 밖 LOCK 실패 / 실행 중 진입 → 즉시 55P03 / U4 흔적 작업을 지운 뒤 원복하면 3함수·제약이 적용 전과 md5·권한까지 같고 다른 행 값 그대로", SKIP, async () => {
  const applied = shape();
  const r = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U4_ROLLBACK_REFUSED: durable U4 state exists/);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const m = newMember(), c = claimedStep(m);
  // 확인 조회문이 자기 자신을 찾지 않도록 연결 이름으로 식별하고, 진입이 끝나 대기(pg_sleep) 중인 것을 본다
  const inflight = session(`set application_name = 'u4_inflight';\nset role service_role;\nbegin;\nselect public.aif_w02_review_enter('${m}', '${c.job}');\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u4_inflight' and state = 'active' and wait_event = 'PgSleep';`, (v) => v === "1", "실행 중 진입");
  const t0 = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - t0 < 1500);
  assert.equal((await inflight).ok, true);
  assert.equal(shape(), applied);
  // U4 흔적이 있는 작업만 지운다. 검수와 무관한 U1~U3 작업(완료·후속 포함)은 남긴다.
  const keepM = newMember(), keep = authorizedStep(keepM); mint(keep, keepM, readyAsset(keepM));
  call("complete_step", `'${keepM}', '${keep.step}', 1, ${keep.tok}`);
  q(`delete from public.aif_jobs where review_state is not null or reviewed_at is not null
     or id in (select job_id from public.aif_followups where reason in ('review_pending','review_rejected'))
     or id in (select job_id from public.aif_job_steps where 'review_pending' = any(pause_reasons));`);
  const restSql = `select (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_followups) || '/' || (select count(*) from public.aif_outbox) || '/' || (select count(*) from public.aif_budget_entries)
    || '|' || (select string_agg(id::text || ':' || status || ':' || fencing_token || ':' || array_to_string(pause_reasons, ','), ',' order by id) from public.aif_job_steps)
    || '|' || coalesce((select string_agg(id::text || ':' || state || ':' || coalesce(reason, '-'), ',' order by id) from public.aif_followups), '-')
    || '|' || (select string_agg(id::text || ':' || state, ',' order by id) from public.aif_assets);`;
  const rest = q(restSql);
  assert.match(rest, /completed/);
  const done = await runQuiet(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(done.ok, true, done.err);
  assert.equal(shape(), PRE_U4_SHAPE);
  assert.equal(defs(), PRE_U4_DEFS);
  assert.equal(q(restSql), rest);
});
