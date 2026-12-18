import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { KeyProvider } from "@/lib/ai/models";

// 최상위 규칙: 회원 본인 키만 쓴다. 없으면 null — 운영자·다른 회원 키로 대신 처리하지 않는다.
// 키는 공용 user_api_keys에 저장되어 다른 AIMaster 프로그램도 같은 키를 다시 쓴다.

export async function getUserKey(userId: string, provider: KeyProvider): Promise<string | null> {
  const { data, error } = await createAdminClient().from("user_api_keys").select("api_key").eq("user_id", userId).eq("provider", provider).maybeSingle();
  if (error || !data?.api_key) return null;
  return String(data.api_key).trim() || null;
}

export async function listUserKeys(userId: string): Promise<Record<string, string>> {
  const { data } = await createAdminClient().from("user_api_keys").select("provider, api_key").eq("user_id", userId);
  const out: Record<string, string> = {};
  for (const r of data ?? []) out[r.provider as string] = maskKey(String(r.api_key ?? ""));
  return out;
}

export async function saveUserKey(userId: string, provider: KeyProvider, apiKey: string): Promise<string | null> {
  const now = new Date().toISOString();
  const { error } = await createAdminClient().from("user_api_keys").upsert({ user_id: userId, provider, api_key: apiKey.trim(), updated_at: now }, { onConflict: "user_id,provider" });
  return error ? "키를 저장하지 못했습니다." : null;
}

export async function deleteUserKey(userId: string, provider: KeyProvider): Promise<string | null> {
  const { error } = await createAdminClient().from("user_api_keys").delete().eq("user_id", userId).eq("provider", provider);
  return error ? "키를 지우지 못했습니다." : null;
}

export function maskKey(key: string): string {
  return key.length <= 8 ? "••••" : `${key.slice(0, 4)}…${key.slice(-4)}`;
}

export class KeyMissingError extends Error {
  constructor(public provider: KeyProvider, label: string) {
    super(`${label} 키가 없습니다. 「API키등록·플랫폼연동」에서 본인 키를 등록해 주세요.`);
  }
}
