import "server-only";
import { readBounded } from "./read-bounded-body";

// fal.ai 공용 호출 조각(2026-12-09 주인님 지시: 생성 키를 fal 키 하나로, AIMaster docs/PLAN_20261209_DREAM_STYLE_DNA_FAL_REPLICATE.md).
// 근거: fal 공식 모델 문서(2026-12-09 열람) — bytedance/seedream/v5.5/text-to-image·/edit, fal-ai/flux-2-pro·/edit.
// - POST https://fal.run/<모델 주소>, Authorization: Key <키>(fal 키는 "아이디:비밀값" 모양)
// - 참조 이미지는 /edit 주소의 image_urls 배열(URL 또는 data URI)
// - sync_mode=true면 결과 이미지가 data URI로 바로 온다(fal 요청 기록에 남지 않음). URL로 오면 fal 미디어 주소만 받는다.
// - 요청 ID(멱등) 머리글은 쓰지 않는다. 응답을 잃으면 생성·과금 여부를 알 수 없으므로 자동으로 다시 보내지 않는다.
export const falBase = "https://fal.run/";
export const falHeaders = (apiKey: string) => ({
  "content-type": "application/json", accept: "application/json", authorization: `Key ${apiKey}`,
});
export const falReferenceUri = (reference: Buffer) => `data:image/webp;base64,${reference.toString("base64")}`;

const canonicalBase64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const mediaHost = /^(?:[a-z0-9-]+\.)*fal\.media$/;

export type FalRejection = "content_rejected" | "provider_busy" | "provider_rejected";
/** 공급자가 요청을 받고 거절했을 때의 분류(응답 본문은 짧게만 읽고 남기지 않는다). */
export async function falRejection(response: Response, signal: AbortSignal): Promise<FalRejection> {
  const raw = await readBounded(response.body, 4096, signal).catch(() => undefined);
  const text = raw?.toString("utf8") ?? "";
  if (/content_policy|moderat|nsfw|SensitiveContent/i.test(text)) return "content_rejected";
  if (response.status === 429) return "provider_busy";
  return "provider_rejected";
}

export type FalImageMime = "image/png" | "image/jpeg" | "image/webp";
/** fal 응답 JSON에서 첫 이미지 바이트를 꺼낸다. mimes는 받을 형식(Seedream 5.5는 PNG만, 새 모델은 PNG·JPEG·WebP).
 *  형식이 틀리면 예외(호출부가 invalid_model_response로 바꾼다). */
export async function falImageBytes(payload: unknown, maxBytes: number, send: typeof fetch, signal: AbortSignal,
  mimes: readonly FalImageMime[] = ["image/png"]): Promise<Buffer> {
  const images = (payload as { images?: unknown })?.images;
  if (!Array.isArray(images) || images.length !== 1) throw new Error("Unexpected fal images");
  const url = (images[0] as { url?: unknown })?.url;
  if (typeof url !== "string" || !url) throw new Error("Missing fal image");
  if (url.startsWith("data:")) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/s.exec(url);
    if (!match || !mimes.includes(match[1] as FalImageMime) || match[2].length > 4 * Math.ceil(maxBytes / 3) || match[2].length % 4 || !canonicalBase64.test(match[2])) {
      throw new Error("Invalid fal data URI");
    }
    const bytes = Buffer.from(match[2], "base64");
    // 같은 바이트를 다르게 적은 비정규 표기(패딩 앞 남는 비트)는 받지 않는다.
    if (!bytes.length || bytes.length > maxBytes || bytes.toString("base64") !== match[2]) throw new Error("Invalid fal image");
    return bytes;
  }
  const address = new URL(url);
  if (address.protocol !== "https:" || address.port || address.username || address.password || !mediaHost.test(address.hostname)) {
    throw new Error("Unexpected fal media address");
  }
  const file = await send(address.href, { signal, cache: "no-store", credentials: "omit", redirect: "error", headers: { accept: mimes.join(", ") } });
  const type = file.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!file.ok || (!mimes.includes(type as FalImageMime) && type !== "application/octet-stream")) {
    void file.body?.cancel().catch(() => undefined);
    throw new Error("Unexpected fal media response");
  }
  const bytes = await readBounded(file.body, maxBytes, signal);
  if (!bytes?.length) throw new Error("Empty fal media");
  return bytes;
}
