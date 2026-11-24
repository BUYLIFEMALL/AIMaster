// 쓰레드·유튜브 쇼츠·인스타 릴스 게시 기록(표 aif_platform_posts) — 2026-11-23, CC-SNS-01, 주인님 「게시 기록 표 적용·진행해」.
// 이 파일은 순수 함수만(시험에서 바로 불러옴). DB 읽기·쓰기는 platformPostsStore.ts.
import { NO_PERSONA, personaOfPost } from "./personaGroups";

export const PLATFORM_POST_PLATFORMS = ["threads", "youtube", "reels", "wordpress", "blogger"] as const;
export type PlatformPostPlatform = (typeof PLATFORM_POST_PLATFORMS)[number];
export const PLATFORM_POSTS_TABLE = "aif_platform_posts";

/** 영상 스튜디오 「영상 합치기」(회원 PC에서 파일을 골라 합침). 받는 입구는 영상 담당께 요청 */
export const VIDEO_MERGE_URL = "https://ai-video-studio.buylife.xyz/edit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HOSTS: Record<PlatformPostPlatform, RegExp> = {
  threads: /^https:\/\/(www\.)?threads\.(com|net)\//,
  youtube: /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//,
  reels: /^https:\/\/(www\.)?instagram\.com\//,
  wordpress: /^https:\/\//, // 회원 본인 사이트 주소(정해진 도메인 없음)
  blogger: /^https:\/\//, // 회원 블로그 주소(blogspot·개인 도메인)
};
const cut = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const orNull = (v: string) => v || null;

export type PlatformPostInput = {
  platform: unknown; personaId?: unknown; personaName?: unknown; status: unknown; privacy?: unknown;
  text?: unknown; postUrl?: unknown; externalId?: unknown; accountName?: unknown; error?: unknown;
  /** 유튜브 예약 공개 시각(2026-11-24). 올라간 것(published)·비공개로 남기고 공개 예정만 적는다 */
  scheduledAt?: unknown;
};

/** 표에 넣을 한 줄. 허용하지 않는 값은 버리고, 플랫폼·상태가 틀리면 null */
export function buildPlatformPostRow(userId: string, input: PlatformPostInput, now = Date.now()) {
  const platform = PLATFORM_POST_PLATFORMS.find((p) => p === input.platform);
  const status = input.status === "published" || input.status === "failed" ? input.status : null;
  if (!platform || !status || !UUID.test(userId)) return null;
  const url = cut(input.postUrl, 500);
  const privacy = platform === "youtube" && ["private", "unlisted", "public"].includes(input.privacy as string) ? (input.privacy as string) : null;
  return {
    user_id: userId,
    platform,
    persona_id: typeof input.personaId === "string" && UUID.test(input.personaId) ? input.personaId : null,
    persona_name: orNull(cut(input.personaName, 40)),
    status,
    privacy,
    text_excerpt: cut(input.text, 200),
    post_url: HOSTS[platform].test(url) ? url : null,
    external_id: orNull(cut(input.externalId, 100)),
    account_name: orNull(cut(input.accountName, 100)),
    error_message: status === "failed" ? orNull(cut(input.error, 300)) : null,
    published_at: status === "published" ? new Date(now).toISOString() : null,
    scheduled_at: platform === "youtube" && typeof input.scheduledAt === "string" && !Number.isNaN(Date.parse(input.scheduledAt)) ? new Date(input.scheduledAt).toISOString() : null,
  };
}

// 구글 블로그 사진(2026-11-24, 주인님 결정 「공개 저장소 + 발행 1년 보관」, 기준 wp-blogger-auto publishFlow.ts와 같은 규칙).
const DAY_MS = 24 * 60 * 60 * 1000;
const ROW_KEEP_MS = 30 * DAY_MS;
export const BLOG_PHOTO_KEEP_MS = 365 * DAY_MS;

/** 구글 블로그에 넣을 사진의 공개 저장소 경로. 첫 폴더는 회원 번호(용량 집계·소유 확인 기준) */
export function blogPhotoPath(userId: string, rowId: string, mime: string): string | null {
  if (!UUID.test(userId) || !UUID.test(rowId)) return null;
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  return `${userId}/aif-blog/${rowId}.${ext}`;
}

export type PostRetentionRow = { platform: string; status: string; media_paths: string[] | null; created_at: string; published_at: string | null; scheduled_at: string | null };

/** 게시 기록 한 줄을 지울 때가 됐는가. 사진이 걸린 구글 블로그 글은 발행(또는 예약 시각)+1년, 나머지는 예전 그대로 30일(예약·게시 중은 지우지 않음) */
export function postRowExpired(r: PostRetentionRow, now = Date.now()): boolean {
  const at = (v: string | null) => (v ? Date.parse(v) : Number.NaN);
  const created = at(r.created_at);
  if (r.status === "publishing") return false;
  if (r.platform === "blogger" && (r.media_paths?.length ?? 0) > 0) {
    if (r.status === "published" && !Number.isNaN(at(r.published_at))) return at(r.published_at) + BLOG_PHOTO_KEEP_MS <= now;
    if (r.status === "scheduled" && !Number.isNaN(at(r.scheduled_at))) return at(r.scheduled_at) + BLOG_PHOTO_KEEP_MS <= now;
    return !Number.isNaN(created) && created + ROW_KEEP_MS <= now;
  }
  if (r.status === "scheduled") return false;
  return !Number.isNaN(created) && created + ROW_KEEP_MS <= now;
}

/** 유튜브 제목: 해시태그를 빼고 첫 문장, 60자 안에서 단어 단위로 자르고 「…」 */
export function youtubeTitle(text: string, max = 60): string {
  const clean = text.replace(/#[^\s#]+/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const first = /^.+?[.!?](?=\s|$)/.exec(clean)?.[0] ?? clean;
  if (first.length <= max) return first;
  const room = first.slice(0, max - 1);
  const space = room.lastIndexOf(" ");
  return `${(space > max / 2 ? room.slice(0, space) : room).trim()}…`;
}

export type WeekCounts = { instagram: number; threads: number; youtube: number; reels: number; blog: number };
type Row = { platform: string; persona_id: string | null; status: string; published_at: string | null };
type InstaRow = { status: string; published_at: string | null; image_paths?: string[] | null };

/** 최근 7일 게시 완료 수. group: null = 전체, "none" = 페르소나 없음, 그 밖 = 그 페르소나 */
export function weekCounts(rows: readonly Row[], insta: readonly InstaRow[], group: string | null, now = Date.now()): WeekCounts {
  const from = now - 7 * 86_400_000;
  const recent = (status: string, at: string | null) => status === "published" && !!at && Date.parse(at) >= from && Date.parse(at) <= now;
  const mine = (id: string | null | undefined) => group === null || (id || NO_PERSONA) === group;
  const out: WeekCounts = { instagram: 0, threads: 0, youtube: 0, reels: 0, blog: 0 };
  for (const r of rows) {
    if (!recent(r.status, r.published_at) || !mine(r.persona_id)) continue;
    const key = r.platform === "wordpress" || r.platform === "blogger" ? "blog" : r.platform; // 2026-11-23 블로그 두 곳은 한 칸
    if (key in out) out[key as keyof WeekCounts]++;
  }
  for (const r of insta) if (recent(r.status, r.published_at) && mine(personaOfPost(r.image_paths))) out.instagram++;
  return out;
}

/** 30일 정리: 예외 회원이 아니라고 확인된 경우에만 */
export function shouldCleanup(exempt: "exempt" | "not_exempt" | "unknown"): boolean {
  return exempt === "not_exempt";
}

/** 갤러리에서 고른 페르소나의 완성 AI 영상(원본 사진의 페르소나로 묶음). group: null = 전체, "none" = 페르소나 없음 */
export function videosForGroup<V extends { state: string; url?: string; photoId?: string }>(
  videos: readonly V[],
  items: readonly { id: string; config?: { personaId?: string } }[],
  group: string | null,
): V[] {
  const personaOf = new Map(items.map((i) => [i.id, i.config?.personaId]));
  return videos.filter((v) => v.state === "done" && !!v.url && (group === null || ((v.photoId && personaOf.get(v.photoId)) || NO_PERSONA) === group));
}
