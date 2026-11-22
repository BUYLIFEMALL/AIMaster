// OpenAI 이미지 편집·생성 호출 — 2026-11-20, CC-SNS-01, R3 3-A(Master msg_5bb366291b3e·msg_dc66f129c110). 이 앱 전용(공용 등록 없음).
// 근거(공식 문서, https://developers.openai.com/api/reference/resources/images/methods/edit — 2026-11-20 읽음):
//   POST /v1/images/edits · 본문 application/json · images[]의 각 항목은 { image_url: 「완전한 주소 또는 base64 data URL」 } · 최대 16장 · 최소 1장
//   model·prompt(최대 32000자)·size·quality·n은 본문 최상위 · GPT 이미지 모델은 결과를 data[].b64_json으로 준다(url은 GPT 이미지 모델에 없음) · 기본 형식 png
// 2026-11-23: 사진이 없으면 POST /v1/images/generations(같은 model·prompt·size·quality·n, 같은 응답 모양 — 공식 문서 확인).
// 지키는 것: 회원 본인 키만(부르는 쪽이 넘긴다) · SDK 없이 fetch 한 번 · 재시도 0(유료 이중 과금 방지) · 시간 제한 · 원문 오류 글·키는 밖으로 내보내지 않는다.
// ★ 실제 호출로 확인하지 않았다(유료 — 승인 전). data URL 이미지의 허용 형식(png·jpeg·webp)은 문서에 적혀 있지 않다.

export const OPENAI_IMAGES_EDIT_URL = "https://api.openai.com/v1/images/edits";
export const OPENAI_IMAGES_GENERATE_URL = "https://api.openai.com/v1/images/generations";
export const OPENAI_MAX_IMAGES = 16;

export type OpenAIImageErrorCode = "INVALID_KEY" | "RATE_LIMITED" | "QUOTA_EXCEEDED" | "BAD_REQUEST" | "SAFETY_BLOCKED" | "SERVER_ERROR" | "TIMEOUT" | "NETWORK" | "NO_IMAGE";

const MESSAGE: Record<OpenAIImageErrorCode, string> = {
  INVALID_KEY: "OpenAI API 키가 올바르지 않거나 이 모델을 쓸 권한이 없습니다. 「API키등록·플랫폼연동」에서 본인 OpenAI 키를 확인해 주세요(조직 인증이 필요한 경우가 있습니다).",
  RATE_LIMITED: "OpenAI 요청이 잠시 몰렸습니다. 잠시 뒤 다시 시도해 주세요.",
  QUOTA_EXCEEDED: "OpenAI 사용 한도나 결제 잔액이 부족합니다. OpenAI 결제 설정을 확인해 주세요.",
  BAD_REQUEST: "OpenAI가 이 요청을 처리하지 못했습니다. 참고 사진이나 설정을 바꿔 다시 시도해 주세요.",
  SAFETY_BLOCKED: "OpenAI 안전 정책에 걸려 이미지를 만들지 않았습니다. 장면 설명이나 사진을 바꿔 다시 시도해 주세요.",
  SERVER_ERROR: "OpenAI 서버 오류로 이미지를 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
  TIMEOUT: "OpenAI 이미지 생성이 제한 시간 안에 끝나지 않았습니다. 요금이 이미 청구됐을 수 있어 자동으로 다시 시도하지 않았습니다.",
  NETWORK: "OpenAI에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
  NO_IMAGE: "OpenAI 응답에 이미지가 없었습니다. 다시 시도해 주세요.",
};

export class OpenAIImageError extends Error {
  readonly code: OpenAIImageErrorCode;
  constructor(code: OpenAIImageErrorCode) {
    super(MESSAGE[code]);
    this.name = "OpenAIImageError";
    this.code = code;
  }
}

export type OpenAIImageRequest = {
  apiKey: string;
  model: string;
  prompt: string;
  /** data URL(data:image/...;base64,...) — 16장 이하. 없으면 생성 API */
  images: string[];
  size: string;
  quality: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
};

/** 오류 응답을 종류로 가른다(본문의 구조적 code만 본다 — 문장은 보지 않는다) */
async function classify(res: Response): Promise<OpenAIImageErrorCode> {
  let code = "";
  try {
    const j = (await res.json()) as { error?: { code?: unknown; type?: unknown } };
    code = typeof j?.error?.code === "string" ? j.error.code : typeof j?.error?.type === "string" ? j.error.type : "";
  } catch { /* 본문이 JSON이 아님 — 상태 번호로만 판단 */ }
  if (res.status === 401 || res.status === 403 || code === "invalid_api_key") return "INVALID_KEY";
  if (code === "insufficient_quota" || code === "billing_hard_limit_reached") return "QUOTA_EXCEEDED";
  if (res.status === 429) return "RATE_LIMITED";
  if (code === "moderation_blocked" || code === "content_policy_violation") return "SAFETY_BLOCKED";
  if (res.status >= 500) return "SERVER_ERROR";
  return "BAD_REQUEST";
}

/** 편집(사진 있음) 또는 생성(사진 없음) 호출 한 번. 성공하면 PNG base64를 돌려준다. 실패는 OpenAIImageError(고정 한국어 문장)로 던진다 */
export async function generateOpenAIImage(req: OpenAIImageRequest): Promise<{ base64: string; mimeType: string }> {
  const { apiKey, model, prompt, images, size, quality, timeoutMs = 240_000, fetchImpl = fetch, signal } = req;
  if (!apiKey || !apiKey.trim()) throw new OpenAIImageError("INVALID_KEY");
  if (images.length > OPENAI_MAX_IMAGES) throw new OpenAIImageError("BAD_REQUEST");
  if (!prompt || prompt.length > 32000) throw new OpenAIImageError("BAD_REQUEST");

  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([timeout, signal]) : timeout;
  let res: Response;
  try {
    res = await fetchImpl(images.length ? OPENAI_IMAGES_EDIT_URL : OPENAI_IMAGES_GENERATE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey.trim()}` },
      body: JSON.stringify({ model, prompt, ...(images.length ? { images: images.map((image_url) => ({ image_url })) } : {}), size, quality, n: 1 }),
      signal: combined,
    });
  } catch {
    throw new OpenAIImageError(timeout.aborted ? "TIMEOUT" : "NETWORK");
  }
  if (!res.ok) throw new OpenAIImageError(await classify(res));

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new OpenAIImageError(timeout.aborted ? "TIMEOUT" : "NO_IMAGE");
  }
  const b64 = (data as { data?: { b64_json?: unknown }[] })?.data?.[0]?.b64_json;
  if (typeof b64 !== "string" || !b64 || !/^[A-Za-z0-9+/]+=*$/.test(b64)) throw new OpenAIImageError("NO_IMAGE");
  return { base64: b64, mimeType: "image/png" };
}
