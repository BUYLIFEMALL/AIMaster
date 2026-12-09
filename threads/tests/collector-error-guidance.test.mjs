import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// 실제 Next 서버 의존성(server-only, next/cache, supabase, access, apiKeys)만 모의 모듈로 치환하고
// 실제 collector.ts 및 candidates.ts 로직을 그대로 실행한다(외부 네트워크 0건).
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    if (specifier === "next/cache") {
      return { url: "data:text/javascript,export const revalidatePath = () => {};", shortCircuit: true };
    }
    if (specifier === "@/lib/access") {
      return {
        url: "data:text/javascript,export const requireProgramAccess = async () => ({ id: 'test-user' });",
        shortCircuit: true,
      };
    }
    if (specifier === "@/lib/supabase/server") {
      return { url: "data:text/javascript,export const createClient = async () => ({});", shortCircuit: true };
    }
    if (specifier === "@/lib/apiKeys") {
      return {
        url: "data:text/javascript,export const resolveApiKey = async (_sb, _uid, p) => p === 'perplexity' ? 'pplx-mock' : 'sk-mock';",
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(rootDir, "src", specifier.slice(2)) + ".ts";
      return { url: `file:///${target.replace(/\\/g, "/")}`, shortCircuit: true };
    }
    if (specifier.startsWith("./") && context.parentURL?.endsWith(".ts") && !specifier.endsWith(".ts")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { collectFromPerplexityAction } = await import("../src/lib/actions/candidates.ts");

function makeForm(topic = "AI자동화") {
  const fd = new FormData();
  fd.set("topic", topic);
  fd.set("x-expected-member", "test-user");
  return fd;
}

const RAW_MARKER = "SYNTHETIC_SECRET_PROVIDER_BODY_DO_NOT_LEAK_9911";

async function runWithMockFetch(mockImpl) {
  const orig = globalThis.fetch;
  globalThis.fetch = mockImpl;
  try {
    return await collectFromPerplexityAction({}, makeForm());
  } finally {
    globalThis.fetch = orig;
  }
}

// 2026-11-26 (CC-BLOG-01/SNS, Master msg_3e100d815911 THREADS-PPLX-STATUS): 401과 403을 다른 원인으로 안내한다.
// 401 = 키 인증 실패 → 키 확인·재발급·설정 등록, 403 = 그 Perplexity API 프로젝트(그룹)의 사용 권한·설정 확인.
// 앱 구독·잔액을 원인으로 단정하지 않는다(잔액은 429 안내 몫).
test("Perplexity 401 says the key failed authentication: check/reissue the key and register it in settings", async () => {
  const res = await runWithMockFetch(async () => new Response(RAW_MARKER, { status: 401 }));
  assert.ok(res.error);
  assert.match(res.error, /Perplexity API 키/);
  assert.match(res.error, /인증/);
  assert.match(res.error, /재발급/);
  assert.match(res.error, /\/settings/);
  assert.ok(res.error.includes("401"));
  assert.doesNotMatch(res.error, /권한/);
  assert.doesNotMatch(res.error, /구독|잔액|크레딧|결제/);
  assert.ok(!res.error.includes(RAW_MARKER));
});

test("Perplexity 403 says the key's Perplexity API project lacks permission/settings, not that the key is invalid", async () => {
  const res = await runWithMockFetch(async () => new Response(RAW_MARKER, { status: 403 }));
  assert.ok(res.error);
  assert.match(res.error, /Perplexity/);
  assert.match(res.error, /권한/);
  assert.match(res.error, /프로젝트/);
  assert.match(res.error, /설정/);
  assert.ok(res.error.includes("403"));
  assert.doesNotMatch(res.error, /유효하지 않/);
  assert.doesNotMatch(res.error, /구독|잔액|크레딧|결제/);
  assert.ok(!res.error.includes(RAW_MARKER));
});

// 2026-12-06: 기본 수집은 Agent API(/v1/agent) 응답 모양을 쓴다(완료 상태만 정리 단계로 넘어감).
const AGENT_COMPLETED = {
  status: "completed",
  output: [{ type: "message", content: [{ type: "output_text", text: "트렌드 요약 본문" }] }],
};

test("Perplexity 200 -> OpenAI structure 401/403 returns OpenAI key guidance (not Perplexity) without raw body", async () => {
  for (const status of [401, 403]) {
    let callIdx = 0;
    const res = await runWithMockFetch(async (url) => {
      callIdx += 1;
      if (String(url).includes("perplexity.ai")) {
        return new Response(
          JSON.stringify(AGENT_COMPLETED),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(RAW_MARKER, { status });
    });
    assert.equal(callIdx, 2);
    assert.ok(res.error, `OpenAI status ${status} should return error`);
    assert.match(res.error, /OpenAI API 키/);
    assert.doesNotMatch(res.error, /Perplexity/);
    assert.ok(res.error.includes(String(status)));
    assert.ok(!res.error.includes(RAW_MARKER));
  }
});

test("Perplexity 429/503 preserves rate-limit/server guidance without leaking raw body", async () => {
  for (const [status, pattern] of [
    [429, /한도|잔액/],
    [503, /일시적인 오류/],
  ]) {
    const res = await runWithMockFetch(async () => new Response(RAW_MARKER, { status }));
    assert.ok(res.error);
    assert.match(res.error, /Perplexity/);
    assert.match(res.error, pattern);
    assert.ok(res.error.includes(String(status)));
    assert.ok(!res.error.includes(RAW_MARKER));
  }
});

test("OpenAI structure 429/503 preserves rate-limit/server guidance without leaking raw body", async () => {
  for (const [status, pattern] of [
    [429, /한도|잔액/],
    [503, /일시적인 오류/],
  ]) {
    const res = await runWithMockFetch(async (url) => {
      if (String(url).includes("perplexity.ai")) {
        return new Response(
          JSON.stringify(AGENT_COMPLETED),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(RAW_MARKER, { status });
    });
    assert.ok(res.error);
    assert.match(res.error, /OpenAI/);
    assert.match(res.error, pattern);
    assert.ok(res.error.includes(String(status)));
    assert.ok(!res.error.includes(RAW_MARKER));
  }
});
