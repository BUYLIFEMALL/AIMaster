// 2026-11-27 RE-PPLX-ERROR-REDACTION-ISOLATED (Master msg_e3812b815006): 실거래 분석의 시장 분위기 조사(Perplexity) 실패 문구에
// 응답 본문·키 조각·영어 원문이 들어가지 않는지, 기존 Sonar 요청·회원별 캐시·성공 때만 저장·재시도 0이 그대로인지 확인한다.
// 외부 호출 0 — fetch·Supabase는 가짜. 실행: node --test tests/perplexitySentiment.test.mjs
// (선택) PPLX_BASELINE_SENTIMENT=<수정 전 sentiment.ts 경로>를 주면 수정 전과 요청 본문이 같은지도 대조한다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = new URL("../src/", import.meta.url);
// 시험 전용 불러오기 규칙: server-only는 빈 모듈, @/ 별칭과 확장자 없는 상대 경로는 .ts로 찾는다(앱 빌드 설정은 건드리지 않음).
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "server-only") return { url: "data:text/javascript,", format: "module", shortCircuit: true };
    let target = null;
    if (specifier.startsWith("@/")) target = new URL(specifier.slice(2), SRC);
    else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.endsWith(".ts")) target = new URL(specifier, context.parentURL);
    if (target && !/\.[cm]?[jt]s$/.test(target.pathname) && existsSync(fileURLToPath(target) + ".ts")) {
      return { url: target.href + ".ts", shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { getDistrictSentiment } = await import("../src/lib/ai/sentiment.ts");
const { classifyPerplexityError, perplexityErrorMessage } = await import("../src/lib/ai/perplexityErrors.ts");

const SECRET = "pplx-TESTSECRET0123456789abcdef";
const LEAK_BODY = JSON.stringify({ error: { message: `Invalid API key provided: ${SECRET}. Visit https://www.perplexity.ai/settings/api`, type: "invalid_api_key", code: 401 } });
const LEAKS = [SECRET, "pplx-", "Invalid API key", "perplexity.ai/settings", "<html>", "Bad gateway", "insufficient", "requires usage tier", "fetch failed", "Unexpected token"];

function fakeDb(cached) {
  const calls = { selects: [], upserts: [] };
  const db = {
    from(table) {
      const q = { table, filters: [] };
      return {
        select(cols) { q.cols = cols; return this; },
        eq(k, v) { q.filters.push([k, v]); return this; },
        async maybeSingle() { calls.selects.push(q); return { data: cached, error: null }; },
        async upsert(row, opts) { calls.upserts.push({ table, row, opts }); return { error: null }; },
      };
    },
  };
  return { db, calls };
}

function stubFetch(reply) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (reply instanceof Error) throw reply;
    return new Response(reply.body, { status: reply.status, headers: { "content-type": reply.type ?? "application/json" } });
  };
  return calls;
}

function captureLogs() {
  const logs = [];
  const orig = console.error;
  console.error = (...a) => logs.push(a.map(String).join(" "));
  return { logs, restore: () => { console.error = orig; } };
}

const today = () => new Date().toISOString().slice(0, 10);

async function runFailure(reply) {
  const { db, calls: dbCalls } = fakeDb(null);
  const fetchCalls = stubFetch(reply);
  const cap = captureLogs();
  let err;
  try {
    await getDistrictSentiment(db, "user-1", "강남구", SECRET);
  } catch (e) {
    err = e;
  } finally {
    cap.restore();
  }
  assert.ok(err instanceof Error, "실패는 오류로 던져야 함");
  return { err, dbCalls, fetchCalls, logs: cap.logs };
}

function assertNoLeak(text, label) {
  for (const leak of LEAKS) assert.ok(!text.includes(leak), `${label}에 원문 조각 「${leak}」`);
}

const STATUS_CASES = [
  { name: "401 키 오류", status: 401, body: LEAK_BODY, expect: /인증에 실패/ },
  { name: "402 잔액(이유 없음)", status: 402, body: JSON.stringify({ error: { message: "insufficient credits on account pplx-TESTSECRET0123456789abcdef" } }), expect: /잔액이 부족/ },
  { name: "402 등급", status: 402, body: JSON.stringify({ error: { message: "This model requires usage tier 3 or higher, and your organization is on tier 1." } }), expect: /사용 등급.*필요 Tier 3 · 현재 Tier 1/ },
  { name: "403 권한", status: 403, body: JSON.stringify({ error: { message: `Invalid API key provided: ${SECRET} is not allowed`, type: "permission_denied" } }), expect: /허용하지 않았습니다\(403\)/ },
  { name: "429 한도", status: 429, body: JSON.stringify({ error: { message: `Invalid API key provided: ${SECRET} rate limited`, type: "rate_limit_exceeded" } }), expect: /호출 한도/ },
  { name: "500 서버", status: 500, body: "<html>Bad gateway</html>", type: "text/html", expect: /^Perplexity 검색이 실패했습니다\(500\)/ },
];

for (const c of STATUS_CASES) {
  test(`상태 오류 ${c.name}: 고정 한국어 안내, 원문·키 없음, 저장 0·호출 1(재시도 0)`, async () => {
    const { err, dbCalls, fetchCalls, logs } = await runFailure({ status: c.status, body: c.body, type: c.type });
    assert.equal(err.name, "PerplexityRequestError");
    assert.match(err.message, c.expect);
    assert.equal(err.message, perplexityErrorMessage(classifyPerplexityError(c.status, c.body, "sonar")));
    assertNoLeak(err.message, "오류 문구");
    assertNoLeak(JSON.stringify(err), "오류 객체");
    for (const l of logs) assertNoLeak(l, "서버 로그");
    assert.ok(logs.some((l) => l.includes(`status=${c.status}`)), "로그에 상태만 남김");
    assert.equal(fetchCalls.length, 1);
    assert.equal(dbCalls.upserts.length, 0);
  });
}

test("연결 실패: 고정 한국어 문구, 원문 없음, 저장 0·호출 1", async () => {
  const { err, dbCalls, fetchCalls, logs } = await runFailure(new TypeError(`fetch failed (${SECRET})`));
  assert.equal(err.message, "Perplexity 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  for (const l of logs) assertNoLeak(l, "서버 로그");
  assert.equal(fetchCalls.length, 1);
  assert.equal(dbCalls.upserts.length, 0);
});

test("응답 JSON 깨짐: 고정 한국어 문구, 저장 0", async () => {
  const { err, dbCalls, logs } = await runFailure({ status: 200, body: "not json <html>", type: "text/plain" });
  assert.equal(err.message, "Perplexity 응답을 해석하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  for (const l of logs) assertNoLeak(l, "서버 로그");
  assert.equal(dbCalls.upserts.length, 0);
});

test("빈 응답: 기존 문구 그대로, 저장 0", async () => {
  const { err, dbCalls } = await runFailure({ status: 200, body: JSON.stringify({ choices: [{ message: { content: "   " } }] }) });
  assert.equal(err.message, "Perplexity가 빈 응답을 반환했습니다.");
  assert.equal(dbCalls.upserts.length, 0);
});

test("캐시 적중: 호출 0·저장 0, 같은 회원·자치구·오늘 날짜로 조회", async () => {
  const { db, calls } = fakeDb({ content: "캐시된 분위기" });
  const fetchCalls = stubFetch({ status: 500, body: "should not be called" });
  const out = await getDistrictSentiment(db, "user-1", "강남구", SECRET);
  assert.equal(out, "캐시된 분위기");
  assert.equal(fetchCalls.length, 0);
  assert.equal(calls.upserts.length, 0);
  assert.equal(calls.selects[0].table, "real_estate_district_sentiment");
  assert.deepEqual(calls.selects[0].filters, [["user_id", "user-1"], ["sgg_nm", "강남구"], ["sentiment_date", today()]]);
});

test("캐시 없음·성공: 호출 1·저장 1(회원별 키), 반환값 그대로, Sonar 요청 본문 유지", async () => {
  const { db, calls } = fakeDb(null);
  const fetchCalls = stubFetch({ status: 200, body: JSON.stringify({ choices: [{ message: { content: "  강남구 분위기 요약  " } }] }) });
  const out = await getDistrictSentiment(db, "user-1", "강남구", SECRET);
  assert.equal(out, "강남구 분위기 요약");
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].url, "https://api.perplexity.ai/chat/completions");
  assert.equal(fetchCalls[0].init.method, "POST");
  assert.equal(fetchCalls[0].init.headers.Authorization, `Bearer ${SECRET}`);
  const body = JSON.parse(fetchCalls[0].init.body);
  assert.equal(body.model, "sonar");
  assert.equal(body.temperature, 0.3);
  assert.equal(body.search_recency_filter, "week");
  assert.equal(body.messages.length, 1);
  assert.match(body.messages[0].content, new RegExp(`현재 연도는 ${today().slice(0, 4)}년`));
  assert.match(body.messages[0].content, /강남구 지역의 부동산 분위기/);
  assert.equal(calls.upserts.length, 1);
  assert.deepEqual(calls.upserts[0].row, { user_id: "user-1", sgg_nm: "강남구", sentiment_date: today(), content: "강남구 분위기 요약" });
  assert.deepEqual(calls.upserts[0].opts, { onConflict: "user_id,sgg_nm,sentiment_date" });
});

test("수정 전 파일과 성공 요청 본문이 같다(PPLX_BASELINE_SENTIMENT가 있을 때)", async (t) => {
  const base = process.env.PPLX_BASELINE_SENTIMENT;
  if (!base) return t.skip("수정 전 파일 경로가 없어 건너뜀");
  const { getDistrictSentiment: before } = await import(pathToFileURL(base).href);
  const reply = { status: 200, body: JSON.stringify({ choices: [{ message: { content: "결과" } }] }) };
  const a = stubFetch(reply);
  await before(fakeDb(null).db, "user-1", "마포구", SECRET);
  const b = stubFetch(reply);
  await getDistrictSentiment(fakeDb(null).db, "user-1", "마포구", SECRET);
  assert.equal(b[0].url, a[0].url);
  assert.deepEqual(b[0].init.headers, a[0].init.headers);
  assert.equal(b[0].init.method, a[0].init.method);
  assert.equal(b[0].init.body, a[0].init.body);
});

test("분석 흐름: 시장 조사가 실패하면 OpenAI 분석보다 먼저 멈춘다(호출 순서 유지)", () => {
  const src = readFileSync(new URL("../src/lib/actions/analysis.ts", import.meta.url), "utf8");
  const all = src.indexOf("await Promise.all([");
  const sentiment = src.indexOf("getDistrictSentiment(supabase, userId, listing.sgg_nm, perplexityKey)");
  const analyze = src.indexOf("await analyzeListing(");
  assert.ok(all > 0 && sentiment > all && analyze > sentiment, "Promise.all(시장 조사) 뒤에 analyzeListing");
});

test("sentiment.ts는 응답 본문을 오류 문구에 넣지 않는다", () => {
  const src = readFileSync(new URL("../src/lib/ai/sentiment.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /Perplexity 요청 실패 \(\$\{res\.status\}\): \$\{body\}/);
  assert.match(src, /new PerplexityRequestError\(res\.status, body, "sonar"\)/);
});

test("공용 사본이 기준 파일과 같다(저장소 안에서 실행할 때)", (t) => {
  const source = new URL("../../ai-auto-blog/utils/ai/perplexityErrors.ts", import.meta.url);
  if (!existsSync(fileURLToPath(source))) return t.skip("기준 파일이 없는 격리 폴더 — 해시로 따로 확인");
  const copy = readFileSync(new URL("../src/lib/ai/perplexityErrors.ts", import.meta.url), "utf8");
  assert.equal(copy.replace(/\r\n/g, "\n"), readFileSync(source, "utf8").replace(/\r\n/g, "\n"));
});
