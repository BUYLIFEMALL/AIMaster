// 텍스트·분석 모델 선택(2026-11-23, CC-SNS-01, 주인님 「최신 모델순으로 선택저장」).
// 저장: 비공개 버킷 aif-history의 `{회원}/settings/text-model.json`(서버만 읽고 씀, 표 변경 없음).
// 목록: 루트 docs/AI_MODEL_CATALOG.md 1절 추천 9개 + 0-1절(2026-11-19 확인한 새 모델). 회사 안에서는 최신·상위 모델 먼저.
import { TEXT_PROVIDER_LABEL, missingTextKeyMessage, type TextProvider } from "./textModels";

export type TextChoice = { id: string; name: string; provider: TextProvider; note: string };

export const TEXT_CHOICE_PROVIDERS: TextProvider[] = ["openai", "anthropic", "gemini"];

export const TEXT_CHOICES: readonly TextChoice[] = [
  { provider: "openai", id: "gpt-6.2-astra", name: "GPT-6.2 Astra", note: "최신 · 최고 성능" },
  { provider: "openai", id: "gpt-6.2-sol", name: "GPT-6.2 Sol", note: "최신 · 품질과 비용 균형" },
  { provider: "openai", id: "gpt-6.1-terra", name: "GPT-6.1 Terra", note: "균형 (추천)" },
  { provider: "openai", id: "gpt-6-astra", name: "GPT-6 Astra", note: "이전 최고 성능 · 비용 높음" },
  { provider: "openai", id: "gpt-6-luna", name: "GPT-6 Luna", note: "가성비" },
  { provider: "anthropic", id: "claude-fable-5-2", name: "Claude Fable 5.2", note: "최신 · 최고 성능 · 비용 높음" },
  { provider: "anthropic", id: "claude-opus-5-5", name: "Claude Opus 5.5", note: "최고 품질" },
  { provider: "anthropic", id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", note: "균형 (추천)" },
  { provider: "anthropic", id: "claude-haiku-5-5", name: "Claude Haiku 5.5", note: "가성비" },
  { provider: "gemini", id: "gemini-4-carbon", name: "Gemini 4 Carbon", note: "최신 · 최고 성능 · 결제 연결 키 필요" },
  { provider: "gemini", id: "gemini-4-neon", name: "Gemini 4 Neon", note: "최신 · 품질과 비용 균형 · 결제 연결 키 필요" },
  { provider: "gemini", id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", note: "최신 · 빠름" },
  { provider: "gemini", id: "gemini-4-argon", name: "Gemini 4 Argon", note: "최고 품질 · 결제 연결 키 필요" },
  { provider: "gemini", id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", note: "균형 (추천)" },
  { provider: "gemini", id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite", note: "가성비" },
];

export function findTextChoice(id: unknown): TextChoice | null {
  return TEXT_CHOICES.find((m) => m.id === id) ?? null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Bucket = any; // Supabase 저장소 클라이언트 또는 시험용 가짜
const FILE = "text-model.json";

/** 고른 모델. 고른 적 없으면 null, 확인하지 못하면 던진다(기본 회사로 바꿔 부르지 않게) */
export async function readTextChoice(bucket: Bucket, userId: string): Promise<TextChoice | null> {
  const dir = `${userId}/settings`;
  const listed = await bucket.list(dir, { limit: 100 });
  if (listed.error || !Array.isArray(listed.data)) throw new Error("TEXT_CHOICE_UNREADABLE");
  if (!(listed.data as { name: string }[]).some((f) => f.name === FILE)) return null;
  const { data, error } = await bucket.download(`${dir}/${FILE}`);
  if (error || !data) throw new Error("TEXT_CHOICE_UNREADABLE");
  const choice = findTextChoice((JSON.parse(await data.text()) as { model?: unknown }).model);
  if (!choice) throw new Error("TEXT_CHOICE_RETIRED");
  return choice;
}

/** 목록 밖이면 null */
export async function saveTextChoice(bucket: Bucket, userId: string, id: unknown): Promise<TextChoice | null> {
  const choice = findTextChoice(id);
  if (!choice) return null;
  // cacheControl 0: 바꾼 직후의 호출이 옛 선택을 읽지 않게
  const { error } = await bucket.upload(`${userId}/settings/${FILE}`, Buffer.from(JSON.stringify({ model: choice.id })), { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error("TEXT_CHOICE_UNSAVED");
  return choice;
}

export type ResolvedText =
  | { ok: true; apiKey: string; choice: TextChoice }
  | { ok: false; status: number; error: string; needApiKey?: boolean };

/** 고른 모델(없으면 기능별 기본)과 그 회사의 회원 본인 키. 다른 회사 키로 대신하지 않는다 */
export async function resolveText(bucket: Bucket, userId: string, fallbackModel: string, getKey: (provider: TextProvider) => Promise<string | null>): Promise<ResolvedText> {
  let choice: TextChoice | null;
  try {
    choice = (await readTextChoice(bucket, userId)) ?? findTextChoice(fallbackModel);
  } catch {
    return { ok: false, status: 502, error: "저장한 텍스트·분석 모델을 확인하지 못해 호출하지 않았습니다. 잠시 뒤 다시 누르거나 모델을 다시 골라 주세요." };
  }
  if (!choice) return { ok: false, status: 500, error: "텍스트·분석 모델 설정이 올바르지 않습니다." };
  const apiKey = await getKey(choice.provider);
  return apiKey ? { ok: true, apiKey, choice } : { ok: false, status: 400, error: missingTextKeyMessage(choice.provider), needApiKey: true };
}

export const providerLabel = (provider: TextProvider) => TEXT_PROVIDER_LABEL[provider];
