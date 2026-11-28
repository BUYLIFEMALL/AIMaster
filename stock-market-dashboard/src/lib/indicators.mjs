// 기술 지표 기본 계산 — 값이 모자라거나 빈값(숫자 아님)이 섞이면 null을 돌려준다(추정해서 채우지 않음).

/** values[end-n+1 .. end] 구간. 범위를 벗어나거나 빈값이 있으면 null */
export function windowOf(values, end, n) {
  if (!Array.isArray(values) || !Number.isInteger(end) || !Number.isInteger(n) || n <= 0) return null;
  const start = end - n + 1;
  if (start < 0 || end >= values.length) return null;
  const w = values.slice(start, end + 1);
  return w.every((v) => Number.isFinite(v)) ? w : null;
}

/** 단순 이동평균 */
export function sma(values, end, n) {
  const w = windowOf(values, end, n);
  return w ? w.reduce((a, b) => a + b, 0) / n : null;
}

/** 모표준편차(볼린저밴드 관례) */
export function stdev(values, end, n) {
  const w = windowOf(values, end, n);
  if (!w) return null;
  const m = w.reduce((a, b) => a + b, 0) / n;
  return Math.sqrt(w.reduce((a, v) => a + (v - m) ** 2, 0) / n);
}

export function maxOf(values, end, n) {
  const w = windowOf(values, end, n);
  return w ? Math.max(...w) : null;
}

/** 볼린저밴드 { mid, upper, lower } */
export function bollinger(values, end, n = 20, k = 2) {
  const mid = sma(values, end, n);
  const sd = stdev(values, end, n);
  if (mid == null || sd == null) return null;
  return { mid, upper: mid + k * sd, lower: mid - k * sd };
}
