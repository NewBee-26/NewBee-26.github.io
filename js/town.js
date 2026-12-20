"use strict";
// 3D 像素卡通小镇：标题巡游 + 第一人称探索
(function () {
  const TH = window.TH;
  const WORLD = { minX: -90, maxX: 90, minZ: -90, maxZ: 90 };
  const PLAZA_R = 12.6,
    RING_R = 23.6,
    RING_W = 3.6;
  const RING2_R = 62.5,
    RING2_W = 3.8;
  const EYE = 1.72,
    WALK_SPEED = 5.8,
    RUN_SPEED = 9.6,
    RADIUS = 0.42;
  const FOV_EXPLORE = 68,
    FOV_TITLE = 52,
    FOV_RIDE = 72;
  const SPAWN = { x: 0, z: 23.6, yaw: 0 };
  // 镜湖（西北角）：椭圆湖面 + 木拱桥，桥沿朝向广场的径向方向
  const LAKE = {
    cx: -60.5,
    cz: -60.5,
    rx: 8.4,
    rz: 6.3,
    ang: -Math.PI / 4,
    cos: Math.cos(-Math.PI / 4),
    sin: Math.sin(-Math.PI / 4),
    half: 0.92,
  };
  const PET_REST = { x: 12.45, z: 6.0 };
  const SAKURA = { x: -52.0, z: 52.0 };
  // 外环景点坐标（建筑 / 道路 / 小地图共用）
  const LAND = {
    ferris: { x: 0, z: -72.5 },
    carousel: { x: 52.0, z: 52.0 },
    windmill: { x: 52.5, z: -52.5 },
    coaster: { x: 74.5, z: 0 },
    clock: { x: -72.5, z: 0 },
  };
  // 热气球停靠点（南门东侧草坪）
  const BALLOON_DOCK = { x: 21.4, z: 51.8 };
  const BALLOON_HOVER = 8.15;
  const RIDE_DUR = { balloon: 26, ferris: 15, coaster: 24, carousel: 14 };
  // 四季：每 3 分钟（180 秒）切换一次：春 → 夏 → 秋 → 冬 → 春
  const SEASONS = ["spring", "summer", "autumn", "winter"];
  const SEASON_LEN = 180;
  const SEASON_NAMES = {
    spring: "春天",
    summer: "夏天",
    autumn: "秋天",
    winter: "冬天",
  };
  const FOLIAGE_TEX = {
    spring: { green: "leaves", gold: "leavesGold", pink: "leavesPink" },
    summer: { green: "leavesLush", gold: "leavesLush", pink: "leavesLush" },
    autumn: {
      green: "leavesAutumn",
      gold: "leavesAutumn",
      pink: "leavesAutumn",
    },
    winter: { green: "leavesSnow", gold: "leavesSnow", pink: "leavesSnow" },
  };
  const GRASS_TEX = {
    spring: "grass",
    summer: "grassSummer",
    autumn: "grassAutumn",
    winter: "grassSnow",
  };
  const SEASON_PETAL_COLORS = {
    spring: [0xffc0d6, 0xffe08a, 0xbfeaff],
    summer: [0x9fe08a, 0x6fcf6f, 0xc8f0a8],
    autumn: [0xffb347, 0xff8a3d, 0xffd45c],
    winter: [0xffffff, 0xeaf4ff, 0xdfeeff],
  };
  // 白天天色叠加的季节色调
  const SEASON_SKY = {
    spring: {},
    summer: {
      bg: 0x86d2ff,
      fog: 0xcfe9f5,
      hemiSky: 0xe6f6ff,
      hemiGround: 0x7fb05a,
      hemiI: 1.0,
      sunColor: 0xfff4cf,
      sunI: 1.42,
      cloudC: 0xffffff,
    },
    autumn: {
      bg: 0x9fd0e6,
      fog: 0xecd6b0,
      hemiSky: 0xffe9c4,
      hemiGround: 0x9a7a4a,
      hemiI: 0.92,
      sunColor: 0xffdf9a,
      sunI: 1.34,
      cloudC: 0xfff0d8,
    },
    winter: {
      bg: 0xb9d4ec,
      fog: 0xd9e6f2,
      hemiSky: 0xe2f0ff,
      hemiGround: 0xa8b6c8,
      hemiI: 0.98,
      sunColor: 0xf2f7ff,
      sunI: 1.18,
      cloudC: 0xf2f6fb,
    },
  };

  let renderer,
    scene,
    camera,
    inited = false;
  let mode = "title";
  let yaw = 0,
    pitch = 0,
    px = 0,
    pz = SPAWN.z;
  let keys = {},
    colliders = [],
    rotColliders = [],
    ellColliders = [],
    landmarks = [],
    houses = [],
    starSprites = {},
    completedSet = new Set();
  let blockedId = null,
    triggerCooldown = 0;
  let tTitle = 0,
    bobPhase = 0,
    stepAccum = 0,
    stepAlt = false;
  let clouds = [],
    fireflies = [],
    fountainBits = [],
    petals = [],
    flags = [],
    balloon = null;
  let skyMesh = null,
    skyMat = null,
    skyTexCache = {},
    sunDiscs = [],
    sunMats = [],
    moonGroup = null,
    moonMats = [],
    starField = null,
    cloudMatRef = null;
  let hemiLight = null,
    sunLight = null,
    fillLight = null,
    fountainLight = null,
    lampLights = [],
    lampGlows = [];
  let skyMode = "day",
    camGround = 0;
  let season = "spring",
    seasonT = 0;
  let leafMats = null,
    seasonFoliage = [],
    grassMat = null,
    lakeIce = null;
  let ferris = null,
    carousel = null,
    windmill = null,
    ducks = [],
    lakeRings = [],
    sakuraPetals = [];
  let coaster = null,
    clockTower = null;
  let pet = null,
    petOn = true,
    petPos = { x: 0, z: 0 },
    petYaw = 0,
    petPhase = 0;
  let nearestInfo = null;
  // 新手指引：下一栋要去的训练屋上方那道光柱
  let goalBeam = null,
    goalBeamT = 0,
    goalBeamKey = "";
  // 第三视角 / 乘坐 / 交互点
  let playerRig = null,
    playerAvatar = null,
    viewMode = "tp",
    playerMoving = false,
    tpDist = 5.6;
  let ride = null,
    rideRigs = [],
    spots = [],
    spotInfo = null;
  // 载具（自行车 / 汽车 / 跑车，在 4S 店购买与换肤）、跑步、偷菜动画与背包
  let vehState = { id: "", skin: "stock" },
    mounted = false,
    vehMesh = null,
    vehYaw = 0,
    runToggle = false,
    runKey = false;
  const VEH_EYE = { bike: 1.46, car: 1.18, super: 1.0 };
  const VEH_TP = { bike: 5.4, car: 6.2, super: 6.4 };
  let pickAnim = null,
    flyCrops = [];
  let bagModel = null,
    bagBody = null,
    bagItems = null,
    bagPulse = 0,
    bagVisual = { corn: 0, cabbage: 0, cap: 0 };
  let Town;

  const RAD = Math.PI / 180;

  // 镜湖栅栏禁区 / 偷钓 / 私人田地 / 小商摊
  const ZONE = { a: 15.5, b: 12.2, gateHalf: 1.75, gatePass: 1.22 };
  const PIER = {
    x0: 5.0,
    x1: 8.9,
    z0: 1.55,
    z1: 3.05,
    top: 0.14,
    sx: 6.15,
    sz: 2.3,
    seat: 0.71,
  };
  const FISH_YAW = Math.atan2(-LAKE.cos, LAKE.sin);
  const FTIER = [
    { r: 2.88, y: 0.92 },
    { r: 1.6, y: 2.24 },
    { r: 0.76, y: 3.15 },
    { r: 0.08, y: 4.72 },
  ];
  const FIELD = {
    x: Math.cos((26 * Math.PI) / 180) * 74.0,
    z: Math.sin((26 * Math.PI) / 180) * 74.0,
    rot: 0,
    hx: 5.0,
    hz: 3.8,
  };
  FIELD.rot = Math.atan2(-FIELD.x, -FIELD.z);
  const COP = {
    period: 180,
    walk: 3,
    stay: 4,
    start: { lx: 16.9, lz: 0.0 },
    stop: { lx: 8.4, lz: 1.4 },
    warnR: 9.0,
    strongR: 5.2,
    catchR: 3.4,
  };
  const MARKET_NAMES = [
    "赶集阿姨",
    "鱼贩老周",
    "酒楼采购",
    "隔壁王婶",
    "夜市摊主",
    "送货小哥",
    "饭馆大厨",
    "菜场阿婆",
  ];
  let lakeGateOpen = false,
    lakeGateAmt = 0,
    gateLeaves = [],
    lakeClock = 0,
    lakeCop = null,
    lakeExclaim = null;
  let lakeGrace = 0,
    lakeCaughtT = 0,
    fishing = false,
    fishProgress = 0,
    fishDip = 0,
    fishSec = 9,
    fishingG = null,
    bobber = null;
  let sitState = null,
    perch = null,
    faceYaw = 0,
    benches = [],
    exclaimTex = null;
  let markMarketStall = null,
    marketSpot = null,
    marketPos = null,
    marketNpcs = [],
    marketPool = [];
  let fieldOwner = null,
    fieldOwnerExclaim = null,
    fieldPathPts = [],
    fieldPathCum = [0],
    fieldPathLen = 1;
  let fieldCop = null,
    fieldCopT = 0,
    fieldClock = 0,
    fieldGrace = 0,
    fieldPlots = [],
    fieldOwnerPhase = "off";

  function box(parent, w, h, d, mat, x, y, z, shadow) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = shadow !== false;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function cyl(parent, rt, rb, h, seg, mat, x, y, z, shadow) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(rt, rb, h, seg || 10),
      mat,
    );
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = shadow !== false;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function sphere(parent, r, mat, x, y, z, ws, hs) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(r, ws || 10, hs || 8),
      mat,
    );
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function cone(parent, r, h, seg, mat, x, y, z, shadow) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 8), mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = shadow !== false;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }

  // ---------------- 静态网格批量合并（大幅减少 draw call） ----------------
  const pendingGeoDispose = [];
  function matSignature(m) {
    if (!m || Array.isArray(m) || !m.isMaterial) return null;
    if (m.userData && m.userData.noBatch) return null;
    if (
      m.isShaderMaterial ||
      m.isSpriteMaterial ||
      m.vertexColors ||
      m.transparent ||
      m.alphaTest
    )
      return null;
    if (
      !(
        m.isMeshStandardMaterial ||
        m.isMeshBasicMaterial ||
        m.isMeshLambertMaterial ||
        m.isMeshPhongMaterial
      )
    )
      return null;
    return [
      m.type,
      m.color ? m.color.getHexString() : "",
      m.map ? m.map.uuid : "",
      m.emissiveMap ? m.emissiveMap.uuid : "",
      m.roughness,
      m.metalness,
      m.emissive ? m.emissive.getHexString() : "",
      m.emissiveIntensity,
      m.flatShading ? 1 : 0,
      m.side,
      m.depthWrite === false ? 0 : 1,
      m.fog === false ? 0 : 1,
      m.blending,
    ].join("|");
  }
  // 把 meshes 按材质签名烘焙到 inv 所在坐标系，输出到 targetParent；返回被替换掉的几何体以便统一释放
  function mergeMeshList(meshes, inv, targetParent) {
    const buckets = new Map();
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      const sig = matSignature(mesh.material);
      const g = mesh.geometry;
      if (
        !sig ||
        !g ||
        !g.attributes ||
        !g.attributes.position ||
        !g.attributes.normal
      )
        continue;
      const key =
        sig + "|" + (mesh.castShadow ? 1 : 0) + (mesh.receiveShadow ? 1 : 0);
      let b = buckets.get(key);
      if (!b) {
        b = {
          mat: mesh.material,
          cast: !!mesh.castShadow,
          recv: !!mesh.receiveShadow,
          meshes: [],
        };
        buckets.set(key, b);
      }
      b.meshes.push(mesh);
    }
    const rel = new THREE.Matrix4(),
      nm = new THREE.Matrix3();
    let merged = 0;
    buckets.forEach((b) => {
      if (b.meshes.length < 2) return;
      let vCount = 0,
        iCount = 0;
      const parts = b.meshes.map((mesh) => {
        const g = mesh.geometry,
          pos = g.attributes.position,
          idx = g.index;
        rel.multiplyMatrices(inv, mesh.matrixWorld);
        nm.getNormalMatrix(rel);
        const ic = idx ? idx.count : pos.count;
        vCount += pos.count;
        iCount += ic;
        return { g: g, ic: ic, rel: rel.clone(), nm: nm.clone() };
      });
      const P = new Float32Array(vCount * 3),
        N = new Float32Array(vCount * 3),
        U = new Float32Array(vCount * 2);
      const I =
        vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
      let vo = 0,
        io = 0;
      for (let k = 0; k < parts.length; k++) {
        const p = parts[k],
          g = p.g,
          pos = g.attributes.position,
          nor = g.attributes.normal,
          uv = g.attributes.uv,
          idx = g.index;
        const m = p.rel.elements,
          ne = p.nm.elements;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i),
            y = pos.getY(i),
            z = pos.getZ(i),
            o = (vo + i) * 3;
          P[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
          P[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
          P[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
          const nx = nor.getX(i),
            ny = nor.getY(i),
            nz = nor.getZ(i);
          const tx = ne[0] * nx + ne[3] * ny + ne[6] * nz,
            ty = ne[1] * nx + ne[4] * ny + ne[7] * nz,
            tz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
          const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
          N[o] = tx / tl;
          N[o + 1] = ty / tl;
          N[o + 2] = tz / tl;
          if (uv) {
            U[(vo + i) * 2] = uv.getX(i);
            U[(vo + i) * 2 + 1] = uv.getY(i);
          }
        }
        if (idx) {
          for (let i = 0; i < idx.count; i++) I[io + i] = vo + idx.getX(i);
          io += idx.count;
        } else {
          for (let i = 0; i < pos.count; i++) I[io + i] = vo + i;
          io += pos.count;
        }
        vo += pos.count;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(U, 2));
      geo.setIndex(new THREE.BufferAttribute(I, 1));
      geo.computeBoundingSphere();
      geo.computeBoundingBox();
      const out = new THREE.Mesh(geo, b.mat);
      out.castShadow = b.cast;
      out.receiveShadow = b.recv;
      out.matrixAutoUpdate = false;
      out.frustumCulled = false;
      targetParent.add(out);
      for (let k = 0; k < b.meshes.length; k++) {
        const mesh = b.meshes[k];
        if (mesh.parent) mesh.parent.remove(mesh);
        pendingGeoDispose.push(mesh.geometry);
      }
      merged++;
    });
    return merged;
  }
  // 合并动态组内部的刚性静态子网格：结果挂在 root 下，随 root 的动画一起运动
  function mergeRigid(root) {
    if (!root) return 0;
    root.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const list = [];
    const visit = (node) => {
      if (node.userData && node.userData.dynamic) return;
      if (node.isMesh) {
        list.push(node);
        return;
      }
      for (let i = 0; i < node.children.length; i++) visit(node.children[i]);
    };
    for (let i = 0; i < root.children.length; i++) visit(root.children[i]);
    return mergeMeshList(list, inv, root);
  }
  // 全场景静态网格合并：跳过带 userData.dynamic 的子树
  function batchStatic() {
    if (!scene) return 0;
    scene.updateMatrixWorld(true);
    const list = [];
    const visit = (node) => {
      if (node.userData && node.userData.dynamic) return;
      if (node.isMesh) {
        list.push(node);
        return;
      }
      for (let i = 0; i < node.children.length; i++) visit(node.children[i]);
    };
    for (let i = 0; i < scene.children.length; i++) visit(scene.children[i]);
    const merged = mergeMeshList(list, new THREE.Matrix4(), scene);
    const used = new Set();
    scene.traverse((o) => {
      if (o.geometry && (o.isMesh || o.isLine || o.isPoints))
        used.add(o.geometry);
    });
    for (let i = 0; i < pendingGeoDispose.length; i++) {
      const g = pendingGeoDispose[i];
      if (g && !used.has(g)) g.dispose();
    }
    pendingGeoDispose.length = 0;
    return merged;
  }
  function addColliderRect(cx, cz, hx, hz, name) {
    colliders.push({
      minX: cx - hx,
      maxX: cx + hx,
      minZ: cz - hz,
      maxZ: cz + hz,
      name: name || "",
    });
  }
  function addColliderCircle(cx, cz, r, name) {
    colliders.push({
      minX: cx - r,
      maxX: cx + r,
      minZ: cz - r,
      maxZ: cz + r,
      cx: cx,
      cz: cz,
      r: r,
      round: true,
      name: name || "",
    });
  }
  // 旋转矩形碰撞体（建筑可以朝广场任意角度）
  function addColliderOBB(cx, cz, hx, hz, rot, name) {
    rotColliders.push({
      cx,
      cz,
      hx,
      hz,
      cos: Math.cos(rot),
      sin: Math.sin(rot),
      name: name || "",
    });
  }
  function polar(deg, r) {
    const a = deg * RAD;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  }

  function starTexture() {
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 128;
    const c = cv.getContext("2d");
    c.translate(64, 64);
    const drawStar = (R, r, fill) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5,
          rr = i % 2 ? r : R;
        const x = Math.cos(a) * rr,
          y = Math.sin(a) * rr;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    };
    drawStar(58, 26, "#2a1d2e");
    drawStar(51, 22, "#ffc94a");
    drawStar(35, 15, "#fff0a8");
    c.fillStyle = "#ffc94a";
    c.fillRect(-6, 8, 12, 12);
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    return t;
  }

  function archSignTexture() {
    const cv = document.createElement("canvas");
    cv.width = 768;
    cv.height = 192;
    const draw = function (c) {
      c.fillStyle = "#2a1d2e";
      c.fillRect(0, 0, 768, 192);
      c.fillStyle = "#ffd98a";
      c.fillRect(10, 10, 748, 172);
      c.fillStyle = "#8a5527";
      c.fillRect(20, 20, 728, 152);
      c.fillStyle = "#fff4dc";
      c.font =
        '900 92px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "rgba(30,18,30,.55)";
      c.fillText("小 偷 之 家", 388, 86);
      c.fillStyle = "#fff4dc";
      c.fillText("小 偷 之 家", 384, 80);
      c.font = '800 28px "PingFang SC", "Hiragino Sans GB", sans-serif';
      c.fillStyle = "#ffd98a";
      c.fillText(
        "T H I E F ’ S   H O U S E   ·   只 收 聪 明 的 小 孩",
        384,
        140,
      );
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
    };
    draw(cv.getContext("2d"));
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    if (TH.i18n && TH.i18n.onCanvasRedraw)
      TH.i18n.onCanvasRedraw(function () {
        draw(cv.getContext("2d"));
        t.needsUpdate = true;
      });
    return t;
  }

  function balloonTexture() {
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 64;
    const c = cv.getContext("2d");
    const cols = [
      "#ff6f91",
      "#ffd45c",
      "#3f8cff",
      "#fff4dc",
      "#2fbfa8",
      "#a06bff",
    ];
    for (let i = 0; i < 12; i++) {
      c.fillStyle = cols[i % 6];
      c.fillRect(i * 11, 0, 12, 64);
    }
    c.fillStyle = "rgba(255,214,110,.92)";
    c.fillRect(0, 24, 128, 13);
    c.fillStyle = "rgba(255,255,255,.28)";
    c.fillRect(0, 0, 128, 6);
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function clockFaceTexture() {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 256;
    const c = cv.getContext("2d");
    c.fillStyle = "#2a1d2e";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#fff8e4";
    c.beginPath();
    c.arc(128, 128, 116, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#ffc94a";
    c.lineWidth = 12;
    c.beginPath();
    c.arc(128, 128, 110, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#2a1d2e";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(128, 128, 14, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      c.lineWidth = i % 3 === 0 ? 10 : 6;
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88);
      c.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
      c.stroke();
    }
    // 指针固定指向 10:10 的经典笑脸时刻
    c.lineCap = "round";
    c.strokeStyle = "#1b1730";
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(128, 128);
    c.lineTo(
      128 + Math.cos(-Math.PI * 0.66) * 56,
      128 + Math.sin(-Math.PI * 0.66) * 56,
    );
    c.stroke();
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(128, 128);
    c.lineTo(
      128 + Math.cos(-Math.PI * 0.1) * 82,
      128 + Math.sin(-Math.PI * 0.1) * 82,
    );
    c.stroke();
    c.fillStyle = "#ffc94a";
    c.beginPath();
    c.arc(128, 128, 10, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#1b1730";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(128, 128, 10, 0, Math.PI * 2);
    c.stroke();
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }

  function textSignTexture(text, sub, bg, fg) {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 128;
    const draw = function (c) {
      c.fillStyle = "#2a1d2e";
      c.fillRect(0, 0, 512, 128);
      c.fillStyle = bg;
      c.fillRect(8, 8, 496, 112);
      c.fillStyle = "#2a1d2e";
      c.fillRect(16, 16, 480, 96);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = fg;
      c.font =
        '900 54px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
      c.fillText(text, 256, sub ? 50 : 64);
      if (sub) {
        c.font = '800 22px "PingFang SC", "Hiragino Sans GB", sans-serif';
        c.fillStyle = "#fff4dc";
        c.fillText(sub, 256, 92);
      }
    };
    draw(cv.getContext("2d"));
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    if (TH.i18n && TH.i18n.onCanvasRedraw)
      TH.i18n.onCanvasRedraw(function () {
        draw(cv.getContext("2d"));
        t.needsUpdate = true;
      });
    return t;
  }

  // ---------------- 单栋训练屋 ----------------
  const HOUSE_STYLE = {
    parkour: { wallTex: "brickWarm", gable: "#cf7f55" },
    mole: { wallTex: "brickCream", gable: "#e3c291" },
    shoot: { wallTex: "brickStone", gable: "#c4beac" },
    spot: { wallTex: "brickPink", gable: "#d59db0" },
    memory: { wallTex: "brickCream", gable: "#e3c291" },
    shop: { wallTex: "brickCream", gable: "#f0b9d9" },
    casino: { wallTex: "brickCream", gable: "#f3c0b8" },
    dealer: { wallTex: "brickCream", gable: "#cde8cf" },
  };

  function buildHouse(h) {
    const W = 8.4,
      D = 6.0,
      H = 3.5,
      F = 0.45,
      RH = 2.25,
      top = F + H;
    const st = HOUSE_STYLE[h.key];
    const g = new THREE.Group();
    g.position.set(h.x, 0, h.z);
    g.rotation.y = h.rot;
    scene.add(g);

    const trimMat = TH.colorMat(h.trim, { roughness: 0.78 });
    const darkMat = TH.colorMat(0x2a1d2e, { roughness: 0.85 });
    const plasterMat = TH.colorMat(st.gable, { roughness: 0.95 });

    // 地基与墙体
    box(g, W + 0.55, F, D + 0.55, TH.mat("stone", 6, 2), 0, F / 2, 0);
    box(g, W, H, D, TH.mat(st.wallTex, 5, 2.2), 0, F + H / 2, 0);

    // 三角山墙
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, 0);
    shape.lineTo(W / 2, 0);
    shape.lineTo(0, RH);
    shape.closePath();
    const gGeo = new THREE.ShapeGeometry(shape);
    const gf = new THREE.Mesh(gGeo, plasterMat);
    gf.position.set(0, top, D / 2 + 0.025);
    gf.castShadow = true;
    gf.receiveShadow = true;
    g.add(gf);
    const gb = new THREE.Mesh(gGeo, plasterMat);
    gb.position.set(0, top, -D / 2 - 0.025);
    gb.rotation.y = Math.PI;
    g.add(gb);

    // 屋顶两坡
    const eaveX = W / 2 + 0.5,
      eaveY = top + 0.02;
    const ang = Math.atan2(top + RH - eaveY, eaveX);
    const slopeLen = Math.hypot(eaveX, top + RH - eaveY) + 0.18;
    const roofMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.roof(h.roof), 4, 2),
      roughness: 0.92,
    });
    const roofDark = TH.colorMat(
      new THREE.Color(h.roof).multiplyScalar(0.72).getHex(),
      { roughness: 0.9 },
    );
    const slabR = box(
      g,
      slopeLen,
      0.25,
      D + 1.05,
      roofMat,
      eaveX / 2,
      (top + RH + eaveY) / 2 + 0.14,
      0,
    );
    slabR.rotation.z = -ang;
    const slabL = box(
      g,
      slopeLen,
      0.25,
      D + 1.05,
      roofMat,
      -eaveX / 2,
      (top + RH + eaveY) / 2 + 0.14,
      0,
    );
    slabL.rotation.z = ang;
    const ridge = cyl(
      g,
      0.18,
      0.18,
      D + 1.14,
      8,
      roofDark,
      0,
      top + RH + 0.24,
      0,
    );
    ridge.rotation.x = Math.PI / 2;

    // 山墙屋檐包边
    [-1, 1].forEach((s) => {
      const trim = box(
        g,
        slopeLen,
        0.13,
        0.14,
        trimMat,
        (s * eaveX) / 2,
        (top + RH + eaveY) / 2 + 0.02,
        D / 2 + 0.56,
      );
      trim.rotation.z = -s * ang;
    });
    [-1, 1].forEach((s) => {
      const trim = box(
        g,
        slopeLen,
        0.13,
        0.14,
        trimMat,
        (s * eaveX) / 2,
        (top + RH + eaveY) / 2 + 0.02,
        -D / 2 - 0.56,
      );
      trim.rotation.z = -s * ang;
    });

    // 烟囱
    if (h.key !== "shoot" && h.key !== "dealer") {
      const cx = h.key === "spot" ? W * 0.27 : -W * 0.27;
      box(
        g,
        0.82,
        1.9,
        0.82,
        TH.mat("brickWarm", 1.4, 2),
        cx,
        top + RH * 0.78,
        -D * 0.18,
      );
      box(
        g,
        1.02,
        0.2,
        1.02,
        TH.colorMat(0x6a4a43),
        cx,
        top + RH * 0.78 + 1.02,
        -D * 0.18,
      );
    }

    // 屋脊金饰
    const ridgeCap = sphere(
      g,
      0.26,
      TH.colorMat(0xffd45c, { roughness: 0.4, metalness: 0.35 }),
      0,
      top + RH + 0.42,
      D / 2 + 0.18,
      8,
      6,
    );
    ridgeCap.scale.set(1, 1, 0.8);

    // 门、门框、台阶、门垫
    const doorMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.door(h.color), 1, 1),
      roughness: 0.82,
    });
    const doorY = F + 1.07,
      doorZ = D / 2 + 0.075;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 2.14), doorMat);
    door.position.set(0, doorY, doorZ);
    g.add(door);
    box(g, 0.2, 2.42, 0.2, trimMat, -0.82, F + 1.2, D / 2 + 0.06);
    box(g, 0.2, 2.42, 0.2, trimMat, 0.82, F + 1.2, D / 2 + 0.06);
    box(g, 1.86, 0.22, 0.22, trimMat, 0, F + 2.42, D / 2 + 0.06);
    box(g, 2.45, 0.22, 1.0, TH.mat("stone", 2, 1), 0, 0.11, D / 2 + 0.48);
    const mat = box(
      g,
      1.5,
      0.035,
      0.62,
      TH.colorMat(h.color, { roughness: 1 }),
      0,
      0.235,
      D / 2 + 0.86,
    );
    mat.receiveShadow = true;
    mat.userData.dynamic = true;

    // 门廊遮阳棚
    const awnMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.awning(h.awning[0], h.awning[1]), 2, 1),
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const awning = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 1.1), awnMat);
    awning.position.set(0, 2.93, D / 2 + 0.54);
    awning.rotation.x = -Math.PI / 2 + 0.42;
    awning.castShadow = true;
    g.add(awning);
    box(g, 2.96, 0.08, 0.1, trimMat, 0, 2.72, D / 2 + 0.08);
    box(g, 0.08, 0.08, 1.02, darkMat, -1.36, 2.98, D / 2 + 0.5).rotation.x =
      0.32;
    box(g, 0.08, 0.08, 1.02, darkMat, 1.36, 2.98, D / 2 + 0.5).rotation.x =
      0.32;

    // 招牌
    const signY = top - 0.58;
    box(g, 4.1, 1.3, 0.14, darkMat, 0, signY, D / 2 + 0.02);
    const signMat = new THREE.MeshBasicMaterial({
      map: TH.getTex(TH.textures.sign(h), 1, 1),
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.92, 1.144), signMat);
    sign.position.set(0, signY, D / 2 + 0.1);
    g.add(sign);

    // 两侧窗户
    const winMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.window(h.color, true), 1, 1),
      roughness: 0.65,
      emissive: 0x3a2410,
      emissiveIntensity: 0.25,
    });
    [-1, 1].forEach((s) => {
      const wx = s * 2.72,
        wy = 1.98;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.22), winMat);
      win.position.set(wx, wy, D / 2 + 0.07);
      g.add(win);
      box(g, 1.46, 0.15, 0.18, trimMat, wx, wy + 0.68, D / 2 + 0.06);
      box(g, 1.46, 0.15, 0.18, trimMat, wx, wy - 0.68, D / 2 + 0.06);
      box(g, 0.15, 1.45, 0.18, trimMat, wx - 0.68, wy, D / 2 + 0.06);
      box(g, 0.15, 1.45, 0.18, trimMat, wx + 0.68, wy, D / 2 + 0.06);
      box(
        g,
        1.62,
        0.14,
        0.36,
        TH.mat("stone", 1, 1),
        wx,
        wy - 0.78,
        D / 2 + 0.16,
      );
      if (
        h.key === "mole" ||
        h.key === "spot" ||
        h.key === "memory" ||
        h.key === "shop" ||
        h.key === "dealer"
      ) {
        box(
          g,
          1.3,
          0.28,
          0.32,
          TH.mat("terracotta", 2, 1),
          wx,
          wy - 1.02,
          D / 2 + 0.26,
        );
        const flowerCols =
          h.key === "spot"
            ? [0xc98bff, 0xffd45c, 0xff8fb3]
            : h.key === "memory"
              ? [0xff6f91, 0xffd45c, 0xffffff]
              : h.key === "shop"
                ? [0xff8fb3, 0xffd45c, 0xffffff]
                : h.key === "dealer"
                  ? [0x2fa84f, 0xfff1d0, 0xffd45c]
                  : [0xff8a3d, 0xffd45c, 0xff5a5f];
        for (let i = 0; i < 4; i++) {
          const fx = wx - 0.45 + i * 0.3;
          box(
            g,
            0.06,
            0.16,
            0.06,
            TH.colorMat(0x3f9949),
            fx,
            wy - 0.82,
            D / 2 + 0.27,
          );
          sphere(
            g,
            0.09,
            TH.colorMat(flowerCols[i % 3], { roughness: 0.8 }),
            fx,
            wy - 0.72,
            D / 2 + 0.29,
            6,
            5,
          );
        }
      }
    });

    // 门边壁灯
    box(g, 0.1, 0.1, 0.34, darkMat, 1.28, 2.62, D / 2 + 0.16);
    const lampGlow = new THREE.MeshStandardMaterial({
      color: 0xffe4a6,
      emissive: 0xffb347,
      emissiveIntensity: 0.95,
      roughness: 0.4,
    });
    box(g, 0.26, 0.34, 0.26, lampGlow, 1.28, 2.44, D / 2 + 0.36);
    box(g, 0.34, 0.08, 0.34, darkMat, 1.28, 2.65, D / 2 + 0.36);

    // 门口花盆
    [-1.62, 1.62].forEach((sx) => {
      cyl(
        g,
        0.3,
        0.22,
        0.42,
        8,
        TH.mat("terracotta", 1, 1),
        sx,
        0.3 + F,
        D / 2 + 0.42,
      );
      sphere(
        g,
        0.32,
        TH.colorMat(0x4aa657, { roughness: 0.95 }),
        sx,
        0.88 + F,
        D / 2 + 0.42,
        8,
        6,
      ).scale.set(1, 0.8, 1);
      sphere(
        g,
        0.13,
        TH.colorMat(h.color, { roughness: 0.8 }),
        sx - 0.12,
        1.08 + F,
        D / 2 + 0.45,
        6,
        5,
      );
      sphere(
        g,
        0.1,
        TH.colorMat(0xffd45c, { roughness: 0.8 }),
        sx + 0.14,
        1.02 + F,
        D / 2 + 0.55,
        6,
        5,
      );
    });

    // 门边小木箱
    box(
      g,
      0.7,
      0.5,
      0.5,
      TH.mat("crate", 1, 1),
      -3.1,
      0.68,
      D / 2 + 0.36,
    ).rotation.y = 0.18;
    box(
      g,
      0.52,
      0.42,
      0.46,
      TH.mat("crate", 1, 1),
      3.05,
      0.64,
      D / 2 + 0.4,
    ).rotation.y = -0.22;

    // 4S 店专属：窗下迷你展车 + 门口顶棚灯带
    if (h.key === "dealer") {
      const showCols = [0xfff1d0, 0xff3d4f];
      [-2.72, 2.72].forEach((wx, wi) => {
        box(
          g,
          1.5,
          0.16,
          0.46,
          TH.mat("stone", 1, 1),
          wx,
          0.56 + F,
          D / 2 + 0.4,
        );
        const cBody = TH.colorMat(showCols[wi], {
          roughness: 0.3,
          metalness: 0.3,
        });
        box(g, 1.02, 0.22, 0.38, cBody, wx, 0.86 + F, D / 2 + 0.42);
        box(
          g,
          0.56,
          0.2,
          0.32,
          TH.colorMat(0x27406b, { roughness: 0.2, metalness: 0.35 }),
          wx - 0.04,
          1.06 + F,
          D / 2 + 0.42,
        );
        [-0.3, 0.32].forEach((ox) => {
          const wh = cyl(
            g,
            0.13,
            0.13,
            0.08,
            10,
            TH.colorMat(0x22232e, { roughness: 0.9 }),
            wx + ox,
            0.74 + F,
            D / 2 + 0.62,
          );
          wh.rotation.x = Math.PI / 2;
        });
        box(
          g,
          0.24,
          0.06,
          0.04,
          new THREE.MeshStandardMaterial({
            color: 0xfff3c4,
            emissive: 0xffe08a,
            emissiveIntensity: 1.1,
          }),
          wx - 0.3,
          0.87 + F,
          D / 2 + 0.63,
          false,
        );
      });
      // 车顶「极速 4S」霓虹灯牌
      const neonM = new THREE.MeshStandardMaterial({
        color: 0x6fe08a,
        emissive: 0x2fa84f,
        emissiveIntensity: 1.15,
        roughness: 0.4,
      });
      box(g, 3.4, 0.16, 0.16, neonM, 0, top + RH + 0.5, 0, false);
      box(g, 0.16, 0.52, 0.16, neonM, -1.5, top + RH + 0.28, 0, false);
      box(g, 0.16, 0.52, 0.16, neonM, 1.5, top + RH + 0.28, 0, false);
    }

    // 完成徽章：悬浮金星
    const starMat = new THREE.SpriteMaterial({
      map: starTexture(),
      transparent: true,
      depthTest: true,
    });
    const star = new THREE.Sprite(starMat);
    star.position.set(0, top + RH + 1.05, 0.2);
    star.scale.set(1.35, 1.35, 1);
    star.visible = false;
    g.add(star);

    // 计算世界坐标：门触发点、返回出生点
    const cosR = Math.cos(h.rot),
      sinR = Math.sin(h.rot);
    const localToWorld = (lx, lz) => ({
      x: h.x + lx * cosR + lz * sinR,
      z: h.z - lx * sinR + lz * cosR,
    });
    const trig = localToWorld(0, D / 2 + 1.15);
    const spawn = localToWorld(0, D / 2 + 3.2);
    const outwardYaw = h.rot + Math.PI;
    addColliderOBB(h.x, h.z, W / 2 + 0.5, D / 2 + 0.62, h.rot, h.key);

    return {
      def: h,
      group: g,
      trig,
      spawn,
      spawnYaw: ((outwardYaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
      star,
      mat,
      top,
      W,
      D,
      H,
    };
  }

  // ---------------- 4S 店门口展车坪 ----------------
  function buildDealerLot(h) {
    const cosR = Math.cos(h.rot),
      sinR = Math.sin(h.rot);
    const toW = (lx, lz) => ({
      x: h.x + lx * cosR + lz * sinR,
      z: h.z - lx * sinR + lz * cosR,
    });
    const c = toW(0, 6.2);
    const pad = new THREE.Group();
    pad.position.set(c.x, 0, c.z);
    pad.rotation.y = h.rot;
    scene.add(pad);
    const padToW = (lx, lz) => ({
      x: c.x + lx * cosR + lz * sinR,
      z: c.z - lx * sinR + lz * cosR,
    });
    box(pad, 12.6, 0.06, 6.4, TH.mat("stone", 4, 2), 0, 0.03, 0, false);
    box(
      pad,
      11.8,
      0.04,
      5.6,
      TH.mat("plazaGrand", 3, 2, { roughness: 0.85 }),
      0,
      0.07,
      0,
      false,
    );
    // 车位白线
    const lineMat = TH.colorMat(0xf4f7fb, {
      roughness: 0.8,
      emissive: 0x30363c,
      emissiveIntensity: 0.25,
    });
    [-5.85, -1.95, 1.95, 5.85].forEach((lx) =>
      box(pad, 0.12, 0.02, 4.9, lineMat, lx, 0.095, 0.35, false),
    );
    [-5.85, -1.95, 1.95, 5.85].forEach((lx) =>
      box(pad, 3.9, 0.02, 0.12, lineMat, lx, 0.095, -2.05, false),
    );
    [-5.85, -1.95, 1.95, 5.85].forEach((lx) =>
      box(pad, 3.9, 0.02, 0.12, lineMat, lx, 0.095, 2.75, false),
    );
    // 两辆展车（右侧烈焰涂装超跑，左侧晴空蓝轿跑）
    [
      { id: "car3", skin: "stock", lx: -3.9, yaw: 0.07 },
      { id: "sport1", skin: "flame", lx: 3.9, yaw: -0.07 },
    ].forEach((d) => {
      const def = TH.getVehicle(d.id);
      if (!def) return;
      const car = buildVehicleMesh(def, d.skin);
      car.position.set(d.lx, 0.09, 0.35);
      car.rotation.y = d.yaw;
      pad.add(car);
      const w = padToW(d.lx, 0.35);
      addColliderOBB(w.x, w.z, 1.05, 2.15, h.rot + d.yaw, "displaycar");
    });
    // 展车坪招牌
    const sg = new THREE.Group();
    sg.position.set(-5.0, 0, 2.3);
    sg.rotation.y = 0.32;
    pad.add(sg);
    [-0.95, 0.95].forEach((sx) =>
      box(
        sg,
        0.12,
        2.15,
        0.12,
        TH.colorMat(0x1a5a2c, { roughness: 0.6 }),
        sx,
        1.08,
        0,
      ),
    );
    box(
      sg,
      2.5,
      0.92,
      0.12,
      TH.colorMat(0x123a22, { roughness: 0.6 }),
      0,
      2.02,
      0,
    );
    const sm = new THREE.MeshBasicMaterial({
      map: textSignTexture(
        "极速 4S 车行",
        "现车展示 · 进店选车",
        "#1a6b30",
        "#fff4dc",
      ),
    });
    [0.066, -0.066].forEach((zz, i) => {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 0.82), sm);
      f.position.set(0, 2.02, zz);
      if (i) f.rotation.y = Math.PI;
      sg.add(f);
    });
    const sw = padToW(-5.0, 2.3);
    addColliderCircle(sw.x, sw.z, 1.05, "dealersign");
    // 展车坪四角小灯柱
    [
      [-5.9, -2.6],
      [5.9, -2.6],
      [-5.9, 2.7],
      [5.9, 2.7],
    ].forEach((p) => {
      const w = padToW(p[0], p[1]);
      cyl(
        scene,
        0.09,
        0.12,
        0.9,
        6,
        TH.colorMat(0x2e3148, { roughness: 0.6 }),
        w.x,
        0.45 + 0.06,
        w.z,
      );
      const bulb = sphere(
        scene,
        0.14,
        new THREE.MeshStandardMaterial({
          color: 0xd6ffe2,
          emissive: 0x2fa84f,
          emissiveIntensity: 0.9,
          roughness: 0.4,
        }),
        w.x,
        0.98 + 0.06,
        w.z,
        8,
        6,
      );
      bulb.castShadow = false;
    });
  }

  // ---------------- 载具建模（自行车 / 汽车 / 跑车 + 皮肤） ----------------
  function tube(parent, a, b, r, mat, seg) {
    const va = new THREE.Vector3(a[0], a[1], a[2]),
      vb = new THREE.Vector3(b[0], b[1], b[2]);
    const d = vb.clone().sub(va),
      len = d.length() || 0.001;
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, len, seg || 6),
      mat,
    );
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    m.castShadow = true;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }

  function buildVehicleMesh(def, skinId) {
    const skin = TH.getVehicleSkin(skinId || "stock");
    const type = def.type;
    const root = new THREE.Group();
    root.userData.dynamic = true;
    const wheels = [];
    root.userData.wheels = wheels;

    const bodyHex = skin.body || def.body || "#3f8cff";
    const accentHex = skin.accent || def.accent || "#ffffff";
    const darkHex = skin.dark || def.dark || "#22304a";
    const metal = Math.min(0.45, skin.metal || 0.12);
    const gloss = skin.rough ? Math.max(0.12, Math.min(0.9, skin.rough)) : 0.36;
    const bodyOpts = { roughness: gloss, metalness: metal };
    if (skin.metal && skin.metal >= 0.5) {
      bodyOpts.emissive = new THREE.Color(bodyHex).multiplyScalar(0.24);
      bodyOpts.emissiveIntensity = 0.5;
    }
    if (skin.emissive && skin.glow) {
      bodyOpts.emissive = new THREE.Color(skin.glow);
      bodyOpts.emissiveIntensity = 0.28;
    }
    const bodyMat = TH.colorMat(bodyHex, bodyOpts);
    const accentMat = TH.colorMat(accentHex, {
      roughness: Math.min(0.6, gloss + 0.1),
      metalness: Math.min(0.35, metal),
    });
    const darkMat = TH.colorMat(darkHex, { roughness: 0.72, metalness: 0.1 });
    const trimMat = TH.colorMat(0x2a2c3a, { roughness: 0.65, metalness: 0.15 });
    const tireMat = TH.colorMat(0x1e1f28, { roughness: 0.95 });
    const hubMat = TH.colorMat(
      skin.metal && skin.metal >= 0.8 ? 0xf2f6ff : 0xd8dde8,
      { roughness: 0.35, metalness: 0.35 },
    );
    const glassMat = TH.colorMat(0x27406b, {
      roughness: 0.16,
      metalness: 0.4,
      emissive: 0x16294a,
      emissiveIntensity: 0.35,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffe08a,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff6a5a,
      emissive: 0xff3b30,
      emissiveIntensity: 1.05,
      roughness: 0.35,
    });
    const glowMat = skin.glow
      ? new THREE.MeshStandardMaterial({
          color: skin.glow,
          emissive: skin.glow,
          emissiveIntensity: 1.0,
          roughness: 0.35,
        })
      : null;
    const goldMat = TH.colorMat(0xffd45c, { roughness: 0.35, metalness: 0.4 });
    const whiteMat = TH.colorMat(0xffffff, { roughness: 0.55 });
    const pinkMat = TH.colorMat(0xffc2da, { roughness: 0.55 });
    const seatMat = TH.colorMat(0x3a2a22, { roughness: 0.85 });

    const addWheel = (x, y, z, r, w, hubM) => {
      const wg = new THREE.Group();
      wg.userData.dynamic = true;
      root.add(wg);
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(r - 0.085, 0.085, 8, 20),
        tireMat,
      );
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      tire.receiveShadow = true;
      wg.add(tire);
      const hub = cyl(wg, r * 0.56, r * 0.56, w, 12, hubM || hubMat, 0, 0, 0);
      hub.rotation.z = Math.PI / 2;
      const cap = cyl(wg, r * 0.24, r * 0.24, w + 0.04, 8, accentMat, 0, 0, 0);
      cap.rotation.z = Math.PI / 2;
      for (let i = 0; i < 4; i++) {
        const sp = box(
          wg,
          w * 0.5,
          (r - 0.11) * 2,
          0.055,
          trimMat,
          0,
          0,
          0,
          false,
        );
        sp.rotation.x = (i * Math.PI) / 4;
      }
      mergeRigid(wg);
      wg.position.set(x, y, z);
      wheels.push({ o: wg, r: r });
      return wg;
    };
    // 车身皮肤花纹（车底氛围光 / 彩虹条 / 迷彩 / 火焰拉花 / 樱花瓣）
    const skinDeco = (halfW, z0, z1, y) => {
      if (glowMat) {
        box(
          root,
          0.06,
          0.05,
          z1 - z0,
          glowMat,
          halfW + 0.012,
          y,
          (z0 + z1) / 2,
          false,
        );
        box(
          root,
          0.06,
          0.05,
          z1 - z0,
          glowMat,
          -halfW - 0.012,
          y,
          (z0 + z1) / 2,
          false,
        );
        box(root, halfW * 1.4, 0.04, 0.9, glowMat, 0, y - 0.06, 0.9, false);
      }
      if (skin.rainbow) {
        const rb = [0xff5a7a, 0xff9a4a, 0xffe45c, 0x6fe08a, 0x5fb8ff, 0xb07aff];
        for (let i = 0; i < 6; i++) {
          const zz = z0 + ((z1 - z0) * (i + 0.5)) / 6,
            len = (z1 - z0) / 6 - 0.06;
          const m = TH.colorMat(rb[i], {
            roughness: 0.4,
            emissive: rb[i],
            emissiveIntensity: 0.35,
          });
          box(root, 0.05, 0.16, len, m, halfW + 0.014, y + 0.18, zz, false);
          box(root, 0.05, 0.16, len, m, -halfW - 0.014, y + 0.18, zz, false);
          box(root, 0.34, 0.03, len * 0.7, m, 0, y + 0.5, zz, false);
        }
      }
      if (skin.camo) {
        const c1 = TH.colorMat(0x3c552c, { roughness: 0.92 }),
          c2 = TH.colorMat(0x8a7a44, { roughness: 0.92 }),
          c3 = TH.colorMat(0x2c3a22, { roughness: 0.92 });
        const ms = [c1, c2, c3];
        for (let i = 0; i < 6; i++) {
          [-1, 1].forEach((sx) => {
            const p = box(
              root,
              0.045,
              0.2,
              0.42,
              ms[(i + (sx > 0 ? 1 : 0)) % 3],
              sx * (halfW + 0.01),
              y + 0.12 + (i % 3) * 0.09,
              z0 + 0.4 + (i * (z1 - z0 - 0.9)) / 5,
              false,
            );
            p.rotation.x = i % 2 ? 0.35 : -0.3;
          });
        }
      }
      if (skin.flame) {
        const f1 = TH.colorMat(0xffd23f, {
          roughness: 0.4,
          emissive: 0xff7a1a,
          emissiveIntensity: 0.4,
        });
        const f2 = TH.colorMat(0xffe98a, {
          roughness: 0.4,
          emissive: 0xffb02a,
          emissiveIntensity: 0.35,
        });
        for (let i = 0; i < 4; i++) {
          [-1, 1].forEach((sx) => {
            const zz = z0 + 0.5 + (i * (z1 - z0 - 1.0)) / 3;
            const a = box(
              root,
              0.05,
              0.09,
              0.72,
              f1,
              sx * (halfW + 0.012),
              y + 0.2 + i * 0.02,
              zz,
              false,
            );
            a.rotation.x = 0.42;
            const b = box(
              root,
              0.05,
              0.07,
              0.46,
              f2,
              sx * (halfW + 0.02),
              y + 0.27 + i * 0.02,
              zz + 0.12,
              false,
            );
            b.rotation.x = 0.42;
          });
        }
      }
      if (skin.id === "sakura") {
        for (let i = 0; i < 5; i++) {
          [-1, 1].forEach((sx) => {
            sphere(
              root,
              0.055,
              i % 2 ? pinkMat : whiteMat,
              sx * (halfW + 0.02),
              y + 0.16 + (i % 3) * 0.08,
              z0 + 0.45 + (i * (z1 - z0 - 0.9)) / 4,
              6,
              5,
            ).castShadow = false;
          });
        }
      }
    };

    if (type === "bike") {
      const R = [0, 0.44, -0.66],
        F = [0, 0.44, 0.68],
        B = [0, 0.36, -0.06],
        S = [0, 0.92, -0.36],
        H = [0, 0.98, 0.42],
        H2 = [0, 0.74, 0.5];
      tube(root, R, B, 0.045, bodyMat);
      tube(root, B, F, 0.05, bodyMat);
      tube(root, B, S, 0.045, bodyMat);
      tube(root, S, H, 0.05, bodyMat);
      tube(root, H, H2, 0.06, accentMat);
      tube(root, F, H2, 0.04, accentMat);
      tube(root, R, S, 0.035, bodyMat);
      // 链轮 / 曲柄 / 脚踏
      const cr = cyl(root, 0.11, 0.11, 0.05, 10, trimMat, 0.05, 0.36, -0.06);
      cr.rotation.z = Math.PI / 2;
      tube(root, [0.09, 0.36, -0.06], [0.11, 0.24, 0.08], 0.02, trimMat, 5);
      tube(root, [-0.09, 0.36, -0.06], [-0.11, 0.48, -0.2], 0.02, trimMat, 5);
      box(root, 0.12, 0.035, 0.09, trimMat, 0.13, 0.24, 0.08);
      box(root, 0.12, 0.035, 0.09, trimMat, -0.13, 0.48, -0.2);
      // 车座 + 座管
      tube(root, S, [0, 0.96, -0.4], 0.03, trimMat, 5);
      box(root, 0.18, 0.07, 0.32, seatMat, 0, 0.99, -0.42);
      // 车把 + 把套
      tube(root, H, [0, 1.11, 0.41], 0.04, accentMat, 6);
      tube(root, [-0.3, 1.13, 0.4], [0.3, 1.13, 0.4], 0.032, trimMat, 6);
      box(root, 0.06, 0.07, 0.16, seatMat, -0.33, 1.13, 0.42);
      box(root, 0.06, 0.07, 0.16, seatMat, 0.33, 1.13, 0.42);
      // 前车篮 + 小黄鸭 / 车铃
      const basketMat = TH.colorMat(0xd9a45a, { roughness: 0.85 });
      box(root, 0.34, 0.2, 0.26, basketMat, 0, 0.88, 0.74);
      box(
        root,
        0.28,
        0.04,
        0.2,
        TH.colorMat(0x8a5a30, { roughness: 0.9 }),
        0,
        0.985,
        0.74,
        false,
      );
      if (def.id === "bike1") {
        sphere(
          root,
          0.085,
          TH.colorMat(0xffd23f, { roughness: 0.55 }),
          0.05,
          1.04,
          0.78,
          8,
          6,
        );
        sphere(
          root,
          0.06,
          TH.colorMat(0xffd23f, { roughness: 0.55 }),
          -0.04,
          1.11,
          0.74,
          8,
          6,
        );
        const bk = cone(
          root,
          0.03,
          0.08,
          5,
          TH.colorMat(0xff8a3d, { roughness: 0.6 }),
          -0.12,
          1.1,
          0.74,
          false,
        );
        bk.rotation.z = Math.PI / 2;
      } else {
        sphere(root, 0.07, goldMat, 0.2, 1.19, 0.4, 8, 6);
      }
      box(root, 0.07, 0.05, 0.04, tailMat, 0, 0.86, -0.54, false);
      if (skin.glow) {
        const gt = cyl(root, 0.05, 0.05, 0.36, 6, glowMat, 0, 0.36, 0.0);
        gt.rotation.z = Math.PI / 2;
      }
      addWheel(0, 0.44, 0.68, 0.44, 0.09);
      addWheel(0, 0.44, -0.66, 0.44, 0.09);
      mergeRigid(root);
      return root;
    }

    if (type === "car") {
      const openTop = def.id === "car4";
      const patterned = !!(
        skin.rainbow ||
        skin.camo ||
        skin.flame ||
        skin.id === "sakura"
      );
      box(root, 1.74, 0.26, 3.72, darkMat, 0, 0.42, 0);
      box(root, 1.78, 0.5, 3.8, bodyMat, 0, 0.72, 0);
      box(root, 1.66, 0.12, 0.98, bodyMat, 0, 1.03, 1.22);
      box(root, 1.66, 0.14, 0.56, bodyMat, 0, 1.04, -1.52);
      if (!openTop) {
        box(root, 1.56, 0.5, 1.86, bodyMat, 0, 1.16, -0.22);
        box(root, 1.44, 0.12, 1.56, bodyMat, 0, 1.45, -0.28);
        const ws = box(root, 1.5, 0.06, 0.8, glassMat, 0, 1.22, 0.8);
        ws.rotation.x = 0.62;
        const rw = box(root, 1.5, 0.06, 0.62, glassMat, 0, 1.2, -1.13);
        rw.rotation.x = -0.7;
        [-1, 1].forEach((sx) => {
          box(root, 0.04, 0.32, 1.26, glassMat, sx * 0.775, 1.24, -0.26);
          box(root, 0.05, 0.5, 0.08, accentMat, sx * 0.785, 1.16, -0.24);
        });
        // 车顶独角兽角
        if (skin.rainbow) cone(root, 0.09, 0.44, 8, goldMat, 0, 1.72, 0.1);
      } else {
        // 敞篷：低车身 + 座椅 + 小挡风玻璃 + 尾丝带
        box(root, 1.6, 0.22, 1.92, bodyMat, 0, 1.0, -0.24);
        box(root, 1.3, 0.06, 1.5, seatMat, 0, 1.1, -0.34);
        [-0.36, 0.36].forEach((sx) => {
          box(root, 0.5, 0.24, 0.5, accentMat, sx, 1.16, -0.08);
          box(root, 0.5, 0.42, 0.12, accentMat, sx, 1.32, -0.4);
          box(root, 0.34, 0.12, 0.2, bodyMat, sx, 1.42, -0.44);
        });
        const ws2 = box(root, 1.46, 0.05, 0.62, glassMat, 0, 1.26, 0.54);
        ws2.rotation.x = 0.7;
        box(root, 1.56, 0.05, 0.07, accentMat, 0, 1.45, 0.33);
        [-1, 1].forEach((sx) =>
          box(root, 0.07, 0.42, 0.07, darkMat, sx * 0.74, 1.24, 0.5),
        );
        // 车尾飘带
        const rb1 = box(root, 0.16, 0.34, 0.05, accentMat, -0.3, 1.0, -1.92);
        rb1.rotation.x = -0.5;
        const rb2 = box(root, 0.16, 0.3, 0.05, accentMat, 0.32, 0.98, -1.9);
        rb2.rotation.x = -0.42;
        box(root, 0.34, 0.12, 0.12, accentMat, 0, 1.12, -1.88);
      }
      // 保险杠 / 格栅 / 车灯 / 后视镜 / 侧裙
      box(root, 1.86, 0.2, 0.18, trimMat, 0, 0.52, 1.94);
      box(root, 1.86, 0.2, 0.18, trimMat, 0, 0.52, -1.94);
      box(root, 0.84, 0.18, 0.06, trimMat, 0, 0.76, 1.92);
      box(root, 0.84, 0.05, 0.07, accentMat, 0, 0.77, 1.93, false);
      [-1, 1].forEach((sx) => {
        box(root, 0.34, 0.15, 0.06, headMat, sx * 0.62, 0.83, 1.92, false);
        box(root, 0.36, 0.14, 0.06, tailMat, sx * 0.62, 0.85, -1.92, false);
        box(root, 0.06, 0.12, 2.2, darkMat, sx * 0.9, 0.46, 0);
        box(root, 0.14, 0.08, 0.2, bodyMat, sx * 0.94, 1.06, 0.64);
        box(root, 0.03, 0.06, 3.3, accentMat, sx * 0.9, 0.8, 0);
      });
      if (!patterned) {
        box(root, 0.34, 0.02, 0.96, accentMat, 0, 1.1, 1.22);
        box(root, 0.34, 0.02, 1.8, accentMat, 0, 0.985, 0.6);
        if (!openTop) box(root, 0.34, 0.02, 1.5, accentMat, 0, 1.52, -0.28);
        box(root, 0.34, 0.02, 0.54, accentMat, 0, 1.12, -1.5);
      }
      if (def.id === "car6") {
        // 车头金色立标
        sphere(root, 0.09, goldMat, 0, 1.12, 1.66, 8, 6);
        const fd = box(root, 0.07, 0.18, 0.03, goldMat, 0, 1.22, 1.66, false);
        fd.rotation.x = -0.3;
      }
      skinDeco(0.895, -1.7, 1.7, 0.5);
      addWheel(0.86, 0.36, 1.22, 0.36, 0.22);
      addWheel(-0.86, 0.36, 1.22, 0.36, 0.22);
      addWheel(0.86, 0.36, -1.22, 0.36, 0.22);
      addWheel(-0.86, 0.36, -1.22, 0.36, 0.22);
      mergeRigid(root);
      root.scale.setScalar(0.66);
      return root;
    }

    // 超级跑车：低矮楔形车身 + 大尾翼
    const pat2 = !!(
      skin.rainbow ||
      skin.camo ||
      skin.flame ||
      skin.id === "sakura"
    );
    box(root, 1.86, 0.34, 3.9, bodyMat, 0, 0.5, 0);
    const nose = box(root, 1.7, 0.22, 1.0, bodyMat, 0, 0.72, 1.42);
    nose.rotation.x = 0.15;
    box(root, 1.9, 0.07, 0.44, trimMat, 0, 0.33, 1.76);
    box(root, 1.8, 0.2, 1.6, bodyMat, 0, 0.79, -1.1);
    // 座舱 + 风挡
    box(root, 1.26, 0.28, 1.0, glassMat, 0, 0.94, -0.02);
    box(root, 1.2, 0.08, 0.7, bodyMat, 0, 1.1, -0.3);
    const ws3 = box(root, 1.3, 0.06, 0.86, glassMat, 0, 0.94, 0.58);
    ws3.rotation.x = 0.95;
    // 尾翼 + 支架
    [-0.55, 0.55].forEach((sx) =>
      box(root, 0.07, 0.28, 0.16, trimMat, sx, 1.02, -1.86),
    );
    box(root, 1.86, 0.07, 0.46, darkMat, 0, 1.19, -1.9);
    [-0.93, 0.93].forEach((sx) =>
      box(root, 0.05, 0.22, 0.52, accentMat, sx, 1.17, -1.9),
    );
    // 侧裙 / 腰线 / 排气 / 灯组
    [-1, 1].forEach((sx) => {
      box(root, 0.07, 0.14, 2.6, trimMat, sx * 0.95, 0.34, 0);
      box(root, 0.04, 0.08, 3.4, accentMat, sx * 0.945, 0.64, 0);
      box(root, 0.4, 0.07, 0.06, headMat, sx * 0.6, 0.68, 1.9, false);
      const ex = cyl(
        root,
        0.07,
        0.07,
        0.24,
        8,
        trimMat,
        sx * 0.42,
        0.44,
        -1.98,
      );
      ex.rotation.x = Math.PI / 2;
    });
    box(root, 1.5, 0.07, 0.05, tailMat, 0, 0.82, -1.96, false);
    box(root, 0.9, 0.05, 0.06, trimMat, 0, 0.6, 1.93);
    if (!pat2) {
      const hd = box(root, 0.36, 0.02, 0.96, accentMat, 0, 0.865, 1.4);
      hd.rotation.x = 0.15;
      box(root, 0.36, 0.02, 3.3, accentMat, 0, 0.675, 0.0);
      box(root, 0.36, 0.02, 1.4, accentMat, 0, 0.895, -1.1);
    }
    if (skin.rainbow) cone(root, 0.09, 0.42, 8, goldMat, 0, 1.36, -0.3);
    skinDeco(0.93, -1.8, 1.8, 0.38);
    addWheel(0.88, 0.4, 1.28, 0.4, 0.26);
    addWheel(-0.88, 0.4, 1.28, 0.4, 0.26);
    addWheel(0.88, 0.4, -1.28, 0.4, 0.26);
    addWheel(-0.88, 0.4, -1.28, 0.4, 0.26);
    mergeRigid(root);
    root.scale.setScalar(0.64);
    return root;
  }

  function rebuildVehMesh() {
    if (vehMesh) {
      if (vehMesh.parent) vehMesh.parent.remove(vehMesh);
      vehMesh.traverse((o) => {
        if (o.isMesh && o.geometry) o.geometry.dispose();
      });
      vehMesh = null;
    }
    const def = TH.getVehicle(vehState.id);
    if (!def || !scene) return;
    vehMesh = buildVehicleMesh(def, vehState.skin);
    vehMesh.visible = false;
    scene.add(vehMesh);
  }
  function setVehicle(id, skinId, owned) {
    const def = TH.getVehicle(id);
    if (!def) {
      vehState.id = "";
      if (vehMesh && vehMesh.parent) vehMesh.parent.remove(vehMesh);
      vehMesh = null;
      if (mounted) dismountSilent();
    } else {
      const changed =
        vehState.id !== id ||
        vehState.skin !== TH.getVehicleSkin(skinId || "stock").id;
      vehState.id = id;
      vehState.skin = TH.getVehicleSkin(skinId || "stock").id;
      if (inited && (changed || !vehMesh)) rebuildVehMesh();
    }
    return vehicleState();
  }
  function vehicleState() {
    const def = TH.getVehicle(vehState.id);
    return {
      id: vehState.id,
      skin: vehState.skin,
      mounted: mounted,
      type: def ? def.type : "",
      mult: def ? def.mult : 0,
      speed: def ? +(WALK_SPEED * def.mult).toFixed(2) : 0,
      runSpeed: RUN_SPEED,
      walkSpeed: WALK_SPEED,
      radius: mountedRadius(),
      run: !!(runKey || runToggle),
      mesh: !!vehMesh,
      meshVisible: !!(vehMesh && vehMesh.visible),
      wheels:
        vehMesh && vehMesh.userData.wheels ? vehMesh.userData.wheels.length : 0,
      x: vehMesh ? +vehMesh.position.x.toFixed(2) : null,
      z: vehMesh ? +vehMesh.position.z.toFixed(2) : null,
      yaw: +vehYaw.toFixed(3),
    };
  }
  function dismountSilent() {
    mounted = false;
    runToggle = false;
    runKey = false;
    if (vehMesh) vehMesh.visible = false;
  }
  function dismount() {
    if (!mounted) return false;
    dismountSilent();
    if (camera && mode === "explore") updateCamera(0);
    return true;
  }
  function toggleVehicle() {
    if (!inited || mode !== "explore" || ride)
      return { ok: false, reason: "busy" };
    if (mounted) {
      dismount();
      return { ok: true, mounted: false };
    }
    if (pickAnim) return { ok: false, reason: "busy" };
    const def = TH.getVehicle(vehState.id);
    if (!def || !vehMesh) return { ok: false, reason: "none" };
    if (sitState) standUp(true);
    if (perch) fountainDismount();
    mounted = true;
    vehYaw = yaw + Math.PI;
    playerMoving = false;
    if (pet) pet.group.visible = true;
    updateCamera(0);
    return {
      ok: true,
      mounted: true,
      id: vehState.id,
      type: def.type,
      mult: def.mult,
    };
  }

  // ---------------- 4S 店展车预览舞台（共享主 WebGLRenderer，独立场景） ----------------
  const VehicleStage = (function () {
    let r = null,
      sc = null,
      cam = null,
      holder = null,
      mesh = null,
      defId = "",
      skinId = "stock";
    let t = 0,
      inited = false,
      fitR = 2.9,
      fitY = 1.0,
      fitZoom = 1.06,
      offX = 0,
      offY = 0;
    const dir = new THREE.Vector3(0.5, 0.34, 0.8).normalize();
    function frame() {
      if (!cam) return;
      const aspect = cam.aspect || 16 / 9;
      const vHalf = Math.tan((cam.fov * Math.PI) / 180 / 2),
        hHalf = vHalf * aspect;
      const dist = (fitR / Math.min(vHalf * 0.86, hHalf)) * fitZoom;
      cam.position.copy(dir).multiplyScalar(dist);
      cam.position.y = Math.max(cam.position.y, fitY + 0.85);
      cam.lookAt(0, fitY, 0);
    }
    function init(rr) {
      if (inited) return;
      inited = true;
      r = rr;
      sc = new THREE.Scene();
      sc.background = new THREE.Color(0xeaf6ee);
      cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 90);
      sc.add(new THREE.HemisphereLight(0xffffff, 0xf2e4cf, 0.95));
      const key = new THREE.DirectionalLight(0xfff1d6, 1.05);
      key.position.set(5, 8, 6);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 32;
      key.shadow.camera.left = -6;
      key.shadow.camera.right = 6;
      key.shadow.camera.top = 6;
      key.shadow.camera.bottom = -6;
      sc.add(key);
      const rim = new THREE.PointLight(0x8fdcff, 0.7, 18);
      rim.position.set(-4.5, 3.2, -2);
      sc.add(rim);
      const warm = new THREE.PointLight(0xffc27a, 0.55, 18);
      warm.position.set(4.5, 2.4, -3);
      sc.add(warm);
      const cv = document.createElement("canvas");
      cv.width = 1024;
      cv.height = 560;
      const drawWall = function (c) {
        const g = c.createLinearGradient(0, 0, 0, 560);
        g.addColorStop(0, "#bfe6ff");
        g.addColorStop(0.42, "#eaf7ff");
        g.addColorStop(0.62, "#fff6e2");
        g.addColorStop(1, "#ffe7c4");
        c.fillStyle = g;
        c.fillRect(0, 0, 1024, 560);
        c.fillStyle = "rgba(255,255,255,.55)";
        c.fillRect(0, 250, 1024, 90);
        for (let i = 0; i < 12; i++) {
          const bx = 40 + i * 88,
            bh = 30 + ((i * 37) % 46);
          c.fillStyle = i % 2 ? "#bfe0d0" : "#cfe8e8";
          c.fillRect(bx, 340 - bh, 62, bh);
          c.fillStyle = "#7fb9a0";
          c.fillRect(bx - 4, 340 - bh - 8, 70, 9);
        }
        c.fillStyle = "#7fbf8f";
        c.fillRect(0, 340, 1024, 12);
        for (let i = 0; i < 6; i++) {
          const lx = 90 + i * 170;
          c.fillStyle = "rgba(255,236,170,.35)";
          c.beginPath();
          c.moveTo(lx + 6, 40);
          c.lineTo(lx + 86, 40);
          c.lineTo(lx + 128, 232);
          c.lineTo(lx - 36, 232);
          c.closePath();
          c.fill();
          c.fillStyle = "#fff3c4";
          c.fillRect(lx, 26, 92, 14);
        }
        c.fillStyle = "#1a6b30";
        c.fillRect(312, 84, 400, 86);
        c.strokeStyle = "#ffd45c";
        c.lineWidth = 6;
        c.strokeRect(318, 90, 388, 74);
        c.fillStyle = "#fff4dc";
        c.font = '800 44px "PingFang SC", "Hiragino Sans GB", sans-serif';
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("极速汽车 4S 店", 512, 122);
        c.fillStyle = "#ffd45c";
        c.font = '700 17px "PingFang SC", sans-serif';
        c.fillText("SPEED MOTORS · BIKES · CARS · SUPERCARS", 512, 152);
        c.fillStyle = "#fff1db";
        c.fillRect(0, 352, 1024, 208);
        c.fillStyle = "#f3ddbc";
        for (let i = 0; i < 8; i++) c.fillRect(i * 128, 352, 4, 208);
        c.fillStyle = "rgba(255,255,255,.6)";
        c.fillRect(0, 352, 1024, 6);
      };
      drawWall(cv.getContext("2d"));
      const tex = new THREE.CanvasTexture(cv);
      tex.encoding = THREE.sRGBEncoding;
      if (TH.i18n && TH.i18n.onCanvasRedraw)
        TH.i18n.onCanvasRedraw(function () {
          drawWall(cv.getContext("2d"));
          tex.needsUpdate = true;
        });
      const wall = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 16.4),
        new THREE.MeshBasicMaterial({ map: tex }),
      );
      wall.position.set(0, 5.2, -8.5);
      sc.add(wall);
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(4.7, 5.0, 0.34, 44),
        TH.colorMat(0xfff4e2, { roughness: 0.62 }),
      );
      pod.position.y = 0.17;
      pod.receiveShadow = true;
      pod.castShadow = true;
      sc.add(pod);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.72, 0.11, 8, 56),
        TH.colorMat(0xffd45c, {
          emissive: 0xffb020,
          emissiveIntensity: 0.4,
          roughness: 0.35,
          metalness: 0.3,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.35;
      sc.add(ring);
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(5.02, 5.02, 0.1, 44, 1, true),
        TH.colorMat(0x1a6b30, { roughness: 0.7 }),
      );
      skirt.position.y = 0.07;
      sc.add(skirt);
      holder = new THREE.Group();
      holder.position.y = 0.35;
      sc.add(holder);
      resize(window.innerWidth, window.innerHeight);
      setVehicle(defId, skinId);
    }
    function setVehicle(id, skin) {
      defId = id || "";
      skinId = skin || "stock";
      if (!inited) return;
      if (mesh) {
        holder.remove(mesh);
        mesh.traverse((o) => {
          if (o.isMesh && o.geometry) o.geometry.dispose();
        });
        mesh = null;
      }
      const def = TH.getVehicle(defId);
      if (!def) {
        fitR = 2.9;
        fitY = 1.0;
        frame();
        return;
      }
      mesh = buildVehicleMesh(def, skinId);
      holder.add(mesh);
      holder.rotation.y = 0.55;
      holder.updateMatrixWorld(true);
      const b3 = new THREE.Box3().setFromObject(mesh);
      const size = b3.getSize(new THREE.Vector3());
      const ctr = b3.getCenter(new THREE.Vector3());
      fitR = Math.max(size.x, size.z) * 0.58 + 0.3;
      fitY = ctr.y;
      frame();
    }
    function resize(w, h) {
      if (!cam) return;
      const W = Math.max(1, w),
        H = Math.max(1, h);
      if (W <= 980) {
        // 手机 / 窄屏：4S 店面板占下半屏，展车缩小并抬到上方可见区域正中
        offX = 0;
        offY = Math.round(H * 0.33);
        fitZoom = 1.42;
      } else {
        // 桌面：面板固定在右侧，用视图偏移把展车平移到左侧空白区域正中，完整展示不被遮挡
        const pw = Math.min(600, W * 0.52),
          rm = Math.max(22, W * 0.032);
        const leftW = Math.max(220, W - pw - rm);
        offX = Math.round(W / 2 - leftW / 2);
        offY = 0;
        fitZoom = 1.1;
      }
      cam.aspect = Math.max(0.45, W / H);
      cam.setViewOffset(W, H, offX, offY, W, H);
      frame();
    }
    function update(dt) {
      if (!inited) return;
      t += dt;
      if (holder) holder.rotation.y = 0.55 + Math.sin(t * 0.55) * 0.8;
    }
    function render() {
      if (inited) r.render(sc, cam);
    }
    return {
      init,
      setVehicle,
      resize,
      update,
      render,
      get defId() {
        return defId;
      },
      get skinId() {
        return skinId;
      },
      get mesh() {
        return !!mesh;
      },
    };
  })();

  // ---------------- 天空 / 远景 ----------------
  const SKY_PRESETS = {
    day: {
      stops: [
        [0, "#2c6ad0"],
        [0.38, "#5cb0f2"],
        [0.66, "#a6deff"],
        [0.85, "#ffe5b4"],
        [1, "#ffc48a"],
      ],
      bg: 0x8fd0ff,
      fog: 0xd4e7f4,
      fogNear: 132,
      fogFar: 365,
      hemiSky: 0xd8ecff,
      hemiGround: 0x7a9a5a,
      hemiI: 0.9,
      sunColor: 0xfff0cf,
      sunI: 1.32,
      fillColor: 0x9fc4ff,
      fillI: 0.42,
      disc: 0xfff3bb,
      halo: 0xffe08a,
      halo2: 0xffd27a,
      stars: 0,
      moon: false,
      lampI: 0.85,
      lampDist: 16,
      glowI: 1.25,
      fountainI: 0.9,
      cloudC: 0xffffff,
      cloudE: 0.28,
    },
    dusk: {
      stops: [
        [0, "#33286e"],
        [0.34, "#7a4796"],
        [0.58, "#e0707e"],
        [0.8, "#ffad6a"],
        [1, "#ffe2a6"],
      ],
      bg: 0xffb07a,
      fog: 0xf0a486,
      fogNear: 118,
      fogFar: 335,
      hemiSky: 0xffc9a8,
      hemiGround: 0x6a5a7c,
      hemiI: 0.66,
      sunColor: 0xffb070,
      sunI: 1.06,
      fillColor: 0x9a7ae0,
      fillI: 0.36,
      disc: 0xffd27a,
      halo: 0xff9a5a,
      halo2: 0xff7a5a,
      stars: 0.32,
      moon: false,
      lampI: 1.7,
      lampDist: 20,
      glowI: 1.55,
      fountainI: 1.1,
      cloudC: 0xffd8c0,
      cloudE: 0.42,
    },
    night: {
      stops: [
        [0, "#0b1038"],
        [0.4, "#182560"],
        [0.7, "#2c4286"],
        [0.9, "#4a5c9c"],
        [1, "#6e73ac"],
      ],
      bg: 0x141c4a,
      fog: 0x1c2752,
      fogNear: 104,
      fogFar: 305,
      hemiSky: 0x5c7ad0,
      hemiGround: 0x262c4a,
      hemiI: 0.46,
      sunColor: 0xa8c4ff,
      sunI: 0.52,
      fillColor: 0x5560b8,
      fillI: 0.26,
      disc: 0xe8f0ff,
      halo: 0xbcd0ff,
      halo2: 0x8ea8ff,
      stars: 1,
      moon: true,
      lampI: 2.6,
      lampDist: 26,
      glowI: 2.1,
      fountainI: 1.5,
      cloudC: 0x8898c8,
      cloudE: 0.12,
    },
  };

  function applySky(m) {
    if (!SKY_PRESETS[m]) m = "day";
    skyMode = m;
    if (!scene) return;
    const P = SKY_PRESETS[m];
    const SS = SEASON_SKY[season] || {};
    const isDay = m === "day";
    const kHemi = season === "winter" ? 1.02 : season === "summer" ? 1.06 : 1;
    const kSun = season === "winter" ? 0.94 : season === "summer" ? 1.06 : 1;
    if (skyMat) {
      if (!skyTexCache[m]) skyTexCache[m] = TH.skyTexture(P.stops);
      skyMat.map = skyTexCache[m];
      skyMat.needsUpdate = true;
    }
    if (scene.background && scene.background.isColor)
      scene.background.setHex(isDay && SS.bg ? SS.bg : P.bg);
    if (scene.fog) {
      scene.fog.color.setHex(
        isDay && SS.fog
          ? SS.fog
          : !isDay && m === "night" && season === "winter"
            ? 0x27324f
            : P.fog,
      );
      scene.fog.near = P.fogNear;
      scene.fog.far = P.fogFar;
    }
    if (hemiLight) {
      hemiLight.color.setHex(isDay && SS.hemiSky ? SS.hemiSky : P.hemiSky);
      hemiLight.groundColor.setHex(
        isDay && SS.hemiGround ? SS.hemiGround : P.hemiGround,
      );
      hemiLight.intensity =
        P.hemiI *
        (isDay && SS.hemiI ? SS.hemiI / (SKY_PRESETS.day.hemiI || 1) : 1) *
        kHemi;
    }
    if (sunLight) {
      sunLight.color.setHex(isDay && SS.sunColor ? SS.sunColor : P.sunColor);
      sunLight.intensity =
        P.sunI *
        (isDay && SS.sunI ? SS.sunI / (SKY_PRESETS.day.sunI || 1) : 1) *
        kSun;
    }
    if (fillLight) {
      fillLight.color.setHex(P.fillColor);
      fillLight.intensity = P.fillI;
    }
    if (sunMats.length === 3) {
      sunMats[0].color.setHex(P.disc);
      sunMats[1].color.setHex(P.halo);
      sunMats[2].color.setHex(P.halo2);
    }
    const sunOn = m !== "night";
    sunDiscs.forEach((d) => {
      d.visible = sunOn;
    });
    if (moonGroup) moonGroup.visible = m === "night" || m === "dusk";
    if (moonMats.length === 2) {
      moonMats[0].opacity = m === "dusk" ? 0.45 : 1;
      moonMats[1].opacity = m === "dusk" ? 0.1 : 0.24;
    }
    if (starField) {
      starField.visible = m !== "day";
      starField.material.opacity = P.stars;
    }
    if (cloudMatRef) {
      cloudMatRef.color.setHex(isDay && SS.cloudC ? SS.cloudC : P.cloudC);
      cloudMatRef.emissiveIntensity = P.cloudE;
    }
    lampLights.forEach((l) => {
      l.intensity = P.lampI;
      l.distance = P.lampDist;
    });
    lampGlows.forEach((mt) => {
      mt.emissiveIntensity = P.glowI;
    });
    if (fountainLight) fountainLight.intensity = P.fountainI;
  }

  function buildSky() {
    skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(244, 24, 14),
      new THREE.MeshBasicMaterial({
        map: TH.skyTexture(SKY_PRESETS.day.stops),
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      }),
    );
    skyMat = skyMesh.material;
    skyTexCache.day = skyMat.map;
    scene.add(skyMesh);
    scene.fog = new THREE.Fog(0xd4e7f4, 132, 365);

    // 太阳与光晕
    const sunPos = [-94, 84, -200];
    const mkSun = (r, color, opacity) => {
      const mat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: opacity < 1,
        opacity: opacity,
        fog: false,
        depthWrite: false,
      });
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat);
      m.position.set(
        sunPos[0],
        sunPos[1],
        sunPos[2] + (opacity < 1 ? -0.5 : 0),
      );
      m.lookAt(0, 4, 0);
      m.renderOrder = -2;
      scene.add(m);
      sunDiscs.push(m);
      sunMats.push(mat);
    };
    mkSun(10, 0xfff3bb, 1);
    mkSun(16, 0xffe08a, 0.26);
    mkSun(24, 0xffd27a, 0.12);

    // 月亮
    moonGroup = new THREE.Group();
    scene.add(moonGroup);
    const moonPos = [86, 104, -190];
    const mkMoon = (r, color, opacity) => {
      const mat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: opacity,
        fog: false,
        depthWrite: false,
      });
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat);
      m.position.set(moonPos[0], moonPos[1], moonPos[2]);
      m.lookAt(0, 6, 0);
      m.renderOrder = -1;
      moonGroup.add(m);
      moonMats.push(mat);
    };
    mkMoon(7.5, 0xf6f8e8, 1);
    mkMoon(13.5, 0xcfe0ff, 0.24);
    moonGroup.visible = false;

    // 星星（黄昏 / 夜晚可见）
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 230; i++) {
      const az = (i * 2.39996) % (Math.PI * 2),
        el = 0.14 + ((i * 0.61803) % 1) * 1.25,
        r = 230;
      starPos.push(
        Math.cos(az) * Math.cos(el) * r,
        Math.sin(el) * r,
        Math.sin(az) * Math.cos(el) * r,
      );
    }
    starGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(starPos, 3),
    );
    starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xfff4d0,
        size: 1.8,
        sizeAttenuation: true,
        transparent: true,
        opacity: 1,
        fog: false,
        depthWrite: false,
      }),
    );
    starField.visible = false;
    scene.add(starField);

    // 云朵
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      emissive: 0xa9c2e0,
      emissiveIntensity: 0.28,
    });
    cloudMatRef = cloudMat;
    const spots = [
      [-104, 48, -106],
      [-38, 54, -156],
      [44, 50, -140],
      [118, 46, -66],
      [-148, 42, -22],
      [104, 56, -180],
      [160, 48, -104],
      [146, 42, 80],
      [-86, 48, 128],
      [32, 44, 168],
    ];
    spots.forEach((s, i) => {
      const g = new THREE.Group();
      const sizes = [
        [11, 3.6, 5, 0, 0, 0],
        [7, 3, 4, -6.2, -0.4, 0.2],
        [7.5, 3.2, 4.4, 6.4, -0.3, -0.2],
        [5, 2.2, 3, 1.5, 1.8, 0.3],
      ];
      sizes.forEach((b) =>
        box(g, b[0], b[1], b[2], cloudMat, b[3], b[4], b[5], false),
      );
      g.position.set(s[0], s[1], s[2]);
      g.userData = { baseX: s[0], sp: 0.32 + (i % 3) * 0.14, dynamic: true };
      scene.add(g);
      clouds.push(g);
    });

    // 远山（带雪顶）
    const hillMat = new THREE.MeshStandardMaterial({
      color: 0x6f9e8a,
      roughness: 1,
    });
    const hillMat2 = new THREE.MeshStandardMaterial({
      color: 0x86b392,
      roughness: 1,
    });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf6fbff,
      roughness: 0.85,
      emissive: 0x8fb0c8,
      emissiveIntensity: 0.15,
    });
    const hills = [
      [-150, -122, 58, 36],
      [-82, -172, 76, 47],
      [12, -194, 88, 54],
      [96, -172, 70, 42],
      [162, -106, 62, 36],
      [186, -10, 56, 31],
      [170, 98, 66, 38],
      [98, 172, 72, 42],
      [4, 198, 82, 46],
      [-98, 176, 70, 40],
      [-170, 102, 62, 36],
      [-190, 4, 56, 29],
    ];
    hills.forEach((m, i) => {
      const x = m[0],
        z = m[1],
        r = m[2],
        h = m[3];
      const base = new THREE.Group();
      base.position.set(x, 0, z);
      const body = cone(
        base,
        r,
        h,
        7,
        i % 2 ? hillMat : hillMat2,
        0,
        h / 2 - 1,
        0,
        false,
      );
      body.rotation.y = i * 0.6;
      const hs = h * 0.34,
        rs = r * 0.37;
      const cap = cone(
        base,
        rs,
        hs,
        7,
        snowMat,
        0,
        h - 1 - hs / 2 + 0.15,
        0,
        false,
      );
      cap.rotation.y = i * 0.6;
      scene.add(base);
    });
  }

  // ---------------- 四季状态机 ----------------
  function applySeasonVisual() {
    const s = season;
    const map = FOLIAGE_TEX[s] || FOLIAGE_TEX.spring;
    if (leafMats) {
      Object.keys(leafMats).forEach((style) => {
        const m = leafMats[style];
        const tex = TH.getTex(map[style] || "leaves", 2, 2);
        if (m.map !== tex) {
          m.map = tex;
          m.needsUpdate = true;
        }
      });
    }
    const cs = s === "summer" ? 1.07 : s === "winter" ? 0.97 : 1;
    for (let i = 0; i < seasonFoliage.length; i++) {
      const f = seasonFoliage[i];
      if (f.lush) f.lush.visible = s === "summer";
      if (f.canopy) f.canopy.scale.setScalar(cs);
    }
    if (grassMat) {
      const gt = TH.getTex(GRASS_TEX[s] || "grass", 196, 196);
      if (grassMat.map !== gt) {
        grassMat.map = gt;
        grassMat.needsUpdate = true;
      }
    }
    const pc = SEASON_PETAL_COLORS[s] || SEASON_PETAL_COLORS.spring;
    petals.forEach((m, i) => {
      if (m.material && m.material.color)
        m.material.color.setHex(pc[i % pc.length]);
    });
    sakuraPetals.forEach((m, i) => {
      if (m.material && m.material.color)
        m.material.color.setHex(pc[i % pc.length]);
    });
    const frozen = s === "winter";
    if (lakeIce) lakeIce.visible = frozen;
    lakeRings.forEach((r) => {
      r.visible = !frozen;
    });
    ducks.forEach((d) => {
      d.m.visible = !frozen;
    });
    if (skyMat) applySky(skyMode);
  }
  function normalizeSeason(name) {
    if (typeof name === "number") name = SEASONS[((name % 4) + 4) % 4];
    return SEASONS.indexOf(name) >= 0 ? name : "spring";
  }
  function enterSeason(ns, keepT) {
    const prev = season;
    season = normalizeSeason(ns);
    if (!keepT) seasonT = 0;
    if (season === "winter" && sitState && sitState.kind === "fish")
      standUp(true);
    if (inited) {
      applySeasonVisual();
      refreshSpotLabels();
    }
    return prev;
  }
  function tickSeason(dt) {
    if (!inited) return;
    seasonT += dt;
    if (seasonT < SEASON_LEN) return;
    seasonT -= SEASON_LEN;
    const idx = (SEASONS.indexOf(season) + 1) % SEASONS.length;
    const prev = enterSeason(SEASONS[idx]);
    if (Town && Town.onSeasonChange)
      Town.onSeasonChange(season, prev, { t: +seasonT.toFixed(2) });
  }
  function seasonState() {
    const idx = SEASONS.indexOf(season);
    return {
      season: season,
      name: SEASON_NAMES[season],
      idx: idx,
      t: +seasonT.toFixed(2),
      len: SEASON_LEN,
      remain: +(SEASON_LEN - seasonT).toFixed(2),
      frozen: season === "winter",
      phase: +TH.clamp(seasonT / SEASON_LEN, 0, 1).toFixed(3),
      list: SEASONS.slice(),
      names: Object.assign({}, SEASON_NAMES),
    };
  }
  function setSeason(name, opts) {
    opts = opts || {};
    const ns = normalizeSeason(name);
    const prev = enterSeason(ns, false);
    seasonT =
      typeof opts.t === "number"
        ? ((opts.t % SEASON_LEN) + SEASON_LEN) % SEASON_LEN
        : 0;
    if (!opts.silent && Town && Town.onSeasonChange && ns !== prev)
      Town.onSeasonChange(season, prev, { t: +seasonT.toFixed(2) });
    return seasonState();
  }
  function restoreSeason(name, t) {
    season = normalizeSeason(name);
    seasonT = Math.max(0, Number(t) || 0) % SEASON_LEN;
    if (inited) {
      applySeasonVisual();
      refreshSpotLabels();
    }
  }

  // ---------------- 地面 / 广场 ----------------
  function strip(x1, z1, x2, z2, width, y, matName, tile, lift) {
    const dx = x2 - x1,
      dz = z2 - z1,
      L = Math.hypot(dx, dz);
    if (L < 0.05) return null;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(width, lift || 0.045, L),
      TH.mat(matName, 1.2, Math.max(1, L / (tile || 2.6))),
    );
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    m.rotation.y = Math.atan2(dx, dz);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  function avenue(x1, z1, x2, z2, width) {
    strip(x1, z1, x2, z2, width + 0.7, 0.028, "stone", 1.6, 0.04);
    strip(x1, z1, x2, z2, width, 0.052, "path", 2.6, 0.045);
  }

  function buildGround() {
    grassMat = TH.mat("grass", 224, 224);
    grassMat.userData.noBatch = true;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(660, 660), grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.02;
    grass.receiveShadow = true;
    scene.add(grass);

    // 中央大广场：拼花圆盘 + 石环 + 金边
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(PLAZA_R, 64),
      TH.mat("plazaGrand", 1, 1, { roughness: 0.82 }),
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.075;
    plaza.receiveShadow = true;
    scene.add(plaza);
    const edge = new THREE.Mesh(
      new THREE.TorusGeometry(PLAZA_R + 0.12, 0.22, 8, 80),
      TH.mat("stone", 1, 1),
    );
    edge.rotation.x = Math.PI / 2;
    edge.position.y = 0.075;
    edge.receiveShadow = true;
    scene.add(edge);
    const goldEdge = new THREE.Mesh(
      new THREE.TorusGeometry(PLAZA_R + 0.46, 0.09, 6, 80),
      TH.colorMat(0xffd45c, { roughness: 0.45, metalness: 0.35 }),
    );
    goldEdge.rotation.x = Math.PI / 2;
    goldEdge.position.y = 0.07;
    scene.add(goldEdge);
  }

  function buildPaths() {
    // 入口大道（大门 -> 广场）
    avenue(0, WORLD.maxZ + 0.5, 0, PLAZA_R + 0.2, 3.4);
    // 环形观景大道
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(RING_R - RING_W / 2, RING_R + RING_W / 2, 80),
      TH.mat("cobble", 10, 10),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    ring.receiveShadow = true;
    scene.add(ring);
    [RING_R - RING_W / 2 - 0.08, RING_R + RING_W / 2 + 0.08].forEach((r) => {
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.1, 6, 90),
        TH.colorMat(0xead9bd, { roughness: 0.85 }),
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.055;
      trim.receiveShadow = true;
      scene.add(trim);
    });
    // 六条放射状石板路：广场 -> 每栋建筑门口
    houses.forEach((h) => {
      const p = h.trig;
      const len = Math.hypot(p.x, p.z);
      const dx = p.x / len,
        dz = p.z / len;
      const startR = PLAZA_R + 0.15,
        endR = len - 0.15;
      avenue(dx * startR, dz * startR, dx * endR, dz * endR, 2.4);
    });
  }

  // ---------------- 中央大喷泉 ----------------
  function buildFountain() {
    const g = new THREE.Group();
    g.position.y = 0.08;
    scene.add(g);
    const stoneMat = TH.mat("stone", 3, 1);
    cyl(g, 3.05, 3.3, 0.5, 16, stoneMat, 0, 0.25, 0);
    cyl(g, 2.9, 2.9, 0.14, 32, TH.colorMat(0xd9c8a8), 0, 0.54, 0);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x4fc9f4,
      emissive: 0x1a7fb5,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.1,
    });
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(2.68, 2.68, 0.08, 36),
      waterMat,
    );
    water.position.y = 0.59;
    water.receiveShadow = true;
    g.add(water);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(2.88, 0.2, 8, 40),
      stoneMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.64;
    rim.castShadow = true;
    rim.receiveShadow = true;
    g.add(rim);

    // 中层水盘
    cyl(g, 0.78, 1.02, 1.15, 12, stoneMat, 0, 1.15, 0);
    cyl(g, 1.62, 1.15, 0.3, 20, stoneMat, 0, 1.85, 0);
    const water2 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.07, 24),
      waterMat,
    );
    water2.position.y = 2.01;
    g.add(water2);
    const rim2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.6, 0.13, 8, 30),
      TH.colorMat(0xffd45c, { roughness: 0.45, metalness: 0.35 }),
    );
    rim2.rotation.x = Math.PI / 2;
    rim2.position.y = 2.03;
    rim2.castShadow = true;
    g.add(rim2);

    // 上层小水盘
    cyl(g, 0.36, 0.5, 0.72, 10, stoneMat, 0, 2.42, 0);
    cyl(g, 0.78, 0.52, 0.2, 16, stoneMat, 0, 2.86, 0);
    const water3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 0.05, 18),
      waterMat,
    );
    water3.position.y = 2.97;
    g.add(water3);
    const rim3 = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.09, 6, 24),
      TH.colorMat(0xffd45c, { roughness: 0.45, metalness: 0.35 }),
    );
    rim3.rotation.x = Math.PI / 2;
    rim3.position.y = 2.98;
    rim3.castShadow = true;
    g.add(rim3);

    // 金色大面具雕像 + 皇冠
    const gold = new THREE.MeshStandardMaterial({
      color: 0xffc94a,
      roughness: 0.3,
      metalness: 0.6,
      emissive: 0x6b3e00,
      emissiveIntensity: 0.28,
    });
    const face = sphere(g, 0.72, gold, 0, 3.72, 0, 14, 10);
    face.scale.set(1.1, 0.98, 0.58);
    const band = box(
      g,
      1.46,
      0.32,
      0.26,
      TH.colorMat(0x241c36, { roughness: 0.5 }),
      0,
      3.76,
      0.28,
    );
    [-1, 1].forEach((s) => {
      const wing = box(
        g,
        0.24,
        0.24,
        0.58,
        TH.colorMat(0x241c36, { roughness: 0.5 }),
        s * 0.74,
        3.76,
        0.06,
      );
      wing.rotation.y = s * 0.25;
      box(
        g,
        0.27,
        0.16,
        0.09,
        TH.colorMat(0xfff4dc, { roughness: 0.5 }),
        s * 0.29,
        3.78,
        0.44,
      );
      box(g, 0.1, 0.11, 0.06, TH.colorMat(0x1d1830), s * 0.28, 3.78, 0.49);
      const spike = cone(g, 0.1, 0.34, 5, gold, s * 0.42, 4.32, 0);
      spike.rotation.z = -s * 0.42;
    });
    box(g, 0.38, 0.09, 0.18, gold, 0, 3.44, 0.42);
    cone(g, 0.12, 0.42, 5, gold, 0, 4.48, 0);
    const gem = sphere(
      g,
      0.09,
      new THREE.MeshStandardMaterial({
        color: 0x5fe6ff,
        emissive: 0x2fb8e8,
        emissiveIntensity: 1.1,
        roughness: 0.25,
      }),
      0,
      4.16,
      0.32,
      8,
      6,
    );
    gem.scale.set(1, 1.2, 0.7);

    // 水花粒子（多圈弧线）
    const bitMats = [
      new THREE.MeshBasicMaterial({
        color: 0xc9f3ff,
        transparent: true,
        opacity: 0.9,
      }),
      new THREE.MeshBasicMaterial({
        color: 0x9fe6ff,
        transparent: true,
        opacity: 0.8,
      }),
    ];
    for (let i = 0; i < 44; i++) {
      const outer = i % 2 === 0;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.1, 0.1),
        bitMats[i % 2],
      );
      m.userData.dynamic = true;
      g.add(m);
      fountainBits.push({
        m,
        a: (i / 44) * Math.PI * 2 * 3,
        r1: outer ? 2.25 : 1.15,
        drop: outer ? 2.4 : 0.92,
        arc: outer ? 0.95 : 0.6,
        y0: 2.96,
        sp: (outer ? 0.34 : 0.5) + Math.random() * 0.16,
        off: Math.random(),
        dir: i % 4 < 2 ? 1 : -1,
      });
    }
    addColliderCircle(0, 0, 3.55, "fountain");
    mergeRigid(g);
  }

  // ---------------- 路灯 / 树 / 花 / 长椅 ----------------
  function buildLamp(x, z, withLight) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(-x, -z);
    scene.add(g);
    const iron = TH.colorMat(0x2e3148, { roughness: 0.6, metalness: 0.25 });
    const goldMat = TH.colorMat(0xffd45c, { roughness: 0.45, metalness: 0.35 });
    cyl(g, 0.36, 0.48, 0.36, 8, iron, 0, 0.18, 0);
    cyl(g, 0.38, 0.38, 0.1, 8, goldMat, 0, 0.4, 0);
    cyl(g, 0.11, 0.16, 4.0, 8, iron, 0, 2.42, 0);
    // 双臂灯笼
    [-1, 1].forEach((s) => {
      const arm = box(g, 0.72, 0.09, 0.09, iron, s * 0.3, 4.28, 0);
      arm.rotation.z = s * -0.18;
      box(g, 0.16, 0.26, 0.16, iron, s * 0.62, 4.12, 0);
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xffe9b5,
        emissive: 0xffb347,
        emissiveIntensity: 1.25,
        roughness: 0.35,
      });
      lampGlows.push(glowMat);
      box(g, 0.38, 0.44, 0.38, glowMat, s * 0.62, 3.84, 0);
      box(g, 0.5, 0.1, 0.5, iron, s * 0.62, 4.12, 0);
      box(g, 0.44, 0.08, 0.44, iron, s * 0.62, 3.58, 0);
      cone(g, 0.2, 0.2, 6, goldMat, s * 0.62, 4.22, 0);
    });
    sphere(g, 0.12, goldMat, 0, 4.62, 0, 8, 6);
    // 彩色小旗（朝向广场一侧）
    const flagMat = new THREE.MeshBasicMaterial({
      color: [0xff6f91, 0x3f8cff, 0xffc94a, 0x2fbfa8][
        Math.floor(Math.abs(x * 3 + z)) % 4
      ],
      side: THREE.DoubleSide,
    });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), flagMat);
    flag.position.set(0.42, 3.9, 0.24);
    flag.rotation.y = 0.25;
    g.add(flag);
    addColliderCircle(x, z, 0.45, "lamp");
  }

  // 共享季节叶材质（不参与静态合批，切季时只换贴图）
  function getLeafMat(style) {
    if (!leafMats) leafMats = {};
    if (!leafMats[style]) {
      const map = FOLIAGE_TEX.spring[style] || "leaves";
      const m = new THREE.MeshStandardMaterial({
        map: TH.getTex(map, 2, 2),
        roughness: 0.95,
        flatShading: true,
      });
      m.userData.noBatch = true;
      leafMats[style] = m;
    }
    return leafMats[style];
  }
  // 把多个球状叶团烘焙成一个 BufferGeometry（减少网格数量）
  function leafClumpGeo(blobs) {
    const unit = new THREE.IcosahedronGeometry(1, 1);
    const up = unit.attributes.position,
      un = unit.attributes.normal,
      uu = unit.attributes.uv;
    const n = up.count,
      total = n * blobs.length;
    const P = new Float32Array(total * 3),
      N = new Float32Array(total * 3),
      U = new Float32Array(total * 2);
    for (let b = 0; b < blobs.length; b++) {
      const bl = blobs[b],
        o = b * n;
      for (let i = 0; i < n; i++) {
        const x = up.getX(i) * bl[3],
          y = up.getY(i) * bl[3],
          z = up.getZ(i) * bl[3];
        P[(o + i) * 3] = x + bl[0];
        P[(o + i) * 3 + 1] = y + bl[1];
        P[(o + i) * 3 + 2] = z + bl[2];
        N[(o + i) * 3] = un.getX(i);
        N[(o + i) * 3 + 1] = un.getY(i);
        N[(o + i) * 3 + 2] = un.getZ(i);
        U[(o + i) * 2] = uu.getX(i) * bl[3] * 0.6;
        U[(o + i) * 2 + 1] = uu.getY(i) * bl[3] * 0.6;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(U, 2));
    geo.computeBoundingSphere();
    unit.dispose();
    return geo;
  }

  function buildTree(x, z, style, scale, noCollider) {
    scale = scale || 1;
    style = style === "gold" ? "gold" : style === "pink" ? "pink" : "green";
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    g.rotation.y = x * 0.7 + z * 0.3;
    scene.add(g);
    const trunkMat = TH.mat("bark", 1, 2);
    cyl(g, 0.28, 0.44, 2.7, 7, trunkMat, 0, 1.35, 0);
    const leafMat = getLeafMat(style);
    const blobs = [
      [0, 3.75, 0, 1.65],
      [-1.05, 3.2, 0.3, 1.2],
      [1.05, 3.3, -0.2, 1.25],
      [0.2, 4.75, -0.1, 1.15],
      [0.1, 3.2, 1.0, 1.05],
      [-0.5, 4.2, -0.85, 0.95],
    ];
    const canopy = new THREE.Mesh(leafClumpGeo(blobs), leafMat);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    g.add(canopy);
    // 夏季额外叶团（更茂密），其他季节隐藏
    const extraBlobs = [
      [0.98, 4.25, 0.72, 0.96],
      [-0.98, 3.95, -0.82, 0.96],
      [0.18, 5.4, 0.5, 0.88],
      [-0.32, 5.22, 0.62, 0.86],
      [1.02, 3.1, -0.72, 0.8],
      [-0.86, 3.05, 0.86, 0.82],
    ];
    const lush = new THREE.Mesh(leafClumpGeo(extraBlobs), leafMat);
    lush.castShadow = true;
    lush.receiveShadow = true;
    lush.visible = false;
    g.add(lush);
    seasonFoliage.push({ canopy: canopy, lush: lush, style: style });
    if (!noCollider) addColliderCircle(x, z, 0.62 * scale, "tree");
  }

  function buildBush(x, z, scale) {
    scale = scale || 1;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    const mat = getLeafMat("green");
    const blobs = [
      [0, 0.48, 0, 0.62],
      [-0.48, 0.36, 0.1, 0.42],
      [0.46, 0.38, -0.08, 0.45],
    ].map((b) => [b[0] * scale, b[1] * scale, b[2] * scale, b[3] * scale]);
    const canopy = new THREE.Mesh(leafClumpGeo(blobs), mat);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    g.add(canopy);
    const lush = new THREE.Mesh(
      leafClumpGeo(
        [
          [0, 0.66, -0.1, 0.5],
          [0.32, 0.5, -0.26, 0.4],
          [-0.34, 0.52, -0.2, 0.4],
        ].map((b) => [b[0] * scale, b[1] * scale, b[2] * scale, b[3] * scale]),
      ),
      mat,
    );
    lush.castShadow = true;
    lush.receiveShadow = true;
    lush.visible = false;
    g.add(lush);
    seasonFoliage.push({ canopy: canopy, lush: lush, style: "green" });
    const cols = [0xff6f91, 0xffd45c, 0xff8a3d, 0xa06bff, 0xffffff];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.37 + x;
      sphere(
        g,
        0.09 * scale,
        TH.colorMat(cols[i % cols.length], { roughness: 0.8 }),
        Math.cos(a) * 0.5 * scale,
        (0.62 + (i % 3) * 0.16) * scale,
        Math.sin(a) * 0.5 * scale,
        6,
        5,
      ).castShadow = false;
    }
  }

  function buildFlower(x, z, color) {
    const g = new THREE.Group();
    g.position.set(x, 0.04, z);
    scene.add(g);
    box(g, 0.07, 0.3, 0.07, TH.colorMat(0x3f9949), 0, 0.15, 0, false);
    const stem = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 6, 5),
      TH.colorMat(color, { roughness: 0.8 }),
    );
    stem.position.y = 0.36;
    g.add(stem);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 5),
      TH.colorMat(0xffe27a),
    );
    core.position.set(0, 0.4, 0.09);
    g.add(core);
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.05, 0.1),
      TH.colorMat(0x4aa657),
    );
    leaf.position.set(0.1, 0.17, 0);
    leaf.rotation.z = 0.4;
    g.add(leaf);
  }

  function buildBench(x, z) {
    const rotY = Math.atan2(-x, -z);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    const wood = TH.mat("crate", 2, 1);
    box(g, 2.0, 0.16, 0.62, wood, 0, 0.62, 0);
    box(g, 2.0, 0.55, 0.14, wood, 0, 1.02, -0.32);
    box(g, 0.14, 0.62, 0.56, TH.colorMat(0x2e3148), -0.8, 0.31, 0);
    box(g, 0.14, 0.62, 0.56, TH.colorMat(0x2e3148), 0.8, 0.31, 0);
    addColliderCircle(x, z, 0.85, "bench");
    const sp = addSpot("bench", "长椅", "坐下休息", x, z, 1.9, {
      hidden: true,
      dyn: "bench",
    });
    benches.push({ spot: sp, x, z, rotY, seat: 0.7 });
  }

  // ---------------- 市集小摊 ----------------
  function buildStall(x, z, rotY, c1, c2, goods, opts) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    const wood = TH.mat("crate", 2, 1),
      dark = TH.colorMat(0x5c3a1e, { roughness: 0.85 });
    [
      [-1.6, -0.95],
      [1.6, -0.95],
      [-1.6, 0.95],
      [1.6, 0.95],
    ].forEach((p) => {
      box(g, 0.16, 2.5, 0.16, dark, p[0], 1.25, p[1]);
    });
    box(g, 3.7, 0.86, 1.9, wood, 0, 0.55, 0.12);
    box(g, 3.9, 0.12, 2.1, TH.colorMat(0x8a5a30), 0, 1.02, 0.12);
    const awnMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.awning(c1, c2), 2, 1),
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.12, 2.9), awnMat);
    roof.position.set(0, 2.72, 0.1);
    roof.rotation.x = 0.16;
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);
    const front = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.42, 0.08),
      awnMat,
    );
    front.position.set(0, 2.42, 1.5);
    front.castShadow = true;
    g.add(front);
    // 摊位上摆的货
    const goodsCols = goods || [
      0xff6f91, 0xffd45c, 0x7fd86a, 0xff8a3d, 0x9b6bff,
    ];
    for (let i = 0; i < 6; i++) {
      const gx = -1.45 + i * 0.58;
      if (i % 2 === 0) {
        sphere(
          g,
          0.2,
          TH.colorMat(goodsCols[i % goodsCols.length], { roughness: 0.7 }),
          gx,
          1.28,
          0.55,
          8,
          6,
        );
        sphere(
          g,
          0.18,
          TH.colorMat(goodsCols[(i + 2) % goodsCols.length], {
            roughness: 0.7,
          }),
          gx,
          1.26,
          0.15,
          8,
          6,
        );
      } else {
        box(
          g,
          0.34,
          0.26,
          0.34,
          TH.colorMat(goodsCols[i % goodsCols.length], { roughness: 0.8 }),
          gx,
          1.2,
          0.35,
        );
      }
    }
    // 小招牌（opts.signTex 时贴文字招牌）
    box(g, 2.2, 0.5, 0.1, TH.colorMat(0x2a1d2e), 0, 2.22, 1.46);
    if (opts && opts.signTex) {
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(2.08, 0.5),
        new THREE.MeshBasicMaterial({ map: opts.signTex }),
      );
      sp.position.set(0, 2.23, 1.52);
      g.add(sp);
    } else {
      box(g, 2.0, 0.32, 0.12, TH.colorMat(0xffd45c), 0, 2.22, 1.47);
    }
    addColliderOBB(x, z, 2.05, 1.25, rotY, "stall");
    return g;
  }

  // ---------------- 地面旗帜 / 彩旗绳 ----------------
  function bunting(a, b, n, sag, colOff) {
    const cols = [0xff6f91, 0xffc94a, 0x3f8cff, 0x2fbfa8, 0xff8a3d, 0xa06bff];
    const dir = b.clone().sub(a);
    const L = dir.length();
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, L, 5),
      TH.colorMat(0x3a2c2c),
    );
    rope.position.copy(a).add(b).multiplyScalar(0.5);
    rope.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    scene.add(rope);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const sagY = Math.sin(t * Math.PI) * sag;
      const x = a.x + (b.x - a.x) * t,
        z = a.z + (b.z - a.z) * t,
        y = a.y + (b.y - a.y) * t - sagY;
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.5, 4),
        TH.colorMat(cols[(i + colOff) % cols.length], {
          side: THREE.DoubleSide,
        }),
      );
      flag.position.set(x, y - 0.25, z);
      flag.rotation.x = Math.PI;
      flag.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x) + Math.PI / 4;
      scene.add(flag);
    }
  }

  // ---------------- 围栏 / 角楼 / 大门 ----------------
  function buildFence() {
    const wood = TH.colorMat(0x9a6638, { roughness: 0.95 });
    const woodL = TH.colorMat(0xc08a55, { roughness: 0.95 });
    const stoneMat = TH.mat("brickStone", 1, 0.5);
    const goldMat = TH.colorMat(0xffd45c, { roughness: 0.45, metalness: 0.35 });
    const makeSide = (x1, z1, x2, z2) => {
      const dx = x2 - x1,
        dz = z2 - z1,
        L = Math.hypot(dx, dz),
        ang = Math.atan2(dx, dz);
      const g = new THREE.Group();
      scene.add(g);
      // 石质矮墙底座
      const base = box(
        g,
        0.62,
        0.62,
        L,
        stoneMat,
        (x1 + x2) / 2,
        0.31,
        (z1 + z2) / 2,
        false,
      );
      base.rotation.y = ang;
      [0.72, 1.22].forEach((yy) => {
        const rail = box(
          g,
          0.12,
          0.14,
          L,
          woodL,
          (x1 + x2) / 2,
          yy,
          (z1 + z2) / 2,
        );
        rail.rotation.y = ang;
      });
      const n = Math.max(1, Math.round(L / 3.4));
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          x = x1 + dx * t,
          z = z1 + dz * t;
        box(g, 0.3, 1.6, 0.3, wood, x, 0.8, z, false);
        box(g, 0.4, 0.12, 0.4, woodL, x, 1.64, z, false);
        const ball = sphere(g, 0.13, goldMat, x, 1.82, z, 7, 5);
        ball.castShadow = false;
      }
    };
    const X1 = WORLD.minX - 0.5,
      X2 = WORLD.maxX + 0.5,
      Z1 = WORLD.minZ - 0.5,
      Z2 = WORLD.maxZ + 0.5;
    makeSide(X1, Z1, X2, Z1);
    makeSide(X2, Z1, X2, Z2);
    makeSide(X1, Z1, X1, Z2);
    // 南侧留出大门
    makeSide(X1, Z2, -4.8, Z2);
    makeSide(4.8, Z2, X2, Z2);
  }

  function buildTower(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    const stone = TH.mat("brickStone", 4, 5);
    const dark = TH.colorMat(0x4a4460, { roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.roof(0xc8475a), 4, 2),
      roughness: 0.9,
    });
    const gold = TH.colorMat(0xffd45c, { roughness: 0.4, metalness: 0.4 });
    cyl(g, 2.25, 2.6, 1.0, 12, TH.mat("stone", 3, 1), 0, 0.5, 0);
    cyl(g, 2.1, 2.3, 4.8, 12, stone, 0, 3.4, 0);
    cyl(g, 2.42, 2.42, 0.3, 12, dark, 0, 5.85, 0);
    cyl(g, 2.6, 2.3, 0.7, 12, stone, 0, 6.25, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      box(
        g,
        0.62,
        0.6,
        0.4,
        stone,
        Math.cos(a) * 2.35,
        6.8,
        Math.sin(a) * 2.35,
      ).rotation.y = -a + Math.PI / 2;
    }
    const roof = cone(g, 2.95, 3.0, 12, roofMat, 0, 8.5, 0);
    sphere(g, 0.3, gold, 0, 10.1, 0, 8, 6);
    cyl(g, 0.05, 0.05, 1.3, 5, dark, 0, 10.9, 0);
    // 发光小窗
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffe9b5,
      emissive: 0xffb347,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      box(
        g,
        0.36,
        0.62,
        0.12,
        winMat,
        Math.cos(a) * 2.12,
        4.2,
        Math.sin(a) * 2.12,
      ).rotation.y = -a + Math.PI / 2;
    }
    // 塔顶小旗
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.62),
      new THREE.MeshBasicMaterial({ color: 0xffc94a, side: THREE.DoubleSide }),
    );
    flag.position.set(0.58, 11.25, 0);
    flag.userData.dynamic = true;
    g.add(flag);
    flags.push({ mesh: flag, ph: x + z });
    addColliderCircle(x, z, 2.45, "tower");
  }

  function buildArch() {
    const g = new THREE.Group();
    g.position.set(0, 0, WORLD.maxZ + 0.5);
    scene.add(g);
    const stone = TH.mat("brickStone", 3, 4);
    const stoneLight = TH.mat("stone", 2, 1);
    const wood = TH.mat("woodWall", 1, 2);
    const woodL = TH.colorMat(0xc08a55, { roughness: 0.9 });
    const gold = TH.colorMat(0xffd45c, { roughness: 0.42, metalness: 0.4 });
    const dark = TH.colorMat(0x2a1d2e, { roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.roof(0x3f7fd6), 3, 2),
      roughness: 0.9,
    });
    // 双塔
    [-5.7, 5.7].forEach((x) => {
      box(g, 3.0, 0.7, 3.0, stoneLight, x, 0.35, 0);
      box(g, 2.5, 6.6, 2.5, stone, x, 4.0, 0);
      box(g, 2.86, 0.34, 2.86, woodL, x, 7.0, 0);
      box(g, 2.86, 0.24, 2.86, gold, x, 5.0, 0);
      // 城垛
      [-0.85, 0, 0.85].forEach((o) => {
        box(g, 0.5, 0.62, 0.34, stone, x + o, 7.72, 1.16);
        box(g, 0.5, 0.62, 0.34, stone, x + o, 7.72, -1.16);
        box(g, 0.34, 0.62, 0.5, stone, x + 1.16, 7.72, o);
        box(g, 0.34, 0.62, 0.5, stone, x - 1.16, 7.72, o);
      });
      const roof = cone(g, 2.0, 2.5, 8, roofMat, x, 9.6, 0);
      sphere(g, 0.24, gold, x, 10.95, 0, 8, 6);
      // 塔身发光窗
      const winMat = new THREE.MeshStandardMaterial({
        color: 0xffe9b5,
        emissive: 0xffb347,
        emissiveIntensity: 0.95,
        roughness: 0.4,
      });
      box(g, 0.5, 0.8, 0.14, winMat, x, 4.4, 1.28);
      box(g, 0.5, 0.8, 0.14, winMat, x, 4.4, -1.28);
      // 塔顶旗帜
      cyl(g, 0.05, 0.05, 1.0, 5, dark, x + 0.85, 11.5, 0);
      const fl = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 0.7),
        new THREE.MeshBasicMaterial({
          color: x < 0 ? 0xff6f91 : 0x3f8cff,
          side: THREE.DoubleSide,
        }),
      );
      fl.position.set(x + 1.48, 11.7, 0);
      fl.userData.dynamic = true;
      g.add(fl);
      flags.push({ mesh: fl, ph: x });
    });
    // 横梁与招牌
    box(g, 11.7, 0.55, 0.62, wood, 0, 8.25, 0);
    box(g, 12.0, 0.16, 0.8, gold, 0, 8.6, 0);
    for (let i = 0; i < 9; i++)
      box(g, 0.32, 0.5, 0.5, woodL, -4.8 + i * 1.2, 8.24, 0.34);
    box(g, 8.3, 2.12, 0.26, dark, 0, 6.2, 0.02);
    box(g, 8.5, 0.14, 0.34, gold, 0, 7.3, 0);
    box(g, 8.5, 0.14, 0.34, gold, 0, 5.1, 0);
    const signMat = new THREE.MeshBasicMaterial({ map: archSignTexture() });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.95), signMat);
    sign.position.set(0, 6.2, 0.17);
    g.add(sign);
    const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.95), signMat);
    sign2.position.set(0, 6.2, -0.17);
    sign2.rotation.y = Math.PI;
    g.add(sign2);
    // 招牌上方一串彩灯
    const bulbCols = [0xff6f91, 0xffd45c, 0x6fe0ff, 0x8ff0a8, 0xc79bff];
    for (let i = 0; i < 13; i++) {
      const t = i / 12,
        x = -5.0 + t * 10.0,
        y = 7.95 - Math.sin(t * Math.PI) * 0.55;
      const bulb = sphere(
        g,
        0.13,
        new THREE.MeshStandardMaterial({
          color: bulbCols[i % 5],
          emissive: bulbCols[i % 5],
          emissiveIntensity: 1.1,
          roughness: 0.3,
        }),
        x,
        y,
        0.46,
        8,
        6,
      );
      bulb.castShadow = false;
    }
    // 门洞两侧花坛
    [-3.4, 3.4].forEach((x) => {
      box(g, 1.5, 0.5, 0.7, TH.mat("stone", 1, 1), x, 0.25, -0.95);
      box(g, 1.3, 0.16, 0.52, TH.mat("terracotta", 2, 1), x, 0.56, -0.95);
      [0xff6f91, 0xffd45c, 0xff8a3d, 0xffffff].forEach((c, i) => {
        sphere(
          g,
          0.14,
          TH.colorMat(c, { roughness: 0.8 }),
          x - 0.45 + i * 0.3,
          0.74,
          -0.95,
          6,
          5,
        );
      });
    });
  }

  // ---------------- 交互点（乘坐热气球 / 摩天轮 / 过山车） ----------------
  function addSpot(id, name, label, x, z, r, opts) {
    opts = opts || {};
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd45c,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.98, 28),
      ringMat,
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.105, z);
    scene.add(ring);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfff4dc,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.36, 20), innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(x, 0.1, z);
    scene.add(inner);
    const spot = {
      id,
      name,
      label,
      x,
      z,
      r,
      ring,
      ringMat,
      innerMat,
      hidden: !!opts.hidden,
      dyn: opts.dyn || "",
    };
    if (spot.hidden) {
      ring.visible = false;
      inner.visible = false;
    }
    spots.push(spot);
    return spot;
  }

  // ---------------- 热气球（停靠 + 可乘坐） ----------------
  function buildBalloon() {
    const dx = BALLOON_DOCK.x,
      dz = BALLOON_DOCK.z;
    // 停靠小平台
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.9, 3.15, 0.16, 24),
      TH.mat("stone", 3, 1),
    );
    pad.position.set(dx, 0.08, dz);
    pad.receiveShadow = true;
    scene.add(pad);
    const padIn = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 2.45, 0.06, 24),
      TH.mat("path", 2, 2),
    );
    padIn.position.set(dx, 0.17, dz);
    padIn.receiveShadow = true;
    scene.add(padIn);
    [-1, 1].forEach((s) => {
      [-1, 1].forEach((s2) => {
        cyl(
          scene,
          0.07,
          0.09,
          1.1,
          6,
          TH.colorMat(0x8a5a30),
          dx + s * 2.3,
          0.55,
          dz + s2 * 2.3,
        );
        const cap = sphere(
          scene,
          0.14,
          TH.colorMat(0xffd45c, { roughness: 0.45, metalness: 0.35 }),
          dx + s * 2.3,
          1.16,
          dz + s2 * 2.3,
          7,
          5,
        );
        cap.castShadow = false;
      });
    });
    const g = new THREE.Group();
    g.position.set(dx, BALLOON_HOVER, dz);
    scene.add(g);
    const envMat = new THREE.MeshStandardMaterial({
      map: balloonTexture(),
      roughness: 0.75,
    });
    const env = new THREE.Mesh(new THREE.SphereGeometry(4.3, 20, 14), envMat);
    env.scale.set(1, 1.16, 1);
    env.position.y = 0;
    env.castShadow = true;
    g.add(env);
    cyl(
      g,
      1.0,
      1.5,
      0.9,
      12,
      TH.colorMat(0xffd45c, { roughness: 0.6 }),
      0,
      -4.75,
      0,
    );
    cyl(g, 0.95, 0.8, 0.95, 8, TH.mat("crate", 1, 1), 0, -7.0, 0);
    box(g, 2.1, 0.18, 2.1, TH.colorMat(0x8a5a30), 0, -6.52, 0);
    // 篮筐内踏板（乘客站立）
    cyl(g, 0.8, 0.8, 0.08, 10, TH.colorMat(0x8a5a30), 0, -6.42, 0, false);
    const ropeMat = TH.colorMat(0x5c4632);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const r = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5),
        ropeMat,
      );
      r.position.set(Math.cos(a) * 1.05, -5.55, Math.sin(a) * 1.05);
      r.rotation.z = Math.cos(a) * -0.18;
      r.rotation.x = Math.sin(a) * 0.18;
      g.add(r);
    }
    const flame = sphere(
      g,
      0.42,
      new THREE.MeshBasicMaterial({ color: 0xffb347 }),
      0,
      -5.25,
      0,
      8,
      6,
    );
    flame.scale.set(0.8, 1.3, 0.8);
    const cabin = new THREE.Group();
    cabin.position.set(0, -6.42, 0);
    g.add(cabin);
    balloon = { group: g, baseY: BALLOON_HOVER, flame, env, cabin, dx, dz };
    g.userData.dynamic = true;
    addColliderCircle(dx, dz, 1.25, "balloon");
    addSpot("balloon", "彩色热气球", "乘坐热气球", dx, dz + 3.3, 2.6);
  }

  // ---------------- 彩旗绳 / 零散装饰 ----------------
  const PLAZA_LAMP_ANGLES = [30, 75, 105, 150, 210, 255, 285, 315, 345];
  function buildBunting() {
    // 入口大道上空彩旗串
    [17, 25, 33, 41, 49, 57, 65, 73, 81].forEach((zz, i) => {
      bunting(
        new THREE.Vector3(-2.7, 4.05, zz),
        new THREE.Vector3(2.7, 4.05, zz),
        9,
        0.5,
        i % 5,
      );
    });
    // 广场上空一圈（相邻路灯之间）
    const lampAngles = PLAZA_LAMP_ANGLES;
    for (let i = 0; i < lampAngles.length; i++) {
      const a1 = lampAngles[i],
        a2 =
          i === lampAngles.length - 1 ? lampAngles[0] + 360 : lampAngles[i + 1];
      const p1 = polar(a1, PLAZA_R + 1.5),
        p2 = polar(a2, PLAZA_R + 1.5);
      const span = a2 - a1;
      bunting(
        new THREE.Vector3(p1.x, 3.85, p1.z),
        new THREE.Vector3(p2.x, 3.85, p2.z),
        Math.max(5, Math.round(span / 6)),
        0.65,
        i,
      );
    }
  }

  function buildProps() {
    // 广场路灯（靠近入口的两盏带真实光源；让开 8 条放射路与入口大道）
    PLAZA_LAMP_ANGLES.forEach((deg) => {
      const p = polar(deg, PLAZA_R + 1.5);
      buildLamp(p.x, p.z, deg === 75 || deg === 105);
    });
    // 入口大道两侧路灯
    [15, 23, 31, 39, 47, 55, 63, 71, 79, 87].forEach((zz) => {
      buildLamp(-2.7, zz);
      buildLamp(2.7, zz);
    });

    // 大门内两棵迎宾树
    buildTree(-9.4, 45.5, "pink", 1.55);
    buildTree(9.4, 45.5, "gold", 1.55);
    // 外圈 14 棵树（粉 / 金 / 绿交错，避开对角石板路）—— 位于房屋与内广场之间的草坪带 r≈43-45
    const outerTrees = [
      [12, "green", 1.15],
      [36, "pink", 1.2],
      [78, "green", 1.1],
      [112, "gold", 1.25],
      [130, "green", 1.15],
      [162, "pink", 1.15],
      [190, "green", 1.2],
      [216, "gold", 1.15],
      [236, "pink", 1.1],
      [262, "green", 1.25],
      [290, "green", 1.15],
      [308, "gold", 1.2],
      [338, "pink", 1.15],
      [352, "green", 1.1],
    ];
    outerTrees.forEach((t, i) => {
      const p = polar(t[0], 54.0 + (i % 3) * 1.0);
      buildTree(p.x, p.z, t[1], t[2]);
    });
    // 外环外侧的观景树（避开东侧过山车与西侧钟楼）
    const farTrees = [
      [100, "gold", 1.25],
      [190, "green", 1.2],
      [248, "green", 1.2],
      [336, "gold", 1.25],
    ];
    farTrees.forEach((t, i) => {
      const p = polar(t[0], 69.5 + (i % 2) * 1.0);
      buildTree(p.x, p.z, t[1], t[2]);
    });
    // 三座市集小摊（北侧让给娱乐场后改为 30 / 150 / 210）；东侧 30° 的小摊是收购渔获与作物的小商摊
    const s1 = polar(30, 39.8),
      s2 = polar(150, 39.8),
      s3 = polar(210, 39.8);
    markMarketStall = buildStall(
      s1.x,
      s1.z,
      Math.atan2(-s1.x, -s1.z),
      "#ff8a3d",
      "#ffe08a",
      [0x7fd8ff, 0x7fd86a, 0xffe08a, 0x7fd8ff, 0x7fd86a],
      {
        signTex: textSignTexture(
          "小商摊",
          "收购鲜鱼 · 白菜 · 玉米",
          "#ff8a3d",
          "#fff4dc",
        ),
      },
    );
    buildStall(
      s2.x,
      s2.z,
      Math.atan2(-s2.x, -s2.z),
      "#3f8cff",
      "#fff1d0",
      [0x6fb7ff, 0xffd45c, 0x9fe6ff, 0xffe08a, 0x2fbfa8],
    );
    buildStall(
      s3.x,
      s3.z,
      Math.atan2(-s3.x, -s3.z),
      "#2fbfa8",
      "#fff1d0",
      [0x7fe0c8, 0xffd45c, 0xff8a3d, 0xfff1d0, 0xff6f91],
    );

    // 长椅（放在广场外沿、避开放射路与入口大道）
    [47, 165, 192, 228].forEach((deg) => {
      const p = polar(deg, PLAZA_R + 1.75);
      buildBench(p.x, p.z);
    });

    // 花丛：广场外圈（避开放射路）+ 大道两侧
    const cols = [0xff6f91, 0xffc94a, 0xff8a3d, 0xa06bff, 0xffffff, 0x6fd8ff];
    const roadAngles = [0, 60, 90, 120, 180, 240, 270, 300, 330];
    let ci = 0;
    for (let i = 0; i < 34; i++) {
      const a = i * 10.588 + 4;
      const hit = roadAngles.some((d) => {
        const df = Math.abs(((a - d + 540) % 360) - 180);
        const w = d === 90 ? 15 : d === 270 ? 17 : 8.5;
        return df < w;
      });
      if (hit) continue;
      const p = polar(a, PLAZA_R + 0.65);
      buildFlower(p.x, p.z, cols[ci++ % cols.length]);
    }
    [
      [-4.1, 22.5],
      [-4.1, 31.5],
      [-4.1, 40.5],
      [4.1, 22.5],
      [4.1, 31.5],
      [4.1, 40.5],
      [-4.1, 49.5],
      [4.1, 49.5],
      [-4.1, 58.5],
      [4.1, 58.5],
      [-4.1, 67.5],
      [4.1, 67.5],
      [-4.1, 76.5],
      [4.1, 76.5],
      [-4.1, 84.0],
      [4.1, 84.0],
    ].forEach((p, i) => buildFlower(p[0], p[1], cols[i % cols.length]));

    // 灌木球：大门内侧 4 丛 + 摊旁
    [
      [-5.8, 47.6],
      [5.8, 47.6],
      [-6.0, 17.5],
      [6.0, 17.5],
    ].forEach((p, i) => buildBush(p[0], p[1], 0.95 + (i % 2) * 0.1));
    [15, 127, 195, 233, 255, 318, 345].forEach((deg, i) => {
      const p = polar(deg, 43.2 + (i % 2) * 0.9);
      buildBush(p.x, p.z, 0.85);
    });

    // 散落木箱（靠近几栋屋后与景点旁，不挡路）
    const crateMat = TH.mat("crate", 1, 1);
    [
      [-47.0, 29.5, 0.8, 0.3],
      [-46.0, 30.5, 0.55, -0.2],
      [43.3, 10.0, 0.8, -0.35],
      [41.8, -32.0, 0.7, 0.2],
      [61.0, -30.5, 0.8, 0.3],
      [62.0, -29.5, 0.55, -0.2],
      [-65.8, 29.0, 0.75, 0.25],
      [62.2, -28.6, 0.7, -0.3],
    ].forEach((c) => {
      const m = box(scene, c[2], c[2], c[2], crateMat, c[0], c[2] / 2, c[1]);
      m.rotation.y = c[3];
    });

    // 萤火光点
    for (let i = 0; i < 54; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.13, 0.13),
        new THREE.MeshBasicMaterial({
          color: i % 3 ? 0xffe08a : 0xbfeaff,
          transparent: true,
          opacity: 0.75,
        }),
      );
      const a = Math.random() * Math.PI * 2,
        r = 5 + Math.random() * 82;
      m.userData = {
        a,
        r,
        y: 0.7 + Math.random() * 4.2,
        sp: 0.08 + Math.random() * 0.18,
        ph: Math.random() * 6,
      };
      m.position.set(Math.cos(a) * r, m.userData.y, Math.sin(a) * r);
      m.userData.dynamic = true;
      scene.add(m);
      fireflies.push(m);
    }
    // 飘舞的花瓣 / 金屑
    for (let i = 0; i < 34; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.05, 0.1),
        new THREE.MeshBasicMaterial({
          color: [0xffc0d6, 0xffe08a, 0xbfeaff][i % 3],
          transparent: true,
          opacity: 0.8,
        }),
      );
      const a = Math.random() * Math.PI * 2,
        r = 4 + Math.random() * 72;
      m.userData = {
        a,
        r,
        y: 1.4 + Math.random() * 5.5,
        sp: 0.14 + Math.random() * 0.2,
        ph: Math.random() * 6,
        fall: 0.25 + Math.random() * 0.35,
      };
      m.position.set(Math.cos(a) * r, m.userData.y, Math.sin(a) * r);
      m.userData.dynamic = true;
      scene.add(m);
      petals.push(m);
    }
  }

  // ---------------- 扩建区：外环 / 五处景点 / 小猫 / 桥面高度 ----------------
  const SHARED = { ready: false };
  function sharedMats() {
    if (SHARED.ready) return SHARED;
    SHARED.wood = TH.mat("crate", 2, 1);
    SHARED.woodDark = TH.colorMat(0x5c3a1e, { roughness: 0.85 });
    SHARED.gold = TH.colorMat(0xffd45c, { roughness: 0.42, metalness: 0.38 });
    SHARED.iron = TH.colorMat(0x2e3148, { roughness: 0.6, metalness: 0.25 });
    SHARED.stone = TH.mat("stone", 2, 1);
    SHARED.ready = true;
    return SHARED;
  }

  function groundYAt(x, z) {
    // 镜湖木栈桥（湖本地矩形）
    {
      const wlx = x - LAKE.cx,
        wlz = z - LAKE.cz;
      const plx = wlx * LAKE.cos - wlz * LAKE.sin,
        plz = wlx * LAKE.sin + wlz * LAKE.cos;
      if (plx > PIER.x0 && plx < PIER.x1 && plz > PIER.z0 && plz < PIER.z1)
        return PIER.top;
    }
    for (let i = 0; i < ellColliders.length; i++) {
      const e = ellColliders[i];
      if (!e.bridge) continue;
      const wx = x - e.cx,
        wz = z - e.cz;
      const lx = wx * e.cos - wz * e.sin,
        lz = wx * e.sin + wz * e.cos;
      if (Math.abs(lz) > 1.3) continue;
      const d = Math.abs(lx);
      if (d > e.rx) continue;
      if (d <= e.rx - 1.2) return 0.3;
      return 0.06 + (0.3 - 0.06) * ((e.rx - d) / 1.2);
    }
    return 0;
  }

  function buildOuterArea() {
    // 外环观景大道
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(RING2_R - RING2_W / 2, RING2_R + RING2_W / 2, 110),
      TH.mat("cobble", 14, 14),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.048;
    ring.receiveShadow = true;
    scene.add(ring);
    [RING2_R - RING2_W / 2 - 0.08, RING2_R + RING2_W / 2 + 0.08].forEach(
      (r) => {
        const trim = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.1, 6, 130),
          TH.colorMat(0xead9bd, { roughness: 0.85 }),
        );
        trim.rotation.x = Math.PI / 2;
        trim.position.y = 0.053;
        trim.receiveShadow = true;
        scene.add(trim);
      },
    );
    // 四条对角石板路：内环 -> 外环
    [45, 135, 225, 315].forEach((deg) => {
      const a = polar(deg, RING_R + RING_W / 2 - 0.1),
        b = polar(deg, RING2_R - RING2_W / 2 + 0.1);
      avenue(a.x, a.z, b.x, b.z, 2.2);
    });
    // 景点连接小路
    const spur = (deg, r1, r2, w) => {
      const a = polar(deg, r1),
        b = polar(deg, r2);
      avenue(a.x, a.z, b.x, b.z, w || 2.2);
    };
    const edge = RING2_R + RING2_W / 2 - 0.1;
    spur(135, edge, 70.2); // 樱花林
    spur(315, edge, 70.8); // 风车花田
    spur(45, edge, 68.6); // 旋转木马
    spur(225, edge, 69.95, 2.0); // 镜湖栅栏门
    spur(0, edge, 66.9, 2.6); // 过山车站台
    spur(180, edge, 65.4, 2.4); // 钟楼广场
    spur(26, edge, 69.7, 2.2); // 私人田地
    // 摩天轮前小广场（与北侧外环相接）
    const fp = new THREE.Mesh(
      new THREE.CircleGeometry(5.8, 40),
      TH.mat("path", 2.4, 2.4),
    );
    fp.rotation.x = -Math.PI / 2;
    fp.position.set(LAND.ferris.x, 0.056, LAND.ferris.z + 2.0);
    fp.receiveShadow = true;
    scene.add(fp);
    // 旋转木马广场
    const cp = new THREE.Mesh(
      new THREE.CircleGeometry(5.5, 40),
      TH.mat("path", 2.4, 2.4),
    );
    cp.rotation.x = -Math.PI / 2;
    cp.position.set(LAND.carousel.x, 0.056, LAND.carousel.z);
    cp.receiveShadow = true;
    scene.add(cp);
    // 钟楼广场
    const kp = new THREE.Mesh(
      new THREE.CircleGeometry(5.4, 40),
      TH.mat("path", 2.4, 2.4),
    );
    kp.rotation.x = -Math.PI / 2;
    kp.position.set(LAND.clock.x + 1.9, 0.056, LAND.clock.z);
    kp.receiveShadow = true;
    scene.add(kp);
    // 外环路灯与长椅（避开各条小路）
    [12, 38, 60, 82, 116, 152, 164, 198, 240, 286, 330, 346].forEach((deg) => {
      const p = polar(deg, RING2_R + RING2_W / 2 + 0.55);
      buildLamp(p.x, p.z);
    });
    [66, 84, 116, 152, 204, 244, 288, 334].forEach((deg) => {
      const p = polar(deg, RING2_R + RING2_W / 2 + 0.8);
      buildBench(p.x, p.z);
    });
    // 外环外侧花带（避开小路与各景点自己的布置）
    const cols = [0xff6f91, 0xffc94a, 0xff8a3d, 0xa06bff, 0xffffff, 0x6fd8ff];
    const spurAngles = [0, 26, 45, 135, 180, 225, 270, 315];
    let ci = 0;
    for (let i = 0; i < 88; i++) {
      const a = i * 4.091 + 2;
      const hit = spurAngles.some((d) => {
        const df = Math.abs(((a - d + 540) % 360) - 180);
        return df < (d === 0 ? 7 : 6);
      });
      if (hit) continue;
      const p = polar(a, RING2_R + RING2_W / 2 + 1.35);
      if (inLakeZone(p.x, p.z, 0.35)) continue;
      if (Math.hypot(p.x - LAND.windmill.x, p.z - LAND.windmill.z) < 9.4)
        continue;
      if (Math.hypot(p.x - SAKURA.x, p.z - SAKURA.z) < 10.0) continue;
      if (Math.hypot(p.x - LAND.clock.x, p.z - LAND.clock.z) < 8.8) continue;
      if (Math.hypot(p.x - LAND.ferris.x, p.z - LAND.ferris.z) < 7.4) continue;
      if (Math.hypot(p.x - LAND.carousel.x, p.z - LAND.carousel.z) < 6.4)
        continue;
      buildFlower(p.x, p.z, cols[ci++ % cols.length]);
    }
  }

  function buildTulipField(cx, cz, inner, outer, n, gateHalf) {
    const stem = TH.colorMat(0x3f9949, { roughness: 0.9 }),
      core = TH.colorMat(0xffe27a, { roughness: 0.7 });
    const heads = [
      0xff6f91, 0xffd45c, 0xff8a3d, 0xa06bff, 0xffffff, 0xff5a7a,
    ].map((c) => TH.colorMat(c, { roughness: 0.75 }));
    const headGeo = new THREE.SphereGeometry(0.14, 6, 5),
      stemGeo = new THREE.BoxGeometry(0.06, 0.36, 0.06),
      leafGeo = new THREE.BoxGeometry(0.2, 0.05, 0.1),
      coreGeo = new THREE.SphereGeometry(0.055, 5, 4);
    const a0 = Math.atan2(-cz, -cx);
    let placed = 0;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + 0.7,
        rr = inner + (outer - inner) * ((i * 0.61803 + 0.13) % 1);
      const fx = cx + Math.cos(a) * rr,
        fz = cz + Math.sin(a) * rr;
      let df = Math.atan2(fz - cz, fx - cx) - a0;
      while (df > Math.PI) df -= Math.PI * 2;
      while (df < -Math.PI) df += Math.PI * 2;
      if (gateHalf && Math.abs(df) < gateHalf) continue;
      const g = new THREE.Group();
      g.position.set(fx, 0.02, fz);
      g.rotation.y = a * 2.1;
      scene.add(g);
      const st = new THREE.Mesh(stemGeo, stem);
      st.position.y = 0.18;
      g.add(st);
      const lf = new THREE.Mesh(leafGeo, stem);
      lf.position.set(0.1, 0.16, 0);
      lf.rotation.z = 0.4;
      g.add(lf);
      const hd = new THREE.Mesh(headGeo, heads[i % heads.length]);
      hd.position.y = 0.44;
      hd.scale.set(1, 1.15, 1);
      g.add(hd);
      const cr = new THREE.Mesh(coreGeo, core);
      cr.position.set(0, 0.46, 0.11);
      g.add(cr);
      placed++;
    }
    return placed;
  }

  // ---------------- 镜湖栅栏禁区 / 偷钓 / 私人田地 / 小商摊 ----------------
  function lakeToWorld(lx, lz) {
    return {
      x: LAKE.cx + lx * LAKE.cos + lz * LAKE.sin,
      z: LAKE.cz - lx * LAKE.sin + lz * LAKE.cos,
    };
  }
  function lakeFromWorld(x, z) {
    const wx = x - LAKE.cx,
      wz = z - LAKE.cz;
    return {
      lx: wx * LAKE.cos - wz * LAKE.sin,
      lz: wx * LAKE.sin + wz * LAKE.cos,
    };
  }
  function lakeDir(dlx, dlz) {
    return {
      x: dlx * LAKE.cos + dlz * LAKE.sin,
      z: -dlx * LAKE.sin + dlz * LAKE.cos,
    };
  }
  function inLakeZone(x, z, margin) {
    const l = lakeFromWorld(x, z),
      m = margin || 0;
    const ex = l.lx / (ZONE.a - m),
      ez = l.lz / (ZONE.b - m);
    return ex * ex + ez * ez < 1;
  }
  // 点到栅栏椭圆的有符号近似距离（外正内负）
  function fenceDepth(lx, lz) {
    const f = (lx * lx) / (ZONE.a * ZONE.a) + (lz * lz) / (ZONE.b * ZONE.b) - 1;
    const gx = (2 * lx) / (ZONE.a * ZONE.a),
      gz = (2 * lz) / (ZONE.b * ZONE.b);
    return f / (Math.sqrt(gx * gx + gz * gz) || 1e-6);
  }
  // 门开着、玩家正站在门洞里、或巡警正经过门洞时，门叶保持打开
  function gateOpenNow() {
    if (lakeGateOpen) return true;
    const l = lakeFromWorld(px, pz);
    if (Math.abs(l.lx - ZONE.a) < 0.5 && Math.abs(l.lz) < ZONE.gateHalf)
      return true;
    if (
      lakeCop &&
      Math.abs(lakeCop.lx - ZONE.a) < 1.2 &&
      Math.abs(lakeCop.lz) < 1.6
    )
      return true;
    return false;
  }
  function fenceBlocked(x, z) {
    const l = lakeFromWorld(x, z);
    // 门洞走廊要比栅栏碰撞带更宽，否则站在门外/门内侧会被椭圆碰撞带挡死
    if (Math.abs(l.lz) < ZONE.gateHalf + 0.05 && Math.abs(l.lx - ZONE.a) < 1.15)
      return !gateOpenNow();
    return Math.abs(fenceDepth(l.lx, l.lz)) < 0.32 + RADIUS;
  }
  function fieldToWorld(lx, lz) {
    const c = Math.cos(FIELD.rot),
      s = Math.sin(FIELD.rot);
    return { x: FIELD.x + lx * c + lz * s, z: FIELD.z - lx * s + lz * c };
  }
  function fieldFromWorld(x, z) {
    const c = Math.cos(FIELD.rot),
      s = Math.sin(FIELD.rot),
      wx = x - FIELD.x,
      wz = z - FIELD.z;
    return { lx: wx * c - wz * s, lz: wx * s + wz * c };
  }
  function fieldDir(dlx, dlz) {
    const c = Math.cos(FIELD.rot),
      s = Math.sin(FIELD.rot);
    return { x: dlx * c + dlz * s, z: -dlx * s + dlz * c };
  }
  function inFieldZone(x, z, shrink) {
    const l = fieldFromWorld(x, z),
      k = shrink || 0;
    return (
      Math.abs(l.lx) < FIELD.hx + 0.35 - k &&
      Math.abs(l.lz) < FIELD.hz + 0.35 - k
    );
  }
  function fieldPathAt(s) {
    const pts = fieldPathPts,
      cum = fieldPathCum,
      L = fieldPathLen;
    const d = TH.clamp(s, 0, 1) * L;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const a = pts[i - 1],
      b = pts[i];
    const seg = cum[i] - cum[i - 1] || 1,
      k = (d - cum[i - 1]) / seg;
    return {
      lx: a[0] + (b[0] - a[0]) * k,
      lz: a[1] + (b[1] - a[1]) * k,
      dlx: b[0] - a[0],
      dlz: b[1] - a[1],
    };
  }

  function exclaimTexture() {
    if (exclaimTex) return exclaimTex;
    const cv = document.createElement("canvas");
    cv.width = 96;
    cv.height = 128;
    const c = cv.getContext("2d");
    c.fillStyle = "#ff3b30";
    c.beginPath();
    c.arc(48, 48, 42, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(33, 82);
    c.lineTo(63, 82);
    c.lineTo(48, 122);
    c.closePath();
    c.fill();
    c.strokeStyle = "#fff4dc";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(48, 48, 42, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#fff4dc";
    c.font = '900 70px "Arial Black", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("!", 48, 50);
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    exclaimTex = t;
    return t;
  }
  function makeExclaim() {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: exclaimTexture(),
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    sp.scale.set(0.76, 1.0, 1);
    sp.renderOrder = 20;
    return sp;
  }

  function buildLakeZone() {
    const S = sharedMats();
    const g = new THREE.Group();
    g.position.set(LAKE.cx, 0, LAKE.cz);
    g.rotation.y = LAKE.ang;
    scene.add(g);
    const GX = ZONE.a * Math.cos(Math.asin(ZONE.gateHalf / ZONE.b));

    // 区内地路：栅栏门 -> 栈桥头
    const pa = lakeToWorld(15.2, 0),
      pb = lakeToWorld(9.6, 0),
      pc = lakeToWorld(9.4, 2.3);
    avenue(pa.x, pa.z, pb.x, pb.z, 1.8);
    avenue(pb.x, pb.z, pc.x, pc.z, 1.6);
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 24),
      TH.mat("path", 1.6, 1.6),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(pc.x, 0.052, pc.z);
    pad.receiveShadow = true;
    scene.add(pad);

    // 木栈桥（伸进湖里）
    for (let i = 0; i < 7; i++) {
      box(
        g,
        0.5,
        0.09,
        1.36,
        S.wood,
        5.35 + i * 0.5,
        PIER.top - 0.045,
        PIER.sz,
        false,
      );
    }
    [
      [5.5, 1.72],
      [5.5, 2.88],
      [7.0, 1.72],
      [7.0, 2.88],
      [8.45, 1.72],
      [8.45, 2.88],
    ].forEach((p) => {
      cyl(g, 0.075, 0.09, 1.0, 6, S.woodDark, p[0], 0.33, p[1], false);
      const cap = sphere(g, 0.085, S.gold, p[0], 0.86, p[1], 6, 5);
      cap.castShadow = false;
    });
    // 钓凳（面朝湖心）
    box(g, 0.62, 0.1, 0.62, S.wood, PIER.sx, 0.66, PIER.sz, false);
    [
      [-0.24, -0.24],
      [0.24, -0.24],
      [-0.24, 0.24],
      [0.24, 0.24],
    ].forEach((o) =>
      box(
        g,
        0.07,
        0.48,
        0.07,
        S.woodDark,
        PIER.sx + o[0],
        0.38,
        PIER.sz + o[1],
        false,
      ),
    );
    box(
      g,
      0.08,
      0.56,
      0.08,
      S.woodDark,
      PIER.sx + 0.28,
      0.98,
      PIER.sz - 0.31,
      false,
    );
    box(
      g,
      0.08,
      0.56,
      0.08,
      S.woodDark,
      PIER.sx + 0.28,
      0.98,
      PIER.sz + 0.31,
      false,
    );
    box(g, 0.1, 0.28, 0.6, S.wood, PIER.sx + 0.29, 1.2, PIER.sz, false);
    // 钓竿（斜靠在凳旁）
    const rodG = new THREE.Group();
    rodG.position.set(7.0, 0.16, 1.78);
    rodG.rotation.z = 1.02;
    g.add(rodG);
    cyl(rodG, 0.026, 0.045, 2.3, 6, S.woodDark, 0, 1.15, 0, false);
    cyl(rodG, 0.04, 0.04, 0.26, 6, S.wood, 0, 0.2, 0, false);
    const reel = cyl(rodG, 0.11, 0.11, 0.08, 10, S.iron, 0, 0.52, 0.16, false);
    reel.rotation.x = Math.PI / 2;
    // 浮标 + 鱼线（坐下偷钓时才出现）
    fishingG = new THREE.Group();
    fishingG.position.set(4.35, 0.09, 1.75);
    fishingG.userData.dynamic = true;
    g.add(fishingG);
    const bobTop = sphere(
      fishingG,
      0.11,
      TH.colorMat(0xff4b45, { roughness: 0.6 }),
      0,
      0.06,
      0,
      8,
      6,
    );
    bobTop.scale.set(1, 1.15, 1);
    cyl(
      fishingG,
      0.055,
      0.075,
      0.16,
      8,
      TH.colorMat(0xfff4dc, { roughness: 0.6 }),
      0,
      -0.07,
      0,
      false,
    );
    cyl(
      fishingG,
      0.02,
      0.02,
      0.18,
      5,
      TH.colorMat(0xffd45c, { roughness: 0.5 }),
      0,
      0.22,
      0,
      false,
    );
    {
      const a = new THREE.Vector3(0, 0.3, 0),
        b = new THREE.Vector3(0.69, 1.27, 0.03);
      const d = b.clone().sub(a),
        L = d.length();
      const line = cyl(
        fishingG,
        0.012,
        0.012,
        L,
        4,
        TH.colorMat(0xfff4dc, { roughness: 0.6 }),
        0,
        0,
        0,
        false,
      );
      line.position.copy(a).add(b).multiplyScalar(0.5);
      line.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        d.normalize(),
      );
    }
    fishingG.visible = false;
    bobber = fishingG;

    // 「禁止钓鱼」标识牌
    const makeSign = (lx, lz, rotY, tex) => {
      const sg = new THREE.Group();
      sg.position.set(lx, 0, lz);
      sg.rotation.y = rotY;
      g.add(sg);
      [-0.58, 0.58].forEach((sx) => {
        box(sg, 0.1, 1.72, 0.1, S.woodDark, sx, 0.86, 0);
        const cap = sphere(sg, 0.075, S.gold, sx, 1.76, 0, 6, 5);
        cap.castShadow = false;
        const w = lakeToWorld(
          lx + sx * Math.cos(rotY),
          lz - sx * Math.sin(rotY),
        );
        addColliderCircle(w.x, w.z, 0.22, "lakesign");
      });
      box(sg, 1.66, 0.56, 0.1, S.woodDark, 0, 1.5, 0);
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.46), mat);
      f.position.set(0, 1.5, 0.052);
      sg.add(f);
      const bk = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.46), mat);
      bk.position.set(0, 1.5, -0.052);
      bk.rotation.y = Math.PI;
      sg.add(bk);
    };
    makeSign(
      16.3,
      3.4,
      Math.PI / 2,
      textSignTexture(
        "禁止钓鱼",
        "镜湖不属于小偷之家管辖 · 违者后果自负",
        "#e0473f",
        "#fff4dc",
      ),
    );
    makeSign(
      10.9,
      4.35,
      2.4,
      textSignTexture(
        "禁止钓鱼",
        "偷偷钓也不行 · 巡警每 3 分钟来一轮（约 10 秒）",
        "#e0473f",
        "#fff4dc",
      ),
    );

    // 外围木栅栏（椭圆，除两门柱之间的门洞）
    const th0 = Math.asin(ZONE.gateHalf / ZONE.b);
    const a = ZONE.a,
      b = ZONE.b;
    const postAt = (t) => ({ x: a * Math.cos(t), z: b * Math.sin(t) });
    [-1, 1].forEach((s) => {
      const pz0 = s * ZONE.gateHalf;
      box(g, 0.44, 1.74, 0.44, S.stone, GX, 0.87, pz0);
      box(g, 0.56, 0.14, 0.56, S.woodDark, GX, 1.8, pz0, false);
      sphere(g, 0.2, S.gold, GX, 2.02, pz0, 8, 6);
      const w = lakeToWorld(GX, pz0);
      addColliderCircle(w.x, w.z, 0.3, "lakegate");
    });
    const nSeg = 44,
      tStart = th0 * 0.992,
      tEnd = Math.PI * 2 - th0 * 0.992;
    let prev = postAt(tStart);
    for (let i = 1; i <= nSeg; i++) {
      const t = tStart + (tEnd - tStart) * (i / nSeg);
      const cur = postAt(t);
      const dx = cur.x - prev.x,
        dz = cur.z - prev.z,
        len = Math.hypot(dx, dz);
      const ry = Math.atan2(dx, dz);
      [0.42, 0.98].forEach((yy) => {
        const rail = box(
          g,
          0.09,
          0.12,
          len,
          S.wood,
          (prev.x + cur.x) / 2,
          yy,
          (prev.z + cur.z) / 2,
          false,
        );
        rail.rotation.y = ry;
      });
      if (i < nSeg) {
        box(g, 0.2, 1.36, 0.2, S.woodDark, cur.x, 0.68, cur.z);
        const cap = sphere(g, 0.12, S.gold, cur.x, 1.42, cur.z, 6, 5);
        cap.castShadow = false;
      }
      prev = cur;
    }
    // 两扇栅栏门（可开合，向湖内摆开）
    gateLeaves = [];
    [-1, 1].forEach((s) => {
      const piv = new THREE.Group();
      piv.position.set(GX, 0, s * ZONE.gateHalf);
      piv.userData.dynamic = true;
      g.add(piv);
      const L = 1.62;
      [0.34, 0.78, 1.22].forEach((yy) =>
        box(piv, 0.07, 0.11, L, S.wood, 0, yy, L / 2, false),
      );
      for (let i = 0; i <= 4; i++) {
        const zz = 0.1 + (i * (L - 0.2)) / 4;
        box(piv, 0.09, 1.2, 0.09, S.woodDark, 0, 0.66, zz, false);
        const cap = sphere(piv, 0.07, S.gold, 0, 1.32, zz, 6, 5);
        cap.castShadow = false;
      }
      mergeRigid(piv);
      piv.rotation.y = s === 1 ? Math.PI : 0;
      gateLeaves.push({ piv, s, closed: s === 1 ? Math.PI : 0 });
    });
    // 巡警
    if (TH.buildPolice) {
      lakeCop = TH.buildPolice();
      lakeCop.userData.dynamic = true;
      lakeCop.visible = false;
      scene.add(lakeCop);
      lakeExclaim = makeExclaim();
      lakeExclaim.position.set(0, 2.3, 0);
      lakeExclaim.visible = false;
      lakeCop.add(lakeExclaim);
      lakeCop.lx = COP.start.lx;
      lakeCop.lz = COP.start.lz;
    }
    // 交互点
    const wg = lakeToWorld(ZONE.a, 0),
      wf = lakeToWorld(PIER.sx, PIER.sz);
    addSpot("lake-gate", "镜湖栅栏门", "打开栅栏门", wg.x, wg.z, 3.0, {
      dyn: "lake-gate",
    });
    addSpot("fishing", "湖边钓位", "坐下偷偷钓鱼", wf.x, wf.z, 2.3, {
      hidden: true,
      dyn: "fishing",
    });
  }

  function buildField() {
    const S = sharedMats();
    const g = new THREE.Group();
    g.position.set(FIELD.x, 0, FIELD.z);
    g.rotation.y = FIELD.rot;
    scene.add(g);
    // 泥土底（外圈深色 + 内圈浅色）
    const soilMat = TH.colorMat(0x8a5f3c, { roughness: 0.98 }),
      soilMat2 = TH.colorMat(0x9c6f48, { roughness: 0.98 });
    const s1 = new THREE.Mesh(new THREE.CircleGeometry(1, 44), soilMat);
    s1.rotation.x = -Math.PI / 2;
    s1.scale.set(FIELD.hx + 1.05, FIELD.hz + 1.05, 1);
    s1.position.y = 0.035;
    s1.receiveShadow = true;
    g.add(s1);
    const s2 = new THREE.Mesh(new THREE.CircleGeometry(1, 40), soilMat2);
    s2.rotation.x = -Math.PI / 2;
    s2.scale.set(FIELD.hx + 0.35, FIELD.hz + 0.35, 1);
    s2.position.y = 0.045;
    s2.receiveShadow = true;
    g.add(s2);
    // 12 块作物垄（白菜 / 玉米交错，可摘，摘完一段时间后重新长出来）
    const ridgeMat = TH.colorMat(0x6f4a2c, { roughness: 1 });
    const cabMat = TH.colorMat(0x8fd86a, { roughness: 0.85 }),
      cabCore = TH.colorMat(0xd8f5a8, { roughness: 0.8 });
    const cornMat = TH.colorMat(0x4ea857, { roughness: 0.85 }),
      cornCob = TH.colorMat(0xffd45c, { roughness: 0.75 });
    fieldPlots = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const lxp = -3.3 + c * 2.2,
          lzp = -2.25 + r * 2.25;
        const kind = (r + c) % 2 === 0 ? "cabbage" : "corn";
        // 土垄留在静态合并组；作物单独成组，便于播放拔起动画
        const pg = new THREE.Group();
        pg.position.set(lxp, 0.05, lzp);
        g.add(pg);
        box(pg, 1.8, 0.16, 1.42, ridgeMat, 0, 0.08, 0, false);
        const cg = new THREE.Group();
        cg.position.set(lxp, 0.05, lzp);
        g.add(cg);
        if (kind === "cabbage") {
          [
            [-0.45, -0.2],
            [0.42, -0.22],
            [-0.02, 0.34],
            [0.45, 0.32],
            [-0.46, 0.3],
          ].forEach((o) => {
            const bb = sphere(cg, 0.26, cabMat, o[0], 0.33, o[1], 8, 6);
            bb.scale.set(1.08, 0.8, 1.08);
          });
          [
            [-0.45, -0.2],
            [-0.02, 0.34],
          ].forEach((o) => sphere(cg, 0.13, cabCore, o[0], 0.44, o[1], 6, 5));
        } else {
          [
            [-0.46, -0.22],
            [0.0, 0.04],
            [0.46, -0.2],
            [-0.08, 0.38],
          ].forEach((o) => {
            cyl(cg, 0.045, 0.075, 1.15, 5, cornMat, o[0], 0.72, o[1]);
            const lf1 = box(
              cg,
              0.44,
              0.06,
              0.12,
              cornMat,
              o[0] + 0.13,
              0.8,
              o[1],
              false,
            );
            lf1.rotation.z = 0.5;
            const lf2 = box(
              cg,
              0.44,
              0.06,
              0.12,
              cornMat,
              o[0] - 0.13,
              0.56,
              o[1] + 0.05,
              false,
            );
            lf2.rotation.z = -0.45;
            cyl(
              cg,
              0.06,
              0.06,
              0.3,
              5,
              cornCob,
              o[0] + 0.11,
              0.86,
              o[1] + 0.07,
              false,
            );
            cone(cg, 0.05, 0.24, 5, cornCob, o[0], 1.4, o[1], false);
          });
        }
        mergeRigid(pg);
        pg.userData.dynamic = true;
        mergeRigid(cg);
        cg.userData.dynamic = true;
        fieldPlots.push({
          g: cg,
          ridge: pg,
          lx: lxp,
          lz: lzp,
          kind,
          ready: true,
          respawn: 0,
          animT: -1,
        });
      }
    }
    // 稻草人（场景标识）
    {
      const sg = new THREE.Group();
      sg.position.set(0, 0.05, -3.35);
      g.add(sg);
      const straw = TH.colorMat(0xe8c26a, { roughness: 0.9 }),
        cloth = TH.colorMat(0xc8553d, { roughness: 0.9 }),
        hatM = TH.colorMat(0xb8863f, { roughness: 0.85 }),
        inkM = TH.colorMat(0x241c36);
      cyl(sg, 0.07, 0.09, 2.1, 6, S.woodDark, 0, 1.05, 0);
      box(sg, 1.7, 0.1, 0.1, S.woodDark, 0, 1.48, 0);
      box(sg, 0.62, 0.72, 0.34, cloth, 0, 1.32, 0);
      [-1, 1].forEach((s) => {
        box(sg, 0.34, 0.36, 0.36, cloth, s * 0.72, 1.32, 0);
        box(sg, 0.28, 0.08, 0.3, straw, s * 0.98, 1.48, 0);
      });
      sphere(sg, 0.27, straw, 0, 1.92, 0, 10, 8);
      box(sg, 0.08, 0.08, 0.04, inkM, -0.1, 1.96, 0.26, false);
      box(sg, 0.08, 0.08, 0.04, inkM, 0.1, 1.96, 0.26, false);
      cyl(sg, 0.2, 0.24, 0.14, 8, cloth, 0, 2.14, 0);
      cone(sg, 0.46, 0.34, 10, hatM, 0, 2.26, 0);
      const w = fieldToWorld(0, -3.35);
      addColliderCircle(w.x, w.z, 0.36, "scarecrow");
    }
    // 「私人田地」立牌
    {
      const lg = new THREE.Group();
      lg.position.set(-2.6, 0, 4.1);
      g.add(lg);
      [-0.62, 0.62].forEach((sx) => {
        box(lg, 0.1, 1.6, 0.1, S.woodDark, sx, 0.8, 0);
        const cap = sphere(lg, 0.075, S.gold, sx, 1.64, 0, 6, 5);
        cap.castShadow = false;
        const w = fieldToWorld(-2.6 + sx, 4.1);
        addColliderCircle(w.x, w.z, 0.22, "fieldsign");
      });
      box(lg, 1.72, 0.58, 0.1, S.woodDark, 0, 1.42, 0);
      const mat = new THREE.MeshBasicMaterial({
        map: textSignTexture(
          "私人田地",
          "闲人免进 · 违者喊警察",
          "#ffd45c",
          "#fff4dc",
        ),
      });
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.46), mat);
      f.position.set(0, 1.42, 0.052);
      lg.add(f);
      const bk = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.46), mat);
      bk.position.set(0, 1.42, -0.052);
      bk.rotation.y = Math.PI;
      lg.add(bk);
    }
    // 田主的小棚屋 + 草垛
    {
      const sh = new THREE.Group();
      sh.position.set(6.6, 0, 0.9);
      g.add(sh);
      box(sh, 2.3, 1.9, 2.1, TH.mat("brickCream", 2, 1), 0, 0.95, 0);
      const roof = box(
        sh,
        3.0,
        0.16,
        2.8,
        TH.colorMat(0xb0543a, { roughness: 0.9 }),
        0,
        2.08,
        0,
      );
      roof.rotation.z = -0.14;
      box(
        sh,
        0.12,
        1.6,
        0.92,
        TH.colorMat(0x5c3a1e, { roughness: 0.9 }),
        -1.16,
        0.82,
        0.2,
      );
      const knob = sphere(sh, 0.06, S.gold, -1.24, 0.86, 0.52, 6, 5);
      knob.castShadow = false;
      cyl(
        sh,
        0.4,
        0.44,
        0.68,
        9,
        TH.colorMat(0xe8c26a, { roughness: 0.95 }),
        -1.55,
        0.34,
        -1.35,
      );
      cyl(
        sh,
        0.36,
        0.4,
        0.62,
        9,
        TH.colorMat(0xdcb65e, { roughness: 0.95 }),
        1.6,
        0.31,
        1.35,
      );
      const w = fieldToWorld(6.6, 0.9);
      addColliderOBB(w.x, w.z, 1.3, 1.2, FIELD.rot, "fieldshed");
    }
    // 田主 NPC（每 10 秒出来巡查一次）
    fieldOwner = TH.buildThief
      ? TH.buildThief(TH.resolveAvatar(TH.randomAvatar()))
      : null;
    if (fieldOwner) {
      fieldOwner.userData.dynamic = true;
      fieldOwner.visible = false;
      scene.add(fieldOwner);
      const tag = makeNameTag("田主");
      tag.position.set(0, 2.06, 0);
      fieldOwner.add(tag);
      fieldOwnerExclaim = makeExclaim();
      fieldOwnerExclaim.position.set(0, 2.62, 0);
      fieldOwnerExclaim.scale.set(0.62, 0.84, 1);
      fieldOwnerExclaim.visible = false;
      fieldOwner.add(fieldOwnerExclaim);
    }
    // 被抓时赶来的警察
    if (TH.buildPolice) {
      fieldCop = TH.buildPolice();
      fieldCop.userData.dynamic = true;
      fieldCop.visible = false;
      scene.add(fieldCop);
      const w = fieldToWorld(1.2, 6.6);
      fieldCop.position.set(w.x, 0, w.z);
      fieldCop.rotation.set(0, FIELD.rot + Math.PI, 0);
      const ex = makeExclaim();
      ex.position.set(0, 2.35, 0);
      fieldCop.add(ex);
    }
    // 田主巡查路径（棚屋门口 -> 两垄之间）
    fieldPathPts = [
      [5.2, 1.1],
      [4.55, 1.12],
      [0.0, 1.12],
      [0.0, -1.12],
    ];
    fieldPathCum = [0];
    for (let i = 1; i < fieldPathPts.length; i++) {
      fieldPathCum.push(
        fieldPathCum[i - 1] +
          Math.hypot(
            fieldPathPts[i][0] - fieldPathPts[i - 1][0],
            fieldPathPts[i][1] - fieldPathPts[i - 1][1],
          ),
      );
    }
    fieldPathLen = fieldPathCum[fieldPathCum.length - 1] || 1;
    // 交互点
    addSpot("field", "私人田地", "偷偷摘菜", FIELD.x, FIELD.z, 6.0, {
      hidden: true,
      dyn: "field",
    });
  }

  function buildMarketNpcs() {
    if (!markMarketStall || !TH.buildThief) return;
    const rot = markMarketStall.rotation.y,
      sx = markMarketStall.position.x,
      sz = markMarketStall.position.z;
    const fx = Math.sin(rot),
      fz = Math.cos(rot);
    marketPos = { x: sx + fx * 2.55, z: sz + fz * 2.55, rot };
    marketSpot = addSpot(
      "market",
      "小商摊",
      "出售渔获与作物",
      marketPos.x,
      marketPos.z,
      2.9,
      { dyn: "market" },
    );
    // 6 个收购 NPC 模型（3 个摊位位子，每个位子按批次换装）
    marketPool = [];
    for (let i = 0; i < 6; i++) {
      const rig = TH.buildThief(TH.resolveAvatar(TH.randomAvatar()));
      rig.visible = false;
      rig.userData.dynamic = true;
      const tag = makeNameTag(MARKET_NAMES[(i * 3) % MARKET_NAMES.length]);
      tag.position.set(0, 2.12, 0);
      rig.add(tag);
      scene.add(rig);
      marketPool.push(rig);
    }
    marketNpcs = [];
    for (let i = 0; i < 3; i++) {
      marketNpcs.push({
        slot: i,
        rig: null,
        state: "off",
        t: 0,
        wait: 0.6 + i * 1.5,
        dwell: 3,
        cycle: i * 2,
      });
    }
  }

  function updateMarketNpcs(dt) {
    if (!marketPos || !marketNpcs.length || !marketPool.length) return;
    const P = marketPos,
      rot = P.rot,
      fx = Math.sin(rot),
      fz = Math.cos(rot),
      rxv = Math.cos(rot),
      rzv = -Math.sin(rot);
    const toW = (lx, lz) => ({
      x: P.x + lx * rxv + lz * fx,
      z: P.z + lx * rzv + lz * fz,
    });
    const slots = [
      [-1.05, 0.05],
      [0.02, 0.26],
      [1.08, 0.05],
    ];
    const yawIn = Math.atan2(-fx, -fz),
      yawOut = Math.atan2(fx, fz);
    for (let i = 0; i < marketNpcs.length; i++) {
      const n = marketNpcs[i];
      n.t += dt;
      if (n.state === "off") {
        if (n.rig) {
          n.rig.visible = false;
          n.rig = null;
        }
        if (n.t >= n.wait) {
          n.cycle++;
          n.rig = marketPool[i + 3 * (n.cycle % 2)];
          n.state = "in";
          n.t = 0;
          n.dwell = TH.rand(2.4, 3.8);
        }
        continue;
      }
      const sl = slots[n.slot];
      if (!n.rig) {
        n.state = "off";
        n.t = 0;
        continue;
      }
      let lz = sl[1],
        yaw2 = yawIn,
        anim = "idle",
        str = 0.82;
      if (n.state === "in") {
        lz = 8.6 + (sl[1] - 8.6) * smooth01(n.t / 1.6);
        anim = "run";
        str = 0.55;
        if (n.t >= 1.6) {
          n.state = "stay";
          n.t = 0;
        }
      } else if (n.state === "stay") {
        yaw2 = yawIn + Math.sin(tTitle * 1.2 + i * 2.1) * 0.14;
        if (n.t >= n.dwell) {
          n.state = "out";
          n.t = 0;
        }
      } else if (n.state === "out") {
        lz = sl[1] + (8.8 - sl[1]) * smooth01(n.t / 1.5);
        anim = "run";
        str = 0.55;
        yaw2 = yawOut;
        if (n.t >= 1.5) {
          n.state = "off";
          n.t = 0;
          n.wait = TH.rand(0.8, 2.4);
        }
      }
      const w = toW(sl[0], lz);
      const bob = TH.animateRig
        ? TH.animateRig(n.rig, anim, tTitle + i * 1.3, str)
        : 0;
      n.rig.visible = true;
      n.rig.position.set(w.x, bob, w.z);
      n.rig.rotation.set(0, yaw2, 0);
    }
  }

  // 巡警（3 分钟一轮：走进 3 秒 / 停留 4 秒 / 走回 3 秒，合计在湖边约 10 秒；其余时间休息）
  function copPhaseAt(rt) {
    if (rt < COP.walk) return "in";
    if (rt < COP.walk + COP.stay) return "stay";
    if (rt < COP.walk * 2 + COP.stay) return "out";
    return "hide";
  }
  function lakeCopPresent() {
    return !!lakeCop && copPhaseAt(lakeClock % COP.period) !== "hide";
  }
  function updateLakeZone(dt) {
    const target = gateOpenNow() ? 1 : 0;
    lakeGateAmt = TH.damp(lakeGateAmt, target, 7, dt);
    if (!target && lakeGateAmt < 0.004) lakeGateAmt = 0;
    for (let i = 0; i < gateLeaves.length; i++) {
      const gl = gateLeaves[i];
      gl.piv.rotation.y = gl.closed + gl.s * 1.75 * lakeGateAmt;
    }
    if (bobber) {
      fishingG.visible = fishing;
      if (fishing) {
        const dip =
          fishDip > 0
            ? Math.sin(((0.55 - fishDip) / 0.55) * Math.PI) * 0.16
            : 0;
        bobber.position.y = 0.09 + Math.sin(tTitle * 3.1) * 0.022 - dip;
      }
    }
    if (lakeCaughtT > 0) lakeCaughtT = Math.max(0, lakeCaughtT - dt);
    if (lakeGrace > 0) lakeGrace = Math.max(0, lakeGrace - dt);
    if (!lakeCop) return;
    lakeClock += dt;
    const rt = lakeClock % COP.period;
    const phase = copPhaseAt(rt);
    if (phase === "hide") {
      // 巡警离场休息：整段不出现、不预警、不抓人
      lakeCop.visible = false;
      lakeCop.lx = COP.start.lx;
      lakeCop.lz = COP.start.lz;
      if (lakeExclaim) lakeExclaim.visible = false;
      return;
    }
    const A = COP.start,
      B = COP.stop;
    let s;
    if (phase === "in") s = TH.clamp(rt / COP.walk, 0, 1);
    else if (phase === "stay") s = 1;
    else s = TH.clamp(1 - (rt - COP.walk - COP.stay) / COP.walk, 0, 1);
    const e = phase === "stay" ? 1 : smooth01(s);
    const lx = A.lx + (B.lx - A.lx) * e,
      lz = A.lz + (B.lz - A.lz) * e;
    lakeCop.lx = lx;
    lakeCop.lz = lz;
    const w = lakeToWorld(lx, lz);
    const moving = phase !== "stay";
    let ry;
    if (moving) {
      const sg = phase === "in" ? 1 : -1;
      const d = lakeDir((B.lx - A.lx) * sg, (B.lz - A.lz) * sg);
      ry = Math.atan2(d.x, d.z);
    } else {
      const d = lakeDir(PIER.sx - B.lx, PIER.sz - B.lz);
      ry = Math.atan2(d.x, d.z) + Math.sin(tTitle * 1.7) * 0.42;
    }
    const bob = TH.animateRig
      ? TH.animateRig(
          lakeCop,
          moving ? "run" : "idle",
          tTitle,
          moving ? 0.62 : 0.85,
        )
      : 0;
    lakeCop.visible = true;
    lakeCop.position.set(w.x, groundYAt(w.x, w.z) + bob, w.z);
    lakeCop.rotation.set(0, ry, 0);
    const pd = Math.hypot(w.x - px, w.z - pz);
    const inside = inLakeZone(px, pz, 0);
    if (lakeExclaim) {
      const on = pd < COP.warnR * 1.15 && (inside || phase !== "out");
      lakeExclaim.visible = on;
      if (on) {
        const k = 1 + Math.sin(tTitle * 8) * 0.12;
        lakeExclaim.scale.set(0.76 * k, 1.0 * k, 1);
      }
    }
    if (inside && lakeGrace <= 0 && lakeCaughtT <= 0 && pd < COP.catchR) {
      lakeGrace = 2.6;
      lakeCaughtT = 1.8;
      standUp(true);
      if (Town.onLakeCaught) {
        try {
          Town.onLakeCaught();
        } catch (err) {
          /* 忽略回调错误 */
        }
      }
      expelFromLake();
    }
  }

  // 田主巡查（10 秒一轮：4.4s 后开门预警 -> 走出 -> 驻守张望 -> 走回）
  function updateField(dt) {
    if (!fieldOwner) return;
    fieldClock += dt;
    if (fieldGrace > 0) fieldGrace = Math.max(0, fieldGrace - dt);
    if (fieldCopT > 0) {
      fieldCopT = Math.max(0, fieldCopT - dt);
      if (fieldCopT <= 0 && fieldCop) fieldCop.visible = false;
      else if (fieldCop && TH.animateRig) {
        const bob = TH.animateRig(fieldCop, "idle", tTitle, 0.8);
        const w = fieldToWorld(1.2, 6.6);
        fieldCop.position.set(w.x, bob, w.z);
      }
    }
    for (let i = 0; i < fieldPlots.length; i++) {
      const pl = fieldPlots[i];
      if (pl.animT >= 0) {
        // 拔起动画：作物被向上拽出、歪倒并缩小消失
        pl.animT = Math.min(1, pl.animT + dt / 0.36);
        const k = pl.animT;
        pl.g.position.set(pl.lx, 0.05 + k * 1.05, pl.lz);
        pl.g.rotation.set(k * 0.28, 0, k * 0.9);
        const sc = Math.max(0.02, 1 - k * 0.96);
        pl.g.scale.set(sc, sc, sc);
        if (k >= 1) {
          pl.animT = -1;
          pl.g.visible = false;
        }
      }
      if (!pl.ready) {
        pl.respawn -= dt;
        if (pl.respawn <= 0) {
          pl.ready = true;
          pl.g.visible = true;
          pl.g.position.set(pl.lx, 0.05, pl.lz);
          pl.g.rotation.set(0, 0, 0);
          pl.g.scale.setScalar(1);
        }
      }
    }
    const rt = fieldClock % 10;
    let show = false,
      s = 0,
      moving = false,
      warn = false,
      alert = false,
      phase = "off";
    if (rt >= 4.4 && rt < 5.2) {
      show = true;
      s = 0;
      warn = true;
      phase = "warn";
    } else if (rt >= 5.2 && rt < 7.4) {
      show = true;
      s = smooth01((rt - 5.2) / 2.2);
      moving = true;
      alert = true;
      phase = "in";
    } else if (rt >= 7.4 && rt < 8.8) {
      show = true;
      s = 1;
      alert = true;
      phase = "watch";
    } else if (rt >= 8.8 && rt < 10) {
      show = true;
      s = 1 - smooth01((rt - 8.8) / 1.2);
      moving = true;
      alert = true;
      phase = "out";
    }
    fieldOwnerPhase = phase;
    fieldOwner.visible = show;
    if (show) {
      const p = fieldPathAt(s);
      const w = fieldToWorld(p.lx, p.lz);
      let ry;
      if (moving) {
        const sg = phase === "out" ? -1 : 1;
        const d = fieldDir(p.dlx * sg, p.dlz * sg);
        ry = Math.atan2(d.x, d.z);
      } else {
        const base = fieldDir(0, -1);
        ry = Math.atan2(base.x, base.z) + Math.sin(tTitle * 1.9) * 0.5;
      }
      const bob = TH.animateRig
        ? TH.animateRig(
            fieldOwner,
            moving ? "run" : "idle",
            tTitle,
            moving ? 0.62 : 0.85,
          )
        : 0;
      fieldOwner.position.set(w.x, bob, w.z);
      fieldOwner.rotation.set(0, ry, 0);
      if (fieldOwnerExclaim) {
        fieldOwnerExclaim.visible = warn || alert;
        const k = 1 + Math.sin(tTitle * 8) * 0.12;
        fieldOwnerExclaim.scale.set(0.62 * k, 0.84 * k, 1);
      }
    } else if (fieldOwnerExclaim) fieldOwnerExclaim.visible = false;
    if (
      show &&
      rt >= 5.6 &&
      fieldGrace <= 0 &&
      fieldCopT <= 0 &&
      inFieldZone(px, pz, 0)
    ) {
      fieldGrace = 2.4;
      fieldCopT = 3.6;
      if (fieldCop) fieldCop.visible = true;
      if (Town.onFieldCaught) {
        try {
          Town.onFieldCaught();
        } catch (e) {
          /* 忽略回调错误 */
        }
      }
      expelFromField();
    }
  }

  // 被巡警 / 田主抓到后送出禁区
  function expelFromLake() {
    if (sitState) standUp(true);
    cancelPick();
    perch = null;
    const w = lakeToWorld(ZONE.a + 2.6, 0.6);
    px = w.x;
    pz = w.z;
    yaw = Math.atan2(px, pz);
    pitch = -0.04;
    faceYaw = yaw + Math.PI;
    camGround = 0;
    petPos.x = px + Math.sin(yaw) * 1.7 + Math.cos(yaw) * 0.85;
    petPos.z = pz + Math.cos(yaw) * 1.7 - Math.sin(yaw) * 0.85;
    updateCamera(0);
  }
  function expelFromField() {
    if (sitState) standUp(true);
    cancelPick();
    perch = null;
    const w = fieldToWorld(0.6, 6.6);
    px = w.x;
    pz = w.z;
    yaw = Math.atan2(px, pz);
    pitch = -0.04;
    faceYaw = yaw + Math.PI;
    camGround = 0;
    petPos.x = px + Math.sin(yaw) * 1.7 + Math.cos(yaw) * 0.85;
    petPos.z = pz + Math.cos(yaw) * 1.7 - Math.sin(yaw) * 0.85;
    updateCamera(0);
  }

  function toggleLakeGate() {
    if (ride || mode !== "explore") return lakeGateOpen;
    lakeGateOpen = !lakeGateOpen;
    return lakeGateOpen;
  }

  function setRodSec(sec) {
    const v = Number(sec);
    if (isFinite(v) && v > 0) {
      fishSec = TH.clamp(v, 1, 30);
      if (fishProgress > fishSec) fishProgress = 0;
    }
    return fishSec;
  }

  // 坐下（长椅 / 钓凳）
  function sitAt(spot) {
    if (!spot || ride || mode !== "explore" || perch || mounted || pickAnim)
      return false;
    if (sitState) standUp(true);
    if (spot.id === "fishing") {
      if (season === "winter") return false;
      const w = lakeToWorld(PIER.sx, PIER.sz);
      sitState = {
        kind: "fish",
        spot: spot,
        x: w.x,
        z: w.z,
        yaw: FISH_YAW,
        base: PIER.seat,
        rigY: PIER.seat - 0.74,
      };
      fishing = true;
      fishProgress = 0;
      fishDip = 0;
    } else if (spot.id === "bench") {
      const b = benches.find((it) => it.spot === spot);
      if (!b) return false;
      sitState = {
        kind: "bench",
        spot: spot,
        x: b.x,
        z: b.z,
        yaw: b.rotY,
        base: b.seat,
        rigY: b.seat - 0.74,
      };
      fishing = false;
    } else return false;
    px = sitState.x;
    pz = sitState.z;
    yaw = sitState.yaw + Math.PI;
    pitch = -0.04;
    faceYaw = sitState.yaw;
    if (fishingG) fishingG.visible = fishing;
    updateCamera(0);
    return true;
  }
  // 起身（silent=true 时只改状态与位置，不立刻刷新镜头）
  function standUp(silent) {
    if (!sitState) return false;
    const st = sitState;
    sitState = null;
    fishing = false;
    fishProgress = 0;
    fishDip = 0;
    if (fishingG) fishingG.visible = false;
    if (st.kind === "bench") {
      const fx = Math.sin(st.yaw),
        fz = Math.cos(st.yaw);
      let nx = st.x + fx * 1.3,
        nz = st.z + fz * 1.3;
      if (!canStand(nx, nz)) {
        nx = st.x - fx * 1.3;
        nz = st.z - fz * 1.3;
        if (!canStand(nx, nz)) {
          nx = st.x;
          nz = st.z;
        }
      }
      px = nx;
      pz = nz;
      yaw = st.yaw + Math.PI;
    } else {
      px = st.x;
      pz = st.z;
    }
    pitch = -0.04;
    faceYaw = st.yaw;
    camGround = groundYAt(px, pz);
    if (!silent) updateCamera(0);
    return true;
  }

  function fountainDismount() {
    if (!perch) return { ok: false, tier: -1 };
    const a = perch.a;
    const dirs = [
      0,
      0.35,
      -0.35,
      0.7,
      -0.7,
      1.1,
      -1.1,
      1.5,
      -1.5,
      2.1,
      -2.1,
      Math.PI,
    ];
    let landX = Math.cos(a) * 4.7,
      landZ = Math.sin(a) * 4.7;
    for (let i = 0; i < dirs.length; i++) {
      const aa = a + dirs[i];
      const tx = Math.cos(aa) * 4.7,
        tz = Math.sin(aa) * 4.7;
      if (canStand(tx, tz)) {
        landX = tx;
        landZ = tz;
        break;
      }
    }
    perch = null;
    px = landX;
    pz = landZ;
    faceYaw = yaw + Math.PI;
    camGround = 0;
    updateCamera(0);
    return { ok: true, tier: -1 };
  }
  // 跳上喷泉：地面 -> 池沿 -> 中层 -> 上层 -> 顶端 -> 跳回地面
  function fountainNext() {
    if (ride || mode !== "explore" || sitState || mounted || pickAnim)
      return { ok: false, tier: -1 };
    if (!perch) {
      let a = Math.atan2(pz, px);
      if (Math.hypot(px, pz) < 0.05) a = 0;
      perch = { tier: 0, a: a, anim: 0, fromY: 0, toY: FTIER[0].y, yNow: 0 };
      px = Math.cos(a) * FTIER[0].r;
      pz = Math.sin(a) * FTIER[0].r;
      yaw = Math.atan2(Math.cos(a), Math.sin(a));
      pitch = -0.04;
      faceYaw = Math.atan2(-Math.cos(a), -Math.sin(a));
      updateCamera(0);
      return { ok: true, tier: 0 };
    }
    if (perch.tier < 3) {
      const nt = perch.tier + 1,
        oldY = perch.yNow;
      perch.tier = nt;
      perch.anim = 0;
      perch.fromY = oldY;
      perch.toY = FTIER[nt].y;
      const a = perch.a;
      px = Math.cos(a) * FTIER[nt].r;
      pz = Math.sin(a) * FTIER[nt].r;
      return { ok: true, tier: nt };
    }
    return fountainDismount();
  }

  // 偷摘田里最近的一株成熟作物：先播放弯腰拔菜动画，作物沿弧线飞进背包后由回调结算
  function tryPickCrop(count, cap) {
    if (ride || mode !== "explore") return { ok: false, reason: "busy" };
    if (mounted) return { ok: false, reason: "mounted" };
    if (pickAnim || sitState || perch) return { ok: false, reason: "busy" };
    if (!inFieldZone(px, pz, 0)) return { ok: false, reason: "outside" };
    if (count >= cap) return { ok: false, reason: "full" };
    const l = fieldFromWorld(px, pz);
    let best = null,
      bd = Infinity;
    for (let i = 0; i < fieldPlots.length; i++) {
      const pl = fieldPlots[i];
      if (!pl.ready) continue;
      const d = Math.hypot(pl.lx - l.lx, pl.lz - l.lz);
      if (d < bd) {
        bd = d;
        best = pl;
      }
    }
    if (!best || bd > 4.2) return { ok: false, reason: "empty" };
    const w = fieldToWorld(best.lx, best.lz);
    pickAnim = {
      t: 0,
      dur: 1.02,
      plot: best,
      kind: best.kind,
      carry: count,
      cap: cap,
      sprung: false,
      yawT: Math.atan2(w.x - px, w.z - pz),
    };
    return {
      ok: true,
      anim: true,
      pending: true,
      kind: best.kind,
      left: fieldPlots.filter((q) => q.ready).length,
    };
  }
  function cancelPick() {
    if (pickAnim) {
      const pl = pickAnim.plot;
      if (pl && !pl.ready) {
        pl.animT = -1;
        pl.g.visible = false;
        pl.g.position.set(pl.lx, 0.05, pl.lz);
        pl.g.rotation.set(0, 0, 0);
        pl.g.scale.setScalar(1);
      }
      pickAnim = null;
    }
    for (let i = 0; i < flyCrops.length; i++) {
      const f = flyCrops[i];
      if (f.g && f.g.parent) scene.remove(f.g);
    }
    flyCrops = [];
  }
  function makeFlyCrop(kind) {
    const g = new THREE.Group();
    g.userData.dynamic = true;
    if (kind === "corn") {
      const cob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.105, 0.36, 7),
        TH.colorMat(0xffd45c, { roughness: 0.6 }),
      );
      g.add(cob);
      const lf = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.26, 6),
        TH.colorMat(0x4ea857, { roughness: 0.85 }),
      );
      lf.rotation.x = Math.PI;
      lf.position.y = -0.17;
      g.add(lf);
    } else {
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 9, 7),
        TH.colorMat(0x8fd86a, { roughness: 0.8 }),
      );
      b.scale.set(1.08, 0.85, 1.08);
      g.add(b);
      const c = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 7, 5),
        TH.colorMat(0xd8f5a8, { roughness: 0.75 }),
      );
      c.position.set(0, 0.06, 0.14);
      g.add(c);
    }
    return g;
  }
  function bagWorldPos() {
    const gy = groundYAt(px, pz);
    return {
      x: px - Math.sin(faceYaw) * 0.34,
      y: gy + 1.12,
      z: pz - Math.cos(faceYaw) * 0.34,
    };
  }
  function updatePick(dt) {
    if (pickAnim) {
      const pa = pickAnim;
      pa.t += dt;
      // 转身面向目标作物
      let df = pa.yawT - faceYaw;
      while (df > Math.PI) df -= Math.PI * 2;
      while (df < -Math.PI) df += Math.PI * 2;
      faceYaw += df * (viewMode === "tp" ? 1 - Math.exp(-14 * dt) : 1);
      if (pa.t > pa.dur * 0.62 && Math.abs(df) < 0.05) faceYaw = pa.yawT;
      const tt = TH.clamp(pa.t / pa.dur, 0, 1);
      if (!pa.sprung && tt >= 0.34) {
        pa.sprung = true;
        const pl = pa.plot;
        pl.ready = false;
        pl.respawn = TH.rand(14, 19);
        pl.animT = 0.001;
        const w = fieldToWorld(pl.lx, pl.lz);
        const gFly = makeFlyCrop(pa.kind);
        scene.add(gFly);
        flyCrops.push({
          g: gFly,
          t: 0,
          dur: 0.46,
          kind: pa.kind,
          a: { x: w.x, y: groundYAt(w.x, w.z) + 0.62, z: w.z },
        });
        if (Town.onCropPulled) {
          try {
            Town.onCropPulled(pa.kind);
          } catch (e) {
            /* 忽略回调错误 */
          }
        }
      }
      if (tt >= 1) pickAnim = null;
    }
    for (let i = flyCrops.length - 1; i >= 0; i--) {
      const f = flyCrops[i];
      f.t += dt;
      const k = TH.clamp(f.t / f.dur, 0, 1);
      const b = bagWorldPos();
      const e = smooth01(k);
      f.g.position.set(
        f.a.x + (b.x - f.a.x) * e,
        f.a.y + (b.y - f.a.y) * e + Math.sin(k * Math.PI) * 1.15,
        f.a.z + (b.z - f.a.z) * e,
      );
      f.g.rotation.y += dt * 9;
      f.g.rotation.x = k * 2.4;
      const sc = 1 - 0.42 * k * k;
      f.g.scale.setScalar(sc);
      if (k >= 1) {
        scene.remove(f.g);
        f.g.traverse((o) => {
          if (o.isMesh && o.geometry) o.geometry.dispose();
        });
        flyCrops.splice(i, 1);
        bagPulse = 1;
        if (bagModel) syncBagModel();
        if (Town.onCropPicked) {
          try {
            Town.onCropPicked(f.kind);
          } catch (e2) {
            /* 忽略回调错误 */
          }
        }
      }
    }
    if (bagPulse > 0) {
      bagPulse = Math.max(0, bagPulse - dt * 3.4);
      if (bagModel) syncBagModel();
    }
  }

  // 背包模型（挂在角色上身背后，弯腰时跟着一起动；袋口露出已偷到的玉米 / 白菜）
  function ensureBagModel() {
    if (!playerRig) return null;
    if (bagModel && bagModel.parent) return bagModel;
    const u = playerRig.userData;
    if (!u || !u.upper) return null;
    bagModel = new THREE.Group();
    bagModel.position.set(0, 1.06, -0.37);
    bagModel.rotation.x = 0.1;
    const sackMat = TH.colorMat(0x2b2840, { roughness: 0.92 });
    const sackLite = TH.colorMat(0x3d3960, { roughness: 0.9 });
    const ropeMat = TH.colorMat(0xffd45c, { roughness: 0.5, metalness: 0.3 });
    bagBody = new THREE.Group();
    bagModel.add(bagBody);
    const sb = sphere(bagBody, 0.3, sackMat, 0, 0.0, 0, 10, 8);
    sb.scale.set(0.92, 1.0, 0.64);
    const patch = sphere(bagBody, 0.1, sackLite, 0.12, -0.08, -0.16, 8, 6);
    patch.scale.set(1, 1, 0.35);
    cyl(bagBody, 0.12, 0.16, 0.14, 9, sackLite, 0, 0.3, 0);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.032, 6, 14),
      ropeMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.37, 0);
    rim.castShadow = false;
    bagBody.add(rim);
    // 肩带：从双肩绕到袋口
    const stL = tube(
      bagModel,
      [-0.19, 0.46, 0.2],
      [-0.13, 0.34, -0.04],
      0.03,
      ropeMat,
      5,
    );
    stL.castShadow = false;
    const stR = tube(
      bagModel,
      [0.19, 0.46, 0.2],
      [0.13, 0.34, -0.04],
      0.03,
      ropeMat,
      5,
    );
    stR.castShadow = false;
    // 袋身上的金色小偷徽章
    const badge = sphere(
      bagBody,
      0.075,
      TH.colorMat(0xffd45c, { roughness: 0.45, metalness: 0.35 }),
      0,
      0.05,
      -0.19,
      8,
      6,
    );
    badge.scale.set(1, 1, 0.38);
    // 袋口里露出的玉米 / 白菜
    const cornMat = TH.colorMat(0xffd45c, { roughness: 0.6 }),
      leafMat = TH.colorMat(0x4ea857, { roughness: 0.85 });
    const cabMat = TH.colorMat(0x8fd86a, { roughness: 0.8 }),
      cabCore = TH.colorMat(0xd8f5a8, { roughness: 0.75 });
    const cornSlots = [
      [-0.17, 0.36, -0.03],
      [-0.02, 0.43, 0.03],
      [0.14, 0.37, -0.02],
      [-0.08, 0.52, 0.02],
      [0.08, 0.54, -0.04],
    ];
    const cabSlots = [
      [0.19, 0.31, 0.1],
      [0.03, 0.35, 0.13],
      [-0.16, 0.3, 0.11],
      [0.11, 0.46, 0.1],
      [-0.06, 0.48, 0.12],
    ];
    bagItems = { corn: [], cabbage: [] };
    cornSlots.forEach((p) => {
      const gi = new THREE.Group();
      gi.position.set(p[0], p[1], p[2]);
      gi.rotation.z = -p[0] * 1.6;
      gi.visible = false;
      bagBody.add(gi);
      const cob = cyl(gi, 0.055, 0.068, 0.26, 6, cornMat, 0, 0.05, 0, false);
      const lf = cone(gi, 0.07, 0.15, 5, leafMat, 0, -0.09, 0.03, false);
      lf.rotation.x = Math.PI;
      bagItems.corn.push(gi);
    });
    cabSlots.forEach((p) => {
      const gi = new THREE.Group();
      gi.position.set(p[0], p[1], p[2]);
      gi.visible = false;
      bagBody.add(gi);
      sphere(gi, 0.115, cabMat, 0, 0.05, 0, 8, 6, false);
      sphere(gi, 0.06, cabCore, 0, 0.09, -0.06, 6, 5, false);
      bagItems.cabbage.push(gi);
    });
    u.upper.add(bagModel);
    syncBagModel();
    return bagModel;
  }
  function syncBagModel() {
    if (!bagModel) return;
    const cap = bagVisual.cap || 0;
    bagModel.visible = cap > 0;
    if (!bagModel.visible) return;
    const total = Math.min(
      cap,
      (bagVisual.corn || 0) + (bagVisual.cabbage || 0),
    );
    const k = cap > 0 ? total / cap : 0;
    const sc = 0.9 + k * 0.22 + bagPulse * 0.13;
    if (bagBody) bagBody.scale.set(sc, 0.94 + k * 0.2 + bagPulse * 0.15, sc);
    if (bagItems) {
      for (let i = 0; i < bagItems.corn.length; i++)
        bagItems.corn[i].visible = i < (bagVisual.corn || 0);
      for (let i = 0; i < bagItems.cabbage.length; i++)
        bagItems.cabbage[i].visible = i < (bagVisual.cabbage || 0);
    }
  }
  function setBagVisual(loot, cap) {
    loot = loot || {};
    bagVisual = {
      corn: Math.max(0, Math.floor(loot.corn || 0)),
      cabbage: Math.max(0, Math.floor(loot.cabbage || 0)),
      cap: Math.max(0, Math.floor(cap || 0)),
    };
    if (playerRig && bagVisual.cap > 0 && !(bagModel && bagModel.parent))
      ensureBagModel();
    syncBagModel();
    return {
      corn: bagVisual.corn,
      cabbage: bagVisual.cabbage,
      cap: bagVisual.cap,
    };
  }

  // 动态交互点文字（坐下 / 起身 / 开门 / 跳喷泉 / 摘菜 / 卖货）
  function refreshSpotLabels() {
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      if (!s.dyn) continue;
      if (s.dyn === "bench")
        s.label =
          sitState && sitState.kind === "bench" && sitState.spot === s
            ? "起身离开长椅"
            : "坐下休息";
      else if (s.dyn === "fishing")
        s.label =
          season === "winter"
            ? "湖面结冰 · 冬天不能钓鱼"
            : sitState && sitState.kind === "fish"
              ? "起身（不钓了）"
              : "坐下偷偷钓鱼";
      else if (s.dyn === "fountain")
        s.label = !perch
          ? "跳上喷泉池沿"
          : perch.tier < 3
            ? "往喷泉更高一层跳"
            : "跳回地面";
      else if (s.dyn === "lake-gate")
        s.label = lakeGateOpen ? "关上栅栏门" : "打开栅栏门";
      else if (s.dyn === "field")
        s.label = pickAnim ? "正在弯腰摘菜…" : "偷偷摘菜";
      else if (s.dyn === "market") s.label = "在小商摊卖货";
    }
  }

  function lakeState() {
    const l = lakeFromWorld(px, pz);
    const inside = inLakeZone(px, pz, 0);
    const rt = lakeClock % COP.period;
    let cop = null,
      pd = 999;
    const phase = copPhaseAt(rt);
    const present = !!lakeCop && phase !== "hide";
    if (lakeCop) {
      const cw = lakeToWorld(lakeCop.lx, lakeCop.lz);
      pd = Math.hypot(cw.x - px, cw.z - pz);
      cop = {
        lx: +lakeCop.lx.toFixed(2),
        lz: +lakeCop.lz.toFixed(2),
        x: +cw.x.toFixed(2),
        z: +cw.z.toFixed(2),
        dist: +pd.toFixed(2),
        roundT: +rt.toFixed(2),
        phase: phase,
        present: present,
        visible: !!lakeCop.visible,
      };
    }
    return {
      inside: inside,
      lx: +l.lx.toFixed(2),
      lz: +l.lz.toFixed(2),
      gateOpen: lakeGateOpen,
      gateAmt: +lakeGateAmt.toFixed(2),
      gatePassable: gateOpenNow(),
      sitting: !!(sitState && sitState.kind === "fish"),
      benchSit: !!(sitState && sitState.kind === "bench"),
      perchTier: perch ? perch.tier : null,
      fishing: fishing,
      fishProgress: +fishProgress.toFixed(2),
      fishSec: fishSec,
      fishDip: +fishDip.toFixed(2),
      warn: inside && present && pd < COP.warnR,
      strong: inside && present && pd < COP.strongR,
      exclaim: !!(lakeExclaim && lakeExclaim.visible),
      cop: cop,
      caughtT: +lakeCaughtT.toFixed(2),
      grace: +lakeGrace.toFixed(2),
      period: COP.period,
      walk: COP.walk,
      stay: COP.stay,
      frozen: season === "winter",
      season: season,
    };
  }
  function fieldState() {
    const l = fieldFromWorld(px, pz);
    const rt = fieldClock % 10;
    return {
      inside: inFieldZone(px, pz, 0),
      lx: +l.lx.toFixed(2),
      lz: +l.lz.toFixed(2),
      cycleT: +rt.toFixed(2),
      period: 10,
      phase: fieldOwnerPhase,
      ownerVisible: !!(fieldOwner && fieldOwner.visible),
      warn: rt >= 4.4 && rt < 5.6,
      alert:
        fieldOwnerPhase === "in" ||
        fieldOwnerPhase === "watch" ||
        fieldOwnerPhase === "out",
      exclaim: !!(fieldOwnerExclaim && fieldOwnerExclaim.visible),
      copT: +fieldCopT.toFixed(2),
      copVisible: !!(fieldCop && fieldCop.visible),
      grace: +fieldGrace.toFixed(2),
      ready: fieldPlots.filter((p) => p.ready).length,
      total: fieldPlots.length,
      plots: fieldPlots.map((p) => ({
        kind: p.kind,
        ready: p.ready,
        lx: p.lx,
        lz: p.lz,
        anim: p.animT >= 0,
      })),
      picking: !!pickAnim,
      pickT: pickAnim ? +pickAnim.t.toFixed(2) : 0,
      pickKind: pickAnim ? pickAnim.kind : "",
      sprung: !!(pickAnim && pickAnim.sprung),
      flying: flyCrops.length,
      bag: {
        corn: bagVisual.corn,
        cabbage: bagVisual.cabbage,
        cap: bagVisual.cap,
      },
      bagModel: !!(bagModel && bagModel.visible),
    };
  }
  function marketState() {
    if (!marketPos) return null;
    return {
      x: +marketPos.x.toFixed(2),
      z: +marketPos.z.toFixed(2),
      rot: +marketPos.rot.toFixed(3),
      spotR: marketSpot ? marketSpot.r : 0,
      npcs: marketNpcs.map((n) => ({
        slot: n.slot,
        state: n.state,
        visible: !!(n.rig && n.rig.visible),
      })),
      stall: markMarketStall
        ? {
            x: +markMarketStall.position.x.toFixed(2),
            z: +markMarketStall.position.z.toFixed(2),
          }
        : null,
    };
  }
  function zoneInfo() {
    const wg = lakeToWorld(ZONE.a, 0),
      ws = lakeToWorld(PIER.sx, PIER.sz),
      wh = lakeToWorld(9.0, 2.3),
      wb = lakeToWorld(4.35, 1.75);
    const wout = lakeToWorld(ZONE.a + 2.2, 0.5),
      fout = fieldToWorld(0.6, 6.6);
    const wsl = lakeToWorld(16.3, 3.4),
      wsl2 = lakeToWorld(10.9, 4.35);
    const b0 = benches[0];
    return {
      zone: ZONE,
      cop: COP,
      pier: PIER,
      fishYaw: FISH_YAW,
      tiers: FTIER,
      gate: { x: +wg.x.toFixed(2), z: +wg.z.toFixed(2) },
      outside: { x: +wout.x.toFixed(2), z: +wout.z.toFixed(2) },
      gateIn: lakeToWorld(14.3, 0),
      gateFarIn: lakeToWorld(12.6, 0),
      stool: { x: +ws.x.toFixed(2), z: +ws.z.toFixed(2) },
      pierHead: { x: +wh.x.toFixed(2), z: +wh.z.toFixed(2) },
      bobber: { x: +wb.x.toFixed(2), z: +wb.z.toFixed(2) },
      sign1: lakeToWorld(16.3, 3.4),
      sign2: wsl2,
      field: {
        x: +FIELD.x.toFixed(2),
        z: +FIELD.z.toFixed(2),
        rot: +FIELD.rot.toFixed(3),
        hx: FIELD.hx,
        hz: FIELD.hz,
      },
      fieldOutside: { x: +fout.x.toFixed(2), z: +fout.z.toFixed(2) },
      market: marketPos
        ? {
            x: +marketPos.x.toFixed(2),
            z: +marketPos.z.toFixed(2),
            rot: +marketPos.rot.toFixed(3),
          }
        : null,
      bench0: b0
        ? {
            x: +b0.x.toFixed(2),
            z: +b0.z.toFixed(2),
            rotY: +b0.rotY.toFixed(3),
          }
        : null,
      benches: benches.length,
    };
  }

  // ① 彩虹摩天轮
  function buildFerris() {
    const cx = LAND.ferris.x,
      cz = LAND.ferris.z;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    scene.add(g);
    const S = sharedMats();
    cyl(g, 3.95, 4.25, 0.34, 22, S.stone, 0, 0.17, 0, false);
    cyl(
      g,
      3.6,
      3.6,
      0.14,
      22,
      TH.colorMat(0xffe9c4, { roughness: 0.85 }),
      0.2,
      0.41,
      0,
      false,
    );
    // A 字支架
    [-2.05, 2.05].forEach((sx) => {
      [-1, 1].forEach((sz) => {
        const leg = box(g, 0.32, 13.2, 0.32, S.iron, sx, 6.3, sz * 1.3);
        leg.rotation.x = sz * 0.2;
      });
      box(g, 0.24, 0.24, 2.4, S.iron, sx, 4.6, 0);
      box(g, 0.24, 0.24, 1.1, S.iron, sx, 8.7, 0);
    });
    box(g, 4.5, 0.42, 0.42, S.iron, 0, 12.0, 0);
    // 轮盘
    const hubY = 12.0,
      R = 8.8,
      zOff = 0.46;
    const wheel = new THREE.Group();
    wheel.position.set(0, hubY, zOff);
    g.add(wheel);
    wheel.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(R, 0.2, 8, 60),
        new THREE.MeshStandardMaterial({
          color: 0xff6f91,
          roughness: 0.5,
          metalness: 0.2,
        }),
      ),
    );
    wheel.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(R - 0.85, 0.11, 6, 52),
        new THREE.MeshStandardMaterial({
          color: 0xffd45c,
          roughness: 0.45,
          metalness: 0.3,
        }),
      ),
    );
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.8, 14),
      S.gold,
    );
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    const hub2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 1.3, 12),
      S.iron,
    );
    hub2.rotation.x = Math.PI / 2;
    hub2.position.z = -0.1;
    wheel.add(hub2);
    const bulbCols = [0xff6f91, 0xffd45c, 0x6fe0ff, 0x8ff0a8, 0xc79bff];
    const bulbMats = bulbCols.map(
      (c) =>
        new THREE.MeshStandardMaterial({
          color: c,
          emissive: c,
          emissiveIntensity: 1.3,
          roughness: 0.3,
        }),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spoke = box(
        wheel,
        0.1,
        R - 0.6,
        0.1,
        S.iron,
        (Math.cos(a) * (R - 0.6)) / 2,
        (Math.sin(a) * (R - 0.6)) / 2,
        0,
        false,
      );
      spoke.rotation.z = a - Math.PI / 2;
      const brace = box(
        wheel,
        0.07,
        R * 0.52,
        0.07,
        S.iron,
        Math.cos(a + 0.39) * 2.6,
        Math.sin(a + 0.39) * 2.6,
        0,
        false,
      );
      brace.rotation.z = a + 0.39 - Math.PI / 2;
      const b1 = sphere(
        wheel,
        0.17,
        bulbMats[i % 5],
        Math.cos(a + 0.39) * R,
        Math.sin(a + 0.39) * R,
        0,
        8,
        6,
      );
      b1.castShadow = false;
    }
    // 轿厢（保持竖直）
    const gondolas = [];
    const gCols = [
      0xff6f91, 0xffd45c, 0x3f8cff, 0x2fbfa8, 0xa06bff, 0xff8a3d, 0x6fd8ff,
      0xff9ec4,
    ];
    const winMat = TH.colorMat(0x2a1d2e, { roughness: 0.4 });
    for (let i = 0; i < 8; i++) {
      const hg = new THREE.Group();
      const cm = TH.colorMat(gCols[i], { roughness: 0.55, metalness: 0.1 });
      box(hg, 0.1, 0.52, 0.1, S.iron, 0, -0.2, 0, false);
      box(hg, 1.3, 0.12, 1.3, S.gold, 0, -0.5, 0, false);
      box(hg, 1.1, 0.86, 1.1, cm, 0, -1.02, 0);
      box(hg, 0.94, 0.28, 1.14, winMat, 0, -0.94, 0, false);
      box(hg, 1.14, 0.28, 0.94, winMat, 0, -0.94, 0, false);
      box(hg, 1.22, 0.1, 1.22, cm, 0, -1.5, 0, false);
      hg.position.set(R, hubY, zOff);
      g.add(hg);
      gondolas.push({ mesh: hg, a: (i / 8) * Math.PI * 2 });
    }
    mergeRigid(wheel);
    wheel.userData.dynamic = true;
    gondolas.forEach((gd) => {
      mergeRigid(gd.mesh);
      gd.mesh.userData.dynamic = true;
    });
    // 专属观景舱（乘坐时顶替转到最低点的轿厢，平时隐藏）
    const car = new THREE.Group();
    box(
      car,
      1.75,
      0.14,
      1.75,
      TH.colorMat(0xfff1dc, { roughness: 0.85 }),
      0,
      -1.12,
      0,
    );
    box(car, 1.94, 0.1, 1.94, S.gold, 0, -1.3, 0, false);
    [
      [-0.82, -0.82],
      [0.82, -0.82],
      [-0.82, 0.82],
      [0.82, 0.82],
    ].forEach((p) => {
      box(car, 0.09, 2.25, 0.09, S.iron, p[0], -0.08, p[1], false);
    });
    box(
      car,
      1.75,
      0.46,
      0.08,
      TH.colorMat(0xff8fb3, { roughness: 0.7 }),
      0,
      -0.8,
      -0.84,
    );
    box(
      car,
      0.08,
      0.46,
      1.75,
      TH.colorMat(0xff8fb3, { roughness: 0.7 }),
      -0.84,
      -0.8,
      0,
    );
    box(
      car,
      0.08,
      0.46,
      1.75,
      TH.colorMat(0xff8fb3, { roughness: 0.7 }),
      0.84,
      -0.8,
      0,
    );
    box(
      car,
      1.75,
      0.16,
      0.1,
      TH.colorMat(0xff8fb3, { roughness: 0.7 }),
      0,
      -0.95,
      0.84,
    );
    box(
      car,
      2.1,
      0.14,
      2.1,
      TH.colorMat(0xff6f91, { roughness: 0.65 }),
      0,
      1.1,
      0,
    );
    box(
      car,
      1.6,
      0.1,
      1.6,
      TH.colorMat(0xfff1dc, { roughness: 0.85 }),
      0,
      1.2,
      0,
      false,
    );
    sphere(car, 0.16, S.gold, 0, 1.34, 0, 8, 6);
    box(car, 0.1, 0.3, 0.1, S.iron, 0, 1.0, 0, false);
    car.position.set(R, hubY, zOff);
    car.visible = false;
    g.add(car);
    mergeRigid(car);
    ferris = {
      group: g,
      wheel,
      gondolas,
      cx,
      cz,
      hubY,
      R,
      zOff,
      ang: 0,
      car,
      rideGd: null,
    };
    addColliderCircle(cx, cz, 4.35, "ferris");
    landmarks.push({ key: "ferris", name: "彩虹摩天轮", x: cx, z: cz });
    addSpot("ferris", "彩虹摩天轮", "乘坐摩天轮", cx, cz + 4.9, 2.5);
    [-6.6, 6.6].forEach((sx, i) =>
      buildTree(sx, cz + 3.9, i ? "gold" : "pink", 1.05),
    );
  }

  // ② 旋转木马
  function buildCarousel() {
    const cx = LAND.carousel.x,
      cz = LAND.carousel.z;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    scene.add(g);
    const S = sharedMats();
    cyl(g, 3.95, 4.2, 0.35, 24, S.stone, 0, 0.18, 0, false);
    cyl(
      g,
      3.62,
      3.62,
      0.22,
      24,
      TH.colorMat(0xfff1dc, { roughness: 0.82 }),
      0,
      0.46,
      0,
      false,
    );
    // 条纹伞顶（顶点着色锥体）
    let cg = new THREE.ConeGeometry(4.75, 2.3, 16, 1);
    cg = cg.toNonIndexed();
    const cpos = cg.attributes.position,
      ccol = new Float32Array(cpos.count * 3);
    const pal = [
      new THREE.Color(0xff6f91),
      new THREE.Color(0xfff1dc),
      new THREE.Color(0xffd45c),
      new THREE.Color(0xfff1dc),
    ];
    for (let i = 0; i < cpos.count; i += 3) {
      const mx0 = (cpos.getX(i) + cpos.getX(i + 1) + cpos.getX(i + 2)) / 3;
      const mz0 = (cpos.getZ(i) + cpos.getZ(i + 1) + cpos.getZ(i + 2)) / 3;
      let seg = Math.round(Math.atan2(mz0, mx0) / ((Math.PI * 2) / 16));
      seg = ((seg % 16) + 16) % 16;
      const cc = pal[seg % 4];
      for (let k = 0; k < 3; k++) {
        ccol[(i + k) * 3] = cc.r;
        ccol[(i + k) * 3 + 1] = cc.g;
        ccol[(i + k) * 3 + 2] = cc.b;
      }
    }
    cg.setAttribute("color", new THREE.Float32BufferAttribute(ccol, 3));
    const roofMesh = new THREE.Mesh(
      cg,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    );
    roofMesh.position.set(0, 5.15, 0);
    roofMesh.castShadow = true;
    g.add(roofMesh);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(4.72, 0.13, 6, 40),
      S.gold,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 4.03;
    rim.castShadow = true;
    g.add(rim);
    sphere(g, 0.26, S.gold, 0, 6.42, 0, 8, 6);
    cone(g, 0.12, 0.55, 6, S.gold, 0, 6.85, 0);
    // 顶棚下彩灯
    const bCols = [0xff6f91, 0xffd45c, 0x6fe0ff, 0x8ff0a8, 0xc79bff];
    const bMats = bCols.map(
      (c) =>
        new THREE.MeshStandardMaterial({
          color: c,
          emissive: c,
          emissiveIntensity: 1.25,
          roughness: 0.3,
        }),
    );
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const b = sphere(
        g,
        0.14,
        bMats[i % 5],
        Math.cos(a) * 4.42,
        3.86,
        Math.sin(a) * 4.42,
        7,
        5,
      );
      b.castShadow = false;
    }
    // 旋转部分：中柱 + 八匹小马
    const rotor = new THREE.Group();
    g.add(rotor);
    cyl(rotor, 0.34, 0.46, 4.2, 12, S.gold, 0, 2.4, 0, false);
    const horseCols = [
      0xfff4dc, 0xffc0d6, 0xbfe0ff, 0xffe2a0, 0xd6c2ff, 0xc0f0d8, 0xffd6a0,
      0xf6c6ff,
    ];
    const saddleMat = TH.colorMat(0xff6f91, { roughness: 0.7 });
    const horses = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const hg = new THREE.Group();
      hg.position.set(Math.cos(a) * 2.75, 0, Math.sin(a) * 2.75);
      hg.rotation.y = -a;
      rotor.add(hg);
      cyl(hg, 0.06, 0.06, 4.1, 6, S.gold, 0, 2.5, 0, false);
      const hm = new THREE.Group();
      hm.position.y = 2.6;
      hg.add(hm);
      const bc = TH.colorMat(horseCols[i], { roughness: 0.65 });
      box(hm, 0.95, 0.4, 0.34, bc, 0, 0, 0);
      const neck = box(hm, 0.26, 0.52, 0.24, bc, 0.42, 0.34, 0);
      neck.rotation.z = -0.5;
      box(hm, 0.42, 0.24, 0.24, bc, 0.64, 0.58, 0);
      box(hm, 0.12, 0.16, 0.1, saddleMat, 0.52, 0.73, 0.08, false);
      box(hm, 0.12, 0.16, 0.1, saddleMat, 0.52, 0.73, -0.08, false);
      box(hm, 0.3, 0.14, 0.3, saddleMat, -0.05, 0.24, 0, false);
      box(hm, 0.12, 0.44, 0.12, bc, 0.32, -0.38, 0.11, false);
      box(hm, 0.12, 0.44, 0.12, bc, 0.32, -0.38, -0.11, false);
      box(hm, 0.12, 0.44, 0.12, bc, -0.34, -0.38, 0.11, false);
      box(hm, 0.12, 0.44, 0.12, bc, -0.34, -0.38, -0.11, false);
      const tail = box(hm, 0.1, 0.42, 0.1, saddleMat, -0.56, -0.02, 0, false);
      tail.rotation.z = 0.5;
      horses.push({ hm, ph: i * 0.8, hg, a });
    }
    horses.forEach((hd) => {
      mergeRigid(hd.hm);
      hd.hm.userData.dynamic = true;
    });
    mergeRigid(rotor);
    rotor.userData.dynamic = true;
    const spotX = cx - 5.05 * Math.SQRT1_2,
      spotZ = cz - 5.05 * Math.SQRT1_2;
    carousel = { group: g, rotor, horses, cx, cz, spotX, spotZ, spin: 0.42 };
    addColliderCircle(cx, cz, 4.35, "carousel");
    addSpot("carousel", "梦幻旋转木马", "乘坐旋转木马", spotX, spotZ, 2.5);
    landmarks.push({ key: "carousel", name: "旋转木马", x: cx, z: cz });
  }
  const CAROUSEL_TMP = new THREE.Vector3();

  // ③ 风车花田
  function buildWindmill() {
    const cx = LAND.windmill.x,
      cz = LAND.windmill.z;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = Math.atan2(-cx, -cz);
    scene.add(g);
    const S = sharedMats();
    cyl(g, 2.55, 2.75, 0.5, 10, S.stone, 0, 0.25, 0, false);
    cyl(g, 1.6, 2.25, 7.6, 8, TH.mat("brickCream", 4, 5), 0, 4.0, 0);
    cyl(g, 1.9, 1.9, 0.28, 8, S.wood, 0, 7.94, 0, false);
    cone(
      g,
      2.1,
      2.1,
      8,
      new THREE.MeshStandardMaterial({
        map: TH.getTex(TH.textures.roof(0xc8475a), 3, 2),
        roughness: 0.9,
      }),
      0,
      9.1,
      0,
    );
    sphere(g, 0.17, S.gold, 0, 10.3, 0, 8, 6);
    // 门廊（朝广场一侧为本地 +Z）
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.75),
      new THREE.MeshBasicMaterial({
        map: TH.getTex(TH.textures.door("#e0903a"), 1, 1),
      }),
    );
    door.position.set(0, 1.15, 2.2);
    door.rotation.x = -0.08;
    g.add(door);
    box(g, 0.18, 2.0, 0.2, S.woodDark, -0.64, 1.05, 2.06);
    box(g, 0.18, 2.0, 0.2, S.woodDark, 0.64, 1.05, 2.06);
    box(g, 1.9, 0.2, 1.1, S.wood, 0, 2.22, 2.3);
    const awn = box(
      g,
      2.1,
      0.1,
      1.2,
      TH.colorMat(0xff8a3d, { roughness: 0.8 }),
      0,
      2.58,
      2.52,
    );
    awn.rotation.x = 0.32;
    // 发光窗
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffe9b5,
      emissive: 0xffb347,
      emissiveIntensity: 1.15,
      roughness: 0.4,
    });
    lampGlows.push(winMat);
    box(g, 0.56, 0.74, 0.12, winMat, 0, 5.2, 1.86);
    box(g, 0.12, 0.66, 0.52, winMat, -1.72, 3.6, 0);
    box(g, 0.12, 0.66, 0.52, winMat, 1.72, 3.6, 0);
    // 风车叶片
    const blades = new THREE.Group();
    blades.position.set(0, 8.5, 2.05);
    g.add(blades);
    const bladeMat = TH.colorMat(0xfff4dc, { roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      blades.add(arm);
      box(arm, 0.15, 3.9, 0.12, S.wood, 0, 1.95, 0);
      box(arm, 0.95, 2.9, 0.06, bladeMat, 0.52, 2.35, 0.03, false);
      for (let j = 0; j < 4; j++)
        box(arm, 0.95, 0.07, 0.1, S.wood, 0.52, 1.1 + j * 0.83, 0.07, false);
      box(arm, 0.07, 2.95, 0.1, S.wood, 0.98, 2.35, 0.07, false);
    }
    const hub = sphere(blades, 0.3, S.gold, 0, 0, 0.1, 8, 6);
    mergeRigid(blades);
    blades.userData.dynamic = true;
    windmill = { blades, cx, cz };
    addColliderCircle(cx, cz, 2.85, "windmill");
    landmarks.push({ key: "windmill", name: "风车花田", x: cx, z: cz });
    buildTulipField(cx, cz, 4.3, 8.2, 104, 0.36);
  }

  // ④ 樱花林凉亭
  function buildSakura() {
    const cx = SAKURA.x,
      cz = SAKURA.z;
    const rot = Math.atan2(-cx, -cz);
    const cR = Math.cos(rot),
      sR = Math.sin(rot);
    const L2W = (lx, lz) => ({
      x: cx + lx * cR + lz * sR,
      z: cz - lx * sR + lz * cR,
    });
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rot;
    scene.add(g);
    const S = sharedMats();
    cyl(g, 2.95, 3.18, 0.3, 6, S.stone, 0, 0.15, 0, false);
    cyl(
      g,
      2.7,
      2.7,
      0.1,
      6,
      TH.colorMat(0xffe9c4, { roughness: 0.85 }),
      0,
      0.33,
      0,
      false,
    );
    // 六根木柱（本地 +Z 为入口方向）
    const postAng = [30, 90, 150, 210, 270, 330];
    const posts = postAng.map((d) => {
      const a = d * RAD;
      return { x: Math.sin(a) * 2.35, z: Math.cos(a) * 2.35 };
    });
    posts.forEach((p) => {
      box(g, 0.22, 2.7, 0.22, S.wood, p.x, 1.75, p.z);
      box(g, 0.34, 0.18, 0.34, S.gold, p.x, 3.1, p.z, false);
      const w = L2W(p.x, p.z);
      addColliderCircle(w.x, w.z, 0.32, "gazebo");
    });
    // 柱间栏杆（正面留出入口）
    for (let i = 0; i < 5; i++) {
      const a = posts[i],
        b = posts[i + 1];
      const mxp = (a.x + b.x) / 2,
        mzp = (a.z + b.z) / 2;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const ry = Math.atan2(b.x - a.x, b.z - a.z);
      [0.95, 0.55].forEach((yy) => {
        const rail = box(g, 0.08, 0.12, len, S.wood, mxp, yy, mzp, false);
        rail.rotation.y = ry;
      });
    }
    // 六角尖顶 + 金边
    const roofMat = new THREE.MeshStandardMaterial({
      map: TH.getTex(TH.textures.roof(0xd96a86), 3, 2),
      roughness: 0.88,
    });
    cone(g, 3.4, 2.0, 6, roofMat, 0, 4.05, 0);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(3.25, 0.12, 6, 30),
      S.gold,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 3.1;
    rim.castShadow = true;
    g.add(rim);
    sphere(g, 0.26, S.gold, 0, 5.22, 0, 8, 6);
    cone(g, 0.12, 0.55, 6, S.gold, 0, 5.6, 0);
    // 悬挂小灯笼
    const lm = new THREE.MeshStandardMaterial({
      color: 0xffe9b5,
      emissive: 0xffb347,
      emissiveIntensity: 1.2,
      roughness: 0.35,
    });
    lampGlows.push(lm);
    [
      [1.6, 0.9],
      [-1.6, 0.9],
      [0, -1.8],
    ].forEach((p) => {
      box(g, 0.07, 0.5, 0.07, S.iron, p[0], 2.85, p[1], false);
      box(g, 0.3, 0.36, 0.3, lm, p[0], 2.5, p[1], false);
    });
    // 亭心高脚花台
    cyl(g, 0.5, 0.62, 0.75, 8, S.stone, 0, 0.72, 0);
    cyl(g, 0.72, 0.56, 0.2, 10, S.stone, 0, 1.15, 0);
    const fb = sphere(
      g,
      0.34,
      TH.colorMat(0x4aa657, { roughness: 0.95 }),
      0,
      1.42,
      0,
      8,
      6,
    );
    fb.scale.set(1.15, 0.8, 1.15);
    [0xff6f91, 0xffd45c, 0xfff1dc, 0xff8fb3, 0xffd45c].forEach((c, i) => {
      const a = i * 1.26;
      const fl = sphere(
        g,
        0.12,
        TH.colorMat(c, { roughness: 0.8 }),
        Math.cos(a) * 0.32,
        1.62 + (i % 2) * 0.08,
        Math.sin(a) * 0.32,
        6,
        5,
      );
      fl.castShadow = false;
    });
    addColliderCircle(cx, cz, 0.78, "gazebo");
    // 亭外樱花树环（避开入口）
    [
      [70, 8.6, "pink", 1.25],
      [106, 10.4, "pink", 1.4],
      [142, 9.0, "pink", 1.2],
      [178, 10.8, "gold", 1.25],
      [214, 9.2, "pink", 1.3],
      [250, 10.2, "pink", 1.35],
      [288, 8.8, "pink", 1.2],
    ].forEach((t) => {
      const a = t[0] * RAD,
        wp = L2W(Math.sin(a) * t[1], Math.cos(a) * t[1]);
      buildTree(wp.x, wp.z, t[2], t[3]);
    });
    // 入口两盏灯
    [34, -34].forEach((d) => {
      const a = d * RAD,
        wp = L2W(Math.sin(a) * 4.7, Math.cos(a) * 4.7);
      buildLamp(wp.x, wp.z);
    });
    // 林间飘落花瓣
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.05, 0.1),
        new THREE.MeshBasicMaterial({
          color: i % 3 ? 0xffc0d6 : 0xffe3ef,
          transparent: true,
          opacity: 0.85,
        }),
      );
      const a = Math.random() * Math.PI * 2,
        r = 1.6 + Math.random() * 7.4;
      m.userData = {
        a,
        r,
        ph: Math.random() * 4,
        fall: 0.3 + Math.random() * 0.3,
        sp: 0.2 + Math.random() * 0.3,
      };
      m.position.set(
        cx + Math.cos(a) * r,
        2 + Math.random() * 2.4,
        cz + Math.sin(a) * r,
      );
      m.userData.dynamic = true;
      scene.add(m);
      sakuraPetals.push(m);
    }
    landmarks.push({ key: "sakura", name: "樱花林凉亭", x: cx, z: cz });
  }

  // ⑤ 镜湖 + 木拱桥
  function buildLake() {
    const g = new THREE.Group();
    g.position.set(LAKE.cx, 0, LAKE.cz);
    g.rotation.y = LAKE.ang;
    scene.add(g);
    const S = sharedMats();
    const rx = LAKE.rx;
    const L2W = (lx, lz) => ({
      x: LAKE.cx + lx * LAKE.cos + lz * LAKE.sin,
      z: LAKE.cz - lx * LAKE.sin + lz * LAKE.cos,
    });
    // 沙岸圈
    const sand = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1.07, 56),
      TH.colorMat(0xe6d3a4, { roughness: 0.95 }),
    );
    sand.rotation.x = -Math.PI / 2;
    sand.scale.set(LAKE.rx, LAKE.rz, 1);
    sand.position.y = 0.032;
    sand.receiveShadow = true;
    g.add(sand);
    // 水面
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x4fb8e8,
      emissive: 0x1a6a9a,
      emissiveIntensity: 0.4,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.93,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.985, 56), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.scale.set(LAKE.rx, LAKE.rz, 1);
    water.position.y = 0.066;
    water.receiveShadow = true;
    g.add(water);
    // 冬季冰面（默认隐藏，冬天覆盖湖面）
    const iceMat = new THREE.MeshStandardMaterial({
      map: TH.getTex("ice", 6, 5),
      roughness: 0.55,
      metalness: 0.08,
      emissive: 0x8fb6d6,
      emissiveIntensity: 0.2,
    });
    const ice = new THREE.Mesh(new THREE.CircleGeometry(0.965, 56), iceMat);
    ice.rotation.x = -Math.PI / 2;
    ice.scale.set(LAKE.rx, LAKE.rz, 1);
    ice.position.y = 0.092;
    ice.receiveShadow = true;
    ice.visible = false;
    ice.userData.dynamic = true;
    g.add(ice);
    lakeIce = ice;
    // 波光
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xdff6ff,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    [
      [0.3, 0.32],
      [0.58, 0.6],
      [0.82, 0.845],
    ].forEach((rr) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rr[0], rr[1], 44),
        rippleMat,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.scale.set(LAKE.rx, LAKE.rz, 1);
      ring.position.y = 0.076;
      ring.renderOrder = 1;
      ring.userData.dynamic = true;
      g.add(ring);
      lakeRings.push(ring);
    });
    // 木拱桥（沿本地 X 轴跨湖）
    const deckTop = 0.3,
      rampLen = 1.2,
      flatHalf = rx - rampLen;
    [-0.86, 0.86].forEach((lz) =>
      box(g, flatHalf * 2 + 0.3, 0.18, 0.16, S.wood, 0, 0.14, lz, false),
    );
    for (let x = -flatHalf + 0.3; x <= flatHalf - 0.29; x += 0.9) {
      box(g, 0.8, 0.1, 2.2, S.wood, x, deckTop - 0.05, 0, false);
    }
    const rampAng = Math.atan2(0.24, rampLen);
    [-1, 1].forEach((s) => {
      const ramp = box(
        g,
        Math.hypot(rampLen, 0.24),
        0.1,
        2.2,
        S.wood,
        s * (flatHalf + rampLen / 2),
        0.13,
        0,
        false,
      );
      ramp.rotation.z = -s * rampAng;
    });
    [-1.02, 1.02].forEach((lz) => {
      for (let x = -flatHalf; x <= flatHalf + 0.01; x += 2.2) {
        box(g, 0.14, 0.98, 0.14, S.woodDark, x, deckTop + 0.49, lz, false);
        const cap = sphere(g, 0.1, S.gold, x, deckTop + 1.02, lz, 7, 5);
        cap.castShadow = false;
      }
      [deckTop + 0.95, deckTop + 0.5].forEach((yy) =>
        box(g, flatHalf * 2 + 0.2, 0.09, 0.12, S.wood, 0, yy, lz, false),
      );
    });
    // 岸边石块
    const rockMat = TH.colorMat(0xb9b3a6, { roughness: 0.95 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      if (Math.abs(Math.sin(a)) < 0.2) continue;
      const rk = sphere(
        g,
        0.32 + (i % 3) * 0.1,
        rockMat,
        Math.cos(a) * (LAKE.rx + 0.35),
        0.12,
        Math.sin(a) * (LAKE.rz + 0.35),
        7,
        5,
      );
      rk.scale.y = 0.62;
      rk.castShadow = false;
    }
    // 芦苇
    const reedMat = TH.colorMat(0x3f8f52, { roughness: 0.9 }),
      reedTopMat = TH.colorMat(0x8a5a30, { roughness: 0.9 });
    [
      [0.7, 0.95],
      [-0.75, 0.9],
      [2.5, 0.95],
      [-2.6, 0.92],
      [3.9, 0.9],
      [-4.0, 0.94],
    ].forEach((p) => {
      for (let j = 0; j < 4; j++) {
        const lx = Math.cos(p[0]) * LAKE.rx * p[1] + (j - 1.5) * 0.22,
          lz = Math.sin(p[0]) * LAKE.rz * p[1] + (j % 2 ? 0.15 : -0.1);
        const h = 0.85 + (j % 3) * 0.28;
        cone(g, 0.055, h, 5, reedMat, lx, 0.06 + h / 2, lz, false);
        if (j % 2 === 0)
          cyl(
            g,
            0.07,
            0.07,
            0.26,
            5,
            reedTopMat,
            lx,
            0.06 + h + 0.08,
            lz,
            false,
          );
      }
    });
    // 荷叶与荷花
    const padMat = TH.colorMat(0x4fae62, { roughness: 0.75 });
    [
      [-4.6, 2.7],
      [-2.2, -3.5],
      [1.3, 3.6],
      [3.9, -2.6],
      [3.4, 4.7],
      [-5.6, -1.6],
      [0.3, -4.2],
      [-3.2, 4.1],
    ].forEach((p, i) => {
      cyl(g, 0.36, 0.36, 0.03, 9, padMat, p[0], 0.085, p[1], false);
      if (i % 3 === 0) {
        const fl = sphere(
          g,
          0.11,
          TH.colorMat(0xff9ec4, { roughness: 0.8 }),
          p[0] + 0.08,
          0.14,
          p[1] - 0.05,
          6,
          5,
        );
        fl.castShadow = false;
      }
    });
    // 小鸭（两只）
    const duckMat = TH.colorMat(0xfff4dc, { roughness: 0.7 }),
      beakMat = TH.colorMat(0xffb347, { roughness: 0.6 });
    [
      [-2.1, 0.8, 3.4, 2.0, 0.0, 0.33],
      [1.4, -1.6, 2.6, 1.6, 2.1, -0.27],
    ].forEach((d) => {
      const dg = new THREE.Group();
      const b = sphere(dg, 0.2, duckMat, 0, 0, 0, 8, 6);
      b.scale.set(1.25, 0.85, 0.95);
      sphere(dg, 0.12, duckMat, 0.19, 0.16, 0, 8, 6);
      const bk = cone(dg, 0.06, 0.16, 5, beakMat, 0.33, 0.14, 0);
      bk.rotation.z = -Math.PI / 2;
      dg.scale.setScalar(1.15);
      dg.userData.dynamic = true;
      g.add(dg);
      ducks.push({
        m: dg,
        ox: d[0],
        oz: d[1],
        ax: d[2],
        az: d[3],
        ph: d[4],
        sp: d[5],
      });
    });
    // 对岸观景台、长椅与两棵粉树
    const deckW = L2W(-(rx + 2.6), 0);
    cyl(scene, 2.75, 2.9, 0.16, 20, S.stone, deckW.x, 0.08, deckW.z, false);
    const bch = L2W(-(rx + 3.35), 0);
    buildBench(bch.x, bch.z);
    const t1 = L2W(-(rx + 2.3), 4.4),
      t2 = L2W(-(rx + 2.3), -4.4);
    buildTree(t1.x, t1.z, "pink", 1.15);
    buildTree(t2.x, t2.z, "pink", 1.15);
    // 桥头两盏灯
    const l1 = L2W(rx + 2.4, 2.6),
      l2 = L2W(rx + 2.4, -2.6);
    buildLamp(l1.x, l1.z);
    buildLamp(l2.x, l2.z);
    // 湖面阻挡（桥面走廊除外）
    mergeRigid(g);
    g.userData.dynamic = true;
    ellColliders.push({
      cx: LAKE.cx,
      cz: LAKE.cz,
      rx: LAKE.rx,
      rz: LAKE.rz,
      cos: LAKE.cos,
      sin: LAKE.sin,
      half: LAKE.half,
      bridge: true,
      name: "lake",
      holes: [
        {
          x0: PIER.x0 - 0.06,
          x1: PIER.x1 + 0.06,
          z0: PIER.z0 - 0.06,
          z1: PIER.z1 + 0.06,
        },
      ],
    });
    landmarks.push({ key: "lake", name: "镜湖木桥", x: LAKE.cx, z: LAKE.cz });
  }

  // ⑥ 星月钟楼（西侧新地标）
  function buildClockTower() {
    const cx = LAND.clock.x,
      cz = LAND.clock.z;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    scene.add(g);
    const S = sharedMats();
    cyl(g, 3.1, 3.5, 0.7, 8, S.stone, 0, 0.35, 0, false);
    cyl(
      g,
      2.7,
      3.05,
      0.5,
      8,
      TH.colorMat(0xfff1dc, { roughness: 0.85 }),
      0,
      0.95,
      0,
      false,
    );
    box(g, 3.5, 11.2, 3.5, TH.mat("brickCream", 3, 6), 0, 6.8, 0);
    [
      [-1.62, -1.62],
      [1.62, -1.62],
      [-1.62, 1.62],
      [1.62, 1.62],
    ].forEach((p) => {
      box(g, 0.5, 11.2, 0.5, TH.mat("brickWarm", 1, 6), p[0], 6.8, p[1]);
    });
    [2.1, 7.5, 12.3].forEach((yy) =>
      box(g, 4.1, 0.28, 4.1, S.gold, 0, yy, 0, false),
    );
    box(g, 4.0, 0.9, 4.0, TH.mat("stone", 3, 1), 0, 12.9, 0);
    // 四面钟
    const faceMat = new THREE.MeshBasicMaterial({ map: clockFaceTexture() });
    [
      [0, 1.86, 0],
      [0, -1.86, Math.PI],
      [1.86, 0, Math.PI / 2],
      [-1.86, 0, -Math.PI / 2],
    ].forEach((f) => {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), faceMat);
      face.position.set(f[0], 9.9, f[1]);
      face.rotation.y = f[2];
      g.add(face);
    });
    cone(
      g,
      3.1,
      3.4,
      8,
      new THREE.MeshStandardMaterial({
        map: TH.getTex(TH.textures.roof(0x4a6bd8), 3, 2),
        roughness: 0.88,
      }),
      0,
      15.6,
      0,
    );
    sphere(g, 0.34, S.gold, 0, 17.6, 0, 8, 6);
    cyl(g, 0.06, 0.06, 1.7, 5, S.iron, 0, 18.4, 0);
    const fl = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.8),
      new THREE.MeshBasicMaterial({ color: 0xffc94a, side: THREE.DoubleSide }),
    );
    fl.position.set(0.74, 18.8, 0);
    fl.userData.dynamic = true;
    g.add(fl);
    flags.push({ mesh: fl, ph: 1.3 });
    // 拱门与发光窗
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.3),
      new THREE.MeshBasicMaterial({
        map: TH.getTex(TH.textures.door("#e0903a"), 1, 1),
      }),
    );
    door.position.set(0, 1.65, 1.8);
    g.add(door);
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffe9b5,
      emissive: 0xffb347,
      emissiveIntensity: 1.1,
      roughness: 0.4,
    });
    lampGlows.push(winMat);
    [
      [0, 5.5, 1.8, 0],
      [0, 5.5, -1.8, Math.PI],
      [1.8, 5.5, 0, Math.PI / 2],
      [-1.8, 5.5, 0, -Math.PI / 2],
    ].forEach((w) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.2), winMat);
      m.position.set(w[0], w[1], w[2]);
      m.rotation.y = w[3];
      g.add(m);
    });
    addColliderCircle(cx, cz, 2.9, "clock");
    landmarks.push({ key: "clock", name: "星月钟楼", x: cx, z: cz });
    buildTree(cx + 0.6, cz + 6.4, "pink", 1.05);
    buildTree(cx + 0.6, cz - 6.4, "pink", 1.05);
    clockTower = { group: g, cx, cz };
  }

  // ⑦ 闪电过山车（东侧大型地标，可乘坐；乘坐时为第三视角追尾镜头）
  function buildCoaster() {
    const cx = LAND.coaster.x,
      cz = LAND.coaster.z;
    const rx = 6.2,
      rz = 18.5;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    scene.add(g);
    const S = sharedMats();
    // 轨道中心线：世界坐标闭合曲线（西侧 t=0/2π 为站台低位；t≈1.05 提升到约 11.6 米高）
    const N = 180,
      pts = [];
    const bumpY = (t, c, w) => {
      const d = Math.abs(t - c) / w;
      return d >= 1 ? 0 : 0.5 + 0.5 * Math.cos(d * Math.PI);
    };
    const railY = (t) =>
      1.25 +
      10.4 * bumpY(t, 1.05, 0.95) +
      5.6 * bumpY(t, 2.35, 0.62) +
      5.0 * bumpY(t, 3.55, 0.7) +
      3.4 * bumpY(t, 4.7, 0.62) +
      2.6 * bumpY(t, 5.55, 0.44);
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      pts.push(
        new THREE.Vector3(
          cx - rx * Math.cos(t),
          railY(t),
          cz + rz * Math.sin(t),
        ),
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.5);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xff5a5f,
      roughness: 0.45,
      metalness: 0.35,
    });
    const spinMat = new THREE.MeshStandardMaterial({
      color: 0xffd45c,
      roughness: 0.4,
      metalness: 0.4,
    });
    const tieMat = TH.colorMat(0x8a5a30, { roughness: 0.85 });
    const postMat = TH.colorMat(0x2e3148, { roughness: 0.6, metalness: 0.25 });
    // 主脊梁 + 两条钢轨（加粗，远处也醒目）
    const spine = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 300, 0.22, 6, true),
      spinMat,
    );
    spine.castShadow = true;
    g.add(spine);
    const lPts = [],
      rPts = [];
    const SEG = 200,
      up = new THREE.Vector3(0, 1, 0),
      right = new THREE.Vector3();
    for (let i = 0; i < SEG; i++) {
      const u = i / SEG;
      const p = curve.getPointAt(u),
        tan = curve.getTangentAt(u);
      right.crossVectors(tan, up).normalize();
      const off = new THREE.Vector3(0, 0.2, 0);
      lPts.push(p.clone().addScaledVector(right, 0.64).add(off));
      rPts.push(p.clone().addScaledVector(right, -0.64).add(off));
    }
    const lCurve = new THREE.CatmullRomCurve3(lPts, true);
    const rCurve = new THREE.CatmullRomCurve3(rPts, true);
    [lCurve, rCurve].forEach((cc) => {
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(cc, 220, 0.11, 5, true),
        railMat,
      );
      tube.castShadow = true;
      g.add(tube);
    });
    // 枕木
    for (let i = 0; i < 96; i++) {
      const u = i / 96;
      const p = curve.getPointAt(u),
        tan = curve.getTangentAt(u);
      const tie = box(
        g,
        1.56,
        0.08,
        0.24,
        tieMat,
        p.x - cx,
        p.y - 0.02,
        p.z - cz,
      );
      tie.rotation.y = Math.atan2(tan.x, tan.z);
    }
    // 支柱 + 基座 + 斜撑（高支柱再加横梁）
    for (let i = 0; i < 36; i++) {
      const u = (i + 0.5) / 36;
      const p = curve.getPointAt(u);
      const h = p.y - 0.12;
      if (h < 0.45) continue;
      const lx = p.x - cx,
        lz = p.z - cz;
      box(g, 0.72, 0.24, 0.72, postMat, lx, 0.12, lz);
      cyl(g, 0.16, 0.24, h, 6, postMat, lx, h / 2, lz);
      for (let s = -1; s <= 1; s += 2) {
        const run = 0.9,
          rise = h * 0.62,
          bl = Math.hypot(run, rise);
        const brace = box(
          g,
          0.11,
          bl,
          0.11,
          postMat,
          lx + s * run * 0.5,
          h * 0.31,
          lz,
          false,
        );
        brace.rotation.z = -s * Math.atan2(run, rise);
      }
      if (h > 5.5) box(g, 2.6, 0.15, 0.15, postMat, lx, h * 0.56, lz, false);
    }
    // 站台（西侧，与西边小路相接）
    const plat = new THREE.Group();
    g.add(plat);
    const pX = -rx - 1.45;
    box(plat, 1.7, 0.34, 6.6, S.wood, pX, 0.17, 0);
    box(plat, 1.84, 0.08, 6.74, S.gold, pX, 0.36, 0, false);
    [-2.9, -1.0, 1.0, 2.9].forEach((zz) => {
      [-0.6, 0.6].forEach((dx2) =>
        cyl(plat, 0.09, 0.12, 3.6, 6, S.iron, pX + dx2, 2.0, zz),
      );
    });
    box(
      plat,
      2.1,
      0.16,
      7.0,
      new THREE.MeshStandardMaterial({
        map: TH.getTex(TH.textures.roof(0xc8475a), 2, 1),
        roughness: 0.9,
      }),
      pX,
      3.88,
      0,
    );
    box(plat, 2.16, 0.1, 7.06, S.gold, pX, 3.96, 0, false);
    // 屋顶大招牌（面向西侧小镇方向）
    box(plat, 0.14, 1.5, 5.1, TH.colorMat(0x2a1d2e), pX - 0.86, 4.8, 0);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.9, 1.3),
      new THREE.MeshBasicMaterial({
        map: textSignTexture(
          "闪电过山车",
          "LIGHTNING COASTER · 极速俯冲",
          "#ffd45c",
          "#1b1730",
        ),
        side: THREE.DoubleSide,
      }),
    );
    sign.position.set(pX - 0.95, 4.8, 0);
    sign.rotation.y = -Math.PI / 2;
    plat.add(sign);
    // 站台两端高旗杆
    [-3.4, 3.4].forEach((zz, i) => {
      cyl(plat, 0.06, 0.08, 2.4, 5, S.iron, pX - 0.6, 5.1, zz);
      const fl = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.86),
        new THREE.MeshBasicMaterial({
          color: i ? 0x3f8cff : 0xff5a5f,
          side: THREE.DoubleSide,
        }),
      );
      fl.position.set(pX - 0.6, 6.0, zz + (i ? -0.78 : 0.78));
      fl.userData.dynamic = true;
      plat.add(fl);
      flags.push({ mesh: fl, ph: zz + 2.0 });
    });
    // 站台边灯柱
    [-3.1, 3.1].forEach((zz) => {
      const lp = sphere(
        plat,
        0.2,
        new THREE.MeshStandardMaterial({
          color: 0xffe9b5,
          emissive: 0xffb347,
          emissiveIntensity: 1.25,
          roughness: 0.35,
        }),
        pX - 0.78,
        1.6,
        zz,
        7,
        5,
      );
      lampGlows.push(lp.material);
    });
    // 提升坡顶旁的闪电标志塔（立在轨道外侧，不挡列车线路；从镇中心远远就能认出）
    {
      const uTower = 1.05 / (Math.PI * 2);
      const pk = curve.getPointAt(uTower);
      const ptan = curve.getTangentAt(uTower);
      const tl = Math.hypot(ptan.x, ptan.z) || 1;
      const sideX = -ptan.z / tl,
        sideZ = ptan.x / tl; // 轨道水平法线，朝小镇一侧外移 2.1 米
      const pxp = pk.x - cx + sideX * 2.1,
        pzp = pk.z - cz + sideZ * 2.1;
      const poleH = pk.y + 4.2;
      cyl(g, 0.14, 0.22, poleH, 6, S.iron, pxp, poleH / 2, pzp);
      const boltMat = new THREE.MeshStandardMaterial({
        color: 0xffe14a,
        emissive: 0xffb300,
        emissiveIntensity: 0.9,
        roughness: 0.35,
      });
      [
        [0, 0.1, 0.56],
        [0.3, -0.42, -0.62],
        [-0.16, -0.95, 0.56],
      ].forEach((b) => {
        const seg = box(
          g,
          0.36,
          1.75,
          0.16,
          boltMat,
          pxp + b[0],
          pk.y + 4.5 + b[1] * 1.5,
          pzp,
          false,
        );
        seg.rotation.z = b[2];
      });
      sphere(g, 0.32, boltMat, pxp, pk.y + 5.95, pzp, 8, 6).castShadow = false;
    }
    // 四节小列车（停在站台轨道上；乘坐时沿轨道飞驰）
    const cars = [];
    const carCols = [0xff5a5f, 0xffd45c, 0x3f8cff, 0x4fd08a];
    for (let i = 0; i < 4; i++) {
      const cg = new THREE.Group();
      const cm = TH.colorMat(carCols[i], { roughness: 0.55, metalness: 0.1 });
      box(cg, 1.3, 0.56, 2.25, cm, 0, 0.44, 0);
      box(
        cg,
        1.12,
        0.32,
        1.5,
        TH.colorMat(0x2a1d2e, { roughness: 0.45 }),
        0,
        0.5,
        -0.1,
        false,
      );
      box(cg, 1.38, 0.1, 2.32, S.gold, 0, 0.73, 0, false);
      box(cg, 1.24, 0.56, 0.13, cm, 0, 0.94, -1.0);
      box(cg, 1.24, 0.36, 0.11, S.gold, 0, 0.88, 0.58, false);
      if (i === 0) {
        const nose = cone(cg, 0.4, 0.7, 8, cm, 0, 0.44, 1.36, true);
        nose.rotation.x = Math.PI / 2;
        [
          [-0.32, 0.4],
          [0.32, 0.4],
        ].forEach((p) => {
          sphere(
            cg,
            0.08,
            new THREE.MeshStandardMaterial({
              color: 0xffe9b5,
              emissive: 0xffb347,
              emissiveIntensity: 0.9,
              roughness: 0.4,
            }),
            p[0],
            0.56,
            1.16,
            6,
            5,
          ).castShadow = false;
        });
      }
      [
        [-0.68, -0.65],
        [0.68, -0.65],
        [-0.68, 0.65],
        [0.68, 0.65],
      ].forEach((p) => {
        const w = cyl(cg, 0.18, 0.18, 0.13, 8, S.iron, p[0], 0.02, p[1], false);
        w.rotation.z = Math.PI / 2;
      });
      g.add(cg);
      mergeRigid(cg);
      cg.userData.dynamic = true;
      cars.push(cg);
    }
    const spotX = cx - rx - 1.45,
      spotZ = cz + 4.4;
    coaster = {
      group: g,
      curve,
      cars,
      cx,
      cz,
      rx,
      rz,
      len: curve.getLength(),
      carGap: 2.95,
      u: 0,
      spotX,
      spotZ,
    };
    addColliderOBB(cx, cz, rx + 0.75, rz + 0.75, 0, "coaster");
    landmarks.push({ key: "coaster", name: "闪电过山车", x: cx, z: cz });
    addSpot("coaster", "闪电过山车", "乘坐过山车", spotX, spotZ, 2.4);
    placeCoasterTrain(0);
  }

  // 按进度 u 摆放过山车四节车厢（首车位置 + 后三节沿轨道拖后）
  const COASTER_TMP = { p: null, tan: null, q: null, qtan: null };
  function placeCoasterTrain(u) {
    if (!coaster) return;
    if (!COASTER_TMP.p) {
      COASTER_TMP.p = new THREE.Vector3();
      COASTER_TMP.tan = new THREE.Vector3();
      COASTER_TMP.q = new THREE.Vector3();
      COASTER_TMP.qtan = new THREE.Vector3();
    }
    const L = coaster.len || 1;
    for (let i = 0; i < coaster.cars.length; i++) {
      const uu = (((u - (i * coaster.carGap) / L) % 1) + 1) % 1;
      const p = coaster.curve.getPointAt(uu, COASTER_TMP.p);
      const tan = coaster.curve.getTangentAt(uu, COASTER_TMP.tan);
      const car = coaster.cars[i];
      car.position.set(p.x - coaster.cx, p.y + 0.1, p.z - coaster.cz);
      car.rotation.order = "YXZ";
      car.rotation.y = Math.atan2(tan.x, tan.z);
      car.rotation.x = -Math.asin(TH.clamp(tan.y, -0.6, 0.6));
    }
  }

  function buildLandmarks() {
    buildFerris();
    buildCarousel();
    buildWindmill();
    buildSakura();
    buildLake();
    buildClockTower();
    buildCoaster();
  }

  // ---------------- 小猫「阿偷」 ----------------
  function buildPet() {
    const g = new THREE.Group();
    scene.add(g);
    const orange = TH.colorMat(0xf2a03c, { roughness: 0.8 }),
      cream = TH.colorMat(0xfff1dc, { roughness: 0.85 }),
      dark = TH.colorMat(0x2a1d2e, { roughness: 0.8 }),
      pink = TH.colorMat(0xff9ec4, { roughness: 0.8 });
    box(g, 0.34, 0.26, 0.52, orange, 0, 0.34, 0);
    box(g, 0.28, 0.12, 0.4, cream, 0, 0.24, 0.02, false);
    box(g, 0.32, 0.28, 0.28, orange, 0, 0.56, 0.3);
    box(g, 0.345, 0.1, 0.06, dark, 0, 0.58, 0.445, false);
    [-0.075, 0.075].forEach((ex) =>
      box(g, 0.06, 0.06, 0.03, cream, ex, 0.585, 0.47, false),
    );
    box(g, 0.16, 0.1, 0.08, cream, 0, 0.5, 0.43, false);
    box(g, 0.06, 0.05, 0.04, pink, 0, 0.52, 0.48, false);
    [-1, 1].forEach((s) => {
      const ear = cone(g, 0.09, 0.16, 4, orange, s * 0.1, 0.74, 0.28, false);
      ear.rotation.y = Math.PI / 4;
    });
    const legs = [];
    [
      [-0.11, 0.17],
      [0.11, 0.17],
      [-0.11, -0.17],
      [0.11, -0.17],
    ].forEach((p) => {
      legs.push(box(g, 0.09, 0.22, 0.09, orange, p[0], 0.11, p[1], false));
    });
    const tail = box(g, 0.09, 0.09, 0.4, orange, 0, 0.5, -0.36, false);
    tail.rotation.x = -0.8;
    box(tail, 0.1, 0.1, 0.12, cream, 0, 0, 0.2, false);
    g.visible = false;
    g.userData.dynamic = true;
    pet = { group: g, legs, tail };
    petPos.x = px + 1.1;
    petPos.z = pz + 1.7;
    petYaw = Math.PI;
    petPhase = 0;
  }

  function updatePet(dt) {
    if (!pet) return;
    const g = pet.group;
    g.visible = true;
    let tx,
      tz,
      moving = false;
    if (petOn) {
      // 跟在玩家右后方
      tx = px + Math.sin(yaw) * 1.7 + Math.cos(yaw) * 0.85;
      tz = pz + Math.cos(yaw) * 1.7 - Math.sin(yaw) * 0.85;
      const ddx = tx - petPos.x,
        ddz = tz - petPos.z;
      const dist = Math.hypot(ddx, ddz);
      if (dist > 26) {
        petPos.x = tx;
        petPos.z = tz;
      } else if (dist > 0.55) {
        const sp = dist > 6 ? 10.5 : 6.6;
        const st = Math.min(dist, sp * dt);
        petPos.x += (ddx / dist) * st;
        petPos.z += (ddz / dist) * st;
        moving = dist > 0.8;
        petYaw = Math.atan2(ddx, ddz);
      } else {
        petYaw = Math.atan2(px - petPos.x, pz - petPos.z);
      }
    } else {
      tx = PET_REST.x;
      tz = PET_REST.z;
      const ddx = tx - petPos.x,
        ddz = tz - petPos.z,
        dist = Math.hypot(ddx, ddz);
      if (dist > 0.4) {
        const st = Math.min(dist, 5.2 * dt);
        petPos.x += (ddx / dist) * st;
        petPos.z += (ddz / dist) * st;
        moving = true;
        petYaw = Math.atan2(ddx, ddz);
      } else {
        petYaw = Math.atan2(px - petPos.x, pz - petPos.z);
      }
    }
    let dyaw = petYaw - g.rotation.y;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    g.rotation.y += dyaw * Math.min(1, dt * 9);
    const gy = groundYAt(petPos.x, petPos.z);
    if (moving) petPhase += dt * 13;
    const hop = moving
      ? Math.abs(Math.sin(petPhase)) * 0.07
      : Math.abs(Math.sin(tTitle * 1.8)) * 0.015;
    g.position.set(petPos.x, gy + hop, petPos.z);
    pet.legs.forEach((l, i) => {
      l.rotation.x = moving
        ? Math.sin(petPhase + (i % 2 ? Math.PI : 0) + (i < 2 ? 0 : Math.PI)) *
          0.45
        : 0;
    });
    pet.tail.rotation.z =
      Math.sin(tTitle * (moving ? 4 : 2.2)) * (petOn ? 0.45 : 0.25);
  }

  function skyState() {
    return {
      mode: skyMode,
      bg:
        scene && scene.background && scene.background.isColor
          ? scene.background.getHexString()
          : null,
      fog: scene && scene.fog ? scene.fog.color.getHexString() : null,
      fogNear: scene && scene.fog ? scene.fog.near : null,
      hemi: hemiLight ? hemiLight.intensity : null,
      sun: sunLight ? sunLight.intensity : null,
      fill: fillLight ? fillLight.intensity : null,
      stars: starField
        ? starField.visible
          ? starField.material.opacity
          : 0
        : 0,
      moon: moonGroup ? moonGroup.visible : false,
      sunDisc: sunDiscs.length ? sunDiscs[0].visible : false,
      lampI: lampLights.length
        ? lampLights[0].intensity
        : SKY_PRESETS[skyMode].lampI,
      skyHasMap: !!(skyMat && skyMat.map),
    };
  }

  function init(r) {
    if (inited) return;
    inited = true;
    renderer = r;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8fd0ff);
    camera = new THREE.PerspectiveCamera(
      FOV_EXPLORE,
      window.innerWidth / window.innerHeight,
      0.08,
      640,
    );
    camera.rotation.order = "YXZ";

    hemiLight = new THREE.HemisphereLight(0xd8ecff, 0x7a9a5a, 0.9);
    scene.add(hemiLight);
    const sun = new THREE.DirectionalLight(0xfff0cf, 1.32);
    sun.position.set(58, 92, 46);
    sun.castShadow = true;
    const soft =
      typeof document !== "undefined" &&
      document.body &&
      document.body.classList.contains("lowfx");
    sun.shadow.mapSize.set(soft ? 1024 : 2048, soft ? 1024 : 2048);
    sun.shadow.camera.left = -98;
    sun.shadow.camera.right = 98;
    sun.shadow.camera.top = 98;
    sun.shadow.camera.bottom = -98;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 300;
    sun.shadow.bias = -0.0007;
    scene.add(sun);
    sunLight = sun;
    const fill = new THREE.DirectionalLight(0x9fc4ff, 0.42);
    fill.position.set(-28, 22, -22);
    scene.add(fill);
    fillLight = fill;

    buildSky();
    buildGround();
    houses = TH.buildings.map(buildHouse);
    buildPaths();
    {
      const dh = houses.find((x) => x.def.key === "dealer");
      if (dh) buildDealerLot(dh.def);
    }
    buildOuterArea();
    buildFountain();
    addSpot("fountain", "中央喷泉", "跳上喷泉池沿", 0, 4.55, 2.6, {
      dyn: "fountain",
    });
    buildFence();
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach((c) =>
      buildTower(c[0] * (WORLD.maxX + 0.4), c[1] * (WORLD.maxZ + 0.4)),
    );
    buildArch();
    buildBalloon();
    buildProps();
    buildBunting();
    buildLandmarks();
    buildLakeZone();
    buildField();
    buildMarketNpcs();
    buildPet();
    batchStatic();
    buildGoalBeam();
    applySky(skyMode);
    applySeasonVisual();
    updateCamera(0);
  }

  // ---------------- 第三人称 / 乘坐 / 交互点 ----------------
  const smooth01 = (x) => {
    x = TH.clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };

  function ensurePlayerRig() {
    if (!TH.buildThief) return null;
    if (!playerRig) {
      playerRig = TH.buildThief(TH.resolveAvatar(playerAvatar || {}));
      playerRig.visible = false;
      scene.add(playerRig);
      bagModel = null;
      bagBody = null;
      bagItems = null;
      if (bagVisual.cap > 0) ensureBagModel();
    }
    return playerRig;
  }

  function makeNameTag(text) {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 72;
    const c = cv.getContext("2d");
    c.fillStyle = "rgba(27,23,48,.88)";
    const x0 = 10,
      y0 = 8,
      w = 236,
      hh = 54,
      r = 18;
    c.beginPath();
    c.moveTo(x0 + r, y0);
    c.arcTo(x0 + w, y0, x0 + w, y0 + hh, r);
    c.arcTo(x0 + w, y0 + hh, x0, y0 + hh, r);
    c.arcTo(x0, y0 + hh, x0, y0, r);
    c.arcTo(x0, y0, x0 + w, y0, r);
    c.closePath();
    c.fill();
    c.strokeStyle = "#ffd45c";
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#fff4dc";
    c.font = '800 30px "PingFang SC", "Hiragino Sans GB", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(String(text || "同伴").slice(0, 8), 128, 37);
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      }),
    );
    sp.scale.set(2.3, 0.65, 1);
    return sp;
  }

  function clearRideRigs() {
    for (let i = 0; i < rideRigs.length; i++) {
      const it = rideRigs[i];
      if (it.rig && it.rig.parent) it.rig.parent.remove(it.rig);
      if (it.kind === "companion" && it.rig && it.rig.parent === scene)
        scene.remove(it.rig);
    }
    rideRigs = [];
    if (playerRig && playerRig.parent && playerRig.parent !== scene)
      playerRig.parent.remove(playerRig);
  }

  function attachRideRigs() {
    if (!ride) return;
    clearRideRigs();
    const rig = ensurePlayerRig();
    if (ride.type === "balloon" && balloon) {
      const cab = balloon.cabin;
      if (rig) {
        cab.add(rig);
        rig.visible = true;
        rig.scale.setScalar(0.86);
        rig.position.set(0.38, 0, 0.12);
        rig.rotation.set(0, 0, 0);
      }
      if (ride.companion) {
        const crig = TH.buildThief(
          TH.resolveAvatar(ride.companion.avatar || {}),
        );
        crig.scale.setScalar(0.86);
        crig.position.set(-0.38, 0, -0.1);
        crig.rotation.set(0, 0, 0);
        cab.add(crig);
        rideRigs.push({ rig: crig, kind: "companion" });
      }
      if (ride.companion) {
        const tag = makeNameTag(ride.companion.name || "神秘同行者");
        tag.position.set(-0.38, 2.05, -0.1);
        cab.add(tag);
        rideRigs.push({ rig: tag, kind: "tag" });
      }
    } else if (ride.type === "ferris" && ferris) {
      if (rig) {
        ferris.car.add(rig);
        rig.visible = true;
        rig.scale.setScalar(0.8);
        rig.position.set(0, -1.06, 0);
        rig.rotation.set(0, 0, 0);
      }
    } else if (ride.type === "coaster" && coaster) {
      // 第三视角：把小偷挂在首车上，追尾镜头能看到自己坐在过山车里
      const car0 = coaster.cars[0];
      if (rig) {
        car0.add(rig);
        rig.visible = true;
        rig.scale.setScalar(0.6);
        rig.position.set(0, 0.3, -0.45);
        rig.rotation.set(0, Math.PI, 0);
      }
    } else if (ride.type === "carousel" && carousel) {
      const hd = carousel.horses[ride.horse] || carousel.horses[0];
      if (rig) {
        hd.hm.add(rig);
        rig.visible = true;
        rig.scale.setScalar(0.62);
        rig.position.set(-0.26, -0.12, 0);
        rig.rotation.set(0, Math.PI / 2, 0);
      }
    }
  }

  function startRide(type, opts) {
    opts = opts || {};
    if (!inited || ride || mode !== "explore") return false;
    if (type === "balloon" && !balloon) return false;
    if (type === "ferris" && !ferris) return false;
    if (type === "coaster" && !coaster) return false;
    if (type === "carousel" && !carousel) return false;
    keys = {};
    if (mounted) dismountSilent();
    if (pickAnim) cancelPick();
    if (sitState) standUp(true);
    perch = null;
    ride = {
      type,
      t: 0,
      dur: RIDE_DUR[type] || 20,
      companion: opts.companion || null,
    };
    if (type === "balloon") {
      ride.a0 = Math.atan2(balloon.dz, balloon.dx);
      ride.r0 = Math.hypot(balloon.dx, balloon.dz);
      ride.camA = ride.a0 - 0.7;
      balloon.group.position.set(balloon.dx, balloon.baseY, balloon.dz);
      balloon.group.rotation.set(0, -ride.a0, 0);
      attachRideRigs();
    } else if (type === "ferris") {
      if (ferris.rideGd) ferris.rideGd.mesh.visible = true;
      let low = ferris.gondolas[0],
        lowY = Infinity;
      ferris.gondolas.forEach((gd) => {
        const a = gd.a + ferris.ang,
          yy = ferris.hubY + Math.sin(a) * ferris.R;
        if (yy < lowY) {
          lowY = yy;
          low = gd;
        }
      });
      ferris.rideGd = low;
      low.mesh.visible = false;
      const a = low.a + ferris.ang;
      ferris.car.position.set(
        Math.cos(a) * ferris.R,
        ferris.hubY + Math.sin(a) * ferris.R,
        ferris.zOff,
      );
      ferris.car.visible = true;
      ride.phi = 0.5;
      attachRideRigs();
    } else if (type === "coaster") {
      ride.u = 0;
      ride.sp = 0.45;
      ride.bank = 0;
      ride.shakeSeed = Math.random() * 10;
      placeCoasterTrain(0);
      attachRideRigs();
    } else if (type === "carousel" && carousel) {
      // 挑一匹离站位最近的木马骑上去
      let pick = 0;
      if (opts && typeof opts.horse === "number")
        pick =
          ((Math.floor(opts.horse) % carousel.horses.length) +
            carousel.horses.length) %
          carousel.horses.length;
      else {
        let bd = Infinity;
        for (let i = 0; i < carousel.horses.length; i++) {
          carousel.horses[i].hm.getWorldPosition(CAROUSEL_TMP);
          const d = Math.hypot(CAROUSEL_TMP.x - px, CAROUSEL_TMP.z - pz);
          if (d < bd) {
            bd = d;
            pick = i;
          }
        }
      }
      ride.horse = pick;
      ride.spin = 0.42;
      ride.camA = Math.atan2(pz - carousel.cz, px - carousel.cx);
      attachRideRigs();
    }
    spotInfo = null;
    if (Town.onRideStart) {
      try {
        Town.onRideStart(type, { companion: ride.companion });
      } catch (e) {
        /* 忽略回调错误 */
      }
    }
    return true;
  }

  function endRide() {
    if (!ride) return;
    const type = ride.type;
    clearRideRigs();
    if (playerRig) {
      scene.add(playerRig);
      playerRig.scale.setScalar(1);
      playerRig.rotation.set(0, yaw + Math.PI, 0);
      playerRig.visible = viewMode === "tp";
    }
    if (type === "balloon" && balloon) {
      balloon.group.position.set(balloon.dx, balloon.baseY, balloon.dz);
      balloon.group.rotation.set(0, 0, 0);
      if (pet) pet.group.scale.setScalar(1);
      px = BALLOON_DOCK.x;
      pz = BALLOON_DOCK.z + 2.3;
      yaw = Math.PI;
    } else if (type === "ferris" && ferris) {
      if (ferris.rideGd) ferris.rideGd.mesh.visible = true;
      ferris.rideGd = null;
      ferris.car.visible = false;
      px = LAND.ferris.x;
      pz = LAND.ferris.z + 5.2;
      yaw = Math.PI;
    } else if (type === "coaster" && coaster) {
      placeCoasterTrain(0);
      px = coaster.spotX;
      pz = coaster.spotZ;
      yaw = Math.PI / 2;
    } else if (type === "carousel" && carousel) {
      carousel.spin = 0.42;
      px = carousel.spotX;
      pz = carousel.spotZ;
      yaw = Math.atan2(-(carousel.cx - px), -(carousel.cz - pz));
    }
    pitch = -0.04;
    faceYaw = yaw + Math.PI;
    petPos.x = px + Math.sin(yaw) * 1.7 + Math.cos(yaw) * 0.85;
    petPos.z = pz + Math.cos(yaw) * 1.7 - Math.sin(yaw) * 0.85;
    if (pet) pet.group.visible = true;
    camGround = groundYAt(px, pz);
    ride = null;
    triggerCooldown = 0.7;
    if (Town.onRideEnd) {
      try {
        Town.onRideEnd(type);
      } catch (e) {
        /* 忽略回调错误 */
      }
    }
    updateCamera(0);
  }

  function updateRide(dt) {
    ride.t += dt;
    const p = Math.min(1, ride.t / ride.dur);
    if (ride.type === "balloon" && balloon) {
      const g = balloon.group,
        a0 = ride.a0,
        r = ride.r0;
      let ang, rad, y;
      if (p < 0.12) {
        const q = smooth01(p / 0.12);
        ang = a0;
        rad = r;
        y = balloon.baseY + (27 - balloon.baseY) * q;
      } else if (p < 0.88) {
        const q = (p - 0.12) / 0.76;
        ang = a0 + q * Math.PI * 2;
        rad = r - 3.6 * Math.sin(q * Math.PI);
        y = 27 + Math.sin(q * Math.PI * 3) * 2.6;
      } else {
        const q = smooth01((p - 0.88) / 0.12);
        ang = a0 + Math.PI * 2;
        rad = r;
        y = 27 + (balloon.baseY - 27) * q;
      }
      const nx = Math.cos(ang) * rad,
        nz = Math.sin(ang) * rad;
      g.position.set(nx, y, nz);
      g.rotation.set(0, -ang, Math.sin(tTitle * 1.1) * 0.03);
      balloon.flame.scale.set(
        0.85 + Math.sin(tTitle * 11) * 0.16,
        1.5 + Math.sin(tTitle * 9) * 0.3,
        0.85,
      );
      ride.camA += dt * 0.14;
      camera.fov = FOV_RIDE;
      camera.near = 0.1;
      camera.updateProjectionMatrix();
      camera.position.set(
        nx + Math.cos(ride.camA) * 16.5,
        Math.max(3.4, y + 0.4 + Math.sin(tTitle * 0.35) * 1.3),
        nz + Math.sin(ride.camA) * 16.5,
      );
      camera.lookAt(nx, y - 2.0, nz);
      if (pet && petOn) {
        g.updateMatrixWorld(true);
        const w = balloon.cabin.localToWorld(
          new THREE.Vector3(-0.02, 0.0, 0.44),
        );
        pet.group.visible = true;
        pet.group.position.copy(w);
        pet.group.rotation.y = -ang;
        pet.group.scale.setScalar(0.66);
      }
      if (playerRig && playerRig.parent === balloon.cabin && TH.animateRig) {
        const bob = TH.animateRig(playerRig, "idle", tTitle, 1);
        playerRig.position.y = bob * 0.5;
      }
      for (let i = 0; i < rideRigs.length; i++) {
        if (rideRigs[i].kind === "companion" && TH.animateRig) {
          const bob = TH.animateRig(rideRigs[i].rig, "idle", tTitle + 1.4, 1);
          rideRigs[i].rig.position.y = bob * 0.5;
        }
      }
      if (p >= 1) endRide();
      return;
    }
    if (ride.type === "ferris" && ferris) {
      const car = ferris.car,
        gd = ferris.rideGd;
      if (gd) {
        const a = gd.a + ferris.ang;
        car.position.set(
          Math.cos(a) * ferris.R,
          ferris.hubY + Math.sin(a) * ferris.R,
          ferris.zOff,
        );
      }
      const wx = ferris.cx + car.position.x,
        wy = car.position.y - 0.2,
        wz = ferris.cz + ferris.zOff;
      ride.phi = 0.5 + ride.t * 0.11;
      const camX = ferris.cx + Math.sin(ride.phi) * 11.5,
        camZ = ferris.cz + 1.0 + Math.cos(ride.phi) * 11.5;
      const camY = TH.clamp(wy * 0.65 + 4.6, 4.2, 15.5);
      camera.fov = FOV_RIDE;
      camera.near = 0.1;
      camera.updateProjectionMatrix();
      camera.position.set(camX, camY, camZ);
      camera.lookAt(wx, wy, wz);
      if (playerRig && playerRig.parent === ferris.car && TH.animateRig) {
        const bob = TH.animateRig(playerRig, "cheer", tTitle, 0.85);
        playerRig.position.y = -1.06 + Math.abs(bob) * 0.2;
      }
      if (p >= 1) endRide();
      return;
    }
    if (ride.type === "coaster" && coaster) {
      // 第三视角追随：速度随坡度变化（下坡俯冲更快、上坡略慢），镜头悬在整列小火车后上方略偏一侧，能看清自己和整列车
      const accel =
        smooth01(ride.t / 1.6) * smooth01((ride.dur - ride.t) / 2.4);
      const c = coaster.curve;
      const tan0 = c.getTangentAt(ride.u);
      const speedK = TH.clamp(1 + 1.2 * TH.clamp(-tan0.y, -0.4, 0.8), 0.5, 2.0);
      ride.u = (ride.u + dt * (1 / 12) * accel * speedK) % 1;
      ride.sp = TH.damp(ride.sp, accel * speedK, 6, dt);
      placeCoasterTrain(ride.u);
      const u = ride.u;
      const p = c.getPointAt(u);
      const tan = c.getTangentAt(u);
      const la = c.getTangentAt((u + 0.012) % 1);
      const crossY = tan.z * la.x - tan.x * la.z;
      ride.bank = TH.damp(ride.bank, TH.clamp(crossY * 10, -0.36, 0.36), 5, dt);
      const spN = TH.clamp((ride.sp - 0.55) / 1.05, 0, 1);
      const sh = 0.015 + 0.03 * spN;
      const back = 10.8 + 1.8 * spN,
        up = 4.6 + 0.8 * spN,
        side = 2.6;
      const rx = -tan.z,
        rz = tan.x; // 轨道右侧水平向量
      camera.fov = FOV_RIDE + 9 * spN;
      camera.near = 0.08;
      camera.updateProjectionMatrix();
      camera.up.set(0, 1, 0);
      camera.position.set(
        p.x -
          tan.x * back +
          rx * side +
          Math.sin(tTitle * 53 + ride.shakeSeed) * sh,
        p.y + up + Math.sin(tTitle * 47 + ride.shakeSeed * 1.7) * sh,
        p.z -
          tan.z * back +
          rz * side +
          Math.cos(tTitle * 41 + ride.shakeSeed * 0.6) * sh,
      );
      camera.lookAt(
        p.x + tan.x * 2.2,
        p.y + 0.85 + tan.y * 0.6,
        p.z + tan.z * 2.2,
      );
      camera.rotateZ(-ride.bank * 0.35);
      if (playerRig && playerRig.parent === coaster.cars[0] && TH.animateRig) {
        TH.animateRig(playerRig, "sit", tTitle, 0.9);
      }
      if (p >= 1) endRide();
      return;
    }
    if (ride.type === "carousel" && carousel) {
      // 木马加速旋转，镜头绕着转盘拍坐在马上的玩家
      ride.spin = TH.damp(ride.spin, 0.92, 2.0, dt);
      carousel.spin = ride.spin;
      const hd = carousel.horses[ride.horse] || carousel.horses[0];
      hd.hm.getWorldPosition(CAROUSEL_TMP);
      ride.camA += dt * 0.3;
      const camX = carousel.cx + Math.cos(ride.camA) * 9.8,
        camZ = carousel.cz + Math.sin(ride.camA) * 9.8;
      const camY = 3.3 + Math.sin(CAROUSEL_TMP.y * 1.4) * 0.45;
      camera.fov = FOV_RIDE;
      camera.near = 0.1;
      camera.updateProjectionMatrix();
      camera.up.set(0, 1, 0);
      camera.position.set(camX, camY, camZ);
      camera.lookAt(CAROUSEL_TMP.x, CAROUSEL_TMP.y + 0.35, CAROUSEL_TMP.z);
      if (playerRig && playerRig.parent === hd.hm && TH.animateRig)
        TH.animateRig(playerRig, "sit", tTitle, 0.9);
      if (p >= 1) endRide();
      return;
    }
    endRide();
  }

  function setAvatar(cfg) {
    playerAvatar = cfg || null;
    if (playerRig) {
      if (playerRig.parent) playerRig.parent.remove(playerRig);
      playerRig = null;
    }
    bagModel = null;
    bagBody = null;
    bagItems = null;
    if (ride) attachRideRigs();
    else if (viewMode === "tp" && mode === "explore") ensurePlayerRig();
  }

  function setViewMode(m) {
    viewMode = m === "tp" ? "tp" : "fp";
    if (ride) return viewMode; // 乘坐动画中保持当前镜头
    if (viewMode === "tp") {
      if (mode === "explore") ensurePlayerRig();
    } else if (playerRig) playerRig.visible = false;
    faceYaw = yaw + Math.PI;
    return viewMode;
  }

  // 第三视角镜头的俯仰参数：镜头高度 = 地面 + off - pitch * pk，并限制在 [lo, hi]
  function tpCamShape() {
    if (sitState) return { off: 2.0, pk: 4.4, lo: 0.95, hi: 6.5 };
    if (perch) return { off: 2.3, pk: 4.6, lo: 0.85, hi: 8.5 };
    if (mounted) {
      const vd = TH.getVehicle(vehState.id);
      return vd && vd.type === "bike"
        ? { off: 3.0, pk: 7.4, lo: 0.85, hi: 8.5 }
        : { off: 3.9, pk: 7.4, lo: 0.85, hi: 8.5 };
    }
    return { off: 2.75, pk: 5.2, lo: 0.85, hi: 8.5 };
  }
  // 第三视角下 pitch 超过 (off - lo) / pk 后镜头高度就被钳在最低，继续往上推鼠标画面不变；
  // 所以把第三视角的 pitch 上限收在这里，保证上下每一段鼠标行程都有反应（第一视角仍是 ±0.92）
  function tpPitchMax() {
    const s = tpCamShape();
    return (s.off - s.lo) / s.pk;
  }
  function clampPitch() {
    pitch = TH.clamp(pitch, -0.92, viewMode === "tp" ? tpPitchMax() : 0.92);
  }

  function updateCamera(dt) {
    if (!camera) return;
    if (mode === "title") {
      const a = Math.sin(tTitle * 0.075) * 0.74;
      const rx = Math.sin(a) * 124,
        rz = Math.cos(a) * 124 + 1.5;
      camera.fov = FOV_TITLE;
      camera.near = 0.5;
      camera.updateProjectionMatrix();
      camera.position.set(rx, 56 + Math.sin(tTitle * 0.27) * 1.3, rz);
      camera.lookAt(0, 5.0, -2.0);
      return;
    }
    if (ride) return;
    const gy = sitState
      ? sitState.base
      : perch
        ? perch.yNow
        : groundYAt(px, pz);
    camGround = dt > 0 ? TH.damp(camGround, gy, 9, dt) : gy;
    const cx = sitState ? sitState.x : px,
      cz = sitState ? sitState.z : pz;
    if (viewMode === "tp") {
      camera.fov = FOV_EXPLORE - 4;
      camera.near = 0.1;
      camera.updateProjectionMatrix();
      // 从最远的机位一格一格收近，找最远一个不被建筑/障碍挡住的机位；镜头高度随距离一起压低，贴墙时是越肩近景而不是俯视头顶
      const vd = mounted ? TH.getVehicle(vehState.id) : null;
      const vtype = vd ? vd.type : "";
      const baseDist = sitState ? 4.4 : mounted ? VEH_TP[vtype] || 8.2 : 5.6;
      const tries = mounted
        ? [baseDist, 7.2, 6.0, 4.8, 3.8, 2.9, 2.2, 1.6, 1.1]
        : [baseDist, 4.5, 3.5, 2.7, 2.0, 1.5, 1.15, 0.9];
      let want = 0.9;
      if (sitState || perch)
        want = baseDist; // 坐着 / 栖在喷泉上时不做碰撞搜索，镜头固定在后上方
      else {
        for (let i = 0; i < tries.length; i++) {
          const d = tries[i];
          if (canStand(px + Math.sin(yaw) * d, pz + Math.cos(yaw) * d)) {
            want = d;
            break;
          }
        }
      }
      tpDist = dt > 0 ? TH.damp(tpDist, want, 10, dt) : want;
      const dist = Math.min(tpDist, want); // 拉近取大、拉远取小：两段阻尼都只会更近，不会穿进墙里
      const camX = cx + Math.sin(yaw) * dist,
        camZ = cz + Math.cos(yaw) * dist;
      const shape = tpCamShape();
      const off = shape.off,
        pk = shape.pk,
        lo = shape.lo,
        hi = shape.hi;
      const lookBase = mounted ? (vtype === "bike" ? 1.15 : 1.0) : 1.5;
      const cyBase = TH.clamp(
        camGround + off - pitch * pk,
        camGround + lo,
        camGround + hi,
      );
      const cy =
        camGround +
        lookBase +
        (cyBase - camGround - lookBase) * Math.max(0.3, dist / baseDist);
      camera.position.set(camX, cy, camZ);
      const lookY =
        camGround +
        (sitState
          ? 0.72
          : perch
            ? 1.35
            : mounted
              ? vtype === "bike"
                ? 1.05
                : 0.9
              : 1.5) +
        Math.sin(bobPhase * 2) * 0.03;
      camera.lookAt(cx, lookY, cz);
    } else {
      camera.fov = FOV_EXPLORE + (mounted ? 4 : 0);
      camera.near = 0.08;
      camera.updateProjectionMatrix();
      const vd2 = mounted ? TH.getVehicle(vehState.id) : null;
      let eyeY = sitState
        ? sitState.base + 0.84
        : perch
          ? perch.yNow + EYE
          : EYE + camGround;
      if (!sitState && !perch && vd2)
        eyeY = camGround + (VEH_EYE[vd2.type] || 1.6);
      if (pickAnim) {
        const tt = TH.clamp(pickAnim.t / pickAnim.dur, 0, 1);
        const down = tt < 0.55 ? tt / 0.55 : 1 - (tt - 0.55) / 0.45;
        eyeY -= Math.sin(TH.clamp(down, 0, 1) * Math.PI * 0.5) * 0.42;
      }
      const bobK = mounted ? 0.55 : 1;
      camera.position.set(px, eyeY + Math.sin(bobPhase * 2) * 0.04 * bobK, pz);
      camera.rotation.set(pitch, yaw, 0, "YXZ");
    }
  }

  function updateAmbient(dt) {
    clouds.forEach((c) => {
      c.position.x =
        c.userData.baseX +
        Math.sin(tTitle * 0.05 * c.userData.sp + c.userData.baseX) * 7;
    });
    fireflies.forEach((m) => {
      const u = m.userData;
      m.position.x = Math.cos(u.a + tTitle * u.sp) * u.r;
      m.position.z = Math.sin(u.a + tTitle * u.sp) * u.r;
      m.position.y = u.y + Math.sin(tTitle * 1.3 + u.ph) * 0.4;
      m.material.opacity =
        0.32 + 0.42 * (0.5 + 0.5 * Math.sin(tTitle * 3 + u.ph));
    });
    petals.forEach((m) => {
      const u = m.userData;
      const yy = u.y - ((tTitle * u.fall + u.ph) % 3.4) + 1.7;
      m.position.set(
        Math.cos(u.a + tTitle * u.sp) * u.r,
        yy,
        Math.sin(u.a + tTitle * u.sp) * u.r,
      );
      m.rotation.x += dt * 1.6;
      m.rotation.y += dt * 1.1;
      m.rotation.z += dt * 0.7;
    });
    fountainBits.forEach((b) => {
      const p = (tTitle * b.sp + b.off) % 1;
      const ang = b.a + tTitle * 0.42 * b.dir;
      const rr = 0.5 + p * b.r1;
      b.m.position.set(
        Math.cos(ang) * rr,
        b.y0 + Math.sin(p * Math.PI) * b.arc - p * b.drop,
        Math.sin(ang) * rr,
      );
      const s = 0.7 + Math.sin(p * Math.PI) * 0.7;
      b.m.scale.setScalar(s);
      b.m.rotation.y = tTitle * 2 + b.a;
    });
    flags.forEach((f) => {
      if (f.spin) {
        f.mesh.parent.rotation.y =
          Math.sin(tTitle * 0.16 + f.ph) * 0.45 + Math.sin(tTitle * 0.07) * 0.3;
        return;
      }
      f.mesh.rotation.y = Math.sin(tTitle * 2.4 + f.ph) * 0.28;
    });
    if (balloon && !(ride && ride.type === "balloon")) {
      balloon.group.position.set(
        balloon.dx,
        balloon.baseY + Math.sin(tTitle * 0.55) * 0.24,
        balloon.dz,
      );
      balloon.group.rotation.set(
        0,
        Math.sin(tTitle * 0.22) * 0.34,
        Math.sin(tTitle * 0.4) * 0.02,
      );
      balloon.flame.scale.set(
        0.75 + Math.sin(tTitle * 9) * 0.12,
        1.25 + Math.sin(tTitle * 7) * 0.2,
        0.75,
      );
    }
    // 交互点光环脉动
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      if (s.hidden) continue;
      const k = 1 + Math.sin(tTitle * 3 + i * 1.7) * 0.13;
      s.ring.scale.set(k, k, 1);
      const glow = 0.5 + 0.5 * Math.sin(tTitle * 3 + i * 1.7);
      s.ringMat.opacity = 0.45 + 0.32 * glow;
      s.innerMat.opacity = 0.3 + 0.24 * glow;
    }
    houses.forEach((h, i) => {
      if (h.star.visible) {
        const s = 1.28 + Math.sin(tTitle * 3 + i) * 0.13;
        h.star.scale.set(s, s, 1);
        h.star.position.y = h.top + 3.3 + Math.sin(tTitle * 2 + i) * 0.12;
      }
    });
    // 景点动画
    if (ferris) {
      ferris.ang += dt * (ride && ride.type === "ferris" ? 0.46 : 0.16);
      ferris.wheel.rotation.z = ferris.ang;
      ferris.gondolas.forEach((gd) => {
        const a = gd.a + ferris.ang;
        gd.mesh.position.set(
          Math.cos(a) * ferris.R,
          ferris.hubY + Math.sin(a) * ferris.R,
          ferris.zOff,
        );
      });
    }
    if (carousel) {
      carousel.rotor.rotation.y += dt * (carousel.spin || 0.42);
      carousel.horses.forEach((hd) => {
        hd.hm.position.y = 2.6 + Math.sin(tTitle * 2.1 + hd.ph) * 0.26;
      });
    }
    if (windmill) windmill.blades.rotation.z -= dt * 0.85;
    ducks.forEach((d) => {
      const th = tTitle * d.sp + d.ph;
      d.m.position.set(
        d.ox + Math.cos(th) * d.ax,
        0.12 + Math.sin(tTitle * 1.6 + d.ph) * 0.02,
        d.oz + Math.sin(th) * d.az,
      );
      d.m.rotation.y = -(th + Math.PI / 2);
    });
    lakeRings.forEach((r, i) => {
      const s = 1 + Math.sin(tTitle * 0.8 + i * 2.1) * 0.022;
      r.scale.set(LAKE.rx * s, LAKE.rz * s, 1);
    });
    sakuraPetals.forEach((m) => {
      const u = m.userData;
      const yy = 4.4 - ((tTitle * u.fall + u.ph * 1.3) % 4.2);
      const ang = u.a + tTitle * u.sp;
      m.position.set(
        SAKURA.x + Math.cos(ang) * u.r,
        yy,
        SAKURA.z + Math.sin(ang) * u.r,
      );
      m.rotation.x += dt * 1.8;
      m.rotation.y += dt * 1.2;
    });
    refreshSpotLabels();
    updateLakeZone(dt);
    updateField(dt);
    updateMarketNpcs(dt);
    updatePet(dt);
  }

  function canStand(x, z, rad) {
    const R = rad === undefined ? RADIUS : rad;
    if (
      x < WORLD.minX + R ||
      x > WORLD.maxX - R ||
      z < WORLD.minZ + R ||
      z > WORLD.maxZ - R
    )
      return false;
    if (fenceBlocked(x, z)) return false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.round) {
        const ddx = x - c.cx,
          ddz = z - c.cz,
          rr = c.r + R;
        if (ddx * ddx + ddz * ddz < rr * rr) return false;
        continue;
      }
      const nx = Math.max(c.minX, Math.min(x, c.maxX)),
        nz = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - nx,
        dz = z - nz;
      if (dx * dx + dz * dz < R * R) return false;
    }
    for (let i = 0; i < rotColliders.length; i++) {
      const c = rotColliders[i];
      const wx = x - c.cx,
        wz = z - c.cz;
      const lx = wx * c.cos - wz * c.sin;
      const lz = wx * c.sin + wz * c.cos;
      if (Math.abs(lx) < c.hx + R && Math.abs(lz) < c.hz + R) return false;
    }
    for (let i = 0; i < ellColliders.length; i++) {
      const e = ellColliders[i];
      const wx = x - e.cx,
        wz = z - e.cz;
      const lx = wx * e.cos - wz * e.sin,
        lz = wx * e.sin + wz * e.cos;
      const ex = lx / (e.rx + R * 0.5),
        ez = lz / (e.rz + R * 0.5);
      if (ex * ex + ez * ez < 1 && Math.abs(lz) > e.half) {
        if (e.holes) {
          let hole = false;
          for (let k = 0; k < e.holes.length; k++) {
            const h = e.holes[k];
            if (lx > h.x0 && lx < h.x1 && lz > h.z0 && lz < h.z1) {
              hole = true;
              break;
            }
          }
          if (hole) continue;
        }
        return false;
      }
    }
    return true;
  }

  // 载具碰撞半径：车模缩小后按车种给一个略大于半车宽的圆，撞到任何遮挡物都会停下而不会穿过去
  function mountedRadius() {
    const def = mounted ? TH.getVehicle(vehState.id) : null;
    if (!def) return RADIUS;
    return def.type === "bike" ? 0.62 : def.type === "super" ? 0.98 : 0.94;
  }

  function moveWithCollision(dx, dz) {
    let R = RADIUS;
    if (mounted) {
      R = mountedRadius();
      // 如果上车时正好贴着障碍物，就在当前位置取一个能站得下的最大半径，避免一上车就卡死
      while (R > RADIUS + 0.02 && !canStand(px, pz, R)) R -= 0.05;
      if (R < RADIUS) R = RADIUS;
    } else if (!canStand(px, pz)) {
      px += dx;
      pz += dz;
      return;
    } // 被合拢的门叶等实体卡在脚下时先放出来
    const len = Math.hypot(dx, dz);
    const stepLen = Math.min(0.36, Math.max(0.14, R * 0.42));
    const steps = len > stepLen ? Math.ceil(len / stepLen) : 1;
    const sx = dx / steps,
      sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      if (canStand(px + sx, pz, R)) px += sx;
      else if (canStand(px + sx * 0.4, pz, R)) px += sx * 0.4;
      if (canStand(px, pz + sz, R)) pz += sz;
      else if (canStand(px, pz + sz * 0.4, R)) pz += sz * 0.4;
    }
  }

  function nearestHouse() {
    let best = null;
    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      const dx = h.trig.x - px,
        dz = h.trig.z - pz;
      const dist = Math.hypot(dx, dz);
      if (!best || dist < best.dist) best = { house: h, dist, dx, dz };
    }
    return best;
  }

  // 新手指引目标：按编号顺序取第一栋还没通关的训练屋（01 → 05），五栋全通后没有目标
  function goalInfo() {
    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      if (!TH.houseByKey[h.def.key] || completedSet.has(h.def.key)) continue;
      const dx = h.trig.x - px,
        dz = h.trig.z - pz;
      let rel = Math.atan2(-dx, -dz) - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      return {
        house: h.def,
        dist: Math.hypot(dx, dz),
        rel: rel,
        x: h.trig.x,
        z: h.trig.z,
      };
    }
    return null;
  }

  // ---------------- 新手指引光柱：标出下一栋要去的训练屋 ----------------
  const GOAL_BEAM_H = 26,
    GOAL_BEAM_Y0 = 6.5, // 屋脊约 6.2 米，光柱从屋脊上方升起
    GOAL_ARROW_Y = 8.1; // 箭头就悬在屋脊正上方，第三视角平视时也能看到
  // 光柱上方那个上下浮动的箭头（按屋子颜色各画一张）
  const goalArrowTex = {};
  function goalArrowTexture(color) {
    if (goalArrowTex[color]) return goalArrowTex[color];
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 128;
    const c = cv.getContext("2d");
    const path = () => {
      c.beginPath();
      c.moveTo(48, 12);
      c.lineTo(80, 12);
      c.lineTo(80, 58);
      c.lineTo(112, 58);
      c.lineTo(64, 116);
      c.lineTo(16, 58);
      c.lineTo(48, 58);
      c.closePath();
    };
    c.lineJoin = "round";
    path();
    c.lineWidth = 14;
    c.strokeStyle = "#2a1d2e";
    c.stroke();
    path();
    c.fillStyle = color;
    c.fill();
    c.fillStyle = "rgba(255,255,255,.5)";
    c.fillRect(54, 20, 9, 32);
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    goalArrowTex[color] = t;
    return t;
  }
  function buildGoalBeam() {
    const cv = document.createElement("canvas");
    cv.width = 4;
    cv.height = 128;
    const c = cv.getContext("2d");
    const gr = c.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.5, "rgba(255,255,255,.4)");
    gr.addColorStop(1, "rgba(255,255,255,1)");
    c.fillStyle = gr;
    c.fillRect(0, 0, 4, 128);
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    const g = new THREE.Group();
    g.userData.dynamic = true;
    g.visible = false;
    const add = (rt, rb, opacity) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, GOAL_BEAM_H, 24, 1, true),
        new THREE.MeshBasicMaterial({
          map: tex,
          color: 0xffffff,
          transparent: true,
          opacity: opacity,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
      m.position.y = GOAL_BEAM_Y0 + GOAL_BEAM_H / 2;
      m.userData.baseOpacity = opacity;
      g.add(m);
      return m;
    };
    add(1.0, 1.7, 0.62); // 外层：用目标屋的颜色
    add(0.34, 0.6, 0.9); // 内芯：白色
    const arrow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: goalArrowTexture("#ffffff"),
        transparent: true,
        depthTest: true,
        fog: false,
      }),
    );
    arrow.scale.set(2.6, 2.6, 1);
    arrow.position.y = GOAL_ARROW_Y;
    arrow.renderOrder = 2; // 画在光柱之后，别被光柱盖住
    g.add(arrow);
    scene.add(g);
    goalBeam = g;
  }
  function updateGoalBeam(dt) {
    if (!goalBeam) return;
    const goal = goalInfo();
    if (!goal) {
      goalBeam.visible = false;
      goalBeamKey = "";
      return;
    }
    goalBeamT += dt;
    goalBeam.visible = true;
    const arrow = goalBeam.children[2];
    if (goalBeamKey !== goal.house.key) {
      // 目标换了（刚通关一栋）：光柱挪到下一栋，并换成它的颜色
      goalBeamKey = goal.house.key;
      goalBeam.position.set(goal.house.x, 0, goal.house.z);
      goalBeam.children[0].material.color.set(goal.house.color);
      arrow.material.map = goalArrowTexture(goal.house.color);
      arrow.material.needsUpdate = true;
    }
    const k = 0.8 + 0.2 * Math.sin(goalBeamT * 2.6);
    goalBeam.children.forEach((m) => {
      if (m.isMesh) m.material.opacity = m.userData.baseOpacity * k;
    });
    arrow.position.y = GOAL_ARROW_Y + 0.35 * Math.sin(goalBeamT * 3.2);
  }

  function updateExplore(dt) {
    if (ride) {
      updateRide(dt);
      playerMoving = false;
      spotInfo = null;
      nearestInfo = null;
      return;
    }
    let mf = 0,
      ms = 0;
    if (keys.KeyW || keys.ArrowUp) mf += 1;
    if (keys.KeyS || keys.ArrowDown) mf -= 1;
    if (keys.KeyD || keys.ArrowRight) ms += 1;
    if (keys.KeyA || keys.ArrowLeft) ms -= 1;
    if (pickAnim) {
      mf = 0;
      ms = 0;
    } // 摘菜动画期间站定不动
    const moving = mf !== 0 || ms !== 0;
    playerMoving = moving;
    runKey = !!(keys.ShiftLeft || keys.ShiftRight);
    if (!mounted) {
      // 坐着 / 栖在喷泉上时，任何移动键都先起身 / 跳下来
      if (moving && perch) fountainDismount();
      if (moving && sitState) standUp(true);
    }
    if (mounted && !vehMesh) dismountSilent();
    const vdef = mounted ? TH.getVehicle(vehState.id) : null;
    const running = !mounted && (runKey || runToggle);
    let curSpeed = 0,
      moveDir = 1;
    if (moving) {
      const il = 1 / Math.hypot(mf, ms);
      mf *= il;
      ms *= il;
      curSpeed =
        mounted && vdef
          ? WALK_SPEED * vdef.mult
          : running
            ? RUN_SPEED
            : WALK_SPEED;
      if (mounted) moveDir = mf >= -0.05 ? 1 : -1; // 按 S 倒车时车轮反转
      const fx = -Math.sin(yaw),
        fz = -Math.cos(yaw),
        rx = Math.cos(yaw),
        rz = -Math.sin(yaw);
      moveWithCollision(
        (fx * mf + rx * ms) * curSpeed * dt,
        (fz * mf + rz * ms) * curSpeed * dt,
      );
      if (mounted) bobPhase += dt * 10;
      else if (running) bobPhase += dt * 12.6;
      else bobPhase += dt * 9.2;
      if (!mounted) {
        stepAccum += curSpeed * dt;
        if (stepAccum > 2.1) {
          stepAccum = 0;
          stepAlt = !stepAlt;
          Sfx.step(stepAlt);
        }
      } else stepAccum = 1.5;
    } else {
      if (!mounted)
        bobPhase = TH.damp(
          bobPhase,
          Math.round(bobPhase / Math.PI) * Math.PI,
          8,
          dt,
        );
      stepAccum = 1.5;
    }
    updatePick(dt);
    // 偷钓进度（坐着就自动计时）
    if (sitState && sitState.kind === "fish") {
      fishProgress += dt;
      if (fishDip > 0) fishDip = Math.max(0, fishDip - dt);
      if (fishProgress >= fishSec) {
        fishProgress = 0;
        fishDip = 0.55;
        if (Town.onFish) {
          try {
            Town.onFish({ sec: fishSec });
          } catch (e) {
            /* 忽略回调错误 */
          }
        }
      }
    } else if (fishDip > 0) fishDip = Math.max(0, fishDip - dt);
    // 跳喷泉的跃起弧线
    if (perch && perch.anim < 1) {
      perch.anim = Math.min(1, perch.anim + dt / 0.34);
      perch.yNow =
        perch.fromY +
        (perch.toY - perch.fromY) * smooth01(perch.anim) +
        Math.sin(perch.anim * Math.PI) * 0.62;
    }

    // 载具：车头始终跟随镜头方向（S 倒车不甩尾），车轮按行驶速度滚动
    if (mounted && vehMesh) {
      let ty = yaw + Math.PI;
      let dv = ty - vehYaw;
      while (dv > Math.PI) dv -= Math.PI * 2;
      while (dv < -Math.PI) dv += Math.PI * 2;
      vehYaw += dv * (1 - Math.exp(-10 * dt));
      if (vehYaw > Math.PI * 6 || vehYaw < -Math.PI * 6) vehYaw = ty;
      const gy = groundYAt(px, pz);
      vehMesh.visible = true;
      vehMesh.position.set(px, gy, pz);
      vehMesh.rotation.set(0, vehYaw, 0);
      const ws = vehMesh.userData.wheels || [];
      const spin = moving ? curSpeed * moveDir * dt : 0;
      for (let i = 0; i < ws.length; i++) ws[i].o.rotation.x += spin / ws[i].r;
    } else if (vehMesh && vehMesh.visible) vehMesh.visible = false;

    // 第三视角：把角色模型放到玩家位置上并播放动画（模型朝向与镜头解耦：转镜头能看到正脸，按 S 后退会转身面对镜头）
    if (mounted && vdef && vdef.type === "bike") faceYaw = vehYaw;
    if (viewMode === "tp") {
      const rig = ensurePlayerRig();
      if (rig) {
        rig.visible = true;
        rig.scale.setScalar(1);
        if (mounted) {
          if (vdef && vdef.type === "bike") {
            // 骑自行车：角色坐在车架上踩踏板，车头方向就是角色朝向
            const bob = TH.animateRig
              ? TH.animateRig(rig, "ride", bobPhase / 10, 1)
              : 0;
            rig.position.set(px, groundYAt(px, pz) + 0.08 + bob, pz);
            rig.rotation.set(0, vehYaw, 0);
          } else rig.visible = false; // 坐进汽车 / 跑车：角色藏在车内
        } else if (sitState) {
          const bob = TH.animateRig
            ? TH.animateRig(
                rig,
                sitState.kind === "fish" ? "fish" : "sit",
                tTitle,
                1,
              )
            : 0;
          rig.position.set(sitState.x, sitState.rigY + bob, sitState.z);
          rig.rotation.set(0, sitState.yaw, 0);
        } else if (perch) {
          const bob = TH.animateRig
            ? TH.animateRig(rig, "idle", tTitle, 0.85)
            : 0;
          rig.position.set(
            px,
            (perch.anim < 1 ? perch.yNow : perch.toY) + bob,
            pz,
          );
          rig.rotation.set(
            0,
            Math.atan2(-Math.cos(perch.a), -Math.sin(perch.a)),
            0,
          );
        } else if (pickAnim) {
          // 弯腰拔菜：身体面向作物，上身随进度前倾再直起
          const gy = groundYAt(px, pz);
          const tt = TH.clamp(pickAnim.t / pickAnim.dur, 0, 1);
          const bob = TH.animateRig
            ? TH.animateRig(rig, "pick", tTitle, tt)
            : 0;
          rig.position.set(px, gy + bob, pz);
          rig.rotation.set(0, faceYaw, 0);
        } else {
          if (moving) {
            const fx = -Math.sin(yaw),
              fz = -Math.cos(yaw),
              rx = Math.cos(yaw),
              rz = -Math.sin(yaw);
            const want = Math.atan2(fx * mf + rx * ms, fz * mf + rz * ms);
            let df = want - faceYaw;
            while (df > Math.PI) df -= Math.PI * 2;
            while (df < -Math.PI) df += Math.PI * 2;
            faceYaw += df * (1 - Math.exp(-13 * dt));
            if (faceYaw > Math.PI * 4 || faceYaw < -Math.PI * 4) faceYaw = want;
          }
          const gy = groundYAt(px, pz);
          const bob = TH.animateRig
            ? TH.animateRig(
                rig,
                moving ? "run" : "idle",
                tTitle,
                running ? 1 : 0.85,
              )
            : 0;
          rig.position.set(px, gy + bob, pz);
          rig.rotation.set(0, faceYaw, 0);
        }
      }
    } else {
      if (!(mounted && vdef && vdef.type === "bike")) faceYaw = yaw + Math.PI;
      if (playerRig) playerRig.visible = false;
    }

    triggerCooldown = Math.max(0, triggerCooldown - dt);
    const near = nearestHouse();
    if (near) {
      const targetYaw = Math.atan2(-near.dx, -near.dz);
      let rel = targetYaw - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      nearestInfo = { house: near.house.def, dist: near.dist, rel };
      if (blockedId) {
        const bh = houses.find((h) => h.def.id === blockedId);
        if (bh) {
          const d = Math.hypot(bh.trig.x - px, bh.trig.z - pz);
          if (d > 3.25) blockedId = null;
        }
      }
      if (
        triggerCooldown <= 0 &&
        near.dist < 1.35 &&
        blockedId !== near.house.def.id
      ) {
        triggerCooldown = 1.0;
        if (mounted) dismountSilent();
        if (pickAnim) cancelPick();
        if (Town.onEnterHouse) Town.onEnterHouse(near.house.def);
      }
    }
    // 交互点（喷泉 / 长椅 / 镜湖 / 田地 / 商摊 / 摩天轮 / 过山车 / 热气球）：靠近提示，按 F 互动
    // 栖在喷泉上时站位在池心，距离会超出光环半径，需始终保留喷泉交互点才能继续往上跳
    let best = null;
    if (perch) {
      for (let i = 0; i < spots.length; i++)
        if (spots[i].dyn === "fountain") {
          best = { spot: spots[i], dist: 0 };
          break;
        }
    }
    if (!best) {
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        const d = Math.hypot(s.x - px, s.z - pz);
        if (d <= s.r && (!best || d < best.dist)) best = { spot: s, dist: d };
      }
    }
    spotInfo = best ? best.spot : null;
  }

  function tryInteractSpot() {
    if (!spotInfo || ride || mode !== "explore" || pickAnim) return false;
    if (Town.onSpot) {
      try {
        Town.onSpot(spotInfo);
      } catch (e) {
        /* 忽略回调错误 */
      }
      return true;
    }
    return false;
  }

  function drawMinimap(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width,
      H = canvas.height;
    const pad = 7;
    const span = Math.max(WORLD.maxX - WORLD.minX, WORLD.maxZ - WORLD.minZ);
    const s = (Math.min(W, H) - pad * 2) / span;
    const cx0 = (WORLD.minX + WORLD.maxX) / 2,
      cz0 = (WORLD.minZ + WORLD.maxZ) / 2;
    const mx = (x) => W / 2 + (x - cx0) * s;
    const mz = (z) => H / 2 + (z - cz0) * s;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#1c1738";
    ctx.fillRect(0, 0, W, H);
    // 草地与围栏区域
    ctx.fillStyle = "#25404a";
    ctx.fillRect(
      mx(WORLD.minX),
      mz(WORLD.minZ),
      (WORLD.maxX - WORLD.minX) * s,
      (WORLD.maxZ - WORLD.minZ) * s,
    );
    ctx.strokeStyle = "#b98a55";
    ctx.lineWidth = 2;
    ctx.strokeRect(
      mx(WORLD.minX),
      mz(WORLD.minZ),
      (WORLD.maxX - WORLD.minX) * s,
      (WORLD.maxZ - WORLD.minZ) * s,
    );
    // 环形路 + 入口大道 + 放射路
    ctx.strokeStyle = "rgba(255,235,200,.32)";
    ctx.lineWidth = Math.max(2, RING_W * s * 0.85);
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), RING_R * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,235,200,.26)";
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(mx(0), mz(WORLD.maxZ));
    ctx.lineTo(mx(0), mz(PLAZA_R));
    ctx.stroke();
    ctx.lineWidth = 2.1 * s;
    houses.forEach((h) => {
      ctx.beginPath();
      ctx.moveTo(mx(0), mz(0));
      ctx.lineTo(mx(h.trig.x), mz(h.trig.z));
      ctx.stroke();
    });
    // 外环大道 + 对角路
    ctx.strokeStyle = "rgba(255,235,200,.24)";
    ctx.lineWidth = Math.max(2, RING2_W * s * 0.85);
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), RING2_R * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,235,200,.2)";
    ctx.lineWidth = 1.8 * s;
    [45, 135, 225, 315].forEach((deg) => {
      const a = polar(deg, RING_R),
        b = polar(deg, RING2_R);
      ctx.beginPath();
      ctx.moveTo(mx(a.x), mz(a.z));
      ctx.lineTo(mx(b.x), mz(b.z));
      ctx.stroke();
    });
    // 广场
    ctx.fillStyle = "#6a588c";
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), PLAZA_R * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd45c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), PLAZA_R * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#4fc9f4";
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffc94a";
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), 1.4 * s, 0, Math.PI * 2);
    ctx.fill();
    // 五处景点
    ctx.save();
    ctx.translate(mx(LAKE.cx), mz(LAKE.cz));
    ctx.rotate(-LAKE.ang);
    ctx.fillStyle = "#3fa6dd";
    ctx.beginPath();
    ctx.ellipse(0, 0, LAKE.rx * s, LAKE.rz * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e0c08c";
    ctx.lineWidth = Math.max(1.5, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(-(LAKE.rx + 0.5) * s, 0);
    ctx.lineTo((LAKE.rx + 0.5) * s, 0);
    ctx.stroke();
    // 木栈桥 + 栅栏禁区
    ctx.fillStyle = "#e0c08c";
    ctx.fillRect(
      PIER.x0 * s,
      PIER.z0 * s,
      (PIER.x1 - PIER.x0) * s,
      (PIER.z1 - PIER.z0) * s,
    );
    ctx.strokeStyle = lakeGateOpen ? "rgba(255,212,92,.6)" : "#ff7a59";
    ctx.lineWidth = Math.max(1.2, 1.1 * s);
    ctx.beginPath();
    ctx.ellipse(0, 0, ZONE.a * s, ZONE.b * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // 私人田地 + 小商摊
    ctx.save();
    ctx.translate(mx(FIELD.x), mz(FIELD.z));
    ctx.rotate(-FIELD.rot);
    ctx.fillStyle = "#7a5a3a";
    ctx.fillRect(
      -FIELD.hx * s,
      -FIELD.hz * s,
      FIELD.hx * 2 * s,
      FIELD.hz * 2 * s,
    );
    ctx.fillStyle = "#9fd86a";
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++)
        ctx.fillRect(
          (-3.3 + c * 2.2 - 0.6) * s,
          (-2.25 + r * 2.25 - 0.45) * s,
          1.2 * s,
          0.9 * s,
        );
    ctx.restore();
    if (marketPos) {
      ctx.fillStyle = "#ff8a3d";
      ctx.strokeStyle = "#fff4dc";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(
        mx(marketPos.x),
        mz(marketPos.z),
        Math.max(2.2, 1.6 * s),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
    // 景点
    ctx.strokeStyle = "#8fa8ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx(LAND.ferris.x), mz(LAND.ferris.z), 3.3 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffd45c";
    ctx.beginPath();
    ctx.arc(mx(LAND.ferris.x), mz(LAND.ferris.z), 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff8fb3";
    ctx.beginPath();
    ctx.arc(mx(LAND.carousel.x), mz(LAND.carousel.z), 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff4dc";
    ctx.beginPath();
    ctx.arc(mx(LAND.carousel.x), mz(LAND.carousel.z), 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd45c";
    ctx.beginPath();
    ctx.moveTo(mx(LAND.windmill.x), mz(LAND.windmill.z) - 3.6 * s);
    ctx.lineTo(mx(LAND.windmill.x) + 3.2 * s, mz(LAND.windmill.z) + 2.4 * s);
    ctx.lineTo(mx(LAND.windmill.x) - 3.2 * s, mz(LAND.windmill.z) + 2.4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffa8cf";
    [
      [SAKURA.x, SAKURA.z],
      [SAKURA.x - 3.6, SAKURA.z - 3.6],
      [SAKURA.x + 3.6, SAKURA.z + 3.6],
    ].forEach((p) => {
      ctx.beginPath();
      ctx.arc(mx(p[0]), mz(p[1]), 2.1 * s, 0, Math.PI * 2);
      ctx.fill();
    });
    // 星月钟楼（西）与闪电过山车（东）
    ctx.fillStyle = "#8fa8ff";
    ctx.fillRect(
      mx(LAND.clock.x) - 2.2 * s,
      mz(LAND.clock.z) - 2.2 * s,
      4.4 * s,
      4.4 * s,
    );
    ctx.fillStyle = "#fff4dc";
    ctx.beginPath();
    ctx.arc(mx(LAND.clock.x), mz(LAND.clock.z), 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff5a5f";
    ctx.lineWidth = Math.max(2, 1.8 * s);
    ctx.beginPath();
    ctx.ellipse(
      mx(LAND.coaster.x),
      mz(LAND.coaster.z),
      6.2 * s,
      18.2 * s,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.fillStyle = "#ffd45c";
    ctx.fillRect(
      mx(LAND.coaster.x - 7.65) - 1.7 * s,
      mz(LAND.coaster.z) - 3.3 * s,
      3.4 * s,
      6.6 * s,
    );
    // 热气球停靠点
    ctx.fillStyle = "#ff7a59";
    ctx.strokeStyle = "#fff4dc";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mx(BALLOON_DOCK.x), mz(BALLOON_DOCK.z), 1.9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 建筑（按各自朝向旋转绘制）
    houses.forEach((h) => {
      const d = h.def;
      const done = completedSet.has(d.key);
      ctx.save();
      ctx.translate(mx(d.x), mz(d.z));
      ctx.rotate(-d.rot);
      const w = 8.4 * s,
        hh = 6.0 * s;
      ctx.fillStyle = done ? "#ffc94a" : d.color;
      ctx.strokeStyle = "#fff4dc";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-w / 2, -hh / 2, w, hh);
      ctx.strokeRect(-w / 2, -hh / 2, w, hh);
      // 门口标记（局部 +z）
      ctx.fillStyle = done ? "#2a1d2e" : "#fff4dc";
      ctx.fillRect(-1.0 * s, hh / 2 - 0.2 * s, 2.0 * s, 0.7 * s);
      ctx.fillStyle = done ? "#2a1d2e" : "#fff8e4";
      ctx.font =
        "900 " + Math.round(W * 0.082) + 'px "Arial Black", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(d.id), 0, -0.4 * s);
      ctx.restore();
    });
    // 新手指引：下一栋要去的训练屋外面套一圈会呼吸的光环
    const goal = goalInfo();
    if (goal) {
      const pulse = (performance.now() % 1400) / 1400;
      const gx = mx(goal.house.x),
        gz = mz(goal.house.z),
        gr = 5.4 * s + pulse * 3.4;
      ctx.lineWidth = 3.4;
      ctx.strokeStyle =
        "rgba(27,23,48," + (0.75 * (1 - pulse)).toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(gx, gz, gr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "rgba(255,255,255," + (1 - pulse).toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(gx, gz, gr, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 小猫
    if (pet && petOn) {
      ctx.fillStyle = "#ffb347";
      ctx.strokeStyle = "#1b1730";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(mx(petPos.x), mz(petPos.z), 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 玩家
    if (mode === "explore") {
      ctx.save();
      ctx.translate(mx(px), mz(pz));
      ctx.rotate(-yaw);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#1b1730";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // 指北
    ctx.fillStyle = "#ffe6ad";
    ctx.font = "800 9px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("N", W - 11, 5);
  }

  function resetRideSilently() {
    if (!ride) return;
    clearRideRigs();
    if (playerRig) {
      scene.add(playerRig);
      playerRig.scale.setScalar(1);
      playerRig.visible = false;
    }
    if (ride.type === "balloon" && balloon) {
      balloon.group.position.set(balloon.dx, balloon.baseY, balloon.dz);
      balloon.group.rotation.set(0, 0, 0);
      if (pet) pet.group.scale.setScalar(1);
    } else if (ride.type === "ferris" && ferris) {
      if (ferris.rideGd) ferris.rideGd.mesh.visible = true;
      ferris.rideGd = null;
      ferris.car.visible = false;
    } else if (ride.type === "coaster" && coaster) placeCoasterTrain(0);
    else if (ride.type === "carousel" && carousel) carousel.spin = 0.42;
    ride = null;
    spotInfo = null;
  }

  Town = {
    init,
    onEnterHouse: null,
    onSpot: null,
    onRideStart: null,
    onRideEnd: null,
    onFish: null,
    onLakeCaught: null,
    onFieldCaught: null,
    onSeasonChange: null,
    get mode() {
      return mode;
    },
    get nearest() {
      return nearestInfo;
    },
    get goal() {
      return goalInfo();
    },
    get player() {
      return { x: px, z: pz, yaw, pitch };
    },
    get houses() {
      return houses;
    },
    get layout() {
      return {
        world: WORLD,
        plazaR: PLAZA_R,
        ringR: RING_R,
        outerR: RING2_R,
        spawn: SPAWN,
        walk: WALK_SPEED,
        run: RUN_SPEED,
      };
    },
    get petOn() {
      return petOn;
    },
    get skyMode() {
      return skyMode;
    },
    get viewMode() {
      return viewMode;
    },
    setViewMode,
    setAvatar,
    get ride() {
      return ride
        ? {
            type: ride.type,
            t: ride.t,
            dur: ride.dur,
            companion: ride.companion
              ? { id: ride.companion.id || "", name: ride.companion.name || "" }
              : null,
          }
        : null;
    },
    get nearestSpot() {
      return spotInfo;
    },
    get sit() {
      return sitState
        ? {
            kind: sitState.kind,
            x: sitState.x,
            z: sitState.z,
            yaw: sitState.yaw,
          }
        : null;
    },
    get perch() {
      return perch
        ? { tier: perch.tier, a: perch.a, y: +perch.toY.toFixed(2) }
        : null;
    },
    get spots() {
      return spots.map((s) => ({
        id: s.id,
        name: s.name,
        label: s.label,
        x: s.x,
        z: s.z,
        r: s.r,
      }));
    },
    onCropPicked: null,
    onCropPulled: null,
    startRide,
    endRide,
    interact: tryInteractSpot,
    setVehicle,
    toggleVehicle,
    vehicleState,
    get vehicleStage() {
      return VehicleStage;
    },
    get mounted() {
      return mounted;
    },
    get running() {
      return !!(runKey || runToggle);
    },
    setRun(on) {
      runToggle = !!on;
      return !!(runKey || runToggle);
    },
    setBagVisual,
    bagState() {
      return {
        corn: bagVisual.corn,
        cabbage: bagVisual.cabbage,
        cap: bagVisual.cap,
        model: !!(bagModel && bagModel.visible),
        pulse: +bagPulse.toFixed(2),
      };
    },
    toggleLakeGate,
    sitAt,
    standUp,
    fountainNext,
    setRodSec,
    tryPickCrop,
    refreshSpotLabels,
    lakeState,
    fieldState,
    marketState,
    zoneInfo,
    unblockHouse(id) {
      if (blockedId === id) blockedId = null;
      return blockedId;
    },
    setSkyMode(m) {
      applySky(m);
      return skyMode;
    },
    get season() {
      return season;
    },
    seasons: SEASONS.slice(),
    seasonState,
    setSeason,
    restoreSeason,
    setPet(on) {
      petOn = !!on;
      return petOn;
    },
    skyState,
    showTitle() {
      mode = "title";
      keys = {};
      resetRideSilently();
      if (mounted) dismountSilent();
      cancelPick();
      sitState = null;
      perch = null;
      fishing = false;
      fishProgress = 0;
      fishDip = 0;
      if (fishingG) fishingG.visible = false;
      if (playerRig) playerRig.visible = false;
      if (camera) {
        camera.rotation.set(0, 0, 0);
      }
    },
    startExplore(opts) {
      opts = opts || {};
      mode = "explore";
      keys = {};
      pitch = -0.04;
      resetRideSilently();
      if (mounted) dismountSilent();
      cancelPick();
      sitState = null;
      perch = null;
      fishing = false;
      fishProgress = 0;
      fishDip = 0;
      if (fishingG) fishingG.visible = false;
      if (opts.houseId) {
        const h = houses.find((x) => x.def.id === opts.houseId);
        if (h) {
          px = h.spawn.x;
          pz = h.spawn.z;
          yaw = h.spawnYaw;
          blockedId = opts.houseId;
          triggerCooldown = 0.6;
        }
      } else {
        px = SPAWN.x;
        pz = SPAWN.z;
        yaw = SPAWN.yaw;
        blockedId = null;
      }
      faceYaw = yaw + Math.PI;
      triggerCooldown = Math.max(triggerCooldown, 0.5);
      nearestInfo = null;
      petPos.x = px + Math.sin(yaw) * 1.7 + Math.cos(yaw) * 0.85;
      petPos.z = pz + Math.cos(yaw) * 1.7 - Math.sin(yaw) * 0.85;
      petYaw = yaw;
      if (pet) pet.group.rotation.y = yaw;
      if (camera) {
        camera.rotation.set(pitch, yaw, 0, "YXZ");
        updateCamera(0);
      }
    },
    setSpawn(x, z, y) {
      px = x;
      pz = z;
      if (y !== undefined) yaw = y;
      faceYaw = yaw + Math.PI;
      updateCamera(0);
    },
    blockHouse(id) {
      blockedId = id;
      triggerCooldown = 0.6;
    },
    setCompleted(keysArr) {
      completedSet = new Set(keysArr || []);
      houses.forEach((h) => {
        const done = completedSet.has(h.def.key);
        h.star.visible = done;
        if (h.mat && h.mat.material) {
          h.mat.material.color.set(done ? 0xffd45c : h.def.color);
          h.mat.material.emissive = new THREE.Color(done ? 0x6b4a00 : 0x000000);
          h.mat.material.needsUpdate = true;
        }
      });
    },
    setKey(code, down) {
      keys[code] = down;
    },
    clearKeys() {
      keys = {};
    },
    look(dx, dy) {
      if (ride) return;
      yaw -= dx * 0.0023;
      pitch -= dy * 0.0023;
      clampPitch();
      if (camera) camera.rotation.set(pitch, yaw, 0, "YXZ");
    },
    updateTitle(dt) {
      if (!inited) return;
      tTitle += dt;
      if (goalBeam) goalBeam.visible = false;
      updateAmbient(dt);
      updateCamera(dt);
    },
    update(dt) {
      if (!inited || mode !== "explore") return;
      tTitle += dt;
      tickSeason(dt);
      updateAmbient(dt);
      updateExplore(dt);
      updateGoalBeam(dt);
      updateCamera(dt);
    },
    render() {
      if (inited) renderer.render(scene, camera);
    },
    resize(w, h) {
      if (camera) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      if (VehicleStage) VehicleStage.resize(w, h);
    },
    drawMinimap,
    // 联机用：把场景与地形查询暴露给 js/world.js，用来摆放其他玩家的角色
    get scene3d() {
      return inited ? scene : null;
    },
    groundY(x, z) {
      return groundYAt(x, z);
    },
    get exploreNow() {
      return {
        px,
        pz,
        yaw,
        mode,
        blockedId,
        mounted: !!mounted,
        ride: ride ? ride.type : null,
        moving: !!playerMoving,
      };
    },
    debug: {
      teleport(x, z, y) {
        if (sitState) standUp(true);
        perch = null;
        px = x;
        pz = z;
        if (y !== undefined) yaw = y;
        faceYaw = yaw + Math.PI;
        if (camera) camera.rotation.set(pitch, yaw, 0, "YXZ");
        updateCamera(0);
      },
      lookAt(x, z) {
        yaw = Math.atan2(-(x - px), -(z - pz));
        faceYaw = yaw + Math.PI;
        if (camera) camera.rotation.set(pitch, yaw, 0, "YXZ");
      },
      goToHouse(id) {
        const h = houses.find((x) => x.def.id === id);
        if (!h) return null;
        px = h.trig.x;
        pz = h.trig.z;
        yaw = h.def.rot;
        faceYaw = yaw + Math.PI;
        return { x: h.trig.x, z: h.trig.z };
      },
      clearBlock() {
        blockedId = null;
        triggerCooldown = 0;
      },
      goal() {
        const g = goalInfo();
        return g
          ? {
              key: g.house.key,
              id: g.house.id,
              dist: +g.dist.toFixed(2),
              rel: +g.rel.toFixed(3),
              beam: !!(goalBeam && goalBeam.visible),
              beamKey: goalBeamKey,
              beamPos: goalBeam
                ? [
                    +goalBeam.position.x.toFixed(2),
                    +goalBeam.position.z.toFixed(2),
                  ]
                : null,
              beamColor: goalBeam
                ? "#" + goalBeam.children[0].material.color.getHexString()
                : "",
            }
          : null;
      },
      canStand(x, z, rad) {
        return canStand(x, z, rad);
      },
      groundY(x, z) {
        return groundYAt(x, z);
      },
      perfInfo() {
        let meshes = 0,
          casts = 0;
        if (scene)
          scene.traverse((o) => {
            if (o.isMesh) {
              meshes++;
              if (o.castShadow) casts++;
            }
          });
        return renderer
          ? {
              calls: renderer.info.render.calls,
              triangles: renderer.info.render.triangles,
              geometries: renderer.info.memory.geometries,
              textures: renderer.info.memory.textures,
              meshes,
              casts,
              pixelRatio: renderer.getPixelRatio(),
              shadow: sunLight ? sunLight.shadow.mapSize.x : 0,
            }
          : null;
      },
      landmarks() {
        return landmarks.map((l) => ({
          key: l.key,
          name: l.name,
          x: l.x,
          z: l.z,
        }));
      },
      petState() {
        return {
          on: petOn,
          x: petPos.x,
          z: petPos.z,
          yaw: pet.group ? pet.group.rotation.y : 0,
          visible: !!(pet && pet.group.visible),
          x0: px,
          z0: pz,
        };
      },
      spots() {
        return spots.map((s) => ({
          id: s.id,
          name: s.name,
          label: s.label,
          x: s.x,
          z: s.z,
          r: s.r,
        }));
      },
      spotState() {
        const w = new THREE.Vector3();
        if (playerRig) playerRig.getWorldPosition(w);
        return {
          near: spotInfo ? spotInfo.id : null,
          visible: playerRig ? playerRig.visible : false,
          viewMode,
          moving: playerMoving,
          rig: playerRig
            ? {
                x: +w.x.toFixed(2),
                y: +w.y.toFixed(2),
                z: +w.z.toFixed(2),
                parent:
                  playerRig.parent === scene
                    ? "scene"
                    : playerRig.parent
                      ? "ride"
                      : null,
                scale: +playerRig.scale.x.toFixed(2),
              }
            : null,
        };
      },
      viewState() {
        const w = new THREE.Vector3();
        if (playerRig) playerRig.getWorldPosition(w);
        return {
          viewMode,
          ride: ride ? ride.type : null,
          rideT: ride ? +ride.t.toFixed(2) : 0,
          rigVisible: playerRig ? playerRig.visible : false,
          rigParent:
            playerRig && playerRig.parent
              ? playerRig.parent === scene
                ? "scene"
                : "ride"
              : null,
          rigPos: playerRig
            ? { x: +w.x.toFixed(2), y: +w.y.toFixed(2), z: +w.z.toFixed(2) }
            : null,
          petVisible: !!(pet && pet.group.visible),
          petY: pet ? +pet.group.position.y.toFixed(2) : 0,
          cam: camera
            ? {
                x: +camera.position.x.toFixed(2),
                y: +camera.position.y.toFixed(2),
                z: +camera.position.z.toFixed(2),
                fov: camera.fov,
              }
            : null,
          balloonY: balloon ? +balloon.group.position.y.toFixed(2) : 0,
          balloonX: balloon ? +balloon.group.position.x.toFixed(2) : 0,
          balloonZ: balloon ? +balloon.group.position.z.toFixed(2) : 0,
          companionRigs: rideRigs.length,
          ferrisCarVisible: !!(ferris && ferris.car.visible),
          coasterU: coaster ? +coaster.u.toFixed(3) : 0,
          coasterSpeed:
            ride && ride.type === "coaster" ? +(ride.sp || 0).toFixed(2) : 0,
          carouselSpin: carousel ? +(carousel.spin || 0.42).toFixed(2) : 0,
          carouselRot: carousel ? +carousel.rotor.rotation.y.toFixed(2) : 0,
          rideHorse: ride && ride.horse !== undefined ? ride.horse : null,
          spots: spots.length,
        };
      },
      startRide(type, opts) {
        return startRide(type, opts || {});
      },
      endRide() {
        endRide();
      },
      setViewMode,
      setAvatar,
      lakeState,
      fieldState,
      marketState,
      zoneInfo,
      toggleLakeGate() {
        return toggleLakeGate();
      },
      gateOpen(v) {
        lakeGateOpen = !!v;
        return lakeGateOpen;
      },
      sitAt(id) {
        const s = spots.find((x) => x.id === id);
        return s ? sitAt(s) : false;
      },
      standUp() {
        return standUp();
      },
      fountainNext() {
        return fountainNext();
      },
      tryPickCrop(a, b) {
        return tryPickCrop(a, b);
      },
      pickState() {
        return {
          picking: !!pickAnim,
          t: pickAnim ? +pickAnim.t.toFixed(2) : 0,
          kind: pickAnim ? pickAnim.kind : "",
          sprung: !!(pickAnim && pickAnim.sprung),
          flying: flyCrops.length,
          bag: {
            corn: bagVisual.corn,
            cabbage: bagVisual.cabbage,
            cap: bagVisual.cap,
          },
          model: !!(bagModel && bagModel.visible),
        };
      },
      cancelPick() {
        cancelPick();
        return true;
      },
      setBag(corn, cabbage, cap) {
        return setBagVisual(
          { corn: corn || 0, cabbage: cabbage || 0 },
          cap === undefined ? 5 : cap,
        );
      },
      vehicleState() {
        return vehicleState();
      },
      setVehicle(id, skin) {
        return setVehicle(id || "", skin || "stock");
      },
      toggleVehicle() {
        return toggleVehicle();
      },
      mount() {
        if (!mounted) return toggleVehicle();
        return { ok: true, mounted: true };
      },
      dismount() {
        return dismount();
      },
      setRun(on) {
        runToggle = !!on;
        return !!(runKey || runToggle);
      },
      setRodSec(v) {
        return setRodSec(v);
      },
      setLakeClock(t) {
        lakeClock = Number(t) || 0;
      },
      setFieldClock(t) {
        fieldClock = Number(t) || 0;
      },
      resetZones() {
        lakeClock = 0;
        fieldClock = 0;
        lakeGrace = 0;
        fieldGrace = 0;
        lakeCaughtT = 0;
        fieldCopT = 0;
      },
      activityState() {
        return {
          sitting: sitState ? sitState.kind : null,
          sitX: sitState ? +sitState.x.toFixed(2) : null,
          sitZ: sitState ? +sitState.z.toFixed(2) : null,
          perch: perch ? perch.tier : null,
          perchAnim: perch ? +perch.anim.toFixed(2) : null,
          perchY: perch ? +perch.toY.toFixed(2) : null,
          yNow: perch ? +perch.yNow.toFixed(2) : null,
          fishProgress: +fishProgress.toFixed(2),
          fishSec,
          fishDip: +fishDip.toFixed(2),
          fishing,
          bobberVisible: !!(fishingG && fishingG.visible),
          camGround: +camGround.toFixed(2),
        };
      },
      faceState() {
        let d = faceYaw - (yaw + Math.PI);
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return {
          faceYaw: +faceYaw.toFixed(2),
          camYaw: +yaw.toFixed(2),
          rigRotY: playerRig ? +playerRig.rotation.y.toFixed(2) : null,
          yawPlusPi: +(yaw + Math.PI).toFixed(2),
          aligned: Math.abs(d) < 0.35,
        };
      },
      refreshSpots() {
        refreshSpotLabels();
        return spots.map((s) => ({
          id: s.id,
          label: s.label,
          x: s.x,
          z: s.z,
          r: s.r,
        }));
      },
      anchors2() {
        return {
          dock: BALLOON_DOCK,
          land: LAND,
          sakura: SAKURA,
          rideDur: RIDE_DUR,
        };
      },
      setSeason(name, t) {
        return setSeason(name, { t: typeof t === "number" ? t : undefined });
      },
      seasonState() {
        return seasonState();
      },
      skipSeasonClock(t) {
        seasonT = Math.max(0, Number(t) || 0) % SEASON_LEN;
        return seasonState();
      },
      seasonInfo() {
        const ss = seasonState();
        const fi = !!(
          leafMats &&
          Object.keys(leafMats).every(
            (k) =>
              leafMats[k].map ===
              TH.getTex(FOLIAGE_TEX[season][k] || "leaves", 2, 2),
          )
        );
        return {
          state: ss,
          foliage: seasonFoliage.length,
          lushVisible: seasonFoliage.filter((f) => f.lush && f.lush.visible)
            .length,
          leafTexOk: fi,
          grassTexOk: !!(
            grassMat &&
            grassMat.map === TH.getTex(GRASS_TEX[season] || "grass", 196, 196)
          ),
          iceVisible: !!(lakeIce && lakeIce.visible),
          ducksVisible: ducks.filter((d) => d.m.visible).length,
          ringsVisible: lakeRings.filter((r) => r.visible).length,
          petalColor:
            petals[0] && petals[0].material
              ? "#" + petals[0].material.color.getHexString()
              : "",
          sakuraColor:
            sakuraPetals[0] && sakuraPetals[0].material
              ? "#" + sakuraPetals[0].material.color.getHexString()
              : "",
          sky: {
            bg:
              scene && scene.background
                ? "#" + scene.background.getHexString()
                : "",
            fog: scene && scene.fog ? "#" + scene.fog.color.getHexString() : "",
            sunI: sunLight ? +sunLight.intensity.toFixed(2) : 0,
            sunC: sunLight ? "#" + sunLight.color.getHexString() : "",
          },
        };
      },
      anchors() {
        return {
          lake: {
            cx: LAKE.cx,
            cz: LAKE.cz,
            rx: LAKE.rx,
            rz: LAKE.rz,
            cos: LAKE.cos,
            sin: LAKE.sin,
            half: LAKE.half,
          },
          rest: PET_REST,
          sakura: SAKURA,
        };
      },
      getState() {
        return {
          px,
          pz,
          yaw,
          pitch,
          mode,
          blockedId,
          camY: camera ? camera.position.y : null,
          colliders: colliders.length,
          rotColliders: rotColliders.length,
          ellColliders: ellColliders.length,
          landmarks: landmarks.length,
          petOn,
          petX: petPos.x,
          petZ: petPos.z,
          skyMode,
        };
      },
    },
  };
  TH.Town = Town;
})();
