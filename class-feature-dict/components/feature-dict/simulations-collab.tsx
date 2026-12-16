"use client";

import { useEffect, useState } from "react";
import { RotateCcw, MessageSquare, Check } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 협업·주문 묶음(F-104, 105, 106, 107, 108, 111, 112, 113, 114, 115) 전용 시뮬레이션.
 * 저작권 귀속: BUYLIFE.
 */

/** F-104 참여자 접속 표시 — 신호 없음 30초 뒤 제외(체험은 6초). */
export function SimPresence() {
  const [last, setLast] = useState<Record<string, number>>({ 김하늘: 0, 박서준: 0 });
  const [now, setNow] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const online = Object.keys(last).filter((k) => now - last[k] < 6);
  return (
    <Shell title="가만히 두면 접속이 사라집니다" hint="같은 문서를 연 사람만 표시됩니다. 신호가 끊기면 30초 뒤 빠집니다(체험에선 6초). 버튼을 누르면 신호가 갱신됩니다.">
      <ul className="space-y-1">
        {Object.keys(last).map((k) => (
          <li key={k} className={row}>
            <span>{k}</span>
            <span className="flex items-center gap-2">
              {online.includes(k) ? <span className="text-emerald-400">● 접속 중</span> : <span className="text-gray-500">○ 나감</span>}
              <Btn onClick={() => setLast({ ...last, [k]: now })}>신호 보내기</Btn>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-gray-500">지금 같이 보는 사람 {online.length}명</p>
    </Shell>
  );
}

/** F-105 내용에 연결한 댓글 — 댓글이 가리키는 문단에 붙는다. */
export function SimAnchoredComment() {
  const paras = ["1문단. 행사 개요", "2문단. 예산 계획", "3문단. 일정 안내"];
  const [sel, setSel] = useState<number | null>(null);
  const [comments, setComments] = useState<{ p: number; t: string }[]>([{ p: 1, t: "예산 숫자 확인 필요" }]);
  return (
    <Shell title="문단을 눌러 댓글을 달아 보세요" hint="댓글은 목록 맨 아래가 아니라 가리키는 문단에 붙어, 어디에 대한 말인지 바로 압니다.">
      <ul className="space-y-1">
        {paras.map((p, i) => (
          <li key={p}>
            <button type="button" onClick={() => setSel(i)} className={`${row} w-full text-left ${sel === i ? "!border-gold/60" : ""}`}>
              <span>{p}</span>
              <span className="inline-flex items-center gap-1 text-gray-400"><MessageSquare size={11} />{comments.filter((c) => c.p === i).length}</span>
            </button>
            {comments.filter((c) => c.p === i).map((c, k) => <p key={k} className="ml-3 mt-0.5 text-[11px] text-gold-light">└ {c.t}</p>)}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-1.5">
        <Btn disabled={sel === null} onClick={() => sel !== null && setComments([...comments, { p: sel, t: "여기 표현을 다듬어 주세요" }])}>선택한 문단에 댓글 달기</Btn>
      </div>
    </Shell>
  );
}

/** F-106 검토 의견 해결 표시 — 해결/남은 의견 분리. */
export function SimResolve() {
  const [items, setItems] = useState([
    { t: "표지 제목 오타", done: false },
    { t: "3쪽 표 수정", done: false },
    { t: "참고 링크 추가", done: true },
  ]);
  const toggle = (i: number) => setItems(items.map((x, k) => (k === i ? { ...x, done: !x.done } : x)));
  const left = items.filter((x) => !x.done).length;
  return (
    <Shell title="반영한 의견을 해결로 표시하세요" hint="해결한 의견과 남은 의견이 나뉘어, 반영이 빠진 것을 바로 찾습니다.">
      <ul className="space-y-1">
        {items.map((x, i) => (
          <li key={x.t} className={row}>
            <span className={x.done ? "text-gray-500 line-through" : ""}>{x.t}</span>
            <Btn onClick={() => toggle(i)}>{x.done ? "다시 열기" : "해결"}</Btn>
          </li>
        ))}
      </ul>
      <p className={`mt-2 text-[11px] ${left ? "text-amber-300" : "text-emerald-300"}`}>남은 의견 {left}건{left === 0 && " · 모두 반영됨"}</p>
    </Shell>
  );
}

/** F-107 담당자 지정 — 한 건에 한 명, 재직자만. */
export function SimAssignee() {
  const staff = [
    { n: "김하늘", active: true },
    { n: "박서준", active: true },
    { n: "이도윤", active: false },
  ];
  const [who, setWho] = useState<string | null>(null);
  return (
    <Shell title="담당자를 정해 보세요" hint="업무 한 건에 담당은 한 명, 재직 중인 운영팀 직원만 고를 수 있습니다.">
      <ul className="space-y-1">
        {staff.map((s) => (
          <li key={s.n} className={row}>
            <span className={s.active ? "" : "text-gray-500"}>{s.n}{!s.active && " (퇴사)"}</span>
            <Btn disabled={!s.active} active={who === s.n} onClick={() => setWho(s.n)}>{who === s.n ? <Check size={12} /> : "지정"}</Btn>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-gray-400">현재 담당: {who ?? "없음"} (한 명만 지정됨)</p>
    </Shell>
  );
}

/** F-108 간편 투표 — 한 사람 한 표, 마감 전까지 변경. */
export function SimVote() {
  const opts = ["수요일", "목요일", "금요일"];
  const [mine, setMine] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const base: Record<string, number> = { 수요일: 3, 목요일: 5, 금요일: 2 };
  const count = (o: string) => base[o] + (mine === o ? 1 : 0);
  return (
    <Shell title="회식 요일에 투표하세요" hint="한 사람이 한 표만 행사하고 바로 집계됩니다. 마감 전에는 표를 바꿀 수 있고, 마감 뒤에는 바꿀 수 없습니다.">
      <ul className="space-y-1">
        {opts.map((o) => (
          <li key={o} className={row}>
            <span>{o}</span>
            <span className="flex items-center gap-2"><span className={chip}>{count(o)}표</span>
              <Btn disabled={closed} active={mine === o} onClick={() => setMine(o)}>{mine === o ? "내 표" : "투표"}</Btn></span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-1.5">
        <Btn onClick={() => setClosed(true)}>마감하기</Btn>
        <Btn onClick={() => { setMine(null); setClosed(false); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      {closed && <p className="mt-2 text-[11px] text-amber-300">마감되었습니다. 더 이상 변경할 수 없어요.</p>}
    </Shell>
  );
}

/** F-111 장바구니 유지 — 닫았다 열어도 7일간 그대로. */
export function SimCartKeep() {
  const [cart, setCart] = useState<string[]>([]);
  const [closed, setClosed] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const close = () => { setSaved(cart); setCart([]); setClosed(true); };
  const reopen = () => { setCart(saved); setClosed(false); };
  return (
    <Shell title="담았다가 창을 닫아 보세요" hint="다시 열어도 담은 상품·옵션·수량이 7일간 그대로 돌아옵니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <Btn disabled={closed} onClick={() => setCart([...cart, `교재 ${cart.length + 1}권`])}>상품 담기</Btn>
        <Btn disabled={closed} onClick={close}>창 닫기</Btn>
        <Btn disabled={!closed} onClick={reopen}>다시 열기</Btn>
        <Btn onClick={() => { setCart([]); setSaved([]); setClosed(false); }}><RotateCcw size={12} /> 처음</Btn>
      </div>
      {closed ? <p className="text-[11px] text-gray-500">창이 닫혔습니다. (서버에 {saved.length}개 보관 중)</p>
        : <ul className="space-y-1">{cart.map((c) => <li key={c} className={row}>{c}</li>)}{cart.length === 0 && <li className="text-[11px] text-gray-500">장바구니가 비어 있습니다.</li>}</ul>}
    </Shell>
  );
}

/** F-112 옵션별 재고 관리 — 색상×크기별로 품절 판정. */
export function SimOptionStock() {
  const stock: Record<string, number> = { "빨강-M": 3, "빨강-L": 0, "파랑-M": 5, "파랑-L": 2 };
  const [color, setColor] = useState("빨강");
  const [size, setSize] = useState("L");
  const left = stock[`${color}-${size}`];
  return (
    <Shell title="색상과 크기를 골라 보세요" hint="빨강 L만 품절입니다. 품절 옵션은 보이되 주문만 막히고, 다른 옵션은 그대로 살 수 있습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {["빨강", "파랑"].map((c) => <Btn key={c} active={color === c} onClick={() => setColor(c)}>{c}</Btn>)}
        {["M", "L"].map((s) => <Btn key={s} active={size === s} onClick={() => setSize(s)}>{s}</Btn>)}
      </div>
      <div className={row}>
        <span>{color} / {size}</span>
        {left > 0 ? <span className="text-emerald-400">재고 {left}개</span> : <span className="text-red-300">품절</span>}
      </div>
      <div className="mt-2"><Btn tone="ok" disabled={left === 0} onClick={() => undefined}>주문하기</Btn></div>
    </Shell>
  );
}

/** F-113 수량별 단가 적용 — 10권부터 모든 권에 9,500원. */
export function SimTierPrice() {
  const [qty, setQty] = useState(9);
  const unit = qty >= 10 ? 9500 : 10000;
  return (
    <Shell title="수량을 바꿔 보세요" hint="1~9권은 1만 원, 10권부터는 모든 권에 9,500원이 적용됩니다.">
      <div className="mb-3 flex items-center gap-1.5">
        <Btn onClick={() => setQty(Math.max(1, qty - 1))}>−</Btn>
        <span className="w-14 text-center text-sm text-gray-100">{qty}권</span>
        <Btn onClick={() => setQty(qty + 1)}>+</Btn>
      </div>
      <div className={row}><span>단가 {unit.toLocaleString()}원</span><span className="text-gold-light">합계 {(unit * qty).toLocaleString()}원</span></div>
    </Shell>
  );
}

/** F-114 쿠폰 적용 조건 검사 — 교재 분류 합계 2만 원 이상일 때만. */
export function SimCouponRule() {
  const [book, setBook] = useState(15000);
  const [goods, setGoods] = useState(10000);
  const ok = book >= 20000;
  return (
    <Shell title="장바구니를 바꿔 보세요" hint="이 쿠폰은 교재 상품 합계가 2만 원 이상일 때만 됩니다. 다른 분류 금액은 조건에 들어가지 않습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5 text-xs text-gray-300">
        교재
        {[15000, 25000].map((v) => <Btn key={v} active={book === v} onClick={() => setBook(v)}>{v.toLocaleString()}원</Btn>)}
        굿즈
        {[10000, 30000].map((v) => <Btn key={v} active={goods === v} onClick={() => setGoods(v)}>{v.toLocaleString()}원</Btn>)}
      </div>
      <div className={row}>
        <span>쿠폰 -2,000원</span>
        {ok ? <span className="text-emerald-400">적용됨</span> : <span className="text-red-300">교재 2만 원 이상 필요 (굿즈 {goods.toLocaleString()}원은 제외)</span>}
      </div>
    </Shell>
  );
}

/** F-115 배송비 계산 — 합계 3만 원 이상이면 무료. */
export function SimShipping() {
  const [sum, setSum] = useState(29000);
  const fee = sum >= 30000 ? 0 : 3000;
  return (
    <Shell title="상품 합계를 바꿔 보세요" hint="상품 합계가 3만 원 이상이면 배송비 0원, 미만이면 3,000원입니다. 딱 3만 원은 무료입니다.">
      <div className="mb-3 flex gap-1.5">
        {[29000, 30000, 31000].map((v) => <Btn key={v} active={sum === v} onClick={() => setSum(v)}>{v.toLocaleString()}원</Btn>)}
      </div>
      <div className={row}>
        <span>배송비 {fee.toLocaleString()}원</span>
        <span className="text-gold-light">결제 {(sum + fee).toLocaleString()}원</span>
      </div>
    </Shell>
  );
}
