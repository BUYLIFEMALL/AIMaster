import type { InstagramBusinessAccount } from "./client";

// OAuth 콜백과 페이지 선택 화면(accounts/select) 사이에서 access token을 잠깐
// 들고 있는 데 쓰는 httpOnly 쿠키. 사용자가 페이지를 확정 선택하기 전까지는
// insta_accounts 테이블에 아무것도 저장하지 않는다.
export const PENDING_INSTAGRAM_CONNECTION_COOKIE = "insta_pending_connection";

export interface PendingInstagramConnection {
  accessToken: string;
  expiresInSeconds: number;
  candidates: InstagramBusinessAccount[];
}
// 통합 로그인(2026-12-02)은 이 일반 JSON 쿠키를 쓰지 않는다 — 봉인 쿠키(unifiedSeal.ts PENDING_COOKIE)만 신뢰.
