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
    collector,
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

// 2026-11-28 AGENT-PPLX-TIER-AGENT: 기본(sonar) 방식은 공식 Agent API(/v1/agent, effort fast) — 요청·응답 모양 기대값만 바꿈
test("default (sonar) collection uses the Agent API request, category, citations and saved response", async () => {
  const { collect, calls } = setup(() => json({ status: "completed", output: [{ type: "search_results", results: [{ url }] }, { type: "message", content: [{ type: "output_text", text: "원문", annotations: [] }] }] }));
  const response = await collect(undefined, undefined);
  assert.equal(response.status, 200);
  assert.deepEqual(calls.provider.map(({ address }) => address), ["https://api.perplexity.ai/v1/agent"]);
  const { init } = calls.provider[0];
  const body = JSON.parse(init.body);
  assert.equal(body.effort, "fast");
  assert.match(body.instructions, /최근 72시간 이내 한국어권/);
  assert.equal(body.input, "주제: " + topic);
  assert.equal(body.model, undefined); assert.equal(body.messages, undefined);
  assert.equal(body.max_output_tokens, 2000); // 2026-11-28 출력 상한(비용 상한 계산용)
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
    if (mode === "search_model") {
      const modelBody = JSON.parse(calls.provider[1].init.body);
      assert.equal(modelBody.model, model);
      assert.equal(modelBody.max_completion_tokens, 2000); // 2026-11-28 출력 상한
    }
    assert.deepEqual((await response.json()).candidates[0].source_urls, [url]);
  }
});

// 2026-11-28 주인님 첫 번째 안: 글감 정리 호출은 SDK 자동 재시도 0 + 출력 상한(이 시험은 정리 함수를 대체하므로 원본 코드로 확인)
test("structuring callers disable SDK retries and cap output for every provider", () => {
  const code = fs.readFileSync(path.join(src, "lib/collector.ts"), "utf8");
  const callers = code.slice(code.indexOf("const STRUCTURE_CALLERS"), code.indexOf("export async function structureBlogCandidates"));
  assert.match(callers, /new OpenAI\(\{ apiKey, maxRetries: 0 \}\)/);
  assert.match(callers, /new Anthropic\(\{ apiKey, maxRetries: 0 \}\)/);
  assert.doesNotMatch(callers, /new (OpenAI|Anthropic)\(\{ apiKey \}\)/);
  assert.match(callers, /max_tokens: COLLECT_OUTPUT_CAPS\.structure,\n    \}\);\n    return res\.choices/);
  assert.match(callers, /maxOutputTokens: COLLECT_OUTPUT_CAPS\.structure/);
  assert.match(callers, /model: DEFAULT_MODELS\.anthropic,\n      max_tokens: COLLECT_OUTPUT_CAPS\.structure,/);
  assert.match(code, /export const COLLECT_OUTPUT_CAPS = \{ perplexityAgent: 2000, perplexityModel: 2000, structure: 4096 \} as const;/);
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

// ---------- 2026-11-28 AGENT-PPLX-TIER-AGENT: 사용 등급별 선택 가능 모델 · 하향 · Agent 응답 읽기 ----------
const loadPlain = (rel) => { const m = { exports: {} }; new Function("require", "module", "exports", ts.transpileModule(fs.readFileSync(path.join(src, rel), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => id.startsWith(".") ? loadPlain(path.join(path.dirname(rel), id + ".ts")) : require(id), m, m.exports); return m.exports; };

test("tier lists only models callable at that tier; settings above the tier are refused before any provider call", async () => {
  const pm = loadPlain("lib/perplexityModels.ts");
  const ids = (t) => pm.perplexityModelsForTier(t).flatMap((g) => g.models.map((x) => x.id));
  assert.ok(ids(0).length > 0 && ids(0).every((id) => pm.findPerplexityModel(id).minTier === 0));
  assert.ok(ids(1).includes(model) && !ids(1).includes("anthropic/claude-fable-5-2"));
  assert.ok(ids(2).includes("anthropic/claude-fable-5-2"));
  assert.equal(pm.validatePerplexitySetting({ mode: "search_model", model, tier: 0 }).reason, "tier");
  assert.deepEqual(pm.validatePerplexitySetting({ mode: "search_model", model, tier: 1 }), { ok: true, mode: "search_model", model, tier: 1 });
  assert.equal(pm.validatePerplexitySetting({ mode: "search_model", model, tier: 7 }).reason, "tier");
  assert.equal(pm.validatePerplexitySetting({ mode: "search_model", model }).tier, null); // 등급 없는 예전 값은 그대로 통과
  const { collect, calls } = setup();
  const response = await collect("member-b", { mode: "search_model", model, tier: 0 });
  assert.equal(response.status, 400); assert.equal((await response.json()).code, "setting");
  assert.deepEqual(calls.provider, []); assert.deepEqual(calls.keys, []);
});

test("downgrade saves tier only; the stale model is not kept and search_model stops until reselect", () => {
  const store = new Map();
  global.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } };
  try {
    const ps = loadPlain("lib/perplexitySetting.ts");
    const pm = loadPlain("lib/perplexityModels.ts");
    assert.equal(ps.savePerplexitySetting("member-b", { mode: "search_model", model, tier: 1 }), "saved");
    assert.deepEqual(JSON.parse(store.get(ps.perplexitySettingKey("member-b"))), { mode: "search_model", model, tier: 1 });
    assert.equal(ps.savePerplexityTierOnly("member-b", 0), "saved");
    const saved = JSON.parse(store.get(ps.perplexitySettingKey("member-b")));
    assert.deepEqual(saved, { mode: "search_model", tier: 0 });
    assert.equal(ps.pendingPerplexityTier(saved), 0);
    assert.equal(pm.validatePerplexitySetting(saved).ok, false);
    assert.equal(ps.savePerplexityTierOnly("member-b", 5), "invalid");
    assert.equal(ps.savePerplexityTierOnly(null, 0), "failed");
    assert.equal(store.has(ps.perplexitySettingKey("member-a")), false);
  } finally { delete global.window; }
});

test("Agent report reading: search_results urls first, annotations fallback, failed/empty keep existing errors", async () => {
  const pick = (respond) => { const { collect, calls } = setup(respond); return { collect, calls }; };
  const viaAnnotations = pick(() => json({ output: [{ type: "message", content: [{ type: "output_text", text: "본문", annotations: [{ url }, { url }, { url: "javascript:x" }] }] }] }));
  const ok = await viaAnnotations.collect(undefined, undefined);
  assert.equal(ok.status, 200); assert.deepEqual((await ok.json()).candidates[0].source_urls, [url]);
  for (const body of [{ status: "failed", output: [] }, { output: [{ type: "message", content: [{ type: "output_text", text: "  " }] }] }]) {
    const { collect, calls } = pick(() => json(body));
    const r = await collect(undefined, undefined);
    assert.notEqual(r.status, 200); assert.equal(calls.provider.length, 1); assert.equal(calls.structure.length, 0); assert.equal(calls.saved.length, 0);
  }
  const rate = pick(() => new Response("limit", { status: 429 }));
  const r429 = await rate.collect(undefined, undefined);
  assert.equal(r429.status, 429); assert.equal(rate.calls.provider.length, 1); // 재시도 없음
});

// 2026-11-28 Master msg_74ef79378816: 출력 상한에 걸려 끝까지 만들어지지 않은 답변은 글이 들어 있어도 정리·저장하지 않고 고정 문구로 멈춘다
test("truncated Perplexity answers stop with the fixed notice before structuring, saving or a second request", async () => {
  const { PERPLEXITY_TRUNCATED_MESSAGE } = setup().collector;
  assert.match(PERPLEXITY_TRUNCATED_MESSAGE, /길이 제한/);
  const partial = { type: "message", content: [{ type: "output_text", text: "중간에 끊긴 답변", annotations: [{ url }] }] };
  const cases = [
    // 기본 방식: Agent API status incomplete(사유 max_output_tokens·그 밖의 사유 모두)
    { setting: undefined, calls: 1, respond: () => json({ status: "incomplete", incomplete_details: { reason: "max_output_tokens" }, output: [partial] }) },
    { setting: undefined, calls: 1, respond: () => json({ status: "incomplete", output: [partial] }) },
    // 검색 + 선택 모델: Orchestrator finish_reason length (글이 있어도)
    {
      setting: { mode: "search_model", model }, calls: 2,
      respond: (providerPath) => providerPath === "/search"
        ? json({ results: [{ title: "출처", snippet: "원문", url }] })
        : json({ choices: [{ message: { content: "중간에 끊긴 정리" }, finish_reason: "length" }] }),
    },
  ];
  for (const c of cases) {
    const { collect, calls } = setup(c.respond);
    const response = await collect("member-b", c.setting);
    assert.notEqual(response.status, 200);
    assert.equal((await response.json()).error, PERPLEXITY_TRUNCATED_MESSAGE);
    assert.equal(calls.provider.length, c.calls); // 자동 재호출 없음
    assert.equal(calls.structure.length, 0);
    assert.equal(calls.saved.length, 0);
  }
  // 정상 종료(completed·stop)는 그대로 정리·저장
  for (const [setting, respond] of [
    [undefined, () => json({ status: "completed", output: [partial] })],
    [{ mode: "search_model", model }, (providerPath) => providerPath === "/search"
      ? json({ results: [{ title: "출처", snippet: "원문", url }] })
      : json({ choices: [{ message: { content: "정리" }, finish_reason: "stop" }] })],
  ]) {
    const { collect, calls } = setup(respond);
    const response = await collect("member-b", setting);
    assert.equal(response.status, 200);
    assert.equal(calls.structure.length, 1);
    assert.equal(calls.saved.length, 1);
  }
});
