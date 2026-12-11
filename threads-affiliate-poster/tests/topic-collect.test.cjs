// 2026-12-06 게시글 주제 수집(쓰레드 포스팅에서 이식) 보안 합성 시험 — Master msg_0657f70f06b1.
// DNS 조회와 fetch는 모두 가짜다. 실제 내부 서비스·외부 사이트·AI·DB에는 요청하지 않는다.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const SRC = path.join(__dirname, "../src");
function load(rel, { mocks = {}, fetch } = {}) {
  const source = fs.readFileSync(path.join(SRC, rel), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  const req = (id) => (id === "server-only" ? {} : id in mocks ? mocks[id] : require(id));
  const context = { module, exports: module.exports, require: req, fetch, URL, URLSearchParams, AbortSignal, Response, Headers, TextDecoder, TextEncoder, Uint8Array, ArrayBuffer, Date, JSON, Math, Promise, Error, TypeError, Set, Map, Number, String, Array, Object, RegExp, Boolean, Symbol, console: { error() {}, log() {}, warn() {} }, setTimeout, clearTimeout, process: { env: {} } };
  vm.runInNewContext(compiled, context, { filename: rel });
  return module.exports;
}

// 가짜 DNS: 공개 이름은 공개 IP, evil-*는 사설 IP
const fakeDns = {
  lookup: async (host) => {
    if (host.startsWith("evil-")) return [{ address: "10.0.0.7", family: 4 }];
    if (host === "nowhere.test") { const e = new Error("ENOTFOUND"); e.code = "ENOTFOUND"; throw e; }
    return [{ address: "93.184.216.34", family: 4 }];
  },
};

function loadCollector(fetchImpl) {
  const calls = [];
  const fetch = async (url, init) => { calls.push(String(url)); return fetchImpl(String(url), init, calls.length); };
  const safe = load("lib/safeFetch.ts", { mocks: { "node:dns/promises": fakeDns }, fetch });
  const collector = load("lib/topics/collector.ts", {
    fetch,
    mocks: {
      "@/lib/safeFetch": safe,
      "./formatContent": load("lib/topics/formatContent.ts"),
      "./textModels": load("lib/topics/textModels.ts"),
      "@/lib/perplexityErrors": load("lib/perplexityErrors.ts"),
      "@/lib/perplexityModels": load("lib/perplexityModels.ts"),
    },
  });
  return { collector, calls, safe };
}

const html = (body) => new Response(`<html><body><article>${body}</article></body></html>`, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });

test("비공개·특수 주소와 http(s)가 아닌 주소는 요청 전에 막는다", async () => {
  const { collector, calls } = loadCollector(() => html("x"));
  const blocked = ["http://127.0.0.1/", "http://localhost:3000/", "http://10.0.0.5/", "http://192.168.0.1/admin", "http://172.16.0.1/", "http://169.254.169.254/latest/meta-data", "http://100.64.0.1/", "http://[::1]/", "http://0.0.0.0/", "file:///etc/passwd", "ftp://example.com/", "http://user:pw@example.com/", "http://evil-internal.example/"];
  for (const url of blocked) {
    await assert.rejects(() => collector.fetchUrlText(url), (e) => e instanceof collector.TopicUserError && /내부|사설|http 또는 https|인증 정보|URL|주소/.test(e.message), url);
  }
  assert.equal(calls.length, 0, "막힌 주소는 fetch를 한 번도 부르지 않아야 함");
});

test("리디렉션 목적지도 매번 검사한다(사설 IP·사설로 풀리는 이름·횟수 초과)", async () => {
  for (const target of ["http://127.0.0.1/admin", "http://169.254.169.254/", "http://evil-redirect.example/"]) {
    const { collector, calls } = loadCollector((url, _i, n) => (n === 1 ? new Response(null, { status: 302, headers: { location: target } }) : html("내부 응답")));
    await assert.rejects(() => collector.fetchUrlText("https://public.example/a"), collector.TopicUserError, target);
    assert.equal(calls.length, 1, `${target}로는 두 번째 요청을 보내지 않아야 함`);
  }
  const loop = loadCollector((url, _i, n) => new Response(null, { status: 302, headers: { location: `https://public.example/r${n}` } }));
  await assert.rejects(() => loop.collector.fetchUrlText("https://public.example/start"), /리디렉트가 너무 많습니다/);
});

test("시간·본문 크기 제한, 연결 오류 원문은 숨긴다", async () => {
  const timeout = loadCollector(() => { const e = new Error("The operation was aborted due to timeout"); e.name = "TimeoutError"; throw e; });
  await assert.rejects(() => timeout.collector.fetchUrlText("https://public.example/slow"), (e) => e instanceof timeout.collector.TopicUserError && /15초/.test(e.message));
  assert.equal(timeout.collector.FETCH_TIMEOUT_MS, 15000);

  const raw = loadCollector(() => { throw new Error("connect ECONNREFUSED 10.1.2.3:5432 internal-db"); });
  await assert.rejects(() => raw.collector.fetchUrlText("https://public.example/x"), (e) => e instanceof raw.collector.TopicUserError && !/ECONNREFUSED|10\.1\.2\.3|internal-db/.test(e.message));

  const big = loadCollector(() => new Response(new Uint8Array(3 * 1024 * 1024 + 10), { status: 200 }));
  await assert.rejects(() => big.collector.fetchUrlText("https://public.example/big"), /3MB/);
  const declared = loadCollector(() => new Response("x", { status: 200, headers: { "content-length": String(3 * 1024 * 1024 + 1) } }));
  await assert.rejects(() => declared.collector.fetchUrlText("https://public.example/big2"), /3MB/);

  const notFound = loadCollector(() => new Response("no", { status: 404 }));
  await assert.rejects(() => notFound.collector.fetchUrlText("https://public.example/404"), /\(404\)/);
});

test("공개 주소는 정상 수집하고, 목록 페이지에서 따라간 링크도 같은 검사를 거친다", async () => {
  const ok = loadCollector(() => html("<h1>제목</h1><p>본문 내용입니다.</p>"));
  const text = await ok.collector.fetchUrlText("https://public.example/post");
  assert.match(text, /본문 내용입니다/);
  // 링크 추출 뒤 각 글은 fetchUrlText(=같은 safeFetch)로 가져온다 — 목록에 사설 주소 링크가 섞여도 막힘
  const links = ok.collector.extractArticleLinks('<a href="http://10.0.0.9/x">내부 링크 제목입니다 충분히 긴 제목</a>', "https://public.example/list");
  for (const link of links) await assert.rejects(() => ok.collector.fetchUrlText(link.url), ok.collector.TopicUserError);
});

// ---- 서버 동작: 회원 격리·오류 문구 ----
function fakeSupabase({ categories = [], insertError = null } = {}) {
  const ops = [];
  function builder(table) {
    const state = { table, filters: {}, op: "select", payload: null };
    const b = {
      select() { return b; },
      order() { return b; },
      in(col, v) { state.filters[col] = v; return b; },
      eq(col, v) { state.filters[col] = v; return b; },
      update(p) { state.op = "update"; state.payload = p; return b; },
      insert(p) { state.op = "insert"; state.payload = p; return b; },
      delete() { state.op = "delete"; return b; },
      async maybeSingle() {
        ops.push({ ...state });
        if (table === "threads_categories") {
          const row = categories.find((c) => c.id === state.filters.id && c.user_id === state.filters.user_id);
          return { data: row ? { id: row.id } : null, error: null };
        }
        return { data: null, error: null };
      },
      then(resolve) {
        ops.push({ ...state });
        resolve({ data: [], error: state.op === "insert" ? insertError : null });
      },
    };
    return b;
  }
  return { client: { from: builder }, ops };
}

function loadActions({ supabase, fetchImpl, openaiKey = "sk-test" }) {
  const { collector } = loadCollector(fetchImpl);
  return load("lib/actions/topics.ts", {
    mocks: {
      "next/cache": { revalidatePath() {} },
      "@/lib/access": { requireProgramAccess: async () => ({ id: "member-a" }) },
      "@/lib/supabase/server": { createClient: async () => supabase.client },
      "@/lib/apiKeys": { resolveApiKey: async (_s, _u, provider) => (provider === "openai" ? openaiKey : null) },
      "@/lib/topics/collector": collector,
      "@/lib/expectedMember": load("lib/expectedMember.ts"),
      "@/lib/perplexityErrors": load("lib/perplexityErrors.ts"),
      "@/lib/perplexityModels": load("lib/perplexityModels.ts"),
    },
  });
}

const form = (obj) => { const f = new FormData(); for (const [k, v] of Object.entries(obj)) (Array.isArray(v) ? v : [v]).forEach((x) => f.append(k, x)); return f; };

test("다른 회원의 카테고리 번호로는 주제를 옮기지 못한다(공용 표 격리)", async () => {
  const supabase = fakeSupabase({ categories: [{ id: "cat-mine", user_id: "member-a" }, { id: "cat-other", user_id: "member-b" }] });
  const actions = loadActions({ supabase, fetchImpl: () => html("x") });
  const denied = await actions.moveCandidatesToCategoryAction(form({ ids: ["c1"], categoryId: "cat-other" }));
  assert.match(denied.error, /카테고리를 찾을 수 없습니다/);
  assert.equal(supabase.ops.filter((o) => o.op === "update").length, 0, "남의 카테고리면 update 없음");
  const ok = await actions.moveCandidatesToCategoryAction(form({ ids: ["c1"], categoryId: "cat-mine" }));
  assert.equal(ok.count, 1);
  const upd = supabase.ops.find((o) => o.op === "update");
  assert.equal(upd.filters.user_id, "member-a", "update는 항상 본인 행만");
});

test("HTTP 수집: 내부 주소는 AI 호출 없이 거절, 오류 원문(DB·연결)은 회원에게 보이지 않는다", async () => {
  const supabase = fakeSupabase();
  const seen = [];
  const actions = loadActions({ supabase, fetchImpl: (url) => { seen.push(url); return html("x"); } });
  const blocked = await actions.collectFromHttpAction({}, form({ url: "http://169.254.169.254/latest/meta-data" }));
  assert.match(blocked.error, /내부|사설/);
  assert.equal(seen.length, 0, "내부 주소·OpenAI 모두 요청 없음");

  const raw = loadActions({ supabase: fakeSupabase(), fetchImpl: () => { throw new Error("getaddrinfo internal-host.corp ECONNRESET"); } });
  const hidden = await raw.collectFromHttpAction({}, form({ url: "https://public.example/a" }));
  assert.doesNotMatch(hidden.error, /internal-host|ECONNRESET|getaddrinfo/);

  // 수집·AI는 성공, DB 저장이 실패해도 DB 오류 원문은 숨김
  const dbFail = fakeSupabase({ insertError: { message: 'duplicate key value violates unique constraint "threads_candidates_pkey"' } });
  const aiJson = JSON.stringify({ candidates: [{ title: "주제", content: "초안", keywords: ["a"] }] });
  const dbActions = loadActions({
    supabase: dbFail,
    fetchImpl: (url) => (url.includes("api.openai.com") ? new Response(JSON.stringify({ choices: [{ message: { content: aiJson } }] }), { status: 200 }) : html("<p>본문입니다. 충분한 길이의 본문 텍스트.</p>")),
  });
  const dbResult = await dbActions.collectFromHttpAction({}, form({ url: "https://public.example/post" }));
  assert.ok(dbResult.error, "저장 실패는 오류로 돌려줌");
  assert.doesNotMatch(dbResult.error, /duplicate key|threads_candidates_pkey|constraint/);
});

test("남은 원문 노출 경로 없음(정적 확인)", () => {
  for (const rel of ["lib/actions/topics.ts", "lib/actions/topicCategories.ts", "lib/actions/topicNewsblur.ts"]) {
    const src = fs.readFileSync(path.join(SRC, rel), "utf8");
    assert.doesNotMatch(src, /\$\{error\.message\}|error:\s*error\.message|err instanceof Error \? err\.message/, rel);
  }
  const collector = fs.readFileSync(path.join(SRC, "lib/topics/collector.ts"), "utf8");
  assert.doesNotMatch(collector, /await fetch\(url/, "회원 주소는 일반 fetch로 가져오지 않음");
});

test("NewsBlur 피드 번호: 숫자만 허용, 기존 목록 응답의 번호는 그대로 동작", async () => {
  const seen = [];
  const { collector } = loadCollector((url) => { seen.push(url); return new Response(JSON.stringify({ stories: [{ story_title: "제목", story_content: "<p>본문</p>", story_permalink: "https://public.example/s" }] }), { status: 200 }); });
  for (const bad of ["../api/logout", "12?x=1", "12/../../x", "", "abc", "1".repeat(13)]) {
    await assert.rejects(() => collector.fetchNewsblurStories("sessionid=x", bad, 5), collector.TopicUserError, bad);
  }
  assert.equal(seen.length, 0, "잘못된 번호는 NewsBlur 요청 0");
  const f = loadCollector(() => new Response(JSON.stringify({ feeds: { 6245: { id: 6245, feed_title: "구독 1" } } }), { status: 200 }));
  const feeds = await f.collector.fetchNewsblurFeeds("sessionid=x");
  assert.equal(feeds[0].id, "6245");
  const items = await collector.fetchNewsblurStories("sessionid=x", feeds[0].id, 5);
  assert.equal(seen[0], "https://www.newsblur.com/reader/feed/6245");
  assert.ok(Array.isArray(items));
});
