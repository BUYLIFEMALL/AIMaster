// 화면 왕복 복원 최소안(2026-12-04, Master msg_1e845a7f83d1): 수집 자료로 덮어쓰기 직전의 직접 입력 기억을
// ProjectProvider의 프로젝트별 「세션 상태」에만 둔다 — 저장·불러오기·내보내기 프로젝트 데이터(JSON)에는 넣지 않는다.
// 순수 함수만(시험 공용). 키는 프로젝트 번호, 아직 저장 전인 새 프로젝트는 NEW_PROJECT_KEY.
import type { DirectInputSnapshot } from "./candidateSource";

export const NEW_PROJECT_KEY = "__new__";
export type DraftMap = Readonly<Record<string, DirectInputSnapshot>>;

const keyOf = (projectId: string | null) => projectId ?? NEW_PROJECT_KEY;

export function getDraft(m: DraftMap, projectId: string | null): DirectInputSnapshot | null {
  return m[keyOf(projectId)] ?? null;
}

/** 같은 프로젝트는 처음 기억만 보존한다(이미 있으면 그대로). null이면 그 프로젝트 기억을 지운다. */
export function setDraft(m: DraftMap, projectId: string | null, snap: DirectInputSnapshot | null): DraftMap {
  const k = keyOf(projectId);
  if (snap === null) {
    if (!(k in m)) return m;
    const { [k]: _drop, ...rest } = m;
    return rest;
  }
  if (k in m) return m;
  return { ...m, [k]: snap };
}

/** 새 프로젝트가 처음 저장돼 번호가 생기면 그 번호로 기억을 옮긴다. */
export function moveNewDraft(m: DraftMap, newId: string): DraftMap {
  const d = m[NEW_PROJECT_KEY];
  if (!d) return m;
  const { [NEW_PROJECT_KEY]: _drop, ...rest } = m;
  return newId in rest ? rest : { ...rest, [newId]: d };
}

/** 새 프로젝트를 시작할 때 저장 전 기억을 비운다(다른 프로젝트 기억은 그대로). */
export function dropNewDraft(m: DraftMap): DraftMap {
  return setDraft(m, null, null);
}
