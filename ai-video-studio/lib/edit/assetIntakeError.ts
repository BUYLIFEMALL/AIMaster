// 「영상 합치기」 /edit?asset= 받기 실패 안내 문구(2026-11-25, Mac 결합 검수 msg_dbcec916692f).
// 서버 오류(500 등)일 때도 원래 화면에서 MP4를 내려받아 넣는 대체 방법을 함께 보여 준다.
// 404·정상 추가·연결 오류는 기존 동작 그대로 둔다(서버 문구가 이미 대체 안내를 담고 있음).

export const ASSET_FALLBACK_GUIDE = "원래 화면에서 MP4를 내려받아 「영상 넣기」로 넣어 주세요.";
export const ASSET_FETCH_FAILED = `영상을 가져오지 못했습니다. ${ASSET_FALLBACK_GUIDE}`;

/** 받기 응답이 실패일 때 화면에 보일 문구. 성공(ok이고 url 있음)이면 null */
export function assetIntakeError(status: number, ok: boolean, data: { url?: string; error?: string }): string | null {
  if (ok && data.url) return null;
  const message = typeof data.error === "string" && data.error.trim() ? data.error.trim() : "";
  if (status >= 500) {
    const head = message || "영상을 불러오지 못했습니다.";
    return head.includes("MP4를 내려받아") ? head : `${head} ${ASSET_FALLBACK_GUIDE}`;
  }
  return message || ASSET_FETCH_FAILED;
}
