// 쓰레드 바로 올리기 시험(모의 fetch) — 2026-11-23, CC-SNS-01, 주인님 「자동 포스팅 플랫폼에 쓰레드도 추가」.
// 실제 게시·외부 호출 0. ★ 이 시험으로 알 수 없는 것: 실제 Threads 응답·실제 게시.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { publishThreadsOnce } from "../src/lib/threads/publish.ts";
import { THREADS_MAX_TEXT, threadsTextLength } from "../src/lib/threads/text.ts";

const NOW = Date.parse("2026-11-23T03:00:00Z");
const ok = (body) => new Response(JSON.stringify(body), { status: 200 });
const bad = (status, message = "no") => new Response(JSON.stringify({ error: { message } }), { status });
const post = (text, ago, permalink) => ({ text, timestamp: new Date(NOW - ago).toISOString(), permalink });

function fake(over = {}) {
  const calls = [];
  let published = false;
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method ?? "GET";
    calls.push({ method, path: u.pathname, body: new URLSearchParams(init.body ?? "") });
    if (u.pathname.endsWith("/threads_publish")) {
      published = true;
      return over.publish ? over.publish() : ok({ id: "P1" });
    }
    if (u.pathname.endsWith("/threads") && method === "POST") return ok({ id: `C${calls.length}` });
    if (u.pathname.endsWith("/threads")) return over.recent ? over.recent(published) : ok({ data: [] });
    if (u.searchParams.get("fields")?.includes("status")) return over.status ? over.status() : ok({ status: "FINISHED" });
    return ok({ permalink: "https://www.threads.net/p/1" });
  };
  // 잠들 때마다 시계가 흐른다
  let t = NOW;
  return { calls, deps: { fetchImpl, now: () => t, sleep: async (ms) => { t += ms; } } };
}

const input = (n = 1) => ({
  userId: "U1",
  accessToken: "TOKEN",
  text: "오늘의 화보",
  imageUrls: Array.from({ length: n }, (_, i) => `https://cdn/${i}.jpg`),
});
const posts = (f, end) => f.calls.filter((c) => c.method === "POST" && c.path.endsWith(end));

test("한 장: IMAGE 하나, 게시 한 번", async () => {
  const f = fake();
  assert.deepEqual(await publishThreadsOnce(input(), f.deps), { state: "published", permalink: "https://www.threads.net/p/1" });
  assert.equal(posts(f, "/threads").length, 1);
  assert.equal(posts(f, "/threads")[0].body.get("media_type"), "IMAGE");
  assert.equal(posts(f, "/threads_publish").length, 1);
});

test("여러 장: 항목들 + 묶음 하나, 글은 묶음에", async () => {
  const f = fake();
  assert.equal((await publishThreadsOnce(input(3), f.deps)).state, "published");
  const made = posts(f, "/threads");
  assert.equal(made.length, 4);
  assert.equal(made[3].body.get("media_type"), "CAROUSEL");
  assert.equal(made[3].body.get("text"), "오늘의 화보");
});

test("10분 안에 같은 글이 있으면 올리지 않는다", async () => {
  const f = fake({ recent: () => ok({ data: [post("오늘의  화보", 60_000, "https://x")] }) });
  assert.deepEqual(await publishThreadsOnce(input(), f.deps), { state: "duplicate", permalink: "https://x" });
  assert.equal(f.calls.filter((c) => c.method === "POST").length, 0);
});

test("11분 전 같은 글은 막지 않는다", async () => {
  const f = fake({ recent: () => ok({ data: [post("오늘의 화보", 660_000)] }) });
  assert.equal((await publishThreadsOnce(input(), f.deps)).state, "published");
});

test("최근 글을 확인하지 못하면 올리지 않는다", async () => {
  const f = fake({ recent: () => bad(500) });
  assert.equal((await publishThreadsOnce(input(), f.deps)).state, "failed");
  assert.equal(f.calls.filter((c) => c.method === "POST").length, 0);
});

test("사진 처리 실패·시간 초과면 게시 요청 0", async () => {
  for (const status of ["ERROR", "IN_PROGRESS"]) {
    const f = fake({ status: () => ok({ status }) });
    assert.equal((await publishThreadsOnce(input(), f.deps)).state, "failed", status);
    assert.equal(posts(f, "/threads_publish").length, 0, status);
  }
});

test("게시 응답이 끊겨도 올라간 것을 찾으면 성공, 다시 보내지 않는다", async () => {
  const f = fake({
    publish: () => { throw new Error("socket"); },
    recent: (published) => ok({ data: published ? [post("오늘의 화보", 0, "https://y")] : [] }),
  });
  assert.deepEqual(await publishThreadsOnce(input(), f.deps), { state: "published", permalink: "https://y" });
  assert.equal(posts(f, "/threads_publish").length, 1);
});

test("게시 결과를 모르면 unknown, 다시 보내지 않는다", async () => {
  const f = fake({ publish: () => bad(500) });
  assert.equal((await publishThreadsOnce(input(), f.deps)).state, "unknown");
  assert.equal(posts(f, "/threads_publish").length, 1);
});

test("게시가 거절되면 failed, 토큰은 새지 않는다", async () => {
  const f = fake({ publish: () => bad(400, "bad TOKEN here") });
  const r = await publishThreadsOnce(input(), f.deps);
  assert.equal(r.state, "failed");
  assert.equal(JSON.stringify(r).includes("TOKEN"), false);
});

test("글자 수: 한글 1, 이모지는 UTF-8 바이트", () => {
  assert.equal(THREADS_MAX_TEXT, 500);
  assert.equal(threadsTextLength("가나 ab"), 5);
  assert.equal(threadsTextLength("🫧"), 4);
  assert.equal(threadsTextLength("☕️"), 6);
});

test("경로: 권한 → 본인 연결 → 본인 사진 경로, 사진은 항상 지움", () => {
  const s = readFileSync(new URL("../src/app/api/threads/publish/route.ts", import.meta.url), "utf8");
  assert.ok(s.indexOf("checkProgramAccessApi()") > 0 && s.indexOf("checkProgramAccessApi()") < s.indexOf("await getMemberAccount("));
  assert.match(s, /validInstaPaths\(userId, paths\)/);
  assert.match(s, /getMemberAccount\(admin, userId, "threads"/);
  assert.match(s, /finally \{\s*await removeImages\(paths\)/);
});

test("올리기 한 칸: 플랫폼 선택, 쓰레드는 자르지 않고 확인 뒤에만", () => {
  const read = (f) => readFileSync(new URL(`../src/components/${f}.tsx`, import.meta.url), "utf8");
  assert.match(read("ImageDisplay"), /<PlatformPublishPanel/);
  const p = read("ThreadsPublishPanel");
  assert.match(p, /toFeedJpeg\(p\.url, "original"\)/);
  assert.match(p, /disabled=\{!confirmed/);
});
