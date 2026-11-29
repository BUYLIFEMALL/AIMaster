// B2B-IT12-P2-BENEFIT-RLS-DRAFT 정적 검사(파일 읽기만, DB·Docker·네트워크 없음)
// node check-p2-static.mjs [--cand <0118 후보 사본 폴더>]
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = "//GT1_MEGA/d/AIMaster/mall-builder"; // 공유 저장소(읽기만)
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

const fail = results.filter(([, ok]) => !ok).length;
console.log(`정적 ${results.length - fail}/${results.length} 통과`);
process.exit(fail ? 1 : 0);
