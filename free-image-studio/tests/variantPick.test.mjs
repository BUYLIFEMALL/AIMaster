// 이미지 생성 화면 세부 모델(구성) 선택 — 2026-11-28 주인님 「z-image면 그걸로 선택 서브모델은 없는거야?」「개발 진행해」
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { familyVariants, pickVariantId, resolveVariantId } from "../src/lib/studio/presets.ts";

const v = (id, extra = {}) => ({ id, family: id.split(":")[0], status: "available", quant: id.split(":")[1].toUpperCase(), ...extra });
const models = {
  recommendedId: "z-image-turbo:q8_0",
  installed: ["z-image-turbo:q8_0"],
  families: [
    { id: "z-image-turbo", variants: [v("z-image-turbo:q3_k"), v("z-image-turbo:q4_k"), v("z-image-turbo:q6_k"), v("z-image-turbo:q8_0", { familyRecommended: true }), v("z-image-turbo:bf16", { status: "unavailable" })] },
    { id: "flux2-klein-4b", variants: [v("flux2-klein-4b:q4_0"), v("flux2-klein-4b:q8_0", { status: "slow" }), { id: 7 }, null] },
  ],
};

test("가족의 구성 목록 — 엔진 순서 그대로, 그 가족 번호만(모양이 틀린 줄은 뺌)", () => {
  assert.deepEqual(familyVariants(models, "z-image-turbo").map((x) => x.id), ["z-image-turbo:q3_k", "z-image-turbo:q4_k", "z-image-turbo:q6_k", "z-image-turbo:q8_0", "z-image-turbo:bf16"]);
  assert.deepEqual(familyVariants(models, "flux2-klein-4b").map((x) => x.id), ["flux2-klein-4b:q4_0", "flux2-klein-4b:q8_0"]);
  for (const bad of [null, undefined, {}, { families: null }]) assert.deepEqual(familyVariants(bad, "z-image-turbo"), []);
});

test("고른 구성이 있고 쓸 수 있으면 그것(직접 고름), 없거나 못 쓰면 자동(pickVariantId)", () => {
  assert.deepEqual(resolveVariantId(models, "z-image-turbo", null), { id: "z-image-turbo:q8_0", manual: false });
  assert.deepEqual(resolveVariantId(models, "z-image-turbo", "z-image-turbo:q4_k"), { id: "z-image-turbo:q4_k", manual: true });
  assert.deepEqual(resolveVariantId(models, "z-image-turbo", "z-image-turbo:bf16"), { id: pickVariantId(models, "z-image-turbo"), manual: false }, "못 쓰는 구성은 자동으로");
  assert.deepEqual(resolveVariantId(models, "z-image-turbo", "flux2-klein-4b:q4_0"), { id: "z-image-turbo:q8_0", manual: false }, "다른 가족 구성은 무시");
  assert.deepEqual(resolveVariantId(models, "flux2-klein-4b", "flux2-klein-4b:q8_0"), { id: "flux2-klein-4b:q8_0", manual: true }, "느림은 고를 수 있음(표시만)");
  assert.deepEqual(resolveVariantId(null, "z-image-turbo", "z-image-turbo:q4_k"), { id: null, manual: false }, "엔진 목록을 못 읽으면 구성 이름을 보내지 않음");
});

test("화면 연결 — 모델 아래 구성 버튼(자동+구성별), 못 쓰는 구성은 꺼짐, 보낼 구성은 resolveVariantId, 시드는 모델 카드 바로 아래", () => {
  const s = readFileSync(new URL("../src/components/studio/CreateScreen.tsx", import.meta.url), "utf8");
  assert.match(s, /const resolved = useMemo\(\(\) => resolveVariantId\(models, familyId, variantPicks\[familyId\]\)/);
  assert.match(s, /const variantId = resolved\.id;/, "계획(buildPlan)에 들어가는 구성은 고른 것 또는 자동");
  assert.match(s, /role="group" aria-label="세부 모델\(구성\)"/);
  assert.match(s, /✨ 자동\(권장\)/);
  assert.match(s, /disabled=\{off\} onClick=\{\(\) => pickVariant\(v\.id\)\}/, "못 쓰는 구성은 누를 수 없음");
  assert.match(s, /처음 쓸 때 받기 \$\{gb\(v\.downloadBytes\)\}/, "받지 않은 구성은 받기 크기 안내");
  const at = (t) => s.indexOf(t);
  assert.ok(at("세부 모델(구성) 선택") > at("그림 모델 선택") && at("세부 옵션(시드)") > at("세부 모델(구성) 선택") && at("세부 옵션(시드)") < at("1. 용도"), "모델 → 구성 → 시드 → 용도 순서");
  assert.equal((s.match(/htmlFor="seed"/g) ?? []).length, 1, "시드 칸은 한 곳");
});
