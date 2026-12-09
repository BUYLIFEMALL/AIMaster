// 통합 로그인 저장 형태(facebook_login · page_id 없음 · 만료 null)를 다른 프로그램이 그대로 읽는지 — 소스 대조(합성, 운영 접속 없음)
// 이 시험이 깨지면: insta_accounts·공용 연결 표를 읽는 프로그램이 페이지 ID를 요구하거나 만료 null을 만료로 보게 바뀐 것.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const ROOT = new URL("../../../", import.meta.url);
const READERS = [
  "insta_auto_poster/src/lib/cardnews/instagram/memberAccount.ts",
  "cardnews-studio/src/lib/cardnews/instagram/memberAccount.ts",
  "ai-influencer-studio/src/lib/instagram/memberAccount.ts",
  "ai-webtoon-studio/src/lib/instagram/memberAccount.ts",
  "four-cut-comics/src/lib/instagram/memberAccount.ts",
  "emotion-writer/src/lib/instagram/memberAccount.ts",
];

for (const rel of READERS) {
  test(`읽기 호환: ${rel}`, (t) => {
    const url = new URL(rel, ROOT);
    if (!existsSync(url)) return t.skip("이 위치에 프로그램 없음(격리 사본 등)");
    const src = readFileSync(url, "utf8");
    // insta_accounts로 돌아가 읽을 때 page_id로 거르지 않는다
    const fallback = src.slice(src.indexOf('.from("insta_accounts")'));
    assert.ok(src.includes('.from("insta_accounts")'), "insta_accounts 읽기");
    assert.doesNotMatch(fallback.slice(0, 400), /page_id/, "insta_accounts 읽기에서 page_id 조건 없음");
    // 만료 null은 만료가 아님
    assert.match(src, /expiresAt !== null && expiresAt <= Date\.now\(\)/);
    // facebook_login은 graph.facebook.com 경로로 그대로 전달
    assert.match(src, /auth_method === "facebook_login" \? "facebook_login" : "instagram_login"/);
  });
}

test("INSTA 게시 계정 읽기: 공용 표에서 통합 로그인(extra.login=unified)은 페이지 없이도 사용", () => {
  const src = readFileSync(new URL("insta_auto_poster/src/lib/instagram/memberAccount.ts", ROOT), "utf8");
  assert.match(src, /const unified = a\.extra\.login === "unified";/);
  assert.match(src, /\(a\.authMethod !== "facebook_login" \|\| pageId \|\| unified\)/);
});

test("통합 로그인 확정 저장: facebook_login · page_id null · 만료는 응답 근거", () => {
  const src = readFileSync(new URL("insta_auto_poster/src/lib/actions/accounts.ts", ROOT), "utf8");
  const start = src.indexOf("if (isUnifiedCandidateKey(pageId)) {");
  assert.ok(start > 0, "통합 로그인 확정 분기가 있어야 함");
  const block = src.slice(start, src.indexOf('redirect("/settings?connected=1");', start));
  assert.match(block, /confirmUnifiedConnect\(/, "서버 대기 행 원자적 소비 흐름 사용");
  assert.match(block, /page_id: null/);
  assert.match(block, /auth_method: "facebook_login"/);
  assert.match(block, /token_expires_at: s\.tokenExpiresAt/);
  assert.match(block, /unified: true/);
  assert.match(block, /throw new Error\("insta_accounts_upsert"\)/, "저장 실패는 흐름에 알려 기존 연결 보존");
  assert.doesNotMatch(src, /pending\.unified/, "일반 JSON 쿠키의 통합 로그인 분기는 없어야 함");
});
