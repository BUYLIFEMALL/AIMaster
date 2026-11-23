import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { translateSunoErrorMessage } from "@/lib/ai/suno";

// createAdminClient()(웹훅, 세션 없음)와 createClient()(로그인 사용자) 둘 다 이 타입을 만족한다.
type SupabaseLike = SupabaseClient<Database>;

// 2026-11-23 정리: 옛 리믹스 저장(saveSunoRemixResult)·자동 연장(끝 3초 전·영어 지시문)은 v1.61부터
// 새 흐름(lib/remixCallbackWiring.ts)이 대신해 지웠다. 다시 만들지 말 것 — docs/PLAN_20261123_REMIXSYNC_DEAD_CODE.md.

/** 리믹스를 실패로 표시한다(요청 단계 실패, lib/actions/remix.ts). */
export async function markRemixFailed(supabase: SupabaseLike, remix: { id: string }, errorMessage: string) {
  await supabase
    .from("music_track_remixes")
    .update({ status: "failed", error_message: translateSunoErrorMessage(errorMessage) })
    .eq("id", remix.id);
}
