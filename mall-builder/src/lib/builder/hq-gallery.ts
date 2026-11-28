// 디자인 빌더 E12 — 갤러리 합치기: 등록표 템플릿 + 본사 공개 템플릿을 한 목록으로(2026-11-28)
// 플랜: docs/PLAN_20261128_E12_HQ_TEMPLATE_PUBLISH.md §5-2 · 겹침 대조 .ai/results/B2B-IT12-E12-ADMIN-UI-OVERLAP-READ-CC-B2B-FRONT-IT12-01.md
// Master B2B-IT12-E12-GALLERY-MERGE(msg_7aa13b93091e): 합성 입력 전용 순수 함수. API·화면·DB 연결 없음.
// 공개 상태·정확한 소유 확인은 이후 서버 계약이 다시 보장한다 — 여기서는 받은 값의 모양만 믿지 않고 거른다.
// 등록표 목록(LAYOUTS)은 인자로 받는다 — 이 파일은 등록표 개수·순서에 기대지 않는다(맥미니 5차 작업과 무관).
// 확장자(.ts)까지 적는다 — `node --test`가 이 파일을 바로 읽기 때문

import { readTheme } from "../theme.ts";
import { findStoreData, DESIGN_KEYS, type HqTemplateDesign } from "./hq-templates.ts";
import { INDUSTRIES, findColor, type Industry, type LayoutTemplate } from "./templates.ts";

/** 갤러리에 붙이는 본사 카드 상한(합성 시험용 값 — 실제 값은 서버 계약에서 다시 정함) */
export const HQ_GALLERY_LIMIT = 60;
export const HQ_ID_PREFIX = "hq-";
const KEY = /^[a-z0-9-]{1,40}$/;

export type CardShape = { radius: string; button: string; image_ratio: string; mode?: string };
/** 갤러리 카드(template-gallery.tsx의 LayoutCard와 같은 칸 + 본사 표시) */
export type GalleryCard = {
  id: string;
  name: string;
  description: string;
  industries: string[];
  moods: string[];
  defaultColor: string;
  shape: CardShape;
  hq?: true;
  colorPicker: boolean;
};
export type HqGalleryRow = {
  key: string;
  version: number;
  name: string;
  description: string;
  industries: Industry[];
  moods: string[];
  defaultColor: string | null;
  colorPicker: boolean;
  design: HqTemplateDesign;
  publishedAt: number;
};
type CodeLayout = Pick<LayoutTemplate, "id" | "name" | "description" | "industries" | "moods" | "defaultColor" | "shape">;

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * 공개 목록 결과(모양 미정) → 본사 행. 허용 목록 칸만 읽고, 틀린 행은 조용히 버린다.
 * 배열이 아니면(오류·빈 응답) 빈 배열 → 갤러리는 등록표만 보여 준다.
 * 칸 규칙(Master 교정 msg_50a85b2deab1):
 * - version: number 타입의 1 이상 안전 정수만. 문자열("1")·소수·안전 범위 밖은 그 행을 버림
 * - colorPicker: 실제 boolean만. **칸이 없으면 기본값 true**(색 고르기 보임 — 등록표와 같음).
 *   문자열·숫자·배열·객체 같은 다른 값(참 값 포함)은 잘못된 행으로 버림
 */
export function readHqGalleryRows(raw: unknown): HqGalleryRow[] {
  if (!Array.isArray(raw)) return [];
  const out: HqGalleryRow[] = [];
  for (const item of raw) {
    const o = obj(item);
    if (!o) continue;
    if (o.status !== undefined && o.status !== "published") continue;
    const key = str(o.key);
    const version = o.version;
    const name = str(o.name);
    const design = obj(o.design);
    const publishedAt = typeof o.published_at === "number" ? o.published_at : Date.parse(str(o.published_at));
    if (!KEY.test(key) || typeof version !== "number" || !Number.isSafeInteger(version) || version < 1) continue;
    if (o.colorPicker !== undefined && typeof o.colorPicker !== "boolean") continue;
    if (!name || name.length > 30 || !design || !Number.isFinite(publishedAt)) continue;
    if (!DESIGN_KEYS.every((k) => obj(design[k]))) continue;
    const industries = (Array.isArray(o.industries) ? o.industries : []).filter((i): i is Industry => (INDUSTRIES as readonly unknown[]).includes(i));
    const uniqIndustries = [...new Set(industries)].slice(0, 3);
    if (!uniqIndustries.length) continue;
    const moods = (Array.isArray(o.moods) ? o.moods : []).map(str).filter((m) => m && m.length <= 20).slice(0, 5);
    const colorId = str(o.default_color);
    out.push({
      key,
      version,
      name,
      description: str(o.description).slice(0, 80),
      industries: uniqIndustries,
      moods,
      defaultColor: colorId && findColor(colorId) ? colorId : null,
      colorPicker: o.colorPicker === undefined ? true : o.colorPicker, // 없으면 기본 true
      design: design as unknown as HqTemplateDesign,
      publishedAt,
    });
  }
  return out;
}

/** 본사 템플릿 썸네일 모양 — design.theme에서(갤러리 고정 도식 표를 고치지 않아도 됨). 모르는 값은 기본 테마 */
export function hqCardShape(design: unknown): CardShape {
  const t = readTheme(obj(design)?.theme ?? null);
  return { radius: t.radius, button: t.button, image_ratio: t.image_ratio, mode: t.mode };
}

/**
 * 등록표 카드(받은 순서 그대로) 뒤에 본사 카드를 붙인다.
 * 본사: key마다 판이 가장 큰 것 하나(같은 판이면 나중 공개분), 등록표 id와 겹치면 버림, 몰 자료가 남은 design은 버림,
 * 최신 공개 순(같은 시각이면 **최종 선택된 판의 원래 입력 위치** 순서), 최대 HQ_GALLERY_LIMIT개.
 * 판이 바뀌면 위치도 그 판의 입력 위치로 바뀐다 — 처음 나온 판의 위치에 묶이지 않는다(교정 msg_50a85b2deab1).
 */
export function mergeGalleryCards(codeLayouts: readonly CodeLayout[], hqRows: readonly HqGalleryRow[]): GalleryCard[] {
  const code: GalleryCard[] = codeLayouts.map((l) => ({
    id: l.id,
    name: l.name,
    description: l.description,
    industries: [...l.industries],
    moods: [...l.moods],
    defaultColor: l.defaultColor,
    shape: { ...l.shape },
    colorPicker: true,
  }));
  const codeIds = new Set(code.map((c) => c.id));

  const best = new Map<string, { row: HqGalleryRow; order: number }>();
  hqRows.forEach((row, order) => {
    if (codeIds.has(`${HQ_ID_PREFIX}${row.key}`)) return;
    if (findStoreData(row.design).length) return;
    const prev = best.get(row.key);
    if (!prev || row.version > prev.row.version || (row.version === prev.row.version && row.publishedAt >= prev.row.publishedAt)) {
      best.set(row.key, { row, order }); // 위치 = 선택된 판의 원래 입력 순서
    }
  });
  const hq = [...best.values()]
    .sort((a, b) => b.row.publishedAt - a.row.publishedAt || a.order - b.order)
    .slice(0, HQ_GALLERY_LIMIT)
    .map(({ row }): GalleryCard => ({
      id: `${HQ_ID_PREFIX}${row.key}`,
      name: row.name,
      description: row.description,
      industries: [...row.industries],
      moods: [...row.moods],
      defaultColor: row.defaultColor ?? "",
      shape: hqCardShape(row.design),
      hq: true,
      colorPicker: row.colorPicker,
    }));
  return [...code, ...hq];
}

/** 업종 거르기 — 등록표 layoutsFor와 같은 규칙(비우면 전부) */
export function filterByIndustry(cards: readonly GalleryCard[], industry: string | null | undefined): GalleryCard[] {
  return industry ? cards.filter((c) => c.industries.includes(industry)) : [...cards];
}

/** 편집기 ?template= 값 나누기 — 본사 id는 key 모양만 통과, 나머지 이상한 값은 null(지금처럼 「템플릿 없음」) */
export function parseTemplateParam(param: unknown): { kind: "code"; id: string } | { kind: "hq"; key: string } | null {
  const p = str(param);
  if (!p || p.length > 60) return null;
  if (p.startsWith(HQ_ID_PREFIX)) {
    const key = p.slice(HQ_ID_PREFIX.length);
    return KEY.test(key) ? { kind: "hq", key } : null;
  }
  return /^[a-z0-9-]{1,60}$/.test(p) ? { kind: "code", id: p } : null;
}
