/* 공중파식 틀 — 심화 2차 F31~F60 일부(제작 조각 묶음 · tools/bundle_parts.py 가 만든 파일 — 직접 고치지 말 것)
 * 원본 조각: frames/parts/r2_*.js · 규칙: frames/BUILD_SPEC.md · frames-lib.js 다음에 읽는다. */
// ── r2_A.js ──
// frames/parts/r2_A.js — 맡은 코드: F31, F32, F33, F35, F36, F37, F41 (예능·방송 자막: 단어 강조·소리·반전·시간·장소·빨리감기·잠시 후 예고·화자별 대화)
//   규칙: frames/BUILD_SPEC.md · 사양: research/broadcast_frames2.json · 등장 1회 후 정지 · 색은 전부 변수 · 같은 t → 같은 그림
//   예시 장면(bg_talk·bg_wood …)에는 구운 말자막이 y≈905~970 에 있다 → 자막형 틀은 «말자막 있으면 그 윗줄» 규칙대로 기본 위치를 그 위로(칸 bottom·y 로 조절)
(function () {
  const F = globalThis.NDFRAMES, { a, img, esc, PAN, quadMatrix } = F.helpers;
  F.CSS += `
@keyframes f31up{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes f31lit{from{opacity:.55}to{opacity:1}}
@keyframes f31off{from{opacity:1}to{opacity:0}}
@keyframes f32beat{0%{transform:scale(1)}50%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes f32burst{0%{opacity:0;transform:scale(0)}70%{opacity:1;transform:scale(1.1)}100%{opacity:1;transform:scale(1)}}
@keyframes f32shake{0%{transform:translateX(0)}30%{transform:translateX(-4px)}70%{transform:translateX(4px)}100%{transform:translateX(0)}}
@keyframes f32pulse{0%{transform:scale(1)}25%{transform:scale(1.08)}50%{transform:scale(1)}75%{transform:scale(1.08)}100%{transform:scale(1)}}
@keyframes f33up{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
@keyframes f33dim{from{opacity:1}to{opacity:.5}}
@keyframes f33gray{from{color:#fff;opacity:1}to{color:var(--panel-sub);opacity:.85}}
@keyframes f33thud{0%{opacity:0;transform:rotate(-3deg) scale(.8)}70%{opacity:1;transform:rotate(-3deg) scale(1.05)}100%{opacity:1;transform:rotate(-3deg) scale(1)}}
@keyframes f35spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes f37in{from{opacity:0;transform:translateX(140px)}to{opacity:1;transform:none}}
@keyframes f41lift{from{transform:none}to{transform:translateY(var(--up))}}
`;
  // F36 숫자 자리: 0~9(또는 0~5)를 한 자리에 겹쳐 두고, 주기 안에서 자기 칸일 때만 켜짐(숫자 띠를 밀지 않음 → 화면 밖 글자 없음)
  for (const n of [10, 6]) for (let k = 0; k < n; k++) {
    const s = +(100 * k / n).toFixed(4), e = +(100 * (k + 1) / n).toFixed(4), z = (x) => +(x - 0.001).toFixed(4);
    F.CSS += `@keyframes f36d${n}_${k}{${k ? `0%,${z(s)}%{opacity:0}` : ''}${k ? s : 0}%,${k === n - 1 ? 100 : z(e)}%{opacity:1}${k < n - 1 ? `${e}%,100%{opacity:0}` : ''}}\n`;
  }
  // ───── 공용 작은 도구 ─────
  // 자막 흰 글자 외곽선(F21·F39 와 같은 방식)
  const SW = (w) => `-webkit-text-stroke:${w}px color-mix(in srgb,var(--deep) 88%,#000);paint-order:stroke fill`;
  const OUT = 'color-mix(in srgb,var(--deep) 88%,#000)';
  const list = (v) => (Array.isArray(v) ? v.map(String) : String(v ?? '').split(/[,·/]/)).map((s) => s.trim()).filter(Boolean);
  const bare = (s) => String(s).replace(/[^\p{L}\p{N}]/gu, '');
  const pt = (v) => { const m = Array.isArray(v) ? v.map(Number) : String(v ?? '').split(/[\s,]+/).filter(Boolean).map(Number); return m.length >= 2 && m.every(Number.isFinite) ? [m[0], m[1]] : null; };
  const quad = (v) => { const s = Array.isArray(v) ? v.map(pt) : String(v ?? '').split('/').map(pt); return s.length === 4 && s.every(Boolean) ? s : null; };
  // 단어별 시각: «묻지@0.0 말고@0.4 …» 또는 [0, 0.4, …] 또는 [['묻지',0], …] — 모자라면 앞 시각 + step
  const times = (v, n, t0, step) => {
    let arr = Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? +x[1] : +x)) : String(v ?? '').trim().split(/\s+/).filter(Boolean).map((s) => +(s.includes('@') ? s.split('@').pop() : s));
    arr = arr.filter(Number.isFinite);
    const out = []; for (let i = 0; i < n; i++) out.push(i < arr.length ? Math.max(0, arr[i]) : (i ? out[i - 1] + step : t0));
    return out;
  };
  // 단색 소리 기호(24 격자 · 선만 · currentColor)
  const ICON = {
    laugh: '<circle cx="12" cy="12" r="9.5"/><path d="M7.6 10.4q1.4-2 2.8 0M13.6 10.4q1.4-2 2.8 0"/><path d="M7.4 13.6h9.2a4.6 4.6 0 0 1-9.2 0z"/>',
    // 손뼉: 뒤 손(선만) + 앞 손(알약 바탕색으로 채워 뒤 손 선을 가림) + 터지는 선 3줄
    clap: '<g transform="translate(-1.6 -2.2)"><path d="M3.5 13.5l4.6-4.6a1.5 1.5 0 0 1 2.1 2.1L8 13.2l5.6-5.6a1.5 1.5 0 0 1 2.1 2.1l-4.6 4.6 4.9-4.9a1.5 1.5 0 0 1 2.1 2.1l-4.9 4.9 3.5-3.5a1.5 1.5 0 0 1 2.1 2.1l-5.3 5.3a5.5 5.5 0 0 1-7.8 0L3.5 19.3a4.1 4.1 0 0 1 0-5.8z"/></g><path style="fill:var(--paper)" d="M3.5 13.5l4.6-4.6a1.5 1.5 0 0 1 2.1 2.1L8 13.2l5.6-5.6a1.5 1.5 0 0 1 2.1 2.1l-4.6 4.6 4.9-4.9a1.5 1.5 0 0 1 2.1 2.1l-4.9 4.9 3.5-3.5a1.5 1.5 0 0 1 2.1 2.1l-5.3 5.3a5.5 5.5 0 0 1-7.8 0L3.5 19.3a4.1 4.1 0 0 1 0-5.8z"/><path d="M13.9 2.4l.6-1.6M17.4 3.8l1.4-1.1M19 7.2l1.7-.3"/>',
    bell: '<path d="M6 16.6V11a6 6 0 0 1 12 0v5.6l1.6 2H4.4z"/><path d="M10 20.8a2 2 0 0 0 4 0M12 3v2"/>',
    keyboard: '<rect x="2.4" y="6.4" width="19.2" height="11.2" rx="2"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M6 13.8h.01M18 13.8h.01M9 13.8h6"/>',
    speaker: '<path d="M4 9.4h3.6L12 5.6v12.8l-4.4-3.8H4z"/><path d="M15.4 9a4 4 0 0 1 0 6M18 6.6a7.6 7.6 0 0 1 0 10.8"/>',
    music: '<path d="M9 18V5.6l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  };
  const icon = (k, size, sw) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="stroke:currentColor;flex:none;display:block" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICON[k] || ICON.speaker}</svg>`;

  // ───── F32 소리 자막 ─────
  const info32 = (d) => {
    const p = pt(d.xy), txt = String(d.text ?? ''), w = Math.round(12 + 52 + 14 + [...txt].length * 31 + 30);
    const pill = `<div style="display:inline-flex;align-items:center;gap:14px;height:64px;padding:0 30px 0 12px;border-radius:32px;background:color-mix(in srgb,var(--paper) 85%,transparent);color:var(--ink);box-shadow:0 8px 22px rgba(0,0,0,.25);${a(['popIn', 0, 0.2])}">
      <span style="display:block;${a(['f32beat', 0.2, 0.3, 'ease-in-out'])}">${icon(d.icon, 52, 1.85)}</span><span style="font-size:34px;font-weight:700;white-space:nowrap">${esc(txt)}</span></div>`;
    let h = '';
    if (txt && p) {   // 소리 위치 모드: 소리 난 자리 옆 + 지시선 2px(알약은 지시선 쪽 끝을 기준으로 붙여 실제 폭과 상관없이 선이 닿게)
      const right = p[0] + 70 + w < 1880, edge = right ? p[0] + 70 : p[0] - 70, T = Math.max(40, Math.min(1080 - 104, p[1] - 140)), ex = right ? edge + 12 : edge - 12, ey = T + 32;
      h += `<svg class="a" style="left:0;top:0;${a(['fadeIn', 0.1, 0.25])}" width="1920" height="1080"><path d="M${p[0]} ${p[1]} L${ex} ${ey}" stroke="rgba(0,0,0,.45)" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${p[0]} ${p[1]} L${ex} ${ey}" style="stroke:var(--paper)" stroke-width="2" fill="none"/><circle cx="${p[0]}" cy="${p[1]}" r="7" style="fill:var(--paper)" stroke="rgba(0,0,0,.45)" stroke-width="2"/></svg>
      <div class="a" style="${right ? `left:${edge}px` : `right:${1920 - edge}px`};top:${T}px">${pill}</div>`;
    } else if (txt) h += `<div class="a" style="left:0;width:1920px;top:${(+d.y || 960) - 32}px;text-align:center">${pill}</div>`;
    if (d.music_credit) h += `<div class="a pan" style="left:96px;bottom:44px;display:flex;align-items:center;gap:12px;font-size:28px;font-weight:800;padding:10px 24px 10px 16px;border-radius:12px;${a(['fadeIn', txt ? 0.3 : 0, 0.3])}"><span style="color:var(--acc);display:block">${icon('music', 34, 2.2)}</span>${esc(String(d.music_credit).replace(/^♪\s*/, ''))}</div>`;
    return h;
  };
  const fun32 = (d) => {
    const p = pt(d.xy) || [1490, 430], fs = { s: 84, m: 120, l: 160 }[d.size] || 120, txt = String(d.text ?? '');
    const st = `font-size:${fs}px;font-weight:900;color:#fff;line-height:1.1;white-space:nowrap;${SW(Math.round(fs / 12))}`;
    if (d.kind === 'impact') {   // 충격형: 별 터짐(강조색) + 1회 흔들림
      const R = 130, pts = Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? R * 0.6 : R - 4, t = -Math.PI / 2 + i * Math.PI / 12; return `${(R + r * Math.cos(t)).toFixed(1)},${(R + r * Math.sin(t)).toFixed(1)}`; }).join(' ');
      return `<div class="a" style="left:${p[0] - R}px;top:${p[1] - R}px;width:${2 * R}px;height:${2 * R}px;${a(['f32burst', 0, 0.15])}"><svg width="${2 * R}" height="${2 * R}"><polygon points="${pts}" style="fill:var(--acc)" stroke="rgba(0,0,0,.3)" stroke-width="4" stroke-linejoin="round"/></svg></div>
      <div class="a" style="left:${p[0] - 600}px;width:1200px;top:${p[1] - fs * 0.58}px;text-align:center;${a(['f32shake', 0.15, 0.2, 'linear'])}"><span style="display:inline-block;transform:rotate(-6deg)"><span style="display:inline-block;${st};${a(['popIn', 0.04, 0.16])}">${esc(txt)}</span></span></div>`;
    }
    if (d.kind === 'pulse') {   // 맥박형: 두 묶음이 1.0→1.08 두 번만
      const g = txt.split(/\s+/).filter(Boolean).slice(0, 2);
      return `<div class="a" style="left:${p[0] - 700}px;width:1400px;top:${p[1] - fs * 0.58}px;text-align:center">${g.map((x, i) => `<span style="display:inline-block;margin:0 ${Math.round(fs * 0.12)}px;transform:translateY(${Math.round(i ? fs * 0.22 : -fs * 0.08)}px) rotate(${i ? 5 : -5}deg)"><span style="display:inline-block;${a(['popIn', i * 0.25, 0.2])}"><span style="display:inline-block;${st};${a(['f32pulse', 0.3 + i * 0.25, 0.8, 'ease-in-out'])}">${esc(x)}</span></span></span>`).join('')}</div>`;
    }
    // 움직임형(기본): 진행 방향 한 줄로 글자가 0.08초 간격 + 움직임선 3줄(글자색 60%)
    return `<div class="a" style="left:${p[0]}px;top:${p[1] - fs * 0.58}px;transform:translateX(-50%)"><div style="position:relative;white-space:nowrap">
      ${[0, 1, 2].map((k) => `<i class="a" style="right:calc(100% + ${18 + k * 14}px);top:${Math.round(fs * (0.3 + k * 0.26))}px;width:${[150, 220, 120][k]}px;height:${Math.max(6, Math.round(fs / 15))}px;border-radius:6px;background:color-mix(in srgb,var(--ink) 60%,transparent);transform-origin:right;${a(['growX', 0.05 + k * 0.06, 0.3])}"></i>`).join('')}
      ${[...txt].map((c, i) => `<span style="display:inline-block;${st};${a(['leftIn', i * 0.08, 0.25])}">${esc(c)}</span>`).join('')}</div></div>`;
  };

  // ───── F35 시간·장소 ─────
  // 시계: 시침 고정(4시 방향) + 분침(강조색) 0.3~0.9초에 한 바퀴(1회)
  const clock35 = (S, spin) => { const b = Math.round(S / 18), c = S / 2 - b, mw = Math.max(4, Math.round(S / 17)), hw = Math.max(5, Math.round(S / 14)), ml = Math.round(S * 0.34), hl = Math.round(S * 0.22);
    return `<div style="position:relative;flex:none;width:${S}px;height:${S}px;border-radius:50%;border:${b}px solid var(--panel-ink);box-sizing:border-box">
      <i style="position:absolute;left:${c - hw / 2}px;top:${c - hl}px;width:${hw}px;height:${hl}px;border-radius:${hw}px;background:var(--panel-ink);transform-origin:50% 100%;transform:rotate(120deg)"></i>
      <i style="position:absolute;left:${c - mw / 2}px;top:${c - ml}px;width:${mw}px;height:${ml}px;border-radius:${mw}px;background:var(--acc);transform-origin:50% 100%;${spin ? a(['f35spin', 0.3, 0.6, 'cubic-bezier(.45,0,.25,1)']) : ''}"></i>
      <i style="position:absolute;left:${c - S / 14}px;top:${c - S / 14}px;width:${S / 7}px;height:${S / 7}px;border-radius:50%;background:var(--acc)"></i></div>`; };
  const tag35 = (d, same) => {
    const c = String(d.corner || 'tr'), right = c[1] !== 'l', top = c[0] !== 'b';
    const pos = `${right ? 'right:96px' : 'left:96px'};${top ? `top:${right ? 80 : 120}px` : 'bottom:230px'}`;   // 왼쪽 위는 채널 버그 자리 → 그 아래(120)
    return `<div class="a" style="${pos};display:flex;align-items:stretch;border-radius:14px;overflow:hidden;box-shadow:0 14px 30px rgba(0,0,0,.35);${a([right ? 'rightIn' : 'leftIn', 0, 0.3])}">
      <div style="width:8px;flex:none;background:var(--acc)"></div>
      <div style="display:flex;align-items:center;gap:24px;padding:20px 36px 20px 24px;background:color-mix(in srgb,var(--navy) 85%,transparent);color:var(--panel-ink)">
        ${clock35(72, !same)}
        <div><div style="font-size:52px;font-weight:900;line-height:1.1;white-space:nowrap">${esc(d.big)}</div>
          ${d.sub ? `<div style="font-size:30px;color:var(--panel-sub);margin-top:6px;white-space:nowrap;${a(['fadeIn', 0.9, 0.3])}">${esc(d.sub)}</div>` : ''}</div></div></div>`;
  };
  const card35 = (d) => `<div class="a" style="inset:0;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);background:color-mix(in srgb,var(--navy) 60%,transparent);${a(['fadeIn', 0, 0.3])}"></div>
    <div class="a" style="left:0;width:1920px;top:300px;display:flex;flex-direction:column;align-items:center;text-align:center;color:var(--panel-ink)">
      <div style="${a(['popIn', 0.05, 0.3])}">${clock35(120, true)}</div>
      <div style="margin-top:30px;font-size:96px;font-weight:900;line-height:1.15;letter-spacing:-1px;${a(['upIn', 0.15, 0.4])}">${esc(d.big)}</div>
      <div style="margin-top:24px;height:8px;width:160px;background:var(--acc);${a(['growX', 0.6, 0.3])}"></div>
      ${d.sub ? `<div style="margin-top:24px;font-size:40px;color:var(--panel-sub);${a(['fadeIn', 0.9, 0.3])}">${esc(d.sub)}</div>` : ''}</div>`;
  const space35 = (d) => {
    const q = quad(d.quad) || [[420, 820], [1500, 820], [1760, 1040], [160, 1040]], big = String(d.big ?? '');
    const fs = Math.min(140, Math.floor(1120 / Math.max(1, [...big.replace(/\s/g, '')].length + 0.3 * (big.split(/\s+/).length - 1))));
    return `<div class="a" style="left:0;top:0;width:1200px;height:400px;transform-origin:0 0;transform:${quadMatrix(1200, 400, q)}">
      <div style="position:absolute;left:0;right:0;top:${d.sub ? 30 : 0}px;height:${d.sub ? 250 : 400}px;display:flex;align-items:center;justify-content:center;${a(['wipeD', 0, 0.6, 'cubic-bezier(.4,0,.2,1)'])}">
        <div style="font-size:${fs}px;font-weight:900;line-height:1;letter-spacing:-2px;white-space:nowrap;color:${d.tone === 'acc' ? 'var(--acc)' : 'var(--paper)'};opacity:.88">${esc(big)}</div></div>
      ${d.sub ? `<div style="position:absolute;left:0;right:0;top:300px;text-align:center;${a(['fadeIn', 0.6, 0.3])}"><span style="display:inline-block;font-size:40px;font-weight:800;padding:8px 28px;border-radius:10px;${PAN(80)};color:var(--panel-ink);white-space:nowrap">${esc(d.sub)}</span></div>` : ''}</div>`;
  };

  // ───── F37 미리보기 창 안 예시 표(실제 제작에선 preview_at 시각의 한 컷) ─────
  const sheet37 = () => `<div style="position:absolute;inset:0;background:#fff;color:#15171d;padding:16px 18px">
    <div style="height:18px;width:150px;background:#c9ced8;border-radius:5px"></div>
    <div style="margin-top:14px;display:grid;grid-template-columns:1.2fr 1fr 1fr 0.8fr;gap:5px">
      ${Array.from({ length: 24 }, (_, i) => `<div style="height:${i < 4 ? 24 : 20}px;border-radius:4px;background:${i < 4 ? '#3a5185' : i % 8 < 4 ? '#eef0f4' : '#dfe3ea'}"></div>`).join('')}</div></div>`;

  // ───── F41 화자별 대화 ─────
  // 대화 줄: «A: 말 / B: 말» 또는 [['A','말',시각], …] 또는 [{who,text,t}, …]
  const lines41 = (v, t0, step) => {
    const raw = Array.isArray(v) ? v : String(v ?? '').split(/\s+\/\s+/);
    const L = raw.map((x) => { if (Array.isArray(x)) return [String(x[0]), String(x[1] ?? ''), x[2]]; if (x && typeof x === 'object') return [String(x.who ?? x.speaker ?? 'A'), String(x.text ?? ''), x.t];
      const m = String(x).match(/^\s*([^:：]{1,12})[:：]\s*(.*)$/); return m ? [m[1].trim(), m[2].trim(), undefined] : ['A', String(x).trim(), undefined]; }).filter((l) => l[1]);
    L.forEach((l, i) => { l[2] = Number.isFinite(+l[2]) && l[2] !== undefined && l[2] !== '' ? +l[2] : t0 + i * step; });
    return L;
  };
  // 화자 이름: «A=강사(왼쪽) · B=수강생(오른쪽)» 또는 {A:'강사', …}
  const spk41 = (v) => { if (v && typeof v === 'object' && !Array.isArray(v)) return v; const o = {};
    list(v).forEach((s) => { const m = s.match(/^([^=]+)=(.+)$/); if (m) o[m[1].trim()] = m[2].replace(/\([^)]*\)/g, '').trim(); }); return o; };
  const duo41 = (d) => {
    const L = lines41(d.lines, 0.15, 1.5), names = spk41(d.speakers), order = [...new Set(L.map((l) => l[0]))];
    const rowH = 64, gap = 12, yb = 1080 - (+d.bottom || (d.__noBg ? 70 : 200)) - rowH, firstOnly = !(d.label_first_only === false || d.label_first_only === 'false');
    const seen = new Set();
    return L.map(([s, txt, t], i) => {
      const k = order.indexOf(s), side = k === 0 ? 'l' : k === 1 ? 'r' : 'c', first = !seen.has(s); seen.add(s);
      const nm = names[s], chip = nm && (first || !firstOnly) ? `<span class="pan" style="display:inline-block;vertical-align:middle;font-size:24px;font-weight:900;padding:4px 14px;border-radius:8px;margin-right:14px">${esc(nm)}</span>` : '';
      // 화자 A = 강조색 판 + 강조 위 글자(강조색이 옷·배경에서 뽑힌 색이라 글자색만으로는 묻힘 — 사양의 «또는 accent 판»), B = 흰 글자 + 외곽선, 3번째 = 고정 보조색(청록) 글자
      const body = side === 'l' ? `<span style="display:inline-block;vertical-align:middle;font-size:46px;font-weight:900;line-height:1.2;padding:3px 20px 4px;border-radius:12px;background:var(--acc);color:var(--acc-ink);box-shadow:0 6px 16px rgba(0,0,0,.3)">${esc(txt)}</span>`
        : `<span style="vertical-align:middle;font-size:46px;font-weight:900;line-height:${rowH}px;color:${side === 'r' ? '#fff' : '#3fd0c9'};${SW(6)}">${esc(txt)}</span>`;
      const pos = side === 'l' ? 'left:120px' : side === 'r' ? 'right:120px' : 'left:0;width:1920px;text-align:center';
      const nx = L[i + 1], nn = L[i + 2];
      return `<div class="a" style="${pos};top:${yb}px;height:${rowH}px;white-space:nowrap;--up:${-(rowH + gap)}px;${nx ? a(['f41lift', nx[2], 0.2]) : ''}">
        <div style="${nx ? a(['f33dim', nx[2], 0.2]) : ''}"><div style="${nn ? a(['f31off', nn[2], 0.2]) : ''}"><div style="${a(['f31up', t, 0.15])}">${chip}${body}</div></div></div></div>`;
    }).join('');
  };
  const PERSON = '<circle cx="12" cy="9" r="3.6"/><path d="M5.6 19.4a6.4 6.4 0 0 1 12.8 0"/>';
  const board41 = (d) => {
    const cm = d.mode === 'comments', L = lines41(d.lines, 0.4, 0.4).slice(0, 5), names = spk41(d.speakers), order = [...new Set(L.map((l) => l[0]))];
    let pv = -1; L.forEach((l) => { l[2] = Math.max(l[2], pv + 0.1); pv = l[2]; });   // 겹치면 0.1초 간격
    const shade = (k) => ['background:var(--acc);color:var(--acc-ink)', 'background:color-mix(in srgb,var(--acc) 45%,#fff);color:var(--acc-ink)', 'background:transparent;color:var(--acc);box-shadow:inset 0 0 0 4px var(--acc)'][k % 3];
    const x = d.side === 'left' ? 60 : 1224;   // 검수(10/4): 폭 600 — 왼쪽 판이 얼굴(안경)을 덮지 않게
    return `<div class="a" style="left:${x}px;top:150px;width:600px;border-radius:20px;background:color-mix(in srgb,var(--navy) 80%,transparent);box-shadow:0 18px 40px rgba(0,0,0,.35);padding:26px 30px 24px;color:var(--panel-ink);${a(['fadeIn', 0, 0.25])}">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span class="chip" style="font-size:24px">${esc(d.header)}</span>${d.source_note ? `<span class="src" style="color:var(--panel-sub)">${esc(d.source_note)}</span>` : ''}</div>
      ${L.map(([s, txt, t], i) => { const k = Math.max(0, order.indexOf(s)), nm0 = names[s] || s, nm = cm && !/님$/.test(nm0) ? nm0 + '님' : nm0;
        const av = cm ? `<span style="flex:none;width:52px;height:52px;border-radius:50%;background:color-mix(in srgb,var(--panel-ink) 22%,transparent);color:var(--panel-ink);display:flex;align-items:center;justify-content:center"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" style="stroke:currentColor;display:block" stroke-width="2.2" stroke-linecap="round">${PERSON}</svg></span>`
          : `<span style="flex:none;width:52px;height:52px;border-radius:50%;${shade(k)};font-size:26px;font-weight:900;display:flex;align-items:center;justify-content:center">${esc([...nm0][0] || '')}</span>`;
        return `<div style="display:flex;gap:16px;align-items:flex-start;margin-top:${i ? 14 : 22}px;${a(['popIn', t, 0.12])}">${av}<div style="min-width:0">
          <div style="font-size:24px;line-height:1.2;color:var(--panel-sub);font-weight:800">${esc(nm)}</div><div style="font-size:32px;font-weight:800;line-height:1.25">${esc(txt)}</div></div></div>`; }).join('')}</div>`;
  };

  Object.assign(F.FR, {
F31: { name: '단어 강조 자막 (핵심어 칸 / 따라 읽기)', len: 4.5, overlay: true,
  // mode: keyword(핵심어 칸 최대 2개) · karaoke(따라 읽기 — 칸이 단어마다 옮겨 가 한 번 지나감) · bottom: 아래 여백(구운 자막을 끈 큐면 90)
  D: { mode: 'keyword', text: '묻지 말고, 맡기세요', word_times: '묻지@0.0 말고@0.4 맡기세요@0.9', keywords: '맡기세요', max_chars: 16 },   // bottom 비우면: 실제 제작 90 · 미리보기 200(예시 장면의 구운 말자막 위)
  html: (d) => {
    const words = String(d.text ?? '').split(/\s+/).filter(Boolean), kara = d.mode === 'karaoke', fs = 62;
    const tt = times(d.word_times, words.length, 0.2, 0.4), kw = list(d.keywords).map(bare).filter(Boolean), tEnd = (tt[tt.length - 1] || 0) + 0.6;
    let nk = 0;
    const box = (w) => `<i class="a" style="left:0;right:0;top:9px;bottom:5px;background:var(--acc);border-radius:12px;box-shadow:0 6px 16px rgba(0,0,0,.3)"></i><span style="position:relative;display:block;padding:0 14px;color:var(--acc-ink);-webkit-text-stroke:0">${esc(w)}</span>`;
    const pos = 'left:-14px;right:-14px;top:0;bottom:0;transform:scale(1.06)';
    const ws = words.map((w, i) => {
      const t = tt[i], te = i + 1 < words.length ? tt[i + 1] : tEnd, key = kw.some((k) => bare(w).includes(k)) && nk < 2 && ++nk > 0;
      const hi = kara ? `<span class="a" style="${pos};${a(['fadeIn', t, 0.08, 'linear'])}"><span class="a" style="inset:0;${a(['f31off', te, 0.08, 'linear'])}">${box(w)}</span></span>`
        : key ? `<span class="a" style="${pos};${a(['wipeR', t, 0.25, 'cubic-bezier(.4,0,.2,1)'])}">${box(w)}</span>` : '';
      const ul = kara && key ? `<i class="a" style="left:2px;right:2px;bottom:-3px;height:6px;border-radius:3px;background:var(--acc);box-shadow:0 0 0 2px ${OUT};transform-origin:left;${a(['growX', te, 0.2])}"></i>` : '';
      return `<span style="position:relative;display:inline-block;${kara ? a(['f31lit', t, 0.08, 'linear']) : ''}">${esc(w)}${ul}${hi}</span>`;
    }).join(' ');
    return `<div class="a" style="left:0;width:1920px;bottom:${+d.bottom || (d.__noBg ? 90 : 200)}px;text-align:center;${a(['f31up', 0, 0.15])}">
      <div style="display:inline-block;max-width:${Math.round((+d.max_chars || 16) * fs * 1.08 + fs)}px;font-size:${fs}px;font-weight:900;line-height:1.3;word-spacing:.28em;text-wrap:balance;color:#fff;${SW(8)}">${ws}</div></div>`;
  } },
F32: { name: '소리 자막 ([박수]·♪ 정보 / 의성어 큰 글자)', len: 4, overlay: true,
  // mode: info(알약 + 단색 기호 — 기본) · fun(의성어 큰 글자: kind move·impact·pulse, size s·m·l) · xy: 소리 난 자리(있으면 그 옆 + 지시선) · y: 알약 높이(말자막 있으면 그 윗줄 850 · 없으면 960)
  D: { mode: 'info', text: '[수강생들 웃음]', icon: 'laugh', xy: '', music_credit: '', kind: 'move', size: 'm', y: 850 },
  html: (d) => (d.mode === 'fun' ? fun32(d) : info32(d)) },
F33: { name: '반전 자막 (기대 → 현실)', len: 4.5, overlay: true,
  // flip_at: 취소선 긋는 시각(현실 판은 +0.4초) · y: 기대 줄 위치(현실 판은 그 아래 — 구운 말자막 줄 위에서 끝나게)
  D: { expect_label: '기대', expect: 'AI가 알아서 다 해 준다', reality_label: '현실', reality: '잘 물어봐야 해 준다', flip_at: 1.3, y: 628 },
  html: (d) => { const f = Number.isFinite(+d.flip_at) ? +d.flip_at : 1.3, y = +d.y || 628;
    return `<div class="a" style="left:0;width:1920px;top:${y}px;text-align:center;white-space:nowrap;${a(['f33up', 0, 0.3])}">
      <span class="pan" style="display:inline-block;vertical-align:middle;font-size:28px;font-weight:900;padding:6px 16px;border-radius:8px;margin-right:20px">${esc(d.expect_label)}</span><span style="position:relative;display:inline-block;vertical-align:middle">
        <span style="display:inline-block;font-size:64px;font-weight:900;line-height:1.3;color:#fff;${SW(8)};${a(['f33gray', f, 0.4])}">${esc(d.expect)}</span>
        <i class="a" style="left:-12px;right:-12px;top:calc(50% - 4px);height:12px;border-radius:6px;background:var(--acc);box-shadow:0 0 0 2px ${OUT},0 3px 8px rgba(0,0,0,.35);transform-origin:left;${a(['growX', f, 0.4, 'cubic-bezier(.6,0,.3,1)'])}"></i></span></div>
    <div class="a" style="left:0;width:1920px;top:${y + 112}px;text-align:center;white-space:nowrap">
      <div style="display:inline-flex;align-items:center;gap:24px;height:120px;padding:0 46px 0 26px;background:var(--acc);border-radius:16px;box-shadow:0 0 0 3px ${OUT},0 14px 30px rgba(0,0,0,.35);${a(['f33thud', f + 0.4, 0.3])}">
        <span class="pan" style="font-size:28px;font-weight:900;padding:6px 16px;border-radius:8px">${esc(d.reality_label)}</span>
        <span style="font-size:72px;font-weight:900;line-height:1;color:var(--acc-ink)">${esc(d.reality)}</span></div></div>`; } },
F35: { name: '시간·장소 자막 (모서리 태그 / 바닥·벽 글자)', len: 4.5, overlay: true,
  // mode: tag(모서리 태그 — 기본) · card(가운데 큰 카드 + 원본 흐림) · same(같은 시각 — 시계 안 돎) · space(붙일 면 네 꼭짓점 quad 에 원근으로 — 고정 카메라 장면 전용)
  D: { mode: 'tag', big: '3시간 후', sub: '오후 4시 · 2층 실습실', corner: 'tr', quad: '420,820 / 1500,820 / 1760,1040 / 160,1040', tone: 'paper' },
  html: (d) => (d.mode === 'space' ? space35(d) : d.mode === 'card' ? card35(d) : tag35(d, d.mode === 'same')) },
F36: { name: '빨리감기 표시 + 실제 걸린 시간', len: 5, overlay: true,
  // 빨리 감은 영상(화면녹화·현장 실습) 위 오른쪽 위 작은 덧씌움 · run: 실제 시간 숫자가 올라가는 길이(초, 0.3초부터) — 빨리 감은 구간 길이에 맞춤
  D: { speed: '×8', real_seconds: 160, real_label: '실제', done_text: '완료', corner: 'tr', run: 2.6, scene: 'bg_hall' },
  html: (d) => {
    const T = Math.max(1, Math.round(+d.real_seconds || 160)), run = Math.max(0.5, +d.run || 2.6), t0 = 0.3, tDone = t0 + run, right = String(d.corner || 'tr')[1] !== 'l';
    // 자리(초 일·초 십·분)마다 숫자를 겹쳐 두고 자기 차례에만 켬(위 f36d 움직임) → «실제 경과만큼 한 번» 올라가고 멈춤(결정적: 엔진이 시각을 직접 맞춤)
    //   한 자리 = 주기(10초·60초·600초)마다 한 바퀴 · 반복 횟수 = 실제 초 ÷ 주기(소수 OK) → 끝 장면이 정확히 실제 시간(+1e-4 는 소수 반올림 오차 막이)
    const cell = 44;
    const place = (period, n, lead) => `<span style="position:relative;display:inline-block;width:0.62em;height:${cell}px">${Array.from({ length: n }, (_, k) => `<span style="position:absolute;left:0;right:0;top:0;text-align:center;line-height:${cell}px;animation:f36d${n}_${k} ${(run * period / T).toFixed(5)}s linear ${t0}s ${(T / period + 1e-4).toFixed(6)} both">${lead && !k ? '' : k}</span>`).join('')}</span>`;   // lead = 맨 앞자리(0이면 비움 — «06분» 대신 «6분»)
    const mm = T >= 600 ? place(6000, 10, true) + place(600, 10) : place(600, 10);
    const num = (T >= 60 ? `${mm}<span style="margin:0 12px 0 4px">분</span>` : '') + place(60, 6, T < 60) + place(10, 10) + '<span style="margin-left:4px">초</span>';
    const pos = right ? 'right:96px' : 'left:96px;top:120px';   // 왼쪽 위는 채널 버그 자리 → 그 아래
    return `<div class="a" style="top:60px;${pos};display:flex;flex-direction:column;align-items:${right ? 'flex-end' : 'flex-start'};gap:12px">
      <div style="display:flex;align-items:stretch;gap:10px;filter:drop-shadow(0 10px 22px rgba(0,0,0,.3))">
        <div style="display:flex;align-items:center;gap:14px;height:72px;padding:0 26px;border-radius:14px;background:var(--acc);color:var(--acc-ink);font-size:40px;font-weight:900;${a(['popIn', 0, 0.25])}">
          <svg width="52" height="32" viewBox="0 0 52 32"><path d="M2 2 L24 16 L2 30Z M26 2 L48 16 L26 30Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>${esc(d.speed)}</div>
        <div style="display:flex;align-items:center;gap:14px;height:72px;padding:0 26px;border-radius:14px;background:color-mix(in srgb,var(--navy) 90%,transparent);color:var(--panel-ink);font-size:36px;font-weight:900;font-variant-numeric:tabular-nums;${a(['popIn', 0.1, 0.25])}">
          <span style="font-size:28px;color:var(--panel-sub)">${esc(d.real_label)}</span><span style="display:inline-flex;align-items:flex-start;height:${cell}px;line-height:${cell}px">${num}</span></div></div>
      <div style="position:relative;align-self:stretch;height:6px;border-radius:3px;background:color-mix(in srgb,var(--navy) 55%,transparent);${a(['fadeIn', 0.15, 0.2])}"><div style="position:absolute;inset:0;border-radius:3px;background:var(--acc);transform-origin:left;${a(['growX', t0, run, 'linear'])}"></div></div>
      <div style="display:flex;align-items:center;gap:10px;height:52px;padding:0 22px;border-radius:999px;background:var(--ok);color:#fff;font-size:30px;font-weight:900;box-shadow:0 8px 18px rgba(0,0,0,.25);${a(['popIn', tDone, 0.3])}">${esc(d.done_text)} ✓</div></div>`;
  } },
F37: { name: '잠시 후 예고 (뒷장면 미리보기)', len: 4.5, overlay: true,
  // appears_at: 실제로 그 장면이 나오는 시각(필수 확인 칸 — 화면엔 안 씀, 낚시 금지) · preview_at: 미리보기 컷 시각 · image: 미리보기 그림(비우면 예시 표 화면) · blur 0~6
  D: { kicker: '잠시 후', text: '흩어진 표가 한 번에 정리됩니다', when: '약 3분 뒤', preview_at: '08:42', appears_at: '08:40', blur: 4, image: '' },
  html: (d) => { const bl = Math.max(0, Math.min(6, +d.blur || 0));
    const shot = d.image ? `<div class="ph" style="inset:-12px;background-image:${img(d.image)};filter:blur(${bl}px)"></div>` : `<div style="position:absolute;inset:-8px;filter:blur(${bl}px)">${sheet37()}</div>`;
    return `<div class="a" style="right:96px;bottom:80px;width:440px;padding:20px 26px 26px;border-radius:18px;background:color-mix(in srgb,var(--navy) 90%,transparent);color:var(--panel-ink);box-shadow:0 18px 40px rgba(0,0,0,.4);${a(['f37in', 0, 0.35])}">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><span class="chip" style="font-size:26px;padding:6px 18px">${esc(d.kicker)}</span>
        <span style="font-size:24px;font-weight:800;color:var(--panel-sub);${a(['fadeIn', 0.75, 0.25])}">${esc(d.when)}</span></div>
      <div style="margin-top:12px;font-size:34px;font-weight:800;line-height:1.3;${a(['upIn', 0.6, 0.3])}">${esc(d.text)}</div>
      <div style="position:relative;margin-top:16px;height:218px;border:4px solid var(--card);border-radius:10px;overflow:hidden;background:#fff;${a(['fadeIn', 0.35, 0.25])}">${shot}
        ${d.image ? '' : `<span style="position:absolute;left:8px;top:8px;font-size:24px;font-weight:800;color:var(--panel-ink);background:color-mix(in srgb,var(--deep) 78%,transparent);padding:2px 10px;border-radius:6px">예시 화면</span>`}
        ${d.preview_at ? `<span style="position:absolute;right:8px;bottom:8px;font-size:24px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--panel-ink);background:color-mix(in srgb,var(--deep) 78%,transparent);padding:2px 10px;border-radius:6px">${esc(d.preview_at)}</span>` : ''}</div></div>`; } },
F41: { name: '화자별 대화 자막 (2인 주고받기 / 채팅판 / 댓글판)', len: 5, overlay: true,
  // mode: duo(2인 — 기본, 앞 줄 50% 흐림) · group(여럿 동시 발화 채팅판) · comments(실제 댓글판 — 출처·날짜 필수, 지어낸 댓글 금지)
  // lines: «A: 말 / B: 말» 또는 [['A','말',시각초], …] · bottom: 2인 모드 아래 여백(구운 자막을 끈 큐면 70)
  D: { mode: 'duo', speakers: 'A=강사(왼쪽) · B=수강생(오른쪽)', lines: 'A: 어디서 막히셨어요? / B: 표를 붙여 넣으니 칸이 깨져요', header: '동시에 말하는 중', source_note: '', label_first_only: true, side: 'right' },   // bottom 비우면: 실제 제작 70 · 미리보기 200
  html: (d) => (d.mode === 'group' || d.mode === 'comments' ? board41(d) : duo41(d)) },
  });
})();

// ── r2_B.js ──
// frames/parts/r2_B.js — 맡은 코드: F42, F43, F44, F45, F48, F49, F56 (화면 녹화 강의 장치)
//   화면 속 글자 자막 · 따라 하기 띠 · 미션 카드 · 점수·횟수 배지 · 프롬프트 해부도 · 오류 통역 카드 · 클릭 자국
//   규칙: frames/BUILD_SPEC.md · 사양: research/broadcast_frames2.json · 등장 후 정지 · 결정적(난수·시계 없음)
//   F42·F56 = 화면녹화 위 덧씌움이지만 사람 장면(bg_talk) 위에선 가리킬 글자·버튼이 없어 F30·F60 견본처럼 «예시 앱 화면»을 직접 그림
(function () {
  const F = globalThis.NDFRAMES, { a, esc } = F.helpers;
  F.CSS += `
@keyframes f42in{from{opacity:0;transform:translate(var(--fx,0px),var(--fy,-8px))}to{opacity:1;transform:none}}
@keyframes f42mv{to{transform:translate(var(--mx,0px),var(--my,0px))}}
@keyframes f43off{from{opacity:1}to{opacity:0}}
@keyframes f43up{to{transform:scale(1.06)}}
@keyframes f43dn{to{transform:scale(.9434)}}
@keyframes f43dim{to{opacity:.7}}
@keyframes f44blur{from{filter:none;transform:none}to{filter:blur(16px) saturate(.85);transform:scale(1.08)}}
@keyframes f44rise{from{transform:translateY(820px)}to{transform:none}}
@keyframes f44fall{to{transform:translateY(1300px)}}
@keyframes f44flap{from{transform:perspective(1600px) rotateX(0deg)}to{transform:perspective(1600px) rotateX(180deg)}}
@keyframes f44card{0%{opacity:0;transform:translateY(70px) scale(.8)}8%{opacity:1;transform:translateY(60px) scale(.8);animation-timing-function:cubic-bezier(.3,.6,.3,1)}50%{opacity:1;transform:translateY(-170px) scale(.8);animation-timing-function:cubic-bezier(.4,0,.2,1)}100%{opacity:1;transform:none}}
@keyframes f45plus{0%{opacity:0;transform:translateY(12px) scale(.6)}25%{opacity:1;transform:translateY(-6px) scale(1.12)}70%{opacity:1;transform:translateY(-14px) scale(1)}100%{opacity:0;transform:translateY(-22px) scale(1)}}
@keyframes f45lose{to{opacity:.5}}
@keyframes f49shake{0%{transform:none}25%{transform:translateX(-4px)}50%{transform:translateX(4px)}75%{transform:translateX(-2px)}100%{transform:none}}
@keyframes f56trk{to{background:#cfd4dc}}
@keyframes f56knob{to{transform:translateX(-40px)}}
@keyframes f56ring{0%{opacity:0;transform:scale(.29)}1%{opacity:1;transform:scale(.29)}100%{opacity:0;transform:scale(1)}}
@keyframes f56press{0%,100%{transform:none}50%{transform:scale(.9)}}
`;

  // ── 공용 도우미 ──
  const SANS = `'Helvetica Neue',Helvetica,Arial,sans-serif`;   // 모의 화면 글자(우리 꼬리표·자막과 다른 글꼴)
  const MONO = `'SF Mono',Menlo,Consolas,monospace`;             // 명령어·오류 원문(고정폭)
  const CIR = '①②③④⑤⑥';
  // 글자 폭 어림(px) — 겹침 피하기 배치용(측정 없이 결정적으로)
  const tw = (s, fs) => [...String(s)].reduce((w, c) => w + fs * (/[가-힣ㄱ-ㅎㅏ-ㅣ○●①-⑳]/.test(c) ? 1 : c === ' ' ? 0.28 : /[.,·:;'"!|()[\]]/.test(c) ? 0.34 : /[A-Z0-9]/.test(c) ? 0.68 : 0.58), 0);
  // «가 / 나 / 다» 글이나 배열 → 배열
  const list = (v, sep = /\s*\/\s*/) => (Array.isArray(v) ? v : String(v == null ? '' : v).split(sep)).map((s) => (typeof s === 'string' ? s.trim() : s)).filter((s) => s !== '' && s != null);
  const nums = (v) => list(v, /\s*[,/]\s*/).map(Number).filter((n) => !isNaN(n));
  const on = (v) => v === true || v === 'true';
  const box = (x, y, w, h, st) => `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st || ''}"></div>`;
  const txt = (x, y, s, st) => `<div class="a" style="left:${x}px;top:${y}px;white-space:nowrap;${st || ''}">${s}</div>`;

  // 예시 앱 화면(영어 메뉴 · 설정 › 개인정보) — 실제 화면 흉내라 무채색 고정. offAt = 그 시각에 «Chat history» 스위치가 꺼짐(녹화 흉내)
  //   좌표: 위 메뉴 Upload·Export·Settings 가운데 x 900·1100·1300(글자 y30~70) · 왼쪽 Privacy 칸 24~336×210~270
  //         Chat history 스위치 1250~1342×330~380 · Save changes 버튼 1150~1380×776~848 · 오른쪽 x1400~ 은 비워 둠(범례 자리)
  function appMock(offAt) {
    const tog = (x, y, lit, at) => `<div class="a" style="left:${x}px;top:${y}px;width:92px;height:50px;border-radius:25px;background:${lit ? '#1f2937' : '#cfd4dc'};${at != null ? a(['f56trk', at, 0.2]) : ''}">
      <i style="position:absolute;left:${lit ? 46 : 6}px;top:5px;width:40px;height:40px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.25);${at != null ? a(['f56knob', at, 0.2]) : ''}"></i></div>`;
    const rows = [['Chat history', 'Keep a record of your chats.', 322, true, offAt], ['Share usage data', 'Help improve the service.', 472, false], ['Delete all chats', 'This cannot be undone.', 622]];
    return `<div class="a" style="inset:0;background:#f4f5f7;color:#1f2937;font-family:${SANS};font-weight:400;line-height:1.25">
    ${box(0, 0, 1920, 100, 'background:#fff;border-bottom:2px solid #e3e6ea')}${box(44, 28, 44, 44, 'border-radius:12px;background:#c4cad3')}
    ${txt(104, 30, 'AI Helper', 'font-size:34px;font-weight:700;line-height:40px;color:#111827')}
    ${txt(282, 35, '(예시 화면)', 'font-size:24px;line-height:30px;color:#9aa3b2')}
    ${[['Upload', 810], ['Export', 1010], ['Settings', 1210]].map(([s, x]) => `<div class="a" style="left:${x}px;top:30px;width:180px;height:40px;line-height:40px;text-align:center;font-size:30px;color:#374151;${s === 'Settings' ? 'font-weight:700' : ''}">${s}</div>`).join('')}
    ${box(1240, 96, 120, 4, 'background:#1f2937')}${box(1740, 26, 48, 48, 'border-radius:50%;background:#d1d5db')}
    ${box(0, 100, 360, 980, 'background:#fafbfc;border-right:2px solid #e3e6ea')}${box(24, 210, 312, 60, 'border-radius:12px;background:#e6eaf0')}
    ${[['General', 150], ['Privacy', 220], ['Notifications', 290], ['Billing', 360]].map(([s, y]) => txt(48, y, s, `font-size:30px;line-height:40px;${s === 'Privacy' ? 'font-weight:700;color:#111827' : 'color:#4b5563'}`)).join('')}
    ${txt(440, 140, 'Privacy', 'font-size:52px;font-weight:700;line-height:60px;color:#111827')}
    ${txt(440, 212, 'Choose what is saved and shared.', 'font-size:28px;line-height:36px;color:#6b7280')}
    ${box(440, 290, 940, 450, 'background:#fff;border:2px solid #e3e6ea;border-radius:18px')}
    ${rows.map(([h, s, y, lit, at], i) => `${txt(484, y, h, 'font-size:32px;font-weight:700;line-height:40px;color:#111827')}${txt(484, y + 44, s, 'font-size:26px;line-height:34px;color:#6b7280')}
      ${i < 2 ? tog(1250, y + 8, lit, at) + box(484, y + 118, 852, 2, 'background:#eef0f3') : `<div class="a" style="left:1214px;top:${y + 4}px;width:128px;height:56px;border:2px solid #d1d5db;border-radius:10px;font-size:26px;line-height:52px;text-align:center;color:#374151">Delete</div>`}`).join('')}
    <div class="a" style="left:1150px;top:776px;width:230px;height:72px;border-radius:12px;background:#1f2937;color:#fff;font-size:28px;font-weight:700;line-height:72px;text-align:center">Save changes</div></div>`;
  }

  // F42 꼬리표: «Settings=설정 @1300,70» (+ 끝에 b·t·l·r = 꼬리표를 둘 쪽, 기본 b=아래) 또는 ['Settings','설정',1300,70,'b']
  const parseTag = (s) => {
    if (Array.isArray(s)) return { src: String(s[0]), ko: String(s[1]), x: +s[2], y: +s[3], side: s[4] || 'b' };
    const m = String(s).match(/^(.*?)\s*=\s*(.*?)\s*@\s*(-?\d+)\s*,\s*(-?\d+)\s*([btlr])?\s*$/);
    return m ? { src: m[1], ko: m[2], x: +m[3], y: +m[4], side: m[5] || 'b' } : null;
  };
  // 꼬리표 자리: 원문 옆·아래 14px → 앞 꼬리표와 겹치면 옆으로 비킴(원문이 꼬리표 폭 안에 남는 만큼) → 그래도 겹치면 한 칸 더 아래(위)로
  function placeTag(t, w, h, placed) {
    const G = 14, vert = t.side === 'b' || t.side === 't';
    const hit = (L, T) => L < 24 || L + w > 1896 || T < 24 || T + h > 1056 || (L + w > 1800 && T < 70)
      || placed.some((p) => L < p.R + 12 && L + w > p.L - 12 && T < p.B + 10 && T + h > p.T - 10);
    for (let lv = 0; lv < 5; lv++) {
      const L0 = vert ? t.x - w / 2 : t.side === 'r' ? t.x + G : t.x - G - w;
      const T0 = t.side === 'b' ? t.y + G + lv * (h + 12) : t.side === 't' ? t.y - G - h - lv * (h + 12) : t.y - h / 2 + (lv % 2 ? 1 : -1) * Math.ceil(lv / 2) * (h + 12);
      const cands = [0];
      if (vert) { placed.forEach((p) => cands.push(p.R + 12 - L0, p.L - 12 - (L0 + w))); cands.push(24 - L0, 1896 - w - L0); }
      cands.sort((u, v) => Math.abs(u) - Math.abs(v));
      for (const dx of cands) {
        const L = L0 + dx;
        if (vert && (t.x < L + 18 || t.x > L + w - 18)) continue;
        if (!hit(L, T0)) { const r = { L, T: T0, R: L + w, B: T0 + h }; placed.push(r); return r; }
      }
    }
    const L = Math.max(24, Math.min(1896 - w, t.x - w / 2)), T = Math.max(24, Math.min(1056 - h, t.y + G)), r = { L, T, R: L + w, B: T + h };
    placed.push(r); return r;
  }

  Object.assign(F.FR, {
F42: { name: '화면 속 글자 자막 (영문 메뉴 옆 우리말 꼬리표)', len: 5,
  D: { tags: ['Upload=올리기 @900,70', 'Export=내보내기 @1100,70', 'Settings=설정 @1300,70', 'Save changes=변경 저장 @1150,812 l'],
    show_original: false, note_line: '설정 — 계정·언어를 바꾸는 곳', keyframes: [] },
  html: (d) => {
    const so = on(d.show_original), nl = String(d.note_line || ''), cut = nl.indexOf('—');
    const nKey = cut > 0 ? nl.slice(0, cut).trim() : '', nTxt = (cut > 0 ? nl.slice(cut + 1) : nl).trim();
    const tags = list(d.tags).map(parseTag).filter(Boolean).slice(0, 6);
    const kf = list(d.keyframes).map((s) => { const m = String(s).match(/^([\d.]+)\s*s?\s*:\s*(.*?)\s*@\s*(-?\d+)\s*,\s*(-?\d+)/); return m && { t: +m[1], src: m[2], x: +m[3], y: +m[4] }; }).filter(Boolean);
    const placed = [], ink60 = 'color-mix(in srgb,var(--ink) 60%,transparent)';
    let used = false;
    const body = tags.map((t, i) => {
      const note = !used && nKey && nKey === t.ko ? ((used = true), nTxt) : '';
      const w = Math.ceil(46 + Math.max(tw(t.ko, 32), so ? tw(t.src, 24) : 0, note ? tw(note, 24) : 0) * 1.04), h = 56 + (so ? 30 : 0) + (note ? 32 : 0);
      const r = placeTag(t, w, h, placed), s = t.side, t0 = 0.2 + i * 0.12;
      const ex = s === 'r' ? r.L : s === 'l' ? r.R : Math.max(r.L + 18, Math.min(r.R - 18, t.x));
      const ey = s === 'b' ? r.T : s === 't' ? r.B : Math.max(r.T + 16, Math.min(r.B - 16, t.y));
      const len = Math.ceil(Math.hypot(ex - t.x, ey - t.y)) + 2;
      const pos = s === 'l' ? `right:${1920 - r.R}px;top:${r.T}px` : s === 'r' ? `left:${r.L}px;top:${r.T}px`
        : s === 't' ? `left:${(r.L + r.R) / 2}px;bottom:${1080 - r.B}px;transform:translateX(-50%)` : `left:${(r.L + r.R) / 2}px;top:${r.T}px;transform:translateX(-50%)`;
      const fx = s === 'r' ? -8 : s === 'l' ? 8 : 0, fy = s === 'b' ? -8 : s === 't' ? 8 : 0;
      const k = kf.find((q) => q.src === t.src);
      return `<div class="a" style="left:0;top:0;width:1920px;height:1080px;${k ?`--mx:${k.x - t.x}px;--my:${k.y - t.y}px;${a(['f42mv', k.t, 0.3])}` : ''}">
      <svg class="a" style="left:0;top:0;overflow:visible" width="1920" height="1080">
        <circle cx="${t.x}" cy="${t.y}" r="4" style="fill:${ink60};${a(['fadeIn', t0, 0.12])}"/>
        <line x1="${t.x}" y1="${t.y}" x2="${ex}" y2="${ey}" style="stroke:${ink60};--len:${len};${a(['draw', t0, 0.18])}" stroke-width="2" stroke-dasharray="${len}" stroke-linecap="round"/></svg>
      <div class="a" style="${pos}"><div style="background:var(--paper);border-left:6px solid var(--acc);border-radius:10px;padding:8px 18px 8px 16px;white-space:nowrap;box-shadow:0 8px 22px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.06);--fx:${fx}px;--fy:${fy}px;${a(['f42in', t0, 0.2])}">
        ${so ? `<div style="font-size:24px;line-height:30px;font-weight:700;color:var(--sub);font-family:${SANS}">${esc(t.src)}</div>` : ''}
        <div style="font-size:32px;line-height:40px;font-weight:800;color:var(--ink)">${esc(t.ko)}</div>
        ${note ? `<div style="font-size:24px;line-height:32px;font-weight:700;color:var(--sub)">${esc(note)}</div>` : ''}</div></div></div>`;
    }).join('');
    // 뜻 한 줄이 어느 꼬리표에도 안 붙으면 왼쪽 아래(말자막 자리 위)에 따로
    const loose = nTxt && !used ? `<div class="a" style="left:48px;top:790px;max-width:1000px;background:var(--paper);border-left:6px solid var(--acc);border-radius:10px;padding:10px 22px;font-size:30px;font-weight:800;color:var(--ink);box-shadow:0 8px 22px rgba(0,0,0,.22);${a(['f42in', 0.3 + tags.length * 0.12, 0.25])}">${esc(nl)}</div>` : '';
    return (d.__noBg ? '' : appMock()) + body + loose;   // 예시 화면은 미리보기에서만(실제 제작 투명 층엔 꼬리표만)
  } },
F56: { name: '클릭 자국 (물결·순서 번호 → 동선 요약)', len: 5,
  D: { clicks: ['0.25s 1300,50 click', '0.6s 200,240 click', '0.95s 1296,355 click', '1.3s 1265,812 click'],
    show_cursor: false, labels: [], summary: true, legend: '① 설정 ② 개인정보 ③ 끄기 ④ 저장' },
  html: (d) => {
    // 클릭 목록: «1.2s 880,420 click» · double(두 번) · right(오른쪽 클릭) · «3.5s 300,800→900,500 drag»(끌어 놓기)
    const cl = list(d.clicks).map((s) => {
      if (Array.isArray(s)) return { t: +s[0], x: +s[1], y: +s[2], k: String(s[3] || 'click'), x2: s[4] != null ? +s[4] : null, y2: s[5] != null ? +s[5] : null };
      const m = String(s).match(/^([\d.]+)\s*s?\s+(-?\d+)\s*,\s*(-?\d+)(?:\s*(?:→|->)\s*(-?\d+)\s*,\s*(-?\d+))?\s*([a-z]+)?/i);
      return m && { t: +m[1], x: +m[2], y: +m[3], x2: m[4] != null ? +m[4] : null, y2: m[5] != null ? +m[5] : null, k: (m[6] || (m[4] != null ? 'drag' : 'click')).toLowerCase() };
    }).filter(Boolean).slice(0, 6);
    if (!cl.length) return d.__noBg ? '' : appMock();
    const labs = list(d.labels), legend = Array.isArray(d.legend) ? d.legend : String(d.legend || '').split(/[①-⑥]/).map((s) => s.trim()).filter(Boolean);
    const tg = cl.find((c) => c.x >= 1250 && c.x <= 1342 && c.y >= 330 && c.y <= 380);   // 예시 화면의 스위치를 누르면 녹화 속 스위치도 꺼짐
    // 번호 점 = 클릭 자리 오른쪽 위로 비켜(버튼 안 가림) · 위가 모자라면 오른쪽 아래
    const P = cl.map((c) => [Math.min(1864, c.x + 52), c.y - 52 >= 44 ? c.y - 52 : c.y + 52]);
    const ring = (x, y, t) => `<div class="a" style="left:${x - 70}px;top:${y - 70}px;width:140px;height:140px;border-radius:50%;border:6px solid var(--acc);box-shadow:0 0 0 2px rgba(255,255,255,.45);${a(['f56ring', t, 0.4, 'cubic-bezier(.2,.7,.3,1)'])}"></div>`;
    const chip = (x, y, s, t) => `<div class="a" style="left:${x}px;top:${y}px;background:var(--paper);color:var(--ink);font-size:26px;font-weight:800;line-height:34px;padding:2px 12px;border-radius:8px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.25);${a(['fadeIn', t, 0.2])}">${s}</div>`;
    let marks = '', drags = '';
    cl.forEach((c, i) => {
      const [px, py] = P[i], tp = c.t + 0.1;
      marks += ring(c.x, c.y, c.t);
      if (c.k === 'double') { marks += ring(c.x, c.y, c.t + 0.15); marks += chip(px + 34, py - 18, '×2', tp + 0.15); }
      if (c.k === 'right') marks += `<svg class="a" style="left:${px + 34}px;top:${py - 26}px;${a(['fadeIn', tp, 0.2])}" width="36" height="52" viewBox="0 0 36 52"><rect x="2" y="2" width="32" height="48" rx="16" style="fill:var(--paper);stroke:var(--ink)" stroke-width="3"/><path d="M18 2 V22 H34 V18 A16 16 0 0 0 18 2Z" style="fill:var(--acc)"/><path d="M2 22 H34" style="stroke:var(--ink)" stroke-width="3"/></svg>`;
      if (c.k === 'drag' && c.x2 != null) {
        const len = Math.ceil(Math.hypot(c.x2 - c.x, c.y2 - c.y)), ang = Math.atan2(c.y2 - c.y, c.x2 - c.x) * 180 / Math.PI;
        drags += `<svg class="a" style="left:0;top:0;overflow:visible" width="1920" height="1080"><defs><mask id="f56d${i}"><line x1="${c.x}" y1="${c.y}" x2="${c.x2}" y2="${c.y2}" stroke="#fff" stroke-width="40" stroke-dasharray="${len}" style="--len:${len};${a(['draw', c.t + 0.1, 0.5])}"/></mask></defs>
          <line x1="${c.x}" y1="${c.y}" x2="${c.x2}" y2="${c.y2}" style="stroke:var(--acc)" stroke-width="6" stroke-dasharray="14 12" stroke-linecap="round" mask="url(#f56d${i})"/></svg>
          <svg class="a" style="left:${c.x2 - 22}px;top:${c.y2 - 22}px;transform:rotate(${ang}deg);${a(['fadeIn', c.t + 0.55, 0.15])}" width="44" height="44"><path d="M8 6 L36 22 L8 38 Z" style="fill:var(--acc)"/></svg>`;
        marks += ring(c.x2, c.y2, c.t + 0.6);
      }
      marks += `<div class="a" style="left:${px - 28}px;top:${py - 28}px;width:56px;height:56px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:30px;font-weight:900;line-height:56px;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,.3),0 0 0 3px var(--card);${a(['popIn', tp, 0.3])}">${i + 1}</div>`;
      if (labs[i]) marks += chip(px + 34 + (c.k === 'double' || c.k === 'right' ? 56 : 0), py - 18, esc(labs[i]), tp + 0.1);
    });
    // 재현 커서(기본 끔 — 녹화 속 실제 커서와 겹쳐 보이지 않게): 클릭마다 한 번 이동(가속-감속) → 0.1초 눌림
    let cur = '';
    if (on(d.show_cursor)) {
      const x0 = Math.min(1800, cl[0].x + 180), y0 = Math.min(980, cl[0].y + 140);
      let inner = `<svg width="64" height="64" viewBox="0 0 32 32" style="display:block"><path d="M4 2 L4 26 L10 20 L14 29 L18 27 L14 18 L22 18 Z" style="fill:var(--paper);stroke:var(--navy)" stroke-width="2" stroke-linejoin="round"/></svg>`;
      cl.forEach((c) => { inner = `<div style="transform-origin:8px 4px;${a(['f56press', c.t, 0.2])}">${inner}</div>`; });
      const segs = []; let px = x0, py = y0;
      cl.forEach((c) => { segs.push([c.x - px, c.y - py, c.t - 0.55]); px = c.x; py = c.y; if (c.k === 'drag' && c.x2 != null) { segs.push([c.x2 - px, c.y2 - py, c.t + 0.1]); px = c.x2; py = c.y2; } });
      for (let i = segs.length - 1; i >= 0; i--) inner = `<div style="--mx:${segs[i][0]}px;--my:${segs[i][1]}px;${a(['f42mv', Math.max(0, segs[i][2]), 0.5, 'cubic-bezier(.45,0,.25,1)'])}">${inner}</div>`;
      cur = `<div class="a" style="left:${x0 - 8}px;top:${y0 - 4}px;${a(['fadeIn', 0, 0.2])}">${inner}</div>`;
    }
    // 끝에 동선 요약: 화면 30% 어둡게 → 번호 사이 점선이 ①→②→③ 순서로 → 오른쪽 범례
    let sum = '';
    if (d.summary !== false && d.summary !== 'false' && cl.length > 1) {
      const tS = Math.max(...cl.map((c) => c.t + (c.k === 'drag' ? 0.6 : c.k === 'double' ? 0.15 : 0))) + 0.5, seg = 0.6 / (cl.length - 1);
      const lines = P.slice(1).map(([x2, y2], i) => { const [x1, y1] = P[i], len = Math.ceil(Math.hypot(x2 - x1, y2 - y1)) + 2;
        return `<mask id="f56s${i}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="30" stroke-dasharray="${len}" style="--len:${len};${a(['draw', tS + 0.3 + i * seg, seg, 'linear'])}"/></mask>
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:var(--paper)" stroke-width="4" stroke-dasharray="12 10" stroke-linecap="round" mask="url(#f56s${i})"/>`; }).join('');
      sum = `<div class="a" style="inset:0;background:rgba(0,0,0,.3);${a(['fadeIn', tS, 0.3])}"></div>
      <svg class="a" style="left:0;top:0;overflow:visible" width="1920" height="1080">${lines}</svg>
      ${legend.length ? `<div class="a" style="left:1440px;top:110px;width:384px;background:color-mix(in srgb,var(--navy) 92%,transparent);color:var(--panel-ink);border-radius:20px;padding:26px 30px 30px;box-shadow:0 18px 40px rgba(0,0,0,.35);${a(['rightIn', tS + 0.8, 0.35])}">
        <div style="font-size:26px;font-weight:800;color:var(--panel-sub)">누른 순서</div>
        ${legend.slice(0, 6).map((s, j) => `<div style="display:flex;align-items:center;gap:18px;margin-top:18px;${a(['fadeIn', tS + 0.9 + j * 0.12, 0.25])}"><span style="flex:none;width:46px;height:46px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:26px;font-weight:900;line-height:46px;text-align:center">${j + 1}</span><span style="font-size:32px;font-weight:800;line-height:1.25">${esc(s)}</span></div>`).join('')}</div>` : ''}`;
      // 번호 점은 어두운 막 위로 다시(요약에서도 또렷하게)
      sum += P.map(([px, py], i) => `<div class="a" style="left:${px - 28}px;top:${py - 28}px;width:56px;height:56px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:30px;font-weight:900;line-height:56px;text-align:center;box-shadow:0 0 0 3px var(--card);${a(['fadeIn', tS, 0.3])}">${i + 1}</div>`).join('');
    }
    return (d.__noBg ? '' : appMock(tg ? tg.t + 0.05 : null)) + drags + marks + cur + sum;   // 예시 화면은 미리보기에서만
  } },
F43: { name: '따라 하기 띠 (누를 순서 › / 그대로 칠 글자)', len: 5, overlay: true,
  D: { mode: 'path', path: '설정 › 개인정보 › 대화 기록 › 끄기', click_times: [1.6, 2.1, 2.6],
    text: 'ls -l ~/Downloads', symbol_notes: '~ 물결 / - 하이픈 / 띄어쓰기 2곳', placeholder: '<파일 이름>', dest: '설명란 첫 줄', as_of: '2026.10 기준' },
  html: (d) => {
    // 띠 = 얼굴(턱 y≈600) 아래 · 말자막(y≈880~) 위 — 704~840
    const type = d.mode === 'type', TOP = 704, H = 136, HEAD = type ? '그대로 입력' : '누르는 순서', X0 = 28 + Math.ceil(tw(HEAD, 26)) + 32 + 34;
    const head = `<div style="position:absolute;left:28px;top:${(H - 50) / 2}px;background:var(--acc);color:var(--acc-ink);font-size:26px;font-weight:900;line-height:34px;padding:8px 16px;border-radius:10px;white-space:nowrap">${esc(HEAD)}</div>`;
    let inner = '';
    if (!type) {
      // ① 경로: 칩 0.18초 간격 → 첫 칩 테두리 → 클릭 시각마다 ✓ + 다음 칩으로 테두리 이동(1회씩)
      const items = list(d.path, /\s*(?:›|>)\s*/).slice(0, 5).map((s) => { const k = s.indexOf('='); return k > 0 ? { t: s.slice(0, k).trim(), ko: s.slice(k + 1).trim() } : { t: s, ko: '' }; });
      const ct = nums(d.click_times), tp = (i) => 0.35 + i * 0.18, t1 = tp(items.length - 1) + 0.32;
      inner = `<div style="position:absolute;left:${X0}px;top:0;height:${H}px;display:flex;align-items:center;gap:14px">${items.map((it, i) => {
        const tc = i === 0 ? t1 : ct[i - 1], td = tc != null ? ct[i] : null;
        const ring = tc != null ? `<i style="position:absolute;inset:-8px;${a(['fadeIn', tc, 0.25])}"><i style="position:absolute;inset:0;border-radius:18px;border:4px solid var(--acc);${td != null ? a(['f43off', td, 0.2]) : ''}"></i></i>` : '';
        const tick = td != null ? `<b style="position:absolute;right:-14px;top:-16px;width:36px;height:36px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:24px;line-height:36px;text-align:center;font-weight:900;box-shadow:0 0 0 3px var(--paper);${a(['tick', td, 0.25])}">✓</b>` : '';
        const chip = `<div style="position:relative;height:64px;padding:0 24px;border-radius:12px;background:var(--paper);color:var(--ink);font-size:34px;font-weight:800;line-height:64px;white-space:nowrap;box-shadow:0 4px 0 rgba(0,0,0,.3)">${esc(it.t)}${ring}${tick}</div>`;
        const up = (h) => (tc != null ? `<div style="${a(['f43up', tc, 0.25])}">${td != null ? `<div style="${a(['f43dn', td, 0.25])}">${h}</div>` : h}</div>` : h);
        return `${i ? `<span style="font-size:40px;font-weight:900;color:color-mix(in srgb,var(--panel-ink) 60%,transparent);${a(['popIn', tp(i), 0.3])}">›</span>` : ''}
          <div style="${a(['popIn', tp(i), 0.3])}"><div style="display:flex;flex-direction:column;align-items:center;${td != null ? a(['f43dim', td, 0.25]) : ''}">${up(chip)}
          ${it.ko ? `<div style="font-size:24px;font-weight:700;line-height:30px;margin-top:6px;color:var(--panel-sub)">${esc(it.ko)}</div>` : ''}</div></div>`;
      }).join('')}</div>
      ${d.as_of ? `<div style="position:absolute;right:30px;bottom:14px;font-size:22px;font-weight:700;color:var(--panel-sub);${a(['fadeIn', t1, 0.3])}">${esc(d.as_of)}</div>` : ''}`;
    } else {
      // ② 입력: 고정폭 글자가 한 자씩 → 헷갈리는 기호 이름표 0.1초 간격 → 복사 단추 1회 눌림 «복사됨 ✓»
      const text = String(d.text || ''), ph = String(d.placeholder || ''), CW = 27;
      const toks = []; for (let k = 0; k < text.length;) { if (ph && text.startsWith(ph, k)) { toks.push({ ph: true, s: ph }); k += ph.length; } else { toks.push({ s: text[k] }); k++; } }
      const n = toks.length, step = Math.min(0.06, 1.0 / Math.max(1, n));
      let x = 0; const at = toks.map((o) => { const x0 = x; x += o.ph ? Math.ceil(tw(o.s, 38)) + 28 : CW; return x0; });
      const chars = toks.map((o, k) => `<span style="position:absolute;left:${at[k]}px;top:0;${a(['fadeIn', 0.3 + k * step, 0.04, 'linear'])}">${o.ph
        ? `<span style="display:inline-block;height:52px;margin-top:2px;padding:0 12px;border:3px dashed var(--acc);border-radius:8px;font-family:var(--ff,P),sans-serif;font-style:italic;font-size:38px;line-height:46px;color:var(--paper)">${esc(o.s)}</span>`
        : o.s === ' ' ? `<span style="display:inline-block;width:${CW}px;text-align:center;color:color-mix(in srgb,var(--paper) 35%,transparent)">·</span>` : `<span style="display:inline-block;width:${CW}px;text-align:center">${esc(o.s)}</span>`}</span>`).join('');
      const notes = list(d.symbol_notes).map((s) => { const m = s.match(/^(\S)\s+(.+)$/); return m ? { c: m[1], n: m[2] } : { c: '', n: s }; });
      let lab = '', j = 0;
      notes.forEach((o) => { const k = o.c ? toks.findIndex((q) => !q.ph && q.s === o.c) : -1; if (o.c && k < 0) return; const t = 1.3 + j++ * 0.1;
        lab += k >= 0 ? `<i style="position:absolute;left:${at[k] + 3}px;top:58px;width:${CW - 6}px;height:4px;background:var(--acc);${a(['growX', t, 0.15])}"></i><span style="position:absolute;left:${at[k] + CW / 2}px;top:66px;transform:translateX(-50%);font-size:24px;font-weight:700;line-height:30px;white-space:nowrap;color:var(--panel-ink);${a(['fadeIn', t, 0.2])}">${esc(o.n)}</span>`
          : `<span style="position:absolute;left:${x + 24}px;top:66px;font-size:24px;font-weight:700;line-height:30px;white-space:nowrap;color:var(--panel-sub);${a(['fadeIn', t, 0.2])}">· ${esc(o.n)}</span>`; });
      inner = `<div style="position:absolute;left:${X0}px;top:16px;height:100px;font-family:${MONO};font-size:44px;font-weight:700;line-height:56px;color:var(--paper);white-space:nowrap">${chars}${lab}</div>
      <div style="position:absolute;right:28px;top:0;height:${H}px;display:flex;align-items:center;gap:16px">
        <span style="font-size:26px;font-weight:900;color:var(--acc);${a(['fadeIn', 2.0, 0.25])}">복사됨 ✓</span>
        <div style="width:64px;height:64px;border-radius:14px;background:var(--paper);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 rgba(0,0,0,.3);${a(['f56press', 1.8, 0.3])}">
          <svg width="34" height="34" viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2.5" style="fill:none;stroke:var(--ink)" stroke-width="2.2"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8" style="fill:none;stroke:var(--ink)" stroke-width="2.2"/></svg></div>
        ${d.dest ? `<span style="font-size:24px;font-weight:800;line-height:30px;padding:6px 14px;border-radius:999px;border:2px solid color-mix(in srgb,var(--panel-ink) 45%,transparent);color:var(--panel-ink);white-space:nowrap;${a(['fadeIn', 2.0, 0.25])}">받는 곳: ${esc(d.dest)}</span>` : ''}</div>`;
    }
    return `<div class="a" style="left:120px;top:${TOP}px;width:1680px;height:${H}px;border-radius:28px;background:color-mix(in srgb,var(--navy) 90%,transparent);box-shadow:0 14px 34px rgba(0,0,0,.3);${a(['upIn', 0, 0.3])}">${head}${inner}</div>`;
  } },
F44: { name: '미션 카드 (실습 지령서)', len: 5, overlay: true,
  D: { no: 'MISSION 2', type: 'solo', title: '회의록 10줄을 3줄로 줄이기', conditions: ['제한 시간: 5분', '준비물: 연습용 회의록 파일', '완성 기준: 3줄·숫자 포함'], time_badge: '5:00', go: '시작!' },
  // 배경 = 원본 장면 흐림(+ 판색 50% 막은 html 에서)
  bgStyle: () => a(['f44blur', 0, 0.45]),
  html: (d) => {
    const TY = { solo: '혼자 해 보기', pair: '짝꿍과 함께', option: '골라서 하기' }, conds = list(d.conditions).slice(0, 3);
    // 봉투(900×560) 조각마다 같은 움직임: 0~0.4 올라옴 → 1.05~1.45 아래로 사라짐(카드가 먼저 위로 빠져나온 뒤) (뒤판 · 덮개 · 앞주머니 사이에 카드가 끼도록 따로 그림)
    const env = (h) => `<div class="a" style="left:510px;top:300px;width:900px;height:560px;${a(['f44rise', 0, 0.4])}"><div style="position:absolute;inset:0;${a(['f44fall', 1.05, 0.4, 'cubic-bezier(.5,0,.75,0)'])}">${h}</div></div>`;
    const back = env(`<div style="position:absolute;inset:0;border-radius:18px;background:var(--paper-deep);box-shadow:0 30px 60px rgba(0,0,0,.4)"></div>`);
    const flap = env(`<div style="position:absolute;left:0;top:0;width:900px;height:330px;transform-origin:50% 0;${a(['f44flap', 0.4, 0.4, 'cubic-bezier(.45,0,.3,1)'])}">
      <svg width="900" height="330" style="display:block"><path d="M0 18 Q0 0 18 0 L882 0 Q900 0 900 18 L450 320 Z" style="fill:color-mix(in srgb,var(--paper-deep) 86%,var(--ink))"/>
      <circle cx="450" cy="258" r="34" style="fill:var(--acc);${a(['f43off', 0.4, 0.12])}"/></svg></div>`);
    const pocket = env(`<svg style="position:absolute;left:0;top:0" width="900" height="560"><path d="M0 150 L450 360 L900 150 L900 542 Q900 560 882 560 L18 560 Q0 560 0 542 Z" style="fill:var(--paper)"/>
      <path d="M0 150 L450 360 L900 150" style="fill:none;stroke:color-mix(in srgb,var(--ink) 16%,transparent)" stroke-width="3"/></svg>`);
    const watch = `<svg width="30" height="30" viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" style="fill:none;stroke:var(--panel-ink)" stroke-width="2.4"/><path d="M12 13.5V9.5M9.5 2.5h5M18.5 6.5l1.5-1.5" style="fill:none;stroke:var(--panel-ink)" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    const card = `<div class="a card" style="left:460px;top:200px;width:1000px;height:640px;overflow:hidden;${a(['f44card', 0.8, 0.6, 'linear'])}">
      <div style="height:90px;background:var(--acc);color:var(--acc-ink);display:flex;align-items:center;gap:22px;padding:0 34px 0 44px">
        <span style="font-size:40px;font-weight:900;letter-spacing:1px">${esc(d.no)}</span>
        ${d.type ? `<span style="background:var(--navy);color:var(--panel-ink);font-size:26px;font-weight:800;line-height:34px;padding:4px 16px;border-radius:999px">${esc(TY[d.type] || d.type)}</span>` : ''}
        ${d.time_badge ? `<span style="margin-left:auto;display:flex;align-items:center;gap:10px;background:var(--navy);color:var(--panel-ink);font-size:34px;font-weight:900;line-height:44px;padding:4px 20px 4px 14px;border-radius:999px">${watch}${esc(d.time_badge)}</span>` : ''}</div>
      <div style="padding:34px 50px 0">
        <div style="font-size:64px;font-weight:900;line-height:1.2;letter-spacing:-1.5px;max-height:154px;overflow:hidden;${a(['upIn', 1.4, 0.4])}">${esc(d.title)}</div>
        <div style="height:6px;width:110px;background:var(--acc);margin:22px 0 8px;transform-origin:left;${a(['growX', 1.5, 0.3])}"></div>
        ${conds.map((c, i) => { const k = c.indexOf(':'), lab = k > 0 ? c.slice(0, k).trim() : '', val = k > 0 ? c.slice(k + 1).trim() : c;
          return `<div style="display:flex;gap:18px;align-items:baseline;margin-top:16px;font-size:34px;line-height:1.3;font-weight:800;${a(['upIn', 1.55 + i * 0.15, 0.4])}">
            ${lab ? `<span style="flex:none;min-width:168px;color:var(--sub)">${esc(lab)}</span>` : `<span style="flex:none;color:var(--acc)">●</span>`}<span>${esc(val)}</span></div>`; }).join('')}</div>
      ${d.go ? `<div style="position:absolute;left:50px;bottom:40px;${a(['popIn', 2.4, 0.35])}"><span class="chip" style="font-size:40px;line-height:52px;padding:6px 40px">${esc(d.go)}</span></div>` : ''}</div>`;
    return `<div class="a" style="inset:0;background:color-mix(in srgb,var(--navy) 50%,transparent);${a(['fadeIn', 0, 0.4])}"></div>${back}${flap}${card}${pocket}`;
  } },
F45: { name: '점수·횟수 배지 (N번째 시도 / 두 편 대결 / 조별 순위)', len: 4, overlay: true,
  D: { mode: 'count', label: '다시 요청', count: 3, unit: '회째', max_ticks: 5, sides: '사람 손=12:40 / AI=0:40', change_times: [1.1, 1.9], final_text: '3번 만에 성공', corner: 'tr' },
  html: (d) => {
    // 자리 = 오른쪽 위 끝(x1824·y40) — 왼쪽 위는 채널 버그 자리. 구간 내내 머물고 숫자가 바뀔 때만 1회 움직임
    const ct = nums(d.change_times), mode = d.mode || 'count', pos = d.corner === 'tl' ? 'left:96px' : 'right:96px';
    const PANB = 'background:color-mix(in srgb,var(--navy) 90%,transparent);color:var(--panel-ink);box-shadow:0 10px 26px rgba(0,0,0,.3)';
    const wrap = (h) => `<div class="a" style="${pos};top:${d.corner === 'tl' ? 120 : 40}px;${a([d.corner === 'tl' ? 'leftIn' : 'rightIn', 0, 0.3])}">${h}</div>`;
    const sides = list(d.sides).map((s) => { const k = s.indexOf('='); return { n: k > 0 ? s.slice(0, k).trim() : s, v: k > 0 ? s.slice(k + 1).trim() : '' }; });
    const isTime = sides.length && sides.every((s) => /^\d+:\d{2}$/.test(s.v));
    const val = (v) => (isTime ? v.split(':').reduce((m, x) => m * 60 + +x, 0) : parseFloat(v) || 0);
    if (mode === 'versus' && sides.length >= 2) {
      // ② 두 편 대결: 앞선 쪽 숫자 아래 강조 밑줄(모양) → 결과 0.4초: 이긴 칸 채움 + 왕관 + «승», 진 칸 50%
      const [s0, s1] = sides, w = isTime ? (val(s0.v) <= val(s1.v) ? 0 : 1) : (val(s0.v) >= val(s1.v) ? 0 : 1), tR = ct.length ? ct[ct.length - 1] : 1.2;
      const cell = (s, i) => { const won = i === w, al = i ? 'right' : 'left';
        const body = (ink, ul, chip) => `<div style="font-size:26px;font-weight:800;line-height:32px;color:${ink}">${chip && i ? chip : ''}${esc(s.n)}${chip && !i ? chip : ''}</div><div style="font-family:${MONO};font-size:50px;font-weight:800;line-height:56px;color:${ink}"><span style="${won ? `border-bottom:5px solid ${ul};` : ''}">${esc(s.v)}</span></div>`;
        const win = `<span style="display:inline-block;margin:0 10px;background:var(--card);color:var(--ink);font-size:24px;font-weight:900;line-height:30px;padding:0 10px;border-radius:999px;vertical-align:1px;${a(['popIn', tR + 0.2, 0.3])}">승</span>`;
        return `<div style="position:relative;flex:1;padding:6px 26px;text-align:${al};${won ? '' : a(['f45lose', tR, 0.4])}">${body('var(--panel-ink)', 'var(--acc)', '')}
          ${won ? `<div style="position:absolute;inset:0;padding:6px 26px;border-radius:${i ? '0 18px 18px 0' : '18px 0 0 18px'};background:var(--acc);${a(['fadeIn', tR, 0.3])}">${body('var(--acc-ink)', 'var(--acc-ink)', win)}</div>
          <svg style="position:absolute;${al}:${i ? 150 : 150}px;top:-22px;${a(['popIn', tR + 0.15, 0.35])}" width="48" height="34" viewBox="0 0 56 40"><path d="M4 36 L8 10 L19 22 L28 4 L37 22 L48 10 L52 36 Z" style="fill:var(--acc);stroke:var(--navy)" stroke-width="3" stroke-linejoin="round"/></svg>` : ''}</div>`; };
      return wrap(`<div style="position:relative;display:flex;width:600px;height:100px;border-radius:18px;${PANB}">${cell(s0, 0)}${cell(s1, 1)}
        <div style="position:absolute;left:262px;top:12px;width:76px;height:76px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:30px;font-weight:900;line-height:76px;text-align:center;box-shadow:0 0 0 5px var(--navy)">VS</div></div>
        ${d.label ? `<div style="margin-top:10px;text-align:right;font-size:24px;font-weight:700;color:var(--panel-ink);text-shadow:0 2px 6px rgba(0,0,0,.6)">${esc(d.label)}</div>` : ''}`);
    }
    if (mode === 'teams' && sides.length) {
      // ③ 조별 순위(조 단위만): 오른쪽 세로 순위표 360 × 72·팀 수
      const rows = sides.slice(0, 6).map((s) => ({ ...s, x: val(s.v) })).sort((p, q) => (isTime ? p.x - q.x : q.x - p.x));
      return wrap(`<div style="width:360px;border-radius:18px;overflow:hidden;${PANB}">
        <div style="padding:12px 22px;font-size:28px;font-weight:800;line-height:36px;border-bottom:2px solid color-mix(in srgb,var(--panel-ink) 15%,transparent)">${esc(d.label)}</div>
        ${rows.map((r, i) => `<div style="display:flex;align-items:center;gap:16px;height:72px;padding:0 22px;${i ? '' : 'background:color-mix(in srgb,var(--acc) 22%,transparent);'}${a(['leftIn', 0.3 + i * 0.1, 0.3])}">
          <span style="flex:none;width:40px;height:40px;border-radius:50%;background:${i ? 'color-mix(in srgb,var(--panel-ink) 20%,transparent)' : 'var(--acc)'};color:${i ? 'var(--panel-ink)' : 'var(--acc-ink)'};font-size:24px;font-weight:900;line-height:40px;text-align:center">${i + 1}</span>
          <span style="flex:1;font-size:30px;font-weight:800">${esc(r.n)}</span><span style="font-family:${MONO};font-size:34px;font-weight:800;${i ? '' : 'color:var(--acc)'}">${esc(r.v)}</span></div>`).join('')}</div>`);
    }
    // ① 혼자 세기: «+1» 튐 → 숫자가 위로 굴러 바뀜 → 칸 하나 채움 → 끝 «N번 만에 성공»
    const n = Math.max(1, Math.round(+d.count) || 1), k = Math.min(ct.length, n - 1), n0 = n - k, M = Math.min(10, Math.max(n, +d.max_ticks || 5)), LH = 72;
    let roll = Array.from({ length: k + 1 }, (_, j) => `<div style="height:${LH}px;${j < k ? a(['f43off', ct[j] + 0.28, 0.04]) : ''}">${n0 + j}</div>`).join('');   // 굴러 나간 숫자는 바로 투명(잘림 창 밖에 남지 않게)
    for (let j = k - 1; j >= 0; j--) roll = `<div style="--mx:0px;--my:-${LH}px;${a(['f42mv', ct[j], 0.3, 'cubic-bezier(.3,.7,.2,1)'])}">${roll}</div>`;
    const ticks = Array.from({ length: M }, (_, i) => `<i style="position:relative;display:block;width:26px;height:12px;border-radius:6px;overflow:hidden;background:color-mix(in srgb,var(--line) 32%,transparent)">${i < n0 ? '<b style="position:absolute;inset:0;background:var(--acc)"></b>'
      : i < n ? `<b style="position:absolute;inset:0;background:var(--acc);transform-origin:left;${a(['growX', ct[i - n0] + 0.1, 0.25])}"></b>` : ''}</i>`).join('');
    const tF = (k ? ct[k - 1] : 0.3) + 0.55;
    return wrap(`<div style="position:relative;display:flex;align-items:center;gap:22px;padding:12px 24px 12px 26px;border-radius:18px;${PANB}">
      <div><div style="font-size:28px;font-weight:800;line-height:36px;white-space:nowrap">${esc(d.label)}</div><div style="display:flex;gap:8px;margin-top:10px">${ticks}</div></div>
      <div style="display:flex;align-items:baseline;gap:6px"><div style="height:${LH}px;overflow:hidden;min-width:44px;text-align:center;font-size:64px;font-weight:900;line-height:${LH}px;color:var(--acc)">${roll}</div><span style="font-size:28px;font-weight:800;white-space:nowrap">${esc(d.unit)}</span></div>
      ${ct.slice(0, k).map((t) => `<span style="position:absolute;right:72px;top:-20px;background:var(--acc);color:var(--acc-ink);font-size:26px;font-weight:900;line-height:34px;padding:0 12px;border-radius:999px;${a(['f45plus', t, 0.6, 'linear'])}">+1</span>`).join('')}
      ${d.final_text ? `<i style="position:absolute;inset:-5px;border-radius:22px;border:4px solid var(--acc);${a(['fadeIn', tF, 0.3])}"></i>` : ''}</div>
      ${d.final_text ? `<div style="display:flex;justify-content:flex-end;margin-top:14px;${a(['popIn', tF, 0.35])}"><span style="background:var(--acc);color:var(--acc-ink);font-size:30px;font-weight:900;line-height:40px;padding:4px 20px;border-radius:999px;white-space:nowrap;box-shadow:0 6px 16px rgba(0,0,0,.3)">✓ ${esc(d.final_text)}</span></div>` : ''}`);
  } },
F48: { name: '프롬프트·명령어 해부도 (조각별 이름표)', len: 5,
  D: { kind: 'prompt', headline: '이 문장은 4조각',
    parts: ['당신은 ○○센터 교육 담당자입니다.=역할', '행사 안내 메일을 써 주세요.=할 일', '받는 분은 어르신 20명입니다.=맥락', '5줄 이내 존댓말로.=형식'],
    notes: '누구로서 / 무엇을 / 누구에게 / 어떤 모양으로', conclusion: '‘형식’이 빠지면 답이 길어져요' },
  html: (d) => {
    // 문장은 그대로, 조각마다 띠(왼→오) → 꺾쇠 괄호선 → 번호 이름 칩 — 조각이 줄 사이에서 끊기지 않게 줄을 미리 나눔(폭 어림)
    const cmd = d.kind === 'command', MAXW = 1480, GAP = 16;
    const parts = list(d.parts).slice(0, 5).map((s) => { const k = s.lastIndexOf('='); return k > 0 ? { t: s.slice(0, k).trim(), n: s.slice(k + 1).trim() } : { t: s, n: '' }; });
    const notes = list(d.notes);
    // 글자 크기: 두 줄 안에 들어가는 가장 큰 크기(프롬프트 50→46→42 · 명령어 고정폭 44→40→36)
    const pack = (fs) => { const rows = []; let row = [], w = 0;
      parts.forEach((p, i) => { const x = (cmd ? p.t.length * fs * 0.61 : tw(p.t, fs) * 0.92) + 20; if (row.length && w + GAP + x > MAXW) { rows.push(row); row = []; w = 0; } row.push(i); w += (row.length > 1 ? GAP : 0) + x; });
      if (row.length) rows.push(row); return rows; };
    const sizes = cmd ? [44, 40, 36] : [50, 46, 42];
    let FS = sizes[2], rows = pack(FS);
    for (const fs of sizes) { const r = pack(fs); if (r.length <= 2) { FS = fs; rows = r; break; } }
    const BAND = ['color-mix(in srgb,var(--acc) 32%,var(--card))', 'color-mix(in srgb,var(--panel-mid) 24%,var(--card))', 'color-mix(in srgb,var(--acc) 15%,var(--card))', 'color-mix(in srgb,var(--panel-mid) 12%,var(--card))'];
    const ink60 = 'color-mix(in srgb,var(--ink) 60%,transparent)', LH = FS + 16;
    const rowH = LH + 4 + 36 + 48 + (notes.length ? 36 : 0), panelH = 80 + rows.length * rowH + (rows.length - 1) * 22;
    const H = 52 + 40 + panelH + (d.conclusion ? 40 + 58 : 0), top = Math.max(60, Math.round(Math.min((1080 - H) / 2, 870 - H))), PT = top + 92, tEnd = 0.6 + parts.length * 0.4;
    const col = (i) => { const p = parts[i], tb = 0.6 + i * 0.4, bg = BAND[i % 4];
      return `<div style="display:inline-flex;flex-direction:column;align-items:stretch">
        <div style="position:relative;padding:2px 10px;border-radius:10px;font-size:${FS}px;line-height:${LH}px;font-weight:800;white-space:nowrap;${cmd ? `font-family:${MONO};` : ''}">
          <i style="position:absolute;inset:0;border-radius:10px;background:${bg};transform-origin:left;${a(['growX', tb, 0.25])}"></i><span style="position:relative">${esc(p.t)}</span></div>
        <div style="position:relative;height:30px;margin:6px 8px 0">
          <i style="position:absolute;left:0;right:0;top:0;height:14px;border:4px solid ${ink60};border-top:none;border-radius:0 0 10px 10px;${a(['growX', tb + 0.15, 0.2])}"></i>
          <i style="position:absolute;left:50%;top:12px;width:4px;height:18px;margin-left:-2px;background:${ink60};transform-origin:top;${a(['growY', tb + 0.25, 0.1])}"></i></div>
        <div style="align-self:center;margin-top:4px;${a(['popIn', tb + 0.25, 0.3])}"><span style="display:inline-block;background:${bg};color:var(--ink);font-size:30px;font-weight:900;line-height:40px;padding:2px 18px;border-radius:999px;border:2px solid color-mix(in srgb,var(--ink) 14%,transparent);white-space:nowrap">${CIR[i]} ${esc(p.n)}</span></div>
        ${notes[i] ? `<div style="align-self:center;margin-top:6px;font-size:24px;font-weight:700;line-height:30px;color:var(--sub);white-space:nowrap;${a(['fadeIn', tb + 0.3, 0.25])}">${esc(notes[i])}</div>` : ''}</div>`; };
    return `<div class="a" style="inset:0;background:var(--paper)"></div>
    <div class="a" style="left:160px;top:${top}px;display:flex;align-items:center;gap:18px;${a(['leftIn', 0.05, 0.4])}"><span class="chip" style="font-size:26px">${cmd ? '명령어' : '프롬프트'}</span><span style="font-size:40px;font-weight:900">${esc(d.headline)}</span></div>
    <div class="a card" style="left:160px;top:${PT}px;width:1600px;padding:40px 60px;border-radius:20px;box-shadow:0 14px 30px rgba(0,0,0,.08);${a(['fadeIn', 0, 0.4])}">
      <div style="${a(['fadeIn', 0.4, 0.2])}">${rows.map((r, j) => `<div style="display:flex;gap:${GAP}px;align-items:flex-start;${j ? 'margin-top:22px' : ''}">${r.map(col).join('')}</div>`).join('')}</div></div>
    ${d.conclusion ? `<div class="a" style="left:160px;top:${PT + panelH + 40}px;width:1600px;font-size:44px;font-weight:900;line-height:58px;${a(['upIn', tEnd + 0.1, 0.4])}">→ <span style="background:linear-gradient(transparent 72%,color-mix(in srgb,var(--acc) 75%,transparent) 72%) no-repeat;background-size:0% 100%;${a(['hl', tEnd + 0.35, 0.4])}">${esc(d.conclusion)}</span></div>` : ''}`;
  } },
F49: { name: '오류 메시지 통역 카드', len: 5, overlay: true,
  D: { error_text: 'Error: Permission denied\nopen ./report.txt', key_line: 1, plain: '이 폴더를 고칠 권한이 없어요', todo: '① 문서 폴더에 저장하기 / ② 관리자에게 권한 요청', severity: 'fix', side: 'right' },
  html: (d) => {
    // 얼굴 반대편 판(오른쪽 기본 x1080~1824 — 얼굴 x≈660~1060 피함) · 원문 → 쉬운 뜻 → 할 일 → 심각도 도장
    const left = d.side === 'left', X = left ? 56 : 1080, W = left ? 600 : 744;   // 왼쪽 판은 얼굴(x≈660~) 앞에서 멈추게 폭 600
    const lines = String(d.error_text || '').split(/\n|\\n/).slice(0, 4), kl = (Math.round(+d.key_line) || 1) - 1;
    const todo = list(d.todo).slice(0, 2).map((s) => s.replace(/^[①②③]\s*/, ''));
    const SV = { ok: ['○', '무시해도 돼요', 'var(--sub)', '#fff'], fix: ['!', '꼭 고쳐요', 'var(--acc)', 'var(--acc-ink)'], stop: ['✕', '멈추고 문의', 'var(--no)', '#fff'] }[d.severity] || null;
    return `<div class="a" style="left:${X}px;top:90px;width:${W}px;padding:28px 30px 30px;border-radius:22px;background:color-mix(in srgb,var(--navy) 90%,transparent);color:var(--panel-ink);box-shadow:0 22px 50px rgba(0,0,0,.4);${a([left ? 'leftIn' : 'rightIn', 0, 0.35])}">
      <div style="${a(['f49shake', 0.35, 0.3, 'linear'])}"><div style="background:var(--card);color:var(--ink);border-radius:14px;padding:18px 22px 20px;display:flex;gap:20px;align-items:flex-start">
        <svg width="56" height="56" viewBox="0 0 24 24" style="flex:none"><path d="M12 2.5 L22.5 21 H1.5 Z" style="fill:var(--acc)" stroke-linejoin="round"/><path d="M12 9v5.5" style="stroke:var(--acc-ink)" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.4" style="fill:var(--acc-ink)"/></svg>
        <div style="flex:1;min-width:0"><span style="display:inline-block;background:var(--paper-deep);color:var(--ink2);font-size:24px;font-weight:800;line-height:30px;padding:2px 12px;border-radius:8px">화면에 뜬 말</span>
          <div style="margin-top:10px;font-family:${MONO};font-size:30px;font-weight:700;line-height:42px;white-space:pre-wrap;word-break:normal;overflow-wrap:anywhere">${lines.map((l, i) => i === kl
            ? `<span style="background:linear-gradient(var(--acc),var(--acc)) no-repeat 0 96%;background-size:0% 5px;-webkit-box-decoration-break:clone;box-decoration-break:clone;${a(['strike', 0.4, 0.4])}">${esc(l)}</span>` : `<span style="color:var(--sub)">${esc(l)}</span>`).join('\n')}</div></div></div></div>
      <div style="text-align:center;font-size:40px;font-weight:900;line-height:48px;${a(['fadeIn', 0.9, 0.2])}">↓</div>
      <div style="background:var(--paper);color:var(--ink);border-radius:14px;padding:16px 22px 20px;${a(['upIn', 0.95, 0.35])}">
        <span style="display:inline-block;background:var(--acc);color:var(--acc-ink);font-size:24px;font-weight:900;line-height:30px;padding:2px 12px;border-radius:8px">쉬운 뜻</span>
        <div style="margin-top:10px;font-size:38px;font-weight:800;line-height:1.3">${esc(d.plain)}</div></div>
      ${todo.length ? `<div style="margin-top:20px"><div style="font-size:26px;font-weight:800;line-height:32px;color:var(--panel-sub);${a(['fadeIn', 1.35, 0.25])}">할 일</div>
        ${todo.map((t, i) => `<div style="display:flex;gap:12px;margin-top:8px;font-size:32px;font-weight:800;line-height:1.3;${a(['upIn', 1.4 + i * 0.2, 0.35])}"><span style="flex:none;width:38px;height:38px;margin-top:2px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:24px;font-weight:900;line-height:38px;text-align:center">${i + 1}</span><span>${esc(t)}</span></div>`).join('')}</div>` : ''}
      ${SV ? `<div style="display:flex;justify-content:flex-end;margin-top:14px"><span style="display:inline-block;background:${SV[2]};color:${SV[3]};font-size:32px;font-weight:900;line-height:42px;padding:6px 22px;border-radius:12px;box-shadow:0 0 0 4px color-mix(in srgb,var(--panel-ink) 85%,transparent);${a(['stampIn', 2.1, 0.35])}">${SV[0]} ${SV[1]}</span></div>` : ''}</div>`;
  } },
  });
})();

// ── r2_C.js ──
// frames/parts/r2_C.js — 맡은 코드: F51, F52, F53, F54, F55, F57, F58, F59 (인서트컷 — 화면 전체를 덮는 틀)
//   규칙: frames/BUILD_SPEC.md · 사양: research/broadcast_frames2.json · 등장 후 정지 · 색은 전부 변수 · 예시 내용은 가짜·일반 값
(function () {
  const F = globalThis.NDFRAMES, { a, img, esc } = F.helpers;
  F.CSS += `
@keyframes f51ch{from{clip-path:inset(-40% 140% -40% -40%)}to{clip-path:inset(-40% -40% -40% -40%)}}
@keyframes f52tok{0%{transform:scale(1)}40%{transform:scale(1.14)}100%{transform:scale(1)}}
@keyframes f53scan{0%{transform:translateY(-140px);opacity:1}85%{opacity:1}100%{transform:translateY(900px);opacity:0}}
@keyframes f53lock{from{opacity:0;transform:scale(1.22)}to{opacity:1;transform:none}}
@keyframes f53fly{0%{opacity:0;transform:translate(var(--fx),var(--fy)) scale(.9)}20%{opacity:1}100%{opacity:1;transform:none}}
@keyframes f54out{from{opacity:1}to{opacity:0}}
@keyframes f52soft{to{filter:blur(1.2px) brightness(.85)}}
@keyframes f57push{from{transform:translateX(1920px)}to{transform:none}}
@keyframes f54lift{from{clip-path:inset(-2px -2px -2px -2px)}to{clip-path:inset(-2px -2px -2px calc(100% + 6px))}}
@keyframes f54open{from{transform:none}to{transform:translateX(var(--ox))}}
@keyframes f55push{from{transform:none;filter:none}to{transform:translateY(var(--dy)) scale(.95);filter:blur(1.4px)}}
@keyframes f55dots{0%{opacity:0;transform:scale(.7)}18%{opacity:1;transform:none}82%{opacity:1;transform:none}100%{opacity:0;transform:scale(.9)}}
@keyframes f58dim{from{opacity:0}to{opacity:.42}}
@keyframes f58stamp{0%{opacity:0;transform:scale(1.55)}65%{opacity:1;transform:scale(.95)}100%{opacity:1;transform:none}}
@keyframes f59stick{0%{opacity:0;transform:scale(1.18) translateY(-14px)}70%{opacity:1;transform:scale(.98)}100%{opacity:1;transform:none}}
@keyframes f59move{from{transform:translate(var(--dx),var(--dy)) rotate(var(--r0))}to{transform:rotate(var(--r1))}}
@keyframes f59flipA{from{transform:rotateY(0)}to{transform:rotateY(180deg)}}
@keyframes f59flipB{from{transform:rotateY(-180deg)}to{transform:rotateY(0)}}
@keyframes f59dark{from{opacity:0}to{opacity:.25}}
`;

  // ── 공통 도우미 ──
  // 칸 값이 사양 예시처럼 «글 한 줄»로 와도 알아듣게: 'A / B / C' → ['A','B','C'] (배열이면 그대로)
  const LIST = (v, sep = '/') => (Array.isArray(v) ? v : String(v ?? '').split(sep).map((x) => x.trim()).filter(Boolean));
  const PAIRS = (v) => (Array.isArray(v) ? v : LIST(v).map((x) => { const i = x.indexOf('='); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }));
  const NUMS = (s) => (String(s).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const QUOTE = /[‘'"“«]([^’'"”»]*)[’'"”»]/;
  const HAND =`'Nanum Pen Script','NanumPen',var(--ff,P,'Pretendard Variable',Pretendard,'Apple SD Gothic Neo',sans-serif)`;   // 손글씨(없으면 기본 글꼴)
  const pth = (pts) => 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L');
  const plen = (pts) => pts.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0);

  // F51 — 손으로 그린 듯한 획(동그라미·화살표·밑줄). 반환: 획 목록(그리는 순서) + 메모 기본 자리(왼쪽 위)
  function penGeom(m) {
    const P = m.pos || [];
    if (m.kind === 'circle') {
      const [cx, cy, rx, ry] = P, n = 84, a0 = -2.45, sw = Math.PI * 2 * 1.08;
      const pts = Array.from({ length: n + 1 }, (_, i) => { const t = a0 + sw * i / n, w = 1 + 0.03 * Math.sin(2 * t + 0.7) + 0.07 * i / n; return [cx + rx * w * Math.cos(t), cy + ry * w * Math.sin(t)]; });
      return { subs: [pts], memo: [cx - rx * 0.8, cy - ry - 100] };
    }
    if (m.kind === 'arrow') {
      const [x1, y1, x2, y2] = P, L = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / L, ny = (x2 - x1) / L, b = (m.bend ?? 0.14) * L;
      const qx = (x1 + x2) / 2 + nx * b, qy = (y1 + y2) / 2 + ny * b, n = 40;
      const pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * x1 + 2 * u * t * qx + t * t * x2, u * u * y1 + 2 * u * t * qy + t * t * y2]; });
      const tl = Math.hypot(x2 - qx, y2 - qy) || 1, ux = (x2 - qx) / tl, uy = (y2 - qy) / tl, H = 50, A = 0.52;
      const tip = (s) => { const c = Math.cos(s * A), si = Math.sin(s * A); return [x2 + H * (-ux * c + uy * si), y2 + H * (-ux * si - uy * c)]; };
      return { subs: [pts, [tip(1), [x2, y2], tip(-1)]], memo: [x1 - 70, y1 - 96] };
    }
    const [x1, y, x2] = P, n = 30;   // 밑줄: [x1, y, x2]
    const pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x1 + (x2 - x1) * t, y + 5 * Math.sin(t * Math.PI * 2.3) * (1 - t) - (t > 0.88 ? (t - 0.88) * 150 : 0)]; });
    return { subs: [pts], memo: [x1 + 4, y - 96] };
  }
  // 획 그리기: 그림자 획(어두운 바닥) + 펜 획. 여러 획이면 길이 비율로 시간 나눔
  function penPaths(subs, col, t0, dur, w = 8, glow = '') {
    const L = subs.map(plen), tot = L.reduce((s, x) => s + x, 0) || 1;
    let t = t0;
    return subs.map((pts, i) => {
      const d = Math.max(0.1, dur * L[i] / tot), len = Math.ceil(L[i]) + 6, path = pth(pts);
      const cmn = `d="${path}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
      const s = (glow ? '' : `<path ${cmn} stroke-width="${w + 10}" style="stroke:rgba(0,0,0,.32);--len:${len};stroke-dasharray:${len};${a(['draw', t, d, 'cubic-bezier(.4,.1,.5,1)'])}"/>`)
        + `<path ${cmn} stroke-width="${w}" style="stroke:${col};${glow}--len:${len};stroke-dasharray:${len};${a(['draw', t, d, 'cubic-bezier(.4,.1,.5,1)'])}"/>`;
      t += d; return s;
    }).join('');
  }
  // 손글씨 메모: 글자마다 왼→오로 닦아 나타남(획 순서 근사) · 최대 12자
  function handText(txt, col, t0, size, extra = '') {
    let k = 0;
    const body = [...String(txt ?? '')].slice(0, 12).map((ch) => (ch === ' ' ? ' ' : `<span style="display:inline-block;${a(['f51ch', t0 + (k++) * 0.05, 0.13, 'linear'])}">${esc(ch)}</span>`)).join('');
    return `<span style="font-family:${HAND};font-weight:400;font-size:${size}px;line-height:1.05;color:${col};white-space:nowrap;${extra}">${body}</span>`;
  }
  const PEN = (p) => (p === 'paper' ? { c: 'var(--paper)', bg: 'var(--paper)', ink: 'var(--ink)' } : { c: 'var(--acc)', bg: 'var(--acc)', ink: 'var(--acc-ink)' });

  function f51photo(d) {
    const dim = Math.max(0, Math.min(0.7, +(d.dim ?? 0.25)));
    let svg = '', top = '';
    (d.marks || []).slice(0, 3).forEach((m, i) => {
      const pen = PEN(m.pen || d.pen), t = m.at != null ? +m.at : 0.3 + i * 0.6, g = penGeom(m);
      svg += penPaths(g.subs, pen.c, t + 0.05, 0.45);
      const [mx, my] = m.memo_at || g.memo;
      top += `<div class="a" style="left:${mx}px;top:${my}px;display:flex;align-items:center;gap:14px">
        <span style="flex:none;width:62px;height:62px;border-radius:50%;background:${pen.bg};color:${pen.ink};font-size:38px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.45);${a(['popIn', t, 0.25])}">${i + 1}</span>
        ${handText(m.memo, pen.c, t + 0.15, 64, '-webkit-text-stroke:9px rgba(0,0,0,.55);paint-order:stroke fill')}</div>`;
    });
    return `<div class="ph" style="inset:0;background-image:${img(d.image)}"></div>
    <div class="a" style="inset:0;background:rgba(0,0,0,${dim});${a(['fadeIn', 0, 0.3])}"></div>
    <svg class="a" style="left:0;top:0;overflow:visible" width="1920" height="1080">${svg}</svg>${top}
    ${d.source ? `<div class="a src pan" style="right:40px;bottom:34px;padding:6px 14px;border-radius:8px;${a(['fadeIn', 0.3, 0.3])}">${esc(d.source)}</div>` : ''}`;
  }
  // 허공 모드(라이트보드식): 얼굴 반대편을 옅게 어둡게 → 글 3줄 + 화살표 2개를 순서대로(같은 색 빛 번짐)
  function f51air(d) {
    const right = d.side !== 'left', X = right ? 1110 : 70, W = right ? 730 : 560, lines = (d.air || []).slice(0, 3);
    const cx = X + W / 2, ys = [190, 410, 630], cols = ['acc', 'paper', 'acc'];
    let el = '', svg = '', t = 0.4;
    lines.forEach((ln, i) => {
      const pen = PEN(cols[i]);
      el += `<div class="a" style="left:${X}px;width:${W}px;top:${ys[i] - 48}px;text-align:center">${handText(ln, pen.c, t, 88, `text-shadow:0 0 12px ${pen.c}`)}</div>`;
      t += 0.5;
      if (i < lines.length - 1) {
        const y0 = ys[i] + 62, y1 = ys[i + 1] - 62;
        const pts = [[cx - 6, y0], [cx + 5, (y0 + y1) / 2], [cx, y1]];
        svg += penPaths([pts, [[cx - 32, y1 - 34], [cx, y1 + 2], [cx + 32, y1 - 34]]], 'var(--paper)', t, 0.4, 8, 'filter:drop-shadow(0 0 6px var(--paper));');
        t += 0.5;
      }
    });
    return `${d.__noBg ? '' : `<div class="ph" style="inset:0;background-image:${img(d.scene || 'bg_talk')}"></div>`}
    <div class="a" style="left:${X - 40}px;top:90px;width:${W + 80}px;height:650px;border-radius:60px;background:color-mix(in srgb,var(--deep) 55%,transparent);filter:blur(26px);${a(['fadeIn', 0, 0.4])}"></div>
    <svg class="a" style="left:0;top:0;overflow:visible" width="1920" height="1080">${svg}</svg>${el}`;
  }

  // F52 — 문의 메일 한 통(실제 화면 흉내 — 무채색 고정)
  const mailMock = (m) => `<div style="position:absolute;inset:0;background:#fff;color:#15171d">
    <div style="height:96px;background:#eef0f4;display:flex;align-items:center;gap:14px;padding:0 48px;font-size:32px;color:#6b7280">
      <i style="width:20px;height:20px;border-radius:50%;background:#c4c8d0"></i><i style="width:20px;height:20px;border-radius:50%;background:#c4c8d0"></i><span style="margin-left:18px">${esc(m.box)}</span></div>
    <div style="padding:64px 110px 0">
      <div style="font-size:76px;font-weight:900;letter-spacing:-1.5px">${esc(m.subject)}</div>
      <div style="display:flex;align-items:center;gap:26px;margin-top:40px">
        <div style="width:100px;height:100px;border-radius:50%;background:#d6dae2;color:#4b5563;font-size:44px;font-weight:900;display:flex;align-items:center;justify-content:center">${esc(String(m.from || '?').slice(0, 1))}</div>
        <div style="font-size:42px;font-weight:800">${esc(m.from)}</div><div style="margin-left:auto;font-size:36px;color:#6b7280">${esc(m.time)}</div></div>
      <div style="height:3px;background:#e5e7eb;margin:44px 0 40px"></div>
      ${(m.lines || []).map((x) => `<div style="font-size:46px;line-height:1.6;color:#30343c">${esc(x)}</div>`).join('')}
      ${Array.from({ length: 3 }, (_, i) => `<div style="height:26px;width:${1500 - i * 260}px;background:#e3e6eb;border-radius:13px;margin-top:34px"></div>`).join('')}
    </div></div>`;
  const miniMail = (i) => `<div style="position:absolute;inset:0;background:#fff">
    <div style="height:9%;background:#eef0f4"></div>
    <div style="position:absolute;left:6%;top:16%;width:${48 + ((i * 37) % 34)}%;height:7%;background:#2b2f38;border-radius:2px"></div>
    <div style="position:absolute;left:6%;top:30%;width:5.5%;height:9.5%;border-radius:50%;background:#d6dae2"></div>
    <div style="position:absolute;left:14%;top:32%;width:${18 + ((i * 13) % 14)}%;height:5%;background:#8a8f9c;border-radius:2px"></div>
    <div style="position:absolute;left:6%;top:47%;width:88%;height:1px;background:#e5e7eb"></div>
    <div style="position:absolute;left:6%;top:55%;width:${70 + ((i * 7) % 18)}%;height:4.5%;background:#c9ced6;border-radius:2px"></div>
    <div style="position:absolute;left:6%;top:65%;width:${52 + ((i * 11) % 30)}%;height:4.5%;background:#c9ced6;border-radius:2px"></div>
    <div style="position:absolute;left:6%;top:76%;width:${60 + ((i * 5) % 20)}%;height:2.4%;background:#e3e6eb;border-radius:2px"></div></div>`;

  // F52 — 세계(끝 장면) 좌표에 격자를 깔고, 카메라(이동+배율)가 «처음 낱개 꽉 참 → (묶음 하나) → 전체»로 빠진다(한 점을 축으로 확대 = 어지럽지 않게)
  const CAMN = 16;
  F.CSS += `@keyframes f52cam{${Array.from({ length: CAMN + 1 }, (_, i) => `${(i * 100 / CAMN).toFixed(2)}%{transform:var(--k${i})}`).join('')}}`;
  const zoomBetween = (P, Q, p) => {   // P→Q 사이를 «한 점 고정 확대»로: 배율은 곱셈 비율로(지수) 바뀜
    const s = P.s * Math.pow(Q.s / P.s, p);
    if (Math.abs(P.s - Q.s) < 1e-9) return { x: P.x + (Q.x - P.x) * p, y: P.y + (Q.y - P.y) * p, s };
    const wx = (Q.x - P.x) / (P.s - Q.s), wy = (Q.y - P.y) / (P.s - Q.s), fx = P.x + P.s * wx, fy = P.y + P.s * wy;
    return { x: fx - s * wx, y: fy - s * wy, s };
  };
  const cellLite = (i) => `<div style="position:absolute;inset:0;background:#fff"><div style="height:10%;background:#eef0f4"></div>
    <div style="position:absolute;left:6%;top:20%;width:${48 + ((i * 37) % 34)}%;height:9%;background:#2b2f38"></div>
    <div style="position:absolute;left:6%;top:50%;width:${70 + ((i * 7) % 18)}%;height:7%;background:#c9ced6"></div>
    <div style="position:absolute;left:6%;top:68%;width:${52 + ((i * 11) % 30)}%;height:7%;background:#c9ced6"></div></div>`;
  function f52(d) {
    const [C, R] = String(d.grid || '8x5').split(/[x×*]/).map((n) => Math.max(1, Math.min(16, parseInt(n, 10) || 1)));
    const labels = (Array.isArray(d.group_labels) ? d.group_labels : String(d.group_labels || '').split('/')).map((x) => String(x).trim()).filter(Boolean).slice(0, 6);
    const G = Math.max(1, labels.length);
    // 2단계 자리 = 묶음 하나가 화면 띠(y 96~776)를 채움
    const gap2 = 14, cw2 = Math.min((1800 - (C - 1) * gap2) / C, ((680 - (R - 1) * gap2) / R) * 16 / 9), ch2 = cw2 * 9 / 16;
    const GW2 = C * cw2 + (C - 1) * gap2, GH2 = R * ch2 + (R - 1) * gap2, X2 = (1920 - GW2) / 2, Y2 = 96 + (680 - GH2) / 2;
    // 세계 = 끝 장면: 묶음 하나면 2단계 자리 그대로, 여럿이면 한 줄 최대 3묶음으로 줄여 배치(라벨 자리 포함)
    let k = 1, gpos = [[X2, Y2]], bottom = Y2 + GH2;
    if (G > 1) {
      const per = Math.min(3, G), rows = Math.ceil(G / per), lab = 50, gg = 40, band = 480;   // 묶음들은 칩(y 598~) 위 띠에만
      k = Math.min((1800 - (per - 1) * gg) / per / GW2, (band - (rows - 1) * gg - rows * lab) / rows / GH2);
      const gw = GW2 * k, gh = GH2 * k, totH = rows * (gh + lab) + (rows - 1) * gg, top = 90 + (band - totH) / 2;
      gpos = labels.map((_, i) => { const r = Math.floor(i / per), inRow = Math.min(per, G - r * per);
        return [(1920 - (inRow * gw + (inRow - 1) * gg)) / 2 + (i % per) * (gw + gg), top + r * (gh + lab + gg)]; });
      bottom = top + totH;
    }
    const cw = cw2 * k, ch = ch2 * k, gap = gap2 * k, GW = GW2 * k, GH = GH2 * k;
    const hi = Math.max(0, Math.min(C * R - 1, d.hero ?? C + 1)), hx = gpos[0][0] + (hi % C) * (cw + gap), hy = gpos[0][1] + Math.floor(hi / C) * (ch + gap);
    // 카메라 정지점: A = 처음 낱개가 화면을 꽉 채움 · B = 묶음 하나(2단계) · Z = 끝(그대로)
    const A = { s: 1920 / cw }; A.x = -A.s * hx; A.y = -A.s * hy;
    const B = { s: 1 / k, x: X2 - gpos[0][0] / k, y: Y2 - gpos[0][1] / k }, Z = { s: 1, x: 0, y: 0 };
    const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
    const nA = G > 1 ? 12 : CAMN;   // 묶음이 여럿이면 앞 12칸(1.5초) 빠짐 + 뒤 4칸(0.5초) 한 단계 더
    const kv = Array.from({ length: CAMN + 1 }, (_, i) => (i <= nA ? zoomBetween(A, G > 1 ? B : Z, ease(i / nA)) : zoomBetween(B, Z, ease((i - nA) / (CAMN - nA)))))
      .map((c, i) => `--k${i}:translate(${c.x.toFixed(2)}px,${c.y.toFixed(2)}px) scale(${c.s.toFixed(5)})`).join(';');
    const cell = (g, i) => (d.item_image ? `<div class="ph" style="inset:0;background-image:${img(d.item_image)}"></div>` : g ? cellLite(i) : miniMail(i));
    let cells = '';
    gpos.forEach(([gx, gy], g) => {
      if (G > 1) cells += `<div class="a" style="left:${gx - 12 * k}px;top:${gy - 12 * k}px;width:${GW + 24 * k}px;height:${GH + 24 * k}px;border-radius:${14 * k}px;background:color-mix(in srgb,var(--panel-mid) 30%,transparent)"></div>`;
      for (let i = 0; i < C * R; i++) { if (g === 0 && i === hi) continue;
        cells += `<div class="a" style="left:${(gx + (i % C) * (cw + gap)).toFixed(1)}px;top:${(gy + Math.floor(i / C) * (ch + gap)).toFixed(1)}px;width:${cw.toFixed(1)}px;height:${ch.toFixed(1)}px;border-radius:${(4 * k).toFixed(1)}px;overflow:hidden;box-shadow:0 ${(3 * k).toFixed(1)}px ${(8 * k).toFixed(1)}px rgba(0,0,0,.3)">${cell(g, i)}</div>`; }
    });
    const labs = G > 1 ? gpos.map(([gx, gy], g) => `<div class="a" style="left:${gx}px;top:${gy + GH + 8}px;width:${GW}px;text-align:center;font-size:26px;font-weight:900;color:var(--panel-ink);${a(['fadeIn', 2.25, 0.3])}">${esc(labels[g])}</div>`).join('') : '';
    const hero = d.item_image ? `<div class="ph" style="inset:0;background-image:${img(d.item_image)}"></div>` : mailMock(d.mail || {});
    const tb = G > 1 ? 2.35 : 1.85;
    return `<div class="a" style="inset:0;background:radial-gradient(ellipse at 50% 45%,var(--navy2),var(--deep) 75%)"></div>
    <div class="a" style="left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;${kv};${a(['f52cam', 0.5, G > 1 ? 2.0 : 1.5, 'linear'])}">
      <div class="a" style="inset:0;${a(['f52soft', 2.5, 0.4])}">${cells}</div>
      <div class="a" style="left:${hx}px;top:${hy}px;width:${cw}px;height:${ch}px;overflow:hidden">
        <div style="position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;transform:scale(${(cw / 1920).toFixed(6)})">${hero}</div></div>
      <div class="a" style="left:${hx - 7}px;top:${hy - 7}px;width:${cw + 14}px;height:${ch + 14}px;border:4px solid var(--acc);border-radius:8px;box-shadow:0 0 0 3px color-mix(in srgb,var(--deep) 60%,transparent);${a(['fadeIn', tb, 0.3], ['f52tok', 2.5, 0.4])}"></div>
      ${labs}
    </div>
    <div class="a" style="left:610px;top:598px;width:700px;height:124px;border-radius:26px;background:var(--navy);border:3px solid var(--panel-mid);box-shadow:0 20px 44px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;gap:28px;${a(['popIn', 2.6, 0.4])}">
      <div style="font-size:72px;font-weight:900;color:var(--acc);line-height:1;white-space:nowrap">${esc(d.count_text)}</div>
      <div style="font-size:30px;color:var(--panel-ink);line-height:1.25;max-width:230px">${esc(d.sub_text)}</div></div>
    <div class="a src" style="right:${Math.round(X2)}px;top:${G > 1 ? 750 : Math.round(Math.min(820, bottom + 16))}px;color:var(--panel-sub);${a(['fadeIn', 2.7, 0.3])}">${esc(d.source)}</div>`;
  }

  // F53 — AI가 본 것(사진 모드): 사진 1600×900 · 스캔 1회 → 감지 네모(꺾쇠 → 선 → 이름표) → 상태 줄
  const MONO = `Menlo,Consolas,'SF Mono',var(--ff,P),monospace`;
  const CORNERS = ['left:-9px;top:-9px;border-width:6px 0 0 6px', 'right:-9px;top:-9px;border-width:6px 6px 0 0', 'right:-9px;bottom:-9px;border-width:0 6px 6px 0', 'left:-9px;bottom:-9px;border-width:0 0 6px 6px']
    .map((s) => `<i style="position:absolute;width:30px;height:30px;border-style:solid;border-color:var(--acc);${s}"></i>`).join('');
  const reChip = (txt, t, pos) => `<div class="a" style="${pos};background:var(--navy);color:var(--panel-ink);border:2px solid var(--panel-mid);font-size:22px;font-weight:800;padding:5px 14px;border-radius:8px;white-space:nowrap;${a(['fadeIn', t, 0.3])}">${esc(txt)}</div>`;
  function f53photo(d) {
    const PX = 160, PY = 90, PW = 1600, k = PW / 1920;
    const boxes = (d.boxes || []).slice(0, 6).map((b, i) => {
      const [x = 0, y = 0, w = 100, h = 100] = b.box || [], X = PX + x * k, Y = PY + y * k, W = w * k, H = h * k, conf = +b.conf, low = conf < 0.6, t = 0.8 + i * 0.15;
      const flip = b.side === 'right' || X + 280 > PX + PW;   // 오른쪽 끝 네모(또는 side:'right')는 이름표를 오른쪽에 맞춤
      return `<div class="a" style="left:${X.toFixed(0)}px;top:${Y.toFixed(0)}px;width:${W.toFixed(0)}px;height:${H.toFixed(0)}px;${a(['f53lock', t, 0.22])}">${CORNERS}
        <div style="position:absolute;inset:0;border:4px ${low ? 'dashed' : 'solid'} var(--acc);border-radius:3px;${a(['fadeIn', t + 0.12, 0.15])}"></div>
        <div style="position:absolute;${flip ? 'right:-9px' : 'left:-9px'};bottom:100%;margin-bottom:14px;display:flex;gap:8px;white-space:nowrap;${a(['tick', t + 0.2, 0.25])}">
          <span style="background:var(--acc);color:var(--acc-ink);font-size:26px;font-weight:900;padding:3px 12px;border-radius:8px;font-variant-numeric:tabular-nums">${esc(b.name)} ${conf.toFixed(2)}</span>
          ${low ? '<span style="background:var(--paper);color:var(--navy);font-size:26px;font-weight:900;padding:3px 12px;border-radius:8px">확인 필요</span>' : ''}</div></div>`;
    }).join('');
    return `<div class="a" style="inset:0;background:linear-gradient(180deg,var(--navy),var(--deep))"></div>
    <div class="a" style="left:${PX}px;top:${PY}px;width:${PW}px;height:900px;overflow:hidden;border-radius:6px;box-shadow:0 20px 50px rgba(0,0,0,.45);${a(['fadeIn', 0, 0.3])}">
      <div class="ph" style="inset:0;background-image:${img(d.image)}"></div><div class="a" style="inset:0;background:rgba(0,0,0,.15)"></div>
      <div class="a" style="left:0;top:0;width:${PW}px;height:140px;background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--acc) 26%,transparent));border-bottom:2px solid var(--acc);${a(['f53scan', 0.3, 0.5, 'cubic-bezier(.45,0,.55,1)'])}"></div></div>
    ${boxes}
    <div class="a" style="left:${PX}px;top:34px;font-family:${MONO};font-size:26px;font-weight:700;color:var(--paper);white-space:nowrap;${a(['wipeR', 2.0, 0.3, 'linear'])}"><b style="color:var(--acc)">●</b> ${esc(d.status)}</div>
    ${reChip(d.label, 0.3, `right:${PX}px;top:30px`)}`;
  }

  // F54 — 빈칸 채우기: 회색 고정 글자 + 점선 빈칸 → 값이 한 글자씩 → 점선이 실선 밑줄로
  function f54blank(d) {
    const B = d.blanks || [], at = d.at || [], quiz = !!d.quiz;   // quiz = 복습 2단계(문제 «?» → 정답 단계에 값)
    // 검수(10/4): 본문이 길면 카드가 화면 밖으로 → 줄 수(접힘 포함 어림, 58px에서 한 줄 ≈ 22자)에 따라 글자 크기 단계
    const filled = String(d.doc_text || '').replace(/\[([^\]]+)\]/g, (m0, k) => ((B.find((p) => p[0] === k) || [k, k])[1] || k));
    const nLines = filled.split('\n').reduce((n, ln) => n + Math.max(1, Math.ceil([...ln].length / 22)), 0);
    const [fs, lh] = nLines <= 3 ? [58, 2.2] : nLines <= 5 ? [48, 2.0] : [40, 1.7];
    let bi = 0;
    const body = String(d.doc_text || '').split(/(\[[^\]]+\])/).map((s) => {
      const m = s.match(/^\[([^\]]+)\]$/);
      if (!m) return esc(s).replace(/\n/g, '<br>');
      const i = bi++, pair = B.find((p) => p[0] === m[1]) || [m[1], ''], val = [...String(pair[1])];
      const tp = 0.4 + i * 0.1, tf = at[i] != null ? +at[i] : quiz ? 2.0 + i * 0.25 : 0.9 + i * 0.6, step = Math.min(0.08, 0.45 / Math.max(1, val.length)), te = quiz ? tf + 0.6 : tf + step * val.length;
      return `<span style="position:relative;display:inline-block;margin:0 3px;padding:0 2px;line-height:1.25;color:var(--ink);font-weight:900;white-space:nowrap">
        <span style="position:absolute;inset:-8px -14px;${a(['popIn', tp, 0.3])}"><i style="position:absolute;inset:0;border:4px dashed var(--acc);border-radius:10px;background:color-mix(in srgb,var(--acc) 10%,transparent);${a(['f54out', te, 0.25])}"></i>
          <b style="position:absolute;left:2px;bottom:100%;margin-bottom:6px;font-size:24px;line-height:1;color:var(--sub);font-weight:800;white-space:nowrap">${esc(m[1])}</b>
          ${quiz ? `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--acc);${a(['f54out', tf, 0.3])}">?</span>` : ''}</span>
        ${quiz ? `<span style="${a(['fadeIn', tf, 0.6])}">${esc(pair[1])}</span>` : val.map((ch, k) => (ch === ' ' ? ' ' : `<span style="${a(['fadeIn', tf + k * step, 0.06, 'linear'])}">${esc(ch)}</span>`)).join('')}
        <i style="position:absolute;left:0;right:0;bottom:-4px;height:5px;border-radius:3px;background:var(--acc);transform-origin:left;${a(['growX', te, 0.3])}"></i></span>`;
    }).join('');
    return `<div class="a" style="inset:0;background:linear-gradient(160deg,var(--navy),var(--deep))"></div>
    <div class="a card" style="left:180px;top:104px;width:1560px;padding:58px 90px 54px;background-image:repeating-linear-gradient(0deg,rgba(0,0,0,.016) 0 2px,transparent 2px 7px);${a(['upIn', 0, 0.4])}">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div style="font-size:34px;font-weight:900;color:var(--ink2)">${esc(d.title)}</div>
        <span style="background:var(--navy);color:var(--panel-ink);font-size:26px;font-weight:800;padding:6px 16px;border-radius:999px">${esc(d.chip)}</span></div>
      <div style="height:3px;background:var(--line);margin:24px 0 40px"></div>
      <div style="font-size:${fs}px;font-weight:800;line-height:${lh};color:var(--sub)">${body}</div>
      <div style="display:flex;align-items:center;gap:16px;margin-top:30px;font-size:32px;color:var(--ink2);${a(['fadeIn', 0.5, 0.3])}"><i style="flex:none;width:12px;height:38px;border-radius:6px;background:var(--acc)"></i>${esc(quiz ? d.quiz_hint || '생각해 보세요' : d.hint)}</div></div>`;
  }

  // F55 — 알림 도착: 위에서 내려와 «탁» → 다음 알림이 오면 앞 카드가 아래로 밀리며 뒤로(90%·흐림)
  const ICON = {
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 1.8H4.2z"/><path d="M10 20.5h4"/>',
  };
  function f55notify(d) {
    const N = (d.notifications || []).slice(0, 3), T = [0, 0.6, 1.2], SLOT = 196, X = { left: 120, right: 800 }[d.side] ?? 460, Y = 150;
    const card = (o) => `<div style="width:1000px;height:170px;border-radius:36px;background:color-mix(in srgb,var(--card) 95%,transparent);box-shadow:0 18px 44px rgba(0,0,0,.38);display:flex;align-items:center;gap:26px;padding:0 36px 0 32px">
      <div style="flex:none;width:96px;height:96px;border-radius:26px;background:var(--acc);display:flex;align-items:center;justify-content:center">
        <svg width="58" height="58" viewBox="0 0 24 24" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" style="stroke:var(--acc-ink)">${ICON[o.icon || d.icon] || ICON.bell}</svg></div>
      <div style="flex:1;min-width:0">
        <div style="display:flex;justify-content:space-between;font-size:26px;color:var(--sub);line-height:1.2"><span>${esc(o.app)}</span><span>${esc(o.when || '지금')}</span></div>
        <div style="font-size:36px;font-weight:900;color:var(--ink);line-height:1.25;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.title)}</div>
        ${o.body ? `<div style="font-size:30px;color:var(--ink2);line-height:1.3;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.body)}</div>` : ''}</div></div>`;
    const cards = N.map((o, k) => {
      let h = `<div style="${a(['drop', T[k], 0.42])}">${card(o)}</div>`;
      for (let j = N.length - 1; j > k; j--) h = `<div style="--dy:${SLOT}px;transform-origin:50% 0;${a(['f55push', T[j], 0.34])}">${h}</div>`;
      return `<div class="a" style="left:${X}px;top:${Y}px;z-index:${10 + k}">${h}</div>`;
    }).join('');
    return `${d.__noBg ? '' : `<div class="ph" style="inset:-60px;background-image:${img(d.scene || 'bg_talk')};filter:blur(22px)"></div>`}
    <div class="a" style="inset:0;background:color-mix(in srgb,var(--navy) 64%,transparent)"></div>${cards}
    ${reChip(d.label, 0.3, 'left:60px;top:790px')}`;
  }

  // F57 — 크레딧 한 장(전체 3단): 제목 → 단이 0.2초 간격으로 올라옴 → 도움 주신 분 → 기준일
  function f57full(d) {
    const cols = (d.columns || []).slice(0, 3);
    const thanks = d.consent_checked === false ? '참여 ○○반 수강생 여러분' : d.thanks, push = (+d.page || 1) > 1;   // page 2 = 0.4초 가로 밀기로 들어옴
    // 검수(10/4): 항목이 많으면 아래 «도움 주신 분»과 겹침 → 가장 긴 단 높이를 어림(34px 한 줄 ≈ 63px, 폭 540 ≈ 15자)해 그 아래에 둠 · 그래도 낮으면 글자 28px
    const colH = (fs) => Math.max(0, ...cols.map(([, items]) => (items || []).slice(0, 7).reduce((h, x) => h + Math.ceil([...String(x)].length / Math.floor(540 / fs * 0.95)) * fs * 1.45 + 14, 0)));
    let IF = 34; if (236 + 50 + colH(34) + 34 > 700) IF = 28;
    const thanksTop = Math.max(596, Math.round(236 + 50 + colH(IF) + 34)), asOfTop = thanksTop + 176;
    return `<div class="a" style="inset:0;background:radial-gradient(ellipse at 30% 0%,var(--navy2),var(--deep) 70%)"></div>
    <div class="a" style="inset:0;${push ? a(['f57push', 0, 0.4, 'cubic-bezier(.3,0,.2,1)']) : ''}">
    <div class="a" style="left:120px;top:90px;font-size:56px;font-weight:900;color:var(--paper);${a(['fadeIn', 0, 0.4])}">${esc(d.title)}</div>
    <div class="a" style="left:120px;top:176px;width:120px;height:6px;background:var(--acc);transform-origin:left;${a(['growX', 0.15, 0.4])}"></div>
    ${cols.map(([h, items], i) => `<div class="a" style="left:${120 + i * 580}px;top:236px;width:540px;${a(['upIn', 0.4 + i * 0.2, 0.5])}">
      <span class="chip" style="font-size:28px;padding:6px 20px">${esc(h)}</span>
      ${(items || []).slice(0, 7).map((x) => `<div style="font-size:${IF}px;line-height:1.45;margin-top:14px;color:color-mix(in srgb,var(--panel-ink) 85%,transparent)">${esc(x)}</div>`).join('')}</div>`).join('')}
    ${thanks ? `<div class="a" style="left:120px;top:${thanksTop}px;width:1680px;border-top:2px solid color-mix(in srgb,var(--panel-ink) 18%,transparent);padding-top:34px;display:flex;align-items:baseline;gap:28px;${a(['upIn', 1.0, 0.5])}">
      <span style="flex:none;font-size:32px;font-weight:900;color:var(--acc)">도움 주신 분</span>
      <span style="font-size:40px;font-weight:800;color:var(--panel-ink);line-height:1.4">${esc(thanks)}</span></div>` : ''}
    <div class="a" style="left:120px;top:${asOfTop}px;font-size:24px;color:var(--panel-sub);${a(['fadeIn', 1.3, 0.4])}">${esc(d.as_of)}</div></div>`;
  }

  // F58 — 예/아니오 판단 나무: 아니오 → 바로 아래 결론, 예 → 오른쪽 다음 질문(마지막 «예»는 오른쪽 끝 결론)
  const OICON = {
    person: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
    half: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17A8.5 8.5 0 0 1 12 3.5z" fill="currentColor"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    robot: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 4.5V8M9 13h.01M15 13h.01M9.5 16h5"/><circle cx="12" cy="3.6" r="1"/>',
  };
  function f58tree(d) {
    const Qs = (d.questions || []).slice(0, 3), n = Qs.length, outs = d.outcomes || [], icons = d.icons || [];
    const OW = 360, OH = 120, G = 80, QW = 340, QH = 110, QY = 326, OY = 618, ox0 = (1920 - ((n + 1) * OW + n * G)) / 2;
    const cx = (k) => ox0 + k * (OW + G) + OW / 2, QM = QY + QH / 2;
    // 선(사각 경로) — key: 'y'+k = Qk→다음(예) · 'n'+k = Qk→아래 결론(아니오)
    const seg = {}, chipAt = {};
    for (let k = 0; k < n; k++) {
      if (k < n - 1) { seg['y' + k] = [[cx(k) + QW / 2, QM], [cx(k + 1) - QW / 2, QM]]; chipAt['y' + k] = [(cx(k) + cx(k + 1)) / 2, QM]; }
      else { seg['y' + k] = [[cx(k) + QW / 2, QM], [cx(n), QM], [cx(n), OY]]; chipAt['y' + k] = [(cx(k) + QW / 2 + cx(n)) / 2, QM]; }
      seg['n' + k] = [[cx(k), QY + QH], [cx(k), OY]]; chipAt['n' + k] = [cx(k), (QY + QH + OY) / 2];
    }
    const qBox = (k, hot, mv = '') => `<div class="a" style="${mv}left:${cx(k) - QW / 2}px;top:${QY}px;width:${QW}px;height:${QH}px;border-radius:16px;background:var(--card);border:${hot ? '5px solid var(--acc)' : '2px solid var(--ink)'};${hot ? 'box-shadow:0 0 0 6px color-mix(in srgb,var(--acc) 25%,transparent),0 12px 26px rgba(0,0,0,.14);' : ''}display:flex;align-items:center;justify-content:center;text-align:center;padding:0 18px;font-size:32px;font-weight:800;line-height:1.25;color:var(--ink)">${esc(Qs[k])}</div>`;
    const oBox = (k) => `<div style="width:${OW}px;height:${OH}px;border-radius:18px;background:var(--navy);color:var(--panel-ink);display:flex;align-items:center;justify-content:center;gap:16px;padding:0 20px">
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" style="flex:none">${OICON[icons[k]] || OICON.robot}</svg>
      <span style="font-size:30px;font-weight:900;line-height:1.2">${esc(outs[k] || '')}</span></div>`;
    const chip = (key, hot, mv = '') => { const [x, y] = chipAt[key], yes = key[0] === 'y', w = yes ? 66 : 104;
      return `<div class="a" style="${mv}left:${x - w / 2}px;top:${y - 22}px;width:${w}px;height:44px;border-radius:22px;background:${hot ? 'var(--acc)' : 'var(--card)'};color:${hot ? 'var(--acc-ink)' : 'var(--ink)'};border:2px solid ${hot ? 'var(--acc)' : 'var(--line)'};font-size:26px;font-weight:900;display:flex;align-items:center;justify-content:center">${yes ? '예' : '아니오'}</div>`; };
    const line = (pts, col, w, extra = '') => { const L = Math.ceil(plen(pts)) + 4; return `<path d="${pth(pts)}" fill="none" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" style="stroke:${col};--len:${L};stroke-dasharray:${L};${extra}"/>`; };
    // 사례의 길
    const steps = []; let k = 0;
    while (k < n) { const yes = !/^(아니오|아니요|no|n)$/i.test(String((d.path || [])[k] || '예').trim()); const key = (yes ? 'y' : 'n') + k;
      steps.push({ q: k, key }); if (!yes) { steps.out = k; break; } if (k === n - 1) { steps.out = n; break; } k++; }
    const tEnd = 0.5 + steps.length * 0.6 + 0.1;
    const base = `<div class="a" style="inset:0;${a(['f58dim', 0, 0.5])}">
      <svg class="a" style="left:0;top:0" width="1920" height="1080">${Object.values(seg).map((p) => line(p, 'var(--line)', 6)).join('')}</svg>
      ${Qs.map((_, i) => qBox(i, false)).join('')}${Object.keys(chipAt).map((key) => chip(key, false)).join('')}
      ${Array.from({ length: n + 1 }, (_, i) => `<div class="a" style="left:${cx(i) - OW / 2}px;top:${OY}px">${oBox(i)}</div>`).join('')}</div>`;
    // 강조 층: 선(아래) → 질문 상자·답 칩(위) — 움직임은 각 상자에 직접(겉 상자에 걸면 기준점이 바뀌어 튐)
    const hot = `<svg class="a" style="left:0;top:0" width="1920" height="1080">${steps.map((s, i) => line(seg[s.key], 'var(--acc)', 8, a(['draw', 0.5 + i * 0.6 + 0.28, 0.32, 'cubic-bezier(.4,0,.3,1)']))).join('')}</svg>`
      + steps.map((s, i) => { const t = 0.5 + i * 0.6; return qBox(s.q, true, a(['popIn', t, 0.3])) + chip(s.key, true, a(['tick', t + 0.2, 0.3])); }).join('');
    const out = steps.out ?? n;
    return `<div class="a" style="inset:0;background:var(--paper)"></div>
    <div class="a" style="left:120px;top:100px;display:flex;align-items:center;gap:30px;${a(['fadeIn', 0, 0.4])}">
      <div style="font-size:52px;font-weight:900;color:var(--ink);letter-spacing:-1px">${esc(d.title)}</div><span class="chip" style="font-size:28px">${esc(d.case)}</span></div>
    ${base}${hot}
    <div class="a" style="left:${cx(out) - OW / 2}px;top:${OY}px;border-radius:18px;box-shadow:0 0 0 6px var(--acc),0 16px 34px rgba(0,0,0,.25);${a(['f58stamp', Math.max(2.4, tEnd), 0.4])}">${oBox(out)}</div>`;
  }

  // F59 — 정리 보드(쪽지 묶기): 흩어져 붙음 → 묶음 자리로 모임 + 묶음 이름 → 강조 묶음 테두리 1회
  function f59affinity(d) {
    const notes = (d.notes || []).slice(0, 9), groups = (d.groups || []).slice(0, 3);
    const NW = 300, NH = 190, gap = 20, pad = 28, chipH = 84, ZY = 180;
    let C = 2;   // 묶음 안 쪽지 열 수
    const zoneW = (g) => { const c = Math.min(C, g[1].length); return c * NW + (c - 1) * gap + pad * 2; };
    const zoneH = (g) => { const rows = Math.ceil(g[1].length / C); return chipH + rows * NH + (rows - 1) * gap + pad * 2; };
    const sumW = () => groups.reduce((s, g) => s + zoneW(g), 0) + (groups.length - 1) * 44;
    if (sumW() > 1840) C = 1;                                   // 검수(10/4): 2열이 화면 폭을 넘으면 1열
    const totalW = sumW(), maxH = Math.max(0, ...groups.map(zoneH));
    const K = Math.min(1, 1840 / totalW, (900 - ZY) / Math.max(1, maxH));   // 그래도 넘치면 비율 축소(말자막 자리 위까지)
    let zx = (1920 - totalW) / 2;
    const zones = [], fin = {};
    groups.forEach((g, gi) => { const w = zoneW(g), h = zoneH(g);
      zones.push({ x: zx, y: ZY, w, h, name: g[0], hot: g[0] === d.highlight_group });
      g[1].forEach((ni, j) => { fin[ni - 1] = { x: zx + pad + (j % C) * (NW + gap), y: ZY + pad + chipH + Math.floor(j / C) * (NH + gap), g: gi }; });
      zx += w + 44; });
    const scat = [[120, 170, -3], [560, 236, 2.5], [1010, 160, -2], [1480, 214, 3], [290, 470, 2], [770, 506, -2.5], [1240, 472, 1.5], [1540, 650, -1.5], [520, 680, 2]];   // 처음 흩어진 자리(겹치지 않게)
    const tint = d.fixed_colors ? ['#ffe27a', '#ffe27a', '#ffe27a'] : ['var(--acc-soft2)', 'var(--acc-soft1)', 'var(--card)'];   // fixed_colors = 전통 노란 쪽지(선택)
    const nh = notes.map((txt, i) => { const f = fin[i] || { x: scat[i][0], y: scat[i][1], g: 2 }, s = scat[i % scat.length], r1 = ((i * 7) % 5 - 2) * 0.6;
      return `<div class="a" style="left:${f.x}px;top:${f.y}px;width:${NW}px;height:${NH}px;--dx:${s[0] - f.x}px;--dy:${s[1] - f.y}px;--r0:${s[2]}deg;--r1:${r1}deg;${a(['f59move', 1.8 + (i % 3) * 0.06, 0.65, 'cubic-bezier(.5,0,.2,1)'])}">
        <div style="position:absolute;inset:0;background:${tint[f.g] || 'var(--card)'};border-radius:6px;box-shadow:0 10px 22px rgba(0,0,0,.18),inset 0 -3px 0 rgba(0,0,0,.05);display:flex;align-items:center;justify-content:center;text-align:center;padding:0 20px;font-size:40px;font-weight:900;line-height:1.2;color:var(--ink);${a(['f59stick', 0.3 + i * 0.15, 0.3])}">
          <i style="position:absolute;left:50%;top:-13px;width:96px;height:26px;margin-left:-48px;background:color-mix(in srgb,var(--card) 60%,transparent);box-shadow:0 1px 3px rgba(0,0,0,.12);transform:rotate(-3deg)"></i>${esc(txt)}</div></div>`; }).join('');
    const zh = zones.map((z) => `<div class="a" style="left:${z.x}px;top:${z.y}px;width:${z.w}px;height:${z.h}px;border-radius:22px;border:3px dashed color-mix(in srgb,var(--navy) 35%,transparent);background:color-mix(in srgb,var(--card) 35%,transparent);${a(['fadeIn', 1.9, 0.5])}"></div>
      <div class="a" style="left:${z.x + pad}px;top:${z.y + 18}px;background:var(--navy);color:var(--panel-ink);font-size:40px;font-weight:900;line-height:1;padding:10px 26px 12px;border-radius:14px;${a(['popIn', 2.25, 0.35])}">${esc(z.name)}</div>
      ${z.hot ? `<div class="a" style="left:${z.x - 8}px;top:${z.y - 8}px;width:${z.w + 16}px;height:${z.h + 16}px;border-radius:28px;border:6px solid var(--acc);box-shadow:0 0 0 6px color-mix(in srgb,var(--acc) 22%,transparent);${a(['popIn', 2.65, 0.35])}"></div>` : ''}`).join('');
    return `${BOARD(d.title)}<div class="a" style="left:0;top:0;width:1920px;height:1080px;transform-origin:960px ${ZY}px;transform:scale(${K})">${zh}${nh}</div>`;
  }
  const BOARD = (title) => `<div class="a" style="inset:0;background:var(--paper-deep);border:20px solid var(--navy)"></div>
    <div class="a" style="inset:20px;background-image:radial-gradient(color-mix(in srgb,var(--ink) 7%,transparent) 1.2px,transparent 1.4px);background-size:26px 26px"></div>
    <div class="a" style="left:80px;top:62px;font-size:46px;font-weight:900;color:var(--ink);${a(['fadeIn', 0, 0.3])}">${esc(title)}</div>`;

  // ───────── 다른 모드(D.mode 로 고름) ─────────
  // F53 서류 모드: 왼쪽 서류(칸 네모) → 오른쪽 표로 값이 0.2초 간격 날아가 채움
  function f53doc(d) {
    const T = d.table || [], head = T[0] || ['항목', '값'], rows = T.slice(1, 6);
    const DX = 80, DY = 110, DW = 820, DH = 860, TX = 1000, TY = 250, TW = 840, HH = 92, RH = 108, VX = 290;
    const fy = (i) => DY + 330 + i * 116;
    const doc = `<div class="a" style="left:${DX}px;top:${DY}px;width:${DW}px;height:${DH}px;background:#fff;color:#15171d;border-radius:10px;overflow:hidden;box-shadow:0 26px 60px rgba(0,0,0,.45);${a(['fadeIn', 0, 0.3])}">
      <div style="text-align:center;margin-top:64px;font-size:60px;font-weight:900;letter-spacing:18px">영수증</div>
      <div style="text-align:center;margin-top:10px;font-size:26px;color:#6b7280">가상 회사 서류 (예시)</div>
      ${rows.map((r, i) => `<div style="position:absolute;left:70px;right:70px;top:${330 + i * 116}px;height:76px;display:flex;align-items:center;border-bottom:2px dashed #d5d8de">
        <span style="width:${VX - 70 - 50}px;font-size:32px;color:#6b7280">${esc(r[0])}</span><span style="font-size:38px;font-weight:800;white-space:nowrap">${esc(r[1])}</span></div>`).join('')}
      <div style="position:absolute;left:0;top:0;width:${DW}px;height:140px;background:linear-gradient(180deg,transparent,color-mix(in srgb,var(--acc) 26%,transparent));border-bottom:2px solid var(--acc);${a(['f53scan', 0.3, 0.5, 'cubic-bezier(.45,0,.55,1)'])}"></div></div>`;
    const boxes = rows.map((r, i) => { const t = 0.8 + i * 0.2, w = Math.min(DW - VX - 40, 40 + [...String(r[1])].length * 36);
      return `<div class="a" style="left:${DX + VX - 70 - 50 + 70 - 14}px;top:${fy(i) + 4}px;width:${w}px;height:68px;${a(['f53lock', t, 0.22])}">${CORNERS}<div style="position:absolute;inset:0;border:4px solid var(--acc);border-radius:3px;${a(['fadeIn', t + 0.12, 0.15])}"></div></div>`; }).join('');
    const table = `<div class="a" style="left:${TX}px;top:${TY}px;width:${TW}px;height:${HH + rows.length * RH}px;background:var(--paper);color:var(--ink);border-radius:18px;overflow:hidden;box-shadow:0 22px 50px rgba(0,0,0,.4);${a(['fadeIn', 1.2, 0.35])}">
      <div style="height:${HH}px;background:var(--navy);color:var(--panel-ink);display:flex;align-items:center;font-size:34px;font-weight:900"><span style="width:${VX}px;padding-left:40px">${esc(head[0])}</span><span>${esc(head[1])}</span></div>
      ${rows.map((r, i) => `<div style="height:${RH}px;display:flex;align-items:center;border-top:${i ? '2px solid var(--line)' : '0'};font-size:34px;font-weight:800;color:var(--ink2)"><span style="width:${VX}px;padding-left:40px">${esc(r[0])}</span></div>`).join('')}</div>`;
    const vals = rows.map((r, i) => { const t = 1.6 + i * 0.2, x = TX + VX - 14, y = TY + HH + i * RH + (RH - 62) / 2;
      return `<div class="a" style="left:${x}px;top:${y}px;height:62px;display:flex;align-items:center;padding:0 14px;border-radius:10px;background:var(--acc-soft2);color:var(--ink);font-size:36px;font-weight:900;white-space:nowrap;--fx:${DX + VX - 70 - 50 + 70 - 14 - x}px;--fy:${fy(i) + 4 + 3 - y}px;${a(['f53fly', t, 0.5, 'cubic-bezier(.5,0,.25,1)'])}">${esc(r[1])}</div>`; }).join('');
    return `<div class="a" style="inset:0;background:linear-gradient(180deg,var(--navy),var(--deep))"></div>${doc}${boxes}
    <span class="a chip" style="left:${TX}px;top:${TY - 66}px;font-size:26px;${a(['fadeIn', 1.2, 0.35])}">AI가 칸별로 옮긴 표</span>${table}${vals}
    <div class="a" style="left:${DX}px;top:34px;font-family:${MONO};font-size:26px;font-weight:700;color:var(--paper);white-space:nowrap;${a(['wipeR', 2.6, 0.3, 'linear'])}"><b style="color:var(--acc)">●</b> ${esc(d.doc_status)}</div>
    ${reChip(d.label, 0.3, 'right:160px;top:30px')}`;
  }

  // F54 가림 걷기: 막대가 왼→오로 걷히며 낱말 공개 + 밑줄 · 오른쪽 위 «가려진 곳 N → 0»
  const F54EX = { title: '공문에서 꼭 볼 곳 (예시)', doc_text: '○○센터 AI 기초 교육 신청 안내\n신청 마감은 10월 20일까지이며, 교육은 ○○센터 2층 교육실에서 열립니다.\n신청서는 이메일로만 받습니다.' };
  function f54redact(d) {
    const ex = d.doc_text === F.FR.F54.D.doc_text ? F54EX : {}, text = ex.doc_text || d.doc_text, at = d.at || [];
    const segs = []; let pos = 0, n = 0;
    (d.targets || []).slice(0, 5).forEach((tg) => { const j = String(text).indexOf(tg, pos); if (!tg || j < 0) return; segs.push([text.slice(pos, j)]); segs.push([tg, n++]); pos = j + tg.length; });
    segs.push([String(text).slice(pos)]);
    const body = segs.map(([s, k]) => { if (k == null) return esc(s).replace(/\n/g, '<br>');
      const t = at[k] != null ? +at[k] : 0.6 + k * 0.45;
      return `<span style="position:relative;display:inline-block;line-height:1.2;color:var(--ink);font-weight:900;white-space:nowrap">${esc(s)}
        <i style="position:absolute;left:-2px;right:-2px;bottom:-8px;height:6px;border-radius:3px;background:var(--acc);transform-origin:left;${a(['growX', t + 0.3, 0.3])}"></i>
        <span style="position:absolute;inset:-6px -8px;background:var(--deep);border-radius:4px;${a(['f54lift', t, 0.4, 'cubic-bezier(.5,0,.3,1)'])}"><b style="position:absolute;left:8px;top:50%;margin-top:-16px;width:32px;height:32px;border-radius:50%;background:var(--panel-mid);color:var(--panel-ink);font-size:22px;font-weight:900;line-height:1;display:flex;align-items:center;justify-content:center">${k + 1}</b></span></span>`; }).join('');
    return `<div class="a" style="inset:0;background:linear-gradient(160deg,var(--navy),var(--deep))"></div>
    <div class="a card" style="left:180px;top:120px;width:1560px;padding:58px 90px 64px;background-image:repeating-linear-gradient(0deg,rgba(0,0,0,.016) 0 2px,transparent 2px 7px);${a(['upIn', 0, 0.4])}">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div style="font-size:34px;font-weight:900;color:var(--ink2)">${esc(ex.title || d.title)}</div>
        <span style="background:var(--navy);color:var(--panel-ink);font-size:26px;font-weight:800;padding:6px 18px;border-radius:999px;white-space:nowrap">가려진 곳 <span style="position:relative;display:inline-block;width:.8em;text-align:center"><span style="${a(['f54out', 2.0, 0.2])}">${n}</span><span style="position:absolute;left:0;right:0;top:0;${a(['fadeIn', 2.05, 0.25])}">0</span></span></span></div>
      <div style="height:3px;background:var(--line);margin:24px 0 36px"></div>
      <div style="font-size:52px;font-weight:800;line-height:1.95;color:var(--ink2)">${body}</div></div>`;
  }
  // F54 통째 공개: 가림막(«과연 결과는?» + 점 3개) → 좌우로 갈라져 열림 → 결과 + «AI가 만든 결과» + 생성 표기
  function f54reveal(d) {
    const X = 320, Y = 80, W = 1280, H = 720;
    const face = `<div style="position:absolute;inset:0;background:var(--navy);border:6px solid var(--acc);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px">
      <div style="font-size:64px;font-weight:900;color:var(--panel-ink)">${esc(d.tease)}</div>
      <div style="display:flex;gap:28px">${[0, 1, 2].map((i) => `<i style="width:26px;height:26px;border-radius:50%;background:var(--acc);${a(['popIn', 0.5 + i * 0.3, 0.25])}"></i>`).join('')}</div></div>`;
    const half = (side) => `<div style="position:absolute;top:0;${side}:0;width:${W / 2}px;height:${H}px;overflow:hidden;--ox:${side === 'left' ? -(W / 2 + 40) : W / 2 + 40}px;${a(['f54open', 1.4, 0.5, 'cubic-bezier(.6,0,.3,1)'])}">
      <div style="position:absolute;top:0;${side}:0;width:${W}px;height:${H}px">${face}</div></div>`;
    return `<div class="a" style="inset:0;background:linear-gradient(160deg,var(--navy),var(--deep))"></div>
    <div class="a" style="left:${X}px;top:${Y}px;width:${W}px;height:${H}px;border-radius:18px;overflow:hidden;box-shadow:0 30px 70px rgba(0,0,0,.5);${a(['popIn', 0, 0.4])}">
      <div class="ph" style="inset:0;background-image:${img(d.result_image)}"></div>${half('left')}${half('right')}</div>
    <span class="a chip" style="left:${X + 28}px;top:${Y + 26}px;font-size:30px;padding:8px 22px;box-shadow:0 8px 20px rgba(0,0,0,.35);${a(['popIn', 1.95, 0.35])}">${esc(d.label)}</span>
    <div class="a src pan" style="right:${1920 - X - W + 24}px;top:${Y + H - 56}px;padding:5px 14px;border-radius:8px;${a(['fadeIn', 2.1, 0.3])}">${esc(d.credit)}</div>`;
  }

  // F55 대화방 모드: «입력 중» 점 3개(0.4초) → 말풍선 팝 → 다음
  const PERSON = '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 19.5c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>';
  function f55chat(d) {
    const M = (d.messages || []).slice(0, 6), BX = { left: 160, right: 960 }[d.side] ?? 560, BY = 70, BW = 800;
    const rows = M.map((m, i) => { const me = m[0] === 'me', t = 0.35 + i * 0.62, tp = t + 0.4, bg = me ? 'var(--acc-soft2)' : 'var(--card)';
      return `<div style="position:relative;display:flex;align-items:flex-start;gap:14px;${me ? 'flex-direction:row-reverse;' : ''}">
        ${me ? '' : `<div style="flex:none;width:56px;height:56px;border-radius:50%;background:var(--paper-deep);color:var(--sub);display:flex;align-items:center;justify-content:center;${a(['popIn', tp, 0.25])}"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${PERSON}</svg></div>`}
        <div style="display:flex;align-items:flex-end;gap:12px;${me ? 'flex-direction:row-reverse;' : ''}transform-origin:${me ? 'right' : 'left'} top;${a(['popIn', tp, 0.25])}">
          <div style="max-width:560px;background:${bg};color:var(--ink);font-size:38px;font-weight:700;line-height:1.35;padding:16px 26px;border-radius:${me ? '28px 8px 28px 28px' : '8px 28px 28px 28px'};box-shadow:0 3px 10px rgba(0,0,0,.08)">${esc(m[2])}</div>
          <span style="flex:none;font-size:22px;color:var(--sub);margin-bottom:6px">${esc(m[1])}</span></div>
        <div style="position:absolute;top:0;${me ? 'right:0' : 'left:70px'};background:${bg};border-radius:26px;padding:20px 24px;display:flex;gap:10px;box-shadow:0 3px 10px rgba(0,0,0,.08);${a(['f55dots', t, 0.4, 'linear'])}">${[0, 1, 2].map((k) => `<i style="width:14px;height:14px;border-radius:50%;background:var(--sub);${a(['popIn', t + k * 0.08, 0.18])}"></i>`).join('')}</div></div>`; }).join('');
    return `${d.__noBg ? '' : `<div class="ph" style="inset:-60px;background-image:${img(d.scene || 'bg_talk')};filter:blur(22px)"></div>`}
    <div class="a" style="inset:0;background:color-mix(in srgb,var(--navy) 64%,transparent)"></div>
    <div class="a" style="left:${BX}px;top:${BY}px;width:${BW}px;min-height:700px;border-radius:40px;background:var(--paper);box-shadow:0 30px 70px rgba(0,0,0,.45);overflow:hidden;${a(['upIn', 0, 0.35])}">
      <div style="height:100px;display:flex;align-items:center;gap:16px;padding:0 34px;border-bottom:2px solid var(--line);background:var(--card)">
        <div style="flex:1;font-size:32px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.room)}</div>
        <span style="flex:none;background:var(--navy);color:var(--panel-ink);font-size:24px;font-weight:800;padding:5px 14px;border-radius:8px">${esc(d.label)}</span></div>
      <div style="padding:34px 30px;display:flex;flex-direction:column;gap:26px">${rows}</div></div>`;
  }

  // F57 반쪽 모드: 왼쪽 = 마지막 장면 정지·흐림 + 판 40% · 오른쪽 열 = 도움 주신 분(길면 한 번만 위로 올라가 감사 문장에서 멈춤)
  function f57half(d) {
    const groups = d.consent_checked === false ? [['참여', ['○○반 수강생 여러분']]] : (d.thanks_groups || [['', [d.thanks]]]);
    const est = 40 + groups.reduce((s, g) => s + 30 + (g[0] ? 39 : 0) + g[1].length * 55, 0) + 104, room = 680, sy = Math.min(0, room - est);   // 글 높이 어림(넘치면 한 번만 올림)
    return `${d.__noBg ? '' : `<div class="ph" style="inset:-12px;background-image:${img(d.scene || 'bg_talk')};filter:blur(4px)"></div>`}
    <div class="a" style="left:0;top:0;width:1100px;height:1080px;background:color-mix(in srgb,var(--navy) 40%,transparent);${a(['fadeIn', 0, 0.4])}"></div>
    <div class="a" style="left:1100px;top:0;width:820px;height:1080px;background:linear-gradient(180deg,var(--navy),var(--deep));box-shadow:-20px 0 50px rgba(0,0,0,.35);${a(['rightIn', 0, 0.4])}"></div>
    <div class="a" style="left:1220px;top:110px;width:604px;height:${room}px;overflow:hidden">
      <div style="${sy ? `--sy:${sy}px;${a(['scrollY', 0.4, 2.4, 'cubic-bezier(.4,0,.3,1)'])}` : ''}">
        <div style="font-size:30px;font-weight:900;color:var(--acc);${a(['fadeIn', 0.2, 0.4])}">도움 주신 분</div>
        ${groups.map((g, i) => `<div style="margin-top:30px;${a(['upIn', 0.4 + i * 0.2, 0.45])}">${g[0] ? `<div style="font-size:24px;color:var(--panel-sub);line-height:1.6">${esc(g[0])}</div>` : ''}
          ${g[1].map((x) => `<div style="font-size:34px;font-weight:800;color:var(--panel-ink);line-height:1.6">${esc(x)}</div>`).join('')}</div>`).join('')}
        <div style="margin-top:48px;font-size:40px;font-weight:900;color:var(--panel-ink);line-height:1.35;${a(['upIn', 0.4 + groups.length * 0.2 + 0.1, 0.5])}">${esc(d.thanks_line)}</div></div></div>
    <div class="a" style="left:1220px;top:${110 + room + 24}px;font-size:22px;color:var(--panel-sub);${a(['fadeIn', 1.2, 0.4])}">${esc(d.as_of)}</div>`;
  }

  // F59 단서 모드(수사 보드): 카드 «탁» → 실이 가운데로 → 가운데 카드가 뒤집혀 원인 공개 → 도장 + 나머지 25% 어둡게
  const F59EX = 'AI 답이 엉뚱한 이유 (예시)';
  function f59clue(d) {
    const C = (d.clues || []).slice(0, 6), n = C.length;
    const SL = { 3: [[170, 250, -4], [1430, 230, 3], [800, 620, 2]], 4: [[150, 170, -4], [1450, 160, 3], [260, 580, 3], [1340, 580, -3]],
      5: [[150, 170, -4], [1450, 160, 3], [260, 580, 3], [1340, 580, -3], [800, 640, 2]], 6: [[150, 170, -4], [1450, 160, 3], [260, 580, 3], [1340, 580, -3], [800, 640, 2], [800, 40, -2]] }[Math.max(3, n)] || [];
    const CW = 320, CHh = 210, MX = 740, MY = 250, MW = 440, MH = 300, mp = [MX + MW / 2, MY + 6];
    const cards = C.map((txt, i) => { const [x, y, r] = SL[i]; return `<div class="a" style="left:${x}px;top:${y}px;width:${CW}px;height:${CHh}px;transform:rotate(${r}deg);${a(['f59stick', 0.3 + i * 0.2, 0.3])}">
      <div style="position:absolute;inset:0;background:var(--card);border-radius:6px;box-shadow:0 12px 26px rgba(0,0,0,.22);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:0 24px;text-align:center">
        <span style="font-size:24px;font-weight:800;color:var(--sub)">단서 ${i + 1}</span><span style="font-size:40px;font-weight:900;line-height:1.2;color:var(--ink)">${esc(txt)}</span></div>
      <i style="position:absolute;left:50%;top:-12px;width:28px;height:28px;margin-left:-14px;border-radius:50%;background:var(--acc);box-shadow:0 3px 6px rgba(0,0,0,.35),inset -4px -4px 0 rgba(0,0,0,.15)"></i></div>`; }).join('');
    const strings = C.map((_, i) => { const [x, y] = SL[i], p0 = [x + CW / 2, y + 2], sag = 60 + i * 8;
      const q = [(p0[0] + mp[0]) / 2, Math.max(p0[1], mp[1]) + sag], pts = Array.from({ length: 25 }, (_, k) => { const t = k / 24, u = 1 - t; return [u * u * p0[0] + 2 * u * t * q[0] + t * t * mp[0], u * u * p0[1] + 2 * u * t * q[1] + t * t * mp[1]]; });
      const L = Math.ceil(plen(pts)) + 4; return `<path d="${pth(pts)}" fill="none" stroke-width="3.5" stroke-linecap="round" style="stroke:${d.fixed_colors ? 'var(--no)' : 'var(--acc)'};--len:${L};stroke-dasharray:${L};filter:drop-shadow(0 2px 2px rgba(0,0,0,.25));${a(['draw', 1.1 + i * 0.18, 0.35, 'linear'])}"/>`; }).join('');
    const face = (back) => `position:absolute;inset:0;border-radius:10px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 30px;${back ? 'background:var(--card);color:var(--ink);box-shadow:0 18px 40px rgba(0,0,0,.3)' : 'background:var(--navy);color:var(--panel-ink);box-shadow:0 18px 40px rgba(0,0,0,.35)'}`;
    return `${BOARD(d.title === F.FR.F59.D.title ? F59EX : d.title)}
    <svg class="a" style="left:0;top:0;overflow:visible" width="1920" height="1080">${strings}</svg>${cards}
    <div class="a" style="inset:20px;background:#000;${a(['f59dark', 2.3, 0.3])}"></div>
    <div class="a" style="left:${MX}px;top:${MY}px;width:${MW}px;height:${MH}px;perspective:1400px;${a(['popIn', 0.3, 0.35])}">
      <div style="${face(false)};${a(['f59flipA', 1.8, 0.5, 'cubic-bezier(.5,0,.3,1)'])}"><div style="font-size:150px;font-weight:900;line-height:1;color:var(--acc)">?</div><div style="font-size:28px;color:var(--panel-sub);margin-top:6px">원인은?</div></div>
      <div style="${face(true)};${a(['f59flipB', 1.8, 0.5, 'cubic-bezier(.5,0,.3,1)'])}"><div style="font-size:26px;font-weight:800;color:var(--sub)">찾은 원인</div><div style="font-size:48px;font-weight:900;line-height:1.25;margin-top:8px">${esc(d.culprit)}</div></div>
      <i style="position:absolute;left:50%;top:-12px;width:30px;height:30px;margin-left:-15px;border-radius:50%;background:var(--acc);box-shadow:0 3px 6px rgba(0,0,0,.35),inset -4px -4px 0 rgba(0,0,0,.15)"></i></div>
    <div class="a" style="left:${MX + MW - 110}px;top:${MY + MH - 100}px;width:160px;height:160px;border-radius:50%;border:8px solid var(--acc);color:var(--acc);background:color-mix(in srgb,var(--card) 88%,transparent);font-size:46px;font-weight:900;display:flex;align-items:center;justify-content:center;${a(['stampIn', 2.3, 0.35])}">검거</div>
    <div class="a" style="right:80px;top:76px;font-size:24px;font-weight:800;color:var(--ink2);display:flex;align-items:center;gap:10px;${a(['fadeIn', 1.2, 0.3])}"><i style="width:44px;height:4px;border-radius:2px;background:var(--acc)"></i>실 = 서로 관련 있음</div>`;
  }

  // ── 칸 값 정리(프롬프트에서 글 한 줄로 와도 됨 — 사양 broadcast_frames2.json fields 예시 형식) ──
  const NORM = {
    // 'circle 620,410 ‘① 여기서 막힘’ @0.3s / arrow 900,500→1180,640 ‘② 이렇게 고침’ @0.9s / underline 70,196,560 ‘…’'
    F51: (d) => ({ ...d, air: LIST(d.air), marks: Array.isArray(d.marks) ? d.marks : LIST(d.marks).map((x) => {
      const kind = /arrow|화살/i.test(x) ? 'arrow' : /under|밑줄/i.test(x) ? 'underline' : 'circle', q = x.match(QUOTE), at = (x.match(/@\s*(\d+(?:\.\d+)?)/) || [])[1];
      let pos = NUMS(x.replace(QUOTE, ' ').replace(/@\s*\d+(?:\.\d+)?s?/, ' '));
      if (kind === 'circle' && pos.length === 2) pos = [pos[0], pos[1], 170, 120];
      return { kind, pos, memo: (q ? q[1] : '').replace(/^[①-⑳]\s*/, ''), at: at != null ? +at : undefined }; }) }),
    // '컵 0.91 @420,300,260,320 / …' · 표 '항목|값 / 날짜|2026.9.○'
    F53: (d) => ({ ...d,
      boxes: Array.isArray(d.boxes) ? d.boxes : LIST(d.boxes).map((x) => { const [head, pos = ''] = x.split('@'), hn = NUMS(head);
        return { name: head.replace(/-?\d+(?:\.\d+)?\s*$/, '').trim(), conf: hn.length ? hn[hn.length - 1] : 0.9, box: NUMS(pos).slice(0, 4) }; }),
      table: Array.isArray(d.table) ? d.table : LIST(d.table).map((r) => r.split('|').map((c) => c.trim())) }),
    // 빈칸 '역할=○○ / 대상=○○' · 가릴 낱말 'A / B' · 시각 '0.6, 1.05, 1.5'
    F54: (d) => ({ ...d, blanks: PAIRS(d.blanks), targets: LIST(d.targets), at: Array.isArray(d.at) ? d.at : LIST(d.at, ',').map(Number) }),
    // 말풍선 '상대 09:12 ‘…’ / 나 09:15 ‘…’' · 알림 '메일 분류 · 지금 · 제목 · 내용'
    F55: (d) => ({ ...d,
      messages: Array.isArray(d.messages) ? d.messages : LIST(d.messages).map((x) => { const q = x.match(QUOTE), tm = (x.match(/\d{1,2}:\d{2}/) || [''])[0];
        return [/^(나|me)(\s|$)/i.test(x.trim()) ? 'me' : 'other', tm, q ? q[1] : x.replace(/^(상대|나|other|me)\s*/i, '').replace(tm, '').trim()]; }),
      notifications: Array.isArray(d.notifications) ? d.notifications : LIST(d.notifications).map((x) => { const p = x.split(/\s+·\s+/);
        return { app: p[0], when: p[1] || '지금', title: p[2] || '', body: p.slice(3).join(' · '), icon: /메일|mail/i.test(p[0]) ? 'mail' : /일정|달력|calendar/i.test(p[0]) ? 'calendar' : undefined }; }) }),
    // 단 '자료 출처=항목, 항목 / AI 도구=항목' · 도움 주신 분(반쪽) '촬영 협조=○○센터 / 참여=○○반'
    F57: (d) => ({ ...d, columns: Array.isArray(d.columns) ? d.columns : PAIRS(d.columns).map(([h, v]) => [h, LIST(v, ',')]),
      thanks_groups: d.thanks_groups == null || Array.isArray(d.thanks_groups) ? d.thanks_groups : PAIRS(d.thanks_groups).map(([h, v]) => [h, LIST(v, ',')]) }),
    // 질문 'A / B / C' · 결론(질문 수+1 = 아니오 칸들 + 마지막 예) · 길 '예, 예, 예'
    F58: (d) => { const q = LIST(d.questions).slice(0, 3); let o = LIST(d.outcomes), ic = LIST(d.icons);
      if (o.length && o.length < q.length + 1) { const best = o[0], worst = o[o.length - 1], mid = o[Math.min(1, o.length - 1)];   // 사양 예시처럼 3개(맡김·반만·사람)만 오면 칸에 나눠 줌
        o = q.map((_, k) => (k ? mid : worst)).concat([best]); ic = q.map((_, k) => (k ? 'half' : 'person')).concat(['robot']); }
      return { ...d, questions: q, outcomes: o, icons: ic, path: LIST(d.path, /[,/]/) }; },
    // 쪽지 'A, B, C' · 묶음 '글쓰기=1·2·4 / 연락=3·6' · 단서 'A / B / C'
    F59: (d) => ({ ...d, notes: LIST(d.notes, /[,/]/), clues: LIST(d.clues), groups: Array.isArray(d.groups) ? d.groups : PAIRS(d.groups).map(([h, v]) => [h, NUMS(v)]) }),
  };

  Object.assign(F.FR, {
F51: { name: '펜 판서 (사진 위 / 말하는 영상 옆 허공)', len: 4.5,
  D: { mode: 'photo', image: 'ph_bag', pen: 'accent', dim: 0.25, side: 'right', scene: 'bg_talk',
    marks: [
      { kind: 'circle', pos: [262, 800, 250, 136], memo: '봉투가 쌓임', at: 0.3 },
      { kind: 'arrow', pos: [700, 340, 1040, 640], memo: '한 장씩 손으로', at: 0.9 },
      { kind: 'underline', pos: [70, 196, 560], memo: '순서만 바꾸면 끝', at: 1.5, pen: 'paper' }],
    air: ['입력: 질문·자료', 'AI 도우미', '결과: 사람이 확인'],
    source: '사진: AI 생성 (예시)' },
  html: (d) => { d = NORM.F51(d); return d.mode === 'air' ? f51air(d) : f51photo(d); } },
F52: { name: '뒤로 빠지며 규모 드러내기 (줌아웃 리빌)', len: 5,
  D: { item_image: '', grid: '8x5', hero: 9, count_text: '하루 40건', sub_text: '손으로 처리하던 양', source: '○○센터 9월 접수 기록 (예시)',
    group_labels: [],   // 예: ['월','화','수','목','금'] → 2.0~2.5초에 한 단계 더 빠져 묶음 5개 + 라벨 (그땐 count_text 도 «한 주 200건»처럼)
    mail: { box: '받은 메일함 (예시 화면)', from: 'BUYLIFE · ○○센터', time: '오전 9:12', subject: '교육 신청 관련 문의드립니다', lines: ['안녕하세요, 다음 달 AI 기초 교육을 신청하고 싶습니다.', '참석 인원은 20명이고, 날짜는 언제가 좋을까요?'] } },
  html: (d) => f52(d) },
F53: { name: 'AI가 본 것 표시 (인식 네모 + 확신도)', len: 4.5,
  D: { mode: 'photo', image: 'ph_salad', status: '인식 중… 5개 찾음', label: '재현 화면 (예시)',
    boxes: [   // box = [x, y, 폭, 높이] — 사진을 1920×1080 으로 봤을 때의 자리 · conf 0.6 미만 = 점선 + «확인 필요»
      { name: '샐러드', conf: 0.94, box: [150, 470, 600, 410] },
      { name: '파스타', conf: 0.91, box: [778, 700, 912, 290] },
      { name: '과일', conf: 0.83, box: [1460, 540, 320, 165] },
      { name: '주전자', conf: 0.72, box: [1772, 330, 148, 175] },
      { name: '병', conf: 0.55, box: [380, 100, 125, 285] }],
    table: [['항목', '값'], ['날짜', '2026.9.○'], ['상호', '○○문구'], ['품목', '복사 용지 2상자'], ['금액', '12,000원']],   // 서류 모드(mode:'doc') — 첫 줄 = 머리줄
    doc_status: '서류 읽는 중… 4칸 찾음' },
  html: (d) => { d = NORM.F53(d); return d.mode === 'doc' ? f53doc(d) : f53photo(d); } },
F54: { name: '가림 걷기·빈칸 채우기 (낱말 하나씩 / 내 값 넣기 / 결과 공개)', len: 5,
  D: { mode: 'blank', title: '프롬프트 틀 (예시)', chip: '틀 · 자료실에 있음', hint: '회색 글자는 그대로, 상자만 바꾸세요',
    doc_text: '저는 [역할]입니다.\n[대상]에게 보낼 교육 안내문을 써 주세요.\n조건: [형식]',
    blanks: [['역할', '○○센터 교육 담당자'], ['대상', '어르신 20명'], ['형식', '5줄 이내, 존댓말']], at: [],
    targets: ['10월 20일', '○○센터 2층', '이메일로만'], result_image: 'ph_salad', tease: '과연 결과는?', label: 'AI가 만든 결과', credit: '이미지: AI 생성 (예시)' },
  html: (d) => { d = NORM.F54(d); return d.mode === 'redact' ? f54redact(d) : d.mode === 'reveal' ? f54reveal(d) : f54blank(d); } },
F55: { name: '휴대폰 메시지 재구성 (알림 도착 / 대화방)', len: 5,
  D: { mode: 'notify', icon: 'bell', label: '재구성 화면 (예시)', scene: 'bg_talk', side: 'center',
    notifications: [
      { icon: 'mail', app: '메일 분류', when: '지금', title: '급함 3건 도착 (예시)', body: '답장이 필요한 메일만 골라 두었어요' },
      { icon: 'calendar', app: '일정', when: '지금', title: '내일 10시 강의', body: '준비물 확인: 노트북·충전기·자료 20부' },
      { icon: 'bell', app: '실습 알림', when: '지금', title: '첫 자동 발송 성공!', body: '안내 문자가 예약한 시각에 나갔어요' }],
    room: '○○센터 담당자 (예시)',
    messages: [['other', '09:12', '다음 주 자료를 미리 받을 수 있을까요?'], ['me', '09:15', '네, 오늘 오후에 보내 드릴게요'], ['other', '09:16', '감사합니다! 인원은 20명이에요'], ['me', '09:17', '20부 준비해서 가겠습니다']] },
  html: (d) => { d = NORM.F55(d); return d.mode === 'chat' ? f55chat(d) : f55notify(d); } },
F57: { name: '크레딧 한 장 (출처·도움 주신 분)', len: 5,
  D: { layout_mode: 'full', title: '이 영상에 쓴 것들',
    columns: [['자료 출처', ['○○ 통계 2025 (예시)', '○○기관 보도자료 (예시)', '현장 사진: 직접 촬영']],
      ['AI 도구', ['이미지 생성 도구 (예시)', '음성 합성 도구 (예시)', '자막 정리 도우미 (예시)']],
      ['음악·효과음', ['무료 음원 «○○» (예시)', '효과음 모음 «○○» (예시)']]],
    thanks: '촬영 협조 ○○센터 · 참여 ○○반 수강생 여러분', as_of: '링크는 설명란 · 2026.10.4 확인', consent_checked: true, scene: 'bg_talk',
    thanks_groups: [['촬영 협조', ['○○센터']], ['참여', ['○○반 수강생 여러분']], ['자료 제공', ['○○기관 (예시)']], ['음악', ['무료 음원 «○○» (예시)']]],   // 반쪽 모드(layout_mode:'half')
    thanks_line: '함께해 주셔서 감사합니다' },
  html: (d) => { d = NORM.F57(d); return d.layout_mode === 'half' ? f57half(d) : f57full(d); } },
F58: { name: '예/아니오 판단 나무', len: 5.5,
  D: { title: '이 일, AI에게 맡길까?', case: '예: 매주 같은 보고서',
    questions: ['자주 반복하나?', '규칙이 늘 같은가?', '틀려도 되돌릴 수 있나?'],
    outcomes: ['사람이 한다', '반만 맡긴다', '확인 후 맡긴다', '맡긴다'], icons: ['person', 'half', 'eye', 'robot'],
    path: ['예', '예', '예'] },
  html: (d) => f58tree(NORM.F58(d)) },
F59: { name: '정리 보드 (쪽지 묶기 / 단서 잇기)', len: 5,
  D: { mode: 'affinity', title: 'AI에게 맡길 일 (수강생 의견 · 예시)',
    notes: ['회의록 정리', '메일 답장', '일정 맞추기', '보고서 초안', '자료 찾기', '문자 공지'],
    groups: [['글쓰기', [1, 2, 4]], ['연락', [3, 6]], ['찾기', [5]]], highlight_group: '글쓰기',
    clues: ['질문이 한 줄', '자료 안 붙임', '예시 없음'], culprit: '범인: 맥락 부족' },
  html: (d) => { d = NORM.F59(d); return d.mode === 'clue' ? f59clue(d) : f59affinity(d); } },
  });
})();

// ── r2_D.js ──
// frames/parts/r2_D.js — 맡은 코드: F61, F62, F63, F64, F65 (예비 5개 — 10/4 심화 선정에서 본선 30에 밀린 후보 · 대표 «나머지 다 완성된 거 보여 줘»로 제작)
//   규칙: frames/BUILD_SPEC.md · 사양: research/broadcast_frames2.json · 등장 1회 후 정지 · 색은 전부 변수 · 같은 t → 같은 그림
//   F61 은 «사람만 오린 투명 그림»(맥 내장 사람 인식으로 만든 bg_talk_person.webp·bg_wood_person.webp)을 제목 위에 한 겹 더 얹어 «사람 뒤 글자»를 만든다
(function () {
  const F = globalThis.NDFRAMES, { a, img, esc, browserMock, docLines } = F.helpers;
  F.CSS += `
@keyframes f61in{from{opacity:0;transform:scale(1.12)}to{opacity:1;transform:none}}
`;
  // 예시 장면 → 사람만 오린 그림. 다른 장면·«내 사진»이면 오린 층이 없어 제목이 사람 앞에 보인다(실제 제작 = 배경 제거한 인물 영상을 맨 위에)
  const CUT61 = { bg_talk: 'bg_talk_person.webp', bg_wood: 'bg_wood_person.webp' };
  const dots = '<i style="width:16px;height:16px;border-radius:50%;background:#ff5f57"></i><i style="width:16px;height:16px;border-radius:50%;background:#febc2e"></i><i style="width:16px;height:16px;border-radius:50%;background:#28c840"></i>';
  // 1920×1080 화면(모형·캡처)을 w 폭 칸에 줄여 넣기
  const shot = (x, y, w, inner, anim) => { const s = w / 1920;
    return `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${Math.round(1080 * s)}px;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 20px 50px rgba(0,0,0,.4);${anim || ''}">
      <div style="position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;transform:scale(${s})">${inner}</div></div>`; };
  const photo = (k) => `<div class="ph" style="inset:0;background-image:${img(k)}"></div>`;
  // 흔한 오류 화면 모형(예시 — 무채색 고정)
  const errMock = () => `<div style="position:absolute;inset:0;background:#fff;color:#15171d">
    <div style="height:64px;background:#eef0f4;display:flex;align-items:center;gap:12px;padding:0 24px">${dots}
      <div style="margin-left:24px;flex:1;height:38px;background:#fff;border-radius:10px;font-size:22px;color:#8a8f9c;display:flex;align-items:center;padding:0 18px">example.com/login (예시 화면)</div></div>
    <div style="position:absolute;left:0;right:0;top:64px;bottom:0;background:#f3f4f6;display:flex;align-items:center;justify-content:center">
      <div style="width:1100px;background:#fff;border-radius:28px;box-shadow:0 20px 50px rgba(0,0,0,.15);padding:64px 70px;text-align:center">
        <div style="width:130px;height:130px;border-radius:50%;background:#fde8e8;color:#c62828;font-size:86px;font-weight:900;display:flex;align-items:center;justify-content:center;margin:0 auto">!</div>
        <div style="font-size:84px;font-weight:900;margin-top:34px">세션이 만료되었습니다</div>
        <div style="font-size:62px;color:#6b7280;margin-top:18px">다시 로그인해 주세요</div></div></div></div>`;
  // 처음 보는 프로그램 화면 모형(예시 — AI 대화 도구 · 무채색 고정)
  const chatMock = () => `<div style="position:absolute;inset:0;background:#fff;color:#15171d">
    <div style="position:absolute;left:0;top:0;right:0;height:60px;background:#f3f4f6;border-bottom:2px solid #e5e7eb;display:flex;align-items:center;padding:0 28px;font-size:28px;font-weight:800;color:#374151">AI 도우미 (예시 화면)
      <div style="margin-left:auto;background:#fff;border:2px solid #d1d5db;border-radius:10px;padding:2px 22px;font-size:26px;color:#4b5563">설정</div></div>
    <div style="position:absolute;left:0;top:60px;width:320px;bottom:0;background:#f7f8fa;border-right:2px solid #e5e7eb;padding:26px 22px">
      <div style="background:#15171d;color:#fff;border-radius:12px;padding:14px 18px;font-size:28px;font-weight:800">+ 새 대화</div>
      ${[230, 180, 250, 160, 210, 190, 150, 220].map((w) => `<div style="height:20px;width:${w}px;background:#dfe2e8;border-radius:6px;margin:34px 6px 0"></div>`).join('')}</div>
    <div style="position:absolute;left:360px;top:100px;width:1500px;height:760px">
      <div style="margin-left:auto;width:760px;background:#eef0f4;border-radius:24px;padding:24px 30px;font-size:32px;color:#374151">이번 주 문의 메일을 종류별로 나눠 줘</div>
      <div style="display:flex;gap:24px;margin-top:44px"><div style="flex:none;width:60px;height:60px;border-radius:50%;background:#d9dce2"></div><div style="flex:1">${docLines(7, 1240)}</div></div></div>
    <div style="position:absolute;left:360px;top:900px;width:1500px;height:140px;border:3px solid #d1d5db;border-radius:26px;display:flex;align-items:center;padding:0 34px;font-size:32px;color:#9ca3af">메시지를 입력하세요
      <div style="margin-left:auto;width:80px;height:80px;border-radius:50%;background:#15171d;color:#fff;font-size:40px;display:flex;align-items:center;justify-content:center">↑</div></div></div>`;
  // ▶▶ 대신 그림(글꼴에 따라 이모지로 바뀌는 것 방지)
  const ffw = '<svg width="34" height="26" viewBox="0 0 34 26" style="flex:none;margin-left:12px"><path d="M2 2 L15 13 L2 24 Z M18 2 L31 13 L18 24 Z" fill="currentColor"/></svg>';
  const MONO = "ui-monospace,'SF Mono',Menlo,Consolas,monospace";

  Object.assign(F.FR, {
F61: { name: '인물 뒤 큰 제목 (텍스트 비하인드)', len: 4.5, overlay: true,
  // 순서 = 장면 → 큰 제목 → 사람만 오린 층 → 부제 칩. person_layer: auto = 예시 장면에 맞는 오린 그림(실제 제작 = 배경 제거한 인물 영상, 투명)
  // x·y·size = 제목 자리 — 머리·어깨가 첫 글자 일부만 가리게(장면마다 조절) · color: auto = 장면 밝기로(밝은 벽 = 판색 · 어두운 벽 = 종이색) · paper · accent
  D: { title: '자동화', subtitle: '첫 번째 이야기', color: 'auto', person_layer: 'auto', x: 980, y: 96, size: 300 },
  html: (d, o) => {
    const bgk = (o && o.bg) || d.scene || 'bg_talk';
    const cut = d.person_layer && d.person_layer !== 'auto' ? d.person_layer : (CUT61[bgk] || '');
    const col = d.color === 'paper' ? 'var(--paper)' : d.color === 'accent' ? 'var(--acc)' : 'var(--scene-ink)';
    const x = +d.x || 980, y = +d.y || 96, sz = +d.size || 300;
    return `<div class="a" style="left:${x}px;top:${y}px;white-space:nowrap;font-size:${sz}px;font-weight:900;line-height:1.05;letter-spacing:-0.03em;color:${col};text-shadow:0 10px 40px color-mix(in srgb,var(--deep) 30%,transparent);transform-origin:20% 60%;${a(['f61in', 0, 0.5])}">${esc(d.title)}</div>
    ${cut ? photo(cut) : ''}
    ${d.subtitle ? `<div class="a pan" style="left:${x + Math.round(sz * 1.15)}px;top:${y + Math.round(sz * 1.05) + 6}px;font-size:40px;font-weight:900;padding:10px 26px;border-radius:14px;white-space:nowrap;${a(['popIn', 0.5, 0.3])}">${esc(d.subtitle)}</div>` : ''}`;
  } },
F62: { name: '갈림길 자막 (아는 분은 건너뛰기 · 먼저 보고 오기)', len: 5.5, overlay: true,
  // side: right(기본 — 얼굴 옆 위) · left(왼쪽 위 채널 버그 아래로) · skip 안의 skip_time 글자는 고정폭 숫자로 한 번 «톡»
  // ⛔ 실제로 있는 시각(유튜브 챕터와 같은 시각)·실제 공개된 영상만 — 다시 편집하면 시각을 다시 맞춘다
  D: { question: '설치는 이미 하셨나요?', skip: '예 → 05:20 실습으로', skip_time: '05:20', stay: '처음이면 → 기초 1편 먼저', note: '챕터 목록에도 있어요', side: 'right' },
  html: (d) => {
    const left = d.side === 'left', W = 640, x0 = left ? 96 : 1920 - 96 - W, y0 = left ? 150 : 56;
    const t = String(d.skip_time || ''), sk = String(d.skip || '');
    const tm = `<span style="display:inline-block;font-variant-numeric:tabular-nums;font-size:38px;letter-spacing:.02em;margin:0 8px;${a(['tick', 1.3, 0.3])}">${esc(t)}</span>`;
    const skipHtml = t && sk.includes(t) ? sk.split(t).map(esc).join(tm) : esc(sk) + (t ? tm : '');
    const chip = (bg, ink, html, at) => `<div style="height:80px;border-radius:14px;background:${bg};color:${ink};font-size:32px;font-weight:900;display:flex;align-items:center;padding:0 24px;white-space:nowrap;${a(['wipeR', at, 0.4])}">${html}</div>`;
    return `<div class="a" style="left:${x0}px;top:${y0}px;width:${W}px;background:color-mix(in srgb,var(--card) 95%,transparent);color:var(--ink);border-radius:18px;box-shadow:0 18px 40px rgba(0,0,0,.28);padding:24px 28px 18px;${a(['downIn', 0, 0.3])}">
      <div style="font-size:36px;font-weight:900;line-height:1.25;${a(['fadeIn', 0.3, 0.4])}">${esc(d.question)}</div>
      <div style="position:relative;margin-top:18px;padding-left:56px;display:grid;gap:16px">
        <svg style="position:absolute;left:0;top:0;overflow:visible" width="56" height="176"><path d="M14 -6 V136 M14 40 H46 M38 31 L47 40 L38 49 M14 136 H46 M38 127 L47 136 L38 145" fill="none" style="stroke:var(--ink2);--len:420;${a(['draw', 0.7, 0.6])}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="420"/></svg>
        ${chip('var(--acc)', 'var(--acc-ink)', `${skipHtml}${ffw}`, 0.8)}
        ${chip('var(--navy)', 'var(--panel-ink)', esc(d.stay), 1.0)}
      </div>
      ${d.note ? `<div style="margin-top:12px;font-size:22px;color:var(--sub);text-align:right;${a(['fadeIn', 1.5, 0.3])}">${esc(d.note)}</div>` : ''}</div>`;
  } },
F63: { name: '표 행·열 짚기 (스프레드시트 하이라이트)', len: 4.5,
  // 열 → 행 → 교차 칸 → 수식 순서로 짚음(표 읽는 순서 자체를 보여 줌). col = 목표 열 번호(1 = A) · row = 시트 줄 번호(1 = 머리 줄)
  // 표는 재현(head·rows) — 실제 캡처를 쓸 땐 제작 때 칸 위치를 캡처에 맞춘다 · 숫자·이름은 전부 예시
  D: { title: '지점별 매출 (예시)', head: ['지점', '담당', '금액', '건수', '비고'], widths: [330, 250, 330, 220, 390],
    rows: [['북부점', '김○○', '120,000', '12', ''], ['남부점', '이○○', '180,000', '18', '신규'], ['동부점', '박○○', '95,000', '9', ''], ['서부점', '최○○', '210,000', '21', '행사'],
      ['중앙점', '정○○', '160,000', '16', ''], ['역앞점', '강○○', '145,000', '14', ''], ['시장점', '조○○', '190,000', '19', '재주문'], ['공단점', '윤○○', '140,000', '13', ''], ['합계', '', '1,240,000', '122', '']],
    col: 3, row: 10, col_label: 'C열 · 금액', formula: '=SUM(C2:C9)', value_note: '합계 1,240,000 (예시)' },
  html: (d) => {
    const X0 = 160, Y0 = 196, G = 80, HH = 48, RH = 62, ws = d.widths, nC = d.head.length, LET = 'ABCDEFGHIJ';
    const off = (i) => G + ws.slice(0, i).reduce((s, w) => s + w, 0);
    const W = off(nC), nR = d.rows.length + 1, H = HH + nR * RH;
    const ci = Math.min(Math.max(+d.col || 1, 1), nC) - 1, ri = Math.min(Math.max(+d.row || 1, 1), nR);
    const cx = X0 + off(ci), cw = ws[ci], ry = Y0 + HH + (ri - 1) * RH;
    const num = (s) => /^[\d,.\-%]+$/.test(String(s).trim()) && String(s).trim() !== '';
    const right = d.head.map((_, i) => d.rows.filter((r) => num(r[i])).length > d.rows.length / 2);
    const gut = (txt, last) => `<div style="position:absolute;left:0;top:0;width:${G}px;height:100%;background:var(--paper-deep);color:var(--sub);font-size:24px;display:flex;align-items:center;justify-content:center;border-right:2px solid var(--line)">${txt}</div>`;
    const rowHtml = (cells, n, head) => `<div style="position:relative;height:${RH}px;border-top:2px solid var(--line);${head ? 'background:color-mix(in srgb,var(--paper-deep) 55%,var(--card))' : ''}">${gut(n)}${cells.map((c, i) => `<div style="position:absolute;left:${off(i)}px;width:${ws[i]}px;top:0;height:100%;display:flex;align-items:center;justify-content:${head ? 'center' : right[i] ? 'flex-end' : 'flex-start'};padding:0 22px;font-size:${head ? 30 : 32}px;font-weight:${head || n === nR ? 900 : 600};font-variant-numeric:tabular-nums;border-right:2px solid var(--line);white-space:nowrap">${esc(c)}</div>`).join('')}</div>`;
    const letters = `<div style="position:relative;height:${HH}px;background:var(--paper-deep)">${gut('')}${d.head.map((_, i) => `<div style="position:absolute;left:${off(i)}px;width:${ws[i]}px;top:0;height:100%;display:flex;align-items:center;justify-content:center;font-size:24px;color:${i === ci ? 'var(--ink)' : 'var(--sub)'};font-weight:${i === ci ? 900 : 700};border-right:2px solid var(--line)">${LET[i]}</div>`).join('')}</div>`;
    const bx = X0 + (ci === nC - 1 ? off(0) : off(nC - 1)) + 14, by = Math.max(Y0 + HH + RH + 6, ry - 4 * RH + 6);   // 말풍선 = 마지막 열(비고) 위 · 목표 줄 4칸 위(숫자 칸을 가리지 않게)
    return `<div class="a" style="inset:0;background:var(--paper)"></div>
    <div class="a" style="right:160px;top:104px;font-size:30px;font-weight:800;color:var(--sub);${a(['fadeIn', 0, 0.3])}">${esc(d.title)}</div>
    <div class="a" style="left:${X0}px;top:${Y0}px;width:${W}px;height:${H}px;background:var(--card);border:2px solid var(--line);border-top:0;box-shadow:0 14px 34px rgba(0,0,0,.10);overflow:hidden;${a(['fadeIn', 0, 0.3])}">
      ${letters}${rowHtml(d.head, 1, true)}${d.rows.map((r, j) => rowHtml(r, j + 2, false)).join('')}</div>
    <div class="a" style="left:${cx}px;top:${Y0}px;width:${cw}px;height:${H}px;background:color-mix(in srgb,var(--acc) 18%,transparent);transform-origin:top;${a(['growY', 0.3, 0.5])}"></div>
    <div class="a" style="left:${cx}px;top:${Y0 - 66}px;width:${cw}px;text-align:center;${a(['popIn', 0.3, 0.35])}">
      <span class="chip" style="font-size:30px;padding:8px 24px">${esc(d.col_label)}</span>
      <div style="width:0;height:0;margin:2px auto 0;border:10px solid transparent;border-top-color:var(--acc)"></div></div>
    <div class="a" style="left:${X0}px;top:${ry}px;width:${W}px;height:${RH}px;background:color-mix(in srgb,var(--acc) 12%,transparent);transform-origin:left;${a(['growX', 0.8, 0.5])}"></div>
    <div class="a" style="left:${cx - 3}px;top:${ry - 3}px;width:${cw + 6}px;height:${RH + 6}px;border:5px solid var(--acc);border-radius:6px;${a(['tick', 1.3, 0.3])}"></div>
    <svg class="a" style="left:0;top:0" width="1920" height="1080"><path d="M${ci === nC - 1 ? cx + 6 : cx + cw - 6} ${ry + 4} L${bx + 40} ${by + 86}" style="stroke:var(--acc);--len:300;${a(['draw', 1.4, 0.3])}" stroke-width="5" fill="none" stroke-dasharray="300" stroke-linecap="round"/></svg>
    <div class="a card" style="left:${bx}px;top:${by}px;padding:20px 30px;font-size:40px;font-weight:900;white-space:nowrap;border:4px solid var(--acc);${a(['popIn', 1.4, 0.35])}">${esc(d.value_note)}</div>
    <div class="a" style="left:${X0}px;top:92px;height:64px;display:flex;align-items:stretch;border-radius:12px;overflow:hidden;box-shadow:0 10px 24px rgba(0,0,0,.18);${a(['leftIn', 1.6, 0.4])}">
      <span style="background:var(--panel-mid);color:var(--panel-ink);font-style:italic;font-size:28px;font-weight:800;padding:0 18px;display:flex;align-items:center">fx</span>
      <span style="background:var(--navy);color:var(--panel-ink);font-family:${MONO};font-size:32px;font-weight:700;padding:0 26px;display:flex;align-items:center">${esc(d.formula)}</span></div>`;
  } },
F64: { name: '중간 점검 (이 화면이면 정상 / 이렇게 보이면 ○○)', len: 5.5, overlay: true,
  // 원본 장면을 흐리게 덮고 «정상 화면(큰 칸) vs 흔한 오류(작은 칸)» — ✓·✕ 기호와 칸 크기로도 구분(색만으로 구분 안 함) · 정상=초록·오류=빨강은 의미 고정색(ok·no)
  // ok_image·error_image = 실제 캡처(비우면 예시 모형) · check_points = 정상 화면 안 확인 자리(화면 1920×1080 기준, 최대 2) · 실제 제작 땐 흐림을 영상 층에서
  D: { step: '중간 점검 2/4', title: '여기까지 이렇게 보이나요?', ok_label: '이러면 정상', err_label: '이렇게 보이면', ok_image: '', error_image: '',
    check_points: [[1795, 128], [346, 222]], fix: ['→ 로그아웃 후 다시 로그인', '→ 03:10 다시 보기'], env: '기준: 노트북 · 웹 브라우저 · 무료 요금제 · 2026.10 녹화 (예시)' },
  html: (d) => {
    const OX = 96, OY = 164, OW = 1000, s = OW / 1920, EX = 1184, EY = 164, EW = 640, EH = 360;
    const pts = (d.check_points || []).slice(0, 2);
    const label = (x, y, bg, sym, txt, at) => `<div class="a" style="left:${x}px;top:${y}px;background:${bg};color:#fff;font-size:30px;font-weight:900;padding:8px 22px;border-radius:999px;box-shadow:0 8px 20px rgba(0,0,0,.3);white-space:nowrap;${a(['popIn', at, 0.3])}">${sym} ${esc(txt)}</div>`;
    return `<div class="a" style="inset:0;backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);background:color-mix(in srgb,var(--navy) 62%,transparent);${a(['fadeIn', 0, 0.4])}"></div>
    <div class="a" style="left:${OX}px;top:56px;display:flex;align-items:center;gap:22px;white-space:nowrap;${a(['downIn', 0.1, 0.35])}">
      <span class="chip" style="font-size:28px">${esc(d.step)}</span>
      <span style="font-size:44px;font-weight:900;color:var(--panel-ink)">${esc(d.title)}</span></div>
    ${shot(OX, OY, OW, d.ok_image ? photo(d.ok_image) : browserMock(), a(['upIn', 0.4, 0.5]))}
    ${label(OX + 20, OY - 26, 'var(--ok)', '✓', d.ok_label, 0.6)}
    ${pts.map(([x, y], i) => { const cx = OX + x * s, cy = OY + y * s, t = 0.9 + i * 0.2;
      return `<div class="a" style="left:${cx - 42}px;top:${cy - 42}px;width:84px;height:84px;border-radius:50%;border:6px solid var(--acc);box-shadow:0 0 0 3px rgba(0,0,0,.25);${a(['tick', t, 0.3])}"></div>
      <div class="a" style="left:${cx + 24}px;top:${cy + 22}px;width:40px;height:40px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:24px;font-weight:900;display:flex;align-items:center;justify-content:center;${a(['popIn', t + 0.1, 0.25])}">${i + 1}</div>`; }).join('')}
    ${shot(EX, EY, EW, d.error_image ? photo(d.error_image) : errMock(), a(['upIn', 1.5, 0.5]))}
    ${label(EX + 20, EY - 26, 'var(--no)', '✕', d.err_label, 1.7)}
    <div class="a" style="left:${EX}px;top:${EY + EH + 26}px;width:${EW}px;font-size:30px;font-weight:800;line-height:1.5;color:var(--panel-ink);${a(['fadeIn', 2.0, 0.4])}">${(d.fix || []).slice(0, 2).map((x) => `<div>${esc(x)}</div>`).join('')}</div>
    <div class="a" style="left:${OX}px;top:${OY + Math.round(1080 * s) + 22}px;font-size:22px;color:var(--panel-sub);${a(['fadeIn', 2.2, 0.3])}">${esc(d.env)}</div>`;
  } },
F65: { name: '화면 구역 지도 (처음 보는 프로그램)', len: 5,
  // 정지 화면 액자 + 구역 상자(점선·번호, 최대 5) + 오른쪽 범례 — 구역을 0.45초 간격으로 하나씩 켬(한꺼번에 X) · 구역 구분은 번호로(강조색 하나만)
  // zones = [x, y, 폭, 높이, 이름, 한 줄 설명] — 좌표는 화면(1920×1080) 기준 · image = 실제 캡처(비우면 예시 모형)
  D: { title: '처음 보는 화면 — 네 구역만 알면 됩니다', image: '',
    zones: [[0, 60, 320, 1020, '대화 목록', '지난 대화를 다시 열기'], [360, 90, 1500, 780, '답 영역', 'AI 답이 여기에 나옴'], [360, 900, 1500, 140, '입력창', '여기에 지시를 씀'], [1640, 0, 280, 60, '설정', '말투·언어 바꾸기']] },
  html: (d) => {
    const FX = 64, FY = 136, S = 0.68, FW = Math.round(1920 * S), FH = Math.round(1080 * S), LX = FX + FW + 40, LW = 1920 - 64 - LX;
    const zs = (d.zones || []).slice(0, 5), t0 = (i) => 0.3 + i * 0.45;
    const numDot = (n, sz, fs) => `<span style="flex:none;width:${sz}px;height:${sz}px;border-radius:50%;background:var(--acc);color:var(--acc-ink);font-size:${fs}px;font-weight:900;display:inline-flex;align-items:center;justify-content:center">${n}</span>`;
    return `<div class="a" style="inset:0;background:var(--deep)"></div>
    <div class="a" style="left:${FX}px;top:52px;font-size:40px;font-weight:900;color:var(--panel-ink);white-space:nowrap;${a(['fadeIn', 0, 0.3])}">${esc(d.title)}</div>
    ${shot(FX, FY, FW, d.image ? photo(d.image) : chatMock(), a(['fadeIn', 0, 0.3]))}
    <div class="a" style="left:${FX}px;top:${FY}px;width:${FW}px;height:${FH}px;border-radius:14px;background:rgba(0,0,0,.25);${a(['fadeIn', 0, 0.3])}"></div>
    ${zs.map((z, i) => { const [x, y, w, h] = z, zx = FX + x * S, zy = FY + y * S, t = t0(i);
      return `<div class="a" style="left:${zx + 3}px;top:${zy + 3}px;width:${w * S - 6}px;height:${h * S - 6}px;border:4px dashed var(--acc);border-radius:10px;background:color-mix(in srgb,var(--acc) 8%,transparent);${a(['wipeR', t, 0.3])}"></div>
      <div class="a" style="left:${zx - 16}px;top:${zy - 16}px;${a(['popIn', t + 0.1, 0.3])}">${numDot(i + 1, 48, 28)}</div>`; }).join('')}
    <div class="a" style="left:${LX}px;top:${FY}px;width:${LW}px;height:${FH}px;background:color-mix(in srgb,var(--navy) 92%,transparent);border:2px solid color-mix(in srgb,var(--panel-ink) 12%,transparent);border-radius:18px;padding:34px 30px;color:var(--panel-ink);${a(['fadeIn', 0, 0.3])}">
      <div style="font-size:24px;font-weight:800;color:var(--panel-sub);margin-bottom:10px">구역 이름</div>
      ${zs.map((z, i) => `<div style="display:flex;gap:16px;align-items:flex-start;margin-top:26px;${a(['leftIn', t0(i) + 0.15, 0.35])}">${numDot(i + 1, 44, 26)}
        <div><div style="font-size:32px;font-weight:900;line-height:1.25">${esc(z[4])}</div><div style="font-size:24px;font-weight:700;color:var(--panel-sub);margin-top:4px;line-height:1.35">${esc(z[5] || '')}</div></div></div>`).join('')}</div>`;
  } },
  });
})();
