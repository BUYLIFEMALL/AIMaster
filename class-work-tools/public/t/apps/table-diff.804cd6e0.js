/* 두 표 달라진 칸 찾기 — 실제로 쓰는 최소 기능판
   같은 모양의 표 두 판(전 · 후)을 엑셀에서 붙여 넣으면 바뀐 칸만 색칠(전 값은 칸 안에 작게) + 바뀐 목록 · 새 줄 · 없어진 줄 · 새 칸 · 없어진 칸
   줄 맞추기 = 열쇠 칸(코드·이름 같은 칸) 또는 줄 순서 · 칸 맞추기 = 첫 줄 칸 이름 · 「1,000」=「1000」·앞뒤 띄어쓰기 같게 보기(끌 수 있음)
   바뀐 목록 복사 · 엑셀(CSV) · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 바뀐 것이 맞는지(승인)는 사람이 판단 — 도구는 다른 곳만 찾아 줌 */
NDT.register('table-diff', function(root, NDT){
  var store = NDT.store('table-diff');
  var MAXT = 200000, SHOW = 300, MAXL = 3000;
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function sample(){
    return { head: true, key: 0, norm: true,
      a: ['원료 코드\t원료 이름\t비율(%)\t공급처', 'RM-101\t밀가루\t45\t(예시) 가나제분', 'RM-102\t설탕\t20\t(예시) 한빛당', 'RM-103\t버터\t22\t(예시) 초원유업', 'RM-104\t달걀\t12\t(예시) 새벽농장', 'RM-105\t소금\t1\t(예시) 바다염'].join('\n'),
      b: ['원료 코드\t원료 이름\t비율(%)\t공급처', 'RM-101\t밀가루\t43\t(예시) 가나제분', 'RM-102\t설탕\t18\t(예시) 한빛당', 'RM-103\t버터\t22\t(예시) 푸른유업', 'RM-104\t달걀\t12\t(예시) 새벽농장', 'RM-106\t아몬드 가루\t5\t(예시) 가나제분'].join('\n') };
  }
  function load(){
    var s = store.get(null); if (!s || typeof s.a !== 'string') return sample();
    return { head: s.head !== false, key: Math.round(Number(s.key)) >= -1 ? Math.round(Number(s.key)) : 0, norm: s.norm !== false, a: String(s.a).slice(0, MAXT), b: String(s.b || '').slice(0, MAXT) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.td-note').textContent = saveOk ? '붙여 넣은 표는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 결과를 엑셀(CSV)로 저장해 두세요.'; }
  function canon(v){
    v = String(v == null ? '' : v);
    if (!S.norm) return v;
    v = v.replace(/\s+/g, ' ').trim();
    var n = v.replace(/,/g, ''); if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(n)) return 'n:' + parseFloat(n);
    return v;
  }

  root.innerHTML =
    '<div class="td-two ndt-noprint">' +
      '<label class="td-f"><span class="ndt-k">① 전(먼저 판) 표</span><textarea class="ndt-in td-ta" data-k="a" rows="7" spellcheck="false"></textarea><span class="td-cnt" data-c="a"></span></label>' +
      '<label class="td-f"><span class="ndt-k">② 후(나중 판) 표</span><textarea class="ndt-in td-ta" data-k="b" rows="7" spellcheck="false"></textarea><span class="td-cnt" data-c="b"></span></label>' +
    '</div>' +
    '<div class="td-opt ndt-noprint">' +
      '<label class="td-ck"><input type="checkbox" data-k="head"> 첫 줄은 칸 이름</label>' +
      '<label class="td-sel"><span class="ndt-k">줄 맞추기</span><select class="ndt-in" data-k="key"></select></label>' +
      '<label class="td-ck"><input type="checkbox" data-k="norm"> 띄어쓰기·「1,000」과 「1000」은 같게</label>' +
    '</div>' +
    '<p class="td-sum" aria-live="polite"></p>' +
    '<div class="td-tw"><table class="td-t"><thead></thead><tbody></tbody></table></div>' +
    '<details class="td-ld" open><summary>바뀐 목록</summary><ol class="td-list"></ol></details>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri td-copy">바뀐 목록 복사</button><button type="button" class="ndt-btn td-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn td-print">인쇄</button><button type="button" class="ndt-btn ghost td-swap">전·후 바꾸기</button><button type="button" class="ndt-btn ghost td-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted td-note ndt-noprint"></p><div class="td-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function calc(){
    var TA = NDT.parseTable(S.a), TB = NDT.parseTable(S.b), R = { ok: false };
    if (!TA.length || !TB.length){ R.msg = '두 칸에 표를 하나씩 붙여 넣어 주세요.'; return R; }
    var wA = Math.max.apply(null, TA.map(function(r){ return r.length; })), wB = Math.max.apply(null, TB.map(function(r){ return r.length; }));
    var HA = S.head ? TA[0].map(function(h, i){ return clean(h, 40) || '칸 ' + (i + 1); }) : [], HB = S.head ? TB[0].map(function(h, i){ return clean(h, 40) || '칸 ' + (i + 1); }) : [];
    for (var i = HA.length; i < wA; i++) HA.push('칸 ' + (i + 1)); for (i = HB.length; i < wB; i++) HB.push('칸 ' + (i + 1));
    var A = S.head ? TA.slice(1) : TA, B = S.head ? TB.slice(1) : TB;
    // 칸 짝: 칸 이름이 같은 것끼리(칸 이름 없으면 순서대로)
    var mapB = HB.map(function(h, j){ if (!S.head) return j < wA ? j : -1; var k = HA.indexOf(h); return k; });
    var newCols = HB.filter(function(h, j){ return mapB[j] < 0; }), goneCols = HA.filter(function(h, k){ return mapB.indexOf(k) < 0; });
    var key = S.key >= 0 && S.key < HA.length ? S.key : -1, keyB = key >= 0 ? mapB.indexOf(key) : -1;
    if (key >= 0 && keyB < 0){ key = -1; }
    function kv(r, j, occ){ return canon(r[j]) + '\u0001' + occ; }
    var idxA = {}, occA = {}, dupKeys = 0, aRows = A.map(function(r, i){ var k = key >= 0 ? (function(){ var c = canon(r[key]); occA[c] = (occA[c] || 0) + 1; if (occA[c] === 2) dupKeys++; return kv(r, key, occA[c]); })() : 'i' + i; idxA[k] = i; return k; });
    var occB = {}, used = {}, rows = [], list = [];
    B.forEach(function(r, bi){
      var k = key >= 0 ? (function(){ var c = canon(r[keyB]); occB[c] = (occB[c] || 0) + 1; return kv(r, keyB, occB[c]); })() : 'i' + bi;
      var ai = idxA[k], label = key >= 0 ? clean(r[keyB], 40) || '(빈 열쇠)' : (bi + 1) + '번째 줄';
      if (ai == null){ rows.push({ t: 'new', r: r }); list.push({ t: 'new', at: label, c: '', from: '', to: r.map(function(x){ return clean(x, 40); }).join(' | ') }); return; }
      used[ai] = 1;
      var ra = A[ai], ch = {};
      HB.forEach(function(h, j){ var k2 = mapB[j]; if (k2 < 0) return; if (canon(ra[k2]) !== canon(r[j])){ ch[j] = ra[k2] == null ? '' : ra[k2]; list.push({ t: 'chg', at: label, c: h, from: clean(ra[k2], 80), to: clean(r[j], 80) }); } });
      rows.push({ t: Object.keys(ch).length ? 'chg' : 'same', r: r, ch: ch });
    });
    var gone = A.filter(function(r, ai){ return !used[ai]; });
    gone.forEach(function(r, gi){ list.push({ t: 'gone', at: key >= 0 ? clean(r[key], 40) || '(빈 열쇠)' : '', c: '', from: r.map(function(x){ return clean(x, 40); }).join(' | '), to: '' }); });
    R = { ok: true, HA: HA, HB: HB, rows: rows, gone: gone, list: list.slice(0, MAXL), nList: list.length, newCols: newCols, goneCols: goneCols, key: key, dupKeys: dupKeys, nA: A.length, nB: B.length,
      nChg: list.filter(function(x){ return x.t === 'chg'; }).length, nNew: rows.filter(function(x){ return x.t === 'new'; }).length, mapB: mapB };
    return R;
  }
  function paint(full){
    if (full){ $('[data-k="a"]').value = S.a; $('[data-k="b"]').value = S.b; }
    $('[data-k="head"]').checked = S.head; $('[data-k="norm"]').checked = S.norm;
    var R = calc(), ks = $('[data-k="key"]'), HA = R.ok ? R.HA : [];
    ks.innerHTML = '<option value="-1">줄 순서대로</option>' + HA.map(function(h, i){ return '<option value="' + i + '">열쇠 칸: ' + NDT.esc(h) + '</option>'; }).join('');
    ks.value = String(R.ok ? R.key : -1);
    $('[data-c="a"]').textContent = R.ok ? R.nA + '줄 · 칸 ' + R.HA.length + '개' : '';
    $('[data-c="b"]').textContent = R.ok ? R.nB + '줄 · 칸 ' + R.HB.length + '개' : '';
    var th = root.querySelector('.td-t thead'), tb = root.querySelector('.td-t tbody');
    if (!R.ok){ $('.td-sum').textContent = R.msg; th.innerHTML = ''; tb.innerHTML = ''; $('.td-list').innerHTML = ''; }
    else {
      var none = !R.nChg && !R.nNew && !R.gone.length && !R.newCols.length && !R.goneCols.length;
      $('.td-sum').innerHTML = none ? '<span class="td-ok">두 표가 같아요 ✓</span>' :
        '바뀐 칸 <b class="td-cy">' + R.nChg + '</b> · 새 줄 <b class="td-cg">' + R.nNew + '</b> · 없어진 줄 <b class="td-cr">' + R.gone.length + '</b>' +
        (R.newCols.length ? ' · 새 칸 ' + R.newCols.map(NDT.esc).join(', ') : '') + (R.goneCols.length ? ' · 없어진 칸 ' + R.goneCols.map(NDT.esc).join(', ') : '') +
        (R.dupKeys ? '<br><span class="td-x">열쇠 칸에 같은 값이 여러 번 있어요(' + R.dupKeys + '개) — 나온 순서대로 짝지었으니 확인 필요</span>' : '') +
        (R.key < 0 && R.nA !== R.nB ? '<br><span class="td-x">줄 순서로 맞추는 중인데 줄 수가 달라요 — 코드·이름 같은 열쇠 칸을 고르면 더 정확해요</span>' : '');
      th.innerHTML = '<tr><th class="td-mk"></th>' + R.HB.map(function(h, j){ return '<th' + (R.mapB[j] < 0 ? ' class="td-nc"' : '') + '>' + NDT.esc(h) + '</th>'; }).join('') + '</tr>';
      var shown = R.rows.slice(0, SHOW);
      tb.innerHTML = shown.map(function(x){
        return '<tr class="td-' + x.t + '"><td class="td-mk">' + (x.t === 'new' ? '새 줄' : x.t === 'chg' ? '바뀜' : '') + '</td>' + R.HB.map(function(h, j){
          var v = x.r[j] == null ? '' : x.r[j], c = x.ch && Object.prototype.hasOwnProperty.call(x.ch, j);
          return '<td' + (c ? ' class="td-c" title="전: ' + NDT.esc(x.ch[j]) + '"' : '') + '>' + NDT.esc(v) + (c ? '<small>전: ' + (String(x.ch[j]) === '' ? '(빈 칸)' : NDT.esc(x.ch[j])) + '</small>' : '') + '</td>';
        }).join('') + '</tr>';
      }).join('') + R.gone.slice(0, 100).map(function(r){ return '<tr class="td-gone"><td class="td-mk">없어짐</td>' + R.HB.map(function(h, j){ var k = R.mapB[j]; return '<td>' + (k >= 0 ? NDT.esc(r[k] == null ? '' : r[k]) : '') + '</td>'; }).join('') + '</tr>'; }).join('') +
        (R.rows.length > SHOW ? '<tr><td colspan="' + (R.HB.length + 1) + '" class="td-more">앞 ' + SHOW + '줄만 보여요(바뀐 목록·CSV에는 모두 들어 있어요)</td></tr>' : '');
      $('.td-list').innerHTML = R.list.map(function(x){
        return '<li class="td-l-' + x.t + '">' + (x.t === 'chg' ? '<b>' + NDT.esc(x.at) + '</b> · ' + NDT.esc(x.c) + ': <del>' + (x.from === '' ? '(빈 칸)' : NDT.esc(x.from)) + '</del> → <ins>' + (x.to === '' ? '(빈 칸)' : NDT.esc(x.to)) + '</ins>'
          : x.t === 'new' ? '<b>새 줄</b> ' + NDT.esc(x.to) : '<b>없어진 줄</b> ' + NDT.esc(x.from)) + '</li>';
      }).join('') + (R.nList > MAXL ? '<li>… ' + (R.nList - MAXL) + '개 더(엑셀로 저장하면 앞 ' + MAXL + '개)</li>' : '');
      if (!R.list.length) $('.td-list').innerHTML = '<li class="td-none">바뀐 칸이 없어요.</li>';
    }
    var has = R.ok && R.list.length; $('.td-copy').disabled = !has; $('.td-csv').disabled = !has; $('.td-print').disabled = !R.ok;
  }
  function text(){
    var R = calc(), L = ['[두 표 비교] 바뀐 칸 ' + R.nChg + ' · 새 줄 ' + R.nNew + ' · 없어진 줄 ' + R.gone.length];
    if (R.newCols.length) L.push('새 칸: ' + R.newCols.join(', ')); if (R.goneCols.length) L.push('없어진 칸: ' + R.goneCols.join(', '));
    R.list.forEach(function(x){ L.push(x.t === 'chg' ? '- ' + x.at + ' · ' + x.c + ': ' + (x.from || '(빈 칸)') + ' → ' + (x.to || '(빈 칸)') : x.t === 'new' ? '+ 새 줄: ' + x.to : '- 없어진 줄: ' + x.from); });
    return L.join('\n');
  }
  root.addEventListener('input', function(e){ var t = e.target, k = t.dataset.k; if (k === 'a' || k === 'b'){ S[k] = t.value.slice(0, MAXT); paint(); save(); } });
  root.addEventListener('change', function(e){ var t = e.target, k = t.dataset.k; if (k === 'head' || k === 'norm'){ S[k] = t.checked; if (k === 'head' && !S.head) S.key = -1; paint(); save(); } else if (k === 'key'){ S.key = +t.value; paint(); save(); } });
  $('.td-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.td-fbw') }); });
  $('.td-csv').addEventListener('click', function(){
    var R = calc(), rows = [['구분', '줄(열쇠)', '칸', '전', '후']];
    R.list.forEach(function(x){ rows.push([x.t === 'chg' ? '바뀜' : x.t === 'new' ? '새 줄' : '없어진 줄', x.at, x.c, x.from, x.to]); });
    NDT.csv('두표비교_' + NDT.dayKey() + '.csv', rows, { text: [1, 2, 3, 4] });
  });
  $('.td-print').addEventListener('click', function(){ NDT.print(root, '두 표 달라진 칸 · ' + NDT.dateKo(NDT.dayKey())); });
  $('.td-swap').addEventListener('click', function(){ var t = S.a; S.a = S.b; S.b = t; paint(true); save(); NDT.say('전과 후를 바꿨어요'); });
  $('.td-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(true); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(true); });
  paint(true); save();
});
