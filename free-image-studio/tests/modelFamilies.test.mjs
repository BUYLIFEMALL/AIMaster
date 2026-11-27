// 무료 이미지 새 그림 모델 계열 화면(FREE-IMAGE-MODEL-FAMILY-WEB-LOCAL) — 구(0.9.1)/신(0.9.2 후보) 엔진 모의
// 엔진 동작 규칙: .ai/results/ENGINE-IMAGE-MODEL-FAMILY-CONTRACT-CC-MUSIC.md(31087c355)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IMAGE_MODELS_ALL_PATH, createEngineClient } from "../src/lib/engine.ts";
import { PRESETS } from "../src/lib/studio/presets.ts";
import { engineCards, familyInfo, FAMILY_INFO } from "../src/lib/studio/engineView.ts";
import { effectiveSizeId, familyButtons, familyKind, familyListed, familySizeIds, isLegacyFamily, wantsAllFamilies, wordCount } from "../src/lib/studio/modelFamilies.ts";
import { createMockEngine, memoryStorage } from "./mockEngine.mjs";

const A = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
const V = (family, quant, extra = {}) => ({ id: `${family}:${quant}`, family, status: "available", quant, ...extra });
// 0.9.1(구): 두 계열만, 계열 칸 없음
const OLD = {
  recommendedId: "flux2-klein-4b:q4_0",
  families: [
    { id: "z-image-turbo", name: "Z-Image Turbo", variants: [V("z-image-turbo", "Q8_0")] },
    { id: "flux2-klein-4b", name: "FLUX.2 klein 4B", variants: [V("flux2-klein-4b", "Q4_0")] },
  ],
};
// 0.9.2(신) ?families=all: 새 계열 + tier·kind·use·sizes
const NEW = {
  ...OLD,
  families: [
    ...OLD.families,
    {
      id: "sdxl-lightning-4step",
      name: "SDXL-Lightning 4-step",
      license: "CreativeML Open RAIL++-M(사용 제한 적용)",
      tier: 2,
      kind: "unet-ckpt",
      use: "commercial",
      sizes: [{ width: 1024, height: 1024 }],
      variants: [V("sdxl-lightning-4step", "fp16", { downloadBytes: 7_272_681_844 })],
    },
  ],
};
const PERSONAL = { families: [...NEW.families, { id: "flux1-dev", name: "FLUX.1 dev", tier: 2, kind: "diffusion-llm", use: "personal", variants: [V("flux1-dev", "Q4_0")] }] };

test("구 엔진(0.9.1) — 기능 표시 없으면 예전 주소, 버튼은 예전 두 모델 그대로(글자 동일)", async () => {
  assert.equal(wantsAllFamilies(["queue", "image-manage"]), false);
  assert.equal(wantsAllFamilies(undefined), false);
  const b = familyButtons(OLD);
  assert.deepEqual(b.map((x) => [x.id, x.label, x.desc]), [
    ["z-image-turbo", "📷 Z-Image Turbo", "실사·인물에 강함 · 상업용 가능"],
    ["flux2-klein-4b", "⚡ FLUX.2 klein 4B", "빠름 · 일러스트·상품에 강함 · 상업용 가능"],
  ]);
  assert.deepEqual(familyButtons(null).map((x) => x.id), ["z-image-turbo", "flux2-klein-4b"], "목록을 못 읽어도 예전 버튼");
  assert.equal(familySizeIds(OLD, "z-image-turbo"), null, "크기 제한 없음");
  // tier 없는 모르는 계열은 버튼을 만들지 않는다(옛 응답 모양에서 새 모델을 추측하지 않음)
  assert.equal(familyButtons({ families: [...OLD.families, { id: "mystery", variants: [] }] }).length, 2);
});

test("신 엔진(0.9.2) — 「image-families」이면 ?families=all, SDXL 버튼에 상업용·정사각 1024·약 7.3GB·직접 고를 때만", async () => {
  assert.equal(wantsAllFamilies(["queue", "image-families"]), true);
  const sdxl = familyButtons(NEW).find((x) => x.id === "sdxl-lightning-4step");
  assert.ok(sdxl && sdxl.isNew);
  assert.equal(sdxl.label, "🆕 SDXL-Lightning 4-step");
  assert.match(sdxl.desc, /상업용 가능\(사용 제한 적용\)/);
  assert.match(sdxl.desc, /정사각 1024만/);
  assert.match(sdxl.desc, /처음 쓸 때 받기 약 7\.3GB/);
  assert.match(sdxl.desc, /직접 고를 때만 사용/);
  assert.equal(familyKind(NEW, "sdxl-lightning-4step"), "unet-ckpt");
  assert.deepEqual(familySizeIds(NEW, "sdxl-lightning-4step"), ["square"]);
  const installed = { families: NEW.families.map((f) => (f.tier ? { ...f, variants: [V(f.id, "fp16", { installed: true })] } : f)) };
  assert.match(familyButtons(installed).find((x) => x.isNew).desc, /받아 둠/);
});

test("비상업 계열은 「개인용(비상업)」 — 빼지 않고 표시", () => {
  const p = familyButtons(PERSONAL).find((x) => x.id === "flux1-dev");
  assert.equal(p.use, "personal");
  assert.match(p.desc, /개인용\(비상업\)/);
  assert.deepEqual(familyInfo({ id: "flux1-dev", use: "personal", license: "FLUX.1 [dev] Non-Commercial" }).badge, "개인용");
  assert.equal(familyInfo({ id: "x" }).badge, "사용 조건 확인 전");
});

test("엔진 화면 카드 — SDXL 사용 조건(Open RAIL++-M·사용 제한·7.3GB), 기존 두 계열 설명은 그대로", () => {
  const cards = engineCards(NEW);
  const s = cards.find((c) => c.id === "sdxl-lightning-4step");
  assert.equal(s.badge, "상업용");
  assert.match(s.desc, /CreativeML Open RAIL\+\+-M\(사용 제한 적용\)/, "엔진이 보낸 license를 먼저 씀");
  assert.match(s.desc, /받는 양 약 7\.3GB/, "엔진이 알려 준 받는 양");
  assert.equal(cards.find((c) => c.id === "z-image-turbo").desc, FAMILY_INFO["z-image-turbo"].desc);
  assert.equal(cards.find((c) => c.id === "flux2-klein-4b").desc, FAMILY_INFO["flux2-klein-4b"].desc);
});

test("고른 비율(프리셋 저장 값)은 바꾸지 않고 이번에만 허용 비율로 — 제한 없으면 그대로", () => {
  assert.equal(effectiveSizeId("wide", ["square"]), "square");
  assert.equal(effectiveSizeId("square", ["square"]), "square");
  assert.equal(effectiveSizeId("wide", null), "wide");
  assert.equal(effectiveSizeId("tall", []), "tall");
});

test("자동 추천(용도 프리셋)은 새 계열을 고르지 않음 — PRESETS 불변", () => {
  for (const p of PRESETS) assert.ok(isLegacyFamily(p.family), `${p.id} → ${p.family}`);
});

test("되돌리기 — 새 계열을 고른 뒤 엔진 목록에서 사라지면 고를 수 없음(자동으로 돌아감), 예전 두 모델은 항상 고를 수 있음", () => {
  assert.equal(familyListed(NEW, "sdxl-lightning-4step"), true);
  assert.equal(familyListed(OLD, "sdxl-lightning-4step"), false);
  assert.equal(familyListed(null, "z-image-turbo"), true);
});

test("짧은 글 안내 기준 — 단어 수", () => {
  assert.equal(wordCount("  a red  apple \n on table "), 5);
});

test("엔진 연결 — getImageModels({ all: true })만 ?families=all, 기본은 예전 주소(모의 엔진 실제 호출)", async () => {
  const engine = createMockEngine();
  const c = createEngineClient({ memberId: A, storage: memoryStorage(), fetch: engine.fetch });
  await c.pair(engine.st.codes[0]);
  await c.getImageModels();
  await c.getImageModels({ all: true });
  const urls = engine.st.calls.filter((x) => x.path === "/image-models").map((x) => new URL(x.url).search);
  assert.deepEqual(urls, ["", "?families=all"]);
  assert.equal(IMAGE_MODELS_ALL_PATH, "/image-models?families=all");
});

test("화면 연결 — 생성 화면·엔진 화면이 기능 표시를 확인한 뒤에만 all, 새 계열은 「기본 엔진으로」 없음", () => {
  const create = readFileSync(new URL("../src/components/studio/CreateScreen.tsx", import.meta.url), "utf8");
  assert.match(create, /engine\.getImageModels\(\{ all: wantsAllFamilies\(list\) \}\)/);
  assert.match(create, /engine\.getImageModels\(\{ all: wantsAllFamilies\(features\) \}\)/, "시작 직전 다시 읽기도 같은 기준");
  assert.match(create, /\.\.\.familyButtons\(models\)\.map/);
  assert.match(create, /const familyOn: FamilyChoice = family !== "auto" && !familyListed\(models, family\) \? "auto" : family;/);
  assert.match(create, /disabled=\{!!sizeLimit && sizeLimit\.length > 0 && !sizeLimit\.includes\(s\.id\)\}/);
  assert.match(create, /const sizeLimit = compareOn \? cmpSizes : allowedSizes;/, "비교 생성과 함께 쓸 때 비율 제한");
  assert.match(create, /familyKind\(models, familyIdForSize\) === "unet-ckpt" \? "tags"/);
  const eng = readFileSync(new URL("../src/components/studio/EngineScreen.tsx", import.meta.url), "utf8");
  assert.match(eng, /engine\.getImageModels\(\{ all: wantsAllFamilies\(s\.features\) \}\)/);
  assert.match(eng, /engine\.getImageModels\(\{ all: allFamilies \}\)/);
  assert.match(eng, /isLegacyFamily\(f\.id\) && \(/);
});
