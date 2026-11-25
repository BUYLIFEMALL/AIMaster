// P3 페르소나 보관 예외 — 실제 함수 원문→후보→원복 격리 시험 (2026-11-26, CC-SNS-01, Master msg_620d38bac117).
// 대상(고정 SHA-256, 파일이 바뀌면 시작하지 않음): tests/sql/candidates/aif_persona_keep_candidate.sql · aif_persona_keep_rollback.sql · aif_persona_keep_postcheck.sql.
// 격리: 로컬 Docker aww-pg-test(_fixtureGuard로 이 PC 엔진·컨테이너 지문 확인)에 새 DB qa_aif_p3_keep_20261126만 만들고(이미 있으면 중단)
//       끝나면 oid 일치 확인 뒤 그 DB만 지운다. 역할은 만들거나 바꾸지 않는다(set role만). 운영 DB·저장소 접속 0.
// 대역: profiles(id·retention_exempt·retention_exempt_manual), member_storage_policy(uid) → (retention_days, posted_retention_days),
//       member_posted_assets(bucket_id, object_name), storage_posting_tracked_buckets(bucket_id), storage.objects(bucket_id, name, created_at).
//       운영 함수 ACL 재현: {postgres=X, service_role=X}(2026-11-26 운영 읽기). 함수 본문은 원복판·후보판 파일 글자 그대로.
// 실행: node --test tests/sql/persona_keep_p3.test.mjs
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_p3_keep_20261126";
const C = join(HERE, "candidates");
const FILES = {
  candidate: ["aif_persona_keep_candidate.sql", "F97A39B407F635FB"],
  rollback: ["aif_persona_keep_rollback.sql", "2499D80361038085"],
  postcheck: ["aif_persona_keep_postcheck.sql", "C9D7DE4A6656805B"],
};
const SQL = {};
for (const [k, [f, prefix]] of Object.entries(FILES)) {
  const raw = readFileSync(join(C, f));
  if (!createHash("sha256").update(raw).digest("hex").toUpperCase().startsWith(prefix)) throw new Error(`${f}가 고정본과 다릅니다 — 시험을 시작하지 않습니다.`);
  SQL[k] = raw.toString("utf8").replace(/\r\n/g, "\n");
}
const ORIG_MD5 = "9c16f51cae3a25bb623b7e9f47c64df3";
const CAND_MD5 = "b74bac3208eaf8f2bdea8023e728c465"; // 경계 보완(Master msg_6a2afa94ffa0): '^{정규 UUID}/library/persona/'면 귀속 무관 제외

const FIXTURE = `
create schema if not exists storage;
create table public.profiles (id uuid primary key, retention_exempt boolean not null default false, retention_exempt_manual boolean not null default false);
create table public.qa_policy (uid uuid primary key, retention_days integer, posted_retention_days integer);
create function public.member_storage_policy(uid uuid) returns table (retention_days integer, posted_retention_days integer)
  language sql stable set search_path = '' as $$ select q.retention_days, q.posted_retention_days from public.qa_policy q where q.uid = member_storage_policy.uid $$;
create table public.member_posted_assets (bucket_id text not null, object_name text not null);
create table public.storage_posting_tracked_buckets (bucket_id text primary key);
create table storage.objects (id bigserial primary key, bucket_id text not null, name text not null, created_at timestamptz not null default now());
`;

const TARGET = requireLocalFixtureTarget();
const AVAILABLE = TARGET.available;
const SKIP = AVAILABLE ? {} : { skip: TARGET.reason };
let createdOid = null;
function run(sql, db = DB) {
  const r = TARGET.docker.runSync(TARGET.docker.psqlArgs(db), { input: sql });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}
function q(sql, db = DB) { const r = run(sql, db); assert.equal(r.ok, true, `SQL 실패: ${r.err}\n${sql.slice(0, 300)}`); return r.out; }
const asRole = (role, sql) => run(`begin; set local role ${role}; ${sql}; commit;`);

// 회원: A·B = 기간 연장(자동) 회원, M = 수동 열외(대상 아님), N = 일반(대상 아님)
const U = { A: "aaaaaaaa-0000-4000-8000-000000000001", B: "bbbbbbbb-0000-4000-8000-000000000002", M: "cccccccc-0000-4000-8000-000000000003", N: "dddddddd-0000-4000-8000-000000000004" };
const IT = "eeeeeeee-0000-4000-8000-000000000005", RQ = "ffffffff-0000-4000-8000-000000000006";
// 이름 → [버킷, 경로, 며칠 전]
const OBJ = {
  personaJson: ["aif-history", `${U.A}/library/persona/${IT}/r-${RQ}.json`, 100],
  personaPhoto: ["aif-history", `${U.A}/library/persona/${IT}/p-${RQ}.jpg`, 100],
  personaRecent: ["aif-history", `${U.A}/library/persona/${IT}/r-aaaaaaaa-1111-4000-8000-000000000000.json`, 5],
  personax: ["aif-history", `${U.A}/library/personax/x.json`, 100],
  placeRoot: ["aif-history", `${U.A}/library/${IT}.r-${RQ}.json`, 100],
  legacyRoot: ["aif-history", `${U.A}/library/${IT}.json`, 100],
  history: ["aif-history", `${U.A}/history/h.png`, 100],
  postedRoot: ["aif-history", `${U.A}/library/${RQ}.r-${IT}.json`, 60],
  otherBucket: ["insta-post-images", `${U.A}/library/persona/${IT}/r-${RQ}.json`, 100],
  otherMemberFolder: ["aif-history", `${U.B}/library/persona/${U.A}/r-${RQ}.json`, 100],
  bPersona: ["aif-history", `${U.B}/library/persona/${IT}/r-${RQ}.json`, 100],
  workspace: ["workspace-files", `${U.A}/w.txt`, 100],
  mallPrivate: ["mall-builder-private", `${U.A}/m.pdf`, 100],
  manualMember: ["aif-history", `${U.M}/history/x.png`, 100],
  // 경계(모두 A 번호를 이름에 품어 원문에서는 A 귀속 후보) — 첫 폴더가 정규 소문자 UUID가 아니거나 library/persona/가 바로 이어지지 않으면 보호하지 않는다
  upperUuid: ["aif-history", `${U.A.toUpperCase()}/library/persona/x/${U.A}.json`, 100],
  suffixUuid: ["aif-history", `${U.A}x/library/persona/${IT}/r-${RQ}.json`, 100],
  noLibrary: ["aif-history", `${U.A}/persona/${IT}/r-${RQ}.json`, 100],
  nestedPersona: ["aif-history", `${U.A}/history/library/persona/${IT}.json`, 100],
  normalMember: ["aif-history", `${U.N}/history/x.png`, 100],
};
const pathOf = (k) => OBJ[k][1];

before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(FIXTURE);
  q(`insert into public.profiles values ('${U.A}', true, false), ('${U.B}', true, false), ('${U.M}', true, true), ('${U.N}', false, false);
     insert into public.qa_policy values ('${U.A}', 30, 90), ('${U.B}', 30, 90), ('${U.M}', 30, 90), ('${U.N}', 30, 90);
     insert into public.storage_posting_tracked_buckets values ('aif-history');`);
  for (const [b, n, d] of Object.values(OBJ)) q(`insert into storage.objects (bucket_id, name, created_at) values ('${b}', '${n}', now() - interval '${d} days');`);
  q(`insert into public.member_posted_assets values ('aif-history', '${pathOf("postedRoot")}');`);
  // 운영 원문(=원복판)을 먼저 만들고 운영과 같은 ACL
  q(SQL.rollback);
  q(`revoke all on function public.member_storage_expired_files(integer) from public;
     grant execute on function public.member_storage_expired_files(integer) to service_role;`);
});
after(() => {
  if (!AVAILABLE) return;
  if (!createdOid) throw new Error(`[수동 확인 필요] ${DB}를 이 실행이 만들었으나 oid를 확보하지 못해 자동 삭제하지 않았습니다.`);
  const now = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!now.ok || now.out !== createdOid) throw new Error(`${DB}의 oid가 만든 것과 다릅니다 — 지우지 않았습니다.`);
  const drop = run(`drop database ${DB} with (force);`, "postgres");
  if (!drop.ok) throw new Error(`${DB}를 지우지 못했습니다: ${drop.err}`);
  const left = run(`select count(*) from pg_database where datname = '${DB}' or oid = ${createdOid};`, "postgres");
  if (!left.ok || left.out !== "0") throw new Error(`${DB}가 남아 있습니다: ${left.err || left.out}`);
});

const bodyMd5 = () => q(`select md5(replace(prosrc, E'\\r', '')) from pg_proc where oid = 'public.member_storage_expired_files(integer)'::regprocedure;`);
const acl = () => q(`select proacl::text from pg_proc where oid = 'public.member_storage_expired_files(integer)'::regprocedure;`);
const attrs = () => q(`select prosecdef::text || '|' || provolatile::text || '|' || coalesce(array_to_string(proconfig, ','), '') from pg_proc where oid = 'public.member_storage_expired_files(integer)'::regprocedure;`);
/** service_role로 실제 함수 실행 → "버킷|경로|회원" 집합 */
function resultSet(max = 1000) {
  const r = asRole("service_role", `select bucket_id || '|' || name || '|' || user_id from public.member_storage_expired_files(${max}) order by 1`);
  assert.equal(r.ok, true, `service_role 실행 실패: ${r.err}`);
  return new Set(r.out.split("\n").map((l) => l.trim()).filter((l) => l && !/^(BEGIN|SET|COMMIT)$/.test(l)));
}
const has = (set, k, uid) => set.has(`${OBJ[k][0]}|${OBJ[k][1]}|${uid}`);
const postState = () => JSON.parse(q(SQL.postcheck)).state;

let ORIGINAL = null, CANDIDATE = null;

test("1 원문(운영 원문 = 원복판): 본문 md5·ACL·속성 운영과 같음, 확인 SQL state=original", SKIP, () => {
  assert.equal(bodyMd5(), ORIG_MD5);
  assert.equal(acl(), "{postgres=X/postgres,service_role=X/postgres}");
  assert.equal(attrs(), "true|s|search_path=\"\"");
  assert.equal(postState(), "original");
  ORIGINAL = resultSet();
});

test("2 원문 실제 실행: 만료된 기간 연장 회원 파일은 페르소나 포함 전부 후보, 0073·0076·최근·포스팅 90일 미만·수동 열외·일반 회원은 제외", SKIP, () => {
  const s = ORIGINAL ?? resultSet();
  for (const k of ["personaJson", "personaPhoto", "personax", "placeRoot", "legacyRoot", "history", "otherBucket", "upperUuid", "suffixUuid", "noLibrary", "nestedPersona"]) assert.ok(has(s, k, U.A), `원문에 ${k}(A) 있어야`);
  assert.ok(has(s, "otherMemberFolder", U.A) && has(s, "otherMemberFolder", U.B), "B 폴더 안 A 번호 파일은 A·B 둘 다로 잡힘(이름 포함 귀속)");
  assert.ok(has(s, "bPersona", U.B));
  for (const k of ["personaRecent", "postedRoot", "workspace", "mallPrivate", "manualMember", "normalMember"]) {
    assert.ok(![...s].some((l) => l.includes(`|${pathOf(k)}|`)), `원문에 ${k}가 없어야`);
  }
});

test("3 후보 적용: 본문 md5 후보·ACL·속성 그대로, state=candidate", SKIP, () => {
  q(SQL.candidate);
  assert.equal(bodyMd5(), CAND_MD5);
  assert.equal(acl(), "{postgres=X/postgres,service_role=X/postgres}", "create or replace가 ACL을 유지");
  assert.equal(attrs(), "true|s|search_path=\"\"");
  assert.equal(postState(), "candidate");
  CANDIDATE = resultSet();
});

test("4 후보 실제 실행: 정규 UUID 폴더 바로 아래 library/persona/ 행만 귀속 무관하게 빠지고 나머지는 원문과 같음", SKIP, () => {
  const o = ORIGINAL, c = CANDIDATE;
  assert.ok(o && c);
  const removed = [...o].filter((x) => !c.has(x)).sort();
  const added = [...c].filter((x) => !o.has(x));
  assert.deepEqual(added, [], "후보가 새로 더한 행 0");
  assert.deepEqual(removed, [
    `aif-history|${pathOf("bPersona")}|${U.B}`,
    `aif-history|${pathOf("otherMemberFolder")}|${U.A}`,
    `aif-history|${pathOf("otherMemberFolder")}|${U.B}`,
    `aif-history|${pathOf("personaJson")}|${U.A}`,
    `aif-history|${pathOf("personaPhoto")}|${U.A}`,
  ].sort(), "빠진 행 = 정규 UUID 폴더/library/persona/ 행 전부(다른 회원 번호를 품은 파일은 A·B 양쪽 귀속 모두)");
  for (const k of ["personax", "placeRoot", "legacyRoot", "history", "otherBucket", "upperUuid", "suffixUuid", "noLibrary", "nestedPersona"]) assert.ok(has(c, k, U.A), `후보에도 ${k}(A) 유지`);
});

test("5 최대 행(max_rows)·정렬: 원문·후보 모두 상한 이하만, 함수 자체에 정렬 없음(호출부 order by 필요)", SKIP, () => {
  for (const n of [1, 2]) {
    const r = asRole("service_role", `select count(*) from public.member_storage_expired_files(${n})`);
    assert.equal(r.ok, true);
    assert.equal(r.out.split("\n").find((l) => /^\d+$/.test(l.trim())).trim(), String(n));
  }
  assert.ok(!/order\s+by/i.test(SQL.candidate.split("$function$")[1]), "본문에 order by 없음(원문과 같음)");
});

test("6 실행 권한: anon·authenticated 거부, service_role 허용(후보 상태)", SKIP, () => {
  for (const role of ["anon", "authenticated"]) {
    const r = asRole(role, "select count(*) from public.member_storage_expired_files(10)");
    assert.equal(r.ok, false, `${role}는 실행이 막혀야`);
    assert.match(r.err, /permission denied/);
  }
  assert.equal(asRole("service_role", "select count(*) from public.member_storage_expired_files(10)").ok, true);
});

test("7 원복: 본문 md5·ACL·속성·결과가 원문과 같아짐, state=original", SKIP, () => {
  q(SQL.rollback);
  assert.equal(bodyMd5(), ORIG_MD5);
  assert.equal(acl(), "{postgres=X/postgres,service_role=X/postgres}");
  assert.equal(attrs(), "true|s|search_path=\"\"");
  assert.equal(postState(), "original");
  assert.deepEqual([...resultSet()].sort(), [...ORIGINAL].sort());
  for (const role of ["anon", "authenticated"]) assert.equal(asRole(role, "select 1 from public.member_storage_expired_files(1)").ok, false);
});
