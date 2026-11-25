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
export function shouldAutoCheck(s: { manage: boolean; autoChecked: boolean; hasPc: boolean; busy: boolean }): boolean {
  return s.manage && !s.autoChecked && !s.hasPc && !s.busy;
}

export type DeleteRun = { deleted: string[]; failed: string | null; error?: unknown; notTried: string[] };

/** 하나씩 지운다. 첫 실패에서 멈추고 남은 것은 손대지 않는다(재시도 0) */
export async function deleteSequential(ids: string[], del: (id: string) => Promise<unknown>): Promise<DeleteRun> {
  const deleted: string[] = [];
  for (let i = 0; i < ids.length; i++) {
    try {
      await del(ids[i]);
      deleted.push(ids[i]);
    } catch (error) {
      return { deleted, failed: ids[i], error, notTried: ids.slice(i + 1) };
    }
  }
  return { deleted, failed: null, notTried: [] };
}

/** 지우기 결과 한 줄. label은 구성 번호 → 보여 줄 이름(예: 「Q8_0」) */
export function deleteSummary(engineName: string, run: DeleteRun, label: (id: string) => string, reason?: string | null): { ok: boolean; text: string } {
  const names = (ids: string[]) => ids.map(label).join("·");
  if (!run.failed) return { ok: true, text: `${engineName}에서 받아 둔 모델 ${run.deleted.length}개(${names(run.deleted)})를 지웠습니다. 다시 그리면 그때 다시 받습니다.` };
  const done = run.deleted.length ? `${run.deleted.length}개(${names(run.deleted)})는 지웠고, ` : "";
  const rest = run.notTried.length ? ` 남은 ${run.notTried.length}개(${names(run.notTried)})는 건드리지 않았습니다.` : "";
  return {
    ok: false,
    text: `${engineName}: ${done}${label(run.failed)}은(는) 지우지 못했습니다${reason ? `(${reason})` : ""}.${rest} 목록을 다시 읽었습니다. 필요하면 확인 뒤 다시 눌러 주세요.`,
  };
}
