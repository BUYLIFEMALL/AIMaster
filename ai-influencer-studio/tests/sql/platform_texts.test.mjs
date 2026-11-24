// aif_platform_texts 적용 전 격리 시험 (2026-11-24, CC-SNS-01, Master msg_951de1819573 ③).
// 대상: supabase/migrations/20261124120000_aif_platform_texts.sql — 고정 SHA-256 A30FEC24…7B34(파일이 바뀌면 시험을 시작하지 않는다).
// 실행: node --test tests/sql/platform_texts.test.mjs   (npm test에는 포함되지 않는다 — tests/*.test.mjs 밖)
// 격리: 로컬 Docker aww-pg-test(_fixtureGuard로 이 PC 엔진·컨테이너 지문 확인)에 새 DB qa_aif_ptexts_20261124만 만들고(이미 있으면 중단)
//       끝나면 그 DB만(oid 일치 확인) 지운다. 역할은 만들거나 바꾸지 않는다(set role만). 운영 DB 접속 0.
// 재현: 운영 public 표 기본 권한(anon·authenticated·service_role 각각 전부) — 2026-11-19 운영에서 본 값. 운영 aif_history 모양(열·user_id → auth.users on delete cascade, 2026-11-24 운영 읽기).
// ★ 한계: 대역 위 통과다. PostgREST·실제 Supabase auth는 재현하지 않는다.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { requireLocalFixtureTarget } from "./_fixtureGuard.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB = "qa_aif_ptexts_20261124";
const SQL_PATH = join(HERE, "..", "..", "supabase", "migrations", "20261124120000_aif_platform_texts.sql");
const RAW = readFileSync(SQL_PATH);
const FIXED_SHA = "A30FEC24ADD077FED377BC8E8F0544270B6374C73C1A2BCC6962EE88A61C7B34";
if (createHash("sha256").update(RAW).digest("hex").toUpperCase() !== FIXED_SHA) throw new Error("고정 SQL과 파일이 다릅니다 — 시험을 시작하지 않습니다.");
const MIGRATION = RAW.toString("utf8").replace(/\r\n/g, "\n");
const A1_FIXTURE = readFileSync(join(HERE, "a1_fixture.sql"), "utf8").replace(/\r\n/g, "\n");

const PROD_LIKE_DEFAULTS = `alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;`;
const EXTRA_FIXTURE = `
create table auth.users (id uuid primary key, email text);
create table public.aif_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_path text not null, captions jsonb not null default '[]', config jsonb not null default '{}', summary text not null default '',
  created_at timestamptz not null default now()
);`;

const TARGET = requireLocalFixtureTarget();
const AVAILABLE = TARGET.available;
const SKIP = AVAILABLE ? {} : { skip: TARGET.reason };
function run(sql, db = DB) {
  const r = TARGET.docker.runSync(TARGET.docker.psqlArgs(db), { input: sql });
  return { ok: r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}
function q(sql, db = DB) { const r = run(sql, db); assert.equal(r.ok, true, `SQL 실패: ${r.err}\n${sql.slice(0, 300)}`); return r.out; }
const errOf = (r) => r.err.replace(/^[\s\S]*?ERROR:\s*/, "").split("\n")[0];
/** 회원 역할로 한 문장. sub = 회원 id(null이면 anon) */
const as = (role, sub, sql) => run(`begin; set local role ${role}; ${sub ? `set local request.jwt.claim.sub = '${sub}';` : ""} ${sql}; commit;`);

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const HA = "00000000-0000-4000-8000-0000000000a1";
const HA2 = "00000000-0000-4000-8000-0000000000a2";
const HB = "00000000-0000-4000-8000-0000000000b1";
const TEXTS = `'{"threads":"t","blogTitle":"bt","blogBody":"bb","youtubeTitle":"yt","youtubeDescription":"yd"}'::jsonb`;

let createdOid = null;
before(() => {
  if (!AVAILABLE) return;
  assert.equal(q(`select count(*) from pg_database where datname = '${DB}';`, "postgres"), "0", `${DB}가 이미 있습니다 — 건드리지 않고 중단합니다.`);
  q(`create database ${DB};`, "postgres");
  const oid = run(`select oid from pg_database where datname = '${DB}';`, "postgres");
  if (!oid.ok || !/^[0-9]+$/.test(oid.out)) throw new Error(`${DB}를 만들었지만 oid를 확인하지 못했습니다: ${oid.err || oid.out}`);
  createdOid = oid.out;
  q(A1_FIXTURE);
  q(PROD_LIKE_DEFAULTS);
  q(EXTRA_FIXTURE);
  q(`insert into auth.users (id) values ('${A}'), ('${B}');
     insert into public.aif_history (id, user_id, image_path) values ('${HA}', '${A}', 'a/1.png'), ('${HA2}', '${A}', 'a/2.png'), ('${HB}', '${B}', 'b/1.png');`);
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

test("적용: 표가 생기고, 같은 SQL을 다시 실행해도 오류 없이 같은 상태", SKIP, () => {
  assert.equal(lastLine(q(MIGRATION)), "aif_platform_texts");
  assert.equal(lastLine(q(MIGRATION)), "aif_platform_texts", "두 번째 실행");
  assert.equal(q(`select count(*) from pg_policies where tablename = 'aif_platform_texts';`), "1");
  assert.equal(q(`select relrowsecurity from pg_class where relname = 'aif_platform_texts';`), "t");
});

test("권한: 운영 기본 권한(전부)을 재현해도 authenticated는 읽기만, anon은 0, service_role은 전부", SKIP, () => {
  const priv = (role, p) => q(`select has_table_privilege('${role}', 'public.aif_platform_texts', '${p}');`);
  for (const p of ["INSERT", "UPDATE", "DELETE", "TRUNCATE", "REFERENCES", "TRIGGER"]) assert.equal(priv("authenticated", p), "f", `authenticated ${p}`);
  assert.equal(priv("authenticated", "SELECT"), "t");
  for (const p of ["SELECT", "INSERT", "UPDATE", "DELETE"]) assert.equal(priv("anon", p), "f", `anon ${p}`);
  for (const p of ["SELECT", "INSERT", "UPDATE", "DELETE"]) assert.equal(priv("service_role", p), "t", `service_role ${p}`);
});

test("서버(service_role) 쓰기: 사진당 한 줄 — 같은 사진은 덮어쓰기(upsert), 그냥 넣기는 중복 거절", SKIP, () => {
  const r1 = as("service_role", null, `insert into public.aif_platform_texts (user_id, history_id, texts) values ('${A}', '${HA}', ${TEXTS}), ('${B}', '${HB}', ${TEXTS})`);
  assert.equal(r1.ok, true, r1.err);
  const dup = as("service_role", null, `insert into public.aif_platform_texts (user_id, history_id, texts) values ('${A}', '${HA}', ${TEXTS})`);
  assert.equal(dup.ok, false);
  assert.match(errOf(dup), /aif_platform_texts_history_unique/);
  const up = as("service_role", null, `insert into public.aif_platform_texts (user_id, history_id, texts) values ('${A}', '${HA}', '{"threads":"new"}'::jsonb) on conflict (history_id) do update set texts = excluded.texts, updated_at = now()`);
  assert.equal(up.ok, true, up.err);
  assert.equal(q(`select texts->>'threads' from public.aif_platform_texts where history_id = '${HA}';`), "new");
  assert.equal(q(`select count(*) from public.aif_platform_texts;`), "2");
  const ghost = as("service_role", null, `insert into public.aif_platform_texts (user_id, history_id, texts) values ('${A}', gen_random_uuid(), ${TEXTS})`);
  assert.equal(ghost.ok, false, "없는 사진 번호는 거절(외래 키)");
});

test("회원 A/B: 본인 줄만 읽고, 쓰기·고치기·지우기는 모두 거절", SKIP, () => {
  const readA = as("authenticated", A, `select string_agg(history_id::text, ',') from public.aif_platform_texts`);
  assert.equal(readA.ok, true, readA.err);
  assert.equal(lastLine(readA.out), HA);
  const readB = as("authenticated", B, `select string_agg(history_id::text, ',') from public.aif_platform_texts`);
  assert.equal(lastLine(readB.out), HB);
  const noSub = as("authenticated", null, `select count(*) from public.aif_platform_texts`);
  assert.equal(lastLine(noSub.out), "0", "로그인 정보 없으면 0줄");
  for (const sql of [
    `insert into public.aif_platform_texts (user_id, history_id, texts) values ('${A}', '${HA2}', ${TEXTS})`,
    `update public.aif_platform_texts set texts = '{}'::jsonb where history_id = '${HA}'`,
    `delete from public.aif_platform_texts where history_id = '${HA}'`,
    `update public.aif_platform_texts set user_id = '${A}' where history_id = '${HB}'`,
  ]) {
    const r = as("authenticated", A, sql);
    assert.equal(r.ok, false, sql);
    assert.match(errOf(r), /permission denied/);
  }
  const anon = as("anon", null, `select count(*) from public.aif_platform_texts`);
  assert.equal(anon.ok, false);
  assert.match(errOf(anon), /permission denied/);
});

test("함께 지우기: 사진을 지우면 글도, 회원을 지우면 사진·글 모두", SKIP, () => {
  q(`insert into public.aif_platform_texts (user_id, history_id, texts) values ('${A}', '${HA2}', ${TEXTS});`);
  q(`delete from public.aif_history where id = '${HA}';`);
  assert.equal(q(`select count(*) from public.aif_platform_texts where history_id = '${HA}';`), "0");
  assert.equal(q(`select count(*) from public.aif_platform_texts where user_id = '${A}';`), "1", "A의 다른 사진 글은 남음");
  q(`delete from auth.users where id = '${A}';`);
  assert.equal(q(`select count(*) from public.aif_history where user_id = '${A}';`), "0");
  assert.equal(q(`select count(*) from public.aif_platform_texts where user_id = '${A}';`), "0");
  assert.equal(q(`select count(*) from public.aif_platform_texts where user_id = '${B}';`), "1", "B는 그대로");
});

function lastLine(s) { const l = s.split("\n").filter((x) => x !== ""); return l[l.length - 1]; }
