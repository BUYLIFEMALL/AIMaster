import "server-only";
import { getUserAnthropicApiKey, getUserGeminiApiKey, getUserOpenAIApiKey } from "@/lib/apiKeys";
import { BUCKET } from "@/lib/historyStore";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveText, type ResolvedText } from "@/lib/textChoice";
import { DEFAULT_TEXT_MODEL } from "@/lib/textModels";

const KEY_OF = { gemini: getUserGeminiApiKey, openai: getUserOpenAIApiKey, anthropic: getUserAnthropicApiKey };

/** 글 기능 네 곳이 함께 쓰는 「고른 모델 + 본인 키」 */
export function resolveTextAccess(userId: string, fallbackModel: string = DEFAULT_TEXT_MODEL): Promise<ResolvedText> {
  return resolveText(createAdminClient().storage.from(BUCKET), userId, fallbackModel, (provider) => KEY_OF[provider](userId));
}
