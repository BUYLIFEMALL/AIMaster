// 2026-11-28 (CC-SNS-01, Master msg_fd1045a4638d): 새 GET /api/perplexity/models 가 Perplexity 거절을 의미별 상태·안내로 돌려주는지 합성 확인.
// 실제 Perplexity 호출 0(fetch 가짜). 기존 perplexity-manual.test.cjs 의 불러오기 방식과 같다.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");
const RAW = "RAW-PROVIDER-BODY-should-not-leak";
const headers = { "x-expected-member": "member-b" };

function setup({ respond, access = { allowed: true, user: { id: "member-b" } }, key = "test-perplexity" } = {}) {
  const effects = { keys: [], fetch: [] };
  const stubs = {
    "server-only": {},
    "next/server": { NextResponse: Response },
    "@/lib/access": { checkProgramAccessApi: async () => access },
    "@/lib/supabase/server": { createClient: async () => ({}) },
    "@/lib/apiKeys": { resolveApiKey: async (_, id, provider) => { effects.keys.push([id, provider]); return key; } },
  };
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const code = ts.transpileModule(fs.readFileSync(path.join(src, file), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    const mod = { exports: {} };
    new Function("require", "module", "exports", "fetch", "console", code)((name) => {
      if (name in stubs) return stubs[name];
      if (name.startsWith("@/")) return load(name.slice(2) + ".ts");
      if (name.startsWith(".")) return load(path.join(path.dirname(file), name + ".ts"));
      return require(name);
    }, mod, mod.exports, async (url, init) => { effects.fetch.push({ url: String(url), init }); return respond(); }, { warn() {}, log() {}, error() {} });
    cache.set(file, mod.exports);
    return mod.exports;
  }
  const route = load("app/api/perplexity/models/route.ts");
  return { effects, get: () => route.GET(new Request("https://threads.example.invalid/api/perplexity/models", { headers })) };
}

const cases = [
  { name: "401 키 인증 실패", upstream: () => new Response(RAW, { status: 401 }), status: 401, code: "auth", must: [/401/, /키/], mustNot: [/권한/] },
  { name: "403 프로젝트 권한", upstream: () => new Response(RAW, { status: 403 }), status: 403, code: "forbidden", must: [/403/, /프로젝트/], mustNot: [/인증에 실패/] },
  { name: "402 등급 명시", upstream: () => new Response('{"error":{"message":"requires usage tier 3 or higher, and your organization is on tier 1"}}', { status: 402 }), status: 402, code: "tier", must: [/필요 Tier 3/, /현재 Tier 1/], mustNot: [] },
  { name: "402 이유 없음(모델 목록 = orchestrator)", upstream: () => new Response(RAW, { status: 402 }), status: 402, code: "tier_or_balance", must: [/402/], mustNot: [] },
  { name: "429 한도", upstream: () => new Response(RAW, { status: 429 }), status: 429, code: "rate_limit", must: [/429/], mustNot: [] },
  { name: "500 업체 오류", upstream: () => new Response(RAW, { status: 500 }), status: 502, code: "upstream", must: [/500/], mustNot: [] },
];

for (const c of cases) {
  test(`모델 목록 거절 — ${c.name}: 상태 ${c.status}·code ${c.code}, 원문 비노출, 비공개 응답`, async () => {
    const { get, effects } = setup({ respond: c.upstream });
    const res = await get();
    assert.equal(res.status, c.status);
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    const body = await res.json();
    assert.equal(body.code, c.code);
    for (const re of c.must) assert.match(body.error, re);
    for (const re of c.mustNot) assert.doesNotMatch(body.error, re);
    assert.ok(!JSON.stringify(body).includes(RAW), "업체 응답 원문을 넣지 않는다");
    assert.equal(effects.fetch.length, 1);
    assert.equal(effects.fetch[0].url, "https://api.perplexity.ai/orchestrator/v1/models");
    assert.equal(effects.fetch[0].init.headers.Authorization, "Bearer test-perplexity", "회원 본인 키만 쓴다");
  });
}

test("이용 권한이 없으면 키 조회·외부 호출 없이 그 상태로 거절", async () => {
  const { get, effects } = setup({ respond: () => Response.json({ data: [] }), access: { allowed: false, error: "권한 없음", status: 403 } });
  const res = await get();
  assert.equal(res.status, 403);
  assert.equal(effects.keys.length, 0);
  assert.equal(effects.fetch.length, 0);
});

test("본인 Perplexity 키가 없으면 400 no_key, 외부 호출 없음(운영자 키 폴백 없음)", async () => {
  const { get, effects } = setup({ respond: () => Response.json({ data: [] }), key: null });
  const res = await get();
  assert.equal(res.status, 400);
  assert.equal((await res.json()).code, "no_key");
  assert.equal(effects.fetch.length, 0);
});

test("업체 연결 자체가 실패하면 502 upstream", async () => {
  const { get } = setup({ respond: () => { throw new Error("network down"); } });
  const res = await get();
  assert.equal(res.status, 502);
  assert.equal((await res.json()).code, "upstream");
});
