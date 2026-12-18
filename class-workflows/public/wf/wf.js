// 바이브코딩 업무 자동화 프롬프트 — 페이지 동작(목록·상세 공용).
//   · 검색·거르기·프롬프트·체험 = 브라우저 안에서만. 서버로 가는 것은 두 가지뿐: ① 본인이 확인하고 누른 AI 분석 요청 ② 본인이 확인하고 누른 문의.
//   · 같은 탭 기억(sessionStorage): 거르기 조건·스크롤·AI 결과·담은 사례. 탭을 닫으면 사라진다. 주소·통계에는 원문을 싣지 않는다.
import { search, broadOf, sensitive, compose, activeOf, conflicts, combine, monthlyMinutes } from './search.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getPage = () => document.body.dataset.page;
const getAssets = () => document.body.dataset.assets || '/wf/';
const ASSETS = getAssets();
let pageAbort = null;
const mem = { get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { sessionStorage.removeItem(k); } catch (e) {} } };
const rid = () => 'wf' + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(36).slice(2, 12));
const href = (id) => `/${id.toLowerCase()}`;

// ── 복사 · 전체 보기 · MD 저장 (공용) ─────────────────────────────────
async function copyText(text, msg) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    try { const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) { ok = false; }
  }
  if (msg) msg.textContent = ok ? '복사했습니다.' : '자동 복사가 막혀 있어요. 글을 길게 눌러 직접 복사해 주세요.';
  return ok;
}
document.addEventListener('click', async (e) => {
  const c = e.target.closest('[data-copy]');
  if (c) { const pre = document.getElementById(c.dataset.copy), msg = $('.wf-msg', c.parentElement); const ok = await copyText(pre.textContent, msg); if (!ok) { pre.classList.add('open'); const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); pre.focus(); } return; }
  const o = e.target.closest('[data-open]');
  if (o) { const pre = document.getElementById(o.dataset.open), on = pre.classList.toggle('open'); o.textContent = on ? '접기' : '전체 보기'; return; }
  const m = e.target.closest('[data-md]');
  if (m) { const text = document.getElementById(m.dataset.md).textContent, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' })); a.download = m.dataset.name + '.md'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); const msg = $('.wf-msg', m.parentElement); if (msg) msg.textContent = '파일로 저장했습니다.'; }
});

// ── 통합 프롬프트에 담기(같은 탭) ───────────────────────────────────────
const cart = { ids: () => mem.get('wf_cart', []), set(a) { mem.set('wf_cart', a.slice(0, 8)); paintCart(); } };
function paintCart() {
  const box = $('#wf-cart'); if (!box) return; const ids = cart.ids();
  box.hidden = !ids.length; if (!ids.length) return;
  box.innerHTML = `<span>담은 사례 ${ids.length}개 (${ids.map(esc).join(' → ')})</span><a class="wf-btn" href="/#wf-result">순서 보고 통합 프롬프트 만들기</a><button type="button" class="wf-btn" id="wf-cart-clear">비우기</button>`;
}
document.addEventListener('click', (e) => { if (e.target.id === 'wf-cart-clear') cart.set([]); });

// ── 문의(강의·컨설팅) ────────────────────────────────────────────────
function initInquiry(caseOf) {
  const dlg = $('#wf-inq'); if (!dlg) return;
  const live = document.body.dataset.inqmode === 'live', F = (id) => document.getElementById(id);
  const st = { type: 'consulting', requestId: null, sentHash: null, busy: false, opener: null };
  const show = (name) => { for (const n of ['edit', 'confirm', 'done']) F('wf-inq-' + n).hidden = n !== name; };
  function setType(t) {
    st.type = t; $$('[data-itype]', dlg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.itype === t)));
    $$('[data-only]', dlg).forEach((el) => { el.hidden = el.dataset.only !== t; });
    F('wf-inq-h').textContent = t === 'lecture' ? '강의 문의' : '컨설팅 문의';
  }
  function methodLabel() { const m = F('iq-method').value; F('iq-value-l').textContent = m === 'email' ? '회신받을 이메일' : '회신받을 전화번호'; F('iq-value').inputMode = m === 'email' ? 'email' : 'tel'; }
  function payload() {
    const v = (id) => F(id).value.trim(), p = { source: 'workflow-dictionary', type: st.type, contact: { name: v('iq-name'), method: F('iq-method').value, value: v('iq-value') }, message: v('iq-msg'), website: F('iq-web').value };
    if (v('iq-org')) p.organization = v('iq-org');
    if (st.type === 'lecture') { const l = {}; if (v('iq-date')) l.date = v('iq-date'); if (v('iq-aud')) l.audience = v('iq-aud'); if (F('iq-format').value) l.format = F('iq-format').value; p.lecture = l; }      // 유형을 바꾸면 숨은 칸은 보내지 않는다
    else { const g = {}; if (v('iq-scope')) g.scope = v('iq-scope'); if (v('iq-tools')) g.tools = v('iq-tools'); p.consulting = g; }
    const c = caseOf && caseOf(); if (c && F('iq-case').checked) p.caseIds = [c.id];
    return p;
  }
  function check(p) {
    if (!p.contact.name) return ['담당자 호칭을 적어 주세요.', 'iq-name'];
    if (p.contact.method === 'email' && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(p.contact.value)) return ['이메일 주소를 다시 확인해 주세요. 예: name@example.com', 'iq-value'];
    if (p.contact.method === 'phone' && !(/^[0-9+\-() ]{8,20}$/.test(p.contact.value) && p.contact.value.replace(/\D/g, '').length >= 8)) return ['전화번호를 다시 확인해 주세요. 숫자와 - 만 적어 주세요.', 'iq-value'];
    if (!p.message) return ['문의 내용을 적어 주세요.', 'iq-msg'];
    return null;
  }
  function open(type, opener) {
    st.opener = opener; setType(type); methodLabel(); show('edit'); F('iq-err').textContent = ''; F('iq-status').textContent = '';
    const c = caseOf && caseOf(), row = F('iq-case-row'); row.hidden = !c; if (c) { F('iq-case-l').textContent = `보고 있던 사례 번호 ${c.id}(${c.title})를 함께 보내기`; F('iq-case').checked = false; }
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); F('iq-name').focus();
  }
  function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); if (st.opener) st.opener.focus(); }
  document.addEventListener('click', (e) => { const b = e.target.closest('button[data-inq]'); if (b) open(b.dataset.inq, b); });
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return close();
    const t = e.target.closest('[data-itype]'); if (t) return setType(t.dataset.itype);
    if (e.target.id === 'iq-back') { show('edit'); F('iq-name').focus(); }
    if (e.target.id === 'iq-next') {
      const p = payload(), bad = check(p); F('iq-err').textContent = bad ? bad[0] : ''; if (bad) return F(bad[1]).focus();
      const rows = [['받는 곳', 'AIMaster (BUYLIFE)'], ['유형', st.type === 'lecture' ? '강의 문의' : '컨설팅 문의'], ['호칭', p.contact.name], ['회신처', (p.contact.method === 'email' ? '이메일 ' : '전화 ') + p.contact.value]];
      if (p.organization) rows.push(['기관', p.organization]);
      if (p.lecture) { if (p.lecture.date) rows.push(['희망 일정', p.lecture.date]); if (p.lecture.audience) rows.push(['대상', p.lecture.audience]); if (p.lecture.format) rows.push(['방식', { onsite: '출강', online: '온라인', undecided: '미정' }[p.lecture.format]]); }
      if (p.consulting) { if (p.consulting.scope) rows.push(['업무 범위', p.consulting.scope]); if (p.consulting.tools) rows.push(['지금 쓰는 도구', p.consulting.tools]); }
      rows.push(['문의 내용', p.message], ['함께 보내는 사례', p.caseIds ? p.caseIds.join(', ') : '없음']);
      F('iq-sum').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      F('iq-agree').checked = false; F('iq-err2').textContent = ''; show('confirm'); F('iq-agree').focus();
    }
  });
  F('iq-method').addEventListener('change', methodLabel);
  F('wf-inq-form').addEventListener('submit', async (e) => {
    e.preventDefault(); if (st.busy || F('wf-inq-confirm').hidden) return;
    if (!F('iq-agree').checked) { F('iq-err2').textContent = '동의에 체크해야 보낼 수 있습니다.'; return F('iq-agree').focus(); }
    const p = payload(), body = JSON.stringify(p);
    if (!st.requestId || st.sentHash !== body) { st.requestId = rid(); st.sentHash = body; }      // 같은 내용 다시 누르기·네트워크 재시도는 같은 요청 번호 → 접수 1건
    p.requestId = st.requestId; p.privacy = { accepted: true, noticeVersion: 'wf-inq-v1' };
    st.busy = true; F('iq-send').disabled = true; F('iq-err2').textContent = ''; F('iq-status').textContent = '보내는 중입니다…';
    try {
      if (!live) throw Object.assign(new Error('practice'), { practice: true });
      const r = await fetch('/api/wf-inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p), signal: AbortSignal.timeout(45000) });
      const j = await r.json().catch(() => ({}));
      if ((r.status === 201 || r.status === 200) && j.receipt) { F('iq-receipt').textContent = j.receipt; show('done'); F('iq-status').textContent = ''; F('iq-done-h').focus(); st.requestId = null; }
      else F('iq-err2').textContent = j.message || (r.status === 429 ? '잠시 요청이 많습니다. 조금 뒤에 다시 눌러 주세요.' : '접수하지 못했습니다. 잠시 뒤 다시 눌러 주세요. 입력한 내용은 그대로 있습니다.');
    } catch (err) {
      F('iq-err2').textContent = err.practice ? '지금은 문의 접수를 준비하고 있습니다. 저장·전송된 것은 없습니다.' : '연결이 끊겨 접수됐는지 확인하지 못했습니다. “문의 보내기”를 다시 누르면 같은 문의로 확인합니다(두 번 접수되지 않습니다).';
    } finally { st.busy = false; F('iq-send').disabled = false; if (!F('wf-inq-done').hidden) F('iq-status').textContent = ''; else if (F('iq-status').textContent === '보내는 중입니다…') F('iq-status').textContent = ''; }
  });
}

// ════════════════════════════════════════════════════════════════════
// 목록
// ════════════════════════════════════════════════════════════════════
async function initList(sig) {
  const idxEl = $('#wf-index'); if (!idxEl) return;
  const D = JSON.parse(idxEl.textContent), rows = D.items, byId = Object.fromEntries(rows.map((r) => [r.id, r])), pats = Object.fromEntries(D.patterns.map((p) => [p.key, p]));
  const grid = $('#wf-grid'), PAGE = 12;
  const st = Object.assign({ q: '', qt: '', cat: 0, tag: '', shown: PAGE, prob: '', mode: '' }, mem.get('wf_list', {}));   // q = 실제로 찾는 말 · qt = 칸에 적은 문장(긴 문장이면 q 는 그 속 낱말)
  let stills = null, stillsP = null;
  const loadStills = () => stillsP || (stillsP = fetch(ASSETS + 'stills.json').then((r) => r.json()).then((j) => { stills = j; }).catch(() => { stills = {}; }));
  const cardOf = (r, why) => `<a class="wf-item" href="${href(r.id)}" data-id="${r.id}">${stills && stills[r.id] ? stills[r.id] : ''}<span class="cb"><span class="ttl">${esc(r.title)}</span><span class="one">${esc(r.problem)}</span><span class="tags"><i>${esc(r.id)}</i><i>${esc(r.category || '')}</i><i class="${r.usesAI ? 'ai' : 'rule'}">${r.usesAI ? 'AI 보조' : '규칙으로 처리'}</i></span>${why ? `<span class="why">${esc(why)}</span>` : ''}<span class="go">직접 체험 →</span></span></a>`;
  const baked = new Map($$('.wf-item', grid).map((a) => [a.dataset.id, a.outerHTML]));

  function results() {
    const f = { categoryNo: st.cat || undefined, tag: st.tag || undefined };
    if (st.prob) { const p = D.problems.find((x) => x.key === st.prob); if (p) return p.ids.map((id, i) => ({ id, why: i === 0 ? '먼저 볼 사례' : '이어서 볼 사례' })); }
    return search(rows, st.q, f).filter((x) => byId[x.id].ready && (!st.mode || !!byId[x.id].usesAI === (st.mode === 'ai')));
  }
  async function paint(focus) {
    const res = results(), filtered = !!(st.q || st.cat || st.tag || st.prob || st.mode), list = res.slice(0, st.shown);
    if (list.some((x) => !baked.has(x.id) || filtered)) await loadStills();
    grid.innerHTML = list.map((x) => (!filtered && baked.has(x.id) ? baked.get(x.id) : cardOf(byId[x.id], filtered ? x.why : ''))).join('');
    $('#wf-empty').hidden = res.length > 0; $('#wf-more').hidden = res.length <= st.shown;
    $('#wf-count').textContent = st.prob ? `이 고민에 이어지는 사례 ${res.length}개` : filtered ? `일반 검색 결과 ${res.length}개` : `전체 ${res.length}개`;
    const conds = []; if (st.prob) conds.push(['prob', D.problems.find((p) => p.key === st.prob).short]); if (st.mode) conds.push(['mode', st.mode === 'ai' ? 'AI 보조' : '규칙으로 처리']); if (st.q) { const w = st.qt || st.q; conds.push(['q', `“${w.length > 22 ? w.slice(0, 22) + '…' : w}”`]); } if (st.cat) conds.push(['cat', D.cats[st.cat - 1]]); if (st.tag) conds.push(['tag', pats[st.tag].name]);
    $('#wf-conds').innerHTML = conds.map(([k, v]) => `<button type="button" class="wf-chipbtn" data-drop="${k}" aria-label="${esc(v)} 조건 지우기">${esc(v)} ✕</button>`).join('');
    // 조건이 생기거나 바뀌면 지우기 단추를 처음부터 다시 통통(같은 조건이면 그대로 둠)
    const rb = $('#wf-reset'), sig = JSON.stringify([st.q, st.cat, st.tag, st.prob]);
    rb.hidden = !filtered;
    if (!filtered) rb.classList.remove('nudge');
    else if (rb.dataset.sig !== sig) { rb.classList.remove('nudge'); void rb.offsetWidth; rb.classList.add('nudge'); }
    rb.dataset.sig = filtered ? sig : '';
    $$('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.cat) === st.cat)));
    $$('[data-tag]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tag === st.tag)));
    $$('[data-prob]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.prob === st.prob)));
    $$('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === st.mode)));
    const nOn = [st.cat, st.tag, st.prob, st.mode].filter(Boolean).length; $('#wf-flt-n').textContent = nOn ? ` · ${nOn}` : '';
    if (st.tag) { const d = $('.wf-more2'); if (d && $(`.wf-more2 [data-tag="${st.tag}"]`)) d.open = true; }
    $('#wf-pat-desc').textContent = st.tag ? `${pats[st.tag].name}(${pats[st.tag].en}) — ${pats[st.tag].desc}` : '';
    const br = st.q && !st.prob ? broadOf(st.q) : null, bb = $('#wf-broad'); bb.hidden = !br;
    if (br) bb.innerHTML = `<span class="wf-note" style="margin:0">“${esc(st.q)}”은 여러 뜻이에요. 어느 쪽인가요?</span>` + br.map(([l, q]) => `<button type="button" class="wf-chipbtn" data-q="${esc(q)}">${esc(l)}</button>`).join('');
    const shownQ = st.qt || st.q; if ($('#wf-q').value !== shownQ && document.activeElement !== $('#wf-q')) $('#wf-q').value = shownQ;
    mem.set('wf_list', { q: st.q, qt: st.qt, cat: st.cat, tag: st.tag, shown: st.shown, prob: st.prob, mode: st.mode });
    if (focus) { const t = $('#wf-results'); t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  }
  const setFilter = (patch, focus = true) => { if ('q' in patch && !('qt' in patch)) patch.qt = ''; Object.assign(st, { shown: PAGE }, patch); paint(focus); };
  $('#wf-form').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#wf-q').value.trim(); setFilter({ q: v ? bestLocalQuery(v) : '', qt: v, prob: '' }); }, { signal: sig });   // 긴 문장도 한 칸에서 — 0건이면 문장 속 낱말로
  let composing = false; const q = $('#wf-q');
  q.addEventListener('compositionstart', () => { composing = true; }, { signal: sig }); q.addEventListener('compositionend', () => { composing = false; }, { signal: sig });
  q.addEventListener('search', () => { if (!composing && !q.value) setFilter({ q: '' }, false); }, { signal: sig });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.cat) setFilter({ cat: st.cat === Number(t.dataset.cat) ? 0 : Number(t.dataset.cat), prob: '' });
    else if (t.dataset.tag) setFilter({ tag: st.tag === t.dataset.tag ? '' : t.dataset.tag, prob: '' });
    else if (t.dataset.prob) setFilter({ prob: st.prob === t.dataset.prob ? '' : t.dataset.prob, q: '', cat: 0, tag: '', mode: '' });
    else if (t.dataset.mode) setFilter({ mode: st.mode === t.dataset.mode ? '' : t.dataset.mode, prob: '' });
    else if (t.id === 'wf-flt') { const on = document.body.classList.toggle('wf-sideopen'); t.setAttribute('aria-expanded', String(on)); }
    else if (t.id === 'wf-ai-btn' || t.dataset.aiopen) openAI();
    else if (t.dataset.aiclose) closeAI();
    else if (t.dataset.q) { q.value = t.dataset.q; setFilter({ q: t.dataset.q }); }
    else if (t.dataset.drop) setFilter({ [t.dataset.drop]: t.dataset.drop === 'cat' ? 0 : '' }, false);
    else if (t.id === 'wf-reset' || t.dataset.reset) { q.value = ''; setFilter({ q: '', cat: 0, tag: '', prob: '', mode: '' }); }
    else if (t.id === 'wf-more') { st.shown += 24; paint(false); }
  }, { signal: sig });
  // 번호 직접 주소 /workflows/?id=W-041 → 그 사례로. 없는 번호는 목록에 남아 안내.
  const pid = new URLSearchParams(location.search).get('id');
  if (pid) { const id = pid.toUpperCase(); if (byId[id] && byId[id].ready) return location.replace(href(id)); $('#wf-count').textContent = '그 번호의 사례가 없어 전체 목록을 보여 드려요.'; }

  // ── 업무 적기 · AI 분석 ──
  const ta = $('#wf-text'), status = $('#wf-ai-status'), send = $('#wf-send'), aiOn = document.body.dataset.ai === 'live';
  // AI 분석은 창 안에서(첫 화면엔 찾기 칸 하나) — 찾기 칸에 적은 글을 가져와 이어 쓴다
  const aidlg = $('#wf-aidlg'); let aiOpener = null;
  function openAI() { aiOpener = document.activeElement; const v = $('#wf-q').value.trim(); if (v && !ta.value.trim()) { ta.value = v; count(); mem.set('wf_text', ta.value); } if (!aidlg.open) { if (aidlg.showModal) aidlg.showModal(); else aidlg.setAttribute('open', ''); } ta.focus(); }
  function closeAI() { closeSend(); if (aidlg.close) aidlg.close(); else aidlg.removeAttribute('open'); if (aiOpener && aiOpener.focus) aiOpener.focus(); }
  $('#wf-ai-form').addEventListener('submit', (e) => e.preventDefault());
  const AI = { seq: 0, busy: false, answers: [], result: mem.get('wf_ai', null) };
  const say = (t, err) => { status.textContent = t; status.classList.toggle('err', !!err); };
  const count = () => { $('#wf-len').textContent = ta.value.length.toLocaleString('ko-KR'); };
  ta.value = mem.get('wf_text', ''); count();
  ta.addEventListener('input', () => { count(); mem.set('wf_text', ta.value); if (!send.hidden) closeSend(); });
  $('#wf-eg').addEventListener('click', () => { ta.value = '금요일마다 직원 보고서를 열어 최신본만 모아요. 수정본이 같이 와서 숫자가 두 번 들어갈 때가 있어요.'; count(); mem.set('wf_text', ta.value); closeSend(); ta.focus(); });
  $('#wf-clear').addEventListener('click', () => { ta.value = ''; count(); mem.del('wf_text'); closeSend(); say(''); ta.focus(); });
  function closeSend() { send.hidden = true; $('#wf-agree').checked = false; $('#wf-ai-go').disabled = true; }
  const fullText = () => ta.value.trim();
  function openSend() {
    const text = fullText();
    if (!text) { say('먼저 반복하는 일을 한두 줄 적어 주세요.', true); return ta.focus(); }
    const s = sensitive(text + ' ' + AI.answers.join(' '));
    if (s.length) { say(`${s.join(', ')}(으)로 보이는 글자가 있어요. 지우고 업무 방식만 적어 주세요. 보내지 않았습니다.`, true); return ta.focus(); }
    if (!aiOn) return say('지금은 AI 추천을 사용할 수 없어요. 아래에서 업무를 직접 찾아보세요.', true);
    $('#wf-send-pre').textContent = text + (AI.answers.length ? '\n\n[추가로 답한 내용]\n' + AI.answers.map((a) => '- ' + a).join('\n') : '');
    $('#wf-agree').checked = false; $('#wf-ai-go').disabled = true; send.hidden = false; say('보낼 내용을 확인해 주세요. 아직 보내지 않았습니다.'); $('#wf-agree').focus();
  }
  $('#wf-ai-open').addEventListener('click', () => { AI.answers = []; openSend(); });
  $('#wf-agree').addEventListener('change', (e) => { $('#wf-ai-go').disabled = !e.target.checked || AI.busy; });
  $('#wf-ai-cancel').addEventListener('click', () => { closeSend(); say('보내지 않았습니다.'); });
  $('#wf-local').addEventListener('click', () => { closeSend(); const text = fullText(); if (!text) { say('찾을 말을 적어 주세요.', true); return ta.focus(); } say(''); closeAI(); q.value = text.slice(0, 60); setFilter({ q: bestLocalQuery(text), qt: text.slice(0, 60), prob: '' }); });
  // 긴 문장을 그대로 찾으면 0건이 되기 쉬워, 문장 속 낱말 중 사례 검색어와 겹치는 것을 고른다(브라우저 안에서만).
  function bestLocalQuery(text) {
    if (search(rows, text).length) return text;
    const words = text.split(/[\s,.·!?]+/u).filter((w) => w.length > 1), score = new Map();
    for (const w of words) for (const x of search(rows, w).slice(0, 5)) score.set(w, (score.get(w) || 0) + x.score);
    const best = [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
    return best.length ? best.join(' ') : text;
  }
  const MSG = { limit: '오늘은 AI 추천 사용량이 다 찼어요. 아래에서 업무를 직접 찾아보세요.', minute: '잠시 뒤에 다시 눌러 주세요. 1분에 3번까지 분석할 수 있어요.', timeout: '분석이 오래 걸려 멈췄어요. 다시 누르거나, 아래에서 직접 찾아보세요.', disabled: '지금은 AI 추천을 사용할 수 없어요. 아래에서 업무를 직접 찾아보세요.', pii: '이름·연락처로 보이는 글자가 있어 보내지 않았어요. 지우고 다시 눌러 주세요.', duplicate: '같은 요청이 이미 처리되고 있어요. 잠시만 기다려 주세요.', unfit: '추천을 만들지 못했어요. 글을 조금 고쳐 다시 누르거나, 아래에서 직접 찾아보세요.', nokey: '선택한 AI 제공자의 본인 API 키가 없어요. 메인 사이트 API 설정에서 등록한 뒤 다시 눌러 주세요.' };
  $('#wf-ai-go').addEventListener('click', async () => {
    if (AI.busy || !$('#wf-agree').checked) return;
    const my = ++AI.seq, body = { requestId: rid(), noticeVersion: 'wf-v1', confirmed: true, text: fullText(), answers: AI.answers.slice(0, 2), provider: (document.getElementById('wf-ai-provider') || {}).value, model: (document.getElementById('wf-ai-model') || {}).value };
    AI.busy = true; $('#wf-ai-go').disabled = true; send.hidden = true; say('분석하고 있어요… 보통 10~20초 걸립니다.');
    let r, j = {};
    try { r = await fetch('/api/wf-recommend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(58000) }); j = await r.json().catch(() => ({})); } catch (e) { r = null; }
    AI.busy = false; $('#wf-agree').checked = false;
    if (my !== AI.seq) return;                          // 그 사이 지우거나 새로 요청했으면 늦게 온 답은 버린다
    if (r && r.ok && (j.status === 'ok' || j.status === 'none')) { AI.result = { kind: 'ai', matches: j.matches, flow: j.flow, questions: j.questions, gaps: j.gaps, asked: AI.answers.length }; mem.set('wf_ai', AI.result); say(j.status === 'ok' ? '분석을 마쳤어요.' : '꼭 맞는 사례를 찾지 못했어요.'); closeAI(); paintResult(true); }
    else say(!r ? MSG.timeout : r.status === 429 ? (j.reason === 'minute' ? MSG.minute : MSG.limit) : MSG[j.code] || MSG.disabled, true);
  });

  // ── 결과: 먼저 해볼 일 + 흐름 ──
  const flowIds = () => (AI.result ? AI.result.flow.filter((f) => f.id).map((f) => f.id) : []);
  function paintResult(focus) {
    const box = $('#wf-result'), R = AI.result; box.hidden = !R; if (!R) return;
    $('#wf-result-kind').textContent = R.kind === 'ai' ? 'AI가 적어 주신 글을 읽고 고른 추천입니다. 정답이 아니라 출발점이에요. 사례 이름·역할·체험은 검수된 사전에서 가져옵니다.' : '담아 둔 사례로 만든 흐름입니다(AI 분석 아님).';
    const M = R.matches || [];
    $('#wf-matches').innerHTML = M.length ? M.map((m, i) => { const r = byId[m.id] || {}; const card = `<h3><small>${esc(m.id)}</small>${esc(m.title || r.title)}</h3><dl><dt>내 얘기와 맞는 부분</dt><dd>${esc(m.why)}</dd><dt>이 사례가 다루는 범위</dt><dd>${esc(r.problem || m.problem || '')}</dd><dt>사람이 확인할 부분</dt><dd>${esc(m.human || '')}</dd></dl><div class="wf-roles"><span class="wk-chip t-info">프로그램</span>${m.usesAI ? '<span class="wk-chip t-ai">AI 보조</span>' : ''}<span class="wk-chip t-human">사람 확인</span></div><p style="margin:10px 0 0"><a class="wf-btn pri${i === 0 ? ' big' : ''}" href="${href(m.id)}">이 사례로 체험하기 →</a></p>`;
      return i === 0 ? `<div class="wf-match first">${card}</div>` : `<details class="wf-fold"><summary>${i + 1}번째로 볼 일 · ${esc(m.title || r.title)}</summary><div class="wf-match" style="border:0;padding:0">${card}</div></details>`; }).join('')
      : `<div class="wf-empty"><p><b>꼭 맞는 사례를 찾지 못했어요.</b> 사전에 없는 일일 수 있어요. 글을 고쳐 다시 분석하거나, 아래에서 직접 찾아보세요.</p></div>`;
    const Q = R.questions || [];
    $('#wf-questions').innerHTML = Q.length && !R.asked ? `<div class="wf-send"><b>더 알려 주시면 추천이 정확해져요 (건너뛰어도 됩니다)</b>${Q.map((x, i) => `<div class="wf-f" style="margin-top:8px"><label for="wf-a${i}">${esc(x)}</label><input class="wf-in" id="wf-a${i}" maxlength="150" data-ans="${esc(x)}" /></div>`).join('')}<div class="wf-row" style="margin-top:10px"><button type="button" class="wf-btn" id="wf-ans-go">답변 반영하기</button><span class="wf-note" style="margin:0">누르면 보낼 내용을 다시 보여 드리고, 확인한 뒤 한 번만 더 분석합니다.</span></div></div>` : '';
    $('#wf-flow').innerHTML = R.flow.map((f, i) => f.id ? `<li data-i="${i}"><div><b>${esc(f.title || (byId[f.id] || {}).title)}</b><span>${esc(f.when)} · <a href="${href(f.id)}">${esc(f.id)} 체험</a></span></div><span class="ops"><button type="button" data-mv="-1" aria-label="${i + 1}번 단계를 위로"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" data-mv="1" aria-label="${i + 1}번 단계를 아래로"${i === R.flow.length - 1 ? ' disabled' : ''}>↓</button><button type="button" data-rm="1" aria-label="${i + 1}번 단계 빼기">✕</button></span></li>` : `<li class="gap" data-i="${i}"><div><b>추가 설계 필요</b><span>${esc(f.when)} · 사전에 없는 단계라 체험이 없습니다</span></div><span class="ops"><button type="button" data-rm="1" aria-label="${i + 1}번 단계 빼기">✕</button></span></li>`).join('') || '<li class="gap"><div><b>단계가 없습니다</b><span>사례를 담거나 다시 분석해 보세요</span></div></li>';
    const G = R.gaps || []; $('#wf-gaps').innerHTML = G.length ? `<div class="wf-warnbox" style="margin-top:10px"><b>확인이 더 필요한 범위</b><ul style="margin:6px 0 0;padding-left:20px">${G.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
    const ids = flowIds(); $('#wf-flow-play').disabled = !ids.length; $('#wf-flow-prompt').disabled = !ids.length; $('#wf-combo').hidden = true;
    if (focus) { box.focus({ preventScroll: true }); box.scrollIntoView({ block: 'start' }); }
  }
  $('#wf-result').addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t || !AI.result) return; const li = t.closest('li[data-i]'), F = AI.result.flow;
    if (li && t.dataset.mv) { const i = Number(li.dataset.i), j = i + Number(t.dataset.mv); if (j >= 0 && j < F.length) { [F[i], F[j]] = [F[j], F[i]]; mem.set('wf_ai', AI.result); paintResult(); $('#wf-result-kind').textContent = '순서를 바꿨어요. 앞 단계의 결과가 뒤 단계에 필요한지 통합 프롬프트에서 다시 확인하세요.'; } }
    else if (li && t.dataset.rm) { F.splice(Number(li.dataset.i), 1); mem.set('wf_ai', AI.result); paintResult(); }
    else if (t.id === 'wf-flow-play') { const ids = flowIds(); mem.set('wf_flowrun', { ids, i: 0 }); location.href = href(ids[0]) + '#wf-stage-h'; }
    else if (t.id === 'wf-flow-prompt') {
      const ids = flowIds().slice(0, 8), P = await fetch(ASSETS + 'prompts.json').then((r) => r.json()).catch(() => null);
      if (!P) return; const gaps = F.filter((f) => !f.id).map((f) => f.when).concat(AI.result.gaps || []);
      $('#wf-combo-pre').textContent = combine(ids.map((id) => Object.assign({ id }, P[id])), mem.get('wf_fit', {}), [...new Set(gaps)]); $('#wf-combo').hidden = false; $('#wf-combo-pre').focus();
    }
    else if (t.id === 'wf-ans-go') { AI.answers = $$('[data-ans]').map((i) => (i.value.trim() ? `${i.dataset.ans} → ${i.value.trim()}` : '')).filter(Boolean).slice(0, 2).map((a) => a.slice(0, 200)); if (!AI.answers.length) return; openAI(); openSend(); }
    else if (t.id === 'wf-bad') { const text = fullText(); if (text) { q.value = bestLocalQuery(text); setFilter({ q: q.value, prob: '' }); } else { $('#wf-find').scrollIntoView(); q.focus(); } }
    else if (t.id === 'wf-result-reset') { AI.seq++; AI.result = null; mem.del('wf_ai'); mem.del('wf_flowrun'); paintResult(); say('결과를 지웠어요.'); }
  });
  // 담아 둔 사례가 있고 AI 결과가 없으면 그것으로 흐름을 만든다
  if (!AI.result && cart.ids().length) AI.result = { kind: 'cart', matches: [], flow: cart.ids().filter((id) => byId[id]).map((id) => ({ id, title: byId[id].title, when: byId[id].flow.split(' → ')[0] })), questions: [], gaps: [], asked: 1 };
  if (AI.result && AI.result.kind === 'cart') $('#wf-matches').previousElementSibling.textContent = '담아 둔 사례';
  paintResult(false); paintCart();
  await paint(false);
  const y = mem.get('wf_scroll', 0); if (y && !location.hash) scrollTo(0, y);
  addEventListener('pagehide', () => mem.set('wf_scroll', scrollY), { signal: sig });
  initInquiry(null);
}

// ════════════════════════════════════════════════════════════════════
// 상세
// ════════════════════════════════════════════════════════════════════
async function initItem(sig) {
  const itemEl = $('#wf-item'); if (!itemEl) return;
  const D = JSON.parse(itemEl.textContent), row = D.row, say = $('#wf-say');
  // 체험 무대는 이 페이지에 들어왔을 때만 불러온다
  const host = $('#wf-demo');
  try { const [{ mountStage }, mod] = await Promise.all([import(ASSETS + 'stage.js'), import(host.dataset.src)]); window.__wf = mountStage(host, mod.def, { say: (t) => { say.textContent = t; } }); }
  catch (e) { host.innerHTML = '<p class="wf-note">체험을 불러오지 못했습니다. 새로 고쳐 보시거나, 아래 프롬프트를 먼저 쓰셔도 됩니다.</p>'; }
  addEventListener('pagehide', () => { if (window.__wf) window.__wf.destroy(); });

  // 맞춤 프롬프트 — 적은 칸은 같은 탭에서만 기억
  const all = mem.get('wf_fit', {}), mine = all[row.id] || {}, form = $('#wf-fit'), pre = $('#wf-custom');
  $$('[data-k]', form).forEach((el) => { el.value = mine[el.dataset.k] || ''; });
  function paintFit() {
    const text = compose(row, mine), i = text.indexOf('[내가 입력한 조건]');
    // 보이는 글자 = 복사되는 글자. 내가 적은 값만 노란색으로(표시만 · 글자는 그대로)
    if (i < 0) pre.textContent = text;
    else { const vals = Object.values(mine).map((v) => String(v || '').trim()).filter(Boolean).sort((a, b) => b.length - a.length); let tail = esc(text.slice(i)); for (const v of vals) { const e = esc(v); tail = tail.split('  ' + e + '\n').join('  <mark>' + e + '</mark>\n'); if (tail.endsWith('  ' + e)) tail = tail.slice(0, -e.length) + '<mark>' + e + '</mark>'; } pre.innerHTML = esc(text.slice(0, i)) + tail; { const mk = document.getElementById('wf-mk'); if (mk) mk.textContent = pre.querySelectorAll('mark').length; } const m = pre.querySelector('mark'); if (m && document.activeElement && document.activeElement.closest && document.activeElement.closest('#wf-fit')) pre.scrollTop = Math.max(0, m.offsetTop - pre.offsetTop - 40); }   // 적는 동안 미리보기가 노란 줄로 내려간다
    $('#wf-active').innerHTML = activeOf(row, mine).map(([, l]) => `<span class="wk-chip t-ok">${esc(l)}</span>`).join('') || '<span class="wf-note" style="margin:0">적은 조건이 없어 기본 프롬프트와 같습니다.</span>';
    const cf = conflicts(row, mine), box = $('#wf-conflict'); box.hidden = !cf.length;
    if (cf.length) box.innerHTML = '<b>기본 규칙과 부딪치는 조건이 있어요. 어느 쪽으로 할지 정해서 고쳐 주세요(자동으로 덮어쓰지 않습니다).</b>' + cf.map((c) => `<div class="wf-ba" style="margin-top:8px"><section><h4>기본 규칙</h4>${esc(c.base)}</section><section><h4>내가 적은 것</h4>${esc(c.mine)}</section></div>`).join('');
  }
  form.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; mine[k] = e.target.value; all[row.id] = mine; mem.set('wf_fit', all); paintFit(); });
  $('#wf-fit-reset').addEventListener('click', () => { for (const k of Object.keys(mine)) delete mine[k]; delete all[row.id]; mem.set('wf_fit', all); $$('[data-k]', form).forEach((el) => { el.value = ''; }); paintFit(); });
  const diag = mem.get('wf_text', ''), ub = $('#wf-usediag'); ub.hidden = !diag;
  ub.addEventListener('click', () => { const el = $('#f-context'); el.value = diag.slice(0, 600); mine.context = el.value; all[row.id] = mine; mem.set('wf_fit', all); paintFit(); el.focus(); });
  paintFit();

  // 한 달 직접 작업시간
  const tv = {}; $('#wf-time').addEventListener('input', (e) => { const k = e.target.dataset.t; if (!k) return; tv[k] = e.target.value; const r = monthlyMinutes(tv), out = $('#wf-time-out');
    out.textContent = !r ? '' : `지금 ${r.before.toLocaleString('ko-KR')}분 → 적용 후 ${r.after.toLocaleString('ko-KR')}분. ` + (r.diff > 0 ? `한 달에 ${r.diff.toLocaleString('ko-KR')}분 줄어요${r.ratio != null ? ` (${r.ratio}%)` : ''}.` : r.diff < 0 ? `한 달에 ${Math.abs(r.diff).toLocaleString('ko-KR')}분 늘어요. 검토 시간을 다시 보세요.` : '차이가 없어요.') + ' 내가 넣은 숫자로 계산한 값입니다.'; });

  // 담기 · 주소 복사 · 흐름 따라가기
  const add = $('#wf-cart-add'); const syncAdd = () => { add.textContent = cart.ids().includes(row.id) ? '✓ 담았어요 (다시 누르면 빼기)' : '＋ 통합 프롬프트에 담기'; };
  add.addEventListener('click', () => { const ids = cart.ids(); cart.set(ids.includes(row.id) ? ids.filter((x) => x !== row.id) : ids.length >= 8 ? ids : [...ids, row.id]); syncAdd(); }); syncAdd(); paintCart();
  $('#wf-share').addEventListener('click', async (e) => { const ok = await copyText(location.origin + href(row.id)); e.target.textContent = ok ? '주소를 복사했어요' : '주소: ' + location.origin + href(row.id); });
  const run = mem.get('wf_flowrun', null), bar = $('#wf-flowbar');
  if (run && run.ids && run.ids.includes(row.id)) {
    const i = run.ids.indexOf(row.id); mem.set('wf_flowrun', { ids: run.ids, i }); bar.hidden = false;
    bar.innerHTML = `<b>내 흐름 ${i + 1} / ${run.ids.length} 단계</b> · ${esc(row.title)} <span class="wf-row" style="margin-top:8px">${i > 0 ? `<a class="wf-btn" href="${href(run.ids[i - 1])}#wf-stage-h">← 이전 단계</a>` : ''}${i < run.ids.length - 1 ? `<a class="wf-btn pri" href="${href(run.ids[i + 1])}#wf-stage-h">다음 단계 →</a>` : '<a class="wf-btn pri" href="/#wf-result">흐름으로 돌아가 통합 프롬프트 만들기</a>'}<a class="wf-btn" href="/#wf-result">흐름 보기</a></span>`;
  }
  initInquiry(() => ({ id: row.id, title: row.title }));
}

function boot() {
  if (pageAbort) pageAbort.abort();
  pageAbort = new AbortController();
  const sig = pageAbort.signal;
  const curPage = getPage();
  if (curPage === 'list') initList(sig);
  else if (curPage === 'item') initItem(sig);
}
window.__wfBoot = boot;
boot();

// P3(wf5-mobile-v1): 휴대폰 작업대 «적기 | 미리보기» 바꿔 보기
document.addEventListener('click', (e) => {
  const b = e.target.closest('.wf-wtabs [data-wt]'); if (!b) return;
  const sp = document.querySelector('.wf-split'); if (!sp) return; sp.dataset.wt = b.dataset.wt;
  document.querySelectorAll('.wf-wtabs [data-wt]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
});
// M7(wf5-mobile-v1): 휴대폰에서 체험 상자가 화면에 보이는 동안 «사연 보내기·질문·의견» 두 단추를 💬 하나로 접는다
(function () {
  const box = document.querySelector('.wf-stagebox'); if (!box || !window.IntersectionObserver) return;
  const fab = document.createElement('button'); fab.type = 'button'; fab.id = 'wf-fab'; fab.setAttribute('aria-label', '사연 보내기·질문·의견 단추 펼치기'); fab.setAttribute('aria-expanded', 'false'); fab.textContent = '💬';
  document.body.appendChild(fab);
  fab.addEventListener('click', () => { const o = document.body.classList.toggle('wf-fabopen'); fab.setAttribute('aria-expanded', String(o)); fab.textContent = o ? '✕' : '💬'; });
  new IntersectionObserver((es) => { const on = es.some((x) => x.isIntersecting); document.body.classList.toggle('wf-instage', on); if (!on) { document.body.classList.remove('wf-fabopen'); fab.textContent = '💬'; fab.setAttribute('aria-expanded', 'false'); } }, { rootMargin: '-30% 0px -30% 0px' }).observe(box);
})();

// wf-ai-model-fill — AI 모델 선택(회원이 OpenAI·Claude·Gemini 중 최신 모델 선택, 본인 키). 선택 칸이 있을 때만.
(function(){
  const PM={anthropic:{default:'claude-sonnet-5-5',models:[['claude-haiku-5-5','가성비 · Claude Haiku 5.5'],['claude-sonnet-5-5','균형(추천) · Claude Sonnet 5.5'],['claude-opus-5-5','최고 품질 · Claude Opus 5.5']]},openai:{default:'gpt-6.1-terra',models:[['gpt-6-luna','가성비 · GPT-6 Luna'],['gpt-6.1-terra','균형(추천) · GPT-6.1 Terra'],['gpt-6-astra','최고 품질 · GPT-6 Astra']]},gemini:{default:'gemini-3.8-flash',models:[['gemini-3.5-flash-lite','가성비 · Gemini 3.5 Flash-Lite'],['gemini-3.8-flash','균형(추천) · Gemini 3.8 Flash'],['gemini-4-carbon','최고 품질 · Gemini 4 Carbon']]}};
  const prov=document.getElementById('wf-ai-provider'),mod=document.getElementById('wf-ai-model');
  if(!prov||!mod)return;
  function fill(){const p=PM[prov.value]||PM.anthropic;mod.innerHTML=p.models.map(function(m){return '<option value="'+m[0]+'">'+m[1]+'</option>';}).join('');mod.value=p.default;}
  prov.addEventListener('change',fill);fill();
})();
