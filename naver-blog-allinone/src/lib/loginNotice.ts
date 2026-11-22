// 로그인이 풀린 상태로 조회했을 때의 안내(실행 시점 import 없음 — 화면·시험 공용).
export const LOGIN_REQUIRED_MESSAGE = "로그인이 풀렸습니다. 다시 로그인한 뒤 조회해 주세요.";

const MAIN_LOGIN_URL = "https://www.buylife.xyz/login";

export function lookupErrorMessage(status: number, fallback: string): string {
  return status === 401 ? LOGIN_REQUIRED_MESSAGE : fallback;
}

/** 이 앱에는 로그인 화면이 없어 메인 사이트에서 로그인하고 지금 주소로 돌아온다. */
export function loginUrl(returnTo: string): string {
  return `${MAIN_LOGIN_URL}?redirect=${encodeURIComponent(returnTo)}`;
}
