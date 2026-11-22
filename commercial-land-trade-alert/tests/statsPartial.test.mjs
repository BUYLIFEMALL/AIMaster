// 앞부분만 읽은 회차 표시(2026-11-22): 통계 스냅샷 partial 칸과 그래프·호출 연결
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summarizeTable } from "../extension/lib/stats.js";
import { COLUMNS } from "../extension/lib/sheet.js";

const ix = (c) => COLUMNS.indexOf(c);
const row = (watch, kind, trade, price) => {
  const r = COLUMNS.map(() => "");
  r[ix("감시 화면")] = watch; r[ix("유형")] = kind; r[ix("거래 종류")] = trade; r[ix("가격")] = price; r[ix("변동")] = "";
  return r;
};
const table = [row("역삼 월세", "상가", "월세", "1억 / 월 500"), row("역삼 월세", "건물", "월세", "2억 / 월 900"), row("백석 매매", "상가", "매매", "5억")];

test("앞부분만 읽은 감시 화면의 묶음에만 partial이 붙는다", () => {
  const snap = summarizeTable(COLUMNS, table, "2026-11-22T00:00:00Z", {}, ["역삼 월세"]);
  const by = Object.fromEntries(snap.groups.map((g) => [g.name, g]));
  assert.equal(by["역삼 월세 · 상가"].partial, true);
  assert.equal(by["역삼 월세 · 건물"].partial, true);
  assert.equal("partial" in by["백석 매매 · 상가"], false);
  assert.equal(by["역삼 월세 · 상가"].total, 1); // 다른 계산은 그대로
});

test("넷째 칸까지만 넘기는 옛 호출·끝까지 읽은 회차는 기록 모양이 예전과 같다", () => {
  for (const snap of [summarizeTable(COLUMNS, table, "t"), summarizeTable(COLUMNS, table, "t", {}, [])]) {
    assert.ok(snap.groups.every((g) => !("partial" in g)));
  }
});

test("수집 저장은 complete가 아닌 감시 화면 이름을 넘기고, 그래프는 그 회차를 따로 표시한다", () => {
  const bg = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  assert.match(bg, /summarizeTable\(COLUMNS, table, startedAt, sggByWatch, perTarget\.filter\(\(p\) => !p\.complete\)\.map\(\(p\) => p\.name\)\)/);
  const ui = readFileSync(new URL("../src/components/watch/StatsDashboard.tsx", import.meta.url), "utf8");
  assert.match(ui, /partial: !!p\.g\?\.partial/);
  assert.match(ui, /앞부분만 읽은 회차/);
  assert.match(ui, /deltaPartial/);
});
