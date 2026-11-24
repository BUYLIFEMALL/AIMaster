// 생각 단계가 있는 모델(GPT-5·GPT-6·o 계열)은 temperature 지정과 max_tokens를 거부(400)한다 —
// 공용 기준 openai-request-params(naver-blog-seo-studio/lib/ai/openaiRequestParams.ts)와 같은 규칙(2026-11-24, gpt-6-luna 교체).

/** 추론 모델이 생각 단계까지 쓰고도 답을 낼 수 있게 주는 최소 출력 한도 */
export const REASONING_MIN_COMPLETION_TOKENS = 4000;

export function openAiGenerationParams(model: string, temperature: number, maxTokens: number) {
  if (/^(gpt-5|gpt-6|o\d)/i.test(model.trim())) {
    return { max_completion_tokens: Math.max(maxTokens, REASONING_MIN_COMPLETION_TOKENS) };
  }
  return { temperature, max_tokens: maxTokens };
}
