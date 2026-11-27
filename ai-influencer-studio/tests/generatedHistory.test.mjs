// 큰 원본(40MB) 저장 시험(모의) — 2026-11-23, CC-SNS-01, 주인님 「40MB 원본 저장 … 진행」.
// 실제 생성·DB·저장소·네트워크 0. 저장 로직(historyStore)과 용량 공용 컴포넌트는 실제 파일을 쓴다.
// ★ 이 시험으로 알 수 없는 것: 실제 저장소 전체 상한, 40MB 올리기에 걸리는 시간, Vercel 메모리.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
const stub = (code) => "data:text/javascript," + encodeURIComponent(code);
const STUBS = {
  "@/lib/access": stub("export const checkProgramAccessApi = (...a) => globalThis.__big.checkAccess(...a);"),
  "@/lib/apiKeys": stub("const k = (...a) => globalThis.__big.key(...a); export const getUserGeminiApiKey = k; export const getUserOpenAIApiKey = k; export const getUserHostedApiKey = k;"),
  "@/lib/gemini": stub("export const generateInfluencerImage = (...a) => globalThis.__big.generate(...a);"),
  "@/lib/supabase/admin": stub("export const createAdminClient = () => globalThis.__big.admin;"),
};
register(stub(`
const SRC = ${JSON.stringify(SRC)}; const STUBS = ${JSON.stringify(STUBS)};
export async function resolve(s, c, n) {
  if (STUBS[s]) return { url: STUBS[s], shortCircuit: true };
  if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (s === "next/server") return n("next/server.js", c);
  if (s.startsWith("@/")) return n(SRC + s.slice(2) + ".ts", c);
  try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !/\\.[a-z]+$/.test(s)) return n(s + ".ts", c); throw e; }
}`));

const GH = await import("../src/lib/generatedHistory.ts");
const Store = await import("../src/lib/historyStore.ts");
const G = await import("../src/lib/assets/generation.ts");
const R = await import("../src/lib/assets/generateResponse.ts");
const H = await import("../src/lib/hostedImage.ts");
const Route = await import("../src/app/api/generate-image/route.ts");

const U = "abcdef01-2345-4789-8abc-def012345678";
const MB = 1024 * 1024;
const png = (size) => {
  const b = Buffer.alloc(size, 7);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  return b;
};
const url = (bytes, mime = "image/png") => `data:${mime};base64,${bytes.toString("base64")}`;
const SMALL = png(4096);

function world(over = {}) {
  const n = { rpc: [], uploads: [], removed: [], rows: [], updates: [], generate: 0 };
  let uploads = 0;
  const permits = new Map();
  const table = (name) => {
    const st = { op: "select", filters: {} };
    const api = {
      select: () => api,
      eq: (c, v) => { st.filters[c] = v; return api; },
      order: () => api,
      range: async () => ({ data: [], error: null }),
      delete: () => { st.op = "delete"; return api; },
      in: async () => ({ error: null }),
      insert: (p) => { st.op = "insert"; st.row = p; return api; },
      update: (p) => { st.op = "update"; st.row = p; return api; },
      single: async () => {
        if (over.insertFail) return { data: null, error: { message: "x", code: over.insertFail === "unknown" ? undefined : "23514" } };
        n.rows.push(st.row);
        return { data: { created_at: "2026-11-23T00:00:00.000Z" }, error: null };
      },
      maybeSingle: async () => {
        n.updates.push({ filters: st.filters, row: st.row });
        return { data: over.noRow ? null : { id: st.filters.id }, error: null };
      },
      then: (res, rej) => Promise.resolve({ data: name === "profiles" ? [{ id: U, retention_exempt: true }] : [], error: null }).then(res, rej),
    };
    return api;
  };
  const admin = {
    rpc: async (fn, args) => {
      n.rpc.push([fn, args]);
      if (fn === "aif_gallery_step") {
        if (over.gateFailure) return {data:null,error:{message:"gate unavailable"}};
        if (over.gateClosed) return {data:{status:"draining",revision:1},error:null};
        const saved = permits.get(args.p_item);
        if (args.p_step === "observe") return {data:saved ?? {status:"absent",revision:-1},error:null};
        const next = {status:"active",revision:(saved?.revision ?? -1)+1,
          original_path:args.p_original ?? saved?.original_path,
          io_token:args.p_step === "claim_write" ? args.p_token : null};
        permits.set(args.p_item,next);
        return {data:next,error:null};
      }
      if (over.rpc) return over.rpc();
      return { data: [{ allowed: !over.full, used_bytes: 0, quota_bytes: 500 * MB }], error: null };
    },
    from: table,
    storage: { from: () => ({
      upload: async (path, bytes, opts) => {
        uploads++;
        if (over.hang) return new Promise(() => undefined);
        if (over.uploadFail && uploads <= over.uploadFail) return { error: { message: "x", status: 413 } };
        n.uploads.push({ path, bytes, opts });
        return { error: null };
      },
      remove: async (p) => { n.removed.push(...p); return { error: null }; },
      createSignedUrl: async (p) => ({ data: over.noSign ? null : { signedUrl: "https://proj.supabase.co/storage/v1/object/sign/aif-history/" + p + "?token=t" } }),
    }) },
  };
  const history = GH.createGeneratedHistory({ getAdmin: () => admin, getPhotoGate: over.gateMissing ? undefined : Store.createHistoryPhotoGate, loadExemptIds: async () => new Set([U]), timeouts: over.timeouts });
  return { n, admin, history, attempts: () => uploads };
}
async function run(w, image, config = {}) {
  return G.handleGenerateImagePost(new Request("http://local/x", { method: "POST", body: JSON.stringify({ gender: "female", location: "서울 카페", age: "25", ethnicity: "kr", ...config }) }), {
    mode: "off",
    checkAccess: async () => ({ allowed: true, user: { id: U } }),
    getApiKey: async () => "member-key",
    generate: async () => { w.n.generate++; return image; },
    history: w.history,
  });
}

test("상한 40MB, 화질별로 잡는 여유", () => {
  assert.equal(Store.ORIGINAL_MAX_BYTES, 40 * MB);
  assert.deepEqual(GH.RESERVE_BYTES, { "1K": 6 * MB, "2K": 12 * MB, "4K": 40 * MB });
});

test("작은 사진: 서버가 그대로 저장, 화면에는 data URL + 히스토리 번호", async () => {
  const w = world();
  const r = await run(w, url(SMALL), { personImage: undefined });
  assert.equal(r.status, 200); assert.equal(r.body.imageUrl, url(SMALL));
  assert.ok(Buffer.from(w.n.uploads[0].bytes).equals(SMALL));
  assert.match(w.n.uploads[0].path, new RegExp(`^${U}/history/[0-9a-f-]{36}\\.png$`));
  assert.equal(w.n.uploads[0].path, w.n.rows[0].image_path);
  assert.equal(r.body.history.id, w.n.rows[0].id);
  assert.equal(r.body.history.summary, "25세 한국인 · 서울 카페");
  assert.equal(w.n.generate, 1);
});

test("경계: 정확히 40MB는 바이트 그대로 저장되고 화면에는 주소만(응답 4MB 이하)", async () => {
  const w = world(), big = png(40 * MB);
  const r = await run(w, url(big), { quality: "4K" });
  assert.equal(r.status, 200);
  assert.ok(big.equals(Buffer.from(w.n.uploads[0].bytes)));
  assert.match(r.body.imageUrl, /^https:\/\/proj\.supabase\.co\/storage\/v1\/object\/sign\/aif-history\//);
  assert.ok(Buffer.byteLength(JSON.stringify(r.body)) < G.RESPONSE_MAX_BYTES);
  assert.equal(w.n.rpc[0][1].add_bytes, 40 * MB);
});

test("40MB 초과: 저장하지 않고 생성됐음을 알린다(다시 생성 0)", async () => {
  const w = world();
  const r = await run(w, url(png(40 * MB + 1)), { quality: "4K" });
  assert.equal(r.status, 422); assert.equal(r.body.historySaved, false);
  assert.equal(w.attempts(), 0); assert.equal(w.n.generate, 1);
});

test("형식은 머리글이 아니라 파일 서명으로", async () => {
  const w = world();
  await run(w, url(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]), "image/png"));
  assert.equal(w.n.uploads[0].opts.contentType, "image/jpeg"); assert.match(w.n.uploads[0].path, /\.jpg$/);
});

test("사진 칸은 히스토리 설정에 남지 않는다", async () => {
  const w = world(), ref = url(png(64));
  await run(w, url(SMALL), { personImage: ref, feedback: "밝게", lastResultImage: ref });
  for (const k of ["personImage", "lastResultImage"]) assert.equal(k in w.n.rows[0].config, false);
});

test("용량 부족: 생성 전에 멈춘다", async () => {
  const w = world({ full: true });
  const r = await run(w, url(SMALL), { quality: "2K" });
  assert.equal(r.status, 507); assert.equal(r.body.code, "STORAGE_LIMIT"); assert.match(r.body.error, /buylife\.xyz\/storage/);
  assert.equal(w.n.generate, 0); assert.equal(w.n.rpc[0][1].add_bytes, 12 * MB);
});

test("용량 확인 실패(오류·이상 응답·예외·시간 초과): 생성하지 않는다", async () => {
  for (const rpc of [() => ({ data: null, error: { message: "x" } }), () => ({ data: [], error: null }), () => ({ data: [{ allowed: "yes" }], error: null }), () => { throw new Error("x"); }, () => new Promise(() => undefined)]) {
    const w = world({ rpc, timeouts: { checkMs: 40 } });
    const r = await run(w, url(SMALL));
    assert.equal(r.status, 503); assert.equal(w.n.generate, 0);
  }
});

test("저장 실패: 한 번 더 저장만 시도하고 유료 생성은 1번", async () => {
  let w = world({ uploadFail: 1 });
  let r = await run(w, url(png(5 * MB)));
  assert.equal(r.status, 200); assert.equal(w.attempts(), 2); assert.equal(w.n.generate, 1);

  w = world({ uploadFail: 9 });
  r = await run(w, url(SMALL));
  assert.equal(r.status, 200); assert.equal(r.body.imageUrl, url(SMALL)); assert.equal(r.body.historySaved, false);
  assert.equal(w.attempts(), 2); assert.equal(w.n.generate, 1);

  w = world({ uploadFail: 9 });
  r = await run(w, url(png(5 * MB)));
  assert.equal(r.status, 422); assert.equal(r.body.historySaved, false); assert.equal(w.n.generate, 1);
});

test("줄 쓰기 실패: 올린 파일을 지운다", async () => {
  const w = world({ insertFail: true });
  await run(w, url(SMALL));
  assert.equal(w.n.removed.length, w.n.uploads.length);
});

test("저장 시간 초과: 불명으로 알리고 다시 올리지 않는다", async () => {
  const w = world({ hang: true, timeouts: { saveMs: 40 } });
  const r = await run(w, url(SMALL));
  assert.equal(r.status, 200); assert.equal(r.body.historySaved, "unknown");
  assert.equal(w.attempts(), 1); assert.equal(w.n.generate, 1);
});

test("큰 사진인데 주소 발급만 실패: 저장됐다고 알린다", async () => {
  const w = world({ noSign: true });
  const r = await run(w, url(png(5 * MB)));
  assert.equal(r.status, 422); assert.equal(r.body.historySaved, true);
  const o = await R.readGenerateResponse({ ok: false, text: async () => JSON.stringify(r.body) });
  assert.equal(o.kind, "omitted"); assert.ok(o.message.includes(R.OMITTED_HISTORY_LINES.saved));
});

test("생성 실패: 저장 0", async () => {
  const w = world();
  const r = await G.handleGenerateImagePost(new Request("http://local/x", { method: "POST", body: "{}" }), {
    mode: "off", checkAccess: async () => ({ allowed: true, user: { id: U } }), getApiKey: async () => "k", generate: async () => { throw new Error("생성 실패"); }, history: w.history,
  });
  assert.equal(r.status, 500); assert.equal(w.attempts(), 0);
});

test("실제 라우트: 저장까지 연결돼 있다", async () => {
  const w = world();
  globalThis.__big = { admin: w.admin, checkAccess: async () => ({ allowed: true, user: { id: U } }), key: async () => "member-key", generate: async () => url(png(5 * MB)) };
  const res = await Route.POST(new Request("http://local/api/generate-image", { method: "POST", body: JSON.stringify({ gender: "female" }) }));
  const body = await res.json();
  assert.equal(res.status, 200); assert.match(body.imageUrl, /^https:/); assert.equal(w.n.uploads.length, 1); assert.equal(w.n.rpc[0][0], "member_storage_check");
});

test("캡션 이어 저장: 본인 줄만, 글자만, 10개·3000자까지", async () => {
  const id = "11111111-2222-4333-8444-555555555555";
  let w = world();
  let r = await Store.updateHistoryCaptions({ admin: w.admin, userId: U }, { id, captions: ["가".repeat(3500), 3, ...Array(12).fill("나")], image_path: "x" });
  assert.equal(r.status, 200);
  assert.deepEqual(w.n.updates[0].filters, { user_id: U, id });
  assert.deepEqual(Object.keys(w.n.updates[0].row), ["captions"]);
  assert.equal(w.n.updates[0].row.captions.length, 10); assert.equal(w.n.updates[0].row.captions[0].length, 3000);
  for (const body of [null, { id: "x", captions: [] }, { id }]) assert.equal((await Store.updateHistoryCaptions({ admin: w.admin, userId: U }, body)).status, 400);
  w = world({ noRow: true });
  r = await Store.updateHistoryCaptions({ admin: w.admin, userId: U }, { id, captions: [] });
  assert.equal(r.status, 404);
});

test("공급자 결과: 40MB data URI도 받는다", async () => {
  const big = png(40 * MB);
  const r = await H.generateHostedImage({ apiKey: "id:key", provider: "fal", family: "mai", prompt: "p", images: [], aspectRatio: "9:16",
    fetchImpl: async () => ({ ok: true, json: async () => ({ images: [{ url: url(big) }] }) }) });
  assert.equal(r.base64.length, Math.ceil(big.length / 3) * 4);
});

test("화면: 서버가 저장했으면 다시 올리지 않고 캡션만 잇는다", () => {
  const s = readFileSync(new URL("../src/components/InfluencerStudio.tsx", import.meta.url), "utf8");
  assert.match(s, /if \(savedHistory\) showSavedHistory\(savedHistory, /);
  assert.match(s, /else if \(imgData\.historySaved !== "unknown"\) saveToHistory\(/);
  assert.match(s, /method: "PATCH"/);
});

// 2026-11-23 주인님 「작업갤러리에 … 사용된 생성 모델과 프롬프트를 확인할수 있도록」
test("저장할 때 실제 보낸 프롬프트를 설정에 함께 남긴다", async () => {
  const w = world();
  const h = GH.createGeneratedHistory({ getAdmin: () => w.admin, getPhotoGate: Store.createHistoryPhotoGate, loadExemptIds: async () => new Set([U]), promptOf: (c) => "PROMPT:" + c.location });
  const r = await h.save(U, { location: "서울 카페", age: 25 }, url(SMALL), 30000);
  assert.equal(r.status, "saved");
  assert.equal(w.n.rows[0].config.usedPrompt, "PROMPT:서울 카페");
});

test("닫힌 사진과 게이트 누락·장애는 기록을 보류하고 생성 결과를 반환한다", async () => {
  for (const option of ["gateClosed", "gateFailure", "gateMissing"]) {
    const w = world({ [option]: true });
    const res = await run(w, url(SMALL));
    assert.equal(res.status, 200);
    assert.equal(res.body.historySaved, "unknown");
    assert.equal(res.body.imageUrl, url(SMALL));
    assert.equal(w.n.generate, 1);
    assert.equal(w.attempts(), 0);
    assert.equal(w.n.rows.length, 0);
    assert.equal(w.n.rpc.filter(([fn]) => fn === "aif_gallery_step").length, option === "gateMissing" ? 0 : 1);
  }
});

test("히스토리 행의 저장 결과를 확인할 수 없으면 원본과 쓰기 허가를 보존한다", async () => {
  const w = world({ insertFail: "unknown" });
  const res = await run(w, url(SMALL));
  assert.equal(res.body.historySaved, "unknown");
  assert.equal(w.attempts(), 1);
  assert.equal(w.n.removed.length, 0);
  assert.deepEqual(w.n.rpc.filter(([fn]) => fn === "aif_gallery_step").map(([,arg]) => arg.p_step), ["observe", "claim_write", "write_uncertain"]);
});
