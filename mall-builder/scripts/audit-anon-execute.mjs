// 비로그인(anon) 실행 가능 쇼핑몰 함수 정적 분석(2026-11-22, B2B-ANON-EXEC-AUDIT) — 저장소 마이그레이션 파일만 읽는다(DB 접속 0).
// 실행: node mall-builder/scripts/audit-anon-execute.mjs [--md]  → 분류 요약(기본) 또는 마크다운 표(--md)
// 규칙(근사 — 실제 권한은 DB 조회로 최종 확인해야 함):
//  - 함수 실행 권한은 Postgres 기본으로 PUBLIC에 있고 anon은 그것을 물려받는다. Supabase는 public 스키마 함수에 anon·authenticated 실행도 기본으로 준다.
//    → anon 실행 불가 = 그 서명에 대해 「public에서 거둠」과 「anon에서 거둠」이 모두 있고, 그 뒤 anon에게 다시 주지 않았을 때만.
//  - create or replace는 권한을 유지, drop function은 권한 기록을 지운다(다시 만들면 기본값).
//  - 분류: A1 = 비로그인이면 곧바로 예외(auth.uid() null → raise), A2 = 직원·대표·본인 소유 검사로 비로그인이면 실패(예외 또는 빈 값),
//    B1 = 실행 토큰 예약 실행·비회원 주문 토큰(비로그인 호출이 설계), B2 = 공개용이거나 검토 필요, C = 정의자 아님(RLS가 지킴), D = 이미 anon 실행 불가.
//    트리거 함수(returns trigger)는 제외.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "migrations");
const files = readdirSync(DIR).filter((f) => /^\d{4}.*\.sql$/.test(f)).sort();

const TYPE_WORDS = new Set(["uuid", "text", "integer", "int", "bigint", "boolean", "bool", "numeric", "jsonb", "json", "date", "timestamptz", "timestamp", "real", "smallint", "double", "character", "varchar", "inet", "bytea"]);
/** 인자 목록 → 타입만(이름·default 제거, 소문자) */
function argTypes(raw) {
  const parts = []; let depth = 0, cur = "";
  for (const ch of raw) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch; }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => {
    const s = p.replace(/\bdefault\b[\s\S]*$/i, "").replace(/=[\s\S]*$/, "").trim().toLowerCase().replace(/^(in|out|inout|variadic)\s+/, "");
    const w = s.split(/\s+/);
    // 첫 낱말이 타입이면 이름 없는 인자, 아니면 둘째부터가 타입
    const t = TYPE_WORDS.has(w[0].replace(/\[\]$/, "")) || w[0].includes(".") ? w.join(" ") : w.slice(1).join(" ");
    return t.replace(/\bint\b/g, "integer").replace(/\bbool\b/g, "boolean").replace(/\s+/g, " ").trim();
  }).join(",");
}
const norm = (name, args) => `${name.toLowerCase()}(${argTypes(args)})`;

/** 비로그인이면 곧바로 예외: auth.uid() is null → raise, 또는 변수에 담은 auth.uid()가 null → raise */
function loginCheck(body) {
  if (/\(?\s*(?:select\s+)?auth\.uid\(\)\s*\)?\s+is\s+null\s+then\s+raise/i.test(body)) return true;
  const v = body.match(/\b([a-z_][a-z0-9_]*)\s+uuid\s*:=\s*(?:\(\s*select\s+)?auth\.uid\(\)/i);
  return !!v && new RegExp(String.raw`\b${v[1]}\s+is\s+null\s+then\s+raise`, "i").test(body);
}
/** 직원·대표·본인 소유 검사로 비로그인이면 실패(예외·빈 값) — 직원 판정 함수 호출 또는 「= auth.uid()」 비교 */
function gateCheck(body) {
  return /mall_builder_(is_store_staff|staff_can|is_store_owner)\s*\(|mall_builder_private\.[a-z_]*actor\s*\(|=\s*\(?\s*(select\s+)?auth\.uid\(\)|auth\.uid\(\)\s*\)?\s*=|is\s+distinct\s+from\s+\(?\s*(select\s+)?auth\.uid\(\)/i.test(body);
}
const fns = new Map(); // 서명 → {file, secdef, login, trigger, body}
const acl = new Map(); // 서명 → {revPublic, revAnon, grantAnon}
const touch = (sig) => { if (!acl.has(sig)) acl.set(sig, { revPublic: false, revAnon: false, grantAnon: false }); return acl.get(sig); };

for (const f of files) {
  const sql = readFileSync(join(DIR, f), "utf8").replace(/\r\n/g, "\n");
  const code = sql.replace(/--[^\n]*/g, "");
  // 함수 정의
  const re = /create\s+(?:or\s+replace\s+)?function\s+public\.([a-z0-9_]+)\s*\(([\s\S]*?)\)\s*returns\s+([\s\S]*?)\bas\s+(\$[a-z_]*\$)([\s\S]*?)\4/gi;
  for (const m of code.matchAll(re)) {
    const sig = norm(m[1], m[2]);
    const header = m[3];
    fns.set(sig, {
      file: f, name: m[1],
      secdef: /security\s+definer/i.test(header) || /security\s+definer/i.test(code.slice(m.index + m[0].length, m.index + m[0].length + 200).split(";")[0]),
      trigger: /^\s*trigger\b/i.test(header),
      login: loginCheck(m[5]),
      gate: gateCheck(m[5]),
      token: /token_hash|\bp_token\b/i.test(m[2] + m[5]),
    });
  }
  // drop function → 권한 기록 초기화
  for (const m of code.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?public\.([a-z0-9_]+)\s*\(([^)]*)\)/gi)) acl.delete(norm(m[1], m[2]));
  // revoke / grant
  for (const m of code.matchAll(/(revoke|grant)\s+(?:all|execute)(?:\s+privileges)?\s+on\s+function\s+([\s\S]*?)\s+(from|to)\s+([a-z_,\s]+?);/gi)) {
    const roles = m[4].split(",").map((s) => s.trim().toLowerCase());
    for (const one of m[2].split(/,\s*(?=public\.)/)) {
      const mm = one.trim().match(/^public\.([a-z0-9_]+)\s*\(([^)]*)\)$/i);
      if (!mm) continue;
      const a = touch(norm(mm[1], mm[2]));
      if (m[1].toLowerCase() === "revoke") {
        if (roles.includes("public")) a.revPublic = true;
        if (roles.includes("anon")) { a.revAnon = true; a.grantAnon = false; }
      } else if (roles.includes("anon")) a.grantAnon = true;
    }
  }
}

// 앱 코드에서 부르는 곳(.rpc("이름")) — 손님·비회원 화면(shop)·예약 실행(api/cron)에서 부르면 표시
const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(d, e.name)] : []));
const calls = new Map(); // 이름 → Set(구역)
for (const file of walk(SRC_DIR)) {
  const t = readFileSync(file, "utf8");
  const rel = file.slice(SRC_DIR.length + 1).split("\\").join("/");
  const zone = /\(shop\)|\/guest|^lib\/shop|^app\/s\/\[store\]\/(l|reseller|doc)\//.test(rel) ? "shop" : /^app\/api\/cron/.test(rel) ? "cron" : /supplier/.test(rel) ? "supplier" : /admin/.test(rel) ? "admin" : "other";
  for (const m of t.matchAll(/\.rpc\(\s*["']([a-z0-9_]+)["']/g)) { if (!calls.has(m[1])) calls.set(m[1], new Set()); calls.get(m[1]).add(zone); }
}
const rows = [];
for (const [sig, f] of fns) {
  if (f.trigger) continue;
  const a = acl.get(sig) ?? { revPublic: false, revAnon: false, grantAnon: false };
  const anon = a.grantAnon || !(a.revPublic && a.revAnon);
  let cls;
  if (!anon) cls = "D-closed";
  else if (!f.secdef) cls = "C-invoker";
  else if (f.login) cls = "A1-login-raise";
  else if (f.gate) cls = "A2-gated";
  else if (f.token) cls = "B1-token-or-guest";
  else cls = "B2-public-or-review";
  rows.push({ sig, ...f, ...a, anon, cls, used: [...(calls.get(f.name) ?? [])].sort().join("·") || "호출 없음" });
}
rows.sort((x, y) => x.cls.localeCompare(y.cls) || x.sig.localeCompare(y.sig));
const count = (c) => rows.filter((r) => r.cls === c).length;

if (process.argv.includes("--md")) {
  console.log(`| 분류 | 함수(서명) | 마지막 정의 | 앱 호출 구역 | 거둠(public/anon) |\n|---|---|---|---|---|`);
  for (const r of rows.filter((x) => x.cls !== "D-closed")) console.log(`| ${r.cls} | \`${r.sig}\` | ${r.file.slice(0, 4)} | ${r.used} | ${r.revPublic ? "P" : "-"}/${r.revAnon ? "A" : "-"}${r.grantAnon ? " +anon" : ""} |`);
} else {
  console.log(`파일 ${files.length}개, public 함수(트리거 제외) ${rows.length}개`);
  for (const c of ["A1-login-raise", "A2-gated", "B1-token-or-guest", "B2-public-or-review", "C-invoker", "D-closed"]) console.log(`${c}: ${count(c)}`);
  console.log(`anon 실행 가능 합계: ${rows.filter((r) => r.anon).length}`);
  const a = rows.filter((r) => r.cls.startsWith("A"));
  console.log(`A 중 손님 화면(shop)에서 부름: ${a.filter((r) => r.used.includes("shop")).length}, 앱 호출 없음: ${a.filter((r) => r.used === "호출 없음").length}`);
}
