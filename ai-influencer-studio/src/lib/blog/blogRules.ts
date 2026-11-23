// AI 인플루언서 → 워드프레스·구글 블로그 올리기 규칙(순수) — 2026-11-23, SNS 담당 CC-SNS-01.
// 블로그 핵심 지침: 웹에서 완성한 글을, 회원이 고른 방식(발행 전까지=초안 / 바로 발행 / 예약)으로만 공식 API로 올린다. 재시도 0.
import { checkScheduledAt, PublishError, type PublishMode } from "./publish/types";

export type BlogPlatform = "wordpress" | "blogger";
export const BLOG_PLATFORMS: readonly BlogPlatform[] = ["wordpress", "blogger"];
export const BLOG_NAME: Record<BlogPlatform, string> = { wordpress: "워드프레스", blogger: "구글 블로그" };
const MODES: readonly PublishMode[] = ["draft", "publish", "schedule"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const BUSY_MS = 5 * 60_000;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 글(빈 줄 = 문단, 줄바꿈 = <br />)을 HTML로. 이미지는 따옴표 없는 https 주소만 맨 위에 */
export function textToHtml(body: string, imageUrl?: string | null): string {
  const paras = body.replace(/\r/g, "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, "<br />")}</p>`);
  const img = imageUrl && /^https:\/\/[^\s"'<>]+$/.test(imageUrl) ? [`<p><img src="${imageUrl}" alt="" /></p>`] : [];
  return [...img, ...paras].join("\n");
}

export type BlogRequest = { platform: BlogPlatform; mode: PublishMode; title: string; body: string; scheduledAt?: string; photoId: string | null; personaId: string | null };

export function parseBlogRequest(raw: unknown, now = Date.now()): { ok: true; value: BlogRequest } | { ok: false; error: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const platform = BLOG_PLATFORMS.find((p) => p === b.platform);
  if (!platform) return { ok: false, error: "올릴 곳(워드프레스·구글 블로그)을 골라 주세요." };
  const mode = MODES.find((m) => m === b.mode);
  if (!mode) return { ok: false, error: "발행 방식(초안·바로 발행·예약)을 골라 주세요." };
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 200) : "";
  const body = typeof b.body === "string" ? b.body.trim().slice(0, 30_000) : "";
  if (!title || !body) return { ok: false, error: "블로그 제목과 본문이 필요합니다. 먼저 「쓰레드·블로그·유튜브 글 만들기」를 눌러 주세요." };
  let scheduledAt: string | undefined;
  if (mode === "schedule") {
    try {
      scheduledAt = checkScheduledAt(typeof b.scheduledAt === "string" ? b.scheduledAt : undefined, now);
    } catch (e) {
      return { ok: false, error: e instanceof PublishError ? e.message : "예약 시각이 올바르지 않습니다." };
    }
  }
  const id = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);
  return { ok: true, value: { platform, mode, title, body, scheduledAt, photoId: id(b.photoId), personaId: id(b.personaId) } };
}

/** 게시 기록 표에 남길 상태(초안은 표에 상태 값이 없어 남기지 않음) */
export function recordStatusFor(mode: PublishMode): "published" | "scheduled" | null {
  return mode === "publish" ? "published" : mode === "schedule" ? "scheduled" : null;
}

/** 같은 곳에 최근 5분 안에 「게시 중」 줄이 있으면 새로 보내지 않는다(두 번 누름·동시 요청 방지) */
export function isBusy(publishing: readonly { created_at: string }[], now = Date.now()): boolean {
  return publishing.some((r) => now - Date.parse(r.created_at) < BUSY_MS);
}
