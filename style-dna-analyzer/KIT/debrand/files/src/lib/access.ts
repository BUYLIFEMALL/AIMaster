import "server-only";
import { requireUser, getUser } from "@/lib/auth";

// 이용 권한: 로그인한 본인이면 사용할 수 있다.

/** 페이지/레이아웃용: 로그인을 확인하고, 안 했으면 로그인 화면으로 보낸다. */
export async function requireProgramAccess() {
  return requireUser();
}

/** API route용: redirect() 대신 결과 객체를 돌려준다(fetch 호출자가 JSON을 받도록). */
export async function checkProgramAccessApi(): Promise<
  | { allowed: true; user: NonNullable<Awaited<ReturnType<typeof getUser>>> }
  | { allowed: false; error: string; status: number }
> {
  const user = await getUser();
  if (!user) return { allowed: false, error: "로그인이 필요합니다.", status: 401 };
  return { allowed: true, user };
}
