/* 쉬운 말 점검기 — 실제로 쓰는 최소 기능판
   글을 붙여 넣으면 긴 문장(40/50/60자) · 어려운 한자어 · 공문서 말투 · 외래어 · 수동·두 번 부정 표현을 색으로 표시하고 바꿀 말 제안
   · 찾은 말 「바꾸기」(그 말 전부) · 「전부 바꾸기」 · 「처음 글로 되돌리기」 · 점수 한 줄(처음 글과 나란히)
   · 「큰 글씨로 보기」 18/22/26px · 「결과 복사」 · 내 사전(낱말 더하기·지우기) · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('plain-language', function(root, NDT){
  var store = NDT.store('plain-language');
  var MAXT = 5000, MAXW = 20, MAXMINE = 200;
  function dict(s){ return s.split('|').map(function(p){ var i = p.indexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; }); }
  // 어려운 한자어 — 낱말 첫머리에서만 찾음(「제작일」 속 「작일」 같은 헛짚기 막기)
  var HARD = dict('금번:이번|익일:다음 날|상기:위|기재:적기|수령:받기|지참:가져오기|해당:그|구비:갖추기|송부:보내기|회신:답장|' +
    '금일:오늘|명일:내일|작일:어제|익월:다음 달|전월:지난달|금년:올해|익년:다음 해|금주:이번 주|익주:다음 주|차주:다음 주|내주:다음 주|당일:그날|전일:전날|' +
    '차기:다음|당해:그|동일:같은|상이:다른|소정의:정해진|별첨:따로 붙임|첨부:붙임|하기:아래|좌측:왼쪽|우측:오른쪽|전면:앞쪽|후면:뒤쪽|' +
    '요망:바람|요함:필요함|불가:안 됨|유의:주의|엄수:꼭 지키기|양지:알아 두기|숙지:잘 알기|협조:도움|도래:다가옴|경과:지남|초과:넘음|미만:보다 적음|' +
    '수납:받음|납부:내기|환급:돌려줌|감면:줄여 줌|연기:미룸|반려:돌려보냄|보류:미룸|통보:알림|고지:알림|게시:올림|열람:보기|' +
    '기존:원래|신규:새로|일체:모두|일절:전혀|제반:여러|상호:서로|즉시:바로|조속히:빨리|신속히:빨리|필히:꼭|가급적:되도록|엄금:절대 금지|' +
    '도보:걸어서|소요:걸림|용이:쉬움|과다:너무 많음|만료:끝남|개시:시작|종료:끝|착수:시작|완료:끝냄|결원:빈자리|충원:채움|' +
    '내방:찾아옴|내원:찾아옴|귀하:고객님|귀사:그 회사|당사:저희 회사|폐사:저희 회사|유선:전화|서면:문서|명기:적어 둠|기입:적기|성명:이름|' +
    '사료:생각|차후:나중에|추후:나중에|향후:앞으로|금후:앞으로|의거:따라|감안:생각해서|누락:빠짐|오기:잘못 적음|정정:바로잡음|' +
    '재차:다시|수차:여러 번|일괄:한꺼번에|별도:따로|병행:함께|상시:늘|수시로:때때로|불시에:갑자기|만전:빈틈없이|제고:높임|도모:꾀함|지양:피함|' +
    '노후:낡은|훼손:망가짐|분실:잃어버림|습득:주움|파손:깨짐|비치:놓아 둠|배부:나눠 줌|회수:거둬 감|수거:거둬 감|반납:돌려줌|반환:돌려줌|' +
    '대여:빌려줌|지급:줌|지불:냄|송금:돈 보내기|입금:돈 넣기|상환:갚음|연체:밀림|체납:밀림|거주:사는|소재지:있는 곳|기타:그 밖의|및:그리고|' +
    '협소:좁음|조기:일찍|소진:다 떨어짐|희망:원함|상신:올림|구독:받아 보기|문의처:물어볼 곳|금하:하지 않');
  // 자주 쓰는 활용형 — 「기재하신」→「적으신」처럼 통째로(낱말 첫머리에서만)
  var VERB = dict('기재하신:적으신|기재하여:적어|기재해:적어|기재한:적은|기재된:적힌|기재하시:적으시|' +
    '지참하여:가져와|지참해:가져와|지참하신:가져오신|지참하시:가져오시|지참한:가져온|' +
    '수령하실:받으실|수령하여:받아|수령해:받아|수령하신:받으신|수령하시:받으시|수령한:받은|' +
    '회신하여:답장해|회신해:답장해|회신하시:답장하시|송부하여:보내|송부해:보내|송부하오니:보내니|송부드립니다:보내 드립니다|' +
    '희망하시는:원하시는|희망하는:원하는|희망하시:원하시|양지하여:알아 두어|양지해:알아 두어|구비하여:갖춰|구비해:갖춰|구비된:갖춘|' +
    '소진될:다 떨어질|소진되:다 떨어지|협소하오니:좁으니|협소하여:좁아|협소한:좁은|협소합니다:좁습니다|' +
    '유의하여:주의해|유의해:주의해|유의하시:주의하시|숙지하여:잘 알아|협조 바랍니다:도와주세요|협조 부탁드립니다:도와주세요|' +
    '해당하는:그런|해당되는:그런|금합니다:하지 마세요|금하여:하지 말아');
  // 활용형 자동 만들기 — 「송부합니다→보냅니다」「동일한→같은」「완료되었습니다→끝났습니다」처럼 하다·되다가 붙은 꼴을 통째로
  //   [쉬운 말 줄기, 어/아 꼴] 두 개로 만들어 VERB 에 더함(위에 직접 적은 꼴이 먼저)
  var HV = dict('기재:적,적어|수령:받,받아|수납:받,받아|지참:가져오,가져와|송부:보내,보내|구비:갖추,갖춰|엄수:꼭 지키,꼭 지켜|양지:알아 두,알아 둬|숙지:잘 알,잘 알아|' +
    '통보:알리,알려|고지:알리,알려|게시:올리,올려|열람:보,봐|납부:내,내|지불:내,내|환급:돌려주,돌려줘|감면:줄여 주,줄여 줘|연기:미루,미뤄|보류:미루,미뤄|반려:돌려보내,돌려보내|' +
    '기입:적,적어|명기:적어 두,적어 둬|감안:생각하,생각해|누락:빠뜨리,빠뜨려|정정:바로잡,바로잡아|병행:함께하,함께해|제고:높이,높여|도모:꾀하,꾀해|지양:피하,피해|' +
    '분실:잃어버리,잃어버려|파손:깨뜨리,깨뜨려|훼손:망가뜨리,망가뜨려|비치:놓아 두,놓아 둬|배부:나눠 주,나눠 줘|회수:거둬 가,거둬 가|수거:거둬 가,거둬 가|반납:돌려주,돌려줘|반환:돌려주,돌려줘|' +
    '대여:빌려주,빌려줘|지급:주,줘|상환:갚,갚아|거주:살,살아|소진:다 쓰,다 써|희망:원하,원해|상신:올리,올려|종료:끝내,끝내|완료:끝내,끝내|경과:지나,지나|초과:넘,넘어|도래:다가오,다가와|' +
    '충원:채우,채워|내방:찾아오,찾아와|내원:찾아오,찾아와|상이:다르,달라|동일:같,같아|과다:너무 많,너무 많아|노후:낡,낡아|불가:안 되,안 돼|요망:바라,바라|의거:따르,따라|' +
    '연체:밀리,밀려|체납:밀리,밀려|송금:돈을 보내,돈을 보내|입금:돈을 넣,돈을 넣어|회신:답장하,답장해|협조:돕,도와|용이:쉽,쉬워');
  var HD = dict('완료:끝나,끝나|종료:끝나,끝나|만료:끝나,끝나|연기:미뤄지,미뤄져|보류:미뤄지,미뤄져|누락:빠지,빠져|소요:걸리,걸려|훼손:망가지,망가져|파손:깨지,깨져|분실:없어지,없어져|' +
    '경과:지나,지나|초과:넘,넘어|게시:올라가,올라가|지급:나오,나와|반려:돌아오,돌아와|연체:밀리,밀려|체납:밀리,밀려|충원:채워지,채워져|기재:적히,적혀|구비:갖춰지,갖춰져|비치:놓이,놓여|감면:줄어들,줄어들어|환급:돌려받,돌려받아');
  var BIRREG = { '돕': '도우', '쉽': '쉬우' };   // ㅂ 불규칙: 「도운·쉬운」
  function jong(w){ var c = w.charCodeAt(w.length - 1) - 0xAC00; return c >= 0 && c < 11172 ? c % 28 : -1; }
  function addJ(w, j){ var c = w.charCodeAt(w.length - 1) - 0xAC00; return w.slice(0, -1) + String.fromCharCode(0xAC00 + c - c % 28 + j); }
  // 줄기 S 에 끝 붙이기 — kind: n(ㄴ/은) l(ㄹ/을) m(ㅁ/음) b(ㅂ니다/습니다) si(시/으시) sin(신/으신) myeon(면/으면) seyo(세요/으세요) ni(니/으니) neun(는)
  function conj(S, kind){
    var j = jong(S), V = { n: 4, l: 8, m: 16, b: 17 }, E = { si: '시', sin: '신', myeon: '면', seyo: '세요', ni: '니', neun: '는' };
    var last = S.slice(-1), B = BIRREG[last] ? S.slice(0, -1) + BIRREG[last] : null;
    if (j === 0) return V[kind] ? addJ(S, V[kind]) + (kind === 'b' ? '니다' : '') : S + E[kind];
    if (j === 8){   // ㄹ 줄기: 「안·알·압니다·아시·알면·앎·아세요·아니·사는」
      var D = addJ(S, 0);
      if (kind === 'n') return addJ(S, 4); if (kind === 'l') return S; if (kind === 'b') return addJ(S, 17) + '니다'; if (kind === 'm') return addJ(S, 10);
      if (kind === 'myeon') return S + '면'; return D + E[kind];
    }
    if (B && kind !== 'b' && kind !== 'neun') return conj(B, kind);
    return S + ({ n: '은', l: '을', m: '음', b: '습니다', si: '으시', sin: '으신', myeon: '으면', seyo: '으세요', ni: '으니', neun: '는' })[kind];
  }
  (function(){
    var have = {}; VERB.forEach(function(p){ have[p[0]] = 1; });
    function put(k, v){ if (!have[k]){ have[k] = 1; VERB.push([k, v]); } }
    HV.forEach(function(p){
      var n = p[0], x = p[1].split(','), S = x[0], A = x[1];
      put(n + '하여', A); put(n + '해', A); put(n + '하였', addJ(A, 20)); put(n + '했', addJ(A, 20));
      put(n + '한', conj(S, 'n')); put(n + '할', conj(S, 'l')); put(n + '함', conj(S, 'm')); put(n + '합니다', conj(S, 'b'));
      put(n + '하시', conj(S, 'si')); put(n + '하신', conj(S, 'sin')); put(n + '하면', conj(S, 'myeon')); put(n + '하세요', conj(S, 'seyo'));
      put(n + '하오니', conj(S, 'ni')); put(n + '하니', conj(S, 'ni')); put(n + '하는', conj(S, 'neun')); put(n + '하', S);
    });
    HD.forEach(function(p){
      var n = p[0], x = p[1].split(','), S = x[0], A = x[1];
      put(n + '되어', A); put(n + '돼', A); put(n + '되었', addJ(A, 20)); put(n + '됐', addJ(A, 20));
      put(n + '된', conj(S, 'n')); put(n + '될', conj(S, 'l')); put(n + '됨', conj(S, 'm')); put(n + '됩니다', conj(S, 'b'));
      put(n + '되면', conj(S, 'myeon')); put(n + '되오니', conj(S, 'ni')); put(n + '되니', conj(S, 'ni')); put(n + '되는', conj(S, 'neun')); put(n + '되', S);
    });
  })();
  // 공문서 말투 — 어디서든 찾음(긴 것부터)
  var STIFF = dict('하여 주시기 바랍니다:해 주세요|하시기 바랍니다:해 주세요|주시기 바랍니다:주세요|하여 주십시오:해 주세요|' +
    '에 의거하여:에 따라|에 의하여:에 따라|에 관하여:에 대해|와 관련하여:와 관련해|과 관련하여:과 관련해|함에 있어:할 때|하는 바입니다:합니다|' +
    '드리오니:드리니|이오니:이니|없으시기 바랍니다:없게 해 주세요|오시기 바랍니다:와 주세요|있사오니:있으니|하오니:하니|되오니:되니|하였습니다:했습니다|하였으며:했으며|하여야:해야|불가합니다:안 됩니다|요망됩니다:바랍니다');
  // 외래어 — 「어플→앱」 정도만 제안, 나머지는 표시만(바꿀 말 비움)
  var FOREIGN = dict('어플리케이션:앱|애플리케이션:앱|어플:앱|스케쥴:일정|스케줄:일정|미팅:회의|컨펌:확인|피드백:의견|리마인드:다시 알림|캔슬:취소|' +
    '리스트:목록|매뉴얼:안내서|웨이팅:기다림|데드라인:마감|테이크아웃:포장|키오스크:무인 주문기|노쇼:연락 없이 안 옴|' +
    '프로그램:|시스템:|솔루션:|플랫폼:|콘텐츠:|컨텐츠:|가이드:|프로모션:|이벤트:');
  // 수동(겹치는 피동) — 어디서든
  var PASSIVE = dict('바뀌어질:바뀔|바뀌어지:바뀌|되어집니다:됩니다|되어질:될|되어진:된|되어지:되|되어져:돼|보여집니다:보입니다|보여지:보이|쓰여지:쓰이|잊혀지:잊히|불려지:불리|생각되어집니다:생각합니다');
  // 두 번 부정 — 표시만(뜻에 맞게 직접 긍정문으로)
  var NEG = /(않을 수 없|없지 않|아니지 않|못하지 않|않지 않|않은 것은 아니)/g;
  var TYPES = { mine: '내 사전', hard: '어려운 말', stiff: '공문서 말투', foreign: '외래어', passive: '수동 표현', neg: '두 번 부정' };
  var SAMPLE_TEXT = '고객 감사 행사 안내\n' +
    '금번 고객 감사 행사와 관련하여 아래와 같이 안내드리오니 참고하시기 바랍니다. 행사 참가를 희망하시는 분께서는 소정의 신청서에 성명과 연락 가능한 시간을 기재하신 후 익일까지 회신하여 주시기 바랍니다. 당일에는 신청 확인 문자를 지참하여 주시고, 주차 공간이 협소하오니 가급적 대중교통으로 오시기 바랍니다.\n' +
    '기념품은 현장에서 수령하실 수 있으며 수량이 한정되어 조기 소진될 수 있음을 양지하여 주시기 바랍니다. 상기 일정은 사정에 따라 바뀌어질 수 있으며, 변경 시 어플 알림으로 추후 공지할 예정이오니 착오 없으시기 바랍니다. 기타 문의 사항은 유선으로 연락 주시기 바랍니다.';
  var SAMPLE_MINE = [['착오', '실수'], ['공지', '알림']];
  var LENS = [40, 50, 60], SIZES = [18, 22, 26];

  function clipT(s){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').slice(0, MAXT); }
  function word(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, MAXW); }
  function fresh(){ return { text: SAMPLE_TEXT, orig: SAMPLE_TEXT, len: 50, size: 22, big: false, mine: SAMPLE_MINE.map(function(x){ return x.slice(); }) }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.text !== 'string') return fresh();
    var mine = [];
    (Array.isArray(s.mine) ? s.mine : []).forEach(function(x){ if (Array.isArray(x) && word(x[0]) && mine.length < MAXMINE) mine.push([word(x[0]), word(x[1])]); });
    return { text: clipT(s.text), orig: clipT(typeof s.orig === 'string' ? s.orig : s.text), len: LENS.indexOf(s.len) >= 0 ? s.len : 50, size: SIZES.indexOf(s.size) >= 0 ? s.size : 22, big: !!s.big, mine: mine };
  }
  var st = load();
  function save(){ var ok = store.set(st); el.warn.hidden = !!ok; return ok; }

  // ── 점검 ──
  function isHangul(ch){ var c = ch ? ch.charCodeAt(0) : 0; return c >= 0xAC00 && c <= 0xD7A3; }
  function findAll(text){
    var taken = [], out = [];
    function free(s, e){ for (var i = 0; i < taken.length; i++) if (s < taken[i][1] && e > taken[i][0]) return false; return true; }
    function scan(list, type, start){
      list.slice().sort(function(a, b){ return b[0].length - a[0].length; }).forEach(function(p){
        var w = p[0], i = 0; if (!w) return;
        while ((i = text.indexOf(w, i)) >= 0){
          var e = i + w.length;
          if ((!start || !isHangul(text.charAt(i - 1))) && free(i, e)){ taken.push([i, e]); out.push({ s: i, e: e, w: w, to: p[1], type: type }); }
          i = e;
        }
      });
    }
    scan(st.mine, 'mine', false); scan(VERB, 'hard', true); scan(STIFF, 'stiff', false); scan(PASSIVE, 'passive', false);
    scan(HARD, 'hard', true); scan(FOREIGN, 'foreign', true);
    var m; NEG.lastIndex = 0;
    while ((m = NEG.exec(text))){ if (free(m.index, m.index + m[0].length)){ taken.push([m.index, m.index + m[0].length]); out.push({ s: m.index, e: m.index + m[0].length, w: m[0], to: '', type: 'neg' }); } }
    return out.sort(function(a, b){ return a.s - b.s; });
  }
  // 문장 나누기: 마침표·물음표·느낌표(뒤에 빈칸·줄 끝) 또는 줄바꿈
  function sentences(text){
    var out = [], s = 0, n = text.length;
    function push(a, b){ while (a < b && /\s/.test(text.charAt(a))) a++; while (b > a && /\s/.test(text.charAt(b - 1))) b--; if (b > a) out.push({ s: a, e: b, n: b - a }); }
    for (var i = 0; i < n; i++){
      var ch = text.charAt(i);
      if (ch === '\n'){ push(s, i); s = i + 1; }
      else if (/[.!?。]/.test(ch) && (i + 1 >= n || /\s/.test(text.charAt(i + 1)))){ push(s, i + 1); s = i + 1; }
    }
    push(s, n);
    return out;
  }
  function stats(text){
    var ss = sentences(text), hits = findAll(text), tot = 0;
    ss.forEach(function(x){ tot += x.n; });
    return { n: ss.length, avg: ss.length ? Math.round(tot / ss.length) : 0, long: ss.filter(function(x){ return x.n > st.len; }).length,
      hard: hits.filter(function(h){ return h.type !== 'foreign'; }).length, foreign: hits.filter(function(h){ return h.type === 'foreign'; }).length, ss: ss, hits: hits };
  }

  var IDP = 'pl' + NDT.uid().slice(0, 6) + '-';
  root.innerHTML =
    '<label class="pl-lab" for="' + IDP + 'ta"><b>점검할 글</b> <span class="ndt-muted">안내문·공지·문자를 붙여 넣으세요</span></label>' +
    '<textarea id="' + IDP + 'ta" class="ndt-in pl-ta" rows="6" maxlength="' + MAXT + '" placeholder="여기에 글을 붙여 넣으면 바로 점검해요"></textarea>' +
    '<p class="pl-warn" role="alert" hidden>⚠ 이 브라우저에 저장하지 못했어요 · 새로고침하면 글이 사라질 수 있어요</p>' +
    '<div class="pl-opts"><span class="pl-ol" id="' + IDP + 'len">긴 문장 기준</span><div class="pl-seg" role="group" aria-labelledby="' + IDP + 'len">' +
      LENS.map(function(n){ return '<button type="button" class="pl-len" data-n="' + n + '" aria-pressed="false">' + n + '자</button>'; }).join('') + '</div></div>' +
    '<p class="pl-score" aria-live="polite"></p>' +
    '<div class="pl-legend" aria-hidden="true"><span class="lg-long">긴 문장</span><span class="lg-hard">어려운 말·말투</span><span class="lg-foreign">외래어</span><span class="lg-neg">수동·두 번 부정</span></div>' +
    '<div class="pl-view" aria-label="점검 결과"></div>' +
    '<section class="pl-finds" aria-label="찾은 말과 바꿀 말">' +
      '<div class="pl-fh"><b>찾은 말</b><button type="button" class="ndt-btn sm acc pl-all">전부 바꾸기</button></div>' +
      '<p class="pl-msg" role="status" aria-live="polite"></p>' +
      '<ul class="pl-list"></ul>' +
    '</section>' +
    '<div class="ndt-row pl-acts"><button type="button" class="ndt-btn pri pl-copy">결과 복사</button><button type="button" class="ndt-btn pl-bigb" aria-expanded="false">큰 글씨로 보기</button><button type="button" class="ndt-btn ghost pl-undo">처음 글로 되돌리기</button></div><div class="pl-fbslot"></div>' +
    '<section class="pl-big" hidden aria-label="큰 글씨 미리보기">' +
      '<div class="pl-bh"><span class="ndt-muted">나이 많은 고객·처음 온 손님 눈으로 읽어 보세요</span><div class="pl-seg" role="group" aria-label="글자 크기">' +
        SIZES.map(function(n){ return '<button type="button" class="pl-size" data-n="' + n + '" aria-pressed="false">' + n + 'px</button>'; }).join('') + '</div></div>' +
      '<div class="pl-bigtxt"></div>' +
    '</section>' +
    '<section class="pl-mine" aria-label="내 사전">' +
      '<p class="pl-sub"><b>내 사전</b> <span class="ndt-muted">우리가 자주 쓰는 어려운 말과 바꿀 말을 더해요</span></p>' +
      '<div class="pl-mrow"><input class="ndt-in pl-mf" maxlength="' + MAXW + '" placeholder="낱말 · 예: 착오" aria-label="찾을 낱말" autocomplete="off"><span aria-hidden="true">→</span>' +
        '<input class="ndt-in pl-mt" maxlength="' + MAXW + '" placeholder="바꿀 말 · 예: 실수" aria-label="바꿀 말" autocomplete="off"><button type="button" class="ndt-btn pl-madd">더하기</button></div>' +
      '<p class="pl-merr" role="alert"></p>' +
      '<ul class="pl-mlist"></ul>' +
    '</section>' +
    '<div class="pl-tail"><button type="button" class="ndt-btn sm ghost pl-sample">예시로 되돌리기</button><span class="ndt-muted">글·내 사전은 이 브라우저에만 저장돼요 · 바꿀 말은 제안이니 앞뒤 말을 한 번 다듬어 주세요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ta: $('.pl-ta'), warn: $('.pl-warn'), score: $('.pl-score'), view: $('.pl-view'), list: $('.pl-list'), all: $('.pl-all'), msg: $('.pl-msg'), copy: $('.pl-copy'), bigb: $('.pl-bigb'), undo: $('.pl-undo'), big: $('.pl-big'), bigtxt: $('.pl-bigtxt'), mf: $('.pl-mf'), mt: $('.pl-mt'), merr: $('.pl-merr'), mlist: $('.pl-mlist'), acts: $('.pl-acts') };
  var cur = null, msgT = 0;
  function say(t){ el.msg.textContent = t; NDT.say(t); clearTimeout(msgT); msgT = setTimeout(function(){ el.msg.textContent = ''; }, 4000); }
  function grow(){ el.ta.style.height = 'auto'; el.ta.style.height = Math.min(Math.max(el.ta.scrollHeight + 2, 120), 320) + 'px'; }

  function renderView(){
    var text = st.text, longs = cur.ss.filter(function(x){ return x.n > st.len; }), hits = cur.hits;
    if (!text.trim()){ el.view.innerHTML = '<p class="pl-empty">글을 붙여 넣으면 여기에 표시돼요</p>'; return; }
    // 경계(긴 문장·낱말 표시의 시작·끝)로 잘라 조각마다 감쌈 — 겹쳐도 태그가 엇갈리지 않게
    var cut = { 0: 1 }; cut[text.length] = 1;
    longs.forEach(function(x){ cut[x.s] = 1; cut[x.e] = 1; });
    hits.forEach(function(h){ cut[h.s] = 1; cut[h.e] = 1; });
    var pts = Object.keys(cut).map(Number).sort(function(a, b){ return a - b; }), html = '', li = 0, hi = 0;
    for (var k = 0; k < pts.length - 1; k++){
      var a = pts[k], b = pts[k + 1], seg = NDT.esc(text.slice(a, b));
      while (li < longs.length && longs[li].e <= a) li++;
      while (hi < hits.length && hits[hi].e <= a) hi++;
      var h = hits[hi] && hits[hi].s <= a ? hits[hi] : null, L = longs[li] && longs[li].s <= a ? longs[li] : null;
      if (h) seg = '<mark class="pl-m t-' + h.type + '" title="' + NDT.esc(TYPES[h.type] + (h.to ? ' → ' + h.to : ' · 표시만')) + '">' + seg + '</mark>';
      if (L) seg = '<span class="pl-long" title="' + L.n + '자 · 나눠 보세요">' + seg + '</span>';
      html += seg;
    }
    el.view.innerHTML = html;
  }
  function groups(){
    var g = {}, list = [];
    cur.hits.forEach(function(h){ var k = h.type + '\u0000' + h.w; if (!g[k]){ g[k] = { type: h.type, w: h.w, to: h.to, n: 0 }; list.push(g[k]); } g[k].n++; });
    return list;
  }
  function renderList(){
    var gs = groups(), longs = cur.ss.filter(function(x){ return x.n > st.len; });
    var rows = gs.map(function(g, i){
      return '<li class="pl-r t-' + g.type + '"><span class="pl-tg">' + TYPES[g.type] + '</span>' +
        '<span class="pl-w"><b>' + NDT.esc(g.w) + '</b>' + (g.n > 1 ? ' <i>×' + g.n + '</i>' : '') + (g.to ? ' → <b class="pl-to">' + NDT.esc(g.to) + '</b>' : ' <span class="ndt-muted">' + (g.type === 'neg' ? '긍정문으로 바꿔 보세요' : '표시만 · 꼭 바꿀 필요는 없어요') + '</span>') + '</span>' +
        (g.to ? '<button type="button" class="ndt-btn sm pl-rep" data-i="' + i + '">바꾸기</button>' : '') + '</li>';
    });
    if (longs.length) rows.push('<li class="pl-r t-long"><span class="pl-tg">긴 문장</span><span class="pl-w">' + st.len + '자 넘는 문장 <b>' + longs.length + '개</b> <span class="ndt-muted">— 「~하며」「~하고」·쉼표에서 나눠 보세요</span></span></li>');
    el.list.innerHTML = rows.join('') || '<li class="pl-r pl-ok">찾은 어려운 말·긴 문장이 없어요 👍</li>';
    el.all.disabled = !gs.some(function(g){ return g.to; });
  }
  function renderScore(){
    var a = cur, t = '문장 ' + a.n + '개 · 평균 ' + a.avg + '자 · 긴 문장 ' + a.long + '개 · 어려운 말 ' + a.hard + '개 · 외래어 ' + a.foreign + '개';
    if (st.orig !== st.text && st.orig.trim()){ var o = stats(st.orig); t = '처음: 평균 ' + o.avg + '자 · 어려운 말 ' + o.hard + '개 → 지금: 평균 ' + a.avg + '자 · 어려운 말 ' + a.hard + '개 · 긴 문장 ' + a.long + '개'; }
    el.score.textContent = t;
    el.score.classList.toggle('good', !!st.text.trim() && a.hard === 0 && a.long === 0);
  }
  function renderOpts(){
    Array.prototype.forEach.call(root.querySelectorAll('.pl-len'), function(b){ b.setAttribute('aria-pressed', String(+b.getAttribute('data-n') === st.len)); });
    Array.prototype.forEach.call(root.querySelectorAll('.pl-size'), function(b){ b.setAttribute('aria-pressed', String(+b.getAttribute('data-n') === st.size)); });
    el.big.hidden = !st.big; el.bigb.setAttribute('aria-expanded', String(st.big)); el.bigb.textContent = st.big ? '큰 글씨 닫기' : '큰 글씨로 보기';
    el.bigtxt.style.fontSize = st.size + 'px';
    el.bigtxt.textContent = st.text.trim() ? st.text : '글을 붙여 넣으면 큰 글씨로 보여요';
    el.undo.disabled = st.orig === st.text;
    el.copy.disabled = !st.text.trim();
  }
  function renderMine(){
    el.mlist.innerHTML = st.mine.map(function(x, i){ return '<li class="pl-mi"><span><b>' + NDT.esc(x[0]) + '</b> → ' + (x[1] ? NDT.esc(x[1]) : '<span class="ndt-muted">표시만</span>') + '</span><button type="button" class="ndt-btn sm pl-mdel" data-i="' + i + '" aria-label="' + NDT.esc(x[0]) + ' 지우기">지우기</button></li>'; }).join('') ||
      '<li class="pl-mi ndt-muted">아직 더한 낱말이 없어요</li>';
  }
  function analyze(){ cur = stats(st.text); renderScore(); renderView(); renderList(); renderOpts(); }
  function renderAll(){ if (el.ta.value !== st.text) el.ta.value = st.text; grow(); renderMine(); analyze(); }

  // 바꾼 말 뒤 조사 맞추기 — 「수령을→받기를」「해당이→그가」「유선으로→전화로」
  function josa(to, rest){
    var j = jong(to); if (j < 0) return rest;
    var m = /^(을|를|은|는|이|가|과|와|으로|로)(?=$|[^가-힣]|(?:서|써|는|도|만)(?:$|[^가-힣]))/.exec(rest); if (!m) return rest;
    var P = { '을': ['를', '을'], '를': ['를', '을'], '은': ['는', '은'], '는': ['는', '은'], '이': ['가', '이'], '가': ['가', '이'], '과': ['와', '과'], '와': ['와', '과'], '으로': ['로', '으로'], '로': ['로', '으로'] }[m[1]];
    var nw = (m[1] === '으로' || m[1] === '로') ? (j === 0 || j === 8 ? '로' : '으로') : P[j === 0 ? 0 : 1];
    return nw + rest.slice(m[1].length);
  }
  function replace(pred){
    var hs = cur.hits.filter(function(h){ return h.to && pred(h); }), t = st.text;
    for (var i = hs.length - 1; i >= 0; i--) t = t.slice(0, hs[i].s) + hs[i].to + josa(hs[i].to, t.slice(hs[i].e));
    st.text = clipT(t); el.ta.value = st.text; grow(); save(); analyze();
    return hs.length;
  }

  el.ta.addEventListener('input', function(){ st.text = clipT(el.ta.value); st.orig = st.text; grow(); save(); analyze(); });
  function addMine(){
    var f = word(el.mf.value), t = word(el.mt.value);
    el.merr.textContent = '';
    if (!f){ el.merr.textContent = '찾을 낱말을 적어 주세요'; el.mf.focus(); return; }
    if (f === t){ el.merr.textContent = '낱말과 바꿀 말이 같아요'; return; }
    if (st.mine.length >= MAXMINE){ el.merr.textContent = '내 사전에는 ' + MAXMINE + '개까지 넣을 수 있어요'; return; }
    st.mine = st.mine.filter(function(x){ return x[0] !== f; }); st.mine.unshift([f, t]);
    el.mf.value = ''; el.mt.value = ''; save(); renderMine(); analyze(); say('내 사전에 「' + f + '」을(를) 더했어요'); el.mf.focus();
  }
  [el.mf, el.mt].forEach(function(inp){ inp.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); if (inp === el.mf && !el.mt.value) el.mt.focus(); else addMine(); } }); });

  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b) || b.disabled) return;
    if (b.classList.contains('pl-len')){ st.len = +b.getAttribute('data-n'); save(); analyze(); return; }
    if (b.classList.contains('pl-size')){ st.size = +b.getAttribute('data-n'); save(); renderOpts(); return; }
    if (b === el.bigb){ st.big = !st.big; save(); renderOpts(); return; }
    if (b.classList.contains('pl-rep')){
      var g = groups()[+b.getAttribute('data-i')]; if (!g) return;
      var n = replace(function(h){ return h.type === g.type && h.w === g.w; });
      say('「' + g.w + '」 ' + n + '곳을 「' + g.to + '」(으)로 바꿨어요'); return;
    }
    if (b === el.all){ var n2 = replace(function(){ return true; }); say(n2 + '곳을 바꿨어요 · 앞뒤 말을 한 번 다듬어 주세요'); return; }
    if (b === el.copy){ NDT.copy(st.text, { btn: b, fallbackParent: root.querySelector('.pl-fbslot') }); return; }
    if (b === el.undo){ st.text = st.orig; el.ta.value = st.text; grow(); save(); analyze(); say('처음 글로 되돌렸어요'); return; }
    if (b.classList.contains('pl-madd')){ addMine(); return; }
    if (b.classList.contains('pl-mdel')){
      var i = +b.getAttribute('data-i'), w = st.mine[i] && st.mine[i][0];
      NDT.confirm2(b, '한 번 더', function(){ st.mine = st.mine.filter(function(x){ return x[0] !== w; }); save(); renderMine(); analyze(); say('내 사전에서 「' + w + '」 지웠어요'); });
      return;
    }
    if (b.classList.contains('pl-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로', function(){ st = fresh(); store.clear(); el.warn.hidden = true; renderAll(); say('예시 글로 되돌렸어요'); });
    }
  });

  store.onChange(function(){
    var s = load(), typing = document.activeElement === el.ta;
    st.mine = s.mine; st.len = s.len; st.size = s.size; st.big = s.big;
    if (!typing){ st.text = s.text; st.orig = s.orig; }
    renderAll();
  });
  renderAll();
});
