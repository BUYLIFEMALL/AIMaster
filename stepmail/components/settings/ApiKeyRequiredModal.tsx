"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

interface ApiKeyRequiredModalProps {
  missingLabels: string[];
  onClose: () => void;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isElementVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  return el.getClientRects().length > 0;
}

function lockBackground(overlay: HTMLElement | null): () => void {
  if (!overlay) return () => {};
  const locked: HTMLElement[] = [];
  let current: HTMLElement | null = overlay;
  while (current && current !== document.body) {
    const parent: HTMLElement | null = current.parentElement;
    if (!parent) break;
    for (const child of Array.from(parent.children)) {
      if (child === current || !(child instanceof HTMLElement)) continue;
      const count = Number(child.dataset.a11yModalInertCount || "0");
      if (count === 0) {
        child.dataset.a11yPrevInert = child.hasAttribute("inert") ? "1" : "0";
        child.dataset.a11yPrevAriaHidden = child.getAttribute("aria-hidden") ?? "__none__";
        child.inert = true;
        child.setAttribute("inert", "");
        child.setAttribute("aria-hidden", "true");
      }
      child.dataset.a11yModalInertCount = String(count + 1);
      locked.push(child);
    }
    current = parent;
  }
  return () => {
    for (const child of locked) {
      const next = Number(child.dataset.a11yModalInertCount || "1") - 1;
      if (next <= 0) {
        const hadInert = child.dataset.a11yPrevInert === "1";
        child.inert = hadInert;
        if (!hadInert) child.removeAttribute("inert");
        const prevAria = child.dataset.a11yPrevAriaHidden;
        if (!prevAria || prevAria === "__none__") {
          child.removeAttribute("aria-hidden");
        } else {
          child.setAttribute("aria-hidden", prevAria);
        }
        delete child.dataset.a11yModalInertCount;
        delete child.dataset.a11yPrevInert;
        delete child.dataset.a11yPrevAriaHidden;
      } else {
        child.dataset.a11yModalInertCount = String(next);
      }
    }
  };
}

// 관리자 공용 키로 폴백하지 않기로 했으므로, 본인 키가 없는 상태로 생성을 시도하면
// 조용히 막지 않고 이 팝업으로 분명하게 안내한다.
export function ApiKeyRequiredModal({ missingLabels, onClose }: ApiKeyRequiredModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const unlockBackground = lockBackground(overlayRef.current);
    const focusables = () =>
      Array.from(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(isElementVisible);
    (focusables()[0] ?? dialog)?.focus();

    const onFocusIn = (e: FocusEvent) => {
      if (!dialog) return;
      const target = e.target instanceof Node ? e.target : null;
      if (target && !dialog.contains(target)) {
        e.stopImmediatePropagation();
        (focusables()[0] ?? dialog).focus();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (!dialog) return;
      const target = e.target instanceof Node ? e.target : null;
      const active = document.activeElement;
      if ((e.key === "Enter" || e.key === " ") && ((target && !dialog.contains(target)) || (active && !dialog.contains(active)))) {
        e.preventDefault();
        e.stopPropagation();
        (focusables()[0] ?? dialog).focus();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      if (!dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("keydown", onKeyDown, true);
      unlockBackground();
      if (isElementVisible(prev)) prev.focus();
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-key-modal-title"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="api-key-modal-title" className="mb-2 text-lg font-bold text-gray-800">🔑 API 키 등록이 필요합니다</h2>
        <p className="mb-4 text-sm text-gray-600">
          이 기능을 쓰려면 본인의{" "}
          <span className="font-semibold text-gray-900">{missingLabels.join(", ")}</span> API 키를
          먼저 등록해야 합니다. 다른 사용자의 API 키는 공유되지 않으며, 각자 본인 키로만 이용할 수
          있습니다.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center px-4 py-2 rounded-lg text-sm text-gray-500 hover:text-gray-700"
          >
            닫기
          </button>
          <Link
            href="/settings"
            className="inline-flex min-h-11 items-center px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
          >
            설정하러 가기
          </Link>
        </div>
      </div>
    </div>
  );
}
