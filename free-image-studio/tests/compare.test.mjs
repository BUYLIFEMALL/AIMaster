// 여러 모델 비교 생성(FREE-IMAGE-MULTI-MODEL-COMPARE-24) — 한 프롬프트, 모델별 장수, 합계 최대 24
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COMPARE_COUNT_MAX, buildComparePlan, commonSizeIds, compareRows, compareSummary, installedVariantId, liveSelection } from "../src/lib/studio/compare.ts";
import { BATCH_MAX, buildPlan, saveDraft, submitRemaining } from "../src/lib/studio/batch.ts";
import { PRESETS } from "../src/lib/studio/presets.ts";
import { createEngineClient } from "../src/lib/engine.ts";
import { createMockEngine, memoryStorage } from "./mockEngine.mjs";

const A = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
const photo = PRESETS.find((p) => p.id === "photo");
const V = (family, quant, extra = {}) => ({ id: `${family}:${quant}`, family, status: "available", quant, ...extra });
const MODELS = {
  recommendedId: "z-image-turbo:q8_0",
  // 받아 둔 구성: z-image q8_0(칸), flux q4_0·sdxl(엔진 installed 목록) — flux q8_0(추천)·realvis는 받지 않음
  installed: ["flux2-klein-4b:q4_0", "sdxl-lightning-4step:fp16"],
  families: [
    { id: "z-image-turbo", name: "Z-Image Turbo", variants: [V("z-image-turbo", "q8_0", { installed: true })] },
    { id: "flux2-klein-4b", name: "FLUX.2 klein 4B", variants: [V("flux2-klein-4b", "q8_0", { downloadBytes: 4_100_000_000, familyRecommended: true }), V("flux2-klein-4b", "q4_0")] },
    { id: "sdxl-lightning-4step", name: "SDXL-Lightning 4-step", tier: 2, sizes: [{ width: 1024, height: 1024 }], variants: [V("sdxl-lightning-4step", "fp16")] },
    { id: "realvisxl-v5", name: "RealVisXL V5.0", tier: 2, sizes: [{ width: 1024, height: 1024 }], variants: [V("realvisxl-v5", "fp16", { downloadBytes: 7_272_706_650 })] },
    { id: "broken-x", name: "못 쓰는 모델", variants: [V("broken-x", "fp16", { status: "unavailable" })] },
  ],
};
const PROMPT = "a red apple on a wooden table";
const plan = (picks, extra = {}) => buildComparePlan({ supported: true, text: PROMPT, preset: photo, width: 1024, height: 1024, models: MODELS, picks, random: (() => { let n = 100; return () => n++; })(), ...extra });

test("모델 목록은 엔진 가족 그대로 — 새 모델은 코드 수정 없이 한 줄, 못 쓰는 모델은 고를 수 없음", () => {
  const rows = compareRows(MODELS);
  assert.deepEqual(rows.map((r) => [r.family, r.usable]), [["z-image-turbo", true], ["flux2-klein-4b", true], ["sdxl-lightning-4step", true], ["realvisxl-v5", false], ["broken-x", false]]);
  assert.equal(rows[0].note, "받아 둠");
  assert.equal(rows[1].note, "받아 둠", "추천 구성은 안 받았어도 받아 둔 구성이 있으면 고를 수 있음");
  assert.match(rows[3].note, /^설치 필요/, "받지 않은 모델은 설치 필요·고를 수 없음");
  assert.equal(rows[4].note, "이 PC에서 못 씀");
  assert.deepEqual(liveSelection(rows, { "realvisxl-v5": 2 }), [], "받지 않은 모델은 골라도 빠짐(자동 다운로드 없음)");
  assert.deepEqual(liveSelection(rows, { "broken-x": 3, "z-image-turbo": 2 }).map((c) => c.family), ["z-image-turbo"], "못 쓰는 모델은 골라도 빠짐");
  assert.equal(COMPARE_COUNT_MAX, 24);
});

test("같은 확정 프롬프트를 모델마다 장수만큼 — 장마다 그 모델 구성, 제목에 모델 이름, 합계 = 장수 합(곱셈 없음)", () => {
  const p = plan({ "z-image-turbo": 2, "flux2-klein-4b": 1 });
  assert.deepEqual(p.errors, []);
  assert.equal(p.total, 3);
  assert.equal(p.items.length, 3);
  assert.deepEqual(p.items.map((i) => i.variantId), ["z-image-turbo:q8_0", "z-image-turbo:q8_0", "flux2-klein-4b:q4_0"], "flux는 추천(q8_0, 안 받음)이 아니라 받아 둔 q4_0");
  assert.equal(new Set(p.items.map((i) => i.prompt)).size, 1, "모든 장이 같은 프롬프트");
  assert.deepEqual(p.items.map((i) => i.title), ["실사·블로그 비교 · Z-Image Turbo 1번", "실사·블로그 비교 · Z-Image Turbo 2번", "실사·블로그 비교 · FLUX.2 klein 4B 1번"]);
  assert.equal(new Set(p.items.map((i) => i.seed)).size, 3, "무작위 시드는 겹치지 않음");
});

test("경계 23·24·25 — 24까지 맡기고 25부터 한 장도 안 맡김 + 줄이라는 안내", () => {
  const p23 = plan({ "z-image-turbo": 12, "flux2-klein-4b": 11 });
  const p24 = plan({ "z-image-turbo": 12, "flux2-klein-4b": 12 });
  const p25 = plan({ "z-image-turbo": 13, "flux2-klein-4b": 12 });
  assert.equal(p23.items.length, 23);
  assert.equal(p24.items.length, 24);
  assert.equal(p25.items.length, 0);
  assert.equal(p25.total, 25);
  assert.ok(p25.errors.some((e) => e.message === "선택 합계 25장 — 최대 24장이라 줄여 주세요"));
  assert.equal(compareSummary(24), `선택 합계 24장 / 최대 ${BATCH_MAX}장`);
  assert.equal(plan({ "z-image-turbo": 25 }).items.length, 0, "모델 하나 25장은 범위 밖이라 선택 자체가 빠짐");
});

test("한 프롬프트만 — 여러 줄·줄 끝 x2는 비교에서 막음(단일 모드 x2는 그대로)", () => {
  assert.match(buildComparePlan({ supported: true, text: `${PROMPT}\na blue bird on a branch`, preset: photo, width: 1024, height: 1024, models: MODELS, picks: { "z-image-turbo": 1 } }).errors[0].message, /한 줄만/);
  const x2 = buildComparePlan({ supported: true, text: `${PROMPT} x2`, preset: photo, width: 1024, height: 1024, models: MODELS, picks: { "z-image-turbo": 1 } });
  assert.equal(x2.items.length, 0);
  assert.ok(x2.errors.some((e) => /장수 표시\(x2 등\)를 지워/.test(e.message)));
  assert.equal(buildPlan({ text: `${PROMPT} x2`, preset: photo, width: 1024, height: 1024 }).items.length, 2, "단일 모드 x2는 예전대로 2장");
});

test("비율 — 정사각만 되는 모델과 섞으면 공통 비율만, 그 밖의 비율이면 안 맡김", () => {
  const rows = compareRows(MODELS);
  assert.deepEqual(commonSizeIds(rows, ["z-image-turbo", "flux2-klein-4b"]), ["wide", "square", "tall"]);
  assert.deepEqual(commonSizeIds(rows, ["z-image-turbo", "sdxl-lightning-4step"]), ["square"]);
  const wide = plan({ "z-image-turbo": 1, "sdxl-lightning-4step": 1 }, { width: 1280, height: 720 });
  assert.equal(wide.items.length, 0);
  assert.ok(wide.errors.some((e) => /함께 그릴 수 있는 비율/.test(e.message)));
  assert.equal(plan({ "z-image-turbo": 1, "sdxl-lightning-4step": 1 }).items.length, 2);
});

test("설치 제거·사라진 모델 — 엔진 목록에서 빠지면 선택에서 자동으로 빠지고, 남은 게 없으면 안 맡김", () => {
  const gone = { ...MODELS, families: MODELS.families.filter((f) => f.id !== "flux2-klein-4b") };
  const p = buildComparePlan({ supported: true, text: PROMPT, preset: photo, width: 1024, height: 1024, models: gone, picks: { "z-image-turbo": 1, "flux2-klein-4b": 5 } });
  assert.equal(p.total, 1);
  assert.deepEqual(p.items.map((i) => i.variantId), ["z-image-turbo:q8_0"]);
  const none = buildComparePlan({ supported: true, text: PROMPT, preset: photo, width: 1024, height: 1024, models: gone, picks: { "flux2-klein-4b": 5 } });
  assert.equal(none.items.length, 0);
  assert.ok(none.errors.some((e) => /하나 이상 고르고/.test(e.message)));
  // 구성을 정할 수 없는 모델(쓸 수 있는 판 없음)은 기본 모델로 새지 않게 뺀다
  const nov = { families: [{ id: "z-image-turbo", name: "Z", variants: [] }] };
  assert.equal(buildComparePlan({ supported: true, text: PROMPT, preset: photo, width: 1024, height: 1024, models: nov, picks: { "z-image-turbo": 2 } }).items.length, 0);
});

test("설치 섞임 — 받아 둔 구성만 제출: 회원이 고른 구성이 안 받은 것이면 받아 둔 구성으로, 받아 둔 게 없으면 그 모델 제외", () => {
  assert.equal(installedVariantId(MODELS, "flux2-klein-4b", "flux2-klein-4b:q8_0"), "flux2-klein-4b:q4_0", "단일 모드에서 고른 안 받은 구성은 비교에 쓰지 않음");
  assert.equal(installedVariantId(MODELS, "flux2-klein-4b", "flux2-klein-4b:q4_0"), "flux2-klein-4b:q4_0");
  assert.equal(installedVariantId(MODELS, "realvisxl-v5"), null);
  const mixed = plan({ "z-image-turbo": 1, "realvisxl-v5": 3, "flux2-klein-4b": 1 }, { variantPicks: { "flux2-klein-4b": "flux2-klein-4b:q8_0" } });
  assert.deepEqual(mixed.errors, []);
  assert.equal(mixed.total, 2, "받지 않은 realvis 3장은 합계에서도 빠짐");
  assert.deepEqual(mixed.items.map((i) => i.variantId), ["z-image-turbo:q8_0", "flux2-klein-4b:q4_0"]);
  // 엔진이 나중에 받아 두면(installed) 그때부터 고를 수 있음 — 화면 코드 수정 없음
  const later = { ...MODELS, installed: [...MODELS.installed, "realvisxl-v5:fp16"] };
  assert.equal(compareRows(later).find((r) => r.family === "realvisxl-v5").usable, true);
});

test("고정 시드 — 모델마다 같은 시드로 같은 조건 비교", () => {
  const p = plan({ "z-image-turbo": 2, "flux2-klein-4b": 2 }, { fixedSeed: 500 });
  assert.deepEqual(p.items.map((i) => i.seed), [500, 501, 500, 501]);
});

test("부분 실패 — 한 모델 접수가 거절돼도 다른 모델은 그대로 맡기고, 거절된 장은 다시 보내지 않음(모의 엔진)", async () => {
  const engine = createMockEngine();
  engine.st.features = ["queue", "local-art", "image-installed-only"];
  const storage = memoryStorage();
  const fetch = async (url, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : null;
    if (init.method === "POST" && String(url).endsWith("/queue") && body?.task?.variantId?.startsWith("flux2-klein-4b")) {
      engine.st.calls.push({ method: "POST", path: "/queue", url: String(url), body, init });
      return new Response(JSON.stringify({ error: "이 그림 모델을 쓸 수 없습니다." }), { status: 400 });
    }
    return engine.fetch(url, init);
  };
  const c = createEngineClient({ memberId: A, storage, fetch });
  await c.pair(engine.st.codes[0]);
  const p = plan({ "z-image-turbo": 2, "flux2-klein-4b": 1 });
  saveDraft(storage, A, p.items);
  const r = await submitRemaining(c, storage);
  // 실제로 엔진에 보낸 요청 본문으로 단언(엔진 기록 칸 모양에 기대지 않음)
  const posts = () => engine.st.calls.filter((x) => x.method === "POST" && x.path === "/queue").map((x) => x.body);
  const sent = posts();
  assert.deepEqual(sent.map((b) => b.task.variantId), ["z-image-turbo:q8_0", "z-image-turbo:q8_0", "flux2-klein-4b:q4_0"], "각 장이 그 모델의 받아 둔 구성으로 한 번씩");
  assert.equal(new Set(sent.map((b) => b.task.prompt)).size, 1, "세 장 모두 같은 확정 프롬프트");
  assert.ok(sent.every((b) => b.task.installedOnly === true), "모든 장에 받아 둔 구성만 표시");
  assert.equal(sent[0].task.prompt, p.items[0].prompt);
  assert.equal(new Set(sent.map((b) => b.clientRequestId)).size, 3, "장마다 다른 접수 번호");
  assert.equal(engine.st.jobs.length, 2, "엔진에 들어간 것은 Z-Image 2장뿐(FLUX 1장은 거절)");
  assert.equal(r.remaining, 0, "거절된 장은 남은 장이 아님");
  await submitRemaining(c, storage);
  assert.equal(posts().length, 3, "다시 눌러도 재전송 0(거절 장·성공 장 모두)");
});

test("화면 연결 — 비교 켬/끔, 모델별 −/+ (1~24), 합계 문구 = 일괄 시작 숫자, 단일 모드 장수 칸·x2는 비교 때만 숨김", () => {
  const s = readFileSync(new URL("../src/components/studio/CreateScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /buildComparePlan\(\{ text, preset, styleId, width: size\.width, height: size\.height, models, picks: comparePicks, variantPicks, fixedSeed, supported: features\.includes\(INSTALLED_ONLY_FEATURE\) \}\)/);
  assert.match(s, /buildPlan\(\{ text, preset, styleId, width: size\.width, height: size\.height, variantId, fixedSeed \}\)/, "단일 모드 계획은 예전 그대로");
  assert.match(s, /🔀 여러 모델로 비교 생성/);
  assert.match(s, /cmpRows\.map\(\(r\) =>/);
  assert.match(s, /disabled=\{!on \|\| running \|\| n >= COMPARE_COUNT_MAX\}/);
  assert.match(s, /\{compareSummary\(plan\.total\)\}/);
  assert.doesNotMatch(s, /지금 \{plan\.total\}장 · /, "예전 「지금 N장 · 24장까지」 문구 없음");
  assert.match(s, /\{!compareOn && entries\.length > 0 && \(/);
  assert.match(s, /\$\{plan\.items\.length\}장 일괄 시작/);
  const g = readFileSync(new URL("../src/lib/studio/gallery.ts", import.meta.url), "utf8");
  assert.match(g, /\.replace\(\/ 비교 · \.\+\$\/, " 비교"\)/, "갤러리 묶음 이름은 「사진 비교」(첫 모델 이름이 묶음 이름이 되지 않음)");
});
