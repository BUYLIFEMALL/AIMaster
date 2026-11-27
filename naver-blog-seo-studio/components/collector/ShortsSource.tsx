"use client";
// 유튜브 쇼츠 검색·분석 — 기준 wp-blogger-auto/src/components/collector/ShortsSource.tsx 그대로(2026-11-28, SEO 스튜디오 클래스로만 바꿈).
// 검색은 회원 본인 YouTube Data API 키, 「글감 추출」 정리는 본인 Claude 키 1회.
import { useMemo, useState } from "react";
import { Play, Search, Sparkles } from "lucide-react";
import type { ShortVideo, ShortsOrder } from "@/lib/collector/types";

const GRADE_TONE: Record<string, string> = { 초대박: "g1", 대박: "g2", 떡상: "g3", 양호: "g4", 보통: "g5", 판정불가: "g6" };

function formatNumber(num: number | null): string {
  if (num === null) return "비공개";
  if (num >= 100_000_000) return `${(num / 100_000_000).toFixed(1)}억`;
  if (num >= 10_000) return `${(num / 10_000).toFixed(1)}만`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}천`;
  return num.toLocaleString();
}

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split("T")[0];
}

type Props = {
  busy: boolean;
  search: (body: Record<string, unknown>) => Promise<ShortVideo[] | null>;
  analyze: (video: ShortVideo) => Promise<boolean>;
};

export function ShortsSource({ busy, search, analyze }: Props) {
  const [query, setQuery] = useState("");
  const [dateFrom, setDateFrom] = useState(() => isoDay(-30));
  const [dateTo, setDateTo] = useState(() => isoDay(0));
  const [order, setOrder] = useState<ShortsOrder>("viewCount");
  const [minViews, setMinViews] = useState("");
  const [maxSubs, setMaxSubs] = useState("");
  const [list, setList] = useState<ShortVideo[]>([]);
  const [searching, setSearching] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const minV = minViews ? Number(minViews) : null;
    const maxS = maxSubs ? Number(maxSubs) : null;
    return list.filter((v) => (minV === null || v.views >= minV) && (maxS === null || (v.subs !== null && v.subs <= maxS)));
  }, [list, minViews, maxSubs]);

  return (
    <div className="col-form">
      <p className="col-hint">검색어로 최근 조회수가 크게 오른 쇼츠를 찾고, 시선을 끈 포인트와 시청자 반응(설명·댓글)을 분석해 블로그 글감으로 바꿉니다. 본인 YouTube Data API v3 키가 필요합니다(무료 할당량, 검색 1번 약 100유닛).</p>
      <form className="col-shorts-form" onSubmit={async (e) => {
        e.preventDefault();
        if (!query.trim() || searching) return;
        setSearching(true);
        const videos = await search({ action: "shorts_search", query: query.trim(), dateFrom, dateTo, order });
        if (videos) setList(videos);
        setSearching(false);
      }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="검색어 (예: 살림 꿀팁, 재테크, 캠핑)" className="col-input wide" aria-label="쇼츠 검색어" />
        <select value={order} onChange={(e) => setOrder(e.target.value as ShortsOrder)} className="col-input" aria-label="정렬">
          <option value="viewCount">조회수 높은 순</option>
          <option value="relevance">관련도 순</option>
          <option value="date">최신 순</option>
        </select>
        <button type="submit" disabled={searching || busy || !query.trim()} className="col-run"><Search size={15} />{searching ? "검색 중…" : "쇼츠 검색"}</button>
        <label className="col-small">시작일<input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="col-input" /></label>
        <label className="col-small">종료일<input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="col-input" /></label>
        <label className="col-small">최소 조회수<input inputMode="numeric" value={minViews} onChange={(e) => setMinViews(e.target.value.replace(/\D/g, ""))} placeholder="예: 100000" className="col-input" /></label>
        <label className="col-small">최대 구독자<input inputMode="numeric" value={maxSubs} onChange={(e) => setMaxSubs(e.target.value.replace(/\D/g, ""))} placeholder="예: 50000" className="col-input" /></label>
      </form>

      {list.length > 0 && (
        <div className="col-shorts-result">
          <div className="col-row between"><h3>쇼츠 검색 결과 ({filtered.length}건)</h3><span className="col-small">등급 = 조회수 ÷ 구독자</span></div>
          <div className="col-shorts-grid">
            {filtered.map((video) => (
              <div key={video.id} className="col-short">
                <div className="col-short-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {video.thumbnail && <img src={video.thumbnail} alt={video.title} />}
                  <span className={`col-grade ${GRADE_TONE[video.grade] ?? "g6"}`}>{video.grade}</span>
                </div>
                <div className="col-short-body">
                  <p className="col-short-title">{video.title}</p>
                  <p className="col-small">{video.channelName} • {video.publishedAt.slice(0, 10)}</p>
                  <div className="col-row">
                    <span className="col-tag">👁️ {formatNumber(video.views)}</span>
                    <span className="col-tag">👥 {formatNumber(video.subs)}</span>
                    {video.vsRatio && <span className="col-tag strong">{video.vsRatio.toFixed(1)}배</span>}
                  </div>
                  <div className="col-row">
                    <a href={`https://www.youtube.com/shorts/${video.id}`} target="_blank" rel="noreferrer" className="col-small"><Play size={10} /> 보기</a>
                    <button type="button" disabled={analyzingId !== null || busy} onClick={async () => { setAnalyzingId(video.id); await analyze(video); setAnalyzingId(null); }} className="col-run small">
                      <Sparkles size={12} />{analyzingId === video.id ? "분석 중…" : "글감 추출"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
