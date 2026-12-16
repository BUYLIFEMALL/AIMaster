"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Check, X } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 회원·계정·권한 묶음(F-001, 003~010, 013, 015~020) 전용 시뮬레이션. 저작권 귀속: BUYLIFE.
 */

/** F-001 초대 가입 — 초대장 한 장에 한 명, 7일, 한 번만. */
export function SimInvite() {
  const [day, setDay] = useState(1);
  const [used, setUsed] = useState(false);
  const expired = day > 7;
  const state = used ? "이미 사용된 초대" : expired ? "기간 만료" : "가입 가능";
  return (
    <Shell title="초대 링크를 열어 보세요" hint="관리자가 초대한 직원만, 보낸 뒤 7일 안에, 한 번만 가입할 수 있습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {[1, 8].map((d) => <Btn key={d} active={day === d} onClick={() => setDay(d)}>보낸 지 {d}일</Btn>)}
        <Btn tone="ok" disabled={used || expired} onClick={() => setUsed(true)}>링크로 가입</Btn>
        <Btn onClick={() => { setUsed(false); setDay(1); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <div className={row}><span>초대장 #E-24</span><span className={state === "가입 가능" ? "text-emerald-400" : "text-red-300"}>{state}</span></div>
      {used && <p className="mt-1 text-[11px] text-gray-500">같은 링크를 다시 열어도 가입되지 않습니다.</p>}
    </Shell>
  );
}

/** F-003 통합 로그인(SSO) — 한 번 로그인하면 세 곳 모두. */
export function SimSso() {
  const [on, setOn] = useState(false);
  const apps = ["교육실", "자료실", "결재"];
  return (
    <Shell title="조직 계정으로 한 번만 로그인하세요" hint="회사 업무용 메일 계정 하나로 여러 서비스에 들어갑니다. 서비스마다 비밀번호를 따로 만들 필요가 없습니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn tone="ok" disabled={on} onClick={() => setOn(true)}>회사 계정으로 로그인</Btn>
        <Btn onClick={() => setOn(false)}><RotateCcw size={12} /> 로그아웃</Btn>
      </div>
      <ul className="space-y-1">{apps.map((a) => <li key={a} className={row}><span>{a}</span>{on ? <span className="text-emerald-400">로그인됨</span> : <span className="text-gray-500">로그인 필요</span>}</li>)}</ul>
    </Shell>
  );
}

/** F-004 추가 인증 — 비밀번호 뒤에 한 번 더. */
export function SimMfa() {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  return (
    <Shell title="관리자로 로그인해 보세요" hint="비밀번호를 맞춰도 관리자·결재 권한은 휴대폰 승인을 한 번 더 받아야 들어갑니다.">
      <ul className="space-y-1">
        <li className={row}><span>1단계 · 비밀번호</span>{step >= 1 ? <Check size={12} className="text-emerald-400" /> : <Btn onClick={() => setStep(1)}>입력</Btn>}</li>
        <li className={row}><span>2단계 · 휴대폰 승인</span>{step >= 2 ? <Check size={12} className="text-emerald-400" /> : <Btn disabled={step < 1} onClick={() => setStep(2)}>승인 누르기</Btn>}</li>
      </ul>
      <p className={`mt-2 text-[11px] ${step === 2 ? "text-emerald-300" : "text-gray-500"}`}>{step === 2 ? "로그인 완료" : step === 1 ? "승인 알림을 보냈습니다. 휴대폰을 확인하세요." : "아직 로그인 전"}</p>
      <div className="mt-2"><Btn onClick={() => setStep(0)}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-005 비밀번호 재설정 — 30분, 한 번만. */
export function SimPwReset() {
  const [min, setMin] = useState(5);
  const [used, setUsed] = useState(false);
  const ok = min <= 30 && !used;
  return (
    <Shell title="재설정 링크를 눌러 보세요" hint="가입 때 확인한 이메일로 링크를 보냅니다. 발급 뒤 30분 안에, 한 번만 쓸 수 있습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {[5, 40].map((m) => <Btn key={m} active={min === m} onClick={() => setMin(m)}>발급 {m}분 뒤</Btn>)}
        <Btn tone="ok" disabled={!ok} onClick={() => setUsed(true)}>새 비밀번호 설정</Btn>
        <Btn onClick={() => { setUsed(false); setMin(5); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <p className={`text-[11px] ${used ? "text-emerald-300" : ok ? "text-gray-400" : "text-red-300"}`}>{used ? "재설정 완료 · 이 링크는 이제 쓸 수 없어요" : ok ? "링크가 유효합니다." : min > 30 ? "링크 시간이 지났어요. 다시 요청하세요." : "이미 사용한 링크입니다."}</p>
    </Shell>
  );
}

/** F-006 유휴 세션 만료 — 조작 없이 10분(체험은 6초). */
export function SimIdle() {
  const [idle, setIdle] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdle((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const out = idle >= 6;
  return (
    <Shell title="아무것도 누르지 말고 기다려 보세요" hint="조작이 없으면 10분 뒤 자동 로그아웃됩니다(체험에선 6초). 버튼을 누르면 시간이 다시 시작합니다.">
      <div className={row}><span>공용 PC 로그인 · 조작 없음 {Math.min(idle, 6)}초</span><span className={out ? "text-red-300" : "text-emerald-400"}>{out ? "자동 로그아웃됨" : "접속 중"}</span></div>
      <div className="mt-2 flex gap-1.5"><Btn disabled={out} onClick={() => setIdle(0)}>화면 조작하기</Btn><Btn onClick={() => setIdle(0)}><RotateCcw size={12} /> 다시 로그인</Btn></div>
    </Shell>
  );
}

/** F-007 기기별 로그아웃 — 고른 기기만. */
export function SimDeviceLogout() {
  const [dev, setDev] = useState(["휴대폰 · 방금", "공용 PC · 어제", "태블릿 · 3일 전"]);
  return (
    <Shell title="의심스러운 기기만 끊으세요" hint="모든 기기를 로그아웃하지 않고 내가 고른 한 대만 끊습니다.">
      <ul className="space-y-1">{dev.map((d) => <li key={d} className={row}><span>{d}</span><Btn tone="no" onClick={() => setDev(dev.filter((x) => x !== d))}>로그아웃</Btn></li>)}</ul>
      <div className="mt-2"><Btn onClick={() => setDev(["휴대폰 · 방금", "공용 PC · 어제", "태블릿 · 3일 전"])}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-008 프로필 직접 수정 — 허용 칸만 고친다. */
export function SimProfileEdit() {
  const [tel, setTel] = useState("010-1111-2222");
  const [role, setRole] = useState("일반 직원");
  const [tryRole, setTryRole] = useState(false);
  return (
    <Shell title="내 정보를 고쳐 보세요" hint="연락처·소속·알림 방법은 직접 고칩니다. 역할·회원 번호·가입일은 내가 고칠 수 없습니다.">
      <label className="mb-1 flex items-center gap-2 text-xs text-gray-300">연락처<input value={tel} onChange={(e) => setTel(e.target.value)} className="flex-1 rounded border border-white/15 bg-black/30 px-2 py-1 text-gray-100" /></label>
      <label className="mb-1 flex items-center gap-2 text-xs text-gray-300">역할<input value={role} onChange={() => setTryRole(true)} readOnly className="flex-1 cursor-not-allowed rounded border border-white/10 bg-white/5 px-2 py-1 text-gray-500" /></label>
      <div className="mt-1 flex gap-1.5"><Btn onClick={() => { setTryRole(true); setRole(role); }}>역할 바꾸기 시도</Btn></div>
      {tryRole && <p className="mt-1 text-[11px] text-red-300">역할은 관리자만 바꿀 수 있어요.</p>}
    </Shell>
  );
}

/** F-009 계정 일시 정지 — 기록은 두고 접속만. */
export function SimSuspend() {
  const [susp, setSusp] = useState(false);
  return (
    <Shell title="휴직 직원 계정을 정지해 보세요" hint="계정을 지우지 않고 접속만 막습니다. 기록은 그대로 남고, 복직하면 다시 켭니다. 인사 담당만 바꿀 수 있습니다.">
      <div className={row}><span>김하늘 (휴직)</span><span className={susp ? "text-amber-300" : "text-emerald-400"}>{susp ? "정지 · 로그인 불가" : "사용 중"}</span></div>
      <div className="mt-2 flex gap-1.5"><Btn tone="no" disabled={susp} onClick={() => setSusp(true)}>일시 정지</Btn><Btn tone="ok" disabled={!susp} onClick={() => setSusp(false)}>다시 켜기</Btn></div>
      <p className="mt-1 text-[11px] text-gray-500">작성한 기록·수료 내역: 그대로 보관됨</p>
    </Shell>
  );
}

/** F-010 회원 탈퇴 — 비밀번호 확인, 안내 동의, 프로필은 삭제·수료 기록은 보관. */
export function SimWithdrawal() {
  const [pw, setPw] = useState("");
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState(false);
  const ok = pw.length > 0 && agree;
  return (
    <Shell title="탈퇴 절차를 밟아 보세요" hint="비밀번호를 다시 입력하고 안내문에 동의해야 합니다. 프로필은 삭제되고 수료 기록은 기관 기준에 따라 보관됩니다.">
      <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="비밀번호 다시 입력" className="mb-2 w-full rounded border border-white/15 bg-black/30 px-2 py-1 text-xs text-gray-100" />
      <label className="mb-2 flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />안내문을 읽고 동의합니다</label>
      <div className="flex gap-1.5"><Btn tone="no" disabled={!ok || done} onClick={() => setDone(true)}>탈퇴하기</Btn><Btn onClick={() => { setPw(""); setAgree(false); setDone(false); }}><RotateCcw size={12} /> 처음</Btn></div>
      {done && <p className="mt-2 text-[11px] text-emerald-300">탈퇴 완료 · 프로필 삭제됨 · 수료 기록은 기준에 따라 보관됩니다.</p>}
    </Shell>
  );
}

/** F-013 부서별 자료 분리 — 같은 지점만, 본사는 전체. */
export function SimBranchScope() {
  const [who, setWho] = useState("서울 지점");
  const data = [{ b: "서울 지점", n: 12 }, { b: "부산 지점", n: 8 }, { b: "대구 지점", n: 5 }];
  const shown = who === "본사" ? data : data.filter((d) => d.b === who);
  return (
    <Shell title="로그인한 지점을 바꿔 보세요" hint="지점마다 목록도 합계도 따로 보입니다. 본사만 전체를 봅니다.">
      <div className="mb-3 flex flex-wrap gap-1.5">{["서울 지점", "부산 지점", "본사"].map((w) => <Btn key={w} active={who === w} onClick={() => setWho(w)}>{w}</Btn>)}</div>
      <ul className="space-y-1">{shown.map((d) => <li key={d.b} className={row}><span>{d.b}</span><span>{d.n}건</span></li>)}</ul>
      <p className="mt-2 text-[11px] text-gray-400">합계 {shown.reduce((a, b) => a + b.n, 0)}건</p>
    </Shell>
  );
}

/** F-015 읽기 전용 공유 — 보기만 되고 수정은 막는다. */
export function SimReadOnlyShare() {
  const [mode, setMode] = useState<"보기" | "편집">("보기");
  const [tried, setTried] = useState(false);
  return (
    <Shell title="공유 방식을 골라 보세요" hint="외부 검토자에게는 보기만 허용해, 실수로 원본이 바뀌는 일을 막습니다.">
      <div className="mb-2 flex gap-1.5">{(["보기", "편집"] as const).map((m) => <Btn key={m} active={mode === m} onClick={() => { setMode(m); setTried(false); }}>{m} 권한</Btn>)}</div>
      <textarea readOnly={mode === "보기"} defaultValue="강의 시안 초안 v3" rows={2} onFocus={() => mode === "보기" && setTried(true)} className="w-full rounded border border-white/15 bg-black/30 p-2 text-xs text-gray-100" />
      {tried && <p className="mt-1 text-[11px] text-amber-300">읽기 전용이라 고칠 수 없어요.</p>}
    </Shell>
  );
}

/** F-016 기간 한정 권한 — 시작일부터 종료일까지만. */
export function SimTimeBox() {
  const [day, setDay] = useState(5);
  const open = day >= 3 && day <= 10;
  return (
    <Shell title="날짜를 바꿔 보세요" hint="교육 시작일(3일)부터 종료일(10일)까지만 교안이 열립니다. 기간이 지나면 자동으로 닫힙니다.">
      <div className="mb-3 flex gap-1.5">{[1, 5, 11].map((d) => <Btn key={d} active={day === d} onClick={() => setDay(d)}>3월 {d}일</Btn>)}</div>
      <div className={row}><span>온라인 교안</span><span className={open ? "text-emerald-400" : "text-red-300"}>{open ? "열림" : day < 3 ? "아직 열리지 않음" : "기간 종료"}</span></div>
    </Shell>
  );
}

/** F-017 공유 링크 회수 — 받는 사람별 링크 하나만 닫기. */
export function SimRevokeLink() {
  const [links, setLinks] = useState([{ to: "검토자 A", on: true }, { to: "검토자 B", on: true }, { to: "거래처 C", on: true }]);
  return (
    <Shell title="한 사람의 링크만 닫아 보세요" hint="받는 사람마다 링크가 따로라, 하나만 골라 닫아도 나머지는 그대로 열립니다.">
      <ul className="space-y-1">{links.map((l, i) => <li key={l.to} className={row}><span>{l.to}</span>{l.on ? <Btn tone="no" onClick={() => setLinks(links.map((x, k) => (k === i ? { ...x, on: false } : x)))}>링크 닫기</Btn> : <span className="text-gray-500">닫힘</span>}</li>)}</ul>
      <div className="mt-2"><Btn onClick={() => setLinks(links.map((l) => ({ ...l, on: true })))}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-018 담당자 소유권 이전 — 복사가 아니라 담당만 바꾼다. */
export function SimTransfer() {
  const [owner, setOwner] = useState("전임 김하늘");
  const [count] = useState(3);
  return (
    <Shell title="후임에게 넘겨 보세요" hint="자료를 복사하지 않고 담당자만 바꿉니다. 기록·이력은 그대로 이어집니다.">
      <div className={row}><span>상담 건 {count}건</span><span className={chip}>담당: {owner}</span></div>
      <div className="mt-2 flex gap-1.5"><Btn tone="ok" disabled={owner.startsWith("후임")} onClick={() => setOwner("후임 박서준")}>후임에게 이전</Btn><Btn onClick={() => setOwner("전임 김하늘")}><RotateCcw size={12} /> 처음</Btn></div>
      <p className="mt-1 text-[11px] text-gray-500">자료 수: {count}건 (복사되지 않고 그대로)</p>
    </Shell>
  );
}

/** F-019 개별 자료 공유 — 폴더가 아니라 파일 한 장만. */
export function SimShareOne() {
  const files = ["계약서 1", "계약서 2", "계약서 3"];
  const [shared, setShared] = useState<string | null>(null);
  return (
    <Shell title="외부 검토자에게 한 장만 공유하세요" hint="폴더 전체가 아니라 고른 파일 한 장만 한 명에게 열립니다. 나머지는 보이지 않습니다.">
      <div className="mb-2 flex gap-1.5">{files.map((f) => <Btn key={f} active={shared === f} onClick={() => setShared(f)}>{f}</Btn>)}</div>
      <p className="mb-1 text-[11px] text-gray-400">외부 검토자가 보는 목록:</p>
      <ul className="space-y-1">{files.filter((f) => f === shared).map((f) => <li key={f} className={row}>{f}</li>)}{!shared && <li className="text-[11px] text-gray-500">공유된 자료가 없습니다.</li>}</ul>
    </Shell>
  );
}

/** F-020 권한 미리보기 — 직원 눈으로 화면을 미리 본다. */
export function SimRolePreview() {
  const roles = ["강사", "조교", "일반 직원"] as const;
  const perms: Record<(typeof roles)[number], string[]> = { 강사: ["출석 체크", "교안 올리기", "매출 보기"], 조교: ["출석 체크", "교안 올리기"], "일반 직원": ["출석 체크"] };
  const all = ["출석 체크", "교안 올리기", "매출 보기"];
  const [r, setR] = useState<(typeof roles)[number]>("조교");
  return (
    <Shell title="그 직원 눈으로 미리 보세요" hint="권한을 저장하기 전에 해당 직원에게 어떤 기능이 보이는지 확인합니다.">
      <div className="mb-3 flex gap-1.5">{roles.map((x) => <Btn key={x} active={r === x} onClick={() => setR(x)}>{x}</Btn>)}</div>
      <ul className="space-y-1">{all.map((a) => <li key={a} className={row}><span>{a}</span>{perms[r].includes(a) ? <Check size={12} className="text-emerald-400" /> : <X size={12} className="text-gray-500" />}</li>)}</ul>
    </Shell>
  );
}
