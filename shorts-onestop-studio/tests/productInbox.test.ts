// 실행: node --test tests/productInbox.test.ts
// MOV-20261119-01 계약 A6 3-4: 원스톱 업로드 기록 → 상세페이지 상품 화면에 붙이기 링크 표시 조건
import test from "node:test";
import assert from "node:assert/strict";
import { DETAIL_PAGE_FROM, PRIVATE_NOTICE, PRODUCT_INBOX_ENABLED, PRODUCT_INBOX_URL, productInboxAction } from "../src/lib/productInbox.ts";

const ITEM = "11111111-2222-4333-8444-555555555555";
const PRODUCT = { id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", from: DETAIL_PAGE_FROM };
const pub = { videoId: "abcDEF12_-3", privacy: "public" as const };

test("받는 화면 배포 뒤 기본값은 켜짐, enabled=false면 숨김", () => {
  assert.equal(PRODUCT_INBOX_ENABLED, true);
  assert.equal(productInboxAction(ITEM, PRODUCT, pub)?.kind, "link");
  assert.equal(productInboxAction(ITEM, PRODUCT, pub, false), null);
});

test("공개·일부 공개는 일반 링크(항목 번호·영상 번호만)", () => {
  for (const privacy of ["public", "unlisted"] as const) {
    const r = productInboxAction(ITEM, PRODUCT, { ...pub, privacy }, true);
    assert.deepEqual(r, { kind: "link", url: `${PRODUCT_INBOX_URL}?item=${ITEM}&video=abcDEF12_-3` });
  }
});

test("예약 공개(private + publishAt)는 링크, 예약 없는 비공개는 안내 글만", () => {
  assert.equal(productInboxAction(ITEM, PRODUCT, { ...pub, privacy: "private", publishAt: "2026-11-30T09:00:00.000Z" }, true)?.kind, "link");
  assert.deepEqual(productInboxAction(ITEM, PRODUCT, { ...pub, privacy: "private" }, true), { kind: "notice", text: PRIVATE_NOTICE });
  assert.deepEqual(productInboxAction(ITEM, PRODUCT, { ...pub, privacy: "private", publishAt: null }, true), { kind: "notice", text: PRIVATE_NOTICE });
  assert.deepEqual(productInboxAction(ITEM, PRODUCT, { ...pub, privacy: "private", publishAt: "아님" }, true), { kind: "notice", text: PRIVATE_NOTICE });
});

test("상세페이지 상품 쇼츠가 아니면 아무것도 안 보임", () => {
  assert.equal(productInboxAction(ITEM, undefined, pub, true), null);
  assert.equal(productInboxAction(ITEM, { ...PRODUCT, from: "다른 프로그램" }, pub, true), null);
  assert.equal(productInboxAction(ITEM, { from: DETAIL_PAGE_FROM }, pub, true), null);
  assert.equal(productInboxAction(ITEM, { ...PRODUCT, id: "not-a-uuid" }, pub, true), null);
});

test("프로젝트 번호·영상 번호 형식이 틀리면 숨김(주소 조작 값 차단)", () => {
  assert.equal(productInboxAction(null, PRODUCT, pub, true), null);
  assert.equal(productInboxAction("../x", PRODUCT, pub, true), null);
  assert.equal(productInboxAction(ITEM, PRODUCT, { ...pub, videoId: "short" }, true), null);
  assert.equal(productInboxAction(ITEM, PRODUCT, { ...pub, videoId: "abcDEF12_-3&x=1" }, true), null);
});

test("출처 문자열이 상세페이지 송신 코드와 같다", async () => {
  const { readFile } = await import("node:fs/promises");
  const src = await readFile(new URL("../../shop-detail-page/lib/shortsLink.ts", import.meta.url), "utf8");
  assert.match(src, new RegExp(`const FROM = "${DETAIL_PAGE_FROM}"`));
});

test("내 대본으로 만들어도 넘겨받은 상품 출처가 남아 링크가 보인다", async () => {
  const { readFile } = await import("node:fs/promises");
  const { scriptFromLines } = await import("../src/lib/script.ts");
  const { applyProduct, normalizeProductExtra } = await import("../src/lib/productShorts.ts");
  const made = scriptFromLines("첫 장면\n둘째\n셋째\n넷째\n마무리", { topic: "시험 상품", firstAsIntro: true, lastAsOutro: true });
  assert.ok(made);
  const saved = applyProduct(made, { name: "시험 상품", points: [], offer: "", ...normalizeProductExtra({ id: PRODUCT.id }), from: PRODUCT.from, photos: 0 }, []);
  assert.equal(productInboxAction(ITEM, saved.product, pub, true)?.kind, "link");
  // 화면 함수는 React 안에 있어 원본에서 상품 기록 단계를 거치는지 확인
  const view = await readFile(new URL("../src/components/views/TopicView.tsx", import.meta.url), "utf8");
  const body = view.slice(view.indexOf("function makeManual()"), view.indexOf("async function save()"));
  assert.match(body, /setScript\(isProduct && product\.name\.trim\(\) \? withProduct\(s\) : s\)/);
});
