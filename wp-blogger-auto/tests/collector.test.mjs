// 글 수집 시험 — 외부 웹·피드·Perplexity·YouTube·Claude 호출은 모두 가짜(실제 네트워크·유료 호출 없음), DB도 가짜.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runCollector } from "../src/lib/collector/service.ts";
import { structureBlogCandidates, COLLECTOR_MODEL } from "../src/lib/collector/collector.ts";
import { loadCollected, saveCollected, listCollected } from "../src/lib/collector/collectedMaterials.ts";
import { listCategories, saveCategories } from "../src/lib/collector/categories.ts";
import { newsFeedUrl, parseTopicNews } from "../src/lib/collector/googleNews.ts";
import { createDraft } from "../src/lib/draft/service.ts";
import { buildPrompt, finalizeDraft } from "../src/lib/draft/generate.ts";
import { DraftError } from "../src/lib/draft/generate.ts";

const NOW = Date.parse("2026-11-27T03:00:00Z");
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

// 가짜 DB — 표마다 배열, eq·gt·gte·in 조건, insert/update/upsert/delete, rpc 기록
function fakeAdmin({ keys = { anthropic: "sk-ant-a" }, exempt = [] } = {}) {
  const tables = {
    user_api_keys: Object.entries(keys).map(([provider, api_key]) => ({ user_id: A, provider, api_key })),
    profiles: [A, B].map((id) => ({ id, retention_exempt: exempt.includes(id) })),
    blog_collected_materials: [], blog_content_categories: [], wba_posts: [],
  };
  const ops = []; const rpcs = [];
  let seq = 0;
  return {
    tables, ops, rpcs,
    async rpc(fn, args) { rpcs.push({ fn, args }); return { data: null, error: null }; },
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
          const list = (Array.isArray(values) ? values : [values]).map((v) => ({ id: v.id ?? `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, created_at: new Date(NOW).toISOString(), updated_at: new Date(NOW).toISOString(), ...v }));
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

const draftsOf = (n) => Array.from({ length: n }, (_, i) => ({ title: `글감 ${i + 1} 겨울 캠핑 장비`, content: "겨울 캠핑 장비 준비 요약입니다.", category: "정보·How-to 가이드", keywords: ["겨울 캠핑"], angle: "처음 가는 사람용" }));
function fakeStructure(calls) { return async (p) => { calls.push(p); return draftsOf(p.maxItems); }; }
const page = (html, finalUrl) => ({ html, finalUrl });
const ARTICLE = `<html><body><article>${"겨울 캠핑 장비는 바닥 단열과 침낭이 중요합니다. ".repeat(10)}</article></body></html>`;

test("CO01 웹 주소(기사 1건) — 본문 읽기 → 본인 Claude로 정리 → 본인 글감 저장(30일 만료·원문 보관)", async () => {
  const admin = fakeAdmin(); const calls = []; const fetched = [];
  const r = await runCollector(admin, A, { action: "url", url: "https://news.example.com/a/1", targetCategory: "IT·테크·AI" }, { fetchPage: async (u) => { fetched.push(u); return page(ARTICLE, u); }, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200); assert.equal(r.body.count, 2);
  assert.deepEqual(fetched, ["https://news.example.com/a/1"]);
  assert.equal(calls[0].apiKey, "sk-ant-a"); assert.equal(calls[0].targetCategory, "IT·테크·AI");
  const rows = admin.tables.blog_collected_materials;
  assert.equal(rows.length, 2); assert.ok(rows.every((x) => x.user_id === A));
  assert.equal(Date.parse(rows[0].expires_at) - Date.parse(rows[0].created_at), 30 * 86400000);
  assert.match(rows[0].candidate.source.text, /바닥 단열/); assert.equal(rows[0].candidate.source.ownerId, A);
});

test("CO02 웹 주소(목록 페이지) — 같은 사이트 기사 링크를 최대 5개 읽음", async () => {
  const admin = fakeAdmin(); const calls = []; const fetched = [];
  const links = Array.from({ length: 6 }, (_, i) => `<a href="/news/2026112${i}0001">겨울 캠핑 기사 제목 ${i}</a>`).join("");
  const fetchPage = async (u) => { fetched.push(u); return u.endsWith("/list") ? page(`<body>${links}<a href="https://other.com/x/123456">외부 기사 제목</a></body>`, u) : page(ARTICLE, u); };
  const r = await runCollector(admin, A, { action: "url", url: "https://news.example.com/list" }, { fetchPage, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200);
  assert.equal(fetched.length, 6, "목록 1번 + 기사 5개"); assert.ok(fetched.every((u) => u.startsWith("https://news.example.com")), "다른 사이트 링크는 읽지 않음");
  assert.match(calls[0].rawText, /\[기사 1\]/);
});

test("CO03 RSS — 피드 항목을 원문으로 저장", async () => {
  const admin = fakeAdmin(); const calls = [];
  const rss = `<?xml version="1.0"?><rss><channel><item><title>겨울 캠핑 장비 가이드</title><link>https://blog.example.com/p/1</link><description>${"겨울 캠핑 장비 고르는 법을 정리했습니다. ".repeat(3)}</description></item></channel></rss>`;
  const r = await runCollector(admin, A, { action: "rss", url: "https://blog.example.com/feed" }, { fetchPage: async (u) => page(rss, u), structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200); assert.equal(calls[0].maxItems, 1);
  assert.ok(admin.tables.blog_collected_materials[0].candidate.source.urls.includes("https://blog.example.com/p/1"));
  const bad = await runCollector(admin, A, { action: "rss", url: "https://blog.example.com/x" }, { fetchPage: async (u) => page("<html></html>", u), structure: fakeStructure([]) });
  assert.equal(bad.status, 500); assert.match(bad.body.error, /RSS 또는 Atom/);
});

test("CO04 구글 뉴스 분야별 화제 — 국내/해외 주소, 72시간 안·최대 5건, 키 불필요(정리만 Claude)", async () => {
  assert.match(newsFeedUrl({ topic: "BUSINESS", region: "ko" }), /topic\/BUSINESS\?hl=ko&gl=KR&ceid=KR:ko$/);
  assert.match(newsFeedUrl({ topic: "TECHNOLOGY", region: "en" }), /hl=en-US&gl=US&ceid=US:en$/);
  assert.match(newsFeedUrl({ query: "전기차 보조금", region: "ko" }), /rss\/search\?q=%EC%A0%84/);
  const item = (i, hoursAgo) => `<item><title>뉴스 ${i} 제목 - 한빛일보</title><link>https://news.google.com/rss/articles/${i}</link><pubDate>${new Date(NOW - hoursAgo * 3600_000).toUTCString()}</pubDate><source>한빛일보</source><description>&lt;a href="x"&gt;뉴스 ${i} 제목&lt;/a&gt; 요약 문장</description></item>`;
  const xml = `<rss><channel>${[1, 2, 3, 4, 5, 6, 7].map((i) => item(i, i)).join("")}${item(9, 100)}</channel></rss>`;
  const items = parseTopicNews(xml, NOW);
  assert.equal(items.length, 5); assert.equal(items[0].title, "뉴스 1 제목"); assert.ok(!items.some((x) => x.title.includes("뉴스 9")), "72시간 넘은 기사 제외");
  const admin = fakeAdmin(); const calls = []; const urls = [];
  const r = await runCollector(admin, A, { action: "news", topic: "TECHNOLOGY", region: "en" }, { fetchPage: async (u) => { urls.push(u); return page(xml, u); }, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r.status, 200); assert.match(urls[0], /topic\/TECHNOLOGY\?hl=en-US/);
  const saved = admin.tables.blog_collected_materials[0].candidate;
  assert.equal(saved.method, "news"); assert.match(saved.source_input, /해외/); assert.match(saved.source.text, /한빛일보/);
  const wrong = await runCollector(admin, A, { action: "news", topic: "NAVER" }, { structure: fakeStructure([]) });
  assert.equal(wrong.status, 400);
});

test("CO05 Perplexity — 본인 키 없으면 안내(외부 호출 없음), 있으면 Sonar 1회 + Claude 정리", async () => {
  const noKey = fakeAdmin(); let called = 0;
  const r1 = await runCollector(noKey, A, { action: "perplexity", topic: "겨울 캠핑" }, { fetchApi: async () => { called++; }, structure: fakeStructure([]) });
  assert.equal(r1.status, 400); assert.equal(r1.body.code, "no_key"); assert.equal(called, 0);
  const admin = fakeAdmin({ keys: { anthropic: "sk-ant-a", perplexity: "pplx-a" } }); const sent = []; const calls = [];
  const fetchApi = async (url, init) => { sent.push({ url, init }); return new Response(JSON.stringify({ choices: [{ message: { content: "화제 보고서 본문" } }], citations: ["https://src.example.com/1"] }), { status: 200 }); };
  const r2 = await runCollector(admin, A, { action: "perplexity", topic: "겨울 캠핑" }, { fetchApi, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r2.status, 200); assert.equal(sent.length, 1); assert.match(sent[0].url, /\/chat\/completions$/);
  assert.equal(sent[0].init.headers.Authorization, "Bearer pplx-a");
  assert.deepEqual(admin.tables.blog_collected_materials[0].candidate.source.urls, ["https://src.example.com/1"]);
  const bad = await runCollector(admin, A, { action: "perplexity", topic: "x", perplexitySetting: { mode: "search_model", model: "gpt-x" } }, { fetchApi, structure: fakeStructure([]) });
  assert.equal(bad.status, 400); assert.equal(bad.body.code, "setting"); assert.equal(sent.length, 1, "설정 오류는 외부 호출 전에 막음");
  const r402 = await runCollector(admin, A, { action: "perplexity", topic: "x" }, { fetchApi: async () => new Response("{}", { status: 402 }), structure: fakeStructure([]) });
  assert.equal(r402.status, 402); assert.equal(r402.body.code, "balance");
});

test("CO06 유튜브 쇼츠 검색·분석 — 본인 YouTube 키, 등급 계산, 분석 글감 저장", async () => {
  const noKey = fakeAdmin();
  const r0 = await runCollector(noKey, A, { action: "shorts_search", query: "캠핑" }, {});
  assert.equal(r0.status, 400); assert.equal(r0.body.needKey, true);
  const admin = fakeAdmin({ keys: { anthropic: "sk-ant-a", youtube_api_key: "yt-a" } }); const yt = [];
  const youtube = async (path, params, key) => {
    yt.push({ path, params, key });
    if (path === "search") return { items: [{ id: { videoId: "abcDEF12345" } }] };
    if (path === "videos" && params.part.includes("statistics")) return { items: [{ id: "abcDEF12345", snippet: { title: "캠핑 꿀팁", channelId: "c1", channelTitle: "캠핑TV", publishedAt: new Date(NOW - 86400000).toISOString() }, statistics: { viewCount: "500000", likeCount: "10", commentCount: "1" }, contentDetails: { duration: "PT45S" } }] };
    if (path === "channels") return { items: [{ id: "c1", statistics: { subscriberCount: "50000", viewCount: "1000000", videoCount: "10" } }] };
    if (path === "videos") return { items: [{ snippet: { description: "영상 설명" } }] };
    if (path === "commentThreads") return { items: [{ snippet: { topLevelComment: { snippet: { textOriginal: "도움 됐어요" } } } }] };
    return {};
  };
  const r1 = await runCollector(admin, A, { action: "shorts_search", query: "캠핑" }, { youtube });
  assert.equal(r1.status, 200); assert.equal(r1.body.videos[0].grade, "초대박"); assert.equal(r1.body.videos[0].durationSec, 45);
  assert.ok(yt.every((c) => c.key === "yt-a")); assert.equal(admin.tables.blog_collected_materials.length, 0, "검색만으로는 저장 안 함");
  const calls = [];
  const r2 = await runCollector(admin, A, { action: "shorts_analyze", video: r1.body.videos[0] }, { youtube, structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r2.status, 200); assert.equal(calls[0].maxItems, 3); assert.match(calls[0].rawText, /도움 됐어요/);
  assert.match(admin.tables.blog_collected_materials[0].candidate.source.text, /영상 설명/);
});

test("CO07 메모 — 20자 미만은 400, 메모 원문이 근거", async () => {
  const admin = fakeAdmin(); const calls = [];
  const r0 = await runCollector(admin, A, { action: "memo", memo: "짧음" }, { structure: fakeStructure(calls) });
  assert.equal(r0.status, 400); assert.equal(calls.length, 0);
  const memo = "작년 12월 강원도에서 직접 써 본 난로와 침낭 이야기를 정리하고 싶어요.";
  const r1 = await runCollector(admin, A, { action: "memo", memo }, { structure: fakeStructure(calls), now: () => NOW });
  assert.equal(r1.status, 200); assert.equal(admin.tables.blog_collected_materials[0].candidate.source.text, memo);
  assert.equal(admin.tables.blog_collected_materials[0].candidate.source.kind, "memo");
});

test("CO08 본인 Claude 키가 없으면 외부 읽기·AI 호출·저장 없이 안내(운영자·다른 제공자 키로 대신하지 않음)", async () => {
  const admin = fakeAdmin({ keys: { openai: "sk-openai", gemini: "g-key" } }); let fetched = 0; const calls = [];
  for (const body of [{ action: "url", url: "https://a.example.com/1" }, { action: "rss", url: "https://a.example.com/feed" }, { action: "news", topic: "SPORTS" }, { action: "memo", memo: "메모 내용이 스무 자를 넘도록 충분히 길게 씁니다." }]) {
    const r = await runCollector(admin, A, body, { fetchPage: async () => { fetched++; return page("", ""); }, structure: fakeStructure(calls) });
    assert.equal(r.status, 400); assert.equal(r.body.code, "need_key"); assert.match(r.body.error, /Claude/);
  }
  assert.equal(fetched, 0); assert.equal(calls.length, 0); assert.equal(admin.tables.blog_collected_materials.length, 0);
});

test("CO09 글감 정리 — Claude 1회만(가성비 모델·구조화 출력·재시도 없음), 실패해도 다시 부르지 않음", async () => {
  const calls = [];
  const ok = { parse: async (p) => { calls.push(p); return { stop_reason: "end_turn", parsed_output: { candidates: draftsOf(5).map((d) => ({ ...d, title: "2024년 겨울 캠핑 정리" })) } }; } };
  const list = await structureBlogCandidates({ rawText: "원문", maxItems: 3, apiKey: "k", messages: ok });
  assert.equal(calls.length, 1); assert.equal(calls[0].model, COLLECTOR_MODEL); assert.equal(calls[0].output_config.effort, "low"); assert.ok(calls[0].output_config.format);
  assert.equal(list.length, 3); assert.match(list[0].title, new RegExp(`${new Date().getFullYear()}년`), "과거 연도는 올해로");
  assert.match(calls[0].system, /워드프레스·구글 블로그/); assert.doesNotMatch(calls[0].system, /네이버/);
  let tries = 0;
  const boom = { parse: async () => { tries++; throw new Error("network"); } };
  await assert.rejects(() => structureBlogCandidates({ rawText: "원문", maxItems: 1, apiKey: "k", messages: boom }));
  assert.equal(tries, 1, "자동 재시도 없음");
  const refused = { parse: async () => ({ stop_reason: "refusal", parsed_output: null }) };
  await assert.rejects(() => structureBlogCandidates({ rawText: "x", maxItems: 1, apiKey: "k", messages: refused }), (e) => e instanceof DraftError && e.code === "refused");
});

async function seed(admin, owner, now = NOW) {
  const [c] = await saveCollected(admin, owner, [{ id: "pending", method: "http", source_input: "https://a.example.com/1", source_urls: ["https://a.example.com/1"], source_text: "원문 근거 문장입니다. 2026년 11월 발표.", title: "겨울 캠핑", content: "요약", category: "정보·How-to 가이드", keywords: ["캠핑"], angle: "", status: "ready", created_at: "" }], now);
  return c;
}

test("CO10 글감 읽기 — 다른 회원 글감은 404, 만료 410, 예외 회원은 만료분도 사용", async () => {
  const admin = fakeAdmin(); const mine = await seed(admin, A);
  await assert.rejects(() => loadCollected(admin, B, mine.id, NOW), (e) => e.status === 404);
  await assert.rejects(() => loadCollected(admin, A, "not-a-uuid", NOW), (e) => e.status === 400);
  const later = NOW + 31 * 86400000;
  await assert.rejects(() => loadCollected(admin, A, mine.id, later), (e) => e.status === 410);
  const got = await loadCollected(admin, A, mine.id, NOW);
  assert.match(got.material, /\[수집 원문 일부\]\n원문 근거 문장/); assert.match(got.material, /\[편집한 글감 요약/);
  assert.equal((await listCollected(admin, A, later)).length, 0, "만료분은 목록에서 숨김");
  const ex = fakeAdmin({ exempt: [A] }); const e1 = await seed(ex, A);
  assert.equal((await listCollected(ex, A, later)).length, 1);
  assert.ok(await loadCollected(ex, A, e1.id, later));
});

test("CO11 글감으로 원고 만들기 — 원문 근거를 프롬프트에, source_bundle 고정, 성공 뒤 사용 완료(남의 것·만료는 줄을 만들지 않음)", async () => {
  const admin = fakeAdmin(); const mine = await seed(admin, A); let input = null;
  const LONG = "<h2>준비</h2><p>" + "겨울 캠핑은 단열이 먼저입니다. ".repeat(30) + "</p>";
  const gen = async (k, m, i) => { input = i; return finalizeDraft({ title: "t", excerpt: "e", slug: "s", html: LONG, tags: [] }, i); };
  const r = await createDraft(admin, A, { topic: "겨울 캠핑", source_id: mine.id }, { generate: gen, readRef: async (u) => ({ url: u, error: "x" }), now: () => NOW });
  assert.match(input.source, /원문 근거 문장/);
  const post = admin.tables.wba_posts.find((p) => p.id === r.id);
  assert.equal(post.source_bundle.id, mine.id); assert.equal(post.source_bundle.ownerId, A); assert.equal(post.status, "ready");
  const used = admin.rpcs.find((x) => x.fn === "blog_edit_collected_materials");
  assert.equal(used.args.p_owner, A); assert.equal(used.args.p_changes[0].fields.status, "used"); assert.equal(used.args.p_changes[0].revision, mine.revision);
  const { user } = buildPrompt({ ...input }, NOW); assert.match(user, /<source>\n/);
  const { user: plain, system } = buildPrompt({ topic: "x", keywords: [], platform: "wordpress", language: "ko", length: "normal", references: [] }, NOW);
  assert.doesNotMatch(plain, /<source>/); assert.doesNotMatch(system, /<source>/, "글감이 없으면 지금과 같은 지시문");

  const other = fakeAdmin(); const theirs = await seed(other, B); let called = 0;
  other.tables.user_api_keys.push({ user_id: B, provider: "anthropic", api_key: "sk-ant-b" });
  await assert.rejects(() => createDraft(other, A, { topic: "겨울 캠핑", source_id: theirs.id }, { generate: async () => { called++; } }), (e) => e.status === 404);
  await assert.rejects(() => createDraft(other, B, { topic: "겨울 캠핑", source_id: theirs.id }, { generate: async () => { called++; }, now: () => NOW + 31 * 86400000 }), (e) => e.status === 410);
  await assert.rejects(() => createDraft(other, A, { topic: "겨울 캠핑", source_id: "bad" }), (e) => e.code === "bad_source");
  assert.equal(called, 0); assert.equal(other.tables.wba_posts.length, 0);
});

test("CO12 분류 저장 — 본인 것만, 순서·이름 반영, 지운 분류 삭제, 형식 오류 거절", async () => {
  const admin = fakeAdmin();
  admin.tables.blog_content_categories.push({ user_id: B, id: "cat-b", name: "남의 분류", slug: "", sort_order: 1 });
  let r = await saveCategories(admin, A, { categories: [{ id: "c1", name: "리뷰", slug: "review", sort_order: 1 }, { id: "c2", name: "가이드", slug: "guide", sort_order: 2 }] }, NOW);
  assert.equal(r.status, 200); assert.equal(r.body.count, 2);
  r = await saveCategories(admin, A, { categories: [{ id: "c2", name: "가이드(수정)", slug: "guide", sort_order: 1 }] }, NOW);
  const mine = (await listCategories(admin, A)).body.categories;
  assert.deepEqual(mine.map((c) => [c.id, c.name]), [["c2", "가이드(수정)"]]);
  assert.equal(admin.tables.blog_content_categories.filter((c) => c.user_id === B).length, 1, "다른 회원 분류는 그대로");
  assert.equal((await saveCategories(admin, A, { categories: [{ id: "x", name: "a" }, { id: "x", name: "b" }] })).status, 400);
  assert.equal((await saveCategories(admin, A, { categories: "x" })).status, 400);
  assert.equal((await saveCategories(admin, A, { categories: Array.from({ length: 101 }, (_, i) => ({ id: `c${i}`, name: "n" })) })).status, 400);
});
