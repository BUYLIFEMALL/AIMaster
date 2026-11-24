// 2026-11-24 (CC-BLOG-01, IMPROVEMENTS 표 3번): 보관함 「발행완료」 배지를 예약 글이면 「예약 완료 · M.D HH:MM 발행 예정」으로.
// 확장이 예약을 마치면 published_at = 예약 등록 시각, scheduled_at = 네이버가 실제로 발행할 시각이다.
// 예약 시각이 아직 오지 않았을 때만 예약으로 보여 주고, 지나면 원래대로 「발행완료」. 시간은 항상 한국 시간으로 표시한다.
type BadgePost = { status?: string; is_reserved?: boolean; published_at?: string | null; scheduled_at?: string | null };
export type PublishedBadge = { kind: "reserved" | "published"; label: string };

function kstLabel(ms: number): string {
  const d = new Date(ms + 9 * 3600_000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCMonth() + 1}.${d.getUTCDate()} ${hh}:${mm}`;
}

export function publishedBadge(post: BadgePost, now: number): PublishedBadge | null {
  if (post.status !== "published") return null;
  const at = post.scheduled_at ? Date.parse(post.scheduled_at) : NaN;
  const registered = post.published_at ? Date.parse(post.published_at) : NaN;
  if (post.is_reserved && Number.isFinite(at) && at > now && (!Number.isFinite(registered) || at > registered)) {
    return { kind: "reserved", label: `예약 완료 · ${kstLabel(at)} 발행 예정` };
  }
  return { kind: "published", label: "발행완료" };
}
