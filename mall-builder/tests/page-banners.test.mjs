// E7 화면별 맨 위 배너(2026-11-28) — 저장 검사·읽기·화면 연결(DB 없음)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_LIST, PAGE_BANNER_KEYS, PAGE_BANNER_LABEL, pageBannerFor, readList, validateList } from "../src/lib/builder/pages.ts";

const IMG = "https://example.supabase.co/storage/v1/object/public/mall-builder-public/s1/banners/a.png";
const SHOP = new URL("../src/app/s/[store]/(shop)/", import.meta.url);
const read = (p) => readFileSync(new URL(p, SHOP), "utf8");

test("화면은 10곳(주문 내역·문의·견적·빠른 주문 포함), 결제·주문서·약관은 없음", () => {
  assert.deepEqual([...PAGE_BANNER_KEYS], ["cart", "search", "notices", "faq", "my", "reseller", "orders", "inquiries", "quotes", "quick_order"]);
  for (const k of PAGE_BANNER_KEYS) assert.ok(PAGE_BANNER_LABEL[k]);
});

test("옛 저장본(page_banners 없음)은 그대로 — 키가 생기지 않음", () => {
  const v = validateList({ columns: 3, overrides: [] });
  assert.ok(v.ok);
  assert.equal("page_banners" in v.value, false);
  assert.deepEqual(readList(null), DEFAULT_LIST);
});

test("그림이 있는 화면만 저장, 비운 화면은 키가 없음", () => {
  const v = validateList({ overrides: [], page_banners: { cart: { image: IMG, link: "/s/x/c/1" }, faq: { image: "", link: "" }, my: { image: IMG, link: "" } } });
  assert.ok(v.ok);
  assert.deepEqual(v.value.page_banners, { cart: { image: IMG, link: "/s/x/c/1" }, my: { image: IMG, link: "" } });
  assert.equal(pageBannerFor(v.value, "faq"), undefined);
  assert.deepEqual(pageBannerFor(v.value, "cart"), { image: IMG, link: "/s/x/c/1" });
});

test("모르는 화면 키는 버림(결제 화면 등)", () => {
  const v = validateList({ overrides: [], page_banners: { order: { image: IMG, link: "" }, pay: { image: IMG, link: "" } } });
  assert.ok(v.ok);
  assert.equal("page_banners" in v.value, false);
});

test("잘못된 링크·그림은 화면 이름과 함께 저장 거절", () => {
  const bad = validateList({ overrides: [], page_banners: { search: { image: IMG, link: "javascript:alert(1)" } } });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /검색 결과 화면 배너/);
  const badImg = validateList({ overrides: [], page_banners: { notices: { image: "http://x/a.png", link: "" } } });
  assert.equal(badImg.ok, false);
  assert.match(badImg.error, /공지사항 화면 배너/);
});

test("읽기는 틀린 화면만 건너뛰고 나머지·기존 설정은 유지", () => {
  const l = readList({ columns: 3, banner: { image: IMG, link: "" }, overrides: [], page_banners: { cart: { image: IMG, link: "" }, search: { image: IMG, link: "javascript:x" }, reseller: "x" } });
  assert.equal(l.columns, 3);
  assert.deepEqual(l.banner, { image: IMG, link: "" });
  assert.deepEqual(l.page_banners, { cart: { image: IMG, link: "" } });
});

test("저장 → 읽기 왕복이 같음", () => {
  const v = validateList({ overrides: [], page_banners: { reseller: { image: IMG, link: "https://example.com/a" } } });
  assert.ok(v.ok);
  assert.deepEqual(readList(v.value), v.value);
});

test("12개 화면(비회원 장바구니·공지 상세·주문 내역·문의·견적·빠른 주문 포함)에 배너 한 줄씩, 화면 키가 맞음", () => {
  const map = { "cart/page.tsx": "cart", "cart/guest-cart.tsx": "cart", "notices/[id]/page.tsx": "notices", "search/page.tsx": "search", "notices/page.tsx": "notices", "faq/page.tsx": "faq", "my/page.tsx": "my", "r/[code]/page.tsx": "reseller", "orders/page.tsx": "orders", "inquiries/page.tsx": "inquiries", "quotes/page.tsx": "quotes", "quick-order/page.tsx": "quick_order" };
  for (const [f, k] of Object.entries(map)) {
    const s = read(f);
    assert.equal((s.match(/<PageBanner /g) ?? []).length, 1, f);
    assert.ok(s.includes(`page="${k}"`), f);
    assert.match(s, /import PageBanner from "(\.\.\/)+page-banner";/, f);
  }
});

test("결제·주문서·약관 화면에는 배너가 없음", () => {
  for (const f of ["order/page.tsx", "orders/[id]/pay/page.tsx", "terms/page.tsx", "privacy/page.tsx"]) assert.equal(read(f).includes("PageBanner"), false, f);
});

test("표시 컴포넌트는 게시본만 읽고 그림이 없으면 아무것도 그리지 않음", () => {
  const s = read("page-banner.tsx");
  assert.match(s, /getPublishedDesign/);
  assert.match(s, /if \(!b\) return null;/);
  assert.match(s, /target: "_blank", rel: "noopener noreferrer"/);
});
