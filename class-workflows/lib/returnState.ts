// 로그인 왕복에서 지킬 화면 상태 — 비민감 값(사례 번호) 하나만 다룬다.
// 돌아갈 곳은 이 앱의 첫 화면("/") 또는 검사된 사례 상세("/w-###")뿐이다(임의 목적지 없음).
const CASE_ID = /^W-\d{3}$/;

/** "w-001" · "W-001" → "W-001", 그 밖(배열·긴 값·다른 형식)은 null. */
export function parseCaseId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toUpperCase();
  return CASE_ID.test(v) ? v : null;
}

/** 로그인 뒤 돌아올 이 앱 안의 경로. 알려진 사례 번호가 있을 때만 상세로 보낸다. */
export function returnPath(caseId: string | null, knownIds?: ReadonlySet<string>): string {
  if (!caseId) return "/";
  if (knownIds && !knownIds.has(caseId)) return "/";
  return `/${caseId.toLowerCase()}`;
}
