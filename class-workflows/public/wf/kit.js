// 바이브코딩 업무 자동화 프롬프트 — 그림 부품(kit). 사례 파일(demos/w-NNN.js)이 장면 HTML 을 만들 때 쓴다.
//   · 전부 “글 → HTML 문자열” 순수 함수. DOM 을 건드리지 않으므로 Node 시험에서도 그대로 돈다.
//   · 자료 글자는 반드시 esc 를 거친다. 옮겨 다니는 조각에는 fid(같은 fid 가 다른 자리에 그려지면 무대가 그 사이를 움직여 준다).
//   · tone: ok(완료) · wait(대기) · stop(보류·멈춤) · bad(실패·반려) · ai(AI 제안) · human(사람) · info(안내) · dim(제외)
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const at = (o) => Object.entries(o).filter(([, v]) => v != null && v !== false && v !== '').map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
const cls = (...a) => a.filter(Boolean).join(' ');
const TONE_WORD = { ok: '완료', wait: '대기', stop: '보류', bad: '실패', ai: 'AI 제안', human: '사람 확인', info: '', dim: '제외' };

// ── 상태 전이 도우미 ───────────────────────────────────────────────
/** 상태를 복사해 고친 새 상태를 돌려준다(원본 불변). */
export function step(s, fn) { const n = structuredClone(s); fn(n); return n; }
/** 가상 시각(분)을 “09:05” 꼴로. */
export const hm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.round(min) % 60).padStart(2, '0')}`;
export const won = (n) => (n == null ? '미정' : Number(n).toLocaleString('ko-KR') + '원');
export const num = (n) => Number(n).toLocaleString('ko-KR');
/** 실행 기록 한 줄. who: '프로그램' | 'AI' | '사람' · state: 처리 결과 낱말. s.clock(분)이 있으면 1분씩 흐른다. */
export function log(s, who, what, state = '완료', unit = '') {
  if (!s.log) s.log = [];
  if (typeof s.clock !== 'number') s.clock = 9 * 60;
  s.clock += 1;
  s.log.push({ n: s.log.length + 1, t: hm(s.clock), who, what, state, unit });
  return s;
}
/** 장면 한 개. apply() 는 이것들의 배열을 돌려준다. */
// 단계 번호는 작아서 잘 안 보이는 동그라미 숫자 대신 «1.»처럼 적는다
const plainNo = (x) => (typeof x === 'string' ? x.replace(/[①-⑨]\s*/g, (c) => `${c.charCodeAt(0) - 0x245f}. `) : x);
export const frame = (s, title, why, links) => ({ s, title: plainNo(title), why: plainNo(why), links: links || [] });

// ── 공통 조각 ─────────────────────────────────────────────────────
export const chip = (text, tone = 'info') => `<span class="wk-chip t-${tone}">${esc(text)}</span>`;
export const note = (text, tone = 'info') => `<p class="wk-note t-${tone}">${esc(text)}</p>`;
export const cols = (...parts) => `<div class="wk-cols n${parts.length}">${parts.map((p) => `<div class="wk-col">${p}</div>`).join('')}</div>`;
export const rowsOf = (...parts) => `<div class="wk-stackv">${parts.join('')}</div>`;
export const arrow = (label = '') => `<div class="wk-arrow" aria-hidden="true"><span>${esc(label)}</span></div>`;
/** 이름표가 붙은 통(접수함·중복함·명단·보낸함…). count 를 주면 오른쪽에 건수. */
export function tray(title, inner, o = {}) {
  return `<section class="${cls('wk-tray', o.tone && 't-' + o.tone, o.wide && 'wide')}"${at({ 'data-ln': o.id })}><h4>${esc(title)}${o.count != null ? `<em>${esc(o.count)}${esc(o.unit || '건')}</em>` : ''}</h4><div class="${cls('wk-tray-b', o.grid && 'grid', o.row && 'row')}">${inner || `<span class="wk-empty">${esc(o.empty || '비어 있음')}</span>`}</div></section>`;
}
/** 서류 한 장(신청서·요청서·증빙…). lines: [[이름, 값, 'miss'|'hit'|'old'?]] */
export function doc(o) {
  const lines = (o.lines || []).map(([k, v, f]) => `<div class="${cls('wk-ln', f && 'f-' + f)}"><span>${esc(k)}</span><b>${v == null || v === '' ? '<i>비어 있음</i>' : esc(v)}</b></div>`).join('');
  return `<article class="${cls('wk-doc', o.tone && 't-' + o.tone, o.small && 'small')}"${at({ 'data-fid': o.fid, 'data-ln': o.ln || o.fid })}><header><b>${esc(o.title)}</b>${o.tag ? chip(o.tag, o.tone || 'info') : ''}</header>${lines}${o.foot ? `<footer>${esc(o.foot)}</footer>` : ''}</article>`;
}
/** 작은 표찰(번호표·좌석·상자·파일 조각). */
export function tag(o) {
  return `<span class="${cls('wk-tag', o.tone && 't-' + o.tone, o.big && 'big')}"${at({ 'data-fid': o.fid, 'data-ln': o.ln || o.fid, title: o.hint })}><b>${esc(o.text)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>`;
}
/** 봉투(가상 안내·발송물). */
export function env(o) {
  return `<span class="${cls('wk-env', o.tone && 't-' + o.tone)}"${at({ 'data-fid': o.fid, 'data-ln': o.ln || o.fid })}><i aria-hidden="true"></i><b>${esc(o.to)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>`;
}
/** 표(명단·대장·견적 행…). rows: [{fid, cells:[…], tone, note}] */
export function table(o) {
  const head = `<tr>${o.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr>`;
  const body = (o.rows || []).map((r) => `<tr class="${cls(r.tone && 't-' + r.tone)}"${at({ 'data-fid': r.fid, 'data-ln': r.ln || r.fid })}>${r.cells.map((c, i) => `<td${i === 0 ? ' class="k"' : ''} data-th="${esc(o.cols[i] || '')}">${typeof c === 'object' && c ? c.html : esc(c)}</td>`).join('')}</tr>`).join('');
  const empty = (o.rows || []).length ? '' : `<tr><td colspan="${o.cols.length}" class="wk-empty">${esc(o.empty || '아직 행이 없음')}</td></tr>`;
  return `<div class="wk-tablewrap" role="region" tabindex="0" aria-label="${esc(o.cap || '표')}"${at({ 'data-ln': o.id })}><table class="wk-table"><caption>${esc(o.cap || '')}</caption><thead>${head}</thead><tbody>${body}${empty}</tbody>${o.foot ? `<tfoot><tr>${o.foot.map((c) => `<td>${esc(c)}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}
/** 셀 안에 칩을 넣을 때: cells: [h(chip('승인','ok'))] */
export const h = (html) => ({ html });
/** 사람 확인 관문. state: wait | ok | no | off */
export function gate(o) {
  const word = { wait: '승인 대기 — 여기서 멈춤', ok: '승인됨', no: '반려됨 — 바깥으로 나간 것 0건', off: '아직 차례 아님' }[o.state] || '';
  return `<div class="wk-gate s-${esc(o.state)}"${at({ 'data-ln': o.id || 'gate' })}><span class="wk-gate-ic" aria-hidden="true"></span><div><b>${esc(o.who || '담당자')} 확인</b><span>${esc(o.label || word)}</span></div></div>`;
}
/** 시간선(분 단위). rows: [{label, bars:[{fid, from, to, text, tone, dashed}]}] */
export function timeline(o) {
  const span = o.end - o.start, pct = (m) => ((m - o.start) / span * 100).toFixed(3) + '%';
  const ticks = []; for (let m = o.start; m <= o.end; m += o.tick || 60) ticks.push(`<span style="left:${pct(m)}">${esc(o.fmt ? o.fmt(m) : hm(m))}</span>`);
  const rows = o.rows.map((r) => `<div class="wk-tl-row"><span class="wk-tl-lb">${esc(r.label)}</span><div class="wk-tl-track">${r.bars.map((b) => `<span class="${cls('wk-bar', b.tone && 't-' + b.tone, b.dashed && 'dashed')}"${at({ 'data-fid': b.fid, 'data-ln': b.ln || b.fid })} style="left:${pct(Math.max(o.start, b.from))};width:${((Math.min(o.end, b.to) - Math.max(o.start, b.from)) / span * 100).toFixed(3)}%"><b>${esc(b.text)}</b></span>`).join('')}</div></div>`).join('');
  return `<div class="wk-tl" role="img" aria-label="${esc(o.cap || '시간선')}"><div class="wk-tl-axis" aria-hidden="true">${ticks.join('')}</div>${rows}</div>`;
}
/** 수량 막대(재고·예산·정원·잔량). */
export function meter(o) {
  const p = Math.max(0, Math.min(100, o.max ? o.value / o.max * 100 : 0));
  const mp = o.mark != null ? Math.max(0, Math.min(100, o.mark / o.max * 100)) : 0;
  return `<div class="${cls('wk-meter', o.tone && 't-' + o.tone, o.mark != null && o.markText && 'has-mark')}"${at({ 'data-ln': o.id })}><div class="wk-meter-h"><span>${esc(o.label)}</span><b>${esc(o.text != null ? o.text : `${num(o.value)}${o.unit || ''} / ${num(o.max)}${o.unit || ''}`)}</b></div><div class="wk-meter-t"><i style="width:${p.toFixed(1)}%"></i>${o.mark != null ? `<u style="left:${mp.toFixed(1)}%"${mp > 80 ? ' data-edge="r"' : mp < 20 ? ' data-edge="l"' : ''}><s>${esc(o.markText || '')}</s></u>` : ''}</div></div>`;
}
/** 말풍선(문의·대화). who: 'cust' | 'staff' | 'ai' */
export function bubble(o) {
  return `<div class="${cls('wk-bub', 'w-' + (o.who || 'cust'), o.tone && 't-' + o.tone)}"${at({ 'data-fid': o.fid, 'data-ln': o.ln || o.fid })}><small>${esc(o.name || '')}</small><p>${o.html || esc(o.text)}</p></div>`;
}
/** 원문 글에서 낱말을 강조한다. marks: [{text, fid, tone}] — 강조 조각에 data-ln 이 붙어 선을 이을 수 있다. */
export function mark(text, marks = []) {
  let out = esc(text);
  for (const m of marks) { const t = esc(m.text); out = out.replace(t, `<mark class="t-${esc(m.tone || 'ai')}${[...m.text].length <= 14 ? ' nb' : ''}"${at({ 'data-ln': m.fid })}>${t}</mark>`); }
  return out;
}
/** 파일 한 개(버전 표시). */
export function file(o) {
  return `<span class="${cls('wk-file', o.tone && 't-' + o.tone)}"${at({ 'data-fid': o.fid, 'data-ln': o.ln || o.fid })}><i aria-hidden="true"></i><b>${esc(o.name)}</b><small>${esc(o.meta || '')}</small>${o.tag ? chip(o.tag, o.tone || 'info') : ''}</span>`;
}
/** 계산서·견적서 한 장. rows: [[이름, 값, 'hit'?]] */
export function sheet(o) {
  return `<article class="${cls('wk-sheet', o.tone && 't-' + o.tone)}"${at({ 'data-fid': o.fid, 'data-ln': o.ln || o.fid })}><header><b>${esc(o.title)}</b>${o.tag ? chip(o.tag, o.tone || 'info') : ''}</header>${(o.rows || []).map(([k, v, f]) => `<div class="${cls('wk-ln', f && 'f-' + f)}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}${o.total != null ? `<div class="wk-total"><span>${esc(o.totalLabel || '합계')}</span><b>${esc(o.total)}</b></div>` : ''}</article>`;
}
/** AI 가 한 일은 항상 “가상 분석” 띠를 두른다. */
export const aiBox = (title, inner) => `<section class="wk-ai"${at({ 'data-ln': 'ai' })}><h4><span>AI · 가상 분석</span>${esc(title)}</h4>${inner}</section>`;
/** 가상 시계. */
export const clock = (text, sub) => `<div class="wk-clock" data-ln="clock"><i aria-hidden="true"></i><b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
/** 큰 숫자 한 칸(장면 안 강조 수치). */
export const big = (label, value, tone) => `<div class="${cls('wk-big', tone && 't-' + tone)}"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
export { TONE_WORD };
