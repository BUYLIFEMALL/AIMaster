import test from "node:test";
import assert from "node:assert/strict";
import { openAiGenerationParams, REASONING_MIN_COMPLETION_TOKENS } from "../lib/ai/openaiParams.ts";
import { DEFAULT_BRIEF, MODELS } from "../lib/studio/config.ts";
import { validateBrief } from "../lib/studio/validation.ts";

test("GPT-6 계열은 temperature·max_tokens 대신 max_completion_tokens(최소 4000)", () => {
  assert.deepEqual(openAiGenerationParams("gpt-6-luna", 1.1, 900), { max_completion_tokens: REASONING_MIN_COMPLETION_TOKENS });
  assert.deepEqual(openAiGenerationParams("gpt-6-luna", 1, 6000), { max_completion_tokens: 6000 });
  assert.deepEqual(openAiGenerationParams("o3", 0.5, 100), { max_completion_tokens: 4000 });
  assert.deepEqual(openAiGenerationParams("gpt-4o-mini", 0.8, 1800), { temperature: 0.8, max_tokens: 1800 });
});

test("종료 예정 OpenAI 모델은 선택지에 없음", () => {
  for (const id of ["gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-4o-mini"]) {
    assert.equal(MODELS.some((m) => m.id === id), false, id);
  }
});

test("옛 모델을 저장해 둔 기획은 새 모델로 바뀌어 통과, 직접 입력한 모델은 그대로", () => {
  const base = { ...DEFAULT_BRIEF, provider: "openai", customModel: false };
  assert.equal(validateBrief({ ...base, model: "gpt-4.1" }, false).model, "gpt-6.1-terra");
  assert.equal(validateBrief({ ...base, model: "gpt-4.1-mini" }, false).model, "gpt-6-luna");
  assert.equal(validateBrief({ ...base, model: "gpt-4.1", customModel: true }, false).model, "gpt-4.1");
});
