// 생성 장수 표시 정리(FREE-IMAGE-CREATE-COUNT-CLARITY) — 화면 표시만 바꾸고 x2 읽기·적기는 그대로
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countRows, countSummary } from "../src/lib/studio/countView.ts";
import { parseEntries, setLineCopies } from "../src/lib/studio/batch.ts";

test("줄이 하나면 「생성 장수」, 여러 줄이면 「그림 N번 줄」 — 프롬프트 글은 행에 없음", () => {
  const one = countRows(parseEntries("a red apple on a wooden table"));
  assert.deepEqual(one, [{ index: 0, label: "생성 장수", copies: 1, bad: false }]);
  const many = countRows(parseEntries("a red apple on a table\na blue bird on a branch x2"));
  assert.deepEqual(many.map((r) => [r.label, r.copies]), [["그림 1번 줄", 1], ["그림 2번 줄", 2]]);
  for (const r of many) assert.equal(Object.values(r).some((v) => typeof v === "string" && /apple|bird/.test(v)), false, "프롬프트를 다시 보여 주지 않음");
});

test("x2 호환 — 예전 입력(x2·×2)은 그대로 읽히고, 버튼이 적는 표시도 예전과 같음", () => {
  for (const mark of [" x2", " X2", " ×2"]) assert.equal(parseEntries(`a cat on a sofa${mark}`)[0].copies, 2, mark);
  const t = setLineCopies("a cat on a sofa\na dog in a park", 1, 2);
  assert.equal(t, "a cat on a sofa\na dog in a park x2");
  assert.equal(setLineCopies(t, 1, 1), "a cat on a sofa\na dog in a park", "1장이면 표시를 지움");
  assert.deepEqual(countRows(parseEntries(t)).map((r) => r.copies), [1, 2]);
});

test("잘못된 장수 표시는 선택 없음 + 안내", () => {
  const r = countRows(parseEntries("a cat on a sofa x9"));
  assert.equal(r[0].bad, true);
  assert.equal(r[0].copies, null);
});

test("합계 문구 — 일괄 시작 버튼과 같은 숫자", () => {
  assert.equal(countSummary(2, 1), "2장을 그립니다");
  assert.equal(countSummary(3, 2), "2줄 · 모두 3장을 그립니다");
});

test("화면 연결 — 줄 목록이 countRows를 쓰고 프롬프트(e.source)를 다시 보여 주지 않음, 합계는 plan.total", () => {
  const s = readFileSync(new URL("../src/components/studio/CreateScreen.tsx", import.meta.url), "utf8");
  const list = s.slice(s.indexOf('aria-label="줄마다 그릴 장수"'), s.indexOf("지금 {plan.total}장"));
  assert.match(list, /countRows\(entries\)\.map/);
  assert.doesNotMatch(list, /e\.source/);
  assert.match(list, /aria-pressed=\{r\.copies === n\}/);
  assert.match(list, /min-h-10/, "손가락으로 누르기 좋은 높이");
  assert.match(s, /\{compareSummary\(plan\.total\)\}/, "아래 합계는 「선택 합계 N장 / 최대 24장」");
  assert.match(s, /\$\{plan\.items\.length\}장 일괄 시작/, "아래 버튼도 같은 계획의 장수");
});

test("변환 AI 목록 — 펼친 목록의 항목마다 어두운 바탕·밝은 글자(순서·값은 그대로)", () => {
  const p = readFileSync(new URL("../src/components/studio/ConvertPanel.tsx", import.meta.url), "utf8");
  assert.match(p, /const OPTION = "bg-\[var\(--surface\)\] text-\[var\(--ink\)\]";/);
  assert.match(p, /<option value="" className=\{OPTION\}>모델을 골라 주세요<\/option>/);
  assert.match(p, /<option key=\{m\.id\} value=\{m\.id\} className=\{OPTION\}>/);
  assert.match(p, /status\.models\.map\(\(m\) =>/, "목록 순서는 서버가 준 그대로");
  assert.match(p, /\[color-scheme:dark\]/);
});
