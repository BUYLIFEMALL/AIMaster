// D2 적용판(aif_quota_state_apply.sql)의 트랜잭션 격리 시험 — 2026-11-24, CC-SNS-01, 적용 준비표 docs/APPLY_PREP_20261124_R1_D2.md.
// 실행: node --test tests/sql/d2_apply_txn.test.mjs   (npm test에는 포함되지 않는다)
// 격리: 로컬 Docker 컨테이너 aww-pg-test에 새 DB qa_aif_d2tx_20261124만 만들고(이미 있으면 중단) 끝나면 그 DB만(oid 일치 확인) 지운다. 운영·공유 DB 접속 0.
// 기초: a1_it_policy.test.mjs와 같은 대역 표 + 중앙 정책 함수 원문(0068) + AIF 자산 마이그레이션 4개.
// 무엇을 보는가
//   0) 적용판 = 원본 후보에서 최상위 begin;/commit; 두 줄을 빼고 그 자리에 안전 장치 2줄(+설명 주석)만 넣은 것, 원본 md5 그대로
//   1) 기준: 원본 후보(begin…commit 포함)를 그대로 실행한 결과 지문
//   2) 감싸기 안(begin → 적용판 → 이력 기록 → commit): 결과 지문 = 기준
//   3) 감싸기 안에서 마지막에 실패: 전체 취소 — 함수 본문·새 함수·이력 그대로
//   4) 감싸기 없음(psql 파일 실행 = 문장마다 확정): lock table에서 멈추고 아무것도 바뀌지 않음 ← 원본에는 없던 보호(이번에 더한 이유)
// ★ 한계: 「실행 도구가 감싼다면」을 흉내 낼 뿐이다. 운영 적용 도구가 실제로 감싸는지는 여기서 증명하지 못한다(R1 시험과 같은 한계).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_d2tx_20261124";
const lf = (t) => t.replace(/\r\n/g, "\n");
const CAND_BYTES = readFileSync(join(HERE, "candidates", "aif_quota_state_candidate.sql"));
const CANDIDATE = lf(CAND_BYTES.toString("utf8"));
const APPLY = lf(readFileSync(join(HERE, "candidates", "aif_quota_state_apply.sql"), "utf8"));
const ROLLBACK = lf(readFileSync(join(HERE, "candidates", "aif_quota_state_rollback.sql"), "utf8"));
const ORIGINAL_MD5 = "b3ad8688f539fb6d265e928c6832d577"; // 기준 커밋 c1c5c92e5의 후보 파일 바이트

const MIG = join(HERE, "..", "..", "supabase", "migrations");
const MIGRATIONS = ["20261118120000_aif_assets_a1.sql", "20261118130000_aif_assets_p2_missing.sql", "20261118140000_aif_assets_p3_summary.sql", "20261119100000_aif_assets_grants_fix.sql"]
  .map((f) => lf(readFileSync(join(MIG, f), "utf8")));
const centralText = lf(readFileSync(join(HERE, "..", "..", "..", "supabase", "migrations", "0068_storage_posted_retention.sql"), "utf8"));
const START = "create function public.member_storage_policy(uid uuid)";
const END = "grant execute on function public.member_storage_policy(uuid) to service_role;";
const si = centralText.indexOf(START), ei = centralText.indexOf(END);
if (si < 0 || ei < si || centralText.indexOf(START, si + 1) >= 0) throw new Error("0068에서 member_storage_policy 정의를 하나로 찾지 못했습니다 — 시험을 시작하지 않습니다.");
const CENTRAL_POLICY = centralText.slice(si, ei + END.length);

// a1_it_policy.test.mjs와 같은 대역 표 + 실행 도구의 이력 표 대역
const TABLES = `
create schema if not exists auth;
create schema if not exists storage;
create schema if not exists supabase_migrations;
create table supabase_migrations.schema_migrations (version text primary key, name text, statements text[]);
grant usage on schema public, auth, storage to anon, authenticated, service_role;
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table public.storage_plans (slug text primary key, name text not null, quota_bytes bigint not null, retention_days integer, posted_retention_days integer);
create table public.member_grades (id uuid primary key, slug text, storage_plan_slug text references public.storage_plans(slug));
create table public.profiles (
  id uuid primary key,
  retention_exempt boolean not null default false,
  retention_exempt_manual boolean not null default false,
  grade_id uuid references public.member_grades(id),
  storage_override_until timestamptz,
  storage_quota_override_bytes bigint,
  storage_retention_override_days integer,
  storage_retention_override_unlimited boolean not null default false
);
create table public.pricing_plans (id uuid primary key, storage_plan_slug text references public.storage_plans(slug));
create table public.subscriptions (id uuid primary key default gen_random_uuid(), user_id uuid not null, pricing_plan_id uuid references public.pricing_plans(id), status text not null, expires_at timestamptz);
create table public.member_storage_usage (user_id uuid primary key references public.profiles(id) on delete cascade, bytes bigint not null default 0,
  file_count integer not null default 0, by_bucket jsonb not null default '{}'::jsonb, measured_at timestamptz not null default now());
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text not null, name text not null, metadata jsonb, created_at timestamptz default now(), unique (bucket_id, name));
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
grant select on public.profiles to service_role;`;

const TARGET = requireLocalFixtureTarget();
const AVAILABLE = TARGET.available;
const SKIP = AVAILABLE ? {} : { skip: TARGET.reason };
const psqlArgs = (db) => TARGET.docker.psqlArgs(db);
function run(sql, db = DB) {
  const r = TARGET.docker.runSync(psqlArgs(db), { input: sql });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}
function q(sql, db = DB) { const r = run(sql, db); assert.equal(r.ok, true, `SQL 실패: ${r.err}\n${sql.slice(0, 300)}`); return r.out; }

const FNS = ["aif_asset_usage_estimate", "aif_asset_precheck", "aif_asset_reserve", "aif_asset_quota_snapshot"];
/** 함수 이름·인자·본문 md5·소유자·권한 — 적용 전후·원복 뒤를 견준다 */
const fingerprint = () => q(`select coalesce(string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || '):' || md5(p.prosrc) || ':' || pg_get_userbyid(p.proowner) || ':' || coalesce(p.proacl::text, '-')
    || ':' || coalesce(obj_description(p.oid, 'pg_proc'), '-'), ',' order by p.proname), '-')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (${FNS.map((x) => `'${x}'`).join(",")});`);
const history = () => q(`select count(*) from supabase_migrations.schema_migrations;`);
const wrapped = (body, { failAtEnd = false } = {}) => `begin;\n${body}\ninsert into supabase_migrations.schema_migrations (version, name) values ('20261124990000', 'aif_quota_state_apply');\n${failAtEnd ? "select 1/0;\n" : ""}commit;`;

let createdOid = null, BEFORE = null, BASELINE = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(TABLES);
  q(CENTRAL_POLICY);
  for (const m of MIGRATIONS) q(m);
  BEFORE = fingerprint();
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

test("적용판 = 원본에서 최상위 begin;·commit;을 빼고 그 자리에 안전 장치 2줄(+주석 2줄)만, 원본 지문 그대로", () => {
  assert.equal(createHash("md5").update(CAND_BYTES).digest("hex"), ORIGINAL_MD5, "원본 후보 파일이 고정 지문과 다릅니다");
  const lines = CANDIDATE.split("\n");
  const bi = lines.findIndex((l) => /^\s*begin\s*;\s*$/i.test(l)), ci = lines.findIndex((l) => /^\s*commit\s*;\s*$/i.test(l));
  const body = APPLY.slice(APPLY.indexOf("-- ===== 아래부터 원본 본문") ).split("\n").slice(1);
  const guard = body.slice(bi, bi + 4);
  assert.equal(guard[2], "set local lock_timeout = '10s';");
  assert.equal(guard[3], "lock table public.aif_assets in share row exclusive mode;");
  assert.ok(guard[0].startsWith("-- ") && guard[1].startsWith("-- "));
  assert.deepEqual([...body.slice(0, bi), ...body.slice(bi + 4)], [...lines.slice(0, bi), ...lines.slice(bi + 1, ci), ...lines.slice(ci + 1)], "원본 본문(두 줄 제외)이 글자 그대로여야 합니다");
  assert.doesNotMatch(APPLY, /^\s*(begin|commit)\s*;\s*$/im);
});

test("기준: 원본 후보(begin…commit 포함)를 그대로 실행한 결과 지문 → 원복하면 적용 전과 같다", SKIP, () => {
  q(CANDIDATE);
  BASELINE = fingerprint();
  assert.notEqual(BASELINE, BEFORE);
  assert.match(BASELINE, /aif_asset_quota_snapshot\(/);
  q(ROLLBACK);
  assert.equal(fingerprint(), BEFORE);
});

test("감싸기 안: begin → 적용판 → 이력 기록 → commit 이 정상이고, 결과 지문이 원본 후보와 같다 → 원복", SKIP, () => {
  q(wrapped(APPLY));
  assert.equal(fingerprint(), BASELINE);
  assert.equal(history(), "1");
  q(ROLLBACK);
  q(`delete from supabase_migrations.schema_migrations;`);
  assert.equal(fingerprint(), BEFORE);
});

test("감싸기 안: 적용판·이력 뒤 마지막에 실패를 넣으면 전체 취소 — 함수·새 함수·이력 그대로", SKIP, () => {
  const r = run(wrapped(APPLY, { failAtEnd: true }));
  assert.equal(r.ok, false); assert.match(r.err, /division by zero/);
  assert.equal(fingerprint(), BEFORE);
  assert.equal(history(), "0");
});

test("감싸기 없음(psql 파일 실행 = 문장마다 확정): lock table에서 멈추고 아무것도 바뀌지 않는다(원본에 없던 보호)", SKIP, () => {
  const r = run(`\\set ON_ERROR_STOP on\n${APPLY}`);
  assert.equal(r.ok, false);
  assert.match(r.err, /LOCK TABLE can only be used in transaction blocks/);
  assert.equal(fingerprint(), BEFORE);
  assert.equal(history(), "0");
});

test("판별력: 안전 장치 없이(원본 본문만, 감싸기 없음) 실행하면 문장이 하나씩 확정된다 — 그래서 장치가 필요하다", SKIP, () => {
  const lines = CANDIDATE.split("\n").filter((l) => !/^\s*(begin|commit)\s*;\s*$/i.test(l));
  const r = run(`\\set ON_ERROR_STOP on\n${lines.join("\n")}`);
  // 결과가 성공이든 실패든, 감싸기 없이 돌면 적용 전 지문과 달라진다(확정됨) — 위 시험과 대비
  assert.notEqual(fingerprint(), BEFORE, `감싸기 없이도 바뀌지 않았다면 판별력 없음: ${r.ok ? "성공" : r.err.split("\n")[0]}`);
  q(ROLLBACK);
  assert.equal(fingerprint(), BEFORE);
});
