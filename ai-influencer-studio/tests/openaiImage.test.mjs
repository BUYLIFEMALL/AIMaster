// OpenAI 이미지 편집 연결 시험(모의) — 2026-11-20, CC-SNS-01, R3 3-A(Master msg_5bb366291b3e·msg_dc66f129c110).
// 실제 OpenAI 호출·실제 키·네트워크 0: fetch를 가짜로 바꾼다. 응답 모양은 공식 편집 API 문서(data[].b64_json)를 흉내 낸 것이다.
// ★ 이 시험으로 알 수 없는 것: 실제 모델이 이 요청을 받아 주는지, data URL 이미지 형식 허용 범위, 인물 유지·실사 품질, 장당 실제 요금.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "@/lib/generatedHistoryDeps": stub("export const generatedHistory = () => undefined;"),
  "@/lib/access": stub("export const checkProgramAccessApi = (...a) => globalThis.__oai.checkAccess(...a);"),
  "@/lib/apiKeys": stub("export const getUserHostedApiKey = () => null; export const getUserGeminiApiKey = (...a) => globalThis.__oai.geminiKey(...a); export const getUserOpenAIApiKey = (...a) => globalThis.__oai.openaiKey(...a);"),
  "@/lib/supabase/admin": stub("export const createAdminClient = () => { throw new Error('관리자 클라이언트가 만들어지면 안 됨'); };"),
  "@google/genai": stub("export const Type = {}; export class GoogleGenAI { constructor() { throw new Error('글 생성은 대상 아님'); } }"),
};
const IMAGE_STUB = stub("export const generateGeminiImage = (req) => globalThis.__oai.gemini(req);");
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)}; const IMAGE_STUB = ${JSON.stringify(IMAGE_STUB)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "./geminiImage" && c.parentURL && c.parentURL.endsWith("/src/lib/gemini.ts")) return { url: IMAGE_STUB, shortCircuit: true };
  if (s === "next/server") return n("next/server.js", c);
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const O = await import("../src/lib/openaiImage.ts");
const M = await import("../src/lib/imageModels.ts");
const GenRoute = await import("../src/app/api/generate-image/route.ts");
const { handleGenerateImagePost } = await import("../src/lib/assets/generation.ts");

const U = "abcdef01-2345-4789-8abc-def012345678";
const GKEY = "AIza-member-gemini-key", OKEY = "sk-member-openai-key-0001";
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const PERSON = "data:image/png;base64," + PNG;
const OUT_B64 = "QUJDRA==";

/** 가짜 OpenAI(fetch) + 가짜 권한·키·Gemini */
function world(over = {}) {
  const n = { access: 0, gkey: 0, okey: 0, gemini: 0, fetch: 0 };
  const w = {
    n, calls: [],
    checkAccess: async () => { n.access++; return { allowed: true, user: { id: U } }; },
    geminiKey: async () => { n.gkey++; return GKEY; },
    openaiKey: async () => { n.okey++; return "okey" in over ? over.okey : OKEY; },
    gemini: async () => { n.gemini++; return { base64: PNG, mimeType: "image/png" }; },
  };
  globalThis.__oai = w;
  return w;
}
function fakeFetch(w, respond) {
  return async (url, init) => { w.n.fetch++; w.calls.push({ url, init, body: JSON.parse(init.body) }); return respond(url, init); };
}
const okResponse = () => new Response(JSON.stringify({ created: 1, data: [{ b64_json: OUT_B64 }] }), { status: 200, headers: { "Content-Type": "application/json" } });
const errResponse = (status, code, type) => new Response(JSON.stringify({ error: { message: "raw secret-detail sk-leak", type: type ?? "invalid_request_error", code: code ?? null } }), { status });
const post = (body) => GenRoute.POST(new Request("http://local/api/generate-image", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }));
/** 전역 fetch를 잠시 바꿔 실제 라우트를 부른다 */
async function withFetch(f, fn) { const real = globalThis.fetch; globalThis.fetch = f; try { return await fn(); } finally { globalThis.fetch = real; } }
const noLeak = (text) => { for (const s of [OKEY, GKEY, "secret-detail", "sk-leak", "invalid_request_error"]) assert.equal(text.includes(s), false, `응답에 ${s}`); };

// ── 호출 모듈 ──
test("호출: 공식 문서 모양 그대로 — 편집 주소·Bearer 회원 키·JSON 본문(images[].image_url, n=1), input_fidelity 없음, 한 번", async () => {
  const w = world();
  const r = await O.generateOpenAIImage({ apiKey: OKEY, model: "gpt-image-2.5-sunburst", prompt: "portrait", images: [PERSON, PERSON], size: "864x1536", quality: "high", fetchImpl: fakeFetch(w, okResponse) });
  assert.deepEqual(r, { base64: OUT_B64, mimeType: "image/png" });
  assert.equal(w.n.fetch, 1);
  const c = w.calls[0];
  assert.equal(c.url, "https://api.openai.com/v1/images/edits"); assert.equal(c.init.method, "POST");
  assert.equal(c.init.headers.Authorization, "Bearer " + OKEY); assert.equal(c.init.headers["Content-Type"], "application/json");
  assert.deepEqual(c.body, { model: "gpt-image-2.5-sunburst", prompt: "portrait", images: [{ image_url: PERSON }, { image_url: PERSON }], size: "864x1536", quality: "high", n: 1 });
});

test("사진 없음: 생성 API로 한 번 — images 칸 없음", async () => {
  const w = world();
  await O.generateOpenAIImage({ apiKey: OKEY, model: "gpt-image-2.5-sunburst", prompt: "portrait", images: [], size: "864x1536", quality: "high", fetchImpl: fakeFetch(w, okResponse) });
  assert.equal(w.n.fetch, 1); assert.equal(w.calls[0].url, "https://api.openai.com/v1/images/generations");
  assert.deepEqual(w.calls[0].body, { model: "gpt-image-2.5-sunburst", prompt: "portrait", size: "864x1536", quality: "high", n: 1 });
});

test("호출 전 거절: 키 없음·사진 17장·지시문 32000자 초과 → 호출 0", async () => {
  for (const [req, code] of [
    [{ apiKey: "  " }, "INVALID_KEY"], [{ images: Array(17).fill(PERSON) }, "BAD_REQUEST"], [{ prompt: "x".repeat(32001) }, "BAD_REQUEST"], [{ prompt: "" }, "BAD_REQUEST"],
  ]) {
    const w = world();
    await assert.rejects(O.generateOpenAIImage({ apiKey: OKEY, model: "gpt-image-2.6-sunburst", prompt: "p", images: [PERSON], size: "1024x1536", quality: "high", ...req, fetchImpl: fakeFetch(w, okResponse) }), (e) => e.code === code);
    assert.equal(w.n.fetch, 0, code);
  }
  const w = world();
  await O.generateOpenAIImage({ apiKey: OKEY, model: "m", prompt: "x".repeat(32000), images: Array(16).fill(PERSON), size: "1024x1536", quality: "high", fetchImpl: fakeFetch(w, okResponse) });
  assert.equal(w.n.fetch, 1, "경계값(32000자·16장)은 통과");
});

test("오류 종류: 상태·구조 코드로만 가르고, 문장은 고정 한국어(키·원문 없음), 어느 경우에도 호출은 1번(재시도 0)", async () => {
  const cases = [
    [() => errResponse(401), "INVALID_KEY"], [() => errResponse(403), "INVALID_KEY"], [() => errResponse(400, "invalid_api_key"), "INVALID_KEY"],
    [() => errResponse(429, "rate_limit_exceeded"), "RATE_LIMITED"], [() => errResponse(429, "insufficient_quota"), "QUOTA_EXCEEDED"],
    [() => errResponse(400, "moderation_blocked"), "SAFETY_BLOCKED"], [() => errResponse(500), "SERVER_ERROR"], [() => errResponse(503), "SERVER_ERROR"],
    [() => errResponse(400, "invalid_value"), "BAD_REQUEST"], [() => new Response("not json", { status: 400 }), "BAD_REQUEST"],
    [() => new Response(JSON.stringify({ data: [{}] }), { status: 200 }), "NO_IMAGE"], [() => new Response(JSON.stringify({ data: [{ url: "https://x/y.png" }] }), { status: 200 }), "NO_IMAGE"],
    [() => new Response(JSON.stringify({ data: [{ b64_json: "%%%" }] }), { status: 200 }), "NO_IMAGE"], [() => new Response("{bad", { status: 200 }), "NO_IMAGE"],
    [() => { throw new TypeError("fetch failed secret-detail"); }, "NETWORK"],
  ];
  for (const [respond, code] of cases) {
    const w = world();
    const err = await O.generateOpenAIImage({ apiKey: OKEY, model: "m", prompt: "p", images: [PERSON], size: "1024x1536", quality: "high", fetchImpl: fakeFetch(w, respond) }).then(() => null, (e) => e);
    assert.ok(err instanceof O.OpenAIImageError, code); assert.equal(err.code, code); assert.equal(w.n.fetch, 1, code);
    noLeak(err.message);
  }
});

test("시간 초과: 응답이 오지 않으면 제한 시간 뒤 TIMEOUT(요금 안내 포함), 호출 1번", async () => {
  const w = world();
  const never = (url, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))));
  const t = Date.now();
  const err = await O.generateOpenAIImage({ apiKey: OKEY, model: "m", prompt: "p", images: [PERSON], size: "1024x1536", quality: "high", timeoutMs: 80, fetchImpl: fakeFetch(w, never) }).then(() => null, (e) => e);
  assert.equal(err.code, "TIMEOUT"); assert.match(err.message, /청구됐을 수 있어 자동으로 다시 시도하지 않았습니다/); assert.equal(w.n.fetch, 1);
  assert.ok(Date.now() - t < 2000);
});

// ── 선택 규칙 ──
test("모델 목록: OpenAI 3개의 실제 API 모델 ID는 공식 편집 API 목록에 있는 값이고, 표시 이름과 구분된다", () => {
  const openai = M.IMAGE_MODELS.filter((m) => m.provider === "openai");
  assert.deepEqual(openai.map((m) => m.model), ["gpt-image-2.6-sunburst", "gpt-image-2.5-sunburst", "gpt-image-2.5-flare"]);
  for (const m of openai) { assert.notEqual(m.label, m.model); assert.doesNotMatch(m.model, /\(|\s|max/); }
  assert.deepEqual(openai.map((m) => m.customSize), [false, true, true], "원하는 크기는 문서가 2.5 계열에만 확인");
  for (const m of openai) assert.deepEqual([...M.imageSizesOf(m.tier)], ["1K"]);
  assert.equal(M.DEFAULT_IMAGE_TIER, "top");
});

test("선택 검사: OpenAI는 사진이 없어도(첫 인물)·있어도 통과, 화질은 1K(또는 비움)만", () => {
  const t = "openai-25-sunburst";
  for (const none of [{}, { personImage: "" }, { lastResultImage: PERSON }]) assert.deepEqual(M.checkImageSelection({ imageModel: t, ...none }), { ok: true, provider: "openai" });
  for (const ref of [{ personImage: PERSON }, { placeImage: PERSON }, { productImages: [PERSON] }, { feedback: "더 밝게", lastResultImage: PERSON }])
    assert.deepEqual(M.checkImageSelection({ imageModel: t, ...ref }), { ok: true, provider: "openai" }, JSON.stringify(Object.keys(ref)));
  assert.equal(M.checkImageSelection({ imageModel: t, personImage: PERSON, quality: "2K" }).code, "IMAGE_QUALITY_UNSUPPORTED");
  assert.equal(M.checkImageSelection({ imageModel: t, personImage: PERSON, quality: "1K" }).ok, true);
});

test("해석: 2.6은 표준 크기, 2.5 계열은 비율 그대로(16의 배수), 화질 high", () => {
  const r = (tier, ar) => M.resolveImageSelection({ imageModel: tier, personImage: PERSON, ...(ar ? { aspectRatio: ar } : {}) });
  assert.deepEqual(r("openai-26-sunburst", "9:16"), { provider: "openai", modelName: "gpt-image-2.6-sunburst", size: "1024x1536", quality: "high" });
  assert.equal(r("openai-26-sunburst", "16:9").size, "1536x1024"); assert.equal(r("openai-26-sunburst", "1:1").size, "1024x1024"); assert.equal(r("openai-26-sunburst").size, "1024x1536");
  assert.equal(r("openai-25-sunburst", "9:16").size, "864x1536"); assert.equal(r("openai-25-flare", "3:4").size, "1152x1536");
  assert.equal(r("openai-25-flare", "16:9").size, "1536x864"); assert.throws(() => r("openai-25-flare", "21:9"), /화면 비율/, "지원하지 않는 비율은 바꾸지 않고 거절");
  for (const s of ["864x1536", "1152x1536", "1536x864"]) for (const v of s.split("x").map(Number)) assert.equal(v % 16, 0, s);
});

// ── 실제 라우트(/api/generate-image) ──
test("라우트: OpenAI 선택 → 본인 OpenAI 키 1번(Gemini 키 0)·편집 호출 1번·같은 참고 사진·결과는 PNG data URL", async () => {
  const w = world();
  const r = await withFetch(fakeFetch(w, okResponse), () => post({ gender: "female", aspectRatio: "9:16", quality: "1K", imageModel: "openai-25-sunburst", personImage: PERSON }));
  const j = await r.json();
  assert.equal(r.status, 200); assert.deepEqual(j, { success: true, imageUrl: "data:image/png;base64," + OUT_B64 });
  assert.equal(w.n.okey, 1); assert.equal(w.n.gkey, 0); assert.equal(w.n.gemini, 0); assert.equal(w.n.fetch, 1);
  assert.equal(w.calls[0].init.headers.Authorization, "Bearer " + OKEY);
  assert.equal(w.calls[0].body.model, "gpt-image-2.5-sunburst"); assert.equal(w.calls[0].body.size, "864x1536");
  assert.deepEqual(w.calls[0].body.images, [{ image_url: PERSON }]);
  assert.ok(typeof w.calls[0].body.prompt === "string" && w.calls[0].body.prompt.length > 0);
});

test("라우트: OpenAI 키가 없으면 400 OPENAI_KEY_REQUIRED(OpenAI 키 창을 여는 needApiKey) — 다른 키로 대신하지 않고 호출 0", async () => {
  const w = world({ okey: null });
  const r = await withFetch(fakeFetch(w, okResponse), () => post({ imageModel: "openai-26-sunburst", personImage: PERSON }));
  const j = await r.json();
  assert.equal(r.status, 400); assert.equal(j.code, "OPENAI_KEY_REQUIRED"); assert.equal(j.needApiKey, true); assert.match(j.error, /OpenAI API 키/);
  assert.equal(w.n.okey, 1); assert.equal(w.n.gkey, 0); assert.equal(w.n.fetch, 0); assert.equal(w.n.gemini, 0);
});

test("라우트: 참고 사진 없이 OpenAI → 생성 API 1번, 본인 OpenAI 키만", async () => {
  const w = world();
  const r = await withFetch(fakeFetch(w, okResponse), () => post({ imageModel: "openai-25-flare" }));
  assert.equal(r.status, 200); assert.equal(w.calls[0].url, "https://api.openai.com/v1/images/generations"); assert.equal("images" in w.calls[0].body, false);
  assert.deepEqual([w.n.okey, w.n.gkey, w.n.fetch], [1, 0, 1]);
});

test("라우트: OpenAI 오류·시간 초과 → 고정 안내(키·원문 없음), 호출 1번(과금 재시도 0)", async () => {
  for (const [respond, re] of [[() => errResponse(401), /OpenAI API 키가 올바르지 않거나/], [() => errResponse(500), /OpenAI 서버 오류/], [() => errResponse(400, "moderation_blocked"), /안전 정책/]]) {
    const w = world();
    const r = await withFetch(fakeFetch(w, respond), () => post({ imageModel: "openai-25-sunburst", personImage: PERSON }));
    const text = await r.text();
    assert.equal(r.status, 500); assert.match(JSON.parse(text).error, re); assert.equal(w.n.fetch, 1); noLeak(text);
  }
});

test("라우트: 고르지 않은 요청은 예전과 같다 — Gemini 키·Gemini 호출, OpenAI 키·fetch 0", async () => {
  const w = world();
  const r = await withFetch(fakeFetch(w, okResponse), () => post({ gender: "female", personImage: PERSON }));
  assert.equal(r.status, 200); assert.deepEqual([w.n.gkey, w.n.gemini, w.n.okey, w.n.fetch], [1, 1, 0, 0]);
});

test("마지막 방어: 사전 검사가 없어 Gemini 키를 받았는데 본문이 OpenAI 선택이면 생성하지 않는다(다른 회사 키로 호출 0)", async () => {
  const w = world();
  let gen = 0;
  const r = await handleGenerateImagePost(new Request("http://local/x", { method: "POST", body: JSON.stringify({ imageModel: "openai-25-sunburst", personImage: PERSON }) }), {
    mode: "off", checkAccess: async () => ({ allowed: true, user: { id: U } }), getApiKey: async () => GKEY, generate: async () => { gen++; return PERSON; },
  });
  assert.equal(r.status, 500); assert.match(r.body.error, /이미지 모델 선택을 확인하지 못해/); assert.equal(gen, 0); assert.equal(w.n.fetch, 0);
});

// ── 화면 비율(Mac msg_9e1598f15931 P2, Master msg_9089078271c7) ──
test("비율 검사: OpenAI는 1:1·9:16·3:4·16:9만 — 비우면(칸 없음·null·빈 글) 9:16, 그 밖·잘못된 형은 IMAGE_ASPECT_UNSUPPORTED", () => {
  for (const tier of ["openai-26-sunburst", "openai-25-sunburst", "openai-25-flare"]) {
    for (const ar of ["1:1", "9:16", "3:4", "16:9"]) assert.equal(M.checkImageSelection({ imageModel: tier, personImage: PERSON, aspectRatio: ar }).ok, true, `${tier} ${ar}`);
    for (const ar of [undefined, null, ""]) {
      assert.equal(M.checkImageSelection({ imageModel: tier, personImage: PERSON, aspectRatio: ar }).ok, true, `${tier} ${ar}`);
      assert.equal(M.resolveImageSelection({ imageModel: tier, personImage: PERSON, aspectRatio: ar }).size, tier === "openai-26-sunburst" ? "1024x1536" : "864x1536");
    }
    for (const ar of ["5:7", "21:9", "9:20", "2:3", "9:16 ", "9-16", "1:1:1", 3, [], {}, true, ["9:16"]])
      assert.equal(M.checkImageSelection({ imageModel: tier, personImage: PERSON, aspectRatio: ar }).code, "IMAGE_ASPECT_UNSUPPORTED", `${tier} ${JSON.stringify(ar)}`);
  }
  // 사진이 없어도 비율은 검사한다
  assert.equal(M.checkImageSelection({ imageModel: "openai-25-flare", aspectRatio: "5:7" }).code, "IMAGE_ASPECT_UNSUPPORTED");
});

test("비율 검사: Gemini 모델·고르지 않은 요청은 예전 그대로(비율을 검사하지 않음)", () => {
  for (const cfg of [{ aspectRatio: "5:7" }, { imageModel: "top", aspectRatio: "21:9" }, { imageModel: "balanced", aspectRatio: 3 }, { imageModel: "value", aspectRatio: "9:20" }])
    assert.equal(M.checkImageSelection(cfg).ok, true, JSON.stringify(cfg));
});

test("라우트: 지원하지 않는 비율·잘못된 형 → 400 IMAGE_ASPECT_UNSUPPORTED, 키 조회 0·유료 호출 0", async () => {
  for (const ar of ["5:7", 7, ["9:16"]]) {
    const w = world();
    const r = await withFetch(fakeFetch(w, okResponse), () => post({ imageModel: "openai-26-sunburst", personImage: PERSON, aspectRatio: ar }));
    assert.equal(r.status, 400); assert.equal((await r.json()).code, "IMAGE_ASPECT_UNSUPPORTED");
    assert.deepEqual([w.n.okey, w.n.gkey, w.n.fetch, w.n.gemini], [0, 0, 0, 0], JSON.stringify(ar));
  }
});

test("라우트: 지원 비율 경계 — 4개 모두 정상 호출, 모델별 크기(2.6 표준·2.5 그대로)", async () => {
  const want = { "openai-26-sunburst": { "1:1": "1024x1024", "9:16": "1024x1536", "3:4": "1024x1536", "16:9": "1536x1024" }, "openai-25-sunburst": { "1:1": "1024x1024", "9:16": "864x1536", "3:4": "1152x1536", "16:9": "1536x864" } };
  for (const [tier, sizes] of Object.entries(want)) for (const [ar, size] of Object.entries(sizes)) {
    const w = world();
    const r = await withFetch(fakeFetch(w, okResponse), () => post({ imageModel: tier, personImage: PERSON, aspectRatio: ar }));
    assert.equal(r.status, 200, `${tier} ${ar}`); assert.equal(w.n.fetch, 1); assert.equal(w.calls[0].body.size, size, `${tier} ${ar}`);
  }
});

// ★ 이번 범위 밖 한계(기록): 편집 요청을 보낸 뒤(전송 시작 이후)의 취소는 막지 않는다 — 이미 과금이 시작됐을 수 있어 결과를 기다려 돌려준다.
