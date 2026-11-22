// 이 화면에서 플랫폼 연결 시작 시험 — 2026-11-23, CC-SNS-01, 주인님 「여기에 쓰레드,인스타,유투브 플랫폼 연동 가능하게」.
// 외부 호출 0. ★ 이 시험으로 알 수 없는 것: 회원 앱에 콜백 주소가 등록돼 있는지, 실제 동의 화면.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONNECT_APPS, authorizeUrl, checkAppValues } from "../src/lib/connectApps.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const params = (key) => new URL(authorizeUrl(key, "APP123", "user-1")).searchParams;

test("세 곳, 순서는 쓰레드·인스타·유튜브", () => {
  assert.deepEqual(Object.keys(CONNECT_APPS), ["threads", "instagram", "youtube"]);
});

test("콜백은 기준 프로그램 코드의 새 주소와 같다", () => {
  for (const [key, file] of [["threads", "../threads/src/lib/oauthRedirect.ts"], ["instagram", "../insta_auto_poster/src/lib/oauthRedirect.ts"], ["youtube", "../youtube-auto-reply/lib/oauthRedirect.ts"]]) {
    const u = new URL(CONNECT_APPS[key].redirect);
    const source = read(file);
    assert.ok(source.includes(u.origin), `${key} 주소`);
    assert.ok(source.includes(u.pathname), `${key} 경로`);
  }
});

test("인증 주소: 본인 앱·본인 회원 번호·게시 권한", () => {
  for (const key of Object.keys(CONNECT_APPS)) {
    const p = params(key);
    assert.equal(p.get("client_id"), "APP123");
    assert.equal(p.get("state"), "user-1");
    assert.equal(p.get("redirect_uri"), CONNECT_APPS[key].redirect);
  }
  assert.match(params("threads").get("scope"), /threads_content_publish/);
  assert.match(params("instagram").get("scope"), /instagram_business_content_publish/);
  const y = params("youtube");
  assert.match(y.get("scope"), /youtube\.upload/);
  assert.match(y.get("scope"), /youtube\.readonly/);
  assert.equal(y.get("access_type"), "offline");
  assert.equal(y.get("prompt"), "consent");
});

test("앱 값 검사", () => {
  assert.equal(checkAppValues({ id: "123", secret: "abc" }), null);
  assert.equal(checkAppValues({ id: "", secret: "abc" }), null);
  for (const bad of [{ id: "", secret: "" }, { id: "1 2", secret: "" }, { id: 3, secret: "" }, { id: "x".repeat(301), secret: "" }]) assert.ok(checkAppValues(bad));
});

test("경로: 권한 → 본인 키만, 비밀값은 내보내지 않는다", () => {
  const r = read("src/app/api/connect/route.ts");
  assert.equal((r.match(/await checkProgramAccessApi\(\)/g) ?? []).length, 2);
  assert.match(r, /hasSecret: !!/);
  assert.match(r, /user_id: userId/);
  const s = read("src/app/api/connect/start/route.ts");
  assert.ok(s.indexOf("await checkProgramAccessApi()") < s.indexOf("createAdminClient()."));
  assert.match(s, /\.eq\("user_id", access\.user\.id\)/);
});

test("화면: 팝업 없이 카드 안에서 앱 등록·연결, 비밀값 칸은 자동 채움 없음", () => {
  const p = read("src/components/ConnectForm.tsx");
  assert.match(p, /\{\.\.\.SECRET_INPUT\}/);
  assert.match(p, /\/api\/connect\/start\?platform=/);
  assert.equal(/fixed inset-0|window\.open|\balert\(|type="password"/.test(p), false);
  assert.match(read("src/components/ConnectionsPanel.tsx"), /<ConnectForm/);
});
