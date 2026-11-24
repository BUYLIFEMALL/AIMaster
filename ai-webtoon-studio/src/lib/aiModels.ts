// 설정 창의 모델 선택을 실제 생성에 적용하는 규칙(2026-11-24, CC-SNS-01). 브라우저·서버가 함께 쓰는 순수 함수만 둔다.
// 왜: 예전에는 설정 창 값이 저장만 되고 글은 늘 gemini-3.8-flash, 그림은 늘 유료 Gemini를 먼저 불러 회원이 고른 값과 요금·결과가 달랐다.
// 모델 기준: docs/AI_MODEL_CATALOG.md (Gemini 중가 균형 기본 3.8 Flash, 저가 3.5 Flash Lite).

export const TEXT_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"] as const;
export type TextModel = (typeof TEXT_MODELS)[number];
export const DEFAULT_TEXT_MODEL: TextModel = "gemini-3.8-flash";

/** 허용한 글 모델이면 그대로, 아니면(빈 값·옛 이름·임의 문자열) 기본 모델 — 서버가 목록 밖 모델을 부르지 않게 한다 */
export function pickTextModel(value: unknown): TextModel {
  return typeof value === "string" && (TEXT_MODELS as readonly string[]).includes(value) ? (value as TextModel) : DEFAULT_TEXT_MODEL;
}

/** 그림을 유료 Gemini(회원 본인 키)로 먼저 만들지. 「무료 대체 렌더러」를 골랐으면 유료 호출을 건너뛴다 */
export function usesPaidImageModel(imageModel: unknown): boolean {
  return imageModel !== "pollinations-flux";
}
