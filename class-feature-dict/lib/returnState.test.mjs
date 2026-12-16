import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFeatureId, featureIdFromHash, returnPath } from "./returnState.ts";

test("기능 번호는 F-### 형식만 받는다", () => {
  assert.equal(parseFeatureId("f-001"), "F-001");
  assert.equal(parseFeatureId(" F-150 "), "F-150");
  for (const bad of ["F-1", "F-0001", "F-001x", "https://evil.example", "//evil", "", null, ["F-001"], 1]) assert.equal(parseFeatureId(bad), null);
});
test("위치 표시는 #feat-F-### 만 읽는다", () => {
  assert.equal(featureIdFromHash("#feat-F-001"), "F-001");
  for (const bad of ["#F-001", "#feat-javascript:alert(1)", "#feat-F-001/../x", "", null]) assert.equal(featureIdFromHash(bad), null);
});
test("돌아올 경로는 항상 이 앱 첫 화면이고 알려진 번호만 붙는다", () => {
  const known = new Set(["F-001", "F-150"]);
  assert.equal(returnPath(null), "/");
  assert.equal(returnPath("F-001", known), "/?f=F-001");
  assert.equal(returnPath("F-999", known), "/");
  for (const id of ["F-001", "F-150"]) assert.match(returnPath(id, known), /^\/\?f=F-\d{3}$/);
});
