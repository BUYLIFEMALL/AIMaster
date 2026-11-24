// 화풍 프롬프트 게시판·프롬프트 생성기가 함께 쓰는 순수 함수(서버·브라우저·시험 공용).
// 입력 검사는 ai-image-studio/lib/prompts/customStylePrompts.ts와 같은 규칙이다 — 두 프로그램이 같은 표(ais_user_style_prompts)에 쓰므로
// 한쪽에서 저장한 행을 다른 쪽이 그대로 읽을 수 있어야 한다.
import { isStyleId } from "./styles.ts";
import { PROMPT_LIMIT } from "../engine.ts";
import { PRESETS } from "../studio/presets.ts";
import { ART_STYLES } from "../studio/artStyles.ts";

export type PresetPrompt = { id: string; style_id: string; label: string; prompt: string; display_order: number };
export type CustomPrompt = PresetPrompt & { source_prompt_id: string | null; created_at: string; updated_at: string; expires_at: string };
export type KeyValueStore = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

export const PRESET_FIELDS = "id,style_id,label,prompt,display_order";
export const CUSTOM_PROMPT_FIELDS = "id,source_prompt_id,style_id,label,prompt,display_order,created_at,updated_at,expires_at";
export const isPromptId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export function validateCustomPrompt(body: unknown):
  | { ok: true; data: { style_id: string; label: string; prompt: string; display_order: number } }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "올바른 프롬프트 정보를 입력해 주세요." };
  const input = body as Record<string, unknown>;
  if (!isStyleId(input.style_id)) return { ok: false, error: "화풍을 골라 주세요." };
  const title = typeof input.label === "string" ? input.label.trim() : "";
  const label = title && !title.startsWith("#") ? `#${title}` : title;
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (!label || label.length > 120) return { ok: false, error: "프롬프트 이름을 120자 이내로 적어 주세요." };
  if (!prompt || prompt.length > 20000) return { ok: false, error: "프롬프트 본문을 20,000자 이내로 적어 주세요." };
  const order = input.display_order ?? 0;
  if (typeof order !== "number" || !Number.isInteger(order) || order < 0 || order > 9999) return { ok: false, error: "정렬 순서는 0~9999 사이 정수로 적어 주세요." };
  return { ok: true, data: { style_id: input.style_id as string, label, prompt, display_order: order } };
}

// ── 내 PC 엔진에 맞게 다듬기 ──
// 엔진(free-music-studio/engine/src/imageArt.mjs cleanArtPrompt)은 영문 ASCII만 읽고 900자(PROMPT_LIMIT)까지 받는다.
// 이미지 생성 칸의 한 줄은 용도 틀(preset.frame)·화풍 문구·「Korean people」로 감싸져 엔진에 가므로(src/lib/studio/presets.ts buildPrompt),
// 한 줄에 넣을 수 있는 길이는 900자에서 가장 긴 틀·화풍 문구를 뺀 값이다. 틀이 바뀌면 이 값도 저절로 바뀐다.
const FRAME_MAX = Math.max(...PRESETS.map((p) => p.frame.length - "{subject}".length));
const STYLE_MAX = Math.max(...ART_STYLES.map((a) => a.en.length));
export const ENGINE_PROMPT_LIMIT = PROMPT_LIMIT - FRAME_MAX - STYLE_MAX - ", ".length - ", Korean people".length;
const COPIES_MARK = /\s+[x×*]\s*(\d+)\s*$/i; // 이미지 생성 칸의 줄 끝 장수 표시(src/lib/studio/batch.ts)와 같은 모양

export type EngineFit = { text: string; removedNonAscii: boolean; truncated: boolean; tooShort: boolean };

export function fitForEngine(raw: string): EngineFit {
  const flat = String(raw ?? "")
    .replace(/```[a-z]*\n?|```/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(prompt|image prompt)\s*:\s*/i, "")
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .trim();
  const plain = flat.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-");
  // 악센트 글자(é 등)는 NFKD로 기본 글자만 남는다 — 그 밖의 글자(한글 등)가 있었는지만 알린다
  const removedNonAscii = /[^\x20-\x7e]/.test(plain.normalize("NFKD").replace(/[̀-ͯ]/g, ""));
  let text = plain.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, " ").trim();
  let truncated = false;
  if (text.length > ENGINE_PROMPT_LIMIT) {
    // 뒤쪽 1/4 안에 쉼표·세미콜론이 있으면 거기서, 없으면 마지막 띄어쓰기에서 자른다(단어 중간에서 끊지 않는다).
    // 엔진 cleanArtPrompt의 정규식(/[,;\s][^,;]*$/)은 쉼표가 없는 글이면 첫 띄어쓰기 뒤를 모두 지우므로 쓰지 않는다.
    const head = text.slice(0, ENGINE_PROMPT_LIMIT);
    const comma = Math.max(head.lastIndexOf(","), head.lastIndexOf(";"));
    const cut = comma >= ENGINE_PROMPT_LIMIT * 0.75 ? comma : head.lastIndexOf(" ");
    text = (cut > 0 ? head.slice(0, cut) : head).replace(/[,;\s]+$/, "").trim();
    truncated = true;
  }
  // 끝이 「x 3」처럼 보이면 장수 표시로 읽히므로 마침표를 붙인다
  if (COPIES_MARK.test(text)) text = `${text}.`;
  const tooShort = text.split(" ").filter(Boolean).length < 3;
  return { text, removedNonAscii, truncated, tooShort };
}

// ── 이미지 생성 칸(브라우저 보관 fis.compose.v1:<회원>)에 한 줄 덧붙이기 ──
// 형식은 src/lib/studio/batch.ts saveCompose/loadCompose와 같다(v2). 다른 칸(용도·크기·화풍)은 그대로 둔다.
const COMPOSE_TEXT_MAX = 40_000;
const composeKey = (memberId: string) => `fis.compose.v1:${memberId}`;

export function appendToCompose(storage: KeyValueStore, memberId: string, line: string): { ok: true } | { ok: false; error: string } {
  const fit = fitForEngine(line);
  if (fit.tooShort) return { ok: false, error: "영어로 3단어 이상인 프롬프트만 넣을 수 있습니다." };
  try {
    const prev = JSON.parse(storage.getItem(composeKey(memberId)) ?? "null") as Record<string, unknown> | null;
    const base = prev && typeof prev === "object" && typeof prev.text === "string" ? prev : null;
    const before = base ? String(base.text).replace(/\s+$/, "") : "";
    const text = before ? `${before}\n${fit.text}` : fit.text;
    if (text.length > COMPOSE_TEXT_MAX) return { ok: false, error: "이미지 생성 칸이 가득 찼습니다. 적어 둔 줄을 줄인 뒤 다시 넣어 주세요." };
    storage.setItem(
      composeKey(memberId),
      JSON.stringify({ v: 2, text, presetId: typeof base?.presetId === "string" ? base.presetId : "", sizeId: typeof base?.sizeId === "string" ? base.sizeId : "", styleId: typeof base?.styleId === "string" ? base.styleId : "" }),
    );
    return { ok: true };
  } catch {
    return { ok: false, error: "이 브라우저에 적어 두지 못했습니다. 프롬프트를 복사해 이미지 생성 칸에 붙여 넣어 주세요." };
  }
}
