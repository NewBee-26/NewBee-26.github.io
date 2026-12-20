'use strict';
// ④ 细节训练屋：两幅像素画找不同，3 关 × 每关 9 处
(function () {
  const TH = window.TH;
  const W = 360, H = 220, LEVEL_TIME = 90, PENALTY = 3, NEED = 9;

  const LEVELS = [
    { name: '午后集市', scene: 1, diffs: [
      { x: 196, y: 36, r: 16, label: '多了一朵云' },
      { x: 43, y: 72, r: 14, label: '钟楼指针变了' },
      { x: 112, y: 56, r: 15, label: '屋顶多了一只橘猫' },
      { x: 112, y: 109, r: 17, label: '遮阳棚换了颜色' },
      { x: 208, y: 124, r: 12, label: '苹果红变绿' },
      { x: 164, y: 82, r: 14, label: '路灯灯罩变色' },
      { x: 264, y: 48, r: 13, label: '天上多了一只飞鸟' },
      { x: 302, y: 110, r: 14, label: '窗下多了花箱' },
      { x: 284, y: 172, r: 13, label: '地上多了一个红气球' },
    ]},
    { name: '神偷仓库', scene: 2, diffs: [
      { x: 40, y: 47, r: 12, label: '月亮多了环形山' },
      { x: 74, y: 39, r: 12, label: '星星变大了' },
      { x: 126, y: 46, r: 14, label: '蓝罐子变紫了' },
      { x: 248, y: 42, r: 15, label: '吊灯灯罩变色' },
      { x: 78, y: 143, r: 13, label: '地图上多了红叉' },
      { x: 139, y: 164, r: 14, label: '木箱标记变了' },
      { x: 253, y: 180, r: 12, label: '宝箱锁扣变银蓝' },
      { x: 317, y: 186, r: 12, label: '金币旁多了蓝宝石' },
      { x: 308, y: 83, r: 12, label: '画像多了八字胡' },
    ]},
    { name: '月夜码头', scene: 3, diffs: [
      { x: 334, y: 54, r: 15, label: '灯塔灯光变色' },
      { x: 226, y: 27, r: 16, label: '多了一颗流星' },
      { x: 83, y: 133, r: 12, label: '小镇多亮了一扇窗' },
      { x: 145, y: 138, r: 15, label: '船帆多了红条' },
      { x: 265, y: 111, r: 15, label: '灯笼变色了' },
      { x: 215, y: 146, r: 17, label: '木箱上多了一只黑猫' },
      { x: 200, y: 53, r: 13, label: '多了一只海鸥' },
      { x: 287, y: 171, r: 13, label: '水面多了漂流瓶' },
      { x: 292, y: 42, r: 13, label: '月亮多了环形山' },
    ]},
  ];

  let cvA, cvB, ctxA, ctxB, inited = false;
  let level = 0, state = 'idle', active = false;
  let timeLeft = LEVEL_TIME, wrong = 0, found = [], wrongMarks = [], totalWrong = 0;
  let foundOrder = 0;

  // ---------- 绘图小工具 ----------
  function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function C(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  function ring(c, x, y, r, col, lw) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); }
  function poly(c, pts, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); c.fill();
  }
  function cloud(c, x, y, s) {
    const q = (v) => Math.round(v / 2) * 2;
    R(c, q(x - 20 * s), q(y - 4 * s), q(40 * s), q(11 * s), '#ffffff');
    R(c, q(x - 12 * s), q(y - 12 * s), q(20 * s), q(9 * s), '#ffffff');
    R(c, q(x + 2 * s), q(y - 9 * s), q(16 * s), q(6 * s), '#ffffff');
    R(c, q(x - 18 * s), q(y + 5 * s), q(34 * s), q(4 * s), '#d7ecfb');
  }
  function bake(c, x, y, w, h, col, seed) {
    R(c, x - 1, y - 1, w + 2, h + 2, '#8a5a3a');
    R(c, x, y, w, h, col);
    for (let i = 0; i < 12; i++) {
      const bx = x + ((i * 37 + seed * 13) % (w - 8)), by = y + ((i * 19 + seed * 7) % (h - 4));
      R(c, bx, by, 6, 2, 'rgba(255,255,255,.25)');
    }
  }

  // ---------- 第 1 关：午后集市 ----------
  function drawMarket(c, B) {
    const g = c.createLinearGradient(0, 0, 0, 150);
    g.addColorStop(0, '#7fd0ff'); g.addColorStop(1, '#d9f3ff');
    c.fillStyle = g; c.fillRect(0, 0, 360, 150);
    C(c, 22, 20, 19, 'rgba(255,240,170,.35)'); C(c, 22, 20, 12, '#ffe27a');
    cloud(c, 88, 30, 1.0); cloud(c, 326, 24, 0.85); cloud(c, 10, 62, 0.6);
    if (B) cloud(c, 196, 36, 0.8);
    // 地面与石板路
    R(c, 0, 150, 360, 70, '#e6d0ab');
    R(c, 0, 160, 360, 26, '#d8bf96');
    for (let i = 0; i < 46; i++) {
      const x = (i * 83 + 17) % 350, y = 153 + ((i * 29 + 5) % 62);
      if (y < 160 || y > 186) R(c, x, y, 10, 4, '#cdb38a');
    }
    // 灌木
    C(c, 12, 148, 10, '#4fa05a'); C(c, 22, 150, 8, '#5cb468'); C(c, 356, 148, 9, '#4fa05a');

    // —— 钟楼 ——
    R(c, 22, 48, 42, 102, '#d98a5c');
    for (let y = 56; y < 150; y += 10) { R(c, 22, y, 42, 2, '#b96c44'); for (let x = 26 + ((y / 10) % 2) * 8; x < 62; x += 16) R(c, x, y, 2, 10, '#b96c44'); }
    poly(c, [[43, 26], [12, 50], [74, 50]], '#3f6f8f');
    R(c, 14, 48, 58, 5, '#2f566f');
    R(c, 39, 20, 8, 10, '#2f566f'); R(c, 41, 10, 4, 12, '#ffd45c');
    // 钟面
    C(c, 43, 72, 16, '#2a1d2e'); C(c, 43, 72, 14, '#fff4dc');
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; C(c, 43 + Math.sin(a) * 11.5, 72 - Math.cos(a) * 11.5, i % 3 === 0 ? 1.8 : 1, '#3a3350'); }
    c.strokeStyle = '#2a1d2e'; c.lineCap = 'round';
    if (!B) {
      c.lineWidth = 3; c.beginPath(); c.moveTo(43, 72); c.lineTo(37, 67); c.stroke();      // 时针 10 点
      c.lineWidth = 2.4; c.beginPath(); c.moveTo(43, 72); c.lineTo(51, 63); c.stroke();    // 分针 2 点
    } else {
      c.lineWidth = 3; c.beginPath(); c.moveTo(43, 72); c.lineTo(43, 80); c.stroke();      // 时针 6 点
      c.lineWidth = 2.4; c.beginPath(); c.moveTo(43, 72); c.lineTo(53, 73); c.stroke();    // 分针 3 点
    }
    C(c, 43, 72, 2.2, '#e0473f');
    // 窗与门
    R(c, 36, 98, 14, 20, '#2f3a5c'); R(c, 38, 100, 10, 8, '#8fd8ff'); R(c, 38, 111, 10, 5, '#8fd8ff');
    R(c, 33, 132, 20, 18, '#6b4224'); R(c, 35, 134, 16, 16, '#8a5a3c'); C(c, 48, 143, 1.6, '#ffd45c');
    R(c, 20, 146, 46, 4, '#a59a8c');

    // —— 面包店 ——
    R(c, 76, 88, 74, 62, '#f6e2c2');
    R(c, 76, 88, 74, 4, '#dcc29c'); R(c, 76, 146, 74, 4, '#c9a97c');
    R(c, 80, 94, 4, 52, '#c9a97c'); R(c, 142, 94, 4, 52, '#c9a97c');
    poly(c, [[112, 66], [68, 90], [156, 90]], '#c95a48');
    poly(c, [[112, 66], [68, 90], [95, 90]], '#d86a55');
    R(c, 66, 88, 92, 5, '#8f3a30');
    R(c, 84, 64, 10, 20, '#a0563f'); R(c, 82, 60, 14, 6, '#6b3a2c');
    // 招牌
    R(c, 92, 88, 40, 12, '#fff1d0'); R(c, 92, 88, 40, 2, '#c9a97c');
    C(c, 103, 94, 3.5, '#d99a4e'); C(c, 112, 94, 3.5, '#c9883e'); C(c, 121, 94, 3.5, '#d99a4e');
    // 屋顶上的橘猫（差异：B 才有）
    if (B) {
      c.strokeStyle = '#f0a23d'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(118, 68); c.quadraticCurveTo(126, 66, 124, 59); c.stroke();
      c.fillStyle = '#f0a23d'; c.beginPath(); c.ellipse(112, 62, 7, 9, 0, 0, Math.PI * 2); c.fill();
      C(c, 112, 52, 6, '#f0a23d');
      poly(c, [[107, 49], [108, 42], [112, 47]], '#f0a23d'); poly(c, [[117, 49], [116, 42], [112, 47]], '#f0a23d');
      R(c, 109, 51, 2, 2, '#2a1d2e'); R(c, 114, 51, 2, 2, '#2a1d2e'); R(c, 111, 55, 3, 2, '#e88a8a');
      R(c, 106, 60, 12, 3, '#d9862e');
    }
    // 遮阳棚（差异：红白 / 蓝白）
    const a1 = B ? '#3f8cff' : '#e0473f';
    for (let i = 0; i < 8; i++) {
      const x = 82 + i * 8;
      R(c, x, 102, 8, 14, i % 2 ? '#fff4dc' : a1);
      C(c, x + 4, 116, 4, i % 2 ? '#fff4dc' : a1);
      R(c, x, 114, 8, 4, i % 2 ? '#fff4dc' : a1);
    }
    R(c, 80, 100, 66, 3, '#8a5a3c');
    // 橱窗与门
    R(c, 86, 122, 26, 24, '#8a5a3c'); R(c, 88, 124, 22, 20, '#9fe0ff');
    C(c, 95, 136, 4, '#e0a45c'); C(c, 104, 136, 4, '#d9934e'); R(c, 90, 130, 18, 2, '#c9a97c');
    R(c, 122, 124, 22, 26, '#6b4224'); R(c, 124, 126, 18, 24, '#9a6638'); C(c, 138, 138, 1.8, '#ffd45c'); R(c, 128, 130, 10, 6, '#8fd8ff');

    // —— 路灯（差异：灯罩颜色） ——
    R(c, 162, 88, 4, 62, '#3a3350'); R(c, 158, 146, 12, 4, '#3a3350'); R(c, 156, 143, 16, 4, '#3a3350');
    R(c, 160, 82, 8, 6, '#3a3350');
    const lampCol = B ? '#ff4f5a' : '#ffe066';
    C(c, 164, 82, 13, B ? 'rgba(255,79,90,.25)' : 'rgba(255,224,102,.4)');
    C(c, 164, 82, 7, lampCol); C(c, 162, 80, 2.4, '#ffffff'); R(c, 158, 88, 12, 3, '#3a3350');

    // —— 水果摊 ——
    R(c, 188, 112, 4, 38, '#8a5a3c'); R(c, 268, 112, 4, 38, '#8a5a3c');
    for (let i = 0; i < 11; i++) {
      const x = 184 + i * 8.2;
      R(c, x, 101, 9, 12, i % 2 ? '#fff4dc' : '#3f9a5a');
      C(c, x + 4.5, 113, 4.5, i % 2 ? '#fff4dc' : '#3f9a5a');
    }
    R(c, 182, 99, 92, 3, '#2f6f45');
    R(c, 190, 133, 80, 17, '#a56b3c'); R(c, 190, 133, 80, 3, '#c98a52'); R(c, 190, 146, 80, 4, '#7a4a26');
    R(c, 194, 121, 28, 13, '#c98a52'); R(c, 194, 121, 28, 2, '#e0ad78');
    const apple = B ? '#7dd35a' : '#e0473f';
    [[200, 124], [208, 121], [215, 125]].forEach((p) => { C(c, p[0], p[1], 4.6, apple); R(c, p[0] - 1, p[1] - 6, 2, 3, '#5c8a3a'); C(c, p[0] - 1.5, p[1] - 1.5, 1.2, 'rgba(255,255,255,.5)'); });
    R(c, 232, 121, 28, 13, '#c98a52'); R(c, 232, 121, 28, 2, '#e0ad78');
    [[238, 125], [246, 122], [253, 125]].forEach((p) => { C(c, p[0], p[1], 4.6, '#ff9a3d'); C(c, p[0] - 1.5, p[1] - 1.5, 1.2, 'rgba(255,255,255,.5)'); });
    R(c, 208, 108, 42, 10, '#fff1d0'); R(c, 208, 108, 42, 2, '#c9a97c');
    C(c, 218, 113, 3, '#e0473f'); C(c, 228, 113, 3, '#ff9a3d'); C(c, 238, 113, 3, '#7dd35a');

    // —— 右侧小屋 ——
    R(c, 280, 76, 68, 74, '#f1d3de');
    R(c, 280, 76, 68, 4, '#d9b3c4'); R(c, 280, 146, 68, 4, '#b88fa4');
    poly(c, [[314, 52], [272, 78], [356, 78]], '#4e6ab0');
    poly(c, [[314, 52], [272, 78], [296, 78]], '#5f7cc4');
    R(c, 270, 76, 88, 5, '#33487f');
    R(c, 330, 54, 8, 16, '#7a4a3a'); R(c, 328, 50, 12, 5, '#4a2c22');
    // 窗
    R(c, 292, 88, 20, 20, '#fff4dc'); R(c, 294, 90, 16, 16, '#8fd8ff'); R(c, 301, 90, 2, 16, '#fff4dc'); R(c, 294, 97, 16, 2, '#fff4dc');
    R(c, 322, 88, 20, 20, '#fff4dc'); R(c, 324, 90, 16, 16, '#8fd8ff'); R(c, 331, 90, 2, 16, '#fff4dc'); R(c, 324, 97, 16, 2, '#fff4dc');
    R(c, 290, 108, 24, 4, '#d9b3c4'); R(c, 320, 108, 24, 4, '#d9b3c4');
    if (B) {
      // 花箱
      R(c, 290, 110, 24, 8, '#8a5a3c'); R(c, 290, 110, 24, 2, '#b37745');
      [[294, 107], [300, 105], [306, 107], [310, 106]].forEach((p, i) => {
        C(c, p[0], p[1], 3, ['#ff6f91', '#ffd45c', '#ff6f91', '#a06bff'][i]);
        C(c, p[0] + 1, p[1] + 2, 1.2, '#ffd45c');
        R(c, p[0] - 1, p[1] + 3, 2, 5, '#4fa05a');
      });
    }
    R(c, 314, 124, 22, 26, '#6b4224'); R(c, 316, 126, 18, 24, '#9a6638'); C(c, 330, 139, 1.8, '#ffd45c'); R(c, 320, 130, 10, 8, '#8fd8ff');

    // 飞鸟（差异：B 才有）
    if (B) {
      c.strokeStyle = '#2a3a5c'; c.lineWidth = 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(255, 50); c.quadraticCurveTo(259, 44, 264, 48); c.quadraticCurveTo(269, 43, 273, 48); c.stroke();
    }
    // 红气球（差异：B 才有）
    if (B) {
      c.strokeStyle = '#fff4dc'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(284, 180); c.quadraticCurveTo(288, 186, 284, 194); c.stroke();
      c.fillStyle = '#e0473f'; c.beginPath(); c.ellipse(284, 171, 7.5, 9.5, 0, 0, Math.PI * 2); c.fill();
      poly(c, [[281, 180], [287, 180], [284, 184]], '#b8322c');
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(281, 167, 2, 3, -0.4, 0, Math.PI * 2); c.fill();
    }
  }

  // ---------- 第 2 关：神偷仓库 ----------
  function drawWarehouse(c, B) {
    R(c, 0, 0, 360, 220, '#5c3b2f');
    for (let x = 0; x < 360; x += 36) { R(c, x, 0, 2, 168, '#452a21'); R(c, x + 4, 0, 14, 168, 'rgba(255,220,180,.04)'); }
    R(c, 0, 0, 360, 14, '#3a2520'); R(c, 0, 12, 360, 3, '#2a1a16');
    R(c, 0, 168, 360, 52, '#7a4e31');
    for (let y = 168; y < 220; y += 12) R(c, 0, y, 360, 2, '#5f3b23');
    for (let i = 0; i < 16; i++) R(c, (i * 67 + 11) % 350, 172 + (i * 13) % 44, 16, 2, '#8f603e');

    // —— 夜窗 ——
    R(c, 16, 20, 80, 74, '#8a5a2c'); R(c, 20, 24, 72, 66, '#a56b3c');
    R(c, 24, 28, 64, 58, '#18224c');
    const g = c.createLinearGradient(0, 28, 0, 86); g.addColorStop(0, '#121a40'); g.addColorStop(1, '#2c3f7e');
    c.fillStyle = g; c.fillRect(24, 28, 64, 58);
    // 静态小星星
    [[32, 34], [68, 30], [82, 70], [30, 76]].forEach((p) => { R(c, p[0], p[1], 2, 2, '#cfe0ff'); });
    // 月亮（差异：B 多了环形山）
    C(c, 40, 46, 14, 'rgba(255,233,168,.2)'); C(c, 40, 46, 9, '#ffe9a8');
    if (B) { C(c, 37, 43, 2.2, '#e3c47a'); C(c, 44, 49, 2.6, '#e3c47a'); C(c, 37, 50, 1.6, '#e3c47a'); }
    // 星星（差异：B 变大还多一颗小星）
    if (!B) {
      c.fillStyle = '#ffffff'; c.fillRect(72, 38, 2, 2); R(c, 71, 39, 4, 1, '#ffffff'); R(c, 72, 37, 2, 4, '#ffffff');
    } else {
      c.fillStyle = '#fff6c8'; R(c, 72, 34, 2, 10, '#fff6c8'); R(c, 68, 38, 10, 2, '#fff6c8');
      R(c, 70, 36, 6, 6, '#ffffff'); R(c, 82, 30, 2, 2, '#fff6c8');
      C(c, 74, 38, 7, 'rgba(255,246,200,.22)');
    }
    // 窗棂
    R(c, 54, 28, 4, 58, '#8a5a2c'); R(c, 24, 54, 64, 4, '#8a5a2c');
    R(c, 16, 90, 80, 6, '#6b4224');

    // —— 架子 + 罐子 ——
    R(c, 100, 62, 124, 6, '#a56b3c'); R(c, 100, 62, 124, 2, '#c98a52');
    R(c, 108, 68, 5, 12, '#6b4224'); R(c, 212, 68, 5, 12, '#6b4224');
    // 罐 1（差异：蓝 / 紫）
    const jar1 = B ? '#a06bff' : '#3f8cff';
    R(c, 114, 34, 24, 28, '#d9d2e6'); R(c, 114, 30, 24, 5, '#b9b0c9');
    R(c, 116, 36, 20, 24, jar1); R(c, 118, 38, 5, 20, 'rgba(255,255,255,.28)');
    R(c, 119, 44, 14, 9, '#fff1d0'); R(c, 122, 47, 8, 3, '#8a5a3c');
    // 罐 2
    R(c, 146, 40, 22, 22, '#d9d2e6'); R(c, 146, 36, 22, 5, '#b9b0c9');
    R(c, 148, 42, 18, 18, '#3fbf7f'); R(c, 150, 44, 4, 14, 'rgba(255,255,255,.28)');
    R(c, 152, 48, 10, 7, '#fff1d0');
    // 罐 3
    R(c, 176, 36, 22, 26, '#d9d2e6'); R(c, 176, 32, 22, 5, '#b9b0c9');
    R(c, 178, 38, 18, 22, '#ff9a3d'); R(c, 180, 40, 4, 18, 'rgba(255,255,255,.28)');
    R(c, 183, 46, 8, 8, '#fff1d0');
    // 小木盒
    R(c, 204, 46, 18, 16, '#d9b98a'); R(c, 204, 46, 18, 3, '#b3935a'); R(c, 204, 54, 18, 2, '#8a5a3c'); R(c, 211, 50, 3, 5, '#ffd45c');

    // —— 吊灯（差异：金 / 红） ——
    R(c, 247, 0, 2, 30, '#2a1d2e');
    C(c, 248, 52, 22, 'rgba(255,220,130,.18)');
    poly(c, [[238, 30], [258, 30], [266, 48], [230, 48]], B ? '#e0473f' : '#ffd45c');
    R(c, 230, 48, 36, 4, B ? '#a82f2f' : '#b8862a');
    R(c, 238, 30, 20, 3, B ? '#b23a3a' : '#e0a832');
    C(c, 248, 55, 5, '#fff1d0'); C(c, 248, 55, 9, 'rgba(255,241,208,.35)');

    // —— 蒙面画像（差异：B 多了八字胡） ——
    R(c, 282, 44, 52, 60, '#8a5a2c'); R(c, 286, 48, 44, 52, '#ffd45c'); R(c, 290, 52, 36, 44, '#2f3a5c');
    // 肩
    c.fillStyle = '#3a3350'; c.beginPath(); c.moveTo(292, 96); c.quadraticCurveTo(308, 78, 324, 96); c.lineTo(324, 96); c.lineTo(292, 96); c.fill();
    C(c, 308, 72, 14, '#3a3350');
    c.fillStyle = '#f0c090'; c.beginPath(); c.ellipse(308, 77, 9, 9, 0, 0, Math.PI * 2); c.fill();
    R(c, 295, 68, 26, 9, '#1e1830'); R(c, 296, 62, 24, 7, '#1e1830');
    R(c, 300, 71, 5, 3, '#ffffff'); R(c, 311, 71, 5, 3, '#ffffff'); R(c, 302, 71, 2, 3, '#2a1d2e'); R(c, 311, 71, 2, 3, '#2a1d2e');
    if (B) {
      R(c, 303, 81, 10, 3, '#1e1830'); R(c, 300, 79, 4, 2, '#1e1830'); R(c, 312, 79, 4, 2, '#1e1830');
      R(c, 300, 78, 2, 2, '#1e1830'); R(c, 314, 78, 2, 2, '#1e1830');
    } else {
      R(c, 305, 83, 6, 1, '#c98a6a');
    }

    // —— 地图（差异：B 多了红叉） ——
    R(c, 26, 106, 68, 50, '#6b4224'); R(c, 29, 109, 62, 44, '#f0dfb4'); R(c, 29, 109, 62, 3, '#d9c48f');
    c.strokeStyle = '#b0804a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(34, 146); c.quadraticCurveTo(46, 126, 58, 134); c.quadraticCurveTo(68, 140, 78, 120); c.quadraticCurveTo(84, 130, 86, 146); c.stroke();
    R(c, 38, 118, 12, 2, '#b0804a'); R(c, 50, 124, 10, 2, '#b0804a'); R(c, 62, 128, 8, 2, '#b0804a');
    C(c, 56, 132, 2.4, '#e0473f');
    R(c, 33, 113, 2, 8, '#8a5a3a'); poly(c, [[33, 113], [40, 115], [33, 117]], '#e0473f');
    R(c, 82, 113, 5, 5, '#d9c48f');
    if (B) {
      c.strokeStyle = '#d92f2f'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(72, 137); c.lineTo(84, 150); c.stroke();
      c.beginPath(); c.moveTo(84, 137); c.lineTo(72, 150); c.stroke();
      c.strokeStyle = '#8f1f1f'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(72, 137); c.lineTo(84, 150); c.stroke();
    }

    // —— 木箱 ——
    bake(c, 108, 138, 62, 56, '#a56b3c', 3);
    R(c, 108, 138, 62, 5, '#c98a52'); R(c, 108, 189, 62, 5, '#7a4a26');
    R(c, 112, 144, 4, 42, '#8a5a30'); R(c, 162, 144, 4, 42, '#8a5a30');
    if (!B) {
      poly(c, [[139, 154], [150, 165], [139, 176], [128, 165]], '#ffd45c');
      poly(c, [[139, 159], [145, 165], [139, 171], [133, 165]], '#fff1d0');
    } else {
      C(c, 139, 165, 11, '#e0473f'); C(c, 139, 165, 5, '#fff1d0'); C(c, 139, 165, 2.2, '#e0473f');
    }
    bake(c, 176, 160, 38, 34, '#b37745', 7);
    R(c, 176, 160, 38, 4, '#d49a62'); R(c, 180, 166, 30, 2, '#8a5a30'); R(c, 180, 186, 30, 2, '#8a5a30');

    // —— 宝箱 ——
    c.fillStyle = '#7a4a26'; c.beginPath(); c.moveTo(226, 172); c.quadraticCurveTo(253, 144, 280, 172); c.lineTo(280, 174); c.lineTo(226, 174); c.fill();
    R(c, 226, 172, 54, 26, '#a56b3c'); R(c, 226, 172, 54, 4, '#d49a62'); R(c, 226, 194, 54, 4, '#6b4224');
    R(c, 232, 168, 6, 30, '#ffd45c'); R(c, 268, 168, 6, 30, '#ffd45c');
    poly(c, [[236, 176], [240, 160], [246, 170], [246, 172], [236, 172]], '#ffd45c');
    poly(c, [[270, 176], [266, 160], [260, 170], [260, 172], [270, 172]], '#ffd45c');
    R(c, 244, 172, 18, 16, '#3a2520');
    if (!B) { R(c, 246, 174, 14, 14, '#ffd45c'); R(c, 248, 176, 10, 3, '#fff1c0'); C(c, 253, 181, 2.2, '#3a2520'); R(c, 252, 181, 2, 5, '#3a2520'); }
    else { R(c, 246, 174, 14, 14, '#8fd8ff'); R(c, 248, 176, 10, 3, '#d9f3ff'); C(c, 253, 181, 2.2, '#23406b'); R(c, 252, 181, 2, 5, '#23406b'); }

    // —— 金币堆（差异：B 多了蓝宝石） ——
    [[290, 190], [300, 188], [308, 190], [296, 183], [305, 183], [300, 177]].forEach((p, i) => {
      c.fillStyle = '#b8862a'; c.beginPath(); c.ellipse(p[0], p[1] + 1.5, 7, 4, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = i % 2 ? '#ffd45c' : '#ffe07a'; c.beginPath(); c.ellipse(p[0], p[1], 6.5, 3.4, 0, 0, Math.PI * 2); c.fill();
      R(c, p[0] - 2, p[1] - 1, 4, 1.5, '#fff4c0');
    });
    if (B) {
      poly(c, [[317, 177], [324, 185], [317, 193], [310, 185]], '#3f8cff');
      poly(c, [[317, 177], [321, 185], [317, 193], [313, 185]], '#8fd8ff');
      poly(c, [[317, 177], [321, 185], [317, 185]], '#d9f3ff');
      C(c, 317, 186, 13, 'rgba(120,190,255,.18)');
    }
    // 右下木桶
    c.fillStyle = '#6b4224'; c.beginPath(); c.ellipse(343, 180, 12, 5, 0, 0, Math.PI * 2); c.fill();
    R(c, 331, 180, 24, 24, '#8a5a3c'); R(c, 334, 180, 4, 24, '#a56b3c'); R(c, 348, 180, 4, 24, '#6b4224');
    R(c, 331, 187, 24, 3, '#4a3a4a'); R(c, 331, 196, 24, 3, '#4a3a4a');
  }

  // ---------- 第 3 关：月夜码头 ----------
  function drawDock(c, B) {
    const g = c.createLinearGradient(0, 0, 0, 150);
    g.addColorStop(0, '#0e1430'); g.addColorStop(1, '#2b3c74');
    c.fillStyle = g; c.fillRect(0, 0, 360, 152);
    // 星星（静态）
    [[24, 24], [58, 44], [110, 20], [146, 40], [176, 18], [258, 18], [346, 74], [44, 70], [124, 62], [268, 74]].forEach((p, i) => {
      R(c, p[0], p[1], i % 3 ? 2 : 3, i % 3 ? 2 : 3, i % 2 ? '#cfe0ff' : '#ffffff');
    });
    // 月亮（差异：B 多了环形山）
    C(c, 292, 42, 34, 'rgba(255,233,168,.14)'); C(c, 292, 42, 27, 'rgba(255,233,168,.12)');
    C(c, 292, 42, 22, '#ffe9a8');
    if (!B) { C(c, 286, 36, 5, 'rgba(255,255,255,.25)'); }
    else { C(c, 286, 36, 4.5, '#e3c47a'); C(c, 300, 48, 5.5, '#e3c47a'); C(c, 290, 52, 3.2, '#e3c47a'); }

    // 流星（差异：B 才有）
    if (B) {
      c.strokeStyle = 'rgba(255,241,192,.35)'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(240, 12); c.lineTo(214, 42); c.stroke();
      const mg = c.createLinearGradient(240, 12, 214, 42);
      mg.addColorStop(0, 'rgba(255,241,192,0)'); mg.addColorStop(1, '#fff6d0');
      c.strokeStyle = mg; c.lineWidth = 3.5;
      c.beginPath(); c.moveTo(240, 12); c.lineTo(214, 42); c.stroke();
      C(c, 213, 43, 4, '#ffffff'); C(c, 213, 43, 8, 'rgba(255,246,208,.3)');
    }

    // —— 海面 ——
    const sg = c.createLinearGradient(0, 150, 0, 198);
    sg.addColorStop(0, '#223f78'); sg.addColorStop(1, '#12244c');
    c.fillStyle = sg; c.fillRect(0, 150, 360, 50);
    R(c, 0, 150, 360, 2, '#3f5f9c');
    // 月影
    [[286, 156, 16], [282, 161, 20], [288, 166, 12], [296, 157, 6], [280, 168, 8]].forEach((p) => R(c, p[0], p[1], p[2], 2, 'rgba(255,233,168,.55)'));
    // 波纹
    for (let i = 0; i < 16; i++) {
      const x = (i * 97 + 23) % 330, y = 153 + (i * 7) % 40;
      R(c, x, y, 12 + (i % 4) * 4, 2, 'rgba(140,180,240,.28)');
    }

    // —— 灯塔（差异：灯光黄 / 青） ——
    poly(c, [[323, 150], [345, 150], [342, 62], [326, 62]], '#efe6d2');
    R(c, 322, 76, 23, 10, '#d94a4a'); R(c, 321, 104, 25, 10, '#d94a4a'); R(c, 320, 132, 27, 10, '#d94a4a');
    R(c, 324, 60, 20, 5, '#5c5570');
    const lampRoom = B ? '#6fe8ff' : '#ffe27a';
    C(c, 334, 53, 16, B ? 'rgba(111,232,255,.28)' : 'rgba(255,226,122,.32)');
    R(c, 326, 46, 16, 14, lampRoom); R(c, 333, 46, 2, 14, '#3a3350');
    R(c, 324, 44, 20, 3, '#3a3350'); R(c, 328, 58, 12, 3, '#3a3350');
    poly(c, [[334, 34], [321, 46], [347, 46]], '#b23a3a'); R(c, 332, 30, 4, 5, '#3a3350');
    R(c, 330, 138, 8, 12, '#5c3a2a');
    // 礁石
    poly(c, [[312, 152], [322, 144], [346, 144], [356, 152]], '#2a2a48');
    // 光束（静态仅 B? 不，光束两图都有，只随灯光颜色，避免把差异变成“有无”）
    const beamCol = B ? 'rgba(111,232,255,.25)' : 'rgba(255,226,122,.28)';
    poly(c, [[326, 48], [326, 58], [300, 66], [296, 52]], beamCol);

    // —— 远处小镇剪影（差异：B 多亮一扇窗） ——
    const sil = '#151c40';
    [[0, 120, 20], [20, 112, 20], [40, 124, 18], [58, 116, 16], [74, 124, 18], [92, 130, 14]].forEach((b) => {
      R(c, b[0], b[1], b[2], 152 - b[1], sil);
      poly(c, [[b[0] - 2, b[1]], [b[0] + b[2] / 2, b[1] - 8], [b[0] + b[2] + 2, b[1]]], sil);
    });
    R(c, 44, 116, 6, 9, sil);
    // 亮窗
    R(c, 8, 128, 5, 6, '#ffd45c'); R(c, 50, 122, 5, 6, '#ffd45c'); R(c, 30, 118, 4, 5, '#ffd45c');
    C(c, 10.5, 131, 5, 'rgba(255,212,92,.2)');
    // 差异窗
    if (B) { R(c, 81, 131, 5, 6, '#ffd45c'); C(c, 83.5, 134, 6, 'rgba(255,212,92,.3)'); R(c, 82, 132, 3, 3, '#fff1c0'); }
    else { R(c, 81, 131, 5, 6, '#24305c'); }
    R(c, 26, 128, 4, 5, '#24305c'); R(c, 64, 124, 4, 5, '#24305c');

    // 海鸥（静态一只，B 多一只）
    function gull(x, y, s) {
      c.strokeStyle = '#f3f0e0'; c.lineWidth = 2.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 8 * s, y); c.quadraticCurveTo(x - 4 * s, y - 5 * s, x, y); c.quadraticCurveTo(x + 4 * s, y - 5 * s, x + 8 * s, y); c.stroke();
    }
    gull(176, 68, 1);
    if (B) gull(200, 53, 1.15);

    // —— 帆船（差异：B 主帆多红条） ——
    R(c, 152, 102, 4, 58, '#6b4224'); R(c, 154, 100, 14, 8, '#e0473f');
    poly(c, [[150, 156], [150, 108], [132, 156]], '#f6ecd6');
    poly(c, [[150, 156], [150, 108], [140, 156]], '#e9dcc0');
    if (B) poly(c, [[141, 132], [150, 132], [150, 140], [138, 140]], '#e0473f');
    poly(c, [[158, 156], [158, 116], [176, 156]], '#f0e6cc');
    poly(c, [[158, 156], [158, 116], [166, 156]], '#dfd2b2');
    poly(c, [[118, 158], [194, 158], [184, 172], [128, 172]], '#a55c32');
    R(c, 120, 158, 74, 4, '#d49a62'); R(c, 126, 166, 60, 2, '#7a3f20');
    C(c, 134, 160, 2, '#ffe9a8'); C(c, 146, 160, 2, '#ffe9a8'); C(c, 158, 160, 2, '#ffe9a8');

    // —— 码头灯笼（差异：黄 / 粉） ——
    R(c, 246, 88, 6, 110, '#3a2520'); R(c, 246, 88, 24, 6, '#3a2520');
    R(c, 264, 94, 2, 8, '#2a1d2e');
    C(c, 265, 111, 17, B ? 'rgba(255,111,145,.3)' : 'rgba(255,212,92,.32)');
    R(c, 255, 102, 20, 4, '#2a1d2e');
    if (!B) { R(c, 258, 106, 14, 15, '#ffd45c'); R(c, 261, 108, 4, 11, '#fff1c0'); }
    else { R(c, 258, 106, 14, 15, '#ff6f91'); R(c, 261, 108, 4, 11, '#ffd0de'); }
    R(c, 265, 106, 2, 15, '#2a1d2e'); R(c, 257, 121, 16, 4, '#2a1d2e'); R(c, 261, 125, 8, 3, '#2a1d2e');
    // 码头立柱
    R(c, 244, 150, 8, 46, '#3a2520'); R(c, 242, 150, 12, 5, '#5c3a2a');

    // —— 漂流瓶（差异：B 才有） ——
    if (B) {
      C(c, 288, 172, 13, 'rgba(159,232,255,.2)');
      R(c, 278, 168, 16, 8, '#9fe8ff'); R(c, 276, 170, 3, 4, '#d9f6ff');
      R(c, 294, 170, 6, 4, '#9fe8ff'); R(c, 299, 169, 3, 6, '#d9a05c');
      R(c, 283, 170, 8, 4, '#fff1d0'); R(c, 285, 171, 4, 2, '#d9a05c');
      R(c, 280, 169, 10, 1, '#ffffff');
    }

    // —— 栈桥（前景） ——
    R(c, 0, 196, 360, 24, '#8a5a34');
    R(c, 0, 196, 360, 4, '#b37745');
    for (let x = 0; x < 360; x += 26) R(c, x, 196, 2, 24, '#5e3a1e');
    for (let i = 0; i < 9; i++) R(c, (i * 47 + 9) % 340, 203 + (i % 3) * 5, 10, 2, '#6e4526');
    for (let x = 14; x < 360; x += 70) { C(c, x, 198, 3, '#3a2520'); }

    // —— 木箱 + 黑猫（差异：B 才有黑猫） ——
    bake(c, 192, 158, 46, 38, '#b37745', 5);
    R(c, 192, 158, 46, 4, '#d49a62');
    R(c, 196, 166, 38, 3, '#8a5a30'); R(c, 196, 184, 38, 3, '#8a5a30');
    c.strokeStyle = '#7a4a26'; c.lineWidth = 4; c.beginPath(); c.moveTo(195, 190); c.lineTo(235, 164); c.stroke();
    R(c, 209, 170, 12, 10, '#fff1d0'); R(c, 211, 173, 8, 2, '#8a5a30'); R(c, 211, 176, 5, 2, '#8a5a30');
    if (B) {
      c.strokeStyle = '#17122c'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(222, 156); c.quadraticCurveTo(236, 152, 232, 140); c.stroke();
      c.fillStyle = '#17122c'; c.beginPath(); c.ellipse(215, 147, 10, 12, 0, 0, Math.PI * 2); c.fill();
      C(c, 215, 134, 9, '#17122c');
      poly(c, [[207, 131], [209, 121], [214, 127]], '#17122c');
      poly(c, [[223, 131], [221, 121], [216, 127]], '#17122c');
      R(c, 209, 130, 4, 3, '#ffd45c'); R(c, 218, 130, 4, 3, '#ffd45c');
      R(c, 210, 131, 1.6, 3, '#17122c'); R(c, 218.6, 131, 1.6, 3, '#17122c');
      R(c, 214, 136, 2.4, 2, '#ff9ab0');
      R(c, 205, 139, 20, 3, '#e0473f');
      C(c, 215, 146, 17, 'rgba(23,18,44,.18)');
    }
  }

  const SCENES = [null, drawMarket, drawWarehouse, drawDock];

  function drawMarkers(c, idx, levelDiffs, forWhich) {
    const order = levelDiffs;
    for (let k = 0; k < order.length; k++) {
      if (!found.includes(k)) continue;
      const d = order[k];
      const r = Math.round(d.r * 0.72 + 4);
      ring(c, d.x, d.y, r, 'rgba(20,16,40,.85)', 6);
      ring(c, d.x, d.y, r, '#ffd45c', 3);
      const bx = Math.round(d.x + r * 0.82), by = Math.round(d.y - r * 0.82);
      C(c, bx, by, 9, '#1e1838'); C(c, bx, by, 7, '#ffd45c');
      c.fillStyle = '#1e1838'; c.font = '900 11px "Arial Black", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(found.indexOf(k) + 1), bx, by + 0.5);
    }
    for (let m = 0; m < wrongMarks.length; m++) {
      const wm = wrongMarks[m];
      if (wm.which !== forWhich) continue;
      c.strokeStyle = '#3a0d12'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(wm.x - 8, wm.y - 8); c.lineTo(wm.x + 8, wm.y + 8); c.moveTo(wm.x + 8, wm.y - 8); c.lineTo(wm.x - 8, wm.y + 8); c.stroke();
      c.strokeStyle = '#ff4f5a'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(wm.x - 8, wm.y - 8); c.lineTo(wm.x + 8, wm.y + 8); c.moveTo(wm.x + 8, wm.y - 8); c.lineTo(wm.x - 8, wm.y + 8); c.stroke();
    }
  }

  function drawBoth() {
    if (!inited) return;
    const lv = LEVELS[level];
    const sc = SCENES[lv.scene];
    [0, 1].forEach((which) => {
      const ctx = which ? ctxB : ctxA;
      ctx.clearRect(0, 0, W, H);
      sc(ctx, which === 1);
      drawMarkers(ctx, which, lv.diffs, which);
    });
  }

  function init() {
    if (inited) return;
    cvA = document.getElementById('spot-left'); cvB = document.getElementById('spot-right');
    if (!cvA || !cvB) return;
    cvA.width = W; cvA.height = H; cvB.width = W; cvB.height = H;
    ctxA = cvA.getContext('2d'); ctxB = cvB.getContext('2d');
    cvA.addEventListener('pointerdown', (e) => handlePointer(0, e));
    cvB.addEventListener('pointerdown', (e) => handlePointer(1, e));
    inited = true;
    drawBoth();
  }

  function handlePointer(which, ev) {
    if (!inited || state !== 'playing' || !active) return;
    ev.preventDefault();
    const cv = which ? cvB : cvA;
    const rect = cv.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * W;
    const y = ((ev.clientY - rect.top) / rect.height) * H;
    clickAt(x, y, which);
  }

  function start(lv) {
    init();
    level = TH.clamp(lv === undefined ? level : lv, 0, LEVELS.length - 1);
    timeLeft = LEVEL_TIME; wrong = 0; found = []; wrongMarks = [];
    if (level === 0) totalWrong = 0;
    state = 'playing'; active = true;
    drawBoth();
  }
  function stop() { state = 'idle'; active = false; wrongMarks = []; }
  function nextLevel() { if (level < LEVELS.length - 1) start(level + 1); }
  function restartLevel() { start(level); }

  function clickAt(x, y, which) {
    if (state !== 'playing' || !active) return false;
    const lv = LEVELS[level];
    let best = -1, bd = 1e9;
    for (let k = 0; k < lv.diffs.length; k++) {
      if (found.includes(k)) continue;
      const d = lv.diffs[k];
      const dist = Math.hypot(x - d.x, y - d.y);
      if (dist <= d.r && dist < bd) { bd = dist; best = k; }
    }
    if (best >= 0) {
      found.push(best);
      Sfx.found();
      drawBoth();
      if (Spot.onFound) Spot.onFound({ index: best, label: lv.diffs[best].label, count: found.length, total: NEED, x, y });
      if (found.length >= NEED) {
        state = 'levelClear'; active = false;
        if (level < LEVELS.length - 1) {
          Sfx.levelUp();
          if (Spot.onLevelClear) Spot.onLevelClear({ level, timeLeft: Math.max(0, timeLeft), wrong, next: level + 1 });
        } else {
          Sfx.levelUp();
          if (Spot.onWin) Spot.onWin({ levels: LEVELS.length, timeLeft: Math.max(0, timeLeft), wrong, totalWrong });
        }
      }
      return true;
    }
    wrong++; totalWrong++;
    timeLeft = Math.max(0, timeLeft - PENALTY);
    Sfx.wrong();
    wrongMarks.push({ x, y, which, until: performance.now() + 480 });
    drawBoth();
    if (Spot.onWrong) Spot.onWrong({ x, y, penalty: PENALTY, timeLeft: Math.max(0, timeLeft) });
    if (timeLeft <= 0) finishFail('时间到了！还有不同没找出来');
    return false;
  }

  function finishFail(reason) {
    if (state !== 'playing') return;
    state = 'failed'; active = false;
    Sfx.fail();
    if (Spot.onFail) Spot.onFail({ reason, level, found: found.length, total: NEED });
  }

  function update(dt) {
    if (!inited || !active) return;
    if (state === 'playing') {
      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) { finishFail('时间到了！还有不同没找出来'); return; }
    }
    if (wrongMarks.length) {
      const now = performance.now();
      const before = wrongMarks.length;
      wrongMarks = wrongMarks.filter((m) => m.until > now);
      if (wrongMarks.length !== before) drawBoth();
    }
  }

  function getHud() {
    const lv = LEVELS[level];
    return {
      level, levelName: lv ? lv.name : '', levelCount: LEVELS.length,
      found: found.length, total: NEED, timeLeft: Math.max(0, timeLeft), limit: LEVEL_TIME,
      state, wrong, foundLabels: found.map((k) => lv.diffs[k].label),
    };
  }

  const Spot = {
    init, start, stop, update, nextLevel, restartLevel, getHud, levels: LEVELS,
    onFound: null, onWrong: null, onLevelClear: null, onWin: null, onFail: null,
    get active() { return active; },
    get state() { return state; },
    get level() { return level; },
    debug: {
      diffs() { return LEVELS[level].diffs.map((d, i) => ({ i, x: d.x, y: d.y, r: d.r, label: d.label, found: found.includes(i) })); },
      clickLogical(x, y, which) { return clickAt(x, y, which === undefined ? 0 : which); },
      find(i) { const d = LEVELS[level].diffs[i]; return d ? clickAt(d.x, d.y, 0) : false; },
      miss() { return clickAt(5, 5, 0); },
      findRest() { const lv = LEVELS[level]; for (let i = 0; i < lv.diffs.length; i++) if (!found.includes(i)) { if (!clickAt(lv.diffs[i].x, lv.diffs[i].y, 0)) break; } return found.length; },
      setTime(t) { timeLeft = t; },
      state() { return { level, state, active, timeLeft, wrong, found: found.slice(), totalWrong }; },
    },
  };
  TH.Spot = Spot;
})();
