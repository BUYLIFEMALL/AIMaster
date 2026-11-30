"use client";

// 2026-11-29 하단 미니 플레이어(docs/PLAN_20261129_MINI_PLAYER.md).
// 출처: ai-music-studio/components/player/PlayerProvider.tsx(AI 음악 스튜디오 v1.12, 같은 저장소 우리 코드) 구조 그대로.
// 음악 쪽에서 바꾼 점: 곡 표시(subtitle), 기억 키 이름, 화면의 기본 재생기(<audio>)와 소리가 겹치지 않게 서로 멈춤.
// 플레이어는 브라우저 안에서만 동작하고 서버에 아무것도 저장하지 않는다. 곡 주소는 기존 서명 주소 그대로.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { nextRepeat, pickNext, pickPrev, type RepeatMode } from "@/lib/playerOrder";

/** list: 이 곡을 올린 화면 목록의 이름(카드가 있는 화면 주소). 같은 곡이 다른 화면 목록에도 있을 수 있다. */
export interface Track { key: string; url: string; title: string; subtitle: string; list?: string }

interface PlayerValue {
  current: Track | null;
  playing: boolean;
  time: number;
  duration: number;
  repeat: RepeatMode;
  shuffle: boolean;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  /** pick: 곡 카드에서 직접 누름(그 화면 목록을 고름). 미니 플레이어의 재생·일시정지는 pick 없이 불러 목록을 바꾸지 않는다. */
  toggle: (t: Track, pick?: boolean) => void;
  register: (t: Track) => () => void;
  next: () => void;
  prev: () => void;
  seek: (s: number) => void;
  close: () => void;
}

const MODE_KEY = "music-player-mode";

const PlayerContext = createContext<PlayerValue | null>(null);
/** 공급자 밖(예: 레이아웃 바깥 화면)에서는 null — 곡 카드는 그때 「이어 듣기」 버튼을 숨긴다. */
export const usePlayer = () => useContext(PlayerContext);

/** 화면에 있는 기본 재생기를 모두 멈춘다(하단 플레이어는 문서에 붙지 않은 Audio라 여기에 걸리지 않음). */
function pausePageAudios() {
  document.querySelectorAll("audio").forEach((el) => {
    if (!el.paused) el.pause();
  });
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const tracks = useRef<Track[]>([]);
  // 2026-11-30 메뉴 이동 뒤 다음 곡: 재생을 시작한(또는 직접 고른) 화면 목록의 이름과 그때 순서를 기억한다.
  // 다른 메뉴로 옮겨도(같은 곡이 다른 화면 목록에 있어도) 그 목록으로 다음·이전을 이어 가고,
  // 다른 화면에서 곡을 직접 고르면 그 화면 목록으로 바뀌며, 원래 화면으로 돌아오면 그 화면의 최신 순서를 따른다.
  const queue = useRef<{ list: string | undefined; tracks: Track[] }>({ list: undefined, tracks: [] });
  const adopt = useCallback((t: Track) => {
    const own = tracks.current.filter((x) => x.list === t.list);
    if (own.some((x) => x.key === t.key)) queue.current = { list: t.list, tracks: own };
  }, []);
  const [current, setCurrent] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [shuffle, setShuffle] = useState(false);
  const history = useRef<string[]>([]);
  // 2026-11-29 재생 실패 처리: 가장 최근 재생 요청만 실패를 반영(곡을 빨리 넘길 때 앞 곡 요청이 늦게 거절돼도 새 곡 표시를 끄지 않게)
  const playSeq = useRef(0);
  const playLatest = useCallback((a: HTMLAudioElement) => {
    const seq = ++playSeq.current;
    void a.play().catch(() => {
      if (seq === playSeq.current) setPlaying(false);
    });
  }, []);

  useEffect(() => {
    try {
      const m = JSON.parse(localStorage.getItem(MODE_KEY) ?? "{}") as { repeat?: RepeatMode; shuffle?: boolean };
      if (m.repeat === "off" || m.repeat === "all" || m.repeat === "one") setRepeat(m.repeat);
      if (typeof m.shuffle === "boolean") setShuffle(m.shuffle);
    } catch { /* 기억 못 해도 기본값으로 동작 */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(MODE_KEY, JSON.stringify({ repeat, shuffle })); } catch { /* 무시 */ }
  }, [repeat, shuffle]);

  // 화면의 기본 재생기를 누르면 하단 플레이어를 멈춘다(play 이벤트는 버블링하지 않으므로 캡처 단계에서 받음).
  useEffect(() => {
    const onPagePlay = (e: Event) => {
      if (e.target instanceof HTMLMediaElement && e.target !== audio.current) audio.current?.pause();
    };
    document.addEventListener("play", onPagePlay, true);
    return () => document.removeEventListener("play", onPagePlay, true);
  }, []);

  const start = useCallback((t: Track, from?: Track | null) => {
    const a = audio.current ?? (audio.current = new Audio());
    if (from && from.key !== t.key) history.current = [...history.current, from.key].slice(-50);
    adopt(t);
    if (a.src !== t.url) { a.src = t.url; setTime(0); setDuration(0); }
    else a.currentTime = 0; // 한 곡 반복·같은 곡 다시
    setCurrent(t);
    pausePageAudios();
    playLatest(a);
  }, [playLatest, adopt]);

  const step = useCallback((dir: 1 | -1, ended = false) => {
    const key = current?.key ?? null;
    const q = queue.current;
    const has = (l: Track[]) => key != null && l.some((t) => t.key === key);
    const live = tracks.current.filter((t) => t.list === q.list);
    const list = has(live) ? live : has(q.tracks) ? q.tracks : tracks.current;
    const keys = list.map((t) => t.key);
    let n: number | null;
    if (dir === 1) n = pickNext(keys, key, { repeat, shuffle, ended });
    else {
      n = pickPrev(keys, key, { repeat, shuffle, history: history.current });
      // 무작위 이전 곡은 기록을 거슬러 올라간다(앞으로 다시 쌓이지 않게 지금 곡까지 잘라 냄)
      if (n != null && shuffle) { const at = history.current.lastIndexOf(list[n].key); history.current = history.current.slice(0, Math.max(0, at)); }
    }
    if (n != null && list[n]) start(list[n], dir === 1 ? current : null);
    else { audio.current?.pause(); setPlaying(false); }
  }, [current, repeat, shuffle, start]);

  useEffect(() => {
    const a = audio.current ?? (audio.current = new Audio());
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => setTime(a.currentTime);
    const onMeta = () => setDuration(Number.isFinite(a.duration) ? a.duration : 0);
    // 받기 실패(만료된 주소 등)는 paused가 false로 남고 pause 사건도 없으므로 error 사건에서 멈춤 표시(곡·위치는 그대로)
    const onError = () => setPlaying(false);
    a.addEventListener("play", onPlay); a.addEventListener("pause", onPause);
    a.addEventListener("timeupdate", onTime); a.addEventListener("loadedmetadata", onMeta); a.addEventListener("error", onError);
    return () => { a.removeEventListener("play", onPlay); a.removeEventListener("pause", onPause); a.removeEventListener("timeupdate", onTime); a.removeEventListener("loadedmetadata", onMeta); a.removeEventListener("error", onError); };
  }, []);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onEnd = () => step(1, true);
    a.addEventListener("ended", onEnd);
    return () => a.removeEventListener("ended", onEnd);
  }, [step]);

  useEffect(() => () => { audio.current?.pause(); }, []);

  // 고정 함수(음악 쪽 변경): 재생 시간이 바뀔 때마다 새 함수가 되면 곡 카드가 빠졌다 맨 뒤로 다시 들어가 화면 순서가 깨진다.
  const register = useCallback((t: Track) => {
    // 이미 있으면 그 자리에서 바꾼다(주소가 새로 서명돼도 화면 순서 유지)
    const same = (x: Track) => x.key === t.key && x.list === t.list;
    tracks.current = tracks.current.some(same) ? tracks.current.map((x) => (same(x) ? t : x)) : [...tracks.current, t];
    return () => { tracks.current = tracks.current.filter((x) => !same(x)); };
  }, []);

  const value = useMemo<PlayerValue>(() => ({
    current, playing, time, duration, repeat, shuffle,
    cycleRepeat: () => setRepeat((m) => nextRepeat(m)),
    toggleShuffle: () => setShuffle((v) => !v),
    toggle: (t, pick = false) => {
      const a = audio.current;
      if (current?.key === t.key && a) {
        if (pick) adopt(t); // 카드에서 같은 곡을 직접 누를 때만 그 화면 목록으로(미니 플레이어 재생·일시정지는 목록 그대로)
        // 실패 뒤에는 paused가 false로 남으므로 error가 있으면 다시 재생을 시도한다
        if (a.paused || a.error) { pausePageAudios(); playLatest(a); } else a.pause();
        return;
      }
      start(t, current);
    },
    register,
    next: () => step(1),
    prev: () => step(-1),
    seek: (s) => { if (audio.current) audio.current.currentTime = s; },
    close: () => { audio.current?.pause(); setCurrent(null); },
  }), [current, playing, time, duration, repeat, shuffle, start, step, register, playLatest, adopt]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
