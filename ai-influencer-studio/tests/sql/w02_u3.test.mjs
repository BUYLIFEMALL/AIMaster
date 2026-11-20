// W02-U3 후보(신뢰 근거 기반 완료 + 후속 줄·outbox + 판단 + 이어서 진행 재판단)의 격리 시험
// (2026-11-20, CC-SNS-01, Master msg_0f10358893b7, 설계 msg_59537d06dad1, 계약 W00_BASELINE §26-5·26-6).
// 실행: node --test tests/sql/w02_u3.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02u3_20261120만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = W01 시험 픽스처(a1_fixture.sql — storage·profiles·용량 정책 대역) + auth.users 대역 + W01 실제 마이그레이션 4개 + 프로젝트 대역 + U1 + U2 + U3.
//   운영·공유 DB 접속 0, 공급자 호출 0.
// ★ 신뢰 근거: 시험만 postgres(표 소유자) 권한으로 aif_completion_evidence 행을 넣는다(source = fixture_trusted). 후보에는 근거 발행 함수가 없다.
// ★ 두 연결 시험: 시험 전용 표 qa_gate로 두 연결 모두 커밋 직전에 멈춘다. A는 동작 뒤 관문 A가 열릴 때까지 대기, B는 A에 막혔다가(pg_blocking_pids로 확인)
//   풀린 뒤 동작하고 관문 B에서 대기. 그래서 「A만 커밋된 상태」의 개수를 실제로 잴 수 있다(중간 = A 커밋 직후·B 커밋 전).
// ★ 한계: 호출은 PostgREST 없이 역할 바꾸기. 함수는 격리 DB 소유자로 돈다. W01 storage는 대역이며 실제 업로드는 없다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02u3_20261120";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const U1 = rd("candidates", "aif_w02_u1_candidate.sql");
const U2 = rd("candidates", "aif_w02_u2_candidate.sql");
const CANDIDATE = rd("candidates", "aif_w02_u3_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_u3_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("U3 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
/** 회원의 뿌리 단계 img를 claim·송신 허가까지 진행한 상태를 만든다 */
function authorizedStep(m) {
  const p = q(`insert into public.aif_projects (user_id) values ('${m}') returning id;`);
  const pf = call("preflight", `'${m}', '${p}', '{}'::jsonb, '${GRAPH}'::jsonb, 'XTS', 600`);
  const job = call("start", `'${m}', '${p}', '${pf.preflight_id}', 'u3-key-${seq}-${Date.now()}'`).job_id;
  const step = q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`);
  const tok = call("claim", `'${m}', '${step}', 'server', 300`).fencing_token;
  assert.equal(call("authorize_submit", `'${m}', '${step}', 1, ${tok}`).authorized, true);
  return { project: p, job, step, tok };
}
/** W01 실제 경로로 ready 자산을 만든다(예약 → 객체 대역 → 확정) */
function readyAsset(m, kind = "generated") {
  const [id, path] = q(`select asset_id || '|' || path from public.aif_asset_reserve('${m}', '${kind}', 'image/png', 'png', 1000, '${"a".repeat(64)}');`).split("|");
  const obj = q(`insert into storage.objects (bucket_id, name, metadata) values ('aif-assets', '${path}', '{"size": 1000}'::jsonb) returning id;`);
  assert.equal(q(`select public.aif_asset_finalize('${id}', '${m}', '${obj}');`), "ready");
  return { id, path, obj };
}
const reservedAsset = (m) => q(`select asset_id from public.aif_asset_reserve('${m}', 'generated', 'image/png', 'png', 1000, '${"b".repeat(64)}');`);
/** 신뢰 근거 — 시험(postgres)만 넣는다 */
function mint(ctx, m, asset, { requestKey = null, mintedAt = "clock_timestamp()" } = {}) {
  return q(`insert into public.aif_completion_evidence (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at)
    select '${m}', '${ctx.job}', '${ctx.step}', 1, ${requestKey ? `'${requestKey}'` : "request_key"}, 'fixture_trusted', 'succeeded', '${asset}', ${mintedAt}
    from public.aif_job_steps where id = '${ctx.step}' returning id;`);
}
const complete = (m, ctx, { attempt = 1, tok = ctx.tok } = {}) => call("complete_step", `'${m}', '${ctx.step}', ${attempt}, ${tok}`);
const ledger = () => q(`select (select count(*) from public.aif_completion_evidence) || '/' || (select count(*) from public.aif_completion_evidence where consumed_at is not null)
  || '|' || (select count(*) from public.aif_followups) || '/' || (select count(*) from public.aif_followups where state = 'enqueued')
  || '|' || (select count(*) from public.aif_outbox) || '/' || (select count(*) from public.aif_outbox where consumed_at is not null)
  || '|' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_job_steps where status = 'completed')
  || '|' || (select count(*) from public.aif_budget_entries) || '/' || (select count(*) from public.aif_budget_entries where cost_status = 'reserved');`);
const jobView = (job) => q(`select coalesce((select string_agg(step_key || ':' || status, ',' order by step_key) from public.aif_job_steps where job_id = '${job}'), '-')
  || '|' || coalesce((select string_agg(next_step_key || ':' || state || ':' || coalesce(reason, '-'), ',' order by next_step_key) from public.aif_followups where job_id = '${job}'), '-');`);
const eventsOf = (job) => lines(q(`select o.event_key from public.aif_outbox o join public.aif_followups f on f.id = o.followup_id where f.job_id = '${job}' order by f.next_step_key;`));

/** 두 연결 관문 경합: A 동작 → 관문 A 대기 / B 시작 → A에 막힘 확인 → 관문 A 열기 → B 동작 뒤 관문 B 대기(A만 커밋) → 개수 → 관문 B 열기 */
let gateSeq = 0;
async function gatedRace({ aSql, bSql, roleA = "service_role", roleB = "service_role" }) {
  const n = ++gateSeq, ga = `a${n}`, gb = `b${n}`;
  const asRole = (r) => (r === "postgres" ? "" : `set role ${r};\n`);
  const waitGate = (g, tag) => `/* ${tag} */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${g}') loop perform pg_sleep(0.02); end loop; end $g$;`;
  const baseline = ledger();
  const a = session(`set application_name = 'u3_a';\n${asRole(roleA)}begin;\n${aSql}\n${waitGate(ga, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u3_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 'u3_b';\n${asRole(roleB)}begin;\n${bSql}\n${waitGate(gb, "qa_wait_b")}\ncommit;`);
  const blocked = await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 'u3_b' and a.application_name = 'u3_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
  const whileBlocked = ledger();
  const waitTypes = q(`select coalesce(string_agg(distinct l.locktype, ','), '-') from pg_locks l join pg_stat_activity b on b.pid = l.pid
    where b.datname = '${DB}' and b.application_name = 'u3_b' and not l.granted;`);
  q(`insert into public.qa_gate (name) values ('${ga}');`);
  const ra = await a;
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u3_b' and query like '%qa_wait_b%';`, (v) => v === "1", "B 관문 도착");
  const afterA = ledger();
  q(`insert into public.qa_gate (name) values ('${gb}');`);
  const rb = await b;
  const final = ledger();
  return { a: ra, b: rb, blocked: blocked === "1", baseline, whileBlocked, afterA, final, waitTypes };
}

/** 잠금 순서 탐침: X(postgres)가 한 행을 FOR UPDATE로 쥔 채 관문에서 대기 → B가 그 행에서 막힘을 확인 →
 *  다른 행들을 NOWAIT로 잠가 보아 B가 「이미 잡은 행」(탐침 실패)과 「아직 안 잡은 행」(탐침 성공)을 가른다 → 관문을 열고 B 결과를 돌려준다. */
async function lockOrderProbe({ holdSql, bSql, probes }) {
  const n = ++gateSeq, gx = `x${n}`;
  const x = session(`set application_name = 'u3_x';\nbegin;\n${holdSql}\n/* qa_wait_x */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${gx}') loop perform pg_sleep(0.02); end loop; end $g$;\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u3_x' and query like '%qa_wait_x%';`, (v) => v === "1", "X 관문 도착");
  const b = session(`set application_name = 'u3_b';\nset role service_role;\n${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity x where b.datname = '${DB}' and x.datname = '${DB}'
      and b.application_name = 'u3_b' and x.application_name = 'u3_x' and b.wait_event_type = 'Lock' and x.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 X에 막힘");
  const held = {};
  for (const [label, table, id] of probes) held[label] = !run(`begin;\nselect 1 from public.${table} where ${table === "aif_member_exec_state" ? "user_id" : "id"} = '${id}' for update nowait;\nrollback;`).ok;
  q(`insert into public.qa_gate (name) values ('${gx}');`);
  const rx = await x, rb = await b;
  assert.equal(rx.ok, true, rx.err); assert.equal(rb.ok, true, rb.err);
  return { held, b: rb };
}
const delta = (from, to) => { const f = from.split(/[|/]/).map(Number), t = to.split(/[|/]/).map(Number); return t.map((x, i) => x - f[i]).join(","); };
// 순서: 근거 총/소비, 후속 줄 총/enqueued, outbox 총/소비, 단계 총/완료, 예약 총/reserved
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = 'public.aif_job_steps'::regclass and attnum > 0 and not attisdropped), '-');`);

let createdOid = null, PRE_U3 = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(A1_FIXTURE); q(EXTRA_FIXTURE);
  for (const w of W01) q(w);
  q(`begin;\n${U1}\ncommit;`); q(`begin;\n${U2}\ncommit;`);
  PRE_U3 = shape();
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

// ── 적용·권한 ──
test("적용 전: U3 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, () => {
  const r = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U3_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), PRE_U3);
});

test("적용: W01·U1·U2 위에 한 트랜잭션으로 성공 — 새 표 3개 RLS 켬·정책 0·API 역할 표 권한 0, 공개 함수 3개 service_role만·판단 함수 실행 0, 완료 함수 인자에 근거·자산 없음", SKIP, () => {
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select string_agg(relname || ':' || relrowsecurity, ',' order by relname) from pg_class where relname in ('aif_completion_evidence','aif_followups','aif_outbox');`),
    "aif_completion_evidence:true,aif_followups:true,aif_outbox:true");
  assert.equal(q(`select count(*) from pg_policies where tablename in ('aif_completion_evidence','aif_followups','aif_outbox');`), "0");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r, unnest(array['public.aif_completion_evidence','public.aif_followups','public.aif_outbox']) t
    where has_table_privilege(r, t, 'select') or has_table_privilege(r, t, 'insert') or has_table_privilege(r, t, 'update') or has_table_privilege(r, t, 'delete');`), "0");
  assert.equal(q(`select string_agg(proname || ':' || has_function_privilege('anon', p.oid, 'execute') || has_function_privilege('authenticated', p.oid, 'execute') || has_function_privilege('service_role', p.oid, 'execute'), ',' order by proname)
    from pg_proc p where proname in ('aif_w02_complete_step','aif_w02_consume_outbox','aif_w02_job_resume_and_reevaluate','aif_w02_judge_followup');`),
    "aif_w02_complete_step:falsefalsetrue,aif_w02_consume_outbox:falsefalsetrue,aif_w02_job_resume_and_reevaluate:falsefalsetrue,aif_w02_judge_followup:falsefalsefalse");
  assert.equal(q(`select pg_get_function_identity_arguments('public.aif_w02_complete_step'::regproc);`), "p_user uuid, p_step uuid, p_attempt integer, p_token bigint");
});

// ── 검증되지 않은 입력: 효과 0 ──
test("근거를 넘기거나 승격할 수 없다: service_role은 근거 표를 넣기·고치기 못함, 판단 함수 직접 호출 못함, 근거 행은 시도·회원 결합이 어긋나면 스키마가 거절", SKIP, () => {
  const m = newMember(), ctx = authorizedStep(m), asset = readyAsset(m);
  const ins = run(`set role service_role;\ninsert into public.aif_completion_evidence (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at) values ('${m}', '${ctx.job}', '${ctx.step}', 1, 'x', 'fixture_trusted', 'succeeded', '${asset.id}', now());`);
  assert.equal(ins.ok, false); assert.match(errOf(ins), /permission denied for table aif_completion_evidence/);
  const ev = mint(ctx, m, asset.id);
  const upd = run(`set role service_role;\nupdate public.aif_completion_evidence set consumed_at = null where id = '${ev}';`);
  assert.equal(upd.ok, false); assert.match(errOf(upd), /permission denied/);
  const j = run(`set role service_role;\nselect public.aif_w02_judge_followup(gen_random_uuid());`);
  assert.equal(j.ok, false); assert.match(errOf(j), /permission denied for function aif_w02_judge_followup/);
  // 근거가 아직 없는 다른 단계로 결합 어긋남을 시험한다(같은 시도에는 이미 근거가 있어 유일 제약이 먼저 걸리므로)
  const other = newMember(), ctx2 = authorizedStep(m);
  const ins2 = (u, att, src) => run(`insert into public.aif_completion_evidence (user_id, job_id, step_id, attempt, request_key, source, outcome, asset_id, minted_at) values ('${u}', '${ctx2.job}', '${ctx2.step}', ${att}, 'x', '${src}', 'succeeded', '${asset.id}', now());`);
  const badOwner = ins2(other, 1, "fixture_trusted");
  assert.equal(badOwner.ok, false); assert.match(errOf(badOwner), /aif_completion_evidence_(step|job)_fk/);
  const badAttempt = ins2(m, 2, "fixture_trusted");
  assert.equal(badAttempt.ok, false); assert.match(errOf(badAttempt), /aif_completion_evidence_step_fk/);
  const badSource = ins2(m, 1, "caller");
  assert.equal(badSource.ok, false); assert.match(errOf(badSource), /aif_completion_evidence_source_check/);
  assert.equal(q(`select count(*) from public.aif_completion_evidence where step_id = '${ctx2.step}';`), "0");
});

test("근거 없음·어긋남·자산 문제는 모두 무변경: EVIDENCE_MISSING, request_key 다름·송신 허가 전 발행 EVIDENCE_MISMATCH, 남의 자산·ref 자산·미확정 자산 ASSET_NOT_READY, 토큰·시도·NULL·남의 호출", SKIP, () => {
  const m = newMember(), other = newMember();
  const cases = [];
  { const c = authorizedStep(m); cases.push([c, () => complete(m, c), "EVIDENCE_MISSING"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(m).id, { requestKey: "rq:forged" }); cases.push([c, () => complete(m, c), "EVIDENCE_MISMATCH"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(m).id, { mintedAt: "now() - interval '1 hour'" }); cases.push([c, () => complete(m, c), "EVIDENCE_MISMATCH"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(other).id); cases.push([c, () => complete(m, c), "ASSET_NOT_READY"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(m, "ref_face").id); cases.push([c, () => complete(m, c), "ASSET_NOT_READY"]); }
  { const c = authorizedStep(m); mint(c, m, reservedAsset(m)); cases.push([c, () => complete(m, c), "ASSET_NOT_READY"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(m).id); cases.push([c, () => complete(m, c, { tok: c.tok + 1 }), "STALE_FENCING"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(m).id); cases.push([c, () => complete(m, c, { attempt: 2 }), "ATTEMPT_MISMATCH"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(m).id); cases.push([c, () => call("complete_step", `'${other}', '${c.step}', 1, ${c.tok}`), "NOT_FOUND"]); }
  { const c = authorizedStep(m); mint(c, m, readyAsset(m).id); cases.push([c, () => call("complete_step", `'${m}', '${c.step}', null, ${c.tok}`), "INVALID_INPUT"]); }
  const before = ledger();
  for (const [c, fn, code] of cases) {
    assert.equal(fn().code, code);
    assert.equal(jobView(c.job), "img:running|-", code);
  }
  assert.equal(ledger(), before);
  // 송신 허가 전 단계(의도 없음)는 근거가 있어도 NOT_AUTHORIZED_SEND
  const p = q(`insert into public.aif_projects (user_id) values ('${m}') returning id;`);
  const pf = call("preflight", `'${m}', '${p}', '{}'::jsonb, '${GRAPH}'::jsonb, 'XTS', 600`);
  const job = call("start", `'${m}', '${p}', '${pf.preflight_id}', 'u3-noauth-001'`).job_id;
  const step = q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`);
  const tok = call("claim", `'${m}', '${step}', 'server', 300`).fencing_token;
  mint({ job, step }, m, readyAsset(m).id);
  const b2 = ledger();
  assert.equal(call("complete_step", `'${m}', '${step}', 1, ${tok}`).code, "NOT_AUTHORIZED_SEND");
  assert.equal(ledger(), b2);
});

// ── 정상 완료·반복·후속 ──
test("정상 완료: 단계 completed·자산 연결·근거 소비·계획상 자식(vid·cap)마다 후속 줄 pending + outbox 1 — 손자(post) 0, 예약은 reserved 그대로, 반복은 저장 결과·새 행 0", SKIP, () => {
  const m = newMember(), ctx = authorizedStep(m), asset = readyAsset(m);
  mint(ctx, m, asset.id);
  const before = ledger();
  const r = complete(m, ctx);
  assert.equal(r.ok, true); assert.equal(r.replay, false); assert.equal(r.asset_id, asset.id); assert.equal(r.followups, 2);
  assert.equal(delta(before, ledger()), "0,1,2,0,2,0,0,1,0,0");
  assert.equal(jobView(ctx.job), "img:completed|cap:pending:-,vid:pending:-");
  assert.equal(q(`select result_asset_id || ':' || (completed_at is not null) || ':' || (lease_until is null) from public.aif_job_steps where id = '${ctx.step}';`), `${asset.id}:true:true`);
  assert.equal(q(`select string_agg(cost_status || ':' || amount::numeric(12,2), ',') from public.aif_budget_entries where step_id = '${ctx.step}';`), "reserved:2.00");
  assert.equal(q(`select string_agg(origin_generation || ':' || coalesce(approved_generation::text, '-'), ',') from public.aif_followups where job_id = '${ctx.job}';`), "0:-,0:-");
  const mid = ledger();
  const again = complete(m, ctx);
  assert.equal(again.replay, true); assert.equal(again.asset_id, asset.id);
  assert.equal(complete(m, ctx, { tok: ctx.tok + 1 }).code, "STALE_FENCING");
  assert.equal(ledger(), mid);
});

test("후속: outbox 소비 → E5로 자식 단계 attempt1·queued(스냅샷 금액) 1건·enqueued, 재전달은 E0, 남의 소비는 NOT_FOUND — 자식 완료 전 손자 없음", SKIP, () => {
  const m = newMember(), other = newMember(), ctx = authorizedStep(m);
  mint(ctx, m, readyAsset(m).id); complete(m, ctx);
  const [evCap, evVid] = eventsOf(ctx.job);
  assert.equal(call("consume_outbox", `'${other}', '${evVid}'`).code, "NOT_FOUND");
  const r = call("consume_outbox", `'${m}', '${evVid}'`);
  assert.equal(r.state, "enqueued"); assert.equal(r.already_consumed, false);
  const again = call("consume_outbox", `'${m}', '${evVid}'`);
  assert.equal(again.terminal, true); assert.equal(again.already_consumed, true); assert.equal(again.downstream_step_id, r.downstream_step_id);
  call("consume_outbox", `'${m}', '${evCap}'`);
  assert.equal(jobView(ctx.job), "cap:queued,img:completed,vid:queued|cap:enqueued:-,vid:enqueued:-");
  assert.equal(q(`select string_agg(step_key || '=' || estimated_cost || ':' || attempt, ',' order by step_key) from public.aif_job_steps where job_id = '${ctx.job}' and step_key <> 'img';`), "cap=0.5000:1,vid=3.0000:1");
});

test("정상 반영 조건 미달은 늦은 결과로 미룸(효과 0): 회원 중지(hold) · 작업 취소 · 동의 버전 변경", SKIP, () => {
  const m1 = newMember(), c1 = authorizedStep(m1); mint(c1, m1, readyAsset(m1).id);
  call("member_pause", `'${m1}'`);
  const m2 = newMember(), c2 = authorizedStep(m2); mint(c2, m2, readyAsset(m2).id);
  call("job_cancel", `'${m2}', '${c2.job}'`);
  const m3 = newMember(), c3 = authorizedStep(m3); mint(c3, m3, readyAsset(m3).id);
  q(`update public.aif_member_exec_state set consent_version = 2 where user_id = '${m3}';`);
  const before = ledger();
  for (const [m, c] of [[m1, c1], [m2, c2], [m3, c3]]) assert.equal(complete(m, c).code, "LATE_RESULT_DEFERRED");
  assert.equal(ledger(), before);
});

test("판단: 완료 뒤 중지 → 소비는 blocked_policy(paused) → 재개 뒤 재전달은 blocked_policy(generation) → 이어서 진행·재판단으로 enqueued 정확히 1 / 완료 뒤 취소 → denied(job_cancelled)·자식 0, 재판단은 JOB_CANCELLED", SKIP, () => {
  const m = newMember(), ctx = authorizedStep(m);
  mint(ctx, m, readyAsset(m).id); complete(m, ctx);
  const [, evVid] = eventsOf(ctx.job);
  call("member_pause", `'${m}'`);
  assert.equal(call("consume_outbox", `'${m}', '${evVid}'`).reason, "paused");
  call("member_resume", `'${m}'`);
  assert.equal(call("consume_outbox", `'${m}', '${evVid}'`).reason, "generation");
  const rr = call("job_resume_and_reevaluate", `'${m}', '${ctx.job}', 0`);
  assert.equal(rr.ok, true); assert.equal(rr.reevaluated, 2); assert.equal(rr.enqueued, 2);
  assert.equal(jobView(ctx.job), "cap:queued,img:completed,vid:queued|cap:enqueued:-,vid:enqueued:-");
  assert.equal(call("consume_outbox", `'${m}', '${evVid}'`).terminal, true);
  assert.equal(q(`select count(*) from public.aif_job_steps where job_id = '${ctx.job}' and step_key = 'vid';`), "1");
  const m2 = newMember(), c2 = authorizedStep(m2);
  mint(c2, m2, readyAsset(m2).id); complete(m2, c2);
  call("job_cancel", `'${m2}', '${c2.job}'`);
  const [, ev2] = eventsOf(c2.job);
  const d = call("consume_outbox", `'${m2}', '${ev2}'`);
  assert.equal(d.state, "denied"); assert.equal(d.reason, "job_cancelled");
  assert.equal(call("job_resume_and_reevaluate", `'${m2}', '${c2.job}', 1`).code, "JOB_CANCELLED");
  assert.equal(q(`select count(*) from public.aif_job_steps where job_id = '${c2.job}' and step_key in ('vid','cap');`), "0");
});

test("원자성: 완료 중 outbox 삽입 실패 → 단계·근거·후속 줄 전부 그대로 / 소비 중 자식 단계 삽입 실패 → 소비 표시·후속 줄 상태 그대로, 실패 제거 뒤 정상", SKIP, () => {
  const m = newMember(), ctx = authorizedStep(m);
  mint(ctx, m, readyAsset(m).id);
  const before = ledger();
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin raise exception 'QA_BOOM'; end $f$;
     create trigger qa_boom_outbox before insert on public.aif_outbox for each row execute function public.qa_boom();`);
  const r = run(`set role service_role;\nselect public.aif_w02_complete_step('${m}', '${ctx.step}', 1, ${ctx.tok});`);
  assert.equal(r.ok, false); assert.match(errOf(r), /QA_BOOM/);
  assert.equal(ledger(), before); assert.equal(jobView(ctx.job), "img:running|-");
  q(`drop trigger qa_boom_outbox on public.aif_outbox;`);
  assert.equal(complete(m, ctx).ok, true);
  const [, evVid] = eventsOf(ctx.job);
  const mid = ledger();
  q(`create trigger qa_boom_step before insert on public.aif_job_steps for each row execute function public.qa_boom();`);
  const c = run(`set role service_role;\nselect public.aif_w02_consume_outbox('${m}', '${evVid}');`);
  assert.equal(c.ok, false); assert.match(errOf(c), /QA_BOOM/);
  assert.equal(ledger(), mid);
  q(`drop trigger qa_boom_step on public.aif_job_steps; drop function public.qa_boom();`);
  assert.equal(call("consume_outbox", `'${m}', '${evVid}'`).state, "enqueued");
});

// ── 두 연결(관문 경합) ──
test("두 연결: 같은 완료 두 번 — B는 작업 행에서 A에 막힘, A만 커밋된 시점 후속 2·소비 1, B는 replay·추가 0", SKIP, async () => {
  const m = newMember(), ctx = authorizedStep(m);
  mint(ctx, m, readyAsset(m).id);
  const sql = `select public.aif_w02_complete_step('${m}', '${ctx.step}', 1, ${ctx.tok});`;
  const r = await gatedRace({ aSql: sql, bSql: sql });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.equal(r.blocked, true);
  assert.equal(r.whileBlocked, r.baseline);
  assert.equal(delta(r.baseline, r.afterA), "0,1,2,0,2,0,0,1,0,0");
  assert.equal(r.final, r.afterA);
  assert.equal(firstJson(r.a.out).replay, false); assert.equal(firstJson(r.b.out).replay, true);
});

test("두 연결: 같은 outbox 두 소비자 — A만 커밋된 시점 자식 단계 1·enqueued 1, B는 E0·추가 0", SKIP, async () => {
  const m = newMember(), ctx = authorizedStep(m);
  mint(ctx, m, readyAsset(m).id); complete(m, ctx);
  const [, evVid] = eventsOf(ctx.job);
  const sql = `select public.aif_w02_consume_outbox('${m}', '${evVid}');`;
  const r = await gatedRace({ aSql: sql, bSql: sql });
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.equal(r.blocked, true);
  assert.equal(delta(r.baseline, r.afterA), "0,0,0,1,0,1,1,0,0,0");
  assert.equal(r.final, r.afterA);
  assert.equal(firstJson(r.b.out).terminal, true);
});

test("두 연결 W01 경계: W01 만료가 먼저 자산 잠금을 잡으면 완료는 advisory에서 막힌 뒤 ASSET_NOT_READY(효과 0) / 완료가 먼저면 만료는 막혔다가 완료 뒤 진행", SKIP, async () => {
  const m = newMember();
  const c1 = authorizedStep(m), a1 = readyAsset(m);
  mint(c1, m, a1.id);
  q(`update storage.objects set created_at = now() - interval '40 days' where id = '${a1.obj}';`);
  const r1 = await gatedRace({ aSql: `select public.aif_asset_expire('${a1.id}', '${m}');`, bSql: `select public.aif_w02_complete_step('${m}', '${c1.step}', 1, ${c1.tok});` });
  assert.equal(r1.a.ok, true, r1.a.err); assert.equal(r1.b.ok, true, r1.b.err); assert.equal(r1.blocked, true);
  assert.equal(r1.waitTypes, "advisory", "완료가 W01 advisory 경계에서 기다리지 않았습니다");
  assert.equal(q(`select state from public.aif_assets where id = '${a1.id}';`), "expired");
  assert.equal(firstJson(r1.b.out).code, "ASSET_NOT_READY");
  assert.equal(r1.final, r1.afterA);
  assert.equal(jobView(c1.job), "img:running|-");
  const c2 = authorizedStep(m), a2 = readyAsset(m);
  mint(c2, m, a2.id);
  q(`update storage.objects set created_at = now() - interval '40 days' where id = '${a2.obj}';`);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_complete_step('${m}', '${c2.step}', 1, ${c2.tok});`, bSql: `select public.aif_asset_expire('${a2.id}', '${m}');` });
  assert.equal(r2.a.ok, true, r2.a.err); assert.equal(r2.b.ok, true, r2.b.err); assert.equal(r2.blocked, true);
  assert.equal(r2.waitTypes, "advisory", "W01 만료가 advisory 경계에서 기다리지 않았습니다");
  assert.equal(firstJson(r2.a.out).ok, true);
  assert.equal(jobView(c2.job), "img:completed|cap:pending:-,vid:pending:-");
  // 관찰 기록(W01 보관 정책은 바꾸지 않음): 완료 뒤에 진행된 W01 만료는 W01 규칙대로 자산을 expired·삭제 예약으로 만든다 — 결과 연결은 보관 연장이 아니다.
  //   W01 aif_asset_expire는 만료 때 'expired'를 돌려주고, 삭제 예약 행이 없으면 'cancelled' 상태로 하나 만든다(W01 본문 그대로).
  assert.deepEqual(lines(r2.b.out), ["expired"]);
  assert.equal(q(`select a.state || ':' || coalesce((select d.state from public.aif_asset_deletions d where d.asset_id = a.id), '-') from public.aif_assets a where a.id = '${a2.id}';`), "expired:cancelled");
  assert.deepEqual(lines(r1.a.out), ["expired"]);
  assert.equal(q(`select result_asset_id from public.aif_job_steps where id = '${c2.step}';`), a2.id);
});

// ── 공통 잠금 순서 실측(A2) ──
test("잠금 순서 — 소비: 원천 단계에서 막히면 회원·작업은 이미 잡았고 후속 줄·outbox는 아직 / 후속 줄에서 막히면 원천 단계까지 잡았고 outbox는 아직 / outbox에서 막히면 후속 줄까지 잡음", SKIP, async () => {
  const m = newMember(), ctx = authorizedStep(m);
  mint(ctx, m, readyAsset(m).id); complete(m, ctx);
  const [evCap, evVid] = eventsOf(ctx.job);
  const ids = (ev) => q(`select f.id || '|' || o.id || '|' || f.source_step_id from public.aif_outbox o join public.aif_followups f on f.id = o.followup_id where o.event_key = '${ev}';`).split("|");
  const [fV, oV, src] = ids(evVid);
  const bSql = `select public.aif_w02_consume_outbox('${m}', '${evVid}');`;
  const probes = (f, o) => [["member", "aif_member_exec_state", m], ["job", "aif_jobs", ctx.job], ["source", "aif_job_steps", src], ["followup", "aif_followups", f], ["outbox", "aif_outbox", o]];
  const p1 = await lockOrderProbe({ holdSql: `select 1 from public.aif_job_steps where id = '${src}' for update;`, bSql, probes: probes(fV, oV).filter(([l]) => l !== "source") });
  assert.deepEqual(p1.held, { member: true, job: true, followup: false, outbox: false });
  assert.equal(firstJson(p1.b.out).state, "enqueued");
  const [fC, oC] = ids(evCap);
  const bCap = `select public.aif_w02_consume_outbox('${m}', '${evCap}');`;
  const p2 = await lockOrderProbe({ holdSql: `select 1 from public.aif_followups where id = '${fC}' for update;`, bSql: bCap, probes: probes(fC, oC).filter(([l]) => l !== "followup") });
  assert.deepEqual(p2.held, { member: true, job: true, source: true, outbox: false });
  // outbox에서 막힘: 같은 이벤트를 다시 소비(재전달) — 후속 줄까지 잡은 뒤 outbox에서 대기
  const p3 = await lockOrderProbe({ holdSql: `select 1 from public.aif_outbox where id = '${oC}' for update;`, bSql: bCap, probes: probes(fC, oC).filter(([l]) => l !== "outbox") });
  assert.deepEqual(p3.held, { member: true, job: true, source: true, followup: true });
  assert.equal(firstJson(p3.b.out).terminal, true);
});

test("잠금 순서 — 이어서 진행·재판단: 원천 단계에서 막히면 회원·작업은 이미 잡았고 후속 줄은 아직 / 후속 줄에서 막히면 원천 단계까지 잡음", SKIP, async () => {
  for (const holdAt of ["source", "followup"]) {
    const m = newMember(), ctx = authorizedStep(m);
    mint(ctx, m, readyAsset(m).id); complete(m, ctx);
    call("member_pause", `'${m}'`); call("member_resume", `'${m}'`);
    const fs = lines(q(`select id from public.aif_followups where job_id = '${ctx.job}' order by id;`));
    const src = ctx.step;
    const holdSql = holdAt === "source" ? `select 1 from public.aif_job_steps where id = '${src}' for update;` : `select 1 from public.aif_followups where id = '${fs[0]}' for update;`;
    const probes = [["member", "aif_member_exec_state", m], ["job", "aif_jobs", ctx.job], ...(holdAt === "source" ? [["followup", "aif_followups", fs[0]]] : [["source", "aif_job_steps", src]])];
    const p = await lockOrderProbe({ holdSql, bSql: `select public.aif_w02_job_resume_and_reevaluate('${m}', '${ctx.job}', 0);`, probes });
    if (holdAt === "source") assert.deepEqual(p.held, { member: true, job: true, followup: false });
    else assert.deepEqual(p.held, { member: true, job: true, source: true });
    assert.equal(firstJson(p.b.out).enqueued, 2);
  }
});

test("두 연결 중지↔완료: 중지 먼저 → 완료는 회원 행에서 막힌 뒤 LATE_RESULT_DEFERRED(효과 0) / 완료 먼저 → 중지는 막혔다가 hold 0, 이후 소비는 blocked_policy(paused)", SKIP, async () => {
  const m1 = newMember(), c1 = authorizedStep(m1); mint(c1, m1, readyAsset(m1).id);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_member_pause('${m1}');`, bSql: `select public.aif_w02_complete_step('${m1}', '${c1.step}', 1, ${c1.tok});` });
  assert.equal(r1.blocked, true); assert.equal(r1.b.ok, true, r1.b.err);
  assert.equal(firstJson(r1.b.out).code, "LATE_RESULT_DEFERRED");
  assert.equal(r1.final, r1.afterA);
  const m2 = newMember(), c2 = authorizedStep(m2); mint(c2, m2, readyAsset(m2).id);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_complete_step('${m2}', '${c2.step}', 1, ${c2.tok});`, bSql: `select public.aif_w02_member_pause('${m2}');` });
  assert.equal(r2.blocked, true); assert.equal(r2.b.ok, true, r2.b.err);
  assert.equal(firstJson(r2.b.out).held_steps, 0);
  const [, ev] = eventsOf(c2.job);
  assert.equal(call("consume_outbox", `'${m2}', '${ev}'`).reason, "paused");
});

test("두 연결 취소↔완료: 취소 먼저 → 완료는 작업 행에서 막힌 뒤 LATE_RESULT_DEFERRED(효과 0) / 완료 먼저 → 취소는 막혔다가 진행, 소비는 denied(job_cancelled)·자식 0", SKIP, async () => {
  const m1 = newMember(), c1 = authorizedStep(m1); mint(c1, m1, readyAsset(m1).id);
  const r1 = await gatedRace({ aSql: `select public.aif_w02_job_cancel('${m1}', '${c1.job}');`, bSql: `select public.aif_w02_complete_step('${m1}', '${c1.step}', 1, ${c1.tok});` });
  assert.equal(r1.blocked, true); assert.equal(firstJson(r1.b.out).code, "LATE_RESULT_DEFERRED");
  assert.equal(r1.final, r1.afterA);
  const m2 = newMember(), c2 = authorizedStep(m2); mint(c2, m2, readyAsset(m2).id);
  const r2 = await gatedRace({ aSql: `select public.aif_w02_complete_step('${m2}', '${c2.step}', 1, ${c2.tok});`, bSql: `select public.aif_w02_job_cancel('${m2}', '${c2.job}');` });
  assert.equal(r2.blocked, true); assert.equal(r2.b.ok, true, r2.b.err);
  const [, ev] = eventsOf(c2.job);
  assert.equal(call("consume_outbox", `'${m2}', '${ev}'`).reason, "job_cancelled");
  assert.equal(q(`select count(*) from public.aif_job_steps where job_id = '${c2.job}' and step_key in ('vid','cap');`), "0");
});

test("두 연결 소비↔이어서 진행: 어느 순서든 자식 vid는 정확히 1 — A만 커밋된 시점과 최종 개수로 확인", SKIP, async () => {
  for (const consumeFirst of [true, false]) {
    const m = newMember(), ctx = authorizedStep(m);
    mint(ctx, m, readyAsset(m).id); complete(m, ctx);
    call("member_pause", `'${m}'`); call("member_resume", `'${m}'`);
    const [, evVid] = eventsOf(ctx.job);
    const cs = `select public.aif_w02_consume_outbox('${m}', '${evVid}');`, rs = `select public.aif_w02_job_resume_and_reevaluate('${m}', '${ctx.job}', 0);`;
    const r = await gatedRace(consumeFirst ? { aSql: cs, bSql: rs } : { aSql: rs, bSql: cs });
    assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err); assert.equal(r.blocked, true);
    assert.equal(q(`select count(*) from public.aif_job_steps where job_id = '${ctx.job}' and step_key = 'vid';`), "1", `consumeFirst=${consumeFirst}`);
    assert.equal(jobView(ctx.job), "cap:queued,img:completed,vid:queued|cap:enqueued:-,vid:enqueued:-");
    if (consumeFirst) assert.equal(delta(r.baseline, r.afterA), "0,0,0,0,0,1,0,0,0,0"); // A(소비)는 blocked_policy만
    else assert.equal(delta(r.baseline, r.afterA), "0,0,0,2,0,0,2,0,0,0");             // A(재판단)가 vid·cap 생성
    assert.equal(delta(r.baseline, r.final), consumeFirst ? "0,0,0,2,0,1,2,0,0,0" : "0,0,0,2,0,1,2,0,0,0");
  }
});

// ── 원복 ──
test("U3 원복: U3 행이 있으면 거절 / 트랜잭션 밖이면 LOCK에서 멈춤 / 실행 중 완료가 있으면 즉시 55P03 / U3 행이 걸린 작업만 지우면 다른 U1·U2 행 그대로 두고 U3만 걷어 냄", SKIP, async () => {
  const applied = shape();
  const r = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U3_ROLLBACK_REFUSED: U3 rows exist/);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const m = newMember(), ctx = authorizedStep(m); mint(ctx, m, readyAsset(m).id);
  const inflight = session(`set role service_role;\nbegin;\nselect public.aif_w02_complete_step('${m}', '${ctx.step}', 1, ${ctx.tok});\nselect pg_sleep(2);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and query like '%pg_sleep(2)%' and state = 'active';`, (v) => v === "1", "실행 중 완료");
  const started = Date.now();
  const nowait = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(nowait.ok, false); assert.match(errOf(nowait), /could not obtain lock on relation/); assert.ok(Date.now() - started < 1500);
  assert.equal((await inflight).ok, true);
  assert.equal(shape(), applied);
  // U3 흔적이 있는 작업만 지운다(연쇄로 단계·근거·후속·outbox·예약·재개 기록). 그 밖의 U1·U2 작업은 남긴다.
  const keepM = newMember(), keep = authorizedStep(keepM);
  // 남기는 작업에 U1 재개 기록을 만든다(중지 → 재개 → 이어서 진행)
  call("member_pause", `'${keepM}'`); call("member_resume", `'${keepM}'`);
  assert.equal(call("job_resume", `'${keepM}', '${keep.job}', 0`).changed, true);
  q(`delete from public.aif_jobs where id in (select job_id from public.aif_completion_evidence union select job_id from public.aif_followups union select job_id from public.aif_job_steps where completed_at is not null) and id <> '${keep.job}';`);
  const restSql = `select (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_budget_entries) || '/' || (select count(*) from public.aif_preflights)
    || '|' || (select string_agg(id::text || ':' || status || ':' || fencing_token || ':' || coalesce(hold_reason, '-'), ',' order by id) from public.aif_job_steps)
    || '|' || coalesce((select string_agg(job_id::text || ':' || seq || ':' || generation || ':' || consent_version, ',' order by job_id, seq) from public.aif_job_resumes), '-')
    || '|' || (select string_agg(id::text || ':' || user_id || ':' || kind || ':' || state || ':' || coalesce(object_id::text, '-') || ':' || bytes, ',' order by id) from public.aif_assets)
    || '|' || coalesce((select string_agg(asset_id::text || ':' || state || ':' || path, ',' order by asset_id) from public.aif_asset_deletions), '-');`;
  const rest = q(restSql);
  assert.match(rest.split("|")[2], /:1:/, "남긴 작업의 재개 기록이 없습니다");
  assert.ok(Number(q(`select count(*) from public.aif_assets;`)) > 5 && Number(q(`select count(*) from public.aif_asset_deletions;`)) >= 1, "W01 자산·삭제 행이 비교 대상에 있어야 합니다");
  q(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(shape(), PRE_U3);
  assert.equal(q(restSql), rest, "원복이 U1·U2·W01 행 값을 바꿨습니다");
});
