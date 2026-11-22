// 이 앱에서 연결 시작 — 2026-11-23, CC-SNS-01. 인증 주소·권한은 기준 프로그램과 같고, 돌아오는 곳(콜백)도 그 프로그램이다:
//   쓰레드 threads/src/lib/threads/client.ts · 인스타 insta_auto_poster/src/lib/instagram/client.ts(Instagram 로그인) · 유튜브 youtube-auto-reply/lib/youtube/client.ts(세 권한 함께 받기)
// 콜백이 공용 표(member_platform_accounts)에 저장하므로 여기서는 토큰을 다루지 않는다. 앱 키 이름도 공용(user_api_keys) 그대로.

const G = "https://www.googleapis.com/auth/";

export const CONNECT_APPS = {
  threads: {
    idKey: "threads_app_id",
    secretKey: "threads_app_secret",
    idLabel: "Threads 앱 ID",
    secretLabel: "Threads 앱 시크릿",
    consoleUrl: "https://developers.facebook.com/apps",
    redirect: "https://auto-threads-posting.buylife.xyz/api/threads/callback",
    authorize: "https://threads.net/oauth/authorize",
    params: { scope: "threads_basic,threads_content_publish" },
  },
  instagram: {
    idKey: "meta_app_id",
    secretKey: "meta_app_secret",
    idLabel: "Instagram 앱 ID",
    secretLabel: "Instagram 앱 시크릿",
    consoleUrl: "https://developers.facebook.com/apps",
    redirect: "https://auto-instagram-posting.buylife.xyz/api/instagram/callback/byok",
    authorize: "https://www.instagram.com/oauth/authorize",
    params: { scope: "instagram_business_basic,instagram_business_content_publish" },
  },
  youtube: {
    idKey: "google_client_id",
    secretKey: "google_client_secret",
    idLabel: "Google 클라이언트 ID",
    secretLabel: "Google 클라이언트 보안 비밀",
    consoleUrl: "https://console.cloud.google.com/apis/credentials",
    redirect: "https://youtube-auto-reply.buylife.xyz/api/youtube/callback",
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    params: {
      scope: `${G}youtube.force-ssl ${G}youtube.upload ${G}youtube.readonly`,
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
    },
  },
} as const;

export type ConnectKey = keyof typeof CONNECT_APPS;

export function isConnectKey(value: unknown): value is ConnectKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(CONNECT_APPS, value);
}

export function authorizeUrl(key: ConnectKey, clientId: string, userId: string): string {
  const app = CONNECT_APPS[key];
  const query = new URLSearchParams({ client_id: clientId, redirect_uri: app.redirect, response_type: "code", state: userId, ...app.params });
  return `${app.authorize}?${query.toString()}`;
}

/** 빈 칸은 「그대로 둠」. 둘 다 비었거나 공백이 섞였거나 너무 길면 사유 */
export function checkAppValues(values: { id: unknown; secret: unknown }): string | null {
  const { id, secret } = values;
  if (typeof id !== "string" || typeof secret !== "string") return "앱 값의 형식이 올바르지 않습니다.";
  if (!id && !secret) return "바꿀 값을 넣어 주세요.";
  return [id, secret].some((v) => /\s/.test(v) || v.length > 300) ? "앱 값에 공백이 있거나 너무 깁니다." : null;
}
