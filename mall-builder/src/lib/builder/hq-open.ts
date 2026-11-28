// 디자인 빌더 E12 — 본사 공개 템플릿을 몰 화면에 잇는 순수 로직(Next·DB 의존 0, node --test로 바로 시험)
// 화면(admin/design/templates/page.tsx · admin/design/page.tsx)은 직원 확인 뒤 공개 목록 RPC를 페이지당 한 번만 부르고 「원본 응답」을 여기에 넘긴다.
// 두 화면은 같은 검사(validHqRows)를 거친 판 중에서 같은 규칙(pickLatest)으로 고른다 — 목록에 보인 카드 = 눌러서 열리는 판(교정 msg_b0fa42706767)
// 실패·오류·0083 없음·권한 없음은 모두 「본사 템플릿 없음」 쪽 — 기존 등록표 39종 갤러리·편집기 흐름은 그대로(Master msg_4492da284651·msg_2ac44f5a3e63)
// 확장자(.ts)까지 적는다 — `node --test`가 이 파일을 바로 읽기 때문
import { HQ_ID_PREFIX, mergeGalleryCards, readHqGalleryRows, type GalleryCard, type HqGalleryRow } from "./hq-gallery.ts";
import { readTimesaleDays, verifyHqDesign } from "./hq-admin-rules.ts";
import { materializeHqTemplate, type HqApplyContext } from "./hq-templates.ts";
import { findColor, type DesignSet, type LayoutTemplate } from "./templates.ts";

type CodeLayout = Pick<LayoutTemplate, "id" | "name" | "description" | "industries" | "moods" | "defaultColor" | "shape">;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** 검사를 모두 통과한 공개 판 하나 — 기간은 이 행(id·판)의 값만 */
export type HqValidRow = { id: string; row: HqGalleryRow; timesaleDays: Record<string, number> };

/**
 * 공개 목록 원본 응답 → 검사를 통과한 공개 판들(입력 순서 그대로). 행마다 한 번에 본다:
 * 공개 상태(칸이 있으면 published만) · 갤러리 칸 규칙(readHqGalleryRows: key·판·이름·업종·색 메타데이터·colorPicker boolean)
 * · id UUID · 등록표 id와 겹침 없음 · 저장 경계와 같은 verifyHqDesign(다른 몰 흔적·모르는 칸·계좌 칸 등) · 같은 행 timesaleDays(readTimesaleDays)
 * 배열이 아니면(RPC 오류·0083 없음·null) null — 「불러올 수 없음」과 「공개분 없음」을 나눈다
 */
export function validHqRows(raw: unknown, codeLayoutIds: readonly string[]): HqValidRow[] | null {
  if (!Array.isArray(raw)) return null;
  const out: HqValidRow[] = [];
  for (const it of raw) {
    const item = obj(it);
    if (!item) continue;
    const [row] = readHqGalleryRows([item]); // 한 행씩 — 원래 행(id·timesaleDays)과 묶인다. 공개 상태가 아니면 여기서 빠진다
    if (!row) continue;
    const id = typeof item.id === "string" ? item.id : "";
    if (!UUID.test(id)) continue;
    if (codeLayoutIds.includes(`${HQ_ID_PREFIX}${row.key}`)) continue;
    if (verifyHqDesign(row.design).length) continue;
    const days = readTimesaleDays(item.timesaleDays, row.design);
    if (!days.ok) continue;
    out.push({ id, row, timesaleDays: days.value });
  }
  return out;
}

/** key 하나의 최종 판 — mergeGalleryCards와 같은 규칙(판이 가장 큰 것, 같은 판이면 나중 공개분, 그것도 같으면 나중 입력) */
export function pickLatest(rows: readonly HqValidRow[], key: string): HqValidRow | null {
  let best: HqValidRow | null = null;
  for (const v of rows) {
    if (v.row.key !== key) continue;
    if (!best || v.row.version > best.row.version || (v.row.version === best.row.version && v.row.publishedAt >= best.row.publishedAt)) best = v;
  }
  return best;
}

/** 갤러리 「본사 추천」 카드 — 검사를 통과한 판만 넣어 고른다(유효 판이 없는 key는 카드 없음). 등록표 카드는 빼고 본사 카드만 */
export function galleryHqCards(raw: unknown, codeLayouts: readonly CodeLayout[]): GalleryCard[] {
  const valid = validHqRows(raw, codeLayouts.map((l) => l.id)) ?? [];
  return mergeGalleryCards(codeLayouts, valid.map((v) => v.row)).filter((c) => c.hq);
}

export type HqOpenFail = "unavailable" | "none" | "invalid";
export type HqOpenResult =
  | { ok: true; design: DesignSet; id: string; version: number; name: string; colorName: string }
  | { ok: false; reason: HqOpenFail };

/** 실패 사유 → 편집기 안내 한 줄(오류 내용·내부 값은 보이지 않음) */
export const HQ_OPEN_MESSAGE: Record<HqOpenFail, string> = {
  unavailable: "본사 템플릿을 지금 불러올 수 없습니다. 지금 디자인을 그대로 열었습니다.",
  none: "본사 템플릿을 찾을 수 없습니다(철회됐거나 아직 공개 전). 지금 디자인을 그대로 열었습니다.",
  invalid: "본사 템플릿 내용이 올바르지 않아 열지 않았습니다. 지금 디자인을 그대로 열었습니다.",
};

/**
 * 편집기 ?template=hq-<key> — 갤러리와 같은 검사·같은 고르기로 그 key의 판을 저장 없이 열 DesignSet으로.
 * - 원본이 배열이 아니면 unavailable
 * - 유효 판이 있으면 pickLatest(최신 행이 틀려도 유효한 공개 구판을 연다 — 갤러리 카드와 같은 판)
 * - 유효 판이 없으면: 그 key의 공개 행이 있었으면 invalid, 아예 없거나 공개 상태가 아니면 none(철회·공개 전)
 * - 색: 색 고르기 켬 → 주소 색(아는 색만) > 판 기본 색. 끔 → 주소 색 무시(원본 색). 계좌 표시는 ctx.showBank(대상 몰 값)
 */
export function openHqTemplate(raw: unknown, key: string, colorId: string | null | undefined, ctx: HqApplyContext, codeLayoutIds: readonly string[]): HqOpenResult {
  const valid = validHqRows(raw, codeLayoutIds);
  if (!valid) return { ok: false, reason: "unavailable" };
  const best = pickLatest(valid, key);
  if (!best) {
    const published = (raw as unknown[]).some((it) => {
      const o = obj(it);
      return !!o && o.key === key && (o.status === undefined || o.status === "published");
    });
    return { ok: false, reason: published && !codeLayoutIds.includes(`${HQ_ID_PREFIX}${key}`) ? "invalid" : "none" };
  }
  const { row } = best;
  const pick = row.colorPicker ? (colorId && findColor(colorId) ? colorId : row.defaultColor) : null;
  const design = materializeHqTemplate({ design: row.design, timesaleDays: best.timesaleDays, colorPicker: row.colorPicker }, pick, ctx);
  const colorName = pick ? findColor(pick)?.name ?? "" : row.colorPicker ? "" : "원본 색";
  return { ok: true, design, id: best.id, version: row.version, name: row.name, colorName };
}
