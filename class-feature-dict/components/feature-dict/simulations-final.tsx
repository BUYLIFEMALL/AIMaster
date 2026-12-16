"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Check, X } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 마지막 묶음(F-077, 078, 079, 080, 083, 086, 089, 095, 101, 110, 119, 127~129, 131, 132, 138, 142, 146, 148, 149)
 * 전용 시뮬레이션. 저작권 귀속: BUYLIFE.
 */

/** F-077 작업별 처리 내역 — 대량 작업에서 실패한 건만 골라 본다. */
export function SimJobItems() {
  const items = [
    { no: 1, ok: true }, { no: 2, ok: true }, { no: 3, ok: false, why: "이름 누락" }, { no: 4, ok: true }, { no: 5, ok: false, why: "연락처 형식 오류" },
  ];
  const [only, setOnly] = useState(false);
  return (
    <Shell title="수료증 5장 결과를 보세요" hint="'완료'만 뜨지 않고 한 장씩 번호·결과·실패 사유가 남아, 빠진 장만 바로 찾습니다.">
      <div className="mb-2"><Btn active={only} onClick={() => setOnly(!only)}>실패만 보기</Btn></div>
      <ul className="space-y-1">{items.filter((i) => !only || !i.ok).map((i) => <li key={i.no} className={row}><span>{i.no}번 수료증</span>{i.ok ? <span className="text-emerald-400">성공</span> : <span className="text-red-300">실패 · {i.why}</span>}</li>)}</ul>
    </Shell>
  );
}

/** F-078 업무별 시간 기록 — 휴식은 빼고 따로 표시. */
export function SimTimeLog() {
  const [skip, setSkip] = useState(true);
  const rows = [{ n: "교안 작성", m: 150 }, { n: "상담", m: 90 }, { n: "휴식", m: 60 }];
  const work = rows.filter((r) => r.n !== "휴식").reduce((a, b) => a + b.m, 0);
  const all = rows.reduce((a, b) => a + b.m, 0);
  const fmt = (m: number) => `${Math.floor(m / 60)}시간 ${m % 60}분`;
  return (
    <Shell title="휴식 제외를 켜고 꺼 보세요" hint="업무 이름별로 시간을 쌓고 휴식은 따로 뺍니다. 쉬는 시간이 업무 시간으로 계산되지 않습니다.">
      <div className="mb-2"><Btn active={skip} onClick={() => setSkip(!skip)}>휴식 제외 {skip ? "켬" : "끔"}</Btn></div>
      <ul className="space-y-1">{rows.map((r) => <li key={r.n} className={`${row} ${r.n === "휴식" ? "text-gray-500" : ""}`}><span>{r.n}</span><span>{fmt(r.m)}</span></li>)}</ul>
      <p className="mt-2 text-xs text-gold-light">업무 시간 합계 {fmt(skip ? work : all)}</p>
    </Shell>
  );
}

/** F-079 동의 이력 — 어느 판 안내문에 동의했는지. */
export function SimConsentHistory() {
  const [ver, setVer] = useState(1);
  const [log, setLog] = useState<{ v: number; at: string }[]>([{ v: 1, at: "1/10" }]);
  return (
    <Shell title="안내문을 고쳐 보세요" hint="안내문이 2판으로 바뀌어도 예전 신청자는 1판에 동의한 기록이 그대로 남아, 무엇에 동의했는지 알 수 있습니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn onClick={() => setVer(ver + 1)}>안내문 {ver + 1}판 게시</Btn>
        <Btn tone="ok" onClick={() => setLog([...log, { v: ver, at: "3/12" }])}>새 신청자가 현재 판에 동의</Btn>
        <Btn onClick={() => { setVer(1); setLog([{ v: 1, at: "1/10" }]); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <p className="mb-1 text-[11px] text-gray-400">현재 안내문: {ver}판</p>
      <ul className="space-y-1">{log.map((l, i) => <li key={i} className={row}><span>동의 {i + 1} · {l.at}</span><span className={chip}>{l.v}판</span></li>)}</ul>
    </Shell>
  );
}

/** F-080 누적 수량 기록 — 장부 방식으로 사유를 남긴다. */
export function SimLedger() {
  const [log, setLog] = useState([{ r: "입고", d: 10 }]);
  const add = (r: string, d: number) => setLog([...log, { r, d }]);
  const bal = log.reduce((a, b) => a + b.d, 0);
  return (
    <Shell title="재고 변화를 장부에 남기세요" hint="숫자만 덮어쓰지 않고 입고·출고·파손마다 줄을 추가합니다. 9개인 이유를 장부로 설명할 수 있습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <Btn onClick={() => add("주문 출고", -1)}>출고 −1</Btn><Btn onClick={() => add("파손", -1)}>파손 −1</Btn><Btn onClick={() => add("반품 입고", 1)}>반품 +1</Btn>
        <Btn onClick={() => setLog([{ r: "입고", d: 10 }])}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <ul className="space-y-1">{log.map((l, i) => <li key={i} className={row}><span>{l.r}</span><span className={l.d < 0 ? "text-red-300" : "text-emerald-400"}>{l.d > 0 ? "+" : ""}{l.d}</span></li>)}</ul>
      <p className="mt-2 text-xs text-gold-light">현재 재고 {bal}개</p>
    </Shell>
  );
}

/** F-083 정기 백업 — 매일 새벽 2시, 최근 14개만 보관. */
export function SimBackupRotation() {
  const [days, setDays] = useState(14);
  const kept = Math.min(days, 14);
  return (
    <Shell title="날짜를 흘려 보내 보세요" hint="매일 새벽 2시에 자동으로 사본을 만들고 최근 14개만 남깁니다. 손으로 저장하다 잊는 일이 없습니다.">
      <div className="mb-2 flex gap-1.5"><Btn onClick={() => setDays(days + 1)}>하루 지남</Btn><Btn onClick={() => setDays(14)}><RotateCcw size={12} /> 처음</Btn></div>
      <div className={row}><span>지금까지 만든 백업 {days}개</span><span className="text-gold-light">보관 {kept}개</span></div>
      {days > 14 && <p className="mt-1 text-[11px] text-gray-500">가장 오래된 {days - 14}개는 정리됨</p>}
    </Shell>
  );
}

/** F-086 종료 자료 보관 — 끝난 강좌는 목록에서 빼 따로 보관. */
export function SimArchive() {
  const [courses, setCourses] = useState([{ n: "엑셀 1기", done: true, arch: false }, { n: "엑셀 2기", done: false, arch: false }, { n: "AI 글쓰기", done: true, arch: false }]);
  const arch = (i: number) => setCourses(courses.map((c, k) => (k === i ? { ...c, arch: true } : c)));
  return (
    <Shell title="끝난 강좌를 보관하세요" hint="종강일이 지나고 성적 입력이 끝난 강좌만 보관됩니다. 진행 중 강좌 목록이 깨끗해지고, 보관함에서 검색할 수 있습니다.">
      <p className="mb-1 text-[11px] text-gray-400">진행 중 목록</p>
      <ul className="space-y-1">{courses.filter((c) => !c.arch).map((c) => { const i = courses.indexOf(c); return <li key={c.n} className={row}><span>{c.n}</span>{c.done ? <Btn onClick={() => arch(i)}>보관</Btn> : <span className="text-gray-500">진행 중</span>}</li>; })}</ul>
      <p className="mb-1 mt-2 text-[11px] text-gray-400">보관함</p>
      <ul className="space-y-1">{courses.filter((c) => c.arch).map((c) => <li key={c.n} className={`${row} text-gray-500`}>{c.n}</li>)}</ul>
    </Shell>
  );
}

/** F-089 파일 손상 검사 — 옮긴 뒤 지문이 같은지 비교. */
export function SimIntegrity() {
  const files = [{ n: "교안1.pdf", ok: true }, { n: "교안2.pdf", ok: false }, { n: "교안3.pdf", ok: true }];
  const [chk, setChk] = useState(false);
  const [fixed, setFixed] = useState(false);
  return (
    <Shell title="옮긴 폴더를 검사하세요" hint="이름과 크기가 같아도 내용이 깨졌을 수 있어 파일의 지문을 원본과 비교합니다. 다르면 원본에서 다시 복사합니다.">
      <div className="mb-2 flex gap-1.5"><Btn onClick={() => setChk(true)}>검사</Btn><Btn onClick={() => { setChk(false); setFixed(false); }}><RotateCcw size={12} /> 처음</Btn></div>
      <ul className="space-y-1">{files.map((f) => <li key={f.n} className={row}><span>{f.n}</span>{!chk ? null : f.ok || fixed ? <Check size={12} className="text-emerald-400" /> : <span className="text-red-300">불일치</span>}</li>)}</ul>
      {chk && !fixed && <div className="mt-2"><Btn tone="ok" onClick={() => setFixed(true)}>불일치 파일 다시 복사</Btn></div>}
      {fixed && <p className="mt-2 text-[11px] text-emerald-300">다시 복사하고 기록을 남겼습니다.</p>}
    </Shell>
  );
}

/** F-095 대리 결재 — 기간과 범위 안에서만. */
export function SimProxy() {
  const [day, setDay] = useState(4);
  const [kind, setKind] = useState("소모품");
  const ok = day >= 3 && day <= 5 && kind === "소모품";
  return (
    <Shell title="대리인으로 결재해 보세요" hint="팀장 출장(3~5일) 동안 소모품 결재만 대신할 수 있습니다. 기간이 지나거나 다른 종류면 막힙니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">{[4, 7].map((d) => <Btn key={d} active={day === d} onClick={() => setDay(d)}>{d}일</Btn>)}{["소모품", "출장비"].map((k) => <Btn key={k} active={kind === k} onClick={() => setKind(k)}>{k} 결재</Btn>)}</div>
      <div className={row}><span>{kind} · 3월 {day}일</span>{ok ? <span className="text-emerald-400">대리 결재 가능</span> : <span className="text-red-300">범위 밖 — 팀장 결재 필요</span>}</div>
    </Shell>
  );
}

/** F-101 실시간 자료 동기화 — 한 화면에서 신청하면 다른 화면 숫자도 바로. */
export function SimRealtime() {
  const [n, setN] = useState(10);
  return (
    <Shell title="신청이 들어오면 두 화면이 같이 바뀝니다" hint="새로고침 없이 신청 명단과 인원 수가 모든 화면에서 같은 숫자로 맞춰집니다.">
      <Btn tone="ok" onClick={() => setN(n + 1)}>신청 1건 들어옴</Btn>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className={row}><span>운영자 전광판</span><span className="text-gold-light">{n}명</span></div>
        <div className={row}><span>담당자 관리</span><span className="text-gold-light">{n}명</span></div>
      </div>
      <div className="mt-2"><Btn onClick={() => setN(10)}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-110 오프라인 변경 동기화 — 같은 기록 번호면 중복 없이. */
export function SimOfflineSync() {
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<string[]>([]);
  const [server, setServer] = useState<string[]>([]);
  const [n, setN] = useState(1);
  const mark = () => { const id = `R-${n}`; setN(n + 1); if (online) setServer((s) => [...s, id]); else setQueue((q) => [...q, id]); };
  const sync = () => { setServer((s) => [...new Set([...s, ...queue])]); setQueue([]); setOnline(true); };
  return (
    <Shell title="연결을 끊고 출석을 체크하세요" hint="인터넷이 끊겨도 기기에 쌓아 두고, 연결되면 서버로 올립니다. 같은 기록 번호는 건너뛰어 중복되지 않습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <Btn active={online} onClick={() => setOnline(!online)}>{online ? "온라인" : "오프라인"}</Btn>
        <Btn onClick={mark}>출석 체크</Btn>
        <Btn tone="ok" disabled={!queue.length} onClick={sync}>다시 연결·동기화</Btn>
        <Btn onClick={() => { setQueue([]); setServer([]); setN(1); setOnline(true); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <p className="text-[11px] text-gray-400">기기에 대기 {queue.length}건 · 서버 {server.length}건</p>
    </Shell>
  );
}

/** F-119 분할 배송 관리 — 상자마다 추적, 모두 도착해야 완료. */
export function SimSplitShip() {
  const [st, setSt] = useState<Record<string, boolean>>({ "서울 창고": false, "부산 창고": false });
  const all = Object.values(st).every(Boolean);
  return (
    <Shell title="상자가 하나씩 도착합니다" hint="출하 창고마다 상자가 나뉘어 따로 추적되고, 모든 상자가 도착해야 주문이 완료됩니다.">
      <ul className="space-y-1">{Object.keys(st).map((k) => <li key={k} className={row}><span>{k} 상자</span>{st[k] ? <span className="text-emerald-400">도착</span> : <Btn onClick={() => setSt({ ...st, [k]: true })}>도착 처리</Btn>}</li>)}</ul>
      <p className={`mt-2 text-xs ${all ? "text-emerald-300" : "text-gray-400"}`}>주문 상태: {all ? "배송 완료" : "배송 중 (일부 도착)"}</p>
    </Shell>
  );
}

/** F-127 국가별 주소 입력 — 나라마다 필요한 칸만. */
export function SimAddressByCountry() {
  const [c, setC] = useState<"A" | "B">("A");
  const fields = c === "A" ? ["도시", "거리", "우편번호"] : ["도시", "거리"];
  return (
    <Shell title="나라를 바꿔 보세요" hint="A국은 도시·거리·우편번호, B국은 도시·거리만 받습니다. 필요 없는 칸은 아예 보이지 않습니다.">
      <div className="mb-2 flex gap-1.5">{(["A", "B"] as const).map((x) => <Btn key={x} active={c === x} onClick={() => setC(x)}>{x}국</Btn>)}</div>
      <div className="space-y-1">{fields.map((f) => <div key={f} className={row}><span className="text-gray-400">{f}</span><span className="text-gray-600">입력</span></div>)}</div>
    </Shell>
  );
}

/** F-128 다국어 검색어 연결 — 영어 이름으로도 같은 강좌. */
export function SimMultiSearch() {
  const [q, setQ] = useState("Data Basics");
  const hit = ["자료 분석 기초", "data basics"].some((n) => n.toLowerCase().includes(q.trim().toLowerCase())) && q.trim().length > 1;
  return (
    <Shell title="영어로 검색해 보세요" hint="강좌 24번 ‘자료 분석 기초’에 영어 이름 ‘Data Basics’를 연결해 두면 어느 언어로 찾아도 같은 강좌가 나옵니다.">
      <input value={q} onChange={(e) => setQ(e.target.value)} className="mb-2 w-full rounded border border-white/15 bg-black/30 px-2 py-1 text-xs text-gray-100" />
      <ul className="space-y-1">{hit ? <li className={row}><span>강좌 24 · 자료 분석 기초</span><span className={chip}>Data Basics</span></li> : <li className="text-[11px] text-gray-500">검색 결과가 없습니다. (예: Data, 자료)</li>}</ul>
    </Shell>
  );
}

/** F-129 언어별 정렬 — 언어마다 알파벳 순서가 다르다. */
export function SimLocaleSort() {
  const names = ["Zoe", "Åsa", "Anna", "Örjan"];
  const [loc, setLoc] = useState<"en" | "sv">("en");
  const sorted = [...names].sort((a, b) => a.localeCompare(b, loc === "sv" ? "sv" : "en"));
  return (
    <Shell title="정렬 기준 언어를 바꿔 보세요" hint="스웨덴어에서는 Å·Ö가 Z 뒤에 옵니다. 언어에 맞는 규칙으로 정렬해야 이름이 엉뚱한 자리에 가지 않습니다.">
      <div className="mb-2 flex gap-1.5">{(["en", "sv"] as const).map((l) => <Btn key={l} active={loc === l} onClick={() => setLoc(l)}>{l === "en" ? "영어 기준" : "스웨덴어 기준"}</Btn>)}</div>
      <ol className="space-y-1">{sorted.map((n, i) => <li key={n} className={row}>{i + 1}. {n}</li>)}</ol>
    </Shell>
  );
}

/** F-131 작업 예약 실행 — 매주 월요일 오전 9시. */
export function SimCronJob() {
  const days = ["월", "화", "수", "목", "금"];
  const [d, setD] = useState(0);
  const [runs, setRuns] = useState<string[]>([]);
  const next = () => { const nd = (d + 1) % 5; setD(nd); if (days[nd] === "월") setRuns((r) => [...r, `${r.length + 1}번째 집계 보고서`]); };
  return (
    <Shell title="한 주씩 흘려 보내세요" hint="매주 월요일 오전 9시에 접수 현황 보고서를 자동으로 만듭니다. 사람이 누르지 않아도 정한 시각에 시작합니다.">
      <div className="mb-2 flex gap-1.5"><Btn onClick={next}>하루 지남 ({days[d]}요일)</Btn><Btn onClick={() => { setD(0); setRuns([]); }}><RotateCcw size={12} /> 처음</Btn></div>
      <ul className="space-y-1">{runs.map((r) => <li key={r} className={row}><span>{r}</span><span className="text-emerald-400">월요일 9시 자동 실행</span></li>)}</ul>
    </Shell>
  );
}

/** F-132 백그라운드 처리 — 화면을 떠나도 계속, 끝나면 알림. */
export function SimBackground() {
  const [pct, setPct] = useState(0);
  const [away, setAway] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on || pct >= 100) return;
    const t = setTimeout(() => setPct((p) => Math.min(100, p + 10)), 400);
    return () => clearTimeout(t);
  }, [on, pct]);
  return (
    <Shell title="PDF를 만들다가 화면을 떠나 보세요" hint="화면을 닫아도 작업은 서버에서 계속되고, 끝나면 보관함과 알림으로 알려 줍니다.">
      <div className="mb-2 flex gap-1.5"><Btn disabled={on} onClick={() => setOn(true)}>월간 보고서 만들기</Btn><Btn active={away} onClick={() => setAway(!away)}>{away ? "화면 떠남" : "화면 보는 중"}</Btn><Btn onClick={() => { setOn(false); setPct(0); setAway(false); }}><RotateCcw size={12} /> 처음</Btn></div>
      <div className="h-2 overflow-hidden rounded bg-white/10"><div className="h-full bg-gold/60 transition-all" style={{ width: `${pct}%` }} /></div>
      <p className="mt-1 text-[11px] text-gray-400">{pct}% {pct === 100 ? (away ? "· 완료 알림이 도착했습니다 (보고서 보관함)" : "· 완료") : on ? "· 서버에서 처리 중" : ""}</p>
    </Shell>
  );
}

/** F-138 서비스 상태 점검 — 기능마다 따로 5초 안에 답이 오는지. */
export function SimHealth() {
  const [slow, setSlow] = useState(false);
  const checks = [{ n: "공지 조회", ok: true }, { n: "신규 저장", ok: !slow }];
  return (
    <Shell title="저장 기능이 느려지게 해 보세요" hint="기능마다 따로 확인합니다. 5초 안에 성공 답이 오면 정상이고, 느리거나 실패하면 그 기능만 이상으로 표시합니다.">
      <div className="mb-2"><Btn active={slow} onClick={() => setSlow(!slow)}>신규 저장이 느려짐</Btn></div>
      <ul className="space-y-1">{checks.map((c) => <li key={c.n} className={row}><span>{c.n}</span>{c.ok ? <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={12} /> 정상</span> : <span className="inline-flex items-center gap-1 text-red-300"><X size={12} /> 이상 (5초 초과)</span>}</li>)}</ul>
    </Shell>
  );
}

/** F-142 이어서 보기 — 10초 단위 저장, 끝나기 1분 전이면 처음부터. */
export function SimResumePlay() {
  const total = 600;
  const [pos, setPos] = useState(0);
  const [saved, setSaved] = useState<number | null>(null);
  const leave = () => setSaved(pos);
  const reopen = () => { const start = saved === null ? 0 : saved >= total - 60 ? 0 : Math.floor(saved / 10) * 10; setPos(start); };
  return (
    <Shell title="영상을 보다가 나갔다 오세요" hint="보던 곳을 10초 단위로 기억해 이어서 재생합니다. 끝나기 1분 전이면 처음부터 다시 봅니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">{[120, 590].map((p) => <Btn key={p} active={pos === p} onClick={() => setPos(p)}>{Math.floor(p / 60)}분 {p % 60}초까지 봄</Btn>)}<Btn onClick={leave}>나가기</Btn><Btn tone="ok" onClick={reopen}>다시 열기</Btn></div>
      <div className={row}><span>현재 위치</span><span className="text-gold-light">{Math.floor(pos / 60)}분 {pos % 60}초</span></div>
    </Shell>
  );
}

/** F-146 개인별 기본값 — 새 양식에만 미리 채워지고 고쳐 쓸 수 있다. */
export function SimDefaults() {
  const [save, setSave] = useState(true);
  const [form, setForm] = useState(1);
  return (
    <Shell title="기본값을 저장하고 새 양식을 여세요" hint="자주 쓰는 소속·연락 담당자를 미리 채워 줍니다. 새 양식에만 적용되고 고쳐 쓸 수 있습니다.">
      <div className="mb-2 flex gap-1.5"><Btn active={save} onClick={() => setSave(!save)}>기본값 {save ? "저장됨" : "없음"}</Btn><Btn onClick={() => setForm(form + 1)}>새 양식 열기</Btn></div>
      <div className={row}><span>양식 {form} · 소속</span><span className="text-gold-light">{save ? "교육운영팀" : ""}</span></div>
      <div className={`${row} mt-1`}><span>연락 담당자</span><span className="text-gold-light">{save ? "김하늘" : ""}</span></div>
    </Shell>
  );
}

/** F-148 개인별 보기 설정 유지 — 열 순서와 숨긴 열. */
export function SimViewPrefs() {
  const [cols, setCols] = useState(["이름", "반", "연락처", "가입일"]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [reopen, setReopen] = useState(0);
  const up = (i: number) => i > 0 && setCols(cols.map((c, k) => (k === i - 1 ? cols[i] : k === i ? cols[i - 1] : c)));
  return (
    <Shell title="열을 옮기거나 숨기세요" hint="내가 정한 열 순서와 숨긴 열을 기억해, 다음에 열어도 그대로입니다. 다른 사람 화면에는 영향이 없습니다.">
      <ul className="space-y-1">{cols.map((c, i) => <li key={c} className={`${row} ${hidden.includes(c) ? "opacity-40" : ""}`}><span>{c}</span><span className="flex gap-1"><Btn onClick={() => up(i)}>위로</Btn><Btn onClick={() => setHidden(hidden.includes(c) ? hidden.filter((h) => h !== c) : [...hidden, c])}>{hidden.includes(c) ? "보이기" : "숨기기"}</Btn></span></li>)}</ul>
      <div className="mt-2 flex gap-1.5"><Btn tone="ok" onClick={() => setReopen(reopen + 1)}>화면 다시 열기 ({reopen}회)</Btn></div>
      <p className="mt-1 text-[11px] text-gray-400">다시 열어도 순서: {cols.filter((c) => !hidden.includes(c)).join(" → ")}</p>
    </Shell>
  );
}

/** F-149 기본 배송지 관리 — 내가 고른 한 곳만 기본. */
export function SimDefaultAddress() {
  const addrs = ["집 · 서울 마포구", "회사 · 서울 강남구", "부모님 · 부산 해운대구"];
  const [def, setDef] = useState(0);
  return (
    <Shell title="기본 배송지를 고르세요" hint="내가 직접 고른 한 곳만 기본이 되어 다음 주문에 미리 채워집니다.">
      <ul className="space-y-1">{addrs.map((a, i) => <li key={a} className={row}><span>{a}</span>{def === i ? <span className={chip}>기본</span> : <Btn onClick={() => setDef(i)}>기본으로</Btn>}</li>)}</ul>
      <p className="mt-2 text-[11px] text-gray-400">다음 주문 배송지: {addrs[def]}</p>
    </Shell>
  );
}
