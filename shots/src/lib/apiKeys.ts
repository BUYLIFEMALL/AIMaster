import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApiKeyProvider, Database } from "@/types/database.types";

export const PROVIDER_LABELS: Record<ApiKeyProvider, string> = {
  openai: "OpenAI (GPT — 영상 대본 생성)",
  anthropic: "Anthropic (Claude)",
  gemini: "Google (Gemini — 장면 이미지 생성)",
  perplexity: "Perplexity (실시간 주제 수집)",
  suno: "Suno (배경음악)",
  json2video: "JSON2VIDEO 연동(최종 영상렌더링)",
  google_client_id: "Google OAuth Client ID (유튜브 채널 연동)",
  google_client_secret: "Google OAuth Client Secret (유튜브 채널 연동)",
  meta_app_id: "Meta App ID (인스타그램 계정 연동)",
  meta_app_secret: "Meta App Secret (인스타그램 계정 연동)",
  facebook_app_id: "Facebook 앱 ID (Facebook 페이지 방식 — INSTA 포스팅과 같은 칸)",
  facebook_app_secret: "Facebook 앱 시크릿 (Facebook 페이지 방식 — INSTA 포스팅과 같은 칸)",
  // 2026-11-20: Meta 앱이 「비즈니스용 Facebook 로그인」이면 필요(선택). 앱 화면 → 비즈니스용 Facebook 로그인 → 구성에서 만든 숫자
  facebook_login_config_id: "Facebook 로그인 구성 ID (비즈니스용 Facebook 로그인 앱만 · 선택)",
  // v1.32 장면 AI 영상(선택 — 기본은 Gemini 키). 다른 프로그램(AI 쇼츠 원스톱)과 같은 공용 칸
  fal: "fal (장면 AI 영상 · 선택)",
  replicate: "Replicate (장면 AI 영상 · 선택, 가장 저렴)",
  // v1.40 배경음악 모델 고르기(선택). AI 음악 스튜디오와 같은 공용 칸
  elevenlabs: "ElevenLabs (배경음악 · 선택)",
};

// 등록 폼(설정 페이지)에 노출할 프로바이더 목록. PROVIDER_LABELS에서 그대로 뽑아 쓰기 때문에
// 새 프로바이더 추가 시 여기 따로 안 챙겨도 자동으로 저장 허용 목록에 포함된다.
export const ALL_PROVIDERS = Object.keys(PROVIDER_LABELS) as ApiKeyProvider[];

// 설정 페이지에서 그룹으로 나눠 보여주기 위한 목록.
export const AI_PROVIDERS: ApiKeyProvider[] = ["openai", "anthropic", "gemini", "perplexity", "suno", "json2video", "fal", "replicate", "elevenlabs"];

export async function getUserApiKey(
  supabase: SupabaseClient<Database>,
  userId: string,
  provider: ApiKeyProvider,
): Promise<string | null> {
  const { data } = await supabase
    .from("user_api_keys")
    .select("api_key")
    .eq("user_id", userId)
    .eq("provider", provider)
    .maybeSingle();

  return data?.api_key ?? null;
}

/**
 * 로그인한 회원 본인이 등록한 키만 돌려준다. 없으면 null — 운영자·다른 회원 키로 대신하지 않는다
 * (최상위 규칙 docs/TOP_RULE_PERSONAL_ACCOUNT_API.md). 2026-10-09 앱 공용 환경변수 폴백 삭제.
 */
export async function resolveApiKey(
  supabase: SupabaseClient<Database>,
  userId: string,
  provider: ApiKeyProvider,
): Promise<string | null> {
  return getUserApiKey(supabase, userId, provider);
}

/**
 * 이 앱은 각 회원이 본인 API 키를 등록해서 본인 키로 생성 기능을 쓰는 것을 기본 모델로 한다.
 * 화면에서 "이 기능을 쓰려면 키를 등록하세요" 안내를 보여주기 위해, 앱 폴백 키 존재 여부와
 * 무관하게 본인이 직접 등록한 키가 있는지만 확인한다.
 */
export async function getRegisteredProviders(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<Set<ApiKeyProvider>> {
  const { data } = await supabase.from("user_api_keys").select("provider").eq("user_id", userId);
  return new Set((data ?? []).map((row) => row.provider));
}

export function maskApiKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 6)}${"•".repeat(8)}${key.slice(-4)}`;
}

/**
 * v1.23: Instagram(Facebook 로그인) 연결에 쓸 회원 본인 앱. INSTA 포스팅과 같은 순서 —
 * Facebook 앱 칸(facebook_app_id/secret)을 먼저, 없으면 예전 칸(meta_app_id/secret). 둘 다 회원 본인 키다.
 */
export async function resolveFacebookLoginApp(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<{ appId: string | null; appSecret: string | null; configId: string | null }> {
  const [fbId, fbSecret, fbConfig] = await Promise.all([
    resolveApiKey(supabase, userId, "facebook_app_id"),
    resolveApiKey(supabase, userId, "facebook_app_secret"),
    resolveApiKey(supabase, userId, "facebook_login_config_id"),
  ]);
  // 구성 ID는 Facebook 앱 칸과 짝일 때만 쓴다(예전 Meta 칸 앱에는 보내지 않음)
  if (fbId) return { appId: fbId, appSecret: fbSecret, configId: fbConfig };
  const [metaId, metaSecret] = await Promise.all([
    resolveApiKey(supabase, userId, "meta_app_id"),
    resolveApiKey(supabase, userId, "meta_app_secret"),
  ]);
  return { appId: metaId, appSecret: metaSecret, configId: null };
}
