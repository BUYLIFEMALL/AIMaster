"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  Check, Lock, RotateCcw, Trash2, Eye, EyeOff, ShieldCheck,
  GitMerge, Upload, History, FileClock, Undo2, AlertTriangle,
  GitCompare, Users,
} from "lucide-react";

/**
 * 기능별 전용 시뮬레이션.
 * 각 항목을 실제로 눌러 보며 동작을 체험한다. 전용 시뮬레이션이 없는 기능은
 * dictionary.tsx 에서 범용 DemoStage 로 자동 대체된다.
 * 저작권 귀속: BUYLIFE.
 */

function Shell({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gold/25 bg-dark/60 p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="rounded-md bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold-light">체험</span>
        <p className="text-xs font-semibold text-gray-100">{title}</p>
      </div>
      <p className="mb-3 text-[11px] leading-5 text-gray-400">{hint}</p>
      {children}
    </div>
  );
}

/** F-011 역할별 접근 제어(RBAC) — 역할을 고르면 보이는 메뉴가 바뀐다. */
function SimRbac() {
  const roles = ["관리자", "매니저", "일반회원"] as const;
  const [role, setRole] = useState<(typeof roles)[number]>("일반회원");
  const menus = [
    { name: "대시보드", allow: ["관리자", "매니저", "일반회원"] },
    { name: "주문 관리", allow: ["관리자", "매니저"] },
    { name: "회원 관리", allow: ["관리자"] },
    { name: "정산/매출", allow: ["관리자"] },
    { name: "내 주문", allow: ["관리자", "매니저", "일반회원"] },
  ];
  return (
    <Shell title="역할을 바꿔 보세요" hint="역할마다 보이는 메뉴가 달라집니다. 권한 없는 메뉴는 잠깁니다.">
      <div className="mb-3 flex gap-1.5">
        {roles.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            aria-pressed={role === r}
            className={`min-h-8 flex-1 rounded-lg border px-2 text-xs transition ${
              role === r ? "border-gold/60 bg-gold/10 text-gold-light" : "border-white/15 text-gray-300 hover:border-gold/40"
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <ul className="space-y-1">
        {menus.map((m) => {
          const ok = m.allow.includes(role);
          return (
            <li
              key={m.name}
              className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition ${
                ok ? "border-emerald-500/30 bg-emerald-500/5 text-gray-100" : "border-white/10 bg-white/[0.02] text-gray-500"
              }`}
            >
              <span>{m.name}</span>
              {ok ? (
                <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={13} /> 접근</span>
              ) : (
                <span className="inline-flex items-center gap-1"><Lock size={12} /> 잠김</span>
              )}
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}

/** F-012 본인 자료만 조회 — 로그인 사용자를 바꾸면 목록이 그 사람 것만 남는다. */
function SimOwnRows() {
  const users = ["김하늘", "박서준", "이도윤"] as const;
  const [me, setMe] = useState<(typeof users)[number]>("김하늘");
  const rows = [
    { owner: "김하늘", title: "3월 상담 신청서" },
    { owner: "박서준", title: "환불 요청 #2201" },
    { owner: "김하늘", title: "견적서 초안 v2" },
    { owner: "이도윤", title: "계약서 서명본" },
    { owner: "박서준", title: "배송지 변경 요청" },
  ];
  const mine = rows.filter((r) => r.owner === me);
  return (
    <Shell title="로그인한 사람을 바꿔 보세요" hint="서버가 '본인 소유' 조건을 걸어, 남의 자료는 애초에 내려오지 않습니다.">
      <div className="mb-3 flex gap-1.5">
        {users.map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setMe(u)}
            aria-pressed={me === u}
            className={`min-h-8 flex-1 rounded-lg border px-2 text-xs transition ${
              me === u ? "border-gold/60 bg-gold/10 text-gold-light" : "border-white/15 text-gray-300 hover:border-gold/40"
            }`}
          >
            {u}
          </button>
        ))}
      </div>
      <ul className="space-y-1">
        {mine.map((r) => (
          <li key={r.title} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-gray-100">
            <span className="rounded bg-gold/15 px-1.5 py-0.5 text-[10px] text-gold-light">{r.owner}</span>
            {r.title}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-gray-500">{me} 님에게 보이는 자료 {mine.length}건 (전체 {rows.length}건 중)</p>
    </Shell>
  );
}

/** F-014 필드별 공개 제한 — 보는 사람에 따라 민감 필드가 가려진다. */
function SimFieldMask() {
  const [asStaff, setAsStaff] = useState(false);
  const field = (label: string, value: string, secret: boolean) => (
    <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs">
      <span className="text-gray-400">{label}</span>
      <span className="font-medium text-gray-100">{secret && !asStaff ? "•••••••" : value}</span>
    </div>
  );
  return (
    <Shell title="보는 사람을 바꿔 보세요" hint="같은 화면이라도 권한에 따라 전화번호·주소 같은 민감 항목이 가려집니다.">
      <button
        type="button"
        onClick={() => setAsStaff((v) => !v)}
        className="mb-3 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-gold/50 px-3 text-xs font-semibold text-gold-light transition hover:bg-gold/10"
      >
        {asStaff ? <Eye size={13} /> : <EyeOff size={13} />}
        {asStaff ? "담당자로 보는 중" : "일반 사용자로 보는 중"}
      </button>
      <div className="space-y-1">
        {field("이름", "김하늘", false)}
        {field("연락처", "010-2345-6789", true)}
        {field("주소", "서울시 마포구 …", true)}
        {field("가입일", "2026-03-11", false)}
      </div>
    </Shell>
  );
}

/** F-021 중복 제출 방지 — 빠르게 두 번 눌러도 한 번만 접수된다. */
function SimDoubleSubmit() {
  const [count, setCount] = useState(0);
  const [locked, setLocked] = useState(false);
  const submit = () => {
    if (locked) return;
    setLocked(true);
    setCount((c) => c + 1);
    window.setTimeout(() => setLocked(false), 1500);
  };
  return (
    <Shell title="빠르게 두 번 눌러 보세요" hint="첫 클릭 즉시 버튼이 잠겨, 같은 신청이 중복 접수되지 않습니다.">
      <button
        type="button"
        onClick={submit}
        disabled={locked}
        className={`min-h-9 w-full rounded-lg px-3 text-xs font-semibold transition ${
          locked ? "cursor-not-allowed bg-white/10 text-gray-500" : "bg-gold text-dark hover:bg-gold-light"
        }`}
      >
        {locked ? "접수 처리 중…" : "신청하기"}
      </button>
      <p className="mt-2 text-[11px] text-gray-400">
        실제 접수 건수: <span className="font-semibold text-gold-light">{count}</span> 건
      </p>
    </Shell>
  );
}

/** F-081 논리 삭제·휴지통 복구 — 지워도 휴지통에서 되살린다. */
function SimTrash() {
  const initial = ["견적서 초안", "3월 상담 메모", "배송 라벨.pdf"];
  const [live, setLive] = useState<string[]>(initial);
  const [trash, setTrash] = useState<string[]>([]);
  const del = (name: string) => {
    setLive((l) => l.filter((x) => x !== name));
    setTrash((t) => [name, ...t]);
  };
  const restore = (name: string) => {
    setTrash((t) => t.filter((x) => x !== name));
    setLive((l) => [...l, name]);
  };
  return (
    <Shell title="지웠다가 되살려 보세요" hint="삭제는 '휴지통 이동'일 뿐, 데이터는 남아 언제든 복구됩니다.">
      <p className="mb-1 text-[11px] font-semibold text-gray-300">목록</p>
      <ul className="mb-3 space-y-1">
        {live.length ? live.map((n) => (
          <li key={n} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-gray-100">
            {n}
            <button type="button" onClick={() => del(n)} className="inline-flex items-center gap-1 text-red-300 hover:text-red-200">
              <Trash2 size={12} /> 삭제
            </button>
          </li>
        )) : <li className="rounded-lg border border-dashed border-white/10 px-2.5 py-2 text-center text-[11px] text-gray-500">비어 있음</li>}
      </ul>
      <p className="mb-1 text-[11px] font-semibold text-gray-300">휴지통</p>
      <ul className="space-y-1">
        {trash.length ? trash.map((n) => (
          <li key={n} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5 text-xs text-gray-400">
            {n}
            <button type="button" onClick={() => restore(n)} className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200">
              <RotateCcw size={12} /> 복구
            </button>
          </li>
        )) : <li className="rounded-lg border border-dashed border-white/10 px-2.5 py-2 text-center text-[11px] text-gray-500">비어 있음</li>}
      </ul>
    </Shell>
  );
}

/** F-002 이메일 소유 확인 — 코드를 입력해 본인 메일임을 인증한다. */
function SimEmailVerify() {
  const CODE = "482913";
  const [input, setInput] = useState("");
  const [state, setState] = useState<"idle" | "ok" | "bad">("idle");
  const check = () => setState(input.trim() === CODE ? "ok" : "bad");
  return (
    <Shell title="인증 코드를 넣어 보세요" hint="메일로 받은 6자리 코드가 맞아야 통과합니다. (데모 코드: 482913)">
      <div className="flex gap-1.5">
        <input
          value={input}
          onChange={(e) => { setInput(e.target.value); setState("idle"); }}
          inputMode="numeric"
          maxLength={6}
          placeholder="6자리 코드"
          className="min-h-9 min-w-0 flex-1 rounded-lg border border-white/15 bg-dark px-2.5 text-xs text-white outline-none focus:border-gold/60"
        />
        <button type="button" onClick={check} className="min-h-9 rounded-lg bg-gold px-3 text-xs font-semibold text-dark transition hover:bg-gold-light">
          확인
        </button>
      </div>
      {state === "ok" ? (
        <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400"><ShieldCheck size={13} /> 본인 메일로 확인됨</p>
      ) : state === "bad" ? (
        <p className="mt-2 text-[11px] font-semibold text-red-300">코드가 일치하지 않습니다.</p>
      ) : (
        <p className="mt-2 text-[11px] text-gray-500">코드를 입력하고 확인을 누르세요.</p>
      )}
    </Shell>
  );
}

/** F-026 중복 자료 병합 — 나뉜 두 기록을 하나로 합친다. */
function SimMerge() {
  const [merged, setMerged] = useState(false);
  return (
    <Shell title="두 기록을 합쳐 보세요" hint="같은 고객인데 나뉜 기록을 하나로 병합하고 상담 내역을 연결합니다.">
      {!merged ? (
        <div className="space-y-1">
          <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-gray-100">김하늘 · 상담 2건 <span className="text-gray-500">(기록 A)</span></div>
          <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-gray-100">김하늘 · 상담 3건 <span className="text-gray-500">(기록 B)</span></div>
          <button type="button" onClick={() => setMerged(true)} className="mt-1 min-h-8 w-full rounded-lg bg-gold px-3 text-xs font-semibold text-dark transition hover:bg-gold-light">두 기록 합치기</button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1.5 text-xs text-gray-100">
            <GitMerge size={13} className="text-emerald-400" /> 김하늘 · 상담 5건 <span className="text-gray-500">(병합됨)</span>
          </div>
          <button type="button" onClick={() => setMerged(false)} className="block min-h-7 rounded-lg border border-white/20 px-3 text-[11px] text-gray-200 transition hover:bg-white/10">다시</button>
        </div>
      )}
    </Shell>
  );
}

/** F-041 엑셀 일괄 등록 — 명단 30행을 한 번에 불러온다. */
function SimImport() {
  const [rows, setRows] = useState(0);
  const names = ["김하늘", "이바다", "박구름", "최별", "정해", "한솔", "오름", "유담"];
  return (
    <Shell title="엑셀 30행을 한 번에 불러오세요" hint="한 명씩 옮겨 적지 않고 명단 전체를 한 번에 등록합니다.">
      <button
        type="button"
        onClick={() => setRows(30)}
        disabled={rows > 0}
        className={`min-h-8 w-full rounded-lg px-3 text-xs font-semibold transition ${rows > 0 ? "bg-white/10 text-gray-500" : "bg-gold text-dark hover:bg-gold-light"}`}
      >
        <span className="inline-flex items-center gap-1.5"><Upload size={13} /> 엑셀 명단 불러오기 (30행)</span>
      </button>
      {rows > 0 ? (
        <>
          <p className="mt-2 text-[11px] font-semibold text-emerald-400">{rows}행 등록 완료</p>
          <ul className="mt-1 max-h-28 space-y-1 overflow-auto pr-1">
            {Array.from({ length: rows }).map((_, i) => (
              <li key={i} className="rounded border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] text-gray-300">
                {String(i + 1).padStart(2, "0")} · {names[i % names.length]}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setRows(0)} className="mt-1 min-h-7 rounded-lg border border-white/20 px-3 text-[11px] text-gray-200 transition hover:bg-white/10">초기화</button>
        </>
      ) : null}
    </Shell>
  );
}

/** F-062 정원 제한 — 잔여 1석에 두 명이 동시에 신청. */
function SimCapacity() {
  const [taken, setTaken] = useState<string | null>(null);
  return (
    <Shell title="마지막 한 자리, 동시에 신청" hint="잔여 1석. 먼저 확정된 사람만 자리를 얻고 나머지는 마감됩니다.">
      <p className="mb-2 text-[11px] text-gray-400">
        잔여석 <b className={taken ? "text-red-300" : "text-emerald-400"}>{taken ? 0 : 1}</b> / 정원 1
      </p>
      <div className="flex gap-1.5">
        {["사람 A", "사람 B"].map((w) => {
          const mine = taken === w;
          const lost = !!taken && !mine;
          return (
            <button
              key={w}
              type="button"
              onClick={() => setTaken((cur) => cur ?? w)}
              disabled={!!taken}
              className={`min-h-8 flex-1 rounded-lg border px-2 text-xs transition ${
                mine ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : lost ? "border-white/10 text-gray-500" : "border-gold/50 text-gold-light hover:bg-gold/10"
              }`}
            >
              {w}{mine ? " · 확정" : lost ? " · 마감" : ""}
            </button>
          );
        })}
      </div>
      {taken ? <button type="button" onClick={() => setTaken(null)} className="mt-2 min-h-7 rounded-lg border border-white/20 px-3 text-[11px] text-gray-200 transition hover:bg-white/10">다시</button> : null}
    </Shell>
  );
}

/** F-071 변경 이력(Audit) — 금액을 바꾸면 누가·언제·전후가 기록된다. */
function SimAudit() {
  const [price, setPrice] = useState(100000);
  const [draft, setDraft] = useState("120000");
  const [log, setLog] = useState<{ from: number; to: number; t: string }[]>([]);
  const save = () => {
    const to = parseInt(draft.replace(/[^0-9]/g, ""), 10);
    if (!Number.isFinite(to) || to === price) return;
    const now = new Date();
    setLog((l) => [{ from: price, to, t: `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}` }, ...l]);
    setPrice(to);
  };
  return (
    <Shell title="견적 금액을 바꿔 저장하세요" hint="누가·언제·얼마에서 얼마로 바꿨는지 자동으로 기록됩니다.">
      <div className="flex items-center gap-1.5 text-xs">
        <span className="text-gray-400">견적</span>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} inputMode="numeric" className="min-h-8 w-24 rounded-lg border border-white/15 bg-dark px-2 text-white outline-none focus:border-gold/60" />
        <span className="text-gray-500">원</span>
        <button type="button" onClick={save} className="min-h-8 rounded-lg bg-gold px-3 font-semibold text-dark transition hover:bg-gold-light">저장</button>
      </div>
      <p className="mt-2 text-[11px] text-gray-400">현재 금액 <b className="text-gold-light">{price.toLocaleString()}원</b></p>
      <ul className="mt-1 space-y-1">
        {log.length ? log.map((e, i) => (
          <li key={i} className="flex items-center gap-1 rounded border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] text-gray-300">
            <History size={11} className="text-gold-light" /> 직원 A · {e.t} · {e.from.toLocaleString()}→{e.to.toLocaleString()}원
          </li>
        )) : <li className="text-[11px] text-gray-500">아직 변경 이력이 없습니다.</li>}
      </ul>
    </Shell>
  );
}

/** F-082 이전 버전 복원 — 과거 버전 내용을 새 버전으로 되살린다. */
function SimVersionRestore() {
  const versions = [
    { n: "초판", t: "기초 개념 중심 교안" },
    { n: "2판", t: "예제를 보강한 교안" },
    { n: "3판(현재)", t: "요약본 교안" },
  ];
  const [current, setCurrent] = useState("요약본 교안");
  const [pick, setPick] = useState("초판");
  const restore = () => {
    const v = versions.find((x) => x.n === pick);
    if (v) setCurrent(`${v.t} (복원됨)`);
  };
  return (
    <Shell title="예전 버전을 되살리세요" hint="잘못 덮어쓴 교안을 과거 버전 내용으로 새 버전으로 복원합니다.">
      <div className="mb-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-gray-100">현재 내용 · {current}</div>
      <div className="flex items-center gap-1.5">
        <select value={pick} onChange={(e) => setPick(e.target.value)} className="min-h-8 flex-1 rounded-lg border border-white/15 bg-dark px-2 text-xs text-white outline-none focus:border-gold/60">
          {versions.map((v) => <option key={v.n} value={v.n}>{v.n}</option>)}
        </select>
        <button type="button" onClick={restore} className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-gold px-3 text-xs font-semibold text-dark transition hover:bg-gold-light">
          <FileClock size={13} /> 복원
        </button>
      </div>
    </Shell>
  );
}

/** F-085 실행 취소 — 마지막 변경만 직전 상태로 되돌린다. */
function SimUndo() {
  const [qty, setQty] = useState(3);
  const [prev, setPrev] = useState<number | null>(null);
  const change = (v: number) => { setPrev(qty); setQty(v); };
  const undo = () => { if (prev != null) { setQty(prev); setPrev(null); } };
  return (
    <Shell title="바꾼 다음 되돌리세요" hint="마지막으로 확정한 변경만 직전 상태로 되돌립니다.">
      <div className="flex items-center gap-2 text-xs">
        <span className="text-gray-400">수량</span>
        <button type="button" onClick={() => change(Math.max(0, qty - 1))} className="min-h-8 w-8 rounded-lg border border-white/15 text-gray-200 transition hover:bg-white/10">−</button>
        <b className="w-8 text-center text-gold-light">{qty}</b>
        <button type="button" onClick={() => change(qty + 1)} className="min-h-8 w-8 rounded-lg border border-white/15 text-gray-200 transition hover:bg-white/10">+</button>
        <button
          type="button"
          onClick={undo}
          disabled={prev == null}
          className={`ml-auto inline-flex min-h-8 items-center gap-1 rounded-lg px-3 transition ${prev == null ? "bg-white/10 text-gray-500" : "border border-gold/50 text-gold-light hover:bg-gold/10"}`}
        >
          <Undo2 size={13} /> 실행 취소
        </button>
      </div>
      <p className="mt-2 text-[11px] text-gray-500">{prev == null ? "수량을 바꾸면 '실행 취소'가 켜집니다." : `직전 값 ${prev} 로 되돌릴 수 있습니다.`}</p>
    </Shell>
  );
}

/** F-102 동시 수정 충돌 감지 — 나중 저장이 동료 수정을 덮기 전에 알린다. */
function SimConflict() {
  const [aSaved, setASaved] = useState(false);
  const [bResult, setBResult] = useState<"" | "ok" | "conflict">("");
  const reset = () => { setASaved(false); setBResult(""); };
  return (
    <Shell title="두 사람이 같은 문서를 열었습니다" hint="A가 먼저 저장하면, 나중 저장한 B는 덮어쓰기 전에 충돌을 통보받습니다.">
      <div className="space-y-1.5">
        <button type="button" onClick={() => setASaved(true)} disabled={aSaved} className={`min-h-8 w-full rounded-lg px-3 text-xs transition ${aSaved ? "bg-white/10 text-gray-500" : "bg-gold font-semibold text-dark hover:bg-gold-light"}`}>
          직원 A 저장{aSaved ? " · 완료" : ""}
        </button>
        <button type="button" onClick={() => setBResult(aSaved ? "conflict" : "ok")} className="min-h-8 w-full rounded-lg border border-gold/50 px-3 text-xs text-gold-light transition hover:bg-gold/10">
          직원 B 저장
        </button>
      </div>
      {bResult === "conflict" ? (
        <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300"><AlertTriangle size={13} /> 충돌: 내가 연 뒤 다른 사람이 수정했습니다. 비교 후 저장하세요.</p>
      ) : bResult === "ok" ? (
        <p className="mt-2 text-[11px] font-semibold text-emerald-400">정상 저장(충돌 없음).</p>
      ) : null}
      {aSaved || bResult ? <button type="button" onClick={reset} className="mt-2 min-h-7 rounded-lg border border-white/20 px-3 text-[11px] text-gray-200 transition hover:bg-white/10">다시</button> : null}
    </Shell>
  );
}

/** F-103 편집 잠금 — 한 사람이 처리 중인 항목은 다른 사람 편집을 막는다. */
function SimEditLock() {
  const [editingA, setEditingA] = useState(true);
  return (
    <Shell title="한 명이 처리 중이면 잠깁니다" hint="직원 A가 처리 중인 항목은 B가 편집할 수 없고, A가 끝내면 풀립니다.">
      <div className="mb-2 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs">
        <span className="text-gray-100">주문 #1021 처리</span>
        {editingA ? <span className="inline-flex items-center gap-1 text-amber-300"><Lock size={12} /> A 처리 중</span> : <span className="text-emerald-400">잠금 해제됨</span>}
      </div>
      <div className="flex gap-1.5">
        <button type="button" onClick={() => setEditingA(false)} disabled={!editingA} className={`min-h-8 flex-1 rounded-lg px-2 text-xs transition ${editingA ? "bg-gold font-semibold text-dark hover:bg-gold-light" : "bg-white/10 text-gray-500"}`}>직원 A 완료</button>
        <button type="button" disabled={editingA} className={`min-h-8 flex-1 rounded-lg border px-2 text-xs transition ${editingA ? "border-white/10 text-gray-500" : "border-gold/50 text-gold-light hover:bg-gold/10"}`}>{editingA ? "B 편집 잠김" : "직원 B 편집 시작"}</button>
      </div>
      {!editingA ? <button type="button" onClick={() => setEditingA(true)} className="mt-2 min-h-7 rounded-lg border border-white/20 px-3 text-[11px] text-gray-200 transition hover:bg-white/10">다시</button> : null}
    </Shell>
  );
}

/** F-042 엑셀 열 연결 — 파일의 열을 프로그램 항목에 잇는다. */
function SimColumnMap() {
  const prog = ["(선택)", "신청자 이름", "전화", "소속"];
  const cols = [
    { c: "성명", want: "신청자 이름" },
    { c: "휴대폰", want: "전화" },
    { c: "부서", want: "소속" },
  ];
  const [map, setMap] = useState<Record<string, string>>({});
  const done = cols.every((x) => map[x.c] && map[x.c] !== "(선택)");
  return (
    <Shell title="파일 열을 프로그램 항목에 연결" hint="거래처마다 열 제목이 달라도, 각 열을 프로그램 항목에 직접 이어 줍니다.">
      <div className="space-y-1.5">
        {cols.map((x) => (
          <div key={x.c} className="flex items-center gap-1.5 text-xs">
            <span className="w-16 rounded bg-white/5 px-2 py-1 text-gray-200">{x.c}</span>
            <span className="text-gray-500">→</span>
            <select
              value={map[x.c] || "(선택)"}
              onChange={(e) => setMap((m) => ({ ...m, [x.c]: e.target.value }))}
              className="min-h-8 flex-1 rounded-lg border border-white/15 bg-dark px-2 text-white outline-none focus:border-gold/60"
            >
              {prog.map((p) => <option key={p}>{p}</option>)}
            </select>
            {map[x.c] === x.want ? <Check size={13} className="text-emerald-400" /> : <span className="inline-block w-[13px]" />}
          </div>
        ))}
      </div>
      <p className={`mt-2 text-[11px] ${done ? "text-emerald-400" : "text-gray-500"}`}>
        {done ? "연결 완료 — 이 규칙대로 전체 행을 등록합니다." : "세 열을 알맞은 항목에 연결하세요."}
      </p>
    </Shell>
  );
}

/** F-050 두 명단 차이 비교 — 신규·변경·그대로를 가린다. */
function SimListDiff() {
  const [show, setShow] = useState(false);
  const rows = [
    { n: "김하늘", s: "same" as const },
    { n: "이바다", s: "changed" as const, note: "영업1팀→영업2팀" },
    { n: "박구름", s: "changed" as const, note: "총무팀→인사팀" },
    { n: "최별", s: "same" as const },
    { n: "정해", s: "added" as const },
  ];
  return (
    <Shell title="지난달과 달라진 사람 찾기" hint="두 명단을 이름 기준으로 맞춰 신규·변경을 가려 줍니다.">
      {!show ? (
        <button type="button" onClick={() => setShow(true)} className="min-h-8 w-full rounded-lg bg-gold px-3 text-xs font-semibold text-dark transition hover:bg-gold-light">
          <span className="inline-flex items-center gap-1.5"><GitCompare size={13} /> 두 명단 비교</span>
        </button>
      ) : (
        <ul className="space-y-1">
          {rows.map((r) => (
            <li
              key={r.n}
              className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                r.s === "added" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200" : r.s === "changed" ? "border-amber-500/30 bg-amber-500/5 text-amber-100" : "border-white/10 text-gray-400"
              }`}
            >
              <span>{r.n}</span>
              <span className="text-[11px]">{r.s === "added" ? "신규" : r.s === "changed" ? `변경 · ${r.note}` : "그대로"}</span>
            </li>
          ))}
        </ul>
      )}
      {show ? <button type="button" onClick={() => setShow(false)} className="mt-2 min-h-7 rounded-lg border border-white/20 px-3 text-[11px] text-gray-200 transition hover:bg-white/10">다시</button> : null}
    </Shell>
  );
}

/** F-076 문서 버전 비교 — 바뀐 부분만 색으로 표시. */
function SimVersionDiff() {
  const [show, setShow] = useState(false);
  return (
    <Shell title="두 버전의 바뀐 부분만 표시" hint="번갈아 읽지 않고 추가·삭제를 색으로 짚어 줍니다.">
      {!show ? (
        <button type="button" onClick={() => setShow(true)} className="min-h-8 w-full rounded-lg bg-gold px-3 text-xs font-semibold text-dark transition hover:bg-gold-light">
          <span className="inline-flex items-center gap-1.5"><GitCompare size={13} /> 차이 보기</span>
        </button>
      ) : (
        <p className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-xs leading-7 text-gray-200">
          행사 안내: 신청 마감은 <span className="rounded bg-red-500/15 px-1 text-red-300 line-through">3월 10일</span>{" "}
          <span className="rounded bg-emerald-500/15 px-1 text-emerald-300">3월 17일</span> 까지입니다.
        </p>
      )}
      {show ? <button type="button" onClick={() => setShow(false)} className="mt-2 min-h-7 rounded-lg border border-white/20 px-3 text-[11px] text-gray-200 transition hover:bg-white/10">다시</button> : null}
    </Shell>
  );
}

/** F-099 승인본 수정 잠금 — 승인되면 금액을 못 바꾼다. */
function SimApprovalLock() {
  const [approved, setApproved] = useState(false);
  const [amount, setAmount] = useState("1,200,000");
  return (
    <Shell title="승인되면 금액이 잠깁니다" hint="승인이 끝난 버전은 금액을 바꾸지 못하도록 고정됩니다.">
      <div className="mb-2 flex items-center gap-1.5 text-xs">
        <span className="text-gray-400">금액</span>
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={approved}
          className={`min-h-8 flex-1 rounded-lg border px-2 outline-none ${approved ? "border-white/10 bg-white/5 text-gray-500" : "border-white/15 bg-dark text-white focus:border-gold/60"}`}
        />
        <span className="text-gray-500">원</span>
      </div>
      <button
        type="button"
        onClick={() => setApproved((v) => !v)}
        className={`min-h-8 w-full rounded-lg px-3 text-xs font-semibold transition ${approved ? "border border-gold/50 text-gold-light hover:bg-gold/10" : "bg-gold text-dark hover:bg-gold-light"}`}
      >
        {approved ? "승인 취소(다시 수정 가능)" : "결재 승인"}
      </button>
      {approved ? <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-amber-300"><Lock size={12} /> 승인본 — 금액 수정 잠김</p> : null}
    </Shell>
  );
}

/** F-109 공동 문서 편집 — 각자 다른 부분을 고쳐도 한 문서에 합쳐진다. */
function SimCoEdit() {
  const [title, setTitle] = useState("3월 행사 안내");
  const [body, setBody] = useState("많은 참여 바랍니다.");
  return (
    <Shell title="둘이 다른 부분을 동시에 편집" hint="A는 제목, B는 본문을 고쳐도 한 문서에 함께 반영됩니다.">
      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <label className="space-y-1">
          <span className="text-gray-400">직원 A · 제목</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-8 w-full rounded-lg border border-white/15 bg-dark px-2 text-white outline-none focus:border-gold/60" />
        </label>
        <label className="space-y-1">
          <span className="text-gray-400">직원 B · 본문</span>
          <input value={body} onChange={(e) => setBody(e.target.value)} className="min-h-8 w-full rounded-lg border border-white/15 bg-dark px-2 text-white outline-none focus:border-gold/60" />
        </label>
      </div>
      <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-xs text-gray-200">
        <p className="inline-flex items-center gap-1 text-[11px] text-gray-400"><Users size={11} /> 합쳐진 문서</p>
        <p className="mt-1 font-semibold text-gray-100">{title || "(제목 없음)"}</p>
        <p className="text-gray-300">{body || "(본문 없음)"}</p>
      </div>
    </Shell>
  );
}


// 묶음 파일의 시뮬레이션은 카드를 펼칠 때만 불러온다(첫 로딩 줄이기).
function LazyLoading() {
  return <div className="h-24 animate-pulse rounded-xl border border-gold/15 bg-dark/40" aria-label="체험 불러오는 중" />;
}
const SimApprovalRoute = dynamic(() => import("./simulations-approval").then((m) => m.SimApprovalRoute), { ssr: false, loading: LazyLoading });
const SimSequentialApproval = dynamic(() => import("./simulations-approval").then((m) => m.SimSequentialApproval), { ssr: false, loading: LazyLoading });
const SimParallelConsent = dynamic(() => import("./simulations-approval").then((m) => m.SimParallelConsent), { ssr: false, loading: LazyLoading });
const SimSelfApproval = dynamic(() => import("./simulations-approval").then((m) => m.SimSelfApproval), { ssr: false, loading: LazyLoading });
const SimWithdraw = dynamic(() => import("./simulations-approval").then((m) => m.SimWithdraw), { ssr: false, loading: LazyLoading });
const SimRejectReason = dynamic(() => import("./simulations-approval").then((m) => m.SimRejectReason), { ssr: false, loading: LazyLoading });
const SimResubmit = dynamic(() => import("./simulations-approval").then((m) => m.SimResubmit), { ssr: false, loading: LazyLoading });
const SimOverdue = dynamic(() => import("./simulations-approval").then((m) => m.SimOverdue), { ssr: false, loading: LazyLoading });

const SimThresholdAlert = dynamic(() => import("./simulations-notify").then((m) => m.SimThresholdAlert), { ssr: false, loading: LazyLoading });
const SimNotifyPrefs = dynamic(() => import("./simulations-notify").then((m) => m.SimNotifyPrefs), { ssr: false, loading: LazyLoading });
const SimQuietHours = dynamic(() => import("./simulations-notify").then((m) => m.SimQuietHours), { ssr: false, loading: LazyLoading });
const SimDigest = dynamic(() => import("./simulations-notify").then((m) => m.SimDigest), { ssr: false, loading: LazyLoading });
const SimTemplate = dynamic(() => import("./simulations-notify").then((m) => m.SimTemplate), { ssr: false, loading: LazyLoading });
const SimReadState = dynamic(() => import("./simulations-notify").then((m) => m.SimReadState), { ssr: false, loading: LazyLoading });
const SimRetryFailed = dynamic(() => import("./simulations-notify").then((m) => m.SimRetryFailed), { ssr: false, loading: LazyLoading });
const SimOverlap = dynamic(() => import("./simulations-notify").then((m) => m.SimOverlap), { ssr: false, loading: LazyLoading });

const SimReminder = dynamic(() => import("./simulations-booking").then((m) => m.SimReminder), { ssr: false, loading: LazyLoading });
const SimCancelScheduled = dynamic(() => import("./simulations-booking").then((m) => m.SimCancelScheduled), { ssr: false, loading: LazyLoading });
const SimWaitlist = dynamic(() => import("./simulations-booking").then((m) => m.SimWaitlist), { ssr: false, loading: LazyLoading });
const SimRecurrence = dynamic(() => import("./simulations-booking").then((m) => m.SimRecurrence), { ssr: false, loading: LazyLoading });
const SimRecurrenceException = dynamic(() => import("./simulations-booking").then((m) => m.SimRecurrenceException), { ssr: false, loading: LazyLoading });
const SimBlackout = dynamic(() => import("./simulations-booking").then((m) => m.SimBlackout), { ssr: false, loading: LazyLoading });
const SimChangeDeadline = dynamic(() => import("./simulations-booking").then((m) => m.SimChangeDeadline), { ssr: false, loading: LazyLoading });
const SimSeatHold = dynamic(() => import("./simulations-booking").then((m) => m.SimSeatHold), { ssr: false, loading: LazyLoading });

const SimFileType = dynamic(() => import("./simulations-files").then((m) => m.SimFileType), { ssr: false, loading: LazyLoading });
const SimFileSize = dynamic(() => import("./simulations-files").then((m) => m.SimFileSize), { ssr: false, loading: LazyLoading });
const SimFileRename = dynamic(() => import("./simulations-files").then((m) => m.SimFileRename), { ssr: false, loading: LazyLoading });
const SimImageResize = dynamic(() => import("./simulations-files").then((m) => m.SimImageResize), { ssr: false, loading: LazyLoading });
const SimWatermark = dynamic(() => import("./simulations-files").then((m) => m.SimWatermark), { ssr: false, loading: LazyLoading });
const SimDeepLink = dynamic(() => import("./simulations-files").then((m) => m.SimDeepLink), { ssr: false, loading: LazyLoading });
const SimBuffer = dynamic(() => import("./simulations-files").then((m) => m.SimBuffer), { ssr: false, loading: LazyLoading });
const SimAttendance = dynamic(() => import("./simulations-files").then((m) => m.SimAttendance), { ssr: false, loading: LazyLoading });

const SimResumeUpload = dynamic(() => import("./simulations-import").then((m) => m.SimResumeUpload), { ssr: false, loading: LazyLoading });
const SimZipDownload = dynamic(() => import("./simulations-import").then((m) => m.SimZipDownload), { ssr: false, loading: LazyLoading });
const SimPreview = dynamic(() => import("./simulations-import").then((m) => m.SimPreview), { ssr: false, loading: LazyLoading });
const SimPreflight = dynamic(() => import("./simulations-import").then((m) => m.SimPreflight), { ssr: false, loading: LazyLoading });
const SimErrorRows = dynamic(() => import("./simulations-import").then((m) => m.SimErrorRows), { ssr: false, loading: LazyLoading });
const SimUpsert = dynamic(() => import("./simulations-import").then((m) => m.SimUpsert), { ssr: false, loading: LazyLoading });
const SimExportSelect = dynamic(() => import("./simulations-import").then((m) => m.SimExportSelect), { ssr: false, loading: LazyLoading });
const SimKeepZero = dynamic(() => import("./simulations-import").then((m) => m.SimKeepZero), { ssr: false, loading: LazyLoading });

const SimSendLog = dynamic(() => import("./simulations-records").then((m) => m.SimSendLog), { ssr: false, loading: LazyLoading });
const SimLoginHistory = dynamic(() => import("./simulations-records").then((m) => m.SimLoginHistory), { ssr: false, loading: LazyLoading });
const SimViewLog = dynamic(() => import("./simulations-records").then((m) => m.SimViewLog), { ssr: false, loading: LazyLoading });
const SimStageTime = dynamic(() => import("./simulations-records").then((m) => m.SimStageTime), { ssr: false, loading: LazyLoading });
const SimRestoreCheck = dynamic(() => import("./simulations-records").then((m) => m.SimRestoreCheck), { ssr: false, loading: LazyLoading });
const SimExpiry = dynamic(() => import("./simulations-records").then((m) => m.SimExpiry), { ssr: false, loading: LazyLoading });
const SimLegalHold = dynamic(() => import("./simulations-records").then((m) => m.SimLegalHold), { ssr: false, loading: LazyLoading });
const SimSmallGroup = dynamic(() => import("./simulations-records").then((m) => m.SimSmallGroup), { ssr: false, loading: LazyLoading });

const SimPresence = dynamic(() => import("./simulations-collab").then((m) => m.SimPresence), { ssr: false, loading: LazyLoading });
const SimAnchoredComment = dynamic(() => import("./simulations-collab").then((m) => m.SimAnchoredComment), { ssr: false, loading: LazyLoading });
const SimResolve = dynamic(() => import("./simulations-collab").then((m) => m.SimResolve), { ssr: false, loading: LazyLoading });
const SimAssignee = dynamic(() => import("./simulations-collab").then((m) => m.SimAssignee), { ssr: false, loading: LazyLoading });
const SimVote = dynamic(() => import("./simulations-collab").then((m) => m.SimVote), { ssr: false, loading: LazyLoading });
const SimCartKeep = dynamic(() => import("./simulations-collab").then((m) => m.SimCartKeep), { ssr: false, loading: LazyLoading });
const SimOptionStock = dynamic(() => import("./simulations-collab").then((m) => m.SimOptionStock), { ssr: false, loading: LazyLoading });
const SimTierPrice = dynamic(() => import("./simulations-collab").then((m) => m.SimTierPrice), { ssr: false, loading: LazyLoading });
const SimCouponRule = dynamic(() => import("./simulations-collab").then((m) => m.SimCouponRule), { ssr: false, loading: LazyLoading });
const SimShipping = dynamic(() => import("./simulations-collab").then((m) => m.SimShipping), { ssr: false, loading: LazyLoading });

const SimPriceSnapshot = dynamic(() => import("./simulations-global").then((m) => m.SimPriceSnapshot), { ssr: false, loading: LazyLoading });
const SimPayVerify = dynamic(() => import("./simulations-global").then((m) => m.SimPayVerify), { ssr: false, loading: LazyLoading });
const SimPartialCancel = dynamic(() => import("./simulations-global").then((m) => m.SimPartialCancel), { ssr: false, loading: LazyLoading });
const SimSubscriptionExpire = dynamic(() => import("./simulations-global").then((m) => m.SimSubscriptionExpire), { ssr: false, loading: LazyLoading });
const SimLangSwitch = dynamic(() => import("./simulations-global").then((m) => m.SimLangSwitch), { ssr: false, loading: LazyLoading });
const SimFallbackText = dynamic(() => import("./simulations-global").then((m) => m.SimFallbackText), { ssr: false, loading: LazyLoading });
const SimTimezone = dynamic(() => import("./simulations-global").then((m) => m.SimTimezone), { ssr: false, loading: LazyLoading });
const SimDateFormat = dynamic(() => import("./simulations-global").then((m) => m.SimDateFormat), { ssr: false, loading: LazyLoading });
const SimCurrency = dynamic(() => import("./simulations-global").then((m) => m.SimCurrency), { ssr: false, loading: LazyLoading });
const SimUnitConvert = dynamic(() => import("./simulations-global").then((m) => m.SimUnitConvert), { ssr: false, loading: LazyLoading });
const SimBusinessDays = dynamic(() => import("./simulations-global").then((m) => m.SimBusinessDays), { ssr: false, loading: LazyLoading });

const SimQueue = dynamic(() => import("./simulations-ops").then((m) => m.SimQueue), { ssr: false, loading: LazyLoading });
const SimCancelJob = dynamic(() => import("./simulations-ops").then((m) => m.SimCancelJob), { ssr: false, loading: LazyLoading });
const SimQuota = dynamic(() => import("./simulations-ops").then((m) => m.SimQuota), { ssr: false, loading: LazyLoading });
const SimMaintenance = dynamic(() => import("./simulations-ops").then((m) => m.SimMaintenance), { ssr: false, loading: LazyLoading });
const SimFeatureFlag = dynamic(() => import("./simulations-ops").then((m) => m.SimFeatureFlag), { ssr: false, loading: LazyLoading });
const SimErrorCode = dynamic(() => import("./simulations-ops").then((m) => m.SimErrorCode), { ssr: false, loading: LazyLoading });
const SimTimeout = dynamic(() => import("./simulations-ops").then((m) => m.SimTimeout), { ssr: false, loading: LazyLoading });
const SimAutosave = dynamic(() => import("./simulations-ops").then((m) => m.SimAutosave), { ssr: false, loading: LazyLoading });
const SimFavorite = dynamic(() => import("./simulations-ops").then((m) => m.SimFavorite), { ssr: false, loading: LazyLoading });
const SimRecent = dynamic(() => import("./simulations-ops").then((m) => m.SimRecent), { ssr: false, loading: LazyLoading });
const SimSavedSearch = dynamic(() => import("./simulations-ops").then((m) => m.SimSavedSearch), { ssr: false, loading: LazyLoading });
const SimLeaveGuard = dynamic(() => import("./simulations-ops").then((m) => m.SimLeaveGuard), { ssr: false, loading: LazyLoading });
const SimAutocomplete = dynamic(() => import("./simulations-ops").then((m) => m.SimAutocomplete), { ssr: false, loading: LazyLoading });

const SimInvite = dynamic(() => import("./simulations-account").then((m) => m.SimInvite), { ssr: false, loading: LazyLoading });
const SimSso = dynamic(() => import("./simulations-account").then((m) => m.SimSso), { ssr: false, loading: LazyLoading });
const SimMfa = dynamic(() => import("./simulations-account").then((m) => m.SimMfa), { ssr: false, loading: LazyLoading });
const SimPwReset = dynamic(() => import("./simulations-account").then((m) => m.SimPwReset), { ssr: false, loading: LazyLoading });
const SimIdle = dynamic(() => import("./simulations-account").then((m) => m.SimIdle), { ssr: false, loading: LazyLoading });
const SimDeviceLogout = dynamic(() => import("./simulations-account").then((m) => m.SimDeviceLogout), { ssr: false, loading: LazyLoading });
const SimProfileEdit = dynamic(() => import("./simulations-account").then((m) => m.SimProfileEdit), { ssr: false, loading: LazyLoading });
const SimSuspend = dynamic(() => import("./simulations-account").then((m) => m.SimSuspend), { ssr: false, loading: LazyLoading });
const SimWithdrawal = dynamic(() => import("./simulations-account").then((m) => m.SimWithdrawal), { ssr: false, loading: LazyLoading });
const SimBranchScope = dynamic(() => import("./simulations-account").then((m) => m.SimBranchScope), { ssr: false, loading: LazyLoading });
const SimReadOnlyShare = dynamic(() => import("./simulations-account").then((m) => m.SimReadOnlyShare), { ssr: false, loading: LazyLoading });
const SimTimeBox = dynamic(() => import("./simulations-account").then((m) => m.SimTimeBox), { ssr: false, loading: LazyLoading });
const SimRevokeLink = dynamic(() => import("./simulations-account").then((m) => m.SimRevokeLink), { ssr: false, loading: LazyLoading });
const SimTransfer = dynamic(() => import("./simulations-account").then((m) => m.SimTransfer), { ssr: false, loading: LazyLoading });
const SimShareOne = dynamic(() => import("./simulations-account").then((m) => m.SimShareOne), { ssr: false, loading: LazyLoading });
const SimRolePreview = dynamic(() => import("./simulations-account").then((m) => m.SimRolePreview), { ssr: false, loading: LazyLoading });
const SimDateValidate = dynamic(() => import("./simulations-data").then((m) => m.SimDateValidate), { ssr: false, loading: LazyLoading });
const SimSerial = dynamic(() => import("./simulations-data").then((m) => m.SimSerial), { ssr: false, loading: LazyLoading });
const SimBulkEdit = dynamic(() => import("./simulations-data").then((m) => m.SimBulkEdit), { ssr: false, loading: LazyLoading });
const SimClone = dynamic(() => import("./simulations-data").then((m) => m.SimClone), { ssr: false, loading: LazyLoading });
const SimDeleteGuard = dynamic(() => import("./simulations-data").then((m) => m.SimDeleteGuard), { ssr: false, loading: LazyLoading });
const SimComputed = dynamic(() => import("./simulations-data").then((m) => m.SimComputed), { ssr: false, loading: LazyLoading });
const SimCustomField = dynamic(() => import("./simulations-data").then((m) => m.SimCustomField), { ssr: false, loading: LazyLoading });
const SimStateRule = dynamic(() => import("./simulations-data").then((m) => m.SimStateRule), { ssr: false, loading: LazyLoading });
const SimQuotePdf = dynamic(() => import("./simulations-data").then((m) => m.SimQuotePdf), { ssr: false, loading: LazyLoading });
const SimBulkCert = dynamic(() => import("./simulations-data").then((m) => m.SimBulkCert), { ssr: false, loading: LazyLoading });
const SimTemplateDownload = dynamic(() => import("./simulations-data").then((m) => m.SimTemplateDownload), { ssr: false, loading: LazyLoading });
const SimSheetSplit = dynamic(() => import("./simulations-data").then((m) => m.SimSheetSplit), { ssr: false, loading: LazyLoading });

const SimJobItems = dynamic(() => import("./simulations-final").then((m) => m.SimJobItems), { ssr: false, loading: LazyLoading });
const SimTimeLog = dynamic(() => import("./simulations-final").then((m) => m.SimTimeLog), { ssr: false, loading: LazyLoading });
const SimConsentHistory = dynamic(() => import("./simulations-final").then((m) => m.SimConsentHistory), { ssr: false, loading: LazyLoading });
const SimLedger = dynamic(() => import("./simulations-final").then((m) => m.SimLedger), { ssr: false, loading: LazyLoading });
const SimBackupRotation = dynamic(() => import("./simulations-final").then((m) => m.SimBackupRotation), { ssr: false, loading: LazyLoading });
const SimArchive = dynamic(() => import("./simulations-final").then((m) => m.SimArchive), { ssr: false, loading: LazyLoading });
const SimIntegrity = dynamic(() => import("./simulations-final").then((m) => m.SimIntegrity), { ssr: false, loading: LazyLoading });
const SimProxy = dynamic(() => import("./simulations-final").then((m) => m.SimProxy), { ssr: false, loading: LazyLoading });
const SimRealtime = dynamic(() => import("./simulations-final").then((m) => m.SimRealtime), { ssr: false, loading: LazyLoading });
const SimOfflineSync = dynamic(() => import("./simulations-final").then((m) => m.SimOfflineSync), { ssr: false, loading: LazyLoading });
const SimSplitShip = dynamic(() => import("./simulations-final").then((m) => m.SimSplitShip), { ssr: false, loading: LazyLoading });
const SimAddressByCountry = dynamic(() => import("./simulations-final").then((m) => m.SimAddressByCountry), { ssr: false, loading: LazyLoading });
const SimMultiSearch = dynamic(() => import("./simulations-final").then((m) => m.SimMultiSearch), { ssr: false, loading: LazyLoading });
const SimLocaleSort = dynamic(() => import("./simulations-final").then((m) => m.SimLocaleSort), { ssr: false, loading: LazyLoading });
const SimCronJob = dynamic(() => import("./simulations-final").then((m) => m.SimCronJob), { ssr: false, loading: LazyLoading });
const SimBackground = dynamic(() => import("./simulations-final").then((m) => m.SimBackground), { ssr: false, loading: LazyLoading });
const SimHealth = dynamic(() => import("./simulations-final").then((m) => m.SimHealth), { ssr: false, loading: LazyLoading });
const SimResumePlay = dynamic(() => import("./simulations-final").then((m) => m.SimResumePlay), { ssr: false, loading: LazyLoading });
const SimDefaults = dynamic(() => import("./simulations-final").then((m) => m.SimDefaults), { ssr: false, loading: LazyLoading });
const SimViewPrefs = dynamic(() => import("./simulations-final").then((m) => m.SimViewPrefs), { ssr: false, loading: LazyLoading });
const SimDefaultAddress = dynamic(() => import("./simulations-final").then((m) => m.SimDefaultAddress), { ssr: false, loading: LazyLoading });

const REGISTRY: Record<string, React.ComponentType> = {
  "F-002": SimEmailVerify,
  "F-011": SimRbac,
  "F-012": SimOwnRows,
  "F-014": SimFieldMask,
  "F-021": SimDoubleSubmit,
  "F-026": SimMerge,
  "F-031": SimFileType,
  "F-032": SimFileSize,
  "F-033": SimResumeUpload,
  "F-034": SimZipDownload,
  "F-035": SimFileRename,
  "F-036": SimPreview,
  "F-037": SimImageResize,
  "F-040": SimWatermark,
  "F-041": SimImport,
  "F-042": SimColumnMap,
  "F-043": SimPreflight,
  "F-044": SimErrorRows,
  "F-045": SimUpsert,
  "F-046": SimExportSelect,
  "F-048": SimKeepZero,
  "F-050": SimListDiff,
  "F-051": SimReminder,
  "F-052": SimThresholdAlert,
  "F-053": SimNotifyPrefs,
  "F-054": SimQuietHours,
  "F-055": SimDigest,
  "F-056": SimTemplate,
  "F-057": SimReadState,
  "F-058": SimRetryFailed,
  "F-059": SimDeepLink,
  "F-060": SimCancelScheduled,
  "F-061": SimOverlap,
  "F-062": SimCapacity,
  "F-063": SimWaitlist,
  "F-064": SimRecurrence,
  "F-065": SimRecurrenceException,
  "F-066": SimBlackout,
  "F-067": SimBuffer,
  "F-068": SimChangeDeadline,
  "F-069": SimSeatHold,
  "F-070": SimAttendance,
  "F-071": SimAudit,
  "F-072": SimSendLog,
  "F-073": SimLoginHistory,
  "F-074": SimViewLog,
  "F-075": SimStageTime,
  "F-076": SimVersionDiff,
  "F-081": SimTrash,
  "F-082": SimVersionRestore,
  "F-084": SimRestoreCheck,
  "F-085": SimUndo,
  "F-087": SimExpiry,
  "F-088": SimLegalHold,
  "F-090": SimSmallGroup,
  "F-091": SimApprovalRoute,
  "F-092": SimSequentialApproval,
  "F-093": SimParallelConsent,
  "F-094": SimSelfApproval,
  "F-096": SimWithdraw,
  "F-097": SimRejectReason,
  "F-098": SimResubmit,
  "F-099": SimApprovalLock,
  "F-100": SimOverdue,
  "F-102": SimConflict,
  "F-103": SimEditLock,
  "F-104": SimPresence,
  "F-105": SimAnchoredComment,
  "F-106": SimResolve,
  "F-107": SimAssignee,
  "F-108": SimVote,
  "F-109": SimCoEdit,
  "F-111": SimCartKeep,
  "F-112": SimOptionStock,
  "F-113": SimTierPrice,
  "F-114": SimCouponRule,
  "F-115": SimShipping,
  "F-116": SimPriceSnapshot,
  "F-117": SimPayVerify,
  "F-118": SimPartialCancel,
  "F-120": SimSubscriptionExpire,
  "F-121": SimLangSwitch,
  "F-122": SimFallbackText,
  "F-123": SimTimezone,
  "F-124": SimDateFormat,
  "F-125": SimCurrency,
  "F-126": SimUnitConvert,
  "F-130": SimBusinessDays,
  "F-133": SimQueue,
  "F-134": SimCancelJob,
  "F-135": SimQuota,
  "F-136": SimMaintenance,
  "F-137": SimFeatureFlag,
  "F-139": SimErrorCode,
  "F-140": SimTimeout,
  "F-141": SimAutosave,
  "F-143": SimFavorite,
  "F-144": SimRecent,
  "F-145": SimSavedSearch,
  "F-147": SimLeaveGuard,
  "F-150": SimAutocomplete,
  "F-001": SimInvite,
  "F-003": SimSso,
  "F-004": SimMfa,
  "F-005": SimPwReset,
  "F-006": SimIdle,
  "F-007": SimDeviceLogout,
  "F-008": SimProfileEdit,
  "F-009": SimSuspend,
  "F-010": SimWithdrawal,
  "F-013": SimBranchScope,
  "F-015": SimReadOnlyShare,
  "F-016": SimTimeBox,
  "F-017": SimRevokeLink,
  "F-018": SimTransfer,
  "F-019": SimShareOne,
  "F-020": SimRolePreview,
  "F-022": SimDateValidate,
  "F-023": SimSerial,
  "F-024": SimBulkEdit,
  "F-025": SimClone,
  "F-027": SimDeleteGuard,
  "F-028": SimComputed,
  "F-029": SimCustomField,
  "F-030": SimStateRule,
  "F-038": SimQuotePdf,
  "F-039": SimBulkCert,
  "F-047": SimTemplateDownload,
  "F-049": SimSheetSplit,
  "F-077": SimJobItems,
  "F-078": SimTimeLog,
  "F-079": SimConsentHistory,
  "F-080": SimLedger,
  "F-083": SimBackupRotation,
  "F-086": SimArchive,
  "F-089": SimIntegrity,
  "F-095": SimProxy,
  "F-101": SimRealtime,
  "F-110": SimOfflineSync,
  "F-119": SimSplitShip,
  "F-127": SimAddressByCountry,
  "F-128": SimMultiSearch,
  "F-129": SimLocaleSort,
  "F-131": SimCronJob,
  "F-132": SimBackground,
  "F-138": SimHealth,
  "F-142": SimResumePlay,
  "F-146": SimDefaults,
  "F-148": SimViewPrefs,
  "F-149": SimDefaultAddress,
};

export function getSimulation(id: string): React.ComponentType | null {
  return REGISTRY[id.toUpperCase()] ?? null;
}

export function hasSimulation(id: string): boolean {
  return id.toUpperCase() in REGISTRY;
}
