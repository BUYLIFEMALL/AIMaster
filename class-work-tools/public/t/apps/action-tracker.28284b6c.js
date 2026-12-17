/* 할 일 추적판 — 회의에서 나온 할 일을 끝날 때까지 따라가는 최소 기능판 (R1)
   할 일 추가(무엇을·담당·기한·나온 회의) · 상태 단추 할 일/하는 중/끝/막힘(막힘이면 이유 한 줄) · 「끝」을 누른 날짜 기록
   붙여 넣어 한꺼번에: ① 엑셀 표(할 일 | 담당 | 기한 [| 회의 | 상태], 제목 줄 자동) ② 「회의록 양식기」의 「회의록 복사」 글
     (「[회의록] 회의명」·「· 날짜: …」·「■ 할 일」 아래 「1. 할 일 — 담당 민지 · 10월 13일(화)까지」) ③ 줄마다 한 개(「담당 민지」「@민지」「10/13까지」 읽음)
   담당 없음·기한 없음은 눈에 띄게 · 기한 지남 빨강 · 오늘·내일 노랑 · 막힘 보라 · 끝 회색
   거르기(담당·회의·상태) · 기한 가까운 순 / 최근 넣은 순 · 끝난 일 숨기기
   「다음 회의 점검 글」(회의별 끝·진행·막힘·지남 개수 + 안 끝난 일) · 담당자별 「확인 부탁 글」 · 엑셀(CSV) 내보내기
   내 브라우저에만 저장 · 처음엔 여는 날 기준 예시 · 예시만 지우기 · 예시로 되돌리기 · 다른 탭과 맞춤 · 달력 날짜 기준(영업일 계산 없음) */
NDT.register('action-tracker', function(root, NDT){
  var store = NDT.store('action-tracker');
  var MAX = 200, MAXT = 100, MAXW = 20, MAXM = 40, MAXY = 80;
  var ST = ['할 일', '하는 중', '끝', '막힘'];
  var SORTS = [['due', '기한 가까운 순'], ['new', '최근 넣은 순']];
  var FST = [['', '모든 상태'], ['open', '안 끝난 일만'], ['0', '할 일'], ['1', '하는 중'], ['3', '막힘'], ['2', '끝']];
  var NONE = '__none', LID = 'at-' + NDT.uid();

  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]); return +m[1] >= 1900 && +m[1] <= 2999 && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? s : '';
  }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n).replace(/ $/, ''); }
  function dk(key){ return key ? (key.slice(0, 4) !== today().slice(0, 4) ? key.slice(0, 4) + '년 ' : '') + NDT.dateKo(key) : ''; }
  function md(key){ var p = String(key).split('-'); return (+p[1]) + '/' + (+p[2]); }
  function isEnd(x){ return x.st === 2; }
  function find(id){ for (var k = 0; k < L.length; k++) if (L[k].id === id) return L[k]; return null; }
  function key(s){ return clean(s, 200).replace(/^\(예시\)\s*/, '').replace(/[\s.,·]/g, '').toLowerCase(); }

  // ── 예시: 여는 날 기준(지난주 회의 · 이번 주 회의) ──
  function sample(){
    // 오늘·내일(0·1)만 그대로 두고, 나머지 날짜는 주말이면 가까운 평일로(지난 날은 앞 금요일 · 앞날은 다음 월요일) — 회사 예시가 토·일 날짜로 보이지 않게
    var t = today(), A = function(n){ var k = NDT.addDays(t, n); if (n === 0 || n === 1) return k; while (/[토일]/.test(NDT.dateKo(k))) k = NDT.addDays(k, n < 0 ? -1 : 1); return k; };
    var m1 = '영업지원팀 주간 회의 (' + md(A(-7)) + ')', m2 = '판촉 행사 준비 회의 (' + md(A(-2)) + ')';
    function ex(tt, who, due, mt, st, add, o){ o = o || {}; return { id: NDT.uid(), t: tt, who: who, due: due == null ? '' : A(due), mt: mt, st: st, why: o.why || '', done: o.done == null ? '' : A(o.done), add: A(add), ex: 1 }; }
    return [
      ex('11월 방문 후보 거래처 목록 정리', '준호', -3, m1, 2, -7, { done: -3 }),
      ex('판촉물 견적 두 곳 더 받기', '서연', -1, m1, 1, -7),
      ex('고객 문의 응대 안내문 고치기', '도윤', 0, m1, 0, -7),
      ex('지난달 판매 실적 표 공유', '민지', -6, m1, 2, -7, { done: -6 }),
      ex('고객 감사 문자 문구 쓰기', '도윤', 1, m2, 3, -2, { why: '행사 날짜가 아직 안 정해짐' }),
      ex('행사 장소 후보 알아보기', '', 5, m2, 0, -2),
      ex('사은품 수량 정하기', '서연', null, m2, 0, -2),
      ex('행사 예산안 초안', '민지', 7, m2, 1, -2)
    ];
  }
  function fix(x){
    var st = [0, 1, 2, 3].indexOf(Number(x.st)) >= 0 ? Number(x.st) : 0;
    return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), t: clean(x.t, MAXT), who: clean(x.who, MAXW), due: okDate(x.due), mt: clean(x.mt, MAXM),
      st: st, why: st === 3 ? clean(x.why, MAXY) : '', done: st === 2 ? (okDate(x.done) || today()) : '', add: okDate(x.add) || today(), ex: x.ex ? 1 : 0 };
  }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.items)) return sample();
    return s.items.filter(function(x){ return x && clean(x.t, MAXT); }).slice(0, MAX).map(fix);
  }
  function loadF(){
    var s = store.get(null), f = s && s.f ? s.f : {};
    return { who: typeof f.who === 'string' ? f.who.slice(0, MAXW) : '', mt: typeof f.mt === 'string' ? f.mt.slice(0, MAXM) : '',
      st: FST.some(function(o){ return o[0] === f.st; }) ? f.st : '', sort: f.sort === 'new' ? 'new' : 'due', hide: !!f.hide };
  }
  function loadMt(){ var s = store.get(null); return s && typeof s.lastMt === 'string' ? clean(s.lastMt, MAXM) : ''; }
  var saveOk = true;
  function save(){ saveOk = store.set({ v: 1, items: L, f: F, lastMt: lastMt }); el.warn.hidden = saveOk; }

  // ── 날짜 계산(달력 날짜) ──
  function info(x){
    var t = today(), dd = x.due ? NDT.diffDays(t, x.due) : null, end = isEnd(x);
    var over = !end && dd != null && dd < 0, soon = !end && dd != null && dd >= 0 && dd <= 1;
    var due;
    if (!x.due) due = '기한 없음';
    else if (end) due = '기한 ' + dk(x.due);
    else if (dd < 0) due = dk(x.due) + ' · ' + (-dd) + '일 지남';
    else if (dd === 0) due = '오늘까지 · ' + dk(x.due);
    else if (dd === 1) due = '내일까지 · ' + dk(x.due);
    else due = dk(x.due) + '까지 · D-' + dd;
    return { dd: dd, over: over, soon: soon, due: due, cls: end ? 'done' : x.st === 3 ? 'block' : over ? 'over' : soon ? 'soon' : '' };
  }
  function dueShort(x){
    var i = info(x); if (!x.due) return '기한 없음';
    return i.dd === 0 ? '오늘(' + md(x.due) + ')까지' : i.dd === 1 ? '내일(' + md(x.due) + ')까지' : dk(x.due) + '까지' + (i.over ? ' · ' + (-i.dd) + '일 지남' : '');
  }

  // ── 글 만들기 ──
  function groups(list){
    var order = [], map = {};
    list.forEach(function(x){ var g = x.mt || ''; if (!map[g]){ map[g] = []; order.push(g); } map[g].push(x); });
    return order.map(function(g){ return { mt: g, items: map[g] }; });
  }
  function byDue(a, b){ var x = a.due || '9999-12-31', y = b.due || '9999-12-31'; return x < y ? -1 : x > y ? 1 : 0; }
  function checkText(){
    var scope = F.mt ? L.filter(function(x){ return F.mt === NONE ? !x.mt : x.mt === F.mt; }) : L, out = ['[지난 회의 할 일 점검] ' + NDT.dateKo(today(), true) + ' 기준'];
    if (!scope.length) return out.concat('', '(점검할 할 일이 없어요)').join('\n');
    groups(scope).forEach(function(g){
      var n = { end: 0, prog: 0, block: 0, over: 0 };
      g.items.forEach(function(x){ if (isEnd(x)) n.end++; else if (x.st === 3) n.block++; else n.prog++; if (info(x).over) n.over++; });
      out.push('', '■ ' + (g.mt || '회의 이름 없음') + ' — 끝 ' + n.end + ' · 진행 ' + n.prog + ' · 막힘 ' + n.block + ' · 기한 지남 ' + n.over);
      var open = g.items.filter(function(x){ return !isEnd(x); }).sort(byDue);
      if (!open.length){ out.push('모두 끝났어요.'); return; }
      out.push('안 끝난 일');
      open.forEach(function(x, i){
        out.push((i + 1) + '. ' + x.t + ' — ' + (x.who || '담당 없음') + ' · ' + dueShort(x) + ' · ' + (x.st === 3 ? '막힘' + (x.why ? ': ' + x.why : '') : ST[x.st]));
      });
    });
    return out.join('\n');
  }
  function nudgeText(who){
    var mine = L.filter(function(x){ return x.who === who && !isEnd(x); }).sort(byDue);
    if (!mine.length) return who + ' 님, 회의에서 맡아 주신 일이 모두 끝났어요. 고맙습니다.';
    var out = [who + ' 님, 회의에서 맡아 주신 일 진행 상황 확인 부탁드려요.'];
    mine.forEach(function(x, i){
      var d = info(x), due = !x.due ? '기한 없음' : d.over ? dk(x.due) + '까지 (' + (-d.dd) + '일 지났어요)' : d.dd === 0 ? '오늘(' + md(x.due) + ')까지' : d.dd === 1 ? '내일(' + md(x.due) + ')까지' : dk(x.due) + '까지';
      out.push((i + 1) + '. ' + x.t + ' — ' + due + (x.mt ? ' · ' + x.mt : '') + (x.st === 3 ? ' · 막힘' + (x.why ? ': ' + x.why : '') : ''));
    });
    out.push('끝난 일은 알려 주시고, 막힌 게 있으면 편하게 말씀해 주세요.');
    return out.join('\n');
  }

  // ── 붙여넣기 읽기 ──
  var BUL = /^\s*(?:[-*•·▪■□○●▶✔☐☑]+|\d+\s*[.)]|\(\d+\))\s*/;
  var TH = { t: /^(할\s?일|할 일 내용|업무|업무 ?내용|내용|과제|실행 ?과제|항목|액션|액션 ?아이템|무엇을|action( item)?|todo|to-?do|task)$/i, who: /^(담당|담당자|담당자명|책임자|누가|owner|assignee)$/i,
    due: /^(기한|마감|마감일|마감 ?기한|기일|날짜|일자|언제까지|완료일|완료 ?기한|완료 ?예정일?|due)$/i, mt: /^(회의|회의명|회의 ?이름|나온 ?회의|출처|meeting)$/i,
    st: /^(상태|진행|진행 ?상황|status)$/i, why: /^(막힌 ?이유|막힘 ?이유|이유|비고|메모)$/i, other: /^(번호|순번|no\.?|#|구분|결정|결정 ?사항)$/i };
  function headCell(x){ x = x.trim(); return !x || Object.keys(TH).some(function(k){ return TH[k].test(x); }); }
  function stOf(s){ s = String(s || '').trim(); return /^(끝|끝남|완료|완료됨|마침|done|ok|o|✔|☑)$/i.test(s) ? 2 : /막힘|막혔|보류|중단|blocked|hold/i.test(s) ? 3 : /하는\s?중|진행|작업\s?중|doing|wip/i.test(s) ? 1 : /^(할\s?일|대기|예정|시작\s?전|todo|to-?do|x|☐)$/i.test(s) ? 0 : -1; }
  function dueOf(s, base){   // 「2026-10-13」「2026. 10. 13.」「10/13」「10월 13일(화)까지」「~10/13」「내일까지」 → YYYY-MM-DD (못 읽으면 '')
    s = String(s || '').trim().replace(/^~\s*/, '').replace(/\s*까지$/, '').replace(/\s+(오전|오후)?\s*\d{1,2}:\d{2}(:\d{2})?$/, '');
    var b = base || today(), rel = { '오늘': 0, '내일': 1, '모레': 2 };
    // 「금요일까지」(기준일부터 가장 가까운 그 요일, 기준일 포함) · 「이번 주 금요일」·「다음 주 화요일」(월요일 시작 주) · 「월말」·「이번 달 말」
    var wm = /^(이번\s?주|다음\s?주|다다음\s?주)?\s*([월화수목금토일])요일$/.exec(s);
    if (wm){
      var bp = b.split('-'), bd = new Date(+bp[0], +bp[1] - 1, +bp[2]).getDay(), wd = '일월화수목금토'.indexOf(wm[2]);
      return NDT.addDays(b, !wm[1] ? (wd - bd + 7) % 7 : -((bd + 6) % 7) + (wd + 6) % 7 + (/다다음/.test(wm[1]) ? 14 : /다음/.test(wm[1]) ? 7 : 0));
    }
    if (/^(이번\s?달\s?말|이달\s?말|월말|이번\s?달\s?말일|말일)$/.test(s)){ var mp = b.split('-'); return NDT.dayKey(new Date(+mp[0], +mp[1], 0).getTime()); }
    s = s.replace(/\s*\(?[일월화수목금토](요일)?\)?$/, '').trim();
    if (rel[s] != null) return NDT.addDays(b, rel[s]);
    var m, y, mo, d;
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/.exec(s))){ y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?$/.exec(s))){
      y = +b.slice(0, 4); mo = +m[1]; d = +m[2];
      var cand = y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      if (okDate(cand) && NDT.diffDays(cand, b) > 60) y++;   // 기준보다 두 달 넘게 앞이면 다음 해(12월 회의에 「1/5」)
    } else return '';
    return okDate(y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0'));
  }
  // 한 줄 글 → {t, who, due, st}: 「할 일 — 담당 민지 · 10월 13일(화)까지」(회의록 양식기) · 「할 일 @민지 10/13까지」 · 「할 일 (담당: 민지, ~10/13)」 · 「… 금요일까지」「… 다음 주 화요일까지」「… 월말까지」
  var DATE_TAIL = /\s*[(\[]?\s*(~\s*)?((?:\d{4}\s*[-./년]\s*)?\d{1,2}\s*[-./월]\s*\d{1,2}\s*일?\.?(?:\s*\(?[일월화수목금토](?:요일)?\)?)?|오늘|내일|모레|(?:(?:이번|다음|다다음)\s?주\s*)?[월화수목금토일]요일|이번\s?달\s?말|월말)\s*(까지)?\s*[)\]]?\s*$/;
  function lineTodo(s, base){
    s = String(s || '').replace(BUL, '').trim();
    var who = '', due = '', t = s, m = /^(.*?)\s+[—–]\s+(.+)$/.exec(s);
    if (m){
      var rest = [];
      m[2].split(/\s*·\s*/).forEach(function(p){
        var w = /^담당\s*[:：]?\s*(.+)$/.exec(p), d = dueOf(p, base);
        if (w && !who) who = w[1].trim(); else if (d && !due) due = d; else rest.push(p);
      });
      if (who || due){ t = m[1].trim() + (rest.length ? ' (' + rest.join(', ') + ')' : ''); return { t: t, who: who, due: due, st: -1 }; }
    }
    var w2 = /\s*[(\[]?\s*담당(?:자)?\s*[:：]?\s*([^\s,·)\]]{1,20})\s*[)\]]?/.exec(t) || /\s*@([^\s,·)]{1,20})/.exec(t);
    if (w2){ who = w2[1]; t = (t.slice(0, w2.index) + ' ' + t.slice(w2.index + w2[0].length)).trim(); }
    var d2 = DATE_TAIL.exec(t);
    // 끝에 붙은 날짜만 기한으로: 「~」·「까지」가 있거나 「10월 13일」·「10/13」·「2026-10-13」처럼 날짜가 분명할 때(「보고서 1.2」 같은 번호는 그대로)
    if (d2 && (d2[1] || d2[3] || /월|\//.test(d2[2]) || /^\d{4}/.test(d2[2]) || /^(오늘|내일|모레)$/.test(d2[2]) || /주\s*[월화수목금토일]요일$/.test(d2[2]))){ var dv = dueOf(d2[2], base); if (dv){ due = dv; t = t.slice(0, d2.index).replace(/[\s,·(\[-]+$/, '').trim(); } }
    t = t.replace(/\(\s*[,·]?\s*\)$/, '').trim();
    return { t: t, who: who, due: due, st: -1 };
  }
  function parseImport(raw){
    raw = String(raw || '').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '');
    var res = { kind: '', mt: '', rows: [] }; if (!raw.trim()) return res;
    var lines = raw.split('\n');
    // ② 회의록 양식기 글 — 「[회의록]」 머리 또는 「■ 할 일」 칸이 있으면
    if (/^\s*\[회의록\]/.test(raw) || lines.some(function(l){ return /^\s*■\s*할\s?일/.test(l); })){
      res.kind = 'min';
      var title = '', date = '', on = !lines.some(function(l){ return /^\s*■/.test(l); });
      lines.forEach(function(l){
        var m = /^\s*\[회의록\]\s*(.*)$/.exec(l); if (m && !title) title = m[1].trim();
        var d = /^\s*·\s*날짜\s*[:：]\s*(.+)$/.exec(l); if (d && !date) date = dueOf(d[1].replace(/\s*\([일월화수목금토]\)\s*$/, ''), today());
      });
      lines.forEach(function(l){
        var s = l.trim();
        if (/^■/.test(s)){ on = /^■\s*할\s?일/.test(s); return; }
        if (!on || !s || /^\(없음\)$/.test(s) || !BUL.test(s)) return;
        var x = lineTodo(s, date || today()); if (x.t) res.rows.push(x);
      });
      if (title) res.mt = clean(title + (date ? ' (' + md(date) + ')' : ''), MAXM);
      return res;
    }
    // ① 엑셀 표(탭) · CSV(첫 줄이 제목 낱말일 때)
    var tab = raw.indexOf('\t') >= 0, first = lines[0], csvHead = !tab && first.indexOf(',') >= 0 ? (NDT.parseTable(first)[0] || []) : [];
    var csv = csvHead.length > 1 && csvHead.every(headCell) && csvHead.some(function(x){ return TH.t.test(x) || TH.who.test(x) || TH.due.test(x); });
    if (tab || csv){
      res.kind = 'table';
      var rows = NDT.parseTable(raw), map = null, h = rows[0] ? rows[0].map(function(x){ return x.replace(BUL, '').trim(); }) : [];
      if (h.length && h.every(headCell) && h.some(Boolean)){
        rows.shift(); res.head = true;
        var fi = function(re){ for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; };
        map = { t: fi(TH.t), who: fi(TH.who), due: fi(TH.due), mt: fi(TH.mt), st: fi(TH.st), why: fi(TH.why) };
        if (map.t < 0) for (var i = 0; i < h.length; i++) if ([map.who, map.due, map.mt, map.st, map.why].indexOf(i) < 0 && !TH.other.test(h[i])){ map.t = i; break; }
        if (map.t < 0) map = null;
      }
      rows.forEach(function(r){
        var c = r.map(function(x){ return x.trim(); }), x = { t: '', who: '', due: '', mt: '', st: -1, why: '' }, extra = [];
        if (map){
          x.t = c[map.t] || ''; if (map.who >= 0) x.who = c[map.who] || ''; if (map.mt >= 0) x.mt = c[map.mt] || ''; if (map.why >= 0) x.why = c[map.why] || '';
          if (map.st >= 0) x.st = stOf(c[map.st]);
          if (map.due >= 0 && c[map.due]){ x.due = dueOf(c[map.due]); if (!x.due) extra.push(c[map.due]); }
        } else {
          var rest = c.filter(Boolean); if (rest.length > 1 && /^\d+[.)]?$/.test(rest[0])) rest.shift();
          if (rest.length === 1){ var lt = lineTodo(rest[0]); x.who = lt.who; x.due = lt.due; rest = [lt.t]; }   // 칸이 하나뿐인 줄은 「@민지 금요일까지」 같은 글도 읽음
          x.t = rest.shift() || '';
          rest.forEach(function(v){ var d = dueOf(v), s = stOf(v); if (d && !x.due) x.due = d; else if (s >= 0 && x.st < 0) x.st = s; else if (!x.who && v.length <= MAXW) x.who = v; else extra.push(v); });
        }
        x.t = x.t.replace(BUL, '').trim(); if (extra.length) x.t = (x.t ? x.t + ' ' : '') + '(' + extra.join(', ') + ')';
        if (x.t) res.rows.push(x);
      });
      return res;
    }
    // ③ 줄마다 한 개
    res.kind = 'lines';
    lines.forEach(function(l){ if (!l.trim() || /^(할\s?일|해야 할 일|todo)\s*[:：]?$/i.test(l.trim())) return; var x = lineTodo(l); if (x.t) res.rows.push(x); });
    return res;
  }

  // ── 화면 ──
  var L = load(), F = loadF(), lastMt = loadMt(), editing = null, impMtTouched = false, lastCopy = '';
  root.innerHTML =
    '<p class="at-sum" aria-live="polite"></p>' +
    '<p class="at-warn" hidden>이 브라우저가 저장을 막고 있어요. 지금 화면은 쓸 수 있지만 새로고침하면 사라져요. 「엑셀(CSV)로 내보내기」로 옮겨 두세요.</p>' +
    '<datalist id="' + LID + '-w"></datalist><datalist id="' + LID + '-m"></datalist>' +
    '<form class="at-add" novalidate>' +
      '<div class="at-grid">' +
        '<label class="at-f at-ft"><span class="ndt-k">무엇을</span><input class="ndt-in at-t" maxlength="' + MAXT + '" placeholder="예: 판촉물 견적 두 곳 더 받기" autocomplete="off"></label>' +
        '<label class="at-f at-fw"><span class="ndt-k">담당</span><input class="ndt-in at-w" maxlength="' + MAXW + '" placeholder="예: 서연" autocomplete="off" list="' + LID + '-w"></label>' +
        '<label class="at-f at-fd"><span class="ndt-k">기한</span><input class="ndt-in at-d" type="date" min="1900-01-01" max="2999-12-31"></label>' +
        '<label class="at-f at-fm"><span class="ndt-k">나온 회의</span><input class="ndt-in at-m" maxlength="' + MAXM + '" placeholder="예: 주간 회의 (10/6)" autocomplete="off" list="' + LID + '-m"></label>' +
        '<button type="submit" class="ndt-btn pri at-addb">+ 할 일 추가</button>' +
      '</div>' +
    '</form>' +
    '<details class="at-imp"><summary>붙여 넣어 한꺼번에 넣기 <small>엑셀 표 · 회의록 글 · 줄마다 한 개</small></summary><div class="at-impb">' +
      '<p class="ndt-muted at-imph">엑셀에서 「할 일 · 담당 · 기한」 칸을 복사하거나, 「회의록 양식기」의 「회의록 복사」 글을 통째로 붙여 넣으세요. 할 일 부분만 골라 읽어요.</p>' +
      '<textarea class="ndt-in at-imptx" rows="4" aria-label="붙여 넣을 내용" placeholder="예) 판촉물 견적 두 곳 더 받기 | 서연 | 10/7 (엑셀에서 복사한 칸)&#10;또는 「회의록 복사」 글 전체"></textarea>' +
      '<label class="at-f"><span class="ndt-k">나온 회의 <small>(회의록 글이면 저절로 채워져요)</small></span><input class="ndt-in at-impmt" maxlength="' + MAXM + '" autocomplete="off" list="' + LID + '-m" placeholder="예: 영업지원팀 주간 회의 (10/6)"></label>' +
      '<p class="at-impinfo" aria-live="polite"></p>' +
      '<ol class="at-impv"></ol>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn pri at-impgo" disabled>넣을 할 일이 없어요</button><button type="button" class="ndt-btn ghost at-impclr">비우기</button></div>' +
    '</div></details>' +
    '<p class="at-msg" aria-live="polite"></p>' +
    '<div class="at-filter">' +
      '<label><span class="ndt-k">담당</span><select class="ndt-in at-fwho"></select></label>' +
      '<label><span class="ndt-k">회의</span><select class="ndt-in at-fmt"></select></label>' +
      '<label><span class="ndt-k">상태</span><select class="ndt-in at-fst">' + FST.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label><span class="ndt-k">정렬</span><select class="ndt-in at-sort">' + SORTS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="at-hide"><input type="checkbox" class="at-hidek"> 끝난 일 숨기기</label>' +
    '</div>' +
    '<p class="at-count ndt-muted"></p>' +
    '<ul class="at-list" aria-label="할 일"></ul>' +
    '<div class="at-out">' +
      '<p class="at-oh">회의 전에 · 담당자에게</p>' +
      '<div class="at-orows"><div class="at-orow"><button type="button" class="ndt-btn pri at-check">다음 회의 점검 글 복사</button><span class="ndt-muted at-cscope"></span></div>' +
      '<div class="at-orow"><select class="ndt-in at-pwho" aria-label="확인 부탁 글을 보낼 담당자"></select><button type="button" class="ndt-btn at-nudge">확인 부탁 글 복사</button></div>' +
      '<div class="at-orow"><button type="button" class="ndt-btn at-csv">엑셀(CSV)로 내보내기</button></div></div>' +
      '<div class="at-fbp"></div>' +
      '<details class="at-pv"><summary>복사될 글 미리 보기</summary><pre class="at-pre"></pre></details>' +
    '</div>' +
    '<div class="ndt-row at-foot"><button type="button" class="ndt-btn sm at-exdel">예시만 지우기</button><button type="button" class="ndt-btn sm ghost at-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted at-note">기한은 달력 날짜로 세요(주말 포함). 할 일·이름은 이 브라우저에만 저장돼요. 다음 회의 첫 5분에 「다음 회의 점검 글」로 지난 할 일부터 확인하세요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { sum: $('.at-sum'), warn: $('.at-warn'), dlw: root.querySelector('#' + LID + '-w'), dlm: root.querySelector('#' + LID + '-m'), form: $('.at-add'), t: $('.at-t'), w: $('.at-w'), d: $('.at-d'), m: $('.at-m'),
    imp: $('.at-imp'), imptx: $('.at-imptx'), impmt: $('.at-impmt'), impinfo: $('.at-impinfo'), impv: $('.at-impv'), impgo: $('.at-impgo'),
    msg: $('.at-msg'), fwho: $('.at-fwho'), fmt: $('.at-fmt'), fst: $('.at-fst'), sort: $('.at-sort'), hide: $('.at-hidek'), count: $('.at-count'), list: $('.at-list'),
    check: $('.at-check'), cscope: $('.at-cscope'), pwho: $('.at-pwho'), nudge: $('.at-nudge'), csv: $('.at-csv'), fbp: $('.at-fbp'), pre: $('.at-pre'), exdel: $('.at-exdel') };
  el.m.value = lastMt;

  var msgT = 0;
  function msg(t, warn){ el.msg.textContent = t; el.msg.classList.toggle('warn', !!warn); clearTimeout(msgT); if (t) msgT = setTimeout(function(){ el.msg.textContent = ''; el.msg.classList.remove('warn'); }, 9000); }
  function names(){ var o = [], seen = {}; L.forEach(function(x){ if (x.who && !seen[x.who]){ seen[x.who] = 1; o.push(x.who); } }); return o; }
  function meets(){ var o = [], seen = {}; L.forEach(function(x){ if (x.mt && !seen[x.mt]){ seen[x.mt] = 1; o.push(x.mt); } }); return o; }
  function opt(v, label, cur){ return '<option value="' + NDT.esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + NDT.esc(label) + '</option>'; }
  function openOf(who){ return L.filter(function(x){ return x.who === who && !isEnd(x); }).length; }

  function stepsHtml(x){
    return '<div class="at-steps" role="group" aria-label="' + NDT.esc(x.t) + ' 상태">' + [0, 1, 2, 3].map(function(s){
      return '<button type="button" class="at-st s' + s + (s === x.st ? ' cur' : '') + '" data-s="' + s + '" aria-pressed="' + (s === x.st) + '">' + ST[s] + '</button>';
    }).join('') + '</div>';
  }
  function editHtml(x){
    return '<li class="at-item editing" data-id="' + NDT.esc(x.id) + '"><div class="at-ef">' +
      '<label class="at-f"><span class="ndt-k">무엇을</span><input class="ndt-in at-et" maxlength="' + MAXT + '" value="' + NDT.esc(x.t) + '"></label>' +
      '<div class="at-two"><label class="at-f"><span class="ndt-k">담당</span><input class="ndt-in at-ew" maxlength="' + MAXW + '" list="' + LID + '-w" autocomplete="off" value="' + NDT.esc(x.who) + '"></label>' +
      '<label class="at-f"><span class="ndt-k">기한</span><input class="ndt-in at-ed" type="date" min="1900-01-01" max="2999-12-31" value="' + NDT.esc(x.due) + '"></label></div>' +
      '<label class="at-f"><span class="ndt-k">나온 회의</span><input class="ndt-in at-em" maxlength="' + MAXM + '" list="' + LID + '-m" autocomplete="off" value="' + NDT.esc(x.mt) + '"></label>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm pri at-esave">저장</button><button type="button" class="ndt-btn sm at-ecancel">취소</button><button type="button" class="ndt-btn sm ghost at-edel">지우기</button></div>' +
      '</div></li>';
  }
  function rowHtml(x){
    if (x.id === editing) return editHtml(x);
    var i = info(x), end = isEnd(x);
    return '<li class="at-item' + (i.cls ? ' ' + i.cls : '') + '" data-id="' + NDT.esc(x.id) + '">' +
      '<div class="at-top"><span class="at-due' + (i.over ? ' over' : i.soon ? ' soon' : !x.due && !end ? ' none' : '') + '">' + NDT.esc(i.due) + '</span>' +
        (x.mt ? '<span class="at-mt">' + NDT.esc(x.mt) + '</span>' : '<span class="at-mt nomt">회의 이름 없음</span>') + '</div>' +
      '<p class="at-tt">' + NDT.esc(x.t) + (x.ex ? ' <small class="at-ex">예시</small>' : '') + '</p>' +
      (!end && !x.who ? '<p class="at-flag nowho"><span>담당 없음 — 이대로면 아무도 안 해요</span><button type="button" class="ndt-btn sm at-fixw">담당 정하기</button></p>' : '') +
      (!end && !x.due ? '<p class="at-flag nodue"><span>기한 없음 — 언제까지 할지 정해 주세요</span><button type="button" class="ndt-btn sm at-fixd">기한 정하기</button></p>' : '') +
      stepsHtml(x) +
      (x.st === 3 ? '<label class="at-whyf"><span>막힌 이유</span><input class="ndt-in at-why" maxlength="' + MAXY + '" autocomplete="off" placeholder="예: 행사 날짜가 안 정해짐" value="' + NDT.esc(x.why) + '"></label>' : '') +
      '<div class="at-meta"><p class="at-who">' + (x.who ? '<span>담당 <b>' + NDT.esc(x.who) + '</b></span>' : '') + (end ? '<span class="at-donet">' + NDT.esc(dk(x.done)) + ' 끝냄</span>' : '') + '</p>' +
        '<button type="button" class="ndt-btn sm ghost at-edit">고치기</button></div>' +
      '</li>';
  }
  function matchF(x, skipHide){
    if (F.who && (F.who === NONE ? x.who : x.who !== F.who)) return false;
    if (F.mt && (F.mt === NONE ? x.mt : x.mt !== F.mt)) return false;
    if (!skipHide && F.hide && isEnd(x)) return false;
    if (F.st === 'open') return !isEnd(x);
    if (F.st !== '') return String(x.st) === F.st;
    return true;
  }
  function visible(){
    var idx = {}; L.forEach(function(x, k){ idx[x.id] = k; });
    return L.filter(function(x){ return matchF(x); }).sort(function(a, b){
      var ea = isEnd(a) ? 1 : 0, eb = isEnd(b) ? 1 : 0; if (ea !== eb) return ea - eb;
      if (ea) return a.done < b.done ? 1 : a.done > b.done ? -1 : idx[b.id] - idx[a.id];   // 끝난 일은 최근에 끝낸 순
      if (F.sort === 'new') return idx[b.id] - idx[a.id];
      return byDue(a, b) || idx[a.id] - idx[b.id];
    });
  }
  function render(){
    var act = L.filter(function(x){ return !isEnd(x); }), n = { over: 0, soon: 0, block: 0, miss: 0 };
    act.forEach(function(x){ var i = info(x); if (i.over) n.over++; else if (i.soon) n.soon++; if (x.st === 3) n.block++; if (!x.who || !x.due) n.miss++; });
    el.sum.innerHTML = '<span>안 끝난 일 <b>' + act.length + '</b></span> <span class="o">기한 지남 <b>' + n.over + '</b></span> <span class="s">오늘·내일 <b>' + n.soon + '</b></span>' +
      ' <span class="b">막힘 <b>' + n.block + '</b></span> <span class="m">담당·기한 빠짐 <b>' + n.miss + '</b></span>';
    var W = names(), M = meets();
    if (F.who && F.who !== NONE && W.indexOf(F.who) < 0) F.who = '';
    if (F.mt && F.mt !== NONE && M.indexOf(F.mt) < 0) F.mt = '';
    var noW = L.some(function(x){ return !x.who; }), noM = L.some(function(x){ return !x.mt; });
    el.fwho.innerHTML = opt('', '모든 담당', F.who) + W.map(function(w){ return opt(w, w, F.who); }).join('') + (noW ? opt(NONE, '담당 없음', F.who) : '');
    el.fmt.innerHTML = opt('', '모든 회의', F.mt) + M.map(function(m){ return opt(m, m, F.mt); }).join('') + (noM ? opt(NONE, '회의 이름 없음', F.mt) : '');
    el.fst.value = F.st; el.sort.value = F.sort; el.hide.checked = F.hide;
    el.dlw.innerHTML = W.map(function(w){ return '<option value="' + NDT.esc(w) + '">'; }).join('');
    el.dlm.innerHTML = M.map(function(m){ return '<option value="' + NDT.esc(m) + '">'; }).join('');
    var V = visible(), hid = F.hide ? L.filter(function(x){ return isEnd(x) && matchF(x, true); }).length : 0;
    el.count.textContent = '보이는 할 일 ' + V.length + '건 / 전체 ' + L.length + '건' + (hid ? ' · 끝난 일 ' + hid + '건 숨김' : '');
    el.list.innerHTML = V.length ? V.map(rowHtml).join('') : '<li class="at-empty">' + (L.length ? '고른 조건에 맞는 할 일이 없어요. 거르기를 바꿔 보세요.' : '아직 할 일이 없어요. 위에서 넣거나 회의록 글을 붙여 넣어 보세요.') + '</li>';
    // 글 복사 칸
    var WP = W.slice().sort(function(a, b){ return openOf(b) - openOf(a) || W.indexOf(a) - W.indexOf(b); });
    var curP = F.who && F.who !== NONE ? F.who : el.pwho.value;
    if (WP.indexOf(curP) < 0) curP = WP[0] || '';
    el.pwho.innerHTML = WP.length ? WP.map(function(w){ return opt(w, w + ' 님 (안 끝난 일 ' + openOf(w) + ')', curP); }).join('') : '<option value="">담당자가 없어요</option>';
    el.nudge.disabled = !W.length;
    el.cscope.textContent = F.mt ? (F.mt === NONE ? '회의 이름 없는 할 일만' : '「' + F.mt + '」만') : '모든 회의 · 회의별로 묶음';
    var Vn = visible().length; el.csv.textContent = '엑셀(CSV)로 내보내기 · ' + Vn + '건'; el.csv.disabled = !Vn;
    el.pre.textContent = lastCopy || checkText();
    el.exdel.hidden = !L.some(function(x){ return x.ex; });
  }
  function focusIn(id, cls){ var li = root.querySelector('.at-item[data-id="' + id + '"]'), f = li && li.querySelector(cls); if (f) try { f.focus({ preventScroll: true }); } catch(e){} }

  // ── 추가 ──
  el.form.addEventListener('submit', function(e){
    e.preventDefault();
    var t = clean(el.t.value, MAXT), who = clean(el.w.value, MAXW), due = okDate(el.d.value), mt = clean(el.m.value, MAXM);
    if (!t){ msg('무엇을 할지 적어 주세요.', true); el.t.focus(); return; }
    if (L.length >= MAX){ msg('할 일은 ' + MAX + '개까지 넣을 수 있어요. 끝난 일을 지운 뒤 넣어 주세요.', true); return; }
    L.push({ id: NDT.uid(), t: t, who: who, due: due, mt: mt, st: 0, why: '', done: '', add: today(), ex: 0 });
    lastMt = mt; save(); render();
    el.t.value = ''; el.w.value = ''; el.d.value = '';
    msg('넣었어요: ' + t + (!who ? ' · 담당이 비어 있어요' : '') + (!due ? ' · 기한이 비어 있어요' : ''), !who || !due);
    el.t.focus();
  });

  // ── 붙여넣기 불러오기 ──
  var parsed = null;
  function impPreview(){
    parsed = parseImport(el.imptx.value);
    if (!impMtTouched) el.impmt.value = parsed.mt || '';
    var rows = parsed.rows, mtv = clean(el.impmt.value, MAXM), dup = 0;
    var have = {}; L.forEach(function(x){ have[key(x.t) + '|' + x.who + '|' + x.mt] = 1; });
    rows.forEach(function(r){ r.dup = !!have[key(r.t) + '|' + clean(r.who, MAXW) + '|' + (clean(r.mt, MAXM) || mtv)]; if (r.dup) dup++; });
    var KIND = { min: '「회의록 양식기」 글로 읽었어요', table: '엑셀 표로 읽었어요' + (parsed.head ? '(제목 줄은 건너뜀)' : ''), lines: '줄마다 할 일 하나로 읽었어요' };
    el.impinfo.textContent = !el.imptx.value.trim() ? '' : rows.length ? KIND[parsed.kind] + ' · 할 일 ' + rows.length + '개' + (dup ? ' (이미 있는 ' + dup + '개는 건너뜀)' : '') : '할 일을 찾지 못했어요. 한 줄에 할 일 하나씩 적어 보세요.';
    el.impv.innerHTML = rows.slice(0, 12).map(function(r){
      return '<li class="' + (r.dup ? 'dup' : '') + '"><b>' + NDT.esc(r.t) + '</b> <span>' + (r.who ? '담당 ' + NDT.esc(r.who) : '<em>담당 없음</em>') + ' · ' + (r.due ? NDT.esc(dk(r.due)) + '까지' : '<em>기한 없음</em>') +
        (r.st >= 0 ? ' · ' + ST[r.st] : '') + (r.dup ? ' · 이미 있음' : '') + '</span></li>';
    }).join('') + (rows.length > 12 ? '<li class="more">… 그 밖에 ' + (rows.length - 12) + '개</li>' : '');
    var nn = rows.length - dup;
    el.impgo.disabled = !nn; el.impgo.textContent = nn ? '할 일 ' + nn + '개 넣기' : '넣을 할 일이 없어요';
  }
  el.imptx.addEventListener('input', impPreview);
  el.impmt.addEventListener('input', function(){ impMtTouched = !!el.impmt.value.trim(); impPreview(); });
  el.impgo.addEventListener('click', function(){
    if (!parsed) return;
    var mtv = clean(el.impmt.value, MAXM), put = 0, drop = 0, skip = 0;
    parsed.rows.forEach(function(r){
      if (r.dup){ skip++; return; }
      if (L.length >= MAX){ drop++; return; }
      L.push(fix({ id: NDT.uid(), t: r.t, who: r.who, due: r.due, mt: clean(r.mt, MAXM) || mtv, st: r.st >= 0 ? r.st : 0, why: r.why || '', done: r.st === 2 ? today() : '', add: today(), ex: 0 }));
      put++;
    });
    if (mtv){ lastMt = mtv; el.m.value = mtv; }   // 이어서 손으로 넣는 할 일도 같은 회의로
    save(); el.imptx.value = ''; impMtTouched = false; el.impmt.value = ''; impPreview(); render();
    msg('할 일 ' + put + '개를 넣었어요.' + (skip ? ' 이미 있는 ' + skip + '개는 건너뛰었어요.' : '') + (drop ? ' ' + drop + '개는 못 넣었어요(' + MAX + '개까지).' : ''), !!drop);
  });
  $('.at-impclr').addEventListener('click', function(){ el.imptx.value = ''; impMtTouched = false; el.impmt.value = ''; impPreview(); el.imptx.focus(); });

  // ── 목록 단추 ──
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var li = b.closest('li.at-item'), id = li ? li.getAttribute('data-id') : '', x = id ? find(id) : null;
    if (!x) return;
    if (b.classList.contains('at-st')){
      var s = Number(b.getAttribute('data-s'));
      if (s === x.st){ msg('이미 「' + ST[s] + '」이에요.'); return; }
      x.st = s; x.done = s === 2 ? today() : ''; if (s !== 3) x.why = '';
      save(); render();
      if (s === 3){ focusIn(id, '.at-why'); msg(x.t + ' → 막힘. 막힌 이유를 한 줄 적어 두면 다음 회의에서 같이 풀 수 있어요.'); }
      else { msg(x.t + ' → 「' + ST[s] + '」' + (s === 2 && F.hide ? ' (끝난 일 숨기기가 켜져 있어 목록에서 숨겼어요)' : '')); focusIn(id, '.at-st[data-s="' + s + '"]'); }
    } else if (b.classList.contains('at-edit') || b.classList.contains('at-fixw') || b.classList.contains('at-fixd')){
      editing = id; render();
      var f = root.querySelector('.at-item.editing ' + (b.classList.contains('at-fixw') ? '.at-ew' : b.classList.contains('at-fixd') ? '.at-ed' : '.at-et'));
      if (f){ f.focus(); if (f.select && f.type !== 'date') f.select(); }
    } else if (b.classList.contains('at-esave')) saveEdit(li);
    else if (b.classList.contains('at-ecancel')){ editing = null; render(); focusIn(id, '.at-edit'); }
    else if (b.classList.contains('at-edel')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ L = L.filter(function(y){ return y.id !== id; }); editing = null; save(); render(); msg('지웠어요: ' + x.t); });
    }
  });
  function saveEdit(li){
    var x = find(li.getAttribute('data-id')); if (!x) return;
    var q = function(c){ return li.querySelector(c); }, t = clean(q('.at-et').value, MAXT);
    if (!t){ msg('무엇을 할지 적어 주세요.', true); q('.at-et').focus(); return; }
    x.t = t; x.who = clean(q('.at-ew').value, MAXW); x.due = okDate(q('.at-ed').value); x.mt = clean(q('.at-em').value, MAXM); x.ex = 0;
    editing = null; save(); render(); msg('고쳤어요: ' + x.t); focusIn(x.id, '.at-edit');
  }
  root.addEventListener('keydown', function(e){
    var li = e.target.closest ? e.target.closest('li.editing') : null; if (!li || e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && e.target.tagName === 'INPUT'){ e.preventDefault(); saveEdit(li); }
    else if (e.key === 'Escape'){ e.preventDefault(); var id = editing; editing = null; render(); focusIn(id, '.at-edit'); }
  });
  root.addEventListener('input', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('at-why')) return;
    var x = find(t.closest('li.at-item').getAttribute('data-id')); if (!x) return;
    x.why = clean(t.value, MAXY); save(); el.pre.textContent = lastCopy || checkText();
  });

  // ── 거르기 ──
  el.fwho.addEventListener('change', function(){ F.who = el.fwho.value; save(); render(); });
  el.fmt.addEventListener('change', function(){ F.mt = el.fmt.value; save(); render(); });
  el.fst.addEventListener('change', function(){ F.st = el.fst.value; save(); render(); });
  el.sort.addEventListener('change', function(){ F.sort = el.sort.value === 'new' ? 'new' : 'due'; save(); render(); });
  el.hide.addEventListener('change', function(){ F.hide = el.hide.checked; save(); render(); });

  // ── 글 복사 · CSV ──
  function copyBtn(btn, text, label){
    btn.textContent = label; btn.classList.remove('ndt-ok');
    lastCopy = text; el.pre.textContent = text;
    NDT.copy(text, { btn: btn, okText: '복사됨 · 붙여 넣으세요', fallbackParent: el.fbp });
  }
  el.check.addEventListener('click', function(){ copyBtn(el.check, checkText(), '다음 회의 점검 글 복사'); });
  el.nudge.addEventListener('click', function(){ var w = el.pwho.value; if (!w) return; copyBtn(el.nudge, nudgeText(w), '확인 부탁 글 복사'); });
  el.pwho.addEventListener('change', function(){ lastCopy = ''; el.pre.textContent = checkText(); });
  el.csv.addEventListener('click', function(){
    var V = visible(); if (!V.length) return;
    // 할 일·담당·회의·이유 칸은 늘 글자로(「10-3」「1/4」 같은 글이 엑셀에서 날짜로 바뀌지 않게) — 제목 줄은 그대로
    var tx = function(v){ return v ? '="' + String(v).replace(/"/g, '""') + '"' : ''; };
    var rows = [['할 일', '담당', '기한', '나온 회의', '상태', '막힌 이유', '끝낸 날']].concat(V.map(function(x){ return [tx(x.t), tx(x.who), x.due, tx(x.mt), ST[x.st], tx(x.why), x.done]; }));
    NDT.csv('할일추적판_' + today() + '.csv', rows);
    msg('엑셀(CSV) 파일로 ' + V.length + '건을 내려받았어요.');
  });
  el.exdel.addEventListener('click', function(){
    var n = L.filter(function(x){ return x.ex; }).length; L = L.filter(function(x){ return !x.ex; }); editing = null; F.who = ''; F.mt = ''; lastCopy = ''; save(); render();
    msg('예시 ' + n + '건을 지웠어요. 이제 내 할 일을 넣어 보세요. (예시는 「예시로 되돌리기」로 다시 볼 수 있어요)'); el.t.focus();
  });
  $('.at-sample').addEventListener('click', function(){
    var b = this, own = L.filter(function(x){ return !x.ex; }).length;
    NDT.confirm2(b, own ? '한 번 더 누르면 내 할 일 ' + own + '개도 지워져요' : '한 번 더 누르면 예시로 바뀌어요', function(){
      L = sample(); F = { who: '', mt: '', st: '', sort: 'due', hide: false }; lastMt = ''; el.m.value = ''; editing = null; lastCopy = ''; store.clear(); el.warn.hidden = true; render(); msg('예시로 되돌렸어요.');
    });
  });

  // 다른 탭에서 바꾸면 이 탭도 따라감 · 자정 넘기면 기한 색 다시 계산
  store.onChange(function(){
    L = load(); F = loadF(); lastMt = loadMt();
    if (editing && !find(editing)) editing = null;
    if (!editing) render();
    msg('다른 탭에서 바꾼 내용을 불러왔어요.');
  });
  NDT.onNewDay(function(){ if (!editing) render(); });
  render();
});
