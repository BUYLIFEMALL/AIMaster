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

test("Perplexity 401/403 returns Perplexity key guidance without leaking raw body", async () => {
  for (const status of [401, 403]) {
    const res = await runWithMockFetch(async () => new Response(RAW_MARKER, { status }));
    assert.ok(res.error, `status ${status} should return error`);
    assert.match(res.error, /Perplexity API 키/);
    assert.ok(res.error.includes(String(status)));
    assert.ok(!res.error.includes(RAW_MARKER));
  }
});

test("Perplexity 200 -> OpenAI structure 401/403 returns OpenAI key guidance (not Perplexity) without raw body", async () => {
  for (const status of [401, 403]) {
    let callIdx = 0;
    const res = await runWithMockFetch(async (url) => {
      callIdx += 1;
      if (String(url).includes("perplexity.ai")) {
        return new Response(
          JSON.stringify({ choices: [{ message: { content: "트렌드 요약 본문" } }] }),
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
          JSON.stringify({ choices: [{ message: { content: "트렌드 요약 본문" } }] }),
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
