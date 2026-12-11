// 출처: Threads 포스팅(threads/src) 「게시글 주제 수집」 — 2026-12-06 쇼핑제휴 /trends로 이식(Claude-sns, 주인님 지시). 주제·분류 표는 쓰레드 포스팅과 함께 씀.
/**
 * Threads 포스팅 글 생성 최신 AI 모델 카탈로그 (docs/AI_MODEL_CATALOG.md 2026-11-19 기준).
 * - 종료 예정(gpt-4o-mini 등) 모델을 제외하고 최신 OpenAI GPT-6 및 Gemini 3.8/4 계열을 제공한다.
 * - 클라이언트/서버 공용(키·비밀값 없음).
 */

export type ThreadsTextProvider = "openai" | "gemini";

export type ThreadsTextModelId =
  | "gpt-6.1-terra"
  | "gpt-6-luna"
  | "gpt-6.2-sol"
  | "gpt-6.2-astra"
  | "gemini-3.8-flash"
  | "gemini-3.5-flash-lite"
  | "gemini-4-hydrogen"
  | "gemini-4-neon"
  | "gemini-4-carbon";

export interface ThreadsTextModelOption {
  value: ThreadsTextModelId;
  provider: ThreadsTextProvider;
  label: string;
}

export const THREADS_TEXT_MODEL_OPTIONS: ThreadsTextModelOption[] = [
  { value: "gpt-6.1-terra", provider: "openai", label: "균형(추천) · GPT-6.1 Terra (OpenAI)" },
  { value: "gpt-6-luna", provider: "openai", label: "가성비 · GPT-6 Luna (OpenAI · 빠름)" },
  { value: "gpt-6.2-sol", provider: "openai", label: "고품질 · GPT-6.2 Sol (OpenAI)" },
  { value: "gpt-6.2-astra", provider: "openai", label: "최상급 · GPT-6.2 Astra (OpenAI)" },
  { value: "gemini-3.8-flash", provider: "gemini", label: "균형(추천) · Gemini 3.8 Flash (무료 등급 있음)" },
  { value: "gemini-3.5-flash-lite", provider: "gemini", label: "가성비 · Gemini 3.5 Flash-Lite (무료 등급 있음)" },
  { value: "gemini-4-hydrogen", provider: "gemini", label: "빠른 일상 · Gemini 4 Hydrogen" },
  { value: "gemini-4-neon", provider: "gemini", label: "고품질 · Gemini 4 Neon (결제 연결 키 필요)" },
  { value: "gemini-4-carbon", provider: "gemini", label: "최상급 · Gemini 4 Carbon (결제 연결 키 필요)" },
];

export const DEFAULT_THREADS_TEXT_MODEL: ThreadsTextModelId = "gpt-6.1-terra";
export const COLLECTOR_STRUCTURE_MODEL: ThreadsTextModelId = "gpt-6-luna";

const LEGACY_MODEL_MAP: Record<string, ThreadsTextModelId> = {
  "gpt-4o-mini": "gpt-6-luna",
  "gpt-4.1-mini": "gpt-6-luna",
  "gpt-4o": "gpt-6.1-terra",
  "gpt-4.1": "gpt-6.1-terra",
  "gpt-5": "gpt-6.1-terra",
  "gpt-5-mini": "gpt-6-luna",
  "gemini-2.5-flash": "gemini-3.8-flash",
  "gemini-2.5-pro": "gemini-4-neon",
  "gemini-3.5-flash": "gemini-3.8-flash",
  "gemini-3.7-flash": "gemini-3.8-flash",
};

export function resolveThreadsTextModel(raw?: string | null): ThreadsTextModelOption {
  const key = raw?.trim() ?? "";
  const mapped = LEGACY_MODEL_MAP[key] ?? key;
  return (
    THREADS_TEXT_MODEL_OPTIONS.find((item) => item.value === mapped) ??
    THREADS_TEXT_MODEL_OPTIONS[0]
  );
}

/**
 * 생각 단계가 있는 OpenAI 모델(GPT-5·GPT-6·o 계열)은 temperature와 max_tokens를 거부(400)하므로
 * 공용 규칙(openai-request-params)에 따라 max_completion_tokens만 전송한다.
 */
export const REASONING_MIN_COMPLETION_TOKENS = 4000;

export function openAiGenerationParams(model: string, temperature: number, maxTokens: number) {
  if (/^(gpt-5|gpt-6|o\d)/i.test(model.trim())) {
    return { max_completion_tokens: Math.max(maxTokens, REASONING_MIN_COMPLETION_TOKENS) };
  }
  return { temperature, max_tokens: maxTokens };
}
