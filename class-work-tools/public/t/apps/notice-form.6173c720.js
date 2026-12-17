/* 공문·안내문 양식기 — 실제로 쓰는 최소 기능판
   · 모드 2개 — ① 공문: 기관명·수신·(경유)·제목·본문 항목(1. 2. / 아래 가. 나. — 번호 자동)·붙임 목록·발신 명의·시행 번호·일자
                 → 공문 모양 미리 보기 · 본문 끝 「  끝.」 자동, 붙임이 있으면 붙임 마지막 줄 뒤에 「  끝.」
               ② 안내문: 제목·인사·일시·장소·대상·준비물·문의·보내는 곳·날짜 → 「아래」 항목 번호 자동 · 비운 항목은 빠짐
   · 인쇄 · PDF 저장(NDT.print — 파일 이름 = 공문_제목_날짜) · 글 복사(메일·메신저 본문용)
   · 본문 항목: Enter = 다음 항목 · 빈 항목에서 ⌫ = 지우기 · → / ← 로 아래 항목(가.)·위 항목(1.) · 여러 줄 붙여넣기는 「1.」「가.」를 읽어 나눠 넣기
   · 적은 내용은 이 브라우저에만 저장(다른 탭과 맞춤) · 새로 쓰기(기관명·발신 명의는 남김, 되돌리기) · 예시로 되돌리기
   · 공문 모양은 흔히 쓰는 모양 — 기관 규정이 있으면 그 규정을 따르도록 안내 */
NDT.register('notice-form', function(root, NDT){
  var store = NDT.store('notice-form');
  var MAXI = 30, MAXA = 10, MAXT = 500, MAXF = 100, KO = '가나다라마바사아자차카타파하';
  var AN_KEYS = [['when', '일시', '예: 10월 15일(목) 오후 2시~4시'], ['where', '장소', '예: 본관 3층 교육실'], ['who', '대상', '예: 엑셀이 처음인 직원 누구나(20명)'], ['bring', '준비물', '예: 노트북'], ['ask', '문의', '예: 총무팀 BUYLIFE(내선 123)']];

  // ── 날짜 ──
  function today(){ return NDT.dayKey(NDT.now()); }
  function okKey(k){ return /^\d{4}-\d{2}-\d{2}$/.test(k || '') ? k : ''; }
  function dot(k){ var p = k.split('-'); return p[0] + '. ' + (+p[1]) + '. ' + (+p[2]) + '.'; }                // 2026. 10. 2.
  function dotW(k){ return dot(k) + NDT.dateKo(k).replace(/^[^(]*/, ''); }                                      // 2026. 10. 15.(목)
  function longKo(k){ var p = k.split('-'); return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일'; }

  // ── 내용 ──
  function cl(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function clm(s, n){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').slice(0, n); }
  function blankGw(keep){ keep = keep || {}; return { org: keep.org || '', to: '', via: '', title: '', items: [{ t: '', l: 1 }], att: [], sender: keep.sender || '', no: '', date: today() }; }
  function blankAn(keep){ keep = keep || {}; return { title: '', greet: '', when: '', where: '', who: '', bring: '', ask: '', from: keep.from || '', date: today() }; }
  function sample(){
    var t = today(), d1 = NDT.addDays(t, 13), d2 = NDT.addDays(t, 6), p1 = d1.split('-'), w1 = NDT.dateKo(d1).replace(/^[^(]*/, '');
    return {
      mode: 'gw', ex: true,
      gw: {
        org: '한빛시 평생학습센터', to: '수신자 참조', via: '', title: '직원 엑셀 기초 교육 참가 신청 안내',
        items: [
          { t: '귀 기관의 무궁한 발전을 기원합니다.', l: 1 },
          { t: '우리 센터에서는 직원의 업무 능력을 높이기 위해 아래와 같이 엑셀 기초 교육을 운영하오니, 참가를 원하는 직원이 신청할 수 있도록 협조하여 주시기 바랍니다.', l: 1 },
          { t: '일시: ' + dotW(d1) + ' 14:00~16:00', l: 2 },
          { t: '장소: 한빛시 평생학습센터 3층 교육실', l: 2 },
          { t: '대상: 엑셀이 처음인 직원 20명', l: 2 },
          { t: '신청: ' + dotW(d2).replace(/^\d{4}\. /, '') + '까지 붙임 신청서를 메일로 제출', l: 2 }
        ],
        att: ['교육 일정표 1부', '참가 신청서 1부'], sender: '한빛시 평생학습센터장', no: '평생학습팀-123', date: t
      },
      an: {
        title: '직원 엑셀 기초 교육 안내',
        greet: '안녕하세요. 업무에 꼭 필요한 엑셀 기초를 함께 익히는 교육을 아래와 같이 마련했습니다.\n관심 있는 분들의 많은 참여 바랍니다.',
        when: (+p1[1]) + '월 ' + (+p1[2]) + '일' + w1 + ' 오후 2시~4시', where: '본관 3층 교육실', who: '엑셀이 처음인 직원 누구나(20명)',
        bring: '노트북(없으면 신청할 때 알려 주세요)', ask: '총무팀 BUYLIFE(내선 123)', from: '한빛상사 총무팀', date: t
      }
    };
  }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.gw || !s.an) return null;
    var g = s.gw, a = s.an;
    var items = (Array.isArray(g.items) ? g.items : []).slice(0, MAXI).map(function(x){ return { t: cl(x && x.t, MAXT), l: x && x.l === 2 ? 2 : 1 }; });
    if (!items.length) items = [{ t: '', l: 1 }];
    items[0].l = 1;
    var o = {
      mode: s.mode === 'an' ? 'an' : 'gw', ex: !!s.ex,
      gw: { org: cl(g.org, MAXF), to: cl(g.to, MAXF), via: cl(g.via, MAXF), title: cl(g.title, MAXF), items: items,
            att: (Array.isArray(g.att) ? g.att : []).slice(0, MAXA).map(function(x){ return cl(x, MAXF); }),
            sender: cl(g.sender, MAXF), no: cl(g.no, MAXF), date: okKey(g.date) },
      an: { title: cl(a.title, MAXF), greet: clm(a.greet, MAXT), from: cl(a.from, MAXF), date: okKey(a.date) }
    };
    AN_KEYS.forEach(function(k){ o.an[k[0]] = cl(a[k[0]], MAXF); });
    return o;
  }
  var st = fromSaved(store.get(null)) || sample(), undo = null;
  function T(s){ return String(s || '').trim(); }

  // ── 번호 ──
  function nums(items){
    var a = 0, b = 0;
    return items.map(function(x, i){
      if (x.l === 2 && i > 0){ var c = KO.charAt(b) || (KO.charAt(KO.length - 1) + (b - KO.length + 2)); b++; return c + '.'; }
      a++; b = 0; return a + '.';
    });
  }
  function attLine(s){ s = T(s); return /[.。]$/.test(s) ? s : s + '.'; }

  // ── 글로 만들기 (복사용) ──
  function gwText(){
    var g = st.gw, L = [], items = g.items.filter(function(x){ return T(x.t); }), att = g.att.map(T).filter(Boolean), n = nums(items);
    L.push(T(g.org) || '(기관명)', '');
    L.push('수신  ' + T(g.to), '(경유)' + (T(g.via) ? '  ' + T(g.via) : ''), '제목  ' + (T(g.title) || '(제목)'), '');
    items.forEach(function(x, i){ L.push((x.l === 2 ? '  ' : '') + n[i] + ' ' + T(x.t) + (!att.length && i === items.length - 1 ? '  끝.' : '')); });
    if (att.length){
      L.push('');
      if (att.length === 1) L.push('붙임  ' + attLine(att[0]) + '  끝.');
      else att.forEach(function(a, i){ L.push((i ? '      ' : '붙임  ') + (i + 1) + '. ' + attLine(a) + (i === att.length - 1 ? '  끝.' : '')); });
    }
    L.push('', T(g.sender) || '(발신 명의)', '');
    L.push('시행  ' + (T(g.no) ? T(g.no) + ' ' : '') + '(' + (g.date ? dot(g.date) : '') + ')');
    return L.join('\n');
  }
  function anRows(){ var a = st.an; return AN_KEYS.filter(function(k){ return T(a[k[0]]); }).map(function(k, i){ return { n: i + 1, k: k[1], v: T(a[k[0]]) }; }); }
  function anText(){
    var a = st.an, L = [T(a.title) || '(제목)', ''];
    if (T(a.greet)) L.push(T(a.greet), '');
    var rows = anRows();
    if (rows.length){ L.push('- 아    래 -', ''); rows.forEach(function(r){ L.push(r.n + '. ' + r.k + ': ' + r.v); }); L.push(''); }
    if (a.date) L.push(longKo(a.date));
    if (T(a.from)) L.push(T(a.from));
    return L.join('\n').replace(/\n+$/, '');
  }

  // ── 화면 ──
  var E = NDT.esc, IDP = 'nf' + NDT.uid().slice(0, 6);
  function ph(v, p){ v = T(v); return v ? E(v) : '<span class="nf-ph">' + p + '</span>'; }
  root.innerHTML =
    '<div class="nf-top ndt-noprint"><div class="nf-modes" role="group" aria-label="문서 종류">' +
      '<button type="button" class="nf-mode" data-m="gw">공문</button><button type="button" class="nf-mode" data-m="an">안내문</button></div>' +
      '<p class="nf-ex" hidden>(예시) 들어 있는 내용은 예시예요 — 내 내용으로 바꿔 쓰세요.</p></div>' +
    '<div class="nf-grid">' +
      '<div class="nf-form ndt-noprint">' +
        '<div class="nf-gwf">' +
          '<label class="nf-f"><span class="ndt-k">기관명 (맨 위)</span><input class="ndt-in" data-g="org" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 한빛시 평생학습센터"></label>' +
          '<div class="nf-f"><label class="nf-lab" for="' + IDP + 'to"><span class="ndt-k">수신</span></label>' +
            '<div class="nf-inrow"><input class="ndt-in" id="' + IDP + 'to" data-g="to" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 한빛시 각 동 주민센터장">' +
            '<button type="button" class="ndt-btn sm ghost nf-q" data-q="수신자 참조">수신자 참조</button><button type="button" class="ndt-btn sm ghost nf-q" data-q="내부결재">내부결재</button></div></div>' +
          '<label class="nf-f"><span class="ndt-k">(경유) — 없으면 비워 두세요</span><input class="ndt-in" data-g="via" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 한빛시장"></label>' +
          '<label class="nf-f"><span class="ndt-k">제목</span><input class="ndt-in" data-g="title" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 직원 교육 참가 신청 안내"></label>' +
          '<div class="nf-f"><p class="ndt-k">본문 항목 <small class="ndt-muted">번호는 자동 · → 를 누르면 아래 항목(가.)</small></p><ol class="nf-items"></ol>' +
            '<div class="ndt-row"><button type="button" class="ndt-btn sm nf-addi" data-l="1">+ 항목(1.)</button><button type="button" class="ndt-btn sm nf-addi" data-l="2">+ 아래 항목(가.)</button></div></div>' +
          '<div class="nf-f"><p class="ndt-k">붙임 <small class="ndt-muted">없으면 비워 두세요 · 마지막 줄 뒤에 「끝.」이 붙어요</small></p><ol class="nf-atts"></ol>' +
            '<button type="button" class="ndt-btn sm nf-adda">+ 붙임 추가</button></div>' +
          '<label class="nf-f"><span class="ndt-k">발신 명의</span><input class="ndt-in" data-g="sender" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 한빛시 평생학습센터장"></label>' +
          '<div class="nf-two"><label class="nf-f"><span class="ndt-k">시행 번호</span><input class="ndt-in" data-g="no" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 평생학습팀-123"></label>' +
            '<label class="nf-f"><span class="ndt-k">시행 일자</span><input type="date" class="ndt-in" data-g="date" aria-label="시행 일자"></label></div>' +
        '</div>' +
        '<div class="nf-anf">' +
          '<label class="nf-f"><span class="ndt-k">제목</span><input class="ndt-in" data-a="title" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 직원 교육 안내"></label>' +
          '<label class="nf-f"><span class="ndt-k">인사·소개 글</span><textarea class="ndt-in" data-a="greet" maxlength="' + MAXT + '" rows="3" placeholder="예: 안녕하세요. 아래와 같이 교육을 마련했습니다."></textarea></label>' +
          AN_KEYS.map(function(k){ return '<label class="nf-f nf-ak"><span class="ndt-k">' + k[1] + '</span><input class="ndt-in" data-a="' + k[0] + '" maxlength="' + MAXF + '" autocomplete="off" placeholder="' + k[2] + ' (비우면 빠져요)"></label>'; }).join('') +
          '<div class="nf-two"><label class="nf-f"><span class="ndt-k">보내는 곳</span><input class="ndt-in" data-a="from" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 한빛상사 총무팀"></label>' +
            '<label class="nf-f"><span class="ndt-k">날짜</span><input type="date" class="ndt-in" data-a="date" aria-label="안내문 날짜"></label></div>' +
        '</div>' +
      '</div>' +
      '<div class="nf-view">' +
        '<p class="ndt-k nf-vh ndt-noprint">미리 보기</p>' +
        '<div class="nf-sheet nf-gws" aria-label="공문 미리 보기"></div>' +
        '<div class="nf-sheet nf-ans" aria-label="안내문 미리 보기"></div>' +
        '<div class="nf-acts ndt-noprint"><button type="button" class="ndt-btn acc nf-print">인쇄 · PDF 저장</button><button type="button" class="ndt-btn nf-copy">글 복사</button></div>' +
        '<div class="nf-fbw ndt-noprint"></div>' +
        '<p class="nf-st ndt-noprint" aria-live="polite"></p>' +
        '<p class="ndt-muted nf-rule ndt-noprint">공문 모양은 흔히 쓰는 모양(번호 1. → 가., 끝에 「끝.」)으로 맞췄어요. 기관 규정이 있으면 그 규정을 따르세요.</p>' +
      '</div>' +
    '</div>' +
    '<div class="ndt-row nf-foot ndt-noprint"><button type="button" class="ndt-btn sm ghost nf-new">새로 쓰기</button><button type="button" class="ndt-btn sm ghost nf-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted nf-note ndt-noprint">적은 내용(연락처 포함)은 이 브라우저에만 저장돼요 · 인쇄 창에서 「PDF로 저장」을 고르면 파일로 남아요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.nf-ex'), gwf: $('.nf-gwf'), anf: $('.nf-anf'), items: $('.nf-items'), atts: $('.nf-atts'), gws: $('.nf-gws'), ans: $('.nf-ans'), st: $('.nf-st'), fbw: $('.nf-fbw') };

  function fit(t){ if (!t || !t.getClientRects().length) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
  function renderItems(){
    var n = nums(st.gw.items);
    el.items.innerHTML = st.gw.items.map(function(x, i){
      var lab = '본문 ' + n[i] + ' 항목';
      return '<li class="nf-it' + (x.l === 2 ? ' sub' : '') + '"><span class="nf-n" aria-hidden="true">' + n[i] + '</span>' +
        '<textarea class="ndt-in nf-iin" rows="1" maxlength="' + MAXT + '" data-i="' + i + '" aria-label="' + lab + '"' + (i === 0 ? ' placeholder="내용을 적으세요 · Enter = 다음 항목"' : '') + '>' + E(x.t) + '</textarea>' +
        '<button type="button" class="ndt-btn sm ghost nf-lv" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + (x.l === 2 ? lab + '을 위 항목(1.)으로 내기' : lab + '을 아래 항목(가.)으로 들이기') + '">' + (x.l === 2 ? '←' : '→') + '</button>' +
        '<button type="button" class="ndt-btn sm ghost nf-di" data-i="' + i + '" aria-label="' + lab + ' 지우기">✕</button></li>';
    }).join('');
    Array.prototype.forEach.call(el.items.querySelectorAll('.nf-iin'), fit);
  }
  function renderAtts(){
    el.atts.innerHTML = st.gw.att.map(function(a, i){
      return '<li><span class="nf-n" aria-hidden="true">' + (i + 1) + '.</span><input class="ndt-in nf-ain" data-i="' + i + '" maxlength="' + MAXF + '" autocomplete="off" value="' + E(a) + '" aria-label="붙임 ' + (i + 1) + '번" placeholder="예: 신청서 1부">' +
        '<button type="button" class="ndt-btn sm ghost nf-da" data-i="' + i + '" aria-label="붙임 ' + (i + 1) + '번 지우기">✕</button></li>';
    }).join('');
  }
  function paintGw(){
    var g = st.gw, items = g.items.filter(function(x){ return T(x.t); }), att = g.att.map(T).filter(Boolean), n = nums(items);
    var end = '<span class="nf-end">&nbsp;&nbsp;끝.</span>';
    el.gws.innerHTML =
      '<p class="nf-s-ex"' + (st.ex ? '' : ' hidden') + '>⚠ 예시 내용이 남아 있어요 — 고친 뒤 다시 인쇄하세요.</p>' +
      '<p class="nf-org">' + ph(g.org, '(기관명)') + '</p>' +
      '<div class="nf-hd"><span class="nf-hk">수신</span><span class="nf-hv">' + E(T(g.to)) + '</span>' +
        '<span class="nf-hk">(경유)</span><span class="nf-hv">' + E(T(g.via)) + '</span>' +
        '<span class="nf-hk">제목</span><span class="nf-hv nf-ttl">' + ph(g.title, '(제목)') + '</span></div>' +
      '<div class="nf-body">' + (items.length ? items.map(function(x, i){
        return '<p class="nf-p' + (x.l === 2 ? ' sub' : '') + '"><span class="nf-pn">' + n[i] + '</span> ' + E(T(x.t)) + (!att.length && i === items.length - 1 ? end : '') + '</p>';
      }).join('') : '<p class="nf-p"><span class="nf-ph">(본문 항목을 적어 주세요)</span></p>') + '</div>' +
      (att.length ? '<div class="nf-att"><span class="nf-ak2">붙임</span><div>' + att.map(function(a, i){
        return '<p>' + (att.length > 1 ? (i + 1) + '. ' : '') + E(attLine(a)) + (i === att.length - 1 ? end : '') + '</p>';
      }).join('') + '</div></div>' : '') +
      '<p class="nf-sender">' + ph(g.sender, '(발신 명의)') + '</p>' +
      '<p class="nf-run"><span class="nf-hk">시행</span> ' + E(T(g.no)) + ' (' + (g.date ? dot(g.date) : '<span class="nf-ph">일자</span>') + ')</p>';
  }
  function paintAn(){
    var a = st.an, rows = anRows();
    el.ans.innerHTML =
      '<p class="nf-s-ex"' + (st.ex ? '' : ' hidden') + '>⚠ 예시 내용이 남아 있어요 — 고친 뒤 다시 인쇄하세요.</p>' +
      '<p class="nf-atl">' + ph(a.title, '(제목)') + '</p>' +
      (T(a.greet) ? '<p class="nf-greet">' + E(T(a.greet)) + '</p>' : '') +
      (rows.length ? '<p class="nf-below">- 아 래 -</p><div class="nf-arows">' + rows.map(function(r){
        return '<p class="nf-ar"><span class="nf-pn">' + r.n + '.</span> <b>' + r.k + '</b> : ' + E(r.v) + '</p>';
      }).join('') + '</div>' : '<p class="nf-greet"><span class="nf-ph">(일시·장소 같은 항목을 적으면 「아래」 목록으로 들어가요)</span></p>') +
      '<p class="nf-adate">' + (a.date ? longKo(a.date) : '') + '</p>' +
      '<p class="nf-from">' + E(T(a.from)) + '</p>';
  }
  function paintMode(){
    var gw = st.mode === 'gw';
    Array.prototype.forEach.call(root.querySelectorAll('.nf-mode'), function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-m') === st.mode); });
    el.gwf.hidden = !gw; el.gws.hidden = !gw; el.anf.hidden = gw; el.ans.hidden = gw;
    el.ex.hidden = !st.ex;
  }
  function paint(){ if (st.mode === 'gw') paintGw(); else paintAn(); }
  function setVals(){
    Array.prototype.forEach.call(root.querySelectorAll('[data-g]'), function(i){ if (document.activeElement !== i) i.value = st.gw[i.getAttribute('data-g')] || ''; });
    Array.prototype.forEach.call(root.querySelectorAll('[data-a]'), function(i){ if (document.activeElement !== i) i.value = st.an[i.getAttribute('data-a')] || ''; });
    fit(root.querySelector('[data-a="greet"]'));
  }
  function renderAll(){ paintMode(); setVals(); renderItems(); renderAtts(); paintGw(); paintAn(); }
  var lastSay = null;
  function say(msg, withUndo){
    var key = msg + (withUndo ? '\u0001' : ''); if (key === lastSay) return; lastSay = key;
    el.st.innerHTML = E(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm nf-undo">되돌리기</button>' : '');
  }
  function save(){
    var ok = store.set({ v: 1, mode: st.mode, gw: st.gw, an: st.an, ex: st.ex || undefined });
    if (!ok) say('이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참) — 창을 닫기 전에 「글 복사」로 옮겨 두세요.');
    return ok;
  }
  function changed(){
    if (st.ex){ st.ex = false; el.ex.hidden = true; }
    undo = null; save(); paint(); say('');
  }
  function snap(){ return JSON.stringify({ mode: st.mode, gw: st.gw, an: st.an, ex: st.ex }); }
  function focusItem(i, pos){
    var t = el.items.querySelectorAll('.nf-iin')[i]; if (!t) return;
    t.focus(); var p = pos == null ? t.value.length : Math.max(0, Math.min(pos, t.value.length));
    try { t.setSelectionRange(p, p); } catch(e){}
  }

  // ── 입력 ──
  root.addEventListener('input', function(e){
    var t = e.target, k;
    if ((k = t.getAttribute('data-g'))){ st.gw[k] = k === 'date' ? okKey(t.value) : cl(t.value, MAXF); changed(); return; }
    if ((k = t.getAttribute('data-a'))){ st.an[k] = k === 'date' ? okKey(t.value) : k === 'greet' ? clm(t.value, MAXT) : cl(t.value, MAXF); if (k === 'greet') fit(t); changed(); return; }
    if (t.classList.contains('nf-ain')){ st.gw.att[+t.getAttribute('data-i')] = cl(t.value, MAXF); changed(); return; }
    if (t.classList.contains('nf-iin')){
      var i = +t.getAttribute('data-i'), v = t.value;
      if (v.indexOf('\n') >= 0){   // 휴대폰 자판의 줄바꿈 → 커서 자리에서 항목 나누기
        var s = t.selectionStart; v = v.replace(/\n/g, '');
        if (st.gw.items.length >= MAXI){ t.value = v; st.gw.items[i].t = cl(v, MAXT); say('본문 항목은 ' + MAXI + '개까지예요.'); changed(); return; }
        var pos = Math.max(0, s - 1);
        st.gw.items[i].t = v.slice(0, pos); st.gw.items.splice(i + 1, 0, { t: v.slice(pos), l: st.gw.items[i].l });
        renderItems(); focusItem(i + 1, 0); changed(); return;
      }
      st.gw.items[i].t = cl(v, MAXT); fit(t); changed();
    }
  });
  root.addEventListener('change', function(e){ var k = e.target.getAttribute && (e.target.getAttribute('data-g') === 'date' ? 'g' : e.target.getAttribute('data-a') === 'date' ? 'a' : ''); if (k){ (k === 'g' ? st.gw : st.an).date = okKey(e.target.value); changed(); } });
  root.addEventListener('keydown', function(e){
    var t = e.target; if (!t.classList) return;
    if (e.isComposing || e.keyCode === 229) return;
    if (t.classList.contains('nf-iin')){
      var i = +t.getAttribute('data-i'), list = st.gw.items;
      if (e.key === 'Enter'){
        e.preventDefault();
        if (list.length >= MAXI){ say('본문 항목은 ' + MAXI + '개까지예요.'); return; }
        var s = t.selectionStart, en = t.selectionEnd, v = t.value;
        list[i].t = v.slice(0, s); list.splice(i + 1, 0, { t: v.slice(en), l: list[i].l });
        renderItems(); focusItem(i + 1, 0); changed();
      } else if (e.key === 'Backspace' && !t.value && list.length > 1 && t.selectionStart === 0){
        e.preventDefault();
        list.splice(i, 1); list[0].l = 1; renderItems(); focusItem(Math.max(0, i - 1)); changed();
      }
    } else if (t.classList.contains('nf-ain') && e.key === 'Enter'){
      e.preventDefault(); addAtt(+t.getAttribute('data-i') + 1);
    }
  });
  // 여러 줄 붙여넣기: 「1.」은 위 항목, 「가.」는 아래 항목, 나머지는 지금 항목과 같은 단계 · 「끝.」은 떼기
  root.addEventListener('paste', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('nf-iin')) return;
    var txt = e.clipboardData ? e.clipboardData.getData('text') : '';
    if (!/[\r\n]/.test(txt)) return;
    e.preventDefault();
    var i = +t.getAttribute('data-i'), list = st.gw.items, cur = list[i].l;
    var rows = txt.replace(/\r\n?/g, '\n').split('\n').map(function(line){
      var s = line.replace(/\s+끝\.\s*$/, '').trim(), l = cur, m;
      if (!s || s === '끝.') return null;
      if ((m = /^\d{1,2}[.)]\s*/.exec(s))){ l = 1; s = s.slice(m[0].length); }
      else if ((m = /^[가-하][.)]\s*/.exec(s))){ l = 2; s = s.slice(m[0].length); }
      return { t: cl(s, MAXT), l: l };
    }).filter(Boolean);
    if (!rows.length) return;
    var before = t.value.slice(0, t.selectionStart), after = t.value.slice(t.selectionEnd);
    var room = MAXI - list.length + 1, put = rows.slice(0, room);
    put[0] = { t: cl(before + put[0].t, MAXT), l: before ? cur : put[0].l };
    put[put.length - 1].t = cl(put[put.length - 1].t + after, MAXT);
    Array.prototype.splice.apply(list, [i, 1].concat(put)); list[0].l = 1;
    renderItems(); focusItem(i + put.length - 1); changed();
    say(rows.length > room ? '본문 항목은 ' + MAXI + '개까지라 ' + (rows.length - room) + '줄은 넣지 못했어요.' : '붙여 넣은 ' + put.length + '줄을 항목으로 나눠 넣었어요(번호는 자동).');
  });
  function addAtt(at){
    var a = st.gw.att;
    if (a.length >= MAXA){ say('붙임은 ' + MAXA + '개까지예요.'); return; }
    if (at == null) at = a.length;
    if (a[at - 1] === '' && at === a.length){ var last = el.atts.querySelectorAll('.nf-ain')[at - 1]; if (last) last.focus(); return; }
    a.splice(at, 0, ''); renderAtts(); save(); paint();
    var x = el.atts.querySelectorAll('.nf-ain')[at]; if (x) x.focus();
  }

  // ── 단추 ──
  function emptyNeed(){
    var miss = [];
    if (st.mode === 'gw'){ var g = st.gw; if (!T(g.org)) miss.push('기관명'); if (!T(g.title)) miss.push('제목'); if (!g.items.some(function(x){ return T(x.t); })) miss.push('본문'); if (!T(g.sender)) miss.push('발신 명의'); }
    else { var a = st.an; if (!T(a.title)) miss.push('제목'); if (!anRows().length) miss.push('일시·장소 같은 항목'); }
    return miss;
  }
  function fileName(){
    var t = T(st.mode === 'gw' ? st.gw.title : st.an.title).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 30).trim();
    var d = (st.mode === 'gw' ? st.gw.date : st.an.date) || today();
    return (st.mode === 'gw' ? '공문' : '안내문') + (t ? '_' + t : '') + '_' + d;
  }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var i = +b.getAttribute('data-i'), list = st.gw.items;
    if (b.classList.contains('nf-mode')){ var m = b.getAttribute('data-m'); if (m === st.mode) return; st.mode = m; paintMode(); paint(); save(); say(''); NDT.say((m === 'gw' ? '공문' : '안내문') + ' 쓰기로 바꿨어요'); }
    else if (b.classList.contains('nf-q')){ st.gw.to = b.getAttribute('data-q'); setVals(); changed(); }
    else if (b.classList.contains('nf-addi')){
      if (list.length >= MAXI){ say('본문 항목은 ' + MAXI + '개까지예요.'); return; }
      var l = +b.getAttribute('data-l') === 2 ? 2 : 1;
      if (list.length === 1 && !T(list[0].t)){ focusItem(0); return; }
      list.push({ t: '', l: l }); list[0].l = 1; renderItems(); focusItem(list.length - 1); save();
    }
    else if (b.classList.contains('nf-lv')){ if (i === 0) return; list[i].l = list[i].l === 2 ? 1 : 2; renderItems(); changed(); var nb = el.items.querySelectorAll('.nf-lv')[i]; if (nb) nb.focus(); }
    else if (b.classList.contains('nf-di')){
      var gone = T(list[i].t), s0 = snap();
      if (list.length > 1) list.splice(i, 1); else list[0] = { t: '', l: 1 };
      list[0].l = 1; renderItems(); focusItem(Math.min(i, list.length - 1)); changed();
      if (gone){ undo = s0; say('「' + (gone.length > 20 ? gone.slice(0, 20) + '…' : gone) + '」 항목을 지웠어요.', true); }
    }
    else if (b.classList.contains('nf-adda')) addAtt();
    else if (b.classList.contains('nf-da')){ st.gw.att.splice(i, 1); renderAtts(); changed(); }
    else if (b.classList.contains('nf-print')){
      var miss = emptyNeed();
      if (st.ex) say('예시 내용이 그대로 인쇄돼요 — 인쇄 미리 보기 맨 위 빨간 줄을 보고, 고친 뒤 다시 인쇄하세요.');
      else if (miss.length) say('비어 있는 칸이 있어요: ' + miss.join('·') + ' — 그대로 인쇄하면 회색 자리 표시가 찍혀요.');
      NDT.print(root, fileName(), { fileName: fileName(), heading: false });
    }
    else if (b.classList.contains('nf-copy')){
      var miss2 = emptyNeed();
      NDT.copy(st.mode === 'gw' ? gwText() : anText(), { btn: b, okText: '복사됨', fallbackParent: el.fbw });
      if (st.ex) say('예시 내용이 그대로 복사됐어요 — 내 내용으로 바꿨는지 확인하세요.');
      else if (miss2.length) say('비어 있는 칸: ' + miss2.join('·') + ' — 「(제목)」 같은 자리 표시가 함께 복사됐어요.');
    }
    else if (b.classList.contains('nf-new')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        var s1 = snap(), ex = st.ex;
        if (st.mode === 'gw') st.gw = blankGw(ex ? null : st.gw); else st.an = blankAn(ex ? null : st.an);
        if (ex){ st.ex = false; if (st.mode === 'gw') st.an = blankAn(); else st.gw = blankGw(); }
        renderAll(); save(); undo = s1;
        say('비웠어요' + (ex ? '.' : (st.mode === 'gw' ? ' — 기관명·발신 명의는 남겨 두었어요.' : ' — 보내는 곳은 남겨 두었어요.')), true);
        var f = root.querySelector(st.mode === 'gw' ? '[data-g="title"]' : '[data-a="title"]'); if (f) f.focus();
      });
    }
    else if (b.classList.contains('nf-undo')){ if (!undo) return; st = fromSaved(JSON.parse(undo)) || st; undo = null; renderAll(); save(); say('되돌렸어요.'); }
    else if (b.classList.contains('nf-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ var m = st.mode; st = sample(); st.mode = m; store.clear(); undo = null; renderAll(); say('예시로 되돌렸어요.'); });
    }
  });
  // 다른 창(탭)에서 고치면 이 창도 그 내용으로
  store.onChange(function(v){
    var a = document.activeElement; if (a && root.contains(a)) a.blur();
    st = fromSaved(v) || sample(); undo = null; renderAll();
    say(v ? '다른 창에서 고친 내용으로 바꿨어요.' : '다른 창에서 예시로 되돌렸어요.');
  });
  // 카드 폭이 바뀌면 항목 칸 높이 다시 맞추기
  if (window.ResizeObserver){
    var lastW = 0;
    new ResizeObserver(function(){
      var w = root.clientWidth; if (!w || w === lastW) return; lastW = w;
      requestAnimationFrame(function(){ Array.prototype.forEach.call(root.querySelectorAll('.nf-iin, [data-a="greet"]'), fit); });
    }).observe(root);
  }

  renderAll();
});
