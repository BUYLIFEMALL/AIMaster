// 설정 화면 375px 가로 넘침 재발 방지(2026-12-10). 넘침을 만든 규칙이 덮어써졌는지 CSS 원문으로 확인한다.
// 실제 배치(360·375·390·1280px)는 tests/browser/settings-mobile-overflow.test.mjs 가 잰다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const lastRule = (selectorRe) => { const all = [...css.matchAll(new RegExp(selectorRe.source + String.raw`\s*\{([^}]*)\}`, "g"))]; return all.length ? all[all.length - 1][1] : ""; };

test("설정·토큰 grid 열은 안쪽 내용 폭으로 늘어나지 않는다", () => {
  assert.match(lastRule(/\.settings-stack, \.key-row, \.field, \.token-manager, \.token-list/), /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("767px 이하 설정 레이아웃은 minmax(0, 1fr) 한 열", () => {
  assert.match(css, /@media \(max-width: 767px\) \{ \.settings-layout \{ grid-template-columns: minmax\(0, 1fr\); \} \}/);
});

test("키 줄 select는 최소 폭 0으로 줄바꿈된다", () => {
  assert.match(lastRule(/\.key-actions/), /flex-wrap:\s*wrap/);
  const sel = lastRule(/\.model-choice-row select, \.key-actions select/);
  assert.match(sel, /min-width:\s*0/);
  assert.match(sel, /max-width:\s*100%/);
});

test("토큰 목록 이름 칸은 줄어들고 긴 이름은 줄바꿈된다", () => {
  const span = lastRule(/\.token-list li > span/);
  assert.match(span, /min-width:\s*0/);
  assert.match(span, /overflow-wrap:\s*anywhere/);
});
