// 편집 효과 사전 /edit/ — 갈래 C(키프레임·화면 움직임) 라이브 견본 6장: C01 C02 C11 C12 C13 C21
// 계약: live/README.md — register(P, H) · init(stage, H) → (t) => 그림. 모든 그림은 t(초)만 보고 그린다(되감기 가능).
// 그림 파일: 같은 사이트 media/ 의 정지 그림 2장(정면 터미널 농장 · 뮌헨 마리엔 광장 옛 사진)만 다시 씀(용량 0).
// ⚠ 사이트 실행기의 ▶ 단추가 무대 전체를 덮으므로(누르기 = 재생/멈춤) 무대 안에는 누르는 칩·끌기 손잡이를 두지 않는다.
//    그래서 C02(이징 종류)·C21(곡선 손잡이)는 4초마다 저절로 바뀌는 시연(L = 12초)으로 만든다.

export const FONTS = [];   // 사이트 Pretendard 만 씀

const IMG_TFF = new URL('../media/still_C_tff_20261010.jpg', import.meta.url).href;
const IMG_EUW = new URL('../media/still_C_euw_20261010.jpg', import.meta.url).href;
const STILL_TFF = 'media/still_C_tff_20261010.jpg';
const STILL_EUW = 'media/still_C_euw_20261010.jpg';

const YEL = '#FFD400', RED = '#E8442E', INK = '#0f172a';

export function register(P, H) {
  const { clamp, lerp, ease } = H;
  const win = (t, a, b) => clamp((t - a) / (b - a));
  const eo = ease.out, eio = ease.inOut, ein = ease.in;
  const css = (o) => Object.entries(o).map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v}`).join(';');
  const FONT = H.FONT || "Pretendard, 'Apple SD Gothic Neo', sans-serif";

  // 공용: 꽉 찬 배경 그림
  function cover(parent, src, extra) {
    const box = H.el('div', { style: css({ position: 'absolute', inset: '0', overflow: 'hidden' }) }, parent);
    const im = H.el('img', { src, alt: '', decoding: 'async', draggable: 'false',
      style: css(Object.assign({ position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', objectFit: 'cover', display: 'block' }, extra || {})) }, box);
    return { box, im };
  }
  // 공용: 숫자판(왼쪽 위)
  function plate(parent, style) {
    return H.el('div', { style: css(Object.assign({ position: 'absolute', left: '2.2cqw', top: '2.2cqw', padding: '0.7cqw 1.4cqw', borderRadius: '1.2cqw',
      background: 'rgba(15,23,42,.82)', color: '#fff', fontFamily: FONT, fontSize: '4.2cqw', fontWeight: '800', letterSpacing: '-.02em', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }, style || {})) }, parent);
  }
  // 공용: 사진 카드(흰 테두리·둥근 모서리·그림자)
  function photoCard(parent, wCqw) {
    const card = H.el('div', { style: css({ position: 'absolute', left: '0', top: '0', width: wCqw + 'cqw', aspectRatio: '16 / 9', boxSizing: 'border-box',
      border: '0.8cqw solid #fff', borderRadius: '1.4cqw', overflow: 'hidden', boxShadow: '0 1.2cqw 3cqw rgba(0,0,0,.45)', background: '#ddd', willChange: 'transform, opacity' }) }, parent);
    H.el('img', { src: IMG_EUW, alt: '', decoding: 'async', draggable: 'false', style: css({ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }) }, card);
    return card;
  }
  // 공용: 아래 띠 미니 타임라인(0~L초 눈금 · ◆ · 빨간 재생선) — 글자는 휴대폰(무대 약 300px)에서도 9px 이상(≥3cqw)
  function timeline(parent, L, keys, opt) {
    const o = Object.assign({ h: 13, between: '' }, opt || {});
    const band = H.el('div', { style: css({ position: 'absolute', left: '0', right: '0', bottom: '0', height: o.h + 'cqw', background: 'rgba(10,14,24,.8)', fontFamily: FONT, color: '#e2e8f0' }) }, parent);
    const L0 = 7, R0 = 93, TY = o.h * 0.5;            // 가로 7~93cqw · 선 높이
    const x = (s) => L0 + (R0 - L0) * (s / L);
    H.el('div', { style: css({ position: 'absolute', left: L0 + 'cqw', width: (R0 - L0) + 'cqw', top: (TY - 0.2) + 'cqw', height: '0.4cqw', background: 'rgba(255,255,255,.4)', borderRadius: '1cqw' }) }, band);
    for (let s = 0; s <= L + 1e-6; s += 1) {
      H.el('div', { style: css({ position: 'absolute', left: (x(s) - 0.15) + 'cqw', top: (TY - 1) + 'cqw', width: '0.3cqw', height: '2cqw', background: 'rgba(255,255,255,.6)' }) }, band);
      H.text(band, s === 0 ? '0' : `${s}초`, { position: 'absolute', left: x(s) + 'cqw', top: (TY + 1.4) + 'cqw', transform: 'translateX(-50%)', fontSize: '2.7cqw', fontWeight: '700', color: '#a5b4c8', whiteSpace: 'nowrap' });
    }
    if (keys.length >= 2 && o.between) {
      H.el('div', { style: css({ position: 'absolute', left: x(keys[0].t) + 'cqw', width: (x(keys[1].t) - x(keys[0].t)) + 'cqw', top: (TY - 0.9) + 'cqw', height: '1.8cqw', background: 'rgba(255,212,0,.28)', borderRadius: '0.5cqw' }) }, band);
      H.text(band, o.between, { position: 'absolute', left: ((x(keys[0].t) + x(keys[1].t)) / 2) + 'cqw', top: '0.9cqw', transform: 'translateX(-50%)', fontSize: '3cqw', fontWeight: '700', color: '#fde68a', whiteSpace: 'nowrap' });
    }
    const dias = keys.map((k) => {
      const d = H.el('div', { style: css({ position: 'absolute', left: (x(k.t) - 1.3) + 'cqw', top: (TY - 1.3) + 'cqw', width: '2.6cqw', height: '2.6cqw', transform: 'rotate(45deg) scale(.78)', boxSizing: 'border-box',
        border: `0.45cqw solid ${YEL}`, background: '#0b1220' }) }, band);
      if (k.label) H.text(band, k.label, { position: 'absolute', left: x(k.t) + 'cqw', top: '0.9cqw', transform: 'translateX(-50%)', fontSize: '3.1cqw', fontWeight: '800', color: YEL, whiteSpace: 'nowrap' });
      return { d, t: k.t };
    });
    const head = H.el('div', { style: css({ position: 'absolute', left: '0', top: (TY - 2.4) + 'cqw', width: '0.45cqw', height: '4.8cqw', background: RED, boxShadow: '0 0 0.8cqw rgba(232,68,46,.9)', borderRadius: '0.2cqw' }) }, band);
    return (t) => {
      head.style.left = (x(clamp(t, 0, L)) - 0.22).toFixed(3) + 'cqw';
      for (const k of dias) k.d.style.background = t >= k.t - 1e-3 ? YEL : '#0b1220';
    };
  }

  // ───────────── C01 키프레임 ─────────────
  P['C01'] = {
    L: 4, still: STILL_TFF,
    init(stage) {
      const bg = cover(stage, IMG_TFF, { transformOrigin: '47% 36%' });   // 포스터에서 잰 얼굴 자리(가로 46~49%, 세로 36%)
      const num = plate(stage);
      const tl = timeline(stage, 4, [{ t: 1.0, label: '100%' }, { t: 2.5, label: '120%' }], { h: 13, between: '사이는 저절로' });
      return (t) => {
        const s = 1 + 0.2 * win(t, 1.0, 2.5);           // 일정한 속도(이징 없음) — 차이는 C02 에서
        bg.im.style.transform = `scale(${s.toFixed(4)})`;
        num.textContent = `지금 크기 ${Math.round(s * 100)}%`;
        tl(t);
      };
    },
  };

  // ───────────── C02 이징(가속·감속) ─────────────
  // 위 줄 = 일정한 속도, 아래 줄 = 이징. 4초마다 아래 줄 이징이 바뀜: 둘 다(ease-in-out) → 살살 출발(ease-in) → 살살 멈춤(ease-out)
  P['C02'] = {
    L: 12, still: STILL_EUW,
    init(stage) {
      H.el('div', { style: css({ position: 'absolute', inset: '0', background: '#0b1220' }) }, stage);
      const KINDS = [
        { f: eio, name: '살살 출발·살살 멈춤', en: 'ease-in-out' },
        { f: ein, name: '살살 출발', en: 'ease-in' },
        { f: eo, name: '살살 멈춤', en: 'ease-out' },
      ];
      const lin = (u) => u;
      function row(top, color) {
        const r = H.el('div', { style: css({ position: 'absolute', left: '0', right: '0', top: top + 'cqw', height: '25.5cqw' }) }, stage);
        // 왼쪽: 작은 그래프(가로 = 시간, 세로 = 진행)
        const g = H.svg('svg', { viewBox: '-24 -6 130 134', style: css({ position: 'absolute', left: '1.2cqw', top: '1.6cqw', width: (21 * 130 / 134).toFixed(2) + 'cqw', height: '21cqw', overflow: 'visible' }) }, r);
        H.svg('rect', { x: 0, y: 0, width: 100, height: 100, fill: 'rgba(255,255,255,.05)', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 1.5 }, g);
        const path = H.svg('path', { d: '', fill: 'none', stroke: color, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
        const dot = H.svg('circle', { cx: 0, cy: 100, r: 7, fill: '#fff', stroke: color, 'stroke-width': 3 }, g);
        H.svg('text', { x: 50, y: 124, 'text-anchor': 'middle', fill: '#a5b4c8', 'font-size': 17, 'font-family': FONT, 'font-weight': 700 }, g).textContent = '시간 →';
        H.svg('text', { x: -9, y: 50, 'text-anchor': 'middle', fill: '#a5b4c8', 'font-size': 17, 'font-family': FONT, 'font-weight': 700, transform: 'rotate(-90 -9 50)' }, g).textContent = '진행 →';
        // 오른쪽: 사진 창(가로로 훑음)
        const lab = H.text(r, '', { position: 'absolute', left: '25cqw', top: '0.5cqw', fontFamily: FONT, fontSize: '3.2cqw', fontWeight: '800', color: color === YEL ? YEL : '#fff', whiteSpace: 'nowrap' });
        const winBox = H.el('div', { style: css({ position: 'absolute', left: '25cqw', top: '4.8cqw', width: '72cqw', height: '14cqw', borderRadius: '1cqw', overflow: 'hidden',
          backgroundImage: `url("${IMG_EUW}")`, backgroundSize: '170% auto', backgroundRepeat: 'no-repeat', backgroundPosition: '0% 45%', outline: '0.3cqw solid rgba(255,255,255,.35)' }) }, r);
        // 창 아래: 1.0~3.0초를 0.25초마다 찍은 위치 눈금 9개 + 지금 위치
        const strip = H.el('div', { style: css({ position: 'absolute', left: '25cqw', top: '19.6cqw', width: '72cqw', height: '3.4cqw' }) }, r);
        H.el('div', { style: css({ position: 'absolute', left: '0', right: '0', top: '1.6cqw', height: '0.3cqw', background: 'rgba(255,255,255,.3)' }) }, strip);
        const ticks = Array.from({ length: 9 }, () => H.el('div', { style: css({ position: 'absolute', top: '0.3cqw', width: '0.5cqw', height: '2.9cqw', marginLeft: '-0.25cqw', background: color, borderRadius: '0.2cqw' }) }, strip));
        const cur = H.el('div', { style: css({ position: 'absolute', top: '0.2cqw', width: '2.2cqw', height: '2.2cqw', marginLeft: '-1.1cqw', borderRadius: '50%', background: '#fff', boxShadow: `0 0 0 0.4cqw ${color}` }) }, strip);
        let lastKey = '';
        return (f, name, u) => {
          if (name !== lastKey) {   // 곡선·눈금은 이징이 바뀔 때만 다시 그림
            lastKey = name;
            let d = '';
            for (let i = 0; i <= 40; i++) { const x = i / 40; d += (i ? 'L' : 'M') + (x * 100).toFixed(2) + ' ' + (100 - f(x) * 100).toFixed(2); }
            path.setAttribute('d', d);
            ticks.forEach((tk, i) => { tk.style.left = (f(i / 8) * 100).toFixed(2) + '%'; });
            lab.textContent = name;
          }
          const p = f(u);
          dot.setAttribute('cx', (u * 100).toFixed(2)); dot.setAttribute('cy', (100 - p * 100).toFixed(2));
          winBox.style.backgroundPosition = `${(p * 100).toFixed(2)}% 45%`;
          cur.style.left = (p * 100).toFixed(2) + '%';
        };
      }
      const top = row(0.4, '#cbd5e1');
      const bot = row(26.2, YEL);
      const foot = H.text(stage, '눈금이 촘촘하면 느림', { position: 'absolute', right: '2.2cqw', bottom: '0.7cqw', fontFamily: FONT, fontSize: '3cqw', fontWeight: '700', color: '#cbd5e1', whiteSpace: 'nowrap' });
      const phase = H.text(stage, '', { position: 'absolute', left: '2.2cqw', bottom: '0.7cqw', fontFamily: FONT, fontSize: '3cqw', fontWeight: '800', color: YEL, whiteSpace: 'nowrap' });
      return (t) => {
        const k = Math.max(0, Math.min(2, Math.floor(t / 4))), tt = t - k * 4;   // 0~2 로 자름(10/10: 첫 프레임 t<0 이면 KINDS[-1] 오류)
        const u = win(tt, 1.0, 3.0);              // 두 줄 모두 1.0초에 시작·3.0초에 끝
        top(lin, '일정한 속도(이징 없음)', u);
        bot(KINDS[k].f, `${KINDS[k].name}(${KINDS[k].en})`, u);
        phase.textContent = `아래 줄 ${k + 1}/3 · 4초마다 바뀜`;
      };
    },
  };

  // ───────────── C11 위치 애니메이션 ─────────────
  P['C11'] = {
    L: 4.5, still: STILL_TFF,
    init(stage) {
      cover(stage, IMG_TFF);
      const W = 30, Hh = W * 9 / 16, Y = 4;                        // 카드 너비 30cqw, 위 4cqw 고정
      const K = [{ t: 1.0, x: 104 }, { t: 1.6, x: 64 }, { t: 2.8, x: 64 }, { t: 3.4, x: 4 }];
      const xAt = (t) => {
        if (t <= K[0].t) return K[0].x;
        if (t <= K[1].t) return lerp(K[0].x, K[1].x, eo(win(t, K[0].t, K[1].t)));
        if (t <= K[2].t) return K[1].x;
        if (t <= K[3].t) return lerp(K[2].x, K[3].x, eio(win(t, K[2].t, K[3].t)));
        return K[3].x;
      };
      // 움직인 길(점선)과 키프레임 ◆ — 카드 위쪽 여백(y 2.2cqw, 정수리 위)에 그려 얼굴을 가리지 않음
      const svgEl = H.svg('svg', { viewBox: '0 0 100 56.25', preserveAspectRatio: 'none', style: css({ position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }) }, stage);
      const PY = 2.2;
      const trail = H.svg('polyline', { points: '', fill: 'none', stroke: YEL, 'stroke-width': 0.42, 'stroke-dasharray': '1.6 1.1', 'stroke-linecap': 'round' }, svgEl);
      const card = photoCard(stage, W);
      const dias = [64, 4].map((x) => H.el('div', { style: css({ position: 'absolute', left: `calc(${x + W / 2}cqw - 1.1cqw)`, top: `calc(${PY}cqw - 1.1cqw)`, width: '2.2cqw', height: '2.2cqw', boxSizing: 'border-box',
        transform: 'rotate(45deg) scale(.8)', border: `0.4cqw solid ${YEL}`, background: 'rgba(0,0,0,.35)', boxShadow: '0 0 0.6cqw rgba(0,0,0,.5)' }) }, stage));
      const lab = plate(stage, { left: 'auto', top: 'auto', right: '2.2cqw', bottom: '15cqw', fontSize: '3.6cqw' });
      const tl = timeline(stage, 4.5, [{ t: 1.6, label: 'x 64' }, { t: 3.4, label: 'x 4' }], { h: 13 });
      return (t) => {
        const x = xAt(t);
        card.style.transform = `translate(${x.toFixed(3)}cqw, ${Y}cqw)`;
        // 점선: 지나온 길만(오른쪽 밖 104 → 지금 위치)
        const cx = x + W / 2, pts = [];
        if (t > K[0].t) { pts.push(`${(K[0].x + W / 2).toFixed(2)},${PY}`); pts.push(`${cx.toFixed(2)},${PY}`); }
        trail.setAttribute('points', pts.join(' '));
        dias[0].style.background = t >= 1.6 - 1e-3 ? YEL : 'rgba(0,0,0,.35)';
        dias[1].style.background = t >= 3.4 - 1e-3 ? YEL : 'rgba(0,0,0,.35)';
        lab.textContent = `위치 x ${Math.round(x)}`;
        tl(t);
      };
    },
  };

  // ───────────── C12 크기 애니메이션 ─────────────
  P['C12'] = {
    L: 4.5, still: STILL_TFF,
    init(stage) {
      cover(stage, IMG_TFF);
      const W = 24, CX = 79, CY = 12;                              // 기본 너비 24cqw, 가운데 (79, 12)cqw — 160%에서도 얼굴(가로 37~53cqw) 밖
      const card = photoCard(stage, W);
      card.style.left = (CX - W / 2) + 'cqw'; card.style.top = (CY - W * 9 / 32) + 'cqw'; card.style.transformOrigin = '50% 50%';
      const num = plate(stage);
      const sAt = (t) => {
        if (t < 1.0) return 1;
        if (t <= 1.5) return lerp(1, 1.6, eo(win(t, 1.0, 1.5)));
        if (t < 2.4) return 1.6;
        if (t <= 2.9) return lerp(1.6, 0.6, eio(win(t, 2.4, 2.9)));
        if (t < 3.4) return 0.6;
        if (t <= 3.9) return lerp(0.6, 1, eio(win(t, 3.4, 3.9)));
        return 1;
      };
      const tl = timeline(stage, 4.5, [{ t: 1.5, label: '160%' }, { t: 2.9, label: '60%' }, { t: 3.9, label: '100%' }], { h: 13 });
      return (t) => {
        const s = sAt(t);
        card.style.transform = `scale(${s.toFixed(4)})`;
        num.textContent = `크기 ${Math.round(s * 20) * 5}%`;   // 5% 단위
        tl(t);
      };
    },
  };

  // ───────────── C13 투명도 애니메이션 ─────────────
  P['C13'] = {
    L: 4.5, still: STILL_TFF,
    init(stage) {
      cover(stage, IMG_TFF);
      const W = 32;                                                // 너비 32cqw · 오른쪽 4cqw · 위 4cqw (얼굴 밖)
      const card = photoCard(stage, W);
      card.style.left = (100 - 4 - W) + 'cqw'; card.style.top = '4cqw';
      const meterTop = 4 + W * 9 / 16 + 1.6;
      const meter = H.el('div', { style: css({ position: 'absolute', left: (100 - 4 - W) + 'cqw', top: meterTop + 'cqw', width: W + 'cqw', padding: '0.9cqw 1.2cqw 1.1cqw', boxSizing: 'border-box',
        background: 'rgba(15,23,42,.82)', borderRadius: '1.2cqw', fontFamily: FONT, color: '#fff' }) }, stage);
      const num = H.text(meter, '', { fontSize: '3.8cqw', fontWeight: '800', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' });
      const bar = H.el('div', { style: css({ position: 'relative', marginTop: '0.8cqw', height: '2cqw', borderRadius: '1cqw', background: 'rgba(255,255,255,.18)', overflow: 'hidden' }) }, meter);
      const fill = H.el('div', { style: css({ position: 'absolute', left: '0', top: '0', bottom: '0', width: '0%', background: YEL }) }, bar);
      const scale = H.el('div', { style: css({ position: 'relative', height: '3.6cqw', marginTop: '0.3cqw' }) }, meter);
      [0, 50, 100].forEach((v) => {
        H.el('div', { style: css({ position: 'absolute', left: v + '%', top: '0', width: '0.2cqw', height: '0.8cqw', marginLeft: '-0.1cqw', background: 'rgba(255,255,255,.6)' }) }, scale);
        H.text(scale, v + '%', { position: 'absolute', left: v + '%', top: '0.8cqw', transform: v === 0 ? 'none' : v === 100 ? 'translateX(-100%)' : 'translateX(-50%)', fontSize: '2.6cqw', fontWeight: '700', color: '#a5b4c8' });
      });
      H.text(stage, '장면은 그대로 · 위에 얹은 사진만 투명도가 바뀜', { position: 'absolute', left: '2.2cqw', bottom: '2cqw', padding: '0.6cqw 1.2cqw', borderRadius: '1cqw', background: 'rgba(15,23,42,.72)',
        fontFamily: FONT, fontSize: '3cqw', fontWeight: '700', color: '#fff', whiteSpace: 'nowrap' });
      const oAt = (t) => (t < 1.0 ? 0 : t <= 1.8 ? win(t, 1.0, 1.8) : t < 2.8 ? 1 : t <= 3.6 ? 1 - win(t, 2.8, 3.6) : 0);   // 일정한 빠르기
      return (t) => {
        const o = oAt(t);
        card.style.opacity = o.toFixed(3);
        const pct = Math.round(o * 20) * 5;                        // 5% 단위(숫자 깜빡임 방지)
        num.textContent = `불투명도 ${pct}%`;
        fill.style.width = (o * 100).toFixed(2) + '%';
      };
    },
  };

  // ───────────── C21 그래프 에디터(속도 곡선) ─────────────
  // 손잡이 두 개(P1·P2)가 4초마다 다른 모양으로 옮겨 가며(사람이 끄는 것처럼), 곡선 위 점과 오른쪽 화면이 그 빠르기대로 움직임
  P['C21'] = {
    L: 12, still: STILL_EUW,
    init(stage) {
      H.el('div', { style: css({ position: 'absolute', inset: '0', background: '#0b1220' }) }, stage);
      const PRE = [
        { n: 'S자', c: [0.65, 0, 0.35, 1] },
        { n: '살살 → 확', c: [0.7, 0, 0.9, 0.2] },
        { n: '확 → 살살', c: [0.1, 0.8, 0.3, 1] },
      ];
      // 큐빅 베지어: 시간 x 에서 u 를 뉴턴법 8회(안 되면 이분법)로 풀어 진행 y(u)
      const bz = (a, b, u) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;
      const dbz = (a, b, u) => 3 * a * (1 - u) * (1 - u) + 6 * (b - a) * u * (1 - u) + 3 * (1 - b) * u * u;
      function solve(c, x) {
        if (x <= 0) return 0; if (x >= 1) return 1;
        let u = x;
        for (let i = 0; i < 8; i++) { const e = bz(c[0], c[2], u) - x, d = dbz(c[0], c[2], u); if (Math.abs(e) < 1e-6) break; if (Math.abs(d) < 1e-6) { u = NaN; break; } u -= e / d; }
        if (!(u >= 0 && u <= 1) || Math.abs(bz(c[0], c[2], u) - x) > 1e-4) { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { u = (lo + hi) / 2; if (bz(c[0], c[2], u) < x) lo = u; else hi = u; } }
        return bz(c[1], c[3], u);
      }
      // 왼쪽: 곡선판(가로 = 시간 0~1, 세로 = 진행 0~1) — 세로 -0.5~1.5 까지 보이게
      const SZ = 34;
      const board = H.svg('svg', { viewBox: '-14 -40 128 180', style: css({ position: 'absolute', left: '1.5cqw', top: '1.2cqw', width: SZ * 128 / 180 + 'cqw', height: SZ + 'cqw', overflow: 'visible' }) }, stage);
      const Y = (v) => 100 - v * 100;
      H.svg('rect', { x: 0, y: 0, width: 100, height: 100, fill: 'rgba(255,255,255,.05)', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 1 }, board);
      [25, 50, 75].forEach((g) => { H.svg('line', { x1: g, y1: 0, x2: g, y2: 100, stroke: 'rgba(255,255,255,.08)', 'stroke-width': 0.8 }, board); H.svg('line', { x1: 0, y1: g, x2: 100, y2: g, stroke: 'rgba(255,255,255,.08)', 'stroke-width': 0.8 }, board); });
      const arm1 = H.svg('line', { stroke: 'rgba(255,212,0,.7)', 'stroke-width': 1.6 }, board);
      const arm2 = H.svg('line', { stroke: 'rgba(255,212,0,.7)', 'stroke-width': 1.6 }, board);
      const curve = H.svg('path', { fill: 'none', stroke: '#fff', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, board);
      H.svg('circle', { cx: 0, cy: 100, r: 3.6, fill: '#94a3b8' }, board);
      H.svg('circle', { cx: 100, cy: 0, r: 3.6, fill: '#94a3b8' }, board);
      const hg1 = H.svg('g', {}, board), hg2 = H.svg('g', {}, board);
      H.svg('circle', { r: 9, fill: YEL, stroke: INK, 'stroke-width': 2 }, hg1); H.svg('circle', { r: 9, fill: YEL, stroke: INK, 'stroke-width': 2 }, hg2);
      const num = (g, s) => { const n = H.svg('text', { x: 0, y: 4.5, 'text-anchor': 'middle', fill: INK, 'font-size': 12.5, 'font-family': FONT, 'font-weight': 900 }, g); n.textContent = s; };
      num(hg1, '1'); num(hg2, '2');
      const dot = H.svg('circle', { r: 5, fill: RED, stroke: '#fff', 'stroke-width': 2 }, board);
      const tx = (x, y, s, anchor, col) => { const n = H.svg('text', { x, y, 'text-anchor': anchor || 'start', fill: col || '#a5b4c8', 'font-size': 15, 'font-family': FONT, 'font-weight': 700 }, board); n.textContent = s; return n; };
      tx(50, 118, '시간 →', 'middle');
      H.svg('text', { x: -6, y: 50, 'text-anchor': 'middle', fill: '#a5b4c8', 'font-size': 15, 'font-family': FONT, 'font-weight': 700, transform: 'rotate(-90 -6 50)' }, board).textContent = '진행 →';
      tx(100, -9, '노란 점 = 손잡이', 'end', YEL);
      // 아래: 빠르기 그래프(곡선 기울기)
      const spd = H.svg('svg', { viewBox: '0 0 100 30', preserveAspectRatio: 'none', style: css({ position: 'absolute', left: '3.2cqw', top: '37.6cqw', width: '21.6cqw', height: '7cqw', overflow: 'visible' }) }, stage);
      H.svg('rect', { x: 0, y: 0, width: 100, height: 30, fill: 'rgba(255,255,255,.05)' }, spd);
      const area = H.svg('path', { fill: 'rgba(255,212,0,.35)', stroke: YEL, 'stroke-width': 1.2, 'vector-effect': 'non-scaling-stroke' }, spd);
      const spdLine = H.svg('line', { x1: 0, y1: 0, x2: 0, y2: 30, stroke: RED, 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke' }, spd);
      H.text(stage, '빠르기(높을수록 빠름)', { position: 'absolute', left: '2.4cqw', top: '45.4cqw', fontFamily: FONT, fontSize: '2.8cqw', fontWeight: '700', color: '#cbd5e1', whiteSpace: 'nowrap' });
      // 오른쪽: 화면(1.0~3.0초에 오른쪽으로 훑으며 1.0→1.3배)
      const view = H.el('div', { style: css({ position: 'absolute', left: '31cqw', top: '3cqw', width: '66cqw', height: (66 * 9 / 16) + 'cqw', borderRadius: '1cqw', overflow: 'hidden', outline: '0.25cqw solid rgba(255,255,255,.35)' }) }, stage);
      const pic = H.el('img', { src: IMG_EUW, alt: '', decoding: 'async', draggable: 'false', style: css({ position: 'absolute', left: '0', top: '0', width: '135%', height: '135%', objectFit: 'cover', transformOrigin: '0 50%' }) }, view);
      const name = H.text(stage, '', { position: 'absolute', left: '31cqw', top: (3 + 66 * 9 / 16 + 0.9) + 'cqw', fontFamily: FONT, fontSize: '3.3cqw', fontWeight: '800', color: YEL, whiteSpace: 'nowrap' });
      const code = H.text(stage, '', { position: 'absolute', left: '31cqw', top: (3 + 66 * 9 / 16 + 5.6) + 'cqw', padding: '0.4cqw 1cqw', borderRadius: '0.8cqw', background: 'rgba(255,255,255,.1)',
        fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace", fontSize: '2.7cqw', fontWeight: '700', color: '#e2e8f0', whiteSpace: 'nowrap' });
      const f2 = (v) => String(Math.round(v * 100) / 100);
      let lastKey = '';
      return (t) => {
        const k = Math.max(0, Math.min(2, Math.floor(t / 4))), tt = t - k * 4;   // 0~2 로 자름(10/10: 첫 프레임 t<0 이면 PRE[-1] 오류)
        const prev = PRE[(k + 2) % 3].c, cur = PRE[k].c;
        const m = eio(win(tt, 0.0, 0.8));                          // 0~0.8초: 손잡이가 새 자리로 옮겨 감
        const c = cur.map((v, i) => lerp(prev[i], v, m));
        const key = c.map((v) => v.toFixed(3)).join(',');
        if (key !== lastKey) {
          lastKey = key;
          let d = '';
          for (let i = 0; i <= 48; i++) { const u = i / 48; d += (i ? 'L' : 'M') + (bz(c[0], c[2], u) * 100).toFixed(2) + ' ' + Y(bz(c[1], c[3], u)).toFixed(2); }
          curve.setAttribute('d', d);
          arm1.setAttribute('x1', 0); arm1.setAttribute('y1', 100); arm1.setAttribute('x2', c[0] * 100); arm1.setAttribute('y2', Y(c[1]));
          arm2.setAttribute('x1', 100); arm2.setAttribute('y1', 0); arm2.setAttribute('x2', c[2] * 100); arm2.setAttribute('y2', Y(c[3]));
          hg1.setAttribute('transform', `translate(${(c[0] * 100).toFixed(2)} ${Y(c[1]).toFixed(2)})`);
          hg2.setAttribute('transform', `translate(${(c[2] * 100).toFixed(2)} ${Y(c[3]).toFixed(2)})`);
          // 빠르기 = 진행의 기울기(수치 미분)
          const N = 40, sp = [];
          for (let i = 0; i <= N; i++) { const x = i / N, e = 0.01; sp.push(Math.max(0, (solve(c, Math.min(1, x + e)) - solve(c, Math.max(0, x - e))) / (Math.min(1, x + e) - Math.max(0, x - e)))); }
          const mx = Math.max(2.2, ...sp);
          let a = 'M0 30';
          sp.forEach((v, i) => { a += ` L${(i / N * 100).toFixed(2)} ${(30 - v / mx * 28).toFixed(2)}`; });
          area.setAttribute('d', a + ' L100 30 Z');
          code.textContent = `cubic-bezier(${c.map(f2).join(', ')})`;
        }
        name.textContent = m < 1 ? '손잡이를 옮기는 중…' : `곡선 ${k + 1}/3: ${PRE[k].n}`;
        const x = win(tt, 1.0, 3.0), y = m < 1 ? 0 : solve(cur, x);
        dot.setAttribute('cx', (x * 100).toFixed(2)); dot.setAttribute('cy', Y(y).toFixed(2));
        spdLine.setAttribute('x1', (x * 100).toFixed(2)); spdLine.setAttribute('x2', (x * 100).toFixed(2));
        pic.style.transform = `translateX(${(-y * 25.9).toFixed(3)}%) scale(${(1 + 0.3 * y).toFixed(4)})`;
      };
    },
  };
}
