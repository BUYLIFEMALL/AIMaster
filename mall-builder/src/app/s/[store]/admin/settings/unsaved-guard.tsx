"use client";
// 「쇼핑몰 정보」 저장 안 한 변경 감시(2026-11-22, IMPROVEMENTS 개선 후보 — 위 묶음 입력 뒤 아래 묶음 저장을 누르면 위 입력이 사라짐, 주인님이 실제로 겪음).
// Master msg_68a753eed355 v3 계약으로 고침(1f2ef6607 판의 P2: 성공해도 표시가 남고, 「그래도 저장」은 실패해도 표시를 지움).
//  - 켜기: 폼 안 입력·선택이 바뀌면(input·change 캡처) 그 폼 「변경됨」(data-unsaved — 테두리 강조).
//  - 끄기: 그 폼이 보낸 저장 결과(use-save-result 훅의 mall:save-result, bubbles:true)로만. 성공이고 제출 뒤 새 입력이 없을 때,
//    또는 액션 뒤 기본값으로 되돌리는 폼(keepsInput=false)일 때. 실패·throw(결과 없음)면 그대로. 값 비교·주소 변경으로 끄지 않는다.
//  - 다른 폼에 저장 안 한 변경이 있는데 이 폼을 보내면, 보내기 전에 화면 안 확인 상자로 묻는다. 「그래도 저장」은 다음 제출 1회만 통과.
//    폼 안 자체 확인 상자의 「확인」(data-confirm-yes) 제출은 다시 묻지 않는다.
//  - data-unsaved-skip 폼(예: 세금 키 시험)은 감시하지 않는다. 컨테이너 밖 폼의 이벤트는 무시.
//  - 저장 안 한 변경이 있으면 페이지를 떠날 때 브라우저가 경고한다.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { emptyGuard, guardReduce, anyDirty, isDirty, sectionLabel, shouldAsk, type GuardEvent } from "@/lib/unsavedForms";
import { SAVE_RESULT_EVENT, type SaveResultDetail } from "@/lib/use-save-result";

const labelOf = (form: HTMLFormElement) =>
  sectionLabel((form.querySelector("legend") ?? form.closest("fieldset")?.querySelector("legend") ?? form.querySelector("h2, h3"))?.textContent);

export function UnsavedGuard({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const st = useRef(emptyGuard());
  const forms = useRef(new Map<string, HTMLFormElement>());
  const ids = useRef(new WeakMap<HTMLFormElement, string>());
  const seq = useRef(0);
  const [ask, setAsk] = useState<{ id: string; form: HTMLFormElement; submitter: HTMLElement | null; returnFocus: HTMLElement | null; message: string } | null>(null);

  const idOf = (form: HTMLFormElement) => {
    let id = ids.current.get(form);
    if (!id) { seq.current += 1; id = `f${seq.current}`; ids.current.set(form, id); forms.current.set(id, form); }
    return id;
  };
  const alive = (id: string) => forms.current.get(id)?.isConnected === true;
  const apply = (ev: GuardEvent) => {
    st.current = guardReduce(st.current, ev);
    for (const [id, f] of forms.current) {
      if (isDirty(st.current, id)) f.setAttribute("data-unsaved", "1");
      else f.removeAttribute("data-unsaved");
    }
  };

  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const watched = (el: EventTarget | null): HTMLFormElement | null => {
      const t = el as HTMLInputElement | null;
      const form = (t instanceof HTMLFormElement ? t : t?.form ?? (t?.closest?.("form") as HTMLFormElement | null)) ?? null;
      if (!form || !root.contains(form) || form.hasAttribute("data-unsaved-skip")) return null;
      return form;
    };
    const mark = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      if (t?.type === "file") return;
      const form = watched(t);
      if (form) apply({ t: "input", id: idOf(form), label: labelOf(form) });
    };
    const guard = (e: Event) => {
      const form = watched(e.target);
      if (!form) return;
      const id = idOf(form);
      const submitter = (e as SubmitEvent).submitter ?? null;
      const message = shouldAsk(st.current, id, { confirmYes: submitter?.hasAttribute("data-confirm-yes") === true, alive });
      if (message) {
        e.preventDefault();
        e.stopPropagation(); // 캡처 단계에서 멈춰 폼의 보내기 처리(React·결과 훅)가 돌지 않게
        const active = document.activeElement;
        const returnFocus = submitter ?? (active instanceof HTMLElement && form.contains(active) ? active : null);
        setAsk({ id, form, submitter, returnFocus, message });
        return;
      }
      apply({ t: "submit", id });
    };
    const result = (e: Event) => {
      const form = watched(e.target);
      const d = (e as CustomEvent<SaveResultDetail>).detail;
      if (!form || !d || typeof d.ok !== "boolean" || typeof d.keepsInput !== "boolean") return;
      apply({ t: "result", id: idOf(form), ok: d.ok, keepsInput: d.keepsInput });
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (anyDirty(st.current, alive)) { e.preventDefault(); e.returnValue = ""; }
    };
    root.addEventListener("input", mark, true);
    root.addEventListener("change", mark, true);
    root.addEventListener("submit", guard, true);
    root.addEventListener(SAVE_RESULT_EVENT, result);
    window.addEventListener("beforeunload", leave);
    return () => {
      root.removeEventListener("input", mark, true);
      root.removeEventListener("change", mark, true);
      root.removeEventListener("submit", guard, true);
      root.removeEventListener(SAVE_RESULT_EVENT, result);
      window.removeEventListener("beforeunload", leave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cancelAsk() {
    if (ask?.returnFocus?.isConnected) ask.returnFocus.focus();
    setAsk(null);
  }

  function goOn() {
    if (!ask) return;
    const { id, form, submitter } = ask;
    // 브라우저 입력 검사(필수 칸 등)에 걸리면 requestSubmit이 submit 이벤트를 내지 않아 1회용 통과가 소비되지 않고 남는다
    // → 통과를 주기 전에 먼저 검사하고, 실패하면 통과 없이 상자만 닫는다(검사 안내는 브라우저가 칸 옆에 표시). Master msg_fc103f4f237f
    const skipValidation = form.noValidate || (submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement ? submitter.formNoValidate : false);
    if (!skipValidation && !form.reportValidity()) { setAsk(null); return; }
    setAsk(null);
    apply({ t: "allow", id }); // 표시는 지우지 않는다 — 결과가 오면 그때 판정
    if (submitter && form.contains(submitter) && (submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement)) form.requestSubmit(submitter);
    else form.requestSubmit();
  }

  return (
    <div ref={box} className="[&_form[data-unsaved]]:rounded-lg [&_form[data-unsaved]]:outline [&_form[data-unsaved]]:outline-2 [&_form[data-unsaved]]:outline-amber-400" data-unsaved-guard>
      {children}
      {ask && (
        <div role="alertdialog" aria-label="저장하지 않은 변경 확인" aria-live="assertive"
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-gray-800 shadow-lg" data-unsaved-confirm>
          <p>{ask.message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={goOn} className="min-h-11 rounded bg-gray-900 px-4 text-sm text-white" data-unsaved-yes>그래도 이 묶음만 저장</button>
            <button type="button" onClick={cancelAsk} className="min-h-11 rounded border bg-white px-4 text-sm" data-unsaved-no autoFocus>취소(먼저 다른 묶음 저장)</button>
          </div>
        </div>
      )}
    </div>
  );
}
