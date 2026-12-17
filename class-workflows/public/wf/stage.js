// 바이브코딩 업무 자동화 프롬프트 — 공통 무대. 사례 파일(def)이 준 “순수 계산”을 받아 재생·되감기·조건 변경·전후 비교를 맡는다.
//   · 조작 기록(acts) + 조건(cond) → 장면 목록(frames)을 매번 처음부터 다시 계산한다. “이전”은 스냅샷을 다시 보여 줄 뿐 조작을 또 실행하지 않는다.
//   · 조건을 바꾸면 사람의 결정(role:'human') 이후 기록을 버린다 → 승인은 다시 받아야 한다.
//   · 움직임: 같은 data-fid 조각이 다른 자리에 그려지면 그 사이를 이어 준다(FLIP). 사례 파일은 움직임을 직접 쓰지 않는다.
//   · 바깥 요청 0. 타이머·리스너는 destroy() 가 모두 거둔다.
import { esc, num } from './kit.js';

/** 조작 기록을 장면 목록으로(순수 · Node 시험과 같이 씀). */
export function replay(def, cond, acts) {
  const c = Object.assign({}, def.cond0, cond);
  let s = def.init(c);
  const frames = [{ s, title: '처음 상태', why: def.hint || '아래 단추로 업무를 발생시켜 보세요.', links: [], act: -1 }];
  acts.forEach((key, i) => {
    if (def.can && !def.can(s, key, c)) return;            // 그 상태에서 할 수 없는 조작은 아무 일도 일으키지 않는다
    const out = def.apply(s, key, c) || [];
    for (const f of out) { frames.push({ s: f.s, title: f.title, why: f.why, links: f.links || [], act: i }); s = f.s; }
  });
  return { frames, cond: c, last: s };
}
/** 시험·화면 공용: 조작을 끝까지 넣은 뒤의 결과 숫자. */
export function runFacts(def, cond, acts) { const r = replay(def, cond, acts); return def.facts(r.last, r.cond); }

const ROLE_WORD = { event: '업무 발생', human: '사람이 결정', test: '어느 때 결과가 달라질까요?', fix: '복구', step: '진행' };

export function mountStage(root, def, opt = {}) {
  const say = opt.say || (() => {});
  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const st = { cond: Object.assign({}, def.cond0), acts: [], pos: 0, playing: false, calm: reduceMQ.matches, mode: 'after', timer: 0, token: 0 };
  let R = replay(def, st.cond, st.acts);
  const idp = 'wfs-' + def.id.toLowerCase();

  root.innerHTML = `
<div class="wf-stage" data-mode="after">
  <div class="wf-st-top">
    <div class="wf-seg" role="group" aria-label="적용 전과 후 바꿔 보기">
      <button type="button" data-mode="before" aria-pressed="false">적용 전 · 손으로</button>
      <button type="button" data-mode="after" aria-pressed="true">적용 후 · 자동화</button>
    </div>
    <label class="wf-calm"><input type="checkbox" id="${idp}-calm"${st.calm ? ' checked' : ''}> 움직임 줄이기</label>
  </div>
  <div class="wf-facts" id="${idp}-facts" aria-label="지금 결과 숫자"></div>
  <div class="wf-quick" id="${idp}-quick"></div>
  <div class="wf-main">
    <div class="wf-left">
      <div class="wf-scene-h"><b id="${idp}-title"></b><span id="${idp}-why"></span></div>
      <div class="wf-canvas" id="${idp}-canvas"><div class="wf-scene" id="${idp}-scene"></div><svg class="wf-links" id="${idp}-links" aria-hidden="true"></svg><div class="wf-lnls" id="${idp}-lnl" aria-hidden="true"></div></div>
      <div class="wf-before" id="${idp}-before" hidden></div>
      <div class="wf-player" role="group" aria-label="장면 넘기기">
        <button type="button" data-p="first" title="처음 장면">⏮<span class="wf-sr">처음 장면</span></button>
        <button type="button" data-p="prev">◀ 이전</button>
        <button type="button" data-p="play" class="pri">▶ 재생</button>
        <button type="button" data-p="next">다음 ▶</button>
        <span class="wf-pos" id="${idp}-pos"></span>
        <button type="button" data-p="again">↻ 다시 보기</button>
        <button type="button" data-p="reset">처음 상태로</button>
      </div>
    </div>
    <button type="button" class="wf-more" data-more aria-expanded="false">다른 경우 눌러 보기 <span aria-hidden="true">▾</span></button>
    <div class="wf-panel">
      <div class="wf-mobp" role="group" aria-label="처음부터"><button type="button" class="wf-btn" data-p="again">↻ 다시 보기</button><button type="button" class="wf-btn" data-p="reset">처음 상태로</button></div>
      <div class="wf-acts" id="${idp}-acts"></div>
      <div class="wf-conds" id="${idp}-conds"></div>
    </div>
  </div>
  <details class="wf-logbox"><summary>실행 기록 보기 <em id="${idp}-logn"></em></summary><div class="wf-tablewrap" role="region" tabindex="0" aria-label="실행 기록"><table class="wk-table wf-log"><thead><tr><th>순번</th><th>가상 시각</th><th>누가</th><th>무엇을</th><th>상태</th></tr></thead><tbody id="${idp}-log"></tbody></table></div></details>
</div>`;
  const $ = (id) => root.querySelector('#' + idp + '-' + id);
  const stage = root.querySelector('.wf-stage'), scene = $('scene'), canvas = $('canvas'), svg = $('links'), lab = $('lnl');
  const cur = () => R.frames[Math.min(st.pos, R.frames.length - 1)];
  const atEnd = () => st.pos >= R.frames.length - 1;

  // ── 조작 단추 ──
  function paintActs() {
    const s = R.frames[R.frames.length - 1].s, c = R.cond, groups = {};
    for (const a of def.actions) (groups[a.role || 'step'] = groups[a.role || 'step'] || []).push(a);
    const order = ['event', 'step', 'human', 'fix', 'test'];
    // 단추 글자: 지금 누를 수 있으면 지금 상태로 계산해 기억해 두고, 흐려진(못 누르는) 단추는 «마지막으로 누를 수 있던 때»의 글자를 보여 준다
    // (12/12 눈 검수 — 승인 뒤 흐린 단추가 «챕터 0개», «출장 ?에 배정»처럼 보이던 것)
    const lastLbl = st.lastLbl || (st.lastLbl = {});
    const btn = (a, big) => { const ok = !def.can || def.can(s, a.key, c); let t = typeof a.label === 'function' ? a.label(s, c) : a.label; if (typeof a.label === 'function') { if (ok) lastLbl[a.key] = t; else if (lastLbl[a.key]) t = lastLbl[a.key]; } return `<button type="button" class="wf-btn${big ? ' big' : ''}${a.tone ? ' t-' + a.tone : ''}" data-act="${esc(a.key)}"${ok ? '' : ' disabled'}>${esc(t)}</button>`; };
    $('quick').innerHTML = `<button type="button" class="wf-btn pri big" data-run="script">▶ 과정 한 번에 보기</button>` + (groups.event || []).map((a) => btn(a, true)).join('') + (groups.human || []).filter((a) => !def.can || def.can(s, a.key, c)).map((a) => btn(a, true)).join('');
    $('acts').innerHTML = order.filter((k) => k !== 'event' && groups[k]).map((k) => `<div class="wf-actg r-${k}"><span class="wf-actg-h">${ROLE_WORD[k]}</span>${groups[k].map((a) => btn(a)).join('')}</div>`).join('');
  }
  function paintConds() {
    if (!def.conds || !def.conds.length) { $('conds').innerHTML = ''; return; }
    $('conds').innerHTML = `<span class="wf-actg-h">조건을 바꿔 보세요</span>` + def.conds.map((d, i) => {
      const id = `${idp}-c${i}`, v = st.cond[d.key];
      if (d.type === 'toggle') return `<label class="wf-cond tg" for="${id}"><input type="checkbox" id="${id}" data-cond="${esc(d.key)}"${v ? ' checked' : ''}> ${esc(d.label)}</label>`;
      if (d.type === 'select') return `<label class="wf-cond" for="${id}"><span>${esc(d.label)}</span><select id="${id}" data-cond="${esc(d.key)}">${d.options.map(([ov, ol]) => `<option value="${esc(ov)}"${String(ov) === String(v) ? ' selected' : ''}>${esc(ol)}</option>`).join('')}</select></label>`;
      return `<label class="wf-cond" for="${id}"><span>${esc(d.label)} <b id="${id}-v">${esc(d.fmt ? d.fmt(v) : num(v) + (d.unit || ''))}</b></span><input type="range" id="${id}" data-cond="${esc(d.key)}" min="${d.min}" max="${d.max}" step="${d.step || 1}" value="${v}"></label>`;
    }).join('') + `<p class="wf-cond-n" id="${idp}-condn" role="status"></p>`;
  }

  // ── 장면 그리기(FLIP) ──
  function rects() { const m = new Map(); scene.querySelectorAll('[data-fid]').forEach((el) => m.set(el.dataset.fid, el.getBoundingClientRect())); return m; }
  // 연결선(12/12 눈 검수 뒤 다시 씀): ① 선은 작업물 «뒤»에 깔려(.wf-links z 0 · 장면 z 1) 상자 위 글자를 지나가지 않는다
  // ② 두 칸의 «가장자리»끼리 잇고 끝 점도 가장자리에 둔다(숫자 위에 점 ✕) ③ 이름표는 글자와 겹치지 않는 자리를 찾아서만 놓고, 없으면 뺀다
  function edgePt(r, tx, ty) {          // 사각형 r 의 중심에서 (tx,ty) 방향으로 나가는 가장자리 점
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return [cx, cy];
    const k = Math.min(dx ? (r.width / 2) / Math.abs(dx) : Infinity, dy ? (r.height / 2) / Math.abs(dy) : Infinity);
    return [cx + dx * k, cy + dy * k];
  }
  function textRects() {                // 장면 안 «글자가 있는» 가장 작은 칸들의 자리(이름표 충돌 검사용)
    const out = [];
    scene.querySelectorAll('*').forEach((el) => {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
      const r = el.getBoundingClientRect(); if (r.width && r.height) out.push(r);
    });
    return out;
  }
  function drawLinks(links) {
    const b = canvas.getBoundingClientRect(); svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`); svg.innerHTML = ''; lab.innerHTML = '';
    if (!links || !links.length) return;
    const busy = textRects(), placed = [];
    const hit = (x, y, w, h) => [...busy, ...placed].some((r) => x < r.right + 3 && x + w > r.left - 3 && y < r.bottom + 2 && y + h > r.top - 2);
    for (const [a, z, label, tone] of links) {
      const A = scene.querySelector(`[data-ln="${CSS.escape(a)}"]`), Z = scene.querySelector(`[data-ln="${CSS.escape(z)}"]`); if (!A || !Z) continue;
      const ra = A.getBoundingClientRect(), rz = Z.getBoundingClientRect();
      if (b.width < 600 && Math.abs((ra.top + ra.height / 2) - (rz.top + rz.height / 2)) > 260) continue;   // 휴대폰에서 세로로 멀리 떨어진 두 칸은 그리지 않는다(상태 칩·글로 이미 보임)
      const [ax, ay] = edgePt(ra, rz.left + rz.width / 2, rz.top + rz.height / 2), [zx, zy] = edgePt(rz, ra.left + ra.width / 2, ra.top + ra.height / 2);
      const x1 = ax - b.left, y1 = ay - b.top, x2 = zx - b.left, y2 = zy - b.top;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.min(40, Math.abs(x2 - x1) / 6), t = esc(tone || 'info');
      svg.insertAdjacentHTML('beforeend', `<path class="t-${t}" d="M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}"/><circle class="t-${t}" cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="4"/>`);
      if (!label) continue;
      const el = document.createElement('span'); el.className = 'wf-lnl t-' + t; el.textContent = label; lab.appendChild(el);
      const w = el.offsetWidth, h = el.offsetHeight; let ok = false;
      for (const q of [0.5, 0.35, 0.65, 0.2, 0.8]) {          // 곡선 위 여러 자리 × 위·아래로 조금씩 — 글자와 안 겹치는 첫 자리
        const px = (1 - q) * (1 - q) * x1 + 2 * (1 - q) * q * mx + q * q * x2, py = (1 - q) * (1 - q) * y1 + 2 * (1 - q) * q * my + q * q * y2;
        for (const dy of [-h - 4, 4, -h - 18, 18]) {
          const x = Math.max(2, Math.min(b.width - w - 2, px - w / 2)), y = Math.max(2, Math.min(b.height - h - 2, py + dy));
          if (!hit(x + b.left, y + b.top, w, h)) { el.style.left = x + 'px'; el.style.top = y + 'px'; placed.push({ left: x + b.left, right: x + b.left + w, top: y + b.top, bottom: y + b.top + h }); ok = true; break; }
        }
        if (ok) break;
      }
      if (!ok) el.remove();                                     // 놓을 자리가 없으면 이름표를 뺀다(글자를 덮느니 없는 편이 낫다)
    }
  }
  // M3(대표 결정 wf5-mobile-v1): 휴대폰에서는 «이번 장면에 바뀐 칸»(새로 생기거나 글자·상태가 바뀐 조각)과 선으로 이어진 칸만 펼치고,
  // 나머지 상자는 위쪽만 보이게 접는다(눌러서 펼침). 첫 장면·PC·움직임 비교 대상이 없을 때는 접지 않는다.
  const MOB = window.matchMedia('(max-width:600px)');
  function foldUnchanged(f) {
    const sig = new Map(); scene.querySelectorAll('[data-fid]').forEach((el) => sig.set(el.dataset.fid, el.className + '|' + el.textContent));
    const prev = st.sig; st.sig = sig; if (!MOB.matches || !prev) return;
    const changed = [...sig].filter(([k, v]) => prev.get(k) !== v).map(([k]) => k); if (!changed.length) return;
    const keep = new Set(); (f.links || []).forEach(([a, z]) => { [a, z].forEach((n) => { const el = scene.querySelector(`[data-ln="${CSS.escape(n)}"]`); if (el) keep.add(el); }); });
    changed.forEach((k) => { const el = scene.querySelector(`[data-fid="${CSS.escape(k)}"]`); if (el) keep.add(el); });
    const units = [...scene.querySelectorAll('.wk-col > *')]; if (!units.length) return;
    units.forEach((u) => { if ([...keep].some((el) => u === el || u.contains(el))) return; u.classList.add('wf-cf'); u.setAttribute('tabindex', '0'); u.setAttribute('role', 'button'); u.setAttribute('aria-expanded', 'false'); u.setAttribute('aria-label', (u.querySelector('h4,b,caption,header') || u).textContent.trim().slice(0, 30) + ' — 이번 장면에서 바뀌지 않음, 눌러서 펼치기'); });
  }
  scene.addEventListener('click', (e) => { const u = e.target.closest('.wf-cf'); if (!u) return; const o = u.classList.toggle('open'); u.setAttribute('aria-expanded', String(o)); tidy(); drawLinks(cur().links); });
  scene.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('wf-cf')) { e.preventDefault(); e.target.click(); } });
  // 겹침 정리(12/12): 시간 눈금이 서로 붙으면 사이사이를 숨기고, 막대에 글자가 안 들어가면 작게 → 그래도 안 되면 숨기고 title 로
  function tidy() {
    // 움직임(FLIP) 도중에 재면 움직이는 줄 때문에 «넘친다»로 착각한다(12/12 휴대폰에서 멀쩡한 표가 카드식으로 바뀌던 것) → 끝난 뒤에 잰다
    const run = scene.getAnimations({ subtree: true }).filter((an) => an.playState === 'running' && an.effect && an.effect.getTiming().iterations !== Infinity);
    if (run.length) { Promise.all(run.map((an) => an.finished.catch(() => {}))).then(() => { tidy(); if (st.mode === 'after') drawLinks(cur().links); }); return; }
    scene.querySelectorAll('.wk-tl-axis, .wk-axis').forEach((ax) => {
      let last = -Infinity; const sp = [...ax.children];
      sp.forEach((e) => { e.style.visibility = ''; });
      let lastEl = null;   // 마지막 눈금(끝값)은 꼭 남기고, 겹치면 «앞에서 보이던» 눈금을 숨긴다
      sp.forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.left >= last + 6) { last = r.right; lastEl = e; } else if (i === sp.length - 1 && lastEl) { lastEl.style.visibility = 'hidden'; last = r.right; lastEl = e; } else e.style.visibility = 'hidden'; });
    });
    if (MOB.matches) scene.querySelectorAll('*').forEach((el) => { if (el.closest('.wk-bar') || !el.childNodes.length) return; if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return; if (parseFloat(getComputedStyle(el).fontSize) < 14) el.style.fontSize = '14px'; });   // P4 휴대폰 글자 최소 14px
    scene.querySelectorAll('.wk-bar').forEach((bar) => {
      const t = bar.querySelector('b'); if (!t) return; t.style.fontSize = ''; t.style.visibility = ''; bar.title = t.textContent;
      if (t.scrollWidth > bar.clientWidth) { t.style.fontSize = '11px'; if (t.scrollWidth > bar.clientWidth) t.style.visibility = 'hidden'; }
    });
    // 좁은 칸의 표가 넘치면: ① 글자·여백을 줄이고 ② 그래도 넘치면 첫 칸 말고는 칸 안에서 줄을 바꾼다
    const split = (td) => { for (const n of td.childNodes) { const t = n.nodeType === 3 ? n.textContent.trim() : ''; if (!t || /\s/.test(t) || [...t].length > 16) continue; const rg = document.createRange(); rg.selectNodeContents(n); if (new Set([...rg.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size > 1) return true; } return false; };
    const tableBad = (tw) => tw.scrollWidth > tw.clientWidth + 2 || [...tw.querySelectorAll('td')].some((td) => (td.offsetWidth < 48 && td.textContent.trim().length > 3) || split(td));
    // 표가 넘치거나 짧은 말이 쪼개지면: ① 글자·여백 줄이기 → ② 그래도면 줄마다 카드(칸 이름: 값)
    scene.querySelectorAll('.wk-tablewrap').forEach((tw) => { tw.classList.remove('tight', 'wrapc', 'stack'); if (!tableBad(tw)) return; tw.classList.add('tight'); if (tableBad(tw)) tw.classList.add('stack'); });
    root.querySelectorAll('.wf-fact b').forEach((v) => { v.style.fontSize = ''; let fs = 25; while (v.scrollWidth > v.parentElement.clientWidth - 18 && fs > 15) { fs -= 1; v.style.fontSize = fs + 'px'; } });
  }
  function paintFacts(f) {
    const facts = def.facts(f.s, R.cond), prev = paintFacts.prev || {};
    $('facts').innerHTML = def.metrics.map(([k, label, unit]) => `<div class="wf-fact${prev[k] !== undefined && prev[k] !== facts[k] ? ' chg' : ''}"><span>${esc(label)}</span><b>${esc(typeof facts[k] === 'number' ? num(facts[k]) : facts[k])}<small>${esc(unit || '')}</small></b></div>`).join('');
    paintFacts.prev = facts;
  }
  function paintLog(f) {
    const L = f.s.log || [];
    $('logn').textContent = L.length ? `${L.length}줄` : '아직 없음';
    $('log').innerHTML = L.map((r) => `<tr><td class="k">${r.n}</td><td>${esc(r.t)}</td><td><span class="wk-chip t-${r.who === '사람' ? 'human' : r.who === 'AI' ? 'ai' : 'info'}">${esc(r.who)}</span></td><td>${esc(r.what)}${r.unit ? ` <small>${esc(r.unit)}</small>` : ''}</td><td>${esc(r.state)}</td></tr>`).join('');
  }
  function paint(animate) {
    const f = cur(), before = animate && !st.calm ? rects() : null;
    scene.innerHTML = def.render(f.s, R.cond); foldUnchanged(f);
    $('title').textContent = f.title; $('why').textContent = f.why || '';
    $('pos').textContent = `장면 ${st.pos + 1} / ${R.frames.length}`;
    paintFacts(f); paintLog(f);
    root.querySelector('[data-p="prev"]').disabled = root.querySelector('[data-p="first"]').disabled = st.pos === 0;
    root.querySelector('[data-p="next"]').disabled = atEnd();
    const pb = root.querySelector('[data-p="play"]'); pb.textContent = st.playing ? '⏸ 일시정지' : '▶ 재생'; pb.disabled = !st.playing && atEnd() && st.acts.length > 0;
    if (before) {
      scene.querySelectorAll('[data-fid]').forEach((el) => {
        const a = before.get(el.dataset.fid), b = el.getBoundingClientRect();
        if (a) { const dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > 2) el.animate([{ transform: `translate(${dx}px,${dy}px)`, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
        else el.animate([{ opacity: 0, transform: 'translateY(-14px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'ease-out' });
      });
      svg.innerHTML = ''; lab.innerHTML = ''; tidy(); const tk = ++st.token; setTimeout(() => { if (tk === st.token) { tidy(); drawLinks(f.links); } }, 660);
    } else { tidy(); drawLinks(f.links); }
    const obs = def.observe(f.s, R.cond), head = (t) => String(t).split(/[,.·—]/)[0].replace(/^[①-⑩]\s*/, '').trim();
    say(head(f.title) && head(f.title) === head(obs) ? obs : `${f.title}. ${obs}`);   // 장면 제목과 설명 첫 마디가 같으면 한 번만 읽는다(같은 숫자 두 번 ✕)
    if (st.mode === 'before') paintBefore();
  }
  function stop() { st.playing = false; clearTimeout(st.timer); }
  function play() {
    if (atEnd()) return; st.playing = true;
    if (st.calm) { st.pos = R.frames.length - 1; st.playing = false; paint(false); paintActs(); return; }
    const tick = () => { if (!st.playing) return; st.pos++; const more = !atEnd(); if (!more) st.playing = false; paint(true); if (more) st.timer = setTimeout(tick, 1500); else paintActs(); };
    paint(false); st.timer = setTimeout(tick, 350);
  }
  function recompute(keepPos) { R = replay(def, st.cond, st.acts); if (!keepPos || st.pos > R.frames.length - 1) st.pos = R.frames.length - 1; }
  function act(key) {
    stop();
    if (!atEnd()) { const a = cur().act; st.acts = st.acts.slice(0, a + 1); recompute(); }   // 되감은 자리에서 새 조작 → 그 뒤 기록은 버린다
    const from = R.frames.length - 1; st.acts.push(key); recompute(); st.pos = Math.min(from, R.frames.length - 1);
    if (R.frames.length - 1 === from) { st.acts.pop(); recompute(); paint(false); paintActs(); return; }
    paintActs(); play();
  }
  function runScript(keys) { stop(); st.acts = []; recompute(); st.pos = 0; st.acts = keys.slice(); R = replay(def, st.cond, st.acts); paint(false); paintActs(); play(); }
  function setCond(key, value) {
    stop(); st.cond[key] = value;
    const cut = st.acts.findIndex((k) => (def.actions.find((a) => a.key === k) || {}).role === 'human');
    const dropped = cut >= 0; if (dropped) st.acts = st.acts.slice(0, cut);
    recompute(); paint(true); paintActs();
    const n = $('condn'); if (n) n.textContent = dropped ? '조건이 바뀌어 다시 계산했어요. 앞서 한 승인·결정은 무효가 되어 다시 받아야 합니다.' : '조건이 바뀌어 다시 계산했어요.';
  }

  // ── 적용 전(손으로) 비교 ──
  function paintBefore() {
    const m = def.manual(R.cond), sum = (a) => a.reduce((t, x) => t + x.n, 0), b = sum(m.before), a = sum(m.after);
    const list = (arr, who) => arr.map((x) => `<li><b>${num(x.n)}번</b><span>${esc(x.what)}</span><i class="wf-ticks" aria-hidden="true">${'<u></u>'.repeat(Math.min(x.n, 24))}</i></li>`).join('') || `<li><span>${who} 개입 없음</span></li>`;
    $('before').innerHTML = `<div class="wf-ba"><section class="b"><h4>적용 전 · 사람이 손으로 <em>${num(b)}번</em></h4><ul>${list(m.before, '사람')}</ul></section><section class="a"><h4>적용 후 · 사람이 하는 일 <em>${num(a)}번</em></h4><ul>${list(m.after, '사람')}</ul></section></div><p class="wf-ba-n">${esc(m.note || '같은 자료·같은 목표를 놓고 사람이 직접 입력·검토·결정한 횟수만 셌습니다. 이 사례에만 해당하는 교육용 가정입니다.')}</p>`;
  }
  function setMode(mode) {
    st.mode = mode; stage.dataset.mode = mode;
    root.querySelectorAll('.wf-seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    $('before').hidden = mode !== 'before'; canvas.hidden = mode === 'before';
    if (mode === 'before') { stop(); paintBefore(); say('적용 전. 사람이 손으로 하는 횟수를 보여 줍니다.'); } else paint(false);
  }

  // ── 이벤트 ──
  const onClick = (e) => {
    const t = e.target.closest('button'); if (!t || !root.contains(t)) return;
    if (t.dataset.act) { if (st.mode === 'before') setMode('after'); act(t.dataset.act); }
    else if (t.dataset.run === 'script') { if (st.mode === 'before') setMode('after'); runScript(def.script); }
    else if (t.dataset.mode) setMode(t.dataset.mode);
    else if (t.dataset.p === 'prev') { stop(); st.pos = Math.max(0, st.pos - 1); paint(true); }
    else if (t.dataset.p === 'next') { stop(); st.pos = Math.min(R.frames.length - 1, st.pos + 1); paint(true); }
    else if (t.dataset.p === 'first') { stop(); st.pos = 0; paint(true); }
    else if (t.dataset.p === 'play') { if (st.playing) { stop(); paint(false); } else if (!st.acts.length && R.frames.length <= 1) { if (st.mode === 'before') setMode('after'); runScript(def.script); } else play(); }
    else if (t.closest('[data-more]')) { const b = t.closest('[data-more]'), open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(open)); stage.classList.toggle('more-open', open); }
    else if (t.dataset.p === 'again') { stop(); st.pos = 0; paint(false); play(); }
    else if (t.dataset.p === 'reset') { stop(); st.cond = Object.assign({}, def.cond0); st.acts = []; paintFacts.prev = null; recompute(); st.pos = 0; paintConds(); paint(false); paintActs(); say('처음 상태로 돌아왔어요.'); }
  };
  const onInput = (e) => {
    const t = e.target; if (t.id === idp + '-calm') { st.calm = t.checked; return; }
    if (!t.dataset || !t.dataset.cond) return;
    const d = def.conds.find((x) => x.key === t.dataset.cond);
    const v = d.type === 'toggle' ? t.checked : d.type === 'select' ? (isNaN(Number(t.value)) || t.value === '' ? t.value : Number(t.value)) : Number(t.value);
    const lab = root.querySelector('#' + CSS.escape(t.id) + '-v'); if (lab) lab.textContent = d.fmt ? d.fmt(v) : num(v) + (d.unit || '');
    if (d.type === 'range' && e.type === 'input') return;      // 끌고 있는 동안은 글자만, 놓으면(change) 다시 계산
    setCond(d.key, v);
  };
  let rt = 0; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { tidy(); if (st.mode === 'after' && !st.playing) drawLinks(cur().links); }, 150); };
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(canvas);   // 무대 폭이 바뀌면(오른쪽 단추·글꼴이 늦게 그려질 때 포함) 눈금·막대 글자·연결선을 다시 정리
  root.addEventListener('click', onClick); root.addEventListener('change', onInput); root.addEventListener('input', onInput); window.addEventListener('resize', onResize);

  paintConds(); paintActs(); paint(false);
  return {
    def,
    run(keys) { stop(); st.acts = keys.slice(); recompute(); paint(false); paintActs(); },
    setCond, setMode,
    facts() { return def.facts(R.frames[R.frames.length - 1].s, R.cond); },
    frames() { return R.frames.length; },
    sample() { return R.cond; },
    destroy() { stop(); st.token++; root.removeEventListener('click', onClick); root.removeEventListener('change', onInput); root.removeEventListener('input', onInput); window.removeEventListener('resize', onResize); root.innerHTML = ''; },
  };
}
