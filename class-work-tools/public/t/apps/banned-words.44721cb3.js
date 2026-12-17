/* 금지 표현 점검기 — 실제로 쓰는 최소 기능판
   내가 넣은 금지·주의 표현 목록으로 광고·상세페이지 문구를 훑어 걸린 곳에 색 표시(금지 = 빨강, 주의 = 노랑)
   · 띄어쓰기가 달라도 찾기 · 표현마다 몇 곳·대체 표현·메모 · 「이것만 바꾸기」(되돌리기 1번) · 「대체 표현 넣은 글 만들기」 → 복사
   · 표현 목록 고치기(줄 추가·지우기·여러 줄 한 번에 넣기) · 내 브라우저에 저장 · 예시로 되돌리기
   ⛔ 도구는 법 위반 여부를 판단하지 않음 — 걸린 곳은 「확인 필요」까지만 */
NDT.register('banned-words', function(root, NDT){
  var store = NDT.store('banned-words');
  var MAXT = 20000, MAXN = 200;
  var DICT = [
    ['100% 천연', 'ban', '천연 원료를 담은', '(예시) 근거 자료가 없으면 쓰지 않기'],
    ['치료', 'ban', '', '(예시) 질병 관련 표현 — 담당자 확인'],
    ['부작용 없는', 'ban', '', '(예시) 단정 표현 — 담당자 확인'],
    ['최고', 'warn', '좋은 / 자신 있게 권하는', '(예시) 비교 근거가 있으면 출처와 함께'],
    ['1등', 'warn', '인기', '(예시) 순위 근거(조사 기관·기간) 확인'],
    ['무조건', 'warn', '대부분', '(예시) 단정 표현 줄이기'],
    ['단 하루', 'warn', '기간 한정', '(예시) 실제 행사 기간과 맞는지 확인']
  ];
  var TEXT = '(예시) 상세페이지 문구\n우리 농장 사과로 만든 100% 천연 사과잼! 온라인 1등 사과잼을 소개해요.\n최고 품질의 사과만 골라 아이부터 어른까지 무조건 좋아하는 맛, 부작용 없는 건강 간식이에요.\n단 하루 특가로 최고 맛을 만나 보세요.';
  function mk(w, g, alt, note){ return { id: NDT.uid(), w: String(w || '').trim().slice(0, 40), g: g === 'ban' ? 'ban' : 'warn', alt: String(alt || '').trim().slice(0, 80), note: String(note || '').trim().slice(0, 80) }; }
  function sample(){ return { dict: DICT.map(function(x){ return mk(x[0], x[1], x[2], x[3]); }), text: TEXT, sp: true }; }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.dict) || typeof s.text !== 'string') return sample();
    return { dict: s.dict.slice(0, MAXN).map(function(x){ return mk(x && x.w, x && x.g, x && x.alt, x && x.note); }), text: s.text.slice(0, MAXT), sp: s.sp !== false };
  }
  var st = load(), found = [], undo = null, timer = 0;

  root.innerHTML =
    '<label class="bw-l"><span>점검할 문구 <small>광고·상세페이지·안내문을 붙여 넣으세요</small></span><textarea class="ndt-in bw-text" rows="6"></textarea></label>' +
    '<label class="bw-ck"><input type="checkbox" class="bw-sp"> 띄어쓰기가 달라도 찾기 <small>(「부작용없는」도 「부작용 없는」으로)</small></label>' +
    '<p class="bw-sum" aria-live="polite"></p>' +
    '<div class="bw-view" aria-label="걸린 곳 표시"></div>' +
    '<ul class="bw-hits"></ul>' +
    '<div class="ndt-row"><button type="button" class="ndt-btn pri bw-make">대체 표현 넣은 글 만들기</button><button type="button" class="ndt-btn bw-undo" hidden>방금 바꾼 것 되돌리기</button></div>' +
    '<div class="bw-res" hidden><p class="ndt-k">대체 표현을 넣은 글 <small>(대체 표현이 없는 곳은 그대로 · 조사(을/를·의)가 어색한 곳은 직접 다듬어 주세요)</small></p><textarea class="ndt-in bw-out" rows="5" readonly></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn bw-copy">고친 글 복사</button><button type="button" class="ndt-btn bw-use">이 글로 다시 점검</button></div></div>' +
    '<details class="bw-dict"><summary>금지·주의 표현 목록 <b class="bw-dn"></b> — 고치기</summary>' +
      '<p class="ndt-muted">대체 표현이 여러 개면 「/」로 나눠 적어요(첫 번째로 바꿔요). 목록은 우리 회사 기준으로 직접 채우세요.</p>' +
      '<div class="bw-rows"></div>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm bw-add">+ 표현 추가</button></div>' +
      '<label class="bw-l"><span>여러 줄 한 번에 넣기 <small>줄마다 「표현, 금지 또는 주의, 대체 표현, 메모」 · 쉼표나 탭으로 나눠요</small></span><textarea class="ndt-in bw-bulk" rows="3" placeholder="예: 특효, 금지, , 효능 표현 확인"></textarea></label>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm bw-bulkb">목록에 넣기</button></div>' +
    '</details>' +
    '<p class="bw-warn" role="alert" hidden></p>' +
    '<div class="bw-tail"><button type="button" class="ndt-btn sm ghost bw-sample">예시로 되돌리기</button>' +
      '<span class="ndt-muted">걸린 곳은 「확인 필요」 표시예요 · 쓸 수 있는지는 담당자가 원문 기준으로 판단해요 · 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { text: $('.bw-text'), sp: $('.bw-sp'), sum: $('.bw-sum'), view: $('.bw-view'), hits: $('.bw-hits'), undo: $('.bw-undo'), res: $('.bw-res'), out: $('.bw-out'), rows: $('.bw-rows'), dn: $('.bw-dn'), bulk: $('.bw-bulk'), warn: $('.bw-warn') };

  function low(s){ return String(s).replace(/[A-Z]/g, function(c){ return c.toLowerCase(); }); }
  // 걸린 곳 찾기 → [{s, e, d(표현)}] — 긴 표현부터, 겹치면 먼저 잡힌 긴 표현이 이김
  function scan(text){
    var l = low(text), comp = '', map = [], taken = [], out = [];
    if (st.sp) for (var k = 0; k < l.length; k++) if (!/\s/.test(l.charAt(k))){ map.push(k); comp += l.charAt(k); }
    var list = st.dict.filter(function(d){ return d.w; }).slice().sort(function(a, b){ return b.w.length - a.w.length; });
    list.forEach(function(d){
      var key = low(st.sp ? d.w.replace(/\s+/g, '') : d.w), hay = st.sp ? comp : l, i = 0;
      if (!key) return;
      while ((i = hay.indexOf(key, i)) >= 0){
        var s = st.sp ? map[i] : i, e = st.sp ? map[i + key.length - 1] + 1 : i + key.length;
        if (!taken.some(function(t){ return s < t[1] && e > t[0]; })){ taken.push([s, e]); out.push({ s: s, e: e, d: d }); }
        i += key.length;
      }
    });
    return out.sort(function(a, b){ return a.s - b.s; });
  }
  function firstAlt(d){ return String(d.alt || '').split('/')[0].trim(); }
  function replaced(text, list, only){
    var t = text;
    list.slice().sort(function(a, b){ return b.s - a.s; }).forEach(function(h){ if ((only && h.d !== only) || !firstAlt(h.d)) return; t = t.slice(0, h.s) + firstAlt(h.d) + t.slice(h.e); });
    return t;
  }
  function render(){
    found = scan(st.text);
    var ban = found.filter(function(h){ return h.d.g === 'ban'; }).length, warn = found.length - ban;
    el.sum.innerHTML = !st.text.trim() ? '문구를 붙여 넣으면 목록의 표현을 찾아 표시해요.'
      : !found.length ? '<span class="bw-ok">목록의 표현이 하나도 없어요.</span> 목록에 없는 표현은 따로 확인해 주세요.'
      : '<span class="bw-k ban">금지 ' + ban + '곳</span> <span class="bw-k warn">주의 ' + warn + '곳</span> — 걸린 곳은 <b>확인 필요</b>예요.';
    var h = '', pos = 0;
    found.forEach(function(f){ h += NDT.esc(st.text.slice(pos, f.s)) + '<mark class="' + f.d.g + '" title="' + NDT.esc((f.d.g === 'ban' ? '금지' : '주의') + (f.d.alt ? ' · 대체: ' + f.d.alt : '')) + '">' + NDT.esc(st.text.slice(f.s, f.e)) + '</mark>'; pos = f.e; });
    el.view.innerHTML = h + NDT.esc(st.text.slice(pos));
    el.view.hidden = !st.text.trim();
    var by = [];
    found.forEach(function(f){ var g = by.filter(function(x){ return x.d === f.d; })[0]; if (g) g.n++; else by.push({ d: f.d, n: 1 }); });
    by.sort(function(a, b){ return (a.d.g === 'ban' ? 0 : 1) - (b.d.g === 'ban' ? 0 : 1) || b.n - a.n; });
    el.hits.innerHTML = by.map(function(g, i){
      return '<li class="bw-hit ' + g.d.g + '"><div class="bw-hl"><span class="bw-k ' + g.d.g + '">' + (g.d.g === 'ban' ? '금지' : '주의') + '</span> <b>「' + NDT.esc(g.d.w) + '」</b> ' + g.n + '곳</div>' +
        '<div class="bw-hd">' + (g.d.alt ? '대체: ' + NDT.esc(g.d.alt) : '<span class="bw-no">대체 표현 없음 — 직접 고치기</span>') + (g.d.note ? '<br><span class="ndt-muted">' + NDT.esc(g.d.note) + '</span>' : '') + '</div>' +
        (g.d.alt ? '<button type="button" class="ndt-btn sm bw-one" data-i="' + i + '">이것만 바꾸기</button>' : '') + '</li>';
    }).join('');
    el.hits.__by = by;
    el.dn.textContent = st.dict.length + '개';
  }
  function rowHtml(d){
    return '<div class="bw-row" data-id="' + d.id + '">' +
      '<input class="ndt-in bw-w" maxlength="40" placeholder="표현" aria-label="표현" value="' + NDT.esc(d.w) + '">' +
      '<select class="ndt-in bw-g" aria-label="구분"><option value="ban"' + (d.g === 'ban' ? ' selected' : '') + '>금지</option><option value="warn"' + (d.g === 'warn' ? ' selected' : '') + '>주의</option></select>' +
      '<input class="ndt-in bw-a" maxlength="80" placeholder="대체 표현" aria-label="대체 표현" value="' + NDT.esc(d.alt) + '">' +
      '<input class="ndt-in bw-n" maxlength="80" placeholder="메모(근거·담당)" aria-label="메모" value="' + NDT.esc(d.note) + '">' +
      '<button type="button" class="ndt-btn sm bw-del" aria-label="이 표현 지우기">✕</button></div>';
  }
  function renderRows(){ el.rows.innerHTML = st.dict.map(rowHtml).join(''); }
  function save(){ var ok = store.set(st); el.warn.hidden = !!ok; if (!ok) el.warn.textContent = '⚠ 이 브라우저에 저장하지 못했어요 · 창을 닫으면 넣은 내용이 사라질 수 있어요'; }
  function later(){ clearTimeout(timer); timer = setTimeout(function(){ render(); save(); }, 200); }
  function byId(id){ for (var i = 0; i < st.dict.length; i++) if (st.dict[i].id === id) return st.dict[i]; return null; }
  function setText(t){ st.text = t.slice(0, MAXT); el.text.value = st.text; render(); save(); }

  el.text.addEventListener('input', function(){ st.text = el.text.value.slice(0, MAXT); undo = null; el.undo.hidden = true; later(); });
  el.sp.addEventListener('change', function(){ st.sp = el.sp.checked; render(); save(); });
  el.rows.addEventListener('input', function(e){
    var r = e.target.closest('.bw-row'), d = r && byId(r.getAttribute('data-id')); if (!d) return;
    if (e.target.classList.contains('bw-w')) d.w = e.target.value.trim().slice(0, 40);
    else if (e.target.classList.contains('bw-a')) d.alt = e.target.value.trim().slice(0, 80);
    else if (e.target.classList.contains('bw-n')) d.note = e.target.value.trim().slice(0, 80);
    later();
  });
  el.rows.addEventListener('change', function(e){ if (!e.target.classList.contains('bw-g')) return; var d = byId(e.target.closest('.bw-row').getAttribute('data-id')); if (d){ d.g = e.target.value === 'ban' ? 'ban' : 'warn'; render(); save(); } });
  el.rows.addEventListener('click', function(e){
    var b = e.target.closest('.bw-del'); if (!b) return;
    NDT.confirm2(b, '지울까요?', function(){ var id = b.closest('.bw-row').getAttribute('data-id'); st.dict = st.dict.filter(function(d){ return d.id !== id; }); renderRows(); render(); save(); NDT.say('표현을 지웠어요'); });
  });
  $('.bw-add').addEventListener('click', function(){
    if (st.dict.length >= MAXN) return NDT.say('표현은 ' + MAXN + '개까지예요');
    st.dict.push(mk('', 'warn', '', '')); renderRows(); save();
    var ins = el.rows.querySelectorAll('.bw-w'); if (ins.length) ins[ins.length - 1].focus();
  });
  $('.bw-bulkb').addEventListener('click', function(){
    var rows = NDT.parseTable(el.bulk.value), n = 0;
    rows.forEach(function(r){
      var w = (r[0] || '').trim(); if (!w || /^표현$/.test(w) || st.dict.length >= MAXN) return;
      if (st.dict.some(function(d){ return d.w === w; })) return;
      st.dict.push(mk(w, /금지|ban/i.test(r[1] || '') ? 'ban' : 'warn', r[2], r[3])); n++;
    });
    el.bulk.value = ''; renderRows(); render(); save(); NDT.say(n ? '표현 ' + n + '개를 넣었어요' : '새로 넣은 표현이 없어요(빈 줄·이미 있는 표현은 건너뜀)');
  });
  el.hits.addEventListener('click', function(e){
    var b = e.target.closest('.bw-one'); if (!b) return;
    var g = el.hits.__by[+b.getAttribute('data-i')]; if (!g) return;
    undo = st.text; setText(replaced(st.text, found, g.d)); el.undo.hidden = false;
    NDT.say(NDT.josa('「' + g.d.w + '」', '을/를') + ' ' + NDT.josa('「' + firstAlt(g.d) + '」', '로') + ' 바꿨어요');
  });
  el.undo.addEventListener('click', function(){ if (undo == null) return; setText(undo); undo = null; el.undo.hidden = true; NDT.say('되돌렸어요'); });
  $('.bw-make').addEventListener('click', function(){
    render(); if (!st.text.trim()) return NDT.say('점검할 문구가 없어요');
    el.out.value = replaced(st.text, found, null); el.res.hidden = false;
    var left = found.filter(function(h){ return !firstAlt(h.d); }).length;
    NDT.say(left ? '대체 표현을 넣었어요 · 대체 표현이 없는 ' + left + '곳은 직접 고쳐 주세요' : '대체 표현을 넣었어요');
  });
  $('.bw-copy').addEventListener('click', function(e){ NDT.copy(el.out.value, { btn: e.currentTarget, fallbackParent: el.res }); });
  $('.bw-use').addEventListener('click', function(){ undo = st.text; setText(el.out.value); el.undo.hidden = false; el.res.hidden = true; el.text.focus(); });
  $('.bw-sample').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 예시로', function(){ st = sample(); el.text.value = st.text; el.sp.checked = st.sp; el.res.hidden = true; undo = null; el.undo.hidden = true; renderRows(); render(); save(); NDT.say('예시로 되돌렸어요'); }); });
  el.text.value = st.text; el.sp.checked = st.sp; renderRows(); render();
});
