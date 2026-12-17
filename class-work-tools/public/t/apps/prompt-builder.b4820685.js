/* AI 요청문 조립기 — 실제로 쓰는 최소 기능판
   다섯 칸(역할·상황·요청·형식·조건) + 칸마다 눌러 넣는 예시 보기 → 아래에 완성 요청문 미리보기(빈 칸은 노란 표시)
   · 「요청문 복사」 · 「다듬기 말」 한 줄 복사 · 전화번호·메일 꼴이 보이면 개인정보 경고
   · 「내 요청문 모음」: 이름·문서 종류 붙여 저장 · 종류 칩·낱말 찾기 · 복사 · 불러와 고치기 · 지우기(두 번 눌러 확인)
   · 처음엔 일반 사무 예시 요청문 3개 · 내 브라우저에 저장 · 예시로 되돌리기 */
NDT.register('prompt-builder', function(root, NDT){
  var store = NDT.store('prompt-builder');
  var MAXF = 1000, MAXNAME = 40, MAXLIB = 100;
  var KEYS = ['role', 'ctx', 'req', 'fmt', 'cond'];
  var KINDS = ['안내문', '회의록', '보고', '메일', '기타'];
  var FIELD = {
    role: { t: '역할', q: '누구처럼 답할까요?', ph: '예: 고객 안내문을 쉽게 쓰는 사무 담당자', ex: ['고객 안내문을 쉽고 친절하게 쓰는 사무 담당자', '회의 내용을 빠짐없이 정리하는 비서', '보고서를 간결하게 다듬는 기획 담당', '맞춤법과 띄어쓰기를 꼼꼼히 보는 교정자'], one: true },
    ctx: { t: '상황', q: '배경과 읽을 사람은?', ph: '예: 읽을 사람은 처음 오는 손님이고 문자로 받아요', ex: ['읽을 사람은 처음 오는 손님이에요', '읽을 사람은 바쁜 팀장님이라 1분 안에 읽어야 해요', '아래에 붙인 메모를 바탕으로 해 줘', '휴대폰 문자로 받아 보는 글이에요'] },
    req: { t: '요청', q: '무엇을 해 줄까요?', ph: '예: 행사 안내 문자를 써 줘', ex: ['안내문을 써 줘', '회의 메모를 정리해 줘', '주간 보고 초안을 써 줘', '아래 글을 읽기 쉽게 고쳐 줘'] },
    fmt: { t: '형식', q: '표·글머리·분량은?', ph: '예: 300자 안쪽, 날짜·장소는 글머리로', ex: ['표로 정리', '글머리 기호 5개 이내', '300자 안쪽', '제목 + 본문 3문단'] },
    cond: { t: '조건', q: '말투·하지 말 것·꼭 넣을 것', ph: '예: 존댓말, 과장 표현 쓰지 말 것', ex: ['존댓말로', '모르는 건 지어내지 말고 [확인 필요]로 남기기', '과장 표현(무조건·100%) 쓰지 말 것', '꼭 넣을 것: 날짜·시간·장소'] }
  };
  var TUNE = [
    ['더 짧게', '방금 답을 핵심만 남겨 지금의 절반 길이로 줄여 줘.'],
    ['더 쉬운 말로', '방금 답을 처음 읽는 사람도 바로 알아듣게 쉬운 말로 바꿔 줘. 어려운 한자어·외래어는 풀어 써 줘.'],
    ['표로', '방금 답을 표로 정리해 줘. 칸 이름은 내용에 맞게 정해 줘.'],
    ['말투 정중하게', '방금 답의 내용은 그대로 두고, 고객에게 보내도 될 만큼 정중한 말투로 바꿔 줘.'],
    ['빠진 것 찾기', '방금 답에서 틀렸거나 빠진 내용이 있는지 점검해서 목록으로 알려 줘.']
  ];
  // 일반 사무 예시 — 연락처는 {문의 전화} 같은 자리로(개인정보는 AI에 넣지 않게)
  var SAMPLE = [
    ['행사 안내문', '안내문', { role: '고객에게 보내는 안내문을 쉽고 친절하게 쓰는 사무 담당자', ctx: '다음 달 둘째 주 토요일 오후에 처음 오는 손님을 위한 무료 체험 행사를 열어요. 읽을 사람은 처음 오는 손님이고, 휴대폰 문자로 받아 봐요.', req: '행사 안내 문자를 써 줘.', fmt: '300자 안쪽. 날짜·시간·장소·준비물은 글머리 기호로.', cond: '존댓말로. 과장 표현(무조건·100%) 쓰지 말 것. 문의 전화는 {문의 전화} 자리로 남겨 둘 것.' }],
    ['회의록 정리', '회의록', { role: '회의 내용을 빠짐없이 정리하는 비서', ctx: '아래는 주간 회의를 받아 적은 메모예요. 읽을 사람은 회의에 오지 못한 팀원이에요.', req: '결정된 것·할 일·다음 회의 안건으로 정리해 줘.', fmt: '맨 위에 결정 사항 3줄 이내, 그 아래 표(할 일 | 담당 | 기한).', cond: '메모에 없는 내용은 지어내지 말고 [확인 필요]로 남기기. 사람 이름은 담당 A·B처럼 바꾸기.' }],
    ['주간 업무 보고', '보고', { role: '팀장에게 올리는 보고서를 간결하게 쓰는 기획 담당', ctx: '이번 주에 한 일을 적은 메모를 붙여요. 읽을 사람은 바쁜 팀장님이라 1분 안에 읽어야 해요.', req: '주간 업무 보고를 써 줘.', fmt: '이번 주 한 일 · 다음 주 할 일 · 도움이 필요한 것 세 묶음, 묶음마다 글머리 3개 이내.', cond: '숫자는 메모 그대로. 「열심히 노력함」 같은 빈말은 빼기. 정중한 보고 말투.' }]
  ];
  function clip(s, n){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').slice(0, n); }
  function one(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function cleanF(f){ var o = {}; f = f || {}; KEYS.forEach(function(k){ o[k] = clip(f[k], MAXF); }); return o; }
  function mk(name, kind, f, ex, id){ return { id: id || NDT.uid(), name: one(name, MAXNAME) || '이름 없는 요청문', kind: KINDS.indexOf(kind) >= 0 ? kind : '기타', f: cleanF(f), ex: !!ex }; }
  function sampleLib(){ return SAMPLE.map(function(x){ return mk(x[0], x[1], x[2], true); }); }
  function fresh(){ return { f: cleanF(SAMPLE[0][2]), lib: sampleLib(), edit: '' }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.lib)) return fresh();
    var seen = {}, lib = [];
    s.lib.forEach(function(x){ if (!x || lib.length >= MAXLIB) return; var id = typeof x.id === 'string' && /^[a-z0-9]{4,24}$/.test(x.id) && !seen[x.id] ? x.id : ''; var it = mk(x.name, x.kind, x.f, x.ex, id); seen[it.id] = 1; lib.push(it); });
    return { f: cleanF(s.f), lib: lib, edit: typeof s.edit === 'string' ? s.edit : '' };
  }
  var st = load(), kind = '', query = '', sayT = 0;
  function save(){ var ok = store.set({ v: 1, f: st.f, lib: st.lib, edit: st.edit }); el.warn.hidden = !!ok; return ok; }
  function byId(id){ for (var i = 0; i < st.lib.length; i++) if (st.lib[i].id === id) return st.lib[i]; return null; }

  // 「너는 ○○야.」 — 받침 있으면 「이야」
  function roleLine(r){
    r = r.trim(); if (!r) return '';
    if (/^(?:너는|넌|당신은)\s/.test(r) || /^(?:너는|당신은)/.test(r)) return r;
    var c = r.charCodeAt(r.length - 1);
    if (/[.!?。]$/.test(r)) return '너는 ' + r;
    if (/(?:야|이다|입니다|이에요|예요|이고)$/.test(r)) return '너는 ' + r.replace(/이고$/, '이야') + '.';   // 「담당자야」에 또 「야」를 붙이지 않게
    if (/(?:처럼|같이|답게|입장에서|눈으로)$/.test(r)) return '너는 ' + r + ' 답해 줘.';   // 「교정자처럼」
    var j = (c >= 0xAC00 && c <= 0xD7A3) ? ((c - 0xAC00) % 28 ? '이야.' : '야.') : '(이)야.';
    return '너는 ' + r + j;
  }
  function compose(f){
    var out = [];
    if (f.role.trim()) out.push(roleLine(f.role));
    ['ctx', 'req', 'fmt', 'cond'].forEach(function(k){ var v = f[k].trim(); if (v) out.push('[' + FIELD[k].t + ']\n' + v); });
    return out.join('\n\n');
  }
  function empties(f){ return KEYS.filter(function(k){ return !f[k].trim(); }); }
  var PII = /((?:\+82[-.\s]?|\b0)1[016789][-.\s)]?\d{3,4}[-.\s]?\d{4})|((?:\b02|\b0[3-6][1-5]|\b070)[-.\s)]\d{3,4}[-.\s]\d{4})|([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})|(\d{6}[-\s]?[1-8]\d{6})|(\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4})|(\d{2,6}-\d{2,6}-\d{4,8})/;   // 휴대·일반전화·메일·주민(외국인)번호·카드·계좌 꼴
  function hasPII(f){ return KEYS.some(function(k){ return PII.test(f[k]); }); }

  var IDP = 'pb' + NDT.uid().slice(0, 6) + '-';
  root.innerHTML =
    '<p class="pb-pii-note">🔒 붙여 넣기 전에 <b>개인정보(이름·연락처·주소)는 빼고</b> 넣으세요. {고객명}처럼 자리로 남겨 두면 돼요.</p>' +
    '<p class="pb-warn" role="alert" hidden>⚠ 이 브라우저에 저장하지 못했어요 · 새로고침하면 적은 내용이 사라질 수 있어요</p>' +
    '<div class="pb-fields">' + KEYS.map(function(k, i){
      var F = FIELD[k];
      return '<div class="pb-f" data-k="' + k + '">' +
        '<label class="pb-lab" for="' + IDP + k + '"><span class="pb-n">' + (i + 1) + '</span><b>' + F.t + '</b> <span class="pb-q">' + F.q + '</span></label>' +
        '<textarea id="' + IDP + k + '" class="ndt-in pb-ta" data-k="' + k + '" rows="2" maxlength="' + MAXF + '" placeholder="' + NDT.esc(F.ph) + '"></textarea>' +
        '<p class="pb-empty" aria-live="polite">이 칸이 비면 뻔한 답이 와요</p>' +
        '<div class="pb-exs" role="group" aria-label="' + F.t + ' 예시 넣기">' + F.ex.map(function(x, j){ return '<button type="button" class="pb-ex" data-k="' + k + '" data-i="' + j + '">+ ' + NDT.esc(x) + '</button>'; }).join('') + '</div>' +
      '</div>';
    }).join('') + '</div>' +
    '<section class="pb-out" aria-label="완성 요청문">' +
      '<div class="pb-out-h"><b>완성 요청문</b><span class="pb-score" aria-live="polite"></span></div>' +
      '<div class="pb-pv"></div>' +
      '<p class="pb-pii" role="alert" hidden>⚠ 전화번호·메일·주민번호·계좌·카드번호 꼴이 보여요 — 실제 개인 연락처라면 빼고 {연락처}처럼 바꿔 넣으세요</p>' +
      '<div class="ndt-row pb-acts"><button type="button" class="ndt-btn pri pb-copy">요청문 복사</button><button type="button" class="ndt-btn ghost pb-clear">칸 모두 비우기</button></div>' +
    '</section>' +
    '<section class="pb-tune" aria-label="다듬기 말">' +
      '<p class="pb-sub"><b>다듬기 말</b> <span class="ndt-muted">AI 답을 받은 뒤, 같은 대화에 이어 보낼 한 줄을 복사해요</span></p>' +
      '<div class="pb-tunes">' + TUNE.map(function(t, i){ return '<button type="button" class="ndt-btn sm pb-tb" data-i="' + i + '" title="' + NDT.esc(t[1]) + '">' + t[0] + '</button>'; }).join('') + '</div>' +
    '</section>' +
    '<section class="pb-save" aria-label="모음에 저장">' +
      '<p class="pb-sub"><b>잘 된 요청문은 모음에 저장</b> <span class="pb-editing ndt-muted"></span></p>' +
      '<div class="pb-srow"><input class="ndt-in pb-name" maxlength="' + MAXNAME + '" placeholder="이름 · 예: 행사 안내문" aria-label="요청문 이름" autocomplete="off">' +
        '<select class="ndt-in pb-kind" aria-label="문서 종류">' + KINDS.map(function(k){ return '<option>' + k + '</option>'; }).join('') + '</select></div>' +
      '<p class="pb-serr" role="alert"></p>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn acc pb-store">모음에 저장</button><button type="button" class="ndt-btn pb-storenew" hidden>새 요청문으로 저장</button></div>' +
    '</section>' +
    '<section class="pb-lib" aria-label="내 요청문 모음">' +
      '<p class="pb-sub"><b>내 요청문 모음</b> <span class="pb-msg" role="status" aria-live="polite"></span></p>' +
      '<input type="search" class="ndt-in pb-find" maxlength="40" placeholder="찾기 · 예: 회의, 보고" aria-label="모음에서 찾기" autocomplete="off">' +
      '<div class="pb-chips" role="group" aria-label="문서 종류로 걸러 보기"></div>' +
      '<p class="pb-note" hidden>들어 있는 요청문은 예시예요. 「불러와 고치기」로 내 일에 맞게 바꿔 저장하세요.</p>' +
      '<ul class="pb-list"></ul><p class="pb-none" hidden></p>' +
    '</section>' +
    '<div class="pb-tail"><button type="button" class="ndt-btn sm ghost pb-sample">예시로 되돌리기</button><span class="ndt-muted">적은 내용과 모음은 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { warn: $('.pb-warn'), pv: $('.pb-pv'), score: $('.pb-score'), pii: $('.pb-pii'), copy: $('.pb-copy'), name: $('.pb-name'), kind: $('.pb-kind'), serr: $('.pb-serr'), store: $('.pb-store'), storenew: $('.pb-storenew'), editing: $('.pb-editing'), find: $('.pb-find'), chips: $('.pb-chips'), list: $('.pb-list'), none: $('.pb-none'), note: $('.pb-note'), msg: $('.pb-msg'), out: $('.pb-out') };

  function say(t){ el.msg.textContent = t; NDT.say(t); clearTimeout(sayT); sayT = setTimeout(function(){ el.msg.textContent = ''; }, 4000); }
  function grow(ta){ ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 240) + 'px'; }
  function fillFields(){
    KEYS.forEach(function(k){ var ta = root.querySelector('.pb-ta[data-k="' + k + '"]'); if (ta.value !== st.f[k]) ta.value = st.f[k]; grow(ta); });
  }
  function renderOut(){
    var f = st.f, em = empties(f);
    KEYS.forEach(function(k){ root.querySelector('.pb-f[data-k="' + k + '"]').classList.toggle('is-empty', em.indexOf(k) >= 0); });
    var parts = [];
    KEYS.forEach(function(k){
      var v = f[k].trim();
      if (!v){ parts.push('<p class="pb-hole">[' + FIELD[k].t + '] 비어 있어요 · 이 칸이 비면 뻔한 답이 와요</p>'); return; }
      parts.push(k === 'role' ? '<p class="pb-line">' + NDT.esc(roleLine(v)) + '</p>' : '<p class="pb-line"><b>[' + FIELD[k].t + ']</b>\n' + NDT.esc(v) + '</p>');
    });
    el.pv.innerHTML = parts.join('');
    var txt = compose(f);
    el.score.textContent = em.length ? '다섯 칸 중 ' + (5 - em.length) + '칸 채움 · ' + NDT.won(txt.length) + '자' : '다섯 칸 모두 채움 · ' + NDT.won(txt.length) + '자';
    el.score.classList.toggle('ok', !em.length);
    el.pii.hidden = !hasPII(f);
    el.copy.disabled = !txt;
  }
  function renderEditing(){
    var x = st.edit ? byId(st.edit) : null;
    if (st.edit && !x) st.edit = '';
    el.editing.textContent = x ? '「' + x.name + '」 고치는 중' : '';
    el.store.textContent = x ? '고친 내용 저장' : '모음에 저장';
    el.storenew.hidden = !x;
  }
  function low(s){ return String(s).toLowerCase().replace(/\s+/g, ''); }
  function visible(){
    var q = low(query);
    return st.lib.filter(function(x){ return (!kind || x.kind === kind) && (!q || low(x.name + x.kind + KEYS.map(function(k){ return x.f[k]; }).join('')).indexOf(q) >= 0); });
  }
  function renderLib(){
    var n = {}; st.lib.forEach(function(x){ n[x.kind] = (n[x.kind] || 0) + 1; });
    if (kind && !n[kind]) kind = '';
    el.chips.innerHTML = '<button type="button" class="pb-chip" data-c="" aria-pressed="' + !kind + '">전체 <i>' + st.lib.length + '</i></button>' +
      KINDS.filter(function(k){ return n[k]; }).map(function(k){ return '<button type="button" class="pb-chip" data-c="' + k + '" aria-pressed="' + (kind === k) + '">' + k + ' <i>' + n[k] + '</i></button>'; }).join('');
    var vis = visible();
    el.list.innerHTML = vis.map(function(x){
      var first = (x.f.req || x.f.ctx || x.f.role).trim().split('\n')[0], nid = IDP + 'n' + x.id, db = ' aria-describedby="' + nid + '"';
      return '<li class="pb-it' + (st.edit === x.id ? ' on' : '') + '" data-id="' + x.id + '">' +
        '<p class="pb-it-h"><span class="pb-kc">' + NDT.esc(x.kind) + '</span><b id="' + nid + '">' + NDT.esc(x.name) + '</b></p>' +
        '<p class="pb-it-p">' + NDT.esc(first) + '</p>' +
        '<div class="pb-it-a"><button type="button" class="ndt-btn sm pb-icopy"' + db + '>복사</button><button type="button" class="ndt-btn sm pb-iload"' + db + '>불러와 고치기</button><button type="button" class="ndt-btn sm pb-idel"' + db + '>지우기</button></div>' +
      '</li>';
    }).join('');
    el.none.hidden = !!vis.length;
    el.none.textContent = st.lib.length ? '찾는 요청문이 없어요.' : '모음이 비어 있어요. 위에서 요청문을 만든 뒤 「모음에 저장」을 눌러 보세요.';
    el.note.hidden = !st.lib.some(function(x){ return x.ex; });
  }
  function renderAll(){ fillFields(); renderOut(); renderEditing(); renderLib(); }

  function store1(asNew){
    var name = one(el.name.value, MAXNAME), txt = compose(st.f);
    el.serr.textContent = '';
    if (!txt){ el.serr.textContent = '칸을 하나 이상 채운 뒤 저장해 주세요'; return; }
    if (!name){ el.serr.textContent = '요청문 이름을 적어 주세요'; el.name.focus(); return; }
    var x = !asNew && st.edit ? byId(st.edit) : null;
    if (x){ x.name = name; x.kind = el.kind.value; x.f = cleanF(st.f); x.ex = false; }
    else {
      if (st.lib.length >= MAXLIB){ el.serr.textContent = '모음에는 ' + MAXLIB + '개까지 넣을 수 있어요. 안 쓰는 요청문을 지워 주세요'; return; }
      x = mk(name, el.kind.value, st.f, false); st.lib.unshift(x);
    }
    st.edit = x.id; kind = ''; query = ''; el.find.value = '';
    var ok = save(); renderEditing(); renderLib();
    say(ok ? '「' + x.name + '」 저장했어요' : '모음에 넣었지만 브라우저에는 저장하지 못했어요');
  }

  root.addEventListener('input', function(e){
    var t = e.target;
    if (t.classList.contains('pb-ta')){ st.f[t.getAttribute('data-k')] = clip(t.value, MAXF); grow(t); renderOut(); save(); return; }
    if (t === el.find){ query = t.value.trim().slice(0, 40); renderLib(); return; }
    if (t === el.name && el.serr.textContent) el.serr.textContent = '';
  });
  el.find.addEventListener('keydown', function(e){ if (e.key === 'Escape'){ el.find.value = ''; query = ''; renderLib(); } });
  el.name.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); store1(false); } });

  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b) || b.disabled) return;
    if (b.classList.contains('pb-ex')){
      var k = b.getAttribute('data-k'), v = FIELD[k].ex[+b.getAttribute('data-i')], cur = st.f[k].trim();
      if (FIELD[k].one || !cur) st.f[k] = v;
      else if (cur.indexOf(v) < 0) st.f[k] = clip(cur + (/[.!?。]$/.test(cur) ? ' ' : '. ') + v, MAXF);
      fillFields(); renderOut(); save();
      var ta = root.querySelector('.pb-ta[data-k="' + k + '"]'); try { ta.focus({ preventScroll: true }); } catch(x){ ta.focus(); }
      return;
    }
    if (b === el.copy){ NDT.copy(compose(st.f), { btn: b, fallbackParent: el.out }); return; }
    if (b.classList.contains('pb-clear')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){ st.f = cleanF({}); st.edit = ''; el.name.value = ''; save(); renderAll(); say('다섯 칸을 비웠어요'); });
      return;
    }
    if (b.classList.contains('pb-tb')){ NDT.copy(TUNE[+b.getAttribute('data-i')][1], { btn: b, fallbackParent: root.querySelector('.pb-tune') }); return; }
    if (b === el.store){ store1(false); return; }
    if (b === el.storenew){ store1(true); return; }
    if (b.classList.contains('pb-chip')){ kind = b.getAttribute('data-c') || ''; renderLib(); return; }
    if (b.classList.contains('pb-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로', function(){ st = fresh(); store.clear(); kind = ''; query = ''; el.find.value = ''; el.name.value = ''; el.kind.value = KINDS[0]; el.warn.hidden = true; renderAll(); say('예시로 되돌렸어요'); });
      return;
    }
    var li = b.closest('.pb-it'), x = li ? byId(li.getAttribute('data-id')) : null; if (!x) return;
    if (b.classList.contains('pb-icopy')) NDT.copy(compose(x.f), { btn: b, fallbackParent: li });
    else if (b.classList.contains('pb-iload')){
      st.f = cleanF(x.f); st.edit = x.id; el.name.value = x.name; el.kind.value = x.kind; el.serr.textContent = '';
      save(); renderAll(); say('「' + x.name + '」을(를) 위 칸에 불러왔어요');
      var top = root.querySelector('.pb-fields'); if (top.scrollIntoView) top.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } else if (b.classList.contains('pb-idel')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){
        st.lib = st.lib.filter(function(y){ return y.id !== x.id; });
        if (st.edit === x.id) st.edit = '';
        save(); renderEditing(); renderLib(); say('「' + x.name + '」 지웠어요');
      });
    }
  });

  // 다른 탭에서 바뀌면 모음은 맞추고, 지금 적는 칸은 건드리지 않음
  store.onChange(function(){
    var s = load(), typing = document.activeElement && root.contains(document.activeElement) && document.activeElement.classList.contains('pb-ta');
    st.lib = s.lib; if (!typing){ st.f = s.f; st.edit = s.edit; }
    renderAll();
  });

  el.kind.value = (st.edit && byId(st.edit)) ? byId(st.edit).kind : KINDS[0];
  if (st.edit && byId(st.edit)) el.name.value = byId(st.edit).name;
  renderAll();
});
