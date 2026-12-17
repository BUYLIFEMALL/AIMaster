/* 교대 생산 일지 — 실제로 쓰는 최소 기능판
   날짜별로 교대 · 라인 · 생산량 · 불량 · 멈춘 시간(분) · 특이 사항 · 다음 교대 전달 사항 기록
   하루 합계(생산량 · 불량 · 불량률 · 양품 · 멈춘 시간) · 교대별 비교(막대) · 전달 사항 모아 보기
   생산량에 불량이 포함인지 고르기 · 엑셀 붙여넣기 · 일지 복사 · 인쇄 · CSV · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('shift-log', function(root, NDT){
  var store = NDT.store('shift-log');
  var MAXREC = 5000;
  function sample(){
    var t = NDT.dayKey(), y = NDT.addDays(t, -1);
    var R = [
      [y, '주간', '1라인', 4700, 80, 0, '', ''], [y, '주간', '2라인', 5100, 90, 15, '', ''], [y, '야간', '1라인', 4300, 110, 20, '', '반죽기 소리 확인 부탁'], [y, '야간', '2라인', 4800, 60, 0, '', ''],
      [t, '주간', '1라인', 4800, 96, 25, '포장기 필름 교체로 25분 멈춤', '필름 재고 2롤 남음 — 발주 확인'], [t, '주간', '2라인', 5200, 72, 0, '', ''],
      [t, '야간', '1라인', 4100, 123, 40, '반죽 온도가 높아 30분 조정', '아침 첫 반죽 온도 확인'], [t, '야간', '2라인', 4900, 49, 10, '', '']
    ];
    return { day: t, unit: '개', inc: 'in', rec: R.map(function(r, i){ return { id: 's' + i, d: r[0], s: r[1], l: r[2], q: String(r[3]), b: String(r[4]), m: r[5] ? String(r[5]) : '', n: r[6] ? '(예시) ' + r[6] : '', h: r[7] ? '(예시) ' + r[7] : '' }; }) };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.rec)) return sample();
    return { day: /^\d{4}-\d{2}-\d{2}$/.test(s.day) ? s.day : NDT.dayKey(), unit: String(s.unit == null ? '개' : s.unit).slice(0, 6), inc: s.inc === 'out' ? 'out' : 'in',
      rec: s.rec.slice(-MAXREC).filter(function(r){ return /^\d{4}-\d{2}-\d{2}$/.test(r.d); }).map(function(r){ return { id: String(r.id), d: r.d, s: String(r.s || '').slice(0, 12), l: String(r.l || '').slice(0, 20), q: String(r.q || ''), b: String(r.b || ''), m: String(r.m || ''), n: String(r.n || '').slice(0, 300), h: String(r.h || '').slice(0, 300) }; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); paintNote(); }
  function n0(v){ var x = Number(String(v || '').replace(/[,\s]/g, '').replace(/(개|분|kg|box|박스|ea)$/i, '')); return isFinite(x) && x > 0 ? x : 0; }
  function pct(a, b){ return b > 0 ? (Math.round(a / b * 10000) / 100).toFixed(2) + '%' : '-'; }
  function toKey(s){
    s = String(s || '').trim(); var y = new Date().getFullYear(), m;
    if (/^\d{5}$/.test(s) && +s > 30000 && +s < 80000) return NDT.dayKey(Date.UTC(1899, 11, 30) + (+s) * 86400000 + new Date().getTimezoneOffset() * 60000);
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(s))) return [m[1], String(m[2]).padStart(2, '0'), String(m[3]).padStart(2, '0')].join('-');
    if ((m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(s))) return [y, String(m[1]).padStart(2, '0'), String(m[2]).padStart(2, '0')].join('-');
    return '';
  }
  function dayRecs(){ return S.rec.filter(function(r){ return r.d === S.day; }); }
  function tot(rs){
    var q = 0, b = 0, m = 0; rs.forEach(function(r){ q += n0(r.q); b += n0(r.b); m += n0(r.m); });
    var all = S.inc === 'in' ? q : q + b; return { q: q, b: b, m: m, all: all, good: S.inc === 'in' ? Math.max(0, q - b) : q, rate: all > 0 ? b / all : 0 };
  }
  function byShift(rs){
    var order = [], g = Object.create(null);
    rs.forEach(function(r){ var k = r.s || '(교대 없음)'; if (!g[k]){ g[k] = []; order.push(k); } g[k].push(r); });
    return order.map(function(k){ return { s: k, t: tot(g[k]), n: g[k].length }; });
  }

  root.innerHTML =
    '<div class="sl-top"><div class="sl-day ndt-noprint"><button type="button" class="ndt-btn sm ghost sl-prev" aria-label="전날">◀</button><input type="date" class="ndt-in sl-date" aria-label="날짜"><button type="button" class="ndt-btn sm ghost sl-next" aria-label="다음 날">▶</button><button type="button" class="ndt-btn sm ghost sl-today">오늘</button></div>' +
      '<h4 class="sl-title"></h4></div>' +
    '<section class="sl-add ndt-noprint" aria-label="교대 기록 넣기">' +
      '<div class="sl-f">' +
        '<label><span class="ndt-k">교대</span><input class="ndt-in sl-s" maxlength="12" list="sl-shifts" placeholder="주간·야간·A조"></label>' +
        '<label><span class="ndt-k">라인</span><input class="ndt-in sl-l" maxlength="20" placeholder="1라인"></label>' +
        '<label><span class="ndt-k">생산량</span><input class="ndt-in sl-q sl-num" inputmode="numeric" maxlength="9"></label>' +
        '<label><span class="ndt-k">불량</span><input class="ndt-in sl-b sl-num" inputmode="numeric" maxlength="9"></label>' +
        '<label><span class="ndt-k">멈춘 시간(분)</span><input class="ndt-in sl-m sl-num" inputmode="numeric" maxlength="5"></label>' +
        '<label class="sl-w"><span class="ndt-k">특이 사항</span><input class="ndt-in sl-n" maxlength="300" placeholder="무슨 일이 있었나"></label>' +
        '<label class="sl-w2"><span class="ndt-k">다음 교대에 전달할 것</span><input class="ndt-in sl-h" maxlength="300" placeholder="다음 교대가 꼭 알아야 할 것"></label>' +
      '</div><datalist id="sl-shifts"></datalist>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri sl-save">이 날짜에 기록 넣기</button><span class="sl-msg" aria-live="polite"></span></div>' +
    '</section>' +
    '<section class="sl-sum" aria-live="polite"></section>' +
    '<section class="sl-cmp"><h5 class="sl-h">교대별 비교</h5><div class="sl-tw"><table class="sl-t"><thead><tr><th>교대</th><th class="sl-r">생산량</th><th class="sl-r">불량</th><th class="sl-r">불량률</th><th class="sl-r">멈춘 시간</th><th>생산량 막대</th></tr></thead><tbody></tbody></table></div></section>' +
    '<section class="sl-hand"><h5 class="sl-h">다음 교대 전달 사항</h5><ul class="sl-hl"></ul></section>' +
    '<section class="sl-recs"><h5 class="sl-h">이 날짜 기록</h5><ul class="sl-ul"></ul></section>' +
    '<div class="sl-opts ndt-noprint"><label><span class="ndt-k">단위</span><input class="ndt-in sl-unit" maxlength="6"></label><label><span class="ndt-k">생산량에 불량이</span><select class="ndt-in sl-inc"><option value="in">들어 있음(만든 전체)</option><option value="out">빠져 있음(양품만)</option></select></label></div>' +
    '<details class="sl-paste ndt-noprint"><summary>엑셀에서 기록 붙여 넣기</summary>' +
      '<p class="ndt-muted">칸 순서: <b>날짜 · 교대 · 라인 · 생산량 · 불량 · 멈춘 시간(분) · 특이 사항 · 전달 사항</b>. 첫 줄에 칸 이름이 있으면 이름으로 맞춰요. 날짜 칸이 없으면 보고 있는 날짜로 넣어요.</p>' +
      '<textarea class="ndt-in sl-ta" rows="4" wrap="off" spellcheck="false" aria-label="교대 기록 표 붙여넣기"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri sl-pin">기록에 더하기</button><span class="sl-pmsg" aria-live="polite"></span></div></details>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri sl-copy">일지 복사</button>' +
      '<button type="button" class="ndt-btn sl-print">이 날짜 인쇄</button>' +
      '<button type="button" class="ndt-btn sl-csv">전체 기록 엑셀(CSV)</button>' +
      '<button type="button" class="ndt-btn ghost sl-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sl-note ndt-noprint"></p><div class="sl-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  // 같은 페이지에 다른 카드가 있어도 datalist id 가 겹치지 않게
  var dl = $('#sl-shifts') || root.querySelector('datalist'), dlid = 'sl-shifts-' + NDT.uid(); dl.id = dlid; $('.sl-s').setAttribute('list', dlid);

  function U(){ return NDT.esc(S.unit); }
  function paint(){
    $('.sl-date').value = S.day; $('.sl-title').textContent = NDT.dateKo(S.day, true) + ' 생산 일지';
    if ($('.sl-unit').value !== S.unit) $('.sl-unit').value = S.unit; $('.sl-inc').value = S.inc;
    var shifts = []; S.rec.forEach(function(r){ if (r.s && shifts.indexOf(r.s) < 0) shifts.push(r.s); }); ['주간', '야간'].forEach(function(s){ if (shifts.indexOf(s) < 0) shifts.push(s); });
    dl.innerHTML = shifts.slice(0, 20).map(function(s){ return '<option value="' + NDT.esc(s) + '">'; }).join('');
    var rs = dayRecs(), t = tot(rs);
    $('.sl-sum').innerHTML = rs.length ?
      '<div class="sl-kp"><span>생산량</span><b>' + NDT.won(t.q) + U() + '</b></div><div class="sl-kp"><span>불량</span><b>' + NDT.won(t.b) + U() + '</b></div>' +
      '<div class="sl-kp"><span>불량률</span><b>' + pct(t.b, t.all) + '</b></div><div class="sl-kp"><span>양품</span><b>' + NDT.won(t.good) + U() + '</b></div><div class="sl-kp"><span>멈춘 시간</span><b>' + (t.m ? NDT.dur(t.m) : '0분') + '</b></div>' +
      '<p class="ndt-muted sl-rule">불량률 = 불량 ÷ ' + (S.inc === 'in' ? '생산량' : '(생산량 + 불량)') + ' · 기록 ' + rs.length + '줄</p>'
      : '<p class="ndt-muted">이 날짜에는 기록이 없어요. 위에서 넣거나 ◀ 로 다른 날을 보세요.</p>';
    var bs = byShift(rs), mx = Math.max.apply(null, bs.map(function(x){ return x.t.q; }).concat([1]));
    root.querySelector('.sl-t tbody').innerHTML = bs.map(function(x){
      return '<tr><td class="sl-sn">' + NDT.esc(x.s) + ' <small>' + x.n + '줄</small></td><td class="sl-r">' + NDT.won(x.t.q) + '</td><td class="sl-r">' + NDT.won(x.t.b) + '</td><td class="sl-r">' + pct(x.t.b, x.t.all) + '</td><td class="sl-r">' + (x.t.m ? NDT.dur(x.t.m) : '-') + '</td>' +
        '<td><span class="sl-bar" aria-hidden="true"><i style="width:' + (x.t.q / mx * 100).toFixed(1) + '%"></i></span></td></tr>';
    }).join('') || '<tr><td colspan="6" class="ndt-muted">기록이 없어요.</td></tr>';
    var hs = rs.filter(function(r){ return r.h; });
    $('.sl-hl').innerHTML = hs.map(function(r, i){ return '<li class="' + (i === hs.length - 1 ? 'sl-last' : '') + '"><b>' + NDT.esc(r.s) + ' · ' + NDT.esc(r.l) + '</b> ' + NDT.esc(r.h) + '</li>'; }).join('') || '<li class="ndt-muted">전달 사항이 없어요.</li>';
    $('.sl-ul').innerHTML = rs.map(function(r){
      return '<li data-id="' + NDT.esc(r.id) + '"><div class="sl-li"><b>' + NDT.esc(r.s) + ' · ' + NDT.esc(r.l) + '</b> 생산 ' + NDT.won(n0(r.q)) + ' · 불량 ' + NDT.won(n0(r.b)) + (n0(r.m) ? ' · 멈춤 ' + NDT.dur(n0(r.m)) : '') + (r.n ? '<br><span>특이: ' + NDT.esc(r.n) + '</span>' : '') + '</div>' +
        '<button type="button" class="ndt-btn sm ghost sl-del ndt-noprint" aria-label="이 기록 지우기">✕</button></li>';
    }).join('') || '<li class="ndt-muted">기록이 없어요.</li>';
  }
  function paintNote(){ $('.sl-note').textContent = saveOk ? '일지는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요. 여러 사람이 함께 쓰려면 엑셀로 저장해 공유하세요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 닫기 전에 엑셀로 저장하세요.'; }
  function go(n){ S.day = NDT.addDays(S.day, n); save(); paint(); }
  $('.sl-prev').addEventListener('click', function(){ go(-1); });
  $('.sl-next').addEventListener('click', function(){ go(1); });
  $('.sl-today').addEventListener('click', function(){ S.day = NDT.dayKey(); save(); paint(); });
  $('.sl-date').addEventListener('change', function(){ if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)){ S.day = this.value; save(); paint(); } });
  $('.sl-unit').addEventListener('input', function(){ S.unit = this.value.slice(0, 6); save(); paint(); });
  $('.sl-inc').addEventListener('change', function(){ S.inc = this.value; save(); paint(); });
  $('.sl-save').addEventListener('click', function(){
    var msg = $('.sl-msg'), s = $('.sl-s').value.trim(), l = $('.sl-l').value.trim(), q = $('.sl-q').value.trim();
    if (!s){ msg.textContent = '교대를 적어 주세요.'; $('.sl-s').focus(); return; }
    if (q === '' || isNaN(Number(q.replace(/,/g, '')))){ msg.textContent = '생산량을 숫자로 적어 주세요.'; $('.sl-q').focus(); return; }
    S.rec.push({ id: NDT.uid(), d: S.day, s: s, l: l, q: q.replace(/,/g, ''), b: $('.sl-b').value.replace(/,/g, '').trim(), m: $('.sl-m').value.trim(), n: $('.sl-n').value.trim(), h: $('.sl-h').value.trim() });
    if (S.rec.length > MAXREC) S.rec.splice(0, S.rec.length - MAXREC);
    save(); paint(); ['.sl-l', '.sl-q', '.sl-b', '.sl-m', '.sl-n', '.sl-h'].forEach(function(c){ $(c).value = ''; });
    msg.textContent = s + (l ? ' · ' + l : '') + ' 기록을 넣었어요.'; NDT.say(msg.textContent);
  });
  $('.sl-ul').addEventListener('click', function(e){ var b = e.target.closest('.sl-del'); if (!b) return; var id = b.closest('li').dataset.id; NDT.confirm2(b, '지우기', function(){ S.rec = S.rec.filter(function(r){ return r.id !== id; }); save(); paint(); }); });
  $('.sl-pin').addEventListener('click', function(){
    var rows = NDT.parseTable($('.sl-ta').value), msg = $('.sl-pmsg'), map = { d: 0, s: 1, l: 2, q: 3, b: 4, m: 5, n: 6, h: 7 };
    if (rows.length && !toKey(rows[0][0]) && !rows[0].some(function(c){ return String(c).trim() !== '' && !isNaN(Number(String(c).replace(/[,\s]/g, ''))); }) && rows[0].some(function(c){ return /(날짜|일자|교대|라인|생산|불량)/.test(c); })){
      var m = {}; rows[0].forEach(function(c0, j){ var c = String(c0).replace(/\s/g, '');
        if (m.d == null && /(날짜|일자)/.test(c)) m.d = j; else if (m.s == null && /(교대|조|근무)/.test(c)) m.s = j; else if (m.l == null && /(라인|공정|설비)/.test(c)) m.l = j;
        else if (m.q == null && /(생산|수량|실적)/.test(c)) m.q = j; else if (m.b == null && /불량/.test(c)) m.b = j; else if (m.m == null && /(멈춘|정지|비가동)/.test(c)) m.m = j;
        else if (m.h == null && /(전달|인계)/.test(c)) m.h = j; else if (m.n == null && /(특이|비고|메모)/.test(c)) m.n = j; });
      Object.keys(map).forEach(function(k){ map[k] = m[k] == null ? -1 : m[k]; }); rows = rows.slice(1);
    }
    var ok = 0, bad = 0;
    rows.forEach(function(r){
      function g(k){ return map[k] < 0 ? '' : String(r[map[k]] == null ? '' : r[map[k]]).trim(); }
      var d = map.d < 0 ? S.day : toKey(g('d')), q = g('q').replace(/,/g, '');
      if (!d || !g('s') || q === '' || isNaN(Number(q.replace(/(개|kg|박스)$/, '')))){ bad++; return; }
      S.rec.push({ id: NDT.uid(), d: d, s: g('s').slice(0, 12), l: g('l').slice(0, 20), q: q, b: g('b').replace(/,/g, ''), m: g('m'), n: g('n').slice(0, 300), h: g('h').slice(0, 300) }); ok++;
    });
    if (S.rec.length > MAXREC) S.rec.splice(0, S.rec.length - MAXREC);
    save(); paint(); msg.textContent = ok + '줄을 넣었어요' + (bad ? ' · 날짜·교대·생산량을 못 읽은 ' + bad + '줄은 뺐어요' : '') + '.'; if (ok) $('.sl-ta').value = '';
  });
  function logText(){
    var rs = dayRecs(), t = tot(rs), L = ['[' + NDT.dateKo(S.day, true) + ' 생산 일지]'];
    if (!rs.length) return L.concat(['기록 없음']).join('\n');
    L.push('합계: 생산 ' + NDT.won(t.q) + S.unit + ' · 불량 ' + NDT.won(t.b) + S.unit + '(' + pct(t.b, t.all) + ') · 양품 ' + NDT.won(t.good) + S.unit + ' · 멈춤 ' + (t.m ? NDT.dur(t.m) : '0분'));
    byShift(rs).forEach(function(x){ L.push('- ' + x.s + ': 생산 ' + NDT.won(x.t.q) + ' · 불량 ' + NDT.won(x.t.b) + '(' + pct(x.t.b, x.t.all) + ')' + (x.t.m ? ' · 멈춤 ' + NDT.dur(x.t.m) : '')); });
    var ns = rs.filter(function(r){ return r.n; }); if (ns.length){ L.push('특이 사항:'); ns.forEach(function(r){ L.push('  · ' + r.s + ' ' + r.l + ': ' + r.n); }); }
    var hs = rs.filter(function(r){ return r.h; }); if (hs.length){ L.push('다음 교대 전달:'); hs.forEach(function(r){ L.push('  · ' + r.s + ' ' + r.l + ': ' + r.h); }); }
    return L.join('\n');
  }
  $('.sl-copy').addEventListener('click', function(){ NDT.copy(logText(), { btn: this, fallbackParent: $('.sl-fbw') }); });
  $('.sl-print').addEventListener('click', function(){ NDT.print(root, NDT.dateKo(S.day, true) + ' 생산 일지', { heading: false }); });
  $('.sl-csv').addEventListener('click', function(){
    var rows = [['날짜', '교대', '라인', '생산량', '불량', '멈춘 시간(분)', '특이 사항', '전달 사항']];
    S.rec.slice().sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).forEach(function(r){ rows.push([r.d, r.s, r.l, n0(r.q), n0(r.b), n0(r.m) || '', r.n, r.h]); });
    NDT.csv('교대생산일지_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [1, 2, 6, 7] });
  });
  $('.sl-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; paint(); paintNote(); }); });
  store.onChange(function(v){ if (!v) return; S = load(); paint(); });
  paint(); paintNote();
});
