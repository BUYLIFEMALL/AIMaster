/* 상세페이지 원고 틀 — 실제로 쓰는 최소 기능판
   영업·기획이 칸(상품명·한 줄 소개·소구점·이런 분께·규격·구성·조리·사용법·보관법·자주 묻는 질문·표시·주의 사항·사진 목록)을 채우면
   섹션 순서대로 원고가 정리됨 · 섹션 켜기/끄기·위아래 옮기기 · 사진 목록은 「섹션 이름: 사진 설명」이면 그 섹션에 붙음
   필수 칸이 비면 「확인 필요」 · 섹션마다 글자 수 · 글로 복사 · 인쇄 · 새 원고(두 번 확인) · 내 브라우저 저장 · 예시로 되돌리기
   ⛔ 표시사항·효능 문구의 법 기준은 판단하지 않음 — 표시·주의 사항은 사용자가 원문 그대로 넣는 칸 */
NDT.register('detail-page-draft', function(root, NDT){
  var store = NDT.store('detail-page-draft');
  // [키, 섹션 이름, 안내 글, 필수, 최대 글자, 여러 줄 목록인가]
  var SEC = [
    ['hook', '첫 화면', '한 줄 소개 — 예: 에어프라이어 8분, 겉은 바삭 속은 촉촉', 1, 120, 0],
    ['points', '소구점', '줄마다 하나 — 예: 국내산 돼지고기 듬뿍', 1, 600, 1],
    ['who', '이런 분께', '줄마다 하나 — 예: 아이 간식 고민하는 부모님', 0, 400, 1],
    ['spec', '규격·구성', '줄마다 하나 — 예: 용량: 1kg(약 30개)', 1, 400, 1],
    ['how', '조리·사용법', '순서대로 줄마다 하나 — 예: 에어프라이어 180도 8분', 0, 600, 1],
    ['keep', '보관법', '예: 냉동 보관, 한 번 녹으면 다시 얼리지 마세요', 1, 300, 0],
    ['faq', '자주 묻는 질문', '줄마다 「질문 | 답」 — 예: 전자레인지도 되나요? | 네, 2분 데우세요', 0, 800, 1],
    ['notice', '표시·주의 사항', '포장 표시사항 원문 그대로 — 예: 알레르기 유발 원료 표시는 포장 원문을 옮겨 적기', 0, 800, 0]
  ];
  var ALIAS = { hook: ['첫 화면', '첫화면', '대표', '썸네일'], points: ['소구점', '장점'], who: ['이런 분께', '추천'], spec: ['규격', '구성'], how: ['조리', '사용법', '사용'], keep: ['보관'], faq: ['질문', 'faq'], notice: ['표시', '주의'] };
  function keys(){ return SEC.map(function(s){ return s[0]; }); }
  function sec(k){ return SEC.filter(function(s){ return s[0] === k; })[0]; }
  function blank(){ var o = { name: '', photos: '', order: keys(), off: [] }; SEC.forEach(function(s){ o[s[0]] = ''; }); return o; }
  function sample(){
    var o = blank();
    o.name = '(예시) 고기 듬뿍 손만두 1kg';
    o.hook = '에어프라이어 8분이면 겉은 바삭, 속은 촉촉';
    o.points = '(예시) 국내산 돼지고기를 큼직하게 썰어 넣었어요\n얇은 피라 굽거나 쪄도 터지지 않아요\n한 봉지 약 30개, 온 가족 한 끼';
    o.who = '아이 간식·도시락 메뉴가 고민인 부모님\n퇴근 뒤 10분 안에 저녁을 차리고 싶은 분';
    o.spec = '용량: 1kg(약 30개)\n구성: 만두 1봉\n(예시) 원재료·원산지: 포장 표시사항 원문을 옮겨 적기';
    o.how = '에어프라이어 180도에서 8분 굽기\n중간에 한 번 뒤집기\n찜기는 김이 오른 뒤 7분';
    o.keep = '냉동 보관하세요. 한 번 녹은 제품은 다시 얼리지 마세요.';
    o.faq = '전자레인지로도 데울 수 있나요? | 접시에 물을 조금 두르고 2분 정도 데우세요\n배송은 어떻게 오나요? | (예시) 아이스박스·얼음팩에 담아 보내요';
    o.notice = '';
    o.photos = '첫 화면: 노릇하게 구운 만두 접시 위에서 찍은 사진\n소구점: 만두 반 가른 단면(고기소 보이게)\n조리: 에어프라이어에 넣는 손\n누끼: 포장 앞면 배경 없이';
    o.ex = 1; return o;
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || typeof s.name !== 'string') return sample();
    var o = blank(); o.name = s.name.slice(0, 60); o.photos = String(s.photos || '').slice(0, 800);
    SEC.forEach(function(x){ o[x[0]] = String(s[x[0]] == null ? '' : s[x[0]]).slice(0, x[4]); });
    var ord = Array.isArray(s.order) ? s.order.filter(function(k, i, a){ return sec(k) && a.indexOf(k) === i; }) : [];
    keys().forEach(function(k){ if (ord.indexOf(k) < 0) ord.push(k); }); o.order = ord;
    o.off = Array.isArray(s.off) ? s.off.filter(function(k){ return sec(k); }) : []; o.ex = s.ex ? 1 : 0;
    return o;
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.dp-note').textContent = saveOk ? '쓴 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 복사해 두세요.'; }
  function lines(t){ return String(t || '').split('\n').map(function(l){ return l.replace(/^\s*(?:[-•·*]|\d+[.)])\s*/, '').trim(); }).filter(Boolean); }
  function len(t){ return Array.from(String(t || '').replace(/\n/g, '')).length; }
  // 사진 목록 → { 섹션 키: [설명…], _: [자리 안 정한 것…] }
  function photos(){
    var m = { _: [] };
    lines(S.photos).forEach(function(l){
      var mm = /^([^:：]{1,12})\s*[:：]\s*(.+)$/.exec(l), key = null;
      if (mm){ var h = mm[1].replace(/\s+/g, '').toLowerCase(); keys().some(function(k){ if (ALIAS[k].some(function(a){ return h.indexOf(a.replace(/\s+/g, '')) >= 0; })){ key = k; return true; } return false; }); }
      if (key){ (m[key] = m[key] || []).push(mm[2].trim()); } else m._.push(l);
    });
    return m;
  }
  function on(k){ return S.off.indexOf(k) < 0; }
  function missing(){ var a = []; if (!S.name.trim()) a.push('상품명'); SEC.forEach(function(s){ if (s[3] && on(s[0]) && !String(S[s[0]]).trim()) a.push(s[1]); }); return a; }
  function body(k){
    var s = sec(k), v = String(S[k] || '').trim();
    if (!v) return null;
    if (k === 'hook') return { html: '<p class="dp-name">' + NDT.esc(S.name.trim() || '(상품명)') + '</p><p class="dp-hook">' + NDT.esc(v) + '</p>', text: (S.name.trim() || '(상품명)') + '\n' + v };
    if (k === 'faq'){ var Q = lines(v).map(function(l){ var p = l.split(/\s*[|｜]\s*/); return [p[0], p.slice(1).join(' ') || '(답 확인 필요)']; });
      return { html: '<dl class="dp-faq">' + Q.map(function(q){ return '<dt>Q. ' + NDT.esc(q[0]) + '</dt><dd>A. ' + NDT.esc(q[1]) + '</dd>'; }).join('') + '</dl>', text: Q.map(function(q){ return 'Q. ' + q[0] + '\nA. ' + q[1]; }).join('\n') }; }
    if (s[5]){ var L = lines(v), ol = k === 'how';
      return { html: (ol ? '<ol class="dp-ol">' : '<ul class="dp-ul">') + L.map(function(l){ return '<li>' + NDT.esc(l) + '</li>'; }).join('') + (ol ? '</ol>' : '</ul>'), text: L.map(function(l, i){ return (ol ? (i + 1) + '. ' : '- ') + l; }).join('\n') }; }
    return { html: '<p>' + NDT.esc(v).replace(/\n/g, '<br>') + '</p>', text: v };
  }

  root.innerHTML =
    '<div class="dp-wrap">' +
      '<div class="dp-form ndt-noprint">' +
        '<label class="dp-f"><span class="ndt-k">상품명 <em class="dp-req">필수</em></span><input class="ndt-in" data-k="name" maxlength="60" placeholder="예: 고기 듬뿍 손만두 1kg"></label>' +
        SEC.map(function(s){ var id = 'dp-' + s[0] + '-' + NDT.uid(); return '<label class="dp-f" for="' + id + '"><span class="ndt-k">' + s[1] + (s[3] ? ' <em class="dp-req">필수</em>' : '') + ' <small class="dp-len" data-len="' + s[0] + '"></small></span>' + (s[0] === 'hook' ? '<input class="ndt-in" id="' + id + '" data-k="hook" maxlength="' + s[4] + '" placeholder="' + NDT.esc(s[2]) + '">' : '<textarea class="ndt-in" id="' + id + '" data-k="' + s[0] + '" rows="3" maxlength="' + s[4] + '" placeholder="' + NDT.esc(s[2]) + '"></textarea>') + '</label>'; }).join('') +
        '<label class="dp-f"><span class="ndt-k">사진 목록 <small class="ndt-muted">— 줄마다 「섹션 이름: 사진 설명」이면 그 섹션에 붙어요</small></span><textarea class="ndt-in" data-k="photos" rows="4" maxlength="800" placeholder="예: 소구점: 만두 단면"></textarea></label>' +
      '</div>' +
      '<div class="dp-right">' +
        '<div class="dp-order ndt-noprint"><p class="ndt-k">섹션 순서 <small class="ndt-muted">— 끄면 원고에서 빠져요</small></p><ol class="dp-ord"></ol></div>' +
        '<article class="dp-doc" aria-label="상세페이지 원고 미리 보기"></article>' +
      '</div>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri dp-copy">원고 복사</button><button type="button" class="ndt-btn dp-print">인쇄</button><button type="button" class="ndt-btn dp-new">새 원고</button><button type="button" class="ndt-btn ghost dp-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted dp-note ndt-noprint"></p><div class="dp-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('[data-k]'));
  function fill(){ inputs.forEach(function(i){ i.value = S[i.dataset.k] == null ? '' : S[i.dataset.k]; }); }
  function paintOrder(){
    $('.dp-ord').innerHTML = S.order.map(function(k, i){ var s = sec(k), o = on(k);
      return '<li class="dp-oi' + (o ? '' : ' dp-off') + '"><label class="dp-ck"><input type="checkbox" data-on="' + k + '"' + (o ? ' checked' : '') + '> ' + s[1] + '</label><span class="dp-mv"><button type="button" class="ndt-btn sm ghost" data-up="' + k + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="' + s[1] + ' 위로">↑</button><button type="button" class="ndt-btn sm ghost" data-dn="' + k + '"' + (i === S.order.length - 1 ? ' disabled' : '') + ' aria-label="' + s[1] + ' 아래로">↓</button></span></li>'; }).join('');
  }
  function paint(){
    var ph = photos(), miss = missing(), n = 0, total = 0, parts = [];
    SEC.forEach(function(s){ var e = root.querySelector('[data-len="' + s[0] + '"]'); var c = len(S[s[0]]); e.textContent = c ? c + '자' : ''; });
    S.order.forEach(function(k){
      if (!on(k)) return;
      var s = sec(k), b = body(k), pics = ph[k] || []; n++; total += len(S[k]);
      parts.push('<section class="dp-sec"><h4><span class="dp-n">' + n + '</span>' + s[1] + '</h4>' + (b ? b.html : (s[3] ? '<p><span class="dp-need">확인 필요</span></p>' : '<p class="dp-dim">(비어 있음 — 끄거나 채우세요)</p>')) +
        pics.map(function(p){ return '<p class="dp-pic">사진 · ' + NDT.esc(p) + '</p>'; }).join('') + '</section>');
    });
    var left = ph._.concat(S.order.filter(function(k){ return !on(k); }).reduce(function(a, k){ return a.concat(ph[k] || []); }, []));
    $('.dp-doc').innerHTML =
      '<header class="dp-dh"><h3>상세페이지 원고</h3><p>' + NDT.esc(S.name.trim() || '상품명 없음') + ' · 섹션 ' + n + '개 · ' + total + '자</p></header>' +
      (miss.length ? '<p class="dp-miss" aria-live="polite">확인할 것 ' + miss.length + '개 — ' + NDT.esc(miss.join(', ')) + '</p>' : '<p class="dp-ok" aria-live="polite">필수 칸이 모두 찼어요.</p>') +
      parts.join('') + (left.length ? '<section class="dp-sec dp-left"><h4>자리 안 정한 사진</h4>' + left.map(function(p){ return '<p class="dp-pic">사진 · ' + NDT.esc(p) + '</p>'; }).join('') + '</section>' : '');
  }
  function text(){
    var ph = photos(), n = 0, L = ['[상세페이지 원고] ' + (S.name.trim() || '(상품명 확인 필요)')];
    S.order.forEach(function(k){
      if (!on(k)) return; var s = sec(k), b = body(k); n++;
      L.push('', '■ ' + n + '. ' + s[1]); L.push(b ? b.text : (s[3] ? '(확인 필요)' : '(비어 있음)'));
      (ph[k] || []).forEach(function(p){ L.push('[사진] ' + p); });
    });
    var left = ph._.concat(S.order.filter(function(k){ return !on(k); }).reduce(function(a, k){ return a.concat(ph[k] || []); }, []));   // 화면과 같게: 끈 섹션의 사진도 여기로
    if (left.length){ L.push('', '■ 자리 안 정한 사진'); left.forEach(function(p){ L.push('[사진] ' + p); }); }
    var m = missing(); if (m.length) L.push('', '※ 확인 필요: ' + m.join(', '));
    return L.join('\n');
  }
  inputs.forEach(function(i){ i.addEventListener('input', function(){ S[i.dataset.k] = i.value; S.ex = 0; paint(); save(); }); });
  $('.dp-ord').addEventListener('change', function(e){ var c = e.target.closest('[data-on]'); if (!c) return; var k = c.dataset.on; S.off = S.off.filter(function(x){ return x !== k; }); if (!c.checked) S.off.push(k); S.ex = 0; paintOrder(); paint(); save(); });
  $('.dp-ord').addEventListener('click', function(e){
    var b = e.target.closest('[data-up],[data-dn]'); if (!b) return;
    var k = b.dataset.up || b.dataset.dn, i = S.order.indexOf(k), j = b.dataset.up ? i - 1 : i + 1; if (j < 0 || j >= S.order.length) return;
    S.order.splice(i, 1); S.order.splice(j, 0, k); S.ex = 0; paintOrder(); paint(); save();
    var again = root.querySelector('[' + (b.dataset.up ? 'data-up' : 'data-dn') + '="' + k + '"]'); if (again && !again.disabled) again.focus();
    NDT.say(sec(k)[1] + ' ' + (j + 1) + '번째로 옮겼어요');
  });
  $('.dp-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.dp-fbw') }); });
  $('.dp-print').addEventListener('click', function(){ NDT.print($('.dp-doc'), '상세페이지 원고 ' + (S.name.trim() || ''), { heading: false }); });
  $('.dp-new').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 새로', function(){ var keep = S.ex ? null : { order: S.order, off: S.off }; S = blank(); if (keep){ S.order = keep.order; S.off = keep.off; } fill(); paintOrder(); paint(); save(); $('[data-k="name"]').focus(); }); });
  $('.dp-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); fill(); paintOrder(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paintOrder(); paint(); });
  fill(); paintOrder(); paint(); save();
});
