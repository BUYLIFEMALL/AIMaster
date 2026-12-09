"use client";

// 📤 인스타그램 게시(v1.18 즉시 · v1.19 예약 + 게시 기록 · v1.87 임시저장·다시 게시 확인) — 회원 본인 계정(INSTA 포스팅 자동화에서 한 번 연결한 값을 그대로 사용).
// 카드를 브라우저에서 JPEG로 그려 회원 폴더에 올리고, 서버가 회원 본인 토큰으로 게시한다(즉시: 바로 게시 후 삭제, 예약: 예약 시각에 게시 후 삭제).
// v1.87: 게시 방식 셋(💾 임시저장 / ⚡ 지금 게시 / 📅 예약 게시) 중 하나 → 확인 → 실행 버튼 하나. 게시·예약 전에 프로젝트를 먼저 저장한다(쓰레드 자동화 finalize 순서).
// 캡션은 위 CaptionEditor의 한 칸(project.caption.fullCaption)을 그대로 올린다.
import { useCallback, useEffect, useState } from "react";
import { CalendarClock, Camera, ExternalLink, Loader2, Save, Send, X } from "lucide-react";
import { useStudio } from "./ProjectProvider";
import { BTN_GHOST, BTN_PRIMARY, Card, ErrorNote, INPUT } from "./ui";
import { renderCardToJpegBlob } from "@/lib/cardnews/renderClient";
import { createClient } from "@/lib/cardnews/supabase/client";
import { formatKst, kstLocalToIso } from "@/lib/cardnews/schedule";
import { SchedulePublishingControl } from "./SchedulePublishingControl";
import { markCanceled, postTimeLabel, useScheduledPostCancel } from "@/lib/cardnews/instagram/postsClient";
import { isoToKstLocal } from "@/lib/cardnews/instagram/reschedule";

interface Status {
  connected: boolean;
  username: string;
  expired: boolean;
  connectUrl: string;
}

interface PostRow {
  id: string;
  title: string;
  page_count: number;
  status: "scheduled" | "publishing" | "published" | "failed" | "canceled";
  scheduled_at: string | null;
  published_at: string | null;
  permalink: string | null;
  ig_username: string | null;
  error_message: string | null;
  created_at: string;
}

type Mode = "draft" | "now" | "schedule";

const STATUS_LABEL: Record<PostRow["status"], { text: string; cls: string }> = {
  scheduled: { text: "예약됨", cls: "bg-sky-500/15 text-sky-300" },
  publishing: { text: "게시 중", cls: "bg-amber-500/15 text-amber-300" },
  published: { text: "게시됨", cls: "bg-emerald-500/15 text-emerald-300" },
  failed: { text: "실패", cls: "bg-red-500/15 text-red-300" },
  canceled: { text: "취소", cls: "bg-slate-500/15 text-slate-300" },
};

const MODES: { value: Mode; label: string; desc: string }[] = [
  { value: "draft", label: "💾 임시저장", desc: "보관함에 「게시 전」으로 두기(아무것도 올리지 않음)" },
  { value: "now", label: "⚡ 지금 게시", desc: "내 인스타그램에 바로 공개" },
  { value: "schedule", label: "📅 예약 게시", desc: "정한 시각에 자동으로 공개" },
];

/** 지금부터 1시간 뒤(한국 시간)를 datetime-local 기본값으로 */
function defaultLocal(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000 + 9 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}

export function InstagramPublishPanel() {
  const { project, projectId, saveNow, markReady, currentProjectId } = useStudio();
  const { pages, style, plan, caption, title } = project;
  const text = caption?.fullCaption ?? "";
  const [status, setStatus] = useState<Status | null>(null);
  const [mode, setMode] = useState<Mode>("now");
  const [when, setWhen] = useState(defaultLocal);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [posts, setPosts] = useState<PostRow[]>([]);
  // 다시 게시 확인창(v1.87) — 마지막 게시 시각을 보여 주고 확인을 받은 뒤에만 새 기록으로 게시
  const [askRepublish, setAskRepublish] = useState<string | null>(null);
  // 예약 시간 변경(v1.87) — 한 번에 한 줄만 편집
  const [editId, setEditId] = useState<string | null>(null);
  const [editWhen, setEditWhen] = useState("");
  const [saving, setSaving] = useState(false);

  const loadPosts = useCallback(async () => {
    if (!projectId) return setPosts([]);
    try {
      const r = await fetch(`/api/cardnews/instagram/posts?projectId=${projectId}`, { cache: "no-store" });
      const d = await r.json();
      if (r.ok) setPosts(d.posts ?? []);
    } catch {
      /* 기록을 못 불러와도 게시는 할 수 있다 */
    }
  }, [projectId]);

  useEffect(() => {
    let alive = true;
    fetch("/api/cardnews/instagram", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => alive && setStatus(d))
      .catch(() => alive && setStatus({ connected: false, username: "", expired: false, connectUrl: "/settings" }));
    void loadPosts();
    return () => {
      alive = false;
    };
  }, [loadPosts]);

  // 보관함에서 들어온 경우: ?mode=now|schedule|draft 로 방식을 미리 고르고, #publish·#publish-history 로 이동
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("mode");
    if (m === "now" || m === "schedule" || m === "draft") setMode(m);
    const hash = window.location.hash.slice(1);
    if (hash === "publish" || hash === "publish-history") setTimeout(() => document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  }, []);

  const ready = status?.connected && !status.expired;
  const count = pages.length;
  const lastPublished = posts.find((p) => p.status === "published");
  const pending = posts.filter((p) => p.status === "scheduled");
  const publishingNow = posts.some((p) => p.status === "publishing");

  /** 카드를 JPEG로 그려 회원 폴더에 올리고 경로를 돌려준다 */
  async function uploadCards(): Promise<string[]> {
    setBusy(`카드 ${count}장을 JPEG로 만드는 중…`);
    const blobs: Blob[] = [];
    for (const p of pages) blobs.push(await renderCardToJpegBlob(p, style, plan.ratio, p.imageUrl));
    setBusy("이미지를 올리는 중…");
    const up = await fetch("/api/cardnews/instagram/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count }) });
    const upData = await up.json().catch(() => ({}));
    if (!up.ok) throw new Error(upData.error || "이미지를 올릴 준비를 하지 못했습니다.");
    const supabase = createClient();
    const uploads = upData.uploads as { path: string; token: string }[];
    for (let i = 0; i < uploads.length; i++) {
      const { error: e } = await supabase.storage.from("cardnews-images").uploadToSignedUrl(uploads[i].path, uploads[i].token, blobs[i], { contentType: "image/jpeg" });
      if (e) throw new Error("이미지를 올리지 못했습니다. 네트워크를 확인하고 다시 시도해주세요.");
    }
    return uploads.map((u) => u.path);
  }

  /** 💾 임시저장 — 저장이 실제로 성공한 것을 확인한 뒤에만 완료 안내 */
  async function saveDraft() {
    setBusy("보관함에 저장하는 중…");
    try {
      const ok = await markReady();
      if (ok) setDone("보관함에 「게시 전」으로 저장했습니다. 카드뉴스 홈 보관함에서 언제든 「게시하기」로 이어서 올릴 수 있습니다.");
      else setError("저장하지 못했습니다. 네트워크를 확인하고 다시 눌러 주세요(아무것도 게시하지 않았습니다).");
    } finally {
      setBusy(null);
    }
  }

  async function submit(confirmRepublish = false) {
    setError(null);
    setDone(null);
    setAskRepublish(null);
    if (mode === "draft") return saveDraft();
    const scheduledAt = mode === "schedule" ? kstLocalToIso(when) : null;
    if (mode === "schedule" && !scheduledAt) return setError("예약 날짜와 시간을 정해 주세요.");
    // 이미 게시한 카드뉴스를 지금 다시 올리면 마지막 게시 시각을 보여 주는 확인창부터
    if (mode === "now" && lastPublished && !confirmRepublish) return setAskRepublish(lastPublished.published_at ?? lastPublished.created_at);
    try {
      // 게시·예약 전에 지금 내용(캡션 포함)을 먼저 저장한다 — 저장이 안 되면 올리지 않는다
      setBusy("카드뉴스를 저장하는 중…");
      if (!(await saveNow())) throw new Error("카드뉴스를 저장하지 못해 게시하지 않았습니다. 네트워크를 확인하고 다시 시도해 주세요.");
      const id = currentProjectId() ?? projectId;
      const paths = await uploadCards();
      setBusy(mode === "now" ? "인스타그램에 게시하는 중…(장수가 많으면 1~2분 걸릴 수 있어요)" : "예약을 저장하는 중…");
      const res = await fetch(mode === "now" ? "/api/cardnews/instagram/publish" : "/api/cardnews/instagram/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths, caption: text, projectId: id, title, ...(scheduledAt ? { scheduledAt } : {}), ...(mode === "now" && confirmRepublish ? { confirmRepublish: true } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.needConfirm) {
        // 화면이 모르던 게시 기록이 있었다 — 확인창을 띄우고 기록을 새로 불러온다
        setAskRepublish(data.lastPublishedAt ?? "");
        return;
      }
      if (!res.ok) throw new Error(data.error || "처리하지 못했습니다.");
      setDone(mode === "now" ? (data.alreadyPosted ? `응답이 늦었지만 @${data.username} 계정에 이미 올라간 것을 확인했습니다. 다시 게시하지 않아도 됩니다.` : `@${data.username} 계정에 게시했습니다.`) : `${formatKst(data.scheduledAt)}에 @${data.username} 계정으로 게시되도록 예약했습니다(예약 시각 후 5분 안에, 「내 cron-job.org」 방식은 1분 안에 올라갑니다).`);
      setAgree(false);
      // 게시·예약까지 마친 카드뉴스는 왼쪽 메뉴 5단계에 ✓(상태 표시는 게시 기록이 우선이라 「게시 전」으로 바뀌지 않음)
      void markReady();
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했습니다.");
    } finally {
      setBusy(null);
      void loadPosts();
    }
  }

  // 예약 취소(취소 중 다른 버튼 막기·성공 즉시 「취소」 표시) — 공용 postsClient
  const { canceling, cancel } = useScheduledPostCancel("/api/cardnews/instagram/posts", { onCanceled: (id) => setPosts((cur) => markCanceled(cur, id)), onError: (m) => setError(m || null), onSettled: () => void loadPosts() });

  // 예약 시간 변경 — 아직 게시 전인 내 예약만, 자동 재시도 대기 건은 서버가 거부(v1.87)
  async function saveReschedule(id: string) {
    const scheduledAt = kstLocalToIso(editWhen);
    if (!scheduledAt) return setError("바꿀 날짜와 시간을 정해 주세요.");
    setSaving(true);
    setError(null);
    setDone(null);
    try {
      const r = await fetch("/api/cardnews/instagram/posts", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, scheduledAt }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || "예약 시간을 바꾸지 못했습니다.");
        return;
      }
      setPosts((cur) => cur.map((p) => (p.id === id ? { ...p, scheduled_at: d.scheduledAt } : p)));
      setEditId(null);
      setDone(`예약 시간을 ${formatKst(d.scheduledAt)}(한국 시간)으로 바꿨습니다.`);
    } catch {
      setError("저장 결과를 확인하지 못했습니다. 게시 기록에서 현재 예약 시간을 확인해 주세요.");
    } finally {
      setSaving(false);
      void loadPosts();
    }
  }

  const needsAccount = mode !== "draft";
  const runDisabled =
    !!busy ||
    count === 0 ||
    (needsAccount && (!ready || !agree || !text.trim() || text.length > 2200)) ||
    (mode === "now" && publishingNow);
  const runLabel = mode === "draft" ? "보관함에 저장" : mode === "now" ? (lastPublished ? "인스타그램에 다시 게시" : "인스타그램에 게시") : "예약하기";
  const RunIcon = mode === "draft" ? Save : mode === "now" ? Send : CalendarClock;

  return (
    <Card className="space-y-3">
      <div id="publish" className="flex scroll-mt-20 flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100"><Camera className="h-4 w-4 text-pink-400" /> 게시 방식 고르기</h2>
        {status && (
          ready ? (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">연결됨 · @{status.username}</span>
          ) : (
            <a href={status.connectUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
              {status.expired ? "연결 만료 — 다시 연결" : "연결 필요"} <ExternalLink className="h-3 w-3" />
            </a>
          )
        )}
      </div>
      <p className="text-[11px] text-slate-300">
        「API키등록·플랫폼연동」에서 내 인스타그램 계정을 <b className="text-slate-100">한 번만 연결</b>하면 피드 글과 카드뉴스 모두 바로 씁니다. 비즈니스·크리에이터 계정만 게시할 수 있고, {count === 1 ? "1장은 피드 1장으로" : `${count}장은 캐러셀(카드뉴스)로`} 올라갑니다. 임시저장은 연결 없이도 됩니다.
      </p>

      {lastPublished && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          ⚠️ 이 카드뉴스는 {formatKst(lastPublished.published_at)}에 이미 게시했습니다. 「지금 게시」는 새 게시물로 한 번 더 올립니다(예전 기록은 그대로 남음).
          {lastPublished.permalink && <> <a href={lastPublished.permalink} target="_blank" rel="noreferrer" className="font-bold underline">게시물 보기</a></>}
        </p>
      )}

      <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#262c3d] bg-[#0d0f17] p-1 sm:grid-cols-3" role="radiogroup" aria-label="게시 방식">
        {MODES.map(({ value, label, desc }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => { setMode(value); setAskRepublish(null); setError(null); setDone(null); }}
            className={`flex min-h-11 flex-col items-start justify-center rounded-lg px-3 py-2 text-left ${mode === value ? "bg-purple-600 text-white" : "text-slate-300 hover:bg-[#1e2230]"}`}
          >
            <span className="text-xs font-bold">{label}</span>
            <span className={`text-[11px] ${mode === value ? "text-purple-100" : "text-slate-400"}`}>{desc}</span>
          </button>
        ))}
      </div>

      {mode === "schedule" && (
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-200">예약 날짜·시간 (한국 시간 · 10분 뒤~60일 안)</span>
          <input type="datetime-local" className={`${INPUT} max-w-64`} value={when} onChange={(e) => setWhen(e.target.value)} aria-label="예약 날짜와 시간" />
          {pending.length > 0 && <span className="mt-1 block text-[11px] text-sky-300">이미 예약한 글의 시간은 아래 「이 카드뉴스의 게시 기록」에서 「시간 변경」으로 바꿀 수 있습니다. 새로 예약하면 새 기록이 하나 더 생깁니다.</span>}
        </label>
      )}
      {mode === "schedule" && <SchedulePublishingControl refreshKey={pending.length} />}

      {needsAccount && !text.trim() && <p className="text-[11px] text-amber-300">위 「캡션」 칸이 비어 있습니다. AI로 만들거나 직접 써 주세요.</p>}
      {mode === "now" && publishingNow && <p className="text-[11px] text-amber-300">이 카드뉴스는 지금 게시하는 중입니다. 끝난 뒤 아래 게시 기록에서 결과를 확인해 주세요.</p>}

      {needsAccount ? (
        <label className="flex min-h-11 items-start gap-2 text-xs text-slate-200">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>내 인스타그램 계정{status?.username ? ` @${status.username}` : ""}에 이 카드뉴스가 {mode === "now" ? <b>바로 공개 게시</b> : <b>예약 시각에 공개 게시</b>}되는 것을 확인했습니다.</span>
        </label>
      ) : (
        <p className="text-[11px] text-slate-300">💾 임시저장은 인스타그램에 아무것도 올리지 않고, 보관함 카드에 「게시 전」으로 표시해 둡니다.</p>
      )}

      {askRepublish !== null && (
        <div role="alertdialog" aria-label="다시 게시 확인" className="space-y-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-100">
          <p>
            이 카드뉴스는 {askRepublish ? <b>{formatKst(askRepublish)}</b> : "이전"}에 이미 게시했습니다. 같은 카드를 <b>새 게시물로 한 번 더</b> 올릴까요? 예전 게시물과 기록은 그대로 남습니다.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={!!busy} onClick={() => void submit(true)} className="min-h-11 rounded-lg bg-amber-500 px-3 py-2 font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50">새 게시물로 다시 게시</button>
            <button type="button" disabled={!!busy} onClick={() => setAskRepublish(null)} className="min-h-11 rounded-lg border border-amber-400/40 px-3 py-2 font-bold text-amber-100 hover:bg-amber-500/10">그만두기</button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <button type="button" onClick={() => void submit()} disabled={runDisabled || askRepublish !== null} className={`${BTN_PRIMARY} min-h-11`}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RunIcon className="h-4 w-4" />} {runLabel}
        </button>
        {busy && <span className="text-xs text-slate-300">{busy}</span>}
      </div>
      {error && <ErrorNote message={error} />}
      {done && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{done}</p>}

      <div id="publish-history" className="scroll-mt-20 border-t border-[#262c3d] pt-3">
        <p className="mb-2 text-xs font-bold text-slate-200">이 카드뉴스의 게시 기록 {pending.length > 0 && <span className="text-sky-300">(예약 {pending.length}건 대기)</span>}</p>
        {posts.length === 0 ? (
          <p className="text-[11px] text-slate-400">아직 게시하거나 예약한 기록이 없습니다.</p>
        ) : (
          <ul className="space-y-1.5">
            {posts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-[#0d0f17] px-3 py-2 text-[11px] text-slate-200">
                <span className={`rounded-full px-2 py-0.5 font-bold ${STATUS_LABEL[p.status].cls}`}>{STATUS_LABEL[p.status].text}</span>
                <span>{postTimeLabel(p)}</span>
                <span className="text-slate-400">· {p.page_count}장{p.ig_username ? ` · @${p.ig_username}` : ""}</span>
                {p.permalink && <a href={p.permalink} target="_blank" rel="noreferrer" className="font-bold text-pink-300 underline">게시물 보기</a>}
                {p.status === "failed" && p.error_message && <span className="w-full text-red-300">{p.error_message}</span>}
                {p.status === "scheduled" && p.error_message && <span className="w-full text-amber-300">{p.error_message}</span>}
                {p.status === "published" && p.error_message && <span className="w-full text-slate-300">ℹ️ {p.error_message}</span>}
                {p.status === "scheduled" && (
                  <span className="ml-auto flex flex-wrap items-center gap-1.5">
                    {p.error_message ? (
                      <span className="text-[11px] text-slate-400">자동 재시도 대기 중이라 시간 변경 불가</span>
                    ) : (
                      editId !== p.id && (
                        <button type="button" disabled={!!canceling || saving} onClick={() => { setEditId(p.id); setEditWhen(isoToKstLocal(p.scheduled_at)); setError(null); }} className={`${BTN_GHOST} min-h-11 px-2 py-1 text-[11px]`}><CalendarClock className="h-3 w-3" /> 시간 변경</button>
                      )
                    )}
                    <button type="button" disabled={!!canceling || saving} onClick={() => void cancel(p.id)} className={`${BTN_GHOST} min-h-11 px-2 py-1 text-[11px]`}><X className="h-3 w-3" /> {canceling === p.id ? "취소하는 중..." : "예약 취소"}</button>
                  </span>
                )}
                {p.status === "scheduled" && !p.error_message && editId === p.id && (
                  <span className="flex w-full flex-wrap items-center gap-2 pt-1">
                    <input type="datetime-local" className={`${INPUT} max-w-64`} value={editWhen} onChange={(e) => setEditWhen(e.target.value)} aria-label="바꿀 예약 날짜와 시간" />
                    <button type="button" disabled={saving} onClick={() => void saveReschedule(p.id)} className={`${BTN_PRIMARY} min-h-11 px-3 py-1.5 text-[11px]`}>{saving ? <Loader2 className="h-3 w-3 animate-spin" /> : null} 저장</button>
                    <button type="button" disabled={saving} onClick={() => setEditId(null)} className={`${BTN_GHOST} min-h-11 px-2 py-1 text-[11px]`}>닫기</button>
                    <span className="text-[11px] text-slate-400">한국 시간 · 10분 뒤~60일 안</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
