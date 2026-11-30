// 글 수집(🧲) 시험 — 기준 wp-blogger-auto/tests/collector.test.mjs를 SEO 스튜디오에 맞춰 옮기고 원고 연결(materialId)을 더함(2026-11-28).
// 외부 웹·피드·Perplexity·YouTube·Claude 호출은 모두 가짜(실제 네트워크·유료 호출 없음), DB도 가짜.
// 실제 코드는 TypeScript를 그대로 변환해 불러온다(@/ 경로·상대 경로 해석, "server-only"는 빈 모듈, 지정한 모듈만 가짜로 바꿈).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const APP = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const realRequire = createRequire(import.meta.url);

/** TypeScript 파일을 CommonJS로 변환해 불러온다. mocks의 키(import 문자열 그대로)는 가짜 모듈로 바꾼다. */
function loadTs(rel, mocks = {}, sourceOverride) {
  const cache = new Map();
  const resolveFile = (spec, fromDir) => {
    let base;
    if (spec.startsWith("@/")) base = path.join(APP, spec.slice(2));
    else if (spec.startsWith(".")) base = path.resolve(fromDir, spec);
    else return null;
    for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    return null;
  };
  const load = (file, src) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    const code = ts.transpileModule(src ?? fs.readFileSync(file, "utf8"), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    const req = (spec) => {
      if (Object.prototype.hasOwnProperty.call(mocks, spec)) return mocks[spec];
      if (spec === "server-only") return {};
      const f = resolveFile(spec, path.dirname(file));
      return f ? load(f) : realRequire(spec);
    };
    new Function("exports", "require", "module", code)(mod.exports, req, mod);
    return mod.exports;
  };
  return load(path.join(APP, rel), sourceOverride);
}

const NOW = Date.now();
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SLUG = "naver-blog-seo-studio";

// 가짜 DB — 표마다 배열, eq·gt·gte·in 조건, insert/update/upsert/delete, rpc(blog_edit_collected_materials의 버전 비교 흉내)
function fakeAdmin({ keys = { anthropic: "sk-ant-a" }, exempt = [] } = {}) {
  const tables = {
    user_api_keys: Object.entries(keys).map(([provider, api_key]) => ({ user_id: A, provider, api_key })),
    profiles: [A, B].map((id) => ({ id, retention_exempt: exempt.includes(id) })),
    blog_collected_materials: [], blog_content_categories: [],
  };
  const ops = []; const rpcs = [];
  let tick = 0;
  return {
    tables, ops, rpcs,
    async rpc(fn, args) {
      rpcs.push({ fn, args });
      if (fn !== "blog_edit_collected_materials" || !Array.isArray(args.p_changes)) return { data: null, error: { code: "22023" } };
      const rows = tables.blog_collected_materials;
      for (const c of args.p_changes) {
        const row = rows.find((r) => r.id === c.id && r.user_id === args.p_owner);
        if (!row || row.updated_at !== c.revision) return { data: null, error: { code: "P0001", message: "source_conflict" } };
      }
      for (const c of args.p_changes) {
        const row = rows.find((r) => r.id === c.id && r.user_id === args.p_owner);
        if (c.delete) rows.splice(rows.indexOf(row), 1);
        else { row.candidate = { ...row.candidate, ...c.fields }; row.updated_at = new Date(NOW + ++tick).toISOString(); }
      }
      return { data: null, error: null };
    },
    from(table) {
      const f = []; let op = "select", values = null;
      const q = {
        select() { return q; }, order() { return q; }, limit() { return q; },
        eq(k, v) { f.push((r) => r[k] === v); return q; }, gt(k, v) { f.push((r) => r[k] > v); return q; },
        gte(k, v) { f.push((r) => r[k] >= v); return q; }, in(k, vs) { f.push((r) => vs.includes(r[k])); return q; },
        insert(v) { op = "insert"; values = v; return q; }, update(v) { op = "update"; values = v; return q; },
        upsert(v) { op = "upsert"; values = v; return q; }, delete() { op = "delete"; return q; },
        single() { return finish(true); }, maybeSingle() { return finish(true); }, then(res, rej) { return finish(false).then(res, rej); },
      };
      async function finish(single) {
        const rows = tables[table];
        const hit = rows.filter((r) => f.every((fn) => fn(r)));
        ops.push({ table, op, values });
        if (op === "insert") {
          const list = (Array.isArray(values) ? values : [values]).map((v) => ({ updated_at: new Date(NOW).toISOString(), ...v }));
          rows.push(...list);
          return { data: Array.isArray(values) ? list : list[0], error: null };
        }
        if (op === "upsert") { for (const v of values) { const i = rows.findIndex((r) => r.user_id === v.user_id && r.id === v.id); if (i >= 0) rows[i] = { ...rows[i], ...v }; else rows.push(v); } return { data: values, error: null }; }
        if (op === "update") { hit.forEach((r) => Object.assign(r, values)); return { data: hit, error: null }; }
        if (op === "delete") { for (const h of hit) rows.splice(rows.indexOf(h), 1); return { data: hit, error: null }; }
        return { data: single ? hit[0] ?? null : hit, error: null };
      }
      return q;
    },
  };
}

const svc = loadTs("lib/collector/service.ts");
const eng = loadTs("lib/collector/collector.ts");
const mat = loadTs("lib/collector/collectedMaterials.ts");
const cats = loadTs("lib/collector/categories.ts");
const news = loadTs("lib/collector/googleNews.ts");
const handoff = loadTs("lib/collector/materialHandoff.ts");
const { DraftError } = loadTs("lib/collector/collectorError.ts");

const draftsOf = (n) => Array.from({ length: n }, (_, i) => ({ title: `글감 ${i + 1} 겨울 캠핑 장비`, content: "겨울 캠핑 장비 준비 요약입니다.", category: "생활/살림꿀팁", keywords: ["겨울 캠핑"], angle: "처음 가는 사람용" }));
function fakeStructure(calls) { return async (p) => { calls.push(p); return draftsOf(p.maxItems); }; }
const page = (html, finalUrl) => ({ html, finalUrl });
const ARTICLE = `<html><body><article>${"겨울 캠핑 장비는 바닥 단열과 침낭이 중요합니다. ".repeat(10)}</article></body></html>`;
const onlySeoSlug = (admin) => assert.ok(admin.tables.blog_collected_materials.length > 0 && admin.tables.blog_collected_materials.every((r) => r.source_slug === SLUG && r.user_id === A), "저장 행은 본인·source_slug=naver-blog-seo-studio만");

// ---------- 소스 7종 ----------
test("CO01 웹 주소(기사 1건) — 본문 읽기 → 본인 Claude로 정리 → 본인 글감 저장(30일 만료·원문 보관·SEO 출처 표시)", async () => {
  const admin = fakeAdmin(); const calls = []; const fetched = [];
  const r = await svc.runCollector(admin, A, { action: "url", url: "https://news.example.com/a/1", targetCategory: "IT/테크리뷰" }, { fetchPage: async (u) => { fetched.push(u); return page(ARTICLE, u); }, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200); assert.equal(r.body.count, 2);
  assert.deepEqual(fetched, ["https://news.example.com/a/1"]);
  assert.equal(calls[0].apiKey, "sk-ant-a"); assert.equal(calls[0].targetCategory, "IT/테크리뷰");
  const rows = admin.tables.blog_collected_materials;
  assert.equal(rows.length, 2); onlySeoSlug(admin);
  assert.equal(Date.parse(rows[0].expires_at) - Date.parse(rows[0].created_at), 30 * 86400000);
  assert.match(rows[0].candidate.source.text, /바닥 단열/); assert.equal(rows[0].candidate.source.ownerId, A);
  assert.ok(r.body.candidates.every((c) => c.source_slug === SLUG));
});

test("CO02 웹 주소(목록 페이지) — 같은 사이트 기사 링크를 최대 5개 읽음", async () => {
  const admin = fakeAdmin(); const calls = []; const fetched = [];
  const links = Array.from({ length: 6 }, (_, i) => `<a href="/news/2026112${i}0001">겨울 캠핑 기사 제목 ${i}</a>`).join("");
  const fetchPage = async (u) => { fetched.push(u); return u.endsWith("/list") ? page(`<body>${links}<a href="https://other.com/x/123456">외부 기사 제목</a></body>`, u) : page(ARTICLE, u); };
  const r = await svc.runCollector(admin, A, { action: "url", url: "https://news.example.com/list" }, { fetchPage, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200);
  assert.equal(fetched.length, 6, "목록 1번 + 기사 5개"); assert.ok(fetched.every((u) => u.startsWith("https://news.example.com")), "다른 사이트 링크는 읽지 않음");
  assert.match(calls[0].rawText, /\[기사 1\]/); onlySeoSlug(admin);
});

test("CO03 RSS — 피드 항목을 원문으로 저장, RSS가 아니면 저장 없음", async () => {
  const admin = fakeAdmin(); const calls = [];
  const rss = `<?xml version="1.0"?><rss><channel><item><title>겨울 캠핑 장비 가이드</title><link>https://blog.example.com/p/1</link><description>${"겨울 캠핑 장비 고르는 법을 정리했습니다. ".repeat(3)}</description></item></channel></rss>`;
  const r = await svc.runCollector(admin, A, { action: "rss", url: "https://blog.example.com/feed" }, { fetchPage: async (u) => page(rss, u), structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200); assert.equal(calls[0].maxItems, 1); onlySeoSlug(admin);
  assert.ok(admin.tables.blog_collected_materials[0].candidate.source.urls.includes("https://blog.example.com/p/1"));
  const before = admin.tables.blog_collected_materials.length;
  const bad = await svc.runCollector(admin, A, { action: "rss", url: "https://blog.example.com/x" }, { fetchPage: async (u) => page("<html></html>", u), structure: fakeStructure([]) });
  assert.equal(bad.status, 500); assert.match(bad.body.error, /RSS 또는 Atom/); assert.equal(admin.tables.blog_collected_materials.length, before);
});

test("CO04 구글 뉴스 분야별 화제 — 국내/해외 주소, 72시간 안·최대 5건, 키 불필요(정리만 Claude)", async () => {
  assert.match(news.newsFeedUrl({ topic: "BUSINESS", region: "ko" }), /topic\/BUSINESS\?hl=ko&gl=KR&ceid=KR:ko$/);
  assert.match(news.newsFeedUrl({ query: "전기차 보조금", region: "ko" }), /rss\/search\?q=%EC%A0%84/);
  const item = (i, hoursAgo) => `<item><title>뉴스 ${i} 제목 - 한빛일보</title><link>https://news.google.com/rss/articles/${i}</link><pubDate>${new Date(NOW - hoursAgo * 3600_000).toUTCString()}</pubDate><source>한빛일보</source><description>&lt;a href="x"&gt;뉴스 ${i} 제목&lt;/a&gt; 요약 문장</description></item>`;
  const xml = `<rss><channel>${[1, 2, 3, 4, 5, 6, 7].map((i) => item(i, i)).join("")}${item(9, 100)}</channel></rss>`;
  const items = news.parseTopicNews(xml, NOW);
  assert.equal(items.length, 5); assert.equal(items[0].title, "뉴스 1 제목"); assert.ok(!items.some((x) => x.title.includes("뉴스 9")), "72시간 넘은 기사 제외");
  const admin = fakeAdmin(); const calls = []; const urls = [];
  const r = await svc.runCollector(admin, A, { action: "news", topic: "TECHNOLOGY", region: "ko" }, { fetchPage: async (u) => { urls.push(u); return page(xml, u); }, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200); assert.match(urls[0], /topic\/TECHNOLOGY\?hl=ko/); onlySeoSlug(admin);
  const saved = admin.tables.blog_collected_materials[0].candidate;
  assert.equal(saved.method, "news"); assert.match(saved.source_input, /국내/); assert.match(saved.source.text, /한빛일보/);
  assert.equal((await svc.runCollector(admin, A, { action: "news", topic: "NAVER" }, { structure: fakeStructure([]) })).status, 400);
});

test("CO05 Perplexity — 본인 키 없으면 안내(외부 호출 없음), 있으면 Sonar 1회 + Claude 정리, 설정 오류는 호출 전에", async () => {
  const noKey = fakeAdmin(); let called = 0;
  const r1 = await svc.runCollector(noKey, A, { action: "perplexity", topic: "겨울 캠핑" }, { fetchApi: async () => { called++; }, structure: fakeStructure([]) });
  assert.equal(r1.status, 400); assert.equal(r1.body.code, "no_key"); assert.equal(called, 0);
  const admin = fakeAdmin({ keys: { anthropic: "sk-ant-a", perplexity: "pplx-a" } }); const sent = []; const calls = [];
  // 2026-11-28 B안: 기본 방식은 Agent API(/v1/agent, effort fast) 응답 모양(output[])으로 기대값만 바꿈
  const fetchApi = async (url, init) => { sent.push({ url, init }); return new Response(JSON.stringify({ status: "completed", output: [{ type: "search_results", results: [{ id: 1, url: "https://src.example.com/1", title: "t" }] }, { type: "message", content: [{ type: "output_text", text: "화제 보고서 본문 [1]", annotations: [] }] }] }), { status: 200 }); };
  const r2 = await svc.runCollector(admin, A, { action: "perplexity", topic: "겨울 캠핑" }, { fetchApi, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r2.status, 200); assert.equal(sent.length, 1); assert.match(sent[0].url, /\/v1\/agent$/);
  assert.equal(sent[0].init.headers.Authorization, "Bearer pplx-a"); onlySeoSlug(admin);
  assert.deepEqual(admin.tables.blog_collected_materials[0].candidate.source.urls, ["https://src.example.com/1"]);
  const bad = await svc.runCollector(admin, A, { action: "perplexity", topic: "x", perplexitySetting: { mode: "search_model", model: "gpt-x" } }, { fetchApi, structure: fakeStructure([]) });
  assert.equal(bad.status, 400); assert.equal(bad.body.code, "setting"); assert.equal(sent.length, 1, "설정 오류는 외부 호출 전에 막음");
  const r402 = await svc.runCollector(admin, A, { action: "perplexity", topic: "x" }, { fetchApi: async () => new Response("{}", { status: 402 }), structure: fakeStructure([]) });
  assert.equal(r402.status, 402); assert.equal(r402.body.code, "balance");
});

test("CO06 유튜브 쇼츠 검색·분석 — 본인 YouTube 키, 등급 계산, 검색은 저장 없음·분석 글감만 저장", async () => {
  const r0 = await svc.runCollector(fakeAdmin(), A, { action: "shorts_search", query: "캠핑" }, {});
  assert.equal(r0.status, 400); assert.equal(r0.body.needKey, true);
  const admin = fakeAdmin({ keys: { anthropic: "sk-ant-a", youtube_api_key: "yt-a" } }); const yt = [];
  const youtube = async (p, params, key) => {
    yt.push({ p, params, key });
    if (p === "search") return { items: [{ id: { videoId: "abcDEF12345" } }] };
    if (p === "videos" && params.part.includes("statistics")) return { items: [{ id: "abcDEF12345", snippet: { title: "캠핑 꿀팁", channelId: "c1", channelTitle: "캠핑TV", publishedAt: new Date(NOW - 86400000).toISOString() }, statistics: { viewCount: "500000", likeCount: "10", commentCount: "1" }, contentDetails: { duration: "PT45S" } }] };
    if (p === "channels") return { items: [{ id: "c1", statistics: { subscriberCount: "50000", viewCount: "1000000", videoCount: "10" } }] };
    if (p === "videos") return { items: [{ snippet: { description: "영상 설명" } }] };
    if (p === "commentThreads") return { items: [{ snippet: { topLevelComment: { snippet: { textOriginal: "도움 됐어요" } } } }] };
    return {};
  };
  const r1 = await svc.runCollector(admin, A, { action: "shorts_search", query: "캠핑" }, { youtube });
  assert.equal(r1.status, 200); assert.equal(r1.body.videos[0].grade, "초대박"); assert.equal(r1.body.videos[0].durationSec, 45);
  assert.ok(yt.every((c) => c.key === "yt-a")); assert.equal(admin.tables.blog_collected_materials.length, 0, "검색만으로는 저장 안 함");
  const calls = [];
  const r2 = await svc.runCollector(admin, A, { action: "shorts_analyze", video: r1.body.videos[0] }, { youtube, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r2.status, 200); assert.equal(calls[0].maxItems, 3); assert.match(calls[0].rawText, /도움 됐어요/); onlySeoSlug(admin);
  assert.match(admin.tables.blog_collected_materials[0].candidate.source.text, /영상 설명/);
});

test("CO07 메모 — 20자 미만은 400, 메모 원문이 근거", async () => {
  const admin = fakeAdmin(); const calls = [];
  const r0 = await svc.runCollector(admin, A, { action: "memo", memo: "짧음" }, { structure: fakeStructure(calls) });
  assert.equal(r0.status, 400); assert.equal(calls.length, 0);
  const memo = "작년 12월 강원도에서 직접 써 본 난로와 침낭 이야기를 정리하고 싶어요.";
  const r1 = await svc.runCollector(admin, A, { action: "memo", memo }, { structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r1.status, 200); onlySeoSlug(admin);
  assert.equal(admin.tables.blog_collected_materials[0].candidate.source.text, memo);
  assert.equal(admin.tables.blog_collected_materials[0].candidate.source.kind, "memo");
});

// ---------- Claude 키·호출 규칙 ----------
test("CO08 본인 Claude 키가 없으면 외부 읽기·AI 호출·저장 없이 안내(운영자·다른 제공자 키로 대신하지 않음)", async () => {
  const admin = fakeAdmin({ keys: { openai: "sk-openai", gemini: "g-key" } }); let fetched = 0; const calls = [];
  for (const body of [{ action: "url", url: "https://a.example.com/1" }, { action: "rss", url: "https://a.example.com/feed" }, { action: "news", topic: "SPORTS" }, { action: "memo", memo: "메모 내용이 스무 자를 넘도록 충분히 길게 씁니다." }]) {
    const r = await svc.runCollector(admin, A, body, { fetchPage: async () => { fetched++; return page("", ""); }, structure: fakeStructure(calls) });
    assert.equal(r.status, 400); assert.equal(r.body.code, "need_key"); assert.match(r.body.error, /Claude/);
  }
  assert.equal(fetched, 0); assert.equal(calls.length, 0); assert.equal(admin.tables.blog_collected_materials.length, 0);
});

test("CO09 글감 정리 — Claude 1회만(가성비 모델·구조화 출력·재시도 없음), 네이버 블로그 기준 프롬프트·올해 연도", async () => {
  const calls = [];
  const ok = { parse: async (p) => { calls.push(p); return { stop_reason: "end_turn", parsed_output: { candidates: draftsOf(5).map((d) => ({ ...d, title: "2024년 겨울 캠핑 정리" })) } }; } };
  const list = await eng.structureBlogCandidates({ rawText: "원문", maxItems: 3, apiKey: "k", messages: ok });
  assert.equal(calls.length, 1); assert.equal(calls[0].model, eng.COLLECTOR_MODEL); assert.equal(calls[0].output_config.effort, "low"); assert.ok(calls[0].output_config.format);
  assert.equal(list.length, 3); assert.match(list[0].title, new RegExp(`${new Date().getFullYear()}년`), "과거 연도는 올해로");
  assert.match(calls[0].system, /네이버 블로그/); assert.doesNotMatch(calls[0].system, /워드프레스/);
  assert.match(calls[0].system, new RegExp(`${new Date().getFullYear()}년`));
  let tries = 0;
  const boom = { parse: async () => { tries++; throw new Error("network"); } };
  await assert.rejects(() => eng.structureBlogCandidates({ rawText: "원문", maxItems: 1, apiKey: "k", messages: boom }));
  assert.equal(tries, 1, "자동 재시도 없음");
  const refused = { parse: async () => ({ stop_reason: "refusal", parsed_output: null }) };
  await assert.rejects(() => eng.structureBlogCandidates({ rawText: "x", maxItems: 1, apiKey: "k", messages: refused }), (e) => e.constructor.name === DraftError.name && e.code === "refused");
  // 기본 Claude 클라이언트도 재시도 0으로 만든다(실제 호출 없이 소스로 확인)
  assert.match(fs.readFileSync(path.join(APP, "lib/collector/collector.ts"), "utf8"), /new Anthropic\(\{ apiKey, maxRetries: 0/);
});

// ---------- 공용 보관함 목록 ----------
async function seed(admin, owner, now = NOW) {
  const [c] = await mat.saveCollected(admin, owner, [{ id: "pending", method: "http", source_input: "https://a.example.com/1", source_urls: ["https://a.example.com/1"], source_text: "원문 근거 문장입니다. 2026년 11월 발표.", title: "겨울 캠핑", content: "요약", category: "생활/살림꿀팁", keywords: ["캠핑", "겨울 캠핑"], angle: "", status: "ready", created_at: "" }], now);
  return c;
}
function rawRow(owner, slug, createdAt) {
  const id = `${slug === "wp-blogger-auto" ? "cccccccc" : "dddddddd"}-cccc-4ccc-8ccc-${String(Math.floor(Math.random() * 1e12)).padStart(12, "0")}`;
  const collectedAt = new Date(createdAt).toISOString();
  const expiresAt = new Date(createdAt + 30 * 86400000).toISOString();
  return { id, user_id: owner, source_slug: slug, created_at: collectedAt, expires_at: expiresAt, updated_at: collectedAt,
    candidate: { id, method: "rss", title: `${slug} 글감`, content: "요약", category: "미분류", keywords: [], source_input: "x", status: "ready", source: { id, ownerId: owner, kind: "rss", collectedAt, expiresAt, label: "x", urls: [], text: "원문" } } };
}

test("CO10 목록 — 본인 글감 전체(다른 블로그 앱에서 모은 것 포함, 출처 표시)·다른 회원 0·만료 숨김(관리자·시험 계정은 보임)", async () => {
  const admin = fakeAdmin();
  await seed(admin, A);
  admin.tables.blog_collected_materials.push(rawRow(A, "wp-blogger-auto", NOW - 1000), rawRow(B, "naver-blog-agent", NOW - 1000), rawRow(A, "naver-blog-agent", NOW - 31 * 86400000));
  const mine = await mat.listCollected(admin, A, NOW);
  assert.equal(mine.length, 2, "만료분·다른 회원 제외");
  assert.deepEqual(mine.map((c) => c.source_slug).sort(), [SLUG, "wp-blogger-auto"].sort());
  assert.ok(mine.every((c) => c.revision), "버전(revision)이 함께 내려감");
  assert.equal((await mat.listCollected(admin, B, NOW)).length, 1);
  const ex = fakeAdmin({ exempt: [A] });
  ex.tables.blog_collected_materials.push(rawRow(A, "naver-blog-agent", NOW - 31 * 86400000));
  assert.equal((await mat.listCollected(ex, A, NOW)).length, 1, "열외 계정은 만료분도 보임");
});

// ---------- 원고 생성 연결(materialId) ----------
const STRATEGY = "C-Rank 기본";
function loadGenerate({ admin, access = { allowed: true, user: { id: A } }, saved = [], calls = [], sourceOverride, counters = { service: 0, key: 0 } } = {}) {
  const userDb = {
    from(table) {
      const q = {
        insert(row) { saved.push({ table, row }); return q; },
        select() { return q; },
        single: async () => ({ data: { id: `draft-${saved.length}`, title: saved.at(-1).row.title, body: saved.at(-1).row.body, seo_report: saved.at(-1).row.seo_report, created_at: new Date(NOW).toISOString() }, error: null }),
      };
      return q;
    },
  };
  const mocks = {
    "@/lib/access": { checkProgramAccessApi: async () => access },
    "@/lib/supabase/server": { createClient: async () => userDb },
    "@/lib/supabase/service": { createServiceClient: () => { counters.service += 1; return admin; } },
    "@/lib/apiKeys": { resolveApiKey: async () => { counters.key += 1; return "sk-member-own"; } },
    "@/lib/draftRetention": { purgeExpiredDrafts: async () => {} },
    "@/lib/ai/generator": { SEO_STRATEGY_NAMES: [STRATEGY], generateSeoDraft: async (p) => { calls.push(p); return { title: "생성 제목", body: "본문", seoReport: { searchIntent: "의도" } }; } },
  };
  return loadTs("app/api/drafts/generate/route.ts", mocks, sourceOverride);
}
const post = (body, headers = {}) => new Request("http://localhost/api/drafts/generate", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const BASE = { topic: "겨울 캠핑 준비", keywords: "겨울 캠핑, 침낭", strategy: STRATEGY, provider: "anthropic", model: "claude-haiku-5-5" };
// 글감 원고(materialId)는 같은 사이트 + 화면이 확인한 회원(x-expected-member)이 있어야 한다(Master msg_735276860144)
const SITE = { host: "localhost", origin: "http://localhost" };
const mpost = (body, member = A, extra = {}) => post(body, { ...SITE, "x-expected-member": member, ...extra });

test("CO11 글감으로 원고 — 서버가 원문 근거를 만들고(화면 값 무시·2,000자 상한), seo_report.source 고정, 성공 뒤 사용 완료", async () => {
  const admin = fakeAdmin(); const m = await seed(admin, A); const calls = []; const saved = [];
  admin.tables.blog_collected_materials[0].candidate.source.text = "원문 근거 문장입니다. ".repeat(400); // 4,000자 원문
  const route = loadGenerate({ admin, calls, saved });
  const res = await route.POST(mpost({ ...BASE, materialId: m.id, sourceContext: "화면이 보낸 가짜 근거" }));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.doesNotMatch(calls[0].sourceContext, /화면이 보낸 가짜 근거/, "materialId가 있으면 화면 sourceContext는 무시");
  assert.match(calls[0].sourceContext, /\[수집 원문 일부\]\n원문 근거 문장/);
  assert.ok(calls[0].sourceContext.length <= 2000, "2,000자 상한");
  assert.equal(calls[0].apiKey, "sk-member-own");
  const report = saved[0].row.seo_report;
  assert.equal(report.source.id, m.id); assert.equal(report.source.ownerId, A); assert.equal(report.source.kind, "http");
  const used = admin.rpcs.find((x) => x.fn === "blog_edit_collected_materials");
  assert.equal(used.args.p_owner, A); assert.equal(used.args.p_changes[0].fields.status, "used"); assert.equal(used.args.p_changes[0].revision, m.revision);
  assert.equal(admin.tables.blog_collected_materials[0].candidate.status, "used");

  // 같은 글감으로 두 번째 생성 — 원고는 만들고, 이미 사용 완료라 표시는 조용히 건너뜀
  const res2 = await route.POST(mpost({ ...BASE, materialId: m.id }));
  assert.equal(res2.status, 200); assert.equal(calls.length, 2); assert.equal(saved.length, 2);
  assert.equal(admin.rpcs.length, 1, "두 번째 사용 완료 표시는 하지 않음");
});

test("CO12 글감 원고 — 남의 것·없는 것 404, 만료 410(외부 AI 호출·저장 없음), 열외 계정은 만료분도 사용, 잘못된 번호 400", async () => {
  const admin = fakeAdmin(); const theirs = await seed(admin, B); const calls = []; const saved = [];
  const route = loadGenerate({ admin, calls, saved });
  assert.equal((await route.POST(mpost({ ...BASE, materialId: theirs.id }))).status, 404);
  assert.equal((await route.POST(mpost({ ...BASE, materialId: "11111111-1111-4111-8111-111111111111" }))).status, 404);
  assert.equal((await route.POST(mpost({ ...BASE, materialId: "not-a-uuid" }))).status, 400);
  const old = await seed(admin, A, NOW - 31 * 86400000);
  const r410 = await route.POST(mpost({ ...BASE, materialId: old.id }));
  assert.equal(r410.status, 410); assert.equal((await r410.json()).code, "expired");
  assert.equal(calls.length, 0); assert.equal(saved.length, 0);

  const ex = fakeAdmin({ exempt: [A] }); const oldEx = await seed(ex, A, NOW - 31 * 86400000); const exCalls = [];
  const exRoute = loadGenerate({ admin: ex, calls: exCalls });
  assert.equal((await exRoute.POST(mpost({ ...BASE, materialId: oldEx.id }))).status, 200, "관리자·시험 계정 열외");
  assert.equal(exCalls.length, 1);
});

test("CO13 글감 원고 — 다른 탭에서 글감이 바뀌어 버전이 다르면 사용 완료만 건너뛰고 원고는 그대로 저장", async () => {
  const admin = fakeAdmin(); const m = await seed(admin, A); const saved = [];
  const original = admin.rpc.bind(admin);
  admin.rpc = async (fn, args) => { admin.tables.blog_collected_materials[0].updated_at = new Date(NOW + 999).toISOString(); return original(fn, args); }; // 저장 직전에 다른 탭이 고침
  const route = loadGenerate({ admin, saved });
  const res = await route.POST(mpost({ ...BASE, materialId: m.id }));
  assert.equal(res.status, 200); assert.equal(saved.length, 1, "원고는 저장됨");
  assert.equal(admin.tables.blog_collected_materials[0].candidate.status, "ready", "버전 충돌이라 사용 완료로 바꾸지 않음");
});

test("CO15 글감 원고 쓰기 경계 — 다른 사이트 403, 기대 회원 없음·다름 409, 거절 때 서버 클라이언트·키 조회·AI·저장 0", async () => {
  const admin = fakeAdmin(); const m = await seed(admin, A);
  const cases = [
    ["Origin 없음", post({ ...BASE, materialId: m.id }, { host: "localhost", "x-expected-member": A }), 403],
    ["다른 사이트", post({ ...BASE, materialId: m.id }, { host: "localhost", origin: "https://evil.example", "x-expected-member": A }), 403],
    ["기대 회원 없음", post({ ...BASE, materialId: m.id }, SITE), 409],
    ["기대 회원 빈 값", mpost({ ...BASE, materialId: m.id }, "  "), 409],
    ["기대 회원 다름", mpost({ ...BASE, materialId: m.id }, B), 409],
  ];
  for (const [name, request, status] of cases) {
    const calls = []; const saved = []; const counters = { service: 0, key: 0 };
    const route = loadGenerate({ admin, calls, saved, counters });
    const res = await route.POST(request);
    assert.equal(res.status, status, name);
    if (status === 409) assert.equal((await res.json()).code, "member_mismatch", name);
    assert.equal(counters.service, 0, `${name}: 서버 클라이언트 생성 0`);
    assert.equal(counters.key, 0, `${name}: 키 조회 0`);
    assert.equal(calls.length, 0, `${name}: AI 호출 0`);
    assert.equal(saved.length, 0, `${name}: 저장 0`);
  }
  assert.equal(admin.rpcs.length, 0, "사용 완료 표시도 없음");
  assert.equal(admin.tables.blog_collected_materials[0].candidate.status, "ready");
  // 허용: 같은 사이트 + 같은 회원이면 통과
  const counters = { service: 0, key: 0 }; const calls = [];
  const ok = await loadGenerate({ admin, calls, counters }).POST(mpost({ ...BASE, materialId: m.id }));
  assert.equal(ok.status, 200); assert.equal(calls.length, 1); assert.equal(counters.service, 1); assert.equal(counters.key, 1);
  // 기존 흐름(materialId 없음)은 Origin·기대 회원 머리글이 없어도 그대로 통과
  const plain = await loadGenerate({ admin: fakeAdmin() }).POST(post({ ...BASE }));
  assert.equal(plain.status, 200);
});

test("CO14 회귀 — materialId가 없으면 기존과 같은 입력으로 generateSeoDraft를 부르고 글감 DB를 건드리지 않음", async () => {
  const admin = fakeAdmin(); const calls = []; const saved = [];
  const route = loadGenerate({ admin, calls, saved });
  const res = await route.POST(post({ ...BASE, sourceContext: "  기존 글에서 확인한 핵심  " }));
  assert.equal(res.status, 200);
  const p = calls[0];
  assert.equal(p.sourceContext, "기존 글에서 확인한 핵심");
  assert.deepEqual(Object.keys(p), ["apiKey", "provider", "topic", "keywords", "strategy", "persona", "sourceContext", "options", "model", "grounding", "style", "styleStrength", "structure"]);
  assert.equal(p.topic, BASE.topic); assert.deepEqual(p.keywords, ["겨울 캠핑", "침낭"]);
  assert.equal(saved[0].row.seo_report.source, undefined, "seo_report에 source 없음");
  assert.equal(admin.ops.length, 0); assert.equal(admin.rpcs.length, 0, "글감 표·함수 호출 없음");

  // 수정 전 원본(git HEAD)이 있으면 같은 요청을 양쪽에 보내 입력·저장 행이 같은지 비교한다.
  let original = null;
  try {
    const rel = path.relative(execFileSync("git", ["-C", APP, "rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim(), path.join(APP, "app/api/drafts/generate/route.ts")).replace(/\\/g, "/");
    original = execFileSync("git", ["-C", APP, "show", `HEAD:${rel}`], { encoding: "utf8" });
  } catch { original = null; }
  if (original && !original.includes("materialId")) {
    const before = []; const beforeSaved = [];
    const oldRoute = loadGenerate({ admin: fakeAdmin(), calls: before, saved: beforeSaved, sourceOverride: original });
    for (const body of [{ ...BASE, sourceContext: "  기존 글에서 확인한 핵심  " }, { ...BASE, experienceNote: "직접 써 봤어요", naturalStyle: true, length: "long" }, BASE]) {
      const nowCalls = []; const nowSaved = [];
      await loadGenerate({ admin: fakeAdmin(), calls: nowCalls, saved: nowSaved }).POST(post(body));
      await oldRoute.POST(post(body));
      assert.deepEqual(nowCalls[0], before.at(-1), "generateSeoDraft 입력이 수정 전과 같음");
      assert.deepEqual(nowSaved[0].row, beforeSaved.at(-1).row, "저장 행이 수정 전과 같음");
    }
  }
});

// ---------- 분류 CRUD ----------
test("CO15 분류 저장 — 본인 것만, 순서·이름 반영, 지운 분류 삭제, 형식 오류 거절", async () => {
  const admin = fakeAdmin();
  admin.tables.blog_content_categories.push({ user_id: B, id: "cat-b", name: "남의 분류", slug: "", sort_order: 1 });
  let r = await cats.saveCategories(admin, A, { categories: [{ id: "c1", name: "리뷰", slug: "review", sort_order: 1 }, { id: "c2", name: "가이드", slug: "guide", sort_order: 2 }] }, NOW);
  assert.equal(r.status, 200); assert.equal(r.body.count, 2);
  r = await cats.saveCategories(admin, A, { categories: [{ id: "c2", name: "가이드(수정)", slug: "guide", sort_order: 1 }] }, NOW);
  assert.deepEqual((await cats.listCategories(admin, A)).body.categories.map((c) => [c.id, c.name]), [["c2", "가이드(수정)"]]);
  assert.equal(admin.tables.blog_content_categories.filter((c) => c.user_id === B).length, 1, "다른 회원 분류는 그대로");
  assert.equal((await cats.saveCategories(admin, A, { categories: [{ id: "x", name: "a" }, { id: "x", name: "b" }] })).status, 400);
  assert.equal((await cats.saveCategories(admin, A, { categories: "x" })).status, 400);
  assert.equal((await cats.saveCategories(admin, A, { categories: Array.from({ length: 101 }, (_, i) => ({ id: `c${i}`, name: "n" })) })).status, 400);
});

// ---------- API 경로 보호(권한·같은 사이트·계정 바뀜) ----------
function loadRoute(rel, { admin = fakeAdmin(), access = { allowed: true, user: { id: A } } } = {}) {
  return loadTs(rel, { "@/lib/access": { checkProgramAccessApi: async () => access }, "@/lib/supabase/service": { createServiceClient: () => admin } });
}
const SAME = { origin: "https://naver-blog-seo-studio.buylife.xyz", "x-forwarded-host": "naver-blog-seo-studio.buylife.xyz" };
const req = (url, method, body, headers = {}) => new Request(`https://naver-blog-seo-studio.buylife.xyz${url}`, { method, headers: { "content-type": "application/json", ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

test("CO16 쓰기 요청은 같은 사이트에서만(아니면 403, DB·외부 호출 없음)", async () => {
  const admin = fakeAdmin();
  const collector = loadRoute("app/api/collector/route.ts", { admin });
  assert.equal((await collector.POST(req("/api/collector", "POST", { action: "memo", memo: "메모 내용이 스무 자를 넘도록 충분히 깁니다." }))).status, 403);
  assert.equal((await collector.POST(req("/api/collector", "POST", { action: "memo" }, { origin: "https://evil.example.com", "x-forwarded-host": SAME["x-forwarded-host"] }))).status, 403);
  const materials = loadRoute("app/api/collector/materials/route.ts", { admin });
  assert.equal((await materials.PATCH(req("/api/collector/materials", "PATCH", { changes: [] }))).status, 403);
  const categories = loadRoute("app/api/content-categories/route.ts", { admin });
  assert.equal((await categories.PUT(req("/api/content-categories", "PUT", { categories: [] }))).status, 403);
  assert.equal(admin.ops.length, 0); assert.equal(admin.rpcs.length, 0);
  // 같은 사이트면 통과(메모가 짧아 400 — 외부 호출 전 입력 검사)
  assert.equal((await collector.POST(req("/api/collector", "POST", { action: "memo", memo: "짧음" }, SAME))).status, 400);
});

test("CO17 권한 없는 회원은 거절(키 조회·외부 호출·저장 없음), 화면 회원과 로그인 회원이 다르면 409", async () => {
  const admin = fakeAdmin(); const denied = { allowed: false, error: "이 프로그램의 이용 권한이 없습니다.", status: 403 };
  for (const [rel, run] of [
    ["app/api/collector/route.ts", (m) => m.POST(req("/api/collector", "POST", { action: "news", topic: "SPORTS" }, SAME))],
    ["app/api/collector/materials/route.ts", (m) => m.GET(req("/api/collector/materials", "GET"))],
    ["app/api/content-categories/route.ts", (m) => m.GET()],
    ["app/api/perplexity/models/route.ts", (m) => m.GET(req("/api/perplexity/models", "GET", undefined, { "x-expected-member": A }))],
  ]) {
    const res = await run(loadRoute(rel, { admin, access: denied }));
    assert.equal(res.status, 403, rel);
  }
  assert.equal(admin.ops.length, 0, "거절 전에 DB를 읽지 않음");
  const deniedGen = loadGenerate({ admin, access: denied });
  assert.equal((await deniedGen.POST(post({ ...BASE, materialId: A }))).status, 403);
  assert.equal(admin.ops.length, 0);

  const collector = loadRoute("app/api/collector/route.ts", { admin });
  const mismatch = await collector.POST(req("/api/collector", "POST", { action: "news", topic: "SPORTS" }, { ...SAME, "x-expected-member": B }));
  assert.equal(mismatch.status, 409); assert.equal((await mismatch.json()).code, "member_mismatch");
  const pplx = await collector.POST(req("/api/collector", "POST", { action: "perplexity", topic: "x", perplexitySetting: { mode: "search" } }, SAME));
  assert.equal(pplx.status, 409, "유료 Perplexity 설정은 화면 회원 머리글이 꼭 있어야 함");
  assert.equal(admin.ops.length, 0, "키 조회 전에 막음");
  const models = loadRoute("app/api/perplexity/models/route.ts", { admin });
  assert.equal((await models.GET(req("/api/perplexity/models", "GET"))).status, 409);
});

test("CO18 글감 보관함 API — 목록·하나 읽기(남의 것 404)·수정(버전 충돌 409)", async () => {
  const admin = fakeAdmin(); const mine = await seed(admin, A); const theirs = await seed(admin, B);
  const materials = loadRoute("app/api/collector/materials/route.ts", { admin });
  const list = await (await materials.GET(req("/api/collector/materials", "GET"))).json();
  assert.deepEqual(list.candidates.map((c) => c.id), [mine.id]);
  assert.equal((await materials.GET(req(`/api/collector/materials?id=${theirs.id}`, "GET"))).status, 404);
  const one = await (await materials.GET(req(`/api/collector/materials?id=${mine.id}`, "GET"))).json();
  assert.equal(one.candidate.title, "겨울 캠핑");
  const fields = { title: "고친 제목", content: "요약", category: "생활/살림꿀팁", status: "ready", is_archived: true };
  assert.equal((await materials.PATCH(req("/api/collector/materials", "PATCH", { changes: [{ id: mine.id, revision: new Date(NOW - 5).toISOString(), fields }] }, SAME))).status, 409, "저장 버전이 다르면 거절");
  const ok = await materials.PATCH(req("/api/collector/materials", "PATCH", { changes: [{ id: mine.id, revision: mine.revision, fields }] }, SAME));
  assert.equal(ok.status, 200); assert.equal((await ok.json()).candidates[0].title, "고친 제목");
});

test("CO19 새 글 연결 주소 — #new-draft&material=<번호>에서 번호만 꺼내고, 주제·키워드 값을 만든다", () => {
  const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  assert.equal(handoff.materialIdFromHash(`#new-draft&material=${id.toUpperCase()}`), id);
  assert.equal(handoff.materialIdFromHash(`#new-draft&material=${encodeURIComponent(id)}`), id);
  assert.equal(handoff.materialIdFromHash("#new-draft&material=캠핑"), null);
  assert.equal(handoff.materialIdFromHash("#new-draft"), null);
  assert.equal(handoff.materialIdFromHash("#title&keyword-report=x"), null);
  assert.deepEqual(handoff.materialSeed({ title: " 겨울 캠핑 장비 정리 ", keywords: ["캠핑", "캠핑", " 침낭 ", 3] }), { topic: "겨울 캠핑 장비 정리", keywords: "캠핑, 침낭" });
});

// ---------- Perplexity 사용 등급별 선택 가능 모델(2026-11-28 주인님 지시 — 검색 방식 3종과 별개) ----------
test("CO20 등급별 모델 — Tier 0은 12개·Tier 1은 44개·Tier 2 이상은 49개, 등급보다 높은 모델은 Perplexity 호출 전에 거절, 예전 값(등급 없음)은 그대로", async () => {
  const pm = loadTs("lib/collector/perplexityModels.ts");
  const count = (t) => pm.perplexityModelsForTier(t).reduce((n, g) => n + g.models.length, 0);
  assert.deepEqual([count(0), count(1), count(2)], [12, 44, 49]);
  assert.ok(pm.perplexityModelsForTier(0).every((g) => g.models.every((m) => m.minTier === 0)), "Tier 0 목록엔 Tier 0 모델만");
  assert.deepEqual(pm.PERPLEXITY_TIERS.map((t) => t.tier), [0, 1, 2]);
  assert.match(pm.PERPLEXITY_TIERS[0].label, /50달러 미만/); assert.match(pm.PERPLEXITY_TIERS[1].label, /50달러 이상/); assert.match(pm.PERPLEXITY_TIERS[2].label, /250달러 이상/);
  const tier0 = "google/gemini-3.8-flash", tier1 = "anthropic/claude-sonnet-5-5", tier2 = "anthropic/claude-opus-5-5";
  assert.deepEqual(pm.validatePerplexitySetting({ mode: "search_model", model: tier0, tier: 0 }), { ok: true, mode: "search_model", model: tier0, tier: 0 });
  assert.equal(pm.validatePerplexitySetting({ mode: "search_model", model: tier1, tier: 1 }).ok, true);
  assert.equal(pm.validatePerplexitySetting({ mode: "search_model", model: tier2, tier: 2 }).ok, true);
  assert.equal(pm.validatePerplexitySetting({ mode: "search_model", model: tier0, tier: 2 }).ok, true, "상위 등급은 아래 등급 모델도 사용");
  for (const [model, tier] of [[tier1, 0], [tier2, 0], [tier2, 1]]) {
    const r = pm.validatePerplexitySetting({ mode: "search_model", model, tier });
    assert.equal(r.ok, false); assert.equal(r.reason, "tier"); assert.match(r.error, /부를 수 없는 모델/);
  }
  for (const bad of [3, -1, "1", 1.5]) assert.equal(pm.validatePerplexitySetting({ mode: "search_model", model: tier0, tier: bad }).reason, "tier");
  assert.deepEqual(pm.validatePerplexitySetting({ mode: "search_model", model: tier2 }), { ok: true, mode: "search_model", model: tier2, tier: null });
  assert.deepEqual(pm.validatePerplexitySetting(null), { ok: true, mode: "sonar" });
  assert.deepEqual(pm.validatePerplexitySetting({ mode: "search" }), { ok: true, mode: "search" });
  assert.deepEqual(pm.validatePerplexitySetting({ mode: "search", tier: 0 }), { ok: true, mode: "search" }, "검색만 방식엔 등급 제한을 걸지 않음");
  const admin = fakeAdmin({ keys: { anthropic: "sk-ant-a", perplexity: "pplx-a" } }); let sent = 0;
  const r = await svc.runCollector(admin, A, { action: "perplexity", topic: "겨울 캠핑", perplexitySetting: { mode: "search_model", model: tier2, tier: 0 } }, { fetchApi: async () => { sent++; return new Response("{}"); }, structure: fakeStructure([]) });
  assert.equal(r.status, 400); assert.equal(r.body.code, "setting"); assert.equal(sent, 0); assert.equal(admin.tables.blog_collected_materials.length, 0);
  const store = new Map();
  globalThis.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  try {
    const ps = loadTs("lib/collector/perplexitySetting.ts");
    assert.equal(ps.savePerplexitySetting(A, { mode: "search_model", model: tier1, tier: 1 }), "saved");
    assert.deepEqual(ps.readSavedPerplexitySetting(A), { mode: "search_model", model: tier1, tier: 1 });
    assert.equal(ps.savePerplexitySetting(A, { mode: "search_model", model: tier2, tier: 1 }), "invalid", "등급 초과는 저장하지 않음");
    assert.deepEqual(ps.readSavedPerplexitySetting(A), { mode: "search_model", model: tier1, tier: 1 }, "이전 저장값 유지");
    assert.equal(ps.savePerplexitySetting(A, { mode: "search_model", model: tier2 }), "saved");
    assert.deepEqual(ps.readSavedPerplexitySetting(A), { mode: "search_model", model: tier2 });
  } finally { delete globalThis.window; }
});

test("CO21 등급 하향 — 낮춘 등급만 즉시 저장(이전 상위 모델 제거), 모델을 다시 고를 때까지 「검색+모델」 수집만 거절·호출 0, 다른 회원·검색만·예전 값은 그대로", async () => {
  const pm = loadTs("lib/collector/perplexityModels.ts");
  const store = new Map();
  globalThis.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  try {
    const ps = loadTs("lib/collector/perplexitySetting.ts");
    const opus = "anthropic/claude-opus-5-5", flash = "google/gemini-3.8-flash";
    // 회원 A: Tier 2 상위 모델 선택 → Tier 0으로 하향
    assert.equal(ps.savePerplexitySetting(A, { mode: "search_model", model: opus, tier: 2 }), "saved");
    assert.equal(ps.savePerplexitySetting(B, { mode: "search_model", model: opus, tier: 2 }), "saved");
    assert.equal(ps.savePerplexityTierOnly(A, 0), "saved");
    const saved = ps.readSavedPerplexitySetting(A);
    assert.deepEqual(saved, { mode: "search_model", tier: 0 }, "낮춘 등급만 저장, 상위 모델은 남기지 않음");
    assert.doesNotMatch(JSON.stringify(saved), /opus/);
    assert.equal(ps.pendingPerplexityTier(saved), 0);
    const check = pm.validatePerplexitySetting(saved);
    assert.equal(check.ok, false); assert.equal(check.reason, "missing", "모델 선택 전에는 명시적으로 거절(Sonar 등으로 대체 안 함)");
    // 다른 회원(B)은 그대로
    assert.deepEqual(ps.readSavedPerplexitySetting(B), { mode: "search_model", model: opus, tier: 2 });
    // 즉시 수집 → 키 조회·Perplexity 호출·저장 0, 400 setting
    const admin = fakeAdmin({ keys: { anthropic: "sk-ant-a", perplexity: "pplx-a" } }); const sent = [];
    const r = await svc.runCollector(admin, A, { action: "perplexity", topic: "겨울 캠핑", perplexitySetting: saved }, { fetchApi: async (url, init) => { sent.push({ url, init }); return new Response("{}"); }, structure: fakeStructure([]) });
    assert.equal(r.status, 400); assert.equal(r.body.code, "setting"); assert.equal(sent.length, 0); assert.equal(admin.tables.blog_collected_materials.length, 0);
    // 화면이 이전 상위 모델을 붙여 보내도(조작) 등급 초과로 거절
    const forged = await svc.runCollector(admin, A, { action: "perplexity", topic: "x", perplexitySetting: { mode: "search_model", model: opus, tier: 0 } }, { fetchApi: async (url, init) => { sent.push({ url, init }); return new Response("{}"); }, structure: fakeStructure([]) });
    assert.equal(forged.status, 400); assert.equal(sent.length, 0);
    // 재선택 → 그 등급 모델로 저장되고 수집 통과(호출 모델은 고른 Tier 0 모델)
    assert.equal(ps.savePerplexitySetting(A, { mode: "search_model", model: flash, tier: 0 }), "saved");
    const re = ps.readSavedPerplexitySetting(A);
    assert.deepEqual(re, { mode: "search_model", model: flash, tier: 0 });
    const ok = await svc.runCollector(admin, A, { action: "perplexity", topic: "겨울 캠핑", perplexitySetting: re }, {
      fetchApi: async (url, init) => { sent.push({ url, init }); const body = JSON.parse(init.body); return new Response(JSON.stringify(url.includes("/search") ? { results: [{ title: "t", url: "https://src.example.com/1", snippet: "s" }] } : { choices: [{ message: { content: "보고서" } }], citations: ["https://src.example.com/1"], model: body.model }), { status: 200 }); },
      structure: fakeStructure([]), now: () => NOW,
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const models = sent.map((x) => { try { return JSON.parse(x.init.body).model ?? null; } catch { return null; } }).filter(Boolean);
    assert.ok(models.length >= 1 && models.every((m) => m === flash), "다시 고른 모델만 호출: " + JSON.stringify(models));
    assert.ok(!sent.some((x) => String(x.init.body).includes("opus")), "상위 모델 호출 0");
    // 잘못된 등급·회원 없음은 저장 안 함, 검색만·예전 값은 그대로
    assert.equal(ps.savePerplexityTierOnly(A, 3), "invalid");
    assert.equal(ps.savePerplexityTierOnly(null, 0), "failed");
    assert.equal(ps.pendingPerplexityTier({ mode: "search", tier: 0 }), null);
    assert.equal(ps.pendingPerplexityTier({ mode: "search_model", model: flash, tier: 0 }), null);
    assert.equal(ps.savePerplexitySetting(A, { mode: "search" }), "saved");
    assert.deepEqual(pm.validatePerplexitySetting(ps.readSavedPerplexitySetting(A)), { ok: true, mode: "search" });
    assert.deepEqual(pm.validatePerplexitySetting({ mode: "search_model", model: opus }), { ok: true, mode: "search_model", model: opus, tier: null }, "등급 없는 예전 값 호환");
  } finally { delete globalThis.window; }
});

// ---------- 기본(sonar) 방식 → 공식 Agent API(effort fast) 1회(2026-11-28 Master msg_23cef621d0c9, B안) ----------
test("CO22 기본 방식 Agent API — 요청 모양 고정(1회·재시도 0·회원 키), 여러 output에서 답변·유효 출처, 누락·실패·HTTP 오류, 다른 두 방식 호출 그대로", async () => {
  const agentOk = (output, extra = {}) => new Response(JSON.stringify({ id: "resp_1", object: "response", status: "completed", output, ...extra }), { status: 200 });
  // 1) 요청 모양
  const sent = [];
  const fetchOk = async (url, init) => { sent.push({ url, init }); return agentOk([
    { type: "search_results", queries: ["겨울 캠핑"], results: [{ id: 1, url: "https://a.example.com/1", title: "A" }, { id: 2, url: "https://b.example.com/2", title: "B" }, { id: 3, url: "javascript:alert(1)", title: "bad" }, { id: 4, url: "https://a.example.com/1", title: "dup" }] },
    { type: "message", role: "assistant", content: [{ type: "output_text", text: "첫 문단 [1]", annotations: [] }, { type: "output_text", text: "둘째 문단 [2]", annotations: [] }] },
    { type: "message", role: "assistant", content: [{ type: "output_text", text: "셋째 문단", annotations: [{ type: "url_citation", url: "https://ann.example.com/x" }] }] },
  ]); };
  const rep = await eng.searchPerplexityTrending("겨울 캠핑", "pplx-member", undefined, fetchOk);
  assert.equal(sent.length, 1, "1회만");
  assert.equal(sent[0].url, "https://api.perplexity.ai/v1/agent");
  assert.equal(sent[0].init.method, "POST"); assert.equal(sent[0].init.headers.Authorization, "Bearer pplx-member", "회원 본인 키");
  const body = JSON.parse(sent[0].init.body);
  assert.deepEqual(Object.keys(body).sort(), ["effort", "input", "instructions"]);
  assert.equal(body.effort, "fast"); assert.equal(body.input, "주제: 겨울 캠핑"); assert.match(body.instructions, /72시간/); assert.match(body.instructions, new RegExp(`${new Date().getFullYear()}년`));
  assert.equal(body.model, undefined); assert.equal(body.messages, undefined);
  // 2) 여러 output → 답변 글 합침, 출처는 search_results의 유효 http(s)만·중복 제거(annotations는 결과 없을 때만)
  assert.equal(rep.text, "첫 문단 [1]\n둘째 문단 [2]\n셋째 문단");
  assert.deepEqual(rep.citations, ["https://a.example.com/1", "https://b.example.com/2"]);
  const annOnly = eng.readAgentReport({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: "답", annotations: [{ url: "https://ann.example.com/x" }, { url: "ftp://no" }] }] }] });
  assert.deepEqual(annOnly.citations, ["https://ann.example.com/x"]);
  const many = eng.readAgentReport({ status: "completed", output: [{ type: "search_results", results: Array.from({ length: 15 }, (_, i) => ({ url: `https://s.example.com/${i}` })) }, { type: "message", content: [{ type: "output_text", text: "답" }] }] });
  assert.equal(many.citations.length, 10, "출처 최대 10");
  // 3) 누락·실패
  for (const bad of [null, {}, { output: [] }, { output: [{ type: "search_results", results: [{ url: "https://x.example.com" }] }] }, { output: [{ type: "message", content: [{ type: "output_text", text: "   " }] }] }]) {
    assert.throws(() => eng.readAgentReport(bad), /빈 응답/);
  }
  assert.throws(() => eng.readAgentReport({ status: "failed", error: { message: "x" }, output: [{ type: "message", content: [{ type: "output_text", text: "부분" }] }] }), /답변을 만들지 못했습니다/);
  // 4) HTTP 오류는 기존 Perplexity 오류 분류 그대로, 재시도 0
  for (const [status, code] of [[401, "auth"], [402, "balance"], [429, "rate_limit"]]) {
    let n = 0;
    await assert.rejects(() => eng.searchPerplexityTrending("x", "k", undefined, async () => { n++; return new Response(JSON.stringify({ error: { message: "e" } }), { status }); }), (e) => e.code === code && e.status === status);
    assert.equal(n, 1, `HTTP ${status} 재시도 없음`);
  }
  let netCalls = 0;
  await assert.rejects(() => eng.searchPerplexityTrending("x", "k", undefined, async () => { netCalls++; throw new Error("network"); }));
  assert.equal(netCalls, 1, "네트워크 오류도 재시도 없음");
  // 5) 다른 두 방식 호출은 그대로(/search, /orchestrator/v1/chat/completions)
  const sent2 = [];
  const fetch2 = async (url, init) => { sent2.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify(url.endsWith("/search") ? { results: [{ title: "T", url: "https://s.example.com/1", snippet: "s" }] } : { choices: [{ message: { content: "모델 정리" } }] }), { status: 200 }); };
  await eng.searchPerplexityTrending("겨울 캠핑", "k", { mode: "search" }, fetch2);
  await eng.searchPerplexityTrending("겨울 캠핑", "k", { mode: "search_model", model: "google/gemini-3.8-flash" }, fetch2);
  assert.deepEqual(sent2.map((x) => x.url.replace("https://api.perplexity.ai", "")), ["/search", "/search", "/orchestrator/v1/chat/completions"]);
  assert.deepEqual(sent2[0].body, { query: "겨울 캠핑", max_results: 10, search_recency_filter: "week" });
  assert.equal(sent2[2].body.model, "google/gemini-3.8-flash");
  assert.ok(!sent2.some((x) => x.url.endsWith("/v1/agent")), "다른 방식은 Agent API를 부르지 않음");
});

// ---------- 완료 응답만 통과(2026-11-30 Master msg_72589d479e3a, 티스토리 e4687f6와 같은 결함) ----------
test("CO23 기본 방식은 status completed만 정리·저장 — 진행 중·상태 누락·미지원·끊김은 안내 후 중단(호출 1회·정리 0·저장 0)", async () => {
  const NOT_COMPLETED = "Perplexity 답변이 완료 상태로 오지 않아 글감으로 정리·저장하지 않았습니다. 잠시 뒤 다시 시도해 주세요.";
  const TRUNCATED = "Perplexity 답변이 길이 제한에 걸려 끝까지 만들어지지 않았습니다. 끊긴 답변은 글감으로 정리·저장하지 않았습니다. 주제를 더 좁혀 다시 시도해 주세요.";
  const output = [{ type: "search_results", results: [{ id: 1, url: "https://src.example.com/1", title: "t" }] }, { type: "message", content: [{ type: "output_text", text: "부분일 수 있는 보고서 [1]", annotations: [] }] }];
  const run = async (payload) => {
    const admin = fakeAdmin({ keys: { anthropic: "sk-ant-a", perplexity: "pplx-a" } }); const calls = []; let sent = 0;
    const fetchApi = async () => { sent++; return new Response(JSON.stringify(payload), { status: 200 }); };
    const r = await svc.runCollector(admin, A, { action: "perplexity", topic: "겨울 캠핑" }, { fetchApi, structure: fakeStructure(calls), now: () => NOW });
    return { r, sent, structured: calls.length, saved: admin.tables.blog_collected_materials.length, writes: admin.ops.filter((o) => o.op !== "select").length };
  };
  const cases = [
    ["진행 중", { status: "in_progress", output }, NOT_COMPLETED],
    ["상태 누락", { output }, NOT_COMPLETED],
    ["미지원 상태", { status: "queued_or_new_value", output }, NOT_COMPLETED],
    ["끊김", { status: "incomplete", output }, TRUNCATED],
    ["끊김(글 없음)", { status: "incomplete", output: [] }, TRUNCATED],
  ];
  for (const [name, payload, message] of cases) {
    const x = await run(payload);
    assert.notEqual(x.r.status, 200, name);
    assert.equal(x.r.body.error, message, name);
    assert.doesNotMatch(JSON.stringify(x.r.body), /pplx-a/, name);
    assert.deepEqual([x.sent, x.structured, x.saved, x.writes], [1, 0, 0, 0], name + ": 호출 1·정리 0·저장 0·DB 쓰기 0");
  }
  // 대조: 완료 응답은 그대로 정리·저장
  const ok = await run({ status: "completed", output });
  assert.equal(ok.r.status, 200, JSON.stringify(ok.r.body));
  assert.deepEqual([ok.sent, ok.structured], [1, 1]);
  assert.ok(ok.saved > 0);
});
