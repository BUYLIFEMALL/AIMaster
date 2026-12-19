import { z } from "zod";
import { hasEnglishPromptText } from "./shorts-creative-text";
import { shortsFindingsSchema, shortsVisualStyleSchema } from "./shorts-analysis-contract";
import { youtubeCredentialVersion } from "./youtube-credential-contract";

// REF-DREAM-REMAKE-20261215(주인님 직접 지시): 영상 분석 결과(비주얼 스타일·요약)를 재료로
// 1) 원본과 똑같아 보이는 영상을 생성하기 위한 재현 프롬프트 1개 2) 그 재현본을 더 높은 퀄리티로 끌어올린 변형 프롬프트 3개를 만든다.
// 원본 영상 파일 복제가 아니라 새로 생성할 9:16 이미지·영상 프롬프트이며, 화면 글자·로고·워터마크 복제 지시와 원본 제작 주장은 금지한다(가드레일은 지시문).
export const shortsRemakePromptPath = "/api/admin/shorts-remake-prompt";

/** 재현의 재료로 쓰는 분석 결과 조각. 화면이 이미 가진 값(단계 2 분석)만 보낸다. */
export const shortsRemakeAnalysis = z.strictObject({
  summary: shortsFindingsSchema.shape.summary,
  hook: shortsFindingsSchema.shape.hook,
  composition: shortsFindingsSchema.shape.composition,
  sound: shortsFindingsSchema.shape.sound,
  visualStyle: shortsVisualStyleSchema,
});
export type ShortsRemakeAnalysis = z.infer<typeof shortsRemakeAnalysis>;

export const shortsRemakePromptRequest = z.strictObject({
  authorized: z.literal(true), geminiCredentialVersion: youtubeCredentialVersion,
  analysis: shortsRemakeAnalysis,
});
export type ShortsRemakePromptRequest = z.infer<typeof shortsRemakePromptRequest>;

const promptText = z.string().trim().min(1).max(1400);
const koreanText = (max: number) => z.string().trim().min(1).max(max);

/** 재현본: 원본과 똑같아 보이는 영상용 9:16 이미지·영상 프롬프트(영어). */
const reproductionPrompt = z.strictObject({ imagePrompt: promptText, videoPrompt: promptText });
/** 변형본: 재현본에서 한 축을 더 높은 퀄리티로. title·change는 한국어, 프롬프트는 영어. */
const variantPrompt = z.strictObject({
  title: koreanText(40), change: koreanText(200), imagePrompt: promptText, videoPrompt: promptText,
});
export const SHORTS_REMAKE_VARIANTS = 3;
export const shortsRemakePromptModelOutput = z.strictObject({
  reproduction: reproductionPrompt,
  variants: z.array(variantPrompt).length(SHORTS_REMAKE_VARIANTS),
});
export type ShortsRemakePromptOutput = z.infer<typeof shortsRemakePromptModelOutput>;

const hasEnglishPair = ({ imagePrompt, videoPrompt }: { imagePrompt: string; videoPrompt: string }) =>
  hasEnglishPromptText(imagePrompt) && hasEnglishPromptText(videoPrompt);
const hasKorean = (value: string) => /\p{Script=Hangul}/u.test(value);

/** 재현·변형 프롬프트는 영어, 변형 설명(title·change)은 한국어라야 한다. 하나라도 어긋나면 전체를 버린다. */
export const hasShortsRemakeLanguages = ({ reproduction, variants }: ShortsRemakePromptOutput) =>
  hasEnglishPair(reproduction) && variants.every(variant => hasEnglishPair(variant) && hasKorean(variant.title) && hasKorean(variant.change));

export const shortsRemakePromptResult = z.strictObject({
  schemaVersion: z.literal(1), geminiCredentialVersion: youtubeCredentialVersion,
  generation: z.strictObject({
    kind: z.literal("creative_remake_prompt_draft"),
    reproduction: reproductionPrompt, variants: z.array(variantPrompt).length(SHORTS_REMAKE_VARIANTS),
  }),
}).refine(({ generation }) => hasShortsRemakeLanguages(generation), { path: ["generation"] });
export type ShortsRemakePromptResult = z.infer<typeof shortsRemakePromptResult>;
