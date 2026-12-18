// 프로젝트 문서 모델과 블록 덮어쓰기(순수 함수 — 서버·화면 공용).
// 원본 블록은 그대로 두고, 회원이 바꾼 글 조각·그림 자리만 번호로 저장한다(원본 한 벌 공유, 회원 공간 절약).

export type Area = "header" | "content" | "footer";
export type ProjectBlock = {
  uid: string;
  blockId: number;
  area: Area;
  /** 글 조각 번호 → 새 글 */
  texts?: Record<string, string>;
  /** 그림 자리 번호 → 새 그림(외부 https 주소 또는 obj:<bucket>/<user_id>/... 회원 파일) */
  images?: Record<string, string>;
  /** 캔버스 편집기에서 고친 블록 HTML 전체(있으면 원본+번호 덮어쓰기 대신 쓴다). 회원 그림은 obj:… 참조로 저장. */
  html?: string;
  /** 직접 쓴 블록 CSS(코드 편집기). 원본 블록 CSS 뒤에 붙는다. */
  css?: string;
  /** 블록 옵션(여백·노출·배경·오버레이·헤더 고정). CSS는 blockOptionsCss가 만든다. */
  opts?: BlockOpts;
};
export type BlockOpts = {
  padTop?: number; padBottom?: number; padTopMo?: number; padBottomMo?: number;
  hidePc?: boolean; hideMo?: boolean;
  bgColor?: string; bgImage?: string; bgFixed?: boolean;
  overlayColor?: string; overlayOpacity?: number;
  position?: "fixed" | "absolute";
  logoH?: number;
};
/** 스타일 가이드: 공용 꾸밈 파일의 CSS 변수 값(예: primary → --primary). */
export type ProjectStyle = Record<string, string>;
/** 검색·공유용 정보. 페이지 값이 프로젝트 공통 값보다 먼저 쓰인다. */
export type PageSeo = { title?: string; desc?: string; keywords?: string; ogImage?: string };
/** 추가 페이지. 헤더·푸터는 메인 페이지(doc.blocks) 것을 함께 쓰고, 여기에는 본문 블록만 둔다. */
export type ProjectPage = { id: string; name: string; file: string; seo?: PageSeo; blocks: ProjectBlock[] };
/** formUrl: 문의 폼을 받을 회원 본인 주소(구글 Apps Script 웹 앱·Formspree 등, https만). */
export type SiteSettings = { favicon?: string; seo?: PageSeo; formUrl?: string };
/**
 * 프로젝트 문서. blocks = 메인 페이지(index.html)의 헤더·본문·푸터, pages = 추가 페이지(본문만),
 * seo = 메인 페이지 검색 정보, site = 프로젝트 공통(파비콘·공통 검색 정보).
 */
export type ProjectDoc = { v: 1; title: string; blocks: ProjectBlock[]; style?: ProjectStyle; pages?: ProjectPage[]; seo?: PageSeo; site?: SiteSettings };

export const MAX_PROJECTS = 50;
export const MAX_BLOCKS = 40;
export const MAX_TEXT = 4000;
export const MAX_BLOCK_HTML = 300_000;
export const MAX_PAGES = 20;
export const MAIN_PAGE = "main";
/** 페이지 파일 이름(확장자 없이). index는 메인 페이지 몫이라 쓰지 않는다. */
export const isPageFile = (v: string) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(v) && v !== "index";
export const MAX_BLOCK_CSS = 20_000;

/** 스타일 가이드에서 바꿀 수 있는 변수(공용 꾸밈 파일 aimaster.css의 :root 변수 이름). */
export const STYLE_VARS = ["primary", "secondary", "black", "white", "body-bg", "bg-color", "text-color1", "text-color2", "text-color3", "line-color1", "line-color2"] as const;
/** 글자 크기 변수(PC: fs-h1, 모바일: fs-h1-mo). 값은 rem 또는 px. */
export const STYLE_SIZES = ["h1", "h2", "h3", "h4", "h5", "h6", "p1", "p2", "p3"] as const;
/** 공용 꾸밈 파일의 원래 글자 크기 [PC, 모바일]. */
export const SIZE_DEFAULTS: Record<string, [string, string]> = { h1: ["5.2rem", "4.4rem"], h2: ["4.4rem", "3.6rem"], h3: ["3.6rem", "2.8rem"], h4: ["2.8rem", "2.4rem"], h5: ["2.4rem", "2rem"], h6: ["2rem", "1.6rem"], p1: ["1.6rem", "1.4rem"], p2: ["1.4rem", "1.2rem"], p3: ["1.2rem", "1.2rem"] };
const SIZE_RE = /^\d{1,3}(\.\d{1,2})?(rem|px)$/;
/** 버튼 높이(공용 꾸밈 파일 --ht-*) 원래 값 [PC, 모바일]. 입력칸 높이도 같은 변수를 쓴다. */
export const HT_DEFAULTS: Record<string, [string, string]> = { lg: ["5.6rem", "4.8rem"], md: ["4.8rem", "4rem"], sm: ["4rem", "3.2rem"] };
/** 공용 꾸밈 파일의 버튼 모양 12종(btnset-*). */
export const BTN_STYLES = ["primary", "secondary", "dark", "light", "link", "line-primary", "line-secondary", "line-dark", "line-light", "line-white", "blur-white", "blur-black"] as const;
/** 버튼 모양별로 바꿀 수 있는 색: 배경·글자·테두리·마우스 올림 배경·마우스 올림 글자. */
export const BTN_PROPS = ["bg", "color", "border", "hbg", "hcolor"] as const;
const BTN_KEY_RE = new RegExp(`^btn-(${BTN_STYLES.join("|")})-(${BTN_PROPS.join("|")})$`);
export const STYLE_FONTS = ["ff-ko1", "ff-ko2", "ff-ko3", "ff-ko4", "ff-ko5", "ff-ko6", "ff-en1", "ff-en2", "ff-en3", "ff-en4", "ff-en5"] as const;
const COLOR_RE = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(,\s*[\d.]+\s*)?\))$/i;
export const isColor = (v: string) => COLOR_RE.test(v.trim());

/** 편집본 HTML에서 실행되는 코드(script·on* 속성·javascript: 주소)를 뺀다. 배경 비디오용 YouTube·Vimeo iframe만 남긴다. */
export function sanitizeBlockHtml(html: string): string {
  return html
    .slice(0, MAX_BLOCK_HTML)
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script\b[^>]*>/gi, "")
    .replace(/<(object|embed|base|meta|link)\b[^>]*>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, (m) => (/\ssrc="https:\/\/(www\.youtube\.com\/embed\/|player\.vimeo\.com\/video\/)[^"]*"/i.test(m) ? m : ""))
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src|action|formaction|xlink:href)\s*=\s*(["'])\s*(javascript|vbscript|data:text\/html)[^"']*\2/gi, '$1=$2#$2');
}

/** 블록 옵션 CSS에서 위험한 구문을 뺀다. */
export function sanitizeBlockCss(css: string): string {
  return css
    .slice(0, MAX_BLOCK_CSS)
    .replace(/<\/?\s*style/gi, "")
    .replace(/@import[^;]*;?/gi, "")
    .replace(/expression\s*\(|javascript:|behavior\s*:|-moz-binding/gi, "");
}

/** 편집본 HTML·CSS 안의 회원 파일 참조(obj:…)를 찾는다. */
export const OBJ_REF_RE = /obj:[a-z0-9_-]+\/[0-9a-f-]{36}\/[\w./-]+/gi;
export function findRefs(text: string): string[] {
  return [...text.matchAll(OBJ_REF_RE)].map((m) => m[0]);
}
export function resolveRefs(text: string, resolve: (v: string) => string): string {
  return text.replace(OBJ_REF_RE, (v) => resolve(v));
}

export const EMPTY_DOC: ProjectDoc = { v: 1, title: "새 홈페이지", blocks: [] };

const AREAS: Area[] = ["header", "content", "footer"];

function cleanMap(input: unknown, allow: (v: string) => boolean): Record<string, string> | undefined {
  if (!input || typeof input !== "object") return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!/^\d{1,4}$/.test(k) || typeof v !== "string") continue;
    if (v.length > MAX_TEXT || !allow(v)) continue;
    out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export function isImageRef(v: string): boolean {
  return /^https:\/\/[^\s"'<>()]+$/.test(v) || /^obj:[a-z0-9_-]+\/[0-9a-f-]{36}\/[\w./-]+$/i.test(v);
}

/** 화면에서 받은 문서를 검사해 안전한 모양으로만 돌려준다(모르는 칸·잘못된 값은 버림). */
export function sanitizeDoc(input: unknown): ProjectDoc | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as { title?: unknown; blocks?: unknown; pages?: unknown; seo?: unknown; site?: unknown; style?: unknown };
  if (!Array.isArray(raw.blocks)) return null;
  const seen = new Set<string>();
  const blocks = cleanBlocks(raw.blocks, seen, AREAS);
  const pages: ProjectPage[] = [];
  const files = new Set<string>();
  const ids = new Set<string>();
  if (Array.isArray(raw.pages)) {
    for (const pg of raw.pages.slice(0, MAX_PAGES)) {
      if (!pg || typeof pg !== "object") continue;
      const r = pg as Record<string, unknown>;
      const id = typeof r.id === "string" && /^[\w-]{1,40}$/.test(r.id) && r.id !== MAIN_PAGE ? r.id : "";
      const file = typeof r.file === "string" ? r.file.trim().toLowerCase() : "";
      if (!id || ids.has(id) || !isPageFile(file) || files.has(file)) continue;
      ids.add(id); files.add(file);
      const name = typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 40) : file;
      const seo = cleanSeo(r.seo);
      pages.push({ id, name, file, ...(seo ? { seo } : {}), blocks: cleanBlocks(Array.isArray(r.blocks) ? r.blocks : [], seen, ["content"]) });
    }
  }
  const title = typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 80) : EMPTY_DOC.title;
  const style = cleanStyle(raw.style);
  const seo = cleanSeo(raw.seo);
  const site = cleanSite(raw.site);
  return { v: 1, title, blocks, ...(style ? { style } : {}), ...(pages.length ? { pages } : {}), ...(seo ? { seo } : {}), ...(site ? { site } : {}) };
}

function cleanBlocks(list: unknown[], seen: Set<string>, areas: Area[]): ProjectBlock[] {
  const blocks: ProjectBlock[] = [];
  for (const b of list.slice(0, MAX_BLOCKS)) {
    if (!b || typeof b !== "object") continue;
    const r = b as Record<string, unknown>;
    const blockId = Number(r.blockId);
    const area = r.area as Area;
    const uid = typeof r.uid === "string" && /^[\w-]{1,40}$/.test(r.uid) ? r.uid : "";
    if (!Number.isInteger(blockId) || blockId <= 0 || !areas.includes(area) || !uid || seen.has(uid)) continue;
    seen.add(uid);
    const texts = cleanMap(r.texts, () => true);
    const images = cleanMap(r.images, isImageRef);
    const html = typeof r.html === "string" && r.html.trim() ? sanitizeBlockHtml(r.html) : undefined;
    const css = typeof r.css === "string" && r.css.trim() ? sanitizeBlockCss(r.css) : undefined;
    const opts = cleanOpts(r.opts);
    blocks.push({ uid, blockId, area, ...(texts ? { texts } : {}), ...(images ? { images } : {}), ...(html ? { html } : {}), ...(css ? { css } : {}), ...(opts ? { opts } : {}) });
  }
  return blocks;
}

const plain = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : undefined);

function cleanSeo(input: unknown): PageSeo | undefined {
  if (!input || typeof input !== "object") return undefined;
  const r = input as Record<string, unknown>;
  const o: PageSeo = {};
  const t = plain(r.title, 80); if (t) o.title = t;
  const d = plain(r.desc, 300); if (d) o.desc = d;
  const k = plain(r.keywords, 200); if (k) o.keywords = k;
  if (typeof r.ogImage === "string" && isImageRef(r.ogImage)) o.ogImage = r.ogImage;
  return Object.keys(o).length ? o : undefined;
}

function cleanSite(input: unknown): SiteSettings | undefined {
  if (!input || typeof input !== "object") return undefined;
  const r = input as Record<string, unknown>;
  const o: SiteSettings = {};
  if (typeof r.favicon === "string" && isImageRef(r.favicon)) o.favicon = r.favicon;
  const seo = cleanSeo(r.seo); if (seo) o.seo = seo;
  if (typeof r.formUrl === "string" && /^https:\/\/[^\s"'<>]{8,500}$/.test(r.formUrl.trim()) && !/imbackend\.com/i.test(r.formUrl)) o.formUrl = r.formUrl.trim();
  return Object.keys(o).length ? o : undefined;
}

/** 모든 페이지의 블록(메인 → 추가 페이지 순서). */
export function allBlocks(doc: ProjectDoc): ProjectBlock[] {
  return [...doc.blocks, ...(doc.pages ?? []).flatMap((p) => p.blocks)];
}

/** 한 페이지를 그릴 블록: 메인은 doc.blocks, 추가 페이지는 메인의 헤더·푸터 + 그 페이지 본문. */
export function pageBlocks(doc: ProjectDoc, pageId: string = MAIN_PAGE): ProjectBlock[] | null {
  if (pageId === MAIN_PAGE) return doc.blocks;
  const page = doc.pages?.find((p) => p.id === pageId);
  if (!page) return null;
  return [...doc.blocks.filter((b) => b.area === "header"), ...page.blocks, ...doc.blocks.filter((b) => b.area === "footer")];
}

/** 페이지의 검색 정보(페이지 값 → 프로젝트 공통 값 → 프로젝트 이름). */
export function pageMeta(doc: ProjectDoc, pageId: string = MAIN_PAGE): Required<Pick<PageSeo, "title">> & PageSeo & { favicon?: string } {
  const page = pageId === MAIN_PAGE ? null : doc.pages?.find((p) => p.id === pageId);
  const own = page ? page.seo : doc.seo;
  const common = doc.site?.seo;
  const title = own?.title || (page ? `${page.name} | ${common?.title || doc.title}` : common?.title || doc.title);
  return { title, desc: own?.desc || common?.desc, keywords: own?.keywords || common?.keywords, ogImage: own?.ogImage || common?.ogImage, favicon: doc.site?.favicon };
}

function cleanStyle(input: unknown): ProjectStyle | undefined {
  if (!input || typeof input !== "object") return undefined;
  const out: ProjectStyle = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (typeof v !== "string") continue;
    if ((STYLE_VARS as readonly string[]).includes(k) && isColor(v)) out[k] = v.trim();
    if (k === "font" && (STYLE_FONTS as readonly string[]).includes(v)) out.font = v;
    const sz = /^fs-(h[1-6]|p[1-3])(-mo)?$/.exec(k);
    if (sz && SIZE_RE.test(v.trim())) out[k] = v.trim();
    if (/^ht-(lg|md|sm)(-mo)?$/.test(k) && SIZE_RE.test(v.trim())) out[k] = v.trim();
    if (k === "btn-radius" && SIZE_RE.test(v.trim())) out[k] = v.trim();
    if (BTN_KEY_RE.test(k) && isColor(v)) out[k] = v.trim();
  }
  return Object.keys(out).length ? out : undefined;
}

const NUM_OPTS = ["padTop", "padBottom", "padTopMo", "padBottomMo"] as const;

export function cleanOpts(input: unknown): BlockOpts | undefined {
  if (!input || typeof input !== "object") return undefined;
  const r = input as Record<string, unknown>;
  const o: BlockOpts = {};
  for (const k of NUM_OPTS) { const n = Number(r[k]); if (r[k] !== undefined && r[k] !== null && r[k] !== "" && Number.isFinite(n) && n >= 0 && n <= 600) o[k] = Math.round(n); }
  if (r.hidePc === true) o.hidePc = true;
  if (r.hideMo === true) o.hideMo = true;
  if (typeof r.bgColor === "string" && isColor(r.bgColor)) o.bgColor = r.bgColor.trim();
  if (typeof r.bgImage === "string" && isImageRef(r.bgImage)) o.bgImage = r.bgImage;
  if (r.bgFixed === true) o.bgFixed = true;
  if (typeof r.overlayColor === "string" && isColor(r.overlayColor)) o.overlayColor = r.overlayColor.trim();
  const op = Number(r.overlayOpacity);
  if (r.overlayOpacity !== undefined && Number.isFinite(op) && op >= 0 && op <= 100) o.overlayOpacity = Math.round(op);
  if (r.position === "fixed" || r.position === "absolute") o.position = r.position;
  const lh = Number(r.logoH);
  if (r.logoH !== undefined && Number.isFinite(lh) && lh >= 0.8 && lh <= 20) o.logoH = Math.round(lh * 10) / 10;
  return Object.keys(o).length ? o : undefined;
}

/** 블록 옵션을 CSS로 만든다. sel은 블록 최상위 요소 선택자(#블록id-uid). 회원 그림(obj:…)은 그대로 두고 조립할 때 주소로 바꾼다. */
export function blockOptionsCss(sel: string, o?: BlockOpts): string {
  if (!o) return "";
  const out: string[] = [];
  const pc: string[] = [];
  if (o.padTop !== undefined) pc.push(`padding-top:${o.padTop}px`);
  if (o.padBottom !== undefined) pc.push(`padding-bottom:${o.padBottom}px`);
  if (o.bgColor) pc.push(`background-color:${o.bgColor}`);
  if (o.bgImage) pc.push(`background-image:url("${o.bgImage.replace(/["\\]/g, "")}")`, "background-size:cover", "background-position:center", "background-repeat:no-repeat");
  if (o.bgFixed) pc.push("background-attachment:fixed");
  if (o.position) pc.push(`position:${o.position} !important`, "width:100%", "top:0", "left:0", "z-index:999");
  if (o.overlayColor !== undefined || o.overlayOpacity !== undefined) pc.push("position:relative", "overflow:hidden");
  if (pc.length) out.push(`${sel}{${pc.join(";")}}`);
  if (o.overlayColor !== undefined || o.overlayOpacity !== undefined) {
    out.push(`${sel}>.block_overlay{position:absolute;inset:0;z-index:0;pointer-events:none;background-color:${o.overlayColor ?? "#000"};opacity:${(o.overlayOpacity ?? 40) / 100}}`);
    out.push(`${sel}>.block_overlay~*{position:relative;z-index:1}`);
  }
  if (o.logoH !== undefined) out.push(`${sel} .header-title a,${sel} .footer-logo a{height:${o.logoH}rem}${sel} .header-title img,${sel} .footer-logo img{height:100%;object-fit:contain}`);
  if (o.hidePc) out.push(`@media (min-width:993px){${sel}{display:none !important}}`);
  const mo: string[] = [];
  if (o.padTopMo !== undefined) mo.push(`padding-top:${o.padTopMo}px`);
  if (o.padBottomMo !== undefined) mo.push(`padding-bottom:${o.padBottomMo}px`);
  if (o.bgFixed) mo.push("background-attachment:scroll");
  if (mo.length) out.push(`@media (max-width:992px){${sel}{${mo.join(";")}}}`);
  if (o.hideMo) out.push(`@media (max-width:992px){${sel}{display:none !important}}`);
  return out.join("\n");
}

/** 스타일 가이드 값을 :root CSS로 만든다(미리보기·내보내기 공통). */
export function styleCss(style?: ProjectStyle): string {
  if (!style) return "";
  // PC 크기만 바꿔도 모바일은 원래 크기를 유지한다(뒤에 오는 :root가 꾸밈 파일의 모바일 값을 덮지 않게).
  const moOf = (pre: string, defs: Record<string, [string, string]>) => Object.keys(defs).flatMap((t) => {
    const m = style[`${pre}-${t}-mo`] ?? (style[`${pre}-${t}`] ? defs[t][1] : undefined);
    return m ? [`--${pre}-${t}:${m};`] : [];
  });
  const mo = [...moOf("fs", SIZE_DEFAULTS), ...moOf("ht", HT_DEFAULTS)];
  const vars = Object.entries(style).filter(([k]) => k !== "font" && !k.endsWith("-mo") && !k.startsWith("btn-")).map(([k, v]) => {
    const rgb = /^#([0-9a-f]{6})$/i.exec(v)?.[1];
    const extra = rgb ? `--${k}-rgb:${parseInt(rgb.slice(0, 2), 16)},${parseInt(rgb.slice(2, 4), 16)},${parseInt(rgb.slice(4, 6), 16)};` : "";
    return `--${k}:${v};${extra}`;
  });
  const font = style.font ? `body{font-family:var(--${style.font});}` : "";
  const btn: string[] = [];
  if (style["btn-radius"]) btn.push(`.btnset:not(.btnset-round){border-radius:${style["btn-radius"]};}`);
  for (const b of BTN_STYLES) {
    const g = (p: string) => style[`btn-${b}-${p}`];
    const base = [g("bg") && `background-color:${g("bg")}`, g("color") && `color:${g("color")}`, g("border") && `border-color:${g("border")}`].filter(Boolean);
    const hover = [g("hbg") && `background-color:${g("hbg")}`, g("hcolor") && `color:${g("hcolor")}`, g("border") && `border-color:${g("border")}`].filter(Boolean);
    if (base.length) btn.push(`.btnset.btnset-${b}{${base.join(";")};}`);
    if (g("hbg") || g("hcolor")) btn.push(`.btnset.btnset-${b}:hover{${hover.join(";")};}`);
  }
  return [vars.length ? `:root{${vars.join("")}}` : "", font, btn.join(""), mo.length ? `@media (max-width:992px){:root{${mo.join("")}}}` : ""].join("");
}

export function newUid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/** 헤더 → 본문 → 푸터 순서로 정렬(같은 영역 안에서는 들어온 순서 유지). */
export function orderBlocks<T extends { area: Area }>(blocks: T[]): T[] {
  return AREAS.flatMap((a) => blocks.filter((b) => b.area === a));
}

// ── 글 조각 ──
// 태그 사이 글 가운데 글자(한글·영문·숫자)가 있는 것. script·style 안은 건너뛴다.
type Piece = { at: number; text: string };

function splitPieces(html: string): { parts: string[]; pieces: Piece[] } {
  const parts = html.split(/(<[^>]*>)/);
  const pieces: Piece[] = [];
  let skip: string | null = null;
  parts.forEach((p, i) => {
    if (p.startsWith("<")) {
      const open = /^<(script|style|textarea)\b/i.exec(p);
      if (open && !p.endsWith("/>")) skip = open[1].toLowerCase();
      else if (skip && new RegExp(`^</${skip}\\b`, "i").test(p)) skip = null;
      return;
    }
    if (skip) return;
    if (/[0-9A-Za-z가-힣]/.test(p) && p.trim()) pieces.push({ at: i, text: p });
  });
  return { parts, pieces };
}

const decode = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const encode = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 블록 HTML의 글 조각(앞뒤 공백 뺀 읽기용 글) 목록. */
export function extractTexts(html: string): string[] {
  return splitPieces(html).pieces.map((p) => decode(p.text).replace(/\s+/g, " ").trim());
}

// ── 그림 자리 ──
// <img src="…"> 와 style 안 url(…). 나타나는 순서대로 번호를 매긴다.
const IMG_RE = /(<img\b[^>]*?\ssrc=")([^"]+)(")|(url\(\s*['"]?)([^'")]+?)(['"]?\s*\))/g;

export function extractImages(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(IMG_RE)) out.push(m[2] ?? m[5]);
  return out;
}

/** 글·그림 덮어쓰기를 블록 HTML에 적용한다. resolveImage는 저장값(obj:… 등)을 실제 주소로 바꾼다. */
export function applyOverrides(html: string, texts?: Record<string, string>, images?: Record<string, string>, resolveImage: (v: string) => string = (v) => v): string {
  let out = html;
  if (texts && Object.keys(texts).length) {
    const { parts, pieces } = splitPieces(out);
    pieces.forEach((p, n) => {
      const v = texts[String(n)];
      if (v === undefined) return;
      const lead = /^\s*/.exec(p.text)![0];
      const tail = /\s*$/.exec(p.text)![0];
      parts[p.at] = lead + encode(v.replace(/\s*\n\s*/g, " ")) + tail; // 줄바꿈을 <br>로 넣으면 조각이 쪼개져 번호가 밀린다
    });
    out = parts.join("");
  }
  if (images && Object.keys(images).length) {
    let n = 0;
    out = out.replace(IMG_RE, (whole, a, _s, c, d, _u, f) => {
      const v = images[String(n++)];
      if (v === undefined) return whole;
      const url = resolveImage(v).replace(/["'()<>\s]/g, encodeURIComponent);
      return a !== undefined ? `${a}${url}${c}` : `${d}${url}${f}`;
    });
  }
  return out;
}

/** 회원 파일 참조 obj:<bucket>/<path> 를 나눈다. */
export function parseObjRef(v: string): { bucket: string; path: string } | null {
  const m = /^obj:([a-z0-9_-]+)\/(.+)$/i.exec(v);
  return m ? { bucket: m[1], path: m[2] } : null;
}
