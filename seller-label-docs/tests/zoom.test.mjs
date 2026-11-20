// 라벨 미리보기 확대·축소 시험(2026-11-20). 인쇄와 무관한 화면 배율만.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ZOOM_STEPS, clampZoomStep, nextZoomStep, previewScale, zoomLabel } from "../src/lib/label/zoom.ts";

test("단계 이동 — 처음·끝에서 멈추고 이상한 값은 맞춤", () => {
  assert.equal(nextZoomStep(0, -1), 0);
  assert.equal(nextZoomStep(0, 1), 1);
  assert.equal(nextZoomStep(ZOOM_STEPS.length - 1, 1), ZOOM_STEPS.length - 1);
  for (const bad of [NaN, Infinity, -5]) assert.equal(clampZoomStep(bad), 0);
  assert.equal(clampZoomStep(99), ZOOM_STEPS.length - 1);
  assert.equal(clampZoomStep(1.4), 1);
});

test("배율 — 맞춤 배율 × 단계, 실제 크기 3배 상한, 이상한 맞춤 배율은 0.5", () => {
  assert.equal(previewScale(0.4, 0), 0.4);
  assert.equal(previewScale(0.4, 1), 0.4 * 1.5);
  assert.equal(previewScale(0.4, 3), 0.4 * 3);
  assert.equal(previewScale(1, 3), 3);
  assert.equal(previewScale(2, 3), 3); // 상한
  for (const bad of [0, -1, NaN]) assert.equal(previewScale(bad, 0), 0.5);
  for (let i = 1; i < ZOOM_STEPS.length; i++) assert.ok(previewScale(0.45, i) > previewScale(0.45, i - 1));
});

test("단계 이름", () => {
  assert.deepEqual([0, 1, 2, 3].map(zoomLabel), ["맞춤", "150%", "200%", "300%"]);
  assert.equal(zoomLabel(-1), "맞춤");
});

test("화면 연결 — 인쇄 영역은 배율과 무관, 미리보기만 previewScale 사용(소스 구조)", () => {
  const src = readFileSync(new URL("../src/components/label/LabelTool.tsx", import.meta.url), "utf8");
  assert.match(src, /const scale = previewScale\(fitScale, zoomStep\)/);
  assert.match(src, /setFitScale\(Math\.min\(1, el\.clientWidth/);
  assert.doesNotMatch(src, /setScale\(/);
  assert.match(src, /aria-label="미리보기 확대·축소"/);
  assert.match(src, /zoomStep > 0 \? "max-h-\[75vh\] overflow-auto" : "overflow-hidden"/);
});
