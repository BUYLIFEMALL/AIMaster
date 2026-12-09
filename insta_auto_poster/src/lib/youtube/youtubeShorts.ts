import "server-only";
import { YouTubeDataError, youtubeRequest } from "./youtubeData";

// 원본: threads-content-ops/lib/youtubeShorts.ts (쇼츠 검색·떡상 지표).
// 떡상 콘텐츠 수집의 "유튜브 쇼츠 검색" (v1.37). `shorts-viral-studio`의 검색·지표 계산을 옮겼다.
// 회원 본인의 YouTube Data API 키만 쓴다. 검색 1회 = 약 102유닛(search 100 + videos 1 + channels 1).

export type ShortsOrder = "relevance" | "viewCount" | "date";
export type ShortsGrade = "초대박" | "대박" | "떡상" | "양호" | "보통" | "판정불가";

export type ShortVideo = {
  id: string;
  title: string;
  channelName: string;
  thumbnail: string;
  publishedAt: string;
  durationSec: number;
  views: number;
  likes: number;
  comments: number;
  subs: number | null;
  vsRatio: number | null;
  viewsPerDay: number;
  outlier: number;
  engRate: number;
  viralScore: number;
  grade: ShortsGrade;
};

export class YouTubeSearchError extends Error {
  constructor(message: string, readonly invalidKey: boolean, readonly status: number) {
    super(message);
  }
}

// v1.99(2026-10-17): YouTube 읽기 호출은 공용 기준 코드 youtube-data-client(./youtubeData — 기준은 youtube-channel-consultant)로 위임한다.
// 15초 시간 제한·일시 오류 1회 재시도·키 가리기·한도/분당 제한·키 사용 제한 구분 안내. 오류는 이 프로그램 형식(YouTubeSearchError)으로 바꿔 던진다.
async function ytFetch<T>(path: string, params: Record<string, string>, apiKey: string): Promise<T> {
  try {
    return (await youtubeRequest(path, params, apiKey)) as T;
  } catch (error) {
    if (error instanceof YouTubeDataError) throw new YouTubeSearchError(error.message, error.keyProblem, error.status);
    throw error;
  }
}

function parseDuration(value: string | undefined): number {
  const match = value?.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

function gradeOf(vsRatio: number | null): ShortsGrade {
  if (vsRatio === null) return "판정불가";
  if (vsRatio >= 10) return "초대박";
  if (vsRatio >= 5) return "대박";
  if (vsRatio >= 3) return "떡상";
  if (vsRatio >= 1) return "양호";
  return "보통";
}

type RawVideo = {
  id: string;
  snippet: { title: string; channelId: string; channelTitle: string; publishedAt: string; thumbnails?: { medium?: { url: string }; default?: { url: string } } };
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  contentDetails?: { duration?: string };
};
type RawChannel = { id: string; statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean } };

function buildShortVideo(video: RawVideo, channel: RawChannel | undefined, now: Date): ShortVideo {
  const stats = video.statistics ?? {};
  const channelStats = channel?.statistics;
  const views = Number(stats.viewCount || 0);
  const likes = Number(stats.likeCount || 0);
  const comments = Number(stats.commentCount || 0);

  const subsHidden = !channelStats || channelStats.hiddenSubscriberCount === true;
  const subsNumber = Number(channelStats?.subscriberCount || 0);
  const subs = subsHidden || subsNumber <= 0 ? null : subsNumber;
  const vsRatio = subs ? views / subs : null;

  const channelAverage = Number(channelStats?.viewCount || 0) / Math.max(Number(channelStats?.videoCount || 1), 1);
  const outlier = channelAverage > 0 ? views / channelAverage : 1;
  const hours = Math.max((now.getTime() - new Date(video.snippet.publishedAt).getTime()) / 3_600_000, 1);
  const viewsPerDay = (views / hours) * 24;
  const engRate = views > 0 ? ((likes + comments) / views) * 100 : 0;

  const viralScore = Math.round(
    Math.min(outlier / 10, 1) * 100 * 0.3
    + Math.min((vsRatio ?? 0) / 5, 1) * 100 * 0.25
    + Math.min(viewsPerDay / 100_000, 1) * 100 * 0.2
    + Math.min(engRate / 10, 1) * 100 * 0.15
    + Math.max(100 - (hours / 24) * 2, 0) * 0.1,
  );

  return {
    id: video.id,
    title: video.snippet.title,
    channelName: video.snippet.channelTitle,
    thumbnail: video.snippet.thumbnails?.medium?.url || video.snippet.thumbnails?.default?.url || "",
    publishedAt: video.snippet.publishedAt,
    durationSec: parseDuration(video.contentDetails?.duration),
    views, likes, comments, subs, vsRatio, viewsPerDay, outlier, engRate, viralScore,
    grade: gradeOf(vsRatio),
  };
}

/** 검색 → 영상 상세 → 채널 상세 순으로 조회해 조회수·구독자 실측값으로 떡상 지표를 계산한다. 가짜 값은 만들지 않는다. */
export async function searchYoutubeShorts(
  input: { query: string; dateFrom?: string; dateTo?: string; order: ShortsOrder },
  apiKey: string,
): Promise<ShortVideo[]> {
  const query: Record<string, string> = {
    part: "snippet", type: "video", q: input.query, maxResults: "50", order: input.order,
    videoDuration: "short", regionCode: "KR", relevanceLanguage: "ko",
  };
  if (input.dateFrom) query.publishedAfter = new Date(`${input.dateFrom}T00:00:00+09:00`).toISOString();
  if (input.dateTo) query.publishedBefore = new Date(`${input.dateTo}T23:59:59.999+09:00`).toISOString();

  const search = await ytFetch<{ items?: { id?: { videoId?: string } }[] }>("search", query, apiKey);
  const ids = (search.items ?? []).map((item) => item.id?.videoId).filter((id): id is string => Boolean(id));
  if (!ids.length) return [];

  const videos = await ytFetch<{ items?: RawVideo[] }>("videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") }, apiKey);
  const items = videos.items ?? [];
  const channelIds = [...new Set(items.map((video) => video.snippet.channelId))];
  const channels = channelIds.length
    ? await ytFetch<{ items?: RawChannel[] }>("channels", { part: "statistics", id: channelIds.join(",") }, apiKey)
    : { items: [] };
  const channelMap = new Map((channels.items ?? []).map((channel) => [channel.id, channel]));
  const now = new Date();
  return items.map((video) => buildShortVideo(video, channelMap.get(video.snippet.channelId), now));
}
