// 2026-11-21: OpenAI 요청 실패 — 회원에겐 상태별 고정 안내, 서버 로그엔 type·code만(응답 본문·키 조각 비노출)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openAiFailureLogSummary, openAiFailureMessage } from "../src/lib/ai/openaiErrors.ts";

const KEY_BODY = JSON.stringify({ error: { message: "Incorrect API key provided: sk-proj-ab********************wxyz. You can find your API key at https://platform.openai.com/account/api-keys.", type: "invalid_request_error", code: "invalid_api_key" } });

test("상태별 고정 안내 — 응답 본문을 받지 않으므로 원문이 들어갈 수 없음", () => {
  assert.match(openAiFailureMessage(401), /API 키가 맞지 않거나/);
  assert.match(openAiFailureMessage(403), /API 키가 맞지 않거나/);
  assert.match(openAiFailureMessage(429), /사용 한도/);
  assert.match(openAiFailureMessage(400), /분석 모델/);
  assert.match(openAiFailureMessage(404), /분석 모델/);
  assert.match(openAiFailureMessage(503), /서버가 잠시/);
  assert.equal(openAiFailureMessage(418), "AI 분석 요청이 실패했어요(상태 418). 잠시 뒤 다시 시도해 주세요.");
  assert.equal(openAiFailureMessage(NaN), "AI 분석 요청이 실패했어요(상태 알 수 없음). 잠시 뒤 다시 시도해 주세요.");
});

test("로그 요약은 type·code만 — 메시지·키 조각·주소 없음", () => {
  const s = openAiFailureLogSummary(401, KEY_BODY);
  assert.equal(s, "status=401 type=invalid_request_error code=invalid_api_key");
  for (const leak of ["sk-proj", "wxyz", "Incorrect API key", "platform.openai.com"]) assert.ok(!s.includes(leak), leak);
  assert.equal(openAiFailureLogSummary(502, "<html>Bad gateway</html>"), "status=502");
  assert.equal(openAiFailureLogSummary(500, JSON.stringify({ error: { type: 123, code: null } })), "status=500");
});

test("analyze.ts는 응답 본문을 오류 문구·로그에 넣지 않는다", () => {
  const src = readFileSync(new URL("../src/lib/ai/analyze.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /AI 분석 요청이 실패했습니다\. \(\$\{res\.status\}\) \$\{body\}/);
  assert.match(src, /console\.error\("AI 분석 요청 실패:", openAiFailureLogSummary\(res\.status, body\)\);/);
  assert.match(src, /throw new Error\(openAiFailureMessage\(res\.status\)\);/);
});
