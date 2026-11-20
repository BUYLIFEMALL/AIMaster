// 2026-11-21 MOV-SHOTS-YT-SAVE-LOG — 공용 YouTube 연결 계정 저장 실패 기록 경계
// A2(Master msg_f5d67388afe2): 실제 saveMemberAccount는 오류를 문구 문자열로만 돌려준다 → 기록은 고정 shared_save_failed/other.
// 오류 문구·상세·입력값(토큰)은 남기지 않고, 반환·연결 동작은 그대로. DB 오류 번호(SQLSTATE) 전달은 공용 계약 별도 안건.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { saveMemberAccount } from "../src/lib/memberIntegrations.ts";
import { sharedSaveFailureLog } from "../src/lib/instagram/connectError.ts";

const helper = readFileSync(new URL("../src/lib/youtube/memberAccount.ts", import.meta.url), "utf8");
const SENTINEL = "SENTINEL_YT_REFRESH_51d0";

// 공용 저장 함수가 실제로 부르는 모양(select…maybeSingle → upsert)만 흉내 내는 모의 DB. upsert는 PostgREST 오류 객체를 돌려준다.
function failingAdmin(dbError) {
  const calls = [];
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: null, error: null }) };
  return {
    calls,
    from: (table) => ({
      ...chain,
      upsert: async (row, opts) => {
        calls.push({ table, row, opts });
        return { data: null, error: dbError };
      },
    }),
  };
}

const input = {
  userId: "u1",
  platform: "youtube",
  externalId: "UCx",
  username: "ch",
  accessToken: `${SENTINEL}-access`,
  refreshToken: `${SENTINEL}-refresh`,
  tokenExpiresAt: "2026-11-21T00:00:00Z",
  grantedScopes: ["https://www.googleapis.com/auth/youtube.upload"],
  appRef: "client-1",
  connectedVia: "auto-shorts-posting",
};

test("도우미의 기록은 고정 문구 + sharedSaveFailureLog(error) 한 줄뿐, 실패해도 던지거나 끊지 않음", () => {
  const logs = helper.match(/console\.\w+\([^;]*\);/g) ?? [];
  assert.deepEqual(logs, ['console.error("[shots] 공용 YouTube 연결 계정 저장 실패", sharedSaveFailureLog(error));']);
  const fn = helper.slice(helper.indexOf("const { error } = await saveMemberAccount("), helper.indexOf("/** 연결 해제"));
  assert.doesNotMatch(fn, /throw|return /, "실패해도 연결 흐름을 끊지 않음(예전과 같음)");
  assert.doesNotMatch(helper, /DB 오류 코드\(5자리\)만/, "SQLSTATE 보존 주장 정정");
});

test("실제 saveMemberAccount 실패(23514·기타) → 반환은 문구 문자열 그대로, 기록은 shared_save_failed/other 고정·원문 비노출", async () => {
  for (const dbError of [
    { code: "23514", message: `new row violates check constraint ${SENTINEL}`, details: `Failing row contains (${SENTINEL})`, hint: SENTINEL },
    { code: "XX000", message: `internal ${SENTINEL}` },
    { message: `network ${SENTINEL}` },
  ]) {
    const admin = failingAdmin(dbError);
    const result = await saveMemberAccount(admin, input);
    // 반환 제어 유지: 공용 계약 그대로 { error: 문구 문자열 }
    assert.deepEqual(result, { error: dbError.message });
    assert.equal(admin.calls.length, 1, "저장은 한 번만 시도(재시도 없음)");

    const lines = [];
    const orig = console.error;
    console.error = (...args) => lines.push(JSON.stringify(args));
    try {
      // 도우미와 같은 호출 모양
      if (result.error) console.error("[shots] 공용 YouTube 연결 계정 저장 실패", sharedSaveFailureLog(result.error));
    } finally {
      console.error = orig;
    }
    assert.equal(lines.length, 1);
    assert.doesNotMatch(lines[0], new RegExp(SENTINEL), lines[0]);
    assert.deepEqual(JSON.parse(lines[0]), ["[shots] 공용 YouTube 연결 계정 저장 실패", { code: "shared_save_failed", dbCode: "other" }]);
  }
});

test("저장 성공이면 error null → 기록 없음", async () => {
  const admin = failingAdmin(null);
  assert.deepEqual(await saveMemberAccount(admin, input), { error: null });
});
