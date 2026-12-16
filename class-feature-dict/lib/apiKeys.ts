import { createAdminClient } from "@/lib/supabase/admin";

/** 회원 본인이 등록한 Anthropic 키만 돌려준다(공용·운영자 키 폴백 없음). 없으면 null. */
export async function resolveAnthropicKey(userId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("user_api_keys")
    .select("api_key")
    .eq("user_id", userId)
    .eq("provider", "anthropic")
    .maybeSingle();
  const key = (data as { api_key?: string | null } | null)?.api_key?.trim();
  return key || null;
}
