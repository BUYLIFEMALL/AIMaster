import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, PostStatus } from "@/types/database.types";
import { publishThreadsPost } from "@/lib/threads/client";

// v1.42 중복 게시 방지 규칙
// 1. 게시는 "선점"한 실행만 한다: 상태가 허용된 값일 때만 publishing으로 바꾸는 조건부 update를
//    먼저 통과한 요청 하나만 Threads에 올린다(같은 글을 두 탭·두 번 클릭으로 눌러도 1번만).
// 2. Threads에 올라갔는지 모르는 경우(게시 요청 뒤 네트워크 끊김·시간 초과·서버 오류)와
//    올라갔지만 기록 저장에 실패한 경우는 publishing으로 남긴다. 실패로 되돌리거나 자동 재시도하지 않는다.
// 3. publishing은 시간이 지나도 자동으로 failed(재게시 가능)로 바꾸지 않는다. 원격 게시가 성공했는데 응답만
//    잃은 경우 다시 열리기 때문이다. 회원이 Threads에서 직접 확인한 뒤 「올라가 있어요」(published) 또는
//    「안 올라갔어요」(failed)를 골라야만 상태가 바뀐다(confirmPublishingPost). 화면 렌더 중에는 DB를 쓰지 않는다.

/** 「지금 게시하기」가 선점할 수 있는 상태. 예약글(scheduled)은 예약 실행이 선점한다. */
export const PUBLISH_NOW_FROM_STATUSES: readonly PostStatus[] = ["draft", "failed"];

/** 「안 올라갔어요」는 마지막 게시 시도(상태 기록) 뒤 이 시간이 지나야 고를 수 있다 — 응답을 기다리는 중 오클릭 방지. */
export const CONFIRM_NOT_PUBLISHED_AFTER_MS = 2 * 60 * 1000;

export const OUTCOME_UNKNOWN_MESSAGE =
  "게시 결과를 확인하지 못했습니다. Threads에 이미 올라갔을 수 있으니 Threads에서 먼저 확인해 주세요. 두 번 올라가지 않도록 자동으로 다시 게시하지 않습니다.";

export const CONFIRMED_NOT_PUBLISHED_MESSAGE =
  "회원님이 Threads에서 확인해 올라가지 않았다고 표시했습니다. 다시 게시할 수 있습니다.";

interface PublishPostParams {
  supabase: SupabaseClient<Database>;
  postId: string;
  userId: string;
  content: string;
  imageUrl: string | null;
  threadsUserId: string;
  accessToken: string;
}

export type PublishResultKind = "published" | "failed" | "unknown";

interface PublishPostOutcome {
  success: boolean;
  /** published: 게시 완료 / failed: 확실히 안 올라감 / unknown: 올라갔을 수 있음(publishing 유지) */
  result: PublishResultKind;
  errorMessage?: string;
}

function isOutcomeUnknown(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && (error as { outcomeUnknown?: unknown }).outcomeUnknown === true);
}

/**
 * 조건부 선점: 이 회원의 글이 fromStatuses 중 하나일 때만 publishing으로 바꾼다.
 * 선점에 성공한 요청만 글 내용을 돌려받고, 나머지(이미 게시 중·게시 완료·다른 회원 글)는 null.
 */
export async function claimPostForPublish(
  supabase: SupabaseClient<Database>,
  params: { postId: string; userId: string; fromStatuses: readonly PostStatus[] },
): Promise<{ id: string; content: string; image_url: string | null } | null> {
  const { data, error } = await supabase
    .from("posts")
    .update({ status: "publishing", error_message: null })
    .eq("id", params.postId)
    .eq("user_id", params.userId)
    .in("status", [...params.fromStatuses])
    .select("id, content, image_url")
    .maybeSingle();
  if (error || !data) return null;
  return data as { id: string; content: string; image_url: string | null };
}

/**
 * 선점한 글을 실패로 되돌린다(Threads에 올라가지 않은 것이 확실한 경우만).
 * publishing일 때만 바꾸므로 다른 실행이 끝낸 결과(published 등)를 덮어쓰지 않는다.
 */
export async function releaseClaimAsFailed(
  supabase: SupabaseClient<Database>,
  params: { postId: string; userId: string; errorMessage: string },
): Promise<void> {
  await supabase
    .from("posts")
    .update({ status: "failed", error_message: params.errorMessage })
    .eq("id", params.postId)
    .eq("user_id", params.userId)
    .eq("status", "publishing");
}

/**
 * 이미 선점(publishing)한 글을 Threads에 올린다. 예약 실행(dispatch.ts)과 즉시 게시가 함께 쓴다.
 * v1.42부터 이 함수는 상태를 publishing으로 바꾸지 않는다 — 호출하는 쪽이 먼저 조건부 선점해야 한다.
 */
export async function publishPost(params: PublishPostParams): Promise<PublishPostOutcome> {
  const { supabase, postId, userId, content, imageUrl, threadsUserId, accessToken } = params;

  const imageUrls = imageUrl ? imageUrl.split(",").map((u) => u.trim()).filter(Boolean) : [];

  let published: { threadsPostId: string; permalink?: string };
  try {
    published = await publishThreadsPost({
      accessToken,
      threadsUserId,
      text: content,
      imageUrl: imageUrls.length === 1 ? imageUrls[0] : null,
      imageUrls: imageUrls.length > 1 ? imageUrls : undefined,
    });
  } catch (error) {
    if (isOutcomeUnknown(error)) {
      // 올라갔을 수 있다: publishing 유지, 안내만 남긴다(실패로 돌리면 다시 눌러 두 번 올라갈 수 있음).
      try {
        await supabase
          .from("posts")
          .update({ error_message: OUTCOME_UNKNOWN_MESSAGE })
          .eq("id", postId)
          .eq("user_id", userId)
          .eq("status", "publishing");
      } catch {
        // 안내 저장 실패여도 publishing은 그대로라 다시 게시되지 않는다.
      }
      return { success: false, result: "unknown", errorMessage: OUTCOME_UNKNOWN_MESSAGE };
    }

    const errorMessage = error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.";
    try {
      await releaseClaimAsFailed(supabase, { postId, userId, errorMessage });
    } catch {
      // 되돌리기 실패면 publishing으로 남는다. 시간이 지나도 자동으로 실패로 바꾸지 않으며, 회원이 상세 화면에서 직접 확인(「올라가 있어요」/「안 올라갔어요」)한다.
    }
    return { success: false, result: "failed", errorMessage };
  }

  // 여기부터는 Threads에 올라간 상태다. 기록 저장이 실패해도 실패로 돌리지 않는다(publishing 유지 → 다시 게시 불가).
  try {
    const { error } = await supabase
      .from("posts")
      .update({
        status: "published",
        threads_post_id: published.threadsPostId,
        threads_permalink: published.permalink ?? null,
        error_message: null,
      })
      .eq("id", postId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
  } catch {
    return {
      success: true,
      result: "published",
      errorMessage: "Threads에는 게시됐지만 결과 기록을 저장하지 못했습니다.",
    };
  }

  return { success: true, result: "published" };
}

/**
 * 「지금 게시하기」·새 글/수정 저장의 즉시 게시 공통 흐름.
 * 선점 → 계정 확인 → 게시. 선점하지 못하면 아무것도 올리지 않는다.
 */
export async function publishPostNow(params: {
  supabase: SupabaseClient<Database>;
  postId: string;
  userId: string;
  fromStatuses?: readonly PostStatus[];
  getAccount: () => Promise<{ threads_user_id: string; access_token: string }>;
}): Promise<PublishPostOutcome & { claimed: boolean }> {
  const { supabase, postId, userId } = params;
  const claimed = await claimPostForPublish(supabase, {
    postId,
    userId,
    fromStatuses: params.fromStatuses ?? PUBLISH_NOW_FROM_STATUSES,
  });
  if (!claimed) {
    return { claimed: false, success: false, result: "failed", errorMessage: "이미 게시 중이거나 게시할 수 없는 글입니다." };
  }

  let account: { threads_user_id: string; access_token: string };
  try {
    account = await params.getAccount();
  } catch (err) {
    // Threads에 요청하기 전이라 확실한 실패다.
    const errorMessage = err instanceof Error ? err.message : "게시에 실패했습니다.";
    try {
      await releaseClaimAsFailed(supabase, { postId, userId, errorMessage });
    } catch {
      // 되돌리기 실패면 publishing으로 남는다. 자동 실패 전환은 없고, 회원이 상세 화면에서 직접 확인한다.
    }
    return { claimed: true, success: false, result: "failed", errorMessage };
  }

  const outcome = await publishPost({
    supabase,
    postId,
    userId,
    content: claimed.content,
    imageUrl: claimed.image_url,
    threadsUserId: account.threads_user_id,
    accessToken: account.access_token,
  });
  return { claimed: true, ...outcome };
}

export type PublishConfirmChoice = "published" | "not_published";

/**
 * 「게시 확인 중」(publishing) 글을 회원이 Threads에서 직접 확인한 결과로 바꾼다(회원의 명시적 선택으로만 호출).
 * - 본인 글이고 지금 publishing일 때만 바꾸는 조건부 update(다른 회원 글·다른 상태는 그대로).
 * - "not_published"는 마지막 상태 기록(updated_at)에서 2분이 지나야 허용 — 게시 응답을 기다리는 중의 오클릭 방지.
 * 돌려주는 값: "ok" 바뀜 / "too_early" 아직 2분 전 / "not_found" 대상 아님
 */
export async function confirmPublishingPost(
  supabase: SupabaseClient<Database>,
  params: { postId: string; userId: string; choice: PublishConfirmChoice; now?: number },
): Promise<"ok" | "too_early" | "not_found"> {
  const now = params.now ?? Date.now();
  if (params.choice === "published") {
    const { data } = await supabase
      .from("posts")
      .update({ status: "published", error_message: null })
      .eq("id", params.postId)
      .eq("user_id", params.userId)
      .eq("status", "publishing")
      .select("id")
      .maybeSingle();
    return data ? "ok" : "not_found";
  }

  const cutoff = new Date(now - CONFIRM_NOT_PUBLISHED_AFTER_MS).toISOString();
  const { data } = await supabase
    .from("posts")
    .update({ status: "failed", error_message: CONFIRMED_NOT_PUBLISHED_MESSAGE })
    .eq("id", params.postId)
    .eq("user_id", params.userId)
    .eq("status", "publishing")
    .lt("updated_at", cutoff)
    .select("id")
    .maybeSingle();
  if (data) return "ok";
  // 2분이 안 됐는지, 대상이 아닌지 구분(읽기만)
  const { data: current } = await supabase
    .from("posts")
    .select("id, status")
    .eq("id", params.postId)
    .eq("user_id", params.userId)
    .maybeSingle();
  return current && (current as { status: string }).status === "publishing" ? "too_early" : "not_found";
}

/** 「안 올라갔어요」 버튼을 지금 보여 줄 수 있는가(렌더용 계산, DB 쓰기 없음). */
export function canConfirmNotPublished(updatedAt: string, now: number = Date.now()): boolean {
  return now - new Date(updatedAt).getTime() > CONFIRM_NOT_PUBLISHED_AFTER_MS;
}
