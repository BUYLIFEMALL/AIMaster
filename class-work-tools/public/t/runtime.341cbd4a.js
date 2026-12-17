/* © BUYLIFE (buylife.xyz) AIMaster AI Class 「바이브코딩 업무 도구 프롬프트」 공용 스크립트. 원본 변환: scripts/port-original.mjs */
/* 🔥 업무 도구 많이 쓰는 순위 — 화면 글자 만들기(한 곳에서만). 빌드(build.mjs 7.55, 검색 노출용 정적 글자)와 페이지(runtime.js, 열 때 최신으로 바꿈)가 함께 씀.
   데이터: 이 앱에서는 순위 띠를 빼서 쓰지 않는다(원본 서버 데이터).
   규칙은 모션 순위와 같음(대표 결정 2026-09-25): 최근 7일 · 프롬프트 복사 30번 미만이면 «처음이라면 이것부터» 추천(가짜 순위 금지) · «참고용» 표기
   ⛔ 전역은 NDTRank 하나만. 빌드는 vm 으로 이 파일을 읽어 같은 함수를 씀. */
(function(g){
  var MIN_TOTAL = 30, KOFF = 9 * 3600 * 1000;
  function parseRankDoc(j){
    try {
      var s = j && j.fields && j.fields.payload && j.fields.payload.stringValue;
      if (!s) return null;
      var d = JSON.parse(s);
      return d && Array.isArray(d.top) ? d : null;
    } catch (e) { return null; }
  }
  function whenLabel(ms){
    if (!ms) return '';
    var d = new Date(ms + KOFF);
    return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 ' + d.getUTCHours() + '시 기준';
  }
  // names: { id: 도구 이름 } — 지금 공개 안 된 도구는 뺀다 · starter: 추천 id 목록(catalog.json rankStarter)
  function model(data, names, starter){
    var known = function(c){ return Object.prototype.hasOwnProperty.call(names, c); };
    if (data && data.total7 >= MIN_TOTAL){
      var items = data.top.filter(function(x){ return known(x.c); }).map(function(x){ return { id: x.c, name: names[x.c], n: x.n, d: x.d }; });
      if (items.length){
        var max = items[0].n || 1;
        items.forEach(function(it){ it.w = Math.max(8, Math.round(it.n / max * 100)); });
        return { mode: 'rank', items: items, when: whenLabel(data.updatedAt) };
      }
    }
    return { mode: 'starter', items: (starter || []).filter(known).map(function(c){ return { id: c, name: names[c] }; }), when: '' };
  }
  function delta(d){
    if (d === 'new') return '<span class="rk-d new">NEW</span>';
    if (typeof d !== 'number') return '';
    if (d > 0) return '<span class="rk-d up" title="지난주보다 ' + d + '계단 올라감">▲' + d + '</span>';
    if (d < 0) return '<span class="rk-d down" title="지난주보다 ' + (-d) + '계단 내려감">▼' + (-d) + '</span>';
    return '<span class="rk-d same" title="지난주와 같음">–</span>';
  }
  // esc: 글자 안전 처리 함수 → { strip(좁은 화면 띠), rail(넓은 화면 오른쪽 칸) }
  function html(m, esc){
    var rank = m.mode === 'rank';
    var a = function(it, inner){ return '<a href="/' + esc(it.id) + '">' + inner + '</a>'; };
    var strip = '<span class="rk-lab">' + (rank ? '🔥 많이 쓰는' : '✨ 처음이라면 이것부터') + '</span>'
      + '<ol class="rk-chips">' + m.items.map(function(it, i){ return '<li>' + a(it, rank ? '<b>' + (i + 1) + '</b> ' + esc(it.name) + ' ' + delta(it.d) : esc(it.name)) + '</li>'; }).join('') + '</ol>'
      + '<span class="rk-when">' + (rank ? '최근 7일 · 6시간마다 갱신' + (m.when ? ' · ' + esc(m.when) : '') + ' · 참고용' : '추천 · 프롬프트 복사가 30번 모이면 «많이 쓰는 순위»로 바뀌어요') + '</span>';
    var rail = '<div class="rank-box ' + (rank ? 'is-rank' : 'is-starter') + '">'
      + '<h2 class="rk-h">' + (rank ? '🔥 많이 쓰는 TOP 10' : '✨ 처음이라면 이것부터') + '</h2>'
      + '<p class="rk-sub">' + (rank ? '프롬프트 복사 기준 · 최근 7일 · 6시간마다 갱신' + (m.when ? '<br>' + esc(m.when) : '') + ' · 참고용' : '추천 ' + m.items.length + '가지예요. 프롬프트 복사가 30번 모이면 «많이 쓰는 순위»로 바뀌어요.') + '</p>'
      + '<ol class="rk-list">' + m.items.map(function(it, i){
          return '<li>' + a(it, rank
            ? '<i>' + (i + 1) + '</i><span class="rk-n">' + esc(it.name) + '</span><span class="rk-c">' + it.n + '회 ' + delta(it.d) + '</span><span class="rk-bar"><em style="width:' + it.w + '%"></em></span>'
            : '<i>✓</i><span class="rk-n">' + esc(it.name) + '</span>') + '</li>';
        }).join('') + '</ol>'
      + (rank ? '<p class="rk-note">같은 사람이 하루에 여러 번 복사해도 1번으로 세요. 도구에 적은 내용은 모으지 않아요.</p>' : '')
      + '</div>';
    return { strip: strip, rail: rail };
  }
  g.NDTRank = { parseRankDoc: parseRankDoc, model: model, html: html, MIN_TOTAL: MIN_TOTAL };
})(typeof window !== 'undefined' ? window : globalThis);

/* 바이브코딩 업무 도구 프롬프트 — 공통 런타임(NDT) + 페이지 동작(찾기·칩·「어디서 만들까요?」·프롬프트 복사)
   빌드가 runtime.js → apps/*.js 순서로 이어 붙여 /tools/tools.js 하나로 내보내고, 맨 끝에 NDT.boot() 을 붙인다.
   앱 규격: NDT.register('<id>', function(root, NDT){ ... }) — root = 카드 안 <div class="tl-app" data-app="<id>">
   ⛔ alert/confirm/prompt 금지(NDT.confirm2 사용) · 외부 라이브러리·네트워크 금지 · 전역 변수 금지 · 저장은 NDT.store(id)만 */
(function(){
  'use strict';
  var apps = {}, booted = false;
  function $all(sel, el){ return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }

  var NDT = window.NDT = {
    register: function(id, mount){ apps[id] = mount; if (booted) mountOne(id); },
    esc: function(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); },
    now: function(){ return Date.now(); },
    uid: function(){ return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); },
    // 「mm:ss」(1시간 넘으면 「h:mm:ss」) — 부호는 부르는 쪽이 붙임
    fmt: function(ms){
      var s = Math.floor(Math.abs(ms) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
      var mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
      return h ? h + ':' + mm + ':' + ss : mm + ':' + ss;
    },
    // 남은 시간처럼 「올림」 표시가 필요할 때 (00:00이 되기 전 1초 동안 00:00으로 보이지 않게)
    fmtCeil: function(ms){ return NDT.fmt(Math.ceil(Math.abs(ms) / 1000) * 1000); },
    won: function(n){ n = Math.round(Number(n) || 0); return n.toLocaleString('ko-KR'); },
    store: function(id){
      var k = (typeof window.__BL_UID === 'string' && /^[0-9a-f-]{36}$/.test(window.__BL_UID)) ? 'ndt_u:' + window.__BL_UID + ':' + id : null; // 회원별 저장
      return {
        get: function(def){ try { if (!k) return def; var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch(e){ return def; } },
        set: function(v){ try { if (!k) return false; localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } },
        clear: function(){ try { if (k) localStorage.removeItem(k); } catch(e){} },
        // 다른 탭에서 같은 도구 저장 내용이 바뀌면 fn(새 값) → 멈춤 함수
        onChange: function(fn){ function h(e){ if (e.key !== k) return; var v = null; try { v = e.newValue ? JSON.parse(e.newValue) : null; } catch(x){} fn(v); } window.addEventListener('storage', h); return function(){ window.removeEventListener('storage', h); }; }
      };
    },
    // 복사: 성공하면 true. 막히면 fallbackParent 안에 글상자를 펼쳐 손으로 복사하게 함.
    copy: function(text, opts){
      opts = opts || {};
      var btn = opts.btn;
      if (btn){ if (btn.dataset.ndtCopyLabel == null) btn.dataset.ndtCopyLabel = btn.textContent; if (btn.__ndtCopyT){ clearTimeout(btn.__ndtCopyT); btn.__ndtCopyT = 0; } }
      var label = btn ? btn.dataset.ndtCopyLabel : '';
      function legacy(){
        var ok = false, ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
        document.body.appendChild(ta);
        try { ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch(e){}
        document.body.removeChild(ta); return ok;
      }
      function done(ok){
        if (btn){
          btn.textContent = ok ? (opts.okText || '복사됨') : (opts.failText || '복사가 막혔어요 · 아래에서 복사'); btn.classList.toggle('ndt-ok', ok);
          btn.__ndtCopyT = setTimeout(function(){ btn.textContent = label; btn.classList.remove('ndt-ok'); delete btn.dataset.ndtCopyLabel; btn.__ndtCopyT = 0; }, 1800);
        }
        NDT.say(ok ? '복사했어요' : '복사가 막혔어요. 펼쳐진 글상자에서 직접 복사해 주세요');
        var fb0 = opts.fallbackParent ? opts.fallbackParent.querySelector('textarea.ndt-fb') : null;
        if (ok && fb0) fb0.hidden = true;
        if (!ok && opts.fallbackParent){
          var fb = opts.fallbackParent.querySelector('textarea.ndt-fb');
          if (!fb){ fb = document.createElement('textarea'); fb.className = 'ndt-fb'; fb.readOnly = true; fb.setAttribute('aria-label', '직접 복사할 내용'); opts.fallbackParent.appendChild(fb); }
          fb.hidden = false; fb.value = text; fb.focus(); fb.select();
        }
        return ok;
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false)
          return navigator.clipboard.writeText(text).then(function(){ return done(true); }, function(){ return done(legacy()); });
      } catch(e){}
      return Promise.resolve(done(legacy()));
    },
    download: function(filename, text, mime){
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var a = document.createElement('a'), url = '';
      try { url = URL.createObjectURL(blob); a.href = url; } catch(e){ a.href = 'data:' + (mime || 'text/plain;charset=utf-8') + ',' + encodeURIComponent(text); }
      a.download = filename; a.rel = 'noopener'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      if (url) setTimeout(function(){ URL.revokeObjectURL(url); }, 2000);
    },
    // 엑셀에서 바로 열리는 CSV (한글 깨짐 방지 BOM)
    //   엑셀이 숫자·날짜·수식으로 바꿔 버리는 칸은 ="…"로 글자 그대로: =·+·-·@로 시작하는 글, 앞자리 0, 1E5, (1), 1.10, 12자리 넘는 숫자
    //   opts.text = [칸 번호…] 를 주면 그 칸은 늘 글자로(예: 이름·업무 이름 칸의 「10-3」「1:1」「3/4」가 날짜·시각으로 바뀌지 않게)
    csv: function(filename, rows, opts){
      var textCols = (opts && opts.text) || [];
      var t = rows.map(function(r){ return r.map(function(c, ci){
        c = String(c == null ? '' : c);
        var already = /^="[\s\S]*"$/.test(c);
        var risky = (/^[=+\-@]/.test(c) && !/^[+-]?\d+(\.\d+)?$/.test(c)) || /^0\d+$/.test(c) || /^\d+(\.\d+)?[eE][+-]?\d+$/.test(c) || /^\(\d+(\.\d+)?\)$/.test(c) || /^\d+\.\d*0$/.test(c) || /^\d{12,}$/.test(c);
        if (!already && c !== '' && (risky || textCols.indexOf(ci) >= 0)) c = '="' + c.replace(/"/g, '""') + '"';
        return /[",\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
      }).join(','); }).join('\r\n');
      NDT.download(filename, '\uFEFF' + t, 'text/csv;charset=utf-8');
    },
    // 엑셀·구글 시트에서 복사한 표(탭) · CSV · 줄마다 한 개 → [[칸,…],…]
    parseTable: function(text){
      text = String(text || '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
      if (!text.trim()) return [];
      if (text.indexOf('\t') < 0 && text.split('\n').every(function(l){ return !l.trim() || /^\s*[-+]?[\d,]+(\.\d+)?\s*(원|개|명|%)?\s*$/.test(l); }))
        return text.split('\n').map(function(l){ return [l.trim()]; }).filter(function(r){ return r[0] !== ''; });
      var delim = text.indexOf('\t') >= 0 ? '\t' : (text.indexOf(',') >= 0 && /^[^\n]*,/.test(text) ? ',' : null);
      if (!delim) return text.split('\n').map(function(l){ return [l.trim()]; }).filter(function(r){ return r[0] !== ''; });
      var rows = [], row = [], cell = '', q = false;
      // 칸 머리의 따옴표는 같은 칸 끝(구분자·줄바꿈·글 끝 바로 앞)에 닫는 따옴표가 있을 때만 「감싼 칸」으로 읽음 — 「"최고」 같은 글이 뒤 줄을 삼키지 않게
      function closes(i){ for (var j = i + 1; j < text.length; j++){ if (text[j] === '"'){ if (text[j + 1] === '"'){ j++; continue; } var nx = text[j + 1]; return nx === undefined || nx === delim || nx === '\n'; } } return false; }
      for (var i = 0; i < text.length; i++){
        var ch = text[i];
        if (q){
          if (ch === '"'){ if (text[i + 1] === '"'){ cell += '"'; i++; } else q = false; }
          else cell += ch;
        } else if (ch === '"' && cell === '' && closes(i)) q = true;
        else if (ch === delim){ row.push(cell.trim()); cell = ''; }
        else if (ch === '\n'){ row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
        else cell += ch;
      }
      row.push(cell.trim()); rows.push(row);
      return rows.map(function(r){ return r.map(function(c){ var m = /^="(.*)"$/.exec(c); return m ? m[1].replace(/""/g, '"') : c; }); })
        .filter(function(r){ return r.some(function(c){ return c !== ''; }); });
    },
    // 소리 장치 깨우기 — 버튼을 누른 순간에 부를 것(아이폰 사파리는 누른 순간에만 허락)
    unlockAudio: function(){
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
        var ctx = NDT._ac || (NDT._ac = new AC());
        if (ctx.state === 'suspended'){ var r = ctx.resume(); if (r && r.catch) r.catch(function(){}); }
        return ctx;
      } catch(e){ return null; }
    },
    // ms 뒤에 울릴 소리를 미리 예약 → 취소 함수 (숨은 탭에서 타이머가 늦어져도 소리는 제시간)
    beepAt: function(ms, kind){
      var ctx = NDT.unlockAudio(); if (!ctx) return function(){};
      var seq = kind === 'end' ? [[880, 0, .18], [660, .22, .18], [880, .44, .3]] : kind === 'tick' ? [[1200, 0, .05]] : [[740, 0, .16], [740, .24, .16]];
      var base = ctx.currentTime + Math.max(0, Number(ms) || 0) / 1000, nodes = [];
      try {
        seq.forEach(function(s){
          var o = ctx.createOscillator(), g = ctx.createGain(), t = base + s[1];
          o.type = 'sine'; o.frequency.value = s[0]; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + s[2]);
          o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + s[2] + 0.05); nodes.push(o);
        });
      } catch(e){}
      return function(){ nodes.forEach(function(o){ try { o.stop(); o.disconnect(); } catch(e){} }); nodes = []; };
    },
    // 짧은 알림음 지금 바로 — 사용자가 버튼을 한 번 누른 뒤부터 소리가 남(브라우저 규칙)
    beep: function(kind){ NDT.beepAt(0, kind); },
    // 「크게 보기」: 전체 화면(되면) + 안 되면 화면을 덮는 크게 보기. 다시 누르거나 Esc로 닫힘.
    big: function(el, onChange){
      var on = !el.classList.contains('ndt-big');
      function set(v){
        el.classList.toggle('ndt-big', v); document.documentElement.classList.toggle('ndt-big-open', v);
        var x = el.querySelector(':scope > .ndt-big-x');
        if (v && !x){ x = document.createElement('button'); x.type = 'button'; x.className = 'ndt-big-x'; x.textContent = '× 작게'; x.setAttribute('aria-label', '크게 보기 닫기'); x.addEventListener('click', function(){ close(); }); el.appendChild(x); }
        if (!v && x) x.remove();
        if (onChange) onChange(v);
      }
      function close(){
        document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('keydown', onKey);
        if (el.classList.contains('ndt-big')) set(false);
        try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function(){}); } catch(e){}
      }
      function onFs(){ if (!document.fullscreenElement && el.classList.contains('ndt-big')) close(); }
      function onKey(e){ if (e.key === 'Escape' && el.classList.contains('ndt-big')) close(); }
      if (on){
        set(true);
        el.__ndtBigClose = close;
        try { if (el.requestFullscreen) el.requestFullscreen().catch(function(){}); } catch(e){}
        document.addEventListener('fullscreenchange', onFs); document.addEventListener('keydown', onKey);
      } else if (el.__ndtBigClose){ el.__ndtBigClose(); }
      else { set(false); }
      return on;
    },
    // 인쇄: el 안의 내용만 인쇄(페이지의 나머지는 숨김). 입력 칸은 글자로 바꾸고, 버튼·.ndt-noprint·[hidden] 은 뺀다.
    //   title 을 주면 인쇄본 맨 위 제목 + 인쇄하는 동안 문서 제목(= 「PDF로 저장」 파일 이름)
    print: function(el, title, opts){
      opts = opts || {};
      var box = document.getElementById('ndt-print');
      if (!box){ box = document.createElement('div'); box.id = 'ndt-print'; document.body.appendChild(box); }
      box.innerHTML = ''; var c = el.cloneNode(true);
      var src = $all('input, textarea, select', el), dst = $all('input, textarea, select', c);   // 지우기 전에 짝부터 (순서가 같을 때)
      dst.forEach(function(d, i){
        var s = src[i]; if (!s) return;
        var sp = document.createElement('span'); sp.className = 'ndt-pv';
        sp.textContent = (s.type === 'checkbox' || s.type === 'radio') ? (s.checked ? '☑' : '☐') : s.tagName === 'SELECT' ? (s.options[s.selectedIndex] ? s.options[s.selectedIndex].text : '') : (s.value || '');
        d.replaceWith(sp);
      });
      $all('button, .ndt-noprint, [hidden], .ndt-big-x', c).forEach(function(b){ b.remove(); });
      c.classList.remove('ndt-big');
      if (title && opts.heading !== false){ var h = document.createElement('h1'); h.className = 'ndt-ptitle'; h.textContent = title; box.appendChild(h); }
      box.appendChild(c); document.body.classList.add('ndt-printing');
      var oldTitle = document.title, fileName = opts.fileName || title; if (fileName) document.title = fileName;
      var done = false, clean = function(){ if (done) return; done = true; document.body.classList.remove('ndt-printing'); box.innerHTML = ''; document.title = oldTitle; window.removeEventListener('afterprint', clean); };
      window.addEventListener('afterprint', clean);
      setTimeout(function(){ window.print(); setTimeout(clean, 1500); }, 50);
    },
    // 지우기 같은 되돌릴 수 없는 동작: 한 번 누르면 「한 번 더 누르면 …」으로 바뀌고 3초 안에 다시 누르면 실행
    //   ✕ 같은 아이콘 버튼은 aria-label 도 같은 글로 잠시 바꿔 화면 읽기 프로그램에 들리게 함
    confirm2: function(btn, msg, fn){
      if (btn.dataset.ndtArm === '1'){ NDT.disarm(btn); fn(); return; }
      var m = msg || '한 번 더 누르면 실행';
      btn.dataset.ndtArm = '1'; btn.dataset.ndtLabel = btn.textContent;
      // 무장 중 폭은 그대로(글은 그 폭 안에서 두 줄까지) — 옆 단추가 밀리지 않아 같은 자리를 두 번 누르면 됨.
      //   단, ✕ 같은 작은 아이콘 단추(48px 미만)는 폭을 고정하지 않고 확인 글 한 줄만큼 넓어지게(ndt-arm-grow)
      var wpx = btn.getBoundingClientRect().width;
      if (wpx >= 48){ btn.dataset.ndtW = btn.style.width || ''; btn.style.width = wpx + 'px'; }
      else if (wpx > 0) btn.classList.add('ndt-arm-grow');
      btn.textContent = m; btn.classList.add('ndt-arm');
      if (btn.hasAttribute('aria-label')){ btn.dataset.ndtAria = btn.getAttribute('aria-label'); btn.setAttribute('aria-label', m); }
      NDT.say(m);
      btn.__ndtArmT = setTimeout(function(){ if (btn.dataset.ndtArm === '1') NDT.disarm(btn); }, 3000);
    },
    // 무장(확인 대기)을 바로 푸는 공개 함수 — 다른 탭이 내용을 바꿨을 때 등
    disarm: function(btn){
      if (!btn || btn.dataset.ndtArm !== '1') return;
      btn.dataset.ndtArm = ''; if (btn.dataset.ndtLabel != null) btn.textContent = btn.dataset.ndtLabel; btn.classList.remove('ndt-arm');
      if (btn.dataset.ndtW != null){ btn.style.width = btn.dataset.ndtW; delete btn.dataset.ndtW; }
      btn.classList.remove('ndt-arm-grow');
      if (btn.dataset.ndtAria != null){ btn.setAttribute('aria-label', btn.dataset.ndtAria); delete btn.dataset.ndtAria; }
      if (btn.__ndtArmT){ clearTimeout(btn.__ndtArmT); btn.__ndtArmT = 0; }
    },
    // 화면 읽기 프로그램에 짧게 알리기(보이지 않는 알림 줄 하나를 모든 도구가 같이 씀)
    say: function(msg){
      var r = document.getElementById('ndt-live');
      if (!r){ r = document.createElement('div'); r.id = 'ndt-live'; r.className = 'ndt-sr'; r.setAttribute('role', 'status'); r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
      r.textContent = ''; setTimeout(function(){ r.textContent = String(msg == null ? '' : msg); }, 30);
    },
    // 화면이 안 보일 때(다른 탭) 타이머가 느려지는 브라우저 대비 — 시각은 항상 Date.now() 차이로 계산할 것
    every: function(ms, fn){ var id = setInterval(fn, ms); return function(){ clearInterval(id); }; },
    // ── 날짜·시각·글자 도우미 (2026-10-02, 제작자 요청 — 날짜 계산은 달력 날짜 기준. 공휴일·영업일은 넣지 않음)
    dayKey: function(t){ var d = new Date(t == null ? Date.now() : t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    addDays: function(key, n){ var p = String(key).split('-'); return NDT.dayKey(new Date(+p[0], +p[1] - 1, +p[2] + (Number(n) || 0)).getTime()); },
    diffDays: function(a, b){ var x = String(a).split('-'), y = String(b).split('-'); return Math.round((Date.UTC(+y[0], +y[1] - 1, +y[2]) - Date.UTC(+x[0], +x[1] - 1, +x[2])) / 86400000); },
    dateKo: function(key, long){ var p = String(key).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), w = '일월화수목금토'[d.getDay()]; return long ? (+p[1]) + '월 ' + (+p[2]) + '일 ' + w + '요일' : (+p[1]) + '/' + (+p[2]) + '(' + w + ')'; },
    clockKo: function(t){ var d = new Date(t == null ? Date.now() : t), h = d.getHours(); return (h < 12 ? '오전 ' : '오후 ') + ((h % 12) || 12) + ':' + String(d.getMinutes()).padStart(2, '0'); },
    dur: function(min){ min = Math.max(0, Math.round(Number(min) || 0)); var h = Math.floor(min / 60), m = min % 60; return h ? h + '시간' + (m ? ' ' + m + '분' : '') : m + '분'; },
    josa: function(word, pair){
      var s = String(word || '').trim(), j = 0;
      for (var i = s.length - 1; i >= 0; i--){ var c = s.charCodeAt(i); if (c >= 0xAC00 && c <= 0xD7A3){ j = (c - 0xAC00) % 28; break; } if (/[0-9a-zA-Z]/.test(s[i])){ j = /[136780lmnLMN]/.test(s[i]) ? 1 : 0; break; } }
      if (pair === '로') return (j && j !== 8) ? s + '으로' : s + '로';
      var ab = String(pair).split('/'); return s + (j ? ab[0] : ab[1]);
    },
    // 자정을 넘기거나 다른 탭에서 돌아왔을 때 날짜가 바뀌었으면 fn(새 날짜, 옛 날짜) → 멈춤 함수
    onNewDay: function(fn){
      var cur = NDT.dayKey(); function chk(){ var k = NDT.dayKey(); if (k !== cur){ var old = cur; cur = k; fn(k, old); } }
      var stop = NDT.every(30000, chk); document.addEventListener('visibilitychange', chk);
      return function(){ stop(); document.removeEventListener('visibilitychange', chk); };
    },
    boot: function(){ booted = true; Object.keys(apps).forEach(mountOne); initPage(); }
  };

  function mountOne(id){
    $all('[data-app="' + id + '"]').forEach(function(root){
      if (root.__ndt) return; root.__ndt = 1;
      try { root.innerHTML = ''; apps[id](root, NDT); root.classList.add('ndt-ready'); }
      catch(e){ root.innerHTML = '<p class="ndt-err">이 도구를 여는 중 문제가 생겼어요. 새로고침해 주세요.</p>'; if (window.console) console.error('[NDT ' + id + ']', e); }
    });
  }

  // ── 페이지 동작 ── (2026-10-02 대표 결정 L1: /tools/ = 타일 목록, /tools/<id>/ = 도구 페이지)
  function initPage(){ initPrompts(); initFilter(); initManual(); initRank(); }
  // 📖 사용 설명서(목록 왼쪽) — 넓은 화면(1360px 이상)에선 늘 펼침, 좁은 화면에선 접어 둠(눌러서 펼침)
  function initManual(){
    var d = document.getElementById('tlManual'); if (!d || d.__ndt || !window.matchMedia) return; d.__ndt = 1;
    var mq = window.matchMedia('(min-width:1360px)');
    function sync(){ if (mq.matches) d.open = true; }
    sync(); if (mq.addEventListener) mq.addEventListener('change', sync);
  }
  // 🔥 많이 쓰는 도구 — 서버가 6시간마다 쓰는 공개 문서를 «열 때 1번» 읽어 빌드 때 새긴 글자를 최신으로(실시간·폴링 안 함)
  //   글자 만들기는 rank-view.js(NDTRank) 한 곳. 못 읽으면 빌드 때 새긴 글자 그대로.
  function initRank(){
    var strip = document.getElementById('tlRankStrip'), rail = document.getElementById('tlRankRail');
    if (!strip || strip.__ndt || !window.NDTRank || !window.fetch) return; strip.__ndt = 1;
    var src = strip.getAttribute('data-src') || ''; if (!/^https:\/\//.test(src)) return;
    var names = {}; $all('.tl-sec [data-tool]').forEach(function(el){ var h = el.querySelector('.tl-name'); if (h) names[el.getAttribute('data-tool')] = h.textContent; });
    var starter = (strip.getAttribute('data-starter') || '').split(' ').filter(Boolean);
    var at = 0;
    function load(){
      at = Date.now();
      fetch(src, { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
        var data = j && NDTRank.parseRankDoc(j); if (!data) return;
        var h = NDTRank.html(NDTRank.model(data, names, starter), NDT.esc);
        strip.innerHTML = h.strip; if (rail) rail.innerHTML = h.rail;
      }).catch(function(){});
    }
    load();
    document.addEventListener('visibilitychange', function(){ if (document.visibilityState === 'visible' && at && Date.now() - at > 30 * 60 * 1000) load(); });
  }
  // 「어디서 만들까요?」 + 프롬프트 복사 — 도구 페이지의 카드(.tl-card[data-tool])마다
  function initPrompts(){
    var PROMPTS = {};
    try { var pj = document.getElementById('tlPrompts'); if (pj) PROMPTS = JSON.parse(pj.textContent); } catch(e){}
    var LABEL = { common: '공통 · 어디서든 알아서', agent: 'AI 에이전트 · 클로드 코드·코덱스', builder: '앱 빌더 · 구글 AI 스튜디오 등' };
    $all('.tl-card[data-tool]').forEach(function(card){
      if (card.__ndtP) return; card.__ndtP = 1;
      var id = card.getAttribute('data-tool'), env = 'common';
      var box = card.querySelector('.tl-prompt'), btn = card.querySelector('.tl-copy'), cpn = card.querySelector('.tl-cpn'), fb = card.querySelector('.tl-fb');
      if (!box || !btn) return;
      function show(){ var p = PROMPTS[id] || {}; if (p[env]) box.textContent = p[env]; btn.setAttribute('data-nd-kind', 'tool:' + id + ':' + env); if (cpn) cpn.textContent = LABEL[env]; if (fb) fb.hidden = true; }
      $all('.tl-envb', card).forEach(function(b){
        b.addEventListener('click', function(){ env = b.getAttribute('data-env'); $all('.tl-envb', card).forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); show(); });
      });
      var busy = false;
      btn.addEventListener('click', function(){
        if (busy) return; busy = true; btn.disabled = true;
        var t = (PROMPTS[id] && PROMPTS[id][env]) || box.textContent;
        NDT.copy(t, {}).then(function(ok){
          if (ok){ btn.textContent = '복사됨 · 내 AI에 붙여넣기'; btn.classList.add('done'); if (fb) fb.hidden = true; }
          else { btn.textContent = '자동복사 막힘 · 아래에서 복사'; if (fb){ fb.hidden = false; fb.value = t; fb.focus(); fb.select(); } }
          setTimeout(function(){ btn.disabled = false; btn.textContent = '프롬프트 복사'; btn.classList.remove('done'); busy = false; }, 2200);
        });
      });
      show();
    });
  }
  // 찾기 + 칩(업무 장면 · 누가 쓰나 · 도구 모양) — 목록 페이지의 타일(.tl-sec [data-tool])과 「곧 나올 도구」
  function initFilter(){
    var q = document.getElementById('tlq'); if (!q || q.__ndt) return; q.__ndt = 1;
    // 예전 주소 /tools/#<도구> (한 페이지 시절 10/1~10/2) → 그 도구 페이지로
    var h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch(e){}
    if (h) $all('.tl-sec [data-tool]').forEach(function(t){ if (t.getAttribute('data-tool') === h) location.replace('/' + h); });
    var sel = { scene: '', who: '', shape: '' }, term = '', withAll = false;
    // 대표 결정 2026-12-09 C1: «누가 쓰나» 칩 = 그 직무로 표시한 도구만. «모든 직장인» 도구는 아래 단추로 펼칠 때만 섞는다.
    function whoMatch(list, w){ if (!w) return true; var a = String(list || '').split(' '); return a.indexOf(w) >= 0 || (withAll && w !== 'all' && w !== 'shop' && a.indexOf('all') >= 0); }
    function hit(el){
      return (!sel.scene || el.getAttribute('data-scene') === sel.scene) && whoMatch(el.getAttribute('data-who'), sel.who)
        && (!sel.shape || el.getAttribute('data-shape') === sel.shape)
        && (!term || (el.getAttribute('data-text') || '').indexOf(term) >= 0 || el.textContent.indexOf(term) >= 0);
    }
    function apply(){
      var shown = 0;
      $all('.tl-sec [data-tool]').forEach(function(c){ var ok = hit(c); c.hidden = !ok; if (ok) shown++; });
      $all('.tl-soon li').forEach(function(li){ li.hidden = !hit(li); });
      $all('.tl-sec').forEach(function(s){
        var tools = s.querySelectorAll('[data-tool]:not([hidden])').length, soon = s.querySelectorAll('.tl-soon li:not([hidden])').length;
        s.hidden = !tools && !soon; var sw = s.querySelector('.tl-soon'); if (sw) sw.hidden = !soon;
      });
      var em = document.getElementById('tlEmpty'); if (em) em.hidden = shown > 0 || !!document.querySelector('.tl-soon li:not([hidden])');
      var n = document.getElementById('tlCount'); if (n) n.textContent = shown;
      var tg = document.getElementById('tlWithAll');
      if (tg){
        var role = sel.who && sel.who !== 'all' && sel.who !== 'shop';
        tg.hidden = !role;
        if (role){
          var keep = withAll; withAll = false;
          var extra = $all('.tl-sec [data-tool]').filter(function(c){ return !hit(c) && (' ' + (c.getAttribute('data-who') || '') + ' ').indexOf(' all ') >= 0 && (function(){ withAll = true; var ok = hit(c); withAll = false; return ok; })(); }).length;
          withAll = keep;
          tg.textContent = withAll ? '모든 직장인 도구 접기' : '모든 직장인 도구 ' + extra + '개도 보기';
          tg.setAttribute('aria-pressed', withAll ? 'true' : 'false');
          if (!extra && !withAll) tg.hidden = true;
        }
      }
    }
    var whoRow = document.querySelector('.tl-chips[data-axis="who"]');
    if (whoRow && !document.getElementById('tlWithAll')){
      var tg = document.createElement('button'); tg.type = 'button'; tg.id = 'tlWithAll'; tg.className = 'tl-chip tl-withall'; tg.hidden = true;
      tg.addEventListener('click', function(){ withAll = !withAll; apply(); });
      whoRow.parentNode.insertBefore(tg, whoRow.nextSibling);
    }
    $all('.tl-chips').forEach(function(row){
      var axis = row.getAttribute('data-axis');
      row.addEventListener('click', function(e){
        var b = e.target.closest ? e.target.closest('.tl-chip') : null; if (!b) return;
        sel[axis] = b.getAttribute('data-v');
        if (axis === 'who') withAll = false;
        $all('.tl-chip', row).forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        apply();
      });
    });
    q.addEventListener('input', function(){ term = String(q.value || '').trim(); apply(); });
    // 2026-12-10 주소로 찾기어 받기: /tools/?q=원가 → 찾기 칸에 넣고 바로 거름(수업 휴대폰 낱말 단추용)
    try { var q0 = new URLSearchParams(location.search).get('q'); if (q0){ q.value = q0.slice(0, 40); term = q.value.trim(); apply(); } } catch(e){}
  }
})();

NDT.boot();
