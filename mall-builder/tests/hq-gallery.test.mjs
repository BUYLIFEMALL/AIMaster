import { test } from "node:test";
import assert from "node:assert/strict";
import { readHqGalleryRows, mergeGalleryCards, filterByIndustry, hqCardShape, parseTemplateParam, HQ_GALLERY_LIMIT } from "../src/lib/builder/hq-gallery.ts";
import { toHqTemplate } from "../src/lib/builder/hq-templates.ts";
import { LAYOUTS } from "../src/lib/builder/templates.ts";

// E12 갤러리 합치기 — 등록표 + 본사 공개 템플릿(합성 입력만, API·화면·DB 0)
// 플랜: docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §5-2 · Master B2B-IT12-E12-GALLERY-MERGE
const STORE = "11111111-2222-4333-8444-000000000001";
const source = { storeId: STORE, storeName: "합성몰", storeSlug: "synthetic-mall" };
const design = (theme = {}) =>
  toHqTemplate({
    source,
    isHqAdmin: true,
    allowedSourceIds: [STORE],
    capturedAt: 0,
    snapshot: { theme: { primary: "#334155", bg: "#f5f5f4", radius: "none", button: "flat", image_ratio: "4:5", mode: "dark", ...theme }, home: { schema_version: 1, blocks: [] } },
  }).value.design;
const row = (over = {}) => ({
  key: "hq-a", version: 1, status: "published", name: "본사 A", description: "설명", industries: ["b2b"], moods: ["깔끔"],
  default_color: "navy", colorPicker: true, design: design(), published_at: "2026-11-28T01:00:00Z", ...over,
});
// 등록표는 합성 3개 — 실제 LAYOUTS 개수·순서(맥미니 5차 미커밋 포함 여부)에 기대지 않는다
const CODE = [
  { id: "neo-modern", name: "네오 모던", description: "", industries: ["general"], moods: [], defaultColor: "blue", shape: { radius: "xl", button: "3d", image_ratio: "1:1" } },
  { id: "wholesale-catalog", name: "도매 카탈로그", description: "", industries: ["b2b"], moods: [], defaultColor: "navy", shape: { radius: "sm", button: "flat", image_ratio: "1:1" } },
  { id: "kids-toy", name: "키즈 토이", description: "", industries: ["kids"], moods: [], defaultColor: "orange", shape: { radius: "xl", button: "3d", image_ratio: "1:1", mode: "light" } },
];

test("1. 등록표만이면 받은 순서·개수 그대로(본사 칸 없음) — 기존 갤러리 순서 보존", () => {
  const cards = mergeGalleryCards(CODE, []);
  assert.deepEqual(cards.map((c) => c.id), CODE.map((c) => c.id));
  assert.equal(cards.some((c) => c.hq), false);
  assert.ok(cards.every((c) => c.colorPicker === true));
  // 실제 등록표도 순서 그대로 지나간다(어떤 개수든)
  assert.deepEqual(mergeGalleryCards(LAYOUTS, []).map((c) => c.id), LAYOUTS.map((l) => l.id));
});

test("2. 형식: 배열이 아니거나 칸이 틀린 행은 버리고, 남은 게 없으면 등록표만", () => {
  for (const bad of [null, undefined, "x", 1, { rows: [] }]) assert.deepEqual(readHqGalleryRows(bad), []);
  const rows = readHqGalleryRows([
    row(),
    row({ key: "Bad Key" }), row({ key: "../x" }), row({ version: 0 }), row({ version: "1.5" }),
    row({ name: "" }), row({ name: "가".repeat(31) }), row({ design: null }), row({ design: { theme: {} } }),
    row({ published_at: "어제" }), row({ industries: ["unknown"] }), row({ status: "draft" }), row({ status: "withdrawn" }),
    "문자열", null,
  ]);
  assert.deepEqual(rows.map((r) => r.key), ["hq-a"]);
  const r = rows[0];
  assert.deepEqual([r.defaultColor, r.colorPicker, typeof r.publishedAt], ["navy", true, "number"]);
  assert.equal(readHqGalleryRows([row({ default_color: "없는색" })])[0].defaultColor, null);
  assert.deepEqual(readHqGalleryRows([row({ industries: ["b2b", "b2b", "food", "kids", "beauty"], moods: ["a", "", "b".repeat(21), "c", "d", "e", "f", "g"] })])[0].industries, ["b2b", "food", "kids"]);
  assert.deepEqual(mergeGalleryCards(CODE, readHqGalleryRows("오류")).map((c) => c.id), CODE.map((c) => c.id));
});

test("3. 최신 판: 같은 key는 판이 가장 큰 것 하나, 같은 판이면 나중 공개분", () => {
  const rows = readHqGalleryRows([
    row({ key: "k", version: 1, name: "1판" }),
    row({ key: "k", version: 3, name: "3판" }),
    row({ key: "k", version: 2, name: "2판" }),
    row({ key: "j", version: 1, name: "j 앞", published_at: "2026-11-27T00:00:00Z" }),
    row({ key: "j", version: 1, name: "j 뒤", published_at: "2026-11-27T05:00:00Z" }),
  ]);
  const hq = mergeGalleryCards(CODE, rows).filter((c) => c.hq);
  assert.deepEqual(hq.map((c) => [c.id, c.name]), [["hq-k", "3판"], ["hq-j", "j 뒤"]]);
});

test("4. 충돌: 등록표 id와 겹치는 본사 카드는 버리고, 몰 자료가 남은 design도 버린다", () => {
  const dirty = design();
  dirty.header.logo = "https://xyz.supabase.co/storage/v1/object/public/a.png";
  const withBank = design();
  withBank.footer.show_bank = true;
  const rows = readHqGalleryRows([
    row({ key: "ok" }),
    row({ key: "neo-modern" }), // hq-neo-modern은 등록표 id(neo-modern)와 다름 → 남는다
    row({ key: "dirty", design: dirty }),
    row({ key: "bank", design: withBank }),
  ]);
  const code = [...CODE, { ...CODE[0], id: "hq-clash" }];
  const ids = mergeGalleryCards(code, [...rows, ...readHqGalleryRows([row({ key: "clash" })])]).map((c) => c.id);
  assert.deepEqual(ids.filter((i) => i.startsWith("hq-") && i !== "hq-clash"), ["hq-ok", "hq-neo-modern"]);
  assert.equal(ids.filter((i) => i === "hq-clash").length, 1); // 등록표 쪽 하나만
});

test("5. 등장 순서: 등록표 뒤에 최신 공개 순, 같은 시각이면 들어온 순서", () => {
  const rows = readHqGalleryRows([
    row({ key: "old", published_at: "2026-11-01T00:00:00Z" }),
    row({ key: "tie-b", published_at: "2026-11-20T00:00:00Z" }),
    row({ key: "new", published_at: "2026-11-28T00:00:00Z" }),
    row({ key: "tie-a", published_at: "2026-11-20T00:00:00Z" }),
  ]);
  const ids = mergeGalleryCards(CODE, rows).map((c) => c.id);
  assert.deepEqual(ids, [...CODE.map((c) => c.id), "hq-new", "hq-tie-b", "hq-tie-a", "hq-old"]);
});

test("6. 상한·카드 칸: 본사 카드는 최대 60개, 모양은 design.theme에서, 원본 색 유지면 색 고르기 끔", () => {
  const many = readHqGalleryRows(Array.from({ length: HQ_GALLERY_LIMIT + 5 }, (_, i) => row({ key: `k${i}`, published_at: 1_800_000_000_000 - i })));
  const hq = mergeGalleryCards(CODE, many).filter((c) => c.hq);
  assert.equal(hq.length, HQ_GALLERY_LIMIT);
  assert.equal(hq.at(-1).id, `hq-k${HQ_GALLERY_LIMIT - 1}`);
  const [card] = mergeGalleryCards([], readHqGalleryRows([row({ default_color: "", colorPicker: false })]));
  assert.deepEqual(card.shape, { radius: "none", button: "flat", image_ratio: "4:5", mode: "dark" });
  assert.deepEqual([card.hq, card.colorPicker, card.defaultColor], [true, false, ""]);
  assert.deepEqual(hqCardShape({ theme: { radius: "??", image_ratio: 3 } }), { radius: "xl", button: "3d", image_ratio: "1:1", mode: "light" });
  assert.deepEqual(hqCardShape(null), { radius: "xl", button: "3d", image_ratio: "1:1", mode: "light" });
});

test("7. 업종 거르기: 등록표 layoutsFor와 같은 규칙으로 본사 카드도", () => {
  const cards = mergeGalleryCards(CODE, readHqGalleryRows([row({ key: "b", industries: ["b2b"] }), row({ key: "f", industries: ["food", "kids"] })]));
  assert.deepEqual(filterByIndustry(cards, "b2b").map((c) => c.id), ["wholesale-catalog", "hq-b"]);
  assert.deepEqual(filterByIndustry(cards, "kids").map((c) => c.id), ["kids-toy", "hq-f"]);
  assert.equal(filterByIndustry(cards, "").length, cards.length);
  assert.equal(filterByIndustry(cards, null).length, cards.length);
});

test("8. 편집기 주소값: 등록표 id는 그대로, 본사는 key 모양만, 이상한 값은 null — 입력은 바뀌지 않음", () => {
  for (const l of LAYOUTS) assert.deepEqual(parseTemplateParam(l.id), { kind: "code", id: l.id }, l.id);
  assert.deepEqual(parseTemplateParam("hq-spring-sale-2"), { kind: "hq", key: "spring-sale-2" });
  for (const bad of ["", "  ", null, 5, "hq-", "hq-../x", "hq-A", "hq-a b", `hq-${"a".repeat(41)}`, "x".repeat(61), "<script>", "neo modern"]) {
    assert.equal(parseTemplateParam(bad), null, String(bad));
  }
  const input = [row({ key: "p" })];
  const before = JSON.stringify(input);
  const codeBefore = JSON.stringify(CODE);
  const cards = mergeGalleryCards(CODE, readHqGalleryRows(input));
  cards[0].industries.push("x");
  assert.equal(JSON.stringify(input), before);
  assert.equal(JSON.stringify(CODE), codeBefore);
});
