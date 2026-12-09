import assert from "node:assert/strict";
import test, { mock } from "node:test";

const here = path => new URL(path, import.meta.url).href;
const userId = "22222222-2222-4222-8222-222222222222";
let access;
let keys;

mock.module(here("../../src/lib/access.ts"), {
  namedExports: { checkProgramAccessApi: async () => access },
});
mock.module(here("../../src/lib/apiKeys.ts"), {
  namedExports: {
    resolveApiKey: async (_client, member, provider) => {
      keys.lookups.push({ member, provider });
      return keys.value;
    },
  },
});
mock.module(here("../../src/lib/supabase/server.ts"), {
  namedExports: { createClient: async () => ({}) },
});

const { POST } = await import("../../src/app/api/candidates/youtube/route.ts");
const headers = { "content-type": "application/json", "x-expected-member": userId };
const request = (input, requestHeaders = headers) => new Request("http://localhost/api/candidates/youtube", {
  method: "POST",
  body: JSON.stringify(input),
  headers: requestHeaders,
});

test.beforeEach(() => {
  access = { allowed: true, user: { id: userId } };
  keys = { lookups: [], value: "synthetic-member-key" };
});

test("거부된 회원과 이전 계정 화면은 회원 키 조회 전 종료", async () => {
  access = { allowed: false, error: "시험용 이용 제한", status: 403 };
  assert.equal((await POST(request({ query: "홈카페" }))).status, 403);
  access = { allowed: true, user: { id: userId } };
  const response = await POST(request({ query: "홈카페" }, { ...headers, "x-expected-member": "previous-member" }));
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { code: "member_mismatch" });
  assert.deepEqual(keys.lookups, []);
});

test("잘못된 날짜와 역전된 기간은 회원 키를 읽지 않음", async () => {
  for (const body of [
    { query: "홈카페", dateFrom: "2026-02-30" },
    { query: "홈카페", dateFrom: "2026-12-08", dateTo: "2026-12-07" },
  ]) {
    assert.equal((await POST(request(body))).status, 400);
  }
  assert.deepEqual(keys.lookups, []);
});

test("본인 유튜브 키가 없으면 외부 호출 없이 등록 안내", async context => {
  keys.value = null;
  const fetchMock = context.mock.method(globalThis, "fetch", () => { throw Error("unexpected fetch"); });
  const response = await POST(request({ query: "홈카페" }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).needKey, true);
  assert.deepEqual(keys.lookups, [{ member: userId, provider: "youtube_api_key" }]);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("한국 날짜의 검색 결과를 영상·채널 실측 지표로 합침", async context => {
  const id = "abcDEF12345";
  const calls = [];
  context.mock.method(globalThis, "fetch", async value => {
    const url = new URL(value);
    assert.equal(url.hostname, "www.googleapis.com");
    assert.equal(url.searchParams.get("key"), "synthetic-member-key");
    const endpoint = url.pathname.split("/").at(-1);
    calls.push(endpoint);
    if (endpoint === "search") {
      assert.equal(url.searchParams.get("order"), "date");
      assert.equal(url.searchParams.get("q"), "홈카페");
      assert.equal(url.searchParams.get("publishedAfter"), "2026-12-06T15:00:00.000Z");
      assert.equal(url.searchParams.get("publishedBefore"), "2026-12-07T14:59:59.999Z");
      return Response.json({ items: [{ id: { videoId: id } }] });
    }
    if (endpoint === "videos") {
      assert.equal(url.searchParams.get("id"), id);
      return Response.json({ items: [{
        id, snippet: { title: "예시 영상", channelId: "test-channel", channelTitle: "예시 채널", publishedAt: "2026-12-07T01:00:00Z" },
        statistics: { viewCount: "60000", likeCount: "1000" }, contentDetails: { duration: "PT1M18S" },
      }] });
    }
    assert.equal(url.searchParams.get("id"), "test-channel");
    return Response.json({ items: [{
      id: "test-channel", statistics: { subscriberCount: "10000", viewCount: "100000", videoCount: "20" },
    }] });
  });
  const response = await POST(request({ query: " 홈카페 ", order: "date", dateFrom: "2026-12-07", dateTo: "2026-12-07" }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const { videos: [video] } = await response.json();
  assert.deepEqual(calls, ["search", "videos", "channels"]);
  assert.equal(video.id, id);
  assert.equal(video.durationSec, 78);
  assert.equal(video.vsRatio, 6);
  assert.equal(video.grade, "대박");
  assert.equal("apiKey" in video, false);
});

test("할당량 오류는 429로 안내하고 자동 재시도하지 않음", async context => {
  const fetchMock = context.mock.method(globalThis, "fetch", async () => Response.json({
    error: { errors: [{ reason: "quotaExceeded" }] },
  }, { status: 403 }));
  const response = await POST(request({ query: "홈카페" }));
  assert.equal(response.status, 429);
  assert.match((await response.json()).error, /일일 사용 한도/);
  assert.equal(fetchMock.mock.callCount(), 1);
});
