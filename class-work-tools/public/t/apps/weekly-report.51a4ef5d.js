/* 주간 업무 보고 작성기 — 실제로 쓰는 최소 기능판
   · 이번 주 한 일 · 다음 주 할 일 · 막힌 일·도움 필요 — 줄 추가 · Enter = 다음 줄 · 줄 맨 앞에서 ⌫ = 윗줄과 합치기(빈 줄은 지우기)
     · 여러 줄을 붙여 넣으면 줄마다 나눠 들어감(1. · - · • · □ 같은 글머리 떼기)
   · 오늘 날짜로 「○월 ○주(월~금)」 계산(그 주 목요일이 든 달 기준) · ◀ ▶ 로 지난 보고 다시 보기
   · 「보고 복사」 = 날짜·번호 매긴 보고 글 · 「지난주 내용 불러오기」 = 지난주 「다음 주 할 일」→ 이번 주 「한 일」, 「막힌 일」은 이어받기
     (이미 있는 줄은 건너뜀 · 되돌리기)
   · 쓰는 즉시 주마다 내 브라우저에 저장(최근 52주) · 이번 주 비우기 · 예시로 되돌리기 · ✕로 지운 줄·비운 주는 바로 「되돌리기」
   · 한 칸 30줄·한 줄 300자를 넘는 붙여넣기는 몰래 버리지 않고 못 넣은 줄 수·첫 줄을 알려 줌(커서 뒤 내 글은 자르지 않음) */
NDT.register('weekly-report', function(root, NDT){
  var store = NDT.store('weekly-report');
  var SECS = [
    { k: 'done', t: '이번 주 한 일', ph: '한 일을 적으세요 (결과·숫자도 함께)' },
    { k: 'next', t: '다음 주 할 일', ph: '다음 주에 할 일을 적으세요' },
    { k: 'block', t: '막힌 일·도움 필요', ph: '없으면 비워 두세요' }
  ];
  var MAXROW = 30, MAXLEN = 300, KEEP = 52, WEEK = 604800000;
  var BUL = /^\s*(?:[•·▪◦■□○●►▶✓✔☐☑※◆◇]\s*|[-*+]\s+|ㅇ\s+|\(?\d{1,2}[.)]\s+|[①-⑳]\s*|[가나다라마바사아자차카타파하]\.\s+)/;

  // ── 날짜: 주는 월요일 날짜(YYYY-MM-DD)로 구분 ──
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function keyOf(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dateOf(k){ var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function mondayOf(t){ var d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return keyOf(d); }
  function nowKey(){ return mondayOf(NDT.now()); }
  function shift(k, n){ var d = dateOf(k); d.setDate(d.getDate() + 7 * n); return keyOf(d); }
  function plus(k, n){ var d = dateOf(k); d.setDate(d.getDate() + n); return d; }
  function md(d){ return (d.getMonth() + 1) + '/' + d.getDate(); }
  function info(k){
    var m = dateOf(k), th = plus(k, 3), f = plus(k, 4);
    return { name: (th.getMonth() + 1) + '월 ' + Math.ceil(th.getDate() / 7) + '주', year: th.getFullYear(), range: md(m) + '(월)~' + md(f) + '(금)', short: md(m) + '~' + md(f) };
  }
  function rel(k){
    var n = Math.round((dateOf(k) - dateOf(nowKey())) / WEEK);
    return n === 0 ? '이번 주' : n === -1 ? '지난주' : n === 1 ? '다음 주' : n < 0 ? (-n) + '주 전' : n + '주 뒤';
  }
  function clock(){ var d = new Date(NDT.now()), h = d.getHours(); return (h < 12 ? '오전 ' : '오후 ') + ((h % 12) || 12) + ':' + pad(d.getMinutes()); }

  // ── 내용 ──
  function blank(){ return { done: [''], next: [''], block: [''] }; }
  function clean(s){ return String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').slice(0, MAXLEN); }
  function filled(list){ return (list || []).map(function(x){ return String(x).trim(); }).filter(Boolean); }
  function hasAny(r){ return !!r && SECS.some(function(s){ return filled(r[s.k]).length > 0; }); }
  function sample(){
    var cur = nowKey(), w = {};
    w[shift(cur, -1)] = {
      done: ['지난달 판촉 결과 보고서 초안 작성', '고객 문의 42건 답변·기록 정리'],
      next: ['신제품 안내 메일 발송', '고객 설문 문항 확정', '거래처 3곳 방문 일정 잡기'],
      block: ['설문 도구 결제 승인 대기']
    };
    w[cur] = {
      done: ['신제품 안내 메일 발송 — 2,300명, 열람 38%', '고객 설문 문항 확정 — 12문항, 팀 검토 끝', '판촉 결과 보고서 최종본 제출'],
      next: ['고객 설문 시작 — 응답 300명 목표', '거래처 3곳 방문(화·목)', '다음 달 판촉 아이디어 3개 정리'],
      block: ['설문 도구 결제 승인 대기 — 팀장님 확인 부탁드려요']
    };
    return { who: '마케팅팀 BUYLIFE', weeks: w };
  }
  function load(){ return fromSaved(store.get(null)); }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.weeks || typeof s.weeks !== 'object') return null;
    var w = {};
    Object.keys(s.weeks).forEach(function(k){
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
      var r = s.weeks[k] || {}, o = {};
      SECS.forEach(function(x){ var a = Array.isArray(r[x.k]) ? r[x.k].slice(0, MAXROW).map(clean) : []; o[x.k] = a.length ? a : ['']; });
      w[k] = o;
    });
    return { who: clean(s.who).slice(0, 40), weeks: w };
  }
  var data = load(), isSample = !data, wk = nowKey(), undo = null;
  if (!data) data = sample();
  function rec(){ return data.weeks[wk] || (data.weeks[wk] = blank()); }

  root.innerHTML =
    '<div class="wr-week">' +
      '<button type="button" class="ndt-btn sm wr-prev" aria-label="앞 주 보기">◀</button>' +
      '<p class="wr-wk" aria-live="polite"><b class="wr-wkn"></b><span class="wr-wkr"></span></p>' +
      '<button type="button" class="ndt-btn sm wr-fwd" aria-label="뒤 주 보기">▶</button>' +
    '</div>' +
    '<button type="button" class="ndt-btn sm ghost wr-today" hidden>이번 주로 돌아가기</button>' +
    '<label class="wr-who"><span class="ndt-k">보고자</span><input class="ndt-in wr-whoi" maxlength="40" autocomplete="off" placeholder="예: 마케팅팀 BUYLIFE" aria-label="보고자(팀·이름)"></label>' +
    SECS.map(function(s){
      return '<section class="wr-sec" data-k="' + s.k + '" aria-label="' + s.t + '"><p class="wr-h"><span>' + s.t + '</span><small class="wr-c"></small></p>' +
        '<ol class="wr-rows"></ol><button type="button" class="ndt-btn sm ghost wr-add" data-k="' + s.k + '">+ 줄 추가</button></section>';
    }).join('') +
    '<div class="ndt-row wr-act"><button type="button" class="ndt-btn acc wr-copy">보고 복사</button>' +
      '<button type="button" class="ndt-btn wr-load" title="지난주 「다음 주 할 일」은 이번 주 「한 일」로, 「막힌 일」은 그대로 가져와요">지난주 내용 불러오기</button></div>' +
    '<div class="wr-fbw"></div>' +
    '<p class="wr-st" aria-live="polite"></p>' +
    '<details class="wr-pv"><summary>보고 글 미리 보기</summary><pre class="wr-pre"></pre></details>' +
    '<div class="ndt-row wr-foot"><button type="button" class="ndt-btn sm ghost wr-clear">이번 주 비우기</button><button type="button" class="ndt-btn sm ghost wr-sample">예시로 되돌리기</button></div>' +
    '<p class="ndt-muted wr-note">적은 내용은 주마다 이 브라우저에만 저장돼요 · Enter = 다음 줄 · 여러 줄을 붙여 넣으면 줄마다 나눠 들어가요.</p>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { wkn: $('.wr-wkn'), wkr: $('.wr-wkr'), today: $('.wr-today'), who: $('.wr-whoi'), st: $('.wr-st'), pre: $('.wr-pre'), clear: $('.wr-clear'), copy: $('.wr-copy'), fbw: $('.wr-fbw') };
  var secEl = {};
  SECS.forEach(function(s){ secEl[s.k] = root.querySelector('.wr-sec[data-k="' + s.k + '"]'); });
  function secOf(k){ for (var i = 0; i < SECS.length; i++) if (SECS[i].k === k) return SECS[i]; return SECS[0]; }

  // ── 그리기 ──
  function fit(t){ if (!t.getClientRects().length) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
  function rowsHtml(s){
    return rec()[s.k].map(function(x, i){
      var lab = s.t + ' ' + (i + 1) + '번째 줄';
      return '<li><span class="wr-n" aria-hidden="true">' + (i + 1) + '.</span>' +
        '<textarea class="ndt-in wr-in" rows="1" maxlength="' + MAXLEN + '" data-k="' + s.k + '" data-i="' + i + '" aria-label="' + lab + '"' + (i === 0 ? ' placeholder="' + s.ph + '"' : '') + '>' + NDT.esc(x) + '</textarea>' +
        '<button type="button" class="ndt-btn sm ghost wr-del" data-k="' + s.k + '" data-i="' + i + '" aria-label="' + lab + ' 지우기">✕</button></li>';
    }).join('');
  }
  function countSec(k){ var n = filled(rec()[k]).length; secEl[k].querySelector('.wr-c').textContent = n ? n + '줄' : '비어 있음'; }
  function renderSec(k){
    secEl[k].querySelector('.wr-rows').innerHTML = rowsHtml(secOf(k));
    Array.prototype.forEach.call(secEl[k].querySelectorAll('.wr-in'), fit);
    countSec(k);
  }
  function paintWeek(){
    var i = info(wk), cur = wk === nowKey();
    el.wkn.innerHTML = NDT.esc(i.name) + ' <span class="wr-rel' + (cur ? ' now' : '') + '">' + rel(wk) + '</span>';
    el.wkr.textContent = i.year + '년 · ' + i.range;
    el.today.hidden = cur;
    if (el.clear.dataset.ndtArm !== '1') el.clear.textContent = cur ? '이번 주 비우기' : '이 주 비우기';
  }
  function reportText(){
    var i = info(wk), r = rec(), who = data.who.trim();
    var L = ['[주간 업무 보고] ' + i.year + '년 ' + i.name + ' (' + i.short + ')' + (who ? ' · ' + who : '')];
    SECS.forEach(function(s){
      var items = filled(r[s.k]);
      L.push('', '■ ' + s.t);
      if (!items.length) L.push('없음');
      items.forEach(function(x, n){ L.push((n + 1) + '. ' + x); });
    });
    return L.join('\n');
  }
  function preview(){ el.pre.textContent = reportText(); }
  function renderAll(){
    paintWeek();
    if (document.activeElement !== el.who) el.who.value = data.who;
    SECS.forEach(function(s){ renderSec(s.k); });
    preview();
  }
  // 알림 한 줄(화면 읽기 프로그램이 읽는 칸) — 같은 글이면 다시 쓰지 않음: 글자 칠 때마다 「저장됨」을 되풀이해 읽지 않게
  var lastSay = null;
  function say(msg, withUndo){
    var key = msg + (withUndo ? '\u0001' : '');
    if (key === lastSay) return; lastSay = key;
    el.st.innerHTML = NDT.esc(msg) + (withUndo ? ' <button type="button" class="ndt-btn sm wr-undo">되돌리기</button>' : '');
  }
  function hint(){
    var p = data.weeks[shift(wk, -1)];
    if (isSample && wk === nowKey()) say('예시 보고가 들어 있어요 — 내 내용으로 고쳐 쓰면 바로 저장돼요.');
    else if (!hasAny(data.weeks[wk]) && p && (filled(p.next).length || filled(p.block).length)) say('비어 있는 주예요 — 「지난주 내용 불러오기」로 지난주 계획을 가져오세요.');
    else say('');
  }

  // ── 저장: 빈 줄·빈 주는 빼고, 최근 52주만 ──
  function save(){
    var w = {};
    Object.keys(data.weeks).forEach(function(k){
      var r = data.weeks[k], o = {}, any = false;
      SECS.forEach(function(s){ o[s.k] = filled(r[s.k]).slice(0, MAXROW); if (o[s.k].length) any = true; });
      if (any) w[k] = o;
    });
    var ks = Object.keys(w).sort(); while (ks.length > KEEP) delete w[ks.shift()];
    var ok = store.set({ v: 1, who: data.who.trim().slice(0, 40), weeks: w });
    isSample = false;
    say(ok ? '저장됨 · ' + clock() : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참) — 창을 닫기 전에 「보고 복사」로 옮겨 두세요.');
  }
  function changed(){ undo = null; save(); preview(); }
  function focusRow(k, i, pos){
    var t = secEl[k].querySelectorAll('.wr-in')[i]; if (!t) return;
    t.focus(); var p = pos == null ? t.value.length : Math.max(0, Math.min(pos, t.value.length));
    try { t.setSelectionRange(p, p); } catch (e){}
  }
  function rowOf(t){ return { k: t.getAttribute('data-k'), i: +t.getAttribute('data-i') }; }
  // 여러 줄 → 지금 줄 + 새 줄들. 30줄을 넘으면 남은 줄은 마지막 줄 끝에 이어 붙임 — 단, 한 줄 300자 안에 들어가는 만큼만.
  //   못 넣은 줄은 몰래 버리지 않고 개수·첫 줄을 알려 줌 · 커서 뒤에 있던 내 글(after)은 절대 자르지 않음
  //   → { merged: 이어 붙인 줄 수, lost: 못 넣은 줄 수, first: 못 넣은 첫 줄, cut: 300자를 넘어 잘린 줄 수 }
  function spread(k, i, before, lines, after){
    var list = rec()[k], room = Math.max(0, MAXROW - list.length), res = { merged: 0, lost: 0, first: '', cut: 0 };
    function cap(s, keep){ keep = keep || 0; if (s.length + keep <= MAXLEN) return s; res.cut++; return s.slice(0, Math.max(0, MAXLEN - keep)); }
    var rows = [before + cap(String(lines[0]), before.length)], n;
    for (n = 1; n < lines.length && rows.length <= room; n++) rows.push(cap(String(lines[n])));
    if (n < lines.length){                                           // 30줄을 넘친 줄: 모두 마지막 줄 끝에 들어가면 이어 붙이고, 아니면 하나도 안 넣고 어디부터인지 알려 줌
      var tail = lines.slice(n).map(String), joined = rows[rows.length - 1] + ' ' + tail.join(' ');
      if (joined.length <= MAXLEN){ rows[rows.length - 1] = joined; res.merged = tail.length; }
      else { res.lost = tail.length; res.first = tail[0]; }
    }
    var cr = rows.length - 1, cp = rows[cr].length;                  // 커서: 붙여 넣은 글 끝
    if (after){                                                      // 커서 뒤 글: 마지막 줄 끝에 → 안 들어가면 새 줄 → 그것도 안 되면 붙여 넣은 쪽을 줄임
      var last = rows[cr];
      if (last.length + after.length <= MAXLEN) rows[cr] = last + after;
      else if (rows.length <= room) rows.push(after);
      else { rows[cr] = last.slice(0, Math.max(0, MAXLEN - after.length)); cp = rows[cr].length; rows[cr] += after; res.cut++; }
    }
    list[i] = rows[0];
    for (n = 1; n < rows.length; n++) list.splice(i + n, 0, rows[n]);
    renderSec(k); focusRow(k, i + cr, cp); changed();
    return res;
  }
  // 붙여넣기 결과 알림 — 넘친 줄·못 넣은 줄·잘린 글을 숨기지 않고 알려 줌
  function spreadMsg(res, count){
    var cut = res.cut ? ' (한 줄 300자를 넘는 ' + res.cut + '줄은 뒷부분이 잘렸어요)' : '';
    if (res.lost) return '한 칸에 30줄까지라 붙여 넣은 ' + count + '줄 중 ' + res.lost + '줄은 넣지 못했어요 — 「' + res.first.slice(0, 20) + (res.first.length > 20 ? '…' : '') + '」부터 다른 칸이나 다음 주에 나눠 적어 주세요.' + cut;
    if (res.merged) return '한 칸에 30줄까지라 넘친 ' + res.merged + '줄은 마지막 줄 끝에 이어 붙였어요.' + cut;
    if (count > 1) return '붙여 넣은 ' + count + '줄을 줄마다 나눠 넣었어요.' + cut;
    return cut ? '한 줄은 300자까지라 뒷부분이 잘렸어요 — 줄을 나눠 적어 주세요(Enter).' : '';
  }
  function cleanLine(s){
    var t = String(s).replace(BUL, '').trim();
    if (/^\[주간 업무 보고\]/.test(t) || t === '없음' || SECS.some(function(x){ return t === x.t || t === '■ ' + x.t; })) return '';
    return t;
  }

  // ── 입력 ──
  root.addEventListener('input', function(e){
    var t = e.target;
    if (t === el.who){ data.who = t.value.slice(0, 40); changed(); return; }
    if (!t.classList.contains('wr-in')) return;
    var r = rowOf(t), v = t.value;
    if (v.indexOf('\n') >= 0){   // 휴대폰 자판의 줄바꿈(Enter 키 신호가 안 오는 자판) → 커서 자리에서 줄 나누기
      var s = t.selectionStart, res = spread(r.k, r.i, '', v.slice(0, s).split(/\r?\n/), v.slice(s));
      if (res.merged || res.lost) say('한 칸에 30줄까지 적을 수 있어요.'); else if (res.cut) say(spreadMsg(res, 1));
      return;
    }
    rec()[r.k][r.i] = v.slice(0, MAXLEN); fit(t); countSec(r.k); changed();
  });
  root.addEventListener('keydown', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('wr-in')) return;
    if (e.isComposing || e.keyCode === 229) return;   // 한글 조합 중 Enter 는 글자 확정용
    var r = rowOf(t), list = rec()[r.k];
    if (e.key === 'Enter'){
      e.preventDefault();
      if (list.length >= MAXROW){ say('한 칸에 30줄까지 적을 수 있어요.'); return; }
      var v = t.value, s = t.selectionStart, en = t.selectionEnd;
      list[r.i] = v.slice(0, s); list.splice(r.i + 1, 0, v.slice(en));
      renderSec(r.k); focusRow(r.k, r.i + 1, 0); changed();
    } else if (e.key === 'Backspace' && r.i > 0 && t.selectionStart === 0 && t.selectionEnd === 0){
      e.preventDefault();
      var prev = list[r.i - 1], pos = prev.length;
      if (prev.length + t.value.length > MAXLEN){ focusRow(r.k, r.i - 1); return; }   // 합치면 300자를 넘어 글이 잘리니 윗줄로 옮겨 가기만
      list[r.i - 1] = prev + t.value; list.splice(r.i, 1);
      renderSec(r.k); focusRow(r.k, r.i - 1, pos); changed();
    }
  });
  root.addEventListener('paste', function(e){
    var t = e.target; if (!t.classList || !t.classList.contains('wr-in')) return;
    var cd = e.clipboardData, txt = cd ? cd.getData('text') : '';
    if (!txt) return;
    var r = rowOf(t), v = t.value;
    if (!/[\r\n]/.test(txt)){
      // 한 줄 붙여넣기는 브라우저에 맡김 — 300자를 넘어 잘리면 알려 줌(몰래 잘리지 않게)
      var over = v.length - (t.selectionEnd - t.selectionStart) + txt.length - MAXLEN;
      if (over > 0) setTimeout(function(){ say('한 줄은 300자까지라 붙여 넣은 글의 뒷부분 ' + over + '자는 들어가지 않았어요 — 줄을 나눠 적어 주세요(Enter).'); }, 0);
      return;
    }
    var lines = txt.replace(/\r\n?/g, '\n').split('\n').map(cleanLine).filter(Boolean);
    e.preventDefault();
    if (!lines.length) return;
    var m = spreadMsg(spread(r.k, r.i, v.slice(0, t.selectionStart), lines, v.slice(t.selectionEnd)), lines.length);
    if (m) say(m);
  });

  // ── 단추 ──
  function merge(r, k, items){
    var cur = filled(r[k]), n = 0;
    function sq(s){ return String(s).replace(/\s+/g, '').toLowerCase(); }
    items.forEach(function(x){
      var nx = sq(x);
      if (!nx || cur.length >= MAXROW || cur.some(function(c){ return sq(c).indexOf(nx) >= 0; })) return;
      cur.push(x); n++;
    });
    r[k] = cur.length ? cur : [''];
    return n;
  }
  function loadPrev(){
    var pk = shift(wk, -1), p = data.weeks[pk], pi = info(pk);
    var nx = p ? filled(p.next) : [], bl = p ? filled(p.block) : [];
    if (!nx.length && !bl.length){ say('지난주(' + pi.short + ')에 적은 「다음 주 할 일」·「막힌 일」이 없어요. 지난주에도 여기 적어 두면 불러올 수 있어요.'); return; }
    var r = rec(), snap = JSON.stringify(r), a1 = merge(r, 'done', nx), a2 = merge(r, 'block', bl), skip = nx.length - a1 + bl.length - a2;
    if (!a1 && !a2){ say('지난주(' + pi.short + ') 내용이 이미 다 들어 있어요.'); return; }
    renderAll(); save();
    var got = [];
    if (a1) got.push('「이번 주 한 일」에 ' + a1 + '줄');
    if (a2) got.push('「막힌 일」에 ' + a2 + '줄');
    undo = { k: wk, snap: snap };
    say('지난주(' + pi.short + ') 내용을 ' + got.join(', ') + ' 가져왔어요' + (skip ? ' · 이미 있는 ' + skip + '줄은 건너뜀' : '') + '. 결과를 덧붙여 고쳐 주세요.', true);
  }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var k = b.getAttribute('data-k'), list;
    if (b.classList.contains('wr-del')){
      var i = +b.getAttribute('data-i'), snap0 = JSON.stringify(rec()); list = rec()[k];
      var gone = String(list[i] == null ? '' : list[i]).trim();
      if (list.length > 1) list.splice(i, 1); else list[0] = '';
      renderSec(k); focusRow(k, Math.min(i, list.length - 1)); changed();
      if (gone){ undo = { k: wk, snap: snap0 }; say('「' + (gone.length > 24 ? gone.slice(0, 24) + '…' : gone) + '」 줄을 지웠어요.', true); }   // 잘못 눌렀을 때 되살리기
    } else if (b.classList.contains('wr-add')){
      list = rec()[k];
      if (list[list.length - 1] === ''){ focusRow(k, list.length - 1); return; }
      if (list.length >= MAXROW){ say('한 칸에 30줄까지 적을 수 있어요.'); return; }
      list.push(''); renderSec(k); focusRow(k, list.length - 1); countSec(k);
    } else if (b.classList.contains('wr-prev')){ wk = shift(wk, -1); undo = null; renderAll(); hint(); }
    else if (b.classList.contains('wr-fwd')){ wk = shift(wk, 1); undo = null; renderAll(); hint(); }
    else if (b.classList.contains('wr-today')){ wk = nowKey(); undo = null; renderAll(); hint(); }
    else if (b.classList.contains('wr-copy')){
      NDT.copy(reportText(), { btn: b, okText: '복사됨 · 붙여 넣으세요', fallbackParent: el.fbw });
    }
    else if (b.classList.contains('wr-load')) loadPrev();
    else if (b.classList.contains('wr-undo')){
      if (!undo || undo.k !== wk) return;
      data.weeks[wk] = JSON.parse(undo.snap); undo = null; renderAll(); save(); say('되돌렸어요.');
    }
    else if (b.classList.contains('wr-clear')){
      if (b.dataset.ndtArm !== '1'){ b.__armWk = wk; setTimeout(function(){ if (b.dataset.ndtArm !== '1') paintWeek(); }, 3100); }   // 처음 누를 때 보던 주 — ◀ ▶로 다른 주로 옮긴 뒤 두 번째 누름으로 그 주가 지워지지 않게(3초 뒤 단추 글자도 지금 주에 맞춤)
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){
        if (b.__armWk !== wk){ paintWeek(); say('보던 주가 바뀌어 비우지 않았어요 — 비울 주에서 다시 두 번 눌러 주세요.'); return; }
        var snap1 = JSON.stringify(rec()), had = hasAny(rec());
        data.weeks[wk] = blank(); renderAll(); changed(); focusRow('done', 0);
        if (had){ undo = { k: wk, snap: snap1 }; say('비웠어요 — 새로 적어 보세요.', true); } else say('비웠어요 — 새로 적어 보세요.');
      });
    }
    else if (b.classList.contains('wr-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바뀌어요', function(){ data = sample(); wk = nowKey(); undo = null; store.clear(); isSample = true; renderAll(); say('예시로 되돌렸어요.'); });
    }
  });
  // 같은 도구를 다른 창(탭)에서 고치면 이 창도 그 내용으로 — 열어 둔 옛 창에서 적다가 다른 주 보고를 덮어쓰지 않게
  store.onChange(function(v){
    var d = fromSaved(v), a = document.activeElement, pos = null;
    if (a && root.contains(a) && a.classList.contains('wr-in')) pos = { k: a.getAttribute('data-k'), i: +a.getAttribute('data-i'), s: a.selectionStart };
    data = d || sample(); isSample = !d; undo = null;
    el.who.value = data.who; renderAll();
    say(d ? '다른 창에서 고친 내용으로 바꿨어요.' : '다른 창에서 예시로 되돌렸어요.');
    if (pos) focusRow(pos.k, pos.i, pos.s);
  });
  // 창을 열어 둔 채 새 주(월요일)가 되면: 보던 주가 「이번 주」였으면 새 이번 주로 넘어감(적는 중이면 표시만 바꾸고 알려 줌)
  //   — 금요일에 열어 둔 창에 월요일에 적은 줄이 지난주 보고로 들어가던 문제
  var curKey = nowKey();
  NDT.onNewDay(function(){
    var now = nowKey(); if (now === curKey){ paintWeek(); return; }
    var was = wk === curKey, a = document.activeElement, typing = !!a && root.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName);
    curKey = now;
    if (was && !typing){
      wk = now; undo = null; renderAll();
      var p = data.weeks[shift(now, -1)], can = !hasAny(data.weeks[now]) && p && (filled(p.next).length || filled(p.block).length);
      say('새 주가 시작돼 이번 주(' + info(now).name + ')로 넘어왔어요' + (can ? ' — 「지난주 내용 불러오기」로 지난주 계획을 가져오세요.' : '. 지난주 보고는 ◀ 로 봐요.'));
    } else {
      paintWeek();
      if (was) say('새 주가 시작됐어요 — 지금 화면은 지난주 보고예요. 이번 주를 쓰려면 「이번 주로 돌아가기」를 누르세요.');
    }
  });
  // 카드가 처음 숨어 있다가 보일 때·폭이 바뀔 때 줄 높이 다시 맞추기
  root.addEventListener('focusin', function(e){ if (e.target.classList && e.target.classList.contains('wr-in')) fit(e.target); });
  if (window.ResizeObserver){
    var lastW = 0;
    new ResizeObserver(function(){
      var w = root.clientWidth; if (!w || w === lastW) return; lastW = w;
      requestAnimationFrame(function(){ Array.prototype.forEach.call(root.querySelectorAll('.wr-in'), fit); });   // 다음 화면에서(감시 고리 경고 방지)
    }).observe(root);
  }

  renderAll(); hint();
});
