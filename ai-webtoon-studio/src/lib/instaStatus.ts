// 인스타그램 연결 상태 한 줄 문구(순수) — 2026-11-24, CC-SNS-01. 화면: src/components/InstagramStatusLine.tsx
export const INSTA_CONNECT_FALLBACK = "https://auto-instagram-posting.buylife.xyz/settings";
export type InstaStatus = { connected: boolean; username: string; expired: boolean; connectUrl: string };

/** 연결 상태를 한 줄 문구로(순수 — 시험 대상) */
export function instaStatusText(s: InstaStatus | null): { tone: "wait" | "ok" | "warn"; text: string } {
  if (!s) return { tone: "wait", text: "연결 상태를 확인하고 있어요..." };
  if (s.connected && !s.expired) return { tone: "ok", text: `연결됨 · @${s.username}` };
  if (s.expired) return { tone: "warn", text: "연결이 만료되었어요. INSTA 포스팅 자동화에서 다시 연결해 주세요." };
  return { tone: "warn", text: "아직 연결된 계정이 없어요. INSTA 포스팅 자동화에서 한 번 연결하면 여기서도 게시할 수 있어요." };
}

