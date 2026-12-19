import { authDeniedResponse } from "@/lib/auth/api";
import { rejectCrossSite } from "@/lib/auth/config";
import { resolveServerAuth } from "@/lib/auth/resolve";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 화면이 보여 주는 계정이 지금 이 브라우저 로그인과 같은지만 답한다. 이메일·회원 번호·토큰은 돌려주지 않는다.
export async function POST(request: Request) {
  const result = await resolveServerAuth();
  if (result.kind === "denied") return authDeniedResponse(result);
  const headers = { "cache-control": "no-store" };
  if (result.kind !== "verified") return Response.json({ code: "AUTH_REQUIRED" }, { status: 401, headers });
  const blocked = rejectCrossSite(request, { json: true });
  if (blocked) return blocked;
  const body = await request.json().catch(() => null) as { account?: unknown } | null;
  const account = typeof body?.account === "string" ? body.account.trim().toLowerCase() : "";
  if (!account || account.length > 320) return Response.json({ error: "요청 형식이 올바르지 않아요.", code: "INVALID_INPUT" }, { status: 400, headers });
  return Response.json({ state: account === result.email.trim().toLowerCase() ? "same" : "changed" }, { headers });
}
