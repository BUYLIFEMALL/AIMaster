/* 서류 심사 기준 체크표 — 실제로 쓰는 최소 기능판
   직무별 기준 항목(필수·우대) → 지원자마다 항목별 「충족 · 부족 · 확인 필요」 + 근거 한 줄
   요약표(지원자 × 항목 ○ × ?) · 충족·부족·확인 필요·안 봄 개수 · 필수 부족 표시 — 합격·불합격 판정은 하지 않음(사람이)
   요약 복사 · 인쇄 · 내 브라우저 저장 · 예시로 되돌리기 · 이름 대신 지원 번호 권장 */
NDT.register('resume-screen', function(root, NDT){
  var store = NDT.store('resume-screen');
  var V = { ok: ['충족', '○'], no: ['부족', '×'], chk: ['확인 필요', '?'] };
  function sample(){
    var c = [['c1', '식품 제조 현장 근무 1년 이상', true], ['c2', '교대 근무 가능', true], ['c3', '위생 관련 교육 이수', false], ['c4', '지게차 운전 가능', false], ['c5', '엑셀로 일지 작성 가능', false]];
    var crit = c.map(function(x){ return { id: x[0], n: '(예시) ' + x[1], must: x[2] }; });
    function m(o){ var r = {}; Object.keys(o).forEach(function(k){ r[k] = { v: o[k][0], t: o[k][1] || '' }; }); return r; }
    return { role: '(예시) 생산 · 위생 관리 담당', crit: crit, cur: 'p1', apps: [
      { id: 'p1', n: '지원 01', m: m({ c1: ['ok', '경력란: 제과 공장 2년 3개월'], c2: ['ok', '자기소개서에 「야간 가능」'], c3: ['chk', '수료증 날짜가 안 보임'], c4: ['no', '언급 없음'], c5: ['ok', '경력란: 생산 일지 작성'] }) },
      { id: 'p2', n: '지원 02', m: m({ c1: ['no', '음식점 홀 근무 1년(제조 아님)'], c2: ['ok', '지원서 체크'], c3: ['ok', '위생 교육 수료증 첨부'], c4: ['ok', '자격증 사본 첨부'] }) },
      { id: 'p3', n: '지원 03', m: m({ c1: ['chk', '경력 8개월 + 실습 6개월 — 합쳐도 되는지 확인'], c2: ['chk', '주간만 가능하다고 적힘'], c5: ['ok', ''] }) }
    ] };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.crit) || !Array.isArray(s.apps)) return sample();
    return { role: String(s.role || '').slice(0, 60), cur: String(s.cur || ''),
      crit: s.crit.slice(0, 30).map(function(c){ return { id: String(c.id), n: String(c.n || '').slice(0, 80), must: !!c.must }; }),
      apps: s.apps.slice(0, 200).map(function(a){ var m = {}; Object.keys(a.m || {}).forEach(function(k){ var x = a.m[k] || {}; m[k] = { v: V[x.v] ? x.v : '', t: String(x.t || '').slice(0, 200) }; }); return { id: String(a.id), n: String(a.n || '').slice(0, 30), m: m }; }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); paintNote(); }
  function appById(id){ for (var i = 0; i < S.apps.length; i++) if (S.apps[i].id === id) return S.apps[i]; return null; }
  function count(a){
    var r = { ok: 0, no: 0, chk: 0, none: 0, mustNo: 0, mustChk: 0 };
    S.crit.forEach(function(c){ var x = a.m[c.id], v = x && x.v; if (!v) r.none++; else r[v]++; if (c.must && v === 'no') r.mustNo++; if (c.must && v === 'chk') r.mustChk++; });
    return r;
  }
  function flag(r){
    if (r.mustNo) return '<span class="rs-tag rs-no">필수 부족 ' + r.mustNo + '</span>';
    if (r.mustChk || r.chk) return '<span class="rs-tag rs-chk">확인할 것 ' + r.chk + '</span>';
    if (r.none) return '<span class="rs-tag rs-none">안 본 항목 ' + r.none + '</span>';
    return '<span class="rs-tag rs-ok">기준 모두 봄</span>';
  }

  root.innerHTML =
    '<div class="rs-top"><label class="rs-role"><span class="ndt-k">직무</span><input class="ndt-in rs-rolein" maxlength="60" placeholder="예: 생산직 · 품질 관리"></label></div>' +
    '<p class="rs-warn">합격·불합격은 도구가 정하지 않아요. 기준마다 사실과 근거만 적고, 판단은 사람이 해요. 이름 대신 <b>지원 번호</b>를 쓰면 화면이 보여도 안전해요.</p>' +
    '<details class="rs-crit ndt-noprint"><summary>기준 항목 고치기 <span class="rs-cn"></span></summary><ul class="rs-cl"></ul>' +
      '<div class="ndt-row"><input class="ndt-in rs-newc" maxlength="80" placeholder="새 기준 항목(예: 운전면허 1종 보통)" aria-label="새 기준 항목"><label class="rs-mk"><input type="checkbox" class="rs-newm"> 필수</label><button type="button" class="ndt-btn rs-addc">항목 더하기</button></div>' +
      '<p class="ndt-muted rs-tip">기준은 공고에 적은 자격과 같게 쓰세요. 나이·성별·가족처럼 직무와 상관없는 항목은 넣지 않는 게 좋아요(회사 기준 확인).</p></details>' +
    '<section class="rs-one ndt-noprint"><div class="rs-ah"><select class="ndt-in rs-sel" aria-label="지원자 고르기"></select>' +
      '<input class="ndt-in rs-newa" maxlength="30" placeholder="지원 번호" aria-label="새 지원자 번호"><button type="button" class="ndt-btn rs-adda">지원자 더하기</button><button type="button" class="ndt-btn sm ghost rs-dela">이 지원자 지우기</button></div>' +
      '<ul class="rs-ml"></ul></section>' +
    '<section class="rs-sum"><h4 class="rs-h">요약표</h4><div class="rs-tw"><table class="rs-t"><thead></thead><tbody></tbody></table></div><p class="ndt-muted rs-legend">○ 충족 · × 부족 · ? 확인 필요 · 빈칸 안 봄 · <b>필</b> = 필수 항목</p></section>' +
    '<div class="ndt-row ndt-noprint">' +
      '<button type="button" class="ndt-btn pri rs-copy">요약 복사</button>' +
      '<button type="button" class="ndt-btn rs-print">요약표 인쇄</button>' +
      '<button type="button" class="ndt-btn ghost rs-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted rs-note ndt-noprint"></p><div class="rs-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function paintCrit(){
    $('.rs-cn').textContent = '(' + S.crit.length + '개 · 필수 ' + S.crit.filter(function(c){ return c.must; }).length + ')';
    $('.rs-cl').innerHTML = S.crit.map(function(c){
      return '<li data-id="' + NDT.esc(c.id) + '"><input class="ndt-in rs-cnm" maxlength="80" aria-label="기준 항목" value="' + NDT.esc(c.n) + '"><label class="rs-mk"><input type="checkbox" class="rs-cmust"' + (c.must ? ' checked' : '') + '> 필수</label><button type="button" class="ndt-btn sm ghost rs-cdel" aria-label="이 항목 지우기">✕</button></li>';
    }).join('');
  }
  function paintOne(){
    var a = appById(S.cur) || S.apps[0]; if (a) S.cur = a.id;
    $('.rs-sel').innerHTML = S.apps.map(function(x){ return '<option value="' + NDT.esc(x.id) + '"' + (a && x.id === a.id ? ' selected' : '') + '>' + NDT.esc(x.n || '(번호 없음)') + '</option>'; }).join('') || '<option value="">지원자를 더하세요</option>';
    $('.rs-dela').disabled = !a;
    if (!a){ $('.rs-ml').innerHTML = '<li class="ndt-muted">지원 번호를 적고 「지원자 더하기」를 누르세요.</li>'; return; }
    $('.rs-ml').innerHTML = S.crit.map(function(c){
      var x = a.m[c.id] || { v: '', t: '' };
      return '<li data-c="' + NDT.esc(c.id) + '" class="rs-v-' + (x.v || 'none') + '"><div class="rs-cq">' + (c.must ? '<span class="rs-must">필수</span>' : '<span class="rs-opt">우대</span>') + NDT.esc(c.n) + '</div>' +
        '<div class="rs-bt" role="group" aria-label="' + NDT.esc(c.n) + ' 판단">' + ['ok', 'no', 'chk'].map(function(k){ return '<button type="button" class="ndt-btn sm rs-b rs-b' + k + (x.v === k ? ' on' : '') + '" data-v="' + k + '" aria-pressed="' + (x.v === k) + '">' + V[k][0] + '</button>'; }).join('') + '</div>' +
        '<input class="ndt-in rs-why" maxlength="200" placeholder="근거(서류 어디에 무엇이)" aria-label="' + NDT.esc(c.n) + ' 근거" value="' + NDT.esc(x.t) + '"></li>';
    }).join('') || '<li class="ndt-muted">기준 항목을 먼저 더하세요.</li>';
  }
  function paintSum(){
    var th = '<tr><th>지원자</th>' + S.crit.map(function(c, i){ return '<th class="rs-c" title="' + NDT.esc(c.n) + '">' + (i + 1) + (c.must ? '<small>필</small>' : '') + '</th>'; }).join('') + '<th class="rs-r">충족</th><th class="rs-r">부족</th><th class="rs-r">확인</th><th>살펴볼 점</th></tr>';
    root.querySelector('.rs-t thead').innerHTML = th;
    root.querySelector('.rs-t tbody').innerHTML = S.apps.map(function(a){
      var r = count(a);
      return '<tr data-id="' + NDT.esc(a.id) + '"' + (a.id === S.cur ? ' class="rs-cur"' : '') + '><td class="rs-an"><button type="button" class="rs-go" aria-label="' + NDT.esc(a.n) + ' 보기">' + NDT.esc(a.n || '(번호 없음)') + '</button></td>' +
        S.crit.map(function(c){ var x = a.m[c.id], v = x && x.v; return '<td class="rs-c rs-s' + (v || '') + '" title="' + NDT.esc(x && x.t ? x.t : '') + '">' + (v ? V[v][1] : '') + '</td>'; }).join('') +
        '<td class="rs-r">' + r.ok + '</td><td class="rs-r">' + r.no + '</td><td class="rs-r">' + r.chk + '</td><td>' + flag(r) + '</td></tr>';
    }).join('') || '<tr><td colspan="' + (S.crit.length + 5) + '" class="ndt-muted">지원자가 없어요.</td></tr>';
    $('.rs-legend').innerHTML = '○ 충족 · × 부족 · ? 확인 필요 · 빈칸 안 봄 · <b>필</b> = 필수 항목<br>' + S.crit.map(function(c, i){ return (i + 1) + '. ' + NDT.esc(c.n); }).join(' · ');
  }
  function paint(){ if ($('.rs-rolein').value !== S.role) $('.rs-rolein').value = S.role; paintCrit(); paintOne(); paintSum(); }
  function paintNote(){ $('.rs-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요. 공용 PC면 끝난 뒤 지원자를 지우세요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등).'; }

  $('.rs-rolein').addEventListener('input', function(){ S.role = this.value.slice(0, 60); save(); });
  $('.rs-cl').addEventListener('input', function(e){ var li = e.target.closest('li'); if (!li) return; var c = S.crit.filter(function(x){ return x.id === li.dataset.id; })[0]; if (!c) return;
    if (e.target.classList.contains('rs-cnm')) c.n = e.target.value.slice(0, 80); if (e.target.classList.contains('rs-cmust')) c.must = e.target.checked; save(); paintOne(); paintSum(); $('.rs-cn').textContent = '(' + S.crit.length + '개 · 필수 ' + S.crit.filter(function(c){ return c.must; }).length + ')'; });
  $('.rs-cl').addEventListener('change', function(e){ if (e.target.classList.contains('rs-cmust')) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  $('.rs-cl').addEventListener('click', function(e){ var b = e.target.closest('.rs-cdel'); if (!b) return; var id = b.closest('li').dataset.id; NDT.confirm2(b, '지우기', function(){ S.crit = S.crit.filter(function(c){ return c.id !== id; }); S.apps.forEach(function(a){ delete a.m[id]; }); save(); paint(); }); });
  $('.rs-addc').addEventListener('click', function(){ var n = $('.rs-newc').value.trim(); if (!n){ $('.rs-newc').focus(); return; } if (S.crit.length >= 30) return; S.crit.push({ id: NDT.uid(), n: n.slice(0, 80), must: $('.rs-newm').checked }); $('.rs-newc').value = ''; $('.rs-newm').checked = false; save(); paint(); });
  $('.rs-sel').addEventListener('change', function(){ S.cur = this.value; save(); paintOne(); paintSum(); });
  $('.rs-adda').addEventListener('click', function(){ var n = $('.rs-newa').value.trim() || ('지원 ' + String(S.apps.length + 1).padStart(2, '0')); if (S.apps.length >= 200) return; var a = { id: NDT.uid(), n: n.slice(0, 30), m: {} }; S.apps.push(a); S.cur = a.id; $('.rs-newa').value = ''; save(); paint(); NDT.say(a.n + ' 더했어요'); });
  $('.rs-dela').addEventListener('click', function(){ var a = appById(S.cur); if (!a) return; NDT.confirm2(this, '한 번 더 누르면 지워요', function(){ S.apps = S.apps.filter(function(x){ return x.id !== a.id; }); S.cur = S.apps[0] ? S.apps[0].id : ''; save(); paint(); }); });
  $('.rs-ml').addEventListener('click', function(e){
    var b = e.target.closest('.rs-b'); if (!b) return; var a = appById(S.cur), cid = b.closest('li').dataset.c; if (!a) return;
    var x = a.m[cid] || (a.m[cid] = { v: '', t: '' }); x.v = x.v === b.dataset.v ? '' : b.dataset.v; save(); paintOne(); paintSum();
    var li = $('.rs-ml li[data-c="' + cid + '"] .rs-b' + b.dataset.v); if (li) li.focus();
  });
  $('.rs-ml').addEventListener('input', function(e){ if (!e.target.classList.contains('rs-why')) return; var a = appById(S.cur), cid = e.target.closest('li').dataset.c; if (!a) return; var x = a.m[cid] || (a.m[cid] = { v: '', t: '' }); x.t = e.target.value.slice(0, 200); save(); paintSum(); });
  root.querySelector('.rs-t tbody').addEventListener('click', function(e){ var b = e.target.closest('.rs-go'); if (!b) return; S.cur = b.closest('tr').dataset.id; save(); paintOne(); paintSum(); var s = $('.rs-ml .rs-b'); if (s) s.focus(); });
  function summary(){
    var L = ['[서류 심사 기준 요약] ' + (S.role || '') + ' · 지원 ' + S.apps.length + '명 · 기준 ' + S.crit.length + '개(필수 ' + S.crit.filter(function(c){ return c.must; }).length + ')', '※ 합격·불합격 판정이 아니라 기준별 사실 정리예요.'];
    S.apps.forEach(function(a){
      var r = count(a); L.push('■ ' + a.n + ' — 충족 ' + r.ok + ' · 부족 ' + r.no + (r.mustNo ? '(필수 ' + r.mustNo + ')' : '') + ' · 확인 필요 ' + r.chk + ' · 안 봄 ' + r.none);
      S.crit.forEach(function(c){ var x = a.m[c.id]; if (x && x.v && x.v !== 'ok') L.push('   · ' + V[x.v][0] + ': ' + c.n + (x.t ? ' — ' + x.t : '')); });
    });
    return L.join('\n');
  }
  $('.rs-copy').addEventListener('click', function(){ NDT.copy(summary(), { btn: this, fallbackParent: $('.rs-fbw') }); });
  $('.rs-print').addEventListener('click', function(){ NDT.print(root, '서류 심사 기준 요약 · ' + (S.role || '')); });
  $('.rs-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); saveOk = true; paint(); paintNote(); }); });
  store.onChange(function(v){ if (!v) return; S = load(); paint(); });
  paint(); paintNote();
});
