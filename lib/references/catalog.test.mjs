import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_REFERENCE_HERO,
  defaultReferenceLayout,
  mergeReferenceLayout,
  parseReferenceLayout,
} from "./catalog.ts";

test("parseReferenceLayout preserves backward compatibility when legacy saved layout has no hero fields", () => {
  const legacy = {
    categories: defaultReferenceLayout.categories,
    cards: defaultReferenceLayout.cards,
  };
  const parsed = parseReferenceLayout(legacy);
  assert.ok(parsed);
  assert.equal(parsed.heroBadge, DEFAULT_REFERENCE_HERO.heroBadge);
  assert.equal(parsed.heroTitle, DEFAULT_REFERENCE_HERO.heroTitle);
  assert.equal(parsed.heroDescription, DEFAULT_REFERENCE_HERO.heroDescription);
});

test("parseReferenceLayout parses custom hero intro and falls back on blank strings", () => {
  const parsed = parseReferenceLayout({
    heroBadge: "  AI 레퍼런스  ",
    heroTitle: "실제 구축 사례 모음",
    heroDescription: "   ",
    categories: defaultReferenceLayout.categories,
    cards: defaultReferenceLayout.cards,
  });
  assert.ok(parsed);
  assert.equal(parsed.heroBadge, "AI 레퍼런스");
  assert.equal(parsed.heroTitle, "실제 구축 사례 모음");
  assert.equal(parsed.heroDescription, DEFAULT_REFERENCE_HERO.heroDescription);
});

test("mergeReferenceLayout keeps customized hero fields", () => {
  const merged = mergeReferenceLayout({
    heroBadge: "커스텀 배지",
    heroTitle: "커스텀 제목",
    heroDescription: "커스텀 설명",
    categories: defaultReferenceLayout.categories,
    cards: defaultReferenceLayout.cards,
  });
  assert.equal(merged.heroBadge, "커스텀 배지");
  assert.equal(merged.heroTitle, "커스텀 제목");
  assert.equal(merged.heroDescription, "커스텀 설명");
});

// 12-16 IT12 지적: 옛 저장본에 남은 AI Class 전용 분류가 빈 버튼으로 보임
const legacyWithClass = () => ({
  heroBadge: "저장된 배지",
  heroTitle: "저장된 제목",
  heroDescription: "저장된 소개",
  categories: [
    { id: "aimaster-class", name: "AIMaster Class" },
    ...defaultReferenceLayout.categories,
    { id: "my-empty", name: "내가 만든 빈 분류" },
  ],
  cards: [
    { slug: "aimaster-class", categoryId: "aimaster-class" },
    ...[...defaultReferenceLayout.cards].reverse().map((card, i) =>
      i === 0 ? { ...card, href: "https://example.com/custom" } : card
    ),
  ],
});

test("mergeReferenceLayout hides the retired empty AI Class category from an old saved layout", () => {
  const saved = legacyWithClass();
  const merged = mergeReferenceLayout(saved);
  assert.ok(!merged.categories.some(({ id }) => id === "aimaster-class"));
  assert.ok(!merged.cards.some(({ slug }) => slug === "aimaster-class"));
  // 소개·다른 카드 순서·사용자 링크·사용자 분류(비어 있어도)는 그대로
  assert.equal(merged.heroTitle, "저장된 제목");
  assert.equal(merged.heroDescription, "저장된 소개");
  assert.deepEqual(merged.cards, saved.cards.slice(1));
  assert.equal(merged.cards[0].href, "https://example.com/custom");
  assert.deepEqual(
    merged.categories.map(({ id }) => id),
    [...defaultReferenceLayout.categories.map(({ id }) => id), "my-empty"]
  );
  // 입력(저장값)은 바꾸지 않는다
  assert.equal(saved.categories[0].id, "aimaster-class");
});

test("mergeReferenceLayout keeps the AI Class category if an admin moved a current card into it", () => {
  const saved = legacyWithClass();
  saved.cards[1] = { ...saved.cards[1], categoryId: "aimaster-class" };
  const merged = mergeReferenceLayout(saved);
  assert.ok(merged.categories.some(({ id }) => id === "aimaster-class"));
});

test("mergeReferenceLayout result still parses as a valid layout", () => {
  const merged = mergeReferenceLayout(legacyWithClass());
  assert.ok(parseReferenceLayout(merged));
});

test("parseReferenceLayout parses hidden, requiredGradeId, and whitelisted badges (coming included)", () => {
  const parsed = parseReferenceLayout({
    categories: defaultReferenceLayout.categories,
    cards: [
      {
        slug: "shinhwa-ai",
        categoryId: "education-real-estate",
        hidden: true,
        requiredGradeId: "grade-pro",
        badges: ["best", "coming", "coming", "unknown-badge"],
      },
      {
        slug: "dream-ai-studio",
        categoryId: "content-video",
        hidden: false,
        requiredGradeId: null,
        badges: [],
      },
      {
        slug: "edward-parts-platform",
        categoryId: "industrial-parts",
      },
    ],
  });
  assert.ok(parsed);
  assert.equal(parsed.cards[0].hidden, true);
  assert.equal(parsed.cards[0].requiredGradeId, "grade-pro");
  assert.deepEqual(parsed.cards[0].badges, ["best", "coming"]);
  assert.equal(parsed.cards[1].hidden, undefined);
  assert.equal(parsed.cards[1].requiredGradeId, undefined);
  assert.equal(parsed.cards[1].badges, undefined);
});

test("parseReferenceLayout rejects invalid hidden or badges types", () => {
  assert.equal(
    parseReferenceLayout({
      categories: defaultReferenceLayout.categories,
      cards: [{ slug: "shinhwa-ai", categoryId: "education-real-estate", hidden: "yes" }],
    }),
    null
  );
  assert.equal(
    parseReferenceLayout({
      categories: defaultReferenceLayout.categories,
      cards: [{ slug: "shinhwa-ai", categoryId: "education-real-estate", badges: "best" }],
    }),
    null
  );
});
