// 2026-11-24 (CC-BLOG-01, IMP-06): 키워드 공식 수치(검색광고 검색량·블로그 문서수)를 회원별로 10분 동안 서버 메모리에 기억한다.
// 같은 회원이 같은 검색어를 짧은 시간에 다시 물을 때 회원 본인 네이버 API 한도를 아끼기 위한 것이다.
// - 회원끼리 절대 나누지 않는다(열쇠에 회원 ID가 들어가고, 회원 ID가 없으면 아무것도 기억하지 않음).
// - DB·파일에 저장하지 않는다(서버 인스턴스가 바뀌면 사라짐 — 그래도 결과는 같고 API만 다시 부름).
// - 실패한 값(문서수 null)은 기억하지 않는다.
import type { AdsKeyword } from "@/lib/naver";

type Entry<T> = { value: T; at: number };

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

export function createMetricsCache(opts: { ttlMs?: number; maxEntries?: number; now?: () => number } = {}) {
  const ttl = opts.ttlMs ?? 10 * 60_000;
  const max = opts.maxEntries ?? 2000;
  const now = opts.now ?? Date.now;
  const store = new Map<string, Entry<unknown>>();

  const k = (kind: string, userId: string, keyword: string) => `${kind}\u0000${userId}\u0000${norm(keyword)}`;
  function get<T>(kind: string, userId: string, keyword: string): T | undefined {
    if (!userId) return undefined;
    const key = k(kind, userId, keyword);
    const e = store.get(key);
    if (!e) return undefined;
    if (now() - e.at > ttl) { store.delete(key); return undefined; }
    return e.value as T;
  }
  function set(kind: string, userId: string, keyword: string, value: unknown) {
    if (!userId) return;
    const key = k(kind, userId, keyword);
    store.delete(key); // 다시 넣으면 가장 새것으로
    store.set(key, { value, at: now() });
    while (store.size > max) store.delete(store.keys().next().value as string); // 가장 오래된 것부터
  }

  return {
    getVolume: (userId: string, keyword: string) => get<AdsKeyword>("v", userId, keyword),
    setVolume: (userId: string, keyword: string, v: AdsKeyword) => set("v", userId, keyword, v),
    getDocs: (userId: string, keyword: string) => get<number>("d", userId, keyword),
    setDocs: (userId: string, keyword: string, docs: number | null) => { if (docs != null) set("d", userId, keyword, docs); },
    clear: () => store.clear(),
  };
}

/** 서버 전체에서 하나만 쓰는 캐시(열쇠에 회원 ID가 들어가 회원끼리 섞이지 않음) */
export const metricsCache = createMetricsCache();
