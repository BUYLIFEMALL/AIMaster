import { z } from "zod";
import {
  styleDnaGenerationDefaultPath, styleDnaGenerationDefaultProviders, type StyleDnaGenerationDefaultProvider,
} from "@/lib/reference-analysis/style-dna-generation-credential-contract";

// 카드별 기본 생성 모델(2026-12-10 주인님 지시). 키 등록 경로와 다른 주소라 기존 키 화면의 응답 검사에는 영향이 없다.
//   GET /api/admin/style-dna/generation-defaults → { defaults: { fal|replicate|openai: { configured, model } } }
//   PUT { provider, model, expectedModel } → { provider, model }   (409 stale: 다른 곳에서 먼저 바꿈, 409 not_configured: 키 없음)
// 응답에 정해 둔 칸 말고 다른 칸이 있으면 strict 스키마가 거절한다.
const entry = z.strictObject({ configured: z.boolean(), model: z.string().min(1).max(64) });
const reply = z.strictObject({ defaults: z.strictObject({ fal: entry, replicate: entry, openai: entry }) });
const saved = z.strictObject({ provider: z.enum(styleDnaGenerationDefaultProviders), model: z.string().min(1).max(64) });
export type StyleDnaGenerationDefaults = z.infer<typeof reply>["defaults"];
type Issue = "login" | "forbidden" | "storage" | "stale" | "not_configured" | "invalid" | "failed";
type Outcome<T> = { kind: "ok"; value: T } | { kind: Issue };

async function call<T>(schema: z.ZodType<T>, init: RequestInit): Promise<Outcome<T>> {
  try {
    const response = await fetch(styleDnaGenerationDefaultPath, { ...init, credentials: "same-origin", cache: "no-store" });
    if (response.status === 401) return { kind: "login" };
    if (response.status === 403) return { kind: "forbidden" };
    if (response.status === 503) return { kind: "storage" };
    if (response.status === 409) {
      const issue = z.object({ code: z.enum(["stale", "not_configured"]) }).safeParse(await response.json().catch(() => undefined));
      return { kind: issue.success ? issue.data.code : "failed" };
    }
    if (response.status === 400 || response.status === 413) return { kind: "invalid" };
    if (!response.ok) return { kind: "failed" };
    const result = schema.safeParse(await response.json());
    return result.success ? { kind: "ok", value: result.data } : { kind: "failed" };
  } catch { return { kind: "failed" }; }
}

export function readStyleDnaGenerationDefaults(signal: AbortSignal) {
  return call(reply, { method: "GET", signal });
}

export function saveStyleDnaGenerationDefault(input: { provider: StyleDnaGenerationDefaultProvider; model: string; expectedModel: string }, signal: AbortSignal) {
  return call(saved.refine(value => value.provider === input.provider && value.model === input.model), {
    method: "PUT", signal, headers: { "content-type": "application/json" }, body: JSON.stringify(input),
  });
}
