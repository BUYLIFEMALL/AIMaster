/* 색 맞춤 — 영상 한 장면에서 배경색·옷 색을 뽑아 인서트 틀 색(판·강조·종이·글자)을 정한다.
 *
 *  대표 요구(2026-10-04): «중요한 건 영상 배경·옷에 맞게 색깔 조정».
 *  규칙 = 10/1 병원협회 때 대표가 승인한 방식(kha-edit1 cutlist.py SCENES):
 *    «카드 강조색을 배경·인물에 맞춘다 — 나무 벽=호박 갈색, 정장=네이비, 넥타이=버건디».
 *    → 강조색 = 장면에 «이미 있는» 색 중 더 또렷한 것(배경 vs 옷), 판(어두운 바탕) = 나머지 하나를 깊게.
 *    → 둘 다 무채색(흰 벽·검정 옷 등)이면 연구소 기본색(남색 판 + 호박색 강조).
 *  글자 대비는 계산으로 보장: 판 위 글자 ≥ 7, 강조 위 글자 ≥ 4.5, 강조 대 판 ≥ 3.
 *
 *  일반 스크립트·ES 모듈 양쪽에서 쓸 수 있게 globalThis.NDPALETTE 에 붙인다(import/export 없음).
 *    NDPALETTE.fromScene(img|video|canvas) → { pal, scene, why }
 *    NDPALETTE.brand() · NDPALETTE.fromColors('#panel', '#accent') · NDPALETTE.toVars(pal)
 */
(function (G) {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ── 색 변환 ──
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    if (!s) return [l * 255, l * 255, l * 255].map(Math.round);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((x) => Math.round(x * 255));
  }
  const hex = ([r, g, b]) => '#' + [r, g, b].map((x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
  const unhex = (s) => { s = String(s).replace('#', ''); if (s.length === 3) s = s.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); };
  const H = (h, s, l) => hex(hsl2rgb(h, clamp(s, 0, 1), clamp(l, 0, 1)));
  function lum(c) { const [r, g, b] = (typeof c === 'string' ? unhex(c) : c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
  function contrast(a, b) { const A = lum(a), B = lum(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); }

  // ── 우리말 색 이름(설명용) ──
  function nameOf(h, s, l) {
    if (s < 0.12 || l < 0.08 || l > 0.94) return l > 0.8 ? '흰색' : l < 0.22 ? '검정' : '회색';
    if (s < 0.22 && l > 0.6) return '밝은 회색';     // 채도 낮은 밝은 색(예: #cfbbbc)을 «밝은 빨강»이라 부르던 것 바로잡기(10/4 받는 AI 시험 지적)
    const n = h < 15 || h >= 345 ? '빨강' : h < 40 ? '주황·갈색' : h < 65 ? '노랑' : h < 90 ? '연두' : h < 150 ? '초록' : h < 190 ? '청록' : h < 210 ? '하늘' : h < 245 ? '파랑·남색' : h < 290 ? '보라' : h < 330 ? '자주' : '분홍';
    return (l < 0.3 ? '어두운 ' : l > 0.72 ? '밝은 ' : '') + n;
  }

  // ── 장면 읽기: 작은 캔버스(192×108)에 그려 영역별 대표색 ──
  function pixelsOf(src) {
    const W = 192, Hh = 108;
    const c = (G.document && G.document.createElement) ? G.document.createElement('canvas') : null;
    if (!c) throw new Error('canvas 없음');
    c.width = W; c.height = Hh;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0, W, Hh);
    return { d: x.getImageData(0, 0, W, Hh).data, W, H: Hh };
  }
  // 영역 안 픽셀 중 «색이 있는» 쪽의 대표 색. 자막(아주 밝음)·그늘(아주 어두움)·피부색은 뺀다(옷 영역).
  function dominant(P, rect, { skin = false } = {}) {
    const { d, W } = P, bins = new Float64Array(36), px = [];
    let wsum = 0, csum = 0, lsum = 0, n = 0;
    for (let y = rect[1]; y < rect[3]; y++) for (let xx = rect[0]; xx < rect[2]; xx++) {
      const i = (y * W + xx) * 4, [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]);
      if (l > 0.93 || l < 0.04) continue;                                   // 흰 자막·검은 그늘
      if (skin && h >= 5 && h <= 45 && s >= 0.18 && s <= 0.7 && l >= 0.3 && l <= 0.85) continue;   // 얼굴·손
      const chroma = s * (1 - Math.abs(2 * l - 1));
      px.push([h, s, l, chroma]); lsum += l; n++; csum += chroma;
      bins[Math.floor(h / 10) % 36] += chroma; wsum += chroma;
    }
    if (!n) return { neutral: true, h: 0, s: 0, l: 0.5, share: 0, name: '알 수 없음' };
    const avgC = csum / n, avgL = lsum / n;
    if (avgC < 0.06) return { neutral: true, h: 0, s: 0, l: avgL, share: 0, name: nameOf(0, 0, avgL), hex: H(0, 0, avgL) };
    let best = 0, bv = -1;   // 이웃 칸까지 합친 가장 큰 색상 묶음
    for (let k = 0; k < 36; k++) { const v = bins[(k + 35) % 36] * 0.5 + bins[k] + bins[(k + 1) % 36] * 0.5; if (v > bv) { bv = v; best = k; } }
    const hc = best * 10 + 5, near = px.filter((p) => { const dh = Math.abs(((p[0] - hc + 540) % 360) - 180); return dh <= 20 && p[1] > 0.08; });
    const cnt = near.length || 1;
    // 색상 평균은 원 위에서(빨강 0°/360° 경계)
    let sx = 0, sy = 0, ss = 0, sl = 0;
    near.forEach(([h, s, l]) => { sx += Math.cos(h * Math.PI / 180); sy += Math.sin(h * Math.PI / 180); ss += s; sl += l; });
    const h = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360, s = ss / cnt, l = sl / cnt;
    return { neutral: false, h, s, l, share: near.length / n, strength: s * (near.length / n), name: nameOf(h, s, l), hex: H(h, s, l) };
  }
  function readScene(src) {
    const P = pixelsOf(src), W = P.W, Hh = P.H, R = (x0, y0, x1, y1) => [Math.round(x0 * W), Math.round(y0 * Hh), Math.round(x1 * W), Math.round(y1 * Hh)];
    // 배경 = 위쪽 띠 + 양옆 띠(가운데 인물·아래 자막 자리 제외)
    const top = dominant(P, R(0, 0, 1, 0.28)), left = dominant(P, R(0, 0.28, 0.16, 0.72)), right = dominant(P, R(0.84, 0.28, 1, 0.72));
    const parts = [top, left, right].filter((p) => !p.neutral).sort((a, b) => b.strength - a.strength);
    const bgL = (top.l * 2 + left.l + right.l) / 4;
    const bg = parts[0] ? { ...parts[0], l: parts[0].l, bgL } : { ...top, neutral: true, bgL, name: nameOf(0, 0, bgL) };
    // 옷 = 화면 아래 가운데(몸통) — 얼굴·손 피부색과 흰 자막은 뺌
    const cloth = dominant(P, R(0.34, 0.66, 0.66, 0.9), { skin: true });
    // 위쪽 넓은 띠(큰 제목이 놓이는 자리)의 평균 색 — 판 없이 영상 위에 바로 쓰는 글자색(--scene-ink) 고르기용
    const [ux0, uy0, ux1, uy1] = R(0.04, 0.04, 0.96, 0.42); let ur = 0, ug = 0, ub = 0, un = 0;
    for (let y = uy0; y < uy1; y++) for (let x = ux0; x < ux1; x++) { const i = (y * W + x) * 4; ur += P.d[i]; ug += P.d[i + 1]; ub += P.d[i + 2]; un++; }
    const up = un ? [ur / un, ug / un, ub / un].map(Math.round) : [128, 128, 128];
    return { bg, cloth, bgL, up };
  }

  // ── 팔레트 만들기 ──
  const BRAND = { panel: '#0f1d3a', panel2: '#16294f', deep: '#0b1224', panelMid: '#3a5185', panelInk: '#ffffff', panelSub: '#c9d3ea',
    acc: '#ffb020', accInk: '#1b1300', acc2: '#2f6bff', accSoft1: '#fff7e6', accSoft2: '#ffe7b8',
    paper: '#f6f4ef', paperDeep: '#e7e3d9', card: '#ffffff', ink: '#15171d', ink2: '#30343c', sub: '#6b7280', line: '#cfd4dc', ok: '#1f9d6b', no: '#e5484d', warn: '#e9a400' };   // ok·no·warn = 의미가 고정인 색(판정·변경 표시) — 장면 색으로 안 바꿈
  function build(panH, panS, accH, accS, meta) {
    // 판이 따뜻한 색(빨강~노랑·갈색)이면 탁해 보임 → 채도를 낮춰 «따뜻한 숯색»으로(10/4 비교판 확인)
    if (panH < 70 || panH >= 330) panS = Math.min(panS, 0.1);
    // 강조가 형광처럼 튀지 않게: 전체 상한 0.75, 연두·초록(55~170°)은 0.6
    accS = Math.min(accS, accH >= 55 && accH <= 170 ? 0.6 : 0.75);
    const panel = H(panH, panS, 0.15), deep = H(panH, panS * 0.9, 0.09);
    let accL = 0.58, acc = H(accH, accS, accL);
    while (contrast(acc, panel) < 3.2 && accL < 0.8) { accL += 0.03; acc = H(accH, accS, accL); }   // 판 위에서 또렷하게
    const accInk = contrast(acc, '#111111') >= 4.5 ? H(accH, 0.6, 0.08) : '#ffffff';
    const pal = {
      panel, panel2: H(panH, panS, 0.22), deep, panelMid: H(panH, panS * 0.8, 0.36), panelInk: '#ffffff', panelSub: H(panH, 0.35, 0.84),
      acc, accInk, acc2: H(panH, clamp(panS + 0.3, 0.45, 0.75), 0.48), accSoft1: H(accH, 0.9, 0.96), accSoft2: H(accH, 0.85, 0.88),
      paper: H(panH, 0.2, 0.96), paperDeep: H(panH, 0.16, 0.89), card: H(panH, 0.3, 0.995), ink: H(panH, 0.3, 0.1), ink2: H(panH, 0.12, 0.24),
      sub: H(panH, 0.08, 0.42), line: H(panH, 0.12, 0.82), ok: BRAND.ok, no: BRAND.no, warn: BRAND.warn,
    };
    // 대비 안전장치(계산으로 확인 — 못 맞추면 기본값으로)
    if (contrast(pal.panelInk, pal.panel) < 7) pal.panel = H(panH, panS, 0.11);
    if (contrast(pal.ink, pal.paper) < 7) pal.ink = '#15171d';
    if (contrast(pal.sub, pal.paper) < 4.5) pal.sub = H(panH, 0.08, 0.36);
    pal.meta = meta || {};
    pal.check = { panelText: +contrast(pal.panelInk, pal.panel).toFixed(1), accOnPanel: +contrast(pal.acc, pal.panel).toFixed(1),
      accText: +contrast(pal.accInk, pal.acc).toFixed(1), paperText: +contrast(pal.ink, pal.paper).toFixed(1) };
    return pal;
  }
  function fromScene(src) {
    const sc = readScene(src), bg = sc.bg, cl = sc.cloth;
    const bgC = !bg.neutral && bg.s >= 0.15 ? bg : null, clC = !cl.neutral && cl.s >= 0.15 ? cl : null;
    let pal, why;
    if (!bgC && !clC) {
      pal = { ...BRAND, meta: { mode: 'auto-brand' } }; pal.check = { panelText: +contrast(BRAND.panelInk, BRAND.panel).toFixed(1), accOnPanel: +contrast(BRAND.acc, BRAND.panel).toFixed(1), accText: +contrast(BRAND.accInk, BRAND.acc).toFixed(1), paperText: +contrast(BRAND.ink, BRAND.paper).toFixed(1) };
      why = `배경(${bg.name})·옷(${cl.name}) 모두 무채색 → 연구소 기본색(남색 판 + 호박색 강조)`;
    } else {
      // 더 또렷한 쪽 = 강조, 나머지 = 판(무채색이면 강조와 같은 색 계열의 깊은 판)
      const accFrom = !clC ? 'bg' : !bgC ? 'cloth' : (bgC.strength > clC.strength * 1.15 ? 'bg' : 'cloth');
      const A = accFrom === 'bg' ? bgC : clC, O = accFrom === 'bg' ? clC : bgC;
      const panH = O ? O.h : 222;                      // 판: 다른 쪽 색을 깊게(없으면 기본 남색 계열)
      const panFrom = O ? (accFrom === 'bg' ? 'cloth' : 'bg') : 'brand';
      const panS = O ? clamp(0.18 + O.s * 0.45, 0.2, 0.5) : 0.42;
      pal = build(panH, panS, A.h, clamp(A.s * 1.2, 0.5, 0.88), { mode: 'auto', accFrom, panFrom, bg: bg.name, cloth: cl.name });
      const warm = O && (O.h < 70 || O.h >= 330);
      why = `강조 = ${accFrom === 'bg' ? '배경' : '옷'}의 ${A.name}` + ` · 판 = ${O ? (warm ? '따뜻한 숯색(' + (panFrom === 'bg' ? '배경' : '옷') + '의 ' + O.name + ' 계열)' : (panFrom === 'bg' ? '배경' : '옷') + '의 ' + O.name + '을 깊게') : '기본 남색'}` + ` (배경 ${bg.name} · 옷 ${cl.name})`;
    }
    pal.sceneInk = contrast(pal.panel, sc.up) >= contrast(pal.paper, sc.up) ? pal.panel : pal.paper;   // 영상 위에 판 없이 바로 쓰는 큰 글자(F61) — 위쪽 띠 평균색과 대비가 큰 쪽(밝은 벽 = 판색 · 어두운 벽 = 종이색)
    return { pal, scene: sc, why };
  }
  function brand() { return { ...BRAND, meta: { mode: 'brand' } }; }
  function fromColors(panelHex, accHex) {
    const [ph, ps] = rgb2hsl(...unhex(panelHex)), [ah, as] = rgb2hsl(...unhex(accHex));
    const p = build(ph, clamp(ps, 0.15, 0.6), ah, clamp(as, 0.4, 0.95), { mode: 'manual', panel: panelHex, acc: accHex });
    p.acc = accHex; p.accInk = contrast(accHex, '#111111') >= 4.5 ? '#141414' : '#ffffff';   // 고른 색은 그대로 존중
    return p;
  }
  const VARS = { panel: '--navy', panel2: '--navy2', deep: '--deep', panelMid: '--panel-mid', panelInk: '--panel-ink', panelSub: '--panel-sub',
    acc: '--acc', accInk: '--acc-ink', acc2: '--acc2', accSoft1: '--acc-soft1', accSoft2: '--acc-soft2', paper: '--paper', paperDeep: '--paper-deep',
    card: '--card', ink: '--ink', ink2: '--ink2', sub: '--sub', line: '--line', ok: '--ok', no: '--no', warn: '--warn', sceneInk: '--scene-ink' };
  function toVars(pal) { const o = {}; for (const k in VARS) if (pal[k]) o[VARS[k]] = pal[k]; return o; }
  // 팔레트에 없는 변수는 지워서 틀 기본값으로(앞 장면의 --scene-ink 가 남지 않게)
  function apply(el, pal) { const v = toVars(pal || BRAND); for (const k of Object.values(VARS)) { if (v[k]) el.style.setProperty(k, v[k]); else el.style.removeProperty(k); } }

  G.NDPALETTE = { fromScene, readScene, brand, fromColors, toVars, apply, contrast, BRAND, VARS, nameOf };
})(typeof globalThis !== 'undefined' ? globalThis : window);
