// 편집 효과 사전 /edit/ — 갈래 E(스티커·오버레이·그래픽) 라이브 견본 23장
//   E01~E18 · E24 · E25 · E27 · E28 · E30  (E19~E23·E26·E29 는 전후 영상 견본이라 여기 없음)
// 계약: live/README.md — register(P, H) · init(stage, H) → (t) => 그림.
//   ① 모든 그림은 t(초)만 보고 그린다(같은 t 면 같은 그림 — 되감기·멈춤·«가운데 장면 한 장» 모두 됨)
//   ② t < 1초는 효과 전 모습(정지 그림과 같은 장면) — 효과는 1초부터
//   ③ 네트워크·eval·외부 라이브러리·외부 글꼴 없음. 글꼴은 사이트 Pretendard, 이모지는 기기 기본 글꼴
//   ④ 사이트 실행기의 ▶ 단추가 무대 전체를 덮으므로 무대 안에는 누르는 요소를 두지 않는다(pointer-events:none)
//   ⑤ 글자는 2.7cqw 이상(휴대폰 390px 화면 = 무대 336px 에서 9px 이상) — 10/10 점검 «휴대폰 작은 글자» 반영
//   ⑥ 무대 왼쪽 위 «✨ 라이브» 꼬리표(왼쪽 8px·위 8px, 약 62×20px — 픽셀 고정) 자리에는 글자를 두지 않는다
//      · 사진 위에 뜨는 글 상자(E08·E09·E18·E25)는 top:max(…cqw, 34px) — 어느 무대 크기에서도 꼬리표 바로 밑
//      · 정지 그림이 그래픽 자체인 E12·E13·E24 는 cqw 만으로 비움(정지 그림 jpg 도 같은 자리라 306px 무대까지 안 겹침)
// 도구 상자 H 는 받기만 하고 이 파일 안의 작은 도구로 그린다(틀 쪽 H 가 바뀌어도 안전).
// 사진: 같은 사이트 media/ 의 정지 그림(대표 촬영 터미널 농장 · 대표 채널 유럽 영상 4편에서 뽑은 장면)만 씀.

export const FONTS = [];   // 사이트 Pretendard 만 씀

const IMG = (n) => new URL(`../media/still_E_${n}_20261010.jpg`, import.meta.url).href;
const STILL = (n) => `media/still_E_${n}_20261010.jpg`;

const NS = 'http://www.w3.org/2000/svg';
const FONT = "Pretendard, 'Pretendard Variable', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif";
const EMOJI = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
const YEL = '#FFD400', RED = '#E8442E', INK = '#16130E', PAPER = '#F4F1EA';

// ---------- 작은 도구 ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const win = (t, a, b) => clamp((t - a) / (b - a));
const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eio = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const ebk = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f2 = (n) => (Math.round(n * 100) / 100).toString();
let UID = 0;

// 무대 안 바탕(사진 또는 단색) — 같은 무대에 두 번 init 되어도 하나만 남김
function base(stage, img, bg) {
  stage.querySelectorAll(':scope > .eE-live').forEach((n) => n.remove());
  const r = document.createElement('div');
  r.className = 'eE-live';
  r.style.cssText = 'position:absolute;inset:0;overflow:hidden;container-type:inline-size;isolation:isolate;pointer-events:none;user-select:none;-webkit-user-select:none;box-sizing:border-box;'
    + `font-family:${FONT};line-height:1.2;color:#fff;text-align:left;letter-spacing:0;font-style:normal;background:${bg || '#111'}`;
  if (img) {
    const im = document.createElement('img');
    im.src = img; im.alt = ''; im.draggable = false; im.decoding = 'async';
    im.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;object-fit:cover;display:block;margin:0;padding:0;border:0;transform-origin:50% 50%';
    r.append(im); r.img = im;
  }
  stage.append(r);
  return r;
}
function el(parent, css, html) {
  const d = document.createElement('div');
  d.style.cssText = 'position:absolute;box-sizing:border-box;' + (css || '');
  if (html != null) d.innerHTML = html;
  parent.append(d); return d;
}
function svgBox(parent, vb, css, par) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', vb); s.setAttribute('preserveAspectRatio', par || 'none'); s.setAttribute('aria-hidden', 'true');
  s.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;' + (css || '');
  parent.append(s); return s;
}
function sv(parent, tag, attrs) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.append(e); return e;
}
// 점 목록 → 부드러운 곡선(Catmull-Rom → 3차 베지에)
function smooth(pts, closed) {
  const n = pts.length; if (n < 2) return '';
  const P = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f2(pts[0][0])} ${f2(pts[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += `C${f2(p1[0] + (p2[0] - p0[0]) / 6)} ${f2(p1[1] + (p2[1] - p0[1]) / 6)} ${f2(p2[0] - (p3[0] - p1[0]) / 6)} ${f2(p2[1] - (p3[1] - p1[1]) / 6)} ${f2(p2[0])} ${f2(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}
const jitter = (pts, amt, R) => pts.map(([x, y]) => [x + (R() * 2 - 1) * amt, y + (R() * 2 - 1) * amt]);
const OUTLINE = (c, w) => `${w}cqw ${w}cqw 0 ${c}, -${w}cqw ${w}cqw 0 ${c}, ${w}cqw -${w}cqw 0 ${c}, -${w}cqw -${w}cqw 0 ${c}, 0 ${w}cqw 0 ${c}, 0 -${w}cqw 0 ${c}, ${w}cqw 0 0 ${c}, -${w}cqw 0 0 ${c}`;

// 하트 모양(100칸 기준) — 조각마다 살짝 흔들어 «손그림 떨림»(boil) 3장
const HB = [50, 88, 18, 66, 4, 46, 12, 28, 20, 10, 42, 10, 50, 26, 58, 10, 80, 10, 88, 28, 96, 46, 82, 66, 50, 88];
function heartD(j, R, sx = 1, ox = 0, oy = 0) {
  const v = HB.map((n) => n + (j ? (R() * 2 - 1) * j : 0)); v[24] = v[0]; v[25] = v[1];
  const X = (i) => f2(ox + v[i] * sx), Y = (i) => f2(oy + v[i] * sx);
  return `M${X(0)} ${Y(1)}C${X(2)} ${Y(3)} ${X(4)} ${Y(5)} ${X(6)} ${Y(7)}C${X(8)} ${Y(9)} ${X(10)} ${Y(11)} ${X(12)} ${Y(13)}C${X(14)} ${Y(15)} ${X(16)} ${Y(17)} ${X(18)} ${Y(19)}C${X(20)} ${Y(21)} ${X(22)} ${Y(23)} ${X(24)} ${Y(25)}Z`;
}

// E13 갈래별 용어 수 — 페이지에 새겨진 카드(article.ecard[data-cat])를 세고, 못 세면 아래 값(edit.json 2026-10-10 기준 196)
const CATS = [['A', '컷 편집 기초', 28], ['B', '자막·타이포그래피', 26], ['C', '키프레임·화면 움직임', 24], ['D', '전환', 28], ['E', '스티커·오버레이·그래픽', 30], ['F', '색·화면 효과', 29], ['G', '사운드', 31]];
function catCounts() {
  try {
    const cards = document.querySelectorAll('article.ecard[data-cat]');
    if (cards.length >= 100) {
      const c = {}; cards.forEach((a) => { c[a.dataset.cat] = (c[a.dataset.cat] || 0) + 1; });
      const rows = CATS.map(([k, n]) => [k, n, c[k] || 0]);
      if (rows.every((r) => r[2] > 0)) return rows;
    }
  } catch (e) { /* 페이지 밖(시험)에서는 기본값 */ }
  return CATS;
}

// E30 진짜 QR — qrencode 4.1.1 `-l M -m 2` 'https://class-video-effects.buylife.xyz/' 를 칸(모듈) 사각형으로 옮김(33칸, 여백 2칸 포함)
const QR_PATH = 'M2 2h7v1h-7zM10 2h1v1h-1zM15 2h2v1h-2zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h7v1h-7zM2 3h1v1h-1zM8 3h1v1h-1zM10 3h3v1h-3zM14 3h1v1h-1zM16 3h1v1h-1zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h1v1h-1zM30 3h1v1h-1zM2 4h1v1h-1zM4 4h3v1h-3zM8 4h1v1h-1zM11 4h1v1h-1zM15 4h1v1h-1zM17 4h1v1h-1zM22 4h1v1h-1zM24 4h1v1h-1zM26 4h3v1h-3zM30 4h1v1h-1zM2 5h1v1h-1zM4 5h3v1h-3zM8 5h1v1h-1zM10 5h1v1h-1zM12 5h5v1h-5zM19 5h1v1h-1zM24 5h1v1h-1zM26 5h3v1h-3zM30 5h1v1h-1zM2 6h1v1h-1zM4 6h3v1h-3zM8 6h1v1h-1zM11 6h2v1h-2zM15 6h1v1h-1zM17 6h1v1h-1zM19 6h1v1h-1zM21 6h1v1h-1zM24 6h1v1h-1zM26 6h3v1h-3zM30 6h1v1h-1zM2 7h1v1h-1zM8 7h1v1h-1zM11 7h2v1h-2zM15 7h1v1h-1zM20 7h3v1h-3zM24 7h1v1h-1zM30 7h1v1h-1zM2 8h7v1h-7zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM18 8h1v1h-1zM20 8h1v1h-1zM22 8h1v1h-1zM24 8h7v1h-7zM10 9h2v1h-2zM18 9h3v1h-3zM2 10h1v1h-1zM4 10h2v1h-2zM7 10h3v1h-3zM11 10h1v1h-1zM13 10h2v1h-2zM16 10h1v1h-1zM18 10h4v1h-4zM24 10h1v1h-1zM27 10h1v1h-1zM29 10h2v1h-2zM4 11h3v1h-3zM9 11h2v1h-2zM12 11h1v1h-1zM15 11h2v1h-2zM18 11h1v1h-1zM20 11h3v1h-3zM24 11h3v1h-3zM30 11h1v1h-1zM2 12h1v1h-1zM5 12h1v1h-1zM8 12h1v1h-1zM10 12h1v1h-1zM14 12h3v1h-3zM26 12h1v1h-1zM28 12h2v1h-2zM2 13h1v1h-1zM4 13h4v1h-4zM9 13h1v1h-1zM13 13h1v1h-1zM15 13h1v1h-1zM17 13h1v1h-1zM20 13h4v1h-4zM30 13h1v1h-1zM3 14h4v1h-4zM8 14h1v1h-1zM15 14h1v1h-1zM17 14h1v1h-1zM19 14h1v1h-1zM21 14h1v1h-1zM23 14h1v1h-1zM25 14h1v1h-1zM27 14h2v1h-2zM4 15h1v1h-1zM7 15h1v1h-1zM9 15h2v1h-2zM12 15h2v1h-2zM15 15h8v1h-8zM24 15h1v1h-1zM28 15h3v1h-3zM3 16h1v1h-1zM7 16h3v1h-3zM11 16h4v1h-4zM16 16h1v1h-1zM20 16h4v1h-4zM25 16h1v1h-1zM28 16h3v1h-3zM3 17h3v1h-3zM9 17h3v1h-3zM13 17h2v1h-2zM16 17h2v1h-2zM20 17h3v1h-3zM26 17h1v1h-1zM29 17h1v1h-1zM4 18h1v1h-1zM8 18h2v1h-2zM11 18h1v1h-1zM13 18h1v1h-1zM16 18h2v1h-2zM20 18h4v1h-4zM25 18h3v1h-3zM29 18h1v1h-1zM3 19h4v1h-4zM9 19h1v1h-1zM12 19h1v1h-1zM14 19h1v1h-1zM17 19h1v1h-1zM20 19h1v1h-1zM22 19h2v1h-2zM25 19h1v1h-1zM27 19h3v1h-3zM2 20h1v1h-1zM4 20h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM11 20h1v1h-1zM14 20h4v1h-4zM19 20h2v1h-2zM22 20h1v1h-1zM26 20h1v1h-1zM28 20h1v1h-1zM4 21h3v1h-3zM9 21h1v1h-1zM13 21h1v1h-1zM15 21h2v1h-2zM18 21h3v1h-3zM24 21h1v1h-1zM26 21h1v1h-1zM28 21h1v1h-1zM3 22h3v1h-3zM8 22h1v1h-1zM10 22h2v1h-2zM13 22h7v1h-7zM21 22h8v1h-8zM10 23h2v1h-2zM13 23h1v1h-1zM18 23h3v1h-3zM22 23h1v1h-1zM26 23h5v1h-5zM2 24h7v1h-7zM10 24h5v1h-5zM16 24h1v1h-1zM18 24h1v1h-1zM20 24h3v1h-3zM24 24h1v1h-1zM26 24h2v1h-2zM29 24h1v1h-1zM2 25h1v1h-1zM8 25h1v1h-1zM10 25h4v1h-4zM15 25h2v1h-2zM18 25h1v1h-1zM22 25h1v1h-1zM26 25h2v1h-2zM30 25h1v1h-1zM2 26h1v1h-1zM4 26h3v1h-3zM8 26h1v1h-1zM11 26h1v1h-1zM13 26h2v1h-2zM18 26h2v1h-2zM22 26h5v1h-5zM28 26h3v1h-3zM2 27h1v1h-1zM4 27h3v1h-3zM8 27h1v1h-1zM10 27h2v1h-2zM14 27h2v1h-2zM17 27h3v1h-3zM22 27h2v1h-2zM25 27h3v1h-3zM30 27h1v1h-1zM2 28h1v1h-1zM4 28h3v1h-3zM8 28h1v1h-1zM10 28h1v1h-1zM15 28h2v1h-2zM19 28h1v1h-1zM25 28h1v1h-1zM28 28h1v1h-1zM30 28h1v1h-1zM2 29h1v1h-1zM8 29h1v1h-1zM13 29h1v1h-1zM15 29h4v1h-4zM20 29h1v1h-1zM22 29h4v1h-4zM27 29h1v1h-1zM29 29h1v1h-1zM2 30h7v1h-7zM10 30h1v1h-1zM14 30h1v1h-1zM18 30h1v1h-1zM20 30h4v1h-4zM25 30h1v1h-1zM29 30h1v1h-1z';

export function register(P /* , H */) {
  /* ===== E01 스티커 — 오른쪽 빈 커튼에 «꿀팁!» 스티커가 «탁» 붙고 그대로 멈춤 ===== */
  P.E01 = { L: 4, still: STILL('tfa'), init(st) {
    const r = base(st, IMG('tfa'));
    const w = el(r, 'left:70%;top:11%;width:22cqw;height:22cqw;opacity:0;will-change:transform,filter');
    const s = svgBox(w, '-62 -62 124 124', '', 'xMidYMid meet');
    let d = ''; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12 - Math.PI / 2, R = i % 2 ? 44 : 52; d += (i ? 'L' : 'M') + f2(R * Math.cos(a)) + ' ' + f2(R * Math.sin(a)); }
    sv(s, 'path', { d: d + 'Z', fill: YEL, stroke: '#fff', 'stroke-width': 18, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
    el(w, `inset:0;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:6cqw;color:${INK};letter-spacing:-.02em;white-space:nowrap`, '꿀팁!');
    return (t) => {
      if (t < 1.0) { w.style.opacity = '0'; return; }
      const p = win(t, 1.0, 1.16), q = win(t, 1.16, 1.30);
      const sc = t < 1.16 ? lerp(1.6, 1.0, eo(p)) : 1 - 0.05 * Math.sin(Math.PI * q);
      const rot = lerp(-18, -8, eo(p));
      w.style.opacity = String(clamp(p / 0.5));
      w.style.transform = `scale(${f2(sc)}) rotate(${f2(rot)}deg)`;
      w.style.filter = `drop-shadow(0 .8cqw 1.2cqw rgba(0,0,0,${f2(0.35 * (t < 1.16 ? 0 : clamp(q / 0.6)))}))`;
    };
  } };

  /* ===== E02 움직이는 스티커 — 직접 그린 하트 스티커 3장을 번갈아(boil) 두근두근·김 모락모락 ===== */
  P.E02 = { L: 4, still: STILL('cafe'), init(st) {
    const r = base(st, IMG('cafe'));
    // 정지 그림 = 셀카 거울 저장을 좌우로 뒤집은 판(셔츠 «I get Courage…»가 바로 읽힘) → 대표는 오른쪽, 스티커는 뒤집기 전 자리(53.4%)의 거울 자리(100−53.4−17 = 29.6%) 빈 천장
    const w = el(r, 'left:29.6%;top:8.5%;width:17cqw;height:21.25cqw;opacity:0;transform-origin:50% 55%;will-change:transform;filter:drop-shadow(0 .6cqw .9cqw rgba(0,0,0,.32))');
    const s = svgBox(w, '-10 -32 120 150', '', 'xMidYMid meet');
    const R = rng(202);
    const HV = [0, 1, 2].map(() => heartD(1.4, R));
    const steamBase = [0, 1, 2].map((k) => { const x = 34 + 16 * k; return [[x, 4], [x - 5, -5], [x + 4, -13], [x - 2, -22]]; });
    const SV = steamBase.map((pts) => [0, 1, 2].map(() => smooth(jitter(pts, 1.1, R), false)));
    const steamG = sv(s, 'g', {});
    const steams = steamBase.map(() => {
      const g = sv(steamG, 'g', {});
      return { g, a: sv(g, 'path', { fill: 'none', stroke: 'rgba(22,19,14,.55)', 'stroke-width': 10, 'stroke-linecap': 'round' }),
        b: sv(g, 'path', { fill: 'none', stroke: '#fff', 'stroke-width': 5.5, 'stroke-linecap': 'round' }) };
    });
    const heartG = sv(s, 'g', {});
    const heart = sv(heartG, 'path', { fill: RED, stroke: '#fff', 'stroke-width': 12, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
    const txt = sv(s, 'text', { x: 50, y: 124, 'text-anchor': 'middle', 'font-size': 31, 'font-weight': 900, fill: RED, stroke: '#fff', 'stroke-width': 8, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-family': FONT });
    txt.textContent = '최고!';
    return (t) => {
      if (t < 1.0) { w.style.opacity = '0'; return; }
      const f = Math.floor(t * 8) % 3;
      heart.setAttribute('d', HV[f]);
      steams.forEach((o, k) => {
        o.a.setAttribute('d', SV[k][f]); o.b.setAttribute('d', SV[k][f]);
        const ph = (t * 1.25 + k / 3) % 1;
        o.g.setAttribute('transform', `translate(0 ${f2(-4.3 * ph + 2)})`);
        o.g.setAttribute('opacity', f2(0.6 + 0.4 * Math.sin(Math.PI * ph)));
      });
      const beat = 1 + 0.08 * Math.pow(Math.max(0, Math.sin(2 * Math.PI * 1.6 * t)), 4);
      heartG.setAttribute('transform', `translate(50 50) scale(${f2(beat)}) translate(-50 -50)`);
      w.style.opacity = '1';
      w.style.transform = `scale(${f2(ebk(win(t, 1.0, 1.2)))})`;
    };
  } };

  /* ===== E03 이모지 팝 — 1초 😲, 1.25초 ❗ 가 «뽁» 튀어나와 흔들리다 사라짐(소리 없음) ===== */
  P.E03 = { L: 4, still: STILL('djiwow'), init(st) {
    const r = base(st, IMG('djiwow'));
    const box = (l, tp, sz, ch) => el(r, `left:${l}%;top:${tp}%;width:${sz}cqw;height:${sz}cqw;display:flex;align-items:center;justify-content:center;font-family:${EMOJI};font-size:${f2(sz * 0.86)}cqw;line-height:1;opacity:0;filter:drop-shadow(0 .6cqw .8cqw rgba(0,0,0,.3));will-change:transform`, ch);
    const a = box(73.5, 5, 13, '😲'), b = box(87, 1.5, 8, '❗');
    return (t) => {
      if (t < 1.0) { a.style.opacity = b.style.opacity = '0'; return; }
      const pa = win(t, 1.0, 1.25), pb = win(t, 1.25, 1.45), out = eio(win(t, 3.6, 3.9));
      const sa = (pa < 0.6 ? lerp(0, 1.3, eo(pa / 0.6)) : lerp(1.3, 1, eio((pa - 0.6) / 0.4))) * (1 - out);
      const sb = ebk(pb) * (1 - out);
      const bob = 0.6 * Math.sin(2 * Math.PI * 2.2 * (t - 1.0));
      a.style.opacity = sa > 0.01 ? '1' : '0'; b.style.opacity = sb > 0.01 ? '1' : '0';
      a.style.transform = `translateY(${f2(t > 1.25 ? bob : 0)}cqw) scale(${f2(sa)}) rotate(${f2(lerp(-20, 0, eo(pa)))}deg)`;
      b.style.transform = `translateY(${f2(t > 1.45 ? -bob : 0)}cqw) scale(${f2(sb)}) rotate(10deg)`;
    };
  } };

  /* ===== E04 화살표 콜아웃 — 화살표가 그려져 넥타이 위 핀 마이크를 가리키고 «핀 마이크» 이름표 ===== */
  P.E04 = { L: 4, still: STILL('tfa'), init(st) {
    const r = base(st, IMG('tfa'));
    const all = el(r, 'inset:0');
    const s = svgBox(all, '0 0 160 90');
    // 핀 마이크 = (405, 340)/854x480 → (75.9, 63.75). 화살표는 오른쪽 가슴 위로 돌아 마이크 2.5칸 앞에서 멈춤(얼굴 위 안 지나감)
    const D = 'M107 33.5C105 49 95 61.5 79 62.6';
    const under = sv(s, 'path', { d: D, fill: 'none', stroke: 'rgba(22,19,14,.85)', 'stroke-width': 2.8, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1 });
    const line = sv(s, 'path', { d: D, fill: 'none', stroke: YEL, 'stroke-width': 1.4, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1 });
    const tip = [79, 62.6], dir = [-1, -0.07], L = Math.hypot(dir[0], dir[1]), ux = dir[0] / L, uy = dir[1] / L;
    const wing = (sgn) => { const a = Math.PI - 0.62 * sgn, c = Math.cos(a), s2 = Math.sin(a); return [tip[0] + 4.4 * (ux * c - uy * s2), tip[1] + 4.4 * (ux * s2 + uy * c)]; };
    const w1 = wing(1), w2 = wing(-1);
    const HD = `M${f2(w1[0])} ${f2(w1[1])}L${tip[0]} ${tip[1]}L${f2(w2[0])} ${f2(w2[1])}`;
    const headG = sv(s, 'g', {});
    sv(headG, 'path', { d: HD, fill: 'none', stroke: 'rgba(22,19,14,.85)', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    sv(headG, 'path', { d: HD, fill: 'none', stroke: YEL, 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const tag = el(all, `left:68%;top:30%;padding:.7cqw 1.6cqw .8cqw;background:${YEL};color:${INK};font-weight:900;font-size:4cqw;line-height:1.15;white-space:nowrap;border:.4cqw solid ${INK};border-radius:1cqw;box-shadow:.6cqw .6cqw 0 ${INK};transform-origin:0% 50%;opacity:0`, '핀 마이크');
    return (t) => {
      const show = t >= 1.0, fade = 1 - eio(win(t, 3.6, 3.9));
      all.style.opacity = show ? f2(fade) : '0';
      if (!show) return;
      const off = f2(1 - eio(win(t, 1.0, 1.45)));
      under.setAttribute('stroke-dashoffset', off); line.setAttribute('stroke-dashoffset', off);
      const hp = win(t, 1.40, 1.50), poke = t > 1.5 ? 0.8 * Math.max(0, Math.sin(2 * Math.PI * 3 * (t - 1.5))) : 0;
      const hs = lerp(1.3, 1, eo(hp));
      headG.setAttribute('opacity', f2(hp));
      headG.setAttribute('transform', `translate(${f2(tip[0] + ux * poke)} ${f2(tip[1] + uy * poke)}) scale(${f2(hs)}) translate(${-tip[0]} ${-tip[1]})`);
      const tp = win(t, 1.45, 1.75);
      tag.style.opacity = tp > 0 ? '1' : '0';
      tag.style.transform = `scale(${f2(ebk(tp))}) rotate(-3deg)`;
    };
  } };

  /* ===== E05 동그라미 강조 — 빨간 펜 손그림 타원이 소시지를 감싸고 «이거!» 메모 ===== */
  P.E05 = { L: 4, still: STILL('grill'), init(st) {
    const r = base(st, IMG('grill'));
    const all = el(r, 'inset:0');
    const s = svgBox(all, '0 0 160 90');
    const R = rng(55), cx = 83, cy = 34.8, rx = 28, ry = 15.8, a0 = -2.45;
    const basePts = [...Array(24)].map((_, i) => { const a = a0 + (i / 23) * 1.08 * 2 * Math.PI, k = 1 + (R() * 2 - 1) * 0.04; return [cx + rx * k * Math.cos(a), cy + ry * k * Math.sin(a)]; });
    const D0 = smooth(basePts, false), DV = [0, 1, 2].map(() => smooth(jitter(basePts, 0.4, R), false));
    const halo = sv(s, 'path', { d: D0, fill: 'none', stroke: 'rgba(255,255,255,.55)', 'stroke-width': 2.4, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1 });
    const pen = sv(s, 'path', { d: D0, fill: 'none', stroke: RED, 'stroke-width': 1.2, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1 });
    const memoG = sv(s, 'g', {});
    const memo = sv(memoG, 'text', { x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 8, 'font-weight': 900, fill: RED, stroke: '#fff', 'stroke-width': 1.3, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-family': FONT });
    memo.textContent = '이거!';
    return (t) => {
      const show = t >= 1.0, fade = 1 - eio(win(t, 3.7, 3.95));
      all.style.opacity = show ? f2(fade) : '0';
      if (!show) return;
      const drawn = t >= 1.6;
      const d = drawn ? DV[Math.floor((t - 1.6) / 0.12) % 3] : D0;
      halo.setAttribute('d', d); pen.setAttribute('d', d);
      const off = drawn ? '0' : f2(1 - eo(win(t, 1.0, 1.6)));
      halo.setAttribute('stroke-dashoffset', off); pen.setAttribute('stroke-dashoffset', off);
      const mp = win(t, 1.55, 1.80);
      memoG.setAttribute('opacity', mp > 0 ? '1' : '0');
      memoG.setAttribute('transform', `translate(116 13) rotate(-6) scale(${f2(ebk(mp))})`);
    };
  } };

  /* ===== E06 말풍선 — 대표 실제 대사(받아쓰기 그대로) 말풍선이 «퐁» 떠서 3.6초까지 머묾(소리 없음) ===== */
  P.E06 = { L: 4, still: STILL('djitalk'), init(st) {
    const r = base(st, IMG('djitalk'));
    // 꼬리 끝(70.6%, 52.8%) = 코·입 쪽 커튼 빈 곳(얼굴은 안 덮음)
    const all = el(r, 'inset:0;transform-origin:70.6% 52.8%;opacity:0;will-change:transform');
    const s = svgBox(all, '0 0 160 90', 'filter:drop-shadow(0 .5cqw .9cqw rgba(0,0,0,.25))');
    const x0 = 117.6, x1 = 157.6, y0 = 4.4, y1 = 30.6, rr = 5, bx1 = 121.2, bx2 = 128.6, tx = 113, ty = 47.5;
    const D = `M${x0 + rr} ${y0}H${x1 - rr}A${rr} ${rr} 0 0 1 ${x1} ${y0 + rr}V${y1 - rr}A${rr} ${rr} 0 0 1 ${x1 - rr} ${y1}H${bx2}L${tx} ${ty}L${bx1} ${y1}H${x0 + rr}A${rr} ${rr} 0 0 1 ${x0} ${y1 - rr}V${y0 + rr}A${rr} ${rr} 0 0 1 ${x0 + rr} ${y0}Z`;
    sv(s, 'path', { d: D, fill: '#fff', stroke: INK, 'stroke-width': 0.96, 'stroke-linejoin': 'round' });
    el(all, `left:73.5%;top:4.9%;width:25cqw;height:16.1cqw;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${INK};font-weight:800;font-size:3.4cqw;line-height:1.22;letter-spacing:-.01em;text-align:center;white-space:nowrap`,
      '<div>여러분,</div><div>게임 유튜브</div><div>아닙니다!</div>');
    return (t) => {
      if (t < 1.0) { all.style.opacity = '0'; return; }
      const p = win(t, 1.0, 1.22), q = win(t, 3.6, 3.8);
      const sc = lerp(0.2, 1, ebk(p)) * lerp(1, 0.9, eio(q));
      const rot = t > 1.22 ? -1.5 + 0.5 * Math.sin(2 * Math.PI * 0.9 * (t - 1.22)) : -1.5;
      all.style.opacity = f2(clamp(p / 0.4) * (1 - eio(q)));
      all.style.transform = `scale(${f2(sc)}) rotate(${f2(rot)}deg)`;
    };
  } };

  /* ===== E07 반짝이·파티클 — 하리보 가게 앞에 별 반짝이 22개·금빛 가루 40개(같은 t 면 같은 그림) ===== */
  P.E07 = { L: 4, still: STILL('haribo'), init(st) {
    const r = base(st, IMG('haribo'));
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block';
    r.append(cv);
    const ctx = cv.getContext('2d');
    const R = rng(7);
    // 얼굴(가로 .28~.69)을 피해 오른쪽 가게·간판 쪽과 왼쪽 위 건물 쪽에만
    const REG = [[0.71, 0.985, 0.05, 0.74], [0.02, 0.26, 0.05, 0.6]];
    const pick = () => { const g = R() < 0.66 ? REG[0] : REG[1]; return [g[0] + R() * (g[1] - g[0]), g[2] + R() * (g[3] - g[2])]; };
    const stars = [...Array(22)].map(() => { const [x, y] = pick(); return { x, y, s: 2.2 + R() * 2.4, t0: 1.0 + R() * 0.8, per: 0.95 + R() * 0.55, rot: R() * 90 }; });
    const dust = [...Array(40)].map(() => { const [x, y] = pick(); return { x, y: Math.min(0.96, y + 0.12 + R() * 0.12), d: 0.5 + R() * 0.5, t0: 1.0 + R() * 1.0, per: 1.5 + R() * 0.6, sw: R() * 6.28, amp: 0.4 + R() * 0.8 }; });
    return (t) => {
      const W = Math.max(2, Math.round((r.clientWidth || 854) * Math.min(2, window.devicePixelRatio || 1))), H = Math.round((W * 9) / 16);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
      if (t < 1.0) return;
      const cq = W / 100;
      ctx.shadowColor = 'rgba(120,70,0,.55)'; ctx.shadowBlur = 0.5 * cq;
      for (const d of dust) {
        if (t < d.t0) continue;
        const age = (t - d.t0) % d.per; if (age > 1.5) continue;
        const p = age / 1.5, x = d.x * W + Math.sin(d.sw + age * 3.2) * d.amp * cq, y = d.y * H - 6 * cq * age;
        ctx.fillStyle = `rgba(255,205,96,${f2(0.85 * Math.sin(Math.PI * p))})`;
        ctx.beginPath(); ctx.arc(x, y, (d.d * cq) / 2, 0, 6.2832); ctx.fill();
      }
      for (const s of stars) {
        if (t < s.t0) continue;
        const age = (t - s.t0) % s.per; if (age > 0.9) continue;
        const p = age / 0.9, k = Math.pow(Math.sin(Math.PI * p), 1.2), size = s.s * cq * k;
        if (size < 0.4) continue;
        const x = s.x * W, y = s.y * H;
        ctx.shadowBlur = 0;
        const g = ctx.createRadialGradient(x, y, 0, x, y, size * 0.95);
        g.addColorStop(0, `rgba(255,255,255,${f2(0.85 * k)})`); g.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, size * 0.95, 0, 6.2832); ctx.fill();
        ctx.shadowColor = 'rgba(120,70,0,.6)'; ctx.shadowBlur = 0.45 * cq;
        ctx.save(); ctx.translate(x, y); ctx.rotate(((s.rot + 45 * p) * Math.PI) / 180);
        ctx.fillStyle = `rgba(255,246,190,${f2(0.98 * k)})`;
        for (let q = 0; q < 2; q++) {
          ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.17, 0); ctx.lineTo(0, size); ctx.lineTo(-size * 0.17, 0); ctx.closePath(); ctx.fill();
          ctx.rotate(Math.PI / 2);
        }
        ctx.restore();
      }
      ctx.shadowBlur = 0;
    };
  } };

  /* ===== E08 워터마크 — 오른쪽 아래 반투명 BUYLIFE 글자가 1초부터 끝까지 그대로(작고 흐리게) ===== */
  P.E08 = { L: 4, still: STILL('sea'), init(st) {
    const r = base(st, IMG('sea'));
    const wm = el(r, 'right:3.5cqw;bottom:3cqw;font-weight:700;font-size:2.7cqw;color:#fff;white-space:nowrap;letter-spacing:.01em;text-shadow:0 0 .4cqw rgba(0,0,0,.55);opacity:0', 'AIMaster | BUYLIFE');
    const chip = el(r, 'left:2.6cqw;top:max(2.6cqw, 34px);padding:.7cqw 1.5cqw;border-radius:99px;background:rgba(16,14,12,.74);font-weight:700;font-size:2.7cqw;white-space:nowrap;opacity:0', '워터마크 = 작고 흐리게, 처음부터 끝까지');
    return (t) => {
      wm.style.opacity = f2(0.42 * eio(win(t, 1.0, 1.4)));
      const c = eo(win(t, 1.45, 1.75));
      chip.style.opacity = f2(c); chip.style.transform = `translateY(${f2((1 - c) * -1.2)}cqw)`;
    };
  } };

  /* ===== E09 채널 버그 — 왼쪽 위 «● AIMaster | BUYLIFE»가 밀려 나와 끝까지 떠 있음 ===== */
  P.E09 = { L: 4, still: STILL('tfa'), init(st) {
    const r = base(st, IMG('tfa'));
    // 확정 현장 버그(bug_live_badge.html) 모양: 한 알약 안 두 칸 · 빨강 칸 900 · 어두운 칸 700 — 휴대폰에서도 읽히게 2.7cqw(안쪽 여백은 줄여 폭을 아낌)
    // 자리: 왼쪽 위 그대로, 위쪽만 «✨ 라이브» 꼬리표 바로 밑(max(2.4cqw, 34px))
    const pill = el(r, 'left:3.2cqw;top:max(2.4cqw, 34px);display:flex;align-items:center;border-radius:999px;overflow:hidden;filter:drop-shadow(0 .6cqw 1.8cqw rgba(0,0,0,.35));opacity:0');
    pill.style.position = 'absolute';
    const red = document.createElement('span');
    red.style.cssText = 'display:block;background:#C8283A;color:#fff;font-weight:900;font-size:2.7cqw;line-height:1.2;padding:.9cqw 1.3cqw 1cqw;white-space:nowrap';
    red.innerHTML = '<span class="eE-dot">●</span> AIMaster';
    const dark = document.createElement('span');
    dark.style.cssText = 'display:block;background:rgba(14,14,16,.72);color:#fff;font-weight:700;font-size:2.7cqw;line-height:1.2;padding:.9cqw 1.6cqw 1cqw 1.3cqw;white-space:nowrap';
    dark.textContent = 'BUYLIFE';
    pill.append(red, dark);
    const dot = red.querySelector('.eE-dot');
    return (t) => {
      if (t < 1.0) { pill.style.opacity = '0'; return; }
      pill.style.opacity = '1';
      const a = eo(win(t, 1.0, 1.3)), b = eo(win(t, 1.15, 1.45));
      red.style.clipPath = `inset(0 ${f2((1 - a) * 100)}% 0 0)`;
      dark.style.clipPath = `inset(0 ${f2((1 - b) * 100)}% 0 0)`;
      dot.style.opacity = t < 1.5 ? '1' : f2(0.675 + 0.325 * Math.cos(2 * Math.PI * (t - 1.5)));
    };
  } };

  /* ===== E10 구독 버튼 — 알약 판이 뜨고 2.1초에 커서가 «구독»을 눌러 «구독중», 알림 종이 흔들림(우리 색·그림) ===== */
  P.E10 = { L: 4.5, still: STILL('tfb'), init(st) {
    const r = base(st, IMG('tfb'));
    // 판 = 가로 34cqw(33~67), 아래에서 9cqw. 단추 가운데 = (50, 44.75)cqw
    const pill = el(r, 'left:33cqw;top:40.25cqw;width:34cqw;height:7cqw;border-radius:999px;background:rgba(22,19,14,.85);display:flex;align-items:center;justify-content:space-between;padding:0 2cqw;box-shadow:0 .8cqw 2cqw rgba(0,0,0,.3);opacity:0');
    const thumb = el(pill, `position:relative;width:5cqw;height:5cqw;display:flex;align-items:center;justify-content:center;font-family:${EMOJI};font-size:3.9cqw;line-height:1`, '👍');
    const btn = el(pill, `position:relative;width:16cqw;height:5cqw;border-radius:.9cqw;background:${RED};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:3.6cqw;color:#fff;white-space:nowrap`, '구독');
    const bell = el(pill, `position:relative;width:5cqw;height:5cqw;display:flex;align-items:center;justify-content:center;font-family:${EMOJI};font-size:3.9cqw;line-height:1;transform-origin:50% 12%`, '🔔');
    const ring = el(r, 'left:46cqw;top:40.75cqw;width:8cqw;height:8cqw;border-radius:50%;border:.45cqw solid #fff;opacity:0');
    const cur = el(r, 'left:0;top:0;width:3.2cqw;height:4.8cqw;opacity:0;transform-origin:0 0;filter:drop-shadow(0 .3cqw .5cqw rgba(0,0,0,.4))');
    const cs = svgBox(cur, '0 0 12 18', '', 'xMinYMin meet');
    sv(cs, 'path', { d: 'M1 1L1 15.2L4.6 11.9L7.1 17.2L9.4 16.1L6.9 10.9L11.6 10.6Z', fill: '#fff', stroke: INK, 'stroke-width': 1, 'stroke-linejoin': 'round' });
    const P0 = [88, 54], P1 = [72, 37], P2 = [50.6, 45.3];
    return (t) => {
      if (t < 1.0) { pill.style.opacity = cur.style.opacity = ring.style.opacity = '0'; return; }
      const a = eo(win(t, 1.0, 1.3));
      pill.style.opacity = f2(a); pill.style.transform = `translateY(${f2((1 - a) * 3)}cqw)`;
      const m = eio(win(t, 1.3, 2.05)), u = 1 - m;
      const x = u * u * P0[0] + 2 * u * m * P1[0] + m * m * P2[0], y = u * u * P0[1] + 2 * u * m * P1[1] + m * m * P2[1];
      const press = t >= 2.06 && t < 2.22 ? 0.85 + 0.15 * Math.abs((t - 2.14) / 0.08) : 1;
      cur.style.opacity = f2(clamp(win(t, 1.3, 1.45)) * (1 - win(t, 4.1, 4.4)));
      cur.style.transform = `translate(${f2(x)}cqw, ${f2(y)}cqw) scale(${f2(clamp(press, 0.85, 1))})`;
      const rp = win(t, 2.1, 2.6);
      ring.style.opacity = rp > 0 && rp < 1 ? f2(1 - rp) : '0';
      ring.style.transform = `scale(${f2(lerp(0.3, 1.6, eo(rp)))})`;
      const done = t >= 2.15;
      btn.textContent = done ? '구독중' : '구독';
      btn.style.background = done ? '#6b6457' : RED;
      const bp = win(t, 2.45, 3.25);
      bell.style.transform = `rotate(${f2(bp > 0 && bp < 1 ? 22 * Math.sin(2 * Math.PI * 4 * (t - 2.45)) * (1 - bp) : 0)}deg)`;
      const tp = win(t, 3.25, 3.65);
      thumb.style.transform = `scale(${f2(1 + 0.6 * Math.sin(Math.PI * tp))})`;
    };
  } };

  /* ===== E11 진행 막대 — 맨 아래 빨간 막대가 일정한 속도로 차오르고 남은 초가 줄어듦 ===== */
  P.E11 = { L: 5, still: STILL('plaque'), init(st) {
    const r = base(st, IMG('plaque'));
    const bar = el(r, 'left:0;right:0;bottom:.8cqw;height:1.4cqw;background:rgba(255,255,255,.28);opacity:0');
    const fill = el(bar, `left:0;top:0;bottom:0;width:0;background:${RED}`);
    el(bar, 'left:33.3%;top:0;bottom:0;width:.3cqw;background:#fff;opacity:.9');
    el(bar, 'left:66.6%;top:0;bottom:0;width:.3cqw;background:#fff;opacity:.9');
    const dot = el(bar, 'left:0;top:50%;width:2cqw;height:2cqw;margin:-1cqw 0 0 -1cqw;border-radius:50%;background:#fff;box-shadow:0 0 .6cqw rgba(0,0,0,.45)');
    const chip = el(r, 'right:2cqw;bottom:3.8cqw;padding:.6cqw 1.5cqw;border-radius:99px;background:rgba(16,14,12,.8);font-weight:800;font-size:2.7cqw;white-space:nowrap;font-variant-numeric:tabular-nums;opacity:0');
    return (t) => {
      const v = win(t, 1.0, 1.2);
      bar.style.opacity = chip.style.opacity = t < 1.0 ? '0' : f2(v);
      const p = win(t, 1.0, 4.8);   // 진행 막대는 이징 없이 일정하게
      fill.style.width = f2(p * 100) + '%'; dot.style.left = f2(p * 100) + '%';
      chip.textContent = `0:0${Math.max(0, Math.ceil(4.8 - t - 1e-6))} 남음`;
    };
  } };

  /* ===== E12 설명용 타임라인 그래픽 — 재생 막대가 지나가고 1.6초에 B롤 칸이 «영상 2» 줄에 «툭» ===== */
  P.E12 = { L: 5, still: STILL('E12'), init(st) {
    const r = base(st, null, '#1c1c22');
    // 10/10 고침: 글자 2.2·2.4 → 2.7cqw · 전체를 7.4cqw 아래로(맨 위 눈금 «0:00»이 «✨ 라이브» 꼬리표 자리를 비키게) · 눈금 간격 8 → 7.85cqw(«0:10» 이 오른쪽 끝에 안 닿게)
    const DY = 7.4, SX = 7.85;
    const X = (s) => 17 + SX * s;   // 0:00~0:10 → 17~95.5cqw
    const ruler = el(r, `left:0;top:${2.6 + DY}cqw;right:0;height:6cqw`);
    for (let s = 0; s <= 10; s++) {
      el(ruler, `left:${f2(X(s))}cqw;top:${s % 2 ? 4.1 : 3.3}cqw;width:.22cqw;height:${s % 2 ? 1.7 : 2.5}cqw;margin-left:-.11cqw;background:#7d7a86`);
      if (s % 2 === 0) el(ruler, `left:${f2(X(s))}cqw;top:-.2cqw;transform:translateX(-50%);font-weight:700;font-size:2.7cqw;color:#c9c3b6;white-space:nowrap;font-variant-numeric:tabular-nums`, `0:${String(s).padStart(2, '0')}`);
    }
    const ROWS = [['영상 2', 11.2 + DY], ['영상 1', 23.2 + DY], ['소리', 35.2 + DY]];
    ROWS.forEach(([name, y]) => {
      el(r, `left:2cqw;top:${f2(y)}cqw;width:13.4cqw;height:10cqw;border-radius:.8cqw;background:#2a2a33;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:2.7cqw;color:#e9e6df;white-space:nowrap`, name);
      el(r, `left:${X(0)}cqw;top:${f2(y)}cqw;width:${f2(SX * 10)}cqw;height:10cqw;border-radius:.8cqw;background:#24242c`);
    });
    const clip = (s0, s1, y, img, color, border) => {
      const c = el(r, `left:${f2(X(s0) + 0.2)}cqw;top:${f2(y)}cqw;width:${f2(SX * (s1 - s0) - 0.4)}cqw;height:10cqw;border-radius:.8cqw;overflow:hidden;background:${color};border:.3cqw solid ${border}`);
      if (img) el(c, `inset:.5cqw;border-radius:.4cqw;background:url("${img}") left center/auto 100% repeat-x;opacity:.92`);
      return c;
    };
    clip(0, 4, 23.2 + DY, IMG('tfa'), '#2f6fd6', '#8fb4ff');
    clip(4, 10, 23.2 + DY, IMG('tfa'), '#2f6fd6', '#8fb4ff');
    const aud = clip(0, 10, 35.2 + DY, null, '#2e9e5b', '#7fe0a6');
    const R = rng(12);
    for (let i = 0; i < 40; i++) { const h = 1.5 + R() * 6.5; el(aud, `left:${f2(0.8 + i * 1.92)}cqw;top:${f2(4.7 - h / 2)}cqw;width:1.1cqw;height:${f2(h)}cqw;border-radius:.3cqw;background:rgba(255,255,255,.75)`); }
    const broll = clip(4, 7, 11.2 + DY, IMG('plaza'), '#3a2a12', '#ff9a3c');
    broll.style.transformOrigin = '50% 100%'; broll.style.opacity = '0';
    const tag = el(r, `left:${f2(X(7) + 1.2)}cqw;top:${f2(13.4 + DY)}cqw;padding:.7cqw 1.4cqw;border-radius:99px;background:#ff9a3c;color:${INK};font-weight:900;font-size:2.7cqw;white-space:nowrap;transform-origin:0 50%;opacity:0`, 'B롤 끼우기');
    const head = el(r, `left:0;top:${f2(2.2 + DY)}cqw;width:0;height:43.6cqw`);
    el(head, 'left:-.2cqw;top:6.4cqw;width:.4cqw;height:37cqw;background:#ff3b3b;box-shadow:0 0 .8cqw rgba(255,59,59,.6)');
    el(head, 'left:-1.3cqw;top:2.8cqw;width:2.6cqw;height:3.4cqw;background:#ff3b3b;clip-path:polygon(0 0,100% 0,100% 55%,50% 100%,0 55%)');
    return (t) => {
      const s = 2 + 6 * win(t, 1.0, 4.6);
      head.style.transform = `translateX(${f2(X(s))}cqw)`;
      const d = win(t, 1.6, 2.0), land = win(t, 2.0, 2.12);
      broll.style.opacity = t < 1.6 ? '0' : '1';
      broll.style.transform = `translateY(${f2((1 - ebk(d)) * -22)}cqw) scaleY(${f2(t >= 2.0 ? lerp(0.9, 1, eo(land)) : 1)})`;
      const lit = s >= 4 && s <= 7 && t >= 2.0;
      broll.style.borderColor = lit ? '#ffe2a8' : '#ff9a3c';
      broll.style.boxShadow = lit ? '0 0 1.6cqw rgba(255,190,90,.75)' : 'none';
      const tp = win(t, 2.0, 2.3);
      tag.style.opacity = tp > 0 ? '1' : '0'; tag.style.transform = `scale(${f2(ebk(tp))})`;
    };
  } };

  /* ===== E13 인포그래픽·차트 — 갈래별 막대가 차례로 자라고 숫자가 실제 개수에서 멈춤(E 갈래만 빨강) ===== */
  P.E13 = { L: 4.5, still: STILL('E13'), init(st) {
    const r = base(st, null, PAPER);
    const rows = catCounts(), total = rows.reduce((a, x) => a + x[2], 0), max = Math.max(...rows.map((x) => x[2]));
    // 10/10 고침: 글자 2.2·2.6·2.1·1.9 → 2.7cqw 이상 · 이름 칸 26cqw(가장 긴 «스티커·오버레이·그래픽»이 들어가게) · 막대 최대 42cqw
    //   · 제목은 막대 시작선(28.5cqw)에 맞춰 «✨ 라이브» 꼬리표 자리를 비움(휴대폰 306px 무대에서도 꼬리표 오른쪽)
    const BX = 28.5, BL = 42;
    el(r, `left:${BX}cqw;top:3.4cqw;right:3cqw;font-weight:800;font-size:3.6cqw;color:${INK};white-space:nowrap;letter-spacing:-.02em`, `편집 효과 사전 ${total}개 — 갈래별 용어 수`);
    const items = rows.map(([k, name, v], i) => {
      const y = 11 + i * 5.45;
      el(r, `left:1.5cqw;top:${f2(y)}cqw;width:26cqw;height:4cqw;display:flex;align-items:center;justify-content:flex-end;font-weight:700;font-size:2.7cqw;color:#4a443a;white-space:nowrap;letter-spacing:-.03em`, name);
      const len = (v / max) * BL;
      const b = el(r, `left:${BX}cqw;top:${f2(y + 0.3)}cqw;width:${f2(len)}cqw;height:3.4cqw;border-radius:.6cqw;background:${k === 'E' ? RED : '#c9c3b6'};transform-origin:0 50%;transform:scaleX(0)`);
      const n = el(r, `left:${f2(BX + 1 + len)}cqw;top:${f2(y)}cqw;height:4cqw;display:flex;align-items:center;font-weight:800;font-size:2.8cqw;color:${k === 'E' ? RED : INK};font-variant-numeric:tabular-nums;opacity:0`, '0');
      return { k, v, b, n, len, y };
    });
    const e = items.find((x) => x.k === 'E');
    const chip = el(r, `left:${f2(BX + 5.6 + e.len)}cqw;top:${f2(e.y - 0.1)}cqw;padding:.5cqw 1.2cqw;border-radius:99px;background:${RED};color:#fff;font-weight:800;font-size:2.7cqw;white-space:nowrap;transform-origin:0 50%;opacity:0`, '← 지금 보는 갈래');
    el(r, 'left:4cqw;bottom:2cqw;font-weight:600;font-size:2.7cqw;color:#7a7366;white-space:nowrap', '이 사전 용어 목록 기준');
    return (t) => {
      items.forEach((o, i) => {
        const p = eo(win(t, 1.0 + 0.1 * i, 1.6 + 0.1 * i));
        o.b.style.transform = `scaleX(${f2(p)})`;
        o.n.style.opacity = t >= 1.0 + 0.1 * i ? '1' : '0';
        o.n.style.transform = `translateX(${f2(-o.len * (1 - p))}cqw)`;
        o.n.textContent = String(Math.min(o.v, Math.round(o.v * p)));
      });
      const c = win(t, 2.15, 2.4);
      chip.style.opacity = c > 0 ? '1' : '0'; chip.style.transform = `scale(${f2(ebk(c))})`;
    };
  } };

  /* ===== E14 지도 애니메이션 — 코드로 그린 가상 지도에 피렌체→시에나 길이 그려지고 핀이 «톡» ===== */
  P.E14 = { L: 5, still: STILL('plaza'), init(st) {
    const r = base(st, IMG('plaza'));
    const id = 'eEmap' + ++UID;
    const card = el(r, `left:21cqw;top:11.1cqw;width:58cqw;height:34cqw;border-radius:1.6cqw;overflow:hidden;background:${PAPER};box-shadow:0 1.2cqw 3cqw rgba(0,0,0,.45);opacity:0`);
    const s = svgBox(card, '0 0 580 340');
    const defs = sv(s, 'defs', {});
    const mask = sv(defs, 'mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 580, height: 340 });
    // 가상 지도: 언덕 3 · 강 1 · 길 2 (실제 나라·지역 윤곽 아님)
    sv(s, 'path', { d: smooth([[30, 60], [120, 30], [210, 55], [230, 120], [160, 160], [60, 140]], true), fill: '#d9ecc9' });
    sv(s, 'path', { d: smooth([[330, 40], [450, 30], [540, 70], [520, 150], [410, 140], [340, 100]], true), fill: '#cfe6c0' });
    sv(s, 'path', { d: smooth([[90, 220], [190, 200], [250, 250], [220, 320], [120, 320], [70, 280]], true), fill: '#d4e8c4' });
    sv(s, 'path', { d: smooth([[0, 175], [90, 160], [170, 190], [260, 168], [360, 200], [450, 182], [580, 210]], false), fill: 'none', stroke: '#8cc4ea', 'stroke-width': 11, 'stroke-linecap': 'round' });
    sv(s, 'path', { d: smooth([[40, 20], [150, 95], [300, 120], [470, 260], [560, 330]], false), fill: 'none', stroke: '#d6d0c4', 'stroke-width': 7, 'stroke-linecap': 'round' });
    sv(s, 'path', { d: smooth([[580, 90], [430, 110], [330, 230], [250, 330]], false), fill: 'none', stroke: '#d6d0c4', 'stroke-width': 7, 'stroke-linecap': 'round' });
    const A = [255, 82], B = [302, 258];
    const RD = smooth([A, [215, 120], [262, 152], [330, 168], [300, 205], [258, 222], B], false);
    sv(mask, 'path', { d: RD, fill: 'none', stroke: '#fff', 'stroke-width': 26, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 });
    const reveal = mask.lastChild;
    const route = sv(s, 'g', { mask: `url(#${id})` });
    sv(route, 'path', { d: RD, fill: 'none', stroke: '#fff', 'stroke-width': 11, 'stroke-linecap': 'round' });
    sv(route, 'path', { d: RD, fill: 'none', stroke: RED, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-dasharray': '12 9' });
    const guide = sv(s, 'path', { d: RD, fill: 'none', stroke: 'none' });
    // 출발점 피렌체
    sv(s, 'circle', { cx: A[0], cy: A[1], r: 9, fill: INK, stroke: '#fff', 'stroke-width': 4 });
    // 지명 글자 23 → 27(= 2.7cqw, 휴대폰 9px 이상) — 10/10 점검 반영
    const lab = (x, y, str, anchor) => { const tx = sv(s, 'text', { x, y, 'text-anchor': anchor || 'start', 'font-size': 27, 'font-weight': 800, fill: INK, stroke: PAPER, 'stroke-width': 7, 'paint-order': 'stroke', 'stroke-linejoin': 'round', 'font-family': FONT }); tx.textContent = str; return tx; };
    lab(A[0] + 18, A[1] + 9, '피렌체');
    const sienaLab = lab(B[0] + 22, B[1] + 9, '시에나'); sienaLab.setAttribute('opacity', '0');
    // 자동차
    const car = sv(s, 'g', {});
    sv(car, 'rect', { x: -15, y: -8, width: 30, height: 14, rx: 4, fill: '#2f6fd6', stroke: '#fff', 'stroke-width': 2 });
    sv(car, 'rect', { x: -5, y: -13, width: 14, height: 7, rx: 2.5, fill: '#2f6fd6', stroke: '#fff', 'stroke-width': 2 });
    sv(car, 'circle', { cx: -8, cy: 7, r: 3.6, fill: INK }); sv(car, 'circle', { cx: 8, cy: 7, r: 3.6, fill: INK });
    // 도착 핀 + 그림자
    const shadow = sv(s, 'ellipse', { cx: B[0], cy: B[1] + 3, rx: 10, ry: 3.5, fill: 'rgba(0,0,0,.28)', opacity: 0 });
    const pin = sv(s, 'g', { opacity: 0 });
    sv(pin, 'path', { d: 'M0 0C-4 -9 -15 -16 -15 -28A15 15 0 1 1 15 -28C15 -16 4 -9 0 0Z', fill: RED, stroke: '#fff', 'stroke-width': 3 });
    sv(pin, 'circle', { cx: 0, cy: -28, r: 5.5, fill: '#fff' });
    const done = el(card, `left:66%;top:82.5%;padding:.5cqw 1.4cqw;border-radius:99px;background:${INK};color:#fff;font-weight:900;font-size:2.8cqw;white-space:nowrap;transform-origin:0 50%;opacity:0`, '도착!');
    // 정직 표시 1.7 → 2.7cqw. 커진 글자가 «도착!»과 겹치지 않게 카드 오른쪽 위로
    el(card, `right:1.4cqw;top:1.2cqw;font-weight:700;font-size:2.7cqw;color:#6f685b;white-space:nowrap;text-shadow:0 0 .4cqw ${PAPER}, 0 0 .4cqw ${PAPER}`, '가상 지도(그림)');
    let LEN = 0;
    return (t) => {
      if (!LEN) { try { LEN = guide.getTotalLength(); } catch (e) { LEN = 1; } }
      const c = eo(win(t, 1.0, 1.3));
      if (r.img) r.img.style.filter = c > 0 ? `blur(${f2(0.6 * c)}cqw) brightness(${f2(1 - 0.3 * c)})` : '';
      card.style.opacity = t < 1.0 ? '0' : f2(c);
      card.style.transform = `scale(${f2(lerp(0.92, 1, c))})`;
      const p = eio(win(t, 1.3, 2.9));
      reveal.setAttribute('stroke-dashoffset', f2(1 - p));
      const pt = guide.getPointAtLength(LEN * p), pt2 = guide.getPointAtLength(Math.min(LEN, LEN * p + 2)), pt0 = guide.getPointAtLength(Math.max(0, LEN * p - 2));
      const ang = (Math.atan2(pt2.y - pt0.y, pt2.x - pt0.x) * 180) / Math.PI;
      car.setAttribute('opacity', t >= 1.3 ? '1' : '0');
      car.setAttribute('transform', `translate(${f2(pt.x)} ${f2(pt.y - 6)}) rotate(${f2(Math.abs(ang) > 90 ? ang - 180 : ang)}) scale(${Math.abs(ang) > 90 ? -1 : 1} 1)`);
      const dp = win(t, 2.9, 3.2);
      pin.setAttribute('opacity', dp > 0 ? '1' : '0');
      pin.setAttribute('transform', `translate(${B[0]} ${f2(B[1] - 60 * (1 - ebk(dp)))})`);
      shadow.setAttribute('opacity', f2(dp)); shadow.setAttribute('rx', f2(4 + 8 * eo(dp)));
      sienaLab.setAttribute('opacity', f2(win(t, 3.0, 3.2)));
      const dn = win(t, 3.2, 3.5);
      done.style.opacity = dn > 0 ? '1' : '0'; done.style.transform = `scale(${f2(ebk(dn))})`;
    };
  } };

  /* ===== E15 설명 박스 — 왼쪽에서 «독일박물관» 설명 카드가 미끄러져 들어와 약 3초 머묾 ===== */
  P.E15 = { L: 4.5, still: STILL('museum'), init(st) {
    const r = base(st, IMG('museum'));
    // 대표 셀카가 거울 저장이라 간판 글자가 바로 보이게 좌우를 뒤집은 정지 그림 — 대표는 오른쪽, 카드는 왼쪽 빈 곳
    const card = el(r, 'left:4cqw;top:22%;width:40cqw;padding:1.8cqw 2.4cqw 1.9cqw 3.2cqw;background:rgba(16,14,12,.86);border-radius:.6cqw;box-shadow:0 1cqw 2.4cqw rgba(0,0,0,.35);opacity:0');
    el(card, `left:0;top:0;bottom:0;width:.8cqw;background:${RED};border-radius:.6cqw 0 0 .6cqw`);
    const t1 = document.createElement('div'); t1.style.cssText = 'position:relative;font-weight:900;font-size:4.4cqw;line-height:1.2;color:#fff;white-space:nowrap;letter-spacing:-.02em'; t1.textContent = '독일박물관';
    const t2 = document.createElement('div'); t2.style.cssText = 'position:relative;margin-top:.6cqw;font-weight:700;font-size:2.7cqw;line-height:1.25;color:#d8d2c4;white-space:nowrap'; t2.textContent = '뮌헨 · 과학·기술 박물관';
    card.append(t1, t2);
    return (t) => {
      if (t < 1.0) { card.style.opacity = '0'; return; }
      const a = eo(win(t, 1.0, 1.4)), out = eio(win(t, 3.9, 4.3));
      card.style.opacity = f2(1 - out);
      card.style.transform = `translateX(${f2(-44 * (1 - a) - 44 * out)}cqw)`;
      card.style.clipPath = `inset(0 ${f2((1 - a) * 100)}% 0 0)`;
      const b = eo(win(t, 1.25, 1.55)), c = eo(win(t, 1.4, 1.7));
      t1.style.opacity = f2(b); t1.style.transform = `translateY(${f2((1 - b) * 2)}cqw)`;
      t2.style.opacity = f2(c); t2.style.transform = `translateY(${f2((1 - c) * 2)}cqw)`;
    };
  } };

  /* ===== E16 필름 그레인·먼지 — 알갱이(겹쳐 섞기) + 먼지·털·긁힘(보통 섞기) 캔버스 2장, 초당 24장 ===== */
  P.E16 = { L: 4, still: STILL('plaque'), init(st) {
    const r = base(st, IMG('plaque'));
    const A = document.createElement('canvas'); A.width = 256; A.height = 144;
    A.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;mix-blend-mode:overlay;opacity:0';
    const B = document.createElement('canvas'); B.width = 854; B.height = 480;
    B.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;opacity:0';
    r.append(A, B);
    const ca = A.getContext('2d'), cb = B.getContext('2d'), img = ca.createImageData(256, 144), D = img.data;
    return (t) => {
      const k = win(t, 1.0, 1.3);
      if (k <= 0) { A.style.opacity = B.style.opacity = '0'; if (r.img) r.img.style.filter = ''; return; }
      const fr = Math.floor(t * 24), R = rng(1000 + fr);
      if (r.img) r.img.style.filter = `sepia(${f2(0.28 * k)}) contrast(${f2(1 + 0.08 * k)}) brightness(${f2(1 + (R() * 2 - 1) * 0.03 * k)})`;
      for (let i = 0; i < D.length; i += 4) { const v = Math.floor(R() * 256); D[i] = D[i + 1] = D[i + 2] = v; D[i + 3] = 255; }
      ca.putImageData(img, 0, 0);
      A.style.opacity = f2(0.68 * k);
      cb.clearRect(0, 0, 854, 480);
      const n = 6 + Math.floor(R() * 5);
      for (let i = 0; i < n; i++) {
        const x = R() * 854, y = R() * 480, white = R() < 0.5;
        cb.fillStyle = white ? 'rgba(255,255,255,.85)' : 'rgba(10,8,6,.8)';
        cb.strokeStyle = cb.fillStyle;
        if (R() < 0.55) { cb.beginPath(); cb.arc(x, y, 1 + R() * 2.4, 0, 6.2832); cb.fill(); }
        else { cb.lineWidth = 1 + R() * 0.8; cb.beginPath(); cb.moveTo(x, y); cb.quadraticCurveTo(x + (R() - 0.5) * 18, y + (R() - 0.5) * 18, x + (R() - 0.5) * 26, y + (R() - 0.5) * 26); cb.stroke(); }
      }
      const S = rng(5000 + Math.floor(t / 0.3));
      if (S() < 0.4) { const x = 40 + S() * 774; cb.fillStyle = 'rgba(255,255,255,.35)'; cb.fillRect(x, 0, 1.4, 480); }
      B.style.opacity = f2(k);
    };
  } };

  /* ===== E17 테두리 프레임 — 화면이 살짝 줄고 노란 테두리가 시계 방향으로 그려지며 모서리 꺾쇠 ===== */
  P.E17 = { L: 4, still: STILL('plaza'), init(st) {
    const r = base(st, IMG('plaza'), INK);
    const s = svgBox(r, '0 0 160 90');
    const x = 5.76, y = 3.24, w = 148.48, h = 83.52, k = 3.84;
    const D = `M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`;
    const border = sv(s, 'path', { d: D, fill: 'none', stroke: YEL, 'stroke-width': 2.24, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1, opacity: 0 });
    const g = 1.4, a = 3.52;
    const corners = [[x - g, y - g, 1, 1], [x + w + g, y - g, -1, 1], [x + w + g, y + h + g, -1, -1], [x - g, y + h + g, 1, -1]].map(([cx, cy, sx, sy]) =>
      sv(s, 'path', { d: `M${f2(cx)} ${f2(cy + sy * a)}V${f2(cy)}H${f2(cx + sx * a)}`, fill: 'none', stroke: '#fff', 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0, 'data-cx': cx, 'data-cy': cy }));
    // 촬영 장소 = 대표 내레이션(«코지모 1세 동상 … 피렌체에서 1시간 반») + 시뇨리아 광장 기마상으로 확인
    const tag = el(r, `left:50%;bottom:.9cqw;padding:.5cqw 1.8cqw;border-radius:99px;background:${YEL};color:${INK};font-weight:900;font-size:2.7cqw;white-space:nowrap;opacity:0`, '피렌체에서');
    return (t) => {
      const sh = eio(win(t, 1.0, 1.4));
      if (r.img) r.img.style.transform = `scale(${f2(lerp(1, 0.92, sh))})`;
      border.setAttribute('opacity', t >= 1.0 ? '1' : '0');
      border.setAttribute('stroke-dashoffset', f2(1 - eio(win(t, 1.0, 1.6))));
      corners.forEach((c, i) => {
        const p = win(t, 1.6 + 0.05 * i, 1.85 + 0.05 * i), cx = +c.dataset.cx, cy = +c.dataset.cy;
        c.setAttribute('opacity', p > 0 ? '1' : '0');
        c.setAttribute('transform', `translate(${f2(cx)} ${f2(cy)}) scale(${f2(ebk(p))}) translate(${f2(-cx)} ${f2(-cy)})`);
      });
      const tp = win(t, 1.9, 2.2);
      tag.style.opacity = tp > 0 ? '1' : '0'; tag.style.transform = `translateX(-50%) scale(${f2(ebk(tp))})`;
    };
  } };

  /* ===== E18 블렌드 모드 — 곱하기(흰색이 사라짐) → 스크린(검은색이 사라짐) ===== */
  P.E18 = { L: 5, still: STILL('sea'), init(st) {
    const r = base(st, IMG('sea'));
    const im = document.createElement('img');
    im.src = IMG('djitalk'); im.alt = ''; im.draggable = false; im.decoding = 'async';
    im.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;object-fit:cover;display:block;filter:grayscale(1) contrast(1.4) brightness(1.15);mix-blend-mode:multiply;opacity:0';
    r.append(im);
    const lights = el(r, 'inset:0;background:#000;mix-blend-mode:screen;opacity:0;overflow:hidden');
    const l1 = el(lights, 'left:0;top:0;width:70cqw;height:70cqw;border-radius:50%;background:radial-gradient(circle, rgba(255,150,50,1) 0%, rgba(255,140,40,.6) 32%, rgba(255,140,40,0) 70%)');
    const l2 = el(lights, 'left:0;top:0;width:56cqw;height:56cqw;border-radius:50%;background:radial-gradient(circle, rgba(255,214,120,1) 0%, rgba(255,205,110,.55) 36%, rgba(255,205,110,0) 70%)');
    const chip = el(r, 'left:2.6cqw;top:max(2.6cqw, 34px);padding:.7cqw 1.6cqw;border-radius:1cqw;background:rgba(16,14,12,.8);font-weight:800;font-size:2.7cqw;line-height:1.3;white-space:nowrap;opacity:0');
    return (t) => {
      const a = eio(win(t, 1.0, 1.4)) * (1 - win(t, 2.5, 2.7));
      const b = win(t, 2.5, 2.7) * (1 - eio(win(t, 4.6, 5.0)));
      im.style.opacity = f2(a); lights.style.opacity = f2(b);
      const u = t - 2.6;
      l1.style.transform = `translate(${f2(-22 + 12 * u)}cqw, ${f2(-14 + 2 * Math.sin(u))}cqw)`;
      l2.style.transform = `translate(${f2(40 + 9 * u)}cqw, ${f2(8 - 1.6 * Math.sin(u * 1.3))}cqw)`;
      const mul = t < 2.6;
      chip.innerHTML = mul ? '곱하기(Multiply)<br><span style="font-weight:700;color:#ffd27a">흰색이 사라져요</span>' : '스크린(Screen)<br><span style="font-weight:700;color:#ffd27a">검은색이 사라져요</span>';
      chip.style.opacity = f2(mul ? a : b);
    };
  } };

  /* ===== E24 커서 강조·화면 확대 — 그림으로 그린 가짜 화면: 커서 → 클릭 물결 → 버튼 쪽 1.8배 → 복귀 ===== */
  P.E24 = { L: 5, still: STILL('E24'), init(st) {
    const r = base(st, null, '#d9d4c9');
    // 버튼 가운데 = (80.5cqw, 44.45cqw) → 확대 기준점(가로 80.5% · 세로 79.02%)
    const zoom = el(r, 'inset:0;transform-origin:80.5% 79.02%;will-change:transform');
    const winEl = el(zoom, 'left:4cqw;top:3cqw;width:92cqw;height:50.25cqw;border-radius:1.2cqw;background:#fff;box-shadow:0 1cqw 3cqw rgba(0,0,0,.18);overflow:hidden');
    const top = el(winEl, 'left:0;top:0;right:0;height:5cqw;background:#f1eee8;border-bottom:.2cqw solid #e3dfd6');
    // 창 단추 3개·주소 막대는 «✨ 라이브» 꼬리표(무대 왼쪽 위, 휴대폰 306px 무대에서 가로 23cqw 까지) 오른쪽으로 비켜 둠
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => el(top, `left:${f2(20.6 + i * 2.2)}cqw;top:1.7cqw;width:1.6cqw;height:1.6cqw;border-radius:50%;background:${c}`));
    // 주소 막대: 글자 2 → 2.7cqw(휴대폰 9px 이상)
    el(top, 'left:29.5cqw;top:.7cqw;width:52cqw;height:3.6cqw;border-radius:99px;background:#fff;border:.2cqw solid #e3dfd6;display:flex;align-items:center;justify-content:center;padding:0 1.6cqw;font-weight:600;font-size:2.7cqw;color:#5a554c;white-space:nowrap', 'class-video-effects.buylife.xyz');
    for (let i = 0; i < 4; i++) el(winEl, `left:2.4cqw;top:${8.6 + i * 4.6}cqw;width:${14 - (i % 2) * 3}cqw;height:2.2cqw;border-radius:.6cqw;background:#e9e5dc`);
    [[22, 8.4], [57, 8.4]].forEach(([lx, ty]) => {
      const c = el(winEl, `left:${lx}cqw;top:${ty}cqw;width:31cqw;height:24cqw;border-radius:1cqw;border:.2cqw solid #e3dfd6;background:#fbfaf7`);
      el(c, 'left:1.8cqw;top:1.8cqw;width:18cqw;height:2.4cqw;border-radius:.5cqw;background:#3b3730');
      for (let j = 0; j < 4; j++) el(c, `left:1.8cqw;top:${6.2 + j * 3.6}cqw;width:${26 - j * 4}cqw;height:1.6cqw;border-radius:.5cqw;background:#e4e0d7`);
    });
    const btn = el(winEl, `left:67cqw;top:38.65cqw;width:19cqw;height:5.6cqw;border-radius:.9cqw;background:${RED};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:2.8cqw;color:#fff;white-space:nowrap;box-shadow:0 .5cqw 1.2cqw rgba(232,68,46,.35)`, '프롬프트 복사');
    const halo = el(zoom, 'left:0;top:0;width:7cqw;height:7cqw;margin:-3.5cqw 0 0 -3.5cqw;border-radius:50%;background:rgba(255,212,0,.4);opacity:0');
    const rip = [0, 1].map(() => el(zoom, 'left:80.5cqw;top:44.45cqw;width:7cqw;height:7cqw;margin:-3.5cqw 0 0 -3.5cqw;border-radius:50%;border:.5cqw solid #FFD400;opacity:0'));
    const cur = el(zoom, 'left:0;top:0;width:4.2cqw;height:6.3cqw;transform-origin:0 0;opacity:0;filter:drop-shadow(0 .3cqw .5cqw rgba(0,0,0,.35))');
    const cs = svgBox(cur, '0 0 12 18', '', 'xMinYMin meet');
    sv(cs, 'path', { d: 'M1 1L1 15.2L4.6 11.9L7.1 17.2L9.4 16.1L6.9 10.9L11.6 10.6Z', fill: '#fff', stroke: INK, 'stroke-width': 1, 'stroke-linejoin': 'round' });
    const spot = el(r, 'inset:0;background:radial-gradient(ellipse 15cqw 8cqw at 80.5% 79.02%, rgba(0,0,0,0) 60%, rgba(0,0,0,.55) 100%);opacity:0');
    const P0 = [14, 12], P1 = [40, 46], P2 = [80.5, 44.45];
    return (t) => {
      const m = eio(win(t, 1.0, 1.7)), u = 1 - m;
      const x = u * u * P0[0] + 2 * u * m * P1[0] + m * m * P2[0], y = u * u * P0[1] + 2 * u * m * P1[1] + m * m * P2[1];
      const press = t >= 1.72 && t < 1.88 ? 0.85 : 1;
      const vis = t >= 1.0 ? '1' : '0';
      cur.style.opacity = vis; halo.style.opacity = vis;
      cur.style.transform = `translate(${f2(x)}cqw, ${f2(y)}cqw) scale(${press})`;
      halo.style.transform = `translate(${f2(x)}cqw, ${f2(y)}cqw)`;
      rip.forEach((c, i) => {
        const p = win(t, 1.75 + i * 0.1, 2.25 + i * 0.1);
        c.style.opacity = p > 0 && p < 1 ? f2(1 - p) : '0';
        c.style.transform = `scale(${f2(lerp(0.5, 1.8, eo(p)))})`;
      });
      btn.textContent = t >= 1.8 ? '복사됨' : '프롬프트 복사';
      const z = eio(win(t, 1.9, 2.5)) * (1 - eio(win(t, 3.9, 4.5)));
      zoom.style.transform = `scale(${f2(1 + 0.8 * z)})`;
      spot.style.opacity = f2(z);
    };
  } };

  /* ===== E25 비네팅 — 네 모서리가 0.6초에 걸쳐 어두워져 가운데로 눈이 모임 ===== */
  P.E25 = { L: 4, still: STILL('plaza'), init(st) {
    const r = base(st, IMG('plaza'));
    const v = el(r, 'inset:0;background:radial-gradient(ellipse 75% 70% at 50% 50%, rgba(0,0,0,0) 48%, rgba(0,0,0,.35) 72%, rgba(0,0,0,.72) 100%);opacity:0');
    const chip = el(r, 'left:2.6cqw;top:max(2.6cqw, 34px);padding:.7cqw 1.6cqw;border-radius:99px;background:rgba(16,14,12,.78);font-weight:800;font-size:2.7cqw;white-space:nowrap;opacity:0', '가운데로 눈이 모여요');
    return (t) => {
      v.style.opacity = f2(eio(win(t, 1.0, 1.6)));
      chip.style.opacity = f2(eo(win(t, 1.6, 1.9)));
    };
  } };

  /* ===== E27 낙서 애니메이션 — 하늘에 해·구름·새·하트 낙서가 한 획씩, 다 그린 뒤 손그림 떨림 ===== */
  P.E27 = { L: 5, still: STILL('tuscany'), init(st) {
    const r = base(st, IMG('tuscany'));
    const s = svgBox(r, '0 0 160 90', 'filter:drop-shadow(0 0 .25cqw rgba(0,0,0,.35))');
    const R = rng(27);
    const strokes = [];   // [모양 3가지, 색, 시작, 끝]
    const add = (pts, closed, color, a, b) => { strokes.push({ v: [0, 1, 2].map((i) => smooth(i ? jitter(pts, 0.35, R) : pts, closed)), color, a, b }); };
    const sun = [24, 15.5];
    add([...Array(14)].map((_, i) => [sun[0] + 6.4 * Math.cos((i / 14) * 6.2832 - 1.2), sun[1] + 6.4 * Math.sin((i / 14) * 6.2832 - 1.2)]), true, YEL, 1.0, 1.5);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.39; add([[sun[0] + 9 * Math.cos(a), sun[1] + 9 * Math.sin(a)], [sun[0] + 12.4 * Math.cos(a), sun[1] + 12.4 * Math.sin(a)]], false, YEL, 1.4 + i * 0.045, 1.5 + i * 0.045); }
    add([[43, 16.5], [41.5, 13], [45, 10.2], [49, 11], [51.5, 7.6], [56.5, 7.2], [59.5, 10.2], [63.5, 9.8], [66.2, 12.6], [64.8, 16.2], [59, 17], [50, 17.2]], true, '#ffffff', 1.7, 2.1);
    add([[72, 9.5], [74.5, 7.4], [77, 9.8], [79.5, 7.4], [82, 9.5]], false, INK, 2.0, 2.2);
    add([[84, 15.5], [86, 13.9], [88, 15.8], [90, 13.9], [92, 15.5]], false, INK, 2.2, 2.4);
    add([[70.5, 25], [68.4, 22.4], [69.6, 20], [72.1, 20.4], [73.2, 22.2], [74.4, 20.4], [76.9, 20], [78, 22.4], [75.9, 25], [73.2, 28.2]], true, RED, 2.3, 2.7);
    add([[9, 41.6], [18, 40.6], [27, 41.2], [36, 40], [46, 40.8]], false, YEL, 2.75, 3.0);
    const paths = strokes.map((o) => sv(s, 'path', { d: o.v[0], fill: 'none', stroke: o.color, 'stroke-width': 1.1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }));
    const word = el(r, `left:5.6%;top:31.2%;font-weight:900;font-size:5cqw;color:#fff;white-space:nowrap;letter-spacing:-.01em;text-shadow:${OUTLINE(INK, 0.28)};transform-origin:20% 70%;opacity:0`, '여행 중!');
    return (t) => {
      const boil = Math.floor(t / 0.12) % 3;
      strokes.forEach((o, i) => {
        const p = win(t, o.a, o.b), drawn = t >= 3.0;
        paths[i].setAttribute('d', o.v[drawn ? boil : 0]);
        paths[i].setAttribute('stroke-dashoffset', f2(1 - eio(p)));
        paths[i].setAttribute('opacity', t >= o.a ? '1' : '0');
      });
      const wp = win(t, 2.6, 3.0);
      word.style.opacity = wp > 0 ? '1' : '0';
      const jig = t >= 3.0 ? [0, 0.15, -0.15][boil] : 0;
      word.style.transform = `scale(${f2(ebk(wp))}) rotate(${f2(-5 + jig)}deg)`;
    };
  } };

  /* ===== E28 카운트다운 — 3 → 2 → 1 → «시작!»(둘레 원이 1초마다 시계처럼 줄어듦, 효과음 없음) ===== */
  P.E28 = { L: 5, still: STILL('tfb'), init(st) {
    const r = base(st, IMG('tfb'));
    const dim = el(r, 'inset:0;background:rgba(0,0,0,.35);opacity:0');
    const ringBox = el(r, 'left:33cqw;top:11.125cqw;width:34cqw;height:34cqw;opacity:0');
    const rs = svgBox(ringBox, '-17 -17 34 34', '', 'xMidYMid meet');
    sv(rs, 'circle', { cx: 0, cy: 0, r: 15, fill: 'none', stroke: 'rgba(255,255,255,.22)', 'stroke-width': 1 });
    const ring = sv(rs, 'circle', { cx: 0, cy: 0, r: 15, fill: 'none', stroke: YEL, 'stroke-width': 1, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 0, transform: 'rotate(-90)' });
    const num = el(r, 'left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22cqw;line-height:1;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 .8cqw 2.4cqw rgba(0,0,0,.35);opacity:0');
    const go = el(r, `left:50%;top:50%;padding:1.6cqw 5cqw 1.8cqw;border-radius:99px;background:${RED};font-weight:900;font-size:7cqw;line-height:1.1;color:#fff;white-space:nowrap;box-shadow:0 1cqw 2.4cqw rgba(0,0,0,.35);opacity:0`, '시작!');
    return (t) => {
      dim.style.opacity = f2(win(t, 1.0, 1.2));
      if (t < 1.0) { ringBox.style.opacity = num.style.opacity = go.style.opacity = '0'; return; }
      if (t < 4.0) {
        const k = Math.floor(t - 1.0), f = t - 1.0 - k;
        num.textContent = String(3 - k);
        const a = eo(f / 0.18);
        num.style.opacity = f2(clamp(f / 0.18) * (1 - win(f, 0.8, 1.0)));
        num.style.transform = `scale(${f2(lerp(1.5, 1, a))})`;
        ringBox.style.opacity = '1';
        ring.setAttribute('stroke-dashoffset', f2(f));
        go.style.opacity = '0';
      } else {
        num.style.opacity = '0'; ringBox.style.opacity = '0';
        const g = win(t, 4.0, 4.3);
        go.style.opacity = g > 0 ? '1' : '0';
        go.style.transform = `translate(-50%, -50%) scale(${f2(ebk(g))})`;
      }
    };
  } };

  /* ===== E30 QR코드 — 진짜로 찍히는 QR(이 사전 주소)이 뜨고 노란 꺾쇠가 조여 오며 안내 글 ===== */
  P.E30 = { L: 4.5, still: STILL('tfb'), init(st) {
    const r = base(st, IMG('tfb'));
    // 한 변 26cqw(카드 세로의 46%) · 오른쪽 5cqw · 아래 7cqw — 얼굴은 피하고 어깨는 덮음(방송 오버레이 표준)
    const panel = el(r, 'right:5cqw;bottom:7cqw;width:26cqw;height:26cqw;padding:1.6cqw;border-radius:1.4cqw;background:#fff;box-shadow:0 1cqw 2.6cqw rgba(0,0,0,.35);opacity:0');
    const qs = svgBox(panel, '0 0 33 33', 'position:relative;shape-rendering:crispEdges', 'xMidYMid meet');
    sv(qs, 'path', { d: QR_PATH, fill: '#000' });
    const L0 = 69, T0 = 23.25, S = 26;   // 판 왼쪽 위 = (100-5-26, 56.25-7-26)cqw
    const brk = [[0, 0, 1, 1], [1, 0, -1, 1], [1, 1, -1, -1], [0, 1, 1, -1]].map(([ax, ay, sx, sy]) => {
      const b = el(r, `left:${L0 + ax * S}cqw;top:${T0 + ay * S}cqw;width:0;height:0;opacity:0`);
      el(b, `left:${sx > 0 ? -0.9 : -4.3}cqw;top:${sy > 0 ? -0.9 : -0.9}cqw;width:5.2cqw;height:1cqw;border-radius:.5cqw;background:${YEL}`);
      el(b, `left:-0.9cqw;top:${sy > 0 ? -0.9 : -4.3}cqw;width:1cqw;height:5.2cqw;border-radius:.5cqw;background:${YEL}`);
      if (sx < 0) b.firstChild.style.left = '-4.3cqw';
      if (sx < 0) b.lastChild.style.left = '-0.1cqw';
      b._v = [-sx, -sy];
      return b;
    });
    const chip = el(r, 'right:5cqw;top:12.2cqw;padding:1cqw 1.8cqw;border-radius:1.2cqw;background:rgba(22,19,14,.86);font-weight:800;font-size:3cqw;line-height:1.25;color:#fff;text-align:right;white-space:nowrap;opacity:0', '휴대폰 카메라로<br>찍어 보세요');
    return (t) => {
      if (t < 1.0) { panel.style.opacity = chip.style.opacity = '0'; brk.forEach((b) => { b.style.opacity = '0'; }); return; }
      const a = win(t, 1.0, 1.3);
      panel.style.opacity = f2(clamp(a / 0.3)); panel.style.transform = `scale(${f2(lerp(0.6, 1, ebk(a)))})`;
      const c = eo(win(t, 1.2, 1.6)), fl = win(t, 1.6, 1.78);
      const flash = fl > 0 && fl < 1 ? 1 - 0.6 * Math.sin(Math.PI * fl) : 1;
      brk.forEach((b) => {
        b.style.opacity = t >= 1.2 ? f2(flash) : '0';
        b.style.transform = `translate(${f2(b._v[0] * 4 * (1 - c))}cqw, ${f2(b._v[1] * 4 * (1 - c))}cqw)`;
      });
      const h = eo(win(t, 1.5, 1.8));
      chip.style.opacity = f2(h); chip.style.transform = `translateX(${f2((1 - h) * 6)}cqw)`;
    };
  } };
}
