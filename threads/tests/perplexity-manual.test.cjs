const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");
const topic = "전기차 보조금";
const model = "openai/gpt-5.4-mini";
const headers = { "x-expected-member": "member-b" };
// 2026-12-06: 기본 수집은 공식 Agent API(/v1/agent)로 보낸다(옛 /chat/completions sonar-pro는 403).
const expectedBody = {
  effort: "fast",
  instructions: `당신은 최근 72시간 이내 한국어권에서 화제가 되고 있는 이슈를 찾는 리서처입니다.
주어진 주제와 관련해서 현재 가장 주목받고 있는 앵글(관점)을 최대 5개 찾아서, 각각에 대해
- 핵심 이슈 요약
- 출처(가능하면 URL)
- 왜 지금 화제인지
를 정리해서 알려주세요. 확인되지 않은 내용을 지어내지 마세요.`,
  input: "주제: " + topic,
  max_output_tokens: 2000,
};
const agentReply = (status = "completed", text = " 원문 ") => Response.json({
  ...(status === null ? {} : { status }),
  output: [{ type: "message", content: [{ type: "output_text", text }] }],
});
const completion = (route) => route === "/v1/agent"
  ? agentReply()
  : Response.json({ choices: [{ message: { content: " 원문 " } }] });

function setup(respond = completion) {
  const effects = { keys: [], fetch: [], structure: [], inserts: [], revalidated: [] };
  const db = {
    from(table) {
      return {
        insert(value) {
          effects.inserts.push([table, value]);
          return { select: () => ({ single: async () => ({ data: { id: "post-id" } }) }) };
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
  collector.structureThreadsCandidates = async (input) => {
    effects.structure.push(input);
    return [{ title: "시험 제목", content: "시험 본문", keywords: ["시험"] }];
  };
  return {
    effects,
    collect: (member, setting) => {
      const form = new FormData();
      form.set("topic", topic);
      form.set("categoryId", "threads-category");
      if (member !== undefined) form.set("x-expected-member", member);
      if (setting !== undefined) form.set("perplexitySetting", setting);
      return load("lib/actions/candidates.ts").collectFromPerplexityAction({}, form);
    },
    models: (requestHeaders) => load("app/api/perplexity/models/route.ts").GET(
      new Request("https://threads.example.invalid/api/perplexity/models", { headers: requestHeaders }),
    ),
  };
}

function assertOriginalSonarRequest(effects) {
  assert.equal(effects.fetch.length, 1);
  assert.equal(effects.fetch[0].url, "https://api.perplexity.ai/v1/agent");
  assert.deepEqual(effects.fetch[0].init, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer test-perplexity" },
    body: JSON.stringify(expectedBody),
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

test("no manual setting keeps the original Sonar request and candidate success/category", async () => {
  const { collect, effects } = setup();
  assert.deepEqual(await collect("member-b"), { success: true, count: 1 });
  assertOriginalSonarRequest(effects);
  assert.deepEqual(effects.keys, [["member-b", "perplexity"], ["member-b", "openai"]]);
  assert.deepEqual(effects.structure, [{ rawText: "원문", maxItems: 5, apiKey: "test-openai" }]);
  const [table, [row]] = effects.inserts[0];
  assert.equal(table, "threads_candidates");
  assert.equal(row.user_id, "member-b");
  assert.equal(row.category_id, "threads-category");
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
  assertOriginalSonarRequest(effects);
  assert.equal(effects.structure.length, 0);
  assert.equal(effects.inserts.length, 0);
});

test("manual guidance distinguishes balance, model tier and project permissions", async () => {
  const bodyMarker = "private provider detail";
  const sonar = setup(() => new Response(bodyMarker, { status: 402 }));
  const balance = await sonar.collect("member-b");
  assert.equal(balance.code, "balance");
  assert.match(balance.error, /잔액/);
  assert.doesNotMatch(balance.error, /private provider detail/);
  assertOriginalSonarRequest(sonar.effects);

  const selected = setup((route) => route === "/search"
    ? Response.json({ results: [{ title: "출처", url: "https://source.example.invalid" }] })
    : new Response("requires usage tier 2 and your organization is on tier 1", { status: 402 }));
  const tier = await selected.collect("member-b", JSON.stringify({ mode: "search_model", model }));
  assert.equal(tier.code, "tier");
  assert.match(tier.error, /필요 Tier 2.*현재 Tier 1/);
  assert.equal(selected.effects.fetch.length, 2);
  assert.equal(selected.effects.structure.length, 0);

  const forbidden = setup(() => Response.json({ error: { type: "invalid_api_key", message: bodyMarker } }, { status: 403 }));
  const denied = await forbidden.collect("member-b");
  assert.equal(denied.code, "forbidden");
  assert.match(denied.error, /프로젝트.*권한/);
  assert.doesNotMatch(denied.error, /private provider detail|잔액/);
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

// 2026-12-06 Master msg_2292cbc43918: 운영 신고(기본 Sonar Pro 403) 회귀 시험.
test("default collection no longer calls the legacy Sonar route that now answers 403", async () => {
  for (const saved of [undefined, JSON.stringify({ mode: "sonar" })]) {
    const { collect, effects } = setup((route) => route === "/chat/completions"
      ? new Response("legacy sonar refused", { status: 403 })
      : agentReply());
    assert.deepEqual(await collect("member-b", saved), { success: true, count: 1 });
    assert.deepEqual(effects.fetch.map(({ url }) => new URL(url).pathname), ["/v1/agent"]);
    assert.equal(JSON.parse(effects.fetch[0].init.body).temperature, undefined);
    assert.deepEqual(effects.structure, [{ rawText: "원문", maxItems: 5, apiKey: "test-openai" }]);
    assert.equal(effects.inserts.length, 1);
  }
});

test("only a completed Agent answer is structured and saved, once, without retry", async () => {
  for (const status of ["incomplete", "in_progress", "failed", "queued", null]) {
    const { collect, effects } = setup(() => agentReply(status));
    const result = await collect("member-b");
    assert.ok(result.error, `status ${status} must stop`);
    assert.doesNotMatch(result.error, /test-perplexity/);
    assert.equal(effects.fetch.length, 1, `status ${status} must not retry`);
    assert.equal(effects.structure.length, 0);
    assert.equal(effects.inserts.length, 0);
  }
  const empty = setup(() => agentReply("completed", "   "));
  assert.match((await empty.collect("member-b")).error, /빈 응답/);
  assert.equal(empty.effects.inserts.length, 0);
});

test("completed Agent answer keeps provider sources for the structuring step", async () => {
  const { collect, effects } = setup(() => Response.json({
    status: "completed",
    output: [
      { type: "search_results", results: [{ id: 1, url: "https://a.example.invalid/1" }, { id: 1, url: "https://b.example.invalid/2" }, { url: "javascript:alert(1)" }] },
      { type: "message", content: [{ type: "output_text", text: "요약 [1]" }] },
    ],
  }));
  assert.deepEqual(await collect("member-b"), { success: true, count: 1 });
  assert.equal(effects.structure[0].rawText, "요약 [1]\n\n출처:\n[1] https://a.example.invalid/1\n[2] https://b.example.invalid/2");
});
