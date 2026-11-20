// 2026-11-20(Mac 검수 msg_85cf368c99b2·msg_cb3dd3d83b90 반영): 매물 등록 폼 초기화 규칙 — 순수 함수(시험에서 그대로 실행).
// 폼 key = `${모드}-${그 모드의 seq}`. **제출한 모드의 성공 응답 때만** 그 모드 seq가 1 늘어 그 폼만 새 폼(초기화)이 된다.
// 실패·응답 불명은 seq를 그대로 두어 입력을 남긴다. 저장 중에 모드가 바뀌어도(후보↔일반) 늦게 온 응답은 다른 모드 폼을 건드리지 않는다.
// (예전 key = success 문구: 성공 다음 실패에서 입력 손실·연속 성공 초기화 누락 / 모드 공용 seq: 늦은 응답이 바뀐 폼을 초기화하고 후보까지 버림)

export type FormMode = "c" | "n"; // c = 매물 알림 후보, n = 일반 수동 등록
export type FormResult = { error?: string; success?: string };
export type FormState = FormResult & { mode?: FormMode; seq: Record<FormMode, number> };

export const INITIAL_FORM_STATE: FormState = { seq: { c: 0, n: 0 } };

export const formModeOf = (v: unknown): FormMode => (v === "c" ? "c" : "n");

/** 제출한 모드(mode)의 서버 응답(또는 응답 불명 오류)으로 다음 폼 상태를 만든다 */
export function nextFormState(prev: FormState, result: FormResult, mode: FormMode): FormState {
  const ok = Boolean(result.success) && !result.error;
  return { ...result, mode, seq: ok ? { ...prev.seq, [mode]: prev.seq[mode] + 1 } : prev.seq };
}

/** 지금 보이는 폼(currentMode)에 **오류** 문구를 보일지 — 다른 모드에서 제출한 실패 문구는 섞지 않는다(성공 문구는 완료 안내라 모드와 무관하게 보임: 후보 저장 성공 뒤 후보가 비워져 일반 폼이 돼도 안내 유지) */
export const showResultFor = (state: FormState, currentMode: FormMode) => state.mode === undefined || state.mode === currentMode;
