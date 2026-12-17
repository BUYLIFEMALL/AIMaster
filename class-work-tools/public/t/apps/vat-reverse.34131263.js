/* 부가세 역산기 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   두 방향: 합계(부가세 포함) → 공급가액·부가세 / 공급가액 → 부가세·합계 — 언제나 공급가액 + 부가세(+ 면세) = 합계
   1원 미만 끝수는 법으로 하나로 정해졌다고 단정하지 않고 고르게 함:
     합계→ : 공급가 반올림(기본, 부가세 = 합계 − 공급가) · 공급가 버림 · 공급가 올림
     공급가→: 부가세 반올림(기본) · 버림 · 올림
   계산은 정수로만(합계×10÷11 의 몫·나머지) — 0.1 같은 소수 오차 없음 · 면세 금액(부가세 없음)이 섞이면 따로 빼고 계산
   엑셀에서 금액 열(이름 칸 있어도 됨)을 붙여 넣으면 줄마다 계산한 표 + 합계 줄 + 「한 번에 계산하면」 차이 안내 · CSV 저장(NDT.csv) · 표 복사
   적은 내용은 이 브라우저에만 저장 · 예시로 되돌리기 */
NDT.register('vat-reverse', function(root, NDT){
  var store = NDT.store('vat-reverse');
  var EX = '(예시)', AMAX = 1e13, MAXROWS = 500, MAXTEXT = 60000;
  var MODE_G = ['공급가 반올림 (기본)', '공급가 버림', '공급가 올림'];
  var MODE_S = ['부가세 반올림 (기본)', '부가세 버림', '부가세 올림'];
  var MUL = { '억': 1e8, '천만': 1e7, '백만': 1e6, '만': 1e4, '천': 1e3, '백': 1e2 };
  var SKIP = /^(합계|소계|총계|총액|총합계|합|계|누계|vat|total|subtotal|sum)$/i;
  var H_AMT = /금액|합계|공급가|가격|단가|청구|결제|매출|매입|amount|total|price/i, H_TF = /면세|비과세|tax\s*free/i;

  function one(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  // 숫자 읽기 — 쉼표·₩·원·전각 · 「10만」「8만9천」「1억2천만」 · (1,000)·−1,000 은 마이너스 · 못 읽으면 null
  function num(v){
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v)
      .replace(/[０-９．]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/[−–－]/g, '-').replace(/[\s,，]/g, '');
    var paren = /^\((.+)\)$/.exec(s); if (paren) s = '-' + paren[1];
    s = s.replace(/^([-+]?)[₩￦\\]/, '$1');
    if (!s) return null;
    var m = /^([-+]?)(\d+\.?\d*|\.\d+)(억|천만|백만|만|천|백)?(원)?$/.exec(s);
    if (m){ var n = parseFloat(m[2]) * (m[3] ? MUL[m[3]] : 1); return isFinite(n) ? (m[1] === '-' ? -n : n) : null; }
    var c = /^([-+]?)((?:\d+(?:\.\d+)?(?:억|천만|백만|만|천|백))+)(\d+)?(원)?$/.exec(s);
    if (!c) return null;
    var tot = 0, prev = Infinity, re = /(\d+(?:\.\d+)?)(억|천만|백만|만|천|백)/g, p;
    while ((p = re.exec(c[2]))){ var u = MUL[p[2]]; if (u >= prev) return null; prev = u; tot += parseFloat(p[1]) * u; }
    if (c[3]){ if (+c[3] >= prev) return null; tot += +c[3]; }
    return isFinite(tot) ? (c[1] === '-' ? -tot : tot) : null;
  }
  // 한글 숫자 — 「만원」「오만오천원」「삼천오백」「5만5천」 (칸에 직접 적는 금액에만 씀 · 붙여 넣은 표의 칸 종류 판단에는 안 씀)
  var HD = { '영': 0, '공': 0, '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '륙': 6, '칠': 7, '팔': 8, '구': 9 }, HS = { '십': 10, '백': 100, '천': 1000 }, HB = { '만': 1e4, '억': 1e8 };
  function hangul(v){
    var s = String(v == null ? '' : v).replace(/[\s,]/g, '').replace(/원$/, ''), neg = /^[-−]/.test(s); s = s.replace(/^[-+−]/, '');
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
  function numL(v){ var n = num(v); return n != null ? n : hangul(v); }
  function wonInt(v){ return v == null || Math.abs(v) > AMAX ? null : Math.round(v); }
  function wonN(n){ return (n < 0 ? '−' : '') + NDT.won(Math.abs(n)); }
  function won(n){ return wonN(n) + '원'; }
  // 정수 나눗셈 n÷d (d>0) — mode 0 반올림(0.5는 올림) · 1 버림 · 2 올림 · 마이너스는 크기로 처리하고 부호만 붙임
  function div(n, d, mode){
    var neg = n < 0, a = Math.abs(n), q = Math.floor(a / d), r = a - q * d;
    if (mode === 0 ? r * 2 >= d : mode === 2 ? r > 0 : false) q++;
    return neg ? -q : q;
  }
  // 한 건 계산 → { sup, vat, tf, tot, exact(나누기 전 정확한 값 글) } 또는 { err }
  function calc(dir, A, E, mode){
    E = E || 0;
    if (dir === 'gross'){
      var X = A - E;
      if ((A >= 0 && (E < 0 || X < 0)) || (A < 0 && (E > 0 || X > 0))) return { err: '면세 금액이 합계보다 커요' };
      var S = div(X * 10, 11, mode);
      return { sup: S, vat: X - S, tf: E, tot: A, exact: X * 10 / 11 };
    }
    var V = div(A, 10, mode);
    return { sup: A, vat: V, tf: E, tot: A + V + E, exact: A / 10 };
  }

  // ── 상태 ──
  var SAMPLE_PASTE = '내역\t금액\n' + EX + ' 복사 용지 10박스\t275,000\n' + EX + ' 회의 다과\t48,700\n' + EX + ' 택배비\t12,345\n' + EX + ' 프린터 토너\t139,000';
  function sample(){ return { dir: 'gross', amt: '12,345', mode: 0, tfOn: false, tf: '', paste: SAMPLE_PASTE, ex: true }; }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || (s.dir !== 'gross' && s.dir !== 'supply')) return sample();
    return { dir: s.dir, amt: one(s.amt, 30), mode: [0, 1, 2].indexOf(s.mode) >= 0 ? s.mode : 0, tfOn: !!s.tfOn, tf: one(s.tf, 30),
      paste: String(s.paste == null ? '' : s.paste).slice(0, MAXTEXT), ex: !!s.ex };
  }
  var st = fromSaved(store.get(null)), saveOk = true;
  function save(){ var ok = store.set({ v: 1, dir: st.dir, amt: st.amt, mode: st.mode, tfOn: st.tfOn, tf: st.tf, paste: st.paste, ex: st.ex }); if (ok !== saveOk){ saveOk = ok; paintFoot(); } }

  // ── 붙여 넣은 표 읽기 → { rows:[{n, a, e, line}], bad:[줄 번호], skipped, more } ──
  function readPaste(text){
    var out = { rows: [], bad: [], skipped: 0, more: false };
    text = String(text || '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
    if (!text.trim()) return out;
    var lines;
    if (text.indexOf('\t') >= 0) lines = NDT.parseTable(text);
    else {
      var L = text.split('\n').map(function(l){ return l.trim(); }).filter(Boolean);
      // 쉼표 숫자만 세로로 있으면 CSV 로 오해하지 않게(「275,000」 → 「275 | 000」 방지)
      if (L.every(function(l){ return num(l) != null; })) lines = L.map(function(l){ return [l]; });
      else if (/,/.test(L[0]) && L.some(function(l){ var parts = l.split(','); return parts.length > 1 && num(parts[parts.length - 1]) != null && !/^\d{3}$/.test(parts[parts.length - 1].trim()); })) lines = NDT.parseTable(text);
      else lines = L.map(function(l){ var m = /^(.*?)[\s:]+([-−(]?[₩￦]?[\d,]+(?:\.\d+)?\)?원?)$/.exec(l); return m && num(m[2]) != null ? [m[1], m[2]] : [l]; });
    }
    if (!lines.length) return out;
    // 빈 줄도 한 줄로 세기(엑셀 줄 번호와 맞게) — 따옴표로 감싼 여러 줄 칸이 있을 수 있으면 그냥 순서대로
    var nb = [];
    if (text.indexOf('"') < 0) text.split('\n').forEach(function(l, k){ if (l.trim()) nb.push(k + 1); });
    if (nb.length !== lines.length) nb = null;
    var w = lines.reduce(function(a, r){ return Math.max(a, r.length); }, 0), cN = -1, cA = -1, cE = -1, i;
    var h = lines[0], head = h.every(function(x){ return num(x) == null; }) && h.some(function(x){ return String(x).trim() !== ''; }) && lines.length > 1;
    if (head){
      out.skipped++;
      // 금액 칸이 여럿이면(단가·금액 / 공급가액·세액·합계) 고른 방향에 맞는 칸 — 합계에서 찾기면 합계 칸, 공급가액에서 찾기면 공급가 칸
      var best = 0;
      h.forEach(function(x, k){
        x = String(x).replace(/\s/g, '');
        if (cE < 0 && H_TF.test(x)){ cE = k; return; }
        if (!H_AMT.test(x) || (/세액|부가세|부가가치세|vat|tax/i.test(x) && !/포함/.test(x))) return;
        var sc = /단가|가격|price/i.test(x) && !/합계|총/.test(x) ? 1 : st.dir === 'gross' ? (/합계|총액|총금액|청구|결제|포함|total/i.test(x) ? 4 : /공급가/.test(x) ? 2 : 3)
          : (/공급가/.test(x) ? 4 : /합계|총액|총금액|포함|total/i.test(x) ? 2 : 3);
        if (sc > best){ best = sc; cA = k; }
      });
    }
    var data = head ? lines.slice(1) : lines, kind = [];
    for (i = 0; i < w; i++){
      var nn = 0, tt = 0, small = true;
      data.forEach(function(r){ var v = String(r[i] == null ? '' : r[i]).trim(); if (!v) return; var x = num(v); if (x != null){ nn++; if (!(x === Math.round(x) && x >= 0 && x <= 1000)) small = false; } else tt++; });
      kind[i] = nn + tt === 0 ? '' : nn > tt ? (small ? 's' : 'n') : 't';   // s = 1~1000 정수만(번호·수량일 수 있음)
    }
    for (i = 0; i < w; i++) if (kind[i] === 't' && i !== cA && i !== cE){ cN = i; break; }
    if (cA < 0){
      var nums = [];
      for (i = 0; i < w; i++) if ((kind[i] === 'n' || kind[i] === 's') && i !== cE) nums.push(i);
      // 이름 칸 앞의 작은 정수 칸(번호)은 금액이 아님 — 금액 칸이 따로 있을 때만 건너뜀
      var real = nums.filter(function(k){ return !(kind[k] === 's' && cN >= 0 && k < cN); });
      if (!real.length) real = nums;
      cA = real.length ? real[0] : -1;
      if (cE < 0 && st.tfOn && real.length > 1) cE = real[1];
    }
    if (!st.tfOn){ if (head && cE >= 0) out.tfHint = true; cE = -1; }
    data.forEach(function(r, k){
      var line = nb ? nb[k + (head ? 1 : 0)] : k + 1 + (head ? 1 : 0);
      var name = cN >= 0 ? String(r[cN] == null ? '' : r[cN]).trim() : '';
      var rawA = cA >= 0 ? String(r[cA] == null ? '' : r[cA]).trim() : '';
      if (SKIP.test(name.replace(/\s/g, ''))){ out.skipped++; return; }
      if (!rawA && !name) return;
      var a = wonInt(num(rawA)), e = cE >= 0 ? wonInt(num(String(r[cE] == null ? '' : r[cE]).trim() || '0')) : 0;
      if (a == null || e == null){ out.bad.push(line); return; }
      if (out.rows.length >= MAXROWS){ out.more = true; return; }
      out.rows.push({ n: one(name, 60), a: a, e: e, line: line });
    });
    return out;
  }

  // ── 화면 ──
  root.innerHTML =
    '<div class="vr">' +
      '<p class="vr-note"><b>예시</b><span>예시 금액과 「(예시)」 표가 들어 있어요. 금액 칸에 내 숫자를 넣거나 엑셀 금액 열을 붙여 넣어 보세요.</span></p>' +
      '<div class="vr-tabs" role="group" aria-label="계산 방향">' +
        '<button type="button" class="vr-tab" data-dir="gross" aria-pressed="true"><b>합계</b>(부가세 포함)에서<br>공급가액 찾기</button>' +
        '<button type="button" class="vr-tab" data-dir="supply" aria-pressed="false"><b>공급가액</b>에서<br>부가세·합계 찾기</button>' +
      '</div>' +
      '<label class="vr-f"><span class="ndt-k vr-albl">합계 금액 <small>부가세 포함</small></span>' +
        '<input class="ndt-in vr-amt" inputmode="decimal" autocomplete="off" placeholder="예: 55,000 · 8만9천"></label>' +
      '<label class="vr-chk"><input type="checkbox" class="vr-tfon"> <span>면세 금액(부가세 없는 금액)이 섞여 있어요</span></label>' +
      '<label class="vr-f vr-tff" hidden><span class="ndt-k vr-tflbl">그중 면세 금액</span><input class="ndt-in vr-tf" inputmode="decimal" autocomplete="off" placeholder="0"></label>' +
      '<label class="vr-f"><span class="ndt-k">1원 미만 끝수 처리</span><select class="ndt-in vr-mode"></select><span class="ndt-muted vr-mhint"></span></label>' +
      '<p class="vr-err" aria-live="polite"></p>' +
      '<section class="vr-out" aria-label="계산 결과">' +
        '<div class="vr-line"><span>공급가액</span><b class="vr-sup">—</b><button type="button" class="ndt-btn sm ghost vr-cp" data-k="sup" aria-label="공급가액 숫자 복사">복사</button></div>' +
        '<div class="vr-line"><span>부가세</span><b class="vr-vat">—</b><button type="button" class="ndt-btn sm ghost vr-cp" data-k="vat" aria-label="부가세 숫자 복사">복사</button></div>' +
        '<div class="vr-line vr-tfl" hidden><span>면세 금액</span><b class="vr-tfv">—</b><button type="button" class="ndt-btn sm ghost vr-cp" data-k="tf" aria-label="면세 금액 숫자 복사">복사</button></div>' +
        '<div class="vr-line vr-totl"><span>합계</span><b class="vr-tot">—</b><button type="button" class="ndt-btn sm ghost vr-cp" data-k="tot" aria-label="합계 숫자 복사">복사</button></div>' +
        '<p class="vr-check"></p>' +
        '<p class="vr-exact ndt-muted"></p>' +
        '<button type="button" class="ndt-btn sm vr-cpall">세 줄 한꺼번에 복사</button>' +
      '</section>' +
      '<p class="vr-tip">세금계산서 프로그램과 1원 차이가 나면 회사·거래처 규칙에 맞추세요. 끝수 처리 방법은 회사마다 달라 위에서 고를 수 있게 했어요.</p>' +
      '<section class="vr-multi" aria-label="여러 금액 한 번에">' +
        '<h3 class="vr-mh">여러 금액 한 번에 <small>엑셀 붙여넣기</small></h3>' +
        '<p class="ndt-muted vr-mhelp">엑셀에서 금액 열(이름 열 함께 가능)을 골라 복사(Ctrl+C, 맥은 ⌘C)한 뒤 붙여 넣으세요. 위에서 고른 방향·끝수 처리로 줄마다 계산해요. 제목 줄·합계 줄은 건너뛰어요.</p>' +
        '<textarea class="ndt-in vr-paste" rows="5" aria-label="엑셀에서 복사한 금액 열" placeholder="여기에 붙여 넣기"></textarea>' +
        '<p class="vr-pmsg" aria-live="polite"></p>' +
        '<div class="vr-tw"><table class="vr-tbl"><thead></thead><tbody></tbody><tfoot></tfoot></table></div>' +
        '<p class="vr-diff"></p>' +
        '<div class="ndt-row vr-mbtns">' +
          '<button type="button" class="ndt-btn sm pri vr-csv">엑셀(CSV)로 저장</button>' +
          '<button type="button" class="ndt-btn sm vr-tcopy">표 복사</button>' +
          '<button type="button" class="ndt-btn sm ghost vr-pclear">붙여 넣은 내용 지우기</button>' +
        '</div>' +
      '</section>' +
      '<div class="ndt-row"><button type="button" class="ndt-btn sm ghost vr-sample">예시로 되돌리기</button></div>' +
      '<p class="vr-msg" aria-live="polite"></p>' +
      '<p class="ndt-muted vr-foot"></p>' +
    '</div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { note: $('.vr-note'), tabs: root.querySelectorAll('.vr-tab'), albl: $('.vr-albl'), amt: $('.vr-amt'), tfon: $('.vr-tfon'), tff: $('.vr-tff'), tflbl: $('.vr-tflbl'), tf: $('.vr-tf'),
    mode: $('.vr-mode'), mhint: $('.vr-mhint'), err: $('.vr-err'), out: $('.vr-out'), sup: $('.vr-sup'), vat: $('.vr-vat'), tfl: $('.vr-tfl'), tfv: $('.vr-tfv'), tot: $('.vr-tot'),
    check: $('.vr-check'), exact: $('.vr-exact'), cpall: $('.vr-cpall'), paste: $('.vr-paste'), pmsg: $('.vr-pmsg'), tw: $('.vr-tw'),
    thead: $('.vr-tbl thead'), tbody: $('.vr-tbl tbody'), tfoot: $('.vr-tbl tfoot'), diff: $('.vr-diff'), csv: $('.vr-csv'), tcopy: $('.vr-tcopy'),
    pclear: $('.vr-pclear'), sample: $('.vr-sample'), msg: $('.vr-msg'), foot: $('.vr-foot') };

  function paintFoot(){
    el.foot.textContent = saveOk ? '넣은 금액과 붙여 넣은 표는 이 브라우저에만 저장돼요(다른 사람·다른 기기에는 안 보여요).'
      : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 창을 닫으면 지워지니 「엑셀(CSV)로 저장」으로 남겨 두세요.';
    el.foot.classList.toggle('vr-warn', !saveOk);
  }
  paintFoot();
  var msgT = 0;
  function say(t){ el.msg.textContent = t; clearTimeout(msgT); msgT = setTimeout(function(){ el.msg.textContent = ''; }, 8000); }

  var cur = null, table = null;   // 지금 결과(복사·CSV 용)
  function single(){
    var raw = String(st.amt).trim(); if (raw === '') return { wait: true };
    var a = wonInt(numL(raw)); if (a == null) return { err: '금액을 숫자로 적어 주세요(예: 55,000 · 8만9천 · 오만원).' };
    var e = 0;
    if (st.tfOn){ var tr = String(st.tf).trim(); if (tr !== ''){ e = wonInt(numL(tr)); if (e == null) return { err: '면세 금액을 숫자로 적어 주세요.' }; } }
    var r = calc(st.dir, a, e, st.mode);
    if (r.err) return r;
    r.dec = numL(raw) !== a;
    return r;
  }
  function exactTxt(x){ return x.toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }
  function paintSingle(){
    var g = st.dir === 'gross', r = single();
    el.note.hidden = !st.ex;
    for (var i = 0; i < el.tabs.length; i++) el.tabs[i].setAttribute('aria-pressed', String(el.tabs[i].getAttribute('data-dir') === st.dir));
    el.albl.innerHTML = g ? '합계 금액 <small>부가세 포함' + (st.tfOn ? ' · 면세 금액 포함' : '') + '</small>' : '공급가액 <small>부가세 뺀 금액' + (st.tfOn ? ' · 면세 금액 빼고' : '') + '</small>';
    el.tflbl.textContent = g ? '그중 면세 금액' : '면세 금액(따로 더함)';
    el.tff.hidden = !st.tfOn; el.tfl.hidden = !st.tfOn;
    var labels = g ? MODE_G : MODE_S;
    for (var k = 0; k < 3; k++) el.mode.options[k].textContent = labels[k];
    el.mode.value = String(st.mode);
    el.mhint.textContent = g ? '어느 쪽이든 부가세는 「합계 − 공급가」로 맞춰, 둘을 더하면 늘 합계와 같아요.' : '합계는 「공급가액 + 부가세」라 늘 맞아요.';
    el.err.textContent = r.err || '';
    cur = r.err || r.wait ? null : r;
    el.sup.textContent = cur ? won(cur.sup) : '—'; el.vat.textContent = cur ? won(cur.vat) : '—';
    el.tfv.textContent = cur ? won(cur.tf) : '—'; el.tot.textContent = cur ? won(cur.tot) : '—';
    el.out.classList.toggle('vr-empty', !cur);
    var cps = root.querySelectorAll('.vr-cp'); for (var j = 0; j < cps.length; j++) cps[j].disabled = !cur;
    el.cpall.disabled = !cur;
    if (!cur){ el.check.textContent = r.err ? '' : (g ? '합계 금액을 넣으면 공급가액과 부가세로 나눠 드려요.' : '공급가액을 넣으면 부가세와 합계를 더해 드려요.'); el.exact.textContent = ''; return; }
    el.check.textContent = '✓ 공급가액 ' + wonN(cur.sup) + ' + 부가세 ' + wonN(cur.vat) + (st.tfOn ? ' + 면세 ' + wonN(cur.tf) : '') + ' = 합계 ' + won(cur.tot);
    var ex = g ? '공급가 계산값 ' + exactTxt(cur.exact) + '원' + (cur.exact !== cur.sup ? ' → ' + won(cur.sup) : '(끝수 없음)') :
      '부가세 계산값 ' + exactTxt(cur.exact) + '원' + (cur.exact !== cur.vat ? ' → ' + won(cur.vat) : '(끝수 없음)');
    el.exact.textContent = ex + (r.dec ? ' · 금액은 원 단위로 맞춰 계산했어요' : '');
  }

  function paintTable(){
    var g = st.dir === 'gross', P = readPaste(st.paste);
    var rows = P.rows.map(function(x){ var r = calc(st.dir, x.a, x.e, st.mode); r.n = x.n; r.line = x.line; return r; });
    var bad = P.bad.slice(), okRows = [];
    rows.forEach(function(r){ if (r.err) bad.push(r.line); else okRows.push(r); });
    bad.sort(function(a, b){ return a - b; });
    table = okRows.length ? okRows : null;
    el.tw.hidden = !table; el.csv.disabled = el.tcopy.disabled = !table;
    el.pclear.hidden = !st.paste.trim();
    var msg = [];
    if (table) msg.push(okRows.length + '줄 계산했어요' + (P.skipped ? ' (제목·합계 줄 ' + P.skipped + '개 건너뜀)' : ''));
    if (bad.length) msg.push('못 읽은 줄: ' + bad.slice(0, 8).join('·') + '번째' + (bad.length > 8 ? ' 외 ' + (bad.length - 8) + '줄' : '') + ' — 금액 칸을 확인해 주세요');
    if (P.tfHint) msg.push('면세 칸이 보여요 — 위의 「면세 금액이 섞여 있어요」를 켜면 따로 빼고 계산해요');
    if (P.more) msg.push('한 번에 ' + MAXROWS + '줄까지만 계산해요');
    el.pmsg.textContent = msg.join(' · ');
    el.pmsg.classList.toggle('vr-pbad', !!bad.length && !table);
    if (!table){ el.thead.innerHTML = el.tbody.innerHTML = el.tfoot.innerHTML = ''; el.diff.textContent = ''; return; }
    var tf = st.tfOn, hasName = okRows.some(function(r){ return r.n; });
    el.thead.innerHTML = '<tr>' + (hasName ? '<th scope="col">내역</th>' : '<th scope="col">번호</th>') + '<th scope="col">공급가액</th><th scope="col">부가세</th>' + (tf ? '<th scope="col">면세</th>' : '') + '<th scope="col">합계</th></tr>';
    var S = { sup: 0, vat: 0, tf: 0, tot: 0, inA: 0, inE: 0 };
    el.tbody.innerHTML = okRows.map(function(r, i){
      S.sup += r.sup; S.vat += r.vat; S.tf += r.tf; S.tot += r.tot; S.inA += g ? r.tot : r.sup; S.inE += r.tf;
      return '<tr><td class="vr-tn">' + (hasName ? NDT.esc(r.n || '—') : (i + 1)) + '</td><td>' + wonN(r.sup) + '</td><td>' + wonN(r.vat) + '</td>' + (tf ? '<td>' + wonN(r.tf) + '</td>' : '') + '<td>' + wonN(r.tot) + '</td></tr>';
    }).join('');
    el.tfoot.innerHTML = '<tr><th scope="row" class="vr-tn">합계 (' + okRows.length + '줄)</th><td>' + wonN(S.sup) + '</td><td>' + wonN(S.vat) + '</td>' + (tf ? '<td>' + wonN(S.tf) + '</td>' : '') + '<td>' + wonN(S.tot) + '</td></tr>';
    table.sum = S;
    // 합계를 한 번에 계산하면? — 줄마다 끝수를 처리한 합과 몇 원 다를 수 있음
    var once = calc(st.dir, S.inA, S.inE, st.mode), d = once.err ? 0 : (g ? once.sup - S.sup : once.vat - S.vat);
    el.diff.textContent = okRows.length < 2 || once.err ? '' : d === 0 ? '전체 금액으로 한 번에 계산해도 결과가 같아요.' :
      '전체 금액으로 한 번에 계산하면 ' + (g ? '공급가액 ' + won(once.sup) + ' · 부가세 ' + won(once.vat) : '부가세 ' + won(once.vat) + ' · 합계 ' + won(once.tot)) +
      '이라 줄마다 계산한 합과 ' + won(Math.abs(d)) + ' 차이가 나요. 세금계산서를 한 장으로 끊는지, 줄마다 끊는지에 맞춰 쓰세요.';
  }
  function paint(){ paintSingle(); paintTable(); }
  function fill(){ el.amt.value = st.amt; el.tfon.checked = st.tfOn; el.tf.value = st.tf; el.paste.value = st.paste; }
  el.mode.innerHTML = '<option value="0"></option><option value="1"></option><option value="2"></option>';
  fill(); paint();

  // ── 입력 ──
  function edited(){ if (st.ex){ st.ex = false; } }
  el.amt.addEventListener('input', function(){ st.amt = one(el.amt.value, 30); edited(); markBad(el.amt); save(); paint(); });
  el.tf.addEventListener('input', function(){ st.tf = one(el.tf.value, 30); markBad(el.tf); save(); paint(); });
  function markBad(inp){
    var raw = inp.value.trim(), bad = raw !== '' && !/^[-+.−(]$/.test(raw) && numL(raw) == null;
    inp.classList.toggle('vr-bad', bad); if (bad) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
  }
  [el.amt, el.tf].forEach(function(inp){
    inp.addEventListener('blur', function(){
      var v = numL(inp.value); if (v == null || inp.value.trim() === '') return;
      var t = (v < 0 ? '-' : '') + NDT.won(Math.abs(Math.round(v)));
      if (t !== inp.value){ inp.value = t; if (inp === el.amt) st.amt = t; else st.tf = t; save(); }
    });
  });
  el.tfon.addEventListener('change', function(){ st.tfOn = el.tfon.checked; save(); paint(); if (st.tfOn) el.tf.focus(); });
  el.mode.addEventListener('change', function(){ var m = Number(el.mode.value); st.mode = [0, 1, 2].indexOf(m) >= 0 ? m : 0; save(); paint(); });
  for (var t = 0; t < el.tabs.length; t++) el.tabs[t].addEventListener('click', function(){
    var d = this.getAttribute('data-dir'); if (d === st.dir) return;
    st.dir = d; save(); paint();
    NDT.say(d === 'gross' ? '합계에서 공급가액 찾기' : '공급가액에서 부가세와 합계 찾기');
  });
  var pT = 0;
  el.paste.addEventListener('input', function(){
    if (el.paste.value.length > MAXTEXT){ el.paste.value = el.paste.value.slice(0, MAXTEXT); say('붙여 넣은 글이 너무 길어 앞부분만 썼어요.'); }
    st.paste = el.paste.value; edited(); save();
    clearTimeout(pT); pT = setTimeout(paint, 120);
  });

  // ── 복사 ──
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('.vr-cp') : null; if (!b || !cur) return;
    var k = b.getAttribute('data-k');
    NDT.copy(String(cur[k]), { btn: b, fallbackParent: el.out, okText: '복사됨' });
  });
  el.cpall.addEventListener('click', function(){
    if (!cur) return;
    var t = '공급가액 ' + won(cur.sup) + '\n부가세 ' + won(cur.vat) + (st.tfOn ? '\n면세 금액 ' + won(cur.tf) : '') + '\n합계 ' + won(cur.tot);
    NDT.copy(t, { btn: el.cpall, fallbackParent: el.out });
  });
  function tableRows(){
    var tf = st.tfOn, head = ['내역', st.dir === 'gross' ? '입력한 합계' : '입력한 공급가액', '공급가액', '부가세'].concat(tf ? ['면세 금액'] : []).concat(['합계']);
    var out = [head];
    table.forEach(function(r, i){ out.push([r.n || String(i + 1), st.dir === 'gross' ? r.tot : r.sup, r.sup, r.vat].concat(tf ? [r.tf] : []).concat([r.tot])); });
    var S = table.sum;
    out.push(['합계', st.dir === 'gross' ? S.tot : S.sup, S.sup, S.vat].concat(tf ? [S.tf] : []).concat([S.tot]));
    return out;
  }
  el.csv.addEventListener('click', function(){
    if (!table) return;
    NDT.csv('부가세_계산_' + NDT.dayKey(NDT.now()) + '.csv', tableRows(), { text: [0] });
    say('CSV 파일을 내려받았어요. 엑셀에서 바로 열려요.');
  });
  el.tcopy.addEventListener('click', function(){
    if (!table) return;
    NDT.copy(tableRows().map(function(r){ return r.join('\t'); }).join('\n'), { btn: el.tcopy, fallbackParent: el.tw.parentNode, okText: '복사됨 · 엑셀에 붙여넣기' });
  });
  el.pclear.addEventListener('click', function(){
    NDT.confirm2(el.pclear, '한 번 더 누르면 지워요', function(){ st.paste = ''; el.paste.value = ''; edited(); save(); paint(); el.paste.focus(); say('붙여 넣은 내용을 지웠어요.'); });
  });
  el.sample.addEventListener('click', function(){
    NDT.confirm2(el.sample, '한 번 더 누르면 예시로', function(){ st = sample(); save(); fill(); [el.amt, el.tf].forEach(markBad); paint(); say('예시로 되돌렸어요.'); });
  });

  // 다른 창에서 고치면 이 창도 맞춤(지금 적는 칸은 그대로)
  store.onChange(function(v){
    var ns = fromSaved(v), a = document.activeElement;
    var keep = root.contains(a) ? a : null;
    st = ns;
    if (keep !== el.amt) el.amt.value = st.amt;
    if (keep !== el.tf) el.tf.value = st.tf;
    if (keep !== el.paste) el.paste.value = st.paste;
    el.tfon.checked = st.tfOn;
    paint();
  });
});
