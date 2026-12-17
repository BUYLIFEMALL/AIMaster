/* 단가·마진 계산기 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   두 방향: ① 원가+판매가 → 개당 이익 · 마진율(판매가 기준) · 원가 대비 이익률(마크업)
           ② 원가+목표 마진율 → 판매가(끝자리 올림: 그대로·10·100·1,000원) — 올린 뒤 실제 마진율도 다시 보여 줌
   판매가의 부가세: 포함(1.1로 나눠 계산) · 별도 · 없음(면세 등) · 카드·배달앱 수수료 %(손님이 낸 돈 기준) · 개당 배송·포장비 빼기
   품목 목록에 저장해 여러 개 비교(마진율 낮은 순) · 「8만9천」「1.2만」「3.3%」 같은 입력도 읽음 · 이 브라우저에만 저장 · 예시로 되돌리기
   계산식: 부가세 뺀 판매가 P, 손님이 내는 돈 G(=P×1.1 또는 P), 수수료 = G×수수료%, 이익 = P − 원가 − 수수료 − 배송·포장비
           마진율 = 이익 ÷ P · 원가 대비 이익률 = 이익 ÷ 원가 · ② P = (원가+배송·포장비) ÷ (1 − 마진율 − 수수료%×G/P) */
NDT.register('margin-calculator', function(root, NDT){
  var store = NDT.store('margin-calculator');
  var EX = '(예시)', MAXN = 60, AMAX = 1e10;
  var UNITS = [1, 10, 100, 1000], UNIT_TXT = ['그대로(1원 단위)', '10원 단위로 올림', '100원 단위로 올림', '1,000원 단위로 올림'];
  var VATS = ['in', 'ex', 'none'], VAT_TXT = { 'in': '판매가에 부가세 포함', 'ex': '판매가는 부가세 별도', 'none': '부가세 없음(면세 등)' };
  var VAT_SHORT = { 'in': '부가세 포함', 'ex': '부가세 별도', 'none': '부가세 없음' };
  var MUL = { '억': 1e8, '천만': 1e7, '백만': 1e6, '만': 1e4, '천': 1e3, '백': 1e2 };

  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  // 숫자 읽기 — 쉼표·₩·원·%·전각 숫자 · 「10만」「8만9천」「1.2만」「3만5000원」 · 못 읽으면 null
  // 한글 숫자 — 「만원」「오천」「삼만오천원」「천오백」도 읽음(숫자 읽기가 실패했을 때만)
  var HD = { '영': 0, '공': 0, '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '륙': 6, '칠': 7, '팔': 8, '구': 9 }, HS = { '십': 10, '백': 100, '천': 1000 }, HB = { '만': 1e4, '억': 1e8 };
  function hangul(v){
    var s = String(v == null ? '' : v).replace(/[\s,%％]/g, '').replace(/(원|개|퍼센트|프로)$/, ''), neg = /^[-−]/.test(s); s = s.replace(/^[-+−]/, '');
    if (!s || !/^(?:\d+(?:\.\d+)?|[영공일이삼사오육륙칠팔구십백천만억])+$/.test(s) || !/[영공일이삼사오육륙칠팔구십백천만억]/.test(s)) return null;
    var tok = s.match(/\d+(?:\.\d+)?|./g), tot = 0, sec = 0, cur = null, ps = Infinity, pb = Infinity;
    for (var i = 0; i < tok.length; i++){
      var t = tok[i];
      if (/\d/.test(t) || t in HD){ if (cur != null) return null; cur = /\d/.test(t) ? parseFloat(t) : HD[t]; }
      else if (t in HS){ if (HS[t] >= ps) return null; sec += (cur == null ? 1 : cur) * HS[t]; cur = null; ps = HS[t]; }
      else { if (HB[t] >= pb) return null; sec += cur || 0; if (!sec) sec = 1; tot += sec * HB[t]; sec = 0; cur = null; ps = Infinity; pb = HB[t]; }
    }
    tot += sec + (cur || 0);
    return isFinite(tot) ? (neg ? -tot : tot) : null;
  }
  function num(v){ var n = num0(v); return n != null ? n : (typeof v === 'number' ? null : hangul(v)); }
  function num0(v){
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v)
      .replace(/[０-９．]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[−–－]/g, '-').replace(/[\s,，%％]/g, '').replace(/^([-+]?)[₩￦\\]/, '$1');
    if (!s) return null;
    var m = /^([-+]?)(\d+\.?\d*|\.\d+)(억|천만|백만|만|천|백)?([가-힣a-zA-Z]{0,3})$/.exec(s);
    if (m){ var n = parseFloat(m[2]) * (m[3] ? MUL[m[3]] : 1); return isFinite(n) ? (m[1] === '-' ? -n : n) : null; }
    var c = /^([-+]?)((?:\d+(?:\.\d+)?(?:억|천만|백만|만|천|백))+)(\d+)?([가-힣a-zA-Z]{0,3})$/.exec(s);
    if (!c) return null;
    var tot = 0, prev = Infinity, re = /(\d+(?:\.\d+)?)(억|천만|백만|만|천|백)/g, p;
    while ((p = re.exec(c[2]))){ var u = MUL[p[2]]; if (u >= prev) return null; prev = u; tot += parseFloat(p[1]) * u; }
    if (c[3]){ if (+c[3] >= prev) return null; tot += +c[3]; }
    return isFinite(tot) ? (c[1] === '-' ? -tot : tot) : null;
  }
  function r2(n){ return Math.round(n * 100) / 100; }
  function wonN(n){ n = Math.round(n); return (n < 0 ? '−' : '') + NDT.won(Math.abs(n)); }
  function won(n){ return wonN(n) + '원'; }
  function pct(x){ if (x == null || !isFinite(x)) return '—'; var v = Math.round(x * 1000) / 10; return (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%'; }
  function fmtIn(n){ return n == null ? '' : n.toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }
  function vk(x){ return x === 1.1 ? 1.1 : 1; }

  // ── 계산 ──
  // 값 읽기: 금액 칸은 0 이상 AMAX 이하, % 칸은 0 이상 100 미만
  function amt(raw){ var v = num(raw); return v == null || v < 0 || v > AMAX ? null : v; }
  function rate(raw, max){ var v = num(raw); return v == null || v < 0 || v >= (max || 100) ? null : v / 100; }
  function opt(raw){ return String(raw == null ? '' : raw).trim() === '' ? 0 : amt(raw); }
  function optRate(raw){ return String(raw == null ? '' : raw).trim() === '' ? 0 : rate(raw); }
  // 판매가(입력한 그대로)와 부가세 방식 → 숫자들
  function metrics(c, price, vat, f, s){
    var k = vat === 'none' ? 1 : 1.1;
    var P = vat === 'in' ? price / 1.1 : price, G = P * k;
    var fee = G * f, profit = P - c - fee - s;
    return { G: G, P: P, tax: G - P, fee: fee, ship: s, cost: c, profit: profit, margin: P > 0 ? profit / P : null, markup: c > 0 ? profit / c : null };
  }
  // ② 목표 마진율 → 부가세 뺀 판매가 P → 화면에 보일 판매가(포함이면 ×1.1) → 끝자리 올림
  function solve(c, m, vat, f, s, unit){
    var k = vat === 'none' ? 1 : 1.1, den = 1 - m - k * f;
    if (den <= 0) return { bad: true };
    var P = (c + s) / den, shown = vat === 'in' ? P * 1.1 : P;
    var u = UNITS.indexOf(unit) >= 0 ? unit : 1;
    var up = Math.ceil(r2(shown) / u - 1e-9) * u;   // 계산값 12,000.0000001 이 12,010 으로 튀지 않게
    return { raw: shown, price: up };
  }
  function itemMetrics(x){ return metrics(x.c, x.p, x.vat, x.f, x.s); }

  // ── 상태 ──
  function mkItem(x){
    x = x || {};
    return { id: NDT.uid(), n: one(x.n, 60), c: amt(x.c) || 0, p: amt(x.p) || 0, vat: VATS.indexOf(x.vat) >= 0 ? x.vat : 'in',
      f: (function(v){ return v == null ? 0 : v; })(rate(x.f == null ? 0 : x.f * 100)), s: amt(x.s) || 0 };
  }
  function sample(){
    return {
      mode: 1,
      cur: { n: EX + ' 수제 쿠키 세트', c: '4,200', p: '9,900', m: '35', vat: 'in', f: '3.3', s: '800', unit: 100 },
      items: [
        { n: EX + ' 아메리카노', c: 1100, p: 4500, vat: 'in', f: 0.015, s: 150 },
        { n: EX + ' 배달 도시락', c: 5800, p: 11000, vat: 'in', f: 0.12, s: 600 },
        { n: EX + ' 사무용 의자(납품)', c: 62000, p: 89000, vat: 'ex', f: 0, s: 3000 }
      ].map(mkItem)
    };
  }
  function blankCur(vat, unit){ return { n: '', c: '', p: '', m: '', vat: vat || 'in', f: '', s: '', unit: unit || 100 }; }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.cur || !Array.isArray(s.items)) return sample();
    var c = s.cur;
    return {
      mode: s.mode === 2 ? 2 : 1,
      cur: { n: one(c.n, 60), c: one(c.c, 30), p: one(c.p, 30), m: one(c.m, 12), vat: VATS.indexOf(c.vat) >= 0 ? c.vat : 'in', f: one(c.f, 12), s: one(c.s, 30), unit: UNITS.indexOf(c.unit) >= 0 ? c.unit : 100 },
      items: s.items.slice(0, MAXN).filter(function(x){ return x && typeof x === 'object'; }).map(function(x){ var y = mkItem(x); y.f = typeof x.f === 'number' && x.f >= 0 && x.f < 1 ? x.f : 0; return y; })
    };
  }
  var st = fromSaved(store.get(null)), saveOk = true;
  function plainItems(){ return st.items.map(function(x){ return { n: x.n, c: x.c, p: x.p, vat: x.vat, f: x.f, s: x.s }; }); }
  function save(){ var ok = store.set({ v: 1, mode: st.mode, cur: st.cur, items: plainItems() }); if (ok !== saveOk){ saveOk = ok; paintFoot(); } }
  function hasEx(){ return st.cur.n.indexOf(EX) >= 0 || st.items.some(function(x){ return x.n.indexOf(EX) >= 0; }); }

  // ── 화면 ──
  root.innerHTML =
    '<div class="mc">' +
      '<p class="mc-note"><b>예시</b><span>「(예시)」가 붙은 품목은 연습용이에요. 숫자를 내 것으로 바꾸거나 「칸 비우기」로 시작하세요.</span></p>' +
      '<div class="mc-tabs" role="group" aria-label="계산 방향">' +
        '<button type="button" class="mc-tab" data-mode="1" aria-pressed="true"><b>판매가</b>로 마진 보기</button>' +
        '<button type="button" class="mc-tab" data-mode="2" aria-pressed="false"><b>목표 마진</b>으로 판매가 정하기</button>' +
      '</div>' +
      '<label class="mc-f"><span class="ndt-k">품목 이름</span><input class="ndt-in mc-n" maxlength="60" autocomplete="off" placeholder="예: 수제 쿠키 세트"></label>' +
      '<div class="mc-grid">' +
        '<label class="mc-f"><span class="ndt-k">원가 <small>개당 · 부가세 뺀 매입가</small></span><input class="ndt-in mc-num mc-c" inputmode="decimal" autocomplete="off" placeholder="0"></label>' +
        '<label class="mc-f mc-pf"><span class="ndt-k">판매가 <small class="mc-pvat">개당</small></span><input class="ndt-in mc-num mc-p" inputmode="decimal" autocomplete="off" placeholder="0"></label>' +
        '<label class="mc-f mc-mf" hidden><span class="ndt-k">목표 마진율 <small>판매가 기준 %</small></span><input class="ndt-in mc-num mc-m" inputmode="decimal" autocomplete="off" placeholder="예: 30"></label>' +
      '</div>' +
      '<label class="mc-f"><span class="ndt-k">판매가의 부가세</span><select class="ndt-in mc-vat">' +
        VATS.map(function(v){ return '<option value="' + v + '">' + VAT_TXT[v] + '</option>'; }).join('') + '</select></label>' +
      '<div class="mc-grid">' +
        '<label class="mc-f"><span class="ndt-k">카드·배달앱 수수료 <small>%</small></span><input class="ndt-in mc-num mc-fee" inputmode="decimal" autocomplete="off" placeholder="없으면 비워 두기"></label>' +
        '<label class="mc-f"><span class="ndt-k">배송·포장비 <small>개당</small></span><input class="ndt-in mc-num mc-s" inputmode="decimal" autocomplete="off" placeholder="없으면 비워 두기"></label>' +
      '</div>' +
      '<label class="mc-f mc-uf" hidden><span class="ndt-k">판매가 끝자리</span><select class="ndt-in mc-unit">' +
        UNITS.map(function(u, k){ return '<option value="' + u + '">' + UNIT_TXT[k] + '</option>'; }).join('') + '</select></label>' +
      '<p class="mc-err" aria-live="polite"></p>' +
      '<section class="mc-out" aria-label="계산 결과">' +
        '<div class="mc-price" hidden><span class="mc-plb">이 값으로 팔면 돼요</span><b class="mc-pv"></b><span class="mc-praw"></span></div>' +
        '<div class="mc-cards">' +
          '<div class="mc-card mc-k-profit"><span>개당 이익</span><b class="mc-profit">—</b></div>' +
          '<div class="mc-card mc-k-margin"><span>마진율 <small>판매가 기준</small></span><b class="mc-margin">—</b></div>' +
          '<div class="mc-card mc-k-markup"><span>원가 대비 이익률 <small>마크업</small></span><b class="mc-markup">—</b></div>' +
        '</div>' +
        '<p class="mc-explain"></p>' +
        '<details class="mc-bd"><summary>어떻게 계산했나요?</summary><dl class="mc-dl"></dl></details>' +
      '</section>' +
      '<div class="ndt-row mc-btns">' +
        '<button type="button" class="ndt-btn pri mc-save">목록에 저장</button>' +
        '<button type="button" class="ndt-btn mc-clear">칸 비우기</button>' +
      '</div>' +
      '<p class="mc-msg" aria-live="polite"></p>' +
      '<section class="mc-lsec" aria-label="저장한 품목 비교">' +
        '<div class="mc-lhead"><h3 class="mc-lt">저장한 품목 <span class="mc-lc"></span></h3><span class="ndt-muted">마진율 낮은 순</span></div>' +
        '<ol class="mc-list"></ol>' +
        '<p class="mc-empty ndt-muted" hidden>아직 저장한 품목이 없어요. 위에서 계산한 뒤 「목록에 저장」을 누르면 여기서 비교돼요.</p>' +
      '</section>' +
      '<div class="ndt-row mc-btns2">' +
        '<button type="button" class="ndt-btn sm ghost mc-sample">예시로 되돌리기</button>' +
        '<button type="button" class="ndt-btn sm ghost mc-lclear">목록 비우기</button>' +
      '</div>' +
      '<p class="ndt-muted mc-foot"></p>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.mc-note'), tabs: root.querySelectorAll('.mc-tab'), n: $('.mc-n'), c: $('.mc-c'), p: $('.mc-p'), m: $('.mc-m'), pf: $('.mc-pf'), mf: $('.mc-mf'),
    pvat: $('.mc-pvat'), vat: $('.mc-vat'), fee: $('.mc-fee'), s: $('.mc-s'), uf: $('.mc-uf'), unit: $('.mc-unit'), err: $('.mc-err'),
    price: $('.mc-price'), pv: $('.mc-pv'), praw: $('.mc-praw'), profit: $('.mc-profit'), margin: $('.mc-margin'), markup: $('.mc-markup'),
    kp: $('.mc-k-profit'), explain: $('.mc-explain'), dl: $('.mc-dl'), save: $('.mc-save'), clear: $('.mc-clear'), msg: $('.mc-msg'),
    list: $('.mc-list'), lc: $('.mc-lc'), empty: $('.mc-empty'), sample: $('.mc-sample'), lclear: $('.mc-lclear'), foot: $('.mc-foot') };
  var FIELDS = { n: el.n, c: el.c, p: el.p, m: el.m, f: el.fee, s: el.s };

  function paintFoot(){
    el.foot.textContent = saveOk ? '넣은 숫자와 목록은 이 브라우저에만 저장돼요(다른 사람·다른 기기에는 안 보여요).'
      : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 창을 닫으면 지워져요.';
    el.foot.classList.toggle('mc-warn', !saveOk);
  }
  paintFoot();

  var msgT = 0;
  function say(t){ el.msg.textContent = t; clearTimeout(msgT); msgT = setTimeout(function(){ el.msg.textContent = ''; }, 8000); }

  // 지금 칸으로 계산 → { ok, err, m(metrics), price(②의 판매가), raw }
  function current(){
    var cu = st.cur, c = amt(cu.c), f = optRate(cu.f), s = opt(cu.s), errs = [];
    var cRaw = String(cu.c).trim();
    if (cRaw !== '' && c == null) errs.push('원가를 숫자로 적어 주세요');
    if (f == null) errs.push('수수료는 0~99 사이 %로 적어 주세요');
    if (s == null) errs.push('배송·포장비를 숫자로 적어 주세요');
    if (st.mode === 1){
      var pRaw = String(cu.p).trim(), p = amt(cu.p);
      if (pRaw !== '' && (p == null || p === 0)) errs.push('판매가를 0보다 큰 숫자로 적어 주세요');
      if (errs.length) return { err: errs.join(' · ') };
      if (cRaw === '' || pRaw === '') return { wait: true };
      return { ok: true, m: metrics(c, p, cu.vat, f, s), price: p };
    }
    var mRaw = String(cu.m).trim(), mv = num(cu.m);
    var mr = mv == null || mv >= 100 || mv <= -100 ? null : mv / 100;
    if (mRaw !== '' && mr == null) errs.push('목표 마진율은 100보다 작은 %로 적어 주세요');
    if (errs.length) return { err: errs.join(' · ') };
    if (cRaw === '' || mRaw === '') return { wait: true };
    var sv = solve(c, mr, cu.vat, f, s, cu.unit);
    if (sv.bad) return { err: '수수료 ' + pct(f * (cu.vat === 'none' ? 1 : 1.1)) + '를 떼고 나면 마진율 ' + pct(mr) + '는 나올 수 없어요. 목표를 낮춰 주세요.' };
    if (sv.price > AMAX) return { err: '판매가가 너무 커요. 숫자를 확인해 주세요.' };
    return { ok: true, m: metrics(c, sv.price, cu.vat, f, s), price: sv.price, raw: sv.raw, target: mr };
  }

  function paint(){
    var cu = st.cur, r = current(), two = st.mode === 2;
    el.note.hidden = !hasEx();
    el.pf.hidden = two; el.mf.hidden = !two; el.uf.hidden = !two;
    for (var i = 0; i < el.tabs.length; i++) el.tabs[i].setAttribute('aria-pressed', String(+el.tabs[i].getAttribute('data-mode') === st.mode));
    el.pvat.textContent = '개당 · ' + VAT_SHORT[cu.vat];
    el.err.textContent = r.err || '';
    el.save.disabled = !r.ok;
    var mm = r.ok ? r.m : null;
    el.price.hidden = !two;
    if (two){
      el.pv.textContent = r.ok ? won(r.price) : '—';
      el.praw.textContent = r.ok ? VAT_SHORT[cu.vat] + (Math.abs(r.raw - r.price) >= 0.005 ? ' · 계산값 ' + won(Math.ceil(r2(r.raw))) + '에서 끝자리 올림' : '') : '원가와 목표 마진율을 넣으면 판매가가 나와요';
    }
    el.profit.textContent = mm ? won(mm.profit) : '—';
    el.margin.textContent = mm ? pct(mm.margin) : '—';
    el.markup.textContent = mm ? (mm.markup == null ? '원가 0원' : pct(mm.markup)) : '—';
    el.kp.classList.toggle('mc-loss', !!(mm && Math.round(mm.profit) < 0));
    el.margin.parentNode.classList.toggle('mc-loss', !!(mm && Math.round(mm.profit) < 0));
    if (!mm){
      el.explain.textContent = r.err ? '' : (two ? '원가와 목표 마진율을 넣어 주세요.' : '원가와 판매가를 넣어 주세요.');
      el.dl.innerHTML = '';
      return;
    }
    var ex;
    if (Math.round(mm.profit) < 0) ex = '팔수록 개당 ' + won(-mm.profit) + '씩 손해예요. 판매가를 올리거나 원가·수수료를 줄여야 해요.';
    else if (mm.markup == null) ex = '원가가 0원이라 원가 대비 이익률은 셀 수 없어요.';
    else ex = '마진율은 판매가(부가세 뺀 값) 중 이익이 차지하는 몫, 원가 대비 이익률은 원가에 이익을 몇 % 붙였는지예요. 같은 이익이라도 두 숫자는 달라요(' + pct(mm.margin) + ' ≠ ' + pct(mm.markup) + ').';
    if (two && r.target != null && Math.abs(mm.margin - r.target) >= 0.0005) ex += ' 끝자리를 올려서 실제 마진율은 목표(' + pct(r.target) + ')보다 조금 높아요.';
    el.explain.textContent = ex;
    var rows = [];
    if (cu.vat !== 'none') rows.push(['손님이 내는 돈', won(mm.G)], ['− 부가세(나라에 낼 몫)', won(mm.tax)]);
    rows.push(['= 부가세 뺀 판매가', won(mm.P)], ['− 원가', won(mm.cost)]);
    if (mm.fee) rows.push(['− 수수료(손님이 낸 돈 × ' + pct(num(cu.f) / 100) + ')', won(mm.fee)]);
    if (mm.ship) rows.push(['− 배송·포장비', won(mm.ship)]);
    rows.push(['= 개당 이익', won(mm.profit)]);
    el.dl.innerHTML = rows.map(function(x, k){ return '<div class="mc-dr' + (k === rows.length - 1 ? ' mc-dt' : '') + '"><dt>' + NDT.esc(x[0]) + '</dt><dd>' + NDT.esc(x[1]) + '</dd></div>'; }).join('');
  }

  function sorted(){
    return st.items.map(function(x){ return { x: x, m: itemMetrics(x) }; })
      .sort(function(a, b){ var ma = a.m.margin == null ? -Infinity : a.m.margin, mb = b.m.margin == null ? -Infinity : b.m.margin; return ma - mb; });
  }
  function renderList(){
    var L = sorted();
    el.lc.textContent = L.length ? L.length + '개' : '';
    el.empty.hidden = L.length > 0;
    el.lclear.hidden = !L.length;
    el.list.innerHTML = L.map(function(o, i){
      var x = o.x, m = o.m, loss = Math.round(m.profit) < 0;
      var sub = '원가 ' + wonN(x.c) + ' · 판매가 ' + wonN(x.p) + '(' + VAT_SHORT[x.vat] + ')' + (x.f ? ' · 수수료 ' + pct(x.f) : '') + (x.s ? ' · 배송·포장 ' + wonN(x.s) : '');
      return '<li class="mc-item' + (loss ? ' mc-loss' : '') + '" data-id="' + x.id + '">' +
        '<span class="mc-rank" aria-hidden="true">' + (i + 1) + '</span>' +
        '<button type="button" class="mc-open" aria-label="' + NDT.esc(x.n || '이름 없는 품목') + ' 계산기로 불러오기">' +
          '<span class="mc-in">' + NDT.esc(x.n || '이름 없는 품목') + '</span><span class="mc-is">' + NDT.esc(sub) + '</span></button>' +
        '<span class="mc-iv"><b class="mc-im">' + pct(m.margin) + '</b><span class="mc-ip">' + (loss ? '손해 ' + wonN(-m.profit) : '이익 ' + wonN(m.profit)) + '원</span></span>' +
        '<button type="button" class="ndt-btn sm ghost mc-del" aria-label="' + NDT.esc(x.n || '이름 없는 품목') + ' 지우기">✕</button>' +
      '</li>';
    }).join('');
  }
  function fill(){
    el.n.value = st.cur.n; el.c.value = st.cur.c; el.p.value = st.cur.p; el.m.value = st.cur.m;
    el.fee.value = st.cur.f; el.s.value = st.cur.s; el.vat.value = st.cur.vat; el.unit.value = String(st.cur.unit);
  }
  function all(){ fill(); paint(); renderList(); }
  all();

  // ── 입력 ──
  Object.keys(FIELDS).forEach(function(k){
    var inp = FIELDS[k];
    inp.addEventListener('input', function(){
      st.cur[k] = one(inp.value, k === 'n' ? 60 : 30);
      if (inp.classList.contains('mc-num')){
        var raw = inp.value.trim(), bad = raw !== '' && !/^[-+.−]$/.test(raw) && num(raw) == null;
        inp.classList.toggle('mc-bad', bad);
        if (bad) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
      }
      save(); paint();
    });
    // 칸을 떠나면 「89,000」처럼 다시 씀(못 읽는 글은 그대로 두고 빨간 테두리)
    if (inp.classList.contains('mc-num')) inp.addEventListener('blur', function(){
      var v = num(inp.value); if (v == null || inp.value.trim() === '') return;
      var t = fmtIn(r2(v)); if (t !== inp.value){ inp.value = t; st.cur[k] = t; save(); }
    });
    inp.addEventListener('keydown', function(e){
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      e.preventDefault(); if (!el.save.disabled) saveItem();
    });
  });
  el.vat.addEventListener('change', function(){ st.cur.vat = VATS.indexOf(el.vat.value) >= 0 ? el.vat.value : 'in'; save(); paint(); });
  el.unit.addEventListener('change', function(){ var u = Number(el.unit.value); st.cur.unit = UNITS.indexOf(u) >= 0 ? u : 100; save(); paint(); });

  // 방향 바꾸기 — 지금 결과를 다른 쪽 칸에 이어 줌(②의 판매가 → ①의 판매가 칸 · ①의 마진율 → ②의 목표 칸)
  function setMode(md){
    if (md === st.mode) return;
    var r = current();
    if (r.ok){
      if (md === 1) st.cur.p = fmtIn(r.price);
      else if (r.m.margin != null && r.m.margin > -1 && r.m.margin < 1) st.cur.m = String(Math.round(r.m.margin * 1000) / 10);
    }
    st.mode = md; save(); fill(); paint();
    NDT.say(md === 1 ? '판매가로 마진 보기' : '목표 마진으로 판매가 정하기');
  }
  for (var t = 0; t < el.tabs.length; t++) el.tabs[t].addEventListener('click', function(){ setMode(+this.getAttribute('data-mode')); });

  // ── 목록에 저장 — 같은 이름이 있으면 고쳐 저장 ──
  function saveItem(){
    var r = current(); if (!r.ok) return;
    var cu = st.cur, name = one(cu.n, 60).trim();
    if (!name){ var k = 1; while (st.items.some(function(x){ return x.n === '품목 ' + k; })) k++; name = '품목 ' + k; cu.n = name; el.n.value = name; }
    var item = mkItem({ n: name, c: amt(cu.c), p: r.price, vat: cu.vat, s: opt(cu.s) }); item.f = optRate(cu.f) || 0;
    var at = -1; st.items.forEach(function(x, i){ if (x.n === name) at = i; });
    if (at >= 0){ item.id = st.items[at].id; st.items[at] = item; }
    else {
      if (st.items.length >= MAXN){ say('목록은 ' + MAXN + '개까지 저장돼요. 안 쓰는 품목을 지워 주세요.'); return; }
      st.items.push(item);
    }
    save(); paint(); renderList();
    var rank = 0; sorted().forEach(function(o, i){ if (o.x.id === item.id) rank = i + 1; });
    say((at >= 0 ? '같은 이름이 있어 고쳐 저장했어요: ' : '목록에 저장했어요: ') + name + ' · 마진율 ' + pct(r.m.margin) + ' (낮은 순 ' + rank + '번째)');
  }
  el.save.addEventListener('click', saveItem);
  el.clear.addEventListener('click', function(){
    st.cur = blankCur(st.cur.vat, st.cur.unit); save(); fill(); paint();
    [el.c, el.p, el.m, el.fee, el.s].forEach(function(i){ i.classList.remove('mc-bad'); i.removeAttribute('aria-invalid'); });
    el.n.focus(); say('칸을 비웠어요. 목록은 그대로예요.');
  });

  // ── 목록: 불러오기 · 지우기(두 번 눌러 확인) ──
  el.list.addEventListener('click', function(e){
    var li = e.target.closest ? e.target.closest('.mc-item') : null; if (!li) return;
    var id = li.getAttribute('data-id'), x = null, at = -1;
    st.items.forEach(function(y, i){ if (y.id === id){ x = y; at = i; } });
    if (!x) return;
    var del = e.target.closest('.mc-del');
    if (del){
      NDT.confirm2(del, '지울까요?', function(){ st.items.splice(at, 1); save(); paint(); renderList(); say('목록에서 지웠어요: ' + (x.n || '이름 없는 품목')); });
      return;
    }
    if (e.target.closest('.mc-open')){
      st.mode = 1;
      st.cur = { n: x.n, c: fmtIn(x.c), p: fmtIn(x.p), m: st.cur.m, vat: x.vat, f: x.f ? String(r2(x.f * 100)) : '', s: x.s ? fmtIn(x.s) : '', unit: st.cur.unit };
      save(); fill(); paint();
      el.p.focus();
      say('불러왔어요: ' + (x.n || '이름 없는 품목') + ' — 숫자를 고친 뒤 「목록에 저장」을 누르면 덮어써요.');
    }
  });
  el.sample.addEventListener('click', function(){
    NDT.confirm2(el.sample, '한 번 더 누르면 예시로', function(){ st = sample(); save(); all(); say('예시로 되돌렸어요.'); });
  });
  el.lclear.addEventListener('click', function(){
    NDT.confirm2(el.lclear, '한 번 더 누르면 비워요', function(){ st.items = []; save(); paint(); renderList(); say('목록을 비웠어요.'); el.save.focus(); });
  });

  // 다른 창에서 고치면 이 창도 맞춤(지금 적는 칸이 있으면 목록만)
  store.onChange(function(v){
    var ns = fromSaved(v);
    var typing = root.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName);
    st.items = ns.items;
    if (!typing){ st.mode = ns.mode; st.cur = ns.cur; fill(); }
    paint(); renderList();
  });
});
