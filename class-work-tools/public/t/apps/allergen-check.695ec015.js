/* 알레르기 원료 대조기 — 실제로 쓰는 최소 기능판
   원료 목록(쉼표·줄바꿈·엑셀 표·「간장(대두, 밀)」 괄호 속 원료까지)을 내가 넣은 사전(표시 이름: 별칭 / 제외: 낱말)과 대조
   → 들어 있는 알레르기 원료 · 원료마다 걸린 낱말 · 「제외어 때문에 건너뜀」 · 사전에 안 걸린 원료 · 표시 후보(확인 필요) 복사 · CSV · 인쇄
   ⛔ 사전은 사용자가 채우는 것(예시는 가상) — 도구는 표시 대상 여부를 판정하지 않고 「확인 필요」 후보까지만 */
NDT.register('allergen-check', function(root, NDT){
  var store = NDT.store('allergen-check');
  var MAXT = 30000, MAXD = 120, MAXI = 600;
  var DICT = [
    '# (예시) 사전이에요. 표시 대상과 별칭은 우리 회사 기준·고시 원문으로 직접 확인해 바꿔 주세요.',
    '# 줄마다 「표시 이름: 별칭, 별칭 / 제외: 낱말, 낱말」',
    '밀: 밀가루, 소맥분, 밀전분 / 제외: 메밀, 밀감',
    '대두: 대두, 콩, 간장, 된장 / 제외: 땅콩',
    '우유: 우유, 탈지분유, 유청, 버터, 치즈',
    '달걀: 계란, 전란, 난백, 난황',
    '땅콩: 땅콩, 피넛'
  ].join('\n');
  var SRC = [
    '# (예시) 쿠키 배합표',
    '소맥분, 설탕, 버터, 전란액, 간장(대두, 소금), 메밀가루, 탈지분유, 정제소금, 바닐라향, 밀감 껍질'
  ].join('\n');
  function sample(){ return { dict: DICT, src: SRC }; }
  function load(){
    var s = store.get(null);
    if (!s || typeof s.dict !== 'string' || typeof s.src !== 'string') return sample();
    return { dict: s.dict.slice(0, MAXT), src: s.src.slice(0, MAXT) };
  }
  var st = load(), res = null, timer = 0;

  root.innerHTML =
    '<div class="ac-two">' +
      '<label class="ac-l"><span>① 원료 목록 <small>쉼표·줄바꿈·엑셀 표 모두 돼요 · # 줄은 메모</small></span><textarea class="ndt-in ac-src" rows="7" spellcheck="false" placeholder="예: 소맥분, 설탕, 간장(대두, 밀)"></textarea></label>' +
      '<label class="ac-l"><span>② 알레르기 원료 사전 <small>줄마다 「표시 이름: 별칭, 별칭 / 제외: 낱말」</small></span><textarea class="ndt-in ac-dict" rows="7" spellcheck="false"></textarea></label>' +
    '</div>' +
    '<p class="ac-sum" aria-live="polite"></p>' +
    '<div class="ac-cand" hidden><p class="ac-ck">표시 후보 <span class="ac-need">확인 필요</span></p><p class="ac-names"></p>' +
      '<button type="button" class="ndt-btn sm ac-copy">후보 복사</button></div>' +
    '<div class="ac-out"></div>' +
    '<div class="ndt-row ac-acts"><button type="button" class="ndt-btn ac-csv">엑셀(CSV) 저장</button><button type="button" class="ndt-btn ac-print">인쇄</button></div>' +
    '<p class="ac-warn" role="alert" hidden></p>' +
    '<div class="ac-tail"><button type="button" class="ndt-btn sm ghost ac-sample">예시로 되돌리기</button>' +
      '<span class="ndt-muted">사전에 없는 원료가 「안전하다」는 뜻은 아니에요 · 최종 표시는 담당자가 원문으로 확인해요 · 넣은 내용은 이 브라우저에만 저장돼요</span></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { src: $('.ac-src'), dict: $('.ac-dict'), sum: $('.ac-sum'), cand: $('.ac-cand'), names: $('.ac-names'), out: $('.ac-out'), warn: $('.ac-warn') };

  function norm(s){ return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function words(s){ return String(s || '').split(/[,，、·;]/).map(function(x){ return x.trim(); }).filter(Boolean); }
  function parseDict(text){
    var out = [];
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function(l){
      l = l.trim(); if (!l || l.charAt(0) === '#' || out.length >= MAXD) return;
      var i = l.search(/[:：]/), name = (i < 0 ? l : l.slice(0, i)).trim(), rest = i < 0 ? name : l.slice(i + 1);
      var ex = '', m = /\/\s*제외\s*[:：]?/.exec(rest);
      if (m){ ex = rest.slice(m.index + m[0].length); rest = rest.slice(0, m.index); }
      if (!name) return;
      var al = [name].concat(words(rest)), seen = {}, list = [];
      al.forEach(function(a){ var k = norm(a); if (k && !seen[k]){ seen[k] = 1; list.push({ raw: a, k: k }); } });
      list.sort(function(a, b){ return b.k.length - a.k.length; });
      out.push({ name: name.slice(0, 30), al: list, ex: words(ex).map(function(x){ return { raw: x, k: norm(x) }; }).filter(function(x){ return x.k; }) });
    });
    return out;
  }
  // 괄호 밖 쉼표에서만 나눔 — 「간장(대두, 소금)」은 원료 하나
  function splitTop(line){
    var out = [], cur = '', d = 0;
    for (var i = 0; i < line.length; i++){
      var c = line.charAt(i);
      if ('([{（［'.indexOf(c) >= 0) d++;
      else if (')]}）］'.indexOf(c) >= 0) d = Math.max(0, d - 1);
      if (d === 0 && /[,，、;]/.test(c)){ out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out.map(function(x){ return x.trim(); }).filter(Boolean);
  }
  function parseSrc(text){
    var t = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function(l){ return l.trim().charAt(0) !== '#'; }).join('\n'), out = [];
    if (t.indexOf('\t') >= 0){
      var rows = NDT.parseTable(t), col = -1, head = rows[0] || [];
      head.forEach(function(c, i){ if (col < 0 && /원재료|원료|재료|품목|이름/.test(c)) col = i; });
      if (col >= 0) rows = rows.slice(1); else col = 0;
      rows.forEach(function(r){ if (r[col]) out.push(r[col]); });
    } else {
      t.split('\n').forEach(function(l){ l = l.replace(/^\s*(원재료명|원료명|원재료|원료)\s*[:：]\s*/, ''); splitTop(l).forEach(function(x){ out.push(x); }); });
    }
    return out.slice(0, MAXI).map(function(x){ return x.slice(0, 120); });
  }
  function check(){
    var D = parseDict(st.dict), I = parseSrc(st.src), byName = {};
    var rows = I.map(function(ing){
      var n = norm(ing), hits = [], skips = [];
      D.forEach(function(e){
        var masked = n;
        e.ex.forEach(function(x){ masked = masked.split(x.k).join(new Array(x.k.length + 1).join('\u0000')); });
        var hit = null, skip = null;
        e.al.forEach(function(a){ if (hit) return; if (masked.indexOf(a.k) >= 0) hit = a; else if (!skip && n.indexOf(a.k) >= 0) skip = a; });
        if (hit){ hits.push({ e: e, a: hit }); (byName[e.name] = byName[e.name] || []).push(ing); }
        else if (skip){ var why = e.ex.filter(function(x){ return n.indexOf(x.k) >= 0; }).map(function(x){ return x.raw; }); skips.push({ e: e, a: skip, why: why }); }
      });
      return { ing: ing, hits: hits, skips: skips };
    });
    return { D: D, rows: rows, byName: byName, names: D.filter(function(e){ return byName[e.name]; }).map(function(e){ return e.name; }) };
  }
  function render(){
    res = check();
    var hitN = res.rows.filter(function(r){ return r.hits.length; }).length, skipN = res.rows.filter(function(r){ return r.skips.length; }).length, none = res.rows.filter(function(r){ return !r.hits.length; });
    if (!res.D.length){ el.sum.textContent = '② 사전이 비어 있어요. 「표시 이름: 별칭, 별칭」으로 한 줄씩 넣어 주세요.'; }
    else if (!res.rows.length){ el.sum.textContent = '① 원료 목록을 붙여 넣으면 사전과 대조해요.'; }
    else el.sum.innerHTML = '원료 <b>' + res.rows.length + '</b>개 중 사전에 걸린 원료 <b>' + hitN + '</b>개 · 알레르기 원료 <b>' + res.names.length + '</b>가지' + (skipN ? ' · <span class="ac-sk">제외어로 건너뜀 ' + skipN + '</span>' : '');
    el.cand.hidden = !res.names.length;
    el.names.innerHTML = res.names.map(function(n){ return '<b>' + NDT.esc(n) + '</b> <small>(' + res.byName[n].length + ')</small>'; }).join(' · ');
    if (!res.rows.length || !res.D.length){ el.out.innerHTML = ''; return; }
    el.out.innerHTML = '<table class="ac-tb"><thead><tr><th scope="col">원료</th><th scope="col">걸린 표시 이름</th><th scope="col">걸린 낱말 · 메모</th></tr></thead><tbody>' +
      res.rows.filter(function(r){ return r.hits.length || r.skips.length; }).map(function(r){
        return '<tr class="' + (r.hits.length ? 'hit' : 'skip') + '"><td>' + NDT.esc(r.ing) + '</td><td>' + (r.hits.map(function(h){ return '<span class="ac-tag">' + NDT.esc(h.e.name) + '</span>'; }).join(' ') || '—') + '</td><td>' +
          r.hits.map(function(h){ return '「' + NDT.esc(h.a.raw) + '」'; }).join(' ') +
          r.skips.map(function(s){ return '<span class="ac-skn">「' + NDT.esc(s.e.name) + '」 건너뜀 — 제외어 「' + NDT.esc(s.why.join('·')) + '」 · 확인 필요</span>'; }).join(' ') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      (none.length ? '<p class="ac-nh"><b>사전에 안 걸린 원료 ' + none.length + '개</b> — ' + none.map(function(r){ return NDT.esc(r.ing); }).join(', ') + '<br><span>복합 원료(소스·양념 등)는 들어간 재료까지 펼쳐 넣어야 정확해요.</span></p>' : '');
  }
  function save(){ var ok = store.set(st); el.warn.hidden = !!ok; if (!ok) el.warn.textContent = '⚠ 이 브라우저에 저장하지 못했어요 · 창을 닫으면 넣은 내용이 사라질 수 있어요'; }
  function later(){ clearTimeout(timer); timer = setTimeout(function(){ render(); save(); }, 250); }
  function onText(k, ta){ var v = ta.value; if (v.length > MAXT){ v = v.slice(0, MAXT); ta.value = v; } st[k] = v; later(); }
  el.src.addEventListener('input', function(){ onText('src', el.src); });
  el.dict.addEventListener('input', function(){ onText('dict', el.dict); });
  function rowsOut(){
    return [['원료', '걸린 표시 이름', '걸린 낱말', '메모']].concat(res.rows.map(function(r){
      return [r.ing, r.hits.map(function(h){ return h.e.name; }).join(', '), r.hits.map(function(h){ return h.a.raw; }).join(', '),
        r.skips.map(function(s){ return s.e.name + ' 건너뜀(제외어 ' + s.why.join('·') + ') 확인 필요'; }).join(' / ') || (r.hits.length ? '' : '사전에 없음')];
    }));
  }
  $('.ac-copy').addEventListener('click', function(e){
    render(); NDT.copy('표시 후보(확인 필요): ' + res.names.join(', '), { btn: e.currentTarget, fallbackParent: el.cand });
  });
  $('.ac-csv').addEventListener('click', function(){ render(); if (!res.rows.length) return NDT.say('원료 목록이 비어 있어요'); NDT.csv('알레르기_원료_대조.csv', rowsOut(), { text: [0, 2] }); NDT.say('CSV 파일을 내려받았어요'); });
  $('.ac-print').addEventListener('click', function(){
    render(); if (!res.rows.length) return NDT.say('원료 목록이 비어 있어요');
    var box = document.createElement('div'); box.setAttribute('data-app', 'allergen-check');
    box.innerHTML = '<p class="ac-sum">' + el.sum.innerHTML + '</p>' + (res.names.length ? '<p class="ac-names">표시 후보(확인 필요): ' + el.names.innerHTML + '</p>' : '') + el.out.innerHTML;
    NDT.print(box, '알레르기 원료 대조 결과');
  });
  $('.ac-sample').addEventListener('click', function(e){ NDT.confirm2(e.currentTarget, '한 번 더 누르면 예시로', function(){ st = sample(); el.src.value = st.src; el.dict.value = st.dict; render(); save(); NDT.say('예시로 되돌렸어요'); }); });
  el.src.value = st.src; el.dict.value = st.dict; render();
});
