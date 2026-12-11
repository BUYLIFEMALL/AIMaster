import "server-only";
import * as cheerio from "cheerio";
import { ensureParagraphBreaks } from "./formatContent";
import { PerplexityRequestError, perplexitySettingError, type PerplexityErrorContext } from "@/lib/perplexityErrors";
import { validatePerplexityModel } from "@/lib/perplexityModels";

// threads/shots의 "AI 콘텐츠 3종 수집" 패턴을 그대로 재사용한다(docs/PLATFORM_PATTERNS.md §2,
// threads/src/lib/ai/collector.ts와 구조 100% 동일 — HTTP/RSS 스크래핑·NewsBlur 연동·
// Perplexity 검색 로직은 도메인 무관이라 그대로 가져오고, 구조화 프롬프트만 카페 게시글
// 톤(존댓말, 글자수 제한 없음)에 맞게 바꿨다.

export interface CafeCandidateDraft {
  title: string;
  content: string;
  keywords: string[];
  /** categoryOptions를 넘겼을 때만 채워진다 — AI가 고른, 목록 중 가장 알맞은 카테고리 이름. */
  categoryName?: string;
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 응답 인코딩을 Content-Type 헤더(없으면 <meta charset>)로 감지해서 디코딩한다. */
async function fetchHtml(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; AIMaster-NaverCafePoster/1.0)" },
  });
  if (!response.ok) {
    throw new Error(`페이지를 가져오지 못했습니다. (${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  const contentType = response.headers.get("content-type") ?? "";
  let charset = contentType.match(/charset=([^;]+)/i)?.[1]?.trim().toLowerCase();
  if (!charset) {
    const head = new TextDecoder("utf-8").decode(buffer.slice(0, 2000));
    charset = head.match(/<meta[^>]+charset=["']?([a-zA-Z0-9-]+)/i)?.[1]?.toLowerCase();
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(buffer);
  } catch {
    return new TextDecoder("utf-8").decode(buffer);
  }
}

/**
 * 네이버 뉴스처럼 카테고리 페이지가 JS로 렌더링돼서 정적 HTML에 게시글 링크가
 * 없는 경우, 서버가 직접 목록을 렌더링해주는 구버전 URL로 우회한다.
 * 해당하지 않는 사이트는 원래 URL을 그대로 반환한다.
 */
export function rewriteToScrapableListingUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.hostname === "news.naver.com" || u.hostname === "n.news.naver.com") {
      const m = u.pathname.match(/^\/(?:breakingnews\/)?section\/(\d+)(?:\/(\d+))?$/);
      if (m) {
        const legacy = new URL("https://news.naver.com/main/list.naver");
        legacy.searchParams.set("mode", "LSD");
        legacy.searchParams.set("mid", "sec");
        legacy.searchParams.set("sid1", m[1]);
        if (m[2]) legacy.searchParams.set("sid2", m[2]);
        return legacy.toString();
      }
    }
  } catch {
    // URL 파싱 실패 시 원본 그대로 진행
  }
  return rawUrl;
}

const MAIN_CONTENT_SELECTORS = [
  "#dic_area", // 네이버 뉴스
  "#articeBody",
  "#article_body",
  '[itemprop="articleBody"]',
  "article",
  ".article-body",
  ".article_body",
  ".post-content",
  ".entry-content",
];

/** HTTP 방식: 주어진 URL의 페이지 본문 텍스트를 추출한다. */
export async function fetchUrlText(url: string, maxChars = 8000): Promise<string> {
  const html = await fetchHtml(url);
  const $ = cheerio.load(html);
  $("script, style, nav, header, footer, aside").remove();

  let text = "";
  for (const selector of MAIN_CONTENT_SELECTORS) {
    const el = $(selector).first();
    if (el.length && el.text().trim().length > 100) {
      text = el.text();
      break;
    }
  }
  if (!text) text = $("body").text();

  return text.replace(/\s+/g, " ").trim().slice(0, maxChars);
}

export interface ArticleLink {
  url: string;
  title: string;
}

const NON_ARTICLE_EXT = /\.(css|js|jpe?g|png|gif|svg|ico|webp|woff2?|mp4|pdf|zip)(\?|$)/i;
const NON_ARTICLE_LINK_TEXT = /^(신문게재기사만|동영상기사|전체기사|더보기|이전|다음|맨위로)$/;

function registrableDomain(hostname: string): string {
  return hostname.split(".").slice(-2).join(".");
}

/**
 * 카테고리/목록 페이지(예: 네이버 뉴스 섹션)의 HTML에서 개별 게시글로 보이는
 * 링크를 뽑아낸다. 기사 URL은 대체로 경로에 긴 숫자(기사 ID)를 포함한다는
 * 점을 휴리스틱으로 사용한다.
 */
export function extractArticleLinks(html: string, pageUrl: string, maxLinks = 30): ArticleLink[] {
  let base: URL;
  try {
    base = new URL(pageUrl);
  } catch {
    return [];
  }

  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const results: ArticleLink[] = [];

  $("a[href]").each((_, el) => {
    if (results.length >= maxLinks) return;
    const rawHref = $(el).attr("href");
    if (!rawHref || rawHref.startsWith("javascript:") || rawHref.startsWith("mailto:") || rawHref.startsWith("#")) {
      return;
    }

    let absolute: string;
    try {
      absolute = new URL(rawHref, pageUrl).toString();
    } catch {
      return;
    }
    if (absolute === pageUrl || seen.has(absolute)) return;

    let u: URL;
    try {
      u = new URL(absolute);
    } catch {
      return;
    }
    if (registrableDomain(u.hostname) !== registrableDomain(base.hostname)) return;
    if (NON_ARTICLE_EXT.test(u.pathname)) return;
    if (!/\d{5,}/.test(u.pathname)) return;

    const linkText = $(el).text().replace(/\s+/g, " ").trim();
    if (linkText.length < 4 || NON_ARTICLE_LINK_TEXT.test(linkText)) return;

    seen.add(absolute);
    results.push({ url: absolute, title: linkText.slice(0, 200) });
  });

  return results;
}

export function pickRandom<T>(items: T[], count: number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count);
}

/** 카테고리/목록 페이지의 HTML을 가져온다 (링크 추출용, 텍스트 추출과 별도). */
export async function fetchHtmlForLinks(url: string): Promise<string> {
  return fetchHtml(url);
}

export interface RssItemSummary {
  title: string;
  link: string;
  text: string;
  isoDate?: string;
}

export interface NewsblurFeedSummary {
  id: string;
  title: string;
  link: string;
}

const NEWSBLUR_BASE = "https://www.newsblur.com";

/** NewsBlur 방식: 아이디/비밀번호로 로그인해서 세션 쿠키를 발급받는다. */
export async function newsblurLogin(username: string, password: string): Promise<string> {
  const body = new URLSearchParams({ username, password });
  const response = await fetch(`${NEWSBLUR_BASE}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const setCookie = response.headers.get("set-cookie");
  if (!response.ok || !setCookie) {
    throw new Error(`NewsBlur 로그인에 실패했습니다. (${response.status}) 아이디/비밀번호를 확인해주세요.`);
  }

  const sessionMatch = setCookie.match(/newsblur_sessionid=[^;]+/);
  if (!sessionMatch) {
    throw new Error("NewsBlur 로그인 응답에서 세션 쿠키를 찾지 못했습니다.");
  }
  return sessionMatch[0];
}

/** 로그인한 사용자가 NewsBlur에서 구독 중인 피드 목록을 가져온다. */
export async function fetchNewsblurFeeds(sessionCookie: string): Promise<NewsblurFeedSummary[]> {
  const response = await fetch(`${NEWSBLUR_BASE}/reader/feeds`, {
    headers: { Cookie: sessionCookie },
  });
  if (!response.ok) {
    throw new Error(`NewsBlur 구독 피드 목록을 가져오지 못했습니다. (${response.status})`);
  }
  const data = (await response.json()) as {
    feeds?: Record<string, { id?: number | string; feed_title?: string; feed_link?: string; feed_address?: string }>;
  };

  return Object.values(data.feeds ?? {}).map((f) => ({
    id: String(f.id ?? ""),
    title: f.feed_title ?? "(제목 없음)",
    link: f.feed_link || f.feed_address || "",
  }));
}

/** 선택한 피드의 최근 글을 가져온다. */
export async function fetchNewsblurStories(
  sessionCookie: string,
  feedId: string,
  maxItems = 5,
): Promise<RssItemSummary[]> {
  const response = await fetch(`${NEWSBLUR_BASE}/reader/feed/${feedId}`, {
    headers: { Cookie: sessionCookie },
  });
  if (!response.ok) {
    throw new Error(`NewsBlur 피드 글 목록을 가져오지 못했습니다. (${response.status})`);
  }
  const data = (await response.json()) as {
    stories?: {
      story_title?: string;
      story_permalink?: string;
      story_content?: string;
      story_date?: string;
    }[];
  };

  return (data.stories ?? []).slice(0, maxItems).map((s) => ({
    title: s.story_title ?? "(제목 없음)",
    link: s.story_permalink ?? "",
    text: stripHtml(s.story_content ?? s.story_title ?? "").slice(0, 2000),
    isoDate: s.story_date,
  }));
}

const PERPLEXITY_SYSTEM_PROMPT = `당신은 최근 72시간 이내 한국어권에서 화제가 되고 있는 이슈를 찾는 리서처입니다.
주어진 주제와 관련해서 현재 가장 주목받고 있는 앵글(관점)을 최대 5개 찾아서, 각각에 대해
- 핵심 이슈 요약
- 출처(가능하면 URL)
- 왜 지금 화제인지
를 정리해서 알려주세요. 확인되지 않은 내용을 지어내지 마세요.`;

function requestPerplexity(path: string, apiKey: string, body: unknown, timeoutMs?: number) {
  return fetch(`https://api.perplexity.ai${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    // 예약 수집만 제한 시간을 둔다(회원 화면 수동 수집은 기존 그대로).
    ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
  });
}

/** 예약 수집(회원 cron)의 Agent API 제한 시간. 예약 실행 한 번은 maxDuration 300초 안에서 여러 소스를 차례로 돌리므로 한 요청이 길게 붙잡지 않게 한다. */
export const PERPLEXITY_SCHEDULED_TIMEOUT_MS = 90_000;
export const PERPLEXITY_SCHEDULED_TIMEOUT_MESSAGE =
  "Perplexity 응답이 제한 시간(90초) 안에 오지 않아 이번 실행을 건너뜁니다. 다음 실행 때 다시 시도합니다.";
const isTimeoutError = (error: unknown) => {
  const name = (error as { name?: unknown } | null)?.name;
  return name === "TimeoutError" || name === "AbortError";
};

/**
 * 예약 수집: 공식 Agent API 1회(회원 본인 키, 자동 재호출 없음). 수동 기본 방식과 같은 요청·같은 응답 규칙을 쓴다.
 * 완료(completed)된 답변만 통과하고, 끊김·실패·빈 답변·시간 초과는 글을 저장하기 전에 멈춘다.
 * 멈춘 실행은 last_error 만 기록하고 설정한 주기를 건드리지 않아 기존처럼 다음 크론에서 다시 시도한다.
 */
export async function searchPerplexityTrending(topic: string, apiKey: string): Promise<string> {
  if (!apiKey) {
    throw new Error("Perplexity API 키가 없습니다. 설정 페이지에서 본인의 Perplexity API 키를 등록해주세요.");
  }

  let response: Response;
  try {
    response = await requestPerplexity("/v1/agent", apiKey, {
      effort: "fast",
      instructions: PERPLEXITY_SYSTEM_PROMPT,
      input: `주제: ${topic}`,
      max_output_tokens: PERPLEXITY_AGENT_OUTPUT_CAP,
    }, PERPLEXITY_SCHEDULED_TIMEOUT_MS);
  } catch (error) {
    if (isTimeoutError(error)) throw new Error(PERPLEXITY_SCHEDULED_TIMEOUT_MESSAGE);
    throw new PerplexityRequestError(502, "", "sonar");
  }
  if (!response.ok) {
    throw new PerplexityRequestError(response.status, await response.text().catch(() => ""), "sonar");
  }
  let data: AgentResponse;
  try {
    data = (await response.json()) as AgentResponse;
  } catch (error) {
    if (isTimeoutError(error)) throw new Error(PERPLEXITY_SCHEDULED_TIMEOUT_MESSAGE);
    throw new PerplexityRequestError(502, "", "sonar");
  }
  return readManualAgentReport(data);
}

type ManualSetting = { mode: "sonar" | "search" } | { mode: "search_model"; model: string };
type Completion = { choices?: { message?: { content?: unknown } }[] };
type SearchResult = { title?: unknown; url?: unknown; snippet?: unknown; date?: unknown };

function emptyManualResponse(message: string, context: PerplexityErrorContext) {
  const error = new PerplexityRequestError(502, "", context);
  error.message = message;
  return error;
}

/** Agent API 실행 전체 출력 상한(회원 본인 키 비용 상한, naver-blog-agent·ai-auto-blog와 같은 값). */
export const PERPLEXITY_AGENT_OUTPUT_CAP = 2000;
/** 상한 등으로 끝까지 만들어지지 않은 답변(status "incomplete")은 정리·저장하지 않고 이 문구로 멈춘다(자동 재호출 없음). */
export const PERPLEXITY_TRUNCATED_MESSAGE =
  "Perplexity 답변이 길이 제한에 걸려 끝까지 만들어지지 않았습니다. 끊긴 답변은 글감으로 정리·저장하지 않았습니다. 주제를 더 좁혀 다시 시도해 주세요.";

type AgentOutputItem = {
  type?: unknown;
  content?: { type?: unknown; text?: unknown; annotations?: { url?: unknown }[] }[];
  results?: { id?: unknown; url?: unknown }[];
};
type AgentResponse = { status?: unknown; output?: AgentOutputItem[] };
/** 출처로 쓸 수 있는 주소만: URL 파서가 읽고, http/https이며, 호스트가 있어야 한다. */
const toWebUrl = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!/^https?:\/\//i.test(raw)) return null;
  try {
    const u = new URL(raw);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname ? raw : null;
  } catch {
    return null;
  }
};
/** 제공자가 붙인 출처 번호(양의 정수)만 인정한다. 그 밖의 값은 번호 없음으로 본다. */
const toCitationId = (value: unknown): number | null => {
  const n = typeof value === "number" ? value : typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

/** 명시적인 status "completed"가 아닌 답변(in_progress·알 수 없는 값·상태 없음)은 글이 있어도 정리·저장하지 않는다. */
export const PERPLEXITY_NOT_COMPLETED_MESSAGE =
  "Perplexity 답변이 완료 상태로 오지 않아 글감으로 정리·저장하지 않았습니다. 잠시 뒤 다시 시도해 주세요.";
/**
 * 회원 화면 수동 수집의 Agent API 응답 → 정리용 원문(답변 글 + 「출처:」 주소 최대 10개, ai-auto-blog 488a40dda와 같은 규칙).
 * 실패·끊김·빈 답변은 화면이 문구를 그대로 보여 주는 PerplexityRequestError로 멈춘다(정리·저장 전, 자동 재호출 없음).
 */
export function readManualAgentReport(data: AgentResponse | null | undefined): string {
  if (data?.status === "failed") throw emptyManualResponse("Perplexity가 답변을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.", "sonar");
  if (data?.status === "incomplete") throw emptyManualResponse(PERPLEXITY_TRUNCATED_MESSAGE, "sonar");
  const items = Array.isArray(data?.output) ? data!.output! : [];
  const texts: string[] = [];
  const annotationUrls: string[] = [];
  const results: { id: number | null; url: string }[] = [];
  for (const item of items) {
    if (item?.type === "message" && Array.isArray(item.content)) {
      for (const part of item.content) {
        if (part?.type === "output_text" && typeof part.text === "string") texts.push(part.text);
        for (const a of Array.isArray(part?.annotations) ? part.annotations : []) {
          const url = toWebUrl(a?.url);
          if (url) annotationUrls.push(url);
        }
      }
    } else if (item?.type === "search_results" && Array.isArray(item.results)) {
      for (const r of item.results) {
        const url = toWebUrl(r?.url);
        if (url) results.push({ id: toCitationId(r?.id), url });
      }
    }
  }
  const content = texts.join("\n").trim();
  if (!content) throw emptyManualResponse("Perplexity가 빈 응답을 반환했습니다. 다른 주제로 다시 시도해 주세요.", "sonar");
  if (data?.status !== "completed") throw emptyManualResponse(PERPLEXITY_NOT_COMPLETED_MESSAGE, "sonar");
  const seen = new Set<string>();
  const kept = (results.length ? results : annotationUrls.map((url) => ({ id: null as number | null, url })))
    .filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)))
    .slice(0, 10);
  const used = new Set<number>();
  const explicit = kept.map((s) => (s.id !== null && !used.has(s.id) ? (used.add(s.id), s.id) : null));
  let next = 1;
  const sources = kept.map((s, i) => {
    let label = explicit[i];
    if (label === null) {
      while (used.has(next)) next++;
      label = next;
      used.add(label);
    }
    return { label, url: s.url };
  });
  return sources.length ? `${content}\n\n출처:\n${sources.map((s) => `[${s.label}] ${s.url}`).join("\n")}` : content;
}

async function manualResponse<T>(responsePromise: Promise<Response>, context: PerplexityErrorContext): Promise<T> {
  try {
    const response = await responsePromise;
    if (!response.ok) throw new PerplexityRequestError(response.status, await response.text().catch(() => ""), context);
    return await response.json() as T;
  } catch (error) {
    if (error instanceof PerplexityRequestError) throw error;
    throw new PerplexityRequestError(502, "", context);
  }
}

async function manualSources(topic: string, apiKey: string) {
  const data = await manualResponse<{ results?: SearchResult[] }>(requestPerplexity("/search", apiKey, {
    query: topic, max_results: 10, search_recency_filter: "week",
  }), "sonar");
  const results = (Array.isArray(data?.results) ? data.results : []).filter(
    (result): result is SearchResult & { title: string; url: string } =>
      typeof result?.title === "string" && typeof result?.url === "string",
  ).slice(0, 10);
  if (!results.length) {
    throw emptyManualResponse("Perplexity 검색 결과가 없습니다. 다른 주제로 다시 시도해 주세요.", "sonar");
  }
  const lines = results.map((result, index) => {
    const date = typeof result.date === "string" && result.date ? ` (${result.date})` : "";
    const snippet = typeof result.snippet === "string" ? result.snippet.slice(0, 600) : "";
    return `[${index + 1}] ${result.title}${date}\n출처: ${result.url}\n${snippet}`;
  });
  return `주제: ${topic}\n\n최근 검색 자료:\n${lines.join("\n\n")}`;
}

/** 회원이 화면에서 실행하는 Perplexity 수집이다. */
export async function searchPerplexityManually(topic: string, apiKey: string, setting: ManualSetting): Promise<string> {
  if (setting.mode === "search") return manualSources(topic, apiKey);
  let response: Promise<Response>;
  let context: PerplexityErrorContext = "sonar";
  if (setting.mode === "search_model") {
    const model = validatePerplexityModel(setting.model);
    if (!model.ok) throw perplexitySettingError(model.error);
    const sources = await manualSources(topic, apiKey);
    context = "orchestrator";
    response = requestPerplexity("/orchestrator/v1/chat/completions", apiKey, {
      model: setting.model.trim(),
      messages: [
        { role: "system", content: PERPLEXITY_SYSTEM_PROMPT },
        { role: "user", content: `${sources}\n\n위 검색 자료만 근거로 정리하세요.` },
      ],
      temperature: 0.3,
    });
  } else {
    // 저장 설정이 없거나 현재 방식(설정값 "sonar")이면 공식 Agent API 1회(회원 본인 키, 자동 재호출 없음).
    // 예약 수집(searchPerplexityTrending)도 같은 Agent 요청을 쓴다(2026-12-06 Master 별도 후보, 제한 시간 90초 추가).
    const agent = await manualResponse<AgentResponse>(requestPerplexity("/v1/agent", apiKey, {
      effort: "fast",
      instructions: PERPLEXITY_SYSTEM_PROMPT,
      input: `주제: ${topic}`,
      max_output_tokens: PERPLEXITY_AGENT_OUTPUT_CAP,
    }), "sonar");
    return readManualAgentReport(agent);
  }
  const data = await manualResponse<Completion>(response, context);
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw emptyManualResponse("Perplexity가 빈 응답을 반환했습니다. 다른 주제로 다시 시도해 주세요.", context);
  }
  return content.trim();
}

// Threads와 달리 글자수 제한이 없고, 카페 회원들에게 정보를 전달하는 정중한 존댓말 톤을 쓴다
// (cafeGenerator.ts의 CAFE_SYSTEM_PROMPT와 동일한 톤 규칙 — 원본 자료 기반이라는 점만 다르다).
const STRUCTURE_SYSTEM_PROMPT = `너는 네이버 카페 운영 경험이 많은 카페 매니저야. 너의 개인적인 답변은 하지 마.
주어진 원본 자료(뉴스 본문, RSS 피드 항목, 리서치 결과 등)를 바탕으로 실제로 존재하는 사실만
사용해서, 카페 게시판에 바로 올려도 될 만큼 완성도 있는 게시글 후보를 만드세요. 절대 지어내지 마세요.

각 후보는 아래 규칙을 반드시 지켜서 작성하세요 (요약문이 아니라 실제 게시글입니다):
1. title(제목)은 20자 이내로 작성하세요
2. content(본문)는 정중한 존댓말(-습니다/-해요체)로 작성하고, 글자수 제한은 없습니다
3. 1~2문장마다 문단을 끊고, 문단과 문단 사이에는 반드시 줄바꿈을 두 번(JSON 문자열 안에서 \n\n) 넣어서 시각적으로 나누어 주세요. 하나의 긴 문단으로 이어 쓰지 마세요
4. 카페 회원들에게 도움이 되는 정보 전달에 집중하고, 과도한 광고 느낌은 피하세요
5. keywords에 담을 단어는 본문에도 자연스럽게 녹여 넣으세요 (해시태그 나열 금지)

각 후보는 다음 형식의 JSON 객체입니다:
{
  "title": "위 규칙을 지킨 제목 (20자 이내)",
  "content": "위 규칙을 지킨 카페 게시글 본문",
  "keywords": ["키워드1", "키워드2", "키워드3"]
}

최종 출력은 반드시 아래 형식의 JSON만 출력하세요. 다른 설명은 절대 추가하지 마세요.
{"candidates": [ ...위 형식의 객체들... ]}`;

export async function structureCafeCandidates(params: {
  rawText: string;
  maxItems: number;
  apiKey: string;
  /** 2개 이상 넘기면, AI가 생성한 글마다 이 중 가장 알맞은 카테고리 이름 하나를 골라
   * candidate.categoryName에 채워 넣는다(예약 자동화 소스에 카테고리가 여러 개 등록된 경우). */
  categoryOptions?: string[];
}): Promise<CafeCandidateDraft[]> {
  const { rawText, maxItems, apiKey, categoryOptions } = params;
  if (!apiKey) {
    throw new Error("OpenAI API 키가 없습니다. 설정 페이지에서 본인의 OpenAI API 키를 등록해주세요.");
  }

  const categoryInstruction =
    categoryOptions && categoryOptions.length > 0
      ? `\n\n그리고 각 candidate 객체에 "categoryName" 필드를 추가해서, 다음 카테고리 중 그 글의 주제에 가장 알맞은 것 하나를 정확히 그 이름 그대로 넣어주세요(목록에 없는 이름은 절대 쓰지 마세요): ${categoryOptions.join(", ")}`
      : "";

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: STRUCTURE_SYSTEM_PROMPT },
        {
          role: "user",
          content: `아래 원본 자료로 카페 게시글 후보를 최대 ${maxItems}개 만들어주세요.${categoryInstruction}\n\n${rawText}`,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.6,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`AI 구조화 요청이 실패했습니다. (${response.status}) ${errorBody}`);
  }

  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const raw = data.choices?.[0]?.message?.content?.trim();
  if (!raw) {
    throw new Error("AI가 빈 응답을 반환했습니다.");
  }

  let parsed: { candidates?: CafeCandidateDraft[] };
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("AI 응답을 JSON으로 해석하지 못했습니다.");
  }

  const candidates = (parsed.candidates ?? [])
    .filter((c) => c?.title && c?.content)
    .map((c) => ({ ...c, content: ensureParagraphBreaks(c.content) }));
  if (candidates.length === 0) {
    throw new Error("생성된 게시글 후보가 없습니다.");
  }
  return candidates.slice(0, maxItems);
}
