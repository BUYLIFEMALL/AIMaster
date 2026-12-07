"use client";

// 📋 상황판 — 접속하면 처음 보이는 화면(v1.38 후보, 2026-12-07). 실제 데이터만 보여 준다(예시 숫자 없음).
// 작품: 이 브라우저 저장 작품(src/lib/storage.ts) / 키: /api/user/key / 인스타: /api/instagram / 예약 실행: /api/instagram/scheduler /
// 게시 기록: /api/instagram/posts(최신 30건)·?week=1(최근 7일 게시). 계산은 src/lib/boardMetrics.ts(순수 함수, 시험 tests/boardMetrics.test.mjs).
import React, { useEffect, useState } from "react";
import { ArrowRight, CalendarClock, CheckCircle2, ClipboardList, ExternalLink, Film, ImageIcon, KeyRound, PlusCircle, Timer, User } from "lucide-react";
import { InstaWeekPosts } from "@/components/weekChart/InstaWeekPosts";
import { formatKst } from "@/lib/instagram/schedule";
import { SCHEDULER_STATE_TEXT, type SchedulerInfo } from "@/lib/instagram/postsClient";
import { INSTA_CONNECT_FALLBACK, instaStatusText, type InstaStatus } from "@/lib/instaStatus";
import { hasStoredProject } from "@/lib/storage";
import type { WebtoonProject } from "@/lib/types";
import {
  characterSheetCount, cutImageCount, latestFailure, nextStep, ratioText, recentPublished, schedulerTone, stepProgress,
  upcomingScheduled, updatedText, weekPublishedCount, oneLine, type BoardPost, type BoardStepId, type ReadyTone,
} from "@/lib/boardMetrics";

const CARD = "rounded-2xl border border-[#232b3e] bg-[#121620]";
/** undefined = 불러오는 중, null = 불러오지 못함 */
type Loaded<T> = T | null | undefined;

function getJson<T>(url: string, set: (v: T | null) => void, alive: () => boolean) {
  fetch(url, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => alive() && set(d))
    .catch(() => alive() && set(null));
}

const TONE_DOT: Record<ReadyTone, string> = { ok: "bg-emerald-400", warn: "bg-amber-400", wait: "bg-slate-500" };

export function StatusBoard({
  project,
  hasKey,
  onGoToStep,
  onOpenSettings,
  onOpenSchedule,
}: {
  project: WebtoonProject;
  /** 작업 화면이 알고 있는 키 등록 여부(설정 창에서 방금 저장했을 때 바로 반영) */
  hasKey: boolean;
  onGoToStep: (step: BoardStepId) => void;
  onOpenSettings: () => void;
  /** STEP 4 게시 칸(게시 기록·예약)으로 이동 */
  onOpenSchedule: () => void;
}) {
  const [stored, setStored] = useState<boolean | null>(null);
  const [keyInfo, setKeyInfo] = useState<Loaded<{ hasKey?: boolean }>>(undefined);
  const [insta, setInsta] = useState<Loaded<InstaStatus>>(undefined);
  const [sched, setSched] = useState<Loaded<SchedulerInfo>>(undefined);
  const [posts, setPosts] = useState<Loaded<{ posts?: BoardPost[] }>>(undefined);
  const [week, setWeek] = useState<Loaded<{ posts?: BoardPost[] }>>(undefined);

  useEffect(() => {
    let on = true;
    const alive = () => on;
    setStored(hasStoredProject());
    getJson("/api/user/key", setKeyInfo, alive);
    getJson("/api/instagram", setInsta, alive);
    getJson("/api/instagram/scheduler", setSched, alive);
    getJson("/api/instagram/posts", setPosts, alive);
    getJson("/api/instagram/posts?week=1", setWeek, alive);
    return () => { on = false; };
  }, []);

  const isStored = stored === true;
  const steps = stepProgress(project, isStored);
  const next = nextStep(steps);
  const sheets = characterSheetCount(project, isStored);
  const cuts = cutImageCount(project, isStored);
  const postList = posts?.posts ?? [];
  const upcoming = upcomingScheduled(postList, 5);
  const failure = latestFailure(postList);
  const recent = recentPublished(postList, 3);
  const weekCount = week ? weekPublishedCount(week.posts ?? []) : null;
  const edited = updatedText(project, isStored, formatKst);

  // 준비 상태 세 줄
  const keyOk = hasKey || keyInfo?.hasKey === true;
  const keyTone: ReadyTone = keyOk ? "ok" : keyInfo === undefined ? "wait" : "warn";
  const instaLine = insta === undefined ? instaStatusText(null) : insta === null ? { tone: "warn" as const, text: "연결 상태를 불러오지 못했어요." } : instaStatusText(insta);
  const schedState = sched?.state;
  const schedTone: ReadyTone = sched === null ? "warn" : schedulerTone(schedState);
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
        {stored === null ? (
          <p className="text-sm text-slate-400">작품을 확인하고 있어요...</p>
        ) : !isStored ? (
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
                onClick={() => onGoToStep(next ? next.id : "canvas")}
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
        <NumberCard icon={<User className="h-4 w-4 text-indigo-400" />} label="캐릭터 시트 완성" value={stored === null ? "확인 중" : ratioText(sheets, "캐릭터 없음")} sub={sheets ? (sheets.done === sheets.total ? "모두 완성" : `${sheets.total - sheets.done}명 남음`) : "STEP 2에서 만듭니다"} />
        <NumberCard icon={<Film className="h-4 w-4 text-violet-400" />} label="컷 그림 완성" value={stored === null ? "확인 중" : ratioText(cuts, "컷 없음")} sub={cuts ? (cuts.errors > 0 ? `오류 ${cuts.errors}컷` : "오류 없음") : "STEP 3 콘티 뒤에 그립니다"} danger={!!cuts && cuts.errors > 0} />
        <NumberCard icon={<Timer className="h-4 w-4 text-amber-400" />} label="예약 대기" value={postsText(posts, `${upcoming.count}건`)} sub={posts ? (upcoming.nextAt ? `다음 ${formatKst(upcoming.nextAt)}` : "대기 중인 예약 없음") : ""} />
        <NumberCard icon={<ImageIcon className="h-4 w-4 text-pink-400" />} label="최근 7일 게시" value={postsText(week, `${weekCount ?? 0}건`)} sub={week ? "오늘 포함 7일" : ""} />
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
        <ReadyRow tone={schedTone} title="예약 실행" text={schedText}
          action={schedTone === "warn" ? (
            schedState === "paused"
              ? <ActionButton onClick={onOpenSchedule} icon={<CalendarClock className="h-3.5 w-3.5" />}>게시 칸에서 재개하기</ActionButton>
              : <ActionButton onClick={onOpenSettings} icon={<CalendarClock className="h-3.5 w-3.5" />}>예약 설정 열기</ActionButton>
          ) : null} />
      </div>

      {/* 4. 최근 7일 게시 그래프(공용 기준 코드 insta-week-posts 사본 그대로) */}
      <InstaWeekPosts
        postsUrl="/api/instagram/posts"
        defaultOpen
        cardClassName="rounded-2xl border border-[#232b3e] bg-[#121620] px-4 py-3 text-slate-100"
        classes={{ border: "border-[#232b3e]", item: "bg-[#0a0d14]", muted: "text-slate-400", danger: "text-red-400" }}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        {/* 5. 다가오는 예약 + 최근 실패 */}
        <div className={`${CARD} space-y-3 p-4`} data-board="upcoming">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">⏰ 다가오는 예약</h3>
            <button type="button" onClick={onOpenSchedule} className="min-h-[44px] rounded-lg px-2 text-xs font-bold text-sky-300 hover:bg-sky-500/10">게시 기록·예약 보기 →</button>
          </div>
          {posts === undefined ? (
            <p className="text-xs text-slate-400">확인하고 있어요...</p>
          ) : posts === null ? (
            <p className="text-xs text-amber-300">게시 기록을 불러오지 못했어요.</p>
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
          {failure ? (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200" data-board-failure>
              최근 실패: {failure.reason}
            </p>
          ) : null}
        </div>

        {/* 6. 최근 게시 */}
        <div className={`${CARD} space-y-3 p-4`} data-board="recent">
          <h3 className="text-sm font-bold text-white">📸 최근 게시</h3>
          {posts === undefined ? (
            <p className="text-xs text-slate-400">확인하고 있어요...</p>
          ) : posts === null ? (
            <p className="text-xs text-amber-300">게시 기록을 불러오지 못했어요.</p>
          ) : recent.length === 0 ? (
            <p className="text-xs text-slate-400">아직 게시한 글이 없습니다.</p>
          ) : (
            <ul className="space-y-1.5">
              {recent.map((p) => (
                <li key={p.id}>
                  <a href={p.permalink as string} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0a0d14] px-3 py-2 text-xs hover:bg-[#181d2a]">
                    <span className="shrink-0 text-slate-400">{formatKst(p.published_at)}</span>
                    <span className="truncate text-slate-200">{oneLine(p.title || p.caption, 40) || "인스타 게시물"}</span>
                    <ExternalLink className="ml-auto h-3.5 w-3.5 shrink-0 text-pink-300" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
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
