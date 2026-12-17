/* 자금 일보 작성기 — 실제로 쓰는 최소 기능판
   통장별 전일 잔액 + 오늘 입금·출금 내역 → 금일 잔액 = 전일 잔액 + 입금 − 출금
   통장에서 확인한 실제 잔액을 넣으면 차이를 「확인 필요」로 · 합계 · 일보 한 장(작성·확인 칸) 인쇄 · 일보 복사 · CSV
   엑셀 내역 붙여넣기 · 「내일로 넘기기」(금일 잔액 → 전일 잔액, 바로 되돌리기 한 번) · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('cash-daily', function(root, NDT){
  var store = NDT.store('cash-daily');
  var MAXTX = 2000;
  function sample(){
    return { day: NDT.dayKey(), who: '', acc: [
        { id: 'a1', n: '(예시) 운영 통장', y: '12,450,000', a: '14,294,000' },
        { id: 'a2', n: '(예시) 급여 통장', y: '8,000,000', a: '6,763,500' },
        { id: 'a3', n: '(예시) 예비 통장', y: '5,200,000', a: '5,200,000' }],
      tx: [
        { id: 't1', c: 'a1', k: 'in', v: '3,300,000', m: '(예시) 한빛마트 납품 대금' }, { id: 't2', c: 'a1', k: 'in', v: '880,000', m: '(예시) 카드 매출 정산' },
        { id: 't3', c: 'a1', k: 'out', v: '2,150,000', m: '(예시) 원재료 대금 — 들녘농산' }, { id: 't4', c: 'a1', k: 'out', v: '186,000', m: '(예시) 택배비' },
        { id: 't5', c: 'a2', k: 'out', v: '1,236,500', m: '(예시) 4대 보험료' }, { id: 't6', c: 'a3', k: 'in', v: '1,840', m: '(예시) 예금 이자' }] };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.acc) || !Array.isArray(s.tx)) return sample();
    return { day: /^\d{4}-\d{2}-\d{2}$/.test(s.day) ? s.day : NDT.dayKey(), who: String(s.who || '').slice(0, 20),
      acc: s.acc.slice(0, 30).map(function(a){ return { id: String(a.id), n: String(a.n || '').slice(0, 40), y: String(a.y || '').slice(0, 20), a: String(a.a || '').slice(0, 20) }; }),
      tx: s.tx.slice(0, MAXTX).map(function(t){ return { id: String(t.id), c: String(t.c), k: t.k === 'out' ? 'out' : 'in', v: String(t.v || '').slice(0, 20), m: String(t.m || '').slice(0, 100) }; }) };
  }
  var S = load(), saveOk = true, undo = null;
  function save(){ saveOk = store.set(S); paintNote(); }
  function money(v){
    var t = String(v == null ? '' : v).replace(/[,\s원₩]/g, ''); if (t === '') return 0;
    var neg = /^[-−]/.test(t); if (neg) t = t.slice(1);
    var m = /^(\d+(?:\.\d+)?)(만|천|억)?$/.exec(t); if (!m) return NaN;
    var n = Number(m[1]) * (m[2] === '억' ? 1e8 : m[2] === '만' ? 1e4 : m[2] === '천' ? 1e3 : 1);
    return Math.round(neg ? -n : n);
  }
  function W(n){ return (n < 0 ? '−' : '') + NDT.won(Math.abs(n)); }
  function accById(id){ for (var i = 0; i < S.acc.length; i++) if (S.acc[i].id === id) return S.acc[i]; return null; }
  function calc(){
    var rows = S.acc.map(function(a){
      var y = money(a.y), act = a.a.trim() === '' ? null : money(a.a), inn = 0, out = 0, bad = isNaN(y) || (act !== null && isNaN(act));
      S.tx.forEach(function(t){ if (t.c !== a.id) return; var v = money(t.v); if (isNaN(v)){ bad = true; return; } if (t.k === 'in') inn += v; else out += v; });
      var today = (isNaN(y) ? 0 : y) + inn - out, diff = act === null || isNaN(act) ? null : act - today;
      return { a: a, y: y, inn: inn, out: out, today: today, act: act, diff: diff, bad: bad };
    });
    var T = { y: 0, inn: 0, out: 0, today: 0, act: 0, actN: 0, diffN: 0 };
    rows.forEach(function(r){ T.y += isNaN(r.y) ? 0 : r.y; T.inn += r.inn; T.out += r.out; T.today += r.today; if (r.act !== null && !isNaN(r.act)){ T.act += r.act; T.actN++; } if (r.diff) T.diffN++; });
    return { rows: rows, T: T };
  }

  root.innerHTML =
    '<div class="cd-sheet">' +
      '<div class="cd-head"><h4 class="cd-title"></h4><div class="cd-meta ndt-noprint"><label><span class="ndt-k">날짜</span><input type="date" class="ndt-in cd-date"></label><label><span class="ndt-k">작성자</span><input class="ndt-in cd-who" maxlength="20"></label></div></div>' +
      '<p class="cd-stat" aria-live="polite"></p>' +
      '<div class="cd-tw"><table class="cd-t"><thead><tr><th>통장</th><th class="cd-r">전일 잔액</th><th class="cd-r">입금</th><th class="cd-r">출금</th><th class="cd-r">금일 잔액</th><th class="cd-r">통장 실제 잔액</th><th>맞나요</th><th class="ndt-noprint"></th></tr></thead><tbody></tbody><tfoot></tfoot></table></div>' +
      '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm cd-addacc">＋ 통장 더하기</button></div>' +
      '<h5 class="cd-h">오늘 입출금 내역</h5>' +
      '<div class="cd-txf ndt-noprint">' +
        '<select class="ndt-in cd-tc" aria-label="통장"></select>' +
        '<div class="cd-kt" role="group" aria-label="입금·출금"><button type="button" class="ndt-btn sm pri" data-k="in" aria-pressed="true">입금</button><button type="button" class="ndt-btn sm" data-k="out" aria-pressed="false">출금</button></div>' +
        '<input class="ndt-in cd-tv" inputmode="numeric" maxlength="20" placeholder="금액(330만도 돼요)" aria-label="금액">' +
        '<input class="ndt-in cd-tm" maxlength="100" placeholder="거래처 · 적요" aria-label="거래처·적요">' +
        '<button type="button" class="ndt-btn pri cd-tadd">내역 넣기</button></div>' +
      '<p class="cd-msg ndt-noprint" aria-live="polite"></p>' +
      '<div class="cd-tw"><table class="cd-x"><thead><tr><th>통장</th><th>구분</th><th class="cd-r">금액</th><th>거래처 · 적요</th><th class="ndt-noprint"></th></tr></thead><tbody></tbody></table></div>' +
      '<div class="cd-sign"><div><span>작성</span><b class="cd-sw"></b></div><div><span>확인</span><b></b></div><div><span>승인</span><b></b></div></div>' +
    '</div>' +
    '<details class="cd-paste ndt-noprint"><summary>엑셀에서 입출금 내역 붙여 넣기</summary>' +
      '<p class="ndt-muted">칸 순서: <b>통장 · 입금 · 출금 · 적요</b>(통장 거래내역 그대로) 또는 <b>통장 · 구분(입금/출금) · 금액 · 적요</b>. 첫 줄 칸 이름으로 알아서 맞춰요. 목록에 없는 통장은 새로 만들어요.</p>' +
      '<textarea class="ndt-in cd-ta" rows="4" wrap="off" spellcheck="false" aria-label="입출금 내역 붙여넣기"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri cd-pin">내역에 더하기</button><span class="cd-pmsg" aria-live="polite"></span></div></details>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri cd-copy">일보 복사</button>' +
      '<button type="button" class="ndt-btn cd-print">일보 인쇄</button>' +
      '<button type="button" class="ndt-btn cd-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn cd-next">내일로 넘기기</button>' +
      '<button type="button" class="ndt-btn ghost cd-undo" hidden>넘기기 되돌리기</button>' +
      '<button type="button" class="ndt-btn ghost cd-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted cd-note ndt-noprint"></p><div class="cd-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var kind = 'in';

  function okCell(r){
    if (r.bad) return '<span class="cd-tag cd-bad">숫자 확인</span>';
    if (r.diff === null) return '<span class="ndt-muted">실제 잔액을 넣으면 맞춰 봐요</span>';
    if (r.diff === 0) return '<span class="cd-tag cd-ok">맞음</span>';
    return '<span class="cd-tag cd-bad">' + W(Math.abs(r.diff)) + '원 ' + (r.diff > 0 ? '통장이 많음' : '통장이 적음') + ' · 확인 필요</span>';
  }
  function paintAcc(){
    var C = calc(), tb = root.querySelector('.cd-t tbody');
    tb.innerHTML = C.rows.map(function(r){
      var a = r.a;
      return '<tr data-id="' + NDT.esc(a.id) + '"><td><input class="ndt-in cd-an" data-f="n" maxlength="40" aria-label="통장 이름" value="' + NDT.esc(a.n) + '"></td>' +
        '<td class="cd-r"><input class="ndt-in cd-num" data-f="y" inputmode="numeric" maxlength="20" aria-label="전일 잔액" value="' + NDT.esc(a.y) + '"></td>' +
        '<td class="cd-r cd-in">' + W(r.inn) + '</td><td class="cd-r cd-out">' + W(r.out) + '</td><td class="cd-r"><b>' + W(r.today) + '</b></td>' +
        '<td class="cd-r"><input class="ndt-in cd-num" data-f="a" inputmode="numeric" maxlength="20" placeholder="통장 화면 값" aria-label="통장 실제 잔액" value="' + NDT.esc(a.a) + '"></td>' +
        '<td class="cd-ok-c">' + okCell(r) + '</td><td class="ndt-noprint"><button type="button" class="ndt-btn sm ghost cd-adel" aria-label="이 통장 지우기">✕</button></td></tr>';
    }).join('') || '<tr><td colspan="8" class="ndt-muted">통장을 더하세요.</td></tr>';
    paintFoot(C);
  }
  function paintFoot(C){
    C = C || calc(); var T = C.T;
    root.querySelector('.cd-t tfoot').innerHTML = '<tr><th>합계</th><td class="cd-r">' + W(T.y) + '</td><td class="cd-r cd-in">' + W(T.inn) + '</td><td class="cd-r cd-out">' + W(T.out) + '</td><td class="cd-r"><b>' + W(T.today) + '</b></td><td class="cd-r">' + (T.actN ? W(T.act) : '-') + '</td><td>' + (T.diffN ? '<span class="cd-tag cd-bad">' + T.diffN + '곳 확인 필요</span>' : T.actN === S.acc.length && S.acc.length ? '<span class="cd-tag cd-ok">모두 맞음</span>' : '') + '</td><td class="ndt-noprint"></td></tr>';
    $('.cd-stat').innerHTML = '금일 잔액 합계 <b>' + W(T.today) + '원</b> · 입금 ' + W(T.inn) + '원 · 출금 ' + W(T.out) + '원' + (T.diffN ? ' · <span class="cd-warn">맞지 않는 통장 ' + T.diffN + '곳</span>' : '');
  }
  function refreshRow(id){
    var C = calc(), r = C.rows.filter(function(x){ return x.a.id === id; })[0], tr = root.querySelector('.cd-t tbody tr[data-id="' + id + '"]'); if (!r || !tr) return;
    var td = tr.children; td[2].textContent = W(r.inn); td[3].textContent = W(r.out); td[4].innerHTML = '<b>' + W(r.today) + '</b>'; td[6].innerHTML = okCell(r);
    paintFoot(C);
  }
  function paintTx(){
    $('.cd-tc').innerHTML = S.acc.map(function(a){ return '<option value="' + NDT.esc(a.id) + '">' + NDT.esc(a.n || '(이름 없음)') + '</option>'; }).join('') || '<option value="">통장을 먼저 더하세요</option>';
    var rows = S.acc.map(function(a){ return S.tx.filter(function(t){ return t.c === a.id; }); }).reduce(function(x, y){ return x.concat(y); }, []);
    root.querySelector('.cd-x tbody').innerHTML = rows.map(function(t){
      var a = accById(t.c), v = money(t.v);
      return '<tr data-id="' + NDT.esc(t.id) + '"><td>' + NDT.esc(a ? a.n : '') + '</td><td><span class="cd-k ' + (t.k === 'in' ? 'cd-in' : 'cd-out') + '">' + (t.k === 'in' ? '입금' : '출금') + '</span></td><td class="cd-r">' + (isNaN(v) ? '<span class="cd-tag cd-bad">' + NDT.esc(t.v) + '</span>' : W(v)) + '</td><td>' + NDT.esc(t.m) + '</td>' +
        '<td class="ndt-noprint"><button type="button" class="ndt-btn sm ghost cd-tdel" aria-label="이 내역 지우기">✕</button></td></tr>';
    }).join('') || '<tr><td colspan="5" class="ndt-muted">오늘 입출금 내역이 없어요.</td></tr>';
  }
  function paint(){
    $('.cd-date').value = S.day; $('.cd-title').textContent = '자금 일보 · ' + NDT.dateKo(S.day, true);
    if ($('.cd-who').value !== S.who) $('.cd-who').value = S.who; $('.cd-sw').textContent = S.who;
    paintAcc(); paintTx(); $('.cd-undo').hidden = !undo;
  }
  function paintNote(){ $('.cd-note').textContent = saveOk ? '숫자는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요. 통장 번호는 적지 않아도 돼요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 닫기 전에 인쇄하거나 엑셀로 저장하세요.'; }

  root.querySelector('.cd-t tbody').addEventListener('input', function(e){
    var f = e.target.dataset.f, tr = e.target.closest('tr'); if (!f || !tr) return; var a = accById(tr.dataset.id); if (!a) return;
    a[f] = e.target.value; save(); if (f === 'n') paintTx(); else refreshRow(a.id);
  });
  root.querySelector('.cd-t tbody').addEventListener('click', function(e){
    var b = e.target.closest('.cd-adel'); if (!b) return; var id = b.closest('tr').dataset.id, n = S.tx.filter(function(t){ return t.c === id; }).length;
    NDT.confirm2(b, n ? '내역 ' + n + '줄도' : '지우기', function(){ S.acc = S.acc.filter(function(a){ return a.id !== id; }); S.tx = S.tx.filter(function(t){ return t.c !== id; }); save(); paint(); });
  });
  root.querySelector('.cd-x tbody').addEventListener('click', function(e){ var b = e.target.closest('.cd-tdel'); if (!b) return; var id = b.closest('tr').dataset.id; NDT.confirm2(b, '지우기', function(){ S.tx = S.tx.filter(function(t){ return t.id !== id; }); save(); paint(); }); });
  $('.cd-addacc').addEventListener('click', function(){ if (S.acc.length >= 30) return; var a = { id: NDT.uid(), n: '', y: '', a: '' }; S.acc.push(a); save(); paint(); var el = root.querySelector('.cd-t tbody tr[data-id="' + a.id + '"] .cd-an'); if (el) el.focus(); });
  $('.cd-kt').addEventListener('click', function(e){ var b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; root.querySelectorAll('.cd-kt [data-k]').forEach(function(x){ var on = x.dataset.k === kind; x.classList.toggle('pri', on); x.setAttribute('aria-pressed', String(on)); }); });
  $('.cd-tadd').addEventListener('click', function(){
    var c = $('.cd-tc').value, v = $('.cd-tv').value.trim(), msg = $('.cd-msg');
    if (!accById(c)){ msg.textContent = '통장을 먼저 더하세요.'; return; }
    var n = money(v); if (!v || isNaN(n) || n <= 0){ msg.textContent = '금액을 숫자로 넣어 주세요(예: 1,200,000 · 330만).'; $('.cd-tv').focus(); return; }
    if (S.tx.length >= MAXTX){ msg.textContent = '내역이 너무 많아요. 내일로 넘기거나 정리해 주세요.'; return; }
    S.tx.push({ id: NDT.uid(), c: c, k: kind, v: String(n), m: $('.cd-tm').value.trim() }); save(); paint();
    $('.cd-tv').value = ''; $('.cd-tm').value = ''; msg.textContent = accById(c).n + ' ' + (kind === 'in' ? '입금' : '출금') + ' ' + W(n) + '원을 넣었어요.'; NDT.say(msg.textContent); $('.cd-tv').focus();
  });
  $('.cd-date').addEventListener('change', function(){ if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)){ S.day = this.value; save(); paint(); } });
  $('.cd-who').addEventListener('input', function(){ S.who = this.value.slice(0, 20); $('.cd-sw').textContent = S.who; save(); });
  function addAcc(name){ name = String(name || '').trim().slice(0, 40); if (!name) return null; for (var i = 0; i < S.acc.length; i++) if (S.acc[i].n.replace(/\s|\(예시\)/g, '') === name.replace(/\s|\(예시\)/g, '')) return S.acc[i]; if (S.acc.length >= 30) return null; var a = { id: NDT.uid(), n: name, y: '', a: '' }; S.acc.push(a); return a; }
  $('.cd-pin').addEventListener('click', function(){
    var rows = NDT.parseTable($('.cd-ta').value), msg = $('.cd-pmsg'), map = { c: 0, i: 1, o: 2, m: 3, k: -1, v: -1 };
    if (rows.length && !rows[0].some(function(c){ return String(c).trim() !== '' && !isNaN(money(c)); }) && rows[0].some(function(c){ return /(통장|계좌|입금|출금|금액|적요|구분)/.test(c); })){
      var m = {}; rows[0].forEach(function(c0, j){ var c = String(c0).replace(/\s/g, '');
        if (m.c == null && /(통장|계좌|은행)/.test(c)) m.c = j; else if (m.i == null && /(입금|들어온)/.test(c)) m.i = j; else if (m.o == null && /(출금|나간|지급)/.test(c)) m.o = j;
        else if (m.k == null && /(구분|입출)/.test(c)) m.k = j; else if (m.v == null && /(금액|거래액)/.test(c)) m.v = j; else if (m.m == null && /(적요|거래처|내용|메모|비고)/.test(c)) m.m = j; });
      map = { c: m.c == null ? 0 : m.c, i: m.i == null ? -1 : m.i, o: m.o == null ? -1 : m.o, m: m.m == null ? -1 : m.m, k: m.k == null ? -1 : m.k, v: m.v == null ? -1 : m.v };
      rows = rows.slice(1);
    }
    var ok = 0, bad = 0;
    rows.forEach(function(r){
      function g(j){ return j < 0 ? '' : String(r[j] == null ? '' : r[j]).trim(); }
      var name = g(map.c); if (!name){ bad++; return; }
      var list = [];
      if (map.k >= 0 && map.v >= 0){ var v = money(g(map.v)); if (!isNaN(v) && v) list.push([/출|지급|-/.test(g(map.k)) ? 'out' : 'in', Math.abs(v)]); }
      else { var vi = money(g(map.i)), vo = money(g(map.o)); if (!isNaN(vi) && vi > 0) list.push(['in', vi]); if (!isNaN(vo) && vo > 0) list.push(['out', vo]); }
      if (!list.length){ bad++; return; }
      var a = addAcc(name); if (!a){ bad++; return; }
      list.forEach(function(x){ if (S.tx.length < MAXTX){ S.tx.push({ id: NDT.uid(), c: a.id, k: x[0], v: String(x[1]), m: g(map.m).slice(0, 100) }); ok++; } });
    });
    save(); paint(); msg.textContent = ok + '줄을 넣었어요' + (bad ? ' · 통장이나 금액을 못 읽은 ' + bad + '줄은 뺐어요' : '') + '.'; if (ok) $('.cd-ta').value = '';
  });
  function text(){
    var C = calc(), L = ['[자금 일보] ' + NDT.dateKo(S.day, true) + (S.who ? ' · 작성 ' + S.who : '')];
    C.rows.forEach(function(r){ L.push('- ' + r.a.n + ': 전일 ' + W(r.y || 0) + ' + 입금 ' + W(r.inn) + ' − 출금 ' + W(r.out) + ' = 금일 ' + W(r.today) + '원' + (r.diff === null ? '' : r.diff === 0 ? ' (통장 확인 맞음)' : ' (통장 ' + W(r.act) + '원 · 차이 ' + W(r.diff) + '원 확인 필요)')); });
    L.push('합계: 금일 잔액 ' + W(C.T.today) + '원 · 입금 ' + W(C.T.inn) + '원 · 출금 ' + W(C.T.out) + '원');
    if (S.tx.length){ L.push('입출금 내역:'); S.tx.forEach(function(t){ var a = accById(t.c); L.push('  · ' + (a ? a.n : '') + ' ' + (t.k === 'in' ? '입금' : '출금') + ' ' + W(money(t.v) || 0) + '원' + (t.m ? ' — ' + t.m : '')); }); }
    return L.join('\n');
  }
  $('.cd-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.cd-fbw') }); });
  $('.cd-print').addEventListener('click', function(){ NDT.print($('.cd-sheet'), '자금 일보 ' + S.day, { heading: false }); });
  $('.cd-csv').addEventListener('click', function(){
    var C = calc(), rows = [['날짜', '통장', '전일 잔액', '입금', '출금', '금일 잔액', '통장 실제 잔액', '차이']];
    C.rows.forEach(function(r){ rows.push([S.day, r.a.n, r.y || 0, r.inn, r.out, r.today, r.act === null ? '' : r.act, r.diff === null ? '' : r.diff]); });
    rows.push([]); rows.push(['날짜', '통장', '구분', '금액', '거래처·적요']);
    S.tx.forEach(function(t){ var a = accById(t.c); rows.push([S.day, a ? a.n : '', t.k === 'in' ? '입금' : '출금', money(t.v) || 0, t.m ? '="' + t.m.replace(/"/g, '""') + '"' : '']); });
    // 적요 칸만 글자로(위 잔액 표의 같은 번호 칸 = 출금 숫자는 숫자 그대로)
    NDT.csv('자금일보_' + S.day + '.csv', rows, { text: [1] });
  });
  $('.cd-next').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 넘겨요', function(){
      undo = JSON.parse(JSON.stringify(S));
      var C = calc();
      C.rows.forEach(function(r){ r.a.y = String(r.act !== null && !isNaN(r.act) ? r.act : r.today); r.a.a = ''; });
      S.tx = []; S.day = NDT.addDays(S.day, 1); save(); paint();
      $('.cd-msg').textContent = '금일 잔액(통장 실제 잔액을 넣은 곳은 그 값)을 전일 잔액으로 옮기고 내역을 비웠어요. 잘못 눌렀으면 「넘기기 되돌리기」.'; NDT.say('내일로 넘겼어요');
    });
  });
  $('.cd-undo').addEventListener('click', function(){ if (!undo) return; S = undo; undo = null; save(); paint(); $('.cd-msg').textContent = '넘기기 전으로 되돌렸어요.'; });
  $('.cd-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); undo = null; store.clear(); saveOk = true; paint(); paintNote(); }); });
  store.onChange(function(v){ if (!v) return; S = load(); paint(); });
  paint(); paintNote();
});
