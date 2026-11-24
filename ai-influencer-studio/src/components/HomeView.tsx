"use client";

// 홈 — v1.36(2026-11-24) AI 무료음악 자동화 홈(free-music-studio/src/app/(dashboard)/home/page.tsx)과 같은 구성:
// 히어로 카드 → 내 페르소나 카드 3열 → 최근 화보 2열. 데이터는 이미 불러 둔 갤러리 기록만 쓴다(새 API 없음).
import { Images, Play, Plus, Sparkles, UserRound } from "lucide-react";
import type { HistoryItem } from "@/types/influencer";
import type { SidebarPersona } from "./Sidebar";

type Props = {
  items: HistoryItem[];
  personas: SidebarPersona[];
  /** 자료함 목록 읽기 상태 — 읽는 중·실패를 「페르소나 없음」과 구분 */
  personasState?: "loading" | "error" | "ok";
  onCreate: () => void;
  onOpenGallery: () => void;
  onOpenPersona: (id: string) => void;
  onOpenLibrary: () => void;
  onContinue: (item: HistoryItem) => void;
};

const card = "rounded-2xl border border-slate-800 bg-[#0a0f1d] p-4";
export const HOME_RECENT_LIMIT = 8;

/** 최근 화보: 갤러리 목록과 같은 순서(최신이 맨 앞)에서 앞쪽 몇 장. timestamp는 이미 보기 좋은 글자라 다시 날짜로 바꾸지 않는다 */
export function recentItems(items: readonly HistoryItem[], limit = HOME_RECENT_LIMIT): HistoryItem[] {
  return items.slice(0, limit);
}

export function HomeView({ items, personas, personasState = "ok", onCreate, onOpenGallery, onOpenPersona, onOpenLibrary, onContinue }: Props) {
  const recent = recentItems(items);
  return (
    <main data-home className="min-w-0 flex-1 overflow-y-auto bg-[#060911]">
      <div className="mx-auto max-w-6xl p-4 pb-24 sm:p-6 md:p-8 space-y-6">
        <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-[#0a0f1d] via-[#0b1a18] to-[#070b14] p-6 shadow-xl">
          <p className="text-[11px] font-bold tracking-wide text-emerald-300">HOME</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-100">✨ 나만의 인플루언서가 시작되는 곳</h1>
          <p className="mt-1 text-xs text-slate-400 break-keep">페르소나별로 화보를 모아 보고, 최근에 만든 화보를 바로 이어서 다듬어 보세요. 새 화보는 「01 외형 스타일링」부터 시작합니다.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={onCreate} data-home-create className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:brightness-110 cursor-pointer">
              <Sparkles className="h-4 w-4" /> 새 화보 만들기
            </button>
            <button type="button" onClick={onOpenGallery} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-900 cursor-pointer">
              <Images className="h-4 w-4" /> 모든 화보 {items.length}장
            </button>
          </div>
        </div>

        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-100">👤 내 페르소나</h2>
            <span className="text-[11px] text-slate-500">{personas.length}명</span>
            <button type="button" onClick={onOpenLibrary} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-900 cursor-pointer">
              <Plus className="h-3.5 w-3.5" /> 새 페르소나
            </button>
          </div>
          {personasState === "error" && (
            <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 break-keep">등록한 페르소나 목록을 불러오지 못했습니다. 화보가 있는 페르소나만 보입니다. 잠시 뒤 새로고침해 주세요.</p>
          )}
          {personas.length === 0 && personasState === "loading" ? (
            <p role="status" className={`${card} text-center text-xs text-slate-500`}>페르소나를 불러오는 중…</p>
          ) : personas.length === 0 && personasState === "error" ? null : personas.length === 0 ? (
            <div className={`${card} text-center text-xs text-slate-400 break-keep`}>
              아직 페르소나가 없습니다.{" "}
              <button type="button" onClick={onOpenLibrary} className="font-semibold text-emerald-300 underline underline-offset-2 cursor-pointer">페르소나·소재</button>
              에서 얼굴 사진을 등록하면 같은 얼굴로 화보를 계속 만들 수 있습니다.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {personas.map((p) => (
                <button type="button" key={p.id} onClick={() => onOpenPersona(p.id)} className={`${card} group flex items-center gap-3 text-left hover:border-amber-500/40 cursor-pointer`}>
                  <span className="rounded-xl bg-amber-500/10 p-2.5 text-amber-300">
                    <UserRound className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-100 group-hover:text-amber-200">{p.name}</span>
                    <span className="text-[11px] text-slate-500">화보 {p.photos}장</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-100">📸 최근 화보</h2>
            {items.length > 0 && (
              <button type="button" onClick={onOpenGallery} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-950/40 cursor-pointer">
                <Images className="h-3.5 w-3.5" /> 전부 보기
              </button>
            )}
          </div>
          {recent.length === 0 ? (
            <div className={`${card} text-center text-xs text-slate-400`}>
              아직 만든 화보가 없습니다.{" "}
              <button type="button" onClick={onCreate} className="font-semibold text-emerald-300 underline underline-offset-2 cursor-pointer">새 화보 만들기</button>
              로 첫 화보를 만들어 보세요.
            </div>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2" data-home-recent>
              {recent.map((item) => (
                <li key={item.id} className={`${card} flex items-center gap-3 p-3`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.thumbUrl || item.imageUrl} alt="" loading="lazy" className="h-14 w-11 shrink-0 rounded-lg object-cover border border-slate-800 bg-slate-900" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-100">{item.summary || "화보"}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {item.config?.personaName ? `${item.config.personaName} · ` : ""}
                      {item.timestamp}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onContinue(item)}
                    aria-label="이 화보 이어서 다듬기"
                    title="이어서 다듬기"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-600 hover:text-white cursor-pointer"
                  >
                    <Play className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
