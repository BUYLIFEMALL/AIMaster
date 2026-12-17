/* 명단 대조기 — 실제로 쓰는 최소 기능판
   명단 A·B 붙여넣기(이름 한 칸·여러 칸) · 첫 줄 칸 이름 자동 인식 · 비교할 칸 고르기 · 띄어쓰기·하이픈(-) 무시
   양쪽 다 있음 / A에만 / B에만 / 한쪽 안에서 겹침(개수·목록) · 결과 복사 · 이 목록만 복사 · CSV 저장 · 넣은 명단은 내 브라우저에 저장 */
NDT.register('roster-match', function(root, NDT){
  var store = NDT.store('roster-match');
  var MAX = 5000, SHOW = 300;
  // 예시 명단 — 가상의 이름·번호(실존 인물 아님). 띄어쓰기가 다른 이름(김 민준), 두 번 적힌 이름(A 이서연·B 최하은) 포함
  var SAMPLE_A = ['이름\t부서\t연락처', '김민준\t인사팀\t010-0000-1101', '이서연\t총무팀\t010-0000-1102', '박도윤\t영업1팀\t010-0000-1103',
    '최하은\t교육팀\t010-0000-1104', '정시우\t영업2팀\t010-0000-1105', '강지아\t마케팅팀\t010-0000-1106', '윤서준\t재무팀\t010-0000-1107',
    '장하린\t인사팀\t010-0000-1108', '임예준\t총무팀\t010-0000-1109', '한수아\t교육팀\t010-0000-1110', '오지호\t영업1팀\t010-0000-1111',
    '이서연\t총무팀\t010-0000-1102'].join('\n');
  var SAMPLE_B = ['김 민준', '이서연', '박도윤', '최하은', '강지아', '윤서준', '한수아', '오지호', '서다인', '신유찬', '최하은'].join('\n');
  var TABS = ['both', 'a', 'b', 'dup'];
  var HEAD = /^(이름|성명|성함|name|fullname|전화|전화번호|연락처|휴대폰|휴대전화|핸드폰|휴대폰번호|phone|mobile|tel|사번|학번|직번|번호|순번|연번|no\.?|id|아이디|부서|부서명|소속|팀|팀명|직급|직위|직책|이메일|메일|email|e-mail|생년월일|기관|기관명|회사|회사명|반|구분|비고|메모|서명|출석|참석|날짜|일시|주소|성별|.{0,4}(직원|학생|참가자|참석자|신청자|수강생|교육생|고객|회원|사원|담당자|대상자|응답자|수료자|출석자)(명|이름|성명))$/i;
  // 비교할 칸 자동 고르기: ① 이름 칸(이름·성명·직원명…) ② 사번·이메일·전화 같은 구분 칸 ③ 번호(연번)·숫자 칸을 건너뛴 첫 글자 칸
  var NAMECOL = /^(이름|성명|성함|name|fullname|.{0,4}(직원|학생|참가자|참석자|신청자|수강생|교육생|고객|회원|사원|담당자|대상자|응답자|수료자|출석자)(명|이름|성명))$/i;
  var KEYCOL = /^(사번|학번|직번|교번|아이디|id|이메일|메일|email|e-mail|이메일주소|전화|전화번호|연락처|휴대폰|휴대전화|핸드폰|휴대폰번호|phone|mobile|tel)$/i;
  var ROWNO = /^(번호|순번|연번|no\.?|순서|#)$/i;

  function sample(){ return { a: { n: '신청자 명단', t: SAMPLE_A, h: null, c: null, f: null }, b: { n: '출석자 명단', t: SAMPLE_B, h: null, c: null, f: null }, sp: true, hy: true, tab: 'a' }; }
  function load(){ return fromSaved(store.get(null)); }
  function fromSaved(s){
    var d = sample();
    if (!s || typeof s !== 'object' || !s.a || !s.b) return d;
    function side(x, def){
      return { n: String(x.n == null ? def.n : x.n).slice(0, 30), t: String(x.t == null ? '' : x.t),
        h: typeof x.h === 'boolean' ? x.h : null, c: (typeof x.c === 'number' && x.c >= 0 && x.c < 60) ? Math.floor(x.c) : null, f: typeof x.f === 'string' ? x.f : null };
    }
    return { a: side(s.a, d.a), b: side(s.b, d.b), sp: s.sp !== false, hy: s.hy !== false, tab: TABS.indexOf(s.tab) >= 0 ? s.tab : 'a' };
  }
  var st = load(), R = null, saveOk = true;
  function save(){ saveOk = store.set(st); paintNote(); }

  // ── 읽기 ──
  // 엑셀(탭)·CSV는 표로, 쉼표로 늘어놓은 이름(카톡·메모에서 복사 등)은 한 명씩으로
  //   쉼표 글이 표(CSV)인지: 줄마다 칸 수가 같고 + 첫 줄이 칸 이름이거나 전화·이메일·사번처럼 숫자가 든 칸이 있을 때만.
  //   「김민준, 이서연 / 박도윤, 최하은」처럼 이름만 두 줄이면 4명 · 「1조: 김민준」의 「1조:」 같은 머리말은 뗌
  function parse(text){
    text = String(text || '').replace(/\r\n?/g, '\n');
    if (text.indexOf('\t') < 0 && text.indexOf(',') >= 0 && text.indexOf('"') < 0){
      var lines = text.split('\n').filter(function(l){ return l.trim() !== ''; });
      var rows = lines.map(function(l){ return l.split(',').map(function(x){ return x.trim(); }); });
      var table = lines.length >= 2 && rows.every(function(r){ return r.length === rows[0].length; }) &&
        (looksHead(rows) || rows.some(function(r){ return r.some(function(c){ return c.indexOf('@') >= 0 || c.replace(/\D/g, '').length >= 3; }); }));
      if (!table) return lines.join(',').split(',').map(function(x){ x = x.trim(); var y = x.replace(/^[^:：]{1,12}[:：]\s*/, ''); return y || x; }).filter(Boolean).map(function(x){ return [x]; });
    }
    return NDT.parseTable(text);
  }
  // 첫 줄이 칸 이름인지: 칸 이름 낱말(이름·부서·연락처…)이 있어야 하고, 같은 낱말이 그 칸 아래에 또 나오면 칸 이름이 아님
  //   (제목 줄 없는 출석부 「김민준 | 출석」 「이서연 | 출석」… 의 첫 사람을 칸 이름으로 오해해 빼던 문제)
  function hk(c){ return String(c == null ? '' : c).replace(/\s+/g, ''); }
  function looksHead(all){
    var row = all && all[0]; if (!row) return false;
    return row.some(function(c, j){
      var s = hk(c); if (!s || !(HEAD.test(s) || /(명단|목록|리스트)$/.test(s))) return false;
      for (var i = 1; i < all.length && i <= 300; i++) if (all[i] && hk(all[i][j]) === s) return false;
      return true;
    });
  }
  function autoCol(names, rows){
    var j, w = names ? names.length : 0;
    rows.forEach(function(r){ if (r.length > w) w = r.length; }); w = Math.min(w, 60);
    if (names){
      for (j = 0; j < names.length; j++) if (NAMECOL.test(hk(names[j]))) return j;
      for (j = 0; j < names.length; j++) if (KEYCOL.test(hk(names[j]))) return j;
    }
    // 칸 이름으로 못 찾으면 내용으로: 「1, 2, 3…」 번호 칸·숫자 칸은 건너뛰고 글자가 든 첫 칸 (제목 줄 없이 「연번 | 이름 | 부서」를 붙여도 이름으로 비교)
    var kinds = [];
    for (j = 0; j < w; j++) kinds.push(names && ROWNO.test(hk(names[j])) ? 'seq' : colKind(rows, j));
    for (j = 0; j < w; j++) if (kinds[j] === 'text') return j;
    for (j = 0; j < w; j++) if (kinds[j] === 'num') return j;
    return 0;
  }
  function colKind(rows, j){
    var t = 0, d = 0, seq = true, prev = -1, n = 0;
    for (var i = 0; i < rows.length && i < 300; i++){
      var v = String(rows[i][j] == null ? '' : rows[i][j]).trim(); if (!v) continue; n++;
      if (/^[\d\s.,:\/\-+()#~]+$/.test(v)){ d++; if (seq){ var x = /^\d{1,5}$/.test(v) ? +v : -1; if (x <= prev) seq = false; prev = x; } }
      else { t++; seq = false; }
    }
    return !n ? 'empty' : t > d ? 'text' : seq ? 'seq' : 'num';
  }
  function norm(v){
    var s = String(v == null ? '' : v);
    try { s = s.normalize('NFC'); } catch(e){}
    s = s.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();                      // 눈에 안 보이는 글자(웹·메신저에서 복사할 때 섞임)
    s = st.sp ? s.replace(/[\s\u00A0\u3000]+/g, '') : s.replace(/[\s\u00A0\u3000]+/g, ' ');
    if (st.hy) s = s.replace(/[-\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '');   // 여러 모양의 하이픈·대시
    return s;
  }
  function side(L){
    var all = parse(L.t), first = all.length ? all[0].join('\t') : '';
    if (L.f !== first){ L.f = first; L.h = null; L.c = null; }          // 새 명단을 붙여 넣으면 제목 줄·비교할 칸은 다시 자동으로
    var head = all.length > 0 && (L.h == null ? looksHead(all) : L.h);
    var names = head ? all[0] : null, rows = head ? all.slice(1) : all;
    var cut = Math.max(0, rows.length - MAX); if (cut) rows = rows.slice(0, MAX);
    var cols = names ? names.length : 0;
    rows.forEach(function(r){ if (r.length > cols) cols = r.length; });
    cols = Math.min(cols, 60);
    var col = L.c != null && L.c < cols ? L.c : autoCol(names, rows);
    var map = Object.create(null), keys = [], empty = 0;
    rows.forEach(function(r, i){
      var raw = r[col] == null ? '' : String(r[col]).trim(), k = norm(raw);
      if (!k){ empty++; return; }
      var it = { i: i + 1, raw: raw, r: r };
      if (!map[k]){ map[k] = []; keys.push(k); }
      map[k].push(it);
    });
    return { total: all.length, head: head, names: names, rows: rows, cols: cols, col: col, map: map, keys: keys, empty: empty, cut: cut };
  }
  function compare(){
    var A = side(st.a), B = side(st.b), r = { A: A, B: B, both: [], a: [], b: [], dup: [] };
    A.keys.forEach(function(k){ (B.map[k] ? r.both : r.a).push(k); });
    B.keys.forEach(function(k){ if (!A.map[k]) r.b.push(k); });
    A.keys.forEach(function(k){ if (A.map[k].length > 1) r.dup.push({ s: 'a', k: k }); });
    B.keys.forEach(function(k){ if (B.map[k].length > 1) r.dup.push({ s: 'b', k: k }); });
    return r;
  }

  // ── 글자 ──
  function nm(s){ return String(st[s].n || '').trim() || (s === 'a' ? '명단 A' : '명단 B'); }
  function jo(w, a, b){ var t = String(w).trim(), c = t.charCodeAt(t.length - 1), has = c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 > 0 : /[136780lmnLMN]$/.test(t); return w + (has ? a : b); }
  function n(x){ return NDT.won(x); }
  function pos(list){ return list.map(function(it){ return it.i; }).join(', '); }
  function others(it, S){ return it.r.filter(function(c, j){ return j !== S.col && String(c).trim() !== ''; }).join(' · '); }
  function colName(S, j){ return S.names && S.names[j] ? String(S.names[j]) : (j + 1) + '번째 칸'; }
  function today(){ var d = new Date(NDT.now()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function heading(t){
    if (t === 'both') return '양쪽 다 있음 — ' + jo(nm('a'), '과', '와') + ' ' + nm('b') + '에 모두 있는 ' + n(R.both.length) + '명';
    if (t === 'a') return 'A에만 — ' + nm('a') + '에만 있는 ' + n(R.a.length) + '명';
    if (t === 'b') return 'B에만 — ' + nm('b') + '에만 있는 ' + n(R.b.length) + '명';
    return '한쪽 안에서 겹침 — 한 명단에 두 번 이상 들어간 ' + n(R.dup.length) + '건';
  }
  function optText(){
    var o = [], c = [];
    if (R.A.cols > 1) c.push('A ' + colName(R.A, R.A.col));     // 한 칸뿐인 명단은 고를 칸이 없으니 말하지 않음
    if (R.B.cols > 1) c.push('B ' + colName(R.B, R.B.col));
    if (c.length) o.push('비교한 칸: ' + c.join(' / '));
    if (st.sp) o.push('띄어쓰기 무시'); if (st.hy) o.push('하이픈 무시');
    return o.join(' · ');
  }

  // ── 화면 ──
  function sideHtml(s){
    var S = s.toUpperCase();
    return '<section class="rm-side" data-s="' + s + '" aria-label="명단 ' + S + '">' +
      '<div class="rm-sh"><span class="rm-badge rm-' + s + '" aria-hidden="true">' + S + '</span>' +
        '<input class="ndt-in rm-name" maxlength="30" aria-label="명단 ' + S + ' 이름" placeholder="' + (s === 'a' ? '예: 신청자 명단' : '예: 출석자 명단') + '">' +
        '<button type="button" class="ndt-btn sm ghost rm-clear" aria-label="명단 ' + S + ' 비우기">비우기</button></div>' +
      '<textarea class="ndt-in rm-text" wrap="off" rows="8" spellcheck="false" autocomplete="off" aria-label="명단 ' + S + ' 붙여넣기" placeholder="엑셀에서 복사한 명단을 여기에 붙여 넣기&#10;(한 줄에 한 명)"></textarea>' +
      '<div class="rm-meta"><span class="rm-cnt"></span>' +
        '<label class="rm-chk rm-headw"><input type="checkbox" class="rm-head"> 첫 줄은 칸 이름</label>' +
        '<label class="rm-colw">비교할 칸 <select class="ndt-in rm-col"></select></label></div>' +
      '</section>';
  }
  var rid = 'rm-rh-' + NDT.uid();   // 결과 목록 이름(스크롤되는 목록은 Tab 으로 들어가므로 화면 읽기에 무슨 목록인지 들리게)
  function tile(t, label){ return '<button type="button" class="rm-tile rm-' + t + '" data-t="' + t + '" aria-pressed="false"><b class="rm-n">0</b><span class="rm-tl">' + label + '</span><small class="rm-ts"></small></button>'; }
  root.innerHTML =
    '<p class="rm-help">엑셀에서 명단을 칸째로 복사(Ctrl+C)해 A·B 칸에 붙여 넣으세요(Ctrl+V). 이름 한 칸만 넣어도, 부서·연락처 같은 여러 칸을 함께 넣어도 돼요.</p>' +
    '<div class="rm-sides">' + sideHtml('a') + sideHtml('b') + '</div>' +
    '<div class="rm-opts" role="group" aria-label="비교 방법"><span class="ndt-k">비교할 때</span>' +
      '<label class="rm-chk"><input type="checkbox" class="rm-sp"> 띄어쓰기 무시</label>' +
      '<label class="rm-chk"><input type="checkbox" class="rm-hy"> 하이픈(-) 무시</label></div>' +
    '<p class="rm-status" aria-live="polite"></p>' +
    '<div class="rm-tiles" role="group" aria-label="대조 결과 — 눌러서 목록 보기">' + tile('both', '양쪽 다 있음') + tile('a', 'A에만') + tile('b', 'B에만') + tile('dup', '한쪽 안에서 겹침') + '</div>' +
    '<div class="rm-res"><p class="rm-rh" id="' + rid + '"></p><ul class="rm-list" aria-labelledby="' + rid + '"></ul><p class="rm-more ndt-muted" hidden></p></div>' +
    '<div class="ndt-row rm-btns">' +
      '<button type="button" class="ndt-btn pri rm-copy">결과 복사</button>' +
      '<button type="button" class="ndt-btn rm-copy1">이 목록만 복사</button>' +
      '<button type="button" class="ndt-btn rm-csv">CSV 저장(엑셀)</button>' +
      '<button type="button" class="ndt-btn ghost rm-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rm-note"></p><div class="rm-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };
  function box(s){ return root.querySelector('.rm-side[data-s="' + s + '"]'); }

  function paintSide(s, S){
    var b = box(s), sel = b.querySelector('.rm-col'), parts = [];
    if (!S.total) parts.push('비어 있어요');
    else {
      parts.push((S.head ? '제목 줄 빼고 ' : '') + n(S.rows.length + S.cut) + '줄' + (S.cols > 1 ? ' · ' + S.cols + '칸' : ''));
      if (S.empty) parts.push('빈칸 ' + n(S.empty) + '줄은 뺐어요');
      if (S.cut) parts.push('앞 ' + n(MAX) + '줄만 비교');
    }
    b.querySelector('.rm-cnt').textContent = parts.join(' · ');
    b.querySelector('.rm-headw').hidden = !S.total;
    b.querySelector('.rm-head').checked = !!S.head;
    b.querySelector('.rm-colw').hidden = S.cols < 2;
    if (S.cols >= 2){
      var opts = [];
      for (var j = 0; j < S.cols; j++){
        var ex = ''; for (var r = 0; r < S.rows.length && r < 50 && !ex; r++) ex = S.rows[r][j] || '';
        opts.push((j + 1) + '칸 · ' + (S.names && S.names[j] ? S.names[j] : (ex ? '예) ' + ex : '빈칸')));
      }
      var sig = opts.join('|');
      if (sel.__rmSig !== sig){ sel.innerHTML = opts.map(function(o, k){ return '<option value="' + k + '">' + NDT.esc(o.slice(0, 40)) + '</option>'; }).join(''); sel.__rmSig = sig; }
      sel.value = String(S.col);
    }
  }
  function paintTiles(){
    var cnt = { both: R.both.length, a: R.a.length, b: R.b.length, dup: R.dup.length };
    var sub = { both: '두 명단 모두', a: nm('a') + '에만', b: nm('b') + '에만', dup: '한 명단에 두 번 이상' };
    Array.prototype.forEach.call(root.querySelectorAll('.rm-tile'), function(t){
      var k = t.getAttribute('data-t');
      t.querySelector('.rm-n').textContent = n(cnt[k]); t.querySelector('.rm-ts').textContent = sub[k];
      t.setAttribute('aria-label', t.querySelector('.rm-tl').textContent + ' ' + n(cnt[k]) + (k === 'dup' ? '건' : '명') + ' · ' + sub[k]);
      t.setAttribute('aria-pressed', k === st.tab ? 'true' : 'false');
    });
  }
  function liBoth(k){
    var a = R.A.map[k], b = R.B.map[k], ra = a[0].raw, rb = b[0].raw;
    var ex = [others(a[0], R.A), others(b[0], R.B)].filter(Boolean).join(' / ');
    return '<li><b>' + NDT.esc(ra) + '</b>' + (rb !== ra ? '<span class="rm-alt">B에는 「' + NDT.esc(rb) + '」</span>' : '') +
      '<span class="rm-pos">A ' + pos(a) + '번째 · B ' + pos(b) + '번째</span>' + (ex ? '<span class="rm-ex">' + NDT.esc(ex) + '</span>' : '') + '</li>';
  }
  function liOne(k, s){
    var S = s === 'a' ? R.A : R.B, list = S.map[k], ex = others(list[0], S);
    return '<li><b>' + NDT.esc(list[0].raw) + '</b><span class="rm-pos">' + s.toUpperCase() + ' ' + pos(list) + '번째</span>' + (ex ? '<span class="rm-ex">' + NDT.esc(ex) + '</span>' : '') + '</li>';
  }
  function liDup(d){
    var S = d.s === 'a' ? R.A : R.B, list = S.map[d.k], seen = Object.create(null), alt = [];
    list.forEach(function(it){ if (it.raw !== list[0].raw && !seen[it.raw]){ seen[it.raw] = 1; alt.push('「' + NDT.esc(it.raw) + '」'); } });
    return '<li><span class="rm-tag rm-' + d.s + '" title="' + NDT.esc(nm(d.s)) + '">' + d.s.toUpperCase() + '</span><b>' + NDT.esc(list[0].raw) + '</b>' +
      (alt.length ? '<span class="rm-alt">다른 표기 ' + alt.join(' ') + '</span>' : '') + '<span class="rm-pos">' + list.length + '번 · ' + pos(list) + '번째</span></li>';
  }
  function paintList(){
    var t = st.tab, ul = $('.rm-list'), more = $('.rm-more'), keys = t === 'dup' ? R.dup : R[t];
    $('.rm-rh').textContent = heading(t);
    var html = keys.slice(0, SHOW).map(function(k){ return t === 'both' ? liBoth(k) : t === 'dup' ? liDup(k) : liOne(k, t); }).join('');
    if (!keys.length) html = '<li class="rm-none">' + (!R.A.total && !R.B.total ? '명단 A·B를 붙여 넣으면 결과가 여기 나와요.' : '해당하는 사람이 없어요.') + '</li>';
    ul.innerHTML = html;
    more.hidden = keys.length <= SHOW;
    if (keys.length > SHOW) more.textContent = '화면에는 ' + n(SHOW) + '명까지만 보여요. 나머지 ' + n(keys.length - SHOW) + '명은 「이 목록만 복사」·「CSV 저장」에 모두 들어가요.';
  }
  function paintStatus(){
    var el = $('.rm-status');
    if (!R.A.total && !R.B.total) el.textContent = '명단 A·B를 붙여 넣으면 바로 비교해요.';
    else if (!R.A.total || !R.B.total) el.textContent = (R.A.total ? '명단 B' : '명단 A') + '를 붙여 넣으면 비교해요. 지금은 한쪽만 있어요.';
    else el.textContent = nm('a') + ' ' + n(R.A.keys.length) + '명과 ' + nm('b') + ' ' + n(R.B.keys.length) + '명을 비교했어요' +
      (R.dup.length ? '(두 번 적힌 사람은 한 명으로 셈)' : '') + (optText() ? ' · ' + optText() : '');
  }
  function paintNote(){
    var el = $('.rm-note'), big = (st.a.t.length + st.b.t.length) > 1000000;
    el.textContent = saveOk ? '넣은 명단은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.'
      : big ? '명단이 너무 커서 이 브라우저에 저장하지 못했어요. 비교는 그대로 돼요 — 창을 닫기 전에 결과를 복사하거나 CSV로 저장해 두세요.'
      : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 비교는 그대로 돼요 — 창을 닫기 전에 결과를 복사하거나 CSV로 저장해 두세요.';
    el.classList.toggle('rm-warn', !saveOk);
  }
  function renderAll(){
    R = compare();
    paintSide('a', R.A); paintSide('b', R.B); paintTiles(); paintList(); paintStatus(); paintNote();
    var none = !R.A.total && !R.B.total;
    $('.rm-copy').disabled = none; $('.rm-copy1').disabled = none; $('.rm-csv').disabled = none;
  }
  function fillInputs(){
    ['a', 'b'].forEach(function(s){ var b = box(s); b.querySelector('.rm-name').value = st[s].n; b.querySelector('.rm-text').value = st[s].t; });
    $('.rm-sp').checked = st.sp; $('.rm-hy').checked = st.hy;
  }

  // ── 내보내기 ──
  function summaryText(){
    var L = ['[명단 대조 결과] ' + today(), 'A ' + nm('a') + ' ' + n(R.A.keys.length) + '명 · B ' + nm('b') + ' ' + n(R.B.keys.length) + '명' + (optText() ? ' (' + optText() + ')' : ''), ''];
    function names(keys, S){ return keys.map(function(k){ return S.map[k][0].raw; }).join(', '); }
    L.push('■ 양쪽 다 있음 ' + n(R.both.length) + '명' + (R.both.length ? '\n' + names(R.both, R.A) : ''));
    L.push('■ A에만(' + nm('a') + '에만) ' + n(R.a.length) + '명' + (R.a.length ? '\n' + names(R.a, R.A) : ''));
    L.push('■ B에만(' + nm('b') + '에만) ' + n(R.b.length) + '명' + (R.b.length ? '\n' + names(R.b, R.B) : ''));
    L.push('■ 한쪽 안에서 겹침 ' + n(R.dup.length) + '건' + (R.dup.length ? '\n' + R.dup.map(function(d){ var S = d.s === 'a' ? R.A : R.B; return d.s.toUpperCase() + ' ' + S.map[d.k][0].raw + '(' + S.map[d.k].length + '번)'; }).join(', ') : ''));
    return L.join('\n');
  }
  function listText(){
    var t = st.tab, L = [heading(t)];
    if (t === 'both'){
      var bn = R.B.names ? R.B.names.filter(function(c, j){ return j !== R.B.col; }) : [];
      if (R.A.names) L.push(R.A.names.concat(bn).join('\t'));
      R.both.forEach(function(k){ var a = R.A.map[k][0], b = R.B.map[k][0]; L.push(a.r.concat(b.r.filter(function(c, j){ return j !== R.B.col; })).join('\t')); });
    } else if (t === 'a' || t === 'b'){
      var S = t === 'a' ? R.A : R.B;
      if (S.names) L.push(S.names.join('\t'));
      R[t].forEach(function(k){ L.push(S.map[k][0].r.join('\t')); });
    } else {
      R.dup.forEach(function(d){ var S = d.s === 'a' ? R.A : R.B, list = S.map[d.k]; L.push(d.s.toUpperCase() + ' ' + nm(d.s) + '\t' + list[0].raw + '\t' + list.length + '번\t' + pos(list) + '번째'); });
    }
    return L.join('\n');
  }
  function csvRows(){
    var A = R.A, B = R.B, an = [], bn = [], j;
    for (j = 0; j < A.cols; j++) an.push('A ' + colName(A, j));
    for (j = 0; j < B.cols; j++) bn.push('B ' + colName(B, j));
    function pad(r, k){ var x = (r || []).slice(0, k); while (x.length < k) x.push(''); return x; }
    var rows = [['구분', '기준 값', 'A 몇 번째', 'B 몇 번째'].concat(an, bn)];
    R.both.forEach(function(k){ var a = A.map[k], b = B.map[k]; rows.push(['양쪽 다 있음', a[0].raw, pos(a), pos(b)].concat(pad(a[0].r, A.cols), pad(b[0].r, B.cols))); });
    R.a.forEach(function(k){ var a = A.map[k]; rows.push(['A에만 · ' + nm('a'), a[0].raw, pos(a), ''].concat(pad(a[0].r, A.cols), pad(null, B.cols))); });
    R.b.forEach(function(k){ var b = B.map[k]; rows.push(['B에만 · ' + nm('b'), b[0].raw, '', pos(b)].concat(pad(null, A.cols), pad(b[0].r, B.cols))); });
    R.dup.forEach(function(d){
      var S = d.s === 'a' ? A : B;
      S.map[d.k].forEach(function(it){ rows.push([d.s.toUpperCase() + ' 안에서 겹침 · ' + nm(d.s), it.raw, d.s === 'a' ? it.i : '', d.s === 'b' ? it.i : ''].concat(d.s === 'a' ? pad(it.r, A.cols) : pad(null, A.cols), d.s === 'b' ? pad(it.r, B.cols) : pad(null, B.cols))); });
    });
    return rows;
  }
  function safe(s){ return String(s).replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 20) || '명단'; }

  // ── 이벤트 ──
  ['a', 'b'].forEach(function(s){
    var b = box(s), ta = b.querySelector('.rm-text');
    ta.addEventListener('input', function(){ st[s].t = ta.value; renderAll(); save(); });
    b.querySelector('.rm-name').addEventListener('input', function(e){ st[s].n = e.target.value.slice(0, 30); paintTiles(); paintList(); paintStatus(); save(); });
    b.querySelector('.rm-head').addEventListener('change', function(e){ st[s].h = e.target.checked; st[s].c = null; renderAll(); save(); });
    b.querySelector('.rm-col').addEventListener('change', function(e){ var v = parseInt(e.target.value, 10); st[s].c = v >= 0 ? v : null; renderAll(); save(); });
    b.querySelector('.rm-clear').addEventListener('click', function(){
      if (!st[s].t) { ta.focus(); return; }
      NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st[s].t = ''; ta.value = ''; renderAll(); save(); ta.focus(); });
    });
  });
  $('.rm-sp').addEventListener('change', function(e){ st.sp = e.target.checked; renderAll(); save(); });
  $('.rm-hy').addEventListener('change', function(e){ st.hy = e.target.checked; renderAll(); save(); });
  $('.rm-tiles').addEventListener('click', function(e){
    var t = e.target.closest ? e.target.closest('.rm-tile') : null; if (!t) return;
    st.tab = t.getAttribute('data-t'); paintTiles(); paintList(); save();
  });
  $('.rm-copy').addEventListener('click', function(){ NDT.copy(summaryText(), { btn: this, fallbackParent: $('.rm-fbw') }); });
  $('.rm-copy1').addEventListener('click', function(){ NDT.copy(listText(), { btn: this, fallbackParent: $('.rm-fbw') }); });
  $('.rm-csv').addEventListener('click', function(){ NDT.csv('명단대조_' + safe(nm('a')) + '_' + safe(nm('b')) + '_' + today() + '.csv', csvRows()); });
  $('.rm-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); store.clear(); saveOk = true; fillInputs(); renderAll(); });
  });
  // 같은 도구를 다른 창(탭)에서 고치면 이 창도 그 명단으로 — 열어 둔 옛 창이 새 명단을 덮어쓰지 않게
  store.onChange(function(v){ var tab = st.tab; st = fromSaved(v); if (v) st.tab = tab; saveOk = true; fillInputs(); renderAll(); });   // 보던 목록(타일)은 창마다 따로 — 다른 창에서 타일을 눌러도 여기 목록이 바뀌지 않게

  fillInputs(); renderAll();
});
