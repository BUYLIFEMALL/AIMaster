"use client";
// 저장 폼 → 「저장 안 한 변경」 감시(unsaved-guard)로 저장 결과를 알리는 훅(2026-11-22, Master msg_68a753eed355 v3 계약).
// 쓰는 법: const formRef = useSaveResult(state, pending, okByMessage, true); <form ref={formRef} …>
//  - 그 폼이 실제로 보내질 때(submit 이벤트가 폼에 닿을 때) 지금 상태 참조를 기록한다(감시가 확인 상자로 멈춘 제출은 폼에 닿지 않음).
//  - 저장 대기(pending)가 끝난 렌더에서 기록한 상태와 다른 상태가 돌아왔을 때만 「mall:save-result」를 bubbles:true로 보낸다.
//    액션이 throw해 상태가 그대로면 보내지 않는다(감시는 변경 표시를 유지).
//  - keepsInput: 실패 뒤에도 입력이 화면에 남는 폼 true, React 19 <form action>이 기본값으로 되돌리는 폼 false.
import { useEffect, useRef } from "react";
import { isNewResult } from "./unsavedForms";

export const SAVE_RESULT_EVENT = "mall:save-result";
export interface SaveResultDetail { ok: boolean; keepsInput: boolean }

export function useSaveResult<S>(state: S, pending: boolean, isOk: (s: S) => boolean, keepsInput: boolean) {
  const ref = useRef<HTMLFormElement>(null);
  const current = useRef(state);
  const submitted = useRef<{ state: S } | null>(null);
  const wasPending = useRef(pending);

  useEffect(() => { current.current = state; }, [state]);

  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    const onSubmit = () => { submitted.current = { state: current.current }; };
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, []);

  useEffect(() => {
    const was = wasPending.current;
    wasPending.current = pending;
    if (was && !pending) {
      const snap = submitted.current;
      submitted.current = null;
      if (isNewResult(was, pending, snap, state)) {
        const detail: SaveResultDetail = { ok: isOk(state), keepsInput };
        ref.current?.dispatchEvent(new CustomEvent<SaveResultDetail>(SAVE_RESULT_EVENT, { bubbles: true, detail }));
      }
    }
  }, [pending, state, isOk, keepsInput]);

  return ref;
}
