// 쇼츠·릴스 순수 계산 — 화면·서버 공용(2026-11-23, CC-SNS-01).
export const SHORTS_W = 1080;
export const SHORTS_H = 1920;
export const SHORTS_FPS = 30;
export const SHORTS_MAX_PHOTOS = 10;
/** 임시 저장·업로드 안전선(60초·6Mbps면 약 45MB) */
export const SHORTS_MAX_BYTES = 80 * 1024 * 1024;

export function checkShorts(count: number, seconds: number): string | null {
  if (!Number.isInteger(count) || count < 1 || count > SHORTS_MAX_PHOTOS) return "사진을 1~10장 골라 주세요.";
  const total = count * seconds;
  return total >= 3 && total <= 60 ? null : "영상 길이가 3~60초가 되도록 사진 수나 장당 시간을 바꿔 주세요.";
}

export function photoAt(t: number, count: number, seconds: number): { index: number; p: number } {
  const index = Math.min(count - 1, Math.floor(t / seconds));
  return { index, p: Math.min(1, (t - index * seconds) / seconds) };
}

/** 9:16에 가까우면 꽉 채우고, 아니면 자르지 않는다. 천천히 4%까지 확대 */
export function photoRect(w: number, h: number, p: number) {
  const near = Math.abs(w / h / (SHORTS_W / SHORTS_H) - 1) < 0.1;
  const fit = (near ? Math.max : Math.min)(SHORTS_W / w, SHORTS_H / h) * (1 + 0.04 * p);
  return { x: (SHORTS_W - w * fit) / 2, y: (SHORTS_H - h * fit) / 2, w: w * fit, h: h * fit };
}

export function validReelPath(userId: string, value: unknown): value is string {
  const prefix = `${userId}/influencer-insta/`;
  return typeof value === "string" && value.startsWith(prefix) && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/reel\.mp4$/.test(value.slice(prefix.length));
}

export function checkYoutubeMeta(title: string, description: string): string | null {
  if (!title.trim() || [...title].length > 100) return "유튜브 제목은 1~100자로 적어 주세요.";
  if (/[<>]/.test(title + description)) return "유튜브 제목·설명에는 < > 기호를 쓸 수 없습니다.";
  return new TextEncoder().encode(description).length > 5000 ? "유튜브 설명이 너무 깁니다." : null;
}
