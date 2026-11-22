// MOV-20261119-01 (계약 A6 3-1·3-4, .ai/results/MOV-20261119-01-RECEIVER-CONTRACT-CC-MOVIE-01.md):
// 상세페이지에서 넘어온 상품 쇼츠를 유튜브에 올린 뒤, 그 업로드 기록 한 줄을 「AI 상세페이지 자동화」 상품 화면에 붙이는 일반 링크.
// - 원스톱은 서버 호출 없이 링크만 연다(교차 출처 격리 COOP와 무관). 진짜 검사는 받는 쪽 서버가 회원 세션으로 이 프로젝트 행을 다시 읽어 한다(계약 3-2).
// - 여기 조건은 버튼을 보여 줄지만 정하는 보조 장치다.
// - 받는 화면(/products/video-inbox)이 상세페이지에 배포되기 전까지 PRODUCT_INBOX_ENABLED=false로 버튼을 숨긴다(배포돼도 죽은 링크 없음).

/** 받는 화면이 상세페이지에 배포됨(2026-11-22 shop-detail-page-ouugrcorl Ready) — 버튼 표시 */
export const PRODUCT_INBOX_ENABLED = true;
export const PRODUCT_INBOX_URL = "https://shop-detail-page.buylife.xyz/products/video-inbox";
/** 상세페이지 넘기기의 출처 값(shop-detail-page/lib/shortsLink.ts FROM과 같아야 함) */
export const DETAIL_PAGE_FROM = "AI 상세페이지 자동화";
export const PRIVATE_NOTICE = "비공개 영상은 상품 화면에 붙일 수 없습니다.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

type Upload = { videoId: string; privacy: "private" | "unlisted" | "public"; publishAt?: string | null };
type Product = { id?: string; from?: string } | null | undefined;

export type ProductInboxAction = { kind: "link"; url: string } | { kind: "notice"; text: string } | null;

/** 업로드 기록 한 줄에 붙일 것: 링크 / 안내 글 / 없음(상세페이지 상품 쇼츠가 아니거나 값이 맞지 않음) */
export function productInboxAction(projectId: string | null | undefined, product: Product, upload: Upload, enabled = PRODUCT_INBOX_ENABLED): ProductInboxAction {
  if (!enabled) return null;
  if (!projectId || !UUID.test(projectId)) return null;
  if (!product || product.from !== DETAIL_PAGE_FROM || !product.id || !UUID.test(product.id)) return null;
  if (!VIDEO_ID.test(upload.videoId)) return null;
  const scheduled = upload.privacy === "private" && !!upload.publishAt && !Number.isNaN(Date.parse(upload.publishAt));
  if (upload.privacy === "private" && !scheduled) return { kind: "notice", text: PRIVATE_NOTICE };
  if (upload.privacy !== "public" && upload.privacy !== "unlisted" && !scheduled) return null;
  const q = new URLSearchParams({ item: projectId, video: upload.videoId });
  return { kind: "link", url: `${PRODUCT_INBOX_URL}?${q.toString()}` };
}
