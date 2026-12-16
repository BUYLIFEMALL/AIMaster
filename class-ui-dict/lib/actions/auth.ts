"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface AuthActionState {
  error?: string;
  /** 로그인 성공 시 화면이 직접 옮겨 갈 내부 경로(R7). */
  redirectTo?: string;
}

/** "/"로 시작하는 내부 경로만 허용해서, 조작된 redirect 값으로 외부 사이트로 보내지는 것을 막는다. */
function sanitizeRedirect(path: string | null): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return "/";
  return path;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "이메일과 비밀번호를 입력해주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "이메일 또는 비밀번호가 올바르지 않습니다." };
  }

  // 서버 함수에서 redirect()를 쓰면 Next가 이동할 곳을 내부 POST로 다시 불러오는데, 이 프로그램의 / · /u/* 는 HTML을 직접 주는
  // route(GET 전용)라 그 단계가 실패해 로그인 창에 멈췄다(2026-12-16). 그래서 경로만 돌려주고 화면이 직접 이동한다.
  return { redirectTo: sanitizeRedirect(String(formData.get("redirect") ?? "")) };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
