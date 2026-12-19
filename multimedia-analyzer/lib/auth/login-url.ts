// AIMaster 메인 로그인 주소(서버·브라우저 공용). 이 프로그램에는 자체 로그인 화면이 없다.
export const AIMASTER_LOGIN = "https://www.buylife.xyz/login";
export const PROGRAM_ORIGIN = "https://multimedia-analyzer.buylife.xyz";

/** 메인 로그인 화면 주소. 돌아올 곳은 이 프로그램 고정 주소 + 같은 사이트 경로만. */
export function aimasterLoginUrl(nextPath: string) {
  const path = nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.includes("\\") ? nextPath : "/";
  return `${AIMASTER_LOGIN}?redirect=${encodeURIComponent(`${PROGRAM_ORIGIN}${path}`)}`;
}
