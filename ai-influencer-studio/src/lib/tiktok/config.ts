import "server-only";

export const TIKTOK_SANDBOX_ORIGIN = "https://ai-influencer.buylife.xyz";
export const TIKTOK_CALLBACK_URI = `${TIKTOK_SANDBOX_ORIGIN}/api/tiktok/callback`;
export const TIKTOK_AUTHORIZE_URL = "https://www.tiktok.com/v2/auth/authorize/";
export const TIKTOK_SCOPES = Object.freeze(["user.info.basic", "video.upload"] as const);

export type TikTokMode = "sandbox";
type Environment = Readonly<Record<string, string | undefined>>;

const MEMBER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** The caller supplies the member ID from the verified AIMaster session. */
export function resolveTikTokMode(memberId: string, env: Environment = process.env): TikTokMode | null {
  if (env.AIF_TIKTOK_MODE !== "sandbox" || !MEMBER_ID.test(memberId)) return null;

  const testMembers = env.AIF_TIKTOK_TEST_MEMBER_IDS?.split(",").map((id) => id.trim()) ?? [];
  return testMembers.includes(memberId) ? "sandbox" : null;
}
