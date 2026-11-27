// 2026-11-28 글 수집 → 새 글 연결: 주소 해시 #new-draft&material=<번호>에서 글감 번호만 꺼낸다(내용은 서버가 본인·만료 전인지 확인한 뒤 돌려줌).
// 기존 키워드 도구 연결(#title&keyword-report=, lib/keywordEvidence.ts handoffIdFromHash)과 같은 방식. 실행 시점 import 없음(화면·시험 공용).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function materialIdFromHash(hash: string): string | null {
  const match = /(?:^|[#&])material=([^&#]+)/.exec(String(hash ?? ""));
  if (!match) return null;
  let value = "";
  try { value = decodeURIComponent(match[1]).trim(); } catch { return null; }
  return UUID.test(value) ? value.toLowerCase() : null;
}

/** 넘어온 글감으로 새 글 입력칸 값 만들기 — 주제는 글감 제목, 키워드는 글감 키워드(최대 10개) */
export function materialSeed(candidate: { title?: unknown; keywords?: unknown }): { topic: string; keywords: string } {
  const topic = typeof candidate.title === "string" ? candidate.title.trim().slice(0, 300) : "";
  const list = Array.isArray(candidate.keywords) ? candidate.keywords.filter((k): k is string => typeof k === "string" && Boolean(k.trim())).map((k) => k.trim()) : [];
  return { topic, keywords: [...new Set(list)].slice(0, 10).join(", ") };
}
