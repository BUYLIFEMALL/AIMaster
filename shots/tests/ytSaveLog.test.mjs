// 2026-11-21 MOV-SHOTS-YT-SAVE-LOG — 공용 YouTube 연결 계정 저장 실패 기록 경계
// 기록에는 고정 코드와 DB 오류 코드(5자리)만. 오류 문구·상세·힌트·입력값(토큰)은 남기지 않는다. 반환·연결 동작은 그대로.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sharedSaveFailureLog } from "../src/lib/instagram/connectError.ts";

const helper = readFileSync(new URL("../src/lib/youtube/memberAccount.ts", import.meta.url), "utf8");

test("유튜브 저장 도우미의 기록은 고정 문구 + sharedSaveFailureLog(error) 한 줄뿐", () => {
  const logs = helper.match(/console\.\w+\([^;]*\);/g) ?? [];
  assert.deepEqual(logs, ['console.error("[shots] 공용 YouTube 연결 계정 저장 실패", sharedSaveFailureLog(error));']);
  assert.match(helper, /import \{ sharedSaveFailureLog \} from "@\/lib\/instagram\/connectError";/);
});

test("저장 실패 경로의 동작 유지 — 저장 호출과 반환 없는 기록(예외를 던지지 않음)", () => {
  const fn = helper.slice(helper.indexOf("const { error } = await saveMemberAccount("), helper.indexOf("/** 연결 해제"));
  assert.match(fn, /platform: "youtube"/);
  assert.match(fn, /refreshToken: input\.refreshToken/);
  assert.doesNotMatch(fn, /throw|return /, "실패해도 연결 흐름을 끊지 않음(예전과 같음)");
});

test("같은 호출 모양으로 기록해도 토큰 흉내 값(센티넬)이 나가지 않는다", () => {
  const SENTINEL = "SENTINEL_YT_REFRESH_51d0";
  const lines = [];
  const orig = console.error;
  console.error = (...args) => lines.push(JSON.stringify(args));
  try {
    for (const error of [
      { code: "23514", message: `violates check ${SENTINEL}`, details: `Failing row contains (${SENTINEL})`, hint: SENTINEL },
      { code: SENTINEL, message: SENTINEL },
      new Error(SENTINEL),
    ]) console.error("[shots] 공용 YouTube 연결 계정 저장 실패", sharedSaveFailureLog(error));
  } finally {
    console.error = orig;
  }
  for (const l of lines) assert.doesNotMatch(l, new RegExp(SENTINEL), l);
  assert.deepEqual(JSON.parse(lines[0])[1], { code: "shared_save_failed", dbCode: "23514" });
  assert.deepEqual(JSON.parse(lines[1])[1], { code: "shared_save_failed", dbCode: "other" });
  assert.deepEqual(JSON.parse(lines[2])[1], { code: "shared_save_failed", dbCode: "other" });
});
