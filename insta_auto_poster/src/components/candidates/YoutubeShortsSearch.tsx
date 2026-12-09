"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import type { ShortVideo } from "@/lib/youtube/youtubeShorts";
import type { CandidateMember } from "./CandidateCollector";

const PRESETS = [
  { label: "지금 떡상", days: 7, minViews: "50000", maxSubs: "" },
  { label: "작은 채널 대박", days: 30, minViews: "10000", maxSubs: "50000" },
  { label: "급상승", days: 1, minViews: "5000", maxSubs: "" },
] as const;
const selectClass = "min-h-11 w-full rounded-xl border border-[#262c3d] bg-[#0d0f17] px-3 text-sm text-slate-100";
const formatNumber = new Intl.NumberFormat("ko-KR");
const formatDate = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeZone: "Asia/Seoul" });

function kstDay(daysAgo: number) {
  return new Date(Date.now() + 9 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

export function YoutubeShortsSearch({ hasYoutubeKey, identity }: { hasYoutubeKey: boolean; identity: CandidateMember }) {
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState(() => kstDay(30));
  const [to, setTo] = useState(() => kstDay(0));
  const [order, setOrder] = useState("viewCount");
  const [duration, setDuration] = useState("180");
  const [minViews, setMinViews] = useState("");
  const [maxSubs, setMaxSubs] = useState("");
  const [videos, setVideos] = useState<ShortVideo[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [keyProblem, setKeyProblem] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const filtered = (videos ?? [])
    .filter(video => (!duration || (video.durationSec > 0 && video.durationSec <= Number(duration)))
      && (!minViews || video.views >= Number(minViews))
      && (!maxSubs || (video.subs !== null && video.subs <= Number(maxSubs))))
    .sort((a, b) => b.viralScore - a.viralScore);

  function applyPreset({ days, minViews, maxSubs }: (typeof PRESETS)[number]) {
    setFrom(kstDay(days));
    setTo(kstDay(0));
    setDuration("180");
    setMinViews(minViews);
    setMaxSubs(maxSubs);
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { ticket, isCurrent, reject } = identity;
    if (!hasYoutubeKey || pending.current || !query.trim() || !isCurrent(ticket)) return;
    if (from && to && from > to) {
      setError("게시 종료일은 시작일 이후로 설정해 주세요.");
      return;
    }

    const request = new AbortController();
    pending.current = request;
    setError("");
    setVideos(null);
    setKeyProblem(false);
    setSearching(true);
    const current = () => !request.signal.aborted && isCurrent(ticket);
    try {
      const response = await fetch("/api/candidates/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json", [EXPECTED_MEMBER_HEADER]: ticket.owner },
        body: JSON.stringify({ query, dateFrom: from, dateTo: to, order }),
        signal: request.signal,
      });
      if (!current()) return;
      if (response.status === 401 || response.status === 409) {
        reject(ticket);
        return;
      }
      const result = await response.json() as { videos?: ShortVideo[]; error?: string; needKey?: boolean };
      if (!current()) return;
      if (!response.ok || !result.videos) {
        setError(result.error ?? "검색 결과를 불러오지 못했습니다.");
        setKeyProblem(result.needKey === true);
        return;
      }
      setVideos(result.videos);
    } catch {
      if (current()) setError("검색 결과를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      pending.current = null;
      if (current()) setSearching(false);
    }
  }

  return (
    <section className="space-y-4" aria-label="유튜브 떡상 콘텐츠 조회">
      <p className="text-sm text-slate-300">키워드로 짧은 영상을 찾고 조회수, 구독자 대비 조회수, 떡상 점수를 비교합니다.</p>
      {(!hasYoutubeKey || keyProblem) && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          <Link href="/settings#youtube-api-key" className="font-semibold underline">API키등록·플랫폼연동</Link>에서 회원님의 YouTube Data API 키를 확인해 주세요.
        </p>
      )}

      <form onSubmit={search} className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="flex-1 space-y-1 text-xs font-semibold text-slate-200">
            <span>유튜브 검색어</span>
            <Input className="min-h-11" value={query} onChange={event => setQuery(event.target.value)} maxLength={100} required placeholder="예: 홈카페, 재테크" />
          </label>
          <Button type="submit" className="min-h-11" disabled={!hasYoutubeKey || searching || !query.trim()} aria-busy={searching}>
            {searching ? "검색 중…" : "유튜브 검색"}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map(preset => (
            <button key={preset.label} type="button" onClick={() => applyPreset(preset)}
              className="min-h-11 rounded-lg border border-[#2e3c54] px-3 text-xs font-semibold text-pink-200 hover:bg-[#253045]">
              {preset.label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1 text-xs font-semibold text-slate-200">
            <span>게시 시작일</span>
            <Input className="min-h-11 min-w-0" type="date" value={from} onChange={event => setFrom(event.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-200">
            <span>게시 종료일</span>
            <Input className="min-h-11 min-w-0" type="date" value={to} onChange={event => setTo(event.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-200">
            <span>검색 기준</span>
            <select className={selectClass} value={order} onChange={event => setOrder(event.target.value)}>
              <option value="viewCount">조회수</option>
              <option value="relevance">관련도</option>
              <option value="date">최신 게시</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-slate-400">검색할 때 회원님의 YouTube API 할당량이 사용됩니다.</p>
      </form>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs font-semibold text-slate-200">
          <span>영상 길이</span>
          <select className={selectClass} value={duration} onChange={event => setDuration(event.target.value)}>
            <option value="60">1분 이내</option>
            <option value="180">3분 이내</option>
            <option value="">전체 검색 결과</option>
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold text-slate-200">
          <span>최소 조회수</span>
          <Input className="min-h-11" type="number" min="0" value={minViews} onChange={event => setMinViews(event.target.value)} />
        </label>
        <label className="space-y-1 text-xs font-semibold text-slate-200">
          <span>최대 구독자</span>
          <Input className="min-h-11" type="number" min="0" value={maxSubs} onChange={event => setMaxSubs(event.target.value)} />
        </label>
      </div>

      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      {videos && (
        <p role="status" className="text-sm text-slate-300">
          {!videos.length ? "검색 결과가 없습니다. 검색어나 기간을 바꿔 보세요."
            : !filtered.length ? "필터 조건과 일치하는 영상이 없습니다."
              : `${filtered.length}개 / 검색 결과 ${videos.length}개 · 떡상 점수순`}
        </p>
      )}
      {filtered.length > 0 && <ul className="space-y-2">
        {filtered.map(video => (
          <li key={video.id} className="flex flex-col gap-3 rounded-xl border border-[#2b3850] bg-[#0d0f17] p-3 sm:flex-row">
            <a className="shrink-0" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer" aria-label={`${video.title} 유튜브에서 보기`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's fixed thumbnail host. */}
              <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" loading="lazy" width={144} height={81} className="rounded-lg object-cover" />
            </a>
            <div className="min-w-0 flex-1 space-y-1">
              <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer"
                className="inline-block break-words text-sm font-semibold text-slate-100 hover:text-pink-200 hover:underline">
                {video.title}
              </a>
              <p className="break-words text-xs text-slate-400">
                {video.channelName}{Number.isFinite(Date.parse(video.publishedAt)) ? ` · ${formatDate.format(new Date(video.publishedAt))}` : ""}
              </p>
              <p className="text-xs text-slate-300">
                조회수 {formatNumber.format(video.views)}회 · 구독자 {video.subs === null ? "비공개" : formatNumber.format(video.subs)}
                {video.vsRatio === null ? "" : ` · 구독자 대비 ${video.vsRatio.toFixed(1)}배`}
              </p>
              <p className="text-xs font-semibold text-pink-200">{video.grade} · 떡상 점수 {video.viralScore}</p>
            </div>
          </li>
        ))}
      </ul>}
    </section>
  );
}
