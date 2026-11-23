import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { checkProgramAccessApi, getSessionUser } from "@/lib/access";

const PROGRAM_SLUG = "commercial-land-trade-alert";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveMemberAccount } from "@/lib/memberIntegrations";
import { checkState, KAKAO_REDIRECT_URI, KAKAO_SCOPES, STATE_COOKIE } from "@/lib/kakaoOAuth";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// 카카오 바로 연결 콜백(2026-10-25, v1.17). 기준: kakao_auto_poster src/app/api/kakao/callback/route.ts.
// ① 로그인 회원 ② state = 쿠키 = 그 회원 ③ 프로그램 이용 권한 ④ 회원 본인 REST 키로 토큰 교환 ⑤ 공용 연결 계정(member_platform_accounts kakao)에 저장
// — 「카카오 자동화」도 같은 앱이면 이 연결을 그대로 쓴다. 토큰은 서버에만, 화면으로 보내지 않는다.
const BACK = "https://commercial-land-trade-alert.buylife.xyz/settings"; // 2026-10-25 연동은 설정 화면으로 모음
// 2026-11-21: 연결 계정 저장 실패는 고정 안내만 — DB 오류 원문(표·칸·값이 섞일 수 있음)을 주소·화면으로 보내지 않는다(Master msg_1d2544655d4d).
const SAVE_FAILED = "카카오 연결 정보를 저장하지 못했어요. 잠시 뒤 「카카오 연결하기」를 다시 눌러 주세요.";

// 2026-11-21: 외부(카카오·콜백 주소)에서 온 오류 문구는 화면에 그대로 쓰지 않는다 — 콜백 주소의 error_description은 누구나 링크로
// 임의 문구를 넣을 수 있고(설정 화면에 그대로 뜸), 토큰 오류 원문은 영어·내부 표현이라 회원이 할 일을 모른다. 정해 둔 한국어 안내만 쓴다.
const CONSENT_CANCELLED = "카카오 동의가 취소됐어요.";
const AUTH_INCOMPLETE = "카카오 연결이 끝나지 않았어요. 「카카오 연결하기」를 다시 눌러 주세요.";
const PROFILE_FAILED = "카카오 계정 정보를 읽지 못했어요.";
// 예상하지 못한 예외(네트워크 끊김·시간 초과 등) — 원문(e.message)은 화면·로그로 보내지 않고 이 안내만(2026-11-21 Master msg_6af44322c0a2)
const UNEXPECTED = "카카오 연결 중 문제가 생겼어요. 잠시 뒤 「카카오 연결하기」를 다시 눌러 주세요.";
const TOKEN_ERRORS: Record<string, string> = {
  KOE006: "카카오 개발자 콘솔의 리다이렉트 URI가 이 프로그램 주소와 달라요. 연동 매뉴얼의 주소를 그대로 등록한 뒤 다시 연결해 주세요.",
  KOE303: "카카오 토큰 요청의 리다이렉트 URI가 로그인 때와 달라요. 개발자 콘솔에 연동 매뉴얼의 주소를 그대로 등록한 뒤 다시 연결해 주세요.",
  KOE010: "카카오 Client Secret이 맞지 않아요. 개발자 콘솔 값과 같게 다시 저장하거나, 콘솔에서 Client Secret을 쓰지 않으면 비워 둔 뒤 다시 연결해 주세요.",
  KOE101: "카카오 REST API 키가 맞지 않아요. 개발자 콘솔의 REST API 키를 다시 저장한 뒤 연결해 주세요.",
  KOE320: "연결 확인 코드가 만료됐거나 이미 쓰였어요. 「카카오 연결하기」를 다시 눌러 주세요.",
};
/** 토큰 발급 실패 안내 — 형식이 맞는 카카오 오류 코드(KOE+숫자 3자리)만 보고 고르고, 모르는 코드는 코드만 덧붙인 일반 안내 */
function tokenErrorMessage(code: unknown): string {
  const c = typeof code === "string" && /^KOE\d{3}$/.test(code) ? code : "";
  if (c && TOKEN_ERRORS[c]) return TOKEN_ERRORS[c];
  return `카카오에서 연결을 확인하지 못했어요${c ? `(오류 코드 ${c})` : ""}. 「카카오 연결하기」를 다시 눌러 주세요.`;
}

function back(q: string) {
  const res = NextResponse.redirect(`${BACK}?${q}#kakao-card`);
  res.cookies.set(STATE_COOKIE, "", { path: "/api/kakao", maxAge: 0 });
  return res;
}

/** 카카오 동의 내역에서 실제로 동의한 항목만 돌려준다. 묻지 못하면 빈 목록(= 동의 확인 안 됨 → 「다시 연결」 안내) */
async function agreedScopes(accessToken: string): Promise<string[]> {
  try {
    const res = await fetch(`https://kapi.kakao.com/v2/user/scopes?scopes=${encodeURIComponent(JSON.stringify(KAKAO_SCOPES))}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return [];
    const body = (await res.json().catch(() => ({}))) as { scopes?: { id?: string; agreed?: boolean }[] };
    return (body.scopes ?? []).filter((s) => s.agreed === true && typeof s.id === "string").map((s) => s.id as string);
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const code = sp.get("code");
  const state = sp.get("state");
  // 동의 화면에서 취소(access_denied)나 코드 없음은 「동의 취소」, 그 밖의 오류는 일반 안내 — 주소의 error_description은 쓰지 않음
  if (sp.get("error") || !code) return back("kakao_error=" + encodeURIComponent(!sp.get("error") || sp.get("error") === "access_denied" ? CONSENT_CANCELLED : AUTH_INCOMPLETE));

  const user = await getSessionUser();
  if (!user) return NextResponse.redirect("https://commercial-land-trade-alert.buylife.xyz/login");
  const jar = await cookies();
  if (!checkState(state, jar.get(STATE_COOKIE)?.value, user.id)) return back("kakao_error=" + encodeURIComponent("연결 확인값이 맞지 않아요. 「카카오 연결하기」를 다시 눌러 주세요."));
  const access = await checkProgramAccessApi();
  if (!access.allowed) return back("kakao_error=" + encodeURIComponent("이 프로그램 이용 권한이 없어요."));

  const db = createAdminClient();
  const key = async (provider: string) => {
    const { data } = await db.from("user_api_keys").select("api_key").eq("user_id", user.id).eq("provider", provider).maybeSingle();
    return typeof data?.api_key === "string" ? data.api_key.trim() : "";
  };
  const restApiKey = await key("kakao_rest_api_key");
  const clientSecret = await key("kakao_client_secret");
  if (!restApiKey) return back("kakao_error=" + encodeURIComponent("카카오 REST API 키를 먼저 저장해 주세요."));

  try {
    const form: Record<string, string> = { grant_type: "authorization_code", client_id: restApiKey, redirect_uri: KAKAO_REDIRECT_URI, code };
    if (clientSecret) form.client_secret = clientSecret;
    const tokRes = await fetch("https://kauth.kakao.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: new URLSearchParams(form).toString(),
    });
    const tok = (await tokRes.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; refresh_token_expires_in?: number; scope?: string; error_description?: string; error_code?: string };
    if (!tokRes.ok || !tok.access_token) return back("kakao_error=" + encodeURIComponent(tokenErrorMessage(tok.error_code)));

    const meRes = await fetch("https://kapi.kakao.com/v2/user/me", { headers: { Authorization: `Bearer ${tok.access_token}` } });
    const me = (await meRes.json().catch(() => ({}))) as { id?: number; properties?: { nickname?: string } };
    if (!meRes.ok || !me.id) return back("kakao_error=" + encodeURIComponent(PROFILE_FAILED));

    // 이번에 받은 권한만 적는다(공용 규칙) — 「카카오톡 메시지 전송」에 동의하지 않았으면 talk_message가 빠져 카톡 받기가 「다시 연결」로 보인다.
    // 토큰 응답의 scope는 카카오 선택 값이라, 없으면 「있음」으로 넘겨짚지 않고 동의 내역을 직접 묻는다(2026-11-23 403 사고 — 체크 없이 연결됐는데 「연결됨」 저장)
    const granted = tok.scope ? tok.scope.split(/[\s,]+/).filter(Boolean) : await agreedScopes(tok.access_token);
    // 저장 구간만 따로 잡는다 — 반환 오류든 예외(reject/throw)든 같은 고정 안내, 원문은 주소·화면으로 보내지 않음(A2, Mac msg_31990e055b35)
    let saveFailed = false;
    try {
      const { error } = await saveMemberAccount(db, {
        userId: user.id,
        platform: "kakao",
        externalId: String(me.id),
        username: me.properties?.nickname ?? null,
        accessToken: tok.access_token,
        refreshToken: tok.refresh_token ?? null,
        tokenExpiresAt: new Date(Date.now() + (tok.expires_in ?? 21599) * 1000).toISOString(),
        refreshExpiresAt: tok.refresh_token_expires_in ? new Date(Date.now() + tok.refresh_token_expires_in * 1000).toISOString() : null,
        grantedScopes: granted,
        appRef: restApiKey,
        connectedVia: PROGRAM_SLUG,
      });
      saveFailed = Boolean(error);
    } catch {
      saveFailed = true;
    }
    if (saveFailed) return back("kakao_error=" + encodeURIComponent(SAVE_FAILED));
    if (!granted.includes("talk_message")) return back("kakao_error=" + encodeURIComponent("「카카오톡 메시지 전송」 동의가 빠졌어요. 「카카오 연결하기」를 다시 눌러 동의 화면에서 그 항목에 체크해 주세요(항목이 안 보이면 카카오 개발자 콘솔 동의항목에서 켜 주세요)."));
    return back("kakao=connected");
  } catch {
    // 고정 이벤트만 기록 — 예외 객체의 이름·메시지는 읽지도 출력하지도 않음(이름도 임의로 바꿀 수 있어서, A3 Master msg_8147cd5d0d55)
    console.error("카카오 연결 처리 중 예외");
    return back("kakao_error=" + encodeURIComponent(UNEXPECTED));
  }
}
