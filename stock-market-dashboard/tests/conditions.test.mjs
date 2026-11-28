import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateAt, occurrences, turnoverOf, CONDITIONS, UNCONNECTED_CONDITIONS } from "../src/lib/conditions.mjs";
import { sma, stdev, bollinger, windowOf } from "../src/lib/indicators.mjs";

/** 손으로 만든 시계열: 날짜는 표시용 번호 */
function mk(closes, turnovers) {
  return closes.map((close, i) => ({
    date: `2026-01-${String(i + 1).padStart(2, "0")}`, // 순서 표시용(달력 검사 안 함)
    close,
    volume: 1000,
    ...(turnovers ? { turnover: turnovers[i] } : {}),
  }));
}
const pick = (rows, id) => rows.find((r) => r.id === id);
const last = (s) => s.length - 1;

test("지표: 구간이 모자라거나 빈값이 있으면 null", () => {
  assert.equal(sma([1, 2, 3], 2, 3), 2);
  assert.equal(sma([1, 2, 3], 1, 3), null);
  assert.equal(sma([1, NaN, 3], 2, 3), null);
  assert.equal(windowOf([1, 2], 5, 1), null);
  assert.equal(stdev([2, 2, 2, 2], 3, 4), 0);
  assert.deepEqual(bollinger([5, 5, 5, 5], 3, 4, 2), { mid: 5, upper: 5, lower: 5 });
});

test("이동평균 교차: 전일 같음(≤) → 당일 위(>)는 충족, 경계 포함", () => {
  const s = mk([...Array(20).fill(100), 110]); // 21거래일
  const r = pick(evaluateAt(s, last(s)), "ma_cross");
  assert.equal(r.status, "met");
  assert.equal(r.observed.prevMaShort, r.observed.prevMaLong); // 전일 정확히 같음
  assert.ok(r.observed.maShort > r.observed.maLong);
  assert.match(r.formula, /MA5 ≤ MA20/);
});

test("이동평균 교차: 이미 위에 있던 경우는 교차가 아님", () => {
  const s = mk(Array.from({ length: 25 }, (_, i) => 100 + i));
  assert.equal(pick(evaluateAt(s, last(s)), "ma_cross").status, "not-met");
});

test("이동평균 교차: 21거래일 미만이면 자료 부족(필요·보유 표시)", () => {
  const s = mk(Array(20).fill(100));
  const r = pick(evaluateAt(s, last(s)), "ma_cross");
  assert.equal(r.status, "insufficient");
  assert.deepEqual(r.observed, { need: 21, have: 20 });
  assert.match(r.observedText, /21거래일 필요, 20거래일 있음/);
});

test("거래대금 급증: 정확히 2배는 충족(≥), 그보다 작으면 미충족", () => {
  const base = Array(20).fill(1e9);
  const met = mk(Array(21).fill(100), [...base, 2e9]);
  assert.equal(pick(evaluateAt(met, 20), "turnover_surge").status, "met");
  const not = mk(Array(21).fill(100), [...base, 1.999e9]);
  const r = pick(evaluateAt(not, 20), "turnover_surge");
  assert.equal(r.status, "not-met");
  assert.match(r.observedText, /배$/);
});

test("거래대금: 평균이 0이면 계산하지 않음, 창 안 빈값도 계산하지 않음", () => {
  const zero = mk(Array(21).fill(100), [...Array(20).fill(0), 5e8]);
  const z = pick(evaluateAt(zero, 20), "turnover_surge");
  assert.equal(z.status, "insufficient");
  assert.match(z.observedText, /평균 거래대금 0/);
  const gap = mk(Array(21).fill(100), [...Array(10).fill(1e9), NaN, ...Array(9).fill(1e9), 3e9]);
  assert.equal(pick(evaluateAt(gap, 20), "turnover_surge").status, "insufficient");
});

test("거래대금 칸 미제공 vs 명시 결측 구분(turnoverOf)", () => {
  assert.equal(turnoverOf({ close: 100, volume: 50 }), 5000); // 칸 없음 → 종가×거래량
  assert.equal(turnoverOf({ close: 100, volume: 50, turnover: undefined }), 5000); // undefined도 미제공
  assert.equal(turnoverOf({ close: 100, volume: 50, turnover: 7000 }), 7000); // 제공값 우선
  for (const bad of [NaN, null, "1e9", Infinity, -Infinity, {}]) {
    assert.ok(Number.isNaN(turnoverOf({ close: 100, volume: 50, turnover: bad })), `turnover=${String(bad)}`);
  }
  assert.ok(Number.isNaN(turnoverOf(null)));
});

test("거래대금: 당일 거래대금이 명시 결측이면 종가·거래량이 정상이어도 자료 부족(대체 계산 안 함)", () => {
  for (const bad of [NaN, null, "2e9", Infinity]) {
    const s = mk(Array(21).fill(100), [...Array(20).fill(1e9), bad]);
    s[20] = { ...s[20], volume: 1e9 }; // 종가×거래량으로 대체하면 1e11 → 충족이 되어 버리는 입력
    const r = pick(evaluateAt(s, 20), "turnover_surge");
    assert.equal(r.status, "insufficient", `당일 turnover=${String(bad)}`);
    assert.match(r.observedText, /빈값/);
  }
});

test("거래대금: 20일 창 안 하루만 명시 결측이어도 자료 부족(검수 실패 사례 재현)", () => {
  const turn = [...Array(10).fill(1e9), NaN, ...Array(9).fill(1e9), 3e9];
  const s = mk(Array(21).fill(100), turn);
  for (const r of s) r.volume = 1e9; // 대체 계산 경로가 살아 있으면 met이 되는 입력
  assert.equal(pick(evaluateAt(s, 20), "turnover_surge").status, "insufficient");
});

test("거래대금 칸 미제공이면 종가×거래량으로 계산하고 경계(정확히 2배) 그대로", () => {
  const s = mk(Array(21).fill(100)); // turnover 칸 없음, 거래량 1000 → 거래대금 100,000
  s[20] = { ...s[20], volume: 2000 }; // 당일 200,000 = 평균 100,000 × 2
  assert.equal(pick(evaluateAt(s, 20), "turnover_surge").status, "met");
  s[20] = { ...s[20], volume: 1999 };
  assert.equal(pick(evaluateAt(s, 20), "turnover_surge").status, "not-met");
});

test("거래대금: 거래량 빈값(null)이면 당일 계산 안 함", () => {
  const s = mk(Array(21).fill(100));
  s[20] = { ...s[20], volume: null };
  assert.ok(Number.isNaN(turnoverOf(s[20])));
  assert.equal(pick(evaluateAt(s, 20), "turnover_surge").status, "insufficient");
});

test("최고 종가 근접: 3% 안은 충족, 밖은 미충족, 최고와 같으면 isHigh", () => {
  const within = mk([...Array(19).fill(900), 1000, 971].slice(-20));
  assert.equal(pick(evaluateAt(within, 19), "near_high").status, "met");
  const out = mk([...Array(18).fill(900), 1000, 969]);
  assert.equal(pick(evaluateAt(out, 19), "near_high").status, "not-met");
  const top = mk([...Array(19).fill(900), 1000]);
  const t = pick(evaluateAt(top, 19), "near_high");
  assert.equal(t.status, "met");
  assert.equal(t.observed.isHigh, true);
});

test("볼린저: 상단과 같으면 미충족(>), 크게 튀면 충족", () => {
  const flat = mk(Array(20).fill(100));
  assert.equal(pick(evaluateAt(flat, 19), "bollinger_break").status, "not-met"); // 표준편차 0, 종가 = 상단
  const spike = mk([...Array(19).fill(100), 130]);
  assert.equal(pick(evaluateAt(spike, 19), "bollinger_break").status, "met");
});

test("0 이하 가격은 빈값으로 보고 계산하지 않음", () => {
  const s = mk([...Array(19).fill(100), 0]);
  for (const id of ["near_high", "bollinger_break"]) assert.equal(pick(evaluateAt(s, 19), id).status, "insufficient");
});

test("KRX·DART 조건은 계산하지 않고 미연결로만 표시", () => {
  const s = mk(Array(30).fill(100));
  const rows = evaluateAt(s, 29);
  for (const u of UNCONNECTED_CONDITIONS) {
    const r = pick(rows, u.id);
    assert.equal(r.status, "not-connected");
    assert.equal(r.observed, null);
  }
  assert.match(pick(rows, "dart_recent").formula, /회원 본인 키/);
  assert.equal(rows.length, CONDITIONS.length + UNCONNECTED_CONDITIONS.length);
});

test("외국인·기관 순매수 조건은 「공식 출처 미확보」로 표시하고 키 연결 약속을 하지 않는다(id·분모 유지)", () => {
  const s = mk(Array(30).fill(100));
  const rows = evaluateAt(s, 29);
  const r = pick(rows, "krx_flow");
  assert.equal(r.id, "krx_flow");
  assert.equal(r.name, "외국인·기관 순매수 연속");
  assert.equal(r.status, "not-connected");
  assert.match(r.formula, /공식 출처 미확보/);
  assert.match(r.observedText, /공식 출처를 아직 확보하지 못해/);
  assert.doesNotMatch(`${r.formula} ${r.observedText}`, /KRX OPEN API|회원 본인 키|키 연결 후/);
  // 다른 조건·분모는 그대로: 계산 조건 4개 + 미연결 2개 = 6개, 순서도 같음
  assert.deepEqual(rows.map((x) => x.id), ["ma_cross", "turnover_surge", "near_high", "bollinger_break", "krx_flow", "dart_recent"]);
  assert.equal(pick(rows, "dart_recent").observedText, "미연결 — 회원 본인 키 연결 후 계산(합성 단계에서는 계산하지 않음)");
});

test("발생일: 최근 N거래일 중 충족한 날짜만", () => {
  const s = mk([...Array(20).fill(100), 110, 111, 112]);
  const hits = occurrences(s, last(s), 7);
  assert.deepEqual(hits.ma_cross, [s[20].date]); // 교차는 첫날만
  assert.ok(Array.isArray(hits.turnover_surge));
});

test("판정 문구에 매수·매도 판단 표현이 없다", () => {
  const s = mk([...Array(20).fill(100), 110]);
  const text = JSON.stringify(evaluateAt(s, 20));
  assert.doesNotMatch(text, /매수 신호|매도 신호|목표가|손절|추천|분할매수/);
});
