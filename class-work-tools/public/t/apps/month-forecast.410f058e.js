/* 월말 마감 예상 계산기 — 실제로 쓰는 최소 기능판
   이번 달 목표 · 오늘까지 실적 · 기준일 → 달성률 · 남은 금액 · 영업일(쉬는 요일 + 직접 넣는 쉬는 날 수) · 하루 필요액 · 하루 평균 · 이 속도면 월말 예상
   ⛔ 공휴일 표는 넣지 않음(대표 결정 T6) — 공휴일·휴무는 「쉬는 날 수」 칸에 사용자가 직접
   숫자는 「3,120만」「1.2억」「8만9천」「31200000」 모두 읽음 · 넣은 값은 내 브라우저에만 저장 */
NDT.register('month-forecast', function(root, NDT){
  var store = NDT.store('month-forecast');
  var UNITS = ['원', '개', '건'];
  var OFFS = [['weekend', '토·일 쉼'], ['sun', '일요일만 쉼'], ['none', '쉬는 요일 없음']];
  var BASIS = [['yday', '어제까지 실적(오늘 몫은 아직)'], ['today', '오늘까지 실적(오늘 마감 뒤)']];

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 2000 && +m[1] <= 2999 && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  // 「3,120만」「1.2억」「8만9천」「31,200,000원」 → 숫자 (못 읽으면 NaN)
  function money(s){
    var t = String(s == null ? '' : s).replace(/[\s,₩원개건]/g, '');
    if (!t) return NaN;
    if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
    var BIG = { '조': 1e12, '억': 1e8, '만': 1e4 }, SMALL = { '천': 1e3, '백': 100, '십': 10 };
    var re = /(\d+(?:\.\d+)?)?([조억만천백십])|(\d+(?:\.\d+)?)$/g, m, total = 0, sec = 0, used = 0;
    while ((m = re.exec(t))){
      if (m.index !== used) return NaN;
      used = re.lastIndex;
      if (m[3] != null){ sec += Number(m[3]); continue; }
      var n = m[1] != null ? Number(m[1]) : 1, u = m[2];
      if (SMALL[u]) sec += n * SMALL[u];
      else { sec += m[1] != null ? n : (sec ? 0 : 1); total += sec * BIG[u]; sec = 0; }
      if (re.lastIndex === m.index) re.lastIndex++;
    }
    if (used !== t.length) return NaN;
    return total + sec;
  }
  function int0(v){ var n = Number(String(v == null ? '' : v).replace(/[^\d]/g, '')); return isFinite(n) ? Math.min(31, n) : 0; }
  function fmt(n, u){ return NDT.won(n) + (u || ''); }
  function pct(x){ return (Math.round(x * 1000) / 10).toFixed(1) + '%'; }

  function isWork(key, off){
    var p = key.split('-'), w = new Date(+p[0], +p[1] - 1, +p[2]).getDay();
    if (off === 'weekend') return w !== 0 && w !== 6;
    if (off === 'sun') return w !== 0;
    return true;
  }
  function countWork(a, b, off){ var n = 0; for (var k = a; NDT.diffDays(k, b) >= 0; k = NDT.addDays(k, 1)) if (isWork(k, off)) n++; return n; }
  // 예시 실적 = 목표 × 지난 영업일 비율 × 0.92 (여는 날 기준 · 조금 뒤처진 모습) — 10만 원 단위
  function sample(){
    var t = today(), mo = +t.slice(5, 7), first = t.slice(0, 8) + '01', last = NDT.dayKey(new Date(+t.slice(0, 4), mo, 0).getTime());
    var pass = NDT.diffDays(first, NDT.addDays(t, -1)) >= 0 ? countWork(first, NDT.addDays(t, -1), 'weekend') : 0, all = countWork(first, last, 'weekend');
    var done = Math.round(50000000 * (all ? pass / all : 0) * 0.92 / 100000) * 100000;
    return { name: '(예시) ' + mo + '월 매출 목표', goal: '50,000,000', done: NDT.won(done), unit: '원', date: t, basis: 'yday', off: 'weekend', hp: '0', hr: '0', ex: 1 };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object') return sample();
    return {
      name: String(s.name || '').slice(0, 40), goal: String(s.goal || '').slice(0, 30), done: String(s.done || '').slice(0, 30),
      unit: UNITS.indexOf(s.unit) >= 0 ? s.unit : '원', date: okDate(s.date) ? s.date : today(),
      basis: s.basis === 'today' ? 'today' : 'yday', off: OFFS.some(function(o){ return o[0] === s.off; }) ? s.off : 'weekend',
      hp: String(int0(s.hp)), hr: String(int0(s.hr)), ex: s.ex ? 1 : 0
    };
  }
  var S = load(), saveOk = true, R = null;
  function save(){ saveOk = store.set(S); el.note.textContent = saveOk ? '넣은 값은 이 브라우저에만 저장돼요. 공휴일·휴무는 「쉬는 날」 칸에 직접 넣어 주세요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 계산은 그대로 돼요.'; }

  // ── 계산 ──

  function calc(){
    var goal = money(S.goal), done = money(S.done), r = { bad: {} };
    if (!(goal > 0)) r.bad.goal = 1;
    if (!(done >= 0)) r.bad.done = 1;
    var d = S.date, p = d.split('-'), first = p[0] + '-' + p[1] + '-01';
    var last = NDT.dayKey(new Date(+p[0], +p[1], 0).getTime());
    var cut = S.basis === 'today' ? d : NDT.addDays(d, -1);        // 실적에 들어간 마지막 날
    var passRaw = NDT.diffDays(first, cut) >= 0 ? countWork(first, cut, S.off) : 0;
    var remRaw = NDT.diffDays(NDT.addDays(cut, 1), last) >= 0 ? countWork(NDT.addDays(cut, 1), last, S.off) : 0;
    r.pass = Math.max(0, passRaw - int0(S.hp)); r.rem = Math.max(0, remRaw - int0(S.hr)); r.all = r.pass + r.rem;
    r.month = +p[1]; r.lastDay = +last.slice(8);
    if (r.bad.goal || r.bad.done) return r;
    r.ok = true; r.goal = goal; r.done = done;
    r.rate = done / goal; r.left = Math.max(0, goal - done);
    r.prog = r.all ? r.pass / r.all : 0;
    r.need = r.rem ? r.left / r.rem : null;
    r.avg = r.pass ? done / r.pass : null;
    r.fore = r.avg != null ? done + r.avg * r.rem : null;
    r.foreRate = r.fore != null ? r.fore / goal : null;
    r.times = r.need != null && r.avg ? r.need / r.avg : null;
    return r;
  }
  function verdict(r){
    var u = S.unit;
    if (r.done >= r.goal) return { cls: 'mf-good', t: '목표를 넘었어요 — ' + fmt(r.done - r.goal, u) + ' 초과(' + pct(r.rate) + ')' };
    if (!r.rem) return { cls: 'mf-bad', t: '남은 영업일이 없어요 — 모자란 ' + (u === '원' ? '금액' : '양') + ' ' + fmt(r.left, u) };
    if (r.fore == null) return { cls: 'mf-mid', t: '아직 지난 영업일이 없어 속도는 계산 전이에요. 남은 ' + r.rem + '일 동안 하루 ' + fmt(Math.ceil(r.need), u) + '씩 필요해요.' };
    if (r.fore >= r.goal) return { cls: 'mf-good', t: '이 속도면 월말 ' + pct(r.foreRate) + ' — 목표 달성 예상' };
    return { cls: 'mf-bad', t: '이 속도면 월말 ' + pct(r.foreRate) + ' — 하루 ' + fmt(Math.ceil(r.need - r.avg), u) + '씩 더 필요해요' };
  }

  // ── 화면 ──
  root.innerHTML =
    '<div class="mf-in ndt-noprint">' +
      '<label class="mf-f mf-wide"><span class="ndt-k">목표 이름</span><input class="ndt-in" data-k="name" maxlength="40" placeholder="예: 12월 매출 목표"></label>' +
      '<label class="mf-f"><span class="ndt-k">이번 달 목표</span><input class="ndt-in mf-num" data-k="goal" inputmode="decimal" maxlength="30" placeholder="예: 5,000만"></label>' +
      '<label class="mf-f"><span class="ndt-k">지금까지 실적</span><input class="ndt-in mf-num" data-k="done" inputmode="decimal" maxlength="30" placeholder="예: 3,120만"></label>' +
      '<label class="mf-f"><span class="ndt-k">단위</span><select class="ndt-in" data-k="unit">' + UNITS.map(function(u){ return '<option>' + u + '</option>'; }).join('') + '</select></label>' +
      '<label class="mf-f"><span class="ndt-k">기준일</span><input class="ndt-in" type="date" data-k="date"></label>' +
      '<label class="mf-f mf-wide"><span class="ndt-k">실적에 오늘 몫이 들어 있나요?</span><select class="ndt-in" data-k="basis">' + BASIS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="mf-f mf-wide"><span class="ndt-k">쉬는 요일</span><select class="ndt-in" data-k="off">' + OFFS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<fieldset class="mf-f mf-wide mf-hol"><legend class="ndt-k">그 밖에 쉬는 날(공휴일·휴무) — 직접 넣기</legend>' +
        '<label>지난 날 중 <input class="ndt-in mf-small" data-k="hp" inputmode="numeric" maxlength="2"> 일</label>' +
        '<label>남은 날 중 <input class="ndt-in mf-small" data-k="hr" inputmode="numeric" maxlength="2"> 일</label></fieldset>' +
    '</div>' +
    '<div class="mf-out">' +
      '<p class="mf-ttl"></p>' +
      '<div class="mf-main"><p class="mf-rate"><b></b><small>달성률</small></p>' +
        '<div class="mf-bar" aria-hidden="true"><span class="mf-fill"></span><span class="mf-mark"></span></div>' +
        '<p class="mf-barcap"></p></div>' +
      '<p class="mf-verdict" aria-live="polite"></p>' +
      '<dl class="mf-grid"></dl>' +
      '<p class="mf-days ndt-muted"></p>' +
    '</div>' +
    '<div class="ndt-row mf-btns ndt-noprint">' +
      '<button type="button" class="ndt-btn pri mf-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn mf-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost mf-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted mf-note ndt-noprint"></p><div class="mf-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.mf-note'), grid: $('.mf-grid') };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('[data-k]'));

  function fill(){ inputs.forEach(function(i){ i.value = S[i.dataset.k]; }); }
  function paint(){
    R = calc();
    var u = S.unit, name = S.name.trim() || (R.month + '월 목표');
    $('.mf-ttl').textContent = name + ' · ' + NDT.dateKo(S.date) + ' 기준';
    root.querySelector('[data-k="goal"]').classList.toggle('mf-err', !!R.bad.goal);
    root.querySelector('[data-k="done"]').classList.toggle('mf-err', !!R.bad.done);
    var v = $('.mf-verdict');
    if (!R.ok){
      $('.mf-rate b').textContent = '—'; $('.mf-fill').style.width = '0'; $('.mf-mark').style.left = '0'; $('.mf-barcap').textContent = '';
      v.className = 'mf-verdict mf-mid'; v.textContent = R.bad.goal ? '목표를 0보다 큰 숫자로 넣어 주세요(예: 5,000만 · 50000000).' : '실적 숫자를 읽지 못했어요(예: 3,120만 · 31200000).';
      el.grid.innerHTML = ''; $('.mf-copy').disabled = true;
    } else {
      $('.mf-copy').disabled = false;
      $('.mf-rate b').textContent = pct(R.rate);
      $('.mf-fill').style.width = Math.min(100, R.rate * 100).toFixed(1) + '%';
      $('.mf-fill').classList.toggle('mf-behind', R.rate < R.prog);
      $('.mf-mark').style.left = Math.min(100, R.prog * 100).toFixed(1) + '%';
      $('.mf-barcap').innerHTML = '막대 = 달성률 · 세로줄 = 진도율 ' + pct(R.prog) + '(영업일 ' + R.pass + '/' + R.all + '일 지남)' + (R.rate < R.prog ? ' · <b class="mf-red">진도보다 ' + pct(R.prog - R.rate) + 'p 뒤처짐</b>' : '');
      var vd = verdict(R); v.className = 'mf-verdict ' + vd.cls; v.textContent = vd.t;
      var cells = [
        ['목표', fmt(R.goal, u)], ['지금까지 실적', fmt(R.done, u)],
        ['남은 ' + (u === '원' ? '금액' : '양'), R.left ? fmt(R.left, u) : '없음(달성)'],
        ['남은 영업일', R.rem + '일'],
        ['남은 날 하루 필요', R.need != null && R.left ? fmt(Math.ceil(R.need), u) : '—', 'mf-key'],
        ['지금까지 하루 평균', R.avg != null ? fmt(Math.round(R.avg), u) : '—'],
        ['이 속도면 월말', R.fore != null ? fmt(Math.round(R.fore), u) : '—', 'mf-key'],
        ['월말 예상 달성률', R.foreRate != null ? pct(R.foreRate) : '—']
      ];
      el.grid.innerHTML = cells.map(function(c){ return '<div' + (c[2] ? ' class="' + c[2] + '"' : '') + '><dt>' + c[0] + '</dt><dd>' + NDT.esc(c[1]) + '</dd></div>'; }).join('');
      if (R.times != null && R.left && R.times > 1) el.grid.insertAdjacentHTML('beforeend', '<p class="mf-times">남은 날은 지금 하루 평균의 <b>' + (Math.round(R.times * 100) / 100) + '배</b>를 팔아야 해요.</p>');
    }
    var offTxt = OFFS.filter(function(o){ return o[0] === S.off; })[0][1];
    $('.mf-days').textContent = R.month + '월 영업일 ' + R.all + '일(' + offTxt + (int0(S.hp) + int0(S.hr) ? ' · 쉬는 날 ' + (int0(S.hp) + int0(S.hr)) + '일 뺌' : '') + ') · 지난 ' + R.pass + '일 · 남은 ' + R.rem + '일(' + (S.basis === 'today' ? '내일' : '오늘') + '부터)';
  }
  function summary(){
    var u = S.unit, r = R, name = S.name.trim() || (r.month + '월 목표');
    var L = ['[' + name + '] ' + NDT.dateKo(S.date) + ' 기준', '달성률 ' + pct(r.rate) + '(' + fmt(r.done, u) + ' / ' + fmt(r.goal, u) + ') · 진도율 ' + pct(r.prog)];
    if (r.left) L.push('남은 영업일 ' + r.rem + '일 · 하루 필요 ' + (r.need != null ? fmt(Math.ceil(r.need), u) : '—') + ' · 지금 하루 평균 ' + (r.avg != null ? fmt(Math.round(r.avg), u) : '—'));
    if (r.fore != null) L.push('이 속도면 월말 ' + fmt(Math.round(r.fore), u) + '(' + pct(r.foreRate) + ')');
    return L.join('\n');
  }

  inputs.forEach(function(i){
    i.addEventListener(i.tagName === 'SELECT' || i.type === 'date' ? 'change' : 'input', function(){
      var k = i.dataset.k, v = i.value;
      if (k === 'date' && !okDate(v)) return;
      if (k === 'hp' || k === 'hr') v = v.replace(/[^\d]/g, '').slice(0, 2);
      S[k] = v; S.ex = 0; paint(); save();
    });
  });
  $('.mf-copy').addEventListener('click', function(){ if (R && R.ok) NDT.copy(summary(), { btn: this, fallbackParent: $('.mf-fbw') }); });
  $('.mf-print').addEventListener('click', function(){ NDT.print(root, S.name.trim() || '월말 마감 예상'); });
  $('.mf-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; fill(); paint(); save(); });
  });
  store.onChange(function(){ S = load(); fill(); paint(); });
  NDT.onNewDay(function(){ if (S.ex){ S = sample(); fill(); paint(); } });

  fill(); paint(); save();
});
