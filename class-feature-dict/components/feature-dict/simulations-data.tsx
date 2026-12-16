"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Shell, Btn, row, chip } from "./simulations-approval";

/**
 * 입력·데이터·문서 묶음(F-022~025, 027~030, 038, 039, 047, 049) 전용 시뮬레이션. 저작권 귀속: BUYLIFE.
 */

/** F-022 입력값 검증 — 종료일이 시작일보다 빠르면 저장하지 않는다. */
export function SimDateValidate() {
  const [s, setS] = useState(10);
  const [e, setE] = useState(5);
  const ok = e >= s;
  return (
    <Shell title="강좌 날짜를 넣어 보세요" hint="종료일은 시작일과 같거나 그 뒤여야 합니다. 거꾸로 된 날짜는 저장하지 않고 이유를 알려 줍니다.">
      <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-gray-300">
        시작 {[3, 10].map((v) => <Btn key={v} active={s === v} onClick={() => setS(v)}>3월 {v}일</Btn>)}
        종료 {[5, 10, 20].map((v) => <Btn key={v} active={e === v} onClick={() => setE(v)}>3월 {v}일</Btn>)}
      </div>
      <Btn tone="ok" disabled={!ok} onClick={() => undefined}>저장</Btn>
      <p className={`mt-2 text-[11px] ${ok ? "text-emerald-300" : "text-red-300"}`}>{ok ? "저장할 수 있습니다." : "종료일이 시작일보다 앞서요. 날짜를 다시 확인해 주세요."}</p>
    </Shell>
  );
}

/** F-023 고유 번호 발급 — Q-연월일-세 자리, 날마다 001부터. */
export function SimSerial() {
  const [list, setList] = useState<string[]>([]);
  const [day, setDay] = useState(12);
  const issue = () => {
    const n = list.filter((x) => x.includes(`202603${String(day).padStart(2, "0")}`)).length + 1;
    setList([...list, `Q-202603${String(day).padStart(2, "0")}-${String(n).padStart(3, "0")}`]);
  };
  return (
    <Shell title="견적서를 발급해 보세요" hint="번호는 Q-연월일-세 자리. 날마다 001부터 시작하고, 같은 번호가 두 번 나가지 않습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {[12, 13].map((d) => <Btn key={d} active={day === d} onClick={() => setDay(d)}>3월 {d}일</Btn>)}
        <Btn tone="ok" onClick={issue}>견적서 발급</Btn>
        <Btn onClick={() => setList([])}><RotateCcw size={12} /> 처음</Btn>
      </div>
      <ul className="space-y-1">{list.map((x) => <li key={x} className={row}><span>{x}</span></li>)}</ul>
    </Shell>
  );
}

/** F-024 일괄 수정 — 체크한 사람의 한 칸만 바꾼다. */
export function SimBulkEdit() {
  const [rows, setRows] = useState([
    { n: "김하늘", c: "A반", sel: true },
    { n: "박서준", c: "A반", sel: false },
    { n: "이도윤", c: "C반", sel: true },
  ]);
  const toggle = (i: number) => setRows(rows.map((r, k) => (k === i ? { ...r, sel: !r.sel } : r)));
  return (
    <Shell title="체크한 사람만 B반으로 옮기세요" hint="고른 사람의 '반' 칸만 바뀌고, 다른 칸과 체크하지 않은 사람은 그대로입니다.">
      <ul className="space-y-1">
        {rows.map((r, i) => (
          <li key={r.n}><label className={`${row} cursor-pointer`}><span><input type="checkbox" checked={r.sel} onChange={() => toggle(i)} className="mr-2" />{r.n}</span><span className={chip}>{r.c}</span></label></li>
        ))}
      </ul>
      <div className="mt-2 flex gap-1.5">
        <Btn tone="ok" onClick={() => setRows(rows.map((r) => (r.sel ? { ...r, c: "B반" } : r)))}>선택한 {rows.filter((r) => r.sel).length}명 B반으로</Btn>
        <Btn onClick={() => setRows([{ n: "김하늘", c: "A반", sel: true }, { n: "박서준", c: "A반", sel: false }, { n: "이도윤", c: "C반", sel: true }])}><RotateCcw size={12} /> 처음</Btn>
      </div>
    </Shell>
  );
}

/** F-025 기존 자료 복제 — 고른 칸만 복사해 새로 만든다. */
export function SimClone() {
  const [cp, setCp] = useState({ 강의명: true, 정원: true, 교안: true, 수강생명단: false });
  const keys = Object.keys(cp) as (keyof typeof cp)[];
  return (
    <Shell title="지난 기수에서 복사할 칸을 고르세요" hint="강의명·정원·교안은 가져오고, 지난 기수 수강생 명단은 가져오지 않는 식으로 칸을 골라 새로 만듭니다.">
      <ul className="space-y-1">{keys.map((k) => <li key={k}><label className={`${row} cursor-pointer`}><span>{k}</span><input type="checkbox" checked={cp[k]} onChange={() => setCp({ ...cp, [k]: !cp[k] })} /></label></li>)}</ul>
      <p className="mt-2 text-[11px] text-gray-400">새 기수에 복사됨: {keys.filter((k) => cp[k]).join(", ") || "없음"}</p>
    </Shell>
  );
}

/** F-027 연결 자료 삭제 제한 — 주문이 있는 고객은 못 지운다. */
export function SimDeleteGuard() {
  const [custs, setCusts] = useState([{ n: "고객 A", orders: 2 }, { n: "고객 B", orders: 0 }]);
  const [msg, setMsg] = useState("");
  const del = (n: string, o: number) => {
    if (o > 0) setMsg(`${n}: 주문 ${o}건이 연결되어 있어 삭제할 수 없어요.`);
    else { setCusts(custs.filter((c) => c.n !== n)); setMsg(`${n}를 삭제했습니다.`); }
  };
  return (
    <Shell title="고객을 삭제해 보세요" hint="주문·상담 기록이 연결된 고객은 지울 수 없습니다. 연결이 없는 고객만 삭제됩니다.">
      <ul className="space-y-1">{custs.map((c) => <li key={c.n} className={row}><span>{c.n} · 주문 {c.orders}건</span><Btn tone="no" onClick={() => del(c.n, c.orders)}>삭제</Btn></li>)}</ul>
      {msg && <p className="mt-2 text-[11px] text-amber-300">{msg}</p>}
      <div className="mt-2"><Btn onClick={() => { setCusts([{ n: "고객 A", orders: 2 }, { n: "고객 B", orders: 0 }]); setMsg(""); }}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-028 계산 항목 — 합계는 단가×수량으로 자동, 소수점 아래는 버림. */
export function SimComputed() {
  const [qty, setQty] = useState(3);
  const [unit, setUnit] = useState(1234.5);
  const total = Math.floor(unit * qty);
  return (
    <Shell title="수량을 바꿔 보세요" hint="합계 = 단가 × 수량. 직접 입력하지 않아도 바로 바뀌고, 원 단위 아래 소수점은 버립니다.">
      <div className="mb-2 flex items-center gap-1.5">
        <Btn onClick={() => setQty(Math.max(1, qty - 1))}>−</Btn><span className="w-12 text-center text-sm text-gray-100">{qty}개</span><Btn onClick={() => setQty(qty + 1)}>+</Btn>
        {[1234.5, 999.9].map((u) => <Btn key={u} active={unit === u} onClick={() => setUnit(u)}>단가 {u}원</Btn>)}
      </div>
      <div className={row}><span>{unit} × {qty}</span><span className="text-gold-light">합계 {total.toLocaleString()}원</span></div>
    </Shell>
  );
}

/** F-029 사용자 정의 항목 — 실습 강좌 신청서에만 질문 추가. */
export function SimCustomField() {
  const [on, setOn] = useState(false);
  const [course, setCourse] = useState<"실습" | "이론">("실습");
  const shown = on && course === "실습";
  return (
    <Shell title="질문을 하나 추가해 보세요" hint="'노트북 지참 여부'를 실습 강좌 신청서에만 추가합니다. 이론 강좌 신청서는 그대로입니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">
        <Btn active={on} onClick={() => setOn(!on)}>질문 추가 {on ? "켬" : "끔"}</Btn>
        {(["실습", "이론"] as const).map((c) => <Btn key={c} active={course === c} onClick={() => setCourse(c)}>{c} 강좌 신청서</Btn>)}
      </div>
      <ul className="space-y-1">
        <li className={row}>이름</li>
        {shown && <li className={`${row} !border-gold/40`}><span>노트북 지참 여부</span><span className="text-gray-400">예 / 아니요</span></li>}
      </ul>
    </Shell>
  );
}

/** F-030 상태 변경 규칙 — 끝난 상태는 되돌리지 못한다. */
export function SimStateRule() {
  const flow = ["접수", "처리 중", "배송", "반품 완료"];
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState("");
  const go = (to: number) => {
    if (i === 3) setMsg("반품 완료는 끝난 상태라 바꿀 수 없어요.");
    else if (to !== i + 1) setMsg("한 단계씩 순서대로만 바꿀 수 있어요.");
    else { setI(to); setMsg(""); }
  };
  return (
    <Shell title="주문 상태를 바꿔 보세요" hint="정해진 순서로만 넘어가고, 반품 완료처럼 끝난 상태는 다시 되돌릴 수 없습니다.">
      <div className="mb-2 flex flex-wrap gap-1.5">{flow.map((f, k) => <Btn key={f} active={i === k} onClick={() => go(k)}>{f}</Btn>)}</div>
      <p className="text-[11px] text-gray-400">현재: {flow[i]}</p>
      {msg && <p className="text-[11px] text-red-300">{msg}</p>}
      <div className="mt-2"><Btn onClick={() => { setI(0); setMsg(""); }}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-038 견적서 PDF 생성 — 저장한 내용 그대로 양식에 채운다. */
export function SimQuotePdf() {
  const [items, setItems] = useState([{ n: "교재", p: 10000, q: 2 }]);
  const [made, setMade] = useState(false);
  const total = items.reduce((a, b) => a + b.p * b.q, 0);
  return (
    <Shell title="견적을 입력하고 PDF를 만드세요" hint="입력한 품목·금액을 문서 파일에 다시 옮겨 적지 않아도, 회사 양식에 그대로 채워 PDF가 됩니다.">
      <ul className="space-y-1">{items.map((x, i) => <li key={i} className={row}><span>{x.n} × {x.q}</span><span>{(x.p * x.q).toLocaleString()}원</span></li>)}</ul>
      <div className="mt-2 flex gap-1.5">
        <Btn onClick={() => { setItems([...items, { n: "실습 키트", p: 5000, q: 1 }]); setMade(false); }}>품목 추가</Btn>
        <Btn tone="ok" onClick={() => setMade(true)}>PDF 만들기</Btn>
      </div>
      {made && (
        <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.04] p-2 text-[11px] text-gray-200">
          <div className="mb-1 h-4 w-16 rounded border border-dashed border-white/30 text-center text-[9px] text-gray-500">로고</div>
          견적 번호 Q-20260312-001 · 합계 <b className="text-gold-light">{total.toLocaleString()}원</b>
        </div>
      )}
    </Shell>
  );
}

/** F-039 개인별 문서 일괄 생성 — 수료 완료자만 한 장씩. */
export function SimBulkCert() {
  const people = [
    { n: "김하늘", st: "완료" }, { n: "박서준", st: "진행" }, { n: "이도윤", st: "완료" },
  ];
  const [made, setMade] = useState(false);
  const done = people.filter((p) => p.st === "완료");
  return (
    <Shell title="수료증을 한꺼번에 만드세요" hint="명단 한 줄이 증서 한 장이 됩니다. 수료 상태가 '완료'인 사람만 만들어집니다.">
      <ul className="space-y-1">{people.map((p) => <li key={p.n} className={row}><span>{p.n}</span><span className={p.st === "완료" ? "text-emerald-400" : "text-gray-500"}>{p.st === "완료" ? (made ? "수료증 발급" : "대상") : "제외 (진행 중)"}</span></li>)}</ul>
      <div className="mt-2 flex gap-1.5"><Btn tone="ok" onClick={() => setMade(true)}>{done.length}장 만들기</Btn><Btn onClick={() => setMade(false)}><RotateCcw size={12} /> 처음</Btn></div>
    </Shell>
  );
}

/** F-047 등록 양식 내려받기 — 현재 규칙에 맞는 빈 양식. */
export function SimTemplateDownload() {
  const [needNo, setNeedNo] = useState(true);
  const cols = ["이름", "부서", ...(needNo ? ["회원번호"] : [])];
  return (
    <Shell title="규칙을 바꾸고 양식을 받으세요" hint="지금 등록 규칙에 맞는 빈 양식을 내려받습니다. 필수 칸이 바뀌면 양식도 같이 바뀌어 빠뜨리지 않습니다.">
      <div className="mb-2"><Btn active={needNo} onClick={() => setNeedNo(!needNo)}>회원번호 필수 {needNo ? "켬" : "끔"}</Btn></div>
      <table className="w-full text-[11px]"><thead><tr>{cols.map((c) => <th key={c} className="border border-white/15 px-2 py-1 text-left font-semibold text-gold-light">{c} *</th>)}</tr></thead>
        <tbody><tr>{cols.map((c) => <td key={c} className="border border-white/10 px-2 py-2 text-gray-600">&nbsp;</td>)}</tr></tbody></table>
      <p className="mt-1 text-[11px] text-gray-500">안내 칸: * 는 반드시 채워 주세요.</p>
    </Shell>
  );
}

/** F-049 분류별 시트 분리 — 반별로 시트를 나눈다. */
export function SimSheetSplit() {
  const rows = [{ n: "김하늘", c: "A" }, { n: "박서준", c: "B" }, { n: "이도윤", c: "A" }, { n: "최민아", c: "B" }];
  const [sheet, setSheet] = useState("A반");
  const sheets = ["A반", "B반"];
  return (
    <Shell title="시트 이름표를 눌러 보세요" hint="전체 명단을 복사해 붙이지 않아도 반별로 시트가 나뉘어, 한 학생이 두 반에 들어가는 실수가 없습니다.">
      <div className="mb-2 flex gap-1.5">{sheets.map((s) => <Btn key={s} active={sheet === s} onClick={() => setSheet(s)}>{s}</Btn>)}</div>
      <ul className="space-y-1">{rows.filter((r) => `${r.c}반` === sheet).map((r) => <li key={r.n} className={row}>{r.n}</li>)}</ul>
    </Shell>
  );
}
