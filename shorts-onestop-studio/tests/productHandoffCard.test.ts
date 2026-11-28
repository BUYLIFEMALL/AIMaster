// 주제 화면 「넘겨받은 상품 요약」 카드 상태 시험 — 2026-11-28 영상 담당(MOV-ONESTOP-PRODUCT-HANDOFF-CARD-IMPLEMENT). 네트워크·브라우저 없음.
// 시안: .ai/results/MOV-ONESTOP-PRODUCT-HANDOFF-CARD-DESIGN-AG-UI-01.md 3절 상태표·5절 상태 7종
// 실행: node --test tests/productHandoffCard.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (err) {
      if (specifier.startsWith(".") && !/\.[a-z]+$/i.test(specifier)) return next(`${specifier}.ts`, context);
      throw err;
    }
  },
});

const { handoffCard, showHandoffCard } = await import("../src/lib/productHandoffCard.ts");
const { MAX_PRODUCT_PHOTOS, RIGHTS_LABEL, readProductExtra } = await import("../src/lib/productShorts.ts");
const { takeProductHandoffResult } = await import("../src/lib/refHandoff.ts");

const base = { id: "ST4D18", from: "AI 상세페이지", rev: "", rights: "" as const, photos: 0, offer: "", option: "", url: "", desc: "", restore: null };

test("(a) 수신 직후: 사진 0 · 권리 미선택 · 빈 선택 항목 4개", () => {
  assert.equal(showHandoffCard(base), true);
  const c = handoffCard(base);
  assert.equal(c.title, "📦 넘겨받은 상품 요약");
  assert.deepEqual(c.meta, ["보낸 곳: AI 상세페이지", "상품 ID: ST4D18"]);
  assert.equal(c.photoBadge, "사진 없음");
  assert.match(c.photoText, /자동으로 들어오지 않습니다/);
  assert.equal(c.rights.tone, "warn");
  assert.equal(c.rights.badge, "권리 미선택");
  assert.deepEqual(c.missing, ["옵션", "판매 주소", "확정 설명", "혜택"]);
  assert.equal(c.restoreText, "");
  assert.equal(c.restoreWarn, "");
});

test("(b) owned + 사진 1~6장, 6장 넘게 와도 상한 표시", () => {
  for (const n of [1, 6]) {
    const c = handoffCard({ ...base, rights: "owned", photos: n });
    assert.equal(c.photoBadge, `사진 ${n}/${MAX_PRODUCT_PHOTOS}장`);
    assert.match(c.photoText, new RegExp(`사진 ${n}장이`));
    assert.equal(c.rights.tone, "ok");
    assert.equal(c.rights.badge, "✔ 내 사진");
    assert.equal(c.rights.text, `권리 확인됨: ${RIGHTS_LABEL.owned}`);
  }
  assert.equal(handoffCard({ ...base, photos: 9 }).photoBadge, `사진 ${MAX_PRODUCT_PHOTOS}/${MAX_PRODUCT_PHOTOS}장`);
});

test("(c) supplier 권리 배지·문구는 기존 RIGHTS_LABEL 의미 그대로", () => {
  const c = handoffCard({ ...base, rights: "supplier" });
  assert.equal(c.rights.badge, "✔ 공급사 허락");
  assert.equal(c.rights.text, `권리 확인됨: ${RIGHTS_LABEL.supplier}`);
});

test("(d) 선택 값: 일부만 비면 그 항목만, 전부 차면 목록 없음(공백만이면 빈 값)", () => {
  assert.deepEqual(handoffCard({ ...base, option: "화이트", url: "https://a.b/c" }).missing, ["확정 설명", "혜택"]);
  assert.deepEqual(handoffCard({ ...base, option: "x", url: "https://a.b", desc: "d", offer: "o" }).missing, []);
  assert.deepEqual(handoffCard({ ...base, option: "  ", url: "x", desc: "x", offer: "x" }).missing, ["옵션"]);
});

test("(e) 깨진 수신: 카드 없음(칸은 비움) — 기존 broken 판정 그대로", () => {
  const ok = takeProductHandoffResult("#product-name=%E0%A4"); // 깨진 퍼센트 값
  assert.notEqual(ok.status, "ok");
  assert.equal(showHandoffCard({ id: "", from: "", restore: null }), false);
});

test("(f) 저장본 다시 열기 정상: 상품ID 없이도 카드, 불러온 장수 표시", () => {
  const r = { ...base, id: "", from: "", rights: "owned" as const, photos: 3, restore: { total: 3, loaded: 3 } };
  assert.equal(showHandoffCard(r), true);
  const c = handoffCard(r);
  assert.equal(c.title, "📦 저장된 상품 요약");
  assert.deepEqual(c.meta, []);
  assert.equal(c.restoreText, "저장된 상품 정보와 사진 3장을 불러왔습니다.");
  assert.equal(c.restoreWarn, "");
  assert.equal(handoffCard({ ...r, photos: 0, restore: { total: 0, loaded: 0 } }).restoreText, "저장된 상품 정보를 불러왔습니다.");
});

test("(g) 다시 열기 중 일부·전부 실패: 이유를 지어내지 않고 장수만", () => {
  const c = handoffCard({ ...base, photos: 4, restore: { total: 6, loaded: 4 } });
  assert.equal(c.restoreWarn, "저장된 사진 6장 중 2장을 열지 못했습니다. 필요한 사진만 아래에서 다시 골라 주세요.");
  assert.doesNotMatch(c.restoreWarn, /만료|삭제/);
  assert.match(handoffCard({ ...base, restore: { total: 2, loaded: 0 } }).restoreWarn, /2장 중 2장/);
});

test("긴 64자 상품 ID·판번호는 자르지 않고 칩에 그대로(줄바꿈은 CSS overflow-wrap)", () => {
  const id = "A".repeat(64);
  const extra = readProductExtra(`#product-name=x&product-id=${id}&product-rev=r1.2`);
  assert.equal(extra?.id, id);
  const c = handoffCard({ ...base, id, rev: "r1.2" });
  assert.deepEqual(c.meta, ["보낸 곳: AI 상세페이지", `상품 ID: ${id}`, "판: r1.2"]);
});

test("(h) 서명은 됐지만 이미지가 열리지 않음(onError): 다시 열기 장수·경고에 반영, 이유는 지어내지 않음", () => {
  const c = handoffCard({ ...base, photos: 6, restore: { total: 6, loaded: 6 }, broken: 2 });
  assert.equal(c.restoreText, "저장된 상품 정보와 사진 4장을 불러왔습니다.");
  assert.equal(c.restoreWarn, "저장된 사진 6장 중 2장을 열지 못했습니다. 필요한 사진만 아래에서 다시 골라 주세요.");
  assert.doesNotMatch(c.restoreWarn, /만료|삭제/);
  // 서명 실패 1 + 이미지 실패 1 = 2
  assert.match(handoffCard({ ...base, photos: 5, restore: { total: 6, loaded: 5 }, broken: 1 }).restoreWarn, /6장 중 2장/);
});

test("(i) 새로 고른 사진의 이미지 실패도 안내, 실패 기록이 없으면 안내 없음(오래된 상태 남지 않음)", () => {
  assert.equal(handoffCard({ ...base, photos: 3, broken: 1 }).restoreWarn, "고른 사진 3장 중 1장을 열지 못했습니다. 필요한 사진만 아래에서 다시 골라 주세요.");
  assert.equal(handoffCard({ ...base, photos: 3, broken: 0 }).restoreWarn, "");
  assert.equal(handoffCard({ ...base, photos: 0, broken: 4 }).restoreWarn, ""); // 사진이 없으면 실패 수도 0으로 자름
});
