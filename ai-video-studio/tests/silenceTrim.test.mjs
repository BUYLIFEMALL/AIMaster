// 공용 모듈 browser-silence-trim (2026-11-25 영상 자동화 플랜 M1)
import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SILENCE_TRIM, KEEP_GAP_S, SILENCE_MIN_S, findSilences, normalizeSilenceTrim, shouldTrimGap, silenceTrimLabel,
} from "../lib/clip/silenceTrim.ts";
import { buildPieces, findSilences as findFromPlan, piecesSeconds } from "../lib/clip/clipPlan.ts";

const SEGS = [
  { start: 0, end: 4, text: "첫 문장입니다" },
  { start: 4.6, end: 8, text: "둘째 문장입니다" }, // 쉼 0.6초
  { start: 10, end: 14, text: "셋째 문장입니다" }, // 쉼 2.0초
  { start: 14.25, end: 18, text: "넷째 문장입니다" }, // 쉼 0.25초
];

test("기본값은 예전과 같다(1.2초 → 0.3초)", () => {
  assert.deepEqual(DEFAULT_SILENCE_TRIM, { minSilence: 1.2, keepGap: 0.3 });
  assert.equal(SILENCE_MIN_S, 1.2);
  assert.equal(KEEP_GAP_S, 0.3);
  assert.equal(silenceTrimLabel(DEFAULT_SILENCE_TRIM), "1.2초 넘는 쉼을 0.3초로");
});

test("옵션 생략 = 기본값과 같은 결과(회귀)", () => {
  assert.deepEqual(buildPieces(SEGS, 0, 3, true), buildPieces(SEGS, 0, 3, true, DEFAULT_SILENCE_TRIM));
});

test("기본값: 2.0초 쉼만 줄이고 0.6·0.25초는 그대로", () => {
  const on = piecesSeconds(buildPieces(SEGS, 0, 3, true));
  const off = piecesSeconds(buildPieces(SEGS, 0, 3, false));
  assert.ok(Math.abs(off - on - 1.7) < 0.02, `${off} - ${on}`); // 2.0 → 0.3
});

test("0.5초 기준이면 0.6초 쉼도 줄인다", () => {
  const def = piecesSeconds(buildPieces(SEGS, 0, 3, true));
  const tight = piecesSeconds(buildPieces(SEGS, 0, 3, true, { minSilence: 0.5, keepGap: 0.3 }));
  assert.ok(Math.abs(def - tight - 0.3) < 0.02, `${def} - ${tight}`); // 0.6 → 0.3
});

test("0.2초 기준: 0.25초 쉼도 대상이지만 남길 쉼이 0.15로 줄어 길어지지 않는다", () => {
  const o = normalizeSilenceTrim({ minSilence: 0.2, keepGap: 0.3 });
  assert.deepEqual(o, { minSilence: 0.2, keepGap: 0.15 });
  const off = piecesSeconds(buildPieces(SEGS, 0, 3, false));
  const on = piecesSeconds(buildPieces(SEGS, 0, 3, true, o));
  assert.ok(on < off);
});

test("남길 쉼 0.1초", () => {
  const def = piecesSeconds(buildPieces(SEGS, 0, 3, true));
  const short = piecesSeconds(buildPieces(SEGS, 0, 3, true, { minSilence: 1.2, keepGap: 0.1 }));
  assert.ok(Math.abs(def - short - 0.2) < 0.02, `${def} - ${short}`);
});

test("범위 밖·숫자 아닌 값 정리", () => {
  assert.deepEqual(normalizeSilenceTrim({ minSilence: 5, keepGap: 1 }), { minSilence: 1.2, keepGap: 0.3 });
  assert.deepEqual(normalizeSilenceTrim({ minSilence: 0, keepGap: 0 }), { minSilence: 0.2, keepGap: 0.1 });
  assert.deepEqual(normalizeSilenceTrim({ minSilence: Number.NaN, keepGap: "x" }), DEFAULT_SILENCE_TRIM);
  assert.deepEqual(normalizeSilenceTrim(null), DEFAULT_SILENCE_TRIM);
});

test("줄일지 판정은 기준보다 길 때만", () => {
  assert.equal(shouldTrimGap(1.2, DEFAULT_SILENCE_TRIM), false);
  assert.equal(shouldTrimGap(1.21, DEFAULT_SILENCE_TRIM), true);
});

test("무음 끄면 옵션과 상관없이 원본 그대로", () => {
  assert.deepEqual(buildPieces(SEGS, 0, 3, false, { minSilence: 0.2, keepGap: 0.1 }), buildPieces(SEGS, 0, 3, false));
});

// Mac 반례 msg_bb1beef5cfdb(2026-11-25): 소수 오차로 정확히 0.20초 쉼이 잘림 / 남길 쉼 0.15가 0.01초 시간표에서 0.14·0.16이 됨
const pair = (a, b) => [{ start: a - 2, end: a, text: "앞 문장입니다" }, { start: b, end: b + 2, text: "뒤 문장입니다" }];
const cutAt02 = { minSilence: 0.2, keepGap: 0.15 };
const keptGap = (segs, opts) => {
  const p = buildPieces(segs, 0, 1, true, opts);
  // 앞 문장 마지막 조각과 뒤 문장 첫 조각 사이에 남은 쉼(최종 시간표 0.01초 단위로)
  const i = p.findIndex((x) => x.end > segs[0].end - 1e-9);
  return Math.round((p[i].end - segs[0].end) * 100) + Math.round((segs[1].start - p[i + 1].start) * 100);
};

test("반례 1: 정확히 0.20초 쉼은 위치와 상관없이 그대로(0.19도 그대로), 0.21·0.25는 줄임", () => {
  for (const a of [0.1, 1.3, 4.0, 17.7, 18.49, 123.45, 599.8]) {
    const len = (g) => piecesSeconds(buildPieces(pair(a, Math.round((a + g) * 100) / 100), 0, 1, true, cutAt02));
    const raw = (g) => piecesSeconds(buildPieces(pair(a, Math.round((a + g) * 100) / 100), 0, 1, false));
    assert.equal(len(0.2), raw(0.2), `0.20초 @${a}`);
    assert.equal(len(0.19), raw(0.19), `0.19초 @${a}`);
    assert.ok(len(0.21) < raw(0.21), `0.21초 @${a}`);
    assert.ok(len(0.25) < raw(0.25), `0.25초 @${a}`);
  }
  assert.equal(shouldTrimGap(4.2 - 4.0, cutAt02), false);
});

test("반례 2: 남길 쉼 0.15초가 0.01초 시간표에서도 0.15", () => {
  assert.equal(keptGap(pair(18.49, 18.7), cutAt02), 15);
  for (const a of [0.1, 4.0, 17.77, 18.49, 99.99]) for (const g of [0.21, 0.25, 0.5, 1.0]) {
    assert.equal(keptGap(pair(a, Math.round((a + g) * 100) / 100), cutAt02), 15, `@${a}+${g}`);
  }
  for (const keep of [0.1, 0.15, 0.2, 0.25, 0.3]) {
    assert.equal(keptGap(pair(18.49, 20.0), { minSilence: 1.2, keepGap: keep }), Math.round(keep * 100), `남길 쉼 ${keep}`);
  }
});

test("기본값 효과: 1.2초 넘는 쉼만 0.3초로, 자막 조각은 문장 안에서 이어짐", () => {
  const segs = pair(10, 12.5); // 2.5초 쉼
  const p = buildPieces(segs, 0, 1, true);
  assert.equal(keptGap(segs, undefined), 30);
  for (let i = 0; i + 1 < p.length; i++) assert.ok(p[i].end <= p[i + 1].start + 1e-9 || Math.abs(p[i].end - p[i + 1].start) < 1e-9);
  assert.equal(piecesSeconds(buildPieces(pair(10, 11.2), 0, 1, true)), piecesSeconds(buildPieces(pair(10, 11.2), 0, 1, false)));
});

test("무음 찾기: 예전 이름으로도 같은 함수, 전체 무음·소리 없음", () => {
  assert.equal(findFromPlan, findSilences);
  const rate = 1000;
  assert.deepEqual(findSilences(new Float32Array(3 * rate), rate), [[0, 3]]);
  const loud = new Float32Array(2 * rate).fill(0.5);
  assert.deepEqual(findSilences(loud, rate), []);
  assert.deepEqual(findSilences(new Float32Array(0), rate), []);
});
