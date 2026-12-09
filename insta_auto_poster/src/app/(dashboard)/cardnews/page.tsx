"use client";

import { useCallback, useEffect, useRef, useState } from "react";
// 주식 초안 가져오기 일시 제외(2026-12-01 주인님 지시) — 다시 켤 때 useRef 복구
// import { useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Plus, Trash2, Sparkles, BookOpen, Layers, Lightbulb, PenLine, Palette, ImageIcon, Download } from "lucide-react";
import type { ProjectSummary } from "@/lib/cardnews/types";
import { CARD_KIND_LABEL, STEP_HREF, acceptSummaryResponse, archiveStatusView, cardStatus, type CardKind, type CardStatus, type PostSummary, type SummaryLoad } from "@/lib/cardnews/projectStatus";
import { formatKst } from "@/lib/cardnews/schedule";

// 보관함 카드 상태(v1.87): 배지 색 · 상태별 숫자 칩 순서
const KIND_CLS: Record<CardKind, string> = {
  draft: "bg-slate-500/20 text-slate-200",
  ready: "bg-violet-500/20 text-violet-200",
  publishing: "bg-amber-500/20 text-amber-200",
  scheduled: "bg-sky-500/20 text-sky-200",
  failed: "bg-red-500/20 text-red-200",
  published: "bg-emerald-500/20 text-emerald-200",
};
const KIND_ORDER: CardKind[] = ["draft", "ready", "publishing", "scheduled", "published", "failed"];
const CARD_BTN = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50";
const CARD_BTN_MAIN = `${CARD_BTN} bg-purple-600 text-white hover:bg-purple-500`;
const CARD_BTN_SUB = `${CARD_BTN} border border-[#262c3d] bg-[#161922] text-slate-200 hover:bg-[#1e2230]`;

function statusOf(p: ProjectSummary, summaries: Record<string, PostSummary> | null): CardStatus {
  const steps = p.steps ?? { complete: Boolean(p.topic) && p.pageCount > 0, readyAt: null };
  return cardStatus(steps, summaries?.[p.id]);
}
import { useStudio } from "@/components/cardnews/studio/ProjectProvider";
import { BTN_GHOST, BTN_PRIMARY, Card, ErrorNote } from "@/components/cardnews/studio/ui";
import { APP_VERSION } from "@/lib/version";
import { InstaWeekPosts } from "@/components/weekChart/InstaWeekPosts";
// 주식 초안 파일 가져오기(STOCK-S4-IMPORT-FILE)는 2026-12-01 주인님 지시로 화면에서 일시 제외 — 다시 쓸 때 아래 주석들을 풀면 됨
// import { STOCK_DRAFT_MAX_BYTES, prepareStockDraftImport } from "@/lib/cardnews/stockDraftImport";

export default function DashboardPage() {
  const router = useRouter();
  const { newProject, openProject, projectId, keys } = useStudio();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // 게시 상태 요약(null이면 아직 못 불러옴 — 카드는 상태 없이 프로젝트 데이터만으로 표시)
  const [summaries, setSummaries] = useState<Record<string, PostSummary> | null>(null);
  // 요약 확정 여부(v1.88): ready일 때만 상태 배지·상태 버튼·상태 칩을 보인다. summarySeq는 겹친 요청 중 마지막 응답만 받기 위한 번호
  const [summaryLoad, setSummaryLoad] = useState<SummaryLoad>("loading");
  const summarySeq = useRef(0);
  const [filter, setFilter] = useState<CardKind | "all">("all");
  // 상태가 확정되기 전에는 상태별 거르기를 쓰지 않는다(전체만)
  const shownFilter: CardKind | "all" = summaryLoad === "ready" ? filter : "all";
  // 주식 카드뉴스 초안 파일 가져오기(STOCK-S4-IMPORT-FILE): 회원이 고른 파일 1개만 읽고, 원문 그대로 저장(자동 발행 없음)
  // (일시 제외) const stockFileRef = useRef<HTMLInputElement>(null);
  // (일시 제외) const [stockBusy, setStockBusy] = useState(false);
  // (일시 제외) const [stockNote, setStockNote] = useState<string | null>(null);

  // 게시 기록 요약 불러오기 — 불러오는 중/실패를 구분하고, 겹친 요청은 마지막 응답만 반영(v1.88)
  const loadSummaries = useCallback(async (ids: string[]) => {
    const seq = ++summarySeq.current;
    if (!ids.length) {
      setSummaries({});
      setSummaryLoad("ready");
      return;
    }
    setSummaryLoad("loading");
    try {
      const r = await fetch(`/api/cardnews/instagram/posts?summary=1&projectIds=${ids.join(",")}`, { cache: "no-store" });
      const d = r.ok ? await r.json() : null;
      if (!acceptSummaryResponse(seq, summarySeq.current)) return;
      if (d && d.summaries && typeof d.summaries === "object") {
        setSummaries(d.summaries);
        setSummaryLoad("ready");
      } else {
        setSummaryLoad("failed");
      }
    } catch {
      if (acceptSummaryResponse(seq, summarySeq.current)) setSummaryLoad("failed");
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "목록을 불러오지 못했습니다.");
      setProjects(data.projects);
      setError(null);
      void loadSummaries((data.projects as ProjectSummary[]).map((p) => p.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "목록을 불러오지 못했습니다.");
      setProjects([]);
    }
  }, [loadSummaries]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (id: string, href = "/cardnews/plan") => {
    setBusyId(id);
    const ok = await openProject(id);
    setBusyId(null);
    if (ok) router.push(href);
    else setError("프로젝트를 열지 못했습니다.");
  };

  const remove = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json()).error || "삭제하지 못했습니다.");
      if (id === projectId) newProject();
      setConfirmId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제하지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  /* (일시 제외 — 주식 초안 가져오기)
  const importStockFile = async (file: File | undefined) => {
    if (stockFileRef.current) stockFileRef.current.value = "";
    if (!file) return;
    setStockNote(null);
    setError(null);
    // 크기 먼저(읽기 전) — 너무 크면 열지 않는다
    if (file.size > STOCK_DRAFT_MAX_BYTES) {
      setError(`파일이 너무 큽니다(${file.size.toLocaleString()}바이트, 최대 ${STOCK_DRAFT_MAX_BYTES.toLocaleString()}바이트).`);
      return;
    }
    setStockBusy(true);
    try {
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error("JSON 파일을 읽지 못했습니다(파일 형식이 올바르지 않습니다).");
      }
      // 브라우저에서 먼저 같은 검사(이미지 칸이 없는 파일이라 주소 접두는 판정에 쓰이지 않음). 서버가 저장 직전에 다시 검사한다.
      const pre = prepareStockDraftImport(raw, {
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
        userId: "browser-precheck",
        byteLength: new TextEncoder().encode(text).length,
      });
      if (!pre.ok) throw new Error(pre.error);
      const res = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: text });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new Error(data.error || "프로젝트를 저장하지 못했습니다.");
      await load();
      await openProject(data.id);
      setStockNote(`「${pre.data.title}」(${pre.data.pages.length}장)을 원문 그대로 가져왔습니다. 내려받은 파일은 지워도 됩니다. 발행은 자동으로 하지 않으니 내보내기 화면에서 직접 확인한 뒤 하세요.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "주식 초안 파일을 가져오지 못했습니다.");
    } finally {
      setStockBusy(false);
    }
  };
  */

  const start = () => {
    newProject();
    router.push("/cardnews/plan");
  };

  const imageKeyMissing = keys && !keys.gemini;

  return (
    <div className="space-y-6">
      {/* 1. 상단 환영 & 액션 카드 */}
      <Card className="relative overflow-hidden border-purple-500/30">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-100">🎨 카드뉴스 스튜디오</h1>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-pink-500/10 text-pink-400 border border-pink-500/30">
                {APP_VERSION}
              </span>
            </div>
            <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
              주제만 입력하면 AI가 페이지별 문구와 고화질 배경을 만들고, 글자가 얹힌 완성형 카드뉴스와 인스타그램 피드 캡션을 제작합니다. 모든 AI 호출은 회원 본인 소유의 키로 안전하게 격리 처리됩니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
          {/* (일시 제외 — 주식 초안 가져오기 버튼, 2026-12-01 주인님 지시)
          <input
            ref={stockFileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void importStockFile(e.target.files?.[0])}
          />
          <button type="button" onClick={() => stockFileRef.current?.click()} disabled={stockBusy} className={BTN_GHOST} title="주식 시장 대시보드에서 저장한 카드뉴스 초안 파일(.json)을 원문 그대로 불러옵니다">
            {stockBusy ? <Loader2 size={16} className="animate-spin" /> : <Layers size={16} />} 주식 초안 파일 가져오기
          </button>
          */}
          <button type="button" onClick={start} className={BTN_PRIMARY}>
            <Plus size={16} /> 새 카드뉴스 만들기
          </button>
          </div>
        </div>

        {/* (일시 제외 — 주식 초안 가져오기 완료 안내)
        {stockNote && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-300 flex flex-wrap items-center justify-between gap-2">
            <span>✅ {stockNote}</span>
            <Link href="/cardnews/copy" className="font-bold underline text-emerald-400 hover:text-emerald-300">
              가져온 카드뉴스 열기 →
            </Link>
          </div>
        )}
        */}

        {imageKeyMissing && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-300 flex items-center justify-between">
            <span>⚠️ 배경 이미지를 생성하려면 Gemini API 키가 필요합니다. 본인 키를 등록해주세요.</span>
            <Link href="/cardnews/settings" className="font-bold underline text-amber-400 hover:text-amber-300 ml-2">
              API 키 등록하기 →
            </Link>
          </div>
        )}
      </Card>

      {/* v1.45 카드뉴스 최근 7일 게시(공용 기준 코드 `insta-week-posts`, 본인 카드뉴스 최근 7일 게시 완료) */}
      <InstaWeekPosts
        postsUrl="/api/cardnews/instagram/posts"
        imageBucket="cardnews-images"
        defaultOpen
        cardClassName="rounded-2xl border border-[#262c3d] bg-[#161922] p-5 text-slate-100"
        classes={{ border: "border-[#262c3d]", item: "bg-[#11141c]", muted: "text-slate-400", danger: "text-red-400" }}
      />

      {/* 2. 5단계 카드뉴스 제작 가이드 바 */}
      <Card className="border-[#262c3d]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-pink-400" />
            <h2 className="text-sm font-bold text-slate-200">5단계 카드뉴스 제작 가이드</h2>
          </div>
          <Link href="/cardnews/guide" className="text-xs text-purple-400 hover:text-purple-300 font-medium flex items-center gap-1">
            <span>전체 매뉴얼 보기</span>
            <span>→</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          {[
            { step: "1단계", title: "기획", desc: "분야·주제·어조·매수", icon: Lightbulb, color: "text-amber-400" },
            { step: "2단계", title: "문구", desc: "AI 장별 문구 다듬기", icon: PenLine, color: "text-pink-400" },
            { step: "3단계", title: "디자인", desc: "화풍·글자·배치·효과", icon: Palette, color: "text-blue-400" },
            { step: "4단계", title: "배경 생성", desc: "나노바나나 고화질 이미지", icon: ImageIcon, color: "text-emerald-400" },
            { step: "5단계", title: "저장·인스타 게시", desc: "임시저장·지금 게시·예약 게시", icon: Download, color: "text-purple-400" }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="rounded-xl bg-[#0d0f17] p-3 border border-[#1f2433] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">{item.step}</span>
                  <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                </div>
                <p className="text-xs font-bold text-slate-200">{item.title}</p>
                <p className="text-[11px] text-slate-400 truncate">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {error && <ErrorNote message={error} />}

      {/* 3. 내 프로젝트 목록 */}
      <Card className="border-[#262c3d]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-400" />
            <h2 className="text-base font-bold text-slate-100">내 프로젝트 보관함</h2>
          </div>
          {projects && projects.length > 0 && (
            <span className="text-xs text-slate-400 font-mono">총 {projects.length}개</span>
          )}
        </div>

        {projects === null ? (
          <div className="py-12 text-center">
            <p className="flex items-center justify-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-purple-400" /> 프로젝트 목록 불러오는 중…
            </p>
          </div>
        ) : projects.length === 0 ? (
          <div className="py-12 text-center rounded-xl bg-[#0d0f17] border border-[#1f2433] space-y-3">
            <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Layers size={24} />
            </div>
            <p className="text-sm font-medium text-slate-300">아직 저장된 카드뉴스 프로젝트가 없습니다.</p>
            <p className="text-xs text-slate-500">지금 바로 첫 번째 카드뉴스를 만들어보세요!</p>
            <button type="button" onClick={start} className={`${BTN_PRIMARY} mt-2`}>
              <Plus size={15} /> 첫 카드뉴스 만들기
            </button>
          </div>
        ) : (
          <>
            {/* 상태별 숫자 칩(눌러서 거르기) */}
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="상태별로 보기">
              {(["all", ...KIND_ORDER] as const).map((k) => {
                if (k !== "all" && summaryLoad !== "ready") return null;
                const n = k === "all" ? projects.length : projects.filter((p) => statusOf(p, summaries).kind === k).length;
                if (k !== "all" && n === 0) return null;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={shownFilter === k}
                    onClick={() => setFilter(k)}
                    className={`min-h-9 rounded-full px-3 py-1 text-xs font-bold ${shownFilter === k ? "bg-purple-600 text-white" : k === "all" ? "bg-[#1f2433] text-slate-200" : KIND_CLS[k]}`}
                  >
                    {k === "all" ? "전체" : CARD_KIND_LABEL[k]} {n}
                  </button>
                );
              })}
            </div>
            {summaryLoad === "loading" && <p className="mb-2 text-[11px] text-slate-400" role="status">게시 상태를 확인하는 중입니다. 확인이 끝나면 카드마다 게시하기·시간 변경 같은 버튼이 나타납니다.</p>}
            {summaryLoad === "failed" && (
              <p className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-amber-300" role="status">
                게시 상태를 확인하지 못했습니다. 게시 기록과 다르게 보일 수 있어 상태 버튼을 잠시 숨겼습니다.
                <button type="button" onClick={() => void loadSummaries((projects ?? []).map((p) => p.id))} className="min-h-9 rounded-lg border border-amber-400/40 px-2.5 py-1 font-bold text-amber-200 hover:bg-amber-500/10">다시 불러오기</button>
              </p>
            )}
          <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.filter((p) => shownFilter === "all" || statusOf(p, summaries).kind === shownFilter).map((p) => {
              const st = statusOf(p, summaries);
              const view = archiveStatusView(summaryLoad, st);
              const busy = busyId === p.id;
              const nextStep = p.steps?.firstIncomplete && p.steps.firstIncomplete <= 2 ? p.steps.firstIncomplete : p.topic ? 2 : 1;
              return (
              <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-[#262c3d] bg-[#0d0f17] p-3.5 transition-colors hover:border-purple-500/40">
                <div className="flex gap-3">
                <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#161922] border border-[#1f2433]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumbnailUrl ? (
                    <img src={p.thumbnailUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-slate-500">
                      <Layers size={18} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${view.kind === "checking" || view.kind === "unknown" ? "bg-slate-500/20 text-slate-300" : KIND_CLS[view.kind]}`}>
                      {view.label}
                      {view.actions && st.kind === "scheduled" && st.nextScheduledAt ? ` ${formatKst(st.nextScheduledAt)}` : ""}
                      {view.actions && st.kind === "published" && st.lastPublishedAt ? ` ${formatKst(st.lastPublishedAt)}` : ""}
                    </span>
                    <p className="mt-1 truncate text-sm font-bold text-slate-100" title={p.title}>
                      {p.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-300 mt-0.5">
                      {p.category}
                      {p.topic ? ` · ${p.topic}` : ""}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      {p.pageCount}장 · {new Date(p.updatedAt).toLocaleDateString("ko-KR")}
                    </p>
                    {st.kind === "scheduled" && st.scheduledCount > 1 && <p className="text-[11px] text-sky-200">예약 {st.scheduledCount}건 대기(가장 이른 예약 표시)</p>}
                    {st.kind !== "published" && st.lastPublishedAt && <p className="text-[11px] text-emerald-200">지난 게시 {formatKst(st.lastPublishedAt)}</p>}
                    {st.kind === "failed" && st.failedMessage && <p className="mt-0.5 line-clamp-2 text-[11px] text-red-200" title={st.failedMessage}>실패 사유: {st.failedMessage}</p>}
                </div>
                </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    {confirmId === p.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void remove(p.id)}
                          className={`${CARD_BTN} bg-red-600 text-white hover:bg-red-500`}
                        >
                          {busy ? "삭제 중…" : "삭제 확인"}
                        </button>
                        <button type="button" onClick={() => setConfirmId(null)} className={CARD_BTN_SUB}>
                          취소
                        </button>
                      </>
                    ) : (
                      <>
                        {view.actions && st.kind === "draft" && (
                          <button type="button" disabled={busy} onClick={() => void open(p.id, STEP_HREF[nextStep as 1 | 2])} className={CARD_BTN_MAIN}>
                            {busy ? "여는 중…" : "이어서 만들기"}
                          </button>
                        )}
                        {view.actions && st.kind === "ready" && (
                          <button type="button" disabled={busy} onClick={() => void open(p.id, "/cardnews/export?mode=now#publish")} className={CARD_BTN_MAIN}>
                            {busy ? "여는 중…" : "게시하기"}
                          </button>
                        )}
                        {view.actions && (st.kind === "scheduled" || st.kind === "publishing") && (
                          <button type="button" disabled={busy} onClick={() => void open(p.id, st.kind === "scheduled" ? "/cardnews/export?mode=schedule#publish-history" : "/cardnews/export#publish-history")} className={CARD_BTN_MAIN}>
                            {busy ? "여는 중…" : st.kind === "scheduled" ? "시간 변경·예약 취소" : "게시 기록 보기"}
                          </button>
                        )}
                        {view.actions && st.kind === "failed" && (
                          <button type="button" disabled={busy} onClick={() => void open(p.id, "/cardnews/export?mode=now#publish")} className={CARD_BTN_MAIN}>
                            {busy ? "여는 중…" : "다시 시도"}
                          </button>
                        )}
                        {view.actions && st.kind === "published" && (
                          <>
                            {st.lastPermalink && (
                              <a href={st.lastPermalink} target="_blank" rel="noreferrer" className={CARD_BTN_MAIN}>
                                게시물 보기
                              </a>
                            )}
                            <button type="button" disabled={busy} onClick={() => void open(p.id, "/cardnews/export?mode=now#publish")} className={CARD_BTN_SUB} title="5단계에서 마지막 게시 시각을 확인한 뒤 새 게시물로 올립니다">
                              {busy ? "여는 중…" : "다시 게시"}
                            </button>
                          </>
                        )}
                        <button type="button" disabled={busy} onClick={() => void open(p.id)} className={CARD_BTN_SUB}>
                          편집
                        </button>
                        <button
                          type="button"
                          aria-label="삭제"
                          onClick={() => setConfirmId(p.id)}
                          className={`${CARD_BTN} text-slate-400 hover:bg-red-950/30 hover:text-red-300 sm:ml-auto`}
                        >
                          <Trash2 size={14} /> <span className="sm:hidden">삭제</span>
                        </button>
                      </>
                    )}
                  </div>
              </li>
              );
            })}
          </ul>
          </>
        )}
        <p className="mt-4 text-[11px] text-slate-500">
          💡 프로젝트를 삭제하면 해당 프로젝트에 사용된 배경 이미지 파일도 스토리지에서 함께 정리됩니다.
        </p>
      </Card>
    </div>
  );
}
