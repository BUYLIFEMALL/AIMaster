// 로그인 왕복에서 지킬 화면 상태 — 비민감 값 하나(기능 번호)만 다룬다.
// 돌아갈 곳은 언제나 이 앱 첫 화면("/")이고, 붙을 수 있는 값은 검사한 ?f=F-### 뿐이다(임의 목적지 없음).
const FEATURE_ID = /^F-\d{3}$/;

/** "f-001" · "F-001" → "F-001", 그 밖(배열·긴 값·다른 형식)은 null. */
export function parseFeatureId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toUpperCase();
  return FEATURE_ID.test(v) ? v : null;
}

/** "#feat-F-001" → "F-001". 그 밖은 null. */
export function featureIdFromHash(hash: string | null | undefined): string | null {
  if (!hash || !hash.startsWith("#feat-")) return null;
  return parseFeatureId(hash.slice("#feat-".length));
}

/** 로그인 뒤 돌아올 이 앱 안의 경로. 알려진 기능 번호가 있을 때만 ?f= 를 붙인다. */
export function returnPath(featureId: string | null, knownIds?: ReadonlySet<string>): string {
  if (!featureId) return "/";
  if (knownIds && !knownIds.has(featureId)) return "/";
  return `/?f=${featureId}`;
}
