import { test } from "node:test";
import assert from "node:assert/strict";
import { toHqTemplate, materializeHqTemplate, findStoreData, STORE_NAME_TOKEN, STORE_SLUG_TOKEN, MAX_PART_BYTES } from "../src/lib/builder/hq-templates.ts";
import { validateDoc } from "../src/lib/blocks.ts";
import { validateTheme } from "../src/lib/theme.ts";
import { validateHeader, validateFooter, validatePopup, DEFAULT_FOOTER } from "../src/lib/builder/frame.ts";
import { validateList, validateDetail } from "../src/lib/builder/pages.ts";

// E12 본사 템플릿 — 몰 하나의 게시본을 다른 몰이 써도 되는 템플릿으로 바꾸는 순수 변환(합성 자료만, DB·실몰 0)
// 플랜: docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §4·§10·§12
const STORE = "11111111-2222-4333-8444-000000000001";
const SAMPLE = "11111111-2222-4333-8444-000000000002";
const OTHER = "11111111-2222-4333-8444-000000000009";
const P1 = "11111111-2222-4333-8444-555555555555";
const C1 = "11111111-2222-4333-8444-666666666666";
const C2 = "11111111-2222-4333-8444-777777777777";
const IMG = "https://xyz.supabase.co/storage/v1/object/public/mall/a.png";
const SIGNED = "https://xyz.supabase.co/storage/v1/object/sign/mall/b.png?token=abc";
const NOW = Date.parse("2026-11-28T00:00:00Z");
const DAY = 86_400_000;
const source = { storeId: STORE, storeName: "버드도매", storeSlug: "bird-b2b", extraIdentifiers: ["(주)버드상사"] };
const base = { source, isHqAdmin: true, allowedSourceIds: [STORE, SAMPLE], capturedAt: NOW };

const snapshot = () => ({
  theme: { primary: "#7c3aed", bg: "#faf8ff", radius: "lg", button: "flat", image_ratio: "4:5", mode: "light" },
  header: {
    band: { text: "버드도매 회원 전용 혜택", link: "/s/bird-b2b/notices", bg: "#111827" },
    logo: IMG, logo_footer: IMG, logo_page: SIGNED,
    menu: [
      { label: "공지", link: "/s/bird-b2b/notices", children: [{ label: "자주 묻는 질문", link: "/s/bird-b2b/faq" }, { label: "인스타", link: "https://instagram.com/bird" }] },
      { label: "특가 상품", link: `/s/bird-b2b/products/${P1}` },
      { label: "다른 몰", link: "/s/other-mall/notices" },
      { label: "검색", link: "/s/bird-b2b/search?q=쌀" },
    ],
    show_categories: true, search: "icon",
  },
  footer: {
    columns: [
      { title: "고객센터", links: [{ label: "1:1 문의", link: "/s/bird-b2b/inquiries" }, { label: "카톡 상담", link: "https://pf.kakao.com/_x" }] },
      { title: "외부", links: [{ label: "블로그", link: "https://blog.naver.com/bird" }] },
    ],
    note: "(주)버드상사 대표 홍길동 · 사업자 123-45-67890 · 서울시 강남구 테헤란로 1 · 02-1234-5678 · bird@example.com",
    show_bank: false,
  },
  popup: { items: [{ image: IMG, link: "/s/bird-b2b/notices" }], hide_days: 3 },
  list: { columns: 5, sort: "price_asc", hide_soldout: true, banner: { image: IMG, link: "" }, overrides: [{ category_id: C1, columns: 3 }], page_banners: { cart: { image: IMG, link: "" } } },
  detail: { show_coupons: false, show_boards: true, top_images: [{ image: IMG, link: "" }], bottom_images: [{ image: SIGNED, link: "" }] },
  home: {
    schema_version: 1,
    blocks: [
      { id: "b-top", type: "topbar", visible: true, settings: { items: [{ text: "전 상품 무료배송", link: "", bg: "#111827" }, { text: "버드도매 신규 입점 안내", link: "https://bird.example.com", bg: "#1f2937" }], rotate_sec: 4 } },
      { id: "b-hero", type: "hero", visible: true, show_from: "2026-11-01T00:00:00Z", settings: { eyebrow: "WHOLESALE", title: "버드도매 도매 컬렉션", accent: "", text: "문의 010-1234-5678", button: { label: "공지 보기", link: "/s/bird-b2b/notices" }, button2: { label: "인스타", link: "https://instagram.com/bird" }, feature: true, source: "manual", category_id: "", product_ids: [P1] } },
      { id: "b-show", type: "showcase", visible: true, settings: { title: "이번 주 추천", source: "category", category_id: C1, product_ids: [], columns: 4, limit: 8 } },
      { id: "b-tabs", type: "tabs", visible: true, settings: { title: "", tabs: [{ label: "쌀", source: "category", category_id: C1, product_ids: [] }, { label: "최저가 잡곡", source: "manual", category_id: "", product_ids: [P1] }], columns: 4, limit: 8 } },
      { id: "b-sale", type: "timesale", visible: true, settings: { title: "주말 특가", subtitle: "", ends_at: new Date(NOW + 3.5 * DAY).toISOString(), columns: 4, limit: 4, source: "new", category_id: "", product_ids: [] } },
      { id: "b-slider", type: "slider", visible: true, settings: { slides: [{ image: IMG, mobile_image: "", link: "" }], height: 400, autoplay_sec: 5 } },
      { id: "b-banner", type: "banner", visible: true, settings: { image: IMG, mobile_image: "", link: "", max_width: 1200 } },
      { id: "b-gal", type: "gallery", visible: true, settings: { title: "", columns: 4, items: [{ image: IMG, link: "" }] } },
      { id: "b-html", type: "html", visible: true, settings: { html: "<p>계좌 110-123-456789 버드도매</p>" } },
      { id: "b-video", type: "video", visible: true, settings: { url: "https://youtu.be/abcdefghijk", title: "" } },
      { id: "b-cats", type: "category_icons", visible: true, settings: { title: "", items: [{ category_id: C1, image: "", emoji: "🍚" }, { category_id: C2, image: "", emoji: "🌾" }] } },
      { id: "b-notice", type: "notice", visible: true, settings: { title: "버드도매 소식", count: 5 } },
    ],
  },
});

test("1. 관리자 판정이 없거나 허용되지 않은 원본이면 막는다 — 샘플몰은 허용", () => {
  assert.match(toHqTemplate({ ...base, isHqAdmin: undefined, snapshot: snapshot() }).error, /본사 관리자 확인/);
  assert.match(toHqTemplate({ ...base, isHqAdmin: false, snapshot: snapshot() }).error, /본사 관리자 확인/);
  assert.match(toHqTemplate({ ...base, source: { ...source, storeId: OTHER }, snapshot: snapshot() }).error, /원본으로 쓸 수 없습니다/);
  assert.equal(toHqTemplate({ ...base, source: { ...source, storeId: SAMPLE }, snapshot: snapshot() }).ok, true);
});

test("2. 그림은 하나도 남지 않는다 — 로고·팝업·목록·화면별·상세 그림, 그림 블록은 통째로 빠짐", () => {
  const r = toHqTemplate({ ...base, snapshot: snapshot() });
  assert.equal(r.ok, true);
  const d = r.value.design;
  assert.deepEqual([d.header.logo, d.header.logo_footer, d.header.logo_page], ["", "", ""]);
  assert.deepEqual(d.popup, { items: [], hide_days: 3 });
  assert.equal(d.list.banner, undefined);
  assert.equal(d.list.page_banners, undefined);
  assert.deepEqual([d.detail.top_images, d.detail.bottom_images], [[], []]);
  const types = d.home.blocks.map((b) => b.type);
  for (const t of ["slider", "banner", "gallery", "html", "video", "category_icons"]) assert.equal(types.includes(t), false, t);
  assert.equal(JSON.stringify(d).includes("supabase.co"), false);
  assert.ok(r.notes.some((n) => n.startsWith("로고 그림 3곳")));
  assert.ok(r.notes.some((n) => n.startsWith("블록 빼기(html)")));
});

test("3. 상품·카테고리 번호는 신상품으로, 카테고리별 목록 설정은 비움", () => {
  const d = toHqTemplate({ ...base, snapshot: snapshot() }).value.design;
  const json = JSON.stringify(d);
  assert.equal(json.includes(P1) || json.includes(C1) || json.includes(C2), false);
  for (const b of d.home.blocks) {
    const s = b.settings;
    if ("source" in s) assert.deepEqual([s.source, s.category_id, s.product_ids], ["new", "", []], b.id);
    if (b.type === "tabs") for (const t of s.tabs) assert.deepEqual([t.source, t.category_id, t.product_ids], ["new", "", []]);
  }
  assert.deepEqual(d.list.overrides, []);
  assert.deepEqual([d.list.columns, d.list.sort, d.list.hide_soldout], [5, "price_asc", true]); // 몰 정보가 아닌 표시 설정은 그대로
});

test("4. 자유 글: 몰 이름은 자리표로, 연락처·사업자·계좌·주소·외부 주소·몰 고유 약속이 든 글은 뺀다", () => {
  const r = toHqTemplate({ ...base, snapshot: snapshot() });
  const d = r.value.design;
  const json = JSON.stringify(d);
  for (const bad of ["버드도매", "버드상사", "홍길동", "123-45-67890", "02-1234-5678", "010-1234-5678", "bird@example.com", "테헤란로", "무료배송", "최저가", "instagram", "kakao", "naver"]) {
    assert.equal(json.includes(bad), false, bad);
  }
  assert.equal(d.header.band.text, `${STORE_NAME_TOKEN} 회원 전용 혜택`);
  assert.equal(d.footer.note, "");
  const hero = d.home.blocks.find((b) => b.id === "b-hero");
  assert.equal(hero.settings.title, `${STORE_NAME_TOKEN} 도매 컬렉션`);
  assert.equal(hero.settings.text, ""); // 전화번호 든 글
  const top = d.home.blocks.find((b) => b.id === "b-top");
  // 「무료배송」 줄은 빠지고, 몰 이름 줄은 자리표 + 외부 링크 제거로 남는다
  assert.deepEqual(top.settings.items, [{ text: `${STORE_NAME_TOKEN} 신규 입점 안내`, link: "", bg: "#1f2937" }]);
  // 글이 모두 빠진 띠 배너는 블록째 없앤다
  const onlyClaims = snapshot();
  onlyClaims.home.blocks[0].settings.items = [{ text: "전 상품 무료배송", link: "", bg: "#111827" }];
  assert.equal(toHqTemplate({ ...base, snapshot: onlyClaims }).value.design.home.blocks.some((b) => b.id === "b-top"), false);
  const tabs = d.home.blocks.find((b) => b.id === "b-tabs");
  assert.deepEqual(tabs.settings.tabs.map((t) => t.label), ["쌀", "추천 2"]);
  assert.equal(d.home.blocks.find((b) => b.id === "b-notice").settings.title, `${STORE_NAME_TOKEN} 소식`);
  assert.ok(r.notes.some((n) => n.includes("전화번호")));
});

test("5. 링크: 같은 몰 공통 화면과 #이동만 남고, 외부·상품 상세·다른 몰·물음표 주소는 빠진다", () => {
  const d = toHqTemplate({ ...base, snapshot: snapshot() }).value.design;
  assert.deepEqual(d.header.menu, [
    { label: "공지", link: `/s/${STORE_SLUG_TOKEN}/notices`, children: [{ label: "자주 묻는 질문", link: `/s/${STORE_SLUG_TOKEN}/faq` }] },
  ]);
  assert.deepEqual(d.footer.columns, [{ title: "고객센터", links: [{ label: "1:1 문의", link: `/s/${STORE_SLUG_TOKEN}/inquiries` }] }]);
  const hero = d.home.blocks.find((b) => b.id === "b-hero");
  assert.deepEqual(hero.settings.button, { label: "공지 보기", link: `/s/${STORE_SLUG_TOKEN}/notices` });
  assert.deepEqual(hero.settings.button2, { label: "", link: "" });
  assert.equal(JSON.stringify(d).includes("bird-b2b"), false);
});

test("6. 계좌 표시: 원본 값은 템플릿에 싣지 않고, 적용은 대상 몰 값만 — 원본·대상 true/false 교차, 값 없으면 프로그램 기본값", () => {
  for (const srcBank of [true, false]) {
    const s = snapshot();
    s.footer.show_bank = srcBank;
    const tpl = toHqTemplate({ ...base, snapshot: s }).value;
    assert.equal("show_bank" in tpl.design.footer, false, `원본 ${srcBank}`);
    for (const target of [true, false]) {
      const set = materializeHqTemplate(tpl, null, { now: NOW, storeName: "B", storeSlug: "b", showBank: target });
      assert.equal(set.footer.show_bank, target, `원본 ${srcBank} → 대상 ${target}`);
      assert.equal(validateFooter(set.footer).value.show_bank, target);
    }
    // 대상 값이 없으면 DEFAULT_FOOTER.show_bank(= readFooter 기본값). 원본 값이 새지 않는다
    assert.equal(materializeHqTemplate(tpl, null, { now: NOW, storeName: "B", storeSlug: "b" }).footer.show_bank, DEFAULT_FOOTER.show_bank);
  }
  // 템플릿에 값이 끼어 들어와도(옛 저장본·우회) 적용은 대상 값만 쓰고, 다시 확인에서 잡는다
  const tampered = toHqTemplate({ ...base, snapshot: snapshot() }).value;
  tampered.design.footer.show_bank = false;
  assert.equal(materializeHqTemplate(tampered, null, { now: NOW, storeName: "B", storeSlug: "b", showBank: true }).footer.show_bank, true);
  assert.ok(findStoreData(tampered.design, source).some((f) => /footer\.show_bank/.test(f)));
  const off = toHqTemplate({ ...base, snapshot: snapshot() }).value;
  for (const b of off.design.home.blocks) assert.equal("show_from" in b || "show_until" in b, false, b.id);
  assert.equal(off.timesaleDays["b-sale"], 4); // 3.5일 → 올림
  assert.equal(off.design.home.blocks.find((b) => b.id === "b-sale").settings.ends_at, "");
});

test("7. 적용: 자리표가 새 몰 이름·주소로 바뀌고, 7조각 모두 기존 저장 검사를 통과하며, 크기 한도 안", () => {
  const tpl = toHqTemplate({ ...base, snapshot: snapshot() }).value;
  assert.equal(tpl.colorPicker, true);
  const set = materializeHqTemplate(tpl, "emerald", { now: NOW, storeName: "새 몰 \"A\"", storeSlug: "new-mall", showBank: false });
  assert.equal(set.footer.show_bank, false); // 원본(false)과 같아도 출처는 대상 입력
  const json = JSON.stringify(set);
  assert.equal(json.includes(STORE_NAME_TOKEN) || json.includes(STORE_SLUG_TOKEN), false);
  assert.equal(set.header.band.text, "새 몰 \"A\" 회원 전용 혜택");
  assert.equal(set.header.menu[0].link, "/s/new-mall/notices");
  assert.equal(set.home.blocks.find((b) => b.id === "b-sale").settings.ends_at, new Date(NOW + 4 * DAY).toISOString());
  assert.deepEqual([set.theme.primary, set.theme.bg, set.theme.radius], ["#059669", "#f6fbf9", "lg"]);
  assert.equal(validateDoc(set.home).ok, true);
  assert.deepEqual(validateTheme(set.theme), []);
  for (const [name, fn] of [["header", validateHeader], ["footer", validateFooter], ["popup", validatePopup], ["list", validateList], ["detail", validateDetail]]) {
    const v = fn(set[name]);
    assert.equal(v.ok, true, `${name}: ${v.error ?? ""}`);
  }
  for (const k of Object.keys(set)) assert.ok(new TextEncoder().encode(JSON.stringify(set[k])).length <= MAX_PART_BYTES, k);
  // 「원본 색 그대로」면 색 고르기 숨김 — 색 id를 줘도 원본 색 유지
  const keep = toHqTemplate({ ...base, keepOriginalColor: true, snapshot: snapshot() }).value;
  assert.equal(keep.colorPicker, false);
  assert.equal(materializeHqTemplate(keep, "emerald", { now: NOW, storeName: "B", storeSlug: "b" }).theme.primary, "#7c3aed");
});

test("8. 다시 확인: 결과는 깨끗하고, 몰 자료를 끼워 넣으면 잡아내며, 입력은 바뀌지 않는다", () => {
  const input = snapshot();
  const before = JSON.stringify(input);
  const r = toHqTemplate({ ...base, snapshot: input });
  assert.equal(JSON.stringify(input), before); // 순수 함수
  assert.deepEqual(findStoreData(r.value.design, source), []);
  const bad = JSON.parse(JSON.stringify(r.value.design));
  bad.header.logo = IMG;
  bad.home.blocks.push({ id: "x", type: "html", visible: true, settings: { html: "<p>a</p>" } });
  bad.home.blocks[0].settings.product_ids = [P1];
  bad.footer.note = "02-1234-5678";
  bad.extra = {};
  const found = findStoreData(bad, source);
  for (const re of [/그림·영상 주소 header\.logo/, /뺄 블록 html/, /상품 번호/, /바닥글 안내 문구/, /모르는 조각 extra/]) assert.ok(found.some((f) => re.test(f)), String(re));
  // 모르는 칸은 기존 read* 허용 목록에서 버려진다
  const s = snapshot();
  s.header.secret = "버드도매 02-1234-5678";
  s.home.blocks[2].settings.owner_phone = "010-1111-2222";
  const j = JSON.stringify(toHqTemplate({ ...base, snapshot: s }).value.design);
  assert.equal(j.includes("secret") || j.includes("owner_phone"), false);
});
