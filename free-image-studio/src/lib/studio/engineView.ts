// 내 PC 엔진 화면 — 무료음악 /engine 화면 방식(이 PC 검사·추천 구성 / 시스템 정보·점검 / 저장 공간 / 속도 표)을 그림용으로 옮긴 순수 함수.
// 그림 사이트가 엔진에서 읽을 수 있는 값(/image-system, /image-models)만 쓴다. 사양 판단은 엔진이 한 것을 그대로 보여 주고,
// 웹이 기준 숫자를 새로 정해 「된다/안 된다」를 말하지 않는다(사양 지원 문구 금지 — tests/screens.test.mjs).
import type { ModelState, ModelVariant } from "./presets.ts";
import { downloadText, newFamilyMeta } from "./modelFamilies.ts";

export type PcInfo = {
  os: string;
  arch: string;
  cpu: string;
  cores: number | null;
  ram: number | null;
  gpu: string;
  gpuVendor: string;
  vram: number | null;
  driver: string;
  free: number | null;
  /** 엔진이 고른 그리는 방식(예: CUDA·Vulkan) */
  build: string;
  /** 엔진이 이 PC에 추천한 그림 구성 번호와 이유 */
  recommendedId: string;
  reason: string;
};

/** 엔진의 /image-system 응답에서 보여 줄 칸만 꺼낸다(모양이 다르면 빈 값) */
export function parsePc(d: unknown): PcInfo {
  const o = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
  const s = (o.system && typeof o.system === "object" ? o.system : {}) as Record<string, unknown>;
  const img = (o.image && typeof o.image === "object" ? o.image : {}) as Record<string, unknown>;
  const b = (img.build && typeof img.build === "object" ? img.build : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  return {
    os: str(s.os),
    arch: str(s.arch),
    cpu: str(s.cpu),
    cores: num(s.cores),
    ram: num(s.ramGb),
    gpu: str(s.gpu),
    gpuVendor: str(s.gpuVendor),
    vram: num(s.vramGb),
    driver: str(s.driver),
    free: num(s.freeGb),
    build: str(b.label) || str(b.id),
    recommendedId: str(img.recommendedId),
    reason: str(img.reason),
  };
}

/** 받을 크기로 쓸 수 있는 값인가 — 유한한 양수만(0·음수·NaN·Infinity(예: JSON 1e309)·숫자 아님은 모름). 줄·합계가 같은 판정을 쓴다(Mac msg_66e72d313dea) */
export const knownBytes = (bytes: unknown): bytes is number => typeof bytes === "number" && Number.isFinite(bytes) && bytes > 0;
export const gb = (bytes?: number) => (knownBytes(bytes) ? `${(bytes / 1024 ** 3).toFixed(1)}GB` : "크기 모름");
const gbNum = (n: number | null) => (n == null ? "" : `${Math.round(n * 10) / 10}GB`);

export type RowState = "ok" | "check" | "unknown";
export type SystemRow = { label: string; value: string; note?: string; state: RowState };

const isNvidia = (pc: PcInfo) => /nvidia/i.test(pc.gpuVendor) || /nvidia|geforce|rtx|gtx/i.test(pc.gpu);

/** 시스템 정보·점검 표. 값이 없으면 「확인 불가」 */
export function systemRows(pc: PcInfo, needBytes?: number): SystemRow[] {
  const row = (label: string, value: string, state: RowState = value ? "ok" : "unknown", note?: string): SystemRow => ({ label, value: value || "확인 불가", state: value ? state : "unknown", note });
  const gpuState: RowState = !pc.gpu ? "unknown" : isNvidia(pc) ? "ok" : "check";
  const gpuNote = pc.gpu && !isNvidia(pc) ? "NVIDIA 그래픽카드가 아니면 그림 한 장에 수 분이 걸릴 수 있습니다(아래 「얼마나 걸리나요」 표)." : undefined;
  const need = knownBytes(needBytes) ? needBytes / 1024 ** 3 : null;
  const freeState: RowState = pc.free == null ? "unknown" : need != null && pc.free < need ? "check" : "ok";
  const freeNote = pc.free != null && need != null ? `처음 받을 모델 약 ${gb(needBytes)}${pc.free < need ? " — 여유 공간이 모자랍니다. 아래 「모델 폴더 옮기기」로 다른 드라이브를 고를 수 있습니다." : ""}` : undefined;
  return [
    row("운영체제", pc.os),
    row("CPU", [pc.cpu, pc.cores ? `${pc.cores}코어` : ""].filter(Boolean).join(" · ")),
    row("메모리", gbNum(pc.ram)),
    row("그래픽카드", pc.gpu, gpuState, gpuNote),
    // 무료음악 시스템 표처럼 그래픽카드 바로 뒤에 제조사(2026-11-28 주인님 「무료음악 자동화 페이지처럼」)
    row("제조사", pc.gpuVendor),
    row("그래픽 메모리", gbNum(pc.vram)),
    row("그래픽 드라이버", pc.driver),
    row("모델 폴더 여유 공간", gbNum(pc.free), freeState, freeNote),
    row("플랫폼", pc.arch),
    row("그리는 방식", pc.build),
  ];
}

/**
 * 이 PC 검사 첫 줄 판정. 정보가 비거나 부족하면(운영체제·그래픽카드를 못 읽음) 「그릴 수 있음」으로 단정하지 않고 확인 불가.
 * (MacMini 검수 msg_e12ce8a93d64)
 */
export type PcVerdict = "ok" | "check" | "unknown";
export function pcVerdict(rows: SystemRow[]): PcVerdict {
  const by = (label: string) => rows.find((r) => r.label === label);
  if (by("운영체제")?.state === "unknown" || by("그래픽카드")?.state === "unknown") return "unknown";
  return rows.some((r) => r.state === "check") ? "check" : "ok";
}

/** 엔진이 추천한 구성(없으면 기본 판, 그것도 없으면 쓸 수 있는 첫 구성) */
export function recommended(models: ModelState | null, pc: PcInfo | null): { family: string; variant: ModelVariant } | null {
  if (!models) return null;
  const all = (models.families ?? []).flatMap((f) => (f.variants ?? []).map((v) => ({ family: f.name ?? f.id, variant: v })));
  const want = models.recommendedId || pc?.recommendedId || models.defaultId;
  return all.find((x) => x.variant.id === want) ?? all.find((x) => x.variant.status === "available") ?? null;
}

/** 추천 구성을 받아 두었는가 — 구성 칸의 installed 또는 엔진의 받아 둔 목록(installed[]) */
const recInstalled = (models: ModelState | null, v: ModelVariant) => !!v.installed || (models?.installed ?? []).includes(v.id);

/**
 * 추천 상자 「💾 필요 공간 합계」 — 받아 둔 경우에만 「없음(받아 둠)」, 받기 전 크기를 알면 실제 값, 모르면 「크기 모름」.
 * 「모자람」은 크기를 알 때만 판단(무료음악처럼 받을 크기에 다섯 기가바이트 여유를 더해 견줌). (Mac 검수 msg_6a4f42bc9292 — 크기 모름이 「받아 둠」으로 보이던 것)
 */
export function needSpace(models: ModelState | null, pc: PcInfo | null): { kind: "none" | "installed" | "known" | "unknown"; text: string; bytes: number; short: boolean } {
  const rec = recommended(models, pc);
  if (!rec) return { kind: "none", text: "엔진이 정함", bytes: 0, short: false };
  if (recInstalled(models, rec.variant)) return { kind: "installed", text: "없음(받아 둠)", bytes: 0, short: false };
  const b = rec.variant.downloadBytes;
  if (!knownBytes(b)) return { kind: "unknown", text: "크기 모름", bytes: 0, short: false };
  const free = pc?.free;
  return { kind: "known", text: `약 ${gb(b)}`, bytes: b, short: free != null && free < b / 1024 ** 3 + 5 };
}

/**
 * 추천 구성 상자의 줄 [이름, 값] — 무료음악 recommendedItems 순서·모양(주 모델 → 판 → 기능 → 저장 형식 → 처음 받을 모델 → 동작 방식)을 그림용으로.
 * 값은 엔진이 알려 준 것만 쓰고, 모르면 「엔진이 정함」·「—」(2026-11-28 주인님 「무료음악 자동화 페이지처럼 포맷과 순서」).
 */
export function recommendedRows(models: ModelState | null, pc: PcInfo): [string, string][] {
  const rec = recommended(models, pc);
  const fams = models?.families ?? [];
  const fam = rec ? fams.find((f) => (f.variants ?? []).some((v) => v.id === rec.variant.id)) : undefined;
  const use = fam ? familyInfo(fam).use : "unknown";
  const st = storageSummary(models, pc);
  const usable = fams.filter((f) => (f.variants ?? []).some((v) => v.status !== "unavailable")).length;
  const vram = rec?.variant.recVramGB;
  return [
    [use === "commercial" ? "그림(상업용)" : use === "personal" ? "그림(개인용)" : "그림 모델", rec ? rec.family : "엔진이 정함"],
    ["모델 판", rec?.variant.quant ?? "—"],
    ["엔진 권장 그래픽 메모리", typeof vram === "number" && vram > 0 ? `${vram}GB 이상` : "엔진이 정함"],
    ["기본 엔진", fams.find((f) => f.id === defaultFamilyId(models))?.name ?? "엔진이 정함"],
    ["고를 수 있는 그림 모델", st.known ? `${usable}개 계열` : "모델 목록 확인 전"],
    ["받아 둔 모델", st.known ? `${st.installedCount}개` : "모델 목록 확인 전"],
    ["저장 형식", "PNG 원본"],
    ["처음 받을 모델", rec ? (recInstalled(models, rec.variant) ? "받아 둠" : gb(rec.variant.downloadBytes)) : "—"],
    ["동작 방식", pc.build || "확인 불가"],
  ];
}

// ── 무료음악 「ACE-Step 음악 모델 구성」 고르기·「사용할 엔진」 목록을 그림용으로(2026-11-25 주인님 「똑같이 기능 추가해놔」「이부분도 넣어야지」) ──

/** 그림 엔진 가족별 사용 조건 — 엔진 imageArt.mjs 정의(license: Apache-2.0)를 회원 말로. 모르는 가족은 「사용 조건 확인 전」 */
export const FAMILY_INFO: Record<string, { use: "commercial" | "personal"; badge: string; desc: string }> = {
  "z-image-turbo": { use: "commercial", badge: "상업용", desc: "그림 만들기 · 상업용 사용 가능(Apache-2.0) · RTX 5080 실측 한 장 약 14초" },
  "flux2-klein-4b": { use: "commercial", badge: "상업용", desc: "그림 만들기 · 상업용 사용 가능(Apache-2.0) · 가벼운 모델, RTX 5080 실측 한 장 약 8초" },
  // 엔진 0.9.2 새 계열(31087c355) — 실측 시간은 Admin 실기 뒤 채운다
  "sdxl-lightning-4step": { use: "commercial", badge: "상업용", desc: "그림 만들기 · 상업용 사용 가능(CreativeML Open RAIL++-M, 사용 제한 적용) · 정사각 1024만 · 직접 고를 때만 사용(기본 엔진으로 정할 수 없음)" },
};

/** 예전 두 가족 — 웹 설명표 그대로(엔진 값이 와도 바꾸지 않음) */
const LEGACY_FAMILIES = ["z-image-turbo", "flux2-klein-4b"];

/**
 * 사용 조건 카드 — 새 계열은 엔진이 알려 준 license·description(엔진 0.9.2 후보 8454fcc4, ?families=all)을 먼저 쓰고,
 * 없으면 웹 설명표(FAMILY_INFO), 그것도 없으면 엔진 use로. 개인용 = 비상업 가중치. 예전 두 가족은 웹 설명표 그대로
 */
export function familyInfo(f: { id: string; use?: string; license?: string; description?: string }): { use: "commercial" | "personal" | "unknown"; badge: string; desc: string } {
  const known = FAMILY_INFO[f.id];
  if (LEGACY_FAMILIES.includes(f.id) && known) return known;
  // 새 계열(또는 모르는 계열): 엔진 값 → 웹 기존값을 항목별로(생성 화면 버튼과 같은 newFamilyMeta)
  const m = newFamilyMeta(f);
  if (m.use || m.license || m.description) {
    const use = m.use ?? "unknown";
    const useText = use === "personal" ? "비상업(개인용)만" : use === "commercial" ? "상업용 사용 가능" : "사용 조건 확인 전";
    const badge = use === "personal" ? "개인용" : use === "commercial" ? "상업용" : "사용 조건 확인 전";
    const fixed = m.use || known ? "직접 고를 때만 사용(기본 엔진으로 정할 수 없음)" : "";
    return { use, badge, desc: ["그림 만들기", useText, m.license, m.description, fixed].filter(Boolean).join(" · ") };
  }
  if (known) return known;
  if (f.use === "personal") return { use: "personal", badge: "개인용", desc: ["그림 만들기 · 비상업(개인용)만", f.license ?? ""].filter(Boolean).join(" · ") };
  if (f.use === "commercial") return { use: "commercial", badge: "상업용", desc: ["그림 만들기 · 상업용 사용 가능", f.license ?? ""].filter(Boolean).join(" · ") };
  return { use: "unknown", badge: "사용 조건 확인 전", desc: "" };
}

export type VariantOption = { id: string; family: string; familyId: string; variant: ModelVariant; label: string; isDefault: boolean; isRecommended: boolean };

/** 「그림 모델 구성」 고르기 목록 — 무료음악 구성 고르기처럼 「이 PC에 추천 · 지금 사용 중」을 이름 뒤에 붙인다 */
export function variantOptions(models: ModelState | null, pc: PcInfo | null): VariantOption[] {
  const rec = recommended(models, pc)?.variant.id;
  return (models?.families ?? []).flatMap((f) =>
    (f.variants ?? []).map((v) => {
      const family = f.name ?? f.id;
      const isDefault = (models?.defaultId ?? rec) === v.id;
      const isRecommended = v.id === rec || !!v.recommended;
      const tags = [isRecommended ? "이 PC에 추천" : "", isDefault ? "지금 사용 중" : "", v.status === "unavailable" ? "이 PC에서 못 씀" : ""].filter(Boolean);
      const label = [`${family} · ${v.quant ?? v.id}`, v.note ?? "", ...tags].filter(Boolean).join(" · ");
      return { id: v.id, family, familyId: f.id, variant: v, label, isDefault, isRecommended };
    }),
  );
}

export type VariantVerdict = { tone: "ok" | "check" | "no"; title: string; detail: string; need: string };

/** 고른 구성이 이 PC에서 되는가 — 엔진이 매긴 status·tight·reason을 그대로 문장으로(웹이 기준을 새로 정하지 않음) */
export function variantVerdict(v: ModelVariant, family: string): VariantVerdict {
  const name = `${family} · ${v.quant ?? v.id}${v.note ? `(${v.note})` : ""}`;
  const need = v.installed ? "이미 받아 둠" : knownBytes(v.downloadBytes) ? `처음 그릴 때 약 ${gb(v.downloadBytes)} 받기` : "크기 모름";
  if (v.status === "unavailable") return { tone: "no", title: "이 PC에서는 쓸 수 없습니다", detail: `${name}${v.reason ? ` — ${v.reason}` : ""}`, need };
  if (v.status === "slow") return { tone: "check", title: "이 PC에서 쓸 수 있지만 느립니다", detail: `${name}${v.reason ? ` — ${v.reason}` : ""}`, need };
  if (v.tight) return { tone: "check", title: "이 PC에서 쓸 수 있습니다(그래픽 메모리 빠듯)", detail: `${name}${v.reason ? ` — ${v.reason}` : ""}`, need };
  return { tone: "ok", title: "이 PC에서 쓸 수 있습니다", detail: name, need };
}

export type EngineCard = { id: string; name: string; use: "commercial" | "personal" | "unknown"; badge: string; desc: string; isDefault: boolean; installedIds: string[]; usableCount: number };

/**
 * 기본 그림 엔진(가족) — 기본 판(defaultId)이 있으면 그 가족, 비어 있으면(「엔진이 정함」) 엔진이 이 PC에 추천한 구성의 가족,
 * 그것도 없으면 이 PC에서 쓸 수 있는 첫 가족(2026-11-25 주인님 「기본엔진 표시하기 해줘」 — 무료음악 「기본」 배지처럼 늘 하나 표시)
 */
export function defaultFamilyId(models: ModelState | null): string | null {
  const fams = models?.families ?? [];
  const of = (vid?: string | null) => (vid ? fams.find((f) => (f.variants ?? []).some((v) => v.id === vid))?.id ?? null : null);
  return of(models?.defaultId) ?? of(models?.recommendedId) ?? fams.find((f) => (f.variants ?? []).some((v) => v.status !== "unavailable"))?.id ?? null;
}

/** 「사용할 그림 엔진」 목록 — 가족마다 사용 조건 배지·기본 표시·받아 둔 구성(지우기 대상) */
export function engineCards(models: ModelState | null): EngineCard[] {
  const installed = new Set(models?.installed ?? []);
  const def = defaultFamilyId(models);
  return (models?.families ?? []).map((f) => {
    const info = familyInfo(f);
    const vs = f.variants ?? [];
    return {
      id: f.id,
      name: f.name ?? f.id,
      use: info.use,
      badge: info.badge,
      desc: [info.desc, f.tier ? downloadText(f, "받는 양") : ""].filter(Boolean).join(" · "),
      isDefault: f.id === def,
      installedIds: vs.filter((v) => v.installed || installed.has(v.id)).map((v) => v.id),
      usableCount: vs.filter((v) => v.status !== "unavailable").length,
    };
  });
}

// ── 무료음악 「모델 저장 공간」 표를 그림용으로(2026-11-25 주인님 「사용하거나 사용할수 있는 모델 이런식으로 기능 구현해줘」) ──

export type StorageRowState = "in-use" | "idle" | "available" | "unavailable";
export type StorageRow = { id: string; title: string; desc: string; bytes: number; state: StorageRowState; stateLabel: string; canDelete: boolean };
export type StorageGroup = { id: string; name: string; installedBytes: number; installedCount: number; rows: StorageRow[] };

/**
 * 그림 엔진(가족)별 묶음 — 받아 둔 구성(사용 중 → 지금 안 씀, 큰 것부터) → 받을 수 있는 구성 → 이 PC에서 못 쓰는 구성.
 * 크기는 엔진이 알려 주는 받을 때 크기(실제 디스크 크기와 조금 다를 수 있어 화면에 「약」). 사용 중(지금 쓰는 판)은 지우기 없음.
 */
export function storageGroups(models: ModelState | null): StorageGroup[] {
  const installed = new Set(models?.installed ?? []);
  const inUseFamily = defaultFamilyId(models);
  const size = (v: ModelVariant) => (knownBytes(v.downloadBytes) ? v.downloadBytes : 0);
  const rank: Record<StorageRowState, number> = { "in-use": 0, idle: 1, available: 2, unavailable: 3 };
  return (models?.families ?? []).map((f) => {
    const name = f.name ?? f.id;
    const rows: StorageRow[] = (f.variants ?? []).map((v) => {
      const has = !!v.installed || installed.has(v.id);
      // 사용 중: 기본 판이면 그 판, 기본 판이 비어 있으면(엔진이 정함) 기본 엔진에서 받아 둔 추천 판
      const inUse = has && (models?.defaultId ? v.id === models.defaultId : f.id === inUseFamily && (v.id === models?.recommendedId || !!v.familyRecommended));
      const state: StorageRowState = inUse ? "in-use" : has ? "idle" : v.status === "unavailable" ? "unavailable" : "available";
      const title = `${name} ${v.quant ?? v.id}${v.note ? ` — ${v.note}` : ""}`;
      const desc =
        state === "in-use"
          ? "지금 쓰는 그림 구성입니다. 다른 구성을 기본으로 바꾸면 지울 수 있습니다."
          : state === "idle"
            ? `지우면 이 구성을 다시 고를 때 처음부터 받습니다(약 ${gb(size(v))}).`
            : state === "available"
              ? `받아 두지 않았습니다. 이 구성으로 처음 그릴 때 약 ${gb(size(v))}를 받습니다.`
              : `이 PC에서는 쓸 수 없습니다${v.reason ? ` — ${v.reason}` : ""}.`;
      const stateLabel = { "in-use": "사용 중", idle: "지금 안 씀", available: "받을 수 있음", unavailable: "못 씀" }[state];
      return { id: v.id, title, desc, bytes: has ? size(v) : 0, state, stateLabel, canDelete: state === "idle" };
    });
    rows.sort((a, b) => rank[a.state] - rank[b.state] || b.bytes - a.bytes);
    const got = rows.filter((r) => r.state === "in-use" || r.state === "idle");
    return { id: f.id, name, installedBytes: got.reduce((n, r) => n + r.bytes, 0), installedCount: got.length, rows };
  });
}

/** known: 그림 모델 목록을 읽었는가. 못 읽었으면 개수·크기는 0이 아니라 「확인 전」으로 보여 준다(확인된 0개와 구분) */
export type StorageSummary = { known: boolean; installedCount: number; installedBytes: number; removableBytes: number; free: number | null };

/** 받아 둔 그림 모델 크기 합(받을 때 크기 기준 어림)·기본 판이 아닌 것(지워서 돌려받을 수 있는 공간)·여유 공간 */
export function storageSummary(models: ModelState | null, pc: PcInfo | null): StorageSummary {
  const installed = new Set(models?.installed ?? []);
  const variants = (models?.families ?? []).flatMap((f) => f.variants ?? []).filter((v) => v.installed || installed.has(v.id));
  const size = (v: ModelVariant) => (knownBytes(v.downloadBytes) ? v.downloadBytes : 0);
  return {
    known: !!models && Array.isArray(models.families),
    installedCount: variants.length,
    installedBytes: variants.reduce((n, v) => n + size(v), 0),
    removableBytes: variants.filter((v) => v.id !== models?.defaultId).reduce((n, v) => n + size(v), 0),
    free: pc?.free ?? null,
  };
}

/**
 * 「그림 한 장 그리는 데 얼마나 걸리나요?」 — P0 실측(docs/analysis-free-image-automation-20261119/P0_RESULTS.md)만 적는다.
 * 근거가 다르므로 칸을 나눠 밝힌다: RTX 5080은 Q8 모델별 48장 반복 측정의 가운데값(8.30초·13.90초),
 * Arc는 Q4 모델별 1024×1024 1장씩 1회 측정(200.1초·498.7초, 첫 실행).
 */
export const SPEED_ROWS: readonly { pc: string; mode: string; speed: string; basis: string }[] = [
  { pc: "NVIDIA 고성능 그래픽카드 (예: RTX 5080)", mode: "그래픽카드로 그림 (CUDA)", speed: "FLUX.2 klein 약 8초 · Z-Image Turbo 약 14초", basis: "모델마다 48장 반복 측정의 가운데값" },
  { pc: "NVIDIA 보급형 그래픽카드 (예: RTX 4060)", mode: "그래픽카드로 그림 (CUDA)", speed: "아직 측정 전", basis: "—" },
  { pc: "Intel 내장 그래픽 (예: Arc)", mode: "내장 그래픽으로 그림 (Vulkan)", speed: "FLUX.2 klein 약 3분 20초 · Z-Image Turbo 약 8분 20초", basis: "모델마다 1장씩 1회 측정" },
  { pc: "맥 (Apple Silicon)", mode: "—", speed: "아직 측정 전", basis: "—" },
];
