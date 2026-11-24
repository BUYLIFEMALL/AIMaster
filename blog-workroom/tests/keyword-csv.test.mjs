// 2026-11-24 (CC-BLOG-01, IMP-04): 키워드 보관함 CSV 내려받기 — 엑셀에서 한글이 깨지지 않고, 특수문자·수식이 안전하게 들어가는지.
import test from "node:test";
import assert from "node:assert/strict";
import { keywordCsv, keywordCsvFileName } from "../src/lib/keywordCsv.ts";

const row = (over = {}) => ({
  keyword: "캠핑 의자", pc: 1200, mobile: 8800, total: 10000, docs: 3400, ratio: 0.34, grade: "골드", compIdx: "낮음",
  source: "탐색", blogItemId: null, reason: "", checkedAt: "2026-11-20T10:00:00.000Z", ...over,
});

test("starts with a BOM and a Korean header row, CRLF line breaks", () => {
  const csv = keywordCsv([row()]);
  assert.ok(csv.startsWith("﻿"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines[0], "키워드,등급,월간 검색수,PC,모바일,블로그 문서 수,문서 비율,광고 경쟁도,출처,확인일,메모");
  assert.equal(lines[1], "캠핑 의자,골드,10000,1200,8800,3400,0.34,낮음,탐색,2026-11-20,");
});

test("quotes cells with comma, quote or line break", () => {
  const csv = keywordCsv([row({ keyword: '의자, "접이식"', reason: "줄1\n줄2" })]);
  const body = csv.slice(1).split("\r\n").slice(1).join("\r\n");
  assert.ok(body.startsWith('"의자, ""접이식""",'));
  assert.ok(body.endsWith('"줄1\n줄2"'));
});

test("neutralizes spreadsheet formulas", () => {
  for (const bad of ["=SUM(A1)", "+1", "-2", "@cmd"]) {
    const line = keywordCsv([row({ keyword: bad })]).slice(1).split("\r\n")[1];
    assert.ok(line.startsWith(`'${bad}`), line);
  }
});

test("empty values stay blank and an empty list still has the header", () => {
  const line = keywordCsv([row({ docs: null, ratio: null, compIdx: null })]).slice(1).split("\r\n")[1];
  assert.equal(line, "캠핑 의자,골드,10000,1200,8800,,,,탐색,2026-11-20,");
  assert.equal(keywordCsv([]).slice(1), "키워드,등급,월간 검색수,PC,모바일,블로그 문서 수,문서 비율,광고 경쟁도,출처,확인일,메모");
});

test("file name carries the grade filter and date", () => {
  assert.equal(keywordCsvFileName("전체", new Date("2026-11-24T03:00:00Z")), "골드키워드_전체_2026-11-24.csv");
  assert.equal(keywordCsvFileName("검색 적음", new Date("2026-11-24T03:00:00Z")), "골드키워드_검색-적음_2026-11-24.csv");
});
