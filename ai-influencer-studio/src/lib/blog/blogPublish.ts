import "server-only";
// AI 인플루언서 → 워드프레스·구글 블로그 올리기(서버) — 2026-11-23, SNS 담당 CC-SNS-01, 주인님 「워드프레스와 구글 블로그 연결해줘」「진행해」.
// 연결 값은 「AI 워드프레스·구글블로그 자동화」(wp-blogger-auto)가 공용 member_platform_accounts에 저장한 회원 본인 것만 쓴다(다시 묻지 않음, 대신 쓰기 없음).
// ./publish/* 4개는 wp-blogger-auto/src/lib/publish 원본과 바이트까지 같은 사본(공용 기준 blog-publish 등록 예정, 블로그 담당 동의 2026-11-23 — 직접 고치지 않음).
// 연결 읽기·구글 토큰 갱신은 wp-blogger-auto/src/lib/wordpressConnect.ts·googleConnect.ts에서 옮김(같은 규칙). 재시도 0 — 결과가 불확실하면 다시 올리지 않는다.
import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET, TABLE } from "@/lib/historyStore";
import { getMemberAccount, markMemberAccountNeedsReconnect, updateMemberAccountToken, type MemberAccount, type MemberPlatform } from "@/lib/memberIntegrations";
import { INSTA_BUCKET } from "@/lib/instagram/posting";
import { blogPhotoPath, PLATFORM_POSTS_TABLE } from "@/lib/platformPosts";
import { safeFetch, BlockedUrlError } from "./safeFetch";
import { createPost as bloggerCreate, listBlogs } from "./publish/blogger";
import type { FetchLike } from "./publish/http";
import { PublishError, type PublishResult } from "./publish/types";
import { createPost as wpCreate, uploadMedia, type WpConnection } from "./publish/wordpress";
import { BLOG_NAME, isBusy, recordStatusFor, textToHtml, type BlogRequest } from "./blogRules";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminDb = any;
const WORDPRESS = "wordpress" as unknown as MemberPlatform;
const BLOGGER = "blogger" as unknown as MemberPlatform;
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CONNECT_URL = "https://wp-blogger-auto.buylife.xyz/connect";

/** 내부망 차단 호출(워드프레스는 회원이 적은 사이트 주소라 반드시 이것으로) */
const safeFetchImpl: FetchLike = async (url, init) => {
  try {
    return (await safeFetch(url, init)).response;
  } catch (e) {
    if (e instanceof BlockedUrlError) throw new PublishError("bad_request", `이 주소로는 연결할 수 없습니다: ${e.message}`);
    throw e;
  }
};

async function memberKey(admin: AdminDb, userId: string, provider: string): Promise<string | null> {
  const { data } = await admin.from("user_api_keys").select("api_key").eq("user_id", userId).eq("provider", provider).maybeSingle();
  const v = typeof data?.api_key === "string" ? data.api_key.trim() : "";
  return v || null;
}

async function loadWordpress(admin: AdminDb, userId: string): Promise<WpConnection | null> {
  const r = await getMemberAccount(admin, userId, WORDPRESS, { authMethod: "app_password" });
  if (r.status === "not_connected") return null;
  const a = r.account;
  const extra = a.extra as { site_url?: string; rest_style?: "path" | "query" };
  if (!extra.site_url || !a.username) return null;
  return { siteUrl: extra.site_url, username: a.username, appPassword: a.accessToken, restStyle: extra.rest_style };
}

/** 쓸 수 있는 구글 블로그 토큰 — 만료 1분 전이면 회원 본인 구글 앱으로 갱신. 앱이 바뀌었으면 다시 연결 요청 */
async function bloggerToken(admin: AdminDb, userId: string): Promise<{ token: string; account: MemberAccount }> {
  const r = await getMemberAccount(admin, userId, BLOGGER, { authMethod: "oauth" });
  if (r.status === "not_connected") throw new PublishError("auth", `구글 블로그가 연결돼 있지 않습니다. ${CONNECT_URL} 에서 연결해 주세요.`);
  const account = r.account;
  const now = Date.now();
  const exp = account.tokenExpiresAt ? Date.parse(account.tokenExpiresAt) : 0;
  if (exp - 60_000 > now) return { token: account.accessToken, account };
  const [clientId, clientSecret] = await Promise.all([memberKey(admin, userId, "google_client_id"), memberKey(admin, userId, "google_client_secret")]);
  if (!clientId || !clientSecret || clientId !== account.appRef || !account.refreshToken) {
    await markMemberAccountNeedsReconnect(admin, userId, account.id);
    throw new PublishError("auth", `구글 앱 키가 바뀌었거나 연결이 오래됐습니다. ${CONNECT_URL} 에서 구글 연결을 다시 눌러 주세요.`);
  }
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: account.refreshToken, grant_type: "refresh_token" }).toString(),
  }).catch(() => null);
  const body = (await res?.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
  if (!res?.ok || !body.access_token) {
    if (body.error === "invalid_grant") await markMemberAccountNeedsReconnect(admin, userId, account.id);
    throw new PublishError(body.error === "invalid_grant" ? "auth" : "server", body.error === "invalid_grant" ? `구글 연결이 만료됐습니다. ${CONNECT_URL} 에서 다시 연결해 주세요.` : "구글 인증 서버가 응답하지 않았습니다. 잠시 뒤 다시 시도해 주세요.");
  }
  const tokenExpiresAt = new Date(now + (body.expires_in ?? 3600) * 1000).toISOString();
  await updateMemberAccountToken(admin, userId, account.id, { accessToken: body.access_token, tokenExpiresAt, refreshToken: body.refresh_token ?? null });
  return { token: body.access_token, account: { ...account, accessToken: body.access_token, tokenExpiresAt } };
}

/** 회원 본인 히스토리 사진(없으면 null) */
async function photoBytes(admin: AdminDb, userId: string, photoId: string | null): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (!photoId) return null;
  const { data } = await admin.from(TABLE).select("image_path").eq("user_id", userId).eq("id", photoId).maybeSingle();
  const path = data?.image_path as string | undefined;
  if (!path?.startsWith(`${userId}/`)) return null;
  const got = await admin.storage.from(BUCKET).download(path);
  if (got.error || !got.data) return null;
  return { bytes: new Uint8Array(await got.data.arrayBuffer()), mime: got.data.type || "image/jpeg" };
}

type Result = { status: number; body: Record<string, unknown> };

export async function publishToBlog(userId: string, req: BlogRequest): Promise<Result> {
  const admin = createAdminClient() as AdminDb;
  const { data: busy } = await admin.from(PLATFORM_POSTS_TABLE).select("created_at").eq("user_id", userId).eq("platform", req.platform).eq("status", "publishing");
  if (isBusy(busy ?? [])) return { status: 409, body: { error: `${BLOG_NAME[req.platform]}에 보내는 중인 글이 있습니다. 끝난 뒤 다시 눌러 주세요.` } };
  // 잠금 겸 기록: 보내기 전에 「게시 중」 줄을 먼저 만든다
  const { data: row, error } = await admin.from(PLATFORM_POSTS_TABLE)
    .insert({ user_id: userId, platform: req.platform, persona_id: req.personaId, status: "publishing", text_excerpt: req.title.slice(0, 200) })
    .select("id").single();
  if (error || !row) return { status: 500, body: { error: "기록을 남기지 못해 보내지 않았습니다. 잠시 뒤 다시 시도해 주세요." } };
  const finish = (fields: Record<string, unknown>) => admin.from(PLATFORM_POSTS_TABLE).update({ ...fields, updated_at: new Date().toISOString() }).eq("id", row.id);

  let result: PublishResult;
  let account: string | null = null;
  let photoPath: string | null = null; // 구글 블로그용으로 공개 저장소에 올린 사진(2026-11-24)
  try {
    const photo = await photoBytes(admin, userId, req.photoId);
    if (req.platform === "wordpress") {
      const conn = await loadWordpress(admin, userId);
      if (!conn) throw new PublishError("auth", `워드프레스가 연결돼 있지 않습니다. ${CONNECT_URL} 에서 연결해 주세요.`);
      account = conn.username;
      const deps = { fetchImpl: safeFetchImpl };
      const media = photo ? await uploadMedia(conn, { ...photo, filename: `ai-influencer-${row.id.slice(0, 8)}.${photo.mime.includes("png") ? "png" : "jpg"}` }, deps) : null;
      result = await wpCreate(conn, { title: req.title, html: textToHtml(req.body, media?.url), mode: req.mode, scheduledAt: req.scheduledAt, featuredMediaId: media?.id }, deps);
    } else {
      const { token, account: acc } = await bloggerToken(admin, userId);
      let blogId = (acc.extra as { blog_id?: string }).blog_id;
      account = (acc.extra as { blog_name?: string }).blog_name ?? acc.username ?? null;
      if (!blogId) {
        // 2026-11-23 보완: 고른 블로그가 없고 내 블로그가 하나뿐이면 그 블로그로(여러 개면 고르도록 안내). 저장은 하지 않는다
        const blogs = await listBlogs(token);
        if (blogs.length !== 1) throw new PublishError("bad_request", `올릴 구글 블로그가 정해지지 않았습니다. ${CONNECT_URL} 에서 블로그를 골라 주세요.`);
        blogId = blogs[0].id;
        account = blogs[0].name;
      }
      // 구글 블로그는 사진 올리기 API가 없어 공개 주소 사진만 보인다 → 공개 저장소에 올려 본문 맨 위에 넣는다(2026-11-24 주인님 결정, 발행 글은 1년 보관).
      // 초안은 기록을 남기지 않아 사진을 정리할 수 없으므로 글만 보낸다.
      let photoUrl: string | null = null;
      const path = photo && req.mode !== "draft" ? blogPhotoPath(userId, row.id, photo.mime) : null;
      if (photo && path) {
        const up = await admin.storage.from(INSTA_BUCKET).upload(path, photo.bytes, { contentType: photo.mime, upsert: false });
        if (up.error) throw new PublishError("bad_request", "사진을 올리지 못해 보내지 않았습니다. 잠시 뒤 다시 시도해 주세요.");
        photoPath = path;
        await finish({ media_paths: [photoPath] }); // 먼저 기록해 둬야 실패·확인 필요여도 정리 대상이 된다
        photoUrl = admin.storage.from(INSTA_BUCKET).getPublicUrl(path).data.publicUrl as string;
      }
      result = await bloggerCreate(token, blogId, { title: req.title, html: textToHtml(req.body, photoUrl), mode: req.mode, scheduledAt: req.scheduledAt });
    }
  } catch (e) {
    // 확실한 실패면 올린 사진을 지운다(확인 필요는 글이 올라갔을 수 있어 남기고 30일 정리에 맡긴다)
    if (photoPath && e instanceof PublishError && e.code !== "uncertain") {
      await admin.storage.from(INSTA_BUCKET).remove([photoPath]).catch(() => undefined);
      await finish({ media_paths: [] });
    }
    const message = e instanceof PublishError ? e.message : `${BLOG_NAME[req.platform]}에 올라갔는지 확인하지 못했습니다. 블로그 관리 화면에서 먼저 확인해 주세요.`;
    await finish({ status: "failed", error_message: message.slice(0, 300) });
    return { status: e instanceof PublishError && e.code !== "uncertain" ? 400 : 502, body: { error: message } };
  }

  const status = recordStatusFor(req.mode);
  if (!status) await admin.from(PLATFORM_POSTS_TABLE).delete().eq("id", row.id); // 초안은 표에 상태 값이 없어 남기지 않음
  else await finish({ status, post_url: result.url, external_id: result.remoteId, account_name: account, published_at: status === "published" ? new Date().toISOString() : null, scheduled_at: result.scheduledAt, error_message: null });
  return { status: 200, body: { status: result.status, url: result.url, scheduledAt: result.scheduledAt } };
}
