// B2B-IT12-P1 전용 환경 실행기(사본) — v3 check-p1-revoke-local.mjs의 정적 S1~S11은 그대로, --db만 전용 일회성 컨테이너(E1~E13)
// 근거: Master msg_46b85e5beda3, v2 보완 msg_347fd0a31cb5(2026-11-30: E3 모든 호출을 확인한 로컬 주소로 고정, E13 원자적 단일 실행 잠금, 정리 예외도 종료·기록). 작성 시점 실제 Docker·SQL 실행 0(NOT_RUN). 원본 v3는 바꾸지 않음
// 실행: node check-p1-revoke-dedicated.mjs --cand <S5 폴더> [--p1 <v3 묶음 폴더>] [--db] [--log-dir <폴더>]
// 아래는 v3 머리글 그대로:
// B2B-IT12-P1-RLS-DRAFT 검사 — 등급 표 직접 쓰기 정책 회수 초안(운영·Lab·공유 DB 접속 0, 외부망 0, 공유 저장소는 읽기만)
// 실행: node D:/PDS/_tmp/B2B-IT12-P1-RLS-DRAFT/check-p1-revoke-local.mjs        정적 검사만(DB 없음)
//       node D:/PDS/_tmp/B2B-IT12-P1-RLS-DRAFT/check-p1-revoke-local.mjs --db   + 로컬 Docker 일회성 DB(qa_ap_p1rev)에서 시나리오
// --db 안전(사본): 공용 컨테이너는 쓰지 않음. 로컬 엔진(npipe/unix)에서 고정 digest 이미지로 전용 일회성 컨테이너를 만들어 쓰고 지움(E1~E13, README)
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
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, openSync, closeSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";

const SRC = "//GT1_MEGA/d/AIMaster/mall-builder";                       // 공유 저장소(읽기만)
const pi = process.argv.indexOf("--p1");
const HERE = pi > 0 ? process.argv[pi + 1] : "//GT1_MEGA/d/AIMaster/.ai/results/B2B-IT12-P1-RLS-DRAFT-CC-B2B-BACK-IT12-01"; // v3 묶음(기준·SQL·시나리오를 읽기만)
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
  // E2: 정적 실패·미검증이면 docker 호출 0으로 끝냄(v3와 같음)
  const pre = results.filter(([, ok]) => !ok).map(([k]) => k);
  if (pre.length || !s9ok) { console.error(`[멈춤] 정적 검사 실패·미검증(${pre.join(", ") || "S9"}) — Docker·DB를 건드리지 않고 끝냅니다(docker 호출 0)`); process.exit(2); }
  // 고정값(Master msg_46b85e5beda3): GT1·로컬에 이미 있는 이미지만, digest 고정, pull 0
  const IMAGE_TAG = "postgres:17-alpine";
  const IMAGE_DIGEST = "sha256:b0f9560a2de083e2cc7382e75f808c7381a32852a7ec49117deedb300e552b24";
  const IMAGE_REF = `postgres@${IMAGE_DIGEST}`;
  const TASK = "B2B-IT12-P1";
  const RUN_ID = randomUUID();
  const NAME = "qa-ap-p1rev";   // E5'(v2): 고정 이름 — 두 실행이 동시에 run 해도 엔진이 이름 충돌로 하나만 받음(원자적)
  const TAG = "check-p1-revoke-dedicated";
  const D = "qa_ap_p1rev";
  const argOf = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const LOGDIR = argOf("--log-dir", process.cwd());
  const LOCK = argOf("--lock-file", join(tmpdir(), `aimaster-${TASK}-dedicated.lock`)); // E13(v2): 단일 실행 잠금(같은 PC)
  const rec = { task: TASK, runId: RUN_ID, name: NAME, lock: LOCK, image: { tag: IMAGE_TAG, digest: IMAGE_DIGEST }, startedAt: new Date().toISOString(), steps: [] };
  // E3(v2): 원격으로 돌릴 수 있는 환경 변수가 하나라도 있으면 docker 호출 0으로 멈춤. 자식에게는 DOCKER_* 를 지운 환경만 넘김
  const RISKY = ["DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_TLS_VERIFY", "DOCKER_CERT_PATH", "DOCKER_CONFIG", "DOCKER_API_VERSION"].filter((k) => process.env[k]);
  if (RISKY.length) { console.error(`[멈춤] Docker 연결을 바꾸는 환경 변수가 있습니다(${RISKY.join(", ")}) — docker를 부르지 않고 끝냅니다`); process.exit(2); }
  const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^DOCKER_/i.test(k)));
  let PIN = [];                                          // 로컬 엔진 확인 뒤 ["--host", <확인한 주소>]로 고정
  const dk = (a) => execFileSync("docker", [...PIN, ...a], { encoding: "utf8", env: CLEAN_ENV }).trim();
  const dspawn = (a, o = {}) => spawnSync("docker", [...PIN, ...a], { ...o, env: CLEAN_ENV });
  // E13(v2) 잠금: 'wx'(없을 때만 만들기)는 운영체제가 원자적으로 보장. 이미 있으면 남의 실행으로 보고 건드리지 않음
  let lockHeld = false;
  try { const fd = openSync(LOCK, "wx"); writeFileSync(fd, JSON.stringify({ task: TASK, runId: RUN_ID, pid: process.pid, startedAt: rec.startedAt }) + "\n"); closeSync(fd); lockHeld = true; }
  catch (e) { console.error(e.code === "EEXIST" ? `[멈춤] 단일 실행 잠금이 이미 있습니다(${LOCK}) — 다른 실행 중이거나 지난 실행이 정리되지 않았습니다. docker를 부르지 않고, 잠금도 지우지 않습니다`
    : `[멈춤] 잠금 파일을 만들지 못했습니다(${e.message})`); process.exit(2); }
  const releaseLock = () => { if (!lockHeld) return; try { if (JSON.parse(readFileSync(LOCK, "utf8")).runId === RUN_ID) { unlinkSync(LOCK); lockHeld = false; } } catch (e) { console.error(`[주의] 잠금을 풀지 못했습니다(${e.message})`); } };
  let CID = "";                                          // 이 실행이 만든 컨테이너 ID(이것만 지움)
  // E4: 다른 모든 컨테이너의 상태 줄(이 실행 컨테이너 제외). 공용 컨테이너 이름은 코드에 쓰지 않고 전부를 전후 비교
  const others = () => {
    const ids = dk(["ps", "-a", "-q", "--no-trunc"]).split(/\s+/).filter(Boolean).filter((x) => x !== CID).sort();
    if (!ids.length) return "";
    return dk(["inspect", "-f", "{{.Id}}|{{.Name}}|{{.State.Status}}|{{.State.StartedAt}}|{{.RestartCount}}|{{.Image}}", ...ids]).split("\n").sort().join("\n");
  };
  const writeRec = () => { try { writeFileSync(join(LOGDIR, `p1-dedicated-${RUN_ID.slice(0, 8)}.json`), JSON.stringify(rec, null, 2) + "\n"); } catch (e) { console.error(`[주의] 기록 파일을 쓰지 못했습니다: ${e.message}`); } };
  // E10: ID와 두 label이 모두 맞을 때만 지움
  const removeOwn = () => {
    if (!CID) return true;
    let row = "";
    try { row = dk(["inspect", "-f", '{{.Id}}|{{index .Config.Labels "aimaster.task"}}|{{index .Config.Labels "aimaster.run"}}', CID]); } catch { row = ""; }
    if (row !== `${CID}|${TASK}|${RUN_ID}`) { console.error(`[주의] 컨테이너 ${CID.slice(0, 12)}의 ID·label이 달라 지우지 않았습니다(${row || "없음"})`); rec.steps.push({ step: "cleanup", ok: false, row }); return false; }
    dk(["rm", "-f", CID]); rec.steps.push({ step: "cleanup", ok: true }); CID = ""; return true;
  };
  let before = null, finishing = false;
  // v2: 정리·비교·기록·잠금 해제의 예외가 무엇이든 종료와 기록으로 끝남. 정리 실패(3)면 잠금을 남겨 다음 실행을 막음
  const finish = (code, msg) => {
    if (finishing) { console.error("[주의] 정리 중 다시 종료 요청 — 3으로 끝냅니다"); process.exit(3); }
    finishing = true;
    if (msg) console.error(msg);
    let cleaned = false;
    try { cleaned = removeOwn(); } catch (e) { console.error(`[주의] 정리 호출 실패(${String(e?.message ?? e).split("\n")[0]}) — 컨테이너가 남았을 수 있습니다`); rec.steps.push({ step: "cleanup", ok: false, error: String(e?.message ?? e).split("\n")[0] }); }
    if (before !== null) {
      try { const after = others(); rec.othersSame = after === before; } catch (e) { rec.othersSame = false; rec.othersError = String(e?.message ?? e).split("\n")[0]; }
      if (!rec.othersSame) { console.error("[실패] E4 다른 컨테이너 상태가 실행 전과 다르거나 확인하지 못했습니다"); code = code || 1; }
    }
    rec.endedAt = new Date().toISOString(); rec.exit = cleaned ? code : 3; // 3 = 자기 컨테이너를 지우지 못함(사람 확인 필요)
    if (cleaned) releaseLock(); else { rec.lockKept = true; console.error(`[주의] 잠금을 남깁니다(${LOCK}) — 사람이 컨테이너를 확인한 뒤 지우십시오`); }
    rec.lockHeldAtExit = lockHeld;
    writeRec(); process.exit(rec.exit);
  };
  const stop = (msg) => finish(2, msg);
  try {   // 어떤 예외든 finish(정리·E4 비교·기록)를 거친다
  // E3 로컬 엔진
  const ctx = dk(["context", "show"]);
  const host = dk(["context", "inspect", "--format", "{{.Endpoints.docker.Host}}", ctx]);
  if (!/^(npipe|unix):\/\/\S+$/.test(host)) stop(`[멈춤] Docker 연결 대상이 로컬 엔진이 아닙니다(${ctx}: ${host})`);
  PIN = ["--host", host]; rec.dockerHost = host;   // v2: 이 뒤의 모든 docker 호출은 확인한 로컬 주소로 고정(context 전환·환경 변수 영향 0)
  { const os = dk(["version", "--format", "{{.Server.Os}}"]); if (!/^(linux|windows)$/.test(os)) stop(`[멈춤] 고정한 엔진의 응답이 예상과 다릅니다(${os})`); }
  // E7 이미지: 로컬에 있고 digest가 같아야 함(pull 0)
  let digests = "";
  try { digests = dk(["image", "inspect", "--format", "{{json .RepoDigests}}", IMAGE_TAG]); } catch { stop(`[멈춤] 이미지 ${IMAGE_TAG}가 로컬에 없습니다 — 받지 않고 멈춥니다(pull 0)`); }
  if (!digests.includes(`postgres@${IMAGE_DIGEST}`)) stop(`[멈춤] ${IMAGE_TAG}의 digest가 고정값과 다릅니다(${digests})`);
  // E13 동시 실행 0, E5 같은 이름 0
  if (dk(["ps", "-a", "-q", "--filter", `label=aimaster.task=${TASK}`])) stop(`[멈춤] label aimaster.task=${TASK} 컨테이너가 이미 있습니다(동시 실행 금지)`);
  if (dk(["ps", "-a", "-q", "--filter", `name=^/${NAME}$`])) stop(`[멈춤] 이름 ${NAME} 컨테이너가 이미 있습니다`);
  before = others(); rec.othersBefore = before.split("\n").filter(Boolean).length;
  // E5·E6·E8 전용 컨테이너: 네트워크 없음·포트 없음·tmpfs·--rm·pull never
  CID = dk(["run", "-d", "--rm", "--pull", "never", "--name", NAME, "--label", `aimaster.task=${TASK}`, "--label", `aimaster.run=${RUN_ID}`,
    "--network", "none", "--tmpfs", "/var/lib/postgresql/data", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", IMAGE_REF]);
  if (!/^[0-9a-f]{64}$/.test(CID)) { const bad = CID; CID = ""; stop(`[멈춤] 컨테이너 ID 형식이 예상과 다릅니다(${bad})`); }
  rec.containerId = CID; rec.steps.push({ step: "run", ok: true });
  { const row = dk(["inspect", "-f", '{{.Image}}|{{.HostConfig.NetworkMode}}|{{len .HostConfig.PortBindings}}|{{index .Config.Labels "aimaster.run"}}', CID]);
    rec.imageId = row.split("|")[0];
    if (!/\|none\|0\|/.test(row + "|") || !row.endsWith(`|${RUN_ID}`)) stop(`[멈춤] 만든 컨테이너 설정이 예상과 다릅니다(${row})`); }
  // E9 준비 대기(최대 60초): 초기화가 끝난 뒤 select 1
  { const t0 = Date.now(); let ready = false;
    while (Date.now() - t0 < 60000) {
      const logs = dspawn(["logs", CID], { encoding: "utf8" }); const all = `${logs.stdout}${logs.stderr}`;
      if (/PostgreSQL init process complete/.test(all)) { const r = dspawn(["exec", CID, "psql", "-X", "-U", "postgres", "-At", "-c", "select 1"], { encoding: "utf8" }); if (r.status === 0 && r.stdout.trim() === "1") { ready = true; break; } }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    }
    if (!ready) stop("[멈춤] 60초 안에 시험 서버가 준비되지 않았습니다"); rec.steps.push({ step: "ready", ok: true }); }
  // 여기부터 v3와 같은 시험(컨테이너만 전용 CID). E11: 시험 DB OID·소유자·표식 확인도 그대로
  const LAB_LINE = /^select lab_admin\.register_program\('mall-builder'\);\s*$/m;
  const stub = read(join(SRC, "scripts", "check-prod-bundle-local.mjs")).match(/const stub = `([\s\S]*?)`;/)[1];
  const supa = "alter default privileges in schema public grant execute on functions to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;";
  const storageLike = read(join(SRC, "scripts", "check-0109-local.mjs")).match(/const storageLikeSupabase = "([^"]*)";/)[1];
  const adm = (s) => dk(["exec", CID, "psql", "-X", "-U", "postgres", "-d", "postgres", "-q", "-At", "-c", s]);
  const run = (db, s) => dspawn(["exec", "-i", CID, "psql", "-X", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-f", "-"], { input: s, encoding: "utf8", maxBuffer: 256 << 20 });
  const errs = (r) => (r.stderr || "").split("\n").filter((l) => /ERROR/.test(l)).join("\n");
  const sp = `set search_path to "$user", public, extensions;\n`;
  let oid = "";
  if (adm(`select count(*) from pg_database where datname = '${D}'`) !== "0") stop(`[멈춤] 새 컨테이너인데 ${D}가 이미 있습니다`);
  adm(`create database ${D}`); adm(`comment on database ${D} is '${TAG} ${RUN_ID}'`); oid = adm(`select oid from pg_database where datname = '${D}'`);
  const fail = (m) => stop(m);
  const m = (f) => mig(f).replace(LAB_LINE, "-- lab").replace("create extension if not exists http with schema extensions;", "-- http 흉내");
  for (const [n, p] of [["stub", stub], ["기본권한", supa], ["저장소 흉내 보강", storageLike], ["~0118", sp + migs.map(m).join("\n")]]) {
    const r = run(D, p); if (r.status) fail(`[${n}] 실패 ${errs(r)}`);
  }
  const q = (s) => { const r = run(D, sp + s); if (r.status) fail(`[질의] 실패 ${errs(r)}`); return r.stdout.trim(); };
  const fnSnap = () => q(`select string_agg(p.oid::regprocedure::text || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce(array_to_string(p.proacl, ','), ''), E'\\n' order by p.oid::regprocedure::text)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'mall_builder_private');`);
  const tblSnap = () => q(`select coalesce(array_to_string(c.relacl, ','), '') || '|' || c.relrowsecurity || '|' || c.relforcerowsecurity from pg_class c where c.oid = 'public.mall_builder_customer_grades'::regclass;`);
  const polSnap = (exceptTarget) => q(`select md5(string_agg(schemaname || '.' || tablename || '.' || policyname || ':' || permissive || ':' || cmd || ':' || roles::text || ':' || coalesce(qual, '') || ':' || coalesce(with_check, ''), '|' order by schemaname, tablename, policyname))
    from pg_policies ${exceptTarget ? "where not (schemaname = 'public' and tablename = 'mall_builder_customer_grades' and policyname = 'mall_builder_customer_grades_write')" : ""};`);
  const scen = (label, s, endText) => { const r = run(D, sp + s); const out = `${r.stdout}\n${r.stderr}`;
    return r.status === 0 && !/통과됨\(문제\)|예상 밖 결과|division by zero/.test(out) && out.includes(endText) ? "" : `${label}: ${errs(r) || out.slice(-400)}`; };
  const e1 = scen("시나리오1", sc1, "scenario-p1-1 모든 항목 통과");
  const b = { fn: fnSnap(), tbl: tblSnap(), polOther: polSnap(true), polAll: polSnap(false) };
  { const r = run(D, sp + revoke); if (r.status) fail(`[회수] 적용 실패 ${errs(r)}`); }
  const a = { fn: fnSnap(), tbl: tblSnap(), polOther: polSnap(true), polAll: polSnap(false) };
  check("R1-functions-same", b.fn.length > 0 && b.fn === a.fn, `함수 ${b.fn.split("\n").length}개`);
  check("R2-table-acl-rls-same", b.tbl === a.tbl);
  check("R3-other-policies-same", b.polOther === a.polOther && b.polAll !== a.polAll, "대상 정책만 사라짐");
  { const r = run(D, sp + revoke); check("R4-revoke-reapply", r.status === 0 && fnSnap() === a.fn && tblSnap() === a.tbl && polSnap(false) === a.polAll); }
  const e2 = scen("시나리오2", sc2, "scenario-p1-2 모든 항목 통과");
  check("R5-scenarios", !e1 && !e2, [e1, e2].filter(Boolean).join(" / ") || "1·2 끝까지 통과");
  { const r = run(D, sp + rollback); check("R6-rollback-restores", r.status === 0 && polSnap(false) === b.polAll && tblSnap() === b.tbl && fnSnap() === b.fn, r.status ? errs(r) : "정책 전체가 회수 전과 같음"); }
  { const r = run(D, sp + rollback); check("R7-rollback-reapply", r.status === 0 && polSnap(false) === b.polAll); }
  { const row = adm(`select d.oid || '|' || pg_get_userbyid(d.datdba) || '|' || coalesce(shobj_description(d.oid, 'pg_database'), '') from pg_database d where d.datname = '${D}'`);
    if (row === `${oid}|postgres|${TAG} ${RUN_ID}`) adm(`drop database ${D}`); else console.error(`[주의] ${D}의 OID·소유자·표식이 달라 지우지 않았습니다(${row || "없음"})`); }
  rec.results = results.map(([k, ok]) => ({ k, ok }));
  const failedDb = results.filter(([, ok]) => !ok);
  console.log(failedDb.length ? `실패 ${failedDb.length}/${results.length}` : `전부 통과 ${results.length}/${results.length}`);
  finish(failedDb.length ? 1 : 0);
  } catch (e) { finish(2, `[멈춤] 예외: ${String(e?.message ?? e).split("\n")[0]}`); }
} else {
  console.log("DB 검사 건너뜀(NOT_RUN) — --db 를 붙이면 전용 일회성 컨테이너에서 실행(배정 있을 때만)");
}

const failed = results.filter(([, ok]) => !ok);
console.log(failed.length ? `실패 ${failed.length}/${results.length}` : `전부 통과 ${results.length}/${results.length}`);
process.exit(failed.length ? 1 : 0);
