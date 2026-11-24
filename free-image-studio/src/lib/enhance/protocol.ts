// AI 프롬프트 생성기 — 아이디어(한글 가능) + 화풍 → 내 PC 그림 모델용 영문 프롬프트 1개.
// 지시문은 AI 이미지 스튜디오(ai-image-studio/app/api/enhance-prompt) 「마스터 프롬프트 5대 원칙」(카메라·광학 / 조명 / 인물·배경 / 금지 요소)을
// 이 프로그램 조건에 맞게 고친 것이다(2026-11-25 주인님 지시로 가져옴): 영문 ASCII만, 한 줄, 용도 틀을 붙여도 900자 안,
// 부정어 칸 없음(내 PC 엔진이 받지 않음 → 「no text, no watermark」 같은 문장만 본문 끝에).
// 응답 모양은 한글→영문 변환과 같은 {"items":[{"id","en"}]}로 받아 기존 호출 함수(src/lib/convert/llm.ts callModel)를 그대로 쓴다.
import { ConvertError } from "../convert/protocol.ts";
import { findConvertModel } from "../convert/models.ts";
import { ENGINE_PROMPT_LIMIT, fitForEngine } from "../prompts/board.ts";
import { findStyle, isStyleId } from "../prompts/styles.ts";

export const IDEA_LIMIT = 500;
/** 생성기가 쓰는 플랫폼 — Claude만(새 회원 AI 기능은 회원 본인 Claude 키, AGENTS.md 기본 AI = Claude, Master msg_6f9d84e7a16c) */
export const ENHANCE_PROVIDER = "anthropic" as const;
export const isEnhanceModel = (id: unknown): id is string => findConvertModel(id)?.provider === ENHANCE_PROVIDER;
export const ENHANCE_ITEM_ID = "p1";
/** 모델에 지시하는 길이(한 줄 상한 ENGINE_PROMPT_LIMIT보다 140자 짧게 — 지금 420자) */
export const ENHANCE_TARGET = ENGINE_PROMPT_LIMIT - 140;
/** 결과 끝에 꼭 남길 제외 문장 — 빠졌거나 잘렸으면 본문을 줄여 다시 붙인다(추가 호출 없음) */
export const EXCLUSION = "No text, letters, logos or watermarks.";
/**
 * 결과 끝에 제외 문장이 **글자 그대로 온전히** 있을 때만 그대로 둔다(본문 속 「no text」 같은 일부 표현은 인정하지 않음 — MacMini 반례, Master msg_904596eb63ed).
 * 아니면: 본문 안의 같은 문장은 빼고(중복 방지) → 「본문 + 마침표 + 공백 + 제외 문장」이 한 줄 상한(560자) 안에 들도록 본문을 단어 경계로 줄여 끝에 붙인다.
 */
export function ensureExclusion(text: string): { text: string; added: boolean } {
  const t = text.trim();
  // 끝에 한 번만 있을 때만 그대로(연속 두 번 등 중복이면 아래에서 한 번으로 정리 — Master msg_2291a43c165a)
  if (t.endsWith(EXCLUSION) && t.split(EXCLUSION).length === 2 && t.length <= ENGINE_PROMPT_LIMIT) return { text: t, added: false };
  let body = t.split(EXCLUSION).join(" ").replace(/\s+/g, " ").replace(/[\s,;]+$/, "").trim();
  // 마침표 1자 + 공백 1자를 미리 빼 둔다(종결 부호를 붙여도 상한을 넘지 않게)
  const room = ENGINE_PROMPT_LIMIT - EXCLUSION.length - 2;
  if (body.length > room) {
    const cut = body.slice(0, room).lastIndexOf(" ");
    body = (cut > 0 ? body.slice(0, cut) : body.slice(0, room)).replace(/[\s,;]+$/, "");
  }
  if (body && !/[.!?]$/.test(body)) body += ".";
  return { text: body ? `${body} ${EXCLUSION}` : EXCLUSION, added: true };
}
export type EnhanceRequest = { model: string; idea: string; styleId: string };

export function validateEnhance(body: unknown): EnhanceRequest {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ConvertError("invalid", "요청 내용을 확인해 주세요.", 400);
  const b = body as Record<string, unknown>;
  // 다른 플랫폼 모델은 키를 읽기 전에 거절한다
  if (!isEnhanceModel(b.model)) throw new ConvertError("model", "프롬프트 생성기는 Claude 모델만 쓸 수 있습니다. 모델을 다시 골라 주세요.", 400);
  const idea = typeof b.idea === "string" ? b.idea.replace(/\s+/g, " ").trim() : "";
  if (!idea) throw new ConvertError("invalid", "만들고 싶은 그림을 적어 주세요.", 400);
  if (idea.length > IDEA_LIMIT) throw new ConvertError("invalid", `아이디어는 ${IDEA_LIMIT}자까지 적을 수 있습니다.`, 400);
  if (!isStyleId(b.styleId)) throw new ConvertError("invalid", "화풍을 골라 주세요.", 400);
  return { model: b.model as string, idea, styleId: b.styleId };
}

/** 모델에 보낼 지시문과 입력. 연도는 그때그때 넣는다(당해 연도 원칙) */
export function buildEnhanceMessages(req: EnhanceRequest, year: number): { system: string; user: string } {
  const style = findStyle(req.styleId);
  // 실호출(2026-11-25)에서 모델이 지시보다 길게 써 끝의 제외 문장이 잘렸다 → 지시는 한 줄 상한보다 넉넉히 짧게
  const target = ENHANCE_TARGET;
  const system = [
    "You are a master image prompt engineer for a small local text-to-image model (FLUX.2 klein / Z-Image Turbo) that reads plain English only.",
    `Current year: ${year}. Never describe the present as an earlier year.`,
    "Rewrite the user's idea (it may be Korean) into ONE vivid English image prompt.",
    "Rules:",
    "1. Camera & optics: name lens, framing and depth of field when it fits the style.",
    "2. Lighting: describe the light source, direction and mood.",
    "3. People & place: if people appear and no nationality is given, describe them as Korean. Keep foreign people or places only when the idea clearly asks for them.",
    "4. Composition & detail: concrete subject, setting, colors, textures, one clear focal point.",
    "5. End with a short exclusion sentence such as: No text, letters, logos or watermarks.",
    `Use plain ASCII English only (no Korean, no emoji, no quotes around the prompt), a single paragraph, at most ${target} characters.`,
    "Do not add a negative prompt section, model names, aspect ratios or parameters.",
    `Return JSON only: {"items":[{"id":"${ENHANCE_ITEM_ID}","en":"<the prompt>"}]}`,
  ].join("\n");
  const user = `Style: ${style?.name ?? req.styleId} (${req.styleId})\nIdea: ${req.idea}`;
  return { system, user };
}

/** 응답 검사 — items 한 개, 다듬은 결과가 3단어 이상. 아니면 결과를 주지 않는다 */
export function parseEnhanceResponse(text: string): { prompt: string; truncated: boolean; removedNonAscii: boolean } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ConvertError("mismatch", "AI 응답을 읽지 못했습니다. 아이디어는 그대로 두었습니다. 잠시 뒤 직접 다시 시도해 주세요.", 502);
  }
  const items = (data as { items?: unknown })?.items;
  const first = Array.isArray(items) && items.length === 1 ? (items[0] as { id?: unknown; en?: unknown }) : null;
  if (!first || first.id !== ENHANCE_ITEM_ID || typeof first.en !== "string") throw new ConvertError("mismatch", "AI 응답 모양이 달라 쓰지 않았습니다. 잠시 뒤 직접 다시 시도해 주세요.", 502);
  const fit = fitForEngine(first.en);
  if (fit.tooShort) throw new ConvertError("mismatch", "AI가 쓸 수 있는 영문 프롬프트를 주지 않았습니다. 아이디어를 조금 더 자세히 적어 주세요.", 502);
  const fixed = ensureExclusion(fit.text);
  return { prompt: fixed.text, truncated: fit.truncated, removedNonAscii: fit.removedNonAscii };
}
