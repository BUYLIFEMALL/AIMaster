"use client";
import { useEffect } from "react";

/** 문서 본문의 접기·펼치기와 코드 복사 버튼을 동작하게 한다. */
export function DocsEnhancer() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const t = e.target as HTMLElement;
      const trig = t.closest(".hb-acc__trigger") as HTMLElement | null;
      if (trig) {
        const open = trig.getAttribute("aria-expanded") === "true";
        trig.setAttribute("aria-expanded", String(!open));
        trig.closest(".hb-acc")?.classList.toggle("is-open", !open);
        return;
      }
      const copy = t.closest(".hb-code__copy") as HTMLElement | null;
      if (copy) {
        const code = copy.closest(".hb-code")?.querySelector("pre")?.textContent ?? "";
        navigator.clipboard?.writeText(code).then(() => { copy.dataset.done = "1"; setTimeout(() => delete copy.dataset.done, 1500); });
      }
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
