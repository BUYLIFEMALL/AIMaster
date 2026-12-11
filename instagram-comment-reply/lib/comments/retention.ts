// 댓글 30일 보관 기준 판정(순수 함수). 플랜: docs/PLAN_20261211_RETENTION_30D.md
// 정리(삭제)와 수집 바닥선이 같은 기준을 쓰도록 한 곳에 둔다 — 기준이 어긋나면 지운 댓글이
// 다음 수집에서 「새 댓글」로 다시 잡혀 AI 초안 재생성·답글 중복 게시가 생긴다(플랜 §3).
// 2026-12-11 준비분: 아직 수집·정리 코드에 연결하지 않았다(동작 변화 없음, 주인님 결정 뒤 연결).

export const COMMENT_RETENTION_DAYS = 30;

/** 보관 기준 시각: 이 시각보다 이전에 작성·수집된 것은 보관 기간이 지난 것. */
export function commentRetentionCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - COMMENT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export type RetentionAge = "within" | "expired" | "unknown";

/**
 * 작성(또는 수집) 시각이 보관 기간 안인지 판정한다.
 * 시각이 없거나 읽을 수 없으면 "unknown" — 만료로 단정하지 않는다(처리 방법은 플랜 §7 결정 2).
 */
export function retentionAgeOf(isoTime: string | null | undefined, now: Date = new Date()): RetentionAge {
  if (!isoTime) return "unknown";
  const ms = new Date(isoTime).getTime();
  if (Number.isNaN(ms)) return "unknown";
  return ms < commentRetentionCutoff(now).getTime() ? "expired" : "within";
}
