// ENGINE-REALVIS-ADMIN-SMOKE-PACKET (CC-MUSIC-01, 2026-11-28) — 검수한 후보 트리 495269a3의 RealVisXL V5.0 한 판만 시험하는 도구.
// 연결 문(포트 47821)·음악 엔진(ACE-Step)·짝짓기·대기열을 켜지 않는다 → 설치된 엔진(0.9.1)·회원 작업과 겹치지 않는다.
// 모든 파일은 --data 폴더 안에만 쓰고, 아무것도 지우지 않는다(정리는 사람이 폴더를 지움). 그래픽 드라이버는 읽기(nvidia-smi)만.
//
// 사용: node realvis-smoke.mjs <단계> --engine <번들 engine 폴더> --data <시험 전용 새 폴더> [--prompt "..."]
//   plan     : 내려받지 않고 사양·사전 확인(NVIDIA RTX·그래픽 메모리 8GB 이상·여유 9GB 이상)·필요 용량 출력(무료)
//   legacy   : 기존 화면 목록 두 계열·기존 8판 인자·SDXL-Lightning 인자가 그대로인지(무료)
//   reject   : 1280×720 요청이 그리기 전에 거절되는지(무료, 그래픽카드 안 씀)
//   install  : 사전 확인 통과 때만 — 그림 실행 파일(고정 1b0ba10) + RealVisXL 체크포인트 + VAE를 받아 SHA-256 확인
//   render   : 1024×1024 한 장(50단계, dpm++2m·karras, CFG 5, seed 20261128) → PNG·시간·그래픽 메모리 최대 증가량
// 끝내기: 각 단계는 스스로 끝난다. 도중에는 Ctrl+C(그림 도구도 같이 멈춤).
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const WANT_BLOBS = {
  "src/imageArt.mjs": "51b6374110a0",
  "src/gateway.mjs": "56d0871d9657",
  "src/security.mjs": "287bc0840d8d",
  "src/main.mjs": "69fb127b8676",
};
const RV = "realvisxl-v5:fp16";
const SDXL = "sdxl-lightning-4step:fp16";
const MARK = ".realvis-smoke-owned";
const MIN_VRAM_GB = 8;
const MIN_FREE_GB = 9; // 체크포인트 6.94GB + VAE 0.33GB + 실행 파일(NVIDIA 약 0.9GB) + 여유

const [step, ...rest] = process.argv.slice(2);
const opt = (k) => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
const engineDir = opt("engine");
const dataDir = opt("data");
const prompt = opt("prompt") || "a photorealistic portrait of a young Korean woman sitting by a window in a quiet cafe, natural skin texture, soft daylight, 85mm lens, shallow depth of field";
const out = (o) => console.log(JSON.stringify(o, null, 2));
const fail = (code, extra = {}) => { out({ ok: false, code, ...extra }); process.exit(1); };

if (!["plan", "legacy", "reject", "install", "render"].includes(step) || !engineDir || !dataDir) fail("USAGE", { usage: "node realvis-smoke.mjs plan|legacy|reject|install|render --engine <dir> --data <dir>" });

// 1) 번들이 검수한 트리인지(핵심 4파일 git blob 앞 12자리)
for (const [rel, want] of Object.entries(WANT_BLOBS)) {
  const buf = await readFile(path.join(engineDir, rel)).catch(() => null);
  if (!buf) fail("ENGINE_FILE_MISSING", { rel });
  const got = createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex").slice(0, 12);
  if (got !== want) fail("ENGINE_BLOB_MISMATCH", { rel, got, want });
}

// 2) 시험 폴더 안전 확인(설치된 엔진 폴더와 그 하위 금지, 비어 있거나 이 도구가 만든 폴더만) — 만들기 전에 판정
const abs = path.resolve(dataDir);
const installed = path.resolve(path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "FreeMusicEngine")).toLowerCase();
if (abs.toLowerCase() === installed || abs.toLowerCase().startsWith(installed + path.sep)) fail("DATA_DIR_FORBIDDEN", { abs });
await mkdir(abs, { recursive: true });
const entries = await readdir(abs);
if (entries.length && !entries.includes(MARK)) fail("DATA_DIR_NOT_EMPTY", { abs });
await writeFile(path.join(abs, MARK), "realvis-smoke\n");

const art = await import(pathToFileURL(path.join(engineDir, "src/imageArt.mjs")).href);
const sec = await import(pathToFileURL(path.join(engineDir, "src/security.mjs")).href);
const { inspectSystem } = await import(pathToFileURL(path.join(engineDir, "src/system.mjs")).href);
const getSystem = () => inspectSystem({ storageDir: abs, checkpointsDir: path.join(abs, "no-music-checkpoints"), ffmpeg: false });
const logs = [];
const img = art.createImageArt({ dataDir: () => abs, getSystem, log: (s) => { logs.push(s); console.error(s); } });

async function precheck() {
  const sys = await getSystem();
  const build = art.imageEngineBuild(sys).id;
  const checks = {
    nvidia: /nvidia/i.test(`${sys.gpuVendor} ${sys.gpu}`) && /rtx/i.test(sys.gpu || ""),
    cudaBuild: build === "win-cuda12",
    vram: typeof sys.vramGb === "number" && sys.vramGb >= MIN_VRAM_GB,
    disk: typeof sys.freeGb === "number" && sys.freeGb >= MIN_FREE_GB,
  };
  return { sys, build, checks, pass: Object.values(checks).every(Boolean) };
}

if (step === "plan") {
  const { sys, build, checks, pass } = await precheck();
  const st = await img.state();
  const row = st.families.flatMap((f) => f.variants).find((v) => v.id === RV);
  out({ ok: true, step, precheck: { pass, ...checks, need: { vramGb: MIN_VRAM_GB, freeGb: MIN_FREE_GB } }, system: { os: sys.os, gpu: sys.gpu, gpuVendor: sys.gpuVendor, vramGb: sys.vramGb, ramGb: sys.ramGb, freeGb: sys.freeGb, freePath: sys.freePath }, build, realvis: row, engineInstalled: st.engineInstalled, installed: st.installed, dir: st.dir });
} else if (step === "legacy") {
  const st = await img.state();
  const lg = sec.publicImageModels(art.legacyImageState(st));
  const ctx = { prompt: "a red apple on a wooden table", size: { width: 1280, height: 720 }, seed: 7, out: ".render/x.png" };
  const old = (v) => { const [d, va, l] = v.files.map((f) => `${f.folder}/${f.filename}`); return ["--diffusion-model", d, "--vae", va, "--llm", l, "-p", ctx.prompt, "--cfg-scale", String(v.cfgScale), "--steps", String(v.steps), "-W", "1280", "-H", "720", "--offload-to-cpu", "--diffusion-fa", "-s", "7", "-o", ctx.out]; };
  const legacyRows = art.imageVariants().filter((v) => !v.tier);
  const argsSame = legacyRows.every((v) => JSON.stringify(art.renderArgs(v, ctx)) === JSON.stringify(old(v)));
  const sq = { ...ctx, size: { width: 1024, height: 1024 } };
  const sdxlSame = JSON.stringify(art.renderArgs(art.findImageVariant(SDXL), sq)) === JSON.stringify(["-m", "sdxl-lightning-4step/sdxl_lightning_4step.safetensors", "--vae", "sdxl-lightning-4step/sdxl_vae.safetensors", "-p", sq.prompt, "--sampling-method", "euler", "--scheduler", "sgm_uniform", "--cfg-scale", "1", "--steps", "4", "-W", "1024", "-H", "1024", "--offload-to-cpu", "--diffusion-fa", "-s", "7", "-o", ctx.out]);
  const pass = lg.families.map((f) => f.id).join(",") === "z-image-turbo,flux2-klein-4b" && legacyRows.length === 8 && argsSame && sdxlSame;
  out({ ok: pass, step, legacyFamilies: lg.families.map((f) => f.id), legacyVariants: legacyRows.length, argsSameAs091: argsSame, sdxlLightningArgsSame: sdxlSame });
  process.exit(pass ? 0 : 1);
} else if (step === "install") {
  const pc = await precheck();
  if (!pc.pass) fail("PRECHECK_FAILED", { checks: pc.checks, system: { gpu: pc.sys.gpu, vramGb: pc.sys.vramGb, freeGb: pc.sys.freeGb } });
  const t0 = Date.now();
  let last = "";
  await img.install(RV, { stage: (s) => { if (s !== last) { last = s; console.error(s); } } });
  const st = await img.state();
  out({ ok: st.installed.includes(RV), step, seconds: Math.round((Date.now() - t0) / 1000), installed: st.installed, dir: st.dir });
} else {
  const st = await img.state();
  if (step === "render" && !st.installed.includes(RV)) fail("NOT_INSTALLED", { hint: "install 단계를 먼저" });
  const id = randomUUID();
  const task = step === "reject" ? { prompt, variantKey: RV, promptV2: prompt, width: 1280, height: 720 } : { prompt, variantKey: RV, promptV2: prompt, width: 1024, height: 1024, seed: 20261128 };
  try {
    const r = await img.run({ id, kind: "art", title: "realvis-smoke", task }, undefined, (s) => console.error(s));
    if (step === "reject") fail("REJECT_EXPECTED_BUT_RENDERED", { r });
    const png = await readFile(img.resultFile(id));
    out({ ok: true, step, result: r, png: { file: img.resultFile(id), bytes: png.length, sha256: createHash("sha256").update(png).digest("hex"), dims: art.checkPng(png) } });
  } catch (e) {
    if (step === "reject" && /그릴 수 없는 크기/.test(e.message)) out({ ok: true, step, rejected: e.message });
    else fail(step === "reject" ? "REJECT_WRONG_ERROR" : "RENDER_FAILED", { error: e.message, lastLogs: logs.slice(-5) });
  }
}
