// 비교 생성 「받아 둔 구성만」 기능 표시(FREE-IMAGE-COMPARE-INSTALLED-GUARD) — batch·jobsView·compare가 함께 쓴다(다른 파일을 불러오지 않음: 순환 방지)

/** 엔진이 「받아 둔 구성만 그리기」를 아는 표시(엔진 0.9.2 후보 imageArt.mjs INSTALLED_ONLY_FEATURE와 같은 이름) */
export const INSTALLED_ONLY_FEATURE = "image-installed-only";
export const UNSUPPORTED_MESSAGE = "이 엔진은 비교 생성(받아 둔 모델만 그리기)을 아직 지원하지 않습니다. 「💻 내 PC 엔진」에서 엔진을 최신으로 업데이트한 뒤 써 주세요.";

/** 이 엔진에 비교 작업을 보내도 되는가 — 표시가 없거나 읽지 못하면 보내지 않는다(모르는 엔진은 그 구성을 처음 쓸 때처럼 받을 수 있으므로) */
export async function supportsInstalledOnly(client: { getStatus(): Promise<{ features?: string[] } | null> }): Promise<boolean> {
  const s = await client.getStatus().catch(() => null);
  return Array.isArray(s?.features) && s.features.includes(INSTALLED_ONLY_FEATURE);
}
