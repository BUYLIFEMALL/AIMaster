// 0.9.2 후보 후속(Master msg_dcc1fac171bb) — ?families=all 확장 응답의 새 계열(tier)에만 평문 license·description.
// 엔진 계열 표가 메타데이터의 한 곳: 길이 제한·제어 문자 제거·허용 키만, 기존 응답·기존 계열 칸은 그대로.
import test from "node:test";
import assert from "node:assert/strict";
import { FAMILY_DESCRIPTION_MAX, FAMILY_LICENSE_MAX, publicImageModels } from "../src/security.mjs";
import { IMAGE_FAMILIES_V2, legacyImageState, localImageChoices } from "../src/imageArt.mjs";

const NV16 = { platform: "win32", arch: "x64", gpuVendor: "NVIDIA", gpu: "RTX 4080", vramGb: 16, ramGb: 32, freeGb: 500 };
const st = () => localImageChoices(NV16, { installed: ["z-image-turbo:q8_0"], engineInstalled: true });
const NEW_KEYS = ["description", "id", "kind", "license", "name", "sizes", "tier", "use", "variants"];

test("확장 응답: 새 계열 세 개에만 license·description(엔진 계열 표 그대로), 허용 키만", () => {
  const ext = publicImageModels(st(), { extended: true });
  for (const src of IMAGE_FAMILIES_V2) {
    const f = ext.families.find((x) => x.id === src.id);
    assert.ok(f, src.id);
    assert.equal(f.license, src.license);
    assert.equal(f.description, src.description);
    assert.ok(f.license.length <= FAMILY_LICENSE_MAX && f.description.length <= FAMILY_DESCRIPTION_MAX);
    assert.deepEqual(Object.keys(f).sort(), NEW_KEYS, `${src.id} 허용 키만`);
  }
  for (const id of ["z-image-turbo", "flux2-klein-4b"]) {
    const f = ext.families.find((x) => x.id === id);
    assert.deepEqual(Object.keys(f).sort(), ["id", "name", "variants"], `${id}는 확장 응답에서도 칸 그대로`);
  }
});

test("기존 응답: 두 계열 모두 id·name·variants만(license·description 없음), 최상위 키도 0.9.1과 같음", () => {
  const plain = publicImageModels(legacyImageState(st()));
  assert.deepEqual(plain.families.map((f) => f.id), ["z-image-turbo", "flux2-klein-4b"]);
  for (const f of plain.families) assert.deepEqual(Object.keys(f).sort(), ["id", "name", "variants"]);
  assert.deepEqual(Object.keys(plain).sort(), ["build", "defaultId", "engineInstalled", "families", "installed", "moveFailed", "moving", "reason", "recommendedId"]);
  // 확장이 아닌 호출은 새 계열이 섞여 와도(잘못 넘겨도) 설명 칸을 붙이지 않는다
  const unfiltered = publicImageModels(st());
  for (const f of unfiltered.families) assert.equal("license" in f || "description" in f, false, f.id);
});

test("정리: 제어 문자 제거·공백 하나로·길이 제한, 글자 아님·빈 값이면 칸 없음", () => {
  const fam = (over) => ({ families: [{ id: "x-model", name: "X", tier: 2, kind: "unet-ckpt", use: "commercial", variants: [], ...over }] });
  const one = (over) => publicImageModels(fam(over), { extended: true }).families[0];
  const a = one({ license: "Open\u0000RAIL\n++-M\t(사용 제한)", description: `  첫 줄\r\n둘째 줄\u007f  ` });
  assert.equal(a.license, "Open RAIL ++-M (사용 제한)");
  assert.equal(a.description, "첫 줄 둘째 줄");
  const b = one({ license: "가".repeat(200), description: "나".repeat(400) });
  assert.equal(b.license.length, FAMILY_LICENSE_MAX);
  assert.equal(b.description.length, FAMILY_DESCRIPTION_MAX);
  const c = one({ license: 5, description: "   \n " });
  assert.equal("license" in c, false);
  assert.equal("description" in c, false);
  // tier 없는 계열은 확장 요청에서도 칸 없음
  const d = publicImageModels({ families: [{ id: "old", name: "O", license: "MIT", description: "d", variants: [] }] }, { extended: true }).families[0];
  assert.deepEqual(Object.keys(d).sort(), ["id", "name", "variants"]);
});
