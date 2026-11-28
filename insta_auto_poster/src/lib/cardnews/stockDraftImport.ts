// 주식 카드뉴스 초안 파일 가져오기(STOCK-S4-IMPORT-FILE, 2026-11-28, CC-SNS-01, 주인님 D7 「파일로 저장 후 가져오기」).
// 보내는 쪽: stock-market-dashboard `buildCardNewsExport` — 구조 `stock-cardnews-draft` v1
//   (stock-market-dashboard/docs/STOCK_CARDNEWS_FILE_SCHEMA.md, 고정 8952d4812·70e4c0bbd).
// 규칙: 어긋나면 위치를 밝혀 **거부**(자르기·보충·고쳐 쓰기 0), 문구·숫자 원문 그대로, AI 호출 0.
// 브라우저(미리 확인)와 서버(POST /api/projects 저장 직전)가 같은 함수를 쓴다.
import { defaultProject } from "./defaults";
import { sanitizeProject } from "./sanitize";
import type { CardPage, ProjectData } from "./types";

export const STOCK_DRAFT_KIND = "stock-cardnews-draft";
export const STOCK_DRAFT_SCHEMA_VERSION = 1;
/** 파일 크기 상한(UTF-8 바이트). 기존 저장 API 본문 상한(300,000)과 같다 */
export const STOCK_DRAFT_MAX_BYTES = 300_000;

/**
 * 권유 표현 목록 고정 사본 — 출처 stock-market-dashboard/src/lib/draftGuard.mjs `BANNED_PHRASES`
 * (커밋 70e4c0bbd, git blob 6999ddf537edd29698c5a51549a6725795e903d5). 프로그램끼리 서로 불러오지 않으므로 사본을 두고,
 * 시험(tests/cardnews/stockDraftImport.test.mjs)이 원본 파일 지문·목록과 같은지 대조한다. 원본이 바뀌면 함께 갱신.
 */
export const STOCK_GUARD_SOURCE = Object.freeze({
  file: "stock-market-dashboard/src/lib/draftGuard.mjs",
  commit: "70e4c0bbd",
  blob: "6999ddf537edd29698c5a51549a6725795e903d5",
});
export const STOCK_BANNED_PHRASES: readonly string[] = Object.freeze([
  "매수 추천", "매도 추천", "매수 신호", "매도 신호", "강력 매수", "분할매수", "분할 매수",
  "매수하세요", "매도하세요", "사세요", "파세요", "담으세요", "팔아라", "사라",
  "목표가", "목표 주가", "손절", "익절", "진입가", "진입 시점",
  "추천 종목", "종목 추천", "급등 예정", "오를 종목", "떡상", "대박", "수익 보장", "원금 보장",
  "무조건", "지금이 기회", "놓치면 후회", "확실한 수익",
]);
// 원본과 같은 판정: 공백은 0개 이상, 「사라」 뒤에 한글이 이어지면(사라지다 등) 제외
const PHRASE_RULES = STOCK_BANNED_PHRASES.map((p) => {
  const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*");
  return { phrase: p, re: p === "사라" ? new RegExp(`${esc}(?![가-힣])`) : new RegExp(esc) };
});

const LIMITS = {
  title: 80, headline: 120, sub: 300, pointTitle: 60, pointDesc: 200, numberValue: 16, numberLabel: 60,
  headlineHook: 200, body: 1500, cta: 300, fullCaption: 2500, hashtags: 35, pagesMin: 4, pagesMax: 10,
} as const;
const TOP_KEYS = ["kind", "schemaVersion", "generator", "baseDate", "baseDateLabel", "source", "sourceLabel", "synthetic", "disclaimer", "draft"];
const LAYOUTS = ["background", "list", "number"] as const;
type StockLayout = (typeof LAYOUTS)[number];

export type StockDraftPage = {
  layout: StockLayout;
  headline: string;
  sub: string;
  points?: { title: string; desc: string }[];
  number?: { value: string; label: string };
};
export type StockDraft = {
  title: string;
  pages: StockDraftPage[];
  caption: { headlineHook: string; body: string; cta: string; hashtags: string[]; fullCaption: string };
};
export type StockDraftFile = {
  baseDate: string;
  baseDateLabel: string;
  source: string;
  sourceLabel: string;
  synthetic: boolean;
  disclaimer: string;
  draft: StockDraft;
};
type Fail = { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

class Reject extends Error {}
const reject = (msg: string): never => { throw new Reject(msg); };

function onlyKeys(o: Record<string, unknown>, allowed: string[], where: string) {
  const extra = Object.keys(o).find((k) => !allowed.includes(k));
  if (extra) reject(`${where}에 정해지지 않은 칸 「${extra}」가 있습니다.`);
}
function text(v: unknown, max: number, where: string): string {
  if (typeof v !== "string") reject(`${where}이(가) 문자열이 아닙니다.`);
  const s = v as string;
  if (s.length > max) reject(`${where}이(가) ${s.length}자입니다(최대 ${max}자).`);
  return s;
}
function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 주식 초안 파일처럼 보이는지(종류 칸만). 서버가 일반 프로젝트와 구분할 때 쓴다 */
export function isStockDraftFile(raw: unknown): boolean {
  return isObj(raw) && raw.kind === STOCK_DRAFT_KIND;
}

/** 구조 v1 엄격 검사. 통과하면 원문 그대로, 아니면 위치를 밝힌 오류 */
export function parseStockDraftFile(raw: unknown): { ok: true; file: StockDraftFile } | Fail {
  try {
    if (!isObj(raw)) reject("파일 형식이 올바르지 않습니다(JSON 객체가 아닙니다).");
    const r = raw as Record<string, unknown>;
    if (r.kind !== STOCK_DRAFT_KIND) reject(`주식 카드뉴스 초안 파일이 아닙니다(종류 「${String(r.kind)}」).`);
    if (r.schemaVersion !== STOCK_DRAFT_SCHEMA_VERSION) reject(`지원하지 않는 파일 버전입니다(버전 ${String(r.schemaVersion)}, 지원 1).`);
    for (const k of TOP_KEYS) if (!(k in r)) reject(`필수 칸 「${k}」가 없습니다.`);
    onlyKeys(r, TOP_KEYS, "파일");
    if (r.generator !== "stock-market-dashboard") reject("generator가 「stock-market-dashboard」가 아닙니다.");
    const baseDate = text(r.baseDate, 10, "baseDate");
    if (!validDate(baseDate)) reject(`baseDate 「${baseDate}」가 올바른 날짜(YYYY-MM-DD)가 아닙니다.`);
    const baseDateLabel = text(r.baseDateLabel, 100, "baseDateLabel");
    const source = text(r.source, 100, "source");
    const sourceLabel = text(r.sourceLabel, 200, "sourceLabel");
    if (typeof r.synthetic !== "boolean") reject("synthetic이 참/거짓 값이 아닙니다.");
    const disclaimer = text(r.disclaimer, 500, "disclaimer");

    if (!isObj(r.draft)) reject("draft가 객체가 아닙니다.");
    const dr = r.draft as Record<string, unknown>;
    onlyKeys(dr, ["title", "pages", "caption"], "draft");
    const title = text(dr.title, LIMITS.title, "title");
    if (!title.trim()) reject("title이 비어 있습니다.");

    if (!Array.isArray(dr.pages)) reject("pages가 배열이 아닙니다.");
    const rawPages = dr.pages as unknown[];
    if (rawPages.length < LIMITS.pagesMin || rawPages.length > LIMITS.pagesMax) {
      reject(`장 수가 ${rawPages.length}장입니다(4~10장만 가능).`);
    }
    const pages: StockDraftPage[] = rawPages.map((pv, i) => {
      const at = `${i + 1}번째 장`;
      if (!isObj(pv)) reject(`${at}이 객체가 아닙니다.`);
      const p = pv as Record<string, unknown>;
      if (!(LAYOUTS as readonly string[]).includes(p.layout as string)) reject(`${at} layout 「${String(p.layout)}」는 쓸 수 없습니다(background·list·number만).`);
      const layout = p.layout as StockLayout;
      const allowed = ["layout", "headline", "sub", ...(layout === "list" ? ["points"] : layout === "number" ? ["number"] : [])];
      if (layout !== "list" && "points" in p) reject(`${at}은 ${layout} 모양이라 points를 쓸 수 없습니다.`);
      if (layout !== "number" && "number" in p) reject(`${at}은 ${layout} 모양이라 number를 쓸 수 없습니다.`);
      onlyKeys(p, allowed, at);
      const page: StockDraftPage = { layout, headline: text(p.headline, LIMITS.headline, `${at} headline`), sub: text(p.sub, LIMITS.sub, `${at} sub`) };
      if (layout === "list") {
        if (!Array.isArray(p.points) || p.points.length < 2 || p.points.length > 4) {
          reject(`${at} points가 ${Array.isArray(p.points) ? p.points.length : 0}개입니다(2~4개만 가능).`);
        }
        page.points = (p.points as unknown[]).map((xv, j) => {
          const w = `${at} points[${j + 1}]`;
          if (!isObj(xv)) reject(`${w}가 객체가 아닙니다.`);
          const x = xv as Record<string, unknown>;
          onlyKeys(x, ["title", "desc"], w);
          return { title: text(x.title, LIMITS.pointTitle, `${w}.title`), desc: text(x.desc, LIMITS.pointDesc, `${w}.desc`) };
        });
      }
      if (layout === "number") {
        if (!isObj(p.number)) reject(`${at}은 number 모양인데 number 칸이 없습니다.`);
        const n = p.number as Record<string, unknown>;
        onlyKeys(n, ["value", "label"], `${at} number`);
        page.number = { value: text(n.value, LIMITS.numberValue, `${at} number.value`), label: text(n.label, LIMITS.numberLabel, `${at} number.label`) };
      }
      return page;
    });

    if (!isObj(dr.caption)) reject("caption이 객체가 아닙니다.");
    const c = dr.caption as Record<string, unknown>;
    onlyKeys(c, ["headlineHook", "body", "cta", "hashtags", "fullCaption"], "caption");
    if (!Array.isArray(c.hashtags)) reject("caption.hashtags가 배열이 아닙니다.");
    const tags = c.hashtags as unknown[];
    if (tags.length > LIMITS.hashtags) reject(`caption.hashtags가 ${tags.length}개입니다(최대 35개).`);
    tags.forEach((t, j) => {
      if (typeof t !== "string" || !/^#\S+$/.test(t)) reject(`caption.hashtags[${j + 1}] 「${String(t)}」는 #로 시작하고 공백이 없어야 합니다.`);
    });
    const draft: StockDraft = {
      title,
      pages,
      caption: {
        headlineHook: text(c.headlineHook, LIMITS.headlineHook, "caption.headlineHook"),
        body: text(c.body, LIMITS.body, "caption.body"),
        cta: text(c.cta, LIMITS.cta, "caption.cta"),
        hashtags: tags as string[],
        fullCaption: text(c.fullCaption, LIMITS.fullCaption, "caption.fullCaption"),
      },
    };

    const hit = findBannedPhrase(draft);
    if (hit) reject(`권유 표현 「${hit.phrase}」가 있어 가져오지 않았습니다(${hit.path}: …${hit.excerpt}…).`);

    return { ok: true, file: { baseDate, baseDateLabel, source, sourceLabel, synthetic: r.synthetic as boolean, disclaimer, draft } };
  } catch (e) {
    if (e instanceof Reject) return { ok: false, error: e.message };
    throw e;
  }
}

function findBannedPhrase(draft: StockDraft): { phrase: string; path: string; excerpt: string } | null {
  const walk = (v: unknown, path: string): { phrase: string; path: string; excerpt: string } | null => {
    if (typeof v === "string") {
      for (const { phrase, re } of PHRASE_RULES) {
        const m = re.exec(v);
        if (m) return { phrase, path, excerpt: v.slice(Math.max(0, m.index - 12), m.index + phrase.length + 12) };
      }
      return null;
    }
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { const h = walk(v[i], `${path}[${i}]`); if (h) return h; } return null; }
    if (isObj(v)) { for (const [k, x] of Object.entries(v)) { const h = walk(x, `${path}.${k}`); if (h) return h; } return null; }
    return null;
  };
  return walk(draft, "$");
}

/** 검사 통과한 파일 → 앱 기본값에 제목·장·캡션만 원문 그대로 얹은 프로젝트. 합성 표시는 내부 메타(plan.topic)에만 */
export function buildStockProject(file: StockDraftFile): ProjectData {
  const base = defaultProject();
  const pages: CardPage[] = file.draft.pages.map((p, i) => ({
    id: `stock-${i + 1}`,
    headline: p.headline,
    sub: p.sub,
    ...(p.layout === "list" ? { layout: "list" as const, points: p.points!.map((x) => ({ ...x })) } : {}),
    ...(p.layout === "number" ? { layout: "number" as const, number: { ...p.number! } } : {}),
  }));
  return {
    ...base,
    title: file.draft.title,
    plan: {
      ...base.plan,
      topic: `주식 초안${file.synthetic ? "(합성)" : ""} ${file.baseDate}`,
      pageCount: pages.length as ProjectData["plan"]["pageCount"],
    },
    pages,
    caption: { ...file.draft.caption, hashtags: [...file.draft.caption.hashtags] },
  };
}

/** 저장 검사 뒤 남은 게시 내용이 원문과 같은지(자르기·정리로 한 글자라도 달라지면 다름) */
function firstDifference(file: StockDraftFile, data: ProjectData): string | null {
  const d = file.draft;
  if (data.title !== d.title) return "title";
  if (data.pages.length !== d.pages.length) return "pages";
  for (let i = 0; i < d.pages.length; i++) {
    const s = d.pages[i];
    const p = data.pages[i];
    const at = `${i + 1}번째 장`;
    if (p.headline !== s.headline) return `${at} headline`;
    if (p.sub !== s.sub) return `${at} sub`;
    if ((p.layout ?? "background") !== s.layout) return `${at} layout`;
    if (JSON.stringify(p.points ?? null) !== JSON.stringify(s.points ?? null)) return `${at} points`;
    if (JSON.stringify(p.number ?? null) !== JSON.stringify(s.number ?? null)) return `${at} number`;
    if (p.imageUrl || p.imageUrls) return `${at} 이미지`;
  }
  if (JSON.stringify(data.caption ?? null) !== JSON.stringify(d.caption)) return "caption";
  return null;
}

/**
 * 가져오기 전체: 크기(UTF-8 바이트) → 엄격 검사 → 프로젝트 만들기 → 기존 저장 검사(sanitizeProject) →
 * 원문 대조. 하나라도 어긋나면 저장하지 않을 오류. 서버는 이 결과의 data만 insert 한다.
 */
export function prepareStockDraftImport(
  raw: unknown,
  ctx: { supabaseUrl: string; userId: string; byteLength: number },
): { ok: true; data: ProjectData } | Fail {
  if (!(ctx.byteLength >= 0) || ctx.byteLength > STOCK_DRAFT_MAX_BYTES) {
    return { ok: false, error: `파일이 너무 큽니다(${ctx.byteLength.toLocaleString()}바이트, 최대 ${STOCK_DRAFT_MAX_BYTES.toLocaleString()}바이트).` };
  }
  const parsed = parseStockDraftFile(raw);
  if (!parsed.ok) return parsed;
  const checked = sanitizeProject(buildStockProject(parsed.file), { supabaseUrl: ctx.supabaseUrl, userId: ctx.userId });
  if (!checked.ok) return { ok: false, error: checked.error };
  const diff = firstDifference(parsed.file, checked.data);
  if (diff) return { ok: false, error: `저장 전 검사에서 ${diff} 내용이 바뀌어 저장하지 않았습니다(원문 그대로만 저장합니다).` };
  return { ok: true, data: checked.data };
}
