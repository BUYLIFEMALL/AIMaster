/* 샘플 발송 대장 — 실제로 쓰는 최소 기능판
   보낸 날 · 받는 곳 · 제품 · 메모 → 한 줄 더하기. 같은 받는 곳·같은 제품(띄어쓰기·대소문자 무시)이면 보낸 날 순서대로 차수 자동
   회신 적기: 회신 날 · 상태(회신 대기 · 수정 요청 · 확정 · 보류) · 내용 → 회신 대기 줄은 「○일째 대기」, 기준 일수를 넘으면 빨강
   받는 곳 × 제품 묶음: 보낸 횟수 · 첫 발송일 · 지금 상태 · 확정까지 걸린 날(첫 발송 → 확정 회신)
   정렬(대기 오래된 순 · 보낸 날 최근 순) · 상태 거르기 · CSV · 회신 독촉 목록 복사 · 지우기 두 번 확인 · 내 브라우저 저장
   ⛔ 확정 여부는 사람이 고름 — 도구가 판정하지 않음 · 달력 날짜 기준 */
NDT.register('sample-tracker', function(root, NDT){
  var store = NDT.store('sample-tracker');
  var MAXR = 1500, MAXT = 40, MAXM = 120;
  var ST = [['wait', '회신 대기'], ['fix', '수정 요청'], ['ok', '확정'], ['hold', '보류']];
  function stName(k){ return ST.filter(function(s){ return s[0] === k; })[0][1]; }
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; var d = new Date(+m[1], +m[2] - 1, +m[3]); return +m[1] >= 2000 && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function norm(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function dk(k){ return k ? (k.slice(0, 4) !== today().slice(0, 4) ? k.slice(0, 4) + '년 ' : '') + NDT.dateKo(k) : '—'; }

  function sample(){
    var t = today(), A = function(n){ return NDT.addDays(t, n); };
    var R = [
      [-40, '(예시) 소담치킨 본사', '매운 양념 소스', '2kg 2봉', -33, 'fix', '더 맵게, 단맛 줄여 달라고 함'],
      [-26, '(예시) 소담치킨 본사', '매운 양념 소스', '청양고추 늘림', -20, 'fix', '매운맛 좋음, 마늘 향 조금 더'],
      [-12, '(예시) 소담치킨 본사', '매운 양념 소스', '마늘 늘림', -5, 'ok', '이 맛으로 확정 — 단가 협의로 넘어감'],
      [-15, '(예시) 바른도시락', '참깨 드레싱', '1kg 1통', -9, 'fix', '점도를 조금 묽게'],
      [-6, '(예시) 바른도시락', '참깨 드레싱', '묽게 조정', '', 'wait', ''],
      [-11, '(예시) 새봄베이커리', '버터 갈릭 소스', '냉장 보관 요청', '', 'wait', ''],
      [-3, '(예시) 하늘분식', '떡볶이 소스', '3종 맛 비교용', '', 'wait', '']
    ];
    return { list: R.map(function(r, i){ return { id: NDT.uid(), d: A(r[0]), to: r[1], p: r[2], m: r[3], rd: r[4] === '' ? '' : A(r[4]), s: r[5], r: r[6], o: i }; }), lim: 7, sort: 'wait', filt: '', ex: 1 };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.list)) return sample();
    var list = s.list.filter(function(x){ return x && okDate(x.d) && clean(x.to, MAXT) && clean(x.p, MAXT); }).slice(0, MAXR).map(function(x, i){
      return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), d: x.d, to: clean(x.to, MAXT), p: clean(x.p, MAXT), m: clean(x.m, MAXM), rd: okDate(x.rd) ? x.rd : '', s: ST.some(function(t){ return t[0] === x.s; }) ? x.s : 'wait', r: clean(x.r, MAXM), o: isFinite(+x.o) ? +x.o : i };
    });
    var lim = Math.round(Number(s.lim)); return { list: list, lim: lim >= 1 && lim <= 365 ? lim : 7, sort: s.sort === 'recent' ? 'recent' : 'wait', filt: /^(wait|fix|ok|hold|late)?$/.test(s.filt || '') ? (s.filt || '') : '', ex: s.ex ? 1 : 0 };
  }
  var S = load(), saveOk = true, openId = '';
  function save(){ saveOk = store.set(S); $('.st-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  // 차수·묶음 계산
  function groups(){
    var g = {}, order = [];
    S.list.slice().sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o; }).forEach(function(x){
      var k = norm(x.to) + '\u0001' + norm(x.p), G = g[k] || (g[k] = (order.push(k), { to: x.to, p: x.p, rows: [] }));
      G.rows.push(x); x.n = G.rows.length;
    });
    return order.map(function(k){
      var G = g[k], first = G.rows[0], last = G.rows[G.rows.length - 1], okRow = G.rows.filter(function(x){ return x.s === 'ok'; })[0];
      G.first = first.d; G.last = last; G.cnt = G.rows.length;
      G.okDays = okRow ? NDT.diffDays(first.d, okRow.rd || okRow.d) : null; G.okN = okRow ? okRow.n : null;
      G.afterOk = okRow ? G.rows.filter(function(x){ return x.d > okRow.d; }).length : 0;
      return G;
    });
  }
  function waitDays(x){ return x.s === 'wait' ? NDT.diffDays(x.d, today()) : null; }

  // ── 화면 ──
  var dlT = 'st-dlt-' + NDT.uid(), dlP = 'st-dlp-' + NDT.uid();
  root.innerHTML =
    '<div class="st-form ndt-noprint">' +
      '<label class="st-f"><span class="ndt-k">보낸 날</span><input class="ndt-in" type="date" data-f="d"></label>' +
      '<label class="st-f"><span class="ndt-k">받는 곳</span><input class="ndt-in" data-f="to" maxlength="' + MAXT + '" list="' + dlT + '" placeholder="예: 소담치킨 본사"><datalist id="' + dlT + '"></datalist></label>' +
      '<label class="st-f"><span class="ndt-k">제품</span><input class="ndt-in" data-f="p" maxlength="' + MAXT + '" list="' + dlP + '" placeholder="예: 매운 양념 소스"><datalist id="' + dlP + '"></datalist></label>' +
      '<label class="st-f st-mm"><span class="ndt-k">메모(수량·바꾼 점)</span><input class="ndt-in" data-f="m" maxlength="' + MAXM + '" placeholder="예: 2kg 2봉 · 단맛 줄임"></label>' +
      '<button type="button" class="ndt-btn pri st-add">더하기</button>' +
      '<p class="st-hint" aria-live="polite"></p>' +
    '</div>' +
    '<div class="st-bar ndt-noprint">' +
      '<label><span class="ndt-k">회신 기다리는 기준</span> <input class="ndt-in st-lim" inputmode="numeric" maxlength="3"> 일</label>' +
      '<label><span class="ndt-k">보기</span> <select class="ndt-in st-filt"><option value="">모두</option><option value="late">기준 넘긴 대기만</option>' + ST.map(function(s){ return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join('') + '</select></label>' +
      '<label><span class="ndt-k">순서</span> <select class="ndt-in st-sort"><option value="wait">대기 오래된 순</option><option value="recent">보낸 날 최근 순</option></select></label>' +
    '</div>' +
    '<p class="st-stat" aria-live="polite"></p>' +
    '<ul class="st-list"></ul>' +
    '<section class="st-gbox"><h4>받는 곳 × 제품 묶음</h4><div class="st-tw"><table class="st-g"><thead><tr><th>받는 곳</th><th>제품</th><th class="st-r">보낸 횟수</th><th>첫 발송</th><th>지금 상태</th><th class="st-r">확정까지</th></tr></thead><tbody></tbody></table></div></section>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri st-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn st-copy">회신 독촉 목록 복사</button>' +
      '<button type="button" class="ndt-btn st-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost st-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted st-note ndt-noprint"></p><div class="st-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var fD = $('[data-f="d"]'), fT = $('[data-f="to"]'), fP = $('[data-f="p"]'), fM = $('[data-f="m"]');

  function hint(){
    var to = clean(fT.value, MAXT), p = clean(fP.value, MAXT);
    if (!to || !p){ $('.st-hint').textContent = ''; return; }
    var n = S.list.filter(function(x){ return norm(x.to) === norm(to) && norm(x.p) === norm(p); }).length;
    $('.st-hint').textContent = '→ ' + (n + 1) + '차로 적혀요' + (n ? ' (앞서 ' + n + '번 보냄)' : '');
  }
  function rowHtml(x, G){
    var w = waitDays(x), late = w != null && w >= S.lim, open = openId === x.id;
    var right = x.s === 'wait' ? '<span class="st-wait' + (late ? ' st-late' : '') + '">' + (w <= 0 ? '오늘 보냄' : w + '일째 대기') + '</span>'
      : '<span class="st-rd">' + dk(x.rd) + ' 회신</span>';
    return '<li class="st-row st-s-' + x.s + (late ? ' st-rowlate' : '') + '" data-id="' + x.id + '">' +
      '<div class="st-main"><span class="st-n">' + x.n + '차</span><b class="st-to">' + NDT.esc(x.to) + '</b><span class="st-p">' + NDT.esc(x.p) + '</span>' +
        '<span class="st-chip st-c-' + x.s + '">' + stName(x.s) + '</span>' + right + '</div>' +
      '<p class="st-sub">' + dk(x.d) + ' 보냄' + (x.m ? ' · ' + NDT.esc(x.m) : '') + (x.r ? '<br><span class="st-reply">회신: ' + NDT.esc(x.r) + '</span>' : '') + (G && G.afterOk && x.d > (G.rows.filter(function(y){ return y.s === 'ok'; })[0] || {}).d ? ' <span class="st-warn">확정 뒤 추가 발송</span>' : '') + '</p>' +
      '<div class="st-acts ndt-noprint"><button type="button" class="ndt-btn sm st-rep" aria-expanded="' + open + '">' + (x.s === 'wait' ? '회신 적기' : '회신 고치기') + '</button><button type="button" class="ndt-btn sm ghost st-del">지우기</button></div>' +
      (open ? '<div class="st-edit ndt-noprint"><label><span class="ndt-k">회신 날</span><input class="ndt-in" type="date" data-e="rd" value="' + (x.rd || today()) + '"></label>' +
        '<label><span class="ndt-k">상태</span><select class="ndt-in" data-e="s">' + ST.map(function(s){ return '<option value="' + s[0] + '"' + ((x.s === 'wait' ? 'fix' : x.s) === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="st-er"><span class="ndt-k">회신 내용</span><input class="ndt-in" data-e="r" maxlength="' + MAXM + '" value="' + NDT.esc(x.r) + '" placeholder="예: 더 맵게 해 달라고 함"></label>' +
        '<div class="st-eb"><button type="button" class="ndt-btn sm pri st-esave">저장</button><button type="button" class="ndt-btn sm ghost st-ecancel">닫기</button></div></div>' : '') +
      '</li>';
  }
  function paint(){
    var G = groups(), byKey = {};
    G.forEach(function(g){ g.rows.forEach(function(x){ byKey[x.id] = g; }); });
    $('#' + dlT).innerHTML = G.map(function(g){ return g.to; }).filter(function(v, i, a){ return a.indexOf(v) === i; }).map(function(v){ return '<option value="' + NDT.esc(v) + '">'; }).join('');
    $('#' + dlP).innerHTML = G.map(function(g){ return g.p; }).filter(function(v, i, a){ return a.indexOf(v) === i; }).map(function(v){ return '<option value="' + NDT.esc(v) + '">'; }).join('');
    if ($('.st-lim') !== document.activeElement) $('.st-lim').value = S.lim;
    $('.st-filt').value = S.filt; $('.st-sort').value = S.sort;
    var list = S.list.filter(function(x){ if (!S.filt) return true; if (S.filt === 'late'){ var w = waitDays(x); return w != null && w >= S.lim; } return x.s === S.filt; });
    list.sort(S.sort === 'recent' ? function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : b.o - a.o; }
      : function(a, b){ var wa = a.s === 'wait' ? 0 : 1, wb = b.s === 'wait' ? 0 : 1; if (wa !== wb) return wa - wb; return a.d < b.d ? (wa ? 1 : -1) : a.d > b.d ? (wa ? -1 : 1) : 0; });
    var waits = S.list.filter(function(x){ return x.s === 'wait'; }), late = waits.filter(function(x){ return waitDays(x) >= S.lim; });
    $('.st-stat').innerHTML = '보낸 기록 <b>' + S.list.length + '</b>줄 · 회신 대기 <b>' + waits.length + '</b> · <span class="' + (late.length ? 'st-red' : '') + '">' + S.lim + '일 넘게 대기 <b>' + late.length + '</b></span> · 확정 <b>' + G.filter(function(g){ return g.okN; }).length + '</b>묶음';
    $('.st-list').innerHTML = list.length ? list.map(function(x){ return rowHtml(x, byKey[x.id]); }).join('') : '<li class="st-none">' + (S.list.length ? '이 보기에 맞는 줄이 없어요.' : '아직 보낸 기록이 없어요. 위 칸에 적고 「더하기」를 누르세요.') + '</li>';
    root.querySelector('.st-g tbody').innerHTML = G.map(function(g){
      var l = g.last, now = l.s === 'wait' ? stName('wait') + ' ' + Math.max(0, waitDays(l)) + '일째' : stName(l.s);
      return '<tr><td class="st-b">' + NDT.esc(g.to) + '</td><td>' + NDT.esc(g.p) + '</td><td class="st-r">' + g.cnt + '번</td><td>' + dk(g.first) + '</td><td>' + now + '</td><td class="st-r">' + (g.okN ? g.okN + '차 · ' + g.okDays + '일' : '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="st-none">—</td></tr>';
    $('.st-csv').disabled = !S.list.length; $('.st-copy').disabled = !late.length; $('.st-print').disabled = !S.list.length;
    hint();
  }
  function lateText(){
    var L = ['[샘플 회신 독촉 목록] ' + NDT.dateKo(today()) + ' · 기준 ' + S.lim + '일'];
    groups();
    S.list.filter(function(x){ var w = waitDays(x); return w != null && w >= S.lim; }).sort(function(a, b){ return a.d < b.d ? -1 : 1; })
      .forEach(function(x){ L.push('- ' + x.to + ' · ' + x.p + ' ' + x.n + '차 — ' + NDT.dateKo(x.d) + ' 보냄, ' + waitDays(x) + '일째 회신 없음'); });
    return L.join('\n');
  }

  $('.st-add').addEventListener('click', function(){
    var d = fD.value, to = clean(fT.value, MAXT), p = clean(fP.value, MAXT), h = $('.st-hint');
    if (!okDate(d)){ h.textContent = '보낸 날을 골라 주세요.'; fD.focus(); return; }
    if (!to){ h.textContent = '받는 곳을 넣어 주세요.'; fT.focus(); return; }
    if (!p){ h.textContent = '제품 이름을 넣어 주세요.'; fP.focus(); return; }
    if (S.list.length >= MAXR){ h.textContent = '기록은 ' + MAXR + '줄까지예요. 엑셀로 저장한 뒤 오래된 줄을 지워 주세요.'; return; }
    var dup = S.list.some(function(x){ return x.d === d && norm(x.to) === norm(to) && norm(x.p) === norm(p); });
    if (dup && this.dataset.dup !== '1'){ this.dataset.dup = '1'; h.textContent = '같은 날 같은 곳에 같은 제품이 이미 있어요. 그래도 적으려면 「더하기」를 한 번 더 누르세요.'; return; }
    this.dataset.dup = '';
    var same = S.list.filter(function(x){ return norm(x.to) === norm(to); })[0]; if (same) to = same.to;
    var sp = S.list.filter(function(x){ return norm(x.p) === norm(p); })[0]; if (sp) p = sp.p;
    var o = S.list.reduce(function(m, x){ return Math.max(m, x.o); }, -1) + 1;
    S.list.push({ id: NDT.uid(), d: d, to: to, p: p, m: clean(fM.value, MAXM), rd: '', s: 'wait', r: '', o: o });
    S.ex = 0; fM.value = ''; paint(); save(); h.textContent = to + ' · ' + p + ' 발송을 적었어요.'; NDT.say('적었어요');
  });
  [fT, fP].forEach(function(i){ i.addEventListener('input', function(){ $('.st-add').dataset.dup = ''; hint(); }); });
  $('.st-lim').addEventListener('input', function(){ var n = Math.round(Number(this.value.replace(/[^\d]/g, ''))); if (n >= 1 && n <= 365){ S.lim = n; paint(); save(); } });
  $('.st-filt').addEventListener('change', function(){ S.filt = this.value; paint(); save(); });
  $('.st-sort').addEventListener('change', function(){ S.sort = this.value; paint(); save(); });
  $('.st-list').addEventListener('click', function(e){
    var li = e.target.closest('li[data-id]'); if (!li) return;
    var id = li.dataset.id, x = S.list.filter(function(y){ return y.id === id; })[0]; if (!x) return;
    if (e.target.closest('.st-rep')){ openId = openId === id ? '' : id; paint(); var f = root.querySelector('li[data-id="' + id + '"] [data-e="r"]'); if (f) f.focus(); return; }
    if (e.target.closest('.st-ecancel')){ openId = ''; paint(); return; }
    if (e.target.closest('.st-esave')){
      var rd = li.querySelector('[data-e="rd"]').value, s = li.querySelector('[data-e="s"]').value;
      x.s = s; x.rd = s === 'wait' ? '' : (okDate(rd) ? rd : today()); x.r = clean(li.querySelector('[data-e="r"]').value, MAXM);
      openId = ''; S.ex = 0; paint(); save(); NDT.say('회신을 적었어요'); return;
    }
    var del = e.target.closest('.st-del');
    if (del) NDT.confirm2(del, '한 번 더', function(){ S.list = S.list.filter(function(y){ return y.id !== id; }); if (openId === id) openId = ''; paint(); save(); NDT.say('지웠어요'); });
  });
  $('.st-csv').addEventListener('click', function(){
    groups();
    var rows = [['보낸 날', '받는 곳', '제품', '차수', '메모', '상태', '회신 날', '회신 내용', '대기 일수']];
    S.list.slice().sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o; }).forEach(function(x){ var w = waitDays(x); rows.push([x.d, x.to, x.p, x.n, x.m, stName(x.s), x.rd, x.r, w == null ? '' : w]); });
    NDT.csv('샘플발송대장_' + today() + '.csv', rows, { text: [1, 2, 4, 7] });
  });
  $('.st-copy').addEventListener('click', function(){ NDT.copy(lateText(), { btn: this, fallbackParent: $('.st-fbw') }); });
  $('.st-print').addEventListener('click', function(){ NDT.print(root, '샘플 발송 대장 · ' + NDT.dateKo(today())); });
  $('.st-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; openId = ''; paint(); save(); }); });
  store.onChange(function(){ S = load(); openId = ''; paint(); });
  NDT.onNewDay(function(){ if (!fD.value || fD.value < today()) fD.value = today(); paint(); });

  fD.value = today(); paint(); save();
});
