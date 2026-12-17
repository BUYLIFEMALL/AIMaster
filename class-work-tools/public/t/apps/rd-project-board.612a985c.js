/* 개발 과제 3요소 판 — 실제로 쓰는 최소 기능판
   과제마다 의뢰일 · 최근 샘플 전달일 · 전달 횟수 · 목표 원가 · 예비 원가 → 기간(일) · 원가 차이(원·%) · 횟수를 한 표로
   기준(기간 일수 · 횟수 · 원가 허용 %)을 넘긴 칸은 빨갛게 · 「＋1」로 전달 횟수와 전달일을 한 번에 · 빨간 칸 많은 순 정렬 · 완료 숨기기
   엑셀 표 붙여넣기로 한꺼번에 더하기 · 엑셀(CSV) · 현황 글 복사(주간 보고용) · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 과제를 접을지·계속할지는 사람이 판단 — 도구는 숫자만 감시 · 달력 날짜 기준 */
NDT.register('rd-project-board', function(root, NDT){
  var store = NDT.store('rd-project-board');
  var MAXR = 300, MAXT = 40;
  var ST = [['go', '진행'], ['done', '완료'], ['hold', '보류']];
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; var d = new Date(+m[1], +m[2] - 1, +m[3]); return +m[1] >= 2000 && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  function toDate(s){ var m = /^\s*(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(String(s || '')); if (!m) return ''; var k = m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0'); return okDate(k) ? k : ''; }
  function num(s){ s = String(s == null ? '' : s).replace(/[,\s원₩]/g, ''); if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function f(x, d){ if (!isFinite(x)) return '—'; var p = Math.pow(10, d || 0); return (Math.round(x * p) / p).toLocaleString('ko-KR', { maximumFractionDigits: d || 0 }); }
  function dk(k){ return k ? (k.slice(0, 4) !== today().slice(0, 4) ? k.slice(2, 4) + '/' : '') + NDT.dateKo(k) : '—'; }
  function sample(){
    var A = function(n){ return n === '' ? '' : NDT.addDays(today(), n); };
    var R = [
      ['(예시) 저당 불고기 소스', '(예시) 영업 1팀', -75, -6, 4, '5200', '5650', 'go'],
      ['(예시) 매운 닭강정 양념', '(예시) 가맹 A사', -30, -3, 2, '4800', '4650', 'go'],
      ['(예시) 비건 마요 드레싱', '(예시) 급식 B사', -50, -10, 3, '6000', '6300', 'go'],
      ['(예시) 떡볶이 분말 소스', '(예시) 분식 C사', -90, -40, 3, '3500', '3400', 'done'],
      ['(예시) 갈릭 버터 시즈닝', '(예시) 제과 D사', -20, '', 0, '8000', '', 'hold']
    ];
    return { list: R.map(function(r, i){ return { id: NDT.uid(), t: r[0], c: r[1], d: A(r[2]), sd: A(r[3]), n: r[4], tc: r[5], pc: r[6], s: r[7], o: i }; }), limD: 60, limN: 3, limC: 0, sort: 'red', hide: false };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.list)) return sample();
    var lim = function(v, a, b, d){ v = Number(v); return isFinite(v) && v >= a && v <= b ? v : d; };
    return { list: s.list.filter(function(x){ return x && clean(x.t, MAXT); }).slice(0, MAXR).map(function(x, i){
        return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), t: clean(x.t, MAXT), c: clean(x.c, MAXT), d: okDate(x.d) ? x.d : '', sd: okDate(x.sd) ? x.sd : '',
          n: Math.max(0, Math.min(999, Math.round(Number(x.n)) || 0)), tc: clean(x.tc, 15), pc: clean(x.pc, 15), s: ST.some(function(t){ return t[0] === x.s; }) ? x.s : 'go', o: isFinite(+x.o) ? +x.o : i };
      }), limD: lim(s.limD, 1, 3650, 60), limN: lim(s.limN, 1, 99, 3), limC: lim(s.limC, -100, 1000, 0), sort: s.sort === 'date' ? 'date' : 'red', hide: !!s.hide };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.rp-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }
  function M(x){
    var end = x.s === 'done' ? (x.sd || today()) : today();
    var days = x.d ? NDT.diffDays(x.d, end) : NaN, tc = num(x.tc), pc = num(x.pc);
    var diff = isFinite(tc) && isFinite(pc) ? pc - tc : NaN, pct = isFinite(diff) && tc > 0 ? diff / tc * 100 : NaN;
    var rD = isFinite(days) && days > S.limD, rN = x.n > S.limN, rC = isFinite(pct) && pct > S.limC + 1e-9;
    return { days: days, diff: diff, pct: pct, rD: rD, rN: rN, rC: rC, red: (rD ? 1 : 0) + (rN ? 1 : 0) + (rC ? 1 : 0), since: x.sd ? NDT.diffDays(x.sd, today()) : NaN };
  }

  root.innerHTML =
    '<div class="rp-form ndt-noprint">' +
      '<label class="rp-f rp-w"><span class="ndt-k">과제 이름</span><input class="ndt-in" data-f="t" maxlength="' + MAXT + '" placeholder="예: 저당 불고기 소스"></label>' +
      '<label class="rp-f"><span class="ndt-k">의뢰처</span><input class="ndt-in" data-f="c" maxlength="' + MAXT + '" placeholder="예: 영업 1팀"></label>' +
      '<label class="rp-f"><span class="ndt-k">의뢰일</span><input class="ndt-in" type="date" data-f="d"></label>' +
      '<label class="rp-f"><span class="ndt-k">목표 원가(원/kg)</span><input class="ndt-in" data-f="tc" inputmode="decimal" maxlength="15" placeholder="예: 5,200"></label>' +
      '<button type="button" class="ndt-btn pri rp-add">과제 더하기</button><p class="rp-hint" aria-live="polite"></p>' +
    '</div>' +
    '<div class="rp-bar ndt-noprint">' +
      '<label>기간 기준 <input class="ndt-in rp-lim" data-l="limD" inputmode="numeric" maxlength="4"> 일</label>' +
      '<label>전달 횟수 기준 <input class="ndt-in rp-lim" data-l="limN" inputmode="numeric" maxlength="2"> 번</label>' +
      '<label>원가 허용 <input class="ndt-in rp-lim" data-l="limC" inputmode="decimal" maxlength="5"> % 초과</label>' +
      '<label><select class="ndt-in rp-sort" aria-label="정렬"><option value="red">빨간 칸 많은 순</option><option value="date">의뢰일 순</option></select></label>' +
      '<label class="rp-ck"><input type="checkbox" class="rp-hide"> 완료 숨기기</label>' +
    '</div>' +
    '<p class="rp-stat" aria-live="polite"></p>' +
    '<div class="rp-tw"><table class="rp-t"><thead><tr><th>과제 · 의뢰처</th><th>의뢰일 · 기간</th><th>최근 샘플 전달</th><th class="rp-r">전달 횟수</th><th class="rp-r">원가 목표 / 예비<small>원/kg</small></th><th class="rp-r">원가 차이</th><th>상태</th></tr></thead><tbody></tbody></table></div>' +
    '<details class="rp-paste ndt-noprint"><summary>엑셀 표 붙여 넣어 한꺼번에 더하기</summary><p class="ndt-muted">칸 순서: 과제 이름 · 의뢰처 · 의뢰일 · 최근 전달일 · 전달 횟수 · 목표 원가 · 예비 원가 (날짜는 2026-11-03 · 2026.11.3 모두 돼요. 첫 줄 제목은 건너뜀)</p><textarea class="ndt-in rp-pta" rows="4"></textarea><button type="button" class="ndt-btn sm pri rp-pgo">더하기</button><p class="rp-pmsg" aria-live="polite"></p></details>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri rp-copy">현황 글 복사</button><button type="button" class="ndt-btn rp-csv">엑셀(CSV)로 저장</button><button type="button" class="ndt-btn rp-print">인쇄</button><button type="button" class="ndt-btn ghost rp-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rp-note ndt-noprint"></p><div class="rp-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function calcCells(x){
    var m = M(x);
    return {
      days: '<span class="rp-dd' + (m.rD ? ' rp-red' : '') + '">' + (isFinite(m.days) ? m.days + (x.s === 'done' ? '일 걸림' : '일째') : '—') + '</span>' + (m.rD ? ' <small class="rp-why">기준 ' + S.limD + '일 넘음</small>' : ''),
      since: x.sd ? '<small>' + (m.since === 0 ? '오늘' : m.since + '일 전') + '</small>' : '',
      diff: isFinite(m.diff) ? '<span class="' + (m.rC ? 'rp-red' : m.diff < 0 ? 'rp-good' : '') + '">' + (m.diff > 0 ? '+' : '') + f(m.diff) + '원<br><small>' + (m.pct > 0 ? '+' : '') + f(m.pct, 1) + '%</small></span>' : '<small>—</small>',
      m: m
    };
  }
  function rowHtml(x){
    var c = calcCells(x);
    return '<tr data-id="' + x.id + '" class="rp-s-' + x.s + (c.m.red ? ' rp-hasred' : '') + '">' +
      '<td><input class="ndt-in rp-tn" data-e="t" maxlength="' + MAXT + '" value="' + NDT.esc(x.t) + '" aria-label="과제 이름"><input class="ndt-in rp-cn" data-e="c" maxlength="' + MAXT + '" value="' + NDT.esc(x.c) + '" placeholder="의뢰처" aria-label="의뢰처"></td>' +
      '<td><input class="ndt-in rp-dt" type="date" data-e="d" value="' + x.d + '" aria-label="의뢰일"><div data-c="days">' + c.days + '</div></td>' +
      '<td><input class="ndt-in rp-dt" type="date" data-e="sd" value="' + x.sd + '" aria-label="최근 샘플 전달일"><span data-c="since">' + c.since + '</span></td>' +
      '<td class="rp-r"><span class="rp-nw"><input class="ndt-in rp-n' + (c.m.rN ? ' rp-redin' : '') + '" data-e="n" inputmode="numeric" maxlength="3" value="' + x.n + '" aria-label="전달 횟수"><button type="button" class="ndt-btn sm rp-plus ndt-noprint" title="오늘 한 번 더 전달" aria-label="전달 횟수 하나 올리고 전달일을 오늘로">＋1</button></span></td>' +
      '<td class="rp-r"><input class="ndt-in rp-c" data-e="tc" inputmode="decimal" maxlength="15" value="' + NDT.esc(x.tc) + '" placeholder="목표" aria-label="목표 원가"><input class="ndt-in rp-c rp-c2' + (c.m.rC ? ' rp-redin' : '') + '" data-e="pc" inputmode="decimal" maxlength="15" value="' + NDT.esc(x.pc) + '" placeholder="예비" aria-label="예비 원가"></td>' +
      '<td class="rp-r" data-c="diff">' + c.diff + '</td>' +
      '<td><span class="rp-sw"><select class="ndt-in rp-st" data-e="s" aria-label="상태">' + ST.map(function(s){ return '<option value="' + s[0] + '"' + (x.s === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select><button type="button" class="ndt-btn sm ghost rp-del ndt-noprint" aria-label="' + NDT.esc(x.t) + ' 지우기">✕</button></span></td></tr>';
  }
  function view(){
    var L = S.list.filter(function(x){ return !(S.hide && x.s === 'done'); });
    return L.sort(S.sort === 'date' ? function(a, b){ return (a.d || '9') < (b.d || '9') ? -1 : (a.d || '9') > (b.d || '9') ? 1 : a.o - b.o; }
      : function(a, b){ var ma = M(a), mb = M(b), da = a.s === 'done' ? 1 : 0, db = b.s === 'done' ? 1 : 0; return da - db || mb.red - ma.red || (mb.days || 0) - (ma.days || 0) || a.o - b.o; });
  }
  function stat(){
    var go = S.list.filter(function(x){ return x.s === 'go'; }), red = go.filter(function(x){ return M(x).red; });
    $('.rp-stat').innerHTML = '과제 <b>' + S.list.length + '</b> · 진행 <b>' + go.length + '</b> · <span class="' + (red.length ? 'rp-red' : '') + '">빨간 칸 있는 진행 과제 <b>' + red.length + '</b></span>' +
      ' <small>(기간 ' + go.filter(function(x){ return M(x).rD; }).length + ' · 횟수 ' + go.filter(function(x){ return M(x).rN; }).length + ' · 원가 ' + go.filter(function(x){ return M(x).rC; }).length + ')</small>';
    var has = S.list.length > 0; $('.rp-copy').disabled = !has; $('.rp-csv').disabled = !has; $('.rp-print').disabled = !has;
  }
  function paint(){
    root.querySelectorAll('.rp-lim').forEach(function(el){ if (el !== document.activeElement) el.value = S[el.dataset.l]; });
    $('.rp-sort').value = S.sort; $('.rp-hide').checked = S.hide;
    var L = view();
    root.querySelector('.rp-t tbody').innerHTML = L.length ? L.map(rowHtml).join('') : '<tr><td colspan="7" class="rp-none">' + (S.list.length ? '완료만 있어요(「완료 숨기기」를 끄면 보여요).' : '아직 과제가 없어요. 위에서 과제를 더하세요.') + '</td></tr>';
    stat();
  }
  function refreshRow(tr, x){
    var c = calcCells(x);
    tr.querySelector('[data-c="days"]').innerHTML = c.days; tr.querySelector('[data-c="since"]').innerHTML = c.since; tr.querySelector('[data-c="diff"]').innerHTML = c.diff;
    tr.querySelector('[data-e="n"]').classList.toggle('rp-redin', c.m.rN); tr.querySelector('[data-e="pc"]').classList.toggle('rp-redin', c.m.rC);
    tr.classList.toggle('rp-hasred', !!c.m.red); stat();
  }
  function find(id){ return S.list.filter(function(x){ return x.id === id; })[0]; }
  function nextO(){ return S.list.reduce(function(m, x){ return Math.max(m, x.o); }, -1) + 1; }

  root.querySelector('.rp-t tbody').addEventListener('input', function(e){
    var t = e.target, k = t.dataset.e, tr = t.closest('tr[data-id]'); if (!k || !tr || k === 's') return;
    var x = find(tr.dataset.id); if (!x) return;
    if (k === 'n'){ var n = Math.round(num(t.value)); if (!(n >= 0 && n <= 999)) return; x.n = n; }
    else if (k === 'd' || k === 'sd'){ x[k] = okDate(t.value) ? t.value : ''; }
    else x[k] = clean(t.value, k === 'tc' || k === 'pc' ? 15 : MAXT);
    if (k === 't' && !x.t) return;
    refreshRow(tr, x); save();
  });
  root.querySelector('.rp-t tbody').addEventListener('change', function(e){
    var t = e.target, tr = t.closest('tr[data-id]'); if (!tr) return; var x = find(tr.dataset.id); if (!x) return;
    if (t.dataset.e === 's'){ x.s = t.value; paint(); save(); NDT.say(x.t + ' 상태를 ' + t.options[t.selectedIndex].text + '(으)로'); }
    else if (t.dataset.e === 't' && !clean(t.value, MAXT)) t.value = x.t;
    else if (t.dataset.e === 'n') t.value = x.n;
  });
  root.querySelector('.rp-t tbody').addEventListener('click', function(e){
    var tr = e.target.closest('tr[data-id]'); if (!tr) return; var x = find(tr.dataset.id); if (!x) return;
    if (e.target.closest('.rp-plus')){ x.n = Math.min(999, x.n + 1); x.sd = today(); if (x.s === 'hold') x.s = 'go'; paint(); save(); NDT.say(x.t + ' 전달 ' + x.n + '번째를 적었어요'); return; }
    var del = e.target.closest('.rp-del');
    if (del) NDT.confirm2(del, '한 번 더', function(){ S.list = S.list.filter(function(y){ return y.id !== x.id; }); paint(); save(); NDT.say('지웠어요'); });
  });
  root.querySelectorAll('.rp-lim').forEach(function(el){ el.addEventListener('input', function(){
    var k = el.dataset.l, v = num(el.value), ok = k === 'limD' ? v >= 1 && v <= 3650 : k === 'limN' ? v >= 1 && v <= 99 : v >= -100 && v <= 1000;
    if (isFinite(v) && ok){ S[k] = k === 'limC' ? v : Math.round(v); paint(); save(); }
  }); });
  $('.rp-sort').addEventListener('change', function(){ S.sort = this.value; paint(); save(); });
  $('.rp-hide').addEventListener('change', function(){ S.hide = this.checked; paint(); save(); });
  $('.rp-add').addEventListener('click', function(){
    var g = function(k){ return root.querySelector('[data-f="' + k + '"]'); }, h = $('.rp-hint'), t = clean(g('t').value, MAXT);
    if (!t){ h.textContent = '과제 이름을 넣어 주세요.'; g('t').focus(); return; }
    if (S.list.length >= MAXR){ h.textContent = '과제는 ' + MAXR + '개까지예요.'; return; }
    S.list.push({ id: NDT.uid(), t: t, c: clean(g('c').value, MAXT), d: okDate(g('d').value) ? g('d').value : today(), sd: '', n: 0, tc: clean(g('tc').value, 15), pc: '', s: 'go', o: nextO() });
    ['t', 'c', 'tc'].forEach(function(k){ g(k).value = ''; }); paint(); save(); h.textContent = t + ' 과제를 더했어요.'; NDT.say(h.textContent);
  });
  $('.rp-pgo').addEventListener('click', function(){
    var T = NDT.parseTable($('.rp-pta').value), add = 0, skip = 0, m = $('.rp-pmsg');
    T.forEach(function(r, i){
      var t = clean(r[0], MAXT); if (!t) return;
      if (i === 0 && !toDate(r[2]) && !isFinite(num(r[4]))) return;
      if (S.list.length >= MAXR){ skip++; return; }
      S.list.push({ id: NDT.uid(), t: t, c: clean(r[1], MAXT), d: toDate(r[2]), sd: toDate(r[3]), n: Math.max(0, Math.min(999, Math.round(num(r[4])) || 0)), tc: clean(r[5], 15), pc: clean(r[6], 15), s: 'go', o: nextO() }); add++;
    });
    m.textContent = add ? add + '개 과제를 더했어요' + (skip ? ' (' + skip + '개는 한도로 못 더함)' : '') + '.' : '더할 줄을 못 찾았어요. 칸 순서를 확인해 주세요.';
    if (add){ $('.rp-pta').value = ''; paint(); save(); } NDT.say(m.textContent);
  });
  function text(){
    var L = ['[개발 과제 현황] ' + NDT.dateKo(today()) + ' · 기준: 기간 ' + S.limD + '일 · 전달 ' + S.limN + '번 · 원가 +' + S.limC + '%'];
    view().forEach(function(x){
      var m = M(x), flags = [m.rD ? '기간 초과' : '', m.rN ? '횟수 초과' : '', m.rC ? '원가 초과' : ''].filter(Boolean);
      L.push('- ' + x.t + (x.c ? '(' + x.c + ')' : '') + ' [' + ST.filter(function(s){ return s[0] === x.s; })[0][1] + '] ' + (isFinite(m.days) ? m.days + (x.s === 'done' ? '일 걸림' : '일째') : '') + ' · 전달 ' + x.n + '번' + (x.sd ? '(최근 ' + NDT.dateKo(x.sd) + ')' : '') +
        (isFinite(m.diff) ? ' · 원가 ' + (m.diff > 0 ? '+' : '') + f(m.diff) + '원(' + (m.pct > 0 ? '+' : '') + f(m.pct, 1) + '%)' : '') + (flags.length ? ' ⚠ ' + flags.join('·') : ''));
    });
    return L.join('\n');
  }
  $('.rp-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.rp-fbw') }); });
  $('.rp-csv').addEventListener('click', function(){
    var rows = [['과제', '의뢰처', '의뢰일', '기간(일)', '최근 전달일', '전달 횟수', '목표 원가', '예비 원가', '원가 차이(원)', '원가 차이(%)', '상태', '넘은 기준']];
    view().forEach(function(x){ var m = M(x); rows.push([x.t, x.c, x.d, isFinite(m.days) ? m.days : '', x.sd, x.n, x.tc, x.pc, isFinite(m.diff) ? Math.round(m.diff) : '', isFinite(m.pct) ? Math.round(m.pct * 10) / 10 : '', ST.filter(function(s){ return s[0] === x.s; })[0][1], [m.rD ? '기간' : '', m.rN ? '횟수' : '', m.rC ? '원가' : ''].filter(Boolean).join(' · ')]); });
    NDT.csv('개발과제현황_' + today() + '.csv', rows, { text: [0, 1] });
  });
  $('.rp-print').addEventListener('click', function(){ NDT.print(root, '개발 과제 현황 · ' + NDT.dateKo(today())); });
  $('.rp-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(); });
  NDT.onNewDay(function(){ paint(); });
  root.querySelector('[data-f="d"]').value = today();
  paint(); save();
});
