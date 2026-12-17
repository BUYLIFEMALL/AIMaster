/* 3D 분해 모형 공통 틀 — three r147 classic(전역 THREE) · file:// 에서도 동작 */
(function () {
  'use strict';
  var T = THREE;
  if (T.ColorManagement) T.ColorManagement.legacyMode = false; /* 색을 실제 색 그대로(sRGB) */
  var K = (window.K3D = {});

  /* ---------- 재질 ---------- */
  K.mat = {
    plastic: function (color, o) { return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.45, metalness: 0 }, o || {})); },
    glossy: function (color, o) { return new T.MeshPhysicalMaterial(Object.assign({ color: color, roughness: 0.25, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 }, o || {})); },
    clear: function (color, opacity, o) {
      return new T.MeshPhysicalMaterial(Object.assign({ color: color, roughness: 0.12, metalness: 0, transparent: true, opacity: opacity == null ? 0.4 : opacity, depthWrite: false, side: T.DoubleSide, clearcoat: 0.6 }, o || {}));
    },
    metal: function (color, rough, o) { return new T.MeshStandardMaterial(Object.assign({ color: color, roughness: rough == null ? 0.28 : rough, metalness: 1 }, o || {})); },
    rubber: function (color) { return new T.MeshStandardMaterial({ color: color, roughness: 0.85, metalness: 0 }); },
    basic: function (color, o) { return new T.MeshBasicMaterial(Object.assign({ color: color }, o || {})); }
  };

  /* ---------- 모양 ---------- */
  var V2 = function (p) { return new T.Vector2(p[0], p[1]); };
  var V3 = function (p) { return new T.Vector3(p[0], p[1], p[2]); };
  K.V3 = V3;
  K.geo = {
    lathe: function (pts, seg) { return new T.LatheGeometry(pts.map(V2), seg || 64); },
    tube: function (pts, r, seg, rseg, closed) {
      var c = new T.CatmullRomCurve3(pts.map(V3), !!closed, 'catmullrom', 0.3);
      return new T.TubeGeometry(c, seg || 64, r, rseg || 14, !!closed);
    },
    curve: function (pts) { return new T.CatmullRomCurve3(pts.map(V3), false, 'catmullrom', 0.3); },
    helix: function (R, wire, y0, y1, turns, seg) {
      class C extends T.Curve {
        getPoint(t, o) {
          o = o || new T.Vector3();
          var a = t * turns * Math.PI * 2;
          return o.set(R * Math.cos(a), y0 + (y1 - y0) * t, R * Math.sin(a));
        }
      }
      return new T.TubeGeometry(new C(), seg || Math.ceil(turns * 40), wire, 8, false);
    },
    roundRect: function (w, h, r, cx, cy) {
      var s = new T.Shape(); var x = (cx || 0) - w / 2, y = (cy || 0) - h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    },
    roundRectPath: function (w, h, r, cx, cy) {
      var s = new T.Path(); var x = (cx || 0) - w / 2, y = (cy || 0) - h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    },
    circle: function (cx, cy, r) { var p = new T.Path(); p.absarc(cx, cy, r, 0, Math.PI * 2, true); return p; },
    /* XY 평면 도형을 위(+Y)로 세워 두께 depth 만큼 — 도형 y는 화면 -z 로 */
    slab: function (shape, depth, bevel) {
      var g = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: 2, curveSegments: 40 });
      g.rotateX(-Math.PI / 2); return g;
    },
    /* XY 평면 도형을 Z 방향으로 depth 만큼(가운데 맞춤) */
    prism: function (shape, depth, bevel) {
      var g = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: 2, curveSegments: 32 });
      g.translate(0, 0, -depth / 2); return g;
    }
  };
  K.mesh = function (geo, mat, pos, rot) {
    var m = new T.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    return m;
  };
  K.group = function (children, pos) { var g = new T.Group(); (children || []).forEach(function (c) { g.add(c); }); if (pos) g.position.set(pos[0], pos[1], pos[2]); return g; };
  K.textTex = function (txt, o) {
    o = o || {}; var w = o.w || 256, h = o.h || 256;
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d');
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
    g.fillStyle = o.color || '#fff'; g.font = (o.weight || 800) + ' ' + (o.size || 170) + 'px Pretendard, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + (o.dy || 8));
    var t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  };
  K.decal = function (txt, size, o) {
    var m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: K.textTex(txt, o), transparent: true, depthWrite: false }));
    m.renderOrder = 6; m.userData.noFrame = true; m.castShadow = false; m.userData.noShadow = true;
    return m;
  };

  /* ---------- 움직임 ---------- */
  K.ease = {
    lin: function (t) { return t; },
    io: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    in: function (t) { return t * t * t; },
    back: function (t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    bounce: function (t) { return 1 - Math.cos(t * Math.PI * 3) * Math.exp(-4 * t); }
  };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  K.lerp = lerp;

  /* =========================================================== */
  K.create = function (cfg) {
    var ctx = { cfg: cfg, parts: [], byId: {}, explodeT: 0, labelsOn: true, selected: null, opToken: 0, operating: false, T: T };
    window.K3Dctx = ctx;

    /* ----- 화면 틀 ----- */
    var extra = (cfg.buttons || []).map(function (b, i) { return '<button data-x="' + i + '" class="' + (b.accent ? 'accent' : '') + '">' + b.label + '</button>'; }).join('');
    document.body.innerHTML =
      '<div id="stage">' +
      '<canvas id="cv" tabindex="0"></canvas><svg id="lines"></svg><div id="labels"></div><div id="hud"></div>' +
      '<div id="title"><b>' + cfg.title + '</b><span>' + (cfg.subtitle || '끌어서 돌리기 · 휠로 확대 · 부품을 누르면 설명') + '</span></div>' +
      '<div id="caption" class="hide"></div>' +
      '<div id="card" class="hide"><button id="cardX" aria-label="닫기">✕</button><div class="ck">부품 설명</div><h3></h3>' +
      '<div class="row"><b>하는 일</b><p class="role"></p></div><div class="row warn"><b>조립할 때 주의</b><p class="caution"></p></div></div>' +
      '<div id="bar"><div class="sl"><input id="ex" type="range" min="0" max="1000" value="0" aria-label="조립과 분해"><small><span>조립</span><span>분해</span></small></div>' +
      '<button id="bEx">분해 보기</button><button id="bAs">조립 보기</button><button id="bOp" class="accent">작동 보기</button>' + extra +
      '<button id="bLb">이름표 끄기</button><button id="bRs">처음 시점</button></div></div>';
    var $ = function (s) { return document.querySelector(s); };
    var stage = $('#stage'), canvas = $('#cv'), svg = $('#lines'), layer = $('#labels'), bar = $('#bar'), card = $('#card'), cap = $('#caption');
    ctx.hud = $('#hud'); ctx.stage = stage;

    /* ----- 렌더러 ----- */
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = cfg.exposure || 0.92;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    var scene = new T.Scene(); scene.background = new T.Color('#F4F6FA');
    var cam = new T.PerspectiveCamera((cfg.camera && cfg.camera.fov) || 34, 16 / 9, 0.1, 500);
    ctx.renderer = renderer; ctx.scene = scene; ctx.camera = cam;

    /* 은은한 반사용 환경(외부 파일 없이) */
    (function () {
      var s = new T.Scene();
      s.add(new T.Mesh(new T.BoxGeometry(40, 24, 40), new T.MeshBasicMaterial({ color: new T.Color(0.3, 0.32, 0.36), side: T.BackSide })));
      var panel = function (w, h, k, p) {
        var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide }));
        m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); s.add(m);
      };
      panel(18, 10, 2.6, [0, 11, 4]); panel(10, 8, 1.6, [16, 5, 12]); panel(8, 8, 0.9, [-17, 3, 8]); panel(14, 6, 0.7, [0, 4, -19]);
      var floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: new T.Color(0.32, 0.33, 0.36) }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = -11; s.add(floor);
      var pm = new T.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(s, 0.03).texture; pm.dispose();
    })();

    scene.add(new T.HemisphereLight(0xffffff, 0xcfd6e2, 0.25));
    var key = new T.DirectionalLight(0xffffff, 1.55);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 6;
    scene.add(key); scene.add(key.target);
    var fill = new T.DirectionalLight(0xffffff, 0.3); fill.position.set(-12, 6, -8); scene.add(fill);
    var ground = new T.Mesh(new T.PlaneGeometry(600, 600), new T.ShadowMaterial({ opacity: 0.1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.userData.noFrame = true; scene.add(ground);
    if (cfg.noGround) ground.visible = false;
    ctx.ground = ground;

    var root = new T.Group(); scene.add(root); ctx.root = root;

    /* ----- 조작(돌려 보기) ----- */
    var controls = new T.OrbitControls(cam, canvas);
    controls.enableDamping = true; controls.dampingFactor = 0.09; controls.enablePan = false;
    controls.rotateSpeed = 0.8; controls.zoomSpeed = 0.8; controls.maxPolarAngle = Math.PI * 0.96;
    ctx.controls = controls;
    var camDir0 = V3(cfg.camera.pos).sub(V3(cfg.camera.target)).normalize();
    cam.position.copy(V3(cfg.camera.pos)); controls.target.copy(V3(cfg.camera.target));
    var follow = null; // {center, dist}
    controls.addEventListener('start', function () { follow = null; });
    controls.addEventListener('change', function () { dirty = true; });

    /* ----- 부품 등록 ----- */
    ctx.addPart = function (d) {
      var p = Object.assign({ offset: [0, 0, 0], anchor: [0, 0, 0], showAssembled: true }, d);
      p.offV = V3(p.offset); p.anchorV = V3(p.anchor); p.op = new T.Vector3();
      (d.parent || root).add(p.object);
      p.base = p.object.position.clone(); p.baseRot = p.object.rotation.clone(); p.baseScale = p.object.scale.clone();
      p.meshes = [];
      p.object.traverse(function (o) {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        var m = o.material; m.userData.o = m.opacity; m.userData.t = m.transparent; m.userData.dw = m.depthWrite;
        if (m.emissive) { m.userData.e = m.emissive.clone(); m.userData.ei = m.emissiveIntensity; }
        if (!o.userData.noShadow) o.castShadow = !(m.transparent && m.opacity < 0.6);
        o.receiveShadow = true;
        o.userData.partId = p.id; p.meshes.push(o);
      });
      var el = document.createElement('div'); el.className = 'lbl'; el.textContent = p.label || p.name;
      el.addEventListener('click', function (ev) { ev.stopPropagation(); ctx.select(p.id); });
      layer.appendChild(el); p.el = el;
      var ln = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      ln.innerHTML = '<line stroke="#14213D" stroke-width="1.6" stroke-opacity=".75"/><circle r="4" fill="#FCA311" stroke="#14213D" stroke-width="1.4"/>';
      svg.appendChild(ln); p.ln = ln;
      ctx.parts.push(p); ctx.byId[p.id] = p;
      return p;
    };
    ctx.applyPart = function (p) {
      var e = ctx.explodeT;
      if (p.delay) e = Math.max(0, Math.min(1, (e - p.delay) / (1 - p.delay)));
      p.object.position.copy(p.base).addScaledVector(p.offV, e).add(p.op);
      dirty = true;
    };
    ctx.setOpacity = function (p, a) {
      p.meshes.forEach(function (o) {
        var m = o.material;
        if (a >= 0.999) { m.opacity = m.userData.o; m.transparent = m.userData.t; m.depthWrite = m.userData.dw; }
        else { m.transparent = true; m.opacity = m.userData.o * a; m.depthWrite = false; }
        m.needsUpdate = true;
      });
      dirty = true;
    };
    ctx.setGlow = function (p, color, k) {
      p.meshes.forEach(function (o) {
        var m = o.material; if (!m.emissive) return;
        if (color == null) { m.emissive.copy(m.userData.e); m.emissiveIntensity = m.userData.ei; }
        else { m.emissive.set(color); m.emissiveIntensity = k == null ? 1 : k; }
      });
      dirty = true;
    };

    /* ----- 분해 ----- */
    var slider = $('#ex');
    ctx.setExplode = function (t, keepFrame) {
      ctx.explodeT = Math.max(0, Math.min(1, t));
      ctx.parts.forEach(ctx.applyPart);
      if (cfg.onExplode) cfg.onExplode(ctx, ctx.explodeT);
      slider.value = Math.round(ctx.explodeT * 1000);
      updateGround();
      if (!keepFrame) ctx.autoFrame();
      dirty = true;
    };
    ctx.animateExplode = function (to, dur) {
      var from = ctx.explodeT; var my = ++exToken;
      return ctx.tw(dur || 1100, function (k) { if (my === exToken) ctx.setExplode(lerp(from, to, k)); }, K.ease.io, 'ex');
    };
    var exToken = 0;

    /* ----- 바닥 그림자·빛 ----- */
    var box = new T.Box3(), tmpBox = new T.Box3();
    function modelBox() {
      scene.updateMatrixWorld(true);
      box.makeEmpty();
      root.traverse(function (o) {
        if (!o.isMesh || !o.visible || o.userData.noFrame) return;
        var hidden = false, q = o; while (q) { if (!q.visible) { hidden = true; break; } q = q.parent; }
        if (hidden) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        tmpBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(tmpBox);
      });
      return box;
    }
    ctx.modelBox = modelBox;
    function updateGround() {
      var b = modelBox(); if (b.isEmpty()) return;
      ground.position.y = (cfg.groundY != null ? Math.min(cfg.groundY, b.min.y) : b.min.y) - 0.03;
      var c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()); var R = Math.max(s.x, s.y, s.z) * 0.8 + 3;
      key.target.position.copy(c); key.position.copy(c).add(new T.Vector3(0.25, 1, 0.32).normalize().multiplyScalar(R * 2.2));
      var sc = key.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 0.5; sc.far = R * 5; sc.updateProjectionMatrix();
    }

    /* ----- 화면 맞춤 ----- */
    var topH = 56, cardOpen = false;
    function updateViewOffset() {
      var W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
      var barH = bar.offsetHeight;
      var cw = cardOpen ? card.offsetWidth + 28 : 0;
      cam.aspect = W / H;
      cam.setViewOffset(W, H, Math.round(cw / 2), Math.round((barH + 6 - topH) / 2), W, H);
      cam.updateProjectionMatrix();
      ctx.usable = { W: W, H: H, w: W - cw, h: H - barH - topH - 6, barH: barH, cw: cw };
      dirty = true;
    }
    ctx.updateViewOffset = updateViewOffset;
    ctx.computeFrame = function (dir) {
      var b = ctx.frameOverride ? ctx.frameOverride.clone() : modelBox(); if (b.isEmpty()) return null;
      var u = ctx.usable; var center = b.getCenter(new T.Vector3());
      var fwd = (dir || cam.position.clone().sub(controls.target)).clone().normalize();
      var right = new T.Vector3().crossVectors(cam.up, fwd).normalize(); var up = new T.Vector3().crossVectors(fwd, right);
      var tanV = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
      var mv = typeof cfg.marginV === 'function' ? cfg.marginV(ctx) : (cfg.marginV || 0.8), mh = typeof cfg.marginH === 'function' ? cfg.marginH(ctx) : (cfg.marginH || 0.7);
      var tv = tanV * (u.h / u.H) * mv, th = tanV * (u.W / u.H) * (u.w / u.W) * mh;
      var dist = 0, c = new T.Vector3();
      for (var i = 0; i < 8; i++) {
        c.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(center);
        var x = c.dot(right), y = c.dot(up), z = c.dot(fwd);
        dist = Math.max(dist, z + Math.abs(x) / th, z + Math.abs(y) / tv);
      }
      return { center: center, dist: dist, dir: fwd };
    };
    ctx.autoFrame = function (dir) { var f = ctx.computeFrame(dir); if (f) { follow = f; dirty = true; } };
    ctx.flyTo = function (posArr, targetArr, dur) {
      follow = null;
      var p0 = cam.position.clone(), t0 = controls.target.clone(), p1 = V3(posArr), t1 = V3(targetArr);
      return ctx.tw(dur || 900, function (k) { cam.position.lerpVectors(p0, p1, k); controls.target.lerpVectors(t0, t1, k); }, K.ease.io);
    };

    /* ----- 이름표 ----- */
    var proj = new T.Vector3();
    function layoutLabels() {
      var u = ctx.usable; if (!u) return;
      var W = u.W, H = u.H, items = [];
      var showAll = ctx.explodeT > 0.35;
      ctx.parts.forEach(function (p) {
        var vis = ctx.labelsOn && p.object.visible && !p.noLabel && (ctx.operating && (ctx.opLabels || cfg.opLabels) ? (ctx.opLabels || cfg.opLabels).indexOf(p.id) >= 0 : (showAll || p.showAssembled)) && !(p.hideWhen && p.hideWhen(ctx));
        if (vis) {
          proj.copy(p.anchorV); p.object.localToWorld(proj); proj.project(cam);
          if (proj.z > 1) vis = false;
          else { p.sx = (proj.x + 1) / 2 * W; p.sy = (1 - proj.y) / 2 * H; }
        }
        p.el.classList.toggle('hide', !vis); p.ln.style.display = vis ? '' : 'none';
        if (vis) { if (!p.lw) { p.lw = p.el.offsetWidth; p.lh = p.el.offsetHeight; } items.push(p); }
      });
      if (!items.length) return;
      var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      items.forEach(function (p) { minX = Math.min(minX, p.sx); maxX = Math.max(maxX, p.sx); minY = Math.min(minY, p.sy); maxY = Math.max(maxY, p.sy); });
      var horiz = cfg.labelMode ? cfg.labelMode(ctx) === 'tb' : (maxX - minX) > (maxY - minY) * 1.25;
      var top = topH, bottom = H - u.barH - 8, rightLim = W - u.cw - 8, gap = 6;
      if (!horiz) {
        items.sort(function (a, b) { return a.sy - b.sy; });
        var L = [], R = [];
        items.forEach(function (p, i) { var s = p.side || (i % 2 ? 'r' : 'l'); (s === 'l' ? L : R).push(p); });
        var place = function (arr, isL) {
          arr.forEach(function (p) {
            p.lx = isL ? Math.min(p.sx - 40, minX - 34) - p.lw : Math.max(p.sx + 40, maxX + 34);
            p.lx = Math.max(8, Math.min(rightLim - p.lw, p.lx)); p.ly = p.sy - p.lh / 2;
          });
          for (var i = 1; i < arr.length; i++) if (arr[i].ly < arr[i - 1].ly + arr[i - 1].lh + gap) arr[i].ly = arr[i - 1].ly + arr[i - 1].lh + gap;
          if (arr.length && arr[arr.length - 1].ly + arr[arr.length - 1].lh > bottom) {
            arr[arr.length - 1].ly = bottom - arr[arr.length - 1].lh;
            for (var j = arr.length - 2; j >= 0; j--) if (arr[j].ly + arr[j].lh + gap > arr[j + 1].ly) arr[j].ly = arr[j + 1].ly - arr[j].lh - gap;
          }
          arr.forEach(function (p) { p.ly = Math.max(top, p.ly); });
        };
        place(L, true); place(R, false);
      } else {
        items.sort(function (a, b) { return a.sx - b.sx; });
        var A = [], B = [];
        items.forEach(function (p, i) { var s = p.side ? (p.side === 't' || p.side === 'l' ? 't' : 'b') : (i % 2 ? 'b' : 't'); (s === 't' ? A : B).push(p); });
        var placeH = function (arr, isTop) {
          arr.forEach(function (p) {
            p.ly = isTop ? Math.min(p.sy - 46, minY - 30) - p.lh : Math.max(p.sy + 46, maxY + 30);
            p.ly = Math.max(top, Math.min(bottom - p.lh, p.ly)); p.lx = p.sx - p.lw / 2;
          });
          for (var i = 1; i < arr.length; i++) if (arr[i].lx < arr[i - 1].lx + arr[i - 1].lw + gap) arr[i].lx = arr[i - 1].lx + arr[i - 1].lw + gap;
          if (arr.length && arr[arr.length - 1].lx + arr[arr.length - 1].lw > rightLim) {
            arr[arr.length - 1].lx = rightLim - arr[arr.length - 1].lw;
            for (var j = arr.length - 2; j >= 0; j--) if (arr[j].lx + arr[j].lw + gap > arr[j + 1].lx) arr[j].lx = arr[j + 1].lx - arr[j].lw - gap;
          }
          arr.forEach(function (p) { p.lx = Math.max(8, p.lx); });
        };
        placeH(A, true); placeH(B, false);
      }
      items.forEach(function (p) {
        p.el.style.transform = 'translate(' + Math.round(p.lx) + 'px,' + Math.round(p.ly) + 'px)';
        var cx = Math.max(p.lx, Math.min(p.lx + p.lw, p.sx)), cy = Math.max(p.ly, Math.min(p.ly + p.lh, p.sy));
        if (cx > p.lx && cx < p.lx + p.lw && cy > p.ly && cy < p.ly + p.lh) cy = p.ly + p.lh;
        var l = p.ln.firstChild, c = p.ln.lastChild;
        l.setAttribute('x1', p.sx); l.setAttribute('y1', p.sy); l.setAttribute('x2', cx); l.setAttribute('y2', cy);
        c.setAttribute('cx', p.sx); c.setAttribute('cy', p.sy);
      });
    }
    ctx.setLabels = function (on) {
      ctx.labelsOn = on; $('#bLb').textContent = on ? '이름표 끄기' : '이름표 켜기'; $('#bLb').classList.toggle('on', !on); dirty = true;
    };

    /* ----- 고르기(클릭) ----- */
    var ray = new T.Raycaster(), ndc = new T.Vector2();
    function pick(ev) {
      var r = canvas.getBoundingClientRect();
      ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      var hits = ray.intersectObjects(root.children, true);
      for (var i = 0; i < hits.length; i++) {
        var o = hits[i].object, q = o, vis = true; while (q) { if (!q.visible) { vis = false; break; } q = q.parent; }
        if (vis && o.userData.partId && !(o.material && o.material.opacity < 0.12)) return o.userData.partId;
      }
      return null;
    }
    var downAt = null;
    canvas.addEventListener('pointerdown', function (e) { downAt = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', function (e) {
      if (!downAt) return; var d = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]); downAt = null;
      if (d > 6) return; var id = pick(e); if (id) ctx.select(id); else ctx.deselect();
    });
    var hoverT = 0;
    canvas.addEventListener('pointermove', function (e) {
      if (e.buttons) return; var n = performance.now(); if (n - hoverT < 60) return; hoverT = n;
      canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
    });
    ctx.select = function (id) {
      var p = ctx.byId[id]; if (!p) return;
      if (ctx.selected && ctx.selected !== p) unmark(ctx.selected);
      ctx.selected = p; p.el.classList.add('sel');
      p.meshes.forEach(function (o) { var m = o.material; if (!m.emissive) return; o.userData.pre = [m.emissive.clone(), m.emissiveIntensity]; m.emissive.set('#FCA311'); m.emissiveIntensity = 0.38; });
      card.querySelector('h3').textContent = p.name; card.querySelector('.role').textContent = p.role || ''; card.querySelector('.caution').textContent = p.caution || '';
      card.classList.remove('hide'); cardOpen = true; updateViewOffset(); dirty = true;
    };
    function unmark(p) {
      p.el.classList.remove('sel');
      p.meshes.forEach(function (o) { var m = o.material; if (m.emissive && o.userData.pre) { m.emissive.copy(o.userData.pre[0]); m.emissiveIntensity = o.userData.pre[1]; o.userData.pre = null; } });
    }
    ctx.deselect = function () {
      if (ctx.selected) unmark(ctx.selected); ctx.selected = null;
      if (cardOpen) { card.classList.add('hide'); cardOpen = false; updateViewOffset(); }
      dirty = true;
    };
    $('#cardX').addEventListener('click', function () { ctx.deselect(); });

    /* ----- 글귀 ----- */
    var capT = null;
    ctx.caption = function (txt, kind) {
      if (!txt) { cap.classList.add('hide'); return; }
      cap.textContent = txt; cap.className = kind || ''; clearTimeout(capT);
    };

    /* ----- 시간표(트윈) ----- */
    var tweens = [], hooks = [], dirty = true, last = performance.now();
    ctx.tw = function (dur, fn, ease, tag) {
      return new Promise(function (res) { tweens.push({ s: performance.now(), d: Math.max(1, dur), fn: fn, e: ease || K.ease.io, res: res, tag: tag == null ? ctx.opToken : tag }); dirty = true; });
    };
    ctx.wait = function (ms) { return ctx.tw(ms, function () { }); };
    ctx.onFrame = function (fn) { hooks.push(fn); dirty = true; };
    ctx.dirty = function () { dirty = true; };

    /* ----- 작동 ----- */
    var bOp = $('#bOp');
    function cancelOp() {
      if (!ctx.operating) return;
      ctx.opToken++;
      tweens = tweens.filter(function (t) { if (typeof t.tag === 'number') { t.res(); return false; } return true; });
      ctx.operating = false; bOp.classList.remove('on');
      ctx.parts.forEach(function (p) { p.op.set(0, 0, 0); p.object.rotation.copy(p.baseRot); p.object.scale.copy(p.baseScale); ctx.setOpacity(p, 1); ctx.setGlow(p, null); });
      if (cfg.resetOperate) cfg.resetOperate(ctx);
      ctx.frameOverride = null; ctx.opLabels = null; ground.visible = !cfg.noGround;
      ctx.caption(null);
      ctx.setExplode(ctx.explodeT, true);
    }
    ctx.cancelOp = cancelOp;
    ctx.runOp = function (fn) {
      cancelOp(); ctx.deselect();
      var tok = ++ctx.opToken; ctx.operating = true; bOp.classList.add('on');
      var alive = function () { return tok === ctx.opToken; };
      return (async function () {
        if (ctx.explodeT > 0.001) { await ctx.animateExplode(0, 700); }
        if (!alive()) return;
        ctx.autoFrame();
        try { await fn(ctx, alive); } catch (e) { console.error(e); }
        if (alive()) { await ctx.wait(400); if (alive()) cancelOp(); }
      })();
    };
    ctx.operate = function () { return ctx.runOp(cfg.operate); };

    /* ----- 버튼 ----- */
    slider.addEventListener('input', function () { cancelOp(); exToken++; ctx.setExplode(slider.value / 1000); });
    $('#bEx').addEventListener('click', function () { cancelOp(); ctx.animateExplode(1); });
    $('#bAs').addEventListener('click', function () { cancelOp(); ctx.animateExplode(0); });
    bOp.addEventListener('click', function () { if (ctx.operating) cancelOp(); else ctx.operate(); });
    $('#bLb').addEventListener('click', function () { ctx.setLabels(!ctx.labelsOn); });
    $('#bRs').addEventListener('click', function () { ctx.reset(); });
    (cfg.buttons || []).forEach(function (b, i) {
      var el = document.querySelector('[data-x="' + i + '"]'); b.el = el;
      el.addEventListener('click', function () { b.onClick(ctx, el); });
    });
    ctx.reset = function () {
      cancelOp(); ctx.deselect(); exToken++;
      if (cfg.onReset) cfg.onReset(ctx);
      var f = ctx.computeFrame(camDir0); ctx.setExplode(0, true);
      f = ctx.computeFrame(camDir0); follow = null;
      if (f) { var p = f.center.clone().addScaledVector(f.dir, f.dist); ctx.flyTo([p.x, p.y, p.z], [f.center.x, f.center.y, f.center.z], 800); }
    };

    /* 부모 창 제어 */
    window.addEventListener('message', function (e) {
      var d = e.data || {}; if (!d.cmd) return;
      if (d.cmd === 'explode') { cancelOp(); ctx.animateExplode(1); }
      else if (d.cmd === 'assemble') { cancelOp(); ctx.animateExplode(0); }
      else if (d.cmd === 'operate') { ctx.operate(); }
      else if (d.cmd === 'labels') { ctx.setLabels(d.value == null ? !ctx.labelsOn : !!d.value); }
      else if (d.cmd === 'reset') { ctx.reset(); }
      else if (cfg.onMessage) cfg.onMessage(ctx, d);
    });
    /* 교재 넘김 키는 부모로 넘김 */
    window.addEventListener('keydown', function (e) {
      if (window.parent !== window && ['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', 'Home', 'End', ' '].indexOf(e.key) >= 0) {
        window.parent.postMessage({ type: 'k3d-key', key: e.key }, '*'); e.preventDefault();
      }
    });

    /* ----- 크기·보임 ----- */
    var inView = true;
    function resize() {
      var W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return;
      renderer.setSize(W, H, false); updateViewOffset(); ctx.parts.forEach(function (p) { p.lw = 0; });
      if (follow || !ctx._sized) { ctx.autoFrame(); }
      ctx._sized = true; dirty = true;
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
    if (window.IntersectionObserver) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; dirty = true; }).observe(stage);
    document.addEventListener('visibilitychange', function () { dirty = true; last = performance.now(); });

    /* ----- 반복 ----- */
    function loop(now) {
      requestAnimationFrame(loop);
      if (document.hidden || !inView) { last = now; return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (tweens.length) {
        var keep = [];
        for (var i = 0; i < tweens.length; i++) {
          var t = tweens[i]; var k = Math.min(1, (now - t.s) / t.d);
          t.fn(t.e(k));
          if (k >= 1) t.res(); else keep.push(t);
        }
        tweens = keep.concat(tweens.slice(tweens.length)); dirty = true;
      }
      if (hooks.length) { hooks = hooks.filter(function (h) { return h(dt, now) !== false; }); dirty = true; }
      if (follow) {
        var tg = controls.target, d0 = cam.position.distanceTo(tg);
        var dir = cam.position.clone().sub(tg).normalize();
        tg.lerp(follow.center, 0.14); var nd = lerp(d0, follow.dist, 0.14);
        cam.position.copy(tg).addScaledVector(dir, nd);
        if (tg.distanceTo(follow.center) < 0.002 && Math.abs(nd - follow.dist) < 0.002) follow = null;
        dirty = true;
      }
      if (controls.update()) dirty = true;
      if (dirty) { dirty = false; renderer.render(scene, cam); layoutLabels(); }
    }

    /* ----- 모형 만들기 ----- */
    cfg.build(ctx);
    updateViewOffset(); resize();
    ctx.setExplode(cfg.startExplode || 0, true);
    var f0 = ctx.computeFrame(camDir0);
    if (f0) { cam.position.copy(f0.center).addScaledVector(f0.dir, f0.dist); controls.target.copy(f0.center); }
    controls.minDistance = (f0 ? f0.dist : 10) * 0.35; controls.maxDistance = (f0 ? f0.dist : 10) * 2.6;
    controls.update();
    requestAnimationFrame(loop);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ctx.parts.forEach(function (p) { p.lw = 0; }); dirty = true; });

    /* 주소 뒤 ?mode=explode / ?op=1 */
    var q = new URLSearchParams(location.search);
    if (q.get('mode') === 'explode') ctx.setExplode(1);
    if (q.get('labels') === '0') ctx.setLabels(false);
    if (q.get('op') === '1') setTimeout(function () { ctx.operate(); }, 300);
    return ctx;
  };

  /* =========== 흐르는 점(전기·내용물) =========== */
  K.flow = function (ctx, paths, o) {
    o = o || {};
    var T = THREE, spacing = o.spacing || 0.9, speed = o.speed || 4, size = o.size || 0.14;
    var curves = paths.map(function (p) { return p.isCurve ? p : K.geo.curve(p); });
    var lens = curves.map(function (c) { return c.getLength(); });
    var n = 0, slots = [];
    curves.forEach(function (c, ci) { var k = Math.max(2, Math.round(lens[ci] / spacing)); for (var i = 0; i < k; i++) slots.push([ci, i / k]); n += k; });
    var mat = new T.MeshBasicMaterial({ color: o.color || '#FFC94D', transparent: true, opacity: 0.95, depthTest: o.depthTest !== false, toneMapped: false });
    var im = new T.InstancedMesh(new T.SphereGeometry(size, 12, 10), mat, n);
    im.userData.noFrame = true; im.frustumCulled = false; im.renderOrder = 10; im.visible = false;
    (o.parent || ctx.scene).add(im);
    var m4 = new T.Matrix4(), pt = new T.Vector3(), clock = 0, on = false, fade = 0, hooked = false;
    function update(dt) {
      if (!on && fade <= 0) { im.visible = false; hooked = false; return false; }
      clock += dt; fade = Math.max(0, Math.min(1, fade + (on ? dt * 3 : -dt * 3)));
      im.visible = true; mat.opacity = 0.95 * fade;
      for (var i = 0; i < slots.length; i++) {
        var ci = slots[i][0], L = lens[ci];
        var u = (slots[i][1] + clock * speed / L) % 1;
        if (o.once && clock * speed / L + slots[i][1] > 1) { pt.set(0, -999, 0); }
        else curves[ci].getPointAt(u, pt);
        var s = o.grow ? Math.min(1, u * 6) : 1;
        m4.makeScale(s, s, s).setPosition(pt); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
      return true;
    }
    return {
      mesh: im,
      start: function () { if (on) return; on = true; clock = 0; if (!hooked) { hooked = true; ctx.onFrame(update); } },
      stop: function () { on = false; },
      kill: function () { on = false; fade = 0; im.visible = false; }
    };
  };
})();
