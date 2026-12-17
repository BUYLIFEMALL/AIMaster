import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CLASS_LAYOUT,
  createCategoryId,
  mergeClassLayout,
  moveItem,
  parseClassLayout,
} from "./catalog.ts";

test("parseClassLayout returns defaults when raw is null or invalid", () => {
  const parsed = parseClassLayout(null);
  assert.equal(parsed.heroBadge, DEFAULT_CLASS_LAYOUT.heroBadge);
  assert.equal(parsed.categories.length, 3);
  assert.deepEqual(parsed.cards, []);
});

test("parseClassLayout sanitizes duplicate categories and invalid card categoryId", () => {
  const parsed = parseClassLayout({
    heroBadge: "  커스텀 배지  ",
    heroTitle: "",
    heroDescription: "설명",
    categories: [
      { id: "c1", name: "프롬프트" },
      { id: "c1", name: "중복" },
      { id: "", name: "빈아이디" },
    ],
    cards: [
      { slug: "app-a", categoryId: "c1", hidden: false },
      { slug: "app-a", categoryId: "c1", hidden: true },
      { slug: "app-b", categoryId: "missing", hidden: true },
    ],
  });

  assert.equal(parsed.heroBadge, "커스텀 배지");
  assert.equal(parsed.heroTitle, DEFAULT_CLASS_LAYOUT.heroTitle);
  assert.deepEqual(parsed.categories, [{ id: "c1", name: "프롬프트" }]);
  assert.deepEqual(parsed.cards, [
    { slug: "app-a", categoryId: "c1", hidden: false },
    { slug: "app-b", categoryId: null, hidden: true },
  ]);
});

test("mergeClassLayout keeps saved order, drops removed slugs, and appends new DB slugs", () => {
  const layout = parseClassLayout({
    categories: [{ id: "dict", name: "사전" }],
    cards: [
      { slug: "screen-word-note", categoryId: "dict", hidden: false },
      { slug: "deleted-app", categoryId: "dict", hidden: false },
    ],
  });

  const merged = mergeClassLayout(layout, ["feature-order-dict", "screen-word-note"]);
  assert.deepEqual(merged, [
    { slug: "screen-word-note", categoryId: "dict", hidden: false },
    { slug: "feature-order-dict", categoryId: null, hidden: false },
  ]);
});

test("moveItem swaps adjacent items and guards out-of-bounds", () => {
  assert.deepEqual(moveItem(["a", "b", "c"], 1, -1), ["b", "a", "c"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 0, -1), ["a", "b", "c"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 2, 1), ["a", "b", "c"]);
});

test("createCategoryId generates unique slugified ids", () => {
  assert.equal(createCategoryId("프롬프트 생성", []), "프롬프트-생성");
  assert.equal(createCategoryId("프롬프트 생성", ["프롬프트-생성"]), "프롬프트-생성-2");
});
