"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, KeyRound, RefreshCw, ShieldAlert } from "lucide-react";
import {
  getThreadsTokenStatus,
  summarizeAccountsTokenStatus,
  type AccountTokenInput,
  type TokenHealthLevel,
} from "@/threads-content-ops/lib/tokenStatus";

const BADGE_CLASS: Record<TokenHealthLevel, string> = {
  expired: "border-rose-300 bg-rose-100 text-rose-900",
  critical: "border-orange-300 bg-orange-100 text-orange-900",
  warning: "border-amber-300 bg-amber-100 text-amber-900",
  healthy: "border-emerald-200 bg-emerald-50 text-emerald-800",
  unknown: "border-neutral-300 bg-neutral-100 text-neutral-700",
};

const DARK_BADGE_CLASS: Record<TokenHealthLevel, string> = {
  expired: "border-rose-400/50 bg-rose-500/20 text-rose-200",
  critical: "border-orange-400/50 bg-orange-500/20 text-orange-200",
  warning: "border-amber-400/50 bg-amber-500/20 text-amber-200",
  healthy: "border-emerald-400/40 bg-emerald-500/20 text-emerald-200",
  unknown: "border-neutral-600 bg-neutral-800 text-neutral-300",
};

export function TokenStatusBadge({
  tokenExpiresAt,
  variant = "light",
}: {
  tokenExpiresAt: string | null | undefined;
  variant?: "light" | "dark";
}) {
  const status = getThreadsTokenStatus(tokenExpiresAt);
  const tone = variant === "dark" ? DARK_BADGE_CLASS[status.level] : BADGE_CLASS[status.level];
  return (
    <span
      title={status.detailLabel}
      aria-label={`토큰 상태: ${status.badgeLabel}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${tone}`}
    >
      {status.level === "expired" || status.level === "critical" ? (
        <ShieldAlert size={12} aria-hidden="true" />
      ) : status.level === "warning" ? (
        <AlertTriangle size={12} aria-hidden="true" />
      ) : status.level === "healthy" ? (
        <CheckCircle2 size={12} aria-hidden="true" />
      ) : (
        <KeyRound size={12} aria-hidden="true" />
      )}
      {status.badgeLabel}
    </span>
  );
}

export function TokenRenewalGuidePanel({
  accounts,
  compact = false,
}: {
  accounts: AccountTokenInput[];
  compact?: boolean;
}) {
  const [guideOpen, setGuideOpen] = useState(false);

  if (!accounts.length) return null;

  const summary = summarizeAccountsTokenStatus(accounts);
  const urgent = summary.mostUrgent;
  if (!urgent) return null;

  const needsAction = summary.needsAttentionCount > 0;
  const isDanger = summary.expiredCount > 0 || summary.criticalCount > 0;

  if (!needsAction && compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
        <div className="flex flex-wrap items-center gap-2">
          <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
          <span className="font-bold">@{urgent.account.username ?? "Threads 계정"}</span>
          <span>{urgent.status.detailLabel}</span>
        </div>
        <Link
          href="/threads-content-ops?tab=settings"
          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 font-bold text-emerald-800 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
        >
          <RefreshCw size={12} aria-hidden="true" />연동 설정
        </Link>
      </div>
    );
  }

  const boxTone = !needsAction
    ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
    : isDanger
      ? "border-rose-300 bg-rose-50 text-rose-950"
      : "border-amber-300 bg-amber-50 text-amber-950";

  const iconTone = !needsAction
    ? "text-emerald-600"
    : isDanger
      ? "text-rose-600"
      : "text-amber-600";

  return (
    <section
      aria-label="Threads 계정 토큰 만료 알림 및 갱신 가이드"
      role={needsAction ? "alert" : "status"}
      className={`rounded-2xl border p-4 shadow-sm ${boxTone}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {!needsAction ? (
            <CheckCircle2 size={18} className={`mt-0.5 shrink-0 ${iconTone}`} />
          ) : (
            <ShieldAlert size={18} className={`mt-0.5 shrink-0 ${iconTone}`} />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-extrabold">
                {!needsAction
                  ? `연결된 Threads 계정 ${summary.total}개 토큰 정상`
                  : summary.expiredCount > 0
                    ? `토큰이 만료된 계정이 ${summary.expiredCount}개 있습니다`
                    : `토큰 만료 임박 계정이 ${summary.needsAttentionCount}개 있습니다`}
              </p>
              <TokenStatusBadge tokenExpiresAt={urgent.account.token_expires_at} />
            </div>
            <p className="mt-1 text-xs leading-relaxed opacity-90">
              @{urgent.account.username ?? "Threads 계정"} · {urgent.status.detailLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={guideOpen}
            aria-controls="token-renewal-guide-steps"
            onClick={() => setGuideOpen((prev) => !prev)}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-current/25 bg-white/80 px-3 text-xs font-bold hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            갱신 가이드 {guideOpen ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </button>
          <Link
            href="/threads-content-ops?tab=settings"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 text-xs font-bold text-white hover:bg-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            <RefreshCw size={13} />
            원클릭 재연결 이동
          </Link>
        </div>
      </div>

      {guideOpen && (
        <ol id="token-renewal-guide-steps" className="mt-3 grid gap-2 rounded-xl border border-black/10 bg-white/90 p-3.5 text-xs text-neutral-800 sm:grid-cols-3">
          <li className="rounded-lg border border-neutral-200 bg-neutral-50 p-2.5">
            <p className="font-extrabold text-neutral-900">1. 연동 설정 열기</p>
            <p className="mt-1 leading-relaxed text-neutral-600">
              오른쪽 「원클릭 재연결 이동」 버튼을 눌러 API키등록·플랫폼연동 화면으로 이동합니다.
            </p>
          </li>
          <li className="rounded-lg border border-neutral-200 bg-neutral-50 p-2.5">
            <p className="font-extrabold text-neutral-900">2. Threads 계정 재승인</p>
            <p className="mt-1 leading-relaxed text-neutral-600">
              Threads 연동 영역의 「Threads 계정 연결」 버튼을 눌러 본인 계정으로 로그인·권한을 다시 승인합니다.
            </p>
          </li>
          <li className="rounded-lg border border-neutral-200 bg-neutral-50 p-2.5">
            <p className="font-extrabold text-neutral-900">3. 60일 토큰 자동 갱신</p>
            <p className="mt-1 leading-relaxed text-neutral-600">
              재승인이 끝나면 새 60일 장기 토큰이 자동 저장되어 예약 발행이 끊김 없이 이어집니다.
            </p>
          </li>
        </ol>
      )}
    </section>
  );
}
