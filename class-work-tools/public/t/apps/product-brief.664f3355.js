/* 신상품 기획서 한 장 — 실제로 쓰는 최소 기능판
   상품명 · 작성자 · 날짜 · 타깃 · 고객 필요 · 콘셉트 · 규격 · 목표 판매가·원가(→ 원가율 · 개당 이익 · 마진율) · 채널 · 출시 시기 · 차별점 · 근거 · 확인할 것
   경쟁 상품 표(줄 더하기·지우기·엑셀 붙여넣기 · 경쟁 평균가와 내 목표가 비교) · 빈 칸 알림 · 글로 복사 · 한 장 인쇄 · 내 브라우저 저장 */
NDT.register('product-brief', function(root, NDT){
  var store = NDT.store('product-brief');
  var MAXC = 15;
  var F = [
    ['name', '상품명(가칭)', 'in', 40, '예: 저당 비빔 고추장'], ['writer', '작성자', 'in', 20, '이름·부서'], ['date', '작성일', 'date', 10, ''],
    ['concept', '콘셉트 한 줄', 'in', 60, '한 문장으로'], ['spec', '규격(용량·포장·보관)', 'in', 80, '예: 300g 튜브 · 냉장'], ['channel', '판매 채널', 'in', 60, '예: 온라인몰 · 대형마트'],
    ['launch', '출시 목표 시기', 'in', 30, '예: 2027년 3월'], ['price', '목표 판매가(원)', 'num', 12, ''], ['cost', '목표 원가(원)', 'num', 12, ''],
    ['target', '타깃 — 누가 사나요?', 'ta', 300, '나이·상황·구매 장소'], ['need', '고객 불편·필요 — 왜 사나요?', 'ta', 300, '지금 무엇이 불편한지'],
    ['diff', '차별점(경쟁 상품과 다른 점)', 'ta', 400, '한 줄에 하나씩'], ['basis', '근거(조사·자료·숫자 출처)', 'ta', 400, '어디서 본 자료인지 함께'],
    ['risk', '확인할 것·걱정되는 점', 'ta', 300, '결정 전에 확인할 것']
  ];
  var CC = [['n', '상품', 40], ['co', '회사', 20], ['sp', '규격', 20], ['p', '가격(원)', 12], ['note', '특징', 60]];
  function sample(){
    return { f: { name: '(예시) 저당 비빔 고추장', writer: '(예시) 상품기획팀', date: NDT.dayKey(NDT.now()), target: '(예시) 당을 줄이려는 30~40대 · 집에서 비빔밥·비빔면을 자주 해 먹는 1~2인 가구',
      need: '(예시) 일반 고추장은 달아서 덜 넣게 되고, 저당 제품은 맛이 밍밍하다는 후기가 많음', concept: '(예시) 덜 달아도 맛있는, 바로 비비는 고추장', spec: '(예시) 300g 짜는 튜브 · 냉장 보관',
      price: '6,900', cost: '2,850', channel: '(예시) 자사몰 · 온라인 종합몰', launch: '(예시) 2027년 3월',
      diff: '(예시) 바로 비빌 수 있게 묽기 조절\n(예시) 짜는 튜브로 한 번에 한 숟가락씩\n(예시) 매운맛 단계 2가지', basis: '(예시) 리뷰 낱말 분류판 결과 「달다」 불만 상위\n(예시) 단위 가격 비교표 — 100g당 1,000~1,100원대가 비어 있음', risk: '(예시) 당 함량 표시 문구는 품질 담당 확인 필요\n(예시) 튜브 포장 단가 견적 받기' },
      comp: [['(예시) 가나 비빔장', '(예시) 가나식품', '300g', '5,900', '단맛 강함'], ['(예시) 다라 저당 고추장', '(예시) 다라푸드', '400g', '8,500', '저당 · 묽기 진함'], ['(예시) 마바 초고추장', '(예시) 마바', '330g', '4,980', '새콤함 · 튜브']]
        .map(function(a){ return { id: NDT.uid(), n: a[0], co: a[1], sp: a[2], p: a[3], note: a[4] }; }) };
  }
  function load(){
    var s = store.get(null);
    if (!s || !s.f || !Array.isArray(s.comp)) return sample();
    var f = {}; F.forEach(function(d){ f[d[0]] = String(s.f[d[0]] == null ? '' : s.f[d[0]]).slice(0, d[3]); });
    return { f: f, comp: s.comp.filter(function(x){ return x && typeof x === 'object'; }).slice(0, MAXC).map(function(x){ var o = { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid() }; CC.forEach(function(c){ o[c[0]] = String(x[c[0]] == null ? '' : x[c[0]]).slice(0, c[2]); }); return o; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.pb-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 판매가와 원가는 같은 기준(둘 다 부가세 별도 또는 둘 다 포함)으로 적어 주세요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 인쇄·복사는 그대로 돼요.'; }
  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  function pct(x){ return (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function fieldHtml(d){
    var v = NDT.esc(S.f[d[0]]), ph = d[4] ? ' placeholder="' + NDT.esc(d[4]) + '"' : '', cls = 'pb-f pb-' + d[0];
    var input = d[2] === 'ta' ? '<textarea class="ndt-in" data-f="' + d[0] + '" rows="3" maxlength="' + d[3] + '"' + ph + '>' + v + '</textarea>'
      : '<input class="ndt-in" data-f="' + d[0] + '" maxlength="' + d[3] + '"' + ph + (d[2] === 'date' ? ' type="date"' : d[2] === 'num' ? ' inputmode="numeric"' : '') + ' value="' + v + '">';
    return '<label class="' + cls + '"><span class="ndt-k">' + d[1] + '</span>' + input + '</label>';
  }
  root.innerHTML =
    '<div class="pb-sheet">' +
      '<div class="pb-grid">' + F.slice(0, 9).map(fieldHtml).join('') + '<div class="pb-calc pb-full" aria-live="polite"></div>' + F.slice(9).map(fieldHtml).join('') + '</div>' +
      '<div class="pb-comp"><div class="pb-ch"><span class="pb-ct">경쟁 상품</span><span class="ndt-muted pb-avg"></span></div>' +
        '<div class="pb-tw"><table class="pb-t"><thead><tr>' + CC.map(function(c){ return '<th' + (c[0] === 'p' ? ' class="pb-r"' : '') + '>' + c[1] + '</th>'; }).join('') + '<th class="ndt-noprint"><span class="ndt-sr">지우기</span></th></tr></thead><tbody></tbody></table></div>' +
        '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm pb-add">+ 경쟁 상품 더하기</button></div>' +
        '<details class="pb-imp ndt-noprint"><summary>엑셀에서 붙여 넣기</summary><p class="ndt-muted">칸 순서: 상품 · 회사 · 규격 · 가격 · 특징. 첫 줄이 칸 이름이면 건너뛰어요.</p>' +
          '<textarea class="ndt-in pb-imptext" rows="3" wrap="off" spellcheck="false" aria-label="경쟁 상품 표 붙여넣기"></textarea>' +
          '<div class="ndt-row"><button type="button" class="ndt-btn sm pb-impa">뒤에 더하기</button><span class="pb-impmsg" aria-live="polite"></span></div></details>' +
      '</div>' +
    '</div>' +
    '<p class="pb-left ndt-noprint" aria-live="polite"></p>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri pb-print">한 장 인쇄</button>' +
      '<button type="button" class="ndt-btn pb-copy">글로 복사</button>' +
      '<button type="button" class="ndt-btn ghost pb-sample">예시로 되돌리기</button>' +
      '<button type="button" class="ndt-btn ghost pb-new">새 기획서</button></div>' +
    '<p class="ndt-muted pb-note ndt-noprint"></p><div class="pb-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var tb = $('.pb-t tbody');

  function rowHtml(x){
    return '<tr data-id="' + x.id + '">' + CC.map(function(c){ return '<td' + (c[0] === 'p' ? ' class="pb-r"' : '') + '><input class="ndt-in pb-cin pb-c' + c[0] + '" data-c="' + c[0] + '" maxlength="' + c[2] + '"' + (c[0] === 'p' ? ' inputmode="numeric"' : '') + ' value="' + NDT.esc(x[c[0]]) + '" aria-label="' + c[1] + '"></td>'; }).join('') +
      '<td class="ndt-noprint"><button type="button" class="ndt-btn sm ghost pb-del" aria-label="이 경쟁 상품 지우기">✕</button></td></tr>';
  }
  function build(){ tb.innerHTML = S.comp.length ? S.comp.map(rowHtml).join('') : '<tr class="pb-empty"><td colspan="6" class="ndt-muted">경쟁 상품을 더하면 평균 가격과 비교해 줘요.</td></tr>'; $('.pb-add').disabled = S.comp.length >= MAXC; }
  function calcInfo(){
    var p = money(S.f.price), c = money(S.f.cost), cp = S.comp.map(function(x){ return money(x.p); }).filter(function(v){ return v > 0; }), avg = cp.length ? cp.reduce(function(a, b){ return a + b; }, 0) / cp.length : NaN, L = [];
    if (p > 0 && c >= 0 && isFinite(c)){ L.push('원가율 ' + pct(c / p) + ' · 개당 이익 ' + NDT.won(p - c) + '원 · 마진율 ' + pct((p - c) / p)); if (c >= p) L.push('원가가 판매가보다 커요(확인 필요)'); }
    else if (p > 0) L.push('목표 원가를 적으면 원가율·마진율이 나와요');
    else L.push('목표 판매가와 원가를 적으면 원가율·마진율이 나와요');
    var A = '';
    if (cp.length){ A = '경쟁 ' + cp.length + '개 평균 ' + NDT.won(avg) + '원 · 최저 ' + NDT.won(Math.min.apply(null, cp)) + ' · 최고 ' + NDT.won(Math.max.apply(null, cp)) + '원'; if (p > 0) L.push('목표 판매가가 경쟁 평균보다 ' + pct(Math.abs(p - avg) / avg) + (p >= avg ? ' 높아요' : ' 낮아요') + '(규격이 다르면 단위 가격으로 다시 보세요)'); }
    return { lines: L, avg: A, bad: c >= p && p > 0 };
  }
  function out(){
    var ci = calcInfo(), calc = $('.pb-calc');
    calc.innerHTML = ci.lines.map(function(l, i){ return i ? '<span>' + NDT.esc(l) + '</span>' : '<b>' + NDT.esc(l) + '</b>'; }).join('<br>'); calc.classList.toggle('pb-bad', ci.bad);
    $('.pb-avg').textContent = ci.avg;
    var empty = F.filter(function(d){ return !String(S.f[d[0]]).trim(); }).map(function(d){ return d[1].replace(/ —.*$|\(.*\)$/g, ''); });
    $('.pb-left').textContent = empty.length ? '빈 칸 ' + empty.length + '개: ' + empty.join(' · ') + ' — 비워 둔 칸은 인쇄본에 빈 줄로 남아요.' : '모든 칸을 채웠어요.';
    $('.pb-left').classList.toggle('pb-done', !empty.length);
  }
  function text(){
    var L = ['[신상품 기획서] ' + (S.f.name || '(상품명 미정)')];
    F.slice(1).forEach(function(d){ var v = String(S.f[d[0]]).trim(); if (d[0] === 'price' || d[0] === 'cost'){ v = isFinite(money(v)) && v ? NDT.won(money(v)) + '원' : v; } L.push('■ ' + d[1] + ': ' + (v ? (v.indexOf('\n') >= 0 ? '\n' + v : v) : '(빈 칸)')); });
    L.push('■ 계산: ' + calcInfo().lines.join(' · '));
    if (S.comp.length){ L.push('■ 경쟁 상품' + ($('.pb-avg').textContent ? ' — ' + $('.pb-avg').textContent : '')); S.comp.forEach(function(x){ L.push('· ' + [x.n, x.co, x.sp, x.p ? (isFinite(money(x.p)) ? NDT.won(money(x.p)) + '원' : x.p) : '', x.note].filter(Boolean).join(' / ')); }); }
    return L.join('\n');
  }

  root.addEventListener('input', function(e){
    var t = e.target;
    if (t.dataset.f){ S.f[t.dataset.f] = t.value; out(); save(); return; }
    if (t.dataset.c){ var tr = t.closest('tr'), x = S.comp.filter(function(c){ return c.id === tr.dataset.id; })[0]; if (x){ x[t.dataset.c] = t.value; out(); save(); } }
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest('.pb-del'); if (!b) return;
    var id = b.closest('tr').dataset.id;
    NDT.confirm2(b, '지우기', function(){ S.comp = S.comp.filter(function(x){ return x.id !== id; }); build(); out(); save(); });
  });
  $('.pb-add').addEventListener('click', function(){ if (S.comp.length >= MAXC) return; var x = { id: NDT.uid(), n: '', co: '', sp: '', p: '', note: '' }; S.comp.push(x); build(); out(); save(); var i = tb.querySelector('tr[data-id="' + x.id + '"] input'); if (i) i.focus(); });
  $('.pb-impa').addEventListener('click', function(){
    var rows = NDT.parseTable($('.pb-imptext').value), msg = $('.pb-impmsg');
    if (rows.length && isNaN(money(rows[0][3])) && /(상품|제품|이름|회사|가격|규격)/.test(rows[0].join(''))) rows = rows.slice(1);
    var room = MAXC - S.comp.length, add = rows.slice(0, room).map(function(r){ var o = { id: NDT.uid() }; CC.forEach(function(c, i){ o[c[0]] = String(r[i] == null ? '' : r[i]).slice(0, c[2]); }); return o; });
    if (!add.length){ msg.textContent = room ? '붙여 넣은 줄이 없어요.' : '경쟁 상품은 ' + MAXC + '개까지예요.'; return; }
    S.comp = S.comp.concat(add); build(); out(); save(); $('.pb-imptext').value = '';
    msg.textContent = add.length + '줄을 더했어요' + (rows.length > add.length ? ' · ' + (rows.length - add.length) + '줄은 넘쳐서 뺐어요' : '') + '.';
  });
  $('.pb-print').addEventListener('click', function(){ NDT.print(root, '신상품 기획서 · ' + (S.f.name || '상품명 미정'), { fileName: '신상품기획서_' + (S.f.name || '미정').replace(/[\\\/:*?"<>|()\s]+/g, '_') }); });
  $('.pb-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.pb-fbw') }); });
  function reset(next){ S = next; store.clear(); saveOk = true; F.forEach(function(d){ root.querySelector('[data-f="' + d[0] + '"]').value = S.f[d[0]]; }); build(); out(); save(); }
  $('.pb-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ reset(sample()); }); });
  $('.pb-new').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ var f = {}; F.forEach(function(d){ f[d[0]] = ''; }); f.date = NDT.dayKey(NDT.now()); reset({ f: f, comp: [] }); }); });
  store.onChange(function(){ S = load(); F.forEach(function(d){ root.querySelector('[data-f="' + d[0] + '"]').value = S.f[d[0]]; }); build(); out(); });

  build(); out(); save();
});
