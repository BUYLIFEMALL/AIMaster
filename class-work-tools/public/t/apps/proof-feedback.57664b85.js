/* 시안 수정 요청 모음 — 실제로 쓰는 최소 기능판
   시안 판(1차·2차…)마다 여러 사람의 피드백을 붙여 넣으면(줄마다 「이름: 내용」·「이름<탭>내용」·「- 내용」) 한 줄씩 카드로
   같은 판 안에서 같은 내용(띄어쓰기·문장 부호 무시)은 한 장으로 합치고 말한 사람을 함께 적음
   카드 상태: 고칠 것 · 고친 것 · 보류 (세 칸 보드) · 판마다 처리 현황 · 「다음 판 만들기」= 고칠 것·보류를 새 판으로 넘김
   디자이너에게 보낼 수정 목록 복사 · 엑셀(CSV) · 지우기 두 번 확인 · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 어떤 의견을 따를지는 사람이 정함 — 도구는 모으고 나누기만 */
NDT.register('proof-feedback', function(root, NDT){
  var store = NDT.store('proof-feedback');
  var MAXI = 600, MAXT = 200, MAXW = 20;
  var ST = [['todo', '고칠 것'], ['done', '고친 것'], ['hold', '보류']];
  function stName(k){ return ST.filter(function(s){ return s[0] === k; })[0][1]; }
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function norm(s){ return String(s || '').replace(/[\s.,!?~·…'"“”‘’()\[\]-]/g, '').toLowerCase(); }
  function sample(){
    var it = [], add = function(v, who, t, s, from){ it.push({ id: NDT.uid(), v: v, who: who, t: t, s: s, from: from || 0, o: it.length }); };
    add(1, '(예시) 김팀장', '제목 글자를 더 크게', 'done'); add(1, '(예시) 박대리', '로고가 너무 작아요', 'done'); add(1, '(예시) 김팀장', '할인율을 빨간색으로 강조', 'todo');
    add(1, '(예시) 최과장', '배경 사진을 밝은 것으로 바꾸기', 'hold'); add(1, '(예시) 박대리·최과장', '가격 아래 배송 안내 한 줄 넣기', 'done');
    add(2, '(예시) 김팀장', '할인율을 빨간색으로 강조', 'todo', 1); add(2, '(예시) 최과장', '배경 사진을 밝은 것으로 바꾸기', 'hold', 1); add(2, '(예시) 이사원', 'QR 코드 위치를 오른쪽 아래로', 'todo');
    return { title: '(예시) 설 선물 세트 배너', cur: 2, vers: [1, 2], items: it, who: '', ex: 1 };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.items)) return sample();
    var vers = (Array.isArray(s.vers) ? s.vers : [1]).map(Number).filter(function(v, i, a){ return v >= 1 && v <= 99 && v === Math.round(v) && a.indexOf(v) === i; }).sort(function(a, b){ return a - b; });
    if (!vers.length) vers = [1];
    var items = s.items.filter(function(x){ return x && clean(x.t, MAXT) && vers.indexOf(+x.v) >= 0; }).slice(0, MAXI).map(function(x, i){
      return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), v: +x.v, who: clean(x.who, 60), t: clean(x.t, MAXT), s: ST.some(function(t){ return t[0] === x.s; }) ? x.s : 'todo', from: +x.from > 0 ? +x.from : 0, o: isFinite(+x.o) ? +x.o : i };
    });
    return { title: clean(s.title, 40), cur: vers.indexOf(+s.cur) >= 0 ? +s.cur : vers[vers.length - 1], vers: vers, items: items, who: clean(s.who, MAXW), ex: s.ex ? 1 : 0 };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.pf-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  // 붙여 넣은 글 → [{who, t}]
  function parse(text, defWho){
    return String(text || '').replace(/\r\n?/g, '\n').split('\n').map(function(l){
      l = l.replace(/^\s*(?:[-•·*▶>]|\d+[.)]|\(\d+\))\s*/, '').trim(); if (!l) return null;
      var m = /^([^\t:：]{1,12})\s*(?:\t|[:：])\s*(.+)$/.exec(l);
      if (m && !/^(https?|www)/i.test(m[1]) && !/^[\d\s.]+$/.test(m[1])) return { who: clean(m[1], 30), t: clean(m[2], MAXT) };
      return { who: clean(defWho, MAXW), t: clean(l, MAXT) };
    }).filter(function(x){ return x && x.t; });
  }
  function inVer(v){ return S.items.filter(function(x){ return x.v === v; }).sort(function(a, b){ return a.o - b.o; }); }
  function counts(v){ var c = { todo: 0, done: 0, hold: 0 }; inVer(v).forEach(function(x){ c[x.s]++; }); return c; }
  function addWho(a, b){ if (!b) return a; var L = a ? a.split('·') : []; b.split('·').forEach(function(w){ if (w && L.indexOf(w) < 0) L.push(w); }); return L.join('·').slice(0, 60); }

  root.innerHTML =
    '<div class="pf-top"><label class="pf-f pf-title"><span class="ndt-k">시안 이름</span><input class="ndt-in" data-k="title" maxlength="40" placeholder="예: 봄 행사 포스터"></label>' +
      '<div class="pf-vers" role="tablist" aria-label="시안 판"></div></div>' +
    '<div class="pf-add">' +
      '<label class="pf-f pf-paste"><span class="ndt-k">피드백 붙여 넣기 <small class="ndt-muted">— 줄마다 하나 · 「이름: 내용」이면 이름도 함께</small></span><textarea class="ndt-in" rows="3" placeholder="예: 김팀장: 제목 글자를 더 크게&#10;로고가 너무 작아요"></textarea></label>' +
      '<div class="pf-addrow"><label class="pf-f pf-who"><span class="ndt-k">이름이 없을 때</span><input class="ndt-in" data-k="who" maxlength="' + MAXW + '" placeholder="예: 박대리"></label><button type="button" class="ndt-btn pri pf-go">이 판에 넣기</button></div>' +
      '<p class="pf-msg" aria-live="polite"></p>' +
    '</div>' +
    '<p class="pf-stat" aria-live="polite"></p>' +
    '<div class="pf-board"></div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn acc pf-next">다음 판 만들기</button><button type="button" class="ndt-btn pf-copy">수정 목록 복사</button><button type="button" class="ndt-btn pf-csv">엑셀(CSV)</button><button type="button" class="ndt-btn ghost pf-clear">이 판 비우기</button><button type="button" class="ndt-btn ghost pf-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted pf-note"></p><div class="pf-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function paint(){
    $('[data-k="title"]').value = S.title; $('[data-k="who"]').value = S.who;
    $('.pf-vers').innerHTML = S.vers.map(function(v){ var c = counts(v), on = v === S.cur;
      return '<button type="button" role="tab" class="pf-v' + (on ? ' pf-on' : '') + '" data-v="' + v + '" aria-selected="' + on + '">' + v + '차' + (c.todo ? ' <i>' + c.todo + '</i>' : '') + '</button>'; }).join('');
    var c = counts(S.cur), tot = c.todo + c.done + c.hold;
    $('.pf-stat').innerHTML = '<b>' + S.cur + '차 시안</b> · 의견 ' + tot + '개 — 고칠 것 <b class="pf-r">' + c.todo + '</b> · 고친 것 <b>' + c.done + '</b> · 보류 ' + c.hold + (tot ? ' · 처리 ' + Math.round(c.done / tot * 100) + '%' : '');
    var L = inVer(S.cur);
    $('.pf-board').innerHTML = ST.map(function(s){
      var col = L.filter(function(x){ return x.s === s[0]; });
      return '<section class="pf-col pf-c-' + s[0] + '"><h4>' + s[1] + ' <span>' + col.length + '</span></h4><ul>' + (col.length ? col.map(function(x){
        return '<li class="pf-card"><p class="pf-t">' + NDT.esc(x.t) + '</p><p class="pf-meta">' + (x.who ? NDT.esc(x.who) : '이름 없음') + (x.from ? ' · ' + x.from + '차에서 넘어옴' : '') + '</p><div class="pf-acts">' +
          ST.filter(function(t){ return t[0] !== x.s; }).map(function(t){ return '<button type="button" class="ndt-btn sm" data-mv="' + t[0] + '" data-id="' + x.id + '">' + (t[0] === 'done' ? '고침 ✓' : t[0] === 'hold' ? '보류' : '다시 고칠 것') + '</button>'; }).join('') +
          '<button type="button" class="ndt-btn sm ghost pf-del" data-id="' + x.id + '" aria-label="이 의견 지우기">✕</button></div></li>';
      }).join('') : '<li class="pf-empty">없음</li>') + '</ul></section>';
    }).join('');
  }
  function list(){
    var L = inVer(S.cur), todo = L.filter(function(x){ return x.s === 'todo'; }), hold = L.filter(function(x){ return x.s === 'hold'; }), done = L.filter(function(x){ return x.s === 'done'; });
    var T = ['[' + (S.title || '시안') + '] ' + S.cur + '차 수정 요청 — 고칠 것 ' + todo.length + '개'];
    todo.forEach(function(x, i){ T.push((i + 1) + '. ' + x.t + (x.who ? ' (' + x.who + ')' : '')); });
    if (hold.length){ T.push('', '보류(이번엔 안 고침) ' + hold.length + '개'); hold.forEach(function(x){ T.push('- ' + x.t + (x.who ? ' (' + x.who + ')' : '')); }); }
    if (done.length){ T.push('', '고친 것 ' + done.length + '개'); done.forEach(function(x){ T.push('- ' + x.t); }); }
    return T.join('\n');
  }
  function msg(t){ $('.pf-msg').textContent = t; }

  $('.pf-go').addEventListener('click', function(){
    var ta = $('.pf-paste textarea'), got = parse(ta.value, S.who), added = 0, merged = 0;
    if (!got.length){ msg('붙여 넣은 의견이 없어요.'); return; }
    var L = inVer(S.cur);
    got.forEach(function(g){
      var same = L.filter(function(x){ return norm(x.t) === norm(g.t); })[0];
      if (same){ same.who = addWho(same.who, g.who); merged++; return; }
      if (S.items.length >= MAXI) return;
      var it = { id: NDT.uid(), v: S.cur, who: g.who, t: g.t, s: 'todo', from: 0, o: S.items.length ? Math.max.apply(null, S.items.map(function(x){ return x.o; })) + 1 : 0 };
      S.items.push(it); L.push(it); added++;
    });
    ta.value = ''; S.ex = 0; paint(); save();
    msg(S.cur + '차에 ' + added + '개 넣었어요' + (merged ? ' · 같은 내용 ' + merged + '개는 합쳤어요' : '') + '.');
  });
  $('[data-k="title"]').addEventListener('input', function(){ S.title = clean(this.value, 40); S.ex = 0; save(); });
  $('[data-k="who"]').addEventListener('input', function(){ S.who = clean(this.value, MAXW); save(); });
  $('.pf-vers').addEventListener('click', function(e){ var b = e.target.closest('[data-v]'); if (!b) return; S.cur = +b.dataset.v; msg(''); paint(); save(); });
  $('.pf-board').addEventListener('click', function(e){
    var m = e.target.closest('[data-mv]');
    if (m){ var x = S.items.filter(function(y){ return y.id === m.dataset.id; })[0]; if (x){ x.s = m.dataset.mv; S.ex = 0; paint(); save(); NDT.say(stName(x.s) + '로 옮겼어요'); } return; }
    var d = e.target.closest('.pf-del');
    if (d) NDT.confirm2(d, '지우기', function(){ S.items = S.items.filter(function(y){ return y.id !== d.dataset.id; }); paint(); save(); });
  });
  $('.pf-next').addEventListener('click', function(){
    var lastV = S.vers[S.vers.length - 1], left = inVer(lastV).filter(function(x){ return x.s !== 'done'; }), nv = lastV + 1;   // 늘 마지막 판에서 넘김
    if (nv > 99) return;
    NDT.confirm2(this, '한 번 더 누르면 ' + nv + '차 시작', function(){
      S.vers.push(nv);
      left.forEach(function(x, i){ S.items.push({ id: NDT.uid(), v: nv, who: x.who, t: x.t, s: x.s, from: x.v, o: S.items.length + i }); });
      S.cur = nv; S.ex = 0; paint(); save();
      msg(nv + '차를 만들었어요 · 고칠 것·보류 ' + left.length + '개를 넘겼어요.');
    });
  });
  $('.pf-copy').addEventListener('click', function(){ NDT.copy(list(), { btn: this, fallbackParent: $('.pf-fbw') }); });
  $('.pf-csv').addEventListener('click', function(){
    var R = [['시안', '판', '상태', '의견', '말한 사람', '넘어온 판']];
    S.vers.forEach(function(v){ inVer(v).forEach(function(x){ R.push([S.title, v + '차', stName(x.s), x.t, x.who, x.from ? x.from + '차' : '']); }); });
    NDT.csv((S.title || '시안') + '-수정요청.csv', R, { text: [0, 3, 4] });
  });
  $('.pf-clear').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 비움', function(){ S.items = S.items.filter(function(x){ return x.v !== S.cur; }); S.ex = 0; paint(); save(); msg(S.cur + '차 의견을 비웠어요.'); }); });
  $('.pf-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); msg(''); paint(); save(); }); });
  store.onChange(function(){ S = load(); paint(); });
  paint(); save();
});
