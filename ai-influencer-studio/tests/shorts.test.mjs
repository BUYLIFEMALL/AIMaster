// 쇼츠·릴스 시험(모의 fetch) — 2026-11-23, CC-SNS-01, 주인님 「유투브 쇼츠, 인스타 릴스로도 올릴수 있게」.
// 실제 게시·외부 호출 0. ★ 이 시험으로 알 수 없는 것: 실제 영상 부호화, 실제 YouTube·Instagram 응답.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkShorts, checkYoutubeMeta, photoAt, photoRect, validReelPath, SHORTS_W, SHORTS_H } from "../src/lib/shorts/plan.ts";
import { publishReelOnce } from "../src/lib/shorts/reels.ts";

const UUID = "11111111-2222-3333-4444-555555555555";
const ok = (body) => new Response(JSON.stringify(body), { status: 200 });
const bad = (status, message = "no") => new Response(JSON.stringify({ error: { message } }), { status });
const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("길이: 1~10장, 전체 3~60초", () => {
  assert.equal(checkShorts(1, 3), null);
  assert.equal(checkShorts(10, 6), null);
  for (const [n, s] of [[0, 3], [11, 3], [1, 2], [10, 7]]) assert.ok(checkShorts(n, s), `${n}장 ${s}초`);
});

test("시각 → 사진, 마지막 프레임도 범위 안", () => {
  assert.deepEqual(photoAt(0, 3, 4), { index: 0, p: 0 });
  assert.equal(photoAt(4, 3, 4).index, 1);
  assert.equal(photoAt(12, 3, 4).index, 2);
});

test("9:16 사진은 꽉 채우고, 가로 사진은 잘라내지 않는다", () => {
  const tall = photoRect(3072, 5504, 0);
  assert.ok(tall.x <= 0 && tall.y <= 0 && tall.x + tall.w >= SHORTS_W && tall.y + tall.h >= SHORTS_H);
  const wide = photoRect(1600, 900, 0);
  assert.ok(Math.abs(wide.w - SHORTS_W) < 1 && wide.h < SHORTS_H);
});

test("릴스 파일 경로는 본인 폴더의 mp4 하나", () => {
  assert.equal(validReelPath("u1", `u1/influencer-insta/${UUID}/reel.mp4`), true);
  for (const p of [`u2/influencer-insta/${UUID}/reel.mp4`, "u1/influencer-insta/../reel.mp4", `u1/influencer-insta/${UUID}/01.jpg`, 1]) assert.equal(validReelPath("u1", p), false);
});

test("유튜브 글: 제목 100자·설명 5000바이트·꺾쇠 금지", () => {
  assert.equal(checkYoutubeMeta("오늘의 화보", "설명"), null);
  for (const [t, d] of [["", ""], ["가".repeat(101), ""], ["a<b", ""], ["a", "가".repeat(1700)]]) assert.ok(checkYoutubeMeta(t, d));
});

function fake(over = {}) {
  const calls = [];
  let published = false;
  const fetchImpl = async (url, init = {}) => {
    const path = new URL(url).pathname;
    calls.push({ path, method: init.method ?? "GET", body: new URLSearchParams(init.body ?? "") });
    if (path.endsWith("/media_publish")) {
      published = true;
      return over.publish ? over.publish() : ok({ id: "M1" });
    }
    if (path.endsWith("/media")) return ok({ id: "C1" });
    if (path.endsWith("/C1")) return over.status ? over.status() : ok({ status_code: "FINISHED" });
    return ok({ permalink: "https://instagram/r" });
  };
  let t = 0;
  return { calls, deps: { fetchImpl, now: () => t, sleep: async (ms) => { t += ms; }, findSame: async () => (over.same ? over.same(published) : null) } };
}
const reel = { base: "https://graph.instagram.com/v25.0", igUserId: "IG", accessToken: "TOKEN", videoUrl: "https://cdn/reel.mp4", caption: "오늘" };
const sent = (f, end) => f.calls.filter((c) => c.method === "POST" && c.path.endsWith(end));

test("릴스: REELS·AI 표시, 게시 한 번", async () => {
  const f = fake();
  assert.deepEqual(await publishReelOnce(reel, f.deps), { state: "published", permalink: "https://instagram/r" });
  const body = sent(f, "/media")[0].body;
  assert.equal(body.get("media_type"), "REELS");
  assert.equal(body.get("is_ai_generated"), "true");
  assert.equal(sent(f, "/media_publish").length, 1);
});

test("릴스: 같은 글이 있으면 요청 0, 확인 실패도 요청 0", async () => {
  const dup = fake({ same: () => ({ permalink: "https://old" }) });
  assert.deepEqual(await publishReelOnce(reel, dup.deps), { state: "duplicate", permalink: "https://old" });
  const broken = fake({ same: () => { throw new Error("조회 실패"); } });
  assert.equal((await publishReelOnce(reel, broken.deps)).state, "failed");
  assert.equal(dup.calls.length + broken.calls.length, 0);
});

test("릴스: 처리 실패·시간 초과면 게시 0", async () => {
  for (const code of ["ERROR", "IN_PROGRESS"]) {
    const f = fake({ status: () => ok({ status_code: code }) });
    assert.equal((await publishReelOnce(reel, f.deps)).state, "failed");
    assert.equal(sent(f, "/media_publish").length, 0);
  }
});

test("릴스: 게시 결과를 모르면 unknown, 거절이면 failed — 다시 보내지 않고 토큰도 새지 않는다", async () => {
  for (const [status, state] of [[500, "unknown"], [400, "failed"]]) {
    const f = fake({ publish: () => bad(status, "TOKEN") });
    const r = await publishReelOnce(reel, f.deps);
    assert.equal(r.state, state);
    assert.equal(JSON.stringify(r).includes("TOKEN"), false);
    assert.equal(sent(f, "/media_publish").length, 1);
  }
});

test("경로: 권한 확인, 본인 앱으로만 갱신, AI 표시", () => {
  const y = read("app/api/shorts/youtube/route.ts");
  assert.ok(y.indexOf("checkProgramAccessApi()") < y.indexOf("await getMemberAccount("));
  assert.match(y, /appRef !== clientId/);
  assert.match(y, /containsSyntheticMedia: true/);
  const r = read("app/api/shorts/reels/route.ts");
  assert.match(r, /validReelPath\(userId, /);
  assert.match(r, /finally \{\s*await removeImages\(/);
});

test("화면: 유튜브 기본 비공개, 확인 뒤에만, 틱톡은 내려받기", () => {
  const p = read("components/ShortsPublishPanel.tsx");
  assert.match(p, /useState<Privacy>\("private"\)/);
  assert.equal((p.match(/disabled=\{!!busy \|\| !(ytOk|reelOk)/g) ?? []).length, 2);
  assert.match(p, /MP4 내려받기/);
  assert.equal(/fixed inset-0|\balert\(|\bconfirm\(/.test(p), false);
});
