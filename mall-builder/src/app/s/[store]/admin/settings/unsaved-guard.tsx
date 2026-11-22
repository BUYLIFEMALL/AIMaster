"use client";
// 「쇼핑몰 정보」 저장 안 한 변경 감시(2026-11-22, IMPROVEMENTS 개선 후보 — 위 묶음 입력 뒤 아래 묶음 저장을 누르면 위 입력이 사라짐, 주인님이 실제로 겪음).
// 화면의 각 저장 폼을 고치지 않고 감싸서 동작한다:
//  - 폼 안 입력이 바뀌면 그 폼을 「변경됨」으로 표시(data-unsaved — 테두리 강조, 묶음 이름 옆 안내는 CSS).
//  - 다른 폼에 저장 안 한 변경이 있는데 이 폼을 보내면, 보내기 전에 화면 안 확인 상자로 묻는다(브라우저 확인 창 대신 — inline-confirm과 같은 이유).
//    「그래도 저장」이면 같은 단추로 다시 보낸다(그 폼 안의 기존 확인 상자는 그대로 동작).
//  - 저장 안 한 변경이 있으면 페이지를 떠날 때 브라우저가 경고한다.
//  - 화면 주소가 바뀌면(저장 뒤 결과 표시 포함) 표시를 모두 지운다 — 서버가 새 값으로 다시 그린 화면이라서.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { sectionLabel, unsavedOthersMessage } from "@/lib/unsavedForms";

const labelOf = (form: HTMLFormElement) =>
  sectionLabel((form.querySelector("legend") ?? form.closest("fieldset")?.querySelector("legend") ?? form.querySelector("h2, h3"))?.textContent);

export function UnsavedGuard({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const dirty = useRef(new Set<HTMLFormElement>());
  const allowed = useRef(new WeakSet<HTMLFormElement>());
  const [ask, setAsk] = useState<{ form: HTMLFormElement; submitter: HTMLElement | null; message: string } | null>(null);
  const pathname = usePathname();
  const search = useSearchParams();

  // 주소가 바뀌면 표시 초기화
  useEffect(() => {
    for (const f of dirty.current) f.removeAttribute("data-unsaved");
    dirty.current.clear();
    allowed.current = new WeakSet();
    setAsk(null);
  }, [pathname, search]);

  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const mark = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      const form = t?.form ?? (t?.closest?.("form") as HTMLFormElement | null);
      if (!form || !root.contains(form) || t?.type === "file") return;
      dirty.current.add(form);
      form.setAttribute("data-unsaved", "1");
    };
    const guard = (e: Event) => {
      const form = e.target as HTMLFormElement;
      if (!(form instanceof HTMLFormElement) || allowed.current.has(form)) return;
      const others = [...dirty.current].filter((f) => f !== form && f.isConnected);
      const message = unsavedOthersMessage(others.map(labelOf));
      if (!message) return;
      e.preventDefault();
      e.stopPropagation(); // 캡처 단계에서 멈춰 React 쪽 보내기 처리가 돌지 않게
      setAsk({ form, submitter: (e as SubmitEvent).submitter ?? null, message });
    };
    const leave = (e: BeforeUnloadEvent) => {
      if ([...dirty.current].some((f) => f.isConnected)) { e.preventDefault(); e.returnValue = ""; }
    };
    root.addEventListener("input", mark, true);
    root.addEventListener("change", mark, true);
    root.addEventListener("submit", guard, true);
    window.addEventListener("beforeunload", leave);
    return () => {
      root.removeEventListener("input", mark, true);
      root.removeEventListener("change", mark, true);
      root.removeEventListener("submit", guard, true);
      window.removeEventListener("beforeunload", leave);
    };
  }, []);

  function goOn() {
    if (!ask) return;
    const { form, submitter } = ask;
    setAsk(null);
    allowed.current.add(form);
    dirty.current.delete(form);
    form.removeAttribute("data-unsaved");
    if (submitter && submitter.getAttribute("form") === null && form.contains(submitter)) form.requestSubmit(submitter as HTMLButtonElement);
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
            <button type="button" onClick={() => setAsk(null)} className="min-h-11 rounded border bg-white px-4 text-sm" data-unsaved-no autoFocus>취소(먼저 다른 묶음 저장)</button>
          </div>
        </div>
      )}
    </div>
  );
}
