'use strict';
// ③ 神射训练屋：第一人称 3D 气球射击（9 发 9 中，空枪即失败）
(function () {
  const TH = window.TH;
  const TIME_LIMIT = 45, SHOTS = 9, TOTAL = 9;
  const ROOM = { minX: -6.7, maxX: 6.7, minZ: -8.6, maxZ: 7.2, h: 6.8 };
  const EYE = 2.6;
  const BALLOON_DEFS = [
    { x: -4.0, y: 3.15, z: -7.15, color: 0xe8473f, name: '红' },
    { x: -1.25, y: 4.75, z: -7.25, color: 0xffc94a, name: '黄' },
    { x: 2.0, y: 3.3, z: -7.35, color: 0x2fbfa8, name: '青' },
    { x: 4.5, y: 2.25, z: -6.6, color: 0xff7fa8, name: '粉' },
    { x: -5.1, y: 2.0, z: -3.6, color: 0x7dd35a, name: '绿' },
    { x: 0.4, y: 1.75, z: -5.5, color: 0xff8a3d, name: '橙' },
    { x: 3.6, y: 5.05, z: -4.0, color: 0xa06bff, name: '紫' },
    { x: -3.0, y: 4.9, z: 0.8, color: 0x3f8cff, name: '蓝' },
    { x: 3.9, y: 2.6, z: 5.5, color: 0xff5fb0, name: '桃' },
  ];

  let renderer, scene, camera, inited = false;
  let balloons = [], balloonsRoot, raycaster;
  let gunGroup, muzzleMesh, flashLight, gunBase;
  let particles = [], particlePool = [], particleIdx = 0;
  let yaw = 0, pitch = 0;
  let state = 'idle', active = false;
  let shotsLeft = SHOTS, popped = 0, timeLeft = TIME_LIMIT, elapsed = 0;
  let cooldown = 0, recoil = 0, muzzleT = 0, animT = 0, hitFlash = 0, lastTickSec = 99;
  let missedShots = 0;

  function box(parent, w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function cyl(parent, rt, rb, h, seg, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function sphere(parent, r, mat, x, y, z, ws, hs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws || 12, hs || 9), mat);
    m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }

  function makeCanvasTex(w, h, draw, smooth) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding;
    t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
    t.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestMipmapLinearFilter;
    return t;
  }

  function signTexture(lines, bg, border, accent) {
    let tex = null;
    const draw = (c) => {
      c.fillStyle = '#1e1838'; c.fillRect(0, 0, 1024, 200);
      c.fillStyle = border; c.fillRect(8, 8, 1008, 184);
      c.fillStyle = bg; c.fillRect(20, 20, 984, 160);
      c.fillStyle = '#2a1d2e'; c.fillRect(20, 20, 984, 8); c.fillRect(20, 172, 984, 8);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#2a1d2e'; c.font = '900 86px "PingFang SC", "Hiragino Sans GB", sans-serif';
      c.fillText(lines[0], 514, 88);
      c.fillStyle = '#fff4dc'; c.fillText(lines[0], 510, 84);
      c.fillStyle = accent; c.font = '900 36px "PingFang SC", "Hiragino Sans GB", sans-serif';
      c.fillText(lines[1], 512, 148);
    };
    tex = makeCanvasTex(1024, 200, draw, true);
    if (TH.i18n && TH.i18n.onCanvasRedraw) TH.i18n.onCanvasRedraw(function () { draw(tex.image.getContext('2d')); tex.needsUpdate = true; });
    return tex;
  }

  function targetTexture() {
    return makeCanvasTex(128, 128, (c) => {
      c.fillStyle = '#fff1d0'; c.fillRect(0, 0, 128, 128);
      const rings = [[60, '#e8473f'], [48, '#fff1d0'], [36, '#e8473f'], [24, '#fff1d0'], [12, '#2a1d2e']];
      rings.forEach((r) => { c.fillStyle = r[1]; c.beginPath(); c.arc(64, 64, r[0], 0, Math.PI * 2); c.fill(); });
      c.fillStyle = '#2a1d2e';
      for (let i = 0; i < 8; i++) {
        c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 4);
        c.fillRect(-32, -5, 14, 3); c.fillRect(18, -5, 14, 3);
        c.fillRect(-32, 2, 14, 3); c.fillRect(18, 2, 14, 3);
        c.restore();
      }
    }, true);
  }

  function buildRoom() {
    const W = ROOM.maxX - ROOM.minX, D = ROOM.maxZ - ROOM.minZ;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), TH.mat('woodFloor', 6, 8));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (ROOM.minZ + ROOM.maxZ) / 2); floor.receiveShadow = true; scene.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), TH.mat('woodFloor', 6, 8));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, ROOM.h, (ROOM.minZ + ROOM.maxZ) / 2); scene.add(ceil);
    // 墙面：砖墙 + 木质墙裙
    const back = box(scene, W + 0.4, ROOM.h, 0.4, TH.mat('brickCream', 6, 3), 0, ROOM.h / 2, ROOM.minZ - 0.2); back.castShadow = false;
    const front = box(scene, W + 0.4, ROOM.h, 0.4, TH.mat('brickCream', 6, 3), 0, ROOM.h / 2, ROOM.maxZ + 0.2); front.castShadow = false;
    const left = box(scene, 0.4, ROOM.h, D, TH.mat('brickWarm', 7, 3), ROOM.minX - 0.2, ROOM.h / 2, (ROOM.minZ + ROOM.maxZ) / 2); left.castShadow = false;
    const right = box(scene, 0.4, ROOM.h, D, TH.mat('brickWarm', 7, 3), ROOM.maxX + 0.2, ROOM.h / 2, (ROOM.minZ + ROOM.maxZ) / 2); right.castShadow = false;
    box(scene, W, 1.25, 0.16, TH.mat('woodWall', 8, 1), 0, 0.62, ROOM.minZ + 0.08).castShadow = false;
    box(scene, W, 1.25, 0.16, TH.mat('woodWall', 8, 1), 0, 0.62, ROOM.maxZ - 0.08).castShadow = false;
    box(scene, 0.16, 1.25, D, TH.mat('woodWall', 1, 1), ROOM.minX + 0.08, 0.62, (ROOM.minZ + ROOM.maxZ) / 2).castShadow = false;
    box(scene, 0.16, 1.25, D, TH.mat('woodWall', 1, 1), ROOM.maxX - 0.08, 0.62, (ROOM.minZ + ROOM.maxZ) / 2).castShadow = false;
    // 顶梁
    [-5.2, -2.2, 0.8, 3.8].forEach((z) => box(scene, W, 0.34, 0.4, TH.mat('woodWall', 8, 1), 0, ROOM.h - 0.2, z).castShadow = false);

    // 后墙大招牌
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.02), new THREE.MeshBasicMaterial({ map: signTexture(['神 射 训 练 屋', '9 发 9 中 · 每一个气球都要一发即中'], '#2fbfa8', '#1f7569', '#fff1d0') }));
    sign.position.set(0, 6.12, ROOM.minZ + 0.04); scene.add(sign);
    // 后墙靶纸与彩旗
    const tTex = targetTexture();
    [[-5.75, 4.75], [5.75, 4.75], [-5.75, 3.25], [5.75, 3.25]].forEach((p) => {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: tTex }));
      t.position.set(p[0], p[1], ROOM.minZ + 0.05); scene.add(t);
    });
    // 前墙（身后）提示牌
    const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.1), new THREE.MeshBasicMaterial({ map: signTexture(['别忘了身后！', '转身找找 · 还有气球飘在房间另一侧'], '#ff8a3d', '#b64a2b', '#fff1d0') }));
    frontSign.position.set(0, 4.9, ROOM.maxZ - 0.05); frontSign.rotation.y = Math.PI; scene.add(frontSign);
    const ft = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: tTex }));
    ft.position.set(-4.2, 3.0, ROOM.maxZ - 0.05); ft.rotation.y = Math.PI; scene.add(ft);
    const ft2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: tTex }));
    ft2.position.set(4.2, 3.6, ROOM.maxZ - 0.05); ft2.rotation.y = Math.PI; scene.add(ft2);

    // 左墙：货架与靶纸
    [-5.4, -1.6].forEach((z, i) => {
      box(scene, 0.62, 0.16, 2.4, TH.mat('crate', 1, 2), ROOM.minX + 0.36, 2.1 + i * 0.15, z);
      box(scene, 0.62, 0.16, 2.4, TH.mat('crate', 1, 2), ROOM.minX + 0.36, 3.3 + i * 0.15, z);
      for (let k = 0; k < 3; k++) {
        box(scene, 0.42, 0.5 + (k % 2) * 0.16, 0.5, TH.colorMat([0xe8473f, 0xffc94a, 0x3f8cff, 0x7dd35a][(k + i) % 4], { roughness: 0.75 }), ROOM.minX + 0.42, 2.48 + i * 0.15, z - 0.75 + k * 0.72);
      }
    });
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: tTex }));
    tl.position.set(ROOM.minX + 0.06, 4.75, -3.4); tl.rotation.y = Math.PI / 2; scene.add(tl);
    // 右墙：窗与海报
    box(scene, 0.14, 1.5, 2.2, TH.colorMat(0x5c3a1e), ROOM.maxX - 0.06, 4.55, -3.2);
    box(scene, 0.08, 1.2, 1.9, new THREE.MeshStandardMaterial({ color: 0x8fd8ff, emissive: 0x3a6ea8, emissiveIntensity: 0.8 }), ROOM.maxX - 0.13, 4.55, -3.2);
    box(scene, 0.12, 1.3, 0.09, TH.colorMat(0x5c3a1e), ROOM.maxX - 0.14, 4.55, -3.2);
    box(scene, 0.12, 0.09, 2.0, TH.colorMat(0x5c3a1e), ROOM.maxX - 0.14, 4.55, -3.2);
    const tr = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: tTex }));
    tr.position.set(ROOM.maxX - 0.06, 4.7, 2.6); tr.rotation.y = -Math.PI / 2; scene.add(tr);

    // 木箱堆（左后角）、木桶（右后角）
    box(scene, 1.1, 1.1, 1.1, TH.mat('crate', 1, 1), -5.75, 0.55, -8.0);
    box(scene, 1.0, 1.0, 1.0, TH.mat('crate', 1, 1), -4.65, 0.5, -8.0);
    box(scene, 0.9, 0.9, 0.9, TH.mat('crate', 1, 1), -5.25, 1.55, -7.95).rotation.y = 0.22;
    box(scene, 1.1, 1.1, 1.1, TH.mat('crate', 1, 1), -5.9, 0.55, 5.4);
    box(scene, 0.85, 0.85, 0.85, TH.mat('crate', 1, 1), -5.9, 1.52, 5.45).rotation.y = -0.2;
    cyl(scene, 0.55, 0.62, 1.25, 10, TH.mat('crate', 2, 1), 5.75, 0.62, -8.0);
    cyl(scene, 0.56, 0.56, 0.12, 10, TH.colorMat(0x5c3a1e), 5.75, 0.45, -8.0);
    cyl(scene, 0.56, 0.56, 0.12, 10, TH.colorMat(0x5c3a1e), 5.75, 1.15, -8.0);
    cyl(scene, 0.55, 0.62, 1.25, 10, TH.mat('crate', 2, 1), 5.8, 0.62, -6.7);
    // 中间矮桌+木箱
    box(scene, 2.0, 0.75, 0.9, TH.mat('woodWall', 2, 1), 1.0, 0.38, -1.9);
    box(scene, 2.2, 0.14, 1.05, TH.mat('crate', 2, 1), 1.0, 0.82, -1.9);
    box(scene, 0.5, 0.4, 0.4, TH.colorMat(0xe8473f), 0.55, 1.09, -1.9);
    box(scene, 0.36, 0.3, 0.36, TH.colorMat(0xffc94a), 1.2, 1.04, -1.85);
    box(scene, 0.3, 0.42, 0.3, TH.colorMat(0x2fbfa8), 1.6, 1.1, -1.95);
    // 地毯
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.2), TH.mat('rug', 2, 2));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.015, 1.4); rug.receiveShadow = true; scene.add(rug);

    // 吊灯
    [-2.8, 2.8].forEach((x) => {
      cyl(scene, 0.04, 0.04, 0.9, 6, TH.colorMat(0x2a1d2e), x, 6.35, 0.8);
      const shade = cyl(scene, 0.34, 0.62, 0.42, 10, TH.colorMat(0x2a1d2e), x, 5.95, 0.8);
      sphere(scene, 0.2, new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffb347, emissiveIntensity: 1.5 }), x, 5.75, 0.8, 8, 6);
      const pl = new THREE.PointLight(0xffd08a, 0.55, 12, 2); pl.position.set(x, 5.4, 0.8); scene.add(pl);
    });

    // 屋顶彩旗串
    for (let s = 0; s < 2; s++) {
      const z = s ? 2.6 : -1.4;
      const cols = [0xe8473f, 0xffc94a, 0x2fbfa8, 0x3f8cff, 0xff8a3d, 0xa06bff, 0xff7fa8];
      for (let i = 0; i < 12; i++) {
        const x = -6.0 + i * 1.09;
        const sag = Math.sin((i + 0.5) / 12 * Math.PI) * 0.5;
        const flag = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 4), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.8, flatShading: true }));
        flag.position.set(x, 6.5 - sag, z); flag.rotation.x = Math.PI; scene.add(flag);
      }
    }
  }

  function buildBalloon(def, index) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.28, roughness: 0.32, metalness: 0.05 });
    const body = sphere(g, 0.42, mat, 0, 0, 0, 14, 11); body.scale.set(1, 1.22, 1);
    body.userData.balloonId = index; body.userData.isBalloon = true;
    // 气球嘴
    const knotMat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.15, roughness: 0.5 });
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 8), knotMat);
    knot.position.set(0, -0.56, 0); knot.rotation.x = Math.PI; g.add(knot);
    // 细线
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 5), new THREE.MeshBasicMaterial({ color: 0xfff1d0 }));
    str.position.set(0, -1.12, 0); g.add(str);
    // 高光
    const hi = sphere(g, 0.095, new THREE.MeshBasicMaterial({ color: 0xffffff }), -0.16, 0.24, 0.34, 8, 6);
    hi.scale.set(1, 1.5, 0.55); hi.castShadow = false;
    return { index, def, group: g, body, baseY: def.y, phase: index * 1.37, popped: false, mat };
  }

  function buildGun() {
    gunBase = new THREE.Group();
    gunGroup = new THREE.Group(); camera.add(gunGroup);
    const body = TH.colorMat(0x2d5fa8, { roughness: 0.55 });
    const dark = TH.colorMat(0x232041, { roughness: 0.6 });
    const gold = TH.colorMat(0xffd45c, { roughness: 0.4, metalness: 0.35 });
    const coral = TH.colorMat(0xff7a4a, { roughness: 0.6 });
    box(gunBase, 0.17, 0.2, 0.5, body, 0, 0, -0.1);
    box(gunBase, 0.13, 0.09, 0.56, gold, 0, 0.13, -0.08);
    box(gunBase, 0.12, 0.12, 0.42, dark, 0, -0.01, -0.5);
    const barrel = cyl(gunBase, 0.055, 0.055, 0.36, 10, dark, 0, 0.01, -0.78); barrel.rotation.x = Math.PI / 2;
    const tip = cyl(gunBase, 0.075, 0.075, 0.1, 10, coral, 0, 0.01, -0.95); tip.rotation.x = Math.PI / 2;
    box(gunBase, 0.05, 0.07, 0.12, dark, 0, 0.2, -0.6);
    box(gunBase, 0.12, 0.3, 0.15, dark, 0, -0.22, 0.08).rotation.x = 0.35;
    box(gunBase, 0.14, 0.1, 0.2, coral, 0, -0.08, -0.36);
    // 握把的手
    box(gunBase, 0.2, 0.2, 0.2, TH.colorMat(0xf0c090, { roughness: 0.85 }), 0.02, -0.24, 0.1).rotation.x = 0.35;
    box(gunBase, 0.2, 0.17, 0.2, TH.colorMat(0xf0c090, { roughness: 0.85 }), -0.02, -0.12, -0.34);
    // 枪口火焰
    muzzleMesh = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.46, 6), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95 }));
    muzzleMesh.rotation.x = -Math.PI / 2; muzzleMesh.position.set(0, 0.01, -1.28); muzzleMesh.visible = false; gunBase.add(muzzleMesh);
    flashLight = new THREE.PointLight(0xffd08a, 0, 6, 2); flashLight.position.set(0, 0.15, -1.2); gunBase.add(flashLight);
    gunGroup.add(gunBase);
    gunGroup.position.set(0.36, -0.36, -0.78);
    gunGroup.rotation.y = 0.06;
    gunGroup.visible = false;
    scene.add(camera);
  }

  function buildParticles() {
    const cols = [0xe8473f, 0xffc94a, 0x2fbfa8, 0x3f8cff, 0xff8a3d, 0xa06bff, 0xff7fa8, 0xfff1d0];
    const geo = new THREE.BoxGeometry(0.13, 0.13, 0.04);
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length] }));
      m.visible = false; scene.add(m);
      particlePool.push({ mesh: m, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0, max: 1 });
    }
  }
  function burst(pos, color, n) {
    for (let k = 0; k < n; k++) {
      const p = particlePool[particleIdx++ % particlePool.length];
      const a = Math.random() * Math.PI * 2, el = Math.random() * Math.PI - Math.PI * 0.25;
      const sp = 2.2 + Math.random() * 3.2;
      p.mesh.position.copy(pos);
      p.vx = Math.cos(a) * Math.cos(el) * sp; p.vy = Math.sin(el) * sp + 1.6; p.vz = Math.sin(a) * Math.cos(el) * sp;
      p.rx = (Math.random() - 0.5) * 12; p.ry = (Math.random() - 0.5) * 12;
      p.life = 0.75 + Math.random() * 0.45; p.max = p.life;
      p.mesh.material.color.setHex(k % 3 === 0 ? 0xffffff : (k % 3 === 1 ? color : p.mesh.material.color.getHex()));
      p.mesh.visible = true; p.mesh.scale.setScalar(1);
    }
  }
  function updateParticles(dt) {
    for (let i = 0; i < particlePool.length; i++) {
      const p = particlePool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vy -= 9.5 * dt;
      p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt; p.mesh.rotation.y += p.ry * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.max));
    }
  }

  function init(r) {
    if (inited) return;
    inited = true;
    renderer = r;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x241c38);
    camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 60);
    camera.rotation.order = 'YXZ';
    camera.position.set(0, EYE, 5.55);
    camera.rotation.set(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xffe8d0, 0x5a4555, 0.9));
    const dir = new THREE.DirectionalLight(0xfff0d2, 0.95);
    dir.position.set(2, 8, 4); dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -8; dir.shadow.camera.right = 8; dir.shadow.camera.top = 9; dir.shadow.camera.bottom = -9;
    dir.shadow.camera.near = 1; dir.shadow.camera.far = 24; dir.shadow.bias = -0.0008;
    scene.add(dir);
    buildRoom();
    balloonsRoot = new THREE.Group(); scene.add(balloonsRoot);
    balloons = BALLOON_DEFS.map((d, i) => {
      const b = buildBalloon(d, i);
      b.group.position.set(d.x, d.y, d.z);
      balloonsRoot.add(b.group);
      return b;
    });
    raycaster = new THREE.Raycaster();
    buildGun();
    buildParticles();
    resize(window.innerWidth, window.innerHeight);
  }

  function resetBalloons() {
    balloons.forEach((b) => {
      b.popped = false; b.group.visible = true;
      b.group.position.set(b.def.x, b.def.y, b.def.z);
      b.group.scale.setScalar(1); b.group.rotation.set(0, 0, 0);
    });
    particlePool.forEach((p) => { p.life = 0; p.mesh.visible = false; });
  }

  function start() {
    if (!inited) return;
    shotsLeft = SHOTS; popped = 0; timeLeft = TIME_LIMIT; elapsed = 0; missedShots = 0;
    cooldown = 0; recoil = 0; muzzleT = 0; animT = 0; hitFlash = 0; lastTickSec = 99;
    yaw = 0; pitch = 0; camera.rotation.set(0, 0, 0);
    resetBalloons();
    gunGroup.visible = true;
    state = 'playing'; active = true;
  }
  function stop() { active = false; state = 'idle'; if (gunGroup) gunGroup.visible = false; }

  function look(dx, dy) {
    if (!active || state !== 'playing') return;
    yaw -= dx * 0.0023;
    pitch -= dy * 0.0023;
    pitch = TH.clamp(pitch, -1.25, 1.25);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld(true);
  }

  function finishWin() {
    if (state !== 'playing') return;
    state = 'won'; active = false;
    Sfx.levelUp();
    if (Shoot.onWin) Shoot.onWin({ shotsLeft, timeLeft: Math.max(0, timeLeft), elapsed });
  }
  function finishFail(reason) {
    if (state !== 'playing') return;
    state = 'failed'; active = false;
    Sfx.fail();
    if (Shoot.onFail) Shoot.onFail({ reason, popped, total: TOTAL, shotsLeft, timeLeft: Math.max(0, timeLeft) });
  }

  function popBalloon(b) {
    if (b.popped) return;
    b.popped = true; popped++;
    b.group.visible = false;
    const pos = new THREE.Vector3(b.def.x, b.group.position.y, b.def.z);
    burst(pos, b.def.color, 13);
    Sfx.pop();
    hitFlash = 0.22;
  }

  function shoot(nx, ny) {
    if (!inited || state !== 'playing' || !active) return null;
    if (cooldown > 0) return null;
    if (shotsLeft <= 0) { finishFail('子弹打光了！'); return null; }
    shotsLeft--;
    cooldown = 0.16; recoil = 1; muzzleT = 0.075;
    Sfx.shoot();
    raycaster.setFromCamera(new THREE.Vector2(nx || 0, ny || 0), camera);
    const targets = balloons.filter((b) => !b.popped).map((b) => b.body);
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length) {
      const id = hits[0].object.userData.balloonId;
      const b = balloons[id];
      popBalloon(b);
      if (Shoot.onShot) Shoot.onShot({ hit: true, index: id, popped, shotsLeft });
      if (popped >= TOTAL) finishWin();
      return { hit: true, index: id };
    }
    missedShots++;
    Sfx.shootEmpty();
    if (Shoot.onShot) Shoot.onShot({ hit: false, popped, shotsLeft });
    finishFail('打空了！每一发都必须命中气球');
    return { hit: false };
  }

  function update(dt) {
    if (!inited || !active) return;
    animT += dt; hitFlash = Math.max(0, hitFlash - dt);
    // 气球漂浮
    for (let i = 0; i < balloons.length; i++) {
      const b = balloons[i];
      if (b.popped) continue;
      b.group.position.y = b.baseY + Math.sin(animT * 1.9 + b.phase) * 0.11;
      b.group.position.x = b.def.x + Math.sin(animT * 0.9 + b.phase * 2) * 0.05;
      b.group.rotation.z = Math.sin(animT * 1.5 + b.phase) * 0.09;
    }
    // 相机轻微摇晃
    const sway = state === 'playing' ? 1 : 0;
    camera.position.x = Math.sin(animT * 1.1) * 0.025 * sway;
    camera.position.y = EYE + Math.sin(animT * 1.7) * 0.02 * sway;
    camera.rotation.set(pitch, yaw, 0);
    // 枪械后坐力
    cooldown = Math.max(0, cooldown - dt);
    recoil = TH.damp(recoil, 0, 14, dt);
    gunGroup.position.set(0.36 + Math.sin(animT * 1.3) * 0.006, -0.36 + Math.sin(animT * 2.1) * 0.008, -0.78 + recoil * 0.13);
    gunGroup.rotation.set(recoil * 0.16, 0.06, 0);
    gunBase.rotation.x = -recoil * 0.12;
    muzzleT = Math.max(0, muzzleT - dt);
    muzzleMesh.visible = muzzleT > 0;
    if (muzzleT > 0) { muzzleMesh.scale.setScalar(0.8 + Math.random() * 0.6); muzzleMesh.rotation.z = Math.random() * 6; }
    flashLight.intensity = muzzleT > 0 ? 2.2 : 0;
    updateParticles(dt);
    if (state === 'playing') {
      elapsed += dt; timeLeft = Math.max(0, timeLeft - dt);
      const sec = Math.ceil(timeLeft);
      if (sec !== lastTickSec) {
        lastTickSec = sec;
        if (sec <= 10 && sec > 0) Sfx.tickUrgent(); else if (sec > 0) Sfx.tick();
      }
      if (timeLeft <= 0) finishFail('时间到了！还有气球没打爆');
    }
  }

  function resize(w, h) { if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); } }

  function getHud() {
    return { shotsLeft, shotsMax: SHOTS, popped, total: TOTAL, timeLeft: Math.max(0, timeLeft), limit: TIME_LIMIT, state, hitFlash, shotsUsed: SHOTS - shotsLeft };
  }

  function aimAt(index) {
    const b = balloons[index];
    if (!b) return false;
    const tp = new THREE.Vector3(b.def.x, b.group.position.y, b.def.z);
    const d = tp.clone().sub(camera.position).normalize();
    pitch = TH.clamp(Math.asin(TH.clamp(d.y, -1, 1)), -1.25, 1.25);
    yaw = Math.atan2(-d.x, -d.z);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld(true);
    return true;
  }

  const Shoot = {
    init, start, stop, update, resize, render: () => { if (inited) renderer.render(scene, camera); },
    look, shoot, aimAt, getHud, projectBalloon,
    onWin: null, onFail: null, onShot: null,
    get active() { return active; },
    get state() { return state; },
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    debug: {
      balloons() { return balloons.map((b) => ({ i: b.index, x: b.def.x, y: b.group.position.y, z: b.def.z, popped: b.popped, color: b.def.name })); },
      aimAt(i) { return aimAt(i); },
      fireAt(i) { aimAt(i); return shoot(0, 0); },
      fireCenter() { return shoot(0, 0); },
      fireAtScreen(clientX, clientY) {
        const rect = renderer.domElement.getBoundingClientRect();
        const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
        return shoot(nx, ny);
      },
      screenOf(i) { return projectBalloon(i); },
      look(y, p) { yaw = y; pitch = TH.clamp(p, -1.25, 1.25); camera.rotation.set(pitch, yaw, 0); camera.updateMatrixWorld(true); },
      setTime(t) { timeLeft = t; },
      state() { return { state, active, shotsLeft, popped, timeLeft, yaw, pitch, missedShots }; },
    },
  };

  function projectBalloon(index) {
    const b = balloons[index];
    if (!b) return null;
    const v = new THREE.Vector3(b.def.x, b.group.position.y, b.def.z).project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height, visible: v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 };
  }

  TH.Shoot = Shoot;
})();
