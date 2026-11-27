// 여러 모델 비교 생성(2026-11-28 주인님 「선택 가능한 모델을 선택하고 모델별로 생성 수를 선택하게 해서 최대 24장이 넘지 않도록」
// 「하나의 프롬프트로 여러 플랫폼에서 이미지를 생성해 볼 수 있게」) — 순수 계산만. 엔진·저장은 기존 묶음 경로(saveDraft·submitRemaining) 그대로.
//
// 동작 규칙(곱셈 중복 금지):
//  - 비교 생성은 프롬프트 **한 줄**만 받는다. 줄 끝 장수 표시(x2 등)는 쓰지 않는다 — 장수는 모델마다 정한다.
//  - 합계 = 고른 모델의 장수 합(줄 수 × 장수가 아님). 24장(BATCH_MAX)을 넘으면 계획을 비우고 줄이라고 안내한다(요청 0).
//  - 모델 목록은 엔진이 알려 준 가족 그대로(새 모델이 늘어도 화면 코드 수정 없음). 이 PC에서 못 쓰는 가족은 고를 수 없다.
//  - 장마다 그 모델의 구성(variantId)을 반드시 적는다 — 비우면 엔진이 기본 모델로 그려 비교가 깨지므로, 구성을 정할 수 없는 모델은 뺀다.
//  - 비교에는 이 PC에 **받아 둔** 구성만 쓴다(자동 다운로드 없음). 받지 않은 모델은 「설치 필요」로 고를 수 없다.
import { BATCH_MAX, parseEntries, type Plan, type PlanError, type PlanItem } from "./batch.ts";
import { SEED_MAX, TITLE_LIMIT } from "../engine.ts";
import { UNSUPPORTED_MESSAGE } from "./installedOnly.ts";
import { SIZE_CHOICES, buildPrompt, type ModelState, type Preset } from "./presets.ts";

export { INSTALLED_ONLY_FEATURE, UNSUPPORTED_MESSAGE, supportsInstalledOnly } from "./installedOnly.ts";
/** 두 계획이 같은 모델·구성·장수인가(시작 직전에 다시 읽은 목록으로 만든 계획과 대조) */
export const sameCompareTargets = (a: { variantId?: string }[], b: { variantId?: string }[]) => a.length === b.length && a.every((x, i) => x.variantId === b[i].variantId);

/** 모델 하나의 장수 상한(합계 상한과 같다) */
export const COMPARE_COUNT_MAX = BATCH_MAX;

export type CompareRow = { family: string; name: string; usable: boolean; note: string; sizes: { width: number; height: number }[] | null };

type FamilyLike = { id: string; name?: string; sizes?: { width: number; height: number }[]; variants?: { id: string; status?: string; installed?: boolean; downloadBytes?: number }[] };

type VariantLike = NonNullable<FamilyLike["variants"]>[number];

/** 이 가족에서 **이 PC에 받아 둔** 쓸 수 있는 구성(엔진이 알려 준 순서). 받지 않은 구성은 비교에 쓰지 않는다(자동 다운로드 없음) */
function installedVariants(models: ModelState | null | undefined, f: FamilyLike): VariantLike[] {
  const installed = new Set(models?.installed ?? []);
  return (f.variants ?? []).filter((v) => v && typeof v.id === "string" && v.id.startsWith(`${f.id}:`) && v.status !== "unavailable" && (v.installed === true || installed.has(v.id)));
}

/**
 * 비교에 고를 수 있는 모델 목록 — 엔진 순서 그대로(2026-11-28 Master msg_73c81cddd833 「이 PC에서 바로 쓸 수 있는 설치된 variant만」).
 * usable = 받아 둔 쓸 수 있는 구성이 하나 이상. 받지 않은 모델은 「설치 필요」로 보이고 고를 수 없다(받기는 기존 「💻 내 PC 엔진」 경로).
 */
export function compareRows(models: ModelState | null | undefined): CompareRow[] {
  return ((models?.families ?? []) as FamilyLike[])
    .filter((f) => f && typeof f.id === "string")
    .map((f) => {
      const vs = (f.variants ?? []).filter((v) => v && typeof v.id === "string" && v.id.startsWith(`${f.id}:`));
      const anyOk = vs.some((v) => v.status !== "unavailable");
      const usable = installedVariants(models, f).length > 0;
      const note = !anyOk ? "이 PC에서 못 씀" : usable ? "받아 둠" : "설치 필요 — 「💻 내 PC 엔진」에서 받은 뒤 고를 수 있습니다";
      const sizes = Array.isArray(f.sizes) && f.sizes.length ? f.sizes : null;
      return { family: f.id, name: f.name ?? f.id, usable, note, sizes };
    });
}

/**
 * 비교에 쓸 구성 — 받아 둔 구성 가운데서만. 회원이 고른 구성이 받아 둔 것이면 그것, 아니면 엔진이 이 가족에 추천한 받아 둔 구성, 아니면 받아 둔 첫 구성.
 * 받아 둔 구성이 없으면 null(그 모델은 빠진다 — 기본 모델로 바뀌거나 받지 않은 구성으로 새지 않는다).
 */
export function installedVariantId(models: ModelState | null | undefined, family: string, chosen?: string | null): string | null {
  const f = ((models?.families ?? []) as FamilyLike[]).find((x) => x?.id === family);
  if (!f) return null;
  const vs = installedVariants(models, f) as (VariantLike & { familyRecommended?: boolean })[];
  return vs.find((v) => v.id === chosen)?.id ?? vs.find((v) => v.familyRecommended)?.id ?? vs[0]?.id ?? null;
}

/** 지금 목록 기준으로 남는 선택만(사라졌거나 못 쓰게 된 모델·0장·범위 밖 장수는 뺀다). 화면 상태는 덮지 않고 계산에만 쓴다 */
export function liveSelection(rows: CompareRow[], picks: Record<string, number>): { family: string; name: string; count: number }[] {
  return rows
    .filter((r) => r.usable && Number.isInteger(picks[r.family]) && picks[r.family] >= 1 && picks[r.family] <= COMPARE_COUNT_MAX)
    .map((r) => ({ family: r.family, name: r.name, count: picks[r.family] }));
}

/** 고른 모델들이 모두 그릴 수 있는 비율 id(제한 없는 모델은 전부 허용). 공통이 없으면 [] */
export function commonSizeIds(rows: CompareRow[], families: string[]): string[] {
  return SIZE_CHOICES.filter((c) => families.every((fam) => {
    const sizes = rows.find((r) => r.family === fam)?.sizes;
    return !sizes || sizes.some((s) => s.width === c.width && s.height === c.height);
  })).map((c) => c.id);
}

/** 합계·안내 문구 — 아래 「일괄 시작」 버튼과 같은 숫자 */
export const compareSummary = (total: number) => (total > BATCH_MAX ? `선택 합계 ${total}장 — 최대 ${BATCH_MAX}장이라 줄여 주세요` : `선택 합계 ${total}장 / 최대 ${BATCH_MAX}장`);

const randomSeed = () => Math.floor(Math.random() * (SEED_MAX + 1));

/** 비교 묶음 계획 — 같은 확정 프롬프트(한 줄)를 고른 모델마다 장수만큼. 문제가 있으면 items는 비운다(한 장도 맡기지 않음) */
export function buildComparePlan(input: {
  text: string;
  preset: Preset;
  styleId?: string | null;
  width: number;
  height: number;
  models: ModelState | null | undefined;
  picks: Record<string, number>;
  /** 가족마다 회원이 고른 세부 구성(없으면 자동) — 단일 모드와 같은 기억을 쓴다 */
  variantPicks?: Record<string, string>;
  fixedSeed?: number | null;
  random?: () => number;
  /** 엔진이 INSTALLED_ONLY_FEATURE를 알리는가 — true가 아니면 한 장도 맡기지 않는다 */
  supported?: boolean;
}): Plan & { selection: { family: string; name: string; count: number; variantId: string }[] } {
  const errors: PlanError[] = [];
  const entries = parseEntries(input.text);
  const rows = compareRows(input.models);
  const chosen = liveSelection(rows, input.picks);
  const selection = chosen
    .map((c) => ({ ...c, variantId: installedVariantId(input.models, c.family, input.variantPicks?.[c.family]) }))
    .filter((c): c is typeof c & { variantId: string } => typeof c.variantId === "string" && c.variantId.length > 0);
  const total = selection.reduce((n, c) => n + c.count, 0);
  if (!entries.length) errors.push({ line: 0, message: "그림 설명을 한 줄 적어 주세요." });
  if (entries.length > 1) errors.push({ line: 0, message: `비교 생성은 프롬프트 한 줄만 씁니다(지금 ${entries.length}줄). 한 줄만 남기거나 비교 생성을 꺼 주세요.` });
  const entry = entries[0];
  if (entry && (entry.badCopies !== undefined || entry.copies !== 1)) errors.push({ line: 1, message: "비교 생성은 장수를 모델마다 정합니다. 줄 끝의 장수 표시(x2 등)를 지워 주세요." });
  if (input.supported !== true) errors.push({ line: 0, message: UNSUPPORTED_MESSAGE });
  if (!selection.length) errors.push({ line: 0, message: "비교할 모델을 하나 이상 고르고 장수를 정해 주세요." });
  if (total > BATCH_MAX) errors.push({ line: 0, message: compareSummary(total) });
  if (!SIZE_CHOICES.some((c) => c.width === input.width && c.height === input.height) || !commonSizeIds(rows, selection.map((c) => c.family)).some((id) => SIZE_CHOICES.find((c) => c.id === id && c.width === input.width && c.height === input.height))) {
    if (selection.length) errors.push({ line: 0, message: "고른 모델들이 함께 그릴 수 있는 비율이 아닙니다. 비율을 바꾸거나 모델을 줄여 주세요." });
  }
  const fixed = input.fixedSeed;
  if (fixed != null && !(Number.isInteger(fixed) && fixed >= 0 && fixed <= SEED_MAX)) errors.push({ line: 0, message: "시드는 0 이상의 정수로 적어 주세요." });
  const source = entry?.source ?? "";
  if (entry && (!source || /[^\x20-\x7e]/.test(source) || source.split(" ").length < 2)) errors.push({ line: 1, message: !source ? "그림 설명을 적어 주세요." : /[^\x20-\x7e]/.test(source) ? "영문으로 적어 주세요(내 PC 그림 모델은 영어만 읽습니다)." : "조금 더 자세히 적어 주세요." });
  const random = input.random ?? randomSeed;
  const prompt = buildPrompt(input.preset, source, input.styleId);
  const items: PlanItem[] = [];
  const seen = new Set<number>();
  for (const c of selection) {
    for (let copy = 1; copy <= c.count; copy++) {
      let seed = fixed != null ? (fixed + copy - 1) % (SEED_MAX + 1) : random();
      // 고정 시드면 모델마다 같은 시드(같은 조건 비교). 무작위면 묶음 안에서 겹치지 않게
      while (fixed == null && seen.has(seed)) seed = random();
      seen.add(seed);
      const title = `${input.preset.label} 비교 · ${c.name} ${copy}번`.slice(0, TITLE_LIMIT);
      items.push({ line: 1, copy, source, title, prompt, width: input.width, height: input.height, seed, variantId: c.variantId, installedOnly: true });
    }
  }
  return { items: errors.length ? [] : items, errors, total, lines: entries.length, selection };
}
