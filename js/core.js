"use strict";
(function () {
  const TH = (window.TH = window.TH || {});

  TH.$ = (id) => document.getElementById(id);
  TH.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  TH.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  TH.lerp = (a, b, t) => a + (b - a) * t;
  TH.damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
  TH.rand = (a, b) => a + Math.random() * (b - a);
  TH.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  TH.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  TH.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  TH.fmtTime = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60),
      s = sec % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  };
  TH.hex = (n) => "#" + Number(n).toString(16).padStart(6, "0");

  // ---------------- 五栋训练屋定义 ----------------
  TH.houses = [
    {
      id: 1,
      key: "parkour",
      name: "闪避训练屋",
      short: "闪避",
      skill: "躲避警察",
      color: "#3f8cff",
      dark: "#2259b8",
      roof: 0x3f7fd6,
      wall: 0xf2e4c9,
      trim: 0x2a5aa8,
      awning: ["#3f8cff", "#fff1d0"],
      x: -17.75,
      z: 30.74,
      rot: (Math.PI * 5) / 6,
      modalDesc:
        "第一课：被警察盯上时，怎么跑掉？训练开始后，你会沿着小镇后巷全力奔跑，警察紧追在后。撞到障碍物一次，警察会一下子逼近；撞到第二次，就会被抓走！沿途还有金币可以捡，跑完自动存进钱包，去衣橱换新衣服。",
      rules: [
        "A / D 或 ← / → 左右换道",
        "W / ↑ / 空格 跳跃 · S / ↓ 滑铲",
        "撞一次警察逼近，撞第二次直接被抓",
        "沿途收集金币，跑完 480 米过关，金币自动入账",
      ],
      startLabel: "开始训练",
    },
    {
      id: 2,
      key: "mole",
      name: "反应训练屋",
      short: "反应",
      skill: "打地鼠",
      color: "#ff8a3d",
      dark: "#c2551b",
      roof: 0xe2693d,
      wall: 0xf6d7a8,
      trim: 0xb64a2b,
      awning: ["#ff8a3d", "#fff1d0"],
      x: -35.5,
      z: 0,
      rot: Math.PI / 2,
      modalDesc:
        "第二课：手要比眼睛更快。九个小洞里会随机探出地鼠，在规定时间内敲中足够数量才算合格。注意，戴警帽的“诱饵鼠”可不能打！",
      rules: [
        "25 秒内敲中 12 只地鼠",
        "鼠标点击地鼠，或按数字键 1 - 9",
        "敲到戴警帽的诱饵鼠，时间扣 2 秒",
        "时间用完还没达标，就要重新训练",
      ],
      startLabel: "开始训练",
    },
    {
      id: 3,
      key: "shoot",
      name: "神射训练屋",
      short: "神射",
      skill: "气球射击",
      color: "#2fbfa8",
      dark: "#167c6d",
      roof: 0x2f9e8f,
      wall: 0xe8e0cd,
      trim: 0x1f7569,
      awning: ["#2fbfa8", "#fff1d0"],
      x: -17.75,
      z: -30.74,
      rot: Math.PI / 6,
      modalDesc:
        "第三课：出手就要命中。房间的各个角落藏着 9 个气球，而你只有 9 发子弹。规定时间内，每一个气球都要一发即中；打空一发，就得重新训练。",
      rules: [
        "晃动鼠标环视房间，左键 / 空格开枪",
        "找到全部 9 个气球，每个只用一发打爆",
        "限时 45 秒，打空或超时都要重新训练",
        "按 ESC 可以暂停或退出训练",
      ],
      startLabel: "开始训练",
    },
    {
      id: 4,
      key: "spot",
      name: "细节训练屋",
      short: "细节",
      skill: "找出不同",
      color: "#a06bff",
      dark: "#5e38b3",
      roof: 0x8d5bd6,
      wall: 0xf3e2ef,
      trim: 0x633bb0,
      awning: ["#a06bff", "#fff1d0"],
      x: 17.75,
      z: -30.74,
      rot: -Math.PI / 6,
      modalDesc:
        "第四课：真相藏在细节里。每关会给出两幅几乎一样的画，里面有 9 处不同。把 9 处全部找出来才能过关，一共 3 关，时间用完就得重来。",
      rules: [
        "点击任意一幅画中的不同之处",
        "每关 9 处不同，限时 90 秒",
        "点错会扣 3 秒，已找到的会用圆圈标出",
        "连续通过 3 关才算训练合格",
      ],
      startLabel: "开始训练",
    },
    {
      id: 5,
      key: "memory",
      name: "记忆训练屋",
      short: "记忆",
      skill: "记忆翻牌",
      color: "#f25f8f",
      dark: "#a52a55",
      roof: 0xc8577a,
      wall: 0xefe0cf,
      trim: 0x8f3553,
      awning: ["#f25f8f", "#fff1d0"],
      x: 35.5,
      z: 0,
      rot: -Math.PI / 2,
      modalDesc:
        "最后一课：把看过的东西记在心里。翻开卡片，记住图案的位置，把成对的卡片全部配对吧。通过 6 对、8 对两关就算过关；第 3 关 12 对是加赛，通过了额外奖励 50 金币。",
      rules: [
        "点击卡片翻开，每次翻两张",
        "两张图案相同即配对成功，不同会自动盖回",
        "前两关：6 对 → 8 对，全部配对完就算过关",
        "第 3 关加赛 12 对：赢了额外奖励 50 金币",
      ],
      startLabel: "开始训练",
    },
  ];
  TH.houseByKey = {};
  TH.houses.forEach((h) => {
    TH.houseByKey[h.key] = h;
  });

  // ---------------- 跑酷地点 ----------------
  TH.parkourThemes = [
    {
      id: "station",
      name: "车站",
      label: "车站月台",
      desc: "沿着月台一路狂奔，小心行李箱和检票口",
    },
    {
      id: "airport",
      name: "机场",
      label: "机场跑道",
      desc: "穿过跑道和登机口，在飞机旁甩掉警察",
    },
    {
      id: "mall",
      name: "商场",
      label: "商场长廊",
      desc: "在霓虹橱窗之间穿梭，小心礼盒和促销牌",
    },
  ];

  // ---------------- 小镇商店（不属于五栋训练屋，不影响毕业） ----------------
  TH.shop = {
    id: 6,
    key: "shop",
    name: "小偷衣橱",
    short: "衣橱",
    skill: "金币换新装",
    color: "#e060d8",
    dark: "#8f2b8a",
    roof: 0xc04bb8,
    wall: 0xf6e0f3,
    trim: 0x8a2a86,
    awning: ["#e060d8", "#fff1d0"],
    x: 17.75,
    z: 30.74,
    rot: (-Math.PI * 5) / 6,
    modalDesc:
      "用跑酷赚来的金币换新衣服！这里有许多好看的单品和整套套装，每件衣服都有时尚值，买下就能立刻穿上，时尚值越高在时尚排行榜上越靠前。",
    rules: [
      "跑酷拾取金币，金币自动存进钱包",
      "点击卡片可以试穿，确认后购买",
      "套装时尚值更高，越贵的越拉风",
      "时尚值实时计入时尚排行榜",
    ],
    startLabel: "逛逛衣橱",
  };
  // ---------------- 好运娱乐场（不属于五栋训练屋，不影响毕业） ----------------
  TH.casino = {
    id: 7,
    key: "casino",
    name: "好运娱乐场",
    short: "娱乐场",
    skill: "小赌怡情",
    color: "#d9445a",
    dark: "#8a1f33",
    roof: 0xa62b45,
    wall: 0xf3e0dc,
    trim: 0x7a1f2f,
    awning: ["#d9445a", "#ffd45c"],
    x: 0,
    z: -35.5,
    rot: 0,
    modalDesc:
      "欢迎光临好运娱乐场！这里有三款小游戏：老虎机（每次 30 金币）、骰宝（猜大 / 小或押点数）和单挑 AI 的德州扑克。五栋训练屋全部通关后才会开放，还要把天色切到黄昏或夜晚才能进去玩。赢了赚金币，输了也别上头，小赌怡情哦。",
    rules: [
      "五栋训练屋全部通关后才开放，白天门口挂着休息牌",
      "黄昏或夜晚才营业，白天请先切天色",
      "老虎机：每次 30 金币，三个图案相同开大奖",
      "骰宝：猜大 / 小、押点数总和或围骰",
      "德州扑克：和 AI 单挑，弃牌 / 跟注 / 加注 / 全下",
      "离开娱乐场时自动把牌桌筹码兑回金币",
    ],
    startLabel: "进去玩两把",
  };
  // ---------------- 极速汽车 4S 店（不属于五栋训练屋，不影响毕业） ----------------
  TH.dealer = {
    id: 8,
    key: "dealer",
    name: "极速汽车 4S 店",
    short: "4S 店",
    skill: "买车 · 换皮肤",
    color: "#2fa84f",
    dark: "#1a6b30",
    roof: 0x2f9e4a,
    wall: 0xdfeee0,
    trim: 0x1a5a2c,
    awning: ["#2fa84f", "#fff1d0"],
    x: 30.74,
    z: -17.75,
    rot: -Math.PI / 3,
    modalDesc:
      "欢迎光临极速汽车 4S 店！这里有 3 档自行车、6 档家用汽车，还有一辆顶级跑车。所有车的速度都按「走路速度」的倍数计算：自行车是走路的 1.1 倍，汽车和跑车统一是走路的 1.2 倍。买车时可以单独挑选皮肤，皮肤另算金币，之后也能随时回来换。",
    rules: [
      "自行车（300 / 390 / 500 金币）：速度是走路的 1.1 倍",
      "汽车（1000 / 2500 / 3000 / 5000 / 7500 / 9600 金币）：速度是走路的 1.2 倍",
      "跑车（10000 金币）：速度是走路的 1.2 倍",
      "买任何车都可以搭配皮肤，皮肤单独收费，原厂漆免费",
      "拥有车辆后，在小镇里按 R 或点 HUD 的「载具」按钮上车 / 下车",
    ],
    startLabel: "进去看车",
  };
  // ---------------- 载具（速度 = 走路速度 × mult） ----------------
  TH.vehicleTypeNames = { bike: "自行车", car: "汽车", super: "跑车" };
  TH.vehicles = [
    {
      id: "bike1",
      type: "bike",
      name: "小黄鸭单车",
      price: 300,
      mult: 1.1,
      body: "#ffd23f",
      accent: "#fff7e8",
      dark: "#c99a1e",
      desc: "轻便的单速小单车，车头还挂着一只小黄鸭铃铛，比走路快一点。",
    },
    {
      id: "bike2",
      type: "bike",
      name: "薄荷变速车",
      price: 390,
      mult: 1.1,
      body: "#4fd1a5",
      accent: "#fff7e8",
      dark: "#23806a",
      desc: "带变速齿轮的薄荷绿单车，骑起来轻快又省力。",
    },
    {
      id: "bike3",
      type: "bike",
      name: "烈焰公路车",
      price: 500,
      mult: 1.1,
      body: "#ff5a3c",
      accent: "#ffd45c",
      dark: "#a8301c",
      desc: "弯把公路车，车身轻巧，是自行车里的王者。",
    },
    {
      id: "car1",
      type: "car",
      name: "奶糖小轿车",
      price: 1000,
      mult: 1.2,
      body: "#fff1d0",
      accent: "#ff8a3d",
      dark: "#c9b48d",
      desc: "奶油色的入门小轿车，圆滚滚的车灯很讨喜，是小镇里最常见的第一辆车。",
    },
    {
      id: "car2",
      type: "car",
      name: "橘子汽水车",
      price: 2500,
      mult: 1.2,
      body: "#ff8a3d",
      accent: "#fff1d0",
      dark: "#b3521a",
      desc: "亮橙色两厢小车，像一瓶刚开的橘子汽水，开起来精神十足。",
    },
    {
      id: "car3",
      type: "car",
      name: "晴空蓝轿跑",
      price: 3000,
      mult: 1.2,
      body: "#3f8cff",
      accent: "#fff7e8",
      dark: "#2259b8",
      desc: "流线型蓝色轿跑，车顶线条顺滑，开起来稳稳当当。",
    },
    {
      id: "car4",
      type: "car",
      name: "樱花敞篷车",
      price: 5000,
      mult: 1.2,
      body: "#ff8fb3",
      accent: "#fff1f6",
      dark: "#c2507a",
      desc: "粉色敞篷小跑车，车尾飘着丝带，开过樱花林最合适不过。",
    },
    {
      id: "car5",
      type: "car",
      name: "暗夜黑武士",
      price: 7500,
      mult: 1.2,
      body: "#2a2d45",
      accent: "#ffd45c",
      dark: "#14162a",
      desc: "哑光黑车身配金色腰线，低调又霸气，夜里只留下两道尾灯。",
    },
    {
      id: "car6",
      type: "car",
      name: "鎏金皇家轿跑",
      price: 9600,
      mult: 1.2,
      body: "#e9a52c",
      accent: "#fff3c4",
      dark: "#a06a12",
      desc: "鎏金车漆的豪华轿跑，车头立着金色徽标，离顶级跑车只差一步。",
    },
    {
      id: "sport1",
      type: "super",
      name: "赤焰超跑",
      price: 10000,
      mult: 1.2,
      body: "#ff3d4f",
      accent: "#ffd45c",
      dark: "#a31f2f",
      desc: "4S 店的镇店之宝！低矮楔形车身、大尾翼和发光尾灯，开起来和小轿车一样是走路的 1.2 倍速。",
    },
  ];
  // 车辆皮肤（全局清单，任何车都能换；原厂漆免费，其余单独收费）
  TH.vehicleSkins = [
    {
      id: "stock",
      name: "原厂漆",
      price: 0,
      body: "",
      accent: "",
      desc: "每辆车出厂自带的配色，免费。",
    },
    {
      id: "gold",
      name: "流光金",
      price: 120,
      body: "#e9b53c",
      accent: "#fff3c4",
      dark: "#8f6512",
      metal: 0.85,
      rough: 0.24,
      desc: "高反光的鎏金车漆，太阳底下闪闪发亮。",
    },
    {
      id: "sakura",
      name: "樱花粉",
      price: 120,
      body: "#ffa3c4",
      accent: "#ffffff",
      dark: "#c2507a",
      rough: 0.42,
      desc: "柔和的樱花粉，车身上点缀白色花瓣纹。",
    },
    {
      id: "mint",
      name: "薄荷汽水",
      price: 150,
      body: "#6fe0b8",
      accent: "#fffbe8",
      dark: "#23806a",
      rough: 0.45,
      desc: "清凉的薄荷绿，像夏天的一瓶冰汽水。",
    },
    {
      id: "ice",
      name: "冰川蓝",
      price: 200,
      body: "#7fd8ff",
      accent: "#ffffff",
      dark: "#2f7fb8",
      glow: "#bfefff",
      rough: 0.3,
      desc: "冰晶般的浅蓝车漆，车底透出淡淡的冷光。",
    },
    {
      id: "midnight",
      name: "暗夜骑士",
      price: 180,
      body: "#23253a",
      accent: "#ffd45c",
      dark: "#0e0f1c",
      metal: 0.6,
      rough: 0.35,
      desc: "深邃的暗夜黑配金色拉花，低调又有气场。",
    },
    {
      id: "camo",
      name: "丛林迷彩",
      price: 200,
      body: "#6b8f3f",
      accent: "#2f4a26",
      dark: "#3a5a2a",
      camo: true,
      rough: 0.85,
      desc: "深浅绿交错的丛林迷彩，潜伏在树林里很难被发现。",
    },
    {
      id: "flame",
      name: "烈焰涂装",
      price: 220,
      body: "#ff5a2c",
      accent: "#ffd23f",
      dark: "#8f2a12",
      flame: true,
      rough: 0.4,
      desc: "橙红底色上蹿起金色火焰拉花，开起来像一团火。",
    },
    {
      id: "sunset",
      name: "落日霞光",
      price: 240,
      body: "#ff7a5c",
      accent: "#b06bff",
      dark: "#8f3a6a",
      glow: "#ffb08a",
      metal: 0.5,
      rough: 0.3,
      desc: "橙粉到紫霞的双色渐变，像把黄昏披在了车身上。",
    },
    {
      id: "neon",
      name: "霓虹赛博",
      price: 260,
      body: "#1c1848",
      accent: "#3ff5ff",
      dark: "#0d0b28",
      glow: "#3ff5ff",
      emissive: true,
      rough: 0.35,
      desc: "深紫底色配青色发光灯带，充满未来赛博感。",
    },
    {
      id: "chrome",
      name: "镜面银",
      price: 300,
      body: "#dfe6ee",
      accent: "#ffffff",
      dark: "#8a95a6",
      metal: 1.0,
      rough: 0.08,
      desc: "像镜子一样的镀铬银，能映出整个小镇的光。",
    },
    {
      id: "rainbow",
      name: "彩虹独角兽",
      price: 320,
      body: "#ff8fd0",
      accent: "#7fe6ff",
      dark: "#a05ac9",
      rainbow: true,
      glow: "#ffe27a",
      rough: 0.32,
      desc: "粉紫蓝黄渐变的梦幻彩虹涂装，车顶还顶着一只金色小角。",
    },
  ];
  TH.vehicleById = {};
  TH.vehicles.forEach((v) => {
    TH.vehicleById[v.id] = v;
  });
  TH.vehicleSkinById = {};
  TH.vehicleSkins.forEach((k) => {
    TH.vehicleSkinById[k.id] = k;
  });
  TH.getVehicle = (id) => TH.vehicleById[id] || null;
  TH.getVehicleSkin = (id) => TH.vehicleSkinById[id] || TH.vehicleSkins[0];
  // 小镇里所有建筑（5 栋训练屋 + 衣橱 + 娱乐场 + 4S 店）
  TH.buildings = TH.houses.concat([TH.shop, TH.casino, TH.dealer]);

  // ---------------- 小偷容貌选项 ----------------
  TH.avatarOptions = {
    genders: [
      { id: "boy", label: "男孩" },
      { id: "girl", label: "女孩" },
    ],
    // 发型（颜色由 hairColors 单独决定，任何发型都能染色）
    hairs: [
      { id: "spiky", label: "刺猬头" },
      { id: "bowl", label: "蘑菇头" },
      { id: "twin", label: "双马尾" },
      { id: "pony", label: "高马尾" },
      { id: "bob", label: "波波头" },
      { id: "buns", label: "双丸子" },
      { id: "curly", label: "卷卷头" },
      { id: "cap", label: "棒球帽" },
      { id: "beanie", label: "针织帽" },
    ],
    hairColors: [
      { id: "ink", label: "墨黑", color: "#2b2420" },
      { id: "brown", label: "栗棕", color: "#6b3f26" },
      { id: "blond", label: "亮金", color: "#f2c14e" },
      { id: "orange", label: "橘红", color: "#e8622c" },
      { id: "red", label: "火红", color: "#d93a3a" },
      { id: "pink", label: "樱粉", color: "#ff8fb3" },
      { id: "mint", label: "薄荷", color: "#4fd1a5" },
      { id: "sky", label: "湖蓝", color: "#3fa9f5" },
      { id: "purple", label: "梦幻紫", color: "#9b6bff" },
      { id: "silver", label: "银白", color: "#e6e9f2" },
    ],
    skins: [
      { id: "s1", label: "牛奶", color: "#ffe0c4" },
      { id: "s2", label: "蜜桃", color: "#f6c59b" },
      { id: "s3", label: "小麦", color: "#d99a6c" },
      { id: "s4", label: "可可", color: "#9c6647" },
    ],
    // 服装：price 为 0 的是免费基础款；price > 0 的需要去「小偷衣橱」用金币购买
    outfits: [
      {
        id: "ink",
        label: "夜行黑",
        color: "#2d3047",
        accent: "#ffd45c",
        dark: "#1c1e30",
        pants: "#26283c",
        shoe: "#181624",
        style: "basic",
        fashion: 5,
        price: 0,
        set: false,
        desc: "最经典的小偷套装，低调又耐脏，自带金色腰带扣。",
      },
      {
        id: "red",
        label: "赤焰红",
        color: "#d94f4f",
        accent: "#ffe1a8",
        dark: "#8f2c2c",
        pants: "#2f2f45",
        shoe: "#221b2e",
        style: "basic",
        fashion: 6,
        price: 0,
        set: false,
        desc: "热情似火的小夹克，跑起来像一团小火焰。",
      },
      {
        id: "teal",
        label: "松石绿",
        color: "#2a9d8f",
        accent: "#ffe08a",
        dark: "#17635a",
        pants: "#27364a",
        shoe: "#f2ead8",
        style: "basic",
        fashion: 6,
        price: 0,
        set: false,
        desc: "清爽的松石绿夹克，配奶白色运动鞋。",
      },
      {
        id: "gold",
        label: "蜜糖黄",
        color: "#e9a52c",
        accent: "#fff3c4",
        dark: "#a06a12",
        pants: "#3a3550",
        shoe: "#5c3a1e",
        style: "basic",
        fashion: 6,
        price: 0,
        set: false,
        desc: "像蜂蜜一样亮眼，配小皮靴元气满满。",
      },
      {
        id: "blue",
        label: "午夜蓝",
        color: "#3a6ea5",
        accent: "#ffd45c",
        dark: "#21456e",
        pants: "#242a44",
        shoe: "#d8e4f5",
        style: "basic",
        fashion: 6,
        price: 0,
        set: false,
        desc: "夜色中的蓝色夹克，金色拉链是点睛之笔。",
      },
      {
        id: "pink",
        label: "樱花粉",
        color: "#ff8fb3",
        accent: "#fff1f6",
        dark: "#c2507a",
        pants: "#3a3456",
        shoe: "#fff1f6",
        style: "basic",
        fashion: 7,
        price: 0,
        set: false,
        desc: "甜甜的樱花粉夹克，配软软的白球鞋。",
      },

      {
        id: "hoodie",
        label: "街头卫衣",
        color: "#ff8a3d",
        accent: "#fff1d0",
        dark: "#b3521a",
        pants: "#2c3552",
        shoe: "#fff1d0",
        style: "hoodie",
        fashion: 20,
        price: 80,
        set: false,
        desc: "带大兜帽和袋鼠兜的街头卫衣，抽绳一甩特别神气。",
      },
      {
        id: "sweater",
        label: "针织毛衣",
        color: "#f3e6cd",
        accent: "#e0473f",
        dark: "#c9b48d",
        pants: "#4a3f6b",
        shoe: "#7a4f2c",
        style: "sweater",
        fashion: 22,
        price: 95,
        set: false,
        desc: "奶油色针织毛衣，胸前织着红色菱格花纹，领口和袖口都是红色罗纹。",
      },
      {
        id: "plaid",
        label: "格子衬衫",
        color: "#d9534f",
        accent: "#2f3e5c",
        dark: "#9c3634",
        pants: "#3a4a6b",
        shoe: "#5c3a22",
        style: "plaid",
        fashion: 26,
        price: 105,
        set: false,
        desc: "红蓝格纹法兰绒衬衫，胸前小口袋加一排纽扣，复古又精神。",
      },
      {
        id: "sailor",
        label: "水手服",
        color: "#f6f8ff",
        accent: "#3f6fd8",
        dark: "#c3cbe4",
        pants: "#3f6fd8",
        shoe: "#1f2a56",
        style: "sailor",
        fashion: 26,
        price: 110,
        set: false,
        desc: "蓝领白水手服，胸前系着红色领巾，清爽又精神。",
      },
      {
        id: "denim",
        label: "牛仔夹克",
        color: "#3f6fb5",
        accent: "#ffd45c",
        dark: "#284b85",
        pants: "#2b2f4a",
        shoe: "#7a4f2c",
        style: "denim",
        fashion: 30,
        price: 120,
        set: false,
        desc: "水洗蓝牛仔夹克，双胸袋、翻领和金色铜扣，越穿越有味道。",
      },
      {
        id: "raincoat",
        label: "晴天小雨衣",
        color: "#ffd23f",
        accent: "#3f8cff",
        dark: "#c99a1e",
        pants: "#3f7fc1",
        shoe: "#ffd23f",
        style: "raincoat",
        fashion: 30,
        price: 125,
        set: false,
        desc: "明黄色连帽小雨衣，背后垂着小兜帽，配蓝色雨裤和雨靴。",
      },
      {
        id: "sport",
        label: "元气运动服",
        color: "#22b573",
        accent: "#fff7e8",
        dark: "#137a4c",
        pants: "#22304d",
        shoe: "#fff7e8",
        style: "sport",
        fashion: 34,
        price: 135,
        set: false,
        desc: "绿色运动外套，袖子有白色条纹，胸口印着 7 号号码布。",
      },
      {
        id: "overalls",
        label: "工装背带裤",
        color: "#4a7fc1",
        accent: "#ffd45c",
        dark: "#2c5a96",
        pants: "#3f6fb0",
        shoe: "#8a5a33",
        style: "overalls",
        fashion: 32,
        price: 140,
        set: false,
        desc: "明黄内搭配牛仔背带裤，两排金扣子超有元气。",
      },
      {
        id: "artist",
        label: "小画家围裙",
        color: "#f4efe4",
        accent: "#ff6f61",
        dark: "#c9c0ad",
        pants: "#4a4066",
        shoe: "#5c3a1e",
        style: "artist",
        fashion: 36,
        price: 150,
        set: false,
        desc: "白罩衫配红色画家贝雷帽，围裙上沾着五颜六色的颜料点。",
      },
      {
        id: "varsity",
        label: "学院棒球服",
        color: "#f7f3e8",
        accent: "#e0473f",
        dark: "#b8b2a4",
        pants: "#2f3554",
        shoe: "#f7f3e8",
        style: "varsity",
        fashion: 38,
        price: 170,
        set: false,
        desc: "红袖白身的学院棒球服，胸口有专属字母徽章。",
      },
      {
        id: "stripe",
        label: "海魂条纹衫",
        color: "#f6f4ec",
        accent: "#2f4a8a",
        dark: "#22356b",
        pants: "#2f3a5c",
        shoe: "#f6f4ec",
        style: "stripe",
        fashion: 36,
        price: 112,
        set: false,
        desc: "蓝白横条纹的长袖海魂衫，清爽干净，像刚从海边散步回来。",
      },
      {
        id: "cardigan",
        label: "学院开衫",
        color: "#f3e7d0",
        accent: "#c94f4f",
        dark: "#c9b593",
        pants: "#3b4468",
        shoe: "#6b4226",
        style: "cardigan",
        fashion: 38,
        price: 118,
        set: false,
        desc: "奶油色针织开衫内搭白衬衫和红领带，斯文又温柔。",
      },
      {
        id: "turtle",
        label: "薄荷高领毛衣",
        color: "#7fc4ad",
        accent: "#fff3d6",
        dark: "#4f8f7a",
        pants: "#3a3f5c",
        shoe: "#8a5a33",
        style: "turtle",
        fashion: 40,
        price: 124,
        set: false,
        desc: "软乎乎的薄荷绿高领毛衣，领口和袖口有奶白色罗纹，冬天穿正合适。",
      },
      {
        id: "tennis",
        label: "元气网球衫",
        color: "#fbfaf3",
        accent: "#2ea05f",
        dark: "#c9d2c6",
        pants: "#3c4a6b",
        shoe: "#2ea05f",
        style: "tennis",
        fashion: 42,
        price: 132,
        set: false,
        desc: "白色翻领 Polo 衫配绿色滚边和袖口条纹，胸前别着一枚小网球徽章。",
      },
      {
        id: "bomber",
        label: "飞行员夹克",
        color: "#5f7d5c",
        accent: "#ffb347",
        dark: "#3f5940",
        pants: "#2e3550",
        shoe: "#5c3a1e",
        style: "bomber",
        fashion: 44,
        price: 140,
        set: false,
        desc: "军绿色飞行员夹克，橙色罗纹领口和下摆，袖子上缝着橙色臂章。",
      },
      {
        id: "explorer",
        label: "探险家马甲",
        color: "#b89a6a",
        accent: "#3f8c6b",
        dark: "#85714a",
        pants: "#3f4a3c",
        shoe: "#6b4226",
        style: "explorer",
        fashion: 46,
        price: 150,
        set: false,
        desc: "卡其色多口袋马甲配绿色领巾，胸口别着指南针，随时准备出发冒险。",
      },
      {
        id: "barista",
        label: "咖啡师围裙",
        color: "#6b4a34",
        accent: "#f3e6cd",
        dark: "#4a3020",
        pants: "#2f2f45",
        shoe: "#3a2a1e",
        style: "barista",
        fashion: 48,
        price: 160,
        set: false,
        desc: "深棕色咖啡师围裙配奶白毛巾，围裙上绣着一杯冒热气的小咖啡。",
      },
      {
        id: "rock",
        label: "摇滚皮夹克",
        color: "#2c2c36",
        accent: "#e0473f",
        dark: "#17171e",
        pants: "#24304d",
        shoe: "#1a1822",
        style: "rock",
        fashion: 50,
        price: 170,
        set: false,
        desc: "黑色机车皮夹克配铆钉翻领和闪电胸针，内搭白T恤，酷到没朋友。",
      },

      {
        id: "star",
        label: "闪亮星星套装",
        color: "#7c5cff",
        accent: "#ffd45c",
        dark: "#432c9e",
        pants: "#342a6b",
        shoe: "#ffd45c",
        style: "star",
        fashion: 48,
        price: 210,
        set: true,
        desc: "紫色小披风配上大金星，跑起来像流星一样闪亮。",
      },
      {
        id: "wizard",
        label: "魔法学徒套装",
        color: "#5b3fb8",
        accent: "#ffd45c",
        dark: "#32207a",
        pants: "#3a2a78",
        shoe: "#2a1d4a",
        style: "wizard",
        fashion: 56,
        price: 250,
        set: true,
        desc: "尖顶魔法帽配长袍，帽檐上还缀着一圈金边。",
      },
      {
        id: "cowboy",
        label: "西部牛仔套装",
        color: "#c98a4b",
        accent: "#e0473f",
        dark: "#8a5a2c",
        pants: "#3a4a6b",
        shoe: "#6b4226",
        style: "cowboy",
        fashion: 58,
        price: 260,
        set: true,
        desc: "棕色马甲配红领巾和宽檐牛仔帽，胸口别着一枚金色警长星徽。",
      },
      {
        id: "dino",
        label: "恐龙睡衣套装",
        color: "#59c26b",
        accent: "#ffe27a",
        dark: "#2f8a45",
        pants: "#59c26b",
        shoe: "#ffd45c",
        style: "dino",
        fashion: 64,
        price: 285,
        set: true,
        desc: "绿色小恐龙连体睡衣，兜帽上有大眼睛和牙齿，背上竖着一排黄色背刺。",
      },
      {
        id: "bunny",
        label: "粉粉兔耳套装",
        color: "#ff8fb3",
        accent: "#ffffff",
        dark: "#c2507a",
        pants: "#ffd0e0",
        shoe: "#ff8fb3",
        style: "bunny",
        fashion: 64,
        price: 290,
        set: true,
        desc: "一对长长的兔耳朵加毛茸茸的小尾巴，可爱度拉满。",
      },
      {
        id: "chef",
        label: "甜品小厨神套装",
        color: "#fff7ea",
        accent: "#ff8fb3",
        dark: "#e0cbb9",
        pants: "#3a3456",
        shoe: "#ff8fb3",
        style: "chef",
        fashion: 68,
        price: 295,
        set: true,
        desc: "双排扣厨师服配高高厨师帽，粉色领巾和围裙爱心，像从甜品店走出来的小明星。",
      },
      {
        id: "pirate",
        label: "海盗船长套装",
        color: "#b23a3a",
        accent: "#ffd45c",
        dark: "#6f2020",
        pants: "#2f2a3f",
        shoe: "#1d1a26",
        style: "pirate",
        fashion: 72,
        price: 300,
        set: true,
        desc: "暗红船长外套、金色斜挎腰带和三角海盗帽，袖口翻着金边。",
      },
      {
        id: "ninja",
        label: "夜行忍者套装",
        color: "#242a40",
        accent: "#e0473f",
        dark: "#12141f",
        pants: "#1e2233",
        shoe: "#14131f",
        style: "ninja",
        fashion: 74,
        price: 330,
        set: true,
        desc: "蒙面夜行衣，红头带和红腰带在夜色里格外帅气。",
      },
      {
        id: "astro",
        label: "星际太空人套装",
        color: "#f2f4fb",
        accent: "#ff7a3d",
        dark: "#b8c0d6",
        pants: "#e8ecf5",
        shoe: "#7a8299",
        style: "astro",
        fashion: 80,
        price: 350,
        set: true,
        desc: "白色宇航服配橙色能量条、胸前控制面板和透明头盔罩，背后还背着小氧气舱。",
      },
      {
        id: "trench",
        label: "侦探风衣套装",
        color: "#c79a63",
        accent: "#ffd45c",
        dark: "#8a6238",
        pants: "#3a3f5c",
        shoe: "#5c3a1e",
        style: "trench",
        fashion: 84,
        price: 370,
        set: true,
        desc: "双排扣长款风衣，领子立起来，气质像大侦探。",
      },
      {
        id: "magician",
        label: "奇幻魔术师套装",
        color: "#2a2250",
        accent: "#ff5fb0",
        dark: "#151033",
        pants: "#1d1838",
        shoe: "#ffd45c",
        style: "magician",
        fashion: 86,
        price: 390,
        set: true,
        desc: "高顶礼帽、紫色燕尾服和缀满星星的披风，领结一正就能变出惊喜。",
      },
      {
        id: "knight",
        label: "星光骑士套装",
        color: "#c9d3e6",
        accent: "#ffd45c",
        dark: "#7d8aa6",
        pants: "#5a647e",
        shoe: "#8a93aa",
        style: "knight",
        fashion: 90,
        price: 400,
        set: true,
        desc: "银亮胸甲配金边肩甲和蓝披风，头盔上有金色羽饰，胸前嵌着一颗金色五角星。",
      },
      {
        id: "neon",
        label: "霓虹赛博套装",
        color: "#1c2148",
        accent: "#3ff5ff",
        dark: "#0f1230",
        pants: "#161a38",
        shoe: "#3ff5ff",
        style: "neon",
        fashion: 92,
        price: 420,
        set: true,
        desc: "会发光的青色条纹和护目镜，像从未来穿越来的小偷。",
      },
      {
        id: "idol",
        label: "舞台偶像套装",
        color: "#ff7fc4",
        accent: "#fff2a8",
        dark: "#c2478f",
        pants: "#f7f3ff",
        shoe: "#ffd45c",
        style: "idol",
        fashion: 94,
        price: 440,
        set: true,
        desc: "粉色亮片舞台外套配金色麦克风耳麦，胸口和腰间都是亮闪闪的星星。",
      },
      {
        id: "royal",
        label: "皇家怪盗套装",
        color: "#f7f1e3",
        accent: "#ffd45c",
        dark: "#c9b98f",
        pants: "#2b2a4a",
        shoe: "#ffd45c",
        style: "royal",
        fashion: 100,
        price: 480,
        set: true,
        desc: "燕尾服、红披风、金肩章和皇冠，怪盗团的最高礼遇。",
      },
      {
        id: "pharaoh",
        label: "黄金法老套装",
        color: "#ffd45c",
        accent: "#3f8cff",
        dark: "#c48a1a",
        pants: "#f2e4c4",
        shoe: "#ffd45c",
        style: "pharaoh",
        fashion: 106,
        price: 520,
        set: true,
        desc: "金光闪闪的法老条纹头巾、蓝金宽项圈和宝石腰带，是衣橱里最耀眼的镇店之宝。",
      },

      {
        id: "penguin",
        label: "企鹅绅士套装",
        color: "#252b40",
        accent: "#ffd45c",
        dark: "#141826",
        pants: "#252b40",
        shoe: "#ffb347",
        style: "penguin",
        fashion: 108,
        price: 330,
        set: true,
        desc: "圆滚滚的企鹅连体衣，白肚皮、小翅膀和橙色脚丫，走起路来一摇一摆。",
      },
      {
        id: "panda",
        label: "熊猫团团套装",
        color: "#f7f4ee",
        accent: "#2b2b33",
        dark: "#d8d2c6",
        pants: "#f7f4ee",
        shoe: "#2b2b33",
        style: "panda",
        fashion: 110,
        price: 345,
        set: true,
        desc: "黑白熊猫连体衣，兜帽上有两只圆耳朵和黑眼圈，肚皮软乎乎。",
      },
      {
        id: "frog",
        label: "青蛙雨衣套装",
        color: "#6ec25a",
        accent: "#ffe27a",
        dark: "#3f8f3a",
        pants: "#6ec25a",
        shoe: "#ffd23f",
        style: "frog",
        fashion: 112,
        price: 360,
        set: true,
        desc: "绿色小青蛙连帽雨衣，帽顶鼓着两只大眼睛，配黄色雨靴和奶黄肚皮。",
      },
      {
        id: "santa",
        label: "圣诞精灵套装",
        color: "#d93a3a",
        accent: "#fff7ea",
        dark: "#9c2222",
        pants: "#2f7a4a",
        shoe: "#2f6b3f",
        style: "santa",
        fashion: 114,
        price: 375,
        set: true,
        desc: "红大衣镶着白绒边，圣诞帽顶着一颗白绒球，绿裤子配小铃铛腰带。",
      },
      {
        id: "lion",
        label: "小狮子套装",
        color: "#f2b64a",
        accent: "#b5622a",
        dark: "#c9892c",
        pants: "#f2b64a",
        shoe: "#b5622a",
        style: "lion",
        fashion: 116,
        price: 390,
        set: true,
        desc: "金色鬃毛围成一圈的小狮子连体衣，圆耳朵和带毛球的尾巴超有精神。",
      },
      {
        id: "witch",
        label: "小魔女套装",
        color: "#3b2d6e",
        accent: "#ff9f43",
        dark: "#241a4a",
        pants: "#2e2455",
        shoe: "#ff9f43",
        style: "witch",
        fashion: 118,
        price: 405,
        set: true,
        desc: "紫色小魔女短裙配橙色缎带，尖顶帽上系着大蝴蝶结，扫帚随时准备起飞。",
      },
      {
        id: "detective",
        label: "小侦探套装",
        color: "#a98255",
        accent: "#e0473f",
        dark: "#7b5a36",
        pants: "#3b4560",
        shoe: "#4a3220",
        style: "detective",
        fashion: 120,
        price: 420,
        set: true,
        desc: "格纹猎鹿帽、带披肩的侦探风衣，腰间还挂着一把放大镜，没有线索能逃过你。",
      },
      {
        id: "samurai",
        label: "浪人武士套装",
        color: "#2f3d5c",
        accent: "#e0473f",
        dark: "#1e2740",
        pants: "#3a4a6b",
        shoe: "#2a2230",
        style: "samurai",
        fashion: 124,
        price: 440,
        set: true,
        desc: "深蓝羽织配红色头带，双肩披着甲片，额前系带随风飘扬。",
      },
      {
        id: "sunflower",
        label: "花仙子套装",
        color: "#6fcf7f",
        accent: "#ff9eb0",
        dark: "#3f9150",
        pants: "#6fcf7f",
        shoe: "#ffd45c",
        style: "sunflower",
        fashion: 126,
        price: 455,
        set: true,
        desc: "叶子小短裙配花瓣裙摆，头顶戴着粉白小花编成的花环，像从花园里飞出来的小精灵。",
      },
      {
        id: "devil",
        label: "小恶魔套装",
        color: "#3a2440",
        accent: "#e0473f",
        dark: "#221428",
        pants: "#2a1c30",
        shoe: "#e0473f",
        style: "devil",
        fashion: 128,
        price: 468,
        set: true,
        desc: "暗紫色小礼服配红领结，头顶一对红色小弯角，背后还有一对蝙蝠小翅膀和箭头尾巴。",
      },
      {
        id: "angel",
        label: "小天使套装",
        color: "#fffaf0",
        accent: "#ffd45c",
        dark: "#e6d6b8",
        pants: "#fffaf0",
        shoe: "#ffd45c",
        style: "angel",
        fashion: 130,
        price: 480,
        set: true,
        desc: "奶白色小礼服镶着金边，头顶悬着金色光环，背后展开一对洁白的小翅膀。",
      },
      {
        id: "snow",
        label: "冰雪精灵套装",
        color: "#cfeaff",
        accent: "#ffffff",
        dark: "#7fb4e6",
        pants: "#dff2ff",
        shoe: "#bfe0ff",
        style: "snow",
        fashion: 134,
        price: 500,
        set: true,
        desc: "冰蓝色长裙配白色毛绒披肩，雪花王冠上嵌着冰晶宝石，裙摆像结了一层霜。",
      },
      {
        id: "butterfly",
        label: "蝴蝶仙子套装",
        color: "#b58cff",
        accent: "#ffd45c",
        dark: "#7a55cf",
        pants: "#efe6ff",
        shoe: "#b58cff",
        style: "butterfly",
        fashion: 136,
        price: 520,
        set: true,
        desc: "淡紫色纱裙配金边，背后是一对会变色的大翅膀，头顶两根卷卷的触角。",
      },
      {
        id: "dragon",
        label: "幼龙骑士套装",
        color: "#3f8f8a",
        accent: "#ffd45c",
        dark: "#22595a",
        pants: "#2c4a52",
        shoe: "#ffd45c",
        style: "dragon",
        fashion: 140,
        price: 545,
        set: true,
        desc: "青绿色龙鳞甲配金色龙角头冠，背后拖着一条带金刺的龙尾巴，威风凛凛。",
      },
      {
        id: "robot",
        label: "未来机器人套装",
        color: "#c9d3e6",
        accent: "#ff7a3d",
        dark: "#7d8aa6",
        pants: "#5a647e",
        shoe: "#8a93aa",
        style: "robot",
        fashion: 144,
        price: 570,
        set: true,
        desc: "银色机械盔甲配发光面罩和胸口能量条，头顶转着一根小天线，像从未来穿越而来的小机器人。",
      },

      {
        id: "kimono",
        label: "樱吹雪浴衣",
        color: "#ffd9e6",
        accent: "#e0476e",
        dark: "#c98aa3",
        pants: "#3a3456",
        shoe: "#8a5a33",
        style: "kimono",
        fashion: 146,
        price: 185,
        set: false,
        desc: "粉白樱花浴衣配玫红腰带，腰侧系着蝴蝶结，背后别着一朵小樱花。",
      },
      {
        id: "pilot",
        label: "云端机长服",
        color: "#f4f7ff",
        accent: "#2f4a8a",
        dark: "#b8c4dc",
        pants: "#26304d",
        shoe: "#1a1e2e",
        style: "pilot",
        fashion: 150,
        price: 190,
        set: false,
        desc: "白色机长制服配深蓝肩章、金色纽扣和黑领带，胸前别着金色机翼徽章。",
      },
      {
        id: "street",
        label: "涂鸦潮牌卫衣",
        color: "#3a2f6b",
        accent: "#6bffb0",
        dark: "#241c48",
        pants: "#1f2438",
        shoe: "#6bffb0",
        style: "street",
        fashion: 154,
        price: 195,
        set: false,
        desc: "深紫连帽潮牌卫衣，胸前是荧光绿涂鸦字母，背后还印着一大块涂鸦。",
      },
      {
        id: "kungfu",
        label: "功夫练功服",
        color: "#f7f3e8",
        accent: "#d93a3a",
        dark: "#c9c2b0",
        pants: "#2b2b3a",
        shoe: "#f7f3e8",
        style: "kungfu",
        fashion: 158,
        price: 200,
        set: false,
        desc: "米白中式盘扣练功服，腰间缠着红色腰带，胸口绣着一个红色「功」字纹样。",
      },
      {
        id: "hiker",
        label: "极地冲锋衣",
        color: "#ff7a3d",
        accent: "#fff3c4",
        dark: "#b34a1c",
        pants: "#2e3f58",
        shoe: "#3a2c20",
        style: "hiker",
        fashion: 162,
        price: 205,
        set: false,
        desc: "亮橙色三合一冲锋衣，配防风兜帽、奶黄反光条和一圈鼓鼓的小背包扣带。",
      },

      {
        id: "mermaid",
        label: "深海人鱼套装",
        color: "#3fd1d1",
        accent: "#ffd45c",
        dark: "#1f7f9a",
        pants: "#2f8fb3",
        shoe: "#bff3ff",
        style: "mermaid",
        fashion: 166,
        price: 600,
        set: true,
        desc: "青绿色鱼尾裙摆会像水波一样摆动，贝壳胸饰、珍珠项链和海星发饰闪着光泽。",
      },
      {
        id: "valkyrie",
        label: "苍穹女武神套装",
        color: "#dfe6ff",
        accent: "#ffd45c",
        dark: "#8f9fd6",
        pants: "#3a4470",
        shoe: "#ffd45c",
        style: "valkyrie",
        fashion: 172,
        price: 625,
        set: true,
        desc: "银白胸甲配金边肩翼，背后张开两片羽翼，头戴带翼金冠，像从云端降下的女武神。",
      },
      {
        id: "steampunk",
        label: "蒸汽朋克套装",
        color: "#7a4f2c",
        accent: "#ffb347",
        dark: "#4a2f1a",
        pants: "#3a3026",
        shoe: "#4a2f1a",
        style: "steampunk",
        fashion: 180,
        price: 650,
        set: true,
        desc: "棕色皮甲配铜色齿轮和铆钉，头戴黄铜护目镜礼帽，背后背着一个冒蒸汽的小锅炉。",
      },
      {
        id: "frost",
        label: "极光冰霜王者套装",
        color: "#6fd8ff",
        accent: "#ff8fd0",
        dark: "#2f8fc9",
        pants: "#2a4a7a",
        shoe: "#bfeaff",
        style: "frost",
        fashion: 190,
        price: 690,
        set: true,
        desc: "冰蓝长袍镶着粉紫极光条纹，肩头竖起冰晶王冠，背后飘着两道极光光带。",
      },
      {
        id: "legend",
        label: "星穹传说怪盗套装",
        color: "#201a4a",
        accent: "#ffd45c",
        dark: "#120e30",
        pants: "#1c1740",
        shoe: "#ffd45c",
        style: "legend",
        fashion: 200,
        price: 750,
        set: true,
        desc: "深空蓝燕尾礼服缀满金色星辰，披着星图长披风，头戴新月礼帽，是怪盗团的传说级礼服。",
      },
    ],
  };
  TH.outfitById = {};
  TH.avatarOptions.outfits.forEach((o) => {
    TH.outfitById[o.id] = o;
  });
  TH.getOutfit = (id) => TH.outfitById[id] || TH.avatarOptions.outfits[0];
  TH.defaultAvatar = () => ({
    gender: "boy",
    hair: "spiky",
    hairColor: "ink",
    skin: "s1",
    outfit: "ink",
    mask: true,
  });
  TH.resolveAvatar = (cfg) => {
    const o = TH.avatarOptions;
    const c = Object.assign(TH.defaultAvatar(), cfg || {});
    const idOf = (v) => (v && typeof v === "object" ? v.id : v);
    const pick = (list, v) => list.find((x) => x.id === idOf(v)) || list[0];
    return {
      gender: c.gender === "girl" ? "girl" : "boy",
      hair: pick(o.hairs, c.hair),
      hairColor: pick(o.hairColors, c.hairColor),
      skin: pick(o.skins, c.skin),
      outfit: TH.getOutfit(idOf(c.outfit)),
      mask: !!c.mask,
    };
  };
  TH.randomAvatar = () => {
    const o = TH.avatarOptions;
    const free = o.outfits.filter((x) => x.price === 0);
    return {
      gender: TH.pick(o.genders).id,
      hair: TH.pick(o.hairs).id,
      hairColor: TH.pick(o.hairColors).id,
      skin: TH.pick(o.skins).id,
      outfit: TH.pick(free).id,
      mask: Math.random() < 0.7,
    };
  };

  // ---------------- 像素图标（16x16 手绘） ----------------
  const ICON_DRAWERS = {
    mask(c) {
      c.fillStyle = "#ffc94a";
      c.fillRect(0, 6, 2, 3);
      c.fillRect(14, 6, 2, 3);
      c.fillStyle = "#241c36";
      c.fillRect(2, 5, 12, 6);
      c.fillRect(3, 4, 10, 8);
      c.fillRect(1, 6, 14, 4);
      c.fillStyle = "#ffe9c7";
      c.fillRect(5, 6, 2, 2);
      c.fillRect(9, 6, 2, 2);
      c.fillStyle = "#3c3156";
      c.fillRect(4, 5, 8, 1);
    },
    key(c) {
      const g = "#ffc94a",
        d = "#c98a1e",
        l = "#fff0a8";
      c.fillStyle = g;
      c.fillRect(3, 2, 4, 1);
      c.fillRect(2, 3, 1, 4);
      c.fillRect(7, 3, 1, 4);
      c.fillRect(3, 7, 4, 1);
      c.fillStyle = l;
      c.fillRect(3, 3, 1, 1);
      c.fillRect(4, 2, 2, 1);
      c.fillStyle = d;
      c.fillRect(6, 5, 2, 2);
      c.fillStyle = g;
      c.fillRect(8, 8, 2, 2);
      c.fillRect(9, 9, 2, 2);
      c.fillRect(11, 10, 2, 2);
      c.fillRect(12, 11, 2, 2);
      c.fillStyle = g;
      c.fillRect(11, 13, 2, 2);
      c.fillRect(13, 11, 2, 2);
      c.fillStyle = d;
      c.fillRect(13, 13, 2, 1);
    },
    gem(c) {
      const b = "#3ec8ff",
        d = "#1f7fd1",
        l = "#bff3ff";
      c.fillStyle = b;
      c.fillRect(6, 3, 4, 1);
      c.fillRect(5, 4, 6, 1);
      c.fillRect(4, 5, 8, 4);
      c.fillRect(5, 9, 6, 1);
      c.fillRect(6, 10, 4, 1);
      c.fillRect(7, 11, 2, 2);
      c.fillStyle = l;
      c.fillRect(6, 5, 2, 2);
      c.fillRect(5, 6, 1, 1);
      c.fillStyle = d;
      c.fillRect(10, 6, 2, 3);
      c.fillRect(8, 10, 2, 2);
    },
    bag(c) {
      const b = "#b0743d",
        d = "#7d4e24",
        g = "#ffd45c";
      c.fillStyle = d;
      c.fillRect(6, 2, 4, 2);
      c.fillRect(5, 4, 6, 1);
      c.fillStyle = b;
      c.fillRect(4, 5, 8, 1);
      c.fillRect(3, 6, 10, 2);
      c.fillRect(2, 8, 12, 6);
      c.fillStyle = d;
      c.fillRect(2, 12, 12, 2);
      c.fillRect(1, 9, 1, 3);
      c.fillRect(14, 9, 1, 3);
      c.fillStyle = g;
      c.fillRect(7, 8, 2, 1);
      c.fillRect(6, 9, 4, 1);
      c.fillRect(7, 10, 2, 1);
      c.fillRect(6, 11, 4, 1);
      c.fillRect(7, 12, 2, 1);
    },
    watch(c) {
      const g = "#ffc94a",
        d = "#b87a1c",
        f = "#fff6d8",
        k = "#2a2238";
      c.fillStyle = d;
      c.fillRect(7, 1, 2, 2);
      c.fillRect(6, 2, 4, 1);
      c.fillStyle = g;
      c.fillRect(5, 3, 6, 1);
      c.fillRect(3, 4, 10, 2);
      c.fillRect(2, 6, 12, 5);
      c.fillRect(3, 11, 10, 1);
      c.fillRect(4, 12, 8, 1);
      c.fillRect(6, 13, 4, 1);
      c.fillStyle = f;
      c.fillRect(4, 6, 8, 5);
      c.fillRect(5, 5, 6, 7);
      c.fillStyle = k;
      c.fillRect(7, 7, 2, 3);
      c.fillRect(8, 8, 3, 1);
      c.fillStyle = d;
      c.fillRect(7, 13, 2, 1);
    },
    map(c) {
      const p = "#f3d9a4",
        d = "#c9a36a",
        r = "#e0473f",
        w = "#fff3cf";
      c.fillStyle = d;
      c.fillRect(2, 3, 12, 11);
      c.fillStyle = p;
      c.fillRect(3, 3, 3, 10);
      c.fillRect(7, 3, 3, 10);
      c.fillRect(11, 3, 2, 10);
      c.fillStyle = w;
      c.fillRect(4, 4, 1, 8);
      c.fillStyle = "#6b9e58";
      c.fillRect(8, 5, 2, 2);
      c.fillRect(12, 10, 1, 2);
      c.fillStyle = r;
      c.fillRect(10, 6, 2, 2);
      c.fillRect(12, 8, 2, 2);
      c.fillRect(12, 6, 2, 2);
      c.fillRect(10, 8, 2, 2);
      c.fillStyle = "#7d5a3a";
      c.fillRect(4, 9, 2, 1);
      c.fillRect(6, 10, 2, 1);
    },
    cap(c) {
      const b = "#2f5fb3",
        d = "#1d3d7a",
        l = "#5d8fe0",
        g = "#ffd45c";
      c.fillStyle = l;
      c.fillRect(5, 2, 6, 1);
      c.fillStyle = b;
      c.fillRect(4, 3, 8, 2);
      c.fillRect(3, 5, 10, 3);
      c.fillStyle = d;
      c.fillRect(2, 8, 12, 2);
      c.fillRect(1, 10, 14, 2);
      c.fillStyle = b;
      c.fillRect(1, 10, 14, 1);
      c.fillStyle = g;
      c.fillRect(7, 4, 2, 3);
      c.fillRect(6, 9, 4, 1);
    },
    coin(c) {
      const g = "#ffc94a",
        l = "#fff0a8",
        d = "#c98a1e",
        o = "#8f5c10";
      c.fillStyle = o;
      c.fillRect(2, 5, 1, 6);
      c.fillRect(13, 5, 1, 6);
      c.fillRect(3, 11, 2, 1);
      c.fillRect(11, 11, 2, 1);
      c.fillRect(5, 2, 6, 1);
      c.fillRect(5, 13, 6, 1);
      c.fillStyle = d;
      c.fillRect(4, 3, 8, 10);
      c.fillRect(3, 5, 10, 6);
      c.fillStyle = g;
      c.fillRect(5, 4, 6, 8);
      c.fillRect(4, 5, 8, 6);
      c.fillStyle = l;
      c.fillRect(6, 5, 2, 2);
      c.fillRect(5, 6, 1, 3);
      c.fillStyle = d;
      c.fillRect(7, 6, 2, 1);
      c.fillRect(7, 7, 2, 4);
      c.fillRect(6, 8, 4, 1);
    },
    shirt(c) {
      const b = "#ff8fb3",
        d = "#c2507a",
        l = "#ffc2d8",
        w = "#fff7e8";
      c.fillStyle = w;
      c.fillRect(6, 2, 4, 2);
      c.fillStyle = b;
      c.fillRect(4, 3, 3, 2);
      c.fillRect(9, 3, 3, 2);
      c.fillRect(2, 5, 4, 3);
      c.fillRect(10, 5, 4, 3);
      c.fillRect(5, 5, 6, 9);
      c.fillStyle = l;
      c.fillRect(5, 5, 2, 2);
      c.fillRect(7, 5, 2, 4);
      c.fillStyle = d;
      c.fillRect(11, 7, 2, 2);
      c.fillRect(5, 13, 6, 1);
      c.fillRect(3, 7, 1, 1);
      c.fillRect(12, 7, 1, 1);
      c.fillStyle = w;
      c.fillRect(7, 10, 2, 2);
    },
    lock(c) {
      const s = "#c7d0dc",
        d = "#7a8697",
        g = "#ffc94a",
        l = "#ffe89a";
      c.fillStyle = s;
      c.fillRect(5, 2, 6, 1);
      c.fillRect(4, 3, 2, 4);
      c.fillRect(10, 3, 2, 4);
      c.fillRect(3, 5, 2, 2);
      c.fillRect(11, 5, 2, 2);
      c.fillStyle = g;
      c.fillRect(4, 7, 8, 1);
      c.fillRect(3, 8, 10, 6);
      c.fillStyle = d;
      c.fillRect(3, 13, 10, 1);
      c.fillStyle = l;
      c.fillRect(4, 8, 8, 1);
      c.fillStyle = "#4a3520";
      c.fillRect(7, 9, 2, 3);
      c.fillRect(6, 12, 4, 1);
    },
    crown(c) {
      const g = "#ffc94a",
        l = "#fff0a8",
        d = "#c98a1e",
        r = "#ff5a5f",
        b = "#3ec8ff";
      c.fillStyle = g;
      c.fillRect(2, 6, 2, 3);
      c.fillRect(5, 4, 2, 5);
      c.fillRect(7, 2, 2, 7);
      c.fillRect(9, 4, 2, 5);
      c.fillRect(12, 6, 2, 3);
      c.fillRect(2, 9, 12, 4);
      c.fillStyle = l;
      c.fillRect(3, 5, 1, 1);
      c.fillRect(7, 1, 2, 1);
      c.fillRect(12, 5, 1, 1);
      c.fillRect(3, 9, 10, 1);
      c.fillStyle = d;
      c.fillRect(2, 12, 12, 1);
      c.fillStyle = r;
      c.fillRect(4, 10, 2, 2);
      c.fillRect(10, 10, 2, 2);
      c.fillStyle = b;
      c.fillRect(7, 10, 2, 2);
    },
    boot(c) {
      const b = "#8a5a33",
        d = "#5c3a1e",
        l = "#b9804e",
        g = "#ffd45c";
      c.fillStyle = l;
      c.fillRect(5, 3, 3, 1);
      c.fillRect(5, 4, 3, 5);
      c.fillStyle = b;
      c.fillRect(4, 4, 4, 6);
      c.fillRect(4, 8, 6, 2);
      c.fillStyle = b;
      c.fillRect(4, 9, 10, 3);
      c.fillStyle = d;
      c.fillRect(3, 12, 12, 2);
      c.fillRect(4, 9, 1, 3);
      c.fillRect(13, 10, 1, 2);
      c.fillStyle = g;
      c.fillRect(6, 6, 1, 1);
      c.fillRect(6, 7, 1, 1);
    },
    torch(c) {
      const w = "#8a5a33",
        d = "#5c3a1e",
        r = "#ff5a3c",
        o = "#ff9a3c",
        y = "#ffe45c";
      c.fillStyle = r;
      c.fillRect(7, 1, 2, 2);
      c.fillRect(6, 2, 4, 2);
      c.fillRect(5, 4, 6, 3);
      c.fillRect(6, 7, 4, 1);
      c.fillStyle = o;
      c.fillRect(7, 3, 2, 2);
      c.fillRect(6, 5, 4, 2);
      c.fillStyle = y;
      c.fillRect(7, 5, 2, 2);
      c.fillStyle = d;
      c.fillRect(5, 8, 6, 1);
      c.fillStyle = w;
      c.fillRect(6, 9, 4, 2);
      c.fillRect(7, 11, 2, 4);
      c.fillStyle = d;
      c.fillRect(7, 13, 2, 2);
    },
    star(c) {
      const g = "#ffc94a",
        l = "#fff2a8",
        d = "#d18f1e";
      c.fillStyle = g;
      c.fillRect(7, 1, 2, 3);
      c.fillRect(6, 3, 4, 2);
      c.fillRect(4, 4, 8, 2);
      c.fillRect(2, 6, 12, 2);
      c.fillRect(4, 8, 8, 2);
      c.fillRect(5, 10, 2, 2);
      c.fillRect(9, 10, 2, 2);
      c.fillRect(4, 12, 3, 2);
      c.fillRect(9, 12, 3, 2);
      c.fillStyle = l;
      c.fillRect(7, 2, 2, 3);
      c.fillRect(6, 5, 2, 2);
      c.fillStyle = d;
      c.fillRect(5, 12, 1, 2);
      c.fillRect(12, 7, 1, 1);
    },
    check(c) {
      const g = "#56d98b",
        l = "#b6ffd0",
        d = "#1f9d5b";
      c.fillStyle = d;
      c.fillRect(2, 8, 2, 2);
      c.fillRect(4, 10, 2, 2);
      c.fillRect(6, 8, 2, 2);
      c.fillRect(8, 6, 2, 2);
      c.fillRect(10, 4, 2, 2);
      c.fillRect(12, 2, 2, 2);
      c.fillStyle = g;
      c.fillRect(2, 6, 2, 2);
      c.fillRect(4, 8, 2, 2);
      c.fillRect(6, 6, 2, 2);
      c.fillRect(8, 4, 2, 2);
      c.fillRect(10, 2, 2, 2);
      c.fillStyle = l;
      c.fillRect(10, 2, 2, 1);
    },
    clock(c) {
      const f = "#fff4dc",
        d = "#3a2c5a",
        r = "#ff5a5f";
      c.fillStyle = r;
      c.fillRect(6, 1, 4, 1);
      c.fillRect(3, 2, 2, 2);
      c.fillRect(11, 2, 2, 2);
      c.fillStyle = d;
      c.fillRect(4, 3, 8, 1);
      c.fillRect(2, 4, 2, 8);
      c.fillRect(12, 4, 2, 8);
      c.fillRect(4, 12, 8, 1);
      c.fillRect(5, 13, 6, 1);
      c.fillRect(6, 14, 4, 1);
      c.fillStyle = f;
      c.fillRect(4, 5, 8, 6);
      c.fillRect(5, 4, 6, 8);
      c.fillStyle = d;
      c.fillRect(7, 5, 2, 4);
      c.fillRect(8, 8, 3, 2);
    },
    bike(c) {
      const b = "#ff8a3d",
        d = "#2a2438",
        s = "#c7d0dc",
        g = "#ffd45c";
      c.fillStyle = d;
      c.fillRect(2, 9, 1, 4);
      c.fillRect(3, 12, 4, 1);
      c.fillRect(4, 11, 1, 1);
      c.fillRect(2, 10, 4, 1);
      c.fillRect(11, 9, 1, 4);
      c.fillRect(9, 12, 4, 1);
      c.fillRect(9, 11, 1, 1);
      c.fillRect(10, 10, 4, 1);
      c.fillStyle = s;
      c.fillRect(5, 10, 1, 1);
      c.fillRect(10, 10, 1, 1);
      c.fillStyle = b;
      c.fillRect(5, 6, 6, 1);
      c.fillRect(6, 7, 1, 2);
      c.fillRect(9, 7, 1, 3);
      c.fillRect(4, 8, 2, 1);
      c.fillRect(8, 9, 3, 1);
      c.fillStyle = d;
      c.fillRect(10, 4, 1, 3);
      c.fillRect(11, 4, 2, 1);
      c.fillStyle = g;
      c.fillRect(4, 5, 2, 1);
    },
    car(c) {
      const b = "#ff5a5f",
        d = "#2a2438",
        s = "#bfe7ff",
        g = "#ffd45c",
        l = "#fff0a8";
      c.fillStyle = b;
      c.fillRect(4, 4, 8, 1);
      c.fillRect(3, 5, 10, 3);
      c.fillRect(2, 7, 12, 4);
      c.fillRect(1, 8, 14, 3);
      c.fillStyle = s;
      c.fillRect(4, 5, 3, 2);
      c.fillRect(8, 5, 4, 2);
      c.fillStyle = l;
      c.fillRect(1, 8, 2, 1);
      c.fillStyle = g;
      c.fillRect(13, 8, 2, 1);
      c.fillStyle = d;
      c.fillRect(3, 11, 3, 2);
      c.fillRect(10, 11, 3, 2);
      c.fillStyle = "#8a94a6";
      c.fillRect(4, 11, 1, 1);
      c.fillRect(11, 11, 1, 1);
      c.fillStyle = d;
      c.fillRect(1, 10, 14, 1);
    },
    backpack(c) {
      const b = "#3a3550",
        d = "#241f36",
        g = "#ffd45c",
        y = "#ffd45c",
        gr = "#8fd36a";
      c.fillStyle = d;
      c.fillRect(5, 2, 6, 1);
      c.fillRect(4, 3, 1, 2);
      c.fillRect(11, 3, 1, 2);
      c.fillStyle = b;
      c.fillRect(3, 5, 10, 9);
      c.fillRect(4, 4, 8, 1);
      c.fillRect(2, 6, 11, 7);
      c.fillStyle = d;
      c.fillRect(2, 12, 12, 2);
      c.fillRect(3, 9, 10, 1);
      c.fillStyle = g;
      c.fillRect(7, 9, 2, 2);
      c.fillStyle = y;
      c.fillRect(4, 6, 2, 2);
      c.fillRect(10, 6, 2, 2);
      c.fillStyle = gr;
      c.fillRect(7, 5, 2, 2);
    },
    // 开局玩法预告卡片用：玉米（偷菜）、鱼（偷钓）、骰子（赌场）
    crop(c) {
      const y = "#ffd45c",
        d = "#c98a1e",
        l = "#fff0a8",
        g = "#6fbf5a",
        gd = "#3f8a3a";
      c.fillStyle = gd;
      c.fillRect(5, 1, 6, 1);
      c.fillRect(4, 2, 8, 9);
      c.fillRect(3, 10, 10, 3);
      c.fillRect(5, 13, 6, 1);
      c.fillStyle = y;
      c.fillRect(5, 2, 6, 8);
      c.fillStyle = l;
      c.fillRect(5, 3, 1, 1);
      c.fillRect(7, 3, 1, 1);
      c.fillRect(9, 3, 1, 1);
      c.fillRect(6, 5, 1, 1);
      c.fillRect(8, 5, 1, 1);
      c.fillRect(5, 7, 1, 1);
      c.fillRect(7, 7, 1, 1);
      c.fillRect(9, 7, 1, 1);
      c.fillStyle = g;
      c.fillRect(4, 10, 8, 2);
      c.fillRect(5, 12, 6, 1);
      c.fillRect(5, 9, 1, 2);
      c.fillRect(10, 9, 1, 2);
      c.fillStyle = d;
      c.fillRect(7, 10, 1, 2);
    },
    fish(c) {
      const b = "#4fc9f4",
        d = "#1f7fd1",
        l = "#d6f5ff",
        k = "#1b1730",
        w = "#ffffff";
      c.fillStyle = d;
      c.fillRect(4, 4, 6, 1);
      c.fillRect(3, 5, 9, 1);
      c.fillRect(2, 6, 11, 5);
      c.fillRect(3, 11, 9, 1);
      c.fillRect(4, 12, 6, 1);
      c.fillRect(13, 5, 1, 1);
      c.fillRect(13, 6, 2, 1);
      c.fillRect(13, 7, 2, 2);
      c.fillRect(13, 9, 2, 1);
      c.fillRect(13, 10, 1, 1);
      c.fillStyle = b;
      c.fillRect(4, 5, 7, 1);
      c.fillRect(3, 6, 9, 5);
      c.fillRect(4, 11, 7, 1);
      c.fillStyle = l;
      c.fillRect(5, 9, 6, 1);
      c.fillStyle = w;
      c.fillRect(4, 6, 2, 2);
      c.fillStyle = k;
      c.fillRect(4, 7, 1, 1);
    },
    dice(c) {
      const w = "#fff7e8",
        d = "#b9a37c",
        k = "#1b1730",
        r = "#e0473f";
      c.fillStyle = d;
      c.fillRect(2, 2, 12, 12);
      c.fillStyle = w;
      c.fillRect(3, 3, 10, 10);
      c.fillStyle = d;
      c.fillRect(3, 12, 10, 1);
      c.fillRect(12, 3, 1, 10);
      c.fillStyle = r;
      c.fillRect(4, 4, 2, 2);
      c.fillStyle = k;
      c.fillRect(10, 4, 2, 2);
      c.fillRect(7, 7, 2, 2);
      c.fillRect(4, 10, 2, 2);
      c.fillRect(10, 10, 2, 2);
    },
  };

  const iconCache = {};
  TH.pixelIcon = function (name, size) {
    size = size || 32;
    const key = name + "_" + size;
    if (iconCache[key]) return iconCache[key];
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 16;
    const x = c.getContext("2d");
    const fn = ICON_DRAWERS[name] || ICON_DRAWERS.star;
    fn(x);
    const url = c.toDataURL("image/png");
    iconCache[key] = url;
    return url;
  };
  TH.iconImg = (name, cls, px) =>
    '<img class="px-icon ' +
    (cls || "") +
    '" src="' +
    TH.pixelIcon(name) +
    '" width="' +
    (px || 32) +
    '" height="' +
    (px || 32) +
    '" alt="">';

  // ---------------- 训练完成后的小贴士 ----------------
  TH.houseDoneLines = {
    parkour: "警察被你甩在了巷子口，连帽子都跑歪了。金币也叮叮当当地进了口袋。",
    mole: "你的手速比地鼠探头还快，诱饵鼠也骗不了你。",
    shoot: "九发九中，房间里的气球一个不剩。",
    spot: "三幅画里的二十七处细节，一处都没逃过你的眼睛。",
    memory: "所有卡片都成双成对，你的脑袋像个保险柜。",
  };
})();
