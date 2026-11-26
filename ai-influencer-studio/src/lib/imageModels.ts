// 이미지 모델 선택(화면·서버 공용) — 2026-11-20, CC-SNS-01.
//   R3 1단계(주인님 「진행해보자」): Gemini 3개 중 고르기. 모델 이름·화질 규칙은 공용 사본 ./nanoBananaModels.ts(기준 ai-image-studio) 그대로 — 그 파일은 고치지 않는다.
//   R3 3-A(주인님 「선택지를 넓혀서 다 추가해」·「실사 인물이 뛰어난 곳으로 정해」, Master msg_5bb366291b3e·msg_dc66f129c110): OpenAI 편집 모델 3개.
//     OpenAI 모델 ID·참조 전송·크기·화질은 공식 편집 API 문서에서 하나씩 확인한 것만 쓴다(PLAN6 「R3-타사」·「R3-실사」).
//     화면 표시 이름(평가 사이트 이름 「GPT Image 2.6 Sunburst (max)」 등)과 API 모델 ID(`gpt-image-2.6-sunburst`)는 다르다 — 아래 model 칸이 실제로 보내는 값이다.
// 주인님 결정(2026-11-20): 기본은 최고 품질(지금까지 쓰던 Gemini 3 Pro Image) 유지. Gemini Lite는 Master 판정으로 이번에는 유지(비교 시험 뒤 재검토).
// Master 판정(msg_fb385d6793d7): 모델을 고르지 않은 요청은 지금과 완전히 같게(3 Pro·화질 값 그대로).
//   고른 요청은 서버 허용 목록과 모델별 규칙을 통과해야 하고, 통과하지 못하면 키 조회·모델 호출 없이 거절한다(조용히 바꾸지 않는다).
// 2026-11-23(주인님 「Replicate와 fal 둘다 선택」·「GPT Image는 직접」): Replicate·fal 모델 추가, OpenAI는 사진이 없으면 생성 API.
//   근거·명세: docs/HANDOFF_20261123_IMAGE_REALISM_MODELS.md. 실제 호출은 ./hostedImage.ts.
// ★ 각 모델이 인물 참조 사진을 받아 같은 인물을 얼마나 지키는지는 아직 실제로 비교하지 않았다(R3 2단계 비교 예정).
import { NANO_BANANA_MODEL_CONFIGS, type ImageSizeOption, type NanoBananaModelType } from "./nanoBananaModels";

export const IMAGE_PROVIDERS = ["gemini", "openai", "replicate", "fal"] as const;
export type ImageProvider = (typeof IMAGE_PROVIDERS)[number];
export type HostedProvider = "replicate" | "fal";
export type HostedFamily = "seedream" | "seedream-55" | "grok" | "mai" | "z-image-turbo";
export const PROVIDER_NAME: Record<ImageProvider, string> = { gemini: "Gemini", openai: "OpenAI", replicate: "Replicate", fal: "fal" };
/** 플랫폼·모델별 참고 사진 수와 요청 지시문 상한. 없는 조합은 그 플랫폼에서 제공하지 않는다. */
export const HOSTED_LIMITS: Record<HostedProvider, Partial<Record<HostedFamily, { maxRefs: number; promptMax: number }>>> = {
  replicate: { seedream: { maxRefs: 10, promptMax: 4000 }, grok: { maxRefs: 1, promptMax: 8000 } },
  fal: {
    mai: { maxRefs: 5, promptMax: 32000 },
    seedream: { maxRefs: 10, promptMax: 4000 },
    "seedream-55": { maxRefs: 10, promptMax: 4000 },
    grok: { maxRefs: 5, promptMax: 8000 },
    "z-image-turbo": { maxRefs: 1, promptMax: 4000 },
  },
};
export type ImageTier =
  | "top" | "balanced" | "value" | "openai-26-sunburst" | "openai-25-sunburst" | "openai-25-flare"
  | "replicate-seedream-5-pro" | "replicate-grok-2" | "fal-mai-27" | "fal-seedream-5-pro" | "fal-seedream-55" | "fal-grok-2"
  | "fal-z-image-turbo";

type GeminiOption = { tier: ImageTier; provider: "gemini"; nb: NanoBananaModelType; label: string; note: string };
type OpenAIOption = {
  tier: ImageTier; provider: "openai";
  /** 실제 API 모델 ID(공식 편집 API 문서의 model 목록에 있는 값) */
  model: string;
  /** 원하는 크기(WIDTHxHEIGHT)를 받는다고 문서에 적힌 모델인가 — 아니면 표준 크기 3개만 쓴다 */
  customSize: boolean;
  label: string; note: string;
};
type HostedOption = { tier: ImageTier; provider: HostedProvider; family: HostedFamily; maxRefs: number; label: string; note: string };
export type ImageModelOption = GeminiOption | OpenAIOption | HostedOption;
const hosted = (tier: ImageTier, provider: HostedProvider, family: HostedFamily, label: string, note: string): HostedOption =>
  ({ tier, provider, family, maxRefs: HOSTED_LIMITS[provider][family]!.maxRefs, label: `${PROVIDER_NAME[provider]} · ${label}`, note });

/** 서버 허용 목록이자 화면 순서: Gemini(기본) → OpenAI 직접 → Replicate → fal */
export const IMAGE_MODELS: readonly ImageModelOption[] = [
  { tier: "top", provider: "gemini", nb: "nanobanana-pro", label: "최고 품질 · Gemini 3 Pro Image", note: "지금까지 쓰던 기본 모델" },
  { tier: "balanced", provider: "gemini", nb: "nanobanana-2-2k", label: "균형 · Gemini Nano Banana 2.1", note: "비용이 최고 품질의 약 1/4(1K 기준)" },
  { tier: "value", provider: "gemini", nb: "nanobanana", label: "가성비 · Gemini 3.1 Flash-Lite Image", note: "가장 저렴 · 1K만 지원" },
  { tier: "openai-26-sunburst", provider: "openai", model: "gpt-image-2.6-sunburst", customSize: false, label: "OpenAI · GPT Image 2.6 Sunburst", note: "평가 사이트 생성 1위 · 세로는 2:3(1024x1536)으로 나옴" },
  { tier: "openai-25-sunburst", provider: "openai", model: "gpt-image-2.5-sunburst", customSize: true, label: "OpenAI · GPT Image 2.5 Sunburst", note: "평가 사이트 상위권 · 비율 그대로" },
  { tier: "openai-25-flare", provider: "openai", model: "gpt-image-2.5-flare", customSize: true, label: "OpenAI · GPT Image 2.5 Flare", note: "평가 사이트 상위권 · 비율 그대로" },
  hosted("replicate-seedream-5-pro", "replicate", "seedream", "Seedream 5.0 Pro", "참고 사진 10장까지 · 약 200만 화소"),
  hosted("replicate-grok-2", "replicate", "grok", "Grok Imagine 2.0", "참고 사진 1장 · 사진이 있으면 그 사진 비율로 나옴"),
  hosted("fal-mai-27", "fal", "mai", "MAI Image 2.7", "실사 인물 상위권 · 참고 사진 5장까지 · 미리보기 모델"),
  hosted("fal-seedream-5-pro", "fal", "seedream", "Seedream 5.0 Pro", "참고 사진 10장까지 · 9:16은 1080x1920"),
  hosted("fal-seedream-55", "fal", "seedream-55", "Seedream 5.5", "사진 없이 생성하거나 참고 사진으로 편집 · 9:16은 1080x1920"),
  hosted("fal-grok-2", "fal", "grok", "Grok Imagine 2.0", "참고 사진 5장까지 · 비율 그대로"),
  hosted("fal-z-image-turbo", "fal", "z-image-turbo", "Z-Image Turbo (테스트용)", "사진 없이 생성하거나 참고 사진 1장으로 편집"),
];

/** 아무것도 고르지 않은 회원 = 지금까지와 같은 모델 */
export const DEFAULT_IMAGE_TIER: ImageTier = "top";

/** 브라우저에 고른 값을 둘 때의 이름 */
export const IMAGE_TIER_STORAGE_KEY = "aif_image_tier_v1";

/** OpenAI·Replicate·fal 모델이 받는 화질 칸 — 이 앱의 화질 버튼(1K/2K/4K) 가운데 1K만 쓴다 */
const FIXED_SIZES: readonly ImageSizeOption[] = ["1K"];
/** OpenAI 편집 API 지시문 최대 길이(공식 문서 maxLength 32000) */
export const OPENAI_PROMPT_MAX = 32000;
/** OpenAI 화질 값 — 문서상 모든 GPT 이미지 모델이 받는 low/medium/high 가운데 high(인물 세부) */
export const OPENAI_QUALITY = "high";

const findTier = (v: unknown) => (typeof v === "string" ? IMAGE_MODELS.find((m) => m.tier === v) : undefined);

type TierStore = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const browserStore = (): TierStore | null => (typeof localStorage === "undefined" ? null : localStorage);

/** 화면용: 이 브라우저에 둔 등급을 읽는다. 없거나 목록 밖이거나 읽지 못하면 null(→ 기본 모델) */
export function loadImageTier(store: TierStore | null = browserStore()): ImageTier | null {
  try {
    return findTier(store?.getItem(IMAGE_TIER_STORAGE_KEY))?.tier ?? null;
  } catch {
    return null;
  }
}

/** 화면용: 고른 등급만 이 브라우저에 둔다(목록 밖 값·다른 값은 쓰지 않는다). 실패해도 화면은 그대로 */
export function saveImageTier(tier: unknown, store: TierStore | null = browserStore()): boolean {
  const m = findTier(tier);
  if (!m || !store) return false;
  try {
    store.setItem(IMAGE_TIER_STORAGE_KEY, m.tier);
    return true;
  } catch {
    return false;
  }
}

/** 화면용: 저장값을 쓸 수 있는 등급으로(목록 밖·글자 아님은 기본). 서버 판정에는 쓰지 않는다 */
export function currentImageTier(v: unknown): ImageTier {
  return findTier(v)?.tier ?? DEFAULT_IMAGE_TIER;
}

/** 그 등급의 회사(목록 밖이면 기본 등급의 회사) */
export function imageProviderOf(tier: unknown): ImageProvider {
  return (findTier(tier) ?? findTier(DEFAULT_IMAGE_TIER)!).provider;
}

/** 그 등급이 받는 화질(목록 밖이면 기본 등급의 것) */
export function imageSizesOf(tier: unknown): readonly ImageSizeOption[] {
  const m = findTier(tier) ?? findTier(DEFAULT_IMAGE_TIER)!;
  return m.provider === "gemini" ? NANO_BANANA_MODEL_CONFIGS[m.nb].sizes : FIXED_SIZES;
}

/**
 * OpenAI 요청 크기. 원하는 크기를 받는 모델(2.5 계열)은 비율 그대로(각 변 16의 배수, 긴 변 1536),
 * 그렇지 않은 모델(2.6)은 문서의 표준 크기 3개 가운데 가장 가까운 것.
 */
export function openAISizeFor(customSize: boolean, aspectRatio: unknown): string {
  const ar = typeof aspectRatio === "string" ? aspectRatio : "9:16";
  if (customSize) {
    const exact: Record<string, string> = { "1:1": "1024x1024", "9:16": "864x1536", "3:4": "1152x1536", "16:9": "1536x864" };
    return exact[ar] ?? exact["9:16"];
  }
  const standard: Record<string, string> = { "1:1": "1024x1024", "9:16": "1024x1536", "3:4": "1024x1536", "16:9": "1536x1024" };
  return standard[ar] ?? standard["9:16"];
}

export const IMAGE_SELECTION_MESSAGE = {
  IMAGE_MODEL_INVALID: "이미지 모델 선택값이 올바르지 않습니다. 화면을 새로고침한 뒤 다시 골라 주세요.",
  IMAGE_QUALITY_UNSUPPORTED: "고른 이미지 모델은 이 화질을 지원하지 않습니다. 화질을 바꾸거나 다른 모델을 골라 주세요.",
  IMAGE_REFERENCE_TOO_MANY: "고른 모델이 받는 참고 사진 수를 넘었습니다.",
  IMAGE_FORMAT_UNSUPPORTED: "Replicate·fal 모델은 HEIC 사진을 받지 않습니다. JPG·PNG·WebP 사진으로 올려 주세요.",
  IMAGE_ASPECT_UNSUPPORTED: "고른 모델은 이 화면 비율을 지원하지 않습니다. 1:1·9:16·3:4·16:9 가운데 고르거나 Gemini 모델을 골라 주세요.",
} as const;

/** OpenAI·Replicate·fal 모델이 받는 화면 비율(이 앱의 비율 버튼 4개). 비우면 9:16. 그 밖의 값은 조용히 바꾸지 않고 거절한다(Mac msg_9e1598f15931) */
export const OPENAI_ASPECTS = ["1:1", "9:16", "3:4", "16:9"] as const;
export type ImageSelectionCode = keyof typeof IMAGE_SELECTION_MESSAGE;

/** 「고르지 않음」 = 칸이 없거나 null. 빈 글·그 밖의 값은 「고름」으로 보고 검사한다 */
const notSelected = (v: unknown) => v === undefined || v === null;
const present = (v: unknown) => v !== undefined && v !== null && v !== "";

/** 실제로 보내는 참고 사진들 — collectReferences와 같은 조건(형식 검사는 referenceImage.ts가 따로 한다) */
function sentReferences(config: Record<string, unknown>): unknown[] {
  return [
    config.personImage, config.placeImage,
    ...(config.isAdMode && Array.isArray(config.productImages) ? config.productImages : []),
    ...(config.feedback ? [config.lastResultImage] : []),
  ].filter(present);
}

/**
 * 요청 설정의 모델 선택 검사(키 조회·모델 호출 전에 쓴다).
 * - 고르지 않음: 통과(지금과 같은 동작)
 * - 고름: 등급이 허용 목록에 있어야 하고, 화질은 비었거나(→1K) 그 모델이 받는 값이어야 한다.
 *   OpenAI·Replicate·fal은 비율 4개만. Replicate·fal은 모델별 사진 수·형식도 본다.
 */
export function checkImageSelection(config: Record<string, unknown>): { ok: true; provider: ImageProvider } | { ok: false; code: ImageSelectionCode; message: string } {
  if (notSelected(config.imageModel)) return { ok: true, provider: "gemini" };
  const m = findTier(config.imageModel);
  if (!m) return { ok: false, code: "IMAGE_MODEL_INVALID", message: IMAGE_SELECTION_MESSAGE.IMAGE_MODEL_INVALID };
  const q = config.quality;
  if (!(q === undefined || q === null || q === "")) {
    if (typeof q !== "string" || !(imageSizesOf(m.tier) as readonly string[]).includes(q)) {
      return { ok: false, code: "IMAGE_QUALITY_UNSUPPORTED", message: IMAGE_SELECTION_MESSAGE.IMAGE_QUALITY_UNSUPPORTED };
    }
  }
  if (m.provider !== "gemini") {
    const ar = config.aspectRatio;
    if (!(ar === undefined || ar === null || ar === "") && !(typeof ar === "string" && (OPENAI_ASPECTS as readonly string[]).includes(ar))) {
      return { ok: false, code: "IMAGE_ASPECT_UNSUPPORTED", message: IMAGE_SELECTION_MESSAGE.IMAGE_ASPECT_UNSUPPORTED };
    }
  }
  if (m.provider === "replicate" || m.provider === "fal") {
    const refs = sentReferences(config);
    if (refs.length > m.maxRefs) {
      const more = m.provider === "replicate" && m.family === "grok" ? " fal 키를 넣고 fal의 Grok을 고르면 5장까지 쓸 수 있습니다." : " 사진을 줄이거나 다른 모델을 골라 주세요.";
      return { ok: false, code: "IMAGE_REFERENCE_TOO_MANY", message: `${IMAGE_SELECTION_MESSAGE.IMAGE_REFERENCE_TOO_MANY} 이 모델은 ${m.maxRefs}장까지입니다.${more}` };
    }
    if (refs.some((r) => typeof r === "string" && /^data:image\/hei[cf]/.test(r))) {
      return { ok: false, code: "IMAGE_FORMAT_UNSUPPORTED", message: IMAGE_SELECTION_MESSAGE.IMAGE_FORMAT_UNSUPPORTED };
    }
  }
  return { ok: true, provider: m.provider };
}

export type ResolvedImageSelection =
  | { provider: "gemini"; modelName: string; imageSize: string }
  | { provider: "openai"; modelName: string; size: string; quality: string }
  | { provider: HostedProvider; family: HostedFamily; aspectRatio: string };

/**
 * 실제로 보낼 모델·크기. 검사를 통과한 설정에만 쓴다(통과하지 못한 설정이면 던진다 — 호출 전 마지막 방어).
 * 고르지 않은 요청은 지금까지와 똑같이: 3 Pro, 화질은 받은 값 그대로(비었으면 1K).
 */
export function resolveImageSelection(config: Record<string, unknown>): ResolvedImageSelection {
  const check = checkImageSelection(config);
  if (!check.ok) throw new Error(check.message);
  const m = notSelected(config.imageModel) ? findTier(DEFAULT_IMAGE_TIER)! : findTier(config.imageModel)!;
  if (m.provider === "openai") {
    return { provider: "openai", modelName: m.model, size: openAISizeFor(m.customSize, config.aspectRatio), quality: OPENAI_QUALITY };
  }
  if (m.provider !== "gemini") {
    return { provider: m.provider, family: m.family, aspectRatio: typeof config.aspectRatio === "string" && config.aspectRatio ? config.aspectRatio : "9:16" };
  }
  const q = typeof config.quality === "string" && config.quality ? config.quality : "1K";
  return { provider: "gemini", modelName: NANO_BANANA_MODEL_CONFIGS[m.nb].modelName, imageSize: q };
}
