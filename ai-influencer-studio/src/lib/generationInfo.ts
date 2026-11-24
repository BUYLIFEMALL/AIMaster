// 작업 갤러리 「생성 정보」 — 사진·영상에 쓰인 모델과 프롬프트(2026-11-23, SNS 담당 CC-SNS-01, 주인님 「사용된 생성 모델과 프롬프트를 확인할수 있도록」).
// 사진: 2026-11-23부터 저장 때 남긴 usedPrompt를 그대로. 그 전 기록은 저장된 설정으로 다시 만든 참고용(참고 사진은 저장하지 않아 실제와 조금 다를 수 있음).
import { buildInfluencerPrompt } from "@/lib/influencer-engine";
import { DEFAULT_IMAGE_TIER, IMAGE_MODELS } from "@/lib/imageModels";
import { findVideoChoice, legacyVideoPromptFor } from "@/lib/video/videoChoices";
import type { InfluencerConfig } from "@/types/influencer";

export type ImageGenInfo = { model: string; quality: string; ratio: string; prompt: string; promptSaved: boolean };
export type VideoGenInfo = { model: string; seconds: number; prompt: string; motion: string | null; promptSaved: boolean };

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function imageGenInfo(config: Record<string, unknown> | null | undefined): ImageGenInfo {
  const c = config ?? {};
  const tier = str(c.imageModel) || DEFAULT_IMAGE_TIER;
  const model = IMAGE_MODELS.find((m) => m.tier === tier)?.label ?? tier;
  const saved = str(c.usedPrompt);
  let prompt = saved;
  if (!prompt) {
    try { prompt = buildInfluencerPrompt(c as unknown as InfluencerConfig); } catch { prompt = ""; }
  }
  return { model, quality: str(c.quality) || "1K", ratio: str(c.aspectRatio) || "—", prompt, promptSaved: !!saved };
}

export function videoGenInfo(item: { model: string; seconds: number; prompt?: string; motion?: string }): VideoGenInfo {
  // 예전 영상(프롬프트 기록 전)은 이 앱의 기본 틀로 다시 만든 참고용 — 그때 움직임 지시를 적었다면 실제와 다를 수 있다
  return { model: findVideoChoice(item.model)?.name ?? item.model, seconds: item.seconds, prompt: item.prompt ?? legacyVideoPromptFor(item.motion ?? ""), motion: item.motion ?? null, promptSaved: !!item.prompt };
}
