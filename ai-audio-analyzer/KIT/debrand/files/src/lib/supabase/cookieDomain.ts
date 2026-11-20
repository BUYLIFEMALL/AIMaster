// 로그인 쿠키 도메인. 내 사이트 주소 그대로 쓰므로 따로 지정하지 않는다(undefined).
// 여러 하위 도메인이 로그인을 함께 써야 하면 cookieDomainForHost 에서 ".내도메인" 을 돌려주면 된다.
export function getCookieDomain(): string | undefined {
  if (typeof window !== "undefined") return cookieDomainForHost(window.location.hostname);
  return undefined;
}

export function cookieDomainForHost(host?: string | null): string | undefined {
  void host;
  return undefined;
}
