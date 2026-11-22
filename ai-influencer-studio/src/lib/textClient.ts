// 글 생성 세 회사 호출(2026-11-23, CC-SNS-01). 기존 Gemini 호출 모양(models.generateContent) 그대로 받아 고른 회사로 한 번만 보낸다.
// 재시도 0, 다른 회사·모델로 폴백 없음, 오류에 원문·키를 싣지 않는다.
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";
import type { TextProvider } from "./textModels";

const TIMEOUT_MS = 80_000;
const MAX_OUTPUT_TOKENS = 8000;

export type TextTarget = { provider: TextProvider; id: string };
export type TextReply = { text?: string; stop?: string };
type ClaudeReply = { stop_reason: string | null; content: readonly { type: string; text?: string }[] };
type Deps = { fetchImpl?: typeof fetch; createClaude?: (body: Anthropic.MessageCreateParamsNonStreaming) => Promise<ClaudeReply> };

/** Gemini 형 스키마(대문자)나 JSON Schema → 엄격한 JSON Schema */
export function toJsonSchema(value: unknown): Record<string, unknown> {
  const s = (value ?? {}) as { type?: unknown; properties?: Record<string, unknown>; items?: unknown };
  const type = String(s.type ?? "string").toLowerCase();
  if (type === "array") return { type, items: toJsonSchema(s.items) };
  if (type !== "object") return { type };
  const entries = Object.entries(s.properties ?? {});
  return { type, properties: Object.fromEntries(entries.map(([k, v]) => [k, toJsonSchema(v)])), required: entries.map(([k]) => k), additionalProperties: false };
}

/** 묶어 보낸 { result }를 원래 모양의 글로 */
function unwrap(text: string): string {
  return text ? JSON.stringify((JSON.parse(text) as { result?: unknown }).result ?? null) : "";
}

export function textClient(apiKey: string, target?: TextTarget, deps: Deps = {}): { models: { generateContent: (args: GenerateContentParameters) => Promise<TextReply> } } {
  if (!target || target.provider === "gemini") {
    const ai = new GoogleGenAI({ apiKey });
    return {
      models: {
        generateContent: async (args) => {
          const res = await ai.models.generateContent(target ? { ...args, model: target.id } : args);
          const finish = res.candidates?.[0]?.finishReason as string | undefined;
          const stop = finish === "MAX_TOKENS" ? "max_tokens" : finish === "SAFETY" || finish === "PROHIBITED_CONTENT" ? "refusal" : undefined;
          return { text: res.text, ...(stop ? { stop } : {}) };
        },
      },
    };
  }

  const prepare = (args: GenerateContentParameters) => ({
    prompt: String(args.contents),
    system: typeof args.config?.systemInstruction === "string" ? args.config.systemInstruction : undefined,
    schema: {
      type: "object",
      properties: { result: toJsonSchema(args.config?.responseJsonSchema ?? args.config?.responseSchema) },
      required: ["result"],
      additionalProperties: false,
    },
  });

  if (target.provider === "anthropic") {
    const create = deps.createClaude ?? ((body: Anthropic.MessageCreateParamsNonStreaming) =>
      new Anthropic({ apiKey, authToken: null, baseURL: "https://api.anthropic.com", maxRetries: 0, timeout: TIMEOUT_MS }).messages.create(body));
    return {
      models: {
        generateContent: async (args) => {
          const { prompt, system, schema } = prepare(args);
          let res: ClaudeReply;
          try {
            res = await create({
              model: target.id,
              max_tokens: MAX_OUTPUT_TOKENS,
              ...(system ? { system } : {}),
              messages: [{ role: "user", content: prompt }],
              output_config: { effort: "low", format: { type: "json_schema", schema } },
            });
          } catch (e) {
            const timedOut = e instanceof Anthropic.APIConnectionTimeoutError;
            const status = timedOut ? 504 : e instanceof Anthropic.APIError ? e.status : undefined;
            throw Object.assign(new Error("claude request failed"), { status });
          }
          if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return { text: "", stop: res.stop_reason };
          return { text: unwrap(res.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("")) };
        },
      },
    };
  }

  const send = deps.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  return {
    models: {
      generateContent: async (args) => {
        const { prompt, system, schema } = prepare(args);
        const res = await send("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          body: JSON.stringify({
            model: target.id,
            messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: prompt }],
            // GPT-5·6 계열: 온도 지정·max_tokens 거부(공용 openai-request-params와 같은 규칙)
            max_completion_tokens: MAX_OUTPUT_TOKENS,
            response_format: { type: "json_schema", json_schema: { name: "influencer_text", strict: true, schema } },
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const code = data?.error?.code;
          throw Object.assign(new Error("openai request failed"), { status: res.status, ...(typeof code === "string" ? { code } : {}) });
        }
        const choice = data?.choices?.[0];
        if (choice?.message?.refusal || choice?.finish_reason === "content_filter") return { text: "", stop: "refusal" };
        if (choice?.finish_reason === "length") return { text: "", stop: "max_tokens" };
        return { text: unwrap(String(choice?.message?.content ?? "")) };
      },
    },
  };
}
