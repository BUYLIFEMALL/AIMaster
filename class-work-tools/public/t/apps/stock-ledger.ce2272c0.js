/* 물품 들고 남 대장 — 실제로 쓰는 최소 기능판
   물품 목록(이름·단위·최소 수량) · 들어옴(날짜·물품·수량·어디서) / 나감(날짜·물품·수량·누구에게·메모)
   → 물품별 남은 수량 = 들어옴 합 − 나감 합(기록에서 매번 다시 셈 → 기록을 지우면 저절로 되돌아감)
   최소 수량보다 적으면 노랑 · 0 이하면 빨강 「채워야 해요」
   나감: 같은 사람(띄어쓰기·대소문자 무시)이 같은 물품을 정한 기간 안에 받았으면 「○월 ○일에 이미 받았어요」 → 한 번 더 눌러야 기록
         남은 수량보다 많이 내줘도 한 번 더 확인
   기록 목록(날짜 최근 순·물품별 거르기) · 지우기 두 번 확인 · 엑셀 붙여 넣기 · CSV 2종 · 내 브라우저 저장 · 예시로 되돌리기 · 다른 탭과 맞춤
   ⛔ 달력 날짜 기준 */
NDT.register('stock-ledger', function(root, NDT){
  var store = NDT.store('stock-ledger');
  var MAXI = 100, MAXR = 1500, MAXN = 30, MAXU = 8, MAXW = 30, MAXM = 60, SHOW = 40;
  var SRC = ['구입', '기증', '반품', '기타'];
  var DUPS = [[0, '확인 안 함'], [7, '7일'], [14, '14일'], [30, '30일'], [90, '90일'], [365, '1년']];

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 1900 && +m[1] <= 2999 && d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n).trim(); }
  function int(v, lo, hi){ var t = String(v == null ? '' : v).replace(/[,\s]/g, ''), n = t === '' ? NaN : Number(t); return isFinite(n) && n === Math.floor(n) && n >= lo && n <= hi ? n : null; }   // 소수(1.5)는 반올림하지 않고 막음
  function pQty(v){ return int(String(v == null ? '' : v).replace(/^\s*([\d,]+)\s*[가-힣a-zA-Z]{1,4}\s*$/, '$1'), 1, 999999); }   // 붙여 넣기: 「5개」·「3 자루」·「2box」도 숫자만
  function dk(key){ return key ? (key.slice(0, 4) !== today().slice(0, 4) ? key.slice(0, 4) + '년 ' : '') + NDT.dateKo(key) : ''; }
  function mdKo(key){ var p = key.split('-'); return (key.slice(0, 4) !== today().slice(0, 4) ? p[0] + '년 ' : '') + (+p[1]) + '월 ' + (+p[2]) + '일'; }
  function norm(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }

  // 예시 — 열 때마다 오늘 기준
  function sample(){
    var t = today(), A = function(n){ return NDT.addDays(t, n); };
    var I = [['p', '복사 용지(A4)', '박스', 3], ['b', '볼펜', '자루', 20], ['k', '프린터 토너', '개', 1], ['m', '텀블러', '개', 10], ['e', '에코백', '개', 10], ['x', '교재 「엑셀 기초」', '권', 5]];
    var ids = {}, items = I.map(function(a){ var id = NDT.uid(); ids[a[0]] = id; return { id: id, n: a[1], u: a[2], min: a[3], ex: 1 }; });
    var R = [
      ['in', -20, 'p', 10, '구입', ''], ['out', -10, 'p', 4, '영업팀', ''], ['out', -3, 'p', 4, '총무팀', '복합기 옆 보관'],
      ['in', -25, 'b', 50, '구입', ''], ['out', -7, 'b', 12, '신입 교육', ''],
      ['in', -40, 'k', 2, '구입', ''], ['out', -5, 'k', 2, '2층 프린터', '하나는 불량이라 반품 예정'],
      ['in', -14, 'm', 30, '구입', ''], ['out', -12, 'm', 1, '김민준', '봄 행사 경품'], ['out', -2, 'm', 1, '이서연', ''], ['out', -1, 'm', 1, '박지훈', ''],
      ['in', -15, 'e', 20, '기증', '협력사 기증'], ['out', -6, 'e', 15, '박람회 참가자', ''],
      ['in', -9, 'x', 20, '구입', ''], ['in', -4, 'x', 2, '반품', '파본 교환분'], ['out', -3, 'x', 1, '최지우', '주말반']
    ];
    var recs = R.map(function(a){ return { id: NDT.uid(), t: a[0], d: A(a[1]), it: ids[a[2]], q: a[3], w: a[4], m: a[5], ex: 1 }; });
    return { items: items, recs: recs, dup: 30, fit: '' };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items) || !Array.isArray(s.recs)) return sample();
    var seen = {};
    var items = s.items.filter(function(x){ return x && clean(x.n, MAXN); }).slice(0, MAXI).map(function(x){
      var id = /^[a-z0-9]{4,24}$/.test(String(x.id)) && !seen[x.id] ? String(x.id) : NDT.uid(); seen[id] = 1;
      return { id: id, n: clean(x.n, MAXN), u: clean(x.u, MAXU) || '개', min: int(x.min, 0, 999999) || 0, ex: x.ex ? 1 : 0 };
    });
    var recs = s.recs.filter(function(r){ return r && seen[r.it] && okDate(r.d) && int(r.q, 1, 999999) != null; }).slice(0, MAXR).map(function(r){
      return { id: /^[a-z0-9]{4,24}$/.test(String(r.id)) ? String(r.id) : NDT.uid(), t: r.t === 'in' ? 'in' : 'out', d: r.d, it: r.it, q: int(r.q, 1, 999999), w: clean(r.w, MAXW), m: clean(r.m, MAXM), ex: r.ex ? 1 : 0 };
    });
    var dup = DUPS.some(function(o){ return o[0] === s.dup; }) ? s.dup : 30;
    return { items: items, recs: recs, dup: dup, fit: seen[s.fit] ? s.fit : '' };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); el.warn.hidden = saveOk; }
  function item(id){ for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function left(id){ var n = 0; S.recs.forEach(function(r){ if (r.it === id) n += r.t === 'in' ? r.q : -r.q; }); return n; }
  function lvl(x){ var n = left(x.id); return n <= 0 ? 'zero' : n < x.min ? 'low' : ''; }
  function qu(n, x){ return n + (x ? x.u : ''); }

  root.innerHTML =
    '<p class="sl-sum" aria-live="polite"></p>' +
    '<p class="sl-warn" hidden>이 브라우저가 저장을 막고 있어요. 지금 화면은 쓸 수 있지만 새로고침하면 사라져요.</p>' +
    '<section class="sl-sec" aria-label="물품별 남은 수량"><h4 class="sl-h">물품별 남은 수량</h4><ul class="sl-items"></ul>' +
      '<details class="sl-more sl-additem"><summary>＋ 물품 추가</summary><form class="sl-iform" novalidate>' +
        '<label class="sl-f sl-fn"><span class="ndt-k">물품 이름</span><input class="ndt-in sl-in-n" maxlength="' + MAXN + '" placeholder="예: 포스트잇" autocomplete="off"></label>' +
        '<label class="sl-f"><span class="ndt-k">단위</span><input class="ndt-in sl-in-u" maxlength="' + MAXU + '" placeholder="개·박스·권" value="개" autocomplete="off"></label>' +
        '<label class="sl-f"><span class="ndt-k">최소 수량</span><input class="ndt-in sl-in-min" type="number" inputmode="numeric" min="0" max="999999" value="0"></label>' +
        '<button type="submit" class="ndt-btn sl-iadd">물품 넣기</button></form></details>' +
    '</section>' +
    '<form class="sl-form" novalidate aria-label="들어옴·나감 기록하기">' +
      '<h4 class="sl-h">기록하기</h4>' +
      '<div class="sl-seg" role="group" aria-label="들어옴 또는 나감">' +
        '<button type="button" class="sl-tb" data-t="out" aria-pressed="true">나감 (내줌)</button>' +
        '<button type="button" class="sl-tb" data-t="in" aria-pressed="false">들어옴 (채움)</button>' +
      '</div>' +
      '<div class="sl-grid">' +
        '<label class="sl-f sl-wide"><span class="ndt-k">물품</span><select class="ndt-in sl-it"></select></label>' +
        '<label class="sl-f"><span class="ndt-k">날짜</span><input class="ndt-in sl-d" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="sl-f"><span class="ndt-k sl-ql">수량</span><input class="ndt-in sl-q" type="number" inputmode="numeric" min="1" max="999999" value="1"></label>' +
        '<label class="sl-f sl-wide sl-fw"><span class="ndt-k">누구에게</span><input class="ndt-in sl-w" maxlength="' + MAXW + '" placeholder="예: 김민준 · 영업팀" autocomplete="off" list=""></label>' +
        '<label class="sl-f sl-wide sl-fs" hidden><span class="ndt-k">어디서</span><select class="ndt-in sl-s">' + SRC.map(function(s){ return '<option>' + s + '</option>'; }).join('') + '</select></label>' +
        '<label class="sl-f sl-wide"><span class="ndt-k">메모 <small>(비워도 돼요)</small></span><input class="ndt-in sl-m" maxlength="' + MAXM + '" placeholder="예: 봄 행사 경품" autocomplete="off"></label>' +
      '</div>' +
      '<div class="sl-alert" role="alert" hidden></div>' +
      '<button type="submit" class="ndt-btn pri sl-go">나감 기록하기</button>' +
    '</form>' +
    '<p class="sl-msg" aria-live="polite"></p>' +
    '<section class="sl-sec" aria-label="기록 목록"><div class="sl-lhead"><h4 class="sl-h">기록 목록</h4>' +
      '<label class="sl-fitw"><span class="ndt-k">물품별 보기</span><select class="ndt-in sl-fit"></select></label></div>' +
      '<p class="sl-count ndt-muted"></p><ul class="sl-recs"></ul></section>' +
    '<details class="sl-more sl-paste"><summary>엑셀에서 붙여 넣기</summary>' +
      '<p class="ndt-muted">엑셀·구글 시트에서 칸을 이 순서로 복사해 붙여 넣으세요: <b>날짜 · 구분(들어옴/나감) · 물품 · 수량 · 어디서/누구에게 · 메모</b>. 첫 줄 제목은 건너뛰고, 목록에 없는 물품은 새로 만들어요(단위 「개」).</p>' +
      '<textarea class="ndt-in sl-ta" rows="4" placeholder="2026-11-20	들어옴	복사 용지(A4)	5	구입&#10;2026-11-21	나감	텀블러	1	김민준	행사 경품"></textarea>' +
      '<button type="button" class="ndt-btn sl-pgo">붙여 넣은 기록 넣기</button></details>' +
    '<div class="sl-set"><label><span class="ndt-k">중복 지급 확인 기간</span><select class="ndt-in sl-dup">' + DUPS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<p class="ndt-muted">같은 사람이 같은 물품을 이 기간 안에 받았으면 나감 기록 때 알려 줘요.</p></div>' +
    '<div class="ndt-row sl-foot">' +
      '<button type="button" class="ndt-btn sm sl-csv1">남은 수량 CSV</button><button type="button" class="ndt-btn sm sl-csv2">기록 CSV</button>' +
      '<button type="button" class="ndt-btn sm sl-exdel">예시만 지우기</button><button type="button" class="ndt-btn sm ghost sl-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sl-note">남은 수량은 들어옴 합계에서 나감 합계를 뺀 값이에요. 기록을 지우면 남은 수량도 저절로 되돌아가요. 이름·내용은 이 브라우저에만 저장돼요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sum: $('.sl-sum'), warn: $('.sl-warn'), items: $('.sl-items'), iform: $('.sl-iform'), inN: $('.sl-in-n'), inU: $('.sl-in-u'), inMin: $('.sl-in-min'),
    form: $('.sl-form'), it: $('.sl-it'), d: $('.sl-d'), q: $('.sl-q'), w: $('.sl-w'), s: $('.sl-s'), m: $('.sl-m'), fw: $('.sl-fw'), fs: $('.sl-fs'), alert: $('.sl-alert'), go: $('.sl-go'),
    msg: $('.sl-msg'), fit: $('.sl-fit'), count: $('.sl-count'), recs: $('.sl-recs'), ta: $('.sl-ta'), dup: $('.sl-dup'), exdel: $('.sl-exdel') };
  // 받는 사람 자동 완성 목록(이 카드 안에서만 쓰는 이름)
  var dlId = 'sl-dl-' + NDT.uid(), dl = document.createElement('datalist'); dl.id = dlId; root.appendChild(dl); el.w.setAttribute('list', dlId);
  el.d.value = today();
  var T = 'out', pending = '', editing = null, showAll = false;

  var msgT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 9000); }
  function setT(t){
    T = t; clearPending();
    Array.prototype.forEach.call(root.querySelectorAll('.sl-tb'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-t') === t)); });
    el.fw.hidden = t !== 'out'; el.fs.hidden = t !== 'in';
    el.go.textContent = t === 'out' ? '나감 기록하기' : '들어옴 기록하기';
    el.form.classList.toggle('in', t === 'in');
  }
  function clearPending(){ pending = ''; el.alert.hidden = true; el.alert.innerHTML = ''; el.go.textContent = T === 'out' ? '나감 기록하기' : '들어옴 기록하기'; el.go.classList.remove('sl-again'); }

  function itemRow(x){
    var n = left(x.id), l = lvl(x);
    if (x.id === editing){
      var nr = S.recs.filter(function(r){ return r.it === x.id; }).length;
      return '<li class="sl-item editing" data-id="' + NDT.esc(x.id) + '"><div class="sl-ef">' +
        '<label class="sl-f sl-fn"><span class="ndt-k">물품 이름</span><input class="ndt-in sl-en" maxlength="' + MAXN + '" value="' + NDT.esc(x.n) + '"></label>' +
        '<label class="sl-f"><span class="ndt-k">단위</span><input class="ndt-in sl-eu" maxlength="' + MAXU + '" value="' + NDT.esc(x.u) + '"></label>' +
        '<label class="sl-f"><span class="ndt-k">최소 수량</span><input class="ndt-in sl-emin" type="number" inputmode="numeric" min="0" max="999999" value="' + x.min + '"></label>' +
        '</div><div class="ndt-row"><button type="button" class="ndt-btn sm pri sl-esave">저장</button><button type="button" class="ndt-btn sm sl-ecancel">취소</button>' +
        '<button type="button" class="ndt-btn sm ghost sl-edel" data-n="' + nr + '">물품 지우기</button></div></li>';
    }
    return '<li class="sl-item' + (l ? ' ' + l : '') + '" data-id="' + NDT.esc(x.id) + '">' +
      '<div class="sl-iname"><b>' + NDT.esc(x.n) + '</b>' + (x.ex ? ' <small class="sl-ex">예시</small>' : '') + '<span class="ndt-muted">최소 ' + NDT.esc(qu(x.min, x)) + '</span></div>' +
      '<div class="sl-ileft"><span class="sl-num">' + NDT.esc(qu(n, x)) + '</span>' + (l ? '<span class="sl-badge">' + (l === 'zero' ? '다 떨어짐 · ' : '') + '채워야 해요</span>' : '<span class="sl-okb">넉넉해요</span>') + '</div>' +
      '<div class="sl-iact"><button type="button" class="ndt-btn sm ghost sl-show">기록 보기</button><button type="button" class="ndt-btn sm ghost sl-edit">고치기</button></div></li>';
  }
  function recRow(r){
    var x = item(r.it);
    return '<li class="sl-rec ' + r.t + '" data-id="' + NDT.esc(r.id) + '">' +
      '<div class="sl-rtop"><span class="sl-rt">' + (r.t === 'in' ? '들어옴' : '나감') + '</span><span class="sl-rd">' + dk(r.d) + '</span>' + (r.ex ? '<small class="sl-ex">예시</small>' : '') + '</div>' +
      '<p class="sl-rmain"><b>' + NDT.esc(x ? x.n : '?') + '</b> ' + (r.t === 'in' ? '+' : '−') + NDT.esc(qu(r.q, x)) +
        (r.w ? ' <span class="sl-rw">' + (r.t === 'in' ? '· ' : '→ ') + NDT.esc(r.w) + '</span>' : '') + '</p>' +
      (r.m ? '<p class="sl-rm">' + NDT.esc(r.m) + '</p>' : '') +
      '<button type="button" class="ndt-btn sm ghost sl-rdel" aria-label="' + NDT.esc((x ? x.n : '') + ' ' + dk(r.d) + ' 기록 지우기') + '">지우기</button></li>';
  }
  function sortedRecs(){
    return S.recs.slice().sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : S.recs.indexOf(b) - S.recs.indexOf(a); });
  }
  function render(){
    var low = 0, zero = 0;
    S.items.forEach(function(x){ var l = lvl(x); if (l === 'low') low++; else if (l === 'zero') zero++; });
    el.sum.innerHTML = '<span>물품 <b>' + S.items.length + '</b>가지</span> <span class="z">다 떨어짐 <b>' + zero + '</b></span> <span class="l">최소 수량보다 적음 <b>' + low + '</b></span> <span class="r">기록 <b>' + S.recs.length + '</b>줄</span>';
    var ord = S.items.slice().sort(function(a, b){ var o = { zero: 0, low: 1, '': 2 }; return o[lvl(a)] - o[lvl(b)]; });
    el.items.innerHTML = ord.length ? ord.map(itemRow).join('') : '<li class="sl-empty">아직 물품이 없어요. 아래 「＋ 물품 추가」로 넣어 보세요.</li>';
    // 물품 고르기 칸
    var cur = el.it.value;
    el.it.innerHTML = S.items.length ? S.items.map(function(x){ return '<option value="' + NDT.esc(x.id) + '">' + NDT.esc(x.n) + ' (남음 ' + NDT.esc(qu(left(x.id), x)) + ')</option>'; }).join('') : '<option value="">먼저 물품을 넣어 주세요</option>';
    if (cur && item(cur)) el.it.value = cur;
    el.fit.innerHTML = '<option value="">모든 물품</option>' + S.items.map(function(x){ return '<option value="' + NDT.esc(x.id) + '">' + NDT.esc(x.n) + '</option>'; }).join('');
    el.fit.value = S.fit;
    var V = sortedRecs().filter(function(r){ return !S.fit || r.it === S.fit; }), shown = showAll ? V : V.slice(0, SHOW);
    el.count.textContent = (S.fit ? item(S.fit).n + ' · ' : '') + '기록 ' + V.length + '줄' + (V.length > shown.length ? ' 중 최근 ' + shown.length + '줄' : '') + (S.fit ? ' · 남은 수량 ' + qu(left(S.fit), item(S.fit)) : '');
    el.recs.innerHTML = (shown.length ? shown.map(recRow).join('') : '<li class="sl-empty">' + (S.recs.length ? '이 물품의 기록이 없어요.' : '아직 기록이 없어요. 위에서 들어옴·나감을 적어 보세요.') + '</li>') +
      (V.length > shown.length ? '<li class="sl-moreli"><button type="button" class="ndt-btn sm sl-all">나머지 ' + (V.length - shown.length) + '줄 더 보기</button></li>' : '');
    el.dup.value = String(S.dup);
    var names = {}; S.recs.forEach(function(r){ if (r.t === 'out' && r.w) names[r.w] = 1; });
    dl.innerHTML = Object.keys(names).slice(0, 200).map(function(n){ return '<option value="' + NDT.esc(n) + '"></option>'; }).join('');
    el.exdel.hidden = !S.items.some(function(x){ return x.ex; }) && !S.recs.some(function(r){ return r.ex; });
  }

  // 기록하기 — 경고가 있으면 첫 번째 누름은 알림만, 같은 내용으로 한 번 더 누르면 기록
  function formSig(){ return [T, el.it.value, el.d.value, el.q.value, el.w.value, el.s.value, el.m.value].join('\u0001'); }
  el.form.addEventListener('input', function(){ if (pending) clearPending(); });
  el.form.addEventListener('change', function(){ if (pending && pending !== formSig()) clearPending(); });
  el.form.addEventListener('submit', function(e){
    e.preventDefault();
    var x = item(el.it.value), d = el.d.value, q = int(el.q.value, 1, 999999), w = T === 'out' ? clean(el.w.value, MAXW) : el.s.value, m = clean(el.m.value, MAXM);
    if (!x){ msg('먼저 「＋ 물품 추가」로 물품을 넣어 주세요.', true); return; }
    if (!okDate(d)){ msg('날짜를 골라 주세요.', true); el.d.focus(); return; }
    if (q == null){ msg('수량은 1 이상 숫자로 적어 주세요.', true); el.q.focus(); return; }
    if (S.recs.length >= MAXR){ msg('기록은 ' + MAXR + '줄까지예요. 오래된 기록을 CSV로 내보낸 뒤 지워 주세요.', true); return; }
    var warns = [];
    if (T === 'out'){
      var n = left(x.id);
      if (q > n) warns.push('남은 수량은 ' + qu(n, x) + '이에요. 그대로 내주면 ' + qu(n - q, x) + '가 돼요.');
      if (w && S.dup > 0){
        var hit = S.recs.filter(function(r){ return r.t === 'out' && r.it === x.id && norm(r.w) === norm(w) && Math.abs(NDT.diffDays(r.d, d)) < S.dup; })
          .sort(function(a, b){ return a.d < b.d ? 1 : -1; });
        if (hit.length) warns.push(w + '님은 ' + mdKo(hit[0].d) + '에 이미 받았어요 (' + x.n + ' ' + qu(hit[0].q, x) + (hit.length > 1 ? ' · 기간 안에 ' + hit.length + '번' : '') + ').');
      }
    }
    var sig = formSig();
    if (warns.length && pending !== sig){
      pending = sig;
      el.alert.innerHTML = '<b>잠깐만요</b><ul>' + warns.map(function(t){ return '<li>' + NDT.esc(t) + '</li>'; }).join('') + '</ul><p>그래도 기록하려면 아래 단추를 한 번 더 눌러 주세요. 안 주려면 내용을 고치거나 그대로 두세요.</p>';
      el.alert.hidden = false; el.go.textContent = '그래도 기록하기'; el.go.classList.add('sl-again');
      NDT.say(warns.join(' '));
      return;
    }
    S.recs.push({ id: NDT.uid(), t: T, d: d, it: x.id, q: q, w: w, m: m, ex: 0 });
    save(); clearPending(); render();
    var after = left(x.id), l = lvl(x);
    msg((T === 'in' ? '들어옴 ' : '나감 ') + '기록했어요: ' + x.n + ' ' + (T === 'in' ? '+' : '−') + qu(q, x) + ' → 남은 수량 ' + qu(after, x) + (l ? ' · 채워야 해요' : ''), !!l);
    el.q.value = '1'; el.w.value = ''; el.m.value = '';
  });
  // 물품 추가
  el.iform.addEventListener('submit', function(e){
    e.preventDefault();
    var n = clean(el.inN.value, MAXN), u = clean(el.inU.value, MAXU) || '개', mn = int(el.inMin.value || 0, 0, 999999);
    if (!n){ msg('물품 이름을 적어 주세요.', true); el.inN.focus(); return; }
    if (S.items.some(function(x){ return norm(x.n) === norm(n); })){ msg('「' + n + '」은 이미 목록에 있어요.', true); el.inN.focus(); return; }
    if (mn == null){ msg('최소 수량은 0 이상 숫자로 적어 주세요.', true); el.inMin.focus(); return; }
    if (S.items.length >= MAXI){ msg('물품은 ' + MAXI + '가지까지예요.', true); return; }
    var x = { id: NDT.uid(), n: n, u: u, min: mn, ex: 0 }; S.items.push(x); save(); render();
    el.it.value = x.id; el.inN.value = ''; el.inMin.value = '0';
    msg('물품을 넣었어요: ' + n + ' — 아래 「기록하기」에서 「들어옴」으로 처음 수량을 적어 주세요.');
    setT('in');
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('sl-tb')){ setT(b.getAttribute('data-t')); return; }
    if (b.classList.contains('sl-all')){ showAll = true; render(); return; }
    var li = b.closest('li'), id = li ? li.getAttribute('data-id') : '';
    if (b.classList.contains('sl-show')){ S.fit = id; showAll = false; save(); render(); el.fit.focus(); return; }
    if (b.classList.contains('sl-edit')){ editing = id; render(); var f = root.querySelector('.sl-item.editing .sl-en'); if (f) f.focus(); return; }
    if (b.classList.contains('sl-ecancel')){ editing = null; render(); return; }
    if (b.classList.contains('sl-esave')){ saveItem(li); return; }
    if (b.classList.contains('sl-edel')){
      var x = item(id), nr = +b.getAttribute('data-n');
      NDT.confirm2(b, nr ? '기록 ' + nr + '줄도 지워져요 · 한 번 더' : '한 번 더 누르면 지워요', function(){
        S.items = S.items.filter(function(y){ return y.id !== id; }); S.recs = S.recs.filter(function(r){ return r.it !== id; });
        if (S.fit === id) S.fit = ''; editing = null; save(); render(); msg('물품을 지웠어요: ' + (x ? x.n : ''));
      });
      return;
    }
    if (b.classList.contains('sl-rdel')){
      var r = null; S.recs.forEach(function(y){ if (y.id === id) r = y; });
      if (!r) return;
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){
        var x = item(r.it), before = left(r.it);
        S.recs = S.recs.filter(function(y){ return y.id !== id; }); save(); render();
        msg('기록을 지웠어요 — ' + (x ? x.n + ' 남은 수량 ' + qu(before, x) + ' → ' + qu(left(r.it), x) : ''));
      });
    }
  });
  function saveItem(li){
    var x = item(li.getAttribute('data-id')); if (!x) return;
    var n = clean(li.querySelector('.sl-en').value, MAXN), u = clean(li.querySelector('.sl-eu').value, MAXU) || '개', mn = int(li.querySelector('.sl-emin').value || 0, 0, 999999);
    if (!n){ msg('물품 이름을 적어 주세요.', true); li.querySelector('.sl-en').focus(); return; }
    if (S.items.some(function(y){ return y.id !== x.id && norm(y.n) === norm(n); })){ msg('「' + n + '」은 이미 목록에 있어요.', true); return; }
    if (mn == null){ msg('최소 수량은 0 이상 숫자로 적어 주세요.', true); return; }
    x.n = n; x.u = u; x.min = mn; x.ex = 0; editing = null; save(); render(); msg('고쳤어요: ' + n);
  }
  root.addEventListener('keydown', function(e){
    var li = e.target.closest ? e.target.closest('li.editing') : null; if (!li || e.isComposing) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT'){ e.preventDefault(); saveItem(li); }
    else if (e.key === 'Escape'){ e.preventDefault(); editing = null; render(); }
  });
  el.fit.addEventListener('change', function(){ S.fit = el.fit.value; showAll = false; save(); render(); });
  el.dup.addEventListener('change', function(){ S.dup = +el.dup.value; save(); clearPending(); msg('중복 지급 확인 기간: ' + el.dup.options[el.dup.selectedIndex].text); });

  // 엑셀 붙여 넣기 — 날짜 · 구분 · 물품 · 수량 · 어디서/누구에게 · 메모
  function pDate(s){
    s = String(s || '').trim().replace(/\.$/, ''); var m, y = +today().slice(0, 4), mo, da;
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?$/.exec(s))){ y = +m[1]; mo = +m[2]; da = +m[3]; }
    else if ((m = /^(\d{2})[-.](\d{1,2})[-.](\d{1,2})$/.exec(s))){ y = 2000 + +m[1]; mo = +m[2]; da = +m[3]; }
    else if ((m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?$/.exec(s))){ mo = +m[1]; da = +m[2]; }
    else return '';
    var k = y + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0');
    return okDate(k) ? k : '';
  }
  function pType(s){ s = String(s || '').replace(/\s/g, ''); if (/^(들어|입고|채움|구입|in|\+)/i.test(s)) return 'in'; if (/^(나|출고|지급|내줌|배부|out|-|−)/i.test(s)) return 'out'; return ''; }
  $('.sl-pgo').addEventListener('click', function(){
    var rows = NDT.parseTable(el.ta.value), add = 0, newI = 0, bad = [];
    if (!rows.length){ msg('붙여 넣은 내용이 없어요.', true); el.ta.focus(); return; }
    rows.forEach(function(c, i){
      if (i === 0 && /날짜|일자|구분/.test(c.join(''))) return;
      var d = pDate(c[0]), t = pType(c[1]), n = clean(c[2], MAXN), q = pQty(c[3]);
      if (!d || !t || !n || q == null || S.recs.length >= MAXR){ bad.push(i + 1); return; }
      var x = null; S.items.forEach(function(y){ if (norm(y.n) === norm(n)) x = y; });
      if (!x){ if (S.items.length >= MAXI){ bad.push(i + 1); return; } x = { id: NDT.uid(), n: n, u: '개', min: 0, ex: 0 }; S.items.push(x); newI++; }
      var w = clean(c[4], MAXW); if (t === 'in' && !w) w = '기타';
      S.recs.push({ id: NDT.uid(), t: t, d: d, it: x.id, q: q, w: w, m: clean(c[5], MAXM), ex: 0 }); add++;
    });
    if (add){ save(); render(); el.ta.value = ''; }
    msg(add ? '기록 ' + add + '줄을 넣었어요' + (newI ? ' · 새 물품 ' + newI + '가지(단위 「개」 — 「고치기」로 바꿀 수 있어요)' : '') + (bad.length ? ' · 못 읽은 줄 ' + bad.slice(0, 8).join(', ') + '번째' : '') : '읽을 수 있는 줄이 없어요. 날짜·구분·물품·수량 순서인지 확인해 주세요.', !add || bad.length > 0);
  });
  // CSV
  $('.sl-csv1').addEventListener('click', function(){
    var rows = [['물품', '단위', '남은 수량', '최소 수량', '상태']];
    S.items.forEach(function(x){ var l = lvl(x); rows.push([x.n, x.u, left(x.id), x.min, l === 'zero' ? '다 떨어짐' : l === 'low' ? '채워야 해요' : '넉넉함']); });
    NDT.csv('물품_남은수량_' + today() + '.csv', rows, { text: [0] }); msg('남은 수량 CSV를 내려받았어요.');
  });
  $('.sl-csv2').addEventListener('click', function(){
    var rows = [['날짜', '구분', '물품', '수량', '단위', '어디서/누구에게', '메모']];
    sortedRecs().reverse().forEach(function(r){ var x = item(r.it); rows.push([r.d, r.t === 'in' ? '들어옴' : '나감', x ? x.n : '', r.q, x ? x.u : '', r.w, r.m]); });
    NDT.csv('물품_기록_' + today() + '.csv', rows, { text: [2, 5, 6] }); msg('기록 CSV를 내려받았어요(엑셀에서 열면 돼요).');
  });
  el.exdel.addEventListener('click', function(){
    var own = {}; S.recs.forEach(function(r){ if (!r.ex) own[r.it] = 1; });
    S.recs = S.recs.filter(function(r){ return !r.ex; });
    S.items = S.items.filter(function(x){ if (x.ex && own[x.id]){ x.ex = 0; return true; } return !x.ex; });
    if (S.fit && !item(S.fit)) S.fit = ''; editing = null; save(); render();
    msg('예시를 지웠어요. 「＋ 물품 추가」로 내 물품을 넣어 보세요.');
  });
  $('.sl-sample').addEventListener('click', function(){
    var b = this, own = S.recs.filter(function(r){ return !r.ex; }).length;
    NDT.confirm2(b, own ? '내 기록 ' + own + '줄도 지워져요 · 한 번 더' : '한 번 더 누르면 예시로', function(){
      S = sample(); editing = null; showAll = false; store.clear(); el.warn.hidden = true; clearPending(); render(); el.d.value = today(); msg('예시로 되돌렸어요.');
    });
  });
  store.onChange(function(){ S = load(); if (editing && !item(editing)) editing = null; render(); msg('다른 탭에서 바꾼 내용을 불러왔어요.'); });
  NDT.onNewDay(function(k, old){ if (el.d.value === old) el.d.value = k; render(); });
  setT('out');
  render();
});
