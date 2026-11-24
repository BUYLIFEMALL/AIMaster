import { NextResponse } from "next/server";
import { checkProgramAccessApi } from "@/lib/access";
import { getUserGoogleApp } from "@/lib/apiKeys";
import { getMemberAccount, markMemberAccountNeedsReconnect, updateMemberAccountToken } from "@/lib/memberIntegrations";
import { checkYoutubeMeta, SHORTS_MAX_BYTES } from "@/lib/shorts/plan";
import { createAdminClient } from "@/lib/supabase/admin";
import { createYoutubeResumableSession, refreshYoutubeAccessToken } from "@/lib/youtube/client";
import { youtubePublishAt } from "@/lib/youtube/schedule";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

const G = "https://www.googleapis.com/auth/";
const UPLOAD_SCOPES = [G + "youtube.upload", G + "youtube", G + "youtube.force-ssl"];
const PRIVACY = ["private", "unlisted", "public"] as const;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** POST — 본인 채널 업로드 주소만 만든다. 영상은 브라우저가 구글로 바로 보낸다(토큰은 내보내지 않음) */
export async function POST(request: Request) {
  const access = await checkProgramAccessApi();
  if (!access.allowed) return fail(access.error, access.status);
  const userId = access.user.id;
  const body = (await request.json().catch(() => null)) as { title?: unknown; description?: unknown; privacy?: unknown; size?: unknown; publishAt?: unknown } | null;
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const description = typeof body?.description === "string" ? body.description : "";
  const invalid = checkYoutubeMeta(title, description);
  if (invalid) return fail(invalid);
  const privacy = PRIVACY.find((p) => p === body?.privacy);
  const size = Number(body?.size);
  if (!privacy || !Number.isSafeInteger(size) || size <= 0 || size > SHORTS_MAX_BYTES) return fail("올릴 영상 정보가 올바르지 않습니다.");
  // 예약 공개(2026-11-24): 비공개로 올린 뒤 그 시각에 유튜브가 직접 공개한다 — 우리 서버가 다시 올리지 않는다
  const when = youtubePublishAt(body?.publishAt);
  if (!when.ok) return fail(when.error);

  const admin = createAdminClient();
  const found = await getMemberAccount(admin, userId, "youtube");
  if (found.status === "not_connected" || found.account.needsReconnect) return fail("유튜브 연결이 필요합니다. 「API키등록·플랫폼연동」에서 연결해 주세요.");
  const { id, appRef, refreshToken, tokenExpiresAt, grantedScopes } = found.account;
  if (!UPLOAD_SCOPES.some((s) => grantedScopes.includes(s))) return fail("유튜브 업로드 권한을 추가로 연결해 주세요.");

  let accessToken = found.account.accessToken;
  if (!tokenExpiresAt || Date.parse(tokenExpiresAt) <= Date.now() + 5 * 60 * 1000) {
    const app = await getUserGoogleApp(userId);
    const clientId = app?.clientId;
    // 갱신 토큰은 발급한 본인 Google 앱으로만 쓸 수 있다
    if (!app || !refreshToken || appRef !== clientId) return fail("유튜브 연결을 갱신할 수 없습니다. 연결에 쓴 본인 Google 앱으로 다시 연결해 주세요.");
    try {
      const token = await refreshYoutubeAccessToken(refreshToken, app.clientId, app.clientSecret);
      accessToken = token.access_token;
      await updateMemberAccountToken(admin, userId, id, { accessToken, refreshToken: token.refresh_token, tokenExpiresAt: new Date(Date.now() + token.expires_in * 1000).toISOString() });
    } catch (e) {
      if (String((e as Error)?.message).includes("invalid_grant")) await markMemberAccountNeedsReconnect(admin, userId, id);
      return fail("유튜브 연결을 갱신하지 못했습니다. 잠시 뒤 다시 하거나 다시 연결해 주세요.", 502);
    }
  }

  try {
    const uploadUrl = await createYoutubeResumableSession({
      accessToken, title, description, categoryId: "22", privacyStatus: privacy, contentLength: size, publishAt: when.value,
      containsSyntheticMedia: true,
      origin: request.headers.get("origin") ?? undefined,
    });
    return NextResponse.json({ uploadUrl });
  } catch (e) {
    const status = /\((\d{3})\)/.exec(String((e as Error)?.message))?.[1];
    return fail(`유튜브 업로드를 준비하지 못했습니다${status ? `(${status})` : ""}. 채널 상태와 본인 Google 앱의 할당량을 확인해 주세요.`, 502);
  }
}
