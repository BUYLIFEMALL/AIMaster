"use client";

import { useState } from "react";
import { Check, X, Clock, Undo2, RotateCcw, AlertTriangle } from "lucide-react";

/**
 * 결재 묶음(F-091~F-100) 전용 시뮬레이션. 저작권 귀속: BUYLIFE.
 * simulations.tsx 의 REGISTRY 에서 불러 쓴다.
 */

export function Shell({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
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

export function Btn({
  children, onClick, active, disabled, tone,
}: {
  children: React.ReactNode; onClick: () => void; active?: boolean; disabled?: boolean; tone?: "ok" | "no";
}) {
  const color =
    tone === "ok" ? "border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/10"
    : tone === "no" ? "border-red-400/50 text-red-300 hover:bg-red-400/10"
    : active ? "border-gold/60 bg-gold/10 text-gold-light"
    : "border-white/15 text-gray-300 hover:border-gold/40";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border px-3 text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ${color}`}
    >
      {children}
    </button>
  );
}

export const chip = "rounded bg-gold/15 px-1.5 py-0.5 text-[10px] text-gold-light";
export const row = "flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-gray-100";

/** F-091 결재선 자동 지정 — 금액에 따라 승인자가 정해진다(기준 금액은 이상 쪽). */
export function SimApprovalRoute() {
  const [amount, setAmount] = useState(300000);
  const steps = [300000, 500000, 800000];
  const approver = amount >= 500000 ? "부서장" : "팀장";
  return (
    <Shell title="신청 금액을 바꿔 보세요" hint="기준은 50만 원 '이상'입니다. 딱 50만 원이면 부서장 한 곳으로만 갑니다.">
      <div className="mb-3 flex gap-1.5">
        {steps.map((a) => (
          <Btn key={a} active={amount === a} onClick={() => setAmount(a)}>{(a / 10000).toLocaleString()}만 원</Btn>
        ))}
      </div>
      <div className={row}>
        <span>지출 신청 {(amount / 10000).toLocaleString()}만 원</span>
        <span className="text-gold-light">→ {approver} 결재</span>
      </div>
      <p className="mt-2 text-[11px] text-gray-500">
        {amount === 500000 ? "경계값: 팀장과 부서장 둘 다에게 가지 않고 부서장에게만 갑니다." : "조건에 맞는 승인자 한 명만 자동 지정됩니다."}
      </p>
    </Shell>
  );
}

/** F-092 순차 결재 — 앞 단계가 끝나야 다음 단계가 열린다. */
export function SimSequentialApproval() {
  const names = ["팀장", "부서장", "대표"];
  const [done, setDone] = useState(0);
  const [tryAhead, setTryAhead] = useState(false);
  return (
    <Shell title="결재 도장을 순서대로 찍어 보세요" hint="앞 칸 도장이 있어야 다음 칸이 열립니다. 건너뛰어 누르면 막힙니다.">
      <ul className="space-y-1">
        {names.map((n, i) => {
          const open = i === done;
          const finished = i < done;
          return (
            <li key={n} className={row}>
              <span>{i + 1}단계 · {n}</span>
              {finished ? (
                <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={13} /> 승인</span>
              ) : (
                <Btn
                  tone={open ? "ok" : undefined}
                  onClick={() => (open ? (setDone(done + 1), setTryAhead(false)) : setTryAhead(true))}
                >
                  {open ? "승인" : "대기 중"}
                </Btn>
              )}
            </li>
          );
        })}
      </ul>
      {tryAhead && <p className="mt-2 text-[11px] text-red-300">앞 단계 승인이 끝나지 않아 아직 열 수 없습니다.</p>}
      {done === names.length && <p className="mt-2 text-[11px] text-emerald-300">최종 승인 완료</p>}
      <div className="mt-2"><Btn onClick={() => { setDone(0); setTryAhead(false); }}><RotateCcw size={12} /> 처음부터</Btn></div>
    </Shell>
  );
}

/** F-093 병렬 합의 — 3명 전원 동의해야 확정, 반대 1명이면 미성립. */
export function SimParallelConsent() {
  const people = ["기획", "운영", "회계"];
  const [votes, setVotes] = useState<Record<string, "yes" | "no" | undefined>>({});
  const yes = people.filter((p) => votes[p] === "yes").length;
  const no = people.filter((p) => votes[p] === "no").length;
  const state = no > 0 ? "미성립(반대 있음)" : yes === people.length ? "확정" : `대기 (${yes}/${people.length} 동의)`;
  return (
    <Shell title="세 부서의 의견을 모아 보세요" hint="독립된 결정을 모아 '전원 동의'일 때만 확정됩니다. 두 곳만 동의하면 확정되지 않습니다.">
      <ul className="space-y-1">
        {people.map((p) => (
          <li key={p} className={row}>
            <span>{p} 담당</span>
            <span className="flex gap-1">
              <Btn tone="ok" active={votes[p] === "yes"} onClick={() => setVotes({ ...votes, [p]: "yes" })}>동의</Btn>
              <Btn tone="no" active={votes[p] === "no"} onClick={() => setVotes({ ...votes, [p]: "no" })}>반대</Btn>
            </span>
          </li>
        ))}
      </ul>
      <p className={`mt-2 text-xs font-semibold ${state === "확정" ? "text-emerald-300" : no > 0 ? "text-red-300" : "text-gray-300"}`}>상태: {state}</p>
      <div className="mt-2"><Btn onClick={() => setVotes({})}><RotateCcw size={12} /> 다시</Btn></div>
    </Shell>
  );
}

/** F-094 본인 결재 제한 — 신청자와 승인자가 같으면 대체 승인자로 보낸다. */
export function SimSelfApproval() {
  const users = ["직원 12번", "직원 24번", "직원 31번"];
  const [me, setMe] = useState(users[0]);
  const requester = users[0];
  const self = me === requester;
  return (
    <Shell title="승인하는 사람을 바꿔 보세요" hint="신청자는 직원 12번입니다. 직원 번호가 같으면 같은 사람으로 보고 승인을 막습니다.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {users.map((u) => <Btn key={u} active={me === u} onClick={() => setMe(u)}>{u}</Btn>)}
      </div>
      <div className={row}>
        <span>신청자 {requester}</span>
        {self ? (
          <span className="inline-flex items-center gap-1 text-red-300"><X size={13} /> 본인 신청은 승인 불가 → 직원 24번에게 전달</span>
        ) : (
          <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={13} /> {me} 승인 가능</span>
        )}
      </div>
    </Shell>
  );
}

/** F-096 결재 요청 회수 — 상대가 열기 전(대기)에만 회수된다. */
export function SimWithdraw() {
  const [status, setStatus] = useState<"대기" | "검토중" | "회수됨">("대기");
  return (
    <Shell title="올린 결재를 거둬 보세요" hint="팀장이 열어 보기 전(대기)까지만 회수됩니다. 회수하면 팀장 화면에서도 사라집니다.">
      <div className={row}>
        <span>지출 결재 요청</span>
        <span className={chip}>{status}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Btn disabled={status !== "대기"} onClick={() => setStatus("회수됨")}><Undo2 size={12} /> 회수하기</Btn>
        <Btn disabled={status !== "대기"} onClick={() => setStatus("검토중")}>팀장이 열어 봄</Btn>
        <Btn onClick={() => setStatus("대기")}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <p className="mt-2 text-[11px] text-gray-500">
        {status === "회수됨" && "작성자 수정함으로 돌아갔고, 팀장 화면에서는 승인 단추가 사라졌습니다."}
        {status === "검토중" && "이미 검토가 시작되어 회수할 수 없습니다."}
        {status === "대기" && "아직 아무도 열지 않아 회수할 수 있습니다."}
      </p>
    </Shell>
  );
}

/** F-097 반려 사유 등록 — 공백만 있으면 빈칸으로 보고 확정을 막는다. */
export function SimRejectReason() {
  const [reason, setReason] = useState("");
  const [rejected, setRejected] = useState(false);
  const empty = reason.trim().length === 0;
  return (
    <Shell title="반려 사유를 적어 보세요" hint="사유가 비었거나 공백뿐이면 반려가 확정되지 않습니다. 신청자와 다음 결재자만 사유를 봅니다.">
      <textarea
        value={reason}
        onChange={(e) => { setReason(e.target.value); setRejected(false); }}
        rows={2}
        placeholder="예: 영수증 사진이 흐립니다. 다시 첨부해 주세요."
        className="w-full rounded-lg border border-white/15 bg-black/30 p-2 text-xs text-gray-100 outline-none focus:border-gold/50"
      />
      <div className="mt-2 flex items-center gap-2">
        <Btn tone="no" disabled={empty} onClick={() => setRejected(true)}><X size={12} /> 반려 확정</Btn>
        {empty && <span className="text-[11px] text-gray-500">사유를 입력하면 켜집니다</span>}
      </div>
      {rejected && <p className="mt-2 text-[11px] text-emerald-300">반려됨 · 신청자에게 사유가 전달되었습니다: “{reason.trim()}”</p>}
    </Shell>
  );
}

/** F-098 보완 후 재상신 — 같은 안건 번호의 다음 판으로 이어진다. */
export function SimResubmit() {
  const [version, setVersion] = useState(1);
  const [rejected, setRejected] = useState(true);
  return (
    <Shell title="반려된 신청서를 다시 올려 보세요" hint="새 번호가 아니라 같은 안건 번호의 다음 판으로 이어져 처음 반려 사유를 계속 볼 수 있습니다.">
      <div className={row}>
        <span>안건 #A-2041 · {version}판</span>
        <span className={chip}>{rejected ? "반려" : "팀장 단계 검토 중"}</span>
      </div>
      <ul className="mt-2 space-y-1 text-[11px] text-gray-400">
        {Array.from({ length: version }, (_, i) => (
          <li key={i}>{i + 1}판{i + 1 < version || rejected ? " · 반려 사유: 영수증 누락" : " · 제출됨"}</li>
        ))}
      </ul>
      <div className="mt-2 flex gap-1.5">
        <Btn disabled={!rejected} onClick={() => { setVersion(version + 1); setRejected(false); }}>보완 후 재상신</Btn>
        <Btn onClick={() => { setVersion(1); setRejected(true); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
    </Shell>
  );
}

/** F-100 결재 기한 초과 표시 — 기한 넘긴 건이 맨 위, 주말은 시간에서 제외. */
export function SimOverdue() {
  const [skipWeekend, setSkipWeekend] = useState(true);
  const items = [
    { t: "비품 구매 신청", waitH: 20, weekendH: 0 },
    { t: "출장비 정산", waitH: 80, weekendH: 24 },
    { t: "교육비 지출", waitH: 30, weekendH: 0 },
    { t: "장비 수리 요청", waitH: 70, weekendH: 48 },
  ];
  const calc = items.map((i) => ({ ...i, eff: i.waitH - (skipWeekend ? i.weekendH : 0) }));
  const sorted = [...calc].sort((a, b) => Number(b.eff > 48) - Number(a.eff > 48) || b.eff - a.eff);
  return (
    <Shell title="주말 제외 여부를 바꿔 보세요" hint="접수 시각부터 48시간이 기한입니다. 기한 넘긴 건이 맨 위로 올라옵니다.">
      <div className="mb-3 flex gap-1.5">
        <Btn active={skipWeekend} onClick={() => setSkipWeekend(true)}>주말·휴무 제외</Btn>
        <Btn active={!skipWeekend} onClick={() => setSkipWeekend(false)}>그대로 계산</Btn>
      </div>
      <ul className="space-y-1">
        {sorted.map((i) => (
          <li key={i.t} className={`${row} ${i.eff > 48 ? "!border-red-400/40 !bg-red-400/5" : ""}`}>
            <span>{i.t}</span>
            <span className={`inline-flex items-center gap-1 ${i.eff > 48 ? "text-red-300" : "text-gray-400"}`}>
              {i.eff > 48 ? <AlertTriangle size={12} /> : <Clock size={12} />}
              {i.eff}시간 {i.eff > 48 ? "· 기한 초과" : ""}
            </span>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
