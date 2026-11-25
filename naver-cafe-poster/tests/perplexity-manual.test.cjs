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

function setup(respond = completion) {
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

function assertOriginalSonarRequest(effects) {
  assert.equal(effects.fetch.length, 1);
  assert.equal(effects.fetch[0].url, "https://api.perplexity.ai/chat/completions");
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
  assertOriginalSonarRequest(effects);
  assert.equal(effects.structure.length, 0);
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

test("the actual scheduled engine keeps its Sonar request, draft and legacy failure behavior", async () => {
  const success = setup();
  assert.deepEqual(await success.scheduled(), { success: true, postId: "post-id" });
  assertOriginalSonarRequest(success.effects);
  assert.equal(success.effects.structure[0].rawText, "원문");
  assert.equal(success.effects.structure[0].maxItems, 1);
  assert.equal(success.effects.inserts[0][1].status, "draft");
  assert.equal(success.effects.inserts[0][1].category_id, "cafe-category");
  const failure = setup(() => new Response("legacy fixture failure", { status: 403 }));
  const error = "Perplexity 검색 요청이 실패했습니다. (403) legacy fixture failure";
  assert.deepEqual(await failure.scheduled(), { success: false, error });
  assertOriginalSonarRequest(failure.effects);
  assert.deepEqual(failure.effects.updates, [["ncafe_scheduled_sources", { last_error: error }]]);
  assert.equal(failure.effects.inserts.length, 0);
});
