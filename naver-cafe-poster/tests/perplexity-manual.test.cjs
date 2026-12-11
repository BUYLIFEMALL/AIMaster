const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");
const topic = "전기차 보조금";
const model = "openai/gpt-5.4-mini";
const headers = { "x-expected-member": "member-b" };
const expectedBody = {
  model: "sonar-pro",
  messages: [
    {
      role: "system",
      content: `당신은 최근 72시간 이내 한국어권에서 화제가 되고 있는 이슈를 찾는 리서처입니다.
주어진 주제와 관련해서 현재 가장 주목받고 있는 앵글(관점)을 최대 5개 찾아서, 각각에 대해
- 핵심 이슈 요약
- 출처(가능하면 URL)
- 왜 지금 화제인지
를 정리해서 알려주세요. 확인되지 않은 내용을 지어내지 마세요.`,
    },
    { role: "user", content: "주제: " + topic },
  ],
  temperature: 0.3,
};
const completion = () => Response.json({ choices: [{ message: { content: " 원문 " } }] });
// 2026-11-29 (CC-BLOG-01): 수동 기본 방식은 공식 Agent API. 예약 수집은 Sonar(completion) 그대로.
const agentReply = (text = " 원문 ", results) => ({
  status: "completed",
  output: [...(results ? [{ type: "search_results", results }] : []), { type: "message", content: [{ type: "output_text", text }] }],
});
const byRoute = (route) => (route === "/v1/agent" ? Response.json(agentReply()) : completion());

function setup(respond = byRoute) {
  const effects = { keys: [], fetch: [], structure: [], inserts: [], updates: [], revalidated: [] };
  const db = {
    from(table) {
      return {
        insert(value) {
          effects.inserts.push([table, value]);
          return { select: () => ({ single: async () => ({ data: { id: "post-id" } }) }) };
        },
        update(value) {
          effects.updates.push([table, value]);
          return { eq: async () => ({}) };
        },
      };
    },
  };
  const stubs = {
    "server-only": {},
    "next/server": { NextResponse: Response },
    "next/cache": { revalidatePath: (path) => effects.revalidated.push(path) },
    "@/lib/access": {
      requireProgramAccess: async () => ({ id: "member-b" }),
      checkProgramAccessApi: async () => ({ allowed: true, user: { id: "member-b" } }),
    },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/apiKeys": { resolveApiKey: async (_, id, provider) => {
      effects.keys.push([id, provider]);
      return "test-" + provider;
    } },
    "@/lib/naver/account": {},
    "@/lib/posts/publish-core": { publishCafePost: () => assert.fail("publishing is outside this fixture") },
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const code = ts.transpileModule(fs.readFileSync(path.join(src, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const mod = { exports: {} };
    new Function("require", "module", "exports", "fetch", code)((name) => {
      if (name in stubs) return stubs[name];
      if (name.startsWith("@/")) return load(name.slice(2) + ".ts");
      if (name.startsWith(".")) return load(path.join(path.dirname(file), name + ".ts"));
      return require(name);
    }, mod, mod.exports, async (url, init) => {
      effects.fetch.push({ url: String(url), init });
      return respond(new URL(url).pathname);
    });
    cache.set(file, mod.exports);
    return mod.exports;
  }
  const collector = load("lib/ai/collector.ts");
  collector.structureCafeCandidates = async (input) => {
    effects.structure.push(input);
    return [{ title: "시험 제목", content: "시험 본문", keywords: ["시험"] }];
  };
  return {
    effects,
    collect: (member, setting) => {
      const form = new FormData();
      form.set("topic", topic);
      form.set("categoryId", "cafe-category");
      if (member !== undefined) form.set("x-expected-member", member);
      if (setting !== undefined) form.set("perplexitySetting", setting);
      return load("lib/actions/candidates.ts").collectFromPerplexityAction({}, form);
    },
    models: (requestHeaders) => load("app/api/perplexity/models/route.ts").GET(
      new Request("https://cafe.example.invalid/api/perplexity/models", { headers: requestHeaders }),
    ),
    scheduled: () => load("lib/scheduledSource/engine.ts").runScheduledSource(db, "member-b", {
      id: "scheduled-id", source_type: "perplexity", source_input: topic, auto_post: false,
      target_id: "target-id", category_ids: ["cafe-category"],
    }),
  };
}

// 수동 기본 방식: /v1/agent 1회, effort fast·출력 상한 2000·회원 키, model·temperature·messages 없음
function assertManualAgentRequest(effects) {
  assert.equal(effects.fetch.length, 1);
  assert.equal(effects.fetch[0].url, "https://api.perplexity.ai/v1/agent");
  assert.equal(effects.fetch[0].init.method, "POST");
  assert.deepEqual(effects.fetch[0].init.headers, { "Content-Type": "application/json", Authorization: "Bearer test-perplexity" });
  assert.deepEqual(JSON.parse(effects.fetch[0].init.body), {
    effort: "fast",
    instructions: expectedBody.messages[0].content,
    input: "주제: " + topic,
    max_output_tokens: 2000,
  });
}

test("manual actions refuse a missing/mixed member or invalid setting before any effect", async () => {
  const { collect, effects } = setup();
  assert.equal((await collect(undefined)).code, "member_mismatch");
  assert.equal((await collect("member-a")).code, "member_mismatch");
  assert.equal((await collect("member-b", '{"mode":"search_model","model":"gpt-5.4-mini"}')).code, "setting");
  assert.equal((await collect("member-b", "corrupt fixture")).code, "setting");
  assert.ok(Object.values(effects).every((calls) => calls.length === 0));
});

test("no manual setting uses one official Agent request and keeps candidate success/category", async () => {
  const { collect, effects } = setup();
  assert.deepEqual(await collect("member-b"), { success: true, count: 1 });
  assertManualAgentRequest(effects);
  assert.deepEqual(effects.keys, [["member-b", "perplexity"], ["member-b", "openai"]]);
  assert.deepEqual(effects.structure, [{ rawText: "원문", maxItems: 5, apiKey: "test-openai" }]);
  const [table, [row]] = effects.inserts[0];
  assert.equal(table, "ncafe_candidates");
  assert.equal(row.user_id, "member-b");
  assert.equal(row.category_id, "cafe-category");
  assert.equal(row.source_input, topic);
  assert.deepEqual(effects.revalidated, ["/candidates"]);
});

test("manual Search and selected model call only the chosen endpoints", async () => {
  for (const mode of ["search", "search_model"]) {
    const { collect, effects } = setup((route) => route === "/search"
      ? Response.json({ results: [{ title: "출처", url: "https://source.example.invalid", snippet: "자료" }] })
      : completion());
    assert.deepEqual(await collect("member-b", JSON.stringify({ mode, ...(mode === "search_model" ? { model } : {}) })), { success: true, count: 1 });
    assert.deepEqual(effects.fetch.map((call) => new URL(call.url).pathname), mode === "search" ? ["/search"] : ["/search", "/orchestrator/v1/chat/completions"]);
    if (mode === "search_model") assert.equal(JSON.parse(effects.fetch[1].init.body).model, model);
  }
});

test("manual refuses a provider error without exposing its body, retrying or saving", async () => {
  const { collect, effects } = setup(() => new Response("fixture raw provider detail", { status: 403 }));
  const error = await collect("member-b");
  assert.equal(error.code, "forbidden");
  assert.doesNotMatch(error.error, /fixture raw|test-perplexity/);
  assertManualAgentRequest(effects);
  assert.equal(effects.structure.length, 0);
  assert.equal(effects.inserts.length, 0);
});

test("manual Agent answer keeps up to 10 parser-valid, de-duplicated sources with collision-free numbers", async () => {
  const results = [
    { id: 3, url: "https://c.example.invalid" }, { id: 1, url: "https://a.example.invalid" }, { id: 1, url: "https://dup-id.example.invalid" },
    { url: "https://noid.example.invalid" }, { id: 9, url: "https://a.example.invalid" },
    ...["https://?", "https://", "http://", "https://#frag", "http://:80", "https://exa mple.com", "https://[::1", " HTTPS:// ", "ftp://x.example.invalid", 42, null].map((url) => ({ id: 50, url })),
  ];
  const { collect, effects } = setup(() => Response.json(agentReply(" 원문 ", results)));
  assert.deepEqual(await collect("member-b"), { success: true, count: 1 });
  assert.equal(effects.structure[0].rawText,
    "원문\n\n출처:\n[3] https://c.example.invalid\n[1] https://a.example.invalid\n[2] https://dup-id.example.invalid\n[4] https://noid.example.invalid");
  const many = Array.from({ length: 15 }, (_, i) => ({ id: i + 1, url: `https://s${i + 1}.example.invalid` }));
  const capped = setup(() => Response.json(agentReply("본문", many)));
  await capped.collect("member-b");
  assert.equal((capped.effects.structure[0].rawText.match(/^\[\d+\] /gm) || []).length, 10);
  const notes = setup(() => Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: "본문", annotations: [{ url: "https://n1.example.invalid" }, { url: "https://n1.example.invalid" }, { url: "bad" }] }] }] }));
  await notes.collect("member-b");
  assert.equal(notes.effects.structure[0].rawText, "본문\n\n출처:\n[1] https://n1.example.invalid");
});

test("manual Agent truncated, failed or empty answers stop with a visible message before structuring or saving", async () => {
  const cases = [
    [{ status: "incomplete", output: agentReply("반쯤").output }, /길이 제한에 걸려 끝까지 만들어지지 않았습니다/],
    [{ status: "failed" }, /답변을 만들지 못했습니다/],
    [agentReply("   "), /빈 응답/],
    [{ status: "completed", output: [] }, /빈 응답/],
  ];
  for (const [body, message] of cases) {
    const { collect, effects } = setup(() => Response.json(body));
    const result = await collect("member-b");
    assert.match(result.error, message);
    assert.equal(result.code, "upstream");
    assert.equal(effects.fetch.length, 1, "자동 재호출 없음");
    assert.equal(effects.structure.length, 0);
    assert.equal(effects.inserts.length, 0);
    assert.deepEqual(effects.revalidated, []);
  }
});

test("manual Agent 401 maps to the member key message without exposing the body", async () => {
  const { collect, effects } = setup(() => new Response("raw 401 detail", { status: 401 }));
  const error = await collect("member-b");
  assert.equal(error.code, "auth");
  assert.doesNotMatch(error.error, /raw 401 detail|test-perplexity/);
  assertManualAgentRequest(effects);
  assert.equal(effects.inserts.length, 0);
});

test("empty manual Search stops before calling the selected model or candidate generation", async () => {
  const { collect, effects } = setup(() => Response.json({ results: [] }));
  const result = await collect("member-b", JSON.stringify({ mode: "search_model", model }));
  assert.match(result.error, /검색 결과가 없습니다/);
  assert.deepEqual(effects.fetch.map(({ url }) => new URL(url).pathname), ["/search"]);
  assert.equal(effects.structure.length, 0);
  assert.equal(effects.inserts.length, 0);
});

test("model GET requires the expected member before keys and uses private responses", async () => {
  const { models, effects } = setup(() => Response.json({ data: [{ id: model }] }));
  assert.equal((await models({})).status, 409);
  assert.equal((await models({ "x-expected-member": "member-a" })).status, 409);
  assert.ok(Object.values(effects).every((calls) => calls.length === 0));
  const response = await models(headers);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { models: [model] });
  assert.deepEqual(effects.keys, [["member-b", "perplexity"]]);
});

// 2026-12-06 (CC-BLOG-01, Master msg_f7ba04e743bb): 예약 수집도 공식 Agent API. 실제 예약 엔진(runScheduledSource)을 가짜 DB·모의 응답으로 돌려
// 요청 모양, 저장·재시도·실패 계약, 완료/미완료/제한 시간 초과를 확인한다(옛 Sonar 요청은 더 이상 보내지 않는다).
function assertScheduledAgentRequest(effects) {
  assert.equal(effects.fetch.length, 1, 'exactly one provider request, no automatic retry');
  assert.equal(effects.fetch[0].url, 'https://api.perplexity.ai/v1/agent');
  assert.equal(effects.fetch[0].init.method, 'POST');
  assert.deepEqual(effects.fetch[0].init.headers, { 'Content-Type': 'application/json', Authorization: 'Bearer test-perplexity' });
  assert.deepEqual(JSON.parse(effects.fetch[0].init.body), {
    effort: 'fast',
    instructions: expectedBody.messages[0].content,
    input: '주제: ' + topic,
    max_output_tokens: 2000,
  });
  assert.ok(effects.fetch[0].init.signal instanceof AbortSignal, 'scheduled request carries a time limit');
  assert.ok(!effects.fetch.some((f) => f.url.endsWith('/chat/completions')), 'no retired Sonar request');
}

test('the actual scheduled engine calls the Agent API once and saves the same draft', async () => {
  const success = setup();
  assert.deepEqual(await success.scheduled(), { success: true, postId: 'post-id' });
  assertScheduledAgentRequest(success.effects);
  assert.equal(success.effects.structure[0].rawText, '원문');
  assert.equal(success.effects.structure[0].maxItems, 1);
  assert.equal(success.effects.inserts[0][1].status, 'draft');
  assert.equal(success.effects.inserts[0][1].category_id, 'cafe-category');
  assert.equal(success.effects.updates.at(-1)[0], 'ncafe_scheduled_sources');
  assert.equal(success.effects.updates.at(-1)[1].last_error, null);
});

test('scheduled Agent answer keeps provider sources and stops incomplete, failed, empty or unfinished answers before structuring or saving', async () => {
  const withSources = setup((route) => Response.json(agentReply('원문', [{ id: 1, url: 'https://example.com/a' }])));
  assert.equal((await withSources.scheduled()).success, true);
  assert.equal(withSources.effects.structure[0].rawText, '원문\n\n출처:\n[1] https://example.com/a');
  for (const [label, reply, message] of [
    ['incomplete', { status: 'incomplete', output: [{ type: 'message', content: [{ type: 'output_text', text: '중간까지' }] }] }, /길이 제한에 걸려/],
    ['failed', { status: 'failed', output: [] }, /답변을 만들지 못했/],
    ['empty', { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '  ' }] }] }, /빈 응답/],
    ['in progress', { status: 'in_progress', output: [{ type: 'message', content: [{ type: 'output_text', text: '진행 중' }] }] }, /완료 상태로 오지 않아/],
  ]) {
    const stopped = setup(() => Response.json(reply));
    const result = await stopped.scheduled();
    assert.equal(result.success, false, label);
    assert.match(result.error, message, label);
    assertScheduledAgentRequest(stopped.effects);
    assert.equal(stopped.effects.structure.length, 0, label + ': nothing structured');
    assert.equal(stopped.effects.inserts.length, 0, label + ': nothing saved');
    assert.deepEqual(stopped.effects.updates, [['ncafe_scheduled_sources', { last_error: result.error }]], label + ': only last_error, schedule untouched so the next cron retries');
  }
});

test('scheduled provider errors are shown as classified member messages without the response body and never retry or save', async () => {
  for (const [status, message] of [[403, /허용하지 않았습니다\(403\)/], [401, /인증에 실패했습니다\(401\)/], [402, /잔액이 부족/], [429, /호출 한도를 넘었습니다\(429\)/]]) {
    const failure = setup(() => new Response('provider secret body ' + status, { status }));
    const result = await failure.scheduled();
    assert.equal(result.success, false, String(status));
    assert.match(result.error, message, String(status));
    assert.ok(!result.error.includes('provider secret body'), 'response body is not exposed');
    assertScheduledAgentRequest(failure.effects);
    assert.equal(failure.effects.structure.length, 0);
    assert.equal(failure.effects.inserts.length, 0);
    assert.deepEqual(failure.effects.updates, [['ncafe_scheduled_sources', { last_error: result.error }]]);
  }
});

test('scheduled request that exceeds its time limit stops with a visible message, saves nothing and leaves the schedule for the next cron', async () => {
  const timedOut = setup(() => { throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); });
  const result = await timedOut.scheduled();
  assert.deepEqual(result, { success: false, error: 'Perplexity 응답이 제한 시간(90초) 안에 오지 않아 이번 실행을 건너뜁니다. 다음 실행 때 다시 시도합니다.' });
  assertScheduledAgentRequest(timedOut.effects);
  assert.equal(timedOut.effects.structure.length, 0);
  assert.equal(timedOut.effects.inserts.length, 0);
  assert.deepEqual(timedOut.effects.updates, [['ncafe_scheduled_sources', { last_error: result.error }]]);
  const network = setup(() => { throw new TypeError('fetch failed'); });
  const down = await network.scheduled();
  assert.equal(down.success, false);
  assert.equal(network.effects.inserts.length, 0);
  assert.equal(network.effects.fetch.length, 1, 'no automatic retry after a network failure');
});

test('scheduled entry points keep their time budget and still reach the same collector', () => {
  for (const route of ['app/api/cron/dispatch-member/route.ts', 'app/api/cron/generate-and-post/route.ts']) {
    const source = fs.readFileSync(path.join(src, route), 'utf8');
    assert.match(source, /export const maxDuration = 300;/, route);
  }
  const dispatch = fs.readFileSync(path.join(src, 'app/api/cron/dispatch-member/route.ts'), 'utf8');
  assert.match(dispatch, /after\(async \(\) => \{/, 'member cron answers at once and runs the work after the response');
  const engine = fs.readFileSync(path.join(src, 'lib/scheduledSource/engine.ts'), 'utf8');
  assert.match(engine, /return searchPerplexityTrending\(source\.source_input, perplexityKey\);/);
  const collector = fs.readFileSync(path.join(src, 'lib/ai/collector.ts'), 'utf8');
  assert.ok(!/sonar-pro|\/chat\/completions"\s*,\s*apiKey/.test(collector.replace(/orchestrator\/v1\/chat\/completions/g, '')), 'no retired Sonar request remains in the collector');
});

// 2026-11-30 (CC-BLOG-01 Claude-devblog): 수동 기본 방식은 명시적인 status "completed"만 통과(ai-auto-blog 665ff402f와 같은 반례).
test("manual Agent answers that are not completed stop with a visible message before structuring or saving", async () => {
  const MESSAGE = "Perplexity 답변이 완료 상태로 오지 않아 글감으로 정리·저장하지 않았습니다. 잠시 뒤 다시 시도해 주세요.";
  const output = agentReply("부분일 수 있는 답").output;
  for (const [name, body] of [["in_progress", { status: "in_progress", output }], ["unknown", { status: "queued_or_new_value", output }], ["missing", { output }]]) {
    const { collect, effects } = setup(() => Response.json(body));
    const result = await collect("member-b");
    assert.equal(result.error, MESSAGE, name);
    assert.equal(result.code, "upstream", name);
    assert.doesNotMatch(JSON.stringify(result), /test-perplexity/, name);
    assert.deepEqual([effects.fetch.length, effects.structure.length, effects.inserts.length, effects.updates.length, effects.revalidated.length], [1, 0, 0, 0, 0], name);
  }
});
