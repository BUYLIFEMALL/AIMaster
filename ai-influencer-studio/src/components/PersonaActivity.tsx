"use client";

// 작업 갤러리 — 고른 캐릭터의 최근 7일 플랫폼별 게시 수, 쓰레드·유튜브·릴스 기록, 완성 AI 영상(2026-11-23, CC-SNS-01, 주인님 개선 제안 승인)
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { formatKst } from "@/lib/instagram/schedule";
import { videosForGroup, weekCounts, type WeekCounts } from "@/lib/platformPosts";
import { inGroup } from "@/lib/personaGroups";
import type { VideoItem } from "@/lib/video/videoChoices";
import type { GalleryPost } from "./PersonaPosts";

type PlatformPost = {
  id: string; platform: string; persona_id: string | null; status: string; privacy: string | null;
  text_excerpt: string; post_url: string | null; error_message: string | null; published_at: string | null; created_at: string;
};
type Props = { group: string | null; items: { id: string; config?: { personaId?: string } }[]; insta: GalleryPost[] | null };

const BARS: { key: keyof WeekCounts; name: string; color: string }[] = [
  { key: "instagram", name: "인스타", color: "bg-pink-500" },
  { key: "threads", name: "쓰레드", color: "bg-slate-300" },
  { key: "youtube", name: "유튜브", color: "bg-red-500" },
  { key: "reels", name: "릴스", color: "bg-violet-500" },
];
const NAME: Record<string, string> = { threads: "쓰레드", youtube: "유튜브", reels: "릴스" };
const PRIVACY: Record<string, string> = { private: "비공개", unlisted: "일부 공개", public: "공개" };

export function PersonaActivity({ group, items, insta }: Props) {
  const [posts, setPosts] = useState<PlatformPost[] | null>(null);
  const [videos, setVideos] = useState<VideoItem[] | null>(null);

  useEffect(() => {
    let alive = true;
    const get = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null);
    void get("/api/platform-posts").then((d) => { if (alive) setPosts(d?.posts ?? null); });
    void get("/api/video-ai").then((d) => { if (alive) setVideos(d?.items ?? null); });
    return () => { alive = false; };
  }, []);

  const counts = weekCounts(posts ?? [], insta ?? [], group);
  const max = Math.max(1, ...Object.values(counts));
  const mine = (posts ?? []).filter((p) => inGroup(p.persona_id ?? undefined, group));
  const clips = videos ? videosForGroup(videos, items, group) : [];

  return (
    <section data-persona-activity className="space-y-3 rounded-2xl border border-if-border bg-if-surface p-3">
      <div>
        <h2 className="text-sm font-bold text-if-text">최근 7일 플랫폼별 게시</h2>
        <div data-week-bars className="mt-2 grid grid-cols-4 gap-2">
          {BARS.map((b) => (
            <div key={b.key} data-week-bar={b.key} className="flex flex-col items-center gap-1">
              <div className="flex h-16 w-full items-end justify-center rounded-lg bg-if-raised">
                <div className={`w-6 rounded-t ${b.color}`} style={{ height: `${Math.round((counts[b.key] / max) * 100)}%`, minHeight: counts[b.key] ? 4 : 0 }} />
              </div>
              <span className="text-[11px] text-if-muted">{b.name} <b className="text-if-text">{counts[b.key]}</b></span>
            </div>
          ))}
        </div>
        {posts === null && <p className="mt-1 text-[11px] text-if-muted">쓰레드·유튜브·릴스 기록을 불러오지 못했거나 불러오는 중입니다.</p>}
      </div>

      <div>
        <h2 className="text-sm font-bold text-if-text">쓰레드·유튜브·릴스 기록</h2>
        {mine.length === 0 ? (
          <p className="mt-1 text-xs text-if-muted">아직 기록이 없습니다. 이 앱에서 올리면 여기에 쌓입니다(30일 보관).</p>
        ) : (
          <ul className="mt-1.5 max-h-56 space-y-1.5 overflow-y-auto">
            {mine.map((p) => (
              <li key={p.id} data-platform-post className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-if-raised px-3 py-2 text-[11px]">
                <span className="font-bold text-sky-300">{NAME[p.platform] ?? p.platform}</span>
                <span className={p.status === "failed" ? "text-red-400" : "text-emerald-400"}>{p.status === "failed" ? "실패" : p.privacy ? PRIVACY[p.privacy] : "게시됨"}</span>
                <span className="text-if-muted">{formatKst(p.published_at ?? p.created_at)}</span>
                <span className="min-w-0 flex-1 truncate text-if-text">{p.status === "failed" ? p.error_message : p.text_excerpt}</span>
                {p.post_url?.startsWith("https://") && (
                  <a href={p.post_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-300 hover:underline">보기 <ExternalLink className="h-3 w-3" /></a>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="text-sm font-bold text-if-text">AI 영상</h2>
        {clips.length === 0 ? (
          <p className="mt-1 text-xs text-if-muted">{videos === null ? "영상 목록을 불러오지 못했거나 불러오는 중입니다." : "완성된 AI 영상이 없습니다. 올리기 → 쇼츠·릴스에서 만들 수 있습니다."}</p>
        ) : (
          <div data-gallery-videos className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {clips.map((v) => (
              <figure key={v.id} data-gallery-video className="min-w-0 space-y-1">
                <video src={v.url} controls muted playsInline preload="metadata" className="aspect-[9/16] w-full rounded-lg bg-black object-cover" />
                <figcaption className="truncate text-[10px] text-if-muted">{v.seconds}초 · {new Date(v.createdAt).toLocaleDateString("ko-KR")}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
