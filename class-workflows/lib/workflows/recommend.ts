// AI 추천 핵심 — 회원이 적은 업무 설명을 읽고 사전의 사례 중 맞는 것을 고른다.
// 사례 이름·역할·체험은 검수된 사전(catalog)에서 가져오므로, 모델은 "어떤 사례가 맞는지"와 짧은 이유·흐름만 돌려준다.
// 회원 본인 키로만 호출(공용·운영자 키 폴백 없음). 입출력 JSON 모양은 원본 화면(wf.js)과 동일하게 맞춘다.
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import type { AiProvider } from "@/lib/apiKeys";
import { WF } from "@/lib/workflows";

export type RecommendResult = {
  status: "ok" | "none";
  matches: { id: string; why: string; human: string; usesAI: boolean }[];
  flow: { id: string; title: string; when: string }[];
  questions: string[];
  gaps: string[];
};

const MAX_TEXT = 2000;
/** 생각(thinking)도 출력 길이에 들어가므로 넉넉히 둔다. 실제 요금은 쓴 만큼만 나온다. */
const MAX_OUTPUT_TOKENS = 8000;
/** 실패를 자동으로 다시 부르면 회원 키에 두 번 과금될 수 있어 재시도하지 않는다. 라우트 제한(60초) 안에 끝낸다. */
const CALL_OPTIONS = { maxRetries: 0, timeout: 50_000 };

const strings = { type: "array", items: { type: "string" } };
const RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["status", "matches", "flow", "questions", "gaps"],
  properties: {
    status: { type: "string", enum: ["ok", "none"] },
    matches: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "why", "human", "usesAI"],
        properties: { id: { type: "string" }, why: { type: "string" }, human: { type: "string" }, usesAI: { type: "boolean" } },
      },
    },
    flow: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "title", "when"],
        properties: { id: { type: "string" }, title: { type: "string" }, when: { type: "string" } },
      },
    },
    questions: strings,
    gaps: strings,
  },
};

/** 답이 중간에 끊기거나 형식이 깨진 경우. 「맞는 사례 없음」과 섞이지 않게 오류로 올린다. */
export class IncompleteAnswerError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = `IncompleteAnswer:${reason}`;
  }
}

/** 사전 사례 목록을 모델에 줄 간단한 줄 목록으로. (이름·역할·체험은 화면이 사전에서 채우므로 id 중심) */
function catalogLines(): string {
  return WF.items
    .map((i) => `${i.id} | ${i.title} | 분야:${i.category} | ${i.usesAI ? "AI보조" : "규칙"} | 흐름:${i.flow}`)
    .join("\n");
}

function buildPrompt(text: string, answers: string[]): string {
  const extra = answers.length ? `\n추가로 답한 내용:\n${answers.map((a) => "- " + a).join("\n")}` : "";
  return [
    "너는 '바이브코딩 업무 자동화 프롬프트'의 추천 도우미다. 아래 사례 목록 중에서만 고른다. 새 사례를 지어내지 않는다.",
    "회원이 적은 업무 설명을 읽고, 가장 잘 맞는 사례를 최대 4개 고르고, 실행 순서(흐름)를 제안한다.",
    "반드시 아래 JSON 한 개만 출력한다(설명 문장 금지):",
    '{"status":"ok|none","matches":[{"id":"W-###","why":"내 얘기와 맞는 부분 한 문장","human":"사람이 확인할 부분 한 문장","usesAI":true|false}],"flow":[{"id":"W-### 또는 빈 문자열","title":"단계 이름","when":"언제/무엇"}],"questions":["추천을 정확히 하려 더 묻고 싶은 질문 최대 3개"],"gaps":["사전에 없어 더 설계가 필요한 범위 최대 3개"]}',
    "맞는 사례가 없으면 status는 'none'이고 matches는 빈 배열로 둔다. flow의 id는 사례 번호이거나(사전에 있는 단계), 사전에 없는 단계면 빈 문자열로 둔다.",
    "",
    "[사례 목록]",
    catalogLines(),
    "",
    "[회원 업무 설명]",
    text.slice(0, MAX_TEXT) + extra,
  ].join("\n");
}

async function callText(provider: AiProvider, model: string, apiKey: string, prompt: string): Promise<string> {
  if (provider === "anthropic") {
    const client = new Anthropic({ apiKey, ...CALL_OPTIONS });
    const r = await client.messages.create({
      model,
      max_tokens: MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: { type: "json_schema", schema: RESULT_SCHEMA } },
      messages: [{ role: "user", content: prompt }],
    });
    if (r.stop_reason !== "end_turn") throw new IncompleteAnswerError(String(r.stop_reason));
    return r.content.map((c) => (c.type === "text" ? c.text : "")).join("");
  }
  if (provider === "openai") {
    const client = new OpenAI({ apiKey, ...CALL_OPTIONS });
    const r = await client.chat.completions.create({
      model,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });
    const choice = r.choices[0];
    if (choice?.finish_reason !== "stop") throw new IncompleteAnswerError(String(choice?.finish_reason));
    return choice.message.content ?? "";
  }
  // gemini
  const client = new GoogleGenAI({ apiKey });
  const r = await client.models.generateContent({
    model,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });
  const reason = r.candidates?.[0]?.finishReason;
  if (reason && reason !== "STOP") throw new IncompleteAnswerError(String(reason));
  return r.text ?? "";
}

function clampStr(v: unknown, n: number): string {
  return typeof v === "string" ? v.slice(0, n) : "";
}

/** 모델 출력(JSON 문자열)을 화면이 기대하는 모양으로 검증·정리한다. 사전에 없는 id 는 버린다. */
function sanitize(raw: string): RecommendResult {
  let j: Record<string, unknown> = {};
  try {
    const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
    j = JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw);
  } catch {
    throw new IncompleteAnswerError("bad_json");
  }
  const known = new Map(WF.items.map((i) => [i.id.toUpperCase(), i]));
  const matches = Array.isArray(j.matches)
    ? (j.matches as Record<string, unknown>[])
        .map((m) => {
          const id = clampStr(m.id, 8).toUpperCase();
          const it = known.get(id);
          if (!it) return null;
          return { id, why: clampStr(m.why, 200), human: clampStr(m.human, 200), usesAI: it.usesAI };
        })
        .filter((x): x is RecommendResult["matches"][number] => !!x)
        .slice(0, 4)
    : [];
  const flow = Array.isArray(j.flow)
    ? (j.flow as Record<string, unknown>[])
        .map((f) => {
          const id = clampStr(f.id, 8).toUpperCase();
          const valid = id && known.has(id) ? id : "";
          return { id: valid, title: clampStr(f.title, 80), when: clampStr(f.when, 120) };
        })
        .slice(0, 12)
    : [];
  const questions = Array.isArray(j.questions) ? (j.questions as unknown[]).map((q) => clampStr(q, 150)).filter(Boolean).slice(0, 3) : [];
  const gaps = Array.isArray(j.gaps) ? (j.gaps as unknown[]).map((g) => clampStr(g, 150)).filter(Boolean).slice(0, 3) : [];
  const status: "ok" | "none" = matches.length ? "ok" : "none";
  return { status, matches, flow, questions, gaps };
}

export async function recommend(opts: {
  provider: AiProvider;
  model: string;
  apiKey: string;
  text: string;
  answers: string[];
}): Promise<RecommendResult> {
  const raw = await callText(opts.provider, opts.model, opts.apiKey, buildPrompt(opts.text, opts.answers));
  return sanitize(raw);
}
