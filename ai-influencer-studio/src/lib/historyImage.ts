// 히스토리에 보낼 원본 판정 — 2026-11-23, CC-SNS-01, 주인님 「원본 그대로 저장되게 하고 싶은데」.
// 줄이거나 다시 압축하지 않는다. 상한은 서버(historyStore.ts MAX_IMAGE_BYTES)와 같고, 시험이 두 값을 대조한다.

/** 요청 본문 4.5MB 한도 안(base64로 약 4.2MB) */
export const HISTORY_ORIGINAL_MAX_BYTES = 3 * 1024 * 1024;

/** 그대로 저장할 수 있는 data URL이면 그 글자 그대로, 아니면 null(부르는 쪽이 사본을 만든다) */
export function originalForHistory(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const m = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src);
  if (!m || m[1].length % 4 !== 0) return null;
  const pad = m[1].endsWith("==") ? 2 : m[1].endsWith("=") ? 1 : 0;
  return (m[1].length / 4) * 3 - pad <= HISTORY_ORIGINAL_MAX_BYTES ? src : null;
}

/** 히스토리에서 다시 받을 때의 상한(생성 원본 상한과 같다) */
export const HISTORY_LOAD_MAX_BYTES = 40 * 1024 * 1024;
const HISTORY_SIGN_PREFIX = "/storage/v1/object/sign/aif-history/";

/** 우리 프로젝트 히스토리 버킷의 서명 주소면 그 경로(토큰 제외), 아니면 null */
export function historyObjectPath(src: unknown, origin: string): string | null {
  if (typeof src !== "string" || !origin) return null;
  try {
    const u = new URL(src);
    return u.origin === new URL(origin).origin && u.pathname.startsWith(HISTORY_SIGN_PREFIX) ? u.pathname : null;
  } catch {
    return null;
  }
}

/**
 * 히스토리 사진을 받는다(보정·내려받기). 서명 주소(1시간)가 만료됐으면 내 목록(/api/history)에서 같은 파일의 새 주소로 한 번 더.
 * 우리 히스토리 주소가 아니면 요청하지 않는다.
 */
export async function loadHistoryImage(
  src: string,
  opts: { origin?: string; fetchImpl?: typeof fetch } = {},
): Promise<Blob | null> {
  const origin = opts.origin ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const get = opts.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const path = historyObjectPath(src, origin);
  if (!path) return null;
  const load = async (url: string) => {
    try {
      const res = await get(url);
      if (!res.ok) return null;
      const blob = await res.blob();
      return /^image\/(png|jpeg|webp)$/.test(blob.type) && blob.size <= HISTORY_LOAD_MAX_BYTES ? blob : null;
    } catch {
      return null;
    }
  };
  const first = await load(src);
  if (first) return first;
  try {
    const res = await get("/api/history", { cache: "no-store" });
    if (!res.ok) return null;
    const items = ((await res.json()) as { items?: { imageUrl?: unknown }[] }).items ?? [];
    const fresh = items.find((i) => historyObjectPath(i.imageUrl, origin) === path)?.imageUrl;
    return typeof fresh === "string" ? await load(fresh) : null;
  } catch {
    return null;
  }
}

/** 생성 전에 비어 있어야 하는 용량(화질별 보수값) — 서버 검사와 화면 안내가 같이 쓴다 */
export const RESERVE_BYTES = { "1K": 6 * 1024 * 1024, "2K": 12 * 1024 * 1024, "4K": 40 * 1024 * 1024 } as const;

/** 큰 화질을 골랐을 때의 안내. 1K·모르는 값은 빈 글 */
export function storageNeedLabel(quality: unknown): string {
  if (quality !== "2K" && quality !== "4K") return "";
  return `${quality}는 생성 전에 저장공간이 ${RESERVE_BYTES[quality] / 1024 / 1024}MB 이상 남아 있어야 합니다.`;
}
