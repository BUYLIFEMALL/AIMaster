// 로그인 뒤 돌아갈 주소(?redirect=)를 이 사이트 안 경로로만 좁힌다. 순수 함수라 서버·시험 어디서나 쓴다.
// 막는 것: "//evil", "/\evil"(브라우저는 \를 /로 읽음), 탭·줄바꿈 같은 제어문자(브라우저가 지우고 읽음),
// "/.//evil"처럼 정규화하면 "//"로 시작하는 값, 그 밖에 이 사이트 밖 출처로 풀리는 값. 애매하면 기본 경로.
const BASE = "https://shop-detail-page.invalid";

export function safeRedirectPath(raw: unknown, fallback = "/"): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  const path = url.pathname + url.search + url.hash;
  return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}
