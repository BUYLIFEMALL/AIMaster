import "server-only";
// 글감 정리 — 키워드 분석기 전용(2026-11-28, 확정 계획 docs/PLAN_20261127_BLOG_COLLECTOR_4APP.md §3 「키워드 분석기 Gemini」).
// 공용 사본 collector.ts의 structureBlogCandidates(Claude)와 같은 입력·출력·프롬프트(getBlogStructurePrompt)·연도 정리를 쓰고,
// 호출만 회원 본인 Gemini 키로 바꿨다. 이중 과금을 막으려고 실패해도 다시 부르지 않는다(모델을 쓸 수 없다는 응답일 때만 다음 모델 — 그 응답은 요금이 없음).
import { GoogleGenAI } from "@google/genai";
import { TEXT_MODELS } from "@/lib/gemini";
import { getBlogStructurePrompt, type BlogCandidateDraft, type StructureParams } from "./collector";
import { DraftError } from "./collectorError";
import { sanitizeYear } from "./yearPolicy";

const SCHEMA = {
  type: "OBJECT",
  properties: {
    candidates: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { title: { type: "STRING" }, content: { type: "STRING" }, category: { type: "STRING" }, keywords: { type: "ARRAY", items: { type: "STRING" } }, angle: { type: "STRING" } },
        required: ["title", "content", "category", "keywords", "angle"],
      },
    },
  },
  required: ["candidates"],
};

/** 시험용으로 바꿔 끼우는 Gemini 호출 한 번 */
export type GeminiCall = (req: { apiKey: string; model: string; system: string; user: string }) => Promise<{ text: string; blocked: boolean }>;

const defaultCall: GeminiCall = async ({ apiKey, model, system, user }) => {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 90_000, retryOptions: { attempts: 1 } } });
  const res = await ai.models.generateContent({
    model,
    contents: user,
    config: { systemInstruction: system, temperature: 0.4, maxOutputTokens: 4000, responseMimeType: "application/json", responseSchema: SCHEMA as never },
  });
  return { text: res.text ?? "", blocked: Boolean(res.promptFeedback?.blockReason) };
};

const raw = (e: unknown) => (e instanceof Error ? e.message : String(e ?? "")).toLowerCase();
const modelUnavailable = (e: unknown) => /not found|\b404\b|is not supported|unsupported model|does not exist/.test(raw(e));

function toDraftError(e: unknown): DraftError {
  const m = raw(e);
  if (/api key|api_key|permission|unauthenticated|\b401\b|\b403\b/.test(m)) return new DraftError("auth", "Gemini API 키가 맞지 않거나 권한이 없습니다. [API키등록·플랫폼연동]에서 본인 키를 확인해 주세요.");
  if (/quota|resource_exhausted|\b429\b|rate/.test(m)) return new DraftError("rate_limited", "Gemini 사용 한도에 걸렸습니다. 잠시 뒤 다시 시도하거나 본인 Google 계정의 한도를 확인해 주세요.");
  if (/billing|credit/.test(m)) return new DraftError("billing", "Gemini 결제 상태를 확인해 주세요(Google AI Studio).");
  if (/timeout|deadline|abort/.test(m)) return new DraftError("timeout", "글감 정리 AI 응답이 늦어 멈췄습니다. 잠시 뒤 다시 시도해 주세요(요금이 나갔을 수 있으니 Gemini 사용량을 먼저 확인해 주세요).");
  return new DraftError("unavailable", "글감 정리 AI 요청이 실패했습니다. 잠시 뒤 다시 시도해 주세요.");
}

/** 원문 → 글감 후보(회원 본인 Gemini 키로 1회 호출). 공용 structureBlogCandidates와 같은 모양으로 돌려준다. */
export function geminiStructure(call: GeminiCall = defaultCall) {
  return async (params: StructureParams): Promise<BlogCandidateDraft[]> => {
    const { rawText, maxItems, apiKey, targetCategory, language = "ko" } = params;
    const categoryInstruction = targetCategory ? `\n- 반드시 지정된 분류인 "${targetCategory}"(으)로 분류되도록 맞춰 작성하세요.` : "";
    const user = `아래 원본 자료를 바탕으로 블로그 글감 후보를 최대 ${maxItems}개 만들어주세요.${categoryInstruction}\n\n<data>\n${rawText.slice(0, 14_000)}\n</data>`;
    const system = getBlogStructurePrompt(language);
    let out: { text: string; blocked: boolean } | null = null;
    let last: unknown = null;
    for (const model of TEXT_MODELS) {
      try { out = await call({ apiKey, model, system, user }); break; }
      catch (e) { last = e; if (modelUnavailable(e)) continue; throw toDraftError(e); }
    }
    if (!out) throw toDraftError(last);
    if (out.blocked) throw new DraftError("refused", "AI가 이 자료로는 글감을 만들지 않았습니다. 다른 자료로 시도해 주세요.");
    let parsed: { candidates?: unknown } | null = null;
    try { parsed = JSON.parse(out.text) as { candidates?: unknown }; } catch { parsed = null; }
    if (!parsed || !Array.isArray(parsed.candidates)) throw new DraftError("bad_output", "AI 응답을 해석하지 못했습니다. 다시 시도해 주세요.");

    const currentYear = new Date().getFullYear();
    const list = (parsed.candidates as Record<string, unknown>[])
      .filter((c) => typeof c?.title === "string" && typeof c?.content === "string" && (c.title as string).trim() && (c.content as string).trim())
      .map((c) => ({
        title: sanitizeYear((c.title as string).trim(), currentYear).slice(0, 120),
        content: sanitizeYear((c.content as string).trim(), currentYear).slice(0, 800),
        category: targetCategory || (typeof c.category === "string" && c.category.trim() ? c.category.trim().slice(0, 100) : "미분류"),
        keywords: Array.isArray(c.keywords)
          ? c.keywords.filter((k): k is string => typeof k === "string").map((k) => sanitizeYear(k.trim(), currentYear)).filter(Boolean).slice(0, 6)
          : [],
        angle: typeof c.angle === "string" ? sanitizeYear(c.angle.trim(), currentYear).slice(0, 200) : "",
      }));
    if (!list.length) throw new DraftError("bad_output", "생성된 글감 후보가 없습니다. 다른 주소나 주제로 시도해 주세요.");
    return list.slice(0, maxItems);
  };
}
