const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const owner = "member-b";
const category = "11111111-1111-4111-8111-111111111111";
const topic = "전기차 보조금";
const model = "openai/gpt-5.4-mini";
const providerJson = (content) => Response.json({ choices: [{ message: { content } }] });
// 2026-12-06: 기본 수집은 공식 Agent API(/v1/agent) 응답 모양을 쓴다(옛 /chat/completions sonar-pro는 403).
const agentReply = (status = "completed", text = "트렌드 원문") => Response.json({
  ...(status === null ? {} : { status }),
  output: [{ type: "message", content: [{ type: "output_text", text }] }],
});

function fixture(perplexity = (route) => (route === "/v1/agent" ? agentReply() : providerJson("트렌드 원문"))) {
  const effects = { keys: [], fetch: [], queries: [], inserts: [], revalidate: [] };
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: owner } } }) },
    from(table) {
      effects.queries.push(table);
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() { assert.equal(table, "tco_viral_categories"); return { data: { id: category } }; },
        insert: async (rows) => { effects.inserts.push({ table, rows }); return {}; },
      };
    },
  };
  const stubs = {
    "server-only": {},
    "next/server": { NextResponse: Response },
    "next/headers": {},
    "next/cache": { revalidatePath: (route) => effects.revalidate.push(route) },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/access/checkProgramAccess": { checkProgramAccess: async () => ({ allowed: true }) },
    "@/lib/apiKeys": { resolveApiKey: async (_, id, provider) => {
      effects.keys.push([id, provider]);
      return "fixture-" + provider;
    } },
  };
  const inScope = new Set([
    "lib/access/checkProgramAccessApi.ts", "lib/collector.ts", "lib/yearRule.ts", "lib/expectedMember.ts",
    "lib/perplexityErrors.ts", "lib/perplexityModels.ts",
  ]);
  const cache = new Map();
  function load(relative) {
    if (cache.has(relative)) return cache.get(relative);
    const source = fs.readFileSync(path.join(root, relative), "utf8");
    const code = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", "fetch", code)((id) => {
      if (id in stubs) return stubs[id];
      if (id.startsWith("@/") || id.startsWith(".")) {
        const relativeId = id.startsWith("@/")
          ? id.replace(/^@\/(?:threads-content-ops\/)?/, "") + ".ts"
          : path.posix.join(path.posix.dirname(relative), id + ".ts");
        if (relativeId === "lib/access/checkProgramAccess.ts") return stubs["@/lib/access/checkProgramAccess"];
        return inScope.has(relativeId) ? load(relativeId) : {};
      }
      return require(id);
    }, entry, entry.exports, async (address, init) => {
      effects.fetch.push({ address: String(address), init });
      const request = new URL(address);
      if (request.host === "api.perplexity.ai") return perplexity(request.pathname);
      assert.equal(request.host, "api.openai.com");
      return providerJson(JSON.stringify({ candidates: [{ title: "시험 제목", content: "시험 본문", keywords: ["시험"] }] }));
    });
    cache.set(relative, entry.exports);
    return entry.exports;
  }
  return {
    effects,
    collect: (member, setting) => load("app/threads-content-ops/web-actions.ts").collectViralFromPerplexity(
      topic, category, member ? { expectedMember: member, setting } : undefined,
    ),
    models: (member) => load("app/api/threads-content-ops/perplexity/models/route.ts").GET(
      new Request("https://ops.example.invalid/api/threads-content-ops/perplexity/models", {
        headers: member ? { "x-expected-member": member } : {},
      }),
    ),
  };
}

test("web manual collection rejects mixed accounts and malformed selection before any key, provider or save", async () => {
  const { collect, effects } = fixture();
  assert.equal((await collect(undefined)).code, "member_mismatch");
  assert.equal((await collect("member-a")).code, "member_mismatch");
  assert.equal((await collect(owner, { mode: "search_model", model: "gpt-5.4-mini" })).code, "setting");
  assert.ok(Object.values(effects).every((calls) => calls.length === 0));
});

test("unconfigured manual collection uses the official Agent API with own keys, year rule, category and response", async () => {
  const { collect, effects } = fixture();
  assert.deepEqual(await collect(owner), { ok: true, count: 1 });
  assert.deepEqual(effects.keys, [[owner, "perplexity"], [owner, "openai"]]);
  assert.deepEqual(effects.fetch.map(({ address }) => address), ["https://api.perplexity.ai/v1/agent", "https://api.openai.com/v1/chat/completions"]);
  const request = effects.fetch[0].init;
  const body = JSON.parse(request.body);
  assert.equal(request.cache, "no-store");
  assert.ok(request.signal instanceof AbortSignal);
  assert.equal(request.headers.Authorization, "Bearer fixture-perplexity");
  assert.equal(body.effort, "fast");
  assert.equal(body.max_output_tokens, 2000);
  assert.equal(body.temperature, undefined);
  assert.equal(body.model, undefined);
  assert.match(body.instructions, /최근 72시간 이내 한국어권.*[\s\S]*기준 연도 엄수/);
  assert.equal(body.input, "주제: " + topic);
  const { table, rows: [row] } = effects.inserts[0];
  assert.equal(table, "tco_viral_candidates");
  assert.deepEqual({ owner: row.user_id, category: row.category_id, method: row.method, source: row.source_input }, { owner, category, method: "perplexity", source: topic });
  assert.deepEqual(effects.revalidate, ["/threads-content-ops"]);
});

test("Search and Search plus selected model do not fall back to Sonar", async () => {
  for (const mode of ["search", "search_model"]) {
    const { collect, effects } = fixture((route) => route === "/search"
      ? Response.json({ results: [{ title: "출처", url: "https://source.example.invalid" }] })
      : providerJson("선택 모델 정리"));
    assert.deepEqual(await collect(owner, mode === "search" ? { mode } : { mode, model }), { ok: true, count: 1 });
    const routes = effects.fetch.filter(({ address }) => address.includes("perplexity.ai")).map(({ address }) => new URL(address).pathname);
    assert.deepEqual(routes, mode === "search" ? ["/search"] : ["/search", "/orchestrator/v1/chat/completions"]);
    if (mode === "search_model") assert.equal(JSON.parse(effects.fetch[1].init.body).model, model);
  }
});

test("provider failures retain safe guidance and do not retry or persist", async () => {
  for (const [status, code, hint, detail] of [
    [401, "auth", /인증/, "raw fixture"],
    [403, "forbidden", /프로젝트/, "raw fixture"],
    [402, "balance", /잔액/, "raw fixture"],
    [402, "tier", /필요 Tier 2/, "requires usage tier 2. raw fixture"],
  ]) {
    const { collect, effects } = fixture(() => new Response(detail, { status }));
    const result = await collect(owner);
    assert.equal(result.code, code);
    assert.match(result.error, hint);
    assert.doesNotMatch(result.error, /raw fixture|fixture-perplexity/);
    assert.equal(effects.fetch.length, 1);
    assert.deepEqual(effects.inserts, []);
  }
});

test("model GET is private and rejects a missing or mismatched expected member before keys", async () => {
  const { models, effects } = fixture(() => Response.json({ data: [{ id: model }] }));
  assert.equal((await models(undefined)).status, 409);
  assert.equal((await models("member-a")).status, 409);
  assert.ok(Object.values(effects).every((calls) => calls.length === 0));
  const response = await models(owner);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { models: [model] });
  assert.deepEqual(effects.keys, [[owner, "perplexity"]]);
});

// 2026-12-06 Master msg_2292cbc43918·msg_b51b528f38eb: 운영 신고(기본 Sonar Pro 403) 회귀 시험.
test("default and saved sonar setting no longer call the legacy Sonar route that now answers 403", async () => {
  for (const saved of [undefined, { mode: "sonar" }]) {
    const { collect, effects } = fixture((route) => (route === "/chat/completions" ? new Response("legacy sonar refused", { status: 403 }) : agentReply()));
    assert.deepEqual(await collect(owner, saved), { ok: true, count: 1 });
    const routes = effects.fetch.filter(({ address }) => address.includes("perplexity.ai")).map(({ address }) => new URL(address).pathname);
    assert.deepEqual(routes, ["/v1/agent"]);
    assert.equal(effects.inserts.length, 1);
  }
});

test("only a completed Agent answer is structured and saved, once, without retry", async () => {
  for (const status of ["incomplete", "in_progress", "failed", "queued", null]) {
    const { collect, effects } = fixture(() => agentReply(status));
    const result = await collect(owner);
    assert.equal(result.ok, false, `status ${status} must stop`);
    assert.doesNotMatch(result.error, /fixture-perplexity/);
    assert.equal(effects.fetch.length, 1, `status ${status} must not retry or reach OpenAI`);
    assert.deepEqual(effects.inserts, []);
  }
});

test("completed Agent answer keeps provider sources for the structuring step", async () => {
  const { collect, effects } = fixture(() => Response.json({ status: "completed", output: [
    { type: "search_results", results: [{ id: 1, url: "https://a.example.invalid/1" }, { id: 1, url: "https://b.example.invalid/2" }, { url: "javascript:alert(1)" }] },
    { type: "message", content: [{ type: "output_text", text: "요약 [1]" }] },
  ] }));
  assert.deepEqual(await collect(owner), { ok: true, count: 1 });
  assert.ok(JSON.parse(effects.fetch[1].init.body).messages[1].content.includes("요약 [1]\n\n출처:\n[1] https://a.example.invalid/1\n[2] https://b.example.invalid/2"));
});
