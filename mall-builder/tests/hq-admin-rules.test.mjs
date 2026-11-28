import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { HQ_CHECKLIST, HQ_STATUSES, actionsFor, buildSourceSnapshot, canUseSource, readChecklist, readHqMeta, readTemplateKey, storeIdentifiers } from "../src/lib/builder/hq-admin-rules.ts";
import { canonicalJson, checklistMatches, consistentSnapshot, readTimesaleDays, verifyHqDesign } from "../src/lib/builder/hq-admin-rules.ts";
import { HQ_BLOCK_KEYS, HQ_TEXT_GUARDS, freshChecks, jsonbText } from "../src/lib/builder/hq-admin-rules.ts";
import { toHqTemplate, DESIGN_KEYS, DROPPED_BLOCK_TYPES, MAX_PART_BYTES } from "../src/lib/builder/hq-templates.ts";
import { HQ_SHAPE, HQ_VALUES, hqShapeProblems } from "../src/lib/builder/hq-admin-rules.ts";
import { BUTTONS, DEFAULT_THEME, IMAGE_RATIOS, MODES, RADII } from "../src/lib/theme.ts";
import { DEFAULT_FOOTER, DEFAULT_HEADER, DEFAULT_POPUP, readHeader, readPopup } from "../src/lib/builder/frame.ts";
import { DEFAULT_DETAIL, DEFAULT_LIST, LIST_SORTS } from "../src/lib/builder/pages.ts";
import { BLOCK_TYPES, SCHEMA_VERSION } from "../src/lib/blocks.ts";
import { readBusinessInfo } from "../src/lib/businessInfo.ts";
import { LAYOUTS, applyTemplate } from "../src/lib/builder/templates.ts";

// E12 본사 템플릿 관리 — 순수 규칙(합성 입력만). DB 0083(가칭)과 같은 범위인지 함께 본다
const SQL = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../supabase/migrations/0083_mall_builder_hq_templates.sql"), "utf8");
const meta = (over = {}) => ({ name: "봄 도매", description: "", industries: ["b2b"], moods: ["깔끔"], default_color: "navy", color_picker: true, ...over });

test("1. 점검표 — 5개 키가 DB publish 함수와 같고, 실제 true 5개일 때만 complete", () => {
  const keys = HQ_CHECKLIST.map((c) => c.key);
  assert.match(SQL, new RegExp(`array\\[${keys.map((k) => `'${k}'`).join(", ")}\\]`));
  const all = Object.fromEntries(keys.map((k) => [k, true]));
  assert.equal(readChecklist(all).complete, true);
  for (const k of keys) assert.equal(readChecklist({ ...all, [k]: false }).complete, false, k);
  assert.equal(readChecklist({ ...all, m375: "true" }).complete, false);
  assert.equal(readChecklist({ ...all, m375: 1 }).complete, false);
  for (const bad of [null, undefined, [], "x", 5]) assert.equal(readChecklist(bad).complete, false);
  assert.deepEqual(Object.keys(readChecklist({ ...all, extra: true }).value).sort(), [...keys].sort()); // 모르는 키 버림
});

test("2. 상태별 단추 — DB 함수의 「지금 상태」 조건과 같다", () => {
  assert.deepEqual(actionsFor("draft"), ["save", "submit"]);
  assert.deepEqual(actionsFor("review"), ["reject", "publish"]);
  assert.deepEqual(actionsFor("published"), ["withdraw", "newVersion"]);
  assert.deepEqual(actionsFor("withdrawn"), ["newVersion"]); // 점검표 없으면 다시 공개 없음
  assert.deepEqual(actionsFor("withdrawn", { hasChecklist: true }), ["republish", "newVersion"]);
  assert.deepEqual(actionsFor("withdrawn", { hasChecklist: true, otherPublished: true }), ["newVersion"]);
  assert.deepEqual([...HQ_STATUSES], ["draft", "review", "published", "withdrawn"]);
  assert.match(SQL, /status in \('draft', 'review', 'published', 'withdrawn'\)/);
});

test("3. 템플릿 key — 갤러리·DB와 같은 모양(영문 소문자·숫자·-, 1~40자)", () => {
  assert.deepEqual(readTemplateKey(" spring-1 "), { ok: true, value: "spring-1" });
  for (const bad of ["", "Spring", "a b", "../x", "가나", "a".repeat(41), null, 5]) assert.equal(readTemplateKey(bad).ok, false, String(bad));
  assert.equal(readTemplateKey("a".repeat(40)).ok, true);
});

test("4. 템플릿 정보 정상 — 앞뒤 공백 정리, 중복 업종·분위기 하나로, 색 고르기 없으면 true", () => {
  const r = readHqMeta(meta({ name: "  봄 도매 ", industries: ["b2b", "b2b", "food"], moods: [" 깔끔 ", "깔끔"], color_picker: undefined, description: undefined }));
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { name: "봄 도매", description: "", industries: ["b2b", "food"], moods: ["깔끔"], default_color: "navy", color_picker: true });
  assert.equal(readHqMeta(meta({ default_color: "" })).value.default_color, null);
  assert.equal(readHqMeta(meta({ default_color: null, color_picker: false })).value.color_picker, false);
});

test("5. 템플릿 정보 오입력 — DB 표 제약 범위 밖은 모두 거절", () => {
  const bad = [
    null, [], "x",
    meta({ name: "" }), meta({ name: "가".repeat(31) }), meta({ name: 5 }),
    meta({ description: "가".repeat(81) }), meta({ description: 3 }),
    meta({ industries: [] }), meta({ industries: ["b2b", "food", "kids", "beauty"] }), meta({ industries: ["moon"] }), meta({ industries: "b2b" }),
    meta({ moods: ["a", "b", "c", "d", "e", "f"] }), meta({ moods: [""] }), meta({ moods: ["가".repeat(21)] }), meta({ moods: "깔끔" }),
    meta({ default_color: "없는색" }), meta({ default_color: 3 }),
    meta({ color_picker: "true" }), meta({ color_picker: 1 }),
  ];
  for (const b of bad) assert.equal(readHqMeta(b).ok, false, JSON.stringify(b));
  // 같은 경계를 DB도 가진다
  assert.match(SQL, /char_length\(name\) between 1 and 30/);
  assert.match(SQL, /char_length\(description\) <= 80/);
  assert.match(SQL, /cardinality\(moods\) <= 5/);
  assert.match(SQL, /jsonb_typeof\(p_meta -> 'color_picker'\) <> 'boolean'/);
});

test("6. 원본 몰 사본 — 게시본만, 아는 조각만, 게시 없는 조각은 뺀다(초안 0)", () => {
  const snap = buildSourceSnapshot(
    [
      { kind: "theme", published: { primary: "#111" } },
      { kind: "header", published: null },
      { kind: "footer", published: { note: "x" } },
      { kind: "secret", published: { a: 1 } },
      { kind: "popup", published: "문자열" },
    ],
    { schema_version: 1, blocks: [] },
  );
  assert.deepEqual(Object.keys(snap).sort(), ["footer", "home", "theme"]);
  assert.deepEqual(buildSourceSnapshot([], null), {});
});

test("7. 원본 몰 식별 글이 템플릿 자유 글에서 지워진다 + 직원 몰 경계", () => {
  const info = readBusinessInfo({ company_name: "주식회사 합성상사", ceo_name: "김합성", phone: "02-1234-5678", bank_account: "110-123-456789", cs_hours: "09~18", address: "서울시 어딘가", email: "a@b.co" });
  const ids = storeIdentifiers(info);
  assert.ok(ids.includes("주식회사 합성상사") && ids.includes("김합성") && ids.includes("02-1234-5678"));
  assert.equal(ids.includes("09~18"), false);
  const STORE = "11111111-2222-4333-8444-000000000001";
  const r = toHqTemplate({
    snapshot: { home: { schema_version: 1, blocks: [{ id: "t", type: "text", props: { text: "주식회사 합성상사 대표 김합성 신상품 안내" } }] } },
    source: { storeId: STORE, storeName: "합성몰", storeSlug: "synth", extraIdentifiers: ids },
    isHqAdmin: true, allowedSourceIds: [STORE], capturedAt: 0,
  });
  assert.equal(r.ok, true);
  const text = JSON.stringify(r.value.design);
  assert.equal(text.includes("합성상사"), false);
  assert.equal(text.includes("김합성"), false);
  assert.equal(canUseSource(STORE, [STORE]), true);
  assert.equal(canUseSource(STORE, []), false);
  assert.equal(canUseSource("other", [STORE]), false);
});

// ── 검수 보완(Master msg_fbfeb212fa24) ──
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ACTIONS = readFileSync(join(ROOT, "src/app/hq/templates/actions.ts"), "utf8");
const STORE_TS = readFileSync(join(ROOT, "src/lib/builder/hq-store.ts"), "utf8");
const S1 = "11111111-2222-4333-8444-000000000001";
const clean = (snapshot) => toHqTemplate({ snapshot, source: { storeId: S1, storeName: "합성몰", storeSlug: "s" }, isHqAdmin: true, allowedSourceIds: [S1], capturedAt: 0 });

test("8. 보완2 — 원본 사본: 읽기 실패·기록 없음·게시본과 다름이면 멈추고, 같으면(키 순서 무관) 기록을 쓴다", () => {
  const snap = { theme: { primary: "#111", bg: "#fff" }, home: { schema_version: 1, blocks: [] } };
  const reorder = { home: { blocks: [], schema_version: 1 }, theme: { bg: "#fff", primary: "#111" } };
  assert.equal(consistentSnapshot({ ok: false, snapshot: null }, { ok: true, snapshot: snap }).ok, false, "기록 읽기 실패");
  assert.equal(consistentSnapshot({ ok: true, snapshot: snap }, { ok: false, snapshot: {} }).ok, false, "게시본 읽기 실패");
  assert.equal(consistentSnapshot({ ok: true, snapshot: null }, { ok: true, snapshot: snap }).ok, false, "기록 없음");
  assert.equal(consistentSnapshot({ ok: true, snapshot: {} }, { ok: true, snapshot: {} }).ok, false, "게시된 디자인 없음");
  const changed = consistentSnapshot({ ok: true, snapshot: snap }, { ok: true, snapshot: { ...snap, theme: { primary: "#222", bg: "#fff" } } });
  assert.equal(changed.ok, false, "기록 뒤 다시 게시");
  assert.match(changed.error, /저장하지 않았습니다/);
  const same = consistentSnapshot({ ok: true, snapshot: { ...snap, header: null } }, { ok: true, snapshot: reorder });
  assert.equal(same.ok, true);
  assert.equal(canonicalJson(same.snapshot), canonicalJson(snap));
  // 서버: 원본 결과가 ok:false면 변환·저장 전에 그대로 돌려준다
  const cap = ACTIONS.slice(ACTIONS.indexOf("export async function captureHqTemplateAction"), ACTIONS.indexOf("export async function saveHqMetaAction"));
  const stop = cap.indexOf("if (!src.ok) return src;");
  assert.ok(stop > 0 && stop < cap.indexOf("toHqTemplate("), "실패면 변환 전 중단");
  assert.match(STORE_TS, /from\("mall_builder_design_history"\)\.select\("snapshot"\)\.eq\("store_id", storeId\)\.order\("created_at", \{ ascending: false \}\)\.limit\(1\)/);
  assert.match(STORE_TS, /ok: !a\.error && !b\.error/);
});

test("9. 보완3 — 서버 디자인 검증: 등록표 전부 통과, 허용 밖 칸·구조·html·날짜·계좌·그림은 걸림", () => {
  for (const l of LAYOUTS) {
    const r = clean(applyTemplate(l.id, undefined, { now: 0, storeName: "합성몰" }));
    assert.equal(r.ok, true, l.id);
    assert.deepEqual(verifyHqDesign(r.value.design), [], l.id);
    assert.equal(readTimesaleDays(r.value.timesaleDays, r.value.design).ok, true, l.id);
  }
  const base = clean(applyTemplate(LAYOUTS[0].id, undefined, { now: 0, storeName: "합성몰" })).value.design;
  const mut = (fn) => { const d = structuredClone(base); fn(d); return verifyHqDesign(d); };
  assert.ok(mut((d) => { d.extra = {}; }).length, "모르는 조각");
  assert.ok(mut((d) => { delete d.popup; }).length, "조각 빠짐");
  assert.ok(mut((d) => { d.theme.secret = "x"; }).length, "테마 모르는 칸");
  assert.ok(mut((d) => { d.footer.show_bank = true; }).length, "계좌 표시");
  assert.ok(mut((d) => { d.header.logo = "https://a.supabase.co/storage/v1/object/public/x.png"; }).length, "그림 주소");
  assert.ok(mut((d) => { d.home.blocks.push({ id: "h1", type: "html", visible: true, settings: { html: "<b>x</b>" } }); }).length, "html 블록");
  assert.ok(mut((d) => { d.home.blocks.push({ id: "b1", type: "banner", visible: true, settings: {} }); }).length, "뺄 블록");
  assert.ok(mut((d) => { d.home.blocks.push({ id: "x", type: "text", visible: true, settings: {}, unknown: 1 }); }).length, "블록 모르는 칸");
  assert.ok(mut((d) => { d.home.blocks.push({ id: "t9", type: "timesale", visible: true, settings: { title: "a", subtitle: "", ends_at: "2026-12-01T00:00:00.000Z", source: "new", category_id: "", product_ids: [], columns: 4, limit: 4 } }); }).length, "타임세일 날짜");
  assert.ok(mut((d) => { d.theme.pad = "가".repeat(30000); }).length, "크기 한도");
  assert.deepEqual(verifyHqDesign(null), ["디자인 모양이 올바르지 않습니다."]);
  // 서버: 모든 저장(rpcSave) 앞에 같은 함수 안에서 checkBeforeSave를 지난다
  const savers = ACTIONS.split("export async function ").slice(1).filter((f) => f.includes("await rpcSave("));
  assert.equal(savers.length, 3, "capture·saveMeta·newVersion");
  for (const f of savers) {
    const c = f.indexOf("await checkBeforeSave(");
    assert.ok(c > 0 && c < f.indexOf("await rpcSave("), f.slice(0, 30));
  }
  // 기존 원본도 다시 확인: 고치기·새 판은 저장된 원본(row.source_store_id)으로 검사
  assert.equal((ACTIONS.match(/checkBeforeSave\(g\.userId, row\.design, row\.timesale_days, row\.source_store_id\)/g) ?? []).length, 2);
});

test("10. 보완4 — 점검표는 지금 내용 판(revision)을 점검한 것만 인정", () => {
  const all = { m375: true, d1280: true, identity: true, claims: true, contrast: true };
  assert.equal(checklistMatches({ ...all, revision: 3 }, 3), true);
  assert.equal(checklistMatches({ ...all, revision: 2 }, 3), false, "오래된 점검");
  assert.equal(checklistMatches(all, 3), false, "판 번호 없음");
  assert.equal(checklistMatches({ ...all, revision: "3" }, 3), false);
  assert.equal(checklistMatches({ ...all, claims: false, revision: 3 }, 3), false);
  assert.equal(checklistMatches(null, 1), false);
  // 서버: 공개 요청에 판 번호가 없거나 이상하면 DB 전에 거절, 있으면 p_revision으로 넘김
  const pub = ACTIONS.slice(ACTIONS.indexOf("export async function publishHqTemplateAction"));
  assert.match(pub, /typeof revision !== "number" \|\| !Number\.isSafeInteger\(revision\) \|\| revision < 1/);
  assert.match(pub, /p_revision: revision/);
});

test("11. 보완5 — 타임세일 일수: 타임세일 블록 id만, 1~30 정수만", () => {
  const design = { home: { blocks: [{ id: "ts", type: "timesale" }, { id: "tx", type: "text" }] } };
  assert.deepEqual(readTimesaleDays({ ts: 7 }, design), { ok: true, value: { ts: 7 } });
  assert.deepEqual(readTimesaleDays(undefined, design), { ok: true, value: {} });
  for (const bad of [{ tx: 3 }, { nope: 3 }, { ts: 0 }, { ts: 31 }, { ts: 1.5 }, { ts: "3" }, { ts: null }, [], "x"]) {
    assert.equal(readTimesaleDays(bad, design).ok, false, JSON.stringify(bad));
  }
  // 서버는 변환 결과의 일수를 버리지 않고 저장 함수로 넘긴다
  assert.match(ACTIONS, /checkBeforeSave\(g\.userId, r\.value\.design, r\.value\.timesaleDays, storeId\)/);
  assert.match(ACTIONS, /p_timesale_days: days/);
});

test("12. 보완1 — 몰 운영사 쪽 읽기는 공개 칸 RPC만, 표 직접 읽기는 관리자 화면 함수뿐", () => {
  const pub = STORE_TS.slice(STORE_TS.indexOf("export async function getPublishedHqRows"), STORE_TS.indexOf("export type HqTemplateRow"));
  assert.match(pub, /rpc\("mall_builder_hq_templates_published"\)/);
  assert.equal(pub.includes('from("mall_builder_hq_templates")'), false);
  const readers = STORE_TS.split("export async function ").slice(1).filter((f) => f.includes('from("mall_builder_hq_templates")')).map((f) => f.split("(")[0]);
  assert.deepEqual(readers.sort(), ["getHqTemplate", "listHqTemplates"]);
  const page = readFileSync(join(ROOT, "src/app/hq/templates/page.tsx"), "utf8");
  const nf = page.indexOf("notFound()");
  assert.ok(nf > 0 && nf < page.indexOf("listHqTemplates()"), "관리자 아니면 목록 읽기 전 404");
});

// ── 재검수 보완(Master msg_53b767a7a594) ──
test("13. 같은 템플릿 id라도 revision이 바뀌면 체크표를 비우고 새 점검을 요구한다(화면·서버·DB)", () => {
  const all = { m375: true, d1280: true, identity: true, claims: true, contrast: true };
  const checked = { revision: 4, values: all };
  // 같은 판: 체크 유지 → 공개 가능
  assert.equal(readChecklist(freshChecks(checked, 4).values).complete, true);
  // 같은 id, 판만 바뀜(저장·반려 뒤 재검토): 예전 체크는 버리고 빈 체크표 → 공개 단추 꺼짐
  const moved = freshChecks(checked, 5);
  assert.deepEqual(moved, { revision: 5, values: {} });
  assert.equal(readChecklist(moved.values).complete, false);
  assert.equal(freshChecks(null, 1).revision, 1);
  // 저장된 점검표도 판이 다르면 무효(다시 공개 단추 숨김)
  assert.equal(checklistMatches({ ...all, revision: 4 }, 5), false);
  // 화면: 행 key에 revision이 들어가고, 체크 상태는 freshChecks를 거쳐서만 읽는다
  const ADMIN = readFileSync(join(ROOT, "src/app/hq/templates/hq-templates-admin.tsx"), "utf8");
  assert.match(ADMIN, /<Row key=\{`\$\{it\.id\}:\$\{it\.revision\}`\}/);
  assert.match(ADMIN, /const checks = freshChecks\(checkState, it\.revision\)\.values;/);
  assert.equal(/useState<Record<string, boolean>>/.test(ADMIN), false, "판 정보 없는 체크 상태 0");
  assert.match(ADMIN, /publishHqTemplateAction\(it\.id, list\.value, it\.revision\)/);
  // DB: 고치면 점검표 지우고 판 +1, 공개는 그 판일 때만
  assert.match(SQL, /checklist = null, revision = t\.revision \+ 1/);
  assert.match(SQL, /where id = p_id and status = 'review' and revision = p_revision;/);
  // 반려도 점검표를 지운다(반려 → 작성 → 재검토 때 빈 표에서 시작)
  assert.match(SQL, /set status = 'draft', reject_reason = v_reason, checklist = null/);
});

/** SQL 글에서 꺼낸 규칙으로 DB hq_template_check를 흉내(Postgres 없이 계약 대조용). 실제 DB와 같은 순서·조건 */
function dbCheckFromSql(sql) {
  const fn = sql.slice(sql.indexOf("create or replace function mall_builder_private.hq_template_check"));
  const body = fn.slice(0, fn.indexOf("\n$$;"));
  const parts = body.match(/foreach k in array array\[([^\]]+)\]/)[1].split(",").map((s) => s.trim().replace(/'/g, ""));
  const max = Number(body.match(/octet_length\(\(p_design -> k\)::text\) > (\d+)/)[1]);
  const blockKeys = body.match(/bk not in \(([^)]+)\)/)[1].split(",").map((s) => s.trim().replace(/'/g, ""));
  const dropped = body.match(/b ->> 'type' in \(([^)]+)\)/)[1].split(",").map((s) => s.trim().replace(/'/g, ""));
  const guards = [...body.matchAll(/v_txt (~\*?) '([^']+)' then raise exception/g)].map((m) => new RegExp(m[2], m[1] === "~*" ? "i" : ""));
  const obj = (v) => v && typeof v === "object" && !Array.isArray(v);
  return { parts, max, blockKeys, dropped, guards, check(design) {
    if (!obj(design)) return "모양";
    for (const k of parts) {
      if (!obj(design[k])) return `조각 ${k}`;
      if (Buffer.byteLength(jsonbText(design[k])) > max) return `크기 ${k}`; // DB: octet_length(jsonb::text)
    }
    if (Object.keys(design).length !== 7) return "조각 수";
    if (!Array.isArray(design.home.blocks)) return "블록 배열";
    if ("show_bank" in design.footer) return "계좌";
    const text = jsonbText(design);
    for (const g of guards) if (g.test(text)) return `흔적 ${g.source}`;
    for (const b of design.home.blocks) {
      if (!obj(b) || typeof b.id !== "string" || typeof b.type !== "string" || !obj(b.settings)) return "블록 모양";
      if (Object.keys(b).some((k) => !blockKeys.includes(k))) return "블록 칸";
      if (dropped.includes(b.type)) return "뺄 블록";
      if (b.type === "timesale" && b.settings.ends_at !== "") return "타임세일 날짜";
    }
    return null;
  } };
}

test("14. 저장 경계 계약 — 앱 verifyHqDesign과 DB 검사가 같은 규칙: 정상은 둘 다 통과·그대로 보존, 위반은 둘 다 거절", () => {
  const db = dbCheckFromSql(SQL);
  // 규칙 목록 자체가 같다
  assert.deepEqual(db.blockKeys, [...HQ_BLOCK_KEYS]);
  assert.deepEqual([...db.dropped].sort(), [...DROPPED_BLOCK_TYPES].sort());
  assert.deepEqual([...db.parts].sort(), [...DESIGN_KEYS].sort());
  assert.equal(db.max, MAX_PART_BYTES);
  assert.deepEqual(db.guards.map((r) => `${r.source}/${r.flags}`), HQ_TEXT_GUARDS.map((g) => `${g.re.source}/${g.re.flags}`));
  // jsonb::text 모양: 키 뒤 ": ", 항목 사이 ", "
  assert.equal(jsonbText({ a: 1, b: [1, "x"], c: { d: null } }), '{"a": 1, "b": [1, "x"], "c": {"d": null}}');

  // 정상: 등록표 전부 — 앱·DB 모두 통과, 검사 전후 값이 그대로(정상 데이터 보존)
  for (const l of LAYOUTS) {
    const d = clean(applyTemplate(l.id, undefined, { now: 0, storeName: "합성몰" })).value.design;
    const before = canonicalJson(d);
    assert.deepEqual(verifyHqDesign(d), [], `앱 ${l.id}`);
    assert.equal(db.check(d), null, `DB ${l.id}`);
    assert.equal(canonicalJson(d), before, `보존 ${l.id}`);
  }
  // 서버는 검사한 그 값을 그대로 저장 함수에 넘긴다(고쳐서 저장 0)
  assert.match(ACTIONS, /rpcSave\(null, k\.value, m\.value, r\.value\.design, storeId, c\.days\)/);
  assert.match(ACTIONS, /rpcSave\(id, row\.template_key, m\.value, row\.design, row\.source_store_id, c\.days\)/);

  // 위반: 앱과 DB가 둘 다 거절(어느 한쪽만 통과하는 경우 0)
  const base = clean(applyTemplate(LAYOUTS[0].id, undefined, { now: 0, storeName: "합성몰" })).value.design;
  const text = (s) => ({ id: "tx", type: "text", visible: true, settings: { text: s } });
  // 크기: JSON.stringify로는 한도 안, jsonb::text(공백 포함)로는 한도 밖이 되는 경계값
  const nearLimit = (d) => {
    const arr = Array.from({ length: 7500 }, () => 1); // JSON ≈ 2바이트×7500(한도 안), jsonb::text ≈ 3바이트×7500(한도 밖)
    d.theme.pad = arr;
    const over = Buffer.byteLength(jsonbText(d.theme)) - MAX_PART_BYTES;
    assert.ok(Buffer.byteLength(JSON.stringify(d.theme)) <= MAX_PART_BYTES && over > 0, "경계값 준비");
  };
  const cases = {
    "블록 settings 없음": (d) => d.home.blocks.push({ id: "a", type: "text", visible: true }),
    "블록 id 숫자": (d) => d.home.blocks.push({ id: 7, type: "text", visible: true, settings: {} }),
    "블록 모르는 칸": (d) => d.home.blocks.push({ ...text("x"), extra: 1 }),
    "블록이 배열": (d) => d.home.blocks.push([]),
    "뺄 블록 video": (d) => d.home.blocks.push({ id: "v", type: "video", visible: true, settings: {} }),
    "html 블록": (d) => d.home.blocks.push({ id: "h", type: "html", visible: true, settings: { html: "x" } }),
    "타임세일 날짜": (d) => d.home.blocks.push({ id: "t", type: "timesale", visible: true, settings: { title: "a", subtitle: "", ends_at: "2026-12-01T00:00:00.000Z", source: "new", category_id: "", product_ids: [], columns: 4, limit: 4 } }),
    "글 속 그림 주소": (d) => d.home.blocks.push(text("https://x.supabase.co/storage/v1/object/public/a.png")),
    "글 속 data:image": (d) => d.home.blocks.push(text("data:image/png;base64,AAAA")),
    "상품 고른 칸": (d) => d.home.blocks.push({ id: "p", type: "products", visible: true, settings: { title: "a", source: "pick", product_ids: ["p1"], category_id: "", columns: 4, limit: 4 } }),
    "계좌 표시": (d) => { d.footer.show_bank = true; },
    "조각 빠짐": (d) => { delete d.list; },
    "모르는 조각": (d) => { d.extra = {}; },
    "크기 경계(jsonb 공백)": nearLimit,
  };
  for (const [name, fn] of Object.entries(cases)) {
    const d = structuredClone(base);
    fn(d);
    const app = verifyHqDesign(d);
    assert.ok(app.length > 0, `앱이 거절: ${name}`);
    assert.notEqual(db.check(d), null, `DB가 거절: ${name}`);
  }
  // 크기 경계는 「크기 때문에」 둘 다 거절하는지 따로(다른 사유로 우연히 걸린 것이 아님)
  const big = structuredClone(base);
  nearLimit(big);
  assert.ok(verifyHqDesign(big).includes("조각 크기 theme"), "앱: jsonb 잣대 크기 거절");
  assert.equal(db.check(big), "크기 theme", "DB: 크기 거절");
});

// ── 3차 보완(Master msg_5bc16d58de05): 승인된 중첩 구조를 저장 경계가 스스로 확인 ──
/** SQL hq_template_shape() 본문의 JSON 글 */
const sqlShape = (sql) => JSON.parse(sql.slice(sql.indexOf("$shape$") + 7, sql.lastIndexOf("$shape$")));
/** SQL hq_template_structure()를 같은 순서로 흉내(표는 SQL 글에서). 첫 문제 사유, 없으면 null */
function dbStructure(design, table) {
  const sh = table.shape, va = table.values;
  const typ = (x) => (x === null ? "null" : Array.isArray(x) ? "array" : typeof x);
  const shape = (v, spec, path) => { // hq_shape
    if (typ(v) !== "object") return `구조 ${path}: 객체가 아님`;
    const all = { ...(spec.req ?? {}), ...(spec.opt ?? {}) };
    for (const k of Object.keys(v)) if (!(k in all)) return `구조 ${path}: 허용되지 않은 칸 ${k}`;
    for (const k of Object.keys(spec.req ?? {})) if (!(k in v)) return `구조 ${path}: 빠진 칸 ${k}`;
    for (const [k, t] of Object.entries(all)) if (k in v && typ(v[k]) !== t) return `구조 ${path}.${k}: ${t}가 아님`;
    return null;
  };
  let p;
  const hex = (s) => /^#[0-9a-f]{6}$/.test(s);
  const th = design.theme, h = design.header, f = design.footer, l = design.list, dt = design.detail, hm = design.home;
  if ((p = shape(th, sh.theme, "theme"))) return p;
  if (!hex(th.primary) || !hex(th.bg)) return "값 theme 색";
  for (const k of ["radius", "button", "image_ratio", "mode"]) if (!va[k].includes(th[k])) return `값 theme.${k}`;
  if ((p = shape(h, sh.header, "header"))) return p;
  if ((p = shape(h.band, sh.band, "header.band"))) return p;
  if (h.logo !== "" || h.logo_footer !== "" || h.logo_page !== "") return "값 header 로고는 빈칸";
  if (!va.search.includes(h.search)) return "값 header.search";
  for (const [i, x] of h.menu.entries()) {
    if ((p = shape(x, sh.menu_item, `header.menu[${i}]`))) return p;
    for (const [j, c] of x.children.entries()) if ((p = shape(c, sh.link, `header.menu[${i}].children[${j}]`))) return p;
  }
  if ((p = shape(f, sh.footer, "footer"))) return p;
  if (f.note !== "") return "값 footer.note는 빈칸";
  for (const [i, x] of f.columns.entries()) {
    if ((p = shape(x, sh.footer_column, `footer.columns[${i}]`))) return p;
    for (const [j, c] of x.links.entries()) if ((p = shape(c, sh.link, `footer.columns[${i}].links[${j}]`))) return p;
  }
  if ((p = shape(design.popup, sh.popup, "popup"))) return p;
  if (design.popup.items.length) return "값 popup.items는 빈 배열";
  { const x = design.popup.hide_days; if (x !== Math.trunc(x) || x < va.hide_days.min || x > va.hide_days.max) return "값 popup.hide_days(1~30 정수)"; }
  if ((p = shape(l, sh.list, "list"))) return p;
  if (!va.sort.includes(l.sort)) return "값 list.sort";
  if (l.overrides.length) return "값 list.overrides는 빈 배열";
  if ("card" in l && (p = shape(l.card, sh.card, "list.card"))) return p;
  if ((p = shape(dt, sh.detail, "detail"))) return p;
  if (dt.top_images.length || dt.bottom_images.length) return "값 detail 그림은 빈 배열";
  if ((p = shape(hm, sh.home, "home"))) return p;
  if (hm.schema_version !== va.schema_version) return "값 home.schema_version";
  for (const [i, x] of hm.blocks.entries()) {
    if ((p = shape(x, sh.block, `home.blocks[${i}]`))) return p;
    if (!va.block_types.includes(x.type)) return `값 home.blocks[${i}].type`;
    if ("style" in x && (p = shape(x.style, sh.style, `home.blocks[${i}].style`))) return p;
    const y = x.settings;
    if ((p = shape(y, sh[`settings_${x.type}`], `home.blocks[${i}].settings`))) return p;
    if ("card" in y && (p = shape(y.card, sh.card, `home.blocks[${i}].settings.card`))) return p;
    if (x.type === "topbar") for (const [j, it] of y.items.entries()) if ((p = shape(it, sh.topbar_item, `home.blocks[${i}].settings.items[${j}]`))) return p;
    const notNew = (s) => s.source !== "new" || s.category_id !== "" || s.product_ids.length !== 0;
    if (x.type === "tabs") for (const [j, t] of y.tabs.entries()) {
      if ((p = shape(t, sh.tab, `home.blocks[${i}].settings.tabs[${j}]`))) return p;
      if (notNew(t)) return `값 home.blocks[${i}].settings.tabs[${j}]: 상품 출처는 신상품만`;
    }
    if (["showcase", "timesale", "hero"].includes(x.type) && notNew(y)) return `값 home.blocks[${i}].settings: 상품 출처는 신상품만`;
    if (x.type === "hero") {
      if ((p = shape(y.button, sh.link, `home.blocks[${i}].settings.button`))) return p;
      if ((p = shape(y.button2, sh.link, `home.blocks[${i}].settings.button2`))) return p;
    }
  }
  return null;
}

test("15. 승인된 중첩 구조 — 앱 표·DB 표·앱 타입이 같고, 정상 39종·옛 저장 모양은 보존, 중첩 위반은 앱·DB 둘 다 거절", () => {
  // (가) DB 표 = 앱 표(글자 그대로)
  const table = sqlShape(SQL);
  assert.deepEqual(table, JSON.parse(JSON.stringify({ shape: HQ_SHAPE, values: HQ_VALUES })));
  // (나) 앱 표 = 기존 앱 구조 계약(theme.ts·frame.ts·pages.ts·blocks.ts 상수)
  assert.deepEqual(HQ_VALUES.radius, [...RADII]);
  assert.deepEqual(HQ_VALUES.button, [...BUTTONS]);
  assert.deepEqual(HQ_VALUES.image_ratio, [...IMAGE_RATIOS]);
  assert.deepEqual(HQ_VALUES.mode, [...MODES]);
  assert.deepEqual(HQ_VALUES.sort, [...LIST_SORTS]);
  assert.equal(HQ_VALUES.schema_version, SCHEMA_VERSION);
  assert.deepEqual(HQ_VALUES.block_types, BLOCK_TYPES.filter((t) => !DROPPED_BLOCK_TYPES.includes(t)));
  for (const s of HQ_VALUES.search) assert.equal(readHeader({ search: s }).search, s);
  assert.notEqual(readHeader({ search: "zz" }).search, "zz");
  const keys = (spec) => Object.keys({ ...(spec.req ?? {}), ...(spec.opt ?? {}) }).sort();
  assert.deepEqual(keys(HQ_SHAPE.theme), Object.keys(DEFAULT_THEME).sort());
  assert.deepEqual(keys(HQ_SHAPE.header), Object.keys(DEFAULT_HEADER).sort());
  assert.deepEqual(keys(HQ_SHAPE.band), Object.keys(DEFAULT_HEADER.band).sort());
  assert.deepEqual(keys(HQ_SHAPE.footer), Object.keys(DEFAULT_FOOTER).filter((k) => k !== "show_bank").sort());
  assert.deepEqual(keys(HQ_SHAPE.popup), Object.keys(DEFAULT_POPUP).sort());
  assert.deepEqual(keys(HQ_SHAPE.detail), Object.keys(DEFAULT_DETAIL).sort());
  assert.ok(Object.keys(DEFAULT_LIST).every((k) => k in HQ_SHAPE.list.req), "목록 기본 칸은 모두 필수");
  // DB 검사 함수가 구조 함수를 부르고(타임세일 일수 검사 전), 구조 함수 셋은 외부 실행 불가
  const chk = SQL.slice(SQL.indexOf("create or replace function mall_builder_private.hq_template_check"));
  assert.ok(chk.indexOf("perform mall_builder_private.hq_template_structure(p_design);") > 0);
  assert.ok(chk.indexOf("perform mall_builder_private.hq_template_structure(p_design);") < chk.indexOf("타임세일 상대 일수"));
  for (const fn of ["hq_template_shape()", "hq_shape(jsonb, jsonb, text)", "hq_template_structure(jsonb)"])
    assert.ok(SQL.includes(`revoke all on function mall_builder_private.${fn} from public, anon, authenticated;`), fn);
  // SQL 판정 줄(흉내 dbStructure가 옮긴 규칙)이 SQL 글에 그대로 있다 — 한 줄이라도 지우면 실패
  const st = SQL.slice(SQL.indexOf("create or replace function mall_builder_private.hq_template_structure"));
  const body = st.slice(0, st.indexOf("\n$$;"));
  const shp = SQL.slice(SQL.indexOf("create or replace function mall_builder_private.hq_shape("));
  for (const line of [
    "if not (v_all ? k) then return", "if not (p_v ? k) then return", "jsonb_typeof(p_v -> k) <> t then return",
  ]) assert.ok(shp.slice(0, shp.indexOf("\n$$;")).includes(line), `hq_shape: ${line}`);
  const shapeCalls = [...body.matchAll(/hq_shape\([^,]+, sh -> (?:'(\w+)'|\('settings_' \|\| v_type\))/g)].map((m) => m[1] ?? "settings_*");
  assert.deepEqual(shapeCalls, ["theme", "header", "band", "menu_item", "link", "footer", "footer_column", "link", "popup", "list", "card", "detail", "home", "block", "style", "settings_*", "card", "topbar_item", "tab", "link", "link"]);
  for (const line of [
    "th ->> 'primary' !~ '^#[0-9a-f]{6}$' or th ->> 'bg' !~ '^#[0-9a-f]{6}$'",
    "(va -> 'radius') ? (th ->> 'radius')", "(va -> 'button') ? (th ->> 'button')", "(va -> 'image_ratio') ? (th ->> 'image_ratio')", "(va -> 'mode') ? (th ->> 'mode')",
    "h ->> 'logo' <> '' or h ->> 'logo_footer' <> '' or h ->> 'logo_page' <> ''", "(va -> 'search') ? (h ->> 'search')",
    "f ->> 'note' <> ''", "jsonb_array_length(p_design -> 'popup' -> 'items') <> 0",
    "x := p_design -> 'popup' -> 'hide_days';",
    "(x)::numeric <> trunc((x)::numeric) or (x)::numeric < (va -> 'hide_days' ->> 'min')::numeric or (x)::numeric > (va -> 'hide_days' ->> 'max')::numeric then\n    raise exception '값 popup.hide_days(1~30 정수)';\n  end if;", "(va -> 'sort') ? (l ->> 'sort')",
    "jsonb_array_length(l -> 'overrides') <> 0", "jsonb_array_length(dt -> 'top_images') <> 0 or jsonb_array_length(dt -> 'bottom_images') <> 0",
    "(hm -> 'schema_version') is distinct from (va -> 'schema_version')", "(va -> 'block_types') ? v_type",
    "v_type in ('showcase', 'timesale', 'hero')", "(y ->> 'source') is distinct from 'new' or (y ->> 'category_id') is distinct from '' or jsonb_array_length(y -> 'product_ids') <> 0",
    "(y -> 'tabs' -> j ->> 'source') is distinct from 'new'",
  ]) assert.ok(body.includes(line), `hq_template_structure: ${line}`);

  // 앱 저장 전 검사(verifyHqDesign)가 구조 표 검사를 직접 부른다(read* 왕복 비교에만 기대지 않음)
  const RULES = readFileSync(join(ROOT, "src/lib/builder/hq-admin-rules.ts"), "utf8");
  const vfy = RULES.slice(RULES.indexOf("export function verifyHqDesign"));
  assert.ok(vfy.slice(0, vfy.indexOf("\n}\n")).includes("problems.push(...hqShapeProblems(d));"), "verifyHqDesign → hqShapeProblems");
  // (다) 정상 보존: 39종 — 앱 구조 검사·DB 흉내 모두 통과, 값 그대로
  const designs = LAYOUTS.map((l) => clean(applyTemplate(l.id, undefined, { now: 0, storeName: "합성몰" })).value.design);
  for (const [i, d] of designs.entries()) {
    const before = canonicalJson(d);
    assert.deepEqual(hqShapeProblems(d), [], `앱 ${LAYOUTS[i].id}`);
    assert.equal(dbStructure(d, table), null, `DB ${LAYOUTS[i].id}`);
    assert.equal(canonicalJson(d), before);
  }
  // 옛 저장 모양(선택 칸 없음: style·card·skin·layout 등) — 버전 호환, 둘 다 통과
  const stripOpt = (d) => {
    const c = structuredClone(d);
    delete c.list.card;
    for (const b of c.home.blocks) {
      delete b.style;
      for (const k of Object.keys(HQ_SHAPE[`settings_${b.type}`].opt ?? {})) delete b.settings[k];
    }
    return c;
  };
  for (const d of designs) {
    const old = stripOpt(d);
    assert.deepEqual(hqShapeProblems(old), []);
    assert.equal(dbStructure(old, table), null);
  }

  // (라) 중첩 위반 — 앱·DB 둘 다 거절
  const withType = (type) => {
    const d = designs.find((x) => x.home.blocks.some((b) => b.type === type));
    assert.ok(d, `${type} 들어 있는 템플릿`);
    const c = structuredClone(d);
    return [c, c.home.blocks.find((b) => b.type === type)];
  };
  const any = () => structuredClone(designs[0]);
  const blk = () => { const d = any(); d.home.blocks.push({ id: "n1", type: "notice", visible: true, settings: { title: "공지", count: 3 } }); return [d, d.home.blocks.at(-1)]; };
  const cases = {
    "theme 모르는 칸": () => { const d = any(); d.theme.font = "x"; return d; },
    "theme.radius 값": () => { const d = any(); d.theme.radius = "huge"; return d; },
    "theme 색 형식": () => { const d = any(); d.theme.primary = "red"; return d; },
    "theme.mode 숫자": () => { const d = any(); d.theme.mode = 1; return d; },
    "header.band 칸 빠짐": () => { const d = any(); delete d.header.band.link; return d; },
    "header 로고 남음": () => { const d = any(); d.header.logo = "logo.png"; return d; },
    "header.search 값": () => { const d = any(); d.header.search = "big"; return d; },
    "메뉴 하위 모르는 칸": () => { const d = any(); d.header.menu = [{ label: "a", link: "/", children: [{ label: "b", link: "/", x: 1 }] }]; return d; },
    "메뉴 children 문자열": () => { const d = any(); d.header.menu = [{ label: "a", link: "/", children: "b" }]; return d; },
    "바닥글 링크 null": () => { const d = any(); d.footer.columns = [{ title: "a", links: [{ label: null, link: "/" }] }]; return d; },
    "바닥글 안내 문구": () => { const d = any(); d.footer.note = "사업자"; return d; },
    "팝업 그림": () => { const d = any(); d.popup.items = [{ image: "", link: "" }]; return d; },
    "popup.hide_days 글": () => { const d = any(); d.popup.hide_days = "1"; return d; },
    "목록 카테고리별 설정": () => { const d = any(); d.list.overrides = [{ category_id: "" }]; return d; },
    "목록 배너 칸": () => { const d = any(); d.list.banner = { image: "", link: "" }; return d; },
    "list.card 모르는 칸": () => { const d = any(); d.list.card = { zoom: true }; return d; },
    "list.sort 값": () => { const d = any(); d.list.sort = "random"; return d; },
    "상세 그림": () => { const d = any(); d.detail.top_images = [{ image: "", link: "" }]; return d; },
    "home 판 2": () => { const d = any(); d.home.schema_version = 2; return d; },
    "home 모르는 칸": () => { const d = any(); d.home.layout = "x"; return d; },
    "블록 visible 빠짐": () => { const [d, b] = blk(); delete b.visible; return d; },
    "블록 style 모르는 칸": () => { const [d, b] = blk(); b.style = { shadow: 1 }; return d; },
    "블록 style 형식": () => { const [d, b] = blk(); b.style = { pad_top: "10" }; return d; },
    "settings 모르는 칸": () => { const [d, b] = blk(); b.settings.html = "x"; return d; },
    "settings 칸 빠짐": () => { const [d, b] = blk(); delete b.settings.count; return d; },
    "settings 형식": () => { const [d, b] = blk(); b.settings.count = "3"; return d; },
    "모르는 블록 종류": () => { const d = any(); d.home.blocks.push({ id: "z", type: "zzz", visible: true, settings: {} }); return d; },
    "showcase 카테고리 출처": () => { const [d, b] = withType("showcase"); b.settings.source = "category"; return d; },
    "showcase card 모르는 칸": () => { const [d, b] = withType("showcase"); b.settings.card = { big: true }; return d; },
    "tabs 탭 모르는 칸": () => { const [d, b] = withType("tabs"); b.settings.tabs[0].x = 1; return d; },
    "tabs 탭 직접 선택 출처": () => { const [d, b] = withType("tabs"); b.settings.tabs[0].source = "manual"; return d; },
    "hero 단추 칸 빠짐": () => { const [d, b] = withType("hero"); delete b.settings.button.link; return d; },
    "topbar 항목 모르는 칸": () => { const d = any(); d.home.blocks.push({ id: "tb", type: "topbar", visible: true, settings: { items: [{ text: "a", link: "", bg: "#000000", img: "x" }], rotate_sec: 3 } }); return d; },
  };
  for (const [name, make] of Object.entries(cases)) {
    const d = make();
    assert.ok(hqShapeProblems(d).length > 0, `앱 구조 거절: ${name}`);
    assert.ok(verifyHqDesign(d).length > 0, `앱 저장 전 검사 거절: ${name}`);
    assert.notEqual(dbStructure(d, table), null, `DB 거절: ${name}`);
  }
});

test("16. 팝업 숨김 일수 — 기존 앱 readPopup의 정수 1~30을 앱·DB 저장 경계가 같게 지킨다(정상 경계 보존·경계 밖 거절)", () => {
  const table = sqlShape(SQL);
  assert.deepEqual(table.values.hide_days, { min: 1, max: 30 });
  assert.deepEqual(HQ_VALUES.hide_days, { min: 1, max: 30 });
  const base = clean(applyTemplate(LAYOUTS[0].id, undefined, { now: 0, storeName: "합성몰" })).value.design;
  const at = (v) => { const d = structuredClone(base); d.popup.hide_days = v; return d; };
  // 기존 앱 계약: readPopup이 그대로 두는 값 = 정수 1~30
  const keeps = (v) => readPopup({ items: [], hide_days: v }).hide_days === v;
  // 정상 경계: 1·2·29·30, JSON 1.0(= JS 1) — 앱 readPopup 보존, 앱 검사·DB 흉내 통과, 값 그대로
  for (const v of [1, 2, 15, 29, 30, JSON.parse("1.0"), JSON.parse("3e1")]) {
    assert.equal(keeps(v), true, `readPopup 보존 ${v}`);
    const d = at(v);
    assert.deepEqual(hqShapeProblems(d), [], `앱 구조 ${v}`);
    assert.deepEqual(verifyHqDesign(d), [], `앱 저장 전 ${v}`);
    assert.equal(dbStructure(d, table), null, `DB ${v}`);
    assert.equal(d.popup.hide_days, v);
  }
  // 경계 밖: 0·31·-1·1.5·29.999·1e9 — readPopup은 1로 바꾸는 값. 저장 경계는 바꾸지 않고 앱·DB 둘 다 거절
  for (const v of [0, 31, -1, 1.5, 29.999, 1e9]) {
    assert.equal(keeps(v), false, `readPopup 바꿈 ${v}`);
    const d = at(v);
    assert.ok(hqShapeProblems(d).includes("값 popup.hide_days(1~30 정수)"), `앱 구조 ${v}`);
    assert.ok(verifyHqDesign(d).length > 0, `앱 저장 전 ${v}`);
    assert.equal(dbStructure(d, table), "값 popup.hide_days(1~30 정수)", `DB ${v}`);
  }
  // 형식이 다른 값(글 "7"·null·불리언)은 범위 검사 전에 형식 검사가 둘 다 거절
  for (const v of ["7", null, true]) {
    const d = at(v);
    assert.ok(hqShapeProblems(d).some((p) => p.startsWith("구조 popup.hide_days")), `앱 형식 ${v}`);
    assert.match(String(dbStructure(d, table)), /^구조 popup\.hide_days/, `DB 형식 ${v}`);
  }
  // 등록표 39종의 값은 모두 경계 안(정상 데이터 보존)
  for (const l of LAYOUTS) {
    const v = clean(applyTemplate(l.id, undefined, { now: 0, storeName: "합성몰" })).value.design.popup.hide_days;
    assert.ok(Number.isInteger(v) && v >= 1 && v <= 30, `${l.id} ${v}`);
  }
});
