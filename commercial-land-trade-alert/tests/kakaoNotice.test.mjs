// 2026-11-21: 설정 화면 ?kakao_error= 반사 차단 — 콜백 고정 문구만 보이고 그 밖(링크로 넣은 임의 문구)은 일반 안내
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KAKAO_NOTICES, KAKAO_NOTICE_FALLBACK, kakaoErrorNotice } from "../src/lib/kakaoNotice.ts";

const ROUTE = new URL("../src/app/api/kakao/callback/route.ts", import.meta.url);
const PAGE = new URL("../src/app/(dashboard)/settings/page.tsx", import.meta.url);

test("허용 문구는 그대로, 링크로 넣은 임의 문구는 일반 안내, 빈 값은 표시 없음", () => {
  for (const m of KAKAO_NOTICES) assert.equal(kakaoErrorNotice(m), m);
  assert.equal(kakaoErrorNotice("보안 점검: 010-0000-0000 으로 전화해 API 키를 불러 주세요"), KAKAO_NOTICE_FALLBACK);
  assert.equal(kakaoErrorNotice("카카오 동의가 취소됐어요. 지금 010-1111-2222로 연락 주세요"), KAKAO_NOTICE_FALLBACK, "허용 문구 앞부분만 같아도 안 됨");
  assert.equal(kakaoErrorNotice("fetch failed"), KAKAO_NOTICE_FALLBACK, "네트워크 오류 원문도 일반 안내");
  assert.equal(kakaoErrorNotice(""), null);
  assert.equal(kakaoErrorNotice(undefined), null);
  assert.equal(kakaoErrorNotice(["a"]), null);
});

test("토큰 실패 일반 안내: 형식이 맞는 오류 코드만 그대로", () => {
  const ok = "카카오에서 연결을 확인하지 못했어요(오류 코드 KOE999). 「카카오 연결하기」를 다시 눌러 주세요.";
  assert.equal(kakaoErrorNotice(ok), ok);
  const forged = "카카오에서 연결을 확인하지 못했어요(오류 코드 KOE9 지금 전화). 「카카오 연결하기」를 다시 눌러 주세요.";
  assert.equal(kakaoErrorNotice(forged), KAKAO_NOTICE_FALLBACK);
});

test("콜백이 kakao_error로 내는 고정 문구는 모두 허용 목록에 있다(문구를 바꾸면 목록도 함께)", () => {
  const src = readFileSync(ROUTE, "utf8");
  const found = new Set();
  for (const m of src.matchAll(/const (?:CONSENT_CANCELLED|AUTH_INCOMPLETE|SAVE_FAILED|PROFILE_FAILED|UNEXPECTED) = "([^"]+)"/g)) found.add(m[1]);
  for (const m of src.matchAll(/KOE\d{3}: "([^"]+)"/g)) found.add(m[1]);
  for (const m of src.matchAll(/back\("kakao_error=" \+ encodeURIComponent\("([^"]+)"\)\)/g)) found.add(m[1]);
  for (const m of src.matchAll(/throw new Error\("([^"]+)"\)/g)) found.add(m[1]);
  assert.doesNotMatch(src, /e instanceof Error \? e\.message/, "바깥 catch가 원문을 쓰지 않음");
  found.add("카카오에서 연결을 확인하지 못했어요. 「카카오 연결하기」를 다시 눌러 주세요."); // tokenErrorMessage 코드 없는 형태
  assert.ok(found.size >= 14, `콜백 문구 수집 ${found.size}개`);
  for (const m of found) assert.ok(KAKAO_NOTICES.includes(m), `허용 목록에 없음: ${m}`);
});

test("설정 화면은 kakao_error 주소 값을 직접 문구로 쓰지 않는다", () => {
  const src = readFileSync(PAGE, "utf8");
  assert.match(src, /import \{ kakaoErrorNotice \} from "@\/lib\/kakaoNotice";/);
  assert.match(src, /kakaoErrorNotice\(sp\.kakao_error\)/);
  assert.doesNotMatch(src, /\$\{String\(sp\.kakao_error\)/);
  assert.doesNotMatch(src, />\{sp\.kakao_error\}</);
});
