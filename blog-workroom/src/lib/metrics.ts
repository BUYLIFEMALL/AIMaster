import "server-only";
import { adsKeywords, naverSearch, NaverError, type AdsAuth, type AdsKeyword, type NaverAuth } from "@/lib/naver";
import { keywordGrade, GRADE_ORDER } from "@/lib/logic";
import { inBatches } from "@/lib/blog";
import { metricsCache } from "@/lib/metricsCache";
import type { KeywordMetric } from "@/lib/types";

const key = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/** 검색어 여러 개의 공식 수치: 검색광고 월간 검색량(5개씩 묶어 조회) + 블로그 문서수 → 등급 */
// userId를 주면 같은 회원의 10분 안 같은 검색어는 metricsCache에서 꺼내 네이버 API를 다시 부르지 않는다(2026-11-24 IMP-06).
// 연관어가 필요한 조회(withRelated)는 연관어를 받으려고 검색광고는 그대로 부르고, 문서수만 재사용한다.
export async function keywordMetrics(ads: AdsAuth, naver: NaverAuth, keywords: string[], opts: { withRelated?: boolean; userId?: string } = {}): Promise<{ metrics: KeywordMetric[]; related: AdsKeyword[] }> {
  const uid = opts.userId ?? "";
  const uniq = [...new Map(keywords.map((k) => [key(k), k.trim()])).values()].filter(Boolean).slice(0, 40);
  const volume = new Map<string, AdsKeyword>();
  const related: AdsKeyword[] = [];
  const need = opts.withRelated ? uniq : uniq.filter((k) => {
    const hit = metricsCache.getVolume(uid, k);
    if (hit) volume.set(key(k), hit);
    return !hit;
  });
  for (let i = 0; i < need.length; i += 5) {
    const group = need.slice(i, i + 5);
    let list: AdsKeyword[] = [];
    try { list = await adsKeywords(ads, group.map((g) => g.replace(/\s+/g, "")).join(",")); }
    catch (e) { if (e instanceof NaverError && e.code === "auth") throw e; continue; }
    for (const k of list) {
      const kk = key(k.keyword);
      if (group.some((g) => key(g) === kk)) volume.set(kk, k);
      else if (opts.withRelated) related.push(k);
    }
    // 호출이 성공한 묶음만 기억한다(결과에 없던 검색어는 검색량 0으로 — 실패한 묶음은 기억하지 않음)
    for (const g of group) metricsCache.setVolume(uid, g, volume.get(key(g)) ?? { keyword: g, pc: 0, mobile: 0, total: 0, compIdx: null });
  }
  const docs = await inBatches(uniq, 5, async (k) => {
    const hit = metricsCache.getDocs(uid, k);
    if (hit !== undefined) return hit;
    try {
      const total = (await naverSearch(naver, "blog", k, { display: 1 })).total;
      metricsCache.setDocs(uid, k, total);
      return total;
    }
    catch (e) { if (e instanceof NaverError && e.code === "auth") throw e; return null; }
  });
  const metrics = uniq.map((k, i) => {
    const v = volume.get(key(k));
    const total = v?.total ?? 0;
    const g = keywordGrade(total, docs[i]);
    return { keyword: k, pc: v?.pc ?? 0, mobile: v?.mobile ?? 0, total, docs: docs[i], ratio: g.ratio, grade: g.grade, compIdx: v?.compIdx ?? null };
  });
  return { metrics: sortMetrics(metrics), related };
}

export function sortMetrics(m: KeywordMetric[]): KeywordMetric[] {
  return [...m].sort((a, b) => GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade] || b.total - a.total);
}

/** 검색광고 연관어는 긴 검색어로 물으면 자기 자신만 돌려준다 — 짧은 단어(최대 5개)로 다시 물어 연관어를 받는다 */
export async function shortRelated(ads: AdsAuth, phrases: string[]): Promise<AdsKeyword[]> {
  const words = [...new Set(phrases.flatMap((p) => [p.replace(/\s+/g, ""), ...p.split(/\s+/)]).filter((w) => w.length >= 2 && w.length <= 15))].slice(0, 5);
  if (!words.length) return [];
  try { return await adsKeywords(ads, words.join(",")); }
  catch (e) { if (e instanceof NaverError && e.code === "auth") throw e; return []; }
}
