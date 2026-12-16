"use client";

import { useState } from "react";
import { Check, X, RotateCcw, ShieldCheck, Lock } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 기록·백업·보관 묶음(F-072, 073, 074, 075, 084, 087, 088, 090) 전용 시뮬레이션.
 * 저작권 귀속: BUYLIFE.
 */

/** F-072 발송 기록 관리 — 곳곳에 보낸 결과가 성공·실패로 남는다. */
export function SimSendLog() {
  const [log, setLog] = useState([
    { to: "a@거래처.kr", ch: "메일", ok: true },
    { to: "b@거래처.kr", ch: "메일", ok: false },
    { to: "010-1111-2222", ch: "문자", ok: true },
  ]);
  const [onlyFail, setOnlyFail] = useState(false);
  const shown = log.filter((l) => !onlyFail || !l.ok);
  return (
    <Shell title="어디가 실패했는지 한눈에 보세요" hint="발송할 때마다 받는 곳·수단·결과가 기록됩니다. 실패한 곳만 모아 볼 수 있습니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn active={onlyFail} onClick={() => setOnlyFail(!onlyFail)}>실패만 보기</Btn>
        <Btn onClick={() => setLog([...log, { to: `c${log.length}@거래처.kr`, ch: "메일", ok: log.length % 2 === 0 }])}>발송 한 건 더</Btn>
      </div>
      <ul className="space-y-1">
        {shown.map((l, i) => (
          <li key={i} className={row}>
            <span>{l.ch} · {l.to}</span>
            {l.ok ? <span className="text-emerald-400">성공</span> : <span className="text-red-300">실패</span>}
          </li>
        ))}
      </ul>
    </Shell>
  );
}

/** F-073 로그인 내역 조회 — 기기 종류와 접속 시각. */
export function SimLoginHistory() {
  const items = [
    { dev: "휴대폰(iPhone)", at: "3/4 09:12", me: true },
    { dev: "사무실 PC(Windows)", at: "3/3 18:40", me: true },
    { dev: "알 수 없는 기기(Linux)", at: "3/2 03:05", me: false },
  ];
  const [flag, setFlag] = useState<string | null>(null);
  return (
    <Shell title="내 계정의 접속 기록을 확인하세요" hint="어느 기기로 언제 들어왔는지 보여 줍니다. 내가 아닌 접속은 바로 신고할 수 있습니다.">
      <ul className="space-y-1">
        {items.map((x) => (
          <li key={x.dev} className={`${row} ${!x.me ? "!border-red-400/40" : ""}`}>
            <span>{x.dev} · {x.at}</span>
            {x.me ? <span className="text-gray-500">본인</span> : <Btn tone="no" onClick={() => setFlag(x.dev)}>내가 아님</Btn>}
          </li>
        ))}
      </ul>
      {flag && <p className="mt-2 text-[11px] text-amber-300">{flag} 접속을 신고했습니다. 비밀번호 변경을 권장합니다.</p>}
    </Shell>
  );
}

/** F-074 문서 열람 기록 — 배포한 자료를 누가 열었는지. */
export function SimViewLog() {
  const people = ["김하늘", "박서준", "이도윤"];
  const [opened, setOpened] = useState<string[]>([]);
  const open = (n: string) => { if (!opened.includes(n)) setOpened([...opened, n]); };
  return (
    <Shell title="직원들이 교안을 열어 보게 해 보세요" hint="누가 언제 처음 열었는지 기록됩니다. 아직 안 연 사람에게만 다시 안내할 수 있습니다.">
      <ul className="space-y-1">
        {people.map((n) => (
          <li key={n} className={row}>
            <span>{n}</span>
            {opened.includes(n) ? <span className="text-emerald-400">열람함</span> : <Btn onClick={() => open(n)}>열기</Btn>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-gray-400">
        열람 {opened.length}/{people.length}명 {opened.length < people.length && `· 미열람: ${people.filter((n) => !opened.includes(n)).join(", ")}`}
      </p>
    </Shell>
  );
}

/** F-075 업무 단계 체류 시간 — 어느 단계에서 밀리는지. */
export function SimStageTime() {
  const stages = [
    { n: "접수", h: 2 },
    { n: "검토 대기", h: 30 },
    { n: "결재 대기", h: 52 },
    { n: "완료 처리", h: 1 },
  ];
  const max = Math.max(...stages.map((s) => s.h));
  return (
    <Shell title="어디서 밀리는지 보세요" hint="단계마다 머문 시간이 막대로 나옵니다. 담당자에게 매번 물어보지 않아도 가장 오래 걸린 곳이 보입니다.">
      <ul className="space-y-1.5">
        {stages.map((s) => (
          <li key={s.n} className="text-xs text-gray-100">
            <div className="mb-0.5 flex justify-between"><span>{s.n}</span><span className={s.h === max ? "text-red-300" : "text-gray-400"}>{s.h}시간{s.h === max ? " · 가장 오래" : ""}</span></div>
            <div className="h-2 overflow-hidden rounded bg-white/10"><div className={`h-full ${s.h === max ? "bg-red-400/70" : "bg-gold/60"}`} style={{ width: `${(s.h / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

/** F-084 백업 복원 점검 — 백업이 실제로 열리는지 확인. */
export function SimRestoreCheck() {
  const backups = [
    { d: "3/2(월)", ok: true },
    { d: "3/3(화)", ok: false },
    { d: "3/4(수)", ok: true },
  ];
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  return (
    <Shell title="백업 파일을 열어 점검해 보세요" hint="백업만 쌓아 두고 끝내지 않고, 복원이 실제로 되는지 정기적으로 시험합니다.">
      <ul className="space-y-1">
        {backups.map((b) => (
          <li key={b.d} className={row}>
            <span>{b.d} 백업</span>
            {checked[b.d] ? (
              b.ok ? <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={12} /> 복원 성공</span>
                : <span className="inline-flex items-center gap-1 text-red-300"><X size={12} /> 열 수 없음 — 백업 다시 만들기</span>
            ) : <Btn onClick={() => setChecked({ ...checked, [b.d]: true })}>복원 시험</Btn>}
          </li>
        ))}
      </ul>
      <div className="mt-2"><Btn onClick={() => setChecked({})}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-087 보관 만료 처리 — 만든 날부터 N일, 만료일 당일 포함. */
export function SimExpiry() {
  const [today, setToday] = useState(30);
  const keep = 30; // 만든 날을 1일차로 세어 30일째까지 보관
  const status = today < keep ? "보관 중" : today === keep ? "만료일 당일 — 아직 보관" : "만료 — 정리 대상";
  return (
    <Shell title="만든 지 며칠째인지 골라 보세요" hint="30일 보관이면 만든 날부터 세어 만료일 당일까지는 남깁니다. 하루씩 어긋나 쓸 파일이 지워지지 않습니다.">
      <div className="mb-3 flex gap-1.5">
        {[29, 30, 31].map((d) => <Btn key={d} active={today === d} onClick={() => setToday(d)}>{d}일째</Btn>)}
      </div>
      <div className={row}>
        <span>작업 파일 · {today}일째</span>
        <span className={today > keep ? "text-red-300" : "text-emerald-400"}>{status}</span>
      </div>
    </Shell>
  );
}

/** F-088 자료 보존 예외 — 분쟁 중인 기록은 자동 정리에서 제외. */
export function SimLegalHold() {
  const [hold, setHold] = useState(true);
  const [swept, setSwept] = useState(false);
  const docs = [
    { t: "일반 상담 기록 (기한 지남)", held: false },
    { t: "민원 처리 중 상담 기록 (기한 지남)", held: hold },
  ];
  return (
    <Shell title="보존 예외를 켜고 정리를 돌려 보세요" hint="기한이 지난 문서는 자동으로 정리되지만, 분쟁·민원 중인 기록은 예외로 남깁니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn active={hold} onClick={() => { setHold(!hold); setSwept(false); }}><Lock size={12} /> 보존 예외 {hold ? "켬" : "끔"}</Btn>
        <Btn tone="no" onClick={() => setSwept(true)}>자동 정리 실행</Btn>
        <Btn onClick={() => setSwept(false)}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <ul className="space-y-1">
        {docs.map((d) => (
          <li key={d.t} className={row}>
            <span>{d.t}</span>
            {swept ? (d.held ? <span className="text-emerald-400">보존됨</span> : <span className="text-gray-500">삭제됨</span>) : d.held ? <span className={chip}>예외</span> : null}
          </li>
        ))}
      </ul>
      {swept && !hold && <p className="mt-2 text-[11px] text-red-300">예외를 끄면 분쟁 중인 기록까지 삭제됩니다.</p>}
    </Shell>
  );
}

/** F-090 소규모 집단 통계 비공개 — 인원이 적으면 평균을 가린다. */
export function SimSmallGroup() {
  const [min, setMin] = useState(5);
  const groups = [
    { n: "A반", c: 24, avg: 82 },
    { n: "B반", c: 3, avg: 91 },
    { n: "C반", c: 12, avg: 76 },
    { n: "D반", c: 2, avg: 55 },
  ];
  return (
    <Shell title="공개 기준 인원을 바꿔 보세요" hint="몇 명뿐인 반의 평균은 누구 점수인지 짐작됩니다. 기준 인원 미만이면 숫자를 가립니다.">
      <div className="mb-3 flex gap-1.5">
        {[1, 5, 10].map((m) => <Btn key={m} active={min === m} onClick={() => setMin(m)}>{m}명 미만 비공개</Btn>)}
      </div>
      <ul className="space-y-1">
        {groups.map((g) => (
          <li key={g.n} className={row}>
            <span>{g.n} ({g.c}명)</span>
            {g.c < min ? <span className="inline-flex items-center gap-1 text-gray-500"><ShieldCheck size={12} /> 비공개</span> : <span className="text-gold-light">평균 {g.avg}점</span>}
          </li>
        ))}
      </ul>
    </Shell>
  );
}
