// AI 프롬프트 생성기 — 가짜 응답(합성 대역)만 쓴다. 실제 AI 호출·실제 키·DB 없음.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleEnhancePost } from "../src/lib/enhance/handler.ts";
import { ENHANCE_ITEM_ID, IDEA_LIMIT, buildEnhanceMessages, parseEnhanceResponse, validateEnhance } from "../src/lib/enhance/protocol.ts";
import { loadEnhanceSettings, saveEnhanceSettings } from "../src/lib/enhance/client.ts";
import { ENGINE_PROMPT_LIMIT } from "../src/lib/prompts/board.ts";
import { memoryStorage } from "./mockEngine.mjs";

const A = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
const ORIGIN = "https://free-image-studio.buylife.xyz";
const FAKE_KEY = "synthetic-test-key-not-real";
const GOOD = "A Korean woman in her thirties sipping coffee by a rainy window, soft warm tungsten light, 50mm lens, shallow depth of field. No text, letters, logos or watermarks.";

function fakeProvider(text = JSON.stringify({ items: [{ id: ENHANCE_ITEM_ID, en: GOOD }] }), { throwNet = false } = {}) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url: String(url), init });
    if (throwNet) throw new TypeError("network");
    return new Response(JSON.stringify({ content: [{ type: "text", text }], stop_reason: "end_turn" }), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { calls, fetcher };
}
function deps({ allowed = true, key = FAKE_KEY, provider = fakeProvider() } = {}) {
  const keyReads = [];
  return {
    provider,
    keyReads,
    d: {
      checkAccess: async () => (allowed ? { allowed: true, userId: A } : { allowed: false, error: "로그인이 필요합니다.", status: 401 }),
      getKey: async (userId, p) => (keyReads.push([userId, p]), key),
      fetcher: provider.fetcher,
      now: () => new Date("2026-11-25T00:00:00Z"),
    },
  };
}
const post = (body, origin = ORIGIN) => new Request(`${ORIGIN}/api/enhance-prompt`, { method: "POST", headers: { "content-type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body) });
const BODY = { consent: true, model: "claude-haiku-5-5", idea: "비 오는 날 창가에서 커피 마시는 여성", styleId: "photorealistic" };

test("요청 검사 — 모델·아이디어·화풍", () => {
  assert.equal(validateEnhance(BODY).styleId, "photorealistic");
  assert.throws(() => validateEnhance({ ...BODY, model: "gpt-x" }));
  assert.throws(() => validateEnhance({ ...BODY, idea: "  " }));
  assert.throws(() => validateEnhance({ ...BODY, idea: "가".repeat(IDEA_LIMIT + 1) }));
  assert.throws(() => validateEnhance({ ...BODY, styleId: "anime" }));
});

test("지시문 — 당해 연도, 한국인 기본, 영문 ASCII·한 줄 상한, 부정어 칸 없음", () => {
  const { system, user } = buildEnhanceMessages(validateEnhance(BODY), 2026);
  assert.ok(system.includes("Current year: 2026"));
  assert.ok(system.includes("describe them as Korean"));
  assert.ok(system.includes(`at most ${ENGINE_PROMPT_LIMIT - 140} characters`));
  assert.ok(system.includes("Do not add a negative prompt"));
  assert.ok(user.includes("photorealistic") && user.includes("커피"));
});

test("응답 검사 — 한 개만, 영문으로 다듬고, 너무 짧거나 모양이 다르면 쓰지 않는다", () => {
  assert.equal(parseEnhanceResponse(JSON.stringify({ items: [{ id: ENHANCE_ITEM_ID, en: `"${GOOD}"` }] })).prompt, GOOD);
  const ko = parseEnhanceResponse(JSON.stringify({ items: [{ id: ENHANCE_ITEM_ID, en: "카페 A cozy cafe interior at dusk" }] }));
  assert.equal(ko.prompt, "A cozy cafe interior at dusk. No text, letters, logos or watermarks.", "제외 문장이 없으면 끝에 붙인다");
  assert.equal(ko.removedNonAscii, true);
  assert.throws(() => parseEnhanceResponse("not json"));
  assert.throws(() => parseEnhanceResponse(JSON.stringify({ items: [] })));
  assert.throws(() => parseEnhanceResponse(JSON.stringify({ items: [{ id: "x", en: GOOD }] })));
  assert.throws(() => parseEnhanceResponse(JSON.stringify({ items: [{ id: ENHANCE_ITEM_ID, en: "only two" }] })));
});

test("권한이 없거나 다른 사이트 요청이면 키도 읽지 않고 호출 0", async () => {
  for (const [opts, req, status] of [
    [{ allowed: false }, post(BODY), 401],
    [{}, post(BODY, "https://evil.example"), 403],
    [{}, post(BODY, null), 403],
  ]) {
    const t = deps(opts);
    const r = await handleEnhancePost(req, t.d);
    assert.equal(r.status, status);
    assert.equal(t.keyReads.length, 0);
    assert.equal(t.provider.calls.length, 0);
  }
});

test("동의 표시가 없거나 요청이 잘못되면 키도 읽지 않고 호출 0", async () => {
  for (const body of [{ ...BODY, consent: false }, { ...BODY, consent: "true" }, { ...BODY, model: "nope" }, { ...BODY, idea: "" }]) {
    const t = deps();
    const r = await handleEnhancePost(post(body), t.d);
    assert.equal(r.status, 400);
    assert.equal(t.keyReads.length + t.provider.calls.length, 0);
  }
});

test("본인 키가 없으면 등록 안내, 호출 0", async () => {
  const t = deps({ key: null });
  const r = await handleEnhancePost(post(BODY), t.d);
  assert.equal(r.status, 400);
  assert.equal(r.body.code, "needKey");
  assert.deepEqual(t.keyReads, [[A, "anthropic"]], "로그인한 회원의 고른 플랫폼 키만 읽는다");
  assert.equal(t.provider.calls.length, 0);
});

test("정상: 호출은 정확히 한 번, 키는 응답에 없다", async () => {
  const t = deps();
  const r = await handleEnhancePost(post(BODY), t.d);
  assert.equal(r.status, 200);
  assert.equal(r.body.prompt, GOOD);
  assert.equal(t.provider.calls.length, 1);
  assert.ok(!JSON.stringify(r.body).includes(FAKE_KEY));
});

test("응답을 못 받아도 다시 부르지 않는다(재시도 0)", async () => {
  const t = deps({ provider: fakeProvider(undefined, { throwNet: true }) });
  const r = await handleEnhancePost(post(BODY), t.d);
  assert.ok(r.status >= 400);
  assert.equal(t.provider.calls.length, 1);
});

test("설정은 회원별로 브라우저에 — 동의·모델(모르는 모델은 버림)", () => {
  const s = memoryStorage();
  assert.deepEqual(loadEnhanceSettings(s, A), { consent: false, model: null });
  saveEnhanceSettings(s, A, { consent: true, model: "claude-haiku-5-5" });
  assert.deepEqual(loadEnhanceSettings(s, A), { consent: true, model: "claude-haiku-5-5" });
  saveEnhanceSettings(s, A, { consent: true, model: "made-up" });
  assert.equal(loadEnhanceSettings(s, A).model, null);
  assert.deepEqual(loadEnhanceSettings(s, "bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb"), { consent: false, model: null });
});

test("화면 연결: 이미지 생성 화면 안, 설명 칸에 한 줄로, 동의·키가 있어야 버튼이 켜진다", async () => {
  const create = await readFile(new URL("../src/components/studio/CreateScreen.tsx", import.meta.url), "utf8");
  assert.ok(create.includes("<PromptGenerator key={memberId} memberId={memberId} disabled={running} onInsert={(line) => setText("));
  const gen = await readFile(new URL("../src/components/studio/PromptGenerator.tsx", import.meta.url), "utf8");
  assert.ok(gen.includes("disabled={disabled || busy || !model || !settings.consent || !idea.trim()}"));
  assert.ok(gen.includes("await gate.run("), "빠르게 두 번 눌러도 한 번");
  const route = await readFile(new URL("../src/app/api/enhance-prompt/route.ts", import.meta.url), "utf8");
  assert.ok(route.includes('export const dynamic = "force-dynamic";') && route.includes("checkProgramAccessApi()") && route.includes("getUserApiKey"));
});

test("Claude 전용: OpenAI·Gemini 모델 요청은 키를 읽기 전에 거절, 호출 0 (Master msg_6f9d84e7a16c)", async () => {
  for (const model of ["gpt-6-luna", "gpt-6.1-terra", "gemini-3.5-flash-lite", "gemini-3.8-flash"]) {
    const t = deps();
    const r = await handleEnhancePost(post({ ...BODY, model }), t.d);
    assert.equal(r.status, 400, model);
    assert.equal(r.body.code, "model");
    assert.equal(t.keyReads.length + t.provider.calls.length, 0, model);
  }
  for (const model of ["claude-haiku-5-5", "claude-sonnet-5-5"]) {
    const t = deps();
    assert.equal((await handleEnhancePost(post({ ...BODY, model }), t.d)).status, 200, model);
    assert.deepEqual(t.keyReads, [[A, "anthropic"]]);
    assert.equal(t.provider.calls.length, 1);
  }
  const s = memoryStorage();
  saveEnhanceSettings(s, A, { consent: true, model: "gpt-6-luna" });
  assert.equal(loadEnhanceSettings(s, A).model, null, "다른 플랫폼 모델은 설정에도 남기지 않는다");
  const gen = await readFile(new URL("../src/components/studio/PromptGenerator.tsx", import.meta.url), "utf8");
  assert.ok(gen.includes("const models = status?.hasKey ? status.models : [];") && gen.includes("회원님 본인의 Claude API 키가 필요합니다"));
  assert.ok(!/OpenAI|Gemini/.test(gen), "화면에 다른 플랫폼 안내가 없다");
});

test("생성기 열기 상태: 로그인한 회원의 Claude 키 여부만 조회, 권한 없으면 조회 0, 응답에 키 없음 (msg_82b676d62212)", async () => {
  const { handleEnhanceStatus } = await import("../src/lib/enhance/handler.ts");
  for (const [error, status] of [["로그인이 필요합니다.", 401], ["이 프로그램 이용 권한이 없습니다.", 403]]) {
    const reads = [];
    const r = await handleEnhanceStatus({ checkAccess: async () => ({ allowed: false, error, status }), hasClaudeKey: async (u) => (reads.push(u), true) });
    assert.equal(r.status, status);
    assert.equal(reads.length, 0);
  }
  const reads = [];
  const ok = await handleEnhanceStatus({ checkAccess: async () => ({ allowed: true, userId: A }), hasClaudeKey: async (u) => (reads.push(u), true) });
  assert.equal(ok.status, 200);
  assert.deepEqual(reads, [A], "한 번, 로그인한 회원만");
  assert.equal(ok.body.hasKey, true);
  assert.deepEqual(ok.body.models.map((m) => m.id), ["claude-haiku-5-5", "claude-sonnet-5-5"]);
  assert.ok(!JSON.stringify(ok.body).includes(FAKE_KEY) && !("keys" in ok.body), "키 값·다른 플랫폼 상태를 담지 않는다");
  const no = await handleEnhanceStatus({ checkAccess: async () => ({ allowed: true, userId: A }), hasClaudeKey: async () => false });
  assert.equal(no.body.hasKey, false);
  // 경로·화면 연결: GET은 anthropic 한 플랫폼만 읽고, 생성기 화면은 변환 상태 경로(/api/convert)를 부르지 않는다
  const route = await readFile(new URL("../src/app/api/enhance-prompt/route.ts", import.meta.url), "utf8");
  assert.ok(route.includes('getUserApiKey(userId, "anthropic")') && !route.includes("getRegisteredConvertKeys"));
  const gen = await readFile(new URL("../src/components/studio/PromptGenerator.tsx", import.meta.url), "utf8");
  assert.ok(gen.includes("fetchEnhanceStatus(fetch)") && !gen.includes("fetchConvertStatus"));
  const client = await readFile(new URL("../src/lib/enhance/client.ts", import.meta.url), "utf8");
  assert.ok(client.includes('fetcher("/api/enhance-prompt", { cache: "no-store" })') && !client.includes("/api/convert"));
});

test("제외 문장 보장 — 빠졌거나 잘렸으면 상한 안에서 본문을 줄여 끝에 붙임, 있으면 그대로 (2026-11-25 실호출 발견)", async () => {
  const { ensureExclusion, EXCLUSION } = await import("../src/lib/enhance/protocol.ts");
  assert.deepEqual(ensureExclusion("A cat on a sofa, warm light. No text, letters, logos or watermarks."), { text: "A cat on a sofa, warm light. No text, letters, logos or watermarks.", added: false });
  assert.equal(ensureExclusion("A cat on a sofa, warm light").text, `A cat on a sofa, warm light. ${EXCLUSION}`);
  const long = Array.from({ length: 200 }, (_, i) => "word" + i).join(" ");
  const r = ensureExclusion(long);
  assert.ok(r.added && r.text.endsWith(EXCLUSION) && r.text.length <= ENGINE_PROMPT_LIMIT, String(r.text.length));
  // 응답 검사 경로: 긴 응답이 잘려도 끝에 제외 문장
  const out = parseEnhanceResponse(JSON.stringify({ items: [{ id: ENHANCE_ITEM_ID, en: long }] }));
  assert.ok(out.prompt.endsWith(EXCLUSION) && out.prompt.length <= ENGINE_PROMPT_LIMIT);
});

test("제외 문장 — 끝에 온전한 문장만 인정, 일부 표현은 복구, 중복 없음, 마침표 포함 560자·모든 틀 900자 안 (Master msg_904596eb63ed)", async () => {
  const { ensureExclusion, EXCLUSION } = await import("../src/lib/enhance/protocol.ts");
  const { PRESETS, buildPrompt } = await import("../src/lib/studio/presets.ts");
  const { ART_STYLES } = await import("../src/lib/studio/artStyles.ts");
  const { PROMPT_LIMIT } = await import("../src/lib/engine.ts");
  const count = (s) => s.split(EXCLUSION).length - 1;
  // 본문 속 「no text」 일부 표현은 인정하지 않는다 → 끝에 온전한 문장
  const partial = ensureExclusion("A clean poster with no text overlay in the center, soft light");
  assert.ok(partial.added && partial.text.endsWith(EXCLUSION) && count(partial.text) === 1);
  assert.ok(ensureExclusion("A cat. No text on the wall").text.endsWith(EXCLUSION));
  // 끝에 정확히 있으면 그대로
  const exact = `A cat on a sofa. ${EXCLUSION}`;
  assert.deepEqual(ensureExclusion(exact), { text: exact, added: false });
  // 가운데에만 있으면 옮겨 붙이고 한 번만
  const mid = ensureExclusion(`A cat. ${EXCLUSION} Warm light`);
  assert.equal(count(mid.text), 1);
  assert.ok(mid.text.endsWith(EXCLUSION));
  // 경계: 마침표가 붙는 길이(본문 끝이 문장부호 아님)에서도 560 이하
  for (const n of [500, 519, 520, 521, 522, 530, 560, 600]) {
    const body = "a".repeat(5) + " " + Array.from({ length: n }, (_, i) => "w" + (i % 10)).join(" ").slice(0, n);
    const r = ensureExclusion(body);
    assert.ok(r.text.length <= ENGINE_PROMPT_LIMIT, `${n} → ${r.text.length}`);
    assert.ok(r.text.endsWith(EXCLUSION) && count(r.text) === 1);
    for (const p of PRESETS) for (const st of [undefined, ...ART_STYLES.map((a) => a.id)]) assert.ok(buildPrompt(p, r.text, st).length <= PROMPT_LIMIT, `${n}/${p.id}/${st}`);
  }
  // 응답 검사 경로에서도 같은 규칙, 호출·재시도 없음(순수 함수)
  const out = parseEnhanceResponse(JSON.stringify({ items: [{ id: ENHANCE_ITEM_ID, en: "A studio shot with no text on screen, 85mm lens" }] }));
  assert.ok(out.prompt.endsWith(EXCLUSION) && count(out.prompt) === 1 && out.prompt.length <= ENGINE_PROMPT_LIMIT);
});

test("제외 문장 — 끝에 연속 두 번이어도 한 번으로, 560자 경계·중간 문장 이동 회귀 (Master msg_2291a43c165a)", async () => {
  const { ensureExclusion, EXCLUSION } = await import("../src/lib/enhance/protocol.ts");
  const { PRESETS, buildPrompt } = await import("../src/lib/studio/presets.ts");
  const { ART_STYLES } = await import("../src/lib/studio/artStyles.ts");
  const { PROMPT_LIMIT } = await import("../src/lib/engine.ts");
  const count = (s) => s.split(EXCLUSION).length - 1;
  const twice = ensureExclusion(`A cat on a sofa. ${EXCLUSION} ${EXCLUSION}`);
  assert.equal(twice.text, `A cat on a sofa. ${EXCLUSION}`);
  assert.equal(ensureExclusion(`A cat. ${EXCLUSION}${EXCLUSION}`).text, `A cat. ${EXCLUSION}`);
  // 정확히 560자로 끝 문장 한 번 → 그대로
  const body560 = "a".repeat(ENGINE_PROMPT_LIMIT - EXCLUSION.length - 2) + ".";
  const exact560 = `${body560} ${EXCLUSION}`;
  assert.equal(exact560.length, ENGINE_PROMPT_LIMIT);
  assert.deepEqual(ensureExclusion(exact560), { text: exact560, added: false });
  // 560자를 넘으면(끝 문장 포함) 줄여서 560 이하
  const over = ensureExclusion(`${"word ".repeat(120)}. ${EXCLUSION}`);
  assert.ok(over.text.length <= ENGINE_PROMPT_LIMIT && count(over.text) === 1 && over.text.endsWith(EXCLUSION));
  // 중간 문장 이동 + 끝 중복이 함께 있어도 한 번
  const mixed = ensureExclusion(`A cat. ${EXCLUSION} Warm light. ${EXCLUSION} ${EXCLUSION}`);
  assert.equal(count(mixed.text), 1);
  assert.ok(mixed.text.endsWith(EXCLUSION));
  // 모든 용도 틀 × 화풍에서 900 이하(560자 결과 = 최장 조합 899자 근처)
  let max = 0;
  for (const r of [twice, over, mixed, { text: exact560 }]) for (const p of PRESETS) for (const st of [undefined, ...ART_STYLES.map((x) => x.id)]) {
    const n = buildPrompt(p, r.text, st).length;
    max = Math.max(max, n);
    assert.ok(n <= PROMPT_LIMIT, `${p.id}/${st}/${n}`);
  }
  console.log("최장 조합 길이", max);
});
