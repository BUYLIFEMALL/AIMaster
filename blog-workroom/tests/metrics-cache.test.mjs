// 2026-11-24 (CC-BLOG-01, IMP-06): 같은 회원이 같은 검색어를 10분 안에 다시 물으면 네이버 API를 다시 부르지 않는다.
// 회원끼리 결과를 나누지 않고, 실패한 값은 기억하지 않는다. DB 저장 없음(서버 메모리만).
import test from "node:test";
import assert from "node:assert/strict";
import { createMetricsCache, metricsCache } from "../src/lib/metricsCache.ts";
import { keywordMetrics } from "../src/lib/metrics.ts";

const vol = (keyword, total = 1000) => ({ keyword, pc: total / 2, mobile: total / 2, total, compIdx: "낮음" });

test("remembers volume and docs per user for the TTL", () => {
  let now = 1_000;
  const c = createMetricsCache({ ttlMs: 600_000, now: () => now });
  c.setVolume("u1", "캠핑 의자", vol("캠핑 의자"));
  c.setDocs("u1", "캠핑 의자", 3400);
  assert.equal(c.getVolume("u1", "캠핑의자")?.total, 1000, "spaces and case are ignored");
  assert.equal(c.getDocs("u1", "캠핑 의자"), 3400);
  now += 599_999;
  assert.equal(c.getDocs("u1", "캠핑 의자"), 3400);
  now += 2;
  assert.equal(c.getDocs("u1", "캠핑 의자"), undefined, "expired after 10 minutes");
  assert.equal(c.getVolume("u1", "캠핑 의자"), undefined);
});

test("never shares results between members", () => {
  const c = createMetricsCache();
  c.setVolume("u1", "캠핑 의자", vol("캠핑 의자"));
  c.setDocs("u1", "캠핑 의자", 3400);
  assert.equal(c.getVolume("u2", "캠핑 의자"), undefined);
  assert.equal(c.getDocs("u2", "캠핑 의자"), undefined);
  assert.equal(c.getVolume("", "캠핑 의자"), undefined, "no user id means no cache");
});

test("does not remember failed document counts and keeps a size cap", () => {
  const c = createMetricsCache({ maxEntries: 3 });
  c.setDocs("u1", "a", null);
  assert.equal(c.getDocs("u1", "a"), undefined);
  for (const k of ["a", "b", "c", "d"]) c.setDocs("u1", k, 1);
  assert.equal(c.getDocs("u1", "a"), undefined, "oldest entry is dropped");
  assert.equal(c.getDocs("u1", "d"), 1);
});

// ---- keywordMetrics가 실제로 API를 덜 부르는지(가짜 fetch) ----
const ads = { apiKey: "k", secretKey: "s", customerId: "c" };
const naver = { clientId: "id", clientSecret: "sec" };

function stubFetch() {
  const calls = { ads: 0, blog: 0 };
  const orig = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/keywordstool")) {
      calls.ads++;
      const hint = decodeURIComponent(new URL(u).searchParams.get("hintKeywords") ?? "");
      const list = hint.split(",").filter(Boolean).map((k) => ({ relKeyword: k, monthlyPcQcCnt: 500, monthlyMobileQcCnt: 500, compIdx: "낮음" }));
      list.push({ relKeyword: "연관어", monthlyPcQcCnt: 10, monthlyMobileQcCnt: 10, compIdx: "낮음" });
      return new Response(JSON.stringify({ keywordList: list }), { status: 200 });
    }
    calls.blog++;
    return new Response(JSON.stringify({ total: 3400, items: [] }), { status: 200 });
  };
  return { calls, restore: () => { globalThis.fetch = orig; } };
}

test("second lookup by the same member skips Naver; another member still calls", async () => {
  metricsCache.clear();
  const f = stubFetch();
  try {
    const first = await keywordMetrics(ads, naver, ["캠핑 의자", "캠핑 테이블"], { userId: "u1" });
    assert.deepEqual(f.calls, { ads: 1, blog: 2 });
    const again = await keywordMetrics(ads, naver, ["캠핑의자", "캠핑 테이블"], { userId: "u1" });
    assert.deepEqual(f.calls, { ads: 1, blog: 2 }, "no new calls for the same member");
    assert.deepEqual(again.metrics.map((m) => [m.total, m.docs]), first.metrics.map((m) => [m.total, m.docs]));
    await keywordMetrics(ads, naver, ["캠핑 의자"], { userId: "u2" });
    assert.deepEqual(f.calls, { ads: 2, blog: 3 }, "other member is not served from u1's cache");
  } finally { f.restore(); }
});

test("related lookups still call ads for related words but reuse document counts", async () => {
  metricsCache.clear();
  const f = stubFetch();
  try {
    await keywordMetrics(ads, naver, ["캠핑 의자"], { userId: "u1" });
    const r = await keywordMetrics(ads, naver, ["캠핑 의자"], { userId: "u1", withRelated: true });
    assert.equal(f.calls.ads, 2, "related words need a fresh ads call");
    assert.equal(f.calls.blog, 1, "document count reused");
    assert.ok(r.related.some((k) => k.keyword === "연관어"));
  } finally { f.restore(); }
});

test("without a user id nothing is cached (old behaviour)", async () => {
  metricsCache.clear();
  const f = stubFetch();
  try {
    await keywordMetrics(ads, naver, ["캠핑 의자"]);
    await keywordMetrics(ads, naver, ["캠핑 의자"]);
    assert.deepEqual(f.calls, { ads: 2, blog: 2 });
  } finally { f.restore(); }
});
