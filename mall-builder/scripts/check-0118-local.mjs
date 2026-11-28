// 0118 등급별 적립률 저장 RPC 검사 — B2B-IT12-GRADE-DIRECT-WRITE-P1(운영·Lab·공유 DB 접속 0, 외부망 0)
// 실행: node mall-builder/scripts/check-0118-local.mjs          정적 검사만(DB 없음)
//       node mall-builder/scripts/check-0118-local.mjs --db     정적 검사 + 로컬 Docker 격리 DB에서 시나리오 실행
// --db 안전(0109 실행기와 같음): 로컬 Docker 엔진(npipe/unix)·컨테이너 aww-pg-test(postgres 이미지)일 때만, 시험 DB qa_ap_0118은 없을 때만 만들고
//   OID·소유자·실행 표식을 기록해 그 DB만 지운다. 2026-11-28 작성 시점: 지정된 일회성 qa_ DB가 없어 --db는 실행하지 않음(NOT_RUN).
// 정적: S1 공개 함수는 정의자·search_path 빈값·유저 권한 검사 S2 가드는 정의자 아님 S3 실행 권한(anon 회수·authenticated 부여·가드 전부 회수)
//       S4 표·정책·표 권한을 바꾸지 않음(3단계 전) S5 고치는 칸은 point_rate 하나 S6 최상위 begin/commit 없음 S7 시나리오 항목 빠짐 없음
// DB:   R1 다른 함수 본문·권한 전후 동일 R2 표 권한·정책 전후 동일 R3 재적용 무변화 R4 시나리오 전부 통과(「통과됨(문제)」·「예상 밖 결과」 0)
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(SRC, p), "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");
const migs = readdirSync(join(SRC, "supabase", "migrations")).filter((f) => f.endsWith(".sql")).sort();
const M118 = migs.find((f) => f.startsWith("0118"));
if (!M118) { console.error("0118 파일 없음"); process.exit(2); }
const sql = read(`supabase/migrations/${M118}`);
const code = sql.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n");
const scenario = read("scripts/scenario-0118-grade-point-rates.sql");

const results = [];
const check = (k, ok, note = "") => { results.push([k, ok]); console.log(`${ok ? "통과" : "실패"} ${k}${note ? " — " + note : ""}`); };
const fnBody = (name) => { const m = code.match(new RegExp(`create or replace function ${name.replace(/\./g, "\\.")}\\([^)]*\\)[\\s\\S]*?\\$\\$;`)); return m ? m[0] : ""; };

// ── 정적 ──
const save = fnBody("public.mall_builder_grade_point_rates_save");
const parse = fnBody("mall_builder_private.grade_point_rates_parse");
check("S1-save-definer-guard", /security definer set search_path = ''/.test(save) && /auth\.uid\(\) is null/.test(save) && /mall_builder_staff_can\(p_store_id, 'customers'\)/.test(save), "정의자·search_path 빈값·로그인·유저 권한 검사");
check("S2-parse-not-definer", parse !== "" && !/security definer/.test(parse) && /set search_path = ''/.test(parse), "가드는 호출자 권한, search_path 빈값");
const grants = code.match(/^(grant|revoke) .*$/gm) ?? [];
check("S3-execute-privileges", grants.length === 3
  && grants.includes("revoke all on function mall_builder_private.grade_point_rates_parse(jsonb) from public, anon, authenticated;")
  && grants.includes("revoke all on function public.mall_builder_grade_point_rates_save(uuid, jsonb) from public, anon;")
  && grants.includes("grant execute on function public.mall_builder_grade_point_rates_save(uuid, jsonb) to authenticated;"), `권한 문장 ${grants.length}개`);
check("S4-no-table-or-policy-change", !/\b(create|drop|alter) (table|policy|index|trigger)\b/i.test(code) && !/\bon table\b/i.test(code) && !/\b(grant|revoke)\b[^;]*\bon (public\.)?mall_builder_/i.test(code), "표·정책·트리거·표 권한 문장 0");
const updates = [...code.matchAll(/update public\.(\w+)[^;]*?\bset\b([^;]*?)\bfrom\b/g)];
check("S5-only-point-rate", updates.length === 1 && updates[0][1] === "mall_builder_customer_grades" && /^\s*point_rate = r\.rate\s*$/.test(updates[0][2]) && !/\b(insert into|delete from)\b/i.test(code), "update 1개(point_rate만), insert·delete 0");
check("S6-no-top-level-tx", !/^\s*(begin|commit);\s*$/im.test(code), "최상위 begin/commit 없음");
const labels = ["0a", "0b", "0c", "0d", "A1", "A1v", "A2", "A3", "A3v", "A4", "A4v", "B1", "B2", "B3", "B4", "B5", "B6", "Bv", "C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11", "C12", "C13", "Cv", "Cw", "D1", "E1", "E1v"];
const missing = labels.filter((l) => !scenario.includes(`'${l}`));
check("S7-scenario-items", missing.length === 0, missing.length ? `빠짐 ${missing.join(",")}` : `${labels.length}개 항목`);

// ── DB(--db일 때만) ──
if (process.argv.includes("--db")) {
  const C = "aww-pg-test";
  const RUN_ID = randomUUID();
  const TAG = "check-0118-local";
  const D = "qa_ap_0118";
  const LAB_LINE = /^select lab_admin\.register_program\('mall-builder'\);\s*$/m;
  const stub = read("scripts/check-prod-bundle-local.mjs").match(/const stub = `([\s\S]*?)`;/)[1];
  const supa = "alter default privileges in schema public grant execute on functions to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;";
  const storageLike = read("scripts/check-0109-local.mjs").match(/const storageLikeSupabase = "([^"]*)";/)[1];
  const sh = (cmd, a) => execFileSync(cmd, a, { encoding: "utf8" }).trim();
  const adm = (s) => sh("docker", ["exec", C, "psql", "-X", "-U", "postgres", "-d", "postgres", "-q", "-At", "-c", s]);
  const run = (db, s, extra = []) => spawnSync("docker", ["exec", "-i", C, "psql", "-X", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-At", ...extra, "-f", "-"], { input: s, encoding: "utf8", maxBuffer: 256 << 20 });
  const errs = (r) => (r.stderr || "").split("\n").filter((l) => /ERROR/.test(l)).join("\n");
  const sp = `set search_path to "$user", public, extensions;\n`;
  const made = new Map();
  const drop = (db) => {
    const oid = made.get(db); if (!oid) return;
    const row = adm(`select d.oid || '|' || pg_get_userbyid(d.datdba) || '|' || coalesce(shobj_description(d.oid, 'pg_database'), '') from pg_database d where d.datname = '${db}'`);
    if (row === `${oid}|postgres|${TAG} ${RUN_ID}`) { adm(`drop database ${db}`); made.delete(db); }
    else console.error(`[주의] ${db}의 OID·소유자·표식이 달라 지우지 않았습니다(${row || "없음"})`);
  };
  const stop = (msg) => { console.error(msg); for (const db of [...made.keys()]) drop(db); process.exit(2); };
  const ctx = sh("docker", ["context", "show"]);
  const host = sh("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}", ctx]);
  if (!/^(npipe|unix):\/\//.test(host)) stop(`[멈춤] Docker 연결 대상이 로컬 엔진이 아닙니다(${ctx}: ${host})`);
  const cinfo = sh("docker", ["inspect", "-f", "{{.State.Running}} {{.Config.Image}}", C]);
  if (!/^true postgres:/.test(cinfo)) stop(`[멈춤] 컨테이너 ${C} 상태·이미지가 예상과 다릅니다(${cinfo})`);
  if (adm(`select count(*) from pg_database where datname = '${D}'`) !== "0") stop(`[멈춤] ${D}가 이미 있습니다 — 남의 DB일 수 있어 지우지 않고 멈춥니다`);
  adm(`create database ${D}`); adm(`comment on database ${D} is '${TAG} ${RUN_ID}'`);
  made.set(D, adm(`select oid from pg_database where datname = '${D}'`));
  console.log(`안전: Docker ${ctx}(${host}), 컨테이너 ${C}, 시험 DB ${D}, 실행 표식 ${RUN_ID.slice(0, 8)}`);
  const mig = (f) => read(`supabase/migrations/${f}`).replace(LAB_LINE, "-- lab").replace("create extension if not exists http with schema extensions;", "-- http 흉내");
  for (const [n, p] of [["stub", stub], ["기본권한", supa], ["저장소 흉내 보강", storageLike], ["~0117", sp + migs.filter((f) => f < "0118").map(mig).join("\n")]]) {
    const r = run(D, p); if (r.status) stop(`[${n}] 실패 ${errs(r)}`);
  }
  const q = (s) => { const r = run(D, sp + s); if (r.status) stop(`[질의] 실패 ${errs(r)}`); return r.stdout.trim(); };
  const fnSnap = () => q(`select string_agg(p.oid::regprocedure::text || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(array_to_string(p.proacl, ','), ''), E'\\n' order by p.oid::regprocedure::text)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'mall_builder_private') and p.proname not in ('mall_builder_grade_point_rates_save', 'grade_point_rates_parse');`);
  const tblSnap = () => q(`select coalesce(array_to_string(c.relacl, ','), '') || '|' || (select string_agg(policyname || ':' || cmd || ':' || coalesce(qual, '') || ':' || coalesce(with_check, ''), ';' order by policyname) from pg_policies where tablename = 'mall_builder_customer_grades')
    from pg_class c where c.oid = 'public.mall_builder_customer_grades'::regclass;`);
  const b = { fn: fnSnap(), tbl: tblSnap() };
  { const r = run(D, sp + mig(M118)); if (r.status) stop(`[0118] 적용 실패 ${errs(r)}`); }
  const a = { fn: fnSnap(), tbl: tblSnap() };
  check("R1-other-functions", b.fn.length > 0 && b.fn === a.fn, `다른 함수 ${b.fn.split("\n").length}개 ${b.fn === a.fn ? "그대로" : "다름"}`);
  check("R2-table-acl-policies", b.tbl === a.tbl, `등급 표 권한·정책 ${b.tbl === a.tbl ? "그대로" : "다름"}`);
  const def = () => q(`select md5(string_agg(pg_get_functiondef(p.oid), '' order by p.oid)) from pg_proc p where p.proname in ('mall_builder_grade_point_rates_save', 'grade_point_rates_parse');`);
  const d1 = def();
  { const r = run(D, sp + mig(M118)); check("R3-reapply", r.status === 0 && def() === d1 && fnSnap() === a.fn && tblSnap() === a.tbl, "같은 파일 다시 적용해도 오류·변화 0"); }
  const s = run(D, sp + scenario);
  const out = `${s.stdout}\n${s.stderr}`;
  check("R4-scenario", s.status === 0 && !/통과됨\(문제\)|예상 밖 결과|division by zero/.test(out) && /scenario-0118 모든 항목 통과/.test(out), s.status === 0 ? "시나리오 끝까지 통과" : errs(s));
  drop(D);
} else {
  console.log("DB 검사 건너뜀(NOT_RUN) — --db 를 붙이면 로컬 Docker 격리 DB에서 실행");
}

const failed = results.filter(([, ok]) => !ok);
console.log(failed.length ? `실패 ${failed.length}/${results.length}` : `전부 통과 ${results.length}/${results.length}`);
process.exit(failed.length ? 1 : 0);
