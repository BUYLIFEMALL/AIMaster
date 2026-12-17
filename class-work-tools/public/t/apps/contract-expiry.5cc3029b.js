/* 계약 만기 알림판 — 실제로 쓰는 최소 기능판
   계약 추가(이름 · 상대 · 종류: 계약/구독/보험/임대/기타 · 시작일 · 만기일 · 자동 갱신 · 해지 통보 기한=만기 N일 전 · 월/연 금액 · 메모)
   → 만기 가까운 순 목록 · D-숫자 · 해지 통보 마감일을 따로 강조(지났으면 빨강) · 만기나 통보 마감이 30일 안이면 노랑 · 만기 지남 빨강
   「갱신함」 → 같은 기간만큼 다음 만기로(시작일이 없으면 1년) · 바로 「되돌리기」
   엑셀·구글 시트에서 복사한 표 붙여넣기 불러오기(제목 줄이 있으면 칸 이름으로 맞춤) · CSV 내보내기(다시 불러올 수 있는 모양)
   월 금액 합계(연 금액은 12로 나눠 더함 · 만기 지난 계약은 뺌) · 내 브라우저에만 저장 · 처음엔 오늘 기준 예시 · 예시로 되돌리기
   ⛔ 달력 날짜 기준만 — 영업일·공휴일 계산 없음(대표 결정 T6). 해지 통보 기한은 계약서에 적힌 대로 사용자가 넣음(법 규칙을 단정하지 않음) */
NDT.register('contract-expiry', function(root, NDT){
  var store = NDT.store('contract-expiry');
  var MAX = 200, SOON = 30, MAXN = 60, MAXP = 40, MAXM = 120;
  var KINDS = ['계약', '구독', '보험', '임대', '기타'];
  var SORTS = [['end', '만기 가까운 순'], ['act', '할 일 날짜 순(해지 통보 마감 먼저)']];

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return +m[1] >= 1900 && +m[1] <= 2999 && d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
  }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n).replace(/ $/, ''); }
  function addMonths(key, n){
    var p = key.split('-'), y = +p[0], m = +p[1] - 1 + n, d = +p[2];
    var ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12, last = new Date(ty, tm + 1, 0).getDate();
    return NDT.dayKey(new Date(ty, tm, Math.min(d, last)).getTime());
  }
  function fd(key){ if (!key) return ''; var y = key.slice(0, 4); return (y !== today().slice(0, 4) ? y + '. ' : '') + NDT.dateKo(key); }
  function num(v, lo, hi){ v = Math.round(Number(v)); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo; }
  // 다음 기간: 시작일~만기일이 꼭 n달이면 n달 뒤로(말일은 그 달 말일로), 아니면 같은 날수만큼 · 시작일이 없으면 1년
  function nextTerm(s, e){
    var e1 = NDT.addDays(e, 1);
    if (!s || s > e) return { s: e1, e: NDT.addDays(addMonths(e1, 12), -1), y: 1 };
    var ps = s.split('-'), pe = e1.split('-'), m = (+pe[0] - +ps[0]) * 12 + (+pe[1] - +ps[1]);
    if (m > 0 && addMonths(s, m) === e1) return { s: e1, e: NDT.addDays(addMonths(e1, m), -1), m: m };
    return { s: e1, e: NDT.addDays(e1, NDT.diffDays(s, e)) };
  }
  function termTxt(s, e){
    if (!s) return '';
    var e1 = NDT.addDays(e, 1), ps = s.split('-'), pe = e1.split('-'), m = (+pe[0] - +ps[0]) * 12 + (+pe[1] - +ps[1]);
    if (m > 0 && addMonths(s, m) === e1) return m % 12 === 0 ? (m / 12) + '년' : m > 12 ? Math.floor(m / 12) + '년 ' + (m % 12) + '개월' : m + '개월';
    return (NDT.diffDays(s, e) + 1) + '일';
  }

  function mk(o){
    return { id: NDT.uid(), n: o.n, p: o.p || '', k: KINDS.indexOf(o.k) >= 0 ? o.k : '기타', s: okDate(o.s) ? o.s : '', e: o.e, auto: !!o.auto,
      nd: num(o.nd, 0, 730), amt: num(o.amt, 0, 1e12), per: o.per === 'y' ? 'y' : 'm', memo: o.memo || '', ex: o.ex ? 1 : 0, rn: 0 };
  }
  // 예시는 열 때마다 「오늘」 기준으로 만든다 — 저장은 내가 무언가 바꿨을 때부터
  function sample(){
    var t = today();
    function ex(n, p, k, eIn, months, auto, nd, amt, per, memo){
      var e = NDT.addDays(t, eIn), s = addMonths(NDT.addDays(e, 1), -months);
      return mk({ n: n, p: p, k: k, s: s, e: e, auto: auto, nd: nd, amt: amt, per: per, memo: memo, ex: 1 });
    }
    return [
      ex('사무실 임대차 계약', '건물주', '임대', 75, 24, false, 60, 1800000, 'm', '재계약 때 월세 조정 여부 미리 이야기하기'),
      ex('복합기 렌탈', '사무기기 렌탈 업체', '계약', 20, 36, true, 30, 99000, 'm', '해지하려면 서면으로 알려야 함'),
      ex('회계 프로그램 구독', '프로그램 회사', '구독', 140, 12, true, 7, 594000, 'y', ''),
      ex('화재보험', '보험사', '보험', 8, 12, false, 0, 480000, 'y', '보장 내용 다시 비교해 보기'),
      ex('정수기 렌탈', '정수기 업체', '계약', -3, 12, false, 0, 33000, 'm', ''),
      ex('홈페이지 호스팅', '호스팅 업체', '구독', 300, 12, true, 30, 132000, 'y', '')
    ];
  }
  function fromRaw(x){
    if (!x || !clean(x.n, MAXN) || !okDate(x.e)) return null;
    var c = mk({ n: clean(x.n, MAXN), p: clean(x.p, MAXP), k: x.k, s: x.s, e: x.e, auto: x.auto, nd: x.nd, amt: x.amt, per: x.per, memo: clean(x.memo, MAXM), ex: x.ex });
    if (/^[a-z0-9]{4,24}$/.test(String(x.id))) c.id = String(x.id);
    c.rn = num(x.rn, 0, 999);
    return c;
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    return s.items.map(fromRaw).filter(Boolean).slice(0, MAX);
  }
  function loadF(){
    var s = store.get(null), f = s && s.f ? s.f : {};
    return { k: KINDS.indexOf(f.k) >= 0 ? f.k : '', sort: f.sort === 'act' ? 'act' : 'end' };
  }
  function save(){ var ok = store.set({ items: L, f: F }); el.warn.hidden = ok; }
  function find(id){ for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }

  function info(x){
    var t = today(), dE = NDT.diffDays(t, x.e), nk = x.nd > 0 ? NDT.addDays(x.e, -x.nd) : '', dN = nk ? NDT.diffDays(t, nk) : null;
    var cls = dE < 0 ? 'over' : (dE <= SOON || (dN != null && dN <= SOON)) ? 'soon' : '';
    var b = dE > 0 ? 'D-' + dE : dE === 0 ? 'D-DAY' : 'D+' + (-dE);
    var end = dE < 0 ? '만기 ' + fd(x.e) + ' · ' + (-dE) + '일 지남' : dE === 0 ? '오늘 만기 · ' + fd(x.e) : '만기 ' + fd(x.e);
    var nt = '', nc = '';
    if (nk && dE >= 0){
      if (dN < 0){ nt = '해지 통보 마감 지남 (' + fd(nk) + ')' + (x.auto ? ' — 그대로 두면 자동 갱신돼요' : ''); nc = 'late'; }
      else if (dN === 0){ nt = '오늘이 해지 통보 마감 (' + fd(nk) + ')'; nc = 'due'; }
      else { nt = '해지 통보 마감 ' + fd(nk) + ' · D-' + dN; nc = dN <= SOON ? 'due' : ''; }
    }
    return { dE: dE, dN: dN, nk: nk, cls: cls, b: b, end: end, nt: nt, nc: nc, act: nk && dN >= 0 ? nk : x.e };
  }
  function monthly(x){ return x.per === 'y' ? x.amt / 12 : x.amt; }
  function amtTxt(x){ if (!x.amt) return ''; return x.per === 'y' ? '연 ' + NDT.won(x.amt) + '원 (월 ' + NDT.won(x.amt / 12) + '원꼴)' : '월 ' + NDT.won(x.amt) + '원'; }

  var L = load(), F = loadF(), editing = null, undo = null;
  var kindOpts = function(sel){ return KINDS.map(function(k){ return '<option' + (k === sel ? ' selected' : '') + '>' + k + '</option>'; }).join(''); };
  root.innerHTML =
    '<div class="ce-sum" aria-live="polite"></div>' +
    '<p class="ce-warn" hidden>이 브라우저가 저장을 막고 있어요. 지금 화면은 쓸 수 있지만 새로고침하면 사라져요.</p>' +
    '<form class="ce-add" novalidate>' +
      '<div class="ce-grid">' +
        '<label class="ce-f ce-w2"><span class="ndt-k">계약 이름</span><input class="ndt-in ce-n" maxlength="' + MAXN + '" placeholder="예: 복합기 렌탈" autocomplete="off"></label>' +
        '<label class="ce-f"><span class="ndt-k">상대 <small>(업체·사람)</small></span><input class="ndt-in ce-p" maxlength="' + MAXP + '" placeholder="예: ○○렌탈" autocomplete="off"></label>' +
        '<label class="ce-f"><span class="ndt-k">종류</span><select class="ndt-in ce-k">' + kindOpts('계약') + '</select></label>' +
        '<label class="ce-f ce-wd"><span class="ndt-k">시작일 <small>(비워도 돼요)</small></span><input class="ndt-in ce-s" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="ce-f ce-wd"><span class="ndt-k">만기일</span><input class="ndt-in ce-e" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="ce-f"><span class="ndt-k">해지 통보 기한</span><span class="ce-nd">만기 <input class="ndt-in ce-ndi" type="number" inputmode="numeric" min="0" max="730" value="30" aria-label="해지 통보 기한: 만기 며칠 전"> 일 전</span></label>' +
        '<label class="ce-f ce-autol"><span class="ndt-k">자동 갱신</span><span class="ce-ck"><input type="checkbox" class="ce-auto"> 자동으로 이어져요</span></label>' +
        '<label class="ce-f ce-wd"><span class="ndt-k">금액 <small>(비워도 돼요)</small></span><span class="ce-amt"><select class="ndt-in ce-per" aria-label="월 금액·연 금액"><option value="m">월</option><option value="y">연</option></select><input class="ndt-in ce-a" inputmode="numeric" placeholder="예: 99,000" aria-label="금액(원)" autocomplete="off"></span></label>' +
        '<label class="ce-f ce-w3"><span class="ndt-k">메모 <small>(비워도 돼요)</small></span><input class="ndt-in ce-m" maxlength="' + MAXM + '" placeholder="예: 해지하려면 서면으로 알려야 함" autocomplete="off"></label>' +
      '</div>' +
      '<p class="ndt-muted ce-hint">해지 통보 기한은 계약서에 적힌 날수를 넣으세요(없으면 0). 그 날짜가 지나면 해지하기 어렵거나 자동으로 이어질 수 있어요.</p>' +
      '<button type="submit" class="ndt-btn pri ce-addb">+ 계약 추가</button>' +
    '</form>' +
    '<p class="ce-msg" aria-live="polite"></p>' +
    '<p class="ce-undo" hidden><span class="ce-ut"></span> <button type="button" class="ndt-btn sm ce-ub">되돌리기</button></p>' +
    '<div class="ce-bar">' +
      '<div class="ce-seg" role="group" aria-label="종류 거르기"></div>' +
      '<label class="ce-sortl"><span class="ndt-k">정렬</span><select class="ndt-in ce-sort">' + SORTS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
    '</div>' +
    '<ul class="ce-list" aria-label="계약 목록"></ul>' +
    '<details class="ce-io"><summary>엑셀에서 불러오기 · 엑셀(CSV)로 내보내기</summary>' +
      '<p class="ndt-muted">엑셀이나 구글 시트에서 표를 복사해 아래에 붙여 넣으세요. 맨 위에 제목 줄(이름·상대·종류·시작일·만기일·자동 갱신·해지 통보·금액·월/연·메모)이 있으면 칸 이름으로 맞추고, 없으면 이 순서로 읽어요. 만기일이 없는 줄은 건너뛰어요.</p>' +
      '<textarea class="ndt-in ce-paste" rows="4" placeholder="계약명&#9;거래처&#9;만기일&#9;월 금액&#10;복합기 렌탈&#9;○○렌탈&#9;2026-12-31&#9;99,000" aria-label="엑셀에서 복사한 표 붙여 넣기"></textarea>' +
      '<div class="ndt-row ce-iorow"><button type="button" class="ndt-btn sm pri ce-imp">불러와서 목록에 더하기</button><button type="button" class="ndt-btn sm ce-csv">엑셀(CSV)로 내보내기</button></div>' +
    '</details>' +
    '<div class="ndt-row ce-foot"><button type="button" class="ndt-btn sm ce-exdel">예시만 지우기</button><button type="button" class="ndt-btn sm ghost ce-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ce-note">남은 날은 달력 날짜로 세요(주말·공휴일 포함). 계약 내용은 이 브라우저에만 저장돼요 — 회사 공용 PC라면 다 쓴 뒤 지워 주세요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sum: $('.ce-sum'), warn: $('.ce-warn'), form: $('.ce-add'), n: $('.ce-n'), p: $('.ce-p'), k: $('.ce-k'), s: $('.ce-s'), e: $('.ce-e'), nd: $('.ce-ndi'), auto: $('.ce-auto'),
    per: $('.ce-per'), a: $('.ce-a'), m: $('.ce-m'), msg: $('.ce-msg'), undo: $('.ce-undo'), ut: $('.ce-ut'), seg: $('.ce-seg'), sort: $('.ce-sort'), list: $('.ce-list'),
    paste: $('.ce-paste'), exdel: $('.ce-exdel') };

  var msgT = 0, undoT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 8000); }
  function clearUndo(){ undo = null; el.undo.hidden = true; clearTimeout(undoT); }

  // 금액: 「99,000」「99000원」「120만」「1.5만」「12만 5천」 읽기
  function parseAmt(v){
    v = String(v == null ? '' : v).replace(/[\s,원₩]/g, '');
    v = v.replace(/^(월|연|년|매월|매년)/, '').replace(/(\/월|\/년|\/연)$/, '');
    if (!v) return 0;
    var m = /^(\d+(?:\.\d+)?)만(?:(\d+)천)?$/.exec(v); if (m) return Math.round(+m[1] * 10000 + (m[2] ? +m[2] * 1000 : 0));
    m = /^(\d+(?:\.\d+)?)천$/.exec(v); if (m) return Math.round(+m[1] * 1000);
    return /^\d+(\.\d+)?$/.test(v) ? Math.round(+v) : NaN;
  }
  // 날짜: 2026-10-31 · 2026.10.31 · 2026/10/31 · 26.10.31 · 2026년 10월 31일 · 20261031 · 엑셀 날짜 숫자(46326)
  function parseDate(v){
    v = String(v == null ? '' : v).trim(); if (!v) return '';
    var m, key = '';
    if (/^\d{5}$/.test(v) && +v > 20000 && +v < 80000){ var d = new Date(1899, 11, 30 + +v); key = NDT.dayKey(d.getTime()); }
    else if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(v))) key = m[1] + '-' + m[2] + '-' + m[3];
    else if ((m = /^(\d{2}|\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/.exec(v))) key = (m[1].length === 2 ? '20' + m[1] : m[1]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    return okDate(key) ? key : '';
  }
  function parseKind(v){ v = String(v || ''); return /구독/.test(v) ? '구독' : /보험/.test(v) ? '보험' : /(임대|임차|월세|전세)/.test(v) ? '임대' : /(계약|렌탈|리스|용역|유지|관리)/.test(v) ? '계약' : v.trim() ? '기타' : '계약'; }
  function parseAuto(v){ v = String(v || '').trim(); return !/^(아니|없|x|n|no|false|수동|해지|0|-)/i.test(v) && /^(예|네|y|yes|o|○|true|자동|갱신|1|있음|✓|v)/i.test(v); }
  // 해지 통보 칸: 「30」「30일」「1개월」 → 날수 · 날짜(「2026-09-30」)가 적혀 있으면 만기일까지 남은 날수로
  function parseNd(v, e){ var dk = parseDate(v); if (dk) return e && dk <= e ? num(NDT.diffDays(dk, e), 0, 730) : 0; v = String(v || '').replace(/\s/g, ''); var m = /^(\d+)개?월/.exec(v); if (m) return +m[1] * 30; m = /^(\d+)/.exec(v); return m ? num(+m[1], 0, 730) : 0; }
  var HEAD = [['memo', /(메모|비고)/], ['auto', /자동/], ['nd', /(통보|해지)/], ['per', /(단위|주기|월\/연|납부)/], ['amt', /(금액|요금|비용|월세|보험료|가격|사용료)/],
    ['s', /(시작|개시|가입일|계약일)/], ['e', /(만기|만료|종료|끝|갱신일)/], ['k', /(종류|구분|분류|유형)/], ['p', /(상대|거래처|업체|회사|계약처|공급|보험사)/], ['n', /(이름|계약명|계약 이름|항목|품목|건명|서비스명?$)/]];
  var ORDER = ['n', 'p', 'k', 's', 'e', 'auto', 'nd', 'amt', 'per', 'memo'];
  function importText(text){
    var rows = NDT.parseTable(text).filter(function(r){ return r.some(function(c){ return String(c).trim(); }); });
    if (!rows.length) return { add: [], skip: 0 };
    var map = {}, hits = 0, perHint = '';
    rows[0].forEach(function(c, i){
      c = String(c).trim().replace(/^="([\s\S]*)"$/, '$1'); if (!c || parseDate(c)) return;
      for (var j = 0; j < HEAD.length; j++) if (HEAD[j][1].test(c)){ if (map[HEAD[j][0]] == null){ map[HEAD[j][0]] = i; hits++; if (HEAD[j][0] === 'amt' && /(연|년)/.test(c)) perHint = 'y'; } break; }
    });
    // 제목 줄 = 칸 이름이 2개 넘게 맞고, 날짜·숫자 칸이 하나도 없는 첫 줄(「렌터카 회사 · 계약 · 2026-12-31」 같은 자료 줄을 제목으로 잘못 읽지 않게)
    var dataLike = rows[0].some(function(c){ c = String(c).trim(); return !!parseDate(c) || /^[\d,.\s원]+$/.test(c) && /\d/.test(c); });
    if (hits >= 2 && !dataLike){
      rows = rows.slice(1);
      // 이름 칸을 못 찾았으면(「구분·업체·만료일·금액」처럼) 칸 이름이 안 맞은 첫 글자 칸 → 없으면 상대(업체) 칸을 이름으로
      if (map.n == null){
        var used = {}; Object.keys(map).forEach(function(k){ used[map[k]] = 1; });
        var width = rows.reduce(function(m, r){ return Math.max(m, r.length); }, 0);
        for (var ci = 0; ci < width && map.n == null; ci++){
          if (used[ci]) continue;
          if (rows.some(function(r){ var c = String(r[ci] == null ? '' : r[ci]).trim(); return c && !parseDate(c) && !/^[\d,.\s원]+$/.test(c); })) map.n = ci;
        }
        if (map.n == null && map.p != null) map.n = map.p;
      }
    } else { map = {}; ORDER.forEach(function(k, i){ map[k] = i; }); }
    var add = [], skip = 0;
    rows.forEach(function(r){
      var g = function(k){ return map[k] == null ? '' : String(r[map[k]] == null ? '' : r[map[k]]).trim().replace(/^="([\s\S]*)"$/, '$1'); };   // 내보낸 CSV의 ="…"(글자 고정)도 그대로 읽기
      var n = clean(g('n'), MAXN), e = parseDate(g('e'));
      if (!n || !e){ skip++; return; }
      var amt = parseAmt(g('amt')); if (!isFinite(amt)) amt = 0;
      var pv = g('per'), av = g('amt').replace(/\s/g, ''), per = pv ? (/(연|년|year|y)/i.test(pv) ? 'y' : 'm') : /^(연|년|매년)|\/(년|연)$/.test(av) ? 'y' : /^(월|매월)|\/월$/.test(av) ? 'm' : perHint || 'm';
      add.push(mk({ n: n, p: clean(g('p'), MAXP), k: parseKind(g('k')), s: parseDate(g('s')), e: e, auto: parseAuto(g('auto')), nd: map.nd == null ? 0 : parseNd(g('nd'), e), amt: amt, per: per, memo: clean(g('memo'), MAXM) }));
    });
    return { add: add, skip: skip };
  }

  function editHtml(x){
    return '<li class="ce-item editing" data-id="' + NDT.esc(x.id) + '"><div class="ce-grid">' +
      '<label class="ce-f ce-w2"><span class="ndt-k">계약 이름</span><input class="ndt-in ce-en" maxlength="' + MAXN + '" value="' + NDT.esc(x.n) + '"></label>' +
      '<label class="ce-f"><span class="ndt-k">상대</span><input class="ndt-in ce-ep" maxlength="' + MAXP + '" value="' + NDT.esc(x.p) + '"></label>' +
      '<label class="ce-f"><span class="ndt-k">종류</span><select class="ndt-in ce-ek">' + kindOpts(x.k) + '</select></label>' +
      '<label class="ce-f ce-wd"><span class="ndt-k">시작일</span><input class="ndt-in ce-es" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.s) + '"></label>' +
      '<label class="ce-f ce-wd"><span class="ndt-k">만기일</span><input class="ndt-in ce-ee" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.e) + '"></label>' +
      '<label class="ce-f"><span class="ndt-k">해지 통보 기한</span><span class="ce-nd">만기 <input class="ndt-in ce-end" type="number" inputmode="numeric" min="0" max="730" value="' + x.nd + '" aria-label="해지 통보 기한: 만기 며칠 전"> 일 전</span></label>' +
      '<label class="ce-f ce-autol"><span class="ndt-k">자동 갱신</span><span class="ce-ck"><input type="checkbox" class="ce-eauto"' + (x.auto ? ' checked' : '') + '> 자동으로 이어져요</span></label>' +
      '<label class="ce-f ce-wd"><span class="ndt-k">금액</span><span class="ce-amt"><select class="ndt-in ce-eper" aria-label="월 금액·연 금액"><option value="m"' + (x.per === 'm' ? ' selected' : '') + '>월</option><option value="y"' + (x.per === 'y' ? ' selected' : '') + '>연</option></select><input class="ndt-in ce-ea" inputmode="numeric" value="' + (x.amt ? NDT.won(x.amt) : '') + '" aria-label="금액(원)"></span></label>' +
      '<label class="ce-f ce-w3"><span class="ndt-k">메모</span><input class="ndt-in ce-em" maxlength="' + MAXM + '" value="' + NDT.esc(x.memo) + '"></label>' +
      '</div><div class="ndt-row"><button type="button" class="ndt-btn sm pri ce-esave">저장</button><button type="button" class="ndt-btn sm ce-ecancel">취소</button><button type="button" class="ndt-btn sm ghost ce-edel">지우기</button></div></li>';
  }
  function rowHtml(x){
    if (x.id === editing) return editHtml(x);
    var i = info(x), term = termTxt(x.s, x.e), a = amtTxt(x);
    return '<li class="ce-item' + (i.cls ? ' ' + i.cls : '') + '" data-id="' + NDT.esc(x.id) + '">' +
      '<span class="ce-b">' + i.b + '</span>' +
      '<div class="ce-body">' +
        '<p class="ce-nt"><b class="ce-name">' + NDT.esc(x.n) + '</b>' + (x.ex ? ' <small class="ce-ex">예시</small>' : '') + ' <span class="ce-kind">' + x.k + '</span>' + (x.auto ? ' <span class="ce-autob">자동 갱신</span>' : '') + '</p>' +
        '<p class="ce-meta">' + (x.p ? '<span>' + NDT.esc(x.p) + '</span>' : '') + '<span class="ce-end">' + NDT.esc(i.end) + '</span>' + (x.s ? '<span>' + fd(x.s) + '부터' + (term ? ' · ' + term : '') + '</span>' : '') + (a ? '<span class="ce-money">' + a + '</span>' : '') + '</p>' +
        (i.nt ? '<p class="ce-notice' + (i.nc ? ' ' + i.nc : '') + '">' + NDT.esc(i.nt).replace(/(D-\d+|\([^()]*\([^()]*\)\))/g, '<span class="ce-nw">$1</span>') + '</p>' : '') +
        (x.memo ? '<p class="ce-memo">' + NDT.esc(x.memo) + '</p>' : '') +
        '<div class="ce-acts"><button type="button" class="ndt-btn sm ce-renew" title="같은 기간만큼 다음 만기로 옮겨요">갱신함</button><button type="button" class="ndt-btn sm ghost ce-edit">고치기</button>' + (x.rn ? '<span class="ndt-muted ce-rn">갱신 ' + x.rn + '번</span>' : '') + '</div>' +
      '</div></li>';
  }
  function render(){
    var nOver = 0, nSoon = 0, nNote = 0, sum = 0, nAmtOver = 0;
    L.forEach(function(x){
      var i = info(x);
      if (i.dE < 0){ nOver++; if (x.amt) nAmtOver++; } else { sum += monthly(x); if (i.dE <= SOON) nSoon++; }
      if (i.nk && i.dE >= 0 && i.dN <= SOON) nNote++;
    });
    el.sum.innerHTML = '<p class="ce-cnt"><span>계약 <b>' + L.length + '</b>건</span> <span class="o">만기 지남 <b>' + nOver + '</b></span> <span class="s">30일 안 만기 <b>' + nSoon + '</b></span> <span class="n">해지 통보 마감 30일 안·지남 <b>' + nNote + '</b></span></p>' +
      '<p class="ce-total">월 금액 합계 <b class="ce-tm">' + NDT.won(sum) + '원</b> <span class="ce-ty">1년이면 ' + NDT.won(Math.round(sum) * 12) + '원</span></p>' +
      '<p class="ndt-muted ce-tnote">연 금액은 12로 나눠 더했어요' + (nAmtOver ? ' · 만기 지난 ' + nAmtOver + '건은 뺐어요(이어 쓰면 「갱신함」을 눌러 주세요)' : '') + '.</p>';
    var cnt = {}; L.forEach(function(x){ cnt[x.k] = (cnt[x.k] || 0) + 1; });
    el.seg.innerHTML = '<button type="button" class="ce-fk" data-k="" aria-pressed="' + !F.k + '">전체 <i>' + L.length + '</i></button>' +
      KINDS.filter(function(k){ return cnt[k] || F.k === k; }).map(function(k){ return '<button type="button" class="ce-fk" data-k="' + k + '" aria-pressed="' + (F.k === k) + '">' + k + ' <i>' + (cnt[k] || 0) + '</i></button>'; }).join('');
    el.sort.value = F.sort;
    var V = L.filter(function(x){ return !F.k || x.k === F.k; }).map(function(x){ return [x, info(x)]; }).sort(function(a, b){
      var ka = F.sort === 'act' ? a[1].act : a[0].e, kb = F.sort === 'act' ? b[1].act : b[0].e;
      return ka < kb ? -1 : ka > kb ? 1 : a[0].n.localeCompare(b[0].n, 'ko');
    }).map(function(p){ return p[0]; });
    el.list.innerHTML = V.length ? V.map(rowHtml).join('') : '<li class="ce-empty">' + (L.length ? '이 종류의 계약이 없어요.' : '아직 계약이 없어요. 위에서 넣거나 엑셀 표를 붙여 넣어 보세요.') + '</li>';
    el.exdel.hidden = !L.some(function(x){ return x.ex; });
  }
  function focusIn(id, cls){ var li = root.querySelector('.ce-item[data-id="' + id + '"]'), f = li && li.querySelector(cls); if (f) try { f.focus({ preventScroll: true }); } catch(e){} }

  el.form.addEventListener('submit', function(e){
    e.preventDefault();
    var n = clean(el.n.value, MAXN), s = el.s.value, en = el.e.value, amt = parseAmt(el.a.value);
    if (!n){ msg('계약 이름을 적어 주세요.', true); el.n.focus(); return; }
    if (!okDate(en)){ msg('만기일을 골라 주세요.', true); el.e.focus(); return; }
    if (s && !okDate(s)) s = '';
    if (s && s > en){ msg('시작일이 만기일보다 뒤예요. 날짜를 확인해 주세요.', true); el.s.focus(); return; }
    if (!isFinite(amt)){ msg('금액은 숫자로 적어 주세요(예: 99,000 · 12만).', true); el.a.focus(); return; }
    if (L.length >= MAX){ msg('계약은 ' + MAX + '건까지 넣을 수 있어요.', true); return; }
    var x = mk({ n: n, p: clean(el.p.value, MAXP), k: el.k.value, s: s, e: en, auto: el.auto.checked, nd: el.nd.value, amt: amt, per: el.per.value, memo: clean(el.m.value, MAXM) });
    L.push(x); clearUndo(); save(); render();
    el.n.value = ''; el.p.value = ''; el.s.value = ''; el.e.value = ''; el.a.value = ''; el.m.value = ''; el.auto.checked = false; el.nd.value = '30';
    msg('넣었어요: ' + n + ' (' + info(x).b + ')'); el.n.focus();
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('ce-fk')){ F.k = b.getAttribute('data-k'); save(); render(); var fb = root.querySelector('.ce-fk[data-k="' + F.k + '"]'); if (fb) fb.focus(); return; }
    var li = b.closest('li.ce-item'), id = li ? li.getAttribute('data-id') : '', x = id ? find(id) : null;
    if (!x) return;
    if (b.classList.contains('ce-renew')){
      var nt = nextTerm(x.s, x.e), prev = { id: x.id, s: x.s, e: x.e, rn: x.rn, ex: x.ex };
      x.s = nt.s; x.e = nt.e; x.rn++; x.ex = 0; save(); render();
      undo = prev; el.ut.textContent = '갱신했어요: ' + x.n + ' → 다음 만기 ' + fd(x.e) + (nt.y ? ' (시작일이 없어 1년 뒤로 옮겼어요)' : ''); el.undo.hidden = false;
      clearTimeout(undoT); undoT = setTimeout(clearUndo, 15000);
      NDT.say(el.ut.textContent); focusIn(x.id, '.ce-renew');
    } else if (b.classList.contains('ce-edit')){
      editing = id; render(); var ed = root.querySelector('.ce-item.editing .ce-en'); if (ed){ ed.focus(); ed.select(); }
    } else if (b.classList.contains('ce-esave')) saveEdit(li);
    else if (b.classList.contains('ce-ecancel')){ editing = null; render(); focusIn(id, '.ce-edit'); }
    else if (b.classList.contains('ce-edel')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ L = L.filter(function(y){ return y.id !== id; }); editing = null; clearUndo(); save(); render(); msg('지웠어요: ' + x.n); });
    }
  });
  function saveEdit(li){
    var x = find(li.getAttribute('data-id')); if (!x) return;
    var q = function(c){ return li.querySelector(c); };
    var n = clean(q('.ce-en').value, MAXN), s = q('.ce-es').value, en = q('.ce-ee').value, amt = parseAmt(q('.ce-ea').value);
    if (!n){ msg('계약 이름을 적어 주세요.', true); q('.ce-en').focus(); return; }
    if (!okDate(en)){ msg('만기일을 골라 주세요.', true); q('.ce-ee').focus(); return; }
    if (s && !okDate(s)) s = '';
    if (s && s > en){ msg('시작일이 만기일보다 뒤예요. 날짜를 확인해 주세요.', true); q('.ce-es').focus(); return; }
    if (!isFinite(amt)){ msg('금액은 숫자로 적어 주세요(예: 99,000 · 12만).', true); q('.ce-ea').focus(); return; }
    x.n = n; x.p = clean(q('.ce-ep').value, MAXP); x.k = KINDS.indexOf(q('.ce-ek').value) >= 0 ? q('.ce-ek').value : '기타'; x.s = s; x.e = en;
    x.nd = num(q('.ce-end').value, 0, 730); x.auto = q('.ce-eauto').checked; x.per = q('.ce-eper').value === 'y' ? 'y' : 'm'; x.amt = amt; x.memo = clean(q('.ce-em').value, MAXM); x.ex = 0;
    editing = null; clearUndo(); save(); render(); msg('고쳤어요: ' + x.n + ' (' + info(x).b + ')'); focusIn(x.id, '.ce-edit');
  }
  root.addEventListener('keydown', function(e){
    var li = e.target.closest ? e.target.closest('li.editing') : null; if (!li || e.isComposing) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox'){ e.preventDefault(); saveEdit(li); }
    else if (e.key === 'Escape'){ e.preventDefault(); var id = editing; editing = null; render(); focusIn(id, '.ce-edit'); }
  });
  $('.ce-ub').addEventListener('click', function(){
    if (!undo) return; var x = find(undo.id);
    if (x){ x.s = undo.s; x.e = undo.e; x.rn = undo.rn; x.ex = undo.ex; save(); render(); msg('갱신을 되돌렸어요: ' + x.n + ' (만기 ' + fd(x.e) + ')'); focusIn(x.id, '.ce-renew'); }
    clearUndo();
  });
  el.sort.addEventListener('change', function(){ F.sort = el.sort.value === 'act' ? 'act' : 'end'; save(); render(); });
  $('.ce-imp').addEventListener('click', function(){
    var r = importText(el.paste.value);
    if (!r.add.length){ msg(r.skip ? '만기일을 읽을 수 있는 줄이 없어요. 날짜를 2026-12-31처럼 적었는지 확인해 주세요.' : '붙여 넣은 표가 없어요. 엑셀에서 표를 복사해 위 칸에 붙여 넣어 주세요.', true); el.paste.focus(); return; }
    // 이름·상대·만기일이 같은 계약은 이미 있는 것으로 보고 건너뜀(같은 표를 두 번 붙여도 두 줄이 안 생기게 — 대표 결정 D3)
    var key = function(x){ return [x.n, x.p, x.e].join('\u0001').replace(/\s+/g, '').toLowerCase(); }, seen = {}, dup = 0;
    L.forEach(function(x){ seen[key(x)] = 1; });
    var fresh = r.add.filter(function(x){ var k = key(x); if (seen[k]){ dup++; return false; } seen[k] = 1; return true; });
    if (!fresh.length){ msg('붙여 넣은 ' + dup + '건이 모두 이미 목록에 있어요(이름·상대·만기일이 같음). 새로 넣은 건 없어요.', true); return; }
    r.add = fresh;
    var room = MAX - L.length, add = r.add.slice(0, Math.max(0, room));
    L = L.concat(add); clearUndo(); save(); render(); el.paste.value = '';
    msg(add.length + '건 불러왔어요' + (dup ? ' · ' + dup + '건은 이미 있어 건너뛰었어요' : '') + (r.skip ? ' · ' + r.skip + '줄은 이름이나 만기일을 못 읽어 건너뛰었어요' : '') + (r.add.length > add.length ? ' · ' + MAX + '건이 넘어 ' + (r.add.length - add.length) + '건은 못 넣었어요' : '') + (L.some(function(x){ return x.ex; }) ? ' (예시는 「예시만 지우기」로 지울 수 있어요)' : ''));
  });
  $('.ce-csv').addEventListener('click', function(){
    if (!L.length){ msg('내보낼 계약이 없어요.', true); return; }
    var rows = [['이름', '상대', '종류', '시작일', '만기일', '자동 갱신', '해지 통보(만기 며칠 전)', '금액', '금액 단위(월/연)', '메모', '해지 통보 마감일', '남은 날(만기까지)']];
    L.slice().sort(function(a, b){ return a.e < b.e ? -1 : a.e > b.e ? 1 : 0; }).forEach(function(x){
      var i = info(x);
      rows.push([x.n, x.p, x.k, x.s, x.e, x.auto ? '예' : '아니오', x.nd, x.amt || '', x.per === 'y' ? '연' : '월', x.memo, i.nk, i.b]);
    });
    NDT.csv('계약_만기_' + today() + '.csv', rows, { text: [0, 1, 9, 11] });
    msg('엑셀(CSV) 파일로 내보냈어요. 이 파일을 다시 붙여 넣으면 그대로 불러와요.');
  });
  el.exdel.addEventListener('click', function(){
    var n = L.filter(function(x){ return x.ex; }).length; L = L.filter(function(x){ return !x.ex; }); editing = null; clearUndo(); save(); render();
    msg('예시 ' + n + '건을 지웠어요. 이제 내 계약을 넣어 보세요. (예시는 「예시로 되돌리기」로 다시 볼 수 있어요)'); el.n.focus();
  });
  $('.ce-sample').addEventListener('click', function(){
    var b = this, own = L.filter(function(x){ return !x.ex; }).length;
    NDT.confirm2(b, own ? '한 번 더 누르면 내 계약 ' + own + '건도 지워져요' : '한 번 더 누르면 예시로 바뀌어요', function(){
      L = sample(); F = { k: '', sort: 'end' }; editing = null; clearUndo(); store.clear(); el.warn.hidden = true; render(); msg('예시로 되돌렸어요.');
    });
  });
  store.onChange(function(){
    L = load(); F = loadF(); clearUndo();
    if (editing && !find(editing)) editing = null;
    if (!editing) render();
    msg('다른 탭에서 바꾼 내용을 불러왔어요.');
  });
  NDT.onNewDay(function(){ if (!editing) render(); });
  render();
});
