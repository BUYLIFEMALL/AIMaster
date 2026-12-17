/* 설비 고장 기록판 — 실제로 쓰는 최소 기능판
   설비 목록(점검 주기) + 기록(날짜 · 설비 · 고장/수리/부품 교체/점검 · 멈춘 시간 · 내용 · 부품)
   설비별 고장 건수 · 멈춘 시간 합 · 고장 사이 평균 간격(마지막 고장일 − 첫 고장일) ÷ (고장 수 − 1) · 다음 점검 날짜(마지막 점검 + 주기)
   자주 고장 나는 순위(기간 고르기) · 엑셀 붙여넣기 · CSV · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기 — 설비를 세울지·바꿀지는 사람이 */
NDT.register('equipment-log', function(root, NDT){
  var store = NDT.store('equipment-log');
  var KINDS = ['고장', '수리', '부품 교체', '점검'], MAXREC = 3000;
  function sample(){
    var t = NDT.dayKey(), D = function(n){ return NDT.addDays(t, -n); };
    var eq = [{ id: 'e1', n: '(예시) 포장기', c: '14' }, { id: 'e2', n: '(예시) 반죽기 1호', c: '30' }, { id: 'e3', n: '(예시) 냉동고 A', c: '90' }, { id: 'e4', n: '(예시) 컨베이어', c: '30' }];
    var R = [
      [80, 'e1', '고장', 40, '필름 걸림 — 롤러 청소', ''], [52, 'e1', '고장', 65, '실링 온도 안 올라감', ''], [30, 'e1', '고장', 120, '실링 히터 끊김', ''], [30, 'e1', '부품 교체', 0, '실링 히터 교체', '실링 히터 1개'],
      [14, 'e1', '점검', 0, '정기 점검 — 벨트 장력 맞춤', ''], [9, 'e1', '고장', 35, '필름 걸림 다시 생김', ''],
      [60, 'e2', '고장', 90, '모터 과열로 멈춤', ''], [59, 'e2', '수리', 0, '냉각 팬 청소·배선 점검', ''], [40, 'e2', '점검', 0, '정기 점검', ''], [20, 'e2', '고장', 50, '반죽 날 흔들림', ''], [20, 'e2', '부품 교체', 0, '날 고정 볼트 교체', '볼트 4개'],
      [45, 'e3', '고장', 180, '온도 경보 — 문 패킹 틈', ''], [45, 'e3', '점검', 0, '패킹 교체 뒤 점검', ''], [25, 'e4', '점검', 0, '정기 점검', '']
    ];
    return { eq: eq, rec: R.map(function(r, i){ return { id: 'r' + i, d: D(r[0]), e: r[1], k: r[2], m: String(r[3] || ''), t: '(예시) ' + r[4], p: r[5] }; }), per: 'all', fe: '' };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.eq) || !Array.isArray(s.rec)) return sample();
    return { eq: s.eq.map(function(e){ return { id: String(e.id), n: String(e.n || '').slice(0, 40), c: String(e.c || '').slice(0, 4) }; }),
      rec: s.rec.slice(0, MAXREC).filter(function(r){ return /^\d{4}-\d{2}-\d{2}$/.test(r.d); }).map(function(r){ return { id: String(r.id), d: r.d, e: String(r.e), k: KINDS.indexOf(r.k) >= 0 ? r.k : '고장', m: String(r.m || ''), t: String(r.t || '').slice(0, 200), p: String(r.p || '').slice(0, 80) }; }),
      per: /^(all|90|365)$/.test(s.per) ? s.per : 'all', fe: String(s.fe || '') };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); paintNote(); }
  function eqById(id){ for (var i = 0; i < S.eq.length; i++) if (S.eq[i].id === id) return S.eq[i]; return null; }
  function mins(v){ var n = Number(String(v || '').replace(/[,\s분]/g, '')); return isFinite(n) && n > 0 ? n : 0; }
  function toKey(s){
    s = String(s || '').trim(); var y = new Date().getFullYear(), m;
    if (/^\d{5}$/.test(s) && +s > 30000 && +s < 80000) return NDT.dayKey(Date.UTC(1899, 11, 30) + (+s) * 86400000 + new Date().getTimezoneOffset() * 60000);
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(s))) return [m[1], String(m[2]).padStart(2, '0'), String(m[3]).padStart(2, '0')].join('-');
    if ((m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})/.exec(s))) return [y, String(m[1]).padStart(2, '0'), String(m[2]).padStart(2, '0')].join('-');
    return '';
  }
  function stats(){
    var today = NDT.dayKey(), from = S.per === 'all' ? '' : NDT.addDays(today, -(+S.per));
    return S.eq.map(function(e){
      var rs = S.rec.filter(function(r){ return r.e === e.id; }).sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
      var fails = rs.filter(function(r){ return r.k === '고장' && (!from || r.d >= from); });
      var allFails = rs.filter(function(r){ return r.k === '고장'; });
      var down = rs.filter(function(r){ return !from || r.d >= from; }).reduce(function(s, r){ return s + mins(r.m); }, 0);
      var gap = allFails.length >= 2 ? NDT.diffDays(allFails[0].d, allFails[allFails.length - 1].d) / (allFails.length - 1) : null;
      var checks = rs.filter(function(r){ return r.k === '점검'; }), lastCheck = checks.length ? checks[checks.length - 1].d : '';
      var cyc = Number(e.c), next = lastCheck && cyc > 0 ? NDT.addDays(lastCheck, cyc) : '';
      return { e: e, n: fails.length, down: down, gap: gap, lastFail: allFails.length ? allFails[allFails.length - 1].d : '', lastCheck: lastCheck, next: next, left: next ? NDT.diffDays(today, next) : null, cyc: cyc };
    }).sort(function(a, b){ return b.n - a.n || b.down - a.down || (a.e.n < b.e.n ? -1 : 1); });
  }

  root.innerHTML =
    '<section class="eq-add ndt-noprint" aria-label="기록 넣기"><h4 class="eq-h">기록 넣기</h4>' +
      '<div class="eq-f">' +
        '<label><span class="ndt-k">날짜</span><input type="date" class="ndt-in eq-d"></label>' +
        '<label><span class="ndt-k">설비</span><select class="ndt-in eq-e"></select></label>' +
        '<label><span class="ndt-k">구분</span><select class="ndt-in eq-k">' + KINDS.map(function(k){ return '<option>' + k + '</option>'; }).join('') + '</select></label>' +
        '<label><span class="ndt-k">멈춘 시간(분)</span><input class="ndt-in eq-m" inputmode="numeric" maxlength="5" placeholder="0"></label>' +
        '<label class="eq-w"><span class="ndt-k">내용</span><input class="ndt-in eq-tx" maxlength="200" placeholder="무엇이 어떻게 · 어떻게 고쳤나"></label>' +
        '<label class="eq-w"><span class="ndt-k">바꾼 부품(있으면)</span><input class="ndt-in eq-p" maxlength="80" placeholder="예: 실링 히터 1개"></label>' +
      '</div><div class="ndt-row"><button type="button" class="ndt-btn pri eq-save">기록 넣기</button><span class="eq-msg" aria-live="polite"></span></div>' +
    '</section>' +
    '<section class="eq-rank"><div class="eq-rh"><h4 class="eq-h">설비별 고장 · 다음 점검</h4>' +
      '<label class="ndt-noprint"><span class="ndt-k">고장 건수 기간</span><select class="ndt-in eq-per"><option value="all">전체</option><option value="90">최근 90일</option><option value="365">최근 1년</option></select></label></div>' +
      '<div class="eq-tw"><table class="eq-t"><thead><tr><th>순위</th><th>설비</th><th class="eq-r">고장</th><th class="eq-r">멈춘 시간</th><th class="eq-r">고장 사이 평균</th><th>다음 점검</th></tr></thead><tbody></tbody></table></div>' +
      '<p class="ndt-muted eq-rule">고장 사이 평균 = (마지막 고장일 − 첫 고장일) ÷ (고장 수 − 1), 「고장」 기록만 셈(전체 기간). 다음 점검 = 마지막 「점검」 날짜 + 점검 주기. 숫자는 참고용 — 세울지·바꿀지는 사람이 정해요.</p>' +
    '</section>' +
    '<details class="eq-eqs ndt-noprint"><summary>설비 목록 · 점검 주기 고치기</summary><div class="eq-el"></div>' +
      '<div class="ndt-row"><input class="ndt-in eq-nn" maxlength="40" placeholder="새 설비 이름" aria-label="새 설비 이름"><button type="button" class="ndt-btn eq-ne">설비 더하기</button></div></details>' +
    '<section class="eq-recs"><div class="eq-rh"><h4 class="eq-h">기록</h4><label class="ndt-noprint"><span class="ndt-k">설비</span><select class="ndt-in eq-fe"></select></label></div><ul class="eq-ul"></ul></section>' +
    '<details class="eq-paste ndt-noprint"><summary>엑셀에서 기록 붙여 넣기</summary>' +
      '<p class="ndt-muted">칸 순서: <b>날짜 · 설비 · 구분 · 멈춘 시간(분) · 내용 · 부품</b>. 첫 줄에 칸 이름이 있으면 이름으로 맞춰요. 목록에 없는 설비는 새로 만들어요.</p>' +
      '<textarea class="ndt-in eq-ta" rows="4" wrap="off" spellcheck="false" aria-label="기록 표 붙여넣기"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri eq-pin">기록에 더하기</button><span class="eq-pmsg" aria-live="polite"></span></div></details>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri eq-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn eq-csv">기록 엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn eq-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost eq-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted eq-note ndt-noprint"></p><div class="eq-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  $('.eq-d').value = NDT.dayKey();

  function nextCell(x){
    if (!x.cyc) return '<span class="ndt-muted">주기 없음</span>';
    if (!x.next) return '<span class="eq-tag eq-tw2">점검 기록 없음</span>';
    var lab = NDT.dateKo(x.next);
    if (x.left < 0) return '<span class="eq-tag eq-over">' + lab + ' · ' + (-x.left) + '일 지남</span>';
    if (x.left === 0) return '<span class="eq-tag eq-over">오늘</span>';
    if (x.left <= 7) return '<span class="eq-tag eq-soon">' + lab + ' · ' + x.left + '일 남음</span>';
    return '<span>' + lab + ' · ' + x.left + '일 남음</span>';
  }
  function paintRank(){
    var st = stats(), tb = root.querySelector('.eq-t tbody');
    tb.innerHTML = st.map(function(x, i){
      return '<tr><td>' + (x.n ? i + 1 : '-') + '</td><td class="eq-nm">' + NDT.esc(x.e.n) + '</td><td class="eq-r"><b>' + x.n + '</b>건</td><td class="eq-r">' + (x.down ? NDT.dur(x.down) : '-') + '</td>' +
        '<td class="eq-r">' + (x.gap == null ? '<span class="ndt-muted">고장 2번부터</span>' : (Math.round(x.gap * 10) / 10) + '일') + '</td><td>' + nextCell(x) + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="ndt-muted">설비를 더하세요.</td></tr>';
  }
  function paintEq(){
    var o = S.eq.map(function(e){ return '<option value="' + NDT.esc(e.id) + '">' + NDT.esc(e.n) + '</option>'; }).join('');
    var cur = $('.eq-e').value; $('.eq-e').innerHTML = o || '<option value="">설비를 먼저 더하세요</option>'; if (eqById(cur)) $('.eq-e').value = cur;
    $('.eq-fe').innerHTML = '<option value="">전체</option>' + o; $('.eq-fe').value = eqById(S.fe) ? S.fe : '';
    $('.eq-el').innerHTML = S.eq.map(function(e){
      var n = S.rec.filter(function(r){ return r.e === e.id; }).length;
      return '<div class="eq-er" data-id="' + NDT.esc(e.id) + '"><input class="ndt-in eq-en" maxlength="40" aria-label="설비 이름" value="' + NDT.esc(e.n) + '"><label class="eq-cy"><span>점검 주기</span><input class="ndt-in eq-ec" inputmode="numeric" maxlength="4" aria-label="점검 주기(일)" value="' + NDT.esc(e.c) + '">일</label>' +
        '<button type="button" class="ndt-btn sm ghost eq-ed" data-n="' + n + '">지우기</button></div>';
    }).join('');
  }
  function paintRecs(){
    var rs = S.rec.filter(function(r){ return !S.fe || r.e === S.fe; }).sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    $('.eq-ul').innerHTML = rs.slice(0, 200).map(function(r){
      var e = eqById(r.e);
      return '<li data-id="' + NDT.esc(r.id) + '"><span class="eq-kd eq-k' + KINDS.indexOf(r.k) + '">' + r.k + '</span><div class="eq-li"><b>' + NDT.esc(NDT.dateKo(r.d)) + ' · ' + NDT.esc(e ? e.n : '(지운 설비)') + '</b>' +
        (mins(r.m) ? ' <small>멈춤 ' + NDT.dur(mins(r.m)) + '</small>' : '') + '<br><span>' + NDT.esc(r.t) + (r.p ? ' · 부품: ' + NDT.esc(r.p) : '') + '</span></div>' +
        '<button type="button" class="ndt-btn sm ghost eq-rd ndt-noprint" aria-label="이 기록 지우기">✕</button></li>';
    }).join('') || '<li class="ndt-muted">기록이 없어요.</li>';
  }
  function paint(){ paintEq(); paintRank(); paintRecs(); $('.eq-per').value = S.per; }
  function paintNote(){ $('.eq-note').textContent = saveOk ? '기록은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요. 가끔 「기록 엑셀로 저장」으로 따로 보관하세요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 닫기 전에 엑셀로 저장하세요.'; }

  $('.eq-save').addEventListener('click', function(){
    var d = $('.eq-d').value, e = $('.eq-e').value, msg = $('.eq-msg');
    if (!eqById(e)){ msg.textContent = '설비를 먼저 더하세요.'; return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)){ msg.textContent = '날짜를 골라 주세요.'; return; }
    var t = $('.eq-tx').value.trim(), k = $('.eq-k').value;
    if (!t && k !== '점검'){ msg.textContent = '내용을 한 줄 적어 주세요.'; $('.eq-tx').focus(); return; }
    S.rec.push({ id: NDT.uid(), d: d, e: e, k: k, m: String(mins($('.eq-m').value) || ''), t: t || '정기 점검', p: $('.eq-p').value.trim() });
    if (S.rec.length > MAXREC) S.rec.splice(0, S.rec.length - MAXREC);
    save(); paint(); $('.eq-m').value = ''; $('.eq-tx').value = ''; $('.eq-p').value = '';
    msg.textContent = eqById(e).n + ' · ' + k + ' 기록을 넣었어요.'; NDT.say(msg.textContent);
  });
  $('.eq-per').addEventListener('change', function(){ S.per = this.value; save(); paintRank(); });
  $('.eq-fe').addEventListener('change', function(){ S.fe = this.value; save(); paintRecs(); });
  $('.eq-ul').addEventListener('click', function(ev){
    var b = ev.target.closest('.eq-rd'); if (!b) return; var id = b.closest('li').dataset.id;
    NDT.confirm2(b, '지우기', function(){ S.rec = S.rec.filter(function(r){ return r.id !== id; }); save(); paint(); });
  });
  $('.eq-el').addEventListener('input', function(ev){
    var row = ev.target.closest('.eq-er'); if (!row) return; var e = eqById(row.dataset.id); if (!e) return;
    if (ev.target.classList.contains('eq-en')) e.n = ev.target.value.slice(0, 40);
    if (ev.target.classList.contains('eq-ec')) e.c = ev.target.value.replace(/\D/g, '').slice(0, 4);
    save(); paintRank(); paintRecs();
  });
  $('.eq-el').addEventListener('click', function(ev){
    var b = ev.target.closest('.eq-ed'); if (!b) return; var id = b.closest('.eq-er').dataset.id, n = +b.dataset.n;
    NDT.confirm2(b, n ? '기록 ' + n + '줄도 지워요' : '한 번 더', function(){ S.eq = S.eq.filter(function(e){ return e.id !== id; }); S.rec = S.rec.filter(function(r){ return r.e !== id; }); save(); paint(); });
  });
  function addEq(name){ name = String(name || '').trim().slice(0, 40); if (!name) return null; for (var i = 0; i < S.eq.length; i++) if (S.eq[i].n.replace(/\s/g, '') === name.replace(/\s/g, '')) return S.eq[i]; var e = { id: NDT.uid(), n: name, c: '' }; S.eq.push(e); return e; }
  $('.eq-ne').addEventListener('click', function(){ var e = addEq($('.eq-nn').value); if (!e) { $('.eq-nn').focus(); return; } $('.eq-nn').value = ''; save(); paint(); $('.eq-e').value = e.id; });
  $('.eq-pin').addEventListener('click', function(){
    var rows = NDT.parseTable($('.eq-ta').value), msg = $('.eq-pmsg'), map = { d: 0, e: 1, k: 2, m: 3, t: 4, p: 5 };
    if (rows.length && !toKey(rows[0][0]) && rows[0].some(function(c){ return /(날짜|일자|설비|구분|내용)/.test(c); })){
      var h = rows[0].map(function(c){ return String(c).replace(/\s/g, ''); }), m = {};
      h.forEach(function(c, j){ if (m.d == null && /(날짜|일자)/.test(c)) m.d = j; else if (m.e == null && /(설비|기계|장비)/.test(c)) m.e = j; else if (m.k == null && /(구분|종류)/.test(c)) m.k = j; else if (m.m == null && /(멈춘|정지|비가동|시간)/.test(c)) m.m = j; else if (m.t == null && /(내용|조치|증상)/.test(c)) m.t = j; else if (m.p == null && /부품/.test(c)) m.p = j; });
      Object.keys(map).forEach(function(k){ map[k] = m[k] == null ? -1 : m[k]; }); rows = rows.slice(1);
    }
    var ok = 0, bad = 0;
    rows.forEach(function(r){
      function g(k){ return map[k] < 0 ? '' : String(r[map[k]] == null ? '' : r[map[k]]).trim(); }
      var d = toKey(g('d')), en = g('e'); if (!d || !en){ bad++; return; }
      var kk = g('k').replace(/\s/g, ''), k = /교체/.test(kk) ? '부품 교체' : /점검/.test(kk) ? '점검' : /수리|조치/.test(kk) ? '수리' : '고장';
      var e = addEq(en); S.rec.push({ id: NDT.uid(), d: d, e: e.id, k: k, m: String(mins(g('m')) || ''), t: g('t').slice(0, 200) || k, p: g('p').slice(0, 80) }); ok++;
    });
    if (S.rec.length > MAXREC) S.rec.splice(0, S.rec.length - MAXREC);
    save(); paint(); msg.textContent = ok + '줄을 넣었어요' + (bad ? ' · 날짜나 설비를 못 읽은 ' + bad + '줄은 뺐어요' : '') + '.'; if (ok) $('.eq-ta').value = '';
  });
  function summary(){
    var L = ['[설비 고장 요약] ' + NDT.dateKo(NDT.dayKey(), true) + ' · 고장 건수 ' + ({ all: '전체 기간', '90': '최근 90일', '365': '최근 1년' })[S.per]];
    stats().forEach(function(x, i){ L.push((i + 1) + '. ' + x.e.n + ' — 고장 ' + x.n + '건' + (x.down ? ' · 멈춤 ' + NDT.dur(x.down) : '') + (x.gap != null ? ' · 고장 사이 평균 ' + (Math.round(x.gap * 10) / 10) + '일' : '') + (x.next ? ' · 다음 점검 ' + NDT.dateKo(x.next) + (x.left < 0 ? '(' + (-x.left) + '일 지남)' : '') : '')); });
    return L.join('\n');
  }
  $('.eq-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.eq-fbw') }); });
  $('.eq-csv').addEventListener('click', function(){
    var rows = [['날짜', '설비', '구분', '멈춘 시간(분)', '내용', '부품']];
    S.rec.slice().sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).forEach(function(r){ var e = eqById(r.e); rows.push([r.d, e ? e.n : '', r.k, mins(r.m) || '', r.t, r.p]); });
    NDT.csv('설비고장기록_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [1, 4, 5] });
  });
  $('.eq-print').addEventListener('click', function(){ NDT.print(root, '설비 고장 기록 · ' + NDT.dateKo(NDT.dayKey(), true)); });
  $('.eq-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; paint(); paintNote(); }); });
  store.onChange(function(v){ if (!v) return; S = load(); paint(); });
  NDT.onNewDay(function(){ paintRank(); });
  paint(); paintNote();
});
