"use client";

// 체험 사이트 「외부 접속 허용」 스위치 패널 (Claude-dev CC-REF-01, 2026-12-13, 플랜 3-5절·결정 6 가-1)
// 켜 둔 동안: 로그인 회원(정지 계정 제외)이 사용권한 받은 회원과 같은 체험 화면(읽기 전용·합성 자료)을 본다.
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  PUBLIC_SWITCH_DEFAULT_HOURS, PUBLIC_SWITCH_HOURS, PUBLIC_SWITCH_SITES, publicSwitchHoursLabel, type PublicSwitchSlug,
} from "@/lib/references/publicSwitchRules";
import type { PublicSwitchLog, PublicSwitchState } from "@/lib/references/publicSwitch";
import { savePublicSwitch } from "./actions";

const field = "min-h-10 rounded-lg border border-white/15 bg-dark px-3 text-sm text-white focus:border-gold focus:outline-none";
const button = "inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-gold disabled:opacity-40";
const when = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const nameOf = (slug: string) => PUBLIC_SWITCH_SITES.find((site) => site.slug === slug)?.name ?? slug;

export default function PublicSwitchPanel({ sites, logs }: { sites: PublicSwitchState[]; logs: PublicSwitchLog[] }) {
  const router = useRouter();
  const [hours, setHours] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<PublicSwitchSlug | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function save(slug: PublicSwitchSlug, value: number | null) {
    setBusy(slug);
    setMessage(null);
    const result = await savePublicSwitch(slug, value);
    setBusy(null);
    if (!result.ok) { setMessage(result.message); return; }
    setMessage(value === null ? `${nameOf(slug)} 외부 접속을 껐습니다.` : `${nameOf(slug)} 외부 접속을 켰습니다(${when(result.expiresAt!)}까지).`);
    router.refresh();
  }

  return (
    <section aria-labelledby="public-switch-title" className="rounded-xl border border-white/10 bg-white/[0.02]">
      <header className="border-b border-white/10 px-5 py-4">
        <h2 id="public-switch-title" className="text-lg font-bold text-white">체험 사이트 외부 접속 허용</h2>
        <p className="mt-1 text-sm text-gray-400">
          켜 둔 동안 사용권한이 없는 로그인 회원도 체험 사이트를 볼 수 있습니다(정지 계정 제외). 권한 받은 회원과 같은 화면이며 읽기 전용·합성 자료만 보입니다. 정한 시간이 지나면 자동으로 닫힙니다.
        </p>
      </header>
      <ul className="divide-y divide-white/5">
        {sites.map((site) => {
          const chosen = hours[site.slug] ?? PUBLIC_SWITCH_DEFAULT_HOURS;
          return (
            <li key={site.slug} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-[10rem] flex-1">
                <p className="text-sm font-semibold text-white">{site.name}</p>
                <p className={site.open ? "text-xs text-emerald-300" : "text-xs text-gray-400"}>
                  {site.open && site.expiresAt ? `공개 중 · ${when(site.expiresAt)}에 자동으로 닫힘` : "닫힘(권한 받은 회원만)"}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-300">
                자동 꺼짐
                <select className={field} value={chosen} disabled={busy !== null}
                  onChange={(event) => setHours({ ...hours, [site.slug]: Number(event.target.value) })}>
                  {PUBLIC_SWITCH_HOURS.map((value) => <option key={value} value={value}>{publicSwitchHoursLabel(value)} 뒤</option>)}
                </select>
              </label>
              <button type="button" disabled={busy !== null} onClick={() => save(site.slug, chosen)}
                className={`${button} border-gold/50 text-gold-light hover:bg-gold/10`}>
                {site.open ? "시간 다시 정하기" : "켜기"}
              </button>
              <button type="button" disabled={busy !== null || !site.open} onClick={() => save(site.slug, null)}
                className={`${button} border-white/15 text-white hover:border-red-400/60`}>
                끄기
              </button>
            </li>
          );
        })}
      </ul>
      {message && <p role="status" className="border-t border-white/10 px-5 py-3 text-sm text-gray-200">{message}</p>}
      <div className="border-t border-white/10 px-5 py-4">
        <h3 className="text-sm font-semibold text-white">켠·끈 기록(최근 10건, 1년 보관)</h3>
        {logs.length === 0
          ? <p className="mt-2 text-sm text-gray-400">기록이 없습니다.</p>
          : <ul className="mt-2 space-y-1 text-sm text-gray-300">
              {logs.map((log, index) => (
                <li key={`${log.createdAt}-${index}`}>
                  {when(log.createdAt)} · {nameOf(log.slug)} · {log.action === "on" ? `켬(${log.expiresAt ? when(log.expiresAt) : "-"}까지)` : "끔"}
                </li>
              ))}
            </ul>}
      </div>
    </section>
  );
}
