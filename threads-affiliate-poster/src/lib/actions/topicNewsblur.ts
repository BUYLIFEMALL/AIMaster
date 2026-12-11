"use server";
// 출처: Threads 포스팅(threads/src) 「게시글 주제 수집」 — 2026-12-06 쇼핑제휴 /trends로 이식(Claude-sns, 주인님 지시). 주제·분류 표는 쓰레드 포스팅과 함께 씀.

import { revalidatePath } from "next/cache";
import { requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { TopicUserError, newsblurLogin } from "@/lib/topics/collector";

export interface SaveNewsblurAccountState {
  error?: string;
  success?: boolean;
}

export async function saveNewsblurAccountAction(
  _prevState: SaveNewsblurAccountState,
  formData: FormData,
): Promise<SaveNewsblurAccountState> {
  const user = await requireProgramAccess();
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "").trim();

  if (!username || !password) {
    return { error: "아이디와 비밀번호를 모두 입력해주세요." };
  }

  try {
    // 저장하기 전에 실제로 로그인이 되는지 먼저 확인한다.
    await newsblurLogin(username, password);
  } catch (err) {
    return { error: err instanceof TopicUserError ? err.message : "NewsBlur 로그인 확인에 실패했습니다." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("newsblur_accounts")
    .upsert({ user_id: user.id, username, password }, { onConflict: "user_id" });

  if (error) {
    return { error: "NewsBlur 계정을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }

  revalidatePath("/trends");
  return { success: true };
}

export async function deleteNewsblurAccountAction() {
  const user = await requireProgramAccess();
  const supabase = await createClient();

  await supabase.from("newsblur_accounts").delete().eq("user_id", user.id);

  revalidatePath("/trends");
}
