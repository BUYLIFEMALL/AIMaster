"use client";

// 2026-11-29 화면 아래 고정 미니 플레이어(docs/PLAN_20261129_MINI_PLAYER.md) — 곡을 「이어 듣기」하면 나타난다.
// 출처: ai-music-studio/components/player/MiniPlayer.tsx(AI 음악 스튜디오 v1.12) 구조 그대로.
// 음악 쪽에서 바꾼 점: 좌측 메뉴 폭(md:w-72)에 맞춘 md:left-72, 주황 강조색, 회사 표시 대신 subtitle,
// 플레이어 높이만큼 본문 아래 여백(마지막 곡 카드가 가려지지 않게).
import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, X } from "lucide-react";
import { usePlayer } from "./PlayerProvider";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const REPEAT_LABEL = { off: "반복 끔", all: "목록 반복", one: "한 곡 반복" } as const;

export function MiniPlayer() {
  const p = usePlayer();
  if (!p?.current) return null;
  const on = "text-orange-300 bg-orange-500/10";
  const off = "text-zinc-500 hover:bg-zinc-800 hover:text-white";
  return (
    <>
      <div aria-hidden="true" className="h-20" />
      <div role="region" aria-label="미니 플레이어" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#272732] bg-[#0c0c10]/95 backdrop-blur md:left-72">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 md:px-8">
          <span className="hidden h-9 w-1 shrink-0 rounded-full bg-gradient-to-b from-orange-400 to-purple-500 sm:block" aria-hidden="true" />
          <div className="min-w-0 flex-1 sm:max-w-[16rem]">
            <p className="truncate text-sm font-bold text-white" title={p.current.title}>{p.current.title}</p>
            <p className="truncate text-[11px] text-orange-300/80">{p.current.subtitle}</p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button type="button" onClick={p.toggleShuffle} aria-label={p.shuffle ? "무작위 재생 끄기" : "무작위 재생 켜기"} aria-pressed={p.shuffle} title={p.shuffle ? "무작위 재생 켜짐" : "무작위 재생 꺼짐"}
              className={`rounded-full p-2 ${p.shuffle ? on : off}`}><Shuffle className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" onClick={p.prev} aria-label="이전 곡" className="rounded-full p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"><SkipBack className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" onClick={() => p.current && p.toggle(p.current)} aria-label={p.playing ? "일시정지" : "재생"}
              className="rounded-full bg-orange-500 p-2.5 text-white shadow-md shadow-orange-500/30 hover:bg-orange-400">
              {p.playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button type="button" onClick={p.next} aria-label="다음 곡" className="rounded-full p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"><SkipForward className="h-4 w-4" aria-hidden="true" /></button>
            <button type="button" onClick={p.cycleRepeat} aria-label={`${REPEAT_LABEL[p.repeat]} — 눌러서 바꾸기`} title={REPEAT_LABEL[p.repeat]}
              className={`rounded-full p-2 ${p.repeat === "off" ? off : on}`}>
              {p.repeat === "one" ? <Repeat1 className="h-4 w-4" aria-hidden="true" /> : <Repeat className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          <div className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
            <span className="w-10 text-right text-[11px] tabular-nums text-zinc-500">{mmss(p.time)}</span>
            <input type="range" min={0} max={p.duration || 0} step={0.5} value={Math.min(p.time, p.duration || 0)} onChange={(e) => p.seek(Number(e.target.value))}
              aria-label="재생 위치" className="h-6 min-w-0 flex-1 accent-orange-500" />
            <span className="w-10 text-[11px] tabular-nums text-zinc-500">{mmss(p.duration)}</span>
          </div>
          <button type="button" onClick={p.close} aria-label="플레이어 닫기" className="shrink-0 rounded-full p-2 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      </div>
    </>
  );
}
