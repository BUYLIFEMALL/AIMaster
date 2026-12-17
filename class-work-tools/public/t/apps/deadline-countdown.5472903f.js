/* 마감 카운트다운 판 — 실제로 쓰는 최소 기능판
   마감 이름·날짜(시간은 골라서) 추가 → 「D-3」처럼 남은 날 순서 · 오늘·내일 마감 노랑 · 지난 마감 빨강 · 끝낸 일은 체크해서 아래로
   맨 위 「가장 가까운 마감」은 시간을 넣었으면 남은 시간을 초 단위로 · 마감을 누르면 고치기·지우기 · 내 브라우저에 저장 · 처음엔 예시 마감
   ⛔ 달력 날짜 기준만(주말·공휴일 포함). 영업일·공휴일 빼고 세기는 근거 확인 전까지 넣지 않음(대표 결정 T6).
   날짜 칸 max=2999-12-31: 크롬은 연도를 6자리까지 받아 「20261015」를 이어 치면 연도 칸에 다 들어감 → 4자리로 묶어 키보드로 바로 입력되게 */
NDT.register('deadline-countdown', function(root, NDT){
  var store = NDT.store('deadline-countdown');
  var MAX = 100, DAY = 86400000, WD = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n){ return String(n).padStart(2, '0'); }
  function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function shift(days){ var d = new Date(NDT.now()); d.setDate(d.getDate() + days); return ymd(d); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 1900 && +m[1] <= 2999 && d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function okTime(s){ return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || '')); }
  function mk(t, d, tm, done, ex){ return { id: NDT.uid(), t: t, d: d, tm: tm || '', done: !!done, da: done ? NDT.now() : 0, ex: ex ? 1 : 0 }; }
  // 예시는 열 때마다 「오늘」 기준으로 만든다(지난 마감·오늘·내일·다음 주가 섞이게). 저장은 내가 무언가 바꿨을 때부터.
  function sample(){
    var h = new Date(NDT.now()).getHours();
    return [
      mk('출장비 정산서 제출', shift(-2), '', 0, 1),
      mk('주간 업무 보고', shift(0), h < 17 ? '18:00' : '', 0, 1),
      mk('거래처 견적서 회신', shift(1), '10:00', 0, 1),
      mk('교육 신청서 마감', shift(4), '', 0, 1),
      mk('분기 실적 자료 정리', shift(12), '', 0, 1),
      mk('회의실 예약', shift(-1), '', 1, 1)
    ];
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    return s.items.filter(function(x){ return x && okDate(x.d); }).slice(0, MAX).map(function(x){
      return { id: String(x.id || NDT.uid()).slice(0, 24), t: String(x.t || '마감').slice(0, 60), d: x.d, tm: okTime(x.tm) ? x.tm : '', done: !!x.done, da: Number(x.da) || 0, ex: x.ex ? 1 : 0 };
    });
  }
  function save(){ store.set({ items: L }); }

  // 날짜 계산 — 마감 시각: 시간을 넣었으면 그 시각, 안 넣었으면 그날 끝(23:59:59). D-숫자는 달력 날짜 차이.
  function dueOf(x){ var p = x.d.split('-'), q = x.tm ? x.tm.split(':') : null; return q ? new Date(+p[0], +p[1] - 1, +p[2], +q[0], +q[1]).getTime() : new Date(+p[0], +p[1] - 1, +p[2], 23, 59, 59, 999).getTime(); }
  function dnum(t){ var d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); }
  function dateTxt(x){
    var p = x.d.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (d.getFullYear() !== new Date(NDT.now()).getFullYear() ? d.getFullYear() + '. ' : '') + (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')' + (x.tm ? ' ' + x.tm : '');
  }
  // 「8시간 59분」처럼 분까지(내림) · 이틀 넘으면 「2일 3시간」 — 1분이 안 되면 부르는 쪽이 따로 씀. 줄 중간에서 갈라지지 않게 붙임 공백.
  var NB = '\u00A0';
  function dur(ms){
    var m = Math.floor(ms / 60000), h = Math.floor(m / 60); m = m % 60;
    if (h >= 48) return Math.floor(h / 24) + '일' + (h % 24 ? NB + (h % 24) + '시간' : '');
    return h ? h + '시간' + (m ? NB + m + '분' : '') : m + '분';
  }
  function info(x, now){
    var due = dueOf(x), dd = dnum(due) - dnum(now), over = now > due, rest;
    if (over) rest = dd < 0 ? (-dd) + '일' + NB + '지남' : (now - due < 60000 ? '방금' + NB + '지남' : dur(now - due) + NB + '지남');
    else if (x.tm && due - now < 2 * DAY) rest = due - now < 60000 ? '1분도' + NB + '안' + NB + '남음' : dur(due - now) + NB + '남음';
    else rest = dd === 0 ? '오늘까지' : dd === 1 ? '내일까지' : '';
    return { due: due, dd: dd, over: over, b: dd > 0 ? 'D-' + dd : dd === 0 ? 'D-DAY' : 'D+' + (-dd), s: dateTxt(x) + (rest ? ' · ' + rest : '까지'), cls: over ? 'over' : dd <= 1 ? 'soon' : '' };
  }
  function doneTxt(x){ var d = new Date(x.da || NDT.now()); return dateTxt(x) + ' 마감 · ' + (d.getMonth() + 1) + '/' + d.getDate() + ' 끝냄'; }
  function find(id){ for (var k = 0; k < L.length; k++) if (L[k].id === id) return L[k]; return null; }

  var L = load(), editing = null, rows = {}, sumHtml = '';
  root.innerHTML =
    '<div class="dc-head">' +
      '<p class="dc-hk">가장 가까운 마감</p>' +
      '<p class="dc-hn"><span class="dc-hb"></span><b class="dc-ht"></b></p>' +
      '<p class="dc-hc"><span class="dc-hd"></span><span class="dc-hr"><small class="dc-hl"></small><b class="dc-hcount" role="timer" aria-live="off"></b></span></p>' +
    '</div>' +
    '<p class="dc-sum"></p>' +
    '<form class="dc-add" novalidate>' +
      '<input class="ndt-in dc-t" maxlength="60" placeholder="마감 이름 (예: 월간 보고서 제출)" aria-label="마감 이름" autocomplete="off">' +
      '<div class="dc-dt">' +
        '<label><span class="ndt-k">날짜</span><input class="ndt-in dc-d" type="date" min="1900-01-01" max="2999-12-31" aria-label="마감 날짜"></label>' +
        '<label><span class="ndt-k">시간 <small>(비워도 돼요)</small></span><input class="ndt-in dc-tm" type="time" aria-label="마감 시간(비워도 돼요)"></label>' +
      '</div>' +
      '<button type="submit" class="ndt-btn pri dc-addb">+ 마감 추가</button>' +
    '</form>' +
    '<p class="dc-msg" aria-live="polite"></p>' +
    '<ul class="dc-list" aria-label="남은 마감 (가까운 순서)"></ul>' +
    '<details class="dc-done" open><summary>끝낸 일 <b class="dc-dn">0</b></summary><ul class="dc-dlist" aria-label="끝낸 일"></ul>' +
      '<button type="button" class="ndt-btn sm ghost dc-clear">끝낸 일 모두 지우기</button></details>' +
    '<div class="ndt-row dc-foot"><button type="button" class="ndt-btn sm dc-exdel">예시 마감만 지우기</button><button type="button" class="ndt-btn sm ghost dc-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted dc-note">남은 날은 달력 날짜로 세요(주말·공휴일 포함). 마감을 누르면 고치거나 지울 수 있어요. 넣은 마감은 이 브라우저에만 저장돼요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { head: $('.dc-head'), hb: $('.dc-hb'), ht: $('.dc-ht'), hd: $('.dc-hd'), hl: $('.dc-hl'), hcount: $('.dc-hcount'), sum: $('.dc-sum'), form: $('.dc-add'), t: $('.dc-t'), d: $('.dc-d'), tm: $('.dc-tm'),
    msg: $('.dc-msg'), list: $('.dc-list'), done: $('.dc-done'), dn: $('.dc-dn'), dlist: $('.dc-dlist'), exdel: $('.dc-exdel') };

  // 안내 한 줄은 8초 뒤 저절로 지움 — 「넣었어요: … (D-3)」가 다음 날까지 남아 목록(D-2)과 어긋나지 않게
  var msgT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 8000); }
  function setText(node, t){ if (node && node.textContent !== t) node.textContent = t; }

  function rowHtml(x, now){
    if (x.id === editing){
      return '<li class="dc-item editing" data-id="' + NDT.esc(x.id) + '"><div class="dc-ef">' +
        '<input class="ndt-in dc-et" maxlength="60" value="' + NDT.esc(x.t) + '" aria-label="마감 이름 고치기">' +
        '<div class="dc-dt"><input class="ndt-in dc-ed" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.d) + '" aria-label="마감 날짜 고치기"><input class="ndt-in dc-etm" type="time" value="' + NDT.esc(x.tm) + '" aria-label="마감 시간 고치기(선택)"></div>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn sm pri dc-esave">저장</button><button type="button" class="ndt-btn sm dc-ecancel">취소</button><button type="button" class="ndt-btn sm ghost dc-edel">지우기</button></div>' +
        '</div></li>';
    }
    var i = info(x, now), cls = x.done ? 'done' : i.cls;
    return '<li class="dc-item' + (cls ? ' ' + cls : '') + '" data-id="' + NDT.esc(x.id) + '">' +
      '<label class="dc-ck"><input type="checkbox" class="dc-chk"' + (x.done ? ' checked' : '') + ' aria-label="' + NDT.esc(x.t) + ' — 끝냄"></label>' +
      '<span class="dc-b">' + (x.done ? '끝냄' : i.b) + '</span>' +
      '<button type="button" class="dc-open" title="눌러서 고치기·지우기"><span class="dc-n">' + NDT.esc(x.t) + (x.ex ? ' <small class="dc-ex">예시</small>' : '') + '</span>' +
        '<span class="dc-s">' + NDT.esc(x.done ? doneTxt(x) : i.s) + '</span><span class="dc-sr"> — 눌러서 고치기</span></button></li>';
  }
  function render(){
    var now = NDT.now();
    var act = L.filter(function(x){ return !x.done; }).sort(function(a, b){ return dueOf(a) - dueOf(b) || a.t.localeCompare(b.t, 'ko'); });
    var dn = L.filter(function(x){ return x.done; }).sort(function(a, b){ return (b.da || 0) - (a.da || 0); });
    el.list.innerHTML = act.length ? act.map(function(x){ return rowHtml(x, now); }).join('') : '<li class="dc-empty">남은 마감이 없어요. 위에서 마감을 넣어 보세요.</li>';
    el.dlist.innerHTML = dn.map(function(x){ return rowHtml(x, now); }).join('');
    el.done.hidden = !dn.length; el.dn.textContent = dn.length;
    el.exdel.hidden = !L.some(function(x){ return x.ex; });
    rows = {};
    Array.prototype.forEach.call(root.querySelectorAll('.dc-item[data-id]'), function(li){
      if (li.classList.contains('editing')) return;
      rows[li.getAttribute('data-id')] = { li: li, b: li.querySelector('.dc-b'), s: li.querySelector('.dc-s') };
    });
    tick();
  }
  // 1초마다: 줄 순서는 그대로(마감 시각 순서는 시간이 가도 안 바뀜) — 글자·색만 고친다(입력 중인 칸·초점이 흔들리지 않게)
  function tick(){
    var now = NDT.now(), nOver = 0, nSoon = 0, nLater = 0, nDone = 0, up = null, upI = null;
    L.forEach(function(x){
      if (x.done){ nDone++; return; }
      var i = info(x, now);
      if (i.over) nOver++; else if (i.cls === 'soon') nSoon++; else nLater++;
      if (!i.over && (!upI || i.due < upI.due)){ up = x; upI = i; }
      var r = rows[x.id]; if (!r) return;
      var c = 'dc-item' + (i.cls ? ' ' + i.cls : '');
      if (r.li.className !== c) r.li.className = c;
      setText(r.b, i.b); setText(r.s, i.s);
    });
    var sh = '<span class="o">지난 마감 <b>' + nOver + '</b></span> <span class="s">오늘·내일 <b>' + nSoon + '</b></span> <span>그 뒤 <b>' + nLater + '</b></span> <span class="d">끝낸 일 <b>' + nDone + '</b></span>';
    if (sh !== sumHtml){ sumHtml = sh; el.sum.innerHTML = sh; }
    var hc = up ? (upI.cls === 'soon' ? 'soon' : '') : 'none';
    if (el.head.getAttribute('data-k') !== hc){ el.head.setAttribute('data-k', hc); el.head.className = 'dc-head' + (hc ? ' ' + hc : ''); }
    if (!up){
      setText(el.hb, '없음'); setText(el.ht, '다가오는 마감이 없어요');
      setText(el.hd, nOver ? '아래 빨간 줄(지난 마감 ' + nOver + '개)을 확인하세요' : '위에서 마감을 넣어 보세요'); setText(el.hl, ''); setText(el.hcount, '');
      return;
    }
    // 시간을 넣은 마감: 24시간 안이면 남은 시간을 초 단위로, 그보다 멀면 「1일 3시간 남음」 · 날짜만 넣은 마감: 날짜까지만
    var left = upI.due - now, day = upI.dd === 0 ? '오늘' : upI.dd === 1 ? '내일' : dateTxt({ d: up.d, tm: '' });
    setText(el.hb, upI.b); setText(el.ht, up.t);
    setText(el.hd, day + (up.tm ? ' ' + up.tm : '') + '까지');
    setText(el.hl, up.tm && left < DAY ? '남은 시간' : '');
    setText(el.hcount, !up.tm ? '' : left < DAY ? NDT.fmtCeil(left) : dur(left) + NB + '남음');
    el.hcount.classList.toggle('big', !!up.tm && left < DAY);
  }

  // 추가
  el.form.addEventListener('submit', function(e){
    e.preventDefault();
    var t = el.t.value.trim().slice(0, 60), d = el.d.value, tm = el.tm.value;
    if (!t){ msg('마감 이름을 적어 주세요.', true); el.t.focus(); return; }
    if (!okDate(d)){ msg('날짜를 골라 주세요.', true); el.d.focus(); return; }
    if (!okTime(tm)) tm = '';
    if (L.length >= MAX){ msg('마감은 ' + MAX + '개까지 넣을 수 있어요. 끝낸 일을 지운 뒤 넣어 주세요.', true); return; }
    var x = mk(t, d, tm, 0, 0); L.push(x); save(); render();
    el.t.value = ''; el.d.value = ''; el.tm.value = '';
    msg('넣었어요: ' + t + ' (' + info(x, NDT.now()).b + ')');
    el.t.focus();
  });
  // 끝냄 체크
  root.addEventListener('change', function(e){
    if (!e.target.classList || !e.target.classList.contains('dc-chk')) return;
    var li = e.target.closest('li'), id = li && li.getAttribute('data-id'), x = id && find(id); if (!x) return;
    x.done = e.target.checked; x.da = x.done ? NDT.now() : 0; save(); render();
    msg(x.done ? '끝낸 일로 옮겼어요: ' + x.t : '다시 남은 마감으로 옮겼어요: ' + x.t);
    var r = rows[id]; if (r){ var c = r.li.querySelector('.dc-chk'); if (c) try { c.focus({ preventScroll: true }); } catch(err){} }
  });
  // 고치기·지우기 (마감을 누르면 그 줄이 고치는 칸으로)
  function saveEdit(li){
    var x = find(li.getAttribute('data-id')); if (!x) return;
    var t = li.querySelector('.dc-et').value.trim().slice(0, 60), d = li.querySelector('.dc-ed').value, tm = li.querySelector('.dc-etm').value;
    if (!t){ msg('마감 이름을 적어 주세요.', true); li.querySelector('.dc-et').focus(); return; }
    if (!okDate(d)){ msg('날짜를 골라 주세요.', true); li.querySelector('.dc-ed').focus(); return; }
    x.t = t; x.d = d; x.tm = okTime(tm) ? tm : ''; x.ex = 0; editing = null; save(); render();
    msg('고쳤어요: ' + x.t + (x.done ? '' : ' (' + info(x, NDT.now()).b + ')'));
    focusRow(x.id);
  }
  function focusRow(id){ var r = rows[id]; if (r){ var b = r.li.querySelector('.dc-open'); if (b) try { b.focus({ preventScroll: true }); } catch(err){} } }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var li = b.closest('li.dc-item');
    if (b.classList.contains('dc-open') && li){
      editing = li.getAttribute('data-id'); render();
      var ed = root.querySelector('.dc-item.editing .dc-et'); if (ed){ ed.focus(); ed.select(); }
    } else if (b.classList.contains('dc-esave') && li){ saveEdit(li); }
    else if (b.classList.contains('dc-ecancel') && li){ var id = editing; editing = null; render(); msg(''); focusRow(id); }
    else if (b.classList.contains('dc-edel') && li){
      var did = li.getAttribute('data-id');
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ var x = find(did); L = L.filter(function(y){ return y.id !== did; }); editing = null; save(); render(); msg('지웠어요: ' + (x ? x.t : '')); });
    }
  });
  root.addEventListener('keydown', function(e){
    var li = e.target.closest ? e.target.closest('li.editing') : null; if (!li || e.isComposing) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT'){ e.preventDefault(); saveEdit(li); }
    else if (e.key === 'Escape'){ e.preventDefault(); var id = editing; editing = null; render(); focusRow(id); }
  });
  $('.dc-clear').addEventListener('click', function(){
    var b = this;
    NDT.confirm2(b, '한 번 더 누르면 끝낸 일을 지워요', function(){ var n = L.filter(function(x){ return x.done; }).length; L = L.filter(function(x){ return !x.done; }); editing = null; save(); render(); msg('끝낸 일 ' + n + '개를 지웠어요.'); });
  });
  el.exdel.addEventListener('click', function(){
    var n = L.filter(function(x){ return x.ex; }).length; L = L.filter(function(x){ return !x.ex; }); editing = null; save(); render();
    msg('예시 마감 ' + n + '개를 지웠어요. 이제 내 마감을 넣어 보세요. (예시는 「예시로 되돌리기」로 다시 볼 수 있어요)'); el.t.focus();
  });
  $('.dc-sample').addEventListener('click', function(){
    var b = this, own = L.filter(function(x){ return !x.ex; }).length;   // 내가 넣은 마감도 지워진다는 걸 먼저 알림
    NDT.confirm2(b, own ? '한 번 더 누르면 내 마감 ' + own + '개도 지워져요' : '한 번 더 누르면 예시로 바뀌어요', function(){ L = sample(); editing = null; store.clear(); render(); msg('예시로 되돌렸어요.'); });
  });
  // 같은 판을 다른 탭에서도 열어 두고 바꾸면 이 탭도 따라감 — 한쪽 저장이 다른 쪽에서 넣은 마감을 덮어 지우지 않게
  //   고치던 줄은 그대로 열어 두고(쓰던 글자도 그대로), 누르고 있던 칸에 초점을 돌려줌
  store.onChange(function(){
    var act = document.activeElement, li = act && root.contains(act) && act.closest ? act.closest('li.dc-item') : null;
    var fid = li ? li.getAttribute('data-id') : '', fcls = act && act.classList ? ['dc-chk', 'dc-open', 'dc-et', 'dc-ed', 'dc-etm', 'dc-esave', 'dc-ecancel', 'dc-edel'].filter(function(c){ return act.classList.contains(c); })[0] : '';
    var ed = root.querySelector('.dc-item.editing'), keep = ed ? { t: ed.querySelector('.dc-et').value, d: ed.querySelector('.dc-ed').value, tm: ed.querySelector('.dc-etm').value } : null;
    L = load();
    if (editing && !find(editing)){ editing = null; keep = null; }
    render();
    ed = root.querySelector('.dc-item.editing');
    if (ed && keep){ ed.querySelector('.dc-et').value = keep.t; ed.querySelector('.dc-ed').value = keep.d; ed.querySelector('.dc-etm').value = keep.tm; }
    if (fid && fcls) Array.prototype.forEach.call(root.querySelectorAll('.dc-item[data-id]'), function(row){
      var f = row.getAttribute('data-id') === fid ? row.querySelector('.' + fcls) : null; if (f) try { f.focus({ preventScroll: true }); } catch(err){}
    });
    msg('다른 탭에서 바꾼 내용을 불러왔어요.');
  });

  NDT.every(1000, tick);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) tick(); });
  render();
});
