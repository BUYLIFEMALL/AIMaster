import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { HQ_OPEN_MESSAGE, galleryHqCards, openHqTemplate, pickLatest, validHqRows } from "../src/lib/builder/hq-open.ts";
import { toHqTemplate } from "../src/lib/builder/hq-templates.ts";
import { COLOR_PRESETS, LAYOUTS, applyTemplate } from "../src/lib/builder/templates.ts";

// E12 화면 연결 후보 — 본사 공개판을 갤러리·편집기에 잇는 순수 로직(합성 입력만, DB·Next·화면 실행 0)
// Master msg_4492da284651 · msg_2ac44f5a3e63: 0083 못 읽음·권한 없음·없는/철회 후보·다른 몰 자료·기간/색 정책·등록표 보존
const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, "..", p), "utf8");
const GALLERY_PAGE = read("src/app/s/[store]/admin/design/templates/page.tsx");
const EDITOR_PAGE = read("src/app/s/[store]/admin/design/page.tsx");

const SRC = "11111111-2222-4333-8444-000000000001";
const ID1 = "aaaaaaaa-0000-4000-8000-000000000001";
const ID2 = "aaaaaaaa-0000-4000-8000-000000000002";
const DAY = 86400000;
const NOW = Date.parse("2026-11-28T00:00:00Z");
const ctx = { now: NOW, storeName: "대상몰", storeSlug: "target-mall", showBank: false };
const CODE_IDS = LAYOUTS.map((l) => l.id);

// 타임세일 블록이 있는 등록표 레이아웃 → 본사 판(정상 변환 경로 그대로)
const withSale = LAYOUTS.find((l) => applyTemplate(l.id, undefined, { now: 0, storeName: "x" }).home.blocks.some((b) => b.type === "timesale"));
const hqFrom = (layoutId) => {
  const r = toHqTemplate({ source: { storeId: SRC, storeName: "원본몰", storeSlug: "source-mall" }, isHqAdmin: true, allowedSourceIds: [SRC], capturedAt: 0, snapshot: applyTemplate(layoutId, undefined, { now: 0, storeName: "원본몰" }) });
  assert.equal(r.ok, true, layoutId);
  return r.value;
};
const T = hqFrom(withSale.id);
const saleIds = T.design.home.blocks.filter((b) => b.type === "timesale").map((b) => b.id);
const days = Object.fromEntries(saleIds.map((id, i) => [id, 3 + i]));
const row = (over = {}) => ({
  id: ID1, key: "spring-b2b", version: 1, status: "published", name: "본사 봄 도매", description: "합성", industries: ["b2b"], moods: ["깔끔"],
  default_color: "navy", colorPicker: true, design: structuredClone(T.design), timesaleDays: { ...days }, published_at: "2026-11-28T01:00:00Z", ...over,
});
const open = (raw, key = "spring-b2b", color) => openHqTemplate(raw, key, color, ctx, CODE_IDS);

test("1. 0083을 못 읽음(RPC 오류·null·모양 틀림) → unavailable, 권한 없음·공개분 없음([]) → none — 기존 흐름 유지", () => {
  for (const raw of [null, undefined, "x", 1, { rows: [] }]) assert.deepEqual(open(raw), { ok: false, reason: "unavailable" });
  assert.deepEqual(open([]), { ok: false, reason: "none" });
  assert.deepEqual(galleryHqCards(null, LAYOUTS), []); // 갤러리는 본사 칸 없음 → HqRecommended null
  assert.deepEqual(galleryHqCards([], LAYOUTS), []);
  for (const r of Object.keys(HQ_OPEN_MESSAGE)) assert.match(HQ_OPEN_MESSAGE[r], /지금 디자인을 그대로 열었습니다/);
});

test("2. 없는 key·철회본만·공개 전 상태만 → none/invalid, 다른 key의 공개판은 쓰지 않음", () => {
  assert.equal(open([row({ key: "other-key" })]).reason, "none");
  for (const status of ["withdrawn", "review", "draft", "rejected"]) assert.deepEqual(open([row({ status })]), { ok: false, reason: "none" }, status);
  assert.equal(open([row({ version: "1" })]).reason, "invalid"); // 공개 행인데 칸이 틀림 → invalid
  // 철회본 + 공개본 → 공개본만
  const r = open([row({ status: "withdrawn", version: 9, id: ID2 }), row()]);
  assert.equal(r.ok, true);
  assert.equal(r.id, ID1);
  assert.equal(r.version, 1);
});

test("3. 판 고르기 — 갤러리와 같은 규칙(큰 판, 같은 판이면 나중 공개). 기간은 고른 그 행(id·판)의 것만", () => {
  const sid = saleIds[0];
  const v1 = row({ version: 1, timesaleDays: { ...days, [sid]: 2 } });
  const v2 = row({ id: ID2, version: 2, timesaleDays: { ...days, [sid]: 9 }, published_at: "2026-11-27T00:00:00Z" });
  const r = open([v1, v2]);
  assert.equal(r.ok, true);
  assert.equal(r.id, ID2);
  const b = r.design.home.blocks.find((x) => x.id === sid);
  assert.equal(b.settings.ends_at, new Date(NOW + 9 * DAY).toISOString());
  // 갤러리 카드도 같은 key 하나(같은 판 선택)
  const cards = galleryHqCards([v1, v2], LAYOUTS);
  assert.deepEqual(cards.map((c) => c.id), ["hq-spring-b2b"]);
  // 같은 판 두 행 → 나중 공개분의 id·기간
  const later = row({ id: ID2, timesaleDays: { ...days, [sid]: 5 }, published_at: "2026-11-28T02:00:00Z" });
  const r2 = open([row(), later]);
  assert.equal(r2.id, ID2);
  assert.equal(r2.design.home.blocks.find((x) => x.id === sid).settings.ends_at, new Date(NOW + 5 * DAY).toISOString());
});

test("4. 판매 기간 — 각 타임세일 블록에 그 행의 일수 적용, 틀린 기간이면 열지 않음(기본 7일로 덮지 않음)", () => {
  assert.ok(saleIds.length >= 1, withSale.id);
  const r = open([row()]);
  assert.equal(r.ok, true);
  for (const id of saleIds) assert.equal(r.design.home.blocks.find((b) => b.id === id).settings.ends_at, new Date(NOW + days[id] * DAY).toISOString(), id);
  const sid = saleIds[0];
  for (const bad of [{ ...days, [sid]: 0 }, { ...days, [sid]: 1.5 }, { ...days, [sid]: "3" }, { ...days, zzz: 3 }, [], "x"]) {
    assert.deepEqual(open([row({ timesaleDays: bad })]), { ok: false, reason: "invalid" }, JSON.stringify(bad));
  }
});

test("5. 다른 몰·비공개 자료 — 원본 몰 흔적·그림·모르는 칸이 남은 판은 열지 않음, 대상 몰 이름·주소만 채움", () => {
  const d1 = structuredClone(T.design);
  d1.header.logo_url = "https://cdn.example.com/source-mall/logo.png";
  assert.equal(open([row({ design: d1 })]).ok, false);
  const d2 = structuredClone(T.design);
  d2.footer.note = "원본몰 대표 홍길동 010-1234-5678";
  assert.equal(open([row({ design: d2 })]).ok, false);
  const d3 = structuredClone(T.design);
  d3.theme.secret = "x";
  assert.deepEqual(open([row({ design: d3 })]), { ok: false, reason: "invalid" });
  for (const id of ["", "1", "not-a-uuid", 5, null]) assert.deepEqual(open([row({ id })]), { ok: false, reason: "invalid" }, String(id));
  const r = open([row()]);
  const text = JSON.stringify(r.design);
  assert.doesNotMatch(text, /원본몰|source-mall|\{\{store(Name|Slug)\}\}/);
  assert.equal(r.design.footer.show_bank, false); // 계좌 표시 = 대상 몰 값(템플릿 값 무시)
  assert.equal(openHqTemplate([row()], "spring-b2b", null, { ...ctx, showBank: true }, CODE_IDS).design.footer.show_bank, true);
});

test("6. 색 정책 — 색 고르기 켬: 주소 색 > 판 기본 색, 모르는 색은 기본 색. 끔: 주소 색 무시(원본 색)", () => {
  const navy = COLOR_PRESETS.find((c) => c.id === "navy");
  const other = COLOR_PRESETS.find((c) => c.id !== "navy");
  const a = open([row()], "spring-b2b", other.id);
  assert.equal(a.design.theme.primary, other.primary);
  assert.equal(a.colorName, other.name);
  const b = open([row()], "spring-b2b", "no-such-color");
  assert.equal(b.design.theme.primary, navy.primary);
  const c = open([row()], "spring-b2b", undefined);
  assert.equal(c.design.theme.primary, navy.primary);
  const off = open([row({ colorPicker: false })], "spring-b2b", other.id);
  assert.equal(off.design.theme.primary, T.design.theme.primary);
  assert.equal(off.colorName, "원본 색");
  assert.equal(open([row({ colorPicker: "true" })]).ok, false); // 실제 boolean만
});

test("7. 등록표 보존 — 39종 id와 겹치는 hq- key는 열지 않고, 갤러리 카드에도 등록표는 섞지 않음", () => {
  assert.ok(LAYOUTS.length >= 33);
  const clash = CODE_IDS.find((id) => id.startsWith("hq-"));
  if (clash) assert.equal(open([row({ key: clash.slice(3) })], clash.slice(3)).reason, "none");
  assert.equal(openHqTemplate([row()], "spring-b2b", null, ctx, ["hq-spring-b2b"]).reason, "none");
  const cards = galleryHqCards([row()], LAYOUTS);
  assert.ok(cards.every((c) => c.hq === true));
  assert.deepEqual(cards.map((c) => c.id), ["hq-spring-b2b"]);
  // 등록표 템플릿 자체는 그대로 열린다(applyTemplate 경로 불변)
  for (const l of LAYOUTS) assert.ok(applyTemplate(l.id, undefined, { now: NOW, storeName: "대상몰" }), l.id);
});

test("8. 화면 연결 — 갤러리: 직원 확인 뒤 한 번 읽고 기존 갤러리 그대로 + 본사 칸", () => {
  const staff = GALLERY_PAGE.indexOf("if (!staff) return <NoPermission />;");
  const call = GALLERY_PAGE.indexOf('.rpc("mall_builder_hq_templates_published")');
  assert.ok(staff > 0 && call > staff, "권한 확인 뒤 읽기");
  assert.equal(GALLERY_PAGE.split(".rpc(").length - 1, 1, "한 번만");
  assert.doesNotMatch(GALLERY_PAGE, /getPublishedHqRows\(|from "@\/lib\/builder\/hq-store"/); // 축약 결과(기간 칸 없음)는 쓰지 않는다
  assert.match(GALLERY_PAGE, /hqRaw = error \? null : data;/);
  assert.match(GALLERY_PAGE, /const hqCards = galleryHqCards\(hqRaw, layouts\);/);
  assert.match(GALLERY_PAGE, /<TemplateGallery\s+slug=\{store\.slug\}\s+layouts=\{layouts\}\s+colors=\{COLOR_PRESETS\}/);
  assert.ok(GALLERY_PAGE.indexOf("<TemplateGallery") < GALLERY_PAGE.indexOf("<HqRecommended"), "기존 갤러리가 먼저");
  assert.match(GALLERY_PAGE, /레이아웃 \{LAYOUTS\.length\}종/);
});

test("9. 화면 연결 — 편집기: hq-만 본사 분기, 직원 확인 뒤 RPC 한 번, 실패면 초안 그대로 + 안내", () => {
  const staff = EDITOR_PAGE.indexOf("if (!staff) return <NoPermission />;");
  const rpc = EDITOR_PAGE.indexOf('.rpc("mall_builder_hq_templates_published")');
  assert.ok(staff > 0 && rpc > staff, "권한 확인 뒤 호출");
  assert.equal(EDITOR_PAGE.split(".rpc(").length - 1, 1, "RPC 한 번");
  assert.match(EDITOR_PAGE, /if \(hqParam\?\.kind === "hq"\) \{/);
  assert.match(EDITOR_PAGE, /raw = error \? null : data;/);
  assert.match(EDITOR_PAGE, /showBank: initialFrame\.footer\.show_bank/);
  // hq- 주소는 등록표 적용을 타지 않고, 실패면 tpl=null → 기존 초안(initial = home.draft)
  assert.match(EDITOR_PAGE, /const tpl = hq \? \(hq\.ok \? hq\.design : null\) : template \? applyTemplate\(template, color, \{ now: Date\.now\(\), storeName: store\.name \}\) : null;/);
  assert.match(EDITOR_PAGE, /initial=\{tpl \? tpl\.home : home\.draft\}/);
  assert.match(EDITOR_PAGE, /\{hq && !hq\.ok && \(/);
  assert.match(EDITOR_PAGE, /HQ_OPEN_MESSAGE\[hq\.reason\]/);
});

// 갤러리 카드 ↔ 편집기 열기 일치 — 목록에 보인 key는 열리고(같은 판), 안 보인 key는 열리지 않는다
const parity = (raw, keys) => {
  const cards = new Set(galleryHqCards(raw, LAYOUTS).map((c) => c.id));
  const valid = validHqRows(raw, CODE_IDS) ?? [];
  for (const k of keys) {
    const r = open(raw, k);
    assert.equal(cards.has(`hq-${k}`), r.ok, `${k}: 카드 ${cards.has(`hq-${k}`)} / 열기 ${r.ok}`);
    if (r.ok) assert.equal(r.id, pickLatest(valid, k).id, k);
  }
};

test("10. 반례(msg_b0fa42706767) — 최신 행이 틀리면 두 화면 모두 유효한 공개 구판, 유효 판 0이면 카드 없음·열기 invalid", () => {
  const sid = saleIds[0];
  const old = row({ id: ID1, version: 1, published_at: "2026-11-27T00:00:00Z" });
  // (1) 최신 행 timesaleDays 0 + 유효 구판
  const bad1 = row({ id: ID2, version: 2, timesaleDays: { ...days, [sid]: 0 }, published_at: "2026-11-28T05:00:00Z" });
  // (2) 최신 행 footer.show_bank 남음 + 유효 구판
  const d = structuredClone(T.design); d.footer.show_bank = true;
  const bad2 = row({ id: ID2, version: 2, design: d, published_at: "2026-11-28T05:00:00Z" });
  for (const raw of [[old, bad1], [bad1, old], [old, bad2], [bad2, old]]) {
    const r = open(raw);
    assert.equal(r.ok, true);
    assert.equal(r.id, ID1);
    assert.equal(r.version, 1);
    assert.equal(r.design.home.blocks.find((b) => b.id === sid).settings.ends_at, new Date(NOW + days[sid] * DAY).toISOString()); // 구판 자기 기간
    assert.equal(r.design.footer.show_bank, false); // 대상 몰 계좌 값
    assert.deepEqual(galleryHqCards(raw, LAYOUTS).map((c) => c.id), ["hq-spring-b2b"]);
    parity(raw, ["spring-b2b"]);
  }
  // 잘못된 단일 행 — 카드 0, 직접 링크는 invalid(안내 + 기존 초안)
  for (const bad of [bad1, bad2, row({ id: "x" }), row({ colorPicker: 1 }), row({ default_color: 5, industries: [] }), row({ timesaleDays: "x" })]) {
    assert.deepEqual(galleryHqCards([bad], LAYOUTS), []);
    assert.deepEqual(open([bad]), { ok: false, reason: "invalid" });
  }
  // 철회본만 → 카드 0, none
  assert.deepEqual(galleryHqCards([row({ status: "withdrawn" })], LAYOUTS), []);
  assert.deepEqual(open([row({ status: "withdrawn" })]), { ok: false, reason: "none" });
});

test("11. 일치 — 여러 key·판·오류 섞임에서도 목록에 보인 key = 열리는 key, 고른 판 id 같음", () => {
  const sid = saleIds[0];
  const d = structuredClone(T.design); d.header.logo_url = "https://cdn.example.com/x.png";
  const rows = [
    row({ key: "a", id: ID1, version: 1 }),
    row({ key: "a", id: ID2, version: 3, timesaleDays: { [sid]: 31 } }),
    row({ key: "b", id: ID2, version: 2, design: d }),
    row({ key: "c", id: ID1, version: 1, status: "withdrawn" }),
    row({ key: "d", id: ID1, version: 2, published_at: "2026-11-28T01:00:00Z" }),
    row({ key: "d", id: ID2, version: 2, published_at: "2026-11-28T03:00:00Z" }),
    row({ key: "e", id: "nope" }),
  ];
  parity(rows, ["a", "b", "c", "d", "e", "zz"]);
  assert.equal(open(rows, "a").id, ID1);
  assert.equal(open(rows, "d").id, ID2);
  assert.deepEqual(galleryHqCards(rows, LAYOUTS).map((c) => c.id).sort(), ["hq-a", "hq-d"]);
  assert.equal(validHqRows(null, CODE_IDS), null);
  assert.deepEqual(validHqRows([], CODE_IDS), []);
});
