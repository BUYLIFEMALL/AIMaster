/* eslint-disable @typescript-eslint/no-require-imports -- The isolated TypeScript fixture uses a CommonJS loader. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const owner = "member-b";
const topic = "전기차 보조금";
const model = "openai/gpt-5.4-mini";
const caption = Array.from({ length: 6 }, (_, index) =>
  `${index + 1}문단. ${"기존 캡션 규격을 검증하는 합성 문장이다. ".repeat(8).trim()}`,
).join("\n\n");
const providerJson = (content) => Response.json({ choices: [{ message: { content } }] });
// 2026-12-06: 기본 수집은 공식 Agent API(/v1/agent) 응답 모양을 쓴다(옛 /chat/completions sonar-pro는 403).
const agentReply = (status = "completed", text = "최근 72시간 결과 https://example.invalid/source") => Response.json({
  ...(status === null ? {} : { status }),
  output: [{ type: "message", content: [{ type: "output_text", text }] }],
});

function fixture({
  denied = false,
  missingKey,
  rejectOpenAi = false,
  perplexity = (pathname) => pathname === "/v1/agent" ? agentReply() : providerJson("최근 72시간 결과 https://example.invalid/source"),
} = {}) {
  const effects = { access: [], keys: [], fetch: [], inserts: [], revalidate: [] };
  const db = {
    from(table) {
      return {
        insert: async (rows) => { effects.inserts.push({ table, rows }); return {}; },
      };
    },
  };
  const access = {
    requireProgramAccess: async () => {
      effects.access.push("action");
      if (denied) throw new Error("access denied");
      return { id: owner };
    },
    checkProgramAccessApi: async () => {
      effects.access.push("api");
      return denied ? { allowed: false, status: 403, error: "권한 없음" } : { allowed: true, user: { id: owner } };
    },
  };
  const stubs = {
    "server-only": {},
    "next/server": { NextResponse: Response },
    "next/cache": { revalidatePath: (route) => effects.revalidate.push(route) },
    "@/lib/supabase/server": { createClient: async () => db },
    "@/lib/access": access,
    "@/lib/apiKeys": { resolveApiKey: async (_, id, provider) => {
      effects.keys.push([id, provider]);
      return provider === missingKey ? null : "fixture-" + provider;
    } },
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const code = ts.transpileModule(fs.readFileSync(path.join(root, file), "utf8"), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", "fetch", code)((id) => {
      if (id in stubs) return stubs[id];
      if (id.startsWith("@/")) return load("src/" + id.slice(2) + ".ts");
      if (id.startsWith(".")) return load(path.posix.join(path.posix.dirname(file), id + ".ts"));
      return require(id);
    }, entry, entry.exports, async (address, init) => {
      effects.fetch.push({ address: String(address), init });
      const url = new URL(address);
      if (url.host === "api.perplexity.ai") return perplexity(url.pathname);
      assert.equal(url.host, "api.openai.com");
      if (rejectOpenAi) return new Response("SYNTHETIC_PROVIDER_SECRET", { status: 403 });
      return providerJson(JSON.stringify({ candidates: [{ title: "시험 제목", caption, hashtags: ["태그"], keywords: ["전기차"] }] }));
    });
    cache.set(file, entry.exports);
    return entry.exports;
  }
  return {
    effects,
    collect(member, rawSetting) {
      const form = new FormData();
      form.set("topic", topic);
      if (member) form.set("x-expected-member", member);
      if (rawSetting !== undefined) form.set("perplexitySetting", rawSetting);
      return load("src/lib/actions/candidates.ts").collectFromPerplexityAction({}, form);
    },
    models: (member) => load("src/app/api/perplexity/models/route.ts").GET(new Request("https://insta.example.invalid/api/perplexity/models", {
      headers: member ? { "x-expected-member": member } : undefined,
    })),
  };
}

test("rejects wrong or missing screen member and invalid setting before any key, provider or save", async () => {
  const { collect, effects } = fixture();
  assert.equal((await collect("member-a")).code, "member_mismatch");
  assert.equal((await collect()).code, "member_mismatch");
  assert.equal((await collect(owner, "{bad")).code, "setting");
  assert.equal((await collect(owner, JSON.stringify({ mode: "search_model", model: "sonar-pro" }))).code, "setting");
  assert.deepEqual(effects.access, ["action", "action", "action", "action"]);
  assert.ok([effects.keys, effects.fetch, effects.inserts].every((calls) => calls.length === 0));
});

test("requires the program and both personal keys before provider calls", async () => {
  const denied = fixture({ denied: true });
  await assert.rejects(denied.collect(owner), /access denied/);
  assert.equal(denied.effects.keys.length, 0);
  for (const missingKey of ["perplexity", "openai"]) {
    const { collect, effects } = fixture({ missingKey });
    assert.equal((await collect(owner)).code, "no_key");
    assert.deepEqual(effects.fetch, []);
    assert.deepEqual(effects.inserts, []);
  }
});

test("default sends the 72-hour prompt to the official Agent API and keeps source input, caption fields and candidate revalidation", async () => {
  const { collect, effects } = fixture();
  assert.deepEqual(await collect(owner), { success: true, count: 1 });
  assert.deepEqual(effects.keys, [[owner, "perplexity"], [owner, "openai"]]);
  const [sonar, openai] = effects.fetch;
  assert.equal(effects.fetch.length, 2);
  assert.equal(sonar.address, "https://api.perplexity.ai/v1/agent");
  assert.equal(sonar.init.headers.Authorization, "Bearer fixture-perplexity");
  assert.equal(sonar.init.body, JSON.stringify({
    effort: "fast",
    instructions: [
      "당신은 최근 72시간 이내 한국어권에서 화제가 되고 있는 이슈를 찾는 리서처입니다.",
      "주어진 주제와 관련해서 현재 가장 주목받고 있는 앵글(관점)을 최대 5개 찾아서, 각각에 대해",
      "- 핵심 이슈 요약",
      "- 출처(가능하면 URL)",
      "- 왜 지금 화제인지",
      "를 정리해서 알려주세요. 확인되지 않은 내용을 지어내지 마세요.",
    ].join("\n"),
    input: "주제: " + topic,
    max_output_tokens: 2000,
  }));
  assert.equal(openai.init.headers.Authorization, "Bearer fixture-openai");
  assert.match(JSON.parse(openai.init.body).messages[1].content, /최대 3개.*\n\n.*https:\/\/example.invalid\/source/);
  const [{ table, rows: [{ created_at: createdAt, ...row }] }] = effects.inserts;
  assert.equal(table, "insta_candidates");
  assert.ok(Number.isFinite(Date.parse(createdAt)));
  assert.deepEqual(row, {
    user_id: owner, source_type: "perplexity", source_input: topic,
    title: "시험 제목", caption, hashtags: ["태그"], keywords: ["전기차"],
  });
  assert.deepEqual(effects.revalidate, ["/candidates"]);
});

test("search modes use Search API once and optional selected model without Sonar fallback", async () => {
  const source = "https://example.invalid/search-result";
  for (const mode of ["search", "search_model"]) {
    const { collect, effects } = fixture({
      perplexity: (pathname) => pathname === "/search"
        ? Response.json({ results: [{ title: "보조금 소식", url: source, snippet: "발표 자료" }] })
        : providerJson("선택 모델 정리 " + source),
    });
    assert.deepEqual(await collect(owner, JSON.stringify({ mode, model })), { success: true, count: 1 });
    assert.deepEqual(effects.fetch.map(({ address }) => new URL(address).pathname),
      mode === "search" ? ["/search", "/v1/chat/completions"] : ["/search", "/orchestrator/v1/chat/completions", "/v1/chat/completions"]);
    assert.equal(JSON.parse(effects.fetch[0].init.body).query, topic);
    if (mode === "search_model") {
      const request = JSON.parse(effects.fetch[1].init.body);
      assert.equal(request.model, model);
      assert.ok(request.messages[1].content.includes(source));
    }
    assert.ok(JSON.parse(effects.fetch.at(-1).init.body).messages[1].content.includes(source));
    assert.equal(effects.inserts.length, 1);
  }
});

test("classifies provider failures without exposing response bodies or retrying and no failed collection persists", async () => {
  for (const [status, code, detail] of [
    [401, "auth", ""], [403, "forbidden", ""], [402, "balance", "insufficient balance"],
    [402, "tier", "requires usage tier 2"],
  ]) {
    const { collect, effects } = fixture({ perplexity: () => new Response(detail + " SYNTHETIC_PROVIDER_SECRET", { status }) });
    const result = await collect(owner);
    assert.equal(result.code, code);
    assert.doesNotMatch(result.error, /SYNTHETIC_PROVIDER_SECRET|fixture-perplexity/);
    assert.equal(effects.fetch.length, 1);
    assert.deepEqual(effects.inserts, []);
  }
  const ambiguous = fixture({ perplexity: (pathname) => pathname === "/search"
    ? Response.json({ results: [{ title: "시험", url: "https://example.invalid/fact" }] })
    : new Response("SYNTHETIC_PROVIDER_SECRET", { status: 402 }) });
  const ambiguousResult = await ambiguous.collect(owner, JSON.stringify({ mode: "search_model", model }));
  assert.equal(ambiguousResult.code, "tier_or_balance");
  assert.doesNotMatch(ambiguousResult.error, /SYNTHETIC_PROVIDER_SECRET/);
  assert.equal(ambiguous.effects.fetch.length, 2);
  assert.deepEqual(ambiguous.effects.inserts, []);
  const { collect, effects } = fixture({ rejectOpenAi: true });
  const result = await collect(owner);
  assert.match(result.error, /글감|게시글 주제/);
  assert.doesNotMatch(result.error, /SYNTHETIC_PROVIDER_SECRET/);
  assert.equal(effects.fetch.length, 2);
  assert.deepEqual(effects.inserts, []);
});

test("model GET checks app permission and the expected member before keys and returns a private list", async () => {
  const denied = fixture({ denied: true });
  assert.equal((await denied.models(owner)).status, 403);
  assert.deepEqual(denied.effects.keys, []);
  const { models, effects } = fixture({ perplexity: () => Response.json({ data: [{ id: model }] }) });
  assert.equal((await models()).status, 409);
  assert.equal((await models("member-a")).status, 409);
  assert.deepEqual(effects.keys, []);
  const response = await models(owner);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { models: [model] });
  assert.deepEqual(effects.keys, [[owner, "perplexity"]]);
  assert.equal(effects.fetch[0].address, "https://api.perplexity.ai/orchestrator/v1/models");
});

// 2026-12-06 Master msg_2292cbc43918: 운영 신고(기본 Sonar Pro 403) 회귀 시험.
test("default collection no longer calls the legacy Sonar route that now answers 403", async () => {
  for (const saved of [undefined, JSON.stringify({ mode: "sonar" })]) {
    const { collect, effects } = fixture({ perplexity: (pathname) => pathname === "/chat/completions"
      ? new Response("SYNTHETIC_PROVIDER_SECRET", { status: 403 })
      : agentReply() });
    assert.deepEqual(await collect(owner, saved), { success: true, count: 1 });
    assert.deepEqual(effects.fetch.map(({ address }) => new URL(address).pathname), ["/v1/agent", "/v1/chat/completions"]);
    assert.equal(JSON.parse(effects.fetch[0].init.body).temperature, undefined);
    assert.equal(effects.inserts.length, 1);
  }
});

test("only a completed Agent answer is structured and saved, once, without retry", async () => {
  for (const status of ["incomplete", "in_progress", "failed", "queued", null]) {
    const { collect, effects } = fixture({ perplexity: () => agentReply(status) });
    const result = await collect(owner);
    assert.ok(result.error, `status ${status} must stop`);
    assert.doesNotMatch(result.error, /fixture-perplexity/);
    assert.equal(effects.fetch.length, 1, `status ${status} must not retry or reach OpenAI`);
    assert.deepEqual(effects.inserts, []);
  }
  const empty = fixture({ perplexity: () => agentReply("completed", "  ") });
  assert.match((await empty.collect(owner)).error, /빈 응답/);
  assert.deepEqual(empty.effects.inserts, []);
});

test("completed Agent answer keeps provider sources for the caption step", async () => {
  const { collect, effects } = fixture({ perplexity: () => Response.json({
    status: "completed",
    output: [
      { type: "search_results", results: [{ id: 1, url: "https://a.example.invalid/1" }, { id: 1, url: "https://b.example.invalid/2" }, { url: "javascript:alert(1)" }] },
      { type: "message", content: [{ type: "output_text", text: "요약 [1]" }] },
    ],
  }) });
  assert.deepEqual(await collect(owner), { success: true, count: 1 });
  assert.match(JSON.parse(effects.fetch[1].init.body).messages[1].content, /요약 \[1\]\n\n출처:\n\[1\] https:\/\/a\.example\.invalid\/1\n\[2\] https:\/\/b\.example\.invalid\/2/);
});
