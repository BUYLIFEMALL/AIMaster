// 내 PC 엔진 화면 — 무료음악 /engine 화면 방식(이 PC 검사·추천 구성 / 시스템 정보·점검 / 저장 공간 / 속도 표)을 그림용으로 옮긴 순수 함수.
// 그림 사이트가 엔진에서 읽을 수 있는 값(/image-system, /image-models)만 쓴다. 사양 판단은 엔진이 한 것을 그대로 보여 주고,
// 웹이 기준 숫자를 새로 정해 「된다/안 된다」를 말하지 않는다(사양 지원 문구 금지 — tests/screens.test.mjs).
import type { ModelState, ModelVariant } from "./presets.ts";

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

export const gb = (bytes?: number) => (typeof bytes === "number" && bytes > 0 ? `${(bytes / 1024 ** 3).toFixed(1)}GB` : "크기 모름");
const gbNum = (n: number | null) => (n == null ? "" : `${Math.round(n * 10) / 10}GB`);

export type RowState = "ok" | "check" | "unknown";
export type SystemRow = { label: string; value: string; note?: string; state: RowState };

const isNvidia = (pc: PcInfo) => /nvidia/i.test(pc.gpuVendor) || /nvidia|geforce|rtx|gtx/i.test(pc.gpu);

/** 시스템 정보·점검 표. 값이 없으면 「확인 불가」 */
export function systemRows(pc: PcInfo, needBytes?: number): SystemRow[] {
  const row = (label: string, value: string, state: RowState = value ? "ok" : "unknown", note?: string): SystemRow => ({ label, value: value || "확인 불가", state: value ? state : "unknown", note });
  const gpuState: RowState = !pc.gpu ? "unknown" : isNvidia(pc) ? "ok" : "check";
  const gpuNote = pc.gpu && !isNvidia(pc) ? "NVIDIA 그래픽카드가 아니면 그림 한 장에 수 분이 걸릴 수 있습니다(아래 「얼마나 걸리나요」 표)." : undefined;
  const need = typeof needBytes === "number" && needBytes > 0 ? needBytes / 1024 ** 3 : null;
  const freeState: RowState = pc.free == null ? "unknown" : need != null && pc.free < need ? "check" : "ok";
  const freeNote = pc.free != null && need != null ? `처음 받을 모델 약 ${gb(needBytes)}${pc.free < need ? " — 여유 공간이 모자랍니다. 아래 「모델 폴더 옮기기」로 다른 드라이브를 고를 수 있습니다." : ""}` : undefined;
  return [
    row("운영체제", pc.os),
    row("CPU", [pc.cpu, pc.cores ? `${pc.cores}코어` : ""].filter(Boolean).join(" · ")),
    row("메모리", gbNum(pc.ram)),
    row("그래픽카드", pc.gpu, gpuState, gpuNote),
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

// ── 무료음악 「ACE-Step 음악 모델 구성」 고르기·「사용할 엔진」 목록을 그림용으로(2026-11-25 주인님 「똑같이 기능 추가해놔」「이부분도 넣어야지」) ──

/** 그림 엔진 가족별 사용 조건 — 엔진 imageArt.mjs 정의(license: Apache-2.0)를 회원 말로. 모르는 가족은 「사용 조건 확인 전」 */
export const FAMILY_INFO: Record<string, { use: "commercial" | "personal"; badge: string; desc: string }> = {
  "z-image-turbo": { use: "commercial", badge: "상업용", desc: "그림 만들기 · 상업용 사용 가능(Apache-2.0) · RTX 5080 실측 한 장 약 14초" },
  "flux2-klein-4b": { use: "commercial", badge: "상업용", desc: "그림 만들기 · 상업용 사용 가능(Apache-2.0) · 가벼운 모델, RTX 5080 실측 한 장 약 8초" },
};

export type VariantOption = { id: string; family: string; familyId: string; variant: ModelVariant; label: string; isDefault: boolean; isRecommended: boolean };

/** 「그림 모델 구성」 고르기 목록 — 무료음악 구성 고르기처럼 「이 PC에 추천 · 지금 사용 중」을 이름 뒤에 붙인다 */
export function variantOptions(models: ModelState | null, pc: PcInfo | null): VariantOption[] {
  const rec = recommended(models, pc)?.variant.id;
  return (models?.families ?? []).flatMap((f) =>
    (f.variants ?? []).map((v) => {
      const family = f.name ?? f.id;
      const isDefault = models?.defaultId === v.id;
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
  const need = v.installed ? "이미 받아 둠" : typeof v.downloadBytes === "number" && v.downloadBytes > 0 ? `처음 그릴 때 약 ${gb(v.downloadBytes)} 받기` : "크기 모름";
  if (v.status === "unavailable") return { tone: "no", title: "이 PC에서는 쓸 수 없습니다", detail: `${name}${v.reason ? ` — ${v.reason}` : ""}`, need };
  if (v.status === "slow") return { tone: "check", title: "이 PC에서 쓸 수 있지만 느립니다", detail: `${name}${v.reason ? ` — ${v.reason}` : ""}`, need };
  if (v.tight) return { tone: "check", title: "이 PC에서 쓸 수 있습니다(그래픽 메모리 빠듯)", detail: `${name}${v.reason ? ` — ${v.reason}` : ""}`, need };
  return { tone: "ok", title: "이 PC에서 쓸 수 있습니다", detail: name, need };
}

export type EngineCard = { id: string; name: string; use: "commercial" | "personal" | "unknown"; badge: string; desc: string; isDefault: boolean; installedIds: string[]; usableCount: number };

/** 「사용할 그림 엔진」 목록 — 가족마다 사용 조건 배지·기본 표시·받아 둔 구성(지우기 대상) */
export function engineCards(models: ModelState | null): EngineCard[] {
  const installed = new Set(models?.installed ?? []);
  return (models?.families ?? []).map((f) => {
    const info = FAMILY_INFO[f.id];
    const vs = f.variants ?? [];
    return {
      id: f.id,
      name: f.name ?? f.id,
      use: info?.use ?? "unknown",
      badge: info?.badge ?? "사용 조건 확인 전",
      desc: info?.desc ?? "",
      isDefault: vs.some((v) => v.id === models?.defaultId),
      installedIds: vs.filter((v) => v.installed || installed.has(v.id)).map((v) => v.id),
      usableCount: vs.filter((v) => v.status !== "unavailable").length,
    };
  });
}

/** known: 그림 모델 목록을 읽었는가. 못 읽었으면 개수·크기는 0이 아니라 「확인 전」으로 보여 준다(확인된 0개와 구분) */
export type StorageSummary = { known: boolean; installedCount: number; installedBytes: number; removableBytes: number; free: number | null };

/** 받아 둔 그림 모델 크기 합(받을 때 크기 기준 어림)·기본 판이 아닌 것(지워서 돌려받을 수 있는 공간)·여유 공간 */
export function storageSummary(models: ModelState | null, pc: PcInfo | null): StorageSummary {
  const installed = new Set(models?.installed ?? []);
  const variants = (models?.families ?? []).flatMap((f) => f.variants ?? []).filter((v) => v.installed || installed.has(v.id));
  const size = (v: ModelVariant) => (typeof v.downloadBytes === "number" && v.downloadBytes > 0 ? v.downloadBytes : 0);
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
