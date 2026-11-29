// B2B-IT12-P2-BENEFIT-RLS-DRAFT 정적 검사(파일 읽기만, DB·Docker·네트워크 없음)
// v2(2026-11-29): S8~S11 읽기 정책 기준 검사 추가, --src 추가(CX-QA-01 검증 공백 보완)
// node check-p2-static.mjs [--src <mall-builder 폴더>] [--cand <0118 후보 사본 폴더>]
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const si = process.argv.indexOf("--src");
const SRC = si > 0 ? process.argv[si + 1] : "//GT1_MEGA/d/AIMaster/mall-builder"; // 공유 저장소(읽기만)
const ci = process.argv.indexOf("--cand");
const CAND = ci > 0 ? process.argv[ci + 1] : "D:/PDS/_tmp/B2B-IT12-0118-PRODUCTION-APP-CANDIDATE";
const read = (p) => readFileSync(p, "utf8");
const migDir = join(SRC, "supabase", "migrations");
const migs = readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
const T = "mall_builder_(coupons|point_settings)\\b";
const results = [];
const check = (k, ok, note) => { results.push([k, !!ok]); console.log(`${ok ? "통과" : "실패"} ${k} ${note}`); };
const stripComments = (s) => s.replace(/--[^\n]*/g, "");
const outsideDo = (s) => stripComments(s).replace(/do \$(\w*)\$[\s\S]*?\$\1\$;/g, "");

const tighten = read(join(HERE, "sql", "tighten-benefit-write-policies.sql"));
const rollback = read(join(HERE, "sql", "rollback-benefit-write-policies.sql"));
const m0037 = read(join(migDir, "0037_coupon_point_tables.sql"));

// S1 바꾸는 문장은 alter policy 4개뿐(do 블록은 검사만)
{
  const stmts = outsideDo(tighten).split(";").map((x) => x.trim()).filter(Boolean);
  const ok = stmts.length === 4 && stmts.every((x) => /^alter policy mall_builder_(coupons|point_settings)_(insert|update) on public\.mall_builder_(coupons|point_settings)\s/.test(x)
    && /mall_builder_staff_can\(store_id, 'customers'\)/.test(x) && !/is_store_staff/.test(x));
  check("S1", ok, `회수 문장 ${stmts.length}개, 모두 alter policy·staff_can customers`);
}
// S2 복귀 조건이 0037과 같음
{
  const pol = (src, name) => (stripComments(src).match(new RegExp(`(create|alter) policy ${name} on [^;]*;`)) || [""])[0];
  const cond = (s) => [...s.matchAll(/(using|with check) \((public\.mall_builder_[a-z_]+\(store_id\))\)/g)].map((m) => m[1] + ":" + m[2]).join(",");
  const names = ["mall_builder_coupons_insert", "mall_builder_coupons_update", "mall_builder_point_settings_insert", "mall_builder_point_settings_update"];
  const diffs = names.filter((n) => cond(pol(m0037, n)) !== cond(pol(rollback, n)) || !cond(pol(m0037, n)));
  check("S2", diffs.length === 0 && outsideDo(rollback).split(";").filter((x) => x.trim()).length === 4, `복귀 조건 0037과 다름 ${diffs.length}개`);
}
// S3 최상위 트랜잭션 문장 없음
{
  const bad = [tighten, rollback].filter((s) => /^\s*(begin|commit|rollback|start transaction)\s*;/im.test(outsideDo(s)));
  check("S3", bad.length === 0, "최상위 begin/commit 없음");
}
// S4 두 표의 정책을 만들거나 바꾸는 마이그레이션은 0037뿐, RLS force 없음
{
  const hits = migs.filter((f) => new RegExp(`(create|alter|drop) policy[^;]*on (public\\.)?${T}|alter table (public\\.)?${T}[^;]*row level security`).test(stripComments(read(join(migDir, f)))));
  const force = migs.filter((f) => new RegExp(`alter table (public\\.)?${T}[^;]*force row level security`).test(read(join(migDir, f))));
  check("S4", hits.length === 1 && hits[0].startsWith("0037_") && force.length === 0, `정책 변경 파일 ${hits.join(",") || "없음"}, force ${force.length}`);
}
// S5 마이그레이션 안에서 두 표에 쓰는 문장 0개(트리거·함수 포함)
{
  const w = migs.flatMap((f) => [...stripComments(read(join(migDir, f))).matchAll(new RegExp(`(insert into|update|delete from|merge into) (public\\.)?${T}`, "g"))].map(() => f));
  check("S5", w.length === 0, `마이그레이션 쓰기 ${w.length}곳 ${[...new Set(w)].join(",")}`);
}
// S6 앱 직접 쓰기는 benefit-actions.ts 3곳뿐이고, 각각 앞에서 staff_can customers 검사(현재 저장소·v1.18 후보)
function appWrites(root) {
  const out = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules") walk(p); } else if (/\.(ts|tsx|js|mjs)$/.test(e.name)) {
      const s = read(p); for (const m of s.matchAll(new RegExp(`from\\(["'\`]${T}["'\`]\\)\\s*\\.(insert|update|upsert|delete)`, "g")))
        out.push({ file: p.slice(root.length + 1).replace(/\\/g, "/"), idx: m.index, src: s }); } } };
  walk(root); return out;
}
for (const [label, root] of [["현재 저장소", join(SRC, "src")], ["v1.18 후보", join(CAND, "candidate", "src")]]) {
  if (!existsSync(root)) { check(`S6(${label})`, false, "미검증: 사본 없음"); continue; }
  const ws = appWrites(root);
  const guarded = ws.filter((w) => {
    const body = w.src.slice(0, w.idx); const fnStart = body.lastIndexOf("export async function");
    return w.file === "lib/benefit-actions.ts" && /(checkCustomers|requireCustomers)\(/.test(body.slice(fnStart));
  });
  const helper = ws[0] ? /rpc\("mall_builder_staff_can", \{ p_store_id: storeId, p_perm: "customers" \}\)/.test(ws[0].src) : false;
  check(`S6(${label})`, ws.length === 3 && guarded.length === 3 && helper, `직접 쓰기 ${ws.length}곳, customers 검사 뒤 ${guarded.length}곳`);
}
// S7 staff_can 마지막 정의: 정의자, 대표는 늘 참, 직원은 perms 키
{
  const defs = migs.flatMap((f) => [...read(join(migDir, f)).matchAll(/create or replace function public\.mall_builder_staff_can\([\s\S]*?\$\$;/g)].map((m) => [f, m[0]]));
  const last = defs.at(-1)?.[1] ?? "";
  check("S7", /security definer/.test(last) && /s\.role = 'owner' or/.test(last) && /perms ->> p_perm/.test(last) && /removed_at is null/.test(last), `마지막 정의 ${defs.at(-1)?.[0] ?? "없음"}`);
}

// ── v2: 읽기 정책 기준(0037) 검사 ─────────────────────────────────────────
const precheck = read(join(HERE, "sql", "precheck-readonly.sql"));
const BLOCK_RE = /-- \[P2-READ-BASELINE v2 BEGIN\][\s\S]*?-- \[P2-READ-BASELINE v2 END\]/g;
const NORM_SQL = "lower(regexp_replace(replace(coalesce(p.qual, '<null>'), 'public.', ''), '\\s', '', 'g'))";
const NORM_SQL_R = "lower(regexp_replace(replace(coalesce(r.qual, '<null>'), 'public.', ''), '\\s', '', 'g'))";
const sqlStr = (lit) => lit.replace(/''/g, "'");
const blockCanon = (b) => ({
  coupons: sqlStr((b.match(/c_coupons_read constant text := '((?:[^']|'')*)';/) || [, ""])[1]),
  point: sqlStr((b.match(/c_point_read constant text := '((?:[^']|'')*)';/) || [, ""])[1]),
});
// S8 블록이 회수 사전·사후, 복귀 사전·사후 네 곳에 글자 하나까지 같게 있고, 사전은 첫 alter 앞·사후는 마지막 alter 뒤
let canon = { coupons: "", point: "" };
{
  const place = (src) => {
    const bl = [...src.matchAll(BLOCK_RE)];
    const alters = [...src.matchAll(/^alter policy /gm)].map((m) => m.index);
    return { bl, ok: bl.length === 2 && alters.length === 4 && bl[0].index < alters[0] && bl[1].index > alters[3] };
  };
  const t = place(tighten), r = place(rollback);
  const all = [...t.bl, ...r.bl].map((m) => m[0]);
  const same = all.length === 4 && all.every((b) => b === all[0]);
  const raises = all.length === 4 && all.every((b) => /raise exception 'P2 읽기 정책 기준\(0037\) 불일치/.test(b) && b.includes(NORM_SQL_R));
  const wrapped = ["회수 사전", "회수 사후"].every((w) => tighten.includes(`v_where constant text := '${w}';`))
    && ["복귀 사전", "복귀 사후"].every((w) => rollback.includes(`v_where constant text := '${w}';`));
  if (same) canon = blockCanon(all[0]);
  check("S8", t.ok && r.ok && same && raises && wrapped && !!canon.coupons && !!canon.point, `기준 블록 ${all.length}/4곳, 같음 ${same}, 위치 회수 ${t.ok}·복귀 ${r.ok}`);
}
// S9 블록의 기준 문자열이 0037 원문과 같은 조건인가(괄호·형 변환·공백·public. 무시하고 비교) + 0037 읽기 정책이 for select·역할 지정 없음·허용형
{
  const stmt = (name) => (stripComments(m0037).match(new RegExp(`create policy ${name} on [^;]*;`)) || [""])[0];
  const usingExpr = (st) => (st.match(/for select using \(([\s\S]*)\);$/) || [, null])[1];
  const loose = (x) => x.toLowerCase().replace(/public\./g, "").replace(/::text/g, "").replace(/[\s()]/g, "");
  const ok = [["mall_builder_coupons_read", canon.coupons], ["mall_builder_point_settings_read", canon.point]].map(([n, c]) => {
    const st = stmt(n); const u = usingExpr(st);
    return { n, ok: !!u && !!c && loose(u) === loose(c) && !/\bas restrictive\b|\bto\s+\w/i.test(st.replace(/using \([\s\S]*$/, "")) };
  });
  const policiesIn0037 = [...stripComments(m0037).matchAll(/create policy (\w+) on (public\.)?mall_builder_(coupons|point_settings) for select/g)].map((m) => m[1]);
  check("S9", ok.every((x) => x.ok) && policiesIn0037.length === 2, `0037 읽기 정책 ${policiesIn0037.join(",")}, 기준 일치 ${ok.map((x) => `${x.n}=${x.ok}`).join(" ")}`);
}
// S10 precheck q7이 같은 기준 문자열과 같은 정규화 식을 쓴다
{
  const q7 = precheck.slice(precheck.indexOf("-- q7"));
  const lits = [...q7.matchAll(/\('mall_builder_(coupons|point_settings)', '[a-z_]+', '((?:[^']|'')*)'\)/g)].map((m) => [m[1], sqlStr(m[2])]);
  const okC = !!canon.coupons && lits.find(([t]) => t === "coupons")?.[1] === canon.coupons;
  const okP = !!canon.point && lits.find(([t]) => t === "point_settings")?.[1] === canon.point;
  const nNorm = q7.split(NORM_SQL).length - 1;
  check("S10", lits.length === 2 && okC && okP && nNorm === 2, `q7 기준 문자열 쿠폰 ${okC}·적립 ${okP}, 정규화 식 ${nNorm}곳`);
}
// S11 판정 논리 모의 자료(DB 없음): 블록과 같은 논리를 JS로 옮겨 정상 1건 통과, 어긋난 자료 8건 모두 멈춤인지 본다
{
  const norm = (q) => (q ?? "<null>").replace(/public\./g, "").replace(/\s/g, "").toLowerCase();
  const evalBlock = (rows) => {
    let msg = "";
    for (const [t, n, c] of [["mall_builder_coupons", "mall_builder_coupons_read", canon.coupons], ["mall_builder_point_settings", "mall_builder_point_settings_read", canon.point]]) {
      const p = rows.find((x) => x.tablename === t && x.policyname === n);
      if (!p) { msg += ` [${n}] 없음;`; continue; }
      if (p.cmd !== "SELECT") msg += ` [${n}] 명령;`;
      if (p.permissive !== "PERMISSIVE") msg += ` [${n}] 종류;`;
      if (p.roles !== "{public}") msg += ` [${n}] 역할;`;
      if (p.with_check != null) msg += ` [${n}] with_check;`;
      const v = norm(p.qual);
      if (v !== c) msg += v.replace(/[()]/g, "") === c.replace(/[()]/g, "") ? ` [${n}] 조건의 괄호만 다름;` : ` [${n}] 조건 다름;`;
    }
    const sel = rows.filter((x) => x.cmd === "SELECT").length; if (sel !== 2) msg += ` SELECT 정책 ${sel}개;`;
    const rst = rows.filter((x) => x.permissive !== "PERMISSIVE").length; if (rst !== 0) msg += ` 제한형 ${rst}개;`;
    return msg;
  };
  const DEPARSE = "(public.mall_builder_is_store_staff(store_id) OR (is_active AND (issue_mode = 'download'::text) AND ((ends_at IS NULL) OR (ends_at > now())) AND (EXISTS ( SELECT 1\n   FROM public.mall_builder_stores s\n  WHERE ((s.id = mall_builder_coupons.store_id) AND (s.status = 'active'::text))))))";
  const base = () => [
    { tablename: "mall_builder_coupons", policyname: "mall_builder_coupons_read", cmd: "SELECT", permissive: "PERMISSIVE", roles: "{public}", qual: DEPARSE, with_check: null },
    { tablename: "mall_builder_coupons", policyname: "mall_builder_coupons_insert", cmd: "INSERT", permissive: "PERMISSIVE", roles: "{public}", qual: null, with_check: "mall_builder_staff_can(store_id, 'customers'::text)" },
    { tablename: "mall_builder_coupons", policyname: "mall_builder_coupons_update", cmd: "UPDATE", permissive: "PERMISSIVE", roles: "{public}", qual: "x", with_check: "x" },
    { tablename: "mall_builder_point_settings", policyname: "mall_builder_point_settings_read", cmd: "SELECT", permissive: "PERMISSIVE", roles: "{public}", qual: "true", with_check: null },
    { tablename: "mall_builder_point_settings", policyname: "mall_builder_point_settings_insert", cmd: "INSERT", permissive: "PERMISSIVE", roles: "{public}", qual: null, with_check: "x" },
    { tablename: "mall_builder_point_settings", policyname: "mall_builder_point_settings_update", cmd: "UPDATE", permissive: "PERMISSIVE", roles: "{public}", qual: "x", with_check: "x" },
  ];
  const mut = (f) => { const r = base(); f(r); return r; };
  const fixtures = [
    ["F0 0037 기준 그대로(정상)", base(), ""],
    ["F1 쿠폰 읽기 조건 변경(status='suspended')", mut((r) => { r[0].qual = DEPARSE.replace("'active'", "'suspended'"); }), "조건 다름"],
    ["F2 쿠폰 읽기에서 공개 쿠폰 조건 삭제", mut((r) => { r[0].qual = "mall_builder_is_store_staff(store_id)"; }), "조건 다름"],
    ["F3 괄호만 다름", mut((r) => { r[0].qual = DEPARSE.replace("((ends_at IS NULL) OR", "(ends_at IS NULL OR"); }), "괄호만 다름"],
    ["F4 적립 설정 읽기 역할이 authenticated", mut((r) => { r[3].roles = "{authenticated}"; }), "역할"],
    ["F5 적립 설정 읽기 정책 없음", mut((r) => { r.splice(3, 1); }), "없음"],
    ["F6 다른 SELECT 정책 추가", mut((r) => { r.push({ tablename: "mall_builder_coupons", policyname: "extra_read", cmd: "SELECT", permissive: "PERMISSIVE", roles: "{public}", qual: "true", with_check: null }); }), "SELECT 정책 3개"],
    ["F7 제한형 쓰기 정책 추가", mut((r) => { r.push({ tablename: "mall_builder_point_settings", policyname: "rst", cmd: "UPDATE", permissive: "RESTRICTIVE", roles: "{public}", qual: "false", with_check: null }); }), "제한형 1개"],
    ["F8 쿠폰 읽기가 제한형·with_check 있음", mut((r) => { r[0].permissive = "RESTRICTIVE"; r[0].with_check = "true"; }), "종류"],
  ];
  const lines = fixtures.map(([name, rows, want]) => { const m = evalBlock(rows); const ok = want === "" ? m === "" : m.includes(want); return [name, ok, m || "(통과)"]; });
  for (const [n, ok, m] of lines) console.log(`   ${ok ? "맞음" : "틀림"} ${n} → ${m.trim()}`);
  check("S11", !!canon.coupons && lines.every(([, ok]) => ok), `모의 자료 ${lines.filter(([, ok]) => ok).length}/${lines.length} 기대대로(정상 1 통과, 어긋남 ${lines.length - 1} 멈춤). SQL 자체 실행은 아님`);
}

const fail = results.filter(([, ok]) => !ok).length;
console.log(`정적 ${results.length - fail}/${results.length} 통과`);
process.exit(fail ? 1 : 0);
