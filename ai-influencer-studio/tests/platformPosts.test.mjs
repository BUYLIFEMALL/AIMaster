// 쓰레드·유튜브·릴스 게시 기록, 페르소나별 주간 집계, 유튜브 제목 — 2026-11-23, CC-SNS-01, 주인님 「진행해」(게시 기록 표 승인).
// 실제 DB·게시 0. ★ 이 시험으로 알 수 없는 것: 실제 표에 들어가는지(운영 적용 뒤 실제 게시로 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));
const M = await import("../src/lib/platformPosts.ts").catch(() => ({}));
const U = "11111111-1111-4111-8111-111111111111";
const P = "22222222-2222-4222-8222-222222222222";
const NOW = Date.parse("2026-11-23T03:00:00Z");

test("기록 한 줄: 허용 플랫폼·본인 회원·글 200자·페르소나 id 형식만", () => {
  const row = M.buildPlatformPostRow(U, { platform: "threads", personaId: P, personaName: "하린", status: "published", text: "가".repeat(500), postUrl: "https://www.threads.com/@a/post/X1", externalId: "X1", accountName: "a" }, NOW);
  assert.equal(row.user_id, U);
  assert.equal(row.platform, "threads");
  assert.equal(row.persona_id, P);
  assert.equal(row.text_excerpt.length, 200);
  assert.equal(row.published_at, new Date(NOW).toISOString());
  assert.equal(M.buildPlatformPostRow(U, { platform: "tiktok", status: "published" }, NOW), null);
  assert.equal(M.buildPlatformPostRow(U, { platform: "reels", personaId: "../x", status: "published" }, NOW).persona_id, null);
});

test("기록 한 줄: 게시 주소는 그 플랫폼 주소만 남긴다", () => {
  const bad = M.buildPlatformPostRow(U, { platform: "youtube", status: "published", postUrl: "javascript:alert(1)" }, NOW);
  assert.equal(bad.post_url, null);
  const yt = M.buildPlatformPostRow(U, { platform: "youtube", status: "published", privacy: "private", postUrl: "https://www.youtube.com/shorts/Rm_DPi7fFgc" }, NOW);
  assert.equal(yt.post_url, "https://www.youtube.com/shorts/Rm_DPi7fFgc");
  assert.equal(yt.privacy, "private");
  const other = M.buildPlatformPostRow(U, { platform: "reels", status: "published", postUrl: "https://www.youtube.com/shorts/x" }, NOW);
  assert.equal(other.post_url, null);
  const fail = M.buildPlatformPostRow(U, { platform: "reels", status: "failed", error: "x".repeat(900) }, NOW);
  assert.equal(fail.published_at, null);
  assert.equal(fail.error_message.length, 300);
});

test("유튜브 제목: 해시태그 빼고 첫 문장, 60자 안에서 단어 단위로", () => {
  const long = "오랜만에 여유롭게 머물다 온 공간 햇살이 창가로 은은하게 스며들어서 시간 가는 줄 모르고 한참을 앉아 있었어요 ☀️ 단발로 자르고 #일상";
  const t = M.youtubeTitle(long);
  assert.ok(t.length <= 60, t);
  assert.ok(!t.includes("#"));
  assert.ok(t.endsWith("…"), t);
  assert.equal(M.youtubeTitle("겨울 카페 브이로그! 오늘은 라떼"), "겨울 카페 브이로그!");
  assert.equal(M.youtubeTitle("  #태그만  "), "");
});

test("주간 집계: 최근 7일, 고른 페르소나만, 플랫폼별", () => {
  const day = 86_400_000;
  const rows = [
    { platform: "threads", persona_id: P, status: "published", published_at: new Date(NOW - day).toISOString() },
    { platform: "reels", persona_id: P, status: "published", published_at: new Date(NOW - 2 * day).toISOString() },
    { platform: "youtube", persona_id: null, status: "published", published_at: new Date(NOW - day).toISOString() },
    { platform: "threads", persona_id: P, status: "failed", published_at: null },
    { platform: "threads", persona_id: P, status: "published", published_at: new Date(NOW - 9 * day).toISOString() },
  ];
  const insta = [{ status: "published", published_at: new Date(NOW - day).toISOString(), image_paths: [`${U}/influencer-insta/p-${P}/b/01.jpg`] }];
  assert.deepEqual(M.weekCounts(rows, insta, P, NOW), { instagram: 1, threads: 1, youtube: 0, reels: 1, blog: 0 });
  assert.deepEqual(M.weekCounts(rows, insta, null, NOW), { instagram: 1, threads: 1, youtube: 1, reels: 1, blog: 0 });
  assert.deepEqual(M.weekCounts(rows, insta, "none", NOW), { instagram: 0, threads: 0, youtube: 1, reels: 0, blog: 0 });
});

test("30일 정리 계획: 예외 회원이거나 확인 못 하면 지우지 않는다", () => {
  assert.equal(M.shouldCleanup("not_exempt"), true);
  assert.equal(M.shouldCleanup("exempt"), false);
  assert.equal(M.shouldCleanup("unknown"), false);
});

test("영상 합치기는 영상 스튜디오 편집 화면으로 보낸다", () => {
  assert.equal(M.VIDEO_MERGE_URL, "https://ai-video-studio.buylife.xyz/edit");
});

test("갤러리 영상 묶기: 원본 사진의 페르소나로, 완성된 것만", () => {
  const items = [{ id: "h1", config: { personaId: P } }, { id: "h2", config: {} }];
  const videos = [
    { id: "v1", state: "done", url: "https://s/v1.mp4", photoId: "h1" },
    { id: "v2", state: "done", url: "https://s/v2.mp4", photoId: "h2" },
    { id: "v3", state: "running", photoId: "h1" },
    { id: "v4", state: "done", url: "https://s/v4.mp4" },
  ];
  assert.deepEqual(M.videosForGroup(videos, items, P).map((v) => v.id), ["v1"]);
  assert.deepEqual(M.videosForGroup(videos, items, "none").map((v) => v.id), ["v2", "v4"]);
  assert.deepEqual(M.videosForGroup(videos, items, null).map((v) => v.id), ["v1", "v2", "v4"]);
});
