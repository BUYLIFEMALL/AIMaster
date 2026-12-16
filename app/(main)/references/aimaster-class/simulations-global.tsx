"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 주문·결제, 다국어·지역 묶음(F-116, 117, 118, 120, 121, 122, 123, 124, 125, 126, 130) 전용 시뮬레이션.
 * 저작권 귀속: BUYLIFE.
 */

/** F-116 주문 시점 가격 보존 — 지금 가격이 바뀌어도 지난 주문은 그대로. */
export function SimPriceSnapshot() {
  const [price, setPrice] = useState(10000);
  const order = { price: 10000, qty: 2 };
  return (
    <Shell title="상품 가격을 올려 보세요" hint="결제가 끝난 순간의 단가·할인·결제액을 주문에 따로 적어 둡니다. 나중에 가격이 바뀌어도 지난 주문 금액은 그대로입니다.">
      <div className="mb-3 flex gap-1.5">
        {[10000, 12000].map((p) => <Btn key={p} active={price === p} onClick={() => setPrice(p)}>현재 가격 {p.toLocaleString()}원</Btn>)}
      </div>
      <div className={row}><span>지난 주문 (2권)</span><span className="text-gold-light">{(order.price * order.qty).toLocaleString()}원 · 그대로</span></div>
      <div className={`${row} mt-1`}><span>지금 새로 주문하면 (2권)</span><span>{(price * 2).toLocaleString()}원</span></div>
    </Shell>
  );
}

/** F-117 결제 결과 대조 — 주문 번호와 금액이 모두 같을 때만 완료. */
export function SimPayVerify() {
  const cases = [
    { n: "정상", ord: "A-77", amt: 20000, st: "완료" },
    { n: "금액 불일치", ord: "A-77", amt: 18000, st: "확인 대기" },
    { n: "주문 번호 없음", ord: "A-99", amt: 20000, st: "확인 대기" },
    { n: "결제 실패", ord: "A-77", amt: 0, st: "실패" },
  ];
  const [i, setI] = useState(0);
  const c = cases[i];
  return (
    <Shell title="결제 결과를 골라 보세요" hint="주문서는 A-77번 20,000원입니다. 결제 결과의 주문 번호와 금액이 모두 같을 때만 완료로 바꿉니다.">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {cases.map((x, k) => <Btn key={x.n} active={i === k} onClick={() => setI(k)}>{x.n}</Btn>)}
      </div>
      <div className={row}>
        <span>받은 결과: {c.ord} · {c.amt.toLocaleString()}원</span>
        <span className={c.st === "완료" ? "text-emerald-400" : c.st === "실패" ? "text-red-300" : "text-amber-300"}>→ {c.st}</span>
      </div>
    </Shell>
  );
}

/** F-118 부분 취소 — 한 권만 취소, 할인은 권수대로 나눠 뺀다. */
export function SimPartialCancel() {
  const [canceled, setCanceled] = useState(0);
  const total = 3, unit = 10000, discount = 3000;
  const perDisc = discount / total;
  const refund = canceled * (unit - perDisc);
  return (
    <Shell title="한 권만 취소해 보세요" hint="3권 30,000원에서 3,000원 할인을 받았습니다. 취소한 권수만큼 단가와 할인을 나눠 환불합니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn disabled={canceled >= total} onClick={() => setCanceled(canceled + 1)}>1권 취소</Btn>
        <Btn onClick={() => setCanceled(0)}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <div className={row}><span>남은 주문 {total - canceled}권</span><span className={chip}>환불 {refund.toLocaleString()}원</span></div>
    </Shell>
  );
}

/** F-120 정기 이용권 만료 — 끝난 다음 날부터 유료 강좌만 잠금. */
export function SimSubscriptionExpire() {
  const [day, setDay] = useState(15);
  const expired = day > 30;
  return (
    <Shell title="날짜를 흘려 보내 보세요" hint="이용권이 끝난 날 다음 날부터 유료 강좌만 잠기고, 무료 강좌는 계속 볼 수 있습니다.">
      <div className="mb-3 flex gap-1.5">
        {[15, 30, 31].map((d) => <Btn key={d} active={day === d} onClick={() => setDay(d)}>{d}일째</Btn>)}
      </div>
      <ul className="space-y-1">
        <li className={row}><span>유료 강좌: 심화 과정</span>{expired ? <span className="text-red-300">잠김</span> : <span className="text-emerald-400">열림</span>}</li>
        <li className={row}><span>무료 강좌: 맛보기</span><span className="text-emerald-400">열림</span></li>
      </ul>
    </Shell>
  );
}

const T = {
  ko: { title: "교육 신청서", name: "이름", send: "제출", draft: "홍길동" },
  en: { title: "Training Application", name: "Name", send: "Submit", draft: "홍길동" },
} as const;

/** F-121 화면 언어 전환 — 입력한 내용은 그대로. */
export function SimLangSwitch() {
  const [lang, setLang] = useState<"ko" | "en">("ko");
  const [name, setName] = useState("홍길동");
  const t = T[lang];
  return (
    <Shell title="언어를 바꿔 보세요" hint="화면 글자만 바뀌고, 이미 쓴 내용은 지워지지 않습니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn active={lang === "ko"} onClick={() => setLang("ko")}>한국어</Btn>
        <Btn active={lang === "en"} onClick={() => setLang("en")}>English</Btn>
      </div>
      <p className="mb-1 text-xs font-semibold text-gray-100">{t.title}</p>
      <label className="flex items-center gap-2 text-xs text-gray-300">
        {t.name}
        <input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 rounded border border-white/15 bg-black/30 px-2 py-1 text-gray-100" />
      </label>
      <div className="mt-2"><Btn onClick={() => undefined}>{t.send}</Btn></div>
    </Shell>
  );
}

/** F-122 번역 누락 대체 표시 — 영어가 없으면 한국어, 그것도 없으면 준비 중. */
export function SimFallbackText() {
  const [lang, setLang] = useState<"ko" | "en">("en");
  const items = [
    { k: "환영합니다", en: "Welcome" },
    { k: "수강 신청 안내", en: undefined },
    { k: undefined, en: undefined },
  ];
  const show = (x: (typeof items)[number]) => (lang === "en" ? x.en ?? x.k ?? "준비 중" : x.k ?? "준비 중");
  return (
    <Shell title="영어 화면을 보세요" hint="번역이 빠진 문구는 빈칸이나 키 이름 대신 기본 언어(한국어)로 보이고, 둘 다 없으면 '준비 중'으로 나옵니다.">
      <div className="mb-2 flex gap-1.5">
        <Btn active={lang === "ko"} onClick={() => setLang("ko")}>한국어</Btn>
        <Btn active={lang === "en"} onClick={() => setLang("en")}>English</Btn>
      </div>
      <ul className="space-y-1">{items.map((x, i) => <li key={i} className={row}><span>{show(x)}</span>{lang === "en" && !x.en && <span className={chip}>대체 표시</span>}</li>)}</ul>
    </Shell>
  );
}

/** F-123 시간대 변환 — 같은 순간을 도시별 현지 시각으로. */
export function SimTimezone() {
  const cities = [
    { n: "서울", off: 9 },
    { n: "런던", off: 0 },
    { n: "뉴욕", off: -5 },
  ];
  const [c, setC] = useState(cities[0]);
  const utc = 6; // 서울 15:00 = UTC 06:00
  const h = (((utc + c.off) % 24) + 24) % 24;
  const dayShift = utc + c.off < 0 ? "전날 " : utc + c.off >= 24 ? "다음 날 " : "";
  return (
    <Shell title="참가자의 도시를 골라 보세요" hint="서울 15:00 행사는 같은 순간이지만 도시마다 현지 시각이 다릅니다.">
      <div className="mb-3 flex gap-1.5">{cities.map((x) => <Btn key={x.n} active={c.n === x.n} onClick={() => setC(x)}>{x.n}</Btn>)}</div>
      <div className={row}><span>행사 시작 (서울 15:00)</span><span className="text-gold-light">{c.n} {dayShift}{String(h).padStart(2, "0")}:00</span></div>
    </Shell>
  );
}

/** F-124 지역별 날짜 표기 — 미국 월/일/연, 영국 일/월/연. */
export function SimDateFormat() {
  const [loc, setLoc] = useState<"KR" | "US" | "UK">("KR");
  const f = { KR: "2026. 3. 4.", US: "03/04/2026", UK: "04/03/2026" }[loc];
  return (
    <Shell title="지역을 바꿔 보세요" hint="같은 3월 4일도 미국은 월/일/연도, 영국은 일/월/연도 순입니다. 읽는 사람에게 맞춰 보여 줍니다.">
      <div className="mb-3 flex gap-1.5">{(["KR", "US", "UK"] as const).map((l) => <Btn key={l} active={loc === l} onClick={() => setLoc(l)}>{l}</Btn>)}</div>
      <div className={row}><span>행사일</span><span className="text-gold-light">{f}</span></div>
    </Shell>
  );
}

/** F-125 통화별 금액 표기 — 원화는 정수, 달러는 소수 두 자리. */
export function SimCurrency() {
  const [cur, setCur] = useState<"KRW" | "USD">("KRW");
  const text = cur === "KRW" ? "₩12,000" : "$9.20";
  return (
    <Shell title="통화를 바꿔 보세요" hint="같은 숫자라도 통화마다 기호와 소수 자리가 다릅니다. 원화는 정수, 달러는 소수 두 자리입니다.">
      <div className="mb-3 flex gap-1.5">{(["KRW", "USD"] as const).map((c) => <Btn key={c} active={cur === c} onClick={() => setCur(c)}>{c}</Btn>)}</div>
      <div className={row}><span>교재 1권</span><span className="text-gold-light">{text}</span></div>
    </Shell>
  );
}

/** F-126 측정 단위 변환 — 단위를 바꿔도 실제 길이는 같다. */
export function SimUnitConvert() {
  const [unit, setUnit] = useState<"mm" | "cm" | "in">("mm");
  const mm = 254;
  const v = unit === "mm" ? `${mm} mm` : unit === "cm" ? `${(mm / 10).toFixed(1)} cm` : `${(mm / 25.4).toFixed(1)} in`;
  return (
    <Shell title="단위를 바꿔 보세요" hint="길이는 한 곳에 mm로 저장하고 보여 줄 때만 바꿉니다. 단위를 바꿔도 실제 길이는 같습니다.">
      <div className="mb-3 flex gap-1.5">{(["mm", "cm", "in"] as const).map((u) => <Btn key={u} active={unit === u} onClick={() => setUnit(u)}>{u}</Btn>)}</div>
      <div className={row}><span>액자 가로</span><span className="text-gold-light">{v}</span></div>
    </Shell>
  );
}

/** F-130 영업일 계산 — 주말·휴일을 빼고 센다, 기준일은 세지 않는다. */
export function SimBusinessDays() {
  const [skipHoliday, setSkipHoliday] = useState(true);
  // 3/4(수) 접수 + 영업일 3일. 3/6(금)이 휴일이면 3/9(월), 3/10(화), 3/11(수).
  const days = skipHoliday ? ["3/5(목)", "3/9(월)", "3/10(화)"] : ["3/5(목)", "3/6(금)", "3/9(월)"];
  return (
    <Shell title="휴일 목록 적용을 바꿔 보세요" hint="3/4(수) 접수 후 영업일 3일. 기준일은 세지 않고, 토·일과 휴일 목록의 날은 건너뜁니다. 3/6(금)이 휴일입니다.">
      <div className="mb-3"><Btn active={skipHoliday} onClick={() => setSkipHoliday(!skipHoliday)}>휴일 목록 {skipHoliday ? "적용" : "미적용"}</Btn></div>
      <ul className="space-y-1">{days.map((d, i) => <li key={d} className={row}><span>{i + 1}일째</span><span>{d}</span></li>)}</ul>
      <p className="mt-2 text-[11px] text-gray-400">마감일: <span className="text-gold-light">{days[2]}</span></p>
    </Shell>
  );
}
