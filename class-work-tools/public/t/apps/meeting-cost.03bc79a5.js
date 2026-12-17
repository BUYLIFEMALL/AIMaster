/* 회의 비용 계산기 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   참석자 줄(그룹 이름·인원·1인 시간당 비용) 더하기·지우기 · 「연봉으로 어림」(연봉 ÷ 1년 일하는 시간, 기본 2,080시간)
   회의 길이(분)·반복(한 번만·매주·격주·매월·직접 횟수) → 1번 비용(크게)·1분당·한 달·1년 어림·참석 인원·사람 시간
   「줄여 보면」: n분 줄이기 · 어느 그룹에서 n명 빠지기 · 둘 다 → 1번·1년 아끼는 금액과 시간
   「회의 중 켜 두기」: 시작 → 지금까지 쓴 비용이 1초마다(NDT.now() 차이) · 멈춤·다시 시작·처음으로 · 정한 길이를 넘으면 「예정보다 n분 넘었어요」 · 크게 보기
   공유 글 복사(만 원 단위 반올림 + 「어림」) · 이 브라우저에만 저장 · 새로 계산 · 예시로 되돌리기 · 다른 탭과 맞춤
   개인 연봉을 적어 두는 도구가 아님 — 그룹 평균으로 어림만 */
NDT.register('meeting-cost', function(root, NDT){
  var store = NDT.store('meeting-cost');
  var MAXR = 10, EX = '(예시)';
  var REP = [['1', '한 번만'], ['w', '매주'], ['2w', '격주'], ['m', '매월'], ['c', '직접 횟수']];
  var REPN = { '1': 1, w: 52, '2w': 26, m: 12 }, REPW = { '1': '한 번만', w: '매주', '2w': '격주', m: '매월', c: '직접 횟수' };

  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  // 「50,000」「5만」「3만 5천원」「2.5만」「5천만」 같은 글 → 숫자(못 읽으면 null) — 음수·한자 숫자(삼만)는 못 읽음
  var KU = { '백': 100, '천': 1000, '만': 10000, '억': 100000000 };
  function num(v){
    var s = String(v == null ? '' : v).replace(/[\s,원명분번]/g, '');
    if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
    if (!/^(\d+(\.\d+)?|[백천만억])+$/.test(s)) return null;
    var t = s.match(/\d+(?:\.\d+)?|[백천만억]/g), n = null, small = 0, total = 0;
    for (var i = 0; i < t.length; i++){
      var u = KU[t[i]];
      if (!u){ if (n !== null) return null; n = Number(t[i]); }
      else if (u < 10000){ small += (n === null ? 1 : n) * u; n = null; }
      else { total += ((small + (n || 0)) || 1) * u; small = 0; n = null; }
    }
    return total + small + (n || 0);
  }
  function int(v, lo, hi, def){ var n = typeof v === 'number' ? v : num(v); if (n == null || !isFinite(n)) return def; n = Math.round(n); return Math.min(hi, Math.max(lo, n)); }
  // 어림 금액: 10만 원부터 만 원 단위 반올림 · 1만~10만 원은 천 원 단위(「2만 5천 원」) · 1만 원 안 되면 백 원 단위 · 「1억 2,000만 원」·「1조 2억 원」
  function man(n){
    n = Math.max(0, Math.round(Number(n) || 0)); if (!n) return '0원';
    if (n < 9950) return NDT.won(Math.round(n / 100) * 100 || n) + '원';
    if (n < 99500){ var k = Math.round(n / 1000), a = Math.floor(k / 10), b = k % 10; return a + '만' + (b ? ' ' + b + '천' : '') + ' 원'; }
    var m = Math.round(n / 10000);
    if (m >= 100000000){ var j = Math.floor(m / 100000000), q = Math.round((m % 100000000) / 10000); return NDT.won(j) + '조' + (q ? ' ' + NDT.won(q) + '억' : '') + ' 원'; }
    if (m >= 10000){ var e = Math.floor(m / 10000), r = m % 10000; return NDT.won(e) + '억' + (r ? ' ' + NDT.won(r) + '만' : '') + ' 원'; }
    return NDT.won(m) + '만 원';
  }
  // 그룹 줄의 「시간당 ○」은 입력에서 바로 나온 값 — 천 원 단위로 떨어지면 그대로(「10만 5천 원」), 아니면 어림
  function manX(n){ n = Math.round(Number(n) || 0); if (n < 10000 || n % 1000 || n >= 100000000) return man(n); var a = Math.floor(n / 10000), b = (n % 10000) / 1000; return NDT.won(a) + '만' + (b ? ' ' + b + '천' : '') + ' 원'; }
  function yak(n){ return Math.round(n) > 0 ? '약 ' + man(n) : '0원'; }
  function times(n){ var t = Math.round(n * 10) / 10; return (t % 1 ? t.toFixed(1) : String(t)) + '번'; }
  function okId(s){ return /^[a-z0-9]{4,24}$/.test(String(s || '')); }

  // ── 상태 ──
  function mkR(x){ x = x && typeof x === 'object' ? x : {}; return { id: okId(x.id) ? String(x.id) : NDT.uid(), g: one(x.g, 20), n: int(x.n, 0, 999, 1), c: int(x.c, 0, 9999999, 0), ex: x.ex ? 1 : 0 }; }
  function freshLive(){ return { on: 0, at: 0, acc: 0 }; }
  function sample(){
    var rows = [{ g: '팀장', n: 1, c: 50000, ex: 1 }, { g: '과장·대리', n: 2, c: 40000, ex: 1 }, { g: '사원', n: 3, c: 30000, ex: 1 }].map(mkR);
    return { title: EX + ' 영업지원팀 주간 회의', rows: rows, len: 60, rep: 'w', per: 52, cut: 30, cutG: rows[2].id, cutN: 1, hours: 2080, live: freshLive() };
  }
  function blank(){ var r = mkR({ g: '', n: 1, c: 0 }); return { title: '', rows: [r], len: 60, rep: 'w', per: 52, cut: 0, cutG: r.id, cutN: 0, hours: st ? st.hours : 2080, live: freshLive() }; }
  function rowOf(o, id){ for (var k = 0; k < o.rows.length; k++) if (o.rows[k].id === id) return o.rows[k]; return null; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.rows)) return sample();
    var rows = s.rows.slice(0, MAXR).map(mkR); if (!rows.length) rows.push(mkR());
    var lv = s.live && typeof s.live === 'object' ? s.live : {}, now = NDT.now();
    var o = { title: one(s.title, 60), rows: rows, len: int(s.len, 1, 600, 60), rep: REPW.hasOwnProperty(s.rep) ? s.rep : 'w', per: int(s.per, 1, 1000, 52),
      cut: int(s.cut, 0, 600, 0), cutG: String(s.cutG || ''), cutN: int(s.cutN, 0, 999, 0), hours: int(s.hours, 100, 8784, 2080),
      live: { on: lv.on ? 1 : 0, at: Number(lv.at) || 0, acc: Math.max(0, Number(lv.acc) || 0) } };
    if (o.live.on && !(o.live.at > 0 && o.live.at <= now + 1000)) o.live = { on: 0, at: 0, acc: o.live.acc };
    if (!rowOf(o, o.cutG)) o.cutG = rows[rows.length - 1].id;
    return o;
  }
  function plain(){
    return { v: 1, title: st.title, rows: st.rows.map(function(r){ return { id: r.id, g: r.g, n: r.n, c: r.c, ex: r.ex }; }), len: st.len, rep: st.rep, per: st.per,
      cut: st.cut, cutG: st.cutG, cutN: st.cutN, hours: st.hours, live: st.live };
  }
  var saveOk = true;
  function save(){
    var ok = store.set(plain());
    if (ok !== saveOk){ saveOk = ok; el.foot.textContent = ok ? FOOT : '이 창에서는 저장이 막혀 있어요(사생활 보호 창 등). 창을 닫기 전에 「공유 글 복사」로 옮겨 두세요.'; el.foot.classList.toggle('bad', !ok); }
  }
  function hasEx(){ return st.title.indexOf(EX) >= 0 || st.rows.some(function(r){ return r.ex; }); }

  // ── 계산 ──
  function calc(){
    var people = 0, ph = 0;
    st.rows.forEach(function(r){ people += r.n; ph += r.n * r.c; });
    var once = st.rep === '1', yr = st.rep === 'c' ? st.per : REPN[st.rep], o1 = ph * st.len / 60;
    var cr = rowOf(st, st.cutG), cm = Math.min(st.cut, st.len), cn = cr ? Math.min(st.cutN, cr.n) : 0, crc = cr ? cr.c : 0;
    var after = (ph - cn * crc) * (st.len - cm) / 60;
    return { people: people, ph: ph, once: once, yr: yr, one: o1, perMin: ph / 60, month: o1 * yr / 12, year: o1 * yr, pm: people * st.len,
      cm: cm, cr: cr, cn: cn, sT: ph * cm / 60, sP: cn * crc * st.len / 60, sB: o1 - after,
      tPM: people * cm, pPM: cn * st.len, bPM: people * st.len - (people - cn) * (st.len - cm) };
  }
  function gname(r){ return r && r.g.trim() ? r.g.trim() : '이 그룹'; }

  // 공유 글 — 금액은 만 원 단위 반올림 + 「어림」
  function text(){
    var c = calc(), L = [], t = st.title.trim();
    L.push('이번 ' + (t || '회의') + ': ' + c.people + '명 × ' + st.len + '분 = ' + yak(c.one) + '(어림)');
    if (!c.once) L.push('1년이면(' + (st.rep === 'c' ? st.per + '번' : REPW[st.rep]) + ') ' + yak(c.year) + ' · 사람 시간 ' + NDT.dur(c.pm * c.yr));
    if (c.cm > 0 && c.sT > 0) L.push((c.cm >= st.len ? '이 회의를 없애면' : (st.len - c.cm) + '분으로 줄이면') + (c.once ? ' ' : ' 1년 ') + yak(c.once ? c.sT : c.sT * c.yr) + ' 아낌');
    if (c.cn > 0 && c.sP > 0) L.push(gname(c.cr) + ' ' + c.cn + '명이 빠지면' + (c.once ? ' ' : ' 1년 ') + yak(c.once ? c.sP : c.sP * c.yr) + ' 아낌');
    L.push('※ 그룹 평균 시간당 비용으로 어림한 값이에요.');
    return L.join('\n');
  }

  // ── 화면 ──
  var st = load();
  root.innerHTML =
    '<div class="mc">' +
      '<p class="mc-note"><b>예시</b><span>연습용 회의예요. 내 회의와 그룹별 시간당 비용으로 고쳐 보세요.</span></p>' +
      '<label class="mc-f"><span class="ndt-k">회의 이름</span><input class="ndt-in mc-title" maxlength="60" autocomplete="off" placeholder="예: 영업지원팀 주간 회의"></label>' +
      '<div class="mc-sec">' +
        '<p class="mc-h">참석자 <small>개인 이름·연봉 대신 그룹 평균으로 어림해요</small></p>' +
        '<ul class="mc-rows" aria-label="참석 그룹"></ul>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn sm mc-add">+ 그룹 추가</button><span class="ndt-muted mc-lim" hidden>그룹은 ' + MAXR + '개까지 넣을 수 있어요</span></div>' +
        '<details class="mc-wage"><summary>연봉으로 시간당 비용 어림하기</summary><div class="mc-wb">' +
          '<label class="mc-wf"><span class="ndt-k">어느 그룹에 넣을까요</span><select class="ndt-in mc-wg"></select></label>' +
          '<div class="mc-w2">' +
            '<label class="mc-wf"><span class="ndt-k">그룹 평균 연봉</span><span class="mc-u"><input class="ndt-in mc-wy" inputmode="numeric" autocomplete="off" placeholder="만 원 단위 숫자"><i>만 원</i></span></label>' +
            '<label class="mc-wf"><span class="ndt-k">1년 일하는 시간</span><span class="mc-u"><input class="ndt-in mc-wh" inputmode="numeric" autocomplete="off"><i>시간</i></span></label>' +
          '</div>' +
          '<p class="ndt-muted mc-wn">기본 2,080시간 = 주 40시간 × 52주. 회사 기준이 다르면 바꾸세요.</p>' +
          '<div class="mc-wr"><p class="mc-wv" aria-live="polite"></p><button type="button" class="ndt-btn sm acc mc-wgo" disabled>이 값 넣기</button></div>' +
          '<p class="mc-wt">회사 기준 인건비(시간당 단가)가 있으면 그 값을 쓰세요. 연봉만 나눈 값이라 회사가 내는 보험료·복리비는 빠져 있어요.</p>' +
        '</div></details>' +
      '</div>' +
      '<div class="mc-when">' +
        '<label class="mc-f"><span class="ndt-k">회의 길이</span><span class="mc-u"><input class="ndt-in mc-len" type="number" min="1" max="600" step="5" inputmode="numeric"><i>분</i></span></label>' +
        '<label class="mc-f"><span class="ndt-k">반복</span><select class="ndt-in mc-rep">' + REP.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="mc-f mc-perf" hidden><span class="ndt-k">1년에 몇 번</span><span class="mc-u"><input class="ndt-in mc-per" type="number" min="1" max="1000" inputmode="numeric"><i>번</i></span></label>' +
      '</div>' +
      '<p class="ndt-muted mc-perh" hidden>예: 매일 아침 회의면 주 5번 × 52주 = 260번</p>' +
      '<div class="mc-out" aria-live="polite"></div>' +
      '<section class="mc-cut" aria-label="줄여 보면">' +
        '<p class="mc-h">줄여 보면 <small>무엇을 줄이면 얼마나 아끼는지</small></p>' +
        '<div class="mc-cbox">' +
          '<p class="mc-cq"><span>회의를</span><input class="ndt-in mc-cm" type="number" min="0" max="600" step="5" inputmode="numeric" aria-label="줄일 시간(분)"><span>분 줄이면</span></p>' +
          '<p class="mc-cr mc-crt"></p>' +
        '</div>' +
        '<div class="mc-cbox">' +
          '<p class="mc-cq"><select class="ndt-in mc-cg" aria-label="빠질 그룹"></select><span>에서</span><span class="mc-cq2"><input class="ndt-in mc-cn" type="number" min="0" max="999" inputmode="numeric" aria-label="빠질 인원(명)"><span>명 빠지면</span></span></p>' +
          '<p class="mc-cr mc-crp"></p>' +
        '</div>' +
        '<p class="mc-cb"></p>' +
      '</section>' +
      '<section class="mc-live" aria-label="회의 중 켜 두기">' +
        '<p class="mc-h">회의 중 켜 두기 <small>지금까지 쓴 비용이 1초마다 올라가요</small></p>' +
        '<div class="mc-lv">' +
          '<p class="mc-lt"></p>' +
          '<p class="mc-lk">지금까지 쓴 비용 <small>(어림)</small></p>' +
          '<p class="mc-ln" role="timer" aria-live="off">0원</p>' +
          '<p class="mc-le"><span class="mc-el">00:00</span> <span class="mc-ep"></span></p>' +
          '<p class="mc-lo" aria-live="polite"></p>' +
        '</div>' +
        '<div class="mc-lb"><button type="button" class="ndt-btn pri mc-go">시작</button><button type="button" class="ndt-btn mc-reset">처음으로</button><button type="button" class="ndt-btn mc-big">크게 보기</button></div>' +
      '</section>' +
      '<div class="mc-btns">' +
        '<button type="button" class="ndt-btn pri mc-copy">공유 글 복사</button>' +
        '<button type="button" class="ndt-btn mc-new">새로 계산</button>' +
        '<button type="button" class="ndt-btn ghost mc-sample">예시로 되돌리기</button>' +
      '</div>' +
      '<div class="mc-fbp"></div>' +
      '<p class="mc-msg" aria-live="polite"><span class="mc-msgt"></span><button type="button" class="ndt-btn sm mc-undo" hidden>되돌리기</button></p>' +
      '<details class="mc-pv"><summary>복사될 글 미리 보기</summary><pre class="mc-pre"></pre></details>' +
      '<p class="ndt-muted mc-foot"></p>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.mc-note'), title: $('.mc-title'), rows: $('.mc-rows'), add: $('.mc-add'), lim: $('.mc-lim'), wage: $('.mc-wage'), wg: $('.mc-wg'), wy: $('.mc-wy'), wh: $('.mc-wh'),
    wv: $('.mc-wv'), wgo: $('.mc-wgo'), len: $('.mc-len'), rep: $('.mc-rep'), perf: $('.mc-perf'), per: $('.mc-per'), perh: $('.mc-perh'), out: $('.mc-out'),
    cm: $('.mc-cm'), cg: $('.mc-cg'), cn: $('.mc-cn'), crt: $('.mc-crt'), crp: $('.mc-crp'), cb: $('.mc-cb'),
    lt: $('.mc-lt'), ln: $('.mc-ln'), elp: $('.mc-el'), ep: $('.mc-ep'), lo: $('.mc-lo'), go: $('.mc-go'), reset: $('.mc-reset'), big: $('.mc-big'),
    copy: $('.mc-copy'), fbp: $('.mc-fbp'), msgt: $('.mc-msgt'), undo: $('.mc-undo'), pre: $('.mc-pre'), foot: $('.mc-foot') };
  var FOOT = '그룹 평균으로 어림만 해요 — 개인 연봉을 적어 두는 도구가 아니에요. 적은 내용은 이 브라우저에만 저장돼요.';
  el.foot.textContent = FOOT;

  function rowHtml(r, k){
    var no = k + 1, g = r.g.trim() ? r.g.trim() : '그룹 ' + no;
    return '<li class="mc-r" data-id="' + r.id + '">' +
      '<div class="mc-r1">' +
        '<input class="ndt-in mc-g" maxlength="20" autocomplete="off" aria-label="그룹 ' + no + ' 이름" placeholder="예: 팀장 · 사원" value="' + NDT.esc(r.g) + '">' +
        '<span class="mc-nw"><input class="ndt-in mc-n" type="number" min="0" max="999" inputmode="numeric" aria-label="' + NDT.esc(g) + ' 인원(명)" value="' + r.n + '"><i>명</i></span>' +
        '<button type="button" class="ndt-btn sm ghost mc-del" aria-label="' + NDT.esc(g) + ' 지우기">✕</button>' +
      '</div>' +
      '<div class="mc-r2">' +
        '<span class="mc-cl">1인 시간당</span>' +
        '<span class="mc-u mc-cw"><input class="ndt-in mc-c" inputmode="numeric" autocomplete="off" aria-label="' + NDT.esc(g) + ' 한 사람 시간당 비용(원)" placeholder="0" value="' + (r.c ? NDT.won(r.c) : '') + '"><i>원</i></span>' +
        '<em class="mc-ex"' + (r.ex ? '' : ' hidden') + '>(예시)</em>' +
        '<span class="mc-sub"></span>' +
      '</div>' +
    '</li>';
  }
  function renderRows(){
    el.rows.innerHTML = st.rows.map(rowHtml).join('');
    el.lim.hidden = st.rows.length < MAXR; el.add.disabled = st.rows.length >= MAXR;
  }
  // 그룹 고르는 칸(줄여 보면 · 연봉 어림) — 이름이 바뀌면 글자만
  function groupOpts(sel, val){
    var html = st.rows.map(function(r, k){ return '<option value="' + r.id + '">' + NDT.esc(r.g.trim() || '그룹 ' + (k + 1)) + '</option>'; }).join('');
    if (sel.__h !== html){ sel.innerHTML = html; sel.__h = html; }
    sel.value = val && rowOf(st, val) ? val : st.rows[st.rows.length - 1].id;
  }
  function side(){
    var c = calc();
    el.note.hidden = !hasEx();
    // 그룹 줄마다 시간당 합계
    Array.prototype.forEach.call(el.rows.children, function(li, k){
      var r = st.rows[k]; if (!r) return;
      var sub = li.querySelector('.mc-sub'), ex = li.querySelector('.mc-ex');
      sub.textContent = r.c && r.n ? '→ ' + r.n + '명이면 시간당 ' + manX(r.n * r.c) : r.n ? '→ 시간당 비용을 적어 주세요' : '→ 0명';
      sub.classList.toggle('need', !r.c && r.n > 0);
      ex.hidden = !r.ex;
      var g = r.g.trim() || '그룹 ' + (k + 1);   // 이름을 고치면 화면 읽기용 이름표도 따라감
      li.querySelector('.mc-n').setAttribute('aria-label', g + ' 인원(명)'); li.querySelector('.mc-c').setAttribute('aria-label', g + ' 한 사람 시간당 비용(원)');
      var del = li.querySelector('.mc-del'); if (del.dataset.ndtArm !== '1') del.setAttribute('aria-label', g + ' 지우기');
    });
    // 결과
    var main = c.ph > 0 ? yak(c.one) : '0원';
    var h = '<div class="mc-o1"><span class="mc-ok">이번 회의 1번 비용 <small>(어림)</small></span><b class="mc-onen">' + main + '</b>' +
      (c.one >= 10000 ? '<span class="mc-exact">' + NDT.won(c.one) + '원</span>' : '') + '</div>';
    if (!c.people) h += '<p class="mc-o0">참석 인원을 적으면 비용이 나와요.</p>';
    else if (!c.ph) h += '<p class="mc-o0">그룹마다 1인 시간당 비용을 적으면 금액이 나와요.</p>';
    h += '<ul class="mc-o2">' +
      '<li><span>1분당</span><b>' + NDT.won(c.perMin) + '원</b></li>' +
      '<li><span>사람 시간</span><b>' + c.people + '명 × ' + NDT.dur(st.len) + ' = ' + NDT.dur(c.pm) + '</b></li>' +
      (c.once ? '<li class="mc-o1x"><span>한 달·1년</span><b class="mc-dim">한 번만 하는 회의예요</b></li>' :
        '<li><span>한 달 어림</span><b>' + yak(c.month) + '</b><small>' + (st.rep === 'c' ? '1년 ' + st.per + '번' : REPW[st.rep]) + ' · 한 달 ' + times(c.yr / 12) + '</small></li>' +
        '<li><span>1년 어림</span><b>' + yak(c.year) + '</b><small>' + c.yr + '번 · 사람 시간 ' + NDT.dur(c.pm * c.yr) + '</small></li>') +
    '</ul>';
    if (el.out.__h !== h){ el.out.innerHTML = h; el.out.__h = h; }
    // 줄여 보면
    groupOpts(el.cg, st.cutG);
    var yr = c.once ? 1 : c.yr;
    function nb(t){ return '<span class="mc-nb">' + t + '</span>'; }
    function save3(head, one, pm){ return [head, nb('1번 <b>' + yak(one) + '</b>')].concat(c.once ? [] : [nb('1년 <b>' + yak(one * yr) + '</b>')]).concat([nb('사람 시간 ' + (c.once ? '' : '1년 ') + NDT.dur(pm * yr) + ' 아껴요')]).join(' · '); }
    el.crt.innerHTML = c.cm > 0 ? save3(nb('→ ' + (c.cm >= st.len ? '회의를 없애면' : (st.len - c.cm) + '분 회의')), c.sT, c.tPM) : '→ 줄일 분을 적어 보세요';
    var over = c.cr && st.cutN > c.cr.n;
    el.crp.innerHTML = c.cn > 0 ? save3(nb('→ ' + c.cn + '명 빠짐'), c.sP, c.pPM) +
      (over ? '<span class="mc-cw2">(' + NDT.esc(gname(c.cr)) + '은 ' + c.cr.n + '명이라 ' + c.cn + '명까지만 셌어요)</span>' : '')
      : '→ 꼭 오지 않아도 되는 사람 수를 적어 보세요';
    var both = c.cm > 0 && c.cn > 0;
    el.cb.hidden = !both;
    if (both) el.cb.innerHTML = save3(nb('둘 다 하면 →'), c.sB, c.bPM).replace('→</span> · ', '→</span> ');
    // 연봉 어림 대상
    groupOpts(el.wg, el.wg.value);
    wageCalc();
    el.pre.textContent = text();
    live();
  }
  function all(){
    el.title.value = st.title; el.len.value = st.len; el.rep.value = st.rep; el.per.value = st.per; el.cm.value = st.cut; el.cn.value = st.cutN;
    el.wh.value = NDT.won(st.hours);
    el.perf.hidden = el.perh.hidden = st.rep !== 'c';
    renderRows(); el.wg.__h = ''; el.cg.__h = ''; side(); loop();
  }
  function changed(){ save(); side(); }

  // 알림 한 줄 + 「되돌리기」(그룹 지우기 직후 12초)
  var undoSnap = null, msgTimer = 0;
  function say(t, snap, warn){
    el.msgt.textContent = t; el.msgt.classList.toggle('warn', !!warn && warn !== 'note'); el.msgt.classList.toggle('note', warn === 'note'); undoSnap = snap || null; el.undo.hidden = !undoSnap;
    clearTimeout(msgTimer); msgTimer = setTimeout(function(){ el.msgt.textContent = ''; el.undo.hidden = true; undoSnap = null; }, 12000);
  }
  el.undo.addEventListener('click', function(){
    if (!undoSnap) return;
    st.rows = undoSnap.rows.map(mkR); st.cutG = undoSnap.cutG; undoSnap = null; save(); renderRows(); side(); say('되돌렸어요.');
  });

  // ── 머리 칸 · 회의 길이 · 반복 ──
  el.title.addEventListener('input', function(){ st.title = one(el.title.value, 60); changed(); });
  el.len.addEventListener('input', function(){ var v = int(el.len.value, 1, 600, null); if (v != null && String(el.len.value).trim() !== '' && Number(el.len.value) >= 1){ st.len = v; changed(); } });
  el.len.addEventListener('change', function(){ var v = Number(el.len.value); st.len = el.len.value === '' || !isFinite(v) || v < 1 ? st.len : Math.min(600, Math.round(v)); el.len.value = st.len; changed(); });
  el.rep.addEventListener('change', function(){ st.rep = REPW.hasOwnProperty(el.rep.value) ? el.rep.value : 'w'; el.perf.hidden = el.perh.hidden = st.rep !== 'c'; changed(); if (st.rep === 'c') el.per.focus(); });
  el.per.addEventListener('input', function(){ var v = Number(el.per.value); if (el.per.value !== '' && isFinite(v) && v >= 1){ st.per = Math.min(1000, Math.round(v)); changed(); } });
  el.per.addEventListener('change', function(){ el.per.value = st.per; });

  // ── 그룹 줄 ──
  root.addEventListener('input', function(e){
    var t = e.target, li = t.closest ? t.closest('.mc-r') : null; if (!li) return;
    var r = rowOf(st, li.getAttribute('data-id')); if (!r) return;
    if (t.classList.contains('mc-g')) r.g = one(t.value, 20);
    else if (t.classList.contains('mc-n')){ var v = Number(t.value); if (t.value === '' || !isFinite(v) || v < 0) return; r.n = Math.min(999, Math.round(v)); }
    else if (t.classList.contains('mc-c')){ var c = num(t.value); if (t.value.trim() === '') c = 0; if (c == null) return; r.c = Math.min(9999999, Math.round(c)); r.ex = 0; }
    else return;
    changed();
  });
  root.addEventListener('change', function(e){
    var t = e.target, li = t.closest ? t.closest('.mc-r') : null; if (!li) return;
    var r = rowOf(st, li.getAttribute('data-id')); if (!r) return;
    if (t.classList.contains('mc-n')){ if (t.value === '' || !(Number(t.value) >= 0)){ if (/-/.test(t.value) || Number(t.value) < 0) say('인원은 0명 이상으로 적어 주세요.', null, true); } t.value = r.n; }
    else if (t.classList.contains('mc-c')){ if (t.value.trim() !== '' && num(t.value) == null) say('시간당 비용은 숫자로 적어 주세요(예: 30,000).', null, true); t.value = r.c ? NDT.won(r.c) : ''; }
  });
  el.add.addEventListener('click', function(){
    if (st.rows.length >= MAXR){ say('그룹은 ' + MAXR + '개까지 넣을 수 있어요.', null, true); return; }
    st.rows.push(mkR({ g: '', n: 1, c: 0 })); save(); renderRows(); side();
    var g = el.rows.lastElementChild && el.rows.lastElementChild.querySelector('.mc-g'); if (g) g.focus();
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.mc-del') : null; if (!b || !root.contains(b)) return;
    var li = b.closest('.mc-r'), id = li.getAttribute('data-id'), k = -1;
    st.rows.forEach(function(r, i){ if (r.id === id) k = i; }); if (k < 0) return;
    var snap = { rows: st.rows.map(function(r){ return { id: r.id, g: r.g, n: r.n, c: r.c, ex: r.ex }; }), cutG: st.cutG }, name = st.rows[k].g.trim();
    if (st.rows.length > 1) st.rows.splice(k, 1); else st.rows[0] = mkR({ g: '', n: 1, c: 0 });
    if (!rowOf(st, st.cutG)) st.cutG = st.rows[st.rows.length - 1].id;
    save(); renderRows(); side();
    var dels = el.rows.querySelectorAll('.mc-del'); if (e.detail === 0) (dels[Math.min(k, dels.length - 1)] || el.add).focus();
    say((name ? '「' + name + '」' : '그룹 ' + (k + 1)) + ' 줄을 지웠어요.', snap);
  });
  // Enter: 그룹 이름 → 인원 → 시간당 비용 → 다음 줄 이름
  root.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    var t = e.target, li = t.closest ? t.closest('.mc-r') : null; if (!li || t.tagName !== 'INPUT') return;
    e.preventDefault();
    if (t.classList.contains('mc-g')) li.querySelector('.mc-n').focus();
    else if (t.classList.contains('mc-n')) li.querySelector('.mc-c').focus();
    else { var nx = li.nextElementSibling; if (nx) nx.querySelector('.mc-g').focus(); else t.blur(); }
  });

  // ── 연봉으로 어림 ──
  // 연봉 칸은 만 원 단위 — 「5,000만원」「50,000,000」「5천만」처럼 원으로 적은 값(10만 이상)은 만 원으로 바꿔 읽음
  function wageMan(v){ var y = num(v); return y != null && y >= 100000 ? y / 10000 : y; }
  function wageCalc(){
    var y = wageMan(el.wy.value), hrs = int(el.wh.value, 100, 8784, null), r = rowOf(st, el.wg.value);
    if (y == null || !y){ el.wv.textContent = '연봉(만 원)을 적으면 시간당 비용이 나와요.'; el.wgo.disabled = true; return null; }
    if (!hrs){ el.wv.textContent = '1년 일하는 시간을 적어 주세요.'; el.wgo.disabled = true; return null; }
    var v = Math.round(y * 10000 / hrs / 100) * 100;
    el.wv.innerHTML = NDT.won(y) + '만 원 ÷ ' + NDT.won(hrs) + '시간 → 시간당 약 <b>' + NDT.won(v) + '원</b>';
    el.wgo.disabled = !r || !v;
    return v;
  }
  el.wy.addEventListener('input', wageCalc);
  el.wg.addEventListener('change', wageCalc);
  el.wh.addEventListener('input', function(){ var h = int(el.wh.value, 100, 8784, null); if (h){ st.hours = h; save(); } wageCalc(); });
  el.wh.addEventListener('change', function(){ el.wh.value = NDT.won(st.hours); wageCalc(); });
  el.wy.addEventListener('change', function(){ var y = wageMan(el.wy.value); if (y != null) el.wy.value = NDT.won(y); });
  el.wgo.addEventListener('click', function(){
    var v = wageCalc(), r = rowOf(st, el.wg.value); if (!v || !r) return;
    r.c = Math.min(9999999, v); r.ex = 0; save(); renderRows(); side();
    say('「' + gname(r) + '」 1인 시간당 비용에 ' + NDT.won(v) + '원을 넣었어요.');
  });

  // ── 줄여 보면 ──
  el.cm.addEventListener('input', function(){ var v = Number(el.cm.value); if (el.cm.value !== '' && isFinite(v) && v >= 0){ st.cut = Math.min(600, Math.round(v)); changed(); } });
  el.cm.addEventListener('change', function(){ if (Number(el.cm.value) < 0) say('줄일 시간은 0분 이상으로 적어 주세요.', null, true); if (st.cut > st.len){ st.cut = st.len; changed(); } el.cm.value = st.cut; });
  el.cg.addEventListener('change', function(){ st.cutG = el.cg.value; changed(); });
  el.cn.addEventListener('input', function(){ var v = Number(el.cn.value); if (el.cn.value !== '' && isFinite(v) && v >= 0){ st.cutN = Math.min(999, Math.round(v)); changed(); } });
  el.cn.addEventListener('change', function(){ if (Number(el.cn.value) < 0) say('빠질 인원은 0명 이상으로 적어 주세요.', null, true); el.cn.value = st.cutN; });

  // ── 회의 중 켜 두기 — 시각은 NDT.now() 차이로(다른 탭에 가 있어도 정확하게) ──
  var stopLoop = null;
  function elapsed(){ var L = st.live; return L.acc + (L.on ? Math.max(0, NDT.now() - L.at) : 0); }
  function live(){
    var c = calc(), ms = elapsed(), cost = c.ph * ms / 3600000, planMs = st.len * 60000, over = ms - planMs, L = st.live;
    var lt = NDT.won(Math.floor(cost)) + '원'; el.ln.textContent = lt; el.ln.style.setProperty('--mcd', lt.length);
    el.elp.textContent = NDT.fmt(ms);
    el.ep.textContent = '지남 · 예정 ' + NDT.dur(st.len);
    var ov = over > 0;
    el.ln.classList.toggle('over', ov); root.classList.toggle('mc-over', ov);
    var lo = !ov ? '' : over < 60000 ? '예정 시간을 넘었어요' : '예정보다 ' + Math.floor(over / 60000) + '분 넘었어요';
    if (el.lo.textContent !== lo) el.lo.textContent = lo;
    el.lt.textContent = (st.title.trim() || '이번 회의') + ' · ' + c.people + '명 · 시간당 ' + yak(c.ph) + '(어림)';
    var gl = L.on ? '멈춤' : ms > 0 ? '다시 시작' : '시작';
    if (el.go.textContent !== gl && el.go.dataset.ndtArm !== '1') el.go.textContent = gl;
    el.go.classList.toggle('acc', !L.on && ms > 0);
    el.reset.disabled = !L.on && ms === 0;
    root.classList.toggle('mc-run', !!L.on);
  }
  function loop(){
    if (st.live.on && !stopLoop) stopLoop = NDT.every(1000, live);
    if (!st.live.on && stopLoop){ stopLoop(); stopLoop = null; }
  }
  el.go.addEventListener('click', function(){
    var L = st.live, now = NDT.now();
    if (L.on){ L.acc += Math.max(0, now - L.at); L.on = 0; L.at = 0; NDT.say('멈췄어요. 지금까지 ' + el.ln.textContent); }
    else { L.on = 1; L.at = now; NDT.say(L.acc ? '다시 시작했어요' : '회의 비용 재기를 시작했어요'); }
    save(); live(); loop();
  });
  el.reset.addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 0원부터', function(){ st.live = freshLive(); save(); live(); loop(); say('처음으로 돌렸어요.'); });
  });
  el.big.addEventListener('click', function(){ NDT.big(root, function(on){ el.big.textContent = on ? '작게 보기' : '크게 보기'; live(); }); });
  document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible') live(); });

  // ── 복사 · 새로 계산 · 예시로 되돌리기 ──
  el.copy.addEventListener('click', function(){
    side(); el.copy.textContent = '공유 글 복사'; el.copy.classList.remove('ndt-ok');
    NDT.copy(text(), { btn: el.copy, okText: '복사됨 · 메신저에 붙여 넣으세요', fallbackParent: el.fbp });
    if (st.rows.some(function(r){ return r.ex; })) say('복사했어요. 다만 시간당 비용이 아직 「(예시)」 값이라, 우리 회사 값으로 고치면 더 정확해요.', null, 'note');
    else if (hasEx()) say('복사했어요. 회의 이름에 「(예시)」가 남아 있어요 — 지우고 보내세요.', null, 'note');
    else if (el.msgt.classList.contains('note')) say('');   // 앞서 띄운 예시 안내가 남아 있지 않게
  });
  $('.mc-new').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st = blank(); save(); all(); say('새로 계산해요. 회의 이름과 참석 그룹부터 적어 주세요.'); el.title.focus(); });
  });
  $('.mc-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); saveOk = true; el.foot.textContent = FOOT; el.foot.classList.remove('bad'); el.wy.value = ''; all(); say('예시로 되돌렸어요.'); });
  });

  // 다른 탭에서 고치면 이 탭도 따라감(여기서는 저장하지 않음)
  store.onChange(function(){
    var a = document.activeElement, keep = null;
    if (a && root.contains(a) && a.classList){ var li = a.closest('.mc-r'); keep = { cls: ['mc-title', 'mc-len', 'mc-per', 'mc-g', 'mc-n', 'mc-c', 'mc-cm', 'mc-cn'].filter(function(c){ return a.classList.contains(c); })[0], k: li ? Array.prototype.indexOf.call(el.rows.children, li) : -1 }; }
    st = load(); all(); undoSnap = null; el.undo.hidden = true;
    if (keep && keep.cls){ var host = keep.k >= 0 ? el.rows.children[keep.k] : root, f = host && host.querySelector('.' + keep.cls); if (f) try { f.focus({ preventScroll: true }); } catch(x){} }
  });

  all();
});
