// 결과 화면 실제 값 표시 시험 — 2026-11-23, CC-SNS-01, 주인님 「선택값과 상관없이 나오는 표시를 실제 값으로」.
// ★ 이 시험으로 알 수 없는 것: 실제 화면 배치·휴대폰 폭.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`
const SRC = ${JSON.stringify(new URL("../src/", import.meta.url).href)};
export async function resolve(s, c, n) {
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));
const { shotLabels, imageSizeLabel } = await import("../src/lib/shotInfo.ts");
const O = await import("../src/data/influencer-options.ts");

test("고른 카메라·필름의 이름 그대로", () => {
  for (const g of O.CAMERA_MODES) for (const c of g.options) assert.deepEqual(shotLabels({ camera: c.id }), [c.labelKo], c.id);
  for (const f of O.FILM_STOCKS) assert.deepEqual(shotLabels({ filmStock: f.id }), [f.labelKo], f.id);
});

test("고르지 않았거나 모르는 값은 지어내지 않는다", () => {
  for (const cfg of [{}, { camera: "", filmStock: "" }, { camera: "없는값", filmStock: 3 }, null, undefined]) assert.deepEqual(shotLabels(cfg), []);
});

test("크기는 읽은 화소 그대로, 모르면 빈 값", () => {
  assert.equal(imageSizeLabel(768, 1376), "768×1376");
  for (const [w, h] of [[0, 0], [NaN, 10], [10, undefined]]) assert.equal(imageSizeLabel(w, h), "");
});

test("화면에 고정 사양 글자가 남아 있지 않다", () => {
  for (const f of ["ImageDisplay", "ControlPanel"]) {
    const s = readFileSync(new URL(`../src/components/${f}.tsx`, import.meta.url), "utf8");
    for (const bad of ["4K UHD", "85mm", "ISO 100", "1/250s", "HDR 10-BIT", "60FPS", ">4K 화보<", "4. 4K 화보"]) assert.equal(s.includes(bad), false, `${f}: ${bad}`);
  }
});
