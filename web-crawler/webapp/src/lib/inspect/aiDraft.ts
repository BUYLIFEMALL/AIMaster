import { AI_MODEL_OPTIONS, type AiModel } from "@/lib/ai/models";

const DRAFT_PREFIX = "web-crawler.inspect-ai.";
const MAX_AGE_MS = 30 * 60 * 1000;
const CREDENTIAL_QUERY = /^code$|token|secret|password|signature|session|authorization|(?:^|[_-])(?:sig|auth|key)(?:$|[_-])|apikey/i;

export type InspectAiDraft = { url: string; model: AiModel | "" };

function draftUrl(input: string): string {
  const value = input.trim();
  if (!value || value.length > 4096) return "";
  try {
    const url = new URL(value);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) return "";
    if ([...url.searchParams.keys()].some((key) => CREDENTIAL_QUERY.test(key))) return "";
    return value.split("#", 1)[0];
  } catch { return ""; }
}

export function saveInspectAiDraft(userId: string, draft: InspectAiDraft, now: number) {
  try {
    window.sessionStorage.setItem(DRAFT_PREFIX + userId, JSON.stringify({
      url: draftUrl(draft.url), model: draft.model, savedAt: now,
    }));
  } catch { /* Storage can be blocked. */ }
}

export function clearInspectAiDrafts() {
  try {
    const keys = Object.keys(window.sessionStorage).filter((key) => key.startsWith(DRAFT_PREFIX));
    for (const key of keys) window.sessionStorage.removeItem(key);
  } catch { /* Storage can be blocked. */ }
}

export function takeInspectAiDraft(userId: string, now: number): InspectAiDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_PREFIX + userId);
    clearInspectAiDrafts();
    if (!raw) return null;
    const draft = JSON.parse(raw) as { url?: unknown; model?: unknown; savedAt?: unknown };
    if (typeof draft?.savedAt !== "number" || !Number.isFinite(draft.savedAt) || draft.savedAt > now || now - draft.savedAt > MAX_AGE_MS) return null;
    const url = typeof draft.url === "string" ? draftUrl(draft.url) : "";
    const model = AI_MODEL_OPTIONS.find((option) => option.value === draft.model)?.value ?? "";
    return url || model ? { url, model } : null;
  } catch { return null; }
}
