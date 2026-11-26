// 콘텐츠 생성 글에 붙이는 이미지·영상(혼합 캐러셀) 공용 규칙 (v1.59). 화면과 서버가 함께 읽으므로 "server-only"가 아니다.
// threads-affiliate-poster의 미디어 방식(최대 20개 혼합, 영상 1GB, 30일 보관 후 자동 삭제, 수동 삭제)을 옮겼다.

export type PostMedia = { url: string; type: "IMAGE" | "VIDEO"; size?: number };

// v2.19(2026-10-23): 전용 공개 버킷. 함께 쓰던 ai-image-generations가 2026-10-21 비공개로 바뀌어(AI 이미지 자동화 v1.23)
// 공개 주소가 깨지고 Threads가 사진을 못 가져가게 돼 옮겼다(주인님 결정). 회원별 폴더(첫 폴더 = 회원 id)만 올리기·삭제할 수 있다.
export const MEDIA_BUCKET = "threads-content-ops-media";
/** 옛 버킷 — 30일 정리만 계속 한다(이 프로그램 폴더 `<회원id>/threads-content-ops/` 안에서만). */
export const LEGACY_MEDIA_BUCKET = "ai-image-generations";
export const MEDIA_FOLDER = "threads-content-ops";
export const MAX_MEDIA = 20; // Threads 캐러셀 상한
export const MAX_VIDEO_BYTES = 1024 * 1024 * 1024; // Threads 공식 제한: 1GB, 최대 5분, MP4/MOV
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // Threads 공식 제한: JPEG/PNG 8MB
export const MEDIA_RETENTION_DAYS = 30;
export const SUPPORTED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png"] as const;

export type ImageUploadCandidate = { name: string; type: string; size: number };
export type ImageUploadRejectionCode = "unsupported_type" | "oversize" | "limit_exceeded";
export type ImageUploadRejection = {
  name: string;
  size: number;
  code: ImageUploadRejectionCode;
  message: string;
};

const VIDEO_EXT = /\.(mp4|mov)(\?.*)?$/i;
const IMAGE_EXT = /\.(jpe?g|png)(\?.*)?$/i;

export const isVideoUrl = (url: string) => VIDEO_EXT.test(url);
export const isSupportedMediaUrl = (url: string) => VIDEO_EXT.test(url) || IMAGE_EXT.test(url);
export const mediaTypeOf = (url: string): "IMAGE" | "VIDEO" => (isVideoUrl(url) ? "VIDEO" : "IMAGE");

export function formatMediaSize(bytes?: number): string | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

export function imageExtensionForFile(file: { name: string; type: string }): "jpg" | "png" {
  if (file.type === "image/png") return "png";
  if (file.type === "image/jpeg") return "jpg";
  return /\.png$/i.test(file.name) ? "png" : "jpg";
}

/** 다중 이미지 업로드 전 형식(JPEG/PNG)·용량(8MB)·최대 개수(20개)를 분류한다. */
export function partitionImageUploadFiles<T extends ImageUploadCandidate>(
  files: readonly T[],
  currentCount: number,
  maxCount = MAX_MEDIA,
): { accepted: T[]; rejected: ImageUploadRejection[] } {
  const accepted: T[] = [];
  const rejected: ImageUploadRejection[] = [];
  const safeCurrent = Math.max(0, Math.floor(currentCount));
  let remaining = Math.max(0, maxCount - safeCurrent);

  for (const file of files) {
    const typeOk = (SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)
      || (!file.type && IMAGE_EXT.test(file.name));
    if (!typeOk) {
      rejected.push({
        name: file.name,
        size: file.size,
        code: "unsupported_type",
        message: "Threads는 JPEG·PNG 이미지만 올릴 수 있습니다(webp·gif 등 불가).",
      });
      continue;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      const sizeLabel = formatMediaSize(file.size) ?? "8MB 초과";
      rejected.push({
        name: file.name,
        size: file.size,
        code: "oversize",
        message: `이미지 용량이 8MB를 초과했습니다 (${sizeLabel} / 최대 8MB).`,
      });
      continue;
    }
    if (remaining <= 0) {
      rejected.push({
        name: file.name,
        size: file.size,
        code: "limit_exceeded",
        message: `미디어는 최대 ${maxCount}개까지 첨부할 수 있어 제외되었습니다.`,
      });
      continue;
    }
    accepted.push(file);
    remaining -= 1;
  }

  return { accepted, rejected };
}

/** 회원 전용 저장 경로(첫 폴더가 회원 id). kind: ai = AI 생성, up = PC 업로드. */
export const memberMediaFolder = (userId: string, kind: "ai" | "up") => `${userId}/${MEDIA_FOLDER}/${kind}`;

/** 이 프로그램이 만든 회원 본인 파일의 공개 주소에서 저장 경로를 꺼낸다. 다른 회원·다른 버킷·외부 주소면 null. */
export function ownedMediaPath(url: string, userId: string, supabaseUrl: string | undefined): string | null {
  if (!supabaseUrl) return null;
  const prefix = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${MEDIA_BUCKET}/`;
  if (!url.startsWith(prefix)) return null;
  const path = decodeURIComponent(url.slice(prefix.length).split("?")[0]);
  if (path.includes("..") || !path.startsWith(`${userId}/${MEDIA_FOLDER}/`)) return null;
  return path;
}

/** 저장된 미디어 목록을 검증한다: 형식·개수·본인 파일·지원 형식·중복. 직접 발행과 예약 발행 실행기가 같이 쓴다. */
export function sanitizeMedia(userId: string, raw: unknown): PostMedia[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error("미디어 목록 형식이 올바르지 않습니다.");
  if (raw.length > MAX_MEDIA) throw new Error(`미디어는 최대 ${MAX_MEDIA}개까지 붙일 수 있습니다.`);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const seen = new Set<string>();
  return raw.map((item) => {
    const url = typeof (item as PostMedia)?.url === "string" ? (item as PostMedia).url : "";
    if (!url || !ownedMediaPath(url, userId, supabaseUrl)) throw new Error("내 계정에서 올린 이미지·영상만 붙일 수 있습니다. 미디어를 다시 올려 주세요.");
    if (!isSupportedMediaUrl(url)) throw new Error("Threads는 JPEG·PNG 이미지와 MP4·MOV 영상만 올릴 수 있습니다.");
    if (seen.has(url)) throw new Error("같은 미디어가 두 번 들어 있습니다.");
    seen.add(url);
    const type = mediaTypeOf(url);
    const size = Number((item as PostMedia).size);
    return { url, type, ...(Number.isFinite(size) && size > 0 ? { size: Math.round(size) } : {}) } as PostMedia;
  });
}
