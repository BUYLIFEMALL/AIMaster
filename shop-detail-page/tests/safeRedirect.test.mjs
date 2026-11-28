// 로그인 복귀 주소(?redirect=) 방어 시험. 합성 값만 쓴다(실제 로그인·외부 이동 없음).
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeRedirectPath } from "../lib/safeRedirect.ts";

test("같은 사이트 안 경로는 그대로, item·video 쿼리 보존", () => {
  assert.equal(safeRedirectPath("/"), "/");
  assert.equal(safeRedirectPath("/products"), "/products");
  assert.equal(safeRedirectPath("/products/82deeddc-1234-4abc-9def-000000000001?tab=images#sec-2"), "/products/82deeddc-1234-4abc-9def-000000000001?tab=images#sec-2");
  const inbox = "/products/video-inbox?item=11111111-1111-4111-8111-111111111111&video=22222222-2222-4222-8222-222222222222";
  assert.equal(safeRedirectPath(inbox), inbox);
  // requireUser가 encodeURIComponent로 싸고 로그인 화면이 풀어서 넘긴 값과 같아야 한다.
  assert.equal(safeRedirectPath(decodeURIComponent(encodeURIComponent(inbox))), inbox);
  const params = new URL(safeRedirectPath(inbox), "https://x.invalid").searchParams;
  assert.equal(params.get("item"), "11111111-1111-4111-8111-111111111111");
  assert.equal(params.get("video"), "22222222-2222-4222-8222-222222222222");
});

test("외부 출처로 풀리거나 애매한 값은 기본 경로", () => {
  const bad = [
    "//evil.example",
    "//evil.example/products",
    "/\\evil.example",
    "/\\/evil.example",
    "\\\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r\n/evil.example",
    "/\u0000/evil.example",
    "/.//evil.example",
    "/%2e//evil.example",
    "https://evil.example/",
    "HTTPS://evil.example",
    "javascript:alert(1)",
    "products",
    " /products",
    "",
  ];
  for (const v of bad) assert.equal(safeRedirectPath(v), "/", JSON.stringify(v));
});

test("문자열이 아니면 기본 경로, 기본값 지정 가능", () => {
  for (const v of [null, undefined, 1, {}, ["/products"]]) assert.equal(safeRedirectPath(v), "/");
  assert.equal(safeRedirectPath("//evil.example", "/products"), "/products");
});
