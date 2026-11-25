const DRAFT_PREFIX = "shots.perplexityDraft.";
const DRAFT_TTL_MS = 30 * 60 * 1000;

function tabStorage(): Storage | null {
  try { return window.sessionStorage; } catch { return null; }
}

// 초안은 설정을 여는 탭에만 저장하고, 같은 회원이 돌아왔을 때 한 번 읽는다.
export function savePerplexityDraft(userId: string, topic: string) {
  try {
    tabStorage()?.setItem(DRAFT_PREFIX + userId, JSON.stringify({ topic, savedAt: Date.now() }));
  } catch { /* 저장소가 차단되면 입력만 현재 화면에 둔다. */ }
}

export function clearPerplexityDrafts() {
  const storage = tabStorage();
  if (!storage) return;
  try {
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key?.startsWith(DRAFT_PREFIX)) storage.removeItem(key);
    }
  } catch { /* 저장소가 차단되면 읽을 수 있는 초안도 없다. */ }
}

export function takePerplexityDraft(userId: string): string | null {
  const storage = tabStorage();
  if (!storage) return null;
  try {
    const key = DRAFT_PREFIX + userId;
    const raw = storage.getItem(key);
    storage.removeItem(key);
    clearPerplexityDrafts();
    if (!raw) return null;
    const { topic, savedAt } = JSON.parse(raw) as { topic?: unknown; savedAt?: unknown };
    if (typeof savedAt !== "number" || !Number.isFinite(savedAt)) return null;
    const age = Date.now() - savedAt;
    return age >= 0 && age <= DRAFT_TTL_MS && typeof topic === "string" ? topic : null;
  } catch {
    return null;
  }
}
