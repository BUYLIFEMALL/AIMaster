// IMPROVEMENTS #11(2026-11-21) 알리 검색어 한→영 번역 — 회원 본인 Claude 키 경로 시험(실제 호출 없음, fetch 모의)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const src = new URL("../lib/ai/translateKeyword.ts", import.meta.url);

function load(fetchImpl, timers = { setTimeout, clearTimeout }) {
  const code = ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (n) => (n === "server-only" ? {} : require(n)), fetch: fetchImpl, JSON, Array, AbortController, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout }, { filename: "translateKeyword.ts" });
  // vm 안에서 만든 객체는 프로토타입이 달라 deepEqual이 실패하므로 결과를 이쪽 객체로 옮긴다
  return { ...exports, translateToEnglishKeyword: async (...a) => ({ ...(await exports.translateToEnglishKeyword(...a)) }) };
}

function recorder(reply) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return reply(url);
  };
  fn.calls = calls;
  return fn;
}
const ok = (data) => ({ ok: true, status: 200, json: async () => data });

test("Claude 키만 있어도 번역 — 회원 키를 헤더로, 저가 모델, 한 번만 호출", async () => {
  const f = recorder(() => ok({ content: [{ type: "text", text: "\"camping chair\"" }] }));
  const m = load(f);
  const r = await m.translateToEnglishKeyword("캠핑의자", { anthropic: "member-claude-key" });
  assert.deepEqual(r, { keyword: "camping chair", translated: true });
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].url, "https://api.anthropic.com/v1/messages");
  assert.equal(f.calls[0].init.headers["x-api-key"], "member-claude-key");
  assert.equal(f.calls[0].body.model, m.TRANSLATE_CLAUDE_MODEL);
  assert.match(m.TRANSLATE_CLAUDE_MODEL, /haiku/);
});

test("여러 키가 있으면 Claude를 먼저 쓰고 다른 제공자는 부르지 않음", async () => {
  const f = recorder(() => ok({ content: [{ type: "text", text: "bike light" }] }));
  const r = await load(f).translateToEnglishKeyword("자전거 라이트", { anthropic: "a", openai: "o", gemini: "g" });
  assert.equal(r.keyword, "bike light");
  assert.deepEqual(f.calls.map((c) => new URL(c.url).host), ["api.anthropic.com"]);
});

test("Claude 실패 시 재시도·다른 제공자 전환 없이 원본 키워드로", async () => {
  const f = recorder(() => ({ ok: false, status: 529, json: async () => ({}) }));
  const r = await load(f).translateToEnglishKeyword("캠핑의자", { anthropic: "a", openai: "o" });
  assert.deepEqual(r, { keyword: "캠핑의자", translated: false });
  assert.equal(f.calls.length, 1);
});

test("Claude 키가 없으면 기존 순서(OpenAI → Gemini) 그대로", async () => {
  const f = recorder((u) => (u.includes("openai") ? ok({ choices: [{ message: { content: "tumbler" } }] }) : ok({})));
  const r = await load(f).translateToEnglishKeyword("텀블러", { anthropic: null, openai: "o", gemini: "g" });
  assert.equal(r.keyword, "tumbler");
  assert.equal(new URL(f.calls[0].url).host, "api.openai.com");
});

test("한글이 없거나 키가 하나도 없으면 호출하지 않음", async () => {
  const f = recorder(() => ok({}));
  const m = load(f);
  assert.deepEqual(await m.translateToEnglishKeyword("camping chair", { anthropic: "a" }), { keyword: "camping chair", translated: false });
  assert.deepEqual(await m.translateToEnglishKeyword("캠핑의자", {}), { keyword: "캠핑의자", translated: false });
  assert.equal(f.calls.length, 0);
});

test("호출 네 곳 모두 회원 본인 anthropic 키를 넘김(소스 구조)", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  for (const p of ["lib/actions/sourcing.ts", "lib/actions/batchMargin.ts", "lib/priceAlert.ts", "lib/sourcingAlert.ts"]) {
    const s = read(p);
    assert.match(s, /resolveApiKey\(supabase, [\w.]+, "anthropic"\)/, p);
    assert.match(s, /anthropic: (auth\.)?anthropicKey/, p);
  }
  assert.doesNotMatch(read("lib/actions/sourcing.ts"), /OpenAI 또는 Gemini 키를 등록하면/);
});

// Master msg_dbc611df4d09 보강 — 제공자는 호출 전 키 유무로 한 번만 정하고, 실패·시간 초과 뒤 다른 제공자를 부르지 않음
test("시간 초과(요청 자체 실패)도 한 번만 — 다른 제공자 자동 호출 0, 원본 키워드", async () => {
  const f = recorder(() => { throw new Error("The operation was aborted due to timeout"); });
  const r = await load(f).translateToEnglishKeyword("캠핑의자", { anthropic: "a", openai: "o", gemini: "g" });
  assert.deepEqual(r, { keyword: "캠핑의자", translated: false });
  assert.deepEqual(f.calls.map((c) => new URL(c.url).host), ["api.anthropic.com"]);
});

test("Gemini 키만 있는 회원은 기존대로 Gemini 한 번", async () => {
  const f = recorder(() => ok({ candidates: [{ content: { parts: [{ text: "tumbler" }] } }] }));
  const r = await load(f).translateToEnglishKeyword("텀블러", { gemini: "g" });
  assert.deepEqual(r, { keyword: "tumbler", translated: true });
  assert.deepEqual(f.calls.map((c) => new URL(c.url).host), ["generativelanguage.googleapis.com"]);
});

test("OpenAI 실패·시간 초과 때도 Gemini로 넘어가지 않음(기존 회원 동작 유지)", async () => {
  for (const reply of [() => ({ ok: false, status: 500, json: async () => ({}) }), () => { throw new Error("timeout"); }]) {
    const f = recorder(reply);
    const r = await load(f).translateToEnglishKeyword("텀블러", { openai: "o", gemini: "g" });
    assert.deepEqual(r, { keyword: "텀블러", translated: false });
    assert.deepEqual(f.calls.map((c) => new URL(c.url).host), ["api.openai.com"]);
  }
});

// A2(Master msg_68b73a3348c1) — 요청·본문 수신을 마감 하나로 묶고 취소 신호 전달. 시험에서는 타이머만 20ms로 줄여 실제로 기다리지 않는다
function fastTimers() {
  const t = { ms: [], cleared: 0 };
  t.setTimeout = (fn, ms) => { t.ms.push(ms); return setTimeout(fn, 20); };
  t.clearTimeout = (id) => { t.cleared++; clearTimeout(id); };
  return t;
}

test("A2 지연 요청 — 마감 15초에 취소 신호, 원본 키워드, 호출 1회·다른 제공자 0", async () => {
  const calls = [];
  const f = (url, init) => {
    calls.push({ url, init });
    return new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted"))));
  };
  const t = fastTimers();
  const m = load(f, t);
  const r = await m.translateToEnglishKeyword("캠핑의자", { anthropic: "a", openai: "o", gemini: "g" });
  assert.deepEqual(r, { keyword: "캠핑의자", translated: false });
  assert.equal(calls.length, 1);
  assert.equal(new URL(calls[0].url).host, "api.anthropic.com");
  assert.equal(calls[0].init.signal.aborted, true);
  assert.deepEqual(t.ms, [m.TRANSLATE_CLAUDE_TIMEOUT_MS]);
  assert.equal(m.TRANSLATE_CLAUDE_TIMEOUT_MS, 15000);
});

test("A2 지연 본문 — 응답 머리만 오고 본문이 끝나지 않아도(취소 신호를 무시해도) 마감에 끝남, 호출 1회", async () => {
  for (const respectsSignal of [false, true]) {
    const calls = [];
    const f = (url, init) => {
      calls.push({ url, init });
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => new Promise((_, reject) => { if (respectsSignal) init.signal.addEventListener("abort", () => reject(new Error("aborted"))); }),
      });
    };
    const t = fastTimers();
    const r = await load(f, t).translateToEnglishKeyword("텀블러", { anthropic: "a", gemini: "g" });
    assert.deepEqual(r, { keyword: "텀블러", translated: false });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].init.signal.aborted, true);
  }
});

test("A2 정상 응답은 마감 전에 끝나고 타이머를 치우며 취소하지 않음", async () => {
  const calls = [];
  const f = async (url, init) => { calls.push(init); return ok({ content: [{ type: "text", text: "camping chair" }] }); };
  const t = fastTimers();
  const r = await load(f, t).translateToEnglishKeyword("캠핑의자", { anthropic: "a" });
  assert.deepEqual(r, { keyword: "camping chair", translated: true });
  assert.equal(t.cleared, 1);
  assert.equal(calls[0].signal.aborted, false);
});
