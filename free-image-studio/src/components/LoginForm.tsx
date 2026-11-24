"use client";

import { useActionState, useState } from "react";

type State = { error?: string };

export function LoginForm({
  action,
  mainSiteUrl = "https://www.buylife.xyz",
}: {
  action: (state: State, form: FormData) => Promise<State>;
  mainSiteUrl?: string;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const [mode, setMode] = useState<"login" | "signup">("login");

  return (
    <div>
      {/* 2탭 세그먼트 토글 (로그인 / 회원가입) */}
      <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1">
        <button
          type="button"
          aria-pressed={mode === "login"}
          onClick={() => setMode("login")}
          className={`min-h-11 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            mode === "login"
              ? "bg-[var(--accent)] text-[#07111f] shadow-sm"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          로그인
        </button>
        <button
          type="button"
          aria-pressed={mode === "signup"}
          onClick={() => setMode("signup")}
          className={`min-h-11 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            mode === "signup"
              ? "bg-[var(--accent)] text-[#07111f] shadow-sm"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          회원가입
        </button>
      </div>

      {mode === "signup" ? (
        <div className="space-y-4 text-center">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 text-xs leading-relaxed text-[var(--muted)]">
            이 프로그램은 <strong className="text-[var(--ink)]">AIMaster 통합 계정</strong>을 그대로 사용합니다.
            <br />
            AIMaster에서 회원가입 후 바로 로그인해 이용할 수 있습니다.
          </div>
          <a
            href={`${mainSiteUrl}/register`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-extrabold text-[#07111f] no-underline shadow-sm transition-colors hover:bg-[#3b82f6]"
          >
            AIMaster 회원가입 하러가기 →
          </a>
        </div>
      ) : (
        <form action={submit} className="space-y-4 text-left">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-bold text-[var(--ink)]">
              이메일 주소
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={pending}
              placeholder="buylife@example.com"
              className="w-full min-h-11 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 transition-colors focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-bold text-[var(--ink)]">
                비밀번호
              </label>
              <a
                href={`${mainSiteUrl}/forgot-password`}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
              >
                비밀번호 찾기
              </a>
            </div>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={pending}
              placeholder="••••••••"
              className="w-full min-h-11 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]/70 transition-colors focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
            />
          </div>

          {state.error && (
            <p
              role="alert"
              aria-live="polite"
              className="m-0 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs font-semibold text-rose-200"
            >
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-extrabold text-[#07111f] shadow-md shadow-blue-500/20 transition-all hover:bg-[#3b82f6] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending && (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-[#07111f] border-t-transparent"
              />
            )}
            <span>{pending ? "로그인 확인 중…" : "로그인"}</span>
          </button>
        </form>
      )}

      {/* 하단 1행 약관 */}
      <p className="mt-6 text-center text-[11px] text-[var(--muted)]">
        계속 진행하면{" "}
        <a href={`${mainSiteUrl}/terms`} target="_blank" rel="noreferrer" className="font-semibold text-[var(--ink)]/85 hover:underline">
          이용약관
        </a>{" "}
        및{" "}
        <a href={`${mainSiteUrl}/privacy`} target="_blank" rel="noreferrer" className="font-semibold text-[var(--ink)]/85 hover:underline">
          개인정보 처리방침
        </a>
        에 동의합니다.
      </p>
    </div>
  );
}
