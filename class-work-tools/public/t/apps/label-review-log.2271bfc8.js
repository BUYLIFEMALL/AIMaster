/* 표시사항 검토 기록부 — 실제로 쓰는 최소 기능판
   내가 정한 검토 항목 × 시안(1차·2차…)마다 「적합 · 의심 · 확인 필요」 + 근거 + 메모
   → 시안별 개수 · 바꿀 때마다 검토 이력이 날짜별로 쌓임 · 「앞 시안 결과 이어받기」 · 검토 결과 복사 · 인쇄
   ⛔ 「적합」은 검토자가 적은 기록일 뿐 — 도구는 합격·불합격을 판정하지 않음 · 내 브라우저에 저장 · 예시로 되돌리기 */
NDT.register('label-review-log', function(root, NDT){
  var store = NDT.store('label-review-log');
  var MAXI = 40, MAXD = 30, MAXL = 400;
  var S = { ok: '적합', doubt: '의심', check: '확인 필요' };
  function sample(){
    var names = ['(예시) 제품명 위치·크기', '(예시) 내용량 표기', '(예시) 원재료명 순서', '(예시) 알레르기 표시', '(예시) 보관 방법 문구', '(예시) 바코드 자리'];
    var I = names.map(function(n){ return { id: NDT.uid(), name: n }; });
    var now = NDT.now(), day = 86400000;
    var D = [{ id: NDT.uid(), name: '(예시) 쿠키 포장 1차 시안' }, { id: NDT.uid(), name: '(예시) 쿠키 포장 2차 시안' }];
    var M = {}, L = [];
    function set(d, i, s, why, memo, t){ (M[D[d].id] = M[D[d].id] || {})[I[i].id] = { s: s, why: why || '', memo: memo || '' }; L.push({ t: t, d: D[d].id, i: I[i].id, s: s, why: why || '' }); }
    set(0, 0, 'ok', '(예시) 사내 기준 문서 2쪽', '', now - 2 * day - 3600000);
    set(0, 2, 'doubt', '(예시) 배합표와 순서 다름', '배합비 큰 순서로 다시', now - 2 * day - 3000000);
    set(0, 3, 'check', '(예시) 원료 사전과 대조 전', '', now - 2 * day - 2400000);
    set(1, 0, 'ok', '(예시) 사내 기준 문서 2쪽', '', now - 3600000);
    set(1, 2, 'ok', '(예시) 배합표와 대조함', '', now - 3000000);
    set(1, 3, 'doubt', '(예시) 표시 글자가 작아 보임', '인쇄 교정쇄로 다시 보기', now - 2400000);
    return { items: I, drafts: D, marks: M, log: L, cur: D[1].id };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items) || !Array.isArray(s.drafts) || !s.marks || !Array.isArray(s.log)) return sample();
    var I = s.items.slice(0, MAXI).filter(function(x){ return x && x.id && x.name; }).map(function(x){ return { id: String(x.id), name: String(x.name).slice(0, 60) }; });
    var D = s.drafts.slice(0, MAXD).filter(function(x){ return x && x.id && x.name; }).map(function(x){ return { id: String(x.id), name: String(x.name).slice(0, 40) }; });
    var M = {};
    Object.keys(s.marks).forEach(function(d){ var o = s.marks[d]; if (!o || typeof o !== 'object') return; M[d] = {}; Object.keys(o).forEach(function(i){ var m = o[i]; if (m && typeof m === 'object') M[d][i] = { s: S[m.s] ? m.s : '', why: String(m.why || '').slice(0, 120), memo: String(m.memo || '').slice(0, 200) }; }); });
    var L = s.log.slice(-MAXL).filter(function(x){ return x && typeof x.t === 'number'; }).map(function(x){ return { t: x.t, d: String(x.d), i: String(x.i), s: S[x.s] ? x.s : '', why: String(x.why || '').slice(0, 120) }; });
    var cur = D.some(function(d){ return d.id === s.cur; }) ? s.cur : (D[D.length - 1] || {}).id || '';
    return { items: I, drafts: D, marks: M, log: L, cur: cur };
  }
  var st = load(), editItems = false, logAll = false;

  root.innerHTML =
    '<div class="lr-tabs" role="group" aria-label="시안 고르기"></div>' +
    '<div class="lr-add"><input class="ndt-in lr-dn" maxlength="40" placeholder="새 시안 이름 · 예: 3차 시안" aria-label="새 시안 이름"><button type="button" class="ndt-btn lr-db">+ 시안</button></div>' +
    '<p class="lr-count" aria-live="polite"></p>' +
    '<ul class="lr-list"></ul>' +
    '<div class="ndt-row"><button type="button" class="ndt-btn lr-carry">앞 시안 결과 이어받기</button><button type="button" class="ndt-btn lr-copy">검토 결과 복사</button><button type="button" class="ndt-btn lr-print">인쇄</button>' +
      '<button type="button" class="ndt-btn sm ghost lr-ie" aria-expanded="false">검토 항목 고치기</button></div>' +
    '<div class="lr-ied" hidden><label class="lr-l"><span>검토 항목 <small>(한 줄에 하나 · 이름이 같으면 기록이 이어져요)</small></span><textarea class="ndt-in lr-ita" rows="6"></textarea></label>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri sm lr-isave">항목 저장</button><button type="button" class="ndt-btn sm lr-icancel">취소</button></div></div>' +
    '<p class="ndt-k lr-lh">검토 이력 <span class="lr-ln"></span></p><div class="lr-log"></div><button type="button" class="ndt-btn sm ghost lr-more" hidden></button>' +
    '<p class="lr-warn" role="alert" hidden></p>' +
    '<div class="lr-tail"><button type="button" class="ndt-btn sm ghost lr-sample">예시로 되돌리기</button><button type="button" class="ndt-btn sm ghost lr-ddel">이 시안 지우기</button>' +
      '<span class="ndt-muted">「적합」은 검토자의 기록이에요 · 최종 판단은 담당자가 원문 기준으로 해요 · 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { tabs: $('.lr-tabs'), dn: $('.lr-dn'), count: $('.lr-count'), list: $('.lr-list'), ied: $('.lr-ied'), ita: $('.lr-ita'), ie: $('.lr-ie'), log: $('.lr-log'), ln: $('.lr-ln'), more: $('.lr-more'), warn: $('.lr-warn') };

  function save(){ if (st.log.length > MAXL) st.log = st.log.slice(-MAXL); var ok = store.set(st); el.warn.hidden = !!ok; if (!ok) el.warn.textContent = '⚠ 이 브라우저에 저장하지 못했어요 · 창을 닫으면 기록이 사라질 수 있어요'; }
  function draft(id){ return st.drafts.filter(function(d){ return d.id === id; })[0]; }
  function itemName(id){ var x = st.items.filter(function(i){ return i.id === id; })[0]; return x ? x.name : '(지운 항목)'; }
  function marks(){ return st.marks[st.cur] = st.marks[st.cur] || {}; }
  function counts(id){ var m = st.marks[id] || {}, c = { ok: 0, doubt: 0, check: 0, none: 0 }; st.items.forEach(function(i){ var s = (m[i.id] || {}).s; c[s || 'none']++; }); return c; }
  function renderTabs(){
    el.tabs.innerHTML = st.drafts.map(function(d){ var c = counts(d.id); return '<button type="button" class="lr-tab" data-d="' + d.id + '" aria-pressed="' + (d.id === st.cur) + '">' + NDT.esc(d.name) + (c.doubt + c.check ? ' <i>' + (c.doubt + c.check) + '</i>' : '') + '</button>'; }).join('') || '<span class="ndt-muted">시안이 없어요. 아래에서 시안을 넣어 주세요.</span>';
  }
  function renderList(){
    if (!st.cur){ el.list.innerHTML = ''; el.count.textContent = ''; return; }
    var c = counts(st.cur), m = marks();
    el.count.innerHTML = '<span class="lr-k ok">적합 ' + c.ok + '</span> <span class="lr-k doubt">의심 ' + c.doubt + '</span> <span class="lr-k check">확인 필요 ' + c.check + '</span> <span class="lr-k none">아직 ' + c.none + '</span>';
    el.list.innerHTML = st.items.length ? st.items.map(function(i){
      var x = m[i.id] || { s: '', why: '', memo: '' };
      return '<li class="lr-it ' + (x.s || 'none') + '" data-i="' + i.id + '"><p class="lr-in">' + NDT.esc(i.name) + '</p>' +
        '<div class="lr-ss" role="group" aria-label="' + NDT.esc(i.name) + ' 결과">' + ['ok', 'doubt', 'check'].map(function(s){ return '<button type="button" class="lr-s ' + s + '" data-s="' + s + '" aria-pressed="' + (x.s === s) + '">' + S[s] + '</button>'; }).join('') + '</div>' +
        '<div class="lr-two"><input class="ndt-in lr-why" maxlength="120" placeholder="근거 · 예: 기준 문서 3쪽" aria-label="' + NDT.esc(i.name) + ' 근거" value="' + NDT.esc(x.why) + '">' +
        '<input class="ndt-in lr-memo" maxlength="200" placeholder="메모 · 고칠 점" aria-label="' + NDT.esc(i.name) + ' 메모" value="' + NDT.esc(x.memo) + '"></div></li>';
    }).join('') : '<li class="lr-none">검토 항목이 없어요. 「검토 항목 고치기」로 넣어 주세요.</li>';
  }
  function renderLog(){
    var L = st.log.slice().sort(function(a, b){ return b.t - a.t; }), shown = logAll ? L : L.slice(0, 12), by = [];
    el.ln.textContent = L.length ? '· ' + L.length + '건' : '';
    shown.forEach(function(x){ var k = NDT.dayKey(x.t), g = by[by.length - 1]; if (!g || g.k !== k){ g = { k: k, L: [] }; by.push(g); } g.L.push(x); });
    el.log.innerHTML = by.length ? by.map(function(g){
      return '<div class="lr-lg"><p class="lr-ld">' + NDT.dateKo(g.k, true) + '</p><ul>' + g.L.map(function(x){
        var d = draft(x.d);
        return '<li><span class="lr-lt">' + NDT.clockKo(x.t) + '</span> ' + NDT.esc(d ? d.name : '(지운 시안)') + ' · ' + NDT.esc(itemName(x.i)) + ' → <span class="lr-k ' + (x.s || 'none') + '">' + (S[x.s] || '표시 지움') + '</span>' + (x.why ? ' <span class="lr-lw">' + NDT.esc(x.why) + '</span>' : '') + '</li>';
      }).join('') + '</ul></div>';
    }).join('') : '<p class="ndt-muted">아직 기록이 없어요. 결과를 누르면 날짜별로 쌓여요.</p>';
    el.more.hidden = L.length <= 12; el.more.textContent = logAll ? '최근 12건만 보기' : '이력 ' + L.length + '건 모두 보기';
  }
  function renderAll(){ renderTabs(); renderList(); renderLog(); }
  // 같은 시안·같은 항목을 같은 날 5분 안에 다시 바꾸면 그 줄을 고쳐 씀(눌러 보다 바꾼 것까지 줄줄이 쌓이지 않게)
  function logIt(i, s, why){
    var t = NDT.now(), last = st.log[st.log.length - 1];
    if (last && last.d === st.cur && last.i === i && t - last.t < 300000 && NDT.dayKey(last.t) === NDT.dayKey(t)){ last.s = s; last.why = why; last.t = t; }
    else st.log.push({ t: t, d: st.cur, i: i, s: s, why: why });
  }
  el.tabs.addEventListener('click', function(e){ var b = e.target.closest('.lr-tab'); if (!b) return; st.cur = b.getAttribute('data-d'); renderAll(); save(); });
  function addDraft(){
    var n = el.dn.value.trim().slice(0, 40); if (!n){ el.dn.focus(); return; }
    if (st.drafts.length >= MAXD) return NDT.say('시안은 ' + MAXD + '개까지예요');
    var d = { id: NDT.uid(), name: n }; st.drafts.push(d); st.cur = d.id; el.dn.value = ''; renderAll(); save(); NDT.say('시안을 넣었어요 · 「앞 시안 결과 이어받기」로 앞 결과를 가져올 수 있어요');
  }
  $('.lr-db').addEventListener('click', addDraft);
  el.dn.addEventListener('keydown', function(e){ if (e.key === 'Enter') addDraft(); });
  el.list.addEventListener('click', function(e){
    var b = e.target.closest('.lr-s'); if (!b) return;
    var i = b.closest('.lr-it').getAttribute('data-i'), m = marks(), x = m[i] = m[i] || { s: '', why: '', memo: '' }, s = b.getAttribute('data-s');
    x.s = x.s === s ? '' : s; logIt(i, x.s, x.why); renderTabs(); renderList(); renderLog(); save();
    var nb = el.list.querySelector('.lr-it[data-i="' + i + '"] .lr-s.' + s); if (nb) nb.focus();
  });
  el.list.addEventListener('input', function(e){
    var li = e.target.closest('.lr-it'); if (!li) return;
    var i = li.getAttribute('data-i'), m = marks(), x = m[i] = m[i] || { s: '', why: '', memo: '' };
    if (e.target.classList.contains('lr-why')) x.why = e.target.value.slice(0, 120); else if (e.target.classList.contains('lr-memo')) x.memo = e.target.value.slice(0, 200);
    save();
  });
  // 근거를 다 적고 칸을 떠나면 이력에도 근거를 남김(결과가 있는 항목만)
  el.list.addEventListener('change', function(e){
    if (!e.target.classList.contains('lr-why')) return;
    var i = e.target.closest('.lr-it').getAttribute('data-i'), x = marks()[i]; if (!x || !x.s) return;
    logIt(i, x.s, x.why); renderLog(); save();
  });
  $('.lr-carry').addEventListener('click', function(){
    var k = st.drafts.map(function(d){ return d.id; }).indexOf(st.cur); if (k < 1) return NDT.say('앞 시안이 없어요');
    var prev = st.marks[st.drafts[k - 1].id] || {}, m = marks(), n = 0;
    st.items.forEach(function(i){ var p = prev[i.id]; if (p && p.s && !(m[i.id] && m[i.id].s)){ m[i.id] = { s: p.s, why: p.why, memo: '' }; logIt(i.id, p.s, p.why); n++; } });
    renderAll(); save(); NDT.say(n ? '앞 시안에서 ' + n + '개를 이어받았어요(이미 적은 항목은 그대로)' : '이어받을 결과가 없어요');
  });
  function text(){
    var d = draft(st.cur), m = marks(), c = counts(st.cur);
    return '[표시사항 검토] ' + (d ? d.name : '') + ' · ' + NDT.dateKo(NDT.dayKey()) + '\n적합 ' + c.ok + ' · 의심 ' + c.doubt + ' · 확인 필요 ' + c.check + ' · 아직 ' + c.none + '\n' +
      st.items.map(function(i){ var x = m[i.id] || {}; return '- ' + i.name + ' : ' + (S[x.s] || '아직') + (x.why ? ' (근거: ' + x.why + ')' : '') + (x.memo ? ' / ' + x.memo : ''); }).join('\n');
  }
  $('.lr-copy').addEventListener('click', function(e){ if (!st.cur) return NDT.say('시안이 없어요'); NDT.copy(text(), { btn: e.currentTarget, fallbackParent: root }); });
  $('.lr-print').addEventListener('click', function(){
    if (!st.cur) return NDT.say('시안이 없어요');
    var d = draft(st.cur), m = marks(), box = document.createElement('div'); box.setAttribute('data-app', 'label-review-log');
    box.innerHTML = '<p class="lr-count">' + el.count.innerHTML + '</p><table class="lr-ptb"><thead><tr><th>검토 항목</th><th>결과</th><th>근거</th><th>메모</th></tr></thead><tbody>' +
      st.items.map(function(i){ var x = m[i.id] || {}; return '<tr><td>' + NDT.esc(i.name) + '</td><td>' + (S[x.s] || '아직') + '</td><td>' + NDT.esc(x.why || '') + '</td><td>' + NDT.esc(x.memo || '') + '</td></tr>'; }).join('') +
      '</tbody></table><p class="lr-sign">검토자: ______________ &nbsp; 확인자: ______________</p>';
    NDT.print(box, '표시사항 검토 기록 — ' + (d ? d.name : '') + ' (' + NDT.dateKo(NDT.dayKey()) + ')');
  });
  el.ie.addEventListener('click', function(){ editItems = !editItems; el.ied.hidden = !editItems; el.ie.setAttribute('aria-expanded', String(editItems)); if (editItems){ el.ita.value = st.items.map(function(i){ return i.name; }).join('\n'); el.ita.focus(); } });
  $('.lr-icancel').addEventListener('click', function(){ editItems = false; el.ied.hidden = true; el.ie.setAttribute('aria-expanded', 'false'); });
  $('.lr-isave').addEventListener('click', function(){
    var old = {}, seen = {}; st.items.forEach(function(i){ old[i.name] = i.id; });
    var L = el.ita.value.split('\n').map(function(x){ return x.trim().slice(0, 60); }).filter(function(x){ if (!x || seen[x]) return false; seen[x] = 1; return true; }).slice(0, MAXI);
    st.items = L.map(function(n){ return { id: old[n] || NDT.uid(), name: n }; });
    editItems = false; el.ied.hidden = true; el.ie.setAttribute('aria-expanded', 'false'); renderAll(); save(); NDT.say('검토 항목 ' + st.items.length + '개로 바꿨어요');
  });
  el.more.addEventListener('click', function(){ logAll = !logAll; renderLog(); });
  $('.lr-ddel').addEventListener('click', function(e){
    if (!st.cur) return;
    NDT.confirm2(e.currentTarget, '한 번 더 누르면 지워요', function(){
      var id = st.cur; st.drafts = st.drafts.filter(function(d){ return d.id !== id; }); delete st.marks[id];
      st.cur = (st.drafts[st.drafts.length - 1] || {}).id || ''; renderAll(); save(); NDT.say('시안을 지웠어요(이력은 남아요)');
    });
  });
  $('.lr-sample').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 예시로', function(){ st = sample(); logAll = false; renderAll(); save(); NDT.say('예시로 되돌렸어요'); }); });
  renderAll();
});
