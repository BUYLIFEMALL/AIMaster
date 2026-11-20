// W02-U1 후보(작업 원장 핵심)의 격리 시험 (2026-11-20, CC-SNS-01, Master msg_78a2ab202787 · A2 msg_00caae5a4341 · A3 msg_39782895b86c — Mac msg_3aa8cdb6098b·msg_f4c6e8791b8f 반영, 계약 W00_BASELINE §26 A20 = 6d447e1e2).
// 실행: node --test tests/sql/w02_u1.test.mjs   (npm test에는 포함되지 않는다. 두 연결 시험 때문에 50초쯤 걸린다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_w02u1_20261120만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다.
//       운영·공유 DB 접속 0, 공급자 호출 0. 후보는 tests/sql/candidates/에 있고 이 시험 DB에서만 실행한다.
// ★ 정책 값: 통화 XTS(ISO 4217의 시험용 코드)·상한 금액·시간대 Etc/UTC는 모두 **시험용 합성 값**이다. 기본 통화·금액·시간대를 정하거나 추정하지 않는다(§26-8 미결 1·2).
// ★ 한계
//   * auth.users는 이 시험이 쓰는 칸만 가진 대역이다. 호출은 PostgREST를 거치지 않고 역할 바꾸기(service_role)로 한다.
//   * 임대 만료는 시간을 기다리지 않고 postgres 권한으로 lease_until을 과거로 바꿔 재현한다(시계 대역).
//   * 두 연결 시험은 시간차로 겹친다(먼저 시작한 접속이 잠금을 쥐고 잠든 동안 다른 접속을 보낸다). 두 접속은 application_name(u1_a·u1_b)으로 식별하고,
//     겹침은 「u1_b의 pg_blocking_pids에 u1_a가 있음」과 u1_b가 쥔 tuple 잠금의 표 이름, 걸린 시간으로 확인한다.
//   * 시간 경계 시험(A3)은 고정 지연 대신 **DB 시각 기준 확인 지점**을 쓴다: A가 잠금을 잡고 경계 시각(+300ms)까지 DB 안에서 기다린 뒤 풀고,
//     감시 연결이 「B가 A에 막혀 기다림」을 본 그 순간의 DB 시각과 B의 query_start가 경계 전인지, A의 해제 시각이 경계 뒤인지를 DB 값으로 단언한다.
//   * 자정 경계는 호스트 시계를 바꾸지 않고, 지금 시각에서 계산한 합성 POSIX 시간대(SYN±hh:mm:ss, 지역 시각이 23:59:58~59가 되게)를 상한 행에 넣어 재현한다.
//   * 함수는 격리 DB 소유자(postgres)로 돈다. 운영 소유자의 실제 권한은 보지 않았다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_w02u1_20261120";
const lf = (t) => t.replace(/\r\n/g, "\n");
const CANDIDATE = lf(readFileSync(join(HERE, "candidates", "aif_w02_u1_candidate.sql"), "utf8"));
const ROLLBACK = lf(readFileSync(join(HERE, "candidates", "aif_w02_u1_rollback.sql"), "utf8"));
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE) || /^\s*(begin|commit)\s*;/im.test(ROLLBACK)) throw new Error("후보·원복에 최상위 BEGIN/COMMIT이 있습니다 — 시험을 시작하지 않습니다.");

const FIXTURE = `
create schema if not exists auth;
grant usage on schema public, auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text);`;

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

// 합성 회원·작업
let seq = 0;
const uid = () => `00000000-0000-4000-8000-${(++seq).toString(16).padStart(12, "0")}`;
function newMember({ limit = null, currency = "XTS", tz = "Etc/UTC" } = {}) {
  const id = uid();
  q(`insert into auth.users (id, email) values ('${id}', 'u${seq}@example.test');
     insert into public.aif_member_exec_state (user_id, consent_version) values ('${id}', 1);`);
  if (limit !== null) q(`insert into public.aif_budget_limits (user_id, currency, daily_limit, time_zone) values ('${id}', '${currency}', ${limit}, '${tz}');`);
  return id;
}
function newJob(user, ests, currency = "XTS") {
  const job = q(`insert into public.aif_jobs (user_id, currency, snapshot_generation, snapshot_consent_version)
    select '${user}', '${currency}', pause_generation, 1 from public.aif_member_exec_state where user_id = '${user}' returning id;`);
  const steps = ests.map((e, i) => q(`insert into public.aif_job_steps (job_id, user_id, step_key, attempt, request_key, estimated_cost)
    values ('${job}', '${user}', 'k${i}', 1, 'rk-${job}-${i}', ${e}) returning id;`));
  return { job, steps };
}
const fnSql = (name, args) => `set role service_role;\nselect public.aif_w02_${name}(${args});`;
const call = (name, args) => JSON.parse(lastLine(q(fnSql(name, args))));
const claim = (u, s, lease = 60) => call("claim", `'${u}', '${s}', 'server', ${lease}`);
const authorize = (u, s, tok, att = 1) => call("authorize_submit", `'${u}', '${s}', ${att}, ${tok}`);
const stepRow = (s) => q(`select status || '|' || fencing_token || '|' || array_to_string(pause_reasons, ',') || '|' || coalesce(hold_reason, '-') || '|' || (submit_intent_at is not null)
  from public.aif_job_steps where id = '${s}';`);
const entries = (s) => q(`select coalesce(string_agg(cost_status || ':' || amount::numeric(12,2) || ':' || coalesce(release_reason, '-'), ',' order by created_at), '-')
  from public.aif_budget_entries where step_id = '${s}';`);
const userSum = (u) => q(`select coalesce(sum(amount), 0)::numeric(12,2) from public.aif_budget_entries where user_id = '${u}' and cost_status <> 'released';`);
const expireNow = (s) => q(`update public.aif_job_steps set lease_until = now() - interval '1 second' where id = '${s}';`); // 시계 대역
const ledger = () => q(`select (select count(*) from public.aif_jobs) || '/' || (select count(*) from public.aif_job_steps) || '/' || (select count(*) from public.aif_budget_entries) || '/' || (select count(*) from public.aif_job_resumes)
  || '|' || coalesce((select string_agg(id::text || ':' || status || ':' || fencing_token || ':' || array_to_string(pause_reasons, ',') || ':' || coalesce(hold_reason, '-') || ':' || (submit_intent_at is not null), ',' order by id) from public.aif_job_steps), '-')
  || '|' || coalesce((select string_agg(step_id::text || ':' || cost_status, ',' order by step_id) from public.aif_budget_entries), '-')
  || '|' || coalesce((select string_agg(user_id::text || ':' || paused || ':' || pause_generation, ',' order by user_id) from public.aif_member_exec_state), '-');`);
const waitingLocks = () => Number(q(`select count(*) from pg_stat_activity where datname = '${DB}' and state = 'active' and wait_event_type = 'Lock';`));

/** 두 연결을 시간차로 겹친다: A는 트랜잭션 안에서 sqlA를 실행하고 잠든 뒤 end(commit/rollback), B는 gapMs 뒤 시작. B가 잠금을 기다리는 동안 대기 수를 잰다. */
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
const shape = () => q(`select coalesce((select string_agg(relname, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'), '-')
  || '|' || coalesce((select string_agg(proname, ',' order by proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'), '-');`);

let createdOid = null, BEFORE_SHAPE = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(FIXTURE);
  BEFORE_SHAPE = shape();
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
test("적용 전: 원복은 「적용돼 있지 않다」며 멈추고 아무것도 바꾸지 않는다", SKIP, () => {
  const r = run(ROLLBACK);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U1_ROLLBACK_REFUSED: candidate is not applied/);
  assert.equal(shape(), BEFORE_SHAPE);
});

test("적용: 한 트랜잭션으로 감싸 성공, 표 6개·함수 9개, 행 단위 보안 켬·정책 0, API 역할의 표 권한 0, 공개 함수는 service_role만 실행", SKIP, () => {
  q(`begin;\n${CANDIDATE}\ncommit;`);
  assert.equal(q(`select string_agg(relname || ':' || relrowsecurity, ',' order by relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r';`),
    "aif_budget_entries:true,aif_budget_limits:true,aif_job_resumes:true,aif_job_steps:true,aif_jobs:true,aif_member_exec_state:true");
  assert.equal(q(`select count(*) from pg_policies where schemaname = 'public';`), "0");
  assert.equal(q(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon','authenticated','service_role']) r
    where n.nspname = 'public' and relkind = 'r' and (has_table_privilege(r, c.oid, 'select') or has_table_privilege(r, c.oid, 'insert') or has_table_privilege(r, c.oid, 'update') or has_table_privilege(r, c.oid, 'delete'));`), "0");
  assert.equal(q(`select string_agg(proname || ':' || has_function_privilege('anon', p.oid, 'execute') || has_function_privilege('authenticated', p.oid, 'execute') || has_function_privilege('service_role', p.oid, 'execute') || ':' || prosecdef || ':' || array_to_string(proconfig, ';'), ',' order by proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public';`),
    ["authorize_submit", "claim", "effective_generation", "expire_lease", "gate", "job_cancel", "job_resume", "member_pause", "member_resume"]
      .map((f) => `aif_w02_${f}:${["effective_generation", "gate"].includes(f) ? "falsefalsefalse" : "falsefalsetrue"}:true:search_path=pg_catalog, pg_temp`).join(","));
  const r = run(`set role authenticated;\nselect public.aif_w02_member_pause('00000000-0000-4000-8000-000000000000');`);
  assert.equal(r.ok, false); assert.match(errOf(r), /permission denied for function aif_w02_member_pause/);
});

// ── 소유자 격리 ──
test("소유자 격리: 다른 회원은 남의 단계·작업에 claim·허가·만료·취소·재개 승인을 해도 NOT_FOUND, 원장 변화 0", SKIP, () => {
  const a = newMember({ limit: 100 }), b = newMember({ limit: 100 });
  const { job, steps: [s] } = newJob(a, [5]);
  const tok = claim(a, s).fencing_token;
  const before = ledger();
  assert.equal(claim(b, s).code, "NOT_FOUND");
  assert.equal(authorize(b, s, tok).code, "NOT_FOUND");
  assert.equal(ledger(), before);
  expireNow(s); // 시계 대역(lease_until만 과거로) — 원장 요약에는 임대 시각이 없어 요약은 같다
  assert.equal(call("expire_lease", `'${b}', '${s}'`).code, "NOT_FOUND");
  assert.equal(call("job_cancel", `'${b}', '${job}'`).code, "NOT_FOUND");
  assert.equal(call("job_resume", `'${b}', '${job}', 0`).code, "NOT_FOUND");
  assert.equal(ledger(), before);
  // b의 회원 전체 중지는 a의 단계에 닿지 않는다
  q(`update public.aif_job_steps set lease_until = now() + interval '60 seconds' where id = '${s}';`);
  call("member_pause", `'${b}'`);
  assert.equal(stepRow(s), "running|1||-|false");
  // 실행 정책 행이 없는 사람도 NOT_FOUND
  assert.equal(claim(uid(), s).code, "NOT_FOUND");
});

// ── claim·예산 예약의 전제 ──
test("claim: 예산 상한 행이 없으면 거절(기본값 없음), 통화 불일치·잘못된 시간대·잘못된 임대 시간도 거절 — 모두 무변경", SKIP, () => {
  const noLimit = newMember();
  const j1 = newJob(noLimit, [3]);
  assert.equal(claim(noLimit, j1.steps[0]).code, "BUDGET_LIMIT_MISSING");
  assert.equal(stepRow(j1.steps[0]), "queued|0||-|false"); assert.equal(entries(j1.steps[0]), "-");

  const other = newMember({ limit: 100, currency: "XXX" });
  const j2 = newJob(other, [3], "XTS");
  assert.equal(claim(other, j2.steps[0]).code, "CURRENCY_MISMATCH");

  const badTz = newMember({ limit: 100, tz: "Not/AZone" });
  const j3 = newJob(badTz, [3]);
  assert.equal(claim(badTz, j3.steps[0]).code, "INVALID_TIME_ZONE");
  assert.equal(entries(j3.steps[0]), "-");

  assert.equal(claim(badTz, j3.steps[0], 0).code, "INVALID_LEASE");
  assert.equal(call("claim", `'${badTz}', '${j3.steps[0]}', 'robot', 60`).code, "INVALID_EXECUTOR");
  for (const s of [j2.steps[0], j3.steps[0]]) assert.equal(stepRow(s), "queued|0||-|false");
});

test("claim 성공: running·토큰 1·임대 설정, 예약 1행(금액 = 단계 추정, 날짜 = 상한 행 시간대 기준), 같은 시도 두 번째 claim은 NOT_CLAIMABLE", SKIP, () => {
  const m = newMember({ limit: 100 });
  const { steps: [s] } = newJob(m, [7.25]);
  const r = claim(m, s);
  assert.equal(r.ok, true); assert.equal(r.fencing_token, 1); assert.equal(r.attempt, 1);
  assert.equal(r.budget_day, q(`select (now() at time zone 'Etc/UTC')::date;`));
  assert.equal(stepRow(s), "running|1||-|false");
  assert.equal(q(`select lease_until > now() and executor = 'server' from public.aif_job_steps where id = '${s}';`), "t");
  assert.equal(entries(s), "reserved:7.25:-");
  assert.equal(claim(m, s).code, "NOT_CLAIMABLE");
  assert.equal(entries(s), "reserved:7.25:-");
});

test("두 연결: 같은 단계를 동시에 claim하면 하나만 성공 — 뒤 연결은 작업 행 잠금을 기다린 뒤 NOT_CLAIMABLE, 토큰 1·예약 1행", SKIP, async () => {
  const m = newMember({ limit: 100 });
  const { steps: [s] } = newJob(m, [4]);
  const { a, b, waiting, blockedByA, tupleOn } = await overlap(`select public.aif_w02_claim('${m}', '${s}', 'server', 60);`, `select public.aif_w02_claim('${m}', '${s}', 'runner', 60);`);
  assert.equal(a.ok, true, a.err); assert.equal(b.ok, true, b.err);
  assert.ok(waiting >= 1, `잠금 대기 증거 없음(${waiting})`);
  assert.ok(b.ms >= 900, `뒤 연결이 기다리지 않았습니다(${b.ms}ms)`);
  assert.equal(blockedByA, true, "u1_b의 blocker에 u1_a가 없습니다");
  assert.equal(tupleOn, "aif_jobs");
  assert.equal(firstJson(a.out).ok, true);
  assert.equal(firstJson(b.out).code, "NOT_CLAIMABLE");
  assert.equal(stepRow(s), "running|1||-|false");
  assert.equal(q(`select executor from public.aif_job_steps where id = '${s}';`), "server");
  assert.equal(entries(s), "reserved:4.00:-");
});

// ── 송신 허가 한 번 ──
test("송신 허가: 맞는 토큰·시도·유효 임대·예약이 있을 때 한 번만 — 두 번째·옛 토큰·다른 시도·만료 임대는 모두 무변경 false", SKIP, () => {
  const m = newMember({ limit: 100 });
  const { steps: [s, s2] } = newJob(m, [2, 2]);
  const tok = claim(m, s).fencing_token;
  assert.equal(authorize(m, s, tok + 1).code, "STALE_FENCING");
  assert.equal(authorize(m, s, tok, 2).code, "NOT_LATEST");
  assert.equal(stepRow(s), "running|1||-|false");
  assert.equal(authorize(m, s, tok).authorized, true);
  assert.equal(stepRow(s), "running|1||-|true");
  const at = q(`select submit_intent_at from public.aif_job_steps where id = '${s}';`);
  assert.equal(authorize(m, s, tok).code, "ALREADY_AUTHORIZED");
  assert.equal(q(`select submit_intent_at from public.aif_job_steps where id = '${s}';`), at);
  // 임대가 끝난 단계는 허가하지 않는다
  const tok2 = claim(m, s2).fencing_token;
  expireNow(s2);
  assert.equal(authorize(m, s2, tok2).code, "LEASE_EXPIRED");
  assert.equal(stepRow(s2), "running|1||-|false");
  // 아직 claim하지 않은 단계(예약 없음)
  const { steps: [s3] } = newJob(m, [1]);
  assert.equal(authorize(m, s3, 0).code, "NOT_RUNNING");
});

// ── 임대 만료 ──
test("임대 만료(의도 없음): paused(executor_offline)·토큰+1, 같은 예약 유지 → 옛 토큰 허가 거절, 다시 claim하면 예약 재사용(새 행 0)", SKIP, () => {
  const m = newMember({ limit: 100 });
  const { steps: [s] } = newJob(m, [3]);
  const tok = claim(m, s).fencing_token;
  assert.equal(call("expire_lease", `'${m}', '${s}'`).code, "NOT_EXPIRED");
  expireNow(s);
  assert.equal(call("expire_lease", `'${m}', '${s}'`).status, "paused");
  assert.equal(stepRow(s), "paused|2|executor_offline|-|false");
  assert.equal(entries(s), "reserved:3.00:-");
  assert.equal(authorize(m, s, tok).code, "STALE_FENCING");
  const r = claim(m, s);
  assert.equal(r.ok, true); assert.equal(r.fencing_token, 3);
  assert.equal(stepRow(s), "running|3||-|false");
  assert.equal(entries(s), "reserved:3.00:-");
});

test("임대 만료(의도 있음·접수 번호 없음): uncertain으로 보류, 예약(비용) 유지 — 취소해도 상태·비용 그대로, 회원 중지는 hold_reason만", SKIP, () => {
  const m = newMember({ limit: 100 });
  const { job, steps: [s] } = newJob(m, [6]);
  const tok = claim(m, s).fencing_token;
  assert.equal(authorize(m, s, tok).authorized, true);
  expireNow(s);
  assert.equal(call("expire_lease", `'${m}', '${s}'`).status, "uncertain");
  assert.equal(stepRow(s), "uncertain|1||-|true");
  assert.equal(entries(s), "reserved:6.00:-");
  const c = call("job_cancel", `'${m}', '${job}'`);
  assert.equal(c.cancelled_steps, 0); assert.equal(c.released_entries, 0); assert.equal(c.kept_sent_steps, 1);
  assert.equal(stepRow(s), "uncertain|1||-|true");
  assert.equal(entries(s), "reserved:6.00:-");
  assert.equal(call("member_pause", `'${m}'`).held_steps, 1);
  assert.equal(stepRow(s), "uncertain|1||global_pause|true");
  assert.equal(entries(s), "reserved:6.00:-");
  assert.equal(claim(m, s).code, "NOT_CLAIMABLE");
});

// ── 무전송 해제 ──
test("무전송 해제: 의도 없는 시도를 취소하면 cancelled·토큰+1·예약 released(local_no_send, 근거 기록) — 두 번째 취소는 무변경, 해제분은 합계에서 빠짐", SKIP, () => {
  const m = newMember({ limit: 10 });
  const { job, steps: [s, q2] } = newJob(m, [6, 1]);
  claim(m, s);
  assert.equal(userSum(m), "6.00");
  const c = call("job_cancel", `'${m}', '${job}'`);
  assert.equal(c.changed, true); assert.equal(c.cancelled_steps, 2); assert.equal(c.released_entries, 1); assert.equal(c.kept_sent_steps, 0);
  assert.equal(stepRow(s), "cancelled|2||-|false");
  assert.equal(stepRow(q2), "cancelled|1||-|false");
  assert.equal(entries(s), "released:6.00:local_no_send");
  assert.equal(q(`select release_evidence = 'job_cancel:${job}' and released_at is not null from public.aif_budget_entries where step_id = '${s}';`), "t");
  assert.equal(userSum(m), "0.00");
  assert.equal(call("job_cancel", `'${m}', '${job}'`).changed, false);
  assert.equal(entries(s), "released:6.00:local_no_send");
  assert.equal(claim(m, s).code, "NOT_CLAIMABLE");
  // 해제된 금액은 다시 쓸 수 있다
  const { steps: [n] } = newJob(m, [9]);
  assert.equal(claim(m, n).ok, true);
  assert.equal(userSum(m), "9.00");
});

// ── 회원 중지·재개 세대 ──
test("중지/재개 세대: 중지하면 무전송 running은 paused(global_pause)·토큰+1, 재개 뒤에도 작업별 「이어서 진행」 전에는 GENERATION — 승인은 revision 확인·같은 세대 재승인 무변경", SKIP, () => {
  const m = newMember({ limit: 100 });
  const { job, steps: [s] } = newJob(m, [2]);
  claim(m, s);
  const p = call("member_pause", `'${m}'`);
  assert.equal(p.generation, 1); assert.equal(p.paused_steps, 1);
  assert.equal(call("member_pause", `'${m}'`).changed, false);
  assert.equal(stepRow(s), "paused|2|global_pause|-|false");
  assert.equal(entries(s), "reserved:2.00:-");
  assert.equal(claim(m, s).code, "PAUSED");
  assert.equal(call("job_resume", `'${m}', '${job}', 0`).code, "PAUSED");
  assert.equal(call("member_resume", `'${m}'`).generation, 2);
  assert.equal(call("member_resume", `'${m}'`).changed, false);
  assert.equal(claim(m, s).code, "GENERATION");
  assert.equal(call("job_resume", `'${m}', '${job}', 5`).code, "REVISION_CONFLICT");
  const r = call("job_resume", `'${m}', '${job}', 0`);
  assert.equal(r.changed, true); assert.equal(r.generation, 2); assert.equal(r.revision, 1);
  assert.equal(call("job_resume", `'${m}', '${job}', 1`).changed, false);
  assert.equal(q(`select count(*) from public.aif_job_resumes where job_id = '${job}';`), "1");
  const c = claim(m, s);
  assert.equal(c.ok, true); assert.equal(c.fencing_token, 3);
  assert.equal(entries(s), "reserved:2.00:-");
});

test("동의 철회·버전 변경: claim은 CONSENT, 「이어서 진행」은 새 사전 점검 요구(CONSENT_NEW_PREFLIGHT_REQUIRED) — 무변경", SKIP, () => {
  const m = newMember({ limit: 100 });
  const { job, steps: [s] } = newJob(m, [1]);
  q(`update public.aif_member_exec_state set consent_revoked_at = now() where user_id = '${m}';`);
  assert.equal(claim(m, s).code, "CONSENT");
  q(`update public.aif_member_exec_state set consent_revoked_at = null, consent_version = 2 where user_id = '${m}';`);
  assert.equal(claim(m, s).code, "CONSENT");
  assert.equal(call("job_resume", `'${m}', '${job}', 0`).code, "CONSENT_NEW_PREFLIGHT_REQUIRED");
  assert.equal(stepRow(s), "queued|0||-|false"); assert.equal(entries(s), "-");
});

test("두 연결: 회원 중지가 먼저 잠그면 뒤의 송신 허가는 기다린 뒤 거절(토큰 무효) — 의도 기록 0", SKIP, async () => {
  const m = newMember({ limit: 100 });
  const { steps: [s] } = newJob(m, [2]);
  const tok = claim(m, s).fencing_token;
  const { a, b, waiting, blockedByA, tupleOn } = await overlap(`select public.aif_w02_member_pause('${m}');`, `select public.aif_w02_authorize_submit('${m}', '${s}', 1, ${tok});`);
  assert.equal(a.ok, true, a.err); assert.equal(b.ok, true, b.err);
  assert.ok(waiting >= 1, `잠금 대기 증거 없음(${waiting})`); assert.ok(b.ms >= 900, `${b.ms}ms`);
  assert.equal(blockedByA, true); assert.equal(tupleOn, "aif_member_exec_state");
  assert.equal(firstJson(a.out).paused_steps, 1);
  assert.equal(firstJson(b.out).authorized, false);
  assert.equal(stepRow(s), "paused|2|global_pause|-|false");
});

test("두 연결: 송신 허가가 먼저 잠그면 뒤의 회원 중지는 기다린 뒤 그 시도를 멈추지 않고 hold_reason만 — 의도·비용 유지", SKIP, async () => {
  const m = newMember({ limit: 100 });
  const { steps: [s] } = newJob(m, [2]);
  const tok = claim(m, s).fencing_token;
  const { a, b, waiting, blockedByA, tupleOn } = await overlap(`select public.aif_w02_authorize_submit('${m}', '${s}', 1, ${tok});`, `select public.aif_w02_member_pause('${m}');`);
  assert.equal(a.ok, true, a.err); assert.equal(b.ok, true, b.err);
  assert.ok(waiting >= 1, `잠금 대기 증거 없음(${waiting})`); assert.ok(b.ms >= 900, `${b.ms}ms`);
  assert.equal(blockedByA, true); assert.equal(tupleOn, "aif_member_exec_state");
  assert.equal(firstJson(a.out).authorized, true);
  const p = firstJson(b.out); assert.equal(p.paused_steps, 0); assert.equal(p.held_steps, 1);
  assert.equal(stepRow(s), "running|1||global_pause|true");
  assert.equal(entries(s), "reserved:2.00:-");
});

// ── 예산 상한 경계 ──
test("예산 경계: 합계가 상한과 같으면 허용, 넘으면 BUDGET_EXCEEDED(단계 paused budget_limit, 예약 0) — 해제된 예약은 합계에서 빠짐", SKIP, () => {
  const m = newMember({ limit: 12 });
  const { steps: [s1, s2, s3] } = newJob(m, [6, 6, 0.01]);
  assert.equal(claim(m, s1).ok, true);
  assert.equal(claim(m, s2).ok, true);
  assert.equal(userSum(m), "12.00");
  const r = claim(m, s3);
  assert.equal(r.code, "BUDGET_EXCEEDED");
  assert.equal(stepRow(s3), "paused|0|budget_limit|-|false");
  assert.equal(entries(s3), "-");
  assert.equal(userSum(m), "12.00");
});

test("두 연결 예산 경계(서로 다른 작업): 상한 10에 작업 둘의 6·6을 동시에 claim — 뒤 연결은 회원 예산 상한 행에서 앞 연결에 막힌 뒤 BUDGET_EXCEEDED, 합계 6", SKIP, async () => {
  const m = newMember({ limit: 10 });
  const { steps: [s1] } = newJob(m, [6]);
  const { steps: [s2] } = newJob(m, [6]);
  const { a, b, waiting, blockedByA, tupleOn } = await overlap(`select public.aif_w02_claim('${m}', '${s1}', 'server', 60);`, `select public.aif_w02_claim('${m}', '${s2}', 'server', 60);`);
  assert.equal(a.ok, true, a.err); assert.equal(b.ok, true, b.err);
  assert.ok(waiting >= 1, `잠금 대기 증거 없음(${waiting})`); assert.ok(b.ms >= 900, `${b.ms}ms`);
  assert.equal(blockedByA, true, "u1_b의 blocker에 u1_a가 없습니다");
  assert.equal(tupleOn, "aif_budget_limits", "뒤 연결이 예산 상한 행이 아닌 곳에서 기다렸습니다");
  assert.equal(firstJson(a.out).ok, true);
  assert.equal(firstJson(b.out).code, "BUDGET_EXCEEDED");
  assert.equal(userSum(m), "6.00");
  assert.equal(entries(s2), "-");
  assert.equal(stepRow(s2), "paused|0|budget_limit|-|false");
});

test("두 연결 롤백(서로 다른 작업): 앞 연결의 claim이 롤백되면 그 예약·상태는 남지 않고, 예산 상한 행에서 기다리던 뒤 연결은 상한 안에서 성공", SKIP, async () => {
  const m = newMember({ limit: 10 });
  const { steps: [s1] } = newJob(m, [6]);
  const { steps: [s2] } = newJob(m, [6]);
  const { a, b, waiting, blockedByA, tupleOn } = await overlap(`select public.aif_w02_claim('${m}', '${s1}', 'server', 60);`, `select public.aif_w02_claim('${m}', '${s2}', 'server', 60);`, { end: "rollback" });
  assert.equal(a.ok, true, a.err); assert.equal(b.ok, true, b.err);
  assert.ok(waiting >= 1, `잠금 대기 증거 없음(${waiting})`); assert.ok(b.ms >= 900, `${b.ms}ms`);
  assert.equal(blockedByA, true); assert.equal(tupleOn, "aif_budget_limits");
  assert.equal(firstJson(a.out).ok, true); // 롤백 전 응답 — 커밋되지 않음
  assert.equal(firstJson(b.out).ok, true);
  assert.equal(stepRow(s1), "queued|0||-|false"); assert.equal(entries(s1), "-");
  assert.equal(stepRow(s2), "running|1||-|false"); assert.equal(entries(s2), "reserved:6.00:-");
  assert.equal(userSum(m), "6.00");
});

// ── A2: 필수 입력·소유자/시도 묶음·잠금 뒤 시각 ──
test("필수 입력 NULL: 회원·단계·작업·시도·토큰·revision 중 하나라도 NULL이면 INVALID_INPUT — 상태·예약·토큰·revision 무변경", SKIP, () => {
  const m = newMember({ limit: 100 });
  const { job, steps: [s] } = newJob(m, [2]);
  const tok = claim(m, s).fencing_token;
  const before = ledger();
  const rev = () => q(`select revision from public.aif_jobs where id = '${job}';`);
  const rev0 = rev();
  for (const [name, args, key] of [
    ["authorize_submit", `'${m}', '${s}', null, ${tok}`, "code"],
    ["authorize_submit", `'${m}', '${s}', 1, null`, "code"],
    ["authorize_submit", `null, '${s}', 1, ${tok}`, "code"],
    ["authorize_submit", `'${m}', null, 1, ${tok}`, "code"],
    ["claim", `'${m}', null, 'server', 60`, "code"],
    ["claim", `null, '${s}', 'server', 60`, "code"],
    ["expire_lease", `'${m}', null`, "code"],
    ["job_resume", `'${m}', '${job}', null`, "code"],
    ["job_resume", `'${m}', null, 0`, "code"],
    ["job_cancel", `'${m}', null`, "code"],
    ["job_cancel", `null, '${job}'`, "code"],
    ["member_pause", "null", "code"],
    ["member_resume", "null", "code"],
  ]) assert.equal(call(name, args)[key], "INVALID_INPUT", `${name}(${args})`);
  assert.equal(ledger(), before);
  assert.equal(rev(), rev0);
  assert.equal(stepRow(s), "running|1||-|false");
});

test("소유자·시도 묶음: 작업과 소유자가 다른 단계, 단계와 소유자·시도가 다른 예약은 스키마가 거절(복합 외래 키)", SKIP, () => {
  const a = newMember({ limit: 100 }), b = newMember({ limit: 100 });
  const { job } = newJob(a, []);
  const bad = run(`insert into public.aif_job_steps (job_id, user_id, step_key, attempt, request_key, estimated_cost) values ('${job}', '${b}', 'x', 1, 'rk-bad-owner-${job}', 1);`);
  assert.equal(bad.ok, false); assert.match(errOf(bad), /aif_job_steps_job_owner_fk/);
  const { steps: [s] } = newJob(a, [1]);
  const e1 = run(`insert into public.aif_budget_entries (user_id, step_id, attempt, currency, amount, budget_day, cost_status) values ('${b}', '${s}', 1, 'XTS', 1, current_date, 'reserved');`);
  assert.equal(e1.ok, false); assert.match(errOf(e1), /aif_budget_entries_step_owner_attempt_fk/);
  const e2 = run(`insert into public.aif_budget_entries (user_id, step_id, attempt, currency, amount, budget_day, cost_status) values ('${a}', '${s}', 2, 'XTS', 1, current_date, 'reserved');`);
  assert.equal(e2.ok, false); assert.match(errOf(e2), /aif_budget_entries_step_owner_attempt_fk/);
  const own = run(`update public.aif_job_steps set user_id = '${b}' where id = '${s}';`);
  assert.equal(own.ok, false);
  assert.equal(entries(s), "-");
});

// ── 시간 경계용 확인 지점(A3) ──
// A(postgres)는 잠금 SQL 실행 뒤 DB 시각이 boundary+300ms를 넘을 때까지 DB 안에서 기다렸다가 해제 시각을 출력하고 커밋한다.
// 감시: (1) A가 잠금을 잡고 대기 루프에 들어갔는지 (2) B가 A에 막혀 기다리는지와 그 순간 DB 시각·B query_start가 경계 전인지 를 DB에서 확인한다.
async function poll(sql, ok, label, ms = 8000) {
  const until = Date.now() + ms;
  for (;;) { const v = q(sql); if (ok(v)) return v; if (Date.now() > until) throw new Error(`확인 지점 시간 초과: ${label} (${v})`); await wait(50); }
}
async function boundaryRace({ lockSql, boundary, bSql }) {
  const a = session(`set application_name = 'u1_a';\nbegin;\n${lockSql}\nselect 'locked';\n
/* u1_barrier */ do $b$ begin while clock_timestamp() <= '${boundary}'::timestamptz + interval '300 milliseconds' loop perform pg_sleep(0.02); end loop; end $b$;
select 'released|' || to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US');\ncommit;`);
  await poll(`select count(*) from pg_stat_activity where datname = '${DB}' and application_name = 'u1_a' and state = 'active' and query like '%u1_barrier%';`, (v) => v === "1", "A 잠금·대기 진입");
  const b = session(`set application_name = 'u1_b';\nset role service_role;\n${bSql}`);
  const seen = await poll(`select coalesce((select (a.pid = any(pg_blocking_pids(b.pid)))::text || '|' || (clock_timestamp() < '${boundary}'::timestamptz)::text || '|' || (b.query_start < '${boundary}'::timestamptz)::text
      from pg_stat_activity b, pg_stat_activity a where b.datname = '${DB}' and a.datname = '${DB}' and b.application_name = 'u1_b' and a.application_name = 'u1_a' and b.wait_event_type = 'Lock'), 'none');`,
    (v) => v.startsWith("true|"), "B가 A에 막혀 대기");
  const [blocked, waitBefore, startBefore] = seen.split("|");
  const ra = await a, rb = await b;
  const rel = lines(ra.out).find((l) => l.startsWith("released|"));
  const releasedAfter = rel ? q(`select ('${rel.slice(9)}'::timestamp at time zone 'UTC') > '${boundary}'::timestamptz;`) : "f";
  return { a: ra, b: rb, blocked: blocked === "true", waitBefore: waitBefore === "true", startBefore: startBefore === "true", releasedAfter: releasedAfter === "t" };
}
const assertBoundary = (r) => {
  assert.equal(r.a.ok, true, r.a.err); assert.equal(r.b.ok, true, r.b.err);
  assert.equal(r.blocked, true, "B가 A에 막힌 것을 보지 못했습니다");
  assert.equal(r.startBefore, true, "B의 호출이 경계 뒤에 시작됐습니다");
  assert.equal(r.waitBefore, true, "B의 대기를 경계 뒤에야 보았습니다");
  assert.equal(r.releasedAfter, true, "A가 경계 전에 잠금을 풀었습니다");
};

test("경계 시험 — 송신 허가: B는 임대 만료 전에 시작해 A에 막혀 기다리고, A는 만료 뒤에 풀어 B는 LEASE_EXPIRED(의도 0)", SKIP, async () => {
  const m = newMember({ limit: 100 });
  const { job, steps: [s] } = newJob(m, [2]);
  const tok = claim(m, s, 3).fencing_token;
  const boundary = q(`select lease_until from public.aif_job_steps where id = '${s}';`);
  const r = await boundaryRace({ lockSql: `select 1 from public.aif_jobs where id = '${job}' for update;`, boundary,
    bSql: `select public.aif_w02_authorize_submit('${m}', '${s}', 1, ${tok});` });
  assertBoundary(r);
  assert.equal(firstJson(r.b.out).code, "LEASE_EXPIRED");
  assert.equal(stepRow(s), "running|1||-|false");
});

test("경계 시험 — 만료 처리: B는 만료 전에 시작해 기다리고, A가 만료 뒤에 풀면 B는 잠금 뒤 시각으로 만료를 판정(paused executor_offline)", SKIP, async () => {
  const m = newMember({ limit: 100 });
  const { job, steps: [s] } = newJob(m, [2]);
  claim(m, s, 3);
  const boundary = q(`select lease_until from public.aif_job_steps where id = '${s}';`);
  const r = await boundaryRace({ lockSql: `select 1 from public.aif_jobs where id = '${job}' for update;`, boundary,
    bSql: `select public.aif_w02_expire_lease('${m}', '${s}');` });
  assertBoundary(r);
  assert.equal(firstJson(r.b.out).status, "paused");
  assert.equal(stepRow(s), "paused|2|executor_offline|-|false");
  assert.equal(entries(s), "reserved:2.00:-");
});

test("경계 시험 — 자정(합성 시간대): B는 지역 자정 전에 시작해 예산 상한 행에서 기다리고, A가 자정 뒤에 풀면 새 예약 날짜는 다음 날", SKIP, async () => {
  const sec = Number(q(`select floor(extract(epoch from clock_timestamp()))::bigint % 86400;`));
  let off = ((86396 - sec) % 86400 + 86400) % 86400; if (off > 43200) off -= 86400;
  const abs = Math.abs(off), hh = String(Math.floor(abs / 3600)).padStart(2, "0"), mm = String(Math.floor((abs % 3600) / 60)).padStart(2, "0"), ss = String(abs % 60).padStart(2, "0");
  const tz = `SYN${off >= 0 ? "-" : "+"}${hh}:${mm}:${ss}`; // POSIX 표기는 동쪽(UTC보다 앞섬)이 음수
  const [localNow, d0, boundary] = q(`select to_char(clock_timestamp() at time zone '${tz}', 'HH24:MI:SS') || '|' || (clock_timestamp() at time zone '${tz}')::date
    || '|' || ((date_trunc('day', clock_timestamp() at time zone '${tz}') + interval '1 day') at time zone '${tz}');`).split("|");
  assert.match(localNow, /^23:59:5[2-7]$/, `합성 시간대 지역 시각이 자정 직전이 아닙니다: ${localNow}`);
  const m = newMember({ limit: 100, tz });
  const { steps: [s] } = newJob(m, [3]);
  const r = await boundaryRace({ lockSql: `select 1 from public.aif_budget_limits where user_id = '${m}' for update;`, boundary,
    bSql: `select public.aif_w02_claim('${m}', '${s}', 'server', 60);` });
  assertBoundary(r);
  const nextDay = q(`select ('${d0}'::date + 1)::text;`);
  assert.equal(firstJson(r.b.out).budget_day, nextDay);
  assert.equal(q(`select budget_day from public.aif_budget_entries where step_id = '${s}';`), nextDay);
  // 재사용: 저장된 날짜(합성 값)와 금액을 그대로 쓴다
  q(`update public.aif_budget_entries set budget_day = '2000-01-01' where step_id = '${s}';`);
  expireNow(s); call("expire_lease", `'${m}', '${s}'`);
  const re = claim(m, s);
  assert.equal(re.ok, true); assert.equal(re.budget_day, "2000-01-01");
  assert.equal(q(`select budget_day || ':' || amount::numeric(12,2) || ':' || count(*) over () from public.aif_budget_entries where step_id = '${s}';`), "2000-01-01:3.00:1");
});

test("경계 시험 — 기존 예약 행 잠금: 재사용 claim이 예약 행에서 기다렸다면 임대 시작은 A 해제 뒤 시각(결정 시각이 그 잠금 뒤)", SKIP, async () => {
  const m = newMember({ limit: 100 });
  const { steps: [s] } = newJob(m, [2]);
  claim(m, s); expireNow(s); call("expire_lease", `'${m}', '${s}'`);
  const boundary = q(`select clock_timestamp() + interval '1500 milliseconds';`);
  const r = await boundaryRace({ lockSql: `select 1 from public.aif_budget_entries where step_id = '${s}' for update;`, boundary,
    bSql: `select public.aif_w02_claim('${m}', '${s}', 'server', 60);` });
  assertBoundary(r);
  assert.equal(firstJson(r.b.out).ok, true);
  assert.equal(q(`select (lease_until - interval '60 seconds') > '${boundary}'::timestamptz from public.aif_job_steps where id = '${s}';`), "t", "임대 시작이 예약 행 잠금 전 시각입니다");
  assert.equal(entries(s), "reserved:2.00:-");
});

// ── 원복 ──
test("원복: 행이 남아 있으면 거절·무변경 / 트랜잭션 없이 실행하면 잠금 단계에서 멈춤 / 다른 트랜잭션이 쓰는 중이면 기다리지 않고 즉시 55P03로 멈춤(교착 대기 0) / 빈 상태에서만 적용 전 모양으로", SKIP, async () => {
  const applied = shape();
  const beforeRows = ledger();
  const r = run(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(r.ok, false); assert.match(errOf(r), /AIF_W02_U1_ROLLBACK_REFUSED: rows exist/);
  assert.equal(ledger(), beforeRows); assert.equal(shape(), applied);
  // 실행 중 호출(정지 전제가 깨짐): A가 claim 트랜잭션을 연 채 → 원복은 기다리지 않고 즉시 멈춤
  const m = newMember({ limit: 100 });
  const { steps: [s] } = newJob(m, [1]);
  const inFlight = await overlap(`select public.aif_w02_claim('${m}', '${s}', 'server', 60);`, `begin;\n${ROLLBACK}\ncommit;`, { roleB: "postgres", sleepS: 2 });
  assert.equal(inFlight.a.ok, true, inFlight.a.err);
  assert.equal(inFlight.b.ok, false); assert.match(errOf(inFlight.b), /could not obtain lock on relation/);
  assert.ok(inFlight.b.ms < 1500, `원복이 기다렸습니다(${inFlight.b.ms}ms)`);
  assert.equal(inFlight.blockedByA, false, "원복이 대기 상태로 관측됐습니다");
  assert.equal(shape(), applied);
  q(`delete from public.aif_jobs; delete from public.aif_budget_limits; delete from public.aif_member_exec_state;`);
  // 트랜잭션 없이: 잠금 단계에서 멈추고 아무것도 지우지 않는다
  const noTx = run(ROLLBACK);
  assert.equal(noTx.ok, false); assert.match(errOf(noTx), /LOCK TABLE can only be used in transaction blocks/);
  assert.equal(shape(), applied);
  // 빈 표라도 다른 트랜잭션이 쓰는 중(미커밋 삽입)이면 즉시 멈추고, 그 행은 커밋 뒤 남는다
  const u = uid();
  q(`insert into auth.users (id, email) values ('${u}', 'race@example.test');`);
  const w = await overlap(`insert into public.aif_member_exec_state (user_id, consent_version) values ('${u}', 1);`,
    `begin;\n${ROLLBACK}\ncommit;`, { roleA: "postgres", roleB: "postgres", sleepS: 2 });
  assert.equal(w.a.ok, true, w.a.err);
  assert.equal(w.b.ok, false); assert.match(errOf(w.b), /could not obtain lock on relation/);
  assert.ok(w.b.ms < 1500, `원복이 기다렸습니다(${w.b.ms}ms)`);
  assert.equal(shape(), applied);
  assert.equal(q(`select count(*) from public.aif_member_exec_state where user_id = '${u}';`), "1");
  q(`delete from public.aif_member_exec_state;`);
  q(`begin;\n${ROLLBACK}\ncommit;`);
  assert.equal(shape(), BEFORE_SHAPE);
});
