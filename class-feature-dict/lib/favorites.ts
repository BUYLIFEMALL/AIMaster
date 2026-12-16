// 즐겨찾기 브라우저 저장 — 로그인 회원마다 칸을 나눈다(서버·DB 저장 없음).
// 칸 이름에는 서버 세션이 확인한 회원 id(UUID)만 쓰고 이메일·이름 같은 식별 값은 넣지 않는다.
// 예전 공용 칸(feature-dict:favorites:v1)은 누구 것인지 알 수 없으므로 읽지도, 옮기지도, 지우지도 않는다.

const OWNER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** 회원 id → 그 회원 전용 저장 칸 이름. id 형식이 아니면 null(저장하지 않고 화면에서만 유지). */
export function favoritesStorageKey(ownerId: unknown): string | null {
  if (typeof ownerId !== "string") return null;
  const id = ownerId.trim().toLowerCase();
  return OWNER_ID.test(id) ? `feature-dict:favorites:v2:${id}` : null;
}

/** 저장값(JSON 문자열) → 알려진 기능 번호만, 중복 없이. 깨졌으면 빈 목록. */
export function parseFavorites(raw: string | null, known: ReadonlySet<string>): string[] {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return [...new Set(list.filter((id): id is string => typeof id === "string" && known.has(id)))];
  } catch {
    return [];
  }
}
