/* 사용량 이상한 날 찾기 — 실제로 쓰는 최소 기능판
   엑셀 표 붙여넣기(날짜 · 사용량 · 생산량[없어도 됨]) → 칸 자동 추천 → 기준값(평균·중앙값) × 내가 정한 배수
   많은 날(기준 × 많음 배수 넘음) · 적은 날(기준 × 적음 배수 미만) 「확인 필요」 표시 · 생산량당 사용량(원단위)으로도 비교
   요약 복사 · CSV · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기 — 원인 판단은 사람이 */
NDT.register('usage-anomaly', function(root, NDT){
  var store = NDT.store('usage-anomaly');
  var MAXR = 5000;
  var SAMPLE_V = [[42, 2100], [40, 2000], [44, 2200], [41, 2050], [43, 2150], [18, 900], [12, 600], [45, 2250], [43, 2150], [88, 2200], [44, 2200], [42, 2100], [41, 2050], [46, 2300]];
  // 예시 날짜는 여는 날 기준(어제까지 14일)
  function sample(){
    var t = NDT.dayKey(), rows = [['날짜', '(예시) 물 사용량(톤)', '(예시) 생산량(kg)']];
    SAMPLE_V.forEach(function(v, i){ rows.push([NDT.addDays(t, i - SAMPLE_V.length), String(v[0]), NDT.won(v[1])]); });
    return { text: rows.map(function(r){ return r.join('\t'); }).join('\n'), di: 0, ui: 1, pi: 2, sig: '', hi: '1.5', lo: '0.5', base: 'mean', by: 'use', only: false };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return sample();
    return { text: s.text, di: +s.di || 0, ui: +s.ui || 0, pi: s.pi == null ? -1 : +s.pi, sig: String(s.sig || ''), hi: String(s.hi == null ? '1.5' : s.hi), lo: String(s.lo == null ? '0.5' : s.lo),
      base: s.base === 'median' ? 'median' : 'mean', by: s.by === 'per' ? 'per' : 'use', only: !!s.only };
  }
  var S = load(), saveOk = true, T = null, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  function num(s){
    var t = String(s == null ? '' : s).replace(/[,\s]/g, '');
    var m = /^[-−]?\d+(\.\d+)?/.exec(t); if (!m || !/^[^\d]*$/.test(t.slice(m[0].length))) return NaN;
    return Number(m[0].replace('−', '-'));
  }
  function r2(x){ return Math.round(x * 100) / 100; }
  function nf(x){ if (!isFinite(x)) return '-'; var a = Math.abs(x); var d = a >= 100 ? 0 : a >= 1 ? 2 : 4; return Number(x.toFixed(d)).toLocaleString('ko-KR', { maximumFractionDigits: d }); }
  function lim(v, d){ var t = String(v).trim(); if (t === '') return null; var n = Number(t); return isFinite(n) && n > 0 ? n : d; }
  function key(s){ return String(s).replace(/\s+/g, '').toLowerCase(); }
  function median(a){ var b = a.slice().sort(function(x, y){ return x - y; }), n = b.length; return !n ? 0 : n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; }
  function mean(a){ return a.length ? a.reduce(function(s, x){ return s + x; }, 0) / a.length : 0; }

  function table(){
    var all = NDT.parseTable(S.text);
    if (!all.length) return { rows: [], head: [], cols: 0 };
    var cols = 0; all.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var r0 = all[0], r1 = all[1] || [];
    var hasHead = all.length > 1 && r0.some(function(c, j){ return c !== '' && isNaN(num(c)) && !isNaN(num(r1[j])); });
    var head = []; for (var j = 0; j < cols; j++) head.push(hasHead ? (r0[j] || '') : '');
    return { rows: (hasHead ? all.slice(1) : all).slice(0, MAXR), head: head, cols: cols, cut: Math.max(0, all.length - (hasHead ? 1 : 0) - MAXR) };
  }
  function guess(t){
    var numeric = [], j;
    for (j = 0; j < t.cols; j++){ var n = 0, c = 0; t.rows.slice(0, 50).forEach(function(r){ if (r[j]){ c++; if (!isNaN(num(r[j]))) n++; } }); numeric.push(c && n / c >= 0.8); }
    var di = -1, ui = -1, pi = -1;
    t.head.forEach(function(h, j){ var k = key(h); if (di < 0 && /(날짜|일자|일시|date|날)/.test(k)) di = j; });
    t.head.forEach(function(h, j){ var k = key(h); if (pi < 0 && j !== di && numeric[j] && /(생산|제조|출하|판매량|생산량|작업량|매출|손님|객수)/.test(k)) pi = j; });
    t.head.forEach(function(h, j){ var k = key(h); if (ui < 0 && j !== di && j !== pi && numeric[j] && /(사용|소비|전기|가스|물|수도|원료|kwh|톤|㎥|m3)/.test(k)) ui = j; });
    if (di < 0) di = 0;
    if (ui < 0) for (j = 0; j < t.cols; j++) if (j !== di && j !== pi && numeric[j]){ ui = j; break; }
    return { di: di, ui: Math.max(0, ui), pi: pi };
  }
  function analyze(){
    T = table();
    var sig = T.head.join('|') + '#' + T.cols;
    if (sig !== S.sig){ var g = guess(T); S.di = g.di; S.ui = g.ui; S.pi = g.pi; S.sig = sig; }
    if (S.di >= T.cols) S.di = 0; if (S.ui >= T.cols) S.ui = Math.max(0, T.cols - 1); if (S.pi >= T.cols) S.pi = -1;
    var list = [], bad = 0;
    T.rows.forEach(function(r){
      var d = String(r[S.di] == null ? '' : r[S.di]).trim(), u = num(r[S.ui]), p = S.pi >= 0 ? num(r[S.pi]) : NaN;
      if (isNaN(u)){ bad++; return; }
      list.push({ d: d || '(날짜 없음)', u: u, p: p, per: p > 0 ? u / p : NaN });
    });
    var by = S.by === 'per' && S.pi >= 0 ? 'per' : 'use';
    var vals = list.map(function(x){ return by === 'per' ? x.per : x.u; }).filter(function(v){ return isFinite(v); });
    var base = S.base === 'median' ? median(vals) : mean(vals), hi = lim(S.hi, 1.5), lo = lim(S.lo, null), nHi = 0, nLo = 0;
    var useBase = S.base === 'median' ? median(list.map(function(x){ return x.u; })) : mean(list.map(function(x){ return x.u; }));
    list.forEach(function(x){
      var v = by === 'per' ? x.per : x.u; x.v = v; x.ratio = base > 0 && isFinite(v) ? v / base : NaN;
      x.flag = !isFinite(x.ratio) ? (by === 'per' ? 'nop' : '') : (hi && x.ratio > hi ? 'hi' : lo && x.ratio < lo ? 'lo' : '');
      if (x.flag === 'hi') nHi++; if (x.flag === 'lo') nLo++;
    });
    R = { list: list, by: by, base: base, useBase: useBase, hi: hi, lo: lo, nHi: nHi, nLo: nLo, bad: bad, n: vals.length };
  }
  function uName(){ var h = (T.head[S.ui] || '').replace(/\(예시\)/g, '').trim(); return h || '사용량'; }
  function unitOf(){ var m = /\(([^)]+)\)\s*$/.exec(uName()); return m ? m[1] : ''; }
  function pName(){ return S.pi >= 0 ? ((T.head[S.pi] || '').replace(/\(예시\)/g, '').trim() || '생산량') : ''; }
  function baseLabel(){ return (S.base === 'median' ? '중앙값' : '평균') + ' ' + nf(R.base) + (R.by === 'per' ? ' (생산량 1당)' : (unitOf() ? unitOf() : '')); }
  function lead(){
    if (!R.list.length) return '';
    var what = R.by === 'per' ? '생산량당 사용량' : uName();
    var s = R.list.length + '일 중 ';
    var parts = [];
    if (R.nHi) parts.push('많은 날 ' + R.nHi + '일(' + baseLabel() + '의 ' + R.hi + '배 넘음)');
    if (R.nLo) parts.push('적은 날 ' + R.nLo + '일(' + R.lo + '배 미만)');
    return parts.length ? s + parts.join(' · ') + ' — ' + what + ' 기준 「확인 필요」' : s + '기준을 벗어난 날이 없어요(' + what + ' · ' + baseLabel() + ')';
  }

  root.innerHTML =
    '<div class="ua-in ndt-noprint">' +
      '<div class="ua-ph"><p class="ua-help">엑셀에서 <b>날짜 · 사용량 · 생산량</b>(없어도 돼요) 표를 복사해 붙여 넣으세요. 첫 줄에 칸 이름이 있으면 알아서 골라요.</p>' +
        '<button type="button" class="ndt-btn sm ghost ua-clear">비우기</button></div>' +
      '<textarea class="ndt-in ua-text" wrap="off" rows="6" spellcheck="false" aria-label="날짜별 사용량 표 붙여넣기"></textarea>' +
      '<div class="ua-opts">' +
        '<label><span class="ndt-k">날짜 칸</span><select class="ndt-in ua-di"></select></label>' +
        '<label><span class="ndt-k">사용량 칸</span><select class="ndt-in ua-ui"></select></label>' +
        '<label><span class="ndt-k">생산량 칸</span><select class="ndt-in ua-pi"></select></label>' +
        '<label><span class="ndt-k">무엇과 견줄까요</span><select class="ndt-in ua-base"><option value="mean">평균</option><option value="median">중앙값(튀는 날에 덜 흔들림)</option></select></label>' +
        '<label><span class="ndt-k">많은 날 · 기준의</span><span class="ua-pc"><input class="ndt-in ua-hi" inputmode="decimal" maxlength="5">배 넘음</span></label>' +
        '<label><span class="ndt-k">적은 날 · 기준의</span><span class="ua-pc"><input class="ndt-in ua-lo" inputmode="decimal" maxlength="5" placeholder="안 봄">배 미만</span></label>' +
      '</div>' +
      '<div class="ua-by" role="group" aria-label="비교 방법"><button type="button" class="ndt-btn sm" data-by="use">사용량 그대로</button><button type="button" class="ndt-btn sm" data-by="per">생산량당 사용량</button></div>' +
      '<p class="ndt-muted ua-rule">배수는 회사 기준에 맞게 바꾸세요. 주말처럼 생산이 적은 날이 「적은 날」로 걸리면 「생산량당 사용량」으로 바꿔 보세요. 표시는 「확인 필요」까지 — 원인(누수·설비 이상·계량 오류 등)은 사람이 확인해요.</p>' +
    '</div>' +
    '<div class="ua-out">' +
      '<p class="ua-lead" aria-live="polite"></p><p class="ua-warn"></p>' +
      '<div class="ua-view ndt-noprint"><label class="ua-only"><input type="checkbox" class="ua-onlyc"> 표시된 날만 보기</label></div>' +
      '<div class="ua-tw"><table class="ua-t"><thead></thead><tbody></tbody></table></div>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ua-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn ua-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn ua-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost ua-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ua-note ndt-noprint"></p><div class="ua-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.ua-text');

  function colOpts(sel, cur, none){
    var h = none ? '<option value="-1"' + (cur < 0 ? ' selected' : '') + '>없음</option>' : '';
    for (var j = 0; j < T.cols; j++) h += '<option value="' + j + '"' + (j === cur ? ' selected' : '') + '>' + (j + 1) + '번 칸' + (T.head[j] ? ' · ' + NDT.esc(T.head[j].slice(0, 18)) : '') + '</option>';
    sel.innerHTML = h || '<option value="0">표를 붙여 넣으면 골라요</option>';
  }
  function paintNote(){ $('.ua-note').textContent = saveOk ? '붙여 넣은 표는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 표가 너무 큼). 계산은 그대로 돼요.'; }
  function tag(f){ return f === 'hi' ? '<span class="ua-tag ua-thi">많음 · 확인 필요</span>' : f === 'lo' ? '<span class="ua-tag ua-tlo">적음 · 확인 필요</span>' : f === 'nop' ? '<span class="ua-tag ua-tno">생산량 없음</span>' : ''; }
  function paint(){
    analyze();
    colOpts($('.ua-di'), S.di); colOpts($('.ua-ui'), S.ui); colOpts($('.ua-pi'), S.pi, true);
    $('.ua-base').value = S.base;
    if ($('.ua-hi').value !== S.hi) $('.ua-hi').value = S.hi; if ($('.ua-lo').value !== S.lo) $('.ua-lo').value = S.lo;
    root.querySelectorAll('[data-by]').forEach(function(b){ var on = b.dataset.by === R.by; b.classList.toggle('pri', on); b.setAttribute('aria-pressed', String(on)); b.disabled = b.dataset.by === 'per' && S.pi < 0; });
    $('.ua-onlyc').checked = S.only;
    var warn = [], th = root.querySelector('.ua-t thead'), tb = root.querySelector('.ua-t tbody');
    if (!R.list.length){
      $('.ua-lead').textContent = S.text.trim() ? '읽을 수 있는 숫자가 없어요. 「사용량 칸」을 숫자가 든 칸으로 골라 주세요.' : '표를 붙여 넣으면 여기 결과가 나와요.';
      th.innerHTML = ''; tb.innerHTML = '';
    } else {
      $('.ua-lead').innerHTML = '<b>' + NDT.esc(lead()) + '</b><br><span>' + NDT.esc(uName()) + ' ' + (S.base === 'median' ? '중앙값' : '평균') + ' ' + nf(R.useBase) + (R.by === 'per' ? ' · 생산량당 기준 ' + nf(R.base) : '') + '</span>';
      var maxR = Math.max.apply(null, R.list.map(function(x){ return isFinite(x.ratio) ? x.ratio : 0; }).concat([R.hi || 1]));
      th.innerHTML = '<tr><th>날짜</th><th class="ua-r">' + NDT.esc(uName()) + '</th>' + (S.pi >= 0 ? '<th class="ua-r">' + NDT.esc(pName()) + '</th><th class="ua-r">생산량당</th>' : '') + '<th>기준 대비</th><th>표시</th></tr>';
      var rows = R.list.filter(function(x){ return !S.only || x.flag === 'hi' || x.flag === 'lo'; });
      tb.innerHTML = rows.map(function(x){
        var w = isFinite(x.ratio) ? Math.min(100, x.ratio / maxR * 100) : 0, mark = R.hi ? Math.min(100, R.hi / maxR * 100) : -1;
        return '<tr class="ua-row' + (x.flag || '') + '"><td>' + NDT.esc(x.d) + '</td><td class="ua-r">' + nf(x.u) + '</td>' +
          (S.pi >= 0 ? '<td class="ua-r">' + (isNaN(x.p) ? '-' : nf(x.p)) + '</td><td class="ua-r">' + nf(x.per) + '</td>' : '') +
          '<td><div class="ua-cb"><span class="ua-bar" aria-hidden="true"><i style="width:' + w.toFixed(1) + '%"></i>' + (mark >= 0 ? '<u style="left:' + mark.toFixed(1) + '%"></u>' : '') + '</span><span>' + (isFinite(x.ratio) ? x.ratio.toFixed(2) + '배' : '-') + '</span></div></td><td>' + tag(x.flag) + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="ndt-muted">표시된 날이 없어요.</td></tr>';
    }
    if (R.bad) warn.push('사용량을 못 읽은 줄 ' + R.bad + '개는 뺐어요');
    if (T.cut) warn.push('앞의 ' + NDT.won(MAXR) + '줄만 읽었어요');
    if (R.by === 'per' && R.list.some(function(x){ return x.flag === 'nop'; })) warn.push('생산량이 0이거나 빈 날은 생산량당 비교에서 뺐어요');
    if (R.list.length && R.list.length < 7) warn.push('날이 7일보다 적으면 기준값이 흔들려요');
    $('.ua-warn').textContent = warn.join(' · '); $('.ua-warn').hidden = !warn.length;
    var none = !R.list.length; $('.ua-copy').disabled = none; $('.ua-csv').disabled = none; $('.ua-print').disabled = none;
  }
  function summary(){
    var L = ['[사용량 이상한 날] ' + uName() + ' · ' + R.list.length + '일', lead()];
    R.list.filter(function(x){ return x.flag === 'hi' || x.flag === 'lo'; }).forEach(function(x){
      L.push('- ' + x.d + ' ' + nf(x.u) + (S.pi >= 0 && isFinite(x.per) ? ' (생산량당 ' + nf(x.per) + ')' : '') + ' → 기준의 ' + x.ratio.toFixed(2) + '배 · ' + (x.flag === 'hi' ? '많음' : '적음') + ' · 확인 필요');
    });
    L.push('기준: ' + (R.by === 'per' ? '생산량당 사용량' : '사용량') + ' ' + baseLabel() + (R.hi ? ' · 많음 ' + R.hi + '배 초과' : ' · 많음 안 봄') + (R.lo ? ' · 적음 ' + R.lo + '배 미만' : ''));
    return L.join('\n');
  }

  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 50000 ? 250 : 0); });
  [['.ua-di', 'di'], ['.ua-ui', 'ui'], ['.ua-pi', 'pi']].forEach(function(p){ $(p[0]).addEventListener('change', function(){ S[p[1]] = +this.value; if (p[1] === 'pi' && S.pi < 0) S.by = 'use'; paint(); save(); }); });
  $('.ua-base').addEventListener('change', function(){ S.base = this.value; paint(); save(); });
  [['.ua-hi', 'hi'], ['.ua-lo', 'lo']].forEach(function(p){ $(p[0]).addEventListener('input', function(){ S[p[1]] = this.value.replace(/[^\d.]/g, '').slice(0, 5); paint(); save(); }); });
  $('.ua-by').addEventListener('click', function(e){ var b = e.target.closest('[data-by]'); if (!b || b.disabled) return; S.by = b.dataset.by; paint(); save(); });
  $('.ua-onlyc').addEventListener('change', function(){ S.only = this.checked; paint(); save(); });
  $('.ua-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.ua-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.ua-fbw') }); });
  $('.ua-csv').addEventListener('click', function(){
    var head = ['날짜', uName()]; if (S.pi >= 0) head.push(pName(), '생산량당'); head.push('기준 대비(배)', '표시');
    var rows = [head];
    R.list.forEach(function(x){ var r = [x.d, x.u]; if (S.pi >= 0) r.push(isNaN(x.p) ? '' : x.p, isFinite(x.per) ? Number(x.per.toFixed(4)) : ''); r.push(isFinite(x.ratio) ? x.ratio.toFixed(2) : '', x.flag === 'hi' ? '많음·확인 필요' : x.flag === 'lo' ? '적음·확인 필요' : ''); rows.push(r); });
    NDT.csv('사용량점검_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: [0] });
  });
  $('.ua-print').addEventListener('click', function(){ NDT.print(root, '사용량 이상한 날 · ' + uName()); });
  $('.ua-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });

  ta.value = S.text; paint(); paintNote();
});
