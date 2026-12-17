/* 한 화면 투표 — 실제로 쓰는 최소 기능판
   안건 한 줄 + 보기 2~8개 → 두 방식
     ① 비밀 투표: 화면을 한 사람씩 넘겨받아 보기를 누름 → 「투표했어요」 가림 화면(앞 사람 선택은 안 보임) → 「다음 사람」
        · 몇 명이 투표했는지만 보임 · 방금 표만 취소 가능 · 저장은 보기별 합계만(누가 무엇을 골랐는지·순서는 남기지 않음)
     ② 손들기 집계: 보기마다 +/− 숫자
   「결과 보기」 → 막대·표 수·비율·1위(동점 표시) · 크게 보기 · 결과 글 복사 · 다시 투표(두 번 눌러 확인)
   진행 중 새로고침해도 그대로(이 브라우저에만 저장) · 다른 탭에서 바꾸면 따라감 · 예시로 되돌리기 */
NDT.register('quick-vote', function(root, NDT){
  'use strict';
  var store = NDT.store('quick-vote');
  var MINO = 2, MAXO = 8, MAXQ = 60, MAXL = 30, MAXV = 999;

  /* ── 자료: { v, q, opts[], mode:'secret'|'hand', sec[], hand[], phase:'vote'|'cover'|'result', last(-1|번호), ex } ── */
  function zeros(n){ var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function str(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function num(v){ v = Math.round(Number(v)); return v >= 0 && v <= MAXV ? v : 0; }
  function sample(){
    return { v: 1, q: '(예시) 다음 달 회식 메뉴', opts: ['삼겹살', '회·초밥', '파스타', '한정식'], mode: 'secret', sec: [3, 1, 2, 0], hand: [0, 0, 0, 0], phase: 'vote', last: -1, ex: 1 };
  }
  function blank(){ return { v: 1, q: '', opts: ['', ''], mode: 'secret', sec: [0, 0], hand: [0, 0], phase: 'vote', last: -1, ex: 0 }; }
  function load(){
    var s = store.get(null);
    if (!s || !Array.isArray(s.opts)) return sample();
    var opts = s.opts.slice(0, MAXO).map(function(o){ return str(o, MAXL); });
    while (opts.length < MINO) opts.push('');
    var n = opts.length;
    function arr(a){ a = Array.isArray(a) ? a : []; var out = []; for (var i = 0; i < n; i++) out.push(num(a[i])); return out; }
    var out = { v: 1, q: str(s.q, MAXQ), opts: opts, mode: s.mode === 'hand' ? 'hand' : 'secret', sec: arr(s.sec), hand: arr(s.hand),
      phase: s.phase === 'cover' || s.phase === 'result' ? s.phase : 'vote', last: -1, ex: s.ex ? 1 : 0 };
    var l = Math.round(Number(s.last));
    if (out.phase === 'cover' && l >= 0 && l < n && out.sec[l] > 0) out.last = l;
    if (out.phase === 'cover' && out.mode !== 'secret') out.phase = 'vote';
    return out;
  }
  var st = load(), saveOk = true;
  function save(){ saveOk = store.set(st); }

  /* ── 계산 ── */
  function counts(){ return st.mode === 'hand' ? st.hand : st.sec; }
  function total(a){ return (a || counts()).reduce(function(x, y){ return x + y; }, 0); }
  function name(i){ var t = st.opts[i].trim(); return t || ('보기 ' + (i + 1)); }
  function filled(){ return st.opts.filter(function(o){ return o.trim(); }).length; }
  // 결과에 넣을 보기 — 이름을 안 적은 빈 보기는 표가 없으면 빼기(「보기 3: 0표」가 끼지 않게)
  function inRes(i){ return !!st.opts[i].trim() || counts()[i] > 0; }
  function pct(c, t){ return t ? Math.round(c / t * 1000) / 10 : 0; }
  function pctTxt(c, t){ var p = pct(c, t); return (p % 1 ? p.toFixed(1) : String(p)) + '%'; }
  function winners(){
    var a = counts(), mx = Math.max.apply(null, a);
    if (!mx) return [];
    return a.map(function(c, i){ return c === mx ? i : -1; }).filter(function(i){ return i >= 0; });
  }
  function resultText(){
    var a = counts(), t = total(a), w = winners();
    var lines = ['[투표 결과] ' + (st.q.trim() || '안건'), (st.mode === 'hand' ? '손들기 집계' : '비밀 투표') + ' · 모두 ' + t + '표'];
    var order = a.map(function(c, i){ return i; }).filter(inRes).sort(function(x, y){ return a[y] - a[x] || x - y; });
    order.forEach(function(i){ lines.push('- ' + name(i) + ': ' + a[i] + '표 (' + pctTxt(a[i], t) + ')' + (w.length && w.indexOf(i) >= 0 ? (w.length > 1 ? ' ← 공동 1위' : ' ← 1위') : '')); });
    lines.push(!t ? '아직 표가 없어요.' : w.length > 1 ? '→ ' + w.map(name).join(', ') + ' 동점(' + a[w[0]] + '표)이에요. 다시 정해야 해요.' : '→ ' + NDT.josa(name(w[0]), '이/가') + ' ' + a[w[0]] + '표로 가장 많아요.');
    return lines.join('\n');
  }

  /* ── 화면 ── */
  root.innerHTML =
    '<div class="qv-setup">' +
      '<label class="qv-ql"><span class="ndt-k">안건</span><input class="ndt-in qv-q" maxlength="' + MAXQ + '" placeholder="예: 다음 달 회식 메뉴" aria-label="안건"></label>' +
      '<div class="qv-oh"><span class="ndt-k">보기 <span class="qv-on"></span></span><span class="qv-lock ndt-muted" hidden></span></div>' +
      '<ol class="qv-opts"></ol>' +
      '<button type="button" class="ndt-btn sm qv-addo">+ 보기 더하기</button>' +
      '<div class="qv-seg" role="group" aria-label="투표 방식"><button type="button" class="qv-segb" data-m="secret" aria-pressed="false">비밀 투표<small>한 사람씩 화면 넘기기</small></button><button type="button" class="qv-segb" data-m="hand" aria-pressed="false">손들기 집계<small>손 든 수 세기</small></button></div>' +
    '</div>' +
    '<p class="qv-exnote" hidden><span>지금은 예시 투표예요(비밀 투표 6표가 들어 있어요).</span><button type="button" class="ndt-btn sm qv-exdel">예시 지우고 새 투표</button></p>' +
    '<section class="qv-stage" aria-label="투표"></section>' +
    '<p class="qv-msg" aria-live="polite"></p>' +
    '<div class="qv-fbw"></div>' +
    '<div class="ndt-row qv-foot ndt-noprint"><span class="qv-saved"></span><button type="button" class="ndt-btn sm ghost qv-new">새 투표</button><button type="button" class="ndt-btn sm ghost qv-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted qv-help">투표 내용은 이 브라우저에만 저장돼요. 비밀 투표는 보기별 표 수만 남기고, 누가 무엇을 골랐는지는 남기지 않아요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { q: $('.qv-q'), on: $('.qv-on'), lock: $('.qv-lock'), opts: $('.qv-opts'), addo: $('.qv-addo'), segs: Array.prototype.slice.call(root.querySelectorAll('.qv-segb')),
    exnote: $('.qv-exnote'), stage: $('.qv-stage'), msg: $('.qv-msg'), fbw: $('.qv-fbw'), saved: $('.qv-saved'), setup: $('.qv-setup') };
  var msgT = 0, bigOn = false;
  function say(s, bad){ el.msg.textContent = s; el.msg.classList.toggle('bad', !!bad); clearTimeout(msgT); if (s){ msgT = setTimeout(function(){ el.msg.textContent = ''; }, 6000); NDT.say(s); } }
  function touched(){ if (st.ex){ st.ex = 0; st.q = st.q.replace(/^\(예시\)\s*/, ''); el.q.value = st.q; } }
  function anyVotes(){ return total(st.sec) + total(st.hand) > 0; }

  function paintOpts(){
    // 입력 중인 칸이 있으면 줄 수가 같을 때 값만 맞춤(커서 유지)
    var lis = el.opts.children;
    if (lis.length !== st.opts.length){
      el.opts.innerHTML = st.opts.map(function(o, i){
        return '<li class="qv-oi"><span class="qv-onum" aria-hidden="true">' + (i + 1) + '</span><input class="ndt-in qv-ot" data-i="' + i + '" maxlength="' + MAXL + '" placeholder="보기 ' + (i + 1) + '" aria-label="보기 ' + (i + 1) + '" enterkeyhint="next">' +
          '<button type="button" class="ndt-btn sm ghost qv-odel" data-i="' + i + '" aria-label="보기 ' + (i + 1) + ' 지우기">×</button></li>';
      }).join('');
    }
    Array.prototype.forEach.call(el.opts.querySelectorAll('.qv-ot'), function(inp, i){ if (document.activeElement !== inp && inp.value !== st.opts[i]) inp.value = st.opts[i]; });
    Array.prototype.forEach.call(el.opts.querySelectorAll('.qv-odel'), function(b, i){ b.disabled = st.opts.length <= MINO; b.setAttribute('aria-label', name(i) + ' 지우기'); });
    el.on.textContent = '(' + st.opts.length + '/' + MAXO + ')';
    el.addo.disabled = st.opts.length >= MAXO;
    el.addo.textContent = st.opts.length >= MAXO ? '보기는 ' + MAXO + '개까지예요' : '+ 보기 더하기';
    el.lock.hidden = !anyVotes();
    el.lock.textContent = '표가 있는 보기는 지울 수 없어요';
  }
  function paintStage(){
    var a = counts(), t = total(a), html = '';
    var ready = filled() >= MINO;
    if (st.phase === 'result'){
      var w = winners(), mx = t ? Math.max.apply(null, a) : 0;
      html = '<div class="qv-res"><p class="qv-rq">' + NDT.esc(st.q.trim() || '안건') + '</p>' +
        '<p class="qv-rsum"><b>' + t + '표</b> · ' + (st.mode === 'hand' ? '손들기 집계' : '비밀 투표') + (w.length > 1 ? ' · <span class="qv-tie">동점 ' + w.length + '개</span>' : '') + '</p>' +
        '<ul class="qv-bars">' + a.map(function(c, i){
          if (!inRes(i)) return '';
          var win = w.indexOf(i) >= 0;
          return '<li class="qv-bar' + (win ? ' win' : '') + '"><div class="qv-bl"><span class="qv-bn">' + NDT.esc(name(i)) + (win ? ' <em>' + (w.length > 1 ? '공동 1위' : '1위') + '</em>' : '') + '</span><span class="qv-bv"><b>' + c + '표</b> ' + pctTxt(c, t) + '</span></div>' +
            '<div class="qv-bt" aria-hidden="true"><i style="width:' + (mx ? Math.max(c ? 2 : 0, Math.round(c / mx * 100)) : 0) + '%"></i></div></li>';
        }).join('') + '</ul>' +
        '<p class="qv-rw" role="status">' + (!t ? '아직 표가 없어요.' : w.length > 1 ? NDT.esc(w.map(name).join(', ')) + ' 동점이에요(' + a[w[0]] + '표씩).' : NDT.esc(NDT.josa(name(w[0]), '이/가')) + ' 가장 많아요.') + '</p>' +
        '<div class="ndt-row qv-rbtns ndt-noprint"><button type="button" class="ndt-btn qv-big">크게 보기</button><button type="button" class="ndt-btn acc qv-copy">결과 글 복사</button></div>' +
        '<div class="ndt-row qv-rbtns2 ndt-noprint"><button type="button" class="ndt-btn qv-back">투표 계속하기</button><button type="button" class="ndt-btn qv-again">다시 투표</button></div></div>';
    } else if (st.mode === 'secret' && st.phase === 'cover'){
      html = '<div class="qv-cover"><p class="qv-cbig">투표했어요</p><p class="qv-ctx">화면을 다음 사람에게 넘겨 주세요.<br>앞 사람이 무엇을 골랐는지는 보이지 않아요.</p>' +
        '<p class="qv-count" aria-live="polite">지금까지 <b>' + t + '명</b> 투표</p>' +
        '<button type="button" class="ndt-btn pri qv-next">다음 사람 투표하기</button>' +
        '<div class="ndt-row qv-cbtns"><button type="button" class="ndt-btn sm ghost qv-undo">방금 표 취소(잘못 눌렀어요)</button><button type="button" class="ndt-btn sm qv-show">투표 끝 · 결과 보기</button></div></div>';
    } else if (st.mode === 'secret'){
      html = '<div class="qv-pick"><p class="qv-turn">' + (t + 1) + '번째 사람 차례예요</p><p class="qv-pq">' + NDT.esc(st.q.trim() || '안건을 위에 적어 주세요') + '</p>' +
        (ready ? '<div class="qv-choices">' + st.opts.map(function(o, i){ return o.trim() ? '<button type="button" class="qv-choice" data-i="' + i + '">' + NDT.esc(o.trim()) + '</button>' : ''; }).join('') + '</div>' : '<p class="qv-need">보기를 두 개 이상 적으면 투표할 수 있어요.</p>') +
        '<p class="qv-count" aria-live="polite">지금까지 <b>' + t + '명</b> 투표 · 하나를 누르면 바로 가려져요</p>' +
        '<div class="ndt-row qv-pbtns"><button type="button" class="ndt-btn qv-show"' + (t ? '' : ' disabled') + '>투표 끝 · 결과 보기</button></div></div>';
    } else {
      html = '<div class="qv-hand"><p class="qv-pq">' + NDT.esc(st.q.trim() || '안건을 위에 적어 주세요') + '</p><ul class="qv-hl">' + st.opts.map(function(o, i){
          return '<li class="qv-hi' + (o.trim() ? '' : ' empty') + '"><span class="qv-hn">' + NDT.esc(name(i)) + '</span>' +
            '<button type="button" class="ndt-btn qv-minus" data-i="' + i + '" aria-label="' + NDT.esc(name(i)) + ' 한 표 빼기"' + (st.hand[i] ? '' : ' disabled') + '>−</button>' +
            '<output class="qv-hv" aria-live="off">' + st.hand[i] + '</output>' +
            '<button type="button" class="ndt-btn qv-plus" data-i="' + i + '" aria-label="' + NDT.esc(name(i)) + ' 한 표 더하기">+</button></li>';
        }).join('') + '</ul><p class="qv-count">모두 <b>' + t + '표</b> · 손 든 사람 수를 보기마다 세어 누르세요</p>' +
        '<div class="ndt-row qv-pbtns"><button type="button" class="ndt-btn pri qv-show"' + (t ? '' : ' disabled') + '>결과 보기</button></div></div>';
    }
    el.stage.innerHTML = html;
    el.stage.className = 'qv-stage ph-' + st.phase + ' md-' + st.mode;
  }
  function paint(){
    if (document.activeElement !== el.q && el.q.value !== st.q) el.q.value = st.q;
    el.segs.forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-m') === st.mode ? 'true' : 'false'); });
    el.exnote.hidden = !st.ex;
    // 비밀 투표 중(가림 화면)에는 위 설정을 접어 둠 — 다음 사람이 보기·방식을 건드리지 않게
    el.setup.classList.toggle('qv-dim', st.phase === 'cover');
    el.setup.inert = st.phase === 'cover';   // 키보드(Tab)로도 못 들어가게
    paintOpts(); paintStage();
    el.saved.textContent = saveOk ? '' : '저장이 막혀 있어요 — 새로고침하면 사라져요';
  }
  function commit(){ save(); paint(); }

  /* ── 동작 ── */
  el.q.addEventListener('input', function(){ st.q = str(el.q.value, MAXQ); if (st.ex && !/^\(예시\)/.test(st.q)) st.ex = 0; save(); el.exnote.hidden = !st.ex; var pq = root.querySelector('.qv-pq'); if (pq) pq.textContent = st.q.trim() || '안건을 위에 적어 주세요'; });
  el.q.addEventListener('blur', function(){ var t = st.q.trim(); if (t !== st.q){ st.q = t; save(); } paintStage(); });
  el.opts.addEventListener('input', function(e){
    var i = Number(e.target.getAttribute('data-i')); if (!(i >= 0)) return;
    st.opts[i] = str(e.target.value, MAXL); touched(); save(); paintStage(); paintOpts();
  });
  el.opts.addEventListener('focusout', function(e){
    var i = Number(e.target.getAttribute('data-i')); if (!(i >= 0)) return;
    var t = st.opts[i].trim(); if (t !== st.opts[i]){ st.opts[i] = t; save(); }
    if (t && st.opts.some(function(o, j){ return j !== i && o.trim() === t; })) say('「' + t + '」 보기가 두 번 들어 있어요. 하나를 고쳐 주세요.', true);
  });
  el.opts.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    var i = Number(e.target.getAttribute('data-i')); if (!(i >= 0)) return;
    e.preventDefault();
    var nx = el.opts.querySelector('.qv-ot[data-i="' + (i + 1) + '"]');
    if (nx) nx.focus(); else if (st.opts.length < MAXO && e.target.value.trim()) el.addo.click(); else e.target.blur();
  });
  el.addo.addEventListener('click', function(){
    if (st.opts.length >= MAXO) return;
    st.opts.push(''); st.sec.push(0); st.hand.push(0); touched(); commit();
    var last = el.opts.querySelector('.qv-ot[data-i="' + (st.opts.length - 1) + '"]'); if (last) last.focus();
  });
  el.opts.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.qv-odel') : null; if (!b) return;
    var i = Number(b.getAttribute('data-i'));
    if (st.opts.length <= MINO){ say('보기는 두 개 이상 있어야 해요.', true); return; }
    if (st.sec[i] || st.hand[i]){ say('「' + name(i) + '」에 표가 있어 지울 수 없어요. 「다시 투표」로 표를 비운 뒤 지워 주세요.', true); return; }
    var nm = name(i);
    st.opts.splice(i, 1); st.sec.splice(i, 1); st.hand.splice(i, 1); touched();
    el.opts.innerHTML = ''; commit(); say('「' + nm + '」 보기를 지웠어요.');
  });
  el.segs.forEach(function(b){ b.addEventListener('click', function(){
    var m = b.getAttribute('data-m'); if (m === st.mode) return;
    if (st.phase === 'cover'){ say('지금 비밀 투표 중이에요. 「다음 사람 투표하기」를 누른 뒤 바꿔 주세요.', true); return; }
    st.mode = m; st.phase = 'vote'; st.last = -1; commit();
    say(m === 'hand' ? '손들기 집계로 바꿨어요. 보기마다 손 든 수만큼 + 를 누르세요.' : '비밀 투표로 바꿨어요. 한 사람씩 화면을 넘겨받아 누르세요.');
  }); });
  el.stage.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
    var i = Number(b.getAttribute('data-i'));
    if (b.classList.contains('qv-choice')){
      if (st.phase !== 'vote' || st.mode !== 'secret') return;
      st.sec[i] = Math.min(MAXV, st.sec[i] + 1); st.last = i; st.phase = 'cover'; touched(); commit();
      var nx = root.querySelector('.qv-next'); if (nx) nx.focus({ preventScroll: true });
      NDT.say('투표했어요. 화면을 다음 사람에게 넘겨 주세요.');
    } else if (b.classList.contains('qv-next')){
      st.phase = 'vote'; st.last = -1; commit();
      var c = root.querySelector('.qv-choice'); if (c) c.focus({ preventScroll: true });
    } else if (b.classList.contains('qv-undo')){
      if (st.last >= 0 && st.sec[st.last] > 0) st.sec[st.last]--;
      st.last = -1; st.phase = 'vote'; commit(); say('방금 표를 취소했어요. 다시 골라 주세요.');
    } else if (b.classList.contains('qv-plus')){
      st.hand[i] = Math.min(MAXV, st.hand[i] + 1); touched(); save(); bump(i);
    } else if (b.classList.contains('qv-minus')){
      if (st.hand[i] > 0) st.hand[i]--; touched(); save(); bump(i);
    } else if (b.classList.contains('qv-show')){
      st.phase = 'result'; st.last = -1; commit(); el.stage.scrollIntoView({ block: 'nearest' });
    } else if (b.classList.contains('qv-back')){
      st.phase = 'vote'; commit();
    } else if (b.classList.contains('qv-again')){
      NDT.confirm2(b, '한 번 더 누르면 표를 비워요', function(){
        if (st.mode === 'hand') st.hand = zeros(st.opts.length); else st.sec = zeros(st.opts.length);
        st.phase = 'vote'; st.last = -1; touched(); commit(); say('표를 비웠어요. 같은 보기로 다시 투표하세요.');
      });
    } else if (b.classList.contains('qv-copy')){
      NDT.copy(resultText(), { btn: b, fallbackParent: el.fbw, okText: '복사됨 · 붙여 넣기' });
    } else if (b.classList.contains('qv-big')){
      NDT.big(root, function(on){ bigOn = on; var bb = root.querySelector('.qv-big'); if (bb) bb.textContent = on ? '작게 보기' : '크게 보기'; });
    }
  });
  // 손들기: 그 줄 숫자·합계·버튼만 고침(누를 때마다 화면 전체를 다시 그리지 않음 — 빠르게 여러 번 눌러도 손가락 아래 버튼이 그대로)
  function bump(i){
    var li = el.stage.querySelectorAll('.qv-hi')[i]; if (!li){ paint(); return; }
    li.querySelector('.qv-hv').textContent = st.hand[i];
    li.querySelector('.qv-minus').disabled = !st.hand[i];
    var t = total(st.hand), c = el.stage.querySelector('.qv-count b'); if (c) c.textContent = t + '표';
    var sh = el.stage.querySelector('.qv-show'); if (sh) sh.disabled = !t;
    paintOpts();
    NDT.say(name(i) + ' ' + st.hand[i] + '표');
  }
  $('.qv-exdel').addEventListener('click', function(){ st = blank(); commit(); say('예시를 지웠어요. 안건과 보기를 적어 보세요.'); el.q.focus(); });
  $('.qv-new').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 모두 비워요', function(){ st = blank(); el.opts.innerHTML = ''; commit(); say('새 투표를 시작해요. 안건과 보기를 적어 보세요.'); });
  });
  $('.qv-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){ st = sample(); el.opts.innerHTML = ''; store.clear(); saveOk = true; paint(); say('예시로 되돌렸어요.'); });
  });
  store.onChange(function(){ st = load(); el.opts.innerHTML = ''; paint(); say('다른 탭에서 바꾼 투표를 불러왔어요.'); });

  paint();
});
