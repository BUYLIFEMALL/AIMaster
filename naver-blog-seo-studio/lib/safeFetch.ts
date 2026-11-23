// BLC-08a (2026-10-22): 본문 추출 — 글 가져오기(app/api/drafts/extract)·자료 수집(app/api/research)이 함께 쓴다.
// 2026-11-23: 내부 주소 판정·리디렉트 재검사·검사한 IP로 연결 고정은 공용 safe-fetch 사본
// (sharedSafeFetch.ts, 직접 고치지 않음)으로. 여기에는 이 프로그램만의 규칙(80·443 포트)만 둔다.
import { assertPublicUrl as assertSharedPublicUrl, safeFetch } from "./sharedSafeFetch";

export const MAX_HTML_BYTES = 2_000_000;
export const MAX_TEXT_LENGTH = 20_000;

/** 이 프로그램만의 추가 규칙 — 일반 웹 포트만. 리디렉트마다 공용 검사와 함께 불린다. */
export function checkSeoUrlRules(url: URL) {
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new Error("http 또는 https의 일반 웹 주소만 사용할 수 있습니다.");
  }
}

export async function assertPublicUrl(rawUrl: string) {
  const url = await assertSharedPublicUrl(rawUrl);
  checkSeoUrlRules(url);
  return url;
}

export async function readLimited(response: Response) {
  const declaredLength = Number(response.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_HTML_BYTES) throw new Error("가져올 글의 페이지 크기가 너무 큽니다.");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_HTML_BYTES) {
      await reader.cancel();
      throw new Error("가져올 글의 페이지 크기가 너무 큽니다.");
    }
    chunks.push(value);
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(output);
}

export function decodeHtml(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

export function metaContent(html: string, key: string) {
  const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"));
  return tag?.[1] ? decodeHtml(tag[1].trim()) : "";
}

export function extractArticle(html: string) {
  const title = metaContent(html, "og:title") || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "가져온 블로그 글";
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|article|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const body = decodeHtml(withoutNoise)
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
  return { title: decodeHtml(title).replace(/\s+/g, " ").slice(0, 200), body };
}

export function findNaverMainFrame(html: string) {
  const frameTag = html.match(/<iframe\b[^>]*\bid=["']mainFrame["'][^>]*>/i)?.[0];
  const source = frameTag?.match(/\bsrc=["']([^"']+)["']/i)?.[1];
  return source ? decodeHtml(source) : null;
}

const UA = { "User-Agent": "AIMaster-SEO-Studio/1.0 (+https://www.buylife.xyz)" };

type ArticleOptions = {
  /** mainFrame을 읽지 못하면 오류로 알린다(글 가져오기 화면). 끄면 바깥 글로 계속한다(자료 수집). */
  strictFrame?: boolean;
  /** 단계 기록(로그용). 주소·상태만 넘기고 본문은 넘기지 않는다. */
  onStage?: (stage: string, detail: Record<string, unknown>) => void;
};

async function readHtmlPage(rawUrl: string, timeoutMs: number) {
  const { response, finalUrl } = await safeFetch(
    rawUrl,
    { headers: UA, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) },
    checkSeoUrlRules,
  );
  return { response, url: finalUrl };
}

/** 공개 글 주소의 제목·본문을 읽는다(리디렉트마다 재검사·검사한 IP로 연결 고정, 네이버 mainFrame 처리). */
export async function fetchPublicArticle(rawUrl: string, timeoutMs = 12_000, options: ArticleOptions = {}) {
  const { strictFrame = false, onStage } = options;
  const { response, url } = await readHtmlPage(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`, timeoutMs);
  onStage?.("response", { host: url.hostname, status: response.status, contentType: response.headers.get("content-type") ?? "" });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`글을 가져오지 못했습니다. (${response.status})`);
  }
  if (!response.headers.get("content-type")?.includes("text/html")) {
    await response.body?.cancel();
    throw new Error("HTML 글 주소만 가져올 수 있습니다.");
  }
  const html = await readLimited(response);
  let article = extractArticle(html);
  if (article.body.length < 50) {
    const frameSource = findNaverMainFrame(html);
    if (frameSource) {
      const frame = await readHtmlPage(new URL(frameSource, url).toString(), timeoutMs);
      onStage?.("naver-main-frame", { host: frame.url.hostname, status: frame.response.status, contentType: frame.response.headers.get("content-type") ?? "" });
      if (frame.response.ok && frame.response.headers.get("content-type")?.includes("text/html")) {
        article = extractArticle(await readLimited(frame.response));
      } else {
        await frame.response.body?.cancel();
        if (strictFrame) {
          throw new Error(frame.response.ok ? "네이버 글 본문이 HTML 형식이 아닙니다." : `네이버 글 본문을 가져오지 못했습니다. (${frame.response.status})`);
        }
      }
    }
  }
  return { ...article, url: url.toString() };
}
