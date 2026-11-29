// B2B-IT12 0083 정적 검토(task_911ee5d35cbb) — 파일 읽기만. SQL·DB·Docker·운영 접속 0
// 실행: node check-0083-static.mjs [--repo //GT1_MEGA/d/AIMaster]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const i = process.argv.indexOf("--repo");
const REPO = i > 0 ? process.argv[i + 1] : "//GT1_MEGA/d/AIMaster";
const norm = (s) => s.replace(/^﻿/, "").replace(/\r\n/g, "\n");
const rd = (p) => norm(readFileSync(join(REPO, p), "utf8"));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const md5 = (s) => createHash("md5").update(s).digest("hex");
const MIG = "mall-builder/supabase/migrations/";
const RB = ".ai/results/B2B-IT12-E12-0083-APPLY-RUNBOOK-CC-B2B-FRONT-IT12-01/";
const src = rd(MIG + "0083_mall_builder_hq_templates.sql");
const apply = rd(RB + "apply.sql");
const verify = rd(RB + "verify.sql");
const res = [];
const ck = (k, ok, note) => { res.push([k, ok]); console.log(`${ok ? "통과" : "실패"} ${k} — ${note}`); };
const noC = (s) => s.split("\n").filter((l) => !/^\s*--/.test(l)).join("\n");
const ws = (s) => s.replace(/\s+/g, " ").trim();

// K1 고정 지문
ck("K1-0083-sha", sha(src) === "2cf46661f30aa6624636e543dfc337466c322d6072757327432b1954fdc2945f", sha(src).slice(0, 16));

// K2 apply.sql = 사전 검사 + 원문 그대로 + 기록 1줄
{
  const a = apply.indexOf("-- ── 원문 시작 ──\n"), b = apply.indexOf("\n-- ── 원문 끝 ──");
  const inner = apply.slice(a + "-- ── 원문 시작 ──\n".length, b);
  const tail = noC(apply.slice(b + "\n-- ── 원문 끝 ──".length)).split(";").map(ws).filter(Boolean);
  const head = noC(apply.slice(0, a)).replace(/\$pre\$[\s\S]*?\$pre\$/, "$pre$…$pre$").split(";").map(ws).filter(Boolean);
  const headOk = head.length === 4 && head[0] === "begin" && /^set local lock_timeout/.test(head[1]) && /^set local statement_timeout/.test(head[2]) && /^do \$pre\$…\$pre\$$/.test(head[3]);
  const tailOk = tail.length === 2 && /^insert into supabase_migrations\.schema_migrations \(version, name\) values \(.*'mall_builder_0083_hq_templates'\)$/.test(tail[0]) && tail[1] === "commit";
  const preBlock = apply.match(/\$pre\$([\s\S]*?)\$pre\$/)?.[1] ?? "";
  const preWrites = /\b(insert|update|delete|create|alter|drop|grant|revoke|truncate)\b/i.test(noC(preBlock).replace(/'[^']*'/g, "''"));
  ck("K2-apply-wraps-0083-verbatim", a > 0 && b > a && inner === src && headOk && tailOk && !preWrites,
    `원문 ${inner === src ? "같음" : "다름"}, 앞 문장 ${head.length}개(begin·set local 2·do 사전 검사), 뒤 ${tail.length}개(기록 1줄·commit), 사전 검사 안 쓰기 ${preWrites ? "있음" : "0"}`);
  ck("K2b-apply-sha", sha(apply) === "450b911cce288a1ba83ab48e9aee0c1483c27b66e11992e8042e190ec70d67bf", sha(apply).slice(0, 16));
}

// K3 0083 문장 목록(변경 범위)
const top = noC(src).replace(/\$\$[\s\S]*?\$\$/g, "$$…$$");
const stm = top.split(";").map(ws).filter(Boolean);
const kind = (s) => (s.match(/^(create (or replace )?function|create table if not exists|create unique index if not exists|alter table|create policy|revoke all on function|grant execute on function|[a-z]+ [a-z]+)/i)?.[0] ?? s.slice(0, 20)).toLowerCase();
const tally = {}; for (const s of stm) tally[kind(s)] = (tally[kind(s)] ?? 0) + 1;
console.log("참고 0083 문장 종류:", JSON.stringify(tally));
const objs = {
  tables: stm.filter((s) => /^create table/i.test(s)).map((s) => s.match(/public\.(\w+)/)[1]),
  index: stm.filter((s) => /^create unique index/i.test(s)).map((s) => s.match(/exists (\w+)/)[1] + " on " + s.match(/on public\.(\w+)/)[1]),
  rls: stm.filter((s) => /^alter table/i.test(s)),
  policies: stm.filter((s) => /^create policy/i.test(s)),
  fns: [...noC(src).matchAll(/create or replace function ([\w.]+)\(([^)]*)\)\s*returns[^$]*?language (\w+)([^$]*?)as \$\$/gi)].map((m) => ({ name: m[1], definer: /security definer/i.test(m[4]), sp: /set search_path = ''/.test(m[4]) })),
};
const alterTargets = objs.rls.map((s) => s.match(/public\.(\w+)/)[1]);
const touchesExisting = stm.filter((s) => /^(alter|drop|comment|insert|update|delete|truncate|grant|revoke)\b/i.test(s))
  .filter((s) => !(/^alter table public\.mall_builder_hq_(templates|template_log) enable row level security$/i.test(s))
    && !(/^(revoke all|grant execute) on function (public\.mall_builder_(is_hq_admin|hq_)|mall_builder_private\.hq_)/i.test(s)));
ck("K3-scope-new-objects-only", objs.tables.length === 2 && objs.index.length === 1 && objs.policies.length === 2 && objs.fns.length === 13 && touchesExisting.length === 0
  && !/default privileges|on all (tables|functions)|force row level security|drop |alter function|alter policy/i.test(top) && alterTargets.every((t) => /^mall_builder_hq_/.test(t)),
  `표 ${objs.tables.join("·")}, 색인 ${objs.index}, RLS 켬 ${alterTargets.join("·")}, 정책 ${objs.policies.length}, 함수 ${objs.fns.length}(definer ${objs.fns.filter((f) => f.definer).length}·search_path '' ${objs.fns.filter((f) => f.sp).length}), 기존 객체 변경 문장 ${touchesExisting.length}`);
// 함수 이름이 기존 마이그레이션(0001~0118, 0083 제외)에 없어야 「create or replace」가 기존 함수를 덮지 않음
{
  const { readdirSync } = await import("node:fs");
  const others = readdirSync(join(REPO, MIG)).filter((f) => f.endsWith(".sql") && !f.startsWith("0083"));
  const clash = [];
  for (const f of others) { const t = rd(MIG + f); for (const fn of objs.fns) if (new RegExp(`function ${fn.name.replace(".", "\\.")}\\s*\\(`, "i").test(t)) clash.push(`${f.slice(0, 5)}:${fn.name}`); for (const tb of objs.tables) if (new RegExp(`\\b${tb}\\b`).test(t)) clash.push(`${f.slice(0, 5)}:${tb}`); }
  ck("K3b-no-name-clash", clash.length === 0, clash.length ? clash.join(", ") : `다른 마이그레이션 ${others.length}개에 같은 함수·표 이름 0`);
}

// K4 RLS 정책 원문
for (const p of objs.policies) console.log("참고 정책:", p);
ck("K4-policies-read-only-authenticated", objs.policies.every((p) => /for select to authenticated using \(public\.mall_builder_is_hq_admin\(\)\)$/i.test(p)),
  "두 정책 모두 SELECT·authenticated·is_hq_admin()만. 쓰기 정책 0 → 쓰기는 definer 함수 경로뿐");
{
  const pub = objs.fns.filter((f) => f.name.startsWith("public."));
  const grants = stm.filter((s) => /^grant execute on function public\./i.test(s)).length;
  const revPub = stm.filter((s) => /^revoke all on function public\..* from public, anon$/i.test(s)).length;
  const revPriv = stm.filter((s) => /^revoke all on function mall_builder_private\..* from public, anon, authenticated$/i.test(s)).length;
  ck("K4b-function-grants", pub.length === 8 && grants === 8 && revPub === 8 && revPriv === 5,
    `공개 8: PUBLIC·anon 회수 ${revPub}·authenticated 실행 ${grants} / 내부 5: 셋 다 회수 ${revPriv}`);
}

// K5 verify.sql 13번 md5 기준값을 원문에서 다시 만들기(prosrc = $$ 사이 글자 그대로)
{
  const body = {}; for (const m of src.matchAll(/create or replace function ([\w.]+)\(([^)]*)\)[\s\S]*?as \$\$([\s\S]*?)\$\$/gi)) {
    const types = m[2].split(",").map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/\s+default\s+[\s\S]*$/i, "").split(/\s+/).pop()).join(",");
    body[`${m[1]}(${types})`] = m[3];
  }
  const sigs = [...verify.matchAll(/\('((?:public|mall_builder_private)\.[\w]+\([^)]*\))'\)/g)].map((m) => m[1]);
  const want = verify.match(/= '([0-9a-f]{32})'\)/)[1];
  const missing = sigs.filter((s) => !(s in body));
  const C = [...sigs].sort();                                   // C 정렬(바이트)
  const L = [...sigs].sort((a, b) => a.replace(/[^A-Za-z0-9]/g, "").localeCompare(b.replace(/[^A-Za-z0-9]/g, "")) || (a < b ? -1 : 1)); // en_US 1단계 흉내(기호 무시)
  const mC = md5(C.map((s) => body[s]).join("|")), mL = md5(L.map((s) => body[s]).join("|"));
  ck("K5-verify13-md5-from-0083", sigs.length === 13 && !missing.length && (mC === want || mL === want),
    `서명 ${sigs.length}, 원문에 없는 서명 ${missing.length}, 기준 ${want.slice(0, 12)} / C 정렬 ${mC.slice(0, 12)}${mC === want ? "(일치)" : ""} / 기호 무시 정렬 ${mL.slice(0, 12)}${mL === want ? "(일치)" : ""}`);
}

// K6 P1·P2와의 경계: 0083이 판정 대상 객체를 만들거나 바꾸지 않음, 읽기 의존만 기록
{
  const P1 = ["mall_builder_customer_grades", "mall_builder_store_staff", "mall_builder_staff_can", "mall_builder_is_store_owner", "mall_builder_grade_save", "mall_builder_grade_delete", "mall_builder_customer_set_grade", "mall_builder_grade_point_rates_save", "mall_builder_copy_store_setup", "mall_builder_default_grades", "mall_builder_stores_default_grades"];
  const P2 = ["mall_builder_coupons", "mall_builder_point_settings"];
  const hit = [...P1, ...P2].filter((n) => new RegExp(`\\b${n}\\b`).test(src));
  const reads = ["mall_builder_is_store_staff", "mall_builder_stores", "profiles", "auth.uid"].filter((n) => src.includes(n));
  ck("K6-p1-p2-boundary", hit.length === 0, `P1·P2 대상 이름 ${hit.length}회. 읽기 의존: ${reads.join("·")}(만들거나 바꾸지 않음)`);
}

const bad = res.filter(([, ok]) => !ok);
console.log(bad.length ? `실패 ${bad.length}/${res.length}` : `전부 통과 ${res.length}/${res.length}`);
process.exit(bad.length ? 1 : 0);
