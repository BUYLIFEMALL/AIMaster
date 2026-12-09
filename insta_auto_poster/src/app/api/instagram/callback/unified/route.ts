import { resolveApiKey } from "@/lib/apiKeys";
import { NextRequest, NextResponse } from "next/server";
import { SITE_ORIGIN, UNIFIED_REDIRECT } from "@/lib/oauthRedirect";
import { createClient } from "@/lib/supabase/server";
import { checkProgramAccessApi } from "@/lib/access";
import { handleUnifiedCallback, FLOW_TTL_MS, type FlowFailure } from "@/lib/instagram/unifiedFlow";
import { supabaseFlowStore } from "@/lib/instagram/unifiedFlowStore";
import { sealSecret, UNIFIED_REF_COOKIE } from "@/lib/instagram/unifiedSeal";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 통합 로그인(Unified login, 2026-12-02) 콜백 — 10월 말 이후 새로 만든 Meta 앱의 권장 방식.
// 공식: developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started · /authentication
// 보안(Master 보완 r3): state는 서버 저장소에서 원자적으로 1회 소비, 확정 전 토큰·후보는 봉인해 서버에 10분 저장,
// 브라우저엔 무작위 참조값만. 게시 권한을 확인 못 하거나 부족하면 아무것도 저장하지 않고 끝(기존 연결 보존).
// 오류는 고정 문구만 보여 주고, Meta 원문·토큰·시크릿은 화면·로그에 남기지 않는다.
const FIXED: Record<FlowFailure, string> = {
  cancelled: "통합 로그인을 취소했거나 Meta에서 연결을 완료하지 못했습니다. 다시 시도해 주세요.",
  state: "연결 확인 정보가 맞지 않거나 연결을 시작한 지 10분이 지났습니다. 남아 있는 Meta 창은 닫고, 설정에서 「통합 로그인으로 연결하기」를 새로 눌러 10분 안에 마쳐 주세요.",
  keys: "본인 Facebook 앱 ID·시크릿 코드가 없습니다. 설정에서 먼저 등록해 주세요.",
  exchange: "Meta에서 연결 토큰을 받지 못했습니다. 앱의 통합 로그인 구성·리디렉션 URL·앱 시크릿을 확인해 주세요.",
  scopes: "게시 권한(instagram_basic·instagram_content_publish)을 확인하지 못했습니다. 통합 로그인 구성의 권한을 확인한 뒤 다시 연결해 주세요. 기존 연결은 그대로 두었습니다.",
  account: "게시 권한을 준 인스타그램 계정을 찾지 못했습니다. 로그인 화면에서 인스타그램 비즈니스·크리에이터 계정을 선택해 공유했는지 확인해 주세요. 기존 연결은 그대로 두었습니다.",
  seal: "서버 보안 설정이 없어 연결을 진행할 수 없습니다. 관리자에게 알려 주세요.",
  store: "연결 정보를 잠시 보관하지 못했습니다. 잠시 뒤 다시 시도해 주세요. 기존 연결은 그대로 두었습니다.",
  expired: "연결 확인 정보가 없거나 시간이 지났습니다. 다시 연결해 주세요.",
  candidate: "선택한 계정을 찾지 못했습니다. 다시 연결해 주세요.",
  save: "연결 정보를 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
};

function fail(reason: FlowFailure) {
  console.error("[instagram/callback/unified] 연결 중단:", reason); // 고정 코드만 기록(원문·토큰 없음)
  return NextResponse.redirect(`${SITE_ORIGIN}/settings?error=connect_failed&reason=${encodeURIComponent(FIXED[reason])}`);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (request.nextUrl.searchParams.get("error") || !code || !state) return fail("cancelled");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${SITE_ORIGIN}/login`);

  // 로그인만으로는 부족 — 이 프로그램 이용 권한이 없으면 state도 토큰도 다루지 않는다
  const access = await checkProgramAccessApi();
  if (!access.allowed) return NextResponse.redirect(`${SITE_ORIGIN}/settings?error=no_access`);

  // 회원 본인 Meta 앱 키만(연결 시작과 같은 순서: Facebook 앱 칸 → 기존 칸). 시크릿은 서버에서만.
  const [fbId, fbSecret, metaId, metaSecret, configId] = await Promise.all([
    resolveApiKey(supabase, user.id, "facebook_app_id"),
    resolveApiKey(supabase, user.id, "facebook_app_secret"),
    resolveApiKey(supabase, user.id, "meta_app_id"),
    resolveApiKey(supabase, user.id, "meta_app_secret"),
    resolveApiKey(supabase, user.id, "meta_login_config_id"),
  ]);
  const [appId, appSecret] = fbId ? [fbId, fbSecret] : [metaId, metaSecret];

  const result = await handleUnifiedCallback({
    userId: user.id, code, state, appId, appSecret, configId,
    redirectUri: UNIFIED_REDIRECT, store: supabaseFlowStore(), secret: sealSecret(),
  });
  if (!result.ok) return fail(result.reason);

  const res = NextResponse.redirect(`${SITE_ORIGIN}/accounts/select?flow=unified`);
  res.cookies.set(UNIFIED_REF_COOKIE, result.ref, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: FLOW_TTL_MS / 1000,
    path: "/",
  });
  return res;
}
