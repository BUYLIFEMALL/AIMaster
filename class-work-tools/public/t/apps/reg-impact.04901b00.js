/* 개정 영향 표 — 실제로 쓰는 최소 기능판
   개정 항목(줄) × 우리 제품·업무(칸) 표에서 영향 있는 칸을 눌러 ✓ → 그 칸의 할 일·마감(기본 = 항목 시행일)·끝남
   → 「제품별 할 일」 마감 가까운 순 · D-숫자 · 지난 마감 빨강 · 엑셀에서 붙여넣기(제품 목록·개정 항목 목록) · CSV · 인쇄 · 요약 복사
   ⛔ 영향이 있는지는 사람이 판단(도구는 체크한 것을 모아 보여 줄 뿐) · 날짜는 달력 날짜 기준 */
NDT.register('reg-impact', function(root, NDT){
  var store = NDT.store('reg-impact');
  var MAXI = 30, MAXP = 40;
  function today(){ return NDT.dayKey(); }
  function sample(){
    var t = today(), I = [], P = [], C = {};
    [['(예시) 표시 글자 크기 기준 변경', 45], ['(예시) 포장재 재질 표시 방법 변경', 90], ['(예시) 보관 방법 문구 통일', 20]].forEach(function(x){ I.push({ id: NDT.uid(), name: x[0], due: NDT.addDays(t, x[1]) }); });
    ['(예시) 쿠키 200g', '(예시) 딸기잼 300g', '(예시) 간장 소스 1L'].forEach(function(n){ P.push({ id: NDT.uid(), name: n }); });
    function on(i, p, todo, dd, done){ C[I[i].id + '|' + P[p].id] = { todo: todo, due: dd == null ? '' : NDT.addDays(t, dd), done: !!done }; }
    on(0, 0, '포장 시안 글자 크기 다시 잡기', 30); on(0, 1, '라벨 인쇄 업체에 수정 요청', 25); on(1, 0, '재질 표시 도안 교체', null);
    on(1, 2, '용기 재질 확인 서류 받기', 60, true); on(2, 1, '보관 방법 문구 바꾸기', 10); on(2, 2, '', null);
    return { items: I, prods: P, cells: C, sel: '' };
  }
  function okDate(s){ return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items) || !Array.isArray(s.prods) || !s.cells || typeof s.cells !== 'object') return sample();
    var I = s.items.slice(0, MAXI).filter(function(x){ return x && x.id && x.name; }).map(function(x){ return { id: String(x.id), name: String(x.name).slice(0, 60), due: okDate(x.due) }; });
    var P = s.prods.slice(0, MAXP).filter(function(x){ return x && x.id && x.name; }).map(function(x){ return { id: String(x.id), name: String(x.name).slice(0, 40) }; });
    var C = {};
    Object.keys(s.cells).forEach(function(k){ var c = s.cells[k]; if (c && typeof c === 'object') C[k] = { todo: String(c.todo || '').slice(0, 120), due: okDate(c.due), done: !!c.done }; });
    return { items: I, prods: P, cells: C, sel: typeof s.sel === 'string' ? s.sel : '' };
  }
  var st = load();

  root.innerHTML =
    '<div class="ri-add">' +
      '<div class="ri-f"><span class="ndt-k">개정 항목</span><input class="ndt-in ri-in" maxlength="60" placeholder="예: 표시 글자 크기 기준 변경" aria-label="개정 항목 이름">' +
        '<input type="date" class="ndt-in ri-id" aria-label="시행일(기본 마감)"><button type="button" class="ndt-btn ri-ib">+ 항목</button></div>' +
      '<div class="ri-f"><span class="ndt-k">제품·업무</span><input class="ndt-in ri-pn" maxlength="40" placeholder="예: 쿠키 200g" aria-label="제품·업무 이름"><button type="button" class="ndt-btn ri-pb">+ 제품</button></div>' +
    '</div>' +
    '<details class="ri-paste"><summary>엑셀에서 붙여넣기</summary>' +
      '<div class="ndt-row"><label class="ri-rd"><input type="radio" name="ri-k" value="p" checked> 제품 목록(첫 칸 = 이름)</label><label class="ri-rd"><input type="radio" name="ri-k" value="i"> 개정 항목(이름 · 시행일)</label></div>' +
      '<textarea class="ndt-in ri-ta" rows="3" placeholder="엑셀에서 복사한 줄을 붙여 넣으세요"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm ri-pgo">표에 넣기</button></div></details>' +
    '<p class="ndt-muted ri-hint">칸을 눌러 영향 있음(✓)으로 표시하고, 아래에서 할 일·마감을 적어요. 영향 판단은 담당자가 해요.</p>' +
    '<div class="ri-scroll"><table class="ri-mx"></table></div>' +
    '<div class="ri-ed"></div>' +
    '<h4 class="ri-h">제품별 할 일 <span class="ri-cnt"></span></h4>' +
    '<div class="ri-sum"></div>' +
    '<div class="ndt-row"><button type="button" class="ndt-btn ri-copy">요약 복사</button><button type="button" class="ndt-btn ri-csv">엑셀(CSV) 저장</button><button type="button" class="ndt-btn ri-print">인쇄</button></div>' +
    '<p class="ri-warn" role="alert" hidden></p>' +
    '<div class="ri-tail"><button type="button" class="ndt-btn sm ghost ri-sample">예시로 되돌리기</button><button type="button" class="ndt-btn sm ghost ri-clear">모두 비우기</button>' +
      '<span class="ndt-muted">날짜는 달력 날짜 기준 · 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { in: $('.ri-in'), id: $('.ri-id'), pn: $('.ri-pn'), ta: $('.ri-ta'), mx: $('.ri-mx'), ed: $('.ri-ed'), sum: $('.ri-sum'), cnt: $('.ri-cnt'), warn: $('.ri-warn') };
  var uniq = 'ri' + NDT.uid().slice(0, 5);
  Array.prototype.forEach.call(root.querySelectorAll('input[name="ri-k"]'), function(r){ r.name = uniq; });

  function item(id){ return st.items.filter(function(x){ return x.id === id; })[0]; }
  function prod(id){ return st.prods.filter(function(x){ return x.id === id; })[0]; }
  function dueOf(k, c){ return c.due || (item(k.split('|')[0]) || {}).due || ''; }
  function dd(d){
    if (!d) return { t: '마감 없음', c: 'none' };
    var n = NDT.diffDays(today(), d);
    return n < 0 ? { t: (-n) + '일 지남', c: 'over' } : n === 0 ? { t: 'D-day', c: 'soon' } : { t: 'D-' + n, c: n <= 14 ? 'soon' : 'ok' };
  }
  function tasks(){
    var out = [];
    st.prods.forEach(function(p){ st.items.forEach(function(i){ var k = i.id + '|' + p.id, c = st.cells[k]; if (c) out.push({ k: k, p: p, i: i, c: c, due: dueOf(k, c) }); }); });
    return out;
  }
  function save(){ var ok = store.set(st); el.warn.hidden = !!ok; if (!ok) el.warn.textContent = '⚠ 이 브라우저에 저장하지 못했어요 · 창을 닫으면 넣은 내용이 사라질 수 있어요'; }
  function renderMx(){
    if (!st.items.length || !st.prods.length){
      el.mx.innerHTML = '<tbody><tr><td class="ri-empty">위에서 개정 항목과 제품·업무를 하나 이상 넣으면 표가 생겨요.</td></tr></tbody>'; return;
    }
    el.mx.innerHTML = '<thead><tr><th scope="col" class="ri-corner">개정 항목 \\ 제품</th>' + st.prods.map(function(p){
      return '<th scope="col" class="ri-ph"><span>' + NDT.esc(p.name) + '</span><button type="button" class="ri-x" data-p="' + p.id + '" aria-label="' + NDT.esc(p.name) + ' 지우기">✕</button></th>';
    }).join('') + '</tr></thead><tbody>' + st.items.map(function(i){
      var d = dd(i.due);
      return '<tr><th scope="row" class="ri-ih"><span class="ri-iname">' + NDT.esc(i.name) + '</span><span class="ri-dd ' + d.c + '">' + (i.due ? NDT.dateKo(i.due) + ' · ' + d.t : '시행일 없음') + '</span>' +
        '<button type="button" class="ri-x" data-i="' + i.id + '" aria-label="' + NDT.esc(i.name) + ' 지우기">✕</button></th>' + st.prods.map(function(p){
        var k = i.id + '|' + p.id, c = st.cells[k];
        return '<td><button type="button" class="ri-c' + (c ? ' on' : '') + (c && c.done ? ' done' : '') + (st.sel === k ? ' sel' : '') + '" data-k="' + k + '" aria-pressed="' + !!c + '" aria-label="' + NDT.esc(i.name + ' × ' + p.name) + (c ? ' 영향 있음' : ' 영향 없음') + '">' + (c ? (c.done ? '✓끝' : '✓') : '') + '</button></td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody>';
  }
  function renderEd(){
    var c = st.cells[st.sel];
    if (!c){ el.ed.innerHTML = ''; return; }
    var ks = st.sel.split('|'), i = item(ks[0]), p = prod(ks[1]);
    if (!i || !p){ el.ed.innerHTML = ''; return; }
    el.ed.innerHTML = '<div class="ri-box"><p class="ri-bt"><b>' + NDT.esc(p.name) + '</b> × ' + NDT.esc(i.name) + '</p>' +
      '<label class="ri-l"><span>할 일</span><input class="ndt-in ri-todo" maxlength="120" placeholder="예: 포장 시안 다시 잡기" value="' + NDT.esc(c.todo) + '"></label>' +
      '<div class="ri-two"><label class="ri-l"><span>마감 <small>(비우면 시행일)</small></span><input type="date" class="ndt-in ri-due" value="' + NDT.esc(c.due) + '"></label>' +
      '<label class="ri-ck"><input type="checkbox" class="ri-done"' + (c.done ? ' checked' : '') + '> 끝남</label></div>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm ri-off">영향 없음으로 바꾸기</button><button type="button" class="ndt-btn sm ghost ri-close">닫기</button></div></div>';
  }
  function renderSum(){
    var T = tasks(), open = T.filter(function(t){ return !t.c.done; }).length;
    el.cnt.textContent = T.length ? '· 할 일 ' + T.length + '개 · 남음 ' + open + '개' : '';
    if (!T.length){ el.sum.innerHTML = '<p class="ri-none">표에서 영향 있는 칸을 누르면 제품별 할 일이 여기 모여요.</p>'; return; }
    el.sum.innerHTML = st.prods.map(function(p){
      var L = T.filter(function(t){ return t.p === p; }).sort(function(a, b){ return (a.c.done - b.c.done) || ((a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0); });
      if (!L.length) return '<div class="ri-pg"><p class="ri-pn2">' + NDT.esc(p.name) + ' <small>영향 체크 없음</small></p></div>';
      var left = L.filter(function(t){ return !t.c.done; }).length;
      return '<div class="ri-pg"><p class="ri-pn2">' + NDT.esc(p.name) + ' <small>' + L.length + '개 중 ' + left + '개 남음</small></p><ul>' + L.map(function(t){
        var d = t.c.done ? { t: '끝남', c: 'done' } : dd(t.due);
        return '<li class="' + (t.c.done ? 'done' : '') + '"><button type="button" class="ri-go" data-k="' + t.k + '"><span class="ri-dd ' + d.c + '">' + d.t + '</span> ' +
          (t.c.todo ? NDT.esc(t.c.todo) : '<i>할 일을 적어 주세요</i>') + ' <span class="ri-from">· ' + NDT.esc(t.i.name) + (t.due ? ' · ' + NDT.dateKo(t.due) : '') + '</span></button></li>';
      }).join('') + '</ul></div>';
    }).join('');
  }
  function renderAll(){ renderMx(); renderEd(); renderSum(); }
  function commit(){ renderAll(); save(); }

  function addItem(name, due){ name = String(name || '').trim().slice(0, 60); if (!name) return false; if (st.items.length >= MAXI){ NDT.say('개정 항목은 ' + MAXI + '개까지예요'); return false; } st.items.push({ id: NDT.uid(), name: name, due: okDate(due) }); return true; }
  function addProd(name){ name = String(name || '').trim().slice(0, 40); if (!name) return false; if (st.prods.length >= MAXP){ NDT.say('제품·업무는 ' + MAXP + '개까지예요'); return false; } if (st.prods.some(function(p){ return p.name === name; })) return false; st.prods.push({ id: NDT.uid(), name: name }); return true; }
  function toDate(s){
    var m = /^(\d{4})[.\-\/년\s]+(\d{1,2})[.\-\/월\s]+(\d{1,2})/.exec(String(s || '').trim());
    if (!m) return ''; var d = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    return NDT.addDays(d, 0) === d ? d : '';
  }
  $('.ri-ib').addEventListener('click', function(){ if (addItem(el.in.value, el.id.value)){ el.in.value = ''; el.id.value = ''; commit(); NDT.say('개정 항목을 넣었어요'); } else if (!el.in.value.trim()) el.in.focus(); });
  $('.ri-pb').addEventListener('click', function(){ if (addProd(el.pn.value)){ el.pn.value = ''; commit(); NDT.say('제품·업무를 넣었어요'); } else el.pn.focus(); });
  el.in.addEventListener('keydown', function(e){ if (e.key === 'Enter') $('.ri-ib').click(); });
  el.pn.addEventListener('keydown', function(e){ if (e.key === 'Enter') $('.ri-pb').click(); });
  $('.ri-pgo').addEventListener('click', function(){
    var kind = (root.querySelector('input[name="' + uniq + '"]:checked') || {}).value, rows = NDT.parseTable(el.ta.value), n = 0;
    rows.forEach(function(r){
      var name = (r[0] || '').trim(); if (!name || /^(제품|제품명|품목|업무|개정 ?항목|항목|이름)$/.test(name)) return;
      if (kind === 'i' ? addItem(name, toDate(r[1])) : addProd(name)) n++;
    });
    el.ta.value = ''; commit(); NDT.say(n ? n + '줄을 표에 넣었어요' : '넣은 줄이 없어요(빈 줄·머리 줄·같은 이름은 건너뜀)');
  });
  el.mx.addEventListener('click', function(e){
    var x = e.target.closest('.ri-x');
    if (x){
      NDT.confirm2(x, '지울까요?', function(){
        var pid = x.getAttribute('data-p'), iid = x.getAttribute('data-i');
        if (pid) st.prods = st.prods.filter(function(p){ return p.id !== pid; }); else st.items = st.items.filter(function(i){ return i.id !== iid; });
        Object.keys(st.cells).forEach(function(k){ var s = k.split('|'); if (s[0] === iid || s[1] === pid) delete st.cells[k]; });
        commit(); NDT.say('지웠어요');
      });
      return;
    }
    var b = e.target.closest('.ri-c'); if (!b) return;
    var k = b.getAttribute('data-k');
    if (!st.cells[k]) st.cells[k] = { todo: '', due: '', done: false };
    st.sel = k; commit();
    var t = el.ed.querySelector('.ri-todo'); if (t){ try { t.focus({ preventScroll: true }); } catch(er){ t.focus(); } }
  });
  el.ed.addEventListener('input', function(e){
    var c = st.cells[st.sel]; if (!c) return;
    if (e.target.classList.contains('ri-todo')){ c.todo = e.target.value.slice(0, 120); renderSum(); save(); }
  });
  el.ed.addEventListener('change', function(e){
    var c = st.cells[st.sel]; if (!c) return;
    if (e.target.classList.contains('ri-due')) c.due = okDate(e.target.value);
    else if (e.target.classList.contains('ri-done')) c.done = e.target.checked;
    else return;
    renderMx(); renderSum(); save();
  });
  el.ed.addEventListener('click', function(e){
    if (e.target.closest('.ri-close')){ st.sel = ''; commit(); return; }
    var off = e.target.closest('.ri-off'); if (!off) return;
    NDT.confirm2(off, '한 번 더 누르면 지워요', function(){ delete st.cells[st.sel]; st.sel = ''; commit(); NDT.say('영향 없음으로 바꿨어요'); });
  });
  el.sum.addEventListener('click', function(e){ var b = e.target.closest('.ri-go'); if (!b) return; st.sel = b.getAttribute('data-k'); commit(); if (el.ed.scrollIntoView) el.ed.scrollIntoView({ block: 'nearest' }); });
  function rowsOut(){
    return [['제품·업무', '개정 항목', '할 일', '마감', '남은 날', '끝남']].concat(tasks().map(function(t){
      return [t.p.name, t.i.name, t.c.todo, t.due, t.c.done ? '' : dd(t.due).t, t.c.done ? 'O' : ''];
    }));
  }
  $('.ri-copy').addEventListener('click', function(e){
    var T = tasks(); if (!T.length) return NDT.say('할 일이 없어요');
    var txt = '[개정 영향 — 제품별 할 일] ' + NDT.dateKo(today()) + ' 기준\n' + st.prods.map(function(p){
      var L = T.filter(function(t){ return t.p === p && !t.c.done; }); if (!L.length) return '';
      return '■ ' + p.name + '\n' + L.map(function(t){ return '- ' + (t.c.todo || '(할 일 미정)') + ' / ' + t.i.name + ' / ' + (t.due ? NDT.dateKo(t.due) + ' ' + dd(t.due).t : '마감 없음'); }).join('\n');
    }).filter(Boolean).join('\n');
    NDT.copy(txt, { btn: e.currentTarget, fallbackParent: root });
  });
  $('.ri-csv').addEventListener('click', function(){ if (!tasks().length) return NDT.say('할 일이 없어요'); NDT.csv('개정_영향표.csv', rowsOut(), { text: [0, 1] }); NDT.say('CSV 파일을 내려받았어요'); });
  $('.ri-print').addEventListener('click', function(){
    var box = document.createElement('div'); box.setAttribute('data-app', 'reg-impact');
    box.innerHTML = '<div class="ri-scroll">' + el.mx.outerHTML + '</div><h4 class="ri-h">제품별 할 일</h4>' + el.sum.innerHTML;
    // 인쇄는 단추를 빼므로 표 칸·할 일 줄은 글자로 바꿔 둠
    Array.prototype.forEach.call(box.querySelectorAll('button.ri-c, button.ri-go'), function(b){ var s = document.createElement('span'); s.className = b.className; s.innerHTML = b.innerHTML; b.replaceWith(s); });
    NDT.print(box, '개정 영향 표 (' + NDT.dateKo(today()) + ' 기준)');
  });
  $('.ri-sample').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 예시로', function(){ st = sample(); commit(); NDT.say('예시로 되돌렸어요'); }); });
  $('.ri-clear').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 비워요', function(){ st = { items: [], prods: [], cells: {}, sel: '' }; commit(); NDT.say('모두 비웠어요'); }); });
  NDT.onNewDay(function(){ renderAll(); });
  renderAll();
});
