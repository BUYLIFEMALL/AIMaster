"use client";

import { createContext, useContext, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import {
  toggleTopicActiveAction,
  deleteTopicAction,
  generateReportAction,
  updateTopicScheduleAction,
  updateTopicKeywordsAction,
  type GenerateReportState,
  type UpdateScheduleState,
} from "@/lib/actions/topics";
import { LOOKBACK_DAYS_OPTIONS } from "@/lib/validation";
import { NOTIFY_CHANNEL_OPTIONS, SCHEDULE_INTERVAL_OPTIONS, type NotifyChannel } from "@/lib/schedule";
import { clsx } from "@/lib/clsx";
import { currentTextModel, textModelGroups, textModelProvider, TEXT_PROVIDER_LABEL } from "@/lib/textModels";
import { EXPECTED_MEMBER_HEADER } from "@/lib/expectedMember";
import type { MemberTicket } from "@/lib/memberScreenGate";
import { validatePerplexitySetting } from "@/lib/perplexityModels";
import { KAKAO_PERPLEXITY_MODES, readSavedPerplexitySetting } from "@/lib/perplexitySetting";
import { reportNeedsReview, saveTopicForSettings, setReportNeedsReview } from "@/lib/perplexityTopicDraft";

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, h) => h);

function todayDateInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

interface TopicRowProps {
  id: string;
  topicName: string;
  keywords: string[];
  isActive: boolean;
  lookbackDays: number;
  scheduleEnabled: boolean;
  intervalMinutes: number | null;
  activeHourStart: number | null;
  activeHourEnd: number | null;
  notifyChannels: string[];
  targetGroupId: string | null;
  textModel: string | null;
  groups: { id: string; name: string }[];
}

const generateInitialState: GenerateReportState = {};
const scheduleInitialState: UpdateScheduleState = {};
const SETTINGS = "/settings#perplexity-settings";
const SETTING_ERRORS = new Set(["no_key", "auth", "forbidden", "balance", "tier", "tier_or_balance", "model", "setting"]);
const UNCERTAIN = "리포트 생성 또는 발송 결과를 확인하지 못했습니다. 다시 실행하기 전에 리포트와 발송 내역을 확인해 주세요.";

export const ManualReportMember = createContext<{
  ticket: MemberTicket;
  isCurrent: (ticket: MemberTicket) => boolean;
  reject: (ticket: MemberTicket) => void;
} | null>(null);

function ManualReportForm({ topicId }: { topicId: string }) {
  const router = useRouter();
  const member = useContext(ManualReportMember);
  const [state, setState] = useState<GenerateReportState>(() =>
    member && reportNeedsReview(member.ticket.owner, topicId)
      ? { error: UNCERTAIN, code: "uncertain" }
      : generateInitialState,
  );
  const [selection, setSelection] = useState(() => validatePerplexitySetting(readSavedPerplexitySetting(member?.ticket.owner)));
  const [pending, startReport] = useTransition();
  const inFlight = useRef(false);

  function saveForSettings() {
    if (member && member.isCurrent(member.ticket)) saveTopicForSettings(member.ticket.owner, topicId, Date.now());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!member || !member.isCurrent(member.ticket) || inFlight.current || state.code === "uncertain") return;
    const saved = readSavedPerplexitySetting(member.ticket.owner);
    const setting = validatePerplexitySetting(saved);
    setSelection(setting);
    if (!setting.ok) {
      setState({ error: setting.error, code: "setting" });
      return;
    }

    const data = new FormData();
    data.set("topicId", topicId);
    data.set(EXPECTED_MEMBER_HEADER, member.ticket.owner);
    if (saved !== null) data.set("perplexitySetting", JSON.stringify(saved));
    inFlight.current = true;
    setReportNeedsReview(member.ticket.owner, topicId, true);
    setState(generateInitialState);
    startReport(async () => {
      try {
        const result = await generateReportAction(generateInitialState, data);
        if (!member.isCurrent(member.ticket)) return;
        if (result.code !== "uncertain") setReportNeedsReview(member.ticket.owner, topicId, false);
        if (result.code === "member_mismatch") member.reject(member.ticket);
        else if (result.reportId) router.push(`/reports/${encodeURIComponent(result.reportId)}`);
        else setState(result);
      } catch {
        if (member.isCurrent(member.ticket)) setState({ error: UNCERTAIN, code: "uncertain" });
      } finally {
        inFlight.current = false;
      }
    });
  }

  if (!member) return null;
  return (
    <div>
      <form onSubmit={submit}>
        <button
          type="submit"
          disabled={pending || state.code === "uncertain"}
          className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700 transition-colors hover:bg-green-200 disabled:opacity-50"
        >
          {pending ? "생성 중..." : "✨ 지금 리포트 생성"}
        </button>
      </form>
      <p className="mt-2 text-xs text-neutral-600">
        {selection.ok ? KAKAO_PERPLEXITY_MODES[selection.mode].label : "Perplexity 설정 확인 필요"}
        {selection.ok && selection.mode === "search_model" && ` · ${selection.model}`}
        {" "}<Link href={SETTINGS} onClick={saveForSettings} className="font-semibold underline">설정에서 변경</Link>
      </p>
      {state.error && (
        <div role="status" className="mt-2 text-xs text-red-700">
          {state.error}{" "}
          {SETTING_ERRORS.has(state.code ?? "") && (
            <Link href={SETTINGS} onClick={saveForSettings} className="font-semibold underline">설정에서 Perplexity 확인하기</Link>
          )}
          {state.code === "uncertain" && (
            <div className="mt-1 flex flex-wrap gap-2">
              <Link href="/reports" className="underline">리포트 보기</Link>
              <Link href="/broadcast-log" className="underline">발송 내역 보기</Link>
              <button type="button" className="font-semibold underline" onClick={() => {
                setReportNeedsReview(member.ticket.owner, topicId, false);
                setState(generateInitialState);
              }}>내역을 확인했습니다</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// trending-product-finder의 watchlist(관심 목록) 카드와 동일한 레이아웃 — 예약 패널을
// 별도 버튼 뒤에 숨기지 않고 카드 안에 항상 펼쳐서 보여준다. 상단은 이름/키워드 +
// 활성 ON/OFF + 삭제, 그 아래 "지금 리포트 생성" 알약 버튼, 그리고 그 아래 항상 보이는
// "🔔 예약 리포트 알림" 패널(자체 ON/OFF + 주기/동작시간대/알림채널)로 구성한다.
export function TopicRow({
  id,
  topicName,
  keywords,
  isActive,
  lookbackDays,
  scheduleEnabled,
  intervalMinutes,
  activeHourStart,
  activeHourEnd,
  notifyChannels,
  targetGroupId,
  textModel,
  groups,
}: TopicRowProps) {
  // ── 예약(정기 자동 생성) 설정 — real_estate_sales의 MonitoringSettings.tsx /
  // trending-product-finder의 SourcingAlertControls.tsx와 동일하게, 버튼/셀렉트를 바꾸는
  // 즉시 자동 저장한다(별도 "저장" 버튼 없음).
  const [lookback, setLookback] = useState(lookbackDays);
  const [enabled, setEnabled] = useState(scheduleEnabled);
  const [interval, setInterval_] = useState(intervalMinutes ?? 1440);
  const [hoursRestricted, setHoursRestricted] = useState(activeHourStart !== null && activeHourEnd !== null);
  const [startHour, setStartHour] = useState(activeHourStart ?? 9);
  const [endHour, setEndHour] = useState(activeHourEnd ?? 22);
  const [channels, setChannels] = useState<string[]>(notifyChannels);
  const [groupId, setGroupId] = useState<string>(targetGroupId ?? "");
  // 리포트 글 정리 AI 모델(2026-11-14 — OpenAI·Claude·Gemini 중 회원이 고름, 고른 플랫폼의 본인 키 필요)
  const [model, setModel] = useState<string>(currentTextModel(textModel));
  // 회원 이용 만료일 설정(components/admin/SetExpiryModal.tsx)의 "빠른 설정" 캘린더
  // 패턴과 동일 — 날짜를 고르면 오늘까지의 경과일을 계산해서 기존 lookbackDays 값에
  // 그대로 채워 넣는다(새 컬럼 없이 기존 필드 재사용).
  const [startDateInput, setStartDateInput] = useState("");
  const [isSavingSchedule, startSavingSchedule] = useTransition();
  const [scheduleState, setScheduleState] = useState<UpdateScheduleState>(scheduleInitialState);
  const [scheduleSaved, setScheduleSaved] = useState(false);

  function saveSchedule(next: {
    lookback?: number;
    enabled?: boolean;
    interval?: number;
    hoursRestricted?: boolean;
    startHour?: number;
    endHour?: number;
    channels?: string[];
    groupId?: string;
    model?: string;
  }) {
    const merged = {
      lookback: next.lookback ?? lookback,
      enabled: next.enabled ?? enabled,
      interval: next.interval ?? interval,
      hoursRestricted: next.hoursRestricted ?? hoursRestricted,
      startHour: next.startHour ?? startHour,
      endHour: next.endHour ?? endHour,
      channels: next.channels ?? channels,
      groupId: next.groupId ?? groupId,
      model: next.model ?? model,
    };
    const fd = new FormData();
    fd.set("id", id);
    fd.set("lookbackDays", String(merged.lookback));
    fd.set("scheduleEnabled", String(merged.enabled));
    fd.set("intervalMinutes", String(merged.interval));
    fd.set("hoursRestricted", String(merged.hoursRestricted));
    fd.set("activeHourStart", String(merged.startHour));
    fd.set("activeHourEnd", String(merged.endHour));
    fd.set("targetGroupId", merged.groupId);
    fd.set("textModel", merged.model);
    merged.channels.forEach((c) => fd.append("notifyChannels", c));
    startSavingSchedule(async () => {
      const result = await updateTopicScheduleAction(scheduleInitialState, fd);
      setScheduleState(result);
      if (!result.error) {
        setScheduleSaved(true);
        setTimeout(() => setScheduleSaved(false), 1500);
      }
    });
  }

  function toggleChannel(channel: NotifyChannel) {
    const current = new Set(channels);
    if (current.has(channel)) current.delete(channel);
    else current.add(channel);
    const next = Array.from(current);
    setChannels(next);
    saveSchedule({ channels: next });
  }

  function applyStartDate() {
    if (!startDateInput) return;
    const start = new Date(`${startDateInput}T00:00:00`);
    const days = Math.max(1, Math.round((Date.now() - start.getTime()) / (24 * 60 * 60 * 1000)));
    setLookback(days);
    saveSchedule({ lookback: days });
  }

  // ── 키워드 개별 추가/삭제
  const [isEditingKeywords, setIsEditingKeywords] = useState(false);
  const [editKeywords, setEditKeywords] = useState<string[]>(keywords);
  const [newKeyword, setNewKeyword] = useState("");
  const [isSavingKeywords, setIsSavingKeywords] = useState(false);
  const [keywordsError, setKeywordsError] = useState<string | null>(null);

  function startEditingKeywords() {
    setEditKeywords(keywords);
    setNewKeyword("");
    setKeywordsError(null);
    setIsEditingKeywords(true);
  }

  function removeEditKeyword(target: string) {
    setEditKeywords((prev) => prev.filter((k) => k !== target));
  }

  function addEditKeyword() {
    const value = newKeyword.trim();
    if (!value || editKeywords.includes(value)) {
      setNewKeyword("");
      return;
    }
    setEditKeywords((prev) => [...prev, value]);
    setNewKeyword("");
  }

  async function saveKeywords() {
    setKeywordsError(null);
    setIsSavingKeywords(true);
    try {
      const fd = new FormData();
      fd.set("id", id);
      editKeywords.forEach((k) => fd.append("keywords", k));
      const result = await updateTopicKeywordsAction(fd);
      if (result.error) {
        setKeywordsError(result.error);
      } else {
        setIsEditingKeywords(false);
      }
    } finally {
      setIsSavingKeywords(false);
    }
  }

  return (
    <div id={`topic-${id}`} tabIndex={-1} className="scroll-mt-24 rounded-lg border border-neutral-200 bg-white p-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="text-sm font-bold text-neutral-900">{topicName}</p>
          {!isEditingKeywords ? (
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {keywords.map((k) => (
                <span key={k} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
                  {k}
                </span>
              ))}
              <button
                type="button"
                onClick={startEditingKeywords}
                className="shrink-0 text-[11px] text-blue-600 hover:text-blue-800"
              >
                ✏️ 키워드 수정
              </button>
            </div>
          ) : (
            <div className="mt-2 rounded-lg border border-neutral-200 bg-neutral-50 p-2">
              <div className="flex flex-wrap gap-1.5">
                {editKeywords.map((k) => (
                  <span
                    key={k}
                    className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs text-neutral-700 ring-1 ring-neutral-200"
                  >
                    {k}
                    <button
                      type="button"
                      onClick={() => removeEditKeyword(k)}
                      className="text-neutral-400 hover:text-red-600"
                      aria-label={`${k} 삭제`}
                    >
                      ×
                    </button>
                  </span>
                ))}
                {editKeywords.length === 0 && <p className="text-[11px] text-neutral-400">키워드가 없습니다. 추가해주세요.</p>}
              </div>
              <div className="mt-2 flex gap-1.5">
                <input
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addEditKeyword();
                    }
                  }}
                  placeholder="새 키워드 입력 후 Enter"
                  className="flex-1 rounded-lg border border-neutral-300 px-2 py-1 text-xs text-neutral-900 outline-none focus:border-neutral-900"
                />
                <Button type="button" variant="ghost" onClick={addEditKeyword}>
                  추가
                </Button>
              </div>
              {keywordsError && <p className="mt-1 text-[11px] text-red-600">{keywordsError}</p>}
              <div className="mt-2 flex gap-2">
                <Button type="button" disabled={isSavingKeywords} onClick={saveKeywords}>
                  {isSavingKeywords ? "저장 중..." : "저장"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setIsEditingKeywords(false)} disabled={isSavingKeywords}>
                  취소
                </Button>
              </div>
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <form action={toggleTopicActiveAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="isActive" value={String(isActive)} />
            <button
              type="submit"
              className={clsx(
                "rounded-full px-3 py-1 text-xs font-bold text-white transition-colors",
                isActive ? "bg-blue-600 hover:bg-blue-700" : "bg-red-500 hover:bg-red-600",
              )}
            >
              {isActive ? "ON" : "OFF"}
            </button>
          </form>
          <form action={deleteTopicAction}>
            <input type="hidden" name="id" value={id} />
            <button
              type="submit"
              className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white transition-colors hover:bg-red-500"
            >
              삭제
            </button>
          </form>
        </div>
      </div>

      <ManualReportForm topicId={id} />

      <div className="mt-3 rounded-xl border-2 border-blue-200 bg-blue-50/50 p-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-blue-900">🔔 예약 리포트 알림</p>
          <button
            type="button"
            onClick={() => {
              const next = !enabled;
              setEnabled(next);
              saveSchedule({ enabled: next });
            }}
            disabled={isSavingSchedule}
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-bold text-white transition-colors disabled:opacity-50",
              enabled ? "bg-blue-600 hover:bg-blue-700" : "bg-red-500 hover:bg-red-600",
            )}
          >
            {enabled ? "ON" : "OFF"}
          </button>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-blue-700/80">
          정해둔 주기마다 이 주제로 최신 정보를 검색해서 리포트를 만들고, 아래에서 켜둔
          채널로 보내드려요.
          <br />
          카카오톡을 켜두면 검토 없이 바로 발행되니, 확인 후 보내고 싶으면 텔레그램만
          켜두고 리포트 화면에서 직접 발송해주세요.
        </p>

        {enabled && (
          <div className="mt-2 space-y-2">
            <div className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-[11px] text-neutral-500">조회 범위</span>
              <select
                value={lookback}
                disabled={isSavingSchedule}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setLookback(next);
                  saveSchedule({ lookback: next });
                }}
                className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 outline-none focus:border-neutral-900"
              >
                {LOOKBACK_DAYS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-16 shrink-0 text-[11px] text-neutral-500">시작일 직접 선택</span>
              <input
                type="date"
                value={startDateInput}
                max={todayDateInputValue()}
                onChange={(e) => setStartDateInput(e.target.value)}
                disabled={isSavingSchedule}
                className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 outline-none focus:border-neutral-900"
              />
              <button
                type="button"
                disabled={isSavingSchedule || !startDateInput}
                onClick={applyStartDate}
                className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50"
              >
                적용
              </button>
            </div>
            <p className="pl-[72px] text-[11px] text-neutral-400">
              달력에서 날짜를 고르면 그날부터 오늘까지의 정보만 검색하도록 위 조회 범위가
              자동으로 계산돼요(회원 이용 만료일 설정과 동일한 방식).
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-16 shrink-0 text-[11px] text-neutral-500">AI 모델</span>
              <select
                value={model}
                disabled={isSavingSchedule}
                onChange={(e) => {
                  const next = e.target.value;
                  setModel(next);
                  saveSchedule({ model: next });
                }}
                className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 outline-none focus:border-neutral-900"
              >
                {textModelGroups().map((g) => (
                  <optgroup key={g.provider} label={g.label}>
                    {g.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <p className="pl-[72px] text-[11px] text-neutral-400">
              리포트 글을 정리할 AI예요. 고른 플랫폼({TEXT_PROVIDER_LABEL[textModelProvider(model)]})의 본인 API 키가 설정에 있어야 하고, 「지금 생성」과 예약 생성 모두 이 모델을 써요.
            </p>

            <div className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-[11px] text-neutral-500">주기</span>
              <select
                value={interval}
                disabled={isSavingSchedule}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setInterval_(next);
                  saveSchedule({ interval: next });
                }}
                className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 outline-none focus:border-neutral-900"
              >
                {SCHEDULE_INTERVAL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-16 shrink-0 text-[11px] text-neutral-500">동작 시간대</span>
              <button
                type="button"
                disabled={isSavingSchedule}
                onClick={() => {
                  const next = !hoursRestricted;
                  setHoursRestricted(next);
                  saveSchedule({ hoursRestricted: next });
                }}
                className={clsx(
                  "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50",
                  hoursRestricted ? "border-blue-400 bg-blue-100 text-blue-700" : "border-neutral-300 bg-white text-neutral-500",
                )}
              >
                {hoursRestricted ? "특정 시간대만" : "종일"}
              </button>

              {hoursRestricted && (
                <div className="flex items-center gap-1.5 text-xs">
                  <select
                    value={startHour}
                    disabled={isSavingSchedule}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setStartHour(next);
                      saveSchedule({ startHour: next });
                    }}
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900"
                  >
                    {HOUR_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}시
                      </option>
                    ))}
                  </select>
                  <span className="text-neutral-400">~</span>
                  <select
                    value={endHour}
                    disabled={isSavingSchedule}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setEndHour(next);
                      saveSchedule({ endHour: next });
                    }}
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900"
                  >
                    {HOUR_OPTIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}시
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {NOTIFY_CHANNEL_OPTIONS.map((c) => {
                const checked = channels.includes(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => toggleChannel(c.value)}
                    disabled={isSavingSchedule}
                    className={clsx(
                      "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50",
                      checked ? "border-blue-500 bg-blue-500 text-white" : "border-neutral-300 bg-white text-neutral-500",
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            {channels.length === 0 && <p className="text-[11px] text-amber-600">채널을 최소 1개 선택해야 발송됩니다.</p>}
            <p className="text-[11px] leading-snug text-neutral-400">
              설정 페이지에 등록해둔 채널(카카오톡/텔레그램/이메일) 중 선택한 것으로 이
              주제의 리포트를 보내드립니다. 카카오톡은 검토 없이 즉시 발행되니 신중하게
              켜주세요.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <span className="w-16 shrink-0 text-[11px] text-neutral-500">발송 대상</span>
              <select
                value={groupId}
                disabled={isSavingSchedule}
                onChange={(e) => {
                  const next = e.target.value;
                  setGroupId(next);
                  saveSchedule({ groupId: next });
                }}
                className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 outline-none focus:border-neutral-900"
              >
                <option value="">전체 수신자</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="pl-[72px] text-[11px] text-neutral-400">
              카카오톡(즉시 발송·텔레그램 승인 발행·리포트 화면 수동 발송 모두 포함)이 이
              주제의 수신자 목록 발송 대상을 정해요. &ldquo;전체 수신자&rdquo;를 두면 등록된
              모든 수신자(미분류 포함)에게, 그룹을 고르면 그 그룹에 속한 수신자에게만
              나갑니다. 본인 알림(나에게 보내기/카카오 채널)에는 영향 없어요.
            </p>
            {scheduleSaved && <p className="text-[11px] text-emerald-600">저장됐어요.</p>}
          </div>
        )}

        {scheduleState.error && <p className="mt-2 text-[11px] text-red-600">{scheduleState.error}</p>}
      </div>
    </div>
  );
}
