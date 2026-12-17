/* 연간 일정 한 장 달력 — 실제로 쓰는 최소 기능판
   연도를 고르면 12달이 한 화면(넓으면 4×3 · 폰 1~2열) · 일정(이름·시작일·끝일·분류 6가지 색) → 그 날짜 칸에 색 · 달마다 일정 목록
   엑셀 일정 표(날짜·이름·분류) 붙여 넣기 · 분류별 거르기 · 일정 많은 달 표시 · 오늘 표시 · 인쇄(A4 가로 한 장) · CSV 내보내기
   날짜는 NDT 날짜 도우미(달력 날짜 기준 — 공휴일 계산 없음, README T6) · 저장은 이 브라우저(NDT.store)만 · 처음엔 예시 15개 */
NDT.register('year-calendar', function(root, NDT){
  var store = NDT.store('year-calendar');
  var COLORS = ['#2563EB', '#D92D20', '#0D7A43', '#7A3FD1', '#6B717B', '#D97706'];
  var DEFCATS = ['행사', '마감', '교육', '회의', '휴무', '기타'];
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var MAXN = 400;

  function today(){ return NDT.dayKey(NDT.now()); }
  function curYear(){ return +today().slice(0, 4); }
  function pad(n){ return String(n).padStart(2, '0'); }
  function okKey(k){ if (!/^\d{4}-\d{2}-\d{2}$/.test(String(k || ''))) return false; var p = k.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); return +p[0] >= 1990 && +p[0] <= 2100 && d.getMonth() === +p[1] - 1 && d.getDate() === +p[2]; }   // 연도 고르기(1990~2100)와 같은 범위
  function str(v, n){ return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); }
  function int(v, lo, hi, def){ v = Math.round(Number(v)); return isFinite(v) && v >= lo && v <= hi ? v : def; }
  function lastDay(y, m){ return new Date(y, m, 0).getDate(); }   // m: 1~12

  function sample(){
    var y = curYear();
    var rows = [
      ['01-02', '', '시무식', 0], ['01-16', '', '연간 계획 확정', 1], ['02-24', '02-25', '새내기 직원 교육', 2],
      ['03-05', '', '장비 정기 점검', 5], ['03-19', '', '1분기 전체 회의', 3], ['03-31', '', '1분기 실적 정리', 1],
      ['04-09', '04-10', '봄 워크숍', 0], ['06-12', '', '안전 교육', 2], ['06-30', '', '상반기 결산', 1],
      ['07-27', '07-31', '여름 휴무', 4], ['08-21', '', '하반기 계획 회의', 3], ['09-17', '', '창립 기념일', 0],
      ['10-15', '', '개인정보 보호 교육', 2], ['12-11', '', '송년회', 0], ['12-24', '', '연간 보고서 마감', 1]
    ];
    return { year: y, cats: DEFCATS.slice(), off: [], ex: 1,
      evs: rows.map(function(r){ return { id: NDT.uid(), s: y + '-' + r[0], e: r[1] ? y + '-' + r[1] : y + '-' + r[0], n: r[2], c: r[3] }; }) };
  }
  function cleanEv(v){
    if (!v || typeof v !== 'object') return null;
    var n = str(v.n, 60), s = String(v.s || ''), e = String(v.e || v.s || '');
    if (!n || !okKey(s)) return null;
    if (!okKey(e) || e < s) e = s;
    if (NDT.diffDays(s, e) > 366) e = NDT.addDays(s, 366);
    return { id: str(v.id, 24) || NDT.uid(), s: s, e: e, n: n, c: int(v.c, 0, 5, 0) };
  }
  function load(){
    var d = store.get(null);
    if (!d || typeof d !== 'object' || !Array.isArray(d.evs)) return sample();
    var cats = DEFCATS.map(function(def, i){ var x = Array.isArray(d.cats) ? str(d.cats[i], 12) : ''; return x || def; });
    var off = Array.isArray(d.off) ? d.off.map(Number).filter(function(i){ return i >= 0 && i < 6; }) : [];
    return { year: int(d.year, 1990, 2100, curYear()), cats: cats, off: off, ex: d.ex ? 1 : 0, evs: d.evs.map(cleanEv).filter(Boolean).slice(0, MAXN) };
  }
  var D = load(), editId = null;
  function save(){ var ok = store.set(D); el.warn.hidden = ok; }

  root.innerHTML =
    '<h3 class="yc-ptitle" aria-hidden="true"></h3>' +
    '<div class="yc-bar">' +
      '<div class="yc-nav"><button type="button" class="ndt-btn yc-prev" aria-label="이전 해">◀</button><h3 class="yc-y" aria-live="polite"></h3><button type="button" class="ndt-btn yc-next" aria-label="다음 해">▶</button><button type="button" class="ndt-btn sm yc-today">올해</button></div>' +
      '<p class="yc-sum"></p>' +
    '</div>' +
    '<p class="yc-ex ndt-noprint" hidden>예시 일정 15개예요. 고치거나 「예시만 지우기」로 비우고 우리 일정을 넣으세요. <button type="button" class="ndt-btn sm yc-exclear">예시만 지우기</button></p>' +
    '<div class="yc-filt" role="group" aria-label="분류별 거르기"></div>' +
    '<p class="yc-legend" aria-hidden="true"></p>' +
    '<div class="yc-form ndt-noprint">' +
      '<label class="yc-f yc-fn"><span class="ndt-k">일정 이름</span><input class="ndt-in yc-n" type="text" maxlength="60" placeholder="예: 상반기 워크숍" autocomplete="off"></label>' +
      '<label class="yc-f"><span class="ndt-k">시작일</span><input class="ndt-in yc-s" type="date" min="1990-01-01" max="2100-12-31"></label>' +
      '<label class="yc-f"><span class="ndt-k">끝일(하루면 비움)</span><input class="ndt-in yc-e" type="date" min="1990-01-01" max="2100-12-31"></label>' +
      '<label class="yc-f"><span class="ndt-k">분류</span><select class="ndt-in yc-c"></select></label>' +
      '<div class="yc-fb"><button type="button" class="ndt-btn pri yc-add">넣기</button><button type="button" class="ndt-btn yc-cancel" hidden>취소</button><button type="button" class="ndt-btn ghost yc-del" hidden>지우기</button></div>' +
      '<p class="yc-msg" aria-live="polite"></p>' +
    '</div>' +
    '<div class="yc-grid"></div>' +
    '<details class="yc-paste ndt-noprint"><summary>엑셀 일정 표 붙여 넣기</summary>' +
      '<div class="yc-pbox">' +
        '<p class="ndt-muted yc-phelp">엑셀·구글 시트에서 「날짜 · 이름 · 분류」 칸을 복사해 붙여 넣으세요. 끝일 칸이 있으면 기간으로 들어가요. 날짜는 2026-03-02 · 2026.3.2 · 3/2 · 3월 2일 모두 돼요(연도가 없으면 보고 있는 해).</p>' +
        '<textarea class="ndt-in yc-pt" rows="5" placeholder="날짜&#9;이름&#9;분류&#10;2026-03-02&#9;신입 교육&#9;교육"></textarea>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn pri yc-pgo">붙여 넣은 일정 넣기</button></div>' +
        '<p class="yc-pmsg" aria-live="polite"></p>' +
      '</div>' +
    '</details>' +
    '<details class="yc-cats ndt-noprint"><summary>분류 이름 바꾸기</summary><div class="yc-cbox"></div></details>' +
    '<div class="ndt-row yc-acts ndt-noprint">' +
      '<button type="button" class="ndt-btn yc-print">인쇄(A4 가로 한 장)</button>' +
      '<button type="button" class="ndt-btn yc-csv">엑셀(CSV)로 내보내기</button>' +
      '<button type="button" class="ndt-btn ghost yc-sample">예시로 되돌리기</button>' +
    '</div>' +
    '<p class="yc-warn" hidden>이 브라우저에 저장이 막혀 있어요(사생활 보호 창 등). 닫으면 일정이 사라질 수 있어요.</p>' +
    '<p class="ndt-muted yc-note ndt-noprint">일정은 넣을 때마다 이 브라우저에 저장돼요(인터넷으로 보내지 않음). 공휴일은 계산하지 않아요 — 필요하면 「휴무」로 넣으세요.</p>';

  var $ = function(c){ return root.querySelector(c); };
  var el = { y: $('.yc-y'), prev: $('.yc-prev'), next: $('.yc-next'), today: $('.yc-today'), sum: $('.yc-sum'), ex: $('.yc-ex'), exclear: $('.yc-exclear'), filt: $('.yc-filt'),
    n: $('.yc-n'), s: $('.yc-s'), e: $('.yc-e'), c: $('.yc-c'), add: $('.yc-add'), cancel: $('.yc-cancel'), del: $('.yc-del'), msg: $('.yc-msg'), grid: $('.yc-grid'),
    pt: $('.yc-pt'), pgo: $('.yc-pgo'), pmsg: $('.yc-pmsg'), cbox: $('.yc-cbox'), print: $('.yc-print'), csv: $('.yc-csv'), sample: $('.yc-sample'), warn: $('.yc-warn'), acts: $('.yc-acts') };

  function shown(ev){ return D.off.indexOf(ev.c) < 0; }
  function inMonth(ev, y, m){ var a = y + '-' + pad(m) + '-01', b = y + '-' + pad(m) + '-' + pad(lastDay(y, m)); return ev.s <= b && ev.e >= a; }
  function sorted(list){ return list.slice().sort(function(a, b){ return a.s < b.s ? -1 : a.s > b.s ? 1 : a.n < b.n ? -1 : 1; }); }
  function yearEvs(){ var a = D.year + '-01-01', b = D.year + '-12-31'; return sorted(D.evs.filter(function(ev){ return ev.s <= b && ev.e >= a; })); }
  function rangeTxt(ev, y, m){
    var s = ev.s, e = ev.e, sp = s.split('-'), ep = e.split('-');
    function md(p){ return (+p[1]) + '/' + (+p[2]); }
    if (s === e) return (+sp[2]) + '일(' + WD[new Date(+sp[0], +sp[1] - 1, +sp[2]).getDay()] + ')';
    if (y && sp[0] + sp[1] === ep[0] + ep[1] && +sp[0] === y && +sp[1] === m) return (+sp[2]) + '~' + (+ep[2]) + '일';
    return md(sp) + '~' + md(ep);
  }
  function fullRange(ev){ return ev.s === ev.e ? NDT.dateKo(ev.s) : NDT.dateKo(ev.s) + '~' + NDT.dateKo(ev.e) + ' (' + (NDT.diffDays(ev.s, ev.e) + 1) + '일)'; }

  function renderFilt(){
    var ye = yearEvs();
    el.filt.innerHTML = D.cats.map(function(n, i){
      var k = ye.filter(function(ev){ return ev.c === i; }).length, on = D.off.indexOf(i) < 0;
      return '<button type="button" class="yc-chip" data-c="' + i + '" aria-pressed="' + on + '" style="--c:' + COLORS[i] + '"><i aria-hidden="true"></i>' + NDT.esc(n) + ' <b>' + k + '</b></button>';
    }).join('');
    root.querySelector('.yc-legend').innerHTML = D.cats.map(function(n, i){ return D.off.indexOf(i) < 0 ? '<span style="--c:' + COLORS[i] + '"><i></i>' + NDT.esc(n) + '</span>' : ''; }).join('');
    el.c.innerHTML = D.cats.map(function(n, i){ return '<option value="' + i + '">' + NDT.esc(n) + '</option>'; }).join('');
    el.cbox.innerHTML = D.cats.map(function(n, i){ return '<label class="yc-cl" style="--c:' + COLORS[i] + '"><i aria-hidden="true"></i><input class="ndt-in yc-cn" data-c="' + i + '" type="text" maxlength="12" value="' + NDT.esc(n) + '" aria-label="' + (i + 1) + '번째 분류 이름"></label>'; }).join('');
  }
  function render(){
    var y = D.year, t = today(), ye = yearEvs().filter(shown);
    el.y.textContent = y + '년';
    el.ex.hidden = !D.ex;
    var counts = [], max = 0;
    for (var m = 1; m <= 12; m++){ var k = ye.filter(function(ev){ return inMonth(ev, y, m); }).length; counts.push(k); if (k > max) max = k; }
    var busy = [];
    counts.forEach(function(k, i){ if (max >= 2 && k === max) busy.push(i + 1); });
    el.sum.innerHTML = '일정 <b>' + ye.length + '</b>개' + (D.off.length ? ' (거른 분류 빼고)' : '') + (busy.length ? ' · 가장 많은 달 <b>' + busy.join('·') + '월</b>(' + max + '개)' : '');
    // 날짜 → 그날 분류 목록
    var map = {};
    ye.forEach(function(ev){
      var a = ev.s < y + '-01-01' ? y + '-01-01' : ev.s, b = ev.e > y + '-12-31' ? y + '-12-31' : ev.e, k = a, guard = 0;
      while (k <= b && guard++ < 400){ (map[k] = map[k] || []).push(ev); k = NDT.addDays(k, 1); }
    });
    var html = '';
    for (var mm = 1; mm <= 12; mm++){
      var first = new Date(y, mm - 1, 1).getDay(), nd = lastDay(y, mm), cells = '';
      for (var b0 = 0; b0 < first; b0++) cells += '<span class="yc-d yc-blank"></span>';
      for (var d = 1; d <= nd; d++){
        var key = y + '-' + pad(mm) + '-' + pad(d), evs = map[key] || [], wd = (first + d - 1) % 7, st = '';
        if (evs.length){
          var cs = []; evs.forEach(function(ev){ if (cs.indexOf(ev.c) < 0) cs.push(ev.c); });
          st = cs.length === 1 ? ' style="--b:' + COLORS[cs[0]] + '"' : ' style="--b:linear-gradient(135deg,' + COLORS[cs[0]] + ' 50%,' + COLORS[cs[1]] + ' 50%)"';
        }
        cells += '<span class="yc-d' + (wd === 0 || wd === 6 ? ' we' : '') + (evs.length ? ' on' : '') + (key === t ? ' now' : '') + '" data-k="' + key + '"' + st + (evs.length ? ' title="' + NDT.esc(evs.map(function(ev){ return ev.n; }).join(', ')) + '"' : '') + '>' + d + '</span>';
      }
      var mev = ye.filter(function(ev){ return inMonth(ev, y, mm); });
      var isNow = t.slice(0, 7) === y + '-' + pad(mm);
      html += '<section class="yc-m' + (busy.indexOf(mm) >= 0 ? ' busy' : '') + (isNow ? ' cur' : '') + '" aria-label="' + mm + '월 일정 ' + mev.length + '개">' +
        '<h4 class="yc-mh"><span>' + mm + '월</span>' + (isNow ? '<em class="yc-nowb">이번 달</em>' : '') + '<span class="yc-mc">' + (busy.indexOf(mm) >= 0 ? '<b class="yc-busy">많음</b> ' : '') + (mev.length ? mev.length + '개' : '') + '</span></h4>' +
        '<div class="yc-wd" aria-hidden="true">' + WD.map(function(w, i){ return '<span' + (i === 0 || i === 6 ? ' class="we"' : '') + '>' + w + '</span>'; }).join('') + '</div>' +
        '<div class="yc-days" aria-hidden="true">' + cells + '</div>' +
        '<ul class="yc-list">' + mev.map(function(ev){
          return '<li class="' + (editId === ev.id ? 'sel' : '') + '" style="--c:' + COLORS[ev.c] + '"><i aria-hidden="true"></i><span class="yc-lt"><b>' + NDT.esc(rangeTxt(ev, y, mm)) + '</b> ' + NDT.esc(ev.n) + '</span>' +
            '<button type="button" class="ndt-btn sm yc-ed" data-id="' + NDT.esc(ev.id) + '" aria-label="' + NDT.esc(ev.n) + ' 고치기">고치기</button></li>';
        }).join('') + '</ul></section>';
    }
    el.grid.innerHTML = html;
  }
  function all(){ renderFilt(); render(); }
  function resetForm(){
    editId = null; el.n.value = ''; el.e.value = ''; el.add.textContent = '넣기'; el.cancel.hidden = true; el.del.hidden = true; NDT.disarm(el.del);
    if (!okKey(el.s.value) || +el.s.value.slice(0, 4) !== D.year) el.s.value = D.year === curYear() ? today() : D.year + '-01-01';
  }
  function find(id){ for (var i = 0; i < D.evs.length; i++) if (D.evs[i].id === id) return i; return -1; }

  el.prev.addEventListener('click', function(){ D.year = Math.max(1990, D.year - 1); save(); if (!editId) resetForm(); render(); renderFilt(); });
  el.next.addEventListener('click', function(){ D.year = Math.min(2100, D.year + 1); save(); if (!editId) resetForm(); render(); renderFilt(); });
  el.today.addEventListener('click', function(){ D.year = curYear(); save(); if (!editId) resetForm(); all(); var c = el.grid.querySelector('.yc-m.cur'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  el.filt.addEventListener('click', function(e){
    var b = e.target.closest('.yc-chip'); if (!b) return;
    var i = +b.getAttribute('data-c'), at = D.off.indexOf(i);
    if (at >= 0) D.off.splice(at, 1); else D.off.push(i);
    save(); all(); var nb = el.filt.querySelector('[data-c="' + i + '"]'); if (nb) nb.focus();
    NDT.say(D.cats[i] + (at >= 0 ? ' 보이기' : ' 숨기기'));
  });
  el.grid.addEventListener('click', function(e){
    var b = e.target.closest('.yc-ed');
    if (b){
      var i = find(b.getAttribute('data-id')); if (i < 0) return;
      var ev = D.evs[i]; editId = ev.id;
      el.n.value = ev.n; el.s.value = ev.s; el.e.value = ev.e === ev.s ? '' : ev.e; el.c.value = String(ev.c);
      el.add.textContent = '고친 내용 저장'; el.cancel.hidden = false; el.del.hidden = false;
      el.msg.textContent = '「' + ev.n + '」 고치는 중 — ' + fullRange(ev); render();
      try { el.n.focus({ preventScroll: false }); } catch(x){ el.n.focus(); }
      return;
    }
    var d = e.target.closest('.yc-d[data-k]');   // 날짜 칸 누르기 = 그날로 시작일 채우기(마우스 지름길)
    if (d && !editId){ el.s.value = d.getAttribute('data-k'); el.msg.textContent = NDT.dateKo(el.s.value, true) + ' — 일정 이름을 적고 「넣기」'; el.n.focus(); }
  });
  function submit(){
    var n = str(el.n.value, 60), s = el.s.value, e = el.e.value || s, c = int(el.c.value, 0, 5, 0);
    if (!n){ el.msg.textContent = '일정 이름을 적어 주세요.'; el.n.focus(); return; }
    if (!okKey(s)){ el.msg.textContent = /^\d{4}-/.test(s) ? '날짜는 1990년부터 2100년까지만 넣을 수 있어요.' : '시작일을 골라 주세요.'; el.s.focus(); return; }
    if (el.e.value && !okKey(el.e.value)){ el.msg.textContent = '끝일은 1990년부터 2100년까지의 날짜로 골라 주세요(하루면 비워 두세요).'; el.e.focus(); return; }
    if (!okKey(e)) e = s;
    var swapped = false; if (e < s){ var t = s; s = e; e = t; swapped = true; }
    if (NDT.diffDays(s, e) > 366){ el.msg.textContent = '기간은 1년까지만 넣을 수 있어요.'; el.e.focus(); return; }
    var ev;
    if (editId){
      var i = find(editId); if (i < 0){ resetForm(); return; }
      ev = D.evs[i]; ev.n = n; ev.s = s; ev.e = e; ev.c = c;
    } else {
      if (D.evs.length >= MAXN){ el.msg.textContent = '일정은 ' + MAXN + '개까지 넣을 수 있어요.'; return; }
      ev = { id: NDT.uid(), n: n, s: s, e: e, c: c }; D.evs.push(ev);
    }
    var was = !!editId, y = +s.slice(0, 4);
    if (y !== D.year) D.year = y;
    save(); resetForm(); all();
    el.msg.textContent = '「' + n + '」 ' + fullRange(ev) + (was ? ' — 고쳤어요.' : ' — 넣었어요.') + (swapped ? ' (끝일이 시작일보다 앞이라 바꿔 넣었어요)' : '') + (D.off.indexOf(c) >= 0 ? ' 지금 「' + D.cats[c] + '」 분류를 거르고 있어 달력에는 안 보여요.' : '');
    el.n.focus();
  }
  el.add.addEventListener('click', submit);
  el.n.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); submit(); } });
  el.cancel.addEventListener('click', function(){ resetForm(); el.msg.textContent = ''; render(); });
  root.addEventListener('keydown', function(e){ if (e.key === 'Escape' && editId && e.target.closest('.yc-form')){ resetForm(); el.msg.textContent = ''; render(); } });
  el.del.addEventListener('click', function(){
    NDT.confirm2(el.del, '한 번 더 누르면 지워요', function(){ var i = find(editId); if (i >= 0){ var n = D.evs[i].n; D.evs.splice(i, 1); el.msg.textContent = '「' + n + '」 지웠어요.'; } save(); resetForm(); all(); });
  });
  el.exclear.addEventListener('click', function(){
    NDT.confirm2(el.exclear, '한 번 더 누르면 비워요', function(){ D.evs = []; D.ex = 0; save(); resetForm(); all(); el.msg.textContent = '예시를 지웠어요. 우리 일정을 넣어 보세요.'; });
  });
  el.cbox.addEventListener('change', function(e){
    var x = e.target.closest('.yc-cn'); if (!x) return;
    var i = +x.getAttribute('data-c'); D.cats[i] = str(x.value, 12) || DEFCATS[i]; save();
    var v = el.c.value; renderFilt(); el.c.value = v; render(); NDT.say('분류 이름을 바꿨어요');
  });

  // ── 붙여 넣기: 칸마다 날짜인지 보고 첫 날짜 = 시작일, 둘째 = 끝일, 분류 이름과 같은 칸 = 분류, 나머지 첫 글 = 이름
  function parseDate(v, y){
    v = String(v || '').trim().replace(/\s+/g, ' '); if (!v) return null;
    var m;
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?(\s*\([^)]*\))?\.?$/.exec(v))) return mk(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?(\s*\([^)]*\))?\.?$/.exec(v))) return mk(y, +m[1], +m[2]);
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(v))) return mk(+m[1], +m[2], +m[3]);
    return null;
    function mk(a, b, c){ var k = a + '-' + pad(b) + '-' + pad(c); return okKey(k) ? k : null; }
  }
  function splitRange(v){ var m = /^(.+?)\s*[~∼]\s*(.+)$/.exec(String(v || '')); return m ? [m[1], m[2]] : null; }
  function catOf(v){
    v = str(v, 20).replace(/\s+/g, ''); if (!v) return -1;
    for (var i = 0; i < 6; i++){ var c = D.cats[i].replace(/\s+/g, ''); if (c === v) return i; }
    for (i = 0; i < 6; i++){ c = D.cats[i].replace(/\s+/g, ''); if (c && (v.indexOf(c) >= 0 || c.indexOf(v) >= 0)) return i; }
    return -1;
  }
  el.pgo.addEventListener('click', function(){
    var rows = NDT.parseTable(el.pt.value), add = 0, skip = 0, dup = 0, first = null;
    if (!rows.length){ el.pmsg.textContent = '붙여 넣은 내용이 없어요.'; el.pt.focus(); return; }
    rows.forEach(function(r){
      var dates = [], name = '', cat = -1, rest = [];
      r.forEach(function(cell){
        var rg = splitRange(cell);
        if (rg && parseDate(rg[0], D.year)){ var a = parseDate(rg[0], D.year), bb = parseDate(rg[1], +a.slice(0, 4)) || parseDate(a.slice(0, 4) + '-' + a.slice(5, 7) + '-' + String(rg[1]).replace(/\D/g, ''), D.year); dates.push(a); if (bb) dates.push(bb); return; }
        var d = parseDate(cell, D.year); if (d){ dates.push(d); return; }
        rest.push(cell);
      });
      rest.forEach(function(cell){ if (!cell) return; if (cat < 0 && name && catOf(cell) >= 0){ cat = catOf(cell); return; } if (!name) name = str(cell, 60); else if (cat < 0 && catOf(cell) >= 0) cat = catOf(cell); });
      if (!dates.length || !name){ skip++; return; }
      var s = dates[0], e = dates[1] || s; if (e < s){ var t = s; s = e; e = t; }
      if (NDT.diffDays(s, e) > 366) e = s;
      if (D.evs.some(function(ev){ return ev.s === s && ev.n === name; })){ dup++; return; }
      if (D.evs.length >= MAXN){ skip++; return; }
      D.evs.push({ id: NDT.uid(), n: name, s: s, e: e, c: cat < 0 ? 5 : cat }); add++; if (!first) first = s;
    });
    if (add){ D.ex = 0; if (first && +first.slice(0, 4) !== D.year && !D.evs.some(function(ev){ return +ev.s.slice(0, 4) === D.year; })) D.year = +first.slice(0, 4); save(); all(); el.pt.value = ''; }
    el.pmsg.textContent = add + '개 넣었어요' + (dup ? ' · 같은 날 같은 이름 ' + dup + '개는 건너뜀' : '') + (skip ? ' · 날짜나 이름을 못 찾은 줄 ' + skip + '개(제목 줄 포함) 건너뜀' : '') + (add ? ' · 분류를 못 찾으면 「' + D.cats[5] + '」로' : '') + '.';
    NDT.say(el.pmsg.textContent);
  });

  el.csv.addEventListener('click', function(){
    var ye = yearEvs().filter(shown);
    if (!ye.length){ el.msg.textContent = '내보낼 일정이 없어요.'; return; }
    var rows = [['시작일', '끝일', '일정 이름', '분류', '일수']];
    ye.forEach(function(ev){ rows.push([ev.s, ev.e, ev.n, D.cats[ev.c], NDT.diffDays(ev.s, ev.e) + 1]); });
    NDT.csv('연간일정_' + D.year + '.csv', rows, { text: [2, 3] });
    el.msg.textContent = D.year + '년 일정 ' + ye.length + '개를 엑셀(CSV) 파일로 내보냈어요' + (D.off.length ? '(거른 분류는 빠짐)' : '') + '.';
  });
  el.print.addEventListener('click', function(){
    var was = editId; if (was){ resetForm(); render(); }
    root.querySelector('.yc-ptitle').textContent = D.year + '년 연간 일정';   // 제목을 앱 안에 두어야 A4 가로 쪽 하나에 같이 들어감(공통 제목은 앞쪽에 따로 찍힘)
    NDT.print(root, D.year + '년 연간 일정', { fileName: '연간일정_' + D.year, heading: false });
  });
  el.sample.addEventListener('click', function(){
    NDT.confirm2(el.sample, '한 번 더 누르면 되돌려요', function(){ D = sample(); save(); resetForm(); all(); el.msg.textContent = '예시 일정으로 되돌렸어요.'; });
  });

  store.onChange(function(){ if (editId) return; D = load(); resetForm(); all(); });
  NDT.onNewDay(render);
  resetForm(); all();
});
