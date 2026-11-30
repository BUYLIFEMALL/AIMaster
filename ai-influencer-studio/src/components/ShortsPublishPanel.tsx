"use client";

// 쇼츠·릴스(2026-11-23): 사진으로 세로 영상 → 유튜브 쇼츠·인스타 릴스 바로 올리기. 틱톡은 내려받기까지.
import { useEffect, useRef, useState } from "react";
import { Check, Download, Film, RefreshCw, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Connection } from "@/lib/connections";
import { MAX_INSTA_CAPTION, togglePick } from "@/lib/instagram/feedImage";
import { checkShorts, checkYoutubeMeta, SHORTS_MAX_BYTES } from "@/lib/shorts/plan";
import { makeShortsVideo } from "@/lib/shorts/makeVideo";
import { AiVideoMaker } from "./AiVideoMaker";
import { sharedPersona } from "@/lib/personaGroups";
import { VIDEO_MERGE_URL, youtubeTitle } from "@/lib/platformPosts";
import { videoMergeHref } from "@/lib/video/videoLibrary";
import { youtubePublishAt } from "@/lib/youtube/schedule";
import type { HistoryItem } from "@/types/influencer";
import { UnsavedCurrentNotice, showUnsavedNotice } from "./InstagramPublishPanel";

type Props = { currentImage: string; caption: string; history: HistoryItem[]; onOpenSettings?: () => void; /** 만들어 둔 유튜브 제목 */ title?: string; /** 지금 사진의 갤러리 번호 */ currentHistoryId?: string; /** 지금 사진의 페르소나 */ currentPersonaId?: string };
type Privacy = "private" | "unlisted" | "public";
type Note = { ok: boolean; text: string; link?: string } | null;

const PRIVACY_NAME: Record<Privacy, string> = { private: "비공개", unlisted: "일부 공개", public: "공개" };
const FIELD = "w-full rounded-lg border border-if-border bg-if-surface px-3 py-2 text-xs text-if-text";
const ACTION = "flex w-full items-center justify-center gap-1 rounded-lg if-gradient px-4 py-2 text-xs font-semibold text-white disabled:opacity-50";
const firstLine = (text: string) => [...(text.split("\n").find((l) => l.trim())?.trim() ?? "").replace(/[<>]/g, "")].slice(0, 100).join("");
/** 유튜브 제목: AI가 만든 제목이 있으면 그것, 없으면 글의 첫 문장을 60자 안으로(2026-11-23 문장 중간 끊김 수정) */
const titleOf = (made: string | undefined, caption: string) => (made ? firstLine(made) : youtubeTitle(caption.replace(/[<>]/g, "")));

export function ShortsPublishPanel({ currentImage, caption, history, onOpenSettings, title: madeTitle, currentHistoryId, currentPersonaId }: Props) {
  const [accounts, setAccounts] = useState<Connection[] | null>(null);
  const [picked, setPicked] = useState<string[]>(["current"]);
  const [seconds, setSeconds] = useState(5);
  const [video, setVideo] = useState<{ blob: Blob; url: string; aiId?: string } | null>(null);
  const [text, setText] = useState(caption);
  const [title, setTitle] = useState(() => titleOf(madeTitle, caption));
  const [fromAi, setFromAi] = useState(false);
  const [privacy, setPrivacy] = useState<Privacy>("private");
  const [ytOk, setYtOk] = useState(false);
  const [reelOk, setReelOk] = useState(false);
  /** 유튜브 예약 공개 시각(내 PC 시간, 2026-11-24). 비우면 고른 공개 범위로 바로 올리기 */
  const [ytAt, setYtAt] = useState("");
  /** 릴스 예약 시각(내 PC 시간). 비우면 바로 올리기 */
  const [reelAt, setReelAt] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<Note>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/connections", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => { if (alive) setAccounts(d.connections); })
        .catch(() => { if (alive) setNote({ ok: false, text: "연결 상태를 불러오지 못했습니다." }); });
    void load();
    window.addEventListener("focus", load);
    return () => { alive = false; window.removeEventListener("focus", load); };
  }, []);
  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

  const resetApproval = () => { setYtOk(false); setReelOk(false); };
  const resetVideo = () => { abortRef.current?.abort(); setVideo(null); setFromAi(false); resetApproval(); setNote(null); };
  useEffect(() => { setText(caption); setTitle(titleOf(madeTitle, caption)); resetApproval(); }, [caption, madeTitle]);
  useEffect(() => { setPicked(["current"]); resetVideo(); }, [currentImage]);

  const photos = [
    { id: "current", url: currentImage, thumb: undefined as string | undefined, label: "지금 사진", personaId: currentPersonaId },
    ...history.filter((h) => h.imageUrl && h.imageUrl !== currentImage).map((h) => ({ id: h.id, url: h.imageUrl, thumb: h.thumbUrl, label: h.timestamp, personaId: h.config?.personaId })),
  ];
  const chosen = picked.map((id) => photos.find((p) => p.id === id)).filter((p): p is (typeof photos)[number] => !!p);
  const invalid = checkShorts(chosen.length, seconds);
  const youtube = accounts?.find((c) => c.key === "youtube");
  const instagram = accounts?.find((c) => c.key === "instagram");
  // 2026-11-24 맥미니 검수: 예약 시각(5분 뒤~1년 안)도 입력하자마자 검사해 문구를 보이고 버튼을 잠근다(서버도 같은 함수로 다시 검사)
  const ytAtCheck = ytAt ? youtubePublishAt(ytAt) : null;
  const ytInvalid = checkYoutubeMeta(title, text) || (ytAtCheck && !ytAtCheck.ok ? ytAtCheck.error : null);

  async function make() {
    resetVideo();
    const abort = new AbortController();
    abortRef.current = abort;
    setBusy("영상 준비 중...");
    try {
      const blob = await makeShortsVideo({ urls: chosen.map((p) => p.url), seconds, signal: abort.signal, onProgress: (p) => setBusy(`${p.status} ${p.pct}%`) });
      if (abort.signal.aborted) return;
      if (blob.size > SHORTS_MAX_BYTES) throw new Error("영상이 너무 큽니다. 사진 수나 시간을 줄여 주세요.");
      setVideo({ blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      if (!abort.signal.aborted) setNote({ ok: false, text: e instanceof Error ? e.message : "영상을 만들지 못했습니다." });
    } finally {
      setBusy("");
    }
  }

  function takeAiVideo(blob: Blob, aiId?: string) {
    resetVideo();
    if (blob.size > SHORTS_MAX_BYTES) return setNote({ ok: false, text: "영상이 너무 큽니다." });
    setVideo({ blob, url: URL.createObjectURL(blob), aiId });
    setFromAi(true);
  }
  /** 게시 기록에 남길 페르소나: AI 영상은 지금 사진, 사진 영상은 고른 사진이 모두 같은 페르소나일 때 */
  const personaId = fromAi ? currentPersonaId : sharedPersona(chosen.map((p) => p.personaId));
  const first = chosen[0];
  const firstId = first?.id === "current" ? currentHistoryId : first?.id;

  async function toYoutube() {
    if (!video) return;
    setYtOk(false); setNote(null); setBusy("유튜브에 올리는 중...");
    try {
      const start = await fetch("/api/shorts/youtube", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, description: text, privacy, size: video.blob.size, publishAt: ytAt ? new Date(ytAt).toISOString() : undefined }) });
      const ready = await start.json().catch(() => ({}));
      if (!start.ok) throw new Error(ready.error || "유튜브 업로드를 준비하지 못했습니다.");
      const unknown = "유튜브에 올라갔는지 확인하지 못했습니다. 다시 누르기 전에 유튜브 스튜디오에서 확인해 주세요.";
      const put = await fetch(ready.uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: video.blob }).catch(() => { throw new Error(unknown); });
      const done = await put.json().catch(() => null);
      if (!put.ok || !done?.id) throw new Error(put.status >= 400 && put.status < 500 ? `유튜브가 업로드를 거절했습니다(${put.status}).` : unknown);
      const real = done.status?.privacyStatus as Privacy | undefined;
      const publishAt = (done.status?.publishAt as string | undefined) ?? (ytAt ? new Date(ytAt).toISOString() : undefined);
      const changed = real && real !== privacy ? ` 유튜브가 「${PRIVACY_NAME[real] ?? real}」로 처리했습니다.` : "";
      const link = `https://www.youtube.com/shorts/${done.id}`;
      setNote({ ok: true, text: ytAt ? `유튜브에 비공개로 올렸습니다. ${new Date(publishAt ?? ytAt).toLocaleString("ko-KR")}에 유튜브가 공개합니다(취소·변경은 유튜브 스튜디오에서).` : `유튜브에 올렸습니다.${changed}`, link });
      // 게시 기록(2026-11-23). 기록 실패는 무시(이미 올라감)
      void fetch("/api/platform-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: "youtube", status: "published", privacy: real ?? privacy, postUrl: link, externalId: done.id, text: title, accountName: youtube?.username, personaId, scheduledAt: publishAt }) }).catch(() => undefined);
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : "처리하지 못했습니다." });
    } finally {
      setBusy("");
    }
  }

  /** when이 있으면 예약(2026-11-23), 없으면 바로 올리기 */
  async function toReels(when?: string) {
    if (!video) return;
    setReelOk(false); setNote(null); setBusy("릴스 영상 올리는 중...");
    try {
      const send = (body: object) => fetch("/api/shorts/reels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const start = await send({ action: "upload" });
      const ready = await start.json().catch(() => ({}));
      if (!start.ok) throw new Error(ready.error || "영상 올릴 준비를 하지 못했습니다.");
      const { error } = await createClient().storage.from("insta-post-images").uploadToSignedUrl(ready.path, ready.token, video.blob, { contentType: "video/mp4" });
      if (error) throw new Error("영상을 올리지 못했습니다. 네트워크를 확인해 주세요.");
      if (when) {
        setBusy("예약 저장 중...");
        const r = await fetch("/api/platform-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "schedule", platform: "reels", path: ready.path, text, personaId, scheduledAt: new Date(when).toISOString() }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "예약을 저장하지 못했습니다.");
        setNote({ ok: true, text: `${new Date(d.scheduledAt).toLocaleString("ko-KR")}에 릴스로 올리도록 예약했습니다. 작업 갤러리에서 확인·취소할 수 있습니다.` });
        setReelAt("");
        return;
      }
      setBusy("릴스로 게시하는 중... (최대 4분)");
      const unknown = "릴스로 올라갔는지 확인하지 못했습니다. 다시 누르기 전에 인스타그램에서 확인해 주세요.";
      const res = await send({ action: "publish", path: ready.path, caption: text, personaId }).catch(() => { throw new Error(unknown); });
      const done = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(done.error || unknown);
      setNote({ ok: true, text: done.state === "duplicate" ? "10분 안에 같은 글이 이미 있어 다시 올리지 않았습니다." : "릴스로 올렸습니다.", link: done.permalink });
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : "처리하지 못했습니다." });
    } finally {
      setBusy("");
    }
  }

  const connect = <button type="button" onClick={onOpenSettings} className="text-[11px] font-semibold text-pink-400 underline">연결 화면으로</button>;

  return (
    <div data-shorts-publish className="space-y-2.5 rounded-xl border border-if-border bg-if-raised p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-bold text-if-text"><Film className="h-3.5 w-3.5 text-pink-500" /> 쇼츠·릴스 영상</p>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {photos.map((p) => {
          const order = picked.indexOf(p.id);
          return (
            <button key={p.id} type="button" title={p.label} disabled={!!busy} onClick={() => { setPicked((cur) => togglePick(cur, p.id)); resetVideo(); }}
              className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${order >= 0 ? "border-pink-500" : "border-if-border opacity-60"}`}>
              <img src={p.thumb ?? p.url} alt={p.label} loading="lazy" className="h-full w-full object-cover" />
              {order >= 0 && <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-pink-500 text-[10px] font-bold text-white">{order + 1}</span>}
            </button>
          );
        })}
      </div>
      <UnsavedCurrentNotice show={showUnsavedNotice(picked, currentHistoryId)} />
      <label className="flex flex-wrap items-center gap-2 text-[11px] text-if-text">
        사진 한 장당
        <select value={seconds} disabled={!!busy} onChange={(e) => { setSeconds(Number(e.target.value)); resetVideo(); }} className="rounded-lg border border-if-border bg-if-surface px-2 py-1">
          {[3, 5, 6].map((s) => <option key={s} value={s}>{s}초</option>)}
        </select>
        <span className="text-if-muted">총 {chosen.length * seconds}초 · 세로 1080×1920 · 소리 없음 · 추가 비용 없음</span>
      </label>
      <button type="button" data-make-shorts onClick={make} disabled={!!busy || !!invalid} className={ACTION}>
        {busy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Film className="h-3.5 w-3.5" />} {busy || (video ? "영상 다시 만들기" : "영상 만들기")}
      </button>
      {invalid && <p className="text-[11px] text-red-400">{invalid}</p>}

      <AiVideoMaker photoId={firstId?.startsWith("hist_") ? undefined : firstId} photoUrl={first?.url} disabled={!!busy} onVideo={takeAiVideo} onOpenSettings={onOpenSettings} />

      {video && (
        <>
          <video data-shorts-video src={video.url} controls playsInline className="mx-auto max-h-96 rounded-lg bg-black" />
          <a href={video.url} download="ai-influencer-shorts.mp4" className="flex items-center justify-center gap-1 rounded-lg border border-if-border py-2 text-xs font-semibold text-if-text">
            <Download className="h-3.5 w-3.5" /> MP4 내려받기 <span className="text-if-muted">(틱톡은 이 파일로 직접 올리기)</span>
          </a>
          {/* 2026-11-23 영상 합치기 연계: 파일을 내려받고 영상 스튜디오 「영상 합치기」를 새 탭으로 연다(그곳에서 배경음악·내레이션을 붙임). 2026-11-24 AI 영상이면 내 자료함 번호(?asset=)도 실어 바로 열리게 — 내려받기는 대체용으로 그대로 */}
          <a data-video-merge href={video.url} download="ai-influencer-shorts.mp4" onClick={() => window.open(videoMergeHref(VIDEO_MERGE_URL, video.aiId), "_blank", "noopener,noreferrer")}
            className="flex items-center justify-center gap-1 rounded-lg border border-sky-500/50 py-2 text-xs font-semibold text-sky-200">
            <Film className="h-3.5 w-3.5" /> 영상 합치기로 보내기 <span className="text-if-muted">(내려받은 파일을 열린 탭에 넣고 음악·내레이션 추가)</span>
          </a>
          <textarea value={text} rows={4} maxLength={MAX_INSTA_CAPTION} disabled={!!busy} aria-label="쇼츠·릴스 글" onChange={(e) => { setText(e.target.value); resetApproval(); }} className={FIELD} />

          <section data-shorts-youtube className="space-y-2 border-t border-if-border pt-2.5">
            <p className="text-xs font-bold text-if-text">유튜브 쇼츠 {youtube?.state === "ok" && <span className="font-normal text-emerald-400">· {youtube.username}</span>}</p>
            {youtube?.state === "ok" ? (
              <>
                <input value={title} disabled={!!busy} aria-label="유튜브 제목" onChange={(e) => { setTitle(e.target.value); setYtOk(false); }} className={FIELD} />
                <label className="flex items-center gap-1.5 text-[11px] text-if-muted">
                  예약 공개(선택)
                  <input type="datetime-local" data-youtube-publish-at value={ytAt} disabled={!!busy} aria-label="유튜브 예약 공개 시각" onChange={(e) => { setYtAt(e.target.value); setYtOk(false); }} className="min-w-0 flex-1 rounded-lg border border-if-border bg-if-surface px-2 py-1 text-[11px] text-if-text" />
                  {ytAt && <button type="button" disabled={!!busy} onClick={() => { setYtAt(""); setYtOk(false); }} className="text-[11px] text-sky-300">지우기</button>}
                </label>
                <select value={privacy} disabled={!!busy || !!ytAt} aria-label="유튜브 공개 범위" onChange={(e) => { setPrivacy(e.target.value as Privacy); setYtOk(false); }} className={FIELD}>
                  {(Object.keys(PRIVACY_NAME) as Privacy[]).map((p) => <option key={p} value={p}>{PRIVACY_NAME[p]}</option>)}
                </select>
                {ytInvalid && <p className="text-[11px] text-red-400">{ytInvalid}</p>}
                <label className="flex items-start gap-1.5 text-[11px] text-if-text">
                  <input type="checkbox" checked={ytOk} disabled={!!busy} onChange={(e) => setYtOk(e.target.checked)} className="mt-0.5" />
                  <span>{ytAt
                    ? <>이 채널에 비공개로 올리고 {new Date(ytAt).toLocaleString("ko-KR")}에 공개되도록 예약하며, AI로 만든 콘텐츠로 표시하는 것을 확인했어요.</>
                    : <>이 채널에 「{PRIVACY_NAME[privacy]}」로 올리고 AI로 만든 콘텐츠로 표시하는 것을 확인했어요.</>}</span>
                </label>
                <button type="button" onClick={toYoutube} disabled={!!busy || !ytOk || !!ytInvalid} className={ACTION}><Send className="h-3.5 w-3.5" /> {ytAt ? "유튜브 예약 공개로 올리기" : "유튜브 쇼츠로 올리기"}</button>
              </>
            ) : connect}
          </section>

          <section data-shorts-reels className="space-y-2 border-t border-if-border pt-2.5">
            <p className="text-xs font-bold text-if-text">인스타 릴스 {instagram?.state === "ok" && <span className="font-normal text-emerald-400">· @{instagram.username}</span>}</p>
            {instagram?.state === "ok" ? (
              <>
                <label className="flex items-start gap-1.5 text-[11px] text-if-text">
                  <input type="checkbox" checked={reelOk} disabled={!!busy} onChange={(e) => setReelOk(e.target.checked)} className="mt-0.5" />
                  <span>이 계정에 바로 공개 게시하고 AI로 만든 콘텐츠로 표시하는 것을 확인했어요.</span>
                </label>
                <button type="button" onClick={() => void toReels()} disabled={!!busy || !reelOk || !text.trim()} className={ACTION}><Send className="h-3.5 w-3.5" /> 인스타 릴스로 올리기</button>
                <div data-reels-schedule className="flex flex-wrap items-center gap-1.5">
                  <input type="datetime-local" value={reelAt} disabled={!!busy} aria-label="릴스 예약 시각" onChange={(e) => setReelAt(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-if-border bg-if-surface px-2 py-1.5 text-[11px] text-if-text" />
                  <button type="button" onClick={() => void toReels(reelAt)} disabled={!reelAt || !!busy || !reelOk || !text.trim()} className="rounded-lg border border-pink-500/60 px-3 py-1.5 text-[11px] font-semibold text-pink-300 disabled:opacity-40">예약하기</button>
                </div>
              </>
            ) : connect}
          </section>
          <p className="text-[11px] text-if-muted">릴스와 유튜브 모두 예약할 수 있습니다. 유튜브 예약은 지금 비공개로 올라가고, 정한 시각에 유튜브가 공개합니다.</p>
        </>
      )}

      {note && (
        <p role={note.ok ? "status" : "alert"} className={`flex flex-wrap items-center gap-1 text-[11px] ${note.ok ? "text-emerald-400" : "text-red-400"}`}>
          {note.ok && <Check className="h-3 w-3" />}{note.text}
          {note.link && <a href={note.link} target="_blank" rel="noopener noreferrer" className="underline">보러 가기</a>}
        </p>
      )}
    </div>
  );
}
