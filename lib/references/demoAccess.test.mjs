// 레퍼런스 체험 3곳의 입구·로그인 복귀 주소 고정 검사 (Claude-dev CC-REF-01, 2026-12-11, Claud-devtest2 개선 후보).
// 이 목록은 체험 앱의 실제 화면 주소와 맞물려 있다. 주소를 바꾸려면 체험 앱과 이 기대값을 같은 작업에서 함께 바꾼다.
// 실행: node --test lib/references/demoAccess.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DREAM_DEMO_ENTRY, DREAM_DEMO_HOME, DREAM_DEMO_HOST, DREAM_DEMO_PROGRAM_SLUG, EDWARD_DEMO_ENTRY, EDWARD_DEMO_HOME, EDWARD_DEMO_HOST,
  EDWARD_DEMO_PROGRAM_SLUG, SHINHWA_DEMO_ENTRY, SHINHWA_DEMO_HOME, SHINHWA_DEMO_HOST, SHINHWA_DEMO_PROGRAM_SLUG, resolveLoginRedirect,
} from "./demoAccess.ts";

const SITES = [
  { name: "신화", slug: SHINHWA_DEMO_PROGRAM_SLUG, wantSlug: "shinhwa-ai-demo", host: SHINHWA_DEMO_HOST, wantHost: "shinhwa-demo.buylife.xyz",
    entry: SHINHWA_DEMO_ENTRY, wantEntry: "https://shinhwa-demo.buylife.xyz/manage", home: SHINHWA_DEMO_HOME,
    returns: ["/products", "/my", "/manage", "/consent", "/"] },
  { name: "드림", slug: DREAM_DEMO_PROGRAM_SLUG, wantSlug: "dream-ai-demo", host: DREAM_DEMO_HOST, wantHost: "dream-demo.buylife.xyz",
    entry: DREAM_DEMO_ENTRY, wantEntry: "https://dream-demo.buylife.xyz/admin", home: DREAM_DEMO_HOME,
    returns: ["/admin", "/cloud/projects", "/cloud/manage", "/"] },
  { name: "에드워드", slug: EDWARD_DEMO_PROGRAM_SLUG, wantSlug: "edward-parts-demo", host: EDWARD_DEMO_HOST, wantHost: "edward-demo.buylife.xyz",
    entry: EDWARD_DEMO_ENTRY, wantEntry: "https://edward-demo.buylife.xyz/admin", home: EDWARD_DEMO_HOME,
    returns: ["/admin", "/products", "/mypage", "/mypage?tab=orders", "/admin/quotes", "/admin/orders", "/"] },
];

for (const site of SITES) {
  test(`${site.name}: 프로그램 slug·주소·입구는 고정값`, () => {
    assert.equal(site.slug, site.wantSlug);
    assert.equal(site.host, site.wantHost);
    assert.equal(site.entry, site.wantEntry);
    // 레퍼런스 「체험 사이트」 버튼 = 복원된 사이트 첫 화면(2026-12-14 주인님 지시), 로그인 뒤에도 그 첫 화면으로 돌아온다.
    assert.equal(site.home, `https://${site.wantHost}/`);
    assert.equal(resolveLoginRedirect(site.home), site.home);
  });
  test(`${site.name}: 고정 복귀 주소는 그대로 돌려보내고, 입구도 복귀 목록에 들어 있다`, () => {
    for (const path of site.returns) {
      const address = `https://${site.wantHost}${path}`;
      assert.equal(resolveLoginRedirect(address), address, address);
    }
    assert.equal(resolveLoginRedirect(site.wantEntry), site.wantEntry);
  });
  test(`${site.name}: 목록에 없는 같은 사이트 주소는 입구로 보낸다(글자가 조금만 달라도)`, () => {
    const others = ["", "/unknown", `${site.returns[0]}/`, `${site.returns[0]}?x=1`, `${site.returns[0]}#top`, "/api/health"];
    for (const path of others) {
      assert.equal(resolveLoginRedirect(`https://${site.wantHost}${path}`), site.wantEntry, path);
    }
    assert.equal(resolveLoginRedirect(`http://${site.wantHost}${site.returns[0]}`), site.wantEntry);
    assert.equal(resolveLoginRedirect(`//${site.wantHost}${site.returns[0]}`), site.wantEntry);
    assert.equal(resolveLoginRedirect(`https://${site.wantHost.toUpperCase()}${site.returns[0]}`), site.wantEntry);
  });
}

test("옛 복귀 주소(지금은 없는 화면)는 목록에서 빠져 있다", () => {
  assert.equal(resolveLoginRedirect("https://edward-demo.buylife.xyz/mypage/quotes"), EDWARD_DEMO_ENTRY);
  assert.equal(resolveLoginRedirect("https://edward-demo.buylife.xyz/mypage/orders"), EDWARD_DEMO_ENTRY);
});

test("체험 사이트가 아닌 복귀 값은 로그인 복귀 허용 목록을 따른다(12-12 정책)", () => {
  assert.equal(resolveLoginRedirect(null), "/");
  assert.equal(resolveLoginRedirect("/dashboard"), "/");
  assert.equal(resolveLoginRedirect("/programs"), "/programs");
  // 허용 목록에 없는 옛 쓰레드 주소는 메인 첫 화면으로
  assert.equal(resolveLoginRedirect("https://threads.buylife.xyz/dashboard"), "/");
  // 허용된 쓰레드 콘텐츠 운영 주소는 그대로 복귀
  assert.equal(resolveLoginRedirect("https://threads-content-ops.buylife.xyz/dashboard"), "https://threads-content-ops.buylife.xyz/dashboard");
});

// AI Class 기능 사전 로그인 복귀 (Claude-dev, 2026-12-16): 정확한 https 출처의 첫 화면과 ?f=F-### 만, 나머지는 그 앱 첫 화면.
test("기능 사전: 첫 화면과 카드 번호만 그대로 돌아간다", () => {
  const home = "https://class-feature-dict.buylife.xyz/";
  assert.equal(resolveLoginRedirect(home), home);
  assert.equal(resolveLoginRedirect(`${home}?f=F-040`), `${home}?f=F-040`);
  for (const other of [`${home}api/ask`, `${home}?f=F-040&x=1`, `${home}?f=f-040`, `${home}#feat-F-001`, `${home}?f=F-0400`]) {
    assert.equal(resolveLoginRedirect(other), home, other);
  }
  for (const bad of ["https://user:pw@class-feature-dict.buylife.xyz/", "http://class-feature-dict.buylife.xyz/", "https://class-feature-dict.buylife.xyz:8443/", "https://class-feature-dict.buylife.xyz.evil.example/"]) {
    assert.equal(resolveLoginRedirect(bad), "/", bad);
  }
});

// 1안(2026-12-16): 등록된 활성 프로그램 출처는 로그인 뒤 그대로 돌아가고, 외부·비등록·우회 입력은 메인 첫 화면으로.
test("등록 프로그램 출처는 복귀, 비등록·외부·우회는 메인 첫 화면", () => {
  for (const ok of ["https://naver-blog-allinone.buylife.xyz/keyword?q=1", "https://cardnews-studio.buylife.xyz/projects", "https://ebook-studio.buylife.xyz/", "https://mall-builder.buylife.xyz/s/aimaster-b2b/admin"]) {
    assert.equal(resolveLoginRedirect(ok), ok, ok);
  }
  for (const bad of ["https://evil.example/", "https://unregistered-app.buylife.xyz/", "https://threads.buylife.xyz/dashboard", "http://cardnews-studio.buylife.xyz/", "https://cardnews-studio.buylife.xyz:8443/", "https://user:pw@cardnews-studio.buylife.xyz/", "https://cardnews-studio.buylife.xyz.evil.example/", "//evil.example/", "javascript:alert(1)", " https://evil.example"]) {
    assert.equal(resolveLoginRedirect(bad), "/", bad);
  }
});
