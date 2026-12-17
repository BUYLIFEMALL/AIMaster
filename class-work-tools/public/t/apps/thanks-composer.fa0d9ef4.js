/* 감사 인사 문구 조립기 — 실제로 쓰는 최소 기능판
   · 상황 5가지(거래·구매 감사 · 오래 함께한 고객 연말 인사 · 도와준 협력처 답례 · 선물·물품 받은 답례 · 행사 참석 감사)
   · 칸: 받는 분 · 함께한 기간 · 받은 것/도움 · 그 덕분에 생긴 일(쓰인 곳·결과 숫자) · 다음 소식 · 보내는 사람
   · 형식 3가지(문자 · 메일 · 손편지 카드) × 말투 3단계(친근 · 보통 · 정중) — 정해진 규칙으로 조립(인공지능 호출 없음)
   · 「덕분에 생긴 일」이 비면 «구체적인 한 줄이 있으면 마음이 더 전해져요»
   · 받는 분 명단(이름·받은 것·생긴 일)을 붙여 넣으면 한 사람씩 이름을 바꿔 여러 통 → 넘기며 복사
   · 복사 · 이 브라우저에만 저장 · 새로 쓰기 · 예시로 되돌리기 */
NDT.register('thanks-composer', function(root, NDT){
  var store = NDT.store('thanks-composer');
  var MAXF = 40, MAXL = 120, MAXLIST = 4000, MAXP = 100;
  var SITS = [
    { k: 'deal', t: '거래·구매 감사' }, { k: 'year', t: '연말 인사(오랜 고객)' }, { k: 'partner', t: '협력처 답례' },
    { k: 'gift', t: '선물·물품 답례' }, { k: 'event', t: '행사 참석 감사' }
  ];
  var FMTS = [{ k: 'sms', t: '문자' }, { k: 'mail', t: '메일' }, { k: 'card', t: '손편지 카드' }];
  var LEVELS = [
    { t: '친근', d: '오래 알고 지낸 분 — 「~요!」' },
    { t: '보통', d: '거래처·고객 — 「~습니다」' },
    { t: '정중', d: '윗분·처음 인사드리는 분 — 더 공손하게' }
  ];
  // 상황마다 「받은 것」 칸 이름·예시
  var GOT = {
    deal:    { l: '거래·구매한 것', ph: '예: 사무용 의자 20개 주문' },
    year:    { l: '올해 기억에 남는 일', ph: '예: 바쁜 연말에도 매달 찾아 주신 일' },
    partner: { l: '받은 도움', ph: '예: 급한 인쇄 일정을 하루 당겨 주신 일' },
    gift:    { l: '받은 선물·물품', ph: '예: 귤 한 상자' },
    event:   { l: '행사 이름', ph: '예: 신제품 설명회' }
  };
  var FB = { deal: '고객님', year: '고객님', partner: '담당자님', gift: '담당자님', event: '고객님' };

  function cl(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n || MAXF); }
  function T(s){ return String(s || '').trim(); }
  function pick(arr, k, def){ return arr.some(function(x){ return x.k === k; }) ? k : def; }
  function blank(){ return { sit: 'deal', fmt: 'sms', level: 1, to: '', period: '', got: '', result: '', next: '', from: '' }; }
  function sample(){
    return {
      d: { sit: 'deal', fmt: 'card', level: 1, to: '박지훈 대표님', period: '3년', got: '사무용 의자 20개 주문', result: '직원 20명이 하루 종일 편하게 앉아 일하게 됐어요',
           next: '1월에 새로 나오는 책상 소식을 가장 먼저 알려 드릴게요', from: '한빛 가구 김서연' },
      list: '박지훈 대표님\t사무용 의자 20개 주문\n최유진 원장님\t대기실 소파 2개 주문\t대기실이 한결 넓어 보인다는 말씀을 들었어요\n정우성 팀장님\t회의실 책상 6개 주문',
      multi: false, idx: 0, ex: true
    };
  }
  var FIELDS = ['to', 'period', 'got', 'result', 'next', 'from'];
  function fixD(d){
    var o = blank(); if (!d || typeof d !== 'object') return o;
    o.sit = pick(SITS, d.sit, 'deal'); o.fmt = pick(FMTS, d.fmt, 'sms');
    var lv = Number(d.level); o.level = lv === 0 || lv === 2 ? lv : 1;
    FIELDS.forEach(function(f){ o[f] = cl(d[f], f === 'result' || f === 'next' || f === 'got' ? MAXL : MAXF); });
    return o;
  }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.d) return null;
    return { d: fixD(s.d), list: String(s.list || '').slice(0, MAXLIST), multi: !!s.multi, idx: Math.max(0, Number(s.idx) || 0), ex: !!s.ex };
  }
  var st = fromSaved(store.get(null)) || sample(), undo = null;

  // ── 조립 규칙 ──
  function end(s, lv){
    s = T(s).replace(/[.!~。]+$/, '');
    if (!s) return '';
    return s + (lv === 0 && /요$/.test(s) ? '!' : '.');
  }
  function callOf(to, sit){ var n = T(to); if (!n) return FB[sit]; return /님$/.test(n) ? n : n + '님'; }
  function per(p){ return T(p).replace(/\s*(째|동안|간)$/, ''); }
  function compose(d, over){
    over = over || {};
    var sit = d.sit, lv = d.level, fmt = d.fmt;
    // 명단 줄에 그 분만의 「받은 것」이 있으면 위 칸의 「생긴 일」은 빌려 쓰지 않음(다른 분 결과가 섞이지 않게)
    var own = T(over.got) && T(over.got) !== T(d.got);
    var to = over.to != null ? over.to : d.to, got = T(over.got || d.got), result = T(over.result || (own ? '' : d.result));
    var C = callOf(to, sit), P = per(d.period), N = T(d.next), F = T(d.from);
    var res = result ? (/^덕분에/.test(result) ? result : '덕분에 ' + result) : '';
    var open = {
      deal:    got ? [got + ', 정말 고마워요.', got + ', 진심으로 감사드립니다.', got + '에 깊이 감사드립니다.']
                   : ['저희를 믿고 맡겨 주셔서 정말 고마워요.', '저희를 믿고 맡겨 주셔서 진심으로 감사드립니다.', '저희를 믿고 맡겨 주셔서 깊이 감사드립니다.'],
      year:    ['올 한 해도 함께해 주셔서 정말 고마워요.', '올 한 해도 함께해 주셔서 진심으로 감사드립니다.', '올 한 해도 변함없이 아껴 주셔서 깊이 감사드립니다.'],
      partner: got ? [got + ', 정말 고마웠어요.', got + ', 진심으로 감사드립니다.', got + ', 깊이 감사드립니다.']
                   : ['이번에 도와주셔서 정말 고마웠어요.', '이번에 도와주셔서 진심으로 감사드립니다.', '이번에 베풀어 주신 도움에 깊이 감사드립니다.'],
      gift:    got ? ['보내 주신 ' + got + ' 잘 받았어요. 정말 고마워요.', '보내 주신 ' + got + ' 잘 받았습니다. 진심으로 감사드립니다.', '보내 주신 ' + got + ' 감사히 받았습니다. 마음 써 주셔서 깊이 감사드립니다.']
                   : ['보내 주신 선물 잘 받았어요. 정말 고마워요.', '보내 주신 선물 잘 받았습니다. 진심으로 감사드립니다.', '보내 주신 선물 감사히 받았습니다. 마음 써 주셔서 깊이 감사드립니다.'],
      event:   got ? [got + '에 와 주셔서 정말 고마워요.', got + '에 참석해 주셔서 진심으로 감사드립니다.', '바쁘신 가운데 ' + got + '에 참석해 주셔서 깊이 감사드립니다.']
                   : ['행사에 와 주셔서 정말 고마워요.', '행사에 참석해 주셔서 진심으로 감사드립니다.', '바쁘신 가운데 행사에 참석해 주셔서 깊이 감사드립니다.']
    }[sit][lv];
    var yearGot = sit === 'year' && got ? ['특히 ' + got + ', 잊지 않을게요.', '특히 ' + got + ', 잊지 않겠습니다.', '특히 ' + got + ', 오래 기억하겠습니다.'][lv] : '';
    var perS = P ? {
      deal:    [P + ' 동안 꾸준히 찾아 주셔서 더 고마워요.', P + ' 동안 꾸준히 찾아 주셔서 더욱 감사합니다.', '어느덧 ' + P + ' 동안 변함없이 찾아 주셨습니다.'],
      year:    ['벌써 ' + P + '째 함께하고 있네요.', '어느덧 ' + P + '째 함께해 주셨습니다.', '어느덧 ' + P + '째 저희와 함께해 주셨습니다.'],
      partner: [P + ' 동안 늘 든든했어요.', P + ' 동안 늘 든든하게 도와주셨습니다.', P + ' 동안 한결같이 힘이 되어 주셨습니다.'],
      gift:    [P + ' 동안 늘 챙겨 주셔서 더 고마워요.', P + ' 동안 늘 챙겨 주셔서 더욱 감사합니다.', P + ' 동안 한결같이 마음 써 주셔서 더욱 감사드립니다.'],
      event:   [P + ' 동안 함께해 주셔서 더 고마워요.', P + ' 동안 함께해 주셔서 더욱 감사합니다.', P + ' 동안 한결같이 함께해 주셔서 더욱 감사드립니다.']
    }[sit][lv] : '';
    var close = {
      deal:    ['앞으로도 잘 부탁해요!', '앞으로도 잘 부탁드립니다.', '앞으로도 변함없이 정성껏 모시겠습니다.'],
      year:    ['새해 복 많이 받으세요!', '새해 복 많이 받으시고 늘 건강하세요.', '새해에도 건강과 행복이 가득하시길 바랍니다.'],
      partner: ['저희가 도울 일 있으면 꼭 말해 주세요.', '저희가 도울 일이 있으면 언제든 말씀해 주세요.', '저희가 힘이 될 일이 있으면 언제든 말씀해 주십시오.'],
      gift:    ['마음까지 잘 받았어요.', '보내 주신 마음 오래 기억하겠습니다.', '베풀어 주신 마음 오래 간직하겠습니다.'],
      event:   ['다음에 또 만나요!', '다음 자리에서 또 뵙기를 바랍니다.', '다음 자리에서 다시 뵙기를 고대하겠습니다.']
    }[sit][lv];
    var resS = end(res, lv), nextS = end(N, lv);
    if (fmt === 'sms'){
      var L = [(F ? '[' + F + '] ' : '') + C + ', ' + open];
      if (sit === 'year' && perS) L.push(perS);
      if (resS) L.push(resS);
      if (nextS) L.push(nextS);
      L.push(close);
      return { subject: '', body: L.join('\n') };
    }
    if (fmt === 'mail'){
      var sub = {
        deal: '[감사] 믿고 맡겨 주셔서 감사합니다', year: '[연말 인사] 올 한 해 감사했습니다', partner: '[감사] 도와주셔서 감사합니다',
        gift: '[감사] 보내 주신 마음 잘 받았습니다', event: '[감사] ' + (got ? got + ' ' : '') + '참석에 감사드립니다'
      }[sit];
      var M = [C + ', ' + (lv === 2 ? '안녕하십니까.' : '안녕하세요.') + (F ? '\n' + F + (lv === 0 ? '예요.' : '입니다.') : '')];
      M.push([open, perS, yearGot].filter(Boolean).join(' '));
      var mid = [resS, nextS].filter(Boolean).join(' ');
      if (mid) M.push(mid);
      M.push(close + (lv === 0 ? '' : '\n' + ['', '감사합니다.', '다시 한번 깊이 감사드립니다.'][lv]));
      if (F) M.push(lv === 0 ? F : F + ' 드림');
      return { subject: sub, body: M.join('\n\n') };
    }
    // 손편지 카드 — 짧은 줄, 받는 분께 / 보내는 사람 드림
    var K = [C + '께', ''];
    K.push(open);
    if (perS) K.push(perS);
    if (yearGot) K.push(yearGot);
    if (resS) K.push(resS);
    if (nextS) K.push(nextS);
    K.push(close, '');
    K.push(F ? F + ' 드림' : '');
    return { subject: '', body: K.join('\n').replace(/\n+$/, '') };
  }
  function fullText(m){ return (m.subject ? '제목: ' + m.subject + '\n\n' : '') + m.body; }
  function bytes(s){ var n = 0; s = String(s || ''); for (var i = 0; i < s.length; i++){ var c = s.charCodeAt(i); if (c >= 0xD800 && c <= 0xDBFF){ i++; n += 2; } else n += c < 128 ? 1 : 2; } return n; }

  // ── 명단 읽기: 이름 · 받은 것 · (생긴 일) — 엑셀에서 복사한 표·쉼표·줄마다 ──
  function people(){
    var rows = NDT.parseTable(st.list || '');
    var out = [];
    rows.forEach(function(r, i){
      var n = cl(T(r[0]), MAXF); if (!n) return;
      if (i === 0 && /^(이름|성함|받는\s*분)$/.test(n)) return;   // 머리줄 건너뛰기
      out.push({ to: n, got: cl(T(r[1] || ''), MAXL), result: cl(T(r[2] || ''), MAXL) });
    });
    return out.slice(0, MAXP);
  }

  // ── 화면 ──
  var IDP = 'tk' + NDT.uid().slice(0, 6);
  function fld(f, label, ph, cls){
    return '<label class="tk-f tk-' + f + (cls ? ' ' + cls : '') + '"><span class="ndt-k">' + label + '</span><input class="ndt-in" data-f="' + f + '" maxlength="' + (f === 'result' || f === 'next' || f === 'got' ? MAXL : MAXF) + '" autocomplete="off" placeholder="' + ph + '"></label>';
  }
  root.innerHTML =
    '<p class="tk-ex" hidden>(예시) 들어 있는 내용은 예시예요 — 받는 분·받은 것·생긴 일을 내 것으로 바꿔 쓰세요.</p>' +
    '<div class="tk-f"><p class="ndt-k">상황</p><div class="tk-sits" role="radiogroup" aria-label="상황">' +
      SITS.map(function(s){ return '<button type="button" class="tk-sit" role="radio" data-k="' + s.k + '">' + s.t + '</button>'; }).join('') + '</div></div>' +
    '<div class="tk-f"><p class="ndt-k">형식</p><div class="tk-fmts" role="radiogroup" aria-label="형식">' +
      FMTS.map(function(s){ return '<button type="button" class="tk-fmt" role="radio" data-k="' + s.k + '">' + s.t + '</button>'; }).join('') + '</div></div>' +
    '<div class="tk-f"><p class="ndt-k">말투</p><div class="tk-lvs" role="radiogroup" aria-label="말투">' +
      LEVELS.map(function(l, i){ return '<button type="button" class="tk-lv" role="radio" data-lv="' + i + '">' + l.t + '</button>'; }).join('') + '</div><p class="tk-lvd ndt-muted"></p></div>' +
    '<div class="tk-two">' + fld('to', '받는 분', '예: 박지훈 대표님') + fld('period', '함께한 기간', '예: 3년 · 6개월') + '</div>' +
    fld('got', '받은 것', '') +
    '<label class="tk-f tk-result"><span class="ndt-k">그 덕분에 생긴 일 <small>(쓰인 곳·결과 숫자)</small></span><input class="ndt-in" data-f="result" maxlength="' + MAXL + '" autocomplete="off" placeholder="예: 직원 20명이 하루 종일 편하게 앉아 일하게 됐어요"></label>' +
    '<p class="tk-nudge" hidden>💡 구체적인 한 줄이 있으면 마음이 더 전해져요 — 받은 것이 어디에 쓰였는지, 무엇이 달라졌는지(숫자면 더 좋아요) 적어 보세요.</p>' +
    fld('next', '다음 소식 (선택)', '예: 1월에 새 제품 소식을 먼저 알려 드릴게요') +
    fld('from', '보내는 사람', '예: 한빛 가구 김서연') +
    '<details class="tk-list"><summary>받는 분 명단으로 여러 통 만들기 <small class="tk-ln"></small></summary>' +
      '<label class="tk-switch"><input type="checkbox" class="tk-multi"> <span>명단대로 한 사람씩 만들기</span></label>' +
      '<textarea class="ndt-in tk-lt" rows="4" maxlength="' + MAXLIST + '" aria-label="받는 분 명단" placeholder="한 줄에 한 분 · 엑셀에서 칸째 복사해도 돼요&#10;이름[탭 또는 쉼표]받은 것[탭 또는 쉼표]생긴 일(선택)&#10;예: 최유진 원장님, 대기실 소파 2개 주문"></textarea>' +
      '<p class="ndt-muted tk-lh">받은 것 칸이 비면 위에 적은 받은 것·생긴 일을 그대로 써요. 받은 것이 다른 분은 생긴 일을 그 줄 셋째 칸에 적어 주세요. 명단은 이 브라우저에만 저장돼요.</p></details>' +
    '<section class="tk-out" aria-label="완성된 인사">' +
      '<div class="tk-nav" hidden><button type="button" class="ndt-btn sm ghost tk-pv" aria-label="이전 분">← 이전</button><b class="tk-pos" aria-live="polite"></b><button type="button" class="ndt-btn sm ghost tk-nx" aria-label="다음 분">다음 →</button></div>' +
      '<div class="tk-subw"><div class="tk-oh"><span class="ndt-k">제목</span><button type="button" class="ndt-btn sm tk-cs">제목 복사</button></div><p class="tk-sub"></p></div>' +
      '<div class="tk-oh"><span class="ndt-k tk-bl">본문</span><button type="button" class="ndt-btn sm tk-cb" aria-describedby="' + IDP + 'b">본문 복사</button></div>' +
      '<pre class="tk-body" id="' + IDP + 'b"></pre>' +
      '<p class="tk-len ndt-muted" aria-live="polite"></p>' +
      '<button type="button" class="ndt-btn acc tk-ca">전체 복사</button>' +
      '<button type="button" class="ndt-btn pri tk-cn" hidden>복사하고 다음 분 →</button>' +
      '<div class="tk-fbw"></div>' +
    '</section>' +
    '<p class="tk-st" aria-live="polite"></p>' +
    '<div class="ndt-row tk-foot"><button type="button" class="ndt-btn sm ghost tk-new">새로 쓰기</button><button type="button" class="ndt-btn sm ghost tk-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted tk-note">적은 내용과 명단은 이 브라우저에만 저장돼요 · 인공지능 없이 정해진 규칙으로 문장을 이어 붙여요. 손편지는 이 글을 보고 손으로 옮겨 쓰면 돼요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.tk-ex'), lvd: $('.tk-lvd'), gotL: $('.tk-got .ndt-k'), gotI: $('.tk-got input'), nudge: $('.tk-nudge'), list: $('.tk-list'), ln: $('.tk-ln'), multi: $('.tk-multi'), lt: $('.tk-lt'),
    nav: $('.tk-nav'), pos: $('.tk-pos'), subw: $('.tk-subw'), sub: $('.tk-sub'), bl: $('.tk-bl'), body: $('.tk-body'), len: $('.tk-len'), ca: $('.tk-ca'), cn: $('.tk-cn'), fbw: $('.tk-fbw'), st: $('.tk-st') };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('input[data-f]'));

  function setVal(i, v){ if (document.activeElement !== i && i.value !== v) i.value = v; }
  function radios(sel, attr, cur){ Array.prototype.forEach.call(root.querySelectorAll(sel), function(b){ var on = b.getAttribute(attr) === String(cur); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); }
  function paintChoices(){
    var d = st.d;
    radios('.tk-sit', 'data-k', d.sit); radios('.tk-fmt', 'data-k', d.fmt); radios('.tk-lv', 'data-lv', d.level);
    el.lvd.textContent = LEVELS[d.level].d;
    el.gotL.textContent = GOT[d.sit].l; el.gotI.placeholder = GOT[d.sit].ph;
    el.subw.hidden = d.fmt !== 'mail';
    el.bl.textContent = d.fmt === 'sms' ? '문자' : d.fmt === 'card' ? '카드에 옮겨 쓸 글' : '본문';
  }
  var cur = { m: null, list: [] };
  function current(){
    var ps = people();
    cur.list = ps;
    if (st.multi && ps.length){
      if (st.idx >= ps.length) st.idx = ps.length - 1;
      return compose(st.d, ps[st.idx]);
    }
    return compose(st.d);
  }
  function paintOut(){
    var d = st.d, m = current(), ps = cur.list, on = st.multi && ps.length > 0;
    cur.m = m;
    el.sub.textContent = m.subject; el.body.textContent = m.body;
    var len = m.body.replace(/\n/g, '').length;
    if (d.fmt === 'sms'){ var b = bytes(m.body); el.len.textContent = NDT.won(b) + '바이트 · ' + (b <= 90 ? '단문(90바이트 안)' : b <= 2000 ? '장문 — 단문보다 ' + NDT.won(b - 90) + '바이트 길어요' : '2,000바이트 넘음 — 줄여 주세요'); }
    else if (d.fmt === 'card') el.len.textContent = len + '자 · ' + (len < 90 ? '카드 한 장에 넉넉해요 — 한두 줄 더 적어도 좋아요' : len <= 260 ? '카드 한 장에 알맞은 길이예요' : '카드 한 장에 쓰기엔 길어요 — 다음 소식이나 기간을 빼 보세요');
    else el.len.textContent = len + '자';
    el.len.classList.toggle('tk-bad', d.fmt === 'card' && len > 260);
    var pi = on ? ps[st.idx] : null, rs = T(pi ? (pi.result || (T(pi.got) && T(pi.got) !== T(d.got) ? '' : d.result)) : d.result);
    el.nudge.hidden = !!rs;
    el.ln.textContent = ps.length ? ps.length + '명' + (st.multi ? ' · 켜짐' : '') : '';
    el.multi.checked = st.multi;
    el.nav.hidden = !on; el.cn.hidden = !on;
    if (on){ el.pos.textContent = (st.idx + 1) + ' / ' + ps.length + ' · ' + ps[st.idx].to; root.querySelector('.tk-pv').disabled = st.idx === 0; root.querySelector('.tk-nx').disabled = st.idx >= ps.length - 1; }
    el.ca.textContent = d.fmt === 'mail' ? '제목 + 본문 전체 복사' : '전체 복사';
    if (st.multi && !ps.length) say('명단이 비어 있어요 — 한 줄에 한 분씩 붙여 넣으세요.');
  }
  function renderAll(){
    inputs.forEach(function(i){ setVal(i, st.d[i.getAttribute('data-f')] || ''); });
    setVal(el.lt, st.list);
    el.ex.hidden = !st.ex;
    paintChoices(); paintOut();
  }
  var lastSay = null;
  function say(msg, withUndo){
    var key = msg + (withUndo ? '\u0001' : ''); if (key === lastSay) return; lastSay = key;
    el.st.innerHTML = NDT.esc(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm tk-undo">되돌리기</button>' : '');
  }
  function save(){
    var ok = store.set({ v: 1, d: st.d, list: st.list, multi: st.multi, idx: st.idx, ex: st.ex || undefined });
    if (!ok) say('이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참) — 창을 닫기 전에 글을 복사해 두세요.');
    return ok;
  }
  function changed(keepEx){
    if (!keepEx && st.ex){ st.ex = false; el.ex.hidden = true; }
    undo = null; save(); paintOut();
  }

  root.addEventListener('input', function(e){
    var t = e.target, f = t.getAttribute && t.getAttribute('data-f');
    if (f){ st.d[f] = cl(t.value, f === 'result' || f === 'next' || f === 'got' ? MAXL : MAXF); say(''); changed(); return; }
    if (t === el.lt){ st.list = String(t.value).slice(0, MAXLIST); st.idx = 0; say(''); changed(); }
  });
  root.addEventListener('change', function(e){
    if (e.target === el.multi){
      st.multi = el.multi.checked; st.idx = 0; changed(true);
      if (st.multi){ var n = cur.list.length; NDT.say(n ? n + '명 명단으로 만들었어요' : '명단이 비어 있어요'); if (n) say(n + '명에게 한 통씩 만들었어요 — 「복사하고 다음 분」으로 넘기며 복사하세요.'); }
      else say('한 통만 만들어요.');
    }
  });
  root.addEventListener('keydown', function(e){
    var t = e.target;
    if (e.isComposing || e.keyCode === 229) return;
    if (t.classList && (t.classList.contains('tk-sit') || t.classList.contains('tk-fmt') || t.classList.contains('tk-lv')) && /^Arrow(Left|Right|Up|Down)$/.test(e.key)){
      e.preventDefault();
      var grp = Array.prototype.slice.call(t.parentNode.children), i = grp.indexOf(t), n = grp.length;
      var to = grp[(i + (/Right|Down/.test(e.key) ? 1 : -1) + n) % n]; to.focus(); to.click();
    }
  });
  function exWarn(){ if (st.ex) say('예시 내용이 그대로 복사됐어요 — 받는 분·보내는 사람을 내 것으로 바꿨는지 확인하세요.'); }
  function go(n){ var ps = cur.list; if (!ps.length) return; st.idx = Math.max(0, Math.min(ps.length - 1, st.idx + n)); save(); paintOut(); }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('tk-sit')){ var k = pick(SITS, b.getAttribute('data-k'), 'deal'); if (st.d.sit === k) return; st.d.sit = k; paintChoices(); changed(true); NDT.say(b.textContent + '로 바꿨어요'); }
    else if (b.classList.contains('tk-fmt')){ var f = pick(FMTS, b.getAttribute('data-k'), 'sms'); if (st.d.fmt === f) return; st.d.fmt = f; paintChoices(); changed(true); NDT.say(b.textContent + ' 형식으로 바꿨어요'); }
    else if (b.classList.contains('tk-lv')){ var lv = +b.getAttribute('data-lv'); if (st.d.level === lv) return; st.d.level = lv; paintChoices(); changed(true); NDT.say(LEVELS[lv].t + ' 말투로 바꿨어요'); }
    else if (b.classList.contains('tk-pv')) go(-1);
    else if (b.classList.contains('tk-nx')) go(1);
    else if (b.classList.contains('tk-cs')){ NDT.copy(cur.m.subject, { btn: b, fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('tk-cb')){ NDT.copy(cur.m.body, { btn: b, fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('tk-ca')){ NDT.copy(fullText(cur.m), { btn: b, fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('tk-cn')){
      var last = st.idx >= cur.list.length - 1, who = cur.list[st.idx] ? cur.list[st.idx].to : '';
      NDT.copy(fullText(cur.m), { btn: b, okText: last ? '복사됨 · 마지막 분이에요' : '복사됨', fallbackParent: el.fbw });
      if (!last) go(1);
      say('「' + who + '」 글을 복사했어요' + (last ? ' — 명단 끝이에요.' : ' → 다음 분으로 넘겼어요.'));
      if (st.ex) exWarn();
    }
    else if (b.classList.contains('tk-new')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        var snap = JSON.stringify(st), o = st.d, nd = blank();
        nd.sit = o.sit; nd.fmt = o.fmt; nd.level = o.level; nd.from = st.ex ? '' : o.from;
        st = { d: nd, list: '', multi: false, idx: 0, ex: false };
        inputs.forEach(function(i){ i.value = ''; }); el.lt.value = '';
        renderAll(); save(); undo = snap; root.querySelector('input[data-f="to"]').focus();
        say('비웠어요 — 상황·형식·말투' + (nd.from ? '·보내는 사람' : '') + '은 그대로 두었어요.', true);
      });
    }
    else if (b.classList.contains('tk-undo')){ if (!undo) return; st = fromSaved(JSON.parse(undo)) || st; undo = null; inputs.forEach(function(i){ i.value = ''; }); el.lt.value = ''; renderAll(); save(); say('되돌렸어요.'); }
    else if (b.classList.contains('tk-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); store.clear(); undo = null; inputs.forEach(function(i){ i.value = ''; }); el.lt.value = ''; renderAll(); say('예시로 되돌렸어요.'); });
    }
  });
  store.onChange(function(v){
    st = fromSaved(v) || sample(); undo = null;
    inputs.forEach(function(i){ i.value = ''; }); el.lt.value = '';
    var a = document.activeElement; if (a && root.contains(a)) a.blur();
    renderAll(); say(v ? '다른 창에서 고친 내용으로 바꿨어요.' : '다른 창에서 예시로 되돌렸어요.');
  });
  renderAll();
});
