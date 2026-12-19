import "server-only";
import { trustedOrigins } from "./auth/config";

// 쓰기 요청의 출처·형식·크기 검사(드림 admin-publication-http에서 필요한 부분만 옮김).
function error(status: number, code: string, message: string) {
  return Response.json({ error: message, code }, { status, headers: { "cache-control": "no-store" } });
}

const LOOPBACK_HOST = /^(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?$/;

/**
 * T297-F1: 지금 요청이 들어온 실제 출처(scheme+host). Host 머리글을 등록된 사이트 주소(DREAM_SITE_URL·Vercel 주소)와
 * 대조해 scheme은 등록값에서 가져온다. 이 PC 실행(Vercel 아님)에서만 루프백 http를 허용한다. x-forwarded-* 같은
 * 전달 머리글은 보지 않는다. 같은 host로 scheme이 다른 등록값이 둘 이상이면 판정하지 않고 null(거절)이다.
 */
export function currentRequestOrigin(request: Request, env: Readonly<Record<string, string | undefined>>): string | null {
  const host = (request.headers.get("host") ?? "").trim().toLowerCase();
  if (!host) return null;
  const matches = trustedOrigins(env).filter((origin) => new URL(origin).host === host);
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) return null;
  if (!env.VERCEL && LOOPBACK_HOST.test(host)) return `http://${host}`;
  return null;
}

/**
 * 쓰기 요청 출처·형식 판정(머리글만). Origin은 현재 요청 출처와 정확히 같아야 한다. 별도로 등록된 다른 사이트 주소도 거절한다.
 * Fetch Metadata가 있으면 same-origin이어야 한다.
 */
export function rejectForeignWrite(
  request: Request, env: Readonly<Record<string, string | undefined>>, allowedTypes: readonly string[] = ["application/json"],
): Response | null {
  const fetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const current = currentRequestOrigin(request, env);
  if ((fetchSite !== null && fetchSite !== "same-origin") || !origin || !current || origin !== current) {
    return error(403, "AUTH_ORIGIN_REJECTED", "이 사이트 화면에서 보낸 요청만 받을 수 있어요. 화면을 새로 고친 뒤 다시 시도해 주세요.");
  }
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!allowedTypes.includes(type)) return error(415, "UNSUPPORTED_MEDIA_TYPE", "요청 형식이 올바르지 않아요.");
  return null;
}

/** 본문을 limit 바이트까지만 읽는다. 넘으면 "too-large", UTF-8이 깨졌으면 "invalid". */
export async function readLimitedText(request: Request, limit: number): Promise<string | "too-large" | "invalid"> {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d{1,9}$/.test(declared.trim()) || Number(declared) > limit)) return "too-large";
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      // T297-F1: 정리(cancel)는 시작만 하고 기다리지 않는다. 느리거나 실패하는 정리에 413 응답이 묶이지 않게 한다.
      try { void reader.cancel().catch(() => undefined); } catch { /* 정리 실패는 응답과 무관 */ }
      return "too-large";
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return "invalid"; }
}
