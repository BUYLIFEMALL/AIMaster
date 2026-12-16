import { test } from "node:test";
import assert from "node:assert/strict";
import { favoritesStorageKey, parseFavorites } from "./favorites.ts";

const A = "11111111-2222-4333-8444-555555555555";
const B = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

test("저장 칸은 회원 id(UUID)마다 다르고 예전 공용 칸과도 다르다", () => {
  assert.equal(favoritesStorageKey(A), `feature-dict:favorites:v2:${A}`);
  assert.notEqual(favoritesStorageKey(A), favoritesStorageKey(B));
  assert.equal(favoritesStorageKey(A.toUpperCase()), favoritesStorageKey(A));
  assert.notEqual(favoritesStorageKey(A), "feature-dict:favorites:v1");
});

test("회원 id가 아니면 저장 칸을 만들지 않는다(이메일 등 식별 값 금지)", () => {
  for (const bad of ["", "buylifemall@naver.com", "../x", "1234", null, undefined, 123, `${A}:x`]) {
    assert.equal(favoritesStorageKey(bad), null, String(bad));
  }
});

test("저장값은 알려진 기능 번호만 중복 없이 읽는다", () => {
  const known = new Set(["F-001", "F-040"]);
  assert.deepEqual(parseFavorites('["F-040","F-999","F-040",1,"F-001"]', known), ["F-040", "F-001"]);
  for (const raw of [null, "", "깨짐", "{}", '"F-001"']) assert.deepEqual(parseFavorites(raw, known), []);
});
