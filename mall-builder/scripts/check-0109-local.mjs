// 0109 자동 배송 완료·자동 구매 확정 「실제 전이」 기준 — 로컬 격리 DB 검증(운영·Lab·공유 DB 접속 0, 외부망 0).
// 실행: node mall-builder/scripts/check-0109-local.mjs
// 안전(0106~0108 실행기와 같음): 로컬 Docker 엔진(npipe/unix)·컨테이너 aww-pg-test(postgres 이미지)일 때만, 시험 DB qa_ap_0109는 없을 때만 만들고
//   OID·소유자·실행 표식을 기록해 그 DB만 지운다.
// 검증: B0) 0109 적용 전(되돌림 트랜잭션 안)에 같은 자료로 결함 재현 — 같은 상태 이력 줄 때문에 자동 진행이 안 됨
//       R1) 다른 함수 본문·권한 전후 동일 R2) auto_progress 본문 = 0032 본문에서 기준 시각 두 줄만 바뀜, 권한 동일
//       R3) 도우미는 정의자 아님·회원/비회원 실행 0 R4) 재적용 무변화
//       A1~A8) 적용 뒤 결과 E1) 외부 호출 0
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
const C = "aww-pg-test";
const RUN_ID = randomUUID();
const TAG = "check-0109-local";
const read = (p) => readFileSync(join(SRC, p), "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");
const LAB_LINE = /^select lab_admin\.register_program\('mall-builder'\);\s*$/m;
const stub = read("scripts/check-prod-bundle-local.mjs").match(/const stub = `([\s\S]*?)`;/)[1];
const supa = "alter default privileges in schema public grant execute on functions to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;";
const storageLikeSupabase = "grant select, insert, update, delete on storage.objects to anon, authenticated; grant select on storage.buckets to anon, authenticated; create unique index if not exists qa_objects_bucket_name on storage.objects (bucket_id, name);";
const migs = readdirSync(join(SRC, "supabase", "migrations")).filter((f) => f.endsWith(".sql")).sort();
const M109 = migs.find((f) => f.startsWith("0109"));
const sh = (cmd, a) => execFileSync(cmd, a, { encoding: "utf8" }).trim();
const adm = (sql) => sh("docker", ["exec", C, "psql", "-X", "-U", "postgres", "-d", "postgres", "-q", "-At", "-c", sql]);
const args = (db) => ["exec", "-i", C, "psql", "-X", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-f", "-"];
const run = (db, sql) => spawnSync("docker", args(db), { input: sql, encoding: "utf8", maxBuffer: 256 << 20 });
const errs = (r) => (r.stderr || "").split("\n").filter((l) => /ERROR/.test(l)).join("\n");
const sp = `set search_path to "$user", public, extensions;\n`;
const made = new Map();
function cleanup() { for (const db of [...made.keys()]) drop(db); }
const stop = (msg) => { console.error(msg); cleanup(); process.exit(2); };

const ctx = sh("docker", ["context", "show"]);
const host = sh("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}", ctx]);
if (!/^(npipe|unix):\/\//.test(host)) { console.error(`[멈춤] Docker 연결 대상이 로컬 엔진이 아닙니다(${ctx}: ${host})`); process.exit(2); }
const cinfo = sh("docker", ["inspect", "-f", "{{.State.Running}} {{.Config.Image}}", C]);
if (!/^true postgres:/.test(cinfo)) { console.error(`[멈춤] 컨테이너 ${C} 상태·이미지가 예상과 다릅니다(${cinfo})`); process.exit(2); }
if (!M109) { console.error("0109 파일 없음"); process.exit(2); }
console.log(`안전: Docker ${ctx}(${host}), 컨테이너 ${C} ${cinfo.replace(/^true /, "실행 중 ")}, 실행 표식 ${RUN_ID.slice(0, 8)}`);

function create(db) {
  if (!/^qa_ap_[a-z0-9_]+$/.test(db)) stop(`[멈춤] 시험 DB 이름 규칙 위반: ${db}`);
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
const D = "qa_ap_0109";
const results = [];
const check = (k, ok, note = "") => { results.push([k, ok]); console.log(`${ok ? "통과" : "실패"} ${k}${note ? " — " + note : ""}`); };
const mig = (f) => read(`supabase/migrations/${f}`).replace(LAB_LINE, "-- lab").replace("create extension if not exists http with schema extensions;", "-- http 흉내");
const q = (sql) => { const r = run(D, sp + sql); if (r.status) stop(`[질의] 실패 ${errs(r)}`); return r.stdout.trim(); };

create(D);
for (const [n, p] of [["stub", stub], ["기본권한", supa], ["저장소 흉내 보강", storageLikeSupabase], ["~0108", sp + migs.filter((f) => f < "0109").map(mig).join("\n")]]) {
  const r = run(D, p); if (r.status) stop(`[${n}] 실패 ${errs(r)}`);
}

// 자료: 몰 S(대표 A1), 자동 배송 완료 3일·자동 구매 확정 7일, 실행 토큰 해시 'a'×64
const S = "00000000-0000-0000-0000-00000000005a", A1 = "00000000-0000-0000-0000-0000000000a1", TOKEN = "a".repeat(64);
const O = (n) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`;
const ord = (n, status) => `insert into mall_builder_orders (id, store_id, seq, order_no, user_id, receiver, depositor, status, total) values ('${O(n)}','${S}',${900 + n},'AP-${n}','${A1}','{"zip":"1"}','시험','${status}',1000);`;
const ev = (n, from, to, ago) => `insert into mall_builder_order_events (order_id, from_status, to_status, actor_role, note, created_at) values ('${O(n)}',${from ? `'${from}'` : "null"},'${to}','staff','qa',now() - interval '${ago}');`;
q(`insert into auth.users (id, email) values ('${A1}','o@x.test');
insert into public.profiles (id, email) values ('${A1}','o@x.test') on conflict do nothing;
insert into public.mall_builder_stores (id, name, owner_id, slug) values ('${S}','시험몰','${A1}','qa-mall');
insert into public.mall_builder_store_schedulers (store_id, auto_deliver_days, auto_confirm_days) values ('${S}', 3, 7);
insert into public.mall_builder_store_scheduler_secrets (store_id, run_token_hash) values ('${S}', '${TOKEN}');
-- O1 배송 중 5일 전 + 1시간 전 같은 상태 줄(세금계산서) → 고친 뒤 자동 배송 완료
${ord(1, "shipping")} ${ev(1, "preparing", "shipping", "5 days")} ${ev(1, "shipping", "shipping", "1 hour")}
-- O2 배송 중 1일 전(실제) → 아직
${ord(2, "shipping")} ${ev(2, "preparing", "shipping", "1 day")}
-- O3 배송 완료 10일 전 + 1시간 전 같은 상태 줄(현금영수증) → 고친 뒤 자동 구매 확정
${ord(3, "delivered")} ${ev(3, "shipping", "delivered", "10 days")} ${ev(3, "delivered", "delivered", "1 hour")}
-- O4 반품 거절(return_requested → delivered) 2일 전 → 다시 시작 유지, 아직
${ord(4, "delivered")} ${ev(4, "shipping", "delivered", "10 days")} ${ev(4, "delivered", "return_requested", "9 days")} ${ev(4, "return_requested", "delivered", "2 days")}
-- O5 배송 완료, 이력 없음 → 대상 아님(지금과 같음)
${ord(5, "delivered")}
-- O6 배송 중인데 같은 상태 줄만 5일 전(실제 전이 기록 없음) → 고친 뒤 대상에서 빠짐
${ord(6, "shipping")} ${ev(6, "shipping", "shipping", "5 days")}
-- O7 처음 이력이 없음(null) → 배송 완료 10일 전 → 자동 구매 확정(null도 실제 전이)
${ord(7, "delivered")} ${ev(7, null, "delivered", "10 days")}
-- O8 배송 완료 10일 전 + 교환 접수 줄(delivered → delivered) 2일 전 → 고친 뒤 자동 구매 확정
${ord(8, "delivered")} ${ev(8, "shipping", "delivered", "10 days")} ${ev(8, "delivered", "delivered", "2 days")}`);
const statuses = () => q(`select string_agg(order_no || '=' || status, ',' order by seq) from mall_builder_orders where store_id = '${S}';`);
const start = statuses();

// B0) 0109 전: 같은 자료로 실행하고 되돌림 → 결함 재현(O1·O3·O8 진행 안 됨, O6은 진행됨)
const before = q(`begin;\nselect mall_builder_auto_progress('${TOKEN}')::text;\nselect string_agg(order_no || '=' || status, ',' order by seq) from mall_builder_orders where store_id = '${S}';\nrollback;`).split("\n");
check("B0-bug-reproduced", before[1] === "AP-1=shipping,AP-2=shipping,AP-3=delivered,AP-4=delivered,AP-5=delivered,AP-6=delivered,AP-7=confirmed,AP-8=delivered" && statuses() === start,
  `0109 전 결과 ${before[1]} (되돌린 뒤 ${statuses() === start ? "원상태" : "바뀜"})`);

// 적용 전 정의 기록
const fnSnap = () => q(`select string_agg(p.oid::regprocedure::text || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(array_to_string(p.proacl, ','), ''), E'\\n' order by p.oid::regprocedure::text)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'mall_builder_private') and p.proname not in ('mall_builder_auto_progress', 'status_entered_at');`);
const apDef = () => q(`select pg_get_functiondef('public.mall_builder_auto_progress(text)'::regprocedure);`);
const apAcl = () => q(`select coalesce(array_to_string(proacl, ','), '') || '|' || prosecdef || '|' || array_to_string(proconfig, ',') from pg_proc where oid = 'public.mall_builder_auto_progress(text)'::regprocedure;`);
const b = { fn: fnSnap(), def: apDef(), acl: apAcl() };
{ const r = run(D, sp + mig(M109)); if (r.status) stop(`[0109] 적용 실패 ${errs(r)}`); }
const a = { fn: fnSnap(), def: apDef(), acl: apAcl() };
check("R1-other-functions", b.fn.length > 0 && b.fn === a.fn, `다른 함수 ${b.fn.split("\n").length}개 본문·권한 ${b.fn === a.fn ? "그대로" : "다름"}`);
const expected = b.def
  .replace("(select max(e.created_at) from public.mall_builder_order_events e where e.order_id = o.id and e.to_status = 'shipping')", "mall_builder_private.status_entered_at(o.id, 'shipping')")
  .replace("(select max(e.created_at) from public.mall_builder_order_events e where e.order_id = o.id and e.to_status = 'delivered')", "mall_builder_private.status_entered_at(o.id, 'delivered')");
check("R2-body-two-lines-only", expected !== b.def && a.def === expected && b.acl === a.acl, `본문 차이 = 기준 시각 두 줄만, 권한·정의자·search_path ${b.acl === a.acl ? "그대로" : "다름"}`);
const helper = q(`select p.prosecdef || '|' || has_function_privilege('anon', p.oid, 'execute') || '|' || has_function_privilege('authenticated', p.oid, 'execute') || '|' || has_function_privilege('public', p.oid, 'execute') || '|' || array_to_string(p.proconfig, ',') || '|' || p.provolatile::text
  from pg_proc p where p.oid = 'mall_builder_private.status_entered_at(uuid,text)'::regprocedure;`);
check("R3-helper-privileges", helper === 'false|false|false|false|search_path=""|s', `도우미 ${helper}`);
{ const r = run(D, sp + mig(M109)); check("R4-reapply", r.status === 0 && fnSnap() === a.fn && apDef() === a.def, "같은 파일 다시 적용해도 오류·변화 0"); }

// A) 적용 뒤 실행
const out = q(`select mall_builder_auto_progress('${TOKEN}')::text;`);
const st = Object.fromEntries(statuses().split(",").map((x) => x.split("=")));
check("A1-shipping-with-same-status-line", st["AP-1"] === "delivered", `O1 ${st["AP-1"]}(배송 중 5일 + 같은 상태 줄 → 배송 완료)`);
check("A2-recent-shipping-kept", st["AP-2"] === "shipping", `O2 ${st["AP-2"]}`);
check("A3-delivered-with-same-status-line", st["AP-3"] === "confirmed", `O3 ${st["AP-3"]}(배송 완료 10일 + 현금영수증 줄 → 구매 확정)`);
check("A4-return-reject-restarts", st["AP-4"] === "delivered", `O4 ${st["AP-4"]}(반품 거절 2일 전 → 다시 시작 유지)`);
check("A5-no-events-not-target", st["AP-5"] === "delivered", `O5 ${st["AP-5"]}`);
check("A6-only-same-status-lines-excluded", st["AP-6"] === "shipping", `O6 ${st["AP-6"]}(실제 전이 없음 → 대상 아님)`);
check("A7-null-from-counts", st["AP-7"] === "confirmed" && st["AP-8"] === "confirmed", `O7 ${st["AP-7"]}, O8 ${st["AP-8"]}(교환 접수 줄 무시)`);
const sys = q(`select count(*) from mall_builder_order_events where actor_role = 'system' and order_id in ('${O(1)}','${O(3)}','${O(7)}','${O(8)}');`);
const outJ = JSON.parse(out);
check("A8-result-and-events", outJ.delivered === 1 && outJ.confirmed === 3 && outJ.paused === false && sys === "4"
  && q(`select last_auto_progressed || '/' || total_auto_progressed from mall_builder_store_schedulers where store_id = '${S}';`) === "4/4",
  `응답 ${out}, 시스템 이력 ${sys}줄, 집계 4/4`);

check("E1", !/extensions\.http|http_(get|post)|net\.http/.test(read(`supabase/migrations/${M109}`)), "0109 원문에 http·pg_net 호출 없음");

if (!process.env.KEEP) cleanup();
const left = adm(`select count(*) from pg_database where datname like 'qa_ap_%'`);
const fail = results.filter(([, ok]) => !ok).length;
console.log(`합계 ${results.length - fail}/${results.length}${fail ? " — 실패 있음" : " 통과"}, 이번에 만든 시험 DB ${made.size === 0 ? "모두 삭제" : made.size + "개 남음"}(qa_ap_* 남은 수 ${left})`);
process.exit(fail ? 1 : 0);
