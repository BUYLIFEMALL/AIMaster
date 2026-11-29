// B2B-IT12-P1-RLS-DRAFT 검사 — 등급 표 직접 쓰기 정책 회수 초안(운영·Lab·공유 DB 접속 0, 외부망 0, 공유 저장소는 읽기만)
// 실행: node D:/PDS/_tmp/B2B-IT12-P1-RLS-DRAFT/check-p1-revoke-local.mjs        정적 검사만(DB 없음)
//       node D:/PDS/_tmp/B2B-IT12-P1-RLS-DRAFT/check-p1-revoke-local.mjs --db   + 로컬 Docker 일회성 DB(qa_ap_p1rev)에서 시나리오
// --db 안전(0118 실행기와 같음): 로컬 Docker 엔진(npipe/unix)·컨테이너 aww-pg-test(postgres 이미지)일 때만, qa_ap_p1rev가 없을 때만 만들고
//   OID·소유자·실행 표식이 맞을 때만 그 DB를 지운다. 작성 시점(2026-11-29) --db는 실행하지 않음(NOT_RUN, Master 배정이 초안만).
// 정적: S1 회수 SQL의 바꾸는 문장은 정책 drop 1개뿐 S2 되돌리기 정책 = 0010 정책(글자 정규화 비교) S3 최상위 begin/commit 없음
//       S4 등급 표 정책을 만든·바꾼 마이그레이션은 0010뿐 S5 v1.18 후보·현재 src에 등급 표 직접 쓰기 0(v1.17 기준 src의 직접 쓰기는 되돌리기 결합 근거로 표시)
//       S6 마이그레이션의 등급 표 쓰기는 모두 정의자 함수 안(허용 예외: 0010 기본 등급 함수 — 정의자 트리거와 마이그레이션 시점만 부름)
//       S7 마지막 정의 기준 등급 관리 함수 4개가 staff_can(…,'customers') 검사 S8 시나리오 항목 빠짐 없음
// DB:   R1 회수 전후 함수 본문·실행 권한 동일 R2 등급 표 grant·RLS 플래그 동일 R3 다른 정책 전부 동일 R4 회수 재적용 무변화
//       R5 시나리오 1·2 통과 R6 되돌리기 뒤 정책 전체가 회수 전과 동일 R7 되돌리기 재적용 무변화
// v3(2026-11-29, Master msg_a8ba5cb7ebcb): --db 첫 분기에서 정적 실패·미검증 차단(docker 호출 0), 후보 사본 없으면 S5 미검증=실패.
// v2(2026-11-29, Master msg_d1e5eaf99219): S4·S6·S7과 --db는 전제 목록 include만 쓴다(0118 이하 전수 적용을 없앰).
//       S9 전제 목록 지문 일치·누락 0 S10 제외 파일이 판정 대상(등급 표·직원 함수·검사 함수·정책·일괄 권한)을 건드리지 않고 뒤 파일이 그 객체를 쓰지 않음
//       S11 전수 기준(기존 0118 격리 기준)과 전제 기준의 판정 대상 함수 마지막 정의·등급 표 정책이 같음(가정이 권한 결과에 영향 없음)
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";

const SRC = "//GT1_MEGA/d/AIMaster/mall-builder";                       // 공유 저장소(읽기만)
const HERE = dirname(fileURLToPath(import.meta.url));                    // 이 실행기가 있는 폴더(격리 사본·공유 결과 폴더 어디서나)
const ai = process.argv.indexOf("--cand");
const CAND = ai > 0 ? process.argv[ai + 1] : "D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE"; // v1.18 후보(a4a40acf)·v1.17 기준(f92a3903) 사본(IT12). 다른 PC는 --cand <폴더>
const norm = (s) => s.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const read = (p) => norm(readFileSync(p, "utf8"));
const noComments = (s) => s.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n");
const ws = (s) => s.replace(/\s+/g, " ").trim();
const migDir = join(SRC, "supabase", "migrations");
const allMigs = readdirSync(migDir).filter((f) => f.endsWith(".sql") && f <= "0118_~").sort(); // 저장소의 0118 이하 전부
const mig = (f) => read(join(migDir, f));
// v2: 시험 기준은 이름·지문으로 고정한 전제 목록(baseline/migrations-prereq.json)의 include만. 0083·0113·0114 제외(이유는 목록 안)
const BASE = JSON.parse(read(join(HERE, "baseline", "migrations-prereq.json")));
const migs = BASE.include.map((x) => x.file);
const sha = (f) => createHash("sha256").update(readFileSync(join(migDir, f))).digest("hex");
const revoke = read(join(HERE, "sql", "revoke-customer-grades-write.sql"));
const rollback = read(join(HERE, "sql", "rollback-customer-grades-write.sql"));
const sc1 = read(join(HERE, "scenario", "scenario-p1-1-before.sql"));
const sc2 = read(join(HERE, "scenario", "scenario-p1-2-after.sql"));

const results = [];
const check = (k, ok, note = "") => { results.push([k, ok]); console.log(`${ok ? "통과" : "실패"} ${k}${note ? " — " + note : ""}`); };
// $$ 본문(do 블록·함수 본문)을 지운 최상위 문장
const topLevel = (s) => noComments(s).replace(/\$([A-Za-z0-9_]*)\$[\s\S]*?\$\1\$/g, "$$…$$");

// S1
{
  const top = topLevel(revoke);
  const changing = top.split(";").map(ws).filter((x) => /^(create|alter|drop|grant|revoke|insert|update|delete|truncate|comment|security)\b/i.test(x));
  check("S1-revoke-only-drops-policy", changing.length === 1 && changing[0] === 'drop policy if exists "mall_builder_customer_grades_write" on public.mall_builder_customer_grades',
    `바꾸는 문장 ${changing.length}개: ${changing.join(" | ")}`);
}
// S2
{
  const m10 = noComments(mig(migs.find((f) => f.startsWith("0010"))));
  const orig = m10.match(/create policy "mall_builder_customer_grades_write"[\s\S]*?;/)?.[0] ?? "";
  const rb = rollback.match(/\$p\$([\s\S]*?)\$p\$/)?.[1] ?? "";
  check("S2-rollback-equals-0010", orig !== "" && ws(orig).replace(/;$/, "") === ws(rb), ws(rb).slice(0, 90) + "…");
}
// S3
for (const [n, s] of [["revoke", revoke], ["rollback", rollback]]) {
  check(`S3-no-top-level-tx-${n}`, !/^\s*(begin|commit|rollback|start transaction)\s*;/im.test(topLevel(s)));
}
// S4
{
  const hits = migs.filter((f) => /(create|alter|drop) policy[^;]*on public\.mall_builder_customer_grades\b/i.test(noComments(mig(f))));
  check("S4-policies-only-0010", hits.length === 1 && hits[0].startsWith("0010"), hits.join(", "));
}
// S5
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx|mjs|js)$/.test(n) ? [p] : []; });
const directWrites = (root) => walk(root).flatMap((p) => {
  const s = read(p); const out = []; const re = /\.from\(\s*["'`]mall_builder_customer_grades["'`]\s*\)/g; let m;
  while ((m = re.exec(s))) { const end = s.indexOf(";", m.index); const chain = s.slice(m.index, end < 0 ? m.index + 600 : end);
    if (/\.(insert|update|upsert|delete)\s*\(/.test(chain)) out.push(`${p.slice(root.length + 1)}:${s.slice(0, m.index).split("\n").length}`); }
  return out;
});
{
  const hasCand = existsSync(join(CAND, "candidate", "src")) && existsSync(join(CAND, "base", "src"));
  const cand = hasCand ? directWrites(join(CAND, "candidate", "src")) : [];
  const cur = directWrites(join(SRC, "src"));
  const base = hasCand ? directWrites(join(CAND, "base", "src")) : ["(후보 사본 없음 — IT12 기록: lib/benefit-actions.ts:55)"];
  // v3: 후보 사본이 없으면 통과가 아니라 「미검증」(실패로 셈) — --db도 시작하지 않음
  check("S5-no-direct-write-v118", hasCand && cand.length === 0 && cur.length === 0,
    `${hasCand ? `후보 ${cand.length}곳` : `미검증: 후보 사본 없음(${CAND}) — --cand <0118 후보 사본 폴더>로 지정`}·현재 src ${cur.length}곳`);
  console.log(`참고 v1.17 기준 src 직접 쓰기 ${base.length}곳: ${base.join(", ") || "없음"} — 회수 뒤 v1.17 이하로 앱을 되돌리면 이 쓰기가 조용히 0행이 되므로 되돌리기 SQL을 먼저 적용`);
}
// S6
{
  const bad = [];
  let total = 0;
  for (const f of migs) {
    const s = noComments(mig(f));
    const re = /(insert into|update|delete from)\s+public\.mall_builder_customer_grades\b/gi; let m;
    while ((m = re.exec(s))) {
      total++;
      const before = s.slice(0, m.index);
      const fi = [...before.matchAll(/create (or replace )?function\b/gi)].at(-1)?.index ?? -1; // 가장 가까운 앞쪽 함수 정의
      const hdr = fi < 0 ? "" : before.slice(fi).match(/create (or replace )?function\s+([a-z_.]+)[\s\S]*?\bas\s+\$/i);
      const name = hdr?.[2] ?? "(함수 밖)";
      const header = hdr?.[0] ?? "";
      // 함수 본문 안인지: 헤더의 $..$ 뒤로 닫는 $..$가 아직 없어야 함
      const inside = fi >= 0 && !/\$\$;|\$function\$;/.test(before.slice(fi + header.length));
      const definer = /security definer/i.test(header);
      const allowed = name === "public.mall_builder_default_grades" && f.startsWith("0010");
      if (!inside || (!definer && !allowed)) bad.push(`${f}:${s.slice(0, m.index).split("\n").length} ${name}${inside ? "" : "(본문 밖)"}${definer ? "" : "(정의자 아님)"}`);
    }
  }
  check("S6-migration-writes-in-definer", bad.length === 0, `쓰기 ${total}곳${bad.length ? " / 문제 " + bad.join(", ") : ""}`);
}
// S7
{
  const lastDef = (name) => { let body = "", file = "";
    for (const f of migs) { const s = noComments(mig(f)); const re = new RegExp(`create or replace function ${name.replace(/\./g, "\\.")}\\([\\s\\S]*?\\$\\$;`, "g"); let m;
      while ((m = re.exec(s))) { body = m[0]; file = f; } }
    return { body, file }; };
  const names = ["public.mall_builder_grade_save", "public.mall_builder_grade_delete", "public.mall_builder_customer_set_grade", "public.mall_builder_grade_point_rates_save"];
  const rows = names.map((n) => { const d = lastDef(n); return { n, file: d.file, ok: /mall_builder_staff_can\([^)]*'customers'\)/.test(d.body) }; });
  check("S7-guards-staff-can-customers", rows.every((r) => r.ok && r.file), rows.map((r) => `${r.n.split(".")[1]}@${r.file.slice(0, 5)}${r.ok ? "" : "(검사 없음)"}`).join(", "));
}
// S8
{
  const need1 = ["B0", "B1", "B2", "B3", "B4"];
  const need2 = ["R0", "R0b", "R0c", "R1", "W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "Wv", "E1", "E1v", "D1", "D2", "D2v", "D3", "D4", "D4v", "D5", "D6", "D7", "D8", "D9", "D10", "D10v", "D11", "D12", "Z1"];
  const has = (s, k) => new RegExp(`'${k}'`).test(s);
  const miss = [...need1.filter((k) => !has(sc1, k)), ...need2.filter((k) => !has(sc2, k))];
  check("S8-scenario-items", miss.length === 0 && /scenario-p1-1 모든 항목 통과/.test(sc1) && /scenario-p1-2 모든 항목 통과/.test(sc2), miss.length ? `빠짐 ${miss.join(",")}` : `${need1.length + need2.length}개`);
}

// S9 전제 목록: 지문 일치, 0118 이하 저장소 파일이 include·exclude 어디에도 빠지지 않음, 겹침 없음, 순서 유지
let s9ok = false;
{
  const listed = [...BASE.include, ...BASE.exclude];
  const missingFile = listed.filter((x) => !allMigs.includes(x.file)).map((x) => x.file);
  const badSha = listed.filter((x) => allMigs.includes(x.file) && sha(x.file) !== x.sha256).map((x) => x.file);
  const unlisted = allMigs.filter((f) => !listed.some((x) => x.file === f));
  const overlap = BASE.include.filter((x) => BASE.exclude.some((y) => y.file === x.file)).map((x) => x.file);
  const sorted = migs.every((f, i) => i === 0 || migs[i - 1] < f);
  s9ok = !missingFile.length && !badSha.length && !unlisted.length && !overlap.length && sorted && BASE.exclude.every((x) => x.reason);
  check("S9-prereq-list-fixed", s9ok, `include ${BASE.include.length}·exclude ${BASE.exclude.map((x) => x.file.slice(0, 4)).join("/")}`
    + (missingFile.length ? ` 없는 파일 ${missingFile}` : "") + (badSha.length ? ` 지문 다름 ${badSha}` : "") + (unlisted.length ? ` 목록 밖 ${unlisted}` : "") + (overlap.length ? ` 겹침 ${overlap}` : ""));
}
// S10 제외 파일의 영향: 판정 대상을 만들거나 바꾸지 않고, 뒤 include 파일이 제외 파일의 객체를 쓰지 않음
const TARGET_FNS = ["mall_builder_staff_can", "mall_builder_is_store_staff", "mall_builder_is_store_owner", "mall_builder_grade_save", "mall_builder_grade_delete",
  "mall_builder_customer_set_grade", "mall_builder_copy_store_setup", "mall_builder_grade_point_rates_save", "mall_builder_stores_default_grades", "mall_builder_default_grades"];
{
  const bad = []; const used = [];
  for (const { file } of BASE.exclude) {
    const s = noComments(mig(file));
    for (const fn of TARGET_FNS) if (new RegExp(`create (or replace )?function\\s+public\\.${fn}\\s*\\(`, "i").test(s)) bad.push(`${file.slice(0, 4)}:${fn} 재정의`);
    if (/\b(insert into|update|delete from|alter table|create policy|drop policy|alter policy)\s+(public\.)?mall_builder_customer_grades\b/i.test(s) || /\bon (public\.)?mall_builder_customer_grades\b/i.test(s)) bad.push(`${file.slice(0, 4)}:등급 표 변경`);
    if (/\b(insert into|update|delete from|alter table|create policy|drop policy|alter policy)\s+(public\.)?mall_builder_store_staff\b/i.test(s)) bad.push(`${file.slice(0, 4)}:직원 표 변경`);
    if (/default privileges|\bon all (tables|functions|sequences)\b|\bforce row level security\b/i.test(s)) bad.push(`${file.slice(0, 4)}:일괄 권한·force RLS`);
    // 동적 재작성(pg_get_functiondef 등)은 판정 대상 함수 이름이 파일에 나올 때만 문제(0114는 카드 부분 취소 함수만 지문 고정 후 재작성)
    const dyn = /\bpg_get_functiondef\b|\bregexp_replace\(\s*d\b|\breplace\(\s*d,/i.test(s);
    const named = TARGET_FNS.filter((fn) => new RegExp(`\\b${fn}\\b`).test(s));
    if (dyn && named.length) bad.push(`${file.slice(0, 4)}:판정 대상(${named})이 나오는 파일에서 함수 정의를 다시 씀`);
    if (dyn) console.log(`참고 ${file.slice(0, 4)} 동적 함수 재작성 있음 — 판정 대상 함수 이름 ${named.length}개`);
    const objs = [...s.matchAll(/create (?:or replace )?(?:function|table|view|type)\s+(?:if not exists\s+)?(?:[a-z_]+\.)?([a-z0-9_]+)/gi)].map((m) => m[1]);
    for (const later of migs.filter((f) => f > file)) { const t = noComments(mig(later)); for (const o of objs) if (new RegExp(`\\b${o}\\b`).test(t)) used.push(`${later.slice(0, 4)}→${file.slice(0, 4)}.${o}`); }
  }
  check("S10-excluded-no-impact", !bad.length && !used.length, bad.length || used.length ? [...bad, ...used].join(", ") : `제외 ${BASE.exclude.length}개 모두 판정 대상 무관, 뒤 파일 의존 0`);
}
// S11 전수 기준(기존 0118 격리 기준: 0118 이하 전부)과 전제 기준의 판정 대상이 같은가
{
  const lastIn = (list, fn) => { let body = "", file = "";
    for (const f of list) { const s = noComments(mig(f)); const re = new RegExp(`create or replace function public\\.${fn}\\s*\\([\\s\\S]*?\\$(?:\\$|function\\$);`, "gi"); let m;
      while ((m = re.exec(s))) { body = ws(m[0]); file = f; } }
    return { body, file }; };
  const polIn = (list) => list.flatMap((f) => [...noComments(mig(f)).matchAll(/(create|drop|alter) policy[^;]*on public\.mall_builder_customer_grades\b[^;]*;/gi)].map((m) => `${f.slice(0, 4)}:${ws(m[0])}`)).join("|");
  const diff = TARGET_FNS.filter((fn) => { const a = lastIn(allMigs, fn), b = lastIn(migs, fn); return a.file !== b.file || a.body !== b.body; });
  const missing = TARGET_FNS.filter((fn) => !lastIn(migs, fn).file);
  const polSame = polIn(allMigs) === polIn(migs);
  check("S11-basis-difference-no-permission-impact", !diff.length && !missing.length && polSame,
    `전수 ${allMigs.length}개 vs 전제 ${migs.length}개: 판정 대상 함수 ${TARGET_FNS.length}개 마지막 정의 ${diff.length ? "다름 " + diff : "같음"}${missing.length ? " / 정의 없음 " + missing : ""}, 등급 표 정책 ${polSame ? "같음" : "다름"}`);
}

if (process.argv.includes("--db")) {
  // v3: 첫 분기에서 차단 — 정적 검사(S1~S11, 특히 S9 지문·S5 후보 사본)가 하나라도 실패·미검증이면 docker 호출 0으로 끝냄
  const pre = results.filter(([, ok]) => !ok).map(([k]) => k);
  if (pre.length || !s9ok) { console.error(`[멈춤] 정적 검사 실패·미검증(${pre.join(", ") || "S9"}) — Docker·DB를 건드리지 않고 끝냅니다(docker 호출 0)`); process.exit(2); }
  const C = "aww-pg-test";
  const RUN_ID = randomUUID();
  const TAG = "check-p1-revoke-local";
  const D = "qa_ap_p1rev";
  const LAB_LINE = /^select lab_admin\.register_program\('mall-builder'\);\s*$/m;
  const stub = read(join(SRC, "scripts", "check-prod-bundle-local.mjs")).match(/const stub = `([\s\S]*?)`;/)[1];
  const supa = "alter default privileges in schema public grant execute on functions to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;";
  const storageLike = read(join(SRC, "scripts", "check-0109-local.mjs")).match(/const storageLikeSupabase = "([^"]*)";/)[1];
  const sh = (cmd, a) => execFileSync(cmd, a, { encoding: "utf8" }).trim();
  const adm = (s) => sh("docker", ["exec", C, "psql", "-X", "-U", "postgres", "-d", "postgres", "-q", "-At", "-c", s]);
  const run = (db, s) => spawnSync("docker", ["exec", "-i", C, "psql", "-X", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-f", "-"], { input: s, encoding: "utf8", maxBuffer: 256 << 20 });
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
  const m = (f) => mig(f).replace(LAB_LINE, "-- lab").replace("create extension if not exists http with schema extensions;", "-- http 흉내");
  const upto = migs; // 전제 목록 include만(0083·0113·0114 제외)
  for (const [n, p] of [["stub", stub], ["기본권한", supa], ["저장소 흉내 보강", storageLike], ["~0118", sp + upto.map(m).join("\n")]]) {
    const r = run(D, p); if (r.status) stop(`[${n}] 실패 ${errs(r)}`);
  }
  const q = (s) => { const r = run(D, sp + s); if (r.status) stop(`[질의] 실패 ${errs(r)}`); return r.stdout.trim(); };
  const fnSnap = () => q(`select string_agg(p.oid::regprocedure::text || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(array_to_string(p.proacl, ','), ''), E'\\n' order by p.oid::regprocedure::text)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'mall_builder_private');`);
  const tblSnap = () => q(`select coalesce(array_to_string(c.relacl, ','), '') || '|' || c.relrowsecurity || '|' || c.relforcerowsecurity from pg_class c where c.oid = 'public.mall_builder_customer_grades'::regclass;`);
  const polSnap = (exceptTarget) => q(`select md5(string_agg(schemaname || '.' || tablename || '.' || policyname || ':' || permissive || ':' || cmd || ':' || roles::text || ':' || coalesce(qual, '') || ':' || coalesce(with_check, ''), '|' order by schemaname, tablename, policyname))
    from pg_policies ${exceptTarget ? "where not (schemaname = 'public' and tablename = 'mall_builder_customer_grades' and policyname = 'mall_builder_customer_grades_write')" : ""};`);
  const scen = (label, s, endText) => { const r = run(D, sp + s); const out = `${r.stdout}\n${r.stderr}`;
    return r.status === 0 && !/통과됨\(문제\)|예상 밖 결과|division by zero/.test(out) && out.includes(endText) ? "" : `${label}: ${errs(r) || out.slice(-400)}`; };
  const e1 = scen("시나리오1", sc1, "scenario-p1-1 모든 항목 통과");
  const b = { fn: fnSnap(), tbl: tblSnap(), polOther: polSnap(true), polAll: polSnap(false) };
  { const r = run(D, sp + revoke); if (r.status) stop(`[회수] 적용 실패 ${errs(r)}`); }
  const a = { fn: fnSnap(), tbl: tblSnap(), polOther: polSnap(true), polAll: polSnap(false) };
  check("R1-functions-same", b.fn.length > 0 && b.fn === a.fn, `함수 ${b.fn.split("\n").length}개`);
  check("R2-table-acl-rls-same", b.tbl === a.tbl);
  check("R3-other-policies-same", b.polOther === a.polOther && b.polAll !== a.polAll, "대상 정책만 사라짐");
  { const r = run(D, sp + revoke); check("R4-revoke-reapply", r.status === 0 && fnSnap() === a.fn && tblSnap() === a.tbl && polSnap(false) === a.polAll); }
  const e2 = scen("시나리오2", sc2, "scenario-p1-2 모든 항목 통과");
  check("R5-scenarios", !e1 && !e2, [e1, e2].filter(Boolean).join(" / ") || "1·2 끝까지 통과");
  { const r = run(D, sp + rollback); check("R6-rollback-restores", r.status === 0 && polSnap(false) === b.polAll && tblSnap() === b.tbl && fnSnap() === b.fn, r.status ? errs(r) : "정책 전체가 회수 전과 같음"); }
  { const r = run(D, sp + rollback); check("R7-rollback-reapply", r.status === 0 && polSnap(false) === b.polAll); }
  drop(D);
} else {
  console.log("DB 검사 건너뜀(NOT_RUN) — --db 를 붙이면 로컬 Docker 일회성 DB에서 실행(배정 있을 때만)");
}

const failed = results.filter(([, ok]) => !ok);
console.log(failed.length ? `실패 ${failed.length}/${results.length}` : `전부 통과 ${results.length}/${results.length}`);
process.exit(failed.length ? 1 : 0);
