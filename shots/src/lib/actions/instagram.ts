"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { logProgramUsage, requireProgramAccess } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { deleteSharedInstagramAccount, getShotsInstagramAccount } from "@/lib/instagram/memberAccount";
import { resolveApiKey } from "@/lib/apiKeys";
import { resolveFacebookLoginApp } from "@/lib/apiKeys";
import { buildOAuthState } from "@/lib/oauthState";
import { generateInstagramCaption } from "@/lib/ai/posting";
import { getInstagramAuthorizeUrl, publishInstagramReel } from "@/lib/instagram/client";
import { CONFIG_ID_MALFORMED_MESSAGE, classifyConfigId } from "@/lib/instagram/connectError";
import { findReelCoverUrl } from "@/lib/actions/reelCover";
import { STALE_MS, claimDecision, isUncertainFailure } from "@/lib/uploadGuard";

export interface ConnectInstagramState {
  error?: string;
}

/**
 * 인스타그램도 유튜브와 마찬가지로 회원별 BYOK 방식이다 — Meta 앱이 Development 모드라
 * 그 앱의 Tester로 등록된 계정(운영자 본인)만 OAuth를 완료할 수 있어서, buylife 공용
 * Meta 앱으로는 다른 회원이 연결할 수 없었다. 2026-09-16 threads/threads-affiliate-poster와
 * 동일하게, 회원마다 본인 Meta 앱의 App ID를 설정 페이지에서 등록(user_api_keys의
 * meta_app_id/meta_app_secret)하고 resolveApiKey()로 조회해서 쓰도록 전환했다.
 */
export async function connectInstagramAction(
  _prevState: ConnectInstagramState,
  formData: FormData,
): Promise<ConnectInstagramState> {
  const user = await requireProgramAccess();
  const supabase = await createClient();
  // v1.23: Facebook 앱 칸 먼저, 없으면 예전 Meta 칸(INSTA 포스팅과 같은 순서)
  const { appId, configId } = await resolveFacebookLoginApp(supabase, user.id);
  if (!appId) {
    return { error: "설정 페이지에서 본인의 Facebook 앱 ID(또는 Meta App ID)를 먼저 등록해주세요." };
  }
  // CSRF 방지 및 콜백에서 사용자를 식별하기 위한 state 값. 인증 후 원래 있던 페이지로
  // 돌아갈 수 있도록 returnTo 경로도 함께 실어 보낸다.
  // A2: 저장된 구성 ID 형식이 틀리면 예전 scope 방식으로 조용히 넘어가지 않고 알린다(비어 있으면 예전 방식 그대로)
  if (classifyConfigId(configId).kind === "malformed") {
    return { error: CONFIG_ID_MALFORMED_MESSAGE };
  }
  const returnTo = String(formData.get("returnTo") ?? "");
  redirect(getInstagramAuthorizeUrl(buildOAuthState(user.id, returnTo), appId, configId));
}

export async function disconnectInstagramAction() {
  const user = await requireProgramAccess();
  const supabase = await createClient();
  await supabase.from("instagram_accounts").delete().eq("user_id", user.id);
  // v1.21: 공용 연결 계정도 함께 해제(남겨 두면 해제해도 계속 연결된 상태로 보임)
  await deleteSharedInstagramAccount(user.id);
  revalidatePath("/scripts");
}

export interface GenerateCaptionState {
  error?: string;
  caption?: string;
}

/** 제목/스크립트로 인스타그램 캡션을 생성해 저장한다. 게시 전 화면에서 수정할 수 있다. */
export async function generateInstagramCaptionAction(
  _prevState: GenerateCaptionState,
  formData: FormData,
): Promise<GenerateCaptionState> {
  const user = await requireProgramAccess();
  const videoId = String(formData.get("videoId") ?? "");
  if (!videoId) return { error: "videoId가 없습니다." };

  const supabase = await createClient();
  const { data: video } = await supabase
    .from("shorts_videos")
    .select("title, full_script")
    .eq("user_id", user.id)
    .eq("id", videoId)
    .single();
  if (!video) return { error: "영상을 찾을 수 없습니다." };

  const apiKey = await resolveApiKey(supabase, user.id, "openai");
  try {
    const caption = await generateInstagramCaption(video.title, video.full_script, apiKey ?? "");
    await supabase.from("shorts_videos").update({ instagram_caption: caption }).eq("id", videoId);
    revalidatePath(`/scripts/${videoId}`);
    return { caption };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "캡션 생성 중 오류가 발생했습니다." };
  }
}

export interface SaveCaptionState {
  error?: string;
  success?: boolean;
}

/** 사용자가 직접 고친 인스타그램 캡션을 게시 없이 저장만 한다. */
export async function saveInstagramCaptionAction(
  _prevState: SaveCaptionState,
  formData: FormData,
): Promise<SaveCaptionState> {
  const user = await requireProgramAccess();
  const videoId = String(formData.get("videoId") ?? "");
  const caption = String(formData.get("caption") ?? "").trim();
  if (!videoId) return { error: "videoId가 없습니다." };
  if (!caption) return { error: "캡션을 입력해주세요." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("shorts_videos")
    .update({ instagram_caption: caption })
    .eq("user_id", user.id)
    .eq("id", videoId);
  if (error) return { error: error.message };

  revalidatePath(`/scripts/${videoId}`);
  return { success: true };
}

export interface PostInstagramState {
  error?: string;
  success?: boolean;
  /** DUP-4: 이미 게시했거나 결과가 불확실 — 화면에서 회원 확인을 받은 뒤 다시 보내야 한다 */
  needsConfirm?: boolean;
}

/** 렌더링된 영상을 인스타그램 릴스로 게시한다 (피드 공유 없음, 릴스만). */
export async function postToInstagramAction(
  _prevState: PostInstagramState,
  formData: FormData,
): Promise<PostInstagramState> {
  const user = await requireProgramAccess();
  const videoId = String(formData.get("videoId") ?? "");
  const caption = String(formData.get("caption") ?? "").trim();
  if (!videoId) return { error: "videoId가 없습니다." };
  if (!caption) return { error: "캡션을 먼저 생성하거나 입력해주세요." };

  const supabase = await createClient();

  const { data: video } = await supabase
    .from("shorts_videos")
    .select("id, rendered_video_url, render_status, instagram_status, updated_at")
    .eq("user_id", user.id)
    .eq("id", videoId)
    .single();
  if (!video) return { error: "영상을 찾을 수 없습니다." };
  if (video.render_status !== "ready" || !video.rendered_video_url) {
    return { error: "먼저 영상 생성을 완료해주세요." };
  }

  // DUP-4: 서버에서 상태를 먼저 본다(유튜브와 같은 규칙, src/lib/uploadGuard.ts)
  const decision = claimDecision(video.instagram_status, video.updated_at, Date.now(), formData.get("confirmResend") === "1");
  if (decision === "busy") return { error: "다른 화면에서 이 영상을 게시하는 중입니다. 잠시 뒤 새로고침해 주세요." };
  if (decision === "confirm") {
    return {
      needsConfirm: true,
      error: video.instagram_status === "posted"
        ? "이미 인스타그램에 게시한 영상입니다. 한 번 더 게시하려면 확인해 주세요."
        : "지난 게시 결과를 확인하지 못했습니다. 인스타그램에 올라갔는지 먼저 확인한 뒤 다시 게시해 주세요.",
    };
  }

  // v1.21: 공용 연결 계정(Facebook 로그인·게시 권한) → 없으면 instagram_accounts
  const account = await getShotsInstagramAccount(supabase, user.id);
  if (!account) return { error: "인스타그램 계정이 연결되어 있지 않습니다." };

  const staleCutoff = new Date(Date.now() - STALE_MS).toISOString();
  const { data: claimed } = await supabase
    .from("shorts_videos")
    .update({ instagram_status: "posting", instagram_caption: caption })
    .eq("id", videoId)
    .eq("user_id", user.id)
    .or(`instagram_status.is.null,instagram_status.neq.posting,updated_at.lt.${staleCutoff}`)
    .select("id");
  if (!claimed?.length) return { error: "다른 화면에서 이 영상을 게시하는 중입니다. 잠시 뒤 새로고침해 주세요." };

  try {
    const result = await publishInstagramReel({
      accessToken: account.access_token,
      igUserId: account.ig_user_id,
      videoUrl: video.rendered_video_url,
      caption,
      coverUrl: await findReelCoverUrl(user.id, videoId),
    });

    await supabase
      .from("shorts_videos")
      .update({ instagram_status: "posted", instagram_post_url: result.permalink })
      .eq("id", videoId);
    await logProgramUsage({ userId: user.id, action: "instagram_posted", metadata: { videoId } });

    revalidatePath(`/scripts/${videoId}`);
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "인스타그램 게시 중 오류가 발생했습니다.";
    // DUP-4: 인스타 오류는 응답 번호가 없어 연결이 끊긴 경우(fetch 오류·중단)만 불확실로 보고 `posting`으로 남긴다
    const networkError = err instanceof TypeError || (err instanceof Error && err.name === "AbortError");
    if (isUncertainFailure(networkError, message)) {
      revalidatePath(`/scripts/${videoId}`);
      return { error: "게시 결과를 확인하지 못했습니다. 인스타그램에 올라갔는지 먼저 확인해 주세요. 다시 게시는 10분 뒤 확인을 거쳐 할 수 있습니다." };
    }
    await supabase.from("shorts_videos").update({ instagram_status: "failed" }).eq("id", videoId);
    revalidatePath(`/scripts/${videoId}`);
    return { error: message };
  }
}
