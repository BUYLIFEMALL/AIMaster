/* 중복 찾기 — 실제로 쓰는 최소 기능판
   한 명단 붙여넣기(엑셀 표·CSV·한 줄에 하나) · 첫 줄 칸 이름 자동 인식(체크로 바꾸기) · 기준 칸 고르기(한 칸 또는 여러 칸 묶어서)
   같게 볼 규칙(띄어쓰기·전화번호 하이픈/공백·영문 대소문자 무시, 처음엔 모두 켬) · 중복 묶음마다 몇 번째 줄인지 · 요약
   첫 줄만 남긴 정리본 CSV 저장·복사 · 중복 줄만 복사 · 넣은 명단은 내 브라우저에만 저장 · 예시로 되돌리기
   ⛔ 두 명단 대조(명단 대조기)와 다름 — 한 명단 안의 겹침만 */
NDT.register('duplicate-finder', function(root, NDT){
  var store = NDT.store('duplicate-finder');
  var MAX = 5000, SHOW = 200, MAXCOL = 40;
  // 예시 명단 — 가상의 이름·번호(실존 인물 아님)
  //   김민준 2·5줄: 띄어쓰기·하이픈만 다름 → 같은 줄 · 이서연 3·8줄: 그대로 두 번 · 박도윤 4·9줄: 이름만 같고 전화가 다름(이름+연락처 기준이면 다른 사람)
  //   최하은 6·10·12줄: 세 번(하나는 이메일 대문자) · 정시우 7·11줄: 전화 괄호·공백
  var SAMPLE = ['이름\t연락처\t이메일\t소속\t신청일',
    '김민준\t010-0000-1101\tminjun@example.com\t인사팀\t10/1',
    '이서연\t010-0000-1102\tseoyeon@example.com\t총무팀\t10/1',
    '박도윤\t010-0000-1103\tdoyun@example.com\t영업1팀\t10/1',
    '김 민준\t010 0000 1101\tminjun@example.com\t인사팀\t10/2',
    '최하은\t010-0000-1104\thaeun@example.com\t교육팀\t10/2',
    '정시우\t010-0000-1105\tsiwoo@example.com\t영업2팀\t10/2',
    '이서연\t010-0000-1102\tseoyeon@example.com\t총무팀\t10/3',
    '박도윤\t010-0000-1199\tdoyun.park@example.com\t재무팀\t10/3',
    '최하은\t01000001104\tHaEun@Example.com\t교육팀\t10/3',
    '정시우\t(010) 0000 1105\tsiwoo@example.com\t영업2팀\t10/4',
    '최하은\t010-0000-1104\thaeun@example.com\t교육팀\t10/4',
    '강지아\t010-0000-1106\tjia@example.com\t마케팅팀\t10/4'].join('\n');
  var HEAD = /^(이름|성명|성함|name|fullname|전화|전화번호|연락처|휴대폰|휴대전화|핸드폰|휴대폰번호|phone|mobile|tel|사번|학번|직번|회원번호|고객번호|번호|순번|연번|no\.?|id|아이디|부서|부서명|소속|팀|팀명|직급|직위|직책|이메일|메일|email|e-mail|이메일주소|생년월일|기관|기관명|회사|회사명|구분|비고|메모|날짜|일시|신청일|신청일시|응답일시|타임스탬프|timestamp|주소|성별|품목|품명|상품명|수량|금액|.{0,4}(직원|학생|참가자|참석자|신청자|수강생|교육생|고객|회원|사원|담당자|대상자|응답자)(명|이름|성명))$/i;
  var NAMECOL = /^(이름|성명|성함|name|fullname|.{0,4}(직원|학생|참가자|참석자|신청자|수강생|교육생|고객|회원|사원|담당자|대상자|응답자)(명|이름|성명))$/i;
  var PHONECOL = /^(전화|전화번호|연락처|휴대폰|휴대전화|핸드폰|휴대폰번호|phone|mobile|tel)$/i;
  var IDCOL = /^(이메일|메일|email|e-mail|이메일주소|사번|학번|직번|회원번호|고객번호|아이디|id)$/i;
  var BIRTHCOL = /^(생년월일|생일|birth|birthday|dob)$/i;
  var ROWNO = /^(번호|순번|연번|no\.?|순서|#)$/i;

  function sample(){ return { t: SAMPLE, h: null, f: null, k: null, sp: true, ph: true, ci: true, view: 'dup' }; }
  function fromSaved(s){
    var d = sample();
    if (!s || typeof s !== 'object' || typeof s.t !== 'string') return d;
    var k = Array.isArray(s.k) ? s.k.filter(function(x){ return typeof x === 'number' && x >= 0 && x < MAXCOL; }).map(Math.floor) : null;
    return { t: s.t, h: typeof s.h === 'boolean' ? s.h : null, f: typeof s.f === 'string' ? s.f : null, k: k && k.length ? k : null,
      sp: s.sp !== false, ph: s.ph !== false, ci: s.ci !== false, view: s.view === 'clean' ? 'clean' : 'dup' };
  }
  var st = fromSaved(store.get(null)), R = null, saveOk = true;
  function save(){ saveOk = store.set(st); paintNote(); }

  // ── 읽기 ──
  function hk(c){ return String(c == null ? '' : c).replace(/\s+/g, ''); }
  // 첫 줄이 칸 이름인지: 칸 이름 낱말이 있어야 하고, 같은 낱말이 그 칸 아래에 또 나오면 칸 이름이 아님
  function looksHead(all){
    var row = all && all[0]; if (!row || all.length < 2) return false;
    return row.some(function(c, j){
      var s = hk(c); if (!s || !(HEAD.test(s) || /(명단|목록|리스트)$/.test(s))) return false;
      for (var i = 1; i < all.length && i <= 300; i++) if (all[i] && hk(all[i][j]) === s) return false;
      return true;
    });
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
  // 기준 칸 자동: 이름 칸(+ 전화 칸이 있으면 함께) → 이메일·사번 칸 → 번호 칸을 건너뛴 첫 글자 칸
  function autoKeys(names, rows, cols){
    var j, nm = -1, ph = -1, id = -1, bd = -1;
    if (names) for (j = 0; j < names.length; j++){
      var s = hk(names[j]);
      if (nm < 0 && NAMECOL.test(s)) nm = j; else if (ph < 0 && PHONECOL.test(s)) ph = j; else if (id < 0 && IDCOL.test(s)) id = j; else if (bd < 0 && BIRTHCOL.test(s)) bd = j;
    }
    // 이름 + 전화(없으면 생년월일) — 이름만 같은 다른 사람을 중복으로 잡지 않게
    if (nm >= 0) return ph >= 0 ? [nm, ph] : bd >= 0 ? [nm, bd] : [nm];
    if (id >= 0) return [id];
    if (ph >= 0) return [ph];
    if (cols <= 1) return [0];
    // 탭 없이 쉼표로만 나뉜 글(「Kim, John」「서울시 강남구, 역삼동」)은 칸 이름도 없으면 줄 전체로 비교 — 앞 칸만 같은 다른 줄을 묶지 않게
    if (!names && st.t.indexOf('\t') < 0) { var allc = []; for (j = 0; j < cols; j++) allc.push(j); return allc; }
    var kinds = [];
    for (j = 0; j < cols; j++) kinds.push(names && ROWNO.test(hk(names[j])) ? 'seq' : colKind(rows, j));
    for (j = 0; j < cols; j++) if (kinds[j] === 'text') return [j];
    for (j = 0; j < cols; j++) if (kinds[j] === 'num') return [j];
    return [0];
  }
  // 같게 보기: 눈에 안 보이는 글자 빼기 · 띄어쓰기 · 전화번호(숫자·하이픈·공백·괄호·+만 있는 값은 숫자만, +82 → 0) · 대소문자
  function norm(v){
    var s = String(v == null ? '' : v);
    try { s = s.normalize('NFKC'); } catch(e){}   // 전각 ＡＢＣ = ABC · ㈜ = (주)
    s = s.replace(/[​-‍﻿]/g, '').replace(/[ 　]/g, ' ').trim();
    if (st.ph && /^[\d\s\-‐-―−().+]+$/.test(s)){
      var dg = s.replace(/\D/g, '');
      if (dg.length >= 7){ if (/^82(1\d{8,9}|[2-6]\d{7,9})$/.test(dg) && /^\s*\+/.test(s)) dg = '0' + dg.slice(2); return dg; }
    }
    s = st.sp ? s.replace(/\s+/g, '') : s.replace(/\s+/g, ' ');
    if (st.ci) s = s.toLowerCase();
    return s;
  }
  function analyze(){
    var all = NDT.parseTable(st.t), first = all.length ? all[0].join('\t') : '';
    if (st.f !== first){ st.f = first; st.h = null; st.k = null; }      // 새 명단을 붙여 넣으면 제목 줄·기준 칸은 다시 자동으로
    var head = all.length > 0 && (st.h == null ? looksHead(all) : st.h);
    var names = head ? all[0] : null, rows = head ? all.slice(1) : all;
    // 줄 번호: 빈 줄도 한 줄로 셈(엑셀 줄과 맞게, 제목 줄은 뺌) — 따옴표로 감싼 여러 줄 칸이 있을 수 있으면 그냥 순서대로
    var nb = [];
    if (st.t.indexOf('"') < 0) st.t.replace(/\r\n?/g, '\n').split('\n').forEach(function(l, k){ if (l.trim()) nb.push(k + 1); });
    var ln = null;
    if (nb.length === all.length){ var base = head ? nb[0] : 0; ln = nb.slice(head ? 1 : 0).map(function(x){ return x - base; }); }
    var cut = Math.max(0, rows.length - MAX); if (cut) rows = rows.slice(0, MAX);
    var cols = names ? names.length : 0;
    rows.forEach(function(r){ if (r.length > cols) cols = r.length; });
    cols = Math.min(Math.max(cols, all.length ? 1 : 0), MAXCOL);
    var keys = (st.k || []).filter(function(j){ return j < cols; });
    if (!keys.length) keys = cols ? autoKeys(names, rows, cols) : [];
    var map = Object.create(null), order = [], empty = 0, drop = Object.create(null);
    rows.forEach(function(r, i){
      var parts = keys.map(function(j){ return norm(r[j]); });
      if (parts.every(function(x){ return x === ''; })){ empty++; return; }
      var k = parts.join('\u0001');
      if (!map[k]){ map[k] = []; order.push(k); }
      map[k].push(i);
    });
    var groups = [], dupRows = 0;
    order.forEach(function(k){ var g = map[k]; if (g.length > 1){ groups.push(g); dupRows += g.length - 1; g.slice(1).forEach(function(i){ drop[i] = 1; }); } });
    return { ln: ln, total: all.length, head: head, names: names, rows: rows, cols: cols, keys: keys, groups: groups, dupRows: dupRows, drop: drop, empty: empty, cut: cut };
  }

  // ── 글자 ──
  function n(x){ return NDT.won(x); }
  function colName(j){ return R.names && String(R.names[j] || '').trim() ? String(R.names[j]).trim() : (j + 1) + '번째 칸'; }
  function keyText(){ return R.keys.map(colName).join(' + '); }
  function rules(){ var o = []; if (st.sp) o.push('띄어쓰기'); if (st.ph) o.push('전화번호 하이픈·공백'); if (st.ci) o.push('영문 대소문자'); return o.length ? o.join('·') + ' 무시' : '글자 그대로 비교'; }
  function L(i){ return R.ln ? R.ln[i] : i + 1; }
  function cell(r, j){ return String(r[j] == null ? '' : r[j]); }
  function pad(r){ var x = []; for (var j = 0; j < R.cols; j++) x.push(cell(r, j)); return x; }
  function isSample(){ return st.t === SAMPLE; }

  // ── 화면 ──
  var rid = 'df-rh-' + NDT.uid();
  root.innerHTML =
    '<p class="df-help">엑셀에서 명단을 칸째로 복사(Ctrl+C)해 아래 칸에 붙여 넣으세요(Ctrl+V). 한 명단 안에서 두 번 이상 들어간 줄을 찾아요.</p>' +
    '<p class="df-ex" hidden>(예시) 가상의 신청자 명단이에요. 내 명단을 붙여 넣으면 바로 바뀌어요.</p>' +
    '<div class="df-top">' +
      '<section class="df-in" aria-label="명단 붙여넣기">' +
        '<div class="df-sh"><span class="ndt-k">명단</span><span class="df-cnt"></span>' +
          '<button type="button" class="ndt-btn sm ghost df-clear">비우기</button></div>' +
        '<textarea class="ndt-in df-text" wrap="off" rows="9" spellcheck="false" autocomplete="off" aria-label="명단 붙여넣기" placeholder="엑셀에서 복사한 명단을 여기에 붙여 넣기&#10;(한 줄에 한 사람·한 건)"></textarea>' +
        '<label class="df-chk df-headw"><input type="checkbox" class="df-head"> 첫 줄은 칸 이름(비교에서 빼기)</label>' +
      '</section>' +
      '<section class="df-set" aria-label="비교 방법">' +
        '<div class="df-keyw"><p class="ndt-k">기준 칸 <span class="ndt-muted">— 고른 칸이 모두 같으면 중복이에요</span></p><div class="df-keys" role="group" aria-label="기준 칸"></div></div>' +
        '<div class="df-rules" role="group" aria-label="같게 볼 규칙"><p class="ndt-k">같게 볼 규칙</p>' +
          '<label class="df-chk"><input type="checkbox" class="df-sp"> 띄어쓰기 무시 <small>김 민준 = 김민준</small></label>' +
          '<label class="df-chk"><input type="checkbox" class="df-ph"> 전화번호 하이픈·공백·괄호 무시 <small>010 0000 1101 = 010-0000-1101</small></label>' +
          '<label class="df-chk"><input type="checkbox" class="df-ci"> 영문 대소문자 무시 <small>Kim@ = kim@</small></label></div>' +
      '</section>' +
    '</div>' +
    '<p class="df-status" aria-live="polite"></p>' +
    '<div class="df-sum" role="group" aria-label="요약">' +
      '<div class="df-s"><b class="df-n df-all">0</b><span>전체 줄</span></div>' +
      '<div class="df-s df-s-g"><b class="df-n df-grp">0</b><span>중복 묶음</span></div>' +
      '<div class="df-s df-s-d"><b class="df-n df-dup">0</b><span>지울 줄</span></div>' +
      '<div class="df-s df-s-c"><b class="df-n df-left">0</b><span>정리 후 줄</span></div></div>' +
    '<div class="df-tabs" role="group" aria-label="보기">' +
      '<button type="button" class="df-tab" data-v="dup" aria-pressed="true">중복 묶음</button>' +
      '<button type="button" class="df-tab" data-v="clean" aria-pressed="false">정리본 미리보기</button></div>' +
    '<div class="df-res"><p class="df-rh" id="' + rid + '"></p><div class="df-list" role="region" tabindex="0" aria-labelledby="' + rid + '"></div><p class="df-more ndt-muted" hidden></p></div>' +
    '<div class="ndt-row df-btns">' +
      '<button type="button" class="ndt-btn pri df-csv">정리본 CSV 저장(엑셀)</button>' +
      '<button type="button" class="ndt-btn df-copyc">정리본 복사</button>' +
      '<button type="button" class="ndt-btn df-copyd">중복 줄만 복사</button>' +
      '<button type="button" class="ndt-btn ghost df-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted df-note"></p><div class="df-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function paintInput(){
    var parts = [];
    if (!R.total) parts.push('비어 있어요');
    else {
      parts.push((R.head ? '제목 줄 빼고 ' : '') + n(R.rows.length + R.cut) + '줄' + (R.cols > 1 ? ' · ' + R.cols + '칸' : ''));
      if (R.cut) parts.push('앞 ' + n(MAX) + '줄만 비교');
    }
    $('.df-cnt').textContent = parts.join(' · ');
    $('.df-headw').hidden = R.total < 2;
    $('.df-head').checked = !!R.head;
    $('.df-ex').hidden = !isSample();
  }
  function paintKeys(){
    var box = $('.df-keys'), html = '';
    $('.df-keyw').hidden = R.cols < 2;
    for (var j = 0; j < R.cols; j++){
      var ex = ''; for (var r = 0; r < R.rows.length && r < 50 && !ex; r++) ex = cell(R.rows[r], j).trim();
      var label = R.names && String(R.names[j] || '').trim() ? String(R.names[j]).trim() : (j + 1) + '번째 칸' + (ex ? ' (예: ' + ex + ')' : '');
      var on = R.keys.indexOf(j) >= 0;
      html += '<button type="button" class="df-key" data-j="' + j + '" aria-pressed="' + on + '"><span class="df-kc" aria-hidden="true">' + (on ? '✓' : '+') + '</span>' + NDT.esc(label.slice(0, 30)) + '</button>';
    }
    if (box.__sig !== html){ box.innerHTML = html; box.__sig = html; }
  }
  function paintSum(){
    $('.df-all').textContent = n(R.rows.length);
    $('.df-grp').textContent = n(R.groups.length);
    $('.df-dup').textContent = n(R.dupRows);
    $('.df-left').textContent = n(R.rows.length - R.dupRows);
  }
  function others(r){ var o = []; for (var j = 0; j < R.cols; j++) if (R.keys.indexOf(j) < 0 && cell(r, j).trim()) o.push(cell(r, j).trim()); return o.join(' · '); }
  function keyVal(r){ return R.keys.map(function(j){ return cell(r, j).trim() || '(빈칸)'; }).join(' · '); }
  function groupHtml(g, gi){
    var first = R.rows[g[0]];
    var lines = g.map(function(i, x){
      var r = R.rows[i], kv = keyVal(r), diff = x > 0 && kv !== keyVal(first), ot = others(r);
      return '<li class="' + (x ? 'df-drop' : 'df-keep') + '"><span class="df-tag">' + (x ? '지울 줄' : '남김') + '</span>' +
        '<span class="df-no">' + L(i) + '번째 줄</span>' + (diff ? '<span class="df-alt">「' + NDT.esc(kv) + '」</span>' : '') +
        (ot ? '<span class="df-ot">' + NDT.esc(ot) + '</span>' : '') + '</li>';
    }).join('');
    return '<article class="df-g"><h4 class="df-gh"><span class="df-gi">' + (gi + 1) + '</span><b>' + NDT.esc(keyVal(first)) + '</b>' +
      '<span class="df-gc">' + g.length + '번 · ' + g.map(L).join(', ') + '번째 줄</span></h4><ul class="df-gl">' + lines + '</ul></article>';
  }
  function cleanHtml(){
    var keep = [], i;
    for (i = 0; i < R.rows.length && keep.length < SHOW; i++) if (!R.drop[i]) keep.push(i);
    var th = '<tr><th scope="col">줄</th>' + (function(){ var s = ''; for (var j = 0; j < R.cols; j++) s += '<th scope="col"' + (R.keys.indexOf(j) >= 0 ? ' class="df-kcol"' : '') + '>' + NDT.esc(colName(j)) + '</th>'; return s; })() + '</tr>';
    var tb = keep.map(function(i){ var r = R.rows[i], s = '<tr><td class="df-ln">' + L(i) + '</td>'; for (var j = 0; j < R.cols; j++) s += '<td>' + NDT.esc(cell(r, j)) + '</td>'; return s + '</tr>'; }).join('');
    return '<div class="df-tw"><table class="df-tb"><thead>' + th + '</thead><tbody>' + tb + '</tbody></table></div>';
  }
  function paintList(){
    var list = $('.df-list'), more = $('.df-more'), left = R.rows.length - R.dupRows;
    Array.prototype.forEach.call(root.querySelectorAll('.df-tab'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-v') === st.view ? 'true' : 'false'); });
    more.hidden = true;
    if (!R.rows.length){ $('.df-rh').textContent = '결과'; list.innerHTML = '<p class="df-none">명단을 붙여 넣으면 결과가 여기 나와요.</p>'; return; }
    if (st.view === 'clean'){
      $('.df-rh').textContent = '정리본 — 중복 묶음에서 첫 줄만 남긴 ' + n(left) + '줄';
      list.innerHTML = cleanHtml();
      if (left > SHOW){ more.hidden = false; more.textContent = '화면에는 ' + n(SHOW) + '줄까지만 보여요. 나머지 ' + n(left - SHOW) + '줄도 「정리본 CSV 저장」·「정리본 복사」에 모두 들어가요.'; }
      return;
    }
    $('.df-rh').textContent = '중복 묶음 ' + n(R.groups.length) + '개 — 기준: ' + keyText();
    if (!R.groups.length){ list.innerHTML = '<p class="df-none">겹친 줄이 없어요. 기준 칸이나 같게 볼 규칙을 바꿔 보세요.</p>'; return; }
    list.innerHTML = R.groups.slice(0, SHOW).map(groupHtml).join('');
    if (R.groups.length > SHOW){ more.hidden = false; more.textContent = '화면에는 ' + n(SHOW) + '묶음까지만 보여요. 나머지 ' + n(R.groups.length - SHOW) + '묶음도 「중복 줄만 복사」·정리본에 모두 들어가요.'; }
  }
  function paintStatus(){
    var el = $('.df-status');
    if (!R.rows.length){ el.textContent = '명단을 붙여 넣으면 바로 중복을 찾아요.'; return; }
    var t = (R.cols > 1 ? '기준 ' + keyText() + ' · ' : '') + rules() + ' — ';
    t += R.groups.length ? '중복 묶음 ' + n(R.groups.length) + '개, 지울 줄 ' + n(R.dupRows) + '줄이에요.' : '겹친 줄이 없어요.';
    if (R.empty) t += ' 기준 칸이 빈 ' + n(R.empty) + '줄은 비교하지 않고 정리본에 그대로 둬요.';
    el.textContent = t;
  }
  function paintNote(){
    var el = $('.df-note');
    el.textContent = saveOk ? '넣은 명단은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요. 줄 번호는 제목 줄을 빼고 센 순서예요(빈 줄도 한 줄로 세요).'
      : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참, 또는 명단이 너무 큼). 찾기는 그대로 돼요 — 창을 닫기 전에 정리본을 저장해 두세요.';
    el.classList.toggle('df-warn', !saveOk);
  }
  function renderAll(){
    R = analyze();
    paintInput(); paintKeys(); paintSum(); paintList(); paintStatus(); paintNote();
    var none = !R.rows.length;
    $('.df-csv').disabled = none; $('.df-copyc').disabled = none; $('.df-copyd').disabled = none || !R.dupRows;
  }
  function fillInputs(){ $('.df-text').value = st.t; $('.df-sp').checked = st.sp; $('.df-ph').checked = st.ph; $('.df-ci').checked = st.ci; }

  // ── 내보내기 ──
  // 이름·전화·번호처럼 엑셀이 숫자·날짜로 바꿔 버리기 쉬운 칸은 글자 그대로
  function textCols(shift){
    var out = [];
    for (var j = 0; j < R.cols; j++){
      var s = R.names ? hk(R.names[j]) : '';
      if (R.keys.indexOf(j) >= 0 || NAMECOL.test(s) || PHONECOL.test(s) || IDCOL.test(s) || ROWNO.test(s)) out.push(j + shift);
    }
    return out;
  }
  function cleanRows(){
    var rows = [];
    if (R.names) rows.push(pad(R.names));
    R.rows.forEach(function(r, i){ if (!R.drop[i]) rows.push(pad(r)); });
    return rows;
  }
  function tsv(rows){ return rows.map(function(r){ return r.map(function(c){ return String(c).replace(/[\t\r\n]+/g, ' '); }).join('\t'); }).join('\n'); }
  function dupRowsOut(){
    var head = ['몇 번째 줄', '남긴 줄'], names = [];
    for (var j = 0; j < R.cols; j++) names.push(colName(j));
    var rows = [head.concat(names)];
    R.groups.forEach(function(g){ g.slice(1).forEach(function(i){ rows.push([String(L(i)), String(L(g[0]))].concat(pad(R.rows[i]))); }); });
    return rows;
  }
  function today(){ return NDT.dayKey(NDT.now()); }

  // ── 이벤트 ──
  var ta = $('.df-text');
  ta.addEventListener('input', function(){ st.t = ta.value; renderAll(); save(); });
  $('.df-head').addEventListener('change', function(e){ st.h = e.target.checked; st.k = null; renderAll(); save(); });
  $('.df-keys').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.df-key') : null; if (!b) return;
    var j = parseInt(b.getAttribute('data-j'), 10), k = R.keys.slice(), at = k.indexOf(j);
    if (at >= 0){
      if (k.length === 1){ NDT.say('기준 칸은 하나 이상 골라야 해요'); $('.df-status').textContent = '기준 칸은 하나 이상 골라야 해요. 다른 칸을 먼저 고른 뒤 빼 주세요.'; return; }
      k.splice(at, 1);
    } else k.push(j);
    k.sort(function(a, b){ return a - b; });
    st.k = k; renderAll(); save();
    var nb = root.querySelector('.df-key[data-j="' + j + '"]'); if (nb) nb.focus();
  });
  ['sp', 'ph', 'ci'].forEach(function(o){ $('.df-' + o).addEventListener('change', function(e){ st[o] = e.target.checked; renderAll(); save(); }); });
  $('.df-tabs').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.df-tab') : null; if (!b) return;
    st.view = b.getAttribute('data-v'); paintList(); save();
  });
  $('.df-clear').addEventListener('click', function(){
    if (!st.t){ ta.focus(); return; }
    NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st.t = ''; ta.value = ''; renderAll(); save(); ta.focus(); });
  });
  $('.df-csv').addEventListener('click', function(){ NDT.csv('중복정리_' + today() + '.csv', cleanRows(), { text: textCols(0) }); NDT.say('정리본을 CSV로 저장했어요'); });
  $('.df-copyc').addEventListener('click', function(){ NDT.copy(tsv(cleanRows()), { btn: this, fallbackParent: $('.df-fbw') }); });
  $('.df-copyd').addEventListener('click', function(){ NDT.copy(tsv(dupRowsOut()), { btn: this, fallbackParent: $('.df-fbw') }); });
  $('.df-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); store.clear(); saveOk = true; fillInputs(); renderAll(); });
  });
  // 다른 창(탭)에서 고치면 이 창도 그 명단으로 — 보던 보기(중복 묶음·정리본)는 창마다 따로
  store.onChange(function(v){ var view = st.view; st = fromSaved(v); if (v) st.view = view; saveOk = true; fillInputs(); renderAll(); });

  fillInputs(); renderAll();
});
