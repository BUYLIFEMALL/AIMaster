// 글 수집 AI 정리 오류 — 기준: wp-blogger-auto/src/lib/draft/generate.ts의 DraftError 그대로(2026-11-28 옮김).
// SEO 스튜디오에는 원고 생성기가 따로 있어(lib/ai/generator.ts) 글 수집에 필요한 오류 종류만 이 파일에 둔다.
export class DraftError extends Error {
  constructor(readonly code: "auth" | "billing" | "rate_limited" | "refused" | "too_long" | "bad_output" | "unavailable" | "timeout", message: string) {
    super(message);
  }
}
