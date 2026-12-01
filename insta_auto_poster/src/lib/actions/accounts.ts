"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { requireProgramAccess } from "@/lib/access";
import { resolveApiKey, PROVIDER_LABELS } from "@/lib/apiKeys";
import { getFacebookAuthorizeUrl, getInstagramAuthorizeUrl } from "@/lib/instagram/client";
import { FACEBOOK_REDIRECT_FOR, INSTAGRAM_REDIRECT_FOR, UNIFIED_REDIRECT, type CallbackMode } from "@/lib/oauthRedirect";
import { isUnifiedCandidateKey } from "@/lib/instagram/unifiedLogin";
import { sealSecret, UNIFIED_REF_COOKIE } from "@/lib/instagram/unifiedSeal";
import { confirmUnifiedConnect, startUnifiedConnect } from "@/lib/instagram/unifiedFlow";
import { supabaseFlowStore } from "@/lib/instagram/unifiedFlowStore";
import { PENDING_INSTAGRAM_CONNECTION_COOKIE, type PendingInstagramConnection } from "@/lib/instagram/pendingConnection";
import type { InstagramAuthMethod } from "@/types/database.types";
import { deleteSharedInstagramAccount, saveSharedInstagramAccount } from "@/lib/instagram/memberAccount";

/**
 * 인스타그램 연결을 시작한다. formData의 hidden "method" 필드로 방식을 고른다.
 * 두 방식 모두 회원 본인 Meta 앱(App ID/Secret)이 먼저 등록되어 있어야 한다(운영자 공용 앱 없음).
 * - facebook_login: Facebook 로그인 + 페이지에 연결된 인스타그램 비즈니스 계정.
 * - instagram_login: Instagram API with Instagram Login.
 */
export async function connectInstagramAccountAction(formData: FormData) {
  const user = await requireProgramAccess();
  const rawMethod = String(formData.get("method") ?? "facebook_login");
  const supabase = await createClient();

  // 2026-12-02 통합 로그인(Unified login) — 10월 말 이후 새로 만든 Meta 앱의 권장 방식.
  // 회원 본인 Facebook 앱 ID(없으면 기존 칸)와 본인 앱의 「구성 ID」로 시작한다. 앱 시크릿은 서버 콜백에서만 쓴다.
  if (rawMethod === "unified_login") {
    const appId = (await resolveApiKey(supabase, user.id, "facebook_app_id")) ?? (await resolveApiKey(supabase, user.id, "meta_app_id"));
    const configId = await resolveApiKey(supabase, user.id, "meta_login_config_id");
    if (!appId || !configId) {
      redirect(
        `/settings?error=connect_failed&reason=${encodeURIComponent(
          `${!appId ? PROVIDER_LABELS.facebook_app_id : PROVIDER_LABELS.meta_login_config_id}가 없습니다. 설정 페이지에서 본인 Meta 앱 값을 먼저 등록해주세요.`,
        )}`,
      );
    }
    // state는 회원 ID가 아닌 무작위 일회용 값 — 서버 저장소(해시·회원·용도·만료)에 두고 콜백에서 원자적으로 1회 소비
    if (!sealSecret()) redirect(`/settings?error=connect_failed&reason=${encodeURIComponent("서버 보안 설정이 없어 연결을 진행할 수 없습니다. 관리자에게 알려 주세요.")}`);
    let loginUrl: string;
    try {
      loginUrl = (await startUnifiedConnect({ userId: user.id, appId, configId, redirectUri: UNIFIED_REDIRECT, store: supabaseFlowStore() })).url;
    } catch {
      console.error("[accounts] 통합 로그인 시작 정보 보관 실패"); // 원문 기록 안 함
      redirect(`/settings?error=connect_failed&reason=${encodeURIComponent("연결을 시작하지 못했습니다. 잠시 뒤 다시 시도해 주세요.")}`);
    }
    redirect(loginUrl);
  }

  const method = rawMethod as InstagramAuthMethod;
  // Facebook 페이지 방식은 Facebook 앱 ID(전용 칸, 2026-10-16), 비어 있으면 같은 회원의 기존 칸 값 — 기존 연결 유지.
  // Instagram 로그인 방식은 Instagram 앱 ID(meta_app_id).
  const appId =
    method === "facebook_login"
      ? (await resolveApiKey(supabase, user.id, "facebook_app_id")) ?? (await resolveApiKey(supabase, user.id, "meta_app_id"))
      : await resolveApiKey(supabase, user.id, "meta_app_id");
  if (!appId) {
    redirect(
      `/settings?error=connect_failed&reason=${encodeURIComponent(
        `${method === "facebook_login" ? PROVIDER_LABELS.facebook_app_id : PROVIDER_LABELS.meta_app_id}가 없습니다. 설정 페이지에서 본인 Meta 앱 값을 먼저 등록해주세요.`,
      )}`,
    );
  }

  // CSRF 방지 및 콜백에서 사용자를 식별하기 위한 state 값 (user.id를 그대로 사용)
  // 기본은 회원 앱에 예전부터 등록된 옛 콜백, [새 주소로 연결](callback=new)은 새 콜백으로 인증한다(두 주소 동시 지원)
  const callbackMode: CallbackMode = formData.get("callback") === "new" ? "new" : "old";
  if (method === "instagram_login") redirect(getInstagramAuthorizeUrl(user.id, appId, INSTAGRAM_REDIRECT_FOR(callbackMode)));
  redirect(getFacebookAuthorizeUrl(user.id, appId, FACEBOOK_REDIRECT_FOR(callbackMode)));
}

/** accounts/select 화면에서 사용자가 페이지를 확정 선택했을 때만 실제로 DB에 저장한다(facebook_login 전용). */
export async function confirmInstagramAccountAction(formData: FormData) {
  const user = await requireProgramAccess();
  const pageId = String(formData.get("pageId") ?? "");
  const cookieStore = await cookies();

  // 2026-12-02 통합 로그인 확정 — 브라우저 참조값으로 서버 대기 행을 원자적으로 1회 소비(같은 회원·만료 전·게시 권한 재확인).
  // 저장은 facebook_login·page_id 없음 → 카드뉴스·AI 인플루언서·웹툰 등 insta_accounts를 읽는 다른 프로그램도 그대로 게시.
  // 어느 단계에서 실패해도 insta_accounts는 바뀌지 않는다(기존 연결 보존). 만료는 응답 근거(없으면 null).
  if (isUnifiedCandidateKey(pageId)) {
    const ref = cookieStore.get(UNIFIED_REF_COOKIE)?.value ?? null;
    cookieStore.delete(UNIFIED_REF_COOKIE);
    const supabaseU = await createClient();
    const appIdU = (await resolveApiKey(supabaseU, user.id, "facebook_app_id")) ?? (await resolveApiKey(supabaseU, user.id, "meta_app_id"));
    const result = await confirmUnifiedConnect({
      userId: user.id, ref, pageId, store: supabaseFlowStore(), secret: sealSecret(),
      save: async (s) => {
        const { error } = await supabaseU.from("insta_accounts").upsert(
          {
            user_id: s.userId,
            ig_user_id: s.igUserId,
            ig_username: s.username,
            page_id: null,
            auth_method: "facebook_login",
            access_token: s.accessToken,
            token_expires_at: s.tokenExpiresAt,
          },
          { onConflict: "user_id" },
        );
        if (error) throw new Error("insta_accounts_upsert");
        await saveSharedInstagramAccount({ ...s, appId: appIdU, unified: true });
      },
    });
    if (!result.ok) {
      console.error("[accounts] 통합 로그인 확정 중단:", result.reason); // 고정 코드만
      const msg = result.reason === "save"
        ? "연결 정보를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요. 기존 연결은 그대로 두었습니다."
        : "연결 확인 정보가 없거나 시간이 지났습니다. 다시 연결해 주세요. 기존 연결은 그대로 두었습니다.";
      redirect(`/settings?error=connect_failed&reason=${encodeURIComponent(msg)}`);
    }
    revalidatePath("/settings");
    redirect("/settings?connected=1");
  }

  const raw = cookieStore.get(PENDING_INSTAGRAM_CONNECTION_COOKIE)?.value;

  if (!raw) {
    redirect(`/settings?error=connect_failed&reason=${encodeURIComponent("연결 세션이 만료되었습니다. 다시 시도해주세요.")}`);
  }

  let pending: PendingInstagramConnection;
  try {
    pending = JSON.parse(raw);
  } catch {
    cookieStore.delete(PENDING_INSTAGRAM_CONNECTION_COOKIE);
    redirect(`/settings?error=connect_failed&reason=${encodeURIComponent("연결 세션을 해석하지 못했습니다. 다시 시도해주세요.")}`);
  }

  const chosen = pending.candidates.find((c) => c.pageId === pageId);
  if (!chosen) {
    redirect(`/settings?error=connect_failed&reason=${encodeURIComponent("선택한 페이지를 찾지 못했습니다. 다시 시도해주세요.")}`);
  }

  const supabase = await createClient();

  const tokenExpiresAt = new Date(Date.now() + pending.expiresInSeconds * 1000).toISOString();
  const { error } = await supabase.from("insta_accounts").upsert(
    {
      user_id: user.id,
      ig_user_id: chosen.igUserId,
      ig_username: chosen.igUsername,
      page_id: chosen.pageId,
      auth_method: "facebook_login",
      access_token: pending.accessToken,
      token_expires_at: tokenExpiresAt,
    },
    { onConflict: "user_id" },
  );

  cookieStore.delete(PENDING_INSTAGRAM_CONNECTION_COOKIE);

  if (error) {
    redirect(`/settings?error=connect_failed&reason=${encodeURIComponent(error.message)}`);
  }

  // v1.30: 공용 연결 계정에도 저장(이중 기록) — 콜백과 같은 순서로 앱 ID를 고른다
  await saveSharedInstagramAccount({
    userId: user.id,
    igUserId: chosen.igUserId,
    username: chosen.igUsername ?? null,
    pageId: chosen.pageId,
    authMethod: "facebook_login",
    accessToken: pending.accessToken,
    tokenExpiresAt,
    appId: (await resolveApiKey(supabase, user.id, "facebook_app_id")) ?? (await resolveApiKey(supabase, user.id, "meta_app_id")),
  });

  revalidatePath("/settings");
  redirect("/settings?connected=1");
}

export async function disconnectInstagramAccountAction() {
  const user = await requireProgramAccess();
  const supabase = await createClient();

  await supabase.from("insta_accounts").delete().eq("user_id", user.id);
  // v1.30: 공용 연결 계정도 함께 해제(남겨 두면 해제해도 계속 연결된 상태로 보임)
  await deleteSharedInstagramAccount(user.id);

  revalidatePath("/settings");
}
