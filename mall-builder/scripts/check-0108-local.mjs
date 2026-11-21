// 0108 메이커 M3 R4 선행 「제안 거절·철회」 — 로컬 격리 DB 검증(운영·Lab·공유 DB 접속 0, 외부망 0, 실제 열쇠 0).
// 실행: node mall-builder/scripts/check-0108-local.mjs
// 안전(0106·0107 실행기와 같음): 로컬 Docker 엔진(npipe/unix)·컨테이너 aww-pg-test(postgres 이미지)일 때만, 시험 DB qa_m3_0108은 없을 때만 만들고
//   OID·소유자·실행 표식을 기록해 그 DB만 지운다. 서명 열쇠는 합성 시험 값만(시나리오 안에서 만들고 DB와 함께 사라짐).
// 검증: 1) 0108 적용 전후 기존 함수 본문·저장소 정책·제안/슬롯 표 정의 글자 그대로(R1), 새 함수는 reject 하나뿐(R2)
//       2) scenario-0108(J00~J15) 3) 두 세션 경합 J12a(거절 먼저 → begin 대기 뒤 not_proposed)·J12b(begin 먼저 → 거절 대기 뒤 busy)·
//          J13(commit 먼저 → 거절 대기 뒤 applied, 교착 0) 4) 0108 원문에 외부 호출(http) 0(E1).
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
const C = "aww-pg-test";
const RUN_ID = randomUUID();
const TAG = "check-0108-local";
const read = (p) => readFileSync(join(SRC, p), "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");
const LAB_LINE = /^select lab_admin\.register_program\('mall-builder'\);\s*$/m;
const stub = read("scripts/check-prod-bundle-local.mjs").match(/const stub = `([\s\S]*?)`;/)[1];
const supa = "alter default privileges in schema public grant execute on functions to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;";
const storageLikeSupabase = "grant select, insert, update, delete on storage.objects to anon, authenticated; grant select on storage.buckets to anon, authenticated; create unique index if not exists qa_objects_bucket_name on storage.objects (bucket_id, name);";
const migs = readdirSync(join(SRC, "supabase", "migrations")).filter((f) => f.endsWith(".sql")).sort();
const M108 = migs.find((f) => f.startsWith("0108"));
const sh = (cmd, a) => execFileSync(cmd, a, { encoding: "utf8" }).trim();
const adm = (sql) => sh("docker", ["exec", C, "psql", "-X", "-U", "postgres", "-d", "postgres", "-q", "-At", "-c", sql]);
const args = (db) => ["exec", "-i", C, "psql", "-X", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-f", "-"];
const run = (db, sql) => spawnSync("docker", args(db), { input: sql, encoding: "utf8", maxBuffer: 256 << 20 });
const runAsync = (db, sql) => new Promise((res) => {
  const t0 = Date.now(); const p = spawn("docker", args(db)); let out = "", err = "";
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (err += d));
  p.on("close", (code) => res({ code, out, err, ms: Date.now() - t0 })); p.stdin.end(sql);
});
const errs = (r) => (r.stderr || r.err || "").split("\n").filter((l) => /ERROR/.test(l)).join("\n");
const sp = `set search_path to "$user", public, extensions;\n`;
const made = new Map();
function cleanup() { for (const db of [...made.keys()]) drop(db); }
const stop = (msg) => { console.error(msg); cleanup(); process.exit(2); };

// 안전 ① 로컬 엔진·컨테이너
const ctx = sh("docker", ["context", "show"]);
const host = sh("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}", ctx]);
if (!/^(npipe|unix):\/\//.test(host)) { console.error(`[멈춤] Docker 연결 대상이 로컬 엔진이 아닙니다(${ctx}: ${host})`); process.exit(2); }
const cinfo = sh("docker", ["inspect", "-f", "{{.State.Running}} {{.Config.Image}}", C]);
if (!/^true postgres:/.test(cinfo)) { console.error(`[멈춤] 컨테이너 ${C} 상태·이미지가 예상과 다릅니다(${cinfo})`); process.exit(2); }
if (!M108) { console.error("0108 파일 없음"); process.exit(2); }
console.log(`안전: Docker ${ctx}(${host}), 컨테이너 ${C} ${cinfo.replace(/^true /, "실행 중 ")}, 실행 표식 ${RUN_ID.slice(0, 8)}`);

// 안전 ②③ 만든 DB만
function create(db) {
  if (!/^qa_m3_[a-z0-9_]+$/.test(db)) stop(`[멈춤] 시험 DB 이름 규칙 위반: ${db}`);
  if (adm(`select count(*) from pg_database where datname = '${db}'`) !== "0") stop(`[멈춤] ${db}가 이미 있습니다 — 남의 DB일 수 있어 지우지 않고 멈춥니다`);
  adm(`create database ${db}`); adm(`comment on database ${db} is '${TAG} ${RUN_ID}'`);
  made.set(db, adm(`select oid from pg_database where datname = '${db}'`));
}
function drop(db) {
  const oid = made.get(db); if (!oid) return;
  const row = adm(`select d.oid || '|' || pg_get_userbyid(d.datdba) || '|' || coalesce(shobj_description(d.oid, 'pg_database'), '') from pg_database d where d.datname = '${db}'`);
  if (row === `${oid}|postgres|${TAG} ${RUN_ID}`) { adm(`drop database ${db}`); made.delete(db); }
  else console.error(`[주의] ${db}의 OID·소유자·표식이 달라 지우지 않았습니다(${row || "없음"})`);
}
const D = "qa_m3_0108";
const results = [];
const check = (k, ok, note = "") => { results.push([k, ok]); console.log(`${ok ? "통과" : "실패"} ${k}${note ? " — " + note : ""}`); };
const mig = (f) => read(`supabase/migrations/${f}`).replace(LAB_LINE, "-- lab").replace("create extension if not exists http with schema extensions;", "-- http 흉내");

create(D);
for (const [n, p] of [["stub", stub], ["기본권한", supa], ["저장소 흉내 보강", storageLikeSupabase], ["~0107", sp + migs.filter((f) => f < "0108").map(mig).join("\n")]]) {
  const r = run(D, p); if (r.status) stop(`[${n}] 실패 ${errs(r)}`);
}
{ const r = run(D, sp + `insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1','o@x.test');
insert into public.profiles (id, email) values ('00000000-0000-0000-0000-0000000000a1','o@x.test') on conflict do nothing;
insert into public.mall_builder_stores (id, name, owner_id, slug) values ('00000000-0000-0000-0000-00000000005a','시험몰','00000000-0000-0000-0000-0000000000a1','qa-mall');
insert into mall_builder_store_staff (store_id, user_id, role) values ('00000000-0000-0000-0000-00000000005a','00000000-0000-0000-0000-0000000000a1','owner') on conflict do nothing;`);
  if (r.status) stop(`[기본 자료] 실패 ${errs(r)}`); }

// 1) 0108 전후: 기존 함수 본문·권한, 저장소 정책, 제안·슬롯 표 정의가 글자 그대로. 새 함수는 reject 하나
const q = (sql) => run(D, sp + sql).stdout.trim();
const fnSnap = () => q(`select string_agg(p.oid::regprocedure::text || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(array_to_string(p.proacl, ','), ''), E'\\n' order by p.oid::regprocedure::text)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'mall_builder_private') and p.proname <> 'mall_builder_photo_proposal_reject';`);
const polSnap = () => q(`select string_agg(schemaname || '.' || tablename || '|' || policyname || '|' || cmd || '|' || array_to_string(roles, ',') || '|' || coalesce(qual, '') || '|' || coalesce(with_check, ''), E'\\n' order by schemaname, tablename, policyname) from pg_policies;`);
const tblSnap = () => q(`select string_agg(table_name || '.' || column_name || ':' || data_type || ':' || coalesce(column_default, '') || ':' || is_nullable, E'\\n' order by table_name, ordinal_position)
  from information_schema.columns where table_schema = 'public' and table_name in ('mall_builder_photo_proposals', 'mall_builder_photo_apply_slots', 'mall_builder_products');`)
  + "\n" + q(`select string_agg(indexdef, E'\\n' order by indexname) from pg_indexes where tablename in ('mall_builder_photo_proposals', 'mall_builder_photo_apply_slots');`)
  + "\n" + q(`select string_agg(conname || ':' || pg_get_constraintdef(oid), E'\\n' order by conname) from pg_constraint where conrelid in ('public.mall_builder_photo_proposals'::regclass, 'public.mall_builder_photo_apply_slots'::regclass);`);
const newFns = () => q(`select coalesce(string_agg(p.oid::regprocedure::text, ',' order by 1), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'mall_builder_private') and p.proname like '%reject%';`);
const b = { fn: fnSnap(), pol: polSnap(), tbl: tblSnap(), nf: newFns() };
{ const r = run(D, sp + mig(M108)); if (r.status) stop(`[0108] 적용 실패 ${errs(r)}`); }
const a = { fn: fnSnap(), pol: polSnap(), tbl: tblSnap(), nf: newFns() };
check("R1-functions", b.fn.length > 0 && b.fn === a.fn, `기존 함수 ${b.fn.split("\n").length}개 본문·권한 ${b.fn === a.fn ? "그대로" : "다름"}`);
check("R1-policies", b.pol.length > 0 && b.pol === a.pol, `정책 ${b.pol.split("\n").length}개 ${b.pol === a.pol ? "그대로" : "다름"}`);
check("R1-tables", b.tbl === a.tbl, `제안·슬롯·상품 표 칸·색인·제약 ${b.tbl === a.tbl ? "그대로" : "다름"}`);
check("R2-new-function", b.nf === "" && a.nf === "mall_builder_photo_proposal_reject(uuid)", `새 함수 ${a.nf}`);
{ const r = run(D, sp + mig(M108)); check("R3-reapply", r.status === 0 && fnSnap() === a.fn && newFns() === a.nf, "같은 파일 다시 적용해도 오류·변화 0"); }

// 2) 단일 세션 시나리오
const sc = run(D, sp + read("scripts/scenario-0108-photo-reject.sql"));
if (sc.status) stop(`[시나리오] 실패 ${errs(sc)}`);
const lines = sc.stdout.split("\n").filter((l) => /^J\d/.test(l));
if (lines.length !== 16) check("J-count", false, `시나리오 결과 ${lines.length}줄(16 기대: J00~J11·J05b·J05c·J14·J15)`);
for (const line of lines) { const [k, v] = line.split("\t"); check(k, v === "t"); }

// 3) 두 세션 경합(잠금 3초 유지, 1초 뒤 상대 시작)
const S3 = "00000000-0000-0000-0000-0000000000b3", A1 = "00000000-0000-0000-0000-0000000000a1", P1 = "00000000-0000-0000-0000-0000000000f1";
const as = (uid) => `select set_config('request.jwt.claim.sub','${uid}', false);\nset role authenticated;\n`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prop = () => q(`select qa_prop('${P1}', 'operator', '${S3}');`).split("\n").pop();
const dead = (...rs) => rs.some((r) => /deadlock/i.test(r.err));
{ // J12a 거절이 제안을 잡은 동안 적용 시작 → 기다린 뒤 not_proposed, 슬롯 0
  const pid = prop();
  const x = runAsync(D, sp + as(A1) + `begin;\nselect mall_builder_photo_proposal_reject('${pid}');\nselect pg_sleep(3);\ncommit;`);
  await sleep(1000);
  const y = await runAsync(D, sp + as(S3) + `select mall_builder_photo_apply_begin('${pid}');`);
  const rx = await x;
  const slots = q(`select count(*) from mall_builder_photo_apply_slots where proposal_id = '${pid}';`);
  check("J12a-reject-then-begin", rx.code === 0 && y.code === 0 && y.ms >= 1500 && rx.out.includes('"rejected"') && y.out.includes('"not_proposed"') && slots === "0" && !dead(rx, y),
    `begin 대기 ${y.ms}ms, 응답 ${y.out.includes('"not_proposed"') ? "not_proposed" : "?"}, 슬롯 ${slots}`);
}
{ // J12b 적용 시작이 슬롯을 만든 동안 거절 → 기다린 뒤 busy, 제안 proposed 유지
  const pid = prop();
  const x = runAsync(D, sp + as(S3) + `begin;\nselect mall_builder_photo_apply_begin('${pid}');\nselect pg_sleep(3);\ncommit;`);
  await sleep(1000);
  const y = await runAsync(D, sp + as(A1) + `select mall_builder_photo_proposal_reject('${pid}');`);
  const rx = await x;
  const st = q(`select status from mall_builder_photo_proposals where id = '${pid}';`);
  check("J12b-begin-then-reject", rx.code === 0 && y.code === 0 && y.ms >= 1500 && y.out.includes('"busy"') && st === "proposed" && !dead(rx, y),
    `거절 대기 ${y.ms}ms, 응답 ${y.out.includes('"busy"') ? "busy" : "?"}, 제안 ${st}`);
}
{ // J13 확정(commit)이 제안·상품·슬롯을 잡은 동안 거절 → 기다린 뒤 applied, 교착 0
  const pid = prop();
  const x0 = q(as(S3) + `select r ->> 'apply_id' from (select mall_builder_photo_apply_begin('${pid}') r) t;`).split("\n").pop();
  const sha = "cd".repeat(32), ex = Math.floor(Date.now() / 1000) + 300;
  const nm = q(`select qa_name('${x0}', 'k1', '${sha}', '${S3}');`).split("\n").pop();
  q(as(S3) + `select qa_put('${nm}', 3000);`);
  const url = `https://qa.supabase.test/storage/v1/object/public/mall-builder-applied/${nm}`;
  const sig = q(`select qa_fsig('${x0}', 'k1', '${sha}', 3000, ${ex}, '${S3}', '${url}');`).split("\n").pop();
  const x = runAsync(D, sp + as(S3) + `begin;\nselect mall_builder_photo_apply_commit('${x0}', 'k1', '${sha}', 3000, ${ex}, '${sig}', '${url}');\nselect pg_sleep(3);\ncommit;`);
  await sleep(1000);
  const y = await runAsync(D, sp + as(A1) + `select mall_builder_photo_proposal_reject('${pid}');`);
  const rx = await x;
  const st = q(`select status from mall_builder_photo_proposals where id = '${pid}';`);
  check("J13-commit-then-reject", rx.code === 0 && rx.out.includes('"done"') && y.code === 0 && y.ms >= 1500 && y.out.includes('"applied"') && st === "applied" && !dead(rx, y),
    `거절 대기 ${y.ms}ms, 응답 ${y.out.includes('"applied"') ? "applied" : "?"}, 제안 ${st}, 교착 ${dead(rx, y) ? "있음" : "없음"}`);
}

// 4) 외부 호출 0
check("E1", !/extensions\.http|http_(get|post)|net\.http/.test(read(`supabase/migrations/${M108}`)), "0108 원문에 http·pg_net 호출 없음");

if (!process.env.KEEP) cleanup();
const left = adm(`select count(*) from pg_database where datname like 'qa_m3_%'`);
const fail = results.filter(([, ok]) => !ok).length;
console.log(`합계 ${results.length - fail}/${results.length}${fail ? " — 실패 있음" : " 통과"}, 이번에 만든 시험 DB ${made.size === 0 ? "모두 삭제" : made.size + "개 남음"}(qa_m3_* 남은 수 ${left})`);
process.exit(fail ? 1 : 0);
