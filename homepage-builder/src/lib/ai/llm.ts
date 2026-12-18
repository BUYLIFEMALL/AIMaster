import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { findTextModel, PROVIDER_LABEL, type TextModel } from "./models";
import { getUserKey, KeyMissingError } from "@/lib/keys";

// 회원 본인 키로 고른 모델에 JSON 결과를 요청한다. 유료 호출이라 재시도하지 않는다(이중 과금 방지).

export class AiError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

type JsonSchema = Record<string, unknown>;

export async function callJson<T>(userId: string, modelId: string, opts: { system: string; user: string; schema: JsonSchema; maxTokens?: number }): Promise<{ data: T; model: TextModel }> {
  const model = findTextModel(modelId);
  const key = await getUserKey(userId, model.provider);
  if (!key) throw new KeyMissingError(model.provider, PROVIDER_LABEL[model.provider]);
  const text =
    model.provider === "anthropic" ? await claude(key, model.id, opts)
      : model.provider === "openai" ? await openai(key, model.id, opts)
        : await gemini(key, model.id, opts);
  try {
    return { data: JSON.parse(text) as T, model };
  } catch {
    throw new AiError("AI 응답을 읽지 못했습니다. 다시 시도해 주세요.");
  }
}

async function claude(key: string, model: string, o: { system: string; user: string; schema: JsonSchema; maxTokens?: number }): Promise<string> {
  const client = new Anthropic({ apiKey: key, maxRetries: 0, timeout: 280_000 });
  // Sonnet·Opus는 안전 분류기가 거절하면 서버가 다른 모델로 이어 받게 한다(server-side fallback, 기본 경로).
  const fallback = model !== "claude-haiku-5-5";
  try {
    const stream = client.beta.messages.stream({
      model,
      max_tokens: o.maxTokens ?? 16000,
      system: o.system,
      messages: [{ role: "user", content: o.user }],
      output_config: { effort: "low", format: { type: "json_schema", schema: o.schema } },
      ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") throw new AiError("AI가 이 요청을 처리하지 않았습니다. 내용을 바꿔 다시 시도해 주세요.", 422);
    if (msg.stop_reason === "max_tokens") throw new AiError("글이 너무 길어 한 번에 처리하지 못했습니다. 블록 하나씩 바꿔 주세요.", 422);
    const block = msg.content.find((b) => b.type === "text");
    return block && block.type === "text" ? block.text : "";
  } catch (e) {
    if (e instanceof AiError) throw e;
    throw new AiError(apiMessage("Claude", e));
  }
}

async function openai(key: string, model: string, o: { system: string; user: string; schema: JsonSchema; maxTokens?: number }): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      instructions: o.system,
      input: o.user,
      max_output_tokens: o.maxTokens ?? 16000,
      text: { format: { type: "json_schema", name: "result", schema: o.schema, strict: true } },
    }),
    signal: AbortSignal.timeout(280_000),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string }; output?: { type: string; content?: { type: string; text?: string; refusal?: string }[] }[] };
  if (!res.ok) throw new AiError(httpMessage("OpenAI", res.status, body.error?.message));
  for (const item of body.output ?? []) for (const c of item.content ?? []) {
    if (c.type === "refusal") throw new AiError("AI가 이 요청을 처리하지 않았습니다. 내용을 바꿔 다시 시도해 주세요.", 422);
    if (c.type === "output_text" && c.text) return c.text;
  }
  throw new AiError("OpenAI가 결과를 돌려주지 않았습니다.");
}

async function gemini(key: string, model: string, o: { system: string; user: string; schema: JsonSchema; maxTokens?: number }): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: o.system }] },
      contents: [{ role: "user", parts: [{ text: o.user }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: o.schema, maxOutputTokens: o.maxTokens ?? 16000 },
    }),
    signal: AbortSignal.timeout(280_000),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string }; candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  if (!res.ok) throw new AiError(httpMessage("Gemini", res.status, body.error?.message));
  const cand = body.candidates?.[0];
  if (cand?.finishReason === "SAFETY") throw new AiError("AI가 이 요청을 처리하지 않았습니다. 내용을 바꿔 다시 시도해 주세요.", 422);
  const text = (cand?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  if (!text) throw new AiError("Gemini가 결과를 돌려주지 않았습니다.");
  return text;
}

function httpMessage(name: string, status: number, raw?: string): string {
  if (status === 401 || status === 403) return `${name} 키가 올바르지 않거나 권한이 없습니다. 「API키등록·플랫폼연동」에서 본인 키를 확인해 주세요.`;
  if (status === 429) return `${name} 사용 한도에 걸렸습니다. 잠시 뒤 다시 시도하거나 결제·한도를 확인해 주세요.`;
  if (status === 404) return `${name}에서 이 모델을 쓸 수 없습니다. 다른 모델을 골라 주세요.`;
  return `${name} 요청이 실패했습니다(${status}). ${(raw ?? "").replace(/[A-Za-z0-9_-]{30,}/g, "***").slice(0, 160)}`;
}

function apiMessage(name: string, e: unknown): string {
  const status = (e as { status?: number })?.status;
  if (typeof status === "number") return httpMessage(name, status, (e as Error).message);
  return `${name} 연결에 실패했습니다. 잠시 뒤 다시 시도해 주세요.`;
}
