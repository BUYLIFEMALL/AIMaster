/* 한 장 보고 틀 — 실제로 쓰는 최소 기능판 (R1)
   · 받는 사람·제목·날짜(여는 날)·보고자 → ① 결론(한두 문장, 맨 위에 크게) ② 근거 최대 3개 ③ 요청(+ 기한) ④ (선택) 걱정되는 점·다른 방법
   · 칸마다 도움말 — 결론이 비면 「결론부터 적어 주세요」, 100자가 넘으면 「한 문장으로 줄여 보세요」, 요청이 비면 「무엇을 해 달라는 보고인지 적어 주세요」,
     근거에 숫자가 하나도 없으면 가볍게 안내
   · A4 한 장 미리 보기 — 인쇄와 같은 크기(A4 · 공통 인쇄 여백 14mm → 안쪽 688×1017px)로 그린 뒤 칸 폭에 맞게 줄여 보여 줌.
     안쪽 높이가 넘치면 「한 장을 넘어요」 + 2쪽으로 넘어가는 자리(빨간 점선) · 「실제 크기」로 크게 보기
   · 메신저용 복사([보고] 제목 / 결론 / 근거 1) 2) 3) / 요청(기한)) · 인쇄 · PDF 저장(NDT.print — 파일 이름 = 보고_제목_날짜)
   · 쓰던 보고는 이 브라우저에 자동 저장(다른 창과 맞춤) · 「보관하기」로 최근 10개 모아 두고 불러오기·지우기(보관한 보고는 고치는 대로 함께 저장)
   · 새 보고(받는 사람·보고자는 남김, 되돌리기) · 예시로 되돌리기(보관함은 그대로) · 예시는 여는 날 기준 날짜 */
NDT.register('one-page-report', function(root, NDT){
  var store = NDT.store('one-page-report');
  var MAXF = 80, MAXC = 400, MAXR = 300, MAXA = 400, MAXK = 1500, MAXS = 10, LONG = 100;
  var PAGE_W = 794, PAGE_H = 1123, PAD = 53, BODY_H = PAGE_H - PAD * 2;   // 96dpi 화면 픽셀 — A4 210×297mm, 여백 14mm
  var E = NDT.esc;

  function T(s){ return String(s == null ? '' : s).trim(); }
  function cl(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function clm(s, n){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/\n{3,}/g, '\n\n').slice(0, n); }
  function one(s){ return T(s).replace(/\s*\n\s*/g, ' '); }
  function today(){ return NDT.dayKey(NDT.now()); }
  function okKey(k){ return /^\d{4}-\d{2}-\d{2}$/.test(k || '') ? k : ''; }
  function longKo(k){ var p = k.split('-'); return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일'; }
  // 기한 글 — 보고 날짜(없으면 오늘)와 해가 다르면 「2027년 」을 앞에(연말에 「1월 4일」만 보이면 헷갈림)
  function dueKo(k, long){ var y = (st.cur.date || today()).slice(0, 4); return (k.slice(0, 4) !== y ? k.slice(0, 4) + '년 ' : '') + NDT.dateKo(k, long); }
  function hasNum(s){ return /[0-9０-９]/.test(s); }
  function dup(o){ return JSON.parse(JSON.stringify(o)); }
  function short(s, n){ s = T(s); return s.length > n ? s.slice(0, n) + '…' : s; }

  // ── 내용 ──
  function mk(x){
    x = x && typeof x === 'object' ? x : {};
    var r = Array.isArray(x.r) ? x.r : [];
    return {
      sid: typeof x.sid === 'string' && /^[a-z0-9]{1,24}$/.test(x.sid) ? x.sid : NDT.uid(),
      to: cl(x.to, MAXF), title: cl(x.title, MAXF), date: okKey(x.date), from: cl(x.from, MAXF),
      concl: cl(x.concl, MAXC), r: [0, 1, 2].map(function(i){ return cl(r[i], MAXR); }),
      ask: clm(x.ask, MAXA), due: okKey(x.due), risk: clm(x.risk, MAXK)
    };
  }
  function blank(keep){ keep = keep || {}; return mk({ to: keep.to, from: keep.from, date: today() }); }
  function weekday(k){ var p = k.split('-'), w = new Date(+p[0], +p[1] - 1, +p[2]).getDay(); return w === 6 ? NDT.addDays(k, 2) : w === 0 ? NDT.addDays(k, 1) : k; }   // 토·일이면 다음 월요일
  function sample(){
    var t = today();
    return mk({
      to: '영업지원팀 준호 팀장님', title: '견적서 공용 양식 사용 승인 요청', date: t, from: '영업지원팀 민지',
      concl: '다음 주부터 팀 견적서를 공용 양식 하나로 통일하면, 거래처 회신이 평균 하루 빨라집니다.',
      r: [
        '지난달 견적 42건 중 15건(36%)이 사람마다 양식이 달라, 다시 확인하느라 하루 이상 늦었습니다.',
        '2주 동안 공용 양식으로 시범 운영해 보니 평균 회신 시간이 2.1일에서 1.2일로 줄었습니다.',
        '추가 비용은 들지 않고, 팀원 안내는 주간 회의 때 20분이면 충분합니다.'
      ],
      ask: '공용 견적 양식 사용을 승인해 주시면, 다음 주간 회의 때 팀원에게 안내하고 바로 적용하겠습니다.',   // 기한(월요일일 수 있음)과 「다음 주 월요일부터」가 겹쳐 보이지 않게
      due: weekday(NDT.addDays(t, 2)),
      risk: '거래처가 따로 요구하는 양식은 예외로 두겠습니다. 한 달 뒤 회신 시간을 다시 재서 보고드리겠습니다.'
    });
  }
  function fresh(){ return { cur: sample(), ex: true, saved: [] }; }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.cur || typeof s.cur !== 'object') return null;
    var seen = {}, saved = [];
    (Array.isArray(s.saved) ? s.saved : []).forEach(function(x){
      if (!x || typeof x !== 'object' || !x.d || typeof x.d !== 'object' || saved.length >= MAXS) return;
      var d = mk(x.d); if (seen[d.sid]) return; seen[d.sid] = 1;
      saved.push({ at: Number(x.at) || 0, d: d });
    });
    var cur = mk(s.cur), ex = !!s.ex;
    if (ex){ var sm = sample(); sm.sid = cur.sid; cur = sm; }   // 예시는 늘 여는 날 기준 날짜로
    return { cur: cur, ex: ex, saved: saved };
  }
  var st = fromSaved(store.get(null)) || fresh(), undo = null, saveOk = true;
  function idx(sid){ for (var i = 0; i < st.saved.length; i++) if (st.saved[i].d.sid === sid) return i; return -1; }
  function snap(){ return JSON.stringify({ cur: st.cur, ex: st.ex, saved: st.saved }); }
  function save(){
    var i = idx(st.cur.sid);
    if (i >= 0){ st.saved[i].d = dup(st.cur); st.saved[i].at = NDT.now(); }   // 보관한 보고는 고치는 대로 함께
    var ok = store.set({ v: 1, cur: st.cur, ex: st.ex || undefined, saved: st.saved });
    if (ok !== saveOk){ saveOk = ok; paintNote(); }
    return ok;
  }

  // ── 글로 만들기 (메신저용) ──
  function msgText(){
    var c = st.cur, L = [], rs = c.r.map(T).filter(Boolean), ask = one(c.ask), risk = one(c.risk);
    L.push('[보고] ' + (T(c.title) || '(제목 없음)'));
    L.push('결론: ' + (T(c.concl) || '(결론 없음)'));
    if (rs.length){ L.push('근거:'); rs.forEach(function(r, i){ L.push((i + 1) + ') ' + r); }); }
    if (ask || c.due) L.push('요청: ' + (ask || '(요청 없음)') + (c.due ? ' (' + dueKo(c.due) + '까지)' : ''));
    if (risk) L.push('걱정되는 점: ' + risk);
    if (T(c.from)) L.push('- ' + T(c.from));
    return L.join('\n');
  }
  function fileName(){
    var t = T(st.cur.title).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 30).trim();
    return '보고' + (t ? '_' + t : '') + '_' + (st.cur.date || today());
  }

  // ── 화면 ──
  var IDP = 'opr' + NDT.uid().slice(0, 6);
  root.innerHTML =
    '<p class="opr-ex ndt-noprint" hidden>예시 보고가 들어 있어요 — 내 내용으로 바꿔 쓰거나 「새 보고」로 비우고 시작하세요.</p>' +
    '<div class="opr-grid">' +
      '<div class="opr-form ndt-noprint">' +
        '<div class="opr-two">' +
          '<label class="opr-f"><span class="ndt-k">받는 사람</span><input class="ndt-in" data-k="to" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 영업지원팀 팀장님"></label>' +
          '<label class="opr-f"><span class="ndt-k">보고자</span><input class="ndt-in" data-k="from" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 영업지원팀 민지"></label>' +
        '</div>' +
        '<div class="opr-two opr-tw">' +
          '<label class="opr-f"><span class="ndt-k">제목</span><input class="ndt-in" data-k="title" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 견적서 양식 통일 승인 요청"></label>' +
          '<label class="opr-f"><span class="ndt-k">날짜</span><input type="date" class="ndt-in" data-k="date" aria-label="보고 날짜"></label>' +
        '</div>' +
        '<div class="opr-sec opr-s1">' +
          '<div class="opr-sh"><label class="opr-st" for="' + IDP + 'c"><b class="opr-no" aria-hidden="true">1</b>결론 <small>한두 문장 · 맨 위에 크게 들어가요</small></label><span class="opr-cnt" aria-hidden="true"></span></div>' +
          '<textarea class="ndt-in opr-ta opr-big" id="' + IDP + 'c" data-k="concl" rows="2" maxlength="' + MAXC + '" aria-describedby="' + IDP + 'hc" placeholder="예: 다음 주부터 견적서 양식을 하나로 통일하면 회신이 하루 빨라집니다."></textarea>' +
          '<p class="opr-help" id="' + IDP + 'hc" data-h="concl"></p>' +
        '</div>' +
        '<div class="opr-sec">' +
          '<div class="opr-sh"><p class="opr-st"><b class="opr-no" aria-hidden="true">2</b>근거 <small>최대 3개 · 숫자를 넣으면 좋아요</small></p></div>' +
          [0, 1, 2].map(function(i){
            return '<div class="opr-ri"><span class="opr-rn" aria-hidden="true">' + (i + 1) + ')</span><textarea class="ndt-in opr-ta" data-k="r' + i + '" rows="1" maxlength="' + MAXR + '" aria-label="근거 ' + (i + 1) + '"' +
              (i === 0 ? ' aria-describedby="' + IDP + 'hr" placeholder="예: 지난달 견적 42건 중 15건(36%)이 늦었습니다."' : ' placeholder="(선택) 근거 ' + (i + 1) + '"') + '></textarea></div>';
          }).join('') +
          '<p class="opr-help" id="' + IDP + 'hr" data-h="r"></p>' +
        '</div>' +
        '<div class="opr-sec">' +
          '<div class="opr-sh"><label class="opr-st" for="' + IDP + 'a"><b class="opr-no" aria-hidden="true">3</b>요청 <small>무엇을 결정·승인해 주시면 되는지</small></label></div>' +
          '<textarea class="ndt-in opr-ta" id="' + IDP + 'a" data-k="ask" rows="2" maxlength="' + MAXA + '" aria-describedby="' + IDP + 'ha" placeholder="예: 공용 양식 사용을 승인해 주시면 다음 주부터 적용하겠습니다."></textarea>' +
          '<div class="opr-due"><label class="opr-dl" for="' + IDP + 'd">기한</label><input type="date" class="ndt-in" id="' + IDP + 'd" data-k="due"><span class="opr-dd"></span></div>' +
          '<p class="opr-help" id="' + IDP + 'ha" data-h="ask"></p>' +
        '</div>' +
        '<div class="opr-sec">' +
          '<div class="opr-sh"><label class="opr-st" for="' + IDP + 'k"><b class="opr-no" aria-hidden="true">4</b>걱정되는 점·다른 방법 <small>(선택)</small></label></div>' +
          '<textarea class="ndt-in opr-ta" id="' + IDP + 'k" data-k="risk" rows="2" maxlength="' + MAXK + '" placeholder="예: 거래처 전용 양식은 예외로 두고, 한 달 뒤 다시 보고드리겠습니다."></textarea>' +
        '</div>' +
      '</div>' +
      '<div class="opr-view">' +
        '<div class="opr-vh ndt-noprint"><p class="ndt-k">A4 미리 보기</p><span class="opr-fit"></span><button type="button" class="ndt-btn sm ghost opr-zoom" aria-pressed="false">실제 크기</button></div>' +
        '<div class="opr-frame"><div class="opr-page" aria-label="보고서 미리 보기"><div class="opr-in"></div><p class="opr-cut ndt-noprint" hidden><span>여기서 2쪽으로 넘어가요</span></p></div></div>' +
        '<div class="opr-acts ndt-noprint"><button type="button" class="ndt-btn acc opr-print">인쇄 · PDF 저장</button><button type="button" class="ndt-btn opr-copy">메신저용 복사</button><button type="button" class="ndt-btn opr-keep">보관하기</button></div>' +
        '<div class="opr-fbw ndt-noprint"></div>' +
        '<p class="opr-msg ndt-noprint" aria-live="polite"></p>' +
      '</div>' +
    '</div>' +
    '<div class="opr-box ndt-noprint"><p class="ndt-k">보관한 보고 <small class="ndt-muted">최근 ' + MAXS + '개 · 누르면 불러와요</small></p><ul class="opr-saved" aria-label="보관한 보고"></ul></div>' +
    '<div class="ndt-row opr-foot ndt-noprint"><button type="button" class="ndt-btn sm ghost opr-new">새 보고</button><button type="button" class="ndt-btn sm ghost opr-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted opr-note ndt-noprint"></p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.opr-ex'), inner: $('.opr-in'), page: $('.opr-page'), frame: $('.opr-frame'), cut: $('.opr-cut'), fit: $('.opr-fit'), zoom: $('.opr-zoom'),
    cnt: $('.opr-cnt'), dd: $('.opr-dd'), msg: $('.opr-msg'), fbw: $('.opr-fbw'), keep: $('.opr-keep'), saved: $('.opr-saved'), note: $('.opr-note') };

  function paintNote(){
    el.note.textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요 · 인쇄 창에서 「PDF로 저장」을 고르면 파일로 남아요.'
      : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 창을 닫기 전에 「인쇄 · PDF 저장」이나 「메신저용 복사」로 남겨 두세요.';
    el.note.classList.toggle('opr-warn', !saveOk);
  }
  function fit(t){ if (!t || !t.getClientRects().length) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
  function fitAll(){ Array.prototype.forEach.call(root.querySelectorAll('.opr-ta'), fit); }

  // ── 미리 보기 ──
  function ph(v, p){ v = T(v); return v ? E(v) : '<span class="opr-ph">' + p + '</span>'; }
  function sheet(){
    var c = st.cur, rs = c.r.map(T).filter(Boolean);
    return '<p class="opr-s-ex"' + (st.ex ? '' : ' hidden') + '>⚠ 예시 내용이 남아 있어요 — 내 내용으로 고친 뒤 다시 인쇄하세요.</p>' +
      '<div class="opr-s-head"><p class="opr-s-kind">보 고</p><p class="opr-s-title">' + ph(c.title, '(제목)') + '</p>' +
        '<div class="opr-s-meta"><span><b>받는 사람</b>' + ph(c.to, '(받는 사람)') + '</span><span><b>보고자</b>' + ph(c.from, '(보고자)') + '</span>' +
        '<span><b>날짜</b>' + (c.date ? longKo(c.date) : '<span class="opr-ph">(날짜)</span>') + '</span></div></div>' +
      '<div class="opr-s-concl"><p class="opr-s-k">결론</p><p class="opr-s-cv">' + ph(c.concl, '결론을 한두 문장으로 적어 주세요') + '</p></div>' +
      '<div class="opr-s-sec"><p class="opr-s-k">근거</p>' + (rs.length ? '<ol class="opr-s-ol">' + rs.map(function(r, i){
        return '<li><b class="opr-s-n">' + (i + 1) + '</b><span>' + E(r) + '</span></li>';
      }).join('') + '</ol>' : '<p class="opr-s-p"><span class="opr-ph">근거를 1~3개 적어 주세요</span></p>') + '</div>' +
      '<div class="opr-s-sec opr-s-req"><p class="opr-s-k">요청</p><p class="opr-s-p">' + ph(c.ask, '무엇을 결정·승인해 주시면 되는지 적어 주세요') + '</p>' +
        (c.due ? '<p class="opr-s-due">기한 · <b>' + E(dueKo(c.due, true)) + '까지</b></p>' : '') + '</div>' +
      (T(c.risk) ? '<div class="opr-s-sec"><p class="opr-s-k">걱정되는 점 · 다른 방법</p><p class="opr-s-p">' + E(T(c.risk)) + '</p></div>' : '');
  }
  var over = false, zoom = false, lastOver = null;
  function layout(){
    var w = el.frame.clientWidth; if (!w) return;
    var h = el.inner.offsetHeight;
    over = h > BODY_H + 1;
    var ph2 = over ? h + PAD * 2 : PAGE_H, s = zoom ? 1 : w / PAGE_W;
    el.page.style.height = ph2 + 'px';
    el.page.style.transform = zoom ? 'none' : 'scale(' + s + ')';
    el.frame.style.height = zoom ? '' : Math.ceil(ph2 * s) + 'px';
    el.cut.hidden = !over;
    el.fit.textContent = over ? '한 장을 넘어요' : '한 장 안에 들어가요';
    el.fit.className = 'opr-fit ' + (over ? 'bad' : 'ok');
    if (lastOver !== null && lastOver !== over) NDT.say(over ? '한 장을 넘어요. 근거나 걱정되는 점을 줄여 보세요.' : '다시 한 장 안에 들어가요.');
    lastOver = over;
  }

  // ── 도움말 ──
  function setHelp(k, kind, text){
    var p = root.querySelector('[data-h="' + k + '"]'); if (!p) return;
    if (p.textContent === text && p.className === 'opr-help ' + kind) return;
    p.className = 'opr-help ' + kind; p.textContent = text;
  }
  function helps(){
    var c = st.cur, n = T(c.concl).length, rs = c.r.map(T).filter(Boolean), d = c.due ? NDT.diffDays(today(), c.due) : null;
    el.cnt.textContent = n + ' / ' + LONG + '자'; el.cnt.classList.toggle('bad', n > LONG);
    if (!n) setHelp('concl', 'warn', '결론부터 적어 주세요. 바쁜 윗사람은 첫 줄을 보고 판단해요.');
    else if (n > LONG) setHelp('concl', 'warn', '한 문장으로 줄여 보세요. 지금 ' + n + '자예요(100자 안쪽이 한눈에 들어와요).');
    else setHelp('concl', 'ok', '좋아요 — 한눈에 들어오는 길이예요.');
    if (!rs.length) setHelp('r', 'info', '결론을 믿을 수 있게 하는 근거를 1~3개 적어 주세요.');
    else if (!rs.some(hasNum)) setHelp('r', 'info', '근거에 숫자(건수·금액·%·날짜)를 하나 넣으면 더 믿음이 가요.');
    else setHelp('r', '', '');
    if (!T(c.ask)) setHelp('ask', 'warn', '무엇을 해 달라는 보고인지 적어 주세요. (예: 승인해 주세요 · 둘 중 하나를 골라 주세요)');
    else if (!c.due) setHelp('ask', 'info', '언제까지 답이 필요한지 기한도 골라 주세요.');
    else if (d < 0) setHelp('ask', 'warn', '기한이 지난 날짜예요. 날짜를 다시 골라 주세요.');
    else setHelp('ask', '', '');
    el.dd.textContent = c.due ? dueKo(c.due) + '까지 · ' + (d === 0 ? '오늘' : d > 0 ? d + '일 남음' : -d + '일 지남') : '';
    el.dd.classList.toggle('bad', d != null && d < 0);
  }
  function paint(){
    el.inner.innerHTML = sheet();
    el.ex.hidden = !st.ex;
    helps(); layout();
  }

  // ── 보관함 ──
  function renderSaved(){
    var list = st.saved.slice().sort(function(a, b){ return b.at - a.at; });
    el.saved.innerHTML = list.length ? list.map(function(x){
      var d = x.d, cur = d.sid === st.cur.sid, t = T(d.title) || '(제목 없음)';
      return '<li class="opr-sv' + (cur ? ' cur' : '') + '" data-sid="' + d.sid + '">' +
        '<button type="button" class="opr-load"' + (cur ? ' aria-current="true"' : '') + '><b>' + E(t) + '</b>' +
          '<span>' + (d.date ? E(NDT.dateKo(d.date)) : '') + (T(d.to) ? ' · ' + E(short(d.to, 16)) : '') + (cur ? ' · <em>지금 쓰는 중</em>' : '') + '</span></button>' +
        '<button type="button" class="ndt-btn sm ghost opr-sdel" aria-label="「' + E(short(t, 20)) + '」 보관에서 지우기">✕</button></li>';
    }).join('') : '<li class="opr-sv-empty">아직 보관한 보고가 없어요. 「보관하기」를 누르면 여기에 모여요.</li>';
    var kept = idx(st.cur.sid) >= 0;
    el.keep.textContent = kept ? '보관됨 ✓' : '보관하기';
    el.keep.classList.toggle('opr-kept', kept);
  }
  function setVals(){
    Array.prototype.forEach.call(root.querySelectorAll('[data-k]'), function(i){
      if (document.activeElement === i) return;
      var k = i.getAttribute('data-k'); i.value = /^r[012]$/.test(k) ? st.cur.r[+k.charAt(1)] : (st.cur[k] || '');
    });
  }
  function renderAll(){ setVals(); fitAll(); paint(); renderSaved(); }

  var lastMsg = null;
  function say(msg, withUndo){
    undo = withUndo || null;
    var key = msg + (withUndo ? '\u0001' : ''); if (key === lastMsg) return; lastMsg = key;
    el.msg.innerHTML = E(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm opr-undo">되돌리기</button>' : '');
  }
  function changed(){
    if (st.ex){ st.ex = false; }
    save(); paint(); renderSaved(); say('');
  }

  // ── 입력 ──
  function onField(e){
    var t = e.target, k = t.getAttribute && t.getAttribute('data-k'); if (!k) return;
    var c = st.cur, v = t.value;
    if (k === 'date' || k === 'due'){ var nk = okKey(v); if (nk === c[k]) return; c[k] = nk; }
    else if (k === 'concl' || /^r[012]$/.test(k)){
      if (/[\r\n\t]/.test(v)){ v = v.replace(/\s*[\r\n]+\s*/g, ' ').replace(/\t+/g, ' '); t.value = v; }   // 붙여 넣은 줄바꿈·엑셀 칸 사이(탭)는 띄어쓰기로(한 줄 칸)
      if (k === 'concl') c.concl = cl(v, MAXC); else c.r[+k.charAt(1)] = cl(v, MAXR);
    }
    else if (k === 'ask' || k === 'risk') c[k] = clm(v, k === 'ask' ? MAXA : MAXK);
    else c[k] = cl(v, MAXF);
    if (t.tagName === 'TEXTAREA') fit(t);
    changed();
  }
  root.addEventListener('input', onField);
  root.addEventListener('change', function(e){ var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (k === 'date' || k === 'due') onField(e); });
  // 근거 칸에 여러 줄(엑셀 칸 여러 개·메모의 「1) … 2) …」)을 붙이면 → 첫 줄은 그 칸에, 나머지는 뒤쪽 빈 근거 칸에 한 줄씩
  //   빈 칸이 모자라면 남은 줄은 마지막으로 채운 칸 뒤에 이어 붙임(버리지 않음) · 「되돌리기」
  var RBUL = /^\s*(?:[-*•·▪■□○●▶✔]+|\(?\d{1,2}\s*[.)]|[①-⑳]|근거\s*\d?\s*[:：.)]?)\s*/;
  root.addEventListener('paste', function(e){
    var t = e.target, k = t.getAttribute && t.getAttribute('data-k'); if (!/^r[012]$/.test(k || '') || !e.clipboardData) return;
    var lines = String(e.clipboardData.getData('text/plain') || '').replace(/\r\n?/g, '\n').split('\n')
      .map(function(l){ return l.replace(/\t+/g, ' ').replace(RBUL, '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (/^(근거|이유|내용)$/.test(lines[0] || '')) lines.shift();   // 엑셀 제목 칸
    if (lines.length < 2) return;
    e.preventDefault();
    var s0 = snap(), c = st.cur, i0 = +k.charAt(1), a = t.selectionStart, b = t.selectionEnd, v = t.value;
    if (a == null){ a = b = v.length; }
    c.r[i0] = cl(v.slice(0, a) + lines.shift() + v.slice(b), MAXR);
    var last = i0, used = [i0 + 1];
    for (var j = i0 + 1; j < 3 && lines.length; j++) if (!T(c.r[j])){ c.r[j] = cl(lines.shift(), MAXR); last = j; used.push(j + 1); }
    if (lines.length) c.r[last] = cl(c.r[last] + ' ' + lines.join(' '), MAXR);
    t.value = c.r[i0];   // 쓰던 칸은 setVals 가 건너뛰므로 직접
    if (st.ex) st.ex = false;
    save(); renderAll();
    var f = root.querySelector('[data-k="r' + last + '"]'); if (f){ f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch(x){} }
    say('붙여 넣은 글을 근거 ' + used.join('·') + '에 나눠 넣었어요.' + (lines.length ? ' 근거 칸이 모자라 남은 ' + lines.length + '줄은 근거 ' + (last + 1) + '에 이어 붙였어요.' : ''), s0);
  });
  // 한 줄 칸(결론·근거)에서 Enter = 다음 칸으로
  var NEXT = { concl: 'r0', r0: 'r1', r1: 'r2', r2: 'ask' };
  root.addEventListener('keydown', function(e){
    var t = e.target, k = t.getAttribute && t.getAttribute('data-k');
    if (!k || !NEXT[k] || e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    var n = root.querySelector('[data-k="' + NEXT[k] + '"]'); if (n){ n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch(x){} }
  });

  // ── 단추 ──
  function load(sid){
    var i = idx(sid); if (i < 0) return;
    if (sid === st.cur.sid){ say('지금 쓰고 있는 보고예요.'); return; }
    var s0 = snap(), c = st.cur, lost = !st.ex && idx(c.sid) < 0 && !!(T(c.title) || T(c.concl) || c.r.some(T) || T(c.ask) || T(c.risk));
    var t = T(st.saved[i].d.title) || '(제목 없음)';
    st.cur = dup(st.saved[i].d); st.ex = false; save(); renderAll();
    say('「' + short(t, 24) + '」 보고를 불러왔어요.' + (lost ? ' 쓰던 보고는 보관하지 않았어요 — 필요하면 되돌리세요.' : ''), s0);
    NDT.say('「' + t + '」 보고를 불러왔어요.');
  }
  function keep(){
    if (idx(st.cur.sid) >= 0){ say('이미 보관돼 있어요 — 고치는 내용도 보관함에 함께 저장돼요.'); return; }
    if (!T(st.cur.title) && !T(st.cur.concl)){ say('제목이나 결론을 적은 뒤 보관해 주세요.'); return; }
    var s0 = snap(), drop = null;
    st.saved.push({ at: NDT.now(), d: dup(st.cur) });
    if (st.saved.length > MAXS){ st.saved.sort(function(a, b){ return b.at - a.at; }); drop = st.saved.pop(); }
    save(); renderSaved();
    if (drop) say('보관했어요. 보관함은 ' + MAXS + '개까지라 가장 오래된 「' + short(T(drop.d.title) || '(제목 없음)', 20) + '」은 빠졌어요.', s0);
    else say('보관했어요. 이제 고치는 내용도 보관함에 함께 저장돼요.');
    NDT.say('보관했어요.');
  }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var c = b.classList, li = b.closest('.opr-sv');
    if (c.contains('opr-print')){
      var miss = [];
      if (!T(st.cur.title)) miss.push('제목'); if (!T(st.cur.concl)) miss.push('결론'); if (!T(st.cur.ask)) miss.push('요청');
      if (st.ex) say('예시 내용이 그대로 인쇄돼요 — 인쇄 미리 보기 맨 위 빨간 줄을 보고, 고친 뒤 다시 인쇄하세요.');
      else if (over) say('한 장을 넘어요 — 2쪽으로 나뉘어 인쇄돼요. 근거나 걱정되는 점을 줄여 보세요.');
      else if (miss.length) say('비어 있는 칸이 있어요: ' + miss.join('·') + ' — 그대로 인쇄하면 회색 자리 표시가 찍혀요.');
      NDT.print(root, fileName(), { fileName: fileName(), heading: false });
    }
    else if (c.contains('opr-copy')){
      NDT.copy(msgText(), { btn: b, okText: '복사됨', fallbackParent: el.fbw });
      var m2 = [];
      if (!T(st.cur.concl)) m2.push('결론'); if (!T(st.cur.ask)) m2.push('요청');
      if (st.ex) say('예시 내용이 그대로 복사됐어요 — 내 내용으로 바꿨는지 확인하세요.');
      else if (m2.length) say('비어 있는 칸: ' + m2.join('·') + ' — 「(결론 없음)」 같은 자리 표시가 함께 복사됐어요.');
      else say('메신저에 붙여 넣으세요. [보고] 제목 → 결론 → 근거 → 요청(기한) 순서예요.');
    }
    else if (c.contains('opr-keep')) keep();
    else if (c.contains('opr-zoom')){
      zoom = !zoom; b.setAttribute('aria-pressed', String(zoom)); b.textContent = zoom ? '한눈에 보기' : '실제 크기';
      root.classList.toggle('opr-zoomed', zoom); layout();
    }
    else if (c.contains('opr-load') && li) load(li.getAttribute('data-sid'));
    else if (c.contains('opr-sdel') && li){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){
        var i = idx(li.getAttribute('data-sid')); if (i < 0) return;
        var s0 = snap(), t = T(st.saved[i].d.title) || '(제목 없음)';
        st.saved.splice(i, 1); save(); renderSaved();
        say('「' + short(t, 24) + '」을 보관함에서 지웠어요.', s0);
      });
    }
    else if (c.contains('opr-new')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        var s0 = snap(), ex = st.ex;
        st.cur = blank(ex ? null : st.cur); st.ex = false; save(); renderAll();
        say(ex ? '새 보고를 시작해요.' : '새 보고를 시작해요 — 받는 사람·보고자는 남겨 두었어요.', s0);
        var f = root.querySelector('[data-k="title"]'); if (f) f.focus();
      });
    }
    else if (c.contains('opr-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ st.cur = sample(); st.ex = true; save(); renderAll(); say('예시로 되돌렸어요. 보관한 보고는 그대로예요.'); });
    }
    else if (c.contains('opr-undo')){
      if (!undo) return;
      var back = fromSaved(JSON.parse(undo)); if (!back) return;
      st = back; undo = null; save(); renderAll(); say('되돌렸어요.');
    }
  });

  // 다른 창(탭)에서 고치면 이 창도 그 내용으로
  store.onChange(function(v){
    var a = document.activeElement; if (a && root.contains(a)) a.blur();
    st = fromSaved(v) || fresh(); undo = null; renderAll();
    say(v ? '다른 창에서 고친 내용으로 바꿨어요.' : '다른 창에서 예시로 되돌렸어요.');
  });
  // 날이 바뀌면: 예시는 새 날짜로, 기한의 남은 날 다시 세기
  NDT.onNewDay(function(){ if (st.ex){ var sid = st.cur.sid; st.cur = sample(); st.cur.sid = sid; save(); renderAll(); } else paint(); });
  // 카드 폭·글꼴이 바뀌면 미리 보기 크기와 칸 높이 다시 맞추기
  if (window.ResizeObserver){
    var lastW = 0;
    new ResizeObserver(function(){
      var w = root.clientWidth; if (w && w !== lastW){ lastW = w; requestAnimationFrame(fitAll); }
      requestAnimationFrame(layout);
    }).observe(root);
    new ResizeObserver(function(){ requestAnimationFrame(layout); }).observe(el.inner);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ fitAll(); layout(); });

  paintNote(); renderAll();
});
