/* 거래처 방문 준비 카드 — 실제로 쓰는 최소 기능판
   거래처 · 날짜 · 시각 · 만날 사람 · 지난 이야기 · 약속한 것(줄마다) · 이번에 확인할 것(줄마다) · 가져갈 것
   → 방문 카드 미리 보기: 약속·확인 줄을 눌러 「확인함」 표시 · 방문까지 남은 날 · 카드 여러 장 저장·골라 보기
   크게 보기(휴대폰 전체 화면) · 인쇄 · 글로 복사 · 새 카드 · 카드 지우기(두 번 확인) · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('visit-prep', function(root, NDT){
  var store = NDT.store('visit-prep');
  var MAXC = 30, F = [['co', 40], ['who', 40], ['past', 600], ['pr', 600], ['ck', 600], ['br', 120]];
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  function norm(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function lines(t){ return String(t || '').split('\n').map(function(l){ return l.replace(/^\s*(?:[-•·*▪○]|\d{1,2}[.)])\s*/, '').trim(); }).filter(Boolean); }
  function blank(){ return { id: NDT.uid(), co: '', d: NDT.addDays(today(), 1), tm: '', who: '', past: '', pr: '', ck: '', br: '', done: {} }; }
  function sample(){
    var a = blank(), b = blank();
    a.co = '(예시) 바른식자재'; a.tm = '10:00'; a.who = '구매팀 과장';
    a.past = '지난달 방문 때 단가 3% 인하를 요청받았고, 회사에서 검토 중이라고 답함. 겨울 신메뉴 소스에 관심을 보임.';
    a.pr = '단가 검토 결과 알려 드리기\n신메뉴 소스 샘플 2종 가져가기'; a.ck = '다음 달 예상 발주량\n지금 쓰는 다른 회사 소스 단가\n결제일을 바꿀 수 있는지'; a.br = '샘플 2종 · 견적서 · 카탈로그';
    b.co = '(예시) 소담치킨 본사'; b.tm = '15:00'; b.who = '메뉴개발팀';
    b.past = '매운 양념 소스 3차 샘플로 맛 확정. 단가와 첫 주문 시기는 아직 정하지 않음.';
    b.pr = '확정된 맛 그대로 생산 가능한지 확인해 드리기'; b.ck = '목표 단가\n첫 주문 수량과 시기\n포장 단위(2kg·5kg)'; b.br = '견적서 · 제품 규격서';
    return { cards: [a, b], cur: a.id, ex: 1 };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.cards) || !s.cards.length) return sample();
    var cards = s.cards.filter(function(c){ return c && typeof c === 'object'; }).slice(0, MAXC).map(function(c){
      var o = blank(); o.id = /^[a-z0-9]{4,24}$/.test(String(c.id)) ? String(c.id) : NDT.uid();
      F.forEach(function(f){ o[f[0]] = String(c[f[0]] == null ? '' : c[f[0]]).slice(0, f[1]); });
      o.d = okDate(c.d) ? c.d : ''; o.tm = /^\d{2}:\d{2}$/.test(c.tm || '') ? c.tm : '';
      o.done = c.done && typeof c.done === 'object' ? c.done : {}; return o;
    });
    if (!cards.length) return sample();
    return { cards: cards, cur: cards.some(function(c){ return c.id === s.cur; }) ? s.cur : cards[0].id, ex: s.ex ? 1 : 0 };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.vp-note').textContent = saveOk ? '쓴 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 복사·인쇄해 두세요.'; }
  function card(){ return S.cards.filter(function(c){ return c.id === S.cur; })[0] || S.cards[0]; }
  function when(c){
    if (!c.d) return '날짜 미정';
    var n = NDT.diffDays(today(), c.d), rel = n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : n > 0 ? n + '일 뒤' : (-n) + '일 지남';
    return NDT.dateKo(c.d, true) + (c.tm ? ' ' + NDT.clockKo(new Date(2000, 0, 1, +c.tm.slice(0, 2), +c.tm.slice(3, 5)).getTime()) : '') + ' · ' + rel;
  }
  function label(c){ return (c.d ? NDT.dateKo(c.d) : '날짜 미정') + (c.tm ? ' ' + c.tm : '') + ' · ' + (c.co.trim() || '(거래처 이름 없음)'); }

  root.innerHTML =
    '<div class="vp-bar ndt-noprint">' +
      '<label class="vp-pick"><span class="ndt-k">카드</span><select class="ndt-in vp-sel" aria-label="방문 카드 고르기"></select></label>' +
      '<button type="button" class="ndt-btn sm vp-new">+ 새 카드</button><button type="button" class="ndt-btn sm ghost vp-del">이 카드 지우기</button>' +
    '</div>' +
    '<div class="vp-form ndt-noprint">' +
      '<label class="vp-f vp-w"><span class="ndt-k">거래처</span><input class="ndt-in" data-k="co" maxlength="40" placeholder="예: 바른식자재"></label>' +
      '<label class="vp-f"><span class="ndt-k">방문 날짜</span><input class="ndt-in" type="date" data-k="d"></label>' +
      '<label class="vp-f"><span class="ndt-k">시각</span><input class="ndt-in" type="time" data-k="tm"></label>' +
      '<label class="vp-f vp-w"><span class="ndt-k">만날 사람</span><input class="ndt-in" data-k="who" maxlength="40" placeholder="예: 구매팀 과장"></label>' +
      '<label class="vp-f vp-w"><span class="ndt-k">지난 이야기</span><textarea class="ndt-in" data-k="past" rows="3" maxlength="600" placeholder="지난번에 나눈 이야기·요청받은 것"></textarea></label>' +
      '<label class="vp-f vp-w"><span class="ndt-k">약속한 것 <small>(줄마다 하나)</small></span><textarea class="ndt-in" data-k="pr" rows="3" maxlength="600" placeholder="예: 단가 검토 결과 알려 드리기"></textarea></label>' +
      '<label class="vp-f vp-w"><span class="ndt-k">이번에 확인할 것 <small>(줄마다 하나)</small></span><textarea class="ndt-in" data-k="ck" rows="3" maxlength="600" placeholder="예: 다음 달 예상 발주량"></textarea></label>' +
      '<label class="vp-f vp-w"><span class="ndt-k">가져갈 것</span><input class="ndt-in" data-k="br" maxlength="120" placeholder="예: 샘플 · 견적서 · 카탈로그"></label>' +
    '</div>' +
    '<article class="vp-card" aria-label="방문 카드"></article>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri vp-big">크게 보기</button>' +
      '<button type="button" class="ndt-btn vp-copy">글로 복사</button>' +
      '<button type="button" class="ndt-btn vp-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost vp-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted vp-note ndt-noprint"></p><div class="vp-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('.vp-form [data-k]'));

  function fill(){ var c = card(); inputs.forEach(function(i){ i.value = c[i.dataset.k] || ''; }); }
  function listHtml(c, key, arr){
    if (!arr.length) return '<p class="vp-dim">적은 것이 없어요.</p>';
    return '<ul class="vp-list">' + arr.map(function(t){ var on = !!c.done[key + ':' + norm(t)]; return '<li><button type="button" class="vp-item' + (on ? ' vp-on' : '') + '" role="checkbox" aria-checked="' + on + '" data-l="' + key + '" data-t="' + NDT.esc(t) + '"><span class="vp-box" aria-hidden="true">' + (on ? '✓' : '') + '</span><span>' + NDT.esc(t) + '</span></button></li>'; }).join('') + '</ul>';
  }
  function paint(){
    var c = card(), pr = lines(c.pr), ck = lines(c.ck);
    $('.vp-sel').innerHTML = S.cards.slice().sort(function(a, b){ return (a.d || '9') + a.tm < (b.d || '9') + b.tm ? -1 : 1; }).map(function(x){ return '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + NDT.esc(label(x)) + '</option>'; }).join('');
    var all = pr.concat(ck), dn = pr.filter(function(t){ return c.done['pr:' + norm(t)]; }).length + ck.filter(function(t){ return c.done['ck:' + norm(t)]; }).length;
    var late = c.d && NDT.diffDays(today(), c.d) < 0;
    $('.vp-card').innerHTML =
      '<header class="vp-h"><h3>' + NDT.esc(c.co.trim() || '(거래처 이름 없음)') + '</h3><p class="vp-when' + (late ? ' vp-late' : '') + '">' + NDT.esc(when(c)) + (c.who.trim() ? ' · ' + NDT.esc(c.who) : '') + '</p>' +
        (all.length ? '<p class="vp-prog" aria-live="polite">확인 ' + dn + ' / ' + all.length + '</p>' : '') + '</header>' +
      '<section><h4>지난 이야기</h4>' + (c.past.trim() ? '<p class="vp-past">' + NDT.esc(c.past).replace(/\n/g, '<br>') + '</p>' : '<p class="vp-dim">적은 것이 없어요.</p>') + '</section>' +
      '<section><h4>약속한 것</h4>' + listHtml(c, 'pr', pr) + '</section>' +
      '<section><h4>이번에 확인할 것</h4>' + listHtml(c, 'ck', ck) + '</section>' +
      (c.br.trim() ? '<section><h4>가져갈 것</h4><p class="vp-bring">' + NDT.esc(c.br) + '</p></section>' : '');
    $('.vp-del').disabled = false;
  }
  function text(){
    var c = card(), L = ['[방문 준비] ' + (c.co.trim() || '(거래처)') + ' — ' + when(c) + (c.who.trim() ? ' · ' + c.who : '')];
    if (c.past.trim()) L.push('', '■ 지난 이야기', c.past.trim());
    var pr = lines(c.pr), ck = lines(c.ck);
    if (pr.length){ L.push('', '■ 약속한 것'); pr.forEach(function(t){ L.push((c.done['pr:' + norm(t)] ? '☑ ' : '☐ ') + t); }); }
    if (ck.length){ L.push('', '■ 이번에 확인할 것'); ck.forEach(function(t){ L.push((c.done['ck:' + norm(t)] ? '☑ ' : '☐ ') + t); }); }
    if (c.br.trim()) L.push('', '■ 가져갈 것: ' + c.br.trim());
    return L.join('\n');
  }

  inputs.forEach(function(i){
    i.addEventListener(i.type === 'date' || i.type === 'time' ? 'change' : 'input', function(){
      var c = card(), k = i.dataset.k, v = i.value;
      if (k === 'd' && v && !okDate(v)) return;
      if (k === 'tm' && v && !/^\d{2}:\d{2}$/.test(v)) return;
      c[k] = v; S.ex = 0; paint(); save();
    });
  });
  $('.vp-card').addEventListener('click', function(e){
    var b = e.target.closest('.vp-item'); if (!b) return;
    var c = card(), k = b.dataset.l + ':' + norm(b.dataset.t);
    if (c.done[k]) delete c.done[k]; else c.done[k] = 1;
    paint(); save();
    var again = root.querySelector('.vp-item[data-l="' + b.dataset.l + '"][data-t="' + b.dataset.t.replace(/"/g, '\\"') + '"]'); if (again) again.focus();
  });
  $('.vp-sel').addEventListener('change', function(){ S.cur = this.value; fill(); paint(); save(); });
  $('.vp-new').addEventListener('click', function(){
    if (S.cards.length >= MAXC){ NDT.say('카드는 ' + MAXC + '장까지예요'); return; }
    var c = blank(); S.cards.push(c); S.cur = c.id; S.ex = 0; fill(); paint(); save(); root.querySelector('[data-k="co"]').focus();
  });
  $('.vp-del').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더', function(){
      S.cards = S.cards.filter(function(c){ return c.id !== S.cur; });
      if (!S.cards.length) S.cards.push(blank());
      S.cur = S.cards[0].id; fill(); paint(); save(); NDT.say('카드를 지웠어요');
    });
  });
  $('.vp-big').addEventListener('click', function(){ var b = this; NDT.big(root, function(on){ b.textContent = on ? '작게 보기' : '크게 보기'; }); });
  $('.vp-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.vp-fbw') }); });
  $('.vp-print').addEventListener('click', function(){ NDT.print($('.vp-card'), '방문 준비 · ' + (card().co.trim() || '거래처'), { heading: false }); });
  $('.vp-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; fill(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paint(); });
  NDT.onNewDay(function(){ paint(); });

  fill(); paint(); save();
});
