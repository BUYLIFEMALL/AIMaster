// 등락 표시 — 색만으로 구분하지 않는다(색각 이상 대비): 기호(▲▼—)·부호·글자(상승/하락/보합)를 함께 쓴다.
// 한국 시장 관례: 상승 = 빨강, 하락 = 파랑.

const FLAT_EPSILON = 0.005; // ±0.005% 미만은 보합(소수 둘째 자리 반올림 시 0.00%)

/** @returns {'up'|'down'|'flat'|'none'} */
export function direction(changePct) {
  if (!Number.isFinite(changePct)) return "none";
  if (changePct >= FLAT_EPSILON) return "up";
  if (changePct <= -FLAT_EPSILON) return "down";
  return "flat";
}

const WORD = { up: "상승", down: "하락", flat: "보합", none: "자료 없음" };
const MARK = { up: "▲", down: "▼", flat: "—", none: "·" };

/** 1.234 → '+1.23%', -0.5 → '−0.50%'(유니코드 빼기), 0 → '0.00%' */
export function formatPct(changePct) {
  const dir = direction(changePct);
  if (dir === "none") return "—";
  const abs = Math.abs(changePct).toFixed(2);
  if (dir === "flat") return "0.00%";
  return `${dir === "up" ? "+" : "−"}${abs}%`;
}

/** 화면 글자: '▲ +1.23%' */
export function changeLabel(changePct) {
  const dir = direction(changePct);
  return dir === "none" ? "자료 없음" : `${MARK[dir]} ${formatPct(changePct)}`;
}

/** 화면 읽기 프로그램용: '1.23% 상승' */
export function changeSpeech(changePct) {
  const dir = direction(changePct);
  if (dir === "none") return WORD.none;
  if (dir === "flat") return WORD.flat;
  return `${Math.abs(changePct).toFixed(2)}% ${WORD[dir]}`;
}

// 색: 0%는 회색, ±3% 이상은 가장 진한 빨강·파랑, 그 사이는 섞는다.
const NEUTRAL = [92, 99, 112];
const UP = [200, 30, 45];
const DOWN = [27, 84, 196];
const FULL_AT = 3;

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}
function hex(rgb) {
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
/** WCAG 대비율 */
export function contrastRatio(rgbA, rgbB) {
  const [hi, lo] = [luminance(rgbA), luminance(rgbB)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

/** @returns {{ fill: string, text: string, rgb: number[] }} */
export function tileColor(changePct) {
  const dir = direction(changePct);
  let rgb = NEUTRAL;
  if (dir === "up" || dir === "down") {
    const t = Math.min(1, Math.abs(changePct) / FULL_AT);
    rgb = mix(NEUTRAL, dir === "up" ? UP : DOWN, 0.35 + 0.65 * t);
  }
  const white = [255, 255, 255];
  const black = [17, 17, 17];
  const text = contrastRatio(rgb, white) >= contrastRatio(rgb, black) ? "#ffffff" : "#111111";
  return { fill: hex(rgb), text, rgb };
}
