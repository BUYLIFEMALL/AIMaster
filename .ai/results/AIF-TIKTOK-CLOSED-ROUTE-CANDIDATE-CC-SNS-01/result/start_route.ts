import { TIKTOK_SANDBOX_ORIGIN } from "@/lib/tiktok/config";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// TikTok 연결 시작 — 2026-11-27 닫힌 경로(Master msg_f2d2c54a0e1d). 세션·이용권·DB·키·환경 값·틱톡 호출을 하지 않고
// 언제나 거절한다. 실제 연결은 직접 SQL 전송·키·승인 묶음이 따로 승인된 뒤 이 파일에서 어댑터를 붙인다.
const START_URI = `${TIKTOK_SANDBOX_ORIGIN}/api/tiktok/start`;
const SAFE_HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } as const;

export async function POST(request: Request): Promise<Response> {
  if (request.url !== START_URI) return new Response(null, { status: 404, headers: SAFE_HEADERS });
  // The exact Origin is still checked so the closed contract matches the later open one; it never opens here.
  if (request.headers.get("Origin") !== TIKTOK_SANDBOX_ORIGIN) return new Response(null, { status: 403, headers: SAFE_HEADERS });
  return new Response(null, { status: 403, headers: SAFE_HEADERS });
}
