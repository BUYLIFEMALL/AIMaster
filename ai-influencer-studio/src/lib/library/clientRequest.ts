// 페르소나·소재 화면 요청 조립 — 2026-11-25, CC-SNS-01, 주인님 직접 승인 「진행해」(화면이 요청 번호를 보관).
// 서버 계약(route.ts): 요청 번호(requestId)가 있는 POST·DELETE만 새 버전 저장, 없으면 구형 store.ts.
//   신규 = itemId·requestId / 새 방식 항목 수정 = itemId·baseRev·requestId / 구형 항목 수정 = id(예전 모양, 행 없는 구형은 구형 경로 유지).
// 결과 불명(503)·처리 중(202)은 같은 번호로만 다시 확인(자동 재시도 0) — 같은 내용이면 같은 번호를 다시 쓴다. 내용이 바뀌면 새 번호.
// 스위치가 꺼져 있으면 서버가 itemId·requestId를 무시하고 구형 저장을 하므로 지금 동작과 같다.

export type ClientDraft = {
  id?: string; kind: string; name: string; note: string; look: Record<string, unknown>;
  image?: string | null; preview?: string; rev?: number; versioned?: boolean;
};
export type Pending = { key: string; requestId: string; itemId?: string };
export type Interpreted = { done: true } | { done: false; keep: boolean; message: string };

const keyOf = (x: unknown) => JSON.stringify(x);

export function buildSave(draft: ClientDraft, pending: Pending | null, newId: () => string): { body: Record<string, unknown>; pending: Pending | null } {
  const { id, kind, name, note, look, image } = draft;
  const base: Record<string, unknown> = { kind, name, note, look, ...(image !== undefined ? { image } : {}) };
  if (id && !draft.versioned) return { body: { ...base, id }, pending: null }; // 구형 항목 — 예전 모양 그대로
  const key = keyOf([id ?? null, draft.rev ?? null, base]);
  const same = pending && pending.key === key ? pending : null;
  const requestId = same?.requestId ?? newId();
  if (id) {
    return { body: { ...base, itemId: id, baseRev: draft.rev, requestId }, pending: { key, requestId, itemId: id } };
  }
  const itemId = same?.itemId ?? newId();
  return { body: { ...base, itemId, requestId }, pending: { key, requestId, itemId } };
}

export function buildDelete(item: { id: string; kind: string; rev?: number; versioned?: boolean }, pending: Pending | null, newId: () => string): { url: string; pending: Pending | null } {
  const id = encodeURIComponent(item.id);
  if (!item.versioned) return { url: `/api/library?id=${id}`, pending: null };
  const key = keyOf(["delete", item.id, item.rev ?? null]);
  const requestId = pending && pending.key === key ? pending.requestId : newId();
  const q = new URLSearchParams({ id: item.id, kind: item.kind, baseRev: String(item.rev ?? ""), requestId });
  return { url: `/api/library?${q.toString()}`, pending: { key, requestId } };
}

/** 응답 해석 — keep=true면 같은 번호로 다시 확인할 수 있도록 번호를 남긴다 */
export function interpretResult(status: number, data: Record<string, unknown>): Interpreted {
  const msg = typeof data.error === "string" && data.error ? data.error : "";
  if (status === 202) return { done: false, keep: true, message: msg || "아직 처리 중입니다. 잠시 뒤 같은 버튼을 다시 누르면 결과를 확인합니다." };
  if (status >= 200 && status < 300) return { done: true };
  if (status === 503) return { done: false, keep: true, message: msg || "결과를 확인하지 못했습니다. 잠시 뒤 같은 버튼을 다시 누르면 같은 요청으로 확인합니다." };
  return { done: false, keep: false, message: msg || "처리하지 못했습니다." };
}
