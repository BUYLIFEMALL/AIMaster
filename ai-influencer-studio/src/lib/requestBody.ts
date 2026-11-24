// 요청 본문 보호 — 2026-11-24, CC-SNS-01(마스터 플랜 AIF-20261118-W01y).
// 첫째, 캡션·기록 요청에는 사진 4종(얼굴·장소·상품·직전 결과)을 싣지 않는다. 서버가 쓰지 않는 값이라 결과는 같고 본문만 줄어든다.
// 둘째, 기록 저장 본문이 상한을 넘으면 만들지 않는다(null) — 부르는 쪽은 보내지 않고 미저장 안내를 띄운다.

const PHOTO_KEYS = ["personImage", "placeImage", "productImages", "lastResultImage"] as const;
type PhotoKey = (typeof PHOTO_KEYS)[number];

/** 플랫폼 요청 본문 한도(공식 문서 「4.5 MB」, 단위 미기재)보다 낮게 잡은 상한 — 바이트 */
export const HISTORY_REQUEST_MAX_BYTES = 4_400_000;

/** 사진 4종을 뺀 사본(원본은 그대로) */
export function textOnlyConfig<T extends object>(config: T | null | undefined): Omit<T, PhotoKey> {
  const out = { ...(config ?? {}) } as Record<string, unknown>;
  for (const k of PHOTO_KEYS) delete out[k];
  return out as Omit<T, PhotoKey>;
}

/** 기록 저장(POST /api/history) 본문. 상한을 넘으면 null */
export function historyRequestBody(input: { image: string; captions: string[]; config: object | null | undefined; summary: string }): string | null {
  const body = JSON.stringify({ image: input.image, captions: input.captions, config: textOnlyConfig(input.config), summary: input.summary });
  return new TextEncoder().encode(body).length > HISTORY_REQUEST_MAX_BYTES ? null : body;
}
