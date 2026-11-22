// W02-W00 C9k-1 후보(매핑 쓰기 입구 단일화·사용 중 보호·회원 삭제 restrict)의 격리 시험 (2026-11-22, CC-SNS-01, 주인님 결정 2026-11-22, Master 보고 msg_1393d152686e).
// 실행: node --test tests/sql/w02_c9k.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02c9k_20261122만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//   기초 = a1_fixture.sql + 대역 + W01 4개 + U1~U5a + S1 + S2 + 시험 키 1 + S3 + S4 + S5 + C9k.
// ★ 합성: 공급자 'synth', 통화 XTS. 실제 공급자 호출·실제 키 0. 운영 DB 0.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02c9k_20261122";
const lf = (t) => t.replace(/\r\n/g, "\n");
const rd = (...p) => lf(readFileSync(join(HERE, ...p), "utf8"));
const MIG = ["..", "..", "supabase", "migrations"];
const W01 = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"].map((f) => rd(...MIG, f));
const A1_FIXTURE = rd("a1_fixture.sql");
const UNITS = ["u1", "u2", "u3", "u4", "u5"].map((u) => rd("candidates", `aif_w02_${u}_candidate.sql`));
const [S1, S2, S3, S4, S5] = ["s1", "s2", "s3", "s4", "s5"].map((s) => rd("candidates", `aif_w02_${s}_candidate.sql`));
const CANDIDATE = rd("candidates", "aif_w02_c9k_candidate.sql");
const ROLLBACK = rd("candidates", "aif_w02_c9k_rollback.sql");
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("C9k 후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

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
async function poll(sql, ok, label, ms = 8000) {
  const until = Date.now() + ms;
  for (;;) { const v = q(sql); if (ok(v)) return v; if (Date.now() > until) throw new Error(`확인 지점 시간 초과: ${label} (${v})`); await wait(50); }
}

let seq = 0;
const uid = () => `00000000-0000-4000-8000-${(++seq).toString(16).padStart(12, "0")}`;
const call = (name, args) => JSON.parse(lastLine(q(`set role service_role;\nselect public.aif_w02_${name}(${args});`)));
const ops = (list) => `'${JSON.stringify(list.map(([account, user]) => ({ provider: "synth", account, user_id: user })))}'::jsonb`;
const setMap = (list) => call("c9k_set_mapping", ops(list)).results.map((r) => r.result).join(",");
const setMapSql = (list) => `select public.aif_w02_c9k_set_mapping(${ops(list)});`;
const setMapErr = (list) => { const r = run(`set role service_role;\n${setMapSql(list)}`); assert.equal(r.ok, false, "거절되어야 합니다"); return errOf(r); };
function newMember({ account = null, map = true } = {}) {
  const id = uid();
  q(`insert into auth.users (id, email) values ('${id}', 'u${seq}@example.test');
     insert into public.profiles (id) values ('${id}');
     insert into public.qa_quota (user_id, quota_bytes, retention_days, unlimited_retention) values ('${id}', null, 30, false);
     insert into public.aif_member_exec_state (user_id, consent_version) values ('${id}', 1);
     insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${id}', 'XTS', 1000, 'Etc/UTC');`);
  const acct = account ?? `acct-${seq}`;
  if (map) assert.equal(setMap([[acct, id]]), "bound");
  return { id, acct };
}
const GRAPH = `[{"step_key": "img", "estimated_cost": 2}, {"step_key": "vid", "estimated_cost": 3, "after": "img"}]`;
let keyN = 0;
function startedStep(m) {
  const p = q(`insert into public.aif_projects (user_id) values ('${m}') returning id;`);
  const pf = call("preflight", `'${m}', '${p}', '{}'::jsonb, '${GRAPH}'::jsonb, 'XTS', 600`);
  const job = call("start", `'${m}', '${p}', '${pf.preflight_id}', 'c9k-key-${++keyN}-000'`).job_id;
  const step = q(`select id from public.aif_job_steps where job_id = '${job}' and step_key = 'img';`);
  const tok = call("claim", `'${m}', '${step}', 'server', 300`).fencing_token;
  return { job, step, tok, rk: q(`select request_key from public.aif_job_steps where id = '${step}';`) };
}
const targetSql = (m, s, acct) => `insert into public.aif_step_billing_targets (step_id, attempt, user_id, provider, account) values ('${s.step}', 1, '${m}', 'synth', '${acct}');`;
const mapOf = (acct) => q(`select coalesce((select user_id::text from public.aif_billing_accounts where provider = 'synth' and account = '${acct}'), '-');`);
const lockRows = (acct) => q(`select count(*) from public.aif_billing_bind_locks where provider = 'synth' and account = '${acct}';`);
const planRows = () => q(`select count(*) from public.aif_w02_c9k_map_plan;`);
const costOf = (s) => q(`select cost_status from public.aif_budget_entries where step_id = '${s.step}';`);
const digestOf = (acct, value) => `public.aif_w02_s2_digest(1::smallint, 1::smallint, 'request_key', 'synth', '${acct}', '${value}')`;
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname || ':' || md5(pg_get_functiondef(p.oid)) || ':' || coalesce(proacl::text, '-'), ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname like 'aif_w02_%'), '-')
  || '|' || coalesce((select string_agg(tgrelid::regclass::text || '.' || tgname || ':' || tgenabled::text, ',' order by tgname) from pg_trigger where tgrelid in ('public.aif_job_steps'::regclass, 'public.aif_billing_accounts'::regclass, 'public.aif_step_billing_targets'::regclass) and not tgisinternal), '-')
  || '|' || (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey')
  || '|' || coalesce((select relacl::text from pg_class where oid = 'public.aif_billing_accounts'::regclass), '-');`);

let gateSeq = 0;
const waitGate = (g, tag) => `/* ${tag} */ do $g$ begin while not exists (select 1 from public.qa_gate where name = '${g}') loop perform pg_sleep(0.02); end loop; end $g$;`;
// A가 트랜잭션 안에서 aSql을 마치고 관문에서 기다리는 동안 B를 보내 A에 막힌 것을 확인한 뒤 A를 놓는다.
async function twoConn({ aSql, aRole = null, bSql, bRole = null }) {
  const g = `tc${++gateSeq}`;
  const setRole = (r) => (r ? `set role ${r};\n` : "");
  const a = session(`set application_name = 'c9k_a';\n${setRole(aRole)}begin;\n${aSql}\n${waitGate(g, "qa_wait_a")}\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'c9k_a' and query like '%qa_wait_a%';`, (v) => v === "1", "A 관문 도착");
  const b = session(`set application_name = 'c9k_b';\n${setRole(bRole)}${bSql}`);
  await poll(`select count(*) from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}'
      and b.application_name = 'c9k_b' and a.application_name = 'c9k_a' and b.wait_event_type = 'Lock' and a.pid = any(pg_blocking_pids(b.pid));`, (v) => v === "1", "B가 A에 막힘");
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
  for (const s of [S3, S4, S5]) q(`begin;\n${s}\ncommit;`);
  PRE = shape();
  q(`begin;\n${CANDIDATE}\ncommit;`);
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

test("C9k-1 적용: FK restrict·트리거 3·함수 권한(서버 역할만), 기록 10행", SKIP, () => {
  assert.equal(q(`select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.aif_billing_accounts'::regclass and conname = 'aif_billing_accounts_user_id_fkey';`),
    "FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT");
  assert.equal(q(`select count(*) from public.aif_w02_c9k_objects;`), "10");
  assert.equal(q(`select string_agg(r || ':' || has_function_privilege(r, 'public.aif_w02_c9k_set_mapping(jsonb)', 'execute'), ',' order by r) from unnest(array['anon', 'authenticated', 'service_role']) r;`),
    "anon:false,authenticated:false,service_role:true");
  assert.equal(q(`select string_agg(r || ':' || has_table_privilege(r, 'public.aif_billing_accounts', 'insert') || ':' || has_table_privilege(r, 'public.aif_billing_accounts', 'delete'), ',' order by r) from unnest(array['anon', 'authenticated', 'service_role']) r;`),
    "anon:false:false,authenticated:false:false,service_role:false:false");
});

test("결정 3번(P1): 계획 없는 직접 INSERT·DELETE·TRUNCATE는 소유자도 거절, 서버 역할 직접 DML은 권한 거절", SKIP, () => {
  const m = newMember();
  const ins = run(`insert into public.aif_billing_accounts (provider, account, user_id) values ('synth', 'direct-1', '${m.id}');`);
  assert.equal(ins.ok, false); assert.match(errOf(ins), /AIF_UNPLANNED_MAPPING_WRITE/);
  const del = run(`delete from public.aif_billing_accounts where provider = 'synth' and account = '${m.acct}';`);
  assert.equal(del.ok, false); assert.match(errOf(del), /AIF_UNPLANNED_MAPPING_WRITE/);
  const tr = run(`truncate public.aif_billing_accounts;`);
  assert.equal(tr.ok, false); assert.match(errOf(tr), /AIF_UNPLANNED_MAPPING_WRITE: truncate/);
  const sr = run(`set role service_role;\ndelete from public.aif_billing_accounts where provider = 'synth' and account = '${m.acct}';`);
  assert.equal(sr.ok, false); assert.match(errOf(sr), /permission denied/);
  assert.equal(mapOf(m.acct), m.id); assert.equal(mapOf("direct-1"), "-");
  // 계획 행을 다른 트랜잭션 id로 흉내 내도 통과하지 못한다
  const fake = run(`begin;\ninsert into public.aif_w02_c9k_map_plan (txid, provider, account) values ('1'::xid8, 'synth', '${m.acct}');\ndelete from public.aif_billing_accounts where provider = 'synth' and account = '${m.acct}';\ncommit;`);
  assert.equal(fake.ok, false); assert.match(errOf(fake), /AIF_UNPLANNED_MAPPING_WRITE/);
  assert.equal(planRows(), "0");
});

test("전용 함수 기본 동작: bound → unchanged → replaced → unbound → unchanged, 계획 행 0", SKIP, () => {
  const a = newMember({ map: false }), b = newMember({ map: false });
  const acct = `basic-${seq}`;
  assert.equal(setMap([[acct, a.id]]), "bound"); assert.equal(mapOf(acct), a.id);
  assert.equal(setMap([[acct, a.id]]), "unchanged");
  assert.equal(setMap([[acct, b.id]]), "replaced"); assert.equal(mapOf(acct), b.id);
  assert.equal(setMap([[acct, null]]), "unbound"); assert.equal(mapOf(acct), "-");
  assert.equal(setMap([[acct, null]]), "unchanged");
  assert.equal(lockRows(acct), "1"); assert.equal(planRows(), "0");
});

test("입력 거절은 잠금 전 0쓰기: 모양·열쇠·중복·정규형·없는 회원", SKIP, () => {
  const m = newMember({ map: false });
  const before = q(`select count(*) from public.aif_billing_bind_locks;`);
  const bad = [
    `'{}'::jsonb`, `'[]'::jsonb`, `'[1]'::jsonb`,
    `'[{"provider": "synth", "account": "x1", "uid": null}]'::jsonb`,
    `'[{"provider": "synth", "account": "x1", "user_id": null, "extra": 1}]'::jsonb`,
    `'[{"provider": "synth", "account": "x1", "user_id": 5}]'::jsonb`,
  ];
  for (const b of bad) {
    const r = run(`set role service_role;\nselect public.aif_w02_c9k_set_mapping(${b});`);
    assert.equal(r.ok, false, b); assert.match(errOf(r), /AIF_MAPPING_OPS_INVALID/, b);
  }
  assert.match(setMapErr([["dup-1", m.id], ["dup-1", null]]), /AIF_MAPPING_OPS_INVALID: duplicate target/);
  const nc = run(`set role service_role;\nselect public.aif_w02_c9k_set_mapping('[{"provider": "Synth", "account": "x1", "user_id": null}]'::jsonb);`);
  assert.match(errOf(nc), /AIF_MAPPING_OPS_INVALID: noncanonical/);
  assert.match(setMapErr([[" lead", m.id]]), /AIF_MAPPING_OPS_INVALID: noncanonical/);
  assert.equal(q(`select count(*) from public.aif_billing_bind_locks;`), before);
  // 없는 회원은 FK 거절 — 새 잠금 행·계획 행까지 함께 되돌아간다
  const ghost = run(`set role service_role;\n${setMapSql([["ghost-1", uid()]])}`);
  assert.equal(ghost.ok, false); assert.match(errOf(ghost), /foreign key/);
  assert.equal(lockRows("ghost-1"), "0"); assert.equal(planRows(), "0");
});

test("결정 4번: 매핑이 남은 회원의 auth.users 삭제는 거절(23503), 해제 뒤에는 삭제 성공", SKIP, () => {
  const m = newMember();
  const r = run(`delete from auth.users where id = '${m.id}';`);
  assert.equal(r.ok, false); assert.match(errOf(r), /violates foreign key constraint "aif_billing_accounts_user_id_fkey"/);
  assert.equal(mapOf(m.acct), m.id);
  assert.equal(setMap([[m.acct, null]]), "unbound");
  q(`delete from auth.users where id = '${m.id}';`);
  assert.equal(q(`select count(*) from auth.users where id = '${m.id}';`), "0");
});

test("결정 2번(P5): 열린 비용이 걸린 청구 대상이 있으면 해제·교체 거절, 비용이 닫히면 해제 가능", SKIP, () => {
  const m = newMember(), other = newMember({ map: false });
  const s = startedStep(m.id); q(targetSql(m.id, s, m.acct));
  assert.match(costOf(s), /^(reserved|estimated)$/);
  assert.match(setMapErr([[m.acct, null]]), /AIF_MAPPING_IN_USE: synth\//);
  assert.match(setMapErr([[m.acct, other.id]]), /AIF_MAPPING_IN_USE/);
  assert.equal(mapOf(m.acct), m.id); assert.equal(planRows(), "0");
  call("job_cancel", `'${m.id}', '${s.job}'`);
  assert.equal(costOf(s), "released");
  assert.equal(setMap([[m.acct, other.id]]), "replaced"); assert.equal(mapOf(m.acct), other.id);
});

test("결정 2번(P5): 묘비 아닌 등록부 행이 있으면 거절(무효화돼도 거절), 비용과 무관", SKIP, () => {
  const m = newMember();
  const s = startedStep(m.id); call("job_cancel", `'${m.id}', '${s.job}'`);
  assert.equal(costOf(s), "released");
  q(`insert into public.aif_binding_signals (binding_digest, digest_version, key_version, kind, provider, account, step_id, attempt, user_id)
     values (${digestOf(m.acct, s.rk)}, 1, 1, 'request_key', 'synth', '${m.acct}', '${s.step}', 1, '${m.id}');`);
  assert.match(setMapErr([[m.acct, null]]), /AIF_MAPPING_IN_USE/);
  q(`select public.aif_w02_s5_invalidate('synth', '${m.acct}', 'request_key', '${s.rk}', 'c9k test');`);
  assert.match(setMapErr([[m.acct, null]]), /AIF_MAPPING_IN_USE/);
  assert.equal(mapOf(m.acct), m.id);
});

test("일괄은 한 트랜잭션: 하나가 사용 중이면 전체 0쓰기(다른 항목·새 잠금 행·계획 행 포함)", SKIP, () => {
  const free = newMember(), busy = newMember(), fresh = newMember({ map: false });
  const s = startedStep(busy.id); q(targetSql(busy.id, s, busy.acct));
  const freshAcct = `fresh-${seq}`;
  assert.match(setMapErr([[free.acct, null], [busy.acct, null], [freshAcct, fresh.id]]), /AIF_MAPPING_IN_USE/);
  assert.equal(mapOf(free.acct), free.id); assert.equal(mapOf(busy.acct), busy.id); assert.equal(mapOf(freshAcct), "-");
  assert.equal(lockRows(freshAcct), "0"); assert.equal(planRows(), "0");
});

test("경합 1: 매핑 해제가 결합 잠금을 먼저 쥐면 청구 대상 기록은 기다렸다가 ACCOUNT_MISMATCH로 거절", SKIP, async () => {
  const m = newMember();
  const s = startedStep(m.id);
  const r = await twoConn({ aSql: setMapSql([[m.acct, null]]), aRole: "service_role", bSql: targetSql(m.id, s, m.acct) });
  assert.equal(r.a.ok, true, r.a.err);
  assert.equal(r.b.ok, false); assert.match(errOf(r.b), /AIF_BILLING_TARGET_ACCOUNT_MISMATCH/);
  assert.equal(mapOf(m.acct), "-");
  assert.equal(q(`select count(*) from public.aif_step_billing_targets where step_id = '${s.step}';`), "0");
});

test("경합 2: 청구 대상 기록이 먼저면 매핑 해제는 기다렸다가 AIF_MAPPING_IN_USE로 거절(0쓰기)", SKIP, async () => {
  const m = newMember();
  const s = startedStep(m.id);
  const r = await twoConn({ aSql: targetSql(m.id, s, m.acct), bSql: `set role service_role;\n${setMapSql([[m.acct, null]])}` });
  assert.equal(r.a.ok, true, r.a.err);
  assert.equal(r.b.ok, false); assert.match(errOf(r.b), /AIF_MAPPING_IN_USE/);
  assert.equal(mapOf(m.acct), m.id); assert.equal(planRows(), "0");
});

test("지웠다 넣기 반복: 두 연결이 같은 계정을 25번씩 교체·해제해도 교착 0·계획 행 0·최종 상태 일관", SKIP, async () => {
  const a = newMember({ map: false }), b = newMember({ map: false });
  const acct = `churn-${seq}`;
  assert.equal(setMap([[acct, a.id]]), "bound");
  const loop = (first, second) => Array.from({ length: 25 }, (_, i) => setMapSql([[acct, i % 2 ? second : first]])).join("\n");
  const [ra, rb] = await Promise.all([session(`set role service_role;\n${loop(b.id, null)}`), session(`set role service_role;\n${loop(a.id, b.id)}`)]);
  assert.equal(ra.ok, true, ra.err); assert.equal(rb.ok, true, rb.err);
  assert.doesNotMatch(ra.err + rb.err, /deadlock/);
  assert.ok([a.id, b.id, "-"].includes(mapOf(acct)));
  assert.equal(planRows(), "0"); assert.equal(lockRows(acct), "1");
});

test("원복: 계획 행이 남으면 거절(변화 0) → 비우면 원복, 적용 전 모양·cascade FK로 돌아감", SKIP, () => {
  q(`insert into public.aif_w02_c9k_map_plan (txid, provider, account) values ('1'::xid8, 'synth', 'residue');`);
  const refused = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(refused.ok, false); assert.match(errOf(refused), /AIF_W02_C9K_ROLLBACK_REFUSED: mapping plan rows remain/);
  assert.notEqual(shape(), PRE);
  q(`delete from public.aif_w02_c9k_map_plan;`);
  const mappings = q(`select count(*) from public.aif_billing_accounts;`);
  q(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(shape(), PRE);
  assert.equal(q(`select count(*) from public.aif_billing_accounts;`), mappings);
  const again = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(again.ok, false); assert.match(errOf(again), /candidate is not applied/);
});
