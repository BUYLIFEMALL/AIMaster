/* eslint-disable @typescript-eslint/no-require-imports -- Isolated TypeScript fixtures use a CommonJS loader. */
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { test } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const app = path.resolve(__dirname, "..");
const owner = "member-a";
const origin = "https://crawler.example.invalid";
const target = "https://fixture.example.invalid/articles";
const html = '<ul><li>합성 목록</li></ul>';
const rows = [{ title: " 합성 결과 ", url: "/article/1", imgUrl: "/image.png" }];

function fixture({ allowed = true, providerError, noKey = false, responseContent = JSON.stringify({ items: rows }) } = {}) {
  const effects = { access: [], providers: [], keys: [], requests: [], usage: [] };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : ["2026-11-26T01:00:00Z"])); }
  }
  const stubs = {
    "server-only": {},
    "next/server": { NextResponse: Response },
    "@/lib/access": {
      checkProgramAccessApi: async () => {
        effects.access.push(owner);
        return allowed ? { allowed: true, user: { id: owner } } : { allowed: false, status: 403, error: "이용 불가" };
      },
      logProgramUsage: async (data) => effects.usage.push(data),
    },
    "@/lib/supabase/server": { createClient: async () => ({}) },
    "@/lib/apiKeys": {
      getRegisteredProviders: async (_, id) => {
        effects.providers.push(id);
        return new Set(["perplexity", "openai"]);
      },
      resolveApiKey: async (_, id, provider) => {
        effects.keys.push([id, provider]);
        return noKey ? null : "FIXTURE_KEY_" + provider;
      },
    },
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const source = fs.readFileSync(path.join(app, file), "utf8");
    const code = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const entry = { exports: {} };
    new Function("require", "module", "exports", "Date", "fetch", code)((id) => {
      if (id in stubs) return stubs[id];
      if (id.startsWith("@/")) return load("src/" + id.slice(2) + ".ts");
      if (id.startsWith(".")) return load(path.posix.join(path.posix.dirname(file), id + ".ts"));
      return require(id);
    }, entry, entry.exports, Clock, async (address, options) => {
      effects.requests.push({ address: String(address), options });
      if (providerError) return new Response(providerError.body, { status: providerError.status });
      if (String(address).includes("api.anthropic.com")) return Response.json({ content: [{ type: "text", text: responseContent }] });
      if (String(address).includes("generativelanguage.googleapis.com")) return Response.json({ candidates: [{ content: { parts: [{ text: responseContent }] } }] });
      return Response.json({ choices: [{ message: { content: responseContent } }] });
    });
    cache.set(file, entry.exports);
    return entry.exports;
  }
  return {
    effects,
    post({ member, from = origin, body = { model: "sonar", url: target, html } } = {}) {
      const headers = { "Content-Type": "application/json", origin: from };
      if (member) headers["x-expected-member"] = member;
      const request = new Request(origin + "/api/inspect/ai", { method: "POST", headers, body: JSON.stringify(body) });
      request.nextUrl = new URL(request.url);
      return load("src/app/api/inspect/ai/route.ts").POST(request);
    },
    get(member) {
      const headers = member ? { "x-expected-member": member } : undefined;
      return load("src/app/api/inspect/ai/route.ts").GET(new Request(origin + "/api/inspect/ai", { headers }));
    },
  };
}

test("wrong or missing screen member stops the manual AI route before keys or effects", async () => {
  const run = fixture();
  assert.equal((await run.post({ member: "member-b" })).status, 409);
  assert.equal((await run.post()).status, 409);
  assert.deepEqual(run.effects.keys, []);
  assert.deepEqual(run.effects.requests, []);
  assert.deepEqual(run.effects.usage, []);
});

test("provider names are private and read only for the confirmed member", async () => {
  const run = fixture();
  assert.equal((await run.get()).status, 409);
  assert.equal((await run.get("member-b")).status, 409);
  assert.deepEqual(run.effects.providers, []);
  const response = await run.get(owner);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { providers: ["perplexity", "openai"] });
  assert.deepEqual(run.effects.providers, [owner]);
  assert.deepEqual(run.effects.keys, []);
  assert.deepEqual(run.effects.requests, []);
});

test("wrong origin, denied access and invalid model or empty HTML do no work", async () => {
  const permitted = fixture();
  assert.equal((await permitted.post({ from: "https://other.example.invalid", member: owner })).status, 403);
  assert.deepEqual(permitted.effects.access, []);
  assert.equal((await permitted.post({ member: owner, body: { url: target, html, model: "unregistered/provider" } })).status, 400);
  assert.equal((await permitted.post({ member: owner, body: { url: target, html: " ", model: "sonar" } })).status, 400);
  assert.equal((await permitted.post({ member: owner, body: { url: "-", html, model: "sonar" } })).status, 400);
  const denied = fixture({ allowed: false });
  assert.equal((await denied.get(owner)).status, 403);
  assert.equal((await denied.post({ member: owner })).status, 403);
  for (const run of [permitted, denied]) {
    assert.deepEqual(run.effects.providers, []);
    assert.deepEqual(run.effects.keys, []);
    assert.deepEqual(run.effects.requests, []);
    assert.deepEqual(run.effects.usage, []);
  }
  const missingKey = fixture({ noKey: true });
  const response = await missingKey.post({ member: owner });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, "no_key");
  assert.deepEqual(missingKey.effects.requests, []);
  assert.deepEqual(missingKey.effects.usage, []);
});

test("all existing providers, including both Sonar models, preserve wire bytes, output and accepted usage", async () => {
  // Body hashes captured from f6f627307 under the same fixed clock and HTML fixture.
  for (const [provider, model, endpoint, hash] of [
    ["perplexity", "sonar", "https://api.perplexity.ai/chat/completions", "fc14aae26e444320ead86a3425cea604d825022ab158d42da9b16d13d6e4a494"],
    ["perplexity", "sonar-pro", "https://api.perplexity.ai/chat/completions", "158beffbc6946ad81fb117186506486d1634e80e2907b9ac3bbe5fb6bbd85631"],
    ["openai", "gpt-5.6-luna", "https://api.openai.com/v1/chat/completions", "2aa1fa4cea0e4a9f476c3e806bc258e9aa612f263159a5c40016c233cb9ecf1c"],
    ["anthropic", "claude-haiku-4-5", "https://api.anthropic.com/v1/messages", "f0c7cceafe0ef9b9f8176b08265dbc2df0054aba05ac9c0d7ec89bb7bf40e4df"],
    ["gemini", "gemini-3.5-flash-lite", "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=FIXTURE_KEY_gemini", "45c5441ff5048329b914e0d502e838a6ddd94039727cc3d993d0998e185f0268"],
  ]) {
    const run = fixture();
    const result = await run.post({ member: owner, body: { url: target, html, model } });
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { items: [{
      no: 1, title: "합성 결과", url: "https://fixture.example.invalid/article/1", imgUrl: "https://fixture.example.invalid/image.png",
    }] });
    const [request] = run.effects.requests;
    assert.equal(run.effects.requests.length, 1);
    assert.equal(request.address, endpoint);
    assert.equal(createHash("sha256").update(request.options.body).digest("hex"), hash);
    assert.deepEqual(run.effects.keys, [[owner, provider]]);
    assert.deepEqual(run.effects.usage, [{ userId: owner, action: "inspect_ai", metadata: { provider, model, items: 1 } }]);
  }
});

test("HTML and normalized table length limits remain in force", async () => {
  const run = fixture({ responseContent: JSON.stringify(Array(201).fill({ title: "A".repeat(310) })) });
  const result = await run.post({ member: owner, body: { html: "X".repeat(45_000) + "SENTINEL", url: target, model: "sonar" } });
  const { items } = await result.json();
  assert.equal(items.length, 200);
  assert.equal(items[199].no, 200);
  assert.equal(items[199].title.length, 300);
  assert.equal(items[199].url, target);
  assert.equal(items[199].imgUrl, "");
  const request = JSON.parse(run.effects.requests[0].options.body);
  assert.equal(request.messages[1].content.split("HTML 내용:\n")[1], "X".repeat(45_000));
});

test("provider failures hide raw bodies, keep classification without fallback, and never record success", async () => {
  for (const [providerStatus, status, code, hint] of [
    [401, 401, "auth", ""], [403, 403, "forbidden", ""], [402, 402, "balance", ""],
    [402, 402, "tier", "requires usage tier 2"], [429, 429, "rate_limit", ""], [500, 502, "upstream", ""],
  ]) {
    const run = fixture({ providerError: { status: providerStatus, body: hint + " FIXTURE_RAW_RESPONSE" } });
    const result = await run.post({ member: owner });
    assert.equal(result.status, status);
    const body = await result.json();
    assert.equal(body.code, code);
    assert.doesNotMatch(body.error, /FIXTURE_RAW_RESPONSE|FIXTURE_KEY_/);
    assert.equal(run.effects.requests.length, 1);
    assert.deepEqual(run.effects.usage, []);
  }
  for (const model of ["gpt-5.6-luna", "claude-haiku-4-5", "gemini-3.5-flash-lite"]) {
    const run = fixture({ providerError: { status: 500, body: "FIXTURE_RAW_RESPONSE" } });
    const result = await run.post({ member: owner, body: { model, url: target, html } });
    assert.equal(result.status, 502);
    assert.doesNotMatch((await result.json()).error, /FIXTURE_RAW_RESPONSE|FIXTURE_KEY_/);
    assert.equal(run.effects.requests.length, 1);
    assert.deepEqual(run.effects.usage, []);
  }
});
