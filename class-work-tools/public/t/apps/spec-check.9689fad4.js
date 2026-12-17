/* 규격 기준 대조기 — 실제로 쓰는 최소 기능판
   항목마다 기준값(최소 · 최대 · 단위)을 넣고, 엑셀에서 검사 결과(첫 줄 = 시료 · 항목 이름들)를 붙여 넣으면 기준 밖 칸만 빨갛게(▲ 최대 넘음 · ▼ 최소 못 미침)
   항목 이름은 띄어쓰기·괄호 단위를 무시하고 맞춤 · 「항목 · 값」 세로 표도 읽음 · 기준값과 같은 값은 안쪽(이상·이하)으로 볼지 고르기 · 기준 없는 항목·숫자 아닌 칸은 따로 표시
   기준 밖 목록 복사 · 엑셀(CSV) · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 적합·부적합 판정은 하지 않음 — 「기준 밖 · 확인 필요」까지만. 기준값은 사용자가 넣은 값만 씀 */
NDT.register('spec-check', function(root, NDT){
  var store = NDT.store('spec-check');
  var MAXC = 40, MAXT = 100000, SHOW = 500;
  function num(s){ s = String(s == null ? '' : s).replace(/[,\s]/g, '').replace(/%$/, ''); if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function key(s){ return String(s || '').replace(/[(\[（].*$/, '').replace(/\s+/g, '').toLowerCase(); }
  function f(x){ return isFinite(x) ? String(Math.round(x * 1e6) / 1e6) : ''; }
  function sample(){
    return { incl: true, crit: [['수분', '', '40', '%'], ['pH', '3.8', '4.6', ''], ['당도', '55', '65', 'Brix'], ['염도', '', '2.5', '%']].map(function(r){ return { n: r[0], lo: r[1], hi: r[2], u: r[3] }; }),
      res: ['시료\t수분(%)\tpH\t당도(Brix)\t염도(%)\t색', '(예시) L-1201\t38.2\t4.1\t60.5\t1.9\t양호', '(예시) L-1202\t41.0\t4.0\t58.0\t2.1\t양호', '(예시) L-1203\t39.5\t3.7\t62.0\t2.5\t양호', '(예시) L-1204\t36.8\t4.4\t66.2\t2.0\t약간 진함'].join('\n') };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.crit)) return sample();
    return { incl: s.incl !== false, crit: s.crit.slice(0, MAXC).map(function(c){ return { n: clean(c && c.n, 30), lo: clean(c && c.lo, 15), hi: clean(c && c.hi, 15), u: clean(c && c.u, 10) }; }), res: String(s.res || '').slice(0, MAXT) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.sc-note').textContent = saveOk ? '넣은 기준과 결과는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  root.innerHTML =
    '<section class="sc-cb"><h4>① 기준값 <small>(우리 회사 규격서 값을 넣으세요 · 한쪽만 있으면 비워 둬도 돼요)</small></h4>' +
      '<div class="sc-ch" aria-hidden="true"><span>항목</span><span>최소</span><span>최대</span><span>단위</span><span></span></div><div class="sc-crit"></div>' +
      '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn sm sc-add">＋ 항목 더하기</button><label class="sc-ck"><input type="checkbox" data-k="incl"> 기준값과 같으면 안쪽(이상·이하)</label></div></section>' +
    '<label class="sc-f ndt-noprint"><span class="ndt-k">② 검사 결과 — 엑셀에서 첫 줄(시료 · 항목 이름)까지 복사해 붙여 넣기</span><textarea class="ndt-in sc-ta" data-k="res" rows="6" spellcheck="false"></textarea></label>' +
    '<p class="sc-sum" aria-live="polite"></p>' +
    '<div class="sc-tw"><table class="sc-t"><thead></thead><tbody></tbody></table></div>' +
    '<p class="sc-leg">▲ 최대 넘음 · ▼ 최소 못 미침 · <span class="sc-lg-n">회색 = 기준 없음</span> · <span class="sc-lg-q">주황 = 숫자가 아님</span></p>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri sc-copy">기준 밖 목록 복사</button><button type="button" class="ndt-btn sc-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn sc-print">인쇄</button><button type="button" class="ndt-btn ghost sc-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sc-law ndt-noprint">빨간 칸은 「기준 밖 · 확인 필요」 표시예요. 적합·부적합 판정과 재검사 여부는 담당자가 정해요. 예시의 기준값은 가상의 값이에요.</p>' +
    '<p class="ndt-muted sc-note ndt-noprint"></p><div class="sc-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function paintCrit(){
    $('.sc-crit').innerHTML = S.crit.map(function(c, i){
      var bl = c.lo !== '' && !isFinite(num(c.lo)), bh = c.hi !== '' && !isFinite(num(c.hi)), rev = isFinite(num(c.lo)) && isFinite(num(c.hi)) && num(c.lo) > num(c.hi);
      return '<div class="sc-cr" data-i="' + i + '"><input class="ndt-in" data-c="n" maxlength="30" value="' + NDT.esc(c.n) + '" placeholder="항목 이름" aria-label="' + (i + 1) + '번 항목 이름">' +
        '<input class="ndt-in sc-n' + (bl || rev ? ' sc-bad' : '') + '" data-c="lo" inputmode="decimal" maxlength="15" value="' + NDT.esc(c.lo) + '" placeholder="없음" aria-label="' + (i + 1) + '번 최소">' +
        '<input class="ndt-in sc-n' + (bh || rev ? ' sc-bad' : '') + '" data-c="hi" inputmode="decimal" maxlength="15" value="' + NDT.esc(c.hi) + '" placeholder="없음" aria-label="' + (i + 1) + '번 최대">' +
        '<input class="ndt-in" data-c="u" maxlength="10" value="' + NDT.esc(c.u) + '" placeholder="%" aria-label="' + (i + 1) + '번 단위">' +
        '<button type="button" class="ndt-btn sm ghost sc-del ndt-noprint" aria-label="' + (i + 1) + '번 항목 지우기">✕</button></div>';
    }).join('') || '<p class="sc-none">기준 항목이 없어요. 「＋ 항목 더하기」를 누르세요.</p>';
  }
  function critMap(){
    var m = {}; S.crit.forEach(function(c){ var k = key(c.n); if (!k) return; var lo = num(c.lo), hi = num(c.hi); if (!isFinite(lo) && !isFinite(hi)) return; m[k] = { n: c.n, lo: lo, hi: hi, u: c.u }; }); return m;
  }
  function rangeTxt(c){ return isFinite(c.lo) && isFinite(c.hi) ? f(c.lo) + '~' + f(c.hi) : isFinite(c.lo) ? f(c.lo) + (S.incl ? ' 이상' : ' 초과') : f(c.hi) + (S.incl ? ' 이하' : ' 미만'); }
  function judge(v, c){
    if (!c) return 'none'; var x = num(v); if (!isFinite(x)) return String(v == null ? '' : v).trim() === '' ? 'empty' : 'nan';
    if (isFinite(c.hi) && (S.incl ? x > c.hi : x >= c.hi)) return 'hi';
    if (isFinite(c.lo) && (S.incl ? x < c.lo : x <= c.lo)) return 'lo';
    return 'ok';
  }
  function calc(){
    var T = NDT.parseTable(S.res), R = { ok: false }, CM = critMap();
    if (T.length < 2){ R.msg = '검사 결과를 첫 줄(시료 · 항목 이름)과 함께 붙여 넣어 주세요.'; return R; }
    var head = T[0].map(function(h, i){ return clean(h, 30) || '칸 ' + (i + 1); });
    var hi = head.map(key), iItem = hi.indexOf('항목') >= 0 ? hi.indexOf('항목') : hi.indexOf('검사항목'), iVal = -1;
    hi.forEach(function(h, i){ if (iVal < 0 && /^(값|결과|결과값|측정값|검사값|측정|value)$/.test(h)) iVal = i; });
    var samples = [], cols = [];
    if (iItem >= 0 && iVal >= 0){   // 세로 표: (시료) · 항목 · 값
      var iS = hi.findIndex(function(h, i){ return i !== iItem && i !== iVal && /시료|샘플|로트|lot|제품|번호/.test(h); }), by = {}, order = [];
      T.slice(1).forEach(function(r){ var s = iS >= 0 ? clean(r[iS], 40) || '(이름 없음)' : '결과', it = clean(r[iItem], 30); if (!it) return; if (!by[s]){ by[s] = {}; order.push(s); } if (cols.indexOf(it) < 0) cols.push(it); by[s][it] = r[iVal]; });
      samples = order.map(function(s){ return { s: s, v: cols.map(function(c){ return by[s][c]; }) }; });
    } else {
      cols = head.slice(1);
      samples = T.slice(1).map(function(r, i){ return { s: clean(r[0], 40) || (i + 1) + '번째', v: cols.map(function(_, j){ return r[j + 1]; }) }; });
    }
    var crit = cols.map(function(c){ return CM[key(c)] || null; }), out = [], nNan = 0;
    samples.forEach(function(sm){ sm.j = sm.v.map(function(v, j){ var r = judge(v, crit[j]); if (r === 'hi' || r === 'lo') out.push({ s: sm.s, c: cols[j], v: clean(v, 20), r: r, cr: crit[j] }); if (r === 'nan') nNan++; return r; }); sm.bad = sm.j.filter(function(r){ return r === 'hi' || r === 'lo'; }).length; });
    var noCrit = cols.filter(function(c, j){ return !crit[j]; }), unused = S.crit.filter(function(c){ var k = key(c.n); return k && CM[k] && cols.map(key).indexOf(k) < 0; }).map(function(c){ return c.n; });
    return { ok: true, cols: cols, crit: crit, samples: samples, out: out, nNan: nNan, noCrit: noCrit, unused: unused };
  }
  function paint(full){
    if (full){ paintCrit(); $('[data-k="res"]').value = S.res; }
    $('[data-k="incl"]').checked = S.incl;
    var R = calc(), th = root.querySelector('.sc-t thead'), tb = root.querySelector('.sc-t tbody');
    if (!R.ok){ $('.sc-sum').textContent = R.msg; th.innerHTML = ''; tb.innerHTML = ''; }
    else {
      var badS = R.samples.filter(function(s){ return s.bad; }).length;
      $('.sc-sum').innerHTML = '시료 <b>' + R.samples.length + '</b>개 · 항목 ' + R.cols.length + '개 · ' + (R.out.length ? '<span class="sc-x">기준 밖 <b>' + R.out.length + '</b>칸(시료 ' + badS + '개) — 확인 필요</span>' : '<span class="sc-ok">기준 밖 칸 없음</span>') +
        (R.noCrit.length ? '<br><span class="sc-g">기준 없는 항목: ' + R.noCrit.map(NDT.esc).join(', ') + '</span>' : '') + (R.nNan ? '<br><span class="sc-q">숫자가 아닌 칸 ' + R.nNan + '개(주황) — 확인 필요</span>' : '') +
        (R.unused.length ? '<br><span class="sc-g">결과표에 없는 기준 항목: ' + R.unused.map(NDT.esc).join(', ') + '</span>' : '');
      th.innerHTML = '<tr><th>시료</th>' + R.cols.map(function(c, j){ var cr = R.crit[j]; return '<th class="sc-r' + (cr ? '' : ' sc-nc') + '">' + NDT.esc(c) + '<small>' + (cr ? '기준 ' + NDT.esc(rangeTxt(cr)) + (cr.u ? ' ' + NDT.esc(cr.u) : '') : '기준 없음') + '</small></th>'; }).join('') + '<th class="sc-r">기준 밖</th></tr>';
      tb.innerHTML = R.samples.slice(0, SHOW).map(function(sm){
        return '<tr' + (sm.bad ? ' class="sc-br"' : '') + '><td class="sc-b">' + NDT.esc(sm.s) + '</td>' + sm.v.map(function(v, j){ var r = sm.j[j]; return '<td class="sc-r sc-' + r + '">' + (r === 'hi' ? '▲ ' : r === 'lo' ? '▼ ' : '') + NDT.esc(v == null ? '' : v) + '</td>'; }).join('') + '<td class="sc-r">' + (sm.bad ? '<b class="sc-x">' + sm.bad + '</b>' : '0') + '</td></tr>';
      }).join('') + (R.samples.length > SHOW ? '<tr><td colspan="' + (R.cols.length + 2) + '">앞 ' + SHOW + '개만 보여요(CSV에는 모두)</td></tr>' : '');
    }
    $('.sc-copy').disabled = !(R.ok && R.out.length); $('.sc-csv').disabled = !R.ok; $('.sc-print').disabled = !R.ok;
  }
  function text(){
    var R = calc(), L = ['[규격 기준 대조] 기준 밖 ' + R.out.length + '칸 — 확인 필요 (' + NDT.dateKo(NDT.dayKey()) + ')'];
    R.out.forEach(function(o){ L.push('- ' + o.s + ' · ' + o.c + ' ' + o.v + (o.r === 'hi' ? ' ▲' : ' ▼') + ' (기준 ' + rangeTxt(o.cr) + (o.cr.u ? ' ' + o.cr.u : '') + ')'); });
    return L.join('\n');
  }
  root.addEventListener('input', function(e){
    var t = e.target;
    if (t.dataset.k === 'res'){ S.res = t.value.slice(0, MAXT); paint(); save(); return; }
    var c = t.dataset.c; if (!c) return; var i = +t.closest('.sc-cr').dataset.i;
    S.crit[i][c] = clean(t.value, c === 'n' ? 30 : c === 'u' ? 10 : 15);
    var cr = S.crit[i], row = t.closest('.sc-cr'), rev = isFinite(num(cr.lo)) && isFinite(num(cr.hi)) && num(cr.lo) > num(cr.hi);
    row.querySelector('[data-c="lo"]').classList.toggle('sc-bad', (cr.lo !== '' && !isFinite(num(cr.lo))) || rev); row.querySelector('[data-c="hi"]').classList.toggle('sc-bad', (cr.hi !== '' && !isFinite(num(cr.hi))) || rev);
    paint(); save();
  });
  root.addEventListener('change', function(e){ if (e.target.dataset.k === 'incl'){ S.incl = e.target.checked; paint(); save(); } });
  $('.sc-crit').addEventListener('click', function(e){ var b = e.target.closest('.sc-del'); if (!b) return; S.crit.splice(+b.closest('.sc-cr').dataset.i, 1); paint(true); save(); NDT.say('기준 항목을 지웠어요'); });
  $('.sc-add').addEventListener('click', function(){ if (S.crit.length >= MAXC) return; S.crit.push({ n: '', lo: '', hi: '', u: '' }); paint(true); save(); var ins = root.querySelectorAll('.sc-cr [data-c="n"]'); ins[ins.length - 1].focus(); });
  $('.sc-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.sc-fbw') }); });
  $('.sc-csv').addEventListener('click', function(){
    var R = calc(); if (!R.ok) return;
    var rows = [['시료'].concat(R.cols.map(function(c, j){ return c + (R.crit[j] ? ' [기준 ' + rangeTxt(R.crit[j]) + ']' : ' [기준 없음]'); })).concat(['기준 밖 칸 수', '기준 밖 항목'])];
    R.samples.forEach(function(sm){ rows.push([sm.s].concat(sm.v.map(function(v, j){ var r = sm.j[j]; return (v == null ? '' : v) + (r === 'hi' ? ' ▲' : r === 'lo' ? ' ▼' : ''); })).concat([sm.bad, R.cols.filter(function(c, j){ return sm.j[j] === 'hi' || sm.j[j] === 'lo'; }).join(' · ')])); });
    NDT.csv('규격대조_' + NDT.dayKey() + '.csv', rows, { text: [0] });
  });
  $('.sc-print').addEventListener('click', function(){ NDT.print(root, '규격 기준 대조 · ' + NDT.dateKo(NDT.dayKey())); });
  $('.sc-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(true); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(true); });
  paint(true); save();
});
