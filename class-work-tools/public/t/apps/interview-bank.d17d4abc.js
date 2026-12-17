/* 면접 질문 은행 — 실제로 쓰는 최소 기능판
   직무 · 역량별 질문 모음(꼬리 질문 함께) → 직무·역량·낱말로 찾기 → 「담기」 → 지원자별 질문지(순서 바꾸기 · 메모 칸)
   질문지 인쇄 · 질문지 복사 · 질문 더하기·고치기·지우기 · 내 브라우저 저장 · 예시로 되돌리기 — 점수·합격 판단은 하지 않음 */
NDT.register('interview-bank', function(root, NDT){
  var store = NDT.store('interview-bank');
  var MAXQ = 500;
  var SQ = [
    ['공통', '책임감', '맡은 일을 끝까지 해낸 경험을 하나 말씀해 주세요.', '그때 가장 힘들었던 순간은 언제였고, 어떻게 넘겼나요?'],
    ['공통', '협업', '함께 일하던 사람과 의견이 달랐던 적이 있나요? 어떻게 풀었나요?', '다시 그 상황이면 무엇을 다르게 하겠어요?'],
    ['공통', '문제 해결', '일하다 예상 못 한 문제가 생겼을 때 어떻게 대처했는지 말씀해 주세요.', '그 결과를 누구에게 어떻게 알렸나요?'],
    ['공통', '지원 동기', '이 일을 고른 이유와 여기서 해 보고 싶은 일을 말씀해 주세요.', ''],
    ['생산직', '위생·안전', '작업장에 들어가기 전에 스스로 챙기는 위생 순서를 말씀해 주세요.', '바쁠 때 그 순서를 건너뛰고 싶었던 적이 있나요?'],
    ['생산직', '위생·안전', '동료가 안전 수칙을 지키지 않는 걸 봤다면 어떻게 하겠어요?', ''],
    ['생산직', '책임감', '교대 근무에서 다음 사람에게 넘길 때 무엇을 꼭 전하나요?', '전달이 빠져 문제가 생긴 적이 있나요?'],
    ['생산직', '직무 지식', '기계가 평소와 다른 소리를 내면 어떻게 하겠어요?', '혼자 고치지 말아야 할 때는 언제라고 생각하나요?'],
    ['품질 관리', '문제 해결', '같은 불량이 계속 나올 때 원인을 어떻게 찾아보겠어요?', '현장 작업자에게 어떻게 물어보겠어요?'],
    ['품질 관리', '직무 지식', '고객 클레임을 받았을 때 처음 1시간 안에 할 일을 순서대로 말씀해 주세요.', ''],
    ['영업', '고객 응대', '거래처가 납품 일정을 갑자기 당겨 달라고 하면 어떻게 하겠어요?', '안 되는 경우엔 어떻게 말하겠어요?'],
    ['영업', '협업', '생산팀과 거래처 요구가 부딪힐 때 어떻게 조율하겠어요?', ''],
    ['매장', '고객 응대', '손님이 상한 것 같다며 화를 낼 때 처음 하는 말은 무엇인가요?', '그다음 누구에게 어떻게 알리겠어요?'],
    ['매장', '책임감', '마감 때 혼자 남았는데 할 일이 다 안 끝났다면 어떻게 하겠어요?', '']
  ];
  function sample(){
    var q = SQ.map(function(x, i){ return { id: 'q' + i, j: x[0], c: x[1], t: '(예시) ' + x[2], f: x[3] }; });
    return { q: q, pick: ['q0', 'q4', 'q5', 'q6', 'q7'], who: '지원 01', date: NDT.dayKey(), by: '', fj: '', fc: '', fs: '' };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.q)) return sample();
    var q = s.q.slice(0, MAXQ).map(function(x){ return { id: String(x.id), j: String(x.j || '').slice(0, 30), c: String(x.c || '').slice(0, 30), t: String(x.t || '').slice(0, 300), f: String(x.f || '').slice(0, 300) }; });
    var ids = q.map(function(x){ return x.id; });
    return { q: q, pick: (Array.isArray(s.pick) ? s.pick : []).map(String).filter(function(id){ return ids.indexOf(id) >= 0; }), who: String(s.who || '').slice(0, 30), date: /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : NDT.dayKey(), by: String(s.by || '').slice(0, 30), fj: String(s.fj || ''), fc: String(s.fc || ''), fs: String(s.fs || '').slice(0, 30) };
  }
  var S = load(), saveOk = true, editing = '';
  function save(){ saveOk = store.set(S); paintNote(); }
  function qById(id){ for (var i = 0; i < S.q.length; i++) if (S.q[i].id === id) return S.q[i]; return null; }
  function uniq(k){ var a = []; S.q.forEach(function(x){ if (x[k] && a.indexOf(x[k]) < 0) a.push(x[k]); }); return a; }
  function norm(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }

  root.innerHTML =
    '<p class="ib-warn">나이·결혼·가족 계획처럼 직무와 상관없는 개인 사정을 묻는 질문은 넣지 않는 게 좋아요. 회사 채용 기준을 확인하세요.</p>' +
    '<section class="ib-bank ndt-noprint"><div class="ib-find">' +
      '<select class="ndt-in ib-fj" aria-label="직무로 거르기"></select><select class="ndt-in ib-fc" aria-label="역량으로 거르기"></select>' +
      '<input class="ndt-in ib-fs" type="search" maxlength="30" placeholder="낱말로 찾기" aria-label="질문 찾기"></div>' +
      '<p class="ib-cnt ndt-muted" aria-live="polite"></p><ul class="ib-ql"></ul>' +
      '<details class="ib-add"><summary>질문 더하기 · 고치기</summary><div class="ib-af">' +
        '<label><span class="ndt-k">직무</span><input class="ndt-in ib-aj" maxlength="30" placeholder="공통 · 생산직 …"></label>' +
        '<label><span class="ndt-k">역량</span><input class="ndt-in ib-ac" maxlength="30" placeholder="책임감 · 협업 …"></label>' +
        '<label class="ib-w"><span class="ndt-k">질문</span><textarea class="ndt-in ib-at" rows="2" maxlength="300"></textarea></label>' +
        '<label class="ib-w"><span class="ndt-k">꼬리 질문(있으면)</span><input class="ndt-in ib-af2" maxlength="300"></label></div>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn pri ib-asave">질문 더하기</button><button type="button" class="ndt-btn ghost ib-acancel" hidden>고치기 그만</button><span class="ib-amsg" aria-live="polite"></span></div></details>' +
    '</section>' +
    '<section class="ib-sheet"><h4 class="ib-h">면접 질문지</h4>' +
      '<div class="ib-meta"><label><span class="ndt-k">지원자(번호)</span><input class="ndt-in ib-who" maxlength="30"></label><label><span class="ndt-k">날짜</span><input type="date" class="ndt-in ib-date"></label><label><span class="ndt-k">면접관</span><input class="ndt-in ib-by" maxlength="30"></label></div>' +
      '<ol class="ib-pl"></ol></section>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri ib-print">질문지 인쇄</button>' +
      '<button type="button" class="ndt-btn ib-copy">질문지 복사</button>' +
      '<button type="button" class="ndt-btn ghost ib-clear">담은 질문 비우기</button>' +
      '<button type="button" class="ndt-btn ghost ib-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ib-note ndt-noprint"></p><div class="ib-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function opts(sel, list, cur, all){ sel.innerHTML = '<option value="">' + all + '</option>' + list.map(function(x){ return '<option value="' + NDT.esc(x) + '"' + (x === cur ? ' selected' : '') + '>' + NDT.esc(x) + '</option>'; }).join(''); if (list.indexOf(cur) < 0) sel.value = ''; }
  function paintBank(){
    opts($('.ib-fj'), uniq('j'), S.fj, '모든 직무'); opts($('.ib-fc'), uniq('c'), S.fc, '모든 역량');
    if ($('.ib-fs').value !== S.fs) $('.ib-fs').value = S.fs;
    var fj = $('.ib-fj').value, fc = $('.ib-fc').value, fs = norm(S.fs);
    var hit = S.q.filter(function(x){ return (!fj || x.j === fj) && (!fc || x.c === fc) && (!fs || norm(x.t + x.f + x.j + x.c).indexOf(fs) >= 0); });
    $('.ib-cnt').textContent = '질문 ' + S.q.length + '개 중 ' + hit.length + '개 보임 · 질문지에 ' + S.pick.length + '개 담음';
    $('.ib-ql').innerHTML = hit.map(function(x){
      var on = S.pick.indexOf(x.id) >= 0;
      return '<li data-id="' + NDT.esc(x.id) + '"' + (on ? ' class="on"' : '') + '><button type="button" class="ndt-btn sm ib-pick' + (on ? ' pri' : '') + '" aria-pressed="' + on + '">' + (on ? '담음 ✓' : '담기') + '</button>' +
        '<div class="ib-qt"><span class="ib-tags">' + (x.j ? '<i>' + NDT.esc(x.j) + '</i>' : '') + (x.c ? '<i>' + NDT.esc(x.c) + '</i>' : '') + '</span>' + NDT.esc(x.t) + (x.f ? '<small>↳ ' + NDT.esc(x.f) + '</small>' : '') + '</div>' +
        '<div class="ib-qb"><button type="button" class="ndt-btn sm ghost ib-edit">고치기</button><button type="button" class="ndt-btn sm ghost ib-del" aria-label="이 질문 지우기">✕</button></div></li>';
    }).join('') || '<li class="ndt-muted">맞는 질문이 없어요. 거르기를 풀거나 질문을 더하세요.</li>';
  }
  function paintSheet(){
    $('.ib-who').value === S.who || ($('.ib-who').value = S.who); $('.ib-date').value = S.date; $('.ib-by').value === S.by || ($('.ib-by').value = S.by);
    $('.ib-pl').innerHTML = S.pick.map(function(id, i){
      var x = qById(id); if (!x) return '';
      return '<li data-id="' + NDT.esc(id) + '"><div class="ib-pq"><b>' + NDT.esc(x.t) + '</b>' + (x.f ? '<small>↳ ' + NDT.esc(x.f) + '</small>' : '') + '<span class="ib-pt">' + NDT.esc([x.j, x.c].filter(Boolean).join(' · ')) + '</span><div class="ib-memo" aria-hidden="true"></div></div>' +
        '<div class="ib-pb ndt-noprint"><button type="button" class="ndt-btn sm ghost ib-up" aria-label="위로"' + (i ? '' : ' disabled') + '>▲</button><button type="button" class="ndt-btn sm ghost ib-dn" aria-label="아래로"' + (i < S.pick.length - 1 ? '' : ' disabled') + '>▼</button><button type="button" class="ndt-btn sm ghost ib-out" aria-label="질문지에서 빼기">✕</button></div></li>';
    }).join('') || '<li class="ndt-muted ib-empty">위 질문 모음에서 「담기」를 누르면 여기 질문지가 만들어져요.</li>';
    var none = !S.pick.length; $('.ib-print').disabled = none; $('.ib-copy').disabled = none;
  }
  function paint(){ paintBank(); paintSheet(); }
  function paintNote(){ $('.ib-note').textContent = saveOk ? '질문과 질문지는 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등).'; }

  $('.ib-fj').addEventListener('change', function(){ S.fj = this.value; save(); paintBank(); });
  $('.ib-fc').addEventListener('change', function(){ S.fc = this.value; save(); paintBank(); });
  $('.ib-fs').addEventListener('input', function(){ S.fs = this.value.slice(0, 30); save(); paintBank(); });
  $('.ib-ql').addEventListener('click', function(e){
    var li = e.target.closest('li[data-id]'); if (!li) return; var id = li.dataset.id;
    if (e.target.closest('.ib-pick')){ var i = S.pick.indexOf(id); if (i >= 0) S.pick.splice(i, 1); else S.pick.push(id); save(); paint(); var b = $('.ib-ql li[data-id="' + id + '"] .ib-pick'); if (b) b.focus(); NDT.say(i >= 0 ? '질문지에서 뺐어요' : '질문지에 담았어요'); return; }
    if (e.target.closest('.ib-edit')){ var x = qById(id); if (!x) return; editing = id; $('.ib-add').open = true; $('.ib-aj').value = x.j; $('.ib-ac').value = x.c; $('.ib-at').value = x.t; $('.ib-af2').value = x.f; $('.ib-asave').textContent = '고친 내용 저장'; $('.ib-acancel').hidden = false; $('.ib-at').focus(); return; }
    var d = e.target.closest('.ib-del'); if (d) NDT.confirm2(d, '지우기', function(){ S.q = S.q.filter(function(x){ return x.id !== id; }); S.pick = S.pick.filter(function(p){ return p !== id; }); if (editing === id) stopEdit(); save(); paint(); });
  });
  function stopEdit(){ editing = ''; ['.ib-at', '.ib-af2'].forEach(function(c){ $(c).value = ''; }); $('.ib-asave').textContent = '질문 더하기'; $('.ib-acancel').hidden = true; }
  $('.ib-acancel').addEventListener('click', stopEdit);
  $('.ib-asave').addEventListener('click', function(){
    var t = $('.ib-at').value.trim(), msg = $('.ib-amsg'); if (!t){ msg.textContent = '질문을 적어 주세요.'; $('.ib-at').focus(); return; }
    var v = { j: $('.ib-aj').value.trim().slice(0, 30), c: $('.ib-ac').value.trim().slice(0, 30), t: t.slice(0, 300), f: $('.ib-af2').value.trim().slice(0, 300) };
    if (editing){ var x = qById(editing); if (x){ x.j = v.j; x.c = v.c; x.t = v.t; x.f = v.f; } msg.textContent = '고쳤어요.'; stopEdit(); }
    else { if (S.q.length >= MAXQ){ msg.textContent = '질문이 너무 많아요.'; return; } v.id = NDT.uid(); S.q.push(v); msg.textContent = '질문을 더했어요.'; $('.ib-at').value = ''; $('.ib-af2').value = ''; }
    save(); paint(); NDT.say(msg.textContent);
  });
  $('.ib-pl').addEventListener('click', function(e){
    var li = e.target.closest('li[data-id]'); if (!li) return; var id = li.dataset.id, i = S.pick.indexOf(id); if (i < 0) return;
    if (e.target.closest('.ib-up') && i > 0){ S.pick.splice(i, 1); S.pick.splice(i - 1, 0, id); }
    else if (e.target.closest('.ib-dn') && i < S.pick.length - 1){ S.pick.splice(i, 1); S.pick.splice(i + 1, 0, id); }
    else if (e.target.closest('.ib-out')) S.pick.splice(i, 1);
    else return;
    save(); paint();
  });
  $('.ib-who').addEventListener('input', function(){ S.who = this.value.slice(0, 30); save(); });
  $('.ib-by').addEventListener('input', function(){ S.by = this.value.slice(0, 30); save(); });
  $('.ib-date').addEventListener('change', function(){ if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)){ S.date = this.value; save(); } });
  function sheetText(){
    var L = ['[면접 질문지] ' + (S.who || '') + ' · ' + NDT.dateKo(S.date, true) + (S.by ? ' · 면접관 ' + S.by : '')];
    S.pick.forEach(function(id, i){ var x = qById(id); if (!x) return; L.push((i + 1) + '. ' + x.t); if (x.f) L.push('   ↳ ' + x.f); });
    return L.join('\n');
  }
  $('.ib-print').addEventListener('click', function(){ NDT.print($('.ib-sheet'), '면접 질문지 ' + (S.who || '') + ' ' + S.date, { heading: false }); });
  $('.ib-copy').addEventListener('click', function(){ NDT.copy(sheetText(), { btn: this, fallbackParent: $('.ib-fbw') }); });
  $('.ib-clear').addEventListener('click', function(){ if (!S.pick.length) return; NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ S.pick = []; save(); paint(); }); });
  $('.ib-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); stopEdit(); store.clear(); saveOk = true; paint(); paintNote(); }); });
  store.onChange(function(v){ if (!v) return; S = load(); paint(); });
  paint(); paintNote();
});
