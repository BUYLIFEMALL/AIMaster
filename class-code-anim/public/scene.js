// 표현법 7겹 — 장면 하나를 «시간 t의 순수 함수»로 그린다(같은 t면 언제 그려도 같은 그림 · Math.random 없음).
//   draw(ctx, w, h, t, L) — t: 0~8초 · L: { light, depth, cam, bounce, walk, focus, beat } 켜짐/꺼짐
//   바닷가 아이스크림 트럭: 아이가 걸어 들어와(걷기·깊이) 폴짝 서고(탄력) 딸기 한 덩이가 콘에 «톡» 얹히고(박자) 신나서 말한다(시선·카메라) · 하루가 저문다(조명)
export const LEN = 8;
export const LAYERS = ['light', 'depth', 'cam', 'bounce', 'walk', 'focus', 'beat'];
const W = 960, H = 540, GY = 430;                 // 논리 크기 · 땅 높이
const FONT = "'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// 박자: 아이스크림이 닿는 순간(5.6초) 0.14초 멈춤 → 시간을 다시 매김
const HIT = 5.6, HOLD = 0.14;
function retime(t, L) { if (!L.beat) return t; if (t < HIT) return t; if (t < HIT + HOLD) return HIT; return t - HOLD; }

function sky(t, L) {
  const p = L.light ? clamp(t / LEN * 2.1, 0, 2) : 0;   // 0 낮 · 1 노을 · 2 밤
  const day = [[150, 205, 238], [228, 243, 250]], dusk = [[242, 140, 92], [252, 214, 160]], night = [[22, 30, 66], [58, 62, 108]];
  const k1 = clamp(p), k2 = clamp(p - 1);
  const top = k2 > 0 ? mix(dusk[0], night[0], k2) : mix(day[0], dusk[0], k1);
  const bot = k2 > 0 ? mix(dusk[1], night[1], k2) : mix(day[1], dusk[1], k1);
  return { top, bot, dusk: k1 * (1 - k2), night: k2 };
}

// 걷기: 0~4초 동안 x 150 → 450. 발 고정이면 딛은 발은 땅에 그대로, 아니면 발이 미끄러짐
const X0 = 150, X1 = 450, WALK = 4, STEP = 0.5;
function walker(t, L) {
  const v = (X1 - X0) / WALK, S = v * STEP;            // 한 걸음 = 몸이 반 초에 가는 거리
  if (t >= WALK) return { x: X1, f1: X1 - 9, f2: X1 + 9, lift1: 0, lift2: 0, moving: false };
  const x = X0 + v * t;
  if (!L.walk) {                                        // 미끄러지는 발: 몸과 상관없이 흔들림
    const s = Math.sin(t * Math.PI * 2 * 1.3);
    return { x, f1: x - 14 * s, f2: x + 14 * s, lift1: 0, lift2: 0, moving: true };
  }
  const k = Math.floor(t / STEP), u = t / STEP - k;
  const plant = X0 + S * (k + 0.5);                     // 이번 걸음에 딛고 있는 발 자리(고정)
  const from = plant - S, to = plant + S;               // 들린 발: 뒤에서 앞으로 호를 그리며
  const sw = from + (to - from) * ease(u), lift = Math.sin(u * Math.PI) * 14;
  return k % 2 ? { x, f1: plant, f2: sw, lift1: 0, lift2: lift, moving: true } : { x, f1: sw, f2: plant, lift1: lift, lift2: 0, moving: true };
}

// 인물: kind = kid(밀짚모자 아이) · bear(백곰 사장님) · gran(양산 든 할머니)
function person(ctx, x, gy, col, o = {}) {
  const sx = o.sx || 1, sy = o.sy || 1, hop = o.hop || 0, kind = o.kind || 'kid';
  const E = (px, py, a, b, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(px, py, a, b, 0, 0, 7); ctx.fill(); };
  ctx.save(); ctx.translate(x, gy - hop); ctx.scale(sx, sy);
  const f1 = (o.f1 ?? x - 9) - x, f2 = (o.f2 ?? x + 9) - x, skin = kind === 'bear' ? '#F7F4EE' : '#F6CDA4';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind !== 'bear') {                                  // 무릎이 살짝 굽는 다리 + 신발
    for (const [hx, fx, up] of [[-5, f1, o.lift1 || 0], [5, f2, o.lift2 || 0]]) { ctx.strokeStyle = skin; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(hx, -44); ctx.quadraticCurveTo((hx + fx) / 2 + 5 + up * 0.5, -24 - up * 0.4, fx, -6 - up); ctx.stroke(); ctx.fillStyle = kind === 'kid' ? '#E4572E' : '#7A5AA6'; ctx.beginPath(); ctx.ellipse(fx + 4, -4 - up, 11, 5.5, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = kind === 'kid' ? '#2F5FA8' : col; roundRect(ctx, -19, -62, 38, kind === 'kid' ? 26 : 40, 9); ctx.fill();
  }
  ctx.fillStyle = col; roundRect(ctx, -18, -98, 36, 46, 13); ctx.fill();
  if (kind === 'kid') { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-18, -84, 36, 5); ctx.fillRect(-18, -72, 36, 5); }
  if (kind === 'bear') { ctx.fillStyle = '#FF8FA3'; roundRect(ctx, -13, -86, 26, 40, 7); ctx.fill(); }
  const sw = o.arm || 0, cheer = o.cheer || 0; ctx.strokeStyle = kind === 'bear' ? skin : col; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(-15, -88); ctx.lineTo(-25 - sw, -58 - cheer * 62); ctx.moveTo(15, -88); ctx.lineTo(25 + sw, -58 - cheer * 62); ctx.stroke(); E(-25 - sw, -56 - cheer * 64, 5.5, 5.5, skin); E(25 + sw, -56 - cheer * 64, 5.5, 5.5, skin);
  if (kind === 'bear') { E(-15, -136, 8, 8, skin); E(15, -136, 8, 8, skin); E(-15, -136, 4, 4, '#F5B8C0'); E(15, -136, 4, 4, '#F5B8C0'); }
  if (kind === 'gran') E(0, -134, 12, 10, '#E9E6EE');
  E(0, -118, 22, 21, skin); if (kind === 'gran') { ctx.fillStyle = '#E9E6EE'; ctx.beginPath(); ctx.arc(0, -120, 22, Math.PI, 0); ctx.fill(); }
  if (kind === 'kid') { ctx.fillStyle = '#4A2E1F'; ctx.beginPath(); ctx.arc(0, -121, 22, Math.PI * 0.95, Math.PI * 0.05); ctx.fill(); E(0, -128, 34, 7, '#F2C668'); ctx.fillStyle = '#F2C668'; roundRect(ctx, -19, -148, 38, 22, 11); ctx.fill(); ctx.fillStyle = '#E4572E'; ctx.fillRect(-19, -134, 38, 5); }
  if (kind === 'bear') { ctx.fillStyle = '#E4572E'; roundRect(ctx, -15, -147, 30, 10, 4); ctx.fill(); E(0, -110, 9, 6.5, '#E6DFD2'); E(0, -113, 3.6, 2.6, '#2B2B33'); }
  E(-8, -117, 2.6, 3.4, '#2B2B33'); E(8, -117, 2.6, 3.4, '#2B2B33'); E(-14, -110, 4.4, 2.8, 'rgba(240,110,110,.45)'); E(14, -110, 4.4, 2.8, 'rgba(240,110,110,.45)');
  if (o.talk) E(0, -106, 5, 2 + o.talk * 4, '#8C2F39'); else { ctx.strokeStyle = '#2B2B33'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -110, 5, 0.3, 2.84); ctx.stroke(); }
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

export function draw(ctx, cw, ch, t0, L) {   // L.view = [가운데 x, 가운데 y, 배율] (선택)
  const t = retime(((t0 % LEN) + LEN) % LEN, L);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cw, ch);
  const s = Math.min(cw / W, ch / H); ctx.translate((cw - W * s) / 2, (ch - H * s) / 2); ctx.scale(s, s);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  if (L.view) { const [vx, vy, vz] = L.view; ctx.translate(W / 2, H / 2); ctx.scale(vz, vz); ctx.translate(-vx, -vy); }   // 카드에서 볼 곳만 확대

  const sk = sky(t, L), wk = walker(t, L);
  // 박자: 닿는 순간 흔들림(0.25초 동안 잦아듦)
  if (L.beat && t0 % LEN >= HIT && t0 % LEN < HIT + 0.4) { const d = 1 - (t0 % LEN - HIT) / 0.4; ctx.translate(Math.sin(t0 * 95) * 7 * d, Math.cos(t0 * 80) * 5 * d); }
  // 카메라: 6초부터 손님 쪽으로 1.0 → 1.15배
  const z = L.cam ? 1 + 0.15 * ease((t - 6) / 1.8) : 1;
  const camX = 70 * (t / LEN);                          // 카메라는 내내 오른쪽으로 천천히(깊이가 보이게)
  const ax = wk.x - camX;
  if (z !== 1) { ctx.translate(ax, GY - 80); ctx.scale(z, z); ctx.translate(-ax, -(GY - 80)); }
  const sp = (k) => (L.depth ? k : 1);                  // 깊이 끄면 모든 겹이 같은 빠르기
  const X = (wx, k = 1) => wx - camX * sp(k);

  // 하늘
  const g = ctx.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, rgb(sk.top)); g.addColorStop(1, rgb(sk.bot));
  ctx.fillStyle = g; ctx.fillRect(-200, -200, W + 400, GY + 200);
  if (L.light && sk.night > 0.2) { ctx.fillStyle = rgb([255, 255, 230], sk.night * 0.9); for (let i = 0; i < 14; i++) { ctx.fillRect((i * 137) % W, 30 + (i * 53) % 150, 2.5, 2.5); } }
  // 해 → 달 (조명 겹을 켜면 움직인다)
  if (L.light && sk.night < 0.6) { ctx.fillStyle = rgb(mix([255, 246, 200], [255, 196, 110], sk.dusk), 1 - sk.night); ctx.beginPath(); ctx.arc(250 - camX * sp(0.05), 100 + clamp(t / 4) * 170, 34, 0, 7); ctx.fill(); }
  if (L.light && sk.night > 0.2) { ctx.fillStyle = rgb([255, 244, 200], sk.night); ctx.beginPath(); ctx.arc(170, 92, 26, 0, 7); ctx.fill(); ctx.fillStyle = rgb(mix(sk.top, sk.bot, 0.2)); ctx.beginPath(); ctx.arc(182, 84, 23, 0, 7); ctx.fill(); }
  // 뒤 겹: 바다와 섬
  ctx.fillStyle = rgb(mix(mix([92, 180, 205], [236, 138, 96], sk.dusk * 0.55), [26, 44, 84], sk.night)); ctx.fillRect(-200, GY - 150, W + 400, 150);
  ctx.fillStyle = rgb(mix([104, 158, 150], [38, 54, 84], sk.night)); for (const [ix, iw, ih] of [[90, 130, 62], [330, 90, 38], [760, 170, 84], [1010, 110, 50]]) { ctx.beginPath(); ctx.ellipse(X(ix, 0.2), GY - 149, iw, ih, 0, Math.PI, 0); ctx.fill(); }
  ctx.strokeStyle = rgb([255, 255, 255], 0.35 - 0.2 * sk.night); ctx.lineWidth = 3; ctx.lineCap = 'round'; for (let i = 0; i < 16; i++) { const wx = X(-60 + (i * 173) % 1150, 0.3) + Math.sin(t * 1.2 + i) * 8, wy = GY - 134 + (i * 29) % 78; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 26 + (i % 3) * 12, wy); ctx.stroke(); }
  { const bx = X(250, 0.25) + t * 4, by = GY - 112 + Math.sin(t * 1.6) * 2; ctx.fillStyle = rgb(mix([255, 255, 255], [150, 156, 190], sk.night)); ctx.beginPath(); ctx.moveTo(bx, by - 46); ctx.lineTo(bx + 28, by - 8); ctx.lineTo(bx, by - 8); ctx.fill(); ctx.fillStyle = rgb(mix([228, 87, 46], [110, 60, 70], sk.night)); ctx.beginPath(); ctx.moveTo(bx - 24, by - 4); ctx.lineTo(bx + 32, by - 4); ctx.lineTo(bx + 22, by + 9); ctx.lineTo(bx - 14, by + 9); ctx.fill(); }
  // 가운데 겹: 줄무늬 오두막
  const HUT = [[239, 111, 108], [86, 163, 166], [244, 180, 84], [120, 140, 200]];
  ctx.fillStyle = rgb(mix([238, 214, 166], [84, 82, 110], sk.night)); ctx.fillRect(-200, GY - 34, W + 400, 40);
  for (let i = 0; i < 10; i++) {
    const hx = X(-130 + i * 142, 0.55), hh = 64 + (i * 23) % 18, c = HUT[i % 4], wall = rgb(mix(c, [58, 62, 98], sk.night * 0.75)), pale = rgb(mix([255, 250, 240], [104, 106, 140], sk.night));
    ctx.fillStyle = pale; ctx.fillRect(hx, GY - 26 - hh, 84, hh + 6); ctx.fillStyle = wall; for (let j = 0; j < 4; j++) ctx.fillRect(hx + j * 24, GY - 26 - hh, 12, hh + 6);
    ctx.fillStyle = wall; ctx.beginPath(); ctx.moveTo(hx - 9, GY - 24 - hh); ctx.lineTo(hx + 42, GY - 66 - hh); ctx.lineTo(hx + 93, GY - 24 - hh); ctx.fill();
    ctx.fillStyle = sk.night > 0.3 ? rgb([255, 214, 120], 0.35 + sk.night * 0.6) : rgb([72, 104, 128]); roundRect(ctx, hx + 28, GY - 14 - hh, 28, 26, 5); ctx.fill();
  }
  // 모래밭
  ctx.fillStyle = rgb(mix([246, 226, 180], [78, 76, 104], sk.night)); ctx.fillRect(-200, GY, W + 400, H - GY + 200);
  ctx.fillStyle = rgb(mix([226, 200, 148], [62, 62, 90], sk.night)); for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.ellipse(X(-60 + (i * 211) % 1260), GY + 18 + (i * 31) % 84, 14, 3, 0, 0, 7); ctx.fill(); }
  // 아이스크림 트럭(땅 겹)
  const sx0 = X(520), lit = L.light ? sk.night : 0, mint = rgb(mix([126, 211, 196], [58, 98, 116], sk.night)), cream = rgb(mix([255, 250, 238], [120, 122, 150], sk.night));
  ctx.fillStyle = 'rgba(60,40,20,.18)'; ctx.beginPath(); ctx.ellipse(sx0 + 190, GY + 12, 215, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = cream; roundRect(ctx, sx0, GY - 206, 380, 196, 26); ctx.fill(); ctx.fillStyle = mint; roundRect(ctx, sx0, GY - 84, 380, 74, 18); ctx.fill(); ctx.fillRect(sx0, GY - 84, 380, 22);
  ctx.fillStyle = lit > 0.2 ? rgb([255, 224, 140]) : rgb([96, 128, 146]); roundRect(ctx, sx0 + 40, GY - 160, 270, 100, 10); ctx.fill();
  person(ctx, sx0 + 236, GY + 10, '#FFFFFF', { kind: 'bear' });                          // 사장님(창 안쪽)
  ctx.fillStyle = mint; ctx.fillRect(sx0 + 20, GY - 60, 320, 26);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#FFFFFF' : '#FF7F93'; const ux = sx0 + 24 + i * 38; ctx.fillRect(ux, GY - 176, 38, 22); ctx.beginPath(); ctx.arc(ux + 19, GY - 154, 19, 0, Math.PI); ctx.fill(); }
  ctx.fillStyle = cream; roundRect(ctx, sx0 + 26, GY - 64, 300, 12, 6); ctx.fill();          // 내놓는 선반
  for (const wx of [sx0 + 82, sx0 + 300]) { ctx.fillStyle = '#2B2F3E'; ctx.beginPath(); ctx.arc(wx, GY - 8, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#E8ECF2'; ctx.beginPath(); ctx.arc(wx, GY - 8, 11, 0, 7); ctx.fill(); }
  ctx.fillStyle = lit > 0.2 ? rgb([255, 236, 150]) : '#FF7F93'; roundRect(ctx, sx0 + 92, GY - 252, 196, 44, 22); ctx.fill();   // 지붕 간판
  ctx.fillStyle = lit > 0.2 ? '#7A2E3C' : '#FFFFFF'; ctx.font = `800 27px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('파도 한 스쿱', sx0 + 190, GY - 229);
  for (let i = 0; i < 9; i++) { const lx = sx0 + 10 + i * 45, ly = GY - 196 + Math.sin(i / 8 * Math.PI) * 13; if (lit > 0.1) { ctx.fillStyle = rgb([255, 220, 120], lit * 0.35); ctx.beginPath(); ctx.arc(lx, ly, 13, 0, 7); ctx.fill(); } ctx.fillStyle = lit > 0.1 ? '#FFE9A8' : ['#F4B454', '#56A3A6', '#EF6F6C'][i % 3]; ctx.beginPath(); ctx.arc(lx, ly, 5, 0, 7); ctx.fill(); }
  // 다른 손님
  const cx = X(975); person(ctx, cx, GY + 8, '#9C7BC4', { kind: 'gran' });
  ctx.strokeStyle = '#6B5640'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 26, GY - 50); ctx.lineTo(cx - 26, GY - 190); ctx.stroke(); ctx.fillStyle = rgb(mix([255, 214, 120], [130, 116, 130], sk.night)); ctx.beginPath(); ctx.arc(cx - 26, GY - 172, 56, Math.PI, 0); ctx.fill(); ctx.fillStyle = rgb(mix([255, 255, 255], [150, 148, 170], sk.night)); ctx.beginPath(); ctx.moveTo(cx - 26, GY - 228); ctx.lineTo(cx - 8, GY - 172); ctx.lineTo(cx - 44, GY - 172); ctx.fill();
  // 아이스크림: 5.3초에 위에서 떨어져 5.6초에 콘에 «톡»
  const bx = sx0 + 110, rim = GY - 98; ctx.fillStyle = '#E0A458'; ctx.beginPath(); ctx.moveTo(bx - 17, rim); ctx.lineTo(bx + 17, rim); ctx.lineTo(bx, GY - 60); ctx.fill(); ctx.strokeStyle = '#B97A35'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - 9, rim); ctx.lineTo(bx + 5, GY - 72); ctx.moveTo(bx + 9, rim); ctx.lineTo(bx - 5, GY - 72); ctx.stroke();
  if (t >= 5.3) {
    const by = t < HIT ? rim - 13 - 130 * (1 - ((t - 5.3) / 0.3) ** 2) : rim - 13, q = L.bounce && t >= HIT ? Math.exp(-(t - HIT) * 7) * Math.cos((t - HIT) * 26) * 0.28 : 0;
    ctx.save(); ctx.translate(bx, by + 13); ctx.scale(1 + q, 1 - q); ctx.fillStyle = '#FF8FA3'; ctx.beginPath(); ctx.arc(0, -13, 20, 0, 7); ctx.fill(); ctx.beginPath(); for (let i = -2; i <= 2; i++) ctx.arc(i * 8.5, -1, 5.5, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-7, -21, 6, 4, -0.6, 0, 7); ctx.fill(); ctx.fillStyle = '#D6324A'; for (const [dx, dy] of [[5, -20], [10, -10], [-3, -9]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.9, 0, 7); ctx.fill(); } ctx.restore();
  }
  if (L.beat && t0 % LEN >= HIT && t0 % LEN < HIT + 0.35) { const k = (t0 % LEN - HIT) / 0.35; ctx.strokeStyle = rgb([255, 255, 255], 1 - k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, rim - 12, 24 + k * 50, 0, 7); ctx.stroke(); }

  // 주인공 손님: 탄력(4.2~5.0초 폴짝)
  let hop = 0, sxA = 1, syA = 1;
  if (t >= 4.2 && t < 5.0) { const u = (t - 4.2) / 0.8; hop = Math.sin(u * Math.PI) * 46; if (L.bounce) { syA = 1 + 0.14 * Math.sin(u * Math.PI); sxA = 1 / syA; } }
  if (L.bounce) { if (t >= 4.06 && t < 4.2) { const u = (t - 4.06) / 0.14; syA = 1 - 0.2 * Math.sin(u * Math.PI); sxA = 1 / syA; } if (t >= 5.0 && t < 5.25) { const u = (t - 5.0) / 0.25; syA = 1 - 0.24 * Math.sin(u * Math.PI); sxA = 1 / syA; } }
  const talk = t >= 6.1 && t < 7.6 ? Math.abs(Math.sin(t * 14)) : 0;
  person(ctx, ax, GY + 12, '#3C8DD0', { cheer: ease((t - 6) / 0.25) * (1 - ease((t - 7.4) / 0.3)), f1: wk.f1 - camX, f2: wk.f2 - camX, lift1: wk.lift1, lift2: wk.lift2, hop, sx: sxA, sy: syA, talk, arm: wk.moving ? 4 : 0 });

  // 시선: 6초부터 말하는 손님만 밝게(나머지는 살짝 어둡게)
  if (L.focus && t >= 5.8) {
    const k = ease((t - 5.8) / 0.5);
    const rg = ctx.createRadialGradient(ax, GY - 70, 60, ax, GY - 70, 260);
    rg.addColorStop(0, 'rgba(10,12,24,0)'); rg.addColorStop(1, `rgba(10,12,24,${0.55 * k})`);
    ctx.fillStyle = rg; ctx.fillRect(-200, -200, W + 400, H + 400);
  }
  // 앞 겹: 밧줄 울타리와 갯풀(가장 빠르게)
  { const post = rgb(mix([150, 108, 70], [52, 44, 58], sk.night)), grass = rgb(mix([108, 158, 92], [36, 62, 66], sk.night)); ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const fx = X(-60 + i * 120, 1.6); ctx.strokeStyle = rgb(mix([214, 182, 128], [92, 84, 100], sk.night)); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(fx + 7, H - 56); ctx.quadraticCurveTo(fx + 67, H - 26, fx + 127, H - 56); ctx.stroke(); ctx.fillStyle = post; roundRect(ctx, fx, H - 70, 15, 80, 5); ctx.fill();
      ctx.strokeStyle = grass; ctx.lineWidth = 5; for (let j = -2; j <= 2; j++) { ctx.beginPath(); ctx.moveTo(fx + 62 + j * 5, H + 4); ctx.quadraticCurveTo(fx + 62 + j * 8, H - 24, fx + 62 + j * 15 + Math.sin(t * 1.8 + i) * 3, H - 40 + Math.abs(j) * 7); ctx.stroke(); } } }
  // 노을·밤 빛
  if (sk.dusk > 0) { ctx.fillStyle = rgb([255, 130, 60], 0.16 * sk.dusk); ctx.fillRect(-200, -200, W + 400, H + 400); }
  if (sk.night > 0) { ctx.fillStyle = rgb([14, 18, 48], 0.32 * sk.night); ctx.fillRect(-200, -200, W + 400, H + 400); }
  // 말풍선
  if (t >= 6.1) {
    const k = ease((t - 6.1) / 0.25); ctx.globalAlpha = k;
    ctx.fillStyle = '#FFFFFF'; roundRect(ctx, ax - 20, GY - 230, 190, 56, 16); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ax + 6, GY - 176); ctx.lineTo(ax + 30, GY - 176); ctx.lineTo(ax + 4, GY - 152); ctx.fill();
    ctx.fillStyle = '#1A1A1A'; ctx.font = `800 26px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('와, 딸기 맛!', ax + 75, GY - 201);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
