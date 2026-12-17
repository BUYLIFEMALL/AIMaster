// 표현법 7겹 — 장면 하나를 «시간 t의 순수 함수»로 그린다(같은 t면 언제 그려도 같은 그림 · Math.random 없음).
//   draw(ctx, w, h, t, L) — t: 0~8초 · L: { light, depth, cam, bounce, walk, focus, beat } 켜짐/꺼짐
//   골목 분식집 앞: 손님이 걸어 들어와(걷기·깊이) 폴짝 서고(탄력) 그릇이 «탁» 놓이고(박자) 요청을 말한다(시선·카메라) · 하루가 저문다(조명)
export const LEN = 8;
export const LAYERS = ['light', 'depth', 'cam', 'bounce', 'walk', 'focus', 'beat'];
const W = 960, H = 540, GY = 430;                 // 논리 크기 · 땅 높이
const FONT = "'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// 박자: 그릇이 닿는 순간(5.6초) 0.14초 멈춤 → 시간을 다시 매김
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

function person(ctx, x, gy, col, o = {}) {
  const sx = o.sx || 1, sy = o.sy || 1, hop = o.hop || 0;
  ctx.save(); ctx.translate(x, gy - hop); ctx.scale(sx, sy);
  const f1 = (o.f1 ?? x - 9) - x, f2 = (o.f2 ?? x + 9) - x;
  ctx.lineCap = 'round'; ctx.strokeStyle = '#2B2B33'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-4, -44); ctx.lineTo(f1, -(o.lift1 || 0)); ctx.moveTo(4, -44); ctx.lineTo(f2, -(o.lift2 || 0)); ctx.stroke();
  ctx.fillStyle = col; roundRect(ctx, -17, -96, 34, 56, 10); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 8;
  const sw = o.arm || 0;
  ctx.beginPath(); ctx.moveTo(-14, -86); ctx.lineTo(-22 - sw, -54); ctx.moveTo(14, -86); ctx.lineTo(22 + sw, -54); ctx.stroke();
  ctx.fillStyle = '#F2C9A0'; ctx.beginPath(); ctx.arc(0, -114, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2B2B33'; ctx.beginPath(); ctx.arc(-6, -116, 2.4, 0, 7); ctx.arc(6, -116, 2.4, 0, 7); ctx.fill();
  if (o.talk) { ctx.beginPath(); ctx.ellipse(0, -106, 4, 2 + o.talk * 3, 0, 0, 7); ctx.fill(); }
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
  // 뒤 겹: 산
  ctx.fillStyle = rgb(mix([120, 160, 140], [40, 50, 80], sk.night)); ctx.beginPath(); ctx.moveTo(X(-200, 0.2), GY - 90);
  for (let i = 0; i <= 8; i++) ctx.lineTo(X(-200 + i * 190, 0.2), GY - 120 - (i % 2 ? 90 : 30));
  ctx.lineTo(X(1500, 0.2), GY); ctx.lineTo(X(-200, 0.2), GY); ctx.fill();
  // 가운데 겹: 집들
  for (let i = 0; i < 9; i++) {
    const hx = X(-120 + i * 150, 0.55), hh = 70 + (i * 37) % 50;
    ctx.fillStyle = rgb(mix([206, 196, 178], [70, 72, 96], sk.night)); ctx.fillRect(hx, GY - 40 - hh, 110, hh + 40);
    ctx.fillStyle = rgb(mix([168, 92, 70], [60, 40, 50], sk.night)); ctx.beginPath(); ctx.moveTo(hx - 8, GY - 40 - hh); ctx.lineTo(hx + 55, GY - 78 - hh); ctx.lineTo(hx + 118, GY - 40 - hh); ctx.fill();
    ctx.fillStyle = sk.night > 0.3 ? rgb([255, 214, 120], 0.35 + sk.night * 0.6) : rgb([120, 150, 170]); ctx.fillRect(hx + 40, GY - 20 - hh, 26, 22);
  }
  // 길
  ctx.fillStyle = rgb(mix([196, 186, 168], [62, 60, 74], sk.night)); ctx.fillRect(-200, GY, W + 400, H - GY + 200);
  // 분식집(땅 겹)
  const sx0 = X(520);
  ctx.fillStyle = rgb(mix([246, 236, 214], [96, 88, 92], sk.night)); ctx.fillRect(sx0, GY - 230, 380, 230);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#FFFFFF' : '#D9443A'; ctx.beginPath(); ctx.moveTo(sx0 + i * 47.5, GY - 168); ctx.lineTo(sx0 + (i + 1) * 47.5, GY - 168); ctx.lineTo(sx0 + (i + 1) * 47.5 + 6, GY - 140); ctx.lineTo(sx0 + i * 47.5 + 6, GY - 140); ctx.fill(); }
  const lit = L.light ? sk.night : 0;
  ctx.fillStyle = lit > 0.2 ? rgb([255, 236, 150]) : '#2F3B57'; roundRect(ctx, sx0 + 90, GY - 222, 200, 46, 8); ctx.fill();
  ctx.fillStyle = lit > 0.2 ? '#7A2E12' : '#FFFFFF'; ctx.font = `800 30px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('골목 분식', sx0 + 190, GY - 199);
  ctx.fillStyle = lit > 0.2 ? rgb([255, 214, 120], 0.95) : rgb([200, 226, 238]); ctx.fillRect(sx0 + 30, GY - 132, 320, 70);
  ctx.fillStyle = rgb(mix([150, 104, 72], [90, 64, 52], sk.night)); ctx.fillRect(sx0 + 20, GY - 62, 340, 62);   // 계산대
  // 주인(계산대 뒤)
  person(ctx, sx0 + 250, GY - 40, '#3E7C59', { talk: 0 });
  ctx.fillStyle = rgb(mix([150, 104, 72], [90, 64, 52], sk.night)); ctx.fillRect(sx0 + 20, GY - 62, 340, 62);
  // 다른 손님
  const cx = X(980); person(ctx, cx, GY + 6, '#7A62A8', {});
  // 그릇: 5.3초에 위에서 떨어져 5.6초에 계산대에 «탁»
  const bx = sx0 + 110; let by = GY - 62;
  if (t < HIT) by = GY - 62 - 150 * (1 - ease((t - 5.3) / 0.3)) * (t < 5.3 ? 1 : 1);
  if (t >= 5.3) { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(bx, by - 10, 30, 12, 0, 0, Math.PI); ctx.fill(); ctx.fillStyle = '#E2533B'; ctx.beginPath(); ctx.ellipse(bx, by - 12, 26, 6, 0, 0, 7); ctx.fill(); }
  if (L.beat && t0 % LEN >= HIT && t0 % LEN < HIT + 0.35) { const k = (t0 % LEN - HIT) / 0.35; ctx.strokeStyle = rgb([255, 255, 255], 1 - k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by - 12, 20 + k * 50, 0, 7); ctx.stroke(); }

  // 주인공 손님: 탄력(4.2~5.0초 폴짝)
  let hop = 0, sxA = 1, syA = 1;
  if (t >= 4.2 && t < 5.0) { const u = (t - 4.2) / 0.8; hop = Math.sin(u * Math.PI) * 46; if (L.bounce) { syA = 1 + 0.14 * Math.sin(u * Math.PI); sxA = 1 / syA; } }
  if (L.bounce) { if (t >= 4.06 && t < 4.2) { const u = (t - 4.06) / 0.14; syA = 1 - 0.2 * Math.sin(u * Math.PI); sxA = 1 / syA; } if (t >= 5.0 && t < 5.25) { const u = (t - 5.0) / 0.25; syA = 1 - 0.24 * Math.sin(u * Math.PI); sxA = 1 / syA; } }
  const talk = t >= 6.1 && t < 7.6 ? Math.abs(Math.sin(t * 14)) : 0;
  person(ctx, ax, GY + 12, '#2F6DB5', { f1: wk.f1 - camX, f2: wk.f2 - camX, lift1: wk.lift1, lift2: wk.lift2, hop, sx: sxA, sy: syA, talk, arm: wk.moving ? 4 : 0 });

  // 시선: 6초부터 말하는 손님만 밝게(나머지는 살짝 어둡게)
  if (L.focus && t >= 5.8) {
    const k = ease((t - 5.8) / 0.5);
    const rg = ctx.createRadialGradient(ax, GY - 70, 60, ax, GY - 70, 260);
    rg.addColorStop(0, 'rgba(10,12,24,0)'); rg.addColorStop(1, `rgba(10,12,24,${0.55 * k})`);
    ctx.fillStyle = rg; ctx.fillRect(-200, -200, W + 400, H + 400);
  }
  // 앞 겹: 울타리·화분(가장 빠르게)
  for (let i = 0; i < 12; i++) { const fx = X(-60 + i * 120, 1.6); ctx.fillStyle = rgb(mix([110, 78, 52], [50, 40, 40], sk.night)); ctx.fillRect(fx, H - 70, 14, 70); ctx.fillStyle = rgb(mix([84, 150, 90], [30, 60, 50], sk.night)); ctx.beginPath(); ctx.arc(fx + 50, H - 30, 26, Math.PI, 0); ctx.fill(); }
  ctx.fillStyle = rgb(mix([110, 78, 52], [50, 40, 40], sk.night)); ctx.fillRect(-200, H - 58, W + 400, 10);
  // 노을·밤 빛
  if (sk.dusk > 0) { ctx.fillStyle = rgb([255, 130, 60], 0.16 * sk.dusk); ctx.fillRect(-200, -200, W + 400, H + 400); }
  if (sk.night > 0) { ctx.fillStyle = rgb([14, 18, 48], 0.32 * sk.night); ctx.fillRect(-200, -200, W + 400, H + 400); }
  // 말풍선
  if (t >= 6.1) {
    const k = ease((t - 6.1) / 0.25); ctx.globalAlpha = k;
    ctx.fillStyle = '#FFFFFF'; roundRect(ctx, ax - 20, GY - 230, 190, 56, 16); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ax + 6, GY - 176); ctx.lineTo(ax + 30, GY - 176); ctx.lineTo(ax + 4, GY - 152); ctx.fill();
    ctx.fillStyle = '#1A1A1A'; ctx.font = `800 26px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('떡볶이 하나요!', ax + 75, GY - 201);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
