// 용도 프리셋 — 이 프로그램 고유의 그림 설명 틀(다른 프로그램과 공유하지 않는다). 엔진은 영문만 읽으므로 틀도 영문이다.
// 기본 모델 가족은 P0 평가 결과(docs/analysis-free-image-automation-20261119/P0_RESULTS.md 8·11절)를 따른다.
// v1.02(2026-11-24): 틀은 구도·여백만 맡고, 문체(실사·일러스트 등)는 화풍(artStyles.ts)이 맡는다. 화풍을 고르지 않으면 용도의 기본 화풍.

import { findArtStyle, type ArtStyleId } from "./artStyles.ts";

export type PresetId = "photo" | "product" | "thumbnail" | "illustration";

export type Preset = {
  id: PresetId;
  label: string;
  emoji: string;
  hint: string;
  /** 기본 모델 가족(엔진의 family id) */
  family: "z-image-turbo" | "flux2-klein-4b";
  /** 화풍을 따로 고르지 않았을 때 쓰는 화풍 */
  style: ArtStyleId;
  /** {subject} 자리에 사용자가 적은 영문 설명(+화풍)이 들어간다 — 구도·여백만 적는다 */
  frame: string;
  /** 설명 칸에 보여 줄 영문 예시 */
  example: string;
};

export const PRESETS: readonly Preset[] = [
  {
    id: "photo",
    label: "실사·블로그",
    emoji: "📷",
    hint: "글 대표 사진처럼 자연스러운 실제 사진 느낌",
    family: "z-image-turbo",
    style: "photo",
    frame: "{subject}, natural everyday scene, sharp focus, true-to-life colors, no text, no watermark",
    example: "a cozy cafe table with a latte and an open notebook by the window",
  },
  {
    id: "product",
    label: "상품 배경",
    emoji: "🛍",
    hint: "상품을 올려 둘 깔끔한 배경, 가운데는 비워 둠",
    family: "flux2-klein-4b",
    style: "photo",
    frame: "{subject}, clean product backdrop, empty space in the center for a product, soft studio lighting, uncluttered, no text, no watermark",
    example: "a light marble tabletop with soft green leaves at the edges",
  },
  {
    id: "thumbnail",
    label: "썸네일 구도",
    emoji: "🎬",
    hint: "제목을 얹을 빈 자리가 있는 강한 구도",
    family: "flux2-klein-4b",
    style: "cinematic",
    frame: "{subject}, bold eye-catching composition, strong contrast, large empty area on one side for a title, no text, no watermark",
    example: "a surprised chef holding a steaming pot in a bright kitchen",
  },
  {
    id: "illustration",
    label: "일러스트",
    emoji: "🎨",
    hint: "단순한 모양과 부드러운 색의 그림",
    family: "flux2-klein-4b",
    style: "illustration",
    frame: "{subject}, simple shapes, soft harmonious colors, no text, no watermark",
    example: "a small house on a hill under a starry night sky",
  },
];

export const findPreset = (id: unknown): Preset | null => PRESETS.find((p) => p.id === id) ?? null;

/** 화면에 보이는 비율 세 가지(엔진 허용 크기와 같은 순서) */
export const SIZE_CHOICES = [
  { id: "wide", label: "가로 16:9", width: 1280, height: 720 },
  { id: "square", label: "정사각 1:1", width: 1024, height: 1024 },
  { id: "tall", label: "세로 9:16", width: 720, height: 1280 },
] as const;
export const findSize = (id: unknown) => SIZE_CHOICES.find((s) => s.id === id) ?? null;

const PERSON = /\b(person|people|man|men|woman|women|girl|boy|child|children|kid|kids|baby|family|couple|student|teacher|worker|chef|doctor|nurse|model|customer|friend|friends|portrait|face|she|he)\b/i;
// 어느 나라·지역 사람인지 이미 적은 설명에는 기본값을 붙이지 않는다(해외 인물·장소를 그리려는 뜻을 바꾸지 않는다).
const ORIGIN =
  /\b(korean?|asian?|japan(ese)?|chin(a|ese)|taiwan(ese)?|vietnam(ese)?|thai(land)?|filipin[oa]|indonesian?|malaysian?|mongolian?|indian?|americ(a|an)|usa|canad(a|ian)|mexic(o|an)|brazil(ian)?|argentin(a|e|ian)|europe(an)?|british|english|scottish|irish|french|france|german(y)?|ital(y|ian)|spanish|spain|portuguese|dutch|swedish|norwegian|danish|finnish|polish|russian?|greek|turk(ey|ish)|arab(ic|ian)?|egypt(ian)?|iran(ian)?|israeli|african?|nigerian?|kenyan?|ethiopian?|australian?|latin[oa]?|hispanic|caucasian|western|foreign(er)?|black|white|blonde)\b/i;

/** 사람이 나오는 설명이고 어느 나라 사람인지 적지 않았으면 한국인으로 그리게 한다(플랫폼 공통 원칙). */
export function withKoreanDefault(subject: string): string {
  return PERSON.test(subject) && !ORIGIN.test(subject) ? `${subject}, Korean people` : subject;
}

/** 프리셋 틀에 사용자 설명과 화풍을 끼워 엔진에 보낼 영문 설명을 만든다(화풍을 안 고르거나 모르는 값이면 용도의 기본 화풍). */
export function buildPrompt(preset: Preset, subject: string, styleId?: unknown): string {
  const clean = subject.replace(/\s+/g, " ").trim().replace(/[.,;\s]+$/, "");
  const style = findArtStyle(styleId) ?? findArtStyle(preset.style);
  const head = style ? `${withKoreanDefault(clean)}, ${style.en}` : withKoreanDefault(clean);
  // 함수로 넘겨 설명을 글자 그대로 끼운다. 문자열로 넘기면 설명 속 달러 기호 치환 패턴($' $& $` 등)을
  // 자바스크립트가 치환 기호로 읽어 틀이 겹쳐 붙는다(MacMini 반례, Master msg_35d38beca2aa).
  return preset.frame.replace("{subject}", () => head);
}

/** 엔진의 /image-models 응답에서 쓰는 부분 */
export type ModelVariant = { id: string; family: string; status: string; installed?: boolean; recommended?: boolean; familyRecommended?: boolean; tight?: boolean; reason?: string; quant?: string; familyName?: string; note?: string; recVramGB?: number; downloadBytes?: number };
export type ModelState = { recommendedId?: string | null; defaultId?: string | null; installed?: string[]; reason?: string; families?: ModelFamily[] };
/** 그림 모델 가족. tier·kind·use·sizes는 엔진 0.9.2가 ?families=all 응답의 새 계열에만 붙인다(기존 두 가족은 칸 없음) */
export type ModelFamily = { id: string; name?: string; license?: string; description?: string; tier?: number; kind?: string; use?: "commercial" | "personal"; sizes?: { width: number; height: number }[]; variants?: ModelVariant[] };

/**
 * 이 가족에서 쓸 구성 고르기 — 사양 판단은 엔진이 한 것을 그대로 따른다(웹이 사양을 스스로 판단하지 않는다).
 * 순서: 엔진이 이 가족에서 추천한 구성 → 엔진 전체 추천이 이 가족이면 그것 → 받아 둔 구성 가운데 쓸 수 있는 것
 *       → 쓸 수 있는 첫 구성 → 느리지만 되는 첫 구성. 없으면 null(엔진이 정하게 구성 이름을 보내지 않는다).
 */
/** 이 가족의 구성 목록(엔진이 알려 준 순서 그대로, 번호가 있는 것만) — 이미지 생성 화면의 세부 모델 버튼(2026-11-28 주인님 「서브모델은 없는거야?」) */
export function familyVariants(models: ModelState | null | undefined, family: string): ModelVariant[] {
  const rows = (models?.families ?? []).find((f) => f.id === family)?.variants ?? [];
  return rows.filter((r) => r && typeof r.id === "string" && r.id.startsWith(`${family}:`));
}

/**
 * 실제로 보낼 구성 — 회원이 고른 구성이 지금 목록에 있고 쓸 수 있으면(unavailable 아님) 그것, 아니면 자동(pickVariantId).
 * 고른 구성이 엔진에서 사라졌거나 못 쓰게 되면 조용히 자동으로 돌아간다(화면에 「직접 고름」을 보이지 않는다).
 */
export function resolveVariantId(models: ModelState | null | undefined, family: string, chosen: string | null | undefined): { id: string | null; manual: boolean } {
  const pick = chosen ? familyVariants(models, family).find((v) => v.id === chosen && v.status !== "unavailable") : undefined;
  return pick ? { id: pick.id, manual: true } : { id: pickVariantId(models, family), manual: false };
}

export function pickVariantId(models: ModelState | null | undefined, family: string): string | null {
  const rows = (models?.families ?? []).find((f) => f.id === family)?.variants ?? [];
  const usable = rows.filter((r) => r && typeof r.id === "string" && r.status !== "unavailable");
  const installed = new Set(models?.installed ?? []);
  return (
    usable.find((r) => r.familyRecommended)?.id ??
    usable.find((r) => r.id === models?.recommendedId)?.id ??
    usable.find((r) => r.status === "available" && installed.has(r.id) && !r.tight)?.id ??
    usable.find((r) => r.status === "available")?.id ??
    usable[0]?.id ??
    null
  );
}
