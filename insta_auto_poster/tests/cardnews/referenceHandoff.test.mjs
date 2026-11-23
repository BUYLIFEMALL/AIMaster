// 2026-11-23 SNS 담당: shorts-viral-studio/tests/referenceHandoff.test.mjs를 불러오기 경로만 바꿔 재사용(영상 담당 안내 fb39a7756)
// 레퍼런스 대사 넘기기 주소 회귀 시험 — 2026-11-23 영상 담당(MOV-VIRAL-REF-COPY-SYNC). 네트워크·브라우저 없음.
// 이 파일의 src/lib/reference.ts는 원스톱 기준(shorts-onestop-studio/src/lib/reference.ts, 389604fe9)의 사본이다.
// 이모지 반쪽이 남으면 encodeURIComponent가 URIError로 멈춰 화면이 멈추던 문제(원스톱 MOV-ONESTOP-HANDOFF-UNICODE)를 사본에서도 막는지 본다.
// 실행: node --test tests/referenceHandoff.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as ref from "../../src/lib/cardnews/referenceCopy.ts";

const HI = String.fromCharCode(0xd83d);
const LO = String.fromCharCode(0xde00);
const SMILE = "😀";
const lone = (s) => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
const roundTrip = (text, from) => {
  const hash = ref.refHandoffHash(text, from);
  return { hash, text: ref.readRefHandoff(hash), from: ref.readRefHandoffFrom(hash) };
};

test("12,000자 경계에 걸친 이모지: 멈추지 않고 반쪽 없이 앞 글자까지만 넘긴다", () => {
  const text = "가".repeat(ref.REF_HANDOFF_MAX - 1) + SMILE;
  let got;
  assert.doesNotThrow(() => { got = roundTrip(text, ""); });
  assert.equal(got.text, "가".repeat(ref.REF_HANDOFF_MAX - 1));
  assert.equal(lone(got.text), false);
});

test("경계 안쪽 이모지는 그대로 남는다(정상 유니코드 보존)", () => {
  const text = "가".repeat(ref.REF_HANDOFF_MAX - 2) + SMILE;
  assert.equal(roundTrip(text, "").text, text);
});

test("보낸 곳 이름 40자 경계 이모지: 멈추지 않고 반쪽 없이 자른다", () => {
  let got;
  assert.doesNotThrow(() => { got = roundTrip("대사", "가".repeat(39) + SMILE); });
  assert.equal(got.from, "가".repeat(39));
  assert.equal(roundTrip("대사", "가".repeat(38) + SMILE).from, "가".repeat(38) + SMILE);
});

test("대사·보낸 곳의 짝 없는 반쪽(앞·가운데·끝): 예외 없이 빼고 정상 이모지는 보존", () => {
  for (const bad of [HI, LO]) {
    for (const [text, from] of [
      [`${bad}대사입니다${SMILE}`, `${bad}보낸곳`],
      [`대사${bad}입니다${SMILE}`, `보낸${bad}곳`],
      [`대사입니다${SMILE}${bad}`, `보낸곳${bad}`],
    ]) {
      let got;
      assert.doesNotThrow(() => { got = roundTrip(text, from); });
      assert.equal(got.text, `대사입니다${SMILE}`);
      assert.equal(got.from, "보낸곳");
      assert.equal(lone(got.text) || lone(got.from), false);
    }
  }
});

test("정상 왕복: 기호·줄바꿈·& 가 섞여도 값이 그대로 온다", () => {
  const text = "첫 줄 & 둘째=값\n셋째 줄 #태그 😀";
  const got = roundTrip(`  ${text}  `, " INSTA [떡상] 리메이크 ");
  assert.equal(got.text, text);
  assert.equal(got.from, "INSTA 떡상 리메이크");
  assert.ok(got.hash.startsWith(`#${ref.REF_HASH}=`));
});

test("옛 주소(보낸 곳 없음·직접 만든 주소)도 그대로 읽는다", () => {
  const old = `#${ref.REF_HASH}=${encodeURIComponent("옛 대사입니다")}`;
  assert.equal(ref.readRefHandoff(old), "옛 대사입니다");
  assert.equal(ref.readRefHandoffFrom(old), "");
  const withFrom = `${old}&${ref.REF_FROM}=${encodeURIComponent("옛 프로그램")}`;
  assert.equal(ref.readRefHandoffFrom(withFrom), "옛 프로그램");
  assert.equal(ref.refHandoffHash("옛 대사입니다"), old, "보낸 곳 없이 만든 주소 모양은 예전과 같다");
});

test("넘기기 주소가 아니거나 깨진 주소는 빈 값", () => {
  for (const h of ["", "#", "#x=1", `#${ref.REF_HASH}=%E0%A4%A`, `#${ref.REF_HASH}=%ED%A0%BD`]) {
    assert.equal(lone(ref.readRefHandoff(h)), false, h);
  }
  assert.equal(ref.readRefHandoff("#x=1"), "");
  assert.equal(ref.readRefHandoff(`#${ref.REF_HASH}=%E0%A4%A`), "");
});
