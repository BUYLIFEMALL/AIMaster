// 작업 줄의 「어떤 모델로 그렸나」 배지 — 무료음악 작업 대기열처럼 제목 줄 오른쪽에 잘 보이게
// (2026-11-28 주인님 캡처 「제목 우측에 잘보이게 어떤 모델을 사용했는지 표시해줘」 — 「걸린 시간」 배지 오른쪽).
// 다 그린 뒤에는 엔진이 알려 준 실제 모델(result.model, 예: 「Animagine XL 4.0 FP16」·메모리 부족 대체 설명 포함),
// 그 전에는 접수 때 고른 구성(variantId 「계열:판」)을 보여 주고, 고르지 않았으면 「엔진이 정함」.

/** 엔진 imageArt.mjs 계열 이름(엔진이 결과에 쓰는 이름과 같게). 모르는 계열은 번호 그대로 */
const FAMILY_LABEL: Record<string, string> = {
  "z-image-turbo": "Z-Image Turbo",
  "flux2-klein-4b": "FLUX.2 klein 4B",
  "sdxl-lightning-4step": "SDXL-Lightning 4-step",
  "realvisxl-v5": "RealVisXL V5.0",
  "animagine-xl4": "Animagine XL 4.0",
};

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "");

/** 접수 때 고른 구성 번호 「계열:판」 → 「계열 이름 판」. 모양이 다르면 빈 글자 */
export function variantLabel(variantId: unknown): string {
  const id = clean(variantId, 120);
  const m = /^([a-z0-9][a-z0-9-]*):([a-z0-9_]+)$/i.exec(id);
  if (!m) return "";
  return `${FAMILY_LABEL[m[1]] ?? m[1]} ${m[2].toUpperCase()}`;
}

/**
 * 배지 글자와 종류. used = 엔진이 실제로 쓴 모델(완료), picked = 고른 구성(아직 그리기 전·중·실패 등), auto = 엔진이 정함.
 * 완료인데 엔진이 모델을 알려 주지 않았으면 고른 구성, 그것도 없으면 배지 없음(null).
 */
export function jobModelBadge(phase: string, resultModel: unknown, variantId: unknown): { text: string; kind: "used" | "picked" | "auto" } | null {
  const used = clean(resultModel, 80);
  if (phase === "done" && used) return { text: used, kind: "used" };
  const picked = variantLabel(variantId);
  if (picked) return { text: picked, kind: "picked" };
  return phase === "done" ? null : { text: "엔진이 정함", kind: "auto" };
}
