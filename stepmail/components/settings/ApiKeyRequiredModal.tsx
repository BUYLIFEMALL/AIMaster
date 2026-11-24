"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

interface ApiKeyRequiredModalProps {
  missingLabels: string[];
  onClose: () => void;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// 관리자 공용 키로 폴백하지 않기로 했으므로, 본인 키가 없는 상태로 생성을 시도하면
// 조용히 막지 않고 이 팝업으로 분명하게 안내한다.
export function ApiKeyRequiredModal({ missingLabels, onClose }: ApiKeyRequiredModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusables = () => Array.from(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    (focusables()[0] ?? dialog)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialog) return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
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
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (prev && prev.isConnected) prev.focus();
    };
  }, [onClose]);

  return (
    <div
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
