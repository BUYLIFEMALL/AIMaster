"use client";

// 갤러리에서 고른 페르소나의 인스타 게시·예약 기록(2026-11-23)
import { ExternalLink } from "lucide-react";
import { formatKst } from "@/lib/instagram/schedule";

export type GalleryPost = {
  id: string;
  caption?: string | null;
  status: string;
  scheduled_at: string | null;
  published_at: string | null;
  created_at: string;
  permalink: string | null;
  image_paths?: string[] | null;
};

const STATUS: Record<string, string> = { scheduled: "예약됨", publishing: "게시 중", published: "게시됨", failed: "실패", canceled: "취소" };

export function PersonaPosts({ posts }: { posts: GalleryPost[] | null }) {
  return (
    <section data-persona-posts className="space-y-2 rounded-2xl border border-if-border bg-if-surface p-3">
      <h2 className="text-sm font-bold text-if-text">인스타 게시·예약 기록</h2>
      <p className="text-[11px] text-if-muted break-keep">최근 30건 중에서 보여 줍니다. 쓰레드·유튜브·릴스 기록은 아래에 따로 있습니다.</p>
      {posts === null ? (
        <p className="text-xs text-if-muted">게시 기록을 확인하지 못했거나 불러오는 중입니다.</p>
      ) : posts.length === 0 ? (
        <p className="text-xs text-if-muted">아직 기록이 없습니다.</p>
      ) : (
        <ul className="max-h-64 space-y-1.5 overflow-y-auto">
          {posts.map((p) => (
            <li key={p.id} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-if-raised px-3 py-2 text-[11px]">
              <span className="font-bold text-emerald-300">{STATUS[p.status] ?? p.status}</span>
              <span className="text-if-muted">{formatKst(p.published_at ?? p.scheduled_at ?? p.created_at)}</span>
              <span className="min-w-0 flex-1 truncate text-if-text">{p.caption}</span>
              {p.permalink?.startsWith("https://") && (
                <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-300 hover:underline">보기 <ExternalLink className="h-3 w-3" /></a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
