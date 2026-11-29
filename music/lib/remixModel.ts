// 2026-11-29 리믹스 Suno 모델 선택(주인님 지시, docs/PLAN_20261129_REMIX_MODEL_SELECT.md).
// 화면(RemixForm, 클라이언트)과 서버 액션이 같은 목록·판정을 쓴다. lib/ai/suno.ts는 server-only라 화면에서 부를 수 없어 따로 둔다.
// 목록은 lib/ai/suno.ts SUNO_MODELS와 같아야 한다(tests/remixModel.test.mjs가 대조).
// 공식 문서(2026-11-29 확인): upload-cover·add-vocals·add-instrumental은 V6·V6_WILD·V6_MINI를 받는다.
// mashup은 문서 페이지가 없어 확인하지 못했으므로 지금처럼 V6로 고정한다.
import type { RemixMode } from "@/types/database.types";

export const REMIX_MODEL_OPTIONS = [
  { id: "V6", label: "V6 (기본·권장)" },
  { id: "V6_WILD", label: "V6 Wild — 더 실험적" },
  { id: "V6_MINI", label: "V6 Mini — 가볍고 빠름" },
] as const;

export type RemixSunoModel = (typeof REMIX_MODEL_OPTIONS)[number]["id"];
export const REMIX_DEFAULT_MODEL: RemixSunoModel = "V6";

/** 이 방식에서 모델을 고를 수 있는가(매시업은 V6 고정). */
export function remixModelSelectable(mode: RemixMode): boolean {
  return mode !== "mashup";
}

/** 폼 값을 리믹스에 쓸 모델로 — 모르는 값·빈 값·매시업은 V6. */
export function pickRemixModel(raw: unknown, mode: RemixMode): RemixSunoModel {
  if (!remixModelSelectable(mode)) return REMIX_DEFAULT_MODEL;
  const found = REMIX_MODEL_OPTIONS.find((m) => m.id === raw);
  return found ? found.id : REMIX_DEFAULT_MODEL;
}
