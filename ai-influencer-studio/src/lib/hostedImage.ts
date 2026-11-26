// Replicate·fal 이미지 호출 — 2026-11-23, CC-SNS-01, 주인님 「Replicate와 fal 둘다 선택해서 생성할수 있는 선택지를 줘」. 이 앱 전용(공용 등록 없음).
// 근거(공식 문서·모델 명세, 2026-11-23 읽음):
//   Replicate: POST /v1/models/{소유자}/{모델}/predictions · Cancel-After · 256KB 넘는 파일은 주소로(POST /v1/files) · 결과는 replicate.delivery(1시간)
//   fal: POST https://fal.run/{모델} · Authorization: Key · X-Fal-No-Retry · X-Fal-Store-IO · 파일 만료 머리글 · sync_mode면 data URI · 파일은 fal.media
// 지키는 것
//  * 부르는 쪽이 넘긴 회원 본인 키만 쓴다. 유료 요청은 한 번 — 실패해도 다시 보내거나 다른 플랫폼으로 넘기지 않는다.
//  * 돈이 들지 않는 작업 상태 조회만 제한 시간 안에서 되풀이한다. 조회·파일 주소는 우리가 만들거나 정해진 앞부분인지 확인한다.
//  * 결과는 허용 도메인의 https에서만, 키 없이, 40MB까지 바로 내려받고 파일 서명으로 형식을 정한다.
//  * 공급자 오류 원문·키는 밖으로 내보내지 않는다.
// ★ 실제 호출로 확인하지 않았다(유료 — 주인님 동행 시험 전).
import { HOSTED_LIMITS, type HostedFamily, type HostedProvider } from "./imageModels";
import { sniffImageKind } from "./referenceImage";

const REPLICATE_API = "https://api.replicate.com/v1";
const REPLICATE_INLINE_MAX = 256 * 1024;
const RESULT_MAX_BYTES = 40 * 1024 * 1024;
const CLEANUP_TIMEOUT_MS = 5_000;

export type HostedImageErrorCode =
  | "INVALID_KEY" | "FORBIDDEN" | "QUOTA_EXCEEDED" | "RATE_LIMITED" | "MODEL_UNAVAILABLE" | "BAD_REQUEST"
  | "SAFETY_BLOCKED" | "FAILED" | "SERVER_ERROR" | "TIMEOUT" | "NETWORK" | "NO_IMAGE";

const CHARGED = " 요금이 이미 청구됐을 수 있어 자동으로 다시 시도하지 않았습니다.";
const MESSAGE: Record<HostedImageErrorCode, string> = {
  INVALID_KEY: "API 키가 올바르지 않습니다. 「API키등록·플랫폼연동」에서 본인 키를 확인해 주세요.",
  FORBIDDEN: "키에 이 모델을 쓸 권한이 없거나 계정 사용 한도에 걸렸습니다. 그 플랫폼의 계정·결제 설정을 확인해 주세요.",
  QUOTA_EXCEEDED: "잔액이 부족합니다. 그 플랫폼에서 충전한 뒤 다시 시도해 주세요.",
  RATE_LIMITED: "요청 한도에 걸렸습니다(잔액이 적으면 한도가 낮아집니다). 잠시 뒤 다시 시도해 주세요.",
  MODEL_UNAVAILABLE: "에서 이 모델을 지금 쓸 수 없습니다. 다른 모델을 골라 주세요.",
  BAD_REQUEST: "에서 이 요청을 처리하지 못했습니다. 참고 사진이나 설정을 바꿔 다시 시도해 주세요.",
  SAFETY_BLOCKED: "안전 정책에 걸려 이미지를 만들지 않았습니다. 장면 설명이나 사진을 바꿔 다시 시도해 주세요.",
  FAILED: "에서 생성이 실패했습니다. 사진·장면 설명을 바꾸거나 다른 모델로 시도해 주세요.",
  SERVER_ERROR: "서버 오류로 이미지를 받지 못했습니다." + CHARGED,
  TIMEOUT: "이미지 생성이 제한 시간 안에 끝나지 않았습니다." + CHARGED,
  NETWORK: "연결이 끊겨 이미지를 받지 못했습니다." + CHARGED,
  NO_IMAGE: "응답에서 쓸 수 있는 이미지를 받지 못했습니다." + CHARGED,
};
const NAME: Record<HostedProvider, string> = { replicate: "Replicate", fal: "fal" };

export class HostedImageError extends Error {
  readonly code: HostedImageErrorCode;
  constructor(provider: HostedProvider, code: HostedImageErrorCode) {
    const text = MESSAGE[code];
    super(NAME[provider] + (text.startsWith("에서") ? "" : " ") + text);
    this.name = "HostedImageError";
    this.code = code;
  }
}

export type HostedImageRequest = {
  apiKey: string;
  provider: HostedProvider;
  family: HostedFamily;
  prompt: string;
  /** 검사를 통과한 data URL */
  images: string[];
  aspectRatio: string;
  timeoutMs?: number;
  pollMs?: number;
  fetchImpl?: typeof fetch;
};

/** 1536×1536 이하(값이 2배가 되는 구간 아래)에서 비율을 그대로 */
const SEEDREAM_SIZE: Record<string, { width: number; height: number }> = {
  "1:1": { width: 1440, height: 1440 },
  "9:16": { width: 1080, height: 1920 },
  "3:4": { width: 1248, height: 1664 },
  "16:9": { width: 1920, height: 1080 },
};
const FAL_SIZE_PRESET: Record<string, string> = { "1:1": "square_hd", "9:16": "portrait_16_9", "3:4": "portrait_4_3", "16:9": "landscape_16_9" };

const REPLICATE_MODEL: Partial<Record<HostedFamily, string>> = { seedream: "bytedance/seedream-5-pro", grok: "xai/grok-imagine-image-2" };
function replicateInput(family: HostedFamily, prompt: string, images: string[], aspect: string): Record<string, unknown> {
  if (family === "seedream") return { prompt, size: "1K", aspect_ratio: aspect, output_format: "png", ...(images.length ? { image_input: images } : {}) };
  // Grok: 편집(사진 있음)에서는 비율 칸을 무시하고 사진 비율을 따른다
  return { prompt, quality: "medium", resolution: "1k", ...(images.length ? { image: images[0] } : { aspect_ratio: aspect }) };
}

function falRequest(family: HostedFamily, prompt: string, images: string[], aspect: string): { path: string; input: Record<string, unknown> } {
  const base = { prompt, sync_mode: true };
  if (family === "z-image-turbo") {
    return {
      path: images.length ? "fal-ai/z-image/turbo/image-to-image" : "fal-ai/z-image/turbo",
      input: {
        ...base, image_size: FAL_SIZE_PRESET[aspect], output_format: "png", num_images: 1,
        enable_safety_checker: true, enable_prompt_expansion: false,
        ...(images.length ? { image_url: images[0] } : {}),
      },
    };
  }
  const withReferences = images.length ? { ...base, image_urls: images } : base;
  const op = images.length ? "edit" : "text-to-image";
  if (family === "mai") return { path: `microsoft/mai-image-2.7/${op}`, input: { ...withReferences, image_size: FAL_SIZE_PRESET[aspect], resolution: "1K", output_format: "png" } };
  if (family === "seedream" || family === "seedream-55") {
    const version = family === "seedream-55" ? "v5.5" : "v5/pro";
    return { path: `bytedance/seedream/${version}/${op}`, input: { ...withReferences, image_size: SEEDREAM_SIZE[aspect], output_format: "png", num_images: 1 } };
  }
  return { path: `xai/grok-imagine-image/v2.0/${op}`, input: { ...withReferences, aspect_ratio: aspect, quality: "medium", resolution: "1k", output_format: "png", num_images: 1 } };
}

const DATA_URL = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/]+={0,2})$/;

function allowedResultUrl(provider: HostedProvider, value: string): boolean {
  let u: URL;
  try { u = new URL(value); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const root = provider === "replicate" ? "replicate.delivery" : "fal.media";
  return u.hostname === root || u.hostname.endsWith("." + root);
}

/** 이미지 한 장 생성. 실패는 HostedImageError(고정 한국어 문장)로 던진다 */
export async function generateHostedImage(req: HostedImageRequest): Promise<{ base64: string; mimeType: string }> {
  const { provider, family, prompt, images, aspectRatio, timeoutMs = 240_000, pollMs = 2_000, fetchImpl = fetch } = req;
  const fail = (code: HostedImageErrorCode) => new HostedImageError(provider, code);
  const key = req.apiKey?.trim();
  if (!key) throw fail("INVALID_KEY");
  const limit = HOSTED_LIMITS[provider][family];
  if (!limit || !prompt || prompt.length > limit.promptMax || images.length > limit.maxRefs || !SEEDREAM_SIZE[aspectRatio]) throw fail("BAD_REQUEST");

  // 올리기·생성·조회·내려받기가 제한 시간 하나를 같이 쓴다(라우트 300초 안)
  const timeout = AbortSignal.timeout(timeoutMs);
  const call = async (url: string, init: RequestInit = {}): Promise<Response> => {
    try {
      return await fetchImpl(url, { ...init, signal: timeout });
    } catch {
      throw fail(timeout.aborted ? "TIMEOUT" : "NETWORK");
    }
  };
  const readJson = async (res: Response): Promise<any> => {
    try { return await res.json(); } catch { throw fail(timeout.aborted ? "TIMEOUT" : "NO_IMAGE"); }
  };
  const check = async (res: Response) => {
    if (res.ok) return;
    const s = res.status;
    if (s === 401) throw fail("INVALID_KEY");
    if (s === 402) throw fail("QUOTA_EXCEEDED");
    if (s === 403) throw fail("FORBIDDEN");
    if (s === 404) throw fail("MODEL_UNAVAILABLE");
    if (s === 429) throw fail("RATE_LIMITED");
    if (s >= 500) throw fail("SERVER_ERROR");
    let blocked = false;
    try {
      const detail = ((await res.json()) as { detail?: unknown }).detail;
      blocked = Array.isArray(detail) && detail.some((d) => d?.type === "content_policy_violation");
    } catch { /* 본문이 JSON이 아님 */ }
    throw fail(blocked ? "SAFETY_BLOCKED" : "BAD_REQUEST");
  };

  const toImage = (bytes: Buffer) => {
    if (bytes.length > RESULT_MAX_BYTES) throw fail("NO_IMAGE");
    const kind = sniffImageKind(bytes);
    if (kind !== "png" && kind !== "jpeg" && kind !== "webp") throw fail("NO_IMAGE");
    return { base64: bytes.toString("base64"), mimeType: `image/${kind}` };
  };
  const receive = async (value: unknown) => {
    if (typeof value !== "string") throw fail("NO_IMAGE");
    if (value.startsWith("data:")) {
      const m = DATA_URL.exec(value);
      if (!m) throw fail("NO_IMAGE");
      return toImage(Buffer.from(m[2], "base64"));
    }
    if (!allowedResultUrl(provider, value)) throw fail("NO_IMAGE");
    const res = await call(value, { redirect: "error" });   // 키 머리글 없음
    if (!res.ok || !res.body) throw fail("NO_IMAGE");
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    try {
      for (;;) {
        const { done, value: part } = await reader.read();
        if (done) break;
        size += part.byteLength;
        if (size > RESULT_MAX_BYTES) {
          void reader.cancel().catch(() => undefined);
          throw fail("NO_IMAGE");
        }
        chunks.push(part);
      }
    } catch (e) {
      if (e instanceof HostedImageError) throw e;
      throw fail(timeout.aborted ? "TIMEOUT" : "NETWORK");
    }
    return toImage(Buffer.concat(chunks));
  };

  if (provider === "fal") {
    const { path, input } = falRequest(family, prompt, images, aspectRatio);
    const res = await call(`https://fal.run/${path}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${key}`,
        "Content-Type": "application/json",
        "X-Fal-No-Retry": "1",
        "X-Fal-Store-IO": "0",
        "X-Fal-Object-Lifecycle-Preference": JSON.stringify({ expiration_duration_seconds: 3600 }),
      },
      body: JSON.stringify(input),
    });
    await check(res);
    const result = await readJson(res);
    if (family === "z-image-turbo" && result?.has_nsfw_concepts?.[0] === true) throw fail("SAFETY_BLOCKED");
    return receive(result?.images?.[0]?.url);
  }

  const auth = { Authorization: `Bearer ${key}` };
  const uploaded: string[] = [];
  try {
    const sent: string[] = [];
    for (const src of images) {
      const m = DATA_URL.exec(src);
      if (!m) throw fail("BAD_REQUEST");
      const bytes = Buffer.from(m[2], "base64");
      if (bytes.length <= REPLICATE_INLINE_MAX) { sent.push(src); continue; }
      const form = new FormData();
      form.append("content", new Blob([new Uint8Array(bytes)], { type: m[1] }), `reference.${m[1].split("/")[1]}`);
      const up = await call(`${REPLICATE_API}/files`, { method: "POST", headers: auth, body: form });
      await check(up);
      const file = await readJson(up);
      if (typeof file?.id === "string" && /^[\w-]+$/.test(file.id)) uploaded.push(file.id);
      const url = file?.urls?.get;
      if (typeof url !== "string" || !url.startsWith(`${REPLICATE_API}/files/`)) throw fail("BAD_REQUEST");
      sent.push(url);
    }

    const created = await call(`${REPLICATE_API}/models/${REPLICATE_MODEL[family]}/predictions`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json", Prefer: "wait=55", "Cancel-After": `${Math.max(5, Math.ceil(timeoutMs / 1000))}s` },
      body: JSON.stringify({ input: replicateInput(family, prompt, sent, aspectRatio) }),
    });
    await check(created);
    let job = await readJson(created);
    const id = job?.id;

    while (job?.status === "starting" || job?.status === "processing") {
      if (typeof id !== "string" || !/^\w+$/.test(id)) throw fail("NO_IMAGE");
      await new Promise((resolve) => setTimeout(resolve, pollMs));
      if (timeout.aborted) throw fail("TIMEOUT");
      try {
        // 응답의 urls.get은 쓰지 않는다 — 키는 우리가 만든 주소로만 보낸다
        const res = await call(`${REPLICATE_API}/predictions/${id}`, { headers: auth });
        if (res.status === 429 || res.status >= 500) continue;
        await check(res);
        job = await readJson(res);
      } catch (e) {
        if (e instanceof HostedImageError && e.code === "NETWORK") continue;   // 조회만 다시
        throw e;
      }
    }

    if (job?.status === "canceled" || job?.status === "aborted") throw fail("TIMEOUT");
    if (job?.status === "failed") throw fail(typeof job.error === "string" && /\bE005\b/.test(job.error) ? "SAFETY_BLOCKED" : "FAILED");
    if (job?.status !== "succeeded") throw fail("NO_IMAGE");
    return await receive(Array.isArray(job.output) ? job.output[0] : job.output);
  } finally {
    // 올린 참고 사진은 바로 지운다(실패해도 Replicate가 만료 처리)
    await Promise.allSettled(uploaded.map((id) => fetchImpl(`${REPLICATE_API}/files/${id}`, { method: "DELETE", headers: auth, signal: AbortSignal.timeout(CLEANUP_TIMEOUT_MS) })));
  }
}
