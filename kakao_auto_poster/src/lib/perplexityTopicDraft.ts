const PREFIX = "kakao.perplexityTopic.";
const PENDING_PREFIX = "kakao.perplexityPending.";
const MAX_AGE = 30 * 60 * 1000;

export function saveTopicForSettings(userId: string, topicId: string, now: number) {
  try {
    window.sessionStorage.setItem(PREFIX + userId, JSON.stringify({ topicId, savedAt: now }));
  } catch { /* Storage can be blocked. */ }
}

export function clearTopicsForSettings() {
  try {
    const keys = Object.keys(window.sessionStorage).filter((key) => key.startsWith(PREFIX));
    for (const key of keys) window.sessionStorage.removeItem(key);
  } catch { /* Storage can be blocked. */ }
}

export function takeTopicForSettings(userId: string, now: number): string | null {
  try {
    const raw = window.sessionStorage.getItem(PREFIX + userId);
    clearTopicsForSettings();
    if (!raw) return null;
    const draft = JSON.parse(raw) as { topicId?: unknown; savedAt?: unknown };
    if (typeof draft.topicId !== "string" || typeof draft.savedAt !== "number" || !Number.isFinite(draft.savedAt)) return null;
    return now >= draft.savedAt && now - draft.savedAt <= MAX_AGE ? draft.topicId : null;
  } catch {
    return null;
  }
}

export function reportNeedsReview(userId: string, topicId: string) {
  try {
    return window.sessionStorage.getItem(PENDING_PREFIX + userId + "." + topicId) === "1";
  } catch { return false; }
}

export function setReportNeedsReview(userId: string, topicId: string, pending: boolean) {
  try {
    const key = PENDING_PREFIX + userId + "." + topicId;
    if (pending) window.sessionStorage.setItem(key, "1");
    else window.sessionStorage.removeItem(key);
  } catch { /* Keep the current screen state when storage is blocked. */ }
}
