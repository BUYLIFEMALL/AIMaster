// AI 추천에 쓸 모델 선택지 — 회원이 OpenAI·Claude·Gemini 3종 중 최신 모델을 고른다(본인 키).
// 근거: docs/AI_MODEL_CATALOG.md (마지막 확인 2026-12-15). 제공자마다 저가·중가(기본)·최상급 3등급.
import type { AiProvider } from "@/lib/apiKeys";

export type ModelOption = { id: string; label: string };
export type ProviderModels = { provider: AiProvider; name: string; models: ModelOption[]; default: string };

export const PROVIDER_MODELS: ProviderModels[] = [
  {
    provider: "anthropic",
    name: "Claude",
    default: "claude-sonnet-5-5",
    models: [
      { id: "claude-haiku-5-5", label: "가성비 · Claude Haiku 5.5" },
      { id: "claude-sonnet-5-5", label: "균형(추천) · Claude Sonnet 5.5" },
      { id: "claude-opus-5-5", label: "최고 품질 · Claude Opus 5.5" },
    ],
  },
  {
    provider: "openai",
    name: "OpenAI",
    default: "gpt-6.1-terra",
    models: [
      { id: "gpt-6-luna", label: "가성비 · GPT-6 Luna" },
      { id: "gpt-6.1-terra", label: "균형(추천) · GPT-6.1 Terra" },
      { id: "gpt-6-astra", label: "최고 품질 · GPT-6 Astra" },
    ],
  },
  {
    provider: "gemini",
    name: "Gemini",
    default: "gemini-3.8-flash",
    models: [
      { id: "gemini-3.5-flash-lite", label: "가성비 · Gemini 3.5 Flash-Lite" },
      { id: "gemini-3.8-flash", label: "균형(추천) · Gemini 3.8 Flash" },
      { id: "gemini-4-carbon", label: "최고 품질 · Gemini 4 Carbon" },
    ],
  },
];

export const DEFAULT_PROVIDER: AiProvider = "anthropic";

/** 제공자·모델이 선택지에 있는 값인지 확인하고, 아니면 그 제공자 기본값으로. */
export function resolveModel(provider: AiProvider, model: unknown): string {
  const pm = PROVIDER_MODELS.find((p) => p.provider === provider);
  if (!pm) return "";
  const m = String(model ?? "").trim();
  return pm.models.some((x) => x.id === m) ? m : pm.default;
}
