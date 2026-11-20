// 2026-11-20: 매물 등록 폼(일반·후보 모드) — 저장 실패·응답 불명 때 입력이 사라지지 않게 <form action> 자동 초기화를 쓰지 않는다(PLAN E9)
// 보완(Mac 검수 msg_85cf368c99b2): key는 성공 응답마다 늘어나는 seq — 성공 다음 실패에서 입력 유지, 연속 성공도 매번 초기화
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INITIAL_FORM_STATE, nextFormState } from "../src/lib/desk/formSeq.ts";

const src = readFileSync(new URL("../src/components/desk/AddListingForm.tsx", import.meta.url), "utf8");
const OK = { success: "매물을 저장했어요." };
const FAIL = { error: "가격(보증금)을 「8억」「3.5억」「5000」처럼 넣어 주세요." };
const UNKNOWN = { error: "저장됐는지 확인하지 못했어요." };

/** 응답을 차례로 흘려 각 단계의 seq(=폼 key 앞부분)를 돌려준다 */
const run = (...results) => {
  let s = INITIAL_FORM_STATE;
  return results.map((r) => (s = nextFormState(s, r)).seq);
};

test("성공 → 실패: 실패 때 seq 그대로(같은 폼, 입력 유지)", () => {
  assert.deepEqual(run(OK, FAIL), [1, 1]);
});

test("성공 → 성공(같은 문구): 매번 seq 증가(매번 새 폼으로 초기화)", () => {
  assert.deepEqual(run(OK, OK, OK), [1, 2, 3]);
});

test("실패 → 실패 → 성공, 응답 불명: 성공 때만 증가", () => {
  assert.deepEqual(run(FAIL, FAIL, OK), [0, 0, 1]);
  assert.deepEqual(run(OK, UNKNOWN, OK), [1, 1, 2]);
});

test("상태에는 마지막 응답의 문구만 남는다(성공 문구가 실패 뒤에 남지 않음)", () => {
  const s = nextFormState(nextFormState(INITIAL_FORM_STATE, OK), FAIL);
  assert.equal(s.success, undefined);
  assert.equal(s.error, FAIL.error);
});

test("등록 폼은 <form action>을 쓰지 않고 제출을 직접 처리한다", () => {
  assert.doesNotMatch(src, /<form\s+action=/);
  assert.match(src, /onSubmit=\{\(e\) => \{\s*e\.preventDefault\(\);/);
  assert.match(src, /startTransition\(\(\) => action\(fd\)\)/);
});

test("key는 seq와 모드(일반 n·후보 c) — 성공 문구에 묶이지 않음", () => {
  assert.match(src, /key=\{`\$\{state\.seq\}-\$\{isCandidate \? "c" : "n"\}`\}/);
  assert.doesNotMatch(src, /key=\{`\$\{state\.success/);
});

test("일반·후보 모드 모두 같은 응답 처리(nextFormState), 응답 불명은 자동 재시도 없이 안내", () => {
  assert.match(src, /nextFormState\(prev, await \(isCandidate \? addCandidateListingAction : addListingAction\)\(prev, fd\)\)/);
  assert.match(src, /catch \{\s*return nextFormState\(prev, \{ error: UNKNOWN \}\);/);
});

test("후보 값 버리기는 성공 응답(seq)마다 한 번", () => {
  assert.match(src, /if \(state\.seq > 0 && state\.success && isCandidate\) onSaved\?\.\(\);/);
  assert.match(src, /\}, \[state\.seq\]\);/);
});

test("필수 입력(required)은 그대로 — onSubmit은 브라우저 검사를 통과한 뒤에만 실행", () => {
  for (const name of ["title", "dealType", "propertyType", "address", "price"]) {
    assert.match(src, new RegExp(`name="${name}" required`), name);
  }
});
