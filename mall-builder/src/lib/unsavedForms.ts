// 여러 저장 묶음이 한 화면에 있을 때 「저장 안 한 변경」 판단(2026-11-22, IMPROVEMENTS 「쇼핑몰 정보 저장 단추」 개선 후보).
// 순수 함수(감시 부품 unsaved-guard.tsx·결과 훅 use-save-result.ts와 시험 공용). Master msg_68a753eed355 v3 계약:
//  - 「변경됨」은 입력 이벤트로 켜고, 그 폼의 저장 결과(각 폼 React 상태)로만 끈다. 값 비교·주소 변경으로 끄지 않는다.
//  - 결과는 제출 때 기록한 상태와 다른 상태가 돌아왔을 때만 결과로 본다(throw로 상태가 그대로면 결과 없음 = 변경 유지).
//  - 세대번호: 제출 뒤 새 입력이 있으면 성공 결과로도 지우지 않는다.

/** 묶음 이름 정리: 공백 접기, 빈 값은 「이름 없는 묶음」, 40자까지 */
export function sectionLabel(raw: string | null | undefined): string {
  const s = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!s) return "이름 없는 묶음";
  return s.length > 40 ? `${s.slice(0, 40)}…` : s;
}

/** 지금 저장하려는 묶음 말고 저장 안 한 묶음이 있으면 확인 문구, 없으면 null. 같은 이름은 한 번만, 최대 5개 + 「외 N개」 */
export function unsavedOthersMessage(otherLabels: readonly string[]): string | null {
  const uniq = [...new Set(otherLabels.map(sectionLabel))];
  if (uniq.length === 0) return null;
  const shown = uniq.slice(0, 5).map((l) => `「${l}」`).join(", ");
  const more = uniq.length > 5 ? ` 외 ${uniq.length - 5}개` : "";
  return `저장하지 않은 변경이 있습니다: ${shown}${more}. 이 묶음만 저장하면 그 변경은 사라집니다. 그래도 이 묶음만 저장할까요?`;
}

// ── 감시 상태기계
export interface FormEntry { label: string; gen: number; submittedGen: number | null; dirty: boolean }
export interface GuardState { forms: Readonly<Record<string, FormEntry>>; bypass: string | null }
export type GuardEvent =
  | { t: "input"; id: string; label: string }          // 그 폼 안 입력·선택이 바뀜
  | { t: "allow"; id: string }                         // 확인 상자에서 「그래도 저장」 — 다음 제출 1회만 통과
  | { t: "submit"; id: string }                        // 감시를 통과해 실제로 보내짐
  | { t: "result"; id: string; ok: boolean; keepsInput: boolean }; // 그 폼의 저장 결과(새 상태가 돌아옴)

export const emptyGuard = (): GuardState => ({ forms: {}, bypass: null });

export function guardReduce(s: GuardState, ev: GuardEvent): GuardState {
  const cur = s.forms[ev.id];
  switch (ev.t) {
    case "input": {
      const f = cur ?? { label: ev.label, gen: 0, submittedGen: null, dirty: false };
      // 새 입력이 생기면 아직 쓰이지 않은 1회용 통과는 버린다(제출이 일어나지 않아 남은 통과로 다음 확인을 건너뛰지 않게 — Master msg_fc103f4f237f)
      return { ...s, bypass: null, forms: { ...s.forms, [ev.id]: { ...f, label: sectionLabel(ev.label), gen: f.gen + 1, dirty: true } } };
    }
    case "allow":
      return { ...s, bypass: ev.id };
    case "submit": {
      const bypass = s.bypass === ev.id ? null : s.bypass; // 1회용 통과는 제출 때 소비
      if (!cur) return { ...s, bypass };
      return { ...s, bypass, forms: { ...s.forms, [ev.id]: { ...cur, submittedGen: cur.gen } } };
    }
    case "result": {
      if (!cur) return s;
      // 액션 뒤 폼을 초기화하는 폼: 화면 값이 저장값으로 돌아가므로(제출 뒤 입력 포함) 성공·실패 모두 깨끗
      // 입력을 유지하는 폼: 성공이고 제출 뒤 새 입력이 없을 때만 깨끗, 실패면 그대로
      const clean = !ev.keepsInput || (ev.ok && cur.submittedGen !== null && cur.gen === cur.submittedGen);
      return { ...s, forms: { ...s.forms, [ev.id]: { ...cur, submittedGen: null, dirty: clean ? false : cur.dirty } } };
    }
  }
}

export const isDirty = (s: GuardState, id: string) => s.forms[id]?.dirty === true;
export const anyDirty = (s: GuardState, alive: (id: string) => boolean = () => true) =>
  Object.entries(s.forms).some(([id, f]) => f.dirty && alive(id));

/** 이 폼을 보내기 전에 물어야 하면 문구, 아니면 null. 1회용 통과·폼 안 자체 확인 상자의 「확인」(confirmYes)은 묻지 않음 */
export function shouldAsk(s: GuardState, id: string, o: { confirmYes?: boolean; alive?: (id: string) => boolean } = {}): string | null {
  if (s.bypass === id || o.confirmYes) return null;
  const alive = o.alive ?? (() => true);
  return unsavedOthersMessage(Object.entries(s.forms).filter(([k, f]) => k !== id && f.dirty && alive(k)).map(([, f]) => f.label));
}

// ── 저장 결과 판정(훅 공용)
/** 저장 대기가 끝난 렌더에서, 제출 때 기록한 상태와 다른 상태가 돌아왔을 때만 결과로 본다(throw로 상태가 그대로면 false) */
export function isNewResult<S>(wasPending: boolean, pending: boolean, submitted: { state: S } | null, state: S): boolean {
  return wasPending && !pending && submitted !== null && !Object.is(submitted.state, state);
}
/** {error, message} 모양 폼의 성공: 오류 없음 + 안내 문구 있음 */
export const okByMessage = (s: { error: unknown; message: unknown }) => s.error === null && typeof s.message === "string" && s.message !== "";
