import "server-only";

import { z } from "zod";
import { type AudioPayload, readBounded } from "./admin-audio-http";
import type { GeminiSettings } from "./analysis-gemini-settings";
import { musicModelVersionSchema } from "./music-semantic-contract";

// 기본 보고서·음악 의미 분석 모델 대기. 원본처럼 긴 녹음도 기다리되 함수 한도 300초 안에 둔다.
export const audioProviderDeadlineMs = 120_000;
export type AdminAudioSource = AudioPayload | { fileUri: string; mime: string };

const providerEnvelope = z.object({
  modelVersion: z.unknown().optional(),
  candidates: z.array(z.object({
    finishReason: z.literal("STOP"),
    content: z.object({ parts: z.array(z.object({ text: z.string(), thought: z.boolean().optional() })).min(1) }),
  })).length(1),
});
// Gemini API 참조(generate-content, Candidate.finishReason)의 공식 값. 목록 밖 값은 기록하지 않는다.
const finishReasonSchema = z.enum(["FINISH_REASON_UNSPECIFIED", "STOP", "MAX_TOKENS", "SAFETY", "RECITATION", "LANGUAGE", "OTHER",
  "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "MALFORMED_FUNCTION_CALL", "IMAGE_SAFETY", "IMAGE_PROHIBITED_CONTENT", "IMAGE_OTHER",
  "NO_IMAGE", "IMAGE_RECITATION", "UNEXPECTED_TOOL_CALL", "TOO_MANY_TOOL_CALLS", "MISSING_THOUGHT_SIGNATURE", "MALFORMED_RESPONSE",
  "ESCALATION", "PUP_LIMITED_DISABLED", "CONTINUATION"]);
const providerFinish = z.object({ candidates: z.tuple([z.object({ finishReason: finishReasonSchema })]) });
type AudioFinishReason = z.infer<typeof finishReasonSchema>;
type AudioProviderFailure = "provider_error" | "invalid_response" | "timed_out";
type AudioResponseStage = "empty_body" | "too_large" | "envelope_json" | "envelope" | "result_json" | "result_schema" | "findings" | "credential";
// 거절 원인(출력 상한·생각 토큰) 판정용 토큰 수. 공급자 응답의 0 이상 정수만 옮기고 본문·키는 기록하지 않는다.
const usageFields = ["promptTokenCount", "candidatesTokenCount", "thoughtsTokenCount", "totalTokenCount"] as const;
type AudioUsage = Partial<Record<(typeof usageFields)[number], number>>;

function providerUsage(envelope: unknown): AudioUsage {
  const usage = envelope && typeof envelope === "object" ? (envelope as { usageMetadata?: unknown }).usageMetadata : undefined;
  if (!usage || typeof usage !== "object") return {};
  return Object.fromEntries(usageFields.flatMap(field => {
    const value = (usage as Record<string, unknown>)[field];
    return Number.isSafeInteger(value) && (value as number) >= 0 ? [[field, value as number]] : [];
  }));
}

export function audioResponseRejected(stage: AudioResponseStage, finishReason?: AudioFinishReason, usage: AudioUsage = {}) {
  console.warn("admin_audio_file_response_rejected", { stage, ...(finishReason && { finishReason }), ...usage });
}

export async function requestAudioReport<Schema extends z.ZodType>(
  { key, model }: GeminiSettings, audio: AdminAudioSource, schema: Schema,
  instruction: string, maxOutputTokens: number, signal: AbortSignal, send: typeof fetch, responseLimit = 64 * 1024,
): Promise<{ data: z.output<Schema>; modelVersion?: string } | { reason: AudioProviderFailure }> {
  let raw: Buffer | undefined;
  try {
    signal.throwIfAborted();
    const reply = await send(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", redirect: "error", credentials: "omit", cache: "no-store", signal,
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: instruction }, "bytes" in audio
          ? { inlineData: { mimeType: audio.mime, data: audio.bytes.toString("base64") } }
          : { fileData: { mimeType: audio.mime, fileUri: audio.fileUri } }] }],
        generationConfig: { candidateCount: 1, maxOutputTokens, responseMimeType: "application/json", responseJsonSchema: z.toJSONSchema(schema) },
      }),
    });
    if (!reply.ok) { void reply.body?.cancel().catch(() => undefined); return { reason: "provider_error" }; }
    raw = await readBounded(reply.body, responseLimit, signal);
  } catch { return { reason: signal.aborted ? "timed_out" : "provider_error" }; }
  let usage: AudioUsage = {};
  const invalid = (stage: AudioResponseStage, finishReason?: AudioFinishReason) => {
    if ("fileUri" in audio) audioResponseRejected(stage, finishReason, usage);
    return { reason: "invalid_response" as const };
  };
  // readBounded는 응답 상한을 넘으면 undefined를 돌려준다. 빈 본문과 구분해 기록한다.
  if (!raw) return invalid("too_large");
  if (raw.length === 0) return signal.aborted ? { reason: "timed_out" } : invalid("empty_body");
  let stage: AudioResponseStage = "envelope_json";
  try {
    const envelope: unknown = JSON.parse(raw.toString("utf8"));
    usage = providerUsage(envelope);
    const parsedResult = providerEnvelope.safeParse(envelope);
    if (!parsedResult.success) {
      if (signal.aborted) return { reason: "timed_out" };
      const finish = providerFinish.safeParse(envelope);
      return invalid("envelope", finish.success ? finish.data.candidates[0].finishReason : undefined);
    }
    const parsed = parsedResult.data;
    stage = "result_json";
    const report: unknown = JSON.parse(parsed.candidates[0].content.parts.filter(part => !part.thought).map(part => part.text).join(""));
    stage = "result_schema";
    const data = schema.parse(report);
    const version = musicModelVersionSchema.safeParse(parsed.modelVersion);
    return { data, ...(version.success && !version.data.includes(key) && { modelVersion: version.data }) };
  } catch { return signal.aborted ? { reason: "timed_out" } : invalid(stage); }
}
