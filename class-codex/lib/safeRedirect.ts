// © BUYLIFE (buylife.xyz). 로그인 뒤 돌아갈 경로를 같은 출처의 내부 경로로만 좁힌다.
// 막는 것: 빈 값, "/"로 시작하지 않는 값(스킴·외부 주소), "//외부", "/\외부"(브라우저가 //로 읽음), 제어 문자.
// 마지막으로 가상 출처에 붙여 출처가 바뀌지 않는지 확인하고, 경로·쿼리·해시만 돌려준다.
const BASE = "https://same-origin.invalid";

export function sanitizeRedirect(path: string | null | undefined): string {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[\u0000-\u001f\u007f]/.test(path)) return "/";
  try {
    const u = new URL(path, BASE);
    if (u.origin !== BASE) return "/";
    return u.pathname + u.search + u.hash;
  } catch {
    return "/";
  }
}
