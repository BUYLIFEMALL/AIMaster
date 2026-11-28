// 기준일·휴장 판정 — 날짜는 모두 'YYYY-MM-DD' 문자열(한국 시간 기준 날짜)로 다룬다.
// 휴장일 목록은 호출하는 쪽이 넘긴다. 기본 목록 KRX_HOLIDAYS_2026_DRAFT는 2026-11-28 한국거래소 공식 휴장일 페이지
// (https://open.krx.co.kr/contents/MKD/01/0110/01100305/MKD01100305.jsp, 2026년 17일)와 대조해 맞췄다.
// 이름의 DRAFT는 다른 파일이 같은 이름으로 불러 쓰므로 유지한다. 실제 운영에서는 해마다 공식 목록으로 다시 확인한다(합성 데이터 단계).

export const KRX_HOLIDAYS_2026_DRAFT = Object.freeze([
  "2026-01-01", // 신정
  "2026-02-16", "2026-02-17", "2026-02-18", // 설날 연휴
  "2026-03-02", // 삼일절(일요일) 대체공휴일
  "2026-05-01", // 근로자의 날(거래소 휴장)
  "2026-05-05", // 어린이날
  "2026-05-25", // 부처님오신날(일요일) 대체공휴일
  "2026-06-03", // 임시공휴일(KRX 공식 표기)
  "2026-07-17", // 제헌절
  "2026-08-17", // 광복절(토요일) 대체공휴일
  "2026-09-24", "2026-09-25", // 추석 연휴(26일은 토요일)
  "2026-10-05", // 개천절(토요일) 대체공휴일
  "2026-10-09", // 한글날
  "2026-12-25", // 성탄절
  "2026-12-31", // 연말 휴장
]);

const WEEKDAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 'YYYY-MM-DD' → UTC 자정 Date(시간대 영향 없이 요일 계산용) */
function toUtc(date) {
  if (typeof date !== "string" || !DATE_RE.test(date)) throw new Error(`날짜 형식이 아닙니다: ${date}`);
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) throw new Error(`없는 날짜입니다: ${date}`);
  return d;
}

function addDays(date, n) {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isWeekend(date) {
  const wd = toUtc(date).getUTCDay();
  return wd === 0 || wd === 6;
}

/** 거래일인지: 주말도 휴장일도 아니면 거래일 */
export function isTradingDay(date, holidays = KRX_HOLIDAYS_2026_DRAFT) {
  return !isWeekend(date) && !new Set(holidays).has(date);
}

/** date와 같거나 그 이전의 가장 가까운 거래일(최대 30일 거슬러 올라감) */
export function latestTradingDayOnOrBefore(date, holidays = KRX_HOLIDAYS_2026_DRAFT) {
  let d = date;
  for (let i = 0; i <= 30; i++) {
    if (isTradingDay(d, holidays)) return d;
    d = addDays(d, -1);
  }
  return null;
}

/** '2026-11-27' → '2026년 11월 27일(금)' */
export function formatKoreanDate(date) {
  const d = toUtc(date);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${WEEKDAY_KO[d.getUTCDay()]})`;
}

/**
 * 사용자가 고른 날짜로 화면에 보여 줄 기준일을 정한다.
 * - 거래일이고 자료가 있으면 그날.
 * - 주말·휴장일이면 직전 거래일로 바꾸고 이유를 알린다.
 * - 거래일인데 자료가 없으면(아직 수집 전·수집 실패) 빈 상태로 둔다 — 다른 날 자료를 몰래 끼워 넣지 않는다.
 * @param {string} requested
 * @param {string[]} availableDates 자료가 있는 날짜 목록
 * @returns {{ requested: string, baseDate: string|null, status: 'ok'|'weekend'|'holiday'|'no-data', message: string }}
 */
export function resolveBaseDate(requested, availableDates, holidays = KRX_HOLIDAYS_2026_DRAFT) {
  const have = new Set(availableDates ?? []);
  const reqLabel = formatKoreanDate(requested);
  if (isTradingDay(requested, holidays)) {
    if (have.has(requested)) {
      return { requested, baseDate: requested, status: "ok", message: `${reqLabel} 장 마감 기준` };
    }
    return { requested, baseDate: null, status: "no-data", message: `${reqLabel} 자료가 아직 없습니다.` };
  }
  const reason = isWeekend(requested) ? "weekend" : "holiday";
  const prev = latestTradingDayOnOrBefore(requested, holidays);
  const why = reason === "weekend" ? "주말" : "휴장일";
  if (prev && have.has(prev)) {
    return { requested, baseDate: prev, status: reason, message: `${reqLabel} ${why} — 직전 거래일 ${formatKoreanDate(prev)} 장 마감 기준으로 보여 드립니다.` };
  }
  return { requested, baseDate: null, status: reason, message: `${reqLabel} ${why} — 직전 거래일 자료도 없습니다.` };
}
