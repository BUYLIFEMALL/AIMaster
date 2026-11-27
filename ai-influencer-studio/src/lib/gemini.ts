// [이미지 모델 교체 2026-10-17] 구형(gemini-2.5-flash-image·gemini-3.1-flash-image·*-preview) → 최신 정식(gemini-nano-banana-2.1·gemini-3-pro-image), 기준: ai-image-studio v1.11 lib/providers/adapters/gemini.ts.
// 실제 이미지 생성 시험은 하지 않았음 — 이미지 생성 오류가 나면 그때 테스트 검증한다(주인님 지시).
import { GoogleGenAI, Type } from "@google/genai";
import { buildInfluencerPrompt } from "./influencer-engine";
import { personaCaptionLine } from "./library/model";
import { textClient, type TextTarget } from "./textClient";
import { TEXT_PROVIDER_LABEL } from "./textModels";
import { generateGeminiImage } from "./geminiImage";
import { buildReferenceParts, collectReferences, referenceErrorMessage } from "./referenceImage";
import { resolveImageSelection } from "./imageModels";
import { generateOpenAIImage, OpenAIImageError } from "./openaiImage";
import { generateHostedImage, HostedImageError } from "./hostedImage";
import {
  LIGHTINGS,
  CAMERA_MODES,
  FILM_STOCKS,
  HAIR_STYLES,
  FACE_STYLES,
  SKIN_TEXTURES,
  AD_TYPES,
} from "@/data/influencer-options";
import type { InfluencerConfig, TimelineScenario } from "@/types/influencer";
import {
  allowsCaptionFallback,
  buildScenarioOptionSets,
  captionFallbackNotice,
  classifyTextFailure,
  parseCaptions,
  parseScenarios,
  textFailureMessage,
  type TextFailureKind,
} from "./textOutput";

/** 글 생성 실패(회원에게 보일 문장과 종류). 라우트가 종류로 응답 상태를 정한다. 원문 오류 글·키는 담지 않는다(2026-11-20, R2 3단계). */
export class TextGenerationError extends Error {
  readonly kind: TextFailureKind;
  constructor(kind: TextFailureKind, providerLabel: string = "Google Gemini") {
    super(textFailureMessage(kind, providerLabel));
    this.name = "TextGenerationError";
    this.kind = kind;
  }
}

/** 기획 결과의 선택지 값을 화면 목록과 대조할 때 쓰는 허용 값 묶음 */
const SCENARIO_OPTION_SETS = buildScenarioOptionSets({
  lightings: LIGHTINGS, cameraGroups: CAMERA_MODES, filmStocks: FILM_STOCKS,
  hairStyles: HAIR_STYLES, faceStyles: FACE_STYLES, skinTextures: SKIN_TEXTURES,
});

/** 기획 호출 한 번 + 응답 검사. 실패는 종류를 가려 TextGenerationError로 던진다(자동 재시도 없음) */
async function runPlan(call: () => Promise<{ text?: string }>, label: string): Promise<TimelineScenario[]> {
  let raw: unknown;
  try {
    const res = await call();
    raw = JSON.parse(res.text || "null");
  } catch (err) {
    const kind = classifyTextFailure(err);
    console.error("Plan generation error:", kind);
    throw new TextGenerationError(kind, label);
  }
  const scenarios = parseScenarios(raw, SCENARIO_OPTION_SETS);
  if (!scenarios) throw new TextGenerationError("format", label);
  return scenarios as TimelineScenario[];
}

/** 글 생성(캡션·하루 일과 기획·이벤트 변형) 모델 — docs/AI_MODEL_CATALOG.md의 Gemini 「중가 균형(기본값)」.
 *  2026-11-20 주인님 지시로 미리보기 모델 gemini-3-flash-preview(선택표에 없음)에서 교체. 실제 호출 시험은 하지 않았다. */
export const TEXT_MODEL = "gemini-3.8-flash";

// 2026-11-23: 세 글 기능은 회원이 고른 모델(target)로 보낸다. 고르지 않았으면 TEXT_MODEL.
const labelOf = (target?: TextTarget) => TEXT_PROVIDER_LABEL[target?.provider ?? "gemini"];

/** Korea-time current month rule (prevents season mistakes, docs/ERROR_LESSONS.md 2026-10-14). */
function koreaNowRule(now: Date = new Date()): string {
  const label = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "long" }).format(now);
  return `[Current time in Korea: ${label}. Match any season or time-of-year wording (spring, summer, autumn, winter, holidays, year-end) to the current month; never invent a different season.]`;
}

/**
 * 1. AI 인플루언서 고화질 이미지 생성 (Gemini 3 Pro Image Preview)
 */
export async function generateInfluencerImage(
  apiKey: string,
  config: InfluencerConfig,
  preview?: { prompt: string; signal: AbortSignal },
): Promise<string> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Gemini API 키가 등록되지 않았습니다. 설정에서 본인 키를 등록해주세요.");
  }

  const finalPrompt = preview?.prompt ?? buildInfluencerPrompt(config);

  // 참고 이미지(얼굴·장소·상품·직전 결과) — W01c(2026-11-18): data URL 형식·실제 서명·상한을 검사하고 실제 MIME으로 보낸다(예전엔 모두 image/png 고정).
  // 라우트가 먼저 같은 검사를 하므로 여기서 실패하면 호출 전에 멈춘다(유료 호출 없음). 붙이는 조건·순서는 예전과 같음.
  const refs = collectReferences(config as unknown as Record<string, unknown>);
  if (!refs.ok) throw new Error(referenceErrorMessage(refs.code, refs.field));
  const parts: any[] = buildReferenceParts(refs.items);

  // 프롬프트 텍스트 파트
  parts.push({ text: finalPrompt });

  // 2026-10-18: 호출·대기·이미지 받기는 공용 기준 코드 gemini-image-client(./geminiImage — 기준은 ai-image-studio).
  // 생성 라우트 함수 한도 300초(2026-10-18 60초에서 상향) → 시간 제한 240초, 유료 생성이라 재시도 없음(이중 과금 방지). 실패하면 한국어 안내(키 가림)를
  // 담은 오류를 던지고 라우트가 그 문구를 보여 준다. 모델·비율·화질·프롬프트는 그대로.
  // 2026-11-20(R3 1단계, 주인님 「진행해보자」): 회원이 고른 Gemini 이미지 모델(src/lib/imageModels.ts). 고르지 않았으면 지금까지와 같은 3 Pro·같은 화질.
  //   선택 검사는 라우트가 키 조회 전에 하고, 여기서 한 번 더 확인한다(통과하지 못하면 호출 전에 던진다).
  const selection = resolveImageSelection(config as unknown as Record<string, unknown>);

  // 2026-11-20(R3 3-A): OpenAI 편집 모델 — 같은 참고 사진(검사를 통과한 것)을 data URL로, 같은 지시문으로 한 번 부른다. 키는 부르는 쪽이 넘긴 회원 본인 OpenAI 키.
  if (selection.provider === "openai") {
    const images = refs.items.map((i) => `data:${i.image.mime};base64,${i.image.base64}`);
    try {
      const image = await generateOpenAIImage({ apiKey, model: selection.modelName, prompt: finalPrompt, images, size: selection.size, quality: selection.quality, timeoutMs: 240_000, signal: preview?.signal });
      return `data:${image.mimeType};base64,${image.base64}`;
    } catch (err: any) {
      console.error("OpenAI Image Generation Error:", err?.code ?? "");
      throw err instanceof OpenAIImageError ? err : new Error("이미지 생성 실패");
    }
  }

  // 2026-11-23: Replicate·fal — 같은 사진·같은 지시문. 키는 부르는 쪽이 넘긴 그 플랫폼의 회원 본인 키
  if (selection.provider !== "gemini") {
    const images = refs.items.map((i) => `data:${i.image.mime};base64,${i.image.base64}`);
    try {
      const image = await generateHostedImage({ apiKey, provider: selection.provider, family: selection.family, prompt: finalPrompt, images, aspectRatio: selection.aspectRatio, timeoutMs: 240_000 });
      return `data:${image.mimeType};base64,${image.base64}`;
    } catch (err: any) {
      console.error("Hosted Image Generation Error:", selection.provider, err?.code ?? "");
      throw err instanceof HostedImageError ? err : new Error("이미지 생성 실패");
    }
  }

  try {
    const image = await generateGeminiImage({
      apiKey,
      modelName: selection.modelName,
      parts,
      aspectRatio: config.aspectRatio || "9:16",
      imageSize: selection.imageSize,
      timeoutMs: 240_000,
      retries: 0,
      signal: preview?.signal,
    });
    return `data:${image.mimeType || "image/png"};base64,${image.base64}`;
  } catch (err: any) {
    console.error("Gemini Image Generation Error:", err?.code ?? "", err?.message ?? "");
    throw err instanceof Error ? err : new Error("이미지 생성 실패");
  }
}

/**
 * 2. 인스타그램 맞춤형 3종 캡션 자동 생성 (Gemini 3.8 Flash)
 */
export async function generateInstagramCaption(
  apiKey: string,
  config: InfluencerConfig,
  refinementRequest?: string,
  target?: TextTarget
): Promise<{ captions: string[]; notice: string | null }> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Gemini API 키가 필요합니다.");
  }

  const ai = textClient(apiKey, target);
  const currentYear = new Date().getFullYear();
  const prodName = config.productName || "이 제품";
  const locShort = config.location?.includes(" ")
    ? config.location.split(" ")[0]
    : config.location || "핫플레이스";

  let situationContext = "";
  if (config.isAdMode) {
    const adLabel = AD_TYPES.find((a) => a.id === config.adType)?.labelKo || "광고/협찬";
    situationContext = `
[AD MODE CONTEXT INTEGRATION]
- Situation: Promoting "${prodName}". Ad Type: ${adLabel}.
- Year: ${currentYear}.
- ${koreaNowRule()} Outfits and scenery should fit this season.
- CRITICAL: Seamlessly integrate the scene location (${config.location || "trendy spot"}) and story (${config.storyContext || "daily life"}) into the product introduction.
- Do NOT just sell the product blindly. Describe the organic lifestyle experience of using it in this specific scene.`;
  } else {
    situationContext = `
Situation: Daily influencer lifestyle post (${currentYear}).
Context: At ${config.location || "an aesthetic lifestyle spot"}, wearing ${config.outfit || "a stylish aesthetic outfit"}.
Story: ${config.storyContext || "Casual aesthetic day."}`;
  }

  const personaLine = personaCaptionLine(config);
  const promptText = `
Role: You are a famous Korean Instagram Influencer (${config.age || "20s"}-year-old ${config.gender || "female"}).${personaLine ? `\n${personaLine}` : ""}
Task: Write 3 DISTINCT caption options in natural, trendy Korean for this Instagram post.
${situationContext}
${refinementRequest ? `Refinement / Feedback Request: ${refinementRequest}` : ""}

Output Format: Return a JSON array of exactly 3 strings: ["Option 1", "Option 2", "Option 3"]

Guidelines for Options:
1. Option 1 (감성/스토리텔링형): Focus on personal feelings, atmosphere, storytelling. Moderate length with aesthetic paragraph breaks.
2. Option 2 (위트/트렌디형): Short, punchy, witty MZ generation influencer style.
3. Option 3 (질문/소통형): Engage followers directly with a question related to the outfit, scene, or product to maximize comments.

General Rules:
- Use trendy emojis naturally.
- Include 5-10 highly relevant hashtags at the bottom (e.g. #AI인플루언서 #OOTD #일상).
`;

  try {
    const res = await ai.models.generateContent({
      model: TEXT_MODEL,
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
    });

    const captions = parseCaptions(JSON.parse(res.text || "null"));
    if (captions) return { captions, notice: null };
    throw new Error("AI_RESPONSE_FORMAT");
  } catch (err) {
    // 키·인증 문제는 기본 문구로 감추지 않는다 — 회원이 키를 고쳐야 한다(2026-11-20, R2-상세 라-1)
    const kind = classifyTextFailure(err);
    console.warn("Caption generation fallback triggered:", kind);
    if (!allowsCaptionFallback(kind)) throw new TextGenerationError(kind, labelOf(target));
    const notice = captionFallbackNotice(kind);
    // 시간대별 안정적인 폴백 캡션
    const hour = new Date().getHours();
    const greeting =
      hour < 12 ? "굿모닝! ☀️" : hour < 18 ? "나른한 오후 ☕️" : "오늘 하루 마무리 🌙";
    const tagBase = `#${config.ethnicity === "kr" ? "일상" : "Daily"} #OOTD #${locShort} #AI인플루언서`;

    if (config.isAdMode) {
      return { notice, captions: [
        `${greeting}\n\n${locShort} 분위기랑 찰떡인 ${prodName}! 💖\n여기서 이거 쓰고 있으니까 다들 뭐냐고 물어보네요 ㅎㅎ\n진짜 인생템 등극..✨\n\n#${prodName} #광고 #협찬 #${locShort}`,
        `${locShort} 필수템 ${prodName} 📸\n이거 하나면 오늘 촬영 끝! 😎\n\n#${prodName} #추천`,
        `${locShort} 뷰 맛집인 거 아시죠? 👀\n근데 저 뭐 들고 있게요?\n맞추는 분께 하트 날려드림! 💕 (${prodName}인 건 비밀)\n\n#${prodName} #이벤트`,
      ] };
    } else {
      return { notice, captions: [
        `${greeting}\n\n${locShort}에서 ${config.outfit || "예쁜 착장"} 입고 기분 전환 중이에요! 📸\n분위기 너무 좋아서 시간 가는 줄 모르겠네 ㅎㅎ\n다들 오늘 하루 어떠셨나요?\n\n${tagBase}`,
        `${locShort} 바이브 ✨\n오늘 룩 맘에 들어서 박제! 😎\n\n${tagBase}`,
        `${locShort} 왔는데 여기 아시는 분? 🙋‍♀️\n다음에 또 오고 싶은데 근처 맛집 추천해주세요!\n\n${tagBase}`,
      ] };
    }
  }
}

// AI 플래너 시스템 인스트럭션
const PLANNER_SYSTEM_INSTRUCTION = `You are a professional social media planner for a top Instagram influencer.
When creating visual configurations, you MUST use the following VALID IDs for the corresponding fields to ensure system compatibility:
- lighting: [${LIGHTINGS.map((l) => l.id).join(", ")}]
- camera: [${CAMERA_MODES.flatMap((c) => c.options).map((o) => o.id).join(", ")}]
- filmStock: [${FILM_STOCKS.map((f) => f.id).join(", ")}]
- hairStyle: [${HAIR_STYLES.map((h) => h.id).join(", ")}]
- faceStyle: [${FACE_STYLES.map((f) => f.id).join(", ")}]
- skin: Use an array of IDs from [${SKIN_TEXTURES.map((s) => s.id).join(", ")}]

For 'outfit', 'location', 'expression', and 'pose', provide descriptive English strings.
Return a JSON array of scenarios.`;

/**
 * 3. 인플루언서의 하루 일과 5대 타임라인 자동 기획 (Gemini 3.8 Flash)
 */
export async function planInfluencerDay(
  apiKey: string,
  routinePrompt: string,
  persona: string = "",
  target?: TextTarget
): Promise<TimelineScenario[]> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Gemini API 키가 필요합니다.");
  }

  const ai = textClient(apiKey, target);

  return runPlan(() => ai.models.generateContent({
    model: TEXT_MODEL,
    contents: `Plan 5 Instagrammable moments across a full day based on: "${routinePrompt}". Persona info: "${persona}". Ensure realistic time progression (Morning to Night).`,
    config: {
      systemInstruction: PLANNER_SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            labelKo: { type: Type.STRING },
            labelEn: { type: Type.STRING },
            story: { type: Type.STRING },
            timeOrder: { type: Type.INTEGER },
            config: {
              type: Type.OBJECT,
              properties: {
                outfit: { type: Type.STRING },
                location: { type: Type.STRING },
                expression: { type: Type.STRING },
                pose: { type: Type.STRING },
                lighting: { type: Type.STRING },
                hairStyle: { type: Type.STRING },
                faceStyle: { type: Type.STRING },
                camera: { type: Type.STRING },
                filmStock: { type: Type.STRING },
                skin: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ["outfit", "location", "expression", "pose", "lighting", "camera"],
            },
          },
          required: ["id", "labelKo", "labelEn", "timeOrder", "config", "story"],
        },
      },
    },
  }), labelOf(target));
}

/**
 * 4. 단일 이벤트 5각 변형 자동 기획 (Gemini 3.8 Flash)
 */
export async function planEventVariations(
  apiKey: string,
  eventPrompt: string,
  persona: string = "",
  target?: TextTarget
): Promise<TimelineScenario[]> {
  if (!apiKey || !apiKey.trim()) {
    throw new Error("Gemini API 키가 필요합니다.");
  }

  const ai = textClient(apiKey, target);

  return runPlan(() => ai.models.generateContent({
    model: TEXT_MODEL,
    contents: `Create 5 distinct and creative visual variations for this specific event: "${eventPrompt}". Ensure varied camera angles, moods (selfie, full body, detail, editorial). Persona: "${persona}".`,
    config: {
      systemInstruction: PLANNER_SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            labelKo: { type: Type.STRING },
            labelEn: { type: Type.STRING },
            story: { type: Type.STRING },
            timeOrder: { type: Type.INTEGER },
            config: {
              type: Type.OBJECT,
              properties: {
                outfit: { type: Type.STRING },
                location: { type: Type.STRING },
                expression: { type: Type.STRING },
                pose: { type: Type.STRING },
                lighting: { type: Type.STRING },
                hairStyle: { type: Type.STRING },
                faceStyle: { type: Type.STRING },
                camera: { type: Type.STRING },
                filmStock: { type: Type.STRING },
                skin: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ["outfit", "location", "expression", "pose", "lighting", "camera"],
            },
          },
          required: ["id", "labelKo", "labelEn", "timeOrder", "config", "story"],
        },
      },
    },
  }), labelOf(target));
}
