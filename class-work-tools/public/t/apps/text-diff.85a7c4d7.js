/* 두 문서 달라진 곳 찾기 — 실제로 쓰는 최소 기능판
   · 수정 전·후 글을 붙여 넣으면 바로 비교. 차이 찾기는 직접 구현(라이브러리 없음):
     줄로 한 번 거른 뒤 바뀐 덩어리만 단어로 다시 비교 · Myers 방식(가운데에서 반씩 나눠 풀어 메모리 적게)
   · 단어/줄 단위 · 더한 곳 초록 밑줄 · 지운 곳 빨강 줄 그음 · 바뀐 곳 개수
   · 바뀐 곳만 보기(같은 줄은 접고 줄 번호, 아주 긴 문단은 바뀐 곳 앞뒤만) · 결과 복사([+더한 곳+] [-지운 곳-])
   · 긴 글: 한 칸 3만 자까지(넘으면 나눠 넣으라고 안내·저장 안 함) · 큰 글은 입력이 멈춘 뒤 비교
     · 비교가 1초를 넘으면 남은 부분은 문단째로 표시하고 알림(화면이 멈추지 않게)
   · 글·설정은 내 브라우저에 저장 · 예시로 되돌리기
   · 같은 도구를 탭 두 개에 열면: 설정(단어/줄·바뀐 곳만)만 바꾼 탭은 다른 탭이 저장한 글을 덮지 않음 — 글을 고친 탭의 글이 저장되고, 다른 탭엔 알림
   · 인쇄(Ctrl·⌘+P)는 결과만(초록·빨강 그대로) */
NDT.register('text-diff', function(root, NDT){
  var store = NDT.store('text-diff');
  var MAX = 30000, BUDGET = 1000, BIG = 12000;
  var NOTE = '붙여 넣은 글은 이 브라우저에만 저장돼요 · 한 칸에 3만 자까지 비교해요.';
  var OTHER = '다른 탭에서 다른 글을 저장했어요 · 이 탭의 글은 그대로예요(여기서 글을 고치면 이 탭 글로 저장돼요).';
  var SAMPLE = {
    a: ['[사내 공지] 11월 정보보안 교육 안내', '', '일시: 11월 11일(수) 오후 2시~4시', '장소: 본관 3층 대회의실', '대상: 전 직원 (신입사원 필수)', '준비물: 노트북, 사원증', '',
        '교육에 빠진 분은 11월 30일까지 온라인으로 다시 들어야 합니다.', '문의는 총무팀 내선 204로 해 주세요.'].join('\n'),
    b: ['[사내 공지] 11월 정보보안 교육 안내', '', '일시: 11월 13일(금) 오후 2시~4시 30분', '장소: 본관 5층 대회의실', '대상: 전 직원 (신입사원 필수)', '준비물: 사원증', '',
        '교육에 빠진 분은 12월 4일까지 온라인으로 다시 들어야 합니다.', '수료증은 교육 다음 날 메일로 보내 드립니다.', '문의는 총무팀 내선 204로 해 주세요.'].join('\n')
  };

  // ===== 차이 찾기 — 화면과 무관한 계산 (시험 스크립트가 이 구간만 떼어 검사한다) =====
  // 낱말 자르기: 줄바꿈 · 띄어쓰기 묶음 · 숫자(1,200,000·3.5 — 쉼표는 세 자리 묶음일 때만) · 이모지 한 덩어리(가족·피부색·국기)
  //   · 글자 묶음(한글·영문) · 그 밖의 한 글자(문장 부호)
  //   CSV(쉼표로 칸을 나눈 표)로 보이면 쉼표를 숫자에 붙이지 않음 — 「볼펜,10,500」에서 10과 500을 따로 비교
  var WRX, WRXC;
  try {
    var EMO = '\\p{Regional_Indicator}{2}|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})*(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})*)*';
    // 숫자·기호 뒤에 붙는 부호(1️⃣ 의 꾸밈표 등)는 앞 글자와 한 덩어리로
    WRX = new RegExp('\\n|[^\\S\\n]+|(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)*(?!\\d)|\\d+(?:\\.\\d+)*)\\p{M}*|' + EMO + '|\\p{L}[\\p{L}\\p{M}]*|[\\s\\S]\\p{M}*', 'gu');
    WRXC = new RegExp('\\n|[^\\S\\n]+|\\d+(?:\\.\\d+)*\\p{M}*|' + EMO + '|\\p{L}[\\p{L}\\p{M}]*|[\\s\\S]\\p{M}*', 'gu');
  } catch (e){
    var LET = '[A-Za-z\\u00C0-\\u024F\\u0370-\\u03FF\\u0400-\\u04FF\\u1100-\\u11FF\\u3130-\\u318F\\u3040-\\u30FF\\u4E00-\\u9FFF\\uAC00-\\uD7A3]+';
    WRX = new RegExp('\\n|[^\\S\\n]+|\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)*(?!\\d)|\\d+(?:\\.\\d+)*|' + LET + '|[\\s\\S]', 'g');
    WRXC = new RegExp('\\n|[^\\S\\n]+|\\d+(?:\\.\\d+)*|' + LET + '|[\\s\\S]', 'g');
  }
  // 눈에 안 보이는 차이 정리: 줄바꿈 기호 통일 · 폭 없는 띄어쓰기·BOM 빼기(이모지를 잇는 U+200D 는 남겨 가족 이모지가 안 쪼개지게)
  //   · 붙는 띄어쓰기(NBSP)를 보통 띄어쓰기로 · 맨 끝 빈칸 빼기
  function norm(s){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\u200B\u2060\uFEFF]/g, '').replace(/\u00A0/g, ' ').replace(/\s+$/, ''); }
  // CSV처럼 보이나: 줄 두 개 이상 · 거의 모든 줄에 쉼표 · 쉼표 뒤 띄어쓰기 없음(보통 글은 「사과, 배」) · 숫자 사이가 아닌 쉼표가 있음
  function csvLike(s){
    if (!s || /,[^\S\n]/.test(s) || !/[^\d\s],|,[^\d\s]/.test(s)) return false;
    var L = s.split('\n').filter(function(l){ return l.trim(); }), n = 0;
    L.forEach(function(l){ if (l.indexOf(',') >= 0) n++; });
    return L.length >= 2 && n >= L.length * 0.8;
  }
  function words(s, csv){ return s ? (s.match(csv ? WRXC : WRX) || []) : []; }
  function linesKeep(s){ if (!s) return []; var r = s.split('\n'); for (var i = 0; i < r.length - 1; i++) r[i] += '\n'; if (r[r.length - 1] === '') r.pop(); return r; }
  function toIds(list, dict){
    var r = new Int32Array(list.length);
    for (var i = 0; i < list.length; i++){ var v = dict.get(list[i]); if (v === undefined){ v = dict.size + 1; dict.set(list[i], v); } r[i] = v; }
    return r;
  }
  // 숫자 배열 두 개의 차이 → [[같음 0 · 지움 -1 · 더함 1, 개수], …]  (deadline 을 넘기면 남은 덩어리는 통째로 지움+더함)
  function diffIds(A, B, deadline){
    var out = [], late = false;
    function push(op, n){ if (n <= 0) return; var l = out[out.length - 1]; if (l && l[0] === op) l[1] += n; else out.push([op, n]); }
    function bisect(a0, a1, b0, b1){
      var n = a1 - a0, m = b1 - b0, maxD = Math.ceil((n + m) / 2), off = maxD, len = 2 * maxD + 2;
      var v1 = new Int32Array(len), v2 = new Int32Array(len);
      v1.fill(-1); v2.fill(-1); v1[off + 1] = 0; v2[off + 1] = 0;
      var delta = n - m, front = (delta % 2 !== 0), k1s = 0, k1e = 0, k2s = 0, k2e = 0;
      for (var d = 0; d < maxD; d++){
        if (Date.now() > deadline){ late = true; return null; }
        for (var k1 = -d + k1s; k1 <= d - k1e; k1 += 2){
          var i1 = off + k1, x1 = (k1 === -d || (k1 !== d && v1[i1 - 1] < v1[i1 + 1])) ? v1[i1 + 1] : v1[i1 - 1] + 1, y1 = x1 - k1;
          while (x1 < n && y1 < m && A[a0 + x1] === B[b0 + y1]){ x1++; y1++; }
          v1[i1] = x1;
          if (x1 > n) k1e += 2;
          else if (y1 > m) k1s += 2;
          else if (front){
            var i2 = off + delta - k1;
            if (i2 >= 0 && i2 < len && v2[i2] !== -1 && x1 >= n - v2[i2]) return [a0 + x1, b0 + y1];
          }
        }
        for (var k2 = -d + k2s; k2 <= d - k2e; k2 += 2){
          var j2 = off + k2, x2 = (k2 === -d || (k2 !== d && v2[j2 - 1] < v2[j2 + 1])) ? v2[j2 + 1] : v2[j2 - 1] + 1, y2 = x2 - k2;
          while (x2 < n && y2 < m && A[a1 - 1 - x2] === B[b1 - 1 - y2]){ x2++; y2++; }
          v2[j2] = x2;
          if (x2 > n) k2e += 2;
          else if (y2 > m) k2s += 2;
          else if (!front){
            var j1 = off + delta - k2;
            if (j1 >= 0 && j1 < len && v1[j1] !== -1){ var xx = v1[j1], yy = off + xx - j1; if (xx >= n - x2) return [a0 + xx, b0 + yy]; }
          }
        }
      }
      return null;
    }
    function rec(a0, a1, b0, b1){
      var p = 0; while (a0 + p < a1 && b0 + p < b1 && A[a0 + p] === B[b0 + p]) p++;
      push(0, p); a0 += p; b0 += p;
      var s = 0; while (a1 - s > a0 && b1 - s > b0 && A[a1 - 1 - s] === B[b1 - 1 - s]) s++;
      a1 -= s; b1 -= s;
      if (a0 === a1) push(1, b1 - b0);
      else if (b0 === b1) push(-1, a1 - a0);
      else {
        var mid = late ? null : bisect(a0, a1, b0, b1);
        if (mid && !(mid[0] === a0 && mid[1] === b0) && !(mid[0] === a1 && mid[1] === b1)){ rec(a0, mid[0], b0, mid[1]); rec(mid[0], a1, mid[1], b1); }
        else { push(-1, a1 - a0); push(1, b1 - b0); }
      }
      push(0, s);
    }
    rec(0, A.length, 0, B.length);
    return { ops: out, late: late };
  }
  // 경계 점수: 글 끝 6 · 빈 줄 5 · 줄바꿈 4 · 띄어쓰기 2 · 문장 부호 1 (높을수록 사람이 읽기 좋은 자리)
  var ALNUM;
  try { ALNUM = new RegExp('[\\p{L}\\p{N}]', 'u'); }
  catch (e){ ALNUM = /[0-9A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u1100-\u11FF\u3130-\u318F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7A3]/; }
  function edgeScore(one, two){
    if (!one || !two) return 6;
    var c1 = one.charAt(one.length - 1), c2 = two.charAt(0), n1 = !ALNUM.test(c1), n2 = !ALNUM.test(c2);
    var w1 = n1 && /\s/.test(c1), w2 = n2 && /\s/.test(c2), l1 = c1 === '\n', l2 = c2 === '\n';
    if ((l1 && /\n\n$/.test(one)) || (l2 && /^\n\n/.test(two))) return 5;
    if (l1 || l2) return 4;
    if (w1 || w2) return 2;
    if (n1 || n2) return 1;
    return 0;
  }
  // 한 글자로 보이는 묶음의 가운데(두 칸 글자 뒤쪽 · 이모지 잇는 글자 · 이모지 꾸밈표 · 피부색 · 글자에 붙는 부호)는 경계로 쓰지 않음
  var ZWJ = String.fromCharCode(0x200D), MARK;
  try { MARK = new RegExp('\\p{M}', 'u'); } catch (e){ MARK = new RegExp('[\\u0300-\\u036F\\u20D0-\\u20FF\\uFE00-\\uFE0F]'); }
  function glued(s, i){
    if (i >= s.length) return false;
    var c = s.charCodeAt(i), cp = s.codePointAt ? s.codePointAt(i) : c;
    return (c >= 0xDC00 && c <= 0xDFFF) || c === 0x200D || (cp >= 0x1F3FB && cp <= 0x1F3FF) || MARK.test(s.charAt(i));
  }
  // [[op, 글], …] → [{e:같은 글} | {d:지운 글, i:더한 글}, …]   (어느 단계도 글자를 더하거나 빼지 않음 — 보이는 자리만 정리)
  //  ① 바뀐 곳마다 지움 다음 더함 ② 띄어쓰기·탭만 바뀐 곳은 겹치는 부분을 같은 곳으로 ③ 긴 바뀐 곳 사이의 아주 짧은 같은 곳은 합침
  //  ④ 지움·더함만 있는 곳은 앞뒤로 밀어 줄·낱말 경계에 맞춤(이모지·부호 묶음 가운데는 피함)
  //  ⑤ 띄어쓰기만 같은 틈을 사이에 둔 바뀐 곳은 한 군데로 합침 ⑥ 바뀐 곳 앞뒤의 공통 띄어쓰기는 바깥으로
  function tidy(segs){
    var items = [], d = '', i = '';
    function flush(){ if (d || i){ items.push({ d: d, i: i }); d = i = ''; } }
    function add(s){
      if (!s[1]) return;
      if (s[0] === 0){ flush(); var l = items[items.length - 1]; if (l && l.e != null) l.e += s[1]; else items.push({ e: s[1] }); }
      else if (s[0] < 0) d += s[1]; else i += s[1];
    }
    segs.forEach(add); flush();
    // 띄어쓰기·탭·줄바꿈만 바뀐 곳은 겹치는 부분을 같은 곳으로(␣ → ␣␣ 는 「띄어쓰기 1칸 더함」, ⇥ → ⇥⇥ 는 「탭 더함」)
    var raw = items; items = [];
    raw.forEach(function(x){
      if (x.e != null){ add([0, x.e]); return; }
      if (x.d && x.i && isWs(x.d) && isWs(x.i)){
        var a = 0, z = 0;
        while (a < x.d.length && a < x.i.length && x.d.charAt(a) === x.i.charAt(a)) a++;
        while (z < x.d.length - a && z < x.i.length - a && x.d.charAt(x.d.length - 1 - z) === x.i.charAt(x.i.length - 1 - z)) z++;
        add([0, x.d.slice(0, a)]); add([-1, x.d.slice(a, x.d.length - z)]); add([1, x.i.slice(a, x.i.length - z)]); add([0, x.d.slice(x.d.length - z)]);
        return;
      }
      add([-1, x.d]); add([1, x.i]);
    });
    flush();
    // 통째로 고쳐 쓴 문장이 조각조각 보이지 않게: 양쪽 바뀐 곳의 절반도 안 되는 짧은 같은 곳(쉼표·한 글자 등)은 바뀐 곳에 합침
    //   (줄바꿈이 든 같은 곳은 그대로 — 줄이 어긋나 보이지 않게)
    for (var m = 1; m < items.length - 1; m++){
      var e0 = items[m], c1 = items[m - 1], c2 = items[m + 1];
      if (e0.e == null || c1.e != null || c2.e != null || e0.e.indexOf('\n') >= 0) continue;
      var L2 = e0.e.length * 2;
      if (L2 <= Math.max(c1.d.length, c1.i.length) && L2 <= Math.max(c2.d.length, c2.i.length)){
        items.splice(m - 1, 3, { d: c1.d + e0.e + c2.d, i: c1.i + e0.e + c2.i });
        m = Math.max(0, m - 3);                                              // 커진 바뀐 곳 앞의 같은 곳도 다시 봄
      }
    }
    for (var k = 1; k < items.length - 1; k++){
      var p = items[k - 1], it = items[k], q = items[k + 1];
      if (p.e == null || q.e == null || it.e != null || (it.d && it.i)) continue;
      var key = it.d ? 'd' : 'i', e1 = p.e, ed = it[key], e2 = q.e, c = 0;
      while (c < e1.length && c < ed.length && e1.charAt(e1.length - 1 - c) === ed.charAt(ed.length - 1 - c)) c++;
      while (c && (glued(ed, ed.length - c) || ed.charAt(ed.length - c - 1) === ZWJ || e1.charAt(e1.length - c - 1) === ZWJ)) c--;
      if (c){ var cs = ed.slice(ed.length - c); e1 = e1.slice(0, e1.length - c); ed = cs + ed.slice(0, ed.length - c); e2 = cs + e2; }
      var best = [e1, ed, e2], bs = edgeScore(e1, ed) + edgeScore(ed, e2);
      while (ed && e2 && ed.charAt(0) === e2.charAt(0)){
        var ch = ed.charAt(0); e1 += ch; ed = ed.slice(1) + ch; e2 = e2.slice(1);
        if (ch === ZWJ || glued(ed, 0) || (e2 && glued(e2, 0))) continue;
        var sc = edgeScore(e1, ed) + edgeScore(ed, e2);
        if (sc >= bs){ bs = sc; best = [e1, ed, e2]; }
      }
      p.e = best[0]; it[key] = best[1]; q.e = best[2];
    }
    var again = items; items = []; d = i = '';
    again.forEach(function(x){ if (x.e != null) add([0, x.e]); else { add([-1, x.d]); add([1, x.i]); } });
    flush();
    for (k = 1; k < items.length - 1; k++){
      var e = items[k]; p = items[k - 1]; q = items[k + 1];
      if (e.e != null && /^[^\S\n]+$/.test(e.e) && p.e == null && q.e == null && (p.d || q.d) && (p.i || q.i)){
        items.splice(k - 1, 3, { d: p.d + e.e + q.d, i: p.i + e.e + q.i }); k--;
      }
    }
    // 마무리: 바뀐 곳 앞뒤에 양쪽이 똑같이 가진 띄어쓰기는 바깥(같은 곳)으로 — 「[-갑에게-][+일수마다+] 계약」처럼 보이게
    var fin = items; items = []; d = i = '';
    fin.forEach(function(x){
      if (x.e != null){ add([0, x.e]); return; }
      var a = 0, z = 0, sp = /\s/;
      if (x.d && x.i){
        while (a < x.d.length && a < x.i.length && x.d.charAt(a) === x.i.charAt(a) && sp.test(x.d.charAt(a))) a++;
        while (z < x.d.length - a && z < x.i.length - a && x.d.charAt(x.d.length - 1 - z) === x.i.charAt(x.i.length - 1 - z) && sp.test(x.d.charAt(x.d.length - 1 - z))) z++;
      }
      add([0, x.d.slice(0, a)]); add([-1, x.d.slice(a, x.d.length - z)]); add([1, x.i.slice(a, x.i.length - z)]); add([0, x.d.slice(x.d.length - z)]);
    });
    flush();
    return items;
  }
  function compareWords(a, b, deadline){
    var la = linesKeep(a), lb = linesKeep(b), dict = new Map(), csv = csvLike(a) || csvLike(b);
    var r = diffIds(toIds(la, dict), toIds(lb, dict), deadline), segs = [], late = r.late, ia = 0, ib = 0, pa = '', pb = '';
    function flush(){
      if (pa && pb){
        var wa = words(pa, csv), wb = words(pb, csv), wd = new Map(), w = diffIds(toIds(wa, wd), toIds(wb, wd), deadline), x = 0, y = 0;
        if (w.late) late = true;
        w.ops.forEach(function(o){
          if (o[0] === 0){ segs.push([0, wa.slice(x, x + o[1]).join('')]); x += o[1]; y += o[1]; }
          else if (o[0] < 0){ segs.push([-1, wa.slice(x, x + o[1]).join('')]); x += o[1]; }
          else { segs.push([1, wb.slice(y, y + o[1]).join('')]); y += o[1]; }
        });
      } else if (pa) segs.push([-1, pa]);
      else if (pb) segs.push([1, pb]);
      pa = pb = '';
    }
    r.ops.forEach(function(o){
      if (o[0] === 0){ flush(); segs.push([0, la.slice(ia, ia + o[1]).join('')]); ia += o[1]; ib += o[1]; }
      else if (o[0] < 0){ pa += la.slice(ia, ia + o[1]).join(''); ia += o[1]; }
      else { pb += lb.slice(ib, ib + o[1]).join(''); ib += o[1]; }
    });
    flush();
    return { items: tidy(segs), late: late };
  }
  function isWs(s){ return /^\s+$/.test(s); }
  function vis(s){ return s ? Array.from(s.replace(/\s+/g, '')).length : 0; }
  // 단어 비교 결과 → 화면 줄. 줄마다 {parts:[{op,s}|{op,ws}], chg, na(수정 전 줄 번호), nb(수정 후 줄 번호), hasB(수정 후에 있는 줄)}
  function wordView(items){
    var out = [], na = 1, nb = 1, cur, places = 0, add = 0, del = 0, ws = false, tab = false;
    function start(){ cur = { parts: [], chg: false, na: na, nb: nb, hasB: false }; out.push(cur); }
    function text(op, s){
      var ps = s.split('\n');
      for (var k = 0; k < ps.length; k++){
        if (k){ if (op <= 0) na++; if (op >= 0) nb++; start(); }
        if (ps[k]){ cur.parts.push({ op: op, s: ps[k] }); if (op) cur.chg = true; if (op >= 0) cur.hasB = true; }
      }
    }
    start();
    items.forEach(function(it){
      if (it.e != null){ text(0, it.e); return; }
      places++; add += vis(it.i); del += vis(it.d);
      if ((it.d && isWs(it.d) && it.d.indexOf('\t') >= 0) || (it.i && isWs(it.i) && it.i.indexOf('\t') >= 0)) tab = true;
      if (it.d){
        if (isWs(it.d)){ ws = true; cur.parts.push({ op: -1, ws: it.d }); cur.chg = true; na += (it.d.match(/\n/g) || []).length; }
        else text(-1, it.d);
      }
      if (it.i){
        if (isWs(it.i)){
          ws = true;
          var ps = it.i.split('\n');
          for (var k = 0; k < ps.length; k++){
            if (k){ cur.parts.push({ op: 1, ws: '\n' }); cur.chg = true; cur.hasB = true; nb++; start(); }
            if (ps[k]){ cur.parts.push({ op: 1, ws: ps[k] }); cur.chg = true; cur.hasB = true; }
          }
        } else text(1, it.i);
      }
    });
    return { lines: out, places: places, add: add, del: del, ws: ws, tab: tab };
  }
  function compareLines(a, b, deadline){
    var la = a ? a.split('\n') : [], lb = b ? b.split('\n') : [], dict = new Map();
    var r = diffIds(toIds(la, dict), toIds(lb, dict), deadline), out = [], ia = 0, ib = 0, places = 0, add = 0, del = 0, dq = [], iq = [];
    function row(op, s, n1, n2){ return { op: op, parts: s ? [{ op: op, s: s }] : [], chg: op !== 0, na: n1, nb: n2, hasB: op >= 0 }; }
    function flush(){
      if (!dq.length && !iq.length) return;
      places++; del += dq.length; add += iq.length;
      dq.forEach(function(x){ out.push(row(-1, x[0], x[1], x[2])); });
      iq.forEach(function(x){ out.push(row(1, x[0], x[1], x[2])); });
      dq = []; iq = [];
    }
    r.ops.forEach(function(o){
      for (var k = 0; k < o[1]; k++){
        if (o[0] === 0){ flush(); out.push(row(0, la[ia], ia + 1, ib + 1)); ia++; ib++; }
        else if (o[0] < 0){ dq.push([la[ia], ia + 1, ib + 1]); ia++; }
        else { iq.push([lb[ib], ia + 1, ib + 1]); ib++; }
      }
    });
    flush();
    return { lines: out, places: places, add: add, del: del, late: r.late, ws: false };
  }
  function compare(a, b, mode, deadline){
    if (mode === 'line'){ var l = compareLines(a, b, deadline); l.unit = 'line'; return l; }
    var w = compareWords(a, b, deadline), v = wordView(w.items); v.late = w.late; v.unit = 'word'; return v;
  }
  // 눈에 안 보이는 바뀜(띄어쓰기·줄바꿈만)은 기호와 이름으로
  function wsName(s){
    var nl = (s.match(/\n/g) || []).length, tb = (s.match(/\t/g) || []).length, sp = s.replace(/[\n\t]/g, '').length, r = [];
    if (nl) r.push('줄바꿈' + (nl > 1 ? ' ' + nl + '번' : ''));
    if (tb) r.push('탭' + (tb > 1 ? ' ' + tb + '개' : ''));     // 엑셀에서 복사한 표의 칸 나눔
    if (sp) r.push('띄어쓰기' + (sp > 1 ? ' ' + sp + '칸' : ''));
    return r.join('·');
  }
  function wsSym(s){ var t = s.replace(/\t/g, '⇥').replace(/[^\S\n]/g, '␣').replace(/\n/g, '↵'); return t.length > 6 ? t.slice(0, 5) + '…' : t; }
  // 바뀐 곳만 볼 때 아주 긴 문단은 바뀐 곳 앞뒤 40자만
  var CTX = 40, LONG = 200;
  function compress(parts){
    var total = 0; parts.forEach(function(p){ total += p.s ? p.s.length : 1; });
    if (total <= LONG) return parts;
    return parts.map(function(p, k){
      if (p.op !== 0 || !p.s) return p;
      var c = Array.from(p.s), first = k === 0, last = k === parts.length - 1;
      if (first && c.length > CTX) return { op: 0, s: '…' + c.slice(-CTX).join('') };
      if (last && c.length > CTX) return { op: 0, s: c.slice(0, CTX).join('') + '…' };
      if (!first && !last && c.length > CTX * 2 + 10) return { op: 0, s: c.slice(0, CTX).join('') + ' … ' + c.slice(-CTX).join('') };
      return p;
    });
  }
  function partText(p){
    if (p.ws != null) return p.op < 0 ? '[-' + wsName(p.ws) + '-]' : '[+' + wsName(p.ws) + '+]';
    if (!p.op) return p.s;
    return p.op < 0 ? '[-' + p.s + '-]' : '[+' + p.s + '+]';
  }
  function partHtml(p){
    var t = p.op < 0 ? 'del' : 'ins';
    if (p.ws != null) return '<' + t + ' class="td-ws" title="' + wsName(p.ws) + (p.op < 0 ? ' 지움' : ' 더함') + '">' + NDT.esc(wsSym(p.ws)) + '</' + t + '>';
    if (!p.op) return NDT.esc(p.s);
    return '<' + t + '>' + NDT.esc(p.s) + '</' + t + '>';
  }
  function lineLabel(ln){ return ln.hasB ? ln.nb + '줄' : '수정 전 ' + ln.na + '줄'; }
  function subText(r){
    if (r.unit === 'line') return '더한 줄 ' + NDT.won(r.add) + '개 · 지운 줄 ' + NDT.won(r.del) + '개';
    if (r.places && !r.add && !r.del) return '글자는 같고 띄어쓰기·줄바꿈만 달라요';   // 「더한 글자 0자 · 지운 글자 0자」로는 무엇이 바뀐 건지 몰라서
    return '더한 글자 ' + NDT.won(r.add) + '자 · 지운 글자 ' + NDT.won(r.del) + '자';
  }
  function buildHtml(r, only){
    var h = [], gap = 0, L = r.lines;
    function gapOut(){ if (gap){ h.push('<div class="td-gap">⋯ 같은 줄 ' + gap + '개 ⋯</div>'); gap = 0; } }
    if (only && !r.places) return '<p class="td-ph">바뀐 곳이 없어요.</p>';
    for (var k = 0; k < L.length; k++){
      var ln = L[k];
      if (only && !ln.chg){ gap++; continue; }
      if (only) gapOut();
      var parts = only && r.unit === 'word' ? compress(ln.parts) : ln.parts, cls = 'td-ln';
      if (r.unit === 'line' && ln.op) cls += ln.op < 0 ? ' td-d' : ' td-i';
      var no = only ? '<span class="td-no' + (ln.hasB ? '' : ' d') + '" title="' + (ln.hasB ? '수정 후 ' + ln.nb + '번째 줄' : '수정 전 ' + ln.na + '번째 줄 · 지운 줄') + '">' + (ln.hasB ? ln.nb : ln.na) + '</span>' : '';
      var mk = r.unit === 'line' ? '<span class="td-mk" aria-hidden="true">' + (ln.op < 0 ? '−' : ln.op > 0 ? '+' : '') + '</span>' : '';
      var body = parts.map(partHtml).join('');
      if (!body && r.unit === 'line' && ln.op) body = '<span class="td-empty">(빈 줄)</span>';
      h.push('<div class="' + cls + '">' + no + mk + '<span class="td-tx">' + body + '</span></div>');
    }
    if (only) gapOut();
    return h.join('');
  }
  function buildCopy(r, only){
    var L = ['[두 문서 달라진 곳] ' + (r.places ? '바뀐 곳 ' + NDT.won(r.places) + '군데 (' + subText(r) + ')' : '두 글이 똑같아요 (바뀐 곳 0군데)')];
    if (only && !r.places) return L[0];
    if (r.places) L.push(r.unit === 'line' ? '표시: + 더한 줄 / - 지운 줄' : '표시: [+더한 곳+] [-지운 곳-]');
    if (only) L.push('바뀐 줄만 모았어요 (같은 줄은 생략)');
    L.push('');
    var gap = 0;
    r.lines.forEach(function(ln){
      if (only && !ln.chg){ gap++; return; }
      if (only && gap){ L.push('⋯ 같은 줄 ' + gap + '개 생략'); gap = 0; }
      var parts = only && r.unit === 'word' ? compress(ln.parts) : ln.parts, body;
      if (r.unit === 'line') body = (ln.op < 0 ? '- ' : ln.op > 0 ? '+ ' : '  ') + parts.map(function(p){ return p.s || ''; }).join('');
      else body = parts.map(partText).join('');
      L.push(only ? lineLabel(ln) + ': ' + body : body);
    });
    if (only && gap) L.push('⋯ 같은 줄 ' + gap + '개 생략');
    return L.join('\n');
  }
  // ===== 차이 찾기 끝 =====

  var saved = store.get(null), st = { mode: 'word', only: false }, startA = SAMPLE.a, startB = SAMPLE.b;
  if (saved && typeof saved.a === 'string' && typeof saved.b === 'string'){
    startA = saved.a.slice(0, MAX); startB = saved.b.slice(0, MAX); st.mode = saved.mode === 'line' ? 'line' : 'word'; st.only = !!saved.only;
  }
  // dirty: 이 탭에서 글을 고쳤나(⇄·비우기 포함). 설정(단어/줄·바뀐 곳만)만 바꿀 때는 다른 탭이 저장한 글을 덮지 않음
  //   — 예전에 열어 둔 탭에서 「줄 단위」만 눌러도 새 탭에 붙여 넣은 계약서가 옛 글로 덮이던 문제
  var res = null, timer = 0, dirty = false;
  root.innerHTML =
    '<div class="td-in">' +
      '<label class="td-box"><span class="td-lab"><b>수정 전</b><span class="ndt-muted">원래 글</span><span class="td-n td-na ndt-muted"></span></span>' +
        '<textarea class="ndt-in td-ta td-a" spellcheck="false" autocomplete="off" placeholder="원래 글(수정 전)을 붙여 넣으세요" aria-label="수정 전 글"></textarea></label>' +
      '<label class="td-box"><span class="td-lab"><b>수정 후</b><span class="ndt-muted">고친 글</span><span class="td-n td-nb ndt-muted"></span></span>' +
        '<textarea class="ndt-in td-ta td-b" spellcheck="false" autocomplete="off" placeholder="고친 글(수정 후)을 붙여 넣으세요" aria-label="수정 후 글"></textarea></label>' +
    '</div>' +
    '<div class="ndt-row td-tools">' +
      '<button type="button" class="ndt-btn sm ghost td-swap">⇄ 두 글 바꾸기</button>' +
      '<button type="button" class="ndt-btn sm ghost td-clear">비우기</button>' +
      '<button type="button" class="ndt-btn sm ghost td-sample">예시로 되돌리기</button>' +
    '</div>' +
    '<div class="td-res">' +
      '<div class="td-sum"><p class="td-cnt" aria-live="polite"></p><p class="td-sub ndt-muted"></p></div>' +
      '<div class="td-opts">' +
        '<div class="td-seg" role="group" aria-label="비교 단위"><button type="button" class="td-sb" data-m="word">단어 단위</button><button type="button" class="td-sb" data-m="line">줄 단위</button></div>' +
        '<label class="td-only"><input type="checkbox" class="td-onlyc"> 바뀐 곳만 보기</label>' +
        '<button type="button" class="ndt-btn acc td-copy">결과 복사</button>' +
      '</div>' +
      '<p class="td-leg ndt-muted"></p>' +
      '<div class="td-out" tabindex="0" role="region" aria-label="비교 결과"></div>' +
    '</div>' +
    '<p class="ndt-muted td-note"></p>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.td-a'), tb = $('.td-b'), na = $('.td-na'), nb = $('.td-nb'), cnt = $('.td-cnt'), sub = $('.td-sub'), leg = $('.td-leg'), out = $('.td-out'),
      onlyC = $('.td-onlyc'), copyBtn = $('.td-copy'), note = $('.td-note'), seg = $('.td-seg'), resBox = $('.td-res');
  ta.value = startA; tb.value = startB; onlyC.checked = st.only; note.textContent = NOTE;

  function counts(){
    [[ta, na], [tb, nb]].forEach(function(p){
      var n = p[0].value.length;
      p[1].textContent = NDT.won(n) + '자' + (n > MAX ? ' · 3만 자 넘음' : '');
      p[1].classList.toggle('over', n > MAX);
    });
  }
  function paintSeg(){
    Array.prototype.forEach.call(seg.querySelectorAll('.td-sb'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-m') === st.mode ? 'true' : 'false'); });
  }
  function summary(){
    var r = res;
    copyBtn.disabled = !!(r.tooLong || r.empty);
    if (r.tooLong){
      cnt.textContent = '글이 너무 길어요';
      sub.textContent = '한 칸에 3만 자까지 비교해요 (지금 수정 전 ' + NDT.won(ta.value.length) + '자 · 수정 후 ' + NDT.won(tb.value.length) + '자). 장이나 절로 나눠 붙여 넣어 주세요.';
      leg.textContent = ''; return;
    }
    if (r.empty){
      cnt.textContent = '두 칸에 글을 넣어 주세요';
      sub.textContent = r.empty === 'both' ? '수정 전·후 글을 붙여 넣으면 바로 비교해요.' : (r.empty === 'a' ? '수정 전' : '수정 후') + ' 칸이 비어 있어요.';
      leg.textContent = ''; return;
    }
    cnt.textContent = r.places ? '바뀐 곳 ' + NDT.won(r.places) + '군데' : '두 글이 똑같아요';
    sub.textContent = r.places ? subText(r) + (r.late ? ' · 글이 많이 달라 일부는 문단째로 표시했어요' : '') : '바뀐 곳 0군데';
    leg.innerHTML = !r.places ? '' : r.unit === 'line'
      ? '<span class="td-lg i">+ 초록 줄</span> 더한 줄 · <span class="td-lg d">− 빨강 줄</span> 지운 줄'
      : '<ins>초록 밑줄</ins> 더한 곳 · <del>빨강 줄 그음</del> 지운 곳' + (r.ws ? ' · ␣ 띄어쓰기 · ↵ 줄바꿈' + (r.tab ? ' · ⇥ 탭(표의 칸 나눔)' : '') : '');
  }
  function render(){
    var r = res;
    if (!r || r.tooLong || r.empty){ out.innerHTML = '<p class="td-ph">' + (r && r.tooLong ? '글을 줄이면 여기에 결과가 나와요.' : '비교 결과가 여기에 나와요.') + '</p>'; return; }
    out.innerHTML = buildHtml(r, st.only);
  }
  function setNote(t, warn){ note.textContent = t; note.classList.toggle('td-warn', !!warn); }
  function save(){
    if (ta.value.length > MAX || tb.value.length > MAX){ setNote('글이 길어 이번 내용은 저장하지 않았어요 · 한 칸에 3만 자까지 저장·비교해요.', true); return; }
    var a = ta.value, b = tb.value;
    if (!dirty){ var cur = store.get(null); if (cur && typeof cur.a === 'string' && typeof cur.b === 'string'){ a = cur.a; b = cur.b; } }
    var ok = store.set({ a: a, b: b, mode: st.mode, only: st.only });
    if (ok) dirty = false;
    if (ok) setNote(a === ta.value && b === tb.value ? NOTE : OTHER); else setNote('⚠ 이 브라우저에 저장하지 못했어요(저장이 막혔거나 꽉 찼어요) · 비교는 되지만 창을 닫으면 글이 사라질 수 있어요.', true);
  }
  function run(noSave){
    clearTimeout(timer); timer = 0; root.classList.remove('td-busy'); counts();
    var fb = resBox.querySelector('textarea.ndt-fb'); if (fb) fb.hidden = true;   // 복사가 막혀 펼친 글상자는 결과가 바뀌면 닫음(옛 결과를 복사하지 않게)
    var ra = ta.value, rb = tb.value, a = norm(ra), b = norm(rb), t0 = Date.now();
    if (ra.length > MAX || rb.length > MAX) res = { tooLong: true };
    else if (!a || !b) res = { empty: !a && !b ? 'both' : !a ? 'a' : 'b' };
    else res = compare(a, b, st.mode, t0 + BUDGET);
    res.ms = Date.now() - t0;
    summary(); render();
    if (!noSave) save();
  }
  function schedule(){
    dirty = true; counts(); clearTimeout(timer);
    var big = ta.value.length + tb.value.length > BIG;
    if (big){ root.classList.add('td-busy'); cnt.textContent = '비교하는 중…'; }
    timer = setTimeout(function(){ run(); }, big ? 450 : 160);
  }

  ta.addEventListener('input', schedule);
  tb.addEventListener('input', schedule);
  seg.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.td-sb') : null; if (!b) return;
    var m = b.getAttribute('data-m'); if (m === st.mode) return;
    st.mode = m; paintSeg(); run();
  });
  onlyC.addEventListener('change', function(){ st.only = onlyC.checked; render(); save(); });
  copyBtn.addEventListener('click', function(){
    if (timer) run();
    if (!res || res.tooLong || res.empty) return;
    NDT.copy(buildCopy(res, st.only), { btn: copyBtn, okText: '복사됨', fallbackParent: resBox });
  });
  $('.td-swap').addEventListener('click', function(){ var t = ta.value; ta.value = tb.value; tb.value = t; dirty = true; run(); });
  $('.td-clear').addEventListener('click', function(){ var b = this; NDT.confirm2(b, '한 번 더 누르면 비워요', function(){ ta.value = ''; tb.value = ''; dirty = true; run(); ta.focus(); }); });
  $('.td-sample').addEventListener('click', function(){
    var b = this;
    NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){
      ta.value = SAMPLE.a; tb.value = SAMPLE.b; st.mode = 'word'; st.only = false; onlyC.checked = false;
      paintSeg(); store.clear(); dirty = false; run(true); setNote(NOTE);
    });
  });

  // 같은 도구를 다른 탭에도 열어 두었을 때: 다른 탭이 다른 글을 저장하면 알려 줌(이 탭 글은 그대로 — 탭마다 다른 문서를 비교할 수도 있어서)
  store.onChange(function(v){
    if (v && v.a === ta.value && v.b === tb.value) return;
    setNote(v ? OTHER : '다른 탭에서 예시로 되돌렸어요 · 이 탭의 글은 그대로예요(여기서 글을 고치면 이 탭 글로 저장돼요).');
  });

  paintSeg(); counts();
  if (ta.value.length + tb.value.length > BIG){
    root.classList.add('td-busy'); cnt.textContent = '비교하는 중…'; out.innerHTML = '<p class="td-ph">비교하는 중…</p>';
    setTimeout(function(){ run(true); }, 30);
  } else run(true);
});
