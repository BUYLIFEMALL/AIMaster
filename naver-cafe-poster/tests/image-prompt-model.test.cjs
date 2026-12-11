const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// 2026-12-01 gemini-2.5-flash 종료(구글이 flash-lite로 자동 연결). 이미지 설명 글은 같은 급의 3.5-flash-lite를 직접 부른다.
const source = fs.readFileSync(path.resolve(__dirname, "../src/lib/ai/imageGenerator.ts"), "utf8");

function load(fetchStub) {
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const stubs = {
    "server-only": {},
    "./fetchWithTimeout": { fetchWithTimeout: fetchStub },
    "./nanoBananaModels": { getNanoBananaConfig: () => ({}) },
    "./geminiImage": { generateGeminiImage: async () => ({}) },
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", js)((id) => {
    if (!(id in stubs)) throw new Error("unexpected import " + id);
    return stubs[id];
  }, mod, mod.exports);
  return mod.exports;
}

test("image prompt text call uses gemini-3.5-flash-lite on v1beta, once", async () => {
  const calls = [];
  const { generateContentImagePrompt } = load(async (url, init) => {
    calls.push({ url, init });
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ imagePrompt: "scene" }) }] } }] });
  });
  assert.equal(await generateContentImagePrompt("제목", "본문", "test-key"), "scene");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=test-key");
  assert.equal(JSON.parse(calls[0].init.body).generationConfig.responseMimeType, "application/json");
});

const reply = (parts) => Response.json({ candidates: [{ content: { parts } }] });
const failures = {
  "HTTP 400": async () => new Response("no", { status: 400 }),
  "HTTP 429": async () => new Response("no", { status: 429 }),
  "network or timeout error": async () => { throw new Error("aborted"); },
  "text is not JSON": async () => reply([{ text: "plain words" }]),
  "fenced JSON": async () => reply([{ text: "\u0060\u0060\u0060json\n{}\n\u0060\u0060\u0060" }]),
  "imagePrompt missing": async () => reply([{ text: "{}" }]),
  "no candidates": async () => Response.json({}),
  "body is not JSON": async () => new Response("<html>", { status: 200 }),
};
for (const [name, respond] of Object.entries(failures)) {
  test("falls back to a title-based prompt without retry: " + name, async () => {
    let count = 0;
    const { generateContentImagePrompt } = load(async () => { count++; return respond(); });
    const out = await generateContentImagePrompt("제목", "본문", "test-key");
    assert.equal(count, 1);
    assert.match(out, /single photorealistic scene of 제목,/);
  });
}
