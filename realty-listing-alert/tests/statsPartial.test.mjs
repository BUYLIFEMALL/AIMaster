// 2026-11-22: 페이지 상한에 걸려 앞부분만 읽은 회차 표시(상가 42a2eddfd와 같은 보완)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summarizeTable } from "../extension/lib/stats.js";

const COLUMNS = ["단지명", "거래 종류", "가격(만 원)", "전용면적(㎡)", "중개사 상호", "상태"];
const table = [
  ["가단지", "매매", "8억", "84", "A부동산", ""],
  ["나단지", "전세", "4억", "59", "B부동산", "🆕 신규"],
];

test("앞부분만 읽은 단지 묶음에만 partial이 붙는다", () => {
  const s = summarizeTable(COLUMNS, table, "2026-11-22T00:00:00Z", ["가단지"]);
  assert.equal(s.complexes.find((c) => c.name === "가단지").partial, true);
  assert.equal("partial" in s.complexes.find((c) => c.name === "나단지"), false);
});

test("옛 호출·빈 배열이면 partial 칸이 없다(예전 기록과 같은 모양)", () => {
  for (const s of [summarizeTable(COLUMNS, table, "x"), summarizeTable(COLUMNS, table, "x", [])]) {
    assert.ok(s.complexes.every((c) => !("partial" in c)));
  }
});

test("확장은 상한에 걸린 화면 이름을 넘기고, 화면은 표시한다", () => {
  const bg = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  assert.match(bg, /summarizeTable\(COLUMNS, table, startedAt, perTarget\.filter\(\(p\) => !p\.complete\)\.map\(\(p\) => p\.name\)\)/);
  const ui = readFileSync(new URL("../app/results/StatsDashboard.tsx", import.meta.url), "utf8");
  assert.match(ui, /앞부분만 읽은 회차/);
  assert.match(ui, /deltaPartial/);
  assert.match(ui, /stroke=\{p\.partial \? "#f59e0b"/);
});
