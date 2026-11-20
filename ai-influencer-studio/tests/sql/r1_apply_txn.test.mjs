// R1 적용판(aif_r1_scheduler_apply.sql — 원본에서 최상위 begin;/commit; 두 줄만 뺀 것)의 트랜잭션 격리 시험
// (2026-11-20, CC-SNS-01, Master msg_f7be21356553 SNS-R1-TRANSACTION-CANDIDATE A1).
// 실행: node --test tests/sql/r1_apply_txn.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 qa_aif_r1tx_<시나리오> DB만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다. 운영·공유 DB 접속 0.
// 무엇을 보는가
//   0) 적용판 = 원본 - 두 줄(글자 그대로), 원본 파일 지문(md5) 그대로
//   1) 감싸기 안(실행 도구가 begin…이력 기록…commit으로 감싼다고 가정한 모양): 정상 적용 · 결과 지문 = 원본 후보를 그대로 실행한 결과 지문
//   2) 감싸기 안에서 마지막에 실패를 넣으면(적용 뒤·이력 뒤 오류) 전체 취소 — 전후 지문·행·이력 0
//   3) 감싸기 안에서 이력 기록이 실패하면(같은 버전이 이미 있음) 전체 취소
//   4) 감싸기 없음(psql 파일 실행 = 문장마다 자동 확정): lock table에서 멈추고 전후 지문 그대로
//   5) 문장 전체를 한 번에 보냄(psql -c = 한 번의 단순 질의, 서버의 암묵적 트랜잭션): 관찰 결과를 기록 + 끝에 실패를 넣으면 전체 취소되는지
// ★ 한계: 이 시험은 「실행 도구가 감싼다면」을 흉내 낼 뿐이다. Supabase 적용 도구(apply_migration / Management API)가 실제로 감싸는지,
//   이력 기록이 같은 트랜잭션인지는 공식 문서에 없고 여기서 증명하지 못한다(KB 권고와 도구 원자성 증거는 별개).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const lf = (t) => t.replace(/\r\n/g, "\n");
const CAND_BYTES = readFileSync(join(HERE, "candidates", "aif_r1_scheduler_candidate.sql"));
const CANDIDATE = lf(CAND_BYTES.toString("utf8"));
const APPLY = lf(readFileSync(join(HERE, "candidates", "aif_r1_scheduler_apply.sql"), "utf8"));
const ORIGINAL_MD5 = "be63ca042982b95ae84e3397341f1177"; // 고정 SHA 670c4f6b3의 원본 파일 바이트

const MIG = lf(readFileSync(join(HERE, "..", "..", "supabase", "migrations", "20261020120000_insta_schedule_v1_15.sql"), "utf8"));
const START = "create table if not exists public.aif_member_scheduler (";
const END = "create policy aif_member_scheduler_select_own on public.aif_member_scheduler for select to authenticated using (auth.uid() = user_id);";
const si = MIG.indexOf(START), ei = MIG.indexOf(END);
if (si < 0 || ei < si || MIG.indexOf(START, si + 1) >= 0) throw new Error("마이그레이션에서 aif_member_scheduler 정의를 하나로 찾지 못했습니다 — 시험을 시작하지 않습니다.");
const SCHEDULER_TABLE = MIG.slice(si, ei + END.length);

// r1_scheduler.test.mjs와 같은 대역 + 실행 도구의 이력 표 대역
const FIXTURE = `
create schema if not exists auth;
grant usage on schema public, auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, is_admin boolean not null default false);
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;
grant select on public.profiles to service_role;
${SCHEDULER_TABLE}
grant all on public.aif_member_scheduler to anon, authenticated, service_role;
create schema if not exists supabase_migrations;
create table supabase_migrations.schema_migrations (version text primary key, name text);`;
const U = { admin: "00000000-0000-4000-8000-0000000000a1", m1: "00000000-0000-4000-8000-0000000000b1", m2: "00000000-0000-4000-8000-0000000000b2" };
const SEED = `
insert into auth.users (id, email) values ('${U.admin}', 'admin@example.test'), ('${U.m1}', 'm1@example.test'), ('${U.m2}', 'm2@example.test');
insert into public.profiles (id, is_admin) values ('${U.admin}', true), ('${U.m1}', false), ('${U.m2}', false);
insert into public.aif_member_scheduler (user_id, mode, token_hash) values ('${U.m1}', 'vercel', 'unset-${U.m1}'), ('${U.m2}', 'cronjob', 'unset-${U.m2}');`;
const HISTORY = "insert into supabase_migrations.schema_migrations (version, name) values ('20261120000000', 'aif_r1_scheduler');";

const TARGET = requireLocalFixtureTarget();
const SKIP = TARGET.available ? {} : { skip: TARGET.reason };
const run = (sql, db, extra) => {
  const r = extra ? TARGET.docker.runSync(TARGET.docker.psqlArgs(db, extra)) : TARGET.docker.runSync(TARGET.docker.psqlArgs(db), { input: sql });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
};
const q = (sql, db) => { const r = run(sql, db); assert.equal(r.ok, true, `SQL 실패: ${r.err}\n${sql.slice(0, 200)}`); return r.out; };
const errOf = (r) => r.err.replace(/^[\s\S]*?ERROR:\s*/, "").split("\n")[0];

// public 스키마 전체 지문(칸·표·보안·권한·제약·정책·함수 본문·함수 권한·설정·색인·트리거) + 기존 행 + 이력 수
const FP = `
select md5(coalesce(string_agg(x, E'\\n' order by x), '')) from (
  select 'col ' || table_name || '.' || column_name || ':' || data_type || ':' || is_nullable || ':' || coalesce(column_default, '-') x from information_schema.columns where table_schema = 'public'
  union all select 'rel ' || c.relname || ':' || c.relkind::text || ':' || c.relrowsecurity::text || ':' || coalesce(c.relacl::text, '-') from pg_class c where c.relnamespace = 'public'::regnamespace
  union all select 'con ' || conrelid::regclass::text || '.' || conname || ':' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
  union all select 'pol ' || tablename || '.' || policyname || ':' || cmd || ':' || roles::text || ':' || coalesce(qual, '-') || ':' || coalesce(with_check, '-') from pg_policies where schemaname = 'public'
  union all select 'fn ' || p.oid::regprocedure::text || ':' || md5(pg_get_functiondef(p.oid)) || ':' || coalesce(p.proacl::text, '-') || ':' || coalesce(array_to_string(p.proconfig, ','), '-') || ':' || p.prosecdef::text from pg_proc p where p.pronamespace = 'public'::regnamespace
  union all select 'idx ' || indexname || ':' || indexdef from pg_indexes where schemaname = 'public'
  union all select 'trg ' || tgrelid::regclass::text || '.' || tgname from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace)
) s;`;
const ROWS = "select string_agg(user_id::text || ':' || mode || ':' || active::text || ':' || paused::text || ':' || token_hash, ',' order by user_id) from public.aif_member_scheduler;";
const snap = (db) => ({ fp: q(FP, db), rows: q(ROWS, db), history: q("select count(*) from supabase_migrations.schema_migrations;", db), allowlist: q("select (to_regclass('public.aif_platform_scheduler_allowlist') is not null)::text;", db) });

// 시나리오마다 새 DB — 만든 것만 oid 대조 뒤 지운다
const created = new Map();
function fresh(name) {
  const db = `qa_aif_r1tx_${name}`;
  assert.equal(q(`select count(*) from pg_database where datname = '${db}';`, "postgres"), "0", `${db}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${db};`, "postgres");
  const oid = q(`select oid from pg_database where datname = '${db}';`, "postgres");
  assert.match(oid, /^[0-9]+$/);
  created.set(db, oid);
  q(FIXTURE, db); q(SEED, db);
  return db;
}
after(() => {
  for (const [db, oid] of created) {
    const now = run(`select oid from pg_database where datname = '${db}';`, "postgres");
    if (!now.ok || now.out !== oid) throw new Error(`${db}의 oid가 만든 것과 다릅니다 — 지우지 않았습니다.`);
    const drop = run(`drop database ${db} with (force);`, "postgres");
    if (!drop.ok) throw new Error(`${db}를 지우지 못했습니다: ${drop.err}`);
  }
  if (TARGET.available) {
    const left = run("select count(*) from pg_database where datname like 'qa\\_aif\\_r1tx\\_%';", "postgres");
    if (!left.ok || left.out !== "0") throw new Error(`시험 DB가 남아 있습니다: ${left.out}`);
  }
});

// ── 0. 파일 대조(DB 없음) ──
test("적용판 = 원본에서 최상위 begin;·commit; 두 줄만 뺀 것, 원본 지문 그대로", () => {
  assert.equal(createHash("md5").update(CAND_BYTES).digest("hex"), ORIGINAL_MD5, "원본 파일이 고정 SHA 때와 다릅니다");
  const marker = "-- ===== 아래부터 원본 본문(두 줄 제외) =====\n";
  const at = APPLY.indexOf(marker);
  assert.ok(at > 0 && APPLY.indexOf(marker, at + 1) < 0, "적용판 머리 표시가 하나가 아닙니다");
  const body = APPLY.slice(at + marker.length);
  const lines = CANDIDATE.split("\n");
  assert.equal(lines.filter((l) => l === "begin;").length, 1); assert.equal(lines.filter((l) => l === "commit;").length, 1);
  assert.equal(body, lines.filter((l) => l !== "begin;" && l !== "commit;").join("\n"), "두 줄 말고 다른 차이가 있습니다");
  assert.ok(!/^\s*(begin|commit|rollback|start transaction|end)\s*;/im.test(body), "적용판에 최상위 트랜잭션 문장이 남아 있습니다");
});

// 원본 후보를 그대로 실행한 결과 — 비교 기준
let REF_FP = null;
test("기준: 원본 후보(begin…commit 포함)를 그대로 실행한 결과 지문", SKIP, () => {
  const db = fresh("ref");
  q(CANDIDATE, db);
  REF_FP = q(FP, db);
  assert.equal(q("select (to_regclass('public.aif_platform_scheduler_allowlist') is not null)::text;", db), "true");
});

// ── 1. 감싸기 안 정상 ──
test("감싸기 안: begin → 적용판 → 이력 기록 → commit 이 정상이고, 결과 지문이 원본 후보와 같다", SKIP, () => {
  const db = fresh("wrapped_ok");
  const before = snap(db);
  const r = run(`begin;\n${APPLY}\n${HISTORY}\ncommit;`, db);
  assert.equal(r.ok, true, r.err);
  assert.doesNotMatch(r.err, /there is already a transaction in progress|there is no transaction in progress/, "적용판 안에 트랜잭션 문장이 남아 경고가 났습니다");
  const now = snap(db);
  assert.equal(now.fp, REF_FP, "원본 후보 결과와 지문이 다릅니다");
  assert.notEqual(now.fp, before.fp); assert.equal(now.rows, before.rows, "기존 행이 바뀌었습니다");
  assert.equal(now.history, "1"); assert.equal(now.allowlist, "true");
});

// ── 2. 감싸기 안 마지막 실패 → 전체 취소 ──
test("감싸기 안: 적용판·이력 뒤 마지막에 실패를 넣으면 전체 취소 — 전후 지문·행 같고 이력 0", SKIP, () => {
  const db = fresh("wrapped_fail_last");
  const before = snap(db);
  const r = run(`begin;\n${APPLY}\n${HISTORY}\nselect 1 / 0;\ncommit;`, db);
  assert.equal(r.ok, false); assert.match(errOf(r), /division by zero/);
  assert.deepEqual(snap(db), before);
  // 같은 DB에서 다시 감싸기 안 정상 실행 → 정상 적용(취소가 흔적을 남기지 않았다)
  assert.equal(run(`begin;\n${APPLY}\n${HISTORY}\ncommit;`, db).ok, true);
  assert.equal(q(FP, db), REF_FP);
});

// ── 3. 감싸기 안 이력 기록 실패 → 전체 취소 ──
test("감싸기 안: 이력 기록이 실패하면(같은 버전이 이미 있음) R1 변경도 함께 취소", SKIP, () => {
  const db = fresh("wrapped_fail_history");
  q(HISTORY, db);
  const before = snap(db);
  const r = run(`begin;\n${APPLY}\n${HISTORY}\ncommit;`, db);
  assert.equal(r.ok, false); assert.match(errOf(r), /duplicate key value violates unique constraint/);
  assert.deepEqual(snap(db), before);
});

// ── 4. 감싸기 없음(파일 실행, 문장마다 자동 확정) ──
test("감싸기 없음(psql 파일 실행): lock table에서 멈추고 전후 지문·행·이력 그대로", SKIP, () => {
  const db = fresh("unwrapped_file");
  const before = snap(db);
  const r = run(APPLY, db);
  assert.equal(r.ok, false);
  assert.match(errOf(r), /LOCK TABLE can only be used in transaction blocks/);
  assert.match(r.err, /SET LOCAL can only be used in transaction blocks/, "set local 경고가 먼저 나와야 합니다(기록용)");
  assert.deepEqual(snap(db), before);
});

// ── 5. 한 번의 단순 질의(서버의 암묵적 트랜잭션) ──
let SIMPLE_QUERY_RESULT = null;
test("한 번에 보냄(psql -c): 관찰 결과 기록 — 성공이면 원본과 같은 지문, 실패면 무변경", SKIP, () => {
  const db = fresh("simple_query");
  const before = snap(db);
  const r = run(null, db, ["-c", APPLY]);
  const now = snap(db);
  if (r.ok) {
    SIMPLE_QUERY_RESULT = "성공";
    assert.equal(now.fp, REF_FP); assert.equal(now.rows, before.rows);
  } else {
    SIMPLE_QUERY_RESULT = "실패: " + errOf(r);
    assert.deepEqual(now, before);
  }
  console.log(`[관찰] 적용판 한 번의 단순 질의 → ${SIMPLE_QUERY_RESULT}`);
});

test("한 번에 보냄(psql -c) + 끝에 실패: 전체 취소 — 전후 지문·행·이력 그대로", SKIP, () => {
  const db = fresh("simple_query_fail");
  const before = snap(db);
  const r = run(null, db, ["-c", `${APPLY}\n${HISTORY}\nselect 1 / 0;`]);
  assert.equal(r.ok, false);
  // 주입점 단언(Mac msg_b965309ae286 · Master msg_904258068fc4): 실패가 앞 문장이 아니라 마지막 주입(1/0)에서 났어야 한다
  assert.match(errOf(r), /^division by zero$/, "마지막 주입 전에 다른 문장이 실패했습니다: " + errOf(r));
  assert.deepEqual(snap(db), before);
  console.log(`[관찰] 끝 실패 주입 → ${errOf(r)}`);
});

test("판별력: 앞 문장이 실패하면(적용판 0단계 거절) 같은 단언은 성립하지 않는다 — 주입점 단언이 실제로 가른다", SKIP, () => {
  const db = fresh("simple_query_early_fail");
  q("alter table public.aif_member_scheduler disable row level security;", db); // 적용판 0단계가 거절할 상태
  const before = snap(db);
  const r = run(null, db, ["-c", `${APPLY}\n${HISTORY}\nselect 1 / 0;`]);
  assert.equal(r.ok, false);
  assert.doesNotMatch(errOf(r), /^division by zero$/, "앞 문장이 실패했는데 주입점 오류로 보입니다");
  assert.match(errOf(r), /AIF_R1_APPLY_REFUSED: row level security is off/);
  assert.deepEqual(snap(db), before);
});
