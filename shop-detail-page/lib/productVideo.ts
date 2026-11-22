// 상품에 붙이는 쇼츠(유튜브) 참조 — 받는 쪽(상세페이지)의 검사와 저장 순서. MOV-20261119-01 (2026-11-20).
// 브라우저·DB에 기대지 않는 순수 함수만 둔다(tests/productVideo.test.mjs). DB 연결은 lib/productVideoStore.ts(서버 전용).
//
// 여기서 다루는 값은 **회원이 자기 상품에 적어 두는 영상 참조**다. 그 영상이 그 회원의 것인지, 지금 공개 상태인지는
// 보증하지 않는다(보내는 쪽 기록은 회원이 고칠 수 있다 — 2026-11-20 맥미니 검수). 2026-11-22 계약 A6 확정에 따라
// 받는 화면(/products/video-inbox)·붙이기 서버 동작(lib/actions/productVideos.ts)·상품 화면 목록을 붙였다(아래 pickProjectVideo·videoDisplay).
// 어떤 길이든 서버는 attachVideo 한 곳을 지나고, 거기서 다시 검사하고 본인 상품인지 확인한 뒤에만 저장한다.

export const VIDEO_TITLE_MAX = 100;
/** 남의 상품·없는 상품을 구분해 알려 주지 않는다(상품 번호가 있는지 떠볼 수 없게) */
export const NOT_OWN_PRODUCT = "본인 상품이 아닙니다. 상세페이지에 로그인한 계정을 확인해 주세요.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const PRIVACY = ["public", "unlisted", "private"] as const;
export type VideoPrivacy = (typeof PRIVACY)[number];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
export const isVideoId = (v: unknown): v is string => typeof v === "string" && VIDEO_ID.test(v);
const cleanText = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** 시각 글자를 표준 형식으로. 없으면 null, 형식이 틀리면 undefined */
function isoOrNull(v: unknown): string | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || v.length > 40) return undefined;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
}

// ── 받은 영상 정보 검사 ────────────────────────────────────────────────────────
export interface VideoInput {
  productId: string;
  videoId: string;
  title: string;
  privacy: VideoPrivacy;
  publishAt: string | null;
  uploadedAt: string | null;
  sourceItemId: string | null;
}

/**
 * 영상 정보 한 건({productId, sourceItemId?, video:{videoId, title, privacy, publishAt, uploadedAt}})을 검사해 저장할 모양으로 만든다.
 * **서버가 부른다** — 보내는 쪽·브라우저에서 이미 검사했다는 사실은 믿지 않는다. 받은 값에 주소(url)가 있어도 읽지 않는다.
 */
export function checkVideoInput(raw: unknown): { input: VideoInput } | { error: string } {
  if (!isRecord(raw)) return { error: "영상 정보가 올바르지 않습니다." };
  if (!isUuid(raw.productId)) return { error: "상품 번호가 올바르지 않습니다." };
  const video = isRecord(raw.video) ? raw.video : raw;
  if (!isVideoId(video.videoId)) return { error: "영상 번호가 올바르지 않습니다." };
  if (typeof video.privacy !== "string" || !(PRIVACY as readonly string[]).includes(video.privacy)) return { error: "공개 범위가 올바르지 않습니다." };
  const publishAt = isoOrNull(video.publishAt);
  const uploadedAt = isoOrNull(video.uploadedAt);
  if (publishAt === undefined || uploadedAt === undefined) return { error: "시각 형식이 올바르지 않습니다." };
  // 예약 시각은 비공개(예약 공개)일 때만 뜻이 있다. 공개·일부 공개인데 예약 시각이 붙은 값은 앞뒤가 맞지 않아 받지 않는다
  // (시각이 과거든 미래든 같다 — DB 제약 shop_product_videos_schedule_needs_private 와 같은 규칙).
  if (video.privacy !== "private" && publishAt) return { error: "공개 범위와 예약 시각이 맞지 않습니다. 예약 시각은 예약 공개(비공개) 영상에만 붙습니다." };
  if (video.privacy === "private" && !publishAt) return { error: "비공개 영상은 상품 화면에 붙일 수 없습니다. 예약 공개를 걸었거나 공개·일부 공개인 영상만 붙일 수 있습니다." };
  return {
    input: {
      productId: raw.productId.toLowerCase(),
      videoId: video.videoId,
      title: cleanText(video.title, VIDEO_TITLE_MAX),
      privacy: video.privacy as VideoPrivacy,
      publishAt,
      uploadedAt,
      sourceItemId: isUuid(raw.sourceItemId) ? raw.sourceItemId.toLowerCase() : null,
    },
  };
}

// ── 서버: 소유 확인 뒤 저장 ────────────────────────────────────────────────────
export interface VideoStore {
  /** 로그인 회원의 상품이면 표시용 이름, 아니면(없거나 남의 상품) null */
  ownProductLabel(userId: string, productId: string): Promise<string | null>;
  /** 한 줄 넣기. 같은 상품·같은 영상이 이미 있으면 "duplicate", DB 권한 정책이 막으면 "denied" */
  insert(userId: string, input: VideoInput): Promise<"inserted" | "duplicate" | "denied" | { error: string }>;
}

export interface AttachResult { ok: boolean; duplicate: boolean; error: string; productLabel?: string }

/**
 * 붙이기의 서버 쪽 순서: 다시 검사 → 본인 상품 확인 → 저장. 본인 상품이 아니면 저장을 시도하지 않는다.
 * 중복이면 기존 값을 그대로 두고 성공(duplicate)으로 답한다. DB 오류 원문은 밖으로 내보내지 않는다.
 */
export async function attachVideo(store: VideoStore, userId: string, raw: unknown): Promise<AttachResult> {
  const fail = (error: string): AttachResult => ({ ok: false, duplicate: false, error });
  if (!isUuid(userId)) return fail("로그인이 필요합니다.");
  const checked = checkVideoInput(raw);
  if ("error" in checked) return fail(checked.error);
  const label = await store.ownProductLabel(userId, checked.input.productId);
  if (label === null) return fail(NOT_OWN_PRODUCT);
  const saved = await store.insert(userId, checked.input);
  if (saved === "denied") return fail(NOT_OWN_PRODUCT);
  if (typeof saved === "object") return fail("저장하지 못했습니다. 잠시 뒤 다시 보내 주세요.");
  return { ok: true, duplicate: saved === "duplicate", error: "", productLabel: label };
}

// ── 원스톱 프로젝트 행에서 붙일 값 꺼내기 — 계약 A6 3-2의 2·4·5·6번 (2026-11-22 받는 화면) ──
// 받는 화면(GET)과 「붙이기」(POST)가 같은 함수를 쓴다. 값은 **회원 세션으로 다시 읽은 원스톱 행**에서만 꺼내고,
// 주소로 들어온 값은 항목 번호(item)·영상 번호(video) 두 개만 쓴다. 유튜브는 조회하지 않는다(계약 3-8 가안).

/** 원스톱이 상세페이지에서 넘어온 상품에 적는 출처 값(lib/shortsLink.ts FROM, 원스톱 productInbox.ts DETAIL_PAGE_FROM과 같아야 함) */
export const DETAIL_PAGE_FROM = "AI 상세페이지 자동화";
export const INBOX_BAD_URL = "주소가 올바르지 않습니다.";
/** 남의 항목·없는 항목·지운 항목·기록에 없는 영상을 구분하지 않는다 */
export const INBOX_NOT_FOUND = "영상을 찾을 수 없습니다.";
export const INBOX_NOT_DETAIL = "상세페이지에서 만든 쇼츠가 아닙니다.";
export const INBOX_TITLE_TOO_LONG = "영상 제목이 100자를 넘어 붙일 수 없습니다.";
/** 확인 카드 문구(계약 3-8) */
export const INBOX_CONFIRM_NOTE = "원스톱에 저장된 업로드 기록 기준입니다. 유튜브의 현재 공개 상태는 확인하지 않았습니다.";
/** 상품 화면 목록 문구(계약 3-8 A6 — 출처를 단정하지 않음) */
export const PRODUCT_VIDEOS_NOTE = "상품에 붙인 유튜브 영상 기록입니다. 유튜브의 현재 상태는 확인하지 않았으며, 유튜브에서 예약을 바꾸거나 영상을 지워도 여기 기록은 바뀌지 않습니다.";

/** 주소의 item·video 형식만 본다(계약 3-2의 2번) */
export function checkInboxQuery(item: unknown, video: unknown): { item: string; video: string } | { error: string } {
  if (!isUuid(item) || !isVideoId(video)) return { error: INBOX_BAD_URL };
  return { item: item.toLowerCase(), video };
}

/** attachVideo에 넘길 값 모양(checkVideoInput이 읽는 형태) */
export interface ProjectVideoRaw {
  productId: string;
  sourceItemId: string;
  video: { videoId: string; title: unknown; privacy: unknown; publishAt: unknown; uploadedAt: unknown };
}

/**
 * 원스톱 프로젝트 행의 data에서 그 영상의 업로드 기록과 상품 번호를 꺼낸다(계약 3-2의 4·5·6번).
 * 업로드 기록의 주소(url)·채널은 읽지 않는다 — 주소는 영상 번호로 다시 만든다(shortsUrl).
 */
export function pickProjectVideo(itemId: string, data: unknown, videoId: string): { raw: ProjectVideoRaw; input: VideoInput } | { error: string } {
  if (!isRecord(data) || !Array.isArray(data.youtube)) return { error: INBOX_NOT_FOUND };
  const up: unknown = data.youtube.find((u) => isRecord(u) && u.videoId === videoId);
  if (!isRecord(up)) return { error: INBOX_NOT_FOUND };
  const p = data.product;
  if (!isRecord(p) || p.from !== DETAIL_PAGE_FROM || !isUuid(p.id)) return { error: INBOX_NOT_DETAIL };
  // 유튜브 제목 한도(100자)를 넘는 기록은 자르지 않고 거절한다 — 잘린 제목이 원래 기록처럼 남지 않게
  if (typeof up.title === "string" && Array.from(up.title).length > VIDEO_TITLE_MAX) return { error: INBOX_TITLE_TOO_LONG };
  const raw: ProjectVideoRaw = {
    productId: p.id,
    sourceItemId: itemId,
    video: { videoId, title: up.title, privacy: up.privacy, publishAt: up.publishAt ?? null, uploadedAt: up.uploadedAt ?? null },
  };
  const checked = checkVideoInput(raw);
  if ("error" in checked) return checked;
  return { raw, input: checked.input };
}

// ── 상품 화면 표시 ─────────────────────────────────────────────────────────────
export const shortsUrl = (videoId: string) => `https://www.youtube.com/shorts/${videoId}`;

/** 한국 시각 「12월 1일 9시」(분이 있으면 「9시 30분」) */
export function kstLabel(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t + 9 * 3600_000);
  const min = d.getUTCMinutes();
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${d.getUTCHours()}시${min ? ` ${min}분` : ""}`;
}

/**
 * 붙은 영상 한 줄의 표시(계약 3-6): 공개·일부 공개는 링크, 예약 공개는 시각 전이면 「공개 예정」 글만(링크 숨김),
 * 시각이 지나면 「예약 시각 지남 — 유튜브에서 확인」과 링크. 그 밖의 값은 링크 없이 둔다.
 */
export function videoDisplay(row: { video_id: string; privacy: string; publish_at: string | null }, now = Date.now()): { url: string | null; note: string } {
  const url = isVideoId(row.video_id) ? shortsUrl(row.video_id) : null;
  if (row.privacy === "public") return { url, note: "공개" };
  if (row.privacy === "unlisted") return { url, note: "일부 공개" };
  if (row.privacy === "private" && row.publish_at) {
    const at = Date.parse(row.publish_at);
    if (Number.isFinite(at) && at > now) return { url: null, note: `${kstLabel(row.publish_at)} 공개 예정(KST)` };
    if (Number.isFinite(at)) return { url, note: "예약 시각 지남 — 유튜브에서 확인" };
  }
  return { url: null, note: "공개 범위 확인 필요" };
}
