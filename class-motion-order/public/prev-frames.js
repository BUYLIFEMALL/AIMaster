// 📺 방송 화면 틀 · 💬 예능·방송 자막 (F코드) — 인서트컷 양식표의 공용 틀을 그대로 쓴다
// 원본: ~/repos/kobec-tools/insert_order/ (frames/frames-lib.js · frames/palette.js · 그림 · 이 파일)
//       → tools/publish_to_site.py 가 season-src/motion/prev-frames.js · season-src/motion/frames/ 로 복사한다. 여기서 직접 고치지 말 것.
// 규칙: 틀은 1920×1080 무대를 «그림자 영역(Shadow DOM)»에 넣고 칸 폭에 맞춰 줄인다 → 페이지 CSS(.chip·.src·.st…)와 섞이지 않음.
//       run(t) = 시각 고정(같은 t면 같은 그림). 등장 2.5초 안 → 정지(차분 규칙), 끝에 1초 멈췄다 처음으로.
//       사람 위에 얹는 틀 = 대표 실제 장면 위에, 그 장면에서 뽑은 색으로(색 맞춤 — 10/4 대표 승인).
//       방문자가 «내 사진으로 미리보기»를 올리면 그 사진을 장면으로 깔고 색도 그 사진에 맞춘다(사진 틀은 사진 칸도 그 사진).
import './frames/palette.js';
import './frames/frames-lib.js';
import './frames/frames-lib-2.js';   // 심화 2차 조각 묶음

const BASE = './frames/';
const MERGED = new Set(['F18', 'F20', 'F26']);           // 기존 E03·T16·B01·B03 보강 — 새 카드 아님
const PHOTO_KEY = { F01: 'image', F02: 'image', F05: 'image', F15: 'image' };   // «내 사진»을 넣을 사진 칸(한 장짜리 틀만)

export function register(P, H) {
  const F = globalThis.NDFRAMES, PAL = globalThis.NDPALETTE;
  if (!F || !PAL) throw new Error('방송 틀 공용 파일(frames-lib.js·palette.js)을 읽지 못함');
  const { h, IMG, onImg } = H;
  const cache = new Map();                                // 장면 → 색(한 번만 계산)
  const scenePal = (key, done) => {
    if (cache.has(key)) return done(cache.get(key));
    const im = new Image();
    im.onload = () => { try { const p = PAL.fromScene(im).pal; cache.set(key, p); done(p); } catch (e) { /* 색 계산 실패 → 기본색 유지 */ } };
    im.src = BASE + ({ bg_wood: 'bg_studio.svg', bg_hall: 'bg_hall.svg', bg_talk: 'bg_talk.svg', ph_bag: 'ph_bag.svg', ph_box: 'ph_box.svg', ph_ceramic: 'ph_ceramic.svg', ph_fire: 'ph_fire.svg', ph_parcel: 'ph_parcel.svg', ph_salad: 'ph_salad.svg' }[key] || key + '.svg');
  };
  for (const code of F.list()) {
    if (MERGED.has(code)) continue;
    const f = F.FR[code];
    P[code] = { L: f.len + 1, init(st) {
      const host = h('<div class="fill"></div>');
      st.append(host);
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>:host{display:block;overflow:hidden}${F.CSS}.ndf{transform-origin:0 0}</style><div class="ndf"></div>`;
      const stage = root.querySelector('.ndf');
      let tNow = 0, w0 = -1;
      const draw = () => {
        const user = IMG && IMG.user ? IMG.userURL : '';
        const data = {}, opts = { base: BASE, pal: PAL.brand() };
        if (user && PHOTO_KEY[code]) data[PHOTO_KEY[code]] = user;
        if (f.overlay) {
          const key = (f.D && f.D.scene) || 'bg_talk';
          if (user) { opts.bg = user; try { opts.pal = PAL.fromScene(IMG.user).pal; } catch (e) { /* 기본색 */ } }
          else { opts.bg = key; const p = cache.get(key); if (p) opts.pal = p; else scenePal(key, (pal) => { if (!(IMG && IMG.user)) PAL.apply(stage, pal); }); }
        }
        F.render(stage, code, data, opts);
        F.seek(stage, tNow);
      };
      draw();
      if (onImg) onImg(draw);
      return (t) => {
        const w = st.clientWidth || 1;
        if (w !== w0) { w0 = w; stage.style.transform = `scale(${w / 1920})`; }
        tNow = Math.min(t, f.len);
        F.seek(stage, tNow);
      };
    } };
  }
}
