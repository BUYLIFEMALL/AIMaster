"use client";

import { useMemo, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, ExternalLink, Image as ImageIcon, RotateCcw } from "lucide-react";
import { POST_STATUS, safePostLink, type PostStatus } from "@/threads-content-ops/lib/postStatus";
import {
  WEEKDAY_LABELS_KO,
  buildMonthGrid,
  buildWeekGrid,
  groupCalendarPosts,
  parseDateKey,
  shiftDateKey,
  shiftMonth,
  toKstDateKey,
  type CalendarPostInput,
  type CalendarPostItem,
  type CalendarViewMode,
} from "@/threads-content-ops/lib/scheduleCalendar";

type Account = { id: string; username: string | null };

const STATUS_CHIP_TONE: Record<string, string> = {
  scheduled: "border-amber-200 bg-amber-50 text-amber-900",
  publishing: "border-violet-200 bg-violet-50 text-violet-900",
  published: "border-emerald-200 bg-emerald-50 text-emerald-900",
  failed: "border-rose-200 bg-rose-50 text-rose-900",
};

function summarizeBody(body: string, maxLength = 28): string {
  const oneLine = body.replace(/\s+/g, " ").trim();
  if (!oneLine) return "(본문 없음)";
  return oneLine.length > maxLength ? `${oneLine.slice(0, maxLength)}…` : oneLine;
}

export default function ScheduleCalendarView({
  posts,
  accounts,
  busy,
  onCancelScheduled,
  onOpenInList,
}: {
  posts: CalendarPostInput[];
  accounts: Account[];
  busy: boolean;
  onCancelScheduled: (draftId: string) => Promise<void>;
  onOpenInList: (status: string) => void;
}) {
  const todayKey = useMemo(() => toKstDateKey(new Date()) ?? "2026-01-01", []);
  const initialParts = useMemo(() => parseDateKey(todayKey) ?? { year: 2026, month: 1, day: 1 }, [todayKey]);

  const [mode, setMode] = useState<CalendarViewMode>("month");
  const [includePublished, setIncludePublished] = useState(true);
  const [cursorYear, setCursorYear] = useState(initialParts.year);
  const [cursorMonth, setCursorMonth] = useState(initialParts.month);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const grouped = useMemo(() => groupCalendarPosts(posts, { includePublished }), [posts, includePublished]);

  const monthCells = useMemo(() => buildMonthGrid(cursorYear, cursorMonth), [cursorYear, cursorMonth]);
  const weekCells = useMemo(() => buildWeekGrid(selectedDateKey), [selectedDateKey]);

  const totalScheduledCount = useMemo(
    () => posts.filter((p) => p.status === "scheduled" && Boolean(p.scheduled_at)).length,
    [posts],
  );

  const goPrev = () => {
    if (mode === "month") {
      const next = shiftMonth(cursorYear, cursorMonth, -1);
      setCursorYear(next.year);
      setCursorMonth(next.month);
    } else {
      const nextKey = shiftDateKey(selectedDateKey, -7);
      setSelectedDateKey(nextKey);
      const parsed = parseDateKey(nextKey);
      if (parsed) {
        setCursorYear(parsed.year);
        setCursorMonth(parsed.month);
      }
    }
  };

  const goNext = () => {
    if (mode === "month") {
      const next = shiftMonth(cursorYear, cursorMonth, 1);
      setCursorYear(next.year);
      setCursorMonth(next.month);
    } else {
      const nextKey = shiftDateKey(selectedDateKey, 7);
      setSelectedDateKey(nextKey);
      const parsed = parseDateKey(nextKey);
      if (parsed) {
        setCursorYear(parsed.year);
        setCursorMonth(parsed.month);
      }
    }
  };

  const goToday = () => {
    setSelectedDateKey(todayKey);
    setCursorYear(initialParts.year);
    setCursorMonth(initialParts.month);
  };

  const handleCancel = async (draftId: string) => {
    setCancelingId(draftId);
    try {
      await onCancelScheduled(draftId);
    } finally {
      setCancelingId(null);
    }
  };

  const selectedItems = grouped[selectedDateKey] ?? [];
  const headerRangeLabel = mode === "month"
    ? `${cursorYear}년 ${cursorMonth}월`
    : weekCells.length === 7
      ? `${weekCells[0].month}/${weekCells[0].day} ~ ${weekCells[6].month}/${weekCells[6].day} (주간)`
      : `${cursorYear}년 ${cursorMonth}월`;

  return (
    <div className="space-y-4">
      {/* 상단 툴바 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-neutral-300 bg-white p-0.5" role="group" aria-label="캘린더 보기 전환">
            <button
              type="button"
              aria-pressed={mode === "month"}
              onClick={() => setMode("month")}
              className={`min-h-11 rounded-md px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                mode === "month" ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              월간 캘린더
            </button>
            <button
              type="button"
              aria-pressed={mode === "week"}
              onClick={() => setMode("week")}
              className={`min-h-11 rounded-md px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                mode === "week" ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              주간 타임테이블
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={goPrev}
              aria-label={mode === "month" ? "이전 달" : "이전 주"}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={goToday}
              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
            >
              오늘
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={mode === "month" ? "다음 달" : "다음 주"}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <p className="text-sm font-extrabold text-neutral-900">{headerRangeLabel}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-medium text-neutral-700">
            <input
              type="checkbox"
              checked={includePublished}
              onChange={(event) => setIncludePublished(event.target.checked)}
              className="h-4 w-4 accent-amber-600"
            />
            포스팅완료 함께 보기
          </label>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-800">
            예약 대기 {totalScheduledCount}건 (KST)
          </span>
        </div>
      </div>

      {/* 범례 */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-neutral-600">
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-900">
          <span className="h-2 w-2 rounded-full bg-amber-500" />예약 대기
        </span>
        {includePublished && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-900">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />포스팅완료
          </span>
        )}
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-900">
          <span className="h-2 w-2 rounded-full bg-rose-500" />예약 실패
        </span>
      </div>

      {/* 월간 그리드 */}
      {mode === "month" ? (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 text-center text-xs font-bold">
            {WEEKDAY_LABELS_KO.map((label, idx) => (
              <div
                key={label}
                className={`py-2 ${idx === 0 ? "text-rose-600" : idx === 6 ? "text-sky-700" : "text-neutral-700"}`}
              >
                {label}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthCells.map((cell) => {
              const items = grouped[cell.dateKey] ?? [];
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  aria-label={`${cell.year}년 ${cell.month}월 ${cell.day}일 (${items.length}건)`}
                  aria-pressed={isSelected}
                  className={`flex min-h-[76px] flex-col items-stretch border-b border-r border-neutral-200 p-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-amber-600 sm:min-h-[96px] sm:p-2 ${
                    isSelected
                      ? "bg-amber-50/80 ring-2 ring-inset ring-amber-500"
                      : cell.inCurrentMonth
                        ? "bg-white hover:bg-neutral-50"
                        : "bg-neutral-50/70 text-neutral-400 hover:bg-neutral-100/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isToday
                          ? "bg-neutral-900 text-white"
                          : cell.dayOfWeek === 0 && cell.inCurrentMonth
                            ? "text-rose-600"
                            : cell.dayOfWeek === 6 && cell.inCurrentMonth
                              ? "text-sky-700"
                              : cell.inCurrentMonth
                                ? "text-neutral-800"
                                : "text-neutral-400"
                      }`}
                    >
                      {cell.day}
                    </span>
                    {items.length > 0 && (
                      <span className="rounded-full bg-neutral-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {items.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1 overflow-hidden">
                    {items.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        className={`truncate rounded border px-1 py-0.5 text-[10px] font-semibold ${
                          STATUS_CHIP_TONE[item.status] ?? "border-neutral-200 bg-neutral-100 text-neutral-700"
                        }`}
                      >
                        <span className="font-bold">{item.timeLabel}</span>{" "}
                        <span className="hidden sm:inline">{summarizeBody(item.body, 14)}</span>
                      </div>
                    ))}
                    {items.length > 2 && (
                      <p className="text-[10px] font-bold text-neutral-500">+{items.length - 2}건 더보기</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* 주간 타임테이블 */
        <div className="grid gap-2.5 md:grid-cols-7">
          {weekCells.map((cell) => {
            const items = grouped[cell.dateKey] ?? [];
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;
            return (
              <div
                key={cell.dateKey}
                className={`flex flex-col rounded-xl border p-2.5 ${
                  isSelected
                    ? "border-amber-400 bg-amber-50/40"
                    : "border-neutral-200 bg-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey)}
                  className="mb-2 flex min-h-11 items-center justify-between border-b border-neutral-100 pb-2 text-left"
                >
                  <div>
                    <p
                      className={`text-[11px] font-bold ${
                        cell.dayOfWeek === 0 ? "text-rose-600" : cell.dayOfWeek === 6 ? "text-sky-700" : "text-neutral-500"
                      }`}
                    >
                      {WEEKDAY_LABELS_KO[cell.dayOfWeek]}요일
                    </p>
                    <p className="text-sm font-extrabold text-neutral-900">
                      {cell.month}/{cell.day}
                    </p>
                  </div>
                  {isToday && (
                    <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-[10px] font-bold text-white">오늘</span>
                  )}
                </button>
                {items.length ? (
                  <ul className="space-y-2">
                    {items.map((item) => {
                      const account = accountById.get(item.accountId);
                      const statusMeta = POST_STATUS[item.status as PostStatus] ?? { label: item.status, tone: "bg-neutral-100 text-neutral-700" };
                      return (
                        <li
                          key={item.id}
                          className={`rounded-lg border p-2 text-xs ${
                            STATUS_CHIP_TONE[item.status] ?? "border-neutral-200 bg-neutral-50 text-neutral-800"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-1 font-extrabold">
                              <CalendarClock size={12} />
                              {item.timeLabel}
                            </span>
                            <span className="text-[10px] font-bold">{statusMeta.label}</span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-neutral-800">
                            {summarizeBody(item.body, 50)}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-neutral-600">
                            <span className="truncate">@{account?.username ?? "계정"}</span>
                            {item.mediaCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 font-semibold">
                                <ImageIcon size={10} />
                                {item.mediaCount}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="py-4 text-center text-[11px] text-neutral-400">일정 없음</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 선택된 날짜 상세 패널 */}
      <section
        aria-label={`${selectedDateKey} 예약 및 발행 상세`}
        className="rounded-xl border border-neutral-200 bg-neutral-50 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-neutral-900">
            <CalendarClock size={16} className="text-amber-600" />
            {selectedDateKey} 일정 ({selectedItems.length}건)
          </h3>
          <button
            type="button"
            onClick={() => onOpenInList("scheduled")}
            className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
          >
            목록에서 예약 글 관리 →
          </button>
        </div>

        {selectedItems.length ? (
          <ul className="mt-3 space-y-2.5">
            {selectedItems.map((item) => (
              <CalendarDetailRow
                key={item.id}
                item={item}
                account={accountById.get(item.accountId)}
                busy={busy || cancelingId === item.id}
                onCancel={() => void handleCancel(item.id)}
                onOpenInList={() => onOpenInList(item.status)}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-neutral-500">
            선택한 날짜에는 예약되거나 발행된 글이 없습니다. 목록 보기에서 초안을 선택해 예약 발행 시각을 지정해 보세요.
          </p>
        )}
      </section>
    </div>
  );
}

function CalendarDetailRow({
  item,
  account,
  busy,
  onCancel,
  onOpenInList,
}: {
  item: CalendarPostItem;
  account?: Account;
  busy: boolean;
  onCancel: () => void;
  onOpenInList: () => void;
}) {
  const statusMeta = POST_STATUS[item.status as PostStatus] ?? { label: item.status, tone: "bg-neutral-100 text-neutral-700" };
  const permalink = safePostLink(item.permalink);

  return (
    <li className="rounded-xl border border-neutral-200 bg-white p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md bg-neutral-900 px-2 py-0.5 font-extrabold text-white">{item.timeLabel} KST</span>
          <span className={`rounded-full px-2 py-0.5 font-bold ${statusMeta.tone}`}>{statusMeta.label}</span>
          <span className="font-semibold text-neutral-700">@{account?.username ?? "연결 계정"}</span>
          {item.mediaCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] font-semibold text-neutral-600">
              <ImageIcon size={11} />
              미디어 {item.mediaCount}개
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {item.status === "scheduled" && (
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              <RotateCcw size={13} />
              예약 취소
            </button>
          )}
          {permalink && (
            <a
              href={permalink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              게시글 보기
              <ExternalLink size={12} />
            </a>
          )}
          <button
            type="button"
            onClick={onOpenInList}
            className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
          >
            목록 보기
          </button>
        </div>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
        {summarizeBody(item.body, 180)}
      </p>
      {item.errorMessage && (
        <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
          {item.errorMessage}
        </p>
      )}
    </li>
  );
}
