"use client";

import { useState } from "react";
import { Bell, Check, X, RotateCcw, Moon } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 알림 묶음(F-052~F-061) 전용 시뮬레이션. 저작권 귀속: BUYLIFE.
 */

/** F-052 조건 도달 알림 — 기준 이하로 내려갈 때 한 번만 알린다. */
export function SimThresholdAlert() {
  const [stock, setStock] = useState(8);
  const [alerted, setAlerted] = useState(false);
  const sell = () => {
    const next = Math.max(0, stock - 1);
    setStock(next);
    if (next <= 5 && !alerted) setAlerted(true);
  };
  return (
    <Shell title="재고를 하나씩 팔아 보세요" hint="5개 이하가 되는 순간 한 번만 알림이 만들어집니다. 그 뒤로 계속 울리지 않습니다.">
      <div className={row}>
        <span>남은 재고</span>
        <span className="font-semibold text-gold-light">{stock}개</span>
      </div>
      <div className="mt-2 flex gap-1.5">
        <Btn disabled={stock === 0} onClick={sell}>1개 판매</Btn>
        <Btn onClick={() => { setStock(8); setAlerted(false); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <p className={`mt-2 text-[11px] ${alerted ? "text-amber-300" : "text-gray-500"}`}>
        {alerted ? "알림 1건 발송됨: 재고가 5개 이하입니다. 주문을 넣어 주세요." : "아직 기준에 닿지 않았습니다."}
      </p>
    </Shell>
  );
}

/** F-053 알림 수신 설정 — 항목별로 수단을 고르면 그대로만 온다. */
export function SimNotifyPrefs() {
  const kinds = ["공지", "댓글", "결제"];
  const chans = ["문자", "앱", "메일"];
  const [on, setOn] = useState<Record<string, boolean>>({ "공지-앱": true });
  const toggle = (k: string) => setOn({ ...on, [k]: !on[k] });
  const inbox = kinds.flatMap((k) => chans.filter((c) => on[`${k}-${c}`]).map((c) => `${k} → ${c}`));
  return (
    <Shell title="받고 싶은 것만 켜 보세요" hint="항목과 수단을 사람마다 따로 고릅니다. 켠 조합으로만 알림이 갑니다.">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-gray-400"><th className="py-1 text-left font-normal" />{chans.map((c) => <th key={c} className="font-normal">{c}</th>)}</tr>
        </thead>
        <tbody>
          {kinds.map((k) => (
            <tr key={k}>
              <td className="py-1 text-gray-100">{k}</td>
              {chans.map((c) => (
                <td key={c} className="text-center">
                  <Btn active={!!on[`${k}-${c}`]} onClick={() => toggle(`${k}-${c}`)}>{on[`${k}-${c}`] ? <Check size={12} /> : "끔"}</Btn>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-gray-400">받게 될 알림: {inbox.length ? inbox.join(", ") : "없음"}</p>
    </Shell>
  );
}

/** F-054 방해 금지 시간 — 밤 10시~오전 8시 알림은 아침에 모아서 전달. */
export function SimQuietHours() {
  const hours = [9, 14, 23, 3];
  const [h, setH] = useState(23);
  const quiet = h >= 22 || h < 8;
  return (
    <Shell title="알림이 생긴 시각을 골라 보세요" hint="밤 10시~오전 8시에 생긴 알림은 울리지 않고 아침 8시에 모아서 전달됩니다.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {hours.map((x) => <Btn key={x} active={h === x} onClick={() => setH(x)}>{String(x).padStart(2, "0")}:00</Btn>)}
      </div>
      <div className={row}>
        <span>업무 알림 발생 {String(h).padStart(2, "0")}:00</span>
        {quiet ? (
          <span className="inline-flex items-center gap-1 text-indigo-300"><Moon size={12} /> 보류 → 아침 8시 전달</span>
        ) : (
          <span className="inline-flex items-center gap-1 text-emerald-400"><Bell size={12} /> 바로 전달</span>
        )}
      </div>
    </Shell>
  );
}

/** F-055 묶음 알림 — 같은 글의 댓글을 10분 단위 한 건으로. */
export function SimDigest() {
  const [n, setN] = useState(0);
  const [grouped, setGrouped] = useState(true);
  return (
    <Shell title="댓글이 몰리면 어떻게 보이나요" hint="묶음을 켜면 같은 글의 댓글 알림이 한 건으로 합쳐져 중요한 알림이 묻히지 않습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <Btn onClick={() => setN(n + 1)}>댓글 달림 +1</Btn>
        <Btn active={grouped} onClick={() => setGrouped(!grouped)}>묶음 {grouped ? "켬" : "끔"}</Btn>
        <Btn onClick={() => setN(0)}><RotateCcw size={12} /> 비우기</Btn>
      </div>
      <ul className="space-y-1">
        {n === 0 && <li className="text-[11px] text-gray-500">알림이 없습니다.</li>}
        {grouped && n > 0 && <li className={row}><span>「인기 글」에 새 댓글 {n}개</span><span className={chip}>1건</span></li>}
        {!grouped && Array.from({ length: Math.min(n, 6) }, (_, i) => <li key={i} className={row}><span>「인기 글」에 새 댓글 1개</span><span className={chip}>{i + 1}</span></li>)}
      </ul>
      {!grouped && n > 6 && <p className="mt-1 text-[11px] text-gray-500">… 외 {n - 6}건 더 쌓임</p>}
    </Shell>
  );
}

/** F-056 개인화 메시지 양식 — 칸을 수신자별 값으로 채운다. */
export function SimTemplate() {
  const people = [
    { 이름: "김하늘", 강좌: "엑셀 기초", 날짜: "3월 4일" },
    { 이름: "박서준", 강좌: "AI 글쓰기", 날짜: "3월 6일" },
    { 이름: "이도윤", 강좌: "엑셀 기초", 날짜: "3월 4일" },
  ];
  const [i, setI] = useState(0);
  const p = people[i];
  return (
    <Shell title="받는 사람을 바꿔 보세요" hint="공통 문구 하나에 이름·강좌·날짜가 사람마다 자동으로 채워집니다. 다른 사람 이름이 섞이지 않습니다.">
      <div className="mb-3 flex gap-1.5">
        {people.map((x, idx) => <Btn key={x.이름} active={i === idx} onClick={() => setI(idx)}>{x.이름}</Btn>)}
      </div>
      <p className="mb-1 text-[11px] text-gray-500">양식: {"{이름}님, {강좌} 첫 수업은 {날짜}입니다."}</p>
      <div className={row}>{p.이름}님, {p.강좌} 첫 수업은 {p.날짜}입니다.</div>
    </Shell>
  );
}

/** F-057 읽음 상태 관리 — 읽음은 사람마다 따로. */
export function SimReadState() {
  const users = ["김하늘", "박서준"];
  const [me, setMe] = useState(users[0]);
  const [read, setRead] = useState<Record<string, boolean>>({});
  const isRead = !!read[me];
  return (
    <Shell title="공지를 열어 보세요" hint="한 사람이 열어도 다른 사람 화면에서는 읽지 않음으로 남습니다. 메뉴 옆 숫자도 사람마다 다릅니다.">
      <div className="mb-3 flex gap-1.5">
        {users.map((u) => <Btn key={u} active={me === u} onClick={() => setMe(u)}>{u} 화면</Btn>)}
      </div>
      <div className="mb-2 text-xs text-gray-300">
        공지 메뉴 {!isRead && <span className="ml-1 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">1</span>}
      </div>
      <div className={row}>
        <span>3월 정기 점검 안내</span>
        {isRead ? <span className="text-gray-500">읽음</span> : <Btn onClick={() => setRead({ ...read, [me]: true })}>열기</Btn>}
      </div>
      <div className="mt-2"><Btn onClick={() => setRead({})}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-058 실패한 발송만 재시도 — 실패한 사람만 다시 보낸다. */
export function SimRetryFailed() {
  const [st, setSt] = useState<Record<string, "ok" | "fail">>({ 김하늘: "ok", 박서준: "fail", 이도윤: "ok", 최민아: "fail", 정우진: "ok" });
  const [sends, setSends] = useState(0);
  const failed = Object.keys(st).filter((k) => st[k] === "fail");
  const retry = () => {
    setSt(Object.fromEntries(Object.entries(st).map(([k, v]) => [k, v === "fail" ? "ok" : v])));
    setSends(sends + failed.length);
  };
  return (
    <Shell title="실패한 사람에게만 다시 보내 보세요" hint="이미 받은 사람에게는 또 가지 않습니다. 재시도는 실패한 대상만 다룹니다.">
      <ul className="space-y-1">
        {Object.entries(st).map(([k, v]) => (
          <li key={k} className={row}>
            <span>{k}</span>
            {v === "ok" ? <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={12} /> 수신</span>
              : <span className="inline-flex items-center gap-1 text-red-300"><X size={12} /> 실패</span>}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-1.5">
        <Btn disabled={failed.length === 0} onClick={retry}>실패한 {failed.length}명만 재시도</Btn>
        <Btn onClick={() => { setSt({ 김하늘: "ok", 박서준: "fail", 이도윤: "ok", 최민아: "fail", 정우진: "ok" }); setSends(0); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <p className="mt-2 text-[11px] text-gray-500">재시도로 추가 발송한 건수: {sends}건 (전원 재발송이었다면 5건)</p>
    </Shell>
  );
}

/** F-061 시간대 중복 예약 방지 — 끝나는 시각과 시작 시각이 같으면 허용. */
export function SimOverlap() {
  const existing = { s: 10, e: 11 };
  const [s, setS] = useState(11);
  const [d, setD] = useState(1);
  const e = s + d;
  const clash = s < existing.e && e > existing.s;
  return (
    <Shell title="회의실 시간을 골라 보세요" hint="같은 방에 10~11시 예약이 있습니다. 겹치면 막고, 끝나는 시각과 시작 시각이 같으면 허용합니다.">
      <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-gray-300">
        시작
        {[9, 10, 11].map((x) => <Btn key={x} active={s === x} onClick={() => setS(x)}>{x}시</Btn>)}
        길이
        {[1, 2].map((x) => <Btn key={x} active={d === x} onClick={() => setD(x)}>{x}시간</Btn>)}
      </div>
      <div className={row}>
        <span>신청 {s}~{e}시</span>
        {clash ? <span className="inline-flex items-center gap-1 text-red-300"><X size={12} /> 겹침 — 예약 불가</span>
          : <span className="inline-flex items-center gap-1 text-emerald-400"><Check size={12} /> 예약 가능</span>}
      </div>
    </Shell>
  );
}
