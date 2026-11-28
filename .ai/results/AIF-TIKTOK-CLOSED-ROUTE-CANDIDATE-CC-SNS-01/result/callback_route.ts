import { TIKTOK_SANDBOX_ORIGIN } from "@/lib/tiktok/config";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// TikTok 연결 콜백 — 2026-11-27 닫힌 경로(Master msg_f2d2c54a0e1d). 요청의 쿼리·쿠키를 읽지 않고, 세션·DB·키·환경 값·
// 틱톡 호출 없이 언제나 같은 출처의 고정 안내 주소로 돌려보낸다(안내용 값, 연결 여부는 서버 상태로만 판단).
const INVALID_LOCATION = `${TIKTOK_SANDBOX_ORIGIN}/?tiktok=invalid`;

export async function GET(): Promise<Response> {
  return new Response(null, {
    status: 303,
    headers: { Location: INVALID_LOCATION, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
