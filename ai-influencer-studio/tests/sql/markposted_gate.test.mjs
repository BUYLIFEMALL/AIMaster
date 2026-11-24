// 게시 표식 기록/버킷 활성화 분리 — 격리 호환 시험 (2026-11-24, CC-SNS-01, Master msg_982702049aef).
// 실행: node --test tests/sql/markposted_gate.test.mjs   (npm test 밖)
// 격리: 로컬 Docker aww-pg-test(_fixtureGuard 지문 확인)에 새 DB qa_aif_mpgate_20261124만 만들고(있으면 중단) 끝나면 oid 확인 뒤 그 DB만 지운다.
//       역할은 만들거나 바꾸지 않는다(set role만). 운영 접속 0.
// 대역: a1_fixture.sql(profiles·정책 대역·storage.objects 대역) + markposted_baseline.sql(운영 0068 표·구 RPC + 운영 현행 정리 함수 원문)
//       + 운영 public 표 기본 권한(anon·authenticated·service_role 전부, 2026-11-24 운영에서 두 표 모두 확인).
// 정책 대역: 생성 보관 = qa_quota.retention_days(여기선 10일), 포스팅 보관 = 30일 고정.
// 고정 SHA: 후보·활성화·대역 파일이 바뀌면 시험을 시작하지 않는다(값은 이 파일 아래 FIXED).
// ★ 한계: 대역 위 통과다. Supabase 실제 역할 속성·PostgREST·실제 요금제 정책은 재현하지 않는다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_mpgate_20261124";
const load = (...p) => { const raw = readFileSync(join(HERE, ...p)); return { sha: createHash("sha256").update(raw).digest("hex").toUpperCase(), text: raw.toString("utf8").replace(/\r\n/g, "\n") }; };
const FIXTURE = load("a1_fixture.sql");
const BASELINE = load("markposted_baseline.sql");
const CANDIDATE = load("candidates", "markposted_gate_candidate.sql");
const ACTIVATE = load("candidates", "markposted_activate_fixed.sql");
const FIXED = {
  baseline: "6666CD44C8642EB2376E33979422C29C731C9EE2B2547EC00B4A33C6C66391A3",
  candidate: "7FA0389DA59EBBA8B2CDD973F0B26556F95802EF38B745AA8DAA526F424B8E1B",
  activate: "377BB1E1E324DFFBAE762C843B0FAECD783E17BC99D959C420D1962B733CE475",
};
for (const [k, f] of [["baseline", BASELINE], ["candidate", CANDIDATE], ["activate", ACTIVATE]]) {
  if (f.sha !== FIXED[k]) throw new Error(`${k} 파일이 고정 SHA와 다릅니다(${f.sha}) — 시험을 시작하지 않습니다.`);
}
if (/^\s*(begin|commit)\s*;/im.test(CANDIDATE.text) || /^\s*(begin|commit)\s*;/im.test(ACTIVATE.text)) throw new Error("후보에 최상위 BEGIN/COMMIT이 있습니다.");

const PROD_LIKE_DEFAULTS = `alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;`;
const T = "insta-post-images";
const SHOP = "shop-images";

const TARGET = requireLocalFixtureTarget();
const AVAILABLE = TARGET.available;
const SKIP = AVAILABLE ? {} : { skip: TARGET.reason };
function run(sql, db = DB) {
  const r = TARGET.docker.runSync(TARGET.docker.psqlArgs(db), { input: sql });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}
function q(sql, db = DB) { const r = run(sql, db); assert.equal(r.ok, true, `SQL 실패: ${r.err}\n${sql.slice(0, 300)}`); return r.out; }
const errOf = (r) => r.err.replace(/^[\s\S]*?ERROR:\s*/, "").split("\n")[0];
const last = (s) => { const l = s.split("\n").filter((x) => x !== ""); return l[l.length - 1]; };
const as = (role, sql, sub = null) => run(`begin; set local role ${role}; ${sub ? `set local request.jwt.claim.sub = '${sub}';` : ""}\n${sql};\ncommit;`);
const lit = (s) => `'${s.replace(/'/g, "''")}'`;

// 회원: E = 유료 연장(정리 대상), N = 일반(정리 대상 아님), M = 관리자·시험(수동 연장, 대상 아님)
const E = "00000000-0000-4000-8000-0000000000e1";
const N = "00000000-0000-4000-8000-0000000000e2";
const M = "00000000-0000-4000-8000-0000000000e3";
const f = (uid, name) => `${uid}/${name}`;
const OBJ = {
  e_unmarked20: f(E, "unmarked-20d.jpg"),
  e_marked20: f(E, "marked-20d.jpg"),
  e_old40_postedNow: f(E, "old40-posted-yesterday.jpg"),
  e_unmarked40: f(E, "unmarked-40d.jpg"),
  n_unmarked40: f(N, "unmarked-40d.jpg"),
  m_unmarked40: f(M, "unmarked-40d.jpg"),
  e_shop20: f(E, "shop-20d.jpg"),
};
const expired = () => q(`select coalesce(string_agg(bucket_id || ':' || name, ',' order by bucket_id, name), '') from public.member_storage_expired_files(500);`);
const tracked = () => q(`select coalesce(string_agg(bucket_id || '=' || coalesce(program_slug, '-'), ',' order by bucket_id), '') from public.storage_posting_tracked_buckets;`);

let createdOid = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(FIXTURE.text);
  q(PROD_LIKE_DEFAULTS);
  q(BASELINE.text);
  q(`insert into public.profiles (id, retention_exempt, retention_exempt_manual) values ('${E}', true, false), ('${N}', false, false), ('${M}', true, true);
     insert into public.qa_quota (user_id, quota_bytes, retention_days) values ('${E}', null, 10), ('${N}', null, 10), ('${M}', null, 10);
     insert into storage.objects (bucket_id, name, created_at) values
       ('${T}', ${lit(OBJ.e_unmarked20)}, now() - interval '20 days'),
       ('${T}', ${lit(OBJ.e_marked20)}, now() - interval '20 days'),
       ('${T}', ${lit(OBJ.e_old40_postedNow)}, now() - interval '40 days'),
       ('${T}', ${lit(OBJ.e_unmarked40)}, now() - interval '40 days'),
       ('${T}', ${lit(OBJ.n_unmarked40)}, now() - interval '40 days'),
       ('${T}', ${lit(OBJ.m_unmarked40)}, now() - interval '40 days'),
       ('${SHOP}', ${lit(OBJ.e_shop20)}, now() - interval '20 days');`);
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

// ── 0. 현행(후보 전) 위험 재현 ──
test("현행: 구 RPC 첫 호출이 대상 버킷을 자동 등록하고, service_role이 등록 표에 직접 쓸 수 있다(후보가 막아야 할 것)", SKIP, () => {
  const r = as("service_role", `select public.member_mark_posted('${E}', '${T}', array['probe.jpg'], 'insta_auto_poster', null)`);
  assert.equal(r.ok, true, r.err);
  assert.equal(tracked(), `${T}=insta_auto_poster`);
  const d = as("service_role", `insert into public.storage_posting_tracked_buckets (bucket_id, program_slug) values ('direct-probe', 'x')`);
  assert.equal(d.ok, true, "현행은 service_role 직접 등록 가능(RLS 건너뜀)");
  q(`delete from public.storage_posting_tracked_buckets; delete from public.member_posted_assets;`);
  assert.equal(tracked(), "");
});

// ── 1. 후보 적용 ──
test("후보 적용: 두 번 실행해도 같은 상태", SKIP, () => {
  q(CANDIDATE.text);
  q(CANDIDATE.text);
  assert.equal(q(`select count(*) from pg_proc where proname = 'member_record_posted';`), "1");
  assert.equal(q(`select count(*) from pg_proc where proname ilike '%activate%' and pronamespace = 'public'::regnamespace;`), "0", "활성화 RPC 없음");
});

test("권한: 앱 역할은 등록 표에 쓰지 못하고(읽기는 유지), 회원·anon은 두 함수를 실행하지 못한다", SKIP, () => {
  const has = (role, obj, p) => q(`select has_table_privilege('${role}', '${obj}', '${p}');`);
  for (const role of ["anon", "authenticated", "service_role"]) {
    for (const p of ["INSERT", "UPDATE", "DELETE", "TRUNCATE"]) assert.equal(has(role, "public.storage_posting_tracked_buckets", p), "f", `${role} ${p}`);
  }
  assert.equal(has("service_role", "public.storage_posting_tracked_buckets", "SELECT"), "t");
  const direct = as("service_role", `insert into public.storage_posting_tracked_buckets (bucket_id, program_slug) values ('${T}', 'bypass')`);
  assert.equal(direct.ok, false);
  assert.match(errOf(direct), /permission denied/);
  for (const role of ["anon", "authenticated"]) {
    for (const fn of [`public.member_record_posted('${E}', '${T}', array['x'], 'p', null, null)`, `public.member_mark_posted('${E}', '${T}', array['x'], 'p', null)`]) {
      const r = as(role, `select ${fn}`, E);
      assert.equal(r.ok, false, `${role} ${fn}`);
      assert.match(errOf(r), /permission denied/);
    }
  }
  assert.equal(tracked(), "");
});

test("새 기록 함수: 대상 버킷만·프로그램 귀속 필수·등록 표 미접촉, 게시 시각은 가장 이른 값 유지", SKIP, () => {
  const ok = as("service_role", `select public.member_record_posted('${E}', '${T}', array[${lit(OBJ.e_marked20)}, ${lit(OBJ.e_old40_postedNow)}], 'insta_auto_poster', 'https://ig/p/1', now() - interval '1 day')`);
  assert.equal(ok.ok, true, ok.err);
  assert.equal(last(ok.out), "2");
  assert.equal(tracked(), "", "기록만, 등록 없음");
  assert.equal(q(`select program_slug from public.member_posted_assets where object_name = ${lit(OBJ.e_marked20)};`), "insta_auto_poster");
  const later = as("service_role", `select public.member_record_posted('${E}', '${T}', array[${lit(OBJ.e_marked20)}], 'insta_auto_poster', null, now())`);
  assert.equal(later.ok, true, later.err);
  assert.equal(q(`select posted_at < now() - interval '23 hours' from public.member_posted_assets where object_name = ${lit(OBJ.e_marked20)};`), "t", "처음 시각 유지");
  const other = as("service_role", `select public.member_record_posted('${E}', '${SHOP}', array['x'], 'smartstore-register', null, null)`);
  assert.equal(other.ok, false);
  assert.match(errOf(other), /AIF_RECORD_BUCKET/);
  for (const p of ["null", "''", "'  '"]) {
    const r = as("service_role", `select public.member_record_posted('${E}', '${T}', array['x'], ${p}, null, null)`);
    assert.equal(r.ok, false, `program ${p}`);
    assert.match(errOf(r), /AIF_RECORD_PROGRAM/);
  }
});

test("구 RPC: 대상 버킷은 게이트 전 자동 등록 안 됨(표식은 남음), 다른 버킷은 기존대로 첫 호출 등록", SKIP, () => {
  const t = as("service_role", `select public.member_mark_posted('${E}', '${T}', array['legacy-target.jpg'], 'insta_auto_poster', null)`);
  assert.equal(t.ok, true, t.err);
  assert.equal(q(`select count(*) from public.member_posted_assets where object_name = 'legacy-target.jpg';`), "1");
  assert.equal(tracked(), "", "대상 버킷 등록 0");
  const s = as("service_role", `select public.member_mark_posted('${E}', '${SHOP}', array['legacy-shop.jpg'], 'smartstore-register', null)`);
  assert.equal(s.ok, true, s.err);
  assert.equal(tracked(), `${SHOP}=smartstore-register`, "다른 버킷은 기존 계약대로");
  const s2 = as("service_role", `select public.member_mark_posted('${E}', '${SHOP}', array['legacy-shop2.jpg'], 'esm-register', null)`);
  assert.equal(s2.ok, true, s2.err);
  assert.equal(tracked(), `${SHOP}=smartstore-register`, "첫 등록 프로그램 유지");
});

test("게이트 전 정리 목록: 미등록 대상 버킷은 포스팅 기간(30일), 일반·수동 연장 회원은 제외, 나이는 업로드 시각", SKIP, () => {
  const list = expired();
  assert.ok(!list.includes(OBJ.e_unmarked20), "20일 미표식 — 미등록이라 30일 기준, 아직 아님");
  assert.ok(list.includes(`${T}:${OBJ.e_unmarked40}`), "40일 — 30일 넘음");
  assert.ok(list.includes(`${T}:${OBJ.e_old40_postedNow}`), "업로드 40일 전(게시는 어제) — 업로드 시각 기준이라 대상");
  assert.ok(!list.includes(OBJ.n_unmarked40), "일반 회원 제외");
  assert.ok(!list.includes(OBJ.m_unmarked40), "수동 연장(관리자·시험) 제외");
  assert.ok(list.includes(`${SHOP}:${OBJ.e_shop20}`), "상품 버킷은 등록됐고 표식 없음 → 생성 10일 기준");
});

// ── 2. 활성화 고정 SQL ──
const activate = (evidence, role = null) => run(`begin; ${role ? `set local role ${role};` : ""}
  create temp table mp_gate_evidence (object_name text) on commit drop;
  ${evidence === null ? "drop table mp_gate_evidence;" : evidence.length ? `insert into mp_gate_evidence values ${evidence.map((e) => `(${lit(e)})`).join(",")};` : ""}
  ${ACTIVATE.text}
  commit;`);

test("활성화: 근거 목록 없음·미표식 근거·앱 역할 실행은 거절(등록 0줄)", SKIP, () => {
  const none = activate(null);
  assert.equal(none.ok, false);
  assert.match(errOf(none), /AIF_GATE_NO_EVIDENCE/);
  const unmarked = activate([OBJ.e_marked20, OBJ.e_unmarked20]);
  assert.equal(unmarked.ok, false);
  assert.match(errOf(unmarked), /AIF_GATE_UNMARKED: .* 1/);
  const app = activate([OBJ.e_marked20], "service_role");
  assert.equal(app.ok, false, "service_role로는 활성화 불가");
  assert.match(errOf(app), /permission denied/);
  assert.equal(tracked(), `${SHOP}=smartstore-register`, "대상 버킷 등록 0");
});

test("활성화: 사전 상태가 맞으면 한 줄 등록, 다시 실행하면 거절", SKIP, () => {
  const ok = activate([OBJ.e_marked20, OBJ.e_old40_postedNow]);
  assert.equal(ok.ok, true, ok.err);
  assert.equal(tracked(), `${T}=insta_auto_poster,${SHOP}=smartstore-register`);
  const again = activate([OBJ.e_marked20]);
  assert.equal(again.ok, false);
  assert.match(errOf(again), /AIF_GATE_ALREADY/);
});

// ── 3. 게이트 뒤 ──
test("게이트 뒤 정리 목록: 대상 버킷 미표식은 생성 기간(10일), 표식은 포스팅 기간, 일반·수동 연장 제외 유지", SKIP, () => {
  const list = expired();
  assert.ok(list.includes(`${T}:${OBJ.e_unmarked20}`), "미표식 20일 → 생성 10일 기준으로 대상");
  assert.ok(!list.includes(OBJ.e_marked20), "표식 20일 → 포스팅 30일 기준, 아직 아님");
  assert.ok(list.includes(`${T}:${OBJ.e_old40_postedNow}`), "표식 있어도 업로드 40일 → 대상(나이 기준 불변)");
  assert.ok(!list.includes(OBJ.n_unmarked40), "일반 회원 제외");
  assert.ok(!list.includes(OBJ.m_unmarked40), "수동 연장 제외");
});

test("게이트 뒤 구 RPC·새 기록: 주인 프로그램 바뀌지 않고, 다른 버킷 상태 그대로", SKIP, () => {
  const r = as("service_role", `select public.member_mark_posted('${E}', '${T}', array['after-gate.jpg'], 'four-cut-comics', null)`);
  assert.equal(r.ok, true, r.err);
  const w = as("service_role", `select public.member_record_posted('${E}', '${T}', array['after-gate2.jpg'], 'ai-webtoon-studio', null, null)`);
  assert.equal(w.ok, true, w.err);
  assert.equal(tracked(), `${T}=insta_auto_poster,${SHOP}=smartstore-register`);
  assert.equal(q(`select program_slug from public.member_posted_assets where object_name = 'after-gate2.jpg';`), "ai-webtoon-studio", "표식 귀속은 실제 게시 프로그램");
});
