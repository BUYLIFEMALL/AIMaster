// 그림 모델 가족 버튼·크기 제한·사용 조건 — 엔진이 알려 준 계열 칸을 그대로 따른다(웹이 모델을 고정하지 않음).
// 엔진 0.9.2 후보 동작 규칙: .ai/results/ENGINE-IMAGE-MODEL-FAMILY-CONTRACT-CC-MUSIC.md(31087c355) 「웹 협조 사항」
import { SIZE_CHOICES, type ModelFamily, type ModelState } from "./presets.ts";

/** 새 계열을 아는 엔진의 기능 표시 */
export const IMAGE_FAMILIES_FEATURE = "image-families";
/** 이 엔진에 새 계열까지 물어도 되는가 — 표시가 없으면(0.9.1 이하) 예전 주소 그대로 */
export const wantsAllFamilies = (features: unknown): boolean => Array.isArray(features) && features.includes(IMAGE_FAMILIES_FEATURE);

/** 예전부터 있던 두 가족 — 버튼 글은 예전 그대로(엔진과 무관하게 항상 보인다) */
const LEGACY: [id: string, label: string, desc: string][] = [
  ["z-image-turbo", "📷 Z-Image Turbo", "실사·인물에 강함 · 상업용 가능"],
  ["flux2-klein-4b", "⚡ FLUX.2 klein 4B", "빠름 · 일러스트·상품에 강함 · 상업용 가능"],
];
export const isLegacyFamily = (id: string) => LEGACY.some(([x]) => x === id);

export type FamilyButton = { id: string; label: string; desc: string; isNew: boolean; use: "commercial" | "personal" | null };

const sizeLabel = (sizes: ModelFamily["sizes"]) =>
  !sizes?.length ? "" : sizes.every((s) => s.width === s.height) ? `정사각 ${sizes.map((s) => s.width).join("·")}만` : `${sizes.map((s) => `${s.width}×${s.height}`).join(" · ")}만`;

/** 새 계열의 받는 양 — 엔진이 알려 준 downloadBytes(십진 GB, 모델 카드의 표기와 같게). 받아 뒀으면 「받아 둠」 */
export const downloadText = (fam: Pick<ModelFamily, "variants">, lead = "처음 쓸 때 받기") => {
  const vs = (fam.variants ?? []).filter((v) => v.status !== "unavailable");
  if (vs.some((v) => v.installed)) return "받아 둠";
  const b = vs.map((v) => v.downloadBytes).find((x): x is number => typeof x === "number" && x > 0);
  return b ? `${lead} 약 ${(b / 1e9).toFixed(1)}GB` : "";
};

/**
 * 새 계열의 웹 기존값(엔진이 메타를 안 보내거나 일부만 보낼 때 항목별로 채움). 엔진이 보낸 유효한 값이 항상 먼저다.
 * 카드(engineView familyInfo)와 생성 화면 버튼(familyButtons)이 같은 newFamilyMeta로 판정한다 — 둘이 다르게 보이지 않게.
 */
const WEB_NEW_FAMILY_META: Record<string, { use: "commercial" | "personal"; license: string; description: string }> = {
  "sdxl-lightning-4step": { use: "commercial", license: "CreativeML Open RAIL++-M(사용 제한 적용)", description: "정사각 1024만" },
  "realvisxl-v5": { use: "commercial", license: "CreativeML Open RAIL++-M(사용 제한 적용)", description: "정사각 1024만 · 50단계라 한 장이 더 오래 걸림" },
  "animagine-xl4": { use: "commercial", license: "CreativeML Open RAIL++-M(사용 제한 적용)", description: "정사각 1024만 · 태그처럼 짧은 글을 잘 읽음" },
};
export type NewFamilyMeta = { use: "commercial" | "personal" | null; license: string; description: string };
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** 새 계열 메타 — use는 엔진의 유효한 값(commercial·personal) → 웹 기존값 → null, license·description도 항목마다 엔진 값 → 웹 기존값 */
export function newFamilyMeta(fam: Pick<ModelFamily, "id"> & { use?: unknown; license?: unknown; description?: unknown }): NewFamilyMeta {
  const web = WEB_NEW_FAMILY_META[fam.id];
  const use = fam.use === "personal" || fam.use === "commercial" ? fam.use : web?.use ?? null;
  return { use, license: text(fam.license) || web?.license || "", description: text(fam.description) || web?.description || "" };
}

/**
 * 새 계열 버튼 앞에 붙일 강점 한마디(2026-11-28 주인님 「셋째부터 진행해」 — 세 SDXL 모델 설명이 이름 빼고 같아 고르기 어려움).
 * 아는 계열은 정해 둔 문구, 모르는 계열은 엔진 description의 첫 문장(짧게). 둘 다 없으면 없음
 */
const FAMILY_STRENGTH: Record<string, string> = {
  "sdxl-lightning-4step": "⚡ 4단계로 빠름",
  "realvisxl-v5": "📷 사실적 인물·풍경",
  "animagine-xl4": "🎨 애니·일러스트(태그식 짧은 글)",
};
export function familyStrength(fam: Pick<ModelFamily, "id" | "description">): string {
  if (FAMILY_STRENGTH[fam.id]) return FAMILY_STRENGTH[fam.id];
  const first = typeof fam.description === "string" ? fam.description.trim().split(/(?<=[.。!?])\s|입니다\.?\s?/)[0].trim() : "";
  return first.length > 40 ? `${first.slice(0, 39)}…` : first;
}

/** 생성 화면 모델 버튼 — 예전 두 가족 + 엔진이 알려 준 새 계열(tier가 있는 것만, 엔진이 알려 준 순서) */
export function familyButtons(models: ModelState | null | undefined): FamilyButton[] {
  const base: FamilyButton[] = LEGACY.map(([id, label, desc]) => ({ id, label, desc, isNew: false, use: "commercial" }));
  const extra = (models?.families ?? [])
    .filter((fam) => fam && typeof fam.id === "string" && !isLegacyFamily(fam.id) && typeof fam.tier === "number")
    .map((fam): FamilyButton => {
      const use = newFamilyMeta(fam).use; // 카드와 같은 판정
      const useText = use === "personal" ? "개인용(비상업)" : use === "commercial" ? "상업용 가능(사용 제한 적용)" : "사용 조건 확인 전";
      return { id: fam.id, label: `🆕 ${fam.name ?? fam.id}`, desc: [familyStrength(fam), useText, sizeLabel(fam.sizes), downloadText(fam), "직접 고를 때만 사용"].filter(Boolean).join(" · "), isNew: true, use };
    });
  return [...base, ...extra];
}

/** 이 가족이 지금 고를 수 있는가(예전 두 가족은 항상, 새 계열은 엔진 목록에 있을 때만) */
export const familyListed = (models: ModelState | null | undefined, id: string) => isLegacyFamily(id) || familyButtons(models).some((b) => b.id === id);

const familyOf = (models: ModelState | null | undefined, id: string) => (models?.families ?? []).find((x) => x?.id === id) ?? null;

/** 이 가족의 글 읽는 방식(SDXL 계열 = unet-ckpt). 모르면 null */
export const familyKind = (models: ModelState | null | undefined, id: string): string | null => familyOf(models, id)?.kind ?? null;

/** 이 가족이 그릴 수 있는 비율 버튼(id). null = 제한 없음(예전 세 가지 모두) */
export function familySizeIds(models: ModelState | null | undefined, id: string): string[] | null {
  const sizes = familyOf(models, id)?.sizes;
  if (!Array.isArray(sizes) || !sizes.length) return null;
  return SIZE_CHOICES.filter((c) => sizes.some((s) => s.width === c.width && s.height === c.height)).map((c) => c.id);
}

/** 실제로 쓸 비율 — 회원이 고른 비율(저장된 값)은 그대로 두고, 이 가족이 못 그리면 이번에만 첫 허용 비율 */
export function effectiveSizeId(chosen: string, allowed: string[] | null): string {
  return !allowed || !allowed.length || allowed.includes(chosen) ? chosen : allowed[0];
}

/** 짧은 글만 읽는 모델(SDXL 계열 CLIP 약 75토큰)의 단어 안내 기준 */
export const SHORT_PROMPT_WORDS = 60;
export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
