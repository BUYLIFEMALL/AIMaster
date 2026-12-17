/* 견적서 계산기 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   품목·수량·단가 → 줄 금액(원 단위 반올림) · 공급가 · 부가세 10%(원 미만 버림) · 끝자리 버림 선택 · 합계
   엑셀에서 복사한 품목표 붙여넣기 — 「엑셀 표 붙여넣기」 칸, 또는 표 칸에 바로(엑셀처럼 그 줄부터 아래로 채움)
   받는 곳·날짜 → 견적서 인쇄(인쇄 창에서 PDF로 저장 · 「(예시)」 칸이 남으면 인쇄본 맨 위 경고 줄) · 적은 내용은 이 브라우저에 자동 저장 · 새 견적 · 예시로 되돌리기
   단가는 「89,000」「10만」「8만9천」「1억2천만」 모두 읽음 · 다른 창에서 고치면 이 창도 맞춤(적던 칸·커서는 그대로)
   인쇄: 화면에서 숨긴 .qc-sheet(입력칸 없이 글자만)를 NDT.print(root)로 — 입력칸은 모두 .ndt-noprint 안에 둘 것 */
NDT.register('quote-calculator', function(root, NDT){
  var store = NDT.store('quote-calculator');
  var MAXN = 100, QMAX = 1e6, PMAX = 1e11, EX = '(예시)';
  var UNITS = [0, 10, 100, 1000, 10000];
  var UNIT_TXT = ['그대로', '10원 미만 버림', '100원 미만 버림', '1,000원 미만 버림', '10,000원 미만 버림'];
  var MUL = { '억': 1e8, '천만': 1e7, '백만': 1e6, '만': 1e4, '천': 1e3, '백': 1e2 };
  var H_NAME = /품목|품명|항목|내역|제품|상품|명칭|이름|내용|item|name|desc/i, H_QTY = /수량|개수|qty|quantity/i,
      H_PRICE = /단가|가격|price/i, H_AMT = /금액|합계|공급가|amount|total/i, H_SPEC = /규격|사양|모델|spec/i,
      SKIP = /^(합계|소계|총계|총액|총합계|공급가|부가세|부가가치세|세액|계$|vat|total|subtotal|sum)/i;

  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function today(){ var d = new Date(NDT.now()); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function okDate(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : ''; }
  function dateKo(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일' : ''; }
  function fix(n, d){ var f = Math.pow(10, d); return Math.round(n * f) / f; }
  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }

  // 숫자 읽기 — 쉼표·₩·원·전각 숫자 OK · 「10만」「3천원」「5백」 · 「8만5천」「1억2천만」「3만5000원」(큰 단위부터 차례로)
  //   · 「4개」「1식」처럼 뒤에 붙은 짧은 단위는 무시 · 못 읽으면 null
  function num(v){
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v)
      .replace(/[０-９．]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[−–－]/g, '-').replace(/[\s,，]/g, '').replace(/^([-+]?)[₩￦\\]/, '$1');
    var m = /^([-+]?)(\d+\.?\d*|\.\d+)(억|천만|백만|만|천|백)?([가-힣a-zA-Z]{0,3})$/.exec(s);   // 「2.」(2.5를 치는 중)도 2로 읽음
    if (m){ var n = parseFloat(m[2]) * (m[3] ? MUL[m[3]] : 1); return isFinite(n) ? (m[1] === '-' ? -n : n) : null; }
    var c = /^([-+]?)((?:\d+(?:\.\d+)?(?:억|천만|백만|만|천|백))+)(\d+)?([가-힣a-zA-Z]{0,3})$/.exec(s);
    if (!c) return null;
    var tot = 0, prev = Infinity, re = /(\d+(?:\.\d+)?)(억|천만|백만|만|천|백)/g, p;
    while ((p = re.exec(c[2]))){ var u = MUL[p[2]]; if (u >= prev) return null; prev = u; tot += parseFloat(p[1]) * u; }   // 「5천3만」처럼 거꾸로면 못 읽음
    if (c[3]){ if (+c[3] >= prev) return null; tot += +c[3]; }
    return isFinite(tot) ? (c[1] === '-' ? -tot : tot) : null;
  }
  function lim(v, max, d){ return typeof v === 'number' && isFinite(v) && Math.abs(v) <= max ? fix(v, d) : null; }

  // 줄 금액 = 수량 × 단가 → 원 단위 반올림(0.5원은 올림). 2.5 같은 소수 수량도 정수 계산으로 정확하게.
  function amt(q, p){
    if (q == null || p == null) return 0;
    var a = Math.round(Math.abs(q) * 1000), b = Math.round(Math.abs(p) * 100), x = a * b, r;
    if (x <= 9007199254740991){ var rem = x % 100000; r = (x - rem) / 100000 + (rem >= 50000 ? 1 : 0); }
    else r = Math.round(Math.abs(q) * Math.abs(p));
    return ((q < 0) !== (p < 0)) && r ? -r : r;
  }
  // 공급가 → 부가세 10%(원 미만 버림) → 합계 → 끝자리 버림
  function calc(){
    var sup = 0;
    st.items.forEach(function(x){ sup += amt(x.q, x.p); });
    var vat = (sup - sup % 10) / 10, gross = sup + vat, u = st.unit, tot = u ? gross - gross % u : gross;
    return { sup: sup, vat: vat, gross: gross, adj: tot - gross, tot: tot };
  }
  function wonN(n){ return (n < 0 ? '−' : '') + NDT.won(Math.abs(n)); }
  function won(n){ return wonN(n) + '원'; }
  function fq(n){ return n == null ? '' : n.toLocaleString('ko-KR', { maximumFractionDigits: 3 }); }
  function fp(n){ return n == null ? '' : n.toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }

  // ── 상태 ──
  function mk(x){ x = x || {}; return { id: NDT.uid(), n: one(x.n, 80), q: lim(x.q, QMAX, 3), p: lim(x.p, PMAX, 2) }; }
  function sample(){
    return { to: EX + ' 가나다상사 귀중', date: today(), unit: 0, items: [
      { n: EX + ' 사무용 의자', q: 4, p: 89000 }, { n: EX + ' 책상 1200×700', q: 4, p: 125000 },
      { n: EX + ' 배송·설치비', q: 1, p: 55500 }, { n: EX + ' 의자 바퀴 교체', q: 3, p: 7700 }
    ].map(mk) };
  }
  function blank(){ return { to: '', date: today(), unit: 0, items: [mk({ q: 1 })] }; }
  function load(){ return fromSaved(store.get(null)); }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !Array.isArray(s.items)) return sample();
    var items = s.items.slice(0, MAXN).map(function(x){ return mk(x && typeof x === 'object' ? x : {}); });
    return { to: one(s.to, 80), date: okDate(s.date), unit: UNITS.indexOf(s.unit) >= 0 ? s.unit : 0, items: items.length ? items : [mk({ q: 1 })] };
  }
  var saveOk = true;
  function save(){
    var ok = store.set({ v: 1, to: st.to, date: st.date, unit: st.unit, items: plain() });
    if (ok !== saveOk){ saveOk = ok; paintFoot(); }
  }
  function plain(){ return st.items.map(function(x){ return { n: x.n, q: x.q, p: x.p }; }); }
  function isEmpty(x){ return !x.n.trim() && x.p == null; }
  function hasEx(){ return st.to.indexOf(EX) >= 0 || st.items.some(function(x){ return x.n.indexOf(EX) >= 0; }); }
  function idx(id){ for (var k = 0; k < st.items.length; k++) if (st.items[k].id === id) return k; return -1; }

  // ── 붙여 넣은 글 → 칸 나누기 ──
  // 탭이 있으면 엑셀·시트 표(NDT.parseTable). 탭이 없으면 줄마다 한 칸 — 단, 「90,000」처럼 쉼표 숫자만 있는 세로 한 줄을
  // CSV로 오해해 「90 | 000」으로 쪼개지 않게 먼저 거름. 그 밖에 첫 줄에 쉼표가 있으면 CSV로 읽음.
  function cells(text){
    text = String(text || '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (text.indexOf('\t') >= 0) return NDT.parseTable(text);
    var lines = text.split('\n').map(function(l){ return l.trim(); }).filter(Boolean);
    if (!lines.length) return [];
    if (lines.every(function(l){ return num(l) != null; })) return lines.map(function(l){ return [l]; });
    if (lines[0].indexOf(',') >= 0) return NDT.parseTable(text);
    return lines.map(function(l){ return [l]; });
  }
  // ── 엑셀·구글 시트에서 복사한 표 읽기 → [{n,q,p}] (제목 줄·합계 줄 건너뜀) ──
  function readTable(text){
    var rows = cells(text), out = { items: [], skipped: 0, more: false };
    if (!rows.length) return out;
    var w = rows.reduce(function(a, r){ return Math.max(a, r.length); }, 0), c = { n: -1, s: -1, q: -1, p: -1, a: -1 }, i;
    var h = rows[0], head = h.every(function(x){ return num(x) == null; }) && h.some(function(x){ return H_NAME.test(x) || H_QTY.test(x) || H_PRICE.test(x); });
    if (head){
      out.skipped++;
      h.forEach(function(x, k){
        if (c.q < 0 && H_QTY.test(x)) c.q = k;
        else if (c.p < 0 && H_PRICE.test(x)) c.p = k;
        else if (c.a < 0 && H_AMT.test(x)) c.a = k;
        else if (c.s < 0 && H_SPEC.test(x)) c.s = k;
        else if (c.n < 0 && H_NAME.test(x)) c.n = k;
      });
    }
    var data = head ? rows.slice(1) : rows;
    if (head && c.n < 0){
      // 제목 줄에 품목 칸 이름이 없으면: 숫자 칸으로 쓰지 않은 첫 글자 칸
      for (i = 0; i < w && c.n < 0; i++){
        if (i === c.q || i === c.p || i === c.a || i === c.s) continue;
        for (var j = 0; j < data.length; j++){ var v0 = (data[j][i] || '').trim(); if (v0 && num(v0) == null){ c.n = i; break; } }
      }
    }
    if (!head || (c.q < 0 && c.p < 0 && c.a < 0)){
      // 제목 줄이 없으면 칸마다 숫자 칸·글자 칸을 많은 쪽으로 정함 (품목 앞의 번호 칸은 빼고)
      var kind = [];
      for (i = 0; i < w; i++){
        var nn = 0, tt = 0;
        data.forEach(function(r){ var v = (r[i] || '').trim(); if (!v) return; if (num(v) != null) nn++; else tt++; });
        kind[i] = nn + tt === 0 ? '' : nn > tt ? 'n' : 't';
      }
      if (c.n < 0) for (i = 0; i < w; i++) if (kind[i] === 't'){ c.n = i; break; }
      var nums = [];
      for (i = c.n + 1; i < w; i++) if (kind[i] === 'n') nums.push(i);
      if (c.s < 0 && c.n >= 0) for (i = c.n + 1; i < (nums.length ? nums[0] : w); i++) if (kind[i] === 't'){ c.s = i; break; }
      if (nums.length >= 2){
        c.q = nums[0]; c.p = nums[1];
        // 「단가, 수량」 순서로 보이면 바꿈: 앞 칸에 1,000 넘는 값이 있고 뒤 칸은 모두 1,000 이하 정수
        var A = vals(data, nums[0]), B = vals(data, nums[1]);
        if (A.some(function(v){ return Math.abs(v) > 1000; }) && B.length && B.every(function(v){ return Math.abs(v) <= 1000 && v === Math.round(v); })){ c.q = nums[1]; c.p = nums[0]; }
      } else if (nums.length === 1) c.p = nums[0];
    }
    data.forEach(function(r){
      var name = c.n >= 0 ? (r[c.n] || '').trim() : '', spec = c.s >= 0 ? (r[c.s] || '').trim() : '';
      var q = c.q >= 0 ? num(r[c.q]) : null, p = c.p >= 0 ? num(r[c.p]) : null, a = c.a >= 0 ? num(r[c.a]) : null;
      if (SKIP.test(name.replace(/\s/g, '')) && q == null){ out.skipped++; return; }   // 합계·부가세 줄
      if (p == null && a != null){ if (q) p = a / q; else { p = a; q = 1; } }
      if (q == null && p != null) q = 1;
      if (!name && p == null) return;
      out.items.push({ n: one(spec ? name + ' (' + spec + ')' : name, 80), q: q == null ? 1 : lim(q, QMAX, 3), p: lim(p, PMAX, 2) });
    });
    if (out.items.length > MAXN){ out.items = out.items.slice(0, MAXN); out.more = true; }
    return out;
  }
  function vals(data, k){ return data.map(function(r){ return num(r[k]); }).filter(function(v){ return v != null; }); }

  // ── 화면 ──
  var st = load();
  root.innerHTML =
    '<div class="qc-edit ndt-noprint">' +
      '<p class="qc-note"><b>예시</b><span>「(예시)」가 붙은 칸은 연습용이에요. 내 내용으로 바꾸거나 「새 견적」으로 비우고 시작하세요.</span></p>' +
      '<div class="qc-head">' +
        '<label class="qc-f"><span class="ndt-k">받는 곳</span><input class="ndt-in qc-to" maxlength="80" autocomplete="off" placeholder="예: ○○상사 귀중"></label>' +
        '<label class="qc-f qc-df"><span class="ndt-k">날짜</span><input class="ndt-in qc-date" type="date"></label>' +
      '</div>' +
      '<div class="qc-cols" aria-hidden="true"><span>번호</span><span>품목</span><span>수량</span><span>단가 <small>부가세 별도</small></span><span>금액</span><span></span></div>' +
      '<ol class="qc-rows" aria-label="품목 목록"></ol>' +
      '<div class="qc-bottom">' +
        '<div class="qc-left">' +
          '<div class="ndt-row"><button type="button" class="ndt-btn sm qc-add">+ 줄 추가</button><span class="ndt-muted">단가는 부가세를 뺀 금액으로 적어요</span></div>' +
          '<details class="qc-paste"><summary>엑셀 표 붙여넣기</summary>' +
            '<p class="ndt-muted">엑셀에서 품목·수량·단가 칸을 골라 복사(Ctrl+C, 맥은 ⌘C)한 뒤 아래 칸에 붙여 넣으세요. 제목 줄·합계 줄은 알아서 건너뛰어요. 표의 품목 칸을 누르고 바로 붙여 넣어도 돼요.</p>' +
            '<textarea class="ndt-in qc-pin" rows="4" aria-label="엑셀에서 복사한 품목표" placeholder="여기에 붙여 넣기"></textarea>' +
            '<p class="qc-pmsg" aria-live="polite"></p><ul class="qc-pv"></ul>' +
            '<div class="ndt-row"><button type="button" class="ndt-btn sm pri qc-padd" disabled>표 아래에 더하기</button><button type="button" class="ndt-btn sm qc-prep" disabled>지금 품목 지우고 넣기</button></div>' +
          '</details>' +
        '</div>' +
        '<div class="qc-sum" role="group" aria-label="합계">' +
          '<div class="qc-line"><span>공급가</span><b class="qc-sup"></b></div>' +
          '<div class="qc-line"><span>부가세 10%</span><b class="qc-vat"></b></div>' +
          '<div class="qc-line qc-adjl"><span>끝자리 정리</span><b class="qc-adj"></b></div>' +
          '<div class="qc-line qc-totl"><span>합계 <small>부가세 포함</small></span><b class="qc-tot"></b></div>' +
          '<label class="qc-unitf"><span>끝자리 처리</span><select class="ndt-in qc-unit">' +
            UNITS.map(function(u, k){ return '<option value="' + u + '">' + UNIT_TXT[k] + '</option>'; }).join('') + '</select></label>' +
        '</div>' +
      '</div>' +
      '<div class="qc-btns ndt-row">' +
        '<button type="button" class="ndt-btn pri qc-print">견적서 인쇄 · PDF 저장</button>' +
        '<button type="button" class="ndt-btn qc-new">새 견적</button>' +
        '<button type="button" class="ndt-btn ghost qc-sample">예시로 되돌리기</button>' +
      '</div>' +
      '<p class="qc-msg" aria-live="polite"><span class="qc-msgt"></span><button type="button" class="ndt-btn sm qc-undo" hidden>되돌리기</button></p>' +
      '<p class="ndt-muted qc-foot"></p>' +
    '</div>' +
    '<div class="qc-sheet" aria-hidden="true"></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.qc-note'), to: $('.qc-to'), date: $('.qc-date'), rows: $('.qc-rows'), add: $('.qc-add'), sup: $('.qc-sup'), vat: $('.qc-vat'),
    adjl: $('.qc-adjl'), adj: $('.qc-adj'), tot: $('.qc-tot'), unit: $('.qc-unit'), pin: $('.qc-pin'), pmsg: $('.qc-pmsg'), pv: $('.qc-pv'),
    padd: $('.qc-padd'), prep: $('.qc-prep'), msgt: $('.qc-msgt'), undo: $('.qc-undo'), sheet: $('.qc-sheet'), foot: $('.qc-foot') };
  function paintFoot(){
    el.foot.textContent = saveOk ? '적은 내용은 이 브라우저에만 자동 저장돼요. 인쇄 창에서 「PDF로 저장」을 고르면 파일로 남아요.'
      : '이 브라우저 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 창을 닫으면 지워지니 「견적서 인쇄 · PDF 저장」으로 남겨 두세요.';
    el.foot.classList.toggle('qc-warn', !saveOk);
  }
  paintFoot();

  function rowHtml(x, k){
    var no = k + 1;
    return '<li class="qc-row" data-id="' + x.id + '">' +
      '<span class="qc-no" aria-hidden="true">' + no + '</span>' +
      '<input class="ndt-in qc-n" maxlength="80" autocomplete="off" aria-label="' + no + '번 품목" placeholder="품목 이름" value="' + NDT.esc(x.n) + '">' +
      '<label class="qc-qf"><span class="qc-lb">수량</span><input class="ndt-in qc-q" inputmode="decimal" autocomplete="off" aria-label="' + no + '번 수량" value="' + NDT.esc(fq(x.q)) + '"></label>' +
      '<label class="qc-pf"><span class="qc-lb">단가</span><input class="ndt-in qc-p" inputmode="decimal" autocomplete="off" aria-label="' + no + '번 단가(부가세 별도)" placeholder="0" value="' + NDT.esc(fp(x.p)) + '"></label>' +
      '<span class="qc-amt"><span class="qc-lb">금액</span><b>' + wonN(amt(x.q, x.p)) + '</b><span class="qc-u">원</span></span>' +
      '<button type="button" class="ndt-btn sm ghost qc-del" aria-label="' + no + '번 줄 지우기">✕</button>' +
    '</li>';
  }
  function sheet(t){
    var list = st.items.filter(function(x){ return x.n.trim() || x.p != null; });
    var body = list.map(function(x, i){
      return '<tr><td class="c">' + (i + 1) + '</td><td>' + NDT.esc(x.n) + '</td><td class="r">' + NDT.esc(fq(x.q)) + '</td><td class="r">' + NDT.esc(fp(x.p)) + '</td><td class="r">' + wonN(amt(x.q, x.p)) + '</td></tr>';
    }).join('') || '<tr><td class="c" colspan="5">품목 없음</td></tr>';
    var adj = t.adj ? '<tr><th>끝자리 정리 <small>(' + UNIT_TXT[UNITS.indexOf(st.unit)] + ')</small></th><td>' + (t.adj > 0 ? '+' : '') + won(t.adj) + '</td></tr>' : '';
    return (hasEx() ? '<p class="qc-s-ex">※ 「(예시)」가 붙은 칸이 남아 있어요. 거래처에 보내기 전에 내 내용으로 고쳐 주세요.</p>' : '') +
      '<div class="qc-s-title">견 적 서</div>' +
      '<div class="qc-s-top"><div class="qc-s-to">' + (st.to.trim() ? '<b>' + NDT.esc(st.to) + '</b>' : '<b class="qc-s-blank"></b> 귀중') + '</div>' +
        '<div class="qc-s-date">견적일 ' + (dateKo(st.date) || '<span class="qc-s-blank"></span>') + '</div></div>' +
      '<p class="qc-s-lead">아래와 같이 견적합니다.</p>' +
      '<div class="qc-s-big"><span>합계 금액 <small>(부가세 포함)</small></span><b>' + won(t.tot) + '</b></div>' +
      '<table class="qc-s-tbl"><thead><tr><th>번호</th><th>품목</th><th>수량</th><th>단가</th><th>금액</th></tr></thead><tbody>' + body + '</tbody></table>' +
      '<p class="qc-s-note">단가·금액은 부가세 별도 금액입니다.</p>' +
      '<table class="qc-s-sum"><tbody><tr><th>공급가</th><td>' + won(t.sup) + '</td></tr><tr><th>부가세 10%</th><td>' + won(t.vat) + '</td></tr>' + adj +
        '<tr class="tot"><th>합계</th><td>' + won(t.tot) + '</td></tr></tbody></table>';
  }
  function renderRows(){ el.rows.innerHTML = st.items.map(rowHtml).join(''); }
  function paint(){
    var t = calc();
    el.sup.textContent = won(t.sup); el.vat.textContent = won(t.vat);
    el.adjl.hidden = !t.adj; el.adj.textContent = (t.adj > 0 ? '+' : '') + won(t.adj);
    el.tot.textContent = won(t.tot);
    el.note.hidden = !hasEx();
    el.sheet.innerHTML = sheet(t);
  }
  function all(){ el.to.value = st.to; el.date.value = st.date; el.unit.value = String(st.unit); renderRows(); paint(); }
  function cell(k, c){ var li = el.rows.children[k], i = li && li.querySelector(c); if (i){ i.focus(); if (i.select) i.select(); } }

  // 알림 한 줄 + 「되돌리기」(지우기·붙여넣기 직후 12초)
  var undoSnap = null, msgTimer = 0;
  function say(text, snap){
    el.msgt.textContent = text; undoSnap = snap || null; el.undo.hidden = !undoSnap;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function(){ el.msgt.textContent = ''; el.undo.hidden = true; undoSnap = null; }, 12000);
  }
  el.undo.addEventListener('click', function(){
    if (!undoSnap) return;
    st.items = undoSnap.map(mk); save(); renderRows(); paint(); say('되돌렸어요.');
  });

  // ── 받는 곳·날짜·끝자리 ──
  el.to.addEventListener('input', function(){ st.to = one(el.to.value, 80); save(); paint(); });
  function onDate(){ st.date = okDate(el.date.value); save(); paint(); }
  el.date.addEventListener('input', onDate); el.date.addEventListener('change', onDate);
  el.unit.addEventListener('change', function(){ var u = Number(el.unit.value); st.unit = UNITS.indexOf(u) >= 0 ? u : 0; save(); paint(); });

  // ── 표 칸 입력 ──
  el.rows.addEventListener('input', function(e){
    var t = e.target, li = t.closest ? t.closest('li') : null; if (!li) return;
    var k = idx(li.getAttribute('data-id')); if (k < 0) return;
    var x = st.items[k], c = t.classList;
    if (c.contains('qc-n')) x.n = one(t.value, 80);
    else if (c.contains('qc-q') || c.contains('qc-p')){
      var isQ = c.contains('qc-q'), raw = t.value.trim(), v = raw === '' ? null : num(raw);
      var bad = raw !== '' && !/^[-+.−]$/.test(raw) && (v == null || Math.abs(v) > (isQ ? QMAX : PMAX));   // 「-」「.」만 친 상태는 쓰는 중
      c.toggle('qc-bad', bad);
      if (bad) t.setAttribute('aria-invalid', 'true'); else t.removeAttribute('aria-invalid');
      x[isQ ? 'q' : 'p'] = bad || v == null ? null : fix(v, isQ ? 3 : 2);
    } else return;
    li.querySelector('.qc-amt b').textContent = wonN(amt(x.q, x.p));
    save(); paint();
  });
  // 칸을 떠나면 숫자를 「89,000」처럼 다시 씀
  el.rows.addEventListener('focusout', function(e){
    var t = e.target, c = t.classList; if (!c || c.contains('qc-bad') || !(c.contains('qc-q') || c.contains('qc-p'))) return;
    var k = idx(t.closest('li').getAttribute('data-id')); if (k < 0) return;
    t.value = c.contains('qc-q') ? fq(st.items[k].q) : fp(st.items[k].p);
  });
  // Enter: 품목 → 수량 → 단가 → 다음 줄(마지막 줄이면 새 줄)
  el.rows.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target; if (t.tagName !== 'INPUT') return;
    var k = idx(t.closest('li').getAttribute('data-id')); if (k < 0) return;
    e.preventDefault();
    if (t.classList.contains('qc-n')) cell(k, '.qc-q');
    else if (t.classList.contains('qc-q')) cell(k, '.qc-p');
    else if (k < st.items.length - 1) cell(k + 1, '.qc-n');
    else addRow();
  });
  el.rows.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.qc-del') : null; if (!b) return;
    var k = idx(b.closest('li').getAttribute('data-id')); if (k < 0) return;
    var before = plain();
    if (st.items.length > 1) st.items.splice(k, 1); else st.items = [mk({ q: 1 })];
    save(); renderRows(); paint();
    if (e.detail === 0){ var dels = el.rows.querySelectorAll('.qc-del'); (dels[Math.min(k, dels.length - 1)] || el.add).focus(); }
    say((k + 1) + '번 줄을 지웠어요.', before);
  });
  function addRow(){
    if (st.items.length >= MAXN){ say('줄은 ' + MAXN + '개까지 넣을 수 있어요.'); return; }
    st.items.push(mk({ q: 1 })); save(); renderRows(); paint(); cell(st.items.length - 1, '.qc-n');
  }
  el.add.addEventListener('click', addRow);

  // ── 표 칸에 바로 붙여넣기: 여러 칸·여러 줄이면 엑셀처럼 그 줄부터 아래로 채움 ──
  el.rows.addEventListener('paste', function(e){
    var t = e.target, c = t.classList; if (!c || !(c.contains('qc-n') || c.contains('qc-q') || c.contains('qc-p'))) return;
    var cd = e.clipboardData; if (!cd) return;
    var text = String(cd.getData('text/plain') || '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!/[\t\n]/.test(text)) return;                          // 한 칸짜리는 보통 붙여넣기
    e.preventDefault();
    var k = idx(t.closest('li').getAttribute('data-id')); if (k < 0) return;
    var field = c.contains('qc-n') ? 'n' : c.contains('qc-q') ? 'q' : 'p', rows = cells(text), before = plain(), put = 0, list;
    if (rows.length && rows.every(function(r){ return r.length === 1; })){
      // 세로 한 줄(같은 칸 여러 개) → 지금 칸부터 아래로
      list = rows.map(function(r){ return r[0]; });
      list.forEach(function(v, i){
        var j = k + i; if (j >= MAXN) return;
        if (j >= st.items.length) st.items.push(mk({ q: 1 }));
        var x = st.items[j];
        if (field === 'n') x.n = one(v, 80); else x[field] = lim(num(v), field === 'q' ? QMAX : PMAX, field === 'q' ? 3 : 2);
        put++;
      });
    } else if (field !== 'n' && rows.every(function(r){ return r.every(function(v){ return !String(v).trim() || num(v) != null; }); })){
      // 숫자만 여러 칸(예: 수량·단가)을 수량·단가 칸에 → 엑셀처럼 지금 칸부터 오른쪽으로 채움. 품목 이름은 그대로 둠
      var order = field === 'q' ? ['q', 'p'] : ['p'];
      list = rows;
      list.forEach(function(r, i){
        var j = k + i; if (j >= MAXN) return;
        if (j >= st.items.length) st.items.push(mk({ q: 1 }));
        var x = st.items[j];
        order.forEach(function(f, c){ var v = String(r[c] == null ? '' : r[c]).trim(); if (v) x[f] = lim(num(v), f === 'q' ? QMAX : PMAX, f === 'q' ? 3 : 2); });
        put++;
      });
    } else {
      list = readTable(text).items;
      list.forEach(function(it, i){
        var j = k + i; if (j >= MAXN) return;
        if (j >= st.items.length) st.items.push(mk({ q: 1 }));
        var x = st.items[j]; if (it.n || !x.n.trim()) x.n = it.n; x.q = it.q; x.p = it.p; put++;   // 붙여 넣은 줄에 이름이 없으면 원래 이름을 지우지 않음
      });
    }
    if (!put){ say(list.length ? '줄은 ' + MAXN + '개까지 넣을 수 있어요.' : '붙여 넣은 내용에서 품목을 찾지 못했어요.'); return; }
    save(); renderRows(); paint(); cell(k, '.qc-' + field);
    say('붙여 넣은 ' + put + '줄을 ' + (k + 1) + '번 줄부터 채웠어요.' + (put < list.length ? ' (' + MAXN + '줄까지만)' : ''), before);
  });

  // ── 「엑셀 표 붙여넣기」 칸 ──
  var pending = null;
  function clearPaste(){ el.pin.value = ''; pending = null; el.pmsg.textContent = ''; el.pv.innerHTML = ''; el.padd.disabled = el.prep.disabled = true; }
  el.pin.addEventListener('input', function(){
    pending = el.pin.value.trim() ? readTable(el.pin.value) : null;
    var ok = !!(pending && pending.items.length);
    el.padd.disabled = el.prep.disabled = !ok;
    if (!pending){ el.pmsg.textContent = ''; el.pv.innerHTML = ''; return; }
    if (!ok){ el.pmsg.textContent = '품목을 찾지 못했어요. 엑셀에서 품목·수량·단가 칸을 골라 복사해 주세요.'; el.pv.innerHTML = ''; return; }
    el.pmsg.textContent = pending.items.length + '줄을 찾았어요' + (pending.skipped ? ' · 제목·합계 줄 ' + pending.skipped + '개는 건너뜀' : '') + (pending.more ? ' · ' + MAXN + '줄까지만' : '') + '.';
    el.pv.innerHTML = pending.items.slice(0, 5).map(function(x){
      return '<li><span>' + NDT.esc(x.n || '(이름 없음)') + '</span><b>' + NDT.esc(fq(x.q)) + ' × ' + NDT.esc(fp(x.p) || '0') + ' = ' + wonN(amt(x.q, x.p)) + '원</b></li>';
    }).join('') + (pending.items.length > 5 ? '<li class="qc-pvmore">… 외 ' + (pending.items.length - 5) + '줄</li>' : '');
  });
  el.padd.addEventListener('click', function(){
    if (!pending || !pending.items.length) return;
    var before = plain();
    if (st.items.length === 1 && isEmpty(st.items[0])) st.items = [];
    var add = pending.items.slice(0, Math.max(0, MAXN - st.items.length));
    st.items = st.items.concat(add.map(mk));
    if (!st.items.length) st.items = [mk({ q: 1 })];
    var n = pending.items.length; clearPaste(); save(); renderRows(); paint();
    say('엑셀 표 ' + add.length + '줄을 표 아래에 더했어요.' + (add.length < n ? ' (' + MAXN + '줄까지만)' : ''), before);
  });
  el.prep.addEventListener('click', function(){
    var b = el.prep;
    NDT.confirm2(b, '한 번 더 누르면 바꿔요', function(){
      if (!pending || !pending.items.length) return;
      var before = plain();
      st.items = pending.items.map(mk); clearPaste(); save(); renderRows(); paint();
      say('지금 품목을 지우고 엑셀 표 ' + st.items.length + '줄을 넣었어요.', before);
    });
  });

  // ── 인쇄 · 새 견적 · 예시로 되돌리기 ──
  $('.qc-print').addEventListener('click', function(){
    paint();
    if (hasEx()) say('「(예시)」가 붙은 칸이 그대로 인쇄돼요 — 인쇄 미리 보기 맨 위 빨간 줄을 보고, 고친 뒤 다시 인쇄하세요.');
    NDT.print(root);
  });
  $('.qc-new').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 비워요', function(){ st = blank(); save(); clearPaste(); all(); say('새 견적을 시작해요. 받는 곳과 품목을 적어 주세요.'); });
  });
  $('.qc-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); clearPaste(); all(); say('예시로 되돌렸어요.'); });
  });
  // 같은 도구를 다른 창(탭)에서 고치면 이 창도 그 내용으로 — 열어 둔 옛 창에서 적다가 새 내용을 덮어쓰지 않게
  store.onChange(function(v){
    var a = document.activeElement, keep = null;
    if (a && root.contains(a) && a.closest('.qc-row')){
      var li = a.closest('.qc-row'), f = ['qc-n', 'qc-q', 'qc-p', 'qc-del'].filter(function(c){ return a.classList.contains(c); })[0];
      keep = { k: Array.prototype.indexOf.call(el.rows.children, li), f: f, s: a.selectionStart, e: a.selectionEnd };
    }
    st = fromSaved(v); all(); say('다른 창에서 고친 내용으로 바꿨어요.');
    if (keep && keep.f){   // 줄을 다시 그려도 적던 칸·커서 자리 그대로(줄이 줄었으면 마지막 줄)
      var row = el.rows.children[Math.min(keep.k, el.rows.children.length - 1)], t = row && row.querySelector('.' + keep.f);
      if (t){ t.focus(); if (keep.s != null && t.setSelectionRange) try { t.setSelectionRange(Math.min(keep.s, t.value.length), Math.min(keep.e, t.value.length)); } catch(x){} }
    }
  });

  all();
});
