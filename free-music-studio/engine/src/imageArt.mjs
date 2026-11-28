// 내 PC 앨범 그림(엔진 0.7.0) — 원본 boks-music `electron/image-catalog.mjs`·`image-engine.mjs`(MIT, © 2026 boksajang) 이식.
// stable-diffusion.cpp(MIT) 실행 파일 + 모델 두 가족(Z-Image Turbo·FLUX.2 klein 4B, Apache-2.0)으로 정사각형 PNG 1장.
// 다른 점: 받기는 우리 download.mjs(이어받기·재시도), 처음 그릴 때 엔진·모델을 받음(Stem과 같은 방식), 결과는 대기열 작업 번호로
// 데이터 폴더에 두고 화면이 받아 미리 본 뒤 곡 표지로 저장한다. 파일 크기·SHA-256은 원본이 2026-10-11 확인한 값 그대로.
import { execFile, spawn, spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, rename, rm, rmdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { downloadVerified, hashFile } from "./download.mjs";
import { copyTree, freeBytes, isInside, removeBestEffort, sizeOf } from "./storage.mjs";

const HF = "https://huggingface.co";
const GH = "https://github.com/leejet/stable-diffusion.cpp/releases/download";
export const IMAGE_ENGINE_RELEASE = "master-956-1b0ba10";
const asset = (name, bytes, sha256) => ({ filename: name, url: `${GH}/${IMAGE_ENGINE_RELEASE}/${name}`, bytes, sha256 });
// 이 PC용 실행 파일 — NVIDIA는 CUDA 12(런타임 DLL 포함), 그 밖의 윈도우 그래픽카드는 Vulkan
export const IMAGE_ENGINE_BUILDS = {
  "win-cuda12": { label: "NVIDIA CUDA", assets: [asset("sd-master-1b0ba10-bin-win-cuda12-x64.zip", 337974452, "144b9631bf2eeb9bf6bf7f148cf40aaf05739ce7c49d3ac0ec2ddf6b65765d69"), asset("cudart-sd-bin-win-cu12-x64.zip", 563452046, "fe20366827d357c00797eebb58244dddab7fd9a348d70090c3871004c320f38d")] },
  "win-vulkan": { label: "Vulkan", assets: [asset("sd-master-1b0ba10-bin-win-vulkan-x64.zip", 30123908, "9e8b9baff514fe5dfb77e51bf08d85f11e6f10128eac14d4474c87f563309725")] },
  "win-cpu": { label: "CPU", assets: [asset("sd-master-1b0ba10-bin-win-cpu-x64.zip", 17543461, "39c2ea1cc03f697864c858ad0b22b9b8ce62f945ba428e8596a814527e6db6fb")] },
  "mac-metal": { label: "Apple Metal", assets: [asset("sd-master-1b0ba10-bin-Darwin-macOS-26.6.2-arm64.zip", 35158090, "72c18ca1ba4177ca77cd288a9cb1e0f78d63ad3bde4b91fd7c84f3f4187b5761")] },
};
const hf = (repo, file, bytes, sha256, folder, rev = "main") => ({ filename: file.split("/").pop(), url: `${HF}/${repo}/resolve/${rev}/${file}`, bytes, sha256, folder });
// Qwen3-4B 글 이해 모델 — 두 가족이 같은 파일(같은 SHA-256)을 함께 쓴다
const TEXT_ENCODERS = {
  q4: hf("unsloth/Qwen3-4B-GGUF", "Qwen3-4B-Q4_K_M.gguf", 2497281312, "f6f851777709861056efcdad3af01da38b31223a3ba26e61a4f8bf3a2195813a", "text-encoders"),
  q8: hf("unsloth/Qwen3-4B-GGUF", "Qwen3-4B-Q8_0.gguf", 4280405792, "eed555233267a33c7e8ee31682762cc7751b3f6d224039086e0e846f05fffa5d", "text-encoders"),
  bf16: hf("Comfy-Org/z_image_turbo", "split_files/text_encoders/qwen_3_4b.safetensors", 8044982048, "6c671498573ac2f7a5501502ccce8d2b08ea6ca2f661c458e708f36b36edfc5a", "text-encoders"),
};
export const IMAGE_FAMILIES = [
  {
    id: "z-image-turbo",
    name: "Z-Image Turbo",
    vendor: "Tongyi-MAI",
    license: "Apache-2.0",
    parameters: "6B",
    description: "사실적인 질감과 조명이 강한 고품질 모델입니다. 8단계로 그립니다.",
    kind: "diffusion-llm",
    steps: 8,
    cfgScale: 1,
    vae: hf("Comfy-Org/z_image_turbo", "split_files/vae/ae.safetensors", 335304388, "afc8e28272cd15db3919bacdb6918ce9c1ed22e96cb12c4d5ed0fba823529e38", "z-image-turbo"),
    variants: [
      { quant: "Q3_K", note: "4GB급 그래픽카드에서도 되는 가장 작은 구성(세부 묘사가 줄어듦)", minVramGB: 4, recVramGB: 6, diffusion: hf("leejet/Z-Image-Turbo-GGUF", "z_image_turbo-Q3_K.gguf", 3143559104, "4b44bdaa7814f20d7cf144e3939bd93aa32f50660204dd0c2aea5c5376232980", "z-image-turbo"), textEncoder: "q4" },
      { quant: "Q4_K", note: "6GB급 그래픽카드의 균형 구성", minVramGB: 6, recVramGB: 8, diffusion: hf("leejet/Z-Image-Turbo-GGUF", "z_image_turbo-Q4_K.gguf", 3864250304, "14b375ab4f226bc5378f68f37e899ef3c2242b8541e61e2bc1aff40976086fbd", "z-image-turbo"), textEncoder: "q4" },
      { quant: "Q6_K", note: "원본에 가까운 품질, 8GB급 그래픽카드", minVramGB: 8, recVramGB: 10, diffusion: hf("leejet/Z-Image-Turbo-GGUF", "z_image_turbo-Q6_K.gguf", 5263239104, "319f627beac8059b7546f36a7b4d5097b7f4ee6a1fc37585d0f75ca1d12d01af", "z-image-turbo"), textEncoder: "q4" },
      { quant: "Q8_0", note: "원본과 거의 같은 품질, 10GB급 그래픽카드", minVramGB: 8, recVramGB: 10, diffusion: hf("leejet/Z-Image-Turbo-GGUF", "z_image_turbo-Q8_0.gguf", 6577440704, "df1c5baa86d1398c979495a6072dbcee79444fdb884a2445582ba0769c44e9a1", "z-image-turbo"), textEncoder: "q8" },
      // 16GB에도 들어가지만 Q8_0과 품질이 같고 받는 크기가 두 배라 18GB부터 추천(원본 주석)
      { quant: "BF16", note: "줄이지 않은 원본, 16GB 이상 그래픽카드", minVramGB: 13, recVramGB: 18, diffusion: hf("Comfy-Org/z_image_turbo", "split_files/diffusion_models/z_image_turbo_bf16.safetensors", 12309866400, "2407613050b809ffdff18a4ac99af83ea6b95443ecebdf80e064a79c825574a6", "z-image-turbo"), textEncoder: "bf16" },
    ],
  },
  {
    id: "flux2-klein-4b",
    name: "FLUX.2 klein 4B",
    vendor: "Black Forest Labs",
    license: "Apache-2.0",
    parameters: "4B",
    description: "가장 빠른 모델입니다. 4단계로 그려 낮은 사양에서도 기다림이 짧습니다.",
    kind: "diffusion-llm",
    steps: 4,
    cfgScale: 1,
    vae: hf("Comfy-Org/flux2-klein-4B", "split_files/vae/flux2-vae.safetensors", 336211292, "868fe7b343cc8f3a19dbcfcafbc3d5f888802be3f89bd81b65b3621a066ce8f3", "flux2-klein-4b"),
    variants: [
      { quant: "Q4_0", note: "4GB급 그래픽카드용 가장 작은 구성", minVramGB: 4, recVramGB: 6, diffusion: hf("leejet/FLUX.2-klein-4B-GGUF", "flux-2-klein-4b-Q4_0.gguf", 2460378560, "d1023499ef3f2f82ff7c50e6778495195c1b6cc34835741778868428111f9ff4", "flux2-klein-4b"), textEncoder: "q4" },
      { quant: "Q8_0", note: "원본과 거의 같은 품질, 8GB급 그래픽카드", minVramGB: 6, recVramGB: 8, diffusion: hf("leejet/FLUX.2-klein-4B-GGUF", "flux-2-klein-4b-Q8_0.gguf", 4300629440, "0bba6951258ec8f92d51114a8fa13e66828297bfff58a738f52729b3ef66fa28", "flux2-klein-4b"), textEncoder: "q8" },
      { quant: "BF16", note: "줄이지 않은 원본, 12GB 이상 그래픽카드", minVramGB: 10, recVramGB: 12, diffusion: hf("Comfy-Org/flux2-klein-4B", "split_files/diffusion_models/flux-2-klein-4b.safetensors", 7751105712, "ec3d4e733a771f61c052fb4856c48b336c55eaf2c65487c2a1faeb9bbda7a343", "flux2-klein-4b"), textEncoder: "bf16" },
    ],
  },
];
/**
 * 엔진 0.9.2 후보(ENGINE-IMAGE-MODEL-FAMILY-CONTRACT) — 모델 계열 데이터 규칙.
 *  kind: "diffusion-llm" = 본체 --diffusion-model + --vae + 글 이해 모델 --llm(기존 Z-Image·FLUX.2, 인자 바이트 단위 불변)
 *        "unet-ckpt"     = 전체 체크포인트 -m + --vae(SDXL 계열). 글 인코더는 체크포인트 안
 *        (예약) "t5"     = --diffusion-model + --vae + --t5xxl(Chroma·PixArt) — Codex-test 후보 데이터셋 뒤 추가
 *  tier: 없음 = 기존 계열(모든 화면) · 2 = 새 계열(기능 「image-families」를 확인하고 ?families=all로 묻는 화면에만)
 *  sampler·scheduler: 비우면 넘기지 않는다(엔진 기본) · sizes: 비우면 IMAGE_SIZES 전부
 *  use: "commercial" | "personal"(비상업 가중치 — 개인용 표시)
 */
export const IMAGE_FAMILIES_V2 = [
  {
    id: "sdxl-lightning-4step",
    name: "SDXL-Lightning 4-step",
    vendor: "ByteDance",
    license: "CreativeML Open RAIL++-M(사용 제한 적용)",
    use: "commercial",
    parameters: "2.6B",
    description: "SDXL을 4단계로 줄인 빠른 범용 모델입니다. 1024×1024 정사각형으로 그립니다.",
    tier: 2,
    kind: "unet-ckpt",
    steps: 4,
    cfgScale: 1,
    sampler: "euler",
    scheduler: "sgm_uniform",
    sizes: [{ width: 1024, height: 1024 }],
    vae: hf("madebyollin/sdxl-vae-fp16-fix", "sdxl_vae.safetensors", 334641162, "235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1", "sdxl-lightning-4step", "207b116dae70ace3637169f1ddd2434b91b3a8cd"),
    variants: [
      { quant: "FP16", note: "공식 전체 체크포인트(줄이지 않은 판), 8GB 이상 그래픽카드", minVramGB: 8, recVramGB: 12, checkpoint: hf("ByteDance/SDXL-Lightning", "sdxl_lightning_4step.safetensors", 6938040682, "e0d996ee0013e79d9d3561f50fcafb9a17e3ff07b780358e3b66d67932c4d490", "sdxl-lightning-4step", "c9a24f48e1c025556787b0c58dd67a091ece2e44") },
    ],
  },
  // 같은 unet-ckpt 규칙의 데이터 추가 후보(2026-11-28 Master msg_21945c1186bf) — VAE는 아직 계열마다 자기 폴더(공용 VAE는 별도 설계)
  {
    id: "realvisxl-v5",
    name: "RealVisXL V5.0",
    vendor: "SG161222",
    license: "CreativeML Open RAIL++-M(사용 제한 적용)",
    use: "commercial",
    parameters: "2.6B",
    description: "사진처럼 사실적인 인물·풍경에 강한 SDXL 모델입니다. 50단계로 정성껏 그려 시간이 더 걸립니다. 1024×1024 정사각형으로 그립니다.",
    tier: 2,
    kind: "unet-ckpt",
    steps: 50,
    cfgScale: 5,
    sampler: "dpm++2m",
    scheduler: "karras",
    sizes: [{ width: 1024, height: 1024 }],
    vae: hf("madebyollin/sdxl-vae-fp16-fix", "sdxl_vae.safetensors", 334641162, "235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1", "realvisxl-v5", "207b116dae70ace3637169f1ddd2434b91b3a8cd"),
    variants: [
      { quant: "FP16", note: "공식 fp16 전체 체크포인트, 8GB 이상 그래픽카드", minVramGB: 8, recVramGB: 12, checkpoint: hf("SG161222/RealVisXL_V5.0", "RealVisXL_V5.0_fp16.safetensors", 6938065488, "6a35a7855770ae9820a3c931d4964c3817b6d9e3c6f9c4dabb5b3a94e5643b80", "realvisxl-v5", "ac93e0dda1f6d448cae19bbfab8c5e720a5e48bc") },
    ],
  },
  {
    id: "animagine-xl4",
    name: "Animagine XL 4.0",
    vendor: "Cagliostro Research Lab",
    license: "CreativeML Open RAIL++-M(사용 제한 적용)",
    use: "commercial",
    parameters: "2.6B",
    description: "애니메이션·일러스트 그림체에 맞춘 SDXL 모델입니다. 태그처럼 짧은 단어를 쉼표로 이어 쓰면 잘 그립니다. 1024×1024 정사각형으로 그립니다.",
    tier: 2,
    kind: "unet-ckpt",
    steps: 28,
    cfgScale: 5,
    sampler: "euler_a",
    sizes: [{ width: 1024, height: 1024 }],
    vae: hf("madebyollin/sdxl-vae-fp16-fix", "sdxl_vae.safetensors", 334641162, "235745af8d86bf4a4c1b5b4f529868b37019a10f7c0b2e79ad0abca3a22bc6e1", "animagine-xl4", "207b116dae70ace3637169f1ddd2434b91b3a8cd"),
    variants: [
      { quant: "FP16", note: "공식 전체 체크포인트, 8GB 이상 그래픽카드", minVramGB: 8, recVramGB: 12, checkpoint: hf("cagliostrolab/animagine-xl-4.0", "animagine-xl-4.0.safetensors", 6938434056, "1d5b43ff75b6ab598502d4c779d2fbfa3dceca51c60c3b609640a60772333916", "animagine-xl4", "2b7c1b397761bf5bd3cc42e5b39ec99314a75a96") },
    ],
  },
];
/** 모든 계열(기존 + 새) — 판 목록·찾기·설치·그리기는 전부 이것을 본다 */
export const ALL_IMAGE_FAMILIES = [...IMAGE_FAMILIES, ...IMAGE_FAMILIES_V2];
export const isLegacyFamilyId = (id) => IMAGE_FAMILIES.some((f) => f.id === id);
/** 그림 작업 저장용 — 새 계열 작업은 옛 엔진(0.9.1 이하)이 대기열을 닫지 않게 variantId 대신 variantKey·promptV2에 담고, prompt에는
 *  ASCII가 하나도 없는 안내문을 둔다(옛 엔진 cleanArtPrompt가 그 작업만 「영어 3단어」 오류로 실패시키고 다른 작업은 계속). */
export const V2_PROMPT_PLACEHOLDER = "새 엔진에서만 그릴 수 있는 그림 모델 작업입니다";
/** 비교 생성(받아 둔 구성만) 작업도 같은 방식으로 저장한다 — 0.9.1로 되돌리면 그 작업만 「영어 3단어」로 실패해 다운로드가 다시 시작되지 않는다 */
export const INSTALLED_ONLY_FEATURE = "image-installed-only";

const GB = 1024 ** 3;
export const variantId = (family, variant) => `${family.id}:${variant.quant.toLowerCase()}`;

/** 판마다 필요한 파일(그림 모델·VAE·공용 글 이해 모델) */
export function imageVariants() {
  return ALL_IMAGE_FAMILIES.flatMap((family) =>
    family.variants.map((v) => {
      const ckpt = family.kind === "unet-ckpt";
      const files = ckpt ? [v.checkpoint, family.vae] : [v.diffusion, family.vae, TEXT_ENCODERS[v.textEncoder]];
      return {
        id: variantId(family, v),
        family: family.id,
        familyName: family.name,
        quant: v.quant,
        note: v.note,
        minVramGB: v.minVramGB,
        recVramGB: v.recVramGB,
        steps: family.steps,
        cfgScale: family.cfgScale,
        kind: family.kind,
        ...(family.tier ? { tier: family.tier } : {}),
        ...(family.sampler ? { sampler: family.sampler } : {}),
        ...(family.scheduler ? { scheduler: family.scheduler } : {}),
        ...(family.sizes ? { sizes: family.sizes } : {}),
        files,
        modelBytes: files.reduce((s, f) => s + f.bytes, 0),
        weightsGB: (ckpt ? v.checkpoint.bytes : v.diffusion.bytes + TEXT_ENCODERS[v.textEncoder].bytes) / GB,
      };
    })
  );
}
export const findImageVariant = (id) => imageVariants().find((v) => v.id === id) || null;
/** 기존 화면용 상태 — 새 계열(tier 2)을 빼서 0.9.1까지와 같은 목록(계열·설치·기본·추천)으로 */
export function legacyImageState(st) {
  if (!st || typeof st !== "object") return st;
  // 있는 칸만 거른다 — 없던 칸을 새로 만들지 않아 기존 응답 모양(키 집합)이 0.9.1과 같다
  const keep = (id) => typeof id === "string" && isLegacyFamilyId(id.split(":")[0]);
  const out = { ...st };
  if (Array.isArray(st.families)) out.families = st.families.filter((f) => isLegacyFamilyId(f?.id));
  if (Array.isArray(st.installed)) out.installed = st.installed.filter(keep);
  if (typeof st.defaultId === "string" && !keep(st.defaultId)) out.defaultId = null;
  if (typeof st.recommendedId === "string" && !keep(st.recommendedId)) out.recommendedId = null;
  return out;
}
/** 계열 크기 제한까지 본 실행 크기 — 제한이 있으면 그 목록 안이어야(아니면 null) */
export function variantRenderSize(v, task) {
  const sz = imageRenderSize(task);
  if (!v?.sizes) return sz;
  const sized = task?.width !== undefined || task?.height !== undefined;
  if (!sized) return { ...v.sizes[0] };
  return v.sizes.some((s) => s.width === sz.width && s.height === sz.height) ? sz : null;
}
/** sd-cli 인자 — kind별. diffusion-llm은 0.9.1과 바이트 단위로 같은 배열 */
export function renderArgs(v, { prompt, size, seed, out }) {
  const tail = ["--cfg-scale", String(v.cfgScale), "--steps", String(v.steps), "-W", String(size.width), "-H", String(size.height), "--offload-to-cpu", "--diffusion-fa", "-s", String(seed), "-o", out];
  const rel = v.files.map((f) => `${f.folder}/${f.filename}`);
  if (v.kind === "unet-ckpt") {
    const [ckpt, vae] = rel;
    return ["-m", ckpt, "--vae", vae, "-p", prompt, ...(v.sampler ? ["--sampling-method", v.sampler] : []), ...(v.scheduler ? ["--scheduler", v.scheduler] : []), ...tail];
  }
  const [diffusion, vae, llm] = rel;
  return ["--diffusion-model", diffusion, "--vae", vae, "--llm", llm, "-p", prompt, ...tail];
}

const num = (v) => {
  const p = parseFloat(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(p) ? p : 0;
};
/** 이 PC용 실행 파일(없으면 이유) — system { platform, arch, gpu, gpuVendor, vramGb } */
export function imageEngineBuild(system = {}) {
  const platform = system.platform || process.platform;
  const arch = system.arch || process.arch;
  const vendor = `${system.gpuVendor || ""} ${system.gpu || ""}`.toLowerCase();
  if (platform === "darwin") return arch === "arm64" ? { id: "mac-metal", ...IMAGE_ENGINE_BUILDS["mac-metal"] } : { id: null, reason: "Intel 맥용 그림 엔진 실행 파일은 없습니다." };
  if (platform !== "win32") return { id: null, reason: "지금 운영체제는 지원하지 않습니다." };
  if (arch !== "x64") return { id: null, reason: "윈도우 x64에서만 그림 엔진 실행 파일이 있습니다." };
  if (/nvidia/.test(vendor)) return { id: "win-cuda12", ...IMAGE_ENGINE_BUILDS["win-cuda12"] };
  if (/amd|radeon|\barc\b|intel\(r\) arc|iris xe/.test(vendor)) return { id: "win-vulkan", ...IMAGE_ENGINE_BUILDS["win-vulkan"] };
  return { id: "win-cpu", ...IMAGE_ENGINE_BUILDS["win-cpu"] };
}
/** 쓸 수 있는 그래픽 메모리·시스템 메모리·남은 공간(GB). 애플 실리콘은 한 메모리를 함께 쓴다. */
export function imageHardware(system = {}) {
  const ram = num(system.ramGb);
  const disk = num(system.freeGb);
  const build = imageEngineBuild(system);
  if (build.id === "mac-metal") return { build, gpuGB: ram * 0.65, ramGB: ram, diskGB: disk, shared: true };
  // AMD·Intel은 그래픽 메모리를 알 수 없는 경우가 많아 4GB로 보고 그렇게 알린다(원본)
  const reported = build.id === "win-cpu" ? 0 : num(system.vramGb);
  const unknownVram = build.id === "win-vulkan" && !reported;
  return { build, gpuGB: unknownVram ? 4 : reported, ramGB: ram, diskGB: disk, shared: false, unknownVram };
}

/**
 * 판마다 상태 — recommended | available | slow(메모리 사이를 오가며 느리게) | unavailable(이유). 가족마다 낮은 사양부터.
 * installed: 받아 둔 판 id, engineInstalled: 실행 파일 있음, presentFiles: 이미 있는 모델 파일 `폴더/이름`
 */
export function localImageChoices(system = {}, { installed = [], engineInstalled = false, presentFiles = [] } = {}) {
  const hw = imageHardware(system);
  const { build } = hw;
  const present = new Set(presentFiles);
  const engineBytes = build.id && !engineInstalled ? build.assets.reduce((s, a) => s + a.bytes, 0) : 0;
  const rows = imageVariants().map((v) => {
    const needBytes = engineBytes + v.files.filter((f) => !present.has(`${f.folder}/${f.filename}`)).reduce((s, f) => s + f.bytes, 0);
    const needGB = needBytes / GB;
    const isInstalled = installed.includes(v.id);
    let status = "available";
    let reason = "";
    if (!build.id) (status = "unavailable"), (reason = build.reason);
    else if (!isInstalled && hw.diskGB && hw.diskGB < needGB * 1.1 + 1) (status = "unavailable"), (reason = `저장 공간이 부족합니다. ${needGB.toFixed(1)}GB가 필요한데 ${hw.diskGB.toFixed(0)}GB 남았습니다.`);
    else if (hw.shared ? hw.ramGB * 0.75 < v.weightsGB * 1.2 : hw.gpuGB + hw.ramGB * 0.6 < v.weightsGB * 1.2) (status = "unavailable"), (reason = `메모리가 부족합니다. 그래픽 메모리와 시스템 메모리를 합쳐도 모델(${v.weightsGB.toFixed(1)}GB)을 올릴 수 없습니다.`);
    else if (build.id === "win-cpu") (status = "slow"), (reason = "그래픽카드 가속 없이 CPU로 그려 한 장에 몇 분 이상 걸릴 수 있습니다.");
    else if (hw.gpuGB < v.minVramGB) (status = "slow"), (reason = hw.unknownVram ? `그래픽 메모리 크기를 알 수 없어 4GB로 보았습니다. 권장 최소 ${v.minVramGB}GB보다 작으면 느리게 그립니다.` : `그래픽 메모리(${hw.gpuGB.toFixed(0)}GB)가 권장 최소 ${v.minVramGB}GB보다 작아 일부를 시스템 메모리로 옮기며 느리게 그립니다.`);
    // 0.7.8: 최소는 넘지만 권장보다 작으면 메모리가 모자라 실패할 수 있다(마스터PC 16GB · Z-Image BF16 「sampling failed」, 2026-11-09)
    let tight = false;
    if (status === "available" && !hw.shared && build.id !== "win-cpu" && hw.gpuGB < v.recVramGB) {
      tight = true;
      reason = `그래픽 메모리(${hw.gpuGB.toFixed(0)}GB)가 권장 ${v.recVramGB}GB보다 작아 메모리가 모자라 실패할 수 있습니다. 실패하면 한 단계 작은 판을 골라 주세요.`;
    }
    const { files, ...rest } = v;
    return { ...rest, status, reason, tight, installed: isInstalled, downloadBytes: isInstalled ? 0 : needBytes };
  });
  // 추천: 가족마다 권장 그래픽 메모리가 맞는 가장 높은 판, 전체는 Z-Image 먼저(원본)
  const pick = (fam) => [...rows].filter((r) => r.family === fam && r.status === "available" && hw.gpuGB >= r.recVramGB).pop() || rows.find((r) => r.family === fam && r.status === "available");
  const recommended = pick("z-image-turbo") || pick("flux2-klein-4b") || rows.find((r) => r.status === "slow" && isLegacyFamilyId(r.family)) || null;
  for (const f of IMAGE_FAMILIES) {
    const best = pick(f.id);
    if (best) best.familyRecommended = true;
  }
  if (recommended) recommended.recommended = true;
  return {
    build: build.id ? { id: build.id, label: build.label } : null,
    reason: build.id ? "" : build.reason,
    hardware: { gpuGB: Math.round(hw.gpuGB * 10) / 10, ramGB: Math.round(hw.ramGB), diskGB: Math.round(hw.diskGB), shared: hw.shared, unknownVram: !!hw.unknownVram },
    recommendedId: recommended?.id || null,
    families: ALL_IMAGE_FAMILIES.map((f) => ({ id: f.id, name: f.name, vendor: f.vendor, license: f.license, parameters: f.parameters, description: f.description, ...(f.tier ? { tier: f.tier, kind: f.kind, use: f.use, ...(f.sizes ? { sizes: f.sizes } : {}) } : {}), variants: rows.filter((r) => r.family === f.id) })),
  };
}

/** 그림 엔진 실패 문장 — 그래픽 메모리 부족이면 한국어로 이유와 해결(0.7.8), 아니면 마지막 두 줄 */
// 2026-11-09: 새 sd-cli는 「cannot make enough memory available … need 512.00 MB device … available 431.62 MB」·「failed during allocated capacity check」로 알린다(마스터PC 16GB · BF16)
const OOM_RE = /out of memory|cudaMalloc failed|failed to allocate|ErrorOutOfDeviceMemory|alloc_buffer.*failed|not enough memory|cannot make enough memory available|allocated capacity check/i;
export const isImageOom = (tail) => OOM_RE.test(String(tail || ""));

/** 메모리 부족으로 실패하면 다시 그릴 판 — 같은 가족에서 받아 둔 바로 아래 판(0.7.9, 없으면 null) */
export function smallerImageVariant(id, installed = []) {
  const v = findImageVariant(id);
  if (!v) return null;
  const fam = imageVariants().filter((x) => x.family === v.family);
  return fam.slice(0, fam.findIndex((x) => x.id === id)).reverse().find((x) => installed.includes(x.id)) || null;
}

/**
 * 그릴 판 — 작업이 고른 판 → 기본으로 정한 판 → 받아 둔 판 중 추천 판 → 받아 둔 판 중 「메모리 빠듯」 아닌 판 → 받아 둔 첫 판 → 추천 판.
 * 0.7.9: 권장보다 메모리가 작은 PC에서 받아 둔 BF16이 맨 앞이라 먼저 골라져 실패하던 것(마스터PC 16GB, 2026-11-09). 사이트 pickLocalArtVariant와 같은 규칙.
 */
export function pickImageVariant(requested, st = {}) {
  if (requested) return requested;
  if (st.defaultId) return st.defaultId;
  const installed = (st.installed || []).filter((id) => isLegacyFamilyId(String(id).split(":")[0]));
  const rows = (st.families || []).flatMap((f) => f.variants || []);
  if (st.recommendedId && installed.includes(st.recommendedId)) return st.recommendedId;
  return installed.find((id) => { const r = rows.find((x) => x.id === id); return r && r.status === "available" && !r.tight; }) || installed[0] || st.recommendedId;
}

export function imageFailMessage(code, tail, quant = "") {
  const oom = isImageOom(tail);
  const m = tail.match(/need ([\d.]+) MB device.*?available ([\d.]+) MB/i);
  const short = m ? ` 한 단계에 ${Math.round(+m[1])}MB가 필요했는데 ${Math.round(+m[2])}MB만 남아 있었습니다.` : "";
  if (oom) return `그래픽 메모리가 모자라 그리지 못했습니다(코드 ${code}).${short} ${quant ? `지금 판(${quant})보다 ` : ""}한 단계 작은 판(예: Q8_0)을 고르거나, 그래픽 메모리를 쓰는 다른 프로그램을 닫고 다시 그려 주세요.`;
  return `그림 엔진이 실패했습니다(코드 ${code}). ${tail.split(/\r?\n/).filter(Boolean).slice(-2).join(" ")}`.trim();
}

/** 그릴 수 있는 크기(IMG-P1 PR-A) — 이 목록 밖은 접수에서 거절한다. 첫 값이 기본(기존 앨범 그림·이미지 자동화) */
export const IMAGE_SIZES = Object.freeze([
  Object.freeze({ width: 1024, height: 1024 }),
  Object.freeze({ width: 1280, height: 720 }),
  Object.freeze({ width: 720, height: 1280 }),
]);
/** 허용 크기인지 */
export const isImageSize = (width, height) => IMAGE_SIZES.some((s) => s.width === width && s.height === height);
/** 실행에 쓸 크기 — task에 허용 크기가 있으면 그 값, 없거나 목록 밖이면 기본 1024×1024(값을 안 보내는 기존 호출은 예전과 같은 인자) */
export function imageRenderSize(task) {
  const w = task?.width;
  const h = task?.height;
  return Number.isInteger(w) && Number.isInteger(h) && isImageSize(w, h) ? { width: w, height: h } : { width: 1024, height: 1024 };
}

const SCOPED_REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;
/**
 * 새 그림 사이트 범위 대기열(queue-scoped.json)에 저장된 작업 항목의 형식(IMG-P1 PR-A) — 연결 문이 접수할 때 만드는 모양 그대로.
 * 출처(site)·범위(scope)·접수 번호·내용 요약·그림 작업 내용(task)이 빠지거나 틀린 기록은 실행하면 안 된다
 * (범위 없는 작업은 누구 것도 아니게 되고, task 없는 작업은 실행에서 실패한다). 대기열을 읽을 때 validate로 넘긴다.
 */
export function isScopedArtJob(j) {
  const str = (v) => typeof v === "string" && v.length > 0;
  if (!j || j.kind !== "art" || !str(j.title) || !str(j.site) || !str(j.scope)) return false;
  if (!/^https?:\/\/[^/\s]+$/.test(j.site)) return false;
  if (!str(j.clientRequestId) || !SCOPED_REQUEST_ID.test(j.clientRequestId) || !str(j.digest) || !/^[0-9a-f]{64}$/.test(j.digest)) return false;
  if (!j.track || typeof j.track !== "object" || !str(j.track.id)) return false;
  const t = j.task;
  if (!t || typeof t !== "object" || Array.isArray(t) || !str(t.prompt)) return false;
  // 0.9.2: 모르는 판 id는 형식만 본다(대기열 전체를 닫지 않음 — 그 작업만 실행 때 「엔진에 없는 그림 모델」로 실패)
  if (t.variantId !== undefined && !(str(t.variantId) && /^[A-Za-z0-9_.:-]{1,80}$/.test(t.variantId))) return false;
  if (t.variantKey !== undefined && !(str(t.variantKey) && /^[A-Za-z0-9_.:-]{1,80}$/.test(t.variantKey))) return false;
  if (t.promptV2 !== undefined && !str(t.promptV2)) return false;
  if (t.installedOnly !== undefined && t.installedOnly !== true) return false;
  const sized = t.width !== undefined || t.height !== undefined;
  if (sized && !(Number.isInteger(t.width) && Number.isInteger(t.height) && isImageSize(t.width, t.height))) return false;
  if (t.seed !== undefined && !(Number.isInteger(t.seed) && t.seed >= 0 && t.seed <= 2147483647)) return false;
  return true;
}

/** PNG 머리·크기 확인(원본 validatePng 대신 간단히) */
export function checkPng(buf) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!buf || buf.length < 33 || !sig.every((b, i) => buf[i] === b) || buf.toString("ascii", 12, 16) !== "IHDR") throw new Error("그림 엔진이 만든 파일이 PNG가 아닙니다.");
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  if (!w || !h || w > 4096 || h > 4096) throw new Error("그림 크기가 올바르지 않습니다.");
  return { width: w, height: h };
}

/** 영어 설명문을 엔진이 읽을 수 있게 — 윈도우 sd-cli는 인자를 ANSI로 읽어 ASCII만 남긴다(원본 cleanArtPrompt) */
export const ART_PROMPT_LIMIT = 900;
/**
 * 900자 넘는 설명문 자르기(2026-11-25 FMS-ENGINE-ART-PROMPT-CUT, Master msg_774c443ba3df) — 예전 정규식 /[,;\s][^,;]*$/는
 * 쉼표·세미콜론이 없으면 첫 띄어쓰기 뒤를 전부 지워 한 단어만 남겼다. 뒤쪽 40% 안의 마지막 쉼표·세미콜론(앞까지)·마침표(포함)에서,
 * 없으면 마지막 띄어쓰기에서(900번째 글자 다음이 띄어쓰기면 그대로), 띄어쓰기도 없으면 900자 그대로 자른다.
 */
function cutArtPrompt(v) {
  if (v.length <= ART_PROMPT_LIMIT) return v;
  const cut = v.slice(0, ART_PROMPT_LIMIT);
  const floor = Math.floor(ART_PROMPT_LIMIT * 0.6);
  const clause = Math.max(cut.lastIndexOf(","), cut.lastIndexOf(";"));
  const period = cut.lastIndexOf(".");
  if (period >= floor && period > clause) return cut.slice(0, period + 1).trim();
  if (clause >= floor) return cut.slice(0, clause).trim();
  if (v[ART_PROMPT_LIMIT] === " ") return cut.trim();
  const space = cut.lastIndexOf(" ");
  return (space > 0 ? cut.slice(0, space) : cut).trim();
}
export function cleanArtPrompt(text) {
  let v = String(text || "")
    .replace(/```[a-z]*\n?|```/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(prompt|image prompt)\s*:\s*/i, "")
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .trim();
  v = v.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").normalize("NFKD").replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, " ").trim();
  v = cutArtPrompt(v);
  if (v.split(" ").length < 3) throw new Error("그림 설명을 영어로 3단어 이상 적어 주세요(내 PC 그림 모델은 영어만 읽습니다).");
  return v;
}

const exists = (f) => stat(f).then((s) => s.isFile(), () => false);
const tarExe = () => (process.platform === "win32" ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe") : "/usr/bin/tar");

/**
 * 그림 모델 폴더(0.7.1): 엔진이 켤 때 정한 독립 폴더(settleImageDir, 기본 AIMasterImageModels) 또는 회원이 고른 폴더 안 「ImageModels」(getCustomDir, 0.7.1은 「AIMaster-ImageModels」). 둘 다 없을 때만 모델 저장 폴더 안 engines/image-sdcpp.
 * @param {{ dataDir: () => string, getCustomDir?: () => string, getSystem: () => Promise<object>, log?: (s:string)=>void, spawnImpl?: typeof spawn }} p
 */
export const IMAGE_DIR_NAME = "ImageModels"; // 0.7.2: 「AIMaster-ImageModels」 → 「ImageModels」(주인님 2026-11-07 「그냥 ImageModels 로 바꿔줘」). 이미 옮긴 폴더는 설정에 전체 경로가 있어 그대로 쓴다

/**
 * 그림 모델 기본 폴더(2026-11-06 주인님 「이미지 모델은 나중에 이미지 자동화에서 사용할 수 있으니 따로 폴더를 관리」) —
 * 음악 모델 폴더 밖의 독립 폴더. 음악 모델 폴더를 다른 드라이브로 옮겨 둔 PC면 그 드라이브의 \AIMaster\ImageModels, 아니면 %LOCALAPPDATA%\AIMaster\ImageModels.
 * 처음 한 번 정해 설정(imageDir)에 고정한다 — 나중에 음악 모델 폴더를 옮겨도 따라가지 않는다.
 */
export function defaultImageDir({ modelsDir = "", localAppData = process.env.LOCALAPPDATA || "", fallback = "" } = {}) {
  if (modelsDir) return path.join(path.parse(path.resolve(modelsDir)).root, "AIMaster", "ImageModels");
  return path.join(localAppData || fallback, "AIMaster", "ImageModels");
}

/** 엔진 0.7.0 기록은 실행 파일을 전체 경로로 적었다 — 새 폴더(root) 기준 상대 경로로 바꿔 옮긴 뒤에도 다시 받지 않게 */
export async function relativizeReceipt(root, oldRoot) {
  const rf = path.join(root, "install-state.json");
  const r = await readFile(rf, "utf8").then(JSON.parse, () => null);
  if (r?.engine?.executable && !r.engine.exeRel && isInside(r.engine.executable, oldRoot)) {
    const { executable, ...engine } = r.engine;
    await writeFile(rf, JSON.stringify({ ...r, engine: { ...engine, exeRel: path.relative(oldRoot, executable) } }, null, 1));
  }
}

/**
 * 엔진을 켤 때 한 번 — 그림 모델 폴더가 정해져 있지 않으면 기본 폴더로 정하고, 예전 자리(모델 저장 폴더 안 engines/image-sdcpp)에 받아 둔 것이 있으면
 * 같은 드라이브일 때만 옮긴다(이름 바꾸기라 바로 끝남). 드라이브가 다르거나 실패하면 예전 자리를 그대로 쓴다(회원이 화면에서 옮길 수 있음).
 * @returns {Promise<{ dir: string, moved: boolean, kept: boolean }>}
 */
export async function settleImageDir({ current, legacy, target, save, log = () => {} }) {
  if (current) return { dir: current, moved: false, kept: false };
  const hasLegacy = await stat(legacy).then((s) => s.isDirectory(), () => false);
  const hasTarget = await stat(target).then(() => true, () => false);
  if (hasLegacy && !hasTarget) {
    try {
      await mkdir(path.dirname(target), { recursive: true });
      await rename(legacy, target);
      await relativizeReceipt(target, legacy);
      await save(target);
      log(`🖼 그림 모델을 독립 폴더로 옮겼습니다: ${legacy} → ${target}`);
      return { dir: target, moved: true, kept: false };
    } catch (e) {
      log(`🖼 그림 모델은 예전 자리를 그대로 씁니다(${legacy}) — 「내 PC 엔진」 화면에서 다른 폴더로 옮길 수 있습니다. ${e instanceof Error ? e.message : e}`);
      return { dir: "", moved: false, kept: true };
    }
  }
  try {
    await mkdir(target, { recursive: true });
    await save(target);
    return { dir: target, moved: false, kept: false };
  } catch (e) {
    log(`🖼 그림 모델 기본 폴더를 만들지 못해 모델 저장 폴더 안을 씁니다. ${e instanceof Error ? e.message : e}`);
    return { dir: "", moved: false, kept: false };
  }
}
export function createImageArt({ dataDir, getCustomDir = () => "", getSystem, log = () => {}, spawnImpl = spawn, execFileImpl = execFile, renameImpl = rename }) {
  const defaultRoot = () => path.join(dataDir(), "engines", "image-sdcpp");
  const paths = () => {
    const root = getCustomDir() || defaultRoot();
    // resultsScoped(IMG-P1 PR-A): 새 그림 사이트 범위의 결과는 기존 results와 나눠 둔다(이전 엔진·기존 사이트가 보지 않게)
    return { root, runtime: path.join(root, "runtime"), receipt: path.join(root, "install-state.json"), models: path.join(root, "models"), downloads: path.join(root, "downloads"), results: path.join(root, "results"), resultsScoped: path.join(root, "results-scoped") };
  };
  const modelFile = (f) => path.join(paths().models, f.folder, f.filename);
  const readReceipt = async () => {
    try {
      const d = JSON.parse(await readFile(paths().receipt, "utf8"));
      return d && typeof d === "object" ? d : {};
    } catch {
      return {};
    }
  };
  const writeReceipt = async (d) => {
    const f = paths().receipt;
    await mkdir(path.dirname(f), { recursive: true });
    const tmp = `${f}.${randomUUID()}.tmp`;
    await writeFile(tmp, JSON.stringify(d, null, 1));
    await rename(tmp, f);
  };

  const exeOf = (receipt) => (receipt.engine?.exeRel ? path.join(paths().root, receipt.engine.exeRel) : receipt.engine?.executable || "");

  /** 받아 둔 엔진·판(크기가 맞는 파일만, 확인값은 그릴 때 한 번) */
  async function inspect(system) {
    const receipt = await readReceipt();
    const build = imageEngineBuild(system);
    const exe = exeOf(receipt);
    const engineInstalled = !!(receipt.engine?.release === IMAGE_ENGINE_RELEASE && receipt.engine.build === build.id && exe && (await exists(exe)));
    const presentFiles = [];
    const installed = [];
    const seen = new Map();
    for (const v of imageVariants()) {
      let complete = true;
      for (const f of v.files) {
        const key = `${f.folder}/${f.filename}`;
        if (!seen.has(key)) {
          const ok = await stat(modelFile(f)).then((s) => s.size === f.bytes, () => false);
          seen.set(key, ok);
          if (ok) presentFiles.push(key);
        }
        if (!seen.get(key)) complete = false;
      }
      if (complete && engineInstalled && receipt.variants?.includes(v.id)) installed.push(v.id);
    }
    return { engineInstalled, installed, presentFiles, receipt };
  }

  async function state() {
    const system = await getSystem();
    const s = await inspect(system);
    return {
      ...localImageChoices(system, s),
      engineInstalled: s.engineInstalled,
      installed: s.installed,
      defaultId: s.receipt.defaultId || null,
      dir: paths().root,
      isDefault: !getCustomDir(),
      moving: moving ? { ...moving } : null,
      moveError,
    };
  }

  async function findExecutable(dir) {
    const names = process.platform === "win32" ? ["sd-cli.exe", "sd.exe"] : ["sd-cli", "sd"];
    const q = [dir];
    while (q.length) {
      const cur = q.shift();
      for (const e of await readdir(cur, { withFileTypes: true })) {
        const full = path.join(cur, e.name);
        if (e.isDirectory()) q.push(full);
        else if (names.includes(e.name)) return full;
      }
    }
    return null;
  }

  /** sd-cli --help가 우리가 쓰는 옵션을 보여 주면 실행 파일·라이브러리가 이 PC에서 뜬다(원본) */
  function probe(exe) {
    const r = spawnSync(exe, ["--help"], { cwd: path.dirname(exe), timeout: 60000, windowsHide: true, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
    const out = `${r.stdout || ""}${r.stderr || ""}`;
    if (!/Usage:/.test(out) || !["--diffusion-model", "--llm", "--offload-to-cpu", "--diffusion-fa"].every((f) => out.includes(f))) throw new Error("그림 엔진을 실행하지 못했습니다. 그래픽 드라이버와 설치 상태를 확인해 주세요.");
  }

  /** 이 PC용 엔진(한 번)과 고른 판의 파일을 받는다. stage(글) */
  async function install(id, { signal, stage = () => {} } = {}) {
    const system = await getSystem();
    const s = await inspect(system);
    const row = localImageChoices(system, s).families.flatMap((f) => f.variants).find((r) => r.id === id);
    const v = findImageVariant(id);
    if (!row || !v) throw new Error("받을 그림 모델을 목록에서 골라 주세요.");
    if (row.status === "unavailable") throw new Error(row.reason || "이 PC에서는 쓸 수 없는 모델입니다.");
    const build = imageEngineBuild(system);
    const p = paths();
    const engineAssets = s.engineInstalled ? [] : build.assets;
    const files = v.files.filter((f) => !s.presentFiles.includes(`${f.folder}/${f.filename}`));
    const total = [...engineAssets, ...files].reduce((a, f) => a + f.bytes, 0) || 1;
    let done = 0;
    const show = (label) => (got) => stage(`${label} 받는 중 · ${(((done + got) / total) * 100).toFixed(0)}% (${((done + got) / GB).toFixed(1)} / ${(total / GB).toFixed(1)}GB)`);
    let engine = s.receipt.engine;
    if (engineAssets.length) {
      const target = path.join(p.runtime, IMAGE_ENGINE_RELEASE, build.id);
      await rm(target, { recursive: true, force: true });
      await mkdir(target, { recursive: true });
      for (const a of engineAssets) {
        const zip = path.join(p.downloads, a.filename);
        await downloadVerified(a, zip, { signal, onProgress: show("그림 엔진") });
        done += a.bytes;
        stage("그림 엔진 압축 푸는 중");
        const r = spawnSync(tarExe(), ["-xf", zip, "-C", target], { windowsHide: true });
        if (r.status !== 0) throw new Error(`압축을 풀지 못했습니다: ${a.filename}`);
        await rm(zip, { force: true });
      }
      const exe = await findExecutable(target);
      if (!exe) throw new Error("그림 엔진 실행 파일을 찾지 못했습니다. 다시 시도해 주세요.");
      stage("그림 엔진 실행 확인 중");
      probe(exe);
      engine = { release: IMAGE_ENGINE_RELEASE, build: build.id, exeRel: path.relative(p.root, exe), installedAt: new Date().toISOString() };
      // 모델 받기가 실패해도 엔진을 다시 받지 않게 바로 기록(원본)
      await writeReceipt({ ...(await readReceipt()), engine, variants: s.receipt.variants || [] });
      log(`🖼 그림 엔진 설치: ${build.label} ${IMAGE_ENGINE_RELEASE} → ${exe}`);
    }
    for (const f of files) {
      await downloadVerified(f, modelFile(f), { signal, onProgress: show(`${v.familyName} ${v.quant}`) });
      done += f.bytes;
    }
    const cur = await readReceipt();
    await writeReceipt({ ...cur, engine, variants: [...new Set([...(cur.variants || []), v.id])] });
    return v.id;
  }

  /** 받아 둔 판 지우기 — 다른 받아 둔 판이 같이 쓰는 파일(글 이해 모델·VAE)은 남긴다 */
  async function remove(id) {
    const v = findImageVariant(id);
    if (!v) return false;
    const r = await readReceipt();
    const left = (r.variants || []).filter((x) => x !== id);
    const keep = new Set(left.flatMap((x) => findImageVariant(x)?.files.map((f) => `${f.folder}/${f.filename}`) || []));
    for (const f of v.files) if (!keep.has(`${f.folder}/${f.filename}`)) await rm(modelFile(f), { force: true });
    await writeReceipt({ ...r, variants: left, defaultId: r.defaultId === id ? null : r.defaultId });
    return true;
  }

  async function setDefault(id) {
    if (!findImageVariant(id)) throw new Error("없는 그림 모델입니다.");
    // 새 계열은 기본 판으로 정하지 않는다 — 옛 엔진으로 되돌리면 모르는 기본 판 때문에 모든 그림이 실패하므로
    if (!isLegacyFamilyId(id.split(":")[0])) throw new Error("새 그림 모델은 기본 판으로 정할 수 없습니다. 그릴 때 직접 골라 주세요.");
    await writeReceipt({ ...(await readReceipt()), defaultId: id });
  }

  /** 하루 지난 결과 그림 정리 */
  async function sweep(dir = paths().results) {
    for (const n of await readdir(dir).catch(() => [])) {
      const f = path.join(dir, n);
      const s = await stat(f).catch(() => null);
      if (s && Date.now() - s.mtimeMs > 24 * 3600 * 1000) await rm(f, { force: true }).catch(() => {});
    }
  }

  /** 결과 PNG 경로 — scoped(새 그림 사이트 범위)면 results-scoped 폴더 */
  const resultFile = (jobId, scoped = false) => path.join(scoped ? paths().resultsScoped : paths().results, `${String(jobId).replace(/[^0-9a-f-]/gi, "")}.png`);

  /**
   * 대기열 작업 실행 — job.task { prompt(영어), variantId? }. 처음이면 엔진·모델을 받는다. 결과는 results/<작업 번호>.png
   * 엔진이 한글 경로에서 죽어(0xC0000409, 원본 실측) 모델 폴더 안에서 ASCII 상대 경로로 돌린다.
   */
  async function run(job, signal, stage, jobLog = () => {}) {
    try {
      return await runOnce(job, signal, stage, jobLog);
    } catch (e) {
      // 0.7.9: 메모리 부족이면 같은 가족의 받아 둔 한 단계 작은 판으로 한 번만 다시 그린다(마스터PC 16GB · BF16, 2026-11-09)
      if (!e?.oom || signal?.aborted) throw e;
      const next = smallerImageVariant(e.variantId, (await state()).installed);
      if (!next) throw e;
      const from = findImageVariant(e.variantId);
      log(`🖼 그래픽 메모리 부족 → ${next.familyName} ${next.quant}로 다시 그립니다`);
      jobLog(`\n# 그래픽 메모리 부족 — ${from.quant} 대신 ${next.quant}로 다시 그림\n`);
      stage(`메모리 부족 — ${next.quant}로 다시 그리는 중`);
      const r = await runOnce(job, signal, stage, jobLog, next.id);
      return { ...r, model: `${r.model} (메모리 부족으로 ${from.quant} 대신)`, fallbackFrom: from.id };
    }
  }

  async function runOnce(job, signal, stage, jobLog, forceId = "") {
    const prompt = cleanArtPrompt(job.task?.promptV2 ?? job.task?.prompt);
    const st = await state();
    const asked = job.task?.variantKey ?? job.task?.variantId;
    const id = forceId || pickImageVariant(asked, st);
    const v = findImageVariant(id);
    if (!v && asked && !forceId) throw new Error(`이 엔진에 없는 그림 모델입니다(${String(asked).slice(0, 80)}). 엔진을 최신으로 업데이트해 주세요.`);
    if (!v) throw new Error(st.reason || "이 PC에서 쓸 수 있는 그림 모델이 없습니다.");
    const size = variantRenderSize(v, job.task);
    if (!size) throw new Error("이 그림 모델이 그릴 수 없는 크기입니다.");
    // 0.9.2 비교 생성(installedOnly): 받아 둔 구성이 아니면 받지 않고 이 작업만 실패한다(자동 다운로드 없음, 다른 작업·단일 생성의 받기 경로는 그대로)
    if (job.task?.installedOnly === true && !st.installed.includes(id)) {
      throw new Error(`비교 생성은 이 PC에 받아 둔 모델로만 그립니다. ${v.familyName} ${v.quant}이(가) 받아 둔 상태가 아니라 그리지 않았습니다(받지 않음). 「💻 내 PC 엔진」에서 받은 뒤 다시 맡겨 주세요.`);
    }
    if (!st.installed.includes(id)) await install(id, { signal, stage });
    stage("그림 모델 확인 중");
    const verified = (await readReceipt()).verified || {};
    for (const f of v.files) {
      const file = modelFile(f);
      const s = await stat(file);
      const key = `${f.folder}/${f.filename}`;
      if (verified[key] === s.mtimeMs) continue;
      if ((await hashFile(file, signal)) !== f.sha256) {
        await rm(file, { force: true });
        throw new Error(`그림 모델 파일이 손상되어 지웠습니다(${f.filename}). 다시 그리면 새로 받습니다.`);
      }
      verified[key] = s.mtimeMs;
    }
    await writeReceipt({ ...(await readReceipt()), verified });
    const exe = exeOf(await readReceipt());
    const cpu = (await readReceipt()).engine.build === "win-cpu";
    const p = paths();
    const scratch = path.join(p.models, ".render");
    const name = `${randomUUID()}.png`;
    await mkdir(scratch, { recursive: true });
    const seed = Number.isInteger(job.task?.seed) ? job.task.seed : Math.floor(Math.random() * 2147483647);
    const scoped = !!job.site; // 새 그림 사이트 범위 작업이면 결과를 results-scoped에
    const args = renderArgs(v, { prompt, size, seed, out: `.render/${name}` });
    const quietMs = cpu ? 30 * 60000 : 5 * 60000; // 멈춘 실행이 그래픽카드를 붙잡지 않게(CPU는 단계가 느림)
    const started = Date.now();
    log(`🖼 내 PC 그림: ${v.familyName} ${v.quant} ${size.width}×${size.height}`);
    stage("그림 모델 불러오는 중");
    // 그래픽 메모리 최대 사용량(B-3) — NVIDIA 그래픽카드로 그릴 때만
    const vram = !cpu && String((await readReceipt()).engine?.build ?? "").includes("cuda") ? watchVram(execFileImpl) : null;
    await new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason);
      const child = spawnImpl(exe, args, { cwd: p.models, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PATH: `${path.dirname(exe)}${path.delimiter}${process.env.PATH || ""}` } });
      let tail = "";
      let hung = false;
      let quiet;
      const kill = () => {
        if (process.platform === "win32" && child.pid) spawn("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" }).on("error", () => child.kill());
        else child.kill("SIGKILL");
      };
      const watch = () => {
        clearTimeout(quiet);
        quiet = setTimeout(() => ((hung = true), kill()), quietMs);
      };
      watch();
      const onAbort = () => kill();
      signal?.addEventListener("abort", onAbort, { once: true });
      const read = (d) => {
        watch();
        const t = String(d);
        jobLog(t); // 0.7.8: 그림 엔진 출력 전부를 image-log.txt에(실패 안내가 가리키는 파일)
        tail = (tail + t).slice(-6000);
        for (const part of t.split(/[\r\n]+/)) {
          const m = /(\d+)\/(\d+)\s*-\s*[\d.]+\s*(?:s\/it|it\/s)/.exec(part);
          if (m) stage(`그림 그리는 중 ${m[1]}/${m[2]}`);
        }
      };
      child.stdout.on("data", read);
      child.stderr.on("data", read);
      child.on("error", (e) => (clearTimeout(quiet), signal?.removeEventListener("abort", onAbort), reject(e)));
      child.on("close", (code) => {
        clearTimeout(quiet);
        signal?.removeEventListener("abort", onAbort);
        if (signal?.aborted) return reject(signal.reason);
        if (hung) return reject(new Error(`그림 엔진이 ${quietMs / 60000}분 동안 응답하지 않아 멈췄습니다.`));
        if (code !== 0) {
          log(tail);
          return reject(Object.assign(new Error(imageFailMessage(code, tail, v.quant)), { oom: isImageOom(tail), variantId: id }));
        }
        resolve();
      });
    }).catch(async (e) => {
      await vram?.stop(); // 실패·취소 때도 측정을 멈춘다
      throw e;
    });
    const rendered = path.join(scratch, name);
    try {
      const buf = await readFile(rendered);
      const { width } = checkPng(buf);
      const outDir = scoped ? p.resultsScoped : p.results;
      await mkdir(outDir, { recursive: true });
      await sweep(outDir);
      await writeFile(resultFile(job.id, scoped), buf);
      const seconds = Math.round((Date.now() - started) / 100) / 10;
      const vramPeakGb = vram ? await vram.stop() : null;
      log(`🖼 내 PC 그림 완료: ${seconds}초 (${width}px)${vramPeakGb != null ? ` · 그래픽 메모리 최대 ${vramPeakGb}GB` : ""}`);
      return { variantId: id, model: `${v.familyName} ${v.quant}`, seconds, seed, ...(vramPeakGb != null ? { vramPeakGb } : {}) };
    } finally {
      void vram?.stop();
      await rm(rendered, { force: true }).catch(() => {});
    }
  }

  /**
   * 그림 모델 폴더 바꾸기(0.7.1) — 고른 폴더 안 「ImageModels」로(0.7.1은 「AIMaster-ImageModels」). move: 같은 파일시스템의 빈 목적지는 이름 변경, 나머지는 복사 후 원본 정리 / fresh: 예전 것을 지우고 다음에 그릴 때 새로 받음.
   * 바로 답하고 뒤에서 옮긴다(state().moving). forbid: 고르면 안 되는 폴더(모델 저장 폴더의 옮겨 다니는 항목 등).
   */
  let moving = null;
  let moveError = "";
  async function moveTo(target, mode, { saveDir, busy = () => false, forbid = [] }) {
    if (moving) throw new Error("이미 옮기는 중입니다.");
    if (busy()) throw new Error("그림을 그리는 중입니다. 끝난 뒤 바꿔 주세요.");
    if (mode !== "move" && mode !== "fresh") throw new Error("옮기기 방식이 올바르지 않습니다.");
    if (typeof target !== "string" || !target.trim() || !path.isAbsolute(target.trim())) throw new Error("폴더 경로가 올바르지 않습니다.");
    const from = paths().root;
    const to = path.join(path.resolve(target.trim()), IMAGE_DIR_NAME);
    if (path.resolve(from) === to) throw new Error("지금 쓰는 폴더와 같습니다.");
    if (isInside(to, from) || isInside(from, to)) throw new Error("지금 그림 모델 폴더 안쪽(또는 바깥쪽)은 고를 수 없습니다. 다른 폴더를 골라 주세요.");
    for (const f of forbid) if (isInside(to, f)) throw new Error("모델 저장 폴더가 옮겨 다니는 곳 안쪽은 고를 수 없습니다. 다른 폴더를 골라 주세요.");
    await mkdir(to, { recursive: true });
    const has = await stat(from).then((s) => s.isDirectory(), () => false);
    const total = mode === "move" && has ? await sizeOf(from) : 0;
    // 드라이브 문자 대신 파일시스템 ID로 판단(같은 드라이브 아래 별도 마운트도 구분).
    const canRename = mode === "move" && has &&
      (await stat(from)).dev === (await stat(to)).dev && (await readdir(to)).length === 0;
    const checkCopySpace = async () => {
      const free = await freeBytes(to);
      if (total && free != null && free < total + 1024 ** 3) throw new Error(`그 드라이브 남은 공간이 모자랍니다(필요 약 ${Math.ceil(total / 1024 ** 3) + 1}GB, 남은 ${Math.floor(free / 1024 ** 3)}GB).`);
    };
    if (!canRename) await checkCopySpace();
    moving = { done: 0, total };
    moveError = "";
    log(`🖼 그림 모델 폴더 바꾸기: ${from} → ${to} (${mode === "move" ? "옮기기" : "새로 받기"})`);
    (async () => {
      let renamed = false;
      try {
        if (mode === "move" && has) {
          if (canRename) {
            // 빈 목적지만 제거한다. 기존 모델·다른 파일이 있으면 복사 경로를 쓴다.
            await rmdir(to);
            try {
              await renameImpl(from, to);
              renamed = true;
              moving.done = total;
            } catch (e) {
              await mkdir(to, { recursive: true });
              // 실제 rename이 실패하면(EXDEV, 윈도우에서 파일을 연 프로그램이 있으면 EPERM·EBUSY 등) 원래의 복사 방식으로 —
              // 복사 공간을 다시 검사한다(2026-11-08 윈도우 검수 보완, 예전엔 EXDEV 말고는 실패로 끝남)
              log(`… 폴더 이름 바꾸기가 안 돼(${e.code || e.message}) 복사로 옮깁니다.`);
              await checkCopySpace();
            }
          }
          if (!renamed) await copyTree(from, to, { skip: new Set([".render"]), onBytes: (n) => (moving.done += n) });
          await relativizeReceipt(to, from);
        }
        await saveDir(to);
        if (renamed) {
          // 렌더 임시 파일은 복사 경로와 동일하게 새 폴더에 남기지 않는다.
          await removeBestEffort(path.join(to, ".render"));
        } else if (has) await removeBestEffort(from);
        log(`✔ 그림 모델 폴더: ${to}${renamed ? " (파일 복사 없이 이동)" : ""}`);
      } catch (e) {
        let recovery = "예전 폴더를 그대로 씁니다.";
        if (renamed) {
          try { await renameImpl(to, from); }
          catch (rollbackError) { recovery = `자동 복구하지 못했습니다. 모델 파일은 ${to}에 보관되어 있습니다. ${rollbackError.message}`; }
        }
        moveError = `그림 모델 폴더를 옮기지 못했습니다 — ${recovery} ${e instanceof Error ? e.message : e}`;
        log(`⚠ ${moveError}`);
      } finally {
        moving = null;
      }
    })();
    return { ok: true, dir: to };
  }

  return { paths, state, install, remove, setDefault, run, resultFile, moveTo, isMoving: () => !!moving };
}


/** nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits 출력 → 첫 그래픽카드 사용량(MiB). 못 읽으면 null (B-3, 0.7.5) */
export function parseNvidiaMemUsed(text) {
  const first = String(text ?? "").split(/\r?\n/).map((l) => l.trim()).find(Boolean);
  const m = first ? /\d+(?:\.\d+)?/.exec(first) : null;
  const n = m ? Number(m[0]) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * 그리는 동안 그래픽 메모리 최대 사용량을 잰다(B-3, 0.7.5) — 시작 전 사용량을 뺀 값(GB, 소수 1자리).
 * NVIDIA가 아니거나 nvidia-smi가 없으면 stop()이 null을 돌려준다(그림 그리기에는 영향 없음).
 */
export function watchVram(execFileImpl, everyMs = 1500) {
  const read = () =>
    new Promise((resolve) => {
      try {
        execFileImpl("nvidia-smi", ["--query-gpu=memory.used", "--format=csv,noheader,nounits"], { windowsHide: true, timeout: 5000 }, (err, out) => resolve(err ? null : parseNvidiaMemUsed(out)));
      } catch {
        resolve(null);
      }
    });
  let base = null;
  let peak = null;
  let stopped = false;
  const ready = read().then((v) => {
    base = v;
    peak = v;
  });
  const timer = setInterval(async () => {
    const v = await read();
    if (!stopped && v != null && (peak == null || v > peak)) peak = v;
  }, everyMs);
  return {
    async stop() {
      stopped = true;
      clearInterval(timer);
      await ready;
      if (base == null || peak == null) return null;
      return Math.round(Math.max(0, peak - base) / 102.4) / 10;
    },
  };
}
