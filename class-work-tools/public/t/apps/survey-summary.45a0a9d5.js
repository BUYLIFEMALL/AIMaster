/* 설문 결과 집계판 — 실제로 쓰는 최소 기능판
   응답 시트 붙여넣기(첫 줄 = 문항) · 문항 종류 자동 구분(점수 · 객관식 · 여러 개 고르기 · 주관식) · 타임스탬프·이메일·이름 칸은 집계에서 뺌
   응답 수·비율 막대(HTML/CSS) · 1~5점(「매우 그렇다」 같은 말 응답 포함) 평균 · 주관식은 같은 답끼리 묶어 모아 보기 · 인쇄 · 요약 복사 · 넣은 응답은 내 브라우저에 저장 */
NDT.register('survey-summary', function(root, NDT){
  var store = NDT.store('survey-summary');
  var MAXR = 5000, MAXC = 60, OPEN_SHOW = 200, BIG = 30000;
  // 예시 응답 — 가상의 교육·응답(실존 회사·인물 아님). 숫자 점수 · 말로 된 5단계 · 객관식 · 여러 개 고르기 · 주관식이 섞인 12명분
  //   타임스탬프 날짜는 고정하지 않고 「어제」(여는 날 기준 · 예시로 되돌리기도 그날 기준) — 시각만 아래 표에
  var SAMPLE_TITLE = '신입사원 엑셀 실무 교육 만족도';
  var SAMPLE_ROWS = [
    ['타임스탬프', '소속', '교육 내용에 전반적으로 만족하시나요?', '강사의 설명은 이해하기 쉬웠나요?', '가장 도움이 된 시간은?', '다음에 듣고 싶은 주제를 모두 골라 주세요', '좋았던 점', '아쉬운 점이나 바라는 점'],
    ['오후 4:51:12', '영업팀', '5', '매우 그렇다', '실습', '엑셀 자동화, AI 활용', '실습이 많아서 바로 써먹을 수 있었어요', '시간이 조금 짧았어요'],
    ['오후 4:52:03', '인사팀', '4', '그렇다', '사례 발표', '보고서 쓰기', '다른 팀 사례를 들을 수 있어 좋았어요', '없음'],
    ['오후 4:52:40', '교육팀', '5', '매우 그렇다', '실습', 'AI 활용, 발표 기술', '실습이 많아서 바로 써먹을 수 있었어요', '자료를 미리 받고 싶어요'],
    ['오후 4:53:15', '영업팀', '3', '보통이다', '이론 설명', '엑셀 자동화', '함수 원리를 알게 됐어요', '진도가 빨랐어요'],
    ['오후 4:53:58', '총무팀', '4', '그렇다', '실습', '엑셀 자동화, 보고서 쓰기', '단축키 팁이 유용했어요', '없음'],
    ['오후 4:54:31', '인사팀', '5', '매우 그렇다', '질의응답', 'AI 활용', '질문에 바로 답해 주셔서 좋았어요', ''],
    ['오후 4:55:09', '영업팀', '4', '그렇다', '실습', '엑셀 자동화, AI 활용', '예제가 실무와 비슷했어요', '쉬는 시간이 더 있으면 좋겠어요'],
    ['오후 4:55:47', '교육팀', '2', '그렇지 않다', '이론 설명', '발표 기술', '', '수준이 저에게는 너무 쉬웠어요'],
    ['오후 4:56:20', '총무팀', '5', '매우 그렇다', '실습', '엑셀 자동화', '실습이 많아서 바로 써먹을 수 있었어요', '없음'],
    ['오후 4:57:02', '영업팀', '4', '그렇다', '사례 발표', '보고서 쓰기, AI 활용', '강사님 설명이 친절했어요', '자료를 미리 받고 싶어요'],
    ['오후 4:57:44', '인사팀', '4', '보통이다', '실습', 'AI 활용', '바로 업무에 쓸 수 있는 내용이었어요', '시간이 조금 짧았어요'],
    ['오후 4:58:30', '교육팀', '5', '매우 그렇다', '질의응답', '엑셀 자동화, 발표 기술, AI 활용', '분위기가 편안했어요', '없음']
  ];
  var SAMPLE_HEAD = SAMPLE_ROWS[0].join('\t');
  function sampleText(){
    var d = new Date(NDT.now() - 86400000), day = d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + ' ';
    return SAMPLE_ROWS.map(function(r, i){ return (i ? [day + r[0]].concat(r.slice(1)) : r).join('\t'); }).join('\n');
  }
  var TYPE = { scale: '점수', choice: '객관식', multi: '여러 개 고르기', open: '주관식', empty: '응답 없음' };
  // 집계에서 빼는 칸(띄어쓰기 뺀 문항 제목으로 판단)
  var SKIP_TIME = /^(타임스탬프|timestamp|제출시각|제출일시|제출시간|응답시각|응답일시|응답시간|작성일시)$/i;
  var SKIP_PII = /^(이메일|e-?mail|메일주소|이름|성명|성함|연락처|전화|휴대폰|핸드폰|사번|학번|주소)/i;
  var SKIP_PII2 = /(이메일|e-?mail|연락처|전화번호|휴대폰|핸드폰|성함|성명)/i;
  // 칸 제목 전체가 사람을 가리키는 말이면(「참가자」「응답자명」「작성자 이름」「닉네임」「생년월일(선택)」…) 이름 칸 — 「참가자 만족도는?」 같은 문항은 그대로
  var SKIP_PII3 = /^((참가자|참석자|응답자|작성자|신청자|제출자|수강생|교육생|학생|직원|회원|고객|담당자|본인)(명|이름|성명|성함)?|닉네임|별명|아이디|id|카카오톡아이디|카톡아이디|생년월일|생일|주민등록번호|주민번호|계좌번호|계좌)(\(.*\))?$/i;
  // 의견을 묻는 문항 제목 → 주관식
  var OPEN_HINT = /(의견|건의|바라는|바랍니다|자유롭게|적어|써주|이유|좋았던|아쉬운|아쉬웠던|개선|제안|하고싶은말|소감|느낀점|기타)/;
  // 말로 된 5단계 — [5점, 4점, 3점, 2점, 1점], 맨 앞이 화면에 보일 이름, '|' 뒤는 같은 뜻의 다른 표기
  var LIK = [
    ['매우 만족|매우만족함|매우만족합니다|아주만족', '만족|만족함|만족합니다|대체로만족', '보통|보통이다|보통임|보통입니다|보통이에요', '불만족|불만족함|불만족합니다|대체로불만족|만족하지않음', '매우 불만족|매우불만족함|매우불만족합니다|전혀만족하지않음'],
    ['매우 그렇다|매우그렇습니다|매우그러함|매우그래요', '그렇다|그렇습니다|그러함|그래요|대체로그렇다', '보통이다|보통|보통입니다|보통임|그저그렇다', '그렇지 않다|그렇지않습니다|그렇지않음|대체로그렇지않다', '전혀 그렇지 않다|전혀그렇지않습니다|전혀그렇지않음|전혀아니다'],
    ['매우 좋음|매우좋다|아주좋음|아주좋다|매우좋았다|매우좋았음', '좋음|좋다|좋았다|좋았음|좋아요', '보통|보통이다|보통임', '나쁨|나쁘다|나빴다', '매우 나쁨|매우나쁘다|아주나쁨|아주나쁘다'],
    ['매우 동의|매우동의함|매우동의한다|적극동의', '동의|동의함|동의한다|대체로동의', '보통|보통이다|중립', '동의하지 않음|동의하지않는다|비동의|동의안함', '전혀 동의하지 않음|전혀동의하지않는다|전혀동의안함'],
    ['매우 도움됨|매우도움이됨|매우도움이되었다|매우도움이됐다|매우유익함|매우유익했다', '도움됨|도움이됨|도움이되었다|도움이됐다|유익함|유익했다', '보통|보통이다', '도움 안 됨|도움이안됨|도움이되지않았다|유익하지않음', '전혀 도움 안 됨|전혀도움이안됨|전혀도움이되지않았다|전혀유익하지않음'],
    ['매우 우수|매우우수함', '우수|우수함', '보통|보통이다', '미흡|미흡함', '매우 미흡|매우미흡함'],
    ['매우 적절|매우적절함|매우적절했다', '적절|적절함|적절했다', '보통|보통이다', '부적절|부적절함|적절하지않음', '매우 부적절|매우부적절함|전혀적절하지않음']
  ];
  var LK = Object.create(null);
  LIK.forEach(function(fam, f){ fam.forEach(function(g, i){ g.split('|').forEach(function(w){ w = w.replace(/\s+/g, ''); (LK[w] || (LK[w] = [])).push([f, 5 - i]); }); }); });

  // 주관식의 「없음」 같은 답(의견 없음) — 맨 위 「가장 많은 의견」을 차지하지 않게 한 줄로 모아 맨 아래에
  var NONE = /^(특별히|특별한|딱히|별로|별다른|아직|현재|지금은|지금|그런거|그런것)?(의견|건의|건의사항|사항|내용|불만|불만사항|불편|불편사항|아쉬운점|바라는점|개선점|개선사항|할말|하고싶은말)?(이|은|는|도)?(없음|없습니다|없어요|없다|없슴|없음니다|없네요|없어용|없음요)$/;
  function isNone(t){
    var k = String(t).replace(/\s+/g, '');
    if (/^[.\-—–_~…·xX×]+$/.test(k)) return true;                 // 「-」「.」「x」만 적은 답
    k = k.replace(/[.!~?…]+$/, '');
    return NONE.test(k) || /^(무|해당없음|해당사항없음|n\/?a|none|no|nothing)$/i.test(k);
  }

  function sample(){ return { title: SAMPLE_TITLE, text: sampleText() }; }
  function load(){ return fromSaved(store.get(null)); }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || typeof s.text !== 'string') return sample();
    return { title: String(s.title == null ? '' : s.title).slice(0, 60), text: s.text };
  }
  var st = load(), R = null, saveOk = true, tmr = 0;
  function save(){ saveOk = store.set(st); paintNote(); }

  // ── 계산 ──
  function n(x){ return NDT.won(x); }
  function pct(c, t){ return t ? Math.round(c / t * 100) : 0; }
  function fa(x){ return (Math.round(x * 100) / 100).toFixed(2); }
  function todayKo(){ var d = new Date(NDT.now()); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function num(a){ var m = /^(\d{1,2})\s*점?$/.exec(String(a).trim()); return m ? +m[1] : null; }
  function likKey(a){ return String(a).replace(/[①-⑩]/g, '').replace(/\s+/g, '').replace(/^\(?\d+[).:]?/, '').replace(/\(?\d+점?\)?$/, '').replace(/[()（）\[\]「」.!~]/g, ''); }
  function cleanLabel(t){ var x = t.replace(/^[①-⑩]\s*/, '').replace(/^\(?\d+\s*[).:]?\s*/, '').replace(/\s*\(?\d+\s*점?\)?$/, '').replace(/^\((.*)\)$/, '$1').trim(); return x || t; }
  function group(ans){
    var m = Object.create(null), out = [];
    ans.forEach(function(a){
      var t = a.replace(/\s+/g, ' ').trim(), k = t.replace(/\s+/g, '').replace(/[.!~?]+$/, '').toLowerCase();
      if (!m[k]){ m[k] = { t: t, c: 0, i: out.length }; out.push(m[k]); }
      m[k].c++;
    });
    return out.sort(function(x, y){ return y.c - x.c || x.i - y.i; });
  }
  function markTop(bars){ var mx = 0; bars.forEach(function(b){ if (b.c > mx) mx = b.c; }); bars.forEach(function(b){ b.top = mx > 0 && b.c === mx; }); return bars; }
  function grade(v, lo, hi){ return 'ss-g' + (Math.round((v - lo) / (hi - lo) * 4) + 1); }
  function scale(scores, lo, hi, labels){
    var cnt = {}, sum = 0;
    scores.forEach(function(s){ cnt[s] = (cnt[s] || 0) + 1; sum += s; });
    var bars = [];
    for (var v = hi; v >= lo; v--) bars.push({ label: labels ? labels[v] : v + '점', tag: labels ? v + '점' : '', c: cnt[v] || 0, g: grade(v, lo, hi) });
    return { type: 'scale', lo: lo, hi: hi, avg: sum / scores.length, bars: bars, words: !!labels };
  }
  function likert(ans, hits){
    var vote = [], by = Object.create(null), scores = [];
    hits.forEach(function(h, i){
      var s = h[0][1], seen = Object.create(null), t = cleanLabel(ans[i].replace(/\s+/g, ' ').trim());
      scores.push(s);
      h.forEach(function(fs){ if (!seen[fs[0]]){ seen[fs[0]] = 1; vote[fs[0]] = (vote[fs[0]] || 0) + 1; } });
      by[s] = by[s] || Object.create(null); by[s][t] = (by[s][t] || 0) + 1;
    });
    var fam = 0, best = -1, labels = {};
    for (var f = 0; f < LIK.length; f++) if ((vote[f] || 0) > best){ best = vote[f] || 0; fam = f; }
    for (var v = 1; v <= 5; v++){
      var top = '', tc = 0;
      if (by[v]) Object.keys(by[v]).forEach(function(t){ if (by[v][t] > tc){ tc = by[v][t]; top = t; } });
      labels[v] = top || LIK[fam][5 - v].split('|')[0];
    }
    return scale(scores, 1, 5, labels);
  }
  // 구글 설문 체크박스 문항은 「A, B」처럼 쉼표로 이어 붙어 나옴 → 보기마다 나눠 셈
  function multi(ans){
    var withComma = 0, parts = 0, cnt = Object.create(null), order = [];
    ans.forEach(function(a){
      if (a.indexOf(',') >= 0) withComma++;
      var seen = Object.create(null);
      a.split(/\s*,\s*/).forEach(function(p){
        p = p.replace(/\s+/g, ' ').trim(); if (!p || seen[p]) return; seen[p] = 1; parts++;
        if (!cnt[p]){ cnt[p] = 0; order.push(p); } cnt[p]++;
      });
    });
    if (withComma < Math.max(2, Math.ceil(ans.length * 0.2)) || order.length > 20 || order.length > parts * 0.5) return null;
    return { type: 'multi', bars: markTop(order.map(function(t, i){ return { label: t, c: cnt[t], i: i }; }).sort(function(x, y){ return y.c - x.c || x.i - y.i; })) };
  }
  function classify(title, ans){
    var hk = title.replace(/\s+/g, '');
    if (SKIP_TIME.test(hk)) return { type: 'skip', why: '시각 기록' };
    if (SKIP_PII.test(hk) || SKIP_PII2.test(hk) || SKIP_PII3.test(hk)) return { type: 'skip', why: '개인정보' };
    var cnt = ans.length;
    if (!cnt) return { type: 'empty' };
    // ① 숫자 점수(0~10점)
    var nums = ans.map(num);
    if (nums.every(function(x){ return x !== null; })){
      var mn = Math.min.apply(null, nums), mx = Math.max.apply(null, nums);
      var hi = mx <= 5 ? 5 : mx <= 7 ? 7 : 10, zero = hi === 10 && /(^|\D)0\s*[~\-–]\s*10/.test(title);   // 「추천 의향(0~10)」은 아무도 0점을 안 골라도 0점 막대까지
      if (mn >= 0 && mx <= 10) return scale(nums, mn >= 1 && !zero ? 1 : 0, hi, null);
    }
    // ② 말로 된 5단계(매우 그렇다 ~ 전혀 그렇지 않다 등) → 5~1점
    var hits = ans.map(function(a){ return LK[likKey(a)] || null; });
    if (hits.every(Boolean)) return likert(ans, hits);
    var groups = group(ans), d = groups.length, avgLen = ans.reduce(function(s, a){ return s + a.length; }, 0) / cnt;
    function isSentence(g){ return /(요|니다|[.!?])$/.test(g.t); }                                    // 「…요」「…니다」로 끝나는 문장형 답
    var sentence = groups.filter(isSentence).length / d;
    // ③ 의견을 묻는 문항(좋았던 점·건의 등) → 주관식 — 단, 짧은 보기가 확실히 되풀이되면(예: 「가장 좋았던 시간은?」) 객관식
    //    (「없음」 같은 답은 빼고 판단 — 「기타 의견」에 「없음」만 많아 객관식 막대로 잘못 나오지 않게)
    if (OPEN_HINT.test(hk)){
      var rg = groups.filter(function(g){ return !isNone(g.t); }), rc = 0, rl = 0;
      rg.forEach(function(g){ rc += g.c; rl += g.t.length * g.c; });
      var strong = rg.length > 0 && rg.length <= 12 && rg.length <= rc * 0.5 && rl / rc <= 15 && rg.filter(isSentence).length / rg.length < 0.5;
      if (!strong) return openQ(groups);
    }
    // ④ 여러 개 고르기
    var m = multi(ans); if (m) return m;
    // ⑤ 객관식(짧은 답이 되풀이됨) · ⑥ 나머지는 주관식
    if (avgLen <= 25 && sentence < 0.5 && ((d <= 12 && d <= cnt * 0.7) || (d <= 6 && cnt < 10)))
      return { type: 'choice', bars: markTop(groups.map(function(g){ return { label: g.t, c: g.c }; })) };
    return openQ(groups);
  }
  // 주관식: 「없음」 같은 답은 목록에서 빼 한 줄(none)로
  function openQ(groups){
    var list = [], none = null;
    groups.forEach(function(g){
      if (!isNone(g.t)){ list.push(g); return; }
      none = none || { c: 0, words: [] }; none.c += g.c; if (none.words.length < 6) none.words.push(g.t);
    });
    return { type: 'open', list: list, none: none };
  }
  function analyze(text){
    var all = NDT.parseTable(text);
    if (!all.length) return { none: true, resp: 0, qs: [], skipped: [] };
    var head = all[0], rows = all.slice(1), cut = Math.max(0, rows.length - MAXR);
    if (cut) rows = rows.slice(0, MAXR);
    var cols = head.length; rows.forEach(function(r){ if (r.length > cols) cols = r.length; });
    var colCut = Math.max(0, cols - MAXC); cols = Math.min(cols, MAXC);
    var qs = [], skipped = [], no = 0;
    for (var j = 0; j < cols; j++){
      var raw = String(head[j] == null ? '' : head[j]).replace(/\s+/g, ' ').trim(), ans = [];
      rows.forEach(function(r){ var v = r[j] == null ? '' : String(r[j]).trim(); if (v) ans.push(v); });
      if (!raw && !ans.length) continue;                                  // 제목도 답도 없는 빈 칸
      var title = raw || '(제목 없는 칸 ' + (j + 1) + ')', q = classify(title, ans);
      if (q.type === 'skip'){ skipped.push(title + '(' + q.why + ')'); continue; }
      q.no = ++no; q.title = title; q.n = ans.length; q.blank = rows.length - ans.length;
      qs.push(q);
    }
    var sc = qs.filter(function(q){ return q.type === 'scale'; }), overall = null;
    if (sc.length >= 2 && sc.every(function(q){ return q.hi === sc[0].hi && q.lo === sc[0].lo; }))
      overall = { avg: sc.reduce(function(s, q){ return s + q.avg; }, 0) / sc.length, hi: sc[0].hi };
    return { none: false, resp: rows.length, qs: qs, skipped: skipped, cut: cut, colCut: colCut, overall: overall };
  }

  // ── 글자 ──
  function title(){ return String(st.title || '').trim() || '설문 결과'; }
  function typeCounts(){
    var c = {}; R.qs.forEach(function(q){ c[q.type] = (c[q.type] || 0) + 1; });
    return ['scale', 'choice', 'multi', 'open', 'empty'].filter(function(t){ return c[t]; }).map(function(t){ return TYPE[t] + ' ' + c[t]; }).join(' · ');
  }
  function metaText(q){
    var b = q.blank ? ' · 빈칸 ' + n(q.blank) : '';
    if (q.type === 'scale') return '응답 ' + n(q.n) + '명' + b + ' · 평균 ' + fa(q.avg) + '점(' + q.hi + '점 만점)' + (q.words ? ' · 말 응답을 5~1점으로 바꿔 계산' : '');
    if (q.type === 'choice'){ var t = q.bars[0]; return '응답 ' + n(q.n) + '명' + b + ' · 가장 많은 답 「' + t.label + '」 ' + pct(t.c, q.n) + '%'; }
    if (q.type === 'multi') return '응답 ' + n(q.n) + '명' + b + ' · 한 사람이 여러 개 골라 합이 100%를 넘을 수 있어요';
    if (q.type === 'open') return '답 ' + n(q.n) + '개' + b + (q.list.some(function(g){ return g.c > 1; }) ? ' · 같은 답은 묶었어요' : '') +
      (q.none ? ' · 「없음」 같은 답 ' + n(q.none.c) + '개는 맨 아래' : '');
    return '아직 답이 없어요';
  }
  function summaryText(){
    var L = ['[설문 결과 요약] ' + title(), '응답 ' + n(R.resp) + '명 · 문항 ' + R.qs.length + '개 · ' + todayKo() + ' 집계'];
    if (R.overall) L.push('점수 문항 전체 평균 ' + fa(R.overall.avg) + '점(' + R.overall.hi + '점 만점)');
    R.qs.forEach(function(q){
      L.push('', q.no + '. ' + q.title + ' — ' + TYPE[q.type] + ' · ' + metaText(q));
      if (q.bars) L.push('   ' + q.bars.map(function(b){ return b.label + (b.tag ? '(' + b.tag + ')' : '') + ' ' + n(b.c) + '명(' + pct(b.c, q.n) + '%)'; }).join(' · '));
      if (q.list) q.list.forEach(function(g){ L.push('   - ' + g.t + (g.c > 1 ? ' (' + n(g.c) + '명)' : '')); });
      if (q.none) L.push('   - (의견 없음 ' + n(q.none.c) + '명: ' + q.none.words.join(', ') + ')');
    });
    if (R.skipped.length) L.push('', '집계에서 뺀 칸: ' + R.skipped.join(', '));
    return L.join('\n');
  }

  // ── 화면 ──
  root.innerHTML =
    '<div class="ss-in ndt-noprint">' +
      '<label class="ss-tr"><span class="ndt-k">설문 이름</span><input class="ndt-in ss-title" maxlength="60" placeholder="예: 10월 신입사원 교육 만족도"></label>' +
      '<div class="ss-ph"><p class="ss-help">구글 설문 응답 시트에서 전체 선택(Ctrl+A) → 복사(Ctrl+C) → 아래 칸에 붙여넣기(Ctrl+V). <b>첫 줄은 문항</b>이에요.</p>' +
        '<button type="button" class="ndt-btn sm ghost ss-clear" aria-label="붙여 넣은 응답 비우기">비우기</button></div>' +
      '<textarea class="ndt-in ss-text" wrap="off" rows="6" spellcheck="false" autocomplete="off" aria-label="설문 응답 붙여넣기(첫 줄은 문항)" placeholder="여기에 응답 시트를 붙여 넣기&#10;첫 줄 = 문항, 둘째 줄부터 = 응답"></textarea>' +
    '</div>' +
    '<div class="ss-out">' +
      '<div class="ss-head"><p class="ss-ttl"></p><p class="ss-stat" aria-live="polite"></p><p class="ss-skip"></p><p class="ss-date"></p></div>' +
      '<div class="ss-qs"></div>' +
    '</div>' +
    '<div class="ndt-row ss-btns ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ss-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn ss-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost ss-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ss-note ndt-noprint"></p><div class="ss-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.ss-text'), ti = $('.ss-title');

  function barsHtml(q){
    return '<ul class="ss-bars">' + q.bars.map(function(b){
      var w = q.n ? Math.min(100, b.c / q.n * 100) : 0;
      return '<li' + (b.top ? ' class="ss-best"' : '') + '><div class="ss-bl"><span class="ss-lab">' + NDT.esc(b.label) + (b.tag ? ' <small>' + b.tag + '</small>' : '') + '</span>' +
        '<span class="ss-val">' + n(b.c) + '명 · ' + pct(b.c, q.n) + '%</span></div>' +
        '<div class="ss-track" aria-hidden="true"><span class="ss-fill' + (b.g ? ' ' + b.g : '') + '" style="width:' + w.toFixed(1) + '%"></span></div></li>';
    }).join('') + '</ul>';
  }
  function qHtml(q){
    var h = '<section class="ss-q" aria-label="' + NDT.esc(q.no + '번 문항 · ' + (q.title.length > 40 ? q.title.slice(0, 40) + '…' : q.title)) + '"><div class="ss-qh"><span class="ss-no">' + q.no + '</span><p class="ss-qt">' + NDT.esc(q.title) + '</p>';
    if (q.type === 'scale') h += '<p class="ss-avg"><b>' + fa(q.avg) + '</b><small>평균 / ' + q.hi + '점</small></p>';
    h += '</div><p class="ss-meta"><span class="ss-type ss-t-' + q.type + '">' + TYPE[q.type] + '</span><span>' + NDT.esc(metaText(q)) + '</span></p>';
    if (q.bars) h += barsHtml(q);
    else if (q.list){
      h += '<ul class="ss-open" aria-label="' + NDT.esc(q.no + '번 「' + q.title.slice(0, 40) + '」 답 목록') + '">' + q.list.slice(0, OPEN_SHOW).map(function(g){ return '<li>' + NDT.esc(g.t) + (g.c > 1 ? '<b class="ss-x">' + n(g.c) + '명</b>' : '') + '</li>'; }).join('') +
        (q.none ? '<li class="ss-nonel">의견 없음<b class="ss-x">' + n(q.none.c) + '명</b>' + (q.none.words.join('') === '없음' ? '' : '<small>' + q.none.words.map(function(w){ return '「' + NDT.esc(w) + '」'; }).join(' ') + '</small>') + '</li>' : '') + '</ul>';
      if (q.list.length > OPEN_SHOW) h += '<p class="ndt-muted ss-more">그 밖의 답 ' + n(q.list.length - OPEN_SHOW) + '가지는 「요약 복사」에 모두 들어가요.</p>';
    }
    return h + '</section>';
  }
  function paintTitle(){ $('.ss-ttl').textContent = title(); }
  function paintNote(){
    var n = $('.ss-note');
    n.textContent = saveOk ? '넣은 응답은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.'
      : st.text.length > 1000000 ? '응답이 너무 많아 이 브라우저에 저장하지 못했어요. 집계는 그대로 돼요 — 창을 닫기 전에 인쇄하거나 요약을 복사해 두세요.'
      : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 집계는 그대로 돼요 — 창을 닫기 전에 인쇄하거나 요약을 복사해 두세요.';
    n.classList.toggle('ss-warn', !saveOk);
  }
  function paint(){
    R = analyze(st.text);
    paintTitle();
    var stat = $('.ss-stat'), skip = $('.ss-skip'), qs = $('.ss-qs');
    $('.ss-date').textContent = todayKo() + ' 집계 · 응답 ' + n(R.resp) + '명';
    if (R.none){
      stat.textContent = '응답을 붙여 넣으면 문항마다 결과가 여기 나와요.';
      skip.hidden = true; qs.innerHTML = '<p class="ss-none">구글 설문 응답 시트(또는 엑셀 표)를 복사해 위 칸에 붙여 넣으세요. 첫 줄은 문항이어야 해요.</p>';
    } else {
      stat.innerHTML = '응답 <b>' + n(R.resp) + '</b>명 · 문항 <b>' + R.qs.length + '</b>개' + (R.qs.length ? ' (' + NDT.esc(typeCounts()) + ')' : '') +
        (R.overall ? ' · 점수 문항 전체 평균 <b>' + fa(R.overall.avg) + '</b>점(' + R.overall.hi + '점 만점)' : '');
      var notes = [];
      if (R.skipped.length) notes.push('집계에서 뺀 칸: ' + R.skipped.join(', '));
      if (R.cut) notes.push('앞의 ' + n(MAXR) + '명만 집계했어요');
      if (R.colCut) notes.push('앞의 ' + MAXC + '칸만 집계했어요');
      skip.hidden = !notes.length; skip.textContent = notes.join(' · ');
      qs.innerHTML = !R.resp ? '<p class="ss-none">첫 줄(문항)만 있어요. 둘째 줄부터 응답을 붙여 넣으세요.</p>' : R.qs.length ? R.qs.map(qHtml).join('') : '<p class="ss-none">집계할 문항이 없어요.</p>';
    }
    var none = R.none || !R.resp || !R.qs.length;
    $('.ss-copy').disabled = none; $('.ss-print').disabled = none;
  }
  function fillInputs(){ ti.value = st.title; ta.value = st.text; }

  // ── 이벤트 ──
  ti.addEventListener('input', function(){ st.title = ti.value.slice(0, 60); paintTitle(); save(); });
  function firstLine(t){ return String(t || '').replace(/\r\n?/g, '\n').split('\n')[0].trim(); }
  ta.addEventListener('input', function(){
    st.text = ta.value; clearTimeout(tmr);
    // 예시 제목이 남은 채 내 설문(문항 줄이 다름)을 붙이면 제목을 비움 — 인쇄 보고서에 예시 제목이 찍히지 않게
    if (st.title === SAMPLE_TITLE && st.text.trim() && firstLine(st.text) !== SAMPLE_HEAD){ st.title = ''; ti.value = ''; }
    if (st.text.length > BIG) tmr = setTimeout(function(){ paint(); save(); }, 250);   // 아주 큰 표는 입력이 멈춘 뒤 한 번에
    else { paint(); save(); }
  });
  $('.ss-clear').addEventListener('click', function(){
    if (!st.text){ ta.focus(); return; }
    NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ clearTimeout(tmr); st.text = ''; ta.value = ''; paint(); save(); ta.focus(); });
  });
  $('.ss-copy').addEventListener('click', function(){ NDT.copy(summaryText(), { btn: this, fallbackParent: $('.ss-fbw') }); });
  $('.ss-print').addEventListener('click', function(){ NDT.print(root, title()); });   // 제목 = 인쇄본 머리 제목 + 「PDF로 저장」 파일 이름
  $('.ss-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){ clearTimeout(tmr); st = sample(); store.clear(); saveOk = true; fillInputs(); paint(); paintNote(); });
  });
  // 같은 도구를 다른 창(탭)에서 고치면 이 창도 그 응답으로 — 열어 둔 옛 창이 새 응답을 덮어쓰지 않게
  store.onChange(function(v){ clearTimeout(tmr); st = fromSaved(v); saveOk = true; fillInputs(); paint(); paintNote(); });

  fillInputs(); paint(); paintNote();
});
