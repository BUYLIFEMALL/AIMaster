import { test } from "node:test";
import assert from "node:assert/strict";
import { isTradingDay, latestTradingDayOnOrBefore, formatKoreanDate, resolveBaseDate } from "../src/lib/marketDate.mjs";

test("주말·휴장일은 거래일이 아니다", () => {
  assert.equal(isTradingDay("2026-11-27"), true); // 금
  assert.equal(isTradingDay("2026-11-28"), false); // 토
  assert.equal(isTradingDay("2026-11-29"), false); // 일
  assert.equal(isTradingDay("2026-12-25"), false); // 성탄절
  assert.equal(isTradingDay("2026-12-25", []), true); // 휴장일 목록을 비우면 평일은 거래일
});

test("직전 거래일 찾기: 주말·연휴를 건너뛴다", () => {
  assert.equal(latestTradingDayOnOrBefore("2026-11-29"), "2026-11-27");
  assert.equal(latestTradingDayOnOrBefore("2026-11-27"), "2026-11-27");
  assert.equal(latestTradingDayOnOrBefore("2026-02-18"), "2026-02-13"); // 설 연휴 16~18 + 주말
});

test("날짜 표기는 요일까지", () => {
  assert.equal(formatKoreanDate("2026-11-27"), "2026년 11월 27일(금)");
});

test("잘못된 날짜는 오류", () => {
  assert.throws(() => formatKoreanDate("2026-02-30"));
  assert.throws(() => formatKoreanDate("20261127"));
});

const HAVE = ["2026-11-26", "2026-11-27"];

test("거래일 + 자료 있음 → 그날", () => {
  const r = resolveBaseDate("2026-11-27", HAVE);
  assert.equal(r.status, "ok");
  assert.equal(r.baseDate, "2026-11-27");
  assert.match(r.message, /장 마감 기준/);
});

test("주말 → 직전 거래일로 바꾸고 이유를 알린다", () => {
  const r = resolveBaseDate("2026-11-28", HAVE);
  assert.equal(r.status, "weekend");
  assert.equal(r.baseDate, "2026-11-27");
  assert.match(r.message, /주말/);
  assert.match(r.message, /11월 27일\(금\)/);
});

test("휴장일 → 직전 거래일, 직전 자료도 없으면 빈 상태", () => {
  const r = resolveBaseDate("2026-12-25", ["2026-12-24"]);
  assert.equal(r.status, "holiday");
  assert.equal(r.baseDate, "2026-12-24");
  const none = resolveBaseDate("2026-12-25", []);
  assert.equal(none.baseDate, null);
  assert.match(none.message, /직전 거래일 자료도 없습니다/);
});

test("거래일인데 자료 없음 → 다른 날 자료로 바꾸지 않고 빈 상태", () => {
  const r = resolveBaseDate("2026-11-25", HAVE);
  assert.equal(r.status, "no-data");
  assert.equal(r.baseDate, null);
});
