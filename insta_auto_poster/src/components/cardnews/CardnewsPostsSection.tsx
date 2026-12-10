"use client";

// 「게시글 관리」 안 카드뉴스 예약·게시 기록(v1.37, 병합 2단계) — 카드뉴스 스튜디오에서 올린 글(`cns_insta_posts`)을
// 피드 글과 같은 화면에서 보고 예약을 취소한다. 조회·취소는 카드뉴스 API(`/api/cardnews/instagram/posts`, 회원 본인 글만) 그대로.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { markCanceled, postTimeLabel, useScheduledPostCancel, type InstaPostStatus } from "@/lib/cardnews/instagram/postsClient";
import { isoToKstLocal } from "@/lib/cardnews/instagram/reschedule";
import { formatKst, kstLocalToIso } from "@/lib/cardnews/schedule";
import { rememberProjectForStudio } from "@/components/cardnews/studio/ProjectProvider";

interface CardnewsPost {
  id: string;
  project_id: string | null;
  title: string;
  page_count: number;
  status: InstaPostStatus;
  scheduled_at: string | null;
  published_at: string | null;
  permalink: string | null;
  ig_username: string | null;
  error_message: string | null;
  created_at: string;
}

const STATUS: Record<InstaPostStatus, { text: string; cls: string }> = {
  // 어두운 목록 위에서 읽히도록 밝은 글자색(889de1d76 다크 통일, 저장소 동기화 때 v1.87 새 버튼까지 맞춤)
  scheduled: { text: "예약됨", cls: "bg-sky-500/15 text-sky-300" },
  publishing: { text: "게시 중", cls: "bg-amber-500/15 text-amber-300" },
  published: { text: "게시됨", cls: "bg-emerald-500/15 text-emerald-300" },
  failed: { text: "실패", cls: "bg-red-500/15 text-red-300" },
  canceled: { text: "취소", cls: "bg-slate-500/15 text-slate-400" },
};

export function CardnewsPostsSection() {
  const [posts, setPosts] = useState<CardnewsPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // 예약 시간 변경(v1.87) — 5단계 화면과 같은 PATCH, 한 번에 한 줄만
  const [editId, setEditId] = useState<string | null>(null);
  const [editWhen, setEditWhen] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/cardnews/instagram/posts", { cache: "no-store" });
      const d = await r.json();
      if (r.ok) setPosts(d.posts ?? []);
      else setError(d.error ?? "카드뉴스 게시 기록을 불러오지 못했습니다.");
    } catch {
      setError("카드뉴스 게시 기록을 불러오지 못했습니다.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const { canceling, cancel } = useScheduledPostCancel("/api/cardnews/instagram/posts", {
    onCanceled: (id) => setPosts((cur) => (cur ? markCanceled(cur, id) : cur)),
    onError: (m) => setError(m || null),
    onSettled: () => void load(),
  });

  const pending = posts?.filter((p) => p.status === "scheduled").length ?? 0;

  // 이 기록의 카드뉴스를 스튜디오 5단계(게시 기록 칸)로 연다
  const openProject = (projectId: string) => {
    rememberProjectForStudio(projectId);
    router.push("/cardnews/export#publish-history");
  };

  async function saveReschedule(id: string) {
    const scheduledAt = kstLocalToIso(editWhen);
    if (!scheduledAt) return setError("바꿀 날짜와 시간을 정해 주세요.");
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const r = await fetch("/api/cardnews/instagram/posts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, scheduledAt }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || "예약 시간을 바꾸지 못했습니다.");
        return;
      }
      setPosts((cur) => (cur ? cur.map((p) => (p.id === id ? { ...p, scheduled_at: d.scheduledAt } : p)) : cur));
      setEditId(null);
      setNotice(`예약 시간을 ${formatKst(d.scheduledAt)}(한국 시간)으로 바꿨습니다.`);
    } catch {
      setError("저장 결과를 확인하지 못했습니다. 게시 기록에서 현재 예약 시간을 확인해 주세요.");
    } finally {
      setSaving(false);
      void load();
    }
  }

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-100">
          🎨 카드뉴스 예약·게시 기록 {pending > 0 && <span className="text-sm font-medium text-sky-400">(예약 {pending}건 대기)</span>}
        </h2>
        <Link href="/cardnews" className="text-xs font-medium text-pink-400 hover:underline">
          카드뉴스 스튜디오 열기 →
        </Link>
      </div>
      {error && <p className="mb-2 text-xs text-red-400">{error}</p>}
      {notice && <p role="status" className="mb-2 text-xs text-emerald-400">{notice}</p>}
      <div className="rounded-2xl border border-[#262c3d] bg-[#161922]">
        {posts === null ? (
          <p className="p-4 text-sm text-slate-400">불러오는 중...</p>
        ) : posts.length === 0 ? (
          <p className="p-4 text-sm text-slate-400">카드뉴스 스튜디오에서 게시하거나 예약한 기록이 없습니다(최근 30건까지 표시).</p>
        ) : (
          <ul className="divide-y divide-[#262c3d]">
            {posts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 p-4 text-xs text-slate-400">
                <span className={`rounded-full px-2 py-0.5 font-bold ${STATUS[p.status].cls}`}>{STATUS[p.status].text}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-100">{p.title || "카드뉴스"}</span>
                <span>{postTimeLabel(p)}</span>
                <span>· {p.page_count}장{p.ig_username ? ` · @${p.ig_username}` : ""}</span>
                {p.permalink && (
                  <a href={p.permalink} target="_blank" rel="noreferrer" className="font-bold text-pink-400 underline hover:text-pink-300">
                    게시물 보기
                  </a>
                )}
                {p.project_id && (
                  <button type="button" onClick={() => openProject(p.project_id!)} className="inline-flex min-h-11 items-center rounded-lg border border-[#323a52] bg-[#0d0f17] px-3 py-1.5 font-medium text-slate-200 hover:bg-[#1e2230] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400">
                    프로젝트 열기
                  </button>
                )}
                {p.status === "scheduled" && !p.error_message && editId !== p.id && (
                  <button
                    type="button"
                    disabled={!!canceling || saving}
                    onClick={() => { setEditId(p.id); setEditWhen(isoToKstLocal(p.scheduled_at)); setError(null); }}
                    className="inline-flex min-h-11 items-center rounded-lg border border-[#323a52] bg-[#0d0f17] px-3 py-1.5 font-medium text-slate-200 hover:bg-[#1e2230] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 disabled:opacity-50"
                  >
                    시간 변경
                  </button>
                )}
                {p.status === "scheduled" && (
                  <button
                    type="button"
                    disabled={!!canceling || saving}
                    onClick={() => void cancel(p.id)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-[#323a52] bg-[#0d0f17] px-3 py-1.5 font-medium text-slate-200 hover:bg-[#1e2230] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 disabled:opacity-50"
                  >
                    {canceling === p.id ? "취소하는 중..." : "예약 취소"}
                  </button>
                )}
                {p.status === "scheduled" && !p.error_message && editId === p.id && (
                  <span className="flex w-full flex-wrap items-center gap-2 pt-1">
                    <input type="datetime-local" className="min-h-11 rounded-lg border border-[#323a52] bg-[#0d0f17] px-2 text-sm text-slate-100 [color-scheme:dark]" value={editWhen} onChange={(e) => setEditWhen(e.target.value)} aria-label="바꿀 예약 날짜와 시간" />
                    <button type="button" disabled={saving} onClick={() => void saveReschedule(p.id)} className="inline-flex min-h-11 items-center rounded-lg bg-pink-700 px-3 py-1.5 font-bold text-white hover:bg-pink-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 disabled:opacity-50">
                      {saving ? "저장하는 중..." : "저장"}
                    </button>
                    <button type="button" disabled={saving} onClick={() => setEditId(null)} className="inline-flex min-h-11 items-center rounded-lg border border-[#323a52] bg-[#0d0f17] px-3 py-1.5 font-medium text-slate-200 hover:bg-[#1e2230] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400">
                      닫기
                    </button>
                    <span className="text-slate-400">한국 시간 · 10분 뒤~60일 안</span>
                  </span>
                )}
                {p.status === "scheduled" && p.error_message && <span className="text-slate-400">자동 재시도 대기 중이라 시간 변경 불가</span>}
                {(p.status === "failed" || p.status === "scheduled") && p.error_message && (
                  <span className={`w-full ${p.status === "failed" ? "text-red-400" : "text-amber-300"}`}>{p.error_message}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
