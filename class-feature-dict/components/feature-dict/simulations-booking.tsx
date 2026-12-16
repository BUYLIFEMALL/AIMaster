"use client";

import { useEffect, useState } from "react";
import { Check, X, RotateCcw, Clock, Send } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 예약·일정 묶음(F-051, 060, 063~066, 068, 069) 전용 시뮬레이션. 저작권 귀속: BUYLIFE.
 */

/** F-051 예약 알림 — 수업 시각 기준 하루 전·1시간 전에 자동 발송. */
export function SimReminder() {
  const marks = [
    { label: "하루 전 (3/3 10:00)", at: 0 },
    { label: "1시간 전 (3/4 09:00)", at: 1 },
    { label: "수업 시작 (3/4 10:00)", at: 2 },
  ];
  const [now, setNow] = useState(-1);
  return (
    <Shell title="시간을 흘려 보내 보세요" hint="수업 시작 시각을 기준으로 정한 만큼 앞서 알림이 저절로 나갑니다. 담당자가 직접 보내지 않아도 됩니다.">
      <ul className="space-y-1">
        {marks.map((m) => (
          <li key={m.label} className={row}>
            <span>{m.label}</span>
            {m.at <= now && m.at < 2 ? (
              <span className="inline-flex items-center gap-1 text-emerald-400"><Send size={12} /> 안내 발송됨</span>
            ) : m.at === 2 && now >= 2 ? (
              <span className={chip}>수업 시작</span>
            ) : (
              <span className="text-gray-500">대기</span>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-1.5">
        <Btn disabled={now >= 2} onClick={() => setNow(now + 1)}><Clock size={12} /> 다음 시점으로</Btn>
        <Btn onClick={() => setNow(-1)}><RotateCcw size={12} /> 처음</Btn>
      </div>
    </Shell>
  );
}

/** F-060 예약 발송 취소 — 보낼 시각 전까지 특정 예약 한 건만 취소. */
export function SimCancelScheduled() {
  const [list, setList] = useState([
    { id: "R-101", name: "봄 행사 안내", state: "대기" },
    { id: "R-102", name: "수강 갱신 안내", state: "대기" },
    { id: "R-103", name: "설문 요청", state: "대기" },
  ]);
  const [sentUpTo, setSentUpTo] = useState(0);
  const mark = (i: number, state: string) => setList(list.map((x, k) => (k === i ? { ...x, state } : x)));
  return (
    <Shell title="행사가 취소됐다면 그 예약만 지우세요" hint="발송 대기 중인 예약 한 건만 취소됩니다. 이미 나간 것은 취소할 수 없습니다.">
      <ul className="space-y-1">
        {list.map((x, i) => (
          <li key={x.id} className={row}>
            <span>{x.id} · {x.name}</span>
            {x.state === "대기" ? (
              <Btn tone="no" onClick={() => mark(i, "취소됨")}><X size={12} /> 취소</Btn>
            ) : (
              <span className={x.state === "취소됨" ? "text-gray-500" : "text-emerald-400"}>{x.state}</span>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-1.5">
        <Btn
          disabled={!list.some((x) => x.state === "대기")}
          onClick={() => { const i = list.findIndex((x) => x.state === "대기"); if (i >= 0) { mark(i, "발송 완료"); setSentUpTo(sentUpTo + 1); } }}
        >
          시간이 되어 발송됨
        </Btn>
        <Btn onClick={() => { setList(list.map((x) => ({ ...x, state: "대기" }))); setSentUpTo(0); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
    </Shell>
  );
}

/** F-063 대기 순번 관리 — 1번이 빠지면 나머지가 빈 번호 없이 당겨진다. */
export function SimWaitlist() {
  const base = ["김하늘", "박서준", "이도윤", "최민아"];
  const [q, setQ] = useState(base);
  return (
    <Shell title="대기자가 포기하면 어떻게 되나요" hint="접수가 빠른 순서대로 번호가 매겨지고, 한 명이 빠지면 뒷사람이 빈 번호 없이 즉시 당겨집니다.">
      <ul className="space-y-1">
        {q.map((n, i) => (
          <li key={n} className={row}>
            <span><span className={`${chip} mr-2`}>{i + 1}번</span>{n}</span>
            <Btn onClick={() => setQ(q.filter((x) => x !== n))}>포기</Btn>
          </li>
        ))}
        {q.length === 0 && <li className="text-[11px] text-gray-500">대기자가 없습니다.</li>}
      </ul>
      <div className="mt-2"><Btn onClick={() => setQ(base)}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-064 반복 일정 생성 — 매주 화요일 4회, 정한 횟수만큼만. */
export function SimRecurrence() {
  const [count, setCount] = useState(4);
  const start = new Date(2026, 2, 3); // 2026-03-03 화
  const dates = Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + 7 * i);
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (화)`;
  });
  return (
    <Shell title="반복 횟수를 바꿔 보세요" hint="규칙(매주 화요일)과 횟수만 정하면 날짜가 자동으로 만들어집니다. 손으로 복사하다 한 주가 빠지는 일이 없습니다.">
      <div className="mb-3 flex gap-1.5">
        {[2, 4, 6].map((n) => <Btn key={n} active={count === n} onClick={() => setCount(n)}>{n}회</Btn>)}
      </div>
      <ul className="space-y-1">
        {dates.map((d, i) => <li key={d} className={row}><span>{i + 1}회차</span><span>{d}</span></li>)}
      </ul>
    </Shell>
  );
}

/** F-065 반복 일정 예외 처리 — 한 회차만 휴강, 나머지는 그대로. */
export function SimRecurrenceException() {
  const weeks = ["1주차", "2주차", "3주차", "4주차"];
  const [off, setOff] = useState<number | null>(null);
  return (
    <Shell title="한 주만 쉬어 보세요" hint="선택한 회차만 휴강 처리됩니다. 전체 반복을 지우면 네 번 수업이 모두 사라지니, 회차 단위로 고칩니다.">
      <ul className="space-y-1">
        {weeks.map((w, i) => (
          <li key={w} className={row}>
            <span className={off === i ? "text-gray-500 line-through" : ""}>{w} 화요일 수업</span>
            {off === i ? <span className="text-amber-300">휴강 (예약 중지)</span>
              : <Btn onClick={() => setOff(i)}>이 회차만 휴강</Btn>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-gray-500">진행되는 수업 {off === null ? 4 : 3}회</p>
      <div className="mt-2"><Btn onClick={() => setOff(null)}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-066 예약 불가일 설정 — 지정한 휴무일·지점만 접수 제한. */
export function SimBlackout() {
  const [branch, setBranch] = useState<"가" | "나">("가");
  const [day, setDay] = useState(11);
  const blocked = day === 12 && branch === "가";
  return (
    <Shell title="날짜와 지점을 골라 예약해 보세요" hint="12일(공휴일)은 '가 지점'만 쉽니다. 지정한 날·지점에서만 접수가 막힙니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {(["가", "나"] as const).map((b) => <Btn key={b} active={branch === b} onClick={() => setBranch(b)}>{b} 지점</Btn>)}
        {[11, 12, 13].map((d) => <Btn key={d} active={day === d} onClick={() => setDay(d)}>{d}일</Btn>)}
      </div>
      <div className={row}>
        <span>{branch} 지점 · 3월 {day}일</span>
        {blocked ? <span className="inline-flex items-center gap-1 text-red-300"><X size={12} /> 휴무일 — 예약 불가</span>
          : <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={12} /> 예약 가능</span>}
      </div>
    </Shell>
  );
}

/** F-068 예약 변경 기한 — 시작 2시간 전까지만 변경. */
export function SimChangeDeadline() {
  const options = [5, 3, 2, 1];
  const [left, setLeft] = useState(3);
  const ok = left >= 2;
  return (
    <Shell title="수업 시작까지 남은 시간을 골라 보세요" hint="수업 시작 2시간 전까지만 변경할 수 있습니다. 직전 변경은 안내 문구와 함께 막힙니다.">
      <div className="mb-3 flex gap-1.5">
        {options.map((h) => <Btn key={h} active={left === h} onClick={() => setLeft(h)}>{h}시간 전</Btn>)}
      </div>
      <Btn disabled={!ok} onClick={() => undefined}>예약 시간 변경</Btn>
      <p className={`mt-2 text-[11px] ${ok ? "text-emerald-300" : "text-red-300"}`}>
        {ok ? "변경할 수 있습니다." : "마감이 지나 변경할 수 없어요."}
      </p>
    </Shell>
  );
}

/** F-069 임시 좌석 확보 — 고른 뒤 3분(여기선 10초로 축소) 동안만 잡아 둔다. */
export function SimSeatHold() {
  const [left, setLeft] = useState<number | null>(null);
  const [paid, setPaid] = useState(false);
  useEffect(() => {
    if (left === null || paid) return;
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left, paid]);
  const expired = left === 0 && !paid;
  return (
    <Shell title="좌석을 고르고 결제해 보세요" hint="고른 뒤 3분 동안 임시로 확보됩니다(체험에선 10초로 줄였어요). 결제하면 확정, 시간이 지나면 풀립니다.">
      <div className={row}>
        <span>B열 7번</span>
        <span className={chip}>
          {paid ? "확정" : expired ? "확보 해제" : left === null ? "선택 가능" : `임시 확보 · ${left}초`}
        </span>
      </div>
      <div className="mt-2 flex gap-1.5">
        <Btn disabled={left !== null && !expired} onClick={() => { setLeft(10); setPaid(false); }}>좌석 선택</Btn>
        <Btn tone="ok" disabled={left === null || expired || paid} onClick={() => setPaid(true)}>결제 완료</Btn>
        <Btn onClick={() => { setLeft(null); setPaid(false); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
    </Shell>
  );
}
