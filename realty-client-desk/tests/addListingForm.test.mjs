// 2026-11-20: 매물 등록 폼(일반·후보 모드) — 저장 실패·응답 불명 때 입력이 사라지지 않게 <form action> 자동 초기화를 쓰지 않는다(PLAN E9)
// 보완 1(Mac 검수 msg_85cf368c99b2): key는 성공 응답마다 늘어나는 seq — 성공 다음 실패에서 입력 유지, 연속 성공도 매번 초기화
// 보완 2(Mac 검수 msg_cb3dd3d83b90): seq를 모드별로 — 저장 중 모드가 바뀌어도 늦은 응답은 제출한 모드 폼에만 반영
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INITIAL_FORM_STATE, formModeOf, nextFormState, showResultFor } from "../src/lib/desk/formSeq.ts";

const src = readFileSync(new URL("../src/components/desk/AddListingForm.tsx", import.meta.url), "utf8");
const OK = { success: "매물을 저장했어요." };
const FAIL = { error: "가격(보증금)을 「8억」「3.5억」「5000」처럼 넣어 주세요." };
const UNKNOWN = { error: "저장됐는지 확인하지 못했어요." };
/** 화면에 보이는 폼의 key(컴포넌트와 같은 식) */
const keyOf = (state, mode) => `${mode}-${state.seq[mode]}`;

/** [응답, 제출 모드]를 차례로 흘려 각 단계의 지정 모드 seq를 돌려준다 */
const run = (mode, ...results) => {
  let s = INITIAL_FORM_STATE;
  return results.map((r) => (s = nextFormState(s, r, mode)).seq[mode]);
};

test("같은 모드: 성공 → 실패는 seq 그대로(입력 유지), 연속 성공은 매번 증가, 불명은 유지", () => {
  for (const m of ["n", "c"]) {
    assert.deepEqual(run(m, OK, FAIL), [1, 1], m);
    assert.deepEqual(run(m, OK, OK, OK), [1, 2, 3], m);
    assert.deepEqual(run(m, FAIL, FAIL, OK), [0, 0, 1], m);
    assert.deepEqual(run(m, OK, UNKNOWN, OK), [1, 1, 2], m);
  }
});

test("후보 저장 중 → 일반으로 전환 → 후보 성공 응답 늦게 도착: 지금 보이는 일반 폼 key 그대로(초기화 없음)", () => {
  let s = INITIAL_FORM_STATE;
  const normalKeyBefore = keyOf(s, "n"); // 「후보 비우기」로 일반 폼이 됨
  s = nextFormState(s, OK, "c"); // 늦게 온 후보 성공
  assert.equal(keyOf(s, "n"), normalKeyBefore);
  assert.equal(s.seq.c, 1);
  assert.equal(showResultFor(s, "n"), false, "다른 모드 결과 — 오류 문구라면 일반 폼에 섞지 않음");
});

test("일반 저장 중 → 후보 도착으로 전환 → 일반 성공 응답 늦게 도착: 후보 폼 key 그대로, 후보 버리기 조건 불충족", () => {
  let s = INITIAL_FORM_STATE;
  const candKeyBefore = keyOf(s, "c");
  s = nextFormState(s, OK, "n"); // 늦게 온 일반 성공
  assert.equal(keyOf(s, "c"), candKeyBefore, "후보 폼이 다시 그려지지 않음(회원이 고친 후보 값 유지)");
  assert.equal(s.seq.c, 0);
  assert.equal(s.mode, "n");
  // 컴포넌트의 후보 버리기 조건: seq.c > 0 && mode === "c" && success — 일반 성공으로는 거짓
  assert.equal(s.seq.c > 0 && s.mode === "c" && Boolean(s.success), false);
});

test("늦게 온 실패도 다른 모드 폼을 건드리지 않고, 오류 문구는 제출한 모드에만", () => {
  let s = nextFormState(INITIAL_FORM_STATE, OK, "n");
  s = nextFormState(s, FAIL, "c");
  assert.deepEqual(s.seq, { c: 0, n: 1 });
  assert.equal(showResultFor(s, "c"), true);
  assert.equal(showResultFor(s, "n"), false);
});

test("제출 모드 읽기: 숨은 칸 값 c만 후보, 그 밖은 일반", () => {
  assert.equal(formModeOf("c"), "c");
  assert.equal(formModeOf("n"), "n");
  assert.equal(formModeOf(null), "n");
  assert.equal(formModeOf("x"), "n");
});

test("등록 폼은 <form action>을 쓰지 않고 제출을 직접 처리한다", () => {
  assert.doesNotMatch(src, /<form\s+action=/);
  assert.match(src, /onSubmit=\{\(e\) => \{\s*e\.preventDefault\(\);/);
  assert.match(src, /startTransition\(\(\) => action\(fd\)\)/);
});

test("key는 지금 모드와 그 모드의 seq, 제출 모드는 폼 안 숨은 칸", () => {
  assert.match(src, /key=\{`\$\{mode\}-\$\{state\.seq\[mode\]\}`\}/);
  assert.match(src, /<input type="hidden" name="formMode" value=\{mode\} \/>/);
  assert.match(src, /const submitted = formModeOf\(fd\.get\("formMode"\)\);/);
  assert.match(src, /submitted === "c" \? addCandidateListingAction : addListingAction/);
  assert.match(src, /catch \{\s*return nextFormState\(prev, \{ error: UNKNOWN \}, submitted\);/);
});

test("후보 값 버리기는 후보 모드 성공(seq.c)마다 한 번, 오류 문구는 같은 모드만·성공 문구는 항상", () => {
  assert.match(src, /if \(state\.seq\.c > 0 && state\.mode === "c" && state\.success && isCandidate\) onSaved\?\.\(\);/);
  assert.match(src, /\}, \[state\.seq\.c\]\);/);
  assert.match(src, /\{show && state\.error && /);
  assert.match(src, /\{state\.success && <p/);
});

test("필수 입력(required)은 그대로 — onSubmit은 브라우저 검사를 통과한 뒤에만 실행", () => {
  for (const name of ["title", "dealType", "propertyType", "address", "price"]) {
    assert.match(src, new RegExp(`name="${name}" required`), name);
  }
});
