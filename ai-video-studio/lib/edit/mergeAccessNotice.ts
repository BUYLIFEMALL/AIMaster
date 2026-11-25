// 영상 합치기 이용권 안내(2026-11-25, Master msg_ee02fd6dbe84 A안, CC-MOVIE-01).
// 다른 프로그램(AI 인플루언서 등)의 「영상 합치기로 보내기」로 /edit?asset= 에 들어왔는데 이용권만 없는 회원은
// 메인 상품 화면 대신 영상 스튜디오 안의 고정 안내(/merge-access)로 보낸다.
// 로그인·핸드폰·정지·프로그램 없음·허용 흐름은 그대로 두고, 판정 사유가 정확히 "none"일 때만 적용한다.
// 새 주소에는 자산 번호·회원 정보·돌아갈 주소를 싣지 않는다.

export const MERGE_ACCESS_PATH = "/merge-access";
export const VIDEO_STUDIO_PRODUCT_URL = "https://www.buylife.xyz/programs/ai-video-studio";

/** /api/library/asset 과 같은 기준: 비어 있지 않고 120자 이하 */
const MAX_ASSET_REF = 120;

/** 이용권 없음(reason "none") + /edit 의 정상 asset 입력일 때만 true */
export function shouldShowMergeAccessNotice(reason: string, currentPath: string | null | undefined): boolean {
  if (reason !== "none" || !currentPath) return false;
  // 이 앱 안의 경로만(「//다른주소」 모양은 판정하지 않음)
  if (!currentPath.startsWith("/") || currentPath.startsWith("//")) return false;
  let url: URL;
  try {
    url = new URL(currentPath, "https://ai-video-studio.local");
  } catch {
    return false;
  }
  if (url.pathname !== "/edit" && url.pathname !== "/edit/") return false;
  const ref = url.searchParams.get("asset")?.trim() ?? "";
  return ref.length > 0 && ref.length <= MAX_ASSET_REF;
}
