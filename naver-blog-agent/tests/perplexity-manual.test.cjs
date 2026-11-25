const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");
const topic = "전기차 보조금";
const category = "자동차";
const model = "openai/gpt-5.4-mini";
const url = "https://example.invalid/report";
const json = (body, status = 200) => Response.json(body, { status });

function setup(respond = () => assert.fail("unexpected provider request")) {
  const calls = { provider: [], keys: [], structure: [], saved: [], list: [] };
  const admin = {
    from(table) {
      calls.list.push(table);
      return { select() { return this; }, eq() { return this; }, order() { return this; }, limit: async () => ({ data: [] }) };
    },
  };
  const modules = new Map();
  const stubs = {
    "next/server": { NextResponse: Response },
    "server-only": {},
    "@/lib/access": { checkProgramAccessApi: async () => ({ allowed: true, userId: "member-b" }) },
    "@/lib/apiKeys": {
      resolveApiKey: async (id, provider) => {
        calls.keys.push([id, provider]);
        return provider === "perplexity" || provider === "openai" ? "fixture-" + provider : null;
      },
    },
    "@/lib/supabase/admin": { createAdminClient: () => admin },
    "@/lib/collectedMaterials": {
      saveCollected: async (_admin, owner, items) => {
        calls.saved.push({ owner, items });
        return items;
      },
      publicCandidate: (row) => row,
      SourceError: class extends Error {},
    },
    "@/lib/retentionExempt": { isRetentionExempt: async () => true },
  };
  function load(relative) {
    if (modules.has(relative)) return modules.get(relative);
    const code = ts.transpileModule(fs.readFileSync(path.join(src, relative), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    modules.set(relative, entry.exports);
    new Function("require", "module", "exports", "fetch", code)((id) => {
      if (id in stubs) return stubs[id];
      if (id.startsWith("@/")) return load(id.slice(2) + ".ts");
      if (id.startsWith(".")) return load(path.join(path.dirname(relative), id + ".ts"));
      return require(id);
    }, entry, entry.exports, async (address, init) => {
      calls.provider.push({ address: String(address), init });
      return respond(new URL(address).pathname);
    });
    modules.set(relative, entry.exports);
    return entry.exports;
  }
  const collector = load("lib/collector.ts");
  collector.structureBlogCandidates = async (args) => {
    calls.structure.push(args);
    return [{ title: "시드 글감", content: "본문", category: args.targetCategory, keywords: ["시험"], angle: "관점" }];
  };
  const { POST } = load("app/api/collector/route.ts");
  function request(route, expected, body) {
    return new Request("https://naver.example.invalid" + route, {
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
      headers: expected === undefined ? {} : { "x-expected-member": expected },
    });
  }
  return {
    calls,
    collect: (expected, setting) => POST(request("/api/collector", expected, {
      action: "perplexity", topic, targetCategory: category,
      ...(setting === undefined ? {} : { perplexitySetting: setting }),
    })),
    list: (expected) => load("app/api/collector/materials/route.ts").GET(request("/api/collector/materials", expected)),
    models: (expected) => load("app/api/perplexity/models/route.ts").GET(request("/api/perplexity/models", expected)),
  };
}

test("collector checks the member and validates the model before looking up any key", async () => {
  const { collect, calls } = setup();
  for (const [member, settings, status, code] of [
    ["member-a", undefined, 409, "member_mismatch"],
    [undefined, { mode: "search" }, 409, "member_mismatch"],
    ["member-b", { mode: "search_model", model: "gpt-5.4-mini" }, 400, "setting"],
  ]) {
    const response = await collect(member, settings);
    assert.equal(response.status, status);
    assert.equal((await response.json()).code, code);
  }
  assert.deepEqual(calls, { provider: [], keys: [], structure: [], saved: [], list: [] });
});

test("legacy Sonar collection uses the original request, category, citations and saved response", async () => {
  const { collect, calls } = setup(() => json({ choices: [{ message: { content: "원문" } }], citations: [url] }));
  const response = await collect(undefined, undefined);
  assert.equal(response.status, 200);
  assert.deepEqual(calls.provider.map(({ address }) => address), ["https://api.perplexity.ai/chat/completions"]);
  const { init } = calls.provider[0];
  const body = JSON.parse(init.body);
  assert.equal(body.model, "sonar-pro");
  assert.match(body.messages[0].content, /최근 72시간 이내 한국어권/);
  assert.deepEqual(body.messages[1], { role: "user", content: "주제: " + topic });
  assert.equal(body.temperature, 0.3);
  assert.equal(init.cache, "no-store");
  assert.ok(init.signal instanceof AbortSignal);
  assert.equal(init.headers.Authorization, "Bearer fixture-perplexity");
  assert.ok(calls.keys.every(([id]) => id === "member-b"));
  assert.equal(calls.structure[0].targetCategory, category);
  assert.equal(calls.saved[0].owner, "member-b");
  const result = await response.json();
  assert.equal(result.success, true);
  assert.equal(result.count, 1);
  assert.equal(result.candidates[0].source_text, "원문");
  assert.deepEqual(result.candidates[0].source_urls, [url]);
  assert.equal(result.candidates[0].category, category);
});

test("Search and Search+model keep source URLs and never fall back to Sonar", async () => {
  for (const mode of ["search", "search_model"]) {
    const { collect, calls } = setup((providerPath) => {
      if (providerPath === "/search") return json({ results: [{ title: "출처", snippet: "원문", url }] });
      assert.equal(providerPath, "/orchestrator/v1/chat/completions");
      return json({ choices: [{ message: { content: "정리" } }] });
    });
    const response = await collect("member-b", mode === "search" ? { mode } : { mode, model });
    assert.equal(response.status, 200);
    assert.equal(calls.provider.length, mode === "search" ? 1 : 2);
    if (mode === "search_model") assert.equal(JSON.parse(calls.provider[1].init.body).model, model);
    assert.deepEqual((await response.json()).candidates[0].source_urls, [url]);
  }
});

test("classified provider errors stop without a second request, structuring or saving", async () => {
  const { collect, calls } = setup(() => new Response("fixture raw permission detail", { status: 403 }));
  const response = await collect("member-b", { mode: "search" });
  assert.equal(response.status, 403);
  const result = await response.json();
  assert.equal(result.code, "forbidden");
  assert.doesNotMatch(result.error, /fixture raw|fixture-perplexity/);
  assert.equal(calls.provider.length, 1);
  assert.equal(calls.structure.length, 0);
  assert.equal(calls.saved.length, 0);
});

test("model lookup requires matching member, list GET accepts legacy and rejects a mismatch before reading", async () => {
  const { models, list, calls } = setup(() => json({ data: [{ id: model }, { id: null }] }));
  for (const member of [undefined, "member-a"]) {
    assert.equal((await models(member)).status, 409);
  }
  assert.equal((await list("member-a")).status, 409);
  assert.deepEqual(calls, { provider: [], keys: [], structure: [], saved: [], list: [] });
  assert.equal((await list(undefined)).status, 200);
  assert.equal((await list("member-b")).status, 200);
  const response = await models("member-b");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { models: [model] });
  assert.deepEqual(calls.keys, [["member-b", "perplexity"]]);
});
