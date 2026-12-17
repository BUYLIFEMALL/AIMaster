// 🔥 많이 쓰는 순위 — 화면 글자 만들기(한 곳에서만). 빌드(build.mjs, 검색 노출용 정적 글자)와 페이지(previews.js, 최신으로 바꿈)가 함께 씀.
//   데이터: 서버가 6시간마다 쓰는 공개 문서 motion_rank (functions/rank.js publish 결과를 payload 글자로)
//   대표 결정(2026-09-25): 최근 7일 · 7일 복사 30번 미만이면 «처음이라면 이것부터» 추천 5개(가짜 순위 금지) · «참고용» 표기
export const STARTER = ['B01', 'T16', 'I01', 'T03', 'B18'];
export const MIN_TOTAL = 30;
const KOFF = 9 * 3600 * 1000;

// 파이어스토어 REST 문서 → 순위 데이터(못 읽으면 null)
export function parseRankDoc(j) {
  try {
    const s = j && j.fields && j.fields.payload && j.fields.payload.stringValue;
    if (!s) return null;
    const d = JSON.parse(s);
    return d && Array.isArray(d.top) ? d : null;
  } catch (e) { return null; }
}

function whenLabel(ms) {
  if (!ms) return '';
  const d = new Date(ms + KOFF);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${d.getUTCHours()}시 기준`;
}

// names: { 코드: 카드 이름 } — 페이지에 없는 코드는 뺀다 · starter: 추천 목록(편집 효과 사전 /edit/ 은 자기 목록을 넘김 — 안 주면 모션 5개)
export function rankModel(data, names, starter = STARTER) {
  const known = (c) => Object.prototype.hasOwnProperty.call(names, c);
  if (data && data.total7 >= MIN_TOTAL) {
    const items = data.top.filter((x) => known(x.c)).map((x) => ({ code: x.c, name: names[x.c], n: x.n, d: x.d }));
    if (items.length) {
      const max = items[0].n || 1;
      items.forEach((it) => { it.w = Math.max(8, Math.round((it.n / max) * 100)); });
      return { mode: 'rank', items, when: whenLabel(data.updatedAt) };
    }
  }
  return { mode: 'starter', items: starter.filter(known).map((c) => ({ code: c, name: names[c] })), when: '' };
}

function delta(d) {
  if (d === 'new') return '<span class="rk-d new">NEW</span>';
  if (typeof d !== 'number') return '';
  if (d > 0) return `<span class="rk-d up" title="지난주보다 ${d}계단 올라감">▲${d}</span>`;
  if (d < 0) return `<span class="rk-d down" title="지난주보다 ${-d}계단 내려감">▼${-d}</span>`;
  return '<span class="rk-d same" title="지난주와 같음">–</span>';
}

// esc: 글자 안전 처리 함수(빌드·페이지가 각자 넘김) → { strip, rail }
export function rankHtml(m, esc) {
  const rankMode = m.mode === 'rank';
  const a = (it, inner) => `<a href="#${esc(it.code)}" data-jump="${esc(it.code)}">${inner}</a>`;
  const stripItems = m.items.map((it, i) => `<li>${a(it, rankMode ? `<b>${i + 1}</b> ${esc(it.name)} ${delta(it.d)}` : `${esc(it.name)}`)}</li>`).join('');
  const strip = `<span class="rk-lab">${rankMode ? '🔥 많이 쓰는' : '✨ 처음이라면 이것부터'}</span>`
    + `<ol class="rk-chips">${stripItems}</ol>`
    + `<span class="rk-when">${rankMode ? `최근 7일 · 6시간마다 갱신${m.when ? ' · ' + esc(m.when) : ''} · 참고용` : '추천 · 복사가 30번 모이면 «많이 쓰는 순위»로 바뀌어요'}</span>`;
  const railItems = m.items.map((it, i) => `<li>${a(it, rankMode
    ? `<i>${i + 1}</i><span class="rk-n">${esc(it.name)}</span><span class="rk-c">${it.n}회 ${delta(it.d)}</span><span class="rk-bar"><em style="width:${it.w}%"></em></span>`
    : `<i>✓</i><span class="rk-n">${esc(it.name)}</span><span class="rk-code">${esc(it.code)}</span>`)}</li>`).join('');
  const rail = `<div class="rank-box ${rankMode ? 'is-rank' : 'is-starter'}">`
    + `<h2 class="rk-h">${rankMode ? '🔥 많이 쓰는 TOP 10' : '✨ 처음이라면 이것부터'}</h2>`
    + `<p class="rk-sub">${rankMode ? `최근 7일 · 6시간마다 갱신${m.when ? '<br>' + esc(m.when) : ''} · 참고용` : `추천 ${m.items.length}가지예요. 복사가 30번 모이면 «많이 쓰는 순위»로 바뀌어요.`}</p>`
    + `<ol class="rk-list">${railItems}</ol>`
    + (rankMode ? '<p class="rk-note">같은 사람이 하루에 여러 번 복사해도 1번으로 세요. 칸에 적은 내용은 모으지 않아요.</p>' : '')
    + `</div>`;
  return { strip, rail };
}
