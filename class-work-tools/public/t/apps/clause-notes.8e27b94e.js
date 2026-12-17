/* 근거 조항 메모 사전 — 실제로 쓰는 최소 기능판
   자주 찾는 조항의 이름·분류·원문·쉬운 요약·출처 주소·확인한 날을 저장 → 낱말로 찾기(형광펜) · 분류 칩
   · 확인한 지 오래된 조항(기준 90/180/365일)은 「다시 확인 필요」 · 「오늘 다시 확인함」 · 「복사」(원문+요약+출처+확인일) · 인쇄
   · 출처 주소는 http(s)만 링크로 · 내 브라우저에 저장 · 예시로 되돌리기
   ⛔ 도구는 조항이 지금도 유효한지 판단하지 않음 — 확인한 날만 기록하고 오래되면 다시 보라고 알림 */
NDT.register('clause-notes', function(root, NDT){
  var store = NDT.store('clause-notes');
  var MAXN = 300, IDRX = /^[a-z0-9]{4,24}$/;
  function today(){ return NDT.dayKey(); }
  function okDate(s){ return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && NDT.addDays(s, 0) === s ? s : ''; }
  function okUrl(u){ u = String(u || '').trim(); return /^https?:\/\/[^\s<>"]+$/i.test(u) ? u : ''; }
  function mk(o){
    return { id: o.id && IDRX.test(o.id) ? o.id : NDT.uid(), title: String(o.title || '').trim().slice(0, 80), cat: String(o.cat || '').trim().slice(0, 12) || '기타',
      text: String(o.text || '').replace(/\r\n?/g, '\n').trim().slice(0, 4000), sum: String(o.sum || '').trim().slice(0, 600), url: String(o.url || '').trim().slice(0, 300), checked: okDate(o.checked) };
  }
  function sample(){
    var t = today();
    return [
      mk({ title: '(예시) 사내 출장 규정 제5조(숙박비)', cat: '사내 규정', text: '(예시) 출장 숙박비는 1박 기준 금액 안에서 실비로 정산한다. 영수증이 없으면 정산하지 않는다.', sum: '숙박은 정해진 금액 안에서 쓴 만큼 · 영수증 꼭 받기', url: '', checked: NDT.addDays(t, -20) }),
      mk({ title: '(예시) 위생 관리 규정 제3조(손 씻기)', cat: '사내 규정', text: '(예시) 작업장에 들어가기 전 40초 이상 손을 씻고 소독한다.', sum: '들어가기 전 손 씻기 + 소독', url: '', checked: NDT.addDays(t, -200) }),
      mk({ title: '(예시) 식품 표시 관련 조항', cat: '법령', text: '(원문을 여기에 붙여 넣으세요 — 예시는 비워 둠)', sum: '(예시) 우리 제품 라벨에 해당하는 부분만 한 줄로', url: 'https://www.law.go.kr/', checked: NDT.addDays(t, -400) }),
      mk({ title: '(예시) 거래처 표준 계약서 제9조(납품 지연)', cat: '계약', text: '(예시) 납품이 늦어지면 미리 서면으로 알리고 새 납품일을 정한다.', sum: '늦어지면 먼저 문서로 알리기', url: '', checked: NDT.addDays(t, -5) })
    ];
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.items)) return { items: sample(), stale: 180 };
    var seen = {}, out = [];
    s.items.slice(0, MAXN).forEach(function(x){ if (!x) return; var it = mk(x); if (seen[it.id]) it.id = NDT.uid(); seen[it.id] = 1; if (it.title) out.push(it); });
    return { items: out, stale: [90, 180, 365].indexOf(s.stale) >= 0 ? s.stale : 180 };
  }
  var st = load(), cat = '', query = '', open = {}, edit = null;

  root.innerHTML =
    '<div class="cn-top"><input type="search" class="ndt-in cn-find" maxlength="40" placeholder="찾기 · 예: 숙박, 제5조, 손 씻기" aria-label="조항 찾기" autocomplete="off"><button type="button" class="ndt-btn pri cn-new" aria-expanded="false">+ 새 조항</button></div>' +
    '<div class="cn-chips" role="group" aria-label="분류로 걸러 보기"></div>' +
    '<div class="cn-bar"><span class="cn-info" aria-live="polite"></span><label class="cn-st">다시 확인 기준 <select class="ndt-in cn-stale" aria-label="다시 확인 기준"><option value="90">90일</option><option value="180">180일</option><option value="365">1년</option></select></label></div>' +
    '<div class="cn-slot"></div><ul class="cn-list"></ul>' +
    '<div class="ndt-row"><button type="button" class="ndt-btn cn-print">보이는 조항 인쇄</button></div>' +
    '<p class="cn-warn" role="alert" hidden></p>' +
    '<div class="cn-tail"><button type="button" class="ndt-btn sm ghost cn-sample">예시로 되돌리기</button><span class="ndt-muted">조항이 지금도 맞는지는 출처 원문으로 확인해요 · 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { find: $('.cn-find'), newb: $('.cn-new'), chips: $('.cn-chips'), info: $('.cn-info'), stale: $('.cn-stale'), slot: $('.cn-slot'), list: $('.cn-list'), warn: $('.cn-warn') };

  function save(){ var ok = store.set(st); el.warn.hidden = !!ok; if (!ok) el.warn.textContent = '⚠ 이 브라우저에 저장하지 못했어요 · 창을 닫으면 넣은 내용이 사라질 수 있어요'; }
  function low(s){ return String(s).replace(/[A-Z]/g, function(c){ return c.toLowerCase(); }); }
  function toks(){ return low(query).split(/\s+/).filter(Boolean); }
  function hits(x, ts){ var h = low(x.title + x.cat + x.text + x.sum + x.url).replace(/\s+/g, ''); return ts.every(function(t){ return h.indexOf(t) >= 0; }); }
  function hl(text, ts){
    text = String(text); if (!ts.length) return NDT.esc(text);
    var l = low(text), comp = '', map = [], marks = [];
    for (var k = 0; k < l.length; k++) if (!/\s/.test(l.charAt(k))){ map.push(k); comp += l.charAt(k); }
    ts.forEach(function(t){ var i = 0; while ((i = comp.indexOf(t, i)) >= 0){ marks.push([map[i], map[i + t.length - 1] + 1]); i += t.length; } });
    if (!marks.length) return NDT.esc(text);
    marks.sort(function(a, b){ return a[0] - b[0] || b[1] - a[1]; });
    var out = '', pos = 0;
    marks.forEach(function(m){ if (m[1] <= pos) return; var s = Math.max(m[0], pos); out += NDT.esc(text.slice(pos, s)) + '<mark>' + NDT.esc(text.slice(s, m[1])) + '</mark>'; pos = m[1]; });
    return out + NDT.esc(text.slice(pos));
  }
  function age(x){ return x.checked ? NDT.diffDays(x.checked, today()) : null; }
  function isStale(x){ var a = age(x); return a == null || a > st.stale; }
  function visible(){ var ts = toks(); return st.items.filter(function(x){ return ((!cat || x.cat === cat) && hits(x, ts)) || (edit && edit.id === x.id); }); }
  function cats(){ var n = {}, L = []; st.items.forEach(function(x){ if (!(x.cat in n)){ n[x.cat] = 0; L.push(x.cat); } n[x.cat]++; }); return L.map(function(c){ return [c, n[c]]; }); }
  function formHtml(){
    var e = edit;
    return '<div class="cn-form" role="group" aria-label="' + (e.id === 'new' ? '새 조항 넣기' : '조항 고치기') + '">' +
      '<label class="cn-l"><span>조항 이름</span><input class="ndt-in cn-ft" maxlength="80" placeholder="예: 출장 규정 제5조(숙박비)" value="' + NDT.esc(e.title) + '"></label>' +
      '<div class="cn-2"><label class="cn-l"><span>분류</span><input class="ndt-in cn-fc" maxlength="12" placeholder="예: 사내 규정" value="' + NDT.esc(e.cat) + '"></label>' +
      '<label class="cn-l"><span>확인한 날</span><input type="date" class="ndt-in cn-fd" value="' + NDT.esc(e.checked) + '"></label></div>' +
      '<label class="cn-l"><span>원문 <small>(복사해 그대로)</small></span><textarea class="ndt-in cn-fx" rows="4">' + NDT.esc(e.text) + '</textarea></label>' +
      '<label class="cn-l"><span>쉬운 요약 <small>(내 말로 한두 줄)</small></span><textarea class="ndt-in cn-fs" rows="2">' + NDT.esc(e.sum) + '</textarea></label>' +
      '<label class="cn-l"><span>출처 주소 <small>(https://…)</small></span><input class="ndt-in cn-fu" maxlength="300" inputmode="url" placeholder="https://" value="' + NDT.esc(e.url) + '"></label>' +
      '<p class="cn-ferr" role="alert"></p><div class="ndt-row"><button type="button" class="ndt-btn pri cn-save">저장</button><button type="button" class="ndt-btn cn-cancel">취소</button></div></div>';
  }
  function itemHtml(x, ts){
    if (edit && edit.id === x.id) return '<li class="cn-it cn-editing" data-id="' + x.id + '">' + formHtml() + '</li>';
    var on = !!open[x.id], a = age(x), stale = isStale(x), u = okUrl(x.url);
    return '<li class="cn-it' + (on ? ' open' : '') + '" data-id="' + x.id + '"><div class="cn-row"><button type="button" class="cn-qb" aria-expanded="' + on + '">' +
      '<span class="cn-cat">' + hl(x.cat, ts) + '</span><span class="cn-tt">' + hl(x.title, ts) + '</span>' +
      '<span class="cn-sm">' + (x.sum ? hl(x.sum, ts) : '<i>요약 없음</i>') + '</span></button>' +
      '<span class="cn-age ' + (stale ? 'stale' : '') + '">' + (a == null ? '확인한 날 없음' : stale ? '다시 확인 필요 · ' + a + '일 전' : a === 0 ? '오늘 확인' : a + '일 전 확인') + '</span></div>' +
      '<div class="cn-body"' + (on ? '' : ' hidden') + '>' +
        (x.text ? '<p class="cn-x">' + hl(x.text, ts) + '</p>' : '') +
        '<p class="cn-meta">' + (u ? '출처 <a href="' + NDT.esc(u) + '" target="_blank" rel="noopener noreferrer">' + hl(u, ts) + '</a>' : x.url ? '출처 ' + hl(x.url, ts) : '<span class="cn-nou">출처 주소 없음</span>') + (x.checked ? ' · 확인한 날 ' + NDT.esc(x.checked) : '') + '</p>' +
        '<div class="cn-acts"><button type="button" class="ndt-btn sm cn-copy">복사</button><button type="button" class="ndt-btn sm cn-ok">오늘 다시 확인함</button><button type="button" class="ndt-btn sm cn-edit">고치기</button><button type="button" class="ndt-btn sm cn-del">지우기</button></div></div></li>';
  }
  function render(){
    var cs = cats(); if (cat && !cs.some(function(c){ return c[0] === cat; })) cat = '';
    el.chips.innerHTML = '<button type="button" class="cn-chip" data-c="" aria-pressed="' + !cat + '">전체 <i>' + st.items.length + '</i></button>' + cs.map(function(c){ return '<button type="button" class="cn-chip" data-c="' + NDT.esc(c[0]) + '" aria-pressed="' + (cat === c[0]) + '">' + NDT.esc(c[0]) + ' <i>' + c[1] + '</i></button>'; }).join('');
    var ts = toks(), vis = visible(), nst = st.items.filter(isStale).length;
    el.list.innerHTML = vis.length ? vis.map(function(x){ return itemHtml(x, ts); }).join('') : '<li class="cn-none">' + (st.items.length ? '찾는 조항이 없어요.' : '조항이 없어요. 「+ 새 조항」으로 자주 찾는 조항을 넣어 두세요.') + '</li>';
    el.info.textContent = (query ? '‘' + query + '’ 찾은 조항 ' + vis.length + '개' : '조항 ' + vis.length + '개') + (nst ? ' · 다시 확인 필요 ' + nst + '개' : '');
    el.slot.innerHTML = edit && edit.id === 'new' ? formHtml() : '';
    el.newb.setAttribute('aria-expanded', String(!!(edit && edit.id === 'new')));
    el.stale.value = String(st.stale);
  }
  function byId(id){ return st.items.filter(function(x){ return x.id === id; })[0]; }
  function openForm(x){
    edit = x ? { id: x.id, title: x.title, cat: x.cat, text: x.text, sum: x.sum, url: x.url, checked: x.checked } : { id: 'new', title: '', cat: cat || '', text: '', sum: '', url: '', checked: today() };
    render(); var f = root.querySelector('.cn-form'); if (f){ f.querySelector('.cn-ft').focus(); if (f.scrollIntoView) f.scrollIntoView({ block: 'nearest' }); }
  }
  function commit(){
    var f = root.querySelector('.cn-form'); if (!f) return;
    var v = function(c){ return f.querySelector(c).value; }, err = f.querySelector('.cn-ferr');
    var o = { title: v('.cn-ft'), cat: v('.cn-fc'), text: v('.cn-fx'), sum: v('.cn-fs'), url: v('.cn-fu'), checked: v('.cn-fd') };
    if (!o.title.trim()){ err.textContent = '조항 이름을 적어 주세요.'; f.querySelector('.cn-ft').focus(); return; }
    if (o.url.trim() && !okUrl(o.url)){ err.textContent = '출처 주소는 http:// 또는 https:// 로 시작해야 해요. 주소를 고치거나 칸을 비워 주세요.'; f.querySelector('.cn-fu').focus(); return; }
    if (edit.id === 'new'){ if (st.items.length >= MAXN){ err.textContent = '조항은 ' + MAXN + '개까지예요.'; return; } var x = mk(o); st.items.unshift(x); open[x.id] = true; }
    else st.items = st.items.map(function(x){ if (x.id !== edit.id) return x; o.id = x.id; return mk(o); });
    edit = null; render(); save(); NDT.say('저장했어요');
  }
  el.find.addEventListener('input', function(){ query = el.find.value.trim().slice(0, 40); open = {}; var v = visible(); if (query && v.length <= 3) v.forEach(function(x){ open[x.id] = true; }); render(); });
  el.chips.addEventListener('click', function(e){ var b = e.target.closest('.cn-chip'); if (!b) return; cat = b.getAttribute('data-c'); render(); });
  el.stale.addEventListener('change', function(){ st.stale = +el.stale.value || 180; render(); save(); });
  el.newb.addEventListener('click', function(){ if (edit && edit.id === 'new'){ edit = null; render(); } else openForm(null); });
  function onClick(e){
    var t = e.target;
    if (t.closest('.cn-save')) return commit();
    if (t.closest('.cn-cancel')){ edit = null; render(); return; }
    var li = t.closest('.cn-it'), x = li && byId(li.getAttribute('data-id')); if (!x) return;
    if (t.closest('.cn-qb')){ open[x.id] = !open[x.id]; render(); return; }
    if (t.closest('.cn-edit')) return openForm(x);
    if (t.closest('.cn-ok')){ x.checked = today(); render(); save(); NDT.say('오늘 확인한 것으로 적었어요'); return; }
    var cp = t.closest('.cn-copy');
    if (cp){ NDT.copy('[' + x.title + ']\n' + (x.text ? x.text + '\n' : '') + (x.sum ? '요약: ' + x.sum + '\n' : '') + (x.url ? '출처: ' + x.url + '\n' : '') + (x.checked ? '확인한 날: ' + x.checked : '확인한 날: 없음'), { btn: cp, fallbackParent: li }); return; }
    var del = t.closest('.cn-del');
    if (del) NDT.confirm2(del, '한 번 더 누르면 지워요', function(){ st.items = st.items.filter(function(i){ return i.id !== x.id; }); render(); save(); NDT.say('지웠어요'); });
  }
  [el.list, el.slot].forEach(function(n){ n.addEventListener('click', onClick); n.addEventListener('keydown', function(e){ if (e.key === 'Escape' && edit){ edit = null; render(); } if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && edit){ e.preventDefault(); commit(); } }); });
  $('.cn-print').addEventListener('click', function(){
    var vis = visible(); if (!vis.length) return NDT.say('인쇄할 조항이 없어요');
    var box = document.createElement('div'); box.setAttribute('data-app', 'clause-notes');
    box.innerHTML = '<ul class="cn-list cn-plist">' + vis.map(function(x){ return '<li class="cn-it"><p class="cn-tt"><span class="cn-cat">' + NDT.esc(x.cat) + '</span> ' + NDT.esc(x.title) + '</p>' + (x.text ? '<p class="cn-x">' + NDT.esc(x.text) + '</p>' : '') + (x.sum ? '<p class="cn-sm2">요약: ' + NDT.esc(x.sum) + '</p>' : '') + '<p class="cn-meta">' + (x.url ? '출처 ' + NDT.esc(x.url) + ' · ' : '') + '확인한 날 ' + (x.checked || '없음') + (isStale(x) ? ' · 다시 확인 필요' : '') + '</p></li>'; }).join('') + '</ul>';
    NDT.print(box, '근거 조항 메모 (' + NDT.dateKo(today()) + ' 기준)');
  });
  $('.cn-sample').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 예시로', function(){ st = { items: sample(), stale: 180 }; edit = null; open = {}; cat = ''; query = ''; el.find.value = ''; render(); save(); NDT.say('예시로 되돌렸어요'); }); });
  NDT.onNewDay(function(){ render(); });
  render();
});
