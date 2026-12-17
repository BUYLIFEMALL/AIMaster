/* 연락·방문 주기 관리판 — 실제로 쓰는 최소 기능판
   사람·곳 등록(이름 · 분류 · 주기: 매주/격주/매월/두 달/석 달/직접 일수 · 연락 방법: 전화/방문/문자 · 마지막 연락일 · 연락처·메모)
   「연락함」 → 날짜(기본 오늘)·방법·한 줄 메모를 기록하고 다음 예정일을 주기대로 다시 계산(반복) · 바로 「되돌리기」
   맨 위 「오늘 챙길 곳」(예정일이 오늘이거나 지남 · 지난 날수 빨강 · 연락 기록 없음) → 「이번 주(7일 안)」 → 「나머지」 · 마지막 연락 뒤 지난 날수
   분류로 거르기 · 찾기 · 사람마다 연락 기록 이력(최근 순, 한 건 지우기) · 엑셀 명단 붙여 넣어 한꺼번에 등록 · CSV 내보내기
   내 브라우저에만 저장 · 처음엔 오늘 기준 예시 6곳 · 예시만 지우기 · 예시로 되돌리기
   ⛔ 달력 날짜 기준(NDT.dayKey/addDays/diffDays) — 공휴일·영업일 계산 없음(대표 결정 T6) */
NDT.register('contact-cycle', function(root, NDT){
  var store = NDT.store('contact-cycle');
  var MAX = 300, MAXLOG = 100, MAXN = 40, MAXG = 20, MAXM = 120, MAXLM = 100, WEEK = 7;
  var CYC = [['w1', '매주'], ['w2', '격주'], ['m1', '매월'], ['m2', '두 달'], ['m3', '석 달'], ['d', '직접 일수']];
  var HOWS = ['전화', '방문', '문자'];
  var HOWI = { '전화': '☎', '방문': '🚶', '문자': '✉' };

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 1900 && +m[1] <= 2999 && d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n).replace(/ $/, ''); }
  function num(v, lo, hi){ v = Math.round(Number(v)); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; }
  function addMonths(key, n){
    var p = key.split('-'), y = +p[0], m = +p[1] - 1 + n, d = +p[2];
    var ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12, last = new Date(ty, tm + 1, 0).getDate();
    return NDT.dayKey(new Date(ty, tm, Math.min(d, last)).getTime());
  }
  function fd(key){ if (!key) return ''; var y = key.slice(0, 4); return (y !== today().slice(0, 4) ? y + '. ' : '') + NDT.dateKo(key); }
  function cycName(x){ if (x.c === 'd') return x.days + '일마다'; for (var i = 0; i < CYC.length; i++) if (CYC[i][0] === x.c) return CYC[i][1]; return '매월'; }
  function addCycle(key, x){
    if (x.c === 'w1') return NDT.addDays(key, 7);
    if (x.c === 'w2') return NDT.addDays(key, 14);
    if (x.c === 'm2') return addMonths(key, 2);
    if (x.c === 'm3') return addMonths(key, 3);
    if (x.c === 'd') return NDT.addDays(key, x.days);
    return addMonths(key, 1);
  }
  function lastOf(x){ return x.log.length ? x.log[0].d : x.l0; }
  function sortLog(log){ return log.sort(function(a, b){ return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; }); }

  function mk(o){
    var c = CYC.some(function(p){ return p[0] === o.c; }) ? o.c : 'm1';
    return { id: NDT.uid(), n: o.n, g: o.g || '', c: c, days: num(o.days || 30, 1, 365), h: HOWS.indexOf(o.h) >= 0 ? o.h : '전화',
      l0: okDate(o.l0) ? o.l0 : '', nx: okDate(o.nx) ? o.nx : '', m: o.m || '', log: o.log || [], ex: o.ex ? 1 : 0 };
  }
  // 예시는 열 때마다 「오늘」 기준 — 저장은 내가 무언가 바꿨을 때부터
  function sample(){
    var t = today(), D = function(n){ return NDT.addDays(t, n); };
    function lg(d, h, m){ return { id: NDT.uid(), d: D(d), h: h, m: m }; }
    return [
      mk({ n: '한빛인쇄 정민호 과장', g: '거래처', c: 'm1', h: '방문', m: '010-0000-1234 · 월초 오전이 편하다고 함', ex: 1,
        log: [lg(-35, '방문', '연말 달력 견본 받음 · 단가 표 다음에 가져오기로'), lg(-66, '전화', '새 담당자 인사')] }),
      mk({ n: '미소치과 접수처 이서연', g: '거래처', c: 'w2', h: '전화', m: '010-0000-5678', ex: 1,
        log: [lg(-14, '전화', '소모품 남은 양 확인 · 다음 주문은 2주 뒤'), lg(-28, '문자', '주문 확인 문자')] }),
      mk({ n: '바른문구 도매', g: '협력 업체', c: 'd', days: 10, h: '방문', m: '창고 재고 확인 겸 방문', ex: 1,
        log: [lg(-12, '방문', '복사 용지 단가 그대로 · 새 상품 목록 받음')] }),
      mk({ n: '초록공방 박지훈 대표', g: '단골', c: 'm1', h: '문자', m: '010-0000-2468 · 문자 답이 빠름', ex: 1,
        log: [lg(-27, '문자', '새 강좌 일정 안내 보냄 · 관심 있음')] }),
      mk({ n: '해든학원 최유진 실장', g: '거래처', c: 'm2', h: '전화', m: '010-0000-1357', ex: 1,
        log: [lg(-50, '전화', '방학 특강 자료 필요하다고 함 · 12월에 다시')] }),
      mk({ n: '대성사무기기', g: '협력 업체', c: 'm3', h: '전화', m: '복합기 점검 업체 · 새로 맡은 곳', ex: 1 })
    ];
  }
  function fromRaw(x){
    if (!x || !clean(x.n, MAXN)) return null;
    var log = Array.isArray(x.log) ? x.log.filter(function(r){ return r && okDate(r.d); }).map(function(r){
      return { id: typeof r.id === 'string' && /^[a-z0-9]{4,24}$/.test(r.id) ? String(r.id) : NDT.uid(), d: r.d, h: HOWS.indexOf(r.h) >= 0 ? r.h : '전화', m: clean(r.m, MAXLM) };
    }) : [];
    var c = mk({ n: clean(x.n, MAXN), g: clean(x.g, MAXG), c: x.c, days: x.days, h: x.h, l0: x.l0, nx: x.nx, m: clean(x.m, MAXM), log: sortLog(log).slice(0, MAXLOG), ex: x.ex });
    if (typeof x.id === 'string' && /^[a-z0-9]{4,24}$/.test(x.id)) c.id = String(x.id);
    return c;
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    return s.items.map(fromRaw).filter(Boolean).slice(0, MAX);
  }
  function loadF(){ var s = store.get(null), f = s && s.f ? s.f : {}; return { g: typeof f.g === 'string' ? f.g.slice(0, MAXG) : '' }; }
  function save(){ var ok = store.set({ items: L, f: { g: F.g } }); el.warn.hidden = ok; }
  function find(id){ for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }

  // 다음 예정일: 직접 정한 날 → 없으면 마지막 연락 + 주기 → 연락 기록이 없으면 오늘 챙길 곳
  function info(x){
    var t = today(), last = lastOf(x), due = x.nx || (last ? addCycle(last, x) : ''), dd = due ? NDT.diffDays(t, due) : 0;
    var since = last ? NDT.diffDays(last, t) : null;
    var sec = !due || dd <= 0 ? 0 : dd < WEEK ? 1 : 2;
    var dueTxt = !due ? '연락 기록 없음 — 오늘 챙겨요' : dd < 0 ? (-dd) + '일 지남 · 예정 ' + fd(due) : dd === 0 ? '오늘 예정 · ' + fd(due) : 'D-' + dd + ' · ' + fd(due);
    var sinceTxt = last ? (since === 0 ? '오늘 연락함' : since < 0 ? fd(last) + ' 연락 예정' : '마지막 연락 ' + since + '일 전 (' + fd(last) + ')') : '';
    return { last: last, due: due, dd: dd, since: since, sec: sec, cls: !due ? 'new' : dd < 0 ? 'over' : dd === 0 ? 'today' : '', dueTxt: dueTxt, sinceTxt: sinceTxt };
  }

  var L = load(), F = loadF(), Q = '', editing = null, logging = null, openLog = {}, undo = null;
  var cycOpts = function(sel){ return CYC.map(function(p){ return '<option value="' + p[0] + '"' + (p[0] === sel ? ' selected' : '') + '>' + p[1] + '</option>'; }).join(''); };
  var howOpts = function(sel){ return HOWS.map(function(h){ return '<option' + (h === sel ? ' selected' : '') + '>' + h + '</option>'; }).join(''); };
  root.innerHTML =
    '<div class="cc-sum" aria-live="polite"></div>' +
    '<p class="cc-warn" hidden>이 브라우저가 저장을 막고 있어요. 지금 화면은 쓸 수 있지만 새로고침하면 사라져요.</p>' +
    '<details class="cc-addw"><summary>+ 챙길 사람·곳 등록</summary>' +
    '<form class="cc-add" novalidate>' +
      '<div class="cc-grid">' +
        '<label class="cc-f cc-w2"><span class="ndt-k">이름</span><input class="ndt-in cc-n" maxlength="' + MAXN + '" placeholder="예: 한빛인쇄 정민호 과장" autocomplete="off"></label>' +
        '<label class="cc-f"><span class="ndt-k">분류</span><input class="ndt-in cc-g" maxlength="' + MAXG + '" placeholder="예: 거래처" list="cc-gl-' + NDT.esc(root.getAttribute('data-app') || '') + '" autocomplete="off"></label>' +
        '<label class="cc-f"><span class="ndt-k">연락 방법</span><select class="ndt-in cc-h">' + howOpts('전화') + '</select></label>' +
        '<label class="cc-f"><span class="ndt-k">주기</span><select class="ndt-in cc-c">' + cycOpts('m1') + '</select></label>' +
        '<label class="cc-f cc-dw" hidden><span class="ndt-k">며칠마다</span><span class="cc-days"><input class="ndt-in cc-d" type="number" inputmode="numeric" min="1" max="365" value="10" aria-label="며칠마다 연락할지"> 일</span></label>' +
        '<label class="cc-f cc-w2"><span class="ndt-k">마지막 연락일 <small>(비우면 오늘 챙길 곳에)</small></span><input class="ndt-in cc-l" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="cc-f cc-w2"><span class="ndt-k">연락처·메모 <small>(비워도 돼요)</small></span><input class="ndt-in cc-m" maxlength="' + MAXM + '" placeholder="예: 010-0000-0000 · 오전이 편함" autocomplete="off"></label>' +
      '</div>' +
      '<button type="submit" class="ndt-btn pri cc-addb">등록하기</button>' +
    '</form></details>' +
    '<datalist id="cc-gl-' + NDT.esc(root.getAttribute('data-app') || '') + '"></datalist>' +
    '<p class="cc-msg" aria-live="polite"></p>' +
    '<p class="cc-undo" hidden><span class="cc-ut"></span> <button type="button" class="ndt-btn sm cc-ub">되돌리기</button></p>' +
    '<div class="cc-bar">' +
      '<input class="ndt-in cc-q" type="search" placeholder="찾기: 이름·분류·메모" aria-label="찾기: 이름·분류·메모" autocomplete="off">' +
      '<div class="cc-seg" role="group" aria-label="분류로 거르기"></div>' +
    '</div>' +
    '<div class="cc-secs"></div>' +
    '<details class="cc-io"><summary>엑셀 명단 붙여 넣기 · 엑셀(CSV)로 내보내기</summary>' +
      '<p class="ndt-muted">엑셀이나 구글 시트에서 명단을 복사해 붙여 넣으세요. 맨 위에 제목 줄(이름·분류·주기·방법·마지막 연락일·메모)이 있으면 칸 이름으로 맞추고, 없으면 이 순서로 읽어요. 주기는 「매주·격주·매월·두 달·석 달·10일」처럼 적으면 돼요(비우면 매월).</p>' +
      '<textarea class="ndt-in cc-paste" rows="4" placeholder="이름&#9;분류&#9;주기&#9;방법&#9;마지막 연락일&#10;한빛인쇄&#9;거래처&#9;매월&#9;방문&#9;2026-11-02" aria-label="엑셀에서 복사한 명단 붙여 넣기"></textarea>' +
      '<div class="ndt-row cc-iorow"><button type="button" class="ndt-btn sm pri cc-imp">한꺼번에 등록</button><button type="button" class="ndt-btn sm cc-csv">엑셀(CSV)로 내보내기</button></div>' +
    '</details>' +
    '<div class="ndt-row cc-foot"><button type="button" class="ndt-btn sm cc-exdel">예시만 지우기</button><button type="button" class="ndt-btn sm ghost cc-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted cc-note">날짜는 달력 날짜로 세요(주말·공휴일 포함). 고칠 때마다 이 브라우저에 바로 저장돼요 — 회사 공용 PC라면 다 쓴 뒤 지워 주세요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sum: $('.cc-sum'), warn: $('.cc-warn'), addw: $('.cc-addw'), form: $('.cc-add'), n: $('.cc-n'), g: $('.cc-g'), h: $('.cc-h'), c: $('.cc-c'), dw: $('.cc-dw'), d: $('.cc-d'),
    l: $('.cc-l'), m: $('.cc-m'), gl: root.querySelector('datalist'), msg: $('.cc-msg'), undo: $('.cc-undo'), ut: $('.cc-ut'), q: $('.cc-q'), seg: $('.cc-seg'), secs: $('.cc-secs'),
    paste: $('.cc-paste'), exdel: $('.cc-exdel') };
  // datalist id 는 카드마다 달라야 함 — 같은 도구가 한 페이지에 두 번 붙어도 겹치지 않게
  var gid = 'cc-gl-' + NDT.uid(); el.gl.id = gid; el.g.setAttribute('list', gid);

  var msgT = 0, undoT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 8000); }
  function clearUndo(){ undo = null; el.undo.hidden = true; clearTimeout(undoT); }
  function showUndo(t, prev){ undo = prev; el.ut.textContent = t; el.undo.hidden = false; clearTimeout(undoT); undoT = setTimeout(clearUndo, 15000); NDT.say(t); }
  function snap(x){ return JSON.parse(JSON.stringify(x)); }

  function groups(){ var s = {}, o = []; L.forEach(function(x){ if (x.g && !s[x.g]){ s[x.g] = 1; o.push(x.g); } }); return o; }
  function match(x){
    if (F.g && x.g !== F.g) return false;
    if (!Q) return true;
    var hay = (x.n + ' ' + x.g + ' ' + x.m + ' ' + x.h + ' ' + x.log.map(function(r){ return r.m; }).join(' ')).replace(/\s+/g, '').toLowerCase();
    return Q.split(/\s+/).filter(Boolean).every(function(w){ return hay.indexOf(w.toLowerCase()) >= 0; });
  }

  function editHtml(x){
    return '<li class="cc-item editing" data-id="' + NDT.esc(x.id) + '"><div class="cc-grid">' +
      '<label class="cc-f cc-w2"><span class="ndt-k">이름</span><input class="ndt-in cc-en" maxlength="' + MAXN + '" value="' + NDT.esc(x.n) + '"></label>' +
      '<label class="cc-f"><span class="ndt-k">분류</span><input class="ndt-in cc-eg" maxlength="' + MAXG + '" list="' + gid + '" value="' + NDT.esc(x.g) + '" autocomplete="off"></label>' +
      '<label class="cc-f"><span class="ndt-k">연락 방법</span><select class="ndt-in cc-eh">' + howOpts(x.h) + '</select></label>' +
      '<label class="cc-f"><span class="ndt-k">주기</span><select class="ndt-in cc-ec">' + cycOpts(x.c) + '</select></label>' +
      '<label class="cc-f cc-edw"' + (x.c === 'd' ? '' : ' hidden') + '><span class="ndt-k">며칠마다</span><span class="cc-days"><input class="ndt-in cc-ed" type="number" inputmode="numeric" min="1" max="365" value="' + x.days + '" aria-label="며칠마다 연락할지"> 일</span></label>' +
      '<label class="cc-f cc-w2"><span class="ndt-k">다음 예정일 직접 <small>(비우면 주기대로)</small></span><input class="ndt-in cc-enx" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.nx) + '"></label>' +
      (x.log.length ? '' : '<label class="cc-f cc-w2"><span class="ndt-k">마지막 연락일</span><input class="ndt-in cc-el" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.l0) + '"></label>') +
      '<label class="cc-f cc-w2"><span class="ndt-k">연락처·메모</span><input class="ndt-in cc-em" maxlength="' + MAXM + '" value="' + NDT.esc(x.m) + '"></label>' +
      '</div><div class="ndt-row"><button type="button" class="ndt-btn sm pri cc-esave">저장</button><button type="button" class="ndt-btn sm cc-ecancel">취소</button><button type="button" class="ndt-btn sm ghost cc-edel">이 곳 지우기</button></div></li>';
  }
  function rowHtml(x){
    if (x.id === editing) return editHtml(x);
    var i = info(x), open = !!openLog[x.id];
    var h = '<li class="cc-item' + (i.cls ? ' ' + i.cls : '') + '" data-id="' + NDT.esc(x.id) + '">' +
      '<p class="cc-nt"><b class="cc-name">' + NDT.esc(x.n) + '</b>' + (x.ex ? ' <small class="cc-ex">예시</small>' : '') + (x.g ? ' <span class="cc-gb">' + NDT.esc(x.g) + '</span>' : '') + '</p>' +
      '<p class="cc-due">' + NDT.esc(i.dueTxt) + (x.nx ? ' <small>(직접 정함)</small>' : '') + '</p>' +
      '<p class="cc-meta"><span class="cc-cyc">' + cycName(x) + ' · <span aria-hidden="true">' + HOWI[x.h] + '</span> ' + x.h + '</span>' + (i.sinceTxt ? '<span class="cc-since">' + NDT.esc(i.sinceTxt) + '</span>' : '') + '</p>' +
      (x.m ? '<p class="cc-memo">' + NDT.esc(x.m) + '</p>' : '');
    if (x.id === logging){
      h += '<div class="cc-logf">' +
        '<div class="cc-lgrid"><label class="cc-f"><span class="ndt-k">연락한 날</span><input class="ndt-in cc-ld" type="date" min="1900-01-01" max="' + today() + '" value="' + today() + '"></label>' +
        '<label class="cc-f"><span class="ndt-k">방법</span><select class="ndt-in cc-lh">' + howOpts(x.h) + '</select></label></div>' +
        '<label class="cc-f"><span class="ndt-k">한 줄 메모 <small>(비워도 돼요)</small></span><input class="ndt-in cc-lm" maxlength="' + MAXLM + '" placeholder="예: 견적 다음 주에 다시 보내기로" autocomplete="off"></label>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn sm pri cc-lsave">기록하기</button><button type="button" class="ndt-btn sm cc-lcancel">취소</button></div></div>';
    } else {
      h += '<div class="cc-acts"><button type="button" class="ndt-btn sm pri cc-did">연락함</button>' +
        '<button type="button" class="ndt-btn sm cc-hist" aria-expanded="' + open + '">기록 ' + x.log.length + '건 ' + (open ? '접기' : '보기') + '</button>' +
        '<button type="button" class="ndt-btn sm ghost cc-edit">고치기</button></div>';
    }
    if (open){
      h += '<ol class="cc-log" aria-label="' + NDT.esc(x.n) + ' 연락 기록(최근 순)">' + (x.log.length ? x.log.map(function(r){
        return '<li data-lid="' + NDT.esc(r.id) + '"><span class="cc-ld2">' + fd(r.d) + '</span> <span class="cc-lh2">' + r.h + '</span> <span class="cc-lm2">' + (r.m ? NDT.esc(r.m) : '<i>메모 없음</i>') + '</span>' +
          '<button type="button" class="ndt-btn sm ghost cc-ldel" aria-label="' + fd(r.d) + ' 기록 지우기">✕</button></li>';
      }).join('') : '<li class="cc-lnone">아직 연락 기록이 없어요. 「연락함」을 누르면 여기에 쌓여요.</li>') + '</ol>';
    }
    return h + '</li>';
  }
  function render(){
    var all = L.map(function(x){ return [x, info(x)]; }), cnt = [0, 0, 0], over = 0;
    all.forEach(function(p){ cnt[p[1].sec]++; if (p[1].cls === 'over') over++; });
    el.sum.innerHTML = '<p class="cc-cnt"><span>등록 <b>' + L.length + '</b>곳</span> <span class="o">오늘 챙길 곳 <b>' + cnt[0] + '</b></span>' + (over ? ' <span class="r">그중 지남 <b>' + over + '</b></span>' : '') + ' <span class="w">이번 주 <b>' + cnt[1] + '</b></span></p>';
    var gs = groups();
    if (F.g && gs.indexOf(F.g) < 0) F.g = '';
    el.gl.innerHTML = gs.map(function(g){ return '<option value="' + NDT.esc(g) + '"></option>'; }).join('');
    el.seg.innerHTML = gs.length ? '<button type="button" class="cc-fg" data-g="" aria-pressed="' + !F.g + '">전체 <i>' + L.length + '</i></button>' +
      gs.map(function(g){ var n = L.filter(function(x){ return x.g === g; }).length; return '<button type="button" class="cc-fg" data-g="' + NDT.esc(g) + '" aria-pressed="' + (F.g === g) + '">' + NDT.esc(g) + ' <i>' + n + '</i></button>'; }).join('') : '';
    var V = all.filter(function(p){ return match(p[0]); }).sort(function(a, b){
      var ka = a[1].due || '0000', kb = b[1].due || '0000';
      return ka < kb ? -1 : ka > kb ? 1 : a[0].n.localeCompare(b[0].n, 'ko');
    });
    var T = ['오늘 챙길 곳', '이번 주 (7일 안)', '나머지'], E = ['오늘 챙길 곳이 없어요. 잘하고 계세요!', '이번 주에 예정된 곳이 없어요.', ''];
    el.secs.innerHTML = V.length || !L.length ? [0, 1, 2].map(function(s){
      var rows = V.filter(function(p){ return p[1].sec === s; });
      if (s === 2 && !rows.length) return '';
      return '<section class="cc-sec s' + s + '"><h4 class="cc-st">' + T[s] + ' <i>' + rows.length + '</i></h4>' +
        (rows.length ? '<ul class="cc-list">' + rows.map(function(p){ return rowHtml(p[0]); }).join('') + '</ul>' : '<p class="cc-empty">' + (L.length ? E[s] : '아직 등록한 곳이 없어요. 위 「+ 챙길 사람·곳 등록」이나 엑셀 명단 붙여 넣기로 시작해 보세요.') + '</p>') + '</section>';
    }).join('') : '<p class="cc-empty">찾는 조건에 맞는 곳이 없어요.</p>';
    el.exdel.hidden = !L.some(function(x){ return x.ex; });
  }
  function focusIn(id, cls){ var li = root.querySelector('.cc-item[data-id="' + id + '"]'), f = li && li.querySelector(cls); if (f) try { f.focus({ preventScroll: true }); } catch(e){} }

  el.c.addEventListener('change', function(){ el.dw.hidden = el.c.value !== 'd'; });
  el.form.addEventListener('submit', function(e){
    e.preventDefault();
    var n = clean(el.n.value, MAXN), l = el.l.value;
    if (!n){ msg('이름을 적어 주세요.', true); el.n.focus(); return; }
    if (l && !okDate(l)){ msg('마지막 연락일을 다시 골라 주세요.', true); el.l.focus(); return; }
    if (l && l > today()){ msg('마지막 연락일이 오늘보다 뒤예요. 날짜를 확인해 주세요.', true); el.l.focus(); return; }
    if (L.length >= MAX){ msg('최대 ' + MAX + '곳까지 등록할 수 있어요.', true); return; }
    var x = mk({ n: n, g: clean(el.g.value, MAXG), c: el.c.value, days: el.d.value, h: el.h.value, l0: l, m: clean(el.m.value, MAXM) });
    L.push(x); clearUndo(); save(); render();
    el.n.value = ''; el.m.value = ''; el.l.value = '';
    msg('등록했어요: ' + n + ' — ' + info(x).dueTxt); el.n.focus();
  });
  el.q.addEventListener('input', function(){ Q = el.q.value.trim(); render(); });
  root.addEventListener('change', function(e){
    if (e.target.classList.contains('cc-ec')){ var w = e.target.closest('li').querySelector('.cc-edw'); if (w) w.hidden = e.target.value !== 'd'; }
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('cc-fg')){ F.g = b.getAttribute('data-g'); save(); render(); var fb = [].filter.call(root.querySelectorAll('.cc-fg'), function(y){ return y.getAttribute('data-g') === F.g; })[0]; if (fb) fb.focus(); return; }
    var li = b.closest('li.cc-item'), id = li ? li.getAttribute('data-id') : '', x = id ? find(id) : null;
    if (!x) return;
    if (b.classList.contains('cc-did')){ logging = id; editing = null; render(); focusIn(id, '.cc-lm'); }
    else if (b.classList.contains('cc-lcancel')){ logging = null; render(); focusIn(id, '.cc-did'); }
    else if (b.classList.contains('cc-lsave')) saveLog(li, x);
    else if (b.classList.contains('cc-hist')){ openLog[id] = !openLog[id]; render(); focusIn(id, '.cc-hist'); }
    else if (b.classList.contains('cc-ldel')){
      var lid = b.closest('li').getAttribute('data-lid');
      NDT.confirm2(b, '한 번 더', function(){
        var prev = snap(x); x.log = x.log.filter(function(r){ return r.id !== lid; }); x.ex = 0; save(); render();
        showUndo('기록 한 건을 지웠어요: ' + x.n, prev); focusIn(id, '.cc-hist');
      });
    }
    else if (b.classList.contains('cc-edit')){ editing = id; logging = null; render(); var ed = root.querySelector('.cc-item.editing .cc-en'); if (ed){ ed.focus(); ed.select(); } }
    else if (b.classList.contains('cc-esave')) saveEdit(li, x);
    else if (b.classList.contains('cc-ecancel')){ editing = null; render(); focusIn(id, '.cc-edit'); }
    else if (b.classList.contains('cc-edel')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){
        var prev = snap(x), at = L.indexOf(x); prev.__at = at;
        L = L.filter(function(y){ return y.id !== id; }); editing = null; save(); render();
        showUndo('지웠어요: ' + x.n, prev);
      });
    }
  });
  function saveLog(li, x){
    var d = li.querySelector('.cc-ld').value, h = li.querySelector('.cc-lh').value, m = clean(li.querySelector('.cc-lm').value, MAXLM);
    if (!okDate(d)){ msg('연락한 날을 골라 주세요.', true); li.querySelector('.cc-ld').focus(); return; }
    if (d > today()){ msg('연락한 날은 오늘이나 그 전이어야 해요.', true); li.querySelector('.cc-ld').focus(); return; }
    var prev = snap(x);
    x.log.unshift({ id: NDT.uid(), d: d, h: HOWS.indexOf(h) >= 0 ? h : x.h, m: m }); sortLog(x.log); x.log = x.log.slice(0, MAXLOG);
    x.nx = ''; x.ex = 0; logging = null; save(); render();
    var i = info(x);
    showUndo('기록했어요: ' + x.n + ' · 다음 예정 ' + (i.due ? fd(i.due) : '없음') + (i.dd < 0 ? ' (벌써 ' + (-i.dd) + '일 지남)' : ''), prev);
    focusIn(x.id, '.cc-did');
  }
  function saveEdit(li, x){
    var q = function(c){ return li.querySelector(c); };
    var n = clean(q('.cc-en').value, MAXN), nx = q('.cc-enx').value, l0 = q('.cc-el') ? q('.cc-el').value : x.l0;
    if (!n){ msg('이름을 적어 주세요.', true); q('.cc-en').focus(); return; }
    if (nx && !okDate(nx)) nx = '';
    if (l0 && !okDate(l0)) l0 = '';
    if (l0 && l0 > today()){ msg('마지막 연락일이 오늘보다 뒤예요.', true); q('.cc-el').focus(); return; }
    x.n = n; x.g = clean(q('.cc-eg').value, MAXG); x.h = HOWS.indexOf(q('.cc-eh').value) >= 0 ? q('.cc-eh').value : '전화';
    x.c = CYC.some(function(p){ return p[0] === q('.cc-ec').value; }) ? q('.cc-ec').value : 'm1'; x.days = num(q('.cc-ed').value || x.days, 1, 365);
    x.nx = nx; x.l0 = l0; x.m = clean(q('.cc-em').value, MAXM); x.ex = 0;
    editing = null; clearUndo(); save(); render(); msg('고쳤어요: ' + x.n + ' — ' + info(x).dueTxt); focusIn(x.id, '.cc-edit');
  }
  root.addEventListener('keydown', function(e){
    if (e.isComposing) return;
    var li = e.target.closest ? e.target.closest('li.cc-item') : null; if (!li) return;
    var x = find(li.getAttribute('data-id')); if (!x) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT'){
      if (li.classList.contains('editing')){ e.preventDefault(); saveEdit(li, x); }
      else if (e.target.closest('.cc-logf')){ e.preventDefault(); saveLog(li, x); }
    } else if (e.key === 'Escape' && (editing || logging)){ e.preventDefault(); var id = x.id, wasEdit = !!editing; editing = null; logging = null; render(); focusIn(id, wasEdit ? '.cc-edit' : '.cc-did'); }
  });
  $('.cc-ub').addEventListener('click', function(){
    if (!undo) return;
    var prev = undo, x = find(prev.id), r = fromRaw(prev);
    if (r){
      r.id = prev.id;
      if (x) L[L.indexOf(x)] = r; else L.splice(Math.min(prev.__at == null ? L.length : prev.__at, L.length), 0, r);
      save(); render(); msg('되돌렸어요: ' + r.n);
    }
    clearUndo();
  });

  // 엑셀 명단: 주기 「매주·격주·매월·한 달·두 달·격월·석 달·분기·3개월·10일·2주」 · 날짜 여러 꼴 · 엑셀 날짜 숫자
  function parseCyc(v){
    v = String(v || '').replace(/\s/g, '');
    if (!v) return { c: 'm1' };
    if (/^(매주|주1|1주|일주|한주|weekly)/i.test(v)) return { c: 'w1' };
    if (/(격주|2주|두주)/.test(v)) return { c: 'w2' };
    if (/(석달|3개월|3달|분기)/.test(v)) return { c: 'm3' };
    if (/(두달|2개월|2달|격월)/.test(v)) return { c: 'm2' };
    if (/(매월|한달|1개월|1달|월1|monthly)/i.test(v)) return { c: 'm1' };
    var m = /^(\d+)주/.exec(v); if (m) return { c: 'd', days: num(+m[1] * 7, 1, 365) };
    m = /^(\d+)개?월/.exec(v); if (m) return { c: 'd', days: num(+m[1] * 30, 1, 365) };
    m = /^(\d+)(일)?(마다)?$/.exec(v); if (m) return { c: 'd', days: num(+m[1], 1, 365) };
    return { c: 'm1' };
  }
  function parseHow(v){ v = String(v || ''); return /방문|대면|찾아/.test(v) ? '방문' : /문자|메시지|카톡|메신저|톡/.test(v) ? '문자' : '전화'; }
  function parseDate(v){
    v = String(v == null ? '' : v).trim(); if (!v) return '';
    var m, key = '';
    if (/^\d{5}$/.test(v) && +v > 20000 && +v < 80000){ var d = new Date(1899, 11, 30 + +v); key = NDT.dayKey(d.getTime()); }
    else if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(v))) key = m[1] + '-' + m[2] + '-' + m[3];
    else if ((m = /^(\d{2}|\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(v))) key = (m[1].length === 2 ? '20' + m[1] : m[1]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    return okDate(key) ? key : '';
  }
  var HEAD = [['m', /(메모|비고|연락처|전화번호|주소)/], ['l', /(마지막|최근|연락일|방문일)/], ['c', /(주기|간격|빈도)/], ['h', /(방법|수단|방식)/], ['g', /(분류|구분|그룹|종류|유형)/], ['n', /(이름|성명|상호|거래처|업체|고객|곳|담당)/]];
  var ORDER = ['n', 'g', 'c', 'h', 'l', 'm'];
  function importText(text){
    var rows = NDT.parseTable(text).filter(function(r){ return r.some(function(c){ return String(c).trim(); }); });
    if (!rows.length) return { add: [], skip: 0 };
    var map = {}, hits = 0;
    rows[0].forEach(function(c, i){
      c = String(c).trim().replace(/^="([\s\S]*)"$/, '$1'); if (!c || parseDate(c)) return;
      for (var j = 0; j < HEAD.length; j++) if (HEAD[j][1].test(c)){ if (map[HEAD[j][0]] == null){ map[HEAD[j][0]] = i; hits++; } break; }
    });
    var dataLike = rows[0].some(function(c){ return !!parseDate(String(c).trim()); });
    // 이름 한 칸만 복사한 명단(맨 위 「이름」「성명」 한 칸)도 제목 줄로
    var oneHead = hits === 1 && map.n != null && /^(이름|성명|상호|상호명|거래처|거래처명|업체|업체명|고객|고객명|담당자)$/.test(String(rows[0][map.n]).replace(/\s+/g, ''));
    if ((hits >= 2 || oneHead) && !dataLike && map.n != null) rows = rows.slice(1);
    else { map = {}; ORDER.forEach(function(k, i){ map[k] = i; }); }
    var add = [], skip = 0;
    rows.forEach(function(r){
      var g = function(k){ return map[k] == null ? '' : String(r[map[k]] == null ? '' : r[map[k]]).trim().replace(/^="([\s\S]*)"$/, '$1'); };
      var n = clean(g('n'), MAXN); if (!n){ skip++; return; }
      var cy = parseCyc(g('c')), l = parseDate(g('l')); if (l > today()) l = '';
      add.push(mk({ n: n, g: clean(g('g'), MAXG), c: cy.c, days: cy.days, h: parseHow(g('h')), l0: l, m: clean(g('m'), MAXM) }));
    });
    return { add: add, skip: skip };
  }
  $('.cc-imp').addEventListener('click', function(){
    var r = importText(el.paste.value);
    if (!r.add.length){ msg(r.skip ? '이름을 읽을 수 있는 줄이 없어요.' : '붙여 넣은 명단이 없어요. 엑셀에서 표를 복사해 위 칸에 붙여 넣어 주세요.', true); el.paste.focus(); return; }
    var key = function(x){ return (x.n + '\u0001' + x.g).replace(/\s+/g, '').toLowerCase(); }, seen = {}, dup = 0;
    L.forEach(function(x){ seen[key(x)] = 1; });
    var fresh = r.add.filter(function(x){ var k = key(x); if (seen[k]){ dup++; return false; } seen[k] = 1; return true; });
    if (!fresh.length){ msg('붙여 넣은 ' + dup + '곳이 모두 이미 있어요(이름·분류가 같음).', true); return; }
    var add = fresh.slice(0, Math.max(0, MAX - L.length));
    L = L.concat(add); clearUndo(); save(); render(); el.paste.value = '';
    msg(add.length + '곳을 등록했어요' + (dup ? ' · ' + dup + '곳은 이미 있어 건너뛰었어요' : '') + (r.skip ? ' · ' + r.skip + '줄은 이름이 없어 건너뛰었어요' : '') + (fresh.length > add.length ? ' · ' + MAX + '곳이 넘어 ' + (fresh.length - add.length) + '곳은 못 넣었어요' : ''));
  });
  $('.cc-csv').addEventListener('click', function(){
    if (!L.length){ msg('내보낼 곳이 없어요.', true); return; }
    // 「최근 기록」(메모 낱말 ✕) — 이 파일을 다시 붙여 넣을 때 연락처·메모 칸이 최근 기록으로 바뀌지 않게
    var rows = [['이름', '분류', '주기', '방법', '마지막 연락일', '다음 예정일', '마지막 연락 뒤 지난 날수', '예정까지(음수=지남)', '연락 기록 수', '최근 기록', '연락처·메모']];
    L.map(function(x){ return [x, info(x)]; }).sort(function(a, b){ var ka = a[1].due || '0000', kb = b[1].due || '0000'; return ka < kb ? -1 : ka > kb ? 1 : 0; }).forEach(function(p){
      var x = p[0], i = p[1];
      rows.push([x.n, x.g, cycName(x), x.h, i.last, i.due, i.since == null ? '' : i.since, i.due ? i.dd : '', x.log.length, x.log.length ? x.log[0].m : '', x.m]);
    });
    NDT.csv('연락주기_' + today() + '.csv', rows, { text: [0, 1, 2, 9, 10] });
    msg('엑셀(CSV) 파일로 내보냈어요. 이 파일을 다시 붙여 넣으면 명단으로 불러와요.');
  });
  el.exdel.addEventListener('click', function(){
    var n = L.filter(function(x){ return x.ex; }).length; L = L.filter(function(x){ return !x.ex; }); editing = null; logging = null; clearUndo(); save(); render();
    msg('예시 ' + n + '곳을 지웠어요. 이제 내 거래처·고객을 등록해 보세요.'); el.addw.open = true; el.n.focus();
  });
  $('.cc-sample').addEventListener('click', function(){
    var b = this, own = L.filter(function(x){ return !x.ex; }).length;
    NDT.confirm2(b, own ? '한 번 더 누르면 내 ' + own + '곳도 지워져요' : '한 번 더 누르면 예시로', function(){
      L = sample(); F = { g: '' }; Q = ''; el.q.value = ''; editing = null; logging = null; openLog = {}; clearUndo(); store.clear(); el.warn.hidden = true; render(); msg('예시로 되돌렸어요.');
    });
  });
  store.onChange(function(){
    L = load(); F = loadF(); clearUndo();
    if (editing && !find(editing)) editing = null;
    if (logging && !find(logging)) logging = null;
    if (!editing && !logging) render();
    msg('다른 탭에서 바꾼 내용을 불러왔어요.');
  });
  NDT.onNewDay(function(){ if (!editing && !logging) render(); });
  render();
});
