"use client";

import { useEffect, useRef, useState } from "react";
import { X, Key, Shield, ExternalLink, Check, AlertCircle } from "lucide-react";
import { ProviderKeys } from "@/lib/compatibleChat/ProviderKeys";

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  maskedKey?: string | null;
  onSaveKey: (key: string) => Promise<boolean>;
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

export function ApiKeyModal({
  isOpen,
  onClose,
  maskedKey,
  onSaveKey,
}: ApiKeyModalProps) {
  const [inputKey, setInputKey] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputKey.trim()) {
      setMessage({ type: "error", text: "API 키를 입력해주세요." });
      return;
    }

    setIsSaving(true);
    setMessage(null);

    const success = await onSaveKey(inputKey.trim());
    setIsSaving(false);

    if (success) {
      setMessage({ type: "success", text: "Gemini API 키가 성공적으로 저장되었습니다." });
      setInputKey("");
      setTimeout(() => {
        onCloseRef.current();
        setMessage(null);
      }, 1200);
    } else {
      setMessage({ type: "error", text: "키 저장 중 오류가 발생했습니다. 다시 시도해주세요." });
    }
  };

  return (
    <div ref={overlayRef} onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="apikey-modal-title" onClick={(e) => e.stopPropagation()} className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl outline-none">
        {/* 모달 헤더 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h3 id="apikey-modal-title" className="font-bold text-slate-900 text-sm md:text-base">
                API키등록·플랫폼연동
              </h3>
              <p className="text-[11px] text-slate-500">본인 계정의 키로 독립 운영됩니다</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 모달 본문 */}
        <div className="p-6 space-y-5">
          <p className="text-xs text-slate-500">Gemini는 프롬프트 설계·AI 자동 채우기에 사용합니다. 템플릿 실행은 아래 추가 AI도 선택할 수 있습니다.</p>
          {/* 현재 등록 상태 */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-2 h-2 rounded-full ${
                  maskedKey ? "bg-emerald-500 ring-4 ring-emerald-100" : "bg-slate-300"
                }`}
              />
              <div>
                <p className="text-xs font-semibold text-slate-700">현재 연동 상태</p>
                <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                  {maskedKey ? maskedKey : "등록된 API 키 없음"}
                </p>
              </div>
            </div>
            {maskedKey && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                연동됨
              </span>
            )}
          </div>

          {/* 입력 폼 */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="gemini-api-key" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Google Gemini API Key 등록 / 변경
              </label>
              <input
                id="gemini-api-key"
                type="password"
                placeholder="AIzaSy..."
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-violet-500 focus:border-transparent text-sm font-mono text-slate-800 placeholder:text-slate-400"
              />
            </div>

            {message && (
              <div
                role="alert"
                aria-live="polite"
                className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                  message.type === "success"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {message.type === "success" ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{message.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 active:bg-violet-800 text-white font-semibold text-sm transition-colors shadow-sm disabled:opacity-50"
            >
              {isSaving ? "저장 중..." : "API 키 저장 및 연동하기"}
            </button>
          </form>

          {/* 안내 및 외부 링크 */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="flex items-start gap-2 text-[11px] text-slate-500">
              <Shield className="w-3.5 h-3.5 text-violet-500 shrink-0 mt-0.5" />
              <p>
                등록한 키는 회원 본인에게 연결해 저장하고, 같은 키를 쓰는 AIMaster 프로그램에서 함께 사용합니다. 화면에는 마스킹한 등록 상태만 표시합니다.
              </p>
            </div>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-600 hover:text-violet-700 hover:underline pt-1"
            >
              <span>Google AI Studio에서 무료 API 키 발급받기</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <ProviderKeys />
        </div>
      </div>
    </div>
  );
}
