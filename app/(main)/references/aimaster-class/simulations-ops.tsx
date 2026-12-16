"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Star, Check } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 작업·운영, 편의 묶음(F-133, 134, 135, 136, 137, 139, 140, 141, 143, 144, 145, 147, 150) 전용 시뮬레이션.
 * 저작권 귀속: BUYLIFE.
 */

/** F-133 작업 대기열 — 접수 순서대로 한 번에 1개. */
export function SimQueue() {
  const [q, setQ] = useState<string[]>(["월간 보고서", "수료증 묶음"]);
  const [done, setDone] = useState<string[]>([]);
  const [seq, setSeq] = useState(1);
  const runNext = () => { if (q.length) { setDone([...done, q[0]]); setQ(q.slice(1)); } };
  return (
    <Shell title="작업을 줄 세워 보세요" hint="접수한 순서대로 한 번에 하나씩만 처리됩니다. 몰려도 서버가 한꺼번에 무너지지 않습니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn onClick={() => { setQ([...q, `작업 ${seq}`]); setSeq(seq + 1); }}>작업 접수</Btn>
        <Btn tone="ok" disabled={!q.length} onClick={runNext}>하나 처리</Btn>
        <Btn onClick={() => { setQ(["월간 보고서", "수료증 묶음"]); setDone([]); setSeq(1); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <ul className="space-y-1">
        {q.map((x, i) => <li key={x} className={row}><span>{x}</span><span className={chip}>{i === 0 ? "다음 차례" : `${i + 1}번째 대기`}</span></li>)}
        {done.map((x) => <li key={x} className={`${row} text-gray-500`}><span>{x}</span><span>완료</span></li>)}
      </ul>
    </Shell>
  );
}

/** F-134 작업 취소 — 한 장 끝날 때마다 확인, 완료분은 남긴다. */
export function SimCancelJob() {
  const [made, setMade] = useState(0);
  const [running, setRunning] = useState(false);
  const [canceled, setCanceled] = useState(false);
  const total = 8;
  useEffect(() => {
    if (!running || canceled) return;
    if (made >= total) { setRunning(false); return; }
    const t = setTimeout(() => setMade((m) => m + 1), 500);
    return () => clearTimeout(t);
  }, [running, made, canceled]);
  return (
    <Shell title="수료증 8장을 만들다 멈춰 보세요" hint="한 장이 끝날 때마다 취소 여부를 확인해 확실히 멈춥니다. 만든 것은 남기고, 못 만든 것은 따로 표시합니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn disabled={running || made >= total} onClick={() => { setCanceled(false); setRunning(true); }}>시작</Btn>
        <Btn tone="no" disabled={!running} onClick={() => { setCanceled(true); setRunning(false); }}>취소</Btn>
        <Btn onClick={() => { setRunning(false); setCanceled(false); setMade(0); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <p className="text-xs text-gray-300">완료 {made}장 {canceled && `· 미처리 ${total - made}장 (취소됨)`}</p>
    </Shell>
  );
}

/** F-135 사용량 한도 관리 — 계정마다 한 달 10회. */
export function SimQuota() {
  const [used, setUsed] = useState(8);
  const limit = 10;
  return (
    <Shell title="보고서를 만들어 한도를 써 보세요" hint="보고서 생성 1번이 1회입니다. 계정마다 한 달 10회까지, 넘으면 안내와 함께 막힙니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn disabled={used >= limit} onClick={() => setUsed(used + 1)}>보고서 생성</Btn>
        <Btn onClick={() => setUsed(8)}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <div className="h-2 overflow-hidden rounded bg-white/10"><div className={`h-full ${used >= limit ? "bg-red-400/70" : "bg-gold/60"}`} style={{ width: `${(used / limit) * 100}%` }} /></div>
      <p className={`mt-1 text-[11px] ${used >= limit ? "text-red-300" : "text-gray-400"}`}>{used}/{limit}회 사용{used >= limit && " · 이번 달 한도를 모두 썼어요"}</p>
    </Shell>
  );
}

/** F-136 서비스 점검 모드 — 고른 기능만 멈춘다. */
export function SimMaintenance() {
  const [on, setOn] = useState(false);
  const feats = [
    { n: "신규 신청 접수", blocked: true },
    { n: "공지 읽기", blocked: false },
    { n: "지난 자료 조회", blocked: false },
  ];
  return (
    <Shell title="점검 모드를 켜 보세요" hint="점검 중에도 공지 읽기·지난 자료 조회는 열어 두고, 신규 신청 접수만 멈춥니다.">
      <div className="mb-3"><Btn active={on} onClick={() => setOn(!on)}>점검 모드 {on ? "켬" : "끔"}</Btn></div>
      <ul className="space-y-1">
        {feats.map((f) => <li key={f.n} className={row}><span>{f.n}</span>{on && f.blocked ? <span className="text-amber-300">점검 중 — 잠시 후 이용해 주세요</span> : <span className="text-emerald-400">이용 가능</span>}</li>)}
      </ul>
    </Shell>
  );
}

/** F-137 기능별 공개 설정 — 시범반에게만 새 화면. */
export function SimFeatureFlag() {
  const [flag, setFlag] = useState(true);
  const [who, setWho] = useState<"시범반" | "일반">("일반");
  const sees = flag && who === "시범반";
  return (
    <Shell title="누가 새 화면을 보나요" hint="새 신청서 화면을 시범반 직원에게만 먼저 열어 둡니다. 문제가 없으면 전체로 넓힙니다.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Btn active={flag} onClick={() => setFlag(!flag)}>새 화면 공개 {flag ? "켬" : "끔"}</Btn>
        {(["시범반", "일반"] as const).map((w) => <Btn key={w} active={who === w} onClick={() => setWho(w)}>{w} 직원</Btn>)}
      </div>
      <div className={row}><span>{who} 직원 화면</span><span className={sees ? "text-emerald-400" : "text-gray-400"}>{sees ? "새 신청서 화면" : "기존 신청서 화면"}</span></div>
    </Shell>
  );
}

/** F-139 오류 접수 번호 발급 — 오류마다 문의 번호, 내부 내용은 감춘다. */
export function SimErrorCode() {
  const [n, setN] = useState<string | null>(null);
  return (
    <Shell title="오류를 일으켜 보세요" hint="오류가 나면 내부 내용 대신 문의 번호와 고객센터 안내만 보여 주고, 같은 번호로 원인을 찾아봅니다.">
      <Btn tone="no" onClick={() => setN(`E-${String(Math.floor(Math.random() * 9000) + 1000)}`)}>저장 실패 만들기</Btn>
      {n && (
        <div className="mt-2 rounded-lg border border-red-400/40 bg-red-400/5 p-2 text-xs text-gray-100">
          처리 중 문제가 생겼어요. 문의 번호 <b className="text-red-300">{n}</b> 를 고객센터에 알려 주세요.
        </div>
      )}
    </Shell>
  );
}

/** F-140 작업 시간 제한 — 5분을 넘기면 시간 초과(체험은 5초). */
export function SimTimeout() {
  const [sec, setSec] = useState(0);
  const [running, setRunning] = useState(false);
  const limit = 5;
  useEffect(() => {
    if (!running) return;
    if (sec >= limit) { setRunning(false); return; }
    const t = setTimeout(() => setSec(sec + 1), 1000);
    return () => clearTimeout(t);
  }, [running, sec]);
  const out = sec >= limit;
  return (
    <Shell title="멈춘 변환 작업을 기다려 보세요" hint="파일 변환은 5분까지(체험에선 5초). 넘으면 시간 초과로 표시하고 다시 처리하도록 안내합니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn disabled={running} onClick={() => { setSec(0); setRunning(true); }}>변환 시작</Btn>
        <Btn onClick={() => { setRunning(false); setSec(0); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <div className={row}><span>수업영상 변환 · {sec}초</span><span className={out ? "text-red-300" : running ? "text-gold-light" : "text-gray-500"}>{out ? "시간 초과 — 다시 처리해 주세요" : running ? "진행 중" : "대기"}</span></div>
    </Shell>
  );
}

/** F-141 자동 저장 — 입력을 멈추고 5초 뒤(체험은 2초) 초안으로 보관. */
export function SimAutosave() {
  const [text, setText] = useState("");
  const [saved, setSaved] = useState("");
  useEffect(() => {
    if (text === saved) return;
    const t = setTimeout(() => setSaved(text), 2000);
    return () => clearTimeout(t);
  }, [text, saved]);
  return (
    <Shell title="자기소개를 써 보세요" hint="입력을 멈추고 5초 뒤(체험에선 2초) 초안으로 자동 보관됩니다. 창이 닫혀도 글이 남습니다.">
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="참가 목적을 적어 보세요"
        className="w-full rounded-lg border border-white/15 bg-black/30 p-2 text-xs text-gray-100 outline-none focus:border-gold/50" />
      <p className={`mt-1 text-[11px] ${text === saved ? "text-emerald-300" : "text-gray-500"}`}>{text === saved ? (saved ? "초안 저장됨" : "") : "입력 중…"}</p>
    </Shell>
  );
}

/** F-143 즐겨찾기 — 자주 쓰는 자료를 내 목록 맨 위에. */
export function SimFavorite() {
  const base = ["교재 A", "양식 B", "교재 C", "양식 D"];
  const [fav, setFav] = useState<string[]>([]);
  const toggle = (x: string) => setFav(fav.includes(x) ? fav.filter((f) => f !== x) : [...fav, x]);
  return (
    <Shell title="별을 눌러 보세요" hint="별을 켠 자료는 내 메뉴 맨 위에 모입니다. 다른 사람에게는 영향이 없습니다.">
      <p className="mb-1 text-[11px] text-gray-400">내 즐겨찾기: {fav.length ? fav.join(", ") : "없음"}</p>
      <ul className="space-y-1">
        {base.map((x) => (
          <li key={x} className={row}>
            <span>{x}</span>
            <button type="button" onClick={() => toggle(x)} aria-label={`${x} 즐겨찾기`}><Star size={14} className={fav.includes(x) ? "fill-yellow-400 text-yellow-400" : "text-gray-500"} /></button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

/** F-144 최근 본 자료 — 최근 5개만, 다시 열면 맨 앞으로. */
export function SimRecent() {
  const docs = ["1주차 교안", "2주차 교안", "3주차 교안", "4주차 교안", "5주차 교안", "6주차 교안"];
  const [recent, setRecent] = useState<string[]>([]);
  const open = (d: string) => setRecent([d, ...recent.filter((x) => x !== d)].slice(0, 5));
  return (
    <Shell title="교안을 열어 보세요" hint="방금 본 자료가 맨 앞에 쌓이고 최근 5개까지만 남습니다. 다시 열면 맨 앞으로 올라옵니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">{docs.map((d) => <Btn key={d} onClick={() => open(d)}>{d}</Btn>)}</div>
      <ol className="space-y-1">{recent.map((r, i) => <li key={r} className={row}><span>{i + 1}. {r}</span></li>)}</ol>
      {recent.length === 0 && <p className="text-[11px] text-gray-500">아직 연 자료가 없습니다.</p>}
    </Shell>
  );
}

/** F-145 검색 조건 저장 — 지점+과정+기간에 이름 붙이기. */
export function SimSavedSearch() {
  const [branch, setBranch] = useState("서울");
  const [course, setCourse] = useState("엑셀");
  const [saved, setSaved] = useState<string[]>([]);
  const [applied, setApplied] = useState<string | null>(null);
  return (
    <Shell title="자주 쓰는 조건을 저장하세요" hint="조건에 이름을 붙여 두면 한 번에 불러옵니다. 나만 볼 수 있습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {["서울", "부산"].map((b) => <Btn key={b} active={branch === b} onClick={() => setBranch(b)}>{b}</Btn>)}
        {["엑셀", "AI"].map((c) => <Btn key={c} active={course === c} onClick={() => setCourse(c)}>{c}</Btn>)}
        <Btn tone="ok" onClick={() => { const n = `${branch} ${course} 3월`; if (!saved.includes(n)) setSaved([...saved, n]); }}>이름 붙여 저장</Btn>
      </div>
      <ul className="space-y-1">{saved.map((s) => <li key={s} className={row}><span>{s}</span><Btn active={applied === s} onClick={() => setApplied(s)}>불러오기</Btn></li>)}</ul>
      {applied && <p className="mt-2 text-[11px] text-emerald-300">「{applied}」 조건으로 검색했습니다.</p>}
    </Shell>
  );
}

/** F-147 이동 전 미저장 경고 — 저장 안 한 변경이 있으면 한 번 묻는다. */
export function SimLeaveGuard() {
  const [dirty, setDirty] = useState(false);
  const [asked, setAsked] = useState(false);
  const [left, setLeft] = useState(false);
  const leave = () => (dirty ? setAsked(true) : setLeft(true));
  return (
    <Shell title="편집하다가 다른 곳으로 가 보세요" hint="저장하지 않은 변경이 있을 때만 나가기 전에 확인합니다. 변경이 없으면 그냥 나갑니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <Btn onClick={() => { setDirty(true); setLeft(false); setAsked(false); }}>내용 고치기</Btn>
        <Btn onClick={() => { setDirty(false); setAsked(false); }}><Check size={12} /> 저장</Btn>
        <Btn onClick={leave}>다른 화면으로 이동</Btn>
        <Btn onClick={() => { setDirty(false); setAsked(false); setLeft(false); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      {asked && (
        <div className="rounded-lg border border-amber-400/40 bg-amber-400/5 p-2 text-xs text-gray-100">
          저장하지 않은 변경이 있어요. 나갈까요?
          <span className="ml-2 inline-flex gap-1"><Btn tone="no" onClick={() => { setLeft(true); setAsked(false); }}>나가기</Btn><Btn onClick={() => setAsked(false)}>계속 편집</Btn></span>
        </div>
      )}
      <p className="mt-2 text-[11px] text-gray-500">{left ? "다른 화면으로 이동했습니다." : dirty ? "저장 안 된 변경 있음" : "변경 없음"}</p>
    </Shell>
  );
}

/** F-150 검색어 자동완성 — 2글자부터 공개 강좌 이름만 추천. */
export function SimAutocomplete() {
  const courses = ["엑셀 기초", "엑셀 심화", "AI 글쓰기", "AI 이미지 만들기", "파워포인트 입문"];
  const [q, setQ] = useState("");
  const hits = q.trim().length >= 2 ? courses.filter((c) => c.toLowerCase().includes(q.trim().toLowerCase())) : [];
  return (
    <Shell title="두 글자만 쳐 보세요" hint="2글자부터 공개 강좌 이름만 추천합니다. 비공개 강좌는 나오지 않습니다.">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 엑셀"
        className="w-full rounded-lg border border-white/15 bg-black/30 px-2 py-1.5 text-xs text-gray-100 outline-none focus:border-gold/50" />
      <ul className="mt-1 space-y-1">{hits.map((h) => <li key={h} className={row}>{h}</li>)}</ul>
      {q.trim().length === 1 && <p className="mt-1 text-[11px] text-gray-500">한 글자만으로는 추천하지 않아요.</p>}
    </Shell>
  );
}
