// 복사 안내 조사(을/를) 시험. 실제 화면에 쓰는 이름표만 넣는다(S-26-E3-2).
import { test } from "node:test";
import assert from "node:assert/strict";
import { hasFinalConsonant, withObjectParticle } from "../lib/josa.ts";

test("화면 이름표: 받침에 맞는 조사", () => {
  assert.equal(withObjectParticle("글"), "글을");
  assert.equal(withObjectParticle("HTML 코드"), "HTML 코드를");
  assert.equal(withObjectParticle("한 줄 소개"), "한 줄 소개를");
  assert.equal(withObjectParticle("상세 본문"), "상세 본문을");
  assert.equal(withObjectParticle("상품명 후보 1"), "상품명 후보 1을");
  assert.equal(withObjectParticle("상품명 후보 2"), "상품명 후보 2를");
  assert.equal(withObjectParticle("SNS 바이럴 문구 3"), "SNS 바이럴 문구 3을");
  assert.equal(withObjectParticle("SNS 바이럴 문구 5"), "SNS 바이럴 문구 5를");
});

test("숫자 0~9 읽기 받침", () => {
  const want = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  for (const [d, f] of Object.entries(want)) assert.equal(hasFinalConsonant(`후보 ${d}`), f, d);
});

test("끝 문장부호·공백은 건너뛰고, 판단 못 하면 병기", () => {
  assert.equal(withObjectParticle("「문구」"), "「문구」를");
  assert.equal(withObjectParticle("HTML"), "HTML을(를)");
  assert.equal(withObjectParticle(""), "을(를)");
});
