/* 출석·참여 인원 집계 — 실제로 쓰는 최소 기능판
   두 가지로 넣기: ① 엑셀 출석표 통째로(첫 열 이름 · 회차 칸에 O/○/1/출석/V = 출석, 빈칸·X·결석 = 결석) ② 회차마다 이름 목록 붙이기
   결과: 실제 인원(중복 뺌) · 누적 인원 · 평균 출석률 · 회차별 출석 막대 · 사람별 참여 횟수 · 한 번만 온 사람 · 한 번도 안 온 사람 · 수료 기준 넘은 사람
   같은 이름: 띄어쓰기·괄호 무시 · 「이름+전화 끝 4자리로 구분」 · 보고서용 글 복사 · CSV 저장 · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('attendance-tally', function(root, NDT){
  var store = NDT.store('attendance-tally');
  var MAXS = 60, SHOW = 300;
  // 예시 — 가상의 8회 사내 교육(이름·번호는 지어낸 것). 같은 이름 김민준 두 사람(전화 끝자리 다름) · 띄어쓰기가 다른 「이 서연」 · 괄호 붙은 「박도윤(영업팀)」 · 한 번도 안 온 사람 포함
  var SHEET = [
    ['이름', '연락처', '1회', '2회', '3회', '4회', '5회', '6회', '7회', '8회'],
    ['김민준', '010-0000-1101', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O'],
    ['이서연', '010-0000-1102', 'O', 'O', 'O', '', 'O', 'O', 'O', 'O'],
    ['박도윤(영업팀)', '010-0000-1103', '○', '○', 'X', '○', '○', '○', '○', '○'],
    ['최하은', '010-0000-1104', '1', '1', '1', '1', '', '1', '1', ''],
    ['정시우', '010-0000-1105', '출석', '출석', '결석', '출석', '출석', '결석', '출석', '출석'],
    ['강지아', '010-0000-1106', 'V', 'V', 'V', 'V', 'V', 'V', 'V', 'V'],
    ['윤서준', '010-0000-1107', 'O', '', '', 'O', '', '', '', ''],
    ['장하린', '010-0000-1108', 'O', 'O', 'O', 'O', 'O', 'O', '', 'O'],
    ['임예준', '010-0000-1109', 'O', '', '', '', '', '', '', ''],
    ['한수아', '010-0000-1110', 'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O'],
    ['오지호', '010-0000-1111', '', '', '', '', '', '', '', ''],
    ['김민준', '010-0000-1188', 'O', 'O', '', 'O', 'O', 'O', 'O', 'O'],
    ['이 서연', '010-0000-1102', '', '', '', 'O', '', '', '', '']
  ].map(function(r){ return r.join('\t'); }).join('\n');
  var LISTS = [
    { n: '1회', t: '김민준\n이서연\n박도윤\n최하은\n강지아' },
    { n: '2회', t: '김민준, 이 서연, 최하은, 강지아, 정시우' },
    { n: '3회', t: '김민준\n강지아\n정시우\n윤서준' }
  ];
  // TRUE/FALSE = 구글 시트·엑셀 체크박스를 복사했을 때 · ㅇ = 한글 자판으로 친 O · ☐□ = 빈 체크 칸
  var PRESENT = /^(o|ㅇ|○|◯|●|◎|⭕|v|✓|✔|☑|✅|■|1|y|yes|true|예|출|출석|참|참석|참여|있음|지각|조퇴|온라인|대면)$/i;
  var ABSENT = /^(x|×|✕|✗|☓|❌|☐|□|0|n|no|false|아니오|결|결석|불참|미참|미참석|미출석|없음|-|—|·|\/)$/i;
  // 「결석(병가)」「출석(지각)」처럼 뒤에 사유가 붙은 표시
  var ABSENT_P = /^(결석|불참|미참|미출석)/, PRESENT_P = /^(출석|참석|참여|지각|조퇴)/;
  var NAMECOL = /^(이름|성명|성함|name|.{0,4}(직원|학생|참가자|참석자|신청자|수강생|교육생|고객|회원|사원|대상자)(명|이름|성명)?)$/i;
  var NOTSESS = /^(비고|메모|부서|부서명|소속|팀|팀명|직급|직위|직책|이메일|메일|email|주소|생년월일|성별|번호|순번|연번|no\.?|사번|학번|기관|회사|반|구분|합계|계|출석수|출석률|참여횟수|횟수)$/i;
  var PHONECOL = /^(전화|전화번호|연락처|휴대폰|휴대전화|핸드폰|휴대폰번호|phone|mobile|tel|hp)$/i;

  function sample(){ return { mode: 'sheet', sheet: SHEET, lists: LISTS.map(function(x){ return { n: x.n, t: x.t }; }), reg: '', pass: 80, ph: true, sp: true, title: '(예시) 8회 사내 교육' }; }
  function fromSaved(s){
    var d = sample();
    if (!s || typeof s !== 'object') return d;
    var lists = Array.isArray(s.lists) ? s.lists.slice(0, MAXS).map(function(x, i){ return { n: String((x && x.n) == null ? (i + 1) + '회' : x.n).slice(0, 20), t: String((x && x.t) == null ? '' : x.t) }; }) : d.lists;
    if (!lists.length) lists = [{ n: '1회', t: '' }];
    var pass = Number(s.pass);
    return { mode: s.mode === 'list' ? 'list' : 'sheet', sheet: String(s.sheet == null ? '' : s.sheet), lists: lists, reg: String(s.reg == null ? '' : s.reg),
      pass: isFinite(pass) && pass >= 0 && pass <= 100 ? pass : 80, ph: !!s.ph, sp: s.sp !== false, title: String(s.title == null ? '' : s.title).slice(0, 40) };
  }
  var st = fromSaved(store.get(null)), R = null, saveOk = true;
  function save(){ saveOk = store.set(st); paintNote(); }

  // ── 읽기 ──
  function clean(v){ var s = String(v == null ? '' : v); try { s = s.normalize('NFC'); } catch(e){} return s.replace(/[​-‍﻿]/g, '').replace(/[ 　]/g, ' ').trim(); }
  // 이름 맞추기 열쇠: 괄호 안(부서·직함 메모)과 띄어쓰기를 뗌(설정에 따라)
  function nameKey(raw){
    var s = clean(raw);
    if (st.sp) s = s.replace(/[(（\[【<].*?[)）\]】>]/g, '').replace(/\s+/g, '');
    else s = s.replace(/\s+/g, ' ');
    return s.toLowerCase();
  }
  function digits4(v){ var d = String(v == null ? '' : v).replace(/\D/g, ''); return d.length >= 4 ? d.slice(-4) : ''; }
  function mark(v){
    var s = clean(v).replace(/\s+/g, '');
    if (!s) return 0;
    if (ABSENT.test(s)) return 0;
    if (PRESENT.test(s)) return 1;
    if (ABSENT_P.test(s)) return 0;
    if (PRESENT_P.test(s)) return 1;
    return 2;   // 모르는 표시 — 출석으로 셈(안내로 알림)
  }
  // 이름 목록 한 칸 → [{raw, p}] : 엑셀 칸(탭)·쉼표로 늘어놓은 이름·「김민준 010-0000-1101」·「1. 김민준」 모두
  function parseNames(text){
    var out = [];
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function(line){
      line = clean(line); if (!line) return;
      var parts;
      if (line.indexOf('\t') >= 0) parts = [line.split('\t')];
      else parts = line.split(/[,，、;]/).map(function(x){ return [x]; });
      parts.forEach(function(cells){
        var name = '', ph = '';
        cells.forEach(function(c){
          c = clean(c); if (!c) return;
          var m = c.match(/(\+?\d[\d\-\s.()]{2,}\d)/g);
          if (m){ var d = digits4(m[m.length - 1]); if (d && !ph) ph = d; c = c.replace(/(\+?\d[\d\-\s.()]{2,}\d)/g, ' '); }
          c = clean(c.replace(/^\s*\d{1,3}\s*[.)\]:]\s*/, '').replace(/^[^:：]{1,12}[:：]\s*/, ''));
          if (c && !name && !/^\d+$/.test(c)) name = c;
        });
        if (name) out.push({ raw: name, p: ph });
      });
    });
    return out;
  }
  function readSheet(){
    var all = NDT.parseTable(st.sheet), info = { unknown: 0, cut: 0, head: false, phoneCol: -1, nameCol: 0 };
    if (!all.length) return { sessions: [], people: [], info: info };
    var w = 0; all.forEach(function(r){ if (r.length > w) w = r.length; }); w = Math.min(w, MAXS + 4);
    var body = all.slice(1, 301);
    function markRatio(j, rows){ var n = 0, k = 0; rows.forEach(function(r){ var v = clean(r[j]); if (!v){ k++; n++; return; } n++; if (mark(v) !== 2) k++; }); return n ? k / n : 0; }
    // 첫 줄이 칸 이름인지: 회차 칸 자리에 출석 표시가 아닌 글(「1회」「3/4」)이 있으면 칸 이름
    var first = all[0], headHits = 0, j;
    for (j = 0; j < first.length; j++){ var f = clean(first[j]).replace(/\s+/g, ''); if (NAMECOL.test(f) || PHONECOL.test(f) || NOTSESS.test(f)) headHits += 2; else if (/^\d{0,2}(회|회차|차|주|주차|일차)$/.test(f) || /^\d{1,2}[\/.-]\d{1,2}(\(.\))?$/.test(f) || /^\d{1,2}월\d{1,2}일$/.test(f)) headHits++; }
    info.head = headHits >= 2 && !first.every(function(c){ var v = clean(c).replace(/\s+/g, ''); return !v || PRESENT.test(v) || ABSENT.test(v); });
    var names = info.head ? first : null, rows = info.head ? all.slice(1) : all;
    if (rows.length > 3000){ info.cut = rows.length - 3000; rows = rows.slice(0, 3000); }
    // 이름 칸 · 전화 칸 · 회차 칸
    var nameCol = -1, phoneCol = -1;
    if (names) for (j = 0; j < names.length; j++){ var h = clean(names[j]).replace(/\s+/g, ''); if (nameCol < 0 && NAMECOL.test(h)) nameCol = j; if (phoneCol < 0 && PHONECOL.test(h)) phoneCol = j; }
    if (phoneCol < 0) for (j = 0; j < w; j++){ var c = 0, t = 0; rows.slice(0, 200).forEach(function(r){ var v = clean(r[j]); if (v){ t++; if (/^\+?[\d\-\s.()]{8,}$/.test(v)) c++; } }); if (t && c / t > 0.6){ phoneCol = j; break; } }
    if (nameCol < 0) for (j = 0; j < w; j++){ if (j === phoneCol) continue; var tx = 0, tt = 0; rows.slice(0, 200).forEach(function(r){ var v = clean(r[j]); if (v){ tt++; if (!/^[\d\s.,\-+()#~:\/]+$/.test(v) && mark(v) === 2) tx++; } }); if (tt && tx / tt > 0.5){ nameCol = j; break; } }
    if (nameCol < 0) nameCol = 0;
    info.nameCol = nameCol; info.phoneCol = phoneCol;
    var sessions = [];
    for (j = 0; j < w && sessions.length < MAXS; j++){
      if (j === nameCol || j === phoneCol) continue;
      var hn = names ? clean(names[j]) : '';
      if (hn && NOTSESS.test(hn.replace(/\s+/g, ''))) continue;
      var isSess = markRatio(j, rows.slice(0, 300)) >= 0.6 || (hn && /(회|차|주차)$/.test(hn.replace(/\s+/g, '')));
      if (isSess) sessions.push({ j: j, n: hn || (sessions.length + 1) + '회' });
    }
    var people = [];
    rows.forEach(function(r, i){
      var raw = clean(r[nameCol]); if (!raw) return;
      var att = sessions.map(function(s){ var m = mark(r[s.j]); if (m === 2) info.unknown++; return m ? 1 : 0; });
      people.push({ raw: raw, p: phoneCol >= 0 ? digits4(r[phoneCol]) : '', att: att, line: i + 1 });
    });
    return { sessions: sessions.map(function(s){ return s.n; }), people: people, info: info };
  }

  // 사람 하나로 묶기 — 열쇠 = 이름(+전화 끝 4자리). 전화가 없는 줄은 같은 이름에 번호가 하나뿐이면 그 사람으로
  function group(entries){
    var byName = Object.create(null);
    entries.forEach(function(e){ var k = nameKey(e.raw); if (!k) return; e.k = k; (byName[k] = byName[k] || []).push(e); });
    var map = Object.create(null), order = [], dupNames = [];
    Object.keys(byName).forEach(function(k){
      var list = byName[k], phones = [];
      list.forEach(function(e){ if (e.p && phones.indexOf(e.p) < 0) phones.push(e.p); });
      if (!st.ph && phones.length > 1) dupNames.push(list[0].raw);
      list.forEach(function(e){
        var p = st.ph ? (e.p || (phones.length === 1 ? phones[0] : '')) : '';
        var key = k + (st.ph ? '#' + p : '');
        if (!map[key]){ map[key] = { key: key, raw: e.raw.replace(st.sp ? /\s*[(（\[【<].*?[)）\]】>]\s*/g : /$^/, '') || e.raw, p: p, entries: [], alt: [] }; order.push(key); }
        var g = map[key]; g.entries.push(e); if (e.raw !== g.raw && g.alt.indexOf(e.raw) < 0) g.alt.push(e.raw);
        if (st.ph && phones.length > 1 && !g.same) g.same = true;
      });
    });
    return { map: map, order: order, dupNames: dupNames };
  }

  function compute(){
    var r = { mode: st.mode, sessions: [], people: [], note: [], roster: null, regOnly: [], notReg: [] }, entries = [], i;
    if (st.mode === 'sheet'){
      var S = readSheet(); r.sessions = S.sessions; r.info = S.info;
      S.people.forEach(function(p){ entries.push({ raw: p.raw, p: p.p, att: p.att, sheet: true }); });
      if (S.info.unknown) r.note.push('출석인지 모르는 표시 ' + NDT.won(S.info.unknown) + '칸은 출석으로 셌어요');
      if (st.ph && S.info.phoneCol < 0 && S.people.length) r.note.push('전화 칸을 못 찾아 이름으로만 구분했어요');
      if (S.info.cut) r.note.push('앞 3,000줄만 셌어요');
    } else {
      r.sessions = st.lists.map(function(L, k){ return clean(L.n) || (k + 1) + '회'; });
      st.lists.forEach(function(L, k){ parseNames(L.t).forEach(function(x){ var att = r.sessions.map(function(){ return 0; }); att[k] = 1; entries.push({ raw: x.raw, p: x.p, att: att }); }); });
    }
    var n = r.sessions.length;
    var G = group(entries);
    if (G.dupNames.length) r.note.push('같은 이름에 전화번호가 다른 줄이 있어요(' + G.dupNames.slice(0, 5).join(', ') + ') — 다른 사람이면 「이름+전화 끝 4자리로 구분」을 켜세요');
    G.order.forEach(function(key){
      var g = G.map[key], att = []; for (i = 0; i < n; i++) att.push(0);
      var rows = 0, dbl = 0;
      g.entries.forEach(function(e){ if (e.sheet) rows++; for (var j = 0; j < n; j++){ if (e.att[j]){ if (att[j]) dbl++; att[j] = 1; } } });
      var cnt = att.reduce(function(a, b){ return a + b; }, 0);
      r.people.push({ key: key, raw: g.raw, p: g.p, att: att, cnt: cnt, alt: g.alt, rows: rows, dbl: dbl, same: !!g.same });
    });
    // 등록 명단(선택) — 넣으면 「한 번도 안 온 사람」·출석률 기준이 이 명단
    var reg = parseNames(st.reg);
    if (reg.length){
      var RG = group(reg.map(function(x){ return { raw: x.raw, p: x.p, att: [] }; })), seen = Object.create(null);
      r.roster = RG.order.length;
      var byKey = Object.create(null); r.people.forEach(function(p){ byKey[p.key] = p; });
      RG.order.forEach(function(k){
        var g = RG.map[k], hit = byKey[k];
        if (!hit && st.ph && !g.p){ hit = r.people.filter(function(p){ return p.key.split('#')[0] === k.split('#')[0]; })[0]; }
        if (hit){ seen[hit.key] = 1; if (!hit.cnt) r.regOnly.push(hit.raw + (hit.p ? ' · ' + hit.p : '')); }
        else r.regOnly.push(g.raw + (g.p ? ' · ' + g.p : ''));
      });
      r.people.forEach(function(p){ if (p.cnt && !seen[p.key]) r.notReg.push(p.raw + (p.p ? ' · ' + p.p : '')); });
    } else if (st.mode === 'sheet' && r.people.length){
      r.roster = r.people.length;   // 출석표에 적힌 사람 = 등록 명단
      r.people.forEach(function(p){ if (!p.cnt) r.regOnly.push(p.raw + (p.p ? ' · ' + p.p : '')); });
    }
    r.came = r.people.filter(function(p){ return p.cnt > 0; });
    r.actual = r.came.length;
    r.total = r.came.reduce(function(a, p){ return a + p.cnt; }, 0);
    r.perSession = r.sessions.map(function(s, j){ return r.people.reduce(function(a, p){ return a + p.att[j]; }, 0); });
    r.denom = r.roster != null ? r.roster + r.notReg.length : r.actual;   // 등록 명단에 없는데 온 사람도 분모에
    r.avg = n && r.denom ? r.total / (n * r.denom) * 100 : 0;
    r.need = n ? Math.max(1, Math.ceil(n * st.pass / 100 - 1e-9)) : 0;
    r.passed = n ? r.came.filter(function(p){ return p.cnt >= r.need; }).length : 0;
    r.once = r.came.filter(function(p){ return p.cnt === 1; });
    r.ranked = r.came.slice().sort(function(a, b){ return b.cnt - a.cnt || a.raw.localeCompare(b.raw, 'ko'); });
    return r;
  }

  // ── 글자 ──
  function n(x){ return NDT.won(x); }
  function pct(x){ return (Math.round(x * 10) / 10).toString().replace(/\.0$/, ''); }
  function who(p){ return p.raw + (p.p ? ' · ' + p.p : ''); }
  function today(){ return NDT.dayKey(NDT.now()); }
  function title(){ return clean(st.title) || '출석 집계'; }
  function rate(j){ return R.denom ? R.perSession[j] / R.denom * 100 : 0; }

  // ── 화면 ──
  var rid = NDT.uid();
  root.innerHTML =
    '<p class="at-help">엑셀 출석표를 칸째로 복사해 붙여 넣거나(첫 칸 이름 · 회차 칸에 O·○·1·출석·V = 출석, 빈칸·X·결석 = 결석), 회차마다 이름 목록을 붙여 넣으세요. 같은 사람은 한 명으로 세요.</p>' +
    '<div class="at-top"><label class="at-tw"><span class="ndt-k">교육·행사 이름</span><input class="ndt-in at-title" maxlength="40" placeholder="예: 신입 교육 8회"></label>' +
      '<div class="at-mode" role="group" aria-label="넣는 방식"><button type="button" class="ndt-btn at-m" data-m="sheet" aria-pressed="false">① 엑셀 출석표 통째로</button><button type="button" class="ndt-btn at-m" data-m="list" aria-pressed="false">② 회차마다 이름 목록</button></div></div>' +
    '<div class="at-in at-sheetw"><textarea class="ndt-in at-sheet" wrap="off" rows="9" spellcheck="false" autocomplete="off" aria-label="엑셀 출석표 붙여넣기" placeholder="엑셀 출석표를 칸째로 복사해 붙여 넣기&#10;이름 | 연락처 | 1회 | 2회 | …"></textarea><p class="at-sinfo ndt-muted" aria-live="polite"></p></div>' +
    '<div class="at-in at-listw"><ol class="at-lists"></ol><button type="button" class="ndt-btn at-add">＋ 회차 더하기</button></div>' +
    '<details class="at-regd"><summary>등록 명단 따로 넣기(선택) — 한 번도 안 온 사람 찾기</summary><textarea class="ndt-in at-reg" rows="5" spellcheck="false" autocomplete="off" aria-label="등록 명단 붙여넣기" placeholder="신청·등록한 사람 이름(한 줄에 한 명, 전화번호 같이 넣어도 돼요)"></textarea>' +
      '<p class="ndt-muted at-regh">넣으면 출석률을 이 명단 인원으로 나눠 계산하고, 명단에 있는데 한 번도 안 온 사람·명단에 없는데 온 사람을 골라 줘요.</p></details>' +
    '<div class="at-opts" role="group" aria-label="세는 방법">' +
      '<label class="at-chk"><input type="checkbox" class="at-sp"> 띄어쓰기·괄호 무시(「이 서연」=「이서연」, 「박도윤(영업팀)」=「박도윤」)</label>' +
      '<label class="at-chk"><input type="checkbox" class="at-ph"> 이름+전화 끝 4자리로 구분(같은 이름 다른 사람)</label>' +
      '<label class="at-passw">수료 기준 <input class="ndt-in at-pass" type="text" inputmode="numeric" maxlength="3" aria-label="수료 기준 출석률(%)"> % 이상</label></div>' +
    '<p class="at-status" aria-live="polite"></p>' +
    '<div class="at-tiles">' +
      '<div class="at-tile at-t1"><b class="at-n at-actual">0</b><span class="at-tl">실제 인원</span><small>중복 뺀 사람 수</small></div>' +
      '<div class="at-tile at-t2"><b class="at-n at-total">0</b><span class="at-tl">누적 인원</span><small>전체 참여 횟수</small></div>' +
      '<div class="at-tile at-t3"><b class="at-n at-avg">0%</b><span class="at-tl">평균 출석률</span><small class="at-avgs"></small></div>' +
      '<div class="at-tile at-t4"><b class="at-n at-passed">0</b><span class="at-tl">수료 기준 넘음</span><small class="at-passs"></small></div></div>' +
    '<div class="at-grid">' +
      '<section class="at-box"><h4 class="at-h" id="at-sh-' + rid + '">회차별 출석</h4><ul class="at-bars" aria-labelledby="at-sh-' + rid + '"></ul></section>' +
      '<section class="at-box"><h4 class="at-h" id="at-ph-' + rid + '">사람별 참여 횟수(많이 온 순)</h4><ol class="at-people" aria-labelledby="at-ph-' + rid + '"></ol><p class="ndt-muted at-more" hidden></p></section></div>' +
    '<div class="at-grid at-grid2">' +
      '<section class="at-box"><h4 class="at-h at-onceh"></h4><p class="at-names at-once"></p></section>' +
      '<section class="at-box"><h4 class="at-h at-neverh"></h4><p class="at-names at-never"></p><p class="at-names at-notreg" hidden></p></section></div>' +
    '<div class="ndt-row at-btns">' +
      '<button type="button" class="ndt-btn pri at-copy">보고서용 글 복사</button>' +
      '<button type="button" class="ndt-btn at-csv">CSV 저장(엑셀)</button>' +
      '<button type="button" class="ndt-btn ghost at-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted at-note"></p><div class="at-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function listsHtml(){
    return st.lists.map(function(L, k){
      return '<li class="at-li" data-k="' + k + '"><div class="at-lh"><input class="ndt-in at-ln" maxlength="20" aria-label="' + (k + 1) + '번째 회차 이름" value="' + NDT.esc(L.n) + '">' +
        '<span class="at-lc ndt-muted"></span>' +
        '<button type="button" class="ndt-btn sm ghost at-del" aria-label="' + (k + 1) + '번째 회차 지우기"' + (st.lists.length < 2 ? ' disabled' : '') + '>지우기</button></div>' +
        '<textarea class="ndt-in at-lt" rows="4" spellcheck="false" autocomplete="off" aria-label="' + (k + 1) + '번째 회차 출석 이름 붙여넣기" placeholder="이 회차에 온 사람 이름(한 줄에 한 명 · 쉼표로 이어도 돼요)">' + NDT.esc(L.t) + '</textarea></li>';
    }).join('');
  }
  function fillInputs(){
    $('.at-title').value = st.title; $('.at-sheet').value = st.sheet; $('.at-reg').value = st.reg;
    $('.at-sp').checked = st.sp; $('.at-ph').checked = st.ph; $('.at-pass').value = String(st.pass);
    $('.at-lists').innerHTML = listsHtml();
    if (st.reg) $('.at-regd').open = true;
  }
  function paintMode(){
    Array.prototype.forEach.call(root.querySelectorAll('.at-m'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-m') === st.mode ? 'true' : 'false'); });
    $('.at-sheetw').hidden = st.mode !== 'sheet'; $('.at-listw').hidden = st.mode !== 'list';
    $('.at-add').disabled = st.lists.length >= MAXS;
  }
  function namesHtml(list, empty){
    if (!list.length) return '<span class="ndt-muted">' + empty + '</span>';
    var more = list.length > SHOW ? ' <span class="ndt-muted">외 ' + n(list.length - SHOW) + '명</span>' : '';
    return list.slice(0, SHOW).map(function(x){ return '<span class="at-nm">' + NDT.esc(x) + '</span>'; }).join('') + more;
  }
  function paint(){
    R = compute();
    var ns = R.sessions.length;
    // 넣은 표 안내
    if (st.mode === 'sheet'){
      var I = R.info || {}, msg;
      if (!clean(st.sheet)) msg = '비어 있어요';
      else msg = '사람 ' + n(R.people.length) + '명 · 회차 ' + ns + '칸' + (I.head ? ' · 첫 줄은 칸 이름으로 읽음' : '') + (I.phoneCol >= 0 ? ' · 전화 칸 찾음' : '');
      $('.at-sinfo').textContent = msg;
    } else {
      Array.prototype.forEach.call(root.querySelectorAll('.at-li'), function(li){ var k = +li.getAttribute('data-k'); li.querySelector('.at-lc').textContent = n(R.perSession[k] || 0) + '명'; });
    }
    $('.at-actual').textContent = n(R.actual) + '명';
    $('.at-total').textContent = n(R.total) + '명';
    $('.at-avg').textContent = pct(R.avg) + '%';
    $('.at-avgs').textContent = ns ? ns + '회 · ' + (R.roster != null ? '명단 ' + n(R.denom) + '명 기준' : '온 사람 ' + n(R.denom) + '명 기준') : '회차 없음';
    $('.at-passed').textContent = n(R.passed) + '명';
    $('.at-passs').textContent = ns ? st.pass + '% = ' + ns + '회 중 ' + R.need + '회 이상' : '회차 없음';
    // 상태
    var stt = $('.at-status');
    if (!R.people.length) stt.textContent = st.mode === 'sheet' ? '엑셀 출석표를 붙여 넣으면 바로 세요.' : '회차 칸에 이름을 붙여 넣으면 바로 세요.';
    else stt.textContent = [title() + ' · ' + ns + '회차', '실제 인원 ' + n(R.actual) + '명, 누적 ' + n(R.total) + '명, 평균 출석률 ' + pct(R.avg) + '%'].concat(R.note).join(' · ');
    // 회차 막대
    var best = Math.max.apply(null, R.perSession.concat([0]));
    $('.at-bars').innerHTML = ns ? R.sessions.map(function(s, j){
      var rt = rate(j), w = Math.max(0, Math.min(100, rt));
      return '<li' + (R.perSession[j] === best && best ? ' class="at-best"' : '') + '><span class="at-bl">' + NDT.esc(s) + '</span><span class="at-bt" aria-hidden="true"><span class="at-bf" style="width:' + w.toFixed(1) + '%"></span></span>' +
        '<span class="at-bv">' + n(R.perSession[j]) + '명 · ' + pct(rt) + '%</span></li>';
    }).join('') : '<li class="at-none">회차가 없어요.</li>';
    // 사람별
    var list = R.ranked;
    $('.at-people').innerHTML = list.length ? list.slice(0, SHOW).map(function(p){
      var ok = ns && p.cnt >= R.need;
      return '<li><b class="at-pn">' + NDT.esc(p.raw) + '</b>' + (p.p ? '<span class="at-pp">· ' + NDT.esc(p.p) + '</span>' : '') +
        (p.alt.length ? '<span class="at-alt">다른 표기 ' + p.alt.slice(0, 3).map(function(a){ return '「' + NDT.esc(a) + '」'; }).join(' ') + '</span>' : '') +
        (p.same ? '<span class="at-alt">같은 이름 다른 사람</span>' : '') +
        '<span class="at-pc">' + p.cnt + '/' + ns + '회 · ' + pct(ns ? p.cnt / ns * 100 : 0) + '%</span>' + (ok ? '<span class="at-ok">수료</span>' : '') + '</li>';
    }).join('') : '<li class="at-none">아직 온 사람이 없어요.</li>';
    var more = $('.at-more'); more.hidden = list.length <= SHOW; if (list.length > SHOW) more.textContent = '화면에는 ' + n(SHOW) + '명까지만 보여요. 나머지는 「CSV 저장」에 모두 들어가요.';
    // 한 번만 · 한 번도 안 옴
    $('.at-onceh').textContent = '한 번만 온 사람 ' + n(R.once.length) + '명';
    $('.at-once').innerHTML = namesHtml(R.once.map(who), '없어요.');
    if (R.roster != null){
      $('.at-neverh').textContent = '한 번도 안 온 사람 ' + n(R.regOnly.length) + '명' + (clean(st.reg) ? '(등록 명단 기준)' : '(출석표 기준)');
      $('.at-never').innerHTML = namesHtml(R.regOnly, '없어요. 모두 한 번 이상 왔어요.');
    } else {
      $('.at-neverh').textContent = '한 번도 안 온 사람';
      $('.at-never').innerHTML = '<span class="ndt-muted">위 「등록 명단 따로 넣기」에 신청자 명단을 넣으면 골라 줘요.</span>';
    }
    var nr = $('.at-notreg'); nr.hidden = !R.notReg.length;
    if (R.notReg.length) nr.innerHTML = '<b class="at-nrh">등록 명단에 없는데 온 사람 ' + n(R.notReg.length) + '명</b> ' + namesHtml(R.notReg, '');
    var none = !R.people.length;
    $('.at-copy').disabled = none; $('.at-csv').disabled = none;
  }
  function paintNote(){
    var el = $('.at-note');
    el.textContent = saveOk ? '넣은 명단은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 세는 건 그대로 돼요 — 창을 닫기 전에 글을 복사하거나 CSV로 저장해 두세요.';
    el.classList.toggle('at-warn', !saveOk);
  }

  // ── 내보내기 ──
  function reportText(){
    var ns = R.sessions.length, L = ['[' + title() + ' 출석 집계] ' + today() + ' 기준'];
    L.push('실제 인원 ' + n(R.actual) + '명, 누적 ' + n(R.total) + '명, 평균 출석률 ' + pct(R.avg) + '%' + (ns ? '(' + ns + '회 · ' + (R.roster != null ? '명단 ' + n(R.denom) + '명' : '온 사람 ' + n(R.denom) + '명') + ' 기준)' : ''));
    if (ns) L.push('회차별: ' + R.sessions.map(function(s, j){ return s + ' ' + n(R.perSession[j]) + '명(' + pct(rate(j)) + '%)'; }).join(', '));
    if (ns) L.push('수료 기준 ' + st.pass + '%(' + ns + '회 중 ' + R.need + '회 이상) 넘은 사람 ' + n(R.passed) + '명');
    L.push('한 번만 온 사람 ' + n(R.once.length) + '명' + (R.once.length ? ': ' + R.once.map(who).join(', ') : ''));
    if (R.roster != null) L.push('한 번도 안 온 사람 ' + n(R.regOnly.length) + '명' + (R.regOnly.length ? ': ' + R.regOnly.join(', ') : ''));
    if (R.notReg.length) L.push('등록 명단에 없는데 온 사람 ' + n(R.notReg.length) + '명: ' + R.notReg.join(', '));
    return L.join('\n');
  }
  function csvRows(){
    var ns = R.sessions.length, rows = [['이름', '전화 끝 4자리'].concat(R.sessions, ['참여 횟수', '출석률(%)', '수료 기준 넘음'])];
    var all = R.ranked.concat(R.people.filter(function(p){ return !p.cnt; }));
    all.forEach(function(p){ rows.push([p.raw, p.p].concat(p.att.map(function(a){ return a ? 'O' : ''; }), [p.cnt, pct(ns ? p.cnt / ns * 100 : 0), ns && p.cnt >= R.need ? '예' : ''])); });
    if (clean(st.reg)) R.regOnly.forEach(function(x){ if (!all.some(function(p){ return who(p) === x; })) rows.push([x.split(' · ')[0], x.split(' · ')[1] || ''].concat(R.sessions.map(function(){ return ''; }), [0, '0', ''])); });
    rows.push([]);
    rows.push(['회차별 출석 인원'].concat(R.perSession));
    rows.push(['회차별 출석률(%)'].concat(R.sessions.map(function(s, j){ return pct(rate(j)); })));
    rows.push(['실제 인원', R.actual]); rows.push(['누적 인원', R.total]); rows.push(['평균 출석률(%)', pct(R.avg)]);
    return rows;
  }
  function safe(s){ return String(s).replace(/[\\/:*?"<>|\s()]+/g, '').slice(0, 20) || '출석'; }

  // ── 이벤트 ──
  function changed(){ paint(); save(); }
  $('.at-title').addEventListener('input', function(e){ st.title = e.target.value.slice(0, 40); paint(); save(); });
  $('.at-mode').addEventListener('click', function(e){ var b = e.target.closest ? e.target.closest('.at-m') : null; if (!b) return; st.mode = b.getAttribute('data-m'); paintMode(); changed(); });
  $('.at-sheet').addEventListener('input', function(e){ st.sheet = e.target.value; changed(); });
  $('.at-reg').addEventListener('input', function(e){ st.reg = e.target.value; changed(); });
  $('.at-sp').addEventListener('change', function(e){ st.sp = e.target.checked; changed(); });
  $('.at-ph').addEventListener('change', function(e){ st.ph = e.target.checked; changed(); });
  $('.at-pass').addEventListener('input', function(e){
    var v = parseInt(String(e.target.value).replace(/\D/g, ''), 10);
    if (isFinite(v)){ st.pass = Math.max(0, Math.min(100, v)); changed(); }
  });
  $('.at-pass').addEventListener('blur', function(e){ e.target.value = String(st.pass); });
  var lists = $('.at-lists');
  lists.addEventListener('input', function(e){
    var li = e.target.closest ? e.target.closest('.at-li') : null; if (!li) return; var k = +li.getAttribute('data-k'); if (!st.lists[k]) return;
    if (e.target.classList.contains('at-ln')) st.lists[k].n = e.target.value.slice(0, 20); else if (e.target.classList.contains('at-lt')) st.lists[k].t = e.target.value;
    changed();
  });
  lists.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.at-del') : null; if (!b) return;
    var k = +b.closest('.at-li').getAttribute('data-k');
    function del(){ st.lists.splice(k, 1); if (!st.lists.length) st.lists.push({ n: '1회', t: '' }); $('.at-lists').innerHTML = listsHtml(); paintMode(); changed(); }
    if (!clean(st.lists[k].t)) del(); else NDT.confirm2(b, '한 번 더 누르면 지워요', del);
  });
  $('.at-add').addEventListener('click', function(){
    if (st.lists.length >= MAXS) return;
    st.lists.push({ n: (st.lists.length + 1) + '회', t: '' }); $('.at-lists').innerHTML = listsHtml(); paintMode(); changed();
    var last = root.querySelector('.at-li:last-child .at-lt'); if (last) last.focus();
  });
  $('.at-copy').addEventListener('click', function(){ NDT.copy(reportText(), { btn: this, fallbackParent: $('.at-fbw') }); });
  $('.at-csv').addEventListener('click', function(){ NDT.csv('출석집계_' + safe(title()) + '_' + today() + '.csv', csvRows()); });
  $('.at-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); store.clear(); saveOk = true; fillInputs(); paintMode(); paint(); paintNote(); });
  });
  store.onChange(function(v){ st = fromSaved(v); saveOk = true; fillInputs(); paintMode(); paint(); paintNote(); });

  fillInputs(); paintMode(); paint(); paintNote();
});
