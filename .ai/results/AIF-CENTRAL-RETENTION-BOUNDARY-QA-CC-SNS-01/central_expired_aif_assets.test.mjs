// 중앙 만료 함수 member_storage_expired_files × aif-assets 경계 (격리 후보, CC-SNS-01, 2026-11-28, Master msg_ceb8ba161332)
// 왜: R2에서 aif-assets가 포스팅 추적 버킷(storage_posting_tracked_buckets)에 없어, 보관 연장 회원의 미발행 원본에도
//     포스팅 보관 기간이 적용되는 것으로 읽혔다. 이 시험은 운영과 같은 정의 두 개를 메모리 Postgres(PGlite)에서 실제로 돌려 그 경계를 확인한다.
// 고정 정의(글자 그대로 잘라 옴, 운영 본문 md5와 일치 확인 2026-11-28):
//   * member_storage_policy  ← supabase/migrations/0068_storage_posted_retention.sql   (운영 md5 1fcda993…)
//   * member_storage_expired_files ← ai-influencer-studio/tests/sql/candidates/aif_persona_keep_candidate.sql (11-26 적용본, 운영 md5 b74bac32…)
// 합성 회원 3명만, 운영·실회원·실 삭제·활성화 0. 일반 회원 만료는 앱 정리 경로(/api/aif/assets/cleanup) 몫이라 중앙 함수 대상이 아님을 함께 확인한다.
// 실행: node --test .ai/results/AIF-CENTRAL-RETENTION-BOUNDARY-QA-CC-SNS-01/central_expired_aif_assets.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const REPO = new URL("../../../", import.meta.url);
const { PGlite } = await import(new URL("ai-image-studio/node_modules/@electric-sql/pglite/dist/index.js", REPO).href);
const show = (p) => execFileSync("git", ["-C", new URL(".", REPO).pathname.replace(/^\/([A-Za-z]:)/, "$1"), "show", `HEAD:${p}`], { maxBuffer: 32 << 20 }).toString("utf8").replace(/\r\n/g, "\n");
const md5 = (s) => createHash("md5").update(s, "utf8").digest("hex");

/** create (or replace) function public.<name>( … ) … as $$ BODY $$; 한 덩어리(마지막 정의)를 잘라 온다 */
function cutFunction(sql, name) {
  const re = new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+public\\.${name}\\s*\\(`, "gi");
  let m, out = null;
  while ((m = re.exec(sql))) {
    const after = sql.slice(m.index);
    const tag = after.match(/\bas\s+(\$[A-Za-z_]*\$)/i);
    const bodyStart = after.indexOf(tag[1], tag.index) + tag[1].length;
    const bodyEnd = after.indexOf(tag[1], bodyStart);
    const stmtEnd = after.indexOf(";", bodyEnd);
    out = { stmt: after.slice(0, stmtEnd + 1), body: after.slice(bodyStart, bodyEnd) };
  }
  if (!out) throw new Error(`${name} 정의를 찾지 못함 — 시험을 시작하지 않습니다`);
  return out;
}
const POLICY = cutFunction(show("supabase/migrations/0068_storage_posted_retention.sql"), "member_storage_policy");
const EXPIRED = cutFunction(show("ai-influencer-studio/tests/sql/candidates/aif_persona_keep_candidate.sql"), "member_storage_expired_files");
const PROD_MD5 = { policy: "1fcda9935b1de1f585f711b8d4f1a1db", expired: "b74bac3208eaf8f2bdea8023e728c465" };

// 중앙 두 함수가 읽는 칸만 만든 대역 표(0068의 표 정의와 같은 이름·칸)
const TABLES = `
create schema if not exists storage;
create table public.storage_plans (slug text primary key, name text not null, quota_bytes bigint not null, retention_days integer, posted_retention_days integer);
create table public.member_grades (id uuid primary key, slug text, storage_plan_slug text references public.storage_plans(slug));
create table public.profiles (
  id uuid primary key, retention_exempt boolean not null default false, retention_exempt_manual boolean not null default false,
  grade_id uuid references public.member_grades(id), storage_override_until timestamptz, storage_quota_override_bytes bigint,
  storage_retention_override_days integer, storage_retention_override_unlimited boolean not null default false);
create table public.pricing_plans (id uuid primary key, storage_plan_slug text references public.storage_plans(slug));
create table public.subscriptions (id uuid primary key default gen_random_uuid(), user_id uuid not null, pricing_plan_id uuid references public.pricing_plans(id), status text not null, expires_at timestamptz);
create table public.member_posted_assets (bucket_id text not null, object_name text not null, user_id uuid not null references public.profiles(id) on delete cascade,
  program_slug text, post_url text, posted_at timestamptz not null default now(), primary key (bucket_id, object_name));
create table public.storage_posting_tracked_buckets (bucket_id text primary key, program_slug text, since timestamptz not null default now());
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text not null, name text not null, metadata jsonb, created_at timestamptz default now(), unique (bucket_id, name));`;

// 합성 회원: G 일반(연장 표시 없음) · E 보관 연장(라이트 구독: 생성 30일·포스팅 90일) · M 관리자 지정(무기한)
const G = "11111111-1111-4111-8111-111111111111";
const E = "22222222-2222-4222-8222-222222222222";
const M = "33333333-3333-4333-8333-333333333333";
const PLAN = "44444444-4444-4444-8444-444444444444";
const AGES = [29, 31, 89, 91];
const obj = (uid, age) => `${uid}/image/aaaaaaaa-aaaa-4aaa-8aaa-${String(age).padStart(12, "0")}.png`;

async function freshDb() {
  const db = new PGlite();
  await db.exec(TABLES);
  await db.exec(POLICY.stmt);
  await db.exec(EXPIRED.stmt);
  await db.exec(`
    insert into public.storage_plans values ('free','일반',524288000,30,30), ('lite','라이트',1073741824,30,90);
    insert into public.pricing_plans values ('${PLAN}','lite');
    insert into public.profiles (id, retention_exempt, retention_exempt_manual) values ('${G}', false, false), ('${E}', true, false), ('${M}', true, true);
    insert into public.subscriptions (user_id, pricing_plan_id, status, expires_at) values ('${E}','${PLAN}','active', now() + interval '20 days');`);
  for (const uid of [G, E, M]) for (const age of AGES)
    await db.query(`insert into storage.objects (bucket_id, name, created_at) values ('aif-assets', $1, now() - make_interval(days => $2))`, [obj(uid, age), age]);
  return db;
}
const expiredNames = async (db) => (await db.query(`select bucket_id, name, user_id::text as uid from public.member_storage_expired_files(1000) order by name`)).rows;
const agesOf = (rows, uid) => rows.filter((r) => r.uid === uid && r.bucket_id === "aif-assets").map((r) => Number(r.name.slice(-16, -4))).sort((a, b) => a - b);

test("고정 정의가 운영 본문과 같다(md5)", () => {
  assert.equal(md5(POLICY.body), PROD_MD5.policy);
  assert.equal(md5(EXPIRED.body), PROD_MD5.expired);
});

test("정책 대역 확인: 연장 회원 E = 구독 라이트 생성 30·포스팅 90, 관리자 지정 M = 무기한, 일반 G = free 30", async () => {
  const db = await freshDb();
  const p = async (u) => (await db.query(`select retention_days, posted_retention_days, source from public.member_storage_policy($1)`, [u])).rows[0];
  assert.deepEqual(await p(E), { retention_days: 30, posted_retention_days: 90, source: "subscription" });
  assert.deepEqual(await p(G), { retention_days: 30, posted_retention_days: 30, source: "free" });
  const m = await p(M);
  assert.equal(m.retention_days, null); assert.equal(m.source, "exempt");
  await db.close();
});

test("지금 운영 상태(aif-assets 추적 미등록): 연장 회원의 미발행 원본에도 포스팅 기간 90일 적용 — 91일만 대상, 31·89일은 남음", async () => {
  const db = await freshDb();
  const rows = await expiredNames(db);
  assert.deepEqual(agesOf(rows, E), [91]);
  assert.deepEqual(agesOf(rows, G), [], "일반 회원은 중앙 대상이 아님(앱 정리 경로 몫)");
  assert.deepEqual(agesOf(rows, M), [], "관리자 지정 회원은 무기한");
  await db.close();
});

test("aif-assets를 추적 버킷으로 등록하면(미발행): 연장 회원 원본은 생성 기간 30일 — 31·89·91일 대상, 29일은 남음", async () => {
  const db = await freshDb();
  await db.exec(`insert into public.storage_posting_tracked_buckets (bucket_id, program_slug) values ('aif-assets','ai-influencer-studio')`);
  const rows = await expiredNames(db);
  assert.deepEqual(agesOf(rows, E), [31, 89, 91]);
  assert.deepEqual(agesOf(rows, G), []);
  assert.deepEqual(agesOf(rows, M), []);
  await db.close();
});

test("등록 + 발행 표시(member_posted_assets)한 원본은 포스팅 기간 90일 — 표시한 31·89일은 남고 91일·미표시만 대상", async () => {
  const db = await freshDb();
  await db.exec(`insert into public.storage_posting_tracked_buckets (bucket_id) values ('aif-assets')`);
  for (const age of [31, 89]) await db.query(`insert into public.member_posted_assets (bucket_id, object_name, user_id) values ('aif-assets', $1, $2)`, [obj(E, age), E]);
  const rows = await expiredNames(db);
  assert.deepEqual(agesOf(rows, E), [91]);
  await db.close();
});

test("경계: 생성 기간 정확히 30일 지난 시각보다 조금 덜 지난 원본은 남는다(created_at < now() - 30일만 대상)", async () => {
  const db = await freshDb();
  await db.exec(`insert into public.storage_posting_tracked_buckets (bucket_id) values ('aif-assets')`);
  await db.query(`insert into storage.objects (bucket_id, name, created_at) values ('aif-assets', $1, now() - interval '30 days' + interval '1 minute')`, [`${E}/image/bbbbbbbb-bbbb-4bbb-8bbb-000000000030.png`]);
  const rows = await expiredNames(db);
  assert.ok(!rows.some((r) => r.name.endsWith("000000000030.png")));
  await db.close();
});
