import { AUTH_MESSAGES, rejectCrossSite } from "@/lib/auth/config";
import { createSupabaseServer } from "@/lib/auth/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const reply = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

// 이 브라우저의 AIMaster 로그인만 끝낸다(scope local: 다른 기기는 그대로). 실패하면 성공으로 숨기지 않는다.
export async function POST(request: Request) {
  const blocked = rejectCrossSite(request, { json: false });
  if (blocked) return blocked;
  const supabase = await createSupabaseServer();
  if (!supabase) return reply({ error: AUTH_MESSAGES.unavailable, code: "AUTH_UNAVAILABLE" }, 503);
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (!error) return reply({ ok: true });
    // auth-js는 서버 폐기에 실패해도 이 브라우저 세션은 지운다.
    return reply({ error: "이 브라우저의 로그인은 지웠지만 서버 확인은 끝나지 않았어요.", code: "LOGOUT_PARTIAL", localCleared: true }, 502);
  } catch {
    return reply({ error: "로그아웃하지 못했어요. 잠시 뒤에 다시 시도해 주세요.", code: "LOGOUT_FAILED", localCleared: false }, 502);
  }
}
