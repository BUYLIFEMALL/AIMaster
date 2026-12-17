/* 시식 평가 집계표 — 실제로 쓰는 최소 기능판
   엑셀에서 「평가자 · 시료 · 항목 점수들(맛·향·식감·전체…)」 표를 붙여 넣으면 시료 × 항목별 평균 · 표준편차 · 응답 수 + 항목마다 시료 비교 막대
   점수 칸·시료 칸은 저절로 찾음(시료 칸은 바꿀 수 있음) · 척도(5·7·9·10·100점) 밖 점수와 글자는 빼고 몇 칸 뺐는지 알림 · 같은 평가자가 같은 시료를 두 번이면 알림
   결과 복사 · 엑셀(CSV) · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 어느 시료를 고를지는 사람이 판단 — 「가장 높음」 표시만, 통계적으로 차이가 있는지는 판정하지 않음 */
NDT.register('tasting-score', function(root, NDT){
  var store = NDT.store('tasting-score');
  var MAXT = 60000, MAXI = 12;
  function num(s){ s = String(s == null ? '' : s).replace(/[,\s]/g, '').replace(/점$/, ''); if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function f(x, d){ if (!isFinite(x)) return '—'; var p = Math.pow(10, d); return (Math.round(x * p) / p).toFixed(d); }
  function sample(){
    var A = [[7,6,7,7],[8,7,7,8],[6,6,6,6],[7,6,8,7],[7,7,7,7],[8,7,7,8]], B = [[6,7,6,6],[5,7,6,6],[6,8,5,6],[7,7,6,7],[5,6,6,5],[6,7,7,6]], C = [[8,6,7,8],[7,6,8,7],[8,7,7,8],[8,6,7,8],[7,6,8,7],[9,5,8,8]];
    var L = ['평가자\t시료\t맛\t향\t식감\t전체'];
    for (var i = 0; i < 6; i++){ [['(예시) A 기존', A], ['(예시) B 저당', B], ['(예시) C 저염', C]].forEach(function(s){ L.push('평가자' + (i + 1) + '\t' + s[0] + '\t' + s[1][i].join('\t')); }); }
    return { title: '(예시) 양념 소스 3종 시식 평가', max: 9, sc: -1, table: L.join('\n') };
  }
  function load(){
    var s = store.get(null); if (!s || typeof s.table !== 'string') return sample();
    return { title: clean(s.title, 60), max: [5, 7, 9, 10, 100].indexOf(+s.max) >= 0 ? +s.max : 9, sc: Math.round(Number(s.sc)) >= -1 ? Math.round(Number(s.sc)) : -1, table: String(s.table).slice(0, MAXT) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.ts-note').textContent = saveOk ? '넣은 점수는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  root.innerHTML =
    '<div class="ts-top">' +
      '<label class="ts-f ts-ti"><span class="ndt-k">평가 이름</span><input class="ndt-in" data-k="title" maxlength="60" placeholder="예: 소스 3종 시식"></label>' +
      '<label class="ts-f"><span class="ndt-k">점수 척도</span><select class="ndt-in" data-k="max"><option value="5">5점</option><option value="7">7점</option><option value="9">9점</option><option value="10">10점</option><option value="100">100점</option></select></label>' +
      '<label class="ts-f"><span class="ndt-k">시료 칸</span><select class="ndt-in" data-k="sc"></select></label>' +
    '</div>' +
    '<label class="ts-f ndt-noprint"><span class="ndt-k">점수표 — 엑셀에서 첫 줄(칸 이름)까지 복사해 붙여 넣기 · 한 줄 = 평가자 한 명의 시료 하나</span><textarea class="ndt-in ts-ta" data-k="table" rows="6" spellcheck="false"></textarea></label>' +
    '<p class="ts-msg" aria-live="polite"></p>' +
    '<div class="ts-tw"><table class="ts-t"><thead></thead><tbody></tbody></table></div>' +
    '<div class="ts-bars"></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri ts-copy">결과 복사</button><button type="button" class="ndt-btn ts-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn ts-print">인쇄</button><button type="button" class="ndt-btn ghost ts-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ts-law ndt-noprint">「가장 높음」은 평균이 가장 큰 시료 표시일 뿐이에요. 차이가 의미 있는지, 어느 시료로 갈지는 사람이 판단해요. 표준편차가 크면 평가가 갈렸다는 뜻이에요.</p>' +
    '<p class="ndt-muted ts-note ndt-noprint"></p><div class="ts-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function calc(){
    var T = NDT.parseTable(S.table), R = { ok: false };
    if (T.length < 2){ R.msg = '점수표를 첫 줄(칸 이름)과 함께 붙여 넣어 주세요.'; return R; }
    var head = T[0].map(function(h, i){ return clean(h, 30) || ('칸 ' + (i + 1)); }), body = T.slice(1), nc = head.length;
    var numCols = [], txtCols = [];
    for (var j = 0; j < nc; j++){
      var filled = body.filter(function(r){ return r[j] != null && String(r[j]).trim() !== ''; }), nn = filled.filter(function(r){ return isFinite(num(r[j])); }).length;
      // 시료 번호(371 같은 세 자리 코드)·평가자 번호처럼 숫자만 든 이름 칸은 칸 이름으로 알아보고 점수 칸에서 뺌
      var idCol = /^(시료|샘플|제품|시안|품목|sample|평가자|이름|패널|성명|panel|번호|코드|no\.?|id|code)(번호|코드|이름|명|no\.?|id|code)?$/i.test(head[j].replace(/[(\[（].*$/, '').replace(/\s+/g, ''));
      if (!idCol && filled.length && nn / filled.length >= 0.6 && !isFinite(num(head[j]))) numCols.push(j); else txtCols.push(j);
    }
    if (!numCols.length){ R.msg = '점수 칸(숫자 칸)을 못 찾았어요. 첫 줄은 칸 이름, 그 아래는 점수여야 해요.'; return R; }
    if (!txtCols.length){ R.msg = '시료 이름 칸을 못 찾았어요. 시료(샘플) 이름 칸을 함께 복사해 주세요.'; return R; }
    var sc = txtCols.indexOf(S.sc) >= 0 ? S.sc : -1;
    if (sc < 0){
      var named = txtCols.filter(function(j){ return /시료|샘플|제품|시안|품목|sample/i.test(head[j]); })[0];
      if (named != null) sc = named;
      else { var best = null, bd = 1e9; txtCols.forEach(function(j){ var d = {}; body.forEach(function(r){ d[clean(r[j], 40)] = 1; }); var k = Object.keys(d).length; if (k >= 2 && k < bd){ bd = k; best = j; } }); sc = best != null ? best : txtCols[0]; }
    }
    var pc = txtCols.filter(function(j){ return j !== sc && /평가자|이름|패널|성명|panel/i.test(head[j]); })[0];
    if (pc == null) pc = txtCols.filter(function(j){ return j !== sc; })[0];
    var items = numCols.slice(0, MAXI), smp = [], by = {}, skip = 0, dup = 0, seen = {};
    body.forEach(function(r){
      var s = clean(r[sc], 40); if (!s) return;
      if (!by[s]){ by[s] = items.map(function(){ return []; }); smp.push(s); }
      if (pc != null){ var key = clean(r[pc], 40) + '\u0001' + s; if (clean(r[pc], 40)){ if (seen[key]) dup++; seen[key] = 1; } }
      items.forEach(function(j, k){
        var raw = r[j] == null ? '' : String(r[j]).trim(); if (raw === '') return;
        var v = num(raw); if (!isFinite(v) || v < 0 || v > S.max){ skip++; return; }
        by[s][k].push(v);
      });
    });
    var stat = smp.map(function(s){ return { s: s, v: items.map(function(_, k){ var a = by[s][k], n = a.length, m = n ? a.reduce(function(x, y){ return x + y; }, 0) / n : NaN; var sd = n > 1 ? Math.sqrt(a.reduce(function(x, y){ return x + (y - m) * (y - m); }, 0) / (n - 1)) : NaN; return { n: n, m: m, sd: sd }; }) }; });
    var top = items.map(function(_, k){ var mx = -1; stat.forEach(function(r){ if (r.v[k].m > mx) mx = r.v[k].m; }); return mx; });
    R = { ok: true, head: head, items: items.map(function(j){ return head[j]; }), stat: stat, top: top, sc: sc, pc: pc, txtCols: txtCols, skip: skip, dup: dup, rows: body.length, more: numCols.length - items.length };
    var m = ['시료 <b>' + stat.length + '</b>개 · 항목 <b>' + items.length + '</b>개(' + R.items.map(NDT.esc).join(' · ') + ') · 줄 ' + body.length + '개 · 시료 칸 「' + NDT.esc(head[sc]) + '」' + (pc != null ? ' · 평가자 칸 「' + NDT.esc(head[pc]) + '」' : '')];
    if (skip) m.push('<span class="ts-x">' + S.max + '점 척도 밖이거나 숫자가 아닌 칸 ' + skip + '개는 뺐어요 — 확인 필요</span>');
    if (dup) m.push('<span class="ts-x">같은 평가자가 같은 시료를 두 번 넘게 적은 줄 ' + dup + '개 — 확인 필요</span>');
    if (R.more > 0) m.push('점수 칸이 많아 앞 ' + MAXI + '개만 셌어요');
    R.msg = m.join('<br>');
    return R;
  }
  function paint(full){
    if (full) $('[data-k="table"]').value = S.table;
    if ($('[data-k="title"]') !== document.activeElement) $('[data-k="title"]').value = S.title;
    $('[data-k="max"]').value = String(S.max);
    var R = calc(), sel = $('[data-k="sc"]');
    sel.innerHTML = '<option value="-1">저절로 찾기</option>' + (R.ok ? R.txtCols.map(function(j){ return '<option value="' + j + '">' + NDT.esc(R.head[j]) + '</option>'; }).join('') : '');
    sel.value = String(R.ok && R.txtCols.indexOf(S.sc) >= 0 ? S.sc : -1);
    $('.ts-msg').innerHTML = R.msg || '';
    var th = root.querySelector('.ts-t thead'), tb = root.querySelector('.ts-t tbody'), bars = $('.ts-bars');
    if (!R.ok){ th.innerHTML = ''; tb.innerHTML = ''; bars.innerHTML = ''; }
    else {
      th.innerHTML = '<tr><th>시료</th>' + R.items.map(function(i){ return '<th class="ts-r">' + NDT.esc(i) + '<small>평균 ± 표준편차</small></th>'; }).join('') + '<th class="ts-r">응답 수</th></tr>';
      tb.innerHTML = R.stat.map(function(r){
        return '<tr><td class="ts-b">' + NDT.esc(r.s) + '</td>' + r.v.map(function(v, k){ var t = isFinite(v.m) && Math.abs(v.m - R.top[k]) < 1e-9 && R.stat.length > 1; return '<td class="ts-r' + (t ? ' ts-hi' : '') + '">' + (t ? '<span class="ts-star" title="가장 높음">▲</span>' : '') + f(v.m, 2) + '<small>± ' + f(v.sd, 2) + '</small></td>'; }).join('') +
          '<td class="ts-r">' + Math.max.apply(null, r.v.map(function(v){ return v.n; })) + '명</td></tr>';
      }).join('');
      bars.innerHTML = R.items.map(function(it, k){
        return '<figure class="ts-bg"><figcaption>' + NDT.esc(it) + '</figcaption>' + R.stat.map(function(r){ var v = r.v[k], w = isFinite(v.m) ? Math.max(0, Math.min(100, v.m / S.max * 100)) : 0, t = isFinite(v.m) && Math.abs(v.m - R.top[k]) < 1e-9 && R.stat.length > 1;
          return '<div class="ts-br"><span class="ts-bn">' + NDT.esc(r.s) + '</span><span class="ts-bt"><i style="width:' + w.toFixed(1) + '%"' + (t ? ' class="ts-bi"' : '') + '></i></span><b>' + f(v.m, 2) + '</b></div>'; }).join('') + '</figure>';
      }).join('');
    }
    $('.ts-copy').disabled = !R.ok; $('.ts-csv').disabled = !R.ok; $('.ts-print').disabled = !R.ok;
  }
  function text(){
    var R = calc(); if (!R.ok) return '';
    var L = ['[시식 평가 집계] ' + (S.title || '평가') + ' · ' + S.max + '점 척도 · 평균(표준편차)'];
    R.stat.forEach(function(r){ L.push('- ' + r.s + ': ' + R.items.map(function(it, k){ var v = r.v[k]; return it + ' ' + f(v.m, 2) + '(' + f(v.sd, 2) + ')' + (Math.abs(v.m - R.top[k]) < 1e-9 && R.stat.length > 1 ? '▲' : ''); }).join(' · ') + ' — ' + Math.max.apply(null, r.v.map(function(v){ return v.n; })) + '명'); });
    L.push('▲ = 항목에서 평균이 가장 높은 시료(차이의 의미는 따로 판단)');
    if (R.skip) L.push('※ 척도 밖·숫자 아닌 칸 ' + R.skip + '개 뺌');
    return L.join('\n');
  }
  root.addEventListener('input', function(e){ var t = e.target, k = t.dataset.k; if (k === 'table'){ S.table = t.value.slice(0, MAXT); paint(); save(); } else if (k === 'title'){ S.title = clean(t.value, 60); save(); } });
  root.addEventListener('change', function(e){ var t = e.target, k = t.dataset.k; if (k === 'max' || k === 'sc'){ S[k] = +t.value; paint(); save(); } });
  $('.ts-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.ts-fbw') }); });
  $('.ts-csv').addEventListener('click', function(){
    var R = calc(); if (!R.ok) return;
    var head = ['시료']; R.items.forEach(function(it){ head.push(it + ' 평균', it + ' 표준편차', it + ' 응답 수'); });
    var rows = [head];
    R.stat.forEach(function(r){ var row = [r.s]; r.v.forEach(function(v){ row.push(isFinite(v.m) ? Math.round(v.m * 100) / 100 : '', isFinite(v.sd) ? Math.round(v.sd * 100) / 100 : '', v.n); }); rows.push(row); });
    NDT.csv('시식평가집계_' + (S.title || '평가').replace(/[\\\/:*?"<>|()]/g, '').trim() + '_' + NDT.dayKey() + '.csv', rows, { text: [0] });
  });
  $('.ts-print').addEventListener('click', function(){ NDT.print(root, '시식 평가 집계 · ' + (S.title || '평가')); });
  $('.ts-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(true); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(true); });
  paint(true); save();
});
