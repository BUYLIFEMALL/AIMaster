"use client";

// 사진 → AI 영상(2026-11-23). 만든 영상은 쇼츠·릴스 올리기 칸으로 넘긴다. 자동으로 다시 만들지 않는다.
import { useCallback, useEffect, useState } from "react";
import { Film, RefreshCw } from "lucide-react";
import { findVideoChoice, MOTION_PRESETS, videoCost, type VideoItem } from "@/lib/video/videoChoices";
import { wonLabel } from "@/lib/video/videoModels";

const POLL_MS = 10_000;
const STATE = { starting: "접수 중", running: "만드는 중", done: "완성", failed: "실패", unknown: "확인 필요" } as const;
const SMALL = "rounded-lg border border-if-border px-2 py-1 text-[11px] font-semibold text-if-text disabled:opacity-50 cursor-pointer";

type Props = {
  /** 갤러리에 저장된 사진 번호(저장 전이면 없음) */
  photoId?: string;
  photoUrl?: string;
  disabled: boolean;
  /** id: 만든 영상 번호 — 영상 합치기로 바로 보내기(내 자료함 번호)에 쓴다(2026-11-24) */
  onVideo: (blob: Blob, id?: string) => void;
  onOpenSettings?: () => void;
};

const send = (body: object) => fetch("/api/video-ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function AiVideoMaker({ photoId, photoUrl, disabled, onVideo, onOpenSettings }: Props) {
  const [model, setModel] = useState<string | null | undefined>(undefined);
  const [items, setItems] = useState<VideoItem[]>([]);
  const [seconds, setSeconds] = useState(5);
  const [motion, setMotion] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [removing, setRemoving] = useState("");

  const loadList = useCallback(async () => {
    const data = await fetch("/api/video-ai", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null);
    if (data?.items) setItems(data.items);
    else setMessage("만든 영상 목록을 불러오지 못했습니다.");
  }, []);
  const loadModel = useCallback(async () => {
    const data = await fetch("/api/video-ai?view=model", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null);
    if (!data) return setMessage("저장한 영상 모델을 불러오지 못했습니다.");
    setModel(data.model);
  }, []);

  useEffect(() => { void loadList(); void loadModel(); }, [loadList, loadModel]);
  useEffect(() => { setConfirmed(false); }, [photoId, model, seconds, motion]);

  const active = items.find((i) => i.state === "starting" || i.state === "running");
  const activeId = active?.id;
  useEffect(() => {
    if (!activeId) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const res = await send({ action: "check", id: activeId }).catch(() => null);
      const item = (res?.ok ? (await res.json().catch(() => null))?.item : null) as VideoItem | null;
      if (!alive) return;
      if (item && item.state !== "starting" && item.state !== "running") return void loadList();
      if (item) setItems((cur) => cur.map((i) => (i.id === item.id ? { ...i, ...item } : i)));
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => { alive = false; clearTimeout(timer); };
  }, [activeId, loadList]);

  const choice = findVideoChoice(model);
  const length = choice?.durations.includes(seconds) ? seconds : choice?.durations[0] ?? 5;
  const cost = choice ? videoCost(choice.id, length) : 0;

  async function start() {
    if (!choice || !photoId) return;
    setConfirmed(false);
    setMessage("");
    setBusy("영상 접수 중...");
    try {
      const res = await send({ action: "start", photoId, model: choice.id, seconds: length, motion, confirmed: true });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMessage(data.error || "접수 결과를 확인하지 못했습니다. 다시 누르기 전에 아래 목록을 확인해 주세요.");
      else if (data.item?.error) setMessage(data.item.error);
    } catch {
      setMessage("접수 결과를 확인하지 못했습니다. 다시 누르기 전에 아래 목록을 확인해 주세요.");
    } finally {
      await loadList();
      setBusy("");
    }
  }

  async function take(item: VideoItem) {
    if (!item.url) return;
    setBusy("영상 불러오는 중...");
    setMessage("");
    try {
      const res = await fetch(item.url);
      if (!res.ok) throw new Error();
      onVideo(new Blob([await res.arrayBuffer()], { type: "video/mp4" }), item.id);
    } catch {
      setMessage("영상을 불러오지 못해 목록을 새로 받았습니다. 다시 눌러 주세요.");
      await loadList();
    } finally {
      setBusy("");
    }
  }

  async function change(item: VideoItem, action: "forget" | "delete") {
    setRemoving("");
    setMessage("");
    const res = await (action === "forget" ? send({ action, id: item.id }) : fetch(`/api/video-ai?id=${item.id}`, { method: "DELETE" })).catch(() => null);
    if (!res?.ok) setMessage("처리하지 못했습니다. 잠시 뒤 다시 눌러 주세요.");
    await loadList();
  }

  return (
    <section data-ai-video className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-amber-200">AI로 움직이는 영상</p>
        <span className="flex gap-1.5">
          <button type="button" onClick={onOpenSettings} className={SMALL}>{choice?.name ?? (model === undefined ? "모델 확인 중" : "영상 모델 고르기")}</button>
          <button type="button" aria-label="모델·영상 목록 새로 받기" onClick={() => { void loadModel(); void loadList(); }} className={SMALL}><RefreshCw className="h-3 w-3" /></button>
        </span>
      </div>

      {choice && (
        <>
          <div className="flex min-w-0 gap-2.5">
            {photoUrl && <img src={photoUrl} alt="영상 첫 장면(가운데 기준 9:16으로 잘림)" className="aspect-[9/16] w-16 shrink-0 rounded-lg object-cover" />}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap gap-1" aria-label="움직임 예시">
                {MOTION_PRESETS.map((p) => (
                  <button key={p.label} type="button" data-motion-preset disabled={!!busy} onClick={() => setMotion(p.label)}
                    className={`rounded-full border px-2 py-0.5 text-[11px] ${motion.trim() === p.label ? "border-amber-300 bg-amber-300/15 text-amber-200" : "border-if-border text-if-muted"}`}>{p.label}</button>
                ))}
              </div>
              <textarea value={motion} rows={2} maxLength={300} disabled={!!busy} aria-label="영상 움직임" placeholder="예시를 누르거나 직접 쓰기(선택): 고개를 살짝 돌리며 웃는다"
                onChange={(e) => setMotion(e.target.value)} className="w-full rounded-lg border border-if-border bg-if-surface px-2 py-1.5 text-xs text-if-text" />
              <select value={length} disabled={!!busy} aria-label="영상 길이" onChange={(e) => setSeconds(Number(e.target.value))} className="rounded-lg border border-if-border bg-if-surface px-2 py-1 text-[11px] text-if-text">
                {choice.durations.map((s) => <option key={s} value={s}>{s}초</option>)}
              </select>
            </div>
          </div>
          <p className="text-[11px] text-if-muted break-keep">고른 사진 중 첫 장을 가운데 기준 9:16으로 잘라 씁니다. 실사 인물은 업체 정책으로 거절될 수 있습니다.</p>
          {!photoId && <p className="text-[11px] text-red-400">갤러리에 저장된 사진이어야 합니다.</p>}
          <label className="flex items-start gap-1.5 text-[11px] text-if-text">
            <input type="checkbox" data-ai-video-confirm checked={confirmed} disabled={!!busy || !!active} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5" />
            <span>본인 키로 약 ${cost.toFixed(2)}({wonLabel(cost)})가 청구되는 것을 확인했어요.</span>
          </label>
          <button type="button" data-ai-video-start onClick={() => void start()} disabled={disabled || !!busy || !!active || !confirmed || !photoId}
            className="flex w-full items-center justify-center gap-1 rounded-lg if-gradient px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
            <Film className="h-3.5 w-3.5" /> {busy || (active ? "영상 만드는 중... (보통 1~5분)" : "AI 영상 만들기")}
          </button>
        </>
      )}

      {message && <p role="alert" className="text-[11px] text-rose-300 break-keep">{message}</p>}

      {items.length > 0 && (
        <ul data-ai-video-list className="max-h-56 space-y-1.5 overflow-y-auto">
          {items.map((i) => (
            <li key={i.id} className="space-y-1 rounded-lg bg-if-surface p-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <b className="text-amber-200">{STATE[i.state]}</b>
                <span className="min-w-0 flex-1 truncate text-if-muted">{findVideoChoice(i.model)?.name ?? i.model} · {i.seconds}초 · {new Date(i.createdAt).toLocaleString("ko-KR")}</span>
                {i.state === "done" && i.url && <button type="button" disabled={disabled || !!busy} onClick={() => void take(i)} className={SMALL}>이 영상 쓰기</button>}
                {i.state === "running" && <button type="button" onClick={() => void change(i, "forget")} className={SMALL}>기다리기 중단(요금은 나갈 수 있음)</button>}
                {i.state !== "running" && i.state !== "starting" && (
                  <button type="button" onClick={() => (removing === i.id ? void change(i, "delete") : setRemoving(i.id))} className={SMALL}>{removing === i.id ? "한 번 더 누르면 삭제" : "삭제"}</button>
                )}
              </div>
              {i.error && <p className="text-rose-300 break-keep">{i.error}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
