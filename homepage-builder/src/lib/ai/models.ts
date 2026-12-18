// AI 모델 선택지(화면·서버 공용). 기준: docs/AI_MODEL_CATALOG.md(마지막 확인 2026-12-15) 등급별 추천.
// 주인님 지시(2026-12-18): 기본은 Claude, OpenAI·Claude·Gemini 최신 모델 중 회원이 고른다. 표가 바뀌면 이 파일만 고친다.

export type TextProvider = "anthropic" | "openai" | "gemini";
export type TextModel = { provider: TextProvider; id: string; tier: "저가" | "균형" | "최상급"; label: string; price: string };

export const TEXT_MODELS: TextModel[] = [
  { provider: "anthropic", id: "claude-haiku-5-5", tier: "저가", label: "Claude Haiku 5.5", price: "입력 $0.10 · 출력 $0.50 /100만 토큰" },
  { provider: "anthropic", id: "claude-sonnet-5-5", tier: "균형", label: "Claude Sonnet 5.5", price: "입력 $2 · 출력 $10 /100만 토큰" },
  { provider: "anthropic", id: "claude-opus-5-5", tier: "최상급", label: "Claude Opus 5.5", price: "입력 $4 · 출력 $20 /100만 토큰" },
  { provider: "openai", id: "gpt-6-luna", tier: "저가", label: "GPT-6 Luna", price: "입력 $0.10 · 출력 $0.50 /100만 토큰" },
  { provider: "openai", id: "gpt-6.1-terra", tier: "균형", label: "GPT-6.1 Terra", price: "입력 $1 · 출력 $5 /100만 토큰" },
  { provider: "openai", id: "gpt-6-astra", tier: "최상급", label: "GPT-6 Astra", price: "입력 $10 · 출력 $50 /100만 토큰" },
  { provider: "gemini", id: "gemini-3.5-flash-lite", tier: "저가", label: "Gemini 3.5 Flash-Lite", price: "입력 $0.30 · 출력 $2.50 /100만 토큰" },
  { provider: "gemini", id: "gemini-3.8-flash", tier: "균형", label: "Gemini 3.8 Flash", price: "입력 $0.75 · 출력 $3.75 /100만 토큰" },
  { provider: "gemini", id: "gemini-4-carbon", tier: "최상급", label: "Gemini 4 Carbon", price: "입력 $4 · 출력 $20 /100만 토큰" },
];

export const DEFAULT_TEXT_MODEL = "claude-sonnet-5-5";
export const PROVIDER_LABEL: Record<TextProvider, string> = { anthropic: "Claude", openai: "OpenAI", gemini: "Gemini" };

export function findTextModel(id: string | null | undefined): TextModel {
  return TEXT_MODELS.find((m) => m.id === id) ?? TEXT_MODELS.find((m) => m.id === DEFAULT_TEXT_MODEL)!;
}

export type ImageProvider = "openai" | "gemini";
export type ImageModel = { provider: ImageProvider; id: string; label: string; price: string };

// Claude는 이미지 생성이 없다. Gemini 값은 공용 기준 코드 nanoBananaModels의 등급 이름.
export const IMAGE_MODELS: ImageModel[] = [
  { provider: "gemini", id: "nanobanana-2-2k", label: "Gemini 나노바나나 2 · 2K (추천)", price: "장당 약 $0.05" },
  { provider: "gemini", id: "nanobanana", label: "Gemini 나노바나나 Lite · 1K", price: "장당 약 $0.034" },
  { provider: "gemini", id: "nanobanana-3-2k", label: "Gemini 나노바나나 3 · 2K (최신)", price: "장당 약 $0.05" },
  { provider: "openai", id: "gpt-image-2.5-flare", label: "OpenAI GPT Image 2.5 Flare", price: "OpenAI 가격표 기준" },
  { provider: "openai", id: "gpt-image-2.5-sunburst", label: "OpenAI GPT Image 2.5 Sunburst", price: "OpenAI 가격표 기준" },
];
export const DEFAULT_IMAGE_MODEL = "nanobanana-2-2k";

export function findImageModel(id: string | null | undefined): ImageModel {
  return IMAGE_MODELS.find((m) => m.id === id) ?? IMAGE_MODELS[0];
}

/** 회원 키 이름(공용 user_api_keys.provider). */
export const KEY_PROVIDERS = ["anthropic", "openai", "gemini", "unsplash", "pexels", "pixabay", "vercel_token"] as const;
export type KeyProvider = (typeof KEY_PROVIDERS)[number];
/** 화면에서 잠시 숨기는 키(2026-12-18 주인님 지시: Pexels는 API 키 발급을 하지 않아 숨김). 다시 보이려면 여기서 지운다. */
export const HIDDEN_KEY_PROVIDERS: readonly KeyProvider[] = ["pexels"];
export const KEY_LABEL: Record<KeyProvider, { name: string; use: string; url: string }> = {
  anthropic: { name: "Claude (Anthropic)", use: "문구 바꾸기·주제로 시작(기본 AI)", url: "https://platform.claude.com/settings/keys" },
  openai: { name: "OpenAI", use: "문구 바꾸기·AI 사진", url: "https://platform.openai.com/api-keys" },
  gemini: { name: "Gemini (Google AI Studio)", use: "문구 바꾸기·AI 사진", url: "https://aistudio.google.com/apikey" },
  unsplash: { name: "Unsplash", use: "무료 사진 찾기", url: "https://unsplash.com/oauth/applications" },
  pexels: { name: "Pexels", use: "무료 사진 찾기", url: "https://www.pexels.com/api/" },
  pixabay: { name: "Pixabay", use: "무료 사진 찾기", url: "https://pixabay.com/api/docs/" },
  vercel_token: { name: "Vercel 토큰", use: "내 Vercel 계정으로 공개", url: "https://vercel.com/account/settings/tokens" },
};
