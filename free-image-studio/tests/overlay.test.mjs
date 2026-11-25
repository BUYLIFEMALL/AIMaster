import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_OVERLAY, OverlayError, checkOverlayInput, layoutOverlay, overlayFileName, wrapLines } from "../src/lib/studio/overlay.ts";

// 글자 하나 = 크기만큼 너비(한글 정사각 글꼴 가정)
const measure = (s, size) => Array.from(s).length * size;

test("문구 넣기 — 입력 검사(빈 문구·길이·글꼴·색)", () => {
  assert.equal(checkOverlayInput("  ", "", DEFAULT_OVERLAY), "넣을 문구를 적어 주세요.");
  assert.match(checkOverlayInput("가".repeat(201), "", DEFAULT_OVERLAY), /200자/);
  assert.equal(checkOverlayInput("가".repeat(200), "", DEFAULT_OVERLAY), null);
  assert.match(checkOverlayInput("가", "나".repeat(61), DEFAULT_OVERLAY), /60자/);
  assert.match(checkOverlayInput("가", "", { ...DEFAULT_OVERLAY, font: "Arial" }), /글꼴/);
  assert.match(checkOverlayInput("가", "", { ...DEFAULT_OVERLAY, color: "red" }), /색/);
});

test("문구 넣기 — 줄 나누기는 한 글자씩, 줄바꿈 유지", () => {
  assert.deepEqual(wrapLines("가나다라마", 3, (s) => Array.from(s).length), ["가나다", "라마"]);
  assert.deepEqual(wrapLines("첫 줄\n둘째", 10, (s) => s.length), ["첫 줄", "둘째"]);
  assert.deepEqual(wrapLines("ab cd", 3, (s) => s.length), ["ab", "cd"]);
});

test("문구 넣기 — 크기는 그림 너비 %, 위치(위·가운데·아래), 너무 길면 줄이고 끝내 안 되면 오류", () => {
  const a = layoutOverlay("짧은 문구", "", 1000, 1000, DEFAULT_OVERLAY, measure);
  assert.equal(a.size, 60);
  assert.equal(a.lines.length, 1);
  assert.ok(a.y + a.lineHeight <= 920 + 0.001); // 아래 위치: 아래 8% 여백 안
  const top = layoutOverlay("짧은 문구", "", 1000, 1000, { ...DEFAULT_OVERLAY, position: "top" }, measure);
  assert.equal(top.y, 80);
  const mid = layoutOverlay("짧은 문구", "", 1000, 1000, { ...DEFAULT_OVERLAY, position: "center" }, measure);
  assert.equal(mid.y, (1000 - mid.lineHeight) / 2);
  // 긴 문구는 크기를 줄여 높이 70% 안에 맞춘다
  const long = layoutOverlay("가".repeat(200), "작은 줄", 1000, 600, { ...DEFAULT_OVERLAY, sizePct: 12 }, measure);
  assert.ok(long.size < 120);
  assert.ok(long.lines.length * long.lineHeight + long.subSize * 1.8 <= 600 * 0.7);
  assert.ok(long.subY > long.y);
  // 아주 납작한 그림에 200자는 들어가지 않는다 → 오류(빈 그림을 내보내지 않음)
  assert.throws(() => layoutOverlay("가".repeat(200), "", 1000, 60, DEFAULT_OVERLAY, measure), OverlayError);
});

test("문구 넣기 — 파일 이름은 원래 이름 + 「-문구」, 형식별 확장자", () => {
  const row = { requestId: "req-1234abcd99", title: "상품 사진", width: 1024, height: 1024 };
  assert.equal(overlayFileName(row, "png"), "상품-사진-1024x1024-req1234a-문구.png");
  assert.equal(overlayFileName(row, "jpeg"), "상품-사진-1024x1024-req1234a-문구.jpg");
});
