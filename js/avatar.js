'use strict';
// 3D 小偷 / 警察角色与“入档舞台”
(function () {
  const TH = window.TH;

  function M(hex, opts) { return new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: 0.82, metalness: 0.02 }, opts || {})); }
  function mesh(geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const SPH = (r, ws, hs, ps, pl, ts, tl) => new THREE.SphereGeometry(r, ws || 10, hs || 8,
    ps || 0, pl === undefined ? Math.PI * 2 : pl, ts || 0, tl === undefined ? Math.PI : tl);
  const CYL = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 12);

  // 收腰的方盒：正面保持平整（衣服贴花不会悬空），腰身和肩部微微收窄
  function TBOX(w, h, d, waist) {
    const geo = new THREE.BoxGeometry(w, h, d, 1, 6, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const yn = pos.getY(i) / (h / 2);
      const k = 1 - waist * (yn < 0 ? Math.pow(-yn, 1.5) : 0.35 * yn * yn);
      pos.setX(i, pos.getX(i) * k);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  function starGeo(outer, inner, depth) {
    const shape = new THREE.Shape();
    const n = 10;
    for (let i = 0; i < n; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }

  // ============ 小偷（玩家形象） ============
  // 支持 27 种服装版型（style）与任意发型/发色组合
  TH.buildThief = function (cfgIn, opts) {
    opts = opts || {};
    const cfg = TH.resolveAvatar(cfgIn);
    const skin = cfg.skin.color;
    const outfit = cfg.outfit;
    const style = outfit.style || 'basic';
    const main = outfit.color, accent = outfit.accent || '#ffd45c';
    const darkCloth = outfit.dark || TH.shade(main, -0.38);
    const pantsCol = outfit.pants || '#31344f';
    const shoeCol = outfit.shoe || '#262033';
    const girl = cfg.gender === 'girl';
    const narrow = girl ? 0.92 : 1.0;
    const neon = style === 'neon';

    const mSkin = M(skin), mSkinDark = M(TH.shade(skin, -0.14));
    const mOutfit = M(main), mAccent = M(accent), mDark = M(darkCloth);
    const mLight = M(TH.shade(main, 0.28));
    const mPants = M(pantsCol), mShoe = M(shoeCol), mSole = M(TH.shade(shoeCol, -0.35));
    const mWhite = M('#fff7e8'), mEye = M('#1d1830'), mIris = M('#4a3f96');
    const mGold = M('#ffd45c', { metalness: 0.35, roughness: 0.45 });
    const mRed = M('#e0473f');
    const mGlove = (style === 'ninja' || style === 'knight' || style === 'robot') ? mDark : mSkin;
    const mTrim = neon ? new THREE.MeshStandardMaterial({ color: 0x3ff5ff, emissive: 0x3ff5ff, emissiveIntensity: 1.05, roughness: 0.4, metalness: 0.1 }) : mAccent;

    const g = new THREE.Group();

    // 腿和鞋（圆润的裤腿 + 软胶质感的运动鞋）
    const legL = new THREE.Group(), legR = new THREE.Group();
    legL.position.set(-0.155 * narrow, 0.68, 0);
    legR.position.set(0.155 * narrow, 0.68, 0);
    [legL, legR].forEach((leg) => {
      const hip = mesh(SPH(0.128, 12, 9), mPants, 0, -0.03, 0); hip.scale.set(1.0, 0.9, 1.08); leg.add(hip);
      const thigh = mesh(CYL(0.122, 0.108, 0.3, 12), mPants, 0, -0.2, 0); thigh.scale.z = 1.08; leg.add(thigh);
      const shin = mesh(CYL(0.108, 0.098, 0.22, 12), mPants, 0, -0.42, 0); shin.scale.z = 1.08; leg.add(shin);
      const cuffMatL = neon ? mTrim : (['sailor', 'tennis', 'stripe', 'cardigan', 'bomber', 'santa'].indexOf(style) >= 0 ? mAccent : mPants);
      const cuff = mesh(CYL(0.106, 0.112, 0.065, 12), cuffMatL, 0, -0.525, 0); cuff.scale.z = 1.08; leg.add(cuff);
      const shoe = mesh(SPH(0.132, 14, 10), mShoe, 0, -0.6, 0.05); shoe.scale.set(0.98, 0.7, 1.5); leg.add(shoe);
      const heel = mesh(SPH(0.11, 12, 8), mShoe, 0, -0.6, -0.06); heel.scale.set(1.0, 0.9, 0.9); leg.add(heel);
      const sole = mesh(SPH(0.134, 14, 8), mSole, 0, -0.672, 0.05); sole.scale.set(1.0, 0.26, 1.52); leg.add(sole);
      const toe = mesh(SPH(0.086, 10, 7), style === 'ninja' ? mDark : mWhite, 0, -0.598, 0.2); toe.scale.set(0.98, 0.62, 0.72); leg.add(toe);
      const lace = mesh(SPH(0.07, 9, 6), mWhite, 0, -0.548, 0.09); lace.scale.set(0.95, 0.28, 0.62); leg.add(lace);
      if (neon) { const ring = mesh(new THREE.TorusGeometry(0.118, 0.026, 6, 16), mTrim, 0, -0.638, 0.05); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 1.48, 1); leg.add(ring); }
    });
    g.add(legL, legR);

    // 身体（收腰的躯干 + 圆润的胯部）
    const upper = new THREE.Group();
    g.add(upper);
    const skirtLike = ['trench', 'wizard', 'pirate', 'magician', 'pharaoh', 'witch', 'snow', 'angel', 'devil', 'butterfly', 'dragon', 'sunflower', 'samurai', 'detective', 'kimono', 'mermaid', 'valkyrie', 'frost', 'legend', 'kungfu'].indexOf(style) >= 0;
    const hipsMat = skirtLike ? mOutfit : mPants;
    upper.add(mesh(TBOX(0.54 * narrow, 0.2, 0.32, 0.08), hipsMat, 0, 0.73, 0));
    const hipsCap = mesh(SPH(0.27, 14, 10), hipsMat, 0, 0.79, 0); hipsCap.scale.set(narrow * 1.02, 0.42, 0.62); upper.add(hipsCap);
    const torsoMat = style === 'overalls' ? mAccent : mOutfit;
    const torso = mesh(TBOX(0.58 * narrow, 0.58, 0.34, 0.14), torsoMat, 0, 1.08, 0);
    upper.add(torso);
    const P = (geo, mat, x, y, z) => { const m = mesh(geo, mat, x, y, z); upper.add(m); return m; };

    if (style === 'basic') {
      P(BOX(0.6 * narrow, 0.1, 0.36), mDark, 0, 0.84, 0);
      P(BOX(0.09, 0.52, 0.03), mAccent, 0, 1.1, 0.177);
      P(BOX(0.2, 0.13, 0.04), mDark, 0.15 * narrow, 1.18, 0.165);
      P(BOX(0.12, 0.05, 0.045), mAccent, 0.15 * narrow, 1.2, 0.18);
      [-1, 1].forEach((s) => {
        const c = P(BOX(0.16, 0.085, 0.08), mLight, s * 0.13 * narrow, 1.385, 0.12); c.rotation.z = -s * 0.35;
      });
      P(BOX(0.6 * narrow, 0.08, 0.36), mDark, 0, 0.9, 0);
      P(BOX(0.13, 0.1, 0.05), mGold, 0, 0.9, 0.182);
      const strap = mesh(BOX(0.085, 0.72, 0.375), mDark, 0, 1.1, 0); strap.rotation.z = -0.62; upper.add(strap);
      P(BOX(0.4, 0.42, 0.2), mDark, 0, 1.02, -0.26);
      P(BOX(0.42, 0.12, 0.22), mGold, 0, 1.18, -0.26);
    } else if (style === 'hoodie') {
      const hood = mesh(SPH(0.22, 10, 8), mDark, 0, 1.37, -0.15); hood.scale.set(1.3, 0.72, 0.92); upper.add(hood);
      P(BOX(0.6 * narrow, 0.1, 0.36), mDark, 0, 0.84, 0);
      P(BOX(0.34 * narrow, 0.17, 0.05), mDark, 0, 0.96, 0.17);
      P(BOX(0.36 * narrow, 0.05, 0.06), mDark, 0, 1.04, 0.172);
      P(BOX(0.035, 0.2, 0.035), mAccent, -0.075, 1.24, 0.178);
      P(BOX(0.035, 0.2, 0.035), mAccent, 0.075, 1.24, 0.178);
      P(BOX(0.15, 0.15, 0.035), mLight, 0, 1.18, 0.175);
      P(BOX(0.08, 0.08, 0.04), mAccent, 0, 1.18, 0.182);
    } else if (style === 'overalls') {
      P(BOX(0.36 * narrow, 0.38, 0.06), mOutfit, 0, 1.15, 0.17);
      P(BOX(0.62 * narrow, 0.12, 0.37), mOutfit, 0, 0.96, 0);
      [-1, 1].forEach((s) => {
        const st = P(BOX(0.075, 0.36, 0.055), mOutfit, s * 0.18 * narrow, 1.32, 0.16); st.rotation.x = -0.14;
        P(BOX(0.055, 0.055, 0.035), mGold, s * 0.13 * narrow, 1.3, 0.203);
      });
      P(BOX(0.17, 0.13, 0.035), mDark, 0, 1.09, 0.202);
      P(BOX(0.3, 0.04, 0.03), mAccent, 0, 1.25, 0.202);
    } else if (style === 'varsity') {
      P(BOX(0.6 * narrow, 0.11, 0.36), mAccent, 0, 0.84, 0);
      P(BOX(0.6 * narrow, 0.05, 0.365), mWhite, 0, 0.9, 0);
      [-1, 1].forEach((s) => {
        const c = P(BOX(0.16, 0.09, 0.09), mAccent, s * 0.14 * narrow, 1.385, 0.14); c.rotation.z = -s * 0.32;
        const cw = P(BOX(0.15, 0.035, 0.095), mWhite, s * 0.14 * narrow, 1.385, 0.142); cw.rotation.z = -s * 0.32;
      });
      P(BOX(0.2, 0.2, 0.035), mAccent, -0.15 * narrow, 1.18, 0.174);
      P(BOX(0.1, 0.13, 0.045), mWhite, -0.15 * narrow, 1.18, 0.18);
      [1.3, 1.2, 1.1, 1.0, 0.9].forEach((y) => P(BOX(0.04, 0.04, 0.03), mWhite, 0, y, 0.176));
    } else if (style === 'sailor') {
      P(BOX(0.52 * narrow, 0.07, 0.32), mAccent, 0, 1.365, 0.02);
      P(BOX(0.46 * narrow, 0.25, 0.05), mAccent, 0, 1.25, -0.185);
      [-1, 1].forEach((s) => {
        const c = P(BOX(0.22, 0.075, 0.07), mAccent, s * 0.14 * narrow, 1.335, 0.155); c.rotation.z = s * 0.42;
        const line = P(BOX(0.2, 0.02, 0.02), mWhite, s * 0.145 * narrow, 1.34, 0.195); line.rotation.z = s * 0.42;
      });
      P(BOX(0.11, 0.09, 0.06), mRed, 0, 1.3, 0.182);
      const tie = P(BOX(0.1, 0.17, 0.045), mRed, 0.03, 1.21, 0.19); tie.rotation.z = 0.16;
      P(BOX(0.6 * narrow, 0.075, 0.36), mAccent, 0, 0.85, 0);
      P(BOX(0.6 * narrow, 0.025, 0.365), mWhite, 0, 0.895, 0);
    } else if (style === 'star') {
      upper.add(mesh(starGeo(0.16, 0.07, 0.05), mAccent, 0, 1.18, 0.19));
      P(BOX(0.3 * narrow, 0.05, 0.03), mAccent, 0, 1.02, 0.177);
      P(BOX(0.2, 0.2, 0.03), mLight, -0.17 * narrow, 1.2, 0.17).rotation.z = 0.6;
      const cape = P(BOX(0.56, 0.66, 0.07), mDark, 0, 1.0, -0.24); cape.rotation.x = 0.1;
      P(BOX(0.58, 0.09, 0.08), mAccent, 0, 0.69, -0.275);
      P(BOX(0.6 * narrow, 0.09, 0.36), mAccent, 0, 0.84, 0);
      const s1 = mesh(starGeo(0.085, 0.038, 0.04), mAccent, -0.31 * narrow, 1.37, 0); s1.rotation.y = -0.2; upper.add(s1);
      const s2 = mesh(starGeo(0.085, 0.038, 0.04), mAccent, 0.31 * narrow, 1.37, 0); s2.rotation.y = 0.2; upper.add(s2);
      P(BOX(0.07, 0.07, 0.03), mWhite, 0.19 * narrow, 1.3, 0.176);
      P(BOX(0.05, 0.05, 0.03), mWhite, -0.2 * narrow, 1.07, 0.176);
    } else if (style === 'wizard') {
      P(BOX(0.64 * narrow, 0.5, 0.4), mOutfit, 0, 0.62, 0);
      P(BOX(0.66 * narrow, 0.07, 0.42), mAccent, 0, 0.39, 0);
      P(BOX(0.08, 0.5, 0.03), mDark, 0, 0.62, 0.2);
      [-1, 1].forEach((s) => {
        P(BOX(0.055, 0.42, 0.03), mAccent, s * 0.12 * narrow, 1.17, 0.176);
        P(BOX(0.06, 0.06, 0.03), mAccent, s * 0.2 * narrow, 0.56, 0.203);
      });
      P(BOX(0.6 * narrow, 0.09, 0.36), mDark, 0, 0.9, 0);
      upper.add(mesh(starGeo(0.09, 0.04, 0.05), mAccent, 0, 0.9, 0.19));
      P(BOX(0.06, 0.06, 0.03), mAccent, 0, 0.69, 0.203);
    } else if (style === 'bunny') {
      const hood = mesh(SPH(0.22, 10, 8), mLight, 0, 1.37, -0.15); hood.scale.set(1.3, 0.72, 0.92); upper.add(hood);
      P(BOX(0.32 * narrow, 0.4, 0.05), mAccent, 0, 1.06, 0.17);
      P(BOX(0.6 * narrow, 0.1, 0.36), mAccent, 0, 0.84, 0);
      P(BOX(0.3 * narrow, 0.15, 0.05), mLight, 0, 0.95, 0.175);
      P(BOX(0.035, 0.16, 0.035), mAccent, -0.07, 1.24, 0.178);
      P(BOX(0.035, 0.16, 0.035), mAccent, 0.07, 1.24, 0.178);
      P(SPH(0.16, 9, 7), mAccent, 0, 0.86, -0.25);
      P(BOX(0.06, 0.06, 0.03), mWhite, 0.17 * narrow, 1.22, 0.176);
    } else if (style === 'ninja') {
      P(BOX(0.6 * narrow, 0.1, 0.36), mAccent, 0, 0.9, 0);
      P(BOX(0.14, 0.13, 0.05), mDark, 0, 0.9, 0.182);
      P(BOX(0.08, 0.1, 0.05), mAccent, -0.2 * narrow, 0.88, 0.17);
      const tail1 = P(BOX(0.07, 0.34, 0.045), mAccent, -0.24 * narrow, 0.7, 0.16); tail1.rotation.z = 0.18;
      const tail2 = P(BOX(0.07, 0.28, 0.045), mAccent, -0.16 * narrow, 0.73, 0.165); tail2.rotation.z = -0.12;
      const strap = P(BOX(0.07, 0.72, 0.355), mAccent, 0, 1.12, 0); strap.rotation.z = -0.6;
      P(BOX(0.14, 0.12, 0.04), mDark, 0.15 * narrow, 1.2, 0.17);
      P(BOX(0.3 * narrow, 0.07, 0.35), mDark, 0, 0.83, 0);
    } else if (style === 'trench') {
      P(BOX(0.64 * narrow, 0.52, 0.4), mOutfit, 0, 0.62, 0);
      P(BOX(0.08, 0.52, 0.035), mDark, 0.05, 0.62, 0.2);
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.17, 0.36, 0.05), mDark, s * 0.13 * narrow, 1.22, 0.172); lap.rotation.z = s * 0.28;
        P(BOX(0.06, 0.06, 0.035), mGold, s * 0.1 * narrow, 1.06, 0.182);
        P(BOX(0.06, 0.06, 0.035), mGold, s * 0.1 * narrow, 0.94, 0.182);
      });
      P(BOX(0.6 * narrow, 0.09, 0.37), mDark, 0, 0.86, 0);
      P(BOX(0.13, 0.1, 0.05), mGold, 0, 0.86, 0.188);
      P(BOX(0.46 * narrow, 0.1, 0.3), mLight, 0, 1.385, -0.02);
      P(BOX(0.1, 0.16, 0.04), mDark, 0.17 * narrow, 1.02, 0.176);
    } else if (style === 'neon') {
      [-1, 1].forEach((s) => {
        P(BOX(0.055, 0.44, 0.03), mTrim, s * 0.15 * narrow, 1.1, 0.176);
        P(BOX(0.06, 0.16, 0.03), mTrim, s * 0.24 * narrow, 1.24, 0.165);
      });
      P(BOX(0.6 * narrow, 0.065, 0.37), mTrim, 0, 0.9, 0);
      P(BOX(0.1, 0.06, 0.05), mDark, 0, 0.9, 0.186);
      P(BOX(0.3 * narrow, 0.045, 0.03), mTrim, 0, 1.33, 0.172);
      P(BOX(0.2, 0.12, 0.04), mDark, 0, 1.18, 0.17);
      P(BOX(0.12, 0.05, 0.045), mTrim, 0, 1.18, 0.186);
      P(BOX(0.5 * narrow, 0.12, 0.18), mDark, 0, 0.8, 0.14);
      P(BOX(0.5 * narrow, 0.045, 0.19), mTrim, 0, 0.86, 0.142);
    } else if (style === 'royal') {
      const tailL = P(BOX(0.24 * narrow, 0.42, 0.06), mOutfit, -0.16 * narrow, 0.6, -0.16); tailL.rotation.x = -0.18;
      const tailR = P(BOX(0.24 * narrow, 0.42, 0.06), mOutfit, 0.16 * narrow, 0.6, -0.16); tailR.rotation.x = -0.18;
      [-1, 1].forEach((s) => {
        P(BOX(0.2, 0.075, 0.27), mAccent, s * 0.35 * narrow, 1.365, 0);
        P(BOX(0.22, 0.06, 0.29), mAccent, s * 0.36 * narrow, 1.42, 0);
        P(BOX(0.05, 0.14, 0.05), mAccent, s * 0.37 * narrow, 1.33, 0.1);
        P(BOX(0.06, 0.06, 0.035), mGold, s * 0.1 * narrow, 1.1, 0.18);
        P(BOX(0.06, 0.06, 0.035), mGold, s * 0.1 * narrow, 0.97, 0.18);
        const lap = P(BOX(0.15, 0.3, 0.05), mDark, s * 0.12 * narrow, 1.24, 0.172); lap.rotation.z = s * 0.3;
      });
      P(BOX(0.6 * narrow, 0.075, 0.36), mAccent, 0, 0.86, 0);
      P(BOX(0.6 * narrow, 0.06, 0.37), mDark, 0, 0.8, 0);
      const cape = P(BOX(0.66, 0.98, 0.08), mRed, 0, 0.96, -0.27); cape.rotation.x = 0.08;
      P(BOX(0.68, 0.09, 0.09), mAccent, 0, 0.49, -0.31);
      P(BOX(0.66, 0.05, 0.09), mAccent, 0, 1.43, -0.245);
    } else if (style === 'sweater') {
      // 针织毛衣：红色罗纹下摆 + 菱形花纹
      P(BOX(0.6 * narrow, 0.11, 0.36), mAccent, 0, 0.84, 0);
      P(BOX(0.5 * narrow, 0.09, 0.3), mAccent, 0, 1.385, 0.01);
      P(BOX(0.36 * narrow, 0.07, 0.06), mDark, 0, 1.33, 0.17);
      [-1, 1].forEach((s) => {
        const d1 = P(BOX(0.13, 0.13, 0.035), mAccent, s * 0.16 * narrow, 1.16, 0.176); d1.rotation.z = Math.PI / 4;
        const d2 = P(BOX(0.075, 0.075, 0.04), mDark, s * 0.16 * narrow, 1.16, 0.18); d2.rotation.z = Math.PI / 4;
      });
      const mid = P(BOX(0.15, 0.15, 0.035), mAccent, 0, 1.0, 0.176); mid.rotation.z = Math.PI / 4;
      P(BOX(0.09, 0.09, 0.04), mDark, 0, 1.0, 0.18).rotation.z = Math.PI / 4;
      P(BOX(0.6 * narrow, 0.045, 0.365), mDark, 0, 0.9, 0);
    } else if (style === 'plaid') {
      // 红蓝格子衬衫
      [-0.17, 0.05, 0.24].forEach((x) => P(BOX(0.055, 0.58, 0.36), mAccent, x * narrow, 1.08, 0));
      [0.95, 1.14, 1.3].forEach((y) => P(BOX(0.6 * narrow, 0.05, 0.36), mAccent, 0, y, 0));
      P(BOX(0.16, 0.14, 0.04), mDark, 0.15 * narrow, 1.2, 0.18);
      P(BOX(0.12, 0.04, 0.045), mDark, 0.15 * narrow, 1.235, 0.185);
      [1.26, 1.14, 1.02, 0.9].forEach((y) => P(BOX(0.045, 0.045, 0.035), mWhite, 0, y, 0.178));
      [-1, 1].forEach((s) => {
        const c = P(BOX(0.17, 0.085, 0.08), mDark, s * 0.13 * narrow, 1.385, 0.12); c.rotation.z = -s * 0.35;
      });
      P(BOX(0.6 * narrow, 0.09, 0.365), mDark, 0, 0.84, 0);
    } else if (style === 'denim') {
      // 牛仔夹克：胸袋、门襟、金扣
      [-1, 1].forEach((s) => {
        const c = P(BOX(0.2, 0.085, 0.08), mDark, s * 0.14 * narrow, 1.385, 0.12); c.rotation.z = -s * 0.32;
        P(BOX(0.17, 0.15, 0.04), mLight, s * 0.16 * narrow, 1.19, 0.178);
        P(BOX(0.19, 0.045, 0.045), mDark, s * 0.16 * narrow, 1.275, 0.18);
        P(BOX(0.05, 0.05, 0.035), mGold, s * 0.16 * narrow, 1.19, 0.2);
      });
      P(BOX(0.055, 0.56, 0.035), mDark, 0, 1.08, 0.176);
      [1.28, 1.16, 1.04, 0.92].forEach((y) => P(BOX(0.055, 0.055, 0.04), mGold, 0.055, y, 0.18));
      P(BOX(0.4 * narrow, 0.025, 0.03), mAccent, 0, 1.32, 0.176);
      P(BOX(0.6 * narrow, 0.1, 0.365), mDark, 0, 0.85, 0);
      P(BOX(0.12, 0.08, 0.045), mGold, 0, 0.85, 0.19);
    } else if (style === 'raincoat') {
      // 晴天小雨衣：蓝色滚边、口袋、纽扣、背后兜帽
      const hood = mesh(SPH(0.23, 10, 8), mOutfit, 0, 1.37, -0.17); hood.scale.set(1.3, 0.78, 0.95); upper.add(hood);
      P(BOX(0.6 * narrow, 0.09, 0.365), mAccent, 0, 0.9, 0);
      P(BOX(0.13, 0.1, 0.05), mGold, 0, 0.9, 0.19);
      P(BOX(0.34 * narrow, 0.08, 0.05), mDark, 0, 1.37, 0.15);
      P(BOX(0.06, 0.46, 0.035), mDark, 0, 1.1, 0.176);
      [1.28, 1.16, 1.04, 0.92].forEach((y) => P(BOX(0.06, 0.06, 0.04), mWhite, 0.065, y, 0.18));
      [-1, 1].forEach((s) => P(BOX(0.16, 0.14, 0.045), mAccent, s * 0.19 * narrow, 0.99, 0.178));
      P(BOX(0.64 * narrow, 0.44, 0.4), mOutfit, 0, 0.62, 0);
      P(BOX(0.66 * narrow, 0.08, 0.42), mAccent, 0, 0.42, 0);
    } else if (style === 'sport') {
      // 元气运动服：白色条纹、拉链、号码 7
      P(BOX(0.6 * narrow, 0.09, 0.36), mDark, 0, 0.84, 0);
      P(BOX(0.6 * narrow, 0.035, 0.365), mAccent, 0, 0.895, 0);
      P(BOX(0.045, 0.56, 0.035), mAccent, 0, 1.08, 0.176);
      P(BOX(0.5 * narrow, 0.07, 0.06), mAccent, 0, 1.375, 0.15);
      P(BOX(0.14, 0.04, 0.035), mWhite, -0.15 * narrow, 1.25, 0.18);
      const n7 = P(BOX(0.045, 0.17, 0.035), mWhite, -0.1 * narrow, 1.17, 0.18); n7.rotation.z = -0.32;
      P(BOX(0.1, 0.1, 0.04), mAccent, 0.15 * narrow, 1.22, 0.18);
      P(BOX(0.05, 0.05, 0.045), mOutfit, 0.15 * narrow, 1.22, 0.185);
      [-1, 1].forEach((s) => { const c = P(BOX(0.16, 0.085, 0.08), mAccent, s * 0.13 * narrow, 1.385, 0.12); c.rotation.z = -s * 0.35; });
    } else if (style === 'artist') {
      // 小画家围裙：白罩衫 + 彩色颜料斑点
      P(BOX(0.62 * narrow, 0.5, 0.4), mOutfit, 0, 0.61, 0);
      P(BOX(0.34 * narrow, 0.3, 0.05), mLight, 0, 1.14, 0.17);
      P(BOX(0.34 * narrow, 0.03, 0.055), mWhite, 0, 1.29, 0.172);
      [-1, 1].forEach((s) => {
        const st = P(BOX(0.07, 0.34, 0.05), mDark, s * 0.16 * narrow, 1.32, 0.155); st.rotation.x = -0.12;
        P(BOX(0.06, 0.06, 0.04), mDark, s * 0.16 * narrow, 1.17, 0.196);
      });
      [[-0.17, 0.97, 0.186, mAccent], [0.13, 1.07, 0.186, mGold], [0.2, 0.93, 0.18, mAccent], [-0.05, 0.9, 0.188, mGold], [0.06, 1.22, 0.188, mAccent]].forEach((p) => {
        const blob = P(SPH(0.06, 7, 5), p[3], p[0] * narrow, p[1], p[2]);
        blob.scale.set(1, 1, 0.4);
      });
      P(BOX(0.62 * narrow, 0.06, 0.38), mWhite, 0, 0.36, 0);
    } else if (style === 'cowboy') {
      // 西部牛仔马甲：白衬衫前襟、红领巾、金星警徽、流苏
      P(BOX(0.5 * narrow, 0.5, 0.05), mOutfit, 0, 1.08, 0.17);
      P(BOX(0.14 * narrow, 0.5, 0.055), mWhite, 0, 1.08, 0.172);
      [1.27, 1.15, 1.03, 0.91].forEach((y) => P(BOX(0.045, 0.045, 0.035), mDark, 0, y, 0.208));
      P(BOX(0.3 * narrow, 0.1, 0.08), mAccent, 0, 1.36, 0.15);
      const band = P(BOX(0.2, 0.16, 0.07), mAccent, 0, 1.28, 0.18); band.rotation.z = Math.PI / 4;
      P(BOX(0.08, 0.08, 0.05), mAccent, 0, 1.28, 0.2);
      upper.add(mesh(starGeo(0.075, 0.034, 0.04), mGold, -0.16 * narrow, 1.2, 0.2));
      P(BOX(0.62 * narrow, 0.12, 0.37), mDark, 0, 0.86, 0);
      P(BOX(0.18, 0.16, 0.05), mGold, 0, 0.86, 0.19);
      P(BOX(0.09, 0.08, 0.055), mDark, 0, 0.86, 0.195);
      [-1, 1].forEach((s) => P(BOX(0.06, 0.2, 0.04), mAccent, s * 0.2 * narrow, 0.74, 0.17));
    } else if (style === 'dino') {
      // 恐龙连体睡衣：黄肚皮、背刺、尾巴
      const belly = P(SPH(0.2, 10, 8), mAccent, 0, 1.04, 0.12); belly.scale.set(1.0, 1.25, 0.42);
      [1.24, 1.1, 0.96, 0.82].forEach((y) => P(BOX(0.3 - (1.3 - y) * 0.25, 0.03, 0.03), mDark, 0, y, 0.19));
      [1.3, 1.14, 0.98, 0.82, 0.68].forEach((y, i) => {
        const sp = P(new THREE.ConeGeometry(0.085, 0.22, 4), mAccent, 0, y, -0.21 - (i === 4 ? 0.04 : 0));
        sp.rotation.x = -1.1;
      });
      const tail = mesh(SPH(0.17, 9, 7), mOutfit, 0, 0.72, -0.34); tail.scale.set(0.7, 0.7, 1.7); tail.rotation.x = 0.5; upper.add(tail);
      const tailTip = mesh(SPH(0.11, 8, 6), mAccent, 0, 0.62, -0.58); tailTip.scale.set(0.7, 0.7, 1.2); upper.add(tailTip);
      P(BOX(0.6 * narrow, 0.1, 0.36), mAccent, 0, 0.84, 0);
      P(BOX(0.2, 0.12, 0.05), mAccent, 0, 1.36, 0.15);
    } else if (style === 'astro') {
      // 星际太空服：胸前控制盒、橙条、生命维持背包
      P(BOX(0.3, 0.24, 0.07), mDark, 0, 1.14, 0.18);
      P(BOX(0.34, 0.07, 0.08), mAccent, 0, 1.23, 0.185);
      P(BOX(0.07, 0.07, 0.05), M('#ff5a5f'), -0.09, 1.13, 0.215);
      P(BOX(0.07, 0.07, 0.05), M('#5fe6ff'), 0, 1.13, 0.215);
      P(BOX(0.07, 0.07, 0.05), M('#8ff0a8'), 0.09, 1.13, 0.215);
      P(BOX(0.18, 0.045, 0.04), mGold, 0, 1.065, 0.215);
      P(BOX(0.6 * narrow, 0.11, 0.36), mAccent, 0, 0.86, 0);
      P(BOX(0.14, 0.11, 0.05), mDark, 0, 0.86, 0.19);
      [-1, 1].forEach((s) => P(BOX(0.14, 0.07, 0.3), mAccent, s * 0.31 * narrow, 1.38, 0));
      P(BOX(0.42 * narrow, 0.46, 0.2), mOutfit, 0, 1.1, -0.28);
      P(BOX(0.34, 0.14, 0.06), mDark, 0, 1.18, -0.4);
      P(BOX(0.07, 0.07, 0.05), M('#5fe6ff'), -0.09, 1.18, -0.42);
      P(BOX(0.07, 0.07, 0.05), M('#ff5a5f'), 0.09, 1.18, -0.42);
      P(BOX(0.3, 0.05, 0.05), mAccent, 0, 1.02, -0.4);
      P(CYL(0.25, 0.28, 0.09, 12), mAccent, 0, 1.4, 0.0);
    } else if (style === 'chef') {
      // 甜品小厨神：双排扣、粉领巾、白围裙 + 爱心
      [-1, 1].forEach((s) => {
        [1.26, 1.14, 1.02].forEach((y) => P(BOX(0.06, 0.06, 0.04), mDark, s * 0.12 * narrow, y, 0.182));
        const c = P(BOX(0.16, 0.08, 0.08), mOutfit, s * 0.13 * narrow, 1.385, 0.12); c.rotation.z = -s * 0.35;
      });
      P(BOX(0.3 * narrow, 0.1, 0.08), mAccent, 0, 1.37, 0.145);
      const scarf = P(BOX(0.16, 0.16, 0.06), mAccent, 0, 1.3, 0.18); scarf.rotation.z = Math.PI / 4;
      P(BOX(0.44 * narrow, 0.5, 0.045), mWhite, 0, 0.94, 0.183);
      P(BOX(0.5 * narrow, 0.6, 0.4), mOutfit, 0, 0.55, 0);
      P(BOX(0.46 * narrow, 0.5, 0.05), mWhite, 0, 0.56, 0.19);
      const heartL = P(SPH(0.07, 7, 6), mAccent, -0.045, 1.06, 0.212); heartL.scale.set(1, 1, 0.45);
      const heartR = P(SPH(0.07, 7, 6), mAccent, 0.045, 1.06, 0.212); heartR.scale.set(1, 1, 0.45);
      const heartB = P(SPH(0.075, 7, 6), mAccent, 0, 1.0, 0.212); heartB.scale.set(1, 1, 0.45);
      [-1, 1].forEach((s) => { const st = P(BOX(0.06, 0.36, 0.045), mWhite, s * 0.15 * narrow, 1.28, 0.155); st.rotation.x = -0.1; });
      P(BOX(0.6 * narrow, 0.08, 0.36), mAccent, 0, 0.3, 0);
    } else if (style === 'pirate') {
      // 海盗船长：长外套、白衬衫、金扣、斜挎金绶带
      P(BOX(0.66 * narrow, 0.56, 0.41), mOutfit, 0, 0.6, 0);
      P(BOX(0.68 * narrow, 0.07, 0.43), mDark, 0, 0.35, 0);
      P(BOX(0.3 * narrow, 0.34, 0.06), mWhite, 0, 1.2, 0.162);
      const sashV = P(BOX(0.1, 0.78, 0.04), mAccent, 0, 1.08, 0.2); sashV.rotation.z = -0.62;
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.18, 0.34, 0.055), mDark, s * 0.15 * narrow, 1.24, 0.172); lap.rotation.z = s * 0.3;
        [1.24, 1.12, 1.0, 0.88].forEach((y) => P(BOX(0.055, 0.055, 0.04), mGold, s * 0.13 * narrow, y, 0.185));
        P(BOX(0.2, 0.14, 0.045), mDark, s * 0.21 * narrow, 0.72, 0.2);
      });
      P(BOX(0.62 * narrow, 0.12, 0.37), mDark, 0, 0.86, 0);
      P(BOX(0.18, 0.15, 0.055), mGold, 0, 0.86, 0.19);
      P(BOX(0.12, 0.3, 0.05), mAccent, 0.06 * narrow, 0.7, 0.2);
    } else if (style === 'magician') {
      // 奇幻魔术师：燕尾服、粉领结、星星斗篷
      const tailL = P(BOX(0.22 * narrow, 0.46, 0.06), mOutfit, -0.15 * narrow, 0.58, -0.17); tailL.rotation.x = -0.2;
      const tailR = P(BOX(0.22 * narrow, 0.46, 0.06), mOutfit, 0.15 * narrow, 0.58, -0.17); tailR.rotation.x = -0.2;
      P(BOX(0.2 * narrow, 0.34, 0.05), mWhite, 0, 1.19, 0.165);
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.16, 0.36, 0.05), mDark, s * 0.13 * narrow, 1.22, 0.172); lap.rotation.z = s * 0.26;
        P(BOX(0.05, 0.05, 0.035), mGold, s * 0.09 * narrow, 1.04, 0.182);
        P(BOX(0.05, 0.05, 0.035), mGold, s * 0.09 * narrow, 0.92, 0.182);
        const bw = P(BOX(0.14, 0.09, 0.06), mAccent, s * 0.085, 1.36, 0.19); bw.rotation.z = s * 0.25;
      });
      P(BOX(0.06, 0.07, 0.07), mAccent, 0, 1.36, 0.195);
      [1.28, 1.16, 1.04, 0.92].forEach((y) => P(BOX(0.045, 0.045, 0.035), mDark, 0, y, 0.195));
      const cape = P(BOX(0.64 * narrow, 0.9, 0.07), mDark, 0, 0.95, -0.265); cape.rotation.x = 0.09;
      P(BOX(0.66 * narrow, 0.09, 0.08), mAccent, 0, 0.5, -0.3);
      P(BOX(0.64 * narrow, 0.07, 0.08), mAccent, 0, 1.39, -0.24);
      [[0.16, 1.1, 0.065], [-0.14, 0.86, 0.06], [0.06, 0.68, 0.07], [-0.2, 1.2, 0.055], [0.22, 0.92, 0.055]].forEach((p, i) => {
        const st = P(starGeo(p[2], p[2] * 0.45, 0.03), mAccent, p[0] * narrow, p[1], -0.33 - (1.0 - p[1]) * 0.09);
        st.rotation.y = Math.PI;
      });
      P(BOX(0.6 * narrow, 0.1, 0.365), mAccent, 0, 0.84, 0);
      const gb = P(BOX(0.12, 0.12, 0.04), mGold, 0, 1.28, 0.198); gb.rotation.z = Math.PI / 4;
    } else if (style === 'knight') {
      // 星光骑士：银色胸甲、金星徽、金边肩甲、蓝披风
      const mCape = M('#3f6fd0');
      P(BOX(0.6 * narrow, 0.44, 0.38), mOutfit, 0, 1.1, 0.012);
      P(BOX(0.62 * narrow, 0.09, 0.39), mAccent, 0, 0.9, 0.012);
      P(BOX(0.5 * narrow, 0.07, 0.385), mAccent, 0, 1.29, 0.012);
      P(BOX(0.07, 0.34, 0.035), mDark, 0, 1.1, 0.2);
      upper.add(mesh(starGeo(0.11, 0.05, 0.045), mGold, 0, 1.14, 0.21));
      [-1, 1].forEach((s) => {
        const pa = P(SPH(0.2, 10, 8), mOutfit, s * 0.38 * narrow, 1.38, 0); pa.scale.set(1.1, 0.72, 1.15);
        P(BOX(0.26, 0.06, 0.3), mAccent, s * 0.39 * narrow, 1.3, 0);
        P(BOX(0.14, 0.1, 0.035), mDark, s * 0.2 * narrow, 1.0, 0.19);
        P(SPH(0.045, 6, 5), mRed, s * 0.2 * narrow, 1.02, 0.2);
      });
      const cape = P(BOX(0.68 * narrow, 1.0, 0.07), mCape, 0, 0.94, -0.27); cape.rotation.x = 0.08;
      P(BOX(0.7 * narrow, 0.1, 0.08), mGold, 0, 0.47, -0.305);
      P(BOX(0.68 * narrow, 0.08, 0.08), mGold, 0, 1.4, -0.245);
      P(BOX(0.56 * narrow, 0.2, 0.35), mDark, 0, 0.74, 0);
      P(BOX(0.18, 0.22, 0.04), mOutfit, 0, 0.72, 0.185);
      P(BOX(0.2, 0.06, 0.045), mAccent, 0, 0.82, 0.188);
    } else if (style === 'idol') {
      // 舞台偶像：亮片短外套、香槟金滚边、星星
      P(BOX(0.2 * narrow, 0.4, 0.05), mWhite, 0, 1.14, 0.172);
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.16, 0.34, 0.05), mAccent, s * 0.13 * narrow, 1.22, 0.176); lap.rotation.z = s * 0.28;
        P(BOX(0.16, 0.16, 0.035), mLight, s * 0.19 * narrow, 1.0, 0.178).rotation.z = Math.PI / 4;
        P(BOX(0.07, 0.07, 0.04), mWhite, s * 0.19 * narrow, 1.0, 0.184).rotation.z = Math.PI / 4;
      });
      P(BOX(0.62 * narrow, 0.045, 0.37), mAccent, 0, 0.9, 0);
      P(BOX(0.62 * narrow, 0.045, 0.37), mAccent, 0, 0.79, 0);
      upper.add(mesh(starGeo(0.09, 0.04, 0.04), mAccent, 0, 1.24, 0.2));
      [1.08, 0.96].forEach((y, i) => P(BOX(0.05, 0.05, 0.035), mAccent, (i - 0.5) * 0.09, y, 0.2));
      P(BOX(0.56 * narrow, 0.16, 0.05), mOutfit, 0, 0.72, 0.176);
      P(BOX(0.58 * narrow, 0.045, 0.055), mAccent, 0, 0.64, 0.178);
    } else if (style === 'pharaoh') {
      // 黄金法老：蓝金宽项圈、圣甲虫胸饰、宝石腰带、金蓝短裙
      P(BOX(0.66 * narrow, 0.14, 0.4), mAccent, 0, 1.34, 0.012);
      [-1, 1].forEach((s) => {
        const nb = P(BOX(0.2, 0.12, 0.07), mAccent, s * 0.19 * narrow, 1.32, 0.15); nb.rotation.z = -s * 0.25;
        const nb2 = P(BOX(0.12, 0.12, 0.05), mAccent, s * 0.22 * narrow, 1.28, 0.185); nb2.rotation.z = -s * 0.3;
      });
      [0.24, 0.12, 0.0, -0.12, -0.24].forEach((x, i) => P(BOX(0.05, 0.13, 0.045), i % 2 ? mAccent : mDark, x * narrow, 1.34, 0.215));
      P(BOX(0.18, 0.24, 0.045), mOutfit, 0, 1.12, 0.18);
      upper.add(mesh(starGeo(0.08, 0.035, 0.04), mAccent, 0, 1.12, 0.21));
      P(BOX(0.035, 0.36, 0.035), mDark, 0, 1.04, 0.192);
      P(BOX(0.62 * narrow, 0.15, 0.37), mAccent, 0, 0.86, 0);
      [0.17, 0, -0.17].forEach((x, i) => P(BOX(0.09, 0.09, 0.05), i === 1 ? mAccent : mDark, x, 0.86, 0.19));
      P(SPH(0.055, 7, 5), M('#5fe6ff', { emissive: 0x2fb8e8, emissiveIntensity: 0.8 }), 0, 0.86, 0.21);
      P(BOX(0.62 * narrow, 0.4, 0.39), mOutfit, 0, 0.58, 0);
      P(BOX(0.3, 0.32, 0.035), mWhite, 0, 0.58, 0.2);
      [-0.22, 0.22].forEach((x) => P(BOX(0.07, 0.4, 0.04), mAccent, x * narrow, 0.58, 0.205));
      P(BOX(0.64 * narrow, 0.07, 0.41), mAccent, 0, 0.38, 0);
    } else if (style === 'stripe') {
      // 海魂条纹衫：蓝白横条纹
      [0.95, 1.11, 1.27].forEach((y) => P(BOX(0.6 * narrow, 0.085, 0.36), mAccent, 0, y, 0));
      P(BOX(0.48 * narrow, 0.07, 0.31), mAccent, 0, 1.385, 0.01);
      P(BOX(0.2 * narrow, 0.075, 0.07), mWhite, 0, 1.33, 0.15);
      P(BOX(0.6 * narrow, 0.09, 0.365), mAccent, 0, 0.84, 0);
      upper.add(mesh(starGeo(0.075, 0.034, 0.035), mAccent, 0.16 * narrow, 1.2, 0.19));
    } else if (style === 'cardigan') {
      // 学院开衫：白衬衫 + 红领带 + 开衫门襟与纽扣
      P(BOX(0.2 * narrow, 0.5, 0.05), mWhite, 0, 1.1, 0.165);
      [-1, 1].forEach((s) => {
        P(BOX(0.24 * narrow, 0.54, 0.06), mOutfit, s * 0.18 * narrow, 1.08, 0.16);
        P(BOX(0.2, 0.08, 0.09), mOutfit, s * 0.13 * narrow, 1.385, 0.11).rotation.z = -s * 0.32;
        P(BOX(0.18 * narrow, 0.06, 0.055), mDark, s * 0.17 * narrow, 0.86, 0.17);
      });
      const tie = P(BOX(0.09, 0.3, 0.045), mAccent, 0, 1.16, 0.198); tie.rotation.z = 0.05;
      P(BOX(0.11, 0.09, 0.05), mAccent, 0, 1.32, 0.198);
      [1.24, 1.1, 0.96].forEach((y) => P(BOX(0.06, 0.06, 0.04), mGold, 0.045, y, 0.2));
      P(BOX(0.6 * narrow, 0.1, 0.365), mDark, 0, 0.83, 0);
    } else if (style === 'turtle') {
      // 高领毛衣：粗罗纹高领 + 竖向麻花纹理
      P(CYL(0.2, 0.215, 0.16, 14), mOutfit, 0, 1.31, 0.0);
      P(CYL(0.205, 0.205, 0.045, 14), mAccent, 0, 1.375, 0.0);
      P(CYL(0.225, 0.23, 0.05, 14), mAccent, 0, 1.23, 0.0);
      [-0.17, -0.06, 0.06, 0.17].forEach((x) => P(BOX(0.045, 0.46, 0.03), mDark, x * narrow, 1.08, 0.176));
      [1.0, 1.16].forEach((y) => P(BOX(0.46 * narrow, 0.035, 0.03), mAccent, 0, y, 0.178));
      P(BOX(0.6 * narrow, 0.11, 0.365), mAccent, 0, 0.83, 0);
    } else if (style === 'tennis') {
      // 网球 Polo：翻领、门襟纽扣、胸前网球徽章
      [-1, 1].forEach((s) => {
        const c = P(BOX(0.2, 0.085, 0.08), mAccent, s * 0.135 * narrow, 1.375, 0.13); c.rotation.z = -s * 0.38;
        P(BOX(0.05, 0.34, 0.03), mAccent, s * 0.285 * narrow, 1.08, 0.08);
      });
      P(BOX(0.07, 0.2, 0.035), mAccent, 0, 1.27, 0.176);
      [1.32, 1.25, 1.18].forEach((y) => P(BOX(0.04, 0.04, 0.035), mAccent, 0, y, 0.182));
      const ball = P(SPH(0.085, 12, 9), mLight, 0.16 * narrow, 1.16, 0.175); ball.scale.z = 0.35;
      P(BOX(0.03, 0.14, 0.03), mAccent, 0.16 * narrow, 1.16, 0.198).rotation.z = 0.6;
      P(BOX(0.6 * narrow, 0.085, 0.365), mAccent, 0, 0.84, 0);
    } else if (style === 'bomber') {
      // 飞行员夹克：橙色罗纹领口/下摆、拉链、臂章
      P(BOX(0.52 * narrow, 0.1, 0.34), mAccent, 0, 1.375, 0.01);
      P(BOX(0.6 * narrow, 0.13, 0.37), mAccent, 0, 0.83, 0);
      P(BOX(0.045, 0.5, 0.035), mDark, 0, 1.06, 0.177);
      P(BOX(0.09, 0.06, 0.04), mGold, 0, 1.28, 0.18);
      P(BOX(0.17, 0.15, 0.045), mDark, 0.16 * narrow, 1.14, 0.178);
      upper.add(mesh(starGeo(0.06, 0.027, 0.03), mAccent, 0.16 * narrow, 1.14, 0.205));
    } else if (style === 'explorer') {
      // 探险家马甲：多口袋 + 指南针 + 绿领巾
      P(BOX(0.5 * narrow, 0.5, 0.06), mOutfit, 0, 1.1, 0.155);
      P(BOX(0.34 * narrow, 0.16, 0.065), mOutfit, 0, 0.98, 0.16);
      [-1, 1].forEach((s) => {
        P(BOX(0.15, 0.15, 0.05), mDark, s * 0.16 * narrow, 1.12, 0.192);
        P(BOX(0.16, 0.045, 0.055), mDark, s * 0.16 * narrow, 1.2, 0.192);
        P(BOX(0.06, 0.06, 0.04), mGold, s * 0.16 * narrow, 1.12, 0.222);
      });
      P(BOX(0.52 * narrow, 0.1, 0.37), mDark, 0, 0.84, 0);
      P(BOX(0.2, 0.11, 0.07), mAccent, 0, 1.36, 0.14);
      P(CYL(0.075, 0.075, 0.04, 12), mGold, -0.16 * narrow, 1.0, 0.2).rotation.x = Math.PI / 2;
      P(CYL(0.05, 0.05, 0.045, 12), mWhite, -0.16 * narrow, 1.0, 0.204).rotation.x = Math.PI / 2;
    } else if (style === 'barista') {
      // 咖啡师围裙：围裙肩带 + 口袋 + 毛巾 + 咖啡杯
      P(BOX(0.42 * narrow, 0.62, 0.055), mOutfit, 0, 0.9, 0.168);
      P(BOX(0.42 * narrow, 0.44, 0.4), mOutfit, 0, 0.62, 0);
      [-1, 1].forEach((s) => { const st = P(BOX(0.06, 0.34, 0.05), mOutfit, s * 0.15 * narrow, 1.3, 0.155); st.rotation.x = -0.12; });
      P(BOX(0.24, 0.15, 0.045), mDark, 0, 0.88, 0.2);
      P(BOX(0.06, 0.2, 0.045), mAccent, 0.19 * narrow, 0.98, 0.19);
      P(CYL(0.055, 0.045, 0.07, 10), mAccent, 0, 1.12, 0.2);
      P(BOX(0.025, 0.06, 0.04), mDark, 0.055, 1.12, 0.202);
      P(BOX(0.6 * narrow, 0.07, 0.36), mAccent, 0, 1.385, 0.01);
    } else if (style === 'rock') {
      // 摇滚皮夹克：斜拉链、铆钉翻领、白T恤、闪电胸针
      P(BOX(0.24 * narrow, 0.5, 0.05), mWhite, 0, 1.1, 0.166);
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.2, 0.26, 0.06), mDark, s * 0.17 * narrow, 1.24, 0.17); lap.rotation.z = s * 0.28;
        [1.3, 1.2, 1.1].forEach((y) => P(SPH(0.03, 6, 5), mGold, s * 0.22 * narrow, y, 0.19));
        P(BOX(0.13, 0.05, 0.04), mDark, s * 0.2 * narrow, 0.9, 0.178);
      });
      const zip = P(BOX(0.035, 0.44, 0.035), mGold, -0.06, 1.08, 0.188); zip.rotation.z = 0.28;
      const bolt = P(BOX(0.07, 0.16, 0.04), mAccent, 0.15 * narrow, 1.16, 0.2); bolt.rotation.z = -0.5;
      P(BOX(0.55, 0.09, 0.37), mDark, 0, 0.84, 0);
      P(BOX(0.13, 0.09, 0.05), mGold, 0, 0.84, 0.19);
    } else if (style === 'penguin') {
      // 企鹅绅士：黑礼服 + 白肚皮 + 黄领结
      const belly = P(SPH(0.21, 12, 10), mWhite, 0, 1.06, 0.12); belly.scale.set(narrow * 0.98, 1.3, 0.42);
      P(BOX(0.24 * narrow, 0.34, 0.05), mWhite, 0, 1.18, 0.168);
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.15, 0.3, 0.05), mDark, s * 0.16 * narrow, 1.25, 0.174); lap.rotation.z = s * 0.26;
        const bw = P(BOX(0.13, 0.085, 0.06), mAccent, s * 0.085, 1.355, 0.2); bw.rotation.z = s * 0.25;
      });
      P(BOX(0.07, 0.08, 0.07), mAccent, 0, 1.355, 0.205);
      [1.2, 1.08, 0.96].forEach((y) => P(SPH(0.032, 6, 5), mGold, 0, y, 0.2));
      P(BOX(0.6 * narrow, 0.1, 0.365), mDark, 0, 0.84, 0);
    } else if (style === 'panda') {
      // 熊猫团团：白肚皮 + 黑肩袖 + 小扣子
      const belly = P(SPH(0.22, 12, 10), mWhite, 0, 1.05, 0.11); belly.scale.set(narrow * 1.02, 1.32, 0.42);
      [-1, 1].forEach((s) => {
        const sh = P(SPH(0.16, 10, 8), mAccent, s * 0.25 * narrow, 1.33, 0); sh.scale.set(0.9, 0.75, 1.15);
        P(BOX(0.14, 0.16, 0.04), mAccent, s * 0.2 * narrow, 0.86, 0.17);
      });
      P(BOX(0.2, 0.045, 0.03), mAccent, 0, 1.1, 0.2);
      [1.26, 1.14, 1.02].forEach((y) => P(SPH(0.035, 6, 5), mDark, 0, y, 0.205));
      P(BOX(0.6 * narrow, 0.1, 0.365), mDark, 0, 0.83, 0);
    } else if (style === 'frog') {
      // 青蛙雨衣：奶黄肚皮 + 大口袋
      const belly = P(SPH(0.21, 12, 10), mAccent, 0, 1.08, 0.12); belly.scale.set(narrow * 0.95, 1.2, 0.42);
      P(BOX(0.6 * narrow, 0.1, 0.365), mDark, 0, 1.385, 0.01);
      P(BOX(0.045, 0.44, 0.035), mDark, 0, 1.06, 0.182);
      [1.26, 1.12, 0.98].forEach((y) => P(SPH(0.04, 6, 5), mWhite, 0, y, 0.205));
      P(BOX(0.66 * narrow, 0.46, 0.41), mOutfit, 0, 0.6, 0);
      P(BOX(0.62 * narrow, 0.1, 0.37), mDark, 0, 0.36, 0);
      [-1, 1].forEach((s) => P(BOX(0.16, 0.13, 0.045), mAccent, s * 0.2 * narrow, 0.6, 0.2));
    } else if (style === 'santa') {
      // 圣诞精灵：白绒边大衣 + 金铃铛腰带
      [-1, 1].forEach((s) => P(BOX(0.14, 0.5, 0.06), mAccent, s * 0.12 * narrow, 0.86, 0.178));
      P(BOX(0.66 * narrow, 0.44, 0.4), mOutfit, 0, 0.59, 0);
      P(BOX(0.64 * narrow, 0.1, 0.42), mAccent, 0, 0.37, 0);
      [1.2, 1.06, 0.92].forEach((y) => P(SPH(0.04, 6, 5), mGold, 0, y, 0.195));
      P(BOX(0.62 * narrow, 0.13, 0.37), mAccent, 0, 0.85, 0);
      P(BOX(0.62 * narrow, 0.12, 0.375), mDark, 0, 0.76, 0);
      P(BOX(0.16, 0.13, 0.06), mGold, 0, 0.76, 0.195);
    } else if (style === 'lion') {
      // 小狮子：浅色肚皮 + 毛绒尾巴
      const belly = P(SPH(0.2, 12, 10), mAccent, 0, 1.05, 0.13); belly.scale.set(narrow * 0.9, 1.2, 0.38);
      P(BOX(0.6 * narrow, 0.09, 0.365), mAccent, 0, 0.84, 0);
      P(BOX(0.4 * narrow, 0.06, 0.36), mDark, 0, 1.385, 0.01);
      const tail = mesh(SPH(0.07, 10, 8), mOutfit, 0, 0.72, -0.3); tail.scale.set(0.8, 1.8, 1.3); tail.rotation.x = 0.7; upper.add(tail);
      upper.add(mesh(SPH(0.085, 8, 6), mAccent, 0, 0.82, -0.44));
    } else if (style === 'witch') {
      // 小魔女：短裙 + 橙色腰带 + 星星扣
      P(BOX(0.68 * narrow, 0.36, 0.44), mOutfit, 0, 0.52, 0);
      P(BOX(0.7 * narrow, 0.07, 0.46), mAccent, 0, 0.35, 0);
      [0.62, 0.52].forEach((y) => P(BOX(0.64 * narrow, 0.035, 0.42), mAccent, 0, y, 0));
      P(BOX(0.6 * narrow, 0.11, 0.37), mDark, 0, 0.86, 0);
      P(BOX(0.15, 0.12, 0.055), mGold, 0, 0.86, 0.19);
      upper.add(mesh(starGeo(0.075, 0.034, 0.04), mAccent, 0, 1.2, 0.2));
      [-1, 1].forEach((s) => P(BOX(0.17, 0.3, 0.05), mAccent, s * 0.12 * narrow, 1.24, 0.17).rotation.z = s * 0.22);
    } else if (style === 'detective') {
      // 小侦探：风衣披肩 + 腰带 + 放大镜
      P(BOX(0.7 * narrow, 0.22, 0.44), mDark, 0, 1.3, 0);
      P(BOX(0.3 * narrow, 0.3, 0.05), mWhite, 0, 1.2, 0.172);
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.17, 0.32, 0.05), mDark, s * 0.13 * narrow, 1.22, 0.178); lap.rotation.z = s * 0.28;
        [1.08, 0.96].forEach((y) => P(BOX(0.055, 0.055, 0.04), mGold, s * 0.1 * narrow, y, 0.188));
      });
      P(BOX(0.62 * narrow, 0.1, 0.37), mDark, 0, 0.85, 0);
      P(BOX(0.14, 0.11, 0.055), mGold, 0, 0.85, 0.19);
      P(BOX(0.05, 0.22, 0.05), mDark, -0.24 * narrow, 0.68, 0.2).rotation.z = 0.3;
      P(new THREE.TorusGeometry(0.085, 0.025, 6, 16), mGold, -0.28 * narrow, 0.54, 0.215);
      P(CYL(0.07, 0.07, 0.025, 12), M('#bfe8ff', { roughness: 0.2 }), -0.28 * narrow, 0.54, 0.215).rotation.x = Math.PI / 2;
      P(BOX(0.66 * narrow, 0.44, 0.4), mOutfit, 0, 0.59, 0);
    } else if (style === 'samurai') {
      // 浪人武士：羽织 + 红带 + 甲片
      [-1, 1].forEach((s) => {
        P(BOX(0.22, 0.34, 0.06), mDark, s * 0.15 * narrow, 1.22, 0.17).rotation.z = s * 0.12;
        P(BOX(0.24, 0.16, 0.3), mAccent, s * 0.31 * narrow, 1.28, 0);
        P(BOX(0.25, 0.055, 0.31), mDark, s * 0.31 * narrow, 1.19, 0);
        P(BOX(0.24, 0.055, 0.31), mAccent, s * 0.31 * narrow, 1.11, 0);
      });
      P(BOX(0.16, 0.34, 0.05), mWhite, 0, 1.2, 0.168);
      P(BOX(0.62 * narrow, 0.13, 0.38), mAccent, 0, 0.85, 0);
      P(BOX(0.16, 0.13, 0.055), mGold, 0, 0.85, 0.2);
      P(BOX(0.34 * narrow, 0.05, 0.04), mAccent, 0, 0.72, 0.185);
      P(BOX(0.68 * narrow, 0.42, 0.43), mOutfit, 0, 0.55, 0);
    } else if (style === 'sunflower') {
      // 花仙子：叶片胸饰 + 花瓣裙摆
      const skirt = P(SPH(0.36, 14, 10), mOutfit, 0, 0.56, 0); skirt.scale.set(narrow * 1.02, 0.62, 0.62);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const petal = P(SPH(0.13, 8, 6), i % 2 ? mAccent : mLight, Math.cos(a) * 0.3 * narrow, 0.37, Math.sin(a) * 0.19);
        petal.scale.set(1, 0.45, 0.7); petal.rotation.y = -a;
      }
      [-1, 1].forEach((s) => P(BOX(0.2, 0.075, 0.05), mAccent, s * 0.13 * narrow, 1.3, 0.168).rotation.z = s * 0.4);
      P(BOX(0.09, 0.09, 0.05), mGold, 0, 1.3, 0.185);
      P(BOX(0.6 * narrow, 0.09, 0.365), mAccent, 0, 0.9, 0);
      [1.14, 1.0].forEach((y, i) => P(BOX(0.12, 0.05, 0.035), mDark, (i ? -0.12 : 0.12) * narrow, y, 0.18).rotation.z = i ? 0.5 : -0.5);
    } else if (style === 'devil') {
      // 小恶魔：红领结 + 燕尾 + 蝙蝠翅膀 + 箭头尾巴
      P(BOX(0.24 * narrow, 0.34, 0.05), mWhite, 0, 1.2, 0.168);
      [-1, 1].forEach((s) => {
        P(BOX(0.16, 0.32, 0.05), mDark, s * 0.135 * narrow, 1.22, 0.176).rotation.z = s * 0.26;
        const bw = P(BOX(0.13, 0.085, 0.06), mAccent, s * 0.085, 1.35, 0.19); bw.rotation.z = s * 0.25;
        const tl = P(BOX(0.22 * narrow, 0.44, 0.06), mOutfit, s * 0.15 * narrow, 0.56, -0.17); tl.rotation.x = -0.2;
      });
      P(BOX(0.07, 0.08, 0.07), mAccent, 0, 1.35, 0.198);
      [1.16, 1.04, 0.92].forEach((y) => P(BOX(0.045, 0.045, 0.035), mAccent, 0, y, 0.195));
      P(BOX(0.6 * narrow, 0.1, 0.365), mAccent, 0, 0.84, 0);
      const wingMat = new THREE.MeshStandardMaterial({ color: '#5a2f66', roughness: 0.7, side: THREE.DoubleSide });
      [-1, 1].forEach((s) => {
        const w1 = P(SPH(0.24, 10, 8), wingMat, s * 0.36 * narrow, 1.24, -0.24); w1.scale.set(0.8, 1.1, 0.12); w1.rotation.z = s * 0.55;
        const w2 = P(SPH(0.17, 10, 8), wingMat, s * 0.27 * narrow, 0.96, -0.24); w2.scale.set(0.8, 1.0, 0.12); w2.rotation.z = s * -0.4;
      });
      const devTail = mesh(BOX(0.06, 0.42, 0.05), mAccent, 0, 0.62, -0.38); devTail.rotation.x = 0.7; upper.add(devTail);
      const devTip = mesh(new THREE.ConeGeometry(0.085, 0.16, 4), mAccent, 0, 0.43, -0.55); devTip.rotation.x = 2.4; upper.add(devTip);
    } else if (style === 'angel') {
      // 小天使：白色礼服 + 金色腰封 + 洁白翅膀
      const skirt = P(SPH(0.34, 14, 10), mOutfit, 0, 0.54, 0); skirt.scale.set(narrow * 1.02, 0.72, 0.62);
      P(BOX(0.68 * narrow, 0.08, 0.44), mAccent, 0, 0.37, 0);
      P(BOX(0.6 * narrow, 0.1, 0.37), mAccent, 0, 0.86, 0);
      P(SPH(0.07, 8, 6), mGold, 0, 0.86, 0.195);
      P(BOX(0.06, 0.34, 0.035), mAccent, 0, 1.14, 0.176);
      P(BOX(0.2, 0.05, 0.035), mAccent, 0, 1.24, 0.176);
      [-1, 1].forEach((s) => P(BOX(0.16, 0.08, 0.08), mOutfit, s * 0.13 * narrow, 1.385, 0.12).rotation.z = -s * 0.35);
      const featherMat = new THREE.MeshStandardMaterial({ color: '#fffdf6', roughness: 0.85, side: THREE.DoubleSide });
      [-1, 1].forEach((s) => {
        const w1 = P(SPH(0.27, 12, 10), featherMat, s * 0.36 * narrow, 1.3, -0.25); w1.scale.set(0.72, 1.3, 0.12); w1.rotation.z = s * 0.5;
        const w2 = P(SPH(0.2, 10, 8), featherMat, s * 0.3 * narrow, 0.96, -0.25); w2.scale.set(0.72, 1.15, 0.12); w2.rotation.z = s * -0.3;
        const w3 = P(SPH(0.14, 8, 6), mAccent, s * 0.43 * narrow, 1.5, -0.25); w3.scale.set(0.8, 0.8, 0.12);
      });
    } else if (style === 'snow') {
      // 冰雪精灵：白色毛绒披肩 + 雪花纹 + 冰蓝长裙
      const skirt = P(SPH(0.36, 14, 10), mOutfit, 0, 0.56, 0); skirt.scale.set(narrow * 1.04, 0.72, 0.64);
      P(BOX(0.72 * narrow, 0.09, 0.46), mAccent, 0, 0.36, 0);
      P(BOX(0.6 * narrow, 0.035, 0.365), mAccent, 0, 0.62, 0);
      [-1, 1].forEach((s) => {
        const fur = P(SPH(0.16, 12, 9), mWhite, s * 0.2 * narrow, 1.35, 0.02); fur.scale.set(1.25, 0.62, 1.15);
      });
      P(SPH(0.18, 12, 9), mWhite, 0, 1.37, 0.03).scale.set(1.5, 0.55, 1.0);
      P(BOX(0.6 * narrow, 0.09, 0.365), mAccent, 0, 0.87, 0);
      P(BOX(0.08, 0.08, 0.045), mGold, 0, 0.87, 0.19);
      P(BOX(0.035, 0.16, 0.035), mAccent, 0.0, 1.1, 0.18);
      P(BOX(0.16, 0.035, 0.035), mAccent, 0, 1.1, 0.182);
      [0.22, -0.22].forEach((a) => P(BOX(0.035, 0.16, 0.035), mAccent, 0, 1.1, 0.18).rotation.z = a);
    } else if (style === 'butterfly') {
      // 蝴蝶仙子：纱裙 + 金腰封 + 彩色大翅膀
      const skirt = P(SPH(0.35, 14, 10), mOutfit, 0, 0.55, 0); skirt.scale.set(narrow * 1.02, 0.68, 0.62);
      P(BOX(0.68 * narrow, 0.09, 0.44), mAccent, 0, 0.37, 0);
      P(BOX(0.6 * narrow, 0.09, 0.37), mAccent, 0, 0.86, 0);
      upper.add(mesh(starGeo(0.07, 0.03, 0.04), mAccent, 0, 1.18, 0.2));
      [-1, 1].forEach((s) => P(BOX(0.17, 0.3, 0.05), mLight, s * 0.13 * narrow, 1.24, 0.17).rotation.z = s * 0.3);
      const wingMat = new THREE.MeshStandardMaterial({ color: '#ff9ee6', roughness: 0.5, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
      const wingMat2 = new THREE.MeshStandardMaterial({ color: '#8fe3ff', roughness: 0.5, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
      [-1, 1].forEach((s) => {
        const w1 = P(SPH(0.28, 12, 10), s < 0 ? wingMat : wingMat2, s * 0.36 * narrow, 1.24, -0.24); w1.scale.set(0.85, 1.25, 0.14); w1.rotation.z = s * 0.45;
        const w2 = P(SPH(0.2, 12, 10), s < 0 ? wingMat2 : wingMat, s * 0.28 * narrow, 0.94, -0.24); w2.scale.set(0.85, 1.05, 0.14); w2.rotation.z = s * -0.35;
        P(SPH(0.06, 7, 5), mAccent, s * 0.5 * narrow, 1.46, -0.24);
      });
    } else if (style === 'dragon') {
      // 幼龙骑士：龙鳞胸甲 + 金边 + 龙尾 + 龙翼
      P(BOX(0.62 * narrow, 0.46, 0.385), mOutfit, 0, 1.1, 0.01);
      P(BOX(0.64 * narrow, 0.09, 0.4), mAccent, 0, 0.9, 0.01);
      P(BOX(0.52 * narrow, 0.06, 0.39), mAccent, 0, 1.3, 0.01);
      upper.add(mesh(starGeo(0.1, 0.045, 0.045), mAccent, 0, 1.14, 0.21));
      [[-0.18, 1.2, 0.4], [0.18, 1.2, -0.4], [-0.2, 1.04, -0.4], [0.2, 1.04, 0.4]].forEach((p) => {
        P(BOX(0.12, 0.05, 0.03), mGold, p[0] * narrow, p[1], 0.2).rotation.z = p[2];
      });
      [-1, 1].forEach((s) => {
        const pa = P(SPH(0.17, 10, 8), mOutfit, s * 0.36 * narrow, 1.36, 0); pa.scale.set(1.05, 0.72, 1.12);
        const sp = P(new THREE.ConeGeometry(0.055, 0.16, 5), mAccent, s * 0.38 * narrow, 1.47, 0); sp.rotation.z = -s * 0.35;
      });
      const tail = mesh(SPH(0.12, 10, 8), mOutfit, 0, 0.68, -0.32); tail.scale.set(0.8, 0.8, 2.1); tail.rotation.x = 0.55; upper.add(tail);
      const tailTip = mesh(new THREE.ConeGeometry(0.1, 0.24, 6), mAccent, 0, 0.56, -0.62); tailTip.rotation.x = -1.9; upper.add(tailTip);
      const dWing = new THREE.MeshStandardMaterial({ color: '#2f7a76', roughness: 0.7, side: THREE.DoubleSide });
      [-1, 1].forEach((s) => {
        const w1 = P(SPH(0.26, 10, 8), dWing, s * 0.34 * narrow, 1.28, -0.26); w1.scale.set(0.85, 1.2, 0.12); w1.rotation.z = s * 0.5;
        const w2 = P(SPH(0.18, 10, 8), dWing, s * 0.28 * narrow, 0.98, -0.26); w2.scale.set(0.8, 1.0, 0.12); w2.rotation.z = s * -0.35;
      });
      P(BOX(0.56 * narrow, 0.18, 0.35), mDark, 0, 0.74, 0);
    } else if (style === 'robot') {
      // 未来机器人：胸口能量面板 + 装甲线 + 金属肩甲
      P(BOX(0.34, 0.24, 0.07), mDark, 0, 1.16, 0.18);
      P(BOX(0.38, 0.055, 0.08), mAccent, 0, 1.25, 0.185);
      [-0.1, 0, 0.1].forEach((x, i) => P(BOX(0.065, 0.065, 0.05), [M('#ff5a5f'), M('#5fe6ff'), M('#8ff0a8')][i], x, 1.14, 0.215));
      P(BOX(0.2, 0.04, 0.04), mGold, 0, 1.07, 0.215);
      P(BOX(0.6 * narrow, 0.11, 0.37), mAccent, 0, 0.86, 0);
      [-1, 1].forEach((s) => {
        P(BOX(0.045, 0.4, 0.36), mDark, s * 0.2 * narrow, 1.1, 0);
        const pa = P(SPH(0.19, 12, 9), mOutfit, s * 0.37 * narrow, 1.38, 0); pa.scale.set(1.05, 0.75, 1.15);
        P(BOX(0.24, 0.06, 0.3), mAccent, s * 0.38 * narrow, 1.3, 0);
        P(SPH(0.05, 7, 5), mGold, s * 0.38 * narrow, 1.45, 0);
      });
      P(BOX(0.4 * narrow, 0.44, 0.2), mOutfit, 0, 1.1, -0.28);
      P(BOX(0.3, 0.1, 0.06), mDark, 0, 1.2, -0.39);
      P(BOX(0.08, 0.08, 0.05), M('#5fe6ff'), 0, 1.2, -0.42);
      P(BOX(0.58 * narrow, 0.16, 0.35), mDark, 0, 0.73, 0);
    } else if (style === 'kimono') {
      // 浴衣：交叠衣领 + 宽腰带 + 背后蝴蝶结 + 下摆
      [-1, 1].forEach((s) => { const col = P(BOX(0.1, 0.42, 0.04), mWhite, s * 0.07 * narrow, 1.26, 0.172); col.rotation.z = s * 0.38; });
      P(BOX(0.6 * narrow, 0.17, 0.37), mAccent, 0, 0.97, 0);
      P(BOX(0.62 * narrow, 0.045, 0.38), mGold, 0, 1.01, 0);
      P(BOX(0.16, 0.12, 0.06), mAccent, 0, 0.97, 0.19);
      const bow1 = P(BOX(0.26, 0.16, 0.08), mAccent, -0.16, 0.98, -0.24); bow1.rotation.z = 0.3;
      const bow2 = P(BOX(0.26, 0.16, 0.08), mAccent, 0.16, 0.98, -0.24); bow2.rotation.z = -0.3;
      P(SPH(0.1, 8, 6), mGold, 0, 0.98, -0.25);
      P(BOX(0.58 * narrow, 0.34, 0.36), mOutfit, 0, 0.64, 0);
      P(BOX(0.6 * narrow, 0.05, 0.37), mAccent, 0, 0.48, 0);
      P(starGeo(0.06, 0.028, 0.03), mAccent, -0.15 * narrow, 1.16, 0.178);
    } else if (style === 'pilot') {
      // 机长制服：白衬衫领 + 深蓝领带 + 肩章 + 金扣 + 机翼徽章
      P(BOX(0.12, 0.3, 0.04), mWhite, 0, 1.16, 0.176);
      P(BOX(0.075, 0.24, 0.05), mDark, 0, 1.18, 0.185);
      P(BOX(0.1, 0.09, 0.055), mDark, 0, 1.32, 0.19);
      [-1, 1].forEach((s) => {
        const ep = P(BOX(0.2, 0.055, 0.11), mDark, s * 0.2 * narrow, 1.385, 0.02); ep.rotation.z = -s * 0.12;
        P(BOX(0.12, 0.022, 0.115), mGold, s * 0.22 * narrow, 1.392, 0.02);
        [1.24, 1.12, 1.0].forEach((y) => P(SPH(0.032, 6, 5), mGold, s * 0.11 * narrow, y, 0.185));
      });
      P(BOX(0.16, 0.08, 0.045), mGold, 0.17 * narrow, 1.22, 0.182);
      P(BOX(0.6 * narrow, 0.09, 0.36), mDark, 0, 0.84, 0);
      P(BOX(0.14, 0.09, 0.05), mGold, 0, 0.85, 0.183);
    } else if (style === 'street') {
      // 潮牌涂鸦卫衣：兜帽 + 胸前荧光涂鸦 + 背后大印花
      const hoodSt = mesh(SPH(0.22, 10, 8), mDark, 0, 1.37, -0.15); hoodSt.scale.set(1.3, 0.72, 0.92); upper.add(hoodSt);
      P(BOX(0.6 * narrow, 0.1, 0.36), mDark, 0, 0.84, 0);
      P(BOX(0.34 * narrow, 0.18, 0.05), mDark, 0, 0.97, 0.17);
      P(BOX(0.36 * narrow, 0.05, 0.06), mAccent, 0, 0.9, 0.175);
      P(BOX(0.2, 0.14, 0.035), mAccent, -0.08, 1.18, 0.176).rotation.z = 0.16;
      P(BOX(0.07, 0.17, 0.04), mAccent, 0.08, 1.19, 0.178).rotation.z = -0.14;
      P(BOX(0.16, 0.05, 0.045), mRed, 0.02, 1.09, 0.18).rotation.z = -0.1;
      P(BOX(0.44, 0.3, 0.04), mLight, 0, 1.12, -0.185);
      P(BOX(0.12, 0.2, 0.05), mAccent, -0.1, 1.13, -0.19).rotation.z = 0.3;
      P(BOX(0.12, 0.2, 0.05), mRed, 0.08, 1.11, -0.19).rotation.z = -0.28;
    } else if (style === 'kungfu') {
      // 练功服：立领 + 斜襟盘扣 + 红腰带
      P(BOX(0.4 * narrow, 0.075, 0.33), mAccent, 0, 1.385, 0.01);
      [-1, 1].forEach((s) => { const lap = P(BOX(0.085, 0.3, 0.04), mAccent, s * 0.08 * narrow, 1.25, 0.172); lap.rotation.z = s * 0.42; });
      [[0.12, 1.21], [0.02, 1.12], [-0.08, 1.03]].forEach((k) => {
        P(BOX(0.1, 0.035, 0.045), mWhite, k[0] * narrow, k[1], 0.18);
        P(SPH(0.026, 6, 5), mAccent, k[0] * narrow, k[1], 0.2);
      });
      P(BOX(0.6 * narrow, 0.12, 0.365), mAccent, 0, 0.88, 0);
      P(BOX(0.12, 0.12, 0.06), mAccent, 0.16 * narrow, 0.88, 0.2);
      P(BOX(0.06, 0.22, 0.045), mAccent, 0.2 * narrow, 0.75, 0.19).rotation.z = 0.2;
      P(BOX(0.06, 0.18, 0.045), mAccent, 0.13 * narrow, 0.76, 0.185).rotation.z = -0.12;
      P(BOX(0.13, 0.13, 0.04), mRed, -0.16 * narrow, 1.2, 0.176).rotation.z = 0.78;
    } else if (style === 'hiker') {
      // 冲锋衣：防风兜帽 + 拉链 + 反光条 + 大口袋 + 背包扣带
      const hoodH = mesh(SPH(0.24, 10, 8), mDark, 0, 1.38, -0.14); hoodH.scale.set(1.3, 0.78, 0.95); upper.add(hoodH);
      P(BOX(0.6 * narrow, 0.1, 0.36), mDark, 0, 0.84, 0);
      P(BOX(0.05, 0.52, 0.04), mGold, 0, 1.1, 0.177);
      P(BOX(0.58 * narrow, 0.075, 0.365), mAccent, 0, 1.26, 0);
      P(BOX(0.58 * narrow, 0.05, 0.365), mWhite, 0, 1.18, 0);
      [-1, 1].forEach((s) => {
        P(BOX(0.2, 0.15, 0.05), mDark, s * 0.17 * narrow, 0.99, 0.175);
        P(BOX(0.16, 0.04, 0.055), mAccent, s * 0.17 * narrow, 1.03, 0.18);
        P(BOX(0.07, 0.5, 0.38), mAccent, s * 0.19 * narrow, 1.13, 0).rotation.z = s * 0.06;
      });
      P(BOX(0.44, 0.42, 0.22), mDark, 0, 1.08, -0.27);
      P(BOX(0.3, 0.12, 0.06), mAccent, 0, 1.2, -0.39);
    } else if (style === 'mermaid') {
      // 人鱼：贝壳胸饰 + 珍珠项链 + 鱼尾裙摆
      [-1, 1].forEach((s) => {
        const sh = P(SPH(0.14, 10, 8), mAccent, s * 0.15 * narrow, 1.2, 0.16); sh.scale.set(1.1, 0.85, 0.55);
        P(SPH(0.05, 6, 5), mGold, s * 0.15 * narrow, 1.21, 0.24);
        const sk = P(CYL(0.26, 0.42, 0.42, 14), mOutfit, s * 0.12 * narrow, 0.6, 0); sk.scale.z = 0.8;
      });
      for (let i = 0; i < 5; i++) P(SPH(0.035, 6, 5), mWhite, (i - 2) * 0.075 * narrow, 1.34 - Math.abs(i - 2) * 0.025, 0.18);
      P(SPH(0.24, 12, 9), mAccent, 0, 0.72, 0).scale.set(1.25, 0.35, 0.8);
      const finL = P(BOX(0.34, 0.3, 0.06), mAccent, -0.24 * narrow, 0.42, -0.05); finL.rotation.z = 0.65; finL.rotation.y = 0.4;
      const finR = P(BOX(0.34, 0.3, 0.06), mAccent, 0.24 * narrow, 0.42, -0.05); finR.rotation.z = -0.65; finR.rotation.y = -0.4;
      P(BOX(0.6 * narrow, 0.07, 0.36), mAccent, 0, 0.86, 0);
      upper.add(mesh(starGeo(0.09, 0.04, 0.04), mGold, 0.16 * narrow, 1.0, 0.17));
    } else if (style === 'valkyrie') {
      // 女武神：银白胸甲 + 金边 + 羽翼披风
      P(BOX(0.56 * narrow, 0.34, 0.38), mWhite, 0, 1.14, 0);
      P(BOX(0.6 * narrow, 0.08, 0.39), mAccent, 0, 1.3, 0);
      P(BOX(0.6 * narrow, 0.08, 0.39), mAccent, 0, 0.98, 0);
      P(SPH(0.13, 10, 8), mAccent, 0, 1.15, 0.17).scale.set(1.1, 1.25, 0.45);
      upper.add(mesh(starGeo(0.085, 0.038, 0.04), mWhite, 0, 1.15, 0.22));
      const capeV = P(BOX(0.56, 0.86, 0.06), mDark, 0, 0.88, -0.25); capeV.rotation.x = 0.12;
      [-1, 1].forEach((s) => {
        const pa = P(SPH(0.2, 12, 9), mWhite, s * 0.38 * narrow, 1.37, 0); pa.scale.set(1.1, 0.72, 1.15);
        P(BOX(0.24, 0.055, 0.3), mAccent, s * 0.39 * narrow, 1.29, 0);
        for (let i = 0; i < 4; i++) {
          const f = P(SPH(0.3 - i * 0.03, 10, 8), mWhite, s * (0.44 + i * 0.1) * narrow, 1.44 - i * 0.17, -0.27);
          f.scale.set(1.55, 0.5, 0.1); f.rotation.z = s * -(0.12 + i * 0.3);
        }
      });
    } else if (style === 'steampunk') {
      // 蒸汽朋克：皮甲 + 黄铜齿轮 + 铆钉 + 锅炉背包
      P(BOX(0.58 * narrow, 0.13, 0.37), mDark, 0, 0.9, 0);
      P(BOX(0.11, 0.3, 0.045), mAccent, 0, 1.2, 0.175);
      [-1, 1].forEach((s) => {
        const lap = P(BOX(0.16, 0.3, 0.05), mDark, s * 0.17 * narrow, 1.25, 0.165); lap.rotation.z = s * -0.25;
        [0.96, 1.1, 1.24, 1.36].forEach((y) => P(SPH(0.032, 6, 5), mAccent, s * 0.14 * narrow, y, 0.185));
        const gy = 1.15 + (s > 0 ? 0.12 : 0);
        const gear = P(CYL(0.1, 0.1, 0.05, 10), mAccent, s * 0.16 * narrow, gy, 0.19); gear.rotation.x = Math.PI / 2;
        const gearC = P(CYL(0.045, 0.045, 0.065, 8), mDark, s * 0.16 * narrow, gy, 0.195); gearC.rotation.x = Math.PI / 2;
      });
      P(CYL(0.16, 0.18, 0.5, 12), mDark, 0, 1.05, -0.3);
      P(CYL(0.19, 0.19, 0.07, 12), mAccent, 0, 1.3, -0.3);
      P(CYL(0.19, 0.19, 0.07, 12), mAccent, 0, 0.82, -0.3);
      P(SPH(0.09, 8, 6), mAccent, 0, 1.4, -0.3);
      const pipe = P(CYL(0.035, 0.04, 0.36, 8), mAccent, 0.2, 1.42, -0.3); pipe.rotation.z = -0.5;
      P(CYL(0.05, 0.05, 0.07, 8), mDark, 0.29, 1.57, -0.3);
      P(BOX(0.08, 0.08, 0.05), mAccent, 0, 0.9, 0.185);
    } else if (style === 'frost') {
      // 极光冰霜王者：冰蓝长袍 + 极光条纹 + 冰晶肩饰 + 极光光带
      P(BOX(0.52 * narrow, 0.36, 0.38), mOutfit, 0, 0.98, 0);
      const robe = P(CYL(0.3, 0.46, 0.56, 14), mOutfit, 0, 0.52, 0); robe.scale.z = 0.72;
      P(CYL(0.47, 0.48, 0.07, 14), mAccent, 0, 0.27, 0).scale.z = 0.72;
      const mIce = M('#dff6ff', { emissive: 0x7fd8ff, emissiveIntensity: 0.45 });
      const mIceP = M('#ff8fd0', { emissive: 0xd04f9a, emissiveIntensity: 0.4 });
      [-1, 1].forEach((s) => {
        const st = P(BOX(0.075, 0.54, 0.045), mAccent, s * 0.17 * narrow, 0.74, 0.235); st.rotation.z = s * -0.1; st.rotation.x = 0.1;
        const cr = P(new THREE.ConeGeometry(0.085, 0.34, 6), mIce, s * 0.36 * narrow, 1.5, 0); cr.rotation.z = s * -0.4;
        const cr2 = P(new THREE.ConeGeometry(0.065, 0.24, 6), mIceP, s * 0.44 * narrow, 1.42, 0); cr2.rotation.z = s * -0.75;
        const au = P(BOX(0.12, 1.05, 0.05), mAccent, s * 0.24 * narrow, 0.92, -0.3); au.rotation.z = s * 0.14; au.rotation.x = 0.12;
        const au2 = P(BOX(0.07, 0.95, 0.055), mIceP, s * 0.34 * narrow, 0.86, -0.33); au2.rotation.z = s * 0.26; au2.rotation.x = 0.16;
      });
      P(BOX(0.4 * narrow, 0.06, 0.365), mAccent, 0, 1.3, 0);
      P(BOX(0.14, 0.18, 0.05), mIce, 0, 1.16, 0.18);
      upper.add(mesh(starGeo(0.075, 0.035, 0.04), mWhite, 0, 1.16, 0.205));
    } else if (style === 'legend') {
      // 星穹传说怪盗：星图披风 + 金肩章 + 燕尾 + 金绶带
      const capeL = P(BOX(0.62 * narrow, 0.96, 0.06), mDark, 0, 0.86, -0.28); capeL.rotation.x = 0.14;
      for (let i = 0; i < 7; i++) {
        const row = Math.floor(i / 3), sx = ((i % 3) - 1) * 0.17 * narrow + (row ? (i % 2 ? 0.05 : -0.05) : 0);
        const sy = 1.22 - row * 0.25 - (i % 2) * 0.05;
        P(starGeo(0.05, 0.024, 0.035), mAccent, sx, sy, -0.33 + (1.22 - sy) * 0.14);
      }
      P(BOX(0.72 * narrow, 0.1, 0.09), mAccent, 0, 1.37, -0.05);
      [-1, 1].forEach((s) => {
        const ep = P(BOX(0.2, 0.07, 0.13), mAccent, s * 0.2 * narrow, 1.385, 0.01); ep.rotation.z = -s * 0.1;
        P(SPH(0.045, 6, 5), mWhite, s * 0.26 * narrow, 1.41, 0.02);
        P(SPH(0.03, 6, 5), mGold, s * 0.13 * narrow, 0.98, 0.185);
        const lap = P(BOX(0.1, 0.32, 0.04), mAccent, s * 0.085 * narrow, 1.24, 0.172); lap.rotation.z = s * 0.3;
        const tail = P(BOX(0.24, 0.44, 0.06), mOutfit, s * 0.14 * narrow, 0.6, -0.16); tail.rotation.x = -0.12; tail.rotation.z = s * 0.08;
      });
      const sash = P(BOX(0.1, 0.72, 0.375), mAccent, 0, 1.08, 0); sash.rotation.z = -0.62;
      P(BOX(0.34, 0.03, 0.03), mAccent, 0, 0.88, 0.2);
      P(SPH(0.06, 8, 6), mGold, 0, 1.33, 0.2);
    }

    // 手臂（圆润的袖子 + 小手）
    const sleeveMat = (style === 'varsity' || style === 'overalls') ? mAccent : mOutfit;
    const sleeveDark = style === 'pirate' || style === 'magician' || style === 'knight';
    const cuffAccent = ['varsity', 'overalls', 'sailor', 'bunny', 'ninja', 'royal', 'wizard', 'sweater', 'raincoat', 'cowboy', 'dino', 'astro', 'chef', 'idol', 'pharaoh', 'stripe', 'cardigan', 'turtle', 'tennis', 'bomber', 'explorer', 'penguin', 'panda', 'frog', 'santa', 'lion', 'witch', 'detective', 'samurai', 'sunflower', 'devil', 'angel', 'snow', 'butterfly', 'dragon', 'pilot', 'street', 'kungfu', 'hiker', 'valkyrie', 'steampunk', 'frost', 'legend'].indexOf(style) >= 0;
    const cuffMat = (style === 'varsity' || style === 'overalls') ? mOutfit : (cuffAccent ? mAccent : mDark);
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-(0.335 + 0.04 * narrow), 1.33, 0);
    armR.position.set(0.335 + 0.04 * narrow, 1.33, 0);
    [armL, armR].forEach((arm, ai) => {
      const s = ai === 0 ? -1 : 1;
      const upperMat = sleeveDark ? mDark : sleeveMat;
      arm.add(mesh(SPH(0.125, 12, 9), upperMat, 0, -0.01, 0));
      const up = mesh(CYL(0.116, 0.102, 0.32, 12), upperMat, 0, -0.2, 0); up.scale.z = 1.1; arm.add(up);
      const lo = mesh(CYL(0.102, 0.092, 0.2, 12), sleeveMat, 0, -0.44, 0); lo.scale.z = 1.1; arm.add(lo);
      const cuff = mesh(CYL(0.099, 0.104, 0.07, 12), neon ? mTrim : cuffMat, 0, -0.535, 0); cuff.scale.z = 1.1; arm.add(cuff);
      const band = (mat, y, r, h) => { const b = mesh(CYL(r, r + 0.004, h || 0.045, 12), mat, 0, y, 0); b.scale.z = 1.1; arm.add(b); return b; };
      if (style === 'wizard') { const bell = mesh(CYL(0.11, 0.165, 0.18, 12), mOutfit, 0, -0.45, 0); bell.scale.z = 1.1; arm.add(bell); }
      if (neon) { const strip = mesh(BOX(0.045, 0.36, 0.035), mTrim, s * 0.085, -0.23, 0.06); strip.rotation.y = s * 0.5; arm.add(strip); }
      if (style === 'varsity') { band(mWhite, -0.15, 0.119, 0.05); band(mWhite, -0.38, 0.104, 0.045); }
      if (style === 'sailor') band(mWhite, -0.4, 0.11, 0.045);
      if (style === 'ninja') band(mAccent, -0.34, 0.109, 0.05);
      if (style === 'royal') band(mAccent, -0.4, 0.109, 0.05);
      if (style === 'plaid') { band(mAccent, -0.12, 0.119, 0.04); band(mAccent, -0.29, 0.111, 0.04); band(mAccent, -0.46, 0.104, 0.04); arm.add(mesh(BOX(0.05, 0.46, 0.03), mAccent, 0, -0.27, 0.112)); }
      if (style === 'sport') { band(mAccent, -0.1, 0.12, 0.045); band(mAccent, -0.36, 0.107, 0.045); arm.add(mesh(BOX(0.045, 0.4, 0.03), mAccent, s * 0.07, -0.25, 0.085)); }
      if (style === 'astro') { band(mAccent, -0.13, 0.119, 0.05); band(mAccent, -0.37, 0.107, 0.05); }
      if (style === 'chef') band(mAccent, -0.08, 0.12, 0.045);
      if (style === 'cowboy') band(mAccent, -0.16, 0.118, 0.05);
      if (style === 'knight') { const ga = mesh(CYL(0.13, 0.115, 0.2, 12), mOutfit, 0, -0.46, 0); ga.scale.z = 1.12; arm.add(ga); band(mAccent, -0.37, 0.128, 0.05); }
      if (style === 'pirate') band(mGold, -0.47, 0.108, 0.05);
      if (style === 'idol') { band(mAccent, -0.13, 0.119, 0.045); band(mAccent, -0.41, 0.106, 0.05); }
      if (style === 'raincoat') band(mAccent, -0.41, 0.11, 0.045);
      if (style === 'magician') band(mWhite, -0.47, 0.108, 0.05);
      if (style === 'stripe') { band(mAccent, -0.12, 0.119, 0.05); band(mAccent, -0.26, 0.114, 0.05); band(mAccent, -0.4, 0.108, 0.05); }
      if (style === 'cardigan') { band(mAccent, -0.5, 0.104, 0.055); band(mDark, -0.34, 0.108, 0.04); }
      if (style === 'turtle') { band(mAccent, -0.5, 0.104, 0.06); band(mAccent, -0.36, 0.107, 0.035); }
      if (style === 'tennis') { band(mAccent, -0.5, 0.104, 0.055); band(mAccent, -0.15, 0.119, 0.04); }
      if (style === 'bomber') { band(mAccent, -0.5, 0.106, 0.065); arm.add(mesh(BOX(0.03, 0.1, 0.12), mAccent, s * 0.11, -0.2, 0)); }
      if (style === 'explorer') { band(mDark, -0.42, 0.109, 0.05); band(mAccent, -0.5, 0.104, 0.05); }
      if (style === 'barista') band(mAccent, -0.49, 0.105, 0.055);
      if (style === 'rock') { band(mAccent, -0.2, 0.114, 0.04); band(mAccent, -0.38, 0.107, 0.04); }
      if (style === 'penguin') band(mWhite, -0.47, 0.108, 0.06);
      if (style === 'panda') band(mAccent, -0.44, 0.108, 0.09);
      if (style === 'frog') band(mAccent, -0.5, 0.105, 0.055);
      if (style === 'santa') band(mAccent, -0.5, 0.108, 0.075);
      if (style === 'lion') band(mAccent, -0.5, 0.106, 0.05);
      if (style === 'witch') band(mAccent, -0.47, 0.108, 0.05);
      if (style === 'detective') band(mDark, -0.5, 0.105, 0.06);
      if (style === 'samurai') band(mAccent, -0.45, 0.109, 0.05);
      if (style === 'sunflower') band(mAccent, -0.5, 0.106, 0.055);
      if (style === 'devil') band(mAccent, -0.5, 0.106, 0.05);
      if (style === 'angel') band(mAccent, -0.5, 0.106, 0.055);
      if (style === 'snow') band(mAccent, -0.44, 0.11, 0.09);
      if (style === 'butterfly') band(mAccent, -0.5, 0.105, 0.055);
      if (style === 'dragon') { band(mAccent, -0.46, 0.11, 0.05); band(mAccent, -0.16, 0.118, 0.04); }
      if (style === 'robot') { band(mAccent, -0.46, 0.112, 0.05); band(mDark, -0.1, 0.121, 0.045); }
      if (style === 'kimono') { const bellK = mesh(CYL(0.11, 0.175, 0.18, 12), mOutfit, 0, -0.45, 0); bellK.scale.z = 1.1; arm.add(bellK); band(mAccent, -0.4, 0.135, 0.05); }
      if (style === 'pilot') { band(mDark, -0.15, 0.118, 0.05); band(mGold, -0.2, 0.119, 0.025); band(mDark, -0.45, 0.108, 0.07); band(mGold, -0.485, 0.11, 0.022); }
      if (style === 'street') { band(mAccent, -0.5, 0.105, 0.05); arm.add(mesh(BOX(0.14, 0.12, 0.03), mRed, 0, -0.26, 0.105)); }
      if (style === 'kungfu') band(mAccent, -0.44, 0.11, 0.075);
      if (style === 'hiker') { band(mAccent, -0.45, 0.11, 0.06); band(mGold, -0.23, 0.114, 0.035); }
      if (style === 'mermaid') { band(mGold, -0.47, 0.108, 0.05); band(mWhite, -0.3, 0.111, 0.04); }
      if (style === 'valkyrie') { band(mAccent, -0.44, 0.112, 0.06); band(mWhite, -0.1, 0.121, 0.05); }
      if (style === 'steampunk') { band(mAccent, -0.46, 0.109, 0.05); band(mDark, -0.12, 0.12, 0.05); }
      if (style === 'frost') { band(mAccent, -0.42, 0.11, 0.065); band(mAccent, -0.14, 0.119, 0.035); }
      if (style === 'legend') { band(mAccent, -0.48, 0.107, 0.07); band(mAccent, -0.2, 0.116, 0.04); }
      const hand = mesh(SPH(0.098, 12, 9), mGlove, 0, -0.63, 0.01); hand.scale.set(0.95, 1.05, 1.0); arm.add(hand);
      arm.add(mesh(SPH(0.042, 8, 6), mGlove, s * -0.07, -0.6, 0.06));
    });
    upper.add(armL, armR);

    // 头（圆润大头 + 精致五官）
    const head = new THREE.Group();
    head.position.set(0, 1.62, 0);
    upper.add(head);
    head.add(mesh(CYL(0.135, 0.15, 0.16, 12), mSkin, 0, -0.28, 0));
    const skull = mesh(SPH(0.325, 20, 14), mSkin, 0, 0.01, 0);
    skull.scale.set(1, 0.97, 0.95);
    head.add(skull);
    const jaw = mesh(SPH(0.285, 16, 12), mSkin, 0, -0.075, 0.015);
    jaw.scale.set(0.97, 0.82, 0.95);
    head.add(jaw);
    [-1, 1].forEach((s) => {
      const ear = mesh(SPH(0.075, 10, 8), mSkin, s * 0.312, -0.025, -0.005);
      ear.scale.set(0.55, 1, 0.82); head.add(ear);
      const inner = mesh(SPH(0.045, 8, 6), mSkinDark, s * 0.332, -0.025, 0.012);
      inner.scale.set(0.5, 0.82, 0.6); inner.castShadow = false; head.add(inner);
    });

    // 眼罩（圆润球壳；忍者套装自带蒙面）
    const mBrow = M(TH.shade(cfg.hairColor.color, -0.2));
    if (cfg.mask && style !== 'ninja') {
      const mMask = M('#211a37');
      const bandMask = mesh(SPH(0.322, 22, 8, 0, Math.PI * 2, 1.34, 0.4), mMask, 0, 0.012, 0.004);
      bandMask.scale.set(1.02, 1, 0.93); bandMask.castShadow = false; head.add(bandMask);
      [-1, 1].forEach((s) => {
        const wing = mesh(SPH(0.08, 10, 8), mMask, s * 0.3, 0.035, 0.03);
        wing.scale.set(0.55, 0.55, 2.1); head.add(wing);
      });
      head.add(mesh(SPH(0.065, 10, 8), mMask, 0, 0.03, -0.315));
      [-1, 1].forEach((s) => {
        const tail = mesh(SPH(0.055, 8, 6), mMask, s * 0.06, -0.06, -0.36);
        tail.scale.set(0.7, 1.9, 0.5); tail.rotation.z = s * 0.35; tail.rotation.x = -0.3; head.add(tail);
      });
    }

    // 五官
    const F = (geo, mat, x, y, z) => { const m = mesh(geo, mat, x, y, z); m.castShadow = false; head.add(m); return m; };
    [-1, 1].forEach((s) => {
      const ex = s * 0.118;
      const white = F(SPH(0.088, 14, 10), mWhite, ex, 0.012, 0.262); white.scale.set(1.04, 1.28, 0.44);
      const iris = F(SPH(0.06, 12, 9), mIris, ex + s * 0.004, 0.004, 0.286); iris.scale.set(0.98, 1.14, 0.36);
      const pupil = F(SPH(0.038, 10, 8), mEye, ex + s * 0.004, 0.002, 0.302); pupil.scale.set(0.96, 1.16, 0.34);
      F(SPH(0.026, 8, 6), mWhite, ex - 0.018, 0.046, 0.313);
      F(SPH(0.013, 6, 5), mWhite, ex + 0.028, -0.022, 0.317);
      const br = F(BOX(0.112, 0.026, 0.03), mBrow, ex, 0.142, 0.272); br.rotation.z = -s * 0.14;
      if (girl) {
        const lash = F(SPH(0.03, 8, 6), mEye, ex + s * 0.072, 0.082, 0.282);
        lash.scale.set(1.25, 0.5, 0.5); lash.rotation.z = -s * 0.55;
      }
    });
    const nose = F(SPH(0.028, 8, 6), mSkinDark, 0, -0.052, 0.302); nose.scale.set(1.05, 0.85, 0.7);
    const mMouth = M(girl ? '#d9536b' : '#8a4a44');
    const smile = F(new THREE.TorusGeometry(0.05, 0.013, 6, 14, Math.PI), mMouth, 0, -0.098, 0.291);
    smile.rotation.z = Math.PI;
    if (girl) {
      [-1, 1].forEach((s) => {
        const blush = F(SPH(0.055, 10, 8), M('#ff9eb0', { transparent: true, opacity: 0.55, depthWrite: false }), s * 0.19, -0.072, 0.238);
        blush.scale.set(1.15, 0.68, 0.3);
      });
    }
    if (style === 'ninja') {
      head.add(mesh(BOX(0.56, 0.26, 0.2), mDark, 0, -0.13, 0.19));
      head.add(mesh(BOX(0.58, 0.22, 0.16), mDark, 0, -0.12, 0.11));
    }

    // 发型（颜色来自 cfg.hairColor）
    // 圆润发帽只包住头顶、两侧和后脑，额头和整张脸都露出来
    const hairColor = cfg.hairColor.color;
    const mHair = M(hairColor, { roughness: 0.9 });
    const mHairDark = M(TH.shade(hairColor, -0.22), { roughness: 0.92 });
    const mHairLight = M(TH.shade(hairColor, 0.26), { roughness: 0.85 });
    const capGeo = SPH(0.36, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const hairBase = () => {
      const cap = mesh(capGeo, mHair, 0, 0.03, -0.012);
      cap.scale.set(1.02, 1.0, 1.0);
      cap.rotation.x = -0.72;
      head.add(cap);
      const back = mesh(SPH(0.3, 16, 12), mHair, 0, -0.06, -0.12);
      back.scale.set(1.04, 1.0, 0.72); head.add(back);
      const nape = mesh(SPH(0.25, 12, 9), mHairDark, 0, -0.19, -0.1);
      nape.scale.set(1.06, 0.6, 0.62); head.add(nape);
      [-1, 1].forEach((s) => {
        const side = mesh(SPH(0.1, 10, 8), mHairDark, s * 0.3, 0.03, 0.0);
        side.scale.set(0.5, 1.25, 1.1); head.add(side);
      });
    };
    // 刘海：一块圆润的发片搭在额头上，底边停在眉毛上方
    const fringe = (sx, sy, x, y, z, mat, rz) => {
      const f = mesh(SPH(0.3, 18, 10), mat || mHair, x || 0, y === undefined ? 0.272 : y, z === undefined ? 0.105 : z);
      f.scale.set(sx || 1.0, sy || 0.4, 0.6);
      if (rz) f.rotation.z = rz;
      head.add(f); return f;
    };
    const hairId = cfg.hair.id;
    if (hairId === 'spiky') {
      hairBase();
      fringe(1.02, 0.36, 0, 0.278, 0.095);
      const tips = [
        [-0.25, 0.26, 0.0, 0.85, -0.1, 0.3], [-0.14, 0.34, -0.02, 0.48, -0.15, 0.3], [0, 0.39, -0.04, 0.0, -0.18, 0.32],
        [0.14, 0.34, -0.02, -0.48, -0.15, 0.3], [0.25, 0.26, 0.0, -0.85, -0.1, 0.3],
        [-0.12, 0.28, -0.2, 0.2, -0.75, 0.27], [0.12, 0.28, -0.2, -0.2, -0.75, 0.27],
      ];
      tips.forEach((t, i) => {
        const mat = i % 2 ? mHair : mHairDark;
        const base = mesh(SPH(0.1, 10, 8), mat, t[0], t[1] - 0.05, t[2] + 0.015); head.add(base);
        const cone = mesh(new THREE.ConeGeometry(0.105, t[5], 8), mat, t[0], t[1] + 0.04, t[2] - 0.015);
        cone.rotation.z = t[3]; cone.rotation.x = t[4]; head.add(cone);
      });
      const f1 = mesh(SPH(0.085, 10, 8), mHairLight, -0.1, 0.3, 0.245); f1.scale.set(1.5, 0.55, 0.7); f1.rotation.z = 0.35; head.add(f1);
      const f2 = mesh(SPH(0.07, 8, 6), mHair, 0.12, 0.29, 0.24); f2.scale.set(1.2, 0.55, 0.7); f2.rotation.z = -0.3; head.add(f2);
    } else if (hairId === 'bowl') {
      hairBase();
      const bowl = mesh(SPH(0.355, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mHair, 0, 0.05, -0.01);
      bowl.scale.set(1.03, 1.0, 1.03); bowl.rotation.x = -0.62; head.add(bowl);
      fringe(1.06, 0.34, 0, 0.232, 0.105, mHair);
      const edge = mesh(SPH(0.3, 18, 8), mHairDark, 0, 0.215, 0.1); edge.scale.set(1.07, 0.16, 0.62); head.add(edge);
      [-1, 1].forEach((s) => {
        const flap = mesh(SPH(0.135, 12, 10), mHair, s * 0.3, -0.04, 0.045);
        flap.scale.set(0.52, 1.42, 1.0); head.add(flap);
      });
      const hl = mesh(SPH(0.09, 10, 8), mHairLight, -0.12, 0.35, 0.1); hl.scale.set(1.6, 0.4, 0.9); hl.rotation.z = 0.25; head.add(hl);
    } else if (hairId === 'twin') {
      hairBase();
      fringe(1.04, 0.38, 0, 0.272, 0.1);
      const sweep = mesh(SPH(0.1, 10, 8), mHairDark, 0.17, 0.245, 0.22); sweep.scale.set(1.35, 0.42, 0.6); sweep.rotation.z = -0.3; head.add(sweep);
      [-1, 1].forEach((s) => {
        const bun = mesh(SPH(0.15, 12, 10), mHair, s * 0.4, -0.02, -0.04); bun.scale.set(0.82, 1.35, 0.86); head.add(bun);
        const mid = mesh(SPH(0.125, 12, 10), mHair, s * 0.47, -0.24, -0.05); mid.scale.set(0.85, 1.5, 0.85); mid.rotation.z = s * 0.22; head.add(mid);
        const tip = mesh(SPH(0.075, 10, 8), mHairDark, s * 0.53, -0.43, -0.06); tip.scale.set(0.8, 1.3, 0.8); head.add(tip);
        head.add(mesh(SPH(0.085, 10, 8), mRed, s * 0.38, 0.135, -0.02));
        [-1, 1].forEach((k) => {
          const lobe = mesh(SPH(0.075, 8, 6), mRed, s * 0.44, 0.185 + k * 0.03, -0.02); lobe.scale.set(1.1, 0.75, 0.6); lobe.rotation.z = s * (0.45 + k * 0.35); head.add(lobe);
        });
      });
    } else if (hairId === 'pony') {
      hairBase();
      fringe(1.04, 0.38, 0, 0.272, 0.1);
      const sweep = mesh(SPH(0.1, 10, 8), mHairDark, 0.17, 0.245, 0.22); sweep.scale.set(1.35, 0.42, 0.6); sweep.rotation.z = -0.3; head.add(sweep);
      head.add(mesh(SPH(0.085, 10, 8), mGold, 0, 0.2, -0.33));
      const tail1 = mesh(SPH(0.155, 12, 10), mHair, 0, 0.1, -0.41); tail1.scale.set(0.85, 1.15, 0.85); head.add(tail1);
      const tail2 = mesh(SPH(0.14, 12, 10), mHairDark, 0, -0.1, -0.46); tail2.scale.set(0.8, 1.45, 0.8); tail2.rotation.x = -0.25; head.add(tail2);
      const tail3 = mesh(SPH(0.09, 10, 8), mHair, 0, -0.3, -0.5); tail3.scale.set(0.8, 1.3, 0.75); tail3.rotation.x = -0.35; head.add(tail3);
      const hl = mesh(SPH(0.06, 8, 6), mHairLight, 0, 0.16, -0.36); head.add(hl);
    } else if (hairId === 'curly') {
      hairBase();
      fringe(1.02, 0.34, 0, 0.28, 0.095);
      const puffs = [
        [0, 0.37, 0.0, 0.155], [-0.19, 0.33, 0.03, 0.14], [0.19, 0.33, 0.03, 0.14],
        [-0.31, 0.21, -0.01, 0.125], [0.31, 0.21, -0.01, 0.125], [-0.32, 0.07, 0.0, 0.12], [0.32, 0.07, 0.0, 0.12],
        [-0.2, 0.35, -0.12, 0.15], [0.2, 0.35, -0.12, 0.15], [0, 0.3, -0.24, 0.16],
        [-0.26, 0.17, -0.2, 0.14], [0.26, 0.17, -0.2, 0.14], [0, 0.4, -0.08, 0.15],
        [-0.11, 0.3, 0.23, 0.085], [0.11, 0.3, 0.23, 0.085],
      ];
      puffs.forEach((p, i) => {
        head.add(mesh(SPH(p[3], 10, 8), i % 3 === 0 ? mHairLight : (i % 3 === 1 ? mHair : mHairDark), p[0], p[1], p[2]));
      });
    } else if (hairId === 'bob') {
      hairBase();
      const top = mesh(SPH(0.36, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mHair, 0, 0.04, -0.01);
      top.scale.set(1.04, 1.0, 1.03); top.rotation.x = -0.64; head.add(top);
      fringe(1.08, 0.44, 0, 0.255, 0.09, mHair);
      const bLine = mesh(SPH(0.3, 18, 8), mHairDark, 0, 0.2, 0.095); bLine.scale.set(1.09, 0.15, 0.62); head.add(bLine);
      [-1, 1].forEach((s) => {
        const lock = mesh(SPH(0.17, 14, 12), mHair, s * 0.265, -0.09, 0.03);
        lock.scale.set(0.62, 1.6, 0.95); head.add(lock);
        const curl = mesh(SPH(0.125, 12, 10), mHair, s * 0.215, -0.265, 0.06);
        curl.scale.set(0.85, 0.95, 0.9); head.add(curl);
        const innerLock = mesh(SPH(0.11, 10, 8), mHairDark, s * 0.29, -0.16, -0.04);
        innerLock.scale.set(0.6, 1.45, 0.9); head.add(innerLock);
      });
      const backBob = mesh(SPH(0.3, 16, 12), mHair, 0, -0.15, -0.1);
      backBob.scale.set(1.05, 0.85, 0.72); head.add(backBob);
      const clip = mesh(starGeo(0.06, 0.028, 0.03), mGold, 0.235, 0.185, 0.235); clip.rotation.y = 0.45; clip.rotation.z = -0.2; head.add(clip);
    } else if (hairId === 'buns') {
      hairBase();
      fringe(1.04, 0.4, 0, 0.27, 0.1);
      const sweep = mesh(SPH(0.11, 10, 8), mHairDark, -0.16, 0.25, 0.215); sweep.scale.set(1.45, 0.44, 0.62); sweep.rotation.z = -0.28; head.add(sweep);
      [-1, 1].forEach((s) => {
        head.add(mesh(SPH(0.155, 14, 12), mHair, s * 0.235, 0.39, -0.07));
        const swirl = mesh(SPH(0.085, 10, 8), mHairLight, s * 0.245, 0.42, -0.035); swirl.scale.set(1, 0.75, 0.6); head.add(swirl);
        const tie = mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 16), mRed, s * 0.205, 0.31, -0.05);
        tie.rotation.x = Math.PI / 2 - 0.45; tie.rotation.z = s * -0.5; head.add(tie);
        const strand = mesh(SPH(0.055, 8, 6), mHairDark, s * 0.305, -0.04, 0.14);
        strand.scale.set(0.75, 2.3, 0.8); strand.rotation.z = s * 0.1; head.add(strand);
      });
    } else if (hairId === 'cap') {
      const back = mesh(SPH(0.29, 14, 10), mHairDark, 0, -0.08, -0.11); back.scale.set(1.05, 0.95, 0.66); head.add(back);
      [-1, 1].forEach((s) => {
        const sb = mesh(SPH(0.08, 8, 6), mHairDark, s * 0.3, -0.02, 0.05); sb.scale.set(0.5, 1.5, 1.0); head.add(sb);
      });
      const dome = mesh(SPH(0.35, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mHair, 0, 0.07, -0.01);
      dome.scale.set(1.03, 0.94, 1.03); dome.rotation.x = -0.3; head.add(dome);
      const band = mesh(new THREE.TorusGeometry(0.345, 0.035, 8, 22), mHairDark, 0, 0.13, 0.01);
      band.rotation.x = Math.PI / 2 - 0.06; band.scale.set(1.03, 1, 1.02); head.add(band);
      const brim = mesh(CYL(0.22, 0.27, 0.05, 16), mHairDark, 0, 0.15, 0.35); brim.rotation.x = 0.12; brim.scale.set(1.5, 1, 1.0); head.add(brim);
      const brimTip = mesh(SPH(0.1, 10, 6), mHairDark, 0, 0.145, 0.46); brimTip.scale.set(2.4, 0.3, 0.9); head.add(brimTip);
      head.add(mesh(SPH(0.06, 8, 6), mHairLight, 0, 0.42, 0));
      const logo = mesh(CYL(0.07, 0.07, 0.03, 12), mGold, 0, 0.27, 0.3); logo.rotation.x = Math.PI / 2 - 0.25; head.add(logo);
    } else {
      // beanie 针织帽：圆润帽身 + 翻边 + 毛球
      const dome = mesh(SPH(0.36, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mHair, 0, 0.105, -0.025);
      dome.scale.set(1.03, 1.02, 0.96); dome.rotation.x = -0.55; head.add(dome);
      const cuff = mesh(CYL(0.362, 0.366, 0.12, 18), mHairDark, 0, 0.07, 0.005); cuff.rotation.x = -0.5; cuff.scale.z = 0.94; head.add(cuff);
      const stripe = mesh(CYL(0.368, 0.368, 0.035, 18), mHairLight, 0, 0.088, -0.005); stripe.rotation.x = -0.5; stripe.scale.z = 0.94; head.add(stripe);
      head.add(mesh(SPH(0.105, 12, 10), mHairLight, 0, 0.43, -0.2));
      [-1, 1].forEach((s) => {
        const tuft = mesh(SPH(0.075, 8, 6), mHairDark, s * 0.3, -0.03, 0.05); tuft.scale.set(0.55, 1.5, 0.95); head.add(tuft);
      });
    }

    // 套装的头饰
    if (style === 'bunny') {
      [-1, 1].forEach((s) => {
        const ear = mesh(BOX(0.1, 0.42, 0.07), mAccent, s * 0.14, 0.48, -0.04);
        ear.rotation.z = s * -0.14; head.add(ear);
        const inner = mesh(BOX(0.05, 0.3, 0.03), M('#ffb7cf'), s * 0.165, 0.47, -0.005);
        inner.rotation.z = s * -0.14; head.add(inner);
        head.add(mesh(SPH(0.085, 7, 6), mAccent, s * 0.17, 0.69, -0.04));
      });
      head.add(mesh(BOX(0.46, 0.06, 0.12), mAccent, 0, 0.3, 0.05));
      head.add(mesh(SPH(0.07, 7, 6), mAccent, -0.19, 0.3, 0.1));
      head.add(mesh(SPH(0.07, 7, 6), mAccent, 0.19, 0.3, 0.1));
    } else if (style === 'ninja') {
      head.add(mesh(BOX(0.63, 0.09, 0.05), mAccent, 0, 0.195, 0.265));
      head.add(mesh(BOX(0.63, 0.09, 0.3), mAccent, 0, 0.195, 0.03));
      head.add(mesh(BOX(0.17, 0.1, 0.03), M('#c7d0dc'), 0, 0.195, 0.298));
      const rb1 = mesh(BOX(0.065, 0.3, 0.05), mAccent, -0.07, 0.02, -0.4); rb1.rotation.x = 0.55; rb1.rotation.z = 0.12; head.add(rb1);
      const rb2 = mesh(BOX(0.065, 0.24, 0.05), mAccent, 0.07, 0.0, -0.38); rb2.rotation.x = 0.45; rb2.rotation.z = -0.15; head.add(rb2);
    } else if (style === 'neon') {
      head.add(mesh(BOX(0.64, 0.05, 0.06), mDark, 0, 0.105, 0.315));
      [-1, 1].forEach((s) => head.add(mesh(BOX(0.155, 0.09, 0.045), mTrim, s * 0.12, 0.05, 0.335)));
      head.add(mesh(BOX(0.09, 0.04, 0.045), mTrim, 0, 0.055, 0.34));
      head.add(mesh(BOX(0.05, 0.18, 0.32), mDark, -0.305, 0.06, 0.03));
      head.add(mesh(BOX(0.05, 0.18, 0.32), mDark, 0.305, 0.06, 0.03));
    } else if (style === 'royal') {
      head.add(mesh(CYL(0.19, 0.21, 0.11, 10), mGold, 0, 0.45, 0));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const px = Math.cos(a) * 0.17, pz = Math.sin(a) * 0.17;
        head.add(mesh(new THREE.ConeGeometry(0.055, 0.14, 5), mGold, px, 0.565, pz));
        if (i % 2 === 0) head.add(mesh(SPH(0.035, 6, 5), mRed, px, 0.51, pz));
      }
      head.add(mesh(SPH(0.05, 6, 5), mGold, 0, 0.62, 0));
    } else if (style === 'wizard') {
      head.add(mesh(CYL(0.44, 0.46, 0.055, 14), mDark, 0, 0.275, -0.02));
      const hat = mesh(new THREE.ConeGeometry(0.32, 0.55, 10), mOutfit, 0.0, 0.55, -0.02); hat.rotation.z = -0.1; head.add(hat);
      head.add(mesh(CYL(0.325, 0.335, 0.09, 12), mAccent, 0.025, 0.34, -0.02));
      head.add(mesh(starGeo(0.085, 0.038, 0.04), mAccent, 0.1, 0.36, 0.3));
      head.add(mesh(SPH(0.055, 6, 5), mAccent, -0.06, 0.82, -0.02));
    } else if (style === 'sport') {
      head.add(mesh(CYL(0.362, 0.37, 0.085, 18), mAccent, 0, 0.2, 0)); // 运动发带
      head.add(mesh(CYL(0.371, 0.371, 0.03, 18), mOutfit, 0, 0.2, 0));
    } else if (style === 'artist') {
      // 红色贝雷帽
      const beretMat = M('#d9483f', { roughness: 0.9 });
      const beret = mesh(SPH(0.37, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), beretMat, 0.05, 0.16, -0.02);
      beret.scale.set(1.05, 0.72, 1.05); beret.rotation.x = -0.3; beret.rotation.z = -0.18; head.add(beret);
      const cuff = mesh(CYL(0.33, 0.345, 0.06, 14), beretMat, 0.02, 0.225, -0.01); cuff.rotation.x = -0.14; head.add(cuff);
      const stem = mesh(BOX(0.05, 0.12, 0.05), beretMat, 0.08, 0.44, -0.02); stem.rotation.z = -0.3; head.add(stem);
      head.add(mesh(SPH(0.05, 6, 5), mAccent, -0.12, 0.37, 0.14));
      head.add(mesh(SPH(0.045, 6, 5), mGold, 0.16, 0.35, -0.16));
    } else if (style === 'cowboy') {
      // 宽檐牛仔帽
      const hatMat = M('#8a5a2c', { roughness: 0.85 });
      head.add(mesh(CYL(0.5, 0.54, 0.06, 16), hatMat, 0, 0.28, 0));
      const brimEdge = mesh(new THREE.TorusGeometry(0.52, 0.045, 6, 18), hatMat, 0, 0.28, 0); brimEdge.rotation.x = Math.PI / 2; head.add(brimEdge);
      [-1, 1].forEach((s) => {
        const up = mesh(BOX(0.14, 0.05, 0.5), hatMat, s * 0.47, 0.325, 0); up.rotation.z = -s * 0.55; head.add(up);
      });
      head.add(mesh(CYL(0.24, 0.28, 0.3, 14), hatMat, 0, 0.43, 0));
      const top = mesh(SPH(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hatMat, 0, 0.575, 0); top.scale.set(1, 0.55, 1); head.add(top);
      head.add(mesh(CYL(0.285, 0.29, 0.075, 14), mAccent, 0, 0.325, 0));
      head.add(mesh(BOX(0.09, 0.09, 0.04), mGold, 0, 0.325, 0.288));
    } else if (style === 'pirate') {
      // 红头巾 + 三角海盗帽
      const hatMat = M('#3a2434', { roughness: 0.85 });
      head.add(mesh(CYL(0.33, 0.335, 0.1, 16), mAccent, 0, 0.215, -0.01));
      const tail1 = mesh(BOX(0.07, 0.26, 0.05), mAccent, -0.1, 0.0, -0.37); tail1.rotation.x = 0.5; tail1.rotation.z = 0.15; head.add(tail1);
      const tail2 = mesh(BOX(0.06, 0.2, 0.05), mAccent, 0.06, 0.0, -0.36); tail2.rotation.x = 0.45; tail2.rotation.z = -0.15; head.add(tail2);
      head.add(mesh(CYL(0.36, 0.4, 0.2, 14), hatMat, 0, 0.38, 0));
      const frontFlap = mesh(BOX(0.82, 0.09, 0.26), hatMat, 0, 0.39, 0.2); frontFlap.rotation.x = -0.25; head.add(frontFlap);
      [-1, 1].forEach((s) => {
        const side = mesh(BOX(0.28, 0.085, 0.62), hatMat, s * 0.3, 0.39, 0); side.rotation.z = s * 0.22; head.add(side);
      });
      head.add(mesh(CYL(0.3, 0.385, 0.055, 14), mGold, 0, 0.3, 0));
      head.add(mesh(BOX(0.13, 0.13, 0.05), mGold, 0, 0.4, 0.32));
      head.add(mesh(SPH(0.04, 6, 5), mWhite, -0.032, 0.4, 0.35));
      head.add(mesh(SPH(0.04, 6, 5), mWhite, 0.032, 0.4, 0.35));
    } else if (style === 'dino') {
      // 恐龙连帽：大嘴 + 牙齿 + 眼睛 + 背刺
      const dome = mesh(SPH(0.37, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mOutfit, 0, 0.08, -0.06);
      dome.scale.set(1.02, 1.0, 1.05); dome.rotation.x = -0.5; head.add(dome);
      const snout = mesh(SPH(0.2, 10, 8), mAccent, 0, 0.34, 0.26); snout.scale.set(1.35, 0.62, 0.95); head.add(snout);
      [-0.17, -0.06, 0.05, 0.16].forEach((x) => head.add(mesh(BOX(0.07, 0.075, 0.05), mWhite, x, 0.255, 0.37)));
      [-1, 1].forEach((s) => {
        head.add(mesh(SPH(0.075, 8, 6), mWhite, s * 0.21, 0.43, 0.13));
        head.add(mesh(SPH(0.042, 7, 5), mEye, s * 0.21, 0.44, 0.19));
      });
      head.add(mesh(SPH(0.03, 6, 5), mDark, -0.07, 0.37, 0.45));
      head.add(mesh(SPH(0.03, 6, 5), mDark, 0.07, 0.37, 0.45));
      [[0, 0.5, 0.0, 0.2, 0], [0, 0.46, -0.22, 0.17, -0.6], [0, 0.3, -0.36, 0.16, -1.0], [0, 0.1, -0.42, 0.14, -1.3]].forEach((p) => {
        const spike = mesh(new THREE.ConeGeometry(0.075, p[3], 4), mAccent, p[0], p[1], p[2]); spike.rotation.x = p[4]; head.add(spike);
      });
    } else if (style === 'astro') {
      // 透明宇航头盔 + 底环 + 天线
      const glass = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.24, roughness: 0.08, metalness: 0.2, depthWrite: false });
      const bubble = mesh(SPH(0.48, 18, 12), glass, 0, 0.06, 0.01); bubble.castShadow = false; bubble.receiveShadow = false; head.add(bubble);
      const hl = mesh(SPH(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 }), -0.2, 0.3, 0.34);
      hl.scale.set(1, 0.5, 0.4); hl.castShadow = false; head.add(hl);
      head.add(mesh(CYL(0.3, 0.3, 0.09, 16), mAccent, 0, -0.19, 0));
      head.add(mesh(CYL(0.32, 0.32, 0.035, 16), mDark, 0, -0.19, 0));
      head.add(mesh(BOX(0.12, 0.08, 0.05), mDark, 0.19, -0.19, 0.24));
      head.add(mesh(BOX(0.06, 0.06, 0.05), M('#5fe6ff'), 0.19, -0.19, 0.26));
      const ant = mesh(CYL(0.02, 0.02, 0.16, 5), mDark, -0.32, 0.04, 0.1); ant.rotation.z = 0.5; head.add(ant);
      head.add(mesh(SPH(0.045, 6, 5), M('#ff5a5f', { emissive: 0xff3f45, emissiveIntensity: 0.8 }), -0.38, 0.1, 0.1));
    } else if (style === 'chef') {
      // 高筒厨师帽
      const hatMat = M('#fffaf0', { roughness: 0.9 });
      const hatAlt = M('#fff0da', { roughness: 0.95 });
      head.add(mesh(CYL(0.29, 0.3, 0.18, 14), hatMat, 0, 0.34, 0));
      head.add(mesh(CYL(0.305, 0.305, 0.04, 14), mAccent, 0, 0.27, 0));
      [[0, 0.56, 0, 0.24], [-0.2, 0.53, 0.06, 0.19], [0.2, 0.53, 0.06, 0.19], [-0.1, 0.55, -0.16, 0.2], [0.12, 0.55, -0.15, 0.19], [0, 0.58, 0.14, 0.18]].forEach((p, i) => {
        head.add(mesh(SPH(p[3], 10, 8), i % 2 ? hatMat : hatAlt, p[0], p[1], p[2]));
      });
      head.add(mesh(SPH(0.06, 6, 5), mAccent, 0, 0.43, 0.29));
    } else if (style === 'magician') {
      // 礼帽 + 羽毛 + 帽里冒出的兔耳朵
      const hatMat = M('#1a1436', { roughness: 0.7 });
      head.add(mesh(CYL(0.48, 0.5, 0.055, 18), hatMat, 0, 0.28, 0));
      head.add(mesh(CYL(0.285, 0.315, 0.42, 16), hatMat, 0, 0.5, 0));
      head.add(mesh(CYL(0.322, 0.325, 0.09, 16), mAccent, 0, 0.36, 0));
      head.add(mesh(SPH(0.055, 7, 5), mGold, 0.3, 0.37, 0.06));
      const feather = mesh(BOX(0.07, 0.42, 0.04), M('#5fe6ff', { roughness: 0.6 }), 0.4, 0.56, 0.02); feather.rotation.z = -0.5; head.add(feather);
      const feather2 = mesh(BOX(0.055, 0.3, 0.035), mAccent, 0.47, 0.5, 0.0); feather2.rotation.z = -0.8; head.add(feather2);
      [-1, 1].forEach((s) => {
        const ear = mesh(BOX(0.075, 0.34, 0.06), mWhite, s * 0.13, 0.76, -0.02); ear.rotation.z = s * -0.16; head.add(ear);
        const inner = mesh(BOX(0.035, 0.24, 0.03), M('#ffb7cf'), s * 0.14, 0.77, 0.015); inner.rotation.z = s * -0.16; head.add(inner);
      });
    } else if (style === 'knight') {
      // 骑士头盔：露脸半罩 + 护鼻 + 金色盔冠
      const steel = M('#cfd9ec', { metalness: 0.45, roughness: 0.32 });
      const steelDark = M('#8a97b5', { metalness: 0.4, roughness: 0.4 });
      const helm = mesh(SPH(0.365, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), steel, 0, 0.06, -0.02);
      helm.scale.set(1.02, 1.02, 1.02); helm.rotation.x = -0.5; head.add(helm);
      head.add(mesh(CYL(0.36, 0.37, 0.09, 16), steelDark, 0, 0.2, -0.01));
      head.add(mesh(BOX(0.07, 0.26, 0.07), steel, 0, 0.08, 0.335));
      head.add(mesh(BOX(0.075, 0.28, 0.5), mGold, 0, 0.45, -0.02));
      const crestTop = mesh(SPH(0.09, 8, 6), M('#e0473f'), 0, 0.63, 0.2); crestTop.scale.set(0.7, 1.2, 1.7); crestTop.rotation.x = 0.35; head.add(crestTop);
      const crestBack = mesh(SPH(0.09, 8, 6), M('#e0473f'), 0, 0.52, -0.3); crestBack.scale.set(0.7, 1.2, 1.9); crestBack.rotation.x = -0.5; head.add(crestBack);
      [-1, 1].forEach((s) => {
        const earG = mesh(SPH(0.13, 8, 6), steelDark, s * 0.3, 0.0, -0.02); earG.scale.set(0.55, 1.15, 1.0); head.add(earG);
        head.add(mesh(SPH(0.04, 6, 5), mGold, s * 0.35, 0.0, 0.02));
      });
    } else if (style === 'idol') {
      // 舞台耳机 + 麦克风 + 星星发夹 + 小皇冠
      const band = mesh(new THREE.TorusGeometry(0.35, 0.035, 6, 18, Math.PI), mDark, 0, 0.08, 0); head.add(band);
      [-1, 1].forEach((s) => {
        const cup = mesh(CYL(0.1, 0.1, 0.09, 10), mGold, s * 0.345, 0.06, 0); cup.rotation.z = Math.PI / 2; head.add(cup);
        head.add(mesh(SPH(0.055, 7, 5), mAccent, s * 0.4, 0.06, 0));
        const clip = mesh(starGeo(0.075, 0.034, 0.035), mAccent, s * 0.2, 0.27, 0.255); clip.rotation.y = s * 0.3; head.add(clip);
      });
      const micArm = mesh(BOX(0.04, 0.04, 0.34), mDark, -0.33, -0.02, 0.14); micArm.rotation.y = 0.25; head.add(micArm);
      head.add(mesh(SPH(0.055, 7, 5), mDark, -0.28, -0.03, 0.3));
      head.add(mesh(CYL(0.2, 0.22, 0.08, 12), mGold, 0, 0.42, -0.03));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        head.add(mesh(new THREE.ConeGeometry(0.045, 0.12, 5), mGold, Math.cos(a) * 0.18, 0.51, Math.sin(a) * 0.18 - 0.03));
      }
    } else if (style === 'pharaoh') {
      // 法老头巾：蓝金条纹 + 垂肩侧片 + 金蛇
      const clothGold = M('#ffd45c', { metalness: 0.25, roughness: 0.55 });
      const clothBlue = M('#3f8cff', { metalness: 0.2, roughness: 0.6 });
      const topCloth = mesh(SPH(0.37, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), clothBlue, 0, 0.1, -0.03);
      topCloth.scale.set(1.03, 1.0, 1.04); topCloth.rotation.x = -0.42; head.add(topCloth);
      head.add(mesh(BOX(0.6, 0.095, 0.06), clothGold, 0, 0.2, 0.29));
      [-1, 1].forEach((s) => {
        const side = mesh(BOX(0.19, 0.52, 0.26), clothBlue, s * 0.33, -0.02, -0.02); side.rotation.z = s * 0.06; head.add(side);
        for (let k = 0; k < 3; k++) head.add(mesh(BOX(0.2, 0.055, 0.27), clothGold, s * 0.33, 0.14 - k * 0.15, -0.02));
        head.add(mesh(BOX(0.2, 0.5, 0.06), clothGold, s * 0.33, -0.02, 0.1));
        const back = mesh(BOX(0.24, 0.4, 0.14), clothBlue, s * 0.2, 0.0, -0.27); back.rotation.x = -0.15; head.add(back);
      });
      head.add(mesh(BOX(0.07, 0.13, 0.05), clothGold, 0, 0.31, 0.31));
      head.add(mesh(SPH(0.06, 7, 5), clothGold, 0, 0.39, 0.32));
      head.add(mesh(SPH(0.035, 6, 5), M('#e0473f'), 0, 0.4, 0.365));
    } else if (style === 'explorer') {
      // 卡其探险帽
      const khaki = M('#d9c08a', { roughness: 0.88 });
      const helm = mesh(SPH(0.385, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), khaki, 0, 0.13, -0.01); helm.scale.set(1.02, 0.92, 1.04); helm.rotation.x = -0.2; head.add(helm);
      head.add(mesh(CYL(0.46, 0.505, 0.055, 20), mDark, 0, 0.165, 0));
      head.add(mesh(CYL(0.385, 0.39, 0.07, 18), mDark, 0, 0.175, -0.005));
      const badge = mesh(CYL(0.06, 0.06, 0.03, 12), mGold, 0, 0.24, 0.335); badge.rotation.x = Math.PI / 2 - 0.3; head.add(badge);
      head.add(mesh(SPH(0.04, 8, 6), mGold, 0, 0.385, -0.02));
    } else if (style === 'bomber') {
      // 飞行员护目镜推到额头 + 皮带
      const strap = mesh(new THREE.TorusGeometry(0.35, 0.032, 6, 22), mDark, 0, 0.215, -0.01);
      strap.rotation.x = Math.PI / 2 + 0.2; strap.scale.set(1.02, 1, 1.0); head.add(strap);
      [-1, 1].forEach((s) => {
        const lens = mesh(CYL(0.085, 0.085, 0.055, 14), M('#7fd8f0', { metalness: 0.3, roughness: 0.2, emissive: 0x2b6f88, emissiveIntensity: 0.35 }), s * 0.125, 0.245, 0.29);
        lens.rotation.x = Math.PI / 2 - 0.35; head.add(lens);
        const rim = mesh(new THREE.TorusGeometry(0.088, 0.024, 6, 16), mGold, s * 0.125, 0.245, 0.305); rim.rotation.x = -0.35; head.add(rim);
      });
      head.add(mesh(BOX(0.07, 0.035, 0.04), mGold, 0, 0.24, 0.315));
    } else if (style === 'barista') {
      // 咖啡师贝雷帽
      const beret = mesh(SPH(0.365, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mAccent, 0.035, 0.2, -0.02);
      beret.scale.set(1.06, 0.66, 1.06); beret.rotation.x = -0.3; beret.rotation.z = -0.16; head.add(beret);
      const cuff = mesh(CYL(0.335, 0.35, 0.06, 16), mDark, 0.015, 0.225, -0.01); cuff.rotation.x = -0.16; cuff.scale.z = 0.96; head.add(cuff);
      head.add(mesh(SPH(0.045, 8, 6), mDark, 0.075, 0.43, -0.02));
      const bean = mesh(SPH(0.065, 10, 8), mWhite, -0.19, 0.255, 0.24); bean.scale.set(1.2, 0.75, 0.4); bean.rotation.z = 0.4; head.add(bean);
    } else if (style === 'rock') {
      // 摇滚头带 + 星河墨镜
      const bandR = mesh(new THREE.TorusGeometry(0.335, 0.035, 6, 20), mAccent, 0, 0.205, -0.01);
      bandR.rotation.x = Math.PI / 2 + 0.16; bandR.scale.set(1.03, 1, 1.0); head.add(bandR);
      head.add(mesh(BOX(0.075, 0.1, 0.04), mDark, 0, 0.225, 0.325));
      [-1, 1].forEach((s) => {
        const lens = mesh(BOX(0.17, 0.115, 0.045), M('#1b1626', { metalness: 0.4, roughness: 0.2 }), s * 0.118, 0.018, 0.305); lens.rotation.z = -s * 0.06; head.add(lens);
        const glint = mesh(BOX(0.05, 0.025, 0.02), M('#8fe6ff', { metalness: 0.3, roughness: 0.2 }), s * 0.118 - 0.03, 0.05, 0.328); glint.rotation.z = s * 0.4; head.add(glint);
        const arm = mesh(CYL(0.018, 0.018, 0.3, 6), mGold, s * 0.3, 0.025, 0.15); arm.rotation.x = Math.PI / 2; head.add(arm);
      });
      head.add(mesh(BOX(0.09, 0.03, 0.04), mGold, 0, 0.04, 0.32));
    } else if (style === 'penguin') {
      // 企鹅兜帽
      const hood = mesh(SPH(0.375, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mOutfit, 0, 0.07, -0.03);
      hood.scale.set(1.04, 1.0, 1.02); hood.rotation.x = -0.52; head.add(hood);
      const ring = mesh(new THREE.TorusGeometry(0.285, 0.06, 8, 20), mWhite, 0, 0.055, 0.212); ring.scale.set(1.02, 1.08, 1); head.add(ring);
      [-1, 1].forEach((s) => {
        const flipper = mesh(SPH(0.11, 10, 8), mDark, s * 0.395, -0.07, -0.04); flipper.scale.set(0.45, 1.5, 0.9); flipper.rotation.z = s * 0.2; head.add(flipper);
      });
      head.add(mesh(SPH(0.06, 8, 6), mGold, 0, 0.455, 0.02));
    } else if (style === 'panda') {
      // 熊猫兜帽 + 圆耳朵
      const hood = mesh(SPH(0.375, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mAccent, 0, 0.07, -0.03);
      hood.scale.set(1.04, 1.0, 1.02); hood.rotation.x = -0.52; head.add(hood);
      const ring = mesh(new THREE.TorusGeometry(0.285, 0.058, 8, 20), mOutfit, 0, 0.055, 0.212); ring.scale.set(1.02, 1.08, 1); head.add(ring);
      [-1, 1].forEach((s) => {
        head.add(mesh(SPH(0.125, 12, 10), mAccent, s * 0.245, 0.38, -0.03));
        const inner = mesh(SPH(0.07, 10, 8), mDark, s * 0.25, 0.385, 0.02); inner.scale.set(1, 1, 0.5); head.add(inner);
      });
      head.add(mesh(SPH(0.055, 8, 6), mOutfit, 0, 0.46, 0.0));
    } else if (style === 'frog') {
      // 青蛙兜帽 + 头顶大蛙眼
      const hood = mesh(SPH(0.375, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mOutfit, 0, 0.07, -0.03);
      hood.scale.set(1.04, 1.0, 1.02); hood.rotation.x = -0.52; head.add(hood);
      const ring = mesh(new THREE.TorusGeometry(0.285, 0.055, 8, 20), mAccent, 0, 0.055, 0.212); ring.scale.set(1.02, 1.08, 1); head.add(ring);
      [-1, 1].forEach((s) => {
        head.add(mesh(SPH(0.115, 12, 10), mOutfit, s * 0.17, 0.42, 0.03));
        head.add(mesh(SPH(0.085, 12, 10), mWhite, s * 0.17, 0.435, 0.085));
        head.add(mesh(SPH(0.042, 8, 6), mEye, s * 0.17, 0.44, 0.155));
      });
    } else if (style === 'santa') {
      // 圣诞帽
      head.add(mesh(CYL(0.35, 0.365, 0.09, 18), mWhite, 0, 0.235, -0.01));
      const cone = mesh(new THREE.ConeGeometry(0.3, 0.56, 14), mAccent, 0.055, 0.52, -0.055); cone.rotation.z = -0.34; cone.rotation.x = -0.12; head.add(cone);
      head.add(mesh(SPH(0.09, 12, 10), mWhite, 0.235, 0.71, -0.09));
      head.add(mesh(SPH(0.035, 6, 5), mGold, 0, 0.25, 0.345));
    } else if (style === 'lion') {
      // 狮子鬃毛 + 圆耳朵
      const mane = [
        [0, 0.36, -0.06, 0.14], [-0.22, 0.33, -0.04, 0.14], [0.22, 0.33, -0.04, 0.14],
        [-0.34, 0.16, -0.05, 0.135], [0.34, 0.16, -0.05, 0.135], [-0.32, -0.04, -0.06, 0.13], [0.32, -0.04, -0.06, 0.13],
        [-0.22, -0.22, -0.08, 0.125], [0.22, -0.22, -0.08, 0.125], [0, -0.28, -0.08, 0.13],
        [-0.3, 0.22, -0.2, 0.14], [0.3, 0.22, -0.2, 0.14], [0, 0.3, -0.24, 0.15],
      ];
      mane.forEach((p, i) => head.add(mesh(SPH(p[3], 10, 8), i % 3 === 0 ? mDark : mAccent, p[0], p[1], p[2])));
      [-1, 1].forEach((s) => {
        head.add(mesh(SPH(0.095, 10, 8), mAccent, s * 0.215, 0.36, 0.04));
        const earIn = mesh(SPH(0.055, 8, 6), mDark, s * 0.22, 0.365, 0.095); earIn.scale.set(1, 1, 0.5); head.add(earIn);
      });
    } else if (style === 'witch') {
      // 尖顶巫师帽（歪尖 + 星星）
      head.add(mesh(CYL(0.29, 0.315, 0.24, 16), mAccent, 0.01, 0.37, -0.01));
      head.add(mesh(CYL(0.33, 0.47, 0.05, 20), mDark, 0, 0.255, -0.01));
      head.add(mesh(CYL(0.303, 0.312, 0.075, 16), mDark, 0.015, 0.32, -0.008));
      const tipCone = mesh(new THREE.ConeGeometry(0.295, 0.5, 14), mAccent, 0.085, 0.64, -0.03); tipCone.rotation.z = -0.3; tipCone.rotation.x = -0.1; head.add(tipCone);
      head.add(mesh(BOX(0.1, 0.1, 0.04), mGold, 0, 0.32, 0.305));
      head.add(mesh(SPH(0.05, 6, 5), mGold, 0.2, 0.86, -0.05));
      const st = mesh(starGeo(0.07, 0.032, 0.03), mGold, 0.15, 0.45, 0.255); st.rotation.y = 0.3; head.add(st);
    } else if (style === 'detective') {
      // 侦探软呢帽 + 烟斗
      head.add(mesh(CYL(0.44, 0.47, 0.045, 20), mAccent, 0, 0.25, 0));
      head.add(mesh(CYL(0.265, 0.305, 0.24, 16), mAccent, 0, 0.385, 0));
      const dent = mesh(SPH(0.15, 10, 6), mDark, 0, 0.51, 0); dent.scale.set(1.25, 0.25, 0.75); head.add(dent);
      head.add(mesh(CYL(0.305, 0.313, 0.065, 16), mDark, 0, 0.29, 0));
      const bow = mesh(SPH(0.085, 8, 6), mDark, 0, 0.285, -0.31); bow.scale.set(1.5, 0.6, 0.5); head.add(bow);
      const pipe = mesh(CYL(0.022, 0.022, 0.26, 6), mDark, 0.19, -0.135, 0.36); pipe.rotation.z = -1.15; pipe.rotation.y = 0.35; head.add(pipe);
      head.add(mesh(SPH(0.05, 8, 6), mDark, 0.305, -0.135, 0.375));
    } else if (style === 'samurai') {
      // 武士兜 + 金色前立
      const helm = mesh(SPH(0.375, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mOutfit, 0, 0.08, -0.02);
      helm.scale.set(1.04, 1.0, 1.03); helm.rotation.x = -0.56; head.add(helm);
      const visor = mesh(CYL(0.365, 0.42, 0.055, 18), mAccent, 0, 0.205, 0.035); visor.rotation.x = 0.16; head.add(visor);
      const crest = mesh(new THREE.TorusGeometry(0.175, 0.032, 6, 18, Math.PI), mGold, 0, 0.36, 0.27); crest.rotation.x = -0.25; head.add(crest);
      [-1, 1].forEach((s) => {
        const flap = mesh(SPH(0.13, 10, 8), mAccent, s * 0.36, 0.09, 0.08); flap.scale.set(0.5, 1.1, 0.85); flap.rotation.y = s * 0.5; head.add(flap);
        head.add(mesh(SPH(0.045, 6, 5), mGold, s * 0.13, 0.36, 0.32));
      });
    } else if (style === 'sunflower') {
      // 向日葵花环
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const petal = mesh(SPH(0.105, 10, 8), i % 2 ? mAccent : M('#ffe27a'), Math.cos(a) * 0.36, 0.27 + 0.035, Math.sin(a) * 0.33 - 0.01);
        petal.scale.set(1.25, 0.32, 0.62); petal.rotation.y = -a + Math.PI / 2; petal.rotation.z = 0.22; head.add(petal);
      }
      const bandS = mesh(new THREE.TorusGeometry(0.325, 0.03, 6, 20), mDark, 0, 0.235, -0.01); bandS.rotation.x = Math.PI / 2 + 0.12; bandS.scale.set(1.02, 1, 1); head.add(bandS);
    } else if (style === 'devil') {
      // 恶魔角 + 额带
      const bandD = mesh(new THREE.TorusGeometry(0.33, 0.032, 6, 20), mDark, 0, 0.22, -0.01); bandD.rotation.x = Math.PI / 2 + 0.16; bandD.scale.set(1.02, 1, 1); head.add(bandD);
      [-1, 1].forEach((s) => {
        const horn = mesh(new THREE.ConeGeometry(0.08, 0.3, 10), mAccent, s * 0.205, 0.45, -0.01); horn.rotation.z = -s * 0.42; horn.rotation.x = -0.12; head.add(horn);
        head.add(mesh(SPH(0.075, 8, 6), mAccent, s * 0.175, 0.345, -0.01));
      });
      head.add(mesh(SPH(0.05, 8, 6), mGold, 0, 0.22, 0.335));
      const tailTip = mesh(new THREE.ConeGeometry(0.06, 0.16, 8), mAccent, 0, -0.34, -0.34); tailTip.rotation.x = 2.4; head.add(tailTip);
    } else if (style === 'angel') {
      // 金色光环 + 羽毛
      const halo = mesh(new THREE.TorusGeometry(0.22, 0.038, 8, 24), mGold, 0, 0.56, -0.02); halo.rotation.x = Math.PI / 2 - 0.16; head.add(halo);
      [-1, 1].forEach((s) => {
        const wing = mesh(SPH(0.13, 10, 8), mWhite, s * 0.34, 0.27, -0.02); wing.scale.set(0.55, 1.2, 0.45); wing.rotation.z = s * -0.6; wing.rotation.y = s * 0.4; head.add(wing);
        head.add(mesh(SPH(0.03, 6, 5), mGold, s * 0.2, 0.36, 0.2));
      });
    } else if (style === 'snow') {
      // 雪花毛线帽
      const dome = mesh(SPH(0.365, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mOutfit, 0, 0.09, -0.02);
      dome.scale.set(1.03, 1.02, 0.98); dome.rotation.x = -0.5; head.add(dome);
      const cuffS = mesh(CYL(0.36, 0.37, 0.11, 18), mWhite, 0, 0.175, -0.005); cuffS.scale.z = 0.96; head.add(cuffS);
      head.add(mesh(SPH(0.095, 12, 10), mWhite, 0, 0.425, -0.06));
      const flake = mesh(starGeo(0.075, 0.034, 0.03), mWhite, 0, 0.18, 0.345); head.add(flake);
      [-1, 1].forEach((s) => head.add(mesh(SPH(0.022, 6, 5), M('#bfe6ff'), s * 0.14, 0.2, 0.33)));
    } else if (style === 'butterfly') {
      // 蝴蝶发箍 + 触角
      const bandB = mesh(new THREE.TorusGeometry(0.345, 0.028, 6, 22, Math.PI), mAccent, 0, 0.07, -0.01); bandB.rotation.x = 0.12; head.add(bandB);
      [-1, 1].forEach((s) => {
        const w1 = mesh(SPH(0.155, 12, 10), mAccent, s * 0.3, 0.34, -0.03); w1.scale.set(0.95, 1.15, 0.22); w1.rotation.z = s * -0.45; w1.rotation.y = s * 0.35; head.add(w1);
        const w2 = mesh(SPH(0.105, 10, 8), mDark, s * 0.32, 0.15, -0.03); w2.scale.set(0.9, 0.95, 0.2); w2.rotation.z = s * 0.35; w2.rotation.y = s * 0.35; head.add(w2);
        const spot1 = mesh(SPH(0.06, 8, 6), mTrim, s * 0.33, 0.36, 0.015); spot1.scale.set(1, 1, 0.2); spot1.rotation.z = s * -0.45; head.add(spot1);
        const ant = mesh(CYL(0.014, 0.018, 0.24, 6), mDark, s * 0.1, 0.48, 0.02); ant.rotation.z = -s * 0.3; ant.rotation.x = -0.15; head.add(ant);
        head.add(mesh(SPH(0.036, 6, 5), mGold, s * 0.145, 0.595, 0.0));
      });
    } else if (style === 'dragon') {
      // 龙角 + 金色鳞片额环 + 背刺
      const bandG = mesh(new THREE.TorusGeometry(0.33, 0.034, 6, 20), mGold, 0, 0.215, -0.01); bandG.rotation.x = Math.PI / 2 + 0.16; bandG.scale.set(1.02, 1, 1); head.add(bandG);
      [-1, 1].forEach((s) => {
        const horn = mesh(new THREE.ConeGeometry(0.075, 0.32, 8), mAccent, s * 0.19, 0.46, -0.025); horn.rotation.z = -s * 0.3; horn.rotation.x = -0.22; head.add(horn);
        head.add(mesh(SPH(0.07, 8, 6), mAccent, s * 0.165, 0.345, -0.02));
        const earFin = mesh(SPH(0.09, 8, 6), mAccent, s * 0.36, 0.13, -0.03); earFin.scale.set(0.45, 1.0, 0.8); earFin.rotation.z = s * -0.4; head.add(earFin);
      });
      [[0, 0.36, -0.3, 0.2, -0.9], [0, 0.24, -0.39, 0.18, -1.25], [0, 0.06, -0.4, 0.16, -1.6]].forEach((p) => {
        const sp = mesh(new THREE.ConeGeometry(0.07, p[3], 6), mAccent, p[0], p[1], p[2]); sp.rotation.x = p[4]; head.add(sp);
      });
    } else if (style === 'robot') {
      // 机械耳机 + 天线
      const bandR2 = mesh(new THREE.TorusGeometry(0.35, 0.04, 6, 22, Math.PI), mDark, 0, 0.075, -0.01); bandR2.rotation.x = 0.1; head.add(bandR2);
      [-1, 1].forEach((s) => {
        const cup = mesh(CYL(0.115, 0.115, 0.095, 14), mAccent, s * 0.355, 0.055, 0); cup.rotation.z = Math.PI / 2; head.add(cup);
        head.add(mesh(SPH(0.05, 8, 6), mGold, s * 0.41, 0.055, 0));
        head.add(mesh(SPH(0.03, 6, 5), mDark, s * 0.41, 0.11, 0.055));
      });
      const ant = mesh(CYL(0.022, 0.022, 0.24, 8), mDark, 0.12, 0.49, -0.01); ant.rotation.z = -0.18; head.add(ant);
      head.add(mesh(SPH(0.055, 10, 8), M('#ff5a5f', { emissive: 0xff3f45, emissiveIntensity: 0.9 }), 0.14, 0.615, -0.01));
      const lamp = mesh(BOX(0.1, 0.05, 0.04), mAccent, -0.13, 0.27, 0.3); lamp.rotation.x = -0.2; head.add(lamp);
    } else if (style === 'kimono') {
      // 樱花发簪
      head.add(mesh(CYL(0.355, 0.36, 0.075, 16), mAccent, 0, 0.2, -0.01));
      const stick = mesh(CYL(0.022, 0.022, 0.44, 6), mGold, 0.24, 0.45, -0.05); stick.rotation.z = -0.5; head.add(stick);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const pt = mesh(SPH(0.085, 8, 6), i % 2 ? mWhite : M('#ffb7d0'), 0.36 + Math.cos(a) * 0.085, 0.56 + Math.sin(a) * 0.085, -0.02);
        pt.scale.set(1, 1, 0.5); head.add(pt);
      }
      head.add(mesh(SPH(0.05, 6, 5), mGold, 0.36, 0.56, 0.01));
      const ribbonK = mesh(BOX(0.055, 0.3, 0.03), mAccent, 0.3, 0.34, -0.24); ribbonK.rotation.x = 0.35; ribbonK.rotation.z = 0.2; head.add(ribbonK);
    } else if (style === 'pilot') {
      // 机长帽
      head.add(mesh(CYL(0.37, 0.39, 0.11, 16), mDark, 0, 0.24, 0.01));
      const topP = mesh(CYL(0.42, 0.36, 0.2, 16), mWhite, 0, 0.36, 0.0); topP.scale.set(1.06, 1, 1.04); head.add(topP);
      head.add(mesh(BOX(0.6, 0.055, 0.32), mDark, 0, 0.225, 0.34));
      head.add(mesh(CYL(0.395, 0.395, 0.035, 16), mGold, 0, 0.265, 0.01));
      head.add(mesh(starGeo(0.095, 0.042, 0.04), mGold, 0, 0.34, 0.39));
      [-1, 1].forEach((s) => { const wg = mesh(BOX(0.14, 0.04, 0.04), mGold, s * 0.1, 0.27, 0.385); wg.rotation.z = s * 0.25; head.add(wg); });
    } else if (style === 'street') {
      // 荧光发带 + 墨镜
      head.add(mesh(CYL(0.35, 0.36, 0.09, 18), mAccent, 0, 0.22, 0));
      const bw = mesh(BOX(0.05, 0.22, 0.035), mRed, -0.2, 0.05, -0.36); bw.rotation.x = 0.5; bw.rotation.z = 0.25; head.add(bw);
      head.add(mesh(BOX(0.56, 0.035, 0.04), mDark, 0, 0.085, 0.315));
      [-1, 1].forEach((s) => { const lens = mesh(SPH(0.115, 10, 8), mDark, s * 0.135, 0.04, 0.305); lens.scale.set(1.15, 0.82, 0.32); head.add(lens); });
    } else if (style === 'kungfu') {
      // 红头带 + 飘带
      head.add(mesh(CYL(0.345, 0.35, 0.1, 18), mAccent, 0, 0.21, 0));
      const t1 = mesh(BOX(0.07, 0.3, 0.04), mAccent, -0.07, 0.0, -0.36); t1.rotation.x = 0.5; t1.rotation.z = 0.2; head.add(t1);
      const t2 = mesh(BOX(0.065, 0.24, 0.04), mAccent, 0.07, 0.02, -0.35); t2.rotation.x = 0.45; t2.rotation.z = -0.2; head.add(t2);
      head.add(mesh(SPH(0.07, 8, 6), mAccent, 0, 0.21, 0.34));
      head.add(mesh(SPH(0.035, 6, 5), mGold, 0, 0.21, 0.37));
    } else if (style === 'hiker') {
      // 毛线帽 + 护目镜
      const domeH = mesh(SPH(0.375, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mOutfit, 0, 0.1, -0.02); domeH.scale.set(1.04, 1.02, 0.98); domeH.rotation.x = -0.52; head.add(domeH);
      head.add(mesh(CYL(0.37, 0.38, 0.12, 18), mDark, 0, 0.17, -0.005));
      head.add(mesh(SPH(0.09, 10, 8), mAccent, 0, 0.45, -0.06));
      head.add(mesh(CYL(0.39, 0.39, 0.06, 18), mDark, 0, 0.29, -0.01));
      const mLensH = M('#bfe6ff', { emissive: 0x6fc9ff, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.15 });
      [-1, 1].forEach((s) => {
        const gl = mesh(CYL(0.1, 0.1, 0.07, 12), mLensH, s * 0.14, 0.3, 0.345); gl.rotation.x = Math.PI / 2 - 0.3; head.add(gl);
        const rim = mesh(CYL(0.115, 0.115, 0.05, 12), mGold, s * 0.14, 0.292, 0.33); rim.rotation.x = Math.PI / 2 - 0.3; head.add(rim);
      });
    } else if (style === 'mermaid') {
      // 贝壳王冠 + 海星发饰
      [-1, 1].forEach((s) => {
        for (let i = 0; i < 3; i++) {
          const sh = mesh(SPH(0.09 - i * 0.012, 8, 6), i === 1 ? mWhite : mAccent, s * (0.08 + i * 0.09), 0.36 - i * 0.045, 0.04 + i * 0.03);
          sh.scale.set(0.75, 1.35, 0.5); sh.rotation.z = s * (0.2 + i * 0.3); head.add(sh);
        }
      });
      const stM = mesh(starGeo(0.1, 0.045, 0.045), mAccent, 0.3, 0.31, 0.14); stM.rotation.z = 0.3; head.add(stM);
      head.add(mesh(SPH(0.06, 8, 6), mGold, 0, 0.36, 0.12));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; head.add(mesh(SPH(0.035, 6, 5), mWhite, Math.cos(a) * 0.24, 0.27, 0.24 + Math.sin(a) * 0.06)); }
    } else if (style === 'valkyrie') {
      // 带翼金冠
      head.add(mesh(CYL(0.34, 0.35, 0.075, 18), mGold, 0, 0.28, -0.01));
      [-1, 1].forEach((s) => {
        head.add(mesh(SPH(0.055, 8, 6), M('#7fe6ff', { emissive: 0x3fc9ff, emissiveIntensity: 0.6 }), s * 0.14, 0.3, 0.3));
        for (let i = 0; i < 3; i++) {
          const fe = mesh(SPH(0.14 - i * 0.02, 8, 6), mWhite, s * (0.38 + i * 0.06), 0.42 + i * 0.1, 0.0);
          fe.scale.set(1.0, 0.42, 0.3); fe.rotation.z = s * (0.2 + i * 0.55); head.add(fe);
        }
      });
      head.add(mesh(new THREE.ConeGeometry(0.06, 0.22, 6), mGold, 0, 0.42, 0.06));
    } else if (style === 'steampunk') {
      // 黄铜护目镜礼帽
      head.add(mesh(CYL(0.46, 0.48, 0.055, 16), mDark, 0, 0.27, 0));
      head.add(mesh(CYL(0.28, 0.31, 0.34, 14), mDark, 0, 0.47, 0));
      head.add(mesh(CYL(0.315, 0.315, 0.045, 14), mDark, 0, 0.645, 0));
      head.add(mesh(CYL(0.315, 0.318, 0.08, 14), mAccent, 0, 0.32, 0));
      [-1, 1].forEach((s) => {
        const gl = mesh(CYL(0.105, 0.105, 0.07, 12), mAccent, s * 0.125, 0.335, 0.3); gl.rotation.x = Math.PI / 2 - 0.25; head.add(gl);
        const ln = mesh(CYL(0.075, 0.075, 0.085, 12), M('#bfe6ff', { emissive: 0x6fc9ff, emissiveIntensity: 0.4 }), s * 0.125, 0.34, 0.315); ln.rotation.x = Math.PI / 2 - 0.25; head.add(ln);
        const hp = mesh(SPH(0.075, 8, 6), mGold, s * 0.39, 0.06, 0); hp.scale.set(0.6, 1, 1); head.add(hp);
      });
      const gearH = mesh(CYL(0.075, 0.075, 0.045, 10), mGold, 0.17, 0.32, 0.3); gearH.rotation.x = Math.PI / 2 - 0.25; head.add(gearH);
    } else if (style === 'frost') {
      // 冰晶王冠
      for (let i = 0; i < 7; i++) {
        const a = -0.9 + i * 0.3;
        const hgt = 0.2 + (i % 2 === 0 ? 0.14 : 0) + (i === 3 ? 0.16 : 0);
        const cr = mesh(new THREE.ConeGeometry(0.065, hgt, 6), M('#dff6ff', { emissive: 0x7fd8ff, emissiveIntensity: 0.5 }), Math.sin(a) * 0.3, 0.3 + hgt * 0.42, Math.cos(a) * 0.26 - 0.02);
        cr.rotation.x = Math.cos(a) * 0.28; cr.rotation.z = -Math.sin(a) * 0.3; head.add(cr);
      }
      head.add(mesh(CYL(0.33, 0.35, 0.075, 16), mAccent, 0, 0.255, -0.01));
      head.add(mesh(SPH(0.07, 8, 6), M('#ff8fd0', { emissive: 0xd04f9a, emissiveIntensity: 0.55 }), 0, 0.29, 0.31));
    } else if (style === 'legend') {
      // 新月礼帽
      head.add(mesh(CYL(0.47, 0.49, 0.055, 16), mOutfit, 0, 0.27, -0.01));
      head.add(mesh(CYL(0.3, 0.3, 0.36, 14), mOutfit, 0, 0.48, -0.01));
      head.add(mesh(CYL(0.305, 0.305, 0.07, 14), mAccent, 0, 0.33, -0.01));
      const cres = mesh(new THREE.TorusGeometry(0.115, 0.035, 6, 16, Math.PI * 1.45), mAccent, 0, 0.4, 0.28); cres.rotation.z = 0.8; head.add(cres);
      head.add(mesh(starGeo(0.07, 0.032, 0.035), mGold, 0.14, 0.52, 0.24));
      head.add(mesh(starGeo(0.05, 0.024, 0.03), mWhite, -0.16, 0.6, 0.2));
      head.add(mesh(SPH(0.055, 8, 6), M('#8fd3ff', { emissive: 0x4f9fef, emissiveIntensity: 0.55 }), 0, 0.33, 0.3));
    }

    g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    g.userData = {
      cfg, rig: true, kind: 'thief',
      legL, legR, armL, armR, upper, head, torso,
    };
    return g;
  };

  // ============ 警察 ============
  TH.buildPolice = function () {
    const mSkin = M('#f0bd92'), mBlue = M('#315fae'), mBlueDark = M('#1f3f7d'), mNavy = M('#1c2c52');
    const mShoe = M('#1b1a26'), mGold = M('#ffd45c', { metalness: 0.35, roughness: 0.4 }), mWhite = M('#fff7e8'), mEye = M('#1d1830');
    const mStache = M('#4a2f22');
    const g = new THREE.Group();
    const legL = new THREE.Group(), legR = new THREE.Group();
    legL.position.set(-0.18, 0.74, 0); legR.position.set(0.18, 0.74, 0);
    [legL, legR].forEach((leg) => {
      leg.add(mesh(BOX(0.24, 0.58, 0.28), mNavy, 0, -0.3, 0));
      leg.add(mesh(BOX(0.27, 0.17, 0.4), mShoe, 0, -0.62, 0.06));
    });
    g.add(legL, legR);
    const upper = new THREE.Group(); g.add(upper);
    upper.add(mesh(BOX(0.66, 0.2, 0.38), mNavy, 0, 0.8, 0));
    const torso = mesh(BOX(0.72, 0.64, 0.42), mBlue, 0, 1.16, 0); upper.add(torso);
    upper.add(mesh(BOX(0.74, 0.1, 0.44), mShoe, 0, 0.9, 0)); // 腰带
    upper.add(mesh(BOX(0.16, 0.13, 0.05), mGold, 0, 0.9, 0.23));
    upper.add(mesh(BOX(0.55, 0.045, 0.02), mGold, 0, 1.3, -0.21)); // 背后反光条
    upper.add(mesh(BOX(0.14, 0.16, 0.05), mGold, -0.19, 1.3, 0.22)); // 警徽
    upper.add(mesh(BOX(0.16, 0.1, 0.05), mBlueDark, 0.2, 1.22, 0.22)); // 名牌
    upper.add(mesh(BOX(0.11, 0.18, 0.1), mShoe, 0.36, 1.32, 0.12)); // 对讲机
    upper.add(mesh(BOX(0.03, 0.16, 0.03), mWhite, 0.39, 1.47, 0.12));
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-0.45, 1.4, 0); armR.position.set(0.45, 1.4, 0);
    [armL, armR].forEach((arm) => {
      arm.add(mesh(BOX(0.2, 0.52, 0.25), mBlue, 0, -0.25, 0));
      arm.add(mesh(BOX(0.22, 0.1, 0.27), mBlueDark, 0, -0.48, 0));
      arm.add(mesh(SPH(0.115, 8, 6), mSkin, 0, -0.59, 0));
    });
    // 警棍拿在右手
    const baton = mesh(CYL(0.035, 0.045, 0.5, 6), mShoe, 0, -0.72, 0.22);
    baton.rotation.x = 1.15; armR.add(baton);
    upper.add(armL, armR);
    const head = new THREE.Group(); head.position.set(0, 1.76, 0); upper.add(head);
    head.add(mesh(CYL(0.16, 0.18, 0.14, 10), mSkin, 0, -0.36, 0));
    const skull = mesh(SPH(0.33, 12, 9), mSkin, 0, 0, 0); skull.scale.set(1.06, 0.96, 0.96); head.add(skull);
    head.add(mesh(SPH(0.08, 8, 6), mSkin, -0.33, -0.02, 0)); head.add(mesh(SPH(0.08, 8, 6), mSkin, 0.33, -0.02, 0));
    // 眼睛（严肃）
    [-1, 1].forEach((s) => {
      const ew = mesh(BOX(0.1, 0.09, 0.035), mWhite, s * 0.12, 0.035, 0.3); ew.castShadow = false; head.add(ew);
      const ep = mesh(BOX(0.05, 0.065, 0.03), mEye, s * 0.12, 0.03, 0.32); ep.castShadow = false; head.add(ep);
      const br = mesh(BOX(0.14, 0.04, 0.04), mStache, s * 0.125, 0.125, 0.3); br.rotation.z = s * -0.25; br.castShadow = false; head.add(br);
    });
    head.add(mesh(BOX(0.07, 0.07, 0.08), M('#dc9f75'), 0, -0.04, 0.33));
    // 大胡子
    head.add(mesh(BOX(0.12, 0.055, 0.05), mStache, -0.085, -0.12, 0.32));
    head.add(mesh(BOX(0.12, 0.055, 0.05), mStache, 0.085, -0.12, 0.32));
    head.add(mesh(BOX(0.1, 0.06, 0.06), mStache, 0, -0.15, 0.335));
    // 警帽
    head.add(mesh(CYL(0.36, 0.34, 0.1, 12), mBlueDark, 0, 0.25, 0.02));
    head.add(mesh(CYL(0.4, 0.37, 0.09, 12), mBlue, 0, 0.22, 0.02));
    const capTop = mesh(CYL(0.41, 0.36, 0.2, 12), mBlue, 0, 0.35, 0.0); head.add(capTop);
    head.add(mesh(BOX(0.66, 0.06, 0.34), mBlueDark, 0, 0.235, 0.36)); // 帽舌
    head.add(mesh(BOX(0.15, 0.15, 0.05), mGold, 0, 0.3, 0.37)); // 帽徽
    head.add(mesh(SPH(0.06, 6, 5), mGold, 0, 0.46, 0));
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.userData = { rig: true, kind: 'police', legL, legR, armL, armR, upper, head, torso, baton };
    return g;
  };

  // 跑步 / 待机 / 被抓 动画
  TH.animateRig = function (rig, mode, t, strength) {
    const u = rig.userData;
    strength = strength === undefined ? 1 : strength;
    if (!u || !u.rig) return 0;
    if (mode === 'run') {
      const s = Math.sin(t * 12) * 0.95 * strength;
      u.legL.rotation.x = s;
      u.legR.rotation.x = -s;
      u.armL.rotation.x = -s * 0.85;
      u.armR.rotation.x = s * 0.85;
      u.armL.rotation.z = -0.08; u.armR.rotation.z = 0.08;
      u.upper.rotation.x = 0.14 * strength;
      u.upper.rotation.z = Math.sin(t * 6) * 0.035 * strength;
      u.head.rotation.x = -0.08 * strength;
      return Math.abs(Math.sin(t * 12)) * 0.055;
    }
    if (mode === 'caught') {
      u.legL.rotation.x = 0.15; u.legR.rotation.x = -0.15;
      u.armL.rotation.x = -2.5; u.armR.rotation.x = -2.5;
      u.armL.rotation.z = 0.35; u.armR.rotation.z = -0.35;
      u.upper.rotation.x = -0.06; u.upper.rotation.z = Math.sin(t * 22) * 0.05;
      u.head.rotation.x = 0.05;
      return Math.abs(Math.sin(t * 16)) * 0.04;
    }
    if (mode === 'cheer') {
      const b = Math.abs(Math.sin(t * 5));
      u.legL.rotation.x = 0; u.legR.rotation.x = 0;
      u.armL.rotation.x = -2.2 - b * 0.3; u.armR.rotation.x = -2.2 - (1 - b) * 0.3;
      u.armL.rotation.z = 0.28; u.armR.rotation.z = -0.28;
      u.upper.rotation.x = 0.02; u.upper.rotation.z = 0;
      u.head.rotation.x = -0.06;
      return b * 0.05;
    }
    if (mode === 'sit') {
      u.legL.rotation.x = -1.42; u.legR.rotation.x = -1.42;
      u.armL.rotation.x = -0.5 + Math.sin(t * 2) * 0.04; u.armR.rotation.x = -0.5 - Math.sin(t * 2) * 0.04;
      u.armL.rotation.z = -0.06; u.armR.rotation.z = 0.06;
      u.upper.rotation.x = 0.06; u.upper.rotation.z = 0;
      u.head.rotation.x = -0.04 + Math.sin(t * 1.3) * 0.03; u.head.rotation.y = Math.sin(t * 0.7) * 0.16;
      return 0;
    }
    if (mode === 'fish') {
      u.legL.rotation.x = -1.42; u.legR.rotation.x = -1.42;
      u.armL.rotation.x = -0.95; u.armR.rotation.x = -0.85 + Math.sin(t * 1.7) * 0.05;
      u.armL.rotation.z = -0.1; u.armR.rotation.z = 0.1;
      u.upper.rotation.x = 0.16 + Math.sin(t * 1.3) * 0.02; u.upper.rotation.z = 0;
      u.head.rotation.x = -0.1; u.head.rotation.y = Math.sin(t * 0.8) * 0.08;
      return 0;
    }
    if (mode === 'ride') {
      // 骑车：身体前倾，双手扶把，双腿交替踩踏（t 为踩踏相位）
      const s = Math.sin(t * 10);
      u.legL.rotation.x = -0.55 + s * 0.42;
      u.legR.rotation.x = -0.55 - s * 0.42;
      u.armL.rotation.x = -1.05; u.armR.rotation.x = -1.05;
      u.armL.rotation.z = -0.06; u.armR.rotation.z = 0.06;
      u.upper.rotation.x = 0.26 + Math.sin(t * 5) * 0.02; u.upper.rotation.z = Math.sin(t * 5) * 0.03;
      u.head.rotation.x = -0.2; u.head.rotation.y = 0;
      return 0;
    }
    if (mode === 'pick') {
      // 摘菜：t 0..1，先弯腰下探伸手，再直起把作物拔起举到身前
      const tt = TH.clamp(typeof strength === 'number' ? strength : 0, 0, 1);
      const down = tt < 0.55 ? tt / 0.55 : 1 - (tt - 0.55) / 0.45;
      const up = tt < 0.55 ? 0 : (tt - 0.55) / 0.45;
      const bend = Math.sin(down * Math.PI * 0.5);
      u.legL.rotation.x = -0.35 * bend; u.legR.rotation.x = -0.35 * bend;
      u.upper.rotation.x = 0.95 * bend + 0.1 * up;
      u.upper.rotation.z = Math.sin(tt * 14) * 0.04 * bend;
      u.armL.rotation.x = -1.25 * bend - 1.5 * up; u.armR.rotation.x = -1.15 * bend - 1.5 * up;
      u.armL.rotation.z = -0.14 - 0.1 * bend; u.armR.rotation.z = 0.14 + 0.1 * bend;
      u.head.rotation.x = 0.35 * bend - 0.1 * up; u.head.rotation.y = 0;
      return -0.1 * bend;
    }
    // idle
    const b = Math.sin(t * 2.2) * 0.5 + 0.5;
    u.legL.rotation.x = 0; u.legR.rotation.x = 0;
    u.armL.rotation.x = Math.sin(t * 2.2) * 0.06;
    u.armR.rotation.x = -Math.sin(t * 2.2) * 0.06;
    u.armL.rotation.z = -0.1 - b * 0.03; u.armR.rotation.z = 0.1 + b * 0.03;
    u.upper.rotation.x = 0.015 * b; u.upper.rotation.z = 0;
    u.head.rotation.x = -0.03; u.head.rotation.y = Math.sin(t * 0.9) * 0.12;
    return 0;
  };

  // ============ 入档舞台（选容貌时的 3D 预览） ============
  TH.AvatarStage = (function () {
    let renderer, scene, camera, holder, rig, cfg, t = 0, ring, glow, particles = [], inited = false;
    let pinnedYaw = null, closeUp = false;

    function backdropTexture() {
      const cv = document.createElement('canvas'); cv.width = 900; cv.height = 560;
      const c = cv.getContext('2d');
      const g = c.createLinearGradient(0, 0, 0, 560);
      g.addColorStop(0, '#eaf6ff'); g.addColorStop(0.55, '#ffeef6'); g.addColorStop(1, '#fff4d8');
      c.fillStyle = g; c.fillRect(0, 0, 900, 560);
      // 柔光光带
      c.save(); c.translate(330, 250);
      for (let i = 0; i < 14; i++) {
        c.rotate(Math.PI * 2 / 14);
        c.fillStyle = i % 2 ? 'rgba(255,205,120,.15)' : 'rgba(130,215,255,.14)';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(760, -70); c.lineTo(760, 70); c.closePath(); c.fill();
      }
      c.restore();
      // 像素星点
      const rnd = (() => { let s = 77; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
      for (let i = 0; i < 90; i++) {
        c.fillStyle = ['#ffcf6b', '#7fd3f7', '#ff9ec7', '#ffffff'][Math.floor(rnd() * 4)];
        const s = rnd() < 0.25 ? 6 : 3;
        c.fillRect(Math.floor(rnd() * 900 / 3) * 3, Math.floor(rnd() * 400 / 3) * 3, s, s);
      }
      // 背景大面具
      c.fillStyle = 'rgba(120,100,200,.16)';
      c.fillRect(230, 190, 200, 84); c.fillRect(190, 212, 60, 44); c.fillRect(410, 212, 60, 44);
      c.fillStyle = 'rgba(255,190,90,.36)'; c.fillRect(268, 212, 40, 34); c.fillRect(352, 212, 40, 34);
      // 像素城市天际线
      for (let i = 0; i < 18; i++) {
        const w = 34 + Math.floor(rnd() * 40), h = 50 + Math.floor(rnd() * 120), x = i * 52 - 10, y = 500 - h;
        c.fillStyle = '#e5defc'; c.fillRect(x, y, w, h + 60);
        c.fillStyle = '#f7f2ff'; c.fillRect(x, y, w, 8);
        for (let wy = y + 18; wy < 480; wy += 24) for (let wx = x + 8; wx < x + w - 8; wx += 18) {
          if (rnd() < 0.35) { c.fillStyle = rnd() < 0.5 ? '#ffd373' : '#9ad9ff'; c.fillRect(wx, wy, 8, 10); }
        }
      }
      // 地面
      c.fillStyle = '#f8e3ec'; c.fillRect(0, 498, 900, 62);
      c.fillStyle = '#ffd0e0'; c.fillRect(0, 498, 900, 6);
      const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
    }

    function init(r) {
      if (inited) return;
      inited = true;
      renderer = r;
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf3f7ff);
      camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 80);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xffe3ec, 0.95));
      const key = new THREE.DirectionalLight(0xfff0d2, 1.12);
      key.position.set(3.5, 6, 4.5); key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 1; key.shadow.camera.far = 20;
      key.shadow.camera.left = -3; key.shadow.camera.right = 3; key.shadow.camera.top = 5; key.shadow.camera.bottom = -1;
      scene.add(key);
      const rim = new THREE.PointLight(0x8fdcff, 0.55, 12); rim.position.set(-3.2, 2.4, 1.8); scene.add(rim);
      const warm = new THREE.PointLight(0xffa45c, 0.45, 12); warm.position.set(3.2, 1.6, -1.6); scene.add(warm);

      const wall = new THREE.Mesh(new THREE.PlaneGeometry(17, 9.5), new THREE.MeshBasicMaterial({ map: backdropTexture() }));
      wall.position.set(0, 2.6, -4.2); scene.add(wall);

      // 舞台底座
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.3, 24), TH.colorMat('#fff2df', { roughness: 0.7 }));
      ped.position.y = 0.15; ped.receiveShadow = true; ped.castShadow = true; scene.add(ped);
      const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.3, 0.07, 24), TH.colorMat('#ffe6c4', { roughness: 0.6 }));
      pedTop.position.y = 0.32; pedTop.receiveShadow = true; scene.add(pedTop);
      ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.055, 8, 36), TH.colorMat('#ffd45c', { emissive: 0xffb020, emissiveIntensity: 0.45, roughness: 0.4 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.335; scene.add(ring);
      glow = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), new THREE.MeshBasicMaterial({ color: 0xffd45c, transparent: true, opacity: 0.16, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = 0.345; scene.add(glow);

      holder = new THREE.Group(); holder.position.y = 0.36; scene.add(holder);
      // 漂浮像素块
      for (let i = 0; i < 14; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: [0xffd45c, 0x7fe0ff, 0xff8fb3, 0xffffff][i % 4], transparent: true, opacity: 0.85 }));
        m.userData = { a: Math.random() * Math.PI * 2, r: 2.4 + Math.random() * 2.2, y: 0.8 + Math.random() * 3, sp: 0.25 + Math.random() * 0.4 };
        scene.add(m); particles.push(m);
      }
      setAvatar(TH.defaultAvatar());
      resize(window.innerWidth, window.innerHeight);
    }

    function setAvatar(c) {
      cfg = TH.resolveAvatar(c);
      if (!holder) return;
      if (rig) holder.remove(rig);
      rig = TH.buildThief(cfg);
      rig.position.y = 0;
      holder.add(rig);
      const accent = new THREE.Color(cfg.outfit.color);
      ring.material.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.35);
      ring.material.emissive.copy(accent);
      glow.material.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.3);
    }

    function resize(w, h) {
      if (!camera) return;
      camera.aspect = w / h;
      if (closeUp) {
        camera.position.set(0, 2.02, 2.3); camera.lookAt(0, 1.98, 0);
      } else if (w / h < 1.05) {
        // 竖屏：把舞台整体移到屏幕上方，给下方的造型/衣橱面板让出位置
        camera.position.set(0.0, 2.35, 11.9); camera.lookAt(0, -0.35, 0);
      } else {
        camera.position.set(1.9, 1.8, 5.6); camera.lookAt(1.02, 1.12, 0);
      }
      camera.updateProjectionMatrix();
    }

    function update(dt) {
      if (!inited) return;
      t += dt;
      if (rig) {
        const bob = TH.animateRig(rig, 'idle', t, 1);
        rig.position.y = bob;
        holder.rotation.y = pinnedYaw !== null ? pinnedYaw : (Math.sin(t * 0.62) * 0.72 + 0.1);
      }
      ring.rotation.z += dt * 0.35;
      glow.material.opacity = 0.13 + Math.sin(t * 2) * 0.04;
      particles.forEach((m) => {
        const u = m.userData; const a = u.a + t * u.sp * 0.35;
        m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 0.9 + u.a) * 0.25, Math.sin(a) * u.r * 0.6 - 1.2);
        m.rotation.x += dt * 0.8; m.rotation.y += dt * 0.6;
      });
    }

    function render() { if (inited) renderer.render(scene, camera); }

    return {
      init, setAvatar, resize, update, render, get rig() { return rig; },
      debug: {
        pin(yaw) { pinnedYaw = (yaw === undefined || yaw === null) ? null : yaw; },
        face(on) { closeUp = !!on; resize(window.innerWidth, window.innerHeight); },
      },
    };
  })();

  // ============ 套装缩略图（离屏 WebGL 实时渲染，透明底 PNG） ============
  TH.OutfitThumbs = (function () {
    const W = 168, H = 210;
    const cache = {};
    const queue = [];
    const waiters = [];
    let renderer = null, scene = null, camera = null, rig = null, ready = false, failed = false, busy = false;

    function init() {
      if (ready) return true;
      if (failed) return false;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(1);
        renderer.setSize(W, H, false);
        renderer.setClearColor(0x000000, 0);
        renderer.outputEncoding = THREE.sRGBEncoding;
        scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xfff4e0, 0x5a4a8a, 1.08));
        const key = new THREE.DirectionalLight(0xfff0d2, 1.25); key.position.set(2.6, 5, 4.2); scene.add(key);
        const rim = new THREE.DirectionalLight(0x8fd8ff, 0.8); rim.position.set(-3.2, 2.6, -2.6); scene.add(rim);
        const back = new THREE.DirectionalLight(0xffb7d9, 0.4); back.position.set(0.5, 2.0, -4.5); scene.add(back);
        camera = new THREE.PerspectiveCamera(26, W / H, 0.1, 30);
        camera.position.set(0, 1.16, 5.9);
        camera.lookAt(0, 1.12, 0);
        ready = true;
        return true;
      } catch (e) {
        failed = true; renderer = null;
        return false;
      }
    }

    function disposeRig(g) {
      g.traverse((o) => {
        if (o.isMesh || o.isSprite) {
          if (o.geometry) o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m && m.dispose) m.dispose(); });
        }
      });
    }

    function frameRig(obj) {
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      if (box.isEmpty()) return;
      const cx = (box.min.x + box.max.x) / 2;
      const cy = (box.min.y + box.max.y) / 2;
      const cz = (box.min.z + box.max.z) / 2;
      const sy = Math.max(0.1, box.max.y - box.min.y);
      const sx = Math.max(0.1, box.max.x - box.min.x);
      const tanHalf = Math.tan((camera.fov * Math.PI / 180) / 2);
      const pad = 1.12;
      const distV = sy * pad / (2 * tanHalf);
      const distH = sx * pad / (2 * tanHalf * camera.aspect);
      const dist = Math.max(distV, distH) + (box.max.z - box.min.z) * 0.5;
      camera.position.set(cx, cy + sy * 0.02, cz + dist);
      camera.lookAt(cx, cy, cz);
      camera.updateProjectionMatrix();
    }

    function renderId(id) {
      if (!init()) return '';
      if (cache[id] !== undefined) return cache[id];
      try {
        if (rig) { scene.remove(rig); disposeRig(rig); rig = null; }
        rig = TH.buildThief({ gender: 'boy', hair: 'spiky', hairColor: 'ink', skin: 's1', mask: false, outfit: id });
        rig.rotation.y = 0.34;
        rig.position.y = 0.04;
        TH.animateRig(rig, 'idle', 0.6, 1);
        scene.add(rig);
        frameRig(rig);
        renderer.render(scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        cache[id] = url;
        return url;
      } catch (e) {
        cache[id] = '';
        return '';
      }
    }

    function flushWaiters() {
      const ws = waiters.splice(0, waiters.length);
      ws.forEach((cb) => { try { cb(); } catch (e) { /* 忽略 */ } });
    }

    function step() {
      if (busy) return;
      if (!queue.length) { flushWaiters(); return; }
      if (!init()) { queue.length = 0; flushWaiters(); return; }
      busy = true;
      const id = queue.shift();
      setTimeout(() => {
        renderId(id);
        busy = false;
        step();
      }, 0);
    }

    function ensure(ids, cb) {
      if (cb) waiters.push(cb);
      (ids || []).forEach((id) => {
        if (cache[id] === undefined && queue.indexOf(id) < 0) queue.push(id);
      });
      step();
    }

    function get(id) { return cache[id] || ''; }
    function settled(id) { return cache[id] !== undefined; }

    return { get, settled, ensure, has: (id) => !!cache[id], debug: { cache, failed: () => failed } };
  })();
})();
