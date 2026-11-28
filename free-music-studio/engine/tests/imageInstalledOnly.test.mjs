// 엔진 0.9.2 후보 ENGINE-IMAGE-MODEL-FAMILY-CONTRACT — 그림 모델 계열 데이터 규칙(kind·tier·sampler·scheduler·sizes·use)
// 기존 Z-Image·FLUX.2 인자·목록·대기열 보존, 새 계열은 「image-families」(?families=all) 화면에만, 옛 엔진으로 되돌려도 새 계열 작업은 그 건만 실패.
// 모델 다운로드·그래픽카드·실제 그리기 없이 모의로 확인한다.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createGateway } from "../src/gateway.mjs";
import { createQueue, sharedTurn } from "../src/queue.mjs";
import { createScopedTokens, publicImageModels } from "../src/security.mjs";
import {
  IMAGE_FAMILIES,
  IMAGE_FAMILIES_V2,
  V2_PROMPT_PLACEHOLDER,
  cleanArtPrompt,
  createImageArt,
  findImageVariant,
  imageVariants,
  isScopedArtJob,
  legacyImageState,
  localImageChoices,
  pickImageVariant,
  renderArgs,
  variantRenderSize,
} from "../src/imageArt.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NEW = "https://free-image-studio.buylife.xyz";
const MUSIC = "https://free-music-studio.buylife.xyz";
const STUDIO = "https://ai-image-studio.buylife.xyz";
const SDXL = "sdxl-lightning-4step:fp16";
const tmp = () => mkdtemp(path.join(os.tmpdir(), "fms-fam-"));
const clean = (d) => rm(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
const NV16 = { platform: "win32", arch: "x64", gpuVendor: "NVIDIA", gpu: "RTX 4080", vramGb: 16, ramGb: 32, freeGb: 500 };

// 0.9.1의 인자 배열(바이트 단위 비교용) — imageArt.mjs runOnce가 만들던 그대로
const argsV091 = (v, { prompt, size, seed, out }) => {
  const [diffusion, vae, llm] = v.files.map((f) => `${f.folder}/${f.filename}`);
  return ["--diffusion-model", diffusion, "--vae", vae, "--llm", llm, "-p", prompt, "--cfg-scale", String(v.cfgScale), "--steps", String(v.steps), "-W", String(size.width), "-H", String(size.height), "--offload-to-cpu", "--diffusion-fa", "-s", String(seed), "-o", out];
};

test("데이터 규칙: SDXL-Lightning — 정확한 두 파일(체크포인트·fp16 VAE), 리비전 고정, unet-ckpt·euler·sgm_uniform·4단계·CFG 1·정사각형만·상업용", () => {
  const v = findImageVariant(SDXL);
  assert.ok(v);
  assert.equal(v.kind, "unet-ckpt");
  assert.equal(v.tier, 2);
  assert.equal(v.sampler, "euler");
  assert.equal(v.scheduler, "sgm_uniform");
  assert.equal(v.steps, 4);
  assert.equal(v.cfgScale, 1);
  assert.deepEqual(v.sizes, [{ width: 1024, height: 1024 }]);
  assert.equal(v.files.length, 2);
  const [ckpt, vae] = v.files;
  assert.equal(ckpt.url, "https://huggingface.co/ByteDance/SDXL-Lightning/resolve/c9a24f48e1c025556787b0c58dd67a091ece2e44/sdxl_lightning_4step.safetensors");
  assert.equal(ckpt.bytes, 6938040682);
  assert.equal(ckpt.sha256, "e0d996ee0013e79d9d3561f50fcafb9a17e3ff07b780358e3b66d67932c4d490");
  assert.equal(vae.url, "https://huggingface.co/madebyollin/sdxl-vae-fp16-fix/resolve/207b116dae70ace3637169f1ddd2434b91b3a8cd/sdxl_vae.safetensors");
  assert.equal(vae.bytes, 334641162);
  assert.equal(vae.sha256, "235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1");
  assert.equal(v.modelBytes, 6938040682 + 334641162);
  assert.ok(Math.abs(v.weightsGB - 6938040682 / 1024 ** 3) < 1e-9, "weightsGB = 체크포인트(글 인코더 내장)");
  assert.equal(IMAGE_FAMILIES_V2.find((f) => f.id === "sdxl-lightning-4step").use, "commercial");
  // 기존 계열은 tier·sampler·scheduler·sizes 칸이 없다(동작 불변)
  for (const f of IMAGE_FAMILIES) assert.equal(f.kind, "diffusion-llm");
  for (const x of imageVariants().filter((x) => !x.tier)) for (const k of ["tier", "sampler", "scheduler", "sizes"]) assert.equal(k in x, false, `${x.id} ${k}`);
});

test("인자: 기존 8개 판은 0.9.1과 바이트 단위로 같은 배열, SDXL은 -m·--vae·euler·sgm_uniform이고 --diffusion-model·--llm 없음", () => {
  const ctx = { prompt: "a red apple on a wooden table", size: { width: 1280, height: 720 }, seed: 7, out: ".render/x.png" };
  for (const v of imageVariants().filter((x) => !x.tier)) assert.deepEqual(renderArgs(v, ctx), argsV091(v, ctx), v.id);
  const a = renderArgs(findImageVariant(SDXL), { ...ctx, size: { width: 1024, height: 1024 } });
  assert.deepEqual(a, ["-m", "sdxl-lightning-4step/sdxl_lightning_4step.safetensors", "--vae", "sdxl-lightning-4step/sdxl_vae.safetensors", "-p", ctx.prompt, "--sampling-method", "euler", "--scheduler", "sgm_uniform", "--cfg-scale", "1", "--steps", "4", "-W", "1024", "-H", "1024", "--offload-to-cpu", "--diffusion-fa", "-s", "7", "-o", ".render/x.png"]);
  assert.equal(a.includes("--diffusion-model"), false);
  assert.equal(a.includes("--llm"), false);
});

test("크기: SDXL은 정사각형만(지정 없으면 1024×1024, 1280×720은 거절), 기존 계열은 0.9.1 그대로", () => {
  const s = findImageVariant(SDXL);
  assert.deepEqual(variantRenderSize(s, {}), { width: 1024, height: 1024 });
  assert.deepEqual(variantRenderSize(s, { width: 1024, height: 1024 }), { width: 1024, height: 1024 });
  assert.equal(variantRenderSize(s, { width: 1280, height: 720 }), null);
  const z = imageVariants().find((x) => x.family === "z-image-turbo");
  assert.deepEqual(variantRenderSize(z, { width: 1280, height: 720 }), { width: 1280, height: 720 });
  assert.deepEqual(variantRenderSize(z, {}), { width: 1024, height: 1024 });
});

test("추천·기본 고르기: 새 계열은 자동 추천·판 미지정 작업에 쓰이지 않는다(회원이 직접 고를 때만)", () => {
  const st = localImageChoices(NV16, { installed: [SDXL], engineInstalled: true });
  assert.ok(!String(st.recommendedId).startsWith("sdxl"), `추천 ${st.recommendedId}`);
  // 새 계열만 설치돼 있어도 판 미지정 작업은 새 계열로 가지 않는다
  assert.notEqual(pickImageVariant(undefined, { installed: [SDXL], families: st.families, recommendedId: st.recommendedId }), SDXL);
  // 직접 고르면 그 판
  assert.equal(pickImageVariant(SDXL, st), SDXL);
  // GPU가 너무 작아 기존 계열이 모두 「느림」이 아닌 경우에도 추천 대안에 새 계열이 끼지 않는다
  const tiny = localImageChoices({ ...NV16, vramGb: 2, ramGb: 64 }, { installed: [], engineInstalled: true });
  assert.ok(!String(tiny.recommendedId ?? "").startsWith("sdxl"));
});

test("기존 화면용 상태: 새 계열 계열·설치·기본·추천을 빼고, 원래 없던 칸은 만들지 않는다", () => {
  const st = localImageChoices(NV16, { installed: ["z-image-turbo:q8_0", SDXL], engineInstalled: true });
  const full = { ...st, installed: ["z-image-turbo:q8_0", SDXL], defaultId: SDXL };
  const lg = legacyImageState(full);
  assert.deepEqual(lg.families.map((f) => f.id), ["z-image-turbo", "flux2-klein-4b"]);
  assert.deepEqual(lg.installed, ["z-image-turbo:q8_0"]);
  assert.equal(lg.defaultId, null);
  assert.ok(full.families.some((f) => f.id === "sdxl-lightning-4step"), "전체 상태에는 새 계열이 있다");
  assert.deepEqual(Object.keys(legacyImageState({ variants: [], dir: "x", moving: null })).sort(), ["dir", "moving", "variants"]);
  // 공개 목록: 기존 모양(확장 칸 없음) / 확장 요청에만 tier·kind·use·sizes
  const plain = publicImageModels(lg);
  assert.equal(plain.families.some((f) => "tier" in f || "use" in f), false);
  const ext = publicImageModels(full, { extended: true });
  const fam = ext.families.find((f) => f.id === "sdxl-lightning-4step");
  assert.deepEqual({ tier: fam.tier, kind: fam.kind, use: fam.use, sizes: fam.sizes }, { tier: 2, kind: "unet-ckpt", use: "commercial", sizes: [{ width: 1024, height: 1024 }] });
  assert.equal(ext.families.find((f) => f.id === "z-image-turbo").tier, undefined, "기존 계열은 확장 응답에서도 칸 그대로");
});

test("기본 판: 새 계열은 기본 판으로 정할 수 없다(옛 엔진으로 되돌렸을 때 모든 그림 실패 방지)", async () => {
  const d = await tmp();
  const art = createImageArt({ dataDir: () => d, getSystem: async () => NV16 });
  await assert.rejects(art.setDefault(SDXL), /기본 판으로 정할 수 없습니다/);
  await art.setDefault("z-image-turbo:q8_0");
  await clean(d);
});

test("저장 기록: 형식이 맞는 모르는 판(variantId·variantKey)은 기록을 보존(그 작업만 실행 때 실패), 형식이 깨진 판은 손상", () => {
  const base = { kind: "art", title: "t", site: NEW, scope: "s", clientRequestId: "req-abcdefgh", digest: "a".repeat(64), track: { id: "x" } };
  assert.equal(isScopedArtJob({ ...base, task: { prompt: "a red apple on a table", variantId: "future-model:q9" } }), true);
  assert.equal(isScopedArtJob({ ...base, task: { prompt: V2_PROMPT_PLACEHOLDER, promptV2: "a red apple on a table", variantKey: "future-model:q9" } }), true);
  assert.equal(isScopedArtJob({ ...base, task: { prompt: "a red apple on a table", variantId: "bad id/q9" } }), false);
  assert.equal(isScopedArtJob({ ...base, task: { prompt: V2_PROMPT_PLACEHOLDER, promptV2: "" } }), false);
});

test("되돌리기: 새 엔진이 저장한 새 계열 작업을 0.9.1 엔진이 읽으면 대기열은 닫지 않고, 그 작업만 그리기 전 「영어 3단어」 오류로 실패", async (t) => {
  const repo = process.env.FMS_OLD_ENGINE_GIT || path.resolve(HERE, "../../..");
  const dir = await tmp();
  try {
    // 0.9.1 공개 커밋(372040318)의 엔진 소스 — git이 없는 사본이면 건너뛴다(scopedImage V2와 같은 방식)
    const tar = path.join(dir, "old.tar");
    try {
      execFileSync("git", ["-C", repo, "archive", "--format=tar", "-o", tar, "372040318", "free-music-studio/engine/src"], { stdio: "ignore" });
      execFileSync(process.platform === "win32" ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "tar", ["-xf", tar, "-C", dir], { stdio: "ignore" });
    } catch (e) {
      t.skip(`0.9.1 코드를 꺼내지 못함: ${e.message}`);
      return;
    }
    const old = await import(pathToFileURL(path.join(dir, "free-music-studio/engine/src/imageArt.mjs")).href);
    assert.equal(old.findImageVariant(SDXL), null, "0.9.1은 새 계열을 모른다");
    const job = { kind: "art", title: "t", site: NEW, scope: "s", clientRequestId: "req-abcdefgh", digest: "a".repeat(64), track: { id: "x" }, task: { prompt: V2_PROMPT_PLACEHOLDER, promptV2: "a red apple on a wooden table", variantKey: SDXL } };
    assert.equal(old.isScopedArtJob(job), true, "0.9.1 검사 통과 → 대기열을 닫지 않는다");
    assert.throws(() => old.cleanArtPrompt(job.task.prompt), /영어로 3단어/, "0.9.1 runOnce 첫 줄에서 그 작업만 실패(모델 받기·그리기 전)");
    // 비교: 같은 작업을 variantId로 저장했다면 0.9.1은 대기열 전체를 닫았다
    assert.equal(old.isScopedArtJob({ ...job, task: { prompt: "a red apple on a wooden table", variantId: SDXL } }), false);
    // 새 엔진은 promptV2·variantKey로 정상 처리
    assert.equal(cleanArtPrompt(job.task.promptV2 ?? job.task.prompt), "a red apple on a wooden table");
  } finally {
    await clean(dir);
  }
});

/** 연결 문(모의) — 그림 상태는 localImageChoices로 만들고 실행은 하지 않는다 */
async function gw() {
  const dir = await tmp();
  const run = async () => ({});
  let scopedQueue;
  const queue = createQueue({ file: path.join(dir, "queue.json"), run, canRun: () => false });
  scopedQueue = createQueue({ file: path.join(dir, "queue-scoped.json"), failClosed: true, validate: isScopedArtJob, run, canRun: () => false });
  await queue.load();
  await scopedQueue.load();
  const scopedTokens = createScopedTokens({ file: path.join(dir, "paired-scoped.json") });
  await scopedTokens.load();
  const st = { ...localImageChoices(NV16, { installed: ["z-image-turbo:q8_0", SDXL], engineInstalled: true }), engineInstalled: true, installed: ["z-image-turbo:q8_0", SDXL], defaultId: null, dir: "D:\\ImageModels", moving: null };
  let code = "";
  const server = createGateway({
    version: "test",
    getState: () => ({ ready: true }),
    tokens: new Set(),
    saveTokens: async () => {},
    queue,
    imageArt: { resultFile: () => "", state: async () => st, setDefault: async () => {} },
    scoped: { origins: [NEW], tokens: scopedTokens, queue: scopedQueue },
    acestepPort: 1,
    acestepKey: "k",
    onPairCode: (c) => (code = c),
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const call = (method, p, { origin, token, body } = {}) =>
    new Promise((resolve, reject) => {
      const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
      const req = http.request({ host: "127.0.0.1", port, method, path: p, headers: { ...(origin ? { Origin: origin } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { "Content-Type": "application/json", "Content-Length": data.length } : {}) } }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null });
        });
      });
      req.on("error", reject);
      if (data) req.write(data);
      req.end();
    });
  const pair = async (origin) => (await call("POST", "/pair", { origin, body: { code } })).body.token;
  return { call, pair, queue, scopedQueue, close: async () => (await new Promise((r) => server.close(r)), await clean(dir)) };
}

// ── 0.9.2 비교 생성 「받아 둔 구성만」(installedOnly) — FREE-IMAGE-COMPARE-INSTALLED-GUARD (CC-ECOM-01) ──
import { INSTALLED_ONLY_FEATURE, V2_PROMPT_PLACEHOLDER as PLACEHOLDER2, cleanArtPrompt as clean2, createImageArt as createArt2, isScopedArtJob as isJob2 } from "../src/imageArt.mjs";

test("installedOnly 접수: 구성 이름 필수·true만, 저장은 옛 엔진이 그 건만 실패하는 V2 칸(안내문·promptV2·variantKey·installedOnly)", async () => {
  const g = await gw();
  try {
    const t = await g.pair(NEW);
    const body = (task) => ({ kind: "art", title: "비교", track: { id: randomUUID() }, clientRequestId: `req-${randomUUID()}`, task: { prompt: "a red apple on a wooden table", ...task } });
    const ok = await g.call("POST", "/queue", { origin: NEW, token: t, body: body({ variantId: "z-image-turbo:q8_0", installedOnly: true }) });
    assert.equal(ok.status, 200);
    const saved = g.scopedQueue.get(ok.body.job.id);
    assert.ok(saved?.task?.installedOnly === true, "installedOnly 작업이 저장됨");
    assert.deepEqual(saved.task, { prompt: PLACEHOLDER2, promptV2: "a red apple on a wooden table", variantKey: "z-image-turbo:q8_0", installedOnly: true });
    assert.equal(isJob2(saved), true);
    assert.throws(() => clean2(saved.task.prompt), "옛 엔진이 읽는 prompt 칸은 영어가 아니라 그 건만 실패");
    const noVariant = await g.call("POST", "/queue", { origin: NEW, token: t, body: body({ installedOnly: true }) });
    assert.equal(noVariant.status, 400);
    const bad = await g.call("POST", "/queue", { origin: NEW, token: t, body: body({ variantId: "z-image-turbo:q8_0", installedOnly: "yes" }) });
    assert.equal(bad.status, 400);
    // installedOnly 없는 기존 접수는 예전 모양 그대로
    const plain = await g.call("POST", "/queue", { origin: NEW, token: t, body: body({ variantId: "z-image-turbo:q8_0", seed: 5 }) });
    assert.equal(plain.status, 200);
    const p = g.scopedQueue.get(plain.body.job.id);
    assert.deepEqual(p.task, { prompt: "a red apple on a wooden table", variantId: "z-image-turbo:q8_0", seed: 5 });
  } finally {
    await g.close();
  }
});

test("installedOnly 그리기: 받아 둔 구성이 아니면 받지 않고 그 작업만 실패(네트워크 0) / 표시 없는 작업은 예전처럼 받기 시작", async () => {
  const dir = await tmp();
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => {
    calls.push(String(u));
    throw new Error("시험: 네트워크 막음");
  };
  try {
    const art = createArt2({ dataDir: () => dir, getSystem: async () => NV16 });
    const job = (extra) => ({ id: randomUUID(), kind: "art", task: { prompt: "a red apple on a wooden table", variantKey: "z-image-turbo:q8_0", ...extra } });
    await assert.rejects(art.run(job({ installedOnly: true }), undefined, () => {}), /받아 둔 모델로만 그립니다/);
    assert.equal(calls.length, 0, "받기(다운로드)를 시작하지 않음");
    await assert.rejects(art.run(job({}), undefined, () => {}));
    assert.ok(calls.length > 0, "표시 없는 단일 작업은 예전처럼 받기 경로로 간다(받기는 기존 그대로)");
  } finally {
    globalThis.fetch = realFetch;
    await clean(dir);
  }
});

test("installedOnly 저장 검사: true만 허용, 기능 표시 이름", () => {
  const base = { kind: "art", title: "t", site: "https://free-image-studio.buylife.xyz", scope: "s1", clientRequestId: "req-aaaaaaaa", digest: "0".repeat(64), track: { id: "x" }, task: { prompt: "a cat on a sofa", variantKey: "z-image-turbo:q8_0" } };
  assert.equal(isJob2({ ...base, task: { ...base.task, installedOnly: true } }), true);
  assert.equal(isJob2({ ...base, task: { ...base.task, installedOnly: false } }), false);
  assert.equal(isJob2({ ...base, task: { ...base.task, installedOnly: "1" } }), false);
  assert.equal(INSTALLED_ONLY_FEATURE, "image-installed-only");
});

test("기능 표시: main.mjs가 「image-installed-only」를 알린다", async () => {
  const s = await readFile(path.join(HERE, "../src/main.mjs"), "utf8");
  assert.ok(s.includes('"image-installed-only"'));
});
