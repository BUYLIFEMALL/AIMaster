// AI 인플루언서 → 워드프레스·구글 블로그 올리기 규칙 — 2026-11-23, CC-SNS-01, 주인님 「워드프레스와 구글 블로그 연결해줘」「진행해」.
// 실제 발행 0. ★ 이 시험으로 알 수 없는 것: 실제 워드프레스·블로거 응답(실제 초안 시험으로 확인).
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));
const B = await import("../src/lib/blog/blogRules.ts").catch((e) => ({ err: e }));
const NOW = Date.parse("2026-11-23T03:00:00Z");

test("본문 글을 문단 HTML로, 특수문자는 막고 이미지는 https만 맨 위에", () => {
  const html = B.textToHtml("첫 문단 <b>굵게</b>\n둘째 줄\n\n셋째 문단 & 끝", "https://cdn.example.com/a.jpg");
  assert.equal(html, '<p><img src="https://cdn.example.com/a.jpg" alt="" /></p>\n<p>첫 문단 &lt;b&gt;굵게&lt;/b&gt;<br />둘째 줄</p>\n<p>셋째 문단 &amp; 끝</p>');
  assert.equal(B.textToHtml("글", "http://x/a.jpg"), "<p>글</p>");
  assert.equal(B.textToHtml("글", 'https://x/a.jpg"onerror="x'), "<p>글</p>");
});

test("요청 검사: 플랫폼·방식·제목·본문·예약 시각", () => {
  const ok = B.parseBlogRequest({ platform: "wordpress", mode: "draft", title: " 제목 ", body: "본문", photoId: "22222222-2222-4222-8222-222222222222" }, NOW);
  assert.deepEqual(ok, { ok: true, value: { platform: "wordpress", mode: "draft", title: "제목", body: "본문", scheduledAt: undefined, photoId: "22222222-2222-4222-8222-222222222222", personaId: null } });
  assert.equal(B.parseBlogRequest({ platform: "tistory", mode: "draft", title: "a", body: "b" }, NOW).ok, false);
  assert.equal(B.parseBlogRequest({ platform: "blogger", mode: "now", title: "a", body: "b" }, NOW).ok, false);
  assert.equal(B.parseBlogRequest({ platform: "blogger", mode: "draft", title: "", body: "b" }, NOW).ok, false);
  assert.equal(B.parseBlogRequest({ platform: "blogger", mode: "schedule", title: "a", body: "b", scheduledAt: new Date(NOW + 60_000).toISOString() }, NOW).ok, false);
  const s = B.parseBlogRequest({ platform: "blogger", mode: "schedule", title: "a", body: "b", scheduledAt: new Date(NOW + 3600_000).toISOString(), photoId: "../x" }, NOW);
  assert.equal(s.ok, true);
  assert.equal(s.value.photoId, null);
});

test("결과 기록 상태: 바로 발행=게시됨, 예약=예약됨(공식 예약), 초안=기록 안 함", () => {
  assert.equal(B.recordStatusFor("publish"), "published");
  assert.equal(B.recordStatusFor("schedule"), "scheduled");
  assert.equal(B.recordStatusFor("draft"), null);
});

test("같은 곳에 5분 안에 「게시 중」이 있으면 새로 보내지 않는다", () => {
  assert.equal(B.isBusy([{ created_at: new Date(NOW - 60_000).toISOString() }], NOW), true);
  assert.equal(B.isBusy([{ created_at: new Date(NOW - 10 * 60_000).toISOString() }], NOW), false);
  assert.equal(B.isBusy([], NOW), false);
});

test("주간 그래프에 블로그(워드프레스+구글 블로그) 칸", async () => {
  const W = await import("../src/lib/platformPosts.ts");
  const rows = [
    { platform: "wordpress", persona_id: null, status: "published", published_at: new Date(NOW - 3600_000).toISOString() },
    { platform: "blogger", persona_id: null, status: "published", published_at: new Date(NOW - 3600_000).toISOString() },
  ];
  assert.equal(W.weekCounts(rows, [], null, NOW).blog, 2);
});
