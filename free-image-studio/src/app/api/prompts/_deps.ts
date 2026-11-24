import "server-only";
import { checkProgramAccessApi } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import type { PromptDeps } from "@/lib/prompts/handlers";

// 화풍 프롬프트 게시판 서버 경로가 함께 쓰는 의존성 — 로그인+이용 권한, 로그인 세션 DB(RLS 적용).
export const promptDeps: PromptDeps = {
  authorize: async () => {
    const a = await checkProgramAccessApi();
    return a.allowed ? { allowed: true, userId: a.user.id } : a;
  },
  client: async () => (await createClient()) as unknown as Awaited<ReturnType<PromptDeps["client"]>>,
};

export const NO_STORE = { "Cache-Control": "private, no-store" };
