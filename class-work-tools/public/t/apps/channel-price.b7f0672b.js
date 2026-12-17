/* 유통 단계별 가격 계산기 — 실제로 쓰는 최소 기능판
   방향 ① 출고가 → 소비자가 ② 소비자가 → 출고가(거꾸로)
   단계마다 몫(%)과 셈 방법: 「판매가의 %」(수수료·마진율 — 판매가 = 매입가 ÷ (1 − %)) / 「매입가에 %를 더함」(판매가 = 매입가 × (1 + %))
   부가세 10%를 소비자가에만 붙일지 고르기 · 소비자가 끝자리 올림(①만) · 단계별 매입가·판매가·몫·소비자가 중 비중 막대
   단계 더하기·지우기(두 번 확인) · 요약 복사 · 인쇄 · 내 브라우저 저장 */
NDT.register('channel-price', function(root, NDT){
  var store = NDT.store('channel-price');
  var MAXS = 6, ROUND = [[1, '그대로(원 단위)'], [10, '10원 단위 올림'], [100, '100원 단위 올림'], [1000, '1,000원 단위 올림']];
  function sample(){ return { dir: 'f', base: '2,000', vat: true, round: 100, stages: [['도매(대리점)', '15', 'm'], ['소매(마트)', '25', 'm']].map(function(a){ return { id: NDT.uid(), n: '(예시) ' + a[0], r: a[1], t: a[2] }; }) }; }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.stages)) return sample();
    return { dir: s.dir === 'r' ? 'r' : 'f', base: String(s.base == null ? '' : s.base).slice(0, 16), vat: s.vat !== false, round: ROUND.some(function(o){ return o[0] === s.round; }) ? s.round : 1,
      stages: s.stages.filter(function(x){ return x && typeof x === 'object'; }).slice(0, MAXS).map(function(x){ return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), n: String(x.n || '').slice(0, 30), r: String(x.r == null ? '' : x.r).slice(0, 6), t: x.t === 'u' ? 'u' : 'm' }; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.cp-note').textContent = saveOk ? '넣은 값은 이 브라우저에만 저장돼요. 수수료율·마진율은 거래 계약서 숫자를 넣으세요 — 실제 정산은 계약 조건(장려금·물류비 등)에 따라 달라요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 계산은 그대로 돼요.'; }
  function money(s){ var t = String(s == null ? '' : s).replace(/[\s,₩원]/g, ''), m = /^(\d+(?:\.\d+)?)(만)?$/.exec(t); return m ? Number(m[1]) * (m[2] ? 10000 : 1) : NaN; }
  function rate(s){ var t = String(s == null ? '' : s).replace(/[\s%]/g, ''); return /^\d+(\.\d+)?$/.test(t) ? +t / 100 : NaN; }
  function pct(x){ return (Math.round(x * 1000) / 10).toFixed(1) + '%'; }
  function up(x, u){ return Math.ceil(x / u - 1e-9) * u; }

  function calc(){
    var b = money(S.base), bad = [], rows = [];
    S.stages.forEach(function(s, i){ var r = rate(s.r); if (isNaN(r) || (s.t === 'm' && r >= 1)) bad.push(i + 1); });
    if (!(b > 0) || bad.length || !S.stages.length) return { b: b, bad: bad };
    var o = { b: b, bad: bad, rows: rows };
    if (S.dir === 'f'){
      var p = b;
      S.stages.forEach(function(s){ var r = rate(s.r), sell = s.t === 'm' ? p / (1 - r) : p * (1 + r); rows.push({ s: s, buy: p, sell: sell, cut: sell - p }); p = sell; });
      o.factory = b; o.net = p; o.vatAmt = S.vat ? p * 0.1 : 0; o.consumer = p + o.vatAmt; o.rounded = up(o.consumer, S.round);
    } else {
      var c = b, n = S.vat ? c / 1.1 : c, q = n;
      for (var i = S.stages.length - 1; i >= 0; i--){ var s = S.stages[i], r = rate(s.r), buy = s.t === 'm' ? q * (1 - r) : q / (1 + r); rows.unshift({ s: s, buy: buy, sell: q, cut: q - buy }); q = buy; }
      o.consumer = c; o.rounded = c; o.net = n; o.vatAmt = c - n; o.factory = q;
    }
    return o;
  }

  root.innerHTML =
    '<div class="cp-dir ndt-noprint" role="group" aria-label="계산 방향"><button type="button" class="ndt-btn sm" data-d="f">출고가 → 소비자가</button><button type="button" class="ndt-btn sm" data-d="r">소비자가 → 출고가(거꾸로)</button></div>' +
    '<div class="cp-top">' +
      '<label class="cp-f"><span class="ndt-k cp-bl"></span><span class="cp-u"><input class="ndt-in cp-base" inputmode="numeric" maxlength="16"><em>원</em></span></label>' +
      '<label class="cp-f cp-chk"><input type="checkbox" class="cp-vat"> <span>소비자가에 부가세 10% 붙이기<small>(단계 사이 값은 부가세 별도)</small></span></label>' +
      '<label class="cp-f cp-rf"><span class="ndt-k">소비자가 끝자리</span><select class="ndt-in cp-round">' + ROUND.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '</div>' +
    '<div class="cp-stages"><p class="ndt-k cp-sh">유통 단계(공장에서 가까운 순서)</p><ol class="cp-list"></ol>' +
      '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm cp-add">+ 단계 더하기</button><span class="ndt-muted cp-hint">「판매가의 %」 = 수수료율·마진율 · 「매입가에 더함」 = 원가에 얹는 비율</span></div></div>' +
    '<div class="cp-out" aria-live="polite"></div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri cp-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn cp-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost cp-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted cp-note ndt-noprint"></p><div class="cp-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function stageHtml(s, i){
    return '<li class="cp-st" data-id="' + s.id + '"><span class="cp-no">' + (i + 1) + '</span>' +
      '<input class="ndt-in cp-sn" maxlength="30" value="' + NDT.esc(s.n) + '" placeholder="예: 도매·온라인몰" aria-label="단계 이름">' +
      '<span class="cp-u cp-ru"><input class="ndt-in cp-sr" inputmode="decimal" maxlength="6" value="' + NDT.esc(s.r) + '" aria-label="몫 %"><em>%</em></span>' +
      '<select class="ndt-in cp-stt" aria-label="셈 방법"><option value="m"' + (s.t === 'm' ? ' selected' : '') + '>판매가의 %</option><option value="u"' + (s.t === 'u' ? ' selected' : '') + '>매입가에 더함</option></select>' +
      '<button type="button" class="ndt-btn sm ghost cp-del ndt-noprint" aria-label="이 단계 지우기">✕</button></li>';
  }
  function build(){
    root.querySelectorAll('.cp-dir [data-d]').forEach(function(b){ var on = b.dataset.d === S.dir; b.classList.toggle('pri', on); b.setAttribute('aria-pressed', on); });
    $('.cp-bl').textContent = S.dir === 'f' ? '공장 출고가(부가세 별도)' : '소비자가' + (S.vat ? '(부가세 포함)' : '');
    $('.cp-base').value = S.base; $('.cp-vat').checked = S.vat; $('.cp-round').value = String(S.round);
    $('.cp-rf').hidden = S.dir !== 'f';
    $('.cp-list').innerHTML = S.stages.map(stageHtml).join('');
    $('.cp-add').disabled = S.stages.length >= MAXS;
    out();
  }
  function w(n){ return NDT.won(Math.round(n * 1e6) / 1e6) + '원'; }   // 3,300 ÷ 1.1 같은 소수점 끝 오차 정리
  function out(){
    var o = calc(), box = $('.cp-out');
    root.querySelectorAll('.cp-st').forEach(function(li, i){ li.classList.toggle('cp-bad', o.bad.indexOf(i + 1) >= 0); });
    var none = !o.rows; $('.cp-copy').disabled = $('.cp-print').disabled = none;
    if (none){ box.innerHTML = '<p class="cp-empty">' + (!(o.b > 0) ? (S.dir === 'f' ? '출고가' : '소비자가') + '를 넣으면 계산돼요.' : !S.stages.length ? '유통 단계를 하나 이상 더해 주세요.' : o.bad.join('·') + '번 단계의 %를 확인해 주세요(「판매가의 %」는 100 미만).') + '</p>'; return; }
    var C = o.consumer, seg = [['공장 출고가', o.factory, 'fa']].concat(o.rows.map(function(r, i){ return [r.s.n || (i + 1) + '단계', r.cut, 's' + (i % 4)]; })).concat(S.vat ? [['부가세', o.vatAmt, 'v']] : []);
    var lead = S.dir === 'f'
      ? '소비자가 <b>' + w(o.rounded) + '</b>' + (o.rounded !== Math.round(C) ? ' <small>(계산값 ' + w(C) + ' → 끝자리 올림)</small>' : '')
      : '공장 출고가 <b>' + w(o.factory) + '</b> <small>(부가세 별도)</small>';
    box.innerHTML = '<p class="cp-lead">' + lead + '<br><span>소비자가 중 공장 몫 ' + pct(o.factory / C) + ' · 유통 몫 ' + pct((o.net - o.factory) / C) + (S.vat ? ' · 부가세 ' + pct(o.vatAmt / C) : '') + '</span></p>' +
      '<div class="cp-stack" aria-hidden="true">' + seg.map(function(x){ return '<i class="cp-' + x[2] + '" style="width:' + (x[1] / C * 100).toFixed(2) + '%"></i>'; }).join('') + '</div>' +
      '<ul class="cp-leg">' + seg.map(function(x){ return '<li><i class="cp-' + x[2] + '"></i>' + NDT.esc(x[0]) + ' ' + w(x[1]) + ' (' + pct(x[1] / C) + ')</li>'; }).join('') + '</ul>' +
      '<div class="cp-tw"><table class="cp-t"><thead><tr><th>단계</th><th class="cp-r">사는 값</th><th class="cp-r">파는 값</th><th class="cp-r">이 단계 몫</th><th class="cp-r">파는 값 대비</th></tr></thead><tbody>' +
      o.rows.map(function(r, i){ return '<tr><td>' + (i + 1) + '. ' + NDT.esc(r.s.n || '(이름 없음)') + '<small>' + r.s.r + '% · ' + (r.s.t === 'm' ? '판매가의 %' : '매입가에 더함') + '</small></td><td class="cp-r">' + w(r.buy) + '</td><td class="cp-r">' + w(r.sell) + '</td><td class="cp-r">' + w(r.cut) + '</td><td class="cp-r">' + pct(r.cut / r.sell) + '</td></tr>'; }).join('') +
      (S.vat ? '<tr class="cp-vr"><td>부가세 10%</td><td class="cp-r">' + w(o.net) + '</td><td class="cp-r">' + w(C) + '</td><td class="cp-r">' + w(o.vatAmt) + '</td><td class="cp-r"></td></tr>' : '') + '</tbody></table></div>' +
      (S.dir === 'f' && o.rounded !== Math.round(C) ? '<p class="ndt-muted cp-why">끝자리를 올려 더해진 ' + w(o.rounded - C) + '을 어느 단계가 가져가는지는 계약에 따라 달라요(확인 필요).</p>' : '') +
      (S.dir === 'r' ? '<p class="ndt-muted cp-why">원 단위 아래는 버리지 않고 그대로 보여 줘요. 실제 출고가는 회사 규칙대로 맞추세요.</p>' : '');
  }
  function summary(){
    var o = calc(); if (!o.rows) return '';
    var L = ['[유통 단계별 가격] ' + (S.dir === 'f' ? '출고가 → 소비자가' : '소비자가 → 출고가')];
    L.push('공장 출고가 ' + w(o.factory) + '(부가세 별도)');
    o.rows.forEach(function(r, i){ L.push((i + 1) + '. ' + (r.s.n || '단계') + ' ' + r.s.r + '%(' + (r.s.t === 'm' ? '판매가의 %' : '매입가에 더함') + '): ' + w(r.buy) + ' → ' + w(r.sell) + ' · 몫 ' + w(r.cut)); });
    if (S.vat) L.push('부가세 10%: ' + w(o.vatAmt));
    L.push('소비자가 ' + w(o.consumer) + (S.dir === 'f' && o.rounded !== Math.round(o.consumer) ? ' → 끝자리 올림 ' + w(o.rounded) : ''));
    L.push('소비자가 중 공장 몫 ' + pct(o.factory / o.consumer));
    return L.join('\n');
  }

  root.addEventListener('input', function(e){
    var t = e.target, li = t.closest('.cp-st');
    if (t.classList.contains('cp-base')) S.base = t.value;
    else if (li){ var s = S.stages.filter(function(x){ return x.id === li.dataset.id; })[0]; if (!s) return; if (t.classList.contains('cp-sn')) s.n = t.value; else if (t.classList.contains('cp-sr')) s.r = t.value.replace(/[^\d.]/g, '').slice(0, 6); }
    else return;
    out(); save();
  });
  root.addEventListener('change', function(e){
    var t = e.target, li = t.closest('.cp-st');
    if (t.classList.contains('cp-vat')){ S.vat = t.checked; build(); save(); }
    else if (t.classList.contains('cp-round')){ S.round = +t.value || 1; out(); save(); }
    else if (li && t.classList.contains('cp-stt')){ var s = S.stages.filter(function(x){ return x.id === li.dataset.id; })[0]; if (s){ s.t = t.value === 'u' ? 'u' : 'm'; out(); save(); } }
  });
  root.addEventListener('click', function(e){
    var d = e.target.closest('.cp-dir [data-d]');
    if (d && d.dataset.d !== S.dir){
      var o = calc();
      if (o.rows) S.base = String(Math.round(d.dataset.d === 'r' ? o.rounded : o.factory));   // 방향을 바꾸면 지금 결과를 새 출발값으로
      S.dir = d.dataset.d; build(); save(); return;
    }
    var x = e.target.closest('.cp-del');
    if (x){ var id = x.closest('.cp-st').dataset.id; NDT.confirm2(x, '지우기', function(){ S.stages = S.stages.filter(function(s){ return s.id !== id; }); build(); save(); }); }
  });
  $('.cp-add').addEventListener('click', function(){ if (S.stages.length >= MAXS) return; var s = { id: NDT.uid(), n: '', r: '', t: 'm' }; S.stages.push(s); build(); save(); var i = root.querySelector('.cp-st[data-id="' + s.id + '"] .cp-sn'); if (i) i.focus(); });
  $('.cp-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.cp-fbw') }); });
  $('.cp-print').addEventListener('click', function(){ NDT.print(root, '유통 단계별 가격'); });
  $('.cp-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; build(); save(); }); });
  store.onChange(function(){ S = load(); build(); });

  build(); save();
});
