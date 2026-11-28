import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { toHqTemplate, DROPPED_BLOCK_TYPES } from "../src/lib/builder/hq-templates.ts";
import { readHqGalleryRows, mergeGalleryCards } from "../src/lib/builder/hq-gallery.ts";

// E12 DB 0083(가칭) 정적 시험 — SQL을 실행하지 않고 글로 계약을 확인한다(Postgres 없음, SQL 적용은 백엔드·Master 승인 뒤)
// 플랜: docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §6 · §8 · Master msg_8e37fd81851c
const here = dirname(fileURLToPath(import.meta.url));
const DIR = join(here, "../supabase/migrations");
const FILE = "0083_mall_builder_hq_templates.sql";
const SQL = readFileSync(join(DIR, FILE), "utf8");
const code = SQL.replace(/--[^\n]*/g, ""); // 주석 빼고 검사

/** create or replace function 이름 → 본문(다음 함수 전까지) */
function functions() {
  const out = new Map();
  const re = /create or replace function ([\w.]+)\(([^)]*)\)([\s\S]*?)\n\$\$;/g;
  let m;
  while ((m = re.exec(code))) out.set(m[1], { args: m[2], body: m[3] });
  return out;
}
const FNS = functions();
const PUBLIC_FNS = [...FNS.keys()].filter((n) => n.startsWith("public."));
const WRITERS = ["save", "submit", "reject", "publish", "withdraw", "republish"].map((s) => `public.mall_builder_hq_template_${s}`);
const sig = (name) => FNS.get(name).args.split(",").map((a) => a.trim()).filter(Boolean).map((a) => a.split(/\s+/)[1]).join(", ");

test("1. 추가만 하는 변경 — 지우기·기존 함수 덮기·기존 표 바꾸기 없음", () => {
  assert.doesNotMatch(code, /\bdrop\s/i);
  assert.doesNotMatch(code, /\btruncate\b/i);
  assert.doesNotMatch(code, /\bdelete\s+from\b/i);
  assert.doesNotMatch(code, /alter\s+table\s+(?!public\.mall_builder_hq_template(s|_log)\s+enable row level security)/i);
  // 이 파일의 함수 이름은 다른 마이그레이션에 없다(기존 함수 덮어쓰기 0)
  const others = readdirSync(DIR).filter((f) => f.endsWith(".sql") && f !== FILE).map((f) => readFileSync(join(DIR, f), "utf8")).join("\n");
  for (const name of FNS.keys()) assert.equal(others.includes(`function ${name}(`), false, name);
  assert.ok(!readdirSync(DIR).some((f) => f.startsWith("0083_") && f !== FILE), "0083 번호 중복");
  assert.ok(FNS.size >= 9, `함수 ${FNS.size}개`);
});

test("2. 본사 권한 fail-closed — 칸이 없거나 로그인 안 했거나 거짓이면 false, 쓰기 함수는 맨 처음 확인", () => {
  const f = FNS.get("public.mall_builder_is_hq_admin").body;
  assert.match(f, /declare v boolean := false;/);
  assert.match(f, /if auth\.uid\(\) is null then return false;/);
  assert.match(f, /column_name = 'is_admin'\) then/);
  assert.match(f, /return coalesce\(v, false\);/);
  assert.doesNotMatch(f, /return true/);
  for (const w of WRITERS) {
    const body = FNS.get(w).body;
    assert.match(body, /security definer set search_path = ''/, w);
    const first = body.slice(body.indexOf("begin")).split("\n")[1];
    assert.match(first, /if not public\.mall_builder_is_hq_admin\(\) then raise exception .* using errcode = '42501'/, `${w} 첫 줄`);
  }
});

test("3. 모든 공개 함수: security definer·search_path 비움·public/anon 회수·authenticated만 실행", () => {
  for (const n of PUBLIC_FNS) {
    assert.match(FNS.get(n).body, /security definer set search_path = ''/, n);
    const s = sig(n);
    assert.ok(code.includes(`revoke all on function ${n}(${s}) from public, anon;`), `${n} 회수`);
    assert.ok(code.includes(`grant execute on function ${n}(${s}) to authenticated;`), `${n} 부여`);
    assert.equal(code.includes(`function ${n}(${s}) to anon`), false, `${n} anon 부여 없음`);
  }
  // private 함수는 아무에게도 실행 권한 없음
  for (const n of [...FNS.keys()].filter((k) => k.startsWith("mall_builder_private."))) {
    assert.ok(code.includes(`revoke all on function ${n}(${sig(n)}) from public, anon, authenticated;`), n);
  }
  // 표: RLS 켬, 쓰기 정책 없음, 표 직접 읽기는 본사 관리자만(보완1)
  assert.match(code, /alter table public\.mall_builder_hq_templates enable row level security;/);
  assert.match(code, /alter table public\.mall_builder_hq_template_log enable row level security;/);
  assert.doesNotMatch(code, /for (insert|update|delete|all)\b/i);
  assert.match(code, /"mall_builder_hq_templates_read" on public\.mall_builder_hq_templates\s+for select to authenticated using \(public\.mall_builder_is_hq_admin\(\)\);/);
});

test("4. 직원 몰 경계 — 원본 몰은 내가 직원인 몰만", () => {
  const body = FNS.get("public.mall_builder_hq_template_save").body;
  // 새로 받은 원본(v_src := p_source_store_id), 기존 판이면 저장된 원본과 합친 값 — 둘 다 같은 직원 확인을 지난다(보완3)
  assert.match(body, /v_src uuid := p_source_store_id;/);
  assert.match(body, /if v_src is not null and not public\.mall_builder_is_store_staff\(v_src\) then\s+raise exception '[^']+' using errcode = '42501'/);
});

test("5. 공개 판 무결성 — key마다 공개 1개, 조건부 상태 변경, 점검표 5개, 같은 트랜잭션 교체", () => {
  assert.match(code, /create unique index if not exists \w+\s+on public\.mall_builder_hq_templates \(template_key\) where status = 'published';/);
  assert.match(code, /unique \(template_key, version\)/);
  const pub = FNS.get("public.mall_builder_hq_template_publish").body;
  assert.match(pub, /array\['m375', 'd1280', 'identity', 'claims', 'contrast'\]/);
  assert.match(pub, /is distinct from 'true'::jsonb then raise exception/);
  assert.match(pub, /pg_advisory_xact_lock/);
  const iWithdraw = pub.indexOf("set status = 'withdrawn'");
  const iPublish = pub.indexOf("set status = 'published'");
  assert.ok(iWithdraw > 0 && iPublish > 0 && iWithdraw < iPublish, "이전 공개 판 철회가 먼저");
  // 상태를 바꾸는 update는 모두 「지금 상태」 조건이 붙는다(두 번 눌러도 한 번)
  const transitions = { submit: "draft", reject: "review", publish: "review", withdraw: "published", republish: "withdrawn" };
  for (const [fn, from] of Object.entries(transitions)) {
    const body = FNS.get(`public.mall_builder_hq_template_${fn}`).body;
    assert.match(body, new RegExp(`where (t\\.)?id = p_id and (t\\.)?status = '${from}'`), fn);
    assert.match(body, /if not found then raise exception|is null then raise exception/, fn);
  }
  const save = FNS.get("public.mall_builder_hq_template_save").body;
  assert.match(save, /where t\.id = p_id and t\.status = 'draft'/);
  assert.match(save, /checklist = null/); // 고치면 점검 다시
  const rep = FNS.get("public.mall_builder_hq_template_republish").body;
  assert.match(rep, /t\.checklist is not null/);
  assert.match(rep, /status = 'published'\) then\s+raise exception/);
  assert.match(FNS.get("public.mall_builder_hq_template_reject").body, /char_length\(v_reason\) not between 1 and 200/);
});

// SQL 검사 함수의 정규식을 꺼내 앱 변환 결과에 돌린다(Postgres ARE와 JS가 같게 읽는 문법만 씀)
const check = FNS.get("mall_builder_private.hq_template_check").body;
const sqlRegex = (marker) => {
  const m = check.match(new RegExp(`v_txt (~\\*?) '([^']+)' then raise exception '${marker}`));
  assert.ok(m, marker);
  return new RegExp(m[2], m[1] === "~*" ? "i" : "");
};
const STORE = "11111111-2222-4333-8444-000000000001";
const source = { storeId: STORE, storeName: "합성몰", storeSlug: "synthetic-mall" };
const dirtySnapshot = {
  theme: { primary: "#334155" },
  header: { logo: "https://abc.supabase.co/storage/v1/object/public/mall/logo.png" },
  home: { schema_version: 1, blocks: [
    { id: "a", type: "html", props: { html: "<b>x</b>" } },
    { id: "b", type: "products", props: { source: "pick", product_ids: ["p1"], category_id: "c1", title: "추천" } },
    { id: "c", type: "banner", props: { image: "data:image/png;base64,AAA" } },
  ] },
};

test("6. HTML·그림·상품 흔적 — DB 검사가 날것은 막고, 앱이 정리한 결과는 통과시킨다", () => {
  const img = sqlRegex("몰 그림");
  const pick = sqlRegex("몰 상품");
  const html = sqlRegex("html 블록");
  const raw = JSON.stringify(dirtySnapshot);
  assert.ok(img.test(raw) && pick.test(raw) && html.test(raw), "날것은 세 검사 모두 걸림");
  const r = toHqTemplate({ snapshot: dirtySnapshot, source, isHqAdmin: true, allowedSourceIds: [STORE], capturedAt: 0 });
  assert.equal(r.ok, true);
  const clean = JSON.stringify(r.value.design);
  assert.equal(img.test(clean), false, "정리 후 그림 0");
  assert.equal(pick.test(clean), false, "정리 후 상품 선택 0");
  assert.equal(html.test(clean), false, "정리 후 html 0");
  // 정리 결과는 7조각·show_bank 없음·home.blocks 배열 — SQL 모양 검사와 같은 조건
  const d = r.value.design;
  assert.deepEqual(Object.keys(d).sort(), ["detail", "footer", "header", "home", "list", "popup", "theme"]);
  assert.equal("show_bank" in d.footer, false);
  assert.ok(Array.isArray(d.home.blocks));
  for (const k of Object.keys(d)) assert.ok(Buffer.byteLength(JSON.stringify(d[k])) <= 20000, k);
  assert.match(check, /array\['theme', 'header', 'footer', 'popup', 'list', 'detail', 'home'\]/);
  assert.match(check, /\? 'show_bank' then raise exception/);
  assert.match(check, /> 20000 then raise exception/);
  assert.match(check, /count\(\*\) from jsonb_object_keys\(p_design\)\) <> 7/);
});

test("7. 갤러리 계약 — 공개 함수가 돌려주는 칸 이름을 readHqGalleryRows가 그대로 받는다", () => {
  const f = FNS.get("public.mall_builder_hq_templates_published").body;
  assert.match(f, /where t\.status = 'published'/);
  assert.match(f, /when auth\.uid\(\) is null then '\[\]'::jsonb/);
  assert.match(f, /\bstable\b/);
  const keys = [...f.matchAll(/'(\w+)', t\.|'(\w+)', to_jsonb\(t\./g)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(keys.sort(), ["colorPicker", "default_color", "description", "design", "id", "industries", "key", "moods", "name", "published_at", "status", "timesaleDays", "version"].sort());
  // 같은 이름으로 합성 행을 만들어 갤러리 읽기·합치기를 지나가는지
  const r = toHqTemplate({ snapshot: dirtySnapshot, source, isHqAdmin: true, allowedSourceIds: [STORE], capturedAt: 0 });
  const rowFromSql = { id: "x", key: "spring", version: 2, status: "published", name: "봄 템플릿", description: "", industries: ["b2b"], moods: [], default_color: null, colorPicker: true, design: r.value.design, published_at: "2026-11-28T09:00:00+00:00" };
  const rows = readHqGalleryRows([rowFromSql]);
  assert.equal(rows.length, 1);
  assert.deepEqual(mergeGalleryCards([], rows).map((c) => c.id), ["hq-spring"]);
  // 표 제약이 갤러리 읽기 규칙과 같은 범위
  assert.match(code, /template_key ~ '\^\[a-z0-9-\]\{1,40\}\$'/);
  assert.match(code, /char_length\(name\) between 1 and 30/);
  assert.match(code, /char_length\(description\) <= 80/);
  assert.match(code, /cardinality\(industries\) between 1 and 3/);
  assert.match(code, /array\['b2b', 'general', 'fashion', 'beauty', 'food', 'living', 'digital', 'kids'\]/);
});

test("8. 기록 — 상태 변경마다 한 줄, 기록 쓰기는 내부 함수만", () => {
  for (const [fn, act] of [["save", "save"], ["submit", "submit"], ["reject", "reject"], ["publish", "publish"], ["withdraw", "withdraw"], ["republish", "republish"]]) {
    assert.match(FNS.get(`public.mall_builder_hq_template_${fn}`).body, new RegExp(`hq_template_log\\([^)]*'${act}'`), fn);
  }
  assert.match(FNS.get("public.mall_builder_hq_template_publish").body, /hq_template_log\(v_old, 'replaced'/);
  assert.match(code, /for select to authenticated using \(public\.mall_builder_is_hq_admin\(\)\);/);
});

// ── 검수 보완(Master msg_fbfeb212fa24) ──
test("9. 보완1 — 표 직접 읽기는 본사 관리자만, 공개 RPC는 원본 몰·작성자·점검표·사유를 내보내지 않는다", () => {
  const policy = code.match(/create policy "mall_builder_hq_templates_read"[\s\S]*?;/)[0];
  assert.doesNotMatch(policy, /status\s*=\s*'published'/, "회원 공개 판 직접 읽기 0");
  assert.match(policy, /using \(public\.mall_builder_is_hq_admin\(\)\)/);
  const log = code.match(/create policy "mall_builder_hq_template_log_read"[\s\S]*?;/)[0];
  assert.match(log, /using \(public\.mall_builder_is_hq_admin\(\)\)/);
  const f = FNS.get("public.mall_builder_hq_templates_published").body;
  for (const hidden of ["source_store_id", "created_by", "reviewed_by", "published_by", "checklist", "reject_reason", "revision", "withdrawn_at"]) {
    assert.equal(f.includes(`t.${hidden}`), false, `${hidden} 내보내지 않음`);
  }
  assert.equal((code.match(/create policy/g) ?? []).length, 2, "정책은 읽기 2개뿐");
});

test("10. 보완3 — 기존 원본도 직원 권한 다시 확인, 블록은 허용 칸만·뺄 블록 0·타임세일 날짜 0", () => {
  const save = FNS.get("public.mall_builder_hq_template_save").body;
  assert.match(save, /coalesce\(p_source_store_id, t\.source_store_id\) into v_status, v_src/, "기존 원본 읽기");
  assert.match(save, /if v_src is not null and not public\.mall_builder_is_store_staff\(v_src\)/, "합친 원본으로 확인");
  assert.ok(save.indexOf("is_store_staff(v_src)") < save.indexOf("insert into"), "저장 전에 확인");
  assert.match(save, /if v_status is distinct from 'draft' then raise exception/);
  assert.match(check, /bk not in \('id', 'type', 'visible', 'settings', 'style'\)/);
  const dropped = check.match(/b ->> 'type' in \(([^)]*)\)/)[1].split(",").map((s) => s.trim().replace(/'/g, ""));
  assert.deepEqual(dropped.sort(), [...DROPPED_BLOCK_TYPES].sort(), "앱의 뺄 블록 목록과 같음");
  assert.match(check, /\(b -> 'settings' ->> 'ends_at'\) is distinct from '' then raise exception/);
  assert.match(check, /jsonb_typeof\(b -> 'settings'\) is distinct from 'object'/);
});

test("11. 보완4 — 점검표는 내용 판(revision)에 묶이고, 오래된 검토의 공개 요청은 거절", () => {
  assert.match(code, /revision integer not null default 1 check \(revision >= 1\)/);
  const save = FNS.get("public.mall_builder_hq_template_save").body;
  assert.match(save, /checklist = null, revision = t\.revision \+ 1/, "고치면 판 번호 +1, 점검표 지움");
  assert.match(FNS.get("public.mall_builder_hq_template_publish").args, /p_revision integer/);
  const pub = FNS.get("public.mall_builder_hq_template_publish").body;
  assert.match(pub, /if p_revision is null or p_revision <> v_rev then raise exception/);
  assert.match(pub, /where id = p_id and status = 'review' and revision = p_revision;/, "갱신 순간에도 같은 판만");
  assert.match(pub, /'revision', p_revision\)/, "점검표에 판 번호 남김");
  const rep = FNS.get("public.mall_builder_hq_template_republish").body;
  assert.match(rep, /\(t\.checklist -> 'revision'\) = to_jsonb\(t\.revision\)/);
});

test("12. 보완5 — 타임세일 상대 일수를 저장·검사하고 공개 RPC로 돌려준다", () => {
  assert.match(code, /timesale_days jsonb not null default '\{\}'::jsonb check \(jsonb_typeof\(timesale_days\) = 'object'\)/);
  assert.match(FNS.get("public.mall_builder_hq_template_save").args, /p_timesale_days jsonb default '\{\}'::jsonb/);
  assert.match(FNS.get("public.mall_builder_hq_template_save").body, /timesale_days = coalesce\(p_timesale_days, '\{\}'::jsonb\)/);
  assert.match(check, /if not \(d\.key = any \(v_ids\)\) then raise exception/);
  assert.match(check, /not between 1 and 30 then/);
  assert.match(FNS.get("public.mall_builder_hq_templates_published").body, /'timesaleDays', t\.timesale_days/);
  // 앱 변환 결과의 일수가 DB 규칙(타임세일 블록 id, 1~30)에 맞는다
  const snap = { home: { schema_version: 1, blocks: [{ id: "ts1", type: "timesale", visible: true, settings: { title: "특가", subtitle: "", ends_at: new Date(10 * 86400000).toISOString(), source: "new", category_id: "", product_ids: [], columns: 4, limit: 4 } }] } };
  const r = toHqTemplate({ snapshot: snap, source, isHqAdmin: true, allowedSourceIds: [STORE], capturedAt: 0 });
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.value.timesaleDays), ["ts1"]);
  assert.ok(r.value.timesaleDays.ts1 >= 1 && r.value.timesaleDays.ts1 <= 30);
  assert.equal(r.value.design.home.blocks[0].settings.ends_at, "");
});
