// 여러 저장 묶음이 한 화면에 있을 때 「저장 안 한 변경」 안내 문구(2026-11-22, IMPROVEMENTS 「쇼핑몰 정보 저장 단추」 개선 후보).
// 순수 함수(감시 부품 unsaved-guard.tsx와 시험 공용). 묶음 이름은 화면의 legend 글자.

/** 묶음 이름 정리: 공백 접기, 빈 값은 「이름 없는 묶음」, 40자까지 */
export function sectionLabel(raw: string | null | undefined): string {
  const s = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!s) return "이름 없는 묶음";
  return s.length > 40 ? `${s.slice(0, 40)}…` : s;
}

/** 지금 저장하려는 묶음 말고 저장 안 한 묶음이 있으면 확인 문구, 없으면 null. 같은 이름은 한 번만, 최대 5개 + 「외 N개」 */
export function unsavedOthersMessage(otherLabels: readonly string[]): string | null {
  const uniq = [...new Set(otherLabels.map(sectionLabel))];
  if (uniq.length === 0) return null;
  const shown = uniq.slice(0, 5).map((l) => `「${l}」`).join(", ");
  const more = uniq.length > 5 ? ` 외 ${uniq.length - 5}개` : "";
  return `저장하지 않은 변경이 있습니다: ${shown}${more}. 이 묶음만 저장하면 그 변경은 사라집니다. 그래도 이 묶음만 저장할까요?`;
}
