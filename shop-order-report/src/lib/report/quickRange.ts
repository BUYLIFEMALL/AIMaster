// 리포트 기간 빠른 선택(2026-11-20). 날짜는 주문 줄과 같은 「YYYY-MM-DD」 글자.
// 기준일은 오늘이 아니라 「올린 주문의 마지막 날짜」 — 예전 파일을 올리면 오늘 기준으로는 빈 리포트가 되기 때문.
// 결과는 올린 기간(first~last) 안으로 잘라 돌려준다. 순수 함수라 브라우저·시험에서 같은 값.

export type QuickRangeId = "7d" | "30d" | "thisMonth" | "lastMonth" | "all";

export const QUICK_RANGES: { id: QuickRangeId; label: string }[] = [
  { id: "7d", label: "최근 7일" },
  { id: "30d", label: "최근 30일" },
  { id: "thisMonth", label: "이번 달" },
  { id: "lastMonth", label: "지난달" },
  { id: "all", label: "전체" },
];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** 「YYYY-MM-DD」에 일수를 더한 날짜(UTC 기준 계산이라 서머타임 영향 없음). */
function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 그 달의 마지막 날짜 */
function monthEnd(year: number, month0: number): string {
  return new Date(Date.UTC(year, month0 + 1, 0)).toISOString().slice(0, 10);
}

/**
 * 빠른 선택 버튼의 시작·끝 날짜. 「전체」나 날짜를 알 수 없으면 빈 글자(= 기간 제한 없음).
 * 기준 달에 주문이 하나도 겹치지 않으면(예: 지난달 주문이 없음) 빈 결과 대신 그대로 그 달을 돌려준다 — 화면이 「주문 없음」을 보여 준다.
 */
export function quickRange(id: QuickRangeId, first: string, last: string): { from: string; to: string } {
  if (id === "all" || !DAY.test(last)) return { from: "", to: "" };
  const y = +last.slice(0, 4), m0 = +last.slice(5, 7) - 1;
  let from: string, to: string;
  if (id === "7d") { from = addDays(last, -6); to = last; }
  else if (id === "30d") { from = addDays(last, -29); to = last; }
  else if (id === "thisMonth") { from = `${last.slice(0, 7)}-01`; to = last; }
  else { const py = m0 === 0 ? y - 1 : y, pm0 = m0 === 0 ? 11 : m0 - 1; from = `${py}-${String(pm0 + 1).padStart(2, "0")}-01`; to = monthEnd(py, pm0); }
  // 올린 기간 안으로 자르기(시작이 첫 주문보다 앞이면 첫 주문일로)
  if (DAY.test(first) && from < first) from = first;
  return { from, to };
}

/** 지금 고른 기간이 어느 빠른 선택과 같은지(같은 버튼을 눌린 모양으로 보여 주기 위함). 없으면 null. */
export function activeQuickRange(from: string, to: string, first: string, last: string): QuickRangeId | null {
  for (const r of QUICK_RANGES) {
    const q = quickRange(r.id, first, last);
    if (q.from === from && q.to === to) return r.id;
  }
  return null;
}
