// 2026-12-02 주인님 지시: 새로 만든 Meta 앱에는 「Instagram 로그인이 포함된 API 설정」이 없으므로
// 예전 Instagram 로그인 방식(instagram_login · callback/byok)을 연결·게시 기능까지 삭제한다.
// 남기는 방식: 통합 로그인(unified_login) · Facebook 페이지 방식(facebook_login).
// 이 시험이 깨지면: 예전 방식 연결 경로가 되살아났거나, 남은 예전 연결로 게시가 다시 나가게 된 것.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const APP = new URL("../../", import.meta.url);
const read = (rel) => readFileSync(new URL(rel, APP), "utf8");

test("예전 방식 콜백 라우트(callback/byok)가 없다", () => {
  assert.equal(existsSync(new URL("src/app/api/instagram/callback/byok/route.ts", APP)), false);
});

test("연결 시작이 예전 방식 로그인 주소를 만들지 않는다", () => {
  const src = read("src/lib/actions/accounts.ts");
  assert.doesNotMatch(src, /getInstagramAuthorizeUrl/);
  assert.doesNotMatch(src, /INSTAGRAM_REDIRECT/);
  // instagram_login 요청은 지원 종료 안내로 돌려보낸다
  assert.match(src, /RETIRED_AUTH_MESSAGE/);
});

test("예전 방식 주소·토큰 교환 함수가 없다", () => {
  // Facebook 방식 환경변수 META_INSTAGRAM_REDIRECT_URI는 남는다 — 예전 방식 상수 이름만 검사
  assert.doesNotMatch(read("src/lib/oauthRedirect.ts"), /\bINSTAGRAM_REDIRECT_(NEW|OLD|FOR)\b|callback\/byok/);
  const client = read("src/lib/instagram/client.ts");
  assert.doesNotMatch(client, /getInstagramAuthorizeUrl|exchangeInstagramCode|exchangeForLongLivedToken|getInstagramAccountInfo/);
});

test("설정·매뉴얼 화면에 예전 방식 연결 버튼·안내가 없다", () => {
  const settings = read("src/app/(dashboard)/settings/page.tsx");
  assert.doesNotMatch(settings, /value="instagram_login"/);
  assert.doesNotMatch(settings, /INSTAGRAM_REDIRECT/);
  const guide = read("src/app/(dashboard)/guide/page.tsx");
  assert.doesNotMatch(guide, /INSTAGRAM_REDIRECT|경로 B/);
});

test("남은 예전 연결로는 피드 게시가 나가지 않는다(실패 처리·재연결 안내)", () => {
  const src = read("src/lib/posts/publish-core.ts");
  assert.match(src, /isRetiredAuthMethod\(authMethod\)/);
  assert.match(src, /throw new Error\(RETIRED_AUTH_MESSAGE\)/);
});

test("남은 예전 연결은 카드뉴스 게시 계정으로 쓰지 않는다", () => {
  const src = read("src/lib/cardnews/instagram/memberAccount.ts");
  assert.match(src, /isRetiredAuthMethod\(data\.auth_method\)\) return null/);
});

test("공용 연결 계정에서 예전 방식은 게시 권한 목록에 없다", () => {
  const src = read("src/lib/instagram/memberAccount.ts");
  assert.doesNotMatch(src, /instagram_login: \[/);
  assert.match(src, /from "\.\/retiredAuth"/);
});

// 2단계: 공용 게시 기준(instagram-publish) — 예전 방식은 graph.instagram.com으로 가지 않고 게시 함수가 Meta를 부르지 않고 실패
test("공용 게시: 예전 방식 graphBase는 주소가 아니고 게시 함수가 호출 없이 실패", async () => {
  const pub = await import(new URL("src/lib/instagram/publish.ts", APP).href);
  assert.equal(pub.graphBaseFor("facebook_login"), "https://graph.facebook.com/v21.0");
  const retired = pub.graphBaseFor("instagram_login");
  assert.equal(retired, pub.RETIRED_GRAPH_BASE);
  assert.doesNotMatch(retired, /^https?:/);
  assert.doesNotMatch(read("src/lib/instagram/publish.ts"), /graph\.instagram\.com/);
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("호출되면 안 됨"); };
  try {
    await assert.rejects(pub.publishInstagramPost({ graphBase: retired, accessToken: "t", igUserId: "1", imageUrl: "https://x/a.jpg", caption: "c" }), /통합 로그인/);
    await assert.rejects(pub.publishInstagramCarousel({ graphBase: retired, accessToken: "t", igUserId: "1", imageUrls: ["https://x/a.jpg", "https://x/b.jpg"], caption: "c" }), /통합 로그인/);
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(calls, 0);
});

test("공용 게시 사본 3곳이 기준과 같다(check-shared-modules 등록 사본)", () => {
  const base = read("src/lib/instagram/publish.ts");
  for (const rel of ["ai-influencer-studio", "ai-webtoon-studio", "four-cut-comics"]) {
    const copy = readFileSync(new URL(`../${rel}/src/lib/instagram/publish.ts`, APP), "utf8");
    assert.equal(copy.replace(/\r\n/g, "\n"), base.replace(/\r\n/g, "\n"), rel);
  }
});

test("지원 종료 판정·안내 문구", async () => {
  const mod = await import(new URL("src/lib/instagram/retiredAuth.ts", APP).href);
  assert.equal(mod.isRetiredAuthMethod("instagram_login"), true);
  assert.equal(mod.isRetiredAuthMethod("facebook_login"), false);
  assert.equal(mod.isRetiredAuthMethod(null), false);
  assert.match(mod.RETIRED_AUTH_MESSAGE, /통합 로그인/);
});
