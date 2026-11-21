// 섹션 직접 등록 이미지 주소 소유 검사 시험(2026-11-21 ECOM-DETAIL-IMAGE-OWNERSHIP-LOCAL) — 실행: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ownCustomSectionImagePath as own } from "../lib/customSectionImage.ts";

const U = "11111111-1111-4111-8111-111111111111", P = "22222222-2222-4222-8222-222222222222", X = "33333333-3333-4333-8333-333333333333";
const BASE = "https://abc.supabase.co";
const pub = (path, base = BASE) => `${base}/storage/v1/object/public/shop-detail-images/${path}`;
const okPath = `${U}/products/${P}/custom/hero-1763700000000.png`;

test("본인·그 상품 custom 폴더의 우리 공개 주소만 받는다", () => {
  assert.equal(own(pub(okPath), BASE, U, P), okPath);
  for (const n of ["a-1.jpg", "a-1.jpeg", "a_b-1-anim.webp", "x-2.gif"]) {
    const p = `${U}/products/${P}/custom/${n}`;
    assert.equal(own(pub(p), BASE, U, P), p, n);
  }
  assert.equal(own(pub(okPath), `${BASE}/`, U, P), okPath); // 끝 슬래시 차이는 같은 주소
});

test("다른 회원·다른 상품·다른 폴더·경로 넘기기는 거절", () => {
  assert.equal(own(pub(`${X}/products/${P}/custom/a-1.png`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${X}/custom/a-1.png`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/generated/a-1.png`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/a-1.png`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/custom/../../${X}/a-1.png`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/custom/sub/a-1.png`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/custom/%2e%2e%2fa-1.png`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/custom/a-1.svg`), BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/custom/`), BASE, U, P), null);
});

test("폴더는 대소문자까지 정확히 같아야 한다(확장자 대소문자는 허용)", () => {
  const UA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", PA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const ok = `${UA}/products/${PA}/custom/a-1.png`;
  assert.equal(own(pub(ok), BASE, UA, PA), ok);
  assert.equal(own(pub(`${UA.toUpperCase()}/products/${PA}/custom/a-1.png`), BASE, UA, PA), null); // 회원 번호 대문자
  assert.equal(own(pub(`${UA}/products/${PA.toUpperCase()}/custom/a-1.png`), BASE, UA, PA), null); // 상품 번호 대문자
  assert.equal(own(pub(ok), BASE, UA.toUpperCase(), PA), null); // 넘겨받은 회원 번호만 대문자
  assert.equal(own(pub(`${UA}/Products/${PA}/Custom/a-1.png`), BASE, UA, PA), null); // 폴더 이름 대소문자
  const upExt = `${UA}/products/${PA}/custom/a-1.PNG`;
  assert.equal(own(pub(upExt), BASE, UA, PA), upExt);
});

test("다른 사이트·다른 버킷·서명 주소·쿼리·형식 오류는 거절", () => {
  assert.equal(own(pub(okPath, "https://evil.example"), BASE, U, P), null);
  assert.equal(own(pub(okPath, "http://abc.supabase.co"), BASE, U, P), null);
  assert.equal(own(`${BASE}/storage/v1/object/public/other-bucket/${okPath}`, BASE, U, P), null);
  assert.equal(own(`${BASE}/storage/v1/object/sign/shop-detail-images/${okPath}?token=t`, BASE, U, P), null);
  assert.equal(own(`${pub(okPath)}?x=1`, BASE, U, P), null);
  assert.equal(own(`${pub(okPath)}#a`, BASE, U, P), null);
  assert.equal(own("https://u:p@abc.supabase.co/storage/v1/object/public/shop-detail-images/" + okPath, BASE, U, P), null);
  assert.equal(own(pub(`${U}/products/${P}/custom/%E0%A4%A.png`), BASE, U, P), null); // 잘못된 % 인코딩
  for (const bad of [null, undefined, 123, "", "not a url", "data:image/png;base64,AA"]) assert.equal(own(bad, BASE, U, P), null);
  assert.equal(own(pub(okPath), "", U, P), null); // Supabase 주소 없음 → 거절(통과시키지 않음)
  assert.equal(own(pub(okPath), BASE, "not-uuid", P), null);
  assert.equal(own(pub(okPath), BASE, U, "not-uuid"), null);
});

test("화면 연결 — 서버 액션이 저장 전에 검사하고, 상품도 본인 것만 읽는다(소스 구조)", () => {
  const src = readFileSync(new URL("../lib/actions/images.ts", import.meta.url), "utf8");
  const fn = src.slice(src.indexOf("export async function addCustomSectionImageAction"), src.indexOf("export async function selectSectionImageAction"));
  const check = fn.indexOf("ownCustomSectionImagePath(");
  assert.ok(check > 0 && check < fn.indexOf("appendSectionImage("), "검사가 저장보다 앞");
  assert.match(fn, /\.eq\("user_id", user\.id\)/);
});
