/* 보내기 전 점검표 — 실제로 쓰는 최소 기능판 (R1)
   · 보낼 글(메일·공문·견적 안내 본문) 붙여넣기 → 「자동으로 찾은 것」 다섯 가지
     ① 날짜·요일 — 「10월 9일(수)」「10. 9.(수)」「2026-10-09(금)」「10/9 수요일」 + 「~10일(금)」(앞 날짜의 달)
        실제 요일 계산(연도가 없으면 기준 연도 — 기본 올해, 고를 수 있음) · 틀린 곳은 「실제는 목요일」 · 없는 날짜(2월 30일)
     ② 아직 안 채운 자리표시 — ○○·OOO·XX·ㅇㅇ·[ ]·( )·(날짜)·(이름)·{{…}}·___·TBD
     ③ 「첨부」「붙임」「별첨」「동봉」 → 점검표 맨 위에 「파일을 실제로 붙였나요?」 + 글에 적힌 파일 이름
     ④ 금액·숫자 — 1,500,000원 · 150만 원 · 1억 2천만 원 · ₩1,500,000 · 일백오십만원(한글) → 같은 금액끼리 한 줄로 묶어 나란히,
        숫자와 한글 금액이 붙어 있으면(「금 1,500,000원(일백오십만원)」) 서로 같은지 확인 — 한글을 못 읽으면 「직접 확인」(틀렸다고 하지 않음)
        자리만 바뀐 듯한 금액(1,650,000 ↔ 1,560,000)은 「직접 확인」 · 그 밖의 숫자(4장·20명·15%)는 따로
     ⑤ 부른 이름 — 「민지님」「서연 과장님」
   · 점검표 — 기본 7항목 + 찾은 문제는 「자동」 항목으로 맨 위(글이 바뀌어 찾은 내용이 달라지면 그 체크는 풀림)
     내 항목 더하기·지우기(되돌리기)·순서(▲▼) · 다 체크하면 「보내도 좋아요」 초록 표시
   · 글·점검표·체크·기준 연도는 이 브라우저에만 저장(다른 창과 맞춤) · 새 문서 점검(글·체크 비움, 항목 유지, 되돌리기) · 예시로 되돌리기
   · 예시 글 날짜는 여는 날 기준(일부러 요일 1곳 틀림) · 날짜는 달력 날짜 기준(공휴일·영업일 없음)
   · 「AI가 쓴 초안이에요」 켜기(11/30 추가) — 숫자·통계(%·명·원·배)·법·규정·조례·지침·「제○조」·기관·회사 이름·날짜를 찾아
     「원문 확인함」 체크 목록 + 확인 안 한 수 · 점검표 맨 위에 «다 체크하면 저절로 체크되는» 항목 · 켜기/체크는 저장 · 「AI 초안 예시 넣기」(되돌리기) */
NDT.register('send-checklist', function(root, NDT){
  var store = NDT.store('send-checklist');
  var MAXT = 20000, MAXI = 30, MAXL = 60, SHOW = 40;
  var WD = '일월화수목금토';
  var E = NDT.esc;
  var DEF = [
    ['to', '받는 사람·참조', '받는 사람과 참조(CC)가 맞나요? 다른 거래처 주소가 섞이지 않았나요?'],
    ['subj', '제목', '제목만 보고도 무슨 글인지 알 수 있나요? 예전 제목이 남아 있지 않나요?'],
    ['att', '첨부 파일 이름·개수', '글에 적은 파일과 실제로 붙인 파일의 이름·개수가 같나요?'],
    ['num', '숫자·금액', '금액·수량·합계가 원본(견적서·계약서)과 같나요?'],
    ['date', '날짜·요일', '날짜와 요일이 맞나요? 지난 날짜가 남아 있지 않나요?'],
    ['name', '이름·직함', '받는 분 이름과 직함을 바르게 적었나요?'],
    ['link', '링크가 열리는지', '글에 넣은 링크를 눌러 실제로 열리는지 확인했나요?']
  ];

  function T(s){ return String(s == null ? '' : s).trim(); }
  function cl(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n); }
  function thisYear(){ return new Date(NDT.now()).getFullYear(); }
  function hash(s){ var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function isHan(c){ return /[가-힣]/.test(c || ''); }

  // ── 예시 글 (여는 날 기준 · 일부러 납품 날짜의 요일을 하루 틀리게) ──
  function sampleText(){
    function wk(k){ var p = k.split('-'), w = new Date(+p[0], +p[1] - 1, +p[2]).getDay(); return w === 6 ? NDT.addDays(k, 2) : w === 0 ? NDT.addDays(k, 1) : k; }   // 토·일이면 다음 월요일
    var t = NDT.dayKey(NDT.now()), y0 = t.slice(0, 4), d1 = wk(NDT.addDays(t, 7)), d2 = wk(NDT.addDays(t, 14)), d3 = wk(NDT.addDays(t, 3));
    function md(k){ var p = k.split('-'); return (p[0] !== y0 ? p[0] + '년 ' : '') + (+p[1]) + '월 ' + (+p[2]) + '일'; }
    function wd(k, off){ var p = k.split('-'); return WD.charAt((new Date(+p[0], +p[1] - 1, +p[2]).getDay() + (off || 0)) % 7); }
    return [
      '제목: [한빛상사] 사무용 가구 견적서(165만 원) 보내 드립니다',
      '',
      '가나다상사 서연 과장님, 안녕하세요.',
      '한빛상사 영업지원팀 민지입니다.',
      '',
      '요청하신 사무용 의자·책상 견적서를 첨부 파일로 보내 드립니다.',
      '견적 금액은 금 1,650,000원(일백육십오만원)이며, 부가세는 별도입니다.',
      '부가세를 더한 합계는 1,815,000원입니다.',
      '',
      '- 납품: ' + md(d1) + '(' + wd(d1, 1) + ') 오전 10시',
      '- 설치: 납품 당일 오후 3시까지',
      '- 견적 유효기간: ' + md(d2) + '(' + wd(d2) + ')까지',
      '',
      md(d3) + '(' + wd(d3) + ')까지 회신 주시면 납품 일정을 바로 잡겠습니다.',
      '궁금하신 점은 영업지원팀 ○○○ 대리에게 연락 주세요.',
      '참조로 저희 준호 팀장님도 함께 넣었습니다.',
      '',
      '붙임 1. 견적서_가나다상사.pdf',
      '     2. 제품 사진 4장',
      '',
      '감사합니다.',
      '한빛상사 영업지원팀 민지 드림'
    ].join('\n');
  }
  function defItems(){ return DEF.map(function(d){ return { id: 'd-' + d[0], t: d[1], h: d[2], mine: false }; }); }
  function fresh(){ return { text: sampleText(), year: null, items: defItems(), checks: {}, ex: true, ai: false, aic: {} }; }
  // AI 초안 예시(「AI 초안 예시 넣기」) — 숫자·통계·법·규정·기관 이름·날짜가 섞인 사내 안내 초안(이름·숫자는 지어낸 것)
  function aiSample(){
    return [
      '제목: 하반기 업무 도구 교육 안내 (AI 초안)',
      '',
      '안녕하세요, 미래물산 인사팀입니다.',
      '한빛리서치의 2025년 조사에 따르면 직장인의 68.4%가 업무에 AI 도구를 쓰고 있고, 도입한 회사는 문서 작업이 평균 1.7배 빨라졌다고 합니다.',
      '이에 「사내 교육훈련 규정」 제7조와 산업안전보건법 제29조에 따라 아래와 같이 교육을 엽니다.',
      '',
      '- 대상: 전 직원 124명(본사 86명·지점 38명)',
      '- 일시: 2026년 12월 9일(수) 오후 2시',
      '- 장소: 본사 3층 대회의실',
      '- 강사: 다온역량연구원 이서연 책임연구원',
      '- 비용: 1인당 45,000원(회사 전액 부담)',
      '',
      '개인정보 보호법에 따라 출석 명단은 교육이 끝나고 30일 안에 지웁니다.',
      '문의: 인사팀 김민준 대리'
    ].join('\n');
  }
  function fromSaved(s){
    if (!s || typeof s !== 'object') return null;
    var seen = {}, items = Array.isArray(s.items) ? [] : defItems();
    if (Array.isArray(s.items)) s.items.forEach(function(x){
      if (!x || typeof x !== 'object' || items.length >= MAXI) return;
      var id = typeof x.id === 'string' && /^[dm]-[a-z0-9]{1,24}$/.test(x.id) ? x.id : 'm-' + NDT.uid(), t = cl(x.t, MAXL);
      if (!t || seen[id]) return; seen[id] = 1;
      items.push({ id: id, t: t, h: cl(x.h, 120), mine: !!x.mine });
    });
    var checks = {};
    if (s.checks && typeof s.checks === 'object') Object.keys(s.checks).slice(0, 200).forEach(function(k){ if (s.checks[k] === true && k.length <= 40) checks[k] = true; });
    var aic = {};
    if (s.aic && typeof s.aic === 'object') Object.keys(s.aic).slice(0, 300).forEach(function(k){ if (s.aic[k] === true && k.length <= 80) aic[k] = true; });
    var y = Number(s.year), ex = !!s.ex;
    return { text: ex ? sampleText() : String(s.text == null ? '' : s.text).slice(0, MAXT), year: Number.isInteger(y) && y >= 1990 && y <= 2100 ? y : null, items: items, checks: checks, ex: ex, ai: s.ai === true, aic: aic };
  }
  var st = fromSaved(store.get(null)) || fresh(), undo = null, saveOk = true, R = null;
  function baseYear(){ return st.year || thisYear(); }
  function snap(){ return JSON.stringify(st); }
  function save(){
    if (R){ var keep = {}; autoItems(R).forEach(function(a){ keep[a.id] = 1; }); Object.keys(st.checks).forEach(function(k){ if (k.indexOf('a:') === 0 && !keep[k]) delete st.checks[k]; }); }
    if (R && R.facts){ var fk = {}; R.facts.forEach(function(f){ fk[f.k] = 1; }); Object.keys(st.aic).forEach(function(k){ if (!fk[k]) delete st.aic[k]; }); }   // 글이 바뀌어 사라진 항목의 「원문 확인함」은 풀림
    var ok = store.set({ v: 1, text: st.text, year: st.year || undefined, items: st.items, checks: st.checks, ex: st.ex || undefined, ai: st.ai || undefined, aic: Object.keys(st.aic).length ? st.aic : undefined });
    if (ok !== saveOk){ saveOk = ok; paintNote(); }
    return ok;
  }

  // ── 찾기 규칙 ──
  var RX_DATE = /(?:(\d{4}|\d{2})\s*(?:년|[.\-\/])\s*)?(\d{1,2})\s*(?:월|[.\-\/])\s*(\d{1,2})\s*(?:일|\.)?\s*,?\s*(?:[(（]\s*([월화수목금토일])(?:요일)?\s*[)）]|([월화수목금토일])요일)/g;
  var RX_DAY = /(\d{1,2})\s*일\s*,?\s*(?:[(（]\s*([월화수목금토일])(?:요일)?\s*[)）]|([월화수목금토일])요일)/g;
  var PH_WORDS = '날짜|일자|일시|요일|시간|시각|장소|이름|성명|성함|회사명|업체명|기관명|상호|담당자|연락처|전화번호|번호|금액|수량|단가|제목|내용|주소|직함|직위|부서|입력|기입|작성';
  var RX_PH = new RegExp('[○◯◎]{2,}|□{2,}|△{2,}|[OＯ]{2,}|[Xx×✕]{2,}|ㅇ{2,}|ㅁ{2,}|[\\[［【]\\s*[\\]］】]|[(（]\\s*[)）]|[(（\\[［<〈{]\\s*(?:' + PH_WORDS + ')\\s*[)）\\]］>〉}]|\\{\\{[^{}\\n]{0,30}\\}\\}|_{3,}|TBD|TBA', 'g');
  var RX_ATT = /첨부|붙임|별첨|동봉/g;
  var RX_FILE = /[^\s\/\\:*?"<>|()（）\[\]「」『』,·]+\.(?:pdf|hwpx?|docx?|xlsx?|pptx?|zip|jpe?g|png|gif|txt|csv)(?![A-Za-z0-9])/gi;
  var KN = '영일이삼사오육칠팔구십백천만억조';
  // 숫자 = 「1,650,000」(세 자리 쉼표) 또는 「1650000」 — 쉼표 아무 데나 붙은 긴 줄에서 느려지지 않게 모양을 정해 둠
  var NUM = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?', UNIT = '(?:천만|백만|만|천|백)';
  var RX_MON = new RegExp('([₩￦]\\s*)?' + NUM + '(?:\\s*(?:억|천만|백만|만|천|백)(?:\\s*' + NUM + '\\s*' + UNIT + ')*(?:\\s*' + NUM + ')?)?\\s*원정?' +
    '|[₩￦]\\s*' + NUM + '|([' + KN + '](?:[' + KN + ' ]*[' + KN + '])?)\\s*원정?|\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?', 'g');
  var RX_CNT = new RegExp('(' + NUM + ')\\s*(개월|시간|세트|박스|퍼센트|명|개|건|부|회|권|장|대|곳|팀|식|매|석|주|%)', 'g');
  function midNum(text, s){ var p = s ? text.charAt(s - 1) : ''; return /[A-Za-z0-9_]/.test(p) || (/[.,]/.test(p) && /\d/.test(s > 1 ? text.charAt(s - 2) : '')); }
  var TITLES = '대표이사|부사장|본부장|센터장|위원장|대표|사장|전무|상무|이사|부장|차장|실장|과장|팀장|대리|주임|매니저|선임|책임|수석|원장|소장|국장|관장|교장|교감|회장|선생|교수|위원|간사|프로';
  var RX_NAME = new RegExp('([가-힣]{1,4})\\s?(' + TITLES + ')\\s?님|([가-힣]{2,4})\\s?님', 'g');
  var STOP = ('고객 회원 손님 부모 학부모 선생 교수 사장 대표 담당자 담당 고객사 거래처 업체 회사 기관 센터 관리자 참가자 신청자 수강생 학생 귀하 선배 후배 주인 하느 '
    + '우리 저희 각 해당 모든 여러 이번 다음 귀사 관련 여러분 ' + TITLES.replace(/\|/g, ' ')).split(' ');
  function stop(w){ return STOP.indexOf(w) >= 0 || /(?:에서|에게|께서|한테|으로|부터|까지|[를을는의와과에])$/.test(w); }

  var MUL = { '억': 1e8, '천만': 1e7, '백만': 1e6, '만': 1e4, '천': 1e3, '백': 1e2 };
  // 숫자 금액 읽기 — 1,650,000 · 165만 · 3만5천 · 1억2천만 · 2.5만 (못 읽으면 null)
  function numVal(s){
    s = String(s).replace(/[₩￦\s,]/g, '').replace(/원정?$/, '');
    if (/^\d+(?:\.\d+)?$/.test(s)) return Math.round(parseFloat(s));
    var re = /(\d+(?:\.\d+)?)(억|천만|백만|만|천|백)?/g, m, tot = 0, prev = Infinity, pos = 0;
    while ((m = re.exec(s)) && m.index === pos && m[0]){
      var u = m[2] ? MUL[m[2]] : 1;
      if (u >= prev) return null;
      prev = u; tot += parseFloat(m[1]) * u; pos = re.lastIndex;
      if (!m[2]) break;
    }
    return pos === s.length && isFinite(tot) ? Math.round(tot) : null;
  }
  // 한글 금액 읽기 — 일백오십만 · 백오십만 · 일억이천만 · 삼천오백 (흔한 모양만, 못 읽으면 null)
  function korVal(s){
    s = String(s).replace(/\s+/g, '').replace(/^(?:일금|금)/, '').replace(/원?정?$/, '');
    if (!s || new RegExp('[^' + KN + '공]').test(s)) return null;
    var D = { '영': 0, '공': 0, '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '칠': 7, '팔': 8, '구': 9 }, S = { '십': 10, '백': 100, '천': 1000 }, B = { '만': 1e4, '억': 1e8, '조': 1e12 };
    var tot = 0, sec = 0, cur = null, lastS = Infinity, lastB = Infinity;
    for (var i = 0; i < s.length; i++){
      var ch = s.charAt(i);
      if (D.hasOwnProperty(ch)){ if (cur != null) return null; cur = D[ch]; }
      else if (S.hasOwnProperty(ch)){ if (S[ch] >= lastS) return null; sec += (cur == null ? 1 : cur) * S[ch]; cur = null; lastS = S[ch]; }
      else if (B.hasOwnProperty(ch)){ if (B[ch] >= lastB) return null; var v = sec + (cur || 0); tot += (v || 1) * B[ch]; sec = 0; cur = null; lastS = Infinity; lastB = B[ch]; }
      else return null;
    }
    return tot + sec + (cur || 0);
  }
  function overlaps(list, s, e){ for (var i = 0; i < list.length; i++) if (s < list[i].e && e > list[i].s) return true; return false; }
  function each(rx, text, fn){ rx.lastIndex = 0; var m; while ((m = rx.exec(text))){ if (!m[0]){ rx.lastIndex++; continue; } if (fn(m) === false) rx.lastIndex = m.index + 1; } }

  function scan(text, base){
    var r = { dates: [], ph: [], att: { n: 0, words: {}, files: [] }, money: [], pairs: [], cnt: [], names: [] };
    // ① 날짜·요일
    each(RX_DATE, text, function(m){
      var p = m.index ? text.charAt(m.index - 1) : '';
      if (/[\d.\/\-]/.test(p)) return false;
      var yy = m[1] ? (m[1].length === 2 ? 2000 + +m[1] : +m[1]) : null;
      r.dates.push(judge(text, m.index, m.index + m[0].length, m[0], yy, +m[2], +m[3], m[4] || m[5], base));
    });
    var full = r.dates.slice();
    each(RX_DAY, text, function(m){
      var s = m.index, e = s + m[0].length, p = s ? text.charAt(s - 1) : '';
      if (/[\d.\/\-]/.test(p) || overlaps(full, s, e)) return;
      var prev = null; full.forEach(function(d){ if (d.e <= s && s - d.e <= 30) prev = d; });
      if (!prev || !prev.mo) return;
      r.dates.push(judge(text, s, e, m[0], prev.yGiven ? prev.y : null, prev.mo, +m[1], m[2] || m[3], base));
    });
    r.dates.sort(function(a, b){ return a.s - b.s; });
    // ② 자리표시
    each(RX_PH, text, function(m){
      var s = m.index, e = s + m[0].length;
      if (/^[OＯXx]|^TB/.test(m[0]) && (/[A-Za-z]/.test(text.charAt(s - 1) || '') || /[A-Za-z]/.test(text.charAt(e) || ''))) return;
      r.ph.push({ s: s, e: e, raw: m[0] });
    });
    // ③ 첨부
    each(RX_ATT, text, function(m){ r.att.n++; r.att.words[m[0]] = 1; if (r.att.first == null) r.att.first = m.index; });
    each(RX_FILE, text, function(m){ if (r.att.files.indexOf(m[0]) < 0 && r.att.files.length < 10) r.att.files.push(m[0]); });
    // ④ 금액
    var toks = [];
    each(RX_MON, text, function(m){
      var s = m.index, e = s + m[0].length, raw = m[0], p = s ? text.charAt(s - 1) : '';
      if (m[2] != null){   // 한글 금액
        var core = m[2].replace(/\s+/g, '');
        if ((isHan(p) && p !== '금') || core.length < 2 || !/[십백천만억조]/.test(core)) return;
        toks.push({ s: s, e: e, raw: raw, kind: 'ko', v: korVal(core) });
        return;
      }
      if (midNum(text, s)) return;
      var won = /원정?$|^[₩￦]/.test(raw);
      if (!won && isHan(text.charAt(e))) return;   // 「1,200명」 같은 개수는 아래 「그 밖의 숫자」로
      var v = numVal(raw); if (v == null) return;
      toks.push({ s: s, e: e, raw: raw, kind: won ? 'won' : 'num', v: v });
    });
    r.money = toks;
    for (var i = 0; i + 1 < toks.length; i++){
      var a = toks[i], b = toks[i + 1];
      if ((a.kind === 'ko') === (b.kind === 'ko')) continue;
      if (!/^\s*[(（]?\s*(?:일금|금)?\s*$/.test(text.slice(a.e, b.s))) continue;
      var ko = a.kind === 'ko' ? a : b, nu = a.kind === 'ko' ? b : a;
      var cp = /^\s*[)）]/.exec(text.slice(b.e, b.e + 4));   // 괄호를 닫는 「)」까지 보여 주기
      r.pairs.push({ s: a.s, e: b.e + (cp ? cp[0].length : 0), ko: ko, nu: nu, st: ko.v == null ? 'unknown' : ko.v === nu.v ? 'same' : 'diff' });
    }
    // 그 밖의 숫자(개수·비율)
    var seen = {};
    each(RX_CNT, text, function(m){
      var s = m.index, e = s + m[0].length, p = s ? text.charAt(s - 1) : '';
      if (midNum(text, s) || overlaps(r.dates, s, e) || overlaps(toks, s, e)) return;
      var k = m[0].replace(/\s+/g, '');
      if (seen[k]) seen[k].n++; else { seen[k] = { raw: k, n: 1 }; r.cnt.push(seen[k]); }
    });
    // ⑤ 부른 이름
    var ns = {};
    each(RX_NAME, text, function(m){
      var s = m.index, p = s ? text.charAt(s - 1) : '', name = m[1] || m[3], title = m[2] || '';
      if (isHan(p)) return false;
      if (!title){ var tm = new RegExp('^(.+?)(' + TITLES + ')$').exec(name); if (tm){ name = tm[1]; title = tm[2]; } }
      if (stop(name) || (!title && name.length < 2)) return false;
      var k = name + (title ? ' ' + title : '') + '님';
      if (ns[k]) ns[k].n++; else { ns[k] = { raw: k, n: 1 }; r.names.push(ns[k]); }
    });
    return r;
  }
  function judge(text, s, e, raw, yy, mo, d, w, base){
    var y = yy || base, o = { s: s, e: e, raw: raw.replace(/\s+/g, ' ').trim(), y: y, yGiven: !!yy, mo: mo, d: d, w: w };
    var dt = new Date(y, mo - 1, d);
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || dt.getMonth() !== mo - 1 || dt.getDate() !== d){ o.st = 'none'; return o; }
    var real = WD.charAt(dt.getDay());
    o.real = real; o.st = real === w ? 'ok' : 'bad';
    var nm = new Date(NDT.now()).getMonth() + 1;   // 해가 바뀌는 무렵(11~2월)에만 「내년·작년이라면 맞아요」
    if (o.st === 'bad' && !yy && ((nm >= 11 && mo <= 2) || (nm <= 2 && mo >= 11))){
      [[1, '내년'], [-1, '작년']].some(function(x){ var d2 = new Date(y + x[0], mo - 1, d); if (d2.getDate() === d && WD.charAt(d2.getDay()) === w){ o.alt = x[1]; return true; } return false; });
    }
    return o;
  }

  // ── AI 초안 확인 — 원문에서 확인할 숫자·통계 / 법·규정 / 기관·회사 / 날짜 ──
  var FK = [['law', '법·규정·조항'], ['num', '숫자·통계'], ['org', '기관·회사 이름'], ['date', '날짜·연도']];
  var ART = '(?:\\s*제\\s*\\d+\\s*조(?:의\\s*\\d+)?(?:\\s*제?\\s*\\d+\\s*항)?(?:\\s*제?\\s*\\d+\\s*호)?)?';
  var LSUF = '시행규칙|시행령|가이드라인|법률|법령|규정|규칙|조례|지침|고시|훈령|약관|법';
  var RX_LAWQ = new RegExp('[「『]([^」』\\n]{1,40}?(?:' + LSUF + '|매뉴얼))[」』]' + ART, 'g');
  var RX_LAWW = new RegExp('[가-힣A-Za-z0-9·ㆍ]{1,24}?(?:' + LSUF + ')(?![가-힣])' + ART + '|[가-힣A-Za-z0-9·ㆍ]{1,24}?(?:' + LSUF + ')(?=[에의을를은는이가과와도로만상])' + ART, 'g');
  var RX_ARTO = /제\s*\d+\s*조(?:의\s*\d+)?(?:\s*제?\s*\d+\s*항)?(?:\s*제?\s*\d+\s*호)?/g;
  var LAWSTOP = /(?:방법|사용법|활용법|작성법|계산법|해결법|대처법|정리법|공부법|요리법|운동법|표기법|문법|화법|기법|비법|요법|해법|수법|마법|편법|불법|위법|합법|적법|어법|용법|필법|작법|입법|사법|이법|그법|저법|무법|설법)$/;
  var LAW2 = ['민법', '상법', '형법', '세법', '헌법'];
  var RX_STAT = new RegExp(NUM + '(?:\\s*(?:억|천만|백만|만|천)(?:\\s*' + NUM + ')?)*\\s*(?:%p|%|퍼센트|프로|배|명|원|건|곳|개사|개국|개소|가구|세대|위|점|달러|톤)(?=[이가을를은는의에도만과와로으입인씩짜당정어]|[^가-힣A-Za-z]|$)', 'g');
  var RX_ORGP = /(?:\(주\)|㈜|주식회사|\(재\)|\(사\)|재단법인|사단법인)\s?[가-힣A-Za-z0-9]{1,15}|[가-힣A-Za-z0-9]{1,15}\s?(?:\(주\)|㈜)/g;
  var RX_ORGS = /[가-힣A-Za-z0-9]{1,14}?(?:협동조합|출판사|진흥원|연구원|연구소|위원회|대학교|리서치|컨설팅|상사|물산|전자|산업|건설|은행|증권|보험|그룹|재단|협회|학회|공단|병원|학원|대학)(?![가-힣])|[가-힣A-Za-z0-9]{1,14}?(?:협동조합|출판사|진흥원|연구원|연구소|위원회|대학교|리서치|컨설팅|상사|물산|전자|산업|건설|은행|증권|보험|그룹|재단|협회|학회|공단|병원|학원|대학)(?=[에의을를은는이가과와도로만])/g;
  var RX_GOV = /(?:기획재정|교육|과학기술정보통신|외교|통일|법무|국방|행정안전|국가보훈|문화체육관광|농림축산식품|산업통상자원|환경|고용노동|여성가족|국토교통|해양수산|중소벤처기업)부|(?:국세|관세|조달|통계|검찰|경찰|소방|기상|특허|병무|산림|질병관리|식품의약품안전|교육|해양경찰)청|[가-힣]{1,6}(?:시청|구청|군청|도청)|(?:국무조정|인사혁신|법제)처/g;
  var RX_DATE2 = /(?:(?:19|20)\d{2}\s*년\s*)?\d{1,2}\s*월\s*\d{1,2}\s*일|(?:19|20)\d{2}\s*년(?:\s*\d{1,2}\s*월)?|(?:19|20)\d{2}[.\-\/]\s?\d{1,2}[.\-\/]\s?\d{1,2}\.?/g;
  function scanFacts(text){
    var out = [], seen = {};
    function push(kind, s, e){
      var raw = text.slice(s, e).replace(/\s+/g, ' ').trim(); if (!raw || overlaps(out, s, e)) return;
      var k = kind + ':' + raw.replace(/\s+/g, '').slice(0, 60);
      if (seen[k]){ seen[k].n++; return; }
      if (out.length >= 120) return;
      seen[k] = { k: k, kind: kind, raw: raw, s: s, e: e, n: 1 }; out.push(seen[k]);
    }
    each(RX_LAWQ, text, function(m){ push('law', m.index, m.index + m[0].length); });
    each(RX_LAWW, text, function(m){
      var s = m.index, e = s + m[0].length, tok = /^[가-힣A-Za-z0-9·ㆍ]+/.exec(m[0])[0];
      if (s && /[가-힣A-Za-z0-9]/.test(text.charAt(s - 1))) return false;
      var suf = new RegExp('(?:' + LSUF + ')$').exec(tok)[0];
      if (LAWSTOP.test(tok)) return;
      if (!/^(?:규정|지침)$/.test(suf) && tok.length < 3 && LAW2.indexOf(tok) < 0) return;
      // 「개인정보 보호법」처럼 앞 낱말과 띄어 쓴 법 이름은 앞 낱말까지
      var pm = /([가-힣]{2,10}) $/.exec(text.slice(Math.max(0, s - 11), s));
      if (suf === '법' && pm && !/[은는이가을를에의도로와과서고며면라다요게지]$/.test(pm[1])) s -= pm[0].length;
      push('law', s, e);
    });
    each(RX_ARTO, text, function(m){ push('law', m.index, m.index + m[0].length); });
    each(RX_ORGP, text, function(m){ push('org', m.index, m.index + m[0].length); });
    each(RX_GOV, text, function(m){ if (m.index && /[가-힣]/.test(text.charAt(m.index - 1)) && !/(?:시청|구청|군청|도청)$/.test(m[0])) return; push('org', m.index, m.index + m[0].length); });
    each(RX_ORGS, text, function(m){
      var s = m.index; if (s && /[가-힣A-Za-z0-9]/.test(text.charAt(s - 1))) return false;
      if (/^(?:책임|선임|수석|주임|전임|객원|위촉|연구)연구원$/.test(m[0])) return;
      if (!/^[가-힣A-Za-z0-9]{1,}(?:협동조합|출판사|진흥원|연구원|연구소|위원회|대학교|리서치|컨설팅|상사|물산|전자|산업|건설|은행|증권|보험|그룹|재단|협회|학회|공단|병원|학원|대학)$/.test(m[0]) || m[0].length < 3) return;
      push('org', s, s + m[0].length);
    });
    each(RX_DATE2, text, function(m){ if (m.index && /\d/.test(text.charAt(m.index - 1))) return; push('date', m.index, m.index + m[0].length); });
    each(RX_STAT, text, function(m){ if (midNum(text, m.index)) return; push('num', m.index, m.index + m[0].length); });
    out.sort(function(a, b){ return a.s - b.s; });
    return out;
  }

  // ── 자동 항목(찾은 문제) ──
  function autoItems(r){
    var a = [], bad = r.dates.filter(function(d){ return d.st !== 'ok'; }), diff = r.pairs.filter(function(p){ return p.st === 'diff'; });
    if (r.att.n) a.push({ id: 'a:att:' + hash(r.att.n + '|' + r.att.files.join('|')), t: '파일을 실제로 붙였나요?',
      h: '글에 「' + Object.keys(r.att.words).join('」「') + '」 같은 말이 ' + r.att.n + '곳 있어요' + (r.att.files.length ? ' · ' + r.att.files.slice(0, 3).join(', ') : '') });
    if (bad.length) a.push({ id: 'a:date:' + hash(bad.map(function(d){ return d.raw; }).join('|')), t: '요일이 틀린 날짜를 고쳤나요?',
      h: bad.length + '곳 — ' + bad.slice(0, 2).map(function(d){ return '「' + d.raw + '」' + (d.st === 'none' ? ' 없는 날짜' : ' → ' + d.real + '요일'); }).join(', ') + (bad.length > 2 ? ' …' : '') });
    if (r.ph.length) a.push({ id: 'a:ph:' + hash(r.ph.map(function(p){ return p.raw; }).join('|')), t: '채우지 않은 자리를 채웠나요?',
      h: r.ph.length + '곳 — ' + r.ph.slice(0, 3).map(function(p){ return '「' + p.raw + '」'; }).join(' ') + (r.ph.length > 3 ? ' …' : '') });
    if (diff.length) a.push({ id: 'a:amt:' + hash(diff.map(function(p){ return p.ko.raw + p.nu.raw; }).join('|')), t: '숫자와 한글 금액이 다른 곳을 고쳤나요?',
      h: diff.length + '곳 — 「' + diff[0].nu.raw + '」와 「' + diff[0].ko.raw + '」' });
    return a;
  }

  // ── 화면 ──
  var IDP = 'sck' + NDT.uid().slice(0, 6);
  root.innerHTML =
    '<p class="sck-ex" hidden>예시 견적 안내 메일이 들어 있어요 — 보낼 글을 붙여 넣으면 예시 대신 그 글을 점검해요.</p>' +
    '<div class="sck-grid">' +
      '<div class="sck-inw">' +
        '<label class="sck-lab0" for="' + IDP + 't"><span class="ndt-k">보낼 글 붙여넣기</span><small class="ndt-muted">메일·공문·견적 안내 본문</small></label>' +
        '<textarea class="ndt-in sck-text" id="' + IDP + 't" rows="14" maxlength="' + MAXT + '" spellcheck="false" placeholder="보내기 직전의 글을 통째로 붙여 넣으세요(Ctrl+V, 맥은 ⌘V)."></textarea>' +
        '<div class="sck-inbar"><span class="ndt-muted sck-len"></span>' +
          '<label class="sck-yl"><span>연도 없는 날짜는</span><select class="ndt-in sck-year" aria-label="연도가 없는 날짜를 계산할 기준 연도"></select><span>기준</span></label></div>' +
      '</div>' +
      '<div class="sck-found">' +
        '<div class="sck-fh"><p class="ndt-k">자동으로 찾은 것</p><span class="ndt-muted">글을 고치면 바로 다시 찾아요</span></div>' +
        '<div class="sck-cards" aria-live="polite"></div>' +
      '</div>' +
    '</div>' +
    '<section class="sck-ai" aria-label="AI 초안 확인">' +
      '<div class="sck-aih"><button type="button" class="sck-aisw" role="switch" aria-checked="false"><span class="sck-sw" aria-hidden="true"><i></i></span><span class="sck-swt"><b>AI가 쓴 초안이에요</b><small>켜면 숫자·법·기관 이름·날짜를 원문과 대조할 목록이 나와요</small></span></button></div>' +
      '<div class="sck-aibody" hidden>' +
        '<p class="sck-ain"><b>AI는 그럴듯하게 틀릴 수 있어요.</b> 숫자·통계, 법·규정 이름과 조항, 기관·회사 이름, 날짜는 원래 자료(보고서·법령 원문·공식 누리집)에서 직접 찾아 맞는지 보고 「원문 확인함」에 체크하세요.</p>' +
        '<div class="sck-aitop"><p class="sck-aicnt" aria-live="polite"></p><button type="button" class="ndt-btn sm ghost sck-aiex">AI 초안 예시 넣기</button></div>' +
        '<div class="sck-aigs"></div>' +
      '</div>' +
    '</section>' +
    '<div class="sck-check">' +
      '<div class="sck-chh"><p class="ndt-k">보내기 전 점검표</p><button type="button" class="ndt-btn sm ghost sck-edit" aria-pressed="false">항목 고치기</button></div>' +
      '<ul class="sck-list" aria-label="보내기 전 점검 항목"></ul>' +
      '<div class="sck-add"><input class="ndt-in sck-new" maxlength="' + MAXL + '" autocomplete="off" aria-label="내 항목 더하기" placeholder="내 항목 더하기 (예: 회사 로고·서명이 들어갔나요?)"><button type="button" class="ndt-btn sm sck-addb">더하기</button></div>' +
      '<div class="sck-go" aria-live="polite"><div class="sck-bar" aria-hidden="true"><i></i></div><p class="sck-gt"></p></div>' +
    '</div>' +
    '<p class="sck-msg" aria-live="polite"></p>' +
    '<div class="ndt-row sck-foot"><button type="button" class="ndt-btn sck-reset">새 문서 점검</button><button type="button" class="ndt-btn sm ghost sck-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sck-note"></p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.sck-ex'), text: $('.sck-text'), len: $('.sck-len'), year: $('.sck-year'), cards: $('.sck-cards'), list: $('.sck-list'), edit: $('.sck-edit'),
    nw: $('.sck-new'), go: $('.sck-go'), bar: $('.sck-bar i'), gt: $('.sck-gt'), msg: $('.sck-msg'), note: $('.sck-note'),
    aisw: $('.sck-aisw'), aibody: $('.sck-aibody'), aicnt: $('.sck-aicnt'), aigs: $('.sck-aigs') };

  function paintNote(){
    el.note.textContent = saveOk ? '붙여 넣은 글과 점검표는 이 브라우저에만 저장돼요(밖으로 보내지 않아요). 공용 컴퓨터라면 다 쓴 뒤 「새 문서 점검」으로 비우세요.'
      : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 창을 닫으면 점검표와 체크가 사라져요.';
    el.note.classList.toggle('sck-warn', !saveOk);
  }
  function paintYear(){
    var y = thisYear(), opts = [[null, y + '년(올해)'], [y + 1, (y + 1) + '년(내년)'], [y - 1, (y - 1) + '년(작년)']];
    if (st.year && [y, y + 1, y - 1].indexOf(st.year) < 0) opts.push([st.year, st.year + '년']);
    el.year.innerHTML = opts.map(function(o){ return '<option value="' + (o[0] || '') + '">' + o[1] + '</option>'; }).join('');
    el.year.value = st.year && st.year !== y ? String(st.year) : '';
  }

  // 찾은 곳 앞뒤 글
  function around(text, s, e){
    var a = Math.max(0, s - 14), b = Math.min(text.length, e + 14);
    function f(x){ return E(x.replace(/\s+/g, ' ')); }
    return '<span class="sck-ctx">' + (a > 0 ? '…' : '') + f(text.slice(a, s)) + '<mark>' + f(text.slice(s, e)) + '</mark>' + f(text.slice(e, b)) + (b < text.length ? '…' : '') + '</span>';
  }
  function card(n, title, kind, badge, body){
    return '<section class="sck-card ' + kind + '"><div class="sck-ch"><b class="sck-n" aria-hidden="true">' + n + '</b><p class="sck-ct">' + title + '</p>' +
      (badge ? '<span class="sck-badge">' + badge + '</span>' : '') + '</div>' + body + '</section>';
  }
  function rows(list){ return '<ul class="sck-rows">' + list.join('') + '</ul>'; }
  function paintCards(){
    var text = st.text, r = R;
    if (!T(text)){ el.cards.innerHTML = '<p class="sck-empty">보낼 글을 붙여 넣으면 날짜·요일, 채우지 않은 자리, 첨부, 금액·숫자, 부른 이름을 찾아 여기에 보여 드려요.</p>'; return; }
    var H = [], base = baseYear();
    // ① 날짜·요일
    var bad = r.dates.filter(function(d){ return d.st !== 'ok'; }), noY = r.dates.some(function(d){ return !d.yGiven; });
    H.push(card(1, '날짜·요일', !r.dates.length ? 'none' : bad.length ? 'bad' : 'ok', !r.dates.length ? '없음' : bad.length ? bad.length + '곳 안 맞아요' : r.dates.length + '곳 모두 맞아요',
      !r.dates.length ? '<p class="sck-none">「10월 9일(수)」처럼 요일을 함께 쓴 날짜가 없어요.</p>' :
      rows(bad.concat(r.dates.filter(function(d){ return d.st === 'ok'; })).slice(0, SHOW).map(function(d){
        if (d.st === 'none') return '<li class="bad"><span class="sck-q">「' + E(d.raw) + '」</span> <b>없는 날짜예요</b>' + (d.yGiven ? '' : ' <small>(' + d.y + '년 기준)</small>') + '</li>';
        if (d.st === 'bad') return '<li class="bad"><span class="sck-q">「' + E(d.raw) + '」</span> → <b>실제는 ' + d.real + '요일</b>' + (d.alt ? ' <small>(' + d.alt + '이라면 맞아요)</small>' : '') + '</li>';
        return '<li class="ok"><span class="sck-q">「' + E(d.raw) + '」</span> <span>맞아요</span></li>';
      })) + (noY ? '<p class="sck-sub">연도가 없는 날짜는 ' + base + '년으로 계산했어요.</p>' : '')));
    // ② 자리표시
    H.push(card(2, '채우지 않은 자리', r.ph.length ? 'bad' : 'ok', r.ph.length ? r.ph.length + '곳' : '없어요',
      r.ph.length ? rows(r.ph.slice(0, SHOW).map(function(p){ return '<li class="bad">' + around(text, p.s, p.e) + '</li>'; })) : '<p class="sck-none">○○·OOO·XX·[ ]·(날짜) 같은 자리표시가 없어요.</p>'));
    // ③ 첨부
    H.push(card(3, '첨부', r.att.n ? 'warn' : 'none', r.att.n ? r.att.n + '곳' : '없음',
      r.att.n ? '<p class="sck-line">글에 「' + Object.keys(r.att.words).join('」「') + '」 같은 말이 있어요 → <b>파일을 실제로 붙였나요?</b> <small>(점검표 맨 위)</small></p>' + around(text, r.att.first, r.att.first + 2) +
        (r.att.files.length ? '<p class="sck-files">' + r.att.files.map(function(f){ return '<span class="sck-chip">' + E(f) + '</span>'; }).join('') + '</p>' : '')
      : '<p class="sck-none">「첨부」「붙임」이라는 말이 없어요.</p>'));
    // ④ 금액·숫자
    var groups = [], gm = {}, unk = [];
    r.money.forEach(function(t){
      if (t.v == null){ unk.push(t); return; }
      var g = gm[t.v]; if (!g){ g = gm[t.v] = { v: t.v, forms: [], n: 0 }; groups.push(g); }
      g.n++; var f = t.raw.replace(/\s+/g, ' ').trim(); if (g.forms.indexOf(f) < 0) g.forms.push(f);
    });
    groups.sort(function(a, b){ return b.v - a.v; });
    var swap = {};
    groups.forEach(function(a){ groups.forEach(function(b){
      if (a === b || a.v < 1000 || b.v < 1000) return;
      var x = String(a.v), y = String(b.v);
      if (x.length === y.length && x.split('').sort().join('') === y.split('').sort().join('')) swap[a.v] = b.v;
    }); });
    var pairBad = r.pairs.filter(function(p){ return p.st === 'diff'; }).length, pairUnk = r.pairs.filter(function(p){ return p.st === 'unknown'; }).length;
    var mKind = pairBad ? 'bad' : (pairUnk || unk.length || Object.keys(swap).length) ? 'warn' : (groups.length || r.cnt.length) ? 'info' : 'none';
    var mBody = '';
    if (groups.length) mBody += '<ul class="sck-rows sck-money">' + groups.slice(0, SHOW).map(function(g){
      return '<li class="' + (swap[g.v] ? 'warn' : '') + '"><b class="sck-amt">' + NDT.won(g.v) + '원' + (g.n > 1 ? ' <span class="sck-cnt">' + g.n + '곳</span>' : '') + '</b><span class="sck-forms">' + g.forms.map(function(f){ return '<span class="sck-chip">' + E(f) + '</span>'; }).join('') + '</span>' + (swap[g.v] ? '<small class="sck-swap">' + NDT.won(swap[g.v]) + '원과 숫자 자리만 달라요 — 직접 확인</small>' : '') + '</li>';
    }).join('') + '</ul>';
    if (unk.length) mBody += rows(unk.slice(0, 10).map(function(t){ return '<li class="warn"><span class="sck-q">「' + E(t.raw) + '」</span> <span>한글 금액을 읽지 못했어요 — 직접 확인</span></li>'; }));
    if (r.pairs.length) mBody += '<ul class="sck-rows sck-pairs">' + r.pairs.map(function(p){
      var q = '<span class="sck-q">「' + E(text.slice(p.s, p.e).replace(/\s+/g, ' ')) + '」</span> ';
      if (p.st === 'same') return '<li class="ok">' + q + '<span>숫자와 한글 금액이 같아요</span></li>';
      if (p.st === 'diff') return '<li class="bad">' + q + '<b>서로 달라요</b> <small>숫자 ' + NDT.won(p.nu.v) + '원 · 한글 ' + NDT.won(p.ko.v) + '원</small></li>';
      return '<li class="warn">' + q + '<span>한글 금액을 읽지 못했어요 — 직접 확인</span></li>';
    }).join('') + '</ul>';
    if (r.cnt.length) mBody += '<p class="sck-files"><span class="sck-k2">그 밖의 숫자</span>' + r.cnt.slice(0, SHOW).map(function(c){ return '<span class="sck-chip">' + E(c.raw) + (c.n > 1 ? ' ×' + c.n : '') + '</span>'; }).join('') + '</p>';
    if (groups.length) mBody += '<p class="sck-sub">같은 금액은 한 줄에 모았어요. 줄마다 원본(견적서·계약서)과 같은지 보세요.</p>';
    H.push(card(4, '금액·숫자', mKind, groups.length ? '금액 ' + groups.length + '가지' + (pairBad ? ' · 다른 곳 ' + pairBad : '') : r.cnt.length ? '숫자 ' + r.cnt.length + '개' : '없음',
      mBody || '<p class="sck-none">금액이나 숫자가 없어요.</p>'));
    // ⑤ 부른 이름
    H.push(card(5, '부른 이름', r.names.length ? 'info' : 'none', r.names.length ? r.names.length + '명' : '없음',
      r.names.length ? '<p class="sck-files">' + r.names.slice(0, SHOW).map(function(n){ return '<span class="sck-chip sck-person">' + E(n.raw) + (n.n > 1 ? ' ×' + n.n : '') + '</span>'; }).join('') + '</p><p class="sck-sub">받는 사람과 이름·직함이 맞는지 보세요.</p>'
        : '<p class="sck-none">「○○님」「○○ 팀장님」처럼 부른 이름이 없어요.</p>'));
    el.cards.innerHTML = H.join('');
  }

  // ── 점검표 ──
  // AI 초안 확인 — 켜져 있고 찾은 것이 있으면 점검표 맨 위에 «다 체크하면 저절로 체크되는» 항목 하나
  function aiLeft(){ return R && R.facts ? R.facts.filter(function(f){ return !st.aic[f.k]; }).length : 0; }
  function aiItem(){
    if (!st.ai || !R || !R.facts || !R.facts.length || !T(st.text)) return null;
    var n = R.facts.length, left = aiLeft();
    return { id: 'a:ai', t: 'AI 초안의 숫자·법·이름을 원문과 확인했나요?', h: '「AI 초안 확인」 ' + n + '개 중 ' + (n - left) + '개 확인 — 모두 체크하면 저절로 체크돼요', auto: true, locked: true };
  }
  function isOn(x){ return x.locked ? aiLeft() === 0 : !!st.checks[x.id]; }
  function allItems(){ var ai = aiItem(); return (ai ? [ai] : []).concat(autoItems(R).map(function(a){ a.auto = true; return a; })).concat(st.items); }
  function paintAI(){
    el.aisw.setAttribute('aria-checked', String(!!st.ai));
    root.classList.toggle('sck-aion', !!st.ai);
    el.aibody.hidden = !st.ai;
    if (!st.ai) return;
    var F = (R && R.facts) || [], text = st.text;
    if (!T(text)){ el.aicnt.innerHTML = '<span class="ndt-muted">글을 붙여 넣으면 확인할 것을 찾아요.</span>'; el.aigs.innerHTML = ''; return; }
    var left = aiLeft();
    el.aicnt.innerHTML = !F.length ? '<span class="ndt-muted">숫자·법·기관 이름·날짜를 찾지 못했어요.</span>'
      : left ? '<b class="sck-ail">확인 안 한 것 ' + left + '개</b> <span>· 모두 ' + F.length + '개</span>' : '<b class="sck-aiok">모두 원문과 확인했어요</b> <span>· ' + F.length + '개</span>';
    el.aigs.innerHTML = FK.map(function(g){
      var L = F.filter(function(f){ return f.kind === g[0]; }); if (!L.length) return '';
      var lt = L.filter(function(f){ return !st.aic[f.k]; }).length;
      return '<div class="sck-aig"><p class="sck-aigh"><b>' + g[1] + '</b> <span class="sck-badge' + (lt ? '' : ' ok') + '">' + (lt ? lt + '개 남음' : '확인 끝') + '</span></p><ul class="sck-afl">' +
        L.slice(0, SHOW).map(function(f){
          var on = !!st.aic[f.k];
          return '<li class="sck-af' + (on ? ' on' : '') + '" data-k="' + E(f.k) + '"><label class="sck-afb"><input type="checkbox" class="sck-afc"' + (on ? ' checked' : '') + '>' +
            '<span class="sck-aft"><b>' + E(f.raw) + (f.n > 1 ? ' <small class="sck-cnt">' + f.n + '곳</small>' : '') + '</b>' + around(text, f.s, f.e) + '</span><span class="sck-afs">원문 확인함</span></label></li>';
        }).join('') + '</ul></div>';
    }).join('');
  }
  function paintList(){
    var list = allItems(), n = st.items.length;
    el.list.innerHTML = list.length ? list.map(function(x){
      var on = isOn(x), i = x.auto ? -1 : st.items.indexOf(x);
      return '<li class="sck-it' + (x.auto ? ' auto' : '') + (on ? ' on' : '') + '" data-id="' + x.id + '">' +
        '<label class="sck-lab"><input type="checkbox" class="sck-cb"' + (on ? ' checked' : '') + (x.locked ? ' disabled' : '') + '><span class="sck-tx"><b>' + E(x.t) + '</b>' + (x.h ? '<small>' + E(x.h) + '</small>' : '') + '</span></label>' +
        (x.auto ? '<span class="sck-tag">' + (x.locked ? 'AI' : '자동') + '</span>' : '<span class="sck-tools">' +
          '<button type="button" class="ndt-btn sm ghost sck-up"' + (i === 0 ? ' disabled' : '') + ' aria-label="「' + E(x.t) + '」 위로">▲</button>' +
          '<button type="button" class="ndt-btn sm ghost sck-dn"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="「' + E(x.t) + '」 아래로">▼</button>' +
          '<button type="button" class="ndt-btn sm ghost sck-del" aria-label="「' + E(x.t) + '」 지우기">✕</button></span>' + (x.mine ? '<span class="sck-tag mine">내 항목</span>' : '')) +
      '</li>';
    }).join('') : '<li class="sck-noit">점검 항목이 없어요. 아래 칸에서 항목을 더해 주세요.</li>';
    paintGo();
  }
  var wasDone = null;
  function paintGo(){
    var list = allItems(), done = list.filter(isOn), all = list.length && done.length === list.length;
    el.bar.style.width = list.length ? Math.round(done.length / list.length * 100) + '%' : '0';
    el.go.classList.toggle('done', !!all);
    if (!list.length) el.gt.textContent = '점검 항목이 없어요.';
    else if (all) el.gt.innerHTML = '<b>보내도 좋아요</b> <span>점검 ' + list.length + '개를 모두 확인했어요.</span>';
    else {
      var left = list.filter(function(x){ return !isOn(x); });
      el.gt.innerHTML = '<b>' + list.length + '개 중 ' + done.length + '개 확인</b> <span>남은 것: ' + left.slice(0, 3).map(function(x){ return E(x.t); }).join(' · ') + (left.length > 3 ? ' 외 ' + (left.length - 3) + '개' : '') + '</span>';
    }
    if (wasDone !== null && wasDone !== !!all && all) NDT.say('보내도 좋아요. 점검을 모두 확인했어요.');
    wasDone = !!all;
  }

  function analyze(){ R = scan(st.text, baseYear()); R.facts = scanFacts(st.text); paintCards(); paintAI(); paintList(); }
  function paintText(){
    if (document.activeElement !== el.text) el.text.value = st.text;
    el.len.textContent = st.text.length ? NDT.won(st.text.length) + '자' : '';
    el.ex.hidden = !st.ex;
  }
  function renderAll(){ paintYear(); paintText(); analyze(); }
  var lastMsg = null;
  function say(msg, withUndo){
    undo = withUndo || null;
    var key = msg + (withUndo ? '\u0001' : ''); if (key === lastMsg) return; lastMsg = key;
    el.msg.innerHTML = E(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm sck-undo">되돌리기</button>' : '');
  }

  // ── 입력 ──
  var timer = 0;
  el.text.addEventListener('input', function(){
    st.text = el.text.value.slice(0, MAXT); st.ex = false;
    paintText();
    clearTimeout(timer); timer = setTimeout(function(){ analyze(); save(); }, 150);
  });
  // 예시 글이 들어 있을 때 붙여 넣으면 → 예시 대신 붙여 넣은 글로
  el.text.addEventListener('paste', function(e){
    if (!st.ex || !e.clipboardData) return;
    var t = String(e.clipboardData.getData('text/plain') || '').replace(/\r\n?/g, '\n');
    if (!T(t)) return;
    e.preventDefault();
    st.text = t.slice(0, MAXT); st.ex = false; el.text.value = st.text; paintText(); analyze(); save();
    try { el.text.setSelectionRange(0, 0); el.text.scrollTop = 0; } catch(x){}
    say('예시 글 대신 붙여 넣은 글을 점검했어요.');
  });
  el.year.addEventListener('change', function(){ var v = Number(el.year.value); st.year = v && v !== thisYear() ? v : null; analyze(); save(); });
  el.list.addEventListener('change', function(e){
    var cb = e.target; if (!cb.classList || !cb.classList.contains('sck-cb')) return;
    var li = cb.closest('.sck-it'), id = li.getAttribute('data-id');
    if (cb.checked) st.checks[id] = true; else delete st.checks[id];
    li.classList.toggle('on', cb.checked); save(); paintGo();
  });
  el.aigs.addEventListener('change', function(e){
    var cb = e.target; if (!cb.classList || !cb.classList.contains('sck-afc')) return;
    var li = cb.closest('.sck-af'), k = li.getAttribute('data-k');
    if (cb.checked) st.aic[k] = true; else delete st.aic[k];
    save(); paintAI(); paintList();
    var nb = el.aigs.querySelector('.sck-af[data-k="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"] .sck-afc'); if (nb) nb.focus();
    if (!aiLeft()) NDT.say('AI 초안의 확인할 것을 모두 원문과 확인했어요.');
  });
  function addItem(){
    var t = cl(el.nw.value, MAXL);
    if (!t){ say('더할 항목을 적어 주세요.'); el.nw.focus(); return; }
    if (st.items.length >= MAXI){ say('점검 항목은 ' + MAXI + '개까지예요.'); return; }
    if (st.items.some(function(x){ return x.t === t; })){ say('이미 있는 항목이에요.'); return; }
    st.items.push({ id: 'm-' + NDT.uid(), t: t, h: '', mine: true });
    el.nw.value = ''; save(); paintList(); say('「' + t + '」 항목을 더했어요.'); el.nw.focus();
  }
  el.nw.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); addItem(); } });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var c = b.classList, li = b.closest('.sck-it'), id = li && li.getAttribute('data-id'), i = -1;
    if (id) st.items.some(function(x, k){ if (x.id === id){ i = k; return true; } return false; });
    if (c.contains('sck-aisw')){
      st.ai = !st.ai; save(); paintAI(); paintList();
      say(st.ai ? 'AI 초안 확인을 켰어요 — 숫자·법·기관 이름·날짜를 원문과 대조해 체크하세요.' : 'AI 초안 확인을 껐어요(체크한 것은 남아 있어요).');
    }
    else if (c.contains('sck-aiex')){
      var s1 = snap(); st.text = aiSample(); st.ex = false; st.ai = true; st.aic = {}; renderAll(); save();
      say('AI 초안 예시를 넣었어요(숫자·이름은 지어낸 것).', s1);
    }
    else if (c.contains('sck-addb')) addItem();
    else if (c.contains('sck-edit')){ var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '고치기 끝' : '항목 고치기'; el.list.classList.toggle('sck-editing', on); }
    else if ((c.contains('sck-up') || c.contains('sck-dn')) && i >= 0){
      var j = c.contains('sck-up') ? i - 1 : i + 1; if (j < 0 || j >= st.items.length) return;
      var tmp = st.items[i]; st.items[i] = st.items[j]; st.items[j] = tmp; save(); paintList();
      var nb = el.list.querySelector('[data-id="' + id + '"] .' + (c.contains('sck-up') ? 'sck-up' : 'sck-dn'));
      if (nb && !nb.disabled) nb.focus(); else { nb = el.list.querySelector('[data-id="' + id + '"] .sck-tools button:not([disabled])'); if (nb) nb.focus(); }
    }
    else if (c.contains('sck-del') && i >= 0){
      var s0 = snap(), t = st.items[i].t;
      st.items.splice(i, 1); delete st.checks[id]; save(); paintList();
      var rest = el.list.querySelectorAll('.sck-del'); (rest[Math.min(i, rest.length - 1)] || el.nw).focus();
      say('「' + t + '」 항목을 지웠어요.', s0);
    }
    else if (c.contains('sck-reset')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        var s0 = snap(); st.text = ''; st.checks = {}; st.aic = {}; st.ex = false; save(); renderAll();
        say('새 문서를 점검해요 — 글을 붙여 넣으세요. 점검 항목은 그대로예요.', s0); el.text.focus();
      });
    }
    else if (c.contains('sck-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ st = fresh(); save(); renderAll(); say('예시로 되돌렸어요.'); });
    }
    else if (c.contains('sck-undo')){
      if (!undo) return; var back = fromSaved(JSON.parse(undo)); if (!back) return;
      st = back; undo = null; renderAll(); save(); say('되돌렸어요.');
    }
  });

  // 다른 창(탭)에서 고치면 이 창도 그 내용으로
  store.onChange(function(v){
    var a = document.activeElement; if (a && root.contains(a)) a.blur();
    st = fromSaved(v) || fresh(); undo = null; renderAll();
    say(v ? '다른 창에서 고친 내용으로 바꿨어요.' : '다른 창에서 예시로 되돌렸어요.');
  });
  // 날이 바뀌면 예시 글은 새 날짜로, 해가 바뀌면 「올해」 기준도 새로
  NDT.onNewDay(function(){ if (st.ex) st.text = sampleText(); renderAll(); save(); });

  paintNote(); renderAll(); save();
});
