/* 고객사 동향 카드 — 실제로 쓰는 최소 기능판
   고객사 · 달(연-월) · 분야 · 소식 한 줄을 쌓기 → 고른 달의 고객사별 카드
   지난달과 달라진 것: 같은 고객사·같은 분야가 지난달에 없으면 「새로」, 내용이 다르면 「바뀜」, 같으면 「그대로」,
                     지난달엔 소식이 있었는데 이번 달엔 없으면 「못 챙김(확인 필요)」
   고객사를 고르면 그곳의 달별 흐름 · 고치기 · 지우기(두 번 확인) · 요약 복사 · CSV · 엑셀 붙여 넣어 더하기 · 내 브라우저 저장 */
NDT.register('client-trend', function(root, NDT){
  var store = NDT.store('client-trend');
  var KINDS = ['신메뉴·신제품', '가격', '행사', '매장·사업', '사람·조직', '기타'];
  var MAXE = 2000, MAXC = 40, MAXT = 160;
  var TAG = { 'new': '새로', chg: '바뀜', same: '그대로', miss: '못 챙김' };
  function nowM(){ return NDT.dayKey(NDT.now()).slice(0, 7); }
  function addM(k, n){ var y = +k.slice(0, 4), m = +k.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
  function mKo(k){ return (k.slice(0, 4) !== nowM().slice(0, 4) ? k.slice(0, 4) + '년 ' : '') + (+k.slice(5, 7)) + '월'; }
  function okM(k){ return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(k)); }
  function norm(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }

  function sample(){
    var M = nowM(), P = addM(M, -1), E = [
      ['(예시) 소담치킨', P, 0, '매운 갈릭 치킨 출시'], ['(예시) 소담치킨', P, 1, '순살 메뉴 1,000원 인상'],
      ['(예시) 소담치킨', M, 0, '겨울 한정 치즈볼 출시 — 소스 2종 새로 필요'], ['(예시) 소담치킨', M, 2, '배달앱 3,000원 할인 행사(이번 달 말까지)'],
      ['(예시) 바른도시락', P, 2, '개학 맞이 세트 할인'], ['(예시) 바른도시락', M, 2, '개학 맞이 세트 할인'], ['(예시) 바른도시락', M, 3, '수도권 매장 5곳 더 연다고 함'],
      ['(예시) 새봄베이커리', P, 4, '구매 담당자 바뀜(인수인계 중)'],
      ['(예시) 하늘분식', M, 1, '떡볶이 소스 공급처를 바꾸는 중이라고 함']
    ];
    return { list: E.map(function(e){ return { id: NDT.uid(), c: e[0], m: e[1], k: KINDS[e[2]], t: e[3] }; }), view: M, who: '', ex: 1 };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.list)) return sample();
    var list = s.list.filter(function(e){ return e && clean(e.c, MAXC) && okM(e.m) && clean(e.t, MAXT); }).slice(0, MAXE).map(function(e){
      return { id: /^[a-z0-9]{4,24}$/.test(String(e.id)) ? String(e.id) : NDT.uid(), c: clean(e.c, MAXC), m: e.m, k: KINDS.indexOf(e.k) >= 0 ? e.k : '기타', t: clean(e.t, MAXT) };
    });
    return { list: list, view: okM(s.view) ? s.view : nowM(), who: String(s.who || ''), ex: s.ex ? 1 : 0 };
  }
  var S = load(), saveOk = true, editId = '';
  function save(){ saveOk = store.set(S); $('.ct-note').textContent = saveOk ? '적은 소식은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  function clients(){ var seen = {}, out = []; S.list.forEach(function(e){ var k = norm(e.c); if (!seen[k]){ seen[k] = 1; out.push(e.c); } }); return out.sort(function(a, b){ return a.localeCompare(b, 'ko'); }); }
  function months(){
    var set = {}, M = nowM(); for (var i = -11; i <= 1; i++) set[addM(M, i)] = 1;
    S.list.forEach(function(e){ set[e.m] = 1; }); set[S.view] = 1;
    return Object.keys(set).sort().reverse();
  }
  // 고른 달 M 과 지난달 P 비교 → 고객사마다 {c, cur:[{e, st, prev}], miss:[지난달 소식]}
  function compare(M){
    var P = addM(M, -1), by = {}, order = [];
    S.list.forEach(function(e){
      if (e.m !== M && e.m !== P) return;
      var k = norm(e.c), x = by[k] || (by[k] = (order.push(k), { c: e.c, cur: {}, prev: {} }));
      var bucket = e.m === M ? x.cur : x.prev; (bucket[e.k] || (bucket[e.k] = [])).push(e);
    });
    return order.map(function(k){
      var x = by[k], cur = [];
      KINDS.forEach(function(kd){
        (x.cur[kd] || []).forEach(function(e){
          var pv = x.prev[kd] || [], st;
          if (!pv.length) st = 'new';
          else {
            var ps = pv.map(function(p){ return norm(p.t); }).sort().join('|'), cs = (x.cur[kd] || []).map(function(c){ return norm(c.t); }).sort().join('|');
            st = ps === cs ? 'same' : 'chg';
          }
          cur.push({ e: e, st: st, prev: pv });
        });
      });
      var prevAll = []; KINDS.forEach(function(kd){ prevAll = prevAll.concat(x.prev[kd] || []); });
      return { c: x.c, cur: cur, miss: cur.length ? [] : prevAll };
    }).sort(function(a, b){ return a.c.localeCompare(b.c, 'ko'); });
  }

  // ── 화면 ──
  var dl = 'ct-dl-' + NDT.uid();
  root.innerHTML =
    '<div class="ct-form ndt-noprint">' +
      '<label class="ct-f ct-co"><span class="ndt-k">고객사</span><input class="ndt-in" data-f="c" maxlength="' + MAXC + '" list="' + dl + '" placeholder="예: 소담치킨"><datalist id="' + dl + '"></datalist></label>' +
      '<label class="ct-f"><span class="ndt-k">달</span><select class="ndt-in" data-f="m"></select></label>' +
      '<label class="ct-f"><span class="ndt-k">분야</span><select class="ndt-in" data-f="k">' + KINDS.map(function(k){ return '<option>' + k + '</option>'; }).join('') + '</select></label>' +
      '<label class="ct-f ct-t"><span class="ndt-k">소식 한 줄</span><input class="ndt-in" data-f="t" maxlength="' + MAXT + '" placeholder="예: 겨울 한정 메뉴 출시, 소스 2종 필요"></label>' +
      '<div class="ct-fb"><button type="button" class="ndt-btn pri ct-add">더하기</button><button type="button" class="ndt-btn ghost ct-cancel" hidden>고치기 그만</button></div>' +
      '<p class="ct-msg" aria-live="polite"></p>' +
    '</div>' +
    '<div class="ct-bar ndt-noprint">' +
      '<label><span class="ndt-k">볼 달</span><select class="ndt-in ct-view"></select></label>' +
      '<label><span class="ndt-k">고객사</span><select class="ndt-in ct-who"></select></label>' +
    '</div>' +
    '<section class="ct-diff"><h4></h4><ul></ul></section>' +
    '<div class="ct-cards"></div>' +
    '<details class="ct-imp ndt-noprint"><summary>엑셀 표 붙여 넣어 한꺼번에 더하기</summary>' +
      '<p class="ndt-muted">칸 순서: 고객사 · 달(2026-12 또는 2026.12) · 분야 · 소식. 첫 줄이 칸 이름이면 건너뛰어요.</p>' +
      '<textarea class="ndt-in ct-imptext" rows="4" wrap="off" spellcheck="false" aria-label="고객사 동향 표 붙여넣기"></textarea>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn ct-impbtn">붙여 넣은 줄 더하기</button><span class="ct-impmsg" aria-live="polite"></span></div></details>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ct-copy">이번 달 요약 복사</button>' +
      '<button type="button" class="ndt-btn ct-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn ct-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost ct-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ct-note ndt-noprint"></p><div class="ct-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var fC = $('[data-f="c"]'), fM = $('[data-f="m"]'), fK = $('[data-f="k"]'), fT = $('[data-f="t"]');

  function entryHtml(x){
    var e = x.e, prev = x.st === 'chg' ? '<small class="ct-prev">지난달: ' + NDT.esc(x.prev.map(function(p){ return p.t; }).join(' / ')) + '</small>' : '';
    return '<li data-id="' + e.id + '"><span class="ct-kind">' + NDT.esc(e.k) + '</span><span class="ct-txt">' + NDT.esc(e.t) + prev + '</span>' +
      '<span class="ct-st ct-st-' + x.st + '">' + TAG[x.st] + '</span>' +
      '<span class="ct-act ndt-noprint"><button type="button" class="ndt-btn sm ghost ct-ed">고치기</button><button type="button" class="ndt-btn sm ghost ct-del" aria-label="지우기">✕</button></span></li>';
  }
  function paint(){
    var M = S.view, P = addM(M, -1), cs = clients();
    if (S.who && !cs.some(function(c){ return norm(c) === norm(S.who); })) S.who = '';
    $('#' + dl).innerHTML = cs.map(function(c){ return '<option value="' + NDT.esc(c) + '">'; }).join('');
    var ms = months();
    fM.innerHTML = ms.map(function(m){ return '<option value="' + m + '">' + mKo(m) + '</option>'; }).join('');
    if (!editId) fM.value = M; else fM.value = (S.list.filter(function(e){ return e.id === editId; })[0] || {}).m || M;
    $('.ct-view').innerHTML = ms.map(function(m){ return '<option value="' + m + '"' + (m === M ? ' selected' : '') + '>' + mKo(m) + (m === nowM() ? '(이번 달)' : '') + '</option>'; }).join('');
    $('.ct-who').innerHTML = '<option value="">모든 고객사</option>' + cs.map(function(c){ return '<option' + (norm(c) === norm(S.who) ? ' selected' : '') + '>' + NDT.esc(c) + '</option>'; }).join('');
    var cmp = compare(M).filter(function(x){ return !S.who || norm(x.c) === norm(S.who); });
    // 달라진 것
    var diff = [];
    cmp.forEach(function(x){
      x.cur.forEach(function(y){ if (y.st !== 'same') diff.push('<li><span class="ct-st ct-st-' + y.st + '">' + TAG[y.st] + '</span> <b>' + NDT.esc(x.c) + '</b> · ' + NDT.esc(y.e.k) + ' — ' + NDT.esc(y.e.t) + '</li>'); });
      if (x.miss.length) diff.push('<li><span class="ct-st ct-st-miss">' + TAG.miss + '</span> <b>' + NDT.esc(x.c) + '</b> — 이번 달 소식이 없어요(확인 필요). 지난달: ' + NDT.esc(x.miss.map(function(p){ return p.k + ' ' + p.t; }).join(' / ')) + '</li>');
    });
    $('.ct-diff h4').textContent = mKo(M) + ' — ' + mKo(P) + '과 달라진 것 ' + diff.length + '개';
    $('.ct-diff ul').innerHTML = diff.join('') || '<li class="ct-none">달라진 것이 없어요.</li>';
    // 카드
    var cards = $('.ct-cards');
    if (S.who){
      var mine = S.list.filter(function(e){ return norm(e.c) === norm(S.who); }), byM = {};
      mine.forEach(function(e){ (byM[e.m] || (byM[e.m] = [])).push(e); });
      cards.innerHTML = '<article class="ct-card ct-tl"><h4>' + NDT.esc(S.who) + ' · 달별 흐름</h4>' + Object.keys(byM).sort().reverse().map(function(m){
        return '<div class="ct-tlm"><p class="ct-mh">' + mKo(m) + '</p><ul>' + byM[m].map(function(e){ return '<li data-id="' + e.id + '"><span class="ct-kind">' + NDT.esc(e.k) + '</span><span class="ct-txt">' + NDT.esc(e.t) + '</span><span class="ct-act ndt-noprint"><button type="button" class="ndt-btn sm ghost ct-ed">고치기</button><button type="button" class="ndt-btn sm ghost ct-del" aria-label="지우기">✕</button></span></li>'; }).join('') + '</ul></div>';
      }).join('') + '</article>';
    } else {
      var withNews = cmp.filter(function(x){ return x.cur.length; });
      cards.innerHTML = withNews.length ? withNews.map(function(x){
        return '<article class="ct-card"><h4><button type="button" class="ct-name" data-c="' + NDT.esc(x.c) + '">' + NDT.esc(x.c) + '</button></h4><ul>' + x.cur.map(entryHtml).join('') + '</ul></article>';
      }).join('') : '<p class="ct-empty">' + mKo(M) + ' 소식이 아직 없어요. 위 칸에 한 줄 적어 보세요.</p>';
    }
    $('.ct-copy').textContent = (M === nowM() ? '이번 달' : mKo(M)) + ' 요약 복사';
  }
  function summary(){
    var M = S.view, cmp = compare(M), L = ['[고객사 동향] ' + mKo(M) + ' (' + mKo(addM(M, -1)) + '과 비교)'];
    cmp.forEach(function(x){
      if (x.cur.length){ L.push('■ ' + x.c); x.cur.forEach(function(y){ L.push('  - [' + y.e.k + '] ' + y.e.t + (y.st === 'same' ? '' : ' (' + TAG[y.st] + ')')); }); }
      else if (x.miss.length) L.push('■ ' + x.c + ' — 이번 달 소식 없음(확인 필요)');
    });
    if (L.length === 1) L.push('(소식 없음)');
    return L.join('\n');
  }
  function msg(t){ $('.ct-msg').textContent = t; }
  function resetForm(){ editId = ''; fT.value = ''; $('.ct-add').textContent = '더하기'; $('.ct-cancel').hidden = true; }

  $('.ct-add').addEventListener('click', function(){
    var c = clean(fC.value, MAXC), t = clean(fT.value, MAXT);
    if (!c){ msg('고객사 이름을 넣어 주세요.'); fC.focus(); return; }
    if (!t){ msg('소식 한 줄을 넣어 주세요.'); fT.focus(); return; }
    var same = clients().filter(function(x){ return norm(x) === norm(c); })[0]; if (same) c = same;   // 띄어쓰기만 다른 이름은 앞서 쓴 이름으로
    if (editId){
      S.list.forEach(function(e){ if (e.id === editId){ e.c = c; e.m = fM.value; e.k = fK.value; e.t = t; } });
      msg('고쳤어요.'); resetForm();
    } else {
      if (S.list.length >= MAXE){ msg('소식은 ' + MAXE + '개까지 적을 수 있어요. 오래된 것을 엑셀로 저장한 뒤 지워 주세요.'); return; }
      S.list.push({ id: NDT.uid(), c: c, m: fM.value, k: fK.value, t: t }); fT.value = ''; msg(c + ' · ' + mKo(fM.value) + ' 소식을 더했어요.');
    }
    S.view = fM.value; S.ex = 0; paint(); save(); fT.focus();
  });
  fT.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); $('.ct-add').click(); } });
  $('.ct-cancel').addEventListener('click', function(){ resetForm(); msg(''); paint(); });
  $('.ct-view').addEventListener('change', function(){ S.view = this.value; paint(); save(); });
  $('.ct-who').addEventListener('change', function(){ S.who = this.value; paint(); save(); });
  root.addEventListener('click', function(e){
    var nm = e.target.closest('.ct-name'); if (nm){ S.who = nm.dataset.c; paint(); save(); return; }
    var li = e.target.closest('li[data-id]'); if (!li) return;
    var id = li.dataset.id, ent = S.list.filter(function(x){ return x.id === id; })[0]; if (!ent) return;
    if (e.target.closest('.ct-ed')){ editId = id; fC.value = ent.c; fK.value = ent.k; fT.value = ent.t; paint(); fM.value = ent.m; $('.ct-add').textContent = '고친 내용 저장'; $('.ct-cancel').hidden = false; msg('위 칸에서 고친 뒤 「고친 내용 저장」을 누르세요.'); fT.focus(); return; }
    var del = e.target.closest('.ct-del');
    if (del) NDT.confirm2(del, '한 번 더', function(){ S.list = S.list.filter(function(x){ return x.id !== id; }); if (editId === id) resetForm(); paint(); save(); NDT.say('지웠어요'); });
  });
  $('.ct-impbtn').addEventListener('click', function(){
    var rows = NDT.parseTable($('.ct-imptext').value), n = 0, bad = 0;
    rows.forEach(function(r, i){
      var m = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})/.exec(String(r[1] || ''));
      if (!m){ if (i) bad++; return; }
      var mk = m[1] + '-' + String(+m[2]).padStart(2, '0'), c = clean(r[0], MAXC), t = clean(r[3], MAXT), k = clean(r[2], 20);
      if (!c || !t || !okM(mk) || S.list.length >= MAXE){ bad++; return; }
      var kk = KINDS.filter(function(x){ return norm(x).indexOf(norm(k)) >= 0 && k; })[0] || '기타';
      S.list.push({ id: NDT.uid(), c: c, m: mk, k: kk, t: t }); n++;
    });
    $('.ct-impmsg').textContent = n + '줄 더했어요' + (bad ? ' · 못 읽은 줄 ' + bad + '개' : '');
    if (n){ S.ex = 0; $('.ct-imptext').value = ''; paint(); save(); }
  });
  $('.ct-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.ct-fbw') }); });
  $('.ct-csv').addEventListener('click', function(){
    var rows = [['고객사', '달', '분야', '소식']];
    S.list.slice().sort(function(a, b){ return a.m < b.m ? 1 : a.m > b.m ? -1 : a.c.localeCompare(b.c, 'ko'); }).forEach(function(e){ rows.push([e.c, e.m, e.k, e.t]); });
    NDT.csv('고객사동향_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0, 1, 3] });
  });
  $('.ct-print').addEventListener('click', function(){ NDT.print(root, '고객사 동향 · ' + mKo(S.view)); });
  $('.ct-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; resetForm(); fC.value = ''; msg(''); paint(); save(); }); });
  store.onChange(function(){ S = load(); resetForm(); paint(); });

  paint(); save();
});
