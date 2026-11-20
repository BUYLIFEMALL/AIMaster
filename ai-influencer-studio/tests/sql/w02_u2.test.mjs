// W02-U2 후보(사전 점검 스냅샷 + 멱등 작업 시작)의 격리 시험 (2026-11-20, CC-SNS-01, Master msg_2b3165319e52, 계약 W00_BASELINE §26-2·26-3).
// 실행: node --test tests/sql/w02_u2.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02u2_20261120만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//       U1 후보(01d35665e 고정)를 먼저 적용한 뒤 U2 후보를 얹는다. 운영·공유 DB 접속 0, 공급자 호출 0.
// ★ 시험 대역: public.aif_projects(id, user_id, revision)는 이 시험의 FIXTURE에만 있다 — 제품 프로젝트 저장 구조는 정하지 않는다.
// ★ 정책 값: 통화 XTS(시험용 코드)·상한·사전 점검 유효 시간·단계별 추정 비용·설정 내용은 모두 시험이 넣는 합성 값이다. 기본값·정규화 규칙을 정하지 않는다.
// ★ 한계: 호출은 PostgREST 없이 역할 바꾸기(service_role)로 한다. 함수는 격리 DB 소유자(postgres)로 돈다. 스냅샷 변조는 postgres 권한으로 트리거를 잠시 끄고 재현한다.
//   두 연결 시험은 application_name(u1_a·u1_b)으로 접속을 식별하고, u1_b의 pg_blocking_pids에 u1_a가 있음으로 대기를 증명한다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02u2_20261120";
const lf = (t) => t.replace(/\r\n/g, "\n");
const U1 = lf(readFileSync(join(HERE, "candidates", "aif_w02_u1_candidate.sql"), "utf8"));
const U1_ROLLBACK = lf(readFileSync(join(HERE, "candidates", "aif_w02_u1_rollback.sql"), "utf8"));
const CANDIDATE = lf(readFileSync(join(HERE, "candidates", "aif_w02_u2_candidate.sql"), "utf8"));
const ROLLBACK = lf(readFileSync(join(HERE, "candidates", "aif_w02_u2_rollback.sql"), "utf8"));
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("U2 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

const FIXTURE = `
create schema if not exists auth;
grant usage on schema public, auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text);
create table public.aif_projects (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), revision integer not null default 1);`;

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

let seq = 0;
const uid = () => `00000000-0000-4000-8000-${(++seq).toString(16).padStart(12, "0")}`;
function newMember({ limit = 100, currency = "XTS" } = {}) {
  const id = uid();
  q(`insert into auth.users (id, email) values ('${id}', 'u${seq}@example.test');
     insert into public.aif_member_exec_state (user_id, consent_version) values ('${id}', 1);`);
  if (limit !== null) q(`insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${id}', '${currency}', ${limit}, 'Etc/UTC');`);
  return id;
}
const newProject = (u) => q(`insert into public.aif_projects (user_id) values ('${u}') returning id;`);
const PLAN = `[{"step_key": "img", "estimated_cost": 2}, {"step_key": "vid", "estimated_cost": 3.5}]`;
const lit = (v) => (v === null ? "null" : `'${v}'`);
const call = (name, args) => JSON.parse(lastLine(q(`set role service_role;\nselect public.aif_w02_${name}(${args});`)));
const preflight = (u, p, { settings = `{"style": "photo", "ratio": "9:16"}`, planned = PLAN, currency = "XTS", ttl = 600 } = {}) =>
  call("preflight", `${lit(u)}, ${lit(p)}, ${settings === null ? "null" : `'${settings}'::jsonb`}, ${planned === null ? "null" : `'${planned}'::jsonb`}, ${lit(currency)}, ${ttl === null ? "null" : ttl}`);
const start = (u, p, pf, key) => call("start", `${lit(u)}, ${lit(p)}, ${lit(pf)}, ${lit(key)}`);
const counts = () => q(`select (select count(*) from public.aif_preflights) || '/' || (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_budget_entries);`);
const jobSteps = (job) => q(`select coalesce(string_agg(step_key || ':' || attempt || ':' || status || ':' || estimated_cost::numeric(12,2), ',' order by step_key), '-') from public.aif_job_steps where job_id = '${job}';`);
const waitingLocks = () => Number(q(`select count(*) from pg_stat_activity where datname = '${DB}' and state = 'active' and wait_event_type = 'Lock';`));
async function overlap(sqlA, sqlB, { end = "commit", sleepS = 1.5, gapMs = 300, roleA = "service_role", roleB = "service_role" } = {}) {
  const asRole = (r) => (r === "postgres" ? "" : `set role ${r};\n`);
  const a = session(`set application_name = 'u1_a';\n${asRole(roleA)}begin;\n${sqlA}\nselect pg_sleep(${sleepS});\n${end};`);
  await wait(gapMs);
  const b = session(`set application_name = 'u1_b';\n${asRole(roleB)}${sqlB}`);
  await wait(400);
  const waiting = waitingLocks();
  const ev = q(`select (select count(*) from pg_stat_activity b, pg_stat_activity a
      where b.datname = '${DB}' and a.datname = '${DB}' and b.application_name = 'u1_b' and a.application_name = 'u1_a' and a.pid = any(pg_blocking_pids(b.pid)))
    || '|' || coalesce((select string_agg(distinct l.relation::regclass::text, ',') from pg_locks l join pg_stat_activity b on b.pid = l.pid
      where b.datname = '${DB}' and b.application_name = 'u1_b' and l.locktype = 'tuple'), '-');`).split("|");
  return { a: await a, b: await b, waiting, blockedByA: Number(ev[0]) >= 1, tupleOn: ev[1] };
}
async function pollTrue(sql, label, ms = 8000) {
  const until = Date.now() + ms;
  for (;;) { if (q(sql) === "t") return; if (Date.now() > until) throw new Error(`확인 지점 시간 초과: ${label}`); await wait(50); }
}
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(attname, ',' order by attnum) from pg_attribute where attrelid = to_regclass('public.aif_jobs') and attnum > 0 and not attisdropped), '-')
  || '|' || coalesce((select string_agg(conname, ',' order by conname) from pg_constraint where conrelid = to_regclass('public.aif_jobs')), '-');`);

let createdOid = null, BEFORE_SHAPE = null, U1_SHAPE = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(FIXTURE);
  BEFORE_SHAPE = shape();
  q(`begin;\n${U1}\ncommit;`);
  U1_SHAPE = shape();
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
test("적용 전: U2 원복은 「적용돼 있지 않다」며 멈춘다", SKIP, () => {
  const r = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U2_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), U1_SHAPE);
});

test("적용: U1 위에 한 트랜잭션으로 성공 — 스냅샷 표 RLS 켬·정책 0·API 역할 표 권한 0, 공개 함수 2개는 service_role만, 내부 3개는 실행 권한 0", SKIP, () => {
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select relrowsecurity from pg_class where oid = 'public.aif_preflights'::regclass;`), "t");
  assert.equal(q(`select count(*) from pg_policies where tablename = 'aif_preflights';`), "0");
  assert.equal(q(`select count(*) from unnest(array['anon','authenticated','service_role']) r where has_table_privilege(r, 'public.aif_preflights', 'select') or has_table_privilege(r, 'public.aif_preflights', 'insert') or has_table_privilege(r, 'public.aif_preflights', 'update');`), "0");
  assert.equal(q(`select string_agg(proname || ':' || has_function_privilege('anon', p.oid, 'execute') || has_function_privilege('authenticated', p.oid, 'execute') || has_function_privilege('service_role', p.oid, 'execute'), ',' order by proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname in ('aif_w02_preflight','aif_w02_start','aif_w02_snapshot_hash','aif_w02_planned_ok','aif_w02_preflight_immutable');`),
    "aif_w02_planned_ok:falsefalsefalse,aif_w02_preflight:falsefalsetrue,aif_w02_preflight_immutable:falsefalsefalse,aif_w02_snapshot_hash:falsefalsefalse,aif_w02_start:falsefalsetrue");
});

// ── 입력 모양 ──
test("입력 모양·NULL: 잘못된 설정·계획·통화·유효 시간·키는 INVALID_INPUT, 행 0", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const before = counts();
  const bad = [
    { settings: null }, { planned: null }, { currency: null }, { ttl: null },
    { settings: `[1, 2]` }, { settings: `"text"` },
    { planned: `[]` }, { planned: `{"step_key": "a", "estimated_cost": 1}` },
    { planned: `[{"step_key": "a"}]` }, { planned: `[{"step_key": "a", "estimated_cost": 1, "extra": 1}]` },
    { planned: `[{"step_key": "", "estimated_cost": 1}]` }, { planned: `[{"step_key": 7, "estimated_cost": 1}]` },
    { planned: `[{"step_key": "a", "estimated_cost": "1"}]` }, { planned: `[{"step_key": "a", "estimated_cost": -1}]` },
    { planned: `[{"step_key": "a", "estimated_cost": 1000001}]` },
    { planned: `[{"step_key": "a", "estimated_cost": 0.12345}]` }, { planned: `[{"step_key": "a", "estimated_cost": 1.00001}]` },
    { planned: `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "a", "estimated_cost": 2}]` },
    { planned: JSON.stringify(Array.from({ length: 51 }, (_, i) => ({ step_key: `s${i}`, estimated_cost: 1 }))) },
    { currency: "xts" }, { currency: "XT" }, { ttl: 0 }, { ttl: 3601 },
    { settings: JSON.stringify({ big: "x".repeat(17000) }) },
  ];
  for (const b of bad) assert.equal(preflight(m, p, b).code, "INVALID_INPUT", JSON.stringify(b).slice(0, 80));
  assert.equal(call("preflight", `null, ${lit(p)}, '{}'::jsonb, '${PLAN}'::jsonb, 'XTS', 60`).code, "INVALID_INPUT");
  assert.equal(call("preflight", `${lit(m)}, null, '{}'::jsonb, '${PLAN}'::jsonb, 'XTS', 60`).code, "INVALID_INPUT");
  const pf = preflight(m, p).preflight_id;
  for (const [u, pr, f, k] of [[null, p, pf, "key-0001"], [m, null, pf, "key-0001"], [m, p, null, "key-0001"], [m, p, pf, null], [m, p, pf, "short"], [m, p, pf, "k".repeat(201)]])
    assert.equal(start(u, pr, f, k).code, "INVALID_INPUT");
  assert.equal(counts(), before.replace(/^(\d+)/, (n) => String(Number(n) + 1)));
});

// ── 사전 점검 ──
test("사전 점검 거절: 남의 프로젝트·없는 프로젝트·실행 정책 행 없음 NOT_FOUND, 중지 AUTOMATION_PAUSED, 동의 철회 CONSENT, 상한 없음·통화 다름 — 모두 행 0", SKIP, () => {
  const a = newMember(), b = newMember(), pa = newProject(a);
  const before = counts();
  assert.equal(preflight(b, pa).code, "NOT_FOUND");
  assert.equal(preflight(a, uid()).code, "NOT_FOUND");
  const ghost = uid(); q(`insert into auth.users (id) values ('${ghost}');`);
  assert.equal(preflight(ghost, newProject(ghost)).code, "NOT_FOUND");
  const paused = newMember(); call("member_pause", `'${paused}'`);
  assert.equal(preflight(paused, newProject(paused)).code, "AUTOMATION_PAUSED");
  const revoked = newMember(); q(`update public.aif_member_exec_state set consent_revoked_at = now() where user_id = '${revoked}';`);
  assert.equal(preflight(revoked, newProject(revoked)).code, "CONSENT");
  const noLimit = newMember({ limit: null });
  assert.equal(preflight(noLimit, newProject(noLimit)).code, "BUDGET_LIMIT_MISSING");
  const usd = newMember({ currency: "XXX" });
  assert.equal(preflight(usd, newProject(usd)).code, "CURRENCY_MISMATCH");
  assert.equal(counts(), before);
});

test("사전 점검 성공: 스냅샷 = 입력 + 지금 소유·revision·동의·세대, 합계는 서버 계산, 해시는 저장값으로 서버가 계산(독립 재계산과 일치), 저장 뒤 수정 불가", SKIP, () => {
  const m = newMember(), p = newProject(m);
  q(`update public.aif_projects set revision = 7 where id = '${p}';`);
  q(`update public.aif_member_exec_state set consent_version = 3, pause_generation = 4 where user_id = '${m}';`);
  const r = preflight(m, p, { settings: `{"ratio": "9:16", "style": "photo"}`, ttl: 120 });
  assert.equal(r.ok, true); assert.equal(r.project_revision, 7); assert.equal(Number(r.est_total), 5.5);
  const row = q(`select user_id || '|' || project_id || '|' || project_revision || '|' || settings::text || '|' || (planned_steps = '${PLAN}'::jsonb) || '|' || currency || '|' || est_total::numeric(12,2)
    || '|' || consent_version || '|' || pause_generation || '|' || (expires_at > clock_timestamp() + interval '100 seconds' and expires_at <= clock_timestamp() + interval '120 seconds')
    from public.aif_preflights where id = '${r.preflight_id}';`);
  assert.equal(row, `${m}|${p}|7|{"ratio": "9:16", "style": "photo"}|true|XTS|5.50|3|4|true`);
  const independent = q(`select encode(sha256(convert_to(jsonb_build_object(
      'user_id', user_id, 'project_id', project_id, 'project_revision', project_revision, 'settings', settings, 'planned_steps', planned_steps,
      'currency', currency, 'est_total', est_total, 'consent_version', consent_version, 'pause_generation', pause_generation,
      'expires_at', to_char(expires_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text, 'UTF8')), 'hex') = snapshot_hash and snapshot_hash = '${r.snapshot_hash}'
    from public.aif_preflights where id = '${r.preflight_id}';`);
  assert.equal(independent, "t");
  const upd = run(`update public.aif_preflights set est_total = 0 where id = '${r.preflight_id}';`);
  assert.equal(upd.ok, false); assert.match(errOf(upd), /AIF_PREFLIGHT_IMMUTABLE/);
  // 설정 키 순서가 달라도 저장 문자열은 같다(jsonb 정규화)
  const r2 = preflight(m, p, { settings: `{"style": "photo", "ratio": "9:16"}`, ttl: 120 });
  assert.equal(q(`select (select settings::text from public.aif_preflights where id = '${r.preflight_id}') = (select settings::text from public.aif_preflights where id = '${r2.preflight_id}');`), "t");
});

// ── 금액·통화 일관성(A2) ──
test("금액 일관성: 소수 넷째 자리 값은 그대로 — 해시된 계획 = 표시 합계 = 삽입된 단계 금액(반올림 0)", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const planned = `[{"step_key": "a", "estimated_cost": 1.2345}, {"step_key": "b", "estimated_cost": 0.0001}, {"step_key": "c", "estimated_cost": 7}]`;
  const pf = preflight(m, p, { planned });
  assert.equal(pf.ok, true); assert.equal(Number(pf.est_total), 8.2346);
  const r = start(m, p, pf.preflight_id, "money-key-001");
  assert.equal(q(`select string_agg(step_key || '=' || estimated_cost::text, ',' order by step_key) from public.aif_job_steps where job_id = '${r.job_id}';`), "a=1.2345,b=0.0001,c=7.0000");
  assert.equal(q(`select (select sum(estimated_cost) from public.aif_job_steps where job_id = '${r.job_id}') = est_total
      and est_total = (select sum((e->>'estimated_cost')::numeric) from jsonb_array_elements(planned_steps) e)
      and not exists (select 1 from jsonb_array_elements(planned_steps) e join public.aif_job_steps s on s.job_id = '${r.job_id}' and s.step_key = e->>'step_key' where s.estimated_cost <> (e->>'estimated_cost')::numeric)
    from public.aif_preflights where id = '${pf.preflight_id}';`), "t");
});

test("새 시작의 통화 재확인: 상한 행 통화가 바뀌면 CURRENCY_CHANGED, 상한 행이 없으면 BUDGET_LIMIT_MISSING — 작업·단계 0 / 같은 키·같은 스냅샷 반복은 이 확인 없이 같은 job_id", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const f1 = preflight(m, p), f2 = preflight(m, p);
  const before = counts();
  q(`update public.aif_budget_limits set currency = 'XXX' where user_id = '${m}';`);
  assert.equal(start(m, p, f1.preflight_id, "cur-key-0001").code, "CURRENCY_CHANGED");
  q(`delete from public.aif_budget_limits where user_id = '${m}';`);
  assert.equal(start(m, p, f1.preflight_id, "cur-key-0001").code, "BUDGET_LIMIT_MISSING");
  assert.equal(counts(), before);
  q(`insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${m}', 'XTS', 100, 'Etc/UTC');`);
  const r = start(m, p, f1.preflight_id, "cur-key-0001");
  assert.equal(r.ok, true); assert.equal(r.replay, false);
  q(`update public.aif_budget_limits set currency = 'XXX' where user_id = '${m}';`);
  const again = start(m, p, f1.preflight_id, "cur-key-0001");
  assert.equal(again.replay, true); assert.equal(again.job_id, r.job_id);
  assert.equal(start(m, p, f2.preflight_id, "cur-key-0002").code, "CURRENCY_CHANGED");
});

test("두 연결 통화 경합: 앞 연결이 상한 통화를 바꾸는 중이면 새 시작은 예산 상한 행에서 기다린 뒤 CURRENCY_CHANGED — 작업·단계 0", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p);
  const before = counts();
  const s = await overlap(`update public.aif_budget_limits set currency = 'XXX' where user_id = '${m}';`,
    `select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'cur-race-0001');`, { roleA: "postgres" });
  assert.equal(s.a.ok, true, s.a.err); assert.equal(s.b.ok, true, s.b.err);
  assert.equal(s.blockedByA, true); assert.equal(s.tupleOn, "aif_budget_limits"); assert.ok(s.b.ms >= 900, `${s.b.ms}ms`);
  assert.equal(firstJson(s.b.out).code, "CURRENCY_CHANGED");
  assert.equal(counts(), before);
});

test("두 연결: 같은 스냅샷·다른 키 동시 시작 — 뒤 연결은 스냅샷 유일 키에서 앞 연결에 막혀 기다린 뒤 PREFLIGHT_USED, 작업 1", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p);
  const s = await overlap(`select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'same-pf-key-1');`,
    `select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'same-pf-key-2');`);
  assert.equal(s.a.ok, true, s.a.err); assert.equal(s.b.ok, true, s.b.err);
  assert.equal(s.blockedByA, true); assert.ok(s.b.ms >= 900, `${s.b.ms}ms`);
  assert.equal(firstJson(s.a.out).ok, true);
  assert.equal(firstJson(s.b.out).code, "PREFLIGHT_USED");
  assert.equal(q(`select count(*) || ':' || min(idempotency_key) from public.aif_jobs where preflight_id = '${pf.preflight_id}';`), "1:same-pf-key-1");
});

// ── 시작 ──
test("시작 성공: 작업 1행(스냅샷 통화·동의·세대·해시·preflight·키) + 계획 단계마다 attempt 1·queued 행 — U1 claim으로 바로 잡힘", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const pf = preflight(m, p);
  const r = start(m, p, pf.preflight_id, "start-key-0001");
  assert.equal(r.ok, true); assert.equal(r.replay, false); assert.equal(r.steps, 2);
  assert.equal(q(`select user_id || '|' || currency || '|' || snapshot_generation || '|' || snapshot_consent_version || '|' || project_id || '|' || preflight_id || '|' || idempotency_key || '|' || snapshot_hash
    from public.aif_jobs where id = '${r.job_id}';`), `${m}|XTS|0|1|${p}|${pf.preflight_id}|start-key-0001|${pf.snapshot_hash}`);
  assert.equal(jobSteps(r.job_id), "img:1:queued:2.00,vid:1:queued:3.50");
  const s = q(`select id from public.aif_job_steps where job_id = '${r.job_id}' and step_key = 'img';`);
  const c = call("claim", `'${m}', '${s}', 'server', 60`);
  assert.equal(c.ok, true);
  assert.equal(q(`select cost_status || ':' || amount::numeric(12,2) from public.aif_budget_entries where step_id = '${s}';`), "reserved:2.00");
});

test("멱등: 같은 키·같은 preflight 반복은 같은 job_id(새 행 0) — 스냅샷 만료·프로젝트 revision 변경 뒤에도(T5b), 다른 preflight면 IDEMPOTENCY_CONFLICT(T5c)", SKIP, async () => {
  const m = newMember(), p = newProject(m);
  const pf = preflight(m, p, { ttl: 1 });
  const r = start(m, p, pf.preflight_id, "idem-key-0001");
  assert.equal(r.ok, true);
  const before = counts();
  const again = start(m, p, pf.preflight_id, "idem-key-0001");
  assert.equal(again.job_id, r.job_id); assert.equal(again.replay, true);
  await pollTrue(`select expires_at < clock_timestamp() from public.aif_preflights where id = '${pf.preflight_id}';`, "스냅샷 만료");
  q(`update public.aif_projects set revision = revision + 1 where id = '${p}';`);
  const late = start(m, p, pf.preflight_id, "idem-key-0001");
  assert.equal(late.job_id, r.job_id); assert.equal(late.replay, true);
  const pf2 = preflight(m, p);
  assert.equal(start(m, p, pf2.preflight_id, "idem-key-0001").code, "IDEMPOTENCY_CONFLICT");
  assert.equal(counts(), before.replace(/^(\d+)/, (n) => String(Number(n) + 1)));
});

test("범위: 같은 키라도 다른 프로젝트는 별개 작업, 다른 회원은 남의 프로젝트에 NOT_FOUND, 남의·다른 프로젝트 스냅샷은 PREFLIGHT_NOT_FOUND, 한 스냅샷은 작업 하나(PREFLIGHT_USED)", SKIP, () => {
  const a = newMember(), b = newMember(), p1 = newProject(a), p2 = newProject(a), pb = newProject(b);
  const f1 = preflight(a, p1), f2 = preflight(a, p2), fb = preflight(b, pb);
  const j1 = start(a, p1, f1.preflight_id, "scope-key-001"), j2 = start(a, p2, f2.preflight_id, "scope-key-001");
  assert.equal(j1.ok, true); assert.equal(j2.ok, true); assert.notEqual(j1.job_id, j2.job_id);
  const before = counts();
  assert.equal(start(b, p1, f1.preflight_id, "scope-key-001").code, "NOT_FOUND");
  assert.equal(start(b, p1, fb.preflight_id, "scope-key-009").code, "NOT_FOUND");
  assert.equal(start(a, p1, fb.preflight_id, "scope-key-002").code, "PREFLIGHT_NOT_FOUND");
  assert.equal(start(a, p1, f2.preflight_id, "scope-key-003").code, "PREFLIGHT_NOT_FOUND");
  assert.equal(start(a, p1, f1.preflight_id, "scope-key-004").code, "PREFLIGHT_USED");
  assert.equal(counts(), before);
  const jb = start(b, pb, fb.preflight_id, "scope-key-001");
  assert.equal(jb.ok, true); assert.notEqual(jb.job_id, j1.job_id);
});

test("새 시작 거절(작업 없음): 만료·revision 변경·중지·동의 변경·중지 뒤 재개(세대)·스냅샷 변조 — 모두 무변경", SKIP, async () => {
  const before0 = counts();
  const e = newMember(), pe = newProject(e), fe = preflight(e, pe, { ttl: 1 });
  await pollTrue(`select expires_at < clock_timestamp() from public.aif_preflights where id = '${fe.preflight_id}';`, "스냅샷 만료");
  assert.equal(start(e, pe, fe.preflight_id, "rej-key-0001").code, "PREFLIGHT_EXPIRED");
  const r = newMember(), pr = newProject(r), fr = preflight(r, pr);
  q(`update public.aif_projects set revision = revision + 1 where id = '${pr}';`);
  assert.equal(start(r, pr, fr.preflight_id, "rej-key-0002").code, "REVISION_CONFLICT");
  const pz = newMember(), pp = newProject(pz), fp = preflight(pz, pp);
  call("member_pause", `'${pz}'`);
  assert.equal(start(pz, pp, fp.preflight_id, "rej-key-0003").code, "AUTOMATION_PAUSED");
  call("member_resume", `'${pz}'`);
  assert.equal(start(pz, pp, fp.preflight_id, "rej-key-0004").code, "GENERATION");
  const c = newMember(), pc = newProject(c), fc = preflight(c, pc);
  q(`update public.aif_member_exec_state set consent_version = 2 where user_id = '${c}';`);
  assert.equal(start(c, pc, fc.preflight_id, "rej-key-0005").code, "CONSENT");
  const t = newMember(), pt = newProject(t), ft = preflight(t, pt);
  q(`alter table public.aif_preflights disable trigger aif_preflights_immutable;
     update public.aif_preflights set settings = '{"style": "tampered"}' where id = '${ft.preflight_id}';
     alter table public.aif_preflights enable trigger aif_preflights_immutable;`);
  assert.equal(start(t, pt, ft.preflight_id, "rej-key-0006").code, "SNAPSHOT_INTEGRITY");
  assert.equal(q(`select count(*) from public.aif_jobs where preflight_id in ('${fe.preflight_id}', '${fr.preflight_id}', '${fp.preflight_id}', '${fc.preflight_id}', '${ft.preflight_id}');`), "0");
  assert.equal(counts().split("/").slice(1).join("/"), before0.split("/").slice(1).join("/"));
});

test("원자성: 단계 삽입이 실패하면 작업 행도 남지 않는다 — 같은 키로 다시 시작하면 처음부터 성공", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const planned = `[{"step_key": "ok", "estimated_cost": 1}, {"step_key": "boom", "estimated_cost": 1}]`;
  const pf = preflight(m, p, { planned });
  const before = counts();
  q(`create function public.qa_boom() returns trigger language plpgsql as $f$ begin if new.step_key = 'boom' then raise exception 'QA_BOOM'; end if; return new; end $f$;
     create trigger qa_boom before insert on public.aif_job_steps for each row execute function public.qa_boom();`);
  const r = run(`set role service_role;\nselect public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'atom-key-0001');`);
  assert.equal(r.ok, false); assert.match(errOf(r), /QA_BOOM/);
  assert.equal(counts(), before);
  q(`drop trigger qa_boom on public.aif_job_steps; drop function public.qa_boom();`);
  const ok = start(m, p, pf.preflight_id, "atom-key-0001");
  assert.equal(ok.ok, true); assert.equal(ok.replay, false);
  assert.equal(jobSteps(ok.job_id), "boom:1:queued:1.00,ok:1:queued:1.00");
});

// ── 두 연결 ──
test("두 연결: 같은 키 동시 시작 — 뒤 연결은 유일 키에서 앞 연결에 막혀 기다린 뒤 재조회로 같은 job_id(replay), 작업 1·단계 2", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p);
  const before = counts();
  const { a, b, waiting, blockedByA } = await overlap(`select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'race-key-0001');`,
    `select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'race-key-0001');`);
  assert.equal(a.ok, true, a.err); assert.equal(b.ok, true, b.err);
  assert.ok(waiting >= 1, `잠금 대기 증거 없음(${waiting})`); assert.equal(blockedByA, true); assert.ok(b.ms >= 900, `${b.ms}ms`);
  const ra = firstJson(a.out), rb = firstJson(b.out);
  assert.equal(ra.replay, false); assert.equal(rb.replay, true); assert.equal(rb.job_id, ra.job_id);
  assert.equal(q(`select count(*) from public.aif_jobs where project_id = '${p}';`), "1");
  assert.equal(jobSteps(ra.job_id), "img:1:queued:2.00,vid:1:queued:3.50");
  const [pfN, jN, sN] = before.split("/").map(Number);
  assert.equal(counts().split("/").slice(0, 3).join("/"), `${pfN}/${jN + 1}/${sN + 2}`);
});

test("두 연결: 같은 키·다른 preflight 동시 시작 — 뒤 연결은 기다린 뒤 IDEMPOTENCY_CONFLICT, 작업 1", SKIP, async () => {
  const m = newMember(), p = newProject(m), f1 = preflight(m, p), f2 = preflight(m, p);
  const { a, b, blockedByA } = await overlap(`select public.aif_w02_start('${m}', '${p}', '${f1.preflight_id}', 'race-key-0002');`,
    `select public.aif_w02_start('${m}', '${p}', '${f2.preflight_id}', 'race-key-0002');`);
  assert.equal(a.ok, true, a.err); assert.equal(b.ok, true, b.err); assert.equal(blockedByA, true);
  assert.equal(firstJson(a.out).ok, true); assert.equal(firstJson(b.out).code, "IDEMPOTENCY_CONFLICT");
  assert.equal(q(`select count(*) from public.aif_jobs where project_id = '${p}';`), "1");
});

test("두 연결 revision: 앞 연결이 revision을 올리는 중이면 시작은 프로젝트 행에서 기다린 뒤 REVISION_CONFLICT(작업 0) / 사전 점검은 기다린 뒤 새 revision으로 기록", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p);
  const s1 = await overlap(`update public.aif_projects set revision = revision + 1 where id = '${p}';`,
    `select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'rev-key-0001');`, { roleA: "postgres" });
  assert.equal(s1.a.ok, true, s1.a.err); assert.equal(s1.b.ok, true, s1.b.err);
  assert.equal(s1.blockedByA, true); assert.equal(s1.tupleOn, "aif_projects");
  assert.equal(firstJson(s1.b.out).code, "REVISION_CONFLICT");
  assert.equal(q(`select count(*) from public.aif_jobs where project_id = '${p}';`), "0");
  const s2 = await overlap(`update public.aif_projects set revision = revision + 1 where id = '${p}';`,
    `select public.aif_w02_preflight('${m}', '${p}', '{}'::jsonb, '${PLAN}'::jsonb, 'XTS', 600);`, { roleA: "postgres" });
  assert.equal(s2.b.ok, true, s2.b.err); assert.equal(s2.blockedByA, true); assert.equal(s2.tupleOn, "aif_projects");
  assert.equal(firstJson(s2.b.out).project_revision, 3);
});

test("두 연결 revision(반대 순서): 시작이 먼저 프로젝트 행을 잡으면 revision 변경은 기다리고, 작업은 그 시점 스냅샷으로 1건 — 이후 반복은 같은 job_id", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p);
  const s = await overlap(`select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'rev-key-0002');`,
    `update public.aif_projects set revision = revision + 1 where id = '${p}';`, { roleB: "postgres" });
  assert.equal(s.a.ok, true, s.a.err); assert.equal(s.b.ok, true, s.b.err); assert.equal(s.blockedByA, true); assert.equal(s.tupleOn, "aif_projects");
  const job = firstJson(s.a.out).job_id;
  assert.equal(q(`select revision from public.aif_projects where id = '${p}';`), "2");
  assert.equal(start(m, p, pf.preflight_id, "rev-key-0002").job_id, job);
});

test("두 연결 중지↔시작: 중지가 먼저면 시작은 회원 행에서 기다린 뒤 AUTOMATION_PAUSED(작업 0) / 시작이 먼저면 중지는 기다리고 작업은 생기되 claim은 PAUSED", SKIP, async () => {
  const a = newMember(), pa = newProject(a), fa = preflight(a, pa);
  const s1 = await overlap(`select public.aif_w02_member_pause('${a}');`, `select public.aif_w02_start('${a}', '${pa}', '${fa.preflight_id}', 'pause-key-001');`);
  assert.equal(s1.b.ok, true, s1.b.err); assert.equal(s1.blockedByA, true); assert.equal(s1.tupleOn, "aif_member_exec_state");
  assert.equal(firstJson(s1.b.out).code, "AUTOMATION_PAUSED");
  assert.equal(q(`select count(*) from public.aif_jobs where project_id = '${pa}';`), "0");
  const b = newMember(), pb = newProject(b), fb = preflight(b, pb);
  const s2 = await overlap(`select public.aif_w02_start('${b}', '${pb}', '${fb.preflight_id}', 'pause-key-002');`, `select public.aif_w02_member_pause('${b}');`);
  assert.equal(s2.a.ok, true, s2.a.err); assert.equal(s2.b.ok, true, s2.b.err); assert.equal(s2.blockedByA, true); assert.equal(s2.tupleOn, "aif_member_exec_state");
  const job = firstJson(s2.a.out).job_id;
  assert.equal(firstJson(s2.b.out).paused_steps, 0);
  const step = q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`);
  assert.equal(call("claim", `'${b}', '${step}', 'server', 60`).code, "PAUSED");
});

// ── 만료 경계(A3) — DB 시각 기준 확인 지점 ──
// A(postgres)는 잠금 SQL 실행 뒤 DB 시각이 boundary+300ms를 넘을 때까지 DB 안에서 기다렸다가 해제 시각을 출력하고 커밋한다.
// 감시: (1) A가 잠금을 잡고 대기 루프(u1_barrier)에 들어갔는지 (2) B가 A에 막혀 기다리는 순간의 DB 시각·B query_start가 경계 전인지 (3) A 해제 시각이 경계 뒤인지.
async function poll(sql, ok, label, ms = 8000) {
  const until = Date.now() + ms;
  for (;;) { const v = q(sql); if (ok(v)) return v; if (Date.now() > until) throw new Error(`확인 지점 시간 초과: ${label} (${v})`); await wait(50); }
}
async function boundaryRace({ lockSql, boundary, bSql, expectBlocked = true }) {
  const a = session(`set application_name = 'u1_a';\nbegin;\n${lockSql}\nselect 'locked';\n/* u1_barrier */ do $b$ begin while clock_timestamp() <= '${boundary}'::timestamptz + interval '300 milliseconds' loop perform pg_sleep(0.02); end loop; end $b$;\nselect 'released|' || to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US');\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u1_a' and state = 'active' and query like '%u1_barrier%';`, (v) => v === "1", "A 잠금·대기 진입");
  const b = session(`set application_name = 'u1_b';\nset role service_role;\n${bSql}`);
  let blocked = false, waitBefore = false, startBefore = false;
  if (expectBlocked) {
    const seen = await poll(`select coalesce((select (a.pid = any(pg_blocking_pids(b.pid)))::text || '|' || (clock_timestamp() < '${boundary}'::timestamptz)::text || '|' || (b.query_start < '${boundary}'::timestamptz)::text
        from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}' and b.application_name = 'u1_b' and a.application_name = 'u1_a' and b.wait_event_type = 'Lock'), 'none');`,
      (v) => v.startsWith("true|"), "B가 A에 막혀 대기");
    [blocked, waitBefore, startBefore] = seen.split("|").map((x) => x === "true");
  }
  const rb = await b, ra = await a;
  const rel = lines(ra.out).find((l) => l.startsWith("released|"));
  const releasedAfter = rel ? q(`select ('${rel.slice(9)}'::timestamp at time zone 'UTC') > '${boundary}'::timestamptz;`) === "t" : false;
  return { a: ra, b: rb, blocked, waitBefore, startBefore, releasedAfter };
}
const assertBoundary = (r) => {
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err);
  assert.equal(r.blocked, true, "B가 A에 막힌 것을 보지 못했습니다");
  assert.equal(r.startBefore, true, "B의 호출이 경계 뒤에 시작됐습니다");
  assert.equal(r.waitBefore, true, "B의 대기를 경계 뒤에야 보았습니다");
  assert.equal(r.releasedAfter, true, "A가 경계 전에 잠금을 풀었습니다");
};
const expiresAt = (pf) => q(`select expires_at from public.aif_preflights where id = '${pf}';`);

test("경계 — 새 시작 만료: 통화가 그대로인 상한 행 잠금을 B가 만료 전에 기다리기 시작하고, A가 만료 뒤에 풀면 B는 PREFLIGHT_EXPIRED — 작업·단계 쓰기 0", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p, { ttl: 3 });
  const before = counts();
  const r = await boundaryRace({ lockSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;`, boundary: expiresAt(pf.preflight_id),
    bSql: `select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'exp-key-00001');` });
  assertBoundary(r);
  assert.equal(firstJson(r.b.out).code, "PREFLIGHT_EXPIRED");
  assert.equal(q(`select currency from public.aif_budget_limits where user_id = '${m}';`), "XTS");
  assert.equal(counts(), before);
});

test("경계 — 대기 중 같은 범위 작업이 커밋되면 반복 응답이 만료보다 먼저: 같은 스냅샷이면 A의 job_id(replay), 다른 스냅샷이면 IDEMPOTENCY_CONFLICT — 작업 1", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p, { ttl: 3 });
  const r = await boundaryRace({
    lockSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;\nselect public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'edge-key-0001');`,
    boundary: expiresAt(pf.preflight_id), bSql: `select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'edge-key-0001');` });
  assertBoundary(r);
  const aJob = firstJson(r.a.out).job_id;
  const rb = firstJson(r.b.out);
  assert.equal(rb.replay, true); assert.equal(rb.job_id, aJob);
  // 두 번째: 아직 유효한 새 스냅샷 둘(A용·B용) — B는 상한 행을 기다리는 동안 A의 같은 키 작업이 커밋됨을 보고 충돌로 답한다
  const other = preflight(m, p, { ttl: 600 }), mine = preflight(m, p, { ttl: 600 });
  const r2 = await boundaryRace({
    lockSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;\nselect public.aif_w02_start('${m}', '${p}', '${other.preflight_id}', 'edge-key-0002');`,
    boundary: q(`select clock_timestamp() + interval '1500 milliseconds';`),
    bSql: `select public.aif_w02_start('${m}', '${p}', '${mine.preflight_id}', 'edge-key-0002');` });
  assertBoundary(r2);
  assert.equal(firstJson(r2.b.out).code, "IDEMPOTENCY_CONFLICT");
  assert.equal(q(`select count(*) from public.aif_jobs where project_id = '${p}';`), "2");
  assert.equal(jobSteps(aJob), "img:1:queued:2.00,vid:1:queued:3.50");
});

test("대기 뒤 반복 우선(A4): 앞 연결이 같은 키 작업을 만들면서 같은 트랜잭션에서 상한 통화를 바꾸거나 상한 행을 지워도, 기다리던 뒤 연결은 같은 스냅샷이면 replay·다른 스냅샷이면 IDEMPOTENCY_CONFLICT — 새 쓰기 0", SKIP, async () => {
  for (const [label, change, sameSnapshot] of [
    ["통화 변경·같은 스냅샷", (m) => `update public.aif_budget_limits set currency = 'XXX' where user_id = '${m}';`, true],
    ["통화 변경·다른 스냅샷", (m) => `update public.aif_budget_limits set currency = 'XXX' where user_id = '${m}';`, false],
    ["상한 행 삭제·같은 스냅샷", (m) => `delete from public.aif_budget_limits where user_id = '${m}';`, true],
  ]) {
    const m = newMember(), p = newProject(m);
    const aPf = preflight(m, p), bPf = sameSnapshot ? aPf : preflight(m, p);
    const r = await boundaryRace({
      lockSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;\nselect public.aif_w02_start('${m}', '${p}', '${aPf.preflight_id}', 'a4-key-000001');\n${change(m)}`,
      boundary: q(`select clock_timestamp() + interval '1500 milliseconds';`),
      bSql: `select public.aif_w02_start('${m}', '${p}', '${bPf.preflight_id}', 'a4-key-000001');` });
    assertBoundary(r);
    const aJob = firstJson(r.a.out).job_id;
    const afterA = counts();
    const rb = firstJson(r.b.out);
    if (sameSnapshot) { assert.equal(rb.replay, true, label); assert.equal(rb.job_id, aJob, label); }
    else assert.equal(rb.code, "IDEMPOTENCY_CONFLICT", label);
    assert.equal(q(`select count(*) from public.aif_jobs where project_id = '${p}';`), "1", label);
    assert.equal(jobSteps(aJob), "img:1:queued:2.00,vid:1:queued:3.50", label);
    assert.equal(counts(), afterA, label);
    // 같은 조건에서 진짜 새 요청(새 키·새 스냅샷)은 여전히 새 시작 전용 오류로 거절
    const fresh = preflight(m, p);
    if (fresh.ok) assert.equal(start(m, p, fresh.preflight_id, "a4-key-000002").code, "CURRENCY_CHANGED", label);
    else assert.match(fresh.code, /CURRENCY_MISMATCH|BUDGET_LIMIT_MISSING/, label);
  }
});

test("진짜 새 요청은 그대로 거절: 상한 행 없음 BUDGET_LIMIT_MISSING · 통화 바뀜 CURRENCY_CHANGED · 만료 PREFLIGHT_EXPIRED — 작업·단계 0", SKIP, async () => {
  const m = newMember(), p = newProject(m);
  const f1 = preflight(m, p), f2 = preflight(m, p), f3 = preflight(m, p, { ttl: 1 });
  const before = counts();
  q(`update public.aif_budget_limits set currency = 'XXX' where user_id = '${m}';`);
  assert.equal(start(m, p, f1.preflight_id, "a4-new-00001").code, "CURRENCY_CHANGED");
  q(`delete from public.aif_budget_limits where user_id = '${m}';`);
  assert.equal(start(m, p, f2.preflight_id, "a4-new-00002").code, "BUDGET_LIMIT_MISSING");
  q(`insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${m}', 'XTS', 100, 'Etc/UTC');`);
  await pollTrue(`select expires_at < clock_timestamp() from public.aif_preflights where id = '${f3.preflight_id}';`, "스냅샷 만료");
  assert.equal(start(m, p, f3.preflight_id, "a4-new-00003").code, "PREFLIGHT_EXPIRED");
  assert.equal(counts(), before);
});

test("경계 — 이미 있는 작업의 반복은 상한 행 잠금·만료와 무관: A가 상한 행을 잡고 있어도 만료 뒤 반복 호출은 기다리지 않고 같은 job_id", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p, { ttl: 2 });
  const job = start(m, p, pf.preflight_id, "replay-key-001").job_id;
  const boundary = expiresAt(pf.preflight_id);
  await pollTrue(`select clock_timestamp() > '${boundary}'::timestamptz;`, "스냅샷 만료");
  const r = await boundaryRace({ lockSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;`,
    boundary: q(`select clock_timestamp() + interval '1500 milliseconds';`),
    bSql: `select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'replay-key-001');`, expectBlocked: false });
  assert.equal(r.b.ok, true, r.b.err);
  assert.ok(r.b.ms < 1000, `반복 호출이 기다렸습니다(${r.b.ms}ms)`);
  const rb = firstJson(r.b.out); assert.equal(rb.replay, true); assert.equal(rb.job_id, job);
});

// ── 단계 관계(A5) ──
const GRAPH = `[{"step_key": "vid", "estimated_cost": 3, "after": "img"}, {"step_key": "img", "estimated_cost": 2}, {"step_key": "cap", "estimated_cost": 0.5, "after": "img"}, {"step_key": "post", "estimated_cost": 1, "after": "vid"}]`;
const stepKeysOf = (job) => q(`select coalesce(string_agg(step_key, ',' order by step_key), '-') from public.aif_job_steps where job_id = '${job}';`);

test("단계 관계 검사: 순서와 무관(앞 단계가 뒤에 나와도)·갈래(한 앞 단계에 둘)·사슬 허용 — 같은 관계를 다른 순서로 써도 같은 뿌리", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const shuffled = `[{"step_key": "post", "estimated_cost": 1, "after": "vid"}, {"step_key": "cap", "estimated_cost": 0.5, "after": "img"}, {"step_key": "img", "estimated_cost": 2}, {"step_key": "vid", "estimated_cost": 3, "after": "img"}]`;
  const a = preflight(m, p, { planned: GRAPH }), b = preflight(m, p, { planned: shuffled });
  assert.equal(a.ok, true); assert.equal(b.ok, true);
  assert.equal(Number(a.est_total), 6.5); assert.equal(Number(b.est_total), 6.5);
  const ja = start(m, p, a.preflight_id, "graph-key-001"), jb = start(m, p, b.preflight_id, "graph-key-002");
  assert.equal(stepKeysOf(ja.job_id), "img"); assert.equal(stepKeysOf(jb.job_id), "img");
  assert.equal(ja.steps, 1); assert.equal(ja.planned, 4);
  // 뿌리 둘 + 각자 자식
  const two = `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1}, {"step_key": "a2", "estimated_cost": 1, "after": "a"}, {"step_key": "b2", "estimated_cost": 1, "after": "b"}]`;
  const c = preflight(m, p, { planned: two });
  assert.equal(c.ok, true);
  assert.equal(stepKeysOf(start(m, p, c.preflight_id, "graph-key-003").job_id), "a,b");
});

test("단계 관계 거절(쓰기 0): 없는 앞 단계·자기 자신·두 단계 순환·세 단계 순환·뿌리 없는 순환·after 값 모양(null·숫자·빈 문자열·너무 김)·다른 칸", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const before = counts();
  const bad = [
    `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1, "after": "zzz"}]`,
    `[{"step_key": "a", "estimated_cost": 1, "after": "a"}]`,
    `[{"step_key": "r", "estimated_cost": 1}, {"step_key": "a", "estimated_cost": 1, "after": "b"}, {"step_key": "b", "estimated_cost": 1, "after": "a"}]`,
    `[{"step_key": "r", "estimated_cost": 1}, {"step_key": "a", "estimated_cost": 1, "after": "c"}, {"step_key": "b", "estimated_cost": 1, "after": "a"}, {"step_key": "c", "estimated_cost": 1, "after": "b"}]`,
    `[{"step_key": "a", "estimated_cost": 1, "after": "b"}, {"step_key": "b", "estimated_cost": 1, "after": "a"}]`,
    `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1, "after": null}]`,
    `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1, "after": 1}]`,
    `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1, "after": ""}]`,
    `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1, "after": "${"x".repeat(101)}"}]`,
    `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1, "after": "a", "before": "a"}]`,
    `[{"step_key": "a", "estimated_cost": 1}, {"step_key": "b", "estimated_cost": 1, "after": ["a"]}]`,
  ];
  for (const planned of bad) assert.equal(preflight(m, p, { planned }).code, "INVALID_INPUT", planned.slice(0, 90));
  assert.equal(counts(), before);
});

test("전체 계획 보존: 스냅샷은 after 포함 전체 계획·전체 합계를 그대로 저장·해시하고 수정 불가, 시작은 뿌리만 — 후속 단계 행은 0, 예약 0", SKIP, () => {
  const m = newMember(), p = newProject(m);
  const pf = preflight(m, p, { planned: GRAPH });
  assert.equal(q(`select (planned_steps = '${GRAPH}'::jsonb) || ':' || est_total::numeric(12,2) || ':' || jsonb_array_length(planned_steps) from public.aif_preflights where id = '${pf.preflight_id}';`), "true:6.50:4");
  const upd = run(`update public.aif_preflights set planned_steps = '[{"step_key": "img", "estimated_cost": 2}]' where id = '${pf.preflight_id}';`);
  assert.equal(upd.ok, false); assert.match(errOf(upd), /AIF_PREFLIGHT_IMMUTABLE/);
  const before = counts().split("/").map(Number);
  const r = start(m, p, pf.preflight_id, "graph-key-010");
  assert.equal(r.steps, 1); assert.equal(r.planned, 4);
  assert.equal(jobSteps(r.job_id), "img:1:queued:2.00");
  const after = counts().split("/").map(Number);
  assert.deepEqual([after[1] - before[1], after[2] - before[2], after[3] - before[3]], [1, 1, 0]);
  // 반복·충돌은 그대로
  assert.equal(start(m, p, pf.preflight_id, "graph-key-010").job_id, r.job_id);
  assert.equal(start(m, p, preflight(m, p, { planned: GRAPH }).preflight_id, "graph-key-010").code, "IDEMPOTENCY_CONFLICT");
  assert.equal(jobSteps(r.job_id), "img:1:queued:2.00");
});

test("두 연결: 관계 있는 계획의 같은 키 동시 시작 — 뿌리는 한 번만(작업 1·단계 1), A 커밋 직후와 B 종료 직후 개수를 따로 확인", SKIP, async () => {
  const m = newMember(), p = newProject(m), pf = preflight(m, p, { planned: GRAPH });
  const before = counts().split("/").map(Number);
  const a = session(`set application_name = 'u1_a';\nset role service_role;\nbegin;\nselect public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'graph-race-01');\nselect pg_sleep(1.5);\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u1_a' and query like '%pg_sleep%';`, (v) => v === "1", "A 시작 뒤 대기 진입");
  const b = session(`set application_name = 'u1_b';\nset role service_role;\nselect public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'graph-race-01');`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}' and b.application_name = 'u1_b' and a.application_name = 'u1_a' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막혀 대기");
  const ra = await a;
  assert.equal(ra.ok, true, ra.err);
  const afterA = counts().split("/").map(Number);
  const rb = await b;
  assert.equal(rb.ok, true, rb.err);
  const afterB = counts().split("/").map(Number);
  assert.deepEqual([afterA[1] - before[1], afterA[2] - before[2]], [1, 1], "A 커밋 직후");
  assert.deepEqual(afterB, afterA, "B 종료 직후 새 행 0");
  const ja = firstJson(ra.out), jb = firstJson(rb.out);
  assert.equal(jb.replay, true); assert.equal(jb.job_id, ja.job_id);
  assert.equal(jobSteps(ja.job_id), "img:1:queued:2.00");
});

// ── 원복 ──
test("U2 원복: U2 행이 있으면 거절·무변경 / 트랜잭션 밖이면 LOCK에서 멈춤 / 실행 중 시작이 있으면 기다리지 않고 55P03 / U2 행만 지우면 U1 원장 그대로 두고 U2만 걷어 냄", SKIP, async () => {
  const applied = shape();
  const r = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U2_ROLLBACK_REFUSED: U2 rows exist/);
  assert.equal(shape(), applied);
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  const m = newMember(), p = newProject(m), pf = preflight(m, p);
  const inFlight = await overlap(`select public.aif_w02_start('${m}', '${p}', '${pf.preflight_id}', 'rb-key-00001');`, `begin;\n${ROLLBACK}\ncommit;`, { roleB: "postgres", sleepS: 2 });
  assert.equal(inFlight.a.ok, true, inFlight.a.err);
  assert.equal(inFlight.b.ok, false); assert.match(errOf(inFlight.b), /could not obtain lock on relation/);
  assert.ok(inFlight.b.ms < 1500, `원복이 기다렸습니다(${inFlight.b.ms}ms)`);
  assert.equal(shape(), applied);
  // U2 행만 지우고 U1 원장(직접 만든 U1 작업·단계·예약·실행 정책·상한)은 남긴다
  q(`delete from public.aif_jobs where preflight_id is not null; delete from public.aif_preflights;`);
  const u1m = newMember();
  const u1job = q(`insert into public.aif_jobs (user_id, currency, snapshot_generation, snapshot_consent_version) values ('${u1m}', 'XTS', 0, 1) returning id;`);
  const u1step = q(`insert into public.aif_job_steps (job_id, user_id, step_key, attempt, request_key, estimated_cost) values ('${u1job}', '${u1m}', 'k', 1, 'rk-u1-only-${u1job}', 4) returning id;`);
  assert.equal(call("claim", `'${u1m}', '${u1step}', 'server', 60`).ok, true);
  // U1 재개 기록도 남긴다: 중지 → 재개 → 작업별 「이어서 진행」
  call("member_pause", `'${u1m}'`); call("member_resume", `'${u1m}'`);
  assert.equal(call("job_resume", `'${u1m}', '${u1job}', 0`).changed, true);
  assert.equal(q(`select count(*) from public.aif_job_resumes where job_id = '${u1job}';`), "1");
  const u1Rows = q(`select (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_budget_entries)
    || '/' || (select count(*) from public.aif_member_exec_state) || '/' || (select count(*) from public.aif_budget_limits)
    || '|' || (select string_agg(id::text || ':' || status || ':' || fencing_token, ',' order by id) from public.aif_job_steps)
    || '|' || coalesce((select string_agg(job_id::text || ':' || seq || ':' || generation || ':' || consent_version || ':' || approved_by, ',' order by job_id, seq) from public.aif_job_resumes), '-')
    || '|' || (select string_agg(id::text || ':' || revision, ',' order by id) from public.aif_jobs);`);
  q(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(shape(), U1_SHAPE);
  assert.equal(q(`select (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_budget_entries)
    || '/' || (select count(*) from public.aif_member_exec_state) || '/' || (select count(*) from public.aif_budget_limits)
    || '|' || (select string_agg(id::text || ':' || status || ':' || fencing_token, ',' order by id) from public.aif_job_steps)
    || '|' || coalesce((select string_agg(job_id::text || ':' || seq || ':' || generation || ':' || consent_version || ':' || approved_by, ',' order by job_id, seq) from public.aif_job_resumes), '-')
    || '|' || (select string_agg(id::text || ':' || revision, ',' order by id) from public.aif_jobs);`), u1Rows);
  // 마무리: U1까지 걷어 내면 적용 전 모양(시험 대역 aif_projects는 FIXTURE라 남음)
  q(`delete from public.aif_jobs; delete from public.aif_budget_limits; delete from public.aif_member_exec_state;`);
  q(`begin;\n${U1_ROLLBACK}\ncommit;`);
  assert.equal(shape(), BEFORE_SHAPE);
});
