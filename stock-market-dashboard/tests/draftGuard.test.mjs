import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDraft } from "../src/lib/draftGuard.mjs";

test("권유·판단 표현을 찾고 위치를 알려 준다", () => {
  const r = checkDraft({ pages: [{ headline: "오늘의 추천 종목", sub: "목표가 2만 원" }] });
  assert.equal(r.ok, false);
  const phrases = r.hits.map((h) => h.phrase).sort();
  assert.deepEqual(phrases, ["목표가", "추천 종목"]);
  assert.equal(r.hits.find((h) => h.phrase === "목표가").path, "$.pages[0].sub");
});

test("띄어쓰기를 바꿔도 잡는다", () => {
  assert.equal(checkDraft("지금이기회").ok, false);
  assert.equal(checkDraft("매수  추천").ok, false);
  assert.equal(checkDraft("분할 매수").ok, false);
});

test("사실 용어는 통과: 순매수·매수세·사라지다", () => {
  assert.equal(checkDraft("외국인 순매수 3일 연속, 매수세 유입").ok, true);
  assert.equal(checkDraft("거래가 사라지고 보합으로 끝났습니다").ok, true);
  assert.equal(checkDraft("지금 사라").ok, false);
});

test("빈 값·숫자·null도 오류 없이 통과", () => {
  assert.equal(checkDraft(null).ok, true);
  assert.equal(checkDraft({ a: 1, b: [null, ""], c: { d: true } }).ok, true);
});
