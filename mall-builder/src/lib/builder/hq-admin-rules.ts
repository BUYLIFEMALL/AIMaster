// 디자인 빌더 E12 — 본사 템플릿 관리 화면의 순수 규칙(입력 검사·점검표·상태별 단추·원본 몰 사본 모양)
// 서버 동작(src/app/hq/templates/actions.ts)과 화면이 같이 쓰고, DB 0083(가칭)의 표 제약과 같은 범위로 막는다.
// 플랜: docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §5-1 · §5-3 · §6 · §8-2(같은 사람 검토 허용, 점검표 5개 필수)
// 확장자(.ts)까지 적는다 — `node --test`가 이 파일을 바로 읽기 때문

import { INDUSTRIES, findColor, type Industry } from "./templates.ts";
import { BUSINESS_FIELDS, type BusinessInfo } from "../businessInfo.ts";
import { readDoc } from "../blocks.ts";
import { readTheme } from "../theme.ts";
import { readFooter, readHeader, readPopup } from "./frame.ts";
import { readDetail, readList } from "./pages.ts";
import { DESIGN_KEYS, DROPPED_BLOCK_TYPES, MAX_PART_BYTES, findStoreData } from "./hq-templates.ts";

export type HqStatus = "draft" | "review" | "published" | "withdrawn";
export const HQ_STATUSES: readonly HqStatus[] = ["draft", "review", "published", "withdrawn"];
/** 상태 글자와 색(색만으로 구분하지 않게 글자를 같이 쓴다) */
export const HQ_STATUS_LABEL: Record<HqStatus, { label: string; className: string }> = {
  draft: { label: "작성 중", className: "bg-gray-100 text-gray-800 border-gray-300" },
  review: { label: "검토 중", className: "bg-amber-50 text-amber-900 border-amber-300" },
  published: { label: "공개 중", className: "bg-emerald-50 text-emerald-900 border-emerald-300" },
  withdrawn: { label: "철회됨", className: "bg-rose-50 text-rose-900 border-rose-300" },
};

/** §5-3 공개 전 점검표 — 키는 DB publish 함수와 같다 */
export const HQ_CHECKLIST = [
  { key: "m375", label: "375px(휴대폰)에서 넘침·잘림이 없다" },
  { key: "d1280", label: "1280px(PC)에서 블록 순서가 의도대로다" },
  { key: "identity", label: "원본 몰 이름·로고·전화·계좌·사업자 정보가 보이지 않는다" },
  { key: "claims", label: "금지 문구가 없다(자동 검사 결과 확인)" },
  { key: "contrast", label: "다크 테마라면 글자 대비가 4.5 이상이다" },
] as const;
export type ChecklistKey = (typeof HQ_CHECKLIST)[number]["key"];
export type Checklist = Record<ChecklistKey, boolean>;

/** 점검표 읽기 — 5개 모두 실제 true일 때만 complete. 모르는 키는 버린다 */
export function readChecklist(raw: unknown): { value: Checklist; complete: boolean } {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const value = Object.fromEntries(HQ_CHECKLIST.map((c) => [c.key, o[c.key] === true])) as Checklist;
  return { value, complete: HQ_CHECKLIST.every((c) => value[c.key]) };
}

/**
 * 저장된 점검표가 「지금 판 내용(revision)」을 검토한 것인가(검수 보완 4 — 검토 뒤 내용이 바뀌면 무효).
 * DB는 공개할 때 checklist에 revision을 같이 남기고, 다시 공개는 그 revision이 지금과 같을 때만 허용한다.
 */
export function checklistMatches(raw: unknown, revision: number): boolean {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  return !!o && readChecklist(o).complete && typeof o.revision === "number" && Number.isSafeInteger(revision) && o.revision === revision;
}

/** 화면의 점검 체크 상태 — 어느 내용 판(revision)을 보고 체크했는지 같이 들고 있는다 */
export type CheckState = { revision: number; values: Record<string, boolean> };
/**
 * 지금 판에 맞는 체크만 돌려준다(재검수 보완 — 같은 템플릿 id라도 revision이 바뀌면 예전 체크를 버리고 새로 점검).
 * 새로 고침 뒤 같은 행이 그대로 남아도, 다른 판을 보고 한 체크로는 공개 단추가 켜지지 않는다
 */
export function freshChecks(state: CheckState | null | undefined, revision: number): CheckState {
  return state && state.revision === revision ? state : { revision, values: {} };
}

// ── 저장 경계 계약(재검수 보완) — DB 0083 mall_builder_private.hq_template_check와 같은 규칙. 시험이 SQL 글과 대조한다 ──
/** 첫 화면 블록에 허용하는 칸(DB: bk not in (...)) */
export const HQ_BLOCK_KEYS = ["id", "type", "visible", "settings", "style"] as const;
/** 디자인 전체 글에서 막는 흔적(DB: v_txt ~ / ~* 세 줄과 같은 정규식) */
export const HQ_TEXT_GUARDS: readonly { re: RegExp; message: string }[] = [
  { re: /(supabase\.co\/storage|data:image|\/storage\/v1\/object)/i, message: "몰 그림 주소가 남아 있습니다." },
  { re: /"(product_ids|category_id)"\s*:\s*("[^"]|\[\s*")/, message: "몰 상품·카테고리 선택이 남아 있습니다." },
  { re: /"type"\s*:\s*"html"/, message: "html 블록은 템플릿에 담을 수 없습니다." },
];
/**
 * Postgres jsonb::text 모양(키 뒤 ": ", 항목 사이 ", ")으로 쓴 글. DB는 조각 크기를 이 글의 바이트로 재므로
 * 앱도 같은 방식으로 재야 「앱은 통과, DB는 거절」이 없다(JSON.stringify는 공백이 없어 더 작게 나온다)
 */
export function jsonbText(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(jsonbText).join(", ")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}: ${jsonbText(o[k])}`).join(", ")}}`;
  }
  return JSON.stringify(v ?? null);
}
const utf8Bytes = (s: string) => new TextEncoder().encode(s).length;

/** DB hq_template_check의 블록 규칙을 그대로 — 객체, id·type 글, settings 객체, 허용 칸만, 뺄 블록 0, 타임세일 마감 빈칸 */
export function blockContractProblems(blocks: unknown): string[] {
  if (!Array.isArray(blocks)) return ["첫 화면 블록 모양이 올바르지 않습니다."];
  const out: string[] = [];
  for (const raw of blocks) {
    const b = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
    const settings = b?.settings;
    if (!b || typeof b.id !== "string" || typeof b.type !== "string" || !settings || typeof settings !== "object" || Array.isArray(settings)) {
      out.push("첫 화면 블록 모양이 올바르지 않습니다.");
      continue;
    }
    if (Object.keys(b).some((k) => !(HQ_BLOCK_KEYS as readonly string[]).includes(k))) out.push("첫 화면 블록에 허용되지 않은 칸이 있습니다.");
    if ((DROPPED_BLOCK_TYPES as readonly string[]).includes(b.type)) out.push(`템플릿에 담을 수 없는 블록입니다: ${b.type}`);
    if (b.type === "timesale" && (settings as Record<string, unknown>).ends_at !== "") out.push("타임세일 마감 날짜는 템플릿에 담을 수 없습니다(일수로).");
  }
  return out;
}

// ── 승인된 중첩 구조(3차 보완, Master msg_5bc16d58de05) ──
// 본사 템플릿에 들어갈 수 있는 모양 = 앱 타입(theme.ts·frame.ts·pages.ts·blocks.ts) ∩ 몰 자료 빼기(hq-templates.ts) 결과.
// 일반 몰 디자인보다 좁다: 로고·팝업 그림·상세 그림·카테고리별 설정·목록 배너·화면별 배너 없음, 바닥글 안내 빈칸, 상품 출처는 신상품만.
// DB 0083 mall_builder_private.hq_template_shape()가 같은 JSON을 돌려준다(시험이 글자 그대로 대조).
// 형식 이름은 jsonb_typeof와 같다: string · number · boolean · array · object. req = 반드시 있음, opt = 있어도 됨, 그 밖의 칸은 거절
type ShapeSpec = { req?: Record<string, string>; opt?: Record<string, string> };
const LINK: ShapeSpec = { req: { label: "string", link: "string" } };
const SRC = { source: "string", category_id: "string", product_ids: "array" };
export const HQ_SHAPE = {
  theme: { req: { primary: "string", bg: "string", radius: "string", button: "string", image_ratio: "string", mode: "string" } },
  header: { req: { band: "object", logo: "string", logo_footer: "string", logo_page: "string", menu: "array", show_categories: "boolean", search: "string" } },
  band: { req: { text: "string", link: "string", bg: "string" } },
  menu_item: { req: { label: "string", link: "string", children: "array" } },
  link: LINK,
  footer: { req: { columns: "array", note: "string" } },
  footer_column: { req: { title: "string", links: "array" } },
  popup: { req: { items: "array", hide_days: "number" } },
  list: { req: { columns: "number", sort: "string", hide_soldout: "boolean", overrides: "array" }, opt: { card: "object" } },
  card: { opt: { hide_discount: "boolean", hide_list_price: "boolean", hide_business: "boolean", style: "string" } },
  detail: { req: { show_coupons: "boolean", show_boards: "boolean", top_images: "array", bottom_images: "array" } },
  home: { req: { schema_version: "number", blocks: "array" } },
  block: { req: { id: "string", type: "string", visible: "boolean", settings: "object" }, opt: { style: "object" } },
  style: { opt: { pad_top: "number", pad_bottom: "number", width: "string", bg_color: "string", title_align: "string", title_color: "string", title_size: "string", title_font: "string", text_align: "string", hide_pc: "boolean", hide_mobile: "boolean" } },
  topbar_item: { req: { text: "string", link: "string", bg: "string" } },
  tab: { req: { label: "string", ...SRC } },
  settings_topbar: { req: { items: "array", rotate_sec: "number" } },
  settings_showcase: { req: { title: "string", ...SRC, columns: "number", limit: "number" }, opt: { card: "object", layout: "string", skin: "string" } },
  settings_notice: { req: { title: "string", count: "number" }, opt: { skin: "string" } },
  settings_tabs: { req: { title: "string", tabs: "array", columns: "number", limit: "number" }, opt: { card: "object", skin: "string" } },
  settings_timesale: { req: { title: "string", subtitle: "string", ends_at: "string", ...SRC, columns: "number", limit: "number" }, opt: { card: "object", skin: "string" } },
  settings_reviews: { req: { title: "string", count: "number", min_rating: "number" }, opt: { skin: "string" } },
  settings_hero: { req: { eyebrow: "string", title: "string", accent: "string", text: "string", button: "object", button2: "object", feature: "boolean", ...SRC } },
} as const satisfies Record<string, ShapeSpec>;
/** 값 허용 목록 — 앱 상수와 같다(시험이 theme.ts·pages.ts·blocks.ts 상수와 SQL 글을 대조) */
export const HQ_VALUES = {
  radius: ["none", "sm", "md", "lg", "xl"],
  button: ["3d", "flat"],
  image_ratio: ["1:1", "4:5", "3:4", "4:3"],
  mode: ["light", "dark"],
  search: ["box", "icon", "none"],
  sort: ["default", "price_asc", "price_desc", "name"],
  hide_days: { min: 1, max: 30 }, // frame.ts readPopup: 정수 1~30만(그 밖은 1로 바꿈) — 템플릿 저장 경계는 바꾸지 않고 거절
  block_types: ["topbar", "showcase", "notice", "tabs", "timesale", "reviews", "hero"], // 13종 − 뺄 블록 6종
  schema_version: 1, // blocks.ts SCHEMA_VERSION — 올라가면 새 마이그레이션으로 허용 범위를 넓힌다(추가만)
} as const;
const HEX6 = /^#[0-9a-f]{6}$/;

/** 한 객체가 구조 표 한 줄에 맞는가(DB hq_shape와 같은 판정) */
function shapeProblem(v: unknown, spec: ShapeSpec, path: string): string | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return `구조 ${path}: 객체가 아님`;
  const o = v as Record<string, unknown>;
  const all = { ...(spec.req ?? {}), ...(spec.opt ?? {}) };
  for (const k of Object.keys(o)) if (!(k in all)) return `구조 ${path}: 허용되지 않은 칸 ${k}`;
  for (const k of Object.keys(spec.req ?? {})) if (!(k in o)) return `구조 ${path}: 빠진 칸 ${k}`;
  for (const [k, t] of Object.entries(all)) {
    if (!(k in o)) continue;
    const x = o[k];
    const got = x === null ? "null" : Array.isArray(x) ? "array" : typeof x === "object" ? "object" : typeof x;
    if (got !== t) return `구조 ${path}.${k}: ${t}가 아님`;
  }
  return null;
}

/**
 * 승인된 중첩 구조 + 값 규칙 — DB hq_template_check의 「중첩 구조」 부분과 같은 규칙.
 * 7조각·크기·블록 칸·글 흔적은 blockContractProblems·HQ_TEXT_GUARDS가 따로 본다
 */
export function hqShapeProblems(design: unknown): string[] {
  const d = design && typeof design === "object" && !Array.isArray(design) ? (design as Record<string, unknown>) : null;
  if (!d) return ["디자인 모양이 올바르지 않습니다."];
  const out: string[] = [];
  const push = (p: string | null) => { if (p) out.push(p); };
  const S = HQ_SHAPE as unknown as Record<string, ShapeSpec>;
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const inList = (v: unknown, list: readonly unknown[], path: string) => { if (!list.includes(v)) out.push(`값 ${path}`); };
  const newSource = (s: Record<string, unknown>, path: string) => {
    if (s.source !== "new" || s.category_id !== "" || arr(s.product_ids).length !== 0) out.push(`값 ${path}: 상품 출처는 신상품만`);
  };

  push(shapeProblem(d.theme, S.theme, "theme"));
  const th = obj(d.theme);
  if (!HEX6.test(String(th.primary)) || !HEX6.test(String(th.bg))) out.push("값 theme 색");
  inList(th.radius, HQ_VALUES.radius, "theme.radius");
  inList(th.button, HQ_VALUES.button, "theme.button");
  inList(th.image_ratio, HQ_VALUES.image_ratio, "theme.image_ratio");
  inList(th.mode, HQ_VALUES.mode, "theme.mode");

  push(shapeProblem(d.header, S.header, "header"));
  const h = obj(d.header);
  push(shapeProblem(h.band, S.band, "header.band"));
  if (h.logo !== "" || h.logo_footer !== "" || h.logo_page !== "") out.push("값 header 로고는 빈칸");
  inList(h.search, HQ_VALUES.search, "header.search");
  arr(h.menu).forEach((m, i) => {
    push(shapeProblem(m, S.menu_item, `header.menu[${i}]`));
    arr(obj(m).children).forEach((c, j) => push(shapeProblem(c, S.link, `header.menu[${i}].children[${j}]`)));
  });

  push(shapeProblem(d.footer, S.footer, "footer"));
  const f = obj(d.footer);
  if (f.note !== "") out.push("값 footer.note는 빈칸");
  arr(f.columns).forEach((c, i) => {
    push(shapeProblem(c, S.footer_column, `footer.columns[${i}]`));
    arr(obj(c).links).forEach((l, j) => push(shapeProblem(l, S.link, `footer.columns[${i}].links[${j}]`)));
  });

  push(shapeProblem(d.popup, S.popup, "popup"));
  if (arr(obj(d.popup).items).length) out.push("값 popup.items는 빈 배열");
  const hd = obj(d.popup).hide_days;
  if (typeof hd === "number" && !(Number.isInteger(hd) && hd >= HQ_VALUES.hide_days.min && hd <= HQ_VALUES.hide_days.max)) out.push("값 popup.hide_days(1~30 정수)");

  push(shapeProblem(d.list, S.list, "list"));
  const l = obj(d.list);
  inList(l.sort, HQ_VALUES.sort, "list.sort");
  if (arr(l.overrides).length) out.push("값 list.overrides는 빈 배열");
  if ("card" in l) push(shapeProblem(l.card, S.card, "list.card"));

  push(shapeProblem(d.detail, S.detail, "detail"));
  const dt = obj(d.detail);
  if (arr(dt.top_images).length || arr(dt.bottom_images).length) out.push("값 detail 그림은 빈 배열");

  push(shapeProblem(d.home, S.home, "home"));
  const home = obj(d.home);
  if (home.schema_version !== HQ_VALUES.schema_version) out.push("값 home.schema_version");
  arr(home.blocks).forEach((b, i) => {
    const p = `home.blocks[${i}]`;
    const bad = shapeProblem(b, S.block, p);
    if (bad) { out.push(bad); return; }
    const blk = b as Record<string, unknown>;
    const type = String(blk.type);
    if (!(HQ_VALUES.block_types as readonly string[]).includes(type)) { out.push(`값 ${p}.type`); return; }
    if ("style" in blk) push(shapeProblem(blk.style, S.style, `${p}.style`));
    const s = obj(blk.settings);
    push(shapeProblem(s, S[`settings_${type}`], `${p}.settings`));
    if ("card" in s) push(shapeProblem(s.card, S.card, `${p}.settings.card`));
    if (type === "topbar") arr(s.items).forEach((it, j) => push(shapeProblem(it, S.topbar_item, `${p}.settings.items[${j}]`)));
    if (type === "tabs") arr(s.tabs).forEach((t, j) => { push(shapeProblem(t, S.tab, `${p}.settings.tabs[${j}]`)); newSource(obj(t), `${p}.settings.tabs[${j}]`); });
    if (type === "showcase" || type === "timesale" || type === "hero") newSource(s, `${p}.settings`);
    if (type === "hero") { push(shapeProblem(s.button, S.link, `${p}.settings.button`)); push(shapeProblem(s.button2, S.link, `${p}.settings.button2`)); }
  });
  return [...new Set(out)];
}

/** 키 순서와 상관없이 같은 값이면 같은 글(PostgREST jsonb 키 순서에 기대지 않는 비교용) */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

/**
 * 원본 몰 사본 정합성(검수 보완 2) — 최신 게시 기록(DB 0081, 한 번에 찍은 묶음)이 지금 게시본과 같을 때만 그 기록을 쓴다.
 * 기록이 없거나, 읽기에 실패했거나, 기록 뒤에 다시 게시해서 서로 다르면 저장하지 않고 멈춘다(빈 사본으로 저장 0).
 */
export function consistentSnapshot(
  history: { ok: boolean; snapshot: unknown } ,
  current: { ok: boolean; snapshot: Record<string, unknown> },
): { ok: true; snapshot: Record<string, unknown> } | { ok: false; error: string } {
  if (!history.ok || !current.ok) return { ok: false, error: "원본 몰 게시본을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요(저장하지 않았습니다)." };
  const h = history.snapshot && typeof history.snapshot === "object" && !Array.isArray(history.snapshot) ? (history.snapshot as Record<string, unknown>) : null;
  if (!h) return { ok: false, error: "원본 몰의 게시 기록이 없습니다. 원본 몰에서 한 번 게시한 뒤 다시 시도해 주세요." };
  const fromHistory = buildSourceSnapshot(Object.entries(h).map(([kind, published]) => ({ kind, published })), h.home);
  if (!Object.keys(fromHistory).length) return { ok: false, error: "원본 몰에 게시된 디자인이 없습니다." };
  if (canonicalJson(fromHistory) !== canonicalJson(current.snapshot)) {
    return { ok: false, error: "원본 몰의 게시 기록과 지금 게시본이 다릅니다. 원본 몰에서 다시 게시한 뒤 시도해 주세요(저장하지 않았습니다)." };
  }
  return { ok: true, snapshot: fromHistory };
}

/** 타임세일 상대 일수(검수 보완 5) — home의 타임세일 블록 id만, 1~30 정수만. 틀리면 이유 */
export function readTimesaleDays(raw: unknown, design: unknown): R<Record<string, number>> {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : raw == null ? {} : null;
  if (!o) return { ok: false, error: "타임세일 일수 모양이 올바르지 않습니다." };
  const home = (design as { home?: { blocks?: unknown } } | null)?.home;
  const blocks = Array.isArray(home?.blocks) ? (home!.blocks as { id?: unknown; type?: unknown }[]) : [];
  const ids = new Set(blocks.filter((b) => b && b.type === "timesale" && typeof b.id === "string").map((b) => b.id as string));
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o)) {
    if (!ids.has(k)) return { ok: false, error: "없는 타임세일 블록의 일수가 있습니다." };
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 30) return { ok: false, error: "타임세일 일수는 1~30일입니다." };
    out[k] = v;
  }
  return { ok: true, value: out };
}

/**
 * 서버 디자인 검증(검수 보완 3) — 저장 직전에 다시 본다. 문제 목록이 비어야 저장한다.
 * - 7조각 정확히, 조각마다 크기 한도
 * - 허용 칸·블록 구조: 앱의 읽기 함수를 한 번 지난 값과 똑같아야 한다(모르는 칸·틀린 설정은 달라져서 걸림)
 * - html 등 뺄 블록 0, 남은 몰 자료(findStoreData) 0
 */
export function verifyHqDesign(design: unknown): string[] {
  const d = design && typeof design === "object" && !Array.isArray(design) ? (design as Record<string, unknown>) : null;
  if (!d) return ["디자인 모양이 올바르지 않습니다."];
  const problems: string[] = [];
  const keys = Object.keys(d).sort();
  if (canonicalJson(keys) !== canonicalJson([...DESIGN_KEYS].sort())) problems.push("디자인 조각이 7개가 아닙니다.");
  for (const k of DESIGN_KEYS) {
    if (!d[k] || typeof d[k] !== "object" || Array.isArray(d[k])) { problems.push(`조각 모양 ${k}`); continue; }
    if (utf8Bytes(jsonbText(d[k])) > MAX_PART_BYTES) problems.push(`조각 크기 ${k}`); // DB octet_length(jsonb::text)와 같은 잣대
  }
  if (problems.length) return problems;
  const footer = d.footer as Record<string, unknown>;
  if ("show_bank" in footer) problems.push("footer.show_bank");
  // 템플릿의 타임세일 마감은 비워 두고(적용할 때 상대 일수로 채움) — 실제 날짜가 남으면 거절.
  // readDoc은 마감이 빈 타임세일을 틀린 것으로 보므로, 검사할 때만 임시 시각을 넣고 비교는 다시 빈칸으로
  const homeRaw = d.home as { blocks?: unknown };
  const rawBlocks = Array.isArray(homeRaw.blocks) ? (homeRaw.blocks as { type?: unknown; settings?: Record<string, unknown> }[]) : [];
  if (rawBlocks.some((b) => b?.type === "timesale" && b.settings?.ends_at !== "")) problems.push("타임세일 마감 날짜가 남아 있습니다.");
  const PLACEHOLDER = "2000-01-01T00:00:00.000Z";
  const withEnds = { ...homeRaw, blocks: rawBlocks.map((b) => (b?.type === "timesale" && b.settings ? { ...b, settings: { ...b.settings, ends_at: PLACEHOLDER } } : b)) };
  const blankEnds = (doc: unknown) => {
    const o = doc as { blocks?: unknown };
    return { ...o, blocks: Array.isArray(o?.blocks) ? (o.blocks as { type?: unknown; settings?: Record<string, unknown> }[]).map((b) => (b?.type === "timesale" && b.settings ? { ...b, settings: { ...b.settings, ends_at: "" } } : b)) : o?.blocks };
  };
  const { show_bank: _bank, ...footerRead } = readFooter(footer);
  void _bank;
  const same: [string, unknown, unknown][] = [
    ["theme", d.theme, readTheme(d.theme)],
    ["header", d.header, readHeader(d.header)],
    ["footer", footer, footerRead],
    ["popup", d.popup, readPopup(d.popup)],
    ["list", d.list, readList(d.list)],
    ["detail", d.detail, readDetail(d.detail)],
    ["home", blankEnds(d.home), blankEnds(readDoc(withEnds))],
  ];
  for (const [k, raw, read] of same) if (canonicalJson(raw) !== canonicalJson(read)) problems.push(`허용되지 않은 칸·구조 ${k}`);
  // DB와 같은 규칙(블록 계약·글 흔적)을 그대로 한 번 더 — 앱이 통과시킨 것을 DB가 거절하는 일이 없게
  problems.push(...blockContractProblems((d.home as { blocks?: unknown }).blocks));
  const text = jsonbText(d);
  for (const g of HQ_TEXT_GUARDS) if (g.re.test(text)) problems.push(g.message);
  problems.push(...hqShapeProblems(d)); // 승인된 중첩 구조·값(DB hq_template_check와 같은 표)
  problems.push(...findStoreData(d));
  return [...new Set(problems)];
}

export type HqAction = "save" | "submit" | "reject" | "publish" | "withdraw" | "republish" | "newVersion";
/** 상태마다 누를 수 있는 단추(DB 함수의 「지금 상태」 조건과 같다) */
export function actionsFor(status: HqStatus, opts: { hasChecklist?: boolean; otherPublished?: boolean } = {}): HqAction[] {
  switch (status) {
    case "draft":
      return ["save", "submit"];
    case "review":
      return ["reject", "publish"];
    case "published":
      return ["withdraw", "newVersion"];
    case "withdrawn":
      return [...(opts.hasChecklist && !opts.otherPublished ? (["republish"] as const) : []), "newVersion"];
  }
}

export type HqMeta = { name: string; description: string; industries: Industry[]; moods: string[]; default_color: string | null; color_picker: boolean };
type R<T> = { ok: true; value: T } | { ok: false; error: string };
const KEY = /^[a-z0-9-]{1,40}$/;

export function readTemplateKey(raw: unknown): R<string> {
  const k = typeof raw === "string" ? raw.trim() : "";
  return KEY.test(k) ? { ok: true, value: k } : { ok: false, error: "템플릿 key는 영문 소문자·숫자·-로 1~40자입니다." };
}

/** 템플릿 정보 검사 — DB 0083 표 제약과 같은 범위. 고쳐서 받지 않고 틀리면 이유를 돌려준다 */
export function readHqMeta(raw: unknown): R<HqMeta> {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!o) return { ok: false, error: "템플릿 정보가 올바르지 않습니다." };
  const name = typeof o.name === "string" ? o.name.trim() : "";
  if (name.length < 1 || name.length > 30) return { ok: false, error: "이름은 1~30자로 적어 주세요." };
  const description = typeof o.description === "string" ? o.description.trim() : o.description == null ? "" : null;
  if (description === null || description.length > 80) return { ok: false, error: "설명은 80자까지입니다." };
  if (!Array.isArray(o.industries)) return { ok: false, error: "업종을 1~3개 골라 주세요." };
  const industries = [...new Set(o.industries)];
  if (industries.length < 1 || industries.length > 3 || !industries.every((i) => (INDUSTRIES as readonly unknown[]).includes(i))) {
    return { ok: false, error: "업종을 1~3개 골라 주세요." };
  }
  const moodsRaw = o.moods == null ? [] : o.moods;
  if (!Array.isArray(moodsRaw)) return { ok: false, error: "분위기 값이 올바르지 않습니다." };
  const moods = [...new Set(moodsRaw.map((m) => (typeof m === "string" ? m.trim() : "")))];
  if (moods.length > 5 || moods.some((m) => m.length < 1 || m.length > 20)) return { ok: false, error: "분위기는 1~20자로 5개까지입니다." };
  const color = o.default_color == null || o.default_color === "" ? null : o.default_color;
  if (color !== null && (typeof color !== "string" || !findColor(color))) return { ok: false, error: "기본 색을 목록에서 골라 주세요." };
  if (o.color_picker !== undefined && typeof o.color_picker !== "boolean") return { ok: false, error: "색 고르기 값이 올바르지 않습니다." };
  return { ok: true, value: { name, description, industries: industries as Industry[], moods, default_color: color, color_picker: o.color_picker ?? true } };
}

type PartRow = { kind: string; published: unknown };
/**
 * 원본 몰 **게시본**만으로 사본 모양을 만든다(초안은 아직 손님에게 안 보인 것이라 쓰지 않음).
 * 결과는 toHqTemplate의 snapshot 입력이다. 게시본이 없는 조각은 빼서 기본값으로 채워지게 한다.
 */
export function buildSourceSnapshot(parts: readonly PartRow[], homePublished: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of parts) {
    if (["theme", "header", "footer", "popup", "list", "detail"].includes(p.kind) && p.published && typeof p.published === "object") out[p.kind] = p.published;
  }
  if (homePublished && typeof homePublished === "object") out.home = homePublished;
  return out;
}

/** 원본 몰 식별 글(상호·대표·전화·계좌 등) — toHqTemplate extraIdentifiers로 넘겨 자유 글에서 지운다 */
export function storeIdentifiers(info: BusinessInfo): string[] {
  const keys = BUSINESS_FIELDS.map((f) => f.key).filter((k) => k !== "cs_hours" && k !== "address");
  return [...new Set(keys.map((k) => info[k].trim()).filter((v) => v.length >= 2))];
}

/** 원본으로 쓸 수 있는 몰인가 — 내가 직원인 몰만(§8 결정 4 추천안, DB도 같은 경계) */
export const canUseSource = (storeId: string, myStoreIds: readonly string[]) => myStoreIds.includes(storeId);
