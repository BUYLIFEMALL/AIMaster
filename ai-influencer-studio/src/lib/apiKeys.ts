import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

import type { HostedProvider, ImageProvider } from "./imageModels";

export type ApiKeyProvider = ImageProvider;

/**
 * 로그인한 회원 본인이 user_api_keys 테이블에 등록한 본인 Gemini API 키를 가져온다.
 * 최상위 절대 불변 규칙 (2026-10-09 지시):
 * 타인/운영자 키 폴백이나 공용 키를 절대 제공하지 않는다.
 * 키가 없으면 null을 반환하며, 클라이언트에서 "본인 키를 등록해주세요"를 띄운다.
 */
export async function getUserGeminiApiKey(userId: string): Promise<string | null> {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("user_api_keys")
    .select("api_key")
    .eq("user_id", userId)
    .eq("provider", "gemini")
    .maybeSingle();

  return data?.api_key?.trim() || null;
}

/**
 * 회원 본인의 이미지 플랫폼 키를 공용 표(user_api_keys)에 저장한다 — 다른 프로그램도 같은 키를 쓴다.
 */
export async function saveUserApiKey(userId: string, provider: ApiKeyProvider, apiKey: string): Promise<{ success: boolean }> {
  const { error } = await createAdminClient()
    .from("user_api_keys")
    .upsert({ user_id: userId, provider, api_key: apiKey, updated_at: new Date().toISOString() }, { onConflict: "user_id,provider" });
  return { success: !error };
}

/**
 * 회원 본인 키 한 줄을 공용 표(user_api_keys)에서 지운다(2026-11-24). 공용 표라 다른 프로그램에서도 사라진다 — 화면에서 두 번 확인한다.
 */
export async function deleteUserApiKey(userId: string, provider: ApiKeyProvider | "anthropic"): Promise<{ success: boolean }> {
  const { error } = await createAdminClient()
    .from("user_api_keys")
    .delete()
    .eq("user_id", userId)
    .eq("provider", provider);
  return { success: !error };
}

/** 프롬프트 만들기에 쓰는 회원 본인 Claude 키(공용 provider "anthropic"). 없으면 null */
export async function getUserAnthropicApiKey(userId: string): Promise<string | null> {
  const { data } = await createAdminClient().from("user_api_keys").select("api_key").eq("user_id", userId).eq("provider", "anthropic").maybeSingle();
  return data?.api_key?.trim() || null;
}

/** 회원 본인 Claude 키(공용 provider "anthropic") 지우기(2026-11-24). 기존 삭제 로직 그대로 — 본인 행·이 제공자만 */
export async function deleteUserAnthropicApiKey(userId: string): Promise<boolean> {
  return (await deleteUserApiKey(userId, "anthropic")).success;
}

export async function saveUserAnthropicApiKey(userId: string, apiKey: string): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("user_api_keys")
    .upsert({ user_id: userId, provider: "anthropic", api_key: apiKey, updated_at: new Date().toISOString() }, { onConflict: "user_id,provider" });
  return !error;
}

/** 유튜브 토큰 갱신에 쓰는 회원 본인 Google 앱(공용 표). 없으면 null */
export async function getUserGoogleApp(userId: string): Promise<{ clientId: string; clientSecret: string } | null> {
  const { data } = await createAdminClient()
    .from("user_api_keys")
    .select("provider, api_key")
    .eq("user_id", userId)
    .in("provider", ["google_client_id", "google_client_secret"]);
  const value = (name: string) => data?.find((r: { provider: string; api_key: string | null }) => r.provider === name)?.api_key?.trim();
  const clientId = value("google_client_id");
  const clientSecret = value("google_client_secret");
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/**
 * 마스킹된 키 문자열 (보안용)
 */
export function maskApiKey(key: string): string {
  if (!key || key.length < 8) return "••••••••";
  return key.slice(0, 6) + "••••••••" + key.slice(-4);
}

/**
 * 회원 본인이 user_api_keys에 등록한 OpenAI 키(2026-11-20, R3 3-A — 이미지 모델에서 OpenAI를 골랐을 때만 조회).
 * 공용 표의 provider 이름 "openai"를 그대로 쓴다 — 다른 프로그램(메인 사이트 「API 키 설정」 등)에서 이미 넣은 키를 다시 묻지 않는다.
 * 다른 회원·운영자 키로 대신하지 않는다. 없으면 null.
 */
export async function getUserOpenAIApiKey(userId: string): Promise<string | null> {
  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("user_api_keys")
    .select("api_key")
    .eq("user_id", userId)
    .eq("provider", "openai")
    .maybeSingle();

  return data?.api_key?.trim() || null;
}

/**
 * 회원 본인이 user_api_keys에 등록한 Replicate·fal 키(2026-11-23). 다른 프로그램에서 넣은 키를 그대로 쓴다.
 * 다른 회원·운영자 키로 대신하지 않는다. 없으면 null.
 */
export async function getUserHostedApiKey(userId: string, provider: HostedProvider): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("user_api_keys")
    .select("api_key")
    .eq("user_id", userId)
    .eq("provider", provider)
    .maybeSingle();

  return data?.api_key?.trim() || null;
}
