// 층 진단 결과 요약(2026-11-24, docs/PLAN_20261124_FLOOR_PROBE_CARD.md): /api/admin/floor-probe 응답 → 카드 숫자·맞춤률·멈춤 사유 문구.
// 화면과 분리한 순수 함수라 시험에서 바로 불러 쓴다. 결과는 저장하지 않는다.

export type Tally = { found: number; ambiguous: number; none: number; too_large: number; skipped: number; error: number; not_tried: number };
export type ProbeResult = { sampled: number; lots: number; calls: number; stoppedReason: string | null; seconds: number; tally: Tally; rows?: unknown[] };

export const TALLY_LABELS: [keyof Tally, string][] = [
  ["found", "찾음"],
  ["ambiguous", "여러 층"],
  ["none", "없음"],
  ["too_large", "큰 지번"],
  ["skipped", "건너뜀"],
  ["error", "오류"],
  ["not_tried", "시도 안 함"],
];

/** 맞춤률 = 끝까지 읽어 판정한 거래(찾음·여러 층·없음) 중 찾음(%). 판정 0건이면 null */
export function matchRate(t: Tally): number | null {
  const judged = t.found + t.ambiguous + t.none;
  return judged ? Math.round((t.found / judged) * 100) : null;
}

export function stopText(reason: string | null): string {
  if (reason === "rate_limited") return "공공데이터 호출 한도에 걸려 멈췄어요 — 다시 시도는 내일 해 주세요.";
  if (reason === "time") return "4분 시간 예산을 다 써서 멈췄어요. 남은 거래는 「시도 안 함」으로 셌어요.";
  if (!reason) return "끝까지 진행했어요.";
  return `멈춤: ${reason}`;
}

/** 다음 단계(지번 캐시·하루 상한) 플랜 대상인지 — 기존 플랜 기준 맞춤률 50% 이상 */
export function nextStepReady(t: Tally): boolean {
  const r = matchRate(t);
  return r !== null && r >= 50;
}

export function summarize(res: ProbeResult) {
  const rate = matchRate(res.tally);
  return {
    cells: TALLY_LABELS.map(([k, label]) => ({ key: k, label, value: Number(res.tally[k]) || 0 })),
    rate,
    rateText: rate === null ? "판정할 거래가 없어요" : `${rate}%`,
    stop: stopText(res.stoppedReason),
    nextStep: nextStepReady(res.tally),
    meta: `표본 ${res.sampled}건 · 지번 ${res.lots}곳 · 호출 ${res.calls}회 · ${res.seconds}초`,
  };
}
