// 판 고정 URL 해석(whatwg-url 14.2.0 = tr46 5.1.1·punycode 2.3.1). 런타임 내장 URL(ada·ICU)은 판마다 국제 도메인 판정이 다르다.
import { URL as PinnedURL } from "whatwg-url";

export function pinnedParseUrl(value: string): { href: string; hostname: string; username: string; password: string } | null {
  try {
    const url = new PinnedURL(value);
    return { href: url.href, hostname: url.hostname, username: url.username, password: url.password };
  } catch {
    return null;
  }
}
