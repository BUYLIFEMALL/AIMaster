/* 상담 기록 카드 — 실제로 쓰는 최소 기능판
   상담 넣기(고객 이름·연락처·날짜·경로 전화/방문/메일/메신저·내용·결과·다음 약속 날짜·다음 할 일) → 카드 목록(최근 순)
   맨 위 「오늘·지난 연락 약속」(지난 것 빨강 · 오늘 노랑 · 「완료」 체크) · 고객별 이력(같은 이름+연락처) · 찾기(이름·연락처·내용 낱말)
   「약속 남은 것」만 보기 · 고치기·지우기(두 번) · 엑셀(CSV) 내보내기(연락처는 글자 칸) · 처음엔 (예시) 기록 · 예시만 지우기 · 예시로 되돌리기
   고객 이름·연락처는 이 브라우저에만 저장 */
NDT.register('consult-log', function(root, NDT){
  var store = NDT.store('consult-log');
  var MAXN = 3000, MAXB = 1000, IDRX = /^[a-z0-9]{4,24}$/, DRX = /^\d{4}-\d{2}-\d{2}$/;
  var CH = ['전화', '방문', '메일', '메신저'], RES = ['해결·안내 끝', '다시 연락', '견적·자료 보냄', '계약·구매', '보류'];
  // 예시: [며칠 전(음수=지난), 이름, 연락처, 경로, 내용, 결과, 다음 약속(오늘부터 며칠, null=없음), 다음 할 일, 완료] — 가상의 고객
  var SAMPLE = [
    [-9, '김민준', '010-0000-2101', '전화', '강의실 대관 문의 · 30명 규모, 평일 오후를 원하심', '견적·자료 보냄', -5, '견적 받으셨는지 확인 전화', true],
    [-6, '정하은', '010-0000-2105', '전화', '배송이 늦어 불만 · 사과드리고 운송장 번호 안내', '해결·안내 끝', -4, '물건 도착했는지 확인 문자', false],
    [-3, '박서윤', '010-0000-2103', '메신저', '환불 요청 · 상품 사진 받음, 담당 부서에 확인 중', '보류', 0, '환불 처리 결과 알려 드리기', false],
    [-2, '김민준', '010-0000-2101', '메일', '견적 확인하심 · 10% 할인이 되는지 물어보심', '다시 연락', -1, '할인 가능 여부 답하기', false],
    [-1, '이수아', '010-0000-2102', '방문', '제품 사용법 설명 요청 · 설명서 드리고 직접 보여 드림', '해결·안내 끝', null, '', false],
    [0, '최도현', '010-0000-2104', '전화', '다음 달 단체 교육(20명) 일정 문의 · 오전반 희망', '견적·자료 보냄', 3, '일정 확정됐는지 확인', false]
  ];

  function clean(s, n){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function normB(s){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAXB); }
  function digits(s){ return String(s || '').replace(/\D/g, ''); }
  function ckey(n, tel){ return String(n).replace(/\s+/g, '') + '|' + digits(tel); }
  function mk(o, ex){
    return { id: (typeof o.id === 'string' && IDRX.test(o.id)) ? o.id : NDT.uid(), n: clean(o.n, 30), tel: clean(o.tel, 20), d: DRX.test(o.d) ? o.d : NDT.dayKey(),
      ch: CH.indexOf(o.ch) >= 0 ? o.ch : '전화', b: normB(o.b), r: clean(o.r, 40), nd: DRX.test(o.nd) ? o.nd : '', todo: clean(o.todo, 80), done: !!o.done, c: Number(o.c) || NDT.now(), ex: !!ex };
  }
  function sample(){
    var t = NDT.dayKey(), base = NDT.now();
    return SAMPLE.map(function(x, i){ return mk({ d: NDT.addDays(t, x[0]), n: x[1], tel: x[2], ch: x[3], b: x[4], r: x[5], nd: x[6] == null ? '' : NDT.addDays(t, x[6]), todo: x[7], done: x[8], c: base + i }, true); });
  }
  function load(){
    var s = store.get(null), seen = {}, out = [];
    if (!s || !Array.isArray(s.items)) return sample();
    s.items.forEach(function(x){ if (!x || out.length >= MAXN) return; var it = mk(x, x.ex); if (!it.n || seen[it.id]) return; seen[it.id] = 1; out.push(it); });
    return out;
  }
  function save(){
    var ok = store.set({ items: items.map(function(x){ var o = { id: x.id, n: x.n, tel: x.tel, d: x.d, ch: x.ch, b: x.b, r: x.r, nd: x.nd, todo: x.todo, done: x.done, c: x.c }; if (x.ex) o.ex = true; return o; }) });
    el.warn.hidden = !!ok; return ok;
  }

  var items = load(), escArm = 0, query = '', onlyOpen = false, cust = '', editId = null, ch = '전화', sayT = 0, flashId = null;

  root.innerHTML =
    '<p class="cl-warn" role="alert" hidden>⚠ 이 브라우저에 저장하지 못했어요(저장이 막혔거나 꽉 찼어요) · 새로고침하면 넣은 기록이 사라질 수 있어요</p>' +
    '<div class="cl-main">' +
      '<section class="cl-prom" aria-label="오늘·지난 연락 약속"></section>' +
      '<button type="button" class="ndt-btn pri cl-tog" aria-expanded="false">+ 새 상담 기록</button>' +
      '<section class="cl-form" aria-label="상담 기록 넣기">' +
        '<p class="cl-fk">새 상담 기록</p>' +
        '<div class="cl-g2">' +
          '<label class="cl-l"><span>고객 이름</span><input class="ndt-in cl-fn" maxlength="30" placeholder="예: 김민준" autocomplete="off"></label>' +
          '<label class="cl-l"><span>연락처</span><input class="ndt-in cl-ftel" type="tel" maxlength="20" placeholder="예: 010-1234-5678" autocomplete="off"></label>' +
        '</div>' +
        '<p class="cl-known" hidden></p>' +
        '<div class="cl-g2 cl-g2w">' +
          '<label class="cl-l"><span>상담 날짜</span><input type="date" class="ndt-in cl-fd"></label>' +
          '<div class="cl-l"><span>경로</span><div class="cl-seg cl-fch" role="group" aria-label="상담 경로">' + CH.map(function(c){ return '<button type="button" data-ch="' + c + '">' + c + '</button>'; }).join('') + '</div></div>' +
        '</div>' +
        '<label class="cl-l"><span>상담 내용</span><textarea class="ndt-in cl-fb" rows="3" maxlength="' + MAXB + '" placeholder="예: 단체 교육 일정 문의 · 20명, 오전반 희망"></textarea></label>' +
        '<label class="cl-l"><span>결과</span><input class="ndt-in cl-fr" maxlength="40" placeholder="눌러 고르거나 직접 적기" autocomplete="off"></label>' +
        '<div class="cl-picks" role="group" aria-label="결과 고르기">' + RES.map(function(r){ return '<button type="button" class="cl-pick" data-r="' + r + '">' + r + '</button>'; }).join('') + '</div>' +
        '<div class="cl-g2">' +
          '<label class="cl-l"><span>다음 약속 날짜</span><input type="date" class="ndt-in cl-fnd"></label>' +
          '<label class="cl-l"><span>다음 할 일</span><input class="ndt-in cl-ftodo" maxlength="80" placeholder="예: 견적서 보내기" autocomplete="off"></label>' +
        '</div>' +
        '<div class="cl-quick" role="group" aria-label="다음 약속 빨리 고르기"><button type="button" data-q="1">내일</button><button type="button" data-q="3">3일 뒤</button><button type="button" data-q="7">1주 뒤</button><button type="button" data-q="">약속 없음</button></div>' +
        '<p class="cl-ferr" role="alert"></p>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn pri cl-save">기록 넣기</button><button type="button" class="ndt-btn cl-cancel">닫기</button></div>' +
      '</section>' +
      '<div class="cl-bar">' +
        '<input type="search" class="ndt-in cl-find" maxlength="40" placeholder="찾기 · 이름·연락처·내용 낱말" aria-label="상담 기록 찾기" autocomplete="off">' +
        '<div class="ndt-row cl-filt"><button type="button" class="cl-chip cl-all" aria-pressed="true">전체</button><button type="button" class="cl-chip cl-open" aria-pressed="false">약속 남은 것</button>' +
          '<button type="button" class="ndt-btn sm cl-csv">엑셀(CSV)로 내보내기</button></div>' +
      '</div>' +
      '<section class="cl-listw" aria-label="상담 기록 목록">' +
        '<div class="cl-cust" hidden></div>' +
        '<p class="cl-info" aria-live="polite"></p>' +
        '<p class="cl-exnote" hidden>들어 있는 기록은 <b>(예시)</b>예요. 내 상담을 넣고 <button type="button" class="cl-exdel">예시만 지우기</button></p>' +
        '<ul class="cl-list"></ul>' +
        '<div class="cl-none" hidden></div>' +
      '</section>' +
    '</div>' +
    '<div class="cl-tail">' +
      '<button type="button" class="ndt-btn sm ghost cl-sample">예시로 되돌리기</button>' +
      '<span class="cl-msg" role="status" aria-live="polite"></span>' +
      '<span class="ndt-muted cl-priv">🔒 고객 이름·연락처·상담 내용은 이 브라우저에만 저장돼요(어디에도 보내지 않아요) · 같이 쓰는 PC라면 내보낸 뒤 지워 주세요</span>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = {
    warn: $('.cl-warn'), prom: $('.cl-prom'), tog: $('.cl-tog'), form: $('.cl-form'), fk: $('.cl-fk'), fn: $('.cl-fn'), ftel: $('.cl-ftel'), known: $('.cl-known'), fd: $('.cl-fd'), fch: $('.cl-fch'),
    fb: $('.cl-fb'), fr: $('.cl-fr'), fnd: $('.cl-fnd'), ftodo: $('.cl-ftodo'), ferr: $('.cl-ferr'), save: $('.cl-save'), cancel: $('.cl-cancel'),
    find: $('.cl-find'), all: $('.cl-all'), open: $('.cl-open'), cust: $('.cl-cust'), info: $('.cl-info'), exnote: $('.cl-exnote'), list: $('.cl-list'), none: $('.cl-none'), msg: $('.cl-msg')
  };

  function say(t, ms){ el.msg.textContent = t; clearTimeout(sayT); sayT = setTimeout(function(){ el.msg.textContent = ''; }, ms || 5000); }
  function focusQuiet(n){ if (!n) return; try { n.focus({ preventScroll: true }); } catch(e){ n.focus(); } }
  function byId(id){ for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function keyOf(x){ return ckey(x.n, x.tel); }
  function sorted(a){ return a.slice().sort(function(x, y){ return x.d < y.d ? 1 : x.d > y.d ? -1 : y.c - x.c; }); }
  function custCount(k){ return items.filter(function(x){ return keyOf(x) === k; }).length; }
  function telHtml(tel){ var d = digits(tel); return d.length >= 8 ? '<a href="tel:' + d + '">' + NDT.esc(tel) + '</a>' : NDT.esc(tel); }
  function promState(x, today){ if (!x.nd || x.done) return ''; var n = NDT.diffDays(today, x.nd); return n < 0 ? 'late' : n === 0 ? 'today' : 'soon'; }
  function promText(x, today){ var n = NDT.diffDays(today, x.nd); return NDT.dateKo(x.nd) + ' · ' + (n < 0 ? (-n) + '일 지남' : n === 0 ? '오늘' : n + '일 뒤'); }

  // ── 찾기: 띄어쓰기 무시, 낱말 여러 개면 모두 들어 있는 기록만 · 숫자는 연락처 숫자와도 맞춤 ──
  function toks(){ return query.toLowerCase().split(/\s+/).filter(Boolean); }
  function hits(x, ts){
    if (!ts.length) return true;
    var h = (x.n + x.tel + x.b + x.r + x.todo + x.ch).toLowerCase().replace(/\s+/g, ''), dg = digits(x.tel);
    return ts.every(function(t){ return h.indexOf(t) >= 0 || (/^\d{3,}$/.test(digits(t)) && digits(t) === t.replace(/-/g, '') && dg.indexOf(digits(t)) >= 0); });
  }
  function visible(){ var ts = toks(); return sorted(items.filter(function(x){ return (!cust || keyOf(x) === cust) && (!onlyOpen || (x.nd && !x.done)) && hits(x, ts); })); }

  // ── 그리기 ──
  function renderProm(){
    var today = NDT.dayKey();
    var due = items.filter(function(x){ var s = promState(x, today); return s === 'late' || s === 'today'; }).sort(function(a, b){ return a.nd < b.nd ? -1 : a.nd > b.nd ? 1 : 0; });
    var soon = items.filter(function(x){ return promState(x, today) === 'soon' && NDT.diffDays(today, x.nd) <= 7; }).length;
    var late = due.filter(function(x){ return x.nd < today; }).length;
    el.prom.innerHTML = '<p class="cl-ph"><b>오늘·지난 연락 약속</b> <span class="cl-pcount">' + (due.length ? (late ? '<i class="late">지난 ' + late + '</i>' : '') + (due.length - late ? '<i class="today">오늘 ' + (due.length - late) + '</i>' : '') : '') + '</span>' +
      (soon ? '<span class="cl-psoon">다가오는 약속(7일 안) ' + soon + '건</span>' : '') + '</p>' +
      (due.length ? '<ul class="cl-plist">' + due.map(function(x){
        var st = promState(x, today);
        return '<li class="cl-pi ' + st + '" data-id="' + x.id + '">' +
          '<label class="cl-done"><input type="checkbox" class="cl-pchk" aria-label="' + NDT.esc(x.n) + ' 약속 완료"><span>완료</span></label>' +
          '<div class="cl-pbody"><p><b class="cl-pwhen">' + promText(x, today) + '</b> <button type="button" class="cl-namebtn" data-k="' + NDT.esc(keyOf(x)) + '">' + NDT.esc(x.n) + '</button>' + (x.tel ? ' <span class="cl-ptel">' + telHtml(x.tel) + '</span>' : '') + '</p>' +
          '<p class="cl-ptodo">' + NDT.esc(x.todo || '(할 일 안 적음)') + '</p></div></li>';
      }).join('') + '</ul>' : '<p class="cl-pnone">오늘 할 연락이나 밀린 약속이 없어요 👍</p>');
  }
  function cardHtml(x, ts, today){
    var st = promState(x, today), n = custCount(keyOf(x));
    return '<li class="cl-card' + (x.id === editId ? ' is-edit' : '') + '" data-id="' + x.id + '">' +
      '<div class="cl-ch"><span class="cl-date">' + NDT.dateKo(x.d) + '</span><span class="cl-chb ch-' + CH.indexOf(x.ch) + '">' + x.ch + '</span>' +
        '<button type="button" class="cl-namebtn" data-k="' + NDT.esc(keyOf(x)) + '" aria-label="' + NDT.esc(x.n) + ' 고객 이력 보기">' + NDT.esc(x.n) + '</button>' +
        (x.tel ? '<span class="cl-tel">' + telHtml(x.tel) + '</span>' : '') +
        (n > 1 && !cust ? '<span class="cl-cnt">상담 ' + n + '건</span>' : '') + (x.ex ? '<span class="cl-ex">예시</span>' : '') + '</div>' +
      (x.b ? '<p class="cl-body">' + NDT.esc(x.b) + '</p>' : '') +
      (x.r ? '<p class="cl-res"><i>결과</i> ' + NDT.esc(x.r) + '</p>' : '') +
      (x.nd ? '<div class="cl-next ' + (x.done ? 'done' : st) + '"><label class="cl-done"><input type="checkbox" class="cl-chk"' + (x.done ? ' checked' : '') + ' aria-label="' + NDT.esc(x.n) + ' 약속 완료"><span>완료</span></label>' +
        '<p><b>다음 약속 ' + (x.done ? NDT.dateKo(x.nd) + ' · 완료' : promText(x, today)) + '</b>' + (x.todo ? ' — ' + NDT.esc(x.todo) : '') + '</p></div>'
        : (x.todo ? '<p class="cl-res"><i>할 일</i> ' + NDT.esc(x.todo) + '</p>' : '')) +
      '<div class="cl-acts"><button type="button" class="ndt-btn sm cl-edit" aria-label="' + NDT.esc(x.n) + ' 기록 고치기">고치기</button><button type="button" class="ndt-btn sm cl-del" aria-label="' + NDT.esc(x.n) + ' 기록 지우기">지우기</button></div>' +
    '</li>';
  }
  function renderList(){
    var today = NDT.dayKey(), ts = toks(), vis = visible();
    if (cust && !items.some(function(x){ return keyOf(x) === cust; })) cust = '';
    if (cust){
      var all = sorted(items.filter(function(x){ return keyOf(x) === cust; })), f = all[0], first = all[all.length - 1];
      el.cust.hidden = false;
      el.cust.innerHTML = '<p class="cl-ct"><b>' + NDT.esc(f.n) + '</b> 고객 이력' + (f.tel ? ' · ' + telHtml(f.tel) : '') + '</p>' +
        '<p class="cl-cs">상담 <b class="cl-ccount">' + all.length + '</b>건 · 처음 ' + NDT.dateKo(first.d) + ' · 마지막 ' + NDT.dateKo(f.d) + ' · 경로 ' + CH.filter(function(c){ return all.some(function(x){ return x.ch === c; }); }).join('·') + '</p>' +
        '<div class="ndt-row"><button type="button" class="ndt-btn sm pri cl-cnew">이 고객 새 기록</button><button type="button" class="ndt-btn sm cl-cback">전체 기록으로</button></div>';
    } else { el.cust.hidden = true; el.cust.innerHTML = ''; }
    el.list.innerHTML = vis.map(function(x){ return cardHtml(x, ts, today); }).join('');
    var custs = {}; items.forEach(function(x){ custs[keyOf(x)] = 1; });
    el.info.textContent = (query || onlyOpen) ? (query ? '‘' + query + '’ ' : '') + (onlyOpen ? '약속 남은 ' : '') + '기록 ' + vis.length + '건' + (cust ? '' : ' · 전체 ' + items.length + '건')
      : cust ? '' : '상담 기록 ' + items.length + '건 · 고객 ' + Object.keys(custs).length + '명 · 이름을 누르면 그 고객 이력';
    el.none.hidden = vis.length > 0;
    el.none.textContent = items.length ? '찾는 기록이 없어요.' : '아직 상담 기록이 없어요. 「새 상담 기록」으로 넣어 보세요.';
    el.exnote.hidden = !items.some(function(x){ return x.ex; });
    el.all.setAttribute('aria-pressed', String(!onlyOpen)); el.open.setAttribute('aria-pressed', String(onlyOpen));
    el.csv.textContent = '엑셀(CSV)로 내보내기 · ' + vis.length + '건';
    if (flashId){ var li = el.list.querySelector('[data-id="' + flashId + '"]'); flashId = null; if (li){ li.classList.add('cl-flash'); if (li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); setTimeout(function(){ li.classList.remove('cl-flash'); }, 1300); } }
  }
  el.csv = $('.cl-csv');
  function render(){ renderProm(); renderList(); }

  // ── 넣기 칸 ──
  function paintCh(){ Array.prototype.forEach.call(el.fch.querySelectorAll('button'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-ch') === ch)); }); }
  function paintPicks(){ var v = clean(el.fr.value, 40); Array.prototype.forEach.call(root.querySelectorAll('.cl-pick'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-r') === v)); }); }
  function openForm(on){ el.form.classList.toggle('is-open', on); el.tog.setAttribute('aria-expanded', String(on)); el.tog.textContent = on ? '× 넣기 칸 닫기' : '+ 새 상담 기록'; el.tog.classList.toggle('pri', !on); }
  function hasDraft(){ return !editId && !!(el.fb.value.trim() || el.ftodo.value.trim()); }
  function resetForm(){
    NDT.disarm(el.save); NDT.disarm(el.cancel); escArm = 0; editId = null;
    el.fn.value = ''; el.ftel.value = ''; el.fd.value = NDT.dayKey(); ch = '전화'; el.fb.value = ''; el.fr.value = ''; el.fnd.value = ''; el.ftodo.value = ''; el.ferr.textContent = ''; el.known.hidden = true;
    el.fk.textContent = '새 상담 기록'; el.save.textContent = '기록 넣기'; el.form.classList.remove('is-edit'); paintCh(); paintPicks();
  }
  function fillFrom(x, edit){
    resetForm();
    el.fn.value = x.n; el.ftel.value = x.tel;
    if (edit){ editId = x.id; el.fd.value = x.d; ch = x.ch; el.fb.value = x.b; el.fr.value = x.r; el.fnd.value = x.nd; el.ftodo.value = x.todo; el.fk.textContent = '기록 고치기 · ' + x.n; el.save.textContent = '고친 내용 저장'; el.form.classList.add('is-edit'); }
    paintCh(); paintPicks(); openForm(true);
    if (el.form.scrollIntoView) el.form.scrollIntoView({ block: 'nearest' });
    focusQuiet(el.fb);
  }
  // 이름을 적으면 예전 고객인지 알려 주고, 연락처가 비어 있고 한 사람뿐이면 채움
  function checkKnown(){
    var n = el.fn.value.replace(/\s+/g, ''); if (!n || editId){ el.known.hidden = true; return; }
    var m = {}; items.forEach(function(x){ if (x.n.replace(/\s+/g, '') === n){ var k = keyOf(x); if (!m[k]) m[k] = { tel: x.tel, n: 0, k: k }; m[k].n++; } });
    var list = Object.keys(m).map(function(k){ return m[k]; });
    if (!list.length){ el.known.hidden = true; return; }
    var filled = false;
    if (list.length === 1 && !el.ftel.value.trim() && list[0].tel){
      el.ftel.value = list[0].tel; filled = true;
      // 연락처 칸으로 넘어가 다른 번호를 바로 치면 채운 번호 뒤에 붙지 않고 바뀌게(「010-0000-2101010-777」 방지) — 채운 번호를 골라 둠
      setTimeout(function(){ if (document.activeElement === el.ftel) try { el.ftel.select(); } catch(e){} }, 0);
    }
    el.known.hidden = false;
    el.known.innerHTML = list.length === 1 ? '이전 상담 ' + list[0].n + '건이 있는 고객이에요' + (filled ? ' · 연락처를 채웠어요' : '') + ' <button type="button" class="cl-namebtn" data-k="' + NDT.esc(list[0].k) + '">이력 보기</button>'
      : '같은 이름 고객이 ' + list.length + '명 있어요 · 연락처로 구분돼요: ' + list.map(function(c){ return NDT.esc(c.tel || '연락처 없음'); }).join(', ');
  }
  function commit(){
    var v = { n: clean(el.fn.value, 30), tel: clean(el.ftel.value, 20), d: el.fd.value, ch: ch, b: normB(el.fb.value), r: clean(el.fr.value, 40), nd: el.fnd.value, todo: clean(el.ftodo.value, 80) };
    if (!v.n){ el.ferr.textContent = '고객 이름을 적어 주세요'; focusQuiet(el.fn); return; }
    if (!DRX.test(v.d)){ el.ferr.textContent = '상담 날짜를 골라 주세요'; focusQuiet(el.fd); return; }
    if (!v.b && !v.r){ el.ferr.textContent = '상담 내용이나 결과를 적어 주세요'; focusQuiet(el.fb); return; }
    var x = editId ? byId(editId) : null, isNew = !x;
    if (isNew){
      if (items.length >= MAXN){ el.ferr.textContent = '기록은 ' + NDT.won(MAXN) + '건까지 저장돼요. 엑셀로 내보낸 뒤 오래된 기록을 지워 주세요'; return; }
      x = mk(v, false); items.push(x);
      x.c = items.reduce(function(m, y){ return y !== x && y.c >= m ? y.c + 1 : m; }, x.c);   // 같은 날 넣은 기록은 넣은 순서대로(최근이 위)
    } else {
      var keepDone = x.done && x.nd === v.nd;
      Object.keys(v).forEach(function(k){ x[k] = k === 'b' ? v.b : v[k]; }); x.done = keepDone; x.ex = false;
    }
    var ok = save(); flashId = x.id;
    if (cust && keyOf(x) !== cust) cust = '';
    if (query && !hits(x, toks())){ query = ''; el.find.value = ''; }
    resetForm(); openForm(false); render();
    say((isNew ? '기록을 넣었어요: ' : '고쳤어요: ') + x.n + (x.nd ? ' · 다음 약속 ' + NDT.dateKo(x.nd) : '') + (ok ? '' : ' · 브라우저에는 저장하지 못했어요'));
    var li = el.list.querySelector('[data-id="' + x.id + '"]'); focusQuiet(li && li.querySelector('.cl-edit'));
  }
  function setDone(x, on){
    x.done = on; save(); render();
    say(on ? x.n + ' 약속을 완료했어요' : x.n + ' 약속을 다시 남은 것으로 돌렸어요');
  }

  // ── 이벤트 ──
  root.addEventListener('input', function(e){
    var t = e.target;
    if (t === el.find){ query = clean(t.value, 40); renderList(); return; }
    if (t.closest && t.closest('.cl-form')){ el.ferr.textContent = ''; escArm = 0; NDT.disarm(el.cancel); NDT.disarm(el.save); if (t === el.fr) paintPicks(); if (t === el.fn) el.known.hidden = true; }
  });
  root.addEventListener('change', function(e){ if (e.target === el.fn) checkKnown(); });
  root.addEventListener('focusout', function(e){ if (e.target === el.fn) checkKnown(); });
  root.addEventListener('keydown', function(e){
    if (e.isComposing || e.keyCode === 229) return;
    var t = e.target;
    if (t === el.find && e.key === 'Escape'){ el.find.value = ''; query = ''; renderList(); return; }
    if (!(t.closest && t.closest('.cl-form'))) return;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || t.tagName === 'INPUT')){ e.preventDefault(); if (t === el.fn) checkKnown(); commit(); }
    else if (e.key === 'Escape'){
      e.preventDefault();
      // 새 기록에 상담 내용·할 일을 적어 둔 채 Esc 를 잘못 누르면 다 사라지지 않게 — 한 번 더 눌러야 지우고 닫음
      if (hasDraft() && !escArm){ escArm = 1; el.ferr.textContent = '적어 둔 내용이 있어요 · Esc를 한 번 더 누르면 지우고 닫아요'; return; }
      resetForm(); openForm(false); focusQuiet(el.tog);
    }
  });
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    if (b === el.tog){ var on = !el.form.classList.contains('is-open'); if (on && editId) resetForm(); openForm(on); if (on) focusQuiet(el.fn); return; }
    if (b.parentNode === el.fch){ ch = b.getAttribute('data-ch'); paintCh(); return; }
    if (b.classList.contains('cl-pick')){ el.fr.value = b.getAttribute('data-r'); paintPicks(); el.ferr.textContent = ''; return; }
    if (b.parentNode && b.parentNode.classList && b.parentNode.classList.contains('cl-quick')){ var q = b.getAttribute('data-q'); el.fnd.value = q ? NDT.addDays(NDT.dayKey(), +q) : ''; if (q) focusQuiet(el.ftodo); return; }
    if (b === el.save){ commit(); return; }
    if (b === el.cancel){
      var close = function(){ resetForm(); openForm(false); focusQuiet(el.tog); };
      if (hasDraft()) NDT.confirm2(b, '한 번 더 누르면 지워요', close); else close();
      return;
    }
    if (b.classList.contains('cl-namebtn')){ cust = b.getAttribute('data-k'); query = ''; el.find.value = ''; onlyOpen = false; renderList(); var cb = el.cust; if (cb.scrollIntoView) cb.scrollIntoView({ block: 'nearest' }); focusQuiet(el.cust.querySelector('.cl-cnew')); return; }
    if (b.classList.contains('cl-cback')){ cust = ''; renderList(); focusQuiet(el.find); return; }
    if (b.classList.contains('cl-cnew')){ var f = items.filter(function(x){ return keyOf(x) === cust; })[0]; if (f) fillFrom(f, false); return; }
    if (b === el.all || b === el.open){ onlyOpen = b === el.open; renderList(); return; }
    if (b === el.csv){
      var vis = visible();
      if (!vis.length){ say('내보낼 기록이 없어요'); return; }
      // 이름·연락처는 늘 글자 칸(앞자리 0·「3-1」 같은 이름이 숫자·날짜로 바뀌지 않게) — 머리 줄은 그대로 두려고 칸마다 직접 감쌈
      var asText = function(v){ return v ? '="' + String(v).replace(/"/g, '""') + '"' : ''; };
      var rows = [['상담 날짜', '고객 이름', '연락처', '경로', '상담 내용', '결과', '다음 약속 날짜', '다음 할 일', '약속 완료']].concat(vis.map(function(x){ return [x.d, asText(x.n), asText(x.tel), x.ch, x.b, x.r, x.nd, x.todo, x.nd ? (x.done ? '완료' : '남음') : '']; }));
      NDT.csv('상담기록_' + NDT.dayKey() + '.csv', rows);
      say('엑셀(CSV) 파일로 ' + vis.length + '건 내보냈어요'); return;
    }
    if (b.classList.contains('cl-exdel')){ items = items.filter(function(x){ return !x.ex; }); cust = ''; save(); render(); say('예시 기록을 지웠어요'); return; }
    if (b.classList.contains('cl-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로', function(){ items = sample(); store.clear(); cust = ''; query = ''; el.find.value = ''; onlyOpen = false; resetForm(); openForm(false); render(); say('오늘 기준 예시 기록으로 되돌렸어요'); });
      return;
    }
    var li = b.closest('.cl-card'), x = li ? byId(li.getAttribute('data-id')) : null; if (!x) return;
    if (b.classList.contains('cl-edit')) fillFrom(x, true);
    else if (b.classList.contains('cl-del')){
      NDT.confirm2(b, '한 번 더 누르면 지워요', function(){ items = items.filter(function(y){ return y.id !== x.id; }); if (editId === x.id) resetForm(); save(); render(); say('기록을 지웠어요: ' + x.n + ' ' + NDT.dateKo(x.d)); });
    }
  });
  root.addEventListener('change', function(e){
    var t = e.target; if (!t.classList || !(t.classList.contains('cl-chk') || t.classList.contains('cl-pchk'))) return;
    var li = t.closest('[data-id]'), x = li ? byId(li.getAttribute('data-id')) : null; if (!x) return;
    setDone(x, t.checked);
  });

  store.onChange(function(){ items = load(); if (editId && !byId(editId)) editId = null; render(); });
  NDT.onNewDay(function(){ if (!editId && !el.fn.value) el.fd.value = NDT.dayKey(); render(); });

  resetForm(); render();
});
