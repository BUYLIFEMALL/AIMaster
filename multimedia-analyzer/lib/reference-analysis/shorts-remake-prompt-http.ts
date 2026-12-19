import "server-only";

import { createShortsCreativePost, type ShortsCreativeOverrides } from "./shorts-creative-http";
import { generateShortsRemakePrompt } from "./shorts-remake-prompt";
import {
  shortsRemakePromptRequest, type ShortsRemakePromptOutput, type ShortsRemakePromptRequest, type ShortsRemakePromptResult,
} from "./shorts-remake-prompt-contract";

type ModelInput = Omit<ShortsRemakePromptRequest, "authorized" | "geminiCredentialVersion">;

/**
 * 영상 분석 결과(analysis)를 받아 재현 프롬프트 1개 + 고퀄 변형 3개를 만든다.
 * 인증·외부 출처 거절·본문 상한(공용 8 KiB)·회원 본인 키·중복 호출·시간 초과는 createShortsCreativePost가 처리한다.
 * 공급자 호출은 회원 본인 Gemini 키로 1회뿐이다.
 */
export function createShortsRemakePromptPost(overrides: ShortsCreativeOverrides = {}) {
  return createShortsCreativePost({
    schema: shortsRemakePromptRequest,
    progressCode: "remake_prompt_in_progress",
    generate: async ({ input, ...rest }) => {
      const result = await generateShortsRemakePrompt({ input: input as ModelInput, ...rest });
      return "code" in result ? result : { generated: result.generated as ShortsRemakePromptOutput };
    },
    format: (request, generated): ShortsRemakePromptResult => ({
      schemaVersion: 1, geminiCredentialVersion: request.geminiCredentialVersion,
      generation: { kind: "creative_remake_prompt_draft", ...generated },
    }),
  }, overrides);
}
