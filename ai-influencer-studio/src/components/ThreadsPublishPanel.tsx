"use client";

// 쓰레드 바로 올리기(2026-11-23). 게시 기록은 서버(api/threads/publish)가 표 aif_platform_posts에 남긴다. 예약은 아직 없음.
import { useEffect, useRef, useState } from "react";
import { Check, RefreshCw, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Connection } from "@/lib/connections";
import { MAX_INSTA_PHOTOS, togglePick } from "@/lib/instagram/feedImage";
import { THREADS_MAX_TEXT, threadsTextLength } from "@/lib/threads/text";
import type { HistoryItem } from "@/types/influencer";
import { sharedPersona } from "@/lib/personaGroups";
import { UnsavedCurrentNotice, showUnsavedNotice, toFeedJpeg } from "./InstagramPublishPanel";
import { DailyThreadsSchedule } from "./DailyThreadsSchedule";
import { saveWaitNotice, type SaveWait } from "@/lib/pendingSave";

type Props = { currentImage: string; caption: string; history: HistoryItem[]; onOpenSettings?: () => void; /** 지금 사진의 페르소나(게시 기록용) */ currentPersonaId?: string; /** 지금 사진의 확인된 갤러리 번호(없으면 저장 확인 전) */ currentHistoryId?: string; /** 진행 중인 갤러리 저장 기다리기(최대 20초, 새 저장 없음) */ waitCurrentSave?: (image: string) => Promise<SaveWait> };

export function ThreadsPublishPanel({ currentImage, caption, history, onOpenSettings, currentPersonaId, currentHistoryId, waitCurrentSave }: Props) {
  const [account, setAccount] = useState<Connection | null>(null);
  const [text, setText] = useState(caption);
  const [picked, setPicked] = useState<string[]>(["current"]);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ text: string; permalink: string } | null>(null);
  /** 예약 시각(내 PC 시간, datetime-local 값). 비우면 바로 올리기만 */
  const [at, setAt] = useState("");
  /** 게시 전에 기다린 갤러리 저장 결과 한 줄. 다른 사진으로 바뀌면 지운다 */
  const [saveNote, setSaveNote] = useState("");
  const imageRef = useRef(currentImage);
  imageRef.current = currentImage;

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/connections", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => { if (alive) setAccount((d.connections as Connection[]).find((c) => c.key === "threads") ?? null); })
        .catch(() => { if (alive) setError("쓰레드 연결 상태를 불러오지 못했습니다."); });
    void load();
    window.addEventListener("focus", load);
    return () => { alive = false; window.removeEventListener("focus", load); };
  }, []);
  useEffect(() => { setText(caption); setConfirmed(false); }, [caption]);
  useEffect(() => { setPicked(["current"]); setDone(null); setConfirmed(false); setSaveNote(""); }, [currentImage]);

  const photos = [
    { id: "current", url: currentImage, thumb: undefined as string | undefined, label: "지금 사진", personaId: currentPersonaId },
    ...history.filter((h) => h.imageUrl && h.imageUrl !== currentImage).map((h) => ({ id: h.id, url: h.imageUrl, thumb: h.thumbUrl, label: h.timestamp, personaId: h.config?.personaId })),
  ];
  const chosen = picked.map((id) => photos.find((p) => p.id === id)).filter((p): p is (typeof photos)[number] => !!p);
  /** 게시 기록에 남길 페르소나: 고른 사진이 모두 같은 페르소나일 때만 */
  const personaId = sharedPersona(chosen.map((p) => p.personaId));
  const length = threadsTextLength(text.trim());

  /** when이 있으면 예약(2026-11-23), 없으면 바로 올리기 */
  async function submit(when?: string) {
    setError("");
    setDone(null);
    setSaveNote("");
    try {
      // 지금 사진의 저장 확인 전이면, 이미 진행 중인 갤러리 저장만 최대 20초 기다린다(새 저장·재시도 없음, 결과와 상관없이 게시 계속)
      if (waitCurrentSave && showUnsavedNotice(picked, currentHistoryId)) {
        setBusy("갤러리 저장이 끝나기를 기다리는 중... (최대 20초)");
        const w = await waitCurrentSave(currentImage);
        if (imageRef.current === currentImage) setSaveNote(saveWaitNotice(w));
      }
      setBusy("사진 준비 중...");
      const blobs: Blob[] = [];
      for (const p of chosen) blobs.push(await toFeedJpeg(p.url, "original"));
      setBusy("사진 올리는 중...");
      const up = await fetch("/api/instagram/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count: blobs.length, personaId }) });
      const upData = await up.json().catch(() => ({}));
      if (!up.ok) throw new Error(upData.error || "사진을 올릴 준비를 하지 못했습니다.");
      const uploads = upData.uploads as { path: string; token: string }[];
      const supabase = createClient();
      for (let i = 0; i < uploads.length; i++) {
        const { error: e } = await supabase.storage.from("insta-post-images").uploadToSignedUrl(uploads[i].path, uploads[i].token, blobs[i], { contentType: "image/jpeg" });
        if (e) throw new Error("사진을 올리지 못했습니다. 네트워크를 확인해 주세요.");
      }
      setConfirmed(false);
      if (when) {
        setBusy("예약 저장 중...");
        const res = await fetch("/api/platform-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "schedule", platform: "threads", paths: uploads.map((u) => u.path), text, personaId, scheduledAt: new Date(when).toISOString() }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "예약을 저장하지 못했습니다.");
        setDone({ text: `${new Date(data.scheduledAt).toLocaleString("ko-KR")}에 올리도록 예약했습니다. 작업 갤러리에서 확인·취소할 수 있습니다.`, permalink: "" });
        setAt("");
        return;
      }
      setBusy("쓰레드에 올리는 중... (최대 3분)");
      const res = await fetch("/api/threads/publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paths: uploads.map((u) => u.path), text, personaId }) })
        .catch(() => { throw new Error("응답이 끊겨 결과를 모릅니다. 다시 누르기 전에 쓰레드에서 확인해 주세요."); });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "올라갔는지 확인하지 못했습니다. 쓰레드에서 먼저 확인해 주세요.");
      setDone({ text: data.state === "duplicate" ? "10분 안에 같은 글이 이미 있어 다시 올리지 않았습니다." : "쓰레드에 올렸습니다.", permalink: data.permalink || "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했습니다.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div data-threads-publish className="p-3.5 rounded-xl bg-if-raised border border-if-border space-y-2.5">
      <div className="flex items-center gap-1.5 text-xs font-bold text-if-text">
        <Send className="w-3.5 h-3.5 text-pink-500" />
        <span>쓰레드에 올리기</span>
        {account?.state === "ok" && <span className="ml-auto font-normal text-[11px] text-emerald-400">연결됨 @{account.username}</span>}
      </div>

      {!account ? (
        !error && <p className="text-[11px] text-if-muted">연결 상태를 확인하고 있어요...</p>
      ) : account.state !== "ok" ? (
        <div className="space-y-2">
          <p className="text-[11px] text-if-muted">쓰레드 연결 또는 게시 권한이 필요합니다.</p>
          <button type="button" onClick={onOpenSettings} className="px-3 py-1.5 rounded-lg if-gradient text-white font-semibold text-xs cursor-pointer">연결 화면으로</button>
        </div>
      ) : (
        <>
          <p className="text-[11px] text-if-muted">올릴 사진 ({chosen.length}/{MAX_INSTA_PHOTOS}장) — 자르지 않고 원본 비율로, 가로 1440px 안에서 올립니다.</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {photos.map((p) => {
              const order = picked.indexOf(p.id);
              return (
                <button key={p.id} type="button" title={p.label} disabled={!!busy} onClick={() => { setPicked((cur) => togglePick(cur, p.id)); setConfirmed(false); }}
                  className={`relative shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 ${order >= 0 ? "border-pink-500" : "border-if-border opacity-60"}`}>
                  <img src={p.thumb ?? p.url} alt={p.label} loading="lazy" className="w-full h-full object-cover" />
                  {order >= 0 && <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center">{order + 1}</span>}
                </button>
              );
            })}
          </div>
          <UnsavedCurrentNotice show={showUnsavedNotice(picked, currentHistoryId)} />
          <textarea value={text} onChange={(e) => { setText(e.target.value); setConfirmed(false); }} rows={5} disabled={!!busy} aria-label="쓰레드 글"
            className="w-full bg-if-surface border border-if-border rounded-lg px-3 py-2 text-xs text-if-text" />
          <p className={`text-[11px] ${length > THREADS_MAX_TEXT ? "text-red-400" : "text-if-muted"}`}>
            {length}/{THREADS_MAX_TEXT}자{length > THREADS_MAX_TEXT && " — 줄여야 올릴 수 있어요"} · 바로 올리기 또는 아래에서 예약
          </p>
          <label className="flex items-start gap-1.5 text-[11px] text-if-text">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={!!busy} className="mt-0.5" />
            <span>@{account.username} 계정에 바로 공개로 올리는 것을 확인했어요.</span>
          </label>
          <button type="button" onClick={() => void submit()} disabled={!confirmed || !!busy || !chosen.length || !length || length > THREADS_MAX_TEXT}
            className="w-full px-4 py-2 rounded-lg if-gradient text-white font-semibold text-xs disabled:opacity-50 flex items-center justify-center gap-1">
            {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{busy || `쓰레드에 올리기 (${chosen.length}장)`}</span>
          </button>
          {/* 2026-11-23 예약: 정한 시각에 회원 예약 실행(cron-job.org·Vercel)이 올린다 */}
          <div data-threads-schedule className="flex flex-wrap items-center gap-1.5">
            <input type="datetime-local" value={at} disabled={!!busy} aria-label="쓰레드 예약 시각" onChange={(e) => setAt(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-if-border bg-if-surface px-2 py-1.5 text-[11px] text-if-text" />
            <button type="button" onClick={() => void submit(at)} disabled={!at || !confirmed || !!busy || !chosen.length || !length || length > THREADS_MAX_TEXT}
              className="rounded-lg border border-pink-500/60 px-3 py-1.5 text-[11px] font-semibold text-pink-300 disabled:opacity-40">예약하기</button>
          </div>
          {/* 2026-11-24 매일 같은 시각 묶음 예약(A안): 사진마다 저장된 캡션을 글로, 하루 하나씩 */}
          <DailyThreadsSchedule
            username={account.username ?? ""}
            photos={[
              { id: "current", url: currentImage, label: "지금 사진", personaId: currentPersonaId, caption },
              ...history.filter((h) => h.imageUrl && h.imageUrl !== currentImage)
                .map((h) => ({ id: h.id, url: h.imageUrl, thumb: h.thumbUrl, label: h.timestamp, personaId: h.config?.personaId, caption: h.captions?.[0] ?? "", config: h.config })),
            ]}
          />
        </>
      )}

      {saveNote && <p data-save-note className="text-[11px] text-if-muted">{saveNote}</p>}
      {error && <p role="alert" className="text-[11px] text-red-400">{error}</p>}
      {done && (
        <p role="status" className="text-[11px] text-emerald-400 flex items-center gap-1 flex-wrap">
          <Check className="w-3 h-3" />{done.text}
          {done.permalink && <a href={done.permalink} target="_blank" rel="noopener noreferrer" className="underline">게시물 보기</a>}
        </p>
      )}
    </div>
  );
}
