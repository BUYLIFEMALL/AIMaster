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

// ── A2(맥미니 msg_5c0092bfa543) — 배율 < 1 확대 단계에서 원본 종이 크기가 스크롤 범위에 남지 않게 ──
test("A2 구조 — 배율 크기 틀이 넘침을 가리고, 축소는 안쪽 transform, 인쇄 루트·칸 누르기 보존", () => {
  const src = readFileSync(new URL("../src/components/label/LabelTool.tsx", import.meta.url), "utf8");
  const pv = src.slice(src.indexOf("<div ref={wrapRef}"), src.indexOf("<LabelPage", src.indexOf("<div ref={wrapRef}")));
  assert.match(pv, /<div style=\{\{ width: 210 \* MM_PX \* scale, height: 297 \* MM_PX \* scale, overflow: "hidden" \}\}>/);
  assert.match(pv, /transform: `scale\(\$\{scale\}\)`, transformOrigin: "top left", width: "210mm"/);
  // 미리보기 LabelPage 에 시작 칸 누르기가 이어져 있음
  const pvPage = src.slice(src.indexOf("<LabelPage", src.indexOf("<div ref={wrapRef}")), src.indexOf("label-print-root"));
  assert.match(pvPage, /onCellClick=/);
  // 인쇄 루트는 배율·transform 없이 그대로
  const print = src.slice(src.indexOf('<div className="label-print-root"'));
  assert.doesNotMatch(print.slice(0, print.indexOf("</div>")), /scale|transform/);
});

// 폭별 스크롤 범위 계산 대조(브라우저 아님 — CSS 규칙을 숫자로 옮긴 모형): transform 은 자리를 그대로 두므로
// 고치기 전 스크롤 범위 = max(배율 틀, 원본 종이 210mm), 고친 뒤 = 배율 틀(넘침 가림).
const MM_PX = 96 / 25.4, PAGE_W = 210 * MM_PX, PAGE_H = 297 * MM_PX;
const range = (container, step, fixed) => {
  const fit = Math.min(1, container / PAGE_W), s = previewScale(fit, step);
  const w = PAGE_W * s, h = PAGE_H * s;
  return fixed ? { w, h, s } : { w: Math.max(w, PAGE_W), h: Math.max(h, PAGE_H), s };
};
test("A2 계산 — 280·320·375·768px 에서 배율 < 1 이면 고친 뒤 스크롤 범위 = 배율 크기(원본 종이 크기 아님)", () => {
  for (const c of [280, 320, 375, 768]) {
    for (let step = 1; step < ZOOM_STEPS.length; step++) {
      const before = range(c, step, false), after = range(c, step, true);
      if (after.s < 1) {
        assert.ok(before.w > after.w + 1, `${c}px 단계 ${step}: 고치기 전엔 원본 폭이 남음`);
        assert.ok(Math.abs(after.w - PAGE_W * after.s) < 1e-9);
      } else {
        assert.equal(before.w, after.w); // 배율 ≥ 1 은 원래부터 배율 크기
      }
    }
  }
  // 280px 맞춤 0.353 → 150% 0.53, 200% 0.71, 300% 1.06
  assert.ok(range(280, 1, true).s < 1 && range(280, 3, true).s > 1);
});
