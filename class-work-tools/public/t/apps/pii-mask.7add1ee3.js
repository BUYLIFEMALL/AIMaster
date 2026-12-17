/* 개인정보 가리기 — 실제로 쓰는 최소 기능판 (R1)
   · 붙여 넣은 글(메모·설문 주관식·엑셀에서 복사한 표)에서 개인정보를 찾아 가린 글을 바로 보여 줌
     이름(「○○ 고객님·씨·선생님·과장님」 같은 단서 · 「성명: ○○」 · 표의 「이름」 칸 · 한 번 찾은 이름은 글 전체에서)
     휴대전화·일반전화 · 주민등록번호 · 생년월일(「생년월일·생일」 단서가 있을 때) · 이메일 · 계좌번호 · 주소(동·호수·번지·도로명 번호)
   · 가리는 방식: 이름 = 김○○ / 사람1 / ○○○ · 숫자 = 010-****-**** 모양 남기기 / 전화1 번호 붙이기
   · 「꼭 가릴 낱말」(쉼표·줄마다) · 「가리지 않을 낱말」 · 종류별 끄고 켜기
   · 몇 곳·종류별 몇 개 · 바뀐 곳 색 표시 · 결과 복사 · 표가 있으면 엑셀(CSV)로 저장
   · 원래 말 ↔ 가린 말 대응표는 이 화면에만(복사에 안 들어감) · 「AI 답을 원래 말로 되돌리기」
   · 저장 = 설정·낱말 목록만. 붙여 넣은 글은 사용자가 고를 때만(기본 저장 안 함) */
NDT.register('pii-mask', function(root, NDT){
  var store = NDT.store('pii-mask');
  var E = NDT.esc, MAXT = 20000, MAXW = 2000, MAXHIT = 3000;
  var KINDS = [
    ['name', '이름', '사람'], ['phone', '전화', '전화'], ['rrn', '주민번호', '주민번호'], ['birth', '생년월일', '생일'],
    ['email', '이메일', '이메일'], ['acct', '계좌·카드', '계좌'], ['addr', '주소', '주소']
  ];
  var KL = {}, KT = {}; KINDS.forEach(function(k){ KL[k[0]] = k[1]; KT[k[0]] = k[2]; }); KL.must = '지정 낱말'; KT.must = '가림';
  var ORDER = ['rrn', 'email', 'phone', 'acct', 'birth', 'addr', 'must', 'name'];   // 겹치면 앞쪽이 이김

  function sample(){
    return [
      '[상담 메모] 오전 전화 문의',
      '김민준 고객님(010-0000-1234)이 지난주 주문한 책상 배송이 늦다고 연락 주심.',
      '주소: 서울시 강서구 화곡로 123, 101동 1203호 — 경비실에 맡겨 달라고 하심.',
      '환불하면 입금 계좌 123456-00-000000(예금주 김민준)으로.',
      '가나다가구 이서연 대리님께 전달했고, 회신은 minjun@example.com 으로.',
      '',
      '[설문 주관식]',
      '- 박지호 강사님 설명이 쉬웠어요. (작성자 최수아, 생년월일 1990.03.15)',
      '- 접수처에서 정우진 씨가 끝까지 도와줬어요. 문의 02-0000-5678',
      '',
      '이름\t전화\t메모',
      '윤서준\t010-0000-5678\t주차 문의',
      '정다은\t010-0000-9012\t견적 요청'
    ].join('\n');
  }
  function defKinds(){ var o = {}; KINDS.forEach(function(k){ o[k[0]] = true; }); return o; }
  function fresh(){ return { text: sample(), ex: true, keep: false, nameMode: 'num', numMode: 'mask', kinds: defKinds(), must: '가나다가구', skip: '이서연', ai: '' }; }
  function str(v, n){ return String(v == null ? '' : v).slice(0, n); }
  function fromSaved(s){
    if (!s || typeof s !== 'object') return null;
    var k = defKinds();
    if (s.kinds && typeof s.kinds === 'object') Object.keys(k).forEach(function(x){ if (s.kinds[x] === false) k[x] = false; });
    var keep = s.keep === true, ex = !!s.ex;
    return {
      text: ex ? sample() : keep ? str(s.text, MAXT) : '', ex: ex, keep: keep,
      nameMode: ['mask', 'num', 'all'].indexOf(s.nameMode) >= 0 ? s.nameMode : 'num',
      numMode: ['mask', 'num'].indexOf(s.numMode) >= 0 ? s.numMode : 'mask',
      kinds: k, must: str(s.must, MAXW), skip: str(s.skip, MAXW), ai: keep ? str(s.ai, MAXT) : ''
    };
  }
  var saved = store.get(null), st = fromSaved(saved) || fresh(), droppedText = !!(saved && !saved.ex && !saved.keep && saved.hadText);
  var undo = null, saveOk = true, M = null;
  function snap(){ return JSON.stringify(st); }
  function save(){
    var o = { v: 1, ex: st.ex || undefined, keep: st.keep || undefined, nameMode: st.nameMode, numMode: st.numMode, kinds: st.kinds, must: st.must, skip: st.skip };
    if (st.keep && !st.ex){ o.text = st.text; o.ai = st.ai; }
    if (!st.keep && !st.ex && st.text.trim()) o.hadText = true;   // 다음에 열 때 「저장 안 해서 비웠어요」 안내만
    var ok = store.set(o);
    if (ok !== saveOk){ saveOk = ok; paintNote(); }
  }

  // ── 찾기 규칙 ──
  var TITLES = '대표이사|부사장|본부장|센터장|위원장|대표|사장|전무|상무|이사|부장|차장|실장|과장|팀장|대리|주임|매니저|선임|책임|수석|원장|소장|국장|관장|교장|교감|회장|선생|교수|위원|간사|프로|강사|기사|작가|코치|간호사|약사|변호사|세무사';
  var CUE = '고객님|고객|선생님|어머님|아버님|학생|씨|님|(?:' + TITLES + ')님?';
  var RX_CUE = new RegExp('([가-힣]{2,4})\\s?(?:' + CUE + ')', 'g');
  var LABELS = '성명|이름|성함|고객명|담당자|신청자|보호자|작성자|대표자|예금주|수신인|받는\\s?분|문의자|응답자|참가자|학생명';
  var RX_LAB = new RegExp('(?:' + LABELS + ')\\s*(?:[:：][ \\t]*| +)([가-힣]{2,4})(?=$|[\\s,，.)\\]）/|·])', 'gm');
  var RX_HEAD = new RegExp('^(?:' + LABELS + ')$');
  var STOP = ('고객 회원 손님 부모 학부모 선생 교수 사장 대표 담당자 담당 고객사 거래처 업체 회사 기관 센터 관리자 참가자 신청자 수강생 학생 귀하 선배 후배 주인 하느 '
    + '우리 저희 각 해당 모든 여러 이번 다음 귀사 관련 여러분 환자 보호자 아저 아가 마음 사모 팀원 직원 언니 오빠 누나 동생 어머 아버 할머 할아버 이모 삼촌 친구 '
    + '전화 연락처 휴대폰 메모 주소 번호 내용 날짜 일자 확인 미정 없음 비고 요청 문의 상대 상대방 본인 당사자 작성자 응답자 모두 다들 각자 접수처 강사 기사 작가 코치 간호사 약사 변호사 세무사 원장 회원분 고객분 사장님 손님분 '
    + TITLES.replace(/\|/g, ' ')).split(' ');
  var SURN2 = /^(남궁|선우|제갈|황보|독고|사공|서문)/;
  var SURN = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경';
  var NOTNAME = '오늘은 이번은 이것은 이건은 이분은 이점은 이달은 이곳은 이쪽은 오전은 오후은 정문은 문의은 신청은 한번은 전번은 전화은 주문은 방문은 고민은 고객은'.split(' ');
  function nameOk(w){
    if (!w || w.length < 2 || w.length > 4 || STOP.indexOf(w) >= 0) return false;
    if (w.length === 4 && !SURN2.test(w)) return false;
    if (/(?:에서|에게|께서|한테|으로|부터|까지|이랑|하고|[를을는은의와과에도만])$/.test(w) && w.length >= 3 && !(w.length === 3 && /은$/.test(w) && SURN.indexOf(w.charAt(0)) >= 0 && NOTNAME.indexOf(w) < 0)) return false;   // 「정다은·김하은」 같은 이름은 살림
    return true;
  }
  var RX_RRN = /(\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\s?[-–]?\s?[1-8][\d*]{6}/g;   // 뒷자리를 이미 *로 가린 것도(앞 생년월일이 남지 않게)
  var RX_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
  var RX_MOB = /(?:\+82[-.\s]?(?:\(0\))?\s?0?|0)1[016789][-.\s)]?\s?\d{3,4}[-.\s]?\d{4}/g;   // +82 10-… 국제 표기도
  var RX_TEL2 = /(?:02\d{7,8}|0[3-6][1-5]\d{7,8}|070\d{8})/g;   // 일반전화 붙여 씀(0310001111)
  var RX_CARD = /\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4}|\d{4}[-\s]\d{6}[-\s]\d{5}/g;   // 카드번호(4-4-4-4 · 4-6-5)
  var RX_TEL = /\(?(?:02|0[3-6][1-5]|070|050\d?)\)?[-.\s)]\s?\d{3,4}[-.\s]\d{4}/g;
  var RX_ACCT = /\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,3})?/g;
  var RX_ACCT2 = /(?:계좌번호|계좌|입금|은행|예금주|카드번호|카드|국민|신한|우리|하나|농협|기업|카카오뱅크|카카오|토스|케이뱅크|새마을|우체국|수협|신협|씨티|SC제일|부산|대구|경남|광주|전북|제주)[^\n\d]{0,14}(\d{10,16})/g;
  var BDATE = '(?:(?:19|20)?\\d{2}\\s?[.\\-\\/년]\\s?\\d{1,2}\\s?[.\\-\\/월]\\s?\\d{1,2}\\s?일?\\.?|(?:19|20)\\d{6}|\\d{6})';
  var RX_BIRTH = new RegExp('(?:생년월일|생일|출생일?|생년)\\s*[:：]?\\s*(' + BDATE + ')', 'g');
  var RX_BIRTH2 = /((?:19|20)\d{2}\s?[.\-\/년]\s?\d{1,2}\s?[.\-\/월]\s?\d{1,2}\s?일?\.?)\s?생(?![가-힣])/g;
  var NOTAFTER = '(?!\\d|[,.]\\d|(?:개|명|원|시|분|초|일|월|년|번(?!길|지)|%|장|건|위|회|차|kg|km|m|cm|층|호선|호점|세|살|배|권|대|곳|팀|박|만|천|억|\\s?%))';
  var RX_ROAD = new RegExp('([가-힣0-9]{1,12}(?:로|길))\\s?(\\d{1,4}(?:-\\d{1,4})?(?:\\s?번길\\s?\\d{1,4}(?:-\\d{1,4})?)?)(?![가-힣])' + NOTAFTER, 'g');
  var ROADSTOP = /(?:으로|새로|주로|바로|따로|서로|별로|대로|앞으로|뒤로|위로|정도로|이후로|그대로|마음대로|새길|한길|외길|오솔길|지름길|이길|저길|그길)$/;
  var RX_LOT = new RegExp('((?:[가-힣]{1,8}(?:동|리)|[가-힣]{1,6}\\d가))\\s?(\\d{1,5}(?:-\\d{1,5})?)(?:\\s?번지)?' + NOTAFTER, 'g');
  var LOTSTOP = /(?:활동|행동|운동|이동|자동|공동|변동|출동|노동|작동|연동|감동|충동|진동|파동|가동|발동|기동|난동|소동|부동|협동|합동|처리|관리|정리|거리|요리|수리|무리|원리|논리|의리|실리|권리|비리|순리|심리|경리|총리|대리|유리|진리|목리)$/;
  var RX_APT = /(\d{1,4}\s?동\s?)?(\d{2,5})\s?호(?![가-힣]|\d)|(\d{1,4}\s?동\s?)?(\d{2,5})\s?호(?=[에의는은가로도])/g;
  var RX_JIBUN = /\d{1,5}(?:-\d{1,5})?\s?번지/g;

  function digits(s){ return String(s).replace(/\D/g, ''); }
  function prevIs(text, i, rx){ return i > 0 && rx.test(text.charAt(i - 1)); }
  function each(rx, text, fn){ rx.lastIndex = 0; var m; while ((m = rx.exec(text))){ if (!m[0]){ rx.lastIndex++; continue; } fn(m); } }
  function words(s){
    var seen = {}, out = [];
    String(s || '').split(/[,，\n、]/).forEach(function(w){ w = w.trim().slice(0, 40); if (w && !seen[w] && out.length < 200){ seen[w] = 1; out.push(w); } });
    return out;
  }

  function scan(text){
    var cand = { rrn: [], email: [], phone: [], acct: [], birth: [], addr: [], must: [], name: [] }, K = st.kinds;
    function add(kind, s, e, orig){ if (cand[kind].length < MAXHIT) cand[kind].push({ kind: kind, s: s, e: e, orig: orig || text.slice(s, e) }); }
    if (K.rrn) each(RX_RRN, text, function(m){ var s = m.index, e = s + m[0].length; if (prevIs(text, s, /\d/) || /\d/.test(text.charAt(e))) return; add('rrn', s, e); });
    if (K.email) each(RX_EMAIL, text, function(m){ add('email', m.index, m.index + m[0].length); });
    if (K.phone){
      each(RX_MOB, text, function(m){ var s = m.index, e = s + m[0].length; if (prevIs(text, s, /\d/) || /\d/.test(text.charAt(e))) return; add('phone', s, e); });
      each(RX_TEL, text, function(m){ var s = m.index, e = s + m[0].length; if (prevIs(text, s, /\d/) || /\d/.test(text.charAt(e))) return; add('phone', s, e); });
      each(RX_TEL2, text, function(m){ var s = m.index, e = s + m[0].length; if (prevIs(text, s, /[\d\-+]/) || /[\d\-]/.test(text.charAt(e))) return; add('phone', s, e); });
    }
    if (K.acct){
      each(RX_CARD, text, function(m){ var s = m.index, e = s + m[0].length; if (prevIs(text, s, /[\d\-]/) || /[\d\-]/.test(text.charAt(e))) return; add('acct', s, e); });
      each(RX_ACCT, text, function(m){ var s = m.index, e = s + m[0].length, n = digits(m[0]).length; if (n < 10 || n > 16 || /^0(?:1[016789]|2|[3-6][1-5]|70|50)-/.test(m[0]) || prevIs(text, s, /[\d\-]/) || /[\d\-]/.test(text.charAt(e))) return; add('acct', s, e); });
      each(RX_ACCT2, text, function(m){ var s = m.index + m[0].length - m[1].length; if (/\d/.test(text.charAt(s + m[1].length))) return; add('acct', s, s + m[1].length); });
    }
    if (K.birth){
      each(RX_BIRTH, text, function(m){ var raw = m[1].replace(/\s+$/, ''), s = m.index + m[0].lastIndexOf(m[1]); add('birth', s, s + raw.length); });
      each(RX_BIRTH2, text, function(m){ var raw = m[1].replace(/\s+$/, ''); add('birth', m.index, m.index + raw.length); });
    }
    if (K.addr){
      each(RX_APT, text, function(m){ var s = m.index; if (prevIs(text, s, /\d/)) return; add('addr', s, s + m[0].length); });
      each(RX_ROAD, text, function(m){ var nm = m[1]; if (ROADSTOP.test(nm) || /^\d+(?:로|길)$/.test(nm)) return; var s = m.index + nm.length + (m[0].length - nm.length - m[2].length); add('addr', s, s + m[2].length); });
      each(RX_LOT, text, function(m){ var nm = m[1]; if (LOTSTOP.test(nm)) return; var s = m.index + nm.length, e = m.index + m[0].length; while (s < e && /\s/.test(text.charAt(s))) s++; add('addr', s, e); });
      each(RX_JIBUN, text, function(m){ if (prevIs(text, m.index, /[\d\-]/)) return; add('addr', m.index, m.index + m[0].length); });
    }
    // 꼭 가릴 낱말
    var skip = {}; words(st.skip).forEach(function(w){ skip[w] = 1; });
    var mustNames = [];
    words(st.must).forEach(function(w){
      if (skip[w]) return;
      var isName = /^[가-힣]{2,4}$/.test(w) && SURN.indexOf(w.charAt(0)) >= 0 && !/(?:로|길|동|구|시|군|읍|면|리|점|사|팀|과|부|실|원|회|관|청)$/.test(w);
      if (isName && K.name) mustNames.push(w);
      else { var i = text.indexOf(w); while (i >= 0 && cand.must.length < MAXHIT){ add('must', i, i + w.length); i = text.indexOf(w, i + w.length); } }
    });
    // 이름 — 단서로 찾은 이름 + 지정 이름 → 글 전체에서
    var names = {};
    if (K.name){
      each(RX_CUE, text, function(m){
        if (prevIs(text, m.index, /[가-힣]/)) return;
        var w = m[1], tm = new RegExp('^(.+?)(' + TITLES + ')$').exec(w);
        if (tm) w = tm[1];
        if (nameOk(w)) names[w] = 1;
      });
      each(RX_LAB, text, function(m){ if (nameOk(m[1])) names[m[1]] = 1; });
      // 엑셀에서 복사한 표 — 머리 줄에 「이름」「성명」 칸이 있으면 그 칸
      var col = -1;
      text.split('\n').forEach(function(line){
        if (line.indexOf('\t') < 0){ return; }
        var cells = line.split('\t').map(function(c){ return c.trim(); });
        var h = -1; cells.forEach(function(c, i){ if (h < 0 && RX_HEAD.test(c)) h = i; });
        if (h >= 0){ col = h; return; }
        var cm = col >= 0 ? new RegExp('^([가-힣]{2,4})(?:\\s*[(（][^)）]*[)）]|\\s+(?:' + TITLES + ')님?)?$').exec(cells[col] || '') : null;   // 「최민호(팀장)」「한지민 대리」도
        if (cm && STOP.indexOf(cm[1]) < 0 && (cm[1].length < 4 || SURN2.test(cm[1]))) names[cm[1]] = 1;   // 칸 하나가 통째로 이름 — 「정다은」처럼 은으로 끝나도
      });
    }
    mustNames.forEach(function(w){ names[w] = 1; });
    Object.keys(names).sort(function(a, b){ return b.length - a.length; }).forEach(function(w){
      if (skip[w]) return;
      var i = text.indexOf(w);
      while (i >= 0 && cand.name.length < MAXHIT){ if (!prevIs(text, i, /[가-힣]/) || mustNames.indexOf(w) >= 0) add('name', i, i + w.length); i = text.indexOf(w, i + w.length); }
    });
    // 겹치면 앞 순서가 이김 · 가리지 않을 낱말은 뺌
    var hits = [];
    function overlaps(h){ for (var i = 0; i < hits.length; i++) if (h.s < hits[i].e && h.e > hits[i].s) return true; return false; }
    ORDER.forEach(function(k){ cand[k].sort(function(a, b){ return a.s - b.s; }).forEach(function(h){ if (h.e > h.s && !skip[h.orig.trim()] && !overlaps(h)) hits.push(h); }); });
    hits.sort(function(a, b){ return a.s - b.s; });
    return build(text, hits);
  }

  // 가린 말 만들기 — 같은 원래 말은 같은 가린 말
  function phoneKey(o){ var d = digits(o); return /^\+/.test(o.trim()) && d.indexOf('82') === 0 ? '0' + d.slice(2).replace(/^0/, '') : d; }   // +82 10… = 010…
  function keyOf(h){ return h.kind + '|' + (h.kind === 'phone' ? phoneKey(h.orig) : /^(rrn|acct|birth)$/.test(h.kind) ? digits(h.orig) : h.kind === 'email' ? h.orig.toLowerCase() : h.orig.replace(/\s+/g, ' ')); }
  function maskOf(h, n){
    var o = h.orig;
    if (h.kind === 'name'){
      if (st.nameMode === 'num') return '사람' + n;
      if (st.nameMode === 'all') return '○○○';
      return o.charAt(0) + new Array(o.length).join('○');
    }
    if (st.numMode === 'num') return KT[h.kind] + n;
    if (h.kind === 'must') return new Array(Math.min(o.length, 6) + 1).join('○');
    if (h.kind === 'email') return '***@' + o.split('@')[1];
    if (h.kind === 'phone'){ var p = /^\+82[-.\s]?(?:\(0\))?\s?0?1\d/.exec(o) || /^\(?01\d/.exec(o) || /^\(?0\d{1,3}(?=\D)/.exec(o) || /^\(?0\d/.exec(o) || ['']; return p[0] + o.slice(p[0].length).replace(/\d/g, '*'); }   // 앞 번호(010·02·031)만 남김
    return o.replace(/\d/g, '*');
  }
  function build(text, hits){
    var map = {}, list = [], cnt = {}, plain = '', html = '', at = 0;
    hits.forEach(function(h){
      var k = keyOf(h), m = map[k];
      if (!m){ cnt[h.kind] = (cnt[h.kind] || 0) + 1; m = map[k] = { kind: h.kind, orig: h.orig, n: cnt[h.kind], times: 0 }; m.mask = maskOf(h, m.n); list.push(m); }
      m.times++;
      plain += text.slice(at, h.s) + m.mask;
      html += E(text.slice(at, h.s)) + '<mark class="pm-k-' + h.kind + '" title="' + E(KL[h.kind]) + '">' + E(m.mask) + '</mark>';
      at = h.e;
    });
    plain += text.slice(at); html += E(text.slice(at));
    var by = {}; hits.forEach(function(h){ by[h.kind] = (by[h.kind] || 0) + 1; });
    // 되돌리기용 — 가린 말 하나가 원래 말 하나일 때만
    var back = {}, amb = {};
    list.forEach(function(m){ if (back[m.mask] != null && back[m.mask] !== m.orig){ amb[m.mask] = 1; } else back[m.mask] = m.orig; });
    Object.keys(amb).forEach(function(k){ delete back[k]; });
    return { hits: hits, list: list, by: by, plain: plain, html: html, back: back, amb: Object.keys(amb) };
  }
  function restore(ai){
    var toks = Object.keys(M.back).sort(function(a, b){ return b.length - a.length; });
    if (!toks.length) return { plain: ai, html: E(ai), n: 0 };
    var rx = new RegExp('(?:' + toks.map(function(t){ return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')' + (st.nameMode === 'num' || st.numMode === 'num' ? '(?!\\d)' : ''), 'g');
    var plain = '', html = '', at = 0, n = 0, m;
    while ((m = rx.exec(ai))){
      var o = M.back[m[0]]; n++;
      plain += ai.slice(at, m.index) + o; html += E(ai.slice(at, m.index)) + '<mark class="pm-back">' + E(o) + '</mark>';
      at = m.index + m[0].length;
    }
    plain += ai.slice(at); html += E(ai.slice(at));
    return { plain: plain, html: html, n: n };
  }

  // ── 화면 ──
  var IDP = 'pm' + NDT.uid().slice(0, 6);
  function kindChips(){ return KINDS.map(function(k){ return '<label class="pm-kc pm-k-' + k[0] + '"><input type="checkbox" class="pm-kcb" data-k="' + k[0] + '"><span>' + k[1] + '</span></label>'; }).join(''); }
  root.innerHTML =
    '<p class="pm-ex" hidden>예시 메모·설문·표가 들어 있어요 — 내 글을 붙여 넣으면 예시 대신 그 글을 가려요.</p>' +
    '<p class="pm-drop" hidden>지난번 글은 저장하지 않아서 비웠어요(설정·낱말 목록은 그대로).</p>' +
    '<div class="pm-sec">' +
      '<label class="pm-lab" for="' + IDP + 't"><span class="ndt-k">가릴 글 붙여넣기</span><small class="ndt-muted">메모·설문 주관식·엑셀 표</small></label>' +
      '<textarea class="ndt-in pm-text" id="' + IDP + 't" rows="9" maxlength="' + MAXT + '" spellcheck="false" placeholder="개인정보가 든 글을 붙여 넣으세요(Ctrl+V, 맥은 ⌘V). 엑셀 표를 복사해 붙여도 돼요."></textarea>' +
      '<p class="ndt-muted pm-len"></p>' +
    '</div>' +
    '<div class="pm-set">' +
      '<div class="pm-sel"><label for="' + IDP + 'n">이름은</label><select class="ndt-in pm-nm" id="' + IDP + 'n"><option value="num">사람1·사람2 (번호)</option><option value="mask">김○○ (성만 남기기)</option><option value="all">○○○ (모두 가리기)</option></select></div>' +
      '<div class="pm-sel"><label for="' + IDP + 'u">숫자·주소는</label><select class="ndt-in pm-um" id="' + IDP + 'u"><option value="mask">010-****-**** (모양 남기기)</option><option value="num">전화1·계좌1 (번호)</option></select></div>' +
      '<fieldset class="pm-kinds"><legend class="ndt-muted">찾을 것</legend>' + kindChips() + '</fieldset>' +
      '<div class="pm-words">' +
        '<label class="pm-wl"><span><b>꼭 가릴 낱말</b> <small class="ndt-muted">쉼표나 줄마다 · 회사·가게·이름</small></span><textarea class="ndt-in pm-must" rows="2" maxlength="' + MAXW + '" spellcheck="false" placeholder="예: 가나다가구, 김하늘"></textarea></label>' +
        '<label class="pm-wl"><span><b>가리지 않을 낱말</b> <small class="ndt-muted">우리 직원·공개된 이름</small></span><textarea class="ndt-in pm-skip" rows="2" maxlength="' + MAXW + '" spellcheck="false" placeholder="예: 이서연"></textarea></label>' +
      '</div>' +
    '</div>' +
    '<div class="pm-sec pm-res">' +
      '<div class="pm-rh"><p class="ndt-k">가린 글</p><p class="pm-sum" aria-live="polite"></p></div>' +
      '<div class="pm-out" tabindex="0" aria-label="가린 글"></div>' +
      '<div class="ndt-row pm-act"><button type="button" class="ndt-btn pri pm-copy">가린 글 복사</button><button type="button" class="ndt-btn sm ghost pm-csv" hidden>엑셀(CSV)로 저장</button></div>' +
    '</div>' +
    '<details class="pm-map" open><summary><b>원래 말 ↔ 가린 말</b> <small>이 화면에만 보여요 · 복사에 안 들어가요</small></summary><div class="pm-ml"></div></details>' +
    '<details class="pm-back"><summary><b>AI 답을 원래 말로 되돌리기</b> <small>가린 글을 AI가 고쳐 준 걸 붙여 넣기</small></summary>' +
      '<textarea class="ndt-in pm-ai" rows="5" maxlength="' + MAXT + '" spellcheck="false" aria-label="AI가 고쳐 준 글" placeholder="AI가 돌려준 글을 붙여 넣으면 「사람1」 같은 가린 말을 원래 말로 바꿔요."></textarea>' +
      '<div class="pm-bout" tabindex="0" aria-label="원래 말로 되돌린 글" hidden></div><p class="pm-bnote ndt-muted" aria-live="polite"></p>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm pm-bcopy" hidden>되돌린 글 복사</button></div>' +
    '</details>' +
    '<label class="pm-keep"><input type="checkbox" class="pm-keepcb"><span>붙여 넣은 글도 이 브라우저에 저장 <small>(기본은 저장 안 함 — 개인정보라서)</small></span></label>' +
    '<p class="pm-msg" aria-live="polite"></p>' +
    '<div class="ndt-row pm-foot"><button type="button" class="ndt-btn pm-clear">새 글</button><button type="button" class="ndt-btn sm ghost pm-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted pm-note"></p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.pm-ex'), drop: $('.pm-drop'), text: $('.pm-text'), len: $('.pm-len'), nm: $('.pm-nm'), um: $('.pm-um'), must: $('.pm-must'), skip: $('.pm-skip'),
    sum: $('.pm-sum'), out: $('.pm-out'), copy: $('.pm-copy'), csv: $('.pm-csv'), ml: $('.pm-ml'), ai: $('.pm-ai'), bout: $('.pm-bout'), bnote: $('.pm-bnote'), bcopy: $('.pm-bcopy'),
    keep: $('.pm-keepcb'), msg: $('.pm-msg'), note: $('.pm-note') };

  function paintNote(){
    el.note.textContent = saveOk ? '글은 이 화면 안에서만 바뀌어요(어디로도 보내지 않아요). 저장되는 것은 설정·낱말 목록' + (st.keep ? '과 글이에요. 공용 컴퓨터라면 「새 글」로 비우세요.' : '뿐이에요.')
      : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 설정은 창을 닫으면 사라져요.';
    el.note.classList.toggle('pm-warn', !saveOk);
  }
  function paintInputs(){
    var a = document.activeElement;
    if (a !== el.text) el.text.value = st.text;
    if (a !== el.must) el.must.value = st.must;
    if (a !== el.skip) el.skip.value = st.skip;
    if (a !== el.ai) el.ai.value = st.ai;
    el.nm.value = st.nameMode; el.um.value = st.numMode; el.keep.checked = st.keep;
    root.querySelectorAll('.pm-kcb').forEach(function(cb){ cb.checked = !!st.kinds[cb.getAttribute('data-k')]; });
    el.len.textContent = st.text.length ? NDT.won(st.text.length) + '자' : '';
    el.ex.hidden = !st.ex;
  }
  function paintResult(){
    M = scan(st.text);
    if (!st.text.trim()){
      el.out.innerHTML = '<span class="pm-empty">글을 붙여 넣으면 이름·전화·주민등록번호·생년월일·이메일·계좌·카드·주소를 찾아 가린 글을 여기에 보여 드려요.</span>';
      el.sum.textContent = ''; el.copy.disabled = true; el.csv.hidden = true;
    } else {
      el.out.innerHTML = M.html; el.copy.disabled = false; el.csv.hidden = st.text.indexOf('\t') < 0;
      var n = M.hits.length, parts = KINDS.concat([['must', '지정 낱말']]).filter(function(k){ return M.by[k[0]]; }).map(function(k){ return '<span class="pm-b pm-k-' + k[0] + '">' + k[1] + ' ' + M.by[k[0]] + '</span>'; });
      el.sum.innerHTML = n ? '<b>' + n + '곳 가렸어요</b> ' + parts.join('') : '<b>가릴 곳을 못 찾았어요</b> <small>이름은 「꼭 가릴 낱말」에 적어 주세요</small>';
    }
    el.ml.innerHTML = M.list.length ? '<ul class="pm-rows">' + M.list.map(function(m, i){
      return '<li><span class="pm-b pm-k-' + m.kind + '">' + E(KL[m.kind]) + '</span><span class="pm-o">' + E(m.orig) + '</span><span class="pm-arw" aria-hidden="true">→</span><span class="pm-m">' + E(m.mask) + '</span>' +
        (m.times > 1 ? '<small class="pm-t">' + m.times + '곳</small>' : '') + '<button type="button" class="ndt-btn sm ghost pm-unmask" data-i="' + i + '" aria-label="「' + E(m.orig) + '」 가리지 않기">빼기</button></li>';
    }).join('') + '</ul>' + (M.amb.length ? '<p class="pm-amb">「' + M.amb.map(E).join('」「') + '」는 여러 원래 말이 같은 모양이라 AI 답을 되돌릴 때 못 바꿔요 — 되돌리려면 「사람1」「전화1」 같은 번호 방식을 고르세요.</p>' : '')
      : '<p class="ndt-muted pm-none">아직 가린 것이 없어요.</p>';
    paintBack();
  }
  function paintBack(){
    if (!st.ai.trim()){ el.bout.hidden = true; el.bcopy.hidden = true; el.bnote.textContent = M.list.length ? '위 대응표로 되돌려요. 원래 글이 위 칸에 있어야 해요.' : ''; return; }
    var r = restore(st.ai);
    el.bout.hidden = false; el.bout.innerHTML = r.html; el.bcopy.hidden = false; el.bcopy._plain = r.plain;
    el.bnote.textContent = r.n ? r.n + '곳을 원래 말로 바꿨어요(초록 표시). 이 글에는 개인정보가 다시 들어 있어요.' : '바꿀 가린 말을 못 찾았어요. 위 칸에 처음 가린 글이 그대로 있는지 보세요.';
  }
  function renderAll(){ paintInputs(); paintResult(); }
  var lastMsg = null;
  function say(msg, withUndo){
    undo = withUndo || null;
    var key = msg + (withUndo ? '\u0001' : ''); if (key === lastMsg) return; lastMsg = key;
    el.msg.innerHTML = E(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm pm-undo">되돌리기</button>' : '');
  }

  // ── 입력 ──
  var timer = 0;
  function later(){ clearTimeout(timer); timer = setTimeout(function(){ paintResult(); save(); }, 150); }
  el.text.addEventListener('input', function(){ st.text = el.text.value.slice(0, MAXT); st.ex = false; el.drop.hidden = true; el.len.textContent = st.text.length ? NDT.won(st.text.length) + '자' : ''; el.ex.hidden = true; later(); });
  el.text.addEventListener('paste', function(e){
    if (!st.ex || !e.clipboardData) return;
    var t = String(e.clipboardData.getData('text/plain') || '').replace(/\r\n?/g, '\n');
    if (!t.trim()) return;
    e.preventDefault();
    st.text = t.slice(0, MAXT); st.ex = false; st.ai = ''; el.text.value = st.text; el.drop.hidden = true; renderAll(); save();
    try { el.text.setSelectionRange(0, 0); el.text.scrollTop = 0; } catch(x){}
    say('예시 대신 붙여 넣은 글을 가렸어요.');
  });
  el.must.addEventListener('input', function(){ st.must = el.must.value.slice(0, MAXW); later(); });
  el.skip.addEventListener('input', function(){ st.skip = el.skip.value.slice(0, MAXW); later(); });
  el.ai.addEventListener('input', function(){ st.ai = el.ai.value.slice(0, MAXT); clearTimeout(timer); timer = setTimeout(function(){ paintBack(); save(); }, 150); });
  el.nm.addEventListener('change', function(){ st.nameMode = el.nm.value; paintResult(); save(); });
  el.um.addEventListener('change', function(){ st.numMode = el.um.value; paintResult(); save(); });
  root.addEventListener('change', function(e){
    var t = e.target;
    if (t.classList.contains('pm-kcb')){ st.kinds[t.getAttribute('data-k')] = t.checked; paintResult(); save(); }
    else if (t === el.keep){ st.keep = t.checked; save(); paintNote(); say(st.keep ? '이제 붙여 넣은 글도 이 브라우저에 저장해요.' : '이제 글은 저장하지 않아요(설정·낱말 목록만).'); }
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var c = b.classList;
    if (c.contains('pm-copy')){ if (M && M.plain.trim()) NDT.copy(M.plain, { btn: b, fallbackParent: el.out.parentNode, okText: '복사했어요' }); }
    else if (c.contains('pm-bcopy')){ if (b._plain) NDT.copy(b._plain, { btn: b, fallbackParent: el.bout.parentNode, okText: '복사했어요' }); }
    else if (c.contains('pm-csv')){
      var rows = M.plain.split('\n').filter(function(l){ return l.indexOf('\t') >= 0; }).map(function(l){ return l.split('\t'); });
      if (rows.length){ NDT.csv('가린표_' + NDT.dayKey(NDT.now()) + '.csv', rows, { text: rows[0].map(function(_, i){ return i; }) }); say('가린 표를 엑셀(CSV)로 저장했어요.'); }
    }
    else if (c.contains('pm-unmask')){
      var m = M.list[+b.getAttribute('data-i')]; if (!m) return;
      var s0 = snap(), w = m.orig.trim();
      if (m.kind === 'must'){ st.must = words(st.must).filter(function(x){ return x !== w; }).join(', '); }
      st.skip = (st.skip.trim() ? st.skip.replace(/\s+$/, '') + ', ' : '') + w;
      renderAll(); save(); say('「' + w + '」는 가리지 않아요(가리지 않을 낱말에 넣음).', s0);
    }
    else if (c.contains('pm-clear')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        var s0 = snap(); st.text = ''; st.ai = ''; st.ex = false; renderAll(); save();
        say('글을 비웠어요. 설정·낱말 목록은 그대로예요.', s0); el.text.focus();
      });
    }
    else if (c.contains('pm-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ st = fresh(); el.drop.hidden = true; renderAll(); save(); paintNote(); say('예시로 되돌렸어요.'); });
    }
    else if (c.contains('pm-undo')){
      if (!undo) return; var back = JSON.parse(undo); undo = null;
      st = back; renderAll(); save(); paintNote(); say('되돌렸어요.');
    }
  });
  store.onChange(function(v){
    var a = document.activeElement; if (a && root.contains(a)) a.blur();
    var n = fromSaved(v) || fresh();
    if (!n.keep && !n.ex && !v.ex){ n.text = st.text; n.ai = st.ai; }   // 글은 저장 안 하니 이 창 글은 그대로
    st = n; undo = null; renderAll(); paintNote();
  });

  if (droppedText) el.drop.hidden = false;
  paintNote(); renderAll(); save();
});
