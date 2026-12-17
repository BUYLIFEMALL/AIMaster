/* 해외 시간 변환기 — 실제로 쓰는 최소 기능판
   도시 추가(서울 기본 + 목록에서 고르기)·지우기·기준 도시 바꾸기 · 도시마다 지금 시각·날짜·시차·근무 중인지
   시간 막대(끌기·누르기·←→ 키·±1시간)·시각 칸·날짜로 「서울 오후 3시」를 고르면 모든 도시가 같이 바뀜 · 날짜가 넘어가면 「다음 날·전날」
   좁은 카드(폰)에서는 기준 도시·날짜·시각 칸을 이름표 왼쪽 한 줄씩(날짜·긴 도시 이름이 잘리지 않게)
   도시마다 근무 시간(평일 9~18시) 막대 + 모두 겹치는 때 · 서머타임은 브라우저 시간대 정보(Intl)로 자동 — 외부 자료·인터넷 없이
   고른 도시는 내 브라우저에 저장 · 「예시로 되돌리기」 · 저장이 막힌 창이면 아래 안내 줄이 경고로
   같은 도구를 다른 탭에도 열어 두면 도시 목록이 서로 따라 바뀜(받는 쪽은 저장하지 않음 · 고른 시각은 그대로) */
NDT.register('world-clock', function(root, NDT){
  var store = NDT.store('world-clock');
  var STEP = 15, DAYM = 1440, MAXC = 10, W0 = 9 * 60, W1 = 18 * 60;
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var DEF = ['서울', '싱가포르', '런던', '뉴욕'];
  var GROUPS = [
    ['동아시아', [['서울', 'Asia/Seoul'], ['도쿄', 'Asia/Tokyo'], ['오사카', 'Asia/Tokyo'], ['베이징', 'Asia/Shanghai'], ['상하이', 'Asia/Shanghai'], ['선전', 'Asia/Shanghai'], ['홍콩', 'Asia/Hong_Kong'], ['타이베이', 'Asia/Taipei'], ['울란바토르', 'Asia/Ulaanbaatar']]],
    ['동남아시아', [['싱가포르', 'Asia/Singapore'], ['호찌민', 'Asia/Ho_Chi_Minh'], ['하노이', 'Asia/Ho_Chi_Minh'], ['방콕', 'Asia/Bangkok'], ['자카르타', 'Asia/Jakarta'], ['쿠알라룸푸르', 'Asia/Kuala_Lumpur'], ['마닐라', 'Asia/Manila'], ['프놈펜', 'Asia/Phnom_Penh'], ['양곤', 'Asia/Yangon']]],
    ['남아시아·중동·중앙아시아', [['뉴델리', 'Asia/Kolkata'], ['뭄바이', 'Asia/Kolkata'], ['벵갈루루', 'Asia/Kolkata'], ['다카', 'Asia/Dhaka'], ['카트만두', 'Asia/Kathmandu'], ['두바이', 'Asia/Dubai'], ['리야드', 'Asia/Riyadh'], ['도하', 'Asia/Qatar'], ['테헤란', 'Asia/Tehran'], ['텔아비브', 'Asia/Jerusalem'], ['타슈켄트', 'Asia/Tashkent'], ['알마티', 'Asia/Almaty']]],
    ['유럽', [['런던', 'Europe/London'], ['더블린', 'Europe/Dublin'], ['리스본', 'Europe/Lisbon'], ['파리', 'Europe/Paris'], ['브뤼셀', 'Europe/Brussels'], ['암스테르담', 'Europe/Amsterdam'], ['프랑크푸르트', 'Europe/Berlin'], ['베를린', 'Europe/Berlin'], ['뮌헨', 'Europe/Berlin'], ['취리히', 'Europe/Zurich'], ['밀라노', 'Europe/Rome'], ['로마', 'Europe/Rome'], ['마드리드', 'Europe/Madrid'], ['빈', 'Europe/Vienna'], ['프라하', 'Europe/Prague'], ['바르샤바', 'Europe/Warsaw'], ['부다페스트', 'Europe/Budapest'], ['스톡홀름', 'Europe/Stockholm'], ['헬싱키', 'Europe/Helsinki'], ['아테네', 'Europe/Athens'], ['이스탄불', 'Europe/Istanbul'], ['모스크바', 'Europe/Moscow']]],
    ['북아메리카', [['뉴욕', 'America/New_York'], ['워싱턴 D.C.', 'America/New_York'], ['보스턴', 'America/New_York'], ['애틀랜타', 'America/New_York'], ['토론토', 'America/Toronto'], ['시카고', 'America/Chicago'], ['댈러스', 'America/Chicago'], ['휴스턴', 'America/Chicago'], ['덴버', 'America/Denver'], ['피닉스', 'America/Phoenix'], ['로스앤젤레스', 'America/Los_Angeles'], ['샌프란시스코', 'America/Los_Angeles'], ['시애틀', 'America/Los_Angeles'], ['밴쿠버', 'America/Vancouver'], ['앵커리지', 'America/Anchorage'], ['호놀룰루', 'Pacific/Honolulu']]],
    ['중남미', [['멕시코시티', 'America/Mexico_City'], ['보고타', 'America/Bogota'], ['리마', 'America/Lima'], ['산티아고', 'America/Santiago'], ['상파울루', 'America/Sao_Paulo'], ['부에노스아이레스', 'America/Argentina/Buenos_Aires']]],
    ['오세아니아', [['시드니', 'Australia/Sydney'], ['멜버른', 'Australia/Melbourne'], ['브리즈번', 'Australia/Brisbane'], ['퍼스', 'Australia/Perth'], ['오클랜드', 'Pacific/Auckland'], ['괌', 'Pacific/Guam']]],
    ['아프리카', [['카이로', 'Africa/Cairo'], ['나이로비', 'Africa/Nairobi'], ['라고스', 'Africa/Lagos'], ['요하네스버그', 'Africa/Johannesburg'], ['카사블랑카', 'Africa/Casablanca']]]
  ];
  // 이 브라우저가 아는 시간대만 목록에 (외부 자료 없이 Intl만 씀)
  var ZONE = {}, LIST = [];
  GROUPS.forEach(function(g){
    var ok = g[1].filter(function(c){ try { new Intl.DateTimeFormat('en-US', { timeZone: c[1] }).format(0); return true; } catch(e){ return false; } });
    ok.forEach(function(c){ ZONE[c[0]] = c[1]; });
    if (ok.length) LIST.push([g[0], ok.map(function(c){ return c[0]; })]);
  });

  // ── 시간 계산 (Intl.DateTimeFormat timeZone) ──
  var FMT = {}, STD = {};
  function wall(t, z){   // 순간 t의 그 도시 달력·시계 + 그때의 시차(분)
    var f = FMT[z] || (FMT[z] = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
    var o = {}; f.formatToParts(new Date(t)).forEach(function(p){ o[p.type] = p.value; });
    var y = +o.year, mo = +o.month, d = +o.day, h = (+o.hour) % 24, mi = +o.minute;
    return { y: y, mo: mo, d: d, m: h * 60 + mi, wd: new Date(Date.UTC(y, mo - 1, d)).getUTCDay(), off: Math.round((Date.UTC(y, mo - 1, d, h, mi) - Math.floor(t / 60000) * 60000) / 60000) };
  }
  function toInstant(day, m, z){   // 그 도시 달력 day의 m분 → 순간 (서머타임 날도 맞게 두 번 맞춤)
    var g = Date.UTC(day.y, day.mo - 1, day.d, 0, m), t = g - wall(g, z).off * 60000;
    return g - wall(t, z).off * 60000;
  }
  function stdOff(z, y){ var k = z + y; if (STD[k] == null) STD[k] = Math.min(wall(Date.UTC(y, 0, 15), z).off, wall(Date.UTC(y, 6, 15), z).off); return STD[k]; }
  function addDay(day, n){ var x = new Date(Date.UTC(day.y, day.mo - 1, day.d + n)); return { y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate() }; }
  function dkey(w){ return w.y * 10000 + w.mo * 100 + w.d; }
  function iso(w){ return w.y + '-' + (w.mo < 10 ? '0' : '') + w.mo + '-' + (w.d < 10 ? '0' : '') + w.d; }
  function ampm(m){ var h = Math.floor(m / 60) % 24, mi = m % 60; return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + (mi < 10 ? '0' : '') + mi; }
  function hhmm(m){ var h = Math.floor(m / 60) % 24, mi = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi; }
  function dateKo(w){ return w.mo + '월 ' + w.d + '일 (' + WD[w.wd] + ')'; }
  function gap(min){ min = Math.abs(min); var h = Math.floor(min / 60), m = min % 60; return (h ? h + '시간' : '') + (h && m ? ' ' : '') + (m ? m + '분' : ''); }
  function jong(s){ s = String(s); var c = s.charCodeAt(s.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; }
  function wa(s){ return s + (jong(s) ? '과' : '와'); }
  function ro(s){ var j = jong(s); return s + (j && j !== 8 ? '으로' : '로'); }
  function eul(s){ return s + (jong(s) ? '을' : '를'); }
  function ga(s){ return s + (jong(s) ? '이' : '가'); }
  function cls(m, wd){ if (m < 360 || m >= 1320) return 'n'; if (wd === 0 || wd === 6) return 'x'; return m >= W0 && m < W1 ? 'w' : 'd'; }
  function status(w){ var c = cls(w.m, w.wd); return [c === 'x' ? '주말' : c === 'n' ? '밤' : c === 'w' ? '근무 중' : (w.m < W0 ? '출근 전' : '퇴근 후'), c]; }

  // ── 저장 ──
  function defCities(){ return DEF.filter(function(n){ return ZONE[n]; }).map(function(n){ return { n: n, z: ZONE[n] }; }); }
  function load(){
    var d = store.get(null), out = [], seen = {};
    if (d && Array.isArray(d.cities)) d.cities.forEach(function(c){ var n = c && String(c.n || ''); if (ZONE[n] && !seen[n] && out.length < MAXC){ seen[n] = 1; out.push({ n: n, z: ZONE[n] }); } });
    return out.length ? out : defCities();
  }
  // 저장이 막히면(사생활 보호 창 등) 아래 안내 줄을 경고로 바꿔 둠 — 곧이어 뜨는 「○○를 추가했어요」에 가려지지 않게
  function save(){
    var ok = store.set({ v: 1, cities: cities.map(function(c){ return { n: c.n }; }) });
    el.foot.textContent = ok ? FOOT : '저장이 막혀 있어요(사생활 보호 창 등) — 고른 도시는 이 창을 닫으면 사라져요. 시각·서머타임 계산은 그대로 돼요.';
    el.foot.classList.toggle('bad', !ok);
  }

  var cities = load(), live = true, sel = null, stripKey = '', lastMin = -1, drag = null, rows = [], msgTimer = 0;
  function base(){ return cities[0]; }

  // ── 화면 ──
  root.innerHTML =
    '<div class="wc-ctl">' +
      '<label class="wc-f wc-bf"><span class="ndt-k">기준 도시</span><select class="ndt-in wc-base" aria-label="기준 도시"></select></label>' +
      '<label class="wc-f"><span class="ndt-k">날짜</span><input type="date" class="ndt-in wc-date" min="1900-01-01" max="2099-12-31" aria-label="기준 도시 날짜"></label>' +
      '<label class="wc-f"><span class="ndt-k">시각</span><input type="time" class="ndt-in wc-tin" aria-label="기준 도시 시각"></label>' +
    '</div>' +
    '<div class="wc-pick">' +
      '<div class="wc-ph"><div class="wc-pt"><b class="wc-big">오후 3:00</b><span class="wc-sub"></span><em class="wc-tag now">지금</em></div>' +
        '<div class="wc-step"><button type="button" class="ndt-btn sm wc-m1" aria-label="1시간 빼기">−1시간</button><button type="button" class="ndt-btn sm wc-p1" aria-label="1시간 더하기">+1시간</button></div></div>' +
      '<button type="button" class="ndt-btn sm acc wc-nowb" hidden>지금 시각으로</button>' +
      '<div class="wc-bar" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="' + (DAYM - STEP) + '"><div class="wc-track"></div><div class="wc-knob"></div></div>' +
      '<div class="wc-axis" aria-hidden="true"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>' +
    '</div>' +
    '<ul class="wc-list" aria-label="도시별 시각"></ul>' +
    '<div class="wc-ov">' +
      '<p class="wc-ovh"><b>모두 근무 시간인 때</b><span class="wc-ovb"></span></p>' +
      '<div class="wc-strip wc-ovs" aria-hidden="true"><i class="wc-mk"></i></div>' +
      '<p class="wc-ovt"></p>' +
      '<ul class="wc-pairs"></ul>' +
    '</div>' +
    '<ul class="wc-legend" aria-label="막대 색"><li><i class="w"></i>근무 시간(평일 9~18시)</li><li><i class="d"></i>아침·저녁</li><li><i class="n"></i>밤(22~6시)</li><li><i class="x"></i>주말</li><li><i class="m"></i>흰 세로줄 = 그 도시 자정(날짜 바뀜)</li></ul>' +
    '<div class="wc-addrow"><select class="ndt-in wc-add" aria-label="추가할 도시"></select><button type="button" class="ndt-btn pri wc-addb">도시 추가</button></div>' +
    '<p class="wc-msg" aria-live="polite"></p>' +
    '<p class="ndt-muted wc-foot"></p>' +
    '<div class="ndt-row"><button type="button" class="ndt-btn sm ghost wc-sample">예시로 되돌리기</button></div>';
  var $ = function(c){ return root.querySelector(c); };
  var el = { base: $('.wc-base'), date: $('.wc-date'), tin: $('.wc-tin'), big: $('.wc-big'), sub: $('.wc-sub'), now: $('.wc-tag.now'), nowb: $('.wc-nowb'), bar: $('.wc-bar'), knob: $('.wc-knob'),
    list: $('.wc-list'), ovt: $('.wc-ovt'), ovb: $('.wc-ovb'), ovs: $('.wc-ovs'), ovmk: $('.wc-ovs .wc-mk'), pairs: $('.wc-pairs'), add: $('.wc-add'), msg: $('.wc-msg'), foot: $('.wc-foot') };
  var FOOT = '시각·서머타임은 이 브라우저에 든 세계 시간대 정보로 계산해요(인터넷 연결 없이). 고른 도시는 이 브라우저에만 저장돼요.';
  el.foot.textContent = FOOT;

  function say(t){ el.msg.textContent = t; clearTimeout(msgTimer); msgTimer = setTimeout(function(){ el.msg.textContent = ''; }, 5000); }
  function renderSelects(){
    el.base.innerHTML = cities.map(function(c, i){ return '<option value="' + i + '">' + NDT.esc(c.n) + '</option>'; }).join('');
    el.base.value = '0';
    var have = {}; cities.forEach(function(c){ have[c.n] = 1; });
    el.add.innerHTML = '<option value="">' + (cities.length >= MAXC ? '도시는 ' + MAXC + '곳까지' : '추가할 도시 고르기') + '</option>' + LIST.map(function(g){
      var opts = g[1].filter(function(n){ return !have[n]; });
      return opts.length ? '<optgroup label="' + NDT.esc(g[0]) + '">' + opts.map(function(n){ return '<option value="' + NDT.esc(n) + '">' + NDT.esc(n) + '</option>'; }).join('') + '</optgroup>' : '';
    }).join('');
    el.add.disabled = cities.length >= MAXC; $('.wc-addb').disabled = cities.length >= MAXC;
  }

  // 그날(기준 도시 달력) 15분 칸마다 도시별 색
  var COL = { w: '#3BA776', d: '#DCE3EA', n: '#5B677C', x: '#EBDDC3', o: '#E9ECEF' };
  function grad(arr){
    var n = arr.length, parts = [], s = 0;
    for (var k = 1; k <= n; k++) if (k === n || arr[k] !== arr[s]){ parts.push(COL[arr[s]] + ' ' + (s / n * 100).toFixed(3) + '% ' + (k / n * 100).toFixed(3) + '%'); s = k; }
    return 'linear-gradient(90deg,' + parts.join(',') + ')';
  }
  function spans(flags){ var out = [], s = -1; for (var k = 0; k <= flags.length; k++){ var on = k < flags.length && flags[k]; if (on && s < 0) s = k; if (!on && s >= 0){ out.push([s, k]); s = -1; } } return out; }
  function spanText(sp){ return sp.map(function(r){ return ampm(r[0] * STEP) + '~' + ampm(r[1] * STEP) + ' (' + gap((r[1] - r[0]) * STEP) + ')'; }).join(', '); }
  function renderRows(day){
    var bz = base().z, n = DAYM / STEP, inst = [], t0 = toInstant(day, 0, bz), k;
    if (toInstant(day, DAYM - STEP, bz) - t0 === (n - 1) * STEP * 60000) for (k = 0; k < n; k++) inst.push(t0 + k * STEP * 60000);
    else for (k = 0; k < n; k++) inst.push(toInstant(day, k * STEP, bz));
    var data = cities.map(function(c){
      var o0 = wall(inst[0], c.z).off, o1 = wall(inst[n - 1], c.z).off, cl = [], mid = [];
      inst.forEach(function(t, j){ var off = o0 === o1 ? o0 : wall(t, c.z).off, x = new Date(t + off * 60000), m = x.getUTCHours() * 60 + x.getUTCMinutes(); cl.push(cls(m, x.getUTCDay())); if (j && m === 0) mid.push(j); });
      return { cl: cl, mid: mid };
    });
    el.list.innerHTML = cities.map(function(c, i){
      return '<li class="wc-row' + (i ? '' : ' base') + '">' +
        '<div class="wc-rh"><span class="wc-name"><b>' + NDT.esc(c.n) + '</b>' + (i ? '' : '<em class="wc-tag b">기준</em>') + '<em class="wc-tag dst" hidden>서머타임</em></span>' +
          '<b class="wc-time"></b>' +
          '<button type="button" class="ndt-btn sm ghost wc-del" data-i="' + i + '" aria-label="' + NDT.esc(c.n) + ' 지우기"' + (cities.length < 2 ? ' disabled' : '') + '>✕</button></div>' +
        '<div class="wc-rs"><span class="wc-date"></span><em class="wc-tag day" hidden></em><span class="wc-st"></span><span class="wc-diff"></span></div>' +
        '<div class="wc-strip" aria-hidden="true" title="눌러서 이 시각 고르기"><i class="wc-mk"></i></div></li>';
    }).join('');
    rows = Array.prototype.map.call(el.list.children, function(li, i){
      var strip = li.querySelector('.wc-strip');
      strip.style.backgroundImage = grad(data[i].cl);
      data[i].mid.forEach(function(j){ var t = document.createElement('i'); t.className = 'wc-mid'; t.style.left = (j / n * 100) + '%'; strip.appendChild(t); });
      return { time: li.querySelector('.wc-time'), date: li.querySelector('.wc-date'), day: li.querySelector('.wc-tag.day'), st: li.querySelector('.wc-st'), diff: li.querySelector('.wc-diff'), dst: li.querySelector('.wc-tag.dst'), mk: li.querySelector('.wc-mk') };
    });
    // 모두 겹치는 근무 시간
    var all = inst.map(function(t, j){ return data.every(function(d){ return d.cl[j] === 'w'; }); });
    el.ovs.style.backgroundImage = grad(all.map(function(v){ return v ? 'w' : 'o'; }));
    var sp = spans(all), pairs = '';
    el.ovb.textContent = base().n + ' 시각';
    if (cities.length < 2) el.ovt.textContent = '도시를 하나 더 추가하면 근무 시간이 겹치는 때를 찾아 줘요.';
    else if (sp.length) el.ovt.textContent = spanText(sp);
    else {
      el.ovt.textContent = cities.length === 2 ? '두 도시의 근무 시간이 겹치는 때가 없어요.' : cities.length + '곳이 모두 근무 시간인 때는 없어요. ' + wa(base().n) + ' 둘씩 겹치는 때:';
      if (cities.length > 2) pairs = cities.slice(1).map(function(c, i){
        var p = spans(data[0].cl.map(function(v, j){ return v === 'w' && data[i + 1].cl[j] === 'w'; }));
        return '<li><b>' + NDT.esc(c.n) + '</b> ' + (p.length ? spanText(p) : '없음') + '</li>';
      }).join('');
    }
    el.pairs.innerHTML = pairs; el.pairs.hidden = !pairs;
  }

  function instant(){ return live ? NDT.now() : toInstant(sel.day, sel.m, base().z); }
  function freeze(){ if (live){ var w = wall(NDT.now(), base().z); sel = { day: { y: w.y, mo: w.mo, d: w.d }, m: Math.floor(w.m / STEP) * STEP }; live = false; } }
  function setM(m){   // 기준 도시 m분(하루를 넘으면 날짜도 넘김)
    freeze();
    while (m < 0){ m += DAYM; sel.day = addDay(sel.day, -1); }
    while (m >= DAYM){ m -= DAYM; sel.day = addDay(sel.day, 1); }
    sel.m = m; paint();
  }
  function paint(){
    var T = instant(), bw = wall(T, base().z), key = dkey(bw) + '|' + cities.map(function(c){ return c.n; }).join(',');
    if (key !== stripKey){ stripKey = key; renderRows(bw); }
    var pm = live ? bw.m : sel.m, pct = (pm / DAYM * 100) + '%';
    el.big.textContent = ampm(bw.m);
    el.sub.textContent = base().n + ' · ' + dateKo(bw);
    el.now.hidden = !live; el.nowb.hidden = live;
    if (document.activeElement !== el.date && el.date.value !== iso(bw)) el.date.value = iso(bw);   // 입력 중에는 덮어쓰지 않음(칸을 떠나면 맞춤)
    if (document.activeElement !== el.tin && el.tin.value !== hhmm(bw.m)) el.tin.value = hhmm(bw.m);
    el.knob.style.left = pct;
    el.bar.setAttribute('aria-label', base().n + ' 시각 고르기');
    el.bar.setAttribute('aria-valuenow', String(pm));
    el.bar.setAttribute('aria-valuetext', base().n + ' ' + dateKo(bw) + ' ' + ampm(bw.m));
    cities.forEach(function(c, i){
      var r = rows[i], w = i ? wall(T, c.z) : bw, cmp = dkey(w) > dkey(bw) ? 1 : dkey(w) < dkey(bw) ? -1 : 0, st = status(w);
      r.time.textContent = ampm(w.m);
      r.date.textContent = dateKo(w);
      r.day.hidden = !cmp; r.day.textContent = cmp > 0 ? '다음 날' : '전날';
      r.st.textContent = st[0]; r.st.className = 'wc-st ' + st[1];
      r.diff.textContent = i ? (w.off === bw.off ? wa(base().n) + ' 같은 시각' : base().n + '보다 ' + gap(w.off - bw.off) + (w.off > bw.off ? ' 빠름' : ' 느림')) : '';
      r.dst.hidden = !(w.off > stdOff(c.z, w.y));
      r.mk.style.left = pct;
    });
    el.ovmk.style.left = pct;
  }

  // ── 시간 막대: 끌기·누르기(막대와 도시 줄 모두) · 키보드 ──
  function mAt(x, box){ var r = box.getBoundingClientRect(), p = Math.min(1, Math.max(0, (x - r.left) / (r.width || 1))); return Math.min(DAYM - STEP, Math.round(p * DAYM / STEP) * STEP); }
  function pickAt(x){ freeze(); sel.m = mAt(x, drag.box); paint(); }
  function down(e, box){
    if (e.button > 0 || drag) return;
    drag = { box: box, id: e.pointerId, live: live, sel: sel ? { day: sel.day, m: sel.m } : null };
    try { box.setPointerCapture(e.pointerId); } catch(err){}
    pickAt(e.clientX);
  }
  el.bar.addEventListener('pointerdown', function(e){ down(e, el.bar); e.preventDefault(); el.bar.focus({ preventScroll: true }); });
  root.addEventListener('pointerdown', function(e){ var s = e.target.closest('.wc-strip'); if (s) down(e, s); });
  root.addEventListener('pointermove', function(e){ if (drag && e.pointerId === drag.id) pickAt(e.clientX); });
  root.addEventListener('pointerup', function(e){ if (drag && e.pointerId === drag.id) drag = null; });
  root.addEventListener('pointercancel', function(e){   // 화면을 위아래로 밀면(스크롤) 고르기 취소
    if (!drag || e.pointerId !== drag.id) return;
    live = drag.live; sel = drag.sel; drag = null; paint();
  });
  el.bar.addEventListener('keydown', function(e){
    var cur = live ? Math.floor(wall(NDT.now(), base().z).m / STEP) * STEP : sel.m, k = e.key, m = null;
    if (k === 'ArrowRight' || k === 'ArrowUp') m = cur + STEP; else if (k === 'ArrowLeft' || k === 'ArrowDown') m = cur - STEP;
    else if (k === 'PageUp') m = cur + 60; else if (k === 'PageDown') m = cur - 60; else if (k === 'Home') m = 0; else if (k === 'End') m = DAYM - STEP;
    if (m == null) return;
    e.preventDefault(); freeze(); sel.m = Math.max(0, Math.min(DAYM - STEP, m)); paint();
  });
  function stepH(d){ setM((live ? Math.floor(wall(NDT.now(), base().z).m / STEP) * STEP : sel.m) + d); }
  $('.wc-m1').addEventListener('click', function(){ stepH(-60); });
  $('.wc-p1').addEventListener('click', function(){ stepH(60); });
  el.nowb.addEventListener('click', function(){ live = true; sel = null; paint(); say('지금 시각으로 돌아왔어요.'); el.bar.focus({ preventScroll: true }); });
  el.date.addEventListener('change', function(){
    var v = /^(\d{4})-(\d{2})-(\d{2})$/.exec(el.date.value); if (!v || +v[1] < 1900 || +v[1] > 2099) return;   // 고치는 중(빈칸·이상한 해)은 무시 → 칸을 떠나면 원래 날짜로
    freeze(); sel.day = { y: +v[1], mo: +v[2], d: +v[3] }; paint();
  });
  // 시각 칸: 「서울 오후 3시」를 정확히 (폰에서 막대로 15분 단위를 맞추기 어려울 때)
  function onTime(){
    var v = /^(\d{2}):(\d{2})/.exec(el.tin.value); if (!v) return;
    var m = +v[1] * 60 + +v[2]; if (!(m >= 0 && m < DAYM)) return;
    freeze(); sel.m = m; paint();
  }
  el.tin.addEventListener('input', onTime); el.tin.addEventListener('change', onTime);
  el.date.addEventListener('blur', function(){ paint(); });
  el.tin.addEventListener('blur', function(){ paint(); });

  // ── 도시 ──
  function keepInstant(fn){ var T = instant(); fn(); if (!live){ var w = wall(T, base().z); sel = { day: { y: w.y, mo: w.mo, d: w.d }, m: w.m }; } save(); stripKey = ''; renderSelects(); paint(); }
  el.base.addEventListener('change', function(){
    var i = +el.base.value; if (!(i > 0) || i >= cities.length) return;
    keepInstant(function(){ cities.unshift(cities.splice(i, 1)[0]); });
    say('기준 도시를 ' + ro(base().n) + ' 바꿨어요. 시간 막대는 ' + base().n + ' 시각이에요.');
  });
  $('.wc-addb').addEventListener('click', function(){
    var n = el.add.value;
    if (!n){ el.add.focus(); say('추가할 도시를 먼저 고르세요.'); return; }
    if (cities.length >= MAXC || !ZONE[n] || cities.some(function(c){ return c.n === n; })) return;
    keepInstant(function(){ cities.push({ n: n, z: ZONE[n] }); });
    say(eul(n) + ' 추가했어요.');
  });
  el.list.addEventListener('click', function(e){
    var b = e.target.closest('.wc-del'); if (!b || cities.length < 2) return;
    var i = +b.getAttribute('data-i'), gone = cities[i]; if (!gone) return;
    keepInstant(function(){ cities.splice(i, 1); });
    say(eul(gone.n) + ' 지웠어요.' + (i === 0 ? ' 이제 ' + ga(base().n) + ' 기준 도시예요.' : ''));
  });
  $('.wc-sample').addEventListener('click', function(){
    NDT.confirm2(this, '한 번 더 누르면 예시로 바뀌어요', function(){
      store.clear(); cities = defCities(); live = true; sel = null; stripKey = ''; renderSelects(); paint(); say('예시 도시(서울·싱가포르·런던·뉴욕)로 되돌렸어요.');
    });
  });
  document.addEventListener('visibilitychange', function(){ if (!document.hidden && live) paint(); });
  // 같은 도구를 다른 탭(창)에도 열어 두었을 때: 저쪽에서 도시를 바꾸면 여기도 따라 바꿈 — 여기서는 저장하지 않음(서로 덮어쓰지 않게)
  store.onChange(function(){
    var nc = load(), names = function(a){ return a.map(function(c){ return c.n; }).join('|'); };
    if (names(nc) === names(cities)) return;
    if (drag && drag.box !== el.bar) drag = null;   // 다시 그릴 도시 줄을 끌던 중이면 그만
    var T = instant(); cities = nc;
    if (!live){ var w = wall(T, base().z); sel = { day: { y: w.y, mo: w.mo, d: w.d }, m: w.m }; }
    stripKey = ''; renderSelects(); paint();
    say('다른 창에서 바꾼 도시 목록으로 맞췄어요.');
  });

  renderSelects(); paint();
  NDT.every(1000, function(){   // 「지금」일 때 분이 바뀌면 다시 그림(자정이 지나면 막대도)
    if (!live || drag) return;
    var mm = Math.floor(NDT.now() / 60000); if (mm !== lastMin){ lastMin = mm; paint(); }
  });
});
