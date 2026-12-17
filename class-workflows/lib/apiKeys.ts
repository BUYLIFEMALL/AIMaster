import { createAdminClient } from "@/lib/supabase/admin";

export type AiProvider = "anthropic" | "openai" | "gemini";

/** user_api_keys 의 provider 값. 화면·요청은 "claude"로 올 수 있어 여기서 맞춘다. */
export function normalizeProvider(v: unknown): AiProvider | null {
  const s = String(v ?? "").trim().toLowerCase();
  if (s === "anthropic" || s === "claude") return "anthropic";
  if (s === "openai" || s === "gpt") return "openai";
  if (s === "gemini" || s === "google") return "gemini";
  return null;
}

/** 회원 본인이 등록한 해당 제공자 키만 돌려준다(공용·운영자·다른 회원 키 폴백 없음). 없으면 null. */
export async function resolveMemberKey(userId: string, provider: AiProvider): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("user_api_keys")
    .select("api_key")
    .eq("user_id", userId)
    .eq("provider", provider)
    .maybeSingle();
  const key = (data as { api_key?: string | null } | null)?.api_key?.trim();
  return key || null;
}
