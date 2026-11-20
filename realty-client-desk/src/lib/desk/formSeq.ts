// 2026-11-20(Mac 검수 msg_85cf368c99b2 반영): 매물 등록 폼 초기화 규칙 — 순수 함수(시험에서 그대로 실행).
// 폼은 seq를 key로 쓴다. **성공 응답 때마다** seq가 1씩 늘어 새 폼(초기화)이 되고,
// 실패·응답 불명은 seq를 그대로 두어 회원이 입력한 값을 남긴다.
// (예전 key = success 문구: 성공 다음 실패에서 문구가 사라져 key가 바뀌어 입력 손실, 연속 성공은 문구가 같아 초기화 누락)

export type FormResult = { error?: string; success?: string };
export type FormState = FormResult & { seq: number };

export const INITIAL_FORM_STATE: FormState = { seq: 0 };

/** 서버 응답(또는 응답 불명 오류)을 받아 다음 폼 상태를 만든다 */
export function nextFormState(prev: FormState, result: FormResult): FormState {
  const ok = Boolean(result.success) && !result.error;
  return { ...result, seq: ok ? prev.seq + 1 : prev.seq };
}
