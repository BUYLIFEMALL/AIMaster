/* 조 편성·자리 배치 — 실제로 쓰는 최소 기능판
   명단 붙여넣기(이름 한 칸 · 이름+기준 두 칸 — 엑셀 칸·쉼표, 제목 줄 「이름」·번호 칸은 알아서 건너뜀)
   · 조 수 또는 조당 인원 → 고르게 섞어 나누기(기준 칸이 있으면 조마다 골고루) · 다시 섞기
   · 결과 복사 · 인쇄 · CSV(엑셀 — 「1-2」·「007」·「=…」 같은 칸도 글자 그대로) · 명단·설정·마지막 편성은 내 브라우저에 저장 · 예시로 되돌리기
   · 다른 탭에도 열어 두면 서로 따라 바뀜(받는 쪽은 저장하지 않음) */
NDT.register('team-maker', function(root, NDT){
  'use strict';
  var store = NDT.store('team-maker');
  var SAMPLE_ROWS = [
    ['김가온', '영업'], ['정마음', '영업'], ['오하랑', '영업'], ['황로운', '영업'], ['임하율', '영업'],
    ['이나봄', '기획'], ['강보람', '기획'], ['서이안', '기획'], ['안시온', '기획'], ['장채운', '기획'],
    ['박다인', '인사'], ['윤새벽', '인사'], ['신누리', '인사'], ['송아라', '인사'], ['류다솔', '인사'],
    ['최도하', '회계'], ['한소망', '회계'], ['권다올', '회계'], ['조은결', '회계'], ['문해솔', '회계']
  ];
  var SAMPLE = '이름, 부서\n' + SAMPLE_ROWS.map(function(r){ return r.join(', '); }).join('\n');
  var MAXN = 500, MAXTEXT = 40000;

  /* ── 무작위: 가능하면 crypto(치우침 없는 정수), 안 되면 Math.random ── */
  function rnd(n){
    if (n <= 1) return 0;
    try {
      var c = window.crypto;
      if (c && c.getRandomValues){
        var lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
        do { c.getRandomValues(a); } while (a[0] >= lim);
        return a[0] % n;
      }
    } catch(e){}
    return Math.floor(Math.random() * n);
  }
  function shuffle(arr){ var a = arr.slice(); for (var i = a.length - 1; i > 0; i--){ var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ── 날짜·숫자 ── */
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function when(t){ if (!t) return ''; var d = new Date(t), now = new Date(NDT.now()), hm = pad(d.getHours()) + ':' + pad(d.getMinutes()); return ymd(d) === ymd(now) ? hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm; }
  function dateKo(t){ var d = new Date(t || NDT.now()); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function clampInt(v, lo, hi, def){ v = Math.round(Number(v)); return v >= lo && v <= hi ? v : def; }
  function span(lo, hi){ return lo === hi ? String(lo) : lo + '~' + hi; }

  /* ── 명단 읽기: 엑셀(탭)·CSV(쉼표, 따옴표 벗김)·띄어쓰기 두 칸 ──
        이름 칸 = 제목 줄의 「이름·성명…」 칸, 제목이 없으면 번호·전화 칸을 빼고 값이 가장 여러 가지인 칸
        기준 칸 = 같은 값이 되풀이되는 칸(부서·성별·직급 …) 중 이름 칸에 가까운 것 — 번호·연락처·메모 칸은 기준으로 쓰지 않음
        (부서가 이름보다 앞에 있어도 · 이름|연락처|부서처럼 사이에 다른 칸이 있어도 알아서) */
  var HEADW = /^(이름|성명|성함|name|full ?name|직원|직원명|사원|사원명|학생|학생명|참가자|참가자명|참석자|참석자명|수강생|수강생명|교육생|교육생명|팀원|팀원명|구성원|명단)$/i;
  var CRITW = /^(부서|부서명|팀|팀명|소속|소속팀|성별|직급|직위|직책|연차|경력|기수|반|학년|학과|전공|지역|그룹|구분|분야|나이|연령|연령대|본부|센터|파트|조|mbti|gender|dept|department|team|group|grade)$/i;
  var IDW = /번호|순번|^no\.?$|^#$|연락처|전화|휴대|핸드폰|^폰$|이메일|메일|e-?mail|주소|생년|생일|사번|학번|아이디|^id$|비고|메모|참고|날짜|일자/i;   // 기준으로 안 쓰는 칸(제목에 이 말이 들어 있으면)
  var IDX = /^(번호|순번|no\.?|#|연락처|전화|전화번호|휴대폰|핸드폰|이메일|메일|e-?mail|주소|사번|학번|비고|메모)$/i;                              // 제목 줄 알아보기(딱 이 말일 때만)
  var COLNAME = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째'];
  function isHead(c){ c = String(c || '').trim(); return c.length <= 14 && (HEADW.test(c) || /(^|\s|\()(이름|성명)(\s|\)|$)/.test(c)); }
  function unq(c){ c = String(c == null ? '' : c).trim(); var m = /^"([\s\S]*)"$/.exec(c); return m ? m[1].replace(/""/g, '"').trim() : c; }
  function cellsOf(line, tab){   // 한 줄 → 칸 (탭 / 쉼표 — 따옴표 안의 쉼표는 그대로)
    if (tab) return line.split('\t').map(unq);
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++){
      var ch = line[i];
      if (q){ if (ch === '"'){ if (line[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && !cur.trim()){ q = true; cur = ''; }
      else if (ch === ',' || ch === '，'){ out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim()); return out;
  }
  function numLike(v){ return /^[\d\s\-+().,/:#]+$/.test(v) || v.indexOf('@') >= 0; }               // 번호·전화·날짜·이메일
  function contactLike(v){ return v.indexOf('@') >= 0 || /^[\d\s\-+().\/:]{7,}$/.test(v); }          // 전화·날짜·이메일(기준으로 안 씀)
  function distinct(a){ var m = {}, n = 0; a.forEach(function(v){ if (!m[v]){ m[v] = 1; n++; } }); return n; }
  function colVals(rows, c){ return rows.map(function(r){ return String(r[c] || '').trim(); }).filter(Boolean); }
  function nameCol(rows, w){
    var best = 0, bd = -1;
    for (var c = 0; c < w; c++){ var v = colVals(rows, c); if (!v.length || v.every(numLike)) continue; var d = distinct(v); if (d > bd){ bd = d; best = c; } }
    return best;
  }
  function critCol(rows, head, ni, w){
    var best = -1, bs = -Infinity, ok = {};
    for (var c = 0; c < w; c++){
      if (c === ni) continue;
      var v = colVals(rows, c), h = head ? String(head[c] || '').trim() : '';
      if (!v.length || (h && IDW.test(h)) || v.some(contactLike)) continue;
      ok[c] = 1;
      var d = distinct(v), s = 0;
      if (h && CRITW.test(h)) s += 4;
      if (d >= 2 && d < v.length) s += 2; else if (d === v.length && v.length > 2) s -= 3;   // 되풀이되는 값 = 묶음 / 사람마다 다른 값 = 번호·메모
      if (v.length < rows.length) s -= 1;                                                    // 빈칸 있음
      s -= Math.abs(c - ni) * 0.1 + (c < ni ? 0.05 : 0);                                     // 같으면 이름 바로 오른쪽
      if (s > bs){ bs = s; best = c; }
    }
    if (best >= 0 && bs >= 0) return best;
    return ok[ni + 1] ? ni + 1 : -1;   // 「이름, 기준」 두 칸 명단은 둘째 칸을 그대로 기준으로
  }
  function parseRoster(text){
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function(l){ return l.trim(); });
    var tab = lines.some(function(l){ return l.indexOf('\t') >= 0; });
    // 한 줄에 쉼표로 이름만 여러 개(김가온, 이나봄, 박다인) → 한 사람씩
    if (lines.length === 1 && !tab){ var single = cellsOf(lines[0], false).filter(Boolean); if (single.length >= 2) lines = single; }
    var rows = lines.map(function(l){ return cellsOf(l, tab); });
    // 띄어쓰기로 두 칸(김가온 영업): 한 칸짜리 줄 대부분이 「낱말 2개」이고 둘째 낱말이 여러 줄에 되풀이될 때만 나눔(John Smith 같은 이름은 그대로)
    var hdr2 = rows.length > 1 && rows[0].length === 1 && /^\S+\s+\S+$/.test(rows[0][0]) && HEADW.test(rows[0][0].split(/\s+/)[0]);   // 제목 줄도 띄어쓰기(이름 부서)
    var one = (hdr2 ? rows.slice(1) : rows).filter(function(r){ return r.length === 1; }), two = one.filter(function(r){ return r[0].split(/\s+/).length === 2; });
    if (two.length >= 2 && two.length >= one.length * 0.6){
      var kinds = {}; two.forEach(function(r){ kinds[r[0].split(/\s+/)[1]] = 1; });
      if (Object.keys(kinds).length <= two.length / 2) rows = rows.map(function(r){ return r.length === 1 && r[0].split(/\s+/).length === 2 ? r[0].split(/\s+/) : r; });
    }
    var head = null, ni = -1, i;
    if (rows.length > 1){
      for (i = 0; i < rows[0].length; i++) if (isHead(rows[0][i])){ ni = i; break; }
      if (ni >= 0 || rows[0].some(function(c){ return CRITW.test(c) || IDX.test(c); })){ head = rows[0]; rows = rows.slice(1); }   // 제목 줄
    }
    var w = 0; rows.forEach(function(r){ w = Math.max(w, r.length); });
    if (ni < 0) ni = nameCol(rows, w);
    var gi = w > 1 ? critCol(rows, head, ni, w) : -1;
    var key = gi >= 0 && head ? String(head[gi] || '').slice(0, 12) : '', pos = gi >= 0 && !key ? (COLNAME[gi] || (gi + 1) + '번째') + ' 칸' : '';
    var people = [];
    rows.forEach(function(r){
      var n = String(r.length > ni ? r[ni] : (r.filter(function(x){ return x && !numLike(x); })[0] || '')).replace(/^\s*[-•·*]\s*/, '').trim().slice(0, 30);
      if (n && people.length < MAXN) people.push({ n: n, g: gi >= 0 ? String(r[gi] || '').trim().slice(0, 20) : '' });
    });
    var groups = {}; people.forEach(function(p){ if (p.g) groups[p.g] = (groups[p.g] || 0) + 1; });
    return { people: people, key: key, pos: pos, groups: groups, hasG: Object.keys(groups).length > 0, over: rows.length > MAXN };
  }

  /* ── 나누기: 기준 묶음(큰 묶음부터)을 섞어 이어 붙인 뒤 조마다 한 명씩 돌려 담기
        → 조 인원 차이 최대 1명, 묶음마다 조별 인원 차이도 최대 1명 ── */
  function deal(people, k, mix){
    var order = [];
    if (mix){
      var groups = {}, keys = [];
      people.forEach(function(p){ if (!groups[p.g]){ groups[p.g] = []; keys.push(p.g); } groups[p.g].push(p); });
      shuffle(keys).sort(function(a, b){ return groups[b].length - groups[a].length; }).forEach(function(g){ order = order.concat(shuffle(groups[g])); });
    } else order = shuffle(people);
    var teams = [], off = rnd(k);
    for (var i = 0; i < k; i++) teams.push([]);
    order.forEach(function(p, j){ teams[(off + j) % k].push({ n: p.n, g: p.g }); });
    return teams;
  }
  function teamCount(n){ if (!n) return 0; var k = S.by === 'size' ? Math.ceil(n / S.size) : S.count; return Math.max(1, Math.min(k, n)); }
  function rosterSig(R, k, mix){ return R.people.map(function(p){ return p.n + '\u0001' + p.g; }).join('\u0002') + '|' + k + '|' + (mix ? 1 : 0); }

  /* ── 상태(내 브라우저에 저장) ── */
  function fresh(){ return { text: SAMPLE, by: 'count', count: 5, size: 4, mix: true, res: null }; }
  function load(){
    var s = store.get(null), d = fresh();
    if (!s || typeof s !== 'object') return d;
    if (typeof s.text === 'string') d.text = s.text.slice(0, MAXTEXT);
    if (s.by === 'count' || s.by === 'size') d.by = s.by;
    d.count = clampInt(s.count, 2, 100, d.count); d.size = clampInt(s.size, 2, 100, d.size);
    if (typeof s.mix === 'boolean') d.mix = s.mix;
    if (s.res && Array.isArray(s.res.teams)){
      var teams = s.res.teams.slice(0, MAXN).map(function(t){   // 조당 2명이면 500명 → 250개 조(100개로 자르면 새로고침 뒤 사람이 빠짐)
        return (Array.isArray(t) ? t : []).filter(function(p){ return p && typeof p.n === 'string' && p.n; }).slice(0, MAXN)
          .map(function(p){ return { n: p.n.slice(0, 30), g: typeof p.g === 'string' ? p.g.slice(0, 20) : '' }; });
      });
      if (teams.length) d.res = { teams: teams, at: +s.res.at || 0, key: typeof s.res.key === 'string' ? s.res.key.slice(0, 12) : '', mix: !!s.res.mix, sig: String(s.res.sig || '') };
    }
    return d;
  }
  var hadSaved = !!store.get(null), S = load();
  function save(){ var ok = store.set(S); el.saved.textContent = ok ? '· ✓ 이 브라우저에 저장됨' : '· 저장이 막혀 있어요(사생활 보호 창 등)'; el.saved.classList.toggle('bad', !ok); }

  /* ── 화면 ── */
  var fid = 'tm-n-' + NDT.uid();
  root.innerHTML =
    '<div class="tm-in ndt-noprint">' +
      '<div class="tm-inhead"><label class="ndt-k" for="' + fid + '">명단 <span class="tm-count"></span></label>' +
        '<button type="button" class="ndt-btn sm ghost tm-sample">예시로 되돌리기</button></div>' +
      '<textarea class="ndt-in tm-names" id="' + fid + '" rows="5" wrap="off" spellcheck="false" autocomplete="off" placeholder="한 줄에 한 명 · 기준은 쉼표 뒤에 (예: 김가온, 영업)"></textarea>' +
      '<p class="ndt-muted tm-hint">한 줄에 한 명 · 부서·성별 같은 기준은 쉼표 뒤에(김가온,&nbsp;영업) · 엑셀·CSV 표를 통째로 붙여 넣어도 이름·기준 칸을 알아서 골라요 <span class="tm-saved"></span></p>' +
      '<p class="tm-warn" hidden></p>' +
    '</div>' +
    '<div class="tm-set ndt-noprint">' +
      '<div class="tm-seg" role="group" aria-label="나누는 법">' +
        '<button type="button" class="tm-segb" data-by="count" aria-pressed="true">조 수로</button>' +
        '<button type="button" class="tm-segb" data-by="size" aria-pressed="false">조당 인원으로</button>' +
      '</div>' +
      '<div class="tm-step">' +
        '<button type="button" class="ndt-btn tm-minus" aria-label="하나 줄이기">−</button>' +
        '<input class="ndt-in tm-num" type="number" inputmode="numeric" min="2" max="100" step="1">' +
        '<button type="button" class="ndt-btn tm-plus" aria-label="하나 늘리기">+</button>' +
        '<span class="tm-unit"></span>' +
      '</div>' +
      '<p class="tm-plan" aria-live="polite"></p>' +
      '<label class="tm-mix"><input type="checkbox" class="tm-mixc"><span class="tm-mixt"></span></label>' +
      '<button type="button" class="ndt-btn pri tm-go">조 나누기</button>' +
    '</div>' +
    '<p class="tm-msg ndt-noprint" aria-live="polite"></p>' +
    '<div class="tm-res"></div>' +
    '<div class="ndt-row tm-foot ndt-noprint">' +
      '<button type="button" class="ndt-btn tm-copy">결과 복사</button>' +
      '<button type="button" class="ndt-btn tm-print">인쇄</button>' +
      '<button type="button" class="ndt-btn tm-csv">CSV(엑셀)</button>' +
    '</div>' +
    '<div class="tm-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ta: $('.tm-names'), count: $('.tm-count'), saved: $('.tm-saved'), warn: $('.tm-warn'), num: $('.tm-num'), unit: $('.tm-unit'), plan: $('.tm-plan'),
    mixw: $('.tm-mix'), mixc: $('.tm-mixc'), mixt: $('.tm-mixt'), go: $('.tm-go'), msg: $('.tm-msg'), res: $('.tm-res'), copy: $('.tm-copy'), print: $('.tm-print'), csv: $('.tm-csv'), fbw: $('.tm-fbw'),
    minus: $('.tm-minus'), plus: $('.tm-plus') };
  var segs = Array.prototype.slice.call(root.querySelectorAll('.tm-segb'));

  function say(t, bad){ el.msg.textContent = t || ''; el.msg.classList.toggle('bad', !!bad); }
  function sizes(teams){ var lo = Infinity, hi = 0, n = 0; teams.forEach(function(t){ n += t.length; lo = Math.min(lo, t.length); hi = Math.max(hi, t.length); }); return { n: n, lo: lo, hi: hi }; }
  // 기준 이름 → 색 번호 (인원 많은 순, 같으면 가나다)
  function groupOrder(teams){
    var c = {}; teams.forEach(function(t){ t.forEach(function(p){ if (p.g) c[p.g] = (c[p.g] || 0) + 1; }); });
    return Object.keys(c).sort(function(a, b){ return c[b] - c[a] || a.localeCompare(b, 'ko'); });
  }
  function balanceText(R){
    var gs = groupOrder(R.teams); if (!gs.length) return '';
    return '조마다 ' + (R.key || '기준') + ' — ' + gs.map(function(g){
      var per = R.teams.map(function(t){ return t.filter(function(p){ return p.g === g; }).length; });
      return g + (/\d$/.test(g) ? ': ' : ' ') + span(Math.min.apply(null, per), Math.max.apply(null, per));   // 반 「1-1」처럼 숫자로 끝나는 기준은 「1-1: 0~1」(숫자끼리 붙어 헷갈리지 않게)
    }).join(' · ');
  }
  function resHtml(R, cur){
    if (!R) return '<p class="tm-empty">「조 나누기」를 누르면 결과가 여기에 나와요.</p>';
    var z = sizes(R.teams), gs = groupOrder(R.teams), bal = balanceText(R);
    return '<p class="tm-rh"><b>' + R.teams.length + '개 조</b><span class="ndt-muted">' + z.n + '명 · ' + span(z.lo, z.hi) + '명씩' + (R.mix ? ' · ' + NDT.esc(R.key || '기준') + ' 골고루' : '') + ' · ' + when(R.at) + '</span></p>' +
      (cur !== R.sig ? '<p class="tm-stale ndt-noprint">명단이나 조 설정이 바뀌었어요 · 「다시 섞기」를 누르면 바뀐 대로 새로 나눠요</p>' : '') +
      '<div class="tm-grid">' + R.teams.map(function(t, i){
        return '<section class="tm-team"><p class="tm-th"><b>' + (i + 1) + '조</b><small>' + t.length + '명</small></p><ol>' +
          t.map(function(p){ return '<li><span>' + NDT.esc(p.n) + '</span>' + (p.g ? '<i class="g' + (gs.indexOf(p.g) % 6) + '">' + NDT.esc(p.g) + '</i>' : '') + '</li>'; }).join('') + '</ol></section>';
      }).join('') + '</div>' +
      (bal ? '<p class="tm-bal ndt-muted">' + NDT.esc(bal) + '</p>' : '');
  }
  // CSV: 엑셀이 칸 글자를 멋대로 바꾸지 않게 — NDT.csv 규칙(수식처럼 보이는 글·0으로 시작하는 번호)에 더해
  //   날짜·시각·지수·괄호 숫자·앞에 + 가 붙은 숫자·아주 긴 번호처럼 보이는 글(반 「1-2」→1월 2일, 「(1)」→-1, 「+82」→82 …)도 글자 그대로 ="…"
  function csvCell(c){
    c = String(c == null ? '' : c);
    if ((/^[=+\-@]/.test(c) && !/^-?\d+(\.\d+)?$/.test(c)) || /^0\d+$/.test(c) || /^\d{1,4}\s*[-/.]\s*\d{1,2}(\s*[-/.]\s*\d{1,4})?\.?$/.test(c)
      || /^\d{1,2}:\d{2}(:\d{2})?$/.test(c) || /^\d+(\.\d+)?e[+-]?\d+$/i.test(c) || /^\(\s*[\d,.]+\s*\)$/.test(c) || /^\d{12,}$/.test(c)) c = '="' + c.replace(/"/g, '""') + '"';
    return /[",\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
  }
  function csvSave(name, rows){ NDT.download(name, '\uFEFF' + rows.map(function(r){ return r.map(csvCell).join(','); }).join('\r\n'), 'text/csv;charset=utf-8'); }
  function resText(R){
    var z = sizes(R.teams);
    return ['조 편성 · ' + z.n + '명 → ' + R.teams.length + '개 조(' + span(z.lo, z.hi) + '명씩)' + (R.mix ? ' · ' + (R.key || '기준') + ' 골고루' : '')]
      .concat(R.teams.map(function(t, i){ return (i + 1) + '조(' + t.length + '명): ' + t.map(function(p){ return p.n + (p.g ? '(' + p.g + ')' : ''); }).join(', '); })).join('\n');
  }

  function paintInput(R){
    var gn = Object.keys(R.groups).length;
    el.count.textContent = '· ' + R.people.length + '명' + (R.hasG ? ' · ' + (R.key || '기준') + ' ' + gn + '가지' : '');
    var w = [], c = {}, dup = [];
    R.people.forEach(function(p){ c[p.n] = (c[p.n] || 0) + 1; if (c[p.n] === 2) dup.push(p.n); });
    if (dup.length) w.push('같은 이름이 두 번 이상 있어요: ' + dup.slice(0, 5).join(', ') + ' — 다른 사람이면 「' + dup[0] + 'A」·「' + dup[0] + 'B」처럼 구분해 주세요.');
    var blank = R.hasG ? R.people.filter(function(p){ return !p.g; }).length : 0;
    if (blank) w.push((R.key || '기준') + ' 칸이 빈 사람이 ' + blank + '명 있어요 — 빈칸끼리 한 묶음으로 골고루 나눠요.');
    if (R.over) w.push(MAXN + '명까지만 나눠요.');
    el.warn.hidden = !w.length; el.warn.textContent = w.join(' ');
  }
  function paintSet(R){
    segs.forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-by') === S.by ? 'true' : 'false'); });
    var v = S.by === 'size' ? S.size : S.count;
    if (document.activeElement !== el.num) el.num.value = String(v);   // 입력 중에는 글자를 덮어쓰지 않음
    el.num.setAttribute('aria-label', S.by === 'size' ? '조당 인원' : '조 수');
    el.minus.setAttribute('aria-label', (S.by === 'size' ? '조당 인원' : '조 수') + ' 하나 줄이기'); el.plus.setAttribute('aria-label', (S.by === 'size' ? '조당 인원' : '조 수') + ' 하나 늘리기');
    el.unit.textContent = S.by === 'size' ? '명씩' : '개 조';
    var n = R.people.length, k = teamCount(n);
    var plan = !n ? '명단을 넣으면 몇 개 조가 되는지 보여 줘요'
      : n + '명 → ' + k + '개 조 · ' + span(Math.floor(n / k), Math.ceil(n / k)) + '명씩' + (S.by === 'count' && S.count > n ? ' (인원보다 조가 많아 ' + k + '개로 맞춤)' : '');
    if (el.plan.textContent !== plan) el.plan.textContent = plan;   // 바뀔 때만(화면낭독기가 같은 말을 되풀이하지 않게)
    el.mixw.hidden = !R.hasG; el.mixc.checked = S.mix;
    el.mixt.textContent = (R.key || (R.pos || '둘째 칸') + ' 기준') + ' 골고루 섞기';
    el.go.textContent = S.res ? '다시 섞기' : '조 나누기';
  }
  function paint(){
    var R = parseRoster(S.text);
    paintInput(R); paintSet(R);
    var k = teamCount(R.people.length);
    el.res.innerHTML = resHtml(S.res, rosterSig(R, k, S.mix && R.hasG));
  }
  function isStale(){ var R = parseRoster(S.text), k = teamCount(R.people.length); return !!S.res && S.res.sig !== rosterSig(R, k, S.mix && R.hasG); }
  function needRes(){ if (S.res) return true; say('먼저 「조 나누기」를 눌러 주세요.', true); return false; }

  /* ── 동작 ── */
  el.ta.value = S.text;
  el.saved.textContent = hadSaved ? '· ✓ 이 브라우저에 저장됨' : '· 지금은 예시 명단이에요';
  el.ta.addEventListener('input', function(){ S.text = el.ta.value.slice(0, MAXTEXT); save(); paint(); });
  segs.forEach(function(b){ b.addEventListener('click', function(){ S.by = b.getAttribute('data-by'); el.num.value = String(S.by === 'size' ? S.size : S.count); save(); paint(); }); });
  function bump(d){ var key = S.by === 'size' ? 'size' : 'count'; S[key] = Math.max(2, Math.min(100, S[key] + d)); el.num.value = String(S[key]); save(); paint(); }
  el.minus.addEventListener('click', function(){ bump(-1); });
  el.plus.addEventListener('click', function(){ bump(1); });
  el.num.addEventListener('input', function(){ var v = Math.round(Number(el.num.value)); if (el.num.value !== '' && v >= 2 && v <= 100){ if (S.by === 'size') S.size = v; else S.count = v; save(); paint(); } });
  el.num.addEventListener('change', function(){ el.num.value = String(S.by === 'size' ? S.size : S.count); });   // 2~100 밖이면 되돌림
  el.mixc.addEventListener('change', function(){ S.mix = el.mixc.checked; save(); paint(); });
  el.go.addEventListener('click', function(){
    var R = parseRoster(S.text), n = R.people.length;
    if (!n){ say('명단을 먼저 넣어 주세요.', true); el.ta.focus(); return; }
    var k = teamCount(n), mix = S.mix && R.hasG;
    S.res = { teams: deal(R.people, k, mix), at: NDT.now(), key: R.key, mix: mix, sig: rosterSig(R, k, mix) };
    save(); paint();
    say('✓ ' + n + '명을 ' + k + '개 조로 나눴어요 (' + when(S.res.at) + ')');
  });
  // 복사·인쇄 때 위 안내 줄을 비우지 않음 — 비우면 결과 위 한 줄이 사라져 누르던 단추가 손가락 밑에서 위로 튐(바뀌기 전 결과일 때만 경고로 바꿈)
  el.copy.addEventListener('click', function(){
    if (!needRes()) return;
    var stale = isStale();
    if (stale) say('바뀌기 전 결과를 복사했어요 · 새로 나누려면 「다시 섞기」', true);
    el.copy.textContent = '결과 복사'; el.copy.classList.remove('ndt-ok');   // NDT.copy 는 「지금 글자」를 기억했다 되돌리므로, 빨리 두 번 눌러도 「결과 복사」로 돌아오게
    NDT.copy(resText(S.res), { btn: el.copy, okText: '복사됨 · 붙여 넣으세요', fallbackParent: el.fbw }).then(function(ok){
      if (!stale) say(ok ? '✓ 결과를 복사했어요' : '복사가 막혔어요 · 아래 글상자에서 복사하세요', !ok);   // 한 줄짜리 알림(aria-live) — 화면 읽기에도 들리고, 줄 수가 같아 단추가 안 움직임
    });
  });
  el.print.addEventListener('click', function(){
    if (!needRes()) return;
    var z = sizes(S.res.teams);
    if (isStale()) say('바뀌기 전 결과를 인쇄해요 · 새로 나누려면 「다시 섞기」', true); else say('✓ 인쇄 창을 열어요(PDF로 저장도 돼요)');
    NDT.print(root, '조 편성 · ' + dateKo(S.res.at) + ' · ' + z.n + '명 ' + S.res.teams.length + '개 조');
  });
  el.csv.addEventListener('click', function(){
    if (!needRes()) return;
    var R = S.res, hasG = R.teams.some(function(t){ return t.some(function(p){ return p.g; }); });
    var rows = [['조', '이름'].concat(hasG ? [R.key || '기준'] : [])];
    R.teams.forEach(function(t, i){ t.forEach(function(p){ rows.push([(i + 1) + '조', p.n].concat(hasG ? [p.g] : [])); }); });
    csvSave('조편성_' + ymd(new Date(R.at || NDT.now())) + '.csv', rows);
    say(isStale() ? '바뀌기 전 결과를 내려받았어요 · 새로 나누려면 「다시 섞기」' : '✓ 엑셀에서 열리는 CSV 파일을 내려받았어요', isStale());
  });
  $('.tm-sample').addEventListener('click', function(){
    var b = this;
    NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){
      S = fresh(); store.clear(); el.ta.value = S.text; el.num.value = String(S.count); paint();
      el.saved.textContent = '· 예시 명단으로 되돌렸어요'; el.saved.classList.remove('bad'); say('');
      var fb = el.fbw.querySelector('textarea'); if (fb) fb.hidden = true;
    });
  });
  // 같은 도구를 다른 탭(창)에도 열어 두었을 때: 저쪽에서 바꾸면 여기도 따라 바꿈 — 여기서는 저장하지 않음(오래된 화면이 새 명단·편성을 덮어쓰지 않게)
  store.onChange(function(v){
    S = load();
    if (el.ta.value !== S.text) el.ta.value = S.text;
    if (document.activeElement !== el.num) el.num.value = String(S.by === 'size' ? S.size : S.count);
    el.saved.textContent = v ? '· ✓ 이 브라우저에 저장됨' : '· 예시 명단으로 되돌렸어요'; el.saved.classList.remove('bad');
    paint();
    say('다른 창에서 바꾼 내용으로 맞췄어요.');
  });

  paint();
});
