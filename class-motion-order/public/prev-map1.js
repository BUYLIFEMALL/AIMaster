// 🗺️ 지도·장소 M01~M06 — 도시 3D 비행 · 우리 지역 확대 · 찾아오는 길 · 명소 핀 투어 · 노선도 코스 · 층별 안내 3D
// 규칙: previews.js 의 H(도구 상자)만 쓰고, 미리보기는 «시간 t의 순수 함수»로.
// 지도는 전부 코드로 그린 «가상의 동네» 그림이다(실제 나라·지역 윤곽 금지).
export function register(P, H) {
  const { THREE, clamp, eo, eio, ebk, win, rng, h, INK, RED, YEL, gl, imgURL, onImg } = H;
  const lerp = (a, b, p) => a + (b - a) * p;
  const f1 = (v) => (+v).toFixed(2);

  // 꺾은선 길: 길이 d 지점의 [x, y, 각도(도)]
  function route(pts) {
    const seg = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], l = Math.hypot(x1 - x0, y1 - y0);
      seg.push({ x0, y0, x1, y1, l, s: tot, a: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI }); tot += l;
    }
    const at = (d) => {
      d = clamp(d, 0, tot);
      for (const g of seg) if (d <= g.s + g.l) { const f = g.l ? (d - g.s) / g.l : 0; return [g.x0 + (g.x1 - g.x0) * f, g.y0 + (g.y1 - g.y0) * f, g.a]; }
      const g = seg[seg.length - 1]; return [g.x1, g.y1, g.a];
    };
    const near = (x, y) => {   // (x,y)에 가장 가까운 길 위 거리
      let best = 0, bd = 1e9;
      for (const g of seg) {
        const vx = g.x1 - g.x0, vy = g.y1 - g.y0, q = clamp(((x - g.x0) * vx + (y - g.y0) * vy) / (g.l * g.l || 1));
        const px = g.x0 + vx * q, py = g.y0 + vy * q, dd = Math.hypot(px - x, py - y);
        if (dd < bd) { bd = dd; best = g.s + g.l * q; }
      }
      return best;
    };
    return { tot, at, near, d: 'M' + pts.map((p) => p.map(f1).join(' ')).join(' L') };
  }
  // 이름표를 미리보기 칸 안에 붙잡아 두기(x,y = 붙일 점 px, ax·ay = 이름표의 어느 곳을 그 점에 둘지)
  function keepIn(st, el, x, y, ax, ay) {
    const W = st.clientWidth, Hh = st.clientHeight, ew = el.offsetWidth, eh = el.offsetHeight, m = W * 0.015;
    const lx = clamp(x - ew * ax, m, Math.max(m, W - ew - m)), ly = clamp(y - eh * ay, m, Math.max(m, Hh - eh - m));
    el.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px)`;
  }
  // 울퉁불퉁한 덩어리(호수·섬) 모양
  function blob(cx, cy, rx, ry, seed, n = 48) {
    const R = rng(seed), ph = [R() * 6, R() * 6, R() * 6], pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, r = 1 + 0.1 * Math.sin(3 * a + ph[0]) + 0.06 * Math.sin(5 * a + ph[1]) + 0.03 * Math.sin(9 * a + ph[2]);
      pts.push([cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)]);
    }
    return pts;
  }
  const pathOf = (pts) => 'M' + pts.map((p) => p.map(f1).join(' ')).join('L') + 'Z';
  // 물방울 핀(HTML) — 바깥 상자의 (0,0)이 핀 끝
  const pinHTML = (col, label = '', sz = 4.8) => `<div style="position:absolute;left:0;top:0;width:0;height:0">
      <i class="sh" style="position:absolute;left:-${sz * 0.32}cqw;top:-${sz * 0.1}cqw;width:${sz * 0.64}cqw;height:${sz * 0.2}cqw;border-radius:50%;background:rgba(0,0,0,.25)"></i>
      <div class="pb" style="position:absolute;left:-${sz / 2}cqw;top:-${sz * 1.2}cqw;width:${sz}cqw;height:${sz * 1.2}cqw;transform-origin:50% 100%">
        <div style="position:absolute;left:0;top:0;width:${sz}cqw;height:${sz}cqw;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${col};box-shadow:0 .4cqw 1cqw rgba(0,0,0,.3)"></div>
        <div style="position:absolute;left:0;top:0;width:${sz}cqw;height:${sz}cqw;display:flex;align-items:center;justify-content:center;color:#fff;font-size:${label ? 2.8 : 0}cqw;font-weight:900">${label || '<i style="width:1.6cqw;height:1.6cqw;border-radius:50%;background:#fff"></i>'}</div></div></div>`;

  /* ===== M01 도시 소개 3D 비행 ===== */
  P.M01 = { L: 7, init(st) {
    const SKY = 0xcfe7f3, G = gl(st, { clear: SKY });
    G.scene.fog = new THREE.Fog(SKY, 26, 62);
    G.scene.add(new THREE.HemisphereLight(0xffffff, 0x6f8f5f, 1.35));
    const sun = new THREE.DirectionalLight(0xfff2dc, 1.9); sun.position.set(10, 16, 7); G.scene.add(sun);
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true });
    const add = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); G.scene.add(m); return m; };
    const box = (w, hh, d, c, x, y, z) => add(new THREE.BoxGeometry(w, hh, d), c, x, y + hh / 2, z);
    const flat = (w, d, c, x, y, z) => { const m = add(new THREE.PlaneGeometry(w, d), c, x, y, z); m.rotation.x = -Math.PI / 2; return m; };
    flat(200, 200, 0x9ccc84, 0, 0, 0);               // 풀밭
    flat(30, 30, 0x6b7280, 0, 0.02, 0);             // 도로(블록 사이가 길)
    flat(200, 5, 0x7cc3e6, 0, 0.03, -19);            // 강
    box(2.2, 0.22, 6.4, 0xb9b2a3, 4, 0, -19);         // 다리
    flat(200, 1.9, 0xa8a29e, 0, 0.03, 18.4);         // 철길 자갈
    box(200, 0.08, 0.1, 0x4b5563, 0, 0.03, 18.05); box(200, 0.08, 0.1, 0x4b5563, 0, 0.03, 18.75);

    const R = rng(7), PAL = [0xf6d7a7, 0xeaa67f, 0xa9d6e5, 0xf5f1e8, 0xc9b8e6, 0x9fd9c9, 0xf3b9c6, 0xdfe7ef];
    const SP = { '0,0': 'hall', '8,-8': 'market', '-4,4': 'park', '8,4': 'park', '-12,-8': 'park' };
    const GR = [-12, -8, -4, 0, 4, 8, 12], plates = [], bld = [], trees = [], LOW = ['0,4', '4,4', '4,0', '-4,0', '8,-4', '12,-4', '12,-8', '4,-4', '-8,12', '-4,12'];
    GR.forEach((x) => GR.forEach((z) => {
      const k = SP[`${x},${z}`];
      plates.push([x, z, k === 'park' ? 0x86c270 : k === 'hall' ? 0xf1ece1 : k === 'market' ? 0xeadcc2 : 0xe6e1d5]);
      if (k === 'park') { for (let i = 0; i < 7; i++) trees.push([x + (R() - 0.5) * 2.5, z + (R() - 0.5) * 2.5, 0.8 + R() * 0.5]); return; }
      if (k) return;
      const low = LOW.includes(`${x},${z}`);
      [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]].forEach(([dx, dz]) => {
        if (R() < 0.16) { trees.push([x + dx, z + dz, 0.7 + R() * 0.4]); return; }
        const hh = 0.6 + R() * 2.1 + (R() < 0.14 ? 1.4 : 0);
        bld.push([x + dx, z + dz, 1.05 + R() * 0.3, low ? 0.45 + hh * 0.3 : hh, 1.05 + R() * 0.3, PAL[Math.floor(R() * PAL.length)]]);
      });
    }));
    for (let i = 0; i < 70; i++) {   // 도시 바깥 숲
      const x = (R() - 0.5) * 70, z = (R() - 0.5) * 70;
      if ((Math.abs(x) < 16 && Math.abs(z) < 16) || (z > 16 && z < 20) || (z > -22.5 && z < -15.5)) continue;
      trees.push([x, z, 0.9 + R() * 0.7]);
    }
    const o3 = new THREE.Object3D(), col = new THREE.Color();
    const inst = (geo, list, fn) => {
      const m = new THREE.InstancedMesh(geo, mat(0xffffff), list.length);
      list.forEach((it, i) => { o3.position.set(0, 0, 0); o3.scale.set(1, 1, 1); o3.rotation.set(0, 0, 0); fn(it); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); m.setColorAt(i, col); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; G.scene.add(m); return m;
    };
    const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
    inst(unit, plates, ([x, z, c]) => { o3.position.set(x, 0.02, z); o3.scale.set(3.2, 0.1, 3.2); col.setHex(c); });
    inst(unit, bld, ([x, z, w, hh, d, c]) => { o3.position.set(x, 0.1, z); o3.scale.set(w, hh, d); col.setHex(c); });
    inst(unit, bld, ([x, z, w, hh, d, c]) => { o3.position.set(x, 0.1 + hh, z); o3.scale.set(w * 0.7, 0.12, d * 0.7); col.setHex(c).multiplyScalar(0.78); });
    const cone = new THREE.ConeGeometry(0.42, 1.1, 7); cone.translate(0, 0.85, 0);
    inst(cone, trees, ([x, z, s]) => { o3.position.set(x, 0.05, z); o3.scale.setScalar(s); col.setHSL(0.3 + ((x * 13 + z * 7) % 5) * 0.006, 0.45, 0.36 + ((x * 3 + z) % 3) * 0.03); });
    const trunk = new THREE.CylinderGeometry(0.07, 0.09, 0.4, 5); trunk.translate(0, 0.2, 0);
    inst(trunk, trees, ([x, z, s]) => { o3.position.set(x, 0.05, z); o3.scale.setScalar(s); col.setHex(0x7a5a3a); });
    // 명소 ① 역
    box(4.4, 0.9, 1.4, 0xf3efe4, -6, 0.05, 16); box(4.8, 0.16, 1.8, 0xd9483b, -6, 0.95, 16); box(0.8, 0.7, 0.8, 0xf3efe4, -6, 1.1, 16);
    box(8, 0.2, 0.9, 0xcfcac0, -6, 0.03, 17.35); box(8, 0.07, 0.9, 0x94a3b8, -6, 1.15, 17.35);
    [-9.2, -6.6, -4].forEach((x) => { box(2.4, 0.75, 0.85, 0xffffff, x, 0.12, 18.4); box(2.42, 0.16, 0.87, 0x2563eb, x, 0.45, 18.4); });
    // 명소 ② 시청
    box(2.8, 1.0, 1.3, 0xfbfbf8, 0, 0.1, -0.6); box(0.9, 0.9, 0.9, 0xfbfbf8, 0, 1.1, -0.6);
    add(new THREE.SphereGeometry(0.45, 14, 8, 0, 6.283, 0, Math.PI / 2), 0x5f8fc9, 0, 2.0, -0.6);
    box(0.05, 1.5, 0.05, 0x9ca3af, 1.2, 0.1, 0.9); box(0.5, 0.3, 0.03, 0xe8442e, 1.46, 1.3, 0.9);
    add(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16), 0x7cc3e6, 0, 0.15, 0.85);
    box(0.8, 0.06, 0.7, 0x86c270, -0.95, 0.1, 0.85); box(0.8, 0.06, 0.7, 0x86c270, 0.95, 0.1, 0.85);
    // 명소 ③ 전통시장
    const AW = [0xe8442e, 0xffd400, 0x2f9e6e, 0xff8a3d, 0x3b82f6, 0xe8442e];
    [-1, 0, 1].forEach((dx, i) => [-0.72, 0.72].forEach((dz, j) => {
      box(0.82, 0.45, 0.66, 0xf5e6c8, 8 + dx, 0.1, -8 + dz);
      const a = box(0.96, 0.07, 0.86, AW[i * 2 + j], 8 + dx, 0.6, -8 + dz * 0.92); a.rotation.x = dz > 0 ? 0.32 : -0.32;
    }));
    box(0.12, 1.2, 0.12, 0xc0392b, 6.3, 0.1, -8.55); box(0.12, 1.2, 0.12, 0xc0392b, 6.3, 0.1, -7.45); box(0.3, 0.22, 1.5, 0xc0392b, 6.3, 1.3, -8);

    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const camC = new THREE.CatmullRomCurve3([V(-22, 17, 27), V(-14, 6.5, 25), V(-6, 7.2, 11), V(5, 7.4, 5), V(15, 7.6, -0.5), V(10, 15, 20)], true, 'centripetal');
    const lookC = new THREE.CatmullRomCurve3([V(0, 0, 3), V(-6, 0.6, 16), V(0, 1, -0.5), V(3.5, 0.8, -5), V(8, 0.4, -8), V(0, 0, 2)], true, 'centripetal');
    const LB = [['○○역', V(-6, 2.1, 16), '#2563eb', 0.35, 2.75], ['시청', V(0, 2.7, -0.6), '#7c3aed', 1.85, 4.6], ['전통시장', V(8, 1.6, -8), '#ea580c', 3.55, 6.4]].map(([s, pos, c, a, b]) => {
      const el = h(`<div style="position:absolute;left:0;top:0;pointer-events:none;display:none"><div class="in" style="transform-origin:50% 100%;display:flex;flex-direction:column;align-items:center">
        <div style="display:flex;align-items:center;gap:1cqw;background:#fff;color:${INK};font-size:3.5cqw;font-weight:850;padding:.7cqw 2cqw .7cqw 1.4cqw;border-radius:99px;box-shadow:0 .5cqw 1.4cqw rgba(0,0,0,.25);white-space:nowrap"><i style="width:1.8cqw;height:1.8cqw;border-radius:50%;background:${c}"></i>${s}</div>
        <i style="width:0;height:0;border-left:1.1cqw solid transparent;border-right:1.1cqw solid transparent;border-top:1.3cqw solid #fff"></i></div></div>`);
      st.append(el); return { el, inn: el.firstElementChild, pos, a, b };
    });
    st.append(h(`<div style="position:absolute;left:3cqw;top:3cqw;background:rgba(22,19,14,.8);color:#fff;font-size:3.3cqw;font-weight:850;padding:.8cqw 2.2cqw;border-radius:99px;white-space:nowrap">✈ ○○시 한 바퀴</div>`));
    st.append(h(`<div class="cap" style="color:#34506a;left:auto;right:3cqw;bottom:2.6cqw;font-size:2.7cqw">미니어처 예시</div>`));
    const tp = new THREE.Vector3();
    return (t) => {
      const u = (t / 7) % 1;
      G.cam.position.copy(camC.getPoint(u)); G.cam.lookAt(lookC.getPoint(u)); G.cam.updateMatrixWorld(); G.draw();
      const W = st.clientWidth, Hh = st.clientHeight;
      LB.forEach((L) => {
        const op = win(t, L.a, L.a + 0.3) * (1 - win(t, L.b - 0.35, L.b));
        tp.copy(L.pos).project(G.cam);
        const vis = op > 0.01 && tp.z < 1 && Math.abs(tp.x) < 1.02 && Math.abs(tp.y) < 1.02;
        L.el.style.display = vis ? 'block' : 'none'; if (!vis) return;
        keepIn(st, L.el, (tp.x * 0.5 + 0.5) * W, (-tp.y * 0.5 + 0.5) * Hh, 0.5, 1);
        L.inn.style.opacity = op; L.inn.style.transform = `scale(${0.55 + 0.45 * ebk(win(t, L.a, L.a + 0.45))})`;
      });
    };
  } };

  /* ===== M02 우리 지역으로 확대 + 동그라미 ===== */
  P.M02 = { L: 6, init(st) {
    st.style.background = '#cfe6f0';
    const isl = blob(80, 46, 58, 31, 5, 96);
    const seeds = [[108, 42], [96, 30], [114, 27], [124, 38], [122, 54], [106, 57], [93, 45], [30, 44], [44, 28], [48, 58], [64, 40], [66, 64], [78, 24], [80, 57], [88, 72], [138, 50], [136, 30]];
    const clipHalf = (pl, a, b, c) => { const out = []; for (let i = 0; i < pl.length; i++) { const p = pl[i], q = pl[(i + 1) % pl.length], fp = a * p[0] + b * p[1] - c, fq = a * q[0] + b * q[1] - c; if (fp <= 0) out.push(p); if ((fp <= 0) !== (fq <= 0)) { const s = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); } } return out; };
    const cells = seeds.map(([sx, sy], i) => { let pl = [[-20, -20], [180, -20], [180, 110], [-20, 110]]; seeds.forEach(([tx, ty], j) => { if (i !== j) pl = clipHalf(pl, 2 * (tx - sx), 2 * (ty - sy), tx * tx + ty * ty - sx * sx - sy * sy); }); return pl; });
    const cen = cells[0].reduce((a, p) => [a[0] + p[0] / cells[0].length, a[1] + p[1] / cells[0].length], [0, 0]);
    const PAL = ['#e4eed0', '#f3e6c6', '#d6e9cf', '#f1dccb', '#e7e9cf', '#efe6cc', '#d9e8dc', '#f4e0cf'];
    const R = rng(9);
    const cellSvg = cells.map((c, i) => `<path d="${pathOf(c)}" fill="${i === 0 ? '#f6e3b8' : PAL[Math.floor(R() * PAL.length)]}" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/>`).join('');
    const towns = seeds.slice(1).filter((_, i) => i % 2 === 0).map(([x, y]) => `<circle cx="${x + 2}" cy="${y + 1.5}" r=".9" fill="#8a8f98"/>`).join('');
    const hills = [[40, 36], [46, 40], [52, 35]].map(([x, y]) => `<path d="M${x - 4} ${y + 3}L${x} ${y - 3}L${x + 4} ${y + 3}Z" fill="#b9cf9f"/>`).join('');
    // 손그림 동그라미(화면 좌표, 조금 겹쳐 닫힘)
    const SX = 64, SY = 47, cir = [];
    for (let i = 0; i <= 64; i++) { const a = -2.3 + (i / 64) * (6.283 + 0.55), k = 1 + 0.035 * Math.sin(3 * a + 1) + 0.05 * (i / 64); cir.push([SX + 29 * k * Math.cos(a), SY + 24 * k * Math.sin(a)]); }
    const waves = [[18, 12], [132, 10], [14, 78], [142, 84], [100, 86]].map(([x, y]) => `<path d="M${x} ${y}q3 -2 6 0t6 0" fill="none" stroke="#b3d5e4" stroke-width=".8"/>`).join('');
    st.append(h(`<svg viewBox="0 0 160 90" class="fill">
      <defs><clipPath id="m02isl"><path d="${pathOf(isl)}"/></clipPath></defs>
      <g class="w">${waves}
        <path d="${pathOf(isl)}" transform="translate(1.2 1.8)" fill="#a8c9d8"/>
        <path d="${pathOf(blob(149, 80, 5, 3.2, 3, 24))}" fill="#e4eed0" stroke="#7fa9bd" stroke-width=".6"/>
        <g clip-path="url(#m02isl)">${cellSvg}
          <path d="M70 8 C 74 24, 60 34, 66 48 S 60 70, 58 90" fill="none" stroke="#9ccbe0" stroke-width="1.6"/>${hills}${towns}
          <path class="veil" d="M-20 -20H180V110H-20Z" fill="#f4f6f8" opacity="0"/>
          <path class="hl" d="${pathOf(cells[0])}" fill="#ffd35c" stroke="#fff" stroke-width="1" opacity="0"/>
        </g>
        <path d="${pathOf(isl)}" fill="none" stroke="#7fa9bd" stroke-width=".8"/>
        <circle class="dot" cx="${f1(cen[0])}" cy="${f1(cen[1])}" r="1.6" fill="${RED}"/>
        <circle class="ring" cx="${f1(cen[0])}" cy="${f1(cen[1])}" r="2" fill="none" stroke="${RED}" stroke-width=".7"/>
      </g>
      <path class="cir" d="M${cir.map((p) => p.map(f1).join(' ')).join('L')}" fill="none" stroke="${RED}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>
      <g transform="translate(150 11)"><circle r="5.2" fill="rgba(255,255,255,.75)"/><path d="M0 -3.8L1.6 .6H-1.6Z" fill="${RED}"/><text y="4.4" text-anchor="middle" font-size="4.4" font-weight="800" fill="#34506a" font-family="Pretendard,sans-serif">N</text></g>
    </svg>`));
    const w = st.querySelector('.w'), veil = st.querySelector('.veil'), hl = st.querySelector('.hl'), cp = st.querySelector('.cir'), dot = st.querySelector('.dot'), ring = st.querySelector('.ring');
    const lab = h(`<div style="position:absolute;left:60cqw;top:9.5cqw;transform-origin:0 100%;pointer-events:none">
      <div style="background:${INK};color:#fff;border-radius:1.6cqw;padding:1.1cqw 2.4cqw 1.2cqw;box-shadow:0 1cqw 2.4cqw rgba(0,0,0,.25)">
        <div style="font-size:5.4cqw;font-weight:900;line-height:1.15">○○시</div>
        <div style="font-size:2.9cqw;font-weight:700;color:#ffd9cf;white-space:nowrap">우리 센터가 있는 곳</div></div></div>`);
    st.append(lab, h(`<div class="cap" style="color:#3d6475">예시 지도</div>`));
    return (t) => {
      const z = eio(win(t, 0.6, 2.3)) * (1 - eio(win(t, 5.1, 5.9))), s = 1 + 1.35 * z;
      const tx = lerp(80, SX, z), ty = lerp(45, SY, z), cx = lerp(80, cen[0], z), cy = lerp(45, cen[1], z);
      w.setAttribute('transform', `translate(${f1(tx)} ${f1(ty)}) scale(${s.toFixed(3)}) translate(${f1(-cx)} ${f1(-cy)})`);
      const g = win(t, 1.9, 2.5) * (1 - win(t, 5.0, 5.4));
      veil.setAttribute('opacity', (0.45 * g).toFixed(3)); hl.setAttribute('opacity', g.toFixed(3));
      const pre = 1 - win(t, 1.4, 1.9), r = (t * 1.2) % 1;
      dot.setAttribute('opacity', pre.toFixed(3)); ring.setAttribute('opacity', (pre * (1 - r)).toFixed(3)); ring.setAttribute('r', (2 + 5 * r).toFixed(2));
      cp.style.strokeDashoffset = 1 - eo(win(t, 2.45, 3.2)); cp.style.opacity = 1 - win(t, 4.95, 5.3);
      const k = ebk(win(t, 3.0, 3.4)) * (1 - win(t, 4.95, 5.3));
      lab.style.opacity = clamp(k * 1.5); lab.style.transform = `scale(${Math.max(0.001, k)})`;
    };
  } };

  /* ===== M03 찾아오는 길 경로 그리기 ===== */
  P.M03 = { L: 6, init(st) {
    st.style.background = '#ffffff';
    const VX = [22, 76, 128], HY = [26, 58], R = rng(4);
    const xs = [-10, ...VX, 170], ys = [-10, ...HY, 100];
    let blocks = '';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x0 = xs[i] + 3, x1 = xs[i + 1] - 3, y0 = ys[j] + 3, y1 = ys[j + 1] - (j === 1 ? 4 : 3), park = (i === 2 && j === 2) || (i === 0 && j === 0);
      blocks += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="2" fill="${park ? '#cfe5bf' : '#ece8de'}"/>`;
      if (park) { for (let k = 0; k < 9; k++) blocks += `<circle cx="${f1(x0 + 4 + R() * (x1 - x0 - 8))}" cy="${f1(y0 + 4 + R() * (y1 - y0 - 8))}" r="${f1(1.8 + R() * 1.4)}" fill="#b3d69e"/>`; continue; }
      for (let bx = x0 + 3; bx < x1 - 8; bx += 9 + R() * 4) for (let by = y0 + 3; by < y1 - 7; by += 8 + R() * 3) if (R() < 0.7) blocks += `<rect x="${f1(bx)}" y="${f1(by)}" width="${f1(5 + R() * 3)}" height="${f1(4 + R() * 2)}" rx=".8" fill="#ded8ca"/>`;
    }
    const PTS = [[22, 80], [22, 58], [76, 58], [76, 26], [108, 26]], RT = route(PTS);
    st.append(h(`<svg viewBox="0 0 160 90" class="fill">${blocks}
      <path d="M-5 58H165" stroke="#f3c64c" stroke-width=".5" stroke-dasharray="3 3"/>
      <text x="103" y="59.6" text-anchor="middle" font-size="4.4" font-weight="800" fill="#7b828c" stroke="#fff" stroke-width="1.4" stroke-linejoin="round" paint-order="stroke" font-family="Pretendard,sans-serif">○○대로</text>
      <path class="cs" d="${RT.d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/>
      <path class="rt" d="${RT.d}" fill="none" stroke="${RED}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/>
      <circle class="halo" r="4" fill="rgba(37,99,235,.25)"/><circle class="me" r="2.3" fill="#2563eb" stroke="#fff" stroke-width="1.1"/>
      <g class="stn" transform="translate(22 80)"><rect x="-5" y="-5" width="10" height="10" rx="2.6" fill="#2563eb"/><rect x="-3" y="-3.3" width="6" height="5.2" rx="1.4" fill="#fff"/><rect x="-2.1" y="-2.5" width="4.2" height="2" rx=".4" fill="#2563eb"/><circle cx="-1.4" cy=".9" r=".6" fill="#2563eb"/><circle cx="1.4" cy=".9" r=".6" fill="#2563eb"/><path d="M-2 2.2L-3 3.8M2 2.2L3 3.8" stroke="#fff" stroke-width=".7"/></g>
    </svg>`));
    const pin = h(`<div style="position:absolute;left:${(108 / 160) * 100}%;top:${(26 / 90) * 100}%">${pinHTML(RED)}</div>`);
    const sLab = h(`<div style="position:absolute;left:${(29 / 160) * 100}%;top:${(80 / 90) * 100}%;transform:translateY(-50%);background:#fff;color:${INK};font-size:3.2cqw;font-weight:850;padding:.5cqw 1.6cqw;border-radius:99px;white-space:nowrap;box-shadow:0 .3cqw 1cqw rgba(0,0,0,.12)">○○역 2번 출구</div>`);
    const pLab = h(`<div style="position:absolute;left:calc(${(108 / 160) * 100}% + 3.4cqw);top:9.6cqw;background:${RED};color:#fff;font-size:3.4cqw;font-weight:900;padding:.5cqw 1.8cqw;border-radius:99px;white-space:nowrap">우리 가게</div>`);
    const chip = h(`<div style="position:absolute;left:${(108 / 160) * 100}%;top:19.5cqw;transform-origin:50% 0;background:${YEL};color:${INK};font-size:3.7cqw;font-weight:900;padding:.8cqw 2.2cqw;border-radius:1.4cqw;white-space:nowrap;box-shadow:0 .6cqw 1.6cqw rgba(0,0,0,.25)">🚶 도보 5분</div>`);
    const title = h(`<div style="position:absolute;left:3cqw;top:3cqw;background:${INK};color:#fff;font-size:3.2cqw;font-weight:850;padding:.6cqw 1.8cqw;border-radius:99px;white-space:nowrap">📍 오시는 길</div>`);
    st.append(pin, sLab, pLab, chip, title, h(`<div class="cap" style="left:auto;right:3cqw;bottom:2.4cqw;color:#7b828c;font-size:2.7cqw">예시 지도</div>`));
    const cs = st.querySelector('.cs'), rt = st.querySelector('.rt'), me = st.querySelector('.me'), halo = st.querySelector('.halo'), stn = st.querySelector('.stn'), pb = pin.querySelector('.pb');
    return (t) => {
      const out = 1 - win(t, 5.3, 5.8);
      const sp = ebk(win(t, 0.15, 0.5)); stn.setAttribute('transform', `translate(22 80) scale(${Math.max(0.001, sp).toFixed(3)})`); stn.setAttribute('opacity', out.toFixed(3));
      sLab.style.opacity = win(t, 0.35, 0.65) * out;
      const drop = eo(win(t, 0.35, 0.8)), bump = Math.sin(Math.PI * win(t, 3.0, 3.35)) * 0.18;
      pb.style.transform = `translateY(${(1 - drop) * -8}cqw) scale(${1 + bump}, ${1 - bump * 0.6})`; pin.style.opacity = clamp(drop * 3) * out;
      pLab.style.opacity = win(t, 0.7, 1.0) * out;
      const p = eio(win(t, 0.85, 3.0)), [x, y] = RT.at(RT.tot * p);
      [cs, rt].forEach((e) => { e.style.strokeDashoffset = 1 - p; e.style.opacity = p > 0.002 ? out : 0; });
      const mo = (t > 0.75 ? 1 : 0) * out; me.setAttribute('cx', f1(x)); me.setAttribute('cy', f1(y)); halo.setAttribute('cx', f1(x)); halo.setAttribute('cy', f1(y));
      me.setAttribute('opacity', mo); halo.setAttribute('opacity', (mo * (0.6 + 0.4 * Math.sin(t * 9))).toFixed(3));
      const c = ebk(win(t, 3.05, 3.4)); chip.style.opacity = clamp(c * 1.5) * out; chip.style.transform = `translateX(-50%) scale(${Math.max(0.001, c)})`;
    };
  } };

  /* ===== M04 명소 핀 투어 + 사진 카드 ===== */
  P.M04 = { L: 8, init(st) {
    st.style.background = '#e7efd8';
    const PIN = [[54, 50, '○○호수 공원'], [102, 30, '야경 전망대'], [124, 66, '카페 거리']];
    const R = rng(21);
    let town = '';
    [[92, 20, 30, 20], [112, 56, 26, 18]].forEach(([x0, y0, w, hh]) => { for (let i = 0; i < 16; i++) town += `<rect x="${f1(x0 + R() * w)}" y="${f1(y0 + R() * hh)}" width="${f1(2.5 + R() * 3)}" height="${f1(2 + R() * 2.5)}" rx=".5" fill="#d9d4c6"/>`; });
    let trees = '';
    for (let i = 0; i < 70; i++) { const x = R() * 160, y = R() * 90; if (Math.hypot((x - 32) / 22, (y - 46) / 15) < 1 || (x > 88 && y > 16 && y < 44) || (x > 108 && y > 52 && y < 78)) continue; trees += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(1 + R() * 1.2)}" fill="#c6dfae"/>`; }
    const road = (d, w) => `<path d="${d}" fill="none" stroke="#d6d0bf" stroke-width="${w + 1}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`;
    const tour = [];   // 투어 점선(작은 점들)
    const Q = (a, c, b, n) => { for (let i = 1; i < n; i++) { const u = i / n, x = (1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0], y = (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1]; tour.push([x, y, tour.length]); } };
    Q(PIN[0], [66, 22], PIN[1], 18); const nAB = tour.length; Q(PIN[1], [132, 40], PIN[2], 12);
    st.append(h(`<svg viewBox="0 0 160 90" class="fill"><g class="w">
      <rect x="-120" y="-90" width="400" height="270" fill="#e7efd8"/>
      <path d="${pathOf(blob(140, 12, 30, 14, 8))}" fill="#d6e8c3"/><path d="${pathOf(blob(12, 12, 22, 10, 2))}" fill="#d6e8c3"/>
      ${trees}
      <path d="M44 54 C 54 64, 44 76, 58 100" fill="none" stroke="#a7d3ea" stroke-width="3"/>
      <path d="${pathOf(blob(32, 46, 19, 12, 11))}" fill="#a7d3ea" stroke="#93c6de" stroke-width=".6"/>
      ${road('M-30 78 C 30 72, 60 62, 90 44 S 140 20, 200 14', 2.4)}${road('M70 -20 C 82 20, 98 50, 112 110', 1.6)}${road('M96 60 C 120 58, 140 72, 200 74', 1.4)}
      ${town}
      ${tour.map(([x, y, i]) => `<circle class="td" data-i="${i}" cx="${f1(x)}" cy="${f1(y)}" r=".75" fill="${RED}" opacity="0"/>`).join('')}
    </g></svg>`));
    const w = st.querySelector('.w'), tds = [...st.querySelectorAll('.td')];
    const pins = PIN.map((p, i) => { const el = h(`<div style="position:absolute;left:0;top:0">${pinHTML(RED, String(i + 1), 4.4)}</div>`); st.append(el); return { el, pb: el.querySelector('.pb') }; });
    const cards = PIN.map((p, i) => {
      const el = h(`<div style="position:absolute;left:41.5cqw;top:4.4cqw;width:36cqw;background:#fff;border-radius:1.6cqw;padding:1.1cqw;box-shadow:0 1.4cqw 3cqw rgba(0,0,0,.3);transform-origin:0 100%;opacity:0">
        <div class="im" style="width:100%;aspect-ratio:16/10;border-radius:1cqw;background-size:cover;background-position:center"></div>
        <div style="display:flex;align-items:center;gap:1.2cqw;margin-top:1cqw"><b style="flex:none;width:4cqw;height:4cqw;border-radius:50%;background:${RED};color:#fff;font-size:2.7cqw;display:flex;align-items:center;justify-content:center">${i + 1}</b><span style="font-size:3.6cqw;font-weight:900;color:${INK};white-space:nowrap">${p[2]}</span></div>
        <i style="position:absolute;left:0;bottom:-1.3cqw;width:0;height:0;border-top:1.6cqw solid #fff;border-right:1.8cqw solid transparent"></i></div>`);
      st.append(el); return el;
    });
    const set = () => cards.forEach((el, i) => { el.querySelector('.im').style.backgroundImage = `url("${imgURL(i)}")`; }); set(); onImg(set);
    st.append(h(`<div style="position:absolute;left:3cqw;top:3cqw;background:rgba(22,19,14,.82);color:#fff;font-size:3.2cqw;font-weight:850;padding:.6cqw 1.8cqw;border-radius:99px;white-space:nowrap">○○시 명소 투어</div>`), h(`<div class="cap" style="color:#5f7250">예시 지도</div>`));
    const Z = 2.3, SX = 64, SY = 64;
    const view = (k) => (k < 0 ? [1, 80, 45] : [Z, PIN[k][0] + (80 - SX) / Z, PIN[k][1] + (45 - SY) / Z]);
    const MOVES = [[0.8, 1.4, -1, 0], [2.8, 3.4, 0, 1], [5.3, 5.9, 1, 2], [7.2, 7.9, 2, -1]];
    const camAt = (t) => {
      let cur = view(-1);
      for (const [a, b, fr, to] of MOVES) {
        if (t < a) return cur;
        if (t < b) { const p = eio((t - a) / (b - a)), A = view(fr), B = view(to), dip = fr >= 0 && to >= 0 ? 0.7 * Math.sin(Math.PI * p) : 0; return [lerp(A[0], B[0], p) - dip, lerp(A[1], B[1], p), lerp(A[2], B[2], p)]; }
        cur = view(to);
      }
      return cur;
    };
    return (t) => {
      const [s, cx, cy] = camAt(t);
      w.setAttribute('transform', `translate(80 45) scale(${s.toFixed(3)}) translate(${f1(-cx)} ${f1(-cy)})`);
      const fade = 1 - win(t, 7.6, 7.95);
      const rev = (i) => (i < nAB ? win(t, 2.8, 3.4) * nAB - i : win(t, 5.3, 5.9) * (tour.length - nAB) - (i - nAB));
      tds.forEach((d, i) => d.setAttribute('opacity', (clamp(rev(i)) * fade).toFixed(2)));
      PIN.forEach(([px, py], i) => {
        const X = 80 + s * (px - cx), Y = 45 + s * (py - cy), P2 = pins[i];
        const on = X > -4 && X < 164 && Y > -2 && Y < 98; P2.el.style.display = on ? 'block' : 'none'; if (!on) return;
        P2.el.style.left = (X / 1.6).toFixed(2) + '%'; P2.el.style.top = ((Y / 90) * 100).toFixed(2) + '%';
        const d = eo(win(t, 0.1 + i * 0.15, 0.45 + i * 0.15)), stop = [[1.4, 2.8], [3.4, 5.3], [5.9, 7.2]][i], act = win(t, stop[0] - 0.2, stop[0]) * (1 - win(t, stop[1], stop[1] + 0.2));
        P2.pb.style.transform = `translateY(${(1 - d) * -9}cqw) scale(${1 + 0.25 * act})`; P2.el.style.opacity = clamp(d * 3) * fade;
      });
      [[1.4, 2.8], [3.4, 5.3], [5.9, 7.2]].forEach(([a, b], i) => {
        const k = ebk(win(t, a + 0.05, a + 0.4)) * (1 - win(t, b - 0.22, b));
        cards[i].style.opacity = clamp(k * 1.6); cards[i].style.transform = `scale(${Math.max(0.001, k)})`;
      });
    };
  } };

  /* ===== M05 노선도식 코스 안내 ===== */
  P.M05 = { L: 6, init(st) {
    st.style.background = '#f6f5f0';
    const C = '#16a34a', GRAY = '#a3adb8';
    const RT = route([[12, 59], [42, 59], [58, 43], [96, 43], [112, 27], [150, 27]]);
    const S = [[28, 59, '1코스', '전통시장'], [77, 43, '2코스', '공원'], [132, 27, '3코스', '전망대']].map(([x, y, n, s]) => ({ x, y, n, s, d: RT.near(x, y) }));
    st.append(h(`<svg viewBox="0 0 160 90" class="fill">
      <path d="M96 86V76L104 68H122" fill="none" stroke="#e7e5dd" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M150 86V70L138 58" fill="none" stroke="#e7e5dd" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${RT.d}" fill="none" stroke="#dfe4e8" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="on" d="${RT.d}" fill="none" stroke="${C}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/>
      <circle cx="12" cy="59" r="2.4" fill="#fff" stroke="${GRAY}" stroke-width="1.4"/>
      ${S.map((s) => `<g class="sta" transform="translate(${s.x} ${s.y})"><circle class="rg" r="4.4" fill="none" stroke="${C}" stroke-width="1" opacity="0"/><circle class="c" r="4.4" fill="#fff" stroke="${GRAY}" stroke-width="2.2"/><circle class="k" r="1.7" fill="#fff" opacity="0"/></g>`).join('')}
      <g class="tr"><rect x="-4.6" y="-2.5" width="9.2" height="5" rx="2.5" fill="#fff" stroke="${INK}" stroke-width="1.1"/><rect x="-2.8" y="-1.2" width="3.8" height="2.4" rx=".6" fill="${INK}"/><circle cx="2.6" r=".9" fill="${YEL}"/></g>
    </svg>`));
    const labs = S.map((s) => {
      const el = h(`<div style="position:absolute;left:${(s.x / 1.6).toFixed(2)}%;top:calc(${((s.y / 90) * 100).toFixed(2)}% + 3.6cqw);transform:translateX(-50%);text-align:center;white-space:nowrap">
        <div class="n" style="display:inline-block;font-size:2.7cqw;font-weight:900;color:#fff;background:${GRAY};border-radius:99px;padding:.1cqw 1.3cqw">${s.n}</div>
        <div class="s" style="font-size:3.9cqw;font-weight:900;color:${GRAY};margin-top:.2cqw">${s.s}</div></div>`);
      st.append(el); return { n: el.querySelector('.n'), s: el.querySelector('.s') };
    });
    st.append(h(`<div style="position:absolute;left:4cqw;top:4cqw;display:flex;align-items:center;gap:1.4cqw;white-space:nowrap"><i style="width:2.6cqw;height:2.6cqw;border-radius:50%;background:${C}"></i><b style="font-size:4.3cqw;font-weight:900;color:${INK}">○○시 반나절 코스</b></div>`),
      h(`<div style="position:absolute;left:4cqw;top:10.4cqw;font-size:2.7cqw;font-weight:700;color:#8a9199;white-space:nowrap">예시 코스 · 선을 따라 차례로</div>`));
    const on = st.querySelector('.on'), tr = st.querySelector('.tr'), sta = [...st.querySelectorAll('.sta')];
    const K = [[0.25, 0], [0.85, S[0].d], [1.15, S[0].d], [2.2, S[1].d], [2.55, S[1].d], [3.45, S[2].d]];
    const dAt = (t) => { if (t <= K[0][0]) return 0; for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) return lerp(K[i][1], K[i + 1][1], eio((t - K[i][0]) / (K[i + 1][0] - K[i][0]))); return K[K.length - 1][1]; };
    const mix = (a, b, p) => { const A = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * p)).join(',')})`; };
    return (t) => {
      const reset = win(t, 5.3, 5.8), gone = t > 5.55;
      const d = gone ? 0 : dAt(t), [x, y, a] = RT.at(d);
      tr.setAttribute('transform', `translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})`);
      tr.setAttribute('opacity', (gone ? win(t, 5.6, 5.9) : 1 - win(t, 5.3, 5.55)).toFixed(3));
      on.style.strokeDashoffset = 1 - d / RT.tot; on.style.opacity = d > 0.3 ? 1 - reset : 0;
      S.forEach((s, i) => {
        const arr = [0.85, 2.2, 3.45][i], lit = win(t, arr, arr + 0.2) * (1 - reset), q = win(t, arr, arr + 0.7);
        const g = sta[i], bump = Math.sin(Math.PI * win(t, arr, arr + 0.35)) * 0.35 * (1 - reset);
        g.setAttribute('transform', `translate(${s.x} ${s.y}) scale(${(1 + bump).toFixed(3)})`);
        const c = g.querySelector('.c'); c.setAttribute('fill', mix('#ffffff', C, lit)); c.setAttribute('stroke', mix(GRAY, C, lit));
        g.querySelector('.k').setAttribute('opacity', lit.toFixed(2));
        const rg = g.querySelector('.rg'); rg.setAttribute('r', (4.4 + 7 * q).toFixed(2)); rg.setAttribute('opacity', (q > 0 && q < 1 ? (1 - q) * (1 - reset) : 0).toFixed(2));
        labs[i].n.style.background = mix(GRAY, C, lit); labs[i].s.style.color = mix(GRAY, INK, lit);
      });
    };
  } };

  /* ===== M06 층별 안내 3D ===== */
  P.M06 = { L: 6, init(st) {
    st.style.background = 'radial-gradient(circle at 30% 25%,#253a63,#0b1224 72%)';
    const G = gl(st, { alpha: true });
    G.scene.add(new THREE.HemisphereLight(0xe3ecff, 0x1b2745, 1.4));
    const dl = new THREE.DirectionalLight(0xffffff, 1.5); dl.position.set(4, 10, 7); G.scene.add(dl);
    const F = [['1F', '접수·약국'], ['2F', '내과'], ['3F', '검진센터'], ['4F', '교육실']], HI = 2, W = 4.6, D = 3.0;
    const slabG = new THREE.BoxGeometry(W, 0.14, D), edgeG = new THREE.EdgesGeometry(slabG), wallG = new THREE.BoxGeometry(1, 1, 1); wallG.translate(0, 0.5, 0);
    const BASE = new THREE.Color(0x86a9ea), HOT = new THREE.Color(0xffb45a), EDGE = new THREE.Color(0xdbe7ff), EHOT = new THREE.Color(0xfff1d6);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = -0.25; sh.scale.set(1.25, 0.85, 1); G.scene.add(sh);
    const FL = F.map((f, i) => {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: BASE.clone(), transparent: true, opacity: 0.62, roughness: 0.35, metalness: 0.05, emissive: 0xff7a1a, emissiveIntensity: 0 });
      const e = new THREE.LineSegments(edgeG, new THREE.LineBasicMaterial({ color: EDGE.clone() }));
      g.add(new THREE.Mesh(slabG, m), e);
      const wm = new THREE.MeshStandardMaterial({ color: 0xeef3ff, transparent: true, opacity: 0.6, roughness: 0.6 });
      const R = rng(31 + i * 7);
      const wall = (ww, dd, x, z) => { const k = new THREE.Mesh(wallG, wm); k.scale.set(ww, 0.22, dd); k.position.set(x, 0.07, z); g.add(k); };
      wall(W - 0.3, 0.05, 0, -0.38); wall(W - 0.3, 0.05, 0, 0.38);
      [-1, 1].forEach((sd) => { let x = -W / 2 + 0.15; while (true) { x += 0.75 + R() * 0.9; if (x > W / 2 - 0.35) break; wall(0.05, D / 2 - 0.5, x, sd * (0.38 + (D / 2 - 0.5) / 2)); } });
      G.scene.add(g); return { g, m, e, wm };
    });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.5), new THREE.MeshStandardMaterial({ color: 0xc7d6f5, transparent: true, opacity: 0.3 }));
    core.position.x = -W / 2 + 0.4; G.scene.add(core);
    const LB = F.map(([fl, nm], i) => {
      const el = h(`<div style="position:absolute;left:0;top:0;display:flex;align-items:center;pointer-events:none;opacity:0">
        <i style="flex:none;width:3.6cqw;height:.3cqw;background:rgba(219,231,255,.75)"></i>
        <div class="pl" style="display:flex;align-items:center;gap:1.1cqw;background:#fff;color:${INK};font-size:3.3cqw;font-weight:850;padding:.55cqw 1.8cqw .55cqw .6cqw;border-radius:99px;white-space:nowrap;box-shadow:0 .5cqw 1.4cqw rgba(0,0,0,.35);transform-origin:0 50%">
        <b class="bd" style="background:#2b3e66;color:#fff;font-size:2.8cqw;font-weight:900;padding:.15cqw 1cqw;border-radius:99px">${fl}</b>${nm}</div></div>`);
      st.append(el); return { el, pl: el.querySelector('.pl'), bd: el.querySelector('.bd') };
    });
    st.append(h(`<div style="position:absolute;left:3.4cqw;top:3.2cqw;color:#e6eeff;font-size:3.4cqw;font-weight:850;white-space:nowrap">🏥 ○○병원 층별 안내</div>`), h(`<div class="cap" style="color:#8fa3c8">예시</div>`));
    const tp = new THREE.Vector3();
    return (t) => {
      const hl = win(t, 2.3, 2.7) * (1 - win(t, 5.0, 5.3)), pulse = 0.5 + 0.5 * Math.sin(t * 6.283 * 0.9);
      let top = 0;
      FL.forEach((o, i) => {
        const e = eio(win(t, 0.3 + i * 0.1, 1.5 + i * 0.1)) * (1 - eio(win(t, 5.2, 5.85)));
        o.g.position.y = i * lerp(0.46, 1.22, e); top = o.g.position.y;
        const k = i === HI ? hl : 0;
        o.m.color.copy(BASE).lerp(HOT, k); o.m.emissiveIntensity = k * (0.25 + 0.45 * pulse); o.m.opacity = 0.62 + 0.3 * k - (i === HI ? 0 : 0.18 * hl);
        o.e.material.color.copy(EDGE).lerp(EHOT, k); o.wm.color.setHex(0xeef3ff).lerp(HOT, k * 0.3);
      });
      core.scale.y = top + 0.3; core.position.y = (top + 0.3) / 2 - 0.1;
      const a = 0.62 + Math.sin((t / 6) * 6.283) * 0.12;
      G.cam.position.set(Math.sin(a) * 10.5, 5.8, Math.cos(a) * 10.5); G.cam.lookAt(0, 1.75, 0); G.cam.translateX(1.9); G.cam.updateMatrixWorld(); G.draw();
      const Wd = st.clientWidth, Hh = st.clientHeight;
      FL.forEach((o, i) => {
        const L = LB[i], op = win(t, 1.15 + i * 0.15, 1.5 + i * 0.15) * (1 - win(t, 5.05, 5.35));
        tp.set(W / 2, o.g.position.y + 0.07, -D / 2).project(G.cam);
        keepIn(st, L.el, (tp.x * 0.5 + 0.5) * Wd + Wd * 0.01, (-tp.y * 0.5 + 0.5) * Hh, 0, 0.5);
        L.el.style.opacity = op;
        const k = i === HI ? hl : 0;
        L.pl.style.transform = `translateX(${((1 - eo(op)) * 2).toFixed(2)}cqw) scale(${(1 + 0.12 * k).toFixed(3)})`;
        L.pl.style.background = k > 0.5 ? '#ffb45a' : '#fff'; L.bd.style.background = k > 0.5 ? RED : '#2b3e66';
        L.pl.style.boxShadow = k > 0.5 ? `0 0 ${(1.5 + 2 * pulse).toFixed(2)}cqw rgba(255,180,90,.8)` : '0 .5cqw 1.4cqw rgba(0,0,0,.35)';
      });
    };
  } };
}
