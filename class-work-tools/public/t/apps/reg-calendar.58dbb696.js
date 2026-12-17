/* 시행일 대응 달력 — 실제로 쓰는 최소 기능판
   개정마다 공포일·시행일·유예 끝나는 날·담당·메모 → 한 달 달력(공·시·유 표시) + 다가오는 순 목록(D-숫자)
   · 모든 날짜가 지났거나 「대응 끝남」이면 회색 「지난 것」으로 · 날짜를 누르면 그날 일정 · 다가오는 일정 복사 · 인쇄
   · 날짜는 달력 날짜 기준(공휴일·영업일 계산 없음) · 내 브라우저에 저장 · 예시로 되돌리기 */
NDT.register('reg-calendar', function(root, NDT){
  var store = NDT.store('reg-calendar');
  var MAXN = 150, KINDS = [['pub', '공포', '공'], ['eff', '시행', '시'], ['grace', '유예 끝', '유']];
  function today(){ return NDT.dayKey(); }
  function okDate(s){ return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && NDT.addDays(s, 0) === s ? s : ''; }
  function mk(o){ return { id: o.id && /^[a-z0-9]{4,24}$/.test(o.id) ? o.id : NDT.uid(), name: String(o.name || '').trim().slice(0, 60), pub: okDate(o.pub), eff: okDate(o.eff), grace: okDate(o.grace), owner: String(o.owner || '').trim().slice(0, 20), memo: String(o.memo || '').trim().slice(0, 200), done: !!o.done }; }
  function sample(){
    var t = today(), a = function(n){ return NDT.addDays(t, n); };
    return [
      mk({ name: '(예시) 표시 기준 개정', pub: a(-40), eff: a(20), grace: a(200), owner: '(예시) 품질팀', memo: '시행 전 재고 포장은 유예 끝날까지 소진' }),
      mk({ name: '(예시) 포장재 재질 표시 변경', pub: a(-10), eff: a(75), owner: '(예시) 디자인팀', memo: '도안 교체 일정 잡기' }),
      mk({ name: '(예시) 위생 교육 지침 개정', pub: a(5), eff: a(180), owner: '(예시) 생산팀', memo: '공포 예정 — 원문 나오면 다시 확인' }),
      mk({ name: '(예시) 수입 서류 양식 변경', pub: a(-400), eff: a(-200), grace: a(-20), owner: '(예시) 구매팀', memo: '대응 끝' })
    ];
  }
  function load(){ var s = store.get(null); if (!s || !Array.isArray(s.items)) return sample(); return s.items.slice(0, MAXN).map(mk).filter(function(x){ return x.name; }); }
  var items = load(), view = today().slice(0, 7), pick = '', edit = null, showPast = false;

  root.innerHTML =
    '<div class="rc-top"><button type="button" class="ndt-btn sm rc-prev" aria-label="이전 달">◀</button><b class="rc-month" aria-live="polite"></b>' +
      '<button type="button" class="ndt-btn sm rc-next" aria-label="다음 달">▶</button><button type="button" class="ndt-btn sm ghost rc-today">오늘</button></div>' +
    '<div class="rc-cal" role="group" aria-label="달력"></div>' +
    '<p class="rc-legend"><span class="rc-t pub">공</span> 공포 <span class="rc-t eff">시</span> 시행 <span class="rc-t grace">유</span> 유예 끝 · 날짜를 누르면 그날 일정</p>' +
    '<div class="rc-day" aria-live="polite"></div>' +
    '<div class="ndt-row"><button type="button" class="ndt-btn pri rc-new" aria-expanded="false">+ 개정 넣기</button><button type="button" class="ndt-btn rc-copy">다가오는 일정 복사</button><button type="button" class="ndt-btn rc-print">인쇄</button></div>' +
    '<div class="rc-slot"></div>' +
    '<p class="ndt-k rc-lh">다가오는 순</p><ul class="rc-list"></ul>' +
    '<button type="button" class="ndt-btn sm ghost rc-pastb" aria-expanded="false"></button><ul class="rc-list rc-past" hidden></ul>' +
    '<p class="rc-warn" role="alert" hidden></p>' +
    '<div class="rc-tail"><button type="button" class="ndt-btn sm ghost rc-sample">예시로 되돌리기</button><span class="ndt-muted">달력 날짜 기준(공휴일 계산 없음) · 날짜는 원문(관보·공고)으로 확인해 넣으세요 · 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { month: $('.rc-month'), cal: $('.rc-cal'), day: $('.rc-day'), slot: $('.rc-slot'), newb: $('.rc-new'), list: $('.rc-list'), pastb: $('.rc-pastb'), past: $('.rc-past'), warn: $('.rc-warn') };

  function dates(x){ return KINDS.filter(function(k){ return x[k[0]]; }).map(function(k){ return { k: k[0], label: k[1], d: x[k[0]] }; }); }
  function next(x){ var t = today(), f = dates(x).filter(function(d){ return d.d >= t; }).sort(function(a, b){ return a.d < b.d ? -1 : 1; }); return f[0] || null; }
  function isPast(x){ return x.done || !next(x); }
  function dd(d){ var n = NDT.diffDays(today(), d); return n < 0 ? { t: (-n) + '일 지남', c: 'gone' } : n === 0 ? { t: 'D-day', c: 'now' } : { t: 'D-' + n, c: n <= 30 ? 'soon' : 'ok' }; }
  function save(){ var ok = store.set({ items: items }); el.warn.hidden = !!ok; if (!ok) el.warn.textContent = '⚠ 이 브라우저에 저장하지 못했어요 · 창을 닫으면 넣은 내용이 사라질 수 있어요'; }
  function renderCal(){
    var y = +view.slice(0, 4), m = +view.slice(5, 7), first = new Date(y, m - 1, 1), start = NDT.addDays(view + '-01', -first.getDay()), t = today(), on = {};
    el.month.textContent = y + '년 ' + m + '월';
    items.forEach(function(x){ dates(x).forEach(function(d){ (on[d.d] = on[d.d] || []).push({ x: x, k: d.k }); }); });
    var h = '<div class="rc-wk" aria-hidden="true">' + '일월화수목금토'.split('').map(function(w, i){ return '<span class="' + (i === 0 ? 'sun' : i === 6 ? 'sat' : '') + '">' + w + '</span>'; }).join('') + '</div><div class="rc-grid">';
    for (var i = 0; i < 42; i++){
      var d = NDT.addDays(start, i), L = on[d] || [], other = d.slice(0, 7) !== view;
      if (i === 35 && other) break;
      h += '<button type="button" class="rc-d' + (other ? ' other' : '') + (d === t ? ' today' : '') + (d === pick ? ' pick' : '') + (L.length ? ' has' : '') + '" data-d="' + d + '" aria-pressed="' + (d === pick) + '" aria-label="' + NDT.dateKo(d, true) + (L.length ? ' 일정 ' + L.length + '개' : '') + '">' +
        '<span class="rc-n">' + (+d.slice(8)) + '</span><span class="rc-ts">' + L.slice(0, 3).map(function(o){ return '<span class="rc-t ' + o.k + (isPast(o.x) ? ' gone' : '') + '">' + KINDS.filter(function(k){ return k[0] === o.k; })[0][2] + '</span>'; }).join('') + (L.length > 3 ? '<span class="rc-more">+' + (L.length - 3) + '</span>' : '') + '</span></button>';
    }
    el.cal.innerHTML = h + '</div>';
  }
  function renderDay(){
    if (!pick){ el.day.innerHTML = ''; return; }
    var L = []; items.forEach(function(x){ dates(x).forEach(function(d){ if (d.d === pick) L.push({ x: x, d: d }); }); });
    el.day.innerHTML = '<div class="rc-dbox"><p class="rc-dh">' + NDT.dateKo(pick, true) + ' · ' + dd(pick).t + '</p>' + (L.length ? '<ul>' + L.map(function(o){
      return '<li><span class="rc-t ' + o.d.k + '">' + o.d.label + '</span> ' + NDT.esc(o.x.name) + (o.x.owner ? ' <span class="ndt-muted">· ' + NDT.esc(o.x.owner) + '</span>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="ndt-muted">이날은 일정이 없어요.</p>') + '</div>';
  }
  function cardHtml(x){
    if (edit && edit.id === x.id) return '<li class="rc-it rc-editing">' + formHtml() + '</li>';
    var nx = next(x), past = isPast(x);
    return '<li class="rc-it' + (past ? ' gone' : '') + '" data-id="' + x.id + '"><div class="rc-ih"><b class="rc-name">' + NDT.esc(x.name) + '</b>' +
      (x.done ? '<span class="rc-badge done">대응 끝남</span>' : nx ? '<span class="rc-badge ' + dd(nx.d).c + '">' + nx.label + ' ' + dd(nx.d).t + '</span>' : '<span class="rc-badge gone">모두 지남</span>') + '</div>' +
      '<div class="rc-ds">' + dates(x).map(function(d){ var q = dd(d.d); return '<button type="button" class="rc-chip ' + d.k + (q.c === 'gone' ? ' gone' : '') + '" data-d="' + d.d + '">' + d.label + ' ' + NDT.dateKo(d.d) + (d.d.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.d.slice(0, 4) : '') + ' · ' + q.t + '</button>'; }).join('') + '</div>' +
      ((x.pub && x.eff && x.eff < x.pub) || (x.grace && x.eff && x.grace < x.eff) ? '<p class="rc-chk">확인 필요 · 날짜 순서(공포 → 시행 → 유예 끝)가 맞는지 봐 주세요</p>' : '') +
      (x.owner || x.memo ? '<p class="rc-memo">' + (x.owner ? '<b>' + NDT.esc(x.owner) + '</b> ' : '') + NDT.esc(x.memo) + '</p>' : '') +
      '<div class="rc-acts"><label class="rc-ck"><input type="checkbox" class="rc-done"' + (x.done ? ' checked' : '') + '> 대응 끝남</label><button type="button" class="ndt-btn sm rc-edit">고치기</button><button type="button" class="ndt-btn sm rc-del">지우기</button></div></li>';
  }
  function formHtml(){
    var e = edit;
    return '<div class="rc-form" role="group" aria-label="' + (e.id === 'new' ? '개정 넣기' : '개정 고치기') + '">' +
      '<label class="rc-l"><span>개정 이름</span><input class="ndt-in rc-fn" maxlength="60" placeholder="예: 표시 기준 개정" value="' + NDT.esc(e.name) + '"></label>' +
      '<div class="rc-3"><label class="rc-l"><span>공포일</span><input type="date" class="ndt-in rc-fp" value="' + e.pub + '"></label>' +
      '<label class="rc-l"><span>시행일</span><input type="date" class="ndt-in rc-fe" value="' + e.eff + '"></label>' +
      '<label class="rc-l"><span>유예 끝 <small>(선택)</small></span><input type="date" class="ndt-in rc-fg" value="' + e.grace + '"></label></div>' +
      '<div class="rc-2"><label class="rc-l"><span>담당</span><input class="ndt-in rc-fo" maxlength="20" placeholder="예: 품질팀" value="' + NDT.esc(e.owner) + '"></label>' +
      '<label class="rc-l"><span>메모</span><input class="ndt-in rc-fm" maxlength="200" placeholder="예: 원문 링크·할 일" value="' + NDT.esc(e.memo) + '"></label></div>' +
      '<p class="rc-ferr" role="alert"></p><div class="ndt-row"><button type="button" class="ndt-btn pri rc-save">저장</button><button type="button" class="ndt-btn rc-cancel">취소</button></div></div>';
  }
  function sorted(){
    return items.slice().sort(function(a, b){
      var pa = isPast(a), pb = isPast(b); if (pa !== pb) return pa ? 1 : -1;
      if (pa){ var la = dates(a).map(function(d){ return d.d; }).sort().pop() || '', lb = dates(b).map(function(d){ return d.d; }).sort().pop() || ''; return la < lb ? 1 : -1; }
      var na = next(a).d, nb = next(b).d; return na < nb ? -1 : na > nb ? 1 : 0;
    });
  }
  function renderList(){
    var S = sorted(), up = S.filter(function(x){ return !isPast(x) || (edit && edit.id === x.id); }), past = S.filter(function(x){ return isPast(x) && !(edit && edit.id === x.id); });
    el.list.innerHTML = up.length ? up.map(cardHtml).join('') : '<li class="rc-none">다가오는 일정이 없어요. 「+ 개정 넣기」로 넣어 주세요.</li>';
    el.pastb.hidden = !past.length; el.pastb.textContent = (showPast ? '지난 것 접기' : '지난 것 ' + past.length + '개 보기');
    el.pastb.setAttribute('aria-expanded', String(showPast));
    el.past.hidden = !showPast || !past.length; el.past.innerHTML = showPast ? past.map(cardHtml).join('') : '';
    el.slot.innerHTML = edit && edit.id === 'new' ? formHtml() : '';
    el.newb.setAttribute('aria-expanded', String(!!(edit && edit.id === 'new')));
  }
  function renderAll(){ renderCal(); renderDay(); renderList(); }
  function form(){ return root.querySelector('.rc-form'); }
  function openForm(x){ edit = x ? { id: x.id, name: x.name, pub: x.pub, eff: x.eff, grace: x.grace, owner: x.owner, memo: x.memo } : { id: 'new', name: '', pub: '', eff: '', grace: '', owner: '', memo: '' }; renderList(); var f = form(); if (f){ f.querySelector('.rc-fn').focus(); if (f.scrollIntoView) f.scrollIntoView({ block: 'nearest' }); } }
  function commitForm(){
    var f = form(); if (!f) return;
    var v = function(c){ return f.querySelector(c).value; };
    var o = { name: v('.rc-fn'), pub: v('.rc-fp'), eff: v('.rc-fe'), grace: v('.rc-fg'), owner: v('.rc-fo'), memo: v('.rc-fm') }, err = f.querySelector('.rc-ferr');
    if (!o.name.trim()){ err.textContent = '개정 이름을 적어 주세요.'; f.querySelector('.rc-fn').focus(); return; }
    if (!okDate(o.pub) && !okDate(o.eff) && !okDate(o.grace)){ err.textContent = '날짜를 하나 이상 넣어 주세요(시행일 권장).'; f.querySelector('.rc-fe').focus(); return; }
    if (edit.id === 'new'){ if (items.length >= MAXN){ err.textContent = '일정은 ' + MAXN + '개까지예요.'; return; } var x = mk(o); items.push(x); }
    else { items = items.map(function(x){ return x.id === edit.id ? mk({ id: x.id, name: o.name, pub: o.pub, eff: o.eff, grace: o.grace, owner: o.owner, memo: o.memo, done: x.done }) : x; }); }
    var focusD = okDate(o.eff) || okDate(o.pub) || okDate(o.grace);
    edit = null; if (focusD){ view = focusD.slice(0, 7); pick = focusD; }
    renderAll(); save(); NDT.say('저장했어요');
  }
  function onClick(e){
    var t = e.target;
    if (t.closest('.rc-save')) return commitForm();
    if (t.closest('.rc-cancel')){ edit = null; renderList(); return; }
    var chip = t.closest('.rc-chip'); if (chip){ pick = chip.getAttribute('data-d'); view = pick.slice(0, 7); renderCal(); renderDay(); if (el.cal.scrollIntoView) el.cal.scrollIntoView({ block: 'nearest' }); return; }
    var li = t.closest('.rc-it'), x = li && items.filter(function(i){ return i.id === li.getAttribute('data-id'); })[0];
    if (!x) return;
    if (t.closest('.rc-edit')) return openForm(x);
    var del = t.closest('.rc-del');
    if (del) NDT.confirm2(del, '한 번 더 누르면 지워요', function(){ items = items.filter(function(i){ return i.id !== x.id; }); renderAll(); save(); NDT.say('지웠어요'); });
  }
  function onChange(e){
    if (!e.target.classList.contains('rc-done')) return;
    var li = e.target.closest('.rc-it'), id = li && li.getAttribute('data-id');
    items.forEach(function(i){ if (i.id === id) i.done = e.target.checked; });
    renderAll(); save(); NDT.say(e.target.checked ? '대응 끝남으로 옮겼어요' : '다가오는 순으로 돌렸어요');
  }
  [el.list, el.past, el.slot].forEach(function(n){ n.addEventListener('click', onClick); n.addEventListener('change', onChange); n.addEventListener('keydown', function(e){ if (e.key === 'Enter' && e.target.matches('.rc-form input')) { e.preventDefault(); commitForm(); } if (e.key === 'Escape' && edit){ edit = null; renderList(); } }); });
  el.cal.addEventListener('click', function(e){ var b = e.target.closest('.rc-d'); if (!b) return; var d = b.getAttribute('data-d'); pick = pick === d ? '' : d; if (d.slice(0, 7) !== view) view = d.slice(0, 7); renderCal(); renderDay(); });
  function shift(n){ var y = +view.slice(0, 4), m = +view.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; view = y + '-' + ('0' + (m + 1)).slice(-2); renderCal(); }
  $('.rc-prev').addEventListener('click', function(){ shift(-1); });
  $('.rc-next').addEventListener('click', function(){ shift(1); });
  $('.rc-today').addEventListener('click', function(){ view = today().slice(0, 7); pick = today(); renderCal(); renderDay(); });
  el.newb.addEventListener('click', function(){ if (edit && edit.id === 'new'){ edit = null; renderList(); } else openForm(null); });
  el.pastb.addEventListener('click', function(){ showPast = !showPast; renderList(); });
  $('.rc-copy').addEventListener('click', function(e){
    var up = sorted().filter(function(x){ return !isPast(x); });
    if (!up.length) return NDT.say('다가오는 일정이 없어요');
    var txt = '[시행일 대응 일정] ' + NDT.dateKo(today()) + ' 기준\n' + up.map(function(x){
      return '- ' + x.name + (x.owner ? ' (' + x.owner + ')' : '') + ' : ' + dates(x).map(function(d){ return d.label + ' ' + NDT.dateKo(d.d) + ' ' + dd(d.d).t; }).join(' / ');
    }).join('\n');
    NDT.copy(txt, { btn: e.currentTarget, fallbackParent: root });
  });
  $('.rc-print').addEventListener('click', function(){
    var box = document.createElement('div'); box.setAttribute('data-app', 'reg-calendar');
    var up = sorted();
    box.innerHTML = '<table class="rc-ptb"><thead><tr><th>개정</th><th>공포</th><th>시행</th><th>유예 끝</th><th>담당</th><th>상태</th></tr></thead><tbody>' + up.map(function(x){
      var f = function(d){ return d ? NDT.dateKo(d) + ' ' + d.slice(0, 4) + '<br><small>' + dd(d).t + '</small>' : ''; };
      return '<tr class="' + (isPast(x) ? 'gone' : '') + '"><td>' + NDT.esc(x.name) + (x.memo ? '<br><small>' + NDT.esc(x.memo) + '</small>' : '') + '</td><td>' + f(x.pub) + '</td><td>' + f(x.eff) + '</td><td>' + f(x.grace) + '</td><td>' + NDT.esc(x.owner) + '</td><td>' + (x.done ? '대응 끝남' : isPast(x) ? '모두 지남' : '진행') + '</td></tr>';
    }).join('') + '</tbody></table>';
    NDT.print(box, '시행일 대응 일정 (' + NDT.dateKo(today()) + ' 기준)');
  });
  $('.rc-sample').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 예시로', function(){ items = sample(); edit = null; pick = ''; view = today().slice(0, 7); renderAll(); save(); NDT.say('예시로 되돌렸어요'); }); });
  NDT.onNewDay(function(){ renderAll(); });
  renderAll();
});
