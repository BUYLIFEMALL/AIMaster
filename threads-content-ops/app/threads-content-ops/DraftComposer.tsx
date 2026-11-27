"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, ExternalLink, FilePenLine, FolderCog, FolderInput, ImagePlus, List, LoaderCircle, Pencil, RotateCcw, Upload, X } from "lucide-react";
import RetentionNotice from "./RetentionNotice";
import ScheduleCalendarView from "./ScheduleCalendarView";
import { retentionDaysLeft } from "@/threads-content-ops/lib/retention";
import { POST_STATUS, POST_STATUSES, safePostLink, type PostCounts, type PostStatus } from "@/threads-content-ops/lib/postStatus";
import ViralCategoryManager, { type ViralCategory } from "./ViralCategoryManager";
import { moveDrafts, runDraftAction } from "./web-actions";
import { FreePhotoPicker } from "./FreePhotoPicker";
import SendToWorkspaceButton from "./SendToWorkspaceButton";
import {
  MAX_MEDIA,
  MEDIA_BUCKET,
  MEDIA_RETENTION_DAYS,
  formatMediaSize,
  imageExtensionForFile,
  memberMediaFolder,
  partitionImageUploadFiles,
  type PostMedia,
} from "@/threads-content-ops/lib/media";
import { IS_STANDALONE } from "@/threads-content-ops/lib/deployment";
import { createClient } from "@/lib/supabase/client";

type Account = { id: string; username: string | null };
type Draft = {
  id: string; body: string; created_at: string; account_id: string; status: string;
  scheduled_at: string | null; error_message: string | null; category_id?: string | null;
  published_at?: string | null; permalink?: string | null;
  media?: PostMedia[];
};
type ActionResult = { ok: true } | { ok: false; error: string };
type Run = (task: () => Promise<ActionResult>, success: string) => Promise<boolean>;
const buttonClass = "inline-flex min-h-11 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50";

function CategoryChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" role="tab" aria-selected={active} onClick={onClick} className={`inline-flex min-h-11 items-center rounded-full px-3.5 py-2 text-xs font-semibold ${active ? "bg-neutral-900 text-[#ffffff]" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"}`}>{children}</button>;
}

function localDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function DraftComposer({ accounts, drafts, categories, postCounts }: {
  accounts: Account[]; drafts: Draft[]; categories: ViralCategory[]; postCounts: Record<keyof PostCounts, number | null>;
}) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [managing, setManaging] = useState(false);
  const manageBtnRef = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  const categoryIds = useMemo(() => new Set(categories.map((item) => item.id)), [categories]);
  const categoryOf = (draft: Draft) => (draft.category_id && categoryIds.has(draft.category_id) ? draft.category_id : null);
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { none: 0 };
    for (const draft of drafts) {
      const key = draft.category_id && categoryIds.has(draft.category_id) ? draft.category_id : "none";
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [drafts, categoryIds]);
  const visibleDrafts = drafts.filter((draft) => (statusFilter === "all" || draft.status === statusFilter)
    && (categoryFilter === "all" || (categoryFilter === "none" ? !categoryOf(draft) : categoryOf(draft) === categoryFilter)));
  const run: Run = async (task, success) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setMessage(null);
    try {
      const result = await task();
      setMessage(result.ok ? { ok: true, text: success } : { ok: false, text: result.error });
      return result.ok;
    } catch {
      setMessage({ ok: false, text: "요청 결과를 확인하지 못했습니다. 발행을 다시 누르기 전에 목록과 Threads 계정에서 게시 여부를 확인해 주세요." });
      return false;
    } finally { lock.current = false; setBusy(false); router.refresh(); }
  };

  return <div className="space-y-4">
    <RetentionNotice scope="manage" />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <QueueMetric label="검토 대기" value={postCounts.draft} tone="text-sky-700" />
      <QueueMetric label="예약 대기" value={postCounts.scheduled} tone="text-amber-700" />
      <QueueMetric label="재검토 필요" value={postCounts.failed} tone="text-rose-700" />
      <QueueMetric label="포스팅완료" value={postCounts.published} tone="text-emerald-700" />
    </div>
    {postCounts.publishing !== null && postCounts.publishing > 0 && <p className="text-sm font-semibold text-violet-700">포스팅 중 {postCounts.publishing}건 · 아래 목록에서 진행 상태를 확인하세요.</p>}
    {message && <p role={message.ok ? "status" : "alert"} className={`rounded-xl border p-3 text-sm ${message.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}>{message.text}</p>}
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold text-neutral-900"><FilePenLine size={18} className="text-amber-600" />콘텐츠 보관함</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-neutral-300 bg-neutral-50 p-0.5" role="group" aria-label="보관함 보기 형식">
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                viewMode === "list" ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              <List size={14} />목록 보기
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "calendar"}
              onClick={() => setViewMode("calendar")}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                viewMode === "calendar" ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              <CalendarDays size={14} />예약 캘린더
            </button>
          </div>
          {viewMode === "list" && (
            <select aria-label="콘텐츠 상태 필터" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-800"><option value="all">전체 상태</option>{POST_STATUSES.map((status) => <option key={status} value={status}>{POST_STATUS[status].label}</option>)}</select>
          )}
        </div>
      </div>
      <p className="mt-2 text-xs text-neutral-500">수정 버튼으로 본문을 고친 뒤 저장하거나 지금 발행하세요. 예약 캘린더에서 월간·주간 발행 일정을 한눈에 확인할 수 있습니다.</p>
      {drafts.length >= 300 && <p className="mt-2 text-xs text-neutral-500">목록과 카테고리 건수는 최근 콘텐츠 300건 기준이며, 위 상태별 집계는 전체 콘텐츠 기준입니다.</p>}
      <div className="my-4 flex flex-wrap items-center gap-2" role="tablist" aria-label="카테고리 필터">
        <CategoryChip active={categoryFilter === "all"} onClick={() => setCategoryFilter("all")}>전체 ({drafts.length})</CategoryChip>
        {categories.map((item) => <CategoryChip key={item.id} active={categoryFilter === item.id} onClick={() => setCategoryFilter(item.id)}>{item.name} ({categoryCounts[item.id] ?? 0})</CategoryChip>)}
        <CategoryChip active={categoryFilter === "none"} onClick={() => setCategoryFilter("none")}>미분류 ({categoryCounts.none ?? 0})</CategoryChip>
        <button ref={manageBtnRef} type="button" onClick={() => setManaging(true)} className={`${buttonClass} ml-auto inline-flex items-center gap-1`}><FolderCog size={13} />카테고리 관리</button>
      </div>
      {viewMode === "calendar" ? (
        <ScheduleCalendarView
          posts={drafts.filter((draft) => categoryFilter === "all" || (categoryFilter === "none" ? !categoryOf(draft) : categoryOf(draft) === categoryFilter))}
          accounts={accounts}
          busy={busy}
          onCancelScheduled={async (draftId) => {
            await run(() => runDraftAction({ draftId, intent: "cancel" }), "예약을 취소하고 초안으로 되돌렸습니다.");
          }}
          onOpenInList={(nextStatus) => {
            setStatusFilter(POST_STATUSES.includes(nextStatus as PostStatus) ? nextStatus : "all");
            setViewMode("list");
          }}
        />
      ) : visibleDrafts.length ? <div className="space-y-3">{visibleDrafts.map((draft) => <DraftCard key={draft.id} draft={draft} categories={categories} categoryId={categoryOf(draft)} account={accounts.find((item) => item.id === draft.account_id)} busy={busy} onRun={run} />)}</div> : <p className="text-sm text-neutral-500">{drafts.length ? "조건에 맞는 콘텐츠가 없습니다. 필터를 바꿔 보세요." : "아직 보관된 콘텐츠가 없습니다."}</p>}
    </section>
    {managing && <ViralCategoryManager categories={categories} counts={categoryCounts} onClose={() => { setManaging(false); requestAnimationFrame(() => manageBtnRef.current?.focus()); }} />}
  </div>;
}

function QueueMetric({ label, value, tone }: { label: string; value: number | null; tone: string }) {
  return <div className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm"><p className="text-xs text-neutral-500">{label}</p><p className={`mt-1 text-2xl font-bold ${tone}`}>{value ?? "—"}</p></div>;
}

function DraftCard({ draft, categories, categoryId, account, busy, onRun }: {
  draft: Draft; categories: ViralCategory[]; categoryId: string | null; account?: Account; busy: boolean; onRun: Run;
}) {
  const [body, setBody] = useState(draft.body);
  // v2.18: 수정 중에만 바꾸는 첨부 미디어(무료 사진 추가·빼기). 저장·발행·예약 때 본문과 함께 보낸다.
  const [media, setMedia] = useState<PostMedia[]>(() => (Array.isArray(draft.media) ? draft.media : []));
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [scheduledAt, setScheduledAt] = useState(() => localDateTime(new Date(Date.now() + 30 * 60_000)));
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [uploadIssues, setUploadIssues] = useState<Array<{ id: string; name: string; message: string }>>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelUploadRef = useRef(false);
  const dragDepthRef = useRef(0);
  useEffect(() => { setBody(draft.body); }, [draft.body]);
  // 서버 목록이 새로 오면 그때만 맞춘다(수정 중이면 그대로). 수정이 끝나는 순간 옛 목록으로 되돌리면 저장 직후 뺀 사진이 몇 초 다시 보였다.
  const editingRef = useRef(editing);
  editingRef.current = editing;
  useEffect(() => { if (!editingRef.current) setMedia(Array.isArray(draft.media) ? draft.media : []); }, [draft.media]);
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.style.height = "auto"; el.style.height = `${el.scrollHeight + 4}px`;
  }, [body, editing]);
  useEffect(() => { if (editing) bodyRef.current?.focus(); }, [editing]);
  useEffect(() => {
    if (previewIndex === null) return;
    if (previewIndex >= media.length) { setPreviewIndex(null); return; }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewIndex(null);
      else if (event.key === "ArrowLeft") setPreviewIndex((cur) => (cur !== null && cur > 0 ? cur - 1 : cur));
      else if (event.key === "ArrowRight") setPreviewIndex((cur) => (cur !== null && cur < media.length - 1 ? cur + 1 : cur));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewIndex, media.length]);
  const status = POST_STATUS[draft.status as PostStatus] ?? { label: draft.status, tone: "bg-neutral-100 text-neutral-600" };
  const isDraft = draft.status === "draft";
  const length = body.trim().length;
  const canPost = length > 0 && length <= 500 && Boolean(account);
  const link = safePostLink(draft.permalink);
  const remainingSlots = Math.max(0, MAX_MEDIA - media.length);

  const pushUploadIssues = (items: Array<{ name: string; message: string }>) => {
    if (!items.length) return;
    const stamp = Date.now();
    setUploadIssues((current) => [
      ...current,
      ...items.map((item, idx) => ({ id: `${stamp}-${idx}-${Math.random().toString(36).slice(2, 7)}`, ...item })),
    ]);
  };

  const moveMedia = (index: number, delta: -1 | 1) => setMedia((current) => {
    const target = index + delta;
    if (target < 0 || target >= current.length) return current;
    const next = [...current];
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });

  const handleImageFiles = async (rawFiles: File[]) => {
    if (!rawFiles.length || uploading || busy) return;
    const { accepted, rejected } = partitionImageUploadFiles(rawFiles, media.length, MAX_MEDIA);
    if (rejected.length) {
      pushUploadIssues(rejected.map((item) => ({ name: item.name, message: item.message })));
    }
    if (!accepted.length) return;

    cancelUploadRef.current = false;
    setUploading({ done: 0, total: accepted.length });
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        pushUploadIssues([{ name: "인증 확인", message: "로그인 상태를 확인하지 못했습니다. 새로고침 후 다시 시도해 주세요." }]);
        return;
      }
      let completed = 0;
      for (const file of accepted) {
        if (cancelUploadRef.current) {
          pushUploadIssues([{ name: "업로드 취소됨", message: `${completed}장 업로드 후 나머지 ${accepted.length - completed}장을 취소했습니다.` }]);
          break;
        }
        const ext = imageExtensionForFile(file);
        const storagePath = `${memberMediaFolder(user.id, "up")}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from(MEDIA_BUCKET).upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type || (ext === "png" ? "image/png" : "image/jpeg"),
        });
        if (uploadError) {
          pushUploadIssues([{ name: file.name, message: `업로드 실패: ${uploadError.message}` }]);
        } else {
          const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath);
          setMedia((current) => (
            current.length >= MAX_MEDIA || current.some((m) => m.url === data.publicUrl)
              ? current
              : [...current, { url: data.publicUrl, type: "IMAGE", size: file.size }]
          ));
        }
        completed += 1;
        setUploading({ done: completed, total: accepted.length });
      }
    } catch (uploadErr) {
      pushUploadIssues([{
        name: "이미지 업로드",
        message: uploadErr instanceof Error ? uploadErr.message : "업로드 중 오류가 발생했습니다.",
      }]);
    } finally {
      setUploading(null);
      cancelUploadRef.current = false;
    }
  };

  const onDropZoneDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    if (!busy && !uploading && remainingSlots > 0) setDragActive(true);
  };
  const onDropZoneDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const onDropZoneDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  };
  const onDropZoneDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setDragActive(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length) void handleImageFiles(files);
  };

  const submit = async (intent: "save" | "publish" | "schedule" | "cancel" | "retry", success: string) => {
    if (busy || pending || uploading) return;
    if (intent === "publish" && !window.confirm(`이 콘텐츠를 ${account?.username ? `@${account.username}` : "연결된 계정"}에 지금 포스팅하시겠습니까?`)) return;
    setPending(intent);
    try {
      const ok = await onRun(() => runDraftAction({ draftId: draft.id, intent, body, scheduledAt: intent === "schedule" ? toIsoOrRaw(scheduledAt) : undefined, media: editing ? media : undefined }), success);
      if (ok) { setEditing(false); setUploadIssues([]); }
    } finally { setPending(null); }
  };

  return <article className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${status.tone}`}>{draft.status === "publishing" && draft.error_message ? "발행 확인 필요" : status.label}</span>
        <label className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-violet-300 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800 focus-within:ring-2 focus-within:ring-violet-400 hover:bg-violet-100">
          <FolderInput size={12} />{categories.find((item) => item.id === categoryId)?.name ?? "미분류"}<span className="border-l border-violet-300 pl-1.5">변경 ▼</span>
          <select aria-label="카테고리 변경" disabled={busy || draft.status === "publishing"} value={categoryId ?? ""} onChange={(event) => { const target = event.target.value || null; void onRun(() => moveDrafts({ ids: [draft.id], categoryId: target }), "카테고리를 바꿨습니다."); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"><option value="">미분류</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        </label>
        {(isDraft || draft.status === "failed") && <span className={`text-[11px] ${retentionDaysLeft(draft.created_at) <= 3 ? "text-rose-700" : "text-neutral-500"}`}>🗓️ {retentionDaysLeft(draft.created_at)}일 뒤 자동 삭제</span>}
      </div>
      <p className="text-xs text-neutral-500">{new Date(draft.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</p>
    </div>
    {account?.username && <p className="mb-2 text-xs text-neutral-500">포스팅 계정 @{account.username}</p>}
    {isDraft && editing ? <div>
      <label htmlFor={`draft-body-${draft.id}`} className="mb-2 block text-xs font-semibold text-neutral-700">본문 수정</label>
      <textarea id={`draft-body-${draft.id}`} ref={bodyRef} disabled={busy} className="min-h-28 w-full resize-none overflow-hidden rounded-lg border border-neutral-300 bg-white p-3 text-sm leading-relaxed text-neutral-900 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:bg-neutral-100" maxLength={5000} value={body} onChange={(event) => setBody(event.target.value)} />
    </div> : <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-neutral-900">{body}</p>}
    {isDraft && (
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
          length > 500
            ? "bg-rose-50 text-rose-700 border-rose-300 animate-pulse"
            : length > 450
            ? "bg-amber-50 text-amber-800 border-amber-300"
            : "bg-emerald-50 text-emerald-700 border-emerald-200"
        }`}>
          {length} / 500자 {length > 500 ? "— 500자 초과 방지!" : `(${500 - length}자 안전 여유)`}
        </span>
        {editing && <span className="text-[11px] text-neutral-400">발행/예약 시 수정한 본문이 함께 저장됩니다</span>}
      </div>
    )}
    {media.length > 0 && <div className="mt-3 rounded-xl border border-neutral-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-neutral-700">
          첨부 미디어 {media.length}/{MAX_MEDIA}개
          <span className="ml-1.5 font-normal text-neutral-500">
            (이미지 {media.filter((item) => item.type === "IMAGE").length} · 영상 {media.filter((item) => item.type === "VIDEO").length})
          </span>
        </p>
        <span className="text-[11px] text-neutral-400">카드를 눌러 크게 미리보기{editing ? " · ◀ ▶로 순서 변경" : ""}</span>
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {media.map((item, index) => {
          const sizeLabel = formatMediaSize(item.size);
          return <li key={item.url} className="group flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
            <div className="relative aspect-square w-full overflow-hidden bg-neutral-100">
              {item.type === "VIDEO" ? (
                <video
                  src={item.url}
                  preload="metadata"
                  muted
                  onClick={() => setPreviewIndex(index)}
                  className="h-full w-full cursor-pointer object-cover"
                  aria-label={`첨부 영상 ${index + 1} 크게 보기`}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPreviewIndex(index)}
                  aria-label={`첨부 이미지 ${index + 1} 크게 미리보기`}
                  className="block h-full w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt={`첨부 이미지 ${index + 1}`} className="h-full w-full object-cover transition-transform duration-150 group-hover:scale-105" />
                </button>
              )}
              <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-neutral-900/80 px-2 py-0.5 text-[10px] font-bold text-[#ffffff]">
                #{index + 1}
              </span>
              {sizeLabel && (
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-neutral-900/75 px-1.5 py-0.5 text-[10px] font-medium text-[#ffffff]">
                  {sizeLabel}
                </span>
              )}
              {editing && (
                <button
                  type="button"
                  aria-label={`첨부 ${item.type === "VIDEO" ? "영상" : "이미지"} ${index + 1} 빼기`}
                  disabled={busy || Boolean(uploading)}
                  onClick={() => setMedia((current) => current.filter((m) => m.url !== item.url))}
                  className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-neutral-900/80 text-xs font-bold text-[#ffffff] hover:bg-rose-600 disabled:opacity-50"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            {editing && media.length > 1 && (
              <div className="flex items-center justify-between border-t border-neutral-200 bg-white px-2 py-1">
                <button
                  type="button"
                  aria-label={`미디어 ${index + 1} 앞으로 이동`}
                  disabled={busy || Boolean(uploading) || index === 0}
                  onClick={() => moveMedia(index, -1)}
                  className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 disabled:opacity-35"
                >
                  <ChevronLeft size={12} />앞으로
                </button>
                <button
                  type="button"
                  aria-label={`미디어 ${index + 1} 뒤로 이동`}
                  disabled={busy || Boolean(uploading) || index === media.length - 1}
                  onClick={() => moveMedia(index, 1)}
                  className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100 disabled:opacity-35"
                >
                  뒤로<ChevronRight size={12} />
                </button>
              </div>
            )}
          </li>;
        })}
      </ul>
    </div>}
    {isDraft && editing && <div className="mt-3 space-y-2.5">
      <div
        onDragEnter={onDropZoneDragEnter}
        onDragOver={onDropZoneDragOver}
        onDragLeave={onDropZoneDragLeave}
        onDrop={onDropZoneDrop}
        className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
          dragActive
            ? "border-blue-500 bg-blue-50/70"
            : remainingSlots === 0
            ? "border-neutral-200 bg-neutral-100/70"
            : "border-neutral-300 bg-white hover:border-blue-400"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png"
          multiple
          className="hidden"
          disabled={busy || Boolean(uploading) || remainingSlots === 0}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (files.length) void handleImageFiles(files);
          }}
        />
        <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${dragActive ? "bg-blue-600 text-[#ffffff]" : "bg-blue-50 text-blue-700"}`}>
              {uploading ? <LoaderCircle size={18} className="animate-spin" /> : dragActive ? <Upload size={18} /> : <ImagePlus size={18} />}
            </span>
            <div>
              <p className="text-xs font-bold text-neutral-900">
                {uploading
                  ? `이미지 업로드 중… (${uploading.done}/${uploading.total}장)`
                  : dragActive
                  ? "여기에 이미지를 놓아 업로드하세요"
                  : remainingSlots === 0
                  ? `최대 ${MAX_MEDIA}개가 모두 첨부되었습니다`
                  : "다중 이미지 드래그앤드롭 또는 파일 선택"}
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-500">
                JPEG·PNG · 장당 최대 8MB · 남은 슬롯 {remainingSlots}개 · 업로드 파일은 {MEDIA_RETENTION_DAYS}일 보관 후 자동 정리됩니다
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {uploading ? (
              <button
                type="button"
                onClick={() => { cancelUploadRef.current = true; }}
                className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                업로드 취소
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || remainingSlots === 0}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload size={13} />이미지 선택
              </button>
            )}
          </div>
        </div>
      </div>
      {uploadIssues.length > 0 && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-800">
              <AlertTriangle size={14} />업로드 제외·실패 {uploadIssues.length}건
            </p>
            <button
              type="button"
              onClick={() => setUploadIssues([])}
              className="rounded-md border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
            >
              전체 닫기
            </button>
          </div>
          <ul className="mt-2 space-y-1.5">
            {uploadIssues.map((issue) => (
              <li key={issue.id} className="flex items-start justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-xs text-rose-800">
                <span className="min-w-0 break-words">
                  <strong className="font-semibold">{issue.name}</strong> — {issue.message}
                </span>
                <button
                  type="button"
                  aria-label={`${issue.name} 알림 취소`}
                  onClick={() => setUploadIssues((current) => current.filter((item) => item.id !== issue.id))}
                  className="shrink-0 rounded border border-rose-200 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                >
                  취소
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <FreePhotoPicker defaultQuery="" remaining={remainingSlots} disabled={busy || Boolean(uploading)} onPicked={(item) => setMedia((current) => (current.length >= MAX_MEDIA || current.some((m) => m.url === item.url) ? current : [...current, item]))} />
    </div>}
    {previewIndex !== null && media[previewIndex] && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`첨부 미디어 ${previewIndex + 1} 미리보기`}
        onClick={() => setPreviewIndex(null)}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      >
        <div
          onClick={(event) => event.stopPropagation()}
          className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
            <p className="text-sm font-bold text-neutral-900">
              카드 미리보기 #{previewIndex + 1} / {media.length}
              {formatMediaSize(media[previewIndex].size) ? ` · ${formatMediaSize(media[previewIndex].size)}` : ""}
            </p>
            <button
              type="button"
              onClick={() => setPreviewIndex(null)}
              aria-label="미리보기 닫기"
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
            >
              <X size={13} />닫기
            </button>
          </div>
          <div className="flex max-h-[70vh] items-center justify-center bg-neutral-950 p-3">
            {media[previewIndex].type === "VIDEO" ? (
              <video src={media[previewIndex].url} controls className="max-h-[65vh] max-w-full rounded-lg" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={media[previewIndex].url} alt={`첨부 이미지 ${previewIndex + 1} 확대`} className="max-h-[65vh] max-w-full rounded-lg object-contain" />
            )}
          </div>
          {media.length > 1 && (
            <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-4 py-2.5">
              <button
                type="button"
                disabled={previewIndex === 0}
                onClick={() => setPreviewIndex((cur) => (cur !== null && cur > 0 ? cur - 1 : cur))}
                className={`${buttonClass} inline-flex items-center gap-1`}
              >
                <ChevronLeft size={13} />이전 카드
              </button>
              <span className="text-xs text-neutral-500">키보드 ← / → · ESC 닫기</span>
              <button
                type="button"
                disabled={previewIndex === media.length - 1}
                onClick={() => setPreviewIndex((cur) => (cur !== null && cur < media.length - 1 ? cur + 1 : cur))}
                className={`${buttonClass} inline-flex items-center gap-1`}
              >
                다음 카드<ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>
    )}
    {(draft.status === "failed" || draft.status === "publishing") && draft.error_message && <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{draft.error_message}</p>}
    {draft.status === "scheduled" && draft.scheduled_at && <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-amber-800"><CalendarClock size={13} />{new Date(draft.scheduled_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} 예약</p>}
    {draft.status === "published" && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"><span className="font-semibold">✓ 포스팅완료{draft.published_at ? ` · ${new Date(draft.published_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}` : ""}</span>{link ? <a className="inline-flex min-h-11 items-center gap-1 font-bold underline" href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />게시글 보기</a> : <span>Threads 계정에서 게시글을 확인하세요.</span>}</div>}
    {/* U10(2026-11-06): 발행 기록을 업무 워크스페이스 「받은 업무」로(독립 설치본은 AIMaster 연결이 없어 숨김) */}
    {!IS_STANDALONE && <SendToWorkspaceButton postId={draft.id} />}
    {isDraft && <div className="mt-3 rounded-lg border border-neutral-200 bg-white p-3">
      <label htmlFor={`schedule-${draft.id}`} className="mb-2 block text-xs text-neutral-500">예약 발행 시간 <span className="text-neutral-400">· 예약 시각 후 1분 안에 자동으로 발행됩니다.</span></label>
      <div className="flex flex-col gap-2 sm:flex-row"><input id={`schedule-${draft.id}`} disabled={busy} className="min-w-0 rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs text-neutral-900" type="datetime-local" value={scheduledAt} min={localDateTime(new Date(Date.now() + 5 * 60_000))} onChange={(event) => setScheduledAt(event.target.value)} /><button type="button" className={buttonClass} disabled={busy || !canPost || !scheduledAt} onClick={() => void submit("schedule", "예약 대기열에 넣었습니다.")}>{pending === "schedule" ? "예약 중…" : "예약하기"}</button></div>
    </div>}
    <div className="mt-3 flex flex-wrap justify-end gap-2">
      {isDraft && <>
        {editing && <button type="button" className={buttonClass} disabled={busy} onClick={() => { cancelUploadRef.current = true; setBody(draft.body); setMedia(Array.isArray(draft.media) ? draft.media : []); setUploadIssues([]); setEditing(false); }}>수정 취소</button>}
        <button type="button" className={`${buttonClass} inline-flex items-center gap-1`} disabled={busy || editing} onClick={() => setEditing(true)}><Pencil size={12} />{editing ? "수정 중" : "수정"}</button>
        <button type="button" className={buttonClass} disabled={busy || Boolean(uploading) || !body.trim()} onClick={() => void submit("save", "수정한 본문과 첨부 사진을 저장했습니다.")}>{pending === "save" ? "저장 중…" : "저장"}</button>
        <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2 text-xs font-bold text-[#ffffff] hover:bg-neutral-700 disabled:cursor-not-allowed disabled:bg-neutral-300" disabled={busy || Boolean(uploading) || !canPost} onClick={() => void submit("publish", "Threads에 포스팅완료했습니다. 아래 완료 상태와 게시글 링크를 확인하세요.")}>{pending === "publish" && <LoaderCircle size={13} className="animate-spin" />}{pending === "publish" ? "포스팅 중…" : "지금 발행"}</button>
      </>}
      {isDraft && !account && <p className="w-full text-right text-xs text-amber-800">이 콘텐츠의 Threads 계정을 다시 연결한 뒤 발행하세요.</p>}
      {draft.status === "scheduled" && <button type="button" className={buttonClass} disabled={busy} onClick={() => void submit("cancel", "예약을 취소하고 검토 대기로 되돌렸습니다. 수정 후 다시 발행하거나 예약할 수 있습니다.")}>예약 취소</button>}
      {draft.status === "failed" && <button type="button" className={`${buttonClass} inline-flex items-center gap-1`} disabled={busy} onClick={() => void submit("retry", "검토 대기로 되돌렸습니다. 수정 버튼으로 내용을 확인한 뒤 다시 발행하세요.")}><RotateCcw size={12} />재검토·재시도</button>}
    </div>
  </article>;
}

// 예약 시각 입력값(datetime-local, 시간대 없음)을 브라우저(회원) 시간대 기준 ISO로 바꿔 보낸다.
// 시간대 없이 보내면 서버(UTC)가 UTC로 읽어 한국 시각보다 9시간 늦게 예약되던 버그 수정(v2.07, 2026-10-19).
function toIsoOrRaw(value: string): string {
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? value : at.toISOString();
}
