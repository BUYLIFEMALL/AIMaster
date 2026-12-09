"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProgramAccess } from "@/lib/access";
import { postFormSchema } from "@/lib/validation";
import { confirmPublishingPost, publishPostNow } from "@/lib/posts/publish-core";
import { dispatchScheduledPostsForUser } from "@/lib/posts/dispatch";
import { createAdminClient } from "@/lib/supabase/admin";
import { getThreadsAccountForUser } from "@/lib/threads/memberAccount";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureMemberSchedulerRunning, memberCronjobKey, memberSchedulerMode, platformSchedulerEnabled } from "@/lib/posts/memberScheduler";

export interface PostActionState {
  error?: string;
}

// v1.21: 공용 연결 계정(다른 Threads 프로그램에서 연결한 것 포함) → 없으면 이 프로그램 표
async function getThreadsAccountOrError(
  _supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const data = await getThreadsAccountForUser(userId);
  if (!data) {
    throw new Error("먼저 Threads 계정을 연결해주세요.");
  }
  return data;
}

/**
 * 즉시 게시(v1.42): 조건부 선점 → 게시. 결과는 글 상태로 남으므로(실패·게시 확인 중·게시 완료) 여기서는 상태를 다시 쓰지 않는다.
 * 예전처럼 오류마다 failed로 덮어쓰면 다른 요청이 게시 중이거나 이미 게시된 글을 실패로 바꿔 다시 게시할 수 있었다.
 */
async function publishNowSafely(
  supabase: Awaited<ReturnType<typeof createClient>>,
  postId: string,
  userId: string,
): Promise<void> {
  try {
    await publishPostNow({
      supabase,
      postId,
      userId,
      getAccount: () => getThreadsAccountOrError(supabase, userId),
    });
  } catch (err) {
    console.error("[threads] 즉시 게시 처리 중 예외", err instanceof Error ? err.message : err);
  }
}

function parsePostForm(formData: FormData) {
  return postFormSchema.safeParse({
    content: formData.get("content"),
    imageUrl: formData.get("imageUrl") ?? "",
    videoFileName: formData.get("videoFileName") ?? "",
    publishMode: formData.get("publishMode"),
    scheduledAt: formData.get("scheduledAt") ?? "",
  });
}

/**
 * 예약 전 확인(v1.19): 회원이 고른 실행 방식이 준비됐는가. 「내 cron-job.org」면 본인 키를 돌려준다(예약 뒤 작업을 켜는 데 씀).
 * 지침: 루트 docs/SCHEDULER_POLICY.md
 */
async function checkScheduleReady(userId: string): Promise<{ error?: string; cronjobKey: string | null }> {
  const service = createAdminClient() as unknown as SupabaseClient;
  const mode = await memberSchedulerMode(service, userId);
  if (mode === "cronjob") {
    const key = await memberCronjobKey(service, userId);
    if (!key) return { cronjobKey: null, error: "「내 cron-job.org」 방식은 API 키가 필요합니다. 설정 → ⏰ 예약 발행에서 키를 등록하거나 「AIMaster 기본(Vercel)」을 선택해 주세요." };
    return { cronjobKey: key };
  }
  if (!platformSchedulerEnabled()) return { cronjobKey: null, error: "지금은 사이트 예약 호출이 꺼져 있습니다. 설정 → ⏰ 예약 발행에서 「내 cron-job.org」를 선택하고 키를 등록해 주세요." };
  return { cronjobKey: null };
}

/** 예약 뒤(v1.19): 「내 cron-job.org」 회원이면 작업을 켠다. 실패하면 예약을 초안으로 되돌리고 안내를 돌려준다. */
async function startMemberScheduler(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, postId: string, cronjobKey: string | null): Promise<string | null> {
  if (!cronjobKey) return null;
  try {
    await ensureMemberSchedulerRunning(createAdminClient() as unknown as SupabaseClient, userId, cronjobKey);
    return null;
  } catch (err) {
    await supabase.from("posts").update({ status: "draft", scheduled_at: null }).eq("id", postId).eq("user_id", userId).eq("status", "scheduled");
    return `예약 실행 작업을 켜지 못해 예약을 취소하고 초안으로 저장했습니다. ${err instanceof Error ? err.message : ""}`.trim();
  }
}

export async function createPostAction(
  _prevState: PostActionState,
  formData: FormData,
): Promise<PostActionState> {
  const parsed = parsePostForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "입력값을 확인해주세요." };
  }

  const user = await requireProgramAccess();
  const supabase = await createClient();
  const { content, imageUrl, videoFileName, publishMode, scheduledAt } = parsed.data;

  const status = publishMode === "now" ? "draft" : publishMode === "schedule" ? "scheduled" : "draft";
  const schedule = publishMode === "schedule" ? await checkScheduleReady(user.id) : null;
  if (schedule?.error) return { error: schedule.error };

  const { data: inserted, error } = await supabase
    .from("posts")
    .insert({
      user_id: user.id,
      content,
      image_url: imageUrl || null,
      video_filename: videoFileName || null,
      status,
      scheduled_at: publishMode === "schedule" ? scheduledAt : null,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { error: error?.message ?? "게시글 저장에 실패했습니다." };
  }

  if (schedule) {
    const scheduleError = await startMemberScheduler(supabase, user.id, inserted.id, schedule.cronjobKey);
    if (scheduleError) return { error: scheduleError };
  }

  if (publishMode === "now") {
    await publishNowSafely(supabase, inserted.id, user.id);
  }

  revalidatePath("/posts");
  redirect(`/posts/${inserted.id}`);
}

export async function updatePostAction(
  postId: string,
  _prevState: PostActionState,
  formData: FormData,
): Promise<PostActionState> {
  const parsed = parsePostForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "입력값을 확인해주세요." };
  }

  const user = await requireProgramAccess();
  const supabase = await createClient();
  const { content, imageUrl, videoFileName, publishMode, scheduledAt } = parsed.data;

  const { data: existing } = await supabase
    .from("posts")
    .select("status")
    .eq("id", postId)
    .eq("user_id", user.id)
    .single();

  if (!existing || existing.status === "published" || existing.status === "publishing") {
    return { error: "게시 완료되었거나 게시 중인 글은 수정할 수 없습니다." };
  }

  const status = publishMode === "schedule" ? "scheduled" : "draft";
  const schedule = publishMode === "schedule" ? await checkScheduleReady(user.id) : null;
  if (schedule?.error) return { error: schedule.error };

  // v1.42: 읽은 뒤 그사이 게시가 시작됐으면 덮어쓰지 않도록, 게시 전 상태일 때만 고친다.
  const { data: updated, error } = await supabase
    .from("posts")
    .update({
      content,
      image_url: imageUrl || null,
      video_filename: videoFileName || null,
      status,
      scheduled_at: publishMode === "schedule" ? scheduledAt : null,
    })
    .eq("id", postId)
    .eq("user_id", user.id)
    .in("status", ["draft", "failed", "scheduled"])
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: error.message };
  }
  if (!updated) {
    return { error: "게시 완료되었거나 게시 중인 글은 수정할 수 없습니다." };
  }

  if (schedule) {
    const scheduleError = await startMemberScheduler(supabase, user.id, postId, schedule.cronjobKey);
    if (scheduleError) return { error: scheduleError };
  }

  if (publishMode === "now") {
    await publishNowSafely(supabase, postId, user.id);
  }

  revalidatePath("/posts");
  revalidatePath(`/posts/${postId}`);
  redirect(`/posts/${postId}`);
}

export async function deletePostAction(formData: FormData) {
  const postId = String(formData.get("postId"));
  const user = await requireProgramAccess();
  const supabase = await createClient();

  await supabase.from("posts").delete().eq("id", postId).eq("user_id", user.id);

  revalidatePath("/posts");
  redirect("/posts");
}

export async function publishNowAction(formData: FormData) {
  const postId = String(formData.get("postId"));
  const user = await requireProgramAccess();
  const supabase = await createClient();

  const { data: post } = await supabase
    .from("posts")
    .select("id")
    .eq("id", postId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!post) {
    redirect("/posts");
  }

  // v1.42: draft·failed일 때 먼저 선점한 요청만 게시한다(두 번 눌러도 Threads에는 1번만).
  await publishNowSafely(supabase, postId, user.id);

  revalidatePath("/posts");
  revalidatePath(`/posts/${postId}`);
  redirect(`/posts/${postId}`);
}

/**
 * 「게시 확인 중」 글에 회원이 Threads에서 직접 확인한 결과를 남긴다(v1.42).
 * choice=published → 게시됨으로 표시, choice=not_published → 실패로 표시(다시 게시 가능, 마지막 시도 2분 뒤부터).
 * 본인 글·status=publishing일 때만 바뀐다. 자동으로는 절대 호출하지 않는다.
 */
export async function confirmPublishingAction(formData: FormData) {
  const postId = String(formData.get("postId"));
  const choice = formData.get("choice") === "published" ? "published" : "not_published";
  const user = await requireProgramAccess();
  const supabase = await createClient();

  await confirmPublishingPost(supabase, { postId, userId: user.id, choice });

  revalidatePath("/posts");
  revalidatePath(`/posts/${postId}`);
  redirect(`/posts/${postId}`);
}

export async function dispatchScheduledPostsAction() {
  const user = await requireProgramAccess();
  const supabase = await createClient();
  await dispatchScheduledPostsForUser(supabase, user.id);

  revalidatePath("/posts");
  revalidatePath("/dashboard");
  redirect("/posts");
}
