// 쓰레드·릴스 예약 게시 실행 규칙 — 2026-11-23, CC-SNS-01, 주인님 승인(플랜 docs/PLAN_20261123_THREADS_REELS_SCHEDULE.md).
// 가짜 의존성만(실제 DB·게시 0). ★ 이 시험으로 알 수 없는 것: 실제 플랫폼 게시·cron-job.org 호출.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) {
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));
const S = await import("../src/lib/platformScheduleCore.ts").catch((e) => ({ err: e }));

const U = "11111111-1111-4111-8111-111111111111";
const NOW = Date.parse("2026-11-23T03:00:00Z");
const row = (o = {}) => ({ id: "r1", user_id: U, platform: "threads", media_paths: [`${U}/influencer-insta/b/01.jpg`], text_excerpt: "글", scheduled_at: new Date(NOW - 60_000).toISOString(), ...o });

function deps(rows, over = {}) {
  const log = { claimed: [], finished: [], removed: [], published: [] };
  return {
    log,
    d: {
      now: () => NOW,
      due: async () => rows,
      claim: async (id) => { log.claimed.push(id); return over.claim ? over.claim(id) : true; },
      finish: async (id, fields) => { log.finished.push({ id, ...fields }); },
      removeMedia: async (paths) => { log.removed.push(...paths); },
      hasAccess: async () => over.access ?? true,
      publish: async (r) => { log.published.push(r.id); return over.publish ? over.publish(r) : { ok: true, postUrl: "https://www.threads.com/@a/post/1", account: "a" }; },
    },
  };
}

test("시각이 된 예약을 한 번 가져가 게시하고 사진을 지운다", async () => {
  const t = deps([row()]);
  const out = await S.runDuePlatformPosts(t.d);
  assert.deepEqual(out, [{ id: "r1", status: "published" }]);
  assert.equal(t.log.finished[0].status, "published");
  assert.equal(t.log.finished[0].post_url, "https://www.threads.com/@a/post/1");
  assert.deepEqual(t.log.removed, [`${U}/influencer-insta/b/01.jpg`]);
});

test("다른 실행이 먼저 가져갔으면 게시하지 않는다", async () => {
  const t = deps([row()], { claim: () => false });
  assert.deepEqual(await S.runDuePlatformPosts(t.d), []);
  assert.deepEqual(t.log.published, []);
});

test("24시간 넘게 밀린 예약·실행 방식 꺼짐·권한 없음은 올리지 않고 실패로 남긴다", async () => {
  const late = deps([row({ scheduled_at: new Date(NOW - 25 * 3600_000).toISOString() })]);
  await S.runDuePlatformPosts(late.d);
  assert.equal(late.log.finished[0].status, "failed");
  assert.deepEqual(late.log.published, []);
  const off = deps([row()]);
  await S.runDuePlatformPosts(off.d, "꺼짐");
  assert.equal(off.log.finished[0].error_message, "꺼짐");
  assert.deepEqual(off.log.published, []);
  const no = deps([row()], { access: false });
  await S.runDuePlatformPosts(no.d);
  assert.equal(no.log.finished[0].status, "failed");
  assert.deepEqual(no.log.published, []);
});

test("게시 실패는 다시 시도하지 않고 실패로 남긴다(이중 게시 방지)", async () => {
  const t = deps([row()], { publish: () => ({ ok: false, error: "연결 만료" }) });
  const out = await S.runDuePlatformPosts(t.d);
  assert.deepEqual(out, [{ id: "r1", status: "failed" }]);
  assert.equal(t.log.published.length, 1);
  assert.equal(t.log.finished[0].error_message, "연결 만료");
});

test("게시 중 예외가 나도 다시 올리지 않고 확인 안내로 실패 처리", async () => {
  const t = deps([row()], { publish: () => { throw new Error("네트워크"); } });
  const out = await S.runDuePlatformPosts(t.d);
  assert.equal(out[0].status, "failed");
  assert.match(t.log.finished[0].error_message, /확인/);
});

test("예약 한 줄: 쓰레드 500자·릴스 2200자, 사진·영상 경로, 예약 상태", () => {
  const th = S.buildScheduledRow(U, { platform: "threads", text: "가".repeat(600), mediaPaths: ["a"], personaId: "x", at: new Date(NOW) });
  assert.equal(th.status, "scheduled");
  assert.equal(th.text_excerpt.length, 500);
  assert.deepEqual(th.media_paths, ["a"]);
  assert.equal(th.persona_id, null);
  const re = S.buildScheduledRow(U, { platform: "reels", text: "나".repeat(3000), mediaPaths: ["v"], at: new Date(NOW) });
  assert.equal(re.text_excerpt.length, 2200);
  assert.equal(S.buildScheduledRow(U, { platform: "youtube", text: "x", mediaPaths: [], at: new Date(NOW) }), null);
});
