// 2026-11-21(Master msg_1d2544655d4d): 카카오 콜백 — 연결 계정 저장 실패는 고정 안내만, DB 오류 원문을 주소·화면으로 보내지 않는다.
// 모의 시험: 소스에서 고정 문구·되돌아갈 주소를 읽어 back()과 같은 방식으로 이동 주소를 만들고, 예시 DB 오류 원문이 들어가지 않는지 확인.
// 다른 갈래(정상·동의 취소·확인값·권한·키 없음·메시지 동의 누락·그 밖의 실패)는 문구·반환 방식이 그대로인지 소스로 고정.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/app/api/kakao/callback/route.ts", import.meta.url), "utf8");
const BACK = src.match(/const BACK = "([^"]+)"/)[1];
const SAVE_FAILED = src.match(/const SAVE_FAILED = "([^"]+)"/)[1];
/** route.ts의 back(q)와 같은 주소 */
const backUrl = (q) => `${BACK}?${q}#kakao-card`;
const DB_ERROR = 'duplicate key value violates unique constraint "member_platform_accounts_user_platform_key" Key (user_id, platform)=(1f2e…, kakao) already exists';

test("저장 실패: 고정 안내 주소만 — DB 오류 원문·「저장 실패:」 접두 없음", () => {
  assert.match(src, /if \(saveFailed\) return back\("kakao_error=" \+ encodeURIComponent\(SAVE_FAILED\)\);/);
  assert.match(src, /saveFailed = Boolean\(error\);\s*\} catch \{\s*saveFailed = true;/, "반환 오류·예외 모두 같은 처리(A2)");
  assert.doesNotMatch(src, /저장 실패: \$\{error\}/);
  assert.doesNotMatch(src, /throw new Error\([^)]*\berror\b[^)]*\)/, "저장 오류 객체를 예외 문구로 던지지 않음");
  const url = backUrl("kakao_error=" + encodeURIComponent(SAVE_FAILED));
  const shown = decodeURIComponent(new URL(url).searchParams.get("kakao_error"));
  assert.equal(shown, SAVE_FAILED);
  for (const leak of [DB_ERROR, "duplicate key", "member_platform_accounts", "저장 실패:"]) assert.ok(!decodeURIComponent(url).includes(leak), leak);
  assert.ok(url.endsWith("#kakao-card"));
});

test("다른 갈래의 안내·반환 방식은 그대로", () => {
  for (const kept of [
    'return back("kakao=connected");',
    '"카카오 동의가 취소됐어요."',
    '"연결 확인값이 맞지 않아요. 「카카오 연결하기」를 다시 눌러 주세요."',
    '"이 프로그램 이용 권한이 없어요."',
    '"카카오 REST API 키를 먼저 저장해 주세요."',
    '"「카카오톡 메시지 전송」 동의가 빠졌어요. 「카카오 연결하기」를 다시 눌러 동의 화면에서 그 항목에 체크해 주세요(항목이 안 보이면 카카오 개발자 콘솔 동의항목에서 켜 주세요)."',
    'return back("kakao_error=" + encodeURIComponent(UNEXPECTED));',
    'res.cookies.set(STATE_COOKIE, "", { path: "/api/kakao", maxAge: 0 });',
  ]) assert.ok(src.includes(kept), kept);
});

test("저장 실패 확인은 메시지 동의 확인보다 먼저(저장 안 됐는데 동의 안내로 가지 않음)", () => {
  assert.ok(src.indexOf("if (saveFailed) return back") < src.indexOf('if (!granted.includes("talk_message"))'));
});
