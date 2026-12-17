"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sanitizeRedirect } from "@/lib/safeRedirect";

export interface AuthActionState {
  error?: string;
  /** 로그인 성공 시 화면이 직접 옮겨 갈 같은 출처 내부 경로(UI사전 R7 방식). */
  redirectTo?: string;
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

  // 서버 함수에서 redirect()를 쓰면 Next가 이동할 곳을 내부 POST로 다시 불러오는데, 이 프로그램의 / 는 HTML을 직접 주는
  // route(GET 전용)라 그 단계가 실패해 로그인 창에 멈춘다(UI사전 R7에서 확인). 그래서 경로만 돌려주고 화면이 직접 이동한다.
  return { redirectTo: sanitizeRedirect(String(formData.get("redirect") ?? "")) };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
