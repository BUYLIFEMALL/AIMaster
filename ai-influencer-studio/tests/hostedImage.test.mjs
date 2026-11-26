// Replicate·fal 이미지 연결 시험(모의) — 2026-11-23, CC-SNS-01, 주인님 「Replicate와 fal 둘다 선택해서 생성할수 있는 선택지를 줘」.
// 실제 호출·실제 키·네트워크·DB 0: fetch와 키 조회를 가짜로 바꾼다. 요청 모양은 2026-11-23에 읽은 공식 명세를 따른다.
// ★ 이 시험으로 알 수 없는 것: 실제 계정 권한·잔액, 실제 모델이 요청을 받아 주는지, 결과 크기·실사 품질·요금.
import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "@/lib/generatedHistoryDeps": stub("export const generatedHistory = () => undefined;"),
  "@/lib/access": stub("export const checkProgramAccessApi = (...a) => globalThis.__host.checkAccess(...a);"),
  "@/lib/apiKeys": stub(`const h = () => globalThis.__host;
export const getUserGeminiApiKey = (u) => h().key(u, "gemini");
export const getUserOpenAIApiKey = (u) => h().key(u, "openai");
export const getUserHostedApiKey = (u, p) => h().key(u, p);
export const saveUserApiKey = (...a) => h().save(...a);
export const deleteUserApiKey = async () => ({ success: true });
export const maskApiKey = (k) => "masked:" + k.length;`),
  "@/lib/supabase/admin": stub("export const createAdminClient = () => { throw new Error('관리자 클라이언트가 만들어지면 안 됨'); };"),
  "@google/genai": stub("export const Type = {}; export class GoogleGenAI { constructor() { throw new Error('글 생성은 대상 아님'); } }"),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "next/server") return n("next/server.js", c);
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const H = await import("../src/lib/hostedImage.ts");
const M = await import("../src/lib/imageModels.ts");
const GenRoute = await import("../src/app/api/generate-image/route.ts");
const KeyRoute = await import("../src/app/api/user-key/route.ts");

const U = "abcdef01-2345-4789-8abc-def012345678";
const KEYS = { gemini: "AIza-member-gemini", openai: "sk-member-openai", replicate: "r8_member_replicate", fal: "member-id:member-fal" };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const dataUrl = (mime, b) => `data:${mime};base64,${b.toString("base64")}`;
const REF = dataUrl("image/png", PNG);
const BIG = (() => { const b = Buffer.alloc(300 * 1024, 5); PNG.copy(b); return dataUrl("image/png", b); })();
const R_OUT = "https://tjzk.replicate.delivery/xezq/out.jpeg";
const F_OUT = "https://v3b.fal.media/files/b/0a98f887/out.png";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const image = () => new Response(JPEG, { status: 200, headers: { "Content-Type": "image/jpeg" } });
/** 정상 응답을 하는 가짜 플랫폼 */
function platform(url, init) {
  if (url.endsWith("/v1/files")) return json(201, { id: "file1", urls: { get: "https://api.replicate.com/v1/files/file1" } });
  if (url.includes("/v1/files/") && init.method === "DELETE") return new Response(null, { status: 204 });
  if (url.includes("/v1/models/")) return json(201, { id: "pred1", status: "succeeded", output: R_OUT });
  if (url.startsWith("https://fal.run/")) return json(200, { images: [{ url: F_OUT }] });
  if (url === R_OUT || url === F_OUT) return image();
  throw new Error("예상 밖 주소");
}
function net(respond = platform) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const c = { url: String(url), init, method: init.method ?? "GET", body: typeof init.body === "string" ? JSON.parse(init.body) : init.body };
    calls.push(c);
    return respond(c.url, init);
  };
  return { calls, fetchImpl, paid: () => calls.filter((c) => c.method === "POST" && (c.url.includes("/v1/models/") || c.url.startsWith("https://fal.run/"))) };
}
const gen = (n, over = {}) => H.generateHostedImage({ apiKey: KEYS[over.provider ?? "replicate"], provider: "replicate", family: "seedream", prompt: "portrait", images: [], aspectRatio: "9:16", pollMs: 1, fetchImpl: n.fetchImpl, ...over });

function world(over = {}) {
  const n = { key: [], saved: [] };
  globalThis.__host = {
    checkAccess: async () => over.access ?? { allowed: true, user: { id: U } },
    key: async (u, p) => { n.key.push(p); return over.keys ? over.keys[p] ?? null : KEYS[p]; },
    save: async (u, p, k) => { n.saved.push([u, p, k]); return over.saveResult ?? { success: true }; },
  };
  return n;
}
async function route(body, n) {
  const real = globalThis.fetch;
  globalThis.fetch = n.fetchImpl;
  try {
    const r = await GenRoute.POST(new Request("http://local/api/generate-image", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }));
    return { status: r.status, body: await r.json() };
  } finally { globalThis.fetch = real; }
}

// ── 선택 규칙 ──
test("목록: Replicate 2개·fal 5개, Z-Image Turbo는 fal 테스트 모델, GPT는 OpenAI에만", () => {
  const of = (p) => M.IMAGE_MODELS.filter((m) => m.provider === p).map((m) => [m.tier, m.maxRefs]);
  assert.deepEqual(of("replicate"), [["replicate-seedream-5-pro", 10], ["replicate-grok-2", 1]]);
  assert.deepEqual(of("fal"), [["fal-mai-27", 5], ["fal-seedream-5-pro", 10], ["fal-seedream-55", 10], ["fal-grok-2", 5], ["fal-z-image-turbo", 1]]);
  assert.match(M.IMAGE_MODELS.find((m) => m.tier === "fal-z-image-turbo").label, /Z-Image Turbo \(테스트용\)/);
  for (const m of M.IMAGE_MODELS) if (/GPT/.test(m.label)) assert.equal(m.provider, "openai");
});

test("선택 검사: 사진 없이 통과, 사진 수·형식·비율·화질은 바꾸지 않고 거절", () => {
  const ok = (c) => M.checkImageSelection(c);
  for (const m of M.IMAGE_MODELS.filter((x) => x.provider === "replicate" || x.provider === "fal")) {
    assert.deepEqual(ok({ imageModel: m.tier }), { ok: true, provider: m.provider });
    assert.equal(ok({ imageModel: m.tier, quality: "2K" }).code, "IMAGE_QUALITY_UNSUPPORTED");
    assert.equal(ok({ imageModel: m.tier, aspectRatio: "21:9" }).code, "IMAGE_ASPECT_UNSUPPORTED");
    assert.equal(ok({ imageModel: m.tier, personImage: "data:image/heic;base64,AAAA" }).code, "IMAGE_FORMAT_UNSUPPORTED");
  }
  const two = { personImage: REF, placeImage: REF };
  const grok = ok({ imageModel: "replicate-grok-2", ...two });
  assert.equal(grok.code, "IMAGE_REFERENCE_TOO_MANY"); assert.match(grok.message, /1장/); assert.match(grok.message, /fal/);
  assert.equal(ok({ imageModel: "fal-grok-2", ...two }).ok, true);
  assert.equal(ok({ imageModel: "replicate-grok-2", personImage: REF, productImages: [REF] }).ok, true, "광고 모드가 아니면 상품 사진은 보내지 않으므로 세지 않는다");
  assert.equal(ok({ imageModel: "fal-mai-27", ...two, isAdMode: true, productImages: [REF, REF, REF], feedback: "밝게", lastResultImage: REF }).code, "IMAGE_REFERENCE_TOO_MANY");
});

// ── Replicate ──
test("Replicate Seedream: 공식 모델 경로·회원 키·1K·비율·사진, 유료 요청 1번, 결과 받기에는 키를 보내지 않는다", async () => {
  const n = net();
  assert.deepEqual(await gen(n, { images: [REF, REF] }), { base64: JPEG.toString("base64"), mimeType: "image/jpeg" });
  const [create, down] = n.calls;
  assert.equal(create.url, "https://api.replicate.com/v1/models/bytedance/seedream-5-pro/predictions");
  assert.equal(create.init.headers.Authorization, "Bearer " + KEYS.replicate);
  assert.match(create.init.headers["Cancel-After"], /^\d+s$/);
  assert.deepEqual(create.body, { input: { prompt: "portrait", size: "1K", aspect_ratio: "9:16", output_format: "png", image_input: [REF, REF] } });
  assert.equal(down.url, R_OUT);
  assert.equal(JSON.stringify(down.init.headers ?? {}).includes(KEYS.replicate), false);
  assert.equal(down.init.redirect, "error");
  assert.equal(n.paid().length, 1);
});

test("Replicate Grok: 사진이 없으면 비율, 있으면 사진 한 장만(비율 칸 없음)", async () => {
  let n = net();
  await gen(n, { family: "grok" });
  assert.equal(n.calls[0].url, "https://api.replicate.com/v1/models/xai/grok-imagine-image-2/predictions");
  assert.deepEqual(n.calls[0].body.input, { prompt: "portrait", quality: "medium", resolution: "1k", aspect_ratio: "9:16" });
  n = net();
  await gen(n, { family: "grok", images: [REF] });
  assert.deepEqual(n.calls[0].body.input, { prompt: "portrait", quality: "medium", resolution: "1k", image: REF });
});

test("Replicate: 256KB 넘는 사진은 본인 계정에 올려 주소로 보내고, 끝나면(실패해도) 지운다", async () => {
  for (const fail of [false, true]) {
    const n = net((url, init) => (fail && url.includes("/v1/models/") ? json(422, {}) : platform(url, init)));
    const done = await gen(n, { images: [BIG, REF] }).then(() => true, () => false);
    assert.equal(done, !fail);
    assert.equal(n.calls[0].url, "https://api.replicate.com/v1/files");
    assert.equal(n.calls[0].body.get("content").size, 300 * 1024);
    assert.deepEqual(n.paid()[0].body.input.image_input, ["https://api.replicate.com/v1/files/file1", REF]);
    assert.ok(n.calls.some((c) => c.method === "DELETE" && c.url === "https://api.replicate.com/v1/files/file1"));
    assert.equal(n.paid().length, 1);
  }
});

test("Replicate: 처리 중이면 같은 작업만 조회한다. 조회 실패는 다시 조회하되 새 유료 요청은 없다", async () => {
  let gets = 0;
  const n = net((url, init) => {
    if (url.includes("/v1/models/")) return json(201, { id: "pred1", status: "starting", urls: { get: "https://evil.example/steal" } });
    if (url === "https://api.replicate.com/v1/predictions/pred1") {
      gets++;
      return gets === 1 ? json(502, {}) : gets === 2 ? json(200, { id: "pred1", status: "processing" }) : json(200, { id: "pred1", status: "succeeded", output: [R_OUT] });
    }
    return platform(url, init);
  });
  assert.equal((await gen(n)).mimeType, "image/jpeg");
  assert.equal(gets, 3); assert.equal(n.paid().length, 1);
  assert.equal(n.calls.some((c) => c.url.includes("evil.example")), false, "응답이 준 조회 주소로 키를 보내지 않는다");
});

// ── fal ──
test("fal: 모델별 생성·편집 경로와 입력, 자동 재시도 끔·입출력 보관 끔·파일 1시간", async () => {
  for (const [family, images, path, input] of [
    ["mai", [], "microsoft/mai-image-2.7/text-to-image", { image_size: "portrait_16_9", resolution: "1K", output_format: "png" }],
    ["mai", [REF], "microsoft/mai-image-2.7/edit", { image_size: "portrait_16_9", resolution: "1K", output_format: "png" }],
    ["seedream", [], "bytedance/seedream/v5/pro/text-to-image", { image_size: { width: 1080, height: 1920 }, output_format: "png", num_images: 1 }],
    ["seedream", [REF, REF], "bytedance/seedream/v5/pro/edit", { image_size: { width: 1080, height: 1920 }, output_format: "png", num_images: 1 }],
    ["seedream-55", [], "bytedance/seedream/v5.5/text-to-image", { image_size: { width: 1080, height: 1920 }, output_format: "png", num_images: 1 }],
    ["seedream-55", Array(10).fill(REF), "bytedance/seedream/v5.5/edit", { image_size: { width: 1080, height: 1920 }, output_format: "png", num_images: 1 }],
    ["grok", [], "xai/grok-imagine-image/v2.0/text-to-image", { aspect_ratio: "9:16", quality: "medium", resolution: "1k", output_format: "png", num_images: 1 }],
    ["grok", [REF, REF], "xai/grok-imagine-image/v2.0/edit", { aspect_ratio: "9:16", quality: "medium", resolution: "1k", output_format: "png", num_images: 1 }],
  ]) {
    const n = net();
    await gen(n, { provider: "fal", family, images });
    const c = n.calls[0];
    assert.equal(c.url, "https://fal.run/" + path);
    assert.equal(c.init.headers.Authorization, "Key " + KEYS.fal);
    assert.equal(c.init.headers["X-Fal-No-Retry"], "1"); assert.equal(c.init.headers["X-Fal-Store-IO"], "0");
    assert.deepEqual(JSON.parse(c.init.headers["X-Fal-Object-Lifecycle-Preference"]), { expiration_duration_seconds: 3600 });
    assert.deepEqual(c.body, { prompt: "portrait", sync_mode: true, ...input, ...(images.length ? { image_urls: images } : {}) }, path);
    assert.equal(n.paid().length, 1);
  }
});

test("fal: data URI 결과는 받으러 가지 않고 실제 형식으로 돌려준다", async () => {
  const n = net(() => json(200, { images: [{ url: dataUrl("image/png", JPEG) }] }));
  assert.equal((await gen(n, { provider: "fal", family: "mai" })).mimeType, "image/jpeg");
  assert.equal(n.calls.length, 1);
});

test("fal Z-Image: 생성과 편집의 고정 경로에서 PNG 한 장을 요청하고 안전 차단 응답을 처리한다", async () => {
  for (const [images, path] of [[[], "fal-ai/z-image/turbo"], [[REF], "fal-ai/z-image/turbo/image-to-image"]]) {
    const payload = { images: [{ url: dataUrl("image/png", PNG) }], has_nsfw_concepts: [false] };
    const n = net(() => json(200, payload));
    assert.deepEqual(await gen(n, { provider: "fal", family: "z-image-turbo", images }), {
      base64: PNG.toString("base64"), mimeType: "image/png",
    });
    assert.equal(n.calls.length, 1);
    const [c] = n.calls;
    assert.equal(c.url, "https://fal.run/" + path);
    assert.equal(c.init.headers.Authorization, "Key " + KEYS.fal);
    assert.equal(c.init.headers["X-Fal-No-Retry"], "1");
    assert.equal(c.init.headers["X-Fal-Store-IO"], "0");
    assert.deepEqual(c.body, {
      prompt: "portrait", sync_mode: true, image_size: "portrait_16_9", output_format: "png", num_images: 1,
      enable_safety_checker: true, enable_prompt_expansion: false, ...(images.length ? { image_url: REF } : {}),
    });

    const blocked = net(() => json(200, { ...payload, images: [{ url: F_OUT }], has_nsfw_concepts: [true] }));
    await assert.rejects(gen(blocked, { provider: "fal", family: "z-image-turbo", images }), { code: "SAFETY_BLOCKED" });
    assert.equal(blocked.calls.length, 1);
  }
});

test("Seedream 크기: 네 비율 모두 1536² 이하(값 2배 구간 방지)·최소 화소 이상", async () => {
  for (const aspectRatio of M.OPENAI_ASPECTS) {
    const n = net();
    await gen(n, { provider: "fal", family: "seedream", aspectRatio });
    const { width, height } = n.calls[0].body.image_size;
    assert.ok(width * height <= 1536 * 1536 && width * height >= 921600, aspectRatio);
    const [w, h] = aspectRatio.split(":").map(Number);
    assert.ok(Math.abs(width / height - w / h) < 0.01, aspectRatio);
  }
});

// ── 안전 ──
test("결과 주소: 허용 도메인의 https만 — 그 밖은 받으러 가지 않는다", async () => {
  for (const bad of ["http://replicate.delivery/a", "https://replicate.delivery.evil.com/a", "https://evilreplicate.delivery/a", "https://u:p@replicate.delivery/a", "https://replicate.delivery:8443/a", "https://127.0.0.1/a", "file:///etc/passwd", F_OUT]) {
    const n = net((url, init) => (url.includes("/v1/models/") ? json(201, { id: "p", status: "succeeded", output: bad }) : platform(url, init)));
    await assert.rejects(gen(n), (e) => e.code === "NO_IMAGE", bad);
    assert.equal(n.calls.length, 1, bad);
  }
});

test("결과 파일: 그림이 아니거나 40MB를 넘으면 실패, 다시 생성하지 않는다", async () => {
  for (const body of [Buffer.from("<html>"), Buffer.alloc(40 * 1024 * 1024 + 1, 0xff)]) {
    const n = net((url, init) => (url === R_OUT ? new Response(body) : platform(url, init)));
    await assert.rejects(gen(n), (e) => e instanceof H.HostedImageError);
    assert.equal(n.paid().length, 1);
  }
});

test("오류: 고정 한국어·키와 원문 없음·유료 요청 1번", async () => {
  const raw = { detail: "raw secret-detail" };
  for (const [provider, respond, code] of [
    ["replicate", () => json(401, raw), "INVALID_KEY"], ["replicate", () => json(402, raw), "QUOTA_EXCEEDED"], ["replicate", () => json(429, raw), "RATE_LIMITED"],
    ["replicate", () => json(404, raw), "MODEL_UNAVAILABLE"], ["replicate", () => json(500, raw), "SERVER_ERROR"],
    ["replicate", () => json(201, { id: "p", status: "failed", error: "flagged as sensitive (E005) secret-detail" }), "SAFETY_BLOCKED"],
    ["replicate", () => json(201, { id: "p", status: "failed", error: "secret-detail" }), "FAILED"],
    ["replicate", () => { throw new TypeError("secret-detail"); }, "NETWORK"],
    ["fal", () => json(401, raw), "INVALID_KEY"], ["fal", () => json(403, raw), "FORBIDDEN"], ["fal", () => json(422, raw), "BAD_REQUEST"],
    ["fal", () => json(422, { detail: [{ type: "content_policy_violation", msg: "secret-detail" }] }), "SAFETY_BLOCKED"],
    ["fal", () => json(503, raw), "SERVER_ERROR"], ["fal", () => json(200, { images: [] }), "NO_IMAGE"],
  ]) {
    const n = net(respond);
    const e = await gen(n, { provider }).then(() => null, (x) => x);
    assert.equal(e?.code, code, `${provider} ${code}`);
    assert.match(e.message, /[가-힣]/);
    for (const s of [KEYS.replicate, KEYS.fal, "secret-detail"]) assert.equal(e.message.includes(s), false);
    assert.equal(n.paid().length, 1);
  }
});

test("시간 초과: 청구 가능성을 알리고 다시 보내지 않는다", async () => {
  for (const provider of ["replicate", "fal"]) {
    const n = net((url, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))));
    const e = await gen(n, { provider, timeoutMs: 60 }).then(() => null, (x) => x);
    assert.equal(e.code, "TIMEOUT"); assert.match(e.message, /청구/); assert.equal(n.paid().length, 1);
  }
});

test("호출 전 거절: 키 없음·지시문 길이 초과·사진 수 초과 → 요청 0", async () => {
  for (const over of [{ apiKey: " " }, { prompt: "x".repeat(4001) }, { family: "grok", images: [REF, REF] }, { provider: "fal", family: "grok", prompt: "x".repeat(8001) }, { family: "mai" },
    { family: "seedream-55" }, { provider: "fal", family: "seedream-55", images: Array(11).fill(REF) },
    { family: "z-image-turbo" }, { provider: "fal", family: "z-image-turbo", images: [REF, REF] }]) {
    const n = net();
    await assert.rejects(gen(n, over));
    assert.equal(n.calls.length, 0);
  }
});

// ── 실제 라우트 ──
test("라우트: 고른 플랫폼의 본인 키만 조회하고 결과는 data URL", async () => {
  for (const [imageModel, provider] of [["replicate-seedream-5-pro", "replicate"], ["fal-mai-27", "fal"]]) {
    const w = world(), n = net();
    const r = await route({ imageModel, aspectRatio: "9:16", quality: "1K", personImage: REF }, n);
    assert.equal(r.status, 200);
    assert.equal(r.body.imageUrl, dataUrl("image/jpeg", JPEG));
    assert.deepEqual(w.key, [provider]);
    assert.ok(n.paid()[0].init.headers.Authorization.endsWith(KEYS[provider]));
  }
});

test("라우트: Seedream 5.5는 사진 유무에 맞는 fal 경로를 사용한다", async () => {
  for (const [op, references] of [["text-to-image", {}], ["edit", { personImage: REF, placeImage: REF }]]) {
    const w = world(), n = net();
    const r = await route({ imageModel: "fal-seedream-55", aspectRatio: "3:4", ...references }, n);
    assert.equal(r.status, 200);
    assert.equal(r.body.imageUrl, dataUrl("image/jpeg", JPEG));
    assert.deepEqual(w.key, ["fal"]);
    assert.equal(n.paid().length, 1);
    const [call] = n.paid();
    assert.equal(call.url, `https://fal.run/bytedance/seedream/v5.5/${op}`);
    assert.equal(call.init.headers.Authorization, "Key " + KEYS.fal);
    assert.deepEqual(call.body.image_size, { width: 1248, height: 1664 });
    assert.deepEqual(call.body.image_urls, op === "edit" ? [REF, REF] : undefined);
  }
});

test("라우트: Z-Image는 본인 fal 키로 생성·편집하고 사진 두 장은 키 조회 전에 거절한다", async () => {
  for (const personImage of [undefined, REF]) {
    const w = world(), n = net();
    const r = await route({ imageModel: "fal-z-image-turbo", aspectRatio: "3:4", personImage }, n);
    assert.equal(r.status, 200);
    assert.deepEqual(w.key, ["fal"]);
    assert.equal(n.paid().length, 1);
    const [call] = n.paid();
    assert.equal(call.url, "https://fal.run/fal-ai/z-image/turbo" + (personImage ? "/image-to-image" : ""));
    assert.equal(call.body.image_size, "portrait_4_3");
    assert.equal(call.body.image_url, personImage);
    assert.equal(call.body.image_urls, undefined);
  }

  const w = world(), n = net();
  const rejected = await route({ imageModel: "fal-z-image-turbo", personImage: REF, placeImage: REF }, n);
  assert.equal(rejected.status, 400);
  assert.equal(rejected.body.code, "IMAGE_REFERENCE_TOO_MANY");
  assert.match(rejected.body.error, /1장/);
  assert.deepEqual(w.key, []);
  assert.equal(n.calls.length, 0);
});

test("라우트: 키가 없으면 그 플랫폼 키 창 안내 — 다른 키·다른 플랫폼으로 넘기지 않는다", async () => {
  for (const [imageModel, provider] of [["replicate-grok-2", "replicate"], ["fal-grok-2", "fal"], ["fal-seedream-55", "fal"], ["fal-z-image-turbo", "fal"]]) {
    const w = world({ keys: { ...KEYS, [provider]: null } }), n = net();
    const r = await route({ imageModel }, n);
    assert.equal(r.status, 400); assert.equal(r.body.needApiKey, true); assert.equal(r.body.code, provider.toUpperCase() + "_KEY_REQUIRED");
    assert.deepEqual(w.key, [provider]); assert.equal(n.calls.length, 0);
  }
});

test("라우트: 플랫폼 오류가 나도 다른 플랫폼으로 넘기지 않는다", async () => {
  const w = world(), n = net(() => json(500, {}));
  const r = await route({ imageModel: "replicate-seedream-5-pro" }, n);
  assert.equal(r.status, 500); assert.match(r.body.error, /Replicate/);
  assert.deepEqual(w.key, ["replicate"]); assert.equal(n.calls.length, 1);
});

// ── 키 등록 ──
const keyPost = (body) => KeyRoute.POST(new Request("http://local/api/user-key", { method: "POST", body: JSON.stringify(body) }));

test("키 상태: 네 곳의 가린 값만, 예전 칸(hasKey·maskedKey)은 Gemini 그대로", async () => {
  world({ keys: { replicate: KEYS.replicate } });
  const text = await (await KeyRoute.GET()).text();
  assert.deepEqual(JSON.parse(text), { hasKey: false, maskedKey: null, keys: { gemini: null, openai: null, replicate: "masked:" + KEYS.replicate.length, fal: null } });
  assert.equal(text.includes(KEYS.replicate), false);
});

test("키 저장: 허용한 네 곳만, 칸이 없으면 예전처럼 Gemini", async () => {
  for (const provider of ["gemini", "openai", "replicate", "fal", undefined]) {
    const w = world();
    const r = await keyPost({ provider, apiKey: "  member-key-123456  " });
    assert.equal(r.status, 200);
    assert.deepEqual(w.saved, [[U, provider ?? "gemini", "member-key-123456"]]);
  }
  for (const body of [{ provider: "anthropic", apiKey: "k-123456" }, { provider: "__proto__", apiKey: "k-123456" }, { provider: "fal", apiKey: "" }, { provider: "fal", apiKey: "a b" }, { provider: "fal", apiKey: "a\nb" }, { provider: "fal", apiKey: "한글키" }, { provider: "fal", apiKey: "x".repeat(513) }, null]) {
    const w = world();
    assert.equal((await keyPost(body)).status, 400);
    assert.deepEqual(w.saved, []);
  }
});

test("키 저장: DB 오류 원문은 내보내지 않고, 권한이 없으면 조회·저장 0", async () => {
  world({ saveResult: { success: false, error: "secret-db-detail" } });
  assert.equal((await (await keyPost({ provider: "fal", apiKey: "k-123456" })).text()).includes("secret-db-detail"), false);
  const w = world({ access: { allowed: false, error: "권한 없음", status: 403 } });
  assert.equal((await keyPost({ provider: "fal", apiKey: "k-123456" })).status, 403);
  assert.equal((await KeyRoute.GET()).status, 403);
  assert.deepEqual([w.saved, w.key], [[], []]);
});
