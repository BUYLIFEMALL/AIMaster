/* 신·구 조문 대비표 — 실제로 쓰는 최소 기능판
   개정 전(현행)·개정 후(개정안) 조문을 붙여 넣으면 조 번호(제12조·제3조의2)끼리 짝을 맞춰 나란히 놓고,
   바뀐 글자에 밑줄(현행 = 빨강, 개정안 = 파랑) · 새로 생긴 조는 「<신 설>」, 없어진 조는 「<삭 제>」
   · 「바뀐 조만 보기」 · 「같은 조는 (현행과 같음)으로 줄이기」 · 인쇄(대비표) · 표 복사 · 엑셀(CSV)
   · 조 번호가 바뀐(옮긴) 조는 짝을 못 맞춰 삭제+신설로 보임 → 「확인 필요」 안내. 도구는 개정 내용의 옳고 그름을 판단하지 않음
   · 넣은 글은 내 브라우저에만 저장 · 예시로 되돌리기 */
NDT.register('law-compare', function(root, NDT){
  var store = NDT.store('law-compare');
  var MAXT = 60000;
  var OLD = [
    '(예시) ○○식품 사내 위생 관리 규정',
    '제1조(목적) 이 규정은 작업장의 위생 관리에 필요한 사항을 정한다.',
    '제2조(적용 범위) 이 규정은 생산 부서 직원에게 적용한다.',
    '제3조(손 씻기) 작업장에 들어가기 전 30초 이상 손을 씻는다.',
    '제4조(복장) 작업복과 위생모를 착용한다.',
    '제5조(점검) 위생 점검은 매월 1회 실시한다.',
    '제6조(기록 보관) 점검 기록은 1년간 보관한다.'
  ].join('\n');
  var NEW = [
    '(예시) ○○식품 사내 위생 관리 규정',
    '제1조(목적) 이 규정은 작업장의 위생 관리에 필요한 사항을 정한다.',
    '제2조(적용 범위) 이 규정은 생산 부서 직원과 방문자에게 적용한다.',
    '제3조(손 씻기) 작업장에 들어가기 전 40초 이상 손을 씻고 소독한다.',
    '제3조의2(장갑) 맨손으로 완제품을 만지지 않는다.',
    '제4조(복장) 작업복·위생모·마스크를 착용한다.',
    '제5조(점검) 위생 점검은 매주 1회 실시한다.'
  ].join('\n');
  function sample(){ return { title: '(예시) 사내 위생 관리 규정 신·구 조문 대비표', old: OLD, neu: NEW, only: false, same: false }; }
  function load(){
    var s = store.get(null), d = sample();
    if (!s || typeof s !== 'object') return d;
    return { title: typeof s.title === 'string' ? s.title.slice(0, 80) : d.title, old: typeof s.old === 'string' ? s.old.slice(0, MAXT) : '', neu: typeof s.neu === 'string' ? s.neu.slice(0, MAXT) : '', only: !!s.only, same: !!s.same };
  }
  var st = load(), rows = [], timer = 0;

  root.innerHTML =
    '<label class="lc-l"><span>대비표 제목</span><input class="ndt-in lc-title" maxlength="80" autocomplete="off"></label>' +
    '<div class="lc-two">' +
      '<label class="lc-l"><span>개정 전 <small>(현행)</small></span><textarea class="ndt-in lc-old" rows="8" spellcheck="false" placeholder="현행 조문을 붙여 넣으세요 · 예: 제3조(손 씻기) …"></textarea></label>' +
      '<label class="lc-l"><span>개정 후 <small>(개정안)</small></span><textarea class="ndt-in lc-new" rows="8" spellcheck="false" placeholder="바뀐 조문을 붙여 넣으세요"></textarea></label>' +
    '</div>' +
    '<div class="lc-opts"><label class="lc-ck"><input type="checkbox" class="lc-only"> 바뀐 조만 보기</label>' +
      '<label class="lc-ck"><input type="checkbox" class="lc-same"> 같은 조는 「(현행과 같음)」으로 줄이기</label></div>' +
    '<p class="lc-sum" aria-live="polite"></p>' +
    '<div class="lc-out"></div>' +
    '<div class="ndt-row lc-acts"><button type="button" class="ndt-btn pri lc-print">대비표 인쇄</button>' +
      '<button type="button" class="ndt-btn lc-copyt">표 복사</button><button type="button" class="ndt-btn lc-csv">엑셀(CSV) 저장</button></div>' +
    '<p class="lc-warn" role="alert" hidden></p>' +
    '<div class="lc-tail"><button type="button" class="ndt-btn sm ghost lc-sample">예시로 되돌리기</button>' +
      '<span class="ndt-muted">조 번호(제○조·제○조의○)가 줄 맨 앞에 있어야 짝을 맞춰요 · 넣은 글은 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { title: $('.lc-title'), old: $('.lc-old'), neu: $('.lc-new'), only: $('.lc-only'), same: $('.lc-same'), sum: $('.lc-sum'), out: $('.lc-out'), warn: $('.lc-warn') };

  // ── 조 나누기: 줄 맨 앞의 「제12조(」「제3조의2 」만 새 조로(「제5조에 따라」로 시작하는 줄은 본문)
  var HEAD = /^[ \t　]*제\s*(\d+)\s*조(?:\s*의\s*(\d+))?(?=\s|[(（]|$)/;
  function split(text){
    var out = [], pre = [], cur = null, seen = {};
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function(l){
      var t = l.replace(/\s+$/, '').replace(/^[ \t　]+/, ''), m = HEAD.exec(l);
      if (m){
        var n = +m[1], s = m[2] ? +m[2] : 0, k = n + '-' + s;
        seen[k] = (seen[k] || 0) + 1;
        cur = { key: k + (seen[k] > 1 ? '#' + seen[k] : ''), n: n, s: s, d: seen[k], label: '제' + n + '조' + (s ? '의' + s : '') + (seen[k] > 1 ? ' (' + seen[k] + '번째)' : ''), lines: [t] };
        out.push(cur);
      } else if (cur){ if (t) cur.lines.push(t); }
      else if (t) pre.push(t);
    });
    var map = {};
    if (pre.length) map.head = { key: 'head', n: -1, s: 0, d: 1, label: '머리글', lines: pre };
    out.forEach(function(a){ map[a.key] = a; });
    return map;
  }
  // ── 글자 비교: 앞뒤 같은 부분을 떼고 가운데만 LCS(너무 길면 낱말 단위) → 짧게 끊긴 같은 글자는 바뀐 덩어리에 합침
  function lcs(A, B){
    var n = A.length, m = B.length, W = m + 1, T = new Uint32Array((n + 1) * W), i, j;
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--)
      T[i * W + j] = A[i] === B[j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
    var ops = []; i = 0; j = 0;
    while (i < n && j < m){
      if (A[i] === B[j]){ ops.push([0, A[i]]); i++; j++; }
      else if (T[(i + 1) * W + j] >= T[i * W + j + 1]){ ops.push([-1, A[i]]); i++; }
      else { ops.push([1, B[j]]); j++; }
    }
    while (i < n) ops.push([-1, A[i++]]);
    while (j < m) ops.push([1, B[j++]]);
    return ops;
  }
  function diff(a, b){
    var A = a.split(''), B = b.split(''), p = 0, s = 0;
    while (p < A.length && p < B.length && A[p] === B[p]) p++;
    while (s < A.length - p && s < B.length - p && A[A.length - 1 - s] === B[B.length - 1 - s]) s++;
    var a1 = A.slice(p, A.length - s), b1 = B.slice(p, B.length - s);
    if (a1.length * b1.length > 2000000){ a1 = a1.join('').match(/\s+|[^\s]+/g) || []; b1 = b1.join('').match(/\s+|[^\s]+/g) || []; }
    // 낱말 단위로도 너무 크면(표 메모리 폭주) 가운데를 통째로 바뀐 덩어리로
    var big = a1.length * b1.length > 4000000;
    var ops = (a1.length && b1.length && !big) ? lcs(a1, b1) : a1.map(function(x){ return [-1, x]; }).concat(b1.map(function(x){ return [1, x]; }));
    // 바뀐 곳 사이에 낀 한 글자짜리 같은 부분(공백 아님)은 바뀐 덩어리로
    for (var k = 1; k < ops.length - 1; k++){
      if (ops[k][0] === 0 && ops[k][1].length === 1 && /\S/.test(ops[k][1]) && ops[k - 1][0] !== 0 && ops[k + 1][0] !== 0){ ops.splice(k, 1, [-1, ops[k][1]], [1, ops[k][1]]); k++; }
    }
    var L = [[0, a.slice(0, p)]], R = [[0, b.slice(0, p)]], dl = '', ad = '';
    function flush(){ if (dl) L.push([1, dl]); if (ad) R.push([1, ad]); dl = ''; ad = ''; }
    ops.forEach(function(o){ if (o[0] === 0){ flush(); L.push([0, o[1]]); R.push([0, o[1]]); } else if (o[0] < 0) dl += o[1]; else ad += o[1]; });
    flush(); L.push([0, a.slice(A.length - s)]); R.push([0, b.slice(B.length - s)]);
    return [paint(L, 'lc-d'), paint(R, 'lc-a')];
  }
  function paint(parts, cls){
    var h = '', same = '';
    parts.forEach(function(x){ if (!x[1]) return; if (x[0]){ h += NDT.esc(same) + '<u class="' + cls + '">' + NDT.esc(x[1]) + '</u>'; same = ''; } else same += x[1]; });
    return h + NDT.esc(same);
  }
  function compute(){
    var O = split(st.old), N = split(st.neu), keys = {}, list = [];
    Object.keys(O).concat(Object.keys(N)).forEach(function(k){ if (!keys[k]){ keys[k] = 1; list.push(O[k] || N[k]); } });
    list.sort(function(x, y){ return x.n - y.n || x.s - y.s || x.d - y.d; });
    return list.map(function(a){
      var o = O[a.key], nw = N[a.key], ot = o ? o.lines.join('\n') : '', nt = nw ? nw.lines.join('\n') : '';
      var kind = !o ? 'add' : !nw ? 'del' : ot === nt ? 'same' : (ot.replace(/\s+/g, '') === nt.replace(/\s+/g, '') ? 'space' : 'chg');
      var hs = kind === 'chg' || kind === 'space' ? diff(ot, nt) : [NDT.esc(ot), NDT.esc(nt)];
      return { label: a.label, kind: kind, ot: ot, nt: nt, oh: hs[0], nh: hs[1] };
    });
  }
  var KIND = { chg: '바뀜', space: '띄어쓰기만 바뀜', add: '새로 생김', del: '삭제', same: '같음' };
  function render(){
    rows = compute();
    var c = { chg: 0, space: 0, add: 0, del: 0, same: 0 };
    rows.forEach(function(r){ c[r.kind]++; });
    if (!rows.length){ el.sum.textContent = '왼쪽(개정 전)과 오른쪽(개정 후)에 조문을 붙여 넣으면 대비표가 만들어져요.'; el.out.innerHTML = ''; return; }
    var arts = rows.filter(function(r){ return r.label !== '머리글'; }).length;
    el.sum.innerHTML = '조 <b>' + arts + '</b>개 · <span class="lc-k chg">바뀜 ' + (c.chg + c.space) + '</span> <span class="lc-k add">새로 생김 ' + c.add + '</span> <span class="lc-k del">삭제 ' + c.del + '</span> <span class="lc-k same">같음 ' + c.same + '</span>' +
      ((c.add && c.del) ? '<br><span class="lc-chk">확인 필요 · 조 번호를 옮긴 조는 「삭제 + 새로 생김」으로 보여요. 짝이 맞는지 눈으로 확인하세요.</span>' : '');
    var vis = rows.filter(function(r){ return !st.only || r.kind !== 'same'; });
    if (!vis.length){ el.out.innerHTML = '<p class="lc-none">바뀐 조가 없어요. 두 글이 같아요.</p>'; return; }
    el.out.innerHTML = '<table class="lc-tb"><caption class="lc-cap">' + NDT.esc(st.title || '신·구 조문 대비표') + '</caption>' +
      '<thead><tr><th scope="col">현행</th><th scope="col">개정안</th></tr></thead><tbody>' +
      vis.map(function(r){
        var o = r.kind === 'add' ? '<span class="lc-ph">&lt;신 설&gt;</span>' : r.oh;
        var n = r.kind === 'del' ? '<span class="lc-ph">&lt;삭 제&gt;</span>' : (r.kind === 'same' && st.same) ? '<span class="lc-ph">(현행과 같음)</span>' : r.nh;
        return '<tr class="lc-h ' + r.kind + '"><th colspan="2" scope="rowgroup">' + NDT.esc(r.label) + ' <span class="lc-b ' + r.kind + '">' + KIND[r.kind] + '</span></th></tr>' +
          '<tr class="lc-r ' + r.kind + '"><td>' + o + '</td><td>' + n + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function save(){
    var ok = store.set(st);
    el.warn.hidden = !!ok; if (!ok) el.warn.textContent = '⚠ 이 브라우저에 저장하지 못했어요 · 창을 닫으면 넣은 글이 사라질 수 있어요';
  }
  function fill(){ el.title.value = st.title; el.old.value = st.old; el.neu.value = st.neu; el.only.checked = st.only; el.same.checked = st.same; render(); }
  function later(){ clearTimeout(timer); timer = setTimeout(function(){ render(); save(); }, 250); }
  function onText(which, ta){
    var v = ta.value;
    if (v.length > MAXT){ v = v.slice(0, MAXT); ta.value = v; el.warn.hidden = false; el.warn.textContent = '글이 너무 길어 앞 ' + NDT.won(MAXT) + '자만 비교해요. 장(章)별로 나눠 넣어 주세요.'; }
    st[which] = v; later();
  }
  el.old.addEventListener('input', function(){ onText('old', el.old); });
  el.neu.addEventListener('input', function(){ onText('neu', el.neu); });
  el.title.addEventListener('input', function(){ st.title = el.title.value.slice(0, 80); later(); });
  el.only.addEventListener('change', function(){ st.only = el.only.checked; render(); save(); });
  el.same.addEventListener('change', function(){ st.same = el.same.checked; render(); save(); });
  function flat(s){ return String(s).replace(/\s*\n\s*/g, ' '); }
  function table(){
    return [['조', '현행', '개정안', '상태']].concat(rows.filter(function(r){ return !st.only || r.kind !== 'same'; }).map(function(r){
      return [r.label, r.kind === 'add' ? '<신 설>' : flat(r.ot), r.kind === 'del' ? '<삭 제>' : (r.kind === 'same' && st.same ? '(현행과 같음)' : flat(r.nt)), KIND[r.kind]];
    }));
  }
  $('.lc-print').addEventListener('click', function(){ render(); if (!rows.length) return NDT.say('비교할 조문이 없어요'); NDT.print(el.out, st.title || '신·구 조문 대비표', { heading: false }); });
  $('.lc-copyt').addEventListener('click', function(e){
    render(); if (!rows.length) return NDT.say('비교할 조문이 없어요');
    NDT.copy(table().map(function(r){ return r.join('\t'); }).join('\n'), { btn: e.currentTarget, fallbackParent: root, okText: '복사됨 · 엑셀에 붙여 넣기' });
  });
  $('.lc-csv').addEventListener('click', function(){ render(); if (!rows.length) return NDT.say('비교할 조문이 없어요'); NDT.csv((st.title || '신구조문대비표').replace(/[\\/:*?"<>|]/g, '') + '.csv', table(), { text: [0] }); NDT.say('CSV 파일을 내려받았어요'); });
  $('.lc-sample').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 예시로', function(){ st = sample(); fill(); save(); NDT.say('예시로 되돌렸어요'); }); });
  fill();
});
