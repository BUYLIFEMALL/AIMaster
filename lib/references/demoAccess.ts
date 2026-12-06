// 레퍼런스 체험 사이트 진입·로그인 복귀 고정값 (Claude-dev CC-REF-01, 2026-12-06 격리 후보)
// 체험 사이트 주소와 돌아갈 수 있는 경로를 여기 한 곳에만 둔다. 요청에서 받은 값으로 주소를 만들지 않는다.

export const SHINHWA_DEMO_PROGRAM_SLUG = "shinhwa-ai-demo";
export const SHINHWA_DEMO_HOST = "shinhwa-demo.buylife.xyz";
export const SHINHWA_DEMO_ENTRY = `https://${SHINHWA_DEMO_HOST}/products`;
// 로그인 뒤 돌아갈 수 있는 체험 주소 = 이 4개 문자열 그대로만(주소 정리 결과로 비교하지 않음).
const SHINHWA_DEMO_RETURNS = new Set(
  ["/products", "/my", "/manage", "/consent"].map((path) => `https://${SHINHWA_DEMO_HOST}${path}`),
);

// 로그인 화면 주소. 복귀 값은 브라우저가 이 화면에서 해석하는 것과 똑같이 이 주소 기준으로 읽는다.
const MAIN_LOGIN_BASE = "https://www.buylife.xyz/login";

// 브라우저가 이 값을 신화AI 체험 사이트로 보내는가(상대 표기 //host·역슬래시·탭/줄바꿈·앞뒤 공백·대소문자·끝 점 포함).
function targetsShinhwaDemo(param: string): boolean {
  try {
    return new URL(param, MAIN_LOGIN_BASE).hostname.toLowerCase().replace(/\.+$/, "") === SHINHWA_DEMO_HOST;
  } catch {
    return false;
  }
}

// 로그인 화면 ?redirect= 값 → 로그인 뒤 이동할 곳.
// 1) 먼저 메인 로그인 주소 기준으로 해석해 체험 사이트로 가는 입력인지 가려낸다.
//    그렇다면 원문이 고정 전체 주소 4개 중 하나와 글자까지 같을 때만 그 주소, 아니면 강의 화면.
// 2) 체험 사이트가 아닌 주소는 기존 동작 그대로 둔다(다른 프로그램의 복귀 흐름 보존).
export function resolveLoginRedirect(param: string | null): string {
  if (!param || param === "/dashboard") return "/";
  if (targetsShinhwaDemo(param)) return SHINHWA_DEMO_RETURNS.has(param) ? param : SHINHWA_DEMO_ENTRY;
  if (!/^https?:\/\//i.test(param)) return param;
  try {
    new URL(param);
  } catch {
    return "/";
  }
  return param;
}
