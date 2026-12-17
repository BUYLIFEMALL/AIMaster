/* 영업 일지 취합기 — 실제로 쓰는 최소 기능판
   여러 사람의 일지 글(단톡방·메일)을 통째로 붙여넣기 → 줄마다 읽기
     머리 줄: 「[김영업] 12/8」「김영업 / 12월 8일(월)」「■ 김영업 12.8」 → 담당자·날짜
     날짜만 있는 줄: 「12/9(화)」 → 날짜만 바꿈 · 카톡 줄 「[김영업] [오후 6:02] 내용」 → 담당자 + 내용 줄
     내용 줄: 「거래처: 한 일 → 다음 할 일」「거래처 - 한 일 / 다음: …」 (앞 글머리표 -·•·1. 는 지움)
   엑셀 표(첫 줄에 담당·거래처 칸 이름)도 그대로 읽음
   → 표 · 담당자별(일지 날짜 수·건수·거래처 수) · 거래처별(접촉 횟수·마지막 날) · 다음 할 일 모음 · 못 읽은 줄
   CSV · 다음 할 일 복사 · 인쇄 · 내 브라우저 저장 */
NDT.register('sales-log-merge', function(root, NDT){
  var store = NDT.store('sales-log-merge');
  var MAXL = 20000, SHOW = 400;
  function today(){ return NDT.dayKey(NDT.now()); }
  function md(key){ var p = key.split('-'); return (+p[1]) + '/' + (+p[2]); }
  function sampleText(){
    var t = today(), d = function(n){ return NDT.addDays(t, -n); }, w = function(k){ return NDT.dateKo(k).replace(/^\d+\/\d+/, ''); };
    return [
      '[(예시) 김영업] ' + md(d(2)) + w(d(2)),
      '- 한빛푸드 본사: 신제품 매운 소스 시식 → 다음: 단가 견적 보내기',
      '- 들녘마트: 행사 매대 위치 확인 / 다음: 행사 물량 확정 전화',
      '',
      '[(예시) 이영업] ' + md(d(2)) + w(d(2)),
      '1. 바른식자재 - 미수금 정리 협의 → 다음: 입금 날짜 다시 확인',
      '2. 온누리 급식 - 납품 불량 1건 사과 방문',
      '',
      '[(예시) 김영업] ' + md(d(1)) + w(d(1)),
      '- 소담 프랜차이즈: 메뉴 개발 미팅, 샘플 2종 요청 → 다음: 샘플 발송',
      '- 한빛푸드 본사: 견적 전달 완료 → 다음: 회신 받기',
      '',
      '(예시) 박영업 / ' + md(d(1)),
      '• 새봄 베이커리: 버터 소스 재주문 받음',
      '• 하늘 도시락: 단가 인하 요청 들음 → 다음: 팀장님께 보고',
      '오늘도 수고 많으셨습니다',
      '',
      '[(예시) 이영업] ' + md(d(1)) + w(d(1)),
      '- 바른식자재: 입금 날짜 확인(다음 주 수요일) → 다음: 입금 확인'
    ].join('\n');
  }
  function sample(){ return { text: sampleText(), who: '' }; }
  function load(){ var s = store.get(null); if (!s || typeof s.text !== 'string') return sample(); return { text: s.text, who: String(s.who || '') }; }
  var S = load(), saveOk = true, R = null, tmr = 0;
  function save(){ saveOk = store.set(S); paintNote(); }

  // ── 날짜 읽기 → YYYY-MM-DD (연도 없으면 올해, 두 달 넘게 앞이면 작년) ──
  var DATE_RE = /(?:(\d{4})\s*[.\-\/년]\s*)?(\d{1,2})\s*(?:[.\-\/]|월)\s*(\d{1,2})\s*(?:일)?\.?/;
  function toKey(m){
    var y = m[1] ? +m[1] : +today().slice(0, 4), mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    var k = y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    if (!m[1] && NDT.diffDays(today(), k) > 60) k = (y - 1) + k.slice(4);
    return k;
  }
  var WEEK = /\(?\s*[월화수목금토일](?:요일)?\s*\)?/g;
  var BULLET = /^\s*(?:[-–—•·*▪◦○●▶▷►✓✔☞]+|\d{1,2}\s*[.)]|[①-⑳])\s*/;
  var NEXT_RE = /\s*(?:→|->|=>|⇒|\/\s*다음(?:\s*할\s*일)?\s*[:：]?|[(（]\s*다음(?:\s*할\s*일)?\s*[:：]|다음(?:\s*할\s*일)?\s*[:：])\s*/;
  function cleanNext(s){ return s.replace(/^\s*다음(?:\s*할\s*일)?\s*[:：]\s*/, '').replace(/[)）]\s*$/, '').trim(); }
  function nameOk(s){ return /^[(（]?[가-힣A-Za-z()（） ]{2,14}$/.test(s) && !/[:：]/.test(s); }
  function parseLine(content, cur, out, raw){
    var c = content.replace(BULLET, '').trim(), sep = -1, sl = 0, m;
    var m1 = /\s*[:：]\s*/.exec(c), m2 = /\s+[-–—]\s+/.exec(c);
    if (m1 && (!m2 || m1.index < m2.index)){ sep = m1.index; sl = m1[0].length; } else if (m2){ sep = m2.index; sl = m2[0].length; }
    if (sep <= 0 || sep > 30 || /^다음/.test(c)){ out.bad.push(raw); return; }
    var co = c.slice(0, sep).trim(), rest = c.slice(sep + sl).trim(), act = rest, nxt = '';
    if ((m = NEXT_RE.exec(rest))){ act = rest.slice(0, m.index).trim(); nxt = cleanNext(rest.slice(m.index + m[0].length)); }
    out.items.push({ who: cur.who || '(이름 없음)', d: cur.d, co: co.slice(0, 40), act: act.slice(0, 200), nxt: nxt.slice(0, 200) });
  }
  function parseText(text){
    var out = { items: [], bad: [] }, lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').slice(0, MAXL);
    // 엑셀 표(탭)이고 첫 줄에 칸 이름이 있으면 표로 읽기
    if (lines[0] && lines[0].indexOf('\t') >= 0){
      var tb = NDT.parseTable(text), h = tb[0].map(function(x){ return String(x).replace(/\s+/g, ''); });
      var fi = function(re){ for (var j = 0; j < h.length; j++) if (re.test(h[j])) return j; return -1; };
      var iw = fi(/(담당|작성자|이름|성명)/), idt = fi(/(날짜|일자|방문일|작성일)/), ic = fi(/(거래처|고객|업체|방문처)/), ia = fi(/(한일|내용|활동|업무)/), inx = fi(/(다음|후속|계획|예정)/);
      if (ic >= 0 && (ia >= 0 || inx >= 0)){
        tb.slice(1).forEach(function(r){
          var dm = DATE_RE.exec(String(r[idt] || '')), co = String(r[ic] || '').trim();
          if (!co){ out.bad.push(r.join(' | ')); return; }
          out.items.push({ who: String(r[iw] || '').trim() || '(이름 없음)', d: dm ? toKey(dm) : '', co: co.slice(0, 40), act: String(r[ia] || '').trim().slice(0, 200), nxt: inx >= 0 ? String(r[inx] || '').trim().slice(0, 200) : '' });
        });
        out.table = true; return out;
      }
    }
    var cur = { who: '', d: '' };
    lines.forEach(function(raw){
      var line = raw.trim(); if (!line) return;
      var m = /^\[([^\]]{1,20})\]\s*(.*)$/.exec(line);
      if (m && !/^(오전|오후)\s*\d/.test(m[1])){
        var rest = m[2].replace(/^\[(?:오전|오후)\s*\d{1,2}:\d{2}\]\s*/, '');
        cur.who = m[1].trim();
        var dm = DATE_RE.exec(rest);
        if (dm && rest.replace(dm[0], '').replace(WEEK, '').replace(/[\s,·\/|]+/g, '') === ''){ cur.d = toKey(dm); return; }
        if (!rest){ return; }
        parseLine(rest, cur, out, raw); return;
      }
      var dm2 = DATE_RE.exec(line);
      if (dm2 && !/[:：]/.test(line.replace(/\d{1,2}:\d{2}/g, ''))){
        var left = line.replace(dm2[0], '').replace(WEEK, '').replace(/^[\s■□◆◇#*=\-–—]+/, '').replace(/[\s,·\/|\-–—=]+$/, '').replace(/[\s,·\/|]+[\s,·\/|]*$/, '').trim();
        left = left.replace(/\s*[\/|·,]\s*$/, '').trim();
        if (left === ''){ cur.d = toKey(dm2); return; }
        if (nameOk(left)){ cur.who = left.trim(); cur.d = toKey(dm2); return; }
      }
      parseLine(line, cur, out, raw);
    });
    return out;
  }
  function analyze(){
    var p = parseText(S.text), items = p.items;
    var byWho = Object.create(null), whoL = [], byCo = Object.create(null), coL = [];
    items.forEach(function(x){
      var w = byWho[x.who] || (byWho[x.who] = (whoL.push(x.who), { n: x.who, days: {}, c: 0, cos: {}, last: '' }));
      w.c++; if (x.d) w.days[x.d] = 1; w.cos[x.co.replace(/\s+/g, '')] = 1; if (x.d > w.last) w.last = x.d;
      var k = x.co.replace(/\s+/g, '').toLowerCase();
      var c = byCo[k] || (byCo[k] = (coL.push(k), { n: x.co, c: 0, who: {}, last: '' }));
      c.c++; c.who[x.who] = 1; if (x.d > c.last) c.last = x.d;
    });
    R = { items: items, bad: p.bad, table: p.table,
      who: whoL.map(function(n){ var w = byWho[n]; return { n: n, days: Object.keys(w.days).length, c: w.c, cos: Object.keys(w.cos).length, last: w.last }; }),
      co: coL.map(function(k){ return byCo[k]; }).sort(function(a, b){ return b.c - a.c || (b.last > a.last ? 1 : -1); }),
      next: items.filter(function(x){ return x.nxt; }) };
    if (S.who && !byWho[S.who]) S.who = '';
  }
  function dk(k){ return k ? NDT.dateKo(k) : '날짜 없음'; }

  root.innerHTML =
    '<div class="sl-in ndt-noprint">' +
      '<div class="sl-ph"><p class="sl-help">단톡방·메일의 일지 글을 통째로 복사해 붙여 넣으세요. <b>「[이름] 날짜」</b> 줄 아래 <b>「거래처: 한 일 → 다음 할 일」</b> 꼴이면 표로 나눠요. 엑셀 표(담당·날짜·거래처·한 일·다음 할 일)도 돼요.</p>' +
        '<button type="button" class="ndt-btn sm ghost sl-clear">비우기</button></div>' +
      '<textarea class="ndt-in sl-text" rows="8" spellcheck="false" aria-label="일지 글 붙여넣기"></textarea>' +
    '</div>' +
    '<div class="sl-out">' +
      '<p class="sl-stat" aria-live="polite"></p>' +
      '<div class="sl-cols"><section class="sl-box"><h4>담당자별</h4><div class="sl-tw"><table class="sl-who"><thead><tr><th>담당자</th><th class="sl-r">일지 날짜</th><th class="sl-r">적은 건</th><th class="sl-r">거래처</th><th>마지막</th></tr></thead><tbody></tbody></table></div></section>' +
        '<section class="sl-box"><h4>거래처별 접촉</h4><div class="sl-tw sl-short"><table class="sl-co"><thead><tr><th>거래처</th><th class="sl-r">횟수</th><th>담당</th><th>마지막</th></tr></thead><tbody></tbody></table></div></section></div>' +
      '<section class="sl-box"><h4>다음 할 일 모음</h4><ul class="sl-next"></ul></section>' +
      '<section class="sl-box"><div class="sl-bh"><h4>일지 표</h4><label class="ndt-noprint"><span class="ndt-k">담당자</span> <select class="ndt-in sl-whosel"></select></label></div>' +
        '<div class="sl-tw sl-main"><table class="sl-t"><thead><tr><th>담당자</th><th>날짜</th><th>거래처</th><th>한 일</th><th>다음 할 일</th></tr></thead><tbody></tbody></table></div></section>' +
      '<details class="sl-bad ndt-noprint"><summary></summary><ul></ul><p class="ndt-muted">「거래처: 내용」처럼 앞에 거래처와 「:」나 「 - 」를 넣으면 표로 들어가요. 인사말 같은 줄은 그냥 두면 돼요.</p></details>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri sl-csv">엑셀(CSV)로 저장</button>' +
      '<button type="button" class="ndt-btn sl-copy">다음 할 일 복사</button>' +
      '<button type="button" class="ndt-btn sl-print">인쇄</button>' +
      '<button type="button" class="ndt-btn ghost sl-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sl-note ndt-noprint"></p><div class="sl-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var ta = $('.sl-text');

  function paintNote(){ $('.sl-note').textContent = saveOk ? '붙여 넣은 글은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 정리는 그대로 돼요.'; }
  function paint(){
    analyze();
    var none = !R.items.length;
    $('.sl-stat').innerHTML = none ? (S.text.trim() ? '표로 나눌 줄을 찾지 못했어요. 아래 「못 읽은 줄」을 확인해 주세요.' : '일지 글을 붙여 넣으면 여기 표가 나와요.')
      : '담당자 <b>' + R.who.length + '</b>명 · 적은 건 <b>' + R.items.length + '</b>개 · 거래처 <b>' + R.co.length + '</b>곳 · 다음 할 일 <b>' + R.next.length + '</b>개' + (R.table ? ' (엑셀 표로 읽음)' : '');
    root.querySelector('.sl-who tbody').innerHTML = R.who.map(function(w){ return '<tr><td class="sl-b">' + NDT.esc(w.n) + '</td><td class="sl-r">' + w.days + '일</td><td class="sl-r">' + w.c + '</td><td class="sl-r">' + w.cos + '</td><td>' + (w.last ? NDT.dateKo(w.last) : '—') + '</td></tr>'; }).join('');
    root.querySelector('.sl-co tbody').innerHTML = R.co.map(function(c){ return '<tr><td class="sl-b">' + NDT.esc(c.n) + '</td><td class="sl-r">' + c.c + '</td><td>' + NDT.esc(Object.keys(c.who).join(', ')) + '</td><td>' + (c.last ? NDT.dateKo(c.last) : '—') + '</td></tr>'; }).join('');
    $('.sl-next').innerHTML = R.next.length ? R.next.map(function(x){ return '<li><b>' + NDT.esc(x.co) + '</b> ' + NDT.esc(x.nxt) + ' <small>' + NDT.esc(x.who) + ' · ' + dk(x.d) + '</small></li>'; }).join('') : '<li class="sl-none">다음 할 일이 적힌 줄이 없어요.</li>';
    var sel = $('.sl-whosel');
    sel.innerHTML = '<option value="">모두</option>' + R.who.map(function(w){ return '<option' + (S.who === w.n ? ' selected' : '') + '>' + NDT.esc(w.n) + '</option>'; }).join('');
    var rows = R.items.filter(function(x){ return !S.who || x.who === S.who; });
    root.querySelector('.sl-t tbody').innerHTML = rows.slice(0, SHOW).map(function(x){ return '<tr><td class="sl-b">' + NDT.esc(x.who) + '</td><td class="sl-nw">' + dk(x.d) + '</td><td class="sl-b">' + NDT.esc(x.co) + '</td><td>' + NDT.esc(x.act) + '</td><td>' + (x.nxt ? NDT.esc(x.nxt) : '<span class="sl-dim">—</span>') + '</td></tr>'; }).join('');
    var bad = $('.sl-bad'); bad.hidden = !R.bad.length;
    bad.querySelector('summary').textContent = '표로 못 나눈 줄 ' + R.bad.length + '개 보기';
    bad.querySelector('ul').innerHTML = R.bad.slice(0, 100).map(function(l){ return '<li>' + NDT.esc(l) + '</li>'; }).join('');
    $('.sl-csv').disabled = none; $('.sl-print').disabled = none; $('.sl-copy').disabled = !R.next.length;
  }
  function nextText(){
    var L = ['[다음 할 일] ' + R.next.length + '개'];
    R.next.forEach(function(x){ L.push('- ' + x.co + ': ' + x.nxt + ' (' + x.who + (x.d ? ' · ' + NDT.dateKo(x.d) : '') + ')'); });
    return L.join('\n');
  }

  ta.addEventListener('input', function(){ S.text = ta.value; clearTimeout(tmr); tmr = setTimeout(function(){ paint(); save(); }, S.text.length > 30000 ? 250 : 0); });
  $('.sl-whosel').addEventListener('change', function(){ S.who = this.value; paint(); save(); });
  $('.sl-clear').addEventListener('click', function(){ if (!S.text){ ta.focus(); return; } NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.text = ''; ta.value = ''; paint(); save(); ta.focus(); }); });
  $('.sl-csv').addEventListener('click', function(){
    var rows = [['담당자', '날짜', '거래처', '한 일', '다음 할 일']];
    R.items.forEach(function(x){ rows.push([x.who, x.d, x.co, x.act, x.nxt]); });
    NDT.csv('영업일지_취합_' + today() + '.csv', rows, { text: [0, 2, 3, 4] });
  });
  $('.sl-copy').addEventListener('click', function(){ NDT.copy(nextText(), { btn: this, fallbackParent: $('.sl-fbw') }); });
  $('.sl-print').addEventListener('click', function(){ NDT.print(root, '영업 일지 취합'); });
  $('.sl-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; ta.value = S.text; paint(); paintNote(); }); });
  store.onChange(function(){ S = load(); ta.value = S.text; paint(); });

  ta.value = S.text; paint(); paintNote();
});
