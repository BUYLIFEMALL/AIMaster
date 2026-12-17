/* 매장 조사 카드 — 실제로 쓰는 최소 기능판
   매장 · 날짜 · 상품 · 가격 · 진열 위치 · 행사 · 메모 · 사진(휴대폰 카메라·파일 → 이 기기에서 작게 줄여 저장, 인터넷으로 안 보냄)
   카드 저장·고치기·지우기(두 번 확인) · 매장별 / 상품별로 모아 보기(상품별은 최저·최고·평균가) · 찾기 · 엑셀에서 붙여 넣기
   CSV(사진 빼고) · 인쇄 · 내 브라우저 저장(사진이 많아 저장이 막히면 알려 줌) */
NDT.register('store-survey', function(root, NDT){
  var store = NDT.store('store-survey');
  var MAXR = 500, PX = 640;
  var POS = ['눈높이 칸', '위 칸', '아래 칸', '엔드 매대(통로 끝)', '행사 매대', '계산대 앞', '냉장·냉동 칸', '입구 쪽'];
  var K = [['store', '매장', 30], ['date', '날짜', 10], ['item', '상품', 40], ['price', '가격', 12], ['pos', '진열 위치', 30], ['promo', '행사', 30], ['memo', '메모', 200]];
  function sample(){
    var d = NDT.dayKey(NDT.now()), y = NDT.addDays(d, -1);
    return { recs: [
      ['(예시) 가나마트 본점', y, '(예시) 우리 고추장 500g', '4,980', '눈높이 칸', '', '경쟁 3종과 나란히 · 재고 넉넉'],
      ['(예시) 가나마트 본점', y, '(예시) 다라 태양초 고추장 500g', '5,500', '엔드 매대(통로 끝)', '1+1', '행사 POP 크게 붙음'],
      ['(예시) 다온마트 역점', y, '(예시) 우리 고추장 500g', '5,200', '아래 칸', '', '앞줄 비어 있음 — 보충 요청 필요'],
      ['(예시) 다온마트 역점', y, '(예시) 다라 태양초 고추장 500g', '5,300', '눈높이 칸', '10% 할인', ''],
      ['(예시) 하늘 편의점', d, '(예시) 우리 고추장 500g', '5,900', '위 칸', '', '1개만 진열'],
      ['(예시) 하늘 편의점', d, '(예시) 마바 초고추장 330g', '3,500', '눈높이 칸', '2+1', '']
    ].map(function(a){ var o = { id: NDT.uid(), photo: '' }; K.forEach(function(k, i){ o[k[0]] = a[i]; }); return o; }), view: 'store', q: '' };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.recs)) return sample();
    return { recs: s.recs.filter(function(x){ return x && typeof x === 'object'; }).slice(0, MAXR).map(function(x){
      var o = { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), photo: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(String(x.photo || '')) ? String(x.photo) : '' };
      K.forEach(function(k){ o[k[0]] = String(x[k[0]] == null ? '' : x[k[0]]).slice(0, k[2]); }); return o; }), view: s.view === 'item' ? 'item' : 'store', q: String(s.q || '').slice(0, 30) };
  }
  var S = load(), saveOk = true, edit = '', photo = '';
  function save(){
    saveOk = store.set(S);
    var kb = Math.round(JSON.stringify(S).length / 1024);
    $('.ss-note').textContent = saveOk ? '카드 ' + S.recs.length + '장 · 이 브라우저에만 저장돼요(약 ' + NDT.won(kb) + 'KB). 사진은 이 기기 안에서 작게 줄여 저장하고 인터넷으로 보내지 않아요.' : '저장이 안 됐어요 — 사진이 너무 많거나 개인 정보 보호 창이에요. 사진 몇 장을 지우거나 「엑셀(CSV)로 저장」으로 먼저 받아 두세요.';
    $('.ss-note').classList.toggle('ss-bad', !saveOk);
  }
  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  function day(s){ var t = String(s || '').trim(), m = /^(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(t); return m ? m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0') : t.slice(0, 10); }
  function key(s){ return String(s).replace(/\s+/g, '').toLowerCase(); }

  root.innerHTML =
    '<div class="ss-form ndt-noprint"><p class="ss-ft">새 조사 카드</p><div class="ss-grid">' +
      '<label><span class="ndt-k">매장</span><input class="ndt-in" data-f="store" maxlength="30" placeholder="예: 가나마트 본점" list="ss-stores"></label>' +
      '<label><span class="ndt-k">날짜</span><input class="ndt-in" data-f="date" type="date"></label>' +
      '<label class="ss-wide"><span class="ndt-k">상품</span><input class="ndt-in" data-f="item" maxlength="40" placeholder="예: ○○ 고추장 500g" list="ss-items"></label>' +
      '<label><span class="ndt-k">가격(원)</span><input class="ndt-in" data-f="price" inputmode="numeric" maxlength="12" placeholder="예: 4,980"></label>' +
      '<label><span class="ndt-k">진열 위치</span><input class="ndt-in" data-f="pos" maxlength="30" placeholder="골라 쓰거나 직접" list="ss-pos"></label>' +
      '<label><span class="ndt-k">행사</span><input class="ndt-in" data-f="promo" maxlength="30" placeholder="예: 1+1 · 10% 할인"></label>' +
      '<label class="ss-wide"><span class="ndt-k">메모</span><input class="ndt-in" data-f="memo" maxlength="200" placeholder="재고 · 경쟁 상품 · 눈에 띈 점"></label>' +
      '<div class="ss-ph"><span class="ndt-k">사진</span><div class="ss-prow"><label class="ndt-btn sm ss-pick">사진 붙이기<input type="file" accept="image/*" class="ss-file"></label><span class="ss-thumb"></span><button type="button" class="ndt-btn sm ghost ss-pdel" hidden>사진 빼기</button></div></div>' +
    '</div><div class="ndt-row"><button type="button" class="ndt-btn pri ss-save">카드 저장</button><button type="button" class="ndt-btn ghost ss-reset">새로 쓰기</button><span class="ss-msg" aria-live="polite"></span></div>' +
    '<datalist id="ss-pos">' + POS.map(function(p){ return '<option value="' + p + '">'; }).join('') + '</datalist><datalist id="ss-stores"></datalist><datalist id="ss-items"></datalist></div>' +
    '<div class="ss-bar ndt-noprint"><div class="ss-view" role="group" aria-label="모아 보기"><button type="button" class="ndt-btn sm" data-v="store">매장별</button><button type="button" class="ndt-btn sm" data-v="item">상품별</button></div>' +
      '<input class="ndt-in ss-q" maxlength="30" placeholder="찾기(매장·상품·메모)" aria-label="카드 찾기"></div>' +
    '<div class="ss-list" aria-live="polite"></div>' +
    '<details class="ss-imp ndt-noprint"><summary>엑셀에서 붙여 넣기</summary><p class="ndt-muted">칸 순서: 매장 · 날짜 · 상품 · 가격 · 진열 위치 · 행사 · 메모. 첫 줄이 칸 이름이면 건너뛰어요.</p>' +
      '<textarea class="ndt-in ss-imptext" rows="3" wrap="off" spellcheck="false" aria-label="조사 표 붙여넣기"></textarea><div class="ndt-row"><button type="button" class="ndt-btn sm ss-impa">카드로 더하기</button><span class="ss-impmsg" aria-live="polite"></span></div></details>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ss-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn ss-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ss-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn ghost ss-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ss-note ndt-noprint"></p><div class="ss-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  // datalist id 가 카드 여러 장에서 겹치지 않게
  var dl = NDT.uid(); ['pos', 'stores', 'items'].forEach(function(n){ var d = root.querySelector('#ss-' + n); d.id = 'ss-' + n + '-' + dl; });
  root.querySelector('[data-f="store"]').setAttribute('list', 'ss-stores-' + dl); root.querySelector('[data-f="item"]').setAttribute('list', 'ss-items-' + dl); root.querySelector('[data-f="pos"]').setAttribute('list', 'ss-pos-' + dl);

  function form(){ var o = {}; K.forEach(function(k){ o[k[0]] = root.querySelector('[data-f="' + k[0] + '"]').value.trim().slice(0, k[2]); }); return o; }
  function setForm(o){ K.forEach(function(k){ root.querySelector('[data-f="' + k[0] + '"]').value = o[k[0]] || ''; }); setPhoto(o.photo || ''); }
  function setPhoto(p){ photo = p; $('.ss-thumb').innerHTML = p ? '<img alt="붙인 사진" src="' + p + '">' : '<span class="ndt-muted">없음</span>'; $('.ss-pdel').hidden = !p; }
  function resetForm(){ edit = ''; var last = S.recs[S.recs.length - 1]; setForm({ store: last && !/^\(예시\)/.test(last.store) ? last.store : '', date: NDT.dayKey(NDT.now()) }); $('.ss-ft').textContent = '새 조사 카드'; $('.ss-save').textContent = '카드 저장'; }
  function lists(){
    var u = function(f){ return S.recs.map(function(r){ return r[f]; }).filter(function(v, i, a){ return v && a.indexOf(v) === i; }).slice(0, 100); };
    root.querySelector('#ss-stores-' + dl).innerHTML = u('store').map(function(v){ return '<option value="' + NDT.esc(v) + '">'; }).join('');
    root.querySelector('#ss-items-' + dl).innerHTML = u('item').map(function(v){ return '<option value="' + NDT.esc(v) + '">'; }).join('');
  }
  function card(r){
    var p = money(r.price);
    return '<li class="ss-card" data-id="' + r.id + '">' + (r.photo ? '<img class="ss-img" alt="' + NDT.esc(r.item || '매장 사진') + '" src="' + r.photo + '">' : '') +
      '<div class="ss-cb"><b>' + NDT.esc(S.view === 'store' ? (r.item || '(상품 없음)') : (r.store || '(매장 없음)')) + '</b>' +
      '<span class="ss-price">' + (isFinite(p) ? NDT.won(p) + '원' : NDT.esc(r.price || '가격 없음')) + '</span>' +
      '<span class="ss-meta">' + [r.date ? NDT.esc(/^\d{4}-\d{2}-\d{2}$/.test(r.date) ? NDT.dateKo(r.date) : r.date) : '', r.pos ? '진열 ' + NDT.esc(r.pos) : '', r.promo ? '<em>행사 ' + NDT.esc(r.promo) + '</em>' : ''].filter(Boolean).join(' · ') + '</span>' +
      (r.memo ? '<span class="ss-memo">' + NDT.esc(r.memo) + '</span>' : '') + '</div>' +
      '<div class="ss-act ndt-noprint"><button type="button" class="ndt-btn sm ss-ed">고치기</button><button type="button" class="ndt-btn sm ghost ss-del" aria-label="이 카드 지우기">✕</button></div></li>';
  }
  function groups(){
    var q = key(S.q), f = S.view, rows = S.recs.filter(function(r){ return !q || key([r.store, r.item, r.memo, r.promo, r.pos].join(' ')).indexOf(q) >= 0; }), m = Object.create(null), out = [];
    rows.forEach(function(r){ var g = r[f === 'store' ? 'store' : 'item'] || '(빈 칸)', k = key(g); if (!m[k]){ m[k] = { n: g, rows: [] }; out.push(m[k]); } m[k].rows.push(r); });
    out.forEach(function(g){ g.rows.sort(function(a, b){ return String(b.date).localeCompare(String(a.date)) || String(a[f === 'store' ? 'item' : 'store']).localeCompare(String(b[f === 'store' ? 'item' : 'store']), 'ko'); });
      var ps = g.rows.map(function(r){ return money(r.price); }).filter(function(v){ return v > 0; }); g.ps = ps; });
    out.sort(function(a, b){ return a.n.localeCompare(b.n, 'ko'); });
    return { list: out, n: rows.length };
  }
  function priceLine(g){ if (!g.ps.length) return ''; var lo = Math.min.apply(null, g.ps), hi = Math.max.apply(null, g.ps), avg = g.ps.reduce(function(a, b){ return a + b; }, 0) / g.ps.length; return g.ps.length > 1 ? '최저 ' + NDT.won(lo) + ' · 최고 ' + NDT.won(hi) + ' · 평균 ' + NDT.won(avg) + '원' : NDT.won(lo) + '원'; }
  function paint(){
    root.querySelectorAll('.ss-view [data-v]').forEach(function(b){ var on = b.dataset.v === S.view; b.classList.toggle('pri', on); b.setAttribute('aria-pressed', on); });
    if ($('.ss-q').value !== S.q) $('.ss-q').value = S.q;
    var G = groups();
    $('.ss-list').innerHTML = !S.recs.length ? '<p class="ss-empty">아직 카드가 없어요. 위에서 첫 조사 카드를 저장해 보세요.</p>' : !G.n ? '<p class="ss-empty">「' + NDT.esc(S.q) + '」이 든 카드가 없어요.</p>' :
      '<p class="ss-sum">' + (S.view === 'store' ? '매장 ' : '상품 ') + G.list.length + '곳 · 카드 ' + G.n + '장' + (S.q ? ' (찾기 중)' : '') + '</p>' + G.list.map(function(g){
        return '<section class="ss-g"><h4>' + NDT.esc(g.n) + ' <small>' + g.rows.length + '장' + (S.view === 'item' && priceLine(g) ? ' · ' + priceLine(g) : '') + '</small></h4><ul>' + g.rows.map(card).join('') + '</ul></section>';
      }).join('');
    $('.ss-csv').disabled = $('.ss-print').disabled = $('.ss-copy').disabled = !S.recs.length;
    lists();
  }
  function summary(){
    var keep = S.view; S.view = 'item'; var G = groups(); S.view = keep;
    var L = ['[매장 조사] 카드 ' + S.recs.length + '장 · 매장 ' + S.recs.map(function(r){ return key(r.store); }).filter(function(v, i, a){ return a.indexOf(v) === i; }).length + '곳'];
    G.list.forEach(function(g){ L.push('■ ' + g.n + (priceLine(g) ? ' — ' + priceLine(g) : '')); g.rows.forEach(function(r){ L.push('  · ' + [r.store, r.price ? (isFinite(money(r.price)) ? NDT.won(money(r.price)) + '원' : r.price) : '', r.pos, r.promo ? '행사 ' + r.promo : '', r.memo].filter(Boolean).join(' / ')); }); });
    return L.join('\n');
  }

  $('.ss-file').addEventListener('change', function(){
    var f = this.files && this.files[0], inp = this; if (!f) return;
    if (!/^image\//.test(f.type)){ $('.ss-msg').textContent = '사진 파일만 붙일 수 있어요.'; inp.value = ''; return; }
    var rd = new FileReader();
    rd.onload = function(){
      var img = new Image();
      img.onload = function(){
        var sc = Math.min(1, PX / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        try { setPhoto(c.toDataURL('image/jpeg', 0.6)); $('.ss-msg').textContent = '사진을 작게 줄여 붙였어요. 「카드 저장」을 눌러 주세요.'; } catch(e){ $('.ss-msg').textContent = '이 사진은 붙일 수 없어요.'; }
        inp.value = '';
      };
      img.onerror = function(){ $('.ss-msg').textContent = '사진을 읽지 못했어요.'; inp.value = ''; };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  });
  $('.ss-pdel').addEventListener('click', function(){ setPhoto(''); });
  $('.ss-save').addEventListener('click', function(){
    var o = form(), msg = $('.ss-msg');
    if (!o.store || !o.item){ msg.textContent = '매장과 상품은 꼭 적어 주세요.'; (o.store ? root.querySelector('[data-f="item"]') : root.querySelector('[data-f="store"]')).focus(); return; }
    if (!edit && S.recs.length >= MAXR){ msg.textContent = '카드는 ' + MAXR + '장까지예요. 엑셀로 받아 두고 몇 장 지워 주세요.'; return; }
    o.photo = photo;
    if (edit){ var i = S.recs.findIndex(function(r){ return r.id === edit; }); if (i >= 0){ o.id = edit; S.recs[i] = o; } }
    else { o.id = NDT.uid(); S.recs.push(o); }
    var was = edit; save(); paint(); resetForm(); msg.textContent = was ? '고쳤어요.' : '저장했어요 · 같은 매장으로 다음 상품을 적으세요.'; NDT.say(msg.textContent);
    root.querySelector('[data-f="item"]').focus();
  });
  $('.ss-reset').addEventListener('click', function(){ resetForm(); $('.ss-msg').textContent = ''; });
  $('.ss-list').addEventListener('click', function(e){
    var li = e.target.closest('.ss-card'); if (!li) return; var id = li.dataset.id, r = S.recs.filter(function(x){ return x.id === id; })[0]; if (!r) return;
    if (e.target.closest('.ss-ed')){ edit = id; setForm(r); $('.ss-ft').textContent = '카드 고치기'; $('.ss-save').textContent = '고친 내용 저장'; $('.ss-msg').textContent = ''; root.querySelector('[data-f="item"]').focus(); }
    var d = e.target.closest('.ss-del'); if (d) NDT.confirm2(d, '지우기', function(){ S.recs = S.recs.filter(function(x){ return x.id !== id; }); if (edit === id) resetForm(); save(); paint(); });
  });
  $('.ss-view').addEventListener('click', function(e){ var b = e.target.closest('[data-v]'); if (!b) return; S.view = b.dataset.v; paint(); save(); });
  $('.ss-q').addEventListener('input', function(){ S.q = this.value.slice(0, 30); paint(); save(); });
  $('.ss-impa').addEventListener('click', function(){
    var rows = NDT.parseTable($('.ss-imptext').value), msg = $('.ss-impmsg');
    if (rows.length && /(매장|상품|가격|날짜)/.test(rows[0].join('')) && isNaN(money(rows[0][3]))) rows = rows.slice(1);
    var room = MAXR - S.recs.length, add = rows.filter(function(r){ return (r[0] || '').trim() || (r[2] || '').trim(); }).slice(0, room).map(function(r){ var o = { id: NDT.uid(), photo: '' }; K.forEach(function(k, i){ o[k[0]] = String(r[i] == null ? '' : r[i]).trim().slice(0, k[2]); }); o.date = day(o.date); return o; });
    if (!add.length){ msg.textContent = room ? '더할 줄이 없어요.' : '카드는 ' + MAXR + '장까지예요.'; return; }
    S.recs = S.recs.concat(add); save(); paint(); $('.ss-imptext').value = ''; msg.textContent = add.length + '장을 더했어요.';
  });
  $('.ss-csv').addEventListener('click', function(){
    var rows = [['매장', '날짜', '상품', '가격', '진열 위치', '행사', '메모', '사진']];
    S.recs.slice().sort(function(a, b){ return a.store.localeCompare(b.store, 'ko') || String(a.date).localeCompare(String(b.date)); }).forEach(function(r){ rows.push([r.store, r.date, r.item, isFinite(money(r.price)) ? money(r.price) : r.price, r.pos, r.promo, r.memo, r.photo ? '있음' : '']); });
    NDT.csv('매장조사_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0, 2, 5] });
  });
  $('.ss-print').addEventListener('click', function(){ NDT.print(root, '매장 조사 · ' + (S.view === 'store' ? '매장별' : '상품별')); });
  $('.ss-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.ss-fbw') }); });
  $('.ss-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; resetForm(); save(); paint(); }); });
  store.onChange(function(){ S = load(); paint(); });

  resetForm(); paint(); save();
});
