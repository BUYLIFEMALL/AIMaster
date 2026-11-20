// 로그인 쿠키 도메인. 내 사이트 주소 그대로 쓰므로 따로 지정하지 않는다(undefined).
// 여러 하위 도메인이 로그인을 함께 써야 하면 여기서 ".내도메인" 을 돌려주면 된다.
export function cookieDomainForHost(host?: string | null): string | undefined {
  void host;
  return undefined;
}
