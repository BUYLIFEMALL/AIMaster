// 🗺️ 지도·장소 M07~M11 — 3D 지형 코스 · 날씨 카드 · 지역 한눈에 · 산지→식탁 · 거리 링
// 규칙: previews.js 의 H(도구 상자)만 쓰고, 미리보기는 «시간 t의 순수 함수»로. 지도·지형은 전부 코드로 그린 가상의 예시 그림.
export function register(P, H) {
  const { THREE, clamp, eo, eio, ebk, win, rng, h, PAPER, INK, RED, YEL, FONT, gl, projectTo, imgURL, onImg } = H;

  /* ===== M07 3D 지형 둘레길·등산 코스 ===== */
  P.M07 = { L: 8, init(st) {
    st.style.background = 'linear-gradient(180deg,#86bfe8 0%,#cfe4f2 58%,#e3eee8 100%)';
    const G = gl(st, { alpha: true });
    G.scene.fog = new THREE.Fog(0xd6e7f0, 17, 42);
    G.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x4d5b3a, 1.15));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-7, 11, 6); G.scene.add(sun);
    // 가상의 산: 봉우리 몇 개(가우스 언덕) + 잔물결 + 호수 하나 — rng 로만 흔듦
    const HILLS = [[-4.2, -1.6, 2.6, 2.4], [2.6, 0.8, 4.3, 2.3], [6.2, -2.8, 2.4, 2.0], [-1.2, 3.6, 1.8, 2.2], [0.6, -4.0, 1.6, 2.2], [-7.0, 2.2, 1.7, 2.4], [5.4, 4.4, 1.5, 2.2], [-2.5, -5.4, 1.2, 2.0]];
    const LAKE = [-7.6, -4.6, 1.0, 1.7];
    const R = rng(17), NZ = [...Array(5)].map(() => [R() * 6.28, 0.7 + R() * 1.1, 0.7 + R() * 1.1, R() * 6.28]);
    const hgt = (x, z) => {
      let y = 0.35;
      for (const [hx, hz, hh, r] of HILLS) y += hh * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (r * r));
      y -= LAKE[2] * Math.exp(-((x - LAKE[0]) ** 2 + (z - LAKE[1]) ** 2) / (LAKE[3] * LAKE[3]));
      for (const [p, fx, fz, q] of NZ) y += Math.sin(x * fx + p) * Math.cos(z * fz + q) * 0.09;
      return y;
    };
    const TW = 30, TD = 22, geo = new THREE.PlaneGeometry(TW, TD, 120, 88); geo.rotateX(-Math.PI / 2);
    const pa = geo.attributes.position, col = new Float32Array(pa.count * 3), cc = new THREE.Color();
    const RAMP = [[-1, '#c9b98f'], [0.2, '#8cbf6c'], [0.9, '#5f9c4f'], [1.8, '#86985a'], [2.8, '#a08560'], [3.8, '#948676'], [4.7, '#e9e5dc']].map(([y, c]) => [y, new THREE.Color(c)]);
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), z = pa.getZ(i), y = hgt(x, z); pa.setY(i, y);
      let k = 0; while (k < RAMP.length - 2 && y > RAMP[k + 1][0]) k++;
      const [y0, c0] = RAMP[k], [y1, c1] = RAMP[k + 1]; cc.copy(c0).lerp(c1, clamp((y - y0) / (y1 - y0)));
      col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    G.scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })));
    const water = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), new THREE.MeshStandardMaterial({ color: 0x5eaede, roughness: 0.25, metalness: 0.1 }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.16; G.scene.add(water);
    // 코스 선: 평면 곡선 → 지형 높이에 붙인 점 → 튜브(그리는 양은 drawRange 로)
    const CP = [[-8.6, 5.8], [-7.2, 3.4], [-5.6, 0.6], [-4.3, -1.3], [-2.6, -2.6], [-0.6, -2.6], [1.2, -1.4], [2.3, -0.3], [2.6, 0.8]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    const NS = 260, pts = new THREE.CatmullRomCurve3(CP).getSpacedPoints(NS).map((v) => new THREE.Vector3(v.x, hgt(v.x, v.z) + 0.1, v.z));
    const trail = new THREE.CatmullRomCurve3(pts), RAD = 6;
    const tube = new THREE.TubeGeometry(trail, NS, 0.08, RAD, false);
    const trailM = new THREE.MeshBasicMaterial({ color: 0xff4d2e, transparent: true });
    G.scene.add(new THREE.Mesh(tube, trailM));
    const ghostM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 });
    G.scene.add(new THREE.Mesh(new THREE.TubeGeometry(trail, NS, 0.045, 5, false), ghostM));
    // 나무(코스 위는 비움)
    const tg = new THREE.ConeGeometry(0.2, 0.62, 6); tg.translate(0, 0.31, 0);
    const trees = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.9, flatShading: true }), 240);
    const m4 = new THREE.Matrix4(); let nT = 0, guard = 0;
    while (nT < 240 && guard++ < 6000) {
      const x = (R() - 0.5) * TW * 0.9, z = (R() - 0.5) * TD * 0.9, y = hgt(x, z);
      if (y < 0.5 || y > 2.3) continue;
      let near = false; for (let i = 0; i <= NS; i += 4) { const q = pts[i]; if ((q.x - x) ** 2 + (q.z - z) ** 2 < 0.36) { near = true; break; } }
      if (near) continue;
      const s = 0.7 + R() * 0.6; m4.makeScale(s, s, s).setPosition(x, y - 0.03, z); trees.setMatrixAt(nT++, m4);
    }
    trees.count = nT; G.scene.add(trees);
    // 걷는 사람 점
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffb020, emissiveIntensity: 0.9 })); G.scene.add(dot);
    const haloM = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 32), haloM); halo.rotation.x = -Math.PI / 2; G.scene.add(halo);
    // HTML: 제목 · 출발/정상 이름표 · 높이 그래프
    st.append(h(`<div style="position:absolute;left:3cqw;top:3cqw;background:rgba(15,23,42,.8);color:#fff;border-radius:1.4cqw;padding:1.1cqw 2.2cqw 1.2cqw;line-height:1.25">
      <div style="font-size:2.6cqw;color:#fcd34d;font-weight:800">둘레길 코스 · 예시</div>
      <div style="font-size:4.4cqw;font-weight:900">○○산 1코스</div>
      <div style="font-size:2.8cqw;font-weight:700;color:#cbd5e1">4.2km · 약 2시간</div></div>`));
    const tag = (txt, bg) => { const el = h(`<div style="position:absolute;left:0;top:0;background:${bg};color:#fff;font-size:2.8cqw;font-weight:800;padding:.4cqw 1.4cqw;border-radius:1cqw;white-space:nowrap;box-shadow:0 .4cqw 1cqw rgba(0,0,0,.25)">${txt}</div>`); st.append(el); return el; };
    const TAGS = [[tag('출발', '#16a34a'), pts[0].clone().setY(pts[0].y + 0.45)], [tag('정상 ▲', '#e11d48'), pts[NS].clone().setY(pts[NS].y + 0.5)]];
    const ys = pts.map((v) => v.y), y0 = Math.min(...ys), y1 = Math.max(...ys), nrm = (y) => (y - y0) / (y1 - y0);
    const gy = (y) => 28 - nrm(y) * 25;
    const line = ys.map((y, i) => `${i ? 'L' : 'M'}${((i / NS) * 200).toFixed(1)} ${gy(y).toFixed(2)}`).join(' ');
    const gr = h(`<div style="position:absolute;left:3cqw;right:3cqw;bottom:2.4cqw;background:rgba(255,255,255,.92);border-radius:1.6cqw;box-shadow:0 .6cqw 2cqw rgba(15,23,42,.18);padding:1cqw 2cqw 1.2cqw">
      <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:2.7cqw;font-weight:800;color:#334155;line-height:1.2"><span>높이 그래프</span><span class="al" style="color:#e11d48;font-variant-numeric:tabular-nums"></span></div>
      <div style="position:relative;height:7cqw;margin-top:.6cqw">
        <svg viewBox="0 0 200 30" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">
          <defs><clipPath id="m07clip"><rect class="cr" x="0" y="-2" width="0" height="34"/></clipPath></defs>
          <path d="${line} L200 30 L0 30 Z" fill="#e2e8f0"/>
          <g class="fg" clip-path="url(#m07clip)"><path d="${line} L200 30 L0 30 Z" fill="rgba(255,77,46,.26)"/><path d="${line}" fill="none" stroke="#ff4d2e" stroke-width="2.2" vector-effect="non-scaling-stroke"/></g>
        </svg>
        <div class="dt" style="position:absolute;width:2cqw;height:2cqw;margin:-1cqw 0 0 -1cqw;border-radius:50%;background:#fff;border:.55cqw solid #ff4d2e;box-sizing:border-box"></div></div></div>`);
    st.append(gr);
    const cr = gr.querySelector('.cr'), fg = gr.querySelector('.fg'), dt = gr.querySelector('.dt'), al = gr.querySelector('.al');
    const over = new THREE.Vector3(-2.5, 13.5, 15.5), overLook = new THREE.Vector3(-1.5, 0.8, 0);
    const at = new THREE.Vector3(), cp = new THREE.Vector3(), lk = new THREE.Vector3(), lk2 = new THREE.Vector3();
    return (t) => {
      const p = eio(win(t, 0.7, 6.3)), f = eo(win(t, 0.1, 1.5)) * (1 - eio(win(t, 6.7, 7.9)));
      trail.getPointAt(p, at);
      const a = 0.9 - p * 1.1;
      cp.set(at.x + Math.sin(a) * 9, at.y + 6.2, at.z + Math.cos(a) * 9); lk.set(at.x, at.y + 0.3, at.z);
      G.cam.position.lerpVectors(over, cp, f); lk2.lerpVectors(overLook, lk, f); G.cam.lookAt(lk2); G.cam.updateMatrixWorld();
      tube.setDrawRange(0, Math.floor(p * NS) * RAD * 6);
      const fade = 1 - win(t, 7.4, 7.95); trailM.opacity = fade;
      dot.position.copy(at).setY(at.y + 0.14); dot.visible = t > 0.5 && fade > 0.05;
      const pr = (t * 1.25) % 1; halo.position.copy(at).setY(at.y + 0.04); halo.scale.setScalar(1 + pr * 1.6); haloM.opacity = (1 - pr) * 0.9 * fade * (t > 0.5 ? 1 : 0);
      G.draw();
      const W = st.clientWidth, Hh = st.clientHeight;
      TAGS.forEach(([el, v], i) => {
        const [x, y] = projectTo(st, G.cam, v), ok = x > W * 0.08 && x < W * 0.92 && y > Hh * 0.14 && y < Hh * 0.68 && !(x < W * 0.36 && y < Hh * 0.4);
        el.style.display = ok ? 'block' : 'none'; if (!ok) return;
        el.style.opacity = (i ? win(t, 0.9, 1.3) : 1) * fade;
        el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
      });
      cr.setAttribute('width', (p * 200).toFixed(1)); fg.style.opacity = fade;
      const yy = at.y; dt.style.left = `${p * 100}%`; dt.style.top = `${(gy(yy) / 30) * 100}%`; dt.style.opacity = fade;
      al.textContent = `${(p * 4.2).toFixed(1)}km 지점 · 해발 ${Math.round(120 + nrm(yy) * 480)}m`;
    };
  } };

  /* ===== M08 날씨 안내 카드 ===== */
  P.M08 = { L: 5, init(st) {
    st.style.background = 'linear-gradient(165deg,#2f86d6 0%,#62b0ec 55%,#a6d6f6 100%)';
    const R = rng(8);
    const puffs = [...Array(4)].map(() => { const d = h(`<div style="position:absolute;border-radius:50%;background:rgba(255,255,255,.28);filter:blur(1.4cqw)"></div>`); d._x = R() * 100; d._y = 6 + R() * 40; d._w = 20 + R() * 18; d._s = 0.6 + R() * 0.8; st.append(d); return d; });
    const CLOUD = 'M56 78a12 12 0 0 1 0-24a18 18 0 0 1 34-4a13 13 0 0 1 4 28z';
    const rays = [...Array(8)].map((_, i) => { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); return `<line x1="${(46 + c * 25).toFixed(1)}" y1="${(40 + s * 25).toFixed(1)}" x2="${(46 + c * 34).toFixed(1)}" y2="${(40 + s * 34).toFixed(1)}"/>`; }).join('');
    const miniRays = (cx, cy, r0, r1) => [...Array(8)].map((_, i) => { const a = (i * Math.PI) / 4; return `<line x1="${(cx + Math.cos(a) * r0).toFixed(1)}" y1="${(cy + Math.sin(a) * r0).toFixed(1)}" x2="${(cx + Math.cos(a) * r1).toFixed(1)}" y2="${(cy + Math.sin(a) * r1).toFixed(1)}"/>`; }).join('');
    const box = h(`<div class="fill">
      <div class="hd" style="position:absolute;left:5cqw;top:4cqw;color:#fff">
        <div style="display:flex;align-items:center;gap:1cqw;font-size:5.4cqw;font-weight:900;line-height:1.1"><svg viewBox="0 0 24 24" style="width:4.4cqw;height:4.4cqw"><path d="M12 22s-7-6.6-7-12a7 7 0 0 1 14 0c0 5.4-7 12-7 12z" fill="#fff"/><circle cx="12" cy="10" r="2.6" fill="#2f86d6"/></svg>○○시</div>
        <div style="font-size:2.8cqw;font-weight:700;color:#e0f2fe;margin-top:.5cqw">오늘 날씨 · 예시 값</div></div>
      <svg class="ic" viewBox="0 0 120 100" style="position:absolute;left:5cqw;top:15cqw;width:33cqw;height:27.5cqw;overflow:visible">
        <defs><radialGradient id="m08sun" cx="40%" cy="38%" r="70%"><stop offset="0" stop-color="#fff6b0"/><stop offset=".55" stop-color="#ffd23a"/><stop offset="1" stop-color="#ffb000"/></radialGradient></defs>
        <g class="sun"><g class="ry" stroke="#ffe066" stroke-width="5" stroke-linecap="round">${rays}</g><circle cx="46" cy="40" r="19" fill="url(#m08sun)"/></g>
        <g class="cl"><path d="${CLOUD}" fill="rgba(30,64,120,.18)" transform="translate(2 4)"/><path d="${CLOUD}" fill="#fff"/></g></svg>
      <div class="tp" style="position:absolute;left:46cqw;top:15.6cqw;color:#fff">
        <div style="display:flex;align-items:flex-start;font-size:15cqw;font-weight:900;line-height:1;letter-spacing:-.02em;text-shadow:0 .5cqw 1.6cqw rgba(10,40,90,.25)">
          <div style="display:flex;font-variant-numeric:tabular-nums">${['c1', 'c0'].map((c) => `<div class="${c}" style="position:relative;height:1em;overflow:hidden"><span style="visibility:hidden">0</span><span class="a" style="position:absolute;left:0;top:0"></span><span class="b" style="position:absolute;left:0;top:1em"></span></div>`).join('')}</div>
          <span style="font-size:.62em;margin-top:.04em">°</span></div>
        <div class="sk" style="font-size:3.9cqw;font-weight:900;margin-top:.8cqw">맑고 구름 조금</div>
        <div class="hl" style="font-size:2.8cqw;font-weight:700;color:#e0f2fe;margin-top:.4cqw">최고 26° · 최저 17°</div></div>
      <div class="fcs" style="position:absolute;left:5cqw;right:5cqw;bottom:3.4cqw;display:grid;grid-template-columns:repeat(3,1fr);gap:2cqw"></div></div>`);
    st.append(box);
    const FC = [['내일', '25°', `<g stroke="#ffe066" stroke-width="2.2" stroke-linecap="round" class="mr">${miniRays(20, 16, 9, 13)}</g><circle cx="20" cy="16" r="7" fill="#ffd23a"/>`],
      ['모레', '19°', `<path d="M10 22a6 6 0 0 1 0-12a9 9 0 0 1 17-2a6.5 6.5 0 0 1 2 14z" fill="#fff"/><g class="rn" stroke="#dbeafe" stroke-width="2" stroke-linecap="round">${[12, 19, 26].map((x) => `<line x1="${x}" y1="0" x2="${x - 1.5}" y2="4"/>`).join('')}</g>`],
      ['글피', '21°', `<circle cx="15" cy="12" r="6.5" fill="#ffd23a"/><path d="M13 26a6 6 0 0 1 0-12a9 9 0 0 1 17-2a6.5 6.5 0 0 1 2 14z" fill="#fff"/>`]];
    const fcs = box.querySelector('.fcs');
    const tiles = FC.map(([d, v, ic]) => { const el = h(`<div style="display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,.2);border:.3cqw solid rgba(255,255,255,.5);border-radius:1.8cqw;padding:.9cqw 2cqw;color:#fff">
      <span style="font-size:3cqw;font-weight:800">${d}</span><svg viewBox="0 0 40 32" style="width:7cqw;height:5.6cqw;overflow:visible">${ic}</svg><span style="font-size:3.8cqw;font-weight:900">${v}</span></div>`); fcs.append(el); return el; });
    const hd = box.querySelector('.hd'), sunG = box.querySelector('.sun'), ry = box.querySelector('.ry'), cl = box.querySelector('.cl'), tp = box.querySelector('.tp'), sk = box.querySelector('.sk'), hl = box.querySelector('.hl');
    const roll = (el, x) => { const d = Math.floor(x + 1e-6), f = clamp(x - d), a = el.children[1], b = el.children[2];
      a.textContent = d % 10; b.textContent = (d + 1) % 10; a.style.transform = b.style.transform = `translateY(${-f}em)`; };
    const c1 = box.querySelector('.c1'), c0 = box.querySelector('.c0'), mr = box.querySelector('.mr'), rn = [...box.querySelectorAll('.rn line')];
    return (t) => {
      const u = (t / 5) * 6.283, out = 1 - eio(win(t, 4.5, 4.95));
      puffs.forEach((d, i) => { d.style.width = d._w + 'cqw'; d.style.height = d._w * 0.45 + 'cqw'; d.style.left = `${((d._x + t * 4 * d._s) % 120) - 20}%`; d.style.top = d._y + '%'; });
      box.style.opacity = out;
      hd.style.opacity = eo(win(t, 0.05, 0.4)); hd.style.transform = `translateY(${(1 - eo(win(t, 0.05, 0.45))) * -3}cqw)`;
      const sp = ebk(win(t, 0.2, 0.7)); sunG.setAttribute('transform', `translate(46 40) scale(${sp}) translate(-46 -40)`);
      ry.setAttribute('transform', `rotate(${t * 36} 46 40)`);
      cl.setAttribute('transform', `translate(${(1 - eo(win(t, 0.5, 1.2))) * 45 + Math.sin(u) * 3} 0)`); cl.style.opacity = win(t, 0.5, 0.8);
      tp.style.opacity = win(t, 0.55, 0.85);
      const v = 10 + 13 * eo(win(t, 0.6, 1.8)), o = v % 10, tens = Math.floor(v / 10) + clamp(o - 9);
      roll(c0, o); roll(c1, tens);
      sk.style.opacity = win(t, 1.6, 1.95); sk.style.transform = `translateY(${(1 - eo(win(t, 1.6, 2))) * 2}cqw)`; hl.style.opacity = win(t, 1.8, 2.15);
      tiles.forEach((el, i) => { const q = eo(win(t, 2.0 + i * 0.22, 2.45 + i * 0.22)); el.style.opacity = q; el.style.transform = `translateY(${(1 - q) * 2.6}cqw)`; });
      mr.setAttribute('transform', `rotate(${t * 36} 20 16)`);
      rn.forEach((l, i) => { const k = (t * 1.6 + i * 0.33) % 1; l.setAttribute('transform', `translate(0 ${22 + k * 8})`); l.style.opacity = 1 - k; });
    };
  } };

  /* ===== M09 우리 지역 한눈에 카드 (🖼️ 사진 배경) ===== */
  P.M09 = { L: 6, init(st) {
    const ph = h(`<div class="fill" style="background-size:cover;background-position:center;transform-origin:60% 40%"></div>`);
    const sc = h(`<div class="fill" style="background:linear-gradient(180deg,rgba(6,12,28,.42) 0%,rgba(6,12,28,.18) 38%,rgba(6,12,28,.85) 100%)"></div>`);
    const ttl = h(`<div style="position:absolute;left:5cqw;top:5cqw;color:#fff">
      <div class="k" style="display:inline-block;background:${YEL};color:${INK};font-size:2.8cqw;font-weight:900;padding:.5cqw 1.6cqw;border-radius:99px">우리 지역 한눈에</div>
      <div style="overflow:hidden;margin-top:.6cqw"><div class="t" style="font-size:12cqw;font-weight:900;line-height:1.12;text-shadow:0 .6cqw 2.4cqw rgba(0,0,0,.5)">○○시</div></div>
      <div class="u" style="height:.8cqw;width:21cqw;background:${YEL};border-radius:9px;transform-origin:left"></div></div>`);
    const note = h(`<div style="position:absolute;right:4cqw;top:4.4cqw;color:#e2e8f0;background:rgba(0,0,0,.4);font-size:2.6cqw;font-weight:800;padding:.4cqw 1.4cqw;border-radius:99px">값은 예시</div>`);
    const fw = [...Array(8)].map((_, i) => { const a = (i * Math.PI) / 4; return `<line x1="${(12 + Math.cos(a) * 3.6).toFixed(1)}" y1="${(12 + Math.sin(a) * 3.6).toFixed(1)}" x2="${(12 + Math.cos(a) * 9).toFixed(1)}" y2="${(12 + Math.sin(a) * 9).toFixed(1)}"/>`; }).join('');
    const FACT = [
      ['인구', '약 00만 명', '#3b82f6', '<circle cx="9" cy="8" r="3.3" fill="#fff"/><path d="M2.6 20c0-4.2 2.8-6.7 6.4-6.7s6.4 2.5 6.4 6.7z" fill="#fff"/><circle cx="16.8" cy="9" r="2.7" fill="#fff" opacity=".75"/><path d="M14.6 14c.6-.3 1.3-.4 2.1-.4 2.8 0 4.9 2.1 4.9 6.4h-4.4" fill="#fff" opacity=".75"/>'],
      ['특산물', '○○ 사과', '#ef4444', '<path d="M12 8c-1.9-1.4-6-1.2-7 2.7-.9 3.7 1.4 9.4 4.4 9.9 1 .2 1.7-.4 2.6-.4s1.6.6 2.6.4c3-.5 5.3-6.2 4.4-9.9C18 6.8 13.9 6.6 12 8z" fill="#fff"/><path d="M12 8c0-2 .7-3.6 2.4-4.5" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M13.2 5.4c1.6-1.9 4.1-1.7 4.7-1.3-.4 1.5-2.5 2.9-4.7 1.3z" fill="#fff"/>'],
      ['명소', '○○산', '#10b981', '<path d="M1.5 20.5 8.6 8l4.1 6.6 2.6-3.7 7.2 9.6z" fill="#fff"/><path d="M8.6 8l2.1 3.4-1.1-.6-1 1.1-1-1.1-1.1.6z" fill="#10b981"/>'],
      ['축제', '○○ 축제', '#f59e0b', `<g stroke="#fff" stroke-width="1.9" stroke-linecap="round">${fw}</g><circle cx="12" cy="12" r="1.9" fill="#fff"/>`]];
    const row = h(`<div style="position:absolute;left:4cqw;right:4cqw;bottom:4cqw;display:grid;grid-template-columns:repeat(4,1fr);gap:1.8cqw"></div>`);
    const tiles = FACT.map(([lab, val, c, ic]) => { const el = h(`<div style="background:rgba(8,14,30,.46);border:.3cqw solid rgba(255,255,255,.3);border-radius:2cqw;padding:1.5cqw .8cqw 1.4cqw;text-align:center;color:#fff;box-shadow:0 1cqw 2.4cqw rgba(0,0,0,.25)">
      <div class="ic" style="width:7cqw;height:7cqw;margin:0 auto;border-radius:50%;background:${c};display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 .6cqw rgba(255,255,255,.18)"><svg viewBox="0 0 24 24" style="width:4.4cqw;height:4.4cqw">${ic}</svg></div>
      <div style="font-size:2.7cqw;font-weight:700;color:#e2e8f0;margin-top:.8cqw;line-height:1.3">${lab}</div>
      <div style="font-size:3.4cqw;font-weight:900;white-space:nowrap;line-height:1.3">${val}</div></div>`); row.append(el); return el; });
    st.append(ph, sc, ttl, note, row);
    const set = () => { ph.style.backgroundImage = `url("${imgURL(1)}")`; }; set(); onImg(set);
    const k = ttl.querySelector('.k'), tt = ttl.querySelector('.t'), un = ttl.querySelector('.u');
    return (t) => {
      const out = 1 - eio(win(t, 5.45, 5.95));
      ph.style.transform = `scale(${1.06 + 0.08 * (t / 6)})`;
      k.style.opacity = win(t, 0.15, 0.45) * out;
      const p = eo(win(t, 0.35, 1.0)); tt.style.transform = `translateY(${(1 - p) * 110}%)`; tt.style.opacity = out;
      un.style.transform = `scaleX(${eo(win(t, 0.8, 1.3)) * out})`;
      note.style.opacity = win(t, 1.0, 1.3) * out;
      tiles.forEach((el, i) => { const a = 1.3 + i * 0.4, q = ebk(win(t, a, a + 0.45)); el.style.opacity = clamp(win(t, a, a + 0.2)) * out; el.style.transform = `translateY(${(1 - q) * 6}cqw) scale(${0.85 + 0.15 * q})`;
        el.querySelector('.ic').style.transform = `rotate(${(1 - eo(win(t, a, a + 0.5))) * -90}deg)`; });
    };
  } };

  /* ===== M10 산지에서 식탁까지 ===== */
  P.M10 = { L: 6, init(st) {
    st.style.background = '#e6f4fb';
    const RD = 'M40 57 C50 57 56 68 66 68 S82 46 90 46 S104 56 112 56';   // 양 끝이 평평한 구불길
    const stripes = [0, 1, 2, 3, 4].map((i) => `<path d="M${4 + i * 5} 66 L${9 + i * 5} 66 L${13 + i * 5} 50 L${8 + i * 5} 50 Z" fill="${i % 2 ? '#7cb342' : '#9ccc65'}"/>`).join('')
      + [0, 1, 2, 3, 4].map((i) => [0, 1, 2].map((j) => `<circle cx="${8.6 + i * 5 + j * -1.3}" cy="${53 + j * 5}" r="1.3" fill="#4d8f2a"/>`).join('')).join('');
    const awn = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${124 + i * 4}" y="30" width="4" height="5" fill="${i % 2 ? '#fff' : '#E8442E'}"/><path d="M${124 + i * 4} 35 a2 2 0 0 0 4 0z" fill="${i % 2 ? '#fff' : '#E8442E'}"/>`).join('');
    const svg = h(`<svg viewBox="0 0 160 90" class="fill" style="font-family:${FONT}">
      <circle cx="13" cy="12" r="5.6" fill="#ffd54f"/>
      <path d="M0 44 C30 37 52 46 82 41 S132 35 160 41 V90 H0Z" fill="#cfe8b8"/>
      <path d="M0 62 C40 55 72 66 102 59 S142 55 160 60 V90 H0Z" fill="#bfe0a3"/>
      <g class="farm">${stripes}
        <rect x="11" y="36" width="17" height="13" fill="#d64545"/><path d="M9 37.5 L19.5 29 L30 37.5 Z" fill="#8b2e2e"/>
        <rect x="17" y="41" width="5.4" height="8" fill="#fff" opacity=".9"/><path d="M17 41l5.4 8M22.4 41 17 49" stroke="#d64545" stroke-width=".8"/>
        <rect x="33" y="41" width="1.6" height="7" fill="#7a5230"/><circle cx="33.8" cy="38.5" r="4.2" fill="#4c9a4a"/></g>
      <path class="rb" d="${RD}" stroke="#6f604f" stroke-width="7.4" stroke-linecap="round" fill="none" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
      <path class="rd" d="${RD}" stroke="#a39480" stroke-width="6" stroke-linecap="round" fill="none" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
      <path class="rc" d="${RD}" stroke="#fff" stroke-width=".7" stroke-dasharray="2.2 2" fill="none" opacity="0"/><path class="rm" d="${RD}" fill="none" stroke="none"/>
      <g class="tbl"><rect x="123" y="20" width="34" height="2.4" rx=".6" fill="#7c2d12"/><rect x="124" y="22.4" width="32" height="38" fill="#fff4e2"/>
        <rect x="131" y="23.6" width="18" height="5.4" rx="1" fill="#7c2d12"/><text x="140" y="27.9" text-anchor="middle" font-size="4.4" font-weight="900" fill="#fff">식당</text>
        <rect x="127" y="38" width="15" height="11" rx="1" fill="#cfe9f7" stroke="#e7d3b3" stroke-width=".8"/><path d="M134.5 38v11" stroke="#e7d3b3" stroke-width=".7"/>
        <rect x="146" y="40" width="7" height="20" rx=".6" fill="#b7793f"/><circle cx="147.6" cy="50.6" r=".6" fill="#fde68a"/>${awn}
        <rect x="138.8" y="58" width="2.4" height="10" fill="#8a5a2b"/><rect x="133" y="67" width="14" height="1.6" rx=".8" fill="#8a5a2b"/>
        <ellipse cx="140" cy="58" rx="15.5" ry="4.4" fill="#b7793f"/>
        <ellipse cx="140" cy="55.6" rx="9.4" ry="2.8" fill="#fff" stroke="#e5e7eb" stroke-width=".5"/><ellipse cx="140" cy="55.4" rx="6" ry="1.6" fill="#f1f5f9"/>
        <path d="M128.4 53v4.6M127.4 53v2M129.4 53v2" stroke="#94a3b8" stroke-width=".6" stroke-linecap="round"/><path d="M151.8 53v4.6" stroke="#94a3b8" stroke-width=".9" stroke-linecap="round"/>
        <g class="food"><ellipse cx="137" cy="54" rx="3" ry="2.1" fill="#7cb342"/><ellipse cx="140.6" cy="53.2" rx="3.4" ry="2.5" fill="#9ccc65"/><ellipse cx="143.6" cy="54.4" rx="2.6" ry="1.8" fill="#689f38"/>
          <path d="M138 49c-1-1 1-2 0-3M142 48.6c-1-1 1-2 0-3" stroke="#94a3b8" stroke-width=".5" fill="none" stroke-linecap="round"/></g>
        <circle class="spk" cx="140" cy="53" r="6" fill="none" stroke="${YEL}" stroke-width="1" opacity="0"/></g>
      <text x="20" y="71.5" text-anchor="middle" font-size="4.6" font-weight="800" fill="#1f2937" stroke="#f1f8ea" stroke-width="1.2" paint-order="stroke">산지</text>
      <text x="140" y="73" text-anchor="middle" font-size="4.6" font-weight="800" fill="#1f2937" stroke="#f1f8ea" stroke-width="1.2" paint-order="stroke">식탁</text>
      <circle class="fly" r="1.8" fill="#7cb342" stroke="#4d8f2a" stroke-width=".5" opacity="0"/>
      <g class="trk"><g class="bd">
        <rect x="-8" y="-6.4" width="11" height="4.4" rx=".6" fill="#f59e0b"/>
        <g class="cg"><circle cx="-6" cy="-7.2" r="1.6" fill="#7cb342" stroke="#4d8f2a" stroke-width=".4"/><circle cx="-3" cy="-7.6" r="1.7" fill="#9ccc65" stroke="#4d8f2a" stroke-width=".4"/><circle cx="0" cy="-7.2" r="1.6" fill="#7cb342" stroke="#4d8f2a" stroke-width=".4"/></g>
        <path d="M3 -2 V-7.6 H6.6 L8.6 -4.6 V-2 Z" fill="#E8442E"/><path d="M4 -7 H6.2 L7.6 -4.9 H4 Z" fill="#d7eefb"/></g>
        <circle cx="-5" cy="-1.4" r="1.7" fill="#1f2937"/><circle cx="-5" cy="-1.4" r=".6" fill="#cbd5e1"/><circle cx="5.2" cy="-1.4" r="1.7" fill="#1f2937"/><circle cx="5.2" cy="-1.4" r=".6" fill="#cbd5e1"/></g></svg>`);
    const ttl = h(`<div style="position:absolute;left:0;right:0;top:3.2cqw;text-align:center;color:#1f2937;line-height:1.2">
      <div style="font-size:2.8cqw;font-weight:800;color:#15803d;letter-spacing:.08em">산지 직송 · 예시</div>
      <div style="font-size:5.6cqw;font-weight:900">산지에서 식탁까지</div></div>`);
    const item = h(`<div style="position:absolute;left:0;top:0;background:#fff;color:#166534;border:.3cqw solid #86c06a;font-size:2.7cqw;font-weight:900;padding:.3cqw 1.2cqw;border-radius:99px;white-space:nowrap;box-shadow:0 .4cqw 1cqw rgba(0,0,0,.12)">유기농 배추</div>`);
    const fin = h(`<div style="position:absolute;left:50%;bottom:3cqw;display:flex;align-items:center;gap:1.4cqw;background:#1f2937;color:#fff;border-radius:99px;padding:.9cqw 1.2cqw;box-shadow:0 .8cqw 2cqw rgba(0,0,0,.25);white-space:nowrap">
      <span style="background:#16a34a;border-radius:99px;padding:.4cqw 1.8cqw;font-size:3.4cqw;font-weight:900">○○군 산지</span>
      <span style="font-size:3.8cqw;font-weight:900;color:#fcd34d">→</span>
      <span style="background:${RED};border-radius:99px;padding:.4cqw 1.8cqw;font-size:3.4cqw;font-weight:900">우리 식당</span></div>`);
    st.append(svg, ttl, item, fin);
    const q = (s) => svg.querySelector(s);
    const rm = q('.rm'); let RL = 0; const along = (d) => { if (!RL) RL = rm.getTotalLength() || 1; const p = rm.getPointAtLength(clamp(d, 0, 1) * RL); return [p.x, p.y]; };
    const farm = q('.farm'), tbl = q('.tbl'), rb = q('.rb'), rd = q('.rd'), rc = q('.rc'), trk = q('.trk'), bdy = q('.bd'), cg = q('.cg'), food = q('.food'), spk = q('.spk'), fly = q('.fly');
    const pop = (el, cx, cy, s) => el.setAttribute('transform', `translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`);
    return (t) => {
      const out = 1 - eio(win(t, 5.5, 5.95));
      svg.style.opacity = ttl.style.opacity = out;
      pop(farm, 20, 50, ebk(win(t, 0.05, 0.5))); pop(tbl, 140, 50, ebk(win(t, 0.25, 0.7)));
      const r = 1 - eio(win(t, 0.45, 1.2)); rb.style.strokeDashoffset = r; rd.style.strokeDashoffset = r; rc.style.opacity = win(t, 1.1, 1.4);
      const u = eio(win(t, 1.1, 3.1)), [x, y] = along(u), [ax, ay] = along(u - 0.012), [bx, by] = along(u + 0.012);
      const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI * 0.6, s = ebk(win(t, 0.85, 1.15));
      trk.setAttribute('transform', `translate(${x.toFixed(2)} ${(y + 1.2).toFixed(2)}) rotate(${ang.toFixed(1)}) scale(${s})`);
      bdy.setAttribute('transform', `translate(0 ${u > 0 && u < 1 ? (Math.abs(Math.sin(t * 22)) * -0.5).toFixed(2) : 0})`);
      trk.style.opacity = clamp(s * 2);
      item.style.left = `${(x / 160) * 100}%`; item.style.top = `${((y - 12) / 90) * 100}%`;
      item.style.transform = `translate(-50%,-100%) scale(${ebk(win(t, 1.0, 1.3))})`; item.style.opacity = win(t, 1.0, 1.2) * (1 - win(t, 3.1, 3.3)) * out;
      const fp = win(t, 3.1, 3.42), fx = 108 + (139 - 108) * fp, fy = 48 + (53 - 48) * fp - Math.sin(fp * Math.PI) * 12;
      fly.setAttribute('cx', fx.toFixed(2)); fly.setAttribute('cy', fy.toFixed(2)); fly.style.opacity = fp > 0 && fp < 1 ? 1 : 0;
      cg.style.opacity = fp > 0 ? 0 : 1;   // 짐칸의 배추를 내려 접시로 옮긴다(도착 뒤 짐칸은 빈 채로)
      pop(food, 140, 54, ebk(win(t, 3.35, 3.65))); food.style.opacity = t > 3.35 ? 1 : 0;
      const k = win(t, 3.4, 3.9); spk.setAttribute('r', (5 + k * 9).toFixed(2)); spk.style.opacity = k > 0 && k < 1 ? 1 - k : 0;
      const fq = eo(win(t, 3.4, 3.75)); fin.style.opacity = fq * out; fin.style.transform = `translate(-50%,${(1 - fq) * 4}cqw)`;
    };
  } };

  /* ===== M11 역세권 거리 링 ===== */
  P.M11 = { L: 5, init(st) {
    st.style.background = '#e4e8ed';
    const RR = [13, 25, 37], CX = 80, CY = 45, TXT = `font-family:${FONT}`;
    const minorV = [12, 34, 56, 104, 126, 148], minorH = [12, 28, 62, 78];
    const roads = minorV.map((x) => `<line x1="${x}" y1="0" x2="${x}" y2="90"/>`).join('') + minorH.map((y) => `<line x1="0" y1="${y}" x2="160" y2="${y}"/>`).join('');
    const R = rng(12), trees = [...Array(14)].map(() => `<circle cx="${(102 + R() * 28).toFixed(1)}" cy="${(58 + R() * 20).toFixed(1)}" r="${(1 + R() * 0.9).toFixed(2)}" fill="#8fcf85"/>`).join('');
    const halo = 'stroke="#fff" stroke-width="1.3" paint-order="stroke" stroke-linejoin="round"';
    const POI = [
      [70, 39, '#2563eb', '<rect x="-2" y="-2.2" width="4" height="3.6" rx=".8" fill="#fff"/><rect x="-1.3" y="-1.6" width="2.6" height="1.2" fill="#2563eb"/><path d="M-1.4 1.4l-.8 1.1M1.4 1.4l.8 1.1" stroke="#fff" stroke-width=".5"/>', '○○역', -5, 1.6, 'end'],
      [62, 58, '#f59e0b', '<path d="M-2.2 2.2V-.6L0-2.2 2.2-.6v2.8z" fill="#fff"/><rect x="-.6" y=".4" width="1.2" height="1.8" fill="#f59e0b"/>', '○○초등학교', 0, 8.6, 'middle'],
      [110, 63, '#16a34a', '<path d="M0-2.4 2.2 1H-2.2z" fill="#fff"/><rect x="-.35" y="1" width=".7" height="1.4" fill="#fff"/>', '○○공원', 5, 1.6, 'start']];
    const svg = h(`<svg viewBox="0 0 160 90" class="fill" style="${TXT}">
      <path d="M-5 20 C20 28 40 6 70 10 S120 3 165 14" stroke="#b9daf3" stroke-width="7" fill="none"/>
      <rect x="100" y="56" width="32" height="24" rx="3" fill="#cdeac2"/>${trees}
      <g stroke="#fff" stroke-width="2">${roads}</g>
      <g stroke="#d3d9e1" stroke-width="4.6"><line x1="${CX}" y1="0" x2="${CX}" y2="90"/><line x1="0" y1="${CY}" x2="160" y2="${CY}"/></g>
      <g stroke="#fff" stroke-width="3.6"><line x1="${CX}" y1="0" x2="${CX}" y2="90"/><line x1="0" y1="${CY}" x2="160" y2="${CY}"/></g>
      ${RR.map(() => `<circle class="rg" cx="${CX}" cy="${CY}" r="0" fill="rgba(232,68,46,.09)" stroke="${RED}" stroke-width=".8" stroke-dasharray="2.2 1.4"/>`).join('')}
      <circle class="wv" cx="${CX}" cy="${CY}" r="0" fill="none" stroke="${RED}" stroke-width=".6"/>
      ${POI.map(([x, y, c, ic, lab, lx, ly, an]) => `<g class="poi"><circle r="3.7" fill="${c}" stroke="#fff" stroke-width=".9"/>${ic}
        <text x="${lx}" y="${ly}" text-anchor="${an}" font-size="4.4" font-weight="800" fill="#1e293b" ${halo}>${lab}</text></g>`).join('')}
      ${RR.map((r, i) => `<g class="ch"><rect x="0" y="-3.5" width="${i ? 14 : 12}" height="7" rx="3.5" fill="${RED}"/><text x="${i ? 7 : 6}" y="1.7" text-anchor="middle" font-size="4.6" font-weight="900" fill="#fff">${[5, 10, 15][i]}분</text></g>`).join('')}
      <g class="pin"><ellipse cx="${CX}" cy="${CY + 0.4}" rx="2.6" ry=".9" fill="rgba(0,0,0,.22)"/>
        <path d="M80 45c-1.5-3.6-5.6-6.2-5.6-10.6a5.6 5.6 0 0 1 11.2 0c0 4.4-4.1 7-5.6 10.6z" fill="${RED}" stroke="#fff" stroke-width=".8"/><circle cx="80" cy="34.4" r="2.2" fill="#fff"/></g>
      <g class="pl"><rect x="68" y="47.4" width="24" height="7.4" rx="2" fill="${INK}"/><text x="80" y="52.7" text-anchor="middle" font-size="4.6" font-weight="800" fill="#fff">우리 가게</text></g></svg>`);
    const ttl = h(`<div style="position:absolute;left:3cqw;top:3cqw;background:#fff;border-radius:1.4cqw;padding:.9cqw 2cqw;box-shadow:0 .5cqw 1.6cqw rgba(15,23,42,.16);color:#0f172a;font-size:3.6cqw;font-weight:900;line-height:1.25">걸어서 <span style="color:${RED}">5·10·15분</span></div>`);
    const cap = h(`<div class="cap" style="color:#475569;background:rgba(255,255,255,.85);padding:.3cqw 1.2cqw;border-radius:99px;bottom:3cqw;font-size:2.6cqw">도보 기준 · 예시 지도</div>`);
    st.append(svg, ttl, cap);
    const rg = [...svg.querySelectorAll('.rg')], ch = [...svg.querySelectorAll('.ch')], poi = [...svg.querySelectorAll('.poi')], pin = svg.querySelector('.pin'), pl = svg.querySelector('.pl'), wv = svg.querySelector('.wv');
    const AT = [0.5, 1.2, 1.9];
    return (t) => {
      const out = 1 - eio(win(t, 4.55, 4.95));
      svg.style.opacity = 1; [pin, pl, ...rg, ...ch, ...poi, wv].forEach((e) => { e.style.opacity = out; });
      const dp = ebk(win(t, 0.1, 0.45)); pin.setAttribute('transform', `translate(0 ${((1 - clamp(dp)) * -18).toFixed(2)})`); pin.style.opacity = clamp(win(t, 0.1, 0.2)) * out;
      pl.style.opacity = win(t, 0.4, 0.6) * out;
      rg.forEach((c, i) => { const g = eo(win(t, AT[i], AT[i] + 0.7)); c.setAttribute('r', (RR[i] * g).toFixed(2)); c.style.opacity = (g > 0 ? 1 : 0) * out; });
      ch.forEach((g, i) => { const a = -0.7, x = CX + Math.cos(a) * RR[i] - 1, y = CY + Math.sin(a) * RR[i], s = ebk(win(t, AT[i] + 0.55, AT[i] + 0.85));
        g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(3)})`); g.style.opacity = clamp(s * 3) * out; });
      poi.forEach((g, i) => { const [x, y] = POI[i], s = ebk(win(t, AT[i] + 0.45, AT[i] + 0.8));
        g.setAttribute('transform', `translate(${x} ${y}) scale(${s.toFixed(3)})`); g.style.opacity = clamp(s * 3) * out; });
      const w = ((t - 2.6) * 0.8) % 1; wv.setAttribute('r', t > 2.6 ? (4 + w * 36).toFixed(2) : 0); wv.style.opacity = t > 2.6 ? (1 - w) * 0.8 * out : 0;
      ttl.style.opacity = win(t, 0.05, 0.35) * out; cap.style.opacity = win(t, 0.3, 0.6) * out;
    };
  } };
}
