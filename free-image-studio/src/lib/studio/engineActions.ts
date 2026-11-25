// 내 PC 엔진 화면의 PC 검사·묶음 지우기 경계(2026-11-25 Master msg_74a71990ee9a — 03e891449 검토 반례 2건).
// 1. PC 검사 응답이 연결 해제·엔진/회원 전환 뒤 늦게 와도 화면에 적용하지 않는다(그림 모델 읽기와 같은 세대 번호를 비교).
//    다른 작업 중이라 자동 검사를 시작하지 못했으면 「검사함」으로 기록하지 않는다.
// 2. 한 엔진의 받아 둔 모델을 하나씩 지우다 실패하면 거기서 멈추고(실패·이미 지운 항목을 다시 부르지 않음),
//    화면은 실제 목록을 다시 읽은 뒤 지운 것·못 지운 것을 나눠 알린다.
import type { ReadResult } from "./modelReader.ts";

/** 시작할 때의 세대 번호를 잡고 한 번 읽는다. 그사이 세대가 바뀌면 값·오류 모두 버린다(stale) */
export async function readAtGeneration<T>(generation: () => number, fetch: () => Promise<T>): Promise<ReadResult<T>> {
  const g = generation();
  try {
    const value = await fetch();
    return generation() !== g ? { stale: true } : { stale: false, ok: true, value };
  } catch (error) {
    return generation() !== g ? { stale: true } : { stale: false, ok: false, error };
  }
}

/** 자동 PC 검사를 지금 시작해도 되는가 — 관리 기능 엔진, 아직 안 했고, 결과가 없고, 다른 작업이 진행 중이 아닐 때만 */
/** 화면에 들어오면 자동으로 PC 검사를 시도하는 횟수 — 첫 시도가 실패·무효(연결 세대 변경)면 한 번 더(무료음악처럼 누르지 않아도 바로 보이게, 2026-11-25 주인님) */
export const AUTO_CHECK_TRIES = 2;
export function shouldAutoCheck(s: { manage: boolean; tries: number; hasPc: boolean; busy: boolean }): boolean {
  return s.manage && s.tries < AUTO_CHECK_TRIES && !s.hasPc && !s.busy;
}

/** stopped: 다음 삭제 요청 전에 연결·세대가 바뀌어 멈춤(화면은 결과를 표시하지 않는다) */
export type DeleteRun = { deleted: string[]; failed: string | null; error?: unknown; notTried: string[]; stopped?: boolean };

/**
 * 하나씩 지운다. 첫 실패에서 멈추고 남은 것은 손대지 않는다(재시도 0).
 * alive()가 거짓이면(연결 해제·엔진/회원 전환) 다음 삭제 요청을 보내지 않고 멈춘다(Master msg_1d3993455242).
 */
export async function deleteSequential(ids: string[], del: (id: string) => Promise<unknown>, alive: () => boolean = () => true): Promise<DeleteRun> {
  const deleted: string[] = [];
  for (let i = 0; i < ids.length; i++) {
    if (!alive()) return { deleted, failed: null, notTried: ids.slice(i), stopped: true };
    try {
      await del(ids[i]);
      deleted.push(ids[i]);
    } catch (error) {
      return { deleted, failed: ids[i], error, notTried: ids.slice(i + 1) };
    }
  }
  return { deleted, failed: null, notTried: [] };
}

/**
 * 지우기 결과 한 줄. label은 구성 번호 → 보여 줄 이름(예: 「Q8_0」).
 * listed: 지운 뒤 그림 모델 목록 GET이 실제로 성공했는가. 성공했을 때만 「목록을 다시 읽었습니다」를 붙이고,
 * 실패면 삭제 요청 결과와 「목록 확인 불가」를 구분해 알린다(성공처럼 보이지 않게 — Master msg_1d3993455242).
 */
export function deleteSummary(engineName: string, run: DeleteRun, label: (id: string) => string, reason: string | null | undefined, listed: "ok" | "failed"): { ok: boolean; text: string } {
  const names = (ids: string[]) => ids.map(label).join("·");
  const tail = listed === "ok" ? " 목록을 다시 읽었습니다." : " 다만 그림 모델 목록을 다시 읽지 못해 지금 상태는 확인하지 못했습니다. 엔진이 켜져 있는지 확인한 뒤 바로 아래 「🔄 다시 확인」을 눌러 목록만 다시 읽어 주세요(지우기 요청은 다시 보내지 않습니다).";
  if (!run.failed) return { ok: listed === "ok", text: `${engineName}: 지우기 요청 ${run.deleted.length}개(${names(run.deleted)})가 성공했습니다.${tail}${listed === "ok" ? " 다시 그리면 그때 다시 받습니다." : ""}` };
  const done = run.deleted.length ? `${run.deleted.length}개(${names(run.deleted)})는 지웠고, ` : "";
  const rest = run.notTried.length ? ` 남은 ${run.notTried.length}개(${names(run.notTried)})는 건드리지 않았습니다.` : "";
  return {
    ok: false,
    text: `${engineName}: ${done}${label(run.failed)}은(는) 지우지 못했습니다${reason ? `(${reason})` : ""}.${rest}${tail}${listed === "ok" ? " 필요하면 확인 뒤 다시 눌러 주세요." : ""}`,
  };
}

/**
 * 화면이 들고 있는 마지막 묶음 지우기 결과(Master msg_00f305ed44c1).
 * labels는 지울 때의 이름을 적어 둔다 — 목록을 다시 읽으면 지운 구성이 목록에서 사라져 이름을 못 찾기 때문.
 */
export type DeleteNote = { name: string; run: DeleteRun; labels: Record<string, string>; reason: string | null; listed: "ok" | "failed" };

/** 「다시 확인」으로 목록 GET이 성공했을 때만 「목록 확인 실패」를 정리한다. 지운 것·못 지운 것·건드리지 않은 것은 그대로 */
export function recoverListed(note: DeleteNote | null, result: "ok" | "failed" | "stale"): DeleteNote | null {
  return note && note.listed === "failed" && result === "ok" ? { ...note, listed: "ok" } : note;
}

/** 결과 안내 한 줄 */
export function noteSummary(note: DeleteNote): { ok: boolean; text: string } {
  return deleteSummary(note.name, note.run, (id) => note.labels[id] ?? id, note.reason, note.listed);
}
