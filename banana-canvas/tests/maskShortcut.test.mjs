// 마스크 편집기 단축키 판정 시험
import test from "node:test";
import assert from "node:assert/strict";
import { BRUSH_MAX, BRUSH_MIN, maskShortcut, nextBrush } from "../src/lib/maskShortcut.ts";

test("[ ] 는 브러시 크기, Ctrl/⌘+Z 는 되돌리기", () => {
  assert.equal(maskShortcut({ key: "[" }), "smaller");
  assert.equal(maskShortcut({ key: "]" }), "bigger");
  assert.equal(maskShortcut({ key: "z", ctrlKey: true }), "undo");
  assert.equal(maskShortcut({ key: "Z", metaKey: true }), "undo");
});

test("한글 자판 상태에서도 자리(code)로 인식", () => {
  assert.equal(maskShortcut({ key: "ㅋ", code: "KeyZ", ctrlKey: true }), "undo");
  assert.equal(maskShortcut({ key: "Process", code: "BracketLeft" }), "smaller");
  assert.equal(maskShortcut({ key: "Process", code: "BracketRight" }), "bigger");
});

test("다른 조합은 무시(다시 실행 Ctrl+Shift+Z, Alt, Ctrl+[ 등)", () => {
  assert.equal(maskShortcut({ key: "Z", ctrlKey: true, shiftKey: true }), null);
  assert.equal(maskShortcut({ key: "z", ctrlKey: true, altKey: true }), null);
  assert.equal(maskShortcut({ key: "[", ctrlKey: true }), null);
  assert.equal(maskShortcut({ key: "z" }), null);
  assert.equal(maskShortcut({ key: "a" }), null);
});

test("입력 칸·편집 가능 영역·한글 조합 중·처리 중에는 가로채지 않음", () => {
  for (const tag of ["INPUT", "textarea", "SELECT"]) assert.equal(maskShortcut({ key: "z", ctrlKey: true, targetTag: tag }), null);
  assert.equal(maskShortcut({ key: "[", targetEditable: true }), null);
  assert.equal(maskShortcut({ key: "[", isComposing: true }), null);
  assert.equal(maskShortcut({ key: "z", ctrlKey: true }, true), null);
  assert.equal(maskShortcut({ key: "]", targetTag: "INPUT", targetType: "text" }), null);
  assert.equal(maskShortcut({ key: "]", targetTag: "INPUT" }), null); // type 모르면 글 칸으로 보고 양보
});

test("브러시 슬라이더·체크 칸에 초점이 남아 있어도 단축키 동작", () => {
  assert.equal(maskShortcut({ key: "]", targetTag: "INPUT", targetType: "range" }), "bigger");
  assert.equal(maskShortcut({ key: "z", ctrlKey: true, targetTag: "INPUT", targetType: "checkbox" }), "undo");
});

test("브러시 크기는 슬라이더 범위 안에서만 바뀜", () => {
  assert.equal(nextBrush(4, "bigger"), 5);
  assert.equal(nextBrush(4, "smaller"), 3);
  assert.equal(nextBrush(BRUSH_MAX, "bigger"), BRUSH_MAX);
  assert.equal(nextBrush(BRUSH_MIN, "smaller"), BRUSH_MIN);
});
