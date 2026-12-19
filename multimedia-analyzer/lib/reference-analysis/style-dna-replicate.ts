import "server-only";
import { readBounded } from "./read-bounded-body";

// Replicate 공용 호출 조각(2026-12-09 주인님 지시: 연동 화면에 Replicate 키 칸 추가, FLUX.2 pro는 Replicate 키로).
// 근거: Replicate 공식 black-forest-labs/flux-2-pro API 스키마·가격(2026-12-09 열람), 입력 파일 문서(data URI 허용),
// AIMaster 이미지 연동 기준 프로그램 ai-image-studio/lib/providers/adapters/replicate.ts(같은 주소·Prefer: wait 방식).
// - POST https://api.replicate.com/v1/models/<모델>/predictions, Authorization: Bearer <키>, Prefer: wait=<초>
// - 결과(output)는 이미지 주소 하나(replicate.delivery). 끝나지 않았으면 urls.get으로 상태를 다시 읽는다.
// - 응답을 잃으면 생성·과금 여부를 알 수 없으므로 자동으로 다시 보내지 않는다.
export const replicateApiBase = "https://api.replicate.com/v1/";
export const replicateEndpoint = (model: string) => `${replicateApiBase}models/${model}/predictions`;
export const replicateHeaders = (apiKey: string, waitSeconds?: number) => ({
  "content-type": "application/json", accept: "application/json", authorization: `Bearer ${apiKey}`,
  ...(waitSeconds && { prefer: `wait=${waitSeconds}` }),
});
export const replicateReferenceUri = (reference: Buffer) => `data:image/webp;base64,${reference.toString("base64")}`;

const deliveryHost = /^(?:[a-z0-9-]+\.)*replicate\.delivery$/;
const contentPolicy = /nsfw|sensitive|flagged|safety|content[ _-]?policy|moderat/i;
const maxPredictionBytes = 64 * 1024;

export type ReplicateRejection = "content_rejected" | "provider_busy" | "provider_rejected" | "provider_credit_exhausted";
/** 공급자가 요청을 받고 거절했을 때의 분류(응답 본문은 짧게만 읽고 남기지 않는다). */
export async function replicateRejection(response: Response, signal: AbortSignal): Promise<ReplicateRejection> {
  const raw = await readBounded(response.body, 4096, signal).catch(() => undefined);
  const text = raw?.toString("utf8") ?? "";
  if (response.status === 402) return "provider_credit_exhausted";
  if (response.status === 429) return "provider_busy";
  if (response.status === 422 && contentPolicy.test(text)) return "content_rejected";
  return "provider_rejected";
}

export type ReplicatePrediction = {
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: unknown; error?: unknown; get?: string; cancel?: string;
};
const statuses = new Set(["starting", "processing", "succeeded", "failed", "canceled"]);
const apiAddress = (value: unknown) => {
  if (typeof value !== "string") return undefined;
  const address = new URL(value);
  return address.protocol === "https:" && address.hostname === "api.replicate.com" && !address.port && !address.username
    && !address.password ? address.href : undefined;
};

/** 공급자가 보낸 본문이 전송 중에 끊김. 이미 생성·과금됐을 수 있어 호출부가 「결과 유실」로 다룬다(형식 오류와 구분). */
export class ReplicateBodyLostError extends Error {}
const readBody = (response: Response, limit: number, signal: AbortSignal) =>
  readBounded(response.body, limit, signal).catch(() => { throw new ReplicateBodyLostError("Replicate body lost"); });

/** 예측(prediction) 응답 본문을 읽어 필요한 칸만 꺼낸다. 형식이 틀리면 예외(호출부가 invalid_model_response로 바꾼다). */
export async function readReplicatePrediction(response: Response, signal: AbortSignal): Promise<ReplicatePrediction> {
  const raw = await readBody(response, maxPredictionBytes, signal);
  if (!raw?.length) throw new Error("Empty Replicate prediction");
  const payload = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
  const status = payload?.status;
  if (typeof status !== "string" || !statuses.has(status)) throw new Error("Unexpected Replicate status");
  const urls = payload.urls as Record<string, unknown> | undefined;
  return { status: status as ReplicatePrediction["status"], output: payload.output, error: payload.error,
    get: apiAddress(urls?.get), cancel: apiAddress(urls?.cancel) };
}

export const replicateFailureCode = (prediction: ReplicatePrediction): "content_rejected" | "provider_rejected" =>
  typeof prediction.error === "string" && contentPolicy.test(prediction.error) ? "content_rejected" : "provider_rejected";

export type ReplicateImageMime = "image/png" | "image/jpeg" | "image/webp";
/** 끝난 예측의 결과 주소에서 이미지 바이트를 받는다. 결과는 주소 하나(또는 한 개짜리 배열)만 받는다.
 *  mimes는 받을 형식(기본 PNG만. 출력 형식 칸이 없는 FLUX 3·3.1은 PNG·JPEG·WebP). */
export async function replicateImageBytes(output: unknown, maxBytes: number, send: typeof fetch, signal: AbortSignal,
  mimes: readonly ReplicateImageMime[] = ["image/png"]): Promise<Buffer> {
  const url = Array.isArray(output) ? (output.length === 1 ? output[0] : undefined) : output;
  if (typeof url !== "string" || !url) throw new Error("Missing Replicate output");
  const address = new URL(url);
  if (address.protocol !== "https:" || address.port || address.username || address.password || !deliveryHost.test(address.hostname)) {
    throw new Error("Unexpected Replicate output address");
  }
  const file = await send(address.href, { signal, cache: "no-store", credentials: "omit", redirect: "error", headers: { accept: mimes.join(", ") } });
  const type = file.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!file.ok || (!mimes.includes(type as ReplicateImageMime) && type !== "application/octet-stream")) {
    void file.body?.cancel().catch(() => undefined);
    throw new Error("Unexpected Replicate output response");
  }
  const bytes = await readBody(file, maxBytes, signal);
  if (!bytes?.length) throw new Error("Empty Replicate output");
  return bytes;
}
