/* 안내 문자 문구 조립기 — 실제로 쓰는 최소 기능판
   · 상황 7가지(일정 안내 · 다시 알림 전날 · 다시 알림 당일 · 일정 변경 · 취소 · 준비물 안내 · 접수 확인) × 말투 3단계(친근 · 보통 · 정중)
   · 칸: 받는 사람 호칭(이름+님 · 고객님) · 보내는 곳 · 일정 이름 · 날짜(달력 → 요일 자동) · 시각 · 장소 · 준비물 · 문의 번호 · 덧붙일 말
   · 결과 문구 + 길이(EUC-KR 기준 바이트: 한글 2 · 영문·숫자 1) → 90바이트 단문 / 2,000바이트 장문 넘는지, 넘으면 「짧게」 버전 자동 제안
   · 광고성 문자일 때만 맨 앞 (광고) · 끝 무료 수신 거부 문구
   · 문구 복사 · 자주 쓰는 문구 저장(내 틀) · 이 브라우저에만 저장 · 새로 쓰기 · 예시로 되돌리기 (인공지능 호출 없음, 정해진 규칙) */
NDT.register('sms-composer', function(root, NDT){
  var store = NDT.store('sms-composer');
  var MAXF = 40, MAXL = 80, MAXSAVE = 20;
  var SITS = [
    { k: 'sched', t: '일정 안내' }, { k: 'rem1', t: '다시 알림(전날)' }, { k: 'rem0', t: '다시 알림(당일)' },
    { k: 'change', t: '일정 변경' }, { k: 'cancel', t: '취소' }, { k: 'prep', t: '준비물 안내' }, { k: 'confirm', t: '접수 확인' }
  ];
  var LEVELS = [
    { t: '친근', d: '자주 오는 분·회원 — 「~요!」' },
    { t: '보통', d: '가장 흔한 안내 문자 — 「~습니다」' },
    { t: '정중', d: '처음 연락하는 분·윗분 — 「~드립니다」 더 공손하게' }
  ];
  // 상황마다 쓰는 칸(안 쓰는 칸은 흐리게 · 「이 상황엔 안 들어가요」)
  var USE = {
    sched:   { place: 1, prep: 1, time: 1 },
    rem1:    { place: 1, prep: 1, time: 1 },
    rem0:    { place: 1, prep: 1, time: 1 },
    change:  { place: 1, time: 1, nw: 1 },
    cancel:  { time: 1 },
    prep:    { place: 0, prep: 1, time: 1 },
    confirm: { place: 1, prep: 1, time: 1 }
  };
  var FIELDS = ['name', 'from', 'event', 'date', 'time', 'date2', 'time2', 'place', 'prep', 'phone', 'extra', 'optout'];

  function cl(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n || MAXF); }
  function T(s){ return String(s || '').trim(); }
  function sitOk(k){ return SITS.some(function(s){ return s.k === k; }) ? k : 'sched'; }
  function isDate(v){ return /^\d{4}-\d{2}-\d{2}$/.test(v || ''); }
  function isTime(v){ return /^\d{2}:\d{2}$/.test(v || ''); }
  function blank(){ return { sit: 'sched', level: 1, honor: 'name', name: '', from: '', event: '', date: '', time: '', date2: '', time2: '', place: '', prep: '', phone: '', extra: '', ad: false, optout: '' }; }
  function sample(){
    var today = NDT.dayKey(NDT.now());
    return {
      d: { sit: 'rem1', level: 1, honor: 'name', name: '김민준', from: '한빛 요가', event: '저녁 요가 체험반', date: NDT.addDays(today, 1), time: '19:00',
           date2: NDT.addDays(today, 8), time2: '19:00', place: '본관 3층 2번 방', prep: '운동복, 물병', phone: '010-0000-0000', extra: '', ad: false, optout: '080-000-0000' },
      saved: [
        { id: 'ex1', name: '(예시) 상담 접수 확인', d: { sit: 'confirm', level: 2, honor: 'generic', name: '', from: '가온 영어학원', event: '첫 상담', date: NDT.addDays(today, 3), time: '16:30', date2: '', time2: '', place: '2층 상담실', prep: '', phone: '02-000-0000', extra: '', ad: false, optout: '' } }
      ],
      ex: true
    };
  }
  function fixD(d){
    var o = blank(); if (!d || typeof d !== 'object') return o;
    o.sit = sitOk(d.sit); var lv = Number(d.level); o.level = lv === 0 || lv === 2 ? lv : 1;
    o.honor = d.honor === 'generic' ? 'generic' : 'name'; o.ad = !!d.ad;
    FIELDS.forEach(function(f){ o[f] = cl(d[f], f === 'extra' ? MAXL : MAXF); });
    ['date', 'date2'].forEach(function(f){ if (!isDate(o[f])) o[f] = ''; });
    ['time', 'time2'].forEach(function(f){ if (!isTime(o[f])) o[f] = ''; });
    return o;
  }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.d) return null;
    var sv = Array.isArray(s.saved) ? s.saved.slice(0, MAXSAVE).filter(function(x){ return x && x.d; }).map(function(x){ return { id: cl(x.id, 20) || NDT.uid(), name: cl(x.name, 30) || '내 문구', d: fixD(x.d) }; }) : [];
    return { d: fixD(s.d), saved: sv, ex: !!s.ex };
  }
  var st = fromSaved(store.get(null)) || sample(), undo = null;

  // ── 길이: EUC-KR 기준(한글·한자·기호 2바이트 · 영문·숫자·띄어쓰기·줄바꿈 1바이트) ──
  function bytes(s){ var n = 0; s = String(s || ''); for (var i = 0; i < s.length; i++){ var c = s.charCodeAt(i); if (c >= 0xD800 && c <= 0xDBFF){ i++; n += 2; } else n += c < 128 ? 1 : 2; } return n; }
  function hasEmoji(s){ return /[\uD800-\uDFFF]|[☀-➿]|️/.test(s); }
  function kind(n){ return n <= 90 ? { k: 'sms', t: '단문(SMS)' } : n <= 2000 ? { k: 'lms', t: '장문(LMS)' } : { k: 'over', t: '2,000바이트 넘음' }; }

  // ── 날짜·시각 글자 ──
  function dateL(k){ var p = k.split('-'); return (+p[1]) + '월 ' + (+p[2]) + '일' + NDT.dateKo(k).replace(/^[^(]*/, ''); }   // 12월 3일(목)
  function dateS(k){ return NDT.dateKo(k); }                                                                          // 12/3(목)
  function timeL(v){ var p = v.split(':'), h = +p[0], m = +p[1]; return (h < 12 ? '오전 ' : '오후 ') + ((h % 12) || 12) + '시' + (m ? ' ' + m + '분' : ''); }
  function timeS(v){ return v; }
  function when(dk, tv, long){
    var a = [];
    if (dk) a.push(long ? dateL(dk) : dateS(dk));
    if (tv) a.push(long ? timeL(tv) : timeS(tv));
    return a.join(' ');
  }
  function call(d){ var n = T(d.name).replace(/\s*님$/, ''); return d.honor === 'name' && n ? n + '님' : '고객님'; }
  function fromT(s){ var t = T(s), m = /^[\[［【]\s*([^\[\]［］【】]+?)\s*[\]］】]$/.exec(t); return m ? m[1] : t; }   // 「[한빛]」으로 적어도 [[한빛]] 안 되게
  function end(s){ s = T(s); return s && !/[.!?。~)]$/.test(s) ? s + '.' : s; }

  // ── 조립 규칙(보통 길이) ──
  function compose(d){
    var lv = d.level, sit = d.sit, E = T(d.event), F = fromT(d.from), U = USE[sit];
    var W = when(d.date, U.time ? d.time : '', true), W2 = when(d.date2, d.time2, true);
    var Ex = E ? '「' + E + '」' : '';
    var L = [];
    var head = (d.ad ? '(광고)' : '') + (F ? '[' + F + '] ' : '');
    L.push(head + call(d) + [' 안녕하세요!', ', 안녕하세요.', ', 안녕하십니까.'][lv]);
    var open = {
      sched:   [(Ex ? Ex + ' ' : '') + '일정 알려 드려요.', (Ex ? Ex + ' ' : '') + '일정 안내드립니다.', (Ex ? Ex + ' ' : '') + '일정을 아래와 같이 안내해 드립니다.'],
      rem1:    ['내일 ' + (Ex || '약속') + ' 있는 날이에요. 잊지 마세요!', '내일 ' + (Ex ? Ex + ' ' : '') + '일정이 있어 다시 알려 드립니다.', '내일 예정된 ' + (Ex ? Ex + ' ' : '') + '일정을 다시 한번 안내해 드립니다.'],
      rem0:    ['오늘 ' + (Ex || '약속') + ' 있는 날이에요!', '오늘 ' + (Ex ? Ex + ' ' : '') + '일정이 있어 알려 드립니다.', '오늘 예정된 ' + (Ex ? Ex + ' ' : '') + '일정을 안내해 드립니다.'],
      change:  [(Ex ? Ex + ' ' : '') + '일정이 바뀌었어요.', (Ex ? Ex + ' ' : '') + '일정이 변경되어 알려 드립니다.', (Ex ? Ex + ' ' : '') + '일정이 부득이하게 변경되어 안내해 드립니다.'],
      cancel:  ['아쉽지만 ' + (W ? W + ' ' : '') + (Ex ? Ex + ' ' : '') + '일정이 취소됐어요.', (W ? W + ' ' : '') + (Ex ? Ex + ' ' : '') + '일정이 취소되어 알려 드립니다.', (W ? W + ' 예정이었던 ' : '') + (Ex ? Ex + ' ' : '') + '일정이 부득이하게 취소되어 안내해 드립니다.'],
      prep:    [(Ex ? Ex + ' ' : '') + '준비물 알려 드려요.', (Ex ? Ex + ' ' : '') + '준비물을 안내드립니다.', (Ex ? Ex + '에 ' : '') + '필요한 준비물을 안내해 드립니다.'],
      confirm: [(Ex ? Ex + ' ' : '') + '접수됐어요. 고마워요!', (Ex ? Ex + ' ' : '') + '접수가 완료되었습니다. 감사합니다.', (Ex ? Ex + ' ' : '') + '접수가 정상적으로 완료되었습니다. 신청해 주셔서 감사합니다.']
    };
    L.push(open[sit][lv]);
    var info = [];
    if (sit === 'change'){
      if (W) info.push('- 원래: ' + W);
      if (W2) info.push('- 바뀐 일정: ' + W2);
      if (T(d.place)) info.push('- 장소: ' + T(d.place));
    } else if (sit === 'prep'){
      if (T(d.prep)) info.push('- 준비물: ' + T(d.prep));
      if (W) info.push('- 일시: ' + W);
    } else if (sit !== 'cancel'){
      if (W) info.push('- 일시: ' + (sit === 'rem1' ? '내일 ' : sit === 'rem0' ? '오늘 ' : '') + W);
      if (U.place && T(d.place)) info.push('- 장소: ' + T(d.place));
      if (U.prep && T(d.prep)) info.push('- 준비물: ' + T(d.prep));
    }
    if (info.length) L.push(info.join('\n'));
    if (T(d.extra)) L.push(end(d.extra));
    var close = {
      sched:   ['그날 만나요!', '감사합니다.', '참석해 주시면 감사하겠습니다.'],
      rem1:    ['내일 만나요!', '내일 뵙겠습니다.', '내일 뵙기를 기다리겠습니다.'],
      rem0:    ['이따 만나요! 조심히 오세요.', '이따 뵙겠습니다.', '조심히 오십시오. 곧 뵙겠습니다.'],
      change:  ['헷갈리게 해서 미안해요. 바뀐 날이 어려우면 알려 주세요!', '불편을 드려 죄송합니다. 바뀐 일정이 어려우시면 연락 주세요.', '불편을 드려 대단히 죄송합니다. 바뀐 일정이 어려우시면 연락 주시기 바랍니다.'],
      cancel:  ['갑자기 알려 드려 미안해요.', '불편을 드려 죄송합니다.', '불편을 드려 대단히 죄송합니다. 너그러운 양해 부탁드립니다.'],
      prep:    ['빠짐없이 챙겨 오세요!', '미리 챙겨 주시면 감사하겠습니다.', '미리 준비해 주시면 감사하겠습니다.'],
      confirm: ['그날 만나요!', '당일 뵙겠습니다.', '당일 뵙겠습니다.']
    };
    var tail = close[sit][lv];
    if (T(d.phone)) tail += '\n문의: ' + T(d.phone);
    L.push(tail);
    if (d.ad) L.push('무료수신거부 ' + (T(d.optout) || '080-000-0000'));
    return L.join('\n');
  }

  // ── 짧게: 인사·꾸밈말을 빼고 한 줄 → 그래도 길면 장소 → 준비물 → 호칭 → 문의 순서로 덜어 냄 ──
  function shortOne(d, drop){
    var lv = d.level, sit = d.sit, E = T(d.event), F = fromT(d.from), U = USE[sit];
    var W = when(d.date, U.time ? d.time : '', false), W2 = when(d.date2, d.time2, false);
    var who = drop.who ? '' : call(d) + ' ';
    var head = (d.ad ? '(광고)' : '') + (F ? '[' + F + '] ' : '');
    var P = drop.place ? '' : T(d.place), R = drop.prep ? '' : T(d.prep);
    var yo = lv === 0;
    var body = {
      sched:   who + (E ? E + ' ' : '') + W + (P ? ' ' + P : '') + (R ? ' 준비물 ' + R : '') + (yo ? ' 안내해요' : ' 안내드립니다'),
      rem1:    who + '내일 ' + W + ' ' + (E || '일정') + (P ? ' ' + P : '') + (R ? ' 준비물 ' + R : '') + (yo ? ' 잊지 마세요!' : lv === 2 ? ' 참석 부탁드립니다' : ' 잊지 마세요'),
      rem0:    who + '오늘 ' + W + ' ' + (E || '일정') + (P ? ' ' + P : '') + (yo ? ' 이따 만나요!' : ' 이따 뵙겠습니다'),
      change:  who + (E ? E + ' ' : '') + (W ? W + '→' : '') + NDT.josa(W2 || '?', '로') + (yo ? ' 바뀌었어요' : ' 변경되었습니다'),
      cancel:  who + (W ? W + ' ' : '') + (E ? E + ' ' : '') + (yo ? '취소됐어요. 미안해요' : '취소되었습니다. 죄송합니다'),
      prep:    who + (E ? E + ' ' : '') + '준비물: ' + (T(d.prep) || '?') + (W ? ' (' + W + ')' : ''),
      confirm: who + (E ? E + ' ' : '') + '접수 완료' + (W ? ' ' + W : '') + (P ? ' ' + P : '') + (yo ? ' 고마워요!' : ' 감사합니다')
    }[sit].replace(/\s{2,}/g, ' ').trim();
    var Q = drop.phone ? '' : T(d.phone);
    var s = head + body + (Q ? ' 문의 ' + Q : '');
    if (d.ad) s += '\n무료수신거부 ' + (T(d.optout) || '080-000-0000');
    return s;
  }
  function shortest(d){
    var steps = [{}, { place: 1 }, { place: 1, prep: 1 }, { place: 1, prep: 1, who: 1 }, { place: 1, prep: 1, who: 1, phone: 1 }];
    var names = ['', '장소', '장소·준비물', '장소·준비물·호칭', '장소·준비물·호칭·문의 번호'];
    var best = null;
    for (var i = 0; i < steps.length; i++){
      var s = shortOne(d, steps[i]), b = bytes(s);
      if (!best || b < best.b) best = { s: s, b: b, cut: names[i] };
      if (b <= 90) return { s: s, b: b, cut: names[i] };
    }
    return best;
  }

  // ── 화면 ──
  var IDP = 'sm' + NDT.uid().slice(0, 6);
  function inp(f, label, ph, type, extraCls){
    return '<label class="sm-f sm-' + f + (extraCls ? ' ' + extraCls : '') + '"><span class="ndt-k">' + label + ' <small class="sm-no" hidden>· 이 상황엔 안 들어가요</small></span>' +
      '<input class="ndt-in" data-f="' + f + '" type="' + (type || 'text') + '"' + (type ? '' : ' maxlength="' + (f === 'extra' ? MAXL : MAXF) + '"') + ' autocomplete="off" placeholder="' + (ph || '') + '"></label>';
  }
  root.innerHTML =
    '<p class="sm-ex" hidden>(예시) 들어 있는 내용은 예시예요 — 내 일정·연락처로 바꿔 쓰세요.</p>' +
    '<div class="sm-f"><p class="ndt-k">상황</p><div class="sm-sits" role="radiogroup" aria-label="상황">' +
      SITS.map(function(s){ return '<button type="button" class="sm-sit" role="radio" data-k="' + s.k + '">' + s.t + '</button>'; }).join('') + '</div></div>' +
    '<div class="sm-f"><p class="ndt-k">말투</p><div class="sm-lvs" role="radiogroup" aria-label="말투">' +
      LEVELS.map(function(l, i){ return '<button type="button" class="sm-lv" role="radio" data-lv="' + i + '">' + l.t + '</button>'; }).join('') + '</div><p class="sm-lvd ndt-muted"></p></div>' +
    '<div class="sm-f"><p class="ndt-k">받는 사람 호칭</p><div class="sm-hon">' +
      '<div class="sm-hbs" role="radiogroup" aria-label="호칭"><button type="button" class="sm-hb" role="radio" data-h="name">이름 + 님</button><button type="button" class="sm-hb" role="radio" data-h="generic">고객님</button></div>' +
      '<input class="ndt-in sm-name" data-f="name" maxlength="' + MAXF + '" autocomplete="off" placeholder="이름 (예: 김민준)" aria-label="받는 사람 이름"></div></div>' +
    inp('from', '보내는 곳 이름', '예: 한빛 요가 · 가온 치과 · 총무팀') +
    inp('event', '일정 이름', '예: 저녁 요가 체험반 · 정기 검진 · 신입 교육') +
    '<div class="sm-two">' + inp('date', '날짜', '', 'date') + inp('time', '시각', '', 'time') + '</div>' +
    '<p class="sm-di ndt-muted" aria-live="polite"></p>' +
    '<div class="sm-two sm-nw">' + inp('date2', '바뀐 날짜', '', 'date') + inp('time2', '바뀐 시각', '', 'time') + '</div>' +
    inp('place', '장소', '예: 본관 3층 2번 방') +
    inp('prep', '준비물', '예: 운동복, 물병 · 신분증') +
    inp('phone', '문의 번호', '예: 010-0000-0000') +
    inp('extra', '덧붙일 말 (선택)', '예: 주차는 건물 뒤편에 하시면 돼요') +
    '<div class="sm-adw"><label class="sm-ad"><input type="checkbox" class="sm-adc"> <span>광고성 문자예요 (할인·행사 홍보 등)</span></label>' +
      '<p class="ndt-muted sm-adn">광고성 문자는 맨 앞에 「(광고)」, 끝에 무료 수신 거부 방법을 넣어야 해요. 일정 안내·접수 확인처럼 약속한 일을 알리는 문자는 끄세요.</p>' +
      inp('optout', '무료 수신 거부 번호', '예: 080-000-0000', '', 'sm-oo') + '</div>' +
    '<section class="sm-out" aria-label="완성된 문자">' +
      '<div class="sm-oh"><span class="ndt-k">문자 문구</span><button type="button" class="ndt-btn sm sm-cp" aria-describedby="' + IDP + 'b">문구 복사</button></div>' +
      '<pre class="sm-body" id="' + IDP + 'b"></pre>' +
      '<div class="sm-meter"><div class="sm-bar" aria-hidden="true"><i></i></div><p class="sm-len" aria-live="polite"></p></div>' +
      '<p class="sm-warn" hidden></p>' +
      '<div class="sm-short" hidden><div class="sm-oh"><span class="ndt-k">「짧게」 버전 제안</span><button type="button" class="ndt-btn sm sm-cps">짧게 복사</button></div>' +
        '<pre class="sm-sbody"></pre><p class="sm-slen ndt-muted"></p></div>' +
      '<div class="sm-fbw"></div>' +
    '</section>' +
    '<details class="sm-sv"><summary>자주 쓰는 문구 <small class="sm-svn"></small></summary>' +
      '<div class="sm-svf"><input class="ndt-in sm-svname" maxlength="30" autocomplete="off" placeholder="이름 (예: 월요일 수업 전날 알림)" aria-label="저장할 문구 이름"><button type="button" class="ndt-btn sm sm-svadd">지금 내용 저장</button></div>' +
      '<ul class="sm-svl"></ul><p class="ndt-muted sm-svh">상황·말투·칸을 통째로 저장해요. 「불러오기」를 누르면 그대로 채워지고, 날짜만 바꾸면 돼요.</p></details>' +
    '<p class="sm-st" aria-live="polite"></p>' +
    '<div class="ndt-row sm-foot"><button type="button" class="ndt-btn sm ghost sm-new">새로 쓰기</button><button type="button" class="ndt-btn sm ghost sm-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sm-note">적은 내용은 이 브라우저에만 저장돼요 · 바이트는 EUC-KR 기준(한글 2 · 영문·숫자 1)이라 문자 서비스마다 조금 다를 수 있어요. 보내기 전에 한 번 읽어 보세요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.sm-ex'), lvd: $('.sm-lvd'), name: $('.sm-name'), di: $('.sm-di'), nw: $('.sm-nw'), adc: $('.sm-adc'), oo: $('.sm-oo'),
    body: $('.sm-body'), bar: $('.sm-bar i'), len: $('.sm-len'), warn: $('.sm-warn'), short: $('.sm-short'), sbody: $('.sm-sbody'), slen: $('.sm-slen'),
    fbw: $('.sm-fbw'), sv: $('.sm-sv'), svn: $('.sm-svn'), svname: $('.sm-svname'), svl: $('.sm-svl'), st: $('.sm-st') };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('input[data-f]'));

  function setVal(i, v){ if (document.activeElement !== i && i.value !== v) i.value = v; }
  function radios(sel, attr, cur){
    Array.prototype.forEach.call(root.querySelectorAll(sel), function(b){ var on = b.getAttribute(attr) === String(cur); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  }
  function paintChoices(){
    var d = st.d, U = USE[d.sit];
    radios('.sm-sit', 'data-k', d.sit); radios('.sm-lv', 'data-lv', d.level); radios('.sm-hb', 'data-h', d.honor);
    el.lvd.textContent = LEVELS[d.level].d;
    el.name.hidden = d.honor !== 'name';
    el.nw.hidden = !U.nw;
    el.oo.hidden = !d.ad; el.adc.checked = d.ad;
    [['place', U.place], ['prep', U.prep], ['time', U.time]].forEach(function(x){
      var f = root.querySelector('.sm-' + x[0]); f.classList.toggle('sm-dim', !x[1]); f.querySelector('.sm-no').hidden = !!x[1];
    });
    root.querySelector('.sm-date .ndt-k').firstChild.nodeValue = d.sit === 'change' ? '원래 날짜 ' : '날짜 ';
    root.querySelector('.sm-time .ndt-k').firstChild.nodeValue = d.sit === 'change' ? '원래 시각 ' : '시각 ';
  }
  function paintDate(){
    var d = st.d, a = [], bad = false, today = NDT.dayKey(NDT.now());
    if (d.date){
      var n = NDT.diffDays(today, d.date);
      a.push(dateL(d.date) + ' · ' + (n > 1 ? n + '일 뒤' : n === 1 ? '내일' : n === 0 ? '오늘' : (-n) + '일 지난 날짜예요'));
      if (n < 0 && d.sit !== 'confirm') bad = true;
      if (d.sit === 'rem1' && n !== 1){ a.push('「전날 알림」인데 날짜가 내일이 아니에요 — 보내는 날에 맞는지 확인하세요.'); bad = true; }
      if (d.sit === 'rem0' && n !== 0){ a.push('「당일 알림」인데 날짜가 오늘이 아니에요.'); bad = true; }
    } else a.push('날짜를 고르면 요일이 저절로 붙어요.');
    if (d.sit === 'change' && d.date2 && d.date && d.date2 === d.date && d.time2 === d.time){ a.push('원래 일정과 바뀐 일정이 같아요.'); bad = true; }
    el.di.textContent = a.join(' ');
    el.di.classList.toggle('sm-bad', bad);
  }
  function paintSaved(){
    el.svn.textContent = st.saved.length ? st.saved.length + '개' : '비어 있음';
    el.svl.innerHTML = st.saved.map(function(x){
      var s = SITS.filter(function(k){ return k.k === x.d.sit; })[0];
      return '<li data-id="' + NDT.esc(x.id) + '"><span class="sm-svt"><b>' + NDT.esc(x.name) + '</b><small>' + NDT.esc((s ? s.t : '') + ' · ' + LEVELS[x.d.level].t) + '</small></span>' +
        '<button type="button" class="ndt-btn sm sm-svload">불러오기</button><button type="button" class="ndt-btn sm ghost sm-svdel" aria-label="' + NDT.esc(x.name) + ' 지우기">지우기</button></li>';
    }).join('');
  }
  var cur = { text: '', short: null };
  function paintOut(){
    var d = st.d, text = compose(d), b = bytes(text), k = kind(b);
    cur.text = text;
    el.body.textContent = text;
    el.len.innerHTML = '<b>' + NDT.won(b) + '바이트</b> · ' + k.t + (k.k === 'sms' ? ' — 90바이트 안이라 단문으로 가요' : k.k === 'lms' ? ' — 단문(90바이트)보다 ' + NDT.won(b - 90) + '바이트 길어요' : ' — 장문 한도보다 ' + NDT.won(b - 2000) + '바이트 길어요');
    el.len.className = 'sm-len sm-' + k.k;
    el.bar.style.width = Math.min(100, b / (b <= 90 ? 90 : 2000) * 100) + '%';
    el.bar.parentNode.className = 'sm-bar sm-' + k.k;
    var w = [];
    if (hasEmoji(text)) w.push('이모지(그림 글자)는 문자에서 깨지거나 비싼 MMS로 바뀔 수 있어요.');
    if (!T(d.event)) w.push('일정 이름을 적으면 무슨 일정인지 바로 알아봐요.');
    if (!d.date && d.sit !== 'prep') w.push('날짜가 비어 있어요.');
    if (d.sit === 'change' && !d.date2) w.push('「바뀐 날짜」를 적어 주세요.');
    if (d.sit === 'prep' && !T(d.prep)) w.push('준비물을 적어 주세요.');
    if (!T(d.phone)) w.push('문의 번호가 있으면 답장 대신 전화를 받을 수 있어요.');
    if (d.ad && !T(d.optout)) w.push('광고성 문자는 무료 수신 거부 번호를 꼭 적어 주세요(지금은 예시 번호).');
    el.warn.textContent = w.join(' ');
    el.warn.hidden = !w.length;
    if (b > 90){
      var s = shortest(d); cur.short = s;
      el.short.hidden = false;
      el.sbody.textContent = s.s;
      el.slen.textContent = NDT.won(s.b) + '바이트 · ' + kind(s.b).t + (s.cut ? ' · 뺀 것: ' + s.cut : '') + (s.b > 90 ? ' — 그래도 90바이트를 넘어요. 일정 이름·덧붙일 말을 줄여 보세요.' : '');
      el.slen.classList.toggle('sm-bad', s.b > 90);
    } else { cur.short = null; el.short.hidden = true; }
  }
  function renderAll(){
    inputs.forEach(function(i){ setVal(i, st.d[i.getAttribute('data-f')] || ''); });
    el.ex.hidden = !st.ex;
    paintChoices(); paintDate(); paintSaved(); paintOut();
  }
  var lastSay = null;
  function say(msg, withUndo){
    var key = msg + (withUndo ? '\u0001' : ''); if (key === lastSay) return; lastSay = key;
    el.st.innerHTML = NDT.esc(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm sm-undo">되돌리기</button>' : '');
  }
  function save(){
    var ok = store.set({ v: 1, d: st.d, saved: st.saved, ex: st.ex || undefined });
    if (!ok) say('이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참) — 창을 닫기 전에 문구를 복사해 두세요.');
    return ok;
  }
  function changed(keepEx){
    if (!keepEx && st.ex){ st.ex = false; el.ex.hidden = true; }
    undo = null; save(); paintOut();
  }

  // ── 입력 ──
  function onField(t){
    var f = t.getAttribute('data-f'); if (!f) return false;
    var v = t.value;
    if (f === 'date' || f === 'date2') v = isDate(v) ? v : '';
    else if (f === 'time' || f === 'time2') v = isTime(v) ? v : '';
    else v = cl(v, f === 'extra' ? MAXL : MAXF);
    if (st.d[f] === v) return true;
    st.d[f] = v; paintDate(); say(''); changed();
    return true;
  }
  root.addEventListener('input', function(e){ if (e.target === el.svname) return; onField(e.target); });
  root.addEventListener('change', function(e){
    if (e.target === el.adc){ st.d.ad = el.adc.checked; paintChoices(); changed(); NDT.say(st.d.ad ? '광고 문구를 넣었어요' : '광고 문구를 뺐어요'); return; }
    onField(e.target);
  });
  root.addEventListener('keydown', function(e){
    var t = e.target;
    if (e.isComposing || e.keyCode === 229) return;
    if (t === el.svname && e.key === 'Enter'){ e.preventDefault(); root.querySelector('.sm-svadd').click(); return; }
    if (t.classList && (t.classList.contains('sm-sit') || t.classList.contains('sm-lv') || t.classList.contains('sm-hb')) && /^Arrow(Left|Right|Up|Down)$/.test(e.key)){
      e.preventDefault();
      var grp = Array.prototype.slice.call(t.parentNode.children), i = grp.indexOf(t), n = grp.length;
      var to = grp[(i + (/Right|Down/.test(e.key) ? 1 : -1) + n) % n]; to.focus(); to.click();
    }
  });

  // ── 단추 ──
  function exWarn(){ if (st.ex) say('예시 내용이 그대로 복사됐어요 — 이름·날짜·번호를 내 것으로 바꿨는지 확인하세요.'); }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b.classList.contains('sm-sit')){ var k = sitOk(b.getAttribute('data-k')); if (st.d.sit === k) return; st.d.sit = k; paintChoices(); paintDate(); changed(true); NDT.say(b.textContent + ' 문자로 바꿨어요'); }
    else if (b.classList.contains('sm-lv')){ var lv = +b.getAttribute('data-lv'); if (st.d.level === lv) return; st.d.level = lv; paintChoices(); changed(true); NDT.say(LEVELS[lv].t + ' 말투로 바꿨어요'); }
    else if (b.classList.contains('sm-hb')){ var h = b.getAttribute('data-h'); if (st.d.honor === h) return; st.d.honor = h; paintChoices(); changed(true); if (h === 'name') el.name.focus(); }
    else if (b.classList.contains('sm-cp')){ NDT.copy(cur.text, { btn: b, okText: '복사됨 · 문자 창에 붙여 넣으세요', fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('sm-cps')){ if (cur.short) NDT.copy(cur.short.s, { btn: b, fallbackParent: el.fbw }); exWarn(); }
    else if (b.classList.contains('sm-svadd')){
      if (st.saved.length >= MAXSAVE){ say('자주 쓰는 문구는 ' + MAXSAVE + '개까지예요 — 안 쓰는 것을 지운 뒤 저장하세요.'); return; }
      var s0 = SITS.filter(function(x){ return x.k === st.d.sit; })[0];
      var nm = cl(T(el.svname.value), 30) || (T(st.d.event) ? T(st.d.event) + ' ' : '') + s0.t;
      var dup = st.saved.some(function(x){ return x.name === nm; });
      st.saved.unshift({ id: NDT.uid().slice(0, 10), name: nm, d: JSON.parse(JSON.stringify(st.d)) });
      el.svname.value = ''; paintSaved(); changed(true);
      say('「' + nm + '」' + (dup ? '(같은 이름이 하나 더 있어요)' : '') + ' 저장했어요.');
    }
    else if (b.classList.contains('sm-svload')){
      var id = b.parentNode.getAttribute('data-id'), x = st.saved.filter(function(y){ return y.id === id; })[0]; if (!x) return;
      undo = JSON.stringify(st); var u = undo;
      st.d = fixD(JSON.parse(JSON.stringify(x.d))); st.ex = false;
      renderAll(); save(); undo = u;
      say('「' + x.name + '」을 불러왔어요 — 날짜를 확인하세요.', true);
    }
    else if (b.classList.contains('sm-svdel')){
      NDT.confirm2(b, '한 번 더', function(){
        var id2 = b.parentNode.getAttribute('data-id'), u2 = JSON.stringify(st);
        st.saved = st.saved.filter(function(y){ return y.id !== id2; });
        paintSaved(); save(); undo = u2; say('지웠어요.', true);
      });
    }
    else if (b.classList.contains('sm-new')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        var snap = JSON.stringify(st), o = st.d, keepFrom = st.ex ? '' : o.from, keepPhone = st.ex ? '' : o.phone;
        var nd = blank(); nd.sit = o.sit; nd.level = o.level; nd.honor = o.honor; nd.from = keepFrom; nd.phone = keepPhone; nd.optout = st.ex ? '' : o.optout;
        st = { d: nd, saved: st.ex ? [] : st.saved, ex: false };
        inputs.forEach(function(i){ i.value = ''; });
        renderAll(); save(); undo = snap; root.querySelector('input[data-f="event"]').focus();
        say('비웠어요 — 상황·말투' + (keepFrom ? '·보내는 곳' : '') + (keepPhone ? '·문의 번호' : '') + '는 그대로 두었어요.', true);
      });
    }
    else if (b.classList.contains('sm-undo')){ if (!undo) return; st = fromSaved(JSON.parse(undo)) || st; undo = null; inputs.forEach(function(i){ i.value = ''; }); renderAll(); save(); say('되돌렸어요.'); }
    else if (b.classList.contains('sm-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); store.clear(); undo = null; inputs.forEach(function(i){ i.value = ''; }); renderAll(); say('예시로 되돌렸어요.'); });
    }
  });
  store.onChange(function(v){
    st = fromSaved(v) || sample(); undo = null;
    inputs.forEach(function(i){ i.value = ''; });
    var a = document.activeElement; if (a && root.contains(a)) a.blur();
    renderAll(); say(v ? '다른 창에서 고친 내용으로 바꿨어요.' : '다른 창에서 예시로 되돌렸어요.');
  });
  NDT.onNewDay(function(){ paintDate(); });
  renderAll();
});
