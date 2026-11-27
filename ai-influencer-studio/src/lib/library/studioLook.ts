// 저장 캐릭터 → 작업 화면 값(2026-11-28, CC-SNS-01, 주인님 「캐릭터 생성에 관련된 옵션을 넣어」).
// 작업 화면은 표정·포즈·의상을 설명 문장으로 쓴다. 저장값은 목록 번호이므로 「불러와서 사용」 전에 설명 문장으로 바꾸고,
// 직접 입력이 있으면 그 글을 쓴다. 예전에 글로 저장된 값은 그대로 둔다.
import { EXPRESSIONS, OUTFIT_CATEGORIES, POSES, type OptionItem } from "@/data/influencer-options";
import type { Look } from "./model";

/** 의상 목록 — 묶음을 펼친 51가지(에디토리얼 패널과 같은 목록) */
export const OUTFITS: OptionItem[] = OUTFIT_CATEGORIES.flatMap((c) => c.options);

const SHOTS = [
  ["expression", "expressionText", EXPRESSIONS],
  ["pose", "poseText", POSES],
  ["outfit", "outfitText", OUTFITS],
] as const;

export function studioLook(look: Look): Look {
  const out: Look = { ...look };
  for (const [key, textKey, list] of SHOTS) {
    const value = look[textKey] || list.find((o) => o.id === look[key])?.detail || look[key];
    if (value) out[key] = value;
  }
  return out;
}
