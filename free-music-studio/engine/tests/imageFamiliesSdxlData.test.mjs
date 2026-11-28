// SDXL 계열 데이터 추가 후보(RealVisXL V5.0 · Animagine XL 4.0, Master msg_21945c1186bf) — 엔진 코드 변경 없이 IMAGE_FAMILIES_V2 데이터만.
// 기존 9판(Z-Image·FLUX.2 8 + SDXL-Lightning 1) 인자·파일 경로 불변, 새 두 판의 정확한 파일·인자, 지우기가 다른 계열 파일을 건드리지 않음, 되돌리기 안전.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { V2_PROMPT_PLACEHOLDER, createImageArt, findImageVariant, imageVariants, isScopedArtJob, localImageChoices, pickImageVariant, renderArgs, variantRenderSize } from "../src/imageArt.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RV = "realvisxl-v5:fp16";
const AN = "animagine-xl4:fp16";
const SDXL = "sdxl-lightning-4step:fp16";
const NV16 = { platform: "win32", arch: "x64", gpuVendor: "NVIDIA", gpu: "RTX 4080", vramGb: 16, ramGb: 32, freeGb: 500 };
const tmp = () => mkdtemp(path.join(os.tmpdir(), "fms-sdxl2-"));
const clean = (d) => rm(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
const VAE = { bytes: 334641162, sha256: "235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1", rev: "207b116dae70ace3637169f1ddd2434b91b3a8cd" };

// 78dfe39bb(tree 375efda5) 기준 — 기존 9판의 인자 배열(seed 7, 1024², 같은 설명)을 그대로 적어 고정한다
const CTX = { prompt: "a red apple on a wooden table", size: { width: 1024, height: 1024 }, seed: 7, out: ".render/x.png" };
const tail = (cfg, steps) => ["--cfg-scale", String(cfg), "--steps", String(steps), "-W", "1024", "-H", "1024", "--offload-to-cpu", "--diffusion-fa", "-s", "7", "-o", ".render/x.png"];

test("데이터: RealVisXL·Animagine — 리비전 고정 두 파일(체크포인트 + 계열 폴더의 fp16-fix VAE)·크기·sha256·카드 설정", () => {
  const rv = findImageVariant(RV);
  const an = findImageVariant(AN);
  assert.ok(rv && an);
  for (const v of [rv, an]) {
    assert.equal(v.kind, "unet-ckpt");
    assert.equal(v.tier, 2);
    assert.deepEqual(v.sizes, [{ width: 1024, height: 1024 }]);
    assert.equal(v.files.length, 2);
    const vae = v.files[1];
    assert.equal(vae.url, `https://huggingface.co/madebyollin/sdxl-vae-fp16-fix/resolve/${VAE.rev}/sdxl_vae.safetensors`);
    assert.equal(vae.bytes, VAE.bytes);
    assert.equal(vae.sha256, VAE.sha256);
    assert.equal(vae.folder, v.family, "VAE는 아직 계열마다 자기 폴더");
  }
  assert.deepEqual(rv.files[0], { filename: "RealVisXL_V5.0_fp16.safetensors", url: "https://huggingface.co/SG161222/RealVisXL_V5.0/resolve/ac93e0dda1f6d448cae19bbfab8c5e720a5e48bc/RealVisXL_V5.0_fp16.safetensors", bytes: 6938065488, sha256: "6a35a7855770ae9820a3c931d4964c3817b6d9e3c6f9c4dabb5b3a94e5643b80", folder: "realvisxl-v5" });
  assert.deepEqual(an.files[0], { filename: "animagine-xl-4.0.safetensors", url: "https://huggingface.co/cagliostrolab/animagine-xl-4.0/resolve/2b7c1b397761bf5bd3cc42e5b39ec99314a75a96/animagine-xl-4.0.safetensors", bytes: 6938434056, sha256: "1d5b43ff75b6ab598502d4c779d2fbfa3dceca51c60c3b609640a60772333916", folder: "animagine-xl4" });
  assert.deepEqual([rv.sampler, rv.scheduler, rv.steps, rv.cfgScale], ["dpm++2m", "karras", 50, 5]);
  assert.deepEqual([an.sampler, an.scheduler, an.steps, an.cfgScale], ["euler_a", undefined, 28, 5]);
  assert.equal("scheduler" in an, false, "Animagine은 스케줄러 칸 없음(엔진 기본)");
});

test("인자: 새 두 판의 정확한 배열, --diffusion-model·--llm·-n 없음", () => {
  assert.deepEqual(renderArgs(findImageVariant(RV), CTX), ["-m", "realvisxl-v5/RealVisXL_V5.0_fp16.safetensors", "--vae", "realvisxl-v5/sdxl_vae.safetensors", "-p", CTX.prompt, "--sampling-method", "dpm++2m", "--scheduler", "karras", ...tail(5, 50)]);
  assert.deepEqual(renderArgs(findImageVariant(AN), CTX), ["-m", "animagine-xl4/animagine-xl-4.0.safetensors", "--vae", "animagine-xl4/sdxl_vae.safetensors", "-p", CTX.prompt, "--sampling-method", "euler_a", ...tail(5, 28)]);
  for (const id of [RV, AN]) for (const k of ["--diffusion-model", "--llm", "-n", "--negative-prompt"]) assert.equal(renderArgs(findImageVariant(id), CTX).includes(k), false, `${id} ${k}`);
});

test("기존 9판 불변: SDXL-Lightning 인자·파일 경로·판 순서가 78dfe39bb와 같다", () => {
  assert.deepEqual(renderArgs(findImageVariant(SDXL), CTX), ["-m", "sdxl-lightning-4step/sdxl_lightning_4step.safetensors", "--vae", "sdxl-lightning-4step/sdxl_vae.safetensors", "-p", CTX.prompt, "--sampling-method", "euler", "--scheduler", "sgm_uniform", ...tail(1, 4)]);
  const ids = imageVariants().map((v) => v.id);
  assert.equal(ids.length, 11);
  assert.deepEqual(ids.slice(8), [SDXL, RV, AN], "새 판은 뒤에만 붙는다");
  assert.equal(ids.filter((id) => !findImageVariant(id).tier).length, 8);
});

test("크기·추천: 1024²만, 1280×720 거절, 자동 추천·판 미지정에 새 두 판 안 씀", () => {
  for (const id of [RV, AN]) {
    const v = findImageVariant(id);
    assert.deepEqual(variantRenderSize(v, {}), { width: 1024, height: 1024 });
    assert.equal(variantRenderSize(v, { width: 1280, height: 720 }), null);
  }
  const st = localImageChoices(NV16, { installed: [RV, AN], engineInstalled: true });
  assert.ok(![RV, AN, SDXL].includes(st.recommendedId), `추천 ${st.recommendedId}`);
  assert.ok(![RV, AN].includes(pickImageVariant(undefined, { installed: [RV, AN], families: st.families, recommendedId: st.recommendedId })));
  assert.equal(pickImageVariant(RV, st), RV);
});

test("지우기: RealVisXL을 지워도 SDXL-Lightning·Animagine 파일은 남고, 기본 판으로 정할 수 없다", async () => {
  const d = await tmp();
  try {
    const art = createImageArt({ dataDir: () => d, getSystem: async () => NV16 });
    const root = path.join(d, "engines", "image-sdcpp");
    const ids = [SDXL, RV, AN];
    for (const id of ids) for (const f of findImageVariant(id).files) {
      await mkdir(path.join(root, "models", f.folder), { recursive: true });
      await writeFile(path.join(root, "models", f.folder, f.filename), "x");
    }
    await writeFile(path.join(root, "install-state.json"), JSON.stringify({ variants: ids }));
    assert.equal(await art.remove(RV), true);
    const exists = (f) => stat(path.join(root, "models", f.folder, f.filename)).then(() => true, () => false);
    for (const f of findImageVariant(RV).files) assert.equal(await exists(f), false, `${f.folder}/${f.filename} 지워져야 함`);
    for (const id of [SDXL, AN]) for (const f of findImageVariant(id).files) assert.equal(await exists(f), true, `${f.folder}/${f.filename} 남아야 함`);
    for (const id of [RV, AN]) await assert.rejects(art.setDefault(id), /기본 판으로 정할 수 없습니다/);
  } finally {
    await clean(d);
  }
});

test("되돌리기: 0.9.1·78dfe39bb 엔진 모두 새 두 판 작업을 대기열 손상으로 보지 않고 그 작업만 실패", async (t) => {
  const repo = process.env.FMS_OLD_ENGINE_GIT || path.resolve(HERE, "../../..");
  const dir = await tmp();
  try {
    const olds = {};
    for (const [name, ref] of [["0.9.1", "372040318"], ["78dfe39bb", "78dfe39bb"]]) {
      const out = path.join(dir, name);
      await mkdir(out, { recursive: true });
      const tar = path.join(out, "e.tar");
      try {
        execFileSync("git", ["-C", repo, "archive", "--format=tar", "-o", tar, ref, "free-music-studio/engine/src"], { stdio: "ignore" });
        execFileSync(process.platform === "win32" ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "tar", ["-xf", tar, "-C", out], { stdio: "ignore" });
      } catch (e) {
        t.skip(`옛 엔진 코드를 꺼내지 못함(${ref}): ${e.message}`);
        return;
      }
      olds[name] = await import(pathToFileURL(path.join(out, "free-music-studio/engine/src/imageArt.mjs")).href);
    }
    for (const id of [RV, AN]) {
      const job = { kind: "art", title: "t", site: "https://free-image-studio.buylife.xyz", scope: "s", clientRequestId: "req-abcdefgh", digest: "a".repeat(64), track: { id: "x" }, task: { prompt: V2_PROMPT_PLACEHOLDER, promptV2: "a red apple on a wooden table", variantKey: id } };
      assert.equal(isScopedArtJob(job), true);
      for (const [name, old] of Object.entries(olds)) {
        assert.equal(old.findImageVariant(id), null, `${name}는 ${id}를 모른다`);
        assert.equal(old.isScopedArtJob(job), true, `${name}: 대기열을 닫지 않음`);
      }
      assert.throws(() => olds["0.9.1"].cleanArtPrompt(job.task.prompt), /영어로 3단어/);
    }
    // 78dfe39bb 엔진은 promptV2를 읽어 실행 단계에서 「이 엔진에 없는 그림 모델」로 그 작업만 실패한다(모델 받기·그리기 전)
    const d = await tmp();
    try {
      const art = olds["78dfe39bb"].createImageArt({ dataDir: () => d, getSystem: async () => NV16 });
      await assert.rejects(art.run({ id: "11111111-1111-4111-8111-111111111111", kind: "art", title: "t", task: { prompt: V2_PROMPT_PLACEHOLDER, promptV2: "a red apple on a wooden table", variantKey: RV } }), /이 엔진에 없는 그림 모델입니다/);
    } finally {
      await clean(d);
    }
  } finally {
    await clean(dir);
  }
});
