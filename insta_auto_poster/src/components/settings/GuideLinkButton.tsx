"use client";

import Link from "next/link";
import { useSettingsManual } from "@/components/settings/SettingsManualShell";

/**
 * 설정 화면 우측 매뉴얼 패널(SettingsManualShell)이 있으면 우측 탭을 전환하고,
 * 그 외에는 같은 앱의 `/guide?tab=...` 매뉴얼 페이지 해당 탭으로 바로 이동한다(팝업 없음).
 */
export function GuideLinkButton({ guideId, label }: { guideId: string; label: string }) {
  const manual = useSettingsManual();
  const isActive = manual?.activeGuideId === guideId;

  const className = `inline-flex min-h-11 items-center rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
    isActive
      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
      : "border-[#262c3d] bg-[#0d0f17] text-slate-200 hover:border-slate-500 hover:bg-[#1b2030]"
  }`;

  if (manual) {
    return (
      <button type="button" onClick={() => manual.selectGuide(guideId)} className={className}>
        📄 {label}
      </button>
    );
  }

  return (
    <Link href={`/guide?tab=${encodeURIComponent(guideId)}#platform-manual-tabs`} className={className}>
      📄 {label}
    </Link>
  );
}
