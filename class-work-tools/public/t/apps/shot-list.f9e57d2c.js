/* 촬영 컷 목록표 — 실제로 쓰는 최소 기능판
   촬영 정보(상품·촬영일·장소) · 컷 종류 버튼(정면·연출·조리 과정·누끼 등)으로 빠르게 더하기 또는 직접 적기
   컷마다 쓰일 곳(대표 그림·상세페이지·SNS·광고·인쇄물) · 방향(가로·세로·정사각) · 소품·메모 · 꼭 찍을 컷
   촬영 날: 「찍음」·「다시」 표시 · 남은 컷·꼭 찍을 컷 남은 수 · 쓰일 곳 거르기 · 쓰일 곳별 컷 수 · 순서 옮기기
   체크리스트 글 복사 · 인쇄 · 엑셀(CSV) · 지우기 두 번 확인 · 내 브라우저 저장 · 예시로 되돌리기 */
NDT.register('shot-list', function(root, NDT){
  var store = NDT.store('shot-list');
  var MAXC = 120;
  var KIND = ['정면', '측면·45도', '윗면', '단면·속', '구성품 펼침', '연출(상차림)', '조리 과정', '씨즐(김·윤기)', '사용 장면(손)', '누끼(배경 없음)', '크기 비교', '포장 뒷면'];
  var USE = [['main', '대표 그림'], ['detail', '상세페이지'], ['sns', 'SNS'], ['ad', '광고'], ['print', '인쇄물']];
  var DIR = ['가로', '세로', '정사각'];
  var ST = [['todo', '찍을 것'], ['done', '찍음'], ['redo', '다시']];
  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function useName(k){ return (USE.filter(function(u){ return u[0] === k; })[0] || ['', ''])[1]; }
  function today(){ return NDT.dayKey(NDT.now()); }
  function okDate(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return false; var d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]; }
  function cut(name, kind, use, dir, memo, must, s){ return { id: NDT.uid(), name: name, kind: kind, use: use, dir: dir, memo: memo, must: must ? 1 : 0, s: s || 'todo' }; }
  function sample(){
    return { prod: '(예시) 고기 듬뿍 손만두 1kg', date: NDT.addDays(today(), 3), place: '(예시) 회사 3층 회의실', filt: '', ex: 1, cuts: [
      cut('포장 앞면 정면', '정면', ['main', 'detail'], '정사각', '흰 바탕, 그림자 약하게', 1),
      cut('포장 누끼', '누끼(배경 없음)', ['main', 'ad'], '정사각', '배경 지우기 쉽게 단색 바탕', 1),
      cut('구운 만두 접시 위에서', '연출(상차림)', ['detail', 'sns'], '세로', '나무 도마·간장 종지', 1),
      cut('만두 반 가른 단면', '단면·속', ['detail'], '가로', '고기소 보이게 가까이', 1),
      cut('에어프라이어에 넣는 손', '사용 장면(손)', ['detail', 'sns'], '세로', '손톱 정리·장갑 없이', 0),
      cut('김 나는 찐만두', '씨즐(김·윤기)', ['sns', 'ad'], '세로', '김은 찍기 직전에', 0),
      cut('한 봉지 30개 펼침', '구성품 펼침', ['detail'], '가로', '', 0),
      cut('포장 뒷면 표시사항', '포장 뒷면', ['detail'], '세로', '글자 읽히게 정면으로', 1)
    ] };
  }
  function load(){
    var s = store.get(null);
    if (!s || typeof s !== 'object' || !Array.isArray(s.cuts)) return sample();
    return { prod: clean(s.prod, 40), date: okDate(s.date) ? s.date : '', place: clean(s.place, 40), filt: /^(main|detail|sns|ad|print|left|must)?$/.test(s.filt || '') ? (s.filt || '') : '', ex: s.ex ? 1 : 0,
      cuts: s.cuts.filter(function(x){ return x && clean(x.name, 40); }).slice(0, MAXC).map(function(x){
        return { id: /^[a-z0-9]{4,24}$/.test(String(x.id)) ? String(x.id) : NDT.uid(), name: clean(x.name, 40), kind: clean(x.kind, 20), use: (Array.isArray(x.use) ? x.use : []).filter(function(u){ return useName(u); }), dir: DIR.indexOf(x.dir) >= 0 ? x.dir : '가로', memo: clean(x.memo, 80), must: x.must ? 1 : 0, s: ST.some(function(t){ return t[0] === x.s; }) ? x.s : 'todo' };
      }) };
  }
  var S = load(), saveOk = true;
  function save(){ saveOk = store.set(S); $('.sl-note').textContent = saveOk ? '적은 내용은 이 브라우저에만 저장돼요. 인터넷으로 보내지 않아요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창 등). 창을 닫기 전에 엑셀(CSV)로 저장해 두세요.'; }

  var uidN = NDT.uid();
  root.innerHTML =
    '<div class="sl-info"><label class="sl-f sl-prod"><span class="ndt-k">상품·촬영 이름</span><input class="ndt-in" data-i="prod" maxlength="40" placeholder="예: 봄 신상 3종"></label><label class="sl-f"><span class="ndt-k">촬영일</span><input class="ndt-in" type="date" data-i="date"></label><label class="sl-f"><span class="ndt-k">장소</span><input class="ndt-in" data-i="place" maxlength="40" placeholder="예: 스튜디오"></label></div>' +
    '<div class="sl-add ndt-noprint">' +
      '<p class="ndt-k">컷 종류 눌러 바로 더하기</p><div class="sl-kinds">' + KIND.map(function(k){ return '<button type="button" class="ndt-btn sm sl-kind" data-kind="' + k + '">+ ' + k + '</button>'; }).join('') + '</div>' +
      '<div class="sl-form">' +
        '<label class="sl-f sl-fn"><span class="ndt-k">컷 이름</span><input class="ndt-in sl-name" maxlength="40" placeholder="예: 만두 반 가른 단면"></label>' +
        '<label class="sl-f"><span class="ndt-k">종류</span><select class="ndt-in sl-k"><option value="">직접</option>' + KIND.map(function(k){ return '<option>' + k + '</option>'; }).join('') + '</select></label>' +
        '<label class="sl-f"><span class="ndt-k">방향</span><select class="ndt-in sl-dir">' + DIR.map(function(d){ return '<option>' + d + '</option>'; }).join('') + '</select></label>' +
        '<label class="sl-f sl-fm"><span class="ndt-k">소품·메모</span><input class="ndt-in sl-memo" maxlength="80" placeholder="예: 나무 도마, 김은 찍기 직전에"></label>' +
        '<fieldset class="sl-uses"><legend class="ndt-k">쓰일 곳</legend>' + USE.map(function(u){ return '<label class="sl-ck"><input type="checkbox" value="' + u[0] + '"> ' + u[1] + '</label>'; }).join('') + '<label class="sl-ck sl-must"><input type="checkbox" class="sl-mustck"> 꼭 찍을 컷</label></fieldset>' +
        '<button type="button" class="ndt-btn pri sl-go">컷 더하기</button>' +
      '</div><p class="sl-msg" aria-live="polite"></p>' +
    '</div>' +
    '<div class="sl-prog" aria-live="polite"></div>' +
    '<div class="sl-filt ndt-noprint" role="group" aria-label="거르기"></div>' +
    '<ol class="sl-list"></ol>' +
    '<p class="sl-sum"></p>' +
    '<div class="ndt-row ndt-noprint"><button type="button" class="ndt-btn pri sl-copy">체크리스트 복사</button><button type="button" class="ndt-btn sl-print">인쇄</button><button type="button" class="ndt-btn sl-csv">엑셀(CSV)</button><button type="button" class="ndt-btn ghost sl-reset">표시 모두 풀기</button><button type="button" class="ndt-btn ghost sl-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted sl-note"></p><div class="sl-fbw"></div>';
  var $ = function(c){ return root.querySelector(c); };

  function stats(){ var c = { all: S.cuts.length, done: 0, redo: 0, todo: 0, mustLeft: 0 }; S.cuts.forEach(function(x){ c[x.s]++; if (x.must && x.s !== 'done') c.mustLeft++; }); return c; }
  function shown(){ return S.cuts.filter(function(x){ return !S.filt ? true : S.filt === 'left' ? x.s !== 'done' : S.filt === 'must' ? x.must : x.use.indexOf(S.filt) >= 0; }); }
  function paint(){
    ['prod', 'date', 'place'].forEach(function(k){ var i = $('[data-i="' + k + '"]'); if (document.activeElement !== i) i.value = S[k]; });
    var c = stats(), pct = c.all ? Math.round(c.done / c.all * 100) : 0;
    $('.sl-prog').innerHTML = '<div class="sl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + c.all + '" aria-valuenow="' + c.done + '" aria-label="찍은 컷"><span style="width:' + pct + '%"></span></div>' +
      '<p>찍음 <b>' + c.done + '</b> / ' + c.all + '컷 (' + pct + '%) · 남은 컷 <b>' + (c.all - c.done) + '</b>' + (c.mustLeft ? ' · <b class="sl-r">꼭 찍을 컷 ' + c.mustLeft + '개 남음</b>' : c.all ? ' · 꼭 찍을 컷 다 찍음' : '') + (c.redo ? ' · 다시 찍을 것 <b class="sl-r">' + c.redo + '</b>' : '') + '</p>';
    var F = [['', '전체'], ['left', '남은 컷'], ['must', '꼭 찍을 컷']].concat(USE);
    $('.sl-filt').innerHTML = F.map(function(f){ var on = S.filt === f[0]; return '<button type="button" class="ndt-btn sm' + (on ? ' pri' : '') + '" data-f="' + f[0] + '" aria-pressed="' + on + '">' + f[1] + '</button>'; }).join('');
    var L = shown();
    $('.sl-list').innerHTML = L.length ? L.map(function(x){
      var i = S.cuts.indexOf(x);
      return '<li class="sl-it sl-s-' + x.s + '">' +
        '<button type="button" class="sl-check" data-done="' + x.id + '" aria-pressed="' + (x.s === 'done') + '" aria-label="' + NDT.esc(x.name) + ' 찍음 표시">' + (x.s === 'done' ? '✓' : '') + '</button>' +
        '<div class="sl-main"><p class="sl-nm"><span class="sl-no">' + (i + 1) + '</span><b>' + NDT.esc(x.name) + '</b>' + (x.must ? '<em class="sl-mustb">꼭</em>' : '') + (x.s === 'redo' ? '<em class="sl-redob">다시</em>' : '') + '</p>' +
          '<p class="sl-meta">' + (x.kind ? NDT.esc(x.kind) + ' · ' : '') + x.dir + (x.use.length ? ' · ' + x.use.map(useName).join('·') : ' · <span class="sl-r">쓰일 곳 확인 필요</span>') + (x.memo ? '<br>' + NDT.esc(x.memo) : '') + '</p></div>' +
        '<div class="sl-acts ndt-noprint"><button type="button" class="ndt-btn sm' + (x.s === 'redo' ? ' acc' : '') + '" data-redo="' + x.id + '">다시</button><button type="button" class="ndt-btn sm ghost" data-up="' + x.id + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="위로">↑</button><button type="button" class="ndt-btn sm ghost" data-dn="' + x.id + '"' + (i === S.cuts.length - 1 ? ' disabled' : '') + ' aria-label="아래로">↓</button><button type="button" class="ndt-btn sm ghost sl-del" data-del="' + x.id + '" aria-label="' + NDT.esc(x.name) + ' 지우기">✕</button></div></li>';
    }).join('') : '<li class="sl-empty">' + (S.cuts.length ? '이 거르기에 맞는 컷이 없어요.' : '컷을 더해 보세요.') + '</li>';
    var by = USE.map(function(u){ var n = S.cuts.filter(function(x){ return x.use.indexOf(u[0]) >= 0; }); if (!n.length) return ''; var d = {}; n.forEach(function(x){ d[x.dir] = (d[x.dir] || 0) + 1; }); return u[1] + ' ' + n.length + '컷(' + DIR.filter(function(k){ return d[k]; }).map(function(k){ return k + ' ' + d[k]; }).join('·') + ')'; }).filter(Boolean);
    $('.sl-sum').textContent = by.length ? '쓰일 곳별 — ' + by.join(' · ') : '';
  }
  function title(){ return S.prod || '촬영 컷 목록'; }
  function text(){
    var c = stats(), L = ['[촬영 컷 목록] ' + title() + (S.date ? ' · ' + NDT.dateKo(S.date) : '') + (S.place ? ' · ' + S.place : ''), '찍음 ' + c.done + '/' + c.all + ' · 꼭 찍을 컷 남음 ' + c.mustLeft, ''];
    S.cuts.forEach(function(x, i){ L.push((x.s === 'done' ? '☑ ' : '☐ ') + (i + 1) + '. ' + x.name + (x.must ? ' [꼭]' : '') + (x.s === 'redo' ? ' [다시]' : '') + ' — ' + (x.kind ? x.kind + ' · ' : '') + x.dir + ' · ' + (x.use.length ? x.use.map(useName).join('·') : '쓰일 곳 확인 필요') + (x.memo ? ' · ' + x.memo : '')); });
    return L.join('\n');
  }
  function msg(t){ $('.sl-msg').textContent = t; }
  function addCut(name, kind){
    if (S.cuts.length >= MAXC){ msg('컷은 ' + MAXC + '개까지예요.'); return; }
    var uses = Array.prototype.slice.call(root.querySelectorAll('.sl-uses input[value]:checked')).map(function(i){ return i.value; });
    S.cuts.push(cut(clean(name, 40), clean(kind, 20), uses, $('.sl-dir').value, clean($('.sl-memo').value, 80), $('.sl-mustck').checked));
    S.ex = 0; paint(); save(); msg('「' + clean(name, 40) + '」 컷을 더했어요 · 지금 ' + S.cuts.length + '컷');
  }

  ['prod', 'date', 'place'].forEach(function(k){ var i = $('[data-i="' + k + '"]'); i.addEventListener(k === 'date' ? 'change' : 'input', function(){ var v = i.value; if (k === 'date' && v && !okDate(v)) return; S[k] = k === 'date' ? v : clean(v, 40); S.ex = 0; save(); }); });
  root.querySelector('.sl-kinds').addEventListener('click', function(e){ var b = e.target.closest('[data-kind]'); if (!b) return; var nm = clean($('.sl-name').value, 40) || b.dataset.kind; addCut(nm, b.dataset.kind); $('.sl-name').value = ''; $('.sl-memo').value = ''; });
  $('.sl-go').addEventListener('click', function(){ var nm = clean($('.sl-name').value, 40) || $('.sl-k').value; if (!nm){ msg('컷 이름을 적거나 종류를 골라 주세요.'); $('.sl-name').focus(); return; } addCut(nm, $('.sl-k').value); $('.sl-name').value = ''; $('.sl-memo').value = ''; $('.sl-name').focus(); });
  $('.sl-name').addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.isComposing){ e.preventDefault(); $('.sl-go').click(); } });
  $('.sl-filt').addEventListener('click', function(e){ var b = e.target.closest('[data-f]'); if (!b) return; S.filt = b.dataset.f; paint(); save(); });
  $('.sl-list').addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    function get(id){ return S.cuts.filter(function(x){ return x.id === id; })[0]; }
    if (b.dataset.done){ var x = get(b.dataset.done); x.s = x.s === 'done' ? 'todo' : 'done'; S.ex = 0; paint(); save(); NDT.say(x.name + (x.s === 'done' ? ' 찍음' : ' 찍을 것으로')); var f = root.querySelector('[data-done="' + x.id + '"]'); if (f) f.focus(); return; }
    if (b.dataset.redo){ var y = get(b.dataset.redo); y.s = y.s === 'redo' ? 'todo' : 'redo'; S.ex = 0; paint(); save(); return; }
    if (b.dataset.up || b.dataset.dn){ var id = b.dataset.up || b.dataset.dn, z = get(id), i = S.cuts.indexOf(z), j = b.dataset.up ? i - 1 : i + 1; if (j < 0 || j >= S.cuts.length) return; S.cuts.splice(i, 1); S.cuts.splice(j, 0, z); S.ex = 0; paint(); save(); var g = root.querySelector('[' + (b.dataset.up ? 'data-up' : 'data-dn') + '="' + id + '"]'); if (g && !g.disabled) g.focus(); return; }
    if (b.dataset.del){ NDT.confirm2(b, '지우기', function(){ S.cuts = S.cuts.filter(function(x){ return x.id !== b.dataset.del; }); paint(); save(); }); }
  });
  $('.sl-copy').addEventListener('click', function(){ NDT.copy(text(), { btn: this, fallbackParent: $('.sl-fbw') }); });
  $('.sl-print').addEventListener('click', function(){ var keep = S.filt; S.filt = ''; paint(); NDT.print($('.sl-print').closest('[data-app]'), title() + ' 촬영 컷 목록'); S.filt = keep; paint(); });
  $('.sl-csv').addEventListener('click', function(){
    var R = [['번호', '컷 이름', '종류', '방향', '쓰일 곳', '꼭 찍을 컷', '상태', '소품·메모']];
    S.cuts.forEach(function(x, i){ R.push([i + 1, x.name, x.kind, x.dir, x.use.map(useName).join('·'), x.must ? '꼭' : '', (ST.filter(function(t){ return t[0] === x.s; })[0] || ['', ''])[1], x.memo]); });
    NDT.csv(title().replace(/[\\\/:*?"<>|]/g, '_') + '-촬영컷.csv', R, { text: [1, 7] });
  });
  $('.sl-reset').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 풀기', function(){ S.cuts.forEach(function(x){ x.s = 'todo'; }); paint(); save(); }); });
  $('.sl-sample').addEventListener('click', function(){ NDT.confirm2(this, '한 번 더 누르면 예시로', function(){ S = sample(); store.clear(); msg(''); paint(); save(); }); });
  store.onChange(function(){ S = load(); paint(); });
  paint(); save();
});
