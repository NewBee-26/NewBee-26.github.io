'use strict';
// ① 闪避训练屋：3D 三车道跑酷，小偷在前、警察在后；支持 车站 / 机场 / 商场 三种场景与沿途金币
(function () {
  const TH = window.TH;
  const GOAL = 480;
  const LANES = [-2.2, 0, 2.2];
  const HIT_DX = 1.16;
  const JUMP_V = 7.6, GRAVITY = 22;
  const ROAD_W = 7.8, ROAD_LEN = 660;

  // 三种跑酷地点
  const THEMES = {
    station: {
      id: 'station', name: '车站', label: '车站月台',
      finishText: '出 站 口  ·  终 点',
      sky: [[0, '#3f7fd6'], [0.45, '#8ecdfc'], [0.72, '#ffe0ae'], [1, '#ffd29a']],
      bg: 0xffd9a8, fog: [0xffd9a8, 26, 112],
      hemi: [0xdcf0ff, 0x9a7a5a, 0.95], sun: [0xfff0cc, 1.25],
      accent: 0xd9584c, accent2: 0x35507a, dash: 'rgba(255,244,220,.75)',
    },
    airport: {
      id: 'airport', name: '机场', label: '机场跑道',
      finishText: '登 机 口  ·  终 点',
      sky: [[0, '#2c6fd6'], [0.5, '#6fbdf5'], [0.78, '#bfe6ff'], [1, '#e8f6ff']],
      bg: 0xcfe9ff, fog: [0xcfe9ff, 30, 135],
      hemi: [0xe6f4ff, 0x7a8aa0, 0.95], sun: [0xffffff, 1.3],
      accent: 0x2f8fff, accent2: 0x3a5a8c, dash: 'rgba(255,220,90,.9)',
    },
    mall: {
      id: 'mall', name: '商场', label: '商场长廊',
      finishText: '商 场 出 口  ·  终 点',
      sky: [[0, '#2a1d4a'], [0.5, '#6a3f8a'], [0.8, '#ff9ac4'], [1, '#ffd0a8']],
      bg: 0xf3c7d8, fog: [0xf3c7d8, 24, 108],
      hemi: [0xffe6f2, 0x6a4a6e, 0.98], sun: [0xfff2e0, 1.15],
      accent: 0xff6f91, accent2: 0xffd45c, dash: 'rgba(255,255,255,.85)',
    },
  };

  let renderer, scene, camera, inited = false;
  let thiefPivot, thiefRig, copPivot, copRig;
  let dirLight, hemiLight, dome, worldRoot, obstacleRoot, coinRoot;
  let dust = [], sparks = [], dustTimer = 0;
  let obsList = [], coinList = [];
  let state = 'idle', active = false;
  let playerZ = 0, prevZ = 0, playerX = 0, laneIndex = 1;
  let jumpY = 0, vy = 0, sliding = 0, slideCooldown = 0;
  let distance = 0, runTime = 0, hits = 0, countdown = 0, goFlash = 0;
  let speed = 0, gap = 4.7, gapTarget = 4.7, camX = 0, shake = 0, slowTimer = 0;
  let caughtTimer = 0, wonTimer = 0, copX = 0, animT = 0;
  let lastCountNum = 0;
  let hitFlash = 0;
  let mats = {};
  let themeId = 'station', currentTheme = THEMES.station;
  let coinsCollected = 0;
  let coinGeoOuter = null, coinGeoInner = null, coinMat = null, coinMatInner = null;
  const labelCache = {}, finishTexCache = {};
  let asphaltCache = null;

  function box(parent, w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function cyl(parent, rt, rb, h, seg, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 8), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function noShadow(m) { m.castShadow = false; return m; }

  // 文字招牌贴图（缓存）
  function labelTex(text, bg, fg, w, h, fontPx, border) {
    const key = [text, bg, fg, w, h, fontPx, border || ''].join('|');
    if (labelCache[key]) return labelCache[key];
    const cv = document.createElement('canvas'); cv.width = w || 256; cv.height = h || 96;
    const draw = function (c) {
      c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
      if (border) {
        c.fillStyle = border; c.fillRect(0, 0, cv.width, 5); c.fillRect(0, cv.height - 5, cv.width, 5);
        c.fillRect(0, 0, 5, cv.height); c.fillRect(cv.width - 5, 0, 5, cv.height);
      }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 ' + (fontPx || Math.round(cv.height * 0.5)) + 'px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
      c.fillText(text, cv.width / 2, cv.height / 2 + 2);
    };
    draw(cv.getContext('2d'));
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    if (TH.i18n && TH.i18n.onCanvasRedraw) TH.i18n.onCanvasRedraw(function () { draw(cv.getContext('2d')); t.needsUpdate = true; });
    labelCache[key] = t; return t;
  }
  function signMesh(text, bg, fg, w, h, fontPx, border) {
    const tex = labelTex(text, bg, fg, 256, Math.max(56, Math.round(256 * h / w)), fontPx || 44, border);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  }

  function roadDashTexture(color) {
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 64;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 16, 64);
    c.fillStyle = color || 'rgba(255,244,220,.72)'; c.fillRect(6, 8, 4, 34);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.repeat.set(1, 92);
    return t;
  }
  function asphaltTexture() {
    if (asphaltCache) return asphaltCache;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    const c = cv.getContext('2d');
    c.fillStyle = '#7d8aa3'; c.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 300; i++) {
      c.fillStyle = Math.random() < 0.5 ? 'rgba(44,52,72,.32)' : 'rgba(205,216,235,.2)';
      c.fillRect(Math.floor(Math.random() * 16) * 4, Math.floor(Math.random() * 32) * 2, 4, 2);
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.repeat.set(2, 150);
    asphaltCache = t; return t;
  }
  function finishTexture(th) {
    if (finishTexCache[th.id]) return finishTexCache[th.id];
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 160;
    const draw = function (c) {
      c.fillStyle = '#2a1d2e'; c.fillRect(0, 0, 768, 160);
      for (let i = 0; i < 48; i++) {
        c.fillStyle = i % 2 ? '#fff4dc' : '#2a1d2e'; c.fillRect(i * 16, 0, 16, 18);
        c.fillStyle = i % 2 ? '#2a1d2e' : '#fff4dc'; c.fillRect(i * 16, 142, 16, 18);
      }
      const accent = '#' + new THREE.Color(th.accent).getHexString();
      c.fillStyle = th.id === 'mall' ? '#ffd45c' : accent; c.fillRect(14, 24, 740, 112);
      c.fillStyle = '#2a1d2e'; c.fillRect(24, 34, 720, 92);
      c.fillStyle = '#fff4dc'; c.font = '900 62px "PingFang SC", "Hiragino Sans GB", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(th.finishText, 384, 82);
    };
    draw(cv.getContext('2d'));
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter;
    if (TH.i18n && TH.i18n.onCanvasRedraw) TH.i18n.onCanvasRedraw(function () { draw(cv.getContext('2d')); t.needsUpdate = true; });
    finishTexCache[th.id] = t; return t;
  }

  // ---------- 场景搭建 ----------
  function buildRoad(root, th) {
    let roadMat;
    if (th.id === 'airport') roadMat = new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.96, color: 0xb8c4da });
    else if (th.id === 'mall') roadMat = new THREE.MeshStandardMaterial({ map: TH.getTex('checker', 2, 130), roughness: 0.55, color: 0xffe4ef });
    else roadMat = new THREE.MeshStandardMaterial({ map: TH.getTex('plaza', 3, 220), roughness: 0.95, color: 0xfff3e2 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, ROAD_LEN), roadMat);
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -270); road.receiveShadow = true; root.add(road);
    [-1.1, 1.1].forEach((x) => {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, ROAD_LEN), new THREE.MeshBasicMaterial({ map: roadDashTexture(th.dash), transparent: true, depthWrite: false }));
      dash.rotation.x = -Math.PI / 2; dash.position.set(x, 0.02, -270); root.add(dash);
    });
  }

  function buildTrain(root, x, zStart, cars, color, accent) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.5, metalness: 0.15 });
    const roofMat = TH.colorMat(new THREE.Color(color).multiplyScalar(0.55).getHex(), { roughness: 0.7 });
    const darkMat = TH.colorMat(0x2a2438, { roughness: 0.7 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfeaff, emissive: 0x6fa8e0, emissiveIntensity: 0.55, roughness: 0.25 });
    const accentMat = TH.colorMat(accent, { roughness: 0.6 });
    const len = 20.5, gapC = 1.2, side = x > 0 ? -1 : 1;
    for (let c = 0; c < cars; c++) {
      const g = new THREE.Group(); g.position.set(x, 0, zStart - c * (len + gapC)); root.add(g);
      noShadow(box(g, 2.5, 2.6, len, bodyMat, 0, 1.95, 0));
      noShadow(box(g, 2.3, 0.32, len - 0.4, roofMat, 0, 3.38, 0));
      noShadow(box(g, 2.56, 0.26, len, accentMat, 0, 1.05, 0));
      const fx = side * 1.27;
      for (let w = 0; w < 7; w++) {
        const wz = -len / 2 + 2.1 + w * 2.7;
        if (w === 3) {
          noShadow(box(g, 0.06, 2.0, 1.3, darkMat, fx, 1.75, wz));
          noShadow(box(g, 0.07, 1.1, 0.9, glassMat, fx + side * 0.01, 2.1, wz));
        } else {
          noShadow(box(g, 0.06, 0.82, 1.5, glassMat, fx, 2.25, wz));
        }
      }
      if (c === 0) {
        noShadow(box(g, 1.8, 1.6, 0.12, darkMat, 0, 1.95, len / 2 + 0.02));
        noShadow(box(g, 0.42, 0.3, 0.08, new THREE.MeshBasicMaterial({ color: 0xfff2b0 }), -0.6, 1.45, len / 2 + 0.1));
        noShadow(box(g, 0.42, 0.3, 0.08, new THREE.MeshBasicMaterial({ color: 0xfff2b0 }), 0.6, 1.45, len / 2 + 0.1));
      }
      noShadow(box(g, 2.2, 0.5, 5.2, darkMat, 0, 0.45, -len / 2 + 5.4));
      noShadow(box(g, 2.2, 0.5, 5.2, darkMat, 0, 0.45, len / 2 - 5.4));
    }
  }

  function buildStationWorld(root) {
    // 站台与黄色安全线
    [1, -1].forEach((s) => {
      noShadow(box(root, 3.4, 0.26, ROAD_LEN, new THREE.MeshStandardMaterial({ map: TH.getTex('stone', 2, 150), roughness: 0.95, color: 0xe8dcc6 }), s * 5.6, 0.13, -270));
      const yline = new THREE.Mesh(new THREE.PlaneGeometry(0.26, ROAD_LEN), new THREE.MeshBasicMaterial({ color: 0xffd23e }));
      yline.rotation.x = -Math.PI / 2; yline.position.set(s * 3.44, 0.267, -270); root.add(yline);
    });
    const steel = new THREE.MeshStandardMaterial({ color: 0x35507a, roughness: 0.6, metalness: 0.2 });
    const canopyCols = [0xd9584c, 0x2f6f9e, 0x3e8a72, 0xd98a2b];
    // 站台立柱 + 雨棚
    for (let k = 0; k < 22; k++) {
      const z = 4 - k * 24;
      [1, -1].forEach((s) => {
        cyl(root, 0.12, 0.15, 4.3, 7, steel, s * 6.15, 2.15, z).castShadow = false;
        cyl(root, 0.12, 0.15, 4.3, 7, steel, s * 6.15, 2.15, z - 12).castShadow = false;
        const col = canopyCols[(k + (s > 0 ? 1 : 0)) % 4];
        noShadow(box(root, 3.5, 0.14, 13.8, TH.colorMat(col, { roughness: 0.85 }), s * 5.9, 4.35, z - 6));
        noShadow(box(root, 3.62, 0.18, 13.9, TH.colorMat(0xfff1d0, { roughness: 0.9 }), s * 5.9, 4.5, z - 6));
      });
    }
    // 停靠的列车
    buildTrain(root, -8.9, -30, 3, 0xe0604a, 0xffd45c);
    buildTrain(root, -8.9, -166, 3, 0x2f7fc1, 0xfff1d0);
    buildTrain(root, 8.9, -92, 3, 0x3e9a72, 0xffd45c);
    buildTrain(root, 8.9, -258, 3, 0xd9584c, 0xfff1d0);
    // 站牌 / 长椅 / 行李
    const labels = ['站台 1', '检票口', '行李房', '站台 2', '候车厅', '小卖部', '出站口', '站台 3'];
    const bcols = ['#2f6f9e', '#d9584c', '#3e8a72', '#8a4fb8', '#d98a2b'];
    const wood = TH.colorMat(0x8a5a33, { roughness: 0.8 });
    for (let k = 0; k < 16; k++) {
      const z = -8 - k * 30, s = k % 2 ? 1 : -1;
      const g = new THREE.Group(); g.position.set(s * 5.2, 0, z); root.add(g);
      cyl(g, 0.06, 0.07, 2.5, 6, steel, 0, 1.25, 0);
      noShadow(box(g, 2.1, 0.62, 0.1, TH.colorMat(0x2a1d2e), 0, 2.55, 0));
      const pl = signMesh(labels[k % labels.length], bcols[k % bcols.length], '#fff8e4', 2.0, 0.54, 46);
      pl.position.set(0, 2.55, 0.06); g.add(pl);
      noShadow(box(g, 1.8, 0.14, 0.55, wood, 0, 0.56, 2.2));
      noShadow(box(g, 1.8, 0.5, 0.12, wood, 0, 0.92, 2.46));
      noShadow(box(g, 0.12, 0.5, 0.5, steel, -0.76, 0.3, 2.2));
      noShadow(box(g, 0.12, 0.5, 0.5, steel, 0.76, 0.3, 2.2));
      if (k % 3 === 0) {
        noShadow(box(g, 1.0, 0.62, 0.6, TH.colorMat([0x2f9e8f, 0xe0604a, 0x4a7fc1, 0xe9a52c][k % 4]), -1.9, 0.57, -2.2));
        noShadow(box(g, 0.36, 0.1, 0.1, TH.colorMat(0x2a1d2e), -1.9, 0.93, -2.2));
        noShadow(box(g, 0.7, 0.44, 0.5, TH.colorMat(0xf4ead2), -2.1, 1.1, -2.2));
      }
    }
    // 远处的候车大厅 / 站房
    const hallNames = ['候车大厅', '售票处', '站台商店', '行李托运', '快餐店', '检票大厅'];
    const hallCols = [0xf2e4c9, 0xf6d7a8, 0xf3e2ef, 0xe8e0cd];
    const hallBg = ['#2f6f9e', '#d9584c', '#3e8a72', '#8a4fb8', '#d98a2b', '#c2452e'];
    for (let k = 0; k < 14; k++) {
      const z = 6 - k * 38, s = k % 2 ? 1 : -1, h = 8 + (k % 3) * 1.2, d = 30;
      const b = noShadow(box(root, 6, h, d, new THREE.MeshStandardMaterial({ map: TH.getTex(['brickWarm', 'brickCream', 'brickPink', 'brickStone'][k % 4], 2, 3), roughness: 0.95, color: hallCols[k % 4] }), s * 14.5, h / 2, z - d / 2));
      void b;
      noShadow(box(root, 6.8, 0.5, d + 0.8, TH.colorMat(canopyCols[k % 4], { roughness: 0.9 }), s * 14.5, h + 0.25, z - d / 2));
      for (let w = 0; w < 3; w++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.6), new THREE.MeshStandardMaterial({ color: 0x9fd4ff, emissive: 0x4a86c8, emissiveIntensity: 0.45, roughness: 0.3 }));
        win.position.set(s * 11.44, 3.1, z - 6 - w * 8.6);
        win.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
        root.add(win);
      }
      const sign = signMesh(hallNames[k % hallNames.length], hallBg[k % 6], '#fff8e4', 5.2, 1.3, 44);
      sign.position.set(s * 11.34, h - 1.4, z - d / 2);
      sign.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      root.add(sign);
    }
  }

  function buildPlane(root, x, z, bodyCol, stripeCol, flip) {
    const g = new THREE.Group(); g.position.set(x, 0, z); if (flip) g.rotation.y = Math.PI; root.add(g);
    const body = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.45, metalness: 0.25 });
    const stripe = TH.colorMat(stripeCol, { roughness: 0.5 });
    const dark = TH.colorMat(0x2a3148, { roughness: 0.6 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x5a8fc8, emissive: 0x2f6fa8, emissiveIntensity: 0.35, roughness: 0.25 });
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 24, 12), body);
    fus.rotation.x = Math.PI / 2; fus.position.y = 3.4; fus.castShadow = false; g.add(fus);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.85, 12, 10), body);
    nose.position.set(0, 3.4, 12); nose.scale.set(1, 1, 1.5); nose.castShadow = false; g.add(nose);
    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.85, 5.5, 12), body);
    tailCone.rotation.x = -Math.PI / 2; tailCone.position.set(0, 3.62, -14.7); tailCone.castShadow = false; g.add(tailCone);
    const stripeMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.87, 1.87, 3.2, 12), stripe);
    stripeMesh.rotation.x = Math.PI / 2; stripeMesh.position.y = 3.4; g.add(stripeMesh);
    noShadow(box(g, 17, 0.3, 3.4, body, 0, 3.0, 0.6));
    noShadow(box(g, 1.1, 0.9, 1.8, stripe, -8.5, 3.5, 0.6));
    noShadow(box(g, 1.1, 0.9, 1.8, stripe, 8.5, 3.5, 0.6));
    noShadow(box(g, 0.3, 4.4, 2.8, stripe, 0, 6.0, -11.6));
    noShadow(box(g, 6.4, 0.24, 1.7, body, 0, 3.7, -12.4));
    [-3.6, 3.6].forEach((ex) => {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 3.0, 10), dark);
      eng.rotation.x = Math.PI / 2; eng.position.set(ex, 2.2, 2.4); eng.castShadow = false; g.add(eng);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 10), stripe);
      ring.rotation.x = Math.PI / 2; ring.position.set(ex, 2.2, 3.9); g.add(ring);
    });
    for (let i = 0; i < 9; i++) {
      [-1, 1].forEach((s) => { noShadow(box(g, 0.06, 0.36, 0.5, glass, s * 1.86, 3.95, 8.6 - i * 2.0)); });
    }
    noShadow(box(g, 0.3, 2.2, 0.3, dark, 0, 1.1, 8));
    noShadow(box(g, 0.5, 0.5, 1.1, dark, 0, 0.35, 8));
    noShadow(box(g, 8.6, 0.26, 0.4, dark, 0, 1.35, 0.4));
    [-3.6, 3.6].forEach((ex) => { noShadow(box(g, 0.5, 0.5, 1.0, dark, ex, 1.15, 2.2)); });
  }

  function buildAirportWorld(root) {
    // 停机坪边带
    [1, -1].forEach((s) => {
      noShadow(box(root, 3.4, 0.16, ROAD_LEN, new THREE.MeshStandardMaterial({ color: 0xa7b4c8, roughness: 0.95 }), s * 5.6, 0.08, -270));
    });
    // 跑道边灯
    const lightCols = [0x7fdcff, 0xffd45c, 0xffffff, 0x7fffb0];
    const lightMats = lightCols.map((c) => new THREE.MeshBasicMaterial({ color: c }));
    const baseMat = TH.colorMat(0x2e3148);
    for (let k = 0; k < 56; k++) {
      const z = 8 - k * 9;
      [1, -1].forEach((s) => {
        noShadow(box(root, 0.3, 0.14, 0.3, baseMat, s * 4.05, 0.1, z));
        noShadow(box(root, 0.2, 0.16, 0.2, lightMats[(k + (s > 0 ? 1 : 0)) % 4], s * 4.05, 0.24, z));
      });
    }
    // 远处跑道与中线
    noShadow(box(root, 12, 0.06, ROAD_LEN, TH.colorMat(0x46516a, { roughness: 0.95 }), -21, 0.03, -270));
    const markMat = TH.colorMat(0xf2f6ff, { roughness: 0.8 });
    for (let k = 0; k < 40; k++) noShadow(box(root, 0.5, 0.02, 4.2, markMat, -21, 0.08, -6 - k * 16));
    // 停靠的飞机
    buildPlane(root, -15.6, -34, 0xf4f7fb, 0x2f8fff, false);
    buildPlane(root, -15.6, -160, 0xf4f7fb, 0xe0473f, true);
    buildPlane(root, -15.6, -288, 0xf4f7fb, 0x2fbfa8, false);
    // 航站楼（右侧）
    const termNames = ['T1 航站楼', '国际出发', '国内登机', '免税店', '行李提取', '咖啡休息区', '登机口 A1', '登机口 B2'];
    const termBg = ['#2f6f9e', '#3e8a72', '#d9584c', '#8a4fb8', '#d98a2b', '#2f7fc1'];
    const roofMat = TH.colorMat(0x3a5a8c, { roughness: 0.7 });
    for (let k = 0; k < 12; k++) {
      const z = 8 - k * 42, h = 9 + (k % 2) * 1.4, d = 34;
      noShadow(box(root, 8, h, d, new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.6, metalness: 0.1 }), 15.5, h / 2, z - d / 2));
      noShadow(box(root, 9, 0.6, d + 1.4, roofMat, 15.5, h + 0.3, z - d / 2));
      for (let w = 0; w < 4; w++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.2), new THREE.MeshStandardMaterial({ color: 0x8fd0ff, emissive: 0x3f86d0, emissiveIntensity: 0.5, roughness: 0.2 }));
        win.position.set(11.44, 4.4, z - 5 - w * 8.2);
        win.rotation.y = -Math.PI / 2; root.add(win);
      }
      const sign = signMesh(termNames[k % termNames.length], termBg[k % 6], '#fff8e4', 6.2, 1.4, 42);
      sign.position.set(11.34, h - 1.3, z - d / 2); sign.rotation.y = -Math.PI / 2; root.add(sign);
    }
    // 控制塔
    const tw = new THREE.Group(); tw.position.set(15.2, 0, -150); root.add(tw);
    cyl(tw, 1.2, 1.7, 14, 10, TH.colorMat(0xd8dee8), 0, 7, 0);
    cyl(tw, 2.6, 1.9, 2.2, 10, new THREE.MeshStandardMaterial({ color: 0x8fd0ff, emissive: 0x3f86d0, emissiveIntensity: 0.5, roughness: 0.25 }), 0, 15.1, 0);
    cyl(tw, 2.9, 2.9, 0.5, 10, roofMat, 0, 16.4, 0);
    cyl(tw, 0.1, 0.14, 3.2, 6, roofMat, 0, 18.2, 0);
    // 风向袋
    const ws = new THREE.Group(); ws.position.set(-6.3, 0, -58); root.add(ws);
    cyl(ws, 0.06, 0.08, 3.4, 6, roofMat, 0, 1.7, 0);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.3, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0xff8a3d, side: THREE.DoubleSide, roughness: 0.8 }));
    sock.position.set(-0.7, 3.15, 0); sock.rotation.z = Math.PI / 2; ws.add(sock);
    // 左侧机库
    const hangarMat = TH.colorMat(0xb9c4d4, { roughness: 0.8 });
    const hangarDark = TH.colorMat(0x55607a, { roughness: 0.8 });
    for (let k = 0; k < 6; k++) {
      const z = -92 - k * 78;
      noShadow(box(root, 8, 7, 26, hangarMat, -27.5, 3.5, z));
      noShadow(box(root, 8.6, 0.7, 27, roofMat, -27.5, 7.3, z));
      const door = new THREE.Mesh(new THREE.PlaneGeometry(17, 5.0), hangarDark);
      door.position.set(-23.45, 2.6, z); door.rotation.y = Math.PI / 2; root.add(door);
    }
  }

  function buildMallWorld(root) {
    // 两侧亮面地砖
    [1, -1].forEach((s) => {
      noShadow(box(root, 3.4, 0.16, ROAD_LEN, new THREE.MeshStandardMaterial({ map: TH.getTex('checker', 1, 120), color: 0xffd6e6, roughness: 0.5 }), s * 5.6, 0.08, -270));
    });
    // 店铺列表：[招牌文字, 招牌底色, 文字色]
    const shops = [
      ['潮流服饰', '#ff6f91', '#fff4f8'], ['甜品站', '#ffb347', '#fff8e8'], ['玩具城', '#3f8cff', '#fff6e0'], ['咖啡屋', '#8a5a3a', '#ffe9c7'],
      ['运动装备', '#2fbfa8', '#f0fffb'], ['书店', '#8d5bd6', '#f6f0ff'], ['美妆店', '#ff5fa2', '#fff4f8'], ['数码港', '#2f6f9e', '#eaf7ff'],
      ['电影院', '#d94f4f', '#fff1e0'], ['宠物店', '#e9a52c', '#fff9e6'], ['面包房', '#c98a4b', '#fff4dc'], ['礼品屋', '#e060d8', '#fff0fb'],
    ];
    const glowCols = [0xffe08a, 0xffb7d9, 0x9fe8ff, 0xc9b3ff, 0xffc79a, 0xa8ffd8];
    const wallCols = [0xf6e7ef, 0xe9e2f3, 0xf3ead9, 0xe0eef3];
    const darkMat = TH.colorMat(0x2a1d2e, { roughness: 0.7 });
    const pillarMat = TH.colorMat(0xf7f1ff, { roughness: 0.5 });
    const colBaseMat = TH.colorMat(0xff6f91, { roughness: 0.6 });
    const colCapMat = TH.colorMat(0xffd45c, { roughness: 0.6 });
    for (let k = 0; k < 20; k++) {
      const z = 10 - k * 27, len = 24.4;
      [1, -1].forEach((s) => {
        const idx = k + (s > 0 ? 3 : 0);
        const info = shops[idx % shops.length];
        const faceX = s * 7.55;
        noShadow(box(root, 6.6, 7.6, len, TH.colorMat(wallCols[idx % 4], { roughness: 0.85 }), s * 10.9, 3.8, z - len / 2));
        noShadow(box(root, 7.0, 0.5, len + 0.6, TH.colorMat(new THREE.Color(info[1]).multiplyScalar(0.72).getHex(), { roughness: 0.8 }), s * 10.9, 7.85, z - len / 2));
        // 发光橱窗
        const glow = glowCols[idx % glowCols.length];
        const win = new THREE.Mesh(new THREE.PlaneGeometry(len - 8.6, 3.0), new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 0.55, roughness: 0.25 }));
        win.position.set(faceX, 2.1, z - len / 2); win.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; root.add(win);
        // 橱窗里的模特剪影
        for (let m = 0; m < 3; m++) {
          const col = [0x2a1d2e, 0xffffff, new THREE.Color(info[1]).getHex()][m % 3];
          const zz = z - len / 2 - 4.2 + m * 3.6;
          noShadow(box(root, 0.14, 1.5, 0.7, TH.colorMat(col), s * 7.42, 1.35, zz));
          noShadow(box(root, 0.18, 0.5, 0.5, TH.colorMat(col), s * 7.42, 2.35, zz));
        }
        // 招牌
        noShadow(box(root, 0.2, 1.5, 11.5, darkMat, s * 7.44, 4.55, z - len / 2));
        const sign = signMesh(info[0], info[1], info[2], 11.0, 1.3, 40);
        sign.position.set(s * 7.32, 4.55, z - len / 2); sign.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; root.add(sign);
        // 门口与遮阳棚
        noShadow(box(root, 0.12, 2.4, 1.9, darkMat, s * 7.5, 1.3, z - 2.6));
        const awn = box(root, 0.9, 0.14, 4.2, TH.colorMat(new THREE.Color(info[1]).getHex(), { roughness: 0.8 }), s * 7.15, 3.85, z - 2.6);
        awn.rotation.z = s * 0.22; awn.castShadow = false;
      });
      // 走廊立柱
      const pz = z - 13.5;
      [1, -1].forEach((s) => {
        noShadow(box(root, 0.7, 6.8, 0.7, pillarMat, s * 6.3, 3.4, pz));
        noShadow(box(root, 0.86, 0.3, 0.86, colBaseMat, s * 6.3, 0.15, pz));
        noShadow(box(root, 0.86, 0.2, 0.86, colCapMat, s * 6.3, 6.7, pz));
      });
      // 横跨长廊的灯串
      if (k % 2 === 0) {
        const zz = z - 6;
        const cols = [0xffe08a, 0xffb7d9, 0x9fe8ff, 0xffffff];
        for (let i = 0; i < 11; i++) {
          const t = i / 10, lx = -6.0 + 12.0 * t, ly = 5.9 - Math.sin(t * Math.PI) * 0.7;
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), new THREE.MeshBasicMaterial({ color: cols[(i + k) % 4] }));
          bulb.position.set(lx, ly, zz); root.add(bulb);
        }
        noShadow(box(root, 12.2, 0.05, 0.05, darkMat, 0, 5.65, zz));
      }
    }
    // 长廊装饰：大购物袋雕塑
    const deco = (x, z, col) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
      noShadow(box(g, 2.0, 2.2, 0.9, TH.colorMat(col, { roughness: 0.6 }), 0, 1.5, 0));
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 6, 14, Math.PI), TH.colorMat(0xfff4dc));
      h.position.set(0, 2.6, 0); g.add(h);
      noShadow(box(g, 2.4, 0.3, 1.3, TH.colorMat(0xf2d8e6), 0, 0.25, 0));
    };
    deco(-5.7, -44, 0xff6f91); deco(5.7, -124, 0x3f8cff); deco(-5.7, -210, 0xffb347); deco(5.7, -300, 0x8d5bd6);
  }

  function buildFinish(root, th) {
    const fg = new THREE.Group(); fg.position.set(0, 0, -GOAL); root.add(fg);
    const pillarMat = th.id === 'airport' ? new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.5, metalness: 0.15 })
      : th.id === 'mall' ? new THREE.MeshStandardMaterial({ color: 0xfff1f6, roughness: 0.6 })
        : TH.mat('brickCream', 1, 2);
    [-4.15, 4.15].forEach((x) => {
      box(fg, 0.55, 5.0, 0.55, pillarMat, x, 2.5, 0);
      box(fg, 0.78, 0.32, 0.78, TH.colorMat(th.accent2), x, 5.12, 0);
      box(fg, 0.8, 0.26, 0.8, TH.colorMat(0x2a1d2e), x, 0.13, 0);
    });
    box(fg, 9.2, 1.8, 0.4, TH.colorMat(0x2a1d2e), 0, 4.75, 0);
    const signMat = new THREE.MeshBasicMaterial({ map: finishTexture(th) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.84), signMat);
    sign.position.set(0, 4.75, 0.22); fg.add(sign);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.84), signMat);
    back.position.set(0, 4.75, -0.22); back.rotation.y = Math.PI; fg.add(back);
    // 终点后方建筑
    const wallMat = th.id === 'mall' || th.id === 'airport' ? new THREE.MeshStandardMaterial({ color: 0xffe4ef, roughness: 0.8 }) : TH.mat('brickCream', 4, 1.5);
    box(fg, 10, 3.4, 2.4, wallMat, 0, 1.7, -4.6);
    box(fg, 11, 0.55, 3.4, TH.colorMat(th.accent), 0, 3.62, -4.6);
    box(fg, 2.4, 2.6, 0.2, TH.colorMat(th.id === 'mall' || th.id === 'airport' ? 0x3a4a6a : 0x7a4a2b), 0, 1.3, -3.35);
    // 终点两侧彩旗
    [-3.1, 3.1].forEach((x) => {
      const fl = box(fg, 0.5, 1.2, 0.08, TH.colorMat(th.accent2), x, 5.9, 0.2); fl.rotation.z = 0.2;
    });
  }

  function buildStartBlock(root, th) {
    const g = new THREE.Group(); g.position.set(0, 0, 14.4); root.add(g);
    const wallMat = th.id === 'mall' || th.id === 'airport' ? new THREE.MeshStandardMaterial({ color: 0xffe4ef, roughness: 0.8 }) : TH.mat('brickCream', 4, 1.5);
    box(g, 10, 3.4, 2.2, wallMat, 0, 1.7, 0);
    box(g, 11, 0.5, 3.0, TH.colorMat(th.accent), 0, 3.65, 0);
    box(g, 2.2, 2.5, 0.2, TH.colorMat(0x7a4a2b), 0, 1.25, -1.14);
    const plate = signMesh('起 点', '#2a1d2e', '#ffd45c', 3.4, 0.92, 48, '#ffd45c');
    plate.position.set(0, 2.78, -1.16); plate.rotation.y = Math.PI; g.add(plate);
  }

  function clearWorld(root) {
    while (root.children.length) {
      const g = root.children.pop();
      g.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
  }

  function applyTheme(id) {
    const th = THEMES[id] || THEMES.station;
    themeId = th.id; currentTheme = th;
    scene.background = new THREE.Color(th.bg);
    scene.fog = new THREE.Fog(th.fog[0], th.fog[1], th.fog[2]);
    if (hemiLight) { hemiLight.color.setHex(th.hemi[0]); hemiLight.groundColor.setHex(th.hemi[1]); hemiLight.intensity = th.hemi[2]; }
    if (dirLight) { dirLight.color.setHex(th.sun[0]); dirLight.intensity = th.sun[1]; }
    if (dome) {
      if (dome.material.map) dome.material.map.dispose();
      dome.material.map = TH.skyTexture(th.sky);
      dome.material.needsUpdate = true;
    }
    clearWorld(worldRoot);
    buildRoad(worldRoot, th);
    if (th.id === 'airport') buildAirportWorld(worldRoot);
    else if (th.id === 'mall') buildMallWorld(worldRoot);
    else buildStationWorld(worldRoot);
    buildFinish(worldRoot, th);
    buildStartBlock(worldRoot, th);
  }

  function init(r) {
    if (inited) return;
    inited = true;
    renderer = r;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffd9a8);
    scene.fog = new THREE.Fog(0xffd9a8, 26, 112);
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 700);

    dome = new THREE.Mesh(new THREE.SphereGeometry(330, 24, 14), new THREE.MeshBasicMaterial({
      map: TH.skyTexture(THEMES.station.sky), side: THREE.BackSide, fog: false, depthWrite: false,
    }));
    dome.position.set(0, 0, -200); scene.add(dome);

    hemiLight = new THREE.HemisphereLight(0xdcf0ff, 0x9a7a5a, 0.95);
    scene.add(hemiLight);
    dirLight = new THREE.DirectionalLight(0xfff0cc, 1.25);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -14; dirLight.shadow.camera.right = 14; dirLight.shadow.camera.top = 14; dirLight.shadow.camera.bottom = -14;
    dirLight.shadow.camera.near = 1; dirLight.shadow.camera.far = 60; dirLight.shadow.bias = -0.0008;
    scene.add(dirLight); scene.add(dirLight.target);

    mats = {
      crate: TH.mat('crate', 1, 1), wood: TH.colorMat(0x7a4d27), woodDark: TH.colorMat(0x5c3a1e),
      gold: TH.colorMat(0xffc94a), ink: TH.colorMat(0x2a1d2e), barrier: TH.mat('barrier', 1, 1),
      blueGlow: new THREE.MeshStandardMaterial({ color: 0x6fc3ff, emissive: 0x2f8fff, emissiveIntensity: 1.4, roughness: 0.3 }),
      white: TH.colorMat(0xfff4dc), red: TH.colorMat(0xe0473f),
      goldMetal: new THREE.MeshStandardMaterial({ color: 0xffd45c, emissive: 0x6a4300, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.3 }),
      pinkGlow: new THREE.MeshStandardMaterial({ color: 0xff9ad0, emissive: 0xff3f9a, emissiveIntensity: 1.3, roughness: 0.3 }),
    };

    worldRoot = new THREE.Group(); scene.add(worldRoot);
    applyTheme('station');

    obstacleRoot = new THREE.Group(); scene.add(obstacleRoot);
    coinRoot = new THREE.Group(); scene.add(coinRoot);

    // 金币模型（共享几何体与材质）
    coinGeoOuter = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 14);
    coinGeoInner = new THREE.CylinderGeometry(0.19, 0.19, 0.105, 12);
    coinMat = new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0x7a4c00, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.3 });
    coinMatInner = new THREE.MeshStandardMaterial({ color: 0xffe98a, emissive: 0xb98a12, emissiveIntensity: 0.65, metalness: 0.4, roughness: 0.3 });

    copPivot = new THREE.Group(); scene.add(copPivot);
    copRig = TH.buildPolice(); copPivot.add(copRig);

    // 尘土粒子
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), new THREE.MeshBasicMaterial({ color: 0xe4cba0, transparent: true, opacity: 0 }));
      m.visible = false; scene.add(m); dust.push({ m, life: 0, vx: 0, vy: 0, vz: 0 });
    }
    // 金币闪光粒子
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0 }));
      m.visible = false; scene.add(m); sparks.push({ m, life: 0, vx: 0, vy: 0, vz: 0 });
    }

    resize(window.innerWidth, window.innerHeight);
    resetView();
  }

  function resetView() {
    camera.position.set(0, 4.4, 8.4);
    camera.lookAt(0, 1.1, -7.5);
  }

  // ---------- 障碍物（按场景换外观，碰撞尺寸一致） ----------
  function buildObstacle(type) {
    const g = new THREE.Group();
    const th = themeId;
    const plateBox = (text, bg, fg, w, h, y) => {
      noShadow(box(g, w + 0.14, h + 0.1, 0.14, mats.ink, 0, y, 0));
      const tex = labelTex(text, bg, fg, 240, Math.max(56, Math.round(240 * h / w)), 44);
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); pl.position.set(0, y, 0.075); g.add(pl);
      const pb = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); pb.position.set(0, y, -0.075); pb.rotation.y = Math.PI; g.add(pb);
    };
    if (type === 'crate') {
      if (th === 'airport') {
        // 两只叠放的旅行箱
        const c1 = TH.colorMat(0x2f4f8f, { roughness: 0.6 }), c2 = TH.colorMat(0xffc94a, { roughness: 0.6 }), dk = TH.colorMat(0x232a44, { roughness: 0.7 });
        box(g, 1.46, 0.68, 0.84, c1, 0, 0.37, 0);
        box(g, 0.14, 0.7, 0.88, dk, -0.34, 0.38, 0);
        box(g, 0.14, 0.7, 0.88, dk, 0.34, 0.38, 0);
        box(g, 0.46, 0.1, 0.12, dk, 0, 0.77, 0);
        box(g, 1.12, 0.5, 0.68, c2, -0.1, 0.96, 0);
        box(g, 0.12, 0.5, 0.72, dk, -0.24, 0.96, 0);
        box(g, 0.12, 0.5, 0.72, dk, 0.04, 0.96, 0);
        box(g, 0.36, 0.09, 0.1, dk, -0.1, 1.25, 0);
        box(g, 0.34, 0.24, 0.06, mats.white, -0.36, 0.46, 0.45);
        box(g, 0.2, 0.1, 0.06, mats.red, -0.36, 0.46, 0.47);
      } else if (th === 'mall') {
        // 礼盒堆
        const gold = mats.goldMetal;
        const c1 = TH.colorMat(0xff6f91, { roughness: 0.65 }), c2 = TH.colorMat(0x3fc8ff, { roughness: 0.65 });
        box(g, 1.36, 0.86, 0.84, c1, 0, 0.45, 0);
        box(g, 1.38, 0.9, 0.2, gold, 0, 0.45, 0);
        box(g, 0.2, 0.9, 0.86, gold, 0, 0.45, 0);
        const bw1 = box(g, 0.34, 0.12, 0.34, gold, -0.22, 0.98, 0); bw1.rotation.x = 0.45;
        const bw2 = box(g, 0.34, 0.12, 0.34, gold, 0.22, 0.98, 0); bw2.rotation.x = -0.45;
        const top = box(g, 0.72, 0.44, 0.62, c2, 0.22, 1.06, 0); top.rotation.y = 0.18;
        const r1 = box(g, 0.74, 0.46, 0.14, gold, 0.22, 1.06, 0); r1.rotation.y = 0.18;
        const r2 = box(g, 0.14, 0.46, 0.64, gold, 0.22, 1.06, 0); r2.rotation.y = 0.18;
      } else {
        // 行李箱堆
        const c1 = TH.colorMat(0x2f9e8f, { roughness: 0.55 }), c2 = TH.colorMat(0xe0604a, { roughness: 0.55 }), dk = TH.colorMat(0x2a2438, { roughness: 0.7 });
        box(g, 1.42, 0.8, 0.72, c1, 0, 0.43, 0);
        box(g, 0.13, 0.82, 0.76, dk, -0.38, 0.44, 0);
        box(g, 0.13, 0.82, 0.76, dk, 0.38, 0.44, 0);
        box(g, 0.44, 0.1, 0.12, dk, 0, 0.9, 0);
        box(g, 0.3, 0.26, 0.06, mats.white, -0.42, 0.4, 0.38);
        box(g, 0.18, 0.1, 0.06, mats.red, -0.42, 0.42, 0.4);
        box(g, 0.9, 0.36, 0.58, c2, 0.16, 1.02, 0);
        box(g, 0.34, 0.08, 0.1, dk, 0.16, 1.24, 0);
      }
    } else if (type === 'barrier') {
      const postMat = th === 'station' ? TH.colorMat(0x2f5aa8, { roughness: 0.6 }) : th === 'mall' ? TH.colorMat(0xfff1f6, { roughness: 0.6 }) : mats.white;
      [-0.66, 0.66].forEach((x) => {
        box(g, 0.16, 1.5, 0.16, postMat, x, 0.78, 0);
        box(g, 0.24, 0.14, 0.86, mats.ink, x, 0.07, 0);
        const brace = box(g, 0.12, 1.1, 0.12, mats.ink, x, 0.5, -0.3); brace.rotation.x = -0.55;
      });
      box(g, 1.95, 0.46, 0.16, mats.barrier, 0, 1.86, 0);
      box(g, 1.95, 0.46, 0.16, mats.barrier, 0, 1.28, 0);
      box(g, 1.99, 0.07, 0.2, mats.ink, 0, 1.6, 0);
      box(g, 0.3, 0.26, 0.26, th === 'mall' ? mats.pinkGlow : mats.blueGlow, 0, 2.25, 0);
      box(g, 0.38, 0.08, 0.34, mats.ink, 0, 2.42, 0);
      if (th === 'station') plateBox('检票口', '#2f6f9e', '#fff8e4', 1.3, 0.42, 2.72);
      else if (th === 'airport') plateBox('安检', '#3a5a8c', '#fff8e4', 1.1, 0.42, 2.72);
      else plateBox('SALE 5折', '#ff3f7a', '#fff8e4', 1.5, 0.44, 2.72);
    } else {
      // 横幅（需滑铲通过）
      const postMat = th === 'mall' ? mats.goldMetal : mats.woodDark;
      [-1.08, 1.08].forEach((x) => { cyl(g, 0.075, 0.075, 2.86, 7, postMat, x, 1.43, 0); });
      box(g, 2.36, 0.13, 0.13, postMat, 0, 2.84, 0);
      let clothMat, text, tbg, tfg;
      if (th === 'airport') { clothMat = new THREE.MeshStandardMaterial({ map: TH.getTex(TH.textures.awning('#3f8cff', '#f4fbff'), 3, 1), roughness: 0.95, side: THREE.DoubleSide }); text = '登机口'; tbg = '#2f6f9e'; tfg = '#fff8e4'; }
      else if (th === 'mall') { clothMat = new THREE.MeshStandardMaterial({ map: TH.getTex(TH.textures.awning('#ff5f7e', '#ffe9a8'), 3, 1), roughness: 0.95, side: THREE.DoubleSide }); text = '大减价'; tbg = '#ffd45c'; tfg = '#c2233f'; }
      else { clothMat = new THREE.MeshStandardMaterial({ map: TH.getTex(TH.textures.awning('#ff6f61', '#fff1d0'), 3, 1), roughness: 0.95, side: THREE.DoubleSide }); text = '站台'; tbg = '#2f6f9e'; tfg = '#fff8e4'; }
      box(g, 1.94, 0.96, 0.1, clothMat, 0, 2.02, 0);
      box(g, 0.32, 0.2, 0.16, mats.gold, -0.86, 1.53, 0.02);
      box(g, 0.32, 0.2, 0.16, mats.gold, 0.86, 1.53, 0.02);
      const tpMat = new THREE.MeshBasicMaterial({ map: labelTex(text, tbg, tfg, 240, 76, 46) });
      const tp = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.36), tpMat); tp.position.set(0, 2.26, 0.056); g.add(tp);
      const tpb = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.36), tpMat); tpb.position.set(0, 2.26, -0.056); tpb.rotation.y = Math.PI; g.add(tpb);
      // 向下箭头提示
      box(g, 0.12, 0.2, 0.05, mats.ink, 0, 1.92, 0.07);
      const s1 = box(g, 0.32, 0.1, 0.05, mats.ink, -0.1, 1.85, 0.07); s1.rotation.z = 0.75;
      const s2 = box(g, 0.32, 0.1, 0.05, mats.ink, 0.1, 1.85, 0.07); s2.rotation.z = -0.75;
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  function clearObstacles() {
    while (obstacleRoot.children.length) {
      const g = obstacleRoot.children.pop();
      g.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    obsList = [];
  }

  function generateObstacles() {
    clearObstacles();
    let d = 34, row = 0;
    const types = ['crate', 'barrier', 'banner'];
    while (d < GOAL - 10) {
      const p = d / GOAL;
      let items = [];
      if (row === 0) {
        items = [{ lane: 1, type: 'crate' }];
      } else if (row === 1) {
        items = [{ lane: Math.random() < 0.5 ? 0 : 2, type: 'barrier' }];
      } else if (row === 2) {
        items = [{ lane: 1, type: 'banner' }];
      } else {
        const double = Math.random() < 0.34 + p * 0.22;
        if (!double) {
          items = [{ lane: TH.randInt(0, 2), type: types[TH.randInt(0, 2)] }];
        } else {
          const free = TH.randInt(0, 2);
          for (let l = 0; l < 3; l++) if (l !== free) items.push({ lane: l, type: types[TH.randInt(0, 2)] });
        }
      }
      items.forEach((it) => {
        const mesh = buildObstacle(it.type);
        mesh.position.set(LANES[it.lane], 0, -d);
        obstacleRoot.add(mesh);
        obsList.push({ z: -d, lane: it.lane, type: it.type, resolved: false, mesh });
      });
      d += Math.max(12.0, 15.6 - p * 3.2) + TH.rand(-0.6, 0.8);
      row++;
    }
  }

  // ---------- 金币 ----------
  function makeCoinMesh() {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(coinGeoOuter, coinMat);
    outer.rotation.x = Math.PI / 2; outer.castShadow = false;
    const inner = new THREE.Mesh(coinGeoInner, coinMatInner);
    inner.rotation.x = Math.PI / 2; inner.castShadow = false;
    g.add(outer, inner);
    return g;
  }
  function addCoin(x, z, baseY, arc) {
    const mesh = makeCoinMesh();
    mesh.position.set(x, baseY, z);
    coinRoot.add(mesh);
    coinList.push({ x, z, baseY, arc: !!arc, taken: false, mesh, ph: Math.random() * 6.28 });
  }
  function clearCoins() {
    while (coinRoot.children.length) coinRoot.children.pop();
    coinList = [];
  }
  function generateCoins() {
    clearCoins();
    coinsCollected = 0;
    // 箱子上方的弧形金币（起跳跨过箱子时顺路吃）
    obsList.forEach((o) => {
      if (o.type !== 'crate' || Math.random() > 0.62) return;
      const zs = [o.z + 4.2, o.z + 2.1, o.z, o.z - 2.1, o.z - 4.2];
      const ys = [1.05, 1.82, 2.2, 1.82, 1.05];
      for (let i = 0; i < zs.length; i++) {
        if (zs[i] < -8 && zs[i] > -(GOAL - 8)) addCoin(LANES[o.lane], zs[i], ys[i], true);
      }
    });
    // 地面金币串：放在没有被障碍挡住的车道上
    let z = 16;
    while (z < GOAL - 16) {
      const len = TH.randInt(4, 6);
      const cands = [];
      for (let l = 0; l < 3; l++) {
        let ok = true;
        for (let i = -1; i <= len && ok; i++) {
          const zz = -(z + i * 2.1);
          for (let k = 0; k < obsList.length; k++) {
            const o = obsList[k];
            if (o.lane === l && Math.abs(o.z - zz) < 3.4) { ok = false; break; }
          }
        }
        if (ok) cands.push(l);
      }
      if (cands.length) {
        const lane = TH.pick(cands);
        for (let i = 0; i < len; i++) addCoin(LANES[lane], -(z + i * 2.1), 0.98, false);
      }
      z += len * 2.1 + TH.rand(8.5, 12.5);
    }
  }
  function animateCoins() {
    for (let i = 0; i < coinList.length; i++) {
      const c = coinList[i];
      if (c.taken) continue;
      c.mesh.rotation.y = animT * 4.2 + c.ph;
      c.mesh.position.y = c.baseY + Math.sin(animT * 3.2 + c.ph) * (c.arc ? 0.05 : 0.08);
    }
  }
  function spawnSparks(x, y, z) {
    for (let i = 0; i < 8; i++) {
      const p = sparks.find((s) => s.life <= 0);
      if (!p) return;
      p.life = 0.34 + Math.random() * 0.16;
      p.vx = (Math.random() - 0.5) * 3.2; p.vy = 1.4 + Math.random() * 2.2; p.vz = (Math.random() - 0.5) * 2.0;
      p.m.position.set(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.3, z);
      p.m.scale.setScalar(0.7 + Math.random() * 0.7);
      p.m.visible = true; p.m.material.opacity = 0.95;
    }
  }
  function resetSparks() { sparks.forEach((s) => { s.life = 0; s.m.visible = false; }); }
  function updateSparks(dt) {
    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.m.visible = false; continue; }
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      p.vy -= 6.5 * dt;
      const k = TH.clamp(p.life / 0.4, 0, 1);
      p.m.material.opacity = k;
      p.m.rotation.x += dt * 9; p.m.rotation.y += dt * 7;
      p.m.scale.setScalar(0.4 + k * 0.6);
    }
  }
  function collectCoin(c) {
    c.taken = true; c.mesh.visible = false;
    coinsCollected++;
    Sfx.coin();
    spawnSparks(c.x, c.baseY, c.z);
  }
  function checkCoins() {
    for (let i = 0; i < coinList.length; i++) {
      const c = coinList[i];
      if (c.taken) continue;
      if (prevZ > c.z && playerZ <= c.z) {
        if (Math.abs(playerX - c.x) < 1.12 && Math.abs((jumpY + 0.95) - c.baseY) < 0.74) collectCoin(c);
      }
    }
  }

  function resetDust() {
    dust.forEach((p) => { p.life = 0; p.m.visible = false; });
  }

  function start(cfg, thId) {
    if (!inited) return;
    applyTheme(thId);
    if (thiefPivot) scene.remove(thiefPivot);
    thiefPivot = new THREE.Group(); scene.add(thiefPivot);
    thiefRig = TH.buildThief(cfg); thiefPivot.add(thiefRig);
    thiefPivot.rotation.y = Math.PI;

    state = 'countdown'; active = true;
    playerZ = 0; prevZ = 0; laneIndex = 1; playerX = 0; camX = 0;
    jumpY = 0; vy = 0; sliding = 0; slideCooldown = 0;
    distance = 0; runTime = 0; hits = 0; countdown = 1.85; goFlash = 0; lastCountNum = 3;
    speed = 0; gap = 3.6; gapTarget = 4.7; copX = 0.2; shake = 0; slowTimer = 0;
    caughtTimer = 0; wonTimer = 0; animT = 0; hitFlash = 0; dustTimer = 0;
    generateObstacles();
    generateCoins();
    resetDust(); resetSparks();

    thiefPivot.position.set(0, 0, 0);
    copPivot.position.set(0.2, 0, 4.6);
    copRig.scale.set(1, 1, 1); copRig.position.set(0, 0, 0);
    thiefRig.scale.set(1, 1, 1);
    const bob = TH.animateRig(thiefRig, 'idle', 0, 1); thiefRig.position.y = bob;
    const cb = TH.animateRig(copRig, 'idle', 0, 1); copRig.position.y = cb;
    updateCamera(0);
  }

  function stop() { active = false; state = 'idle'; }

  function onKeyDown(code) {
    if (!active || state !== 'running') return false;
    if (code === 'KeyA' || code === 'ArrowLeft') {
      if (laneIndex > 0) { laneIndex--; Sfx.tick(); }
      return true;
    }
    if (code === 'KeyD' || code === 'ArrowRight') {
      if (laneIndex < 2) { laneIndex++; Sfx.tick(); }
      return true;
    }
    if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') {
      if (jumpY <= 0.001 && sliding <= 0) { vy = JUMP_V; jumpY = 0.001; slideCooldown = 0.1; Sfx.jump(); }
      return true;
    }
    if (code === 'KeyS' || code === 'ArrowDown') {
      if (sliding <= 0 && jumpY <= 0.001) { sliding = 0.62; Sfx.slide(); }
      return true;
    }
    return false;
  }

  function spawnDust(x, y, z, count, spread) {
    for (let i = 0; i < count; i++) {
      const p = dust.find((d) => d.life <= 0);
      if (!p) return;
      p.life = 0.5 + Math.random() * 0.25;
      p.vx = (Math.random() - 0.5) * spread; p.vy = 0.5 + Math.random() * 0.9; p.vz = 1.5 + Math.random() * 1.8;
      p.m.position.set(x + (Math.random() - 0.5) * 0.5, y + Math.random() * 0.2, z + 0.3);
      p.m.scale.setScalar(0.7 + Math.random() * 0.7);
      p.m.visible = true; p.m.material.opacity = 0.7;
    }
  }

  function triggerHit(type) {
    hits++;
    slowTimer = 0.55;
    shake = 0.75;
    hitFlash = 0.6;
    Sfx.hit();
    if (hits >= 2) {
      state = 'caught'; caughtTimer = 0;
      Sfx.whistle();
      jumpY = 0; vy = 0; sliding = 0;
      if (Parkour.onHit) Parkour.onHit(hits, type);
      return;
    }
    gapTarget = 2.45;
    Sfx.whistle();
    // 警察逼近时再补一点尘土
    spawnDust(playerX, 0.1, playerZ + 0.6, 8, 2.2);
    if (Parkour.onHit) Parkour.onHit(hits, type);
  }

  function triggerWin() {
    state = 'won'; wonTimer = 0;
    Sfx.win();
  }

  function updateCamera(dt) {
    const targetCamX = playerX * 0.42;
    camX = dt ? TH.damp(camX, targetCamX, 5.5, dt) : targetCamX;
    const sh = shake > 0 ? shake * 0.32 : 0;
    const sx = sh ? (Math.random() - 0.5) * sh : 0, sy = sh ? (Math.random() - 0.5) * sh : 0;
    camera.position.set(camX + sx, 4.45 + jumpY * 0.16 + sy, playerZ + 8.5);
    camera.lookAt(playerX * 0.5, 1.15, playerZ - 7.6);
  }

  function update(dt) {
    if (!inited || !active) return;
    animT += dt;
    hitFlash = Math.max(0, hitFlash - dt);
    shake = Math.max(0, shake - dt * 2.6);
    slowTimer = Math.max(0, slowTimer - dt);
    animateCoins();
    updateSparks(dt);

    if (state === 'countdown') {
      countdown -= dt;
      const num = Math.max(1, Math.ceil(countdown / 0.62));
      if (num !== lastCountNum) { lastCountNum = num; Sfx.tick(); }
      // 待机动画
      const b1 = TH.animateRig(thiefRig, 'idle', animT, 1); thiefRig.position.y = b1;
      const b2 = TH.animateRig(copRig, 'idle', animT + 1, 1); copRig.position.y = b2;
      gap = 4.7; copX = 0.25;
      thiefPivot.position.set(0, 0, 0); thiefPivot.rotation.y = Math.PI;
      copPivot.position.set(copX, 0, 4.7); copPivot.rotation.y = Math.PI;
      updateCamera(dt);
      updateDirectionalLight();
      if (countdown <= 0) {
        state = 'running'; goFlash = 0.85; Sfx.ok();
      }
      return;
    }

    if (state === 'caught') {
      caughtTimer += dt;
      speed = TH.damp(speed, 0, 8, dt);
      // 警察扑上来
      gap = TH.damp(gap, 1.05, 7, dt);
      copX = TH.damp(copX, playerX, 8, dt);
      copPivot.position.set(copX, 0, playerZ + gap);
      copPivot.rotation.y = Math.PI;
      const cb = TH.animateRig(copRig, 'caught', animT, 1); copRig.position.y = cb;
      // 小偷被按住
      thiefRig.scale.set(1, 1, 1); thiefRig.position.y = 0;
      thiefPivot.position.set(playerX, 0, playerZ);
      TH.animateRig(thiefRig, 'caught', animT, 1);
      updateDust(dt);
      updateCamera(dt);
      updateDirectionalLight();
      if (caughtTimer > 0.95) {
        active = false; state = 'idle';
        Sfx.fail();
        if (Parkour.onFail) Parkour.onFail({
          reason: '被警察抓住了！', hits, distance: Math.round(distance), time: runTime,
          coins: coinsCollected, theme: themeId, themeName: currentTheme.name,
        });
      }
      return;
    }

    if (state === 'won') {
      wonTimer += dt;
      speed = TH.damp(speed, 0, 5, dt);
      distance = Math.min(GOAL, -playerZ);
      // 滑行到终点
      const move = speed * dt;
      playerZ -= move;
      if (-playerZ > GOAL) playerZ = -GOAL;
      distance = -playerZ;
      prevZ = playerZ;
      sliding = Math.max(0, sliding - dt);
      if (jumpY > 0) { vy -= GRAVITY * dt; jumpY += vy * dt; if (jumpY <= 0) { jumpY = 0; vy = 0; } }
      thiefPivot.position.set(playerX, jumpY, playerZ);
      thiefRig.scale.set(1, 1, 1);
      const tb = TH.animateRig(thiefRig, wonTimer > 0.2 ? 'cheer' : 'run', animT, 0.6); thiefRig.position.y = tb;
      gap = TH.damp(gap, 4.2, 3, dt);
      copPivot.position.set(copX, 0, playerZ + gap); copPivot.rotation.y = Math.PI;
      const cb = TH.animateRig(copRig, 'idle', animT, 1); copRig.position.y = cb;
      updateDust(dt); updateCamera(dt); updateDirectionalLight();
      if (wonTimer > 0.8) {
        active = false; state = 'idle';
        if (Parkour.onWin) Parkour.onWin({
          hits, time: runTime, distance: GOAL,
          coins: coinsCollected, theme: themeId, themeName: currentTheme.name,
        });
      }
      return;
    }

    // ---- running ----
    goFlash = Math.max(0, goFlash - dt);
    runTime += dt;
    const progress = TH.clamp(distance / GOAL, 0, 1);
    const baseSpeed = 12.6 + progress * 4.6;
    const targetSpeed = baseSpeed * (slowTimer > 0 ? 0.72 : 1);
    speed = TH.damp(speed, targetSpeed, 5, dt);

    prevZ = playerZ;
    playerZ -= speed * dt;
    distance = Math.min(GOAL, -playerZ);

    // 横向换道
    const tx = LANES[laneIndex];
    playerX = TH.damp(playerX, tx, 16, dt);
    if (Math.abs(playerX - tx) < 0.015) playerX = tx;

    // 跳跃 / 滑铲
    slideCooldown = Math.max(0, slideCooldown - dt);
    if (jumpY > 0 || vy > 0) {
      vy -= GRAVITY * dt;
      jumpY += vy * dt;
      if (jumpY <= 0) {
        jumpY = 0;
        if (vy < -1) Sfx.land();
        vy = 0;
      }
    }
    if (sliding > 0) {
      sliding -= dt;
      if (sliding <= 0) { sliding = 0; slideCooldown = 0.12; }
    }

    // 金币拾取
    checkCoins();

    // 障碍判定（只在跨越障碍前缘时结算一次）
    for (let i = 0; i < obsList.length; i++) {
      const o = obsList[i];
      if (o.resolved) continue;
      const edge = o.z + 0.58;
      if (prevZ > edge && playerZ <= edge) {
        o.resolved = true;
        const sameLane = Math.abs(playerX - LANES[o.lane]) < HIT_DX;
        if (!sameLane) continue;
        let safe = false;
        if (o.type === 'crate') safe = jumpY > 0.82;
        else if (o.type === 'banner') safe = sliding > 0 && jumpY < 0.3;
        // barrier 必须换道
        if (!safe) {
          // 障碍被撞歪
          o.mesh.rotation.z = (playerX < LANES[o.lane] ? -1 : 1) * 0.28;
          o.mesh.position.x += (playerX < LANES[o.lane] ? 1 : -1) * 0.12;
          triggerHit(o.type);
          if (state !== 'running') break;
        }
      }
    }

    // 角色姿态
    thiefPivot.position.set(playerX, jumpY, playerZ);
    thiefPivot.rotation.y = Math.PI;
    if (sliding > 0) {
      thiefRig.scale.set(1.04, 0.56, 1.05);
      const s = Math.sin(animT * 12) * 0.25;
      const u = thiefRig.userData;
      u.legL.rotation.x = 0.4 + s; u.legR.rotation.x = -0.2 - s;
      u.armL.rotation.x = 0.8; u.armR.rotation.x = 0.8; u.armL.rotation.z = -0.2; u.armR.rotation.z = 0.2;
      u.upper.rotation.x = 0.55; u.head.rotation.x = -0.35;
      thiefRig.position.y = 0.02;
    } else {
      thiefRig.scale.set(1, 1, 1);
      const bob = TH.animateRig(thiefRig, 'run', animT, 1);
      if (jumpY > 0.05) {
        // 跳跃姿态：收腿
        const u = thiefRig.userData;
        u.legL.rotation.x = -0.75; u.legR.rotation.x = 0.55;
        u.armL.rotation.x = -1.2; u.armR.rotation.x = -0.9;
      }
      thiefRig.position.y = bob;
    }

    // 警察追击
    gap = TH.damp(gap, gapTarget, hits > 0 ? 4.6 : 2.4, dt);
    const copTargetX = TH.clamp(playerX + (hits > 0 ? 0.55 : 0.12), -2.6, 2.6);
    copX = TH.damp(copX, copTargetX, 4.2, dt);
    copPivot.position.set(copX, 0, playerZ + gap);
    copPivot.rotation.y = Math.PI + (hits > 0 ? 0.08 : 0);
    const cb = TH.animateRig(copRig, 'run', animT * (hits > 0 ? 1.08 : 1), 1);
    copRig.position.y = cb;
    copRig.rotation.z = hits > 0 ? Math.sin(animT * 5) * 0.03 : 0;

    // 尘土
    dustTimer -= dt;
    if (dustTimer <= 0) {
      dustTimer = 0.065;
      spawnDust(playerX - Math.sign(playerX || 1) * 0.05, 0.08, playerZ + 0.45, 1, 1.4);
      spawnDust(copX, 0.08, playerZ + gap + 0.5, 1, 1.8);
    }
    updateDust(dt);
    updateCamera(dt);
    updateDirectionalLight();

    // 到达终点
    if (distance >= GOAL) {
      triggerWin();
    }
  }

  function updateDirectionalLight() {
    if (!dirLight) return;
    dirLight.position.set(playerX * 0.3 + 9, 22, playerZ + 12);
    dirLight.target.position.set(playerX * 0.3, 0, playerZ - 8);
  }

  function updateDust(dt) {
    for (let i = 0; i < dust.length; i++) {
      const p = dust[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.m.visible = false; continue; }
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      p.vy -= 2.2 * dt;
      const k = TH.clamp(p.life / 0.6, 0, 1);
      p.m.material.opacity = k * 0.65;
      p.m.scale.setScalar(0.35 + (1 - k) * 0.9);
    }
  }

  function resize(w, h) {
    if (!camera) return;
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  function getHud() {
    return {
      dist: state === 'won' ? GOAL : Math.max(0, Math.min(GOAL, distance)),
      goal: GOAL, hits, speed: state === 'running' ? speed : 0, state, time: runTime,
      countdown: Math.max(0, countdown), goFlash, hitFlash, hitsMax: 2,
      countNum: state === 'countdown' ? Math.max(1, Math.ceil(countdown / 0.62)) : 0,
      coins: coinsCollected, theme: themeId, themeName: currentTheme.name, themeLabel: currentTheme.label,
    };
  }

  const Parkour = {
    init, start, stop, update, render: () => { if (inited) renderer.render(scene, camera); }, resize, onKeyDown, getHud,
    onWin: null, onFail: null, onHit: null,
    themes: THEMES,
    get active() { return active; },
    get state() { return state; },
    get themeId() { return themeId; },
    debug: {
      startAt(dist, lane) {
        if (state === 'idle') return;
        countdown = 0; state = 'running';
        const d = TH.clamp(dist || 0, 0, GOAL - 1);
        playerZ = -d; prevZ = playerZ; distance = d;
        if (lane !== undefined) { laneIndex = TH.clamp(lane, 0, 2); playerX = LANES[laneIndex]; camX = playerX * 0.42; }
        obsList.forEach((o) => { if (o.z > playerZ + 1.5) o.resolved = true; });
        gap = 4.7; gapTarget = 4.7; copX = playerX + 0.12; speed = 13;
      },
      teleport(d, lane) {
        playerZ = -d; prevZ = playerZ; distance = d;
        if (lane !== undefined) { laneIndex = lane; playerX = LANES[lane]; camX = playerX * 0.42; }
      },
      addHit() { if (state === 'running') triggerHit('debug'); },
      skip(dt) {
        let t = 0; const step = 1 / 60;
        while (t < dt && active) { update(step); t += step; }
      },
      obstacles() { return obsList.map((o) => ({ z: o.z, lane: o.lane, type: o.type, resolved: o.resolved })); },
      coins() { return coinList.filter((c) => !c.taken).map((c) => ({ x: c.x, y: c.baseY, z: c.z, arc: c.arc })); },
      coinCount() { return coinsCollected; },
      theme() { return { id: themeId, name: currentTheme.name, label: currentTheme.label }; },
      autoWin() { if (state === 'running' || state === 'countdown') { state = 'won'; wonTimer = 0; countdown = 0; playerZ = -GOAL; playerX = LANES[laneIndex]; } },
      state() { return { state, active, playerZ, playerX, laneIndex, jumpY, vy, sliding, hits, distance, gap, gapTarget, speed, countdown, runTime, coins: coinsCollected, theme: themeId }; },
      laneX: LANES.slice(),
      goal: GOAL,
    },
  };
  TH.Parkour = Parkour;
})();
