/* 디자인 요청서 — 실제로 쓰는 최소 기능판
   요청하는 사람이 칸(작업 종류·목적·쓰일 곳·크기·들어갈 글·꼭 넣을 것·피할 것·참고 그림·1차 시안일·마감·파일 형식)을 채우면
   옆에 디자이너에게 보낼 요청서 한 장 미리 보기 · 필수 칸이 비면 「확인 필요」 + 맨 위 확인할 것 목록
   크기 → 비율(가로:세로)·방향 · 들어갈 글 글자 수·줄 수 · 마감까지 남은 날 · 1차 시안일이 마감보다 늦으면 알림
   글로 복사 · 인쇄 · 새 요청서(두 번 눌러 확인) · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('design-request', function(root, NDT){
  var store = NDT.store('design-request');
  var KIND = ['배너·웹 그림', '상세페이지', 'SNS 카드·게시물', '영상 썸네일', '인쇄물(전단·포스터·현수막)', '포장·라벨', '발표 자료', '기타'];
  var UNIT = ['px', 'mm', 'cm'];
  // [키, 이름, 종류, 필수, 안내 글, 최대 글자]
  var F = [
    ['who', '요청한 사람', 'text', 1, '예: 마케팅팀 이대리', 40],
    ['rd', '요청일', 'date', 0, '', 10],
    ['to', '받는 사람', 'text', 0, '예: 디자인팀 · 외부 디자이너', 40],
    ['kind', '작업 종류', 'select', 1, '', 20],
    ['goal', '목적 — 누가 보고 무엇을 하게', 'area', 1, '예: 설 선물을 찾는 30~40대가 보고 세트 상세페이지로 들어오게', 300],
    ['where', '쓰일 곳', 'text', 1, '예: 스마트스토어 대표 그림 · 인스타그램', 80],
    ['size', '크기(가로 × 세로)', 'size', 1, '', 10],
    ['qty', '종류·수량', 'text', 0, '예: 2종(A·B안) · 각 1장', 60],
    ['copy', '들어갈 글(그대로 넣을 문구)', 'area', 1, '예: 설 선물 미리 준비하세요\n최대 20% 할인 · 1월 20일까지', 600],
    ['must', '꼭 넣을 것', 'area', 0, '예: 로고, 할인 기간, QR 코드(첨부)', 300],
    ['avoid', '피할 것', 'area', 0, '예: 빨간 바탕, 사람 얼굴 사진', 300],
    ['ref', '참고 그림(줄마다 링크·파일 이름 하나)', 'area', 0, '예: 작년 설 배너.png\nhttps://… (경쟁사 상세페이지)', 600],
    ['first', '1차 시안 받을 날', 'date', 0, '', 10],
    ['due', '최종 마감', 'date', 1, '', 10],
    ['fmt', '받을 파일 형식', 'text', 0, '예: PNG · 인쇄용 PDF · 원본(AI·PSD)', 60]
  ];
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  function blank(keep){ var o = { sw: '', sh: '', unit: 'px' }; F.forEach(function(f){ o[f[0]] = ''; }); o.rd = today(); if (keep){ o.who = keep.who || ''; o.to = keep.to || ''; } return o; }
  function sample(){
    var o = blank();
    o.who = '(예시) 마케팅팀 이대리'; o.to = '(예시) 디자인팀'; o.kind = '배너·웹 그림';
    o.goal = '설 선물을 찾는 30~40대가 보고 「김부각 선물 세트」 상세페이지로 들어오게. 고급스럽지만 무겁지 않게.';
    o.where = '스마트스토어 대표 그림 · 인스타그램 게시물'; o.sw = '1000'; o.sh = '1000'; o.unit = 'px'; o.qty = '2종(A·B안) · 각 1장';
    o.copy = '설 선물, 바삭하게 준비하세요\n(예시) 김부각 선물 세트 최대 20% 할인'; o.must = '회사 로고, 할인 기간(직접 확인 후 기입)'; o.avoid = '사람 얼굴 사진, 너무 붉은 바탕';
    o.ref = '작년 설 배너.png\n(예시) 경쟁사 선물 세트 상세페이지 링크'; o.first = NDT.addDays(today(), 5); o.due = NDT.addDays(today(), 10); o.fmt = 'PNG(웹용) · 원본 파일';
    o.ex = 1; return o;
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || typeof s.who !== 'string') return sample();
    var o = blank();
    F.forEach(function(f){ if (f[2] === 'size') return; var v = String(s[f[0]] == null ? '' : s[f[0]]).slice(0, f[5]); o[f[0]] = f[2] === 'date' ? (okDate(v) ? v : '') : f[2] === 'select' ? (KIND.indexOf(v) >= 0 ? v : '') : v; });
    o.sw = String(s.sw == null ? '' : s.sw).slice(0, 8); o.sh = String(s.sh == null ? '' : s.sh).slice(0, 8); o.unit = UNIT.indexOf(s.unit) >= 0 ? s.unit : 'px'; o.ex = s.ex ? 1 : 0;
    return o;
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.dq-note').textContent = saveOk ? '쓴 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 복사·인쇄해 두세요.'; }
  function n(v){ var t = Number(String(v == null ? '' : v).replace(/,/g, '').trim()); return isFinite(t) && t > 0 ? t : NaN; }
  function gcd(a, b){ return b ? gcd(b, a % b) : a; }
  function sizeInfo(){
    var w = n(S.sw), h = n(S.sh); if (!isFinite(w) || !isFinite(h)) return null;
    var dir = Math.abs(w - h) < 1e-9 ? '정사각' : w > h ? '가로형' : '세로형', rat;
    if (w === Math.round(w) && h === Math.round(h)){ var g = gcd(w, h); rat = (w / g) + ' : ' + (h / g); if (w / g > 50 || h / g > 50) rat = (Math.round(w / h * 100) / 100) + ' : 1'; }
    else rat = (Math.round(w / h * 100) / 100) + ' : 1';
    return { w: w, h: h, dir: dir, rat: rat };
  }
  function missing(){ return F.filter(function(f){ if (!f[3]) return false; if (f[2] === 'size') return !sizeInfo(); return !String(S[f[0]]).trim(); }).map(function(f){ return f[1].replace(/ —.*$/, '').replace(/\(.*\)$/, ''); }); }
  function dleft(k){ if (!S[k]) return ''; var d = NDT.diffDays(today(), S[k]); return d < 0 ? '날짜 지남(' + (-d) + '일 전)' : d === 0 ? '오늘' : d + '일 남음'; }
  function issues(){
    var w = [];
    if (S.first && S.due && S.first > S.due) w.push('1차 시안 날이 최종 마감보다 늦어요.');
    if (S.first && S.due && S.first <= S.due && NDT.diffDays(S.first, S.due) < 2) w.push('1차 시안에서 마감까지 ' + NDT.diffDays(S.first, S.due) + '일뿐이라 고칠 시간이 짧아요.');
    if (S.due && NDT.diffDays(today(), S.due) < 0) w.push('최종 마감 날짜가 지났어요.');
    return w;
  }
  function copyInfo(){ var t = S.copy.replace(/\s+$/, ''); if (!t.trim()) return null; return { chars: Array.from(t.replace(/\n/g, '')).length, noSp: Array.from(t.replace(/\s/g, '')).length, lines: t.split('\n').filter(function(l){ return l.trim(); }).length }; }
  function refs(){ return S.ref.split('\n').map(function(l){ return l.trim(); }).filter(Boolean); }
  function no(){ var d = (S.rd || today()).replace(/-/g, '').slice(2); var k = S.kind ? S.kind.replace(/[·(].*$/, '') : ''; return d + (k ? '-' + k : ''); }
  function val(f){
    var k = f[0];
    if (k === 'size'){ var z = sizeInfo(); return z ? S.sw + ' × ' + S.sh + ' ' + S.unit + ' (' + z.dir + ' · ' + z.rat + ')' : null; }
    var v = String(S[k]).trim(); if (!v) return null;
    if (k === 'first' || k === 'due') return (v.slice(0, 4) !== today().slice(0, 4) ? v.slice(0, 4) + '년 ' : '') + NDT.dateKo(v, true) + ' · ' + dleft(k);
    if (k === 'rd') return NDT.dateKo(v);
    return v;
  }

  function fieldHtml(f){
    var k = f[0], id = 'dq-' + k + '-' + NDT.uid(), req = f[3] ? ' <em class="dq-req">필수</em>' : '', inp;
    if (f[2] === 'area') inp = '<textarea class="ndt-in" id="' + id + '" data-k="' + k + '" rows="3" maxlength="' + f[5] + '" placeholder="' + NDT.esc(f[4]) + '"></textarea>';
    else if (f[2] === 'date') inp = '<input class="ndt-in" type="date" id="' + id + '" data-k="' + k + '">';
    else if (f[2] === 'select') inp = '<select class="ndt-in" id="' + id + '" data-k="' + k + '"><option value="">골라 주세요</option>' + KIND.map(function(x){ return '<option>' + x + '</option>'; }).join('') + '</select>';
    else if (f[2] === 'size') inp = '<span class="dq-pair"><input class="ndt-in" id="' + id + '" data-k="sw" inputmode="decimal" placeholder="가로" aria-label="가로"><span class="dq-x">×</span><input class="ndt-in" data-k="sh" inputmode="decimal" placeholder="세로" aria-label="세로"><select class="ndt-in dq-unit" data-k="unit" aria-label="단위">' + UNIT.map(function(u){ return '<option>' + u + '</option>'; }).join('') + '</select></span>';
    else inp = '<input class="ndt-in" id="' + id + '" data-k="' + k + '" maxlength="' + f[5] + '" placeholder="' + NDT.esc(f[4]) + '">';
    return '<label class="dq-f' + (f[2] === 'area' || k === 'where' || k === 'size' ? ' dq-full' : '') + '" for="' + id + '"><span class="ndt-k">' + f[1] + req + '</span>' + inp + (k === 'copy' ? '<small class="dq-cc ndt-muted"></small>' : '') + '</label>';
  }
  root.innerHTML =
    '<div class="dq-wrap">' +
      '<div class="dq-form ndt-noprint">' + F.map(fieldHtml).join('') + '</div>' +
      '<article class="dq-doc" aria-label="디자인 요청서 미리 보기"></article>' +
    '</div>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri dq-copy">글로 복사</button><button type="button" class="ndt-btn dq-print">인쇄</button><button type="button" class="ndt-btn dq-new">새 요청서</button><button type="button" class="ndt-btn ghost dq-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted dq-note ndt-noprint"></p><div class="dq-fbw ndt-noprint"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var inputs = Array.prototype.slice.call(root.querySelectorAll('[data-k]'));
  function fill(){ inputs.forEach(function(i){ i.value = S[i.dataset.k] == null ? '' : S[i.dataset.k]; }); }
  function paint(){
    var miss = missing(), iss = issues(), ci = copyInfo(), rf = refs(), d = $('.dq-doc');
    inputs.forEach(function(i){ var k = i.dataset.k, f = F.filter(function(x){ return x[0] === k || (x[0] === 'size' && (k === 'sw' || k === 'sh')); })[0]; i.classList.toggle('dq-empty', !!(f && f[3] && (f[0] === 'size' ? !sizeInfo() && !String(S[k]).trim() : !String(S[k]).trim()))); });
    $('.dq-cc').textContent = ci ? '글자 ' + ci.chars + '자(띄어쓰기 빼면 ' + ci.noSp + '자) · ' + ci.lines + '줄' : '';
    var rows = F.filter(function(f){ return ['rd', 'who', 'to'].indexOf(f[0]) < 0; }).map(function(f){
      var v = val(f), late = (f[0] === 'due' || f[0] === 'first') && S[f[0]] && NDT.diffDays(today(), S[f[0]]) < 0, body;
      if (v == null) body = f[3] ? '<span class="dq-need">확인 필요</span>' : '<span class="dq-dim">—</span>';
      else if (f[0] === 'ref') body = '<ol class="dq-refs">' + rf.map(function(r){ return '<li>' + NDT.esc(r) + '</li>'; }).join('') + '</ol>';
      else if (f[0] === 'copy') body = '<div class="dq-copytext">' + NDT.esc(v).replace(/\n/g, '<br>') + '</div><small>' + ci.chars + '자 · ' + ci.lines + '줄</small>';
      else body = NDT.esc(v).replace(/\n/g, '<br>');
      return '<tr><th>' + NDT.esc(f[1].replace(/ —.*$/, '').replace(/\(줄마다.*\)$/, '')) + '</th><td' + (late ? ' class="dq-late"' : '') + '>' + body + '</td></tr>';
    }).join('');
    d.innerHTML =
      '<header class="dq-dh"><h3>디자인 요청서</h3><p>요청 번호 ' + NDT.esc(no()) + '</p></header>' +
      '<p class="dq-meta">받는 사람 <b>' + NDT.esc(S.to.trim() || '—') + '</b> · 요청한 사람 <b>' + NDT.esc(S.who.trim() || '—') + '</b> · 요청일 <b>' + (S.rd ? NDT.dateKo(S.rd) : '—') + '</b></p>' +
      (miss.length ? '<p class="dq-miss" aria-live="polite">확인할 것 ' + miss.length + '개 — ' + NDT.esc(miss.join(', ')) + '</p>' : '<p class="dq-ok" aria-live="polite">필수 칸이 모두 찼어요.</p>') +
      iss.map(function(w){ return '<p class="dq-miss">일정 확인 — ' + NDT.esc(w) + '</p>'; }).join('') +
      '<table class="dq-t"><tbody>' + rows + '</tbody></table>';
  }
  function text(){
    var L = ['[디자인 요청서] ' + no(), '받는 사람: ' + (S.to.trim() || '-') + ' / 요청한 사람: ' + (S.who.trim() || '-') + ' / 요청일: ' + (S.rd ? NDT.dateKo(S.rd) : '-')];
    F.forEach(function(f){
      if (['rd', 'who', 'to'].indexOf(f[0]) >= 0) return;
      var v = val(f), name = f[1].replace(/ —.*$/, '').replace(/\(줄마다.*\)$/, '');
      if (v != null && (f[0] === 'copy' || f[0] === 'ref')){ L.push('- ' + name + ':'); v.split('\n').forEach(function(l){ if (l.trim()) L.push('    ' + l.trim()); }); }
      else L.push('- ' + name + ': ' + (v == null ? (f[3] ? '(확인 필요)' : '-') : v.replace(/\n+/g, ' / ')));
    });
    var m = missing(); if (m.length) L.push('', '※ 확인 필요: ' + m.join(', '));
    issues().forEach(function(w){ L.push('※ 일정 확인: ' + w); });
    return L.join('\n');
  }
  inputs.forEach(function(i){
    i.addEventListener(i.tagName === 'SELECT' || i.type === 'date' ? 'change' : 'input', function(){
      var k = i.dataset.k, v = i.value;
      if (i.type === 'date' && v && !okDate(v)) return;
      S[k] = v; S.ex = 0; paint(); save();
    });
  });
  $('.dq-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.dq-fbw') }); });
  $('.dq-print').addEventListener('click', function(){ NDT.print($('.dq-doc'), '디자인 요청서 ' + no(), { heading: false }); });
  $('.dq-new').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 새로', function(){ S = blank(S.ex ? null : S); fill(); paint(); save(); root.querySelector('[data-k="kind"]').focus(); }); });
  $('.dq-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); fill(); paint(); save(); }); });
  store.onChange(function(){ S = load(); fill(); paint(); });
  fill(); paint(); save();
});
