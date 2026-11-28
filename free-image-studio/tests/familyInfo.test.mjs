// 새 계열 화면 보완(2026-11-28 주인님 「셋째부터 진행해」) — 엔진 license·description 우선, 새 계열 버튼 강점 문구
import test from "node:test";
import assert from "node:assert/strict";
import { FAMILY_INFO, engineCards, familyInfo } from "../src/lib/studio/engineView.ts";
import { familyButtons, familyStrength } from "../src/lib/studio/modelFamilies.ts";

const V = (family, extra = {}) => ({ id: `${family}:fp16`, family, status: "available", quant: "FP16", downloadBytes: 7_272_706_650, ...extra });
const LIC = "CreativeML Open RAIL++-M(사용 제한 적용)";
// 엔진 0.9.2 후보(8454fcc4) ?families=all 모양: tier 계열에만 license·description
const ENGINE = {
  families: [
    { id: "z-image-turbo", name: "Z-Image Turbo", variants: [V("z-image-turbo")] },
    { id: "flux2-klein-4b", name: "FLUX.2 klein 4B", variants: [V("flux2-klein-4b")] },
    { id: "sdxl-lightning-4step", name: "SDXL-Lightning 4-step", tier: 2, use: "commercial", sizes: [{ width: 1024, height: 1024 }], license: LIC, description: "4단계로 빠르게 그리는 SDXL 모델입니다. 1024×1024 정사각형으로 그립니다.", variants: [V("sdxl-lightning-4step")] },
    { id: "realvisxl-v5", name: "RealVisXL V5.0", tier: 2, use: "commercial", sizes: [{ width: 1024, height: 1024 }], license: LIC, description: "사진처럼 사실적인 인물·풍경에 강한 SDXL 모델입니다. 50단계로 정성껏 그려 시간이 더 걸립니다.", variants: [V("realvisxl-v5")] },
    { id: "animagine-xl4", name: "Animagine XL 4.0", tier: 2, use: "commercial", sizes: [{ width: 1024, height: 1024 }], license: LIC, description: "애니메이션·일러스트 그림체에 맞춘 SDXL 모델입니다.", variants: [V("animagine-xl4")] },
    { id: "future-x", name: "미래 모델 X", tier: 2, use: "personal", license: "Non-Commercial", description: "아주 섬세한 수채화풍에 강한 새 모델입니다. 많이 느립니다.", variants: [V("future-x")] },
  ],
};

test("엔진 카드 — 새 계열은 엔진 license·description을 먼저 씀(RealVisXL·Animagine도 라이선스 이름이 보임)", () => {
  const cards = engineCards(ENGINE);
  for (const id of ["realvisxl-v5", "animagine-xl4", "sdxl-lightning-4step"]) {
    const c = cards.find((x) => x.id === id);
    assert.equal(c.badge, "상업용", id);
    assert.ok(c.desc.includes(LIC), `${id} 라이선스`);
    assert.match(c.desc, /직접 고를 때만 사용/);
  }
  assert.match(cards.find((x) => x.id === "realvisxl-v5").desc, /50단계로 정성껏/, "엔진 설명 그대로");
  const p = cards.find((x) => x.id === "future-x");
  assert.equal(p.badge, "개인용");
  assert.match(p.desc, /비상업\(개인용\)만 · Non-Commercial/);
});

test("예전 두 계열 카드는 웹 설명표 그대로(엔진 값과 무관)", () => {
  const cards = engineCards(ENGINE);
  assert.equal(cards.find((x) => x.id === "z-image-turbo").desc, FAMILY_INFO["z-image-turbo"].desc);
  assert.equal(cards.find((x) => x.id === "flux2-klein-4b").desc, FAMILY_INFO["flux2-klein-4b"].desc);
  assert.deepEqual(familyInfo({ id: "z-image-turbo", license: "x", description: "y" }), FAMILY_INFO["z-image-turbo"]);
});

test("엔진이 license·description을 안 보내면(지금 후보 이전) 웹 기존값으로 항목별 보완", () => {
  assert.equal(familyInfo({ id: "sdxl-lightning-4step", use: "commercial" }).desc, "그림 만들기 · 상업용 사용 가능 · CreativeML Open RAIL++-M(사용 제한 적용) · 정사각 1024만 · 직접 고를 때만 사용(기본 엔진으로 정할 수 없음)");
  assert.match(familyInfo({ id: "realvisxl-v5", use: "commercial" }).desc, /^그림 만들기 · 상업용 사용 가능 · CreativeML Open RAIL\+\+-M\(사용 제한 적용\) · 정사각 1024만 · 50단계/);
  assert.equal(familyInfo({ id: "x" }).badge, "사용 조건 확인 전", "모르는 계열·메타 없음은 그대로");
});

test("반례 1 — 알려진 새 계열이 use=personal만 보내도 카드와 버튼이 같이 「개인용」", () => {
  const fam = { id: "realvisxl-v5", name: "RealVisXL V5.0", tier: 2, use: "personal", variants: [{ id: "realvisxl-v5:fp16", family: "realvisxl-v5", status: "available" }] };
  const card = engineCards({ families: [fam] })[0];
  const button = familyButtons({ families: [fam] }).find((b) => b.id === "realvisxl-v5");
  assert.equal(card.use, "personal");
  assert.equal(card.badge, "개인용");
  assert.match(card.desc, /비상업\(개인용\)만/);
  assert.equal(button.use, "personal");
  assert.match(button.desc, /개인용\(비상업\)/);
  assert.ok(card.desc.includes("CreativeML Open RAIL++-M(사용 제한 적용)"), "license가 없으면 웹 기존 라이선스");
});

test("반례 2 — description만 오면 엔진 설명을 쓰고 라이선스는 웹 기존값으로 유지", () => {
  const card = familyInfo({ id: "sdxl-lightning-4step", description: "엔진이 보낸 새 설명" });
  assert.equal(card.use, "commercial", "use가 없으면 웹 기존값");
  assert.ok(card.desc.includes("CreativeML Open RAIL++-M(사용 제한 적용)"));
  assert.ok(card.desc.includes("엔진이 보낸 새 설명"));
  assert.ok(!card.desc.includes("정사각 1024만"), "설명은 엔진 값이 먼저(웹 설명으로 덮지 않음)");
});

test("카드·버튼 사용 조건 판정이 모든 조합에서 같음(use 유효·무효·없음 × 아는·모르는 계열)", () => {
  for (const id of ["sdxl-lightning-4step", "realvisxl-v5", "animagine-xl4", "unknown-new"]) {
    for (const use of ["commercial", "personal", "weird", undefined]) {
      const fam = { id, name: id, tier: 2, ...(use ? { use } : {}), variants: [{ id: `${id}:fp16`, family: id, status: "available" }] };
      const card = engineCards({ families: [fam] })[0];
      const button = familyButtons({ families: [fam] }).find((b) => b.id === id);
      assert.equal(card.use === "unknown" ? null : card.use, button.use, `${id} · ${use}`);
    }
  }
});

test("새 계열 버튼 — 강점 한마디가 맨 앞(세 SDXL 모델이 서로 구분됨), 모르는 모델은 엔진 설명 첫 문장", () => {
  const b = Object.fromEntries(familyButtons(ENGINE).filter((x) => x.isNew).map((x) => [x.id, x.desc]));
  assert.match(b["sdxl-lightning-4step"], /^⚡ 4단계로 빠름 · /);
  assert.match(b["realvisxl-v5"], /^📷 사실적 인물·풍경 · /);
  assert.match(b["animagine-xl4"], /^🎨 애니·일러스트\(태그식 짧은 글\) · /);
  assert.equal(new Set(Object.values(b)).size, 4, "버튼 설명이 모두 다름");
  assert.equal(familyStrength({ id: "future-x", description: "아주 섬세한 수채화풍에 강한 새 모델입니다. 많이 느립니다." }), "아주 섬세한 수채화풍에 강한 새 모델");
  assert.equal(familyStrength({ id: "nothing" }), "");
  assert.ok(familyStrength({ id: "long", description: "가".repeat(80) }).length <= 40, "긴 설명은 줄임");
  // 예전 두 모델 버튼 글자는 그대로
  const legacy = familyButtons(ENGINE).filter((x) => !x.isNew).map((x) => x.desc);
  assert.deepEqual(legacy, ["실사·인물에 강함 · 상업용 가능", "빠름 · 일러스트·상품에 강함 · 상업용 가능"]);
});
