import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { PROGRAM_INFO_URL } from "@/lib/app-paths";
import { aimasterLoginUrl } from "./login-url";
import { resolveServerAuth } from "./resolve";

// 화면 그리기 한 번 안에서만 결과를 나눠 쓴다(React cache). 라우트 핸들러는 resolveServerAuth를 직접 쓴다.
export const getRenderAuth = cache(resolveServerAuth);

/** 화면용 회원 확인. proxy가 먼저 막고, 그리기 전에 서버에서 다시 판정한다. 확인되지 않으면 아무것도 그리지 않는다. */
export async function requireMember(path: string) {
  const auth = await getRenderAuth();
  if (auth.kind === "verified") return auth.email;
  redirect(auth.kind === "denied" && auth.status === 401 ? aimasterLoginUrl(path) : PROGRAM_INFO_URL);
}
