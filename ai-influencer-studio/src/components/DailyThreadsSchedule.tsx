"use client";

// 매일 같은 시각 묶음 예약(쓰레드, A안) — 2026-11-24, CC-SNS-01, 주인님 결정 「A안, 게시물마다 다른 글, 14일」.
// 사진 N장(최대 14)을 고르면 하루 하나씩 같은 시각에 올린다. 글은 사진마다 만들 때 저장된 캡션을 쓰고,
// 없는 사진만 회원이 「AI로 만들기」를 눌러 회원 본인 키로 만든다(누를 때만 비용). 플랜 docs/PLAN_20261124_DAILY_REPEAT_SCHEDULE.md
// 2026-11-29 릴스 추가(주인님 「이미 만든 영상 사용」): 작업 갤러리에 보관된 완성 AI 영상을 하루 하나씩. 업로드 없이 영상 번호만 보내고 서버가 게시용 사본을 만든다(새 생성 0).
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, RefreshCw, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MAX_INSTA_PHOTOS } from "@/lib/instagram/feedImage";
import { DAILY_MAX_DAYS, dailySlots, dailyTextLength, dailyTextMax, fitDailyText, type DailyPlatform } from "@/lib/dailySchedule";
import { readCaptionResponse } from "@/lib/captionNotice";
import { textOnlyConfig } from "@/lib/requestBody";
import type { InfluencerConfig } from "@/types/influencer";
import { toFeedJpeg } from "./InstagramPublishPanel";

export type DailyPhoto = { id: string; url: string; thumb?: string; label: string; personaId?: string; caption: string; config?: InfluencerConfig };
type Props = { photos: DailyPhoto[]; username: string };

const pad = (n: number) => String(n).padStart(2, "0");
/** 내일 날짜(한국 시간) */
function tomorrowKst(): string {
  const d = new Date(Date.now() + 9 * 3600_000 + 24 * 3600_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

type Mode = DailyPlatform | "reels";
type VideoRow = { id: string; state: string; url?: string; createdAt: number; photoId?: string };

export function DailyThreadsSchedule({ photos, username }: Props) {
  const [open, setOpen] = useState(false);
  /** 2026-11-24 인스타 피드 추가, 2026-11-29 릴스(보관된 AI 영상) 추가 */
  const [mode, setMode] = useState<Mode>("threads");
  /** 글 길이 규칙: 릴스는 인스타와 같은 2200자 */
  const platform: DailyPlatform = mode === "threads" ? "threads" : "insta";
  const where = mode === "threads" ? `@${username} 쓰레드` : mode === "insta" ? "연결된 인스타그램 피드" : "연결된 인스타그램 릴스";
  const [videos, setVideos] = useState<VideoRow[] | null>(null);
  useEffect(() => {
    if (mode !== "reels" || videos) return;
    let alive = true;
    fetch("/api/video-ai", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null)
      .then((d: { items?: VideoRow[] } | null) => { if (alive) setVideos((d?.items ?? []).filter((v) => v.state === "done" && !!v.url)); });
    return () => { alive = false; };
  }, [mode, videos]);
  /** 릴스 후보: 완성 영상. 글·페르소나는 그 영상을 만든 사진에서 가져온다(없으면 직접 쓰기) */
  const reelChoices: DailyPhoto[] = (videos ?? []).map((v) => {
    const src = photos.find((p) => p.id === v.photoId);
    return { id: v.id, url: v.url as string, label: new Date(v.createdAt).toLocaleString("ko-KR"), personaId: src?.personaId, caption: src?.caption ?? "", config: src?.config };
  });
  const choices = mode === "reels" ? reelChoices : photos;
  const [picked, setPicked] = useState<string[]>([]);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [startDate, setStartDate] = useState(tomorrowKst);
  const [time, setTime] = useState("09:00");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const chosen = picked.map((id) => choices.find((p) => p.id === id)).filter((p): p is DailyPhoto => !!p);
  const textOf = (p: DailyPhoto) => texts[p.id] ?? fitDailyText(platform, p.caption);
  const max = dailyTextMax(platform);
  const plan = useMemo(() => (chosen.length ? dailySlots(startDate, time, chosen.length) : null), [chosen.length, startDate, time]);
  const missing = chosen.filter((p) => !textOf(p).trim());
  const tooLong = chosen.some((p) => dailyTextLength(platform, textOf(p).trim()) > max);
  const canSubmit = !!chosen.length && !!plan?.ok && !missing.length && !tooLong && confirmed && !busy;

  const toggle = (id: string) => {
    setConfirmed(false);
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= DAILY_MAX_DAYS ? cur : [...cur, id]));
  };

  /** 글이 없는 사진만 AI로(회원 본인 키, 누를 때만) */
  async function makeMissing() {
    setError("");
    try {
      for (let i = 0; i < missing.length; i++) {
        const p = missing[i];
        setBusy(`AI로 글 만드는 중... (${i + 1}/${missing.length})`);
        const res = await fetch("/api/generate-caption", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ config: textOnlyConfig(p.config ?? {}) }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "글을 만들지 못했습니다.");
        const text = fitDailyText(platform, readCaptionResponse(data).captions[0] ?? "");
        if (!text) throw new Error("AI가 글을 돌려주지 않았습니다. 직접 적어 주세요.");
        setTexts((cur) => ({ ...cur, [p.id]: text }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "글을 만들지 못했습니다.");
    } finally {
      setBusy("");
    }
  }

  async function submit() {
    if (!plan?.ok) return;
    setError("");
    setDone("");
    try {
      if (mode === "reels") {
        // 업로드 없음: 영상 번호만 보내면 서버가 게시용 사본을 만든다(어느 단계든 실패하면 0건 저장)
        setBusy("예약 저장 중...");
        setConfirmed(false);
        const items = chosen.map((p) => ({ videoId: p.id, text: textOf(p).trim(), personaId: p.personaId }));
        const res = await fetch("/api/platform-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "schedule_daily", platform: "reels", items, slots: plan.slots }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "예약을 저장하지 못했습니다.");
        setDone(`${where}에 ${chosen.length}일 예약했습니다 — ${new Date(plan.slots[0]).toLocaleString("ko-KR")}부터 매일 ${time}에 영상 하나씩 올라갑니다. 작업 갤러리 활동 기록에서 하나씩 확인·취소할 수 있습니다(취소해도 원본 영상은 남습니다).`);
        setPicked([]);
        setTexts({});
        return;
      }
      setBusy("사진 준비 중...");
      const blobs: Blob[] = [];
      for (const p of chosen) blobs.push(await toFeedJpeg(p.url, "original"));
      setBusy("사진 올리는 중...");
      const supabase = createClient();
      const paths: string[] = [];
      // 사진 올리기 준비는 한 번에 10장까지 → 나눠서
      for (let i = 0; i < blobs.length; i += MAX_INSTA_PHOTOS) {
        const part = blobs.slice(i, i + MAX_INSTA_PHOTOS);
        const up = await fetch("/api/instagram/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count: part.length }) });
        const upData = await up.json().catch(() => ({}));
        if (!up.ok) throw new Error(upData.error || "사진을 올릴 준비를 하지 못했습니다.");
        const uploads = upData.uploads as { path: string; token: string }[];
        for (let j = 0; j < uploads.length; j++) {
          const { error: e } = await supabase.storage.from("insta-post-images").uploadToSignedUrl(uploads[j].path, uploads[j].token, part[j], { contentType: "image/jpeg" });
          if (e) throw new Error("사진을 올리지 못했습니다. 네트워크를 확인해 주세요.");
          paths.push(uploads[j].path);
        }
      }
      setBusy("예약 저장 중...");
      setConfirmed(false);
      const items = chosen.map((p, i) => ({ path: paths[i], text: textOf(p).trim(), personaId: p.personaId }));
      const res = await fetch("/api/platform-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "schedule_daily", platform, items, slots: plan.slots }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "예약을 저장하지 못했습니다.");
      const first = new Date(plan.slots[0]).toLocaleString("ko-KR");
      setDone(`${where}에 ${chosen.length}일 예약했습니다 — ${first}부터 매일 ${time}에 하나씩 올라갑니다. ${platform === "threads" ? "작업 갤러리 활동 기록" : "인스타 게시 칸의 게시 기록"}에서 확인·취소할 수 있습니다.`);
      setPicked([]);
      setTexts({});
    } catch (e) {
      setError(e instanceof Error ? e.message : "예약하지 못했습니다.");
    } finally {
      setBusy("");
    }
  }

  if (!open) {
    return (
      <button type="button" data-daily-open onClick={() => setOpen(true)} className="w-full rounded-lg border border-dashed border-pink-500/50 px-3 py-2 text-[11px] font-semibold text-pink-300 flex items-center justify-center gap-1">
        <CalendarDays className="h-3.5 w-3.5" /> 매일 같은 시각으로 며칠 치 한 번에 예약 (최대 {DAILY_MAX_DAYS}일)
      </button>
    );
  }

  return (
    <div data-daily-schedule className="space-y-2 rounded-xl border border-pink-500/40 bg-pink-500/5 p-3">
      <p className="text-[11px] font-bold text-if-text flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5 text-pink-400" /> 매일 예약 — 고른 순서대로 하루 한 장씩, 사진마다 다른 글</p>
      <div role="radiogroup" aria-label="매일 예약 플랫폼" className="flex gap-1.5 text-[11px]">
        {(["threads", "insta", "reels"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={mode === k} data-daily-platform={k} disabled={!!busy}
            onClick={() => { if ((k === "reels") !== (mode === "reels")) setPicked([]); setMode(k); setTexts({}); setConfirmed(false); }}
            className={`rounded-lg border px-2.5 py-1 font-semibold ${mode === k ? "border-pink-500 bg-pink-500/15 text-pink-200" : "border-if-border text-if-muted"}`}>
            {k === "threads" ? "쓰레드" : k === "insta" ? "인스타 피드" : "릴스(AI 영상)"}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-if-muted">{mode === "reels"
        ? "작업 갤러리에 보관된 완성 AI 영상을 고른 순서대로 하루 하나씩 올립니다. 새 영상을 만들지 않습니다(비용 없음). 글은 그 영상을 만든 사진의 캡션을 쓰고, 고칠 수 있습니다."
        : "같은 글을 매일 반복하지 않습니다. 글은 그 사진을 만들 때 저장된 캡션을 쓰고, 고칠 수 있습니다."} ({chosen.length}/{DAILY_MAX_DAYS}일)</p>
      {mode === "reels" && !videos && <p data-daily-videos-loading className="text-[11px] text-if-muted">영상 목록을 불러오는 중...</p>}
      {mode === "reels" && videos && !videos.length && <p data-daily-videos-empty className="text-[11px] text-if-muted">완성된 AI 영상이 없습니다. 쇼츠·릴스 칸의 「AI로 움직이는 영상」에서 먼저 만들어 주세요.</p>}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {choices.map((p) => {
          const order = picked.indexOf(p.id);
          return (
            <button key={p.id} type="button" data-daily-photo={mode === "reels" ? undefined : true} data-daily-video={mode === "reels" ? p.id : undefined} title={p.label} disabled={!!busy} onClick={() => toggle(p.id)}
              className={`relative shrink-0 w-12 h-12 rounded-lg overflow-hidden border-2 ${order >= 0 ? "border-pink-500" : "border-if-border opacity-60"}`}>
              {mode === "reels"
                ? <video src={p.url} muted playsInline preload="metadata" aria-label={p.label} className="w-full h-full object-cover" />
                : <img src={p.thumb ?? p.url} alt={p.label} loading="lazy" className="w-full h-full object-cover" />}
              {order >= 0 && <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-0.5 rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center">{order + 1}</span>}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-if-text">
        <label className="flex items-center gap-1">시작 날짜 <input type="date" value={startDate} disabled={!!busy} aria-label="매일 예약 시작 날짜" onChange={(e) => { setStartDate(e.target.value); setConfirmed(false); }} className="rounded-lg border border-if-border bg-if-surface px-2 py-1" /></label>
        <label className="flex items-center gap-1">매일 <input type="time" value={time} disabled={!!busy} aria-label="매일 올릴 시각" onChange={(e) => { setTime(e.target.value); setConfirmed(false); }} className="rounded-lg border border-if-border bg-if-surface px-2 py-1" /></label>
        <span className="text-if-muted">(한국 시간)</span>
      </div>
      {plan && !plan.ok && <p role="alert" className="text-[11px] text-red-400">{plan.error}</p>}
      {chosen.length > 0 && plan?.ok && (
        <ol data-daily-preview className="space-y-1.5">
          {chosen.map((p, i) => {
            const t = textOf(p);
            const len = dailyTextLength(platform, t.trim());
            return (
              <li key={p.id} className="flex gap-2 rounded-lg border border-if-border bg-if-surface p-1.5">
                {mode === "reels"
                  ? <video src={p.url} muted playsInline preload="metadata" className="h-10 w-10 shrink-0 rounded object-cover" />
                  : <img src={p.thumb ?? p.url} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[10px] text-if-muted">{new Date(plan.slots[i]).toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" })}</p>
                  <textarea value={t} rows={2} disabled={!!busy} aria-label={`${i + 1}일째 글`} onChange={(e) => { setTexts((cur) => ({ ...cur, [p.id]: e.target.value })); setConfirmed(false); }}
                    placeholder="글이 없습니다 — 직접 쓰거나 아래 「AI로 만들기」" className="w-full rounded border border-if-border bg-if-raised px-2 py-1 text-[11px] text-if-text" />
                  {len > max && <p className="text-[10px] text-red-400">{len}/{max}자 — 줄여 주세요</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {missing.length > 0 && (
        <button type="button" data-daily-ai onClick={() => void makeMissing()} disabled={!!busy} className="w-full rounded-lg border border-amber-500/60 px-3 py-1.5 text-[11px] font-semibold text-amber-300 flex items-center justify-center gap-1 disabled:opacity-50">
          <Sparkles className="h-3.5 w-3.5" /> 글 없는 {missing.length}장 AI로 만들기 (회원 키, 1장에 1번 호출)
        </button>
      )}
      <label className="flex items-start gap-1.5 text-[11px] text-if-text">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={!!busy || !chosen.length} className="mt-0.5" />
        <span>{where}에 위 {chosen.length}개가 정한 날짜·시각에 하나씩 공개로 올라가는 것을 확인했어요.</span>
      </label>
      <div className="flex gap-1.5">
        <button type="button" data-daily-submit onClick={() => void submit()} disabled={!canSubmit}
          className="flex-1 rounded-lg if-gradient px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 flex items-center justify-center gap-1">
          {busy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <CalendarDays className="h-3.5 w-3.5" />}
          <span>{busy || `${chosen.length}일 예약 만들기`}</span>
        </button>
        <button type="button" onClick={() => setOpen(false)} disabled={!!busy} className="rounded-lg border border-if-border px-3 py-2 text-[11px] text-if-muted">닫기</button>
      </div>
      {error && <p role="alert" className="text-[11px] text-red-400">{error}</p>}
      {done && <p role="status" className="text-[11px] text-emerald-400">{done}</p>}
    </div>
  );
}
