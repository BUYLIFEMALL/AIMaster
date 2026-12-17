/* 고객 요청 개발 의뢰서 — 실제로 쓰는 최소 기능판
   미팅 메모 칸(고객사·제품·맛·규격·목표 단가·수량·납기·참고 제품·꼭 지킬 조건·미정 사항) → 옆에 의뢰서 한 장 미리 보기
   필수 칸이 비면 「확인 필요」 + 맨 위 확인할 것 목록 · 납기까지 남은 날 · 목표 단가 × 수량 = 예상 거래 금액
   글로 복사 · 인쇄(의뢰서만) · 새 의뢰서(두 번 눌러 확인) · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 조건(알레르기·인증 등)의 기준 내용은 도구가 정하지 않음 — 사용자가 적은 그대로 옮김 */
NDT.register('dev-request', function(root, NDT){
  var store = NDT.store('dev-request');
  // [키, 이름, 종류, 필수, 안내 글, 최대 글자]
  var F = [
    ['co', '고객사', 'text', 1, '예: 소담 프랜차이즈 본사', 40],
    ['cp', '고객 담당자', 'text', 0, '예: 메뉴개발팀 과장', 40],
    ['rd', '요청일', 'date', 0, '', 10],
    ['me', '우리 담당', 'text', 0, '예: 영업1팀 김영업', 40],
    ['to', '받는 부서', 'text', 0, '예: 연구소 소스개발팀', 40],
    ['kind', '제품 종류·용도', 'text', 1, '예: 치킨 매장용 매운 양념 소스', 60],
    ['taste', '원하는 맛·특징', 'area', 1, '예: 청양고추 매운맛, 단맛은 지금보다 낮게', 400],
    ['spec', '규격(중량·포장 단위)', 'text', 1, '예: 2kg 파우치 · 한 박스 6개', 80],
    ['price', '목표 단가', 'money', 1, '예: 8,500', 20],
    ['qty', '예상 수량', 'money', 1, '예: 3,000', 20],
    ['due', '희망 납기', 'date', 1, '', 10],
    ['ref', '참고 제품', 'text', 0, '예: 지금 쓰는 다른 회사 제품 이름', 120],
    ['must', '꼭 지킬 조건', 'area', 0, '예: 알레르기 표시 대상 원료 여부 알려 주기, 냉장 보관 — 고객이 말한 그대로', 400],
    ['open', '아직 정해지지 않은 것', 'area', 0, '예: 출시 지역, 첫 주문 시기', 300]
  ];
  var VAT = ['부가세 별도', '부가세 포함', '모름'], PER = ['한 달', '한 번 주문', '일 년'];
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  function blank(keep){ var o = { vat: VAT[0], unit: '개', per: PER[0] }; F.forEach(function(f){ o[f[0]] = ''; }); o.rd = today(); if (keep){ o.me = keep.me || ''; o.to = keep.to || ''; } return o; }
  function sample(){
    var o = blank();
    o.co = '(예시) 소담 프랜차이즈 본사'; o.cp = '(예시) 메뉴개발팀 담당자'; o.me = '(예시) 영업1팀 김영업'; o.to = '(예시) 연구소 소스개발팀';
    o.kind = '치킨 매장용 매운 양념 소스'; o.taste = '청양고추 매운맛을 지금 제품보다 한 단계 세게, 단맛은 낮게, 마늘 향은 강하게. 식어도 양념이 흐르지 않게.';
    o.spec = '2kg 파우치 · 한 박스 6개'; o.price = '8,500'; o.qty = ''; o.unit = '개'; o.per = '한 달'; o.due = NDT.addDays(today(), 45);
    o.ref = '고객이 지금 쓰는 다른 회사 매운 소스(사진 받음)'; o.must = '알레르기 표시 대상 원료가 들어가는지 알려 주기(고객 요청) · 냉장 보관'; o.open = '출시 지역(전국·수도권), 첫 주문 시기';
    o.ex = 1; return o;
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || typeof s.co !== 'string') return sample();
    var o = blank();
    F.forEach(function(f){ var v = String(s[f[0]] == null ? '' : s[f[0]]).slice(0, f[5]); o[f[0]] = f[2] === 'date' ? (okDate(v) ? v : '') : v; });
    o.vat = VAT.indexOf(s.vat) >= 0 ? s.vat : VAT[0]; o.per = PER.indexOf(s.per) >= 0 ? s.per : PER[0]; o.unit = String(s.unit || '개').slice(0, 6); o.ex = s.ex ? 1 : 0;
    return o;
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.dr-note').textContent = saveOk ? '쓴 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 복사·인쇄해 두세요.'; }
  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''), m = /^(\d+(?:\.\d+)?)(만)?$/.exec(t); return m ? Number(m[1]) * (m[2] ? 10000 : 1) : NaN; }
  function no(){ var d = (S.rd || today()).replace(/-/g, '').slice(2); var c = S.co.replace(/^\(예시\)\s*/, '').replace(/\s+/g, '').slice(0, 10); return d + (c ? '-' + c : ''); }
  function missing(){ return F.filter(function(f){ return f[3] && !String(S[f[0]]).trim(); }).map(function(f){ return f[1]; }); }
  function dueText(){
    if (!S.due) return '';
    var n = NDT.diffDays(today(), S.due);
    return n < 0 ? '날짜 지남(' + (-n) + '일 전)' : n === 0 ? '오늘' : n + '일 남음';
  }
  function amount(){ var p = money(S.price), q = money(S.qty); return isFinite(p) && isFinite(q) && p > 0 && q > 0 ? p * q : null; }
  function val(f){
    var k = f[0], v = String(S[k]).trim();
    if (!v) return null;
    if (k === 'rd' || k === 'due') return (v.slice(0, 4) !== today().slice(0, 4) ? v.slice(0, 4) + '년 ' : '') + NDT.dateKo(v, true) + (k === 'due' ? ' · ' + dueText() : '');
    if (k === 'price') return (isFinite(money(v)) ? NDT.won(money(v)) + '원' : v) + ' (' + S.vat + ')';
    if (k === 'qty') return (isFinite(money(v)) ? NDT.won(money(v)) : v) + S.unit + ' / ' + S.per;
    return v;
  }

  // ── 화면 ──
  function fieldHtml(f){
    var k = f[0], id = 'dr-' + k, req = f[3] ? ' <em class="dr-req">필수</em>' : '', inp;
    if (f[2] === 'area') inp = '<textarea class="ndt-in" data-k="' + k + '" rows="3" maxlength="' + f[5] + '" placeholder="' + NDT.esc(f[4]) + '"></textarea>';
    else if (f[2] === 'date') inp = '<input class="ndt-in" type="date" data-k="' + k + '">';
    else inp = '<input class="ndt-in" data-k="' + k + '" maxlength="' + f[5] + '" placeholder="' + NDT.esc(f[4]) + '"' + (f[2] === 'money' ? ' inputmode="decimal"' : '') + '>';
    if (k === 'price') inp = '<span class="dr-pair">' + inp + '<select class="ndt-in" data-k="vat" aria-label="부가세">' + VAT.map(function(v){ return '<option>' + v + '</option>'; }).join('') + '</select></span>';
    if (k === 'qty') inp = '<span class="dr-pair">' + inp + '<input class="ndt-in dr-unit" data-k="unit" maxlength="6" aria-label="수량 단위"><select class="ndt-in" data-k="per" aria-label="수량 기준">' + PER.map(function(v){ return '<option>' + v + '</option>'; }).join('') + '</select></span>';
    return '<label class="dr-f' + (f[2] === 'area' ? ' dr-full' : '') + '" for="' + id + '"><span class="ndt-k">' + f[1] + req + '</span>' + inp.replace('data-k="' + k + '"', 'data-k="' + k + '" id="' + id + '"') + '</label>';
  }
  root.innerHTML =
    '<div class="dr-wrap">' +
      '<div class="dr-form ndt-noprint">' + F.map(fieldHtml).join('') + '</div>' +
      '<article class="dr-doc" aria-label="개발 의뢰서 미리 보기"></article>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri dr-copy">글로 복사</button>' +
      '<button type="button" class="ndt-btn dr-print">인쇄</button>' +
      '<button type="button" class="ndt-btn dr-new">새 의뢰서</button>' +
      '<button type="button" class="ndt-btn ghost dr-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted dr-note ndt-noprint"></p><div class="dr-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('[data-k]'));

  function fill(){ inputs.forEach(function(i){ i.value = S[i.dataset.k] == null ? '' : S[i.dataset.k]; }); paintMiss(); }
  function paintMiss(){ inputs.forEach(function(i){ var f = F.filter(function(x){ return x[0] === i.dataset.k; })[0]; i.classList.toggle('dr-empty', !!(f && f[3] && !String(S[f[0]]).trim())); }); }
  function paint(){
    var miss = missing(), amt = amount(), d = $('.dr-doc');
    var rows = F.filter(function(f){ return f[0] !== 'rd' && f[0] !== 'to' && f[0] !== 'me'; }).map(function(f){
      var v = val(f), late = f[0] === 'due' && S.due && NDT.diffDays(today(), S.due) < 0;
      return '<tr><th>' + f[1] + '</th><td' + (late ? ' class="dr-late"' : '') + '>' + (v == null ? (f[3] ? '<span class="dr-need">확인 필요</span>' : '<span class="dr-dim">—</span>') : NDT.esc(v).replace(/\n/g, '<br>')) + '</td></tr>';
    }).join('');
    if (amt != null) rows += '<tr><th>예상 거래 금액</th><td>' + NDT.won(amt) + '원 <small>(목표 단가 × 예상 수량 · ' + NDT.esc(S.per) + ' · ' + NDT.esc(S.vat) + ')</small></td></tr>';
    d.innerHTML =
      '<header class="dr-dh"><h3>개발 의뢰서</h3><p>의뢰 번호 ' + NDT.esc(no()) + '</p></header>' +
      '<p class="dr-meta">받는 곳 <b>' + NDT.esc(S.to.trim() || '—') + '</b> · 보낸 사람 <b>' + NDT.esc(S.me.trim() || '—') + '</b> · 요청일 <b>' + (S.rd ? NDT.dateKo(S.rd) : '—') + '</b></p>' +
      (miss.length ? '<p class="dr-miss" aria-live="polite">확인할 것 ' + miss.length + '개 — ' + NDT.esc(miss.join(', ')) + '</p>' : '<p class="dr-ok" aria-live="polite">필수 칸이 모두 찼어요.</p>') +
      '<table class="dr-t"><tbody>' + rows + '</tbody></table>';
    paintMiss();
  }
  function text(){
    var L = ['[개발 의뢰서] ' + no(), '받는 곳: ' + (S.to.trim() || '-') + ' / 보낸 사람: ' + (S.me.trim() || '-') + ' / 요청일: ' + (S.rd ? NDT.dateKo(S.rd) : '-')];
    F.forEach(function(f){ if (f[0] === 'rd' || f[0] === 'to' || f[0] === 'me') return; var v = val(f); L.push('- ' + f[1] + ': ' + (v == null ? (f[3] ? '(확인 필요)' : '-') : v.replace(/\n+/g, ' / '))); });
    var a = amount(); if (a != null) L.push('- 예상 거래 금액: ' + NDT.won(a) + '원 (' + S.per + ')');
    var m = missing(); if (m.length) L.push('', '※ 확인 필요: ' + m.join(', '));
    return L.join('\n');
  }

  inputs.forEach(function(i){
    i.addEventListener(i.tagName === 'SELECT' || i.type === 'date' ? 'change' : 'input', function(){
      var k = i.dataset.k, v = i.value;
      if (i.type === 'date' && v && !okDate(v)) return;
      S[k] = v; S.ex = 0; paint(); save();
    });
  });
  $('.dr-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.dr-fbw') }); });
  $('.dr-print').addEventListener('click', function(){ NDT.print($('.dr-doc'), '개발 의뢰서 ' + no(), { heading: false }); });
  $('.dr-new').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 새로', function(){ S = blank(S.ex ? null : S); fill(); paint(); save(); root.querySelector('[data-k="co"]').focus(); }); });
  $('.dr-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; fill(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paint(); });

  fill(); paint(); save();
});
