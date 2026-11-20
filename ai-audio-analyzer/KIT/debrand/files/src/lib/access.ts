import { getCurrentUser } from "@/lib/auth";

// 이용 권한: 로그인한 본인이면 사용할 수 있다.
type User = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** 페이지용: 이용 권한 판정 결과(로그인한 본인은 항상 사용 가능). */
export async function getProgramAccess(user: User): Promise<{ allowed: boolean; reason: string }> {
  void user;
  return { allowed: true, reason: "no_restriction" };
}

/** API route용: redirect() 대신 결과 객체를 돌려준다(fetch 호출자가 JSON을 받도록). */
export async function checkProgramAccessApi(): Promise<
  { allowed: true; user: User } | { allowed: false; error: string; status: number }
> {
  const user = await getCurrentUser();
  if (!user) return { allowed: false, error: "로그인이 필요합니다.", status: 401 };
  return { allowed: true, user };
}
