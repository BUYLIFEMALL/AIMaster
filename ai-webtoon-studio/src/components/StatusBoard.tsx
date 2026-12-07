"use client";

// 📋 상황판 — 접속하면 처음 보이는 화면(v1.38 후보, 2026-12-07). 실제 데이터만 보여 준다(예시 숫자 없음).
// 작품: 이 브라우저 저장 작품(src/lib/storage.ts — 저장값 상태 meta는 작업 화면이 저장할 때마다 다시 읽어 넘긴다) / 키: /api/user/key / 인스타: /api/instagram /
// 예약 실행: /api/instagram/scheduler / 게시 기록: /api/instagram/board(상황판 전용 GET 한 번 — 지금 이후 예약·정확한 대기 수·최근 7일 게시·최근 게시·최근 실패).
// 계산은 src/lib/boardMetrics.ts(순수 함수, 시험 tests/boardMetrics.test.mjs). 2026-12-07 보완: 계정 범위·깨진 저장값 복구·준비 상태 다시 읽기·포커스 이동.
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, ClipboardList, Download, ExternalLink, Film, FolderOpen, ImageIcon, KeyRound, PlusCircle, Timer, User } from "lucide-react";
import { WeekReplyPanel } from "@/components/weekChart/WeekReplyPanel";
import { bucketByKstDay, previewText, publicImageUrl, weekDayRange } from "@/lib/weekChart/bucket";
import { formatKst } from "@/lib/instagram/schedule";
import { SCHEDULER_STATE_TEXT, type SchedulerInfo } from "@/lib/instagram/postsClient";
import { INSTA_CONNECT_FALLBACK, instaStatusText, type InstaStatus } from "@/lib/instaStatus";
import type { StoredProjectMeta } from "@/lib/storage";
import type { WebtoonProject } from "@/lib/types";
import type { BoardPayload } from "@/lib/boardQueries";
import {
  boardUpcoming, characterSheetCount, cutImageCount, latestFailure, nextStep, projectAccess, ratioText, recentPublished, schedulerFix, schedulerTone,
  stepProgress, updatedText, weekPublishedCount, oneLine, type BoardPost, type BoardStepId, type ReadyTone,
} from "@/lib/boardMetrics";

const CARD = "rounded-2xl border border-[#232b3e] bg-[#121620]";
/** undefined = 불러오는 중, null = 불러오지 못함 */
type Loaded<T> = T | null | undefined;

/** 게시 이미지 공개 저장소(InstaWeekPosts 기본값과 같음) */
const IMAGE_BUCKET = "insta-post-images";
const WEEK_LABELS = { title: "날짜별 게시", noun: "게시", list: "게시한 글 목록", empty: "이날 게시한 글이 없어요.", more: "최근 {n}건까지 보여요.", replyIcon: "📝" };
const PANEL_CLASSES = { border: "border-[#232b3e]", item: "bg-[#0a0d14]", muted: "text-slate-400", danger: "text-red-400" };
type WeekRow = BoardPost & { image_paths?: string[] | null };

function getJson<T>(url: string, set: (v: T | null) => void, alive: () => boolean) {
  fetch(url, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => alive() && set(d))
    .catch(() => alive() && set(null));
}

const TONE_DOT: Record<ReadyTone, string> = { ok: "bg-emerald-400", warn: "bg-amber-400", wait: "bg-slate-500" };

export function StatusBoard({
  project,
  meta,
  accountId,
  hasKey,
  refreshKey = 0,
  onGoToStep,
  onOpenSettings,
  onOpenSchedule,
  onImportProject,
  onDownloadRaw,
  onDiscardCorrupt,
}: {
  project: WebtoonProject;
  /** 이 브라우저 저장값 상태(작업 화면이 불러올 때·저장할 때마다 다시 읽음). null = 아직 확인 전 */
  meta: StoredProjectMeta | null;
  /** 지금 로그인 회원 ID(서버가 인증한 값, 무효화되면 null) — 다른 계정 작품의 제목·시각을 보이지 않는 데 씀 */
  accountId: string | null;
  /** 작업 화면이 알고 있는 키 등록 여부(설정 창에서 방금 저장했을 때 바로 반영) */
  hasKey: boolean;
  /** 바뀌면 준비 상태(키·인스타·예약 실행)를 다시 읽는다(설정 창을 닫을 때 등) */
  refreshKey?: number;
  onGoToStep: (step: BoardStepId) => void;
  onOpenSettings: () => void;
  /** STEP 4 아래 게시 칸(#insta-publish)으로 이동 */
  onOpenSchedule: () => void;
  /** 프로젝트 JSON 불러오기 */
  onImportProject: () => void;
  /** 깨진 저장값 원문 내려받기(백업) */
  onDownloadRaw: () => void;
  /** 회원이 확인한 뒤에만 깨진 저장값을 지우고 새로 시작 */
  onDiscardCorrupt: () => void;
}) {
  const [keyInfo, setKeyInfo] = useState<Loaded<{ hasKey?: boolean }>>(undefined);
  const [insta, setInsta] = useState<Loaded<InstaStatus>>(undefined);
  const [sched, setSched] = useState<Loaded<SchedulerInfo>>(undefined);
  const [board, setBoard] = useState<Loaded<BoardPayload>>(undefined);

  // 준비 상태 — 처음, refreshKey가 바뀔 때(설정 창 닫힘·키 저장), 창으로 돌아올 때 다시 읽는다
  const loadReady = useCallback((alive: () => boolean) => {
    getJson("/api/user/key", setKeyInfo, alive);
    getJson("/api/instagram", setInsta, alive);
    getJson("/api/instagram/scheduler", setSched, alive);
  }, []);
  useEffect(() => {
    let on = true;
    loadReady(() => on);
    return () => { on = false; };
  }, [loadReady, refreshKey]);
  useEffect(() => {
    let on = true;
    const again = () => { if (document.visibilityState === "visible") loadReady(() => on); };
    window.addEventListener("focus", again);
    document.addEventListener("visibilitychange", again);
    return () => { on = false; window.removeEventListener("focus", again); document.removeEventListener("visibilitychange", again); };
  }, [loadReady]);
  // 게시 기록 — 상황판 전용 GET 한 번(7일 그래프·숫자 카드·예약·최근 게시·최근 실패가 함께 씀)
  useEffect(() => {
    let on = true;
    getJson("/api/instagram/board", setBoard, () => on);
    return () => { on = false; };
  }, []);

  const access = projectAccess(meta, accountId);
  const mine = access === "mine";
  const steps = stepProgress(project, mine);
  const next = nextStep(steps);
  const sheets = characterSheetCount(project, mine);
  const cuts = cutImageCount(project, mine);
  const sec = <T,>(s: { ok: true; data: T } | { ok: false } | undefined, b: Loaded<BoardPayload>): Loaded<T> => (b === undefined ? undefined : b === null || !s || !s.ok ? null : s.data);
  const upcomingS = sec(board?.upcoming, board) as Loaded<{ count: number; items: BoardPost[] }>;
  const weekS = sec(board?.week, board) as Loaded<WeekRow[]>;
  const recentS = sec(board?.recent, board) as Loaded<BoardPost[]>;
  // 최근 실패는 「없음(null)」과 「불러오지 못함」을 구분한다(없음을 오류로 보이지 않게)
  const failureError = board === null || (board !== undefined && !board.failure?.ok);
  const failurePost = board?.failure?.ok ? (board.failure.data as BoardPost | null) : null;
  const upcoming = boardUpcoming(upcomingS ?? null);
  const failure = failurePost ? latestFailure([failurePost]) : null;
  const recent = recentS ? recentPublished(recentS, 3) : [];
  const weekCount = weekS ? weekPublishedCount(weekS) : null;
  const edited = mine ? updatedText({ updatedAt: meta?.updatedAt ?? undefined }, true, formatKst) : null;
  const fix = schedulerFix(sched ?? null);

  // 준비 상태 세 줄
  const keyOk = hasKey || keyInfo?.hasKey === true;
  const keyTone: ReadyTone = keyOk ? "ok" : keyInfo === undefined ? "wait" : "warn";
  const instaLine = insta === undefined ? instaStatusText(null) : insta === null ? { tone: "warn" as const, text: "연결 상태를 불러오지 못했어요." } : instaStatusText(insta);
  const schedState = sched?.state;
  const schedTone: ReadyTone = sched === null ? "warn" : schedulerTone(schedState);
  const schedHelp = fix?.kind === "settings" ? fix.reason : null;
  const schedText = sched === undefined ? "확인하고 있어요..." : sched === null || !schedState ? "예약 실행 상태를 불러오지 못했어요." : SCHEDULER_STATE_TEXT[schedState]?.label ?? schedState;

  const postsText = (v: Loaded<unknown>, ok: string) => (v === undefined ? "확인 중" : v === null ? "불러오지 못함" : ok);

  return (
    <section className="space-y-5" data-status-board aria-label="상황판">
      <div className="flex items-center gap-2">
        <ClipboardList className="h-5 w-5 text-indigo-400" />
        <h2 className="text-lg font-black tracking-tight text-white">상황판</h2>
        <span className="text-xs text-slate-400">지금 작품과 게시 상황을 한눈에 봅니다</span>
      </div>

      {/* 1. 작품 진행 */}
      <div className={`${CARD} p-5`} data-board="progress">
        {meta === null ? (
          <p className="text-sm text-slate-400">작품을 확인하고 있어요...</p>
        ) : access === "corrupt" ? (
          <div className="space-y-3" data-board-corrupt role="alert">
            <p className="flex items-center gap-2 text-base font-bold text-amber-200"><AlertTriangle className="h-4 w-4" /> 이 브라우저에 저장된 작품을 읽지 못했어요</p>
            <p className="text-xs text-slate-400">저장값이 깨졌거나 예전 형식입니다. 저장값은 그대로 두었어요. 백업을 내려받아 두거나, 프로젝트 JSON을 불러오거나, 직접 확인한 뒤 새로 시작할 수 있습니다.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onDownloadRaw} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#232b3e] bg-[#0a0d14] px-4 text-xs font-bold text-slate-200 hover:bg-[#181d2a]"><Download className="h-4 w-4" /> 저장값 백업 내려받기</button>
              <button type="button" onClick={onImportProject} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 text-xs font-bold text-indigo-100 hover:bg-indigo-500/20"><FolderOpen className="h-4 w-4" /> 프로젝트 불러오기</button>
              <button type="button" onClick={onDiscardCorrupt} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 text-xs font-bold text-red-100 hover:bg-red-500/20"><PlusCircle className="h-4 w-4" /> 지우고 새로 시작</button>
            </div>
          </div>
        ) : access === "unverified" || access === "other" ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" data-board-neutral={access}>
            <div>
              <p className="text-base font-bold text-white">
                {access === "other"
                  ? "이 브라우저에 다른 계정으로 저장된 작업이 보관돼 있습니다"
                  : meta?.unreadable
                    ? "이 브라우저에 읽을 수 없는 예전 저장값이 보관돼 있습니다(계정 확인 전)"
                    : "이 브라우저에 저장된 작업이 있습니다(계정 확인 전)"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                지금 계정에서 저장한 작품이 아니어서 열기·내려받기를 막았고, 저장값은 지우거나 옮기지 않고 그대로 보관합니다. 새 작품은 이 계정에만 저장됩니다.
                {access === "unverified" ? " 예전에 내보낸 프로젝트 JSON이 있으면 「프로젝트 불러오기」로 이어서 작업할 수 있어요." : ""}
              </p>
            </div>
            <button type="button" onClick={() => onGoToStep("concept")} className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-sm font-bold text-white hover:from-indigo-500 hover:to-violet-500">
              <PlusCircle className="h-4 w-4" /> 새 웹툰 시작하기
            </button>
          </div>
        ) : access === "none" ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-base font-bold text-white">아직 이 브라우저에 저장된 작품이 없습니다</p>
              <p className="mt-1 text-xs text-slate-400">STEP 1에서 제목과 시놉시스를 정하면 여기에 진행 상황이 보입니다.</p>
            </div>
            <button type="button" onClick={() => onGoToStep("concept")} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-sm font-bold text-white hover:from-indigo-500 hover:to-violet-500">
              <PlusCircle className="h-4 w-4" /> 새 웹툰 시작하기
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-400">진행 중인 작품</p>
                <p className="truncate text-lg font-black text-white">{project.title?.trim() || "제목 없음"}</p>
                <p className="text-xs text-slate-400">마지막 수정 {edited ?? "기록 없음"}</p>
              </div>
              <button
                type="button"
                onClick={() => (next ? onGoToStep(next.id) : onOpenSchedule())}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 text-sm font-bold text-white hover:from-indigo-500 hover:to-violet-500"
                data-board-next={next ? next.id : "done"}
              >
                {next ? `다음 할 일: STEP ${next.step} ${next.label}` : "완성! 게시하러 가기"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {steps.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onGoToStep(s.id)}
                    className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                      s.done ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : next?.id === s.id ? "border-amber-500/50 bg-amber-500/10 text-amber-100" : "border-[#232b3e] bg-[#0a0d14] text-slate-400"
                    }`}
                  >
                    {s.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <span className="shrink-0 text-xs font-bold">{s.step}.</span>}
                    <span>STEP {s.step} {s.label}{s.done ? " ✓" : ""}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* 2. 숫자 카드 4개 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-board="numbers">
        <NumberCard icon={<User className="h-4 w-4 text-indigo-400" />} label="캐릭터 시트 완성" value={meta === null ? "확인 중" : !mine && access !== "none" ? "확인 전" : ratioText(sheets, "캐릭터 없음")} sub={sheets ? (sheets.done === sheets.total ? "모두 완성" : `${sheets.total - sheets.done}명 남음`) : "STEP 2에서 만듭니다"} />
        <NumberCard icon={<Film className="h-4 w-4 text-violet-400" />} label="컷 그림 완성" value={meta === null ? "확인 중" : !mine && access !== "none" ? "확인 전" : ratioText(cuts, "컷 없음")} sub={cuts ? (cuts.errors > 0 ? `오류 ${cuts.errors}컷` : "오류 없음") : "STEP 3 콘티 뒤에 그립니다"} danger={!!cuts && cuts.errors > 0} />
        <NumberCard icon={<Timer className="h-4 w-4 text-amber-400" />} label="예약 대기" value={postsText(upcomingS, `${upcoming?.count ?? 0}건`)} sub={upcoming ? (upcoming.nextAt ? `다음 ${formatKst(upcoming.nextAt)}` : "대기 중인 예약 없음") : ""} danger={upcomingS === null} />
        <NumberCard icon={<ImageIcon className="h-4 w-4 text-pink-400" />} label="최근 7일 게시" value={postsText(weekS, `${weekCount ?? 0}건`)} sub={weekS ? "오늘 포함 7일" : weekS === null ? "다시 열어 주세요" : ""} danger={weekS === null} />
      </div>

      {/* 3. 준비 상태 */}
      <div className={`${CARD} divide-y divide-[#232b3e]`} data-board="ready">
        <ReadyRow tone={keyTone} title="Gemini 키" text={keyTone === "ok" ? "등록됨" : keyTone === "wait" ? "확인하고 있어요..." : keyInfo === null ? "확인하지 못했어요. 설정 창에서 확인해 주세요." : "아직 등록하지 않았어요. 글·그림 생성에 본인 키가 필요합니다."}
          action={keyTone === "warn" ? <ActionButton onClick={onOpenSettings} icon={<KeyRound className="h-3.5 w-3.5" />}>키 등록하기</ActionButton> : null} />
        <ReadyRow tone={instaLine.tone} title="인스타그램" text={instaLine.text}
          action={instaLine.tone === "warn" ? (
            <a href={insta?.connectUrl || INSTA_CONNECT_FALLBACK} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-pink-500 px-3 text-xs font-bold text-white hover:bg-pink-400">
              INSTA에서 연결하기 <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : null} />
        <ReadyRow tone={schedTone} title="예약 실행" text={schedHelp ? `${schedText} · ${schedHelp}` : schedText}
          action={fix?.kind === "resume"
            ? <ActionButton onClick={onOpenSchedule} icon={<CalendarClock className="h-3.5 w-3.5" />}>게시 칸에서 재개하기</ActionButton>
            : fix?.kind === "settings" || (schedTone === "warn" && sched === null)
              ? <ActionButton onClick={onOpenSettings} icon={<CalendarClock className="h-3.5 w-3.5" />}>예약 설정 열기</ActionButton>
              : null} />
      </div>

      {/* 4. 최근 7일 게시 그래프 — 위에서 한 번 받은 7일 데이터로 공용 그래프 컴포넌트(WeekReplyPanel 사본, 수정 없음)를 그린다.
          공용 InstaWeekPosts 사본은 스스로 ?week=1을 다시 부르고 오류를 0건으로 보여 주므로 상황판에서는 쓰지 않는다. */}
      <WeekCard rows={weekS} />

      <div className="grid gap-3 lg:grid-cols-2">
        {/* 5. 다가오는 예약 + 최근 실패 */}
        <div className={`${CARD} space-y-3 p-4`} data-board="upcoming">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">⏰ 다가오는 예약</h3>
            <button type="button" onClick={onOpenSchedule} className="min-h-[44px] rounded-lg px-2 text-xs font-bold text-sky-300 hover:bg-sky-500/10">게시 기록·예약 보기 →</button>
          </div>
          {upcomingS === undefined ? (
            <p className="text-xs text-slate-400">확인하고 있어요...</p>
          ) : !upcoming ? (
            <p className="text-xs text-amber-300">예약 기록을 불러오지 못했어요.</p>
          ) : upcoming.items.length === 0 ? (
            <p className="text-xs text-slate-400">대기 중인 예약이 없습니다.</p>
          ) : (
            <ul className="space-y-1.5">
              {upcoming.items.map((p) => (
                <li key={p.id} className="flex items-center gap-2 rounded-lg bg-[#0a0d14] px-3 py-2 text-xs">
                  <span className="shrink-0 font-bold text-sky-200">{formatKst(p.scheduled_at)}</span>
                  <span className="truncate text-slate-300">{oneLine(p.title || p.caption, 40) || "제목 없음"}</span>
                  {p.error_message ? <span className="ml-auto shrink-0 text-[10px] text-amber-300">다시 시도 예정</span> : null}
                </li>
              ))}
              {upcoming.count > upcoming.items.length ? <li className="text-[11px] text-slate-500">외 {upcoming.count - upcoming.items.length}건</li> : null}
            </ul>
          )}
          {failureError ? (
            <p className="text-[11px] text-amber-300">최근 실패 기록을 불러오지 못했어요.</p>
          ) : failure ? (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200" data-board-failure>
              최근 실패: {failure.reason}
            </p>
          ) : null}
        </div>

        {/* 6. 최근 게시 */}
        <div className={`${CARD} space-y-3 p-4`} data-board="recent">
          <h3 className="text-sm font-bold text-white">📸 최근 게시</h3>
          {recentS === undefined ? (
            <p className="text-xs text-slate-400">확인하고 있어요...</p>
          ) : recentS === null ? (
            <p className="text-xs text-amber-300">게시 기록을 불러오지 못했어요.</p>
          ) : recent.length === 0 ? (
            <p className="text-xs text-slate-400">아직 게시한 글이 없습니다.</p>
          ) : (
            <ul className="space-y-1.5">
              {recent.map((p) => (
                <li key={p.id}>
                  {p.permalink ? (
                    <a href={p.permalink} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0a0d14] px-3 py-2 text-xs hover:bg-[#181d2a]">
                      <span className="shrink-0 text-slate-400">{formatKst(p.published_at)}</span>
                      <span className="truncate text-slate-200">{oneLine(p.title || p.caption, 40) || "인스타 게시물"}</span>
                      <ExternalLink className="ml-auto h-3.5 w-3.5 shrink-0 text-pink-300" />
                    </a>
                  ) : (
                    <div className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0a0d14] px-3 py-2 text-xs" data-board-nolink>
                      <span className="shrink-0 text-slate-400">{formatKst(p.published_at)}</span>
                      <span className="truncate text-slate-200">{oneLine(p.title || p.caption, 40) || "인스타 게시물"}</span>
                      <span className="ml-auto shrink-0 text-[10px] text-slate-500">주소 없음</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

/** 최근 7일 게시 그래프 카드 — rows: undefined 불러오는 중 / null 오류 / 배열 */
function WeekCard({ rows }: { rows: Loaded<WeekRow[]> }) {
  const [open, setOpen] = useState(true);
  const published = (rows ?? []).filter((r) => r.status === "published" && r.published_at);
  const days = bucketByKstDay(published.map((r) => r.published_at as string));
  const total = days.reduce((s, d) => s + d.count, 0);
  const loadDay = async (key: string) => {
    const range = weekDayRange(key);
    if (!range) return { items: [] };
    return {
      items: published
        .filter((r) => (r.published_at as string) >= range.from && (r.published_at as string) < range.to)
        .sort((a, b) => ((a.published_at as string) < (b.published_at as string) ? 1 : -1))
        .map((r) => ({ key: r.id, at: r.published_at as string, reply: previewText(r.caption || r.title), href: r.permalink ?? null, thumbUrl: publicImageUrl(r.image_paths, IMAGE_BUCKET) })),
    };
  };
  return (
    <div className="rounded-2xl border border-[#232b3e] bg-[#121620] px-4 py-3 text-slate-100" data-board="week">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`flex w-full items-center justify-between gap-2 text-left text-sm font-bold ${open && rows ? "mb-4" : ""}`}>
        <span>
          📊 최근 7일 게시{" "}
          <span className={`font-normal ${rows === null ? "text-amber-300" : "text-slate-400"}`}>{rows === undefined ? "확인 중" : rows === null ? "불러오지 못함" : `${total}건`}</span>
        </span>
        <span className="text-xs font-normal text-slate-400">{open ? "접기 ▲" : "그래프 보기 ▼"}</span>
      </button>
      {open && rows === null ? <p className="mt-2 text-xs text-amber-300" data-board-week-error>최근 7일 게시 기록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p> : null}
      {open && rows ? <WeekReplyPanel days={days} loadDay={loadDay} classes={PANEL_CLASSES} labels={WEEK_LABELS} perPlatformLimit={500} /> : null}
    </div>
  );
}

function NumberCard({ icon, label, value, sub, danger }: { icon: React.ReactNode; label: string; value: string; sub: string; danger?: boolean }) {
  return (
    <div className={`${CARD} p-4`}>
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">{icon}{label}</div>
      <p className="mt-2 text-xl font-black text-white">{value}</p>
      <p className={`mt-0.5 text-[11px] ${danger ? "font-bold text-red-400" : "text-slate-400"}`}>{sub}</p>
    </div>
  );
}

function ReadyRow({ tone, title, text, action }: { tone: ReadyTone; title: string; text: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center" data-ready-tone={tone}>
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TONE_DOT[tone]}`} aria-hidden />
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-200">{title}</p>
          <p className={`text-xs ${tone === "warn" ? "text-amber-300" : "text-slate-400"}`}>{text}</p>
        </div>
      </div>
      {action ? <div className="shrink-0 pl-4 sm:pl-0">{action}</div> : null}
    </div>
  );
}

function ActionButton({ onClick, icon, children }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-bold text-amber-100 hover:bg-amber-500/20">
      {icon}{children}
    </button>
  );
}
