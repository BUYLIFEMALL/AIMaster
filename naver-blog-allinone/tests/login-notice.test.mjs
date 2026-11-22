import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LOGIN_REQUIRED_MESSAGE, lookupErrorMessage, loginUrl } from "../src/lib/loginNotice.ts";

test("an expired login shows the login notice instead of the lookup failure", () => {
  assert.equal(lookupErrorMessage(401, "뉴스 수집에 실패했습니다."), LOGIN_REQUIRED_MESSAGE);
  assert.match(LOGIN_REQUIRED_MESSAGE, /로그인/);
});

test("other failures keep their own message", () => {
  for (const status of [400, 403, 429, 500]) {
    assert.equal(lookupErrorMessage(status, "자동완성 조회에 실패했습니다."), "자동완성 조회에 실패했습니다.");
  }
});

test("the login link uses the main site and returns to the current address", () => {
  const here = "https://naver-blog-allinone.buylife.xyz/?tab=keyword&x=1";
  const url = new URL(loginUrl(here));
  assert.equal(url.origin + url.pathname, "https://www.buylife.xyz/login");
  assert.equal(url.searchParams.get("redirect"), here);
});

// 이 폴더에는 화면 렌더 시험 도구가 없어 연결만 코드로 확인한다.
test("both keyword lookups and the error box use the notice", () => {
  const screen = readFileSync(new URL("../src/components/KeywordFighterSection.tsx", import.meta.url), "utf8");
  assert.equal(screen.match(/lookupErrorMessage\(res\.status,/g)?.length, 2);
  assert.match(screen, /errorMsg === LOGIN_REQUIRED_MESSAGE &&/);
  assert.match(screen, /loginUrl\(window\.location\.href\)/);
});
