// 디자인 빌더 E12 — 본사 템플릿: 몰 하나의 게시된 7조각을 「다른 몰이 써도 되는 템플릿」으로 바꾸는 순수 변환(2026-11-28)
// 플랜: docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §4·§12 (Master B2B-IT12-E12-LOCAL-SANITIZER)
// 이 파일은 DB·네트워크를 쓰지 않는다. 기존 read* 함수로 7조각을 읽고(모르는 칸은 버림), 허용 목록에 있는 칸만 남긴다.
// 원칙(등록표 templates.ts와 같음): 템플릿에는 그림과 몰마다 다른 사실(사업자 정보·연락처·상품·카테고리·몰 주소)을 넣지 않는다.
// 바닥글 계좌 표시(show_bank)는 템플릿에 싣지 않는다(Master msg_f68bfec0e7e5). 적용할 때 대상 몰의 기존 값(또는 명시한 정책)을 쓰고,
// 값이 없으면 프로그램 기본 DEFAULT_FOOTER.show_bank(readFooter와 같은 기본값)를 쓴다. 분양몰 잠금은 저장·게시 때 0081이 강제한다.
// 확장자(.ts)까지 적는다 — `node --test`가 이 파일을 바로 읽기 때문

import { readDoc, type Block, type BlocksDoc } from "../blocks.ts";
import { readTheme } from "../theme.ts";
import { DEFAULT_FOOTER, readFooter, readHeader, readPopup, type FooterDesign, type HeaderDesign, type MenuLink } from "./frame.ts";
import { readDetail, readList } from "./pages.ts";
import { findColor, type DesignSet } from "./templates.ts";

export const STORE_NAME_TOKEN = "{{storeName}}";
export const STORE_SLUG_TOKEN = "{{storeSlug}}";
export const MAX_PART_BYTES = 20000; // 0080 조각 한도와 같음
export const DESIGN_KEYS = ["theme", "header", "footer", "popup", "list", "detail", "home"] as const;

/** 그림·임의 글·외부 자료가 핵심이라 통째로 빼는 블록 */
export const DROPPED_BLOCK_TYPES = ["slider", "banner", "gallery", "html", "video", "category_icons"] as const;

/** 몰마다 다른 사실(등록표 시험 templates-extra-5의 목록과 같은 뜻). 들어 있으면 그 글을 뺀다 */
export const CLAIMS = /인증|보증|정품|증정|쿠폰|무료\s*배송|당일|오늘\s*(출발|출고|발송)|최저가|1위|식약처|특허|100\s*%|유기농|무농약|국내산|산지\s*직송|효과|효능|친환경|무첨가|신선도|A\/?S|에이에스/;

/** 개인·사업자 식별 정보와 외부 주소. 들어 있으면 그 글을 뺀다 */
const PII: { what: string; re: RegExp }[] = [
  { what: "전화번호", re: /(?:\+?82[-\s.]?)?0\d{1,2}[-\s.)]?\d{3,4}[-\s.]?\d{4}|1[5-9]\d{2}[-\s.]?\d{4}/ },
  { what: "이메일", re: /[\w.+-]+@[\w-]+\.[\w.-]+/ },
  { what: "사업자번호", re: /\d{3}[-\s]?\d{2}[-\s]?\d{5}/ },
  { what: "계좌번호", re: /\d{2,6}-\d{2,6}-\d{2,8}/ },
  { what: "주소", re: /[가-힣]+(?:시|도)\s*[가-힣]+(?:시|군|구)\s*[가-힣0-9]+(?:로|길|동|읍|면)\s*\d/ },
  { what: "외부 주소", re: /https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|kr|co\.kr|io|xyz|shop)\b/i },
  { what: "저장소 서명 주소", re: /\/storage\/v1\/object\/sign\/|[?&](?:token|X-Amz-Signature|sig)=/i },
];

/** 템플릿에 남겨도 되는 몰 안 공통 화면(상품·카테고리 번호가 없는 화면만) */
const GENERIC_PATHS = new Set(["", "notices", "faq", "search", "cart", "my", "quick-order", "quotes", "inquiries", "orders", "products"]);

export type HqSource = {
  storeId: string;
  storeName: string;
  storeSlug: string;
  /** 이 원본에서 보이는 사업자 정보 등 추가로 지울 글(선택) — 상호·대표자 이름 등 */
  extraIdentifiers?: string[];
};
export type HqSanitizeInput = {
  snapshot: unknown; // { theme, header, footer, popup, list, detail, home } — 원본 몰 「게시본」
  source: HqSource;
  /** 본사 관리자 판정 결과. true가 아니면(빠짐 포함) 변환하지 않는다 */
  isHqAdmin?: boolean;
  /** 관리자에게 이미 허용된 원본 몰(직원인 몰)과 샘플몰 번호 */
  allowedSourceIds: readonly string[];
  /** 「원본 색 그대로」 — 적용하는 몰에서 색 고르기를 숨긴다 */
  keepOriginalColor?: boolean;
  /** 원본을 떠 온 시각(타임세일 남은 날 계산 기준) */
  capturedAt: number;
};
/** 템플릿 바닥글 — 계좌 표시 칸 없음(대상 몰 정책) */
export type HqTemplateFooter = Omit<FooterDesign, "show_bank">;
export type HqTemplateDesign = Omit<DesignSet, "home" | "footer"> & { footer: HqTemplateFooter; home: BlocksDoc };
/** 적용할 몰 쪽 입력. showBank: 대상 몰의 기존 바닥글 값 또는 명시한 정책. 없으면 프로그램 기본값 */
export type HqApplyContext = { now: number; storeName: string; storeSlug: string; showBank?: boolean };
export type HqTemplate = {
  design: HqTemplateDesign;
  /** 타임세일 블록 id → 적용 시각부터 끝날 때까지 날 수 */
  timesaleDays: Record<string, number>;
  colorPicker: boolean;
};
export type HqSanitizeResult = { ok: true; value: HqTemplate; notes: string[] } | { ok: false; error: string };

const DAY = 86_400_000;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length;
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Ctx = { source: HqSource; count: Map<string, number> };
const bump = (ctx: Ctx, key: string, n = 1) => ctx.count.set(key, (ctx.count.get(key) ?? 0) + n);

/** 글 하나 정리: 원본 몰 이름 → 자리표, 식별 정보·몰 고유 약속이 있으면 null(그 글을 뺌) */
export function scrubText(raw: string, source: HqSource, onDrop?: (what: string) => void): string | null {
  let s = raw;
  const names = [source.storeName, ...(source.extraIdentifiers ?? [])].map((n) => n.trim()).filter((n) => n.length >= 2);
  for (const extra of source.extraIdentifiers ?? []) {
    if (extra.trim().length >= 2 && new RegExp(escRe(extra.trim()), "i").test(s)) { onDrop?.("사업자 정보"); return null; }
  }
  if (names[0]) s = s.replace(new RegExp(escRe(names[0]), "gi"), STORE_NAME_TOKEN);
  if (source.storeSlug.length >= 3) {
    if (new RegExp(`(^|[^a-z0-9-])${escRe(source.storeSlug)}([^a-z0-9-]|$)`, "i").test(s)) { onDrop?.("몰 주소"); return null; }
  }
  for (const p of PII) if (p.re.test(s)) { onDrop?.(p.what); return null; }
  if (CLAIMS.test(s)) { onDrop?.("몰 고유 약속 문구"); return null; }
  return s;
}

/** 링크 정리: 같은 몰 안 공통 화면과 같은 화면 안 이동(#)만 남긴다. 몰 주소는 자리표로. 그 밖은 null */
export function templateLink(raw: string, source: HqSource): string | null {
  const l = raw.trim();
  if (!l) return "";
  if (/^#[A-Za-z0-9_-]{1,60}$/.test(l)) return l;
  const m = /^\/s\/([a-z0-9-]+)(?:\/([a-z-]*))?\/?$/i.exec(l);
  if (m && m[1].toLowerCase() === source.storeSlug.toLowerCase() && GENERIC_PATHS.has((m[2] ?? "").toLowerCase())) {
    return `/s/${STORE_SLUG_TOKEN}${m[2] ? `/${m[2].toLowerCase()}` : ""}`;
  }
  return null; // 외부 주소, 다른 몰, 상품·카테고리 상세, 물음표 붙은 주소, 플랫폼 화면
}

function cleanLinks(list: MenuLink[], ctx: Ctx, where: string): MenuLink[] {
  const out: MenuLink[] = [];
  for (const it of list) {
    const link = templateLink(it.link, ctx.source);
    const label = scrubText(it.label, ctx.source, (w) => bump(ctx, `${where} 이름(${w})`));
    if (link === null) { bump(ctx, `${where} 링크(외부·상품·다른 몰)`); continue; }
    if (label === null || !label.trim()) continue;
    out.push({ label, link });
  }
  return out;
}

function cleanHeader(h: HeaderDesign, ctx: Ctx): HeaderDesign {
  const logos = [h.logo, h.logo_footer, h.logo_page].filter(Boolean).length;
  if (logos) bump(ctx, "로고 그림", logos);
  let band = { ...h.band };
  if (band.text) {
    const text = scrubText(band.text, ctx.source, (w) => bump(ctx, `맨 위 띠 글(${w})`));
    const link = templateLink(band.link, ctx.source);
    if (link === null) bump(ctx, "맨 위 띠 링크(외부·상품·다른 몰)");
    band = text === null ? { text: "", link: "", bg: band.bg } : { text, link: link ?? "", bg: band.bg };
  } else band = { text: "", link: "", bg: band.bg };
  const menu = h.menu
    .map((m) => {
      const [top] = cleanLinks([{ label: m.label, link: m.link }], ctx, "머리글 메뉴");
      return top ? { ...top, children: cleanLinks(m.children, ctx, "머리글 아래 메뉴") } : null;
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);
  return { band, logo: "", logo_footer: "", logo_page: "", menu, show_categories: h.show_categories, search: h.search };
}

function cleanFooter(f: FooterDesign, ctx: Ctx): HqTemplateFooter {
  if (f.note) bump(ctx, "바닥글 안내 문구(사업자 정보)");
  const columns = f.columns
    .map((c) => ({ title: scrubText(c.title, ctx.source, (w) => bump(ctx, `바닥글 묶음 이름(${w})`)) ?? "", links: cleanLinks(c.links, ctx, "바닥글") }))
    .filter((c) => c.links.length > 0);
  return { columns, note: "" }; // show_bank는 싣지 않는다 — 적용 때 대상 몰 정책
}

const NEW_SOURCE = { source: "new" as const, category_id: "", product_ids: [] as string[] };
function resetSource<T extends { source: string; category_id: string; product_ids: string[] }>(s: T, ctx: Ctx): T {
  if (s.source === "new" && !s.category_id && !s.product_ids.length) return s;
  bump(ctx, "상품·카테고리 고른 칸 → 신상품");
  return { ...s, ...NEW_SOURCE };
}

/** 블록 하나 정리. null이면 뺀다 */
function cleanBlock(b: Block, ctx: Ctx, capturedAt: number, timesaleDays: Record<string, number>): Block | null {
  if ((DROPPED_BLOCK_TYPES as readonly string[]).includes(b.type)) { bump(ctx, `블록 빼기(${b.type})`); return null; }
  const { show_from, show_until, ...rest } = b;
  if (show_from || show_until) bump(ctx, "블록 노출 기간");
  const blk = clone(rest) as Block;
  const t = (v: string, what: string, fallback = "") => scrubText(v, ctx.source, (w) => bump(ctx, `${what}(${w})`)) ?? fallback;
  const s = blk.settings as unknown as Record<string, unknown>;
  switch (blk.type) {
    case "topbar": {
      const items = (s.items as { text: string; link: string; bg: string }[])
        .map((it) => {
          const text = scrubText(it.text, ctx.source, (w) => bump(ctx, `띠 배너 글(${w})`));
          const link = templateLink(it.link, ctx.source);
          if (link === null) bump(ctx, "띠 배너 링크(외부·상품·다른 몰)");
          return text ? { text, link: link ?? "", bg: it.bg } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      if (!items.length) { bump(ctx, "블록 빼기(topbar — 남은 글 없음)"); return null; }
      s.items = items;
      break;
    }
    case "showcase":
      s.title = t(s.title as string, "블록 제목");
      Object.assign(s, resetSource(s as never, ctx));
      break;
    case "tabs":
      s.title = t(s.title as string, "블록 제목");
      s.tabs = (s.tabs as { label: string; source: string; category_id: string; product_ids: string[] }[]).map((tab, i) => ({
        ...resetSource(tab, ctx),
        label: t(tab.label, "탭 이름", `추천 ${i + 1}`) || `추천 ${i + 1}`,
      }));
      break;
    case "timesale": {
      s.title = t(s.title as string, "블록 제목");
      s.subtitle = t(s.subtitle as string, "블록 부제");
      Object.assign(s, resetSource(s as never, ctx));
      const end = Date.parse(s.ends_at as string);
      const days = Number.isFinite(end) ? Math.ceil((end - capturedAt) / DAY) : 7;
      timesaleDays[blk.id] = Math.min(30, Math.max(1, days));
      s.ends_at = ""; // 적용할 때 채움(materializeHqTemplate)
      bump(ctx, "타임세일 끝 시각 → 적용 시각 기준");
      break;
    }
    case "hero": {
      for (const k of ["eyebrow", "accent", "text"] as const) s[k] = t(s[k] as string, "큰 제목 영역 글");
      s.title = t(s.title as string, "큰 제목", STORE_NAME_TOKEN) || STORE_NAME_TOKEN;
      for (const k of ["button", "button2"] as const) {
        const btn = s[k] as { label: string; link: string };
        const link = templateLink(btn.link, ctx.source);
        const label = scrubText(btn.label, ctx.source, (w) => bump(ctx, `단추 이름(${w})`));
        if (link === null) bump(ctx, "단추 링크(외부·상품·다른 몰)");
        s[k] = link === null || label === null ? { label: "", link: "" } : { label, link };
      }
      Object.assign(s, resetSource(s as never, ctx));
      break;
    }
    case "notice":
    case "reviews":
      s.title = t(s.title as string, "블록 제목");
      break;
  }
  return blk;
}

/**
 * 원본 몰 게시본 7조각 → 본사 템플릿. 실패하면 이유 한 줄, 성공하면 무엇을 바꿨는지 notes.
 * 입력은 바꾸지 않는다(순수 함수).
 */
export function toHqTemplate(input: HqSanitizeInput): HqSanitizeResult {
  if (input.isHqAdmin !== true) return { ok: false, error: "본사 관리자 확인이 없어 템플릿을 만들 수 없습니다." };
  const src = input.source;
  if (!src || !src.storeId || !input.allowedSourceIds.includes(src.storeId)) {
    return { ok: false, error: "이 몰은 템플릿 원본으로 쓸 수 없습니다(직원인 몰·샘플몰만)." };
  }
  const snap = (input.snapshot && typeof input.snapshot === "object" ? input.snapshot : {}) as Record<string, unknown>;
  const ctx: Ctx = { source: src, count: new Map() };

  const theme = readTheme(snap.theme);
  const header = cleanHeader(readHeader(snap.header), ctx);
  const footer = cleanFooter(readFooter(snap.footer), ctx);
  const popupIn = readPopup(snap.popup);
  if (popupIn.items.length) bump(ctx, "팝업 그림", popupIn.items.length);
  const popup = { items: [], hide_days: popupIn.hide_days };
  const listIn = readList(snap.list);
  if (listIn.banner) bump(ctx, "목록 배너 그림");
  if (listIn.overrides.length) bump(ctx, "카테고리별 목록 설정", listIn.overrides.length);
  if (listIn.page_banners && Object.keys(listIn.page_banners).length) bump(ctx, "화면별 배너 그림", Object.keys(listIn.page_banners).length);
  const list = { columns: listIn.columns, sort: listIn.sort, hide_soldout: listIn.hide_soldout, ...(listIn.card ? { card: listIn.card } : {}), overrides: [] };
  const detailIn = readDetail(snap.detail);
  const detailImgs = detailIn.top_images.length + detailIn.bottom_images.length;
  if (detailImgs) bump(ctx, "상품 상세 공통 그림", detailImgs);
  const detail = { show_coupons: detailIn.show_coupons, show_boards: detailIn.show_boards, top_images: [], bottom_images: [] };

  const homeIn = readDoc(snap.home);
  const timesaleDays: Record<string, number> = {};
  const blocks = homeIn.blocks.map((b) => cleanBlock(b, ctx, input.capturedAt, timesaleDays)).filter((b): b is Block => b !== null);
  const home: BlocksDoc = { schema_version: homeIn.schema_version, blocks };

  const design: HqTemplateDesign = { theme, header, footer, popup, list, detail, home };
  for (const k of DESIGN_KEYS) {
    if (bytes(design[k]) > MAX_PART_BYTES) return { ok: false, error: `${k} 조각이 너무 큽니다(${MAX_PART_BYTES.toLocaleString()}바이트까지).` };
  }
  const leftover = findStoreData(design, src);
  if (leftover.length) return { ok: false, error: `몰 자료가 남아 템플릿으로 만들 수 없습니다: ${leftover[0]}` };

  const notes = [...ctx.count.entries()].map(([k, n]) => `${k} ${n}곳`);
  return { ok: true, value: { design, timesaleDays, colorPicker: !input.keepOriginalColor }, notes };
}

/**
 * 몰 자료가 남았는지 다시 확인(서버 이중 확인과 같은 규칙 — DB 함수 계약 제안 §6).
 * 비어 있으면 깨끗하다. source를 주면 원본 몰 이름·주소도 찾는다.
 */
export function findStoreData(design: unknown, source?: HqSource): string[] {
  const found: string[] = [];
  const d = (design && typeof design === "object" ? design : {}) as Record<string, unknown>;
  for (const k of Object.keys(d)) if (!(DESIGN_KEYS as readonly string[]).includes(k)) found.push(`모르는 조각 ${k}`);
  const foot = d.footer && typeof d.footer === "object" ? (d.footer as Record<string, unknown>) : {};
  if ("show_bank" in foot) found.push("바닥글 계좌 표시 footer.show_bank(템플릿에 싣지 않음 — 대상 몰 정책)");
  const IMAGE_KEYS = new Set(["image", "mobile_image", "logo", "logo_footer", "logo_page", "url"]);
  // 사람이 적는 글 칸만 글 검사(정렬·모양 같은 고정 값은 보지 않음)
  const TEXT_KEYS = new Set(["text", "label", "title", "subtitle", "eyebrow", "accent", "headline", "sub", "button_label"]);
  const walk = (v: unknown, path: string) => {
    if (typeof v === "string") {
      const key = path.split(".").pop() ?? "";
      if (IMAGE_KEYS.has(key) && v) found.push(`그림·영상 주소 ${path}`);
      else if (key === "category_id" && v) found.push(`카테고리 번호 ${path}`);
      else if (key === "html" && v) found.push(`글(html) ${path}`);
      else if (key === "note" && path.startsWith("footer") && v) found.push(`바닥글 안내 문구 ${path}`);
      else if (v && key === "link") {
        if (source ? templateLink(v.replace(STORE_SLUG_TOKEN, source.storeSlug), source) === null : !/^(#|\/s\/\{\{storeSlug\}\})/.test(v)) found.push(`링크 ${path}`);
      } else if (v && TEXT_KEYS.has(key) && source) {
        if (scrubText(v, source) === null) found.push(`몰 자료 ${path}`);
        else if (source.storeName.trim().length >= 2 && v.toLowerCase().includes(source.storeName.trim().toLowerCase())) found.push(`몰 이름 ${path}`);
      }
      return;
    }
    if (Array.isArray(v)) {
      if (path.endsWith("product_ids") && v.length) found.push(`상품 번호 ${path}`);
      v.forEach((x, i) => walk(x, `${path}.${i}`));
      return;
    }
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (typeof o.type === "string" && (DROPPED_BLOCK_TYPES as readonly string[]).includes(o.type)) found.push(`뺄 블록 ${o.type} ${path}`);
      for (const [k, x] of Object.entries(o)) walk(x, path ? `${path}.${k}` : k);
    }
  };
  walk(d, "");
  return found;
}

/**
 * 템플릿 → 적용할 몰의 DesignSet(저장 없이 편집기에 여는 값). 자리표와 타임세일 끝 시각을 채운다.
 * 계좌 표시는 ctx.showBank(대상 몰의 기존 바닥글 값 또는 명시 정책)만 쓴다. 템플릿에 값이 끼어 있어도 무시한다.
 * ctx.showBank가 없으면 프로그램 기본값 DEFAULT_FOOTER.show_bank — 바닥글을 처음 만드는 몰과 같은 값이다.
 */
export function materializeHqTemplate(tpl: HqTemplate, colorId: string | null | undefined, ctx: HqApplyContext): DesignSet {
  const name = ctx.storeName.trim().slice(0, 40);
  const json = JSON.stringify(tpl.design)
    .split(STORE_NAME_TOKEN).join(JSON.stringify(name).slice(1, -1))
    .split(STORE_SLUG_TOKEN).join(ctx.storeSlug);
  const parsed = JSON.parse(json) as HqTemplateDesign & { footer: Record<string, unknown> };
  const { show_bank: _ignored, ...footerRest } = parsed.footer;
  const showBank = typeof ctx.showBank === "boolean" ? ctx.showBank : DEFAULT_FOOTER.show_bank;
  const out = { ...parsed, footer: { ...(footerRest as HqTemplateFooter), show_bank: showBank } } as DesignSet;
  for (const b of out.home.blocks) {
    if (b.type === "timesale") {
      const days = tpl.timesaleDays[b.id] ?? 7;
      (b.settings as { ends_at: string }).ends_at = new Date(ctx.now + days * DAY).toISOString();
    }
  }
  const color = tpl.colorPicker && colorId ? findColor(colorId) : null;
  if (color) out.theme = { ...out.theme, primary: color.primary, ...(out.theme.mode === "dark" ? {} : { bg: color.bg }) };
  return out;
}
