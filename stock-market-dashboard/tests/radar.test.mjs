import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRadarView } from "../src/lib/radar.mjs";
import { SYNTHETIC_WATCHLIST, syntheticWatchSeries } from "../src/data/syntheticWatchlist.mjs";

const SERIES = syntheticWatchSeries();
const view = (date, extra = {}) => buildRadarView({ watchlist: SYNTHETIC_WATCHLIST, seriesByCode: SERIES, requestedDate: date, ...extra });
const card = (v, code) => v.cards.find((c) => c.code === code);
const cond = (c, id) => c.conditions.find((k) => k.id === id);

test("합성 자료: 코드는 SYN-, 같은 입력이면 같은 값, 휴장일 없음", () => {
  for (const w of SYNTHETIC_WATCHLIST) assert.match(w.code, /^SYN-/);
  assert.deepEqual(syntheticWatchSeries().get("SYN-A"), SERIES.get("SYN-A"));
  assert.equal(SERIES.get("SYN-E").some((r) => r.date === "2026-10-09"), false); // 한글날
});

test("정상 기준일: 카드 5개, 합성 표시, 조건마다 상태·조건식·관측값", () => {
  const v = view("2026-11-27");
  assert.equal(v.isEmpty, false);
  assert.equal(v.cards.length, 5);
  assert.match(v.sourceNote, /합성 데이터/);
  const e = card(v, "SYN-E");
  assert.equal(e.status, "ok");
  for (const k of e.conditions) {
    assert.ok(k.formula.length > 0);
    assert.ok(k.observedText.length > 0);
    assert.ok(["met", "not-met", "insufficient", "not-connected"].includes(k.status));
  }
});

test("거래 급증 상황(SYN-A): 11-27 거래대금 조건 충족, 발생일에 11-27", () => {
  const a = card(view("2026-11-27"), "SYN-A");
  assert.equal(cond(a, "turnover_surge").status, "met");
  assert.ok(a.hits.turnover_surge.includes("2026-11-27"));
});

test("신규 상장(SYN-C): 20일 조건은 자료 부족", () => {
  const c = card(view("2026-11-27"), "SYN-C");
  assert.equal(c.status, "ok");
  for (const id of ["ma_cross", "turnover_surge", "near_high", "bollinger_break"]) assert.equal(cond(c, id).status, "insufficient");
  assert.equal(c.evaluableCount, 0);
});

test("거래량 빈값(SYN-D): 거래대금만 자료 부족, 가격 조건은 계산", () => {
  const d = card(view("2026-11-27"), "SYN-D");
  assert.equal(cond(d, "turnover_surge").status, "insufficient");
  assert.ok(["met", "not-met"].includes(cond(d, "near_high").status));
});

test("상장 전 날짜의 종목은 자료 없음 카드로 맨 뒤", () => {
  const v = view("2026-11-13");
  const c = card(v, "SYN-C");
  assert.equal(c.status, "no-data");
  assert.equal(v.cards.at(-1).code, "SYN-C");
});

test("주말 → 직전 거래일, 자료 범위 밖 → 빈 상태", () => {
  const sat = view("2026-11-28");
  assert.equal(sat.base.baseDate, "2026-11-27");
  assert.equal(sat.base.status, "weekend");
  const later = view("2026-12-03");
  assert.equal(later.isEmpty, true);
  assert.ok(later.emptyReason.length > 0);
});

test("관심종목이 없으면 안내 문구가 있는 빈 상태", () => {
  const v = buildRadarView({ watchlist: [], seriesByCode: new Map(), requestedDate: "2026-11-27" });
  assert.equal(v.isEmpty, true);
  assert.match(v.emptyReason, /관심종목이 없습니다/);
});

test("정렬: 충족 많은 순", () => {
  const ok = view("2026-11-27").cards.filter((c) => c.status === "ok");
  for (let i = 1; i < ok.length; i++) assert.ok(ok[i - 1].metCount >= ok[i].metCount);
});

test("점수 분모는 계산하는 조건 4개(미연결 제외), 카드 조건 목록은 5개이고 외국인·기관 순매수 없음", () => {
  const ok = view("2026-11-27").cards.filter((c) => c.status === "ok");
  assert.ok(ok.length > 0);
  for (const c of ok) {
    assert.equal(c.totalCount, 4);
    assert.match(c.statusText, /^\d\/4 충족 \(계산 가능 \d개\)$/);
    assert.equal(c.conditions.length, 5);
    assert.equal(c.conditions.some((k) => k.id === "krx_flow"), false);
  }
});

test("화면 모델 전체에 매수·매도 판단 표현이 없다", () => {
  assert.doesNotMatch(JSON.stringify(view("2026-11-27")), /매수 신호|매도 신호|목표가|손절|추천|분할매수/);
});
