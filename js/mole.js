'use strict';
// ② 反应训练屋：3D 打地鼠（九宫格地洞，戴警帽的是诱饵）
(function () {
  const TH = window.TH;
  const TIME_LIMIT = 25, TARGET = 12;
  const HOLE_X = [-2.1, 0, 2.1], HOLE_Z = [-1.7, 0, 1.7];
  const BOARD_Y = 1.24;
  const HIDDEN_Y = BOARD_Y - 1.62, UP_Y = BOARD_Y - 0.3;
  const COP_PENALTY = 2;

  let renderer, scene, camera, inited = false;
  let holes = [], raycaster, tablePlane, mallet, malletT = 0, malletX = 0, malletZ = 0;
  let state = 'idle', active = false;
  let score = 0, timeLeft = TIME_LIMIT, elapsed = 0, spawnTimer = 0, wrongHits = 0, copPenaltyCount = 0;
  let target = TARGET, challenge = false;
  let animT = 0, hitFlash = 0, lastTickSec = 99;
  let mats = {};

  function box(parent, w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function cyl(parent, rt, rb, h, seg, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function sphere(parent, r, mat, x, y, z, ws, hs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws || 10, hs || 8), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }

  function signTexture() {
    const cv = document.createElement('canvas'); cv.width = 900; cv.height = 180;
    const draw = function (c) {
      c.fillStyle = '#1e1838'; c.fillRect(0, 0, 900, 180);
      c.fillStyle = '#ff8a3d'; c.fillRect(10, 10, 880, 160);
      c.fillStyle = '#2a1d2e'; c.fillRect(22, 22, 856, 136);
      c.fillStyle = '#ffd45c'; c.fillRect(22, 22, 856, 8); c.fillRect(22, 150, 856, 8);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#fff4dc'; c.font = '900 76px "PingFang SC", "Hiragino Sans GB", sans-serif';
      c.fillText('反 应 训 练 屋', 362, 82);
      c.fillStyle = '#2a1d2e'; c.fillText('反 应 训 练 屋', 358, 78);
      c.fillStyle = '#fff4dc'; c.fillText('反 应 训 练 屋', 358, 78);
      c.fillStyle = '#ffd45c'; c.font = '900 58px "Arial Black", sans-serif';
      c.fillText('×12', 752, 82);
      c.font = '800 22px "PingFang SC", sans-serif'; c.fillStyle = '#ffb37a';
      c.fillText('25 秒 · 敲中 12 只 · 别打警帽鼠', 358, 136);
    };
    draw(cv.getContext('2d'));
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter;
    if (TH.i18n && TH.i18n.onCanvasRedraw) TH.i18n.onCanvasRedraw(function () { draw(cv.getContext('2d')); t.needsUpdate = true; });
    return t;
  }

  function boardTexture() {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 210;
    const c = cv.getContext('2d');
    c.fillStyle = '#c98a52'; c.fillRect(0, 0, 256, 210);
    for (let y = 0; y < 210; y += 30) {
      c.fillStyle = y % 60 ? '#c2834c' : '#d29259'; c.fillRect(0, y, 256, 28);
      c.fillStyle = '#a26a3b'; c.fillRect(0, y + 28, 256, 2);
    }
    // 彩绘靶环
    c.strokeStyle = 'rgba(255,212,92,.55)'; c.lineWidth = 5;
    c.strokeRect(10, 10, 236, 190);
    c.strokeStyle = 'rgba(42,29,46,.28)'; c.lineWidth = 2;
    c.strokeRect(20, 20, 216, 170);
    // 角落星星
    c.fillStyle = '#ffe08a';
    [[26, 26], [230, 26], [26, 184], [230, 184]].forEach((p) => { c.fillRect(p[0] - 4, p[1] - 4, 8, 8); });
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
    return t;
  }

  function numberTexture(n) {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 64, 64);
    c.fillStyle = '#2a1d2e'; c.beginPath(); c.arc(32, 32, 27, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd45c'; c.beginPath(); c.arc(32, 32, 21, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a1d2e'; c.font = '900 34px "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), 32, 34);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; return t;
  }

  function buildMole(cop) {
    const g = new THREE.Group();
    const fur = TH.colorMat(cop ? 0x7c6f8f : 0xa9754a, { roughness: 0.9 });
    const furDark = TH.colorMat(cop ? 0x5d5272 : 0x855a36, { roughness: 0.9 });
    const belly = TH.colorMat(cop ? 0xd9d2e6 : 0xf0cfa4, { roughness: 0.9 });
    const pink = TH.colorMat(cop ? 0xa88fb8 : 0xe58a80, { roughness: 0.8 });
    const ink = TH.colorMat(0x1d1830);
    const white = TH.colorMat(0xfff7e8);
    // 身体
    const body = sphere(g, 0.46, fur, 0, 0.42, 0, 10, 8); body.scale.set(1, 1.18, 0.92);
    const b2 = sphere(g, 0.32, belly, 0, 0.42, 0.27, 8, 6); b2.scale.set(1, 1.15, 0.55);
    // 手臂
    const armL = sphere(g, 0.15, furDark, -0.45, 0.55, 0.08, 7, 5); armL.scale.set(0.8, 1.2, 0.8);
    const armR = sphere(g, 0.15, furDark, 0.45, 0.55, 0.08, 7, 5); armR.scale.set(0.8, 1.2, 0.8);
    // 头
    const head = sphere(g, 0.4, fur, 0, 0.93, 0.02, 10, 8); head.scale.set(1.05, 0.95, 0.98);
    // 耳朵
    [-1, 1].forEach((s) => {
      sphere(g, 0.15, furDark, s * 0.34, 1.17, 0, 7, 6);
      sphere(g, 0.085, pink, s * 0.35, 1.17, 0.07, 6, 5);
    });
    // 鼻口
    const snout = sphere(g, 0.25, belly, 0, 0.82, 0.3, 8, 6); snout.scale.set(1.25, 0.8, 0.85);
    sphere(g, 0.1, pink, 0, 0.9, 0.52, 7, 6);
    box(g, 0.09, 0.13, 0.05, white, -0.065, 0.72, 0.5);
    box(g, 0.09, 0.13, 0.05, white, 0.065, 0.72, 0.5);
    // 眼睛
    [-1, 1].forEach((s) => {
      const ew = sphere(g, 0.095, white, s * 0.16, 1.03, 0.32, 7, 6); ew.scale.set(0.9, 1.05, 0.5);
      const ep = sphere(g, 0.052, ink, s * 0.155, 1.03, 0.375, 6, 5); ep.scale.set(1, 1, 0.55);
      const brow = box(g, 0.18, 0.05, 0.05, ink, s * 0.16, 1.15, 0.335);
      brow.rotation.z = s * (cop ? -0.5 : -0.18);
    });
    if (cop) {
      // 警帽
      const blue = TH.colorMat(0x315fae), navy = TH.colorMat(0x1f3f7d), gold = TH.colorMat(0xffd45c, { metalness: 0.3, roughness: 0.45 });
      cyl(g, 0.36, 0.33, 0.13, 10, navy, 0, 1.25, 0.01);
      cyl(g, 0.4, 0.35, 0.24, 10, blue, 0, 1.4, 0);
      const brim = box(g, 0.62, 0.07, 0.34, navy, 0, 1.23, 0.36); brim.rotation.x = 0.12;
      box(g, 0.15, 0.16, 0.06, gold, 0, 1.31, 0.37);
      sphere(g, 0.06, gold, 0, 1.54, 0, 6, 5);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  function buildRoom() {
    // 地板、墙壁、天花板
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), TH.mat('woodFloor', 8, 8));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const back = box(scene, 14, 6.6, 0.4, TH.mat('woodWall', 8, 4), 0, 3.3, -5.2); back.castShadow = false;
    const left = box(scene, 0.4, 6.6, 12, TH.mat('brickCream', 4, 3), -6.8, 3.3, 0.4); left.castShadow = false;
    const right = box(scene, 0.4, 6.6, 12, TH.mat('brickCream', 4, 3), 6.8, 3.3, 0.4); right.castShadow = false;
    const ceil = box(scene, 14.4, 0.4, 12.6, TH.mat('woodFloor', 7, 6), 0, 6.6, 0.2); ceil.castShadow = false;
    // 后墙木梁
    [-6.4, 6.4].forEach((x) => box(scene, 0.42, 6.4, 0.5, TH.mat('woodWall', 1, 3), x, 3.2, -4.98));
    box(scene, 13.2, 0.38, 0.5, TH.mat('woodWall', 8, 1), 0, 6.15, -4.98);
    // 招牌
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.44), new THREE.MeshBasicMaterial({ map: signTexture() }));
    sign.position.set(0, 4.95, -4.93); scene.add(sign);
    box(scene, 7.5, 1.7, 0.14, TH.colorMat(0x1e1838), 0, 4.95, -5.03);
    // 招牌两侧小灯
    [-3.85, 3.85].forEach((x) => {
      box(scene, 0.26, 0.26, 0.26, new THREE.MeshStandardMaterial({ color: 0xffd45c, emissive: 0xffa020, emissiveIntensity: 1.2 }), x, 4.95, -4.82);
    });
    // 后墙两侧架子与罐子
    [-4.7, 4.7].forEach((sx) => {
      box(scene, 2.6, 0.18, 0.55, TH.mat('crate', 2, 1), sx, 3.25, -4.78);
      box(scene, 2.6, 0.18, 0.55, TH.mat('crate', 2, 1), sx, 2.35, -4.78);
      const jars = [[-0.8, 0x3f8cff], [-0.1, 0xffc94a], [0.62, 0x2fbfa8]];
      jars.forEach((j, i) => {
        cyl(scene, 0.22, 0.24, 0.58, 8, TH.colorMat(j[1], { roughness: 0.6 }), sx + j[0], 3.63, -4.72);
        cyl(scene, 0.24, 0.24, 0.09, 8, TH.colorMat(0x2a1d2e), sx + j[0], 3.96, -4.72);
        cyl(scene, 0.3, 0.32, 0.62, 8, TH.colorMat(i === 1 ? 0xe86a5c : 0xf3e6c8, { roughness: 0.75 }), sx + j[0] * 0.85, 2.75, -4.72);
      });
    });
    // 吊灯
    [-3.2, 0, 3.2].forEach((x) => {
      cyl(scene, 0.035, 0.035, 1.1, 6, TH.colorMat(0x2a1d2e), x, 5.9, -1.5);
      const shade = cyl(scene, 0.28, 0.58, 0.46, 10, TH.colorMat(0x2a1d2e), x, 5.25, -1.5);
      const bulb = sphere(scene, 0.2, new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffb347, emissiveIntensity: 1.3 }), x, 5.02, -1.5, 8, 6);
      const pl = new THREE.PointLight(0xffcf8a, 0.85, 11, 2); pl.position.set(x, 4.8, -1.2); scene.add(pl);
    });
    // 左侧道具：木桶与箱子
    cyl(scene, 0.55, 0.62, 1.25, 10, TH.mat('crate', 2, 1), -5.5, 0.62, -1.2);
    cyl(scene, 0.56, 0.56, 0.12, 10, TH.colorMat(0x5c3a1e), -5.5, 0.45, -1.2);
    cyl(scene, 0.56, 0.56, 0.12, 10, TH.colorMat(0x5c3a1e), -5.5, 1.15, -1.2);
    box(scene, 1.2, 1.2, 1.2, TH.mat('crate', 1, 1), 5.4, 0.6, -1.0);
    box(scene, 0.9, 0.9, 0.9, TH.mat('crate', 1, 1), 5.45, 1.65, -1.05).rotation.y = 0.25;
    // 右侧扫把
    const broom = cyl(scene, 0.05, 0.05, 2.4, 6, TH.colorMat(0x9a6638), 6.35, 1.3, 1.4); broom.rotation.z = 0.18;
    const brush = box(scene, 0.55, 0.4, 0.2, TH.colorMat(0xe0b34a), 6.12, 0.26, 1.4); brush.rotation.z = 0.18;

    // 大木台
    box(scene, 7.3, 1.0, 5.8, TH.mat('woodWall', 5, 2), 0, 0.5, 0).castShadow = false;
    const topMat = new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.85 });
    box(scene, 7.6, 0.24, 6.1, topMat, 0, 1.12, 0);
    // 桌沿金色包边
    [-3.72, 3.72].forEach((x) => box(scene, 0.2, 0.3, 6.18, TH.colorMat(0x8a5a2c), x, 1.12, 0));
    [-2.97, 2.97].forEach((z) => box(scene, 7.62, 0.3, 0.2, TH.colorMat(0x8a5a2c), 0, 1.12, z));
    // 台面四角灯
    [[-3.5, -2.8], [3.5, -2.8], [-3.5, 2.8], [3.5, 2.8]].forEach((p, i) => {
      box(scene, 0.24, 0.36, 0.24, TH.colorMat(0x2a1d2e), p[0], 1.4, p[1]);
      box(scene, 0.16, 0.2, 0.16, new THREE.MeshStandardMaterial({ color: [0xff6f91, 0xffd45c, 0x6fd8ff, 0x8ee06f][i], emissive: [0xff2f61, 0xffa020, 0x2f8fff, 0x3fa02f][i], emissiveIntensity: 1.0 }), p[0], 1.67, p[1]);
    });

    // 九宫格地洞
    holes = [];
    let idx = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x = HOLE_X[c], z = HOLE_Z[r];
        // 洞口
        const holeDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.04, 20), new THREE.MeshBasicMaterial({ color: 0x1a1220 }));
        holeDisc.position.set(x, 1.238, z); scene.add(holeDisc);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.085, 7, 22), TH.colorMat(0x6b421f, { roughness: 0.8 }));
        rim.rotation.x = Math.PI / 2; rim.position.set(x, 1.27, z); rim.castShadow = true; scene.add(rim);
        // 数字牌
        const num = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: numberTexture(idx + 1), transparent: true }));
        num.rotation.x = -Math.PI / 2; num.position.set(x - 0.72, 1.248, z + 0.62); scene.add(num);

        const g = new THREE.Group(); g.position.set(x, HIDDEN_Y, z); scene.add(g);
        const normalRig = buildMole(false); const copRig = buildMole(true);
        copRig.visible = false; g.add(normalRig, copRig);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 1.0), hitMat);
        hitbox.position.set(0, 0.74, 0.12); hitbox.visible = false; g.add(hitbox);
        const hole = {
          index: idx, x, z, group: g, normalRig, copRig, hitbox,
          state: 'down', timer: 0, isCop: false, y: HIDDEN_Y, rotZ: 0, hitTimer: 0, phase: Math.random() * 6,
        };
        hitbox.userData.holeIndex = idx;
        holes.push(hole);
        idx++;
      }
    }

    // 锤子
    mallet = new THREE.Group();
    const handle = cyl(mallet, 0.07, 0.07, 1.15, 8, TH.colorMat(0xd9a05c, { roughness: 0.8 }), 0, -0.55, 0);
    const grip = cyl(mallet, 0.085, 0.085, 0.34, 8, TH.colorMat(0x2a1d2e), 0, -0.12, 0);
    const head = box(mallet, 0.92, 0.4, 0.5, TH.colorMat(0xc94a4a, { roughness: 0.7 }), 0, -1.16, 0);
    box(mallet, 0.96, 0.12, 0.54, TH.colorMat(0xffd45c), 0, -1.16, 0);
    [-0.36, 0.36].forEach((x) => box(mallet, 0.14, 0.44, 0.54, TH.colorMat(0xf3e6c8), x, -1.16, 0));
    mallet.visible = false; scene.add(mallet);
    raycaster = new THREE.Raycaster();
    tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_Y);
  }

  function init(r) {
    if (inited) return;
    inited = true;
    renderer = r;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2036);
    scene.fog = new THREE.Fog(0x2a2036, 16, 30);
    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0, 5.05, 7.05);
    camera.lookAt(0, 1.25, -0.25);
    scene.add(new THREE.HemisphereLight(0xffe8d0, 0x4a3550, 0.85));
    const key = new THREE.DirectionalLight(0xfff0d2, 1.15);
    key.position.set(3.5, 9, 6.5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -7; key.shadow.camera.right = 7; key.shadow.camera.top = 8; key.shadow.camera.bottom = -5;
    key.shadow.camera.near = 1; key.shadow.camera.far = 25; key.shadow.bias = -0.0008;
    scene.add(key);
    const rim = new THREE.PointLight(0x7fb8ff, 0.6, 14, 2); rim.position.set(-3, 3.5, 3); scene.add(rim);
    mats = {};
    buildRoom();
    resize(window.innerWidth, window.innerHeight);
  }

  function resetHoles() {
    holes.forEach((h) => {
      h.state = 'down'; h.timer = 0; h.y = HIDDEN_Y; h.rotZ = 0; h.hitTimer = 0;
      h.group.position.y = HIDDEN_Y; h.group.rotation.set(0, 0, 0);
      h.normalRig.visible = true; h.copRig.visible = false;
      h.hitbox.visible = false;
      h.normalRig.scale.setScalar(1); h.copRig.scale.setScalar(1);
    });
    mallet.visible = false; malletT = 0;
  }

  function start(opts) {
    if (!inited) return;
    opts = opts || {};
    // 挑战模式：25 秒内敲中 20 只（产出更多、更密），用于赢取普通鱼竿
    challenge = !!opts.challenge;
    target = challenge ? Math.max(1, Math.round(opts.target || 20)) : TARGET;
    score = 0; timeLeft = TIME_LIMIT; elapsed = 0; spawnTimer = 0.4; wrongHits = 0; copPenaltyCount = 0;
    animT = 0; hitFlash = 0; lastTickSec = 99; malletT = 0;
    resetHoles();
    state = 'playing'; active = true;
  }
  function stop() { active = false; state = 'idle'; }

  function spawnMole(index, forceCop) {
    const h = index !== undefined ? holes[index] : TH.pick(holes.filter((x) => x.state === 'down'));
    if (!h || h.state !== 'down') return null;
    const p = elapsed / TIME_LIMIT;
    const copProb = elapsed > 3 ? (challenge ? 0.07 + p * 0.08 : 0.1 + p * 0.1) : 0;
    h.isCop = forceCop !== undefined ? forceCop : Math.random() < copProb;
    h.state = 'up';
    h.timer = (challenge ? TH.lerp(1.0, 0.74, p) : TH.lerp(1.15, 0.86, p)) + Math.random() * 0.12;
    h.y = HIDDEN_Y;
    h.normalRig.visible = !h.isCop; h.copRig.visible = h.isCop;
    h.hitbox.visible = true;
    return h;
  }

  function projectHole(h, y) {
    const v = new THREE.Vector3(h.x, y || 2.25, h.z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  }

  function swingMallet(h) {
    mallet.visible = true; malletT = 0.28; malletX = h.x; malletZ = h.z + 0.12;
  }

  function finishWin() {
    if (state !== 'playing') return;
    state = 'won'; active = false;
    Sfx.levelUp();
    if (Mole.onWin) Mole.onWin({ score, target, challenge, wrongHits, timeLeft: Math.max(0, timeLeft), elapsed });
  }
  function finishFail(reason) {
    if (state !== 'playing') return;
    state = 'failed'; active = false;
    Sfx.fail();
    if (Mole.onFail) Mole.onFail({ reason, score, target, challenge, wrongHits });
  }

  function tryHitHole(index) {
    if (state !== 'playing') return false;
    const h = holes[index];
    if (!h) return false;
    swingMallet(h);
    if (h.state !== 'up') {
      Sfx.shootEmpty();
      if (Mole.onResult) Mole.onResult({ type: 'miss', hole: index });
      return false;
    }
    if (h.isCop) {
      wrongHits++; copPenaltyCount++;
      timeLeft = Math.max(0, timeLeft - COP_PENALTY);
      h.state = 'hit'; h.hitTimer = 0.3; h.hitbox.visible = false;
      hitFlash = 0.45;
      Sfx.wrong();
      const pos = projectHole(h);
      if (Mole.onResult) Mole.onResult({ type: 'cop', hole: index, x: pos.x, y: pos.y, penalty: COP_PENALTY });
      if (timeLeft <= 0) finishFail('时间被诱饵鼠扣光了！');
      return false;
    }
    score++;
    h.state = 'hit'; h.hitTimer = 0.28; h.hitbox.visible = false;
    Sfx.bonk();
    const pos = projectHole(h);
    if (Mole.onResult) Mole.onResult({ type: 'good', hole: index, x: pos.x, y: pos.y, score, target });
    if (score >= target) finishWin();
    return true;
  }

  function handleClick(clientX, clientY) {
    if (!inited || state !== 'playing' || !active) return;
    const canvas = renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hitMeshes = holes.filter((h) => h.state === 'up').map((h) => h.hitbox);
    if (hitMeshes.length) {
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length) {
        const idx = hits[0].object.userData.holeIndex;
        tryHitHole(idx);
        return;
      }
    }
    // 空敲：锤子砸在台面上，不扣分
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(tablePlane, pt)) {
      const px = TH.clamp(pt.x, -3.2, 3.2), pz = TH.clamp(pt.z, -2.5, 2.5);
      swingMallet({ x: px, z: pz });
    }
    Sfx.shootEmpty();
  }

  function handleKey(code) {
    if (state !== 'playing' || !active) return false;
    let m = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (!m) return false;
    tryHitHole(Number(m[1]) - 1);
    return true;
  }

  function update(dt) {
    if (!inited || !active) return;
    animT += dt; hitFlash = Math.max(0, hitFlash - dt);
    if (state === 'playing') {
      elapsed += dt;
      timeLeft = Math.max(0, timeLeft - dt);
      const sec = Math.ceil(timeLeft);
      if (sec !== lastTickSec) {
        lastTickSec = sec;
        if (sec <= 5 && sec > 0) Sfx.tickUrgent(); else if (sec > 0) Sfx.tick();
      }
      // 生成地鼠
      spawnTimer -= dt;
      const upCount = holes.filter((h) => h.state === 'up').length;
      const maxActive = challenge ? (elapsed > 5 ? 4 : 3) : (elapsed > 12 ? 3 : 2);
      if (spawnTimer <= 0 && upCount < maxActive) {
        spawnMole();
        const p = elapsed / TIME_LIMIT;
        spawnTimer = (challenge ? TH.lerp(0.56, 0.34, p) : TH.lerp(0.74, 0.48, p)) * TH.rand(0.85, 1.18);
      }
      if (timeLeft <= 0) { finishFail('时间到了，地鼠还没敲够！'); updateHoles(dt); updateMallet(dt); return; }
    }
    updateHoles(dt);
    updateMallet(dt);
  }

  function updateHoles(dt) {
    for (let i = 0; i < holes.length; i++) {
      const h = holes[i];
      if (h.state === 'down') continue;
      if (h.state === 'up') {
        h.timer -= dt;
        h.y = TH.damp(h.y, UP_Y, 18, dt);
        h.group.position.y = h.y;
        h.group.rotation.z = Math.sin(animT * 9 + h.phase) * 0.06;
        h.normalRig.rotation.x = 0; h.copRig.rotation.x = 0;
        if (h.timer <= 0) { h.state = 'sinking'; h.hitbox.visible = false; }
      } else if (h.state === 'sinking') {
        h.y = TH.damp(h.y, HIDDEN_Y, 7, dt);
        h.group.position.y = h.y;
        h.group.rotation.z *= 0.8;
        if (h.y < HIDDEN_Y + 0.25) { h.state = 'down'; h.y = HIDDEN_Y; h.group.position.y = HIDDEN_Y; h.group.rotation.set(0, 0, 0); }
      } else if (h.state === 'hit') {
        h.hitTimer -= dt;
        h.y = TH.damp(h.y, HIDDEN_Y - 0.05, 18, dt);
        h.group.position.y = h.y + Math.sin(Math.max(0, h.hitTimer) * 18) * 0.05;
        h.group.rotation.x = -0.35;
        const rig = h.isCop ? h.copRig : h.normalRig;
        const sq = TH.clamp(1 - (0.28 - Math.max(0, h.hitTimer)) * 1.6, 0.6, 1);
        rig.scale.set(1 + (1 - sq) * 0.4, sq, 1 + (1 - sq) * 0.4);
        if (h.hitTimer <= 0) {
          h.state = 'down'; h.y = HIDDEN_Y; h.group.position.y = HIDDEN_Y; h.group.rotation.set(0, 0, 0);
          h.normalRig.scale.setScalar(1); h.copRig.scale.setScalar(1); h.normalRig.rotation.x = 0; h.copRig.rotation.x = 0;
        }
      }
    }
  }

  function updateMallet(dt) {
    if (!mallet.visible) return;
    malletT -= dt;
    const total = 0.28, p = 1 - Math.max(0, malletT) / total;
    let ang;
    if (p < 0.38) ang = TH.lerp(-1.1, -0.02, p / 0.38);
    else ang = TH.lerp(-0.02, -1.1, (p - 0.38) / 0.62);
    mallet.position.set(malletX, 3.45, malletZ);
    mallet.rotation.x = ang;
    mallet.visible = malletT > 0;
  }

  function resize(w, h) {
    if (!camera) return;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (camera.aspect < 0.85) {
      // 竖屏：把机位往后拉并放大视角，保证九宫格整排都在画面里
      camera.fov = 52; camera.position.set(0, 6.2, 13.2); camera.lookAt(0, 1.15, -0.25);
    } else {
      camera.fov = 46; camera.position.set(0, 5.05, 7.05); camera.lookAt(0, 1.25, -0.25);
    }
    camera.updateProjectionMatrix();
  }

  function getHud() {
    return { score, target, challenge, timeLeft: Math.max(0, timeLeft), limit: TIME_LIMIT, state, elapsed, wrongHits, hitFlash };
  }

  const Mole = {
    init, start, stop, update, resize, render: () => { if (inited) renderer.render(scene, camera); },
    handleClick, handleKey, getHud,
    onWin: null, onFail: null, onResult: null,
    get active() { return active; },
    get state() { return state; },
    debug: {
      spawn(index, isCop) { return !!spawnMole(index, !!isCop); },
      hit(index) { return tryHitHole(index); },
      holes() { return holes.map((h) => ({ i: h.index, state: h.state, isCop: h.isCop, y: h.y, timer: h.timer })); },
      setTime(t) { timeLeft = t; },
      screen(index) { return projectHole(holes[index]); },
      autoWin() {
        if (state !== 'playing') return;
        score = target; finishWin();
      },
      state() { return { state, active, score, target, challenge, timeLeft, elapsed, wrongHits }; },
    },
  };
  TH.Mole = Mole;
})();
