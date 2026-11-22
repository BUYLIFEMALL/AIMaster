// 페르소나별 묶음 — 2026-11-23, CC-SNS-01, 플랜 docs/PLAN_20261123_PERSONA_OPS_VIDEO.md.
// 사진은 히스토리 설정의 personaId, 인스타 게시·예약 기록은 사진 경로의 「p-<번호>」로 구분한다(표 변경 없음).
export const NO_PERSONA = "none";

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const IS_ID = new RegExp(`^${UUID}$`);
const IN_PATH = new RegExp(`^[^/]+/influencer-insta/p-(${UUID})/`);
const idOf = (v: unknown) => (typeof v === "string" && IS_ID.test(v) ? v : undefined);

/** 게시용 사진을 잠시 두는 폴더 */
export function uploadFolder(userId: string, personaId: unknown, batch: string): string {
  const id = idOf(personaId);
  return `${userId}/influencer-insta/${id ? `p-${id}/` : ""}${batch}`;
}

export function personaOfPost(paths: readonly string[] | null | undefined): string | undefined {
  return paths?.[0] ? IN_PATH.exec(paths[0])?.[1] : undefined;
}

/** 고른 사진이 모두 같은 페르소나일 때만 */
export function sharedPersona(ids: readonly (string | undefined)[]): string | undefined {
  return ids.length && ids.every((id) => id === ids[0]) ? ids[0] : undefined;
}

export function inGroup(personaId: string | undefined, group: string | null): boolean {
  return group === null || (personaId || NO_PERSONA) === group;
}

export type PersonaGroup = { id: string; name: string; photos: number; posts: number; registered: boolean };

export function personaGroups(
  items: readonly { config?: { personaId?: string; personaName?: string } }[],
  posts: readonly { image_paths?: string[] | null }[],
  library: readonly { id: string; name: string; kind: string }[],
): PersonaGroup[] {
  const groups = new Map<string, PersonaGroup>();
  const none: PersonaGroup = { id: NO_PERSONA, name: "페르소나 없음", photos: 0, posts: 0, registered: false };
  const of = (id: string | undefined, name?: string) => {
    if (!id) return none;
    if (!groups.has(id)) groups.set(id, { id, name: name || "지운 페르소나", photos: 0, posts: 0, registered: false });
    return groups.get(id)!;
  };
  for (const p of library) if (p.kind === "persona") of(p.id, p.name).registered = true;
  for (const i of items) of(i.config?.personaId, i.config?.personaName).photos++;
  for (const p of posts) of(personaOfPost(p.image_paths)).posts++;
  return [...groups.values(), ...(none.photos || none.posts ? [none] : [])];
}
