// 구글 블로그 사진 함께 올리기 — 2026-11-24, CC-SNS-01, 주인님 결정 「공개 저장소 + 발행 1년 보관」(기준 wp-blogger-auto와 같은 규칙).
// 실제 구글·저장소·DB 호출 0. ★ 알 수 없는 것: 실제 구글 블로그에서 사진이 보이는지(실제 발행으로만 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; }
}`));
const P = await import("../src/lib/platformPosts.ts").catch(() => ({}));
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const U = "11111111-1111-1111-1111-111111111111";
const R = "22222222-2222-2222-2222-222222222222";
const DAY = 86_400_000;
const NOW = Date.parse("2026-11-24T03:00:00Z");
const ago = (d) => new Date(NOW - d * DAY).toISOString();
const ahead = (d) => new Date(NOW + d * DAY).toISOString();

test("blogPhotoPath: 회원 폴더 아래 aif-blog/<기록 번호>.<확장자>, 잘못된 입력은 null", () => {
  assert.equal(P.blogPhotoPath(U, R, "image/jpeg"), `${U}/aif-blog/${R}.jpg`);
  assert.equal(P.blogPhotoPath(U, R, "image/png"), `${U}/aif-blog/${R}.png`);
  assert.equal(P.blogPhotoPath(U, R, "image/webp"), `${U}/aif-blog/${R}.webp`);
  assert.equal(P.blogPhotoPath("../x", R, "image/jpeg"), null);
  assert.equal(P.blogPhotoPath(U, "x", "image/jpeg"), null);
});

test("postRowExpired: 사진 없는 줄은 예전과 같다(30일, 예약·게시 중은 지우지 않음)", () => {
  const row = (o) => ({ platform: "threads", status: "published", media_paths: [], created_at: ago(31), published_at: ago(31), scheduled_at: null, ...o });
  assert.equal(P.postRowExpired(row({}), NOW), true);
  assert.equal(P.postRowExpired(row({ created_at: ago(29) }), NOW), false);
  assert.equal(P.postRowExpired(row({ status: "scheduled" }), NOW), false);
  assert.equal(P.postRowExpired(row({ status: "publishing" }), NOW), false);
});

test("postRowExpired: 구글 블로그 사진 줄 — 발행은 발행일+1년, 예약은 예약 시각+1년, 그 밖은 30일", () => {
  const row = (o) => ({ platform: "blogger", media_paths: [`${U}/aif-blog/${R}.jpg`], created_at: ago(40), published_at: null, scheduled_at: null, ...o });
  assert.equal(P.postRowExpired(row({ status: "published", published_at: ago(40) }), NOW), false);
  assert.equal(P.postRowExpired(row({ status: "published", published_at: ago(366), created_at: ago(366) }), NOW), true);
  assert.equal(P.postRowExpired(row({ status: "scheduled", scheduled_at: ahead(5) }), NOW), false);
  assert.equal(P.postRowExpired(row({ status: "scheduled", scheduled_at: ago(366), created_at: ago(400) }), NOW), true);
  assert.equal(P.postRowExpired(row({ status: "failed" }), NOW), true);
  assert.equal(P.postRowExpired(row({ status: "failed", created_at: ago(10) }), NOW), false);
  assert.equal(P.postRowExpired(row({ status: "published", published_at: null }), NOW), true, "발행 시각이 없으면 만든 날 기준 30일");
});

test("발행: 구글 블로그는 초안이 아닐 때 사진을 공개 저장소에 올려 본문 맨 위에 넣고, 경로를 기록에 남긴다", () => {
  const src = read("lib/blog/blogPublish.ts");
  assert.match(src, /blogPhotoPath\(userId, row\.id, photo\.mime\)/);
  assert.match(src, /req\.mode !== "draft"/);
  assert.match(src, /media_paths: \[photoPath\]/);
  assert.match(src, /textToHtml\(req\.body, photoUrl\)/);
  assert.match(src, /e\.code !== "uncertain"[\s\S]{0,200}remove\(\[photoPath\]\)/, "확실한 실패면 올린 사진을 지운다");
});

test("정리: 지울 줄의 사진을 먼저 지우고, 사진 지우기에 실패한 줄은 남긴다", () => {
  const src = read("lib/platformPostsStore.ts");
  assert.match(src, /postRowExpired\(/);
  assert.match(src, /storage\.from\(INSTA_BUCKET\)\.remove\(/);
  assert.match(src, /if \(removed\.error\)/);
});

test("화면 안내: 구글 블로그도 사진을 함께 올리고, 초안에는 사진이 들어가지 않는다고 알린다", () => {
  const ui = read("components/BlogPublishPanel.tsx");
  assert.doesNotMatch(ui, /구글 블로그는 글만 올립니다/);
  assert.match(ui, /초안에는 사진이 들어가지 않습니다/);
});
