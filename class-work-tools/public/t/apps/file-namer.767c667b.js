/* 파일 이름 규칙 만들기 — 카드 안에서 실제로 쓰는 최소 기능판 (R1)
   · 규칙: 칸(날짜·거래처·프로젝트·문서 종류·작성자·버전) 켜기·끄기·▲▼ · 날짜 모양(261008·20261008·2026-10-08) · 구분 기호(_ · - · 없음) · 버전 모양(v01·v1·1판 — 예전에 저장한 「판1」도 1판으로 읽음)
   · 새 이름: 켠 칸만 입력 → 미리 보기·복사 · 확장자 · 「다음 버전」 · 날짜는 여는 날 기본 · 못 쓰는 글자(\ / : * ? " < > |) 빼고 알림 · 칸 안 띄어쓰기는 붙여 씀
   · 있는 이름 고치기: 여러 줄 → 옛 이름 → 새 이름 · 이름 속 날짜 읽기 · 「최종·수정·(1)…」 → 버전 번호(모르면 붙여 넣은 순서 + 「순서 확인」, ▲▼)
     · 이름 순 줄 세우기(지금 ↔ 바꾼 뒤) · 바꿀 목록 복사 — 실제 파일 이름은 바꾸지 않음(제안만)
   · 팀 공지 글 복사(규칙 설명 + 예시 2개) · 이 브라우저에만 저장(다른 창과 맞춤) · 예시로 되돌리기 */
NDT.register('file-namer', function(root, NDT){
  var store = NDT.store('file-namer'), E = NDT.esc, IDP = 'fn' + NDT.uid().slice(0, 6);
  var NAMES = { date: '날짜', client: '거래처·프로젝트', doc: '문서 종류', author: '작성자', ver: '버전' };
  var KEYS = ['date', 'client', 'doc', 'author', 'ver'], DFS = ['yymmdd', 'yyyymmdd', 'dash'], SEPS = ['_', '-', ''], VFS = ['v01', 'v1', '1판'];
  var SEP_TXT = { '_': '밑줄 _', '-': '줄표 -', '': '없음' }, EXTS = ['xlsx', 'docx', 'hwp', 'hwpx', 'pdf', 'pptx'];
  var PH = { client: '예: 가나다상사', doc: '예: 견적서', author: '예: 민지' };
  var MAXF = 60, MAXT = 20000, MAXL = 200, MAXV = 999, LONG = 80;
  var BADC = /[\\\/:*?"<>|]/g;
  var DOCS = ('견적서 계약서 회의록 보고서 기획안 기획서 제안서 발주서 거래명세서 명세서 세금계산서 계산서 청구서 품의서 계획서 일정표 명단 안내문 공문 ' +
    '발표자료 정산서 영수증 요청서 신청서 확인서 이력서 자기소개서 설문지 교안 매뉴얼 체크리스트 보도자료 단가표 재고표 근무표 결의서 주간보고 월간보고 ' +
    '업무보고 회의자료 자료 견적 계약').split(' ').sort(function(a, b){ return b.length - a.length; });
  var DOC_LIST = '견적서 계약서 회의록 보고서 기획안 제안서 발주서 거래명세서 세금계산서 청구서 품의서 계획서 결과보고서 주간보고 일정표 명단 안내문 공문 발표자료 정산서'.split(' ');
  var COPY = [/\s*-\s*복사본(?:\s*\(\d{1,3}\))?/g, /의\s*사본/g, /복사본(?:\s*\d{1,3}(?!\d))?/g, /copy(?:\s*of)?(?:\s*\d{1,3}(?!\d))?(?![A-Za-z])/gi, /[(\[]\s*\d{1,3}\s*[)\]]/g];
  var VAGUE = /(?:진짜\s*진짜\s*최종|최{2,}\s*종|찐\s*최종|진짜\s*최종|찐막|최종\s*본|최종(?!\s*(?:보고|결과|발표|평가|면접|합격|점검|회의|안내))|진짜|재\s*수정\s*본?|수정\s*본|수정\s*완료|수정(?!\s*(?:사항|안|요청|내역|내용|계획|제안))|사본|완성\s*본?|마지막|최신\s*본?|확정\s*본?)(?:\s?\d{1,2}(?![\d가-힣A-Za-z]))?/g;
  var VAGUE_EN = /(^|[^A-Za-z])(final|new|latest|last|revised|edited)(?![A-Za-z])/gi;

  // ── 날짜·글자 ──
  function today(){ return NDT.dayKey(NDT.now()); }
  function pad2(n){ return (n < 10 ? '0' : '') + n; }
  function okDate(y, m, d){ if (m < 1 || m > 12 || d < 1 || d > 31) return false; var t = new Date(y, m - 1, d); return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d; }
  function okKey(k){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || ''); return m && okDate(+m[1], +m[2], +m[3]) ? k : ''; }
  function fmtDate(k, df){ var p = k.split('-'); return df === 'yyyymmdd' ? p.join('') : df === 'dash' ? k : p[0].slice(2) + p[1] + p[2]; }
  function fmtVer(n, vf){ return vf === 'v1' ? 'v' + n : vf === '1판' ? n + '판' : 'v' + pad2(n); }   // 「1판·2판」(우리말 순서)
  function cl(s, n){ return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }
  function clean(s){ return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').replace(BADC, '').replace(/\s+/g, '').replace(/^\.+|\.+$/g, ''); }
  function bads(s){ var m = String(s || '').match(BADC), o = []; (m || []).forEach(function(c){ if (o.indexOf(c) < 0) o.push(c); }); return o; }
  function quote(list){ return list.map(function(c){ return '「' + c + '」'; }).join(''); }
  // 「v03으로」「v01로」 — 숫자로 끝나면 읽는 소리로(1·7·8은 ㄹ받침이라 「로」), 아니면 공통 도우미
  function ro(w){ var c = w.slice(-1); return /\d/.test(c) ? w + ('036'.indexOf(c) >= 0 ? '으로' : '로') : NDT.josa(w, '로'); }
  function cmp(a, b){ return a.localeCompare(b, 'ko', { numeric: true }); }

  // ── 상태 ──
  function defRule(){ return { order: KEYS.map(function(k){ return { k: k, on: k !== 'author' }; }), df: 'yymmdd', sep: '_', vf: 'v01' }; }
  function sampleLines(t){
    var a = NDT.addDays(t, -2).split('-'), b = NDT.addDays(t, -1).split('-');
    return ['견적서_' + a[1] + a[2] + '.xlsx', '견적서 최종.xlsx', '견적서 최종_수정.xlsx', '견적서 진짜최종(1).xlsx', '회의록 ' + (+b[1]) + '월' + (+b[2]) + '일.docx'].join('\n');
  }
  function sample(){
    var t = today();
    return { ex: true, rule: defRule(), make: { client: '가나다상사', doc: '견적서', author: '민지', ver: 2, ext: 'xlsx', extc: '', date: t, day: t },
      fix: { text: sampleLines(t), client: '가나다상사', author: '', date: t, day: t } };
  }
  function fromSaved(s){
    if (!s || typeof s !== 'object' || !s.rule || !s.make || !s.fix) return sample();
    var t = today(), r = s.rule, seen = {}, order = [];
    (Array.isArray(r.order) ? r.order : []).forEach(function(f){ if (f && KEYS.indexOf(f.k) >= 0 && !seen[f.k]){ seen[f.k] = 1; order.push({ k: f.k, on: !!f.on }); } });
    KEYS.forEach(function(k){ if (!seen[k]) order.push({ k: k, on: false }); });
    if (!order.some(function(f){ return f.on; })) order[0].on = true;
    var m = s.make, x = s.fix, v = Math.round(+m.ver);
    var o = { ex: !!s.ex, rule: { order: order, df: DFS.indexOf(r.df) >= 0 ? r.df : 'yymmdd', sep: SEPS.indexOf(r.sep) >= 0 ? r.sep : '_', vf: r.vf === '판1' ? '1판' : VFS.indexOf(r.vf) >= 0 ? r.vf : 'v01' },
      make: { client: cl(m.client, MAXF), doc: cl(m.doc, MAXF), author: cl(m.author, MAXF), ver: v >= 1 && v <= MAXV ? v : 1,
        ext: EXTS.indexOf(m.ext) >= 0 || m.ext === '*' ? m.ext : 'xlsx', extc: cl(m.extc, 8).replace(/[^A-Za-z0-9]/g, ''), date: okKey(m.date) || t, day: m.day },
      fix: { text: String(x.text == null ? '' : x.text).slice(0, MAXT), client: cl(x.client, MAXF), author: cl(x.author, MAXF), date: okKey(x.date) || t, day: x.day } };
    if (o.make.day !== t){ o.make.date = t; o.make.day = t; }   // 날짜는 여는 날 기본
    if (o.fix.day !== t){ o.fix.date = t; o.fix.day = t; }
    return o;
  }
  var st = fromSaved(store.get(null)), saveOk = true;
  function save(){ var ok = store.set(st); if (ok !== saveOk){ saveOk = ok; paintFoot(); } }
  function onMap(){ var o = {}; st.rule.order.forEach(function(f){ o[f.k] = f.on; }); return o; }
  function ext(){ return st.make.ext === '*' ? st.make.extc : st.make.ext; }

  // ── 이름 만들기 ──
  function parts(v){
    var out = [];
    st.rule.order.forEach(function(f){
      if (!f.on) return;
      var t = f.k === 'date' ? (v.date ? fmtDate(v.date, st.rule.df) : '') : f.k === 'ver' ? (v.ver != null ? fmtVer(v.ver, st.rule.vf) : '') : clean(v[f.k]);
      if (t) out.push({ k: f.k, t: t });
      if (v.extra && (f.k === v.after)) out.push({ k: 'extra', t: v.extra });
    });
    if (v.extra && !v.after) out.unshift({ k: 'extra', t: v.extra });
    return out;
  }
  function plain(ps, x){ return ps.map(function(p){ return p.t; }).join(st.rule.sep) + (ps.length && x ? '.' + x : ''); }
  function html(ps, x){
    return ps.map(function(p, i){ return (i ? (st.rule.sep ? '<i class="fn-s">' + E(st.rule.sep) + '</i>' : '') + '<wbr>' : '') + '<span class="fn-p fn-p-' + p.k + '">' + E(p.t) + '</span>'; }).join('') +
      (ps.length && x ? '<i class="fn-x">.' + E(x) + '</i>' : '');
  }
  function made(over){ var m = st.make, v = { date: m.date, client: m.client, doc: m.doc, author: m.author, ver: m.ver }; for (var k in over) v[k] = over[k]; return parts(v); }

  // ── 있는 이름 읽기 ──
  function findDate(s, T){
    var Y = +T.slice(0, 4), YY = Y % 100, pats = [
      [/(^|\D)(20\d{2})\s*[.\-_\/년]\s*(\d{1,2})\s*[.\-_\/월]\s*(\d{1,2})(?:\s*일)?(?!\d)/g, 'y4'],
      [/(^|\D)(20\d{2})(\d{2})(\d{2})(?!\d)/g, 'y4'],
      [/(^|\D)(\d{2})[.\-_](\d{1,2})[.\-_](\d{1,2})(?!\d)/g, 'y2'],
      [/(^|\D)(\d{2})(\d{2})(\d{2})(?!\d)/g, 'y2'],
      [/(^|\D)(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, 'md'],
      [/(^|[^\dA-Za-z])(\d{2})(\d{2})(?!\d)/g, 'md']
    ];
    for (var i = 0; i < pats.length; i++){
      var re = pats[i][0], kind = pats[i][1], m; re.lastIndex = 0;
      while ((m = re.exec(s))){
        var y, mo, d;
        if (kind === 'y4'){ y = +m[2]; mo = +m[3]; d = +m[4]; }
        else if (kind === 'y2'){ if (+m[2] < YY - 15 || +m[2] > YY + 1) { re.lastIndex = m.index + 1; continue; } y = 2000 + +m[2]; mo = +m[3]; d = +m[4]; }
        else { y = Y; mo = +m[2]; d = +m[3]; }
        if (okDate(y, mo, d)){
          var k = y + '-' + pad2(mo) + '-' + pad2(d);
          if (kind === 'md' && k > T) k = (y - 1) + k.slice(4);
          if (okKey(k)) return { key: k, i: m.index + m[1].length, len: m[0].length - m[1].length };
        }
        re.lastIndex = m.index + 1;
      }
    }
    return null;
  }
  function add(a, x){ x = String(x).replace(/\s+/g, '').replace(/^-/, ''); if (x && a.indexOf(x) < 0) a.push(x); }
  function parseOld(raw, T){
    var r = { raw: raw, base: '', ext: '', date: '', ev: null, vague: [], bad: [], path: false, toks: [] };
    var s = raw.replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, '');
    if (/^([A-Za-z]:[\\\/]|\\\\|\/|~[\\\/]|file:)/i.test(s) || s.indexOf('\\') >= 0){
      var seg = s.split(/[\\\/]+/).filter(Boolean); s = seg.length ? seg[seg.length - 1] : ''; r.path = true;
    }
    r.base = s;
    var m = /\.([A-Za-z0-9]{1,6})$/.exec(s);
    if (m && /[A-Za-z]/.test(m[1])){ r.ext = m[1].toLowerCase(); s = s.slice(0, m.index); }
    r.bad = bads(s); s = s.replace(BADC, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ');
    var d = findDate(s, T);
    if (d){ r.date = d.key; s = s.slice(0, d.i) + ' ' + s.slice(d.i + d.len); }
    COPY.forEach(function(re){ s = s.replace(re, function(x){ add(r.vague, x); return ' '; }); });
    var v = /(^|[^A-Za-z])(?:v|ver|rev)\.?\s?(\d{1,3})(?:\.\d+)*(?!\d)/i.exec(s);
    if (v){ r.ev = +v[2]; s = s.slice(0, v.index + v[1].length) + ' ' + s.slice(v.index + v[0].length); }
    else if ((v = /판\s?(\d{1,3})(?!\d)|(\d{1,3})\s?판(?![가-힣])/.exec(s))){ r.ev = +(v[1] || v[2]); s = s.slice(0, v.index) + ' ' + s.slice(v.index + v[0].length); }
    s = s.replace(VAGUE, function(x){ add(r.vague, x); return ' '; });
    s = s.replace(VAGUE_EN, function(x, a, w){ add(r.vague, w); return a + ' '; });
    var flat = r.base.replace(/\s+/g, '');
    r.vague.sort(function(a, b){ var x = flat.indexOf(a), y = flat.indexOf(b); return (x < 0 ? 1e9 : x) - (y < 0 ? 1e9 : y); });
    r.toks = s.split(/[\s_\-.,+~·()\[\]{}#&=!@$%^;']+/).filter(Boolean);
    // 끝에 홀로 붙은 숫자(견적서_2) → 버전으로
    if (r.ev == null && r.toks.length > 1 && /^\d{1,2}$/.test(r.toks[r.toks.length - 1])){ r.ev = +r.toks.pop(); r.tail = true; }
    return r;
  }
  function removeSeq(toks, f){
    var lf = f.toLowerCase(), out = toks.slice();
    for (var i = 0; i < out.length; i++){
      var acc = '';
      for (var j = i; j < Math.min(out.length, i + 4); j++){
        acc += out[j].toLowerCase();
        if (acc === lf){ out.splice(i, j - i + 1); return out; }
        if (lf.indexOf(acc) !== 0) break;
      }
    }
    return out.map(function(t){ var k = t.toLowerCase().indexOf(lf); return k >= 0 ? t.slice(0, k) + t.slice(k + lf.length) : t; }).filter(Boolean);
  }
  function isDoc(t){ for (var i = 0; i < DOCS.length; i++){ var w = DOCS[i]; if (t === w || (t.length > w.length && t.slice(-w.length) === w)) return true; } return false; }
  function place(r, on){
    var fc = on.client ? clean(st.fix.client) : '', fa = on.author ? clean(st.fix.author) : '', t = r.toks;
    if (fc) t = removeSeq(t, fc);
    if (fa) t = removeSeq(t, fa);
    var docT = t.filter(isDoc), rest = t.filter(function(x){ return !isDoc(x); }), j = function(a){ return a.join(''); };
    r.client = ''; r.doc = ''; r.extra = ''; r.author = fa;
    if (on.client && on.doc){
      if (fc){ r.client = fc; r.doc = j(t); }
      else if (docT.length){ r.client = j(rest); r.doc = j(docT); }
      else r.client = j(rest);
    } else if (on.doc) r.doc = j(t);
    else if (on.client){ r.client = fc || j(t); if (fc) r.extra = j(t); }
    else r.extra = j(t);
    r.after = r.extra ? (on.client && r.client ? 'client' : on.date ? 'date' : '') : '';
    r.key = [r.client, r.doc, r.extra].join('|').toLowerCase() + '.' + r.ext;
  }
  // 한 줄에 이름 하나 — 엑셀에서 여러 칸(파일 이름 | 날짜 | 담당…)을 복사해도 확장자가 있는 칸(없으면 첫 칸)만 · 「파일 이름」 같은 제목 줄은 건너뜀
  function pickCell(s){
    if (s.indexOf('\t') < 0) return s.trim();
    var cells = s.split('\t').map(function(c){ return c.trim(); }).filter(Boolean);
    for (var i = 0; i < cells.length; i++) if (/\.[A-Za-z][A-Za-z0-9]{0,5}$/.test(cells[i])) return cells[i];
    return cells[0] || '';
  }
  function fixLines(){ return st.fix.text.split(/\r\n|\r|\n/).map(pickCell).filter(function(s){ return s && !/^(파일\s?이름|파일명|이름|문서명|문서\s?이름|원래\s?이름|지금\s?이름|file\s?name|name)$/i.test(s); }); }
  function fixRows(){
    var T = today(), on = onMap(), fd = st.fix.date || T, groups = {}, all = fixLines();
    var rows = all.slice(0, MAXL).map(function(raw, i){ var r = parseOld(raw, T); r.i = i; place(r, on); return r; });
    rows.forEach(function(r){ (groups[r.key] = groups[r.key] || []).push(r); });
    Object.keys(groups).forEach(function(k){
      var g = groups[k].slice();
      g.sort(function(a, b){
        var da = a.date || fd, db = b.date || fd; if (da !== db) return da < db ? -1 : 1;
        var va = a.ev == null ? 1e9 : a.ev, vb = b.ev == null ? 1e9 : b.ev; if (va !== vb) return va - vb;
        return a.i - b.i;
      });
      var evs = g.map(function(r){ return r.ev; }), keep = evs.every(function(v, i){ return v != null && evs.indexOf(v) === i; });
      g.forEach(function(r, n){ r.ver = keep ? r.ev : n + 1; r.gn = g.length; });
      for (var n = 1; n < g.length; n++){
        var a = g[n - 1], b = g[n];
        if (!(a.date && b.date && a.date !== b.date) && !(a.ev != null && b.ev != null && a.ev !== b.ev)) a.unsure = b.unsure = true;
      }
    });
    var count = {};
    rows.forEach(function(r){
      r.noDate = on.date && !r.date;
      r.ps = parts({ date: on.date ? (r.date || fd) : '', client: r.client, doc: r.doc, author: r.author, ver: r.ver, extra: r.extra, after: r.after });
      r.name = plain(r.ps, r.ext); r.same = r.name === r.base;
      if (r.ps.length){ var lk = r.name.toLowerCase(); count[lk] = (count[lk] || 0) + 1; }
    });
    rows.forEach(function(r){ r.clash = r.ps.length && count[r.name.toLowerCase()] > 1; });
    return { rows: rows, more: all.length > MAXL, on: on, fd: fd };
  }

  // ── 화면 ──
  function seg(name, list, label){
    return '<fieldset class="fn-seg"><legend class="ndt-k">' + label + '</legend><div class="fn-segs">' +
      list.map(function(x){ return '<label><input type="radio" name="' + IDP + name + '" value="' + E(x[0]) + '" data-r="' + name + '"><span>' + E(x[1]) + '</span></label>'; }).join('') + '</div></fieldset>';
  }
  var T0 = today();
  root.innerHTML =
    '<p class="fn-ex" hidden><b>예시</b><span>처음 들어 있는 거래처·문서·파일 이름은 연습용이에요. 내 것으로 바꿔 보세요.</span></p>' +
    '<section class="fn-make" aria-label="새 이름 만들기">' +
      '<div class="fn-hd"><h3 class="fn-h">새 이름 만들기</h3><p class="fn-rule" aria-label="지금 규칙"></p></div>' +
      '<div class="fn-mfs"></div>' +
      '<div class="fn-exts" role="group" aria-label="확장자">' + EXTS.map(function(x){ return '<button type="button" class="fn-ext" data-x="' + x + '">' + x + '</button>'; }).join('') +
        '<button type="button" class="fn-ext" data-x="*">직접</button><input class="ndt-in fn-extc" data-f="m-extc" maxlength="8" autocomplete="off" aria-label="확장자 직접 입력" placeholder="예: zip" hidden></div>' +
      '<div class="fn-out"><div class="fn-name" aria-label="새 파일 이름"></div>' +
        '<div class="fn-acts"><button type="button" class="ndt-btn pri fn-copy">이름 복사</button><button type="button" class="ndt-btn fn-next"></button></div></div>' +
      '<p class="fn-mnote"></p><p class="fn-msg" aria-live="polite"></p>' +
      '<datalist id="' + IDP + 'docs">' + DOC_LIST.map(function(w){ return '<option value="' + w + '">'; }).join('') + '</datalist>' +
    '</section>' +
    '<div class="fn-two">' +
      '<section class="fn-box fn-rbox" aria-label="규칙 정하기"><h3 class="fn-h">규칙 정하기</h3>' +
        '<p class="ndt-k">칸 순서 <small>— 켜고 끄고, ▲▼로 옮겨요</small></p><ol class="fn-order"></ol>' +
        seg('df', DFS.map(function(d){ return [d, fmtDate(T0, d)]; }), '날짜 모양') +
        seg('sep', SEPS.map(function(x){ return [x, SEP_TXT[x]]; }), '구분 기호') +
        seg('vf', VFS.map(function(x){ return [x, x]; }), '버전 모양') +
        '<p class="ndt-muted fn-rhint"></p><p class="fn-msg" aria-live="polite"></p>' +
      '</section>' +
      '<section class="fn-box fn-nbox" aria-label="팀 공지 글"><div class="fn-nhd"><h3 class="fn-h">팀 공지 글</h3><button type="button" class="ndt-btn acc fn-ncopy">팀 공지 글 복사</button></div>' +
        '<p class="ndt-muted">우리 팀 규칙 설명과 예시 이름 2개 — 메신저·메일에 그대로 붙여요.</p>' +
        '<details class="fn-ndet"><summary>공지 글 미리 보기</summary><pre class="fn-npre"></pre></details></section>' +
    '</div>' +
    '<section class="fn-box fn-fix" aria-label="지금 있는 파일 이름 고치기">' +
      '<h3 class="fn-h">지금 있는 파일 이름 고치기</h3>' +
      '<p class="fn-only"><b>이름 제안만 해요</b> — 실제 파일 이름 바꾸기는 내 컴퓨터에서 해 주세요(윈도우는 파일을 고르고 F2, 맥은 Enter).</p>' +
      '<div class="fn-fin">' +
        '<div class="fn-taw"><div class="fn-tahd"><label class="ndt-k" for="' + IDP + 'ta">파일 이름 — 한 줄에 하나씩</label><button type="button" class="ndt-btn sm ghost fn-taclr">비우기</button></div>' +
          '<textarea class="ndt-in fn-ta" id="' + IDP + 'ta" data-f="f-text" rows="6" maxlength="' + MAXT + '" spellcheck="false" placeholder="예: 견적서 최종.xlsx&#10;견적서 최종_수정.xlsx&#10;(폴더 주소가 붙어 있어도 이름만 읽어요)"></textarea></div>' +
        '<div class="fn-fopts">' +
          '<label class="fn-fo" data-on="date"><span class="ndt-k">날짜가 없는 이름엔</span><input class="ndt-in" type="date" data-f="f-date"></label>' +
          '<label class="fn-fo" data-on="client"><span class="ndt-k">모든 이름에 넣을 거래처·프로젝트 <small>(비우면 이름에서 읽어요)</small></span><input class="ndt-in" data-f="f-client" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 가나다상사"></label>' +
          '<label class="fn-fo" data-on="author"><span class="ndt-k">모든 이름에 넣을 작성자 <small>(비우면 빼요)</small></span><input class="ndt-in" data-f="f-author" maxlength="' + MAXF + '" autocomplete="off" placeholder="예: 민지"></label>' +
        '</div>' +
      '</div>' +
      '<p class="fn-fsum"></p><p class="fn-msg" aria-live="polite"></p>' +
      '<p class="fn-unsure" hidden>「순서 확인」 줄은 이름만으론 어느 게 나중인지 몰라 붙여 넣은 순서(위 → 아래)대로 버전을 올렸어요. 틀리면 ▲▼로 옮기세요.</p>' +
      '<ol class="fn-rows" aria-label="옛 이름과 새 이름"></ol>' +
      '<div class="ndt-row fn-facts"><button type="button" class="ndt-btn pri fn-lcopy">바꿀 목록 복사 (옛 → 새)</button><button type="button" class="ndt-btn fn-ncopy2">새 이름만 복사</button></div>' +
      '<div class="fn-sort"><p class="ndt-k">이름 순으로 줄 세우면 <small>(가나다·숫자 순)</small></p><div class="fn-sorts">' +
        '<div class="fn-sc"><p class="fn-sh">지금 이름</p><ol class="fn-sold"></ol></div>' +
        '<div class="fn-sc fn-scn"><p class="fn-sh">바꾼 뒤</p><ol class="fn-snew"></ol></div></div></div>' +
    '</section>' +
    '<div class="fn-foot"><button type="button" class="ndt-btn ghost fn-sample">예시로 되돌리기</button><p class="ndt-muted fn-save"></p><p class="fn-msg" aria-live="polite"></p></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { ex: $('.fn-ex'), rule: $('.fn-rule'), mfs: $('.fn-mfs'), extc: $('.fn-extc'), name: $('.fn-name'), next: $('.fn-next'), mnote: $('.fn-mnote'),
    order: $('.fn-order'), rhint: $('.fn-rhint'), npre: $('.fn-npre'), ndet: $('.fn-ndet'), ta: $('.fn-ta'), fsum: $('.fn-fsum'), unsure: $('.fn-unsure'), rows: $('.fn-rows'),
    sold: $('.fn-sold'), snew: $('.fn-snew'), save: $('.fn-save'), lcopy: $('.fn-lcopy'), ncopy2: $('.fn-ncopy2'), sort: $('.fn-sort') };
  var F = function(f){ return root.querySelector('[data-f="' + f + '"]'); };
  if (root.offsetWidth >= 700) el.ndet.open = true;

  // 알림 한 줄 — 누른 단추가 있는 칸(새 이름·규칙·고치기·아래)의 알림 줄에 6초
  var msgT = 0;
  function say(t, from){
    var box = from && from.closest ? from.closest('.fn-make, .fn-rbox, .fn-fix, .fn-foot') : null, m = (box || root).querySelector('.fn-msg') || root.querySelector('.fn-foot .fn-msg');
    Array.prototype.forEach.call(root.querySelectorAll('.fn-msg'), function(x){ if (x !== m) x.textContent = ''; });
    m.textContent = t; clearTimeout(msgT); msgT = setTimeout(function(){ m.textContent = ''; }, 6000);
  }
  function paintFoot(){
    el.save.textContent = saveOk ? '정한 규칙과 적은 내용은 이 브라우저에만 저장돼요.' : '이 창에서는 저장이 안 돼요(개인 정보 보호 창이거나 저장 공간이 꽉 참). 창을 닫으면 지워지니 공지 글을 복사해 두세요.';
    el.save.classList.toggle('fn-warn', !saveOk);
  }
  function exOff(){ if (st.ex){ st.ex = false; el.ex.hidden = true; } }

  // 규칙 칸
  function sample1(k){ var m = st.make; return k === 'date' ? fmtDate(m.date, st.rule.df) : k === 'ver' ? fmtVer(m.ver, st.rule.vf) : clean(m[k]) || PH[k].slice(3); }
  function renderRule(){
    var n = st.rule.order.length;
    el.order.innerHTML = st.rule.order.map(function(f, i){
      return '<li class="fn-oi' + (f.on ? '' : ' off') + '"><label class="fn-ochk"><input type="checkbox" data-o="' + f.k + '"' + (f.on ? ' checked' : '') + '><span>' + NAMES[f.k] + '</span></label>' +
        '<span class="fn-oex fn-p-' + f.k + '">' + E(sample1(f.k)) + '</span>' +
        '<button type="button" class="ndt-btn sm ghost fn-mv" data-mv="-1" data-k="' + f.k + '" aria-label="' + NAMES[f.k] + ' 위로"' + (i ? '' : ' disabled') + '>▲</button>' +
        '<button type="button" class="ndt-btn sm ghost fn-mv" data-mv="1" data-k="' + f.k + '" aria-label="' + NAMES[f.k] + ' 아래로"' + (i < n - 1 ? '' : ' disabled') + '>▼</button></li>';
    }).join('');
    ['df', 'sep', 'vf'].forEach(function(r){ Array.prototype.forEach.call(root.querySelectorAll('input[data-r="' + r + '"]'), function(i){ i.checked = i.value === st.rule[r]; }); });
    el.rhint.textContent = '칸 안의 띄어쓰기는 붙여 써요(가나다 상사 → 가나다상사).' + (st.rule.vf !== 'v01' && onMap().ver ? ' 판이 10개를 넘으면 어떤 프로그램에선 ' + fmtVer(10, st.rule.vf) + '이 ' + fmtVer(2, st.rule.vf) + '보다 앞에 와요. 두 자리(v01)를 추천해요.' : '');
    var on = onMap();
    Array.prototype.forEach.call(root.querySelectorAll('.fn-fo'), function(l){ l.hidden = !on[l.getAttribute('data-on')]; });
  }
  function renderMake(){
    var m = st.make;
    el.mfs.innerHTML = st.rule.order.filter(function(f){ return f.on; }).map(function(f){
      var k = f.k, id = IDP + 'm' + k;
      if (k === 'date') return '<div class="fn-mf" data-k="date"><label class="ndt-k" for="' + id + '">날짜</label><div class="fn-inrow"><input class="ndt-in" type="date" id="' + id + '" data-f="m-date"><button type="button" class="ndt-btn sm fn-today">오늘</button></div></div>';
      if (k === 'ver') return '<div class="fn-mf" data-k="ver"><label class="ndt-k" for="' + id + '">버전</label><div class="fn-inrow fn-vrow"><button type="button" class="ndt-btn sm fn-vm" aria-label="버전 하나 내리기">−</button>' +
        '<input class="ndt-in fn-vin" id="' + id + '" data-f="m-ver" inputmode="numeric" maxlength="3" autocomplete="off"><button type="button" class="ndt-btn sm fn-vp" aria-label="버전 하나 올리기">+</button></div></div>';
      return '<div class="fn-mf" data-k="' + k + '"><label class="ndt-k" for="' + id + '">' + NAMES[k] + '</label><input class="ndt-in" id="' + id + '" data-f="m-' + k + '" maxlength="' + MAXF + '" autocomplete="off" placeholder="' + PH[k] + '"' + (k === 'doc' ? ' list="' + IDP + 'docs"' : '') + '></div>';
    }).join('');
    ['client', 'doc', 'author'].forEach(function(k){ var i = F('m-' + k); if (i) i.value = m[k]; });
    var d = F('m-date'); if (d) d.value = m.date;
    var v = F('m-ver'); if (v) v.value = m.ver;
    el.extc.value = m.extc;
  }
  function setInputs(){ F('f-date').value = st.fix.date; F('f-client').value = st.fix.client; F('f-author').value = st.fix.author; if (el.ta.value !== st.fix.text) el.ta.value = st.fix.text; }
  function paintMake(){
    var m = st.make, on = onMap(), ps = made(), x = ext(), nm = plain(ps, x);
    el.rule.innerHTML = '<span class="fn-rk">규칙</span>' + st.rule.order.filter(function(f){ return f.on; }).map(function(f, i){
      return (i && st.rule.sep ? '<i class="fn-s">' + E(st.rule.sep) + '</i>' : '') + '<span class="fn-pill fn-p-' + f.k + '">' + NAMES[f.k] + '</span>'; }).join('') + '<i class="fn-x">.확장자</i>';
    el.name.innerHTML = ps.length ? html(ps, x) : '<span class="fn-empty">칸을 채우면 여기에 이름이 나와요</span>';
    Array.prototype.forEach.call(root.querySelectorAll('.fn-ext'), function(b){ b.setAttribute('aria-pressed', String(b.getAttribute('data-x') === m.ext)); });
    el.extc.hidden = m.ext !== '*';
    el.next.hidden = !on.ver; el.next.textContent = '다음 버전 → ' + fmtVer(Math.min(MAXV, m.ver + 1), st.rule.vf);
    var vm = $('.fn-vm'); if (vm) vm.disabled = m.ver <= 1;
    var notes = [], bad = [];
    ['client', 'doc', 'author'].forEach(function(k){ if (on[k]) bads(m[k]).forEach(function(c){ if (bad.indexOf(c) < 0) bad.push(c); }); });
    if (bad.length) notes.push('<b class="fn-w">' + E(quote(bad)) + '는 파일 이름에 못 써서 뺐어요.</b>');
    var empty = ['client', 'doc', 'author'].filter(function(k){ return on[k] && !clean(m[k]); }).map(function(k){ return NAMES[k]; });
    if (empty.length) notes.push('비운 칸(' + empty.join('·') + ')은 이름에서 빠져요.');
    if (nm.length > LONG) notes.push('<b class="fn-w">이름이 길어요(' + nm.length + '자) — 폴더 주소와 합쳐 너무 길면 안 열릴 수 있어요.</b>');
    if (!notes.length && on.ver) notes.push('고친 파일은 「다음 버전」 이름으로 「다른 이름으로 저장」하세요.');
    el.mnote.innerHTML = notes.join(' ');
    el.ex.hidden = !st.ex;
  }
  function noticeText(){
    var on = onMap(), m = st.make, R = st.rule, list = R.order.filter(function(f){ return f.on; }), x = ext();
    var L = ['[우리 팀 파일 이름 규칙]', '오늘부터 파일 이름을 아래 규칙으로 맞춰 주세요.', '', '■ 이렇게 이어 써요'];
    L.push(list.map(function(f){ return NAMES[f.k]; }).join(R.sep || ' + ') + '.확장자');
    L.push('', '■ 칸마다');
    list.forEach(function(f){
      var k = f.k, v = sample1(k);
      if (k === 'date') L.push('- 날짜: 만든 날(고친 날)을 ' + (R.df === 'yymmdd' ? '6자리로' : R.df === 'yyyymmdd' ? '8자리로' : '연-월-일로') + ' → ' + v);
      else if (k === 'ver') L.push('- 버전: ' + fmtVer(1, R.vf) + '에서 시작해 고칠 때마다 하나씩 올려요 → ' + [1, 2, 3].map(function(n){ return fmtVer(n, R.vf); }).join(' → '));
      else if (k === 'doc') L.push('- 문서 종류: 견적서·회의록·보고서처럼 → ' + v);
      else if (k === 'author') L.push('- 작성자: 이름만 → ' + v);
      else L.push('- 거래처·프로젝트: 띄어쓰기 없이 → ' + v);
    });
    L.push('- ' + (R.sep ? '칸 사이는 ' + SEP_TXT[R.sep].replace(/ (.)$/, '($1)') + '로 이어요.' : '칸 사이는 띄우지 않고 붙여 써요.') + ' 칸 안의 띄어쓰기는 붙여 써요.');
    L.push('', '■ 이런 말은 쓰지 않아요', '「최종」「진짜최종」「수정」「복사본」「(1)」 — ' + (on.ver ? '버전 번호가 가장 큰 파일이 마지막 판이에요.' : '날짜로 어느 게 마지막인지 구분해요.'));
    // 두 번째 예시 = 이틀 뒤(주말이면 다음 월요일 — 회사 공지에 토·일 날짜가 보이지 않게)
    var d2 = NDT.addDays(m.date, 2), wkd = false; while (/[토일]/.test(NDT.dateKo(d2))){ d2 = NDT.addDays(d2, 1); wkd = true; }
    var e1 = plain(made({ ver: 1 }), x), e2 = plain(made({ ver: 2, date: d2 }), x), lb2 = on.date ? (wkd ? '며칠 뒤 고쳤을 때' : '이틀 뒤 고쳤을 때') : '고쳤을 때';
    if (e2 === e1){ e2 = plain(made({ ver: 1, doc: '회의록' }), 'docx'); lb2 = '다른 문서'; }
    L.push('', '■ 예시', '- 처음 만들 때: ' + e1, '- ' + lb2 + ': ' + e2, '', '이름 순으로 정렬하면 ' + (on.date && on.ver ? '날짜·버전' : on.date ? '날짜' : '이름') + ' 순서대로 줄을 서요.');
    return L.join('\n');
  }
  var lastFix = null;
  function chip(kind, t){ return '<span class="fn-c ' + kind + '">' + E(t) + '</span>'; }
  function paintFix(){
    var f = lastFix = fixRows(), rows = f.rows, on = f.on, n = rows.length;
    el.rows.innerHTML = rows.map(function(r, i){
      var c = [];
      if (r.clash) c.push(chip('bad', '이름 겹침' + (on.ver ? '' : ' — 버전 칸을 켜세요')));
      if (!r.ps.length) c.push(chip('bad', '이름이 비어요'));
      if (r.same) c.push(chip('ok', '이미 규칙대로'));
      if (r.vague.length) c.push(chip('warn', quote(r.vague) + (on.ver ? ' → ' + fmtVer(r.ver, st.rule.vf) : ' 뺌')));
      if (r.tail && on.ver) c.push(chip('warn', '끝 숫자 → ' + fmtVer(r.ver, st.rule.vf)));
      if (r.unsure && on.ver) c.push(chip('warn', '순서 확인'));
      if (on.date && r.date) c.push(chip('ok', '날짜 읽음 ' + NDT.dateKo(r.date)));
      if (r.noDate) c.push(chip('warn', '날짜 없음 → ' + NDT.dateKo(f.fd)));
      if (r.bad.length) c.push(chip('warn', '못 쓰는 글자 뺌 ' + quote(r.bad)));
      if (r.path) c.push(chip('info', '폴더 주소 뺌'));
      return '<li class="fn-r' + (r.clash || !r.ps.length ? ' is-bad' : '') + '"><span class="fn-rn">' + (i + 1) + '</span>' +
        '<span class="fn-old" title="' + E(r.raw) + '">' + E(r.base || r.raw) + '</span><span class="fn-arr" aria-hidden="true">→</span>' +
        '<span class="fn-new">' + (r.ps.length ? html(r.ps, r.ext) : '—') + '</span><span class="fn-chips">' + c.join('') + '</span>' +
        '<span class="fn-rmv"><button type="button" class="ndt-btn sm ghost fn-lmv" data-i="' + i + '" data-d="-1" aria-label="' + (i + 1) + '번 줄 위로"' + (i ? '' : ' disabled') + '>▲</button>' +
        '<button type="button" class="ndt-btn sm ghost fn-lmv" data-i="' + i + '" data-d="1" aria-label="' + (i + 1) + '번 줄 아래로"' + (i < n - 1 ? '' : ' disabled') + '>▼</button></span></li>';
    }).join('');
    var vg = rows.filter(function(r){ return r.vague.length; }).length, us = rows.filter(function(r){ return r.unsure; }).length, cl2 = rows.filter(function(r){ return r.clash; }).length;
    el.fsum.innerHTML = n ? '<b>' + n + '개</b> 이름' + (vg ? ' · 「최종·수정·(1)」 같은 말 <b>' + vg + '개</b>' : '') + (on.ver && us ? ' · 순서 확인 <b>' + us + '줄</b>' : '') + (cl2 ? ' · <b class="fn-w">겹치는 이름 ' + cl2 + '개</b>' : '') + (f.more ? ' · ' + MAXL + '줄까지만 봤어요' : '')
      : '파일 이름을 붙여 넣으면 바꿀 이름이 여기에 나와요.';
    el.unsure.hidden = !(on.ver && us);
    el.lcopy.disabled = el.ncopy2.disabled = !n; el.sort.hidden = !n;
    el.sold.innerHTML = rows.map(function(r){ return r.base || r.raw; }).sort(cmp).map(function(s){ return '<li>' + E(s) + '</li>'; }).join('');
    el.snew.innerHTML = rows.filter(function(r){ return r.ps.length; }).sort(function(a, b){ return cmp(a.name, b.name); }).map(function(r){ return '<li>' + html(r.ps, r.ext) + '</li>'; }).join('');
  }
  function paint(){ paintMake(); paintFix(); el.npre.textContent = noticeText(); }
  function all(){ renderRule(); renderMake(); setInputs(); paint(); }

  // ── 입력 ──
  root.addEventListener('input', function(e){
    var t = e.target, f = t.getAttribute('data-f'); if (!f) return;
    var m = st.make;
    if (f === 'm-client' || f === 'm-doc' || f === 'm-author'){ m[f.slice(2)] = cl(t.value, MAXF); exOff(); renderRuleEx(); }
    else if (f === 'm-date'){ m.date = okKey(t.value) || m.date; m.day = today(); renderRuleEx(); }
    else if (f === 'm-ver'){ var v = parseInt(t.value.replace(/\D/g, ''), 10); if (v >= 1 && v <= MAXV){ m.ver = v; renderRuleEx(); } }
    else if (f === 'm-extc'){ m.extc = t.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 8); }
    else if (f === 'f-text'){ st.fix.text = t.value.slice(0, MAXT); exOff(); }
    else if (f === 'f-date'){ st.fix.date = okKey(t.value) || st.fix.date; st.fix.day = today(); }
    else if (f === 'f-client' || f === 'f-author'){ st.fix[f.slice(2)] = cl(t.value, MAXF); exOff(); }
    save(); paint();
  });
  root.addEventListener('focusout', function(e){
    var f = e.target.getAttribute && e.target.getAttribute('data-f');
    if (f === 'm-ver') e.target.value = st.make.ver;
    if (f === 'm-date' && !okKey(e.target.value)) e.target.value = st.make.date;
    if (f === 'f-date' && !okKey(e.target.value)) e.target.value = st.fix.date;
  });
  function renderRuleEx(){ Array.prototype.forEach.call(el.order.querySelectorAll('.fn-oex'), function(s, i){ s.textContent = sample1(st.rule.order[i].k); }); }
  root.addEventListener('change', function(e){
    var t = e.target, o = t.getAttribute('data-o'), r = t.getAttribute('data-r');
    if (o){
      var f = st.rule.order.filter(function(x){ return x.k === o; })[0], left = st.rule.order.filter(function(x){ return x.on; }).length;
      if (!t.checked && left <= 1){ t.checked = true; say('칸이 하나는 있어야 해요.', t); return; }
      f.on = t.checked; save(); renderRule(); renderMake(); paint();
      var c = root.querySelector('input[data-o="' + o + '"]'); if (c) c.focus();
      say(NAMES[o] + ' 칸을 ' + (f.on ? '켰어요.' : '껐어요.'), el.order);
    } else if (r){ st.rule[r] = t.value; save(); renderRule(); renderMake(); paint(); }
  });
  function bump(d){
    var v = Math.max(1, Math.min(MAXV, st.make.ver + d)); if (v === st.make.ver) return false;
    st.make.ver = v; var i = F('m-ver'); if (i) i.value = v; save(); renderRuleEx(); paint(); return true;
  }
  root.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !root.contains(b)) return;
    var c = b.classList;
    if (c.contains('fn-mv')){
      var k = b.getAttribute('data-k'), d = +b.getAttribute('data-mv'), o = st.rule.order, i = -1;
      o.forEach(function(f, j){ if (f.k === k) i = j; });
      var j2 = i + d; if (i < 0 || j2 < 0 || j2 >= o.length) return;
      var tmp = o[i]; o[i] = o[j2]; o[j2] = tmp; save(); renderRule(); renderMake(); paint();
      var nb = el.order.querySelector('.fn-mv[data-k="' + k + '"][data-mv="' + d + '"]');
      (nb && !nb.disabled ? nb : el.order.querySelector('.fn-mv[data-k="' + k + '"]:not([disabled])')).focus();
      say(NAMES[k] + ' 칸을 ' + (j2 + 1) + '번째로 옮겼어요.', el.order);
    } else if (c.contains('fn-ext')){
      st.make.ext = b.getAttribute('data-x'); save(); paint(); if (st.make.ext === '*') el.extc.focus();
    } else if (c.contains('fn-today')){
      st.make.date = today(); st.make.day = st.make.date; F('m-date').value = st.make.date; save(); renderRuleEx(); paint();
    } else if (c.contains('fn-vm')) bump(-1);
    else if (c.contains('fn-vp')) bump(1);
    else if (c.contains('fn-next')){
      if (bump(1)) say(ro(fmtVer(st.make.ver, st.rule.vf)) + ' 올렸어요. 「이름 복사」로 새 이름을 가져가세요.', b);
      else say('버전은 ' + MAXV + '까지예요.', b);
    } else if (c.contains('fn-copy')){
      var nm = plain(made(), ext());
      if (!nm){ say('칸을 채우면 이름을 복사할 수 있어요.', b); return; }
      NDT.copy(nm, { btn: b, fallbackParent: $('.fn-out') });
    } else if (c.contains('fn-ncopy')){
      NDT.copy(noticeText(), { btn: b, fallbackParent: $('.fn-nbox') });
    } else if (c.contains('fn-lcopy') || c.contains('fn-ncopy2')){
      var rows = (lastFix || fixRows()).rows.filter(function(r){ return r.ps.length; });
      var txt = rows.map(function(r){ return c.contains('fn-lcopy') ? (r.base || r.raw) + ' → ' + r.name : r.name; }).join('\n');
      NDT.copy(txt, { btn: b, fallbackParent: $('.fn-facts') });
    } else if (c.contains('fn-lmv')){
      var lines = fixLines(), a = +b.getAttribute('data-i'), z = a + +b.getAttribute('data-d');
      if (z < 0 || z >= lines.length || a >= lines.length) return;
      var t2 = lines[a]; lines[a] = lines[z]; lines[z] = t2;
      st.fix.text = lines.join('\n'); el.ta.value = st.fix.text; exOff(); save(); paint();
      var nb2 = el.rows.querySelector('.fn-lmv[data-i="' + z + '"][data-d="' + b.getAttribute('data-d') + '"]');
      (nb2 && !nb2.disabled ? nb2 : el.rows.querySelector('.fn-lmv[data-i="' + z + '"]:not([disabled])')).focus();
      say((a + 1) + '번 줄을 ' + (z + 1) + '번으로 옮겼어요.', el.rows);
    } else if (c.contains('fn-taclr')){
      NDT.confirm2(b, '한 번 더 누르면 비워요', function(){ st.fix.text = ''; el.ta.value = ''; exOff(); save(); paint(); el.ta.focus(); say('붙여 넣은 이름을 비웠어요.', el.rows); });
    } else if (c.contains('fn-sample')){
      NDT.confirm2(b, '한 번 더 누르면 예시로 바꿔요', function(){ st = sample(); store.clear(); all(); say('예시로 되돌렸어요.', b); });
    }
  });
  el.ta.addEventListener('keydown', function(e){ if (e.key === 'Escape') el.ta.blur(); });

  // 다른 창에서 고치면 이 창도 맞춤(적던 칸·커서는 그대로)
  store.onChange(function(v){
    var a = document.activeElement, keep = a && root.contains(a) && a.getAttribute('data-f') ? { f: a.getAttribute('data-f'), s: a.selectionStart, e: a.selectionEnd } : null;
    st = fromSaved(v); all();
    if (keep){ var t = F(keep.f); if (t){ t.focus(); try { if (keep.s != null) t.setSelectionRange(Math.min(keep.s, t.value.length), Math.min(keep.e, t.value.length)); } catch(x){} } }
  });
  // 자정이 지나면: 「오늘」로 둔 날짜만 새 날짜로(직접 고른 날짜는 그대로 — 다음에 열 때 그날로)
  NDT.onNewDay(function(k, old){
    if (st.make.date === old){ st.make.date = k; st.make.day = k; }
    if (st.fix.date === old){ st.fix.date = k; st.fix.day = k; }
    save(); renderMake(); setInputs(); renderRule(); paint();
  });

  paintFoot(); all();
});
