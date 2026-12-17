/* 공정 표준서 양식기 — 실제로 쓰는 최소 기능판
   제품 · 문서 번호 · 개정 · 작성일 · 원료 + 공정 단계(작업 내용 · 온도 · 시간 · 관리 기준 · 중요 관리 표시)를 칸에 채우면 아래에 표준서 양식이 바로 만들어짐
   단계 순서는 손잡이(⠿)를 끌어 바꾸거나 ↑↓ · 단계 더하기·지우기(두 번 확인) · 표준서 인쇄 · 글 복사 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 어느 단계를 중요 관리점으로 둘지, 기준값이 맞는지는 사람이 정함 — 도구는 양식만 만듦 */
NDT.register('process-sop', function(root, NDT){
  var store = NDT.store('process-sop');
  var MAXS = 40, H = [['prod', '제품명', 40], ['no', '문서 번호', 30], ['rev', '개정', 10], ['date', '작성일', 10], ['by', '작성', 20], ['chk', '검토·승인', 20]];
  var F = [['temp', '온도', 30], ['time', '시간', 30], ['std', '관리 기준', 80]];
  function clean(s, n){ return String(s == null ? '' : s).replace(/[ \t]+/g, ' ').trim().slice(0, n); }
  function today(){ return NDT.dayKey(NDT.now()); }
  function sample(){
    var st = [
      ['원료 입고·검수', '딸기 외관·이물을 보고, 설탕·펙틴 포장 상태를 확인한다.', '—', '—', '이물·변질 없을 것', false],
      ['세척·꼭지 제거', '흐르는 물로 씻은 뒤 꼭지를 떼고 물기를 뺀다.', '상온', '(예시) 10분', '이물이 남지 않을 것', false],
      ['배합·가열 농축', '딸기·설탕·펙틴을 배합비대로 넣고 저으며 가열한다.', '(예시) 100℃ 이상', '(예시) 20분', '당도 (예시) 60 Brix 이상', true],
      ['충전·밀봉', '뜨거울 때 소독한 병에 담고 바로 뚜껑을 닫는다.', '(예시) 85℃ 이상', '—', '밀봉 상태 눈으로 확인', true],
      ['냉각·포장', '상온에서 식힌 뒤 라벨을 붙이고 상자에 담는다.', '상온', '(예시) 30분', '라벨·제조일 표시 확인', false]
    ];
    return { h: { prod: '(예시) 딸기잼 300g', no: 'SOP-(예시)-001', rev: '1', date: today(), by: '', chk: '' }, mats: '딸기\n설탕\n펙틴\n구연산',
      steps: st.map(function(r){ return { id: NDT.uid(), name: r[0], work: r[1], temp: r[2], time: r[3], std: r[4], key: r[5] }; }) };
  }
  function load(){
    var s = store.get(null); if (!s || !Array.isArray(s.steps) || !s.h) return sample();
    var h = {}; H.forEach(function(k){ h[k[0]] = clean(s.h[k[0]], k[2]); });
    return { h: h, mats: String(s.mats || '').slice(0, 2000), steps: s.steps.slice(0, MAXS).map(function(x){
      var o = { id: /^[a-z0-9]{4,24}$/.test(String(x && x.id)) ? String(x.id) : NDT.uid(), name: clean(x && x.name, 40), work: String((x && x.work) || '').slice(0, 400), key: !!(x && x.key) };
      F.forEach(function(k){ o[k[0]] = clean(x && x[k[0]], k[2]); }); return o; }) };
  }
  var S = load(), saveOk = true, dragId = '';
  function save(){ saveOk = store.set(S); $('.ps-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요. 닫기 전에 인쇄(PDF)하거나 글을 복사해 두세요.'; }

  root.innerHTML =
    '<div class="ps-ed ndt-noprint">' +
      '<div class="ps-head">' + H.map(function(k){ return '<label class="ps-f"><span class="ndt-k">' + k[1] + '</span><input class="ndt-in" data-h="' + k[0] + '" maxlength="' + k[2] + '"' + (k[0] === 'date' ? ' type="date"' : '') + (k[0] === 'by' || k[0] === 'chk' ? ' placeholder="이름(비우면 서명 칸)"' : '') + '></label>'; }).join('') + '</div>' +
      '<label class="ps-f"><span class="ndt-k">원료·부재료 (한 줄에 하나)</span><textarea class="ndt-in ps-mats" rows="3" maxlength="2000"></textarea></label>' +
      '<h4 class="ps-h">공정 단계 <small>손잡이(⠿)를 끌거나 ↑↓로 순서를 바꿔요</small></h4>' +
      '<ol class="ps-steps"></ol>' +
      '<button type="button" class="ndt-btn sm ps-add">＋ 단계 더하기</button>' +
    '</div>' +
    '<section class="ps-sheet" aria-label="표준서 미리보기"></section>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri ps-print">표준서 인쇄</button><button type="button" class="ndt-btn ps-copy">글로 복사</button><button type="button" class="ndt-btn ghost ps-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted ps-law ndt-noprint">어느 단계를 중요 관리 단계로 표시할지, 온도·시간 기준이 맞는지는 품질 담당자가 정해요. 도구는 양식만 만들어요.</p>' +
    '<p class="ndt-muted ps-note ndt-noprint"></p><div class="ps-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function stepHtml(x, i){
    return '<li class="ps-step' + (x.key ? ' ps-key' : '') + '" data-id="' + x.id + '">' +
      '<div class="ps-sh"><span class="ps-hd" draggable="true" title="끌어서 순서 바꾸기" aria-hidden="true">⠿</span><b class="ps-no">' + (i + 1) + '</b>' +
        '<input class="ndt-in ps-name" data-s="name" maxlength="40" value="' + NDT.esc(x.name) + '" placeholder="공정 이름" aria-label="' + (i + 1) + '단계 공정 이름">' +
        '<button type="button" class="ndt-btn sm ghost ps-up" aria-label="' + (i + 1) + '단계 위로"' + (i ? '' : ' disabled') + '>↑</button><button type="button" class="ndt-btn sm ghost ps-dn" aria-label="' + (i + 1) + '단계 아래로"' + (i < S.steps.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" class="ndt-btn sm ghost ps-del" aria-label="' + (i + 1) + '단계 지우기">✕</button></div>' +
      '<textarea class="ndt-in ps-work" data-s="work" rows="2" maxlength="400" placeholder="작업 내용" aria-label="' + (i + 1) + '단계 작업 내용">' + NDT.esc(x.work) + '</textarea>' +
      '<div class="ps-fs">' + F.map(function(k){ return '<label class="ps-f' + (k[0] === 'std' ? ' ps-std' : '') + '"><span class="ndt-k">' + k[1] + '</span><input class="ndt-in" data-s="' + k[0] + '" maxlength="' + k[2] + '" value="' + NDT.esc(x[k[0]]) + '"></label>'; }).join('') +
        '<label class="ps-ck"><input type="checkbox" data-s="key"' + (x.key ? ' checked' : '') + '> 중요 관리 단계</label></div></li>';
  }
  function paintEd(){
    H.forEach(function(k){ var el = $('[data-h="' + k[0] + '"]'); if (el !== document.activeElement) el.value = S.h[k[0]]; });
    if ($('.ps-mats') !== document.activeElement) $('.ps-mats').value = S.mats;
    $('.ps-steps').innerHTML = S.steps.map(stepHtml).join('') || '<li class="ps-none">단계가 없어요. 「＋ 단계 더하기」를 누르세요.</li>';
  }
  function e(s){ return s ? NDT.esc(s) : '<span class="ps-dash">—</span>'; }
  function paintSheet(){
    var h = S.h, mats = S.mats.split(/\n/).map(function(x){ return x.trim(); }).filter(Boolean);
    var sign = function(v){ return v ? NDT.esc(v) : '<span class="ps-sign">(서명)</span>'; };
    $('.ps-sheet').innerHTML =
      '<h3 class="ps-title">공정 표준서</h3>' +
      '<table class="ps-meta"><tr><th>제품명</th><td colspan="3">' + e(h.prod) + '</td><th>작성</th><th>검토·승인</th></tr>' +
        '<tr><th>문서 번호</th><td>' + e(h.no) + '</td><th>개정</th><td>' + e(h.rev) + '</td><td rowspan="2" class="ps-sb">' + sign(h.by) + '</td><td rowspan="2" class="ps-sb">' + sign(h.chk) + '</td></tr>' +
        '<tr><th>작성일</th><td colspan="3">' + (h.date ? NDT.esc(h.date.replace(/-/g, '. ')) : '<span class="ps-dash">—</span>') + '</td></tr></table>' +
      '<p class="ps-mt"><b>원료·부재료</b> ' + (mats.length ? mats.map(NDT.esc).join(' · ') : '<span class="ps-dash">—</span>') + '</p>' +
      '<div class="ps-tw"><table class="ps-tab"><thead><tr><th>순번</th><th>공정</th><th>작업 내용</th><th>온도</th><th>시간</th><th>관리 기준</th></tr></thead><tbody>' +
      (S.steps.map(function(x, i){ return '<tr' + (x.key ? ' class="ps-k"' : '') + '><td class="ps-c">' + (i + 1) + '</td><td><b>' + e(x.name) + '</b>' + (x.key ? '<br><span class="ps-kb">중요 관리</span>' : '') + '</td><td>' + (x.work ? NDT.esc(x.work).replace(/\n/g, '<br>') : '<span class="ps-dash">—</span>') + '</td><td>' + e(x.temp) + '</td><td>' + e(x.time) + '</td><td>' + e(x.std) + '</td></tr>'; }).join('') || '<tr><td colspan="6" class="ps-c">—</td></tr>') +
      '</tbody></table></div>';
    $('.ps-print').disabled = !S.steps.length; $('.ps-copy').disabled = !S.steps.length;
  }
  function paint(){ paintEd(); paintSheet(); }
  function text(){
    var h = S.h, L = ['[공정 표준서] ' + (h.prod || '제품') + (h.no ? ' · ' + h.no : '') + (h.rev ? ' · 개정 ' + h.rev : '') + (h.date ? ' · ' + h.date : '')];
    var mats = S.mats.split(/\n/).map(function(x){ return x.trim(); }).filter(Boolean); if (mats.length) L.push('원료: ' + mats.join(', '));
    S.steps.forEach(function(x, i){ L.push((i + 1) + '. ' + (x.name || '(이름 없음)') + (x.key ? ' [중요 관리]' : '') + (x.work ? ' — ' + x.work.replace(/\n/g, ' ') : '') + [x.temp && '온도 ' + x.temp, x.time && '시간 ' + x.time, x.std && '기준 ' + x.std].filter(function(v){ return v && !/ —$/.test(v); }).map(function(v){ return ' · ' + v; }).join('')); });
    return L.join('\n');
  }
  function idx(id){ for (var i = 0; i < S.steps.length; i++) if (S.steps[i].id === id) return i; return -1; }
  function move(from, to){ if (from < 0 || to < 0 || to >= S.steps.length || from === to) return; var x = S.steps.splice(from, 1)[0]; S.steps.splice(to, 0, x); paint(); save(); NDT.say((to + 1) + '번째로 옮겼어요'); }

  root.addEventListener('input', function(ev){
    var t = ev.target;
    if (t.dataset.h){ var k = H.filter(function(x){ return x[0] === t.dataset.h; })[0]; S.h[k[0]] = clean(t.value, k[2]); paintSheet(); save(); return; }
    if (t.classList.contains('ps-mats')){ S.mats = t.value.slice(0, 2000); paintSheet(); save(); return; }
    var s = t.dataset.s, li = t.closest('li[data-id]'); if (!s || !li || s === 'key') return;
    var x = S.steps[idx(li.dataset.id)]; if (!x) return;
    x[s] = s === 'work' ? t.value.slice(0, 400) : clean(t.value, s === 'name' ? 40 : F.filter(function(k){ return k[0] === s; })[0][2]);
    paintSheet(); save();
  });
  root.addEventListener('change', function(ev){
    var t = ev.target, li = t.closest('li[data-id]'); if (t.dataset.s !== 'key' || !li) return;
    var x = S.steps[idx(li.dataset.id)]; x.key = t.checked; li.classList.toggle('ps-key', x.key); paintSheet(); save();
  });
  $('.ps-steps').addEventListener('click', function(ev){
    var li = ev.target.closest('li[data-id]'); if (!li) return; var i = idx(li.dataset.id);
    if (ev.target.closest('.ps-up')){ move(i, i - 1); var b = root.querySelectorAll('.ps-up')[Math.max(0, i - 1)]; if (b && !b.disabled) b.focus(); return; }
    if (ev.target.closest('.ps-dn')){ move(i, i + 1); var d = root.querySelectorAll('.ps-dn')[Math.min(S.steps.length - 1, i + 1)]; if (d && !d.disabled) d.focus(); return; }
    var del = ev.target.closest('.ps-del');
    if (del) NDT.confirm2(del, '한 번 더', function(){ S.steps.splice(idx(li.dataset.id), 1); paint(); save(); NDT.say('단계를 지웠어요'); });
  });
  // 끌어서 순서 바꾸기 — 손잡이를 잡고 다른 단계 위에 놓기
  $('.ps-steps').addEventListener('dragstart', function(ev){
    var hd = ev.target.closest && ev.target.closest('.ps-hd'); if (!hd){ return; }
    var li = hd.closest('li[data-id]'); dragId = li.dataset.id; li.classList.add('ps-drag');
    try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', dragId); ev.dataTransfer.setDragImage(li, 20, 20); } catch(e){}
  });
  $('.ps-steps').addEventListener('dragover', function(ev){
    if (!dragId) return; var li = ev.target.closest('li[data-id]'); if (!li) return; ev.preventDefault();
    root.querySelectorAll('.ps-over').forEach(function(x){ if (x !== li) x.classList.remove('ps-over'); }); if (li.dataset.id !== dragId) li.classList.add('ps-over');
  });
  $('.ps-steps').addEventListener('drop', function(ev){
    if (!dragId) return; ev.preventDefault(); var li = ev.target.closest('li[data-id]'); var from = idx(dragId); dragId = '';
    if (li) move(from, idx(li.dataset.id)); else paint();
  });
  $('.ps-steps').addEventListener('dragend', function(){ dragId = ''; root.querySelectorAll('.ps-over,.ps-drag').forEach(function(x){ x.classList.remove('ps-over'); x.classList.remove('ps-drag'); }); });
  $('.ps-add').addEventListener('click', function(){
    if (S.steps.length >= MAXS) return;
    S.steps.push({ id: NDT.uid(), name: '', work: '', temp: '', time: '', std: '', key: false }); paint(); save();
    var ins = root.querySelectorAll('.ps-name'); ins[ins.length - 1].focus();
  });
  $('.ps-print').addEventListener('click', function(){ NDT.print(root, '', { fileName: '공정표준서_' + (S.h.prod || '제품').replace(/[\\\/:*?"<>|()]/g, '').trim(), heading: false }); });
  $('.ps-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.ps-fbw') }); });
  $('.ps-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); paint(); save(); NDT.say('예시로 되돌렸어요'); }); });
  store.onChange(function(){ S = load(); paint(); });
  paint(); save();
});
