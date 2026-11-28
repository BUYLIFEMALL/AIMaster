// 트리맵 배치(squarified) — 값이 큰 칸부터, 칸이 정사각형에 가깝게 놓는다.
// 입력: items [{ id, value }], rect { x, y, w, h } → 출력 [{ id, value, x, y, w, h }]
// 값이 0 이하이거나 숫자가 아닌 항목은 그릴 수 없으므로 뺀다(빈 데이터 상태는 화면에서 따로 처리).

/** 한 줄(row)에 놓았을 때 가장 길쭉한 칸의 가로세로 비율(클수록 나쁨) */
function worstRatio(areas, side) {
  if (!areas.length) return Infinity;
  const sum = areas.reduce((a, b) => a + b, 0);
  const max = Math.max(...areas);
  const min = Math.min(...areas);
  const s2 = side * side;
  return Math.max((s2 * max) / (sum * sum), (sum * sum) / (s2 * min));
}

/** 줄 하나를 rect의 짧은 변을 따라 놓고, 남은 rect를 돌려준다 */
function placeRow(row, rect, out) {
  const sum = row.reduce((a, r) => a + r.area, 0);
  if (rect.w >= rect.h) {
    // 왼쪽에 세로 기둥으로
    const colW = rect.h > 0 ? sum / rect.h : 0;
    let y = rect.y;
    for (const r of row) {
      const h = colW > 0 ? r.area / colW : 0;
      out.push({ id: r.id, value: r.value, x: rect.x, y, w: colW, h });
      y += h;
    }
    return { x: rect.x + colW, y: rect.y, w: Math.max(0, rect.w - colW), h: rect.h };
  }
  // 위쪽에 가로 줄로
  const rowH = rect.w > 0 ? sum / rect.w : 0;
  let x = rect.x;
  for (const r of row) {
    const w = rowH > 0 ? r.area / rowH : 0;
    out.push({ id: r.id, value: r.value, x, y: rect.y, w, h: rowH });
    x += w;
  }
  return { x: rect.x, y: rect.y + rowH, w: rect.w, h: Math.max(0, rect.h - rowH) };
}

/**
 * @param {{id: string, value: number}[]} items
 * @param {{x: number, y: number, w: number, h: number}} rect
 * @returns {{id: string, value: number, x: number, y: number, w: number, h: number}[]}
 */
export function squarify(items, rect) {
  const valid = (items ?? []).filter((it) => Number.isFinite(it?.value) && it.value > 0);
  if (!valid.length || !(rect?.w > 0) || !(rect?.h > 0)) return [];
  const total = valid.reduce((a, it) => a + it.value, 0);
  const scale = (rect.w * rect.h) / total;
  const queue = valid
    .map((it) => ({ id: it.id, value: it.value, area: it.value * scale }))
    .sort((a, b) => b.area - a.area || String(a.id).localeCompare(String(b.id)));

  const out = [];
  let free = { ...rect };
  let row = [];
  while (queue.length) {
    const next = queue[0];
    const side = Math.min(free.w, free.h);
    const cur = row.map((r) => r.area);
    if (!row.length || worstRatio([...cur, next.area], side) <= worstRatio(cur, side)) {
      row.push(queue.shift());
    } else {
      free = placeRow(row, free, out);
      row = [];
    }
  }
  if (row.length) placeRow(row, free, out);
  return out;
}
