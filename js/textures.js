'use strict';
// 程序化像素贴图：全部用 Canvas 实时生成，NearestFilter 保持像素颗粒感
(function () {
  const TH = window.TH;
  const defs = {};
  const cache = {};
  const texMeta = {};

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function shade(hex, amt) {
    const c = new THREE.Color(hex);
    if (amt >= 0) c.lerp(new THREE.Color(0xffffff), amt);
    else c.lerp(new THREE.Color(0x000000), -amt);
    return '#' + c.getHexString();
  }
  TH.shade = shade;

  // ---------- 基础贴图 ----------
  defs.grass = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#6fbb52'; c.fillRect(0, 0, 16, 16);
    const pal = ['#63ad49', '#7cc75d', '#5ca344', '#86d067'];
    const r = rng(11);
    for (let i = 0; i < 34; i++) {
      c.fillStyle = pal[Math.floor(r() * pal.length)];
      c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, Math.floor(r() * 2) + 1);
    }
  }};
  defs.cobble = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#8d7a67'; c.fillRect(0, 0, 32, 32);
    const r = rng(23);
    const pal = ['#cdb99e', '#beaa8f', '#d8c6ab', '#c4b197'];
    for (let row = 0; row < 4; row++) {
      const off = (row % 2) * 8;
      for (let col = -1; col < 3; col++) {
        const x = col * 16 + off, y = row * 8;
        c.fillStyle = pal[Math.floor(r() * pal.length)];
        c.fillRect(x + 1, y + 1, 14, 6);
        c.fillStyle = 'rgba(255,255,255,.20)'; c.fillRect(x + 1, y + 1, 14, 1);
        c.fillStyle = 'rgba(80,55,35,.18)'; c.fillRect(x + 1, y + 6, 14, 1);
      }
    }
  }};
  defs.plaza = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#9b8975'; c.fillRect(0, 0, 32, 32);
    const r = rng(37);
    const pal = ['#e3d2b8', '#d6c3a6', '#ecdec7', '#cfbb9e'];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        c.fillStyle = pal[Math.floor(r() * pal.length)];
        c.fillRect(col * 8 + 1, row * 8 + 1, 6, 6);
        c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(col * 8 + 1, row * 8 + 1, 6, 1);
      }
    }
  }};
  defs.path = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#b39a7a'; c.fillRect(0, 0, 32, 32);
    const r = rng(41);
    const pal = ['#e8cfa9', '#dcc098', '#f0dab8', '#d2b58c'];
    for (let row = 0; row < 4; row++) {
      const off = (row % 2) * 6;
      for (let col = -1; col < 4; col++) {
        c.fillStyle = pal[Math.floor(r() * pal.length)];
        c.fillRect(col * 12 + off + 1, row * 8 + 1, 10, 6);
      }
    }
  }};
  defs.woodFloor = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#a56b3c'; c.fillRect(0, 0, 32, 32);
    const r = rng(53);
    for (let y = 0; y < 32; y += 8) {
      c.fillStyle = ['#b37745', '#9c6436', '#b97d4a', '#a86e3e'][(y / 8) % 4];
      c.fillRect(0, y, 32, 7);
      c.fillStyle = '#7c4d27'; c.fillRect(0, y + 7, 32, 1);
      const off = Math.floor(r() * 24);
      c.fillRect(off, y, 1, 7);
      c.fillStyle = 'rgba(255,220,160,.15)'; c.fillRect(0, y, 32, 1);
      c.fillStyle = 'rgba(80,40,10,.22)';
      for (let i = 0; i < 3; i++) c.fillRect(Math.floor(r() * 28), y + 2 + Math.floor(r() * 4), 3, 1);
    }
  }};
  defs.woodWall = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#74482a'; c.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 8) {
      c.fillStyle = ['#82522f', '#6d4224', '#8b5934', '#774a29'][(x / 8) % 4];
      c.fillRect(x, 0, 7, 32);
      c.fillStyle = '#58331b'; c.fillRect(x + 7, 0, 1, 32);
      c.fillStyle = 'rgba(255,210,150,.10)'; c.fillRect(x, 0, 1, 32);
    }
  }};
  defs.stone = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#8d8577'; c.fillRect(0, 0, 32, 32);
    const r = rng(67);
    const pal = ['#b8b0a0', '#aba393', '#c4bcab', '#b1a999'];
    for (let row = 0; row < 4; row++) {
      const off = (row % 2) * 8;
      for (let col = -1; col < 3; col++) {
        c.fillStyle = pal[Math.floor(r() * pal.length)];
        c.fillRect(col * 16 + off + 1, row * 8 + 1, 14, 6);
        c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(col * 16 + off + 1, row * 8 + 1, 14, 1);
      }
    }
  }};
  defs.carpet = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#6d3f7a'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#87529a'; c.fillRect(0, 0, 8, 8); c.fillRect(8, 8, 8, 8);
    c.fillStyle = '#f0c05a'; c.fillRect(3, 3, 2, 2); c.fillRect(11, 11, 2, 2);
  }};
  defs.rug = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#c94f4f'; c.fillRect(0, 0, 32, 32);
    c.strokeStyle = '#ffd77a'; c.lineWidth = 2; c.strokeRect(2, 2, 28, 28);
    c.fillStyle = '#ffd77a'; c.fillRect(14, 10, 4, 12); c.fillRect(10, 14, 12, 4);
    c.fillStyle = '#8e2f3c'; c.fillRect(4, 4, 3, 3); c.fillRect(25, 4, 3, 3); c.fillRect(4, 25, 3, 3); c.fillRect(25, 25, 3, 3);
  }};
  defs.checker = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#e9dcc4'; c.fillRect(0, 0, 32, 16); c.fillRect(0, 16, 16, 16); c.fillRect(16, 0, 16, 16);
    c.fillStyle = '#c9704f'; c.fillRect(0, 16, 16, 16); c.fillRect(16, 16, 16, 16);
    c.fillStyle = '#d98562'; c.fillRect(16, 0, 16, 16);
  }};

  // ---------- 带参数的贴图 ----------
  function brickDef(base, mortar, hi) {
    return { w: 32, h: 32, draw(c) {
      c.fillStyle = mortar; c.fillRect(0, 0, 32, 32);
      const r = rng(97);
      for (let row = 0; row < 4; row++) {
        const off = (row % 2) * 8;
        for (let col = -1; col < 3; col++) {
          const x = col * 16 + off, y = row * 8;
          const v = r();
          c.fillStyle = v < 0.33 ? base : v < 0.66 ? shade(base, -0.08) : shade(base, 0.07);
          c.fillRect(x + 1, y + 1, 14, 6);
          c.fillStyle = hi; c.fillRect(x + 1, y + 1, 14, 1);
          c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + 1, y + 6, 14, 1);
        }
      }
    }};
  }
  defs.brickWarm = brickDef('#d98a5c', '#b06a45', 'rgba(255,235,210,.35)');
  defs.brickCream = brickDef('#e8cda9', '#c2a37d', 'rgba(255,250,235,.42)');
  defs.brickPink = brickDef('#dfa8b8', '#b87f92', 'rgba(255,240,245,.35)');
  defs.brickStone = brickDef('#c9c3b2', '#9b9484', 'rgba(255,255,255,.4)');

  function roofDef(base) {
    return { w: 16, h: 16, draw(c) {
      c.fillStyle = shade(base, -0.25); c.fillRect(0, 0, 16, 16);
      const r = rng(113);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          const x = col * 4 - (row ? 2 : 0), y = row * 8;
          c.fillStyle = r() < 0.5 ? base : shade(base, r() < 0.7 ? -0.08 : 0.1);
          c.fillRect(x + 1, y, 3, 7);
          c.fillStyle = shade(base, 0.28); c.fillRect(x + 1, y, 3, 1);
          c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 1, y + 6, 3, 1);
        }
      }
    }};
  }

  function signDef(house) {
    return { w: 768, h: 224, smooth: true, draw(c) {
      const dark = house.dark, main = house.color;
      c.fillStyle = '#2a1d2e'; c.fillRect(0, 0, 768, 224);
      c.fillStyle = '#fff1d0'; c.fillRect(10, 10, 748, 204);
      c.fillStyle = main; c.fillRect(22, 22, 724, 180);
      c.fillStyle = shade(main, -0.25); c.fillRect(22, 176, 724, 26);
      // 像素铆钉
      c.fillStyle = '#fff1d0';
      [[32, 32], [724, 32], [32, 180], [724, 180]].forEach((p) => c.fillRect(p[0], p[1], 8, 8));
      // 编号徽章
      c.fillStyle = '#fff1d0'; c.fillRect(42, 44, 124, 124);
      c.fillStyle = dark; c.fillRect(50, 52, 108, 108);
      c.fillStyle = '#fff8e4'; c.font = '900 76px "Arial Black", "PingFang SC", sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(house.id).padStart(2, '0'), 104, 109);
      // 屋名
      c.fillStyle = '#2a1d2e'; c.fillText(house.name, 424 + 4, 102 + 5);
      c.fillStyle = '#fff8e4'; c.font = '900 84px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
      c.fillText(house.name, 424, 102);
      c.font = '800 30px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
      c.fillStyle = '#ffe9b8';
      c.fillText('小 偷 之 家  ·  ' + house.skill, 424, 160);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    }};
  }

  function windowDef(accent, lit) {
    return { w: 128, h: 128, draw(c) {
      const trim = '#' + new THREE.Color(accent).getHexString();
      c.fillStyle = shade(accent, -0.35); c.fillRect(0, 0, 128, 128);
      c.fillStyle = trim; c.fillRect(6, 6, 116, 116);
      // 玻璃底色
      if (lit) {
        const g = c.createLinearGradient(0, 14, 0, 114);
        g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#ffb552');
        c.fillStyle = g;
      } else {
        const g = c.createLinearGradient(0, 14, 0, 114);
        g.addColorStop(0, '#8fd8ff'); g.addColorStop(1, '#4b8fd8');
        c.fillStyle = g;
      }
      c.fillRect(16, 16, 96, 96);
      // 反光块
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(24, 24, 14, 38); c.fillRect(44, 24, 6, 22);
      c.fillRect(78, 78, 10, 24);
      // 窗帘
      c.fillStyle = lit ? '#e86a5c' : '#7a4a8f';
      c.fillRect(16, 16, 16, 44); c.fillRect(96, 16, 16, 44);
      c.fillRect(16, 16, 44, 10); c.fillRect(68, 16, 44, 10);
      // 窗棂
      c.fillStyle = shade(accent, -0.35);
      c.fillRect(62, 16, 4, 96); c.fillRect(16, 62, 96, 4);
      c.fillStyle = shade(accent, 0.35);
      c.fillRect(6, 6, 116, 5); c.fillRect(6, 6, 5, 116);
      c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(6, 117, 116, 5); c.fillRect(117, 6, 5, 116);
      // 窗台
      c.fillStyle = shade(accent, 0.1); c.fillRect(0, 116, 128, 12);
      c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, 116, 128, 3);
    }};
  }

  function doorDef(accent) {
    return { w: 128, h: 256, draw(c) {
      const trim = '#' + new THREE.Color(accent).getHexString();
      c.fillStyle = shade(accent, -0.45); c.fillRect(0, 0, 128, 256);
      c.fillStyle = trim; c.fillRect(4, 4, 120, 252);
      c.fillStyle = '#7a4a2b'; c.fillRect(16, 16, 96, 240);
      c.fillStyle = '#93603a'; c.fillRect(22, 22, 84, 100); c.fillRect(22, 136, 84, 108);
      c.fillStyle = '#5e381f'; c.fillRect(28, 28, 72, 88); c.fillRect(28, 142, 72, 96);
      c.fillStyle = '#875631'; c.fillRect(34, 34, 60, 76); c.fillRect(34, 148, 60, 84);
      c.fillStyle = 'rgba(255,220,160,.18)'; c.fillRect(34, 34, 60, 5); c.fillRect(34, 148, 60, 5);
      // 小窗
      c.fillStyle = '#3b2a4a'; c.fillRect(40, 42, 48, 46);
      c.fillStyle = '#8fd8ff'; c.fillRect(44, 46, 40, 38);
      c.fillStyle = '#3b2a4a'; c.fillRect(62, 46, 4, 38); c.fillRect(44, 63, 40, 4);
      c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(48, 50, 8, 10);
      // 门把手
      c.fillStyle = '#ffd45c'; c.fillRect(94, 166, 8, 8); c.fillRect(96, 174, 4, 10);
      c.fillStyle = '#b37c16'; c.fillRect(96, 182, 4, 3);
      // 门牌
      c.fillStyle = '#fff1d0'; c.fillRect(44, 152, 8, 8); c.fillRect(74, 152, 8, 8);
    }};
  }

  function awningDef(c1, c2) {
    return { w: 64, h: 32, draw(c) {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? c2 : c1;
        c.fillRect(i * 8, 0, 8, 24);
        c.fillStyle = i % 2 ? shade(c2, -0.12) : shade(c1, -0.12);
        c.fillRect(i * 8, 24, 8, 8);
      }
      c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(0, 0, 64, 4);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, 20, 64, 4);
    }};
  }

  function register(name, def) { defs[name] = def; }

  TH.getTex = function (name, rx, ry) {
    rx = rx || 1; ry = ry || 1;
    const key = name + '|' + rx + '|' + ry;
    if (cache[key]) return cache[key];
    const def = defs[name];
    if (!def) throw new Error('未定义贴图: ' + name);
    const cv = document.createElement('canvas');
    cv.width = def.w; cv.height = def.h;
    const ctx = cv.getContext('2d');
    def.draw(ctx, cv.width, cv.height);
    const t = new THREE.CanvasTexture(cv);
    if (def.smooth) {
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    } else {
      t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
    }
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = def.smooth ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.wrapT = def.smooth ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 1;
    t.needsUpdate = true;
    cache[key] = t;
    texMeta[key] = { def: def, cv: cv, t: t };
    return t;
  };
  if (TH.i18n && TH.i18n.onCanvasRedraw) {
    TH.i18n.onCanvasRedraw(function () {
      Object.keys(texMeta).forEach(function (k) {
        const m = texMeta[k];
        m.def.draw(m.cv.getContext('2d'), m.cv.width, m.cv.height);
        m.t.needsUpdate = true;
      });
    });
  }

  TH.textures = {
    register,
    roof: (hex) => {
      const name = 'roof_' + Number(hex).toString(16);
      if (!defs[name]) register(name, roofDef(hex));
      return name;
    },
    sign: (house) => {
      const name = 'sign_' + house.id;
      if (!defs[name]) register(name, signDef(house));
      return name;
    },
    window: (accent, lit) => {
      const name = 'window_' + accent + (lit ? '_lit' : '_cool');
      if (!defs[name]) register(name, windowDef(accent, lit));
      return name;
    },
    door: (accent) => {
      const name = 'door_' + accent;
      if (!defs[name]) register(name, doorDef(accent));
      return name;
    },
    awning: (c1, c2) => {
      const name = 'awning_' + c1.replace('#', '') + '_' + c2.replace('#', '');
      if (!defs[name]) register(name, awningDef(c1, c2));
      return name;
    },
  };

  // 标准材质快捷方法
  TH.mat = function (texName, rx, ry, opts) {
    opts = opts || {};
    const map = TH.getTex(texName, rx, ry);
    const m = new THREE.MeshStandardMaterial(Object.assign({
      map, roughness: 0.92, metalness: 0.02,
    }, opts));
    return m;
  };
  TH.colorMat = function (hex, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: 0.85, metalness: 0.02 }, opts || {}));
  };
  TH.basic = function (hex, opts) {
    return new THREE.MeshBasicMaterial(Object.assign({ color: hex }, opts || {}));
  };

  // 生成天空渐变贴图（夜空与白天）
  TH.skyTexture = function (stops, bands) {
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 256;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 256);
    stops.forEach((s) => g.addColorStop(s[0], s[1]));
    c.fillStyle = g; c.fillRect(0, 0, 32, 256);
    if (bands) {
      for (let y = 0; y < 256; y += 16) {
        c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(0, y, 32, 8);
      }
    }
    const t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
    t.encoding = THREE.sRGBEncoding;
    return t;
  };

  // 额外通用贴图：金属 / 纸箱 / 红白路障条
  defs.crate = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#9a6638'; c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#b37a47'; c.fillRect(3, 3, 26, 26);
    c.fillStyle = '#7a4d27'; c.fillRect(3, 3, 26, 3); c.fillRect(3, 26, 26, 3); c.fillRect(3, 3, 3, 26); c.fillRect(26, 3, 3, 26);
    c.fillStyle = '#8a5a30'; c.fillRect(4, 15, 24, 2);
    c.fillStyle = '#d4a05a'; c.fillRect(14, 4, 4, 4); c.fillRect(14, 24, 4, 4);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(6, 6, 20, 2);
  }};
  defs.barrier = { w: 64, h: 32, draw(c) {
    c.fillStyle = '#f6f1e4'; c.fillRect(0, 0, 64, 32);
    c.fillStyle = '#e0473f';
    for (let i = -1; i < 5; i++) {
      for (let y = 0; y < 32; y++) {
        const x = i * 16 + Math.floor(y / 2);
        c.fillRect(Math.max(0, x), y, 9, 1);
      }
    }
  }};
  defs.stripeYellow = { w: 32, h: 16, draw(c) {
    c.fillStyle = '#ffd34d'; c.fillRect(0, 0, 32, 16);
    c.fillStyle = '#2a2238';
    for (let i = -1; i < 5; i++) for (let y = 0; y < 16; y++) c.fillRect(i * 10 + Math.floor(y / 2), y, 5, 1);
  }};
  defs.balloonFace = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 32, 32);
    c.fillStyle = 'rgba(255,255,255,.0)';
  }};
  defs.paper = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#f3e6c8'; c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#e2d1ac';
    c.fillRect(0, 0, 32, 2); c.fillRect(0, 30, 32, 2); c.fillRect(0, 0, 2, 32); c.fillRect(30, 0, 2, 32);
    c.fillStyle = '#c9b486'; c.fillRect(6, 8, 12, 2); c.fillRect(6, 14, 18, 2); c.fillRect(6, 20, 9, 2);
  }};
  defs.curtain = { w: 16, h: 32, draw(c) {
    c.fillStyle = '#a92f45'; c.fillRect(0, 0, 16, 32);
    for (let x = 0; x < 16; x += 4) { c.fillStyle = '#c84358'; c.fillRect(x, 0, 2, 32); c.fillStyle = '#7d1f33'; c.fillRect(x + 3, 0, 1, 32); }
    c.fillStyle = '#ffd45c'; c.fillRect(0, 14, 16, 2);
  }};
  defs.bark = { w: 16, h: 32, draw(c) {
    c.fillStyle = '#7a4a2b'; c.fillRect(0, 0, 16, 32);
    const r = rng(131);
    for (let i = 0; i < 16; i++) { c.fillStyle = r() < 0.5 ? '#68401f' : '#8d5a36'; c.fillRect(Math.floor(r() * 16), Math.floor(r() * 32), 2, 4 + Math.floor(r() * 6)); }
  }};
  defs.leaves = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#3f9949'; c.fillRect(0, 0, 16, 16);
    const r = rng(139);
    const pal = ['#4fb05a', '#358943', '#63c16c', '#2f7d3d'];
    for (let i = 0; i < 24; i++) { c.fillStyle = pal[Math.floor(r() * 4)]; const s = 2 + Math.floor(r() * 3); c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), s, s); }
  }};
  defs.leavesGold = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#d9952f'; c.fillRect(0, 0, 16, 16);
    const r = rng(149);
    const pal = ['#e8ac3f', '#c47b22', '#f3c35c', '#b26a1c'];
    for (let i = 0; i < 24; i++) { c.fillStyle = pal[Math.floor(r() * 4)]; const s = 2 + Math.floor(r() * 3); c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), s, s); }
  }};
  defs.leavesPink = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#e77fa5'; c.fillRect(0, 0, 16, 16);
    const r = rng(151);
    const pal = ['#f29bbb', '#d8638f', '#ffc0d6', '#c95280'];
    for (let i = 0; i < 24; i++) { c.fillStyle = pal[Math.floor(r() * 4)]; const s = 2 + Math.floor(r() * 3); c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), s, s); }
  }};
  defs.terracotta = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#c86b45'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#de8560'; c.fillRect(0, 0, 16, 3);
    c.fillStyle = '#9f4c2d'; c.fillRect(0, 12, 16, 4);
    c.fillStyle = '#b65a38'; c.fillRect(3, 5, 2, 6); c.fillRect(11, 5, 2, 6);
  }};
  // 中央大广场的圆形拼花地面（整张 256x256 直接铺满圆盘）
  defs.plazaGrand = { w: 256, h: 256, smooth: true, draw(c) {
    const R = 128;
    const ring = (r0, r1, fill) => {
      c.beginPath(); c.arc(R, R, r1, 0, Math.PI * 2); c.arc(R, R, r0, 0, Math.PI * 2, true);
      c.fillStyle = fill; c.fill();
    };
    c.fillStyle = '#8d7f6d'; c.fillRect(0, 0, 256, 256);
    ring(121, 128, '#4b4260'); ring(115, 122, '#e6d4b4');
    const segs = 24, pal = ['#ead9bb', '#dac4a2', '#f2e5cb', '#cbb28f'];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + 0.025, a1 = ((i + 1) / segs) * Math.PI * 2 - 0.025;
      c.beginPath(); c.arc(R, R, 112, a0, a1); c.arc(R, R, 88, a1, a0, true); c.closePath();
      c.fillStyle = i % 2 ? '#8a7663' : pal[i % 4]; c.fill();
      c.beginPath(); c.arc(R, R, 85, a0, a1); c.arc(R, R, 69, a1, a0, true); c.closePath();
      c.fillStyle = ['#3f8cff', '#ffc94a', '#f25f8f', '#2fbfa8', '#a06bff', '#ff8a3d'][i % 6]; c.fill();
      c.strokeStyle = 'rgba(40,28,50,.35)'; c.lineWidth = 1.5; c.stroke();
    }
    ring(65, 69, '#fff1d0'); ring(45, 65, '#bda788');
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      c.save(); c.translate(R, R); c.rotate(a);
      c.beginPath(); c.moveTo(42, -6); c.lineTo(62, 0); c.lineTo(42, 6); c.closePath();
      c.fillStyle = i % 2 ? '#ffd45c' : '#7a5a33'; c.fill();
      c.restore();
    }
    ring(35, 45, '#ffd45c'); ring(0, 35, '#6d5c7e');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const x = R + Math.cos(a) * 77, y = R + Math.sin(a) * 77;
      c.fillStyle = '#fff4dc'; c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    }
  }};

  // ---------- 四季专用贴图 ----------
  defs.grassSummer = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#3f9a44'; c.fillRect(0, 0, 16, 16);
    const pal = ['#358a3c', '#4aac4f', '#2e7d36', '#59bd5c'];
    const r = rng(211);
    for (let i = 0; i < 36; i++) {
      c.fillStyle = pal[Math.floor(r() * pal.length)];
      c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, Math.floor(r() * 2) + 1);
    }
  }};
  defs.grassAutumn = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#c2a84a'; c.fillRect(0, 0, 16, 16);
    const pal = ['#b3973f', '#d2b957', '#a68a38', '#dbc468'];
    const r = rng(223);
    for (let i = 0; i < 34; i++) {
      c.fillStyle = pal[Math.floor(r() * pal.length)];
      c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, Math.floor(r() * 2) + 1);
    }
    for (let i = 0; i < 7; i++) {
      c.fillStyle = ['#e08a3c', '#d96a35', '#eab04a'][i % 3];
      c.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), 2, 1);
    }
  }};
  defs.grassSnow = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#eef4fb'; c.fillRect(0, 0, 16, 16);
    const r = rng(227);
    const pal = ['#e2ecf7', '#f8fbff', '#d9e5f2'];
    for (let i = 0; i < 26; i++) {
      c.fillStyle = pal[Math.floor(r() * pal.length)];
      c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 2, 1);
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = 'rgba(160,190,225,.32)';
      c.fillRect(Math.floor(r() * 14), Math.floor(r() * 14), 2, 1);
    }
  }};
  defs.leavesLush = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#237a37'; c.fillRect(0, 0, 16, 16);
    const r = rng(233);
    const pal = ['#2e8f44', '#1d6b30', '#3aa352', '#175c29'];
    for (let i = 0; i < 26; i++) {
      c.fillStyle = pal[Math.floor(r() * 4)];
      const s = 2 + Math.floor(r() * 3);
      c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), s, s);
    }
  }};
  defs.leavesAutumn = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#e3a32e'; c.fillRect(0, 0, 16, 16);
    const r = rng(239);
    const pal = ['#f0b93f', '#d98a24', '#f6cf62', '#c96f1e', '#e89a3a'];
    for (let i = 0; i < 26; i++) {
      c.fillStyle = pal[Math.floor(r() * 5)];
      const s = 2 + Math.floor(r() * 3);
      c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), s, s);
    }
  }};
  defs.leavesSnow = { w: 16, h: 16, draw(c) {
    c.fillStyle = '#eef4fb'; c.fillRect(0, 0, 16, 16);
    const r = rng(241);
    const pal = ['#ffffff', '#dbe7f4', '#e6eff9', '#c9d9ec'];
    for (let i = 0; i < 24; i++) {
      c.fillStyle = pal[Math.floor(r() * 4)];
      const s = 2 + Math.floor(r() * 2);
      c.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), s, s);
    }
  }};
  defs.ice = { w: 32, h: 32, draw(c) {
    c.fillStyle = '#d6ecfa'; c.fillRect(0, 0, 32, 32);
    const r = rng(251);
    c.strokeStyle = '#b3d8f2'; c.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const x = Math.floor(r() * 32), y = Math.floor(r() * 32), len = 6 + Math.floor(r() * 10);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y - Math.floor(r() * 4) + 2); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 10; i++) c.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 2, 1);
    c.fillStyle = 'rgba(150,200,235,.4)'; c.fillRect(0, 0, 32, 2); c.fillRect(0, 30, 32, 2);
  }};
})();
