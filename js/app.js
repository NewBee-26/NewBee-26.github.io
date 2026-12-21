"use strict";
// 小偷之家 · 总控：场景切换、弹窗、HUD、指针锁定、存档
(function () {
  const TH = window.TH,
    $ = TH.$;
  const { Town, AvatarStage, Parkour, Mole, Shoot, Spot, Memory } = TH;
  const SAVE_KEY = "thief_house_save_v1";
  const SPOT_HINT_DEFAULT =
    "仔细看：点击任意一幅画里不一样的地方。点错会扣 3 秒！";

  let renderer, canvas;
  let mode = "title",
    paused = false,
    modalOpen = false,
    modalKind = null,
    modalEsc = null;
  let avatarCfg = TH.defaultAvatar();
  let completed = new Set();
  let coins = 0,
    owned = new Set(),
    parkourTheme = "station";
  let playerId = "",
    playerName = "";
  let shopTab = "all",
    shopTrialId = null,
    shopHouse = null;
  let currentHouse = null,
    activeKey = null;
  let hitHintT = 0,
    lastCountShown = "",
    lastCoinsShown = -1;
  let spotHintT = 0,
    spotHintMode = "",
    spotHintText = "",
    spotFlashT = 0;
  let lockUnsupported = false,
    lockKey = "",
    freeHintUntil = 0;
  let touchLook = null,
    touchMoved = 0;
  let molePanelEl = null;
  let lastFrame = 0,
    frameCount = 0;
  let toastTimer = 0,
    audioUnlocked = false;
  let lookMode = "auto",
    padDetected = false,
    viewFrozen = false;
  let padVelX = 0,
    padVelY = 0;
  // 鼠标灵敏度倍率（设置里可调）；快速甩动时超出单次上限的位移先存着，下一次事件 / 下一帧补上
  let lookSens = 1,
    lookCarryX = 0,
    lookCarryY = 0;
  // 鼠标停在画面左右边缘时持续转向：鼠标不锁定，指针会被屏幕边卡住，靠这个才能转满一圈
  let edgeLook = { x: -1, on: false, t: 0, grace: 0 };
  // Q / E 键盘转视角
  let turnKeys = { KeyQ: false, KeyE: false },
    turnVel = 0;
  let petOn = true,
    skyMode = "day",
    musicOn = true,
    boardTab = "asset",
    bgmRideScene = "";
  function normBoardTab(t) {
    return t === "fashion" ? "fashion" : "asset";
  }
  let viewMode = "tp",
    balloonChoices = []; // 默认第三视角；老存档里手动选过第一视角的仍按存档来
  // 镜湖偷钓 / 私人田地 / 小商摊 相关状态
  let net = false,
    rod = 0,
    bag = 0,
    rideEarly = false,
    nextFish = null;
  let fishStock = {},
    cropStock = {},
    loot = { corn: 0, cabbage: 0 },
    fishTripIds = [];
  // 4S 店 / 载具 相关状态
  let vehicles = new Set(),
    carSkins = new Set(),
    vehicleSkins = {},
    activeVehicle = "";
  let dealerTab = "all",
    dealerSel = "",
    dealerSkinTrial = "stock",
    dealerHouse = null;
  // 四季 / 新手导览 相关状态
  let savedSeason = "spring",
    savedSeasonT = 0,
    tutorialSeen = false;
  let tour = null;
  // 开局「小镇还有三处好玩的」预告卡片：只在首次进镇、导览结束后显示一次
  let perkCardSeen = false;
  let seasonParts = [],
    seasonFxSeason = "",
    seasonFxCleared = false,
    seasonCtx = null,
    seasonFxT = 0;
  const FISH = [
    { id: "lian", name: "鲢鱼", price: 20, w: 32, color: "#9fd3e8" },
    { id: "li", name: "鲤鱼", price: 30, w: 24, color: "#ff8a5c" },
    { id: "cao", name: "草鱼", price: 35, w: 17, color: "#8fc46a" },
    { id: "ji", name: "鲫鱼", price: 40, w: 12, color: "#d9c27a" },
    { id: "nian", name: "鲶鱼", price: 45, w: 8, color: "#8a7a9a" },
    { id: "lu", name: "鲈鱼", price: 50, w: 5, color: "#6fa8dc" },
    { id: "gui", name: "鳜鱼", price: 90, w: 2, color: "#ffd45c" },
  ];
  const RODS = [
    { id: 0, name: "未解锁", desc: "还没有鱼竿", sec: 0, price: 0 },
    { id: 1, name: "普通鱼竿", desc: "每 9 秒钓上一条鱼", sec: 9, price: 0 },
    { id: 2, name: "中级鱼竿", desc: "每 5 秒钓上一条鱼", sec: 5, price: 90 },
    { id: 3, name: "高级鱼竿", desc: "每 3 秒钓上一条鱼", sec: 3, price: 150 },
  ];
  const BAGS = [
    { id: 0, name: "未解锁", desc: "还没有袋子", cap: 0, price: 0 },
    {
      id: 1,
      name: "基础小偷黑袋",
      desc: "最多装 5 个玉米或白菜",
      cap: 5,
      price: 0,
    },
    {
      id: 2,
      name: "中级小偷黑袋",
      desc: "最多装 7 个玉米或白菜",
      cap: 7,
      price: 60,
    },
    {
      id: 3,
      name: "高级小偷黑袋",
      desc: "最多装 10 个玉米或白菜",
      cap: 10,
      price: 90,
    },
  ];
  const CROPS = [
    { id: "corn", name: "玉米", price: 20, color: "#ffd45c" },
    { id: "cabbage", name: "白菜", price: 15, color: "#8fd36a" },
  ];
  const MARKET_MIN = 150,
    FINE_LAKE = 50,
    FINE_FIELD = 100,
    MOLE_ROD_TARGET = 20;
  const PAD_GAIN_TOWN = 1.5,
    PAD_GAIN_SHOOT = 1.2,
    PAD_FRICTION = 10,
    PAD_DIRECT = 0.42,
    PAD_INERTIA = 0.58;
  // 鼠标环视：Town.look / Shoot.look 的参数单位是"像素"，内部乘 0.0023 换成弧度
  const LOOK_RAD_PER_PX = 0.0023,
    LOOK_STEP_MAX = 70, // 单次事件最多用掉的位移（防浏览器偶发的巨大跳变）
    LOOK_CARRY_MAX = 140, // 甩得太快时最多存多少位移，超出的丢弃
    MOUSE_GAIN_TOWN = 1.5,
    MOUSE_GAIN_TOWN_PITCH = 1.3,
    MOUSE_GAIN_SHOOT = 1.25,
    SENS_MIN = 0.4,
    SENS_MAX = 2.5,
    EDGE_TURN_SPEED = 2.4, // 指针贴在画面最边缘时的转速（弧度 / 秒）
    EDGE_TURN_DWELL = 0.12, // 指针在边缘带内停留多久才开始转
    EDGE_TURN_GRACE = 0.6, // 指针滑出窗口后还能继续转多久
    KEY_TURN_SPEED = 2.2; // Q / E 的转速（弧度 / 秒）
  const SKY_ORDER = ["day", "dusk", "night"];
  const SKY_LABELS = { day: "白天", dusk: "黄昏", night: "夜晚" };
  // 小镇景点配乐分区：走进这些范围会切到对应风格的播放列表
  const TOWN_ZONES = [
    { scene: "funfair", x: 0, z: -71.5, r: 20 },
    { scene: "funfair", x: 73.5, z: 0, r: 19 },
    { scene: "funfair", x: 51, z: 51, r: 15 },
    { scene: "nature", x: -60, z: -60, r: 20 },
    { scene: "nature", x: 52, z: -52, r: 15 },
    { scene: "nature", x: -51.5, z: 51.5, r: 15 },
  ];

  // ---------------- 存档 ----------------
  const NAME_HINT_DEFAULT =
    "这个名字会显示在实时排行榜和毕业证书上，方便同学认出你。";
  const COIN_RULES = {
    mole: {
      name: "反应训练屋",
      winBase: 30,
      winDesc: "过关：基础 30 + 剩余每秒 2 + 零误击 10 - 误击每次 4",
      failDesc: "失败：罚款 15 + 误击每次 5（最多 40）",
    },
    shoot: {
      name: "神射训练屋",
      winBase: 35,
      winDesc: "过关：基础 35 + 剩余每秒 1",
      failDesc: "失败：罚款 10 + 未打爆每个 2（最多 28）",
    },
    spot: {
      name: "细节训练屋",
      winBase: 40,
      winDesc: "过关：基础 40 + 末关剩余每 2 秒 1 - 点错每次 3（最多扣 30）",
      failDesc: "失败：罚款 12 + 当前关卡序号 ×4（最多 24）",
    },
    memory: {
      name: "记忆训练屋",
      winBase: 40,
      winDesc:
        "过关（前两关 6 对 + 8 对）：基础 40 + 用时奖励（最快 45）- 多余步数每步 2（最多扣 24）；第 3 关 12 对加赛通关额外 +50",
      failDesc: "没有时间限制，不会失败",
    },
  };
  function esc(s) {
    return String(s == null ? "" : s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }
  function sanitizeName(v) {
    return String(v == null ? "" : v)
      .replace(/[\u0000-\u001f\u007f<>"'`&\\]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12);
  }
  function newPlayerId() {
    return (
      "p-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 8)
    );
  }
  function freeOutfitIds() {
    return TH.avatarOptions.outfits.filter((o) => !o.price).map((o) => o.id);
  }
  function isOwned(id) {
    const o = TH.outfitById[id];
    return !!o && (!o.price || owned.has(id));
  }
  function loadSave() {
    owned = new Set(freeOutfitIds());
    vehicles = new Set();
    carSkins = new Set();
    vehicleSkins = {};
    activeVehicle = "";
    playerId = newPlayerId();
    playerName = "";
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        if (!isOwned(avatarCfg.outfit)) avatarCfg.outfit = "ink";
        return;
      }
      const d = JSON.parse(raw);
      if (d && d.avatar)
        avatarCfg = Object.assign(TH.defaultAvatar(), d.avatar);
      if (d && Array.isArray(d.completed))
        completed = new Set(d.completed.filter((k) => TH.houseByKey[k]));
      if (d && Number.isFinite(d.coins))
        coins = Math.max(0, Math.floor(d.coins));
      if (d && Array.isArray(d.owned))
        d.owned.forEach((id) => {
          if (TH.outfitById[id]) owned.add(id);
        });
      if (
        d &&
        typeof d.parkourTheme === "string" &&
        TH.parkourThemes.some((t) => t.id === d.parkourTheme)
      )
        parkourTheme = d.parkourTheme;
      if (
        d &&
        typeof d.playerId === "string" &&
        /^[A-Za-z0-9_-]{6,48}$/.test(d.playerId)
      )
        playerId = d.playerId;
      if (d && typeof d.playerName === "string")
        playerName = sanitizeName(d.playerName);
      if (
        d &&
        (d.lookMode === "auto" ||
          d.lookMode === "mouse" ||
          d.lookMode === "pad")
      )
        lookMode = d.lookMode;
      if (d && d.padDetected === true) padDetected = true;
      if (d && Number.isFinite(d.lookSens)) lookSens = normLookSens(d.lookSens);
      if (d && d.petOn === false) petOn = false;
      if (d && SKY_ORDER.indexOf(d.skyMode) >= 0) skyMode = d.skyMode;
      if (d && d.musicOn === false) musicOn = false;
      if (d && (d.viewMode === "tp" || d.viewMode === "fp"))
        viewMode = d.viewMode;
      if (d && d.net === true) net = true;
      if (d && Number.isFinite(d.rod))
        rod = Math.max(0, Math.min(3, Math.floor(d.rod)));
      if (d && Number.isFinite(d.bag))
        bag = Math.max(0, Math.min(3, Math.floor(d.bag)));
      if (d && d.fishStock && typeof d.fishStock === "object")
        FISH.forEach((f) => {
          const n = Math.floor(Number(d.fishStock[f.id]) || 0);
          if (n > 0) fishStock[f.id] = n;
        });
      if (d && d.cropStock && typeof d.cropStock === "object")
        CROPS.forEach((c) => {
          const n = Math.floor(Number(d.cropStock[c.id]) || 0);
          if (n > 0) cropStock[c.id] = n;
        });
      if (d && d.loot && typeof d.loot === "object")
        CROPS.forEach((c) => {
          loot[c.id] = Math.max(0, Math.floor(Number(d.loot[c.id]) || 0));
        });
      if (d && Array.isArray(d.fishTripIds))
        fishTripIds = d.fishTripIds.filter((id) =>
          FISH.some((f) => f.id === id),
        );
      if (d && Town.seasons && Town.seasons.indexOf(d.season) >= 0)
        savedSeason = d.season;
      if (d && Number.isFinite(d.seasonT))
        savedSeasonT = Math.max(0, Number(d.seasonT));
      if (d && d.tutorialSeen === true) tutorialSeen = true;
      if (d && d.perkCardSeen === true) perkCardSeen = true;
      if (d && Array.isArray(d.vehicles))
        d.vehicles.forEach((id) => {
          if (TH.vehicleById[id]) vehicles.add(id);
        });
      if (d && Array.isArray(d.carSkins))
        d.carSkins.forEach((id) => {
          const sk = TH.vehicleSkinById[id];
          if (sk && sk.price > 0) carSkins.add(id);
        });
      if (d && d.vehicleSkins && typeof d.vehicleSkins === "object")
        Object.keys(d.vehicleSkins).forEach((id) => {
          if (!TH.vehicleById[id]) return;
          const sk = TH.vehicleSkinById[d.vehicleSkins[id]];
          if (sk && (sk.price <= 0 || carSkins.has(sk.id)))
            vehicleSkins[id] = sk.id;
        });
      if (
        d &&
        typeof d.activeVehicle === "string" &&
        TH.vehicleById[d.activeVehicle]
      )
        activeVehicle = d.activeVehicle;
    } catch (e) {
      /* 忽略损坏的存档 */
    }
    vehicles.forEach((id) => {
      if (!vehicleSkins[id]) vehicleSkins[id] = "stock";
    });
    if (activeVehicle && !vehicles.has(activeVehicle)) activeVehicle = "";
    if (!TH.outfitById[avatarCfg.outfit] || !isOwned(avatarCfg.outfit))
      avatarCfg.outfit = "ink";
    if (completed.has("shoot") && bag < 1) bag = 1;
  }
  function saveGame() {
    try {
      let season = savedSeason,
        seasonT = savedSeasonT;
      if (Town && Town.seasonState) {
        const ss = Town.seasonState();
        if (ss && ss.season) {
          season = ss.season;
          seasonT = ss.t || 0;
          savedSeason = season;
          savedSeasonT = seasonT;
        }
      }
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          avatar: avatarCfg,
          completed: Array.from(completed),
          coins: coins,
          owned: Array.from(owned),
          parkourTheme: parkourTheme,
          playerId: playerId,
          playerName: playerName,
          lookMode: lookMode,
          padDetected: padDetected,
          lookSens: lookSens,
          petOn: petOn,
          skyMode: skyMode,
          musicOn: musicOn,
          viewMode: viewMode,
          net: net,
          rod: rod,
          bag: bag,
          fishStock: fishStock,
          cropStock: cropStock,
          loot: loot,
          fishTripIds: fishTripIds,
          season: season,
          seasonT: seasonT,
          tutorialSeen: tutorialSeen,
          perkCardSeen: perkCardSeen,
          vehicles: Array.from(vehicles),
          carSkins: Array.from(carSkins),
          vehicleSkins: vehicleSkins,
          activeVehicle: activeVehicle,
        }),
      );
    } catch (e) {
      /* 忽略 */
    }
  }
  // 金币变动：正数入账、负数罚款（钱包最低扣到 0），返回实际变动与余额
  function addCoins(n) {
    n = Math.floor(Number(n) || 0);
    if (!n) return { applied: 0, balance: coins };
    const before = coins;
    coins = Math.max(0, coins + n);
    const applied = coins - before;
    if (applied !== 0) {
      saveGame();
      queueSync();
    }
    return { applied: applied, balance: coins };
  }
  // 各训练屋的金币奖罚规则（跑酷只结算沿途捡到的金币）
  function trainingCoins(key, ok, s) {
    s = s || {};
    if (key === "mole") {
      if (ok) {
        const base = 30,
          timeBonus = Math.floor(Math.max(0, s.timeLeft || 0)) * 2;
        const wrong = Math.max(0, s.wrongHits || 0),
          clean = wrong === 0 ? 10 : 0,
          wrongFine = wrong * 4;
        const parts = [`基础 ${base}`, `剩余时间 +${timeBonus}`];
        if (clean) parts.push(`零误击 +${clean}`);
        if (wrongFine) parts.push(`误击 -${wrongFine}`);
        return {
          delta: Math.max(15, base + timeBonus + clean - wrongFine),
          desc: parts.join(" "),
        };
      }
      const wrong = Math.max(0, s.wrongHits || 0),
        fine = Math.min(40, 15 + wrong * 5);
      return { delta: -fine, desc: `基础 15 + 误击 ${wrong}×5` };
    }
    if (key === "shoot") {
      if (ok) {
        const base = 35,
          timeBonus = Math.floor(Math.max(0, s.timeLeft || 0));
        return {
          delta: base + timeBonus,
          desc: `基础 ${base} + 剩余时间 ${timeBonus}`,
        };
      }
      const left = Math.max(0, 9 - (s.popped || 0)),
        fine = Math.min(28, 10 + left * 2);
      return { delta: -fine, desc: `基础 10 + 未打爆 ${left} 个×2` };
    }
    if (key === "spot") {
      if (ok) {
        const base = 40,
          timeBonus = Math.floor(Math.max(0, s.timeLeft || 0) / 2),
          wrongFine = Math.min(30, Math.max(0, s.totalWrong || 0) * 3);
        const parts = [`基础 ${base}`, `末关剩余时间 +${timeBonus}`];
        if (wrongFine) parts.push(`点错 -${wrongFine}`);
        return {
          delta: Math.max(15, base + timeBonus - wrongFine),
          desc: parts.join(" "),
        };
      }
      const lv = Math.max(0, s.level || 0),
        fine = Math.min(24, 12 + lv * 4);
      return { delta: -fine, desc: `第 ${lv + 1} 关超时` };
    }
    if (key === "memory") {
      if (ok) {
        if (s.bonus)
          return {
            delta: Math.floor(Number(s.bonus) || 50),
            desc: "第 3 关加赛奖励",
          };
        const base = 40,
          pairs = s.pairs || 8,
          extraMoves = Math.max(0, (s.moves || 0) - pairs * 2);
        const timeBonus = Math.max(0, 45 - Math.floor(s.elapsed || 0)),
          moveFine = Math.min(24, extraMoves * 2);
        const parts = [`基础 ${base}`, `用时奖励 +${timeBonus}`];
        if (moveFine) parts.push(`多余步数 -${moveFine}`);
        return {
          delta: Math.max(15, base + timeBonus - moveFine),
          desc: parts.join(" "),
        };
      }
      return { delta: 0, desc: "" };
    }
    return { delta: 0, desc: "" };
  }
  function settleTrainingCoins(key, ok, s) {
    const rule = trainingCoins(key, ok, s);
    if (!rule.delta) return { delta: 0, raw: 0, balance: coins, rule: rule };
    const r = addCoins(rule.delta);
    return { delta: r.applied, raw: rule.delta, balance: coins, rule: rule };
  }
  function coinRow(settle) {
    if (!settle || !settle.raw) return null;
    const d = settle.delta,
      neg = d < 0;
    const val =
      d > 0
        ? "+" + d + " 枚"
        : d < 0
          ? "-" + Math.abs(d) + " 枚"
          : "0 枚（钱包空空，免于罚款）";
    const label =
      (d < 0 ? "金币罚款" : "金币奖励") +
      " · " +
      settle.rule.desc +
      " · 余额 " +
      settle.balance;
    return [label, val, "coin-row" + (neg ? " neg" : "")];
  }
  // ---------------- 排行榜同步 ----------------
  function assetBreakdown() {
    const cars = Array.from(vehicles)
      .map((id) => TH.vehicleById[id])
      .filter(Boolean)
      .sort((a, b) => b.price - a.price)
      .map((v) => ({ id: v.id, name: v.name, price: v.price }));
    const gear = [];
    if (rod >= 1) {
      const r = RODS[rod];
      gear.push({ id: "rod" + rod, name: r.name, price: r.price || 0 });
    }
    if (bag >= 1) {
      const b = BAGS[bag];
      gear.push({ id: "bag" + bag, name: b.name, price: b.price || 0 });
    }
    Array.from(carSkins)
      .map((id) => TH.vehicleSkinById[id])
      .filter((sk) => sk && sk.price > 0)
      .sort((a, b) => b.price - a.price)
      .forEach((sk) =>
        gear.push({
          id: "skin-" + sk.id,
          name: sk.name + " 车漆",
          price: sk.price,
        }),
      );
    const carVal = cars.reduce((sum, v) => sum + v.price, 0);
    const gearVal = gear.reduce((sum, g) => sum + g.price, 0);
    return {
      coins: coins,
      cars: cars,
      gear: gear,
      carVal: carVal,
      gearVal: gearVal,
      total: coins + carVal + gearVal,
    };
  }
  function profileForBoard() {
    const av = avatarCfg;
    const ab = assetBreakdown();
    return {
      playerId: playerId,
      // 占位名要本地化：榜单的名字列故意不做 DOM 翻译（保护玩家真名），只能在源头给英文
      name:
        playerName ||
        (TH.i18n && TH.i18n.isEn() ? "Unregistered Trainee" : "未登记学员"),
      coins: coins,
      fashion: currentFashion(),
      completed: completed.size,
      asset: ab.total,
      vehicles: ab.cars,
      gear: ab.gear,
      carVal: ab.carVal,
      gearVal: ab.gearVal,
      avatar: {
        gender: av.gender,
        hair: av.hair,
        hairColor: av.hairColor,
        outfit: av.outfit,
      },
    };
  }
  function queueSync() {
    if (!playerName) return;
    if (window.TH && TH.Leaderboard) TH.Leaderboard.push(profileForBoard());
    if (window.TH && TH.World) TH.World.setSelf(profileForBoard());
  }
  function currentFashion() {
    return TH.resolveAvatar(avatarCfg).outfit.fashion;
  }
  function buyOutfit(id) {
    const o = TH.outfitById[id];
    if (!o) return { ok: false, reason: "missing" };
    if (isOwned(id)) return { ok: false, reason: "owned", outfit: o };
    if (coins < o.price) return { ok: false, reason: "poor", outfit: o };
    coins -= o.price;
    owned.add(id);
    avatarCfg.outfit = id;
    saveGame();
    queueSync();
    return { ok: true, outfit: o, coins: coins };
  }
  function equipOutfit(id) {
    if (!TH.outfitById[id] || !isOwned(id)) return false;
    avatarCfg.outfit = id;
    saveGame();
    queueSync();
    return true;
  }
  function themeById(id) {
    return TH.parkourThemes.find((t) => t.id === id) || TH.parkourThemes[0];
  }
  function fishById(id) {
    return FISH.find((f) => f.id === id) || null;
  }
  function cropById(id) {
    return CROPS.find((c) => c.id === id) || null;
  }
  function pickFish() {
    if (nextFish && fishById(nextFish)) {
      const f = fishById(nextFish);
      nextFish = null;
      return f;
    }
    const total = FISH.reduce((s, f) => s + f.w, 0);
    let r = Math.random() * total;
    for (let i = 0; i < FISH.length; i++) {
      r -= FISH[i].w;
      if (r < 0) return FISH[i];
    }
    return FISH[0];
  }
  function stockSummary() {
    let fishN = 0,
      fishV = 0,
      cropN = 0,
      cropV = 0;
    FISH.forEach((f) => {
      const n = fishStock[f.id] || 0;
      fishN += n;
      fishV += n * f.price;
    });
    CROPS.forEach((c) => {
      const n = cropStock[c.id] || 0;
      cropN += n;
      cropV += n * c.price;
    });
    return {
      fishN: fishN,
      fishV: fishV,
      cropN: cropN,
      cropV: cropV,
      totalN: fishN + cropN,
      totalV: fishV + cropV,
    };
  }
  // 小商摊卖货：金币低于 150 门槛时不能交易
  function sellStock(kind) {
    if (coins < MARKET_MIN)
      return { ok: false, reason: "gate", need: MARKET_MIN - coins };
    let n = 0,
      gain = 0;
    if (kind === "fish" || kind === "all") {
      FISH.forEach((f) => {
        const c = fishStock[f.id] || 0;
        if (c > 0) {
          n += c;
          gain += c * f.price;
          delete fishStock[f.id];
        }
      });
    }
    if (kind === "crops" || kind === "all") {
      CROPS.forEach((c) => {
        const k = cropStock[c.id] || 0;
        if (k > 0) {
          n += k;
          gain += k * c.price;
          delete cropStock[c.id];
        }
      });
    }
    if (!n) return { ok: false, reason: "empty" };
    if (gain > 0) addCoins(gain);
    else saveGame();
    return { ok: true, n: n, gain: gain };
  }
  function buyGear(kind, tier) {
    tier = Math.floor(Number(tier) || 0);
    const list = kind === "bag" ? BAGS : RODS;
    const cur = kind === "bag" ? bag : rod;
    const it = list[tier];
    if (!it) return { ok: false, reason: "locked" };
    if (tier === cur) return { ok: false, reason: "owned", item: it };
    if (tier !== cur + 1 || it.price <= 0)
      return { ok: false, reason: "locked", item: it };
    if (coins < it.price)
      return { ok: false, reason: "poor", item: it, need: it.price - coins };
    addCoins(-it.price);
    if (kind === "bag") {
      bag = tier;
      syncBagUi();
    } else {
      rod = tier;
      syncRod();
    }
    saveGame();
    queueSync();
    return { ok: true, item: it, coins: coins };
  }
  // 把当前鱼竿等级同步给小镇（未解锁时按普通鱼竿 9 秒兜底，坐下前会再校验 rod）
  function syncRod() {
    if (Town && Town.setRodSec) Town.setRodSec(rod >= 1 ? RODS[rod].sec : 9);
  }
  // 同步背包模型容量（未解锁黑袋时容量 0，背包隐藏）；袋子就是库存，模型显示的是袋里现有的作物
  function syncBagUi() {
    if (Town && Town.setBagVisual)
      Town.setBagVisual(cropStock, bag >= 1 ? BAGS[bag].cap : 0);
  }
  // 同步当前座驾给小镇（车 + 涂装；没有车就清空）
  function syncVehicle() {
    if (!Town || !Town.setVehicle) return null;
    const def = activeVehicle ? TH.vehicleById[activeVehicle] : null;
    return Town.setVehicle(
      def ? def.id : "",
      def ? vehicleSkinFor(def.id) : "stock",
    );
  }
  function vehicleSkinFor(id) {
    const sk = vehicleSkins[id];
    return sk && TH.vehicleSkinById[sk] ? sk : "stock";
  }
  function skinOwned(skId) {
    const sk = TH.vehicleSkinById[skId];
    return !!sk && (sk.price <= 0 || carSkins.has(sk.id));
  }
  function ownedVehicleIds() {
    return TH.vehicles.filter((v) => vehicles.has(v.id)).map((v) => v.id);
  }
  function vehicleInfo() {
    const def = activeVehicle ? TH.vehicleById[activeVehicle] : null;
    return {
      active: activeVehicle,
      name: def ? def.name : "",
      mult: def ? def.mult : 0,
      skin: def ? vehicleSkinFor(def.id) : "stock",
      owned: ownedVehicleIds(),
      carSkins: Array.from(carSkins),
      vehicleSkins: Object.assign({}, vehicleSkins),
      mounted: !!Town.mounted,
      running: !!Town.running,
      town: Town.vehicleState ? Town.vehicleState() : null,
      bag: Town.bagState ? Town.bagState() : null,
    };
  }

  // ---------------- 音频解锁 ----------------
  function unlockAudio() {
    if (audioUnlocked) {
      if (window.Bgm) {
        try {
          Bgm.unlock();
        } catch (e) {
          /* 忽略 */
        }
      }
      return;
    }
    audioUnlocked = true;
    try {
      Sfx.unlock();
    } catch (e) {
      /* 忽略 */
    }
    if (window.Bgm) {
      try {
        Bgm.unlock();
      } catch (e) {
        /* 忽略 */
      }
    }
  }

  // ---------------- 小工具 ----------------
  // 每帧刷新的文字统一走它：直接写译文，内容没变就不碰 DOM。
  // 英文模式下若每帧写回中文、再让 i18n 观察器翻成英文，按钮的文本节点会每帧被替换，
  // 浏览器因此丢掉 click —— 按钮有按压动效却点不动。详见 js/i18n.js 里的 setText。
  function setUiText(el, t) {
    if (!el) return;
    if (TH.i18n && TH.i18n.setText) TH.i18n.setText(el, t);
    else el.textContent = t;
  }
  function showToast(text, ms) {
    const el = $("toast");
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), ms || 1800);
  }
  // 进镇时的第一句指引：告诉新手先去哪一栋（按编号顺序第一栋还没通关的训练屋）
  const GOAL_TIP = {
    parkour: "下一站：01 闪避训练屋（地图左下 · 蓝屋顶），跟着光柱走",
    mole: "下一站：02 反应训练屋（地图正左 · 橙屋顶），跟着光柱走",
    shoot: "下一站：03 神射训练屋（地图左上 · 青绿屋顶），跟着光柱走",
    spot: "下一站：04 细节训练屋（地图右上 · 紫屋顶），跟着光柱走",
    memory: "下一站：05 记忆训练屋（地图正右 · 粉屋顶），跟着光柱走",
  };
  function showGoalToast(ms) {
    const goal = Town.goal;
    const t = goal && GOAL_TIP[goal.house.key];
    if (!t) return false;
    showToast(t, ms || 6000);
    return true;
  }
  function blinkFade() {
    const f = $("fade");
    f.classList.add("show");
    setTimeout(() => f.classList.remove("show"), 120);
  }
  function isCoarse() {
    return !!(
      window.matchMedia && window.matchMedia("(pointer: coarse)").matches
    );
  }
  function exitLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch (e) {
        /* 忽略 */
      }
    }
  }
  function requestLock() {
    /* 不再需要点击锁定：晃动鼠标即可环视 */
  }
  function showFreeHint(ms) {
    freeHintUntil = performance.now() + (ms || 8000);
    lockKey = "";
    updateLockUi();
  }
  function hideFreeHint() {
    if (freeHintUntil) {
      freeHintUntil = 0;
      lockKey = "";
      updateLockUi();
    }
  }

  // ---------------- 视角模式：鼠标晃动 / 触控板双指 / 单击定格 ----------------
  function isPadLike() {
    return lookMode === "pad" || (lookMode === "auto" && padDetected);
  }
  function lookModeLabel() {
    if (lookMode === "pad") return "双指滑触控板";
    if (lookMode === "mouse") return "鼠标晃动跟随";
    return padDetected ? "自动·触控板" : "自动识别";
  }
  function updateLookModeUi() {
    const b = $("town-look-btn");
    if (b) {
      const t = "视角：" + lookModeLabel();
      if (b.textContent !== t) b.textContent = t;
      b.classList.toggle("pad", isPadLike());
    }
    lockKey = "";
    updateLockUi();
  }
  function setLookMode(m) {
    if (m !== "auto" && m !== "mouse" && m !== "pad") return lookMode;
    lookMode = m;
    padVelX = 0;
    padVelY = 0;
    if (m === "pad") padDetected = true;
    saveGame();
    updateLookModeUi();
    return lookMode;
  }
  function cycleLookMode() {
    const next = isPadLike() ? "mouse" : "pad";
    setLookMode(next);
    Sfx.click();
    showToast(
      next === "pad"
        ? "已切换：双指在触控板上滑动才能转动视角，单指移动无效"
        : "已切换：晃动鼠标即可转动视角，触控板单指移动不再影响视角",
      2400,
    );
    return next;
  }
  function setPadDetected() {
    if (padDetected) return false;
    padDetected = true;
    saveGame();
    if (lookMode === "auto") {
      updateLookModeUi();
      showToast("检测到触控板：已改为双指滑动环视，单击画面可定格视角", 2600);
    }
    return true;
  }
  function setViewFrozen(v, silent) {
    v = !!v;
    const changed = v !== viewFrozen;
    viewFrozen = v;
    if (v) {
      padVelX = 0;
      padVelY = 0;
      Town.clearKeys();
    }
    lockKey = "";
    updateLockUi();
    if (!silent && changed)
      showToast(
        v ? "视角已定格 · 再单击画面恢复环视" : "视角已恢复 · 可以继续环视",
        1700,
      );
    return viewFrozen;
  }
  // 触控板视角：单次 wheel 事件同时走“即时小步 + 惯性余量”，避免卡顿也不至于甩过头
  function applyPadLook(dx, dy) {
    if (mode === "town") Town.look(dx, dy);
    else if (mode === "shoot") Shoot.look(dx, dy);
  }
  function stepPadLook(dt) {
    if (
      paused ||
      modalOpen ||
      (mode !== "town" && mode !== "shoot") ||
      (mode === "town" && viewFrozen)
    ) {
      padVelX = 0;
      padVelY = 0;
      return;
    }
    if (!padVelX && !padVelY) return;
    const k = 1 - Math.exp(-PAD_FRICTION * dt);
    const ax = padVelX * k,
      ay = padVelY * k;
    padVelX -= ax;
    padVelY -= ay;
    if (Math.abs(padVelX) < 1) padVelX = 0;
    if (Math.abs(padVelY) < 1) padVelY = 0;
    applyPadLook(ax / PAD_FRICTION, ay / PAD_FRICTION);
  }

  // ---------------- 鼠标环视：灵敏度 / 不丢位移 / 边缘持续转向 / Q E 键盘转向 ----------------
  function normLookSens(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 1;
    return Math.round(TH.clamp(n, SENS_MIN, SENS_MAX) * 10) / 10;
  }
  function setLookSens(v) {
    lookSens = normLookSens(v);
    saveGame();
    const lab = $("settings-sens-val");
    if (lab) lab.textContent = lookSens.toFixed(1) + "×";
    return lookSens;
  }
  function lookBlocked() {
    return (
      paused ||
      modalOpen ||
      (mode !== "town" && mode !== "shoot") ||
      (mode === "town" && viewFrozen)
    );
  }
  // 按鼠标位移（像素）转视角，乘上灵敏度倍率
  function applyMouseLook(dx, dy) {
    if (mode === "town")
      Town.look(
        dx * MOUSE_GAIN_TOWN * lookSens,
        dy * MOUSE_GAIN_TOWN_PITCH * lookSens,
      );
    else if (mode === "shoot")
      Shoot.look(
        dx * MOUSE_GAIN_SHOOT * lookSens,
        dy * MOUSE_GAIN_SHOOT * lookSens,
      );
  }
  // 按弧度转视角（键盘 / 边缘转向用，不受灵敏度倍率之外的增益影响）
  function applyTurn(rad) {
    const px = rad / LOOK_RAD_PER_PX;
    if (mode === "town") Town.look(px, 0);
    else if (mode === "shoot") Shoot.look(px, 0);
  }
  // 一次 mousemove：单次最多用掉 LOOK_STEP_MAX 的位移（防浏览器偶发的巨大跳变），
  // 甩得太快时超出的部分存进 lookCarry，下一次事件或下一帧补上，不再直接丢掉
  function feedMouseLook(mx, my) {
    lookCarryX = TH.clamp(lookCarryX + mx, -LOOK_CARRY_MAX, LOOK_CARRY_MAX);
    lookCarryY = TH.clamp(lookCarryY + my, -LOOK_CARRY_MAX, LOOK_CARRY_MAX);
    const dx = TH.clamp(lookCarryX, -LOOK_STEP_MAX, LOOK_STEP_MAX),
      dy = TH.clamp(lookCarryY, -LOOK_STEP_MAX, LOOK_STEP_MAX);
    lookCarryX -= dx;
    lookCarryY -= dy;
    applyMouseLook(dx, dy);
  }
  function stepLook(dt) {
    if (lookBlocked() || isPadLike()) {
      lookCarryX = 0;
      lookCarryY = 0;
      edgeLook.t = 0;
      turnVel = 0;
      return;
    }
    // 1) 上一次事件没消化完的位移
    if (lookCarryX || lookCarryY) {
      const dx = TH.clamp(lookCarryX, -LOOK_STEP_MAX, LOOK_STEP_MAX),
        dy = TH.clamp(lookCarryY, -LOOK_STEP_MAX, LOOK_STEP_MAX);
      lookCarryX -= dx;
      lookCarryY -= dy;
      applyMouseLook(dx, dy);
    }
    // 2) Q / E 键盘转向：起步和松手有一点缓动
    const dir = (turnKeys.KeyE ? 1 : 0) - (turnKeys.KeyQ ? 1 : 0);
    turnVel = TH.damp(turnVel, dir * KEY_TURN_SPEED, 16, dt);
    if (Math.abs(turnVel) > 0.002) applyTurn(turnVel * dt);
    else turnVel = 0;
    // 3) 指针停在画面左右边缘：越靠外转得越快；滑出窗口后只再转 EDGE_TURN_GRACE 秒
    const e = edgeLook;
    if (e.left) {
      e.grace -= dt;
      if (e.grace <= 0) {
        e.on = false;
        e.left = false;
      }
    }
    if (!e.on) {
      e.t = 0;
      return;
    }
    const w = window.innerWidth,
      zone = TH.clamp(w * 0.045, 32, 64);
    const dl = e.x,
      dr = w - 1 - e.x;
    let d = 0,
      depth = 0;
    if (dl < zone) {
      d = -1;
      depth = 1 - dl / zone;
    } else if (dr < zone) {
      d = 1;
      depth = 1 - dr / zone;
    }
    if (!d) {
      e.t = 0;
      return;
    }
    e.t += dt;
    if (e.t < EDGE_TURN_DWELL) return;
    applyTurn(d * EDGE_TURN_SPEED * depth * depth * lookSens * dt);
  }
  function hydrateThumbs(root) {
    if (
      !root ||
      !TH.OutfitThumbs ||
      typeof root.querySelectorAll !== "function"
    )
      return;
    const imgs = root.querySelectorAll("img[data-thumb]");
    const missing = [];
    imgs.forEach((img) => {
      const id = img.dataset.thumb;
      const url = TH.OutfitThumbs.get(id);
      if (url) {
        if (img.getAttribute("src") !== url) img.src = url;
        img.classList.add("ready");
      } else if (
        !TH.OutfitThumbs.settled(id) &&
        !(
          TH.OutfitThumbs.debug &&
          TH.OutfitThumbs.debug.failed &&
          TH.OutfitThumbs.debug.failed()
        )
      ) {
        if (missing.indexOf(id) < 0) missing.push(id);
      }
    });
    if (missing.length)
      TH.OutfitThumbs.ensure(missing, () => hydrateThumbs(root));
  }

  // ---------------- 静态 UI ----------------
  function buildStaticUI() {
    molePanelEl = document.querySelector(".mole-panel");
    const buildings = TH.buildings || TH.houses.concat([TH.shop, TH.casino]);
    const thEl = $("title-houses");
    if (thEl)
      thEl.innerHTML = buildings
        .map(
          (h) =>
            `<li><span class="th-idx">0${h.id}</span><span class="th-dot" style="--c:${h.color}"></span><span class="th-name">${h.name}</span><span class="th-skill">· ${h.skill}</span></li>`,
        )
        .join("");
    $("town-stamps").innerHTML = TH.houses
      .map(
        (h) =>
          `<span class="stamp" data-key="${h.key}" data-num="${h.id}" style="--c:${h.color}" title="${h.name}">${h.id}</span>`,
      )
      .join("");
    $("shoot-dots").innerHTML = new Array(9)
      .fill('<span class="dot balloon-dot"></span>')
      .join("");
    $("shoot-shot-dots").innerHTML = new Array(9)
      .fill('<span class="dot bullet-dot"></span>')
      .join("");
    $("spot-dots").innerHTML = new Array(9)
      .fill('<span class="dot"></span>')
      .join("");
    const coinIcon = TH.iconImg("coin", null, 18),
      shirtIcon = TH.iconImg("shirt", null, 18),
      carIcon = TH.iconImg("car", null, 18);
    [
      "town-coin-icon",
      "shop-coin-icon",
      "pk-coin-icon",
      "dealer-coin-icon",
    ].forEach((id) => {
      const el = $(id);
      if (el) el.innerHTML = coinIcon;
    });
    ["town-fashion-icon", "shop-fashion-icon"].forEach((id) => {
      const el = $(id);
      if (el) el.innerHTML = shirtIcon;
    });
    {
      const el = $("dealer-speed-icon");
      if (el) el.innerHTML = carIcon;
    }
    {
      const el = $("town-bag-ico");
      if (el) el.innerHTML = TH.iconImg("backpack", null, 26);
    }
  }
  function updateStamps() {
    const total = TH.houses.length;
    const doneN = TH.houses.filter((h) => completed.has(h.key)).length;
    const allDone = doneN >= total;
    TH.$$("#town-stamps .stamp").forEach((el) => {
      const done = completed.has(el.dataset.key);
      const was = el.classList.contains("done");
      el.classList.toggle("done", done);
      if (done) {
        if (!el.querySelector("img"))
          el.innerHTML = TH.iconImg("check", null, 18);
        if (!was) {
          el.classList.remove("pop");
          void el.offsetWidth;
          el.classList.add("pop");
        }
      } else {
        el.textContent = el.dataset.num;
      }
    });
    const cnt = $("quest-count");
    if (cnt) cnt.textContent = `${doneN} / ${total}`;
    const card = $("town-quest");
    if (card) card.classList.toggle("all-done", allDone);
    const sub = $("town-quest-sub");
    if (sub)
      sub.textContent = allDone
        ? "五栋训练屋全部通过，已毕业！去镇外新景点逛逛吧"
        : "通过全部五栋训练屋即可毕业";
  }
  function updateTitleUI() {
    const done = completed.size;
    const line =
      done > 0
        ? `训练进度：已通过 ${done} / 5 栋训练屋${done >= 5 ? " · 已毕业！" : "，继续加油！"}`
        : "全新学员档案 · 五栋训练屋等你来挑战";
    const who = playerName ? `学员：<b>${esc(playerName)}</b> · ` : "";
    $("title-save").innerHTML =
      `<div>${who}${line}</div><div class="ts-wallet">${TH.iconImg("coin", null, 16)} 金币 <b>${coins}</b><span>·</span>${TH.iconImg("shirt", null, 16)} 时尚值 <b>${currentFashion()}</b></div>`;
    updateStamps();
  }
  function updateWalletUi() {
    const c = $("town-coins"),
      f = $("town-fashion");
    if (c) {
      const s = String(coins);
      if (c.textContent !== s) c.textContent = s;
    }
    if (f) {
      const s = String(currentFashion());
      if (f.textContent !== s) f.textContent = s;
    }
  }
  function hideAllOverlays() {
    [
      "title-screen",
      "intro-screen",
      "create-screen",
      "shop-screen",
      "casino-screen",
      "dealer-screen",
      "town-hud",
      "parkour-hud",
      "mole-hud",
      "shoot-hud",
      "spot-screen",
      "memory-screen",
    ].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add("hidden");
    });
  }

  // ---------------- 弹窗 ----------------
  function modalAction(act, data) {
    Sfx.click();
    switch (act) {
      case "resume":
        closeModal();
        paused = false;
        updateLockUi();
        break;
      case "title":
        closeModal();
        goTitle();
        break;
      case "skip-house":
        closeModal();
        if (currentHouse) Town.blockHouse(currentHouse.id);
        currentHouse = null;
        paused = false;
        updateLockUi();
        break;
      case "pick-theme": {
        const t = themeById(data && data.theme);
        const changed = t.id !== parkourTheme;
        parkourTheme = t.id;
        saveGame();
        TH.$$("#theme-chips .theme-chip").forEach((el) =>
          el.classList.toggle("active", el.dataset.theme === parkourTheme),
        );
        if (changed) {
          Sfx.flip();
          showToast(`闪避训练地点已切换：${t.name} · ${t.label}`, 1800);
        }
        return;
      }
      case "pick-theme-result":
        showModal(themePickModalHtml(), "house", "result", () =>
          modalAction("result-town"),
        );
        exitLock();
        updateLockUi();
        break;
      case "choose-parkour": {
        const t = themeById(data && data.theme);
        parkourTheme = t.id;
        saveGame();
        closeModal();
        paused = false;
        if (currentHouse) startTraining(currentHouse);
        showToast(`闪避训练地点：${t.name} · ${t.label}`, 1800);
        break;
      }
      case "market-sell": {
        const kind = (data && data.kind) || "all";
        const res = sellStock(kind);
        if (res.ok) {
          Sfx.buy();
          showToast(
            `卖出 ${res.n} 件货，赚到 ${res.gain} 金币（余额 ${coins}）`,
            2200,
          );
        } else if (res.reason === "gate") {
          Sfx.wrong();
          showToast(`金币不足 150，还差 ${res.need} 枚，暂时不能交易`, 2200);
        } else {
          Sfx.wrong();
          showToast("没有可以卖的货，先去钓鱼或偷菜吧", 1900);
        }
        if (modalOpen && modalKind === "market") {
          showModal(marketModalHtml(), "market", "market", () =>
            modalAction("close-market"),
          );
          updateLockUi();
        }
        break;
      }
      case "close-market":
        closeModal();
        paused = false;
        Sfx.back();
        updateLockUi();
        break;
      case "start-house": {
        const h = currentHouse;
        if (!h) break;
        startTraining(h);
        break;
      }
      case "restart":
        closeModal();
        paused = false;
        restartCurrentTraining();
        break;
      case "exit-training":
        closeModal();
        exitTrainingToTown();
        break;
      case "retry":
        closeModal();
        paused = false;
        retryAfterFail();
        break;
      case "result-town":
        closeModal();
        exitTrainingToTown();
        break;
      case "replay-house":
        closeModal();
        paused = false;
        if (currentHouse) startTraining(currentHouse);
        break;
      case "next-level":
        closeModal();
        paused = false;
        if (mode === "spot") {
          resetSpotHint();
          spotFlashT = 0;
          $("spot-flash").style.opacity = 0;
          Spot.nextLevel();
        } else if (mode === "memory") {
          Memory.nextLevel();
        }
        updateLockUi();
        break;
      case "bonus-level":
        closeModal();
        paused = false;
        if (mode === "memory") {
          Memory.start(2);
          updateMemoryHud();
        }
        updateLockUi();
        break;
      case "tour":
        startTutorial(false);
        break;
      case "tour-pause":
        if (tour && !tour.done) {
          tour.paused = !tour.paused;
          Sfx.flip();
          renderTourFrame();
        }
        break;
      case "tour-finish":
        finishTutorial(false);
        break;
      case "perk-ok":
        // 预告卡片看完：记进存档（只出现一次），关闭后接着弹「下一站」指引
        perkCardSeen = true;
        saveGame();
        closeModal();
        paused = false;
        Town.clearKeys();
        updateLockUi();
        if (mode === "town" && !showGoalToast())
          showToast("导览看完了，开始探索小镇吧！", 2200);
        break;
      case "graduate-town": {
        closeModal();
        paused = false;
        const h = currentHouse || TH.houseByKey.memory;
        enterTownFromHouse(h);
        break;
      }
      case "close-board":
        closeBoardModal();
        break;
      case "open-online":
        openOnlinePanel();
        break;
      case "close-online":
        closeModal();
        paused = false;
        updateLockUi();
        break;
      case "refresh-online":
        updateOnlineUi();
        showToast("已刷新在线名单", 1100);
        break;
      case "guide-ok":
        closeModal();
        if (mode === "intro")
          setTimeout(() => {
            const inp = $("inp-name");
            if (inp) {
              try {
                inp.focus();
              } catch (e) {
                /* 忽略 */
              }
            }
          }, 60);
        break;
      case "guide-title":
        closeModal();
        goTitle();
        break;
      case "refresh-board":
        if (TH.Leaderboard) TH.Leaderboard.refresh();
        updateBoardLive();
        showToast("正在刷新榜单…", 1200);
        break;
      case "board-tab":
        if (data && data.tab) {
          boardTab = normBoardTab(data && data.tab);
          showModal(boardHtml(), "board", "board", () => closeBoardModal());
          updateLockUi();
        }
        break;
      case "toggle-music":
        toggleMusic();
        break;
      case "settings":
        openSettingsModal();
        break;
      case "set-lang": {
        const nl = (data && data.lang) === "en" ? "en" : "zh";
        setLangUi(nl);
        showToast(
          nl === "en" ? "Switched to English" : "已切换为中文界面",
          1500,
        );
        break;
      }
      case "close-settings": {
        const wasPause = !!(settingsPrev && settingsPrev.fromPause);
        closeModal();
        if (wasPause) openPauseModal(mode);
        else {
          paused = false;
          updateLockUi();
        }
        break;
      }
      case "ride-balloon":
        startBalloonRide(data && data.who);
        break;
      case "close-ride-modal":
        closeModal();
        paused = false;
        updateLockUi();
        break;
      default:
        break;
    }
  }

  function houseModalHtml(house, done) {
    const rules = house.rules.map((r) => `<li>${r}</li>`).join("");
    return `<div class="modal-head" style="--hc:${house.color};--hd:${house.dark}">
        <div class="modal-badge">0${house.id}</div>
        <div>
          <div class="modal-kicker">${done ? "已通过 · 可再次训练" : "训练屋 NO." + house.id}</div>
          <h2>${house.name}</h2>
          <div class="modal-skill">训练科目：${house.skill}</div>
        </div>
        ${done ? '<div class="done-stamp">已通过</div>' : ""}
      </div>
      <p class="modal-desc">${house.modalDesc}</p>
      <div class="rule-box">
        <div class="rule-title">${TH.iconImg("check", null, 20)} 训练规则</div>
        <ul>${rules}</ul>
      </div>${
        house.key === "parkour"
          ? `<div class="rule-box theme-box">
        <div class="rule-title">${TH.iconImg("coin", null, 20)} 选择跑酷地点 · 三个地点都能赚金币</div>
        <div class="theme-chips" id="theme-chips">${TH.parkourThemes
          .map(
            (t) =>
              `<button class="theme-chip ${t.id === parkourTheme ? "active" : ""}" data-act="pick-theme" data-theme="${t.id}" type="button"><b>${t.name}</b><small>${t.desc}</small></button>`,
          )
          .join("")}</div>
      </div>`
          : ""
      }
      <div class="modal-actions">
        <button class="btn btn-ghost" data-act="skip-house" type="button">先逛逛，稍后再来</button>
        <button class="btn btn-primary btn-lg" data-act="start-house" type="button">${done ? "再次训练" : house.startLabel}</button>
      </div>`;
  }

  function themePickModalHtml() {
    const pk = TH.houseByKey.parkour || {
      id: 1,
      name: "闪避训练屋",
      color: "#3f8cff",
      dark: "#1f4fa8",
    };
    return `<div class="modal-head" style="--hc:${pk.color};--hd:${pk.dark}">
        <div class="modal-badge">0${pk.id}</div>
        <div>
          <div class="modal-kicker">闪避训练屋 · 更换场景</div>
          <h2>选择其他场景的跑酷</h2>
          <div class="modal-skill">三个地点任选，不用退回小镇再进门</div>
        </div>
      </div>
      <p class="modal-desc">直接挑一个新地点马上开跑。每个地点的障碍节奏和沿途金币都不一样，换着跑更有新鲜感。</p>
      <div class="rule-box theme-box">
        <div class="rule-title">${TH.iconImg("coin", null, 20)} 选择跑酷地点 · 三个地点都能赚金币</div>
        <div class="theme-chips" id="theme-chips">${TH.parkourThemes
          .map(
            (t) =>
              `<button class="theme-chip ${t.id === parkourTheme ? "active" : ""}" data-act="choose-parkour" data-theme="${t.id}" type="button"><b>${t.name}</b><small>${t.desc}</small></button>`,
          )
          .join("")}</div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-act="result-town" type="button">先回小镇</button>
      </div>`;
  }

  function pauseHtml(title, sub, buttons) {
    return `<div class="pause-icon">${TH.iconImg("clock", null, 46)}</div>
      <div class="modal-kicker">PAUSED · 暂停中</div>
      <h2>${title}</h2>
      <p class="pause-sub">${sub}</p>
      <div class="modal-actions column">${buttons
        .map(
          (b) =>
            `<button class="btn ${b[2]}" data-act="${b[0]}" type="button">${b[1]}</button>`,
        )
        .join("")}</div>`;
  }

  function resultHtml(icon, kicker, title, sub, rows, buttons) {
    return `<div class="result-icon">${TH.iconImg(icon, null, 54)}</div>
      <div class="result-kicker">${kicker}</div>
      <h2 class="result-title">${title}</h2>
      <p class="result-sub">${sub}</p>
      ${
        rows && rows.length
          ? `<div class="result-rows">${rows
              .filter(Boolean)
              .map(
                (r) =>
                  `<div class="result-row ${r[2] || ""}"><small>${r[0]}</small><b>${r[1]}</b></div>`,
              )
              .join("")}</div>`
          : ""
      }
      <div class="modal-actions center">${buttons
        .map(
          (b) =>
            `<button class="btn ${b[2]}" data-act="${b[0]}" type="button">${b[1]}</button>`,
        )
        .join("")}</div>`;
  }

  function showModal(html, cls, kind, esc) {
    const m = $("modal");
    m.className = "modal " + (cls || "");
    m.innerHTML = html;
    $("modal-layer").classList.remove("hidden");
    modalOpen = true;
    modalKind = kind || "generic";
    modalEsc = esc || null;
    lockKey = "";
  }
  function closeModal() {
    if (modalKind === "tutorial") tour = null;
    $("modal-layer").classList.add("hidden");
    modalOpen = false;
    modalKind = null;
    modalEsc = null;
    lockKey = "";
  }

  function guideModalHtml() {
    const houses =
      TH.buildings || TH.houses.concat([TH.shop, TH.casino, TH.dealer]);
    const houseCards = houses
      .map((h) => {
        const desc =
          {
            parkour:
              "跑酷躲障碍、甩掉身后的警察，撞两次就被抓；沿途金币全归你。",
            mole: "25 秒内敲中 12 只地鼠，别敲戴警帽的诱饵鼠；拿到渔网后可挑战 25 秒敲中 20 只的鱼竿挑战。",
            shoot: "9 发子弹打爆 9 个气球，打空一发就失败。",
            spot: "两幅画里找出 9 处不同，点错扣 3 秒，共 3 关。",
            memory:
              "翻开卡片把相同图案配成一对，6 对、8 对两关通过就算过关；第 3 关 12 对是加赛，通过了额外奖励 50 金币。",
            shop: "用赚到的金币换新衣服、试穿提升时尚值；「装备升级」里还能升级鱼竿和小偷黑袋。",
            casino:
              "老虎机（每次 30 金币）、骰宝猜大小 / 押点数、和 AI 单挑德州扑克。要五栋训练屋全部通关后才开放，还要切到黄昏或夜晚才开门。",
            dealer:
              "3 档自行车 300 / 390 / 500 金币，走路速度的 1.1 倍；6 档汽车 1000 ~ 9600 金币和 10000 金币的赤焰超跑，走路速度的 1.2 倍。车模小巧，撞到障碍物会停下开不动。买车可搭配单独收费的 12 款车身皮肤，回小镇按 R 上下车。",
          }[h.key] || h.skill;
        return `<div class="g-house" style="--c:${h.color}"><span class="g-num">0${h.id}</span><div><b>${h.name}</b><small>${desc}</small></div></div>`;
      })
      .join("");
    return `<div class="guide-head">
        <div class="guide-badge">${TH.iconImg("mask", null, 34)}</div>
        <div class="guide-head-txt">
          <div class="guide-kicker">入学须知 · 小镇指南</div>
          <h2>欢迎来到小偷之家</h2>
          <p>花两分钟看完，进镇就不会迷路。</p>
        </div>
      </div>
      <div class="guide-body">
        <div class="guide-sec">
          <div class="guide-sec-title">怎么走、怎么看</div>
          <div class="guide-keys">
            <div class="g-key"><div class="gk-label"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span class="gk-or">或</span><kbd>方向键</kbd></div><b>走动</b><small>在小镇里自由探索，想去哪就去哪。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>晃动鼠标</kbd><span class="gk-or">或</span><kbd>触控板双指</kbd></div><b>环视</b><small>不用点击，晃动鼠标或双指同时滑动就能环视。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>Q</kbd><kbd>E</kbd></div><b>键盘转视角</b><small>鼠标移到画面左右边缘会自动持续转向，按住 Q / E 也能左右转。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>单击画面</kbd></div><b>定格视角</b><small>单击一下定格视角，再单击一下恢复环视。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>V</kbd></div><b>切换视角</b><small>默认第三视角，能看到自己和小猫「阿偷」；按 V 随时切到第一视角。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>Shift</kbd></div><b>跑步</b><small>按住 Shift 就能跑步，速度比走路快一大截（约 9.6 米/秒）；右上角「跑步」按钮也能随时开关。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>F</kbd></div><b>乘坐与互动</b><small>金色光环处按 F：乘热气球、摩天轮、旋转木马、过山车（第三视角追尾镜头，能看到自己坐在车里），也能坐下休息、跳喷泉、开栅栏门、钓鱼、摘菜、卖货。乘坐途中随时按 F 或 ESC 下来，乘坐时不会打断音乐。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>R</kbd><span class="gk-or">或</span><kbd>座驾按钮</kbd></div><b>上车 / 下车</b><small>在 4S 店买了车辆后，按 R 或点右上角「座驾」按钮上车，骑上后按走路速度的 1.1 / 1.2 倍前进，撞到东西就开不动；再按一次 R 下车。骑车 / 开车时不能摘菜。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>走到门口</kbd></div><b>自动进入</b><small>亮着灯的训练屋和衣橱，走近门口自动弹出介绍；娱乐场要五栋训练屋全部通过、并把天色切到黄昏或夜晚才开门。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>ESC</kbd></div><b>暂停 / 下来</b><small>训练或探索时按 ESC 暂停，可以继续、重来或回标题页；乘坐游乐设施时按 ESC 或 F 随时下来。</small></div>
            <div class="g-key"><div class="gk-label"><kbd>触控板</kbd></div><b>双指跟手滑动</b><small>手指往哪边滑，视角就往哪边转；单指移动不会转视角。</small></div>
          </div>
        </div>
        <div class="guide-sec">
          <div class="guide-sec-title">八栋亮灯的房子</div>
          <div class="g-houses">${houseCards}</div>
        </div>
        <div class="guide-tip"><span class="gt-ico">${TH.iconImg("coin", null, 18)}</span><div><b>金币怎么来？</b>闪避训练沿途捡金币，其余训练屋按成绩奖罚金币，金币和资产会实时出现在小镇资产排行榜上。通过五栋训练屋集齐五枚徽章就能毕业（记忆屋前两关 6 对 + 8 对通过即过关，第 3 关 12 对加赛再奖 50 金币）。北边新开了「好运娱乐场」：老虎机每次 30 金币，骰宝猜大小 / 押点数，还能和 AI 单挑德州扑克，小赌怡情别上头；但要等五栋训练屋全部通关后、再用右上角「天色」切到黄昏或夜晚才开门。镇外还有摩天轮、旋转木马、樱花林、风车花田、镜湖、星月钟楼和闪电过山车，热气球停靠台就在出生点东北边，可以邀请排行榜上的其他学员一起飞一圈；过山车乘坐时自动切到第三视角追尾镜头，所有游乐设施中途都能随时下来，而且在户外乘坐和游玩时都不会切歌。小镇已经整体扩建，外环更宽、景点更分散；东北偏东的「极速汽车 4S 店」能买自行车（300 起，速度是走路的 1.1 倍）和汽车（1000 起，最高 9600，跑车 10000）、跑车，速度统一是走路的 1.2 倍，车比较小巧、撞到障碍物会停下，车身皮肤单独收费；按住 <kbd>Shift</kbd> 跑步加速，<kbd>R</kbd> 上下车，衣橱也新增了 5 件单品和 5 套套装。<br><b>还有配乐和四季！</b>小镇白天、黄昏、夜晚各有不同风格的音乐，走进游乐场、镜湖、樱花林和每栋建筑都会自动换成更搭的曲子，离开再回来还会接着上次的进度播，户外活动期间不切歌；点「音乐」按钮或按 <kbd>M</kbd> 键可以随时开关。小镇每 3 分钟换一次季节：春天绿树粉花、夏天浓荫绿叶、秋天金黄落叶、冬天白雪皑皑，冬天镜湖会结冰、不能钓鱼。</div></div>
        <div class="guide-tip"><span class="gt-ico">${TH.iconImg("mask", null, 18)}</span><div><b>潜行收集 → 变现 → 升级</b>镜湖禁区不归小偷之家管，栅栏门可以自己打开，湖边立着「禁止钓鱼」牌子，但照样能坐下偷钓——只是巡警每 3 分钟才来一轮、每次在湖边只待约 10 秒（走来 3 秒、停留 4 秒、走回 3 秒），头顶亮感叹号时赶紧按 F 起身撤离，被抓会罚 50 金币并没收本次渔获；冬天湖面结冰时不能钓鱼。<br><b>解锁链：</b>车站跑酷通关 → 普通渔网；拿到渔网后在反应训练屋 25 秒内敲中 20 只地鼠 → 普通鱼竿（9 秒一条）；衣橱「装备升级」可花 90 金币换中级鱼竿（5 秒）、150 金币换高级鱼竿（3 秒）。通关 03 神射训练屋 → 免费领基础小偷黑袋（装 5 个玉米或白菜），在广场的「私人田地」偷菜——按 F 后小偷会弯腰把作物拔起来，作物飞进背上的小偷黑袋里并显示在左上角背包卡片上；田主每 10 秒出门巡查，被抓会被扣 100 金币并没收本次作物；黑袋可花 60 金币升 7 格、90 金币升 10 格。<br><b>小商摊：</b>鱼和作物带到广场小商摊出售，但只有金币达到 150 才允许交易；金币花到 150 以下要先重新攒够门槛才能继续卖。</div></div>
      </div>
      <div class="guide-actions">
        <span class="g-note">看完就可以登记名字，开始第三视角探索啦。</span>
        <button class="btn btn-ghost" data-act="guide-title" type="button">返回标题</button>
        <button class="btn btn-primary btn-lg" data-act="guide-ok" type="button">我记住了，去登记名字</button>
      </div>`;
  }
  function openGuideModal() {
    showModal(guideModalHtml(), "guide", "guide", () =>
      modalAction("guide-ok"),
    );
    updateLockUi();
  }

  // ---------------- 设置与语言（中文 / English，切换后立即生效） ----------------
  let settingsPrev = null;
  function currentLang() {
    return window.TH && TH.i18n && TH.i18n.getLang ? TH.i18n.getLang() : "zh";
  }
  function settingsModalHtml() {
    const cur = currentLang();
    return `<div class="pause-icon">${TH.iconImg("clock", null, 42)}</div>
      <div class="modal-kicker">SETTINGS · 设置</div>
      <h2>设置与语言</h2>
      <p class="pause-sub">选择界面语言，切换后立刻生效，所有按钮、提示和 3D 招牌都会跟着变。</p>
      <div class="settings-sec">
        <div class="settings-sec-title">游戏语言 · Game Language</div>
        <div class="seg settings-lang" id="settings-lang">
          <button class="seg-btn ${cur === "zh" ? "active" : ""}" data-act="set-lang" data-lang="zh" type="button" data-no-i18n>中文</button>
          <button class="seg-btn ${cur === "en" ? "active" : ""}" data-act="set-lang" data-lang="en" type="button">English</button>
        </div>
        <p class="settings-hint"><span>当前语言：</span><b data-no-i18n>${cur === "en" ? "English" : "中文"}</b><span> · 英文模式下界面文字、操作提示、训练玩法和 3D 招牌都会显示为英文。</span></p>
      </div>
      <div class="settings-sec">
        <div class="settings-sec-title">鼠标灵敏度 · Mouse Sensitivity</div>
        <div class="sens-row">
          <span class="sens-end">慢</span>
          <input id="settings-sens" class="sens-range" type="range" min="${SENS_MIN}" max="${SENS_MAX}" step="0.1" value="${lookSens}" aria-label="${cur === "en" ? "Mouse sensitivity" : "鼠标灵敏度"}">
          <span class="sens-end">快</span>
          <b id="settings-sens-val" class="sens-val" data-no-i18n>${lookSens.toFixed(1)}×</b>
        </div>
        <p class="settings-hint">转动视角的快慢。鼠标移到画面左右边缘会自动持续转向，也可以按住 Q / E 转视角。</p>
      </div>
      <div class="modal-actions center">
        <button class="btn btn-primary btn-lg" data-act="close-settings" type="button">关闭</button>
      </div>`;
  }
  function openSettingsModal() {
    if (modalOpen && modalKind !== "pause" && modalKind !== "settings") return;
    const fromPause = modalOpen && modalKind === "pause";
    settingsPrev = { fromPause: fromPause };
    if (mode === "town") paused = true;
    padVelX = 0;
    padVelY = 0;
    Town.clearKeys();
    showModal(settingsModalHtml(), "settings", "settings", () =>
      modalAction("close-settings"),
    );
    exitLock();
    updateLockUi();
  }
  function refreshAfterLang() {
    if (modalOpen && modalKind === "settings")
      showModal(settingsModalHtml(), "settings", "settings", () =>
        modalAction("close-settings"),
      );
    if (modalOpen && modalKind === "board")
      showModal(boardHtml(), "board", "board", () => closeBoardModal());
    updateMusicUi();
    updateTownTogglesUi();
    updateWalletUi();
    updateTitleUI();
    updateLangUi();
    updateLookModeUi();
    if (mode === "shop") {
      updateShopPreview();
      renderShop();
    } else if (mode === "dealer") {
      updateDealerPreview();
      renderDealer();
    } else if (mode === "create") renderCreateOptions();
    if (tour) renderTourFrame();
    updateLockUi();
    applySpotVsLang();
    applyBrandLang();
  }
  // 找不同中间的分隔牌：三个字是独立文本节点，逐字机翻会变成 "Find No Same"，
  // 所以容器标了 data-no-i18n，这里按语言整体写入「找不同 / SPOT」
  function applySpotVsLang() {
    const el = document.querySelector(".spot-vs");
    if (el)
      el.innerHTML =
        currentLang() === "en" ? "S<br>P<br>O<br>T" : "找<br>不<br>同";
  }
  // HUD 品牌标：英文模式下汉字「偷」换成像素面罩 icon（标了 data-no-i18n，内容按语言写）
  function applyBrandLang() {
    const el = document.querySelector(".brand-mark");
    if (!el) return;
    if (currentLang() === "en" && TH.iconImg)
      el.innerHTML = TH.iconImg("mask", "", 22);
    else el.textContent = "偷";
  }
  // 直接调 TH.i18n.setLang（不走 setLangUi）时也要跟着换
  if (window.TH && TH.i18n && TH.i18n.onChange)
    TH.i18n.onChange(function () {
      applySpotVsLang();
      applyBrandLang();
    });
  function setLangUi(next) {
    const nl = next === "en" ? "en" : "zh";
    if (window.TH && TH.i18n) TH.i18n.setLang(nl);
    refreshAfterLang();
    return currentLang();
  }

  // ---------------- 标题页语言开关 + 首次访问语言选择 ----------------
  // 语言记录（localStorage 的 thief_house_lang）只在用户主动切换过语言后才存在；
  // 没有记录就视为首次访问，在标题页弹一次双语选择卡片，选完即写入记录，之后不再弹。
  let langGateDismissed = false;
  function langRecorded() {
    try {
      return !!localStorage.getItem("thief_house_lang");
    } catch (e) {
      return langGateDismissed; // 本地存储不可用时，本次会话内不再弹
    }
  }
  function updateLangUi() {
    const cur = currentLang();
    const box = $("title-lang");
    if (box)
      box.querySelectorAll(".tl-btn").forEach((b) => {
        const on = b.dataset.lang === cur;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
  }
  function openLangGate() {
    updateLangUi(); // 标题页右上角的开关始终要反映当前语言
    const gate = $("lang-gate");
    const title = $("title-screen");
    if (!gate || langRecorded()) {
      if (title) title.inert = false;
      return;
    }
    // 浏览器是英文时给 English 标上“推荐”，但仍由用户自己点选，不自动切换
    const nav = String(
      (navigator.languages && navigator.languages[0]) ||
        navigator.language ||
        "",
    ).toLowerCase();
    const rec = nav.indexOf("en") === 0 ? "en" : "zh";
    let recBtn = null;
    gate.querySelectorAll(".lg-opt").forEach((b) => {
      const on = b.dataset.lang === rec;
      b.classList.toggle("rec", on);
      if (on) recBtn = b;
    });
    gate.classList.remove("hidden");
    if (title) title.inert = true; // 卡片打开期间，键盘也不能绕过它去点标题页按钮
    if (recBtn)
      try {
        recBtn.focus({ preventScroll: true });
      } catch (e) {
        /* 忽略 */
      }
  }
  function closeLangGate() {
    const gate = $("lang-gate");
    if (gate) gate.classList.add("hidden");
    const title = $("title-screen");
    if (title) title.inert = false;
    langGateDismissed = true;
  }
  function chooseLangAtGate(lang) {
    const nl = setLangUi(lang);
    // 选中文时语言没变，i18n 不会写记录；这里补写一条，保证下次打开不再弹卡片
    try {
      localStorage.setItem("thief_house_lang", nl);
    } catch (e) {
      /* 忽略：存储不可用时靠 langGateDismissed 兜底 */
    }
    closeLangGate();
  }

  function openPauseModal(kind) {
    if (
      modalOpen ||
      mode === "title" ||
      mode === "intro" ||
      mode === "create" ||
      mode === "shop"
    )
      return;
    if (mode === "town" && kind !== "town") return;
    if (mode !== "town" && !activeKey) return;
    paused = true;
    padVelX = 0;
    padVelY = 0;
    Town.clearKeys();
    let html;
    if (mode === "town") {
      html = pauseHtml(
        "暂停一下",
        "小镇的时间停住了。先歇一会儿，或者回到标题页。",
        [
          ["resume", "继续探索", "btn-primary btn-lg"],
          ["toggle-music", pauseMusicLabel(), "btn-ghost"],
          ["settings", "设置 / 语言", "btn-ghost"],
          ["tour", "重看新手导览视频", "btn-ghost"],
          ["title", "回到标题页", "btn-ghost"],
        ],
      );
    } else {
      const h = currentHouse || TH.houseByKey[activeKey];
      html = pauseHtml(
        "训练暂停",
        (h ? h.name + " · " + h.skill + "：" : "") +
          "时间已经停住了，随时可以接着练。",
        [
          ["resume", "继续训练", "btn-primary btn-lg"],
          ["toggle-music", pauseMusicLabel(), "btn-ghost"],
          ["settings", "设置 / 语言", "btn-ghost"],
          [
            "restart",
            currentHouse && (activeKey === "spot" || activeKey === "memory")
              ? "重玩本关"
              : "重新开始",
            "btn-ghost",
          ],
          ["exit-training", "退出训练，回到小镇", "btn-danger"],
        ],
      );
    }
    showModal(html, "pause", "pause", () => modalAction("resume"));
    exitLock();
    updateLockUi();
  }

  function openHouseModal(house) {
    if (modalOpen) return;
    paused = true;
    padVelX = 0;
    padVelY = 0;
    Town.clearKeys();
    currentHouse = house;
    showModal(
      houseModalHtml(house, completed.has(house.key)),
      "house",
      "house",
      () => modalAction("skip-house"),
    );
    exitLock();
    Sfx.door();
    updateLockUi();
  }

  // ---------------- 小偷衣橱（商店） ----------------
  function openShop(house) {
    if (mode === "shop") return;
    cleanupTraining();
    closeModal();
    shopHouse = house || TH.shop;
    currentHouse = shopHouse;
    mode = "shop";
    paused = false;
    activeKey = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    shopTab = "all";
    shopTrialId = avatarCfg.outfit;
    $("shop-screen").classList.remove("hidden");
    document.body.dataset.mode = "shop";
    lockKey = "";
    Sfx.door();
    updateShopPreview();
    renderShop();
    updateLookModeUi();
    updateLockUi();
  }

  function updateShopPreview() {
    const o = TH.outfitById[shopTrialId] || TH.outfitById[avatarCfg.outfit];
    if (!o) return;
    shopTrialId = o.id;
    AvatarStage.setAvatar(Object.assign({}, avatarCfg, { outfit: o.id }));
    const equipped = avatarCfg.outfit === o.id,
      own = isOwned(o.id);
    $("shop-trial-name").textContent = o.label;
    $("shop-trial-meta").textContent =
      `${o.set ? "套装" : "单品"} · 时尚值 ${o.fashion}`;
    let state;
    if (equipped) state = "正在穿着";
    else if (own) state = "已拥有 · 试穿中";
    else state = `售价 ${o.price} 金币 · 试穿中，还没买下`;
    $("shop-trial-desc").textContent = `${o.desc} ${state}。`;
  }

  function updateShopBuyBar() {
    const btn = $("btn-shop-buy");
    if (shopTab === "gear") {
      $("shop-sel-name").textContent = "装备升级 · 鱼竿与黑袋";
      const r = RODS[rod],
        b = BAGS[bag];
      $("shop-sel-desc").textContent =
        `当前鱼竿：${r.name}${rod >= 1 ? "（每 " + r.sec + " 秒一条鱼）" : ""}；当前黑袋：${b.name}${bag >= 1 ? "（容量 " + b.cap + " 个）" : ""}。点卡片花金币升级，中间档必须逐级升。`;
      btn.textContent = "点卡片升级装备";
      btn.disabled = true;
      return;
    }
    const o = TH.outfitById[shopTrialId] || TH.outfitById[avatarCfg.outfit];
    if (!o) return;
    const own = isOwned(o.id),
      eq = avatarCfg.outfit === o.id;
    $("shop-sel-name").textContent =
      `${o.label} · ${o.set ? "套装" : "单品"} · 时尚 +${o.fashion}`;
    if (eq) {
      $("shop-sel-desc").textContent = `已拥有并穿着中。${o.desc}`;
      btn.textContent = "已穿上这件";
      btn.disabled = true;
    } else if (own) {
      $("shop-sel-desc").textContent = `已拥有，点右侧按钮马上换上。${o.desc}`;
      btn.textContent = "穿上这件";
      btn.disabled = false;
    } else if (coins >= o.price) {
      $("shop-sel-desc").textContent =
        `花费 ${o.price} 金币买下并穿上，买完还剩 ${coins - o.price} 金币。`;
      btn.textContent = `购买并穿上 · ${o.price} 金币`;
      btn.disabled = false;
    } else {
      $("shop-sel-desc").textContent =
        `金币还差 ${o.price - coins} 个，去闪避训练跑酷赚金币吧！`;
      btn.textContent = `金币不足 · 还差 ${o.price - coins}`;
      btn.disabled = true;
    }
  }

  // 装备升级页签：鱼竿 / 小偷黑袋 各自四档
  function gearCardsHtml() {
    const col = (kind, title, sub, list, cur, icon) => {
      const rows = list
        .map((it) => {
          let state,
            dis = true,
            cls = "gear-row";
          if (it.id === cur) {
            state = "使用中";
            cls += " current owned";
          } else if (it.id < cur) {
            state = "已拥有";
            cls += " owned";
          } else if (it.id === 0) {
            state =
              kind === "rod" ? "车站跑酷通关送渔网" : "通关 03 神射训练屋领取";
          } else if (it.price <= 0) {
            state = kind === "rod" ? "去挑战解锁" : "去通关解锁";
          } else if (it.id !== cur + 1) {
            state = "需先拥有上一档";
          } else if (coins < it.price) {
            state = `金币不足 · 还差 ${it.price - coins}`;
            cls += " locked";
          } else {
            state = `升级 · ${it.price} 金币`;
            dis = false;
          }
          return `<button class="${cls}" type="button" data-gear="${kind}" data-tier="${it.id}" ${dis ? "disabled" : ""}>
          <span class="gr-ico ${kind === "bag" ? "bag" : ""}">${icon}</span>
          <span class="gr-main"><b>${it.name}</b><small>${it.desc}</small></span>
          <span class="gr-state">${state}</span>
        </button>`;
        })
        .join("");
      return `<div class="gear-col"><div class="gear-head"><b>${title}</b><small>${sub}</small></div>${rows}</div>`;
    };
    return `<div class="gear-wrap">${col("rod", "鱼竿", "等级越高，镜湖偷钓每条鱼等待越短", RODS, rod, "竿")}${col("bag", "小偷黑袋", "容量越大，袋子能装更多玉米和白菜", BAGS, bag, "袋")}</div>`;
  }

  function renderShop() {
    $("shop-coins").textContent = String(coins);
    $("shop-fashion").textContent = String(currentFashion());
    TH.$$("#shop-tabs .seg-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.tab === shopTab),
    );
    const grid = $("shop-grid");
    if (shopTab === "gear") {
      grid.innerHTML = gearCardsHtml();
      updateShopBuyBar();
      return;
    }
    const list = TH.avatarOptions.outfits.filter((o) => {
      if (shopTab === "set") return !!o.set;
      if (shopTab === "single") return !o.set;
      if (shopTab === "owned") return isOwned(o.id);
      return true;
    });
    if (!list.length) {
      grid.innerHTML =
        '<div class="shop-empty">还没有这类衣服，去闪避训练赚金币吧！</div>';
    } else {
      grid.innerHTML = list
        .map((o) => {
          const own = isOwned(o.id),
            eq = avatarCfg.outfit === o.id,
            tr = shopTrialId === o.id;
          const cls = [
            "shop-card",
            o.set ? "is-set" : "",
            eq ? "equipped" : "",
            tr ? "trial" : "",
            own ? "" : "locked",
          ]
            .filter(Boolean)
            .join(" ");
          const sw = `background:linear-gradient(135deg,${o.color} 0 52%,${o.accent} 52% 100%);box-shadow:inset 0 -7px 0 ${o.dark || o.pants || o.color},inset 0 3px 0 rgba(255,255,255,.2);`;
          let state;
          if (eq) state = '<span class="sc-price own">已穿上</span>';
          else if (own)
            state = `<span class="sc-price ${tr ? "trial" : "own"}">${tr ? "试穿中" : "已拥有"}</span>`;
          else
            state = `<span class="sc-price ${tr ? "trial" : coins >= o.price ? "" : "locked"}">${TH.iconImg("coin", "sc-coin", 14)}${o.price}${tr ? " · 试穿中" : ""}</span>`;
          return `<button class="${cls}" type="button" data-outfit="${o.id}">
          ${o.set ? '<span class="sc-badge">套装</span>' : ""}
          <span class="sc-swatch" style="${sw}"><img class="sc-thumb" data-thumb="${o.id}" alt="" draggable="false"></span>
          <span class="sc-name">${o.label}</span>
          <span class="sc-fashion">时尚 +${o.fashion}</span>
          ${state}
        </button>`;
        })
        .join("");
    }
    hydrateThumbs(grid);
    updateShopBuyBar();
  }

  function closeShop() {
    Sfx.back();
    const h = shopHouse || TH.shop;
    shopHouse = null;
    enterTownFromHouse(h);
  }

  // ---------------- 极速汽车 4S 店（载具 / 皮肤） ----------------
  function openDealer(house) {
    if (mode === "dealer") return;
    cleanupTraining();
    closeModal();
    dealerHouse = house || TH.dealer;
    currentHouse = dealerHouse;
    mode = "dealer";
    paused = false;
    activeKey = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    dealerTab = "all";
    if (!dealerSel || !TH.vehicleById[dealerSel])
      dealerSel = activeVehicle || "bike1";
    dealerSkinTrial = vehicleSkinFor(dealerSel);
    $("dealer-screen").classList.remove("hidden");
    document.body.dataset.mode = "dealer";
    lockKey = "";
    Sfx.door();
    updateDealerPreview();
    renderDealer();
    updateLookModeUi();
    updateLockUi();
  }
  function updateDealerPreview() {
    const def = TH.vehicleById[dealerSel] || TH.vehicleById.bike1;
    if (!def) return;
    dealerSel = def.id;
    const sk = TH.vehicleSkinById[dealerSkinTrial] || TH.vehicleSkinById.stock;
    dealerSkinTrial = sk.id;
    if (Town.vehicleStage) Town.vehicleStage.setVehicle(def.id, sk.id);
    const own = vehicles.has(def.id),
      skOwn = skinOwned(sk.id);
    const walkSpeed = (Town.layout && Town.layout.walk) || 5.8;
    $("dealer-trial-name").textContent = def.name;
    $("dealer-trial-meta").textContent =
      `${TH.vehicleTypeNames[def.type] || "车辆"} · 速度是走路的 ×${def.mult}（约 ${(walkSpeed * def.mult).toFixed(1)} 米/秒）`;
    const state = !own
      ? `试驾中，还没买下（车价 ${def.price} 金币）`
      : activeVehicle === def.id
        ? "已拥有，当前座驾"
        : "已拥有，停在车库里";
    $("dealer-trial-desc").textContent =
      `${def.desc} 当前涂装：${sk.name}（${skOwn ? "已拥有" : "未购买 · " + sk.price + " 金币"}）。${state}。`;
  }
  function dealerCardState(def) {
    const own = vehicles.has(def.id),
      act = activeVehicle === def.id,
      sel = dealerSel === def.id;
    if (act) return '<span class="sc-price own">当前座驾</span>';
    if (own)
      return `<span class="sc-price ${sel ? "trial" : "own"}">${sel ? "已选定" : "已拥有"}</span>`;
    return `<span class="sc-price ${sel ? "trial" : coins >= def.price ? "" : "locked"}">${sel ? "试驾中 · " : ""}${TH.iconImg("coin", "sc-coin", 14)}${def.price}</span>`;
  }
  function renderDealer() {
    const dc = $("dealer-coins");
    if (dc) dc.textContent = String(coins);
    const curDef = activeVehicle ? TH.vehicleById[activeVehicle] : null;
    const ds = $("dealer-speed");
    if (ds) ds.textContent = curDef ? `×${curDef.mult}` : "步行";
    TH.$$("#dealer-tabs .seg-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.dtab === dealerTab),
    );
    const grid = $("dealer-grid");
    const list = TH.vehicles.filter((v) => {
      if (dealerTab === "garage") return vehicles.has(v.id);
      if (dealerTab === "all") return true;
      return v.type === dealerTab;
    });
    if (!list.length) {
      grid.innerHTML =
        '<div class="shop-empty">车库里还没有车，去「全部」页签挑一台吧！</div>';
    } else {
      grid.innerHTML = list
        .map((v) => {
          const own = vehicles.has(v.id),
            act = activeVehicle === v.id,
            tr = dealerSel === v.id;
          const cls = [
            "shop-card",
            "veh-card",
            v.type === "super" ? "is-super" : "",
            v.type === "bike" ? "is-bike" : "",
            act ? "equipped" : "",
            tr ? "trial" : "",
            own ? "" : "locked",
          ]
            .filter(Boolean)
            .join(" ");
          const sw = `background:linear-gradient(135deg,${v.color} 0 52%,${v.accent} 52% 100%);box-shadow:inset 0 -7px 0 ${v.dark},inset 0 3px 0 rgba(255,255,255,.22);`;
          const badge =
            v.type === "super"
              ? '<span class="sc-badge sport">跑车</span>'
              : v.type === "bike"
                ? '<span class="sc-badge bike">单车</span>'
                : "";
          return `<button class="${cls}" type="button" data-vehicle="${v.id}">
          ${badge}
          <span class="sc-swatch" style="${sw}"><span class="veh-glyph">${TH.iconImg(v.type === "bike" ? "bike" : "car", null, 46)}</span></span>
          <span class="sc-name">${v.name}</span>
          <span class="sc-fashion">走路速度 ×${v.mult} · ${TH.vehicleTypeNames[v.type]}</span>
          ${dealerCardState(v)}
        </button>`;
        })
        .join("");
    }
    const def = TH.vehicleById[dealerSel] || TH.vehicleById.bike1;
    const skinsEl = $("dealer-skins");
    if (skinsEl && def) {
      skinsEl.innerHTML = TH.vehicleSkins
        .map((sk) => {
          const own = skinOwned(sk.id),
            sel = dealerSkinTrial === sk.id;
          const b = sk.body || def.color,
            a = sk.accent || def.accent;
          const using =
            vehicles.has(dealerSel) && vehicleSkinFor(dealerSel) === sk.id;
          const cls = [
            "skin-chip",
            sel ? "trial" : "",
            own ? "owned" : "locked",
            using ? "equipped" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const priceTxt =
            sk.price <= 0 ? "原厂免费" : own ? "已拥有" : sk.price + " 金币";
          return `<button class="${cls}" type="button" data-skin="${sk.id}" title="${sk.desc}">
          <span class="sk-dot" style="background:linear-gradient(135deg,${b} 0 55%,${a} 55% 100%)"></span>
          <span class="sk-name">${sk.name}</span>
          <span class="sk-price">${priceTxt}</span>
        </button>`;
        })
        .join("");
      const note = $("dealer-skin-note");
      if (note)
        note.textContent = `正在预览「${def.name}」搭配「${(TH.vehicleSkinById[dealerSkinTrial] || TH.vehicleSkinById.stock).name}」· 皮肤单独收费，买下后所有车都能换`;
    }
    updateDealerBuyBar();
  }
  function updateDealerBuyBar() {
    const def = TH.vehicleById[dealerSel];
    if (!def) return;
    const btn = $("btn-dealer-buy");
    const sk = TH.vehicleSkinById[dealerSkinTrial] || TH.vehicleSkinById.stock;
    const own = vehicles.has(def.id),
      skOwn = skinOwned(sk.id);
    const skinCost = skOwn ? 0 : sk.price;
    const rideBtn = $("btn-dealer-ride");
    $("dealer-sel-name").textContent =
      `${def.name} · ${sk.name} · 走路速度 ×${def.mult}`;
    if (!own) {
      const total = def.price + skinCost;
      if (coins >= total) {
        $("dealer-sel-desc").textContent =
          `花 ${def.price} 金币买下${skinCost > 0 ? ` + ${skinCost} 金币皮肤「${sk.name}」` : ""}，合计 ${total} 金币，买完还剩 ${coins - total} 金币，并直接设为当前座驾。`;
        btn.textContent = `购买并设座驾 · ${total} 金币`;
        btn.disabled = false;
      } else {
        $("dealer-sel-desc").textContent =
          `合计 ${total} 金币，还差 ${total - coins} 金币。去训练屋、娱乐场或小商摊多赚点吧！`;
        btn.textContent = `金币不足 · 还差 ${total - coins}`;
        btn.disabled = true;
      }
    } else if (!skOwn) {
      if (coins >= sk.price) {
        $("dealer-sel-desc").textContent =
          `车已经在车库里了，花 ${sk.price} 金币买下皮肤「${sk.name}」并换上，买完还剩 ${coins - sk.price} 金币。`;
        btn.textContent = `购买皮肤并换上 · ${sk.price} 金币`;
        btn.disabled = false;
      } else {
        $("dealer-sel-desc").textContent =
          `皮肤「${sk.name}」需要 ${sk.price} 金币，还差 ${sk.price - coins} 金币。`;
        btn.textContent = `金币不足 · 还差 ${sk.price - coins}`;
        btn.disabled = true;
      }
    } else if (activeVehicle === def.id && vehicleSkinFor(def.id) === sk.id) {
      $("dealer-sel-desc").textContent =
        "这就是你现在出街的座驾。回到小镇按 R 或点右上角「座驾」按钮就能上车，再按一次 R 下车。";
      btn.textContent = "已装备 · 当前座驾";
      btn.disabled = true;
    } else {
      const sameCar = activeVehicle === def.id;
      $("dealer-sel-desc").textContent = sameCar
        ? `已拥有这辆车，把涂装换成「${sk.name}」。`
        : `已拥有这辆车，把它设为当前座驾${vehicleSkinFor(def.id) !== sk.id ? `并换上「${sk.name}」` : ""}。`;
      btn.textContent = sameCar ? "换上这个涂装" : "设为座驾";
      btn.disabled = false;
    }
    if (rideBtn) {
      rideBtn.disabled = !activeVehicle;
      rideBtn.textContent = activeVehicle
        ? "开上当前座驾回小镇"
        : "先买一辆车吧";
    }
  }
  function buyVehicle(id, skinId) {
    const def = TH.vehicleById[id];
    if (!def) return { ok: false, reason: "missing" };
    if (vehicles.has(id)) return { ok: false, reason: "owned", def: def };
    const sk = TH.vehicleSkinById[skinId] || TH.vehicleSkinById.stock;
    const skinCost = skinOwned(sk.id) ? 0 : sk.price;
    const total = def.price + skinCost;
    if (coins < total)
      return {
        ok: false,
        reason: "poor",
        def: def,
        skin: sk,
        total: total,
        need: total - coins,
        skinCost: skinCost,
      };
    addCoins(-total);
    vehicles.add(id);
    if (skinCost > 0) carSkins.add(sk.id);
    vehicleSkins[id] = sk.id;
    activeVehicle = id;
    syncVehicle();
    saveGame();
    queueSync();
    return {
      ok: true,
      def: def,
      skin: sk,
      skinCost: skinCost,
      total: total,
      coins: coins,
    };
  }
  function buyVehicleSkin(skId) {
    const sk = TH.vehicleSkinById[skId];
    if (!sk) return { ok: false, reason: "missing" };
    if (skinOwned(skId)) return { ok: false, reason: "owned", skin: sk };
    if (coins < sk.price)
      return { ok: false, reason: "poor", skin: sk, need: sk.price - coins };
    addCoins(-sk.price);
    carSkins.add(skId);
    saveGame();
    queueSync();
    return { ok: true, skin: sk, coins: coins };
  }
  function applyVehicle(id, skId) {
    if (!vehicles.has(id) || !skinOwned(skId)) return false;
    const skinChanged = vehicleSkins[id] !== skId;
    vehicleSkins[id] = skId;
    if (activeVehicle !== id) {
      if (Town.mounted && Town.dismount) Town.dismount();
      activeVehicle = id;
    }
    syncVehicle();
    saveGame();
    updateTownTogglesUi();
    return true;
  }
  function setActiveVehicle(id) {
    if (id && !vehicles.has(id)) return false;
    id = id || "";
    if (activeVehicle === id) {
      syncVehicle();
      return true;
    }
    if (Town.mounted && Town.dismount) Town.dismount();
    activeVehicle = id;
    syncVehicle();
    saveGame();
    updateTownTogglesUi();
    return true;
  }
  function dealerBuyAction() {
    const def = TH.vehicleById[dealerSel];
    if (!def) return { ok: false, reason: "missing" };
    const sk = TH.vehicleSkinById[dealerSkinTrial] || TH.vehicleSkinById.stock;
    const own = vehicles.has(def.id),
      skOwn = skinOwned(sk.id);
    let res;
    if (!own) res = buyVehicle(def.id, sk.id);
    else if (!skOwn) {
      const b = buyVehicleSkin(sk.id);
      res = b.ok ? { ok: true, skin: b.skin, coins: coins } : b;
      if (res.ok) applyVehicle(def.id, sk.id);
    } else {
      res = applyVehicle(def.id, sk.id)
        ? { ok: true, equipped: true, coins: coins }
        : { ok: false, reason: "missing" };
    }
    if (res.ok) {
      Sfx.buy();
      if (!own)
        showToast(
          `买到「${def.name}」${res.skinCost > 0 ? ` + 皮肤「${res.skin.name}」` : ""}！已设为座驾（走路速度 ×${def.mult}），回小镇按 R 上车`,
          2800,
        );
      else if (!skOwn) showToast(`买下皮肤「${sk.name}」并换上了！`, 2000);
      else
        showToast(
          activeVehicle === def.id
            ? `已换上「${sk.name}」· 回到小镇按 R 上车`
            : `「${def.name}」设为当前座驾，回小镇按 R 上车`,
          2200,
        );
    } else if (res.reason === "poor") {
      Sfx.wrong();
      showToast(`金币不足，还差 ${res.need} 金币`, 1900);
    } else if (res.reason === "owned") {
      Sfx.wrong();
      showToast("已经拥有啦", 1500);
    }
    updateDealerPreview();
    renderDealer();
    updateWalletUi();
    updateTitleUI();
    return res;
  }
  function closeDealer(mount) {
    Sfx.back();
    const h = dealerHouse || TH.dealer;
    dealerHouse = null;
    enterTownFromHouse(h);
    if (mount) toggleVehicleAction();
  }
  function toggleVehicleAction() {
    if (mode !== "town" || modalOpen || paused || Town.ride)
      return { ok: false, reason: "busy" };
    if (Town.mounted) {
      const r = Town.toggleVehicle();
      if (r.ok) {
        Sfx.flip();
        showToast("已下车，可以步行或按住 Shift 跑步", 1600);
        updateTownTogglesUi();
      }
      return r;
    }
    const ids = ownedVehicleIds();
    if (!ids.length) {
      Sfx.wrong();
      showToast(
        "还没有座驾：去 08 极速汽车 4S 店挑一辆，单车 300 金币起",
        2400,
      );
      updateTownTogglesUi();
      return { ok: false, reason: "none" };
    }
    if (!activeVehicle || !vehicles.has(activeVehicle)) {
      activeVehicle = ids[0];
      syncVehicle();
      saveGame();
    }
    const r = Town.toggleVehicle();
    if (r.ok && r.mounted) {
      const def = TH.vehicleById[r.id];
      Sfx.whistle();
      showToast(
        `开上「${def ? def.name : "座驾"}」出发！走路速度 ×${r.mult}，按 R 下车`,
        2200,
      );
    } else if (!r.ok) {
      Sfx.wrong();
      showToast(
        r.reason === "none"
          ? "还没有座驾：去 08 极速汽车 4S 店挑一辆"
          : "现在不方便上车：先起身或离开游乐设施",
        2000,
      );
    }
    updateTownTogglesUi();
    return r;
  }

  // ---------------- 好运娱乐场 ----------------
  // 解锁条件：五栋训练屋全部通关 + 天色为黄昏或夜晚
  function casinoLockInfo() {
    const total = TH.houses.length;
    const done = TH.houses.filter((h) => completed.has(h.key)).length;
    if (done < total) {
      return {
        ok: false,
        reason: "houses",
        done: done,
        total: total,
        text: `好运娱乐场要等五栋训练屋全部通关后才开放（当前 ${done}/${total} 栋）`,
      };
    }
    if (skyMode === "day") {
      return {
        ok: false,
        reason: "sky",
        done: done,
        total: total,
        text: "好运娱乐场白天不开放，按「天色」切到黄昏或夜晚再来",
      };
    }
    return { ok: true, reason: "", done: done, total: total, text: "" };
  }
  function openCasino(house) {
    if (mode === "casino") return;
    const lk = casinoLockInfo();
    if (!lk.ok) {
      Sfx.wrong();
      showToast(lk.text, 2800);
      return;
    }
    cleanupTraining();
    closeModal();
    currentHouse = house || TH.casino;
    mode = "casino";
    paused = false;
    activeKey = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    document.body.dataset.mode = "casino";
    if (Town.ride) Town.endRide();
    Town.clearKeys();
    exitLock();
    lockKey = "";
    $("casino-screen").classList.remove("hidden");
    Sfx.door();
    if (window.TH && TH.Casino) {
      TH.Casino.open({
        addCoins: (n) => addCoins(n),
        getCoins: () => coins,
        toast: (t, ms) => showToast(t, ms),
        onExit: () => closeCasino(),
        playerName: playerName,
      });
    }
    updateLockUi();
  }
  function closeCasino() {
    if (mode !== "casino") return;
    if (window.TH && TH.Casino) TH.Casino.close();
    Sfx.back();
    const h = currentHouse || TH.casino;
    currentHouse = null;
    enterTownFromHouse(h);
  }

  // ---------------- 小镇交互点：热气球 / 摩天轮 / 过山车 ----------------
  function demoRiders() {
    return [
      {
        id: "demo-nightcat",
        name: "示范学员·夜行猫",
        avatar: {
          gender: "girl",
          hair: "twin",
          hairColor: "orange",
          outfit: "sailor",
        },
        coins: 680,
      },
      {
        id: "demo-mint",
        name: "示范学员·薄荷糖",
        avatar: {
          gender: "boy",
          hair: "spiky",
          hairColor: "blue",
          outfit: "hoodie",
        },
        coins: 520,
      },
      {
        id: "demo-crane",
        name: "示范学员·纸鹤",
        avatar: {
          gender: "girl",
          hair: "pony",
          hairColor: "pink",
          outfit: "star",
        },
        coins: 390,
      },
      {
        id: "demo-mochi",
        name: "示范学员·糯米",
        avatar: {
          gender: "boy",
          hair: "curly",
          hairColor: "brown",
          outfit: "overalls",
        },
        coins: 265,
      },
      {
        id: "demo-oclock",
        name: "示范学员·小闹钟",
        avatar: {
          gender: "boy",
          hair: "cap",
          hairColor: "ink",
          outfit: "varsity",
        },
        coins: 150,
      },
    ];
  }
  function balloonCandidates() {
    const st = boardStateSafe();
    const seen = {},
      out = [];
    const add = (r) => {
      if (!r || !r.name) return;
      const id = r.playerId || r.id || r.name;
      if (id === playerId || seen[id]) return;
      seen[id] = 1;
      out.push({
        id: id,
        name: String(r.name).slice(0, 12),
        avatar: r.avatar || {},
        demo: !!r.demo,
        coins: Math.floor(r.coins || 0),
      });
    };
    (st.online && st.top && st.top.length
      ? st.top
      : demoRiders().map((d) => ({
          playerId: d.id,
          name: d.name,
          avatar: d.avatar,
          demo: true,
          coins: d.coins,
        }))
    ).forEach(add);
    demoRiders().forEach((d) => {
      if (out.length < 5)
        add({
          playerId: d.id,
          name: d.name,
          avatar: d.avatar,
          demo: true,
          coins: d.coins,
        });
    });
    return out.slice(0, 8);
  }
  function balloonModalHtml() {
    const rows = balloonChoices
      .map((c) => {
        const o = TH.outfitById[c.avatar && c.avatar.outfit];
        const ch = String(c.name || "?").slice(0, 1);
        return `<button class="balloon-pick" type="button" data-act="ride-balloon" data-who="${esc(c.id)}">
        <span class="bp-ava" style="background:${o ? o.color : "#6c4fd1"}">${esc(ch)}</span>
        <span class="bp-info"><b>${esc(c.name)}</b><small>${c.demo ? "示范学员" : "在线学员"}${c.coins ? " · " + c.coins + " 金币" : ""}</small></span>
        <span class="bp-go">一起坐</span>
      </button>`;
      })
      .join("");
    return `<div class="modal-head" style="--hc:#ff7a59;--hd:#b3472c">
        <div class="modal-badge">气</div>
        <div>
          <div class="modal-kicker">彩色热气球 · 空中环游小镇</div>
          <h2>乘坐热气球</h2>
          <div class="modal-skill">二十多秒环镇一圈，中途随时可按 F 或 ESC 下来</div>
        </div>
      </div>
      <p class="modal-desc">热气球会从停靠台升空，带你飞过广场、摩天轮和镜湖上空，再稳稳落回原地；想下来的时候按 F、ESC 或底部按钮就行。想热闹一点，就挑一位学员一起坐吧！</p>
      <div class="balloon-solo">
        <button class="btn btn-primary btn-lg" data-act="ride-balloon" data-who="" type="button">独自乘坐</button>
      </div>
      <div class="rule-title balloon-title">${TH.iconImg("crown", null, 18)} 邀请一位学员同行（实时排行榜学员 / 示范学员）</div>
      <div class="balloon-list">${rows}</div>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-act="close-ride-modal" type="button">下次再坐</button>
      </div>`;
  }
  function handleSpot(spot) {
    if (!spot || Town.ride) return;
    if (spot.id === "lake-gate") {
      const open = Town.toggleLakeGate();
      if (open) Sfx.door();
      else Sfx.back();
      showToast(
        open
          ? "栅栏门打开了：镜湖禁区不归小偷之家管，进去小心巡警"
          : "栅栏门关上了",
        2000,
      );
      return;
    }
    if (spot.id === "bench") {
      const sit = Town.sit;
      if (sit) {
        Town.standUp();
        Sfx.flip();
        showToast("起身离开长椅", 1400);
        return;
      }
      if (Town.sitAt(spot)) {
        Sfx.click();
        showToast("坐下歇一会儿，按 F 或方向键起身", 1700);
      }
      return;
    }
    if (spot.id === "fishing") {
      const sit = Town.sit;
      if (sit && sit.kind === "fish") {
        Town.standUp();
        Sfx.flip();
        showToast("起身（不钓了）", 1400);
        return;
      }
      if (
        Town.season === "winter" ||
        (Town.lakeState && Town.lakeState().frozen)
      ) {
        Sfx.wrong();
        showToast("湖面结冰了，冬天不能钓鱼，等春天来了再来吧", 2400);
        return;
      }
      if (rod < 1) {
        Sfx.wrong();
        showToast(
          "还没鱼竿：先在车站跑酷通关拿渔网，再在反应训练屋 25 秒内敲中 20 只地鼠拿普通鱼竿",
          3400,
        );
        return;
      }
      if (Town.sitAt(spot)) {
        Sfx.click();
        showToast(
          `${RODS[rod].name} · 每 ${RODS[rod].sec} 秒一条鱼，留意巡警！`,
          2200,
        );
      }
      return;
    }
    if (spot.id === "fountain") {
      const r = Town.fountainNext();
      if (!r.ok) return;
      Sfx.jump();
      if (r.tier < 0) showToast("跳回地面了", 1300);
      else if (r.tier === 0)
        showToast("跳上了喷泉池沿，再按 F 往更高一层跳", 1700);
      else if (r.tier >= 3) showToast("到喷泉顶啦！再按 F 跳回地面", 1700);
      else showToast(`往喷泉更高一层跳（第 ${r.tier + 1} 层）`, 1400);
      return;
    }
    if (spot.id === "field") {
      if (bag < 1) {
        Sfx.wrong();
        showToast(
          "还没有袋子：先通关 03 神射训练屋领取免费的基础小偷黑袋",
          3000,
        );
        return;
      }
      const cap = BAGS[bag].cap,
        carry = (cropStock.corn || 0) + (cropStock.cabbage || 0);
      const r = Town.tryPickCrop(carry, cap);
      if (r.ok) {
        Sfx.flip();
        showToast(`瞄准${cropById(r.kind).name}：弯腰拔菜…`, 900);
      } else if (r.reason === "full") {
        Sfx.wrong();
        showToast(`袋子满了（${cap} 个），先去小商摊卖掉再回来偷`, 2200);
      } else if (r.reason === "empty") {
        Sfx.wrong();
        showToast("附近没有成熟的作物，等一会儿再来", 1900);
      } else if (r.reason === "mounted") {
        Sfx.wrong();
        showToast("先把座驾停好，按 R 下车再下地偷菜", 2200);
      }
      return;
    }
    if (spot.id === "market") {
      openMarket();
      return;
    }
    if (spot.id === "balloon") {
      paused = true;
      Town.clearKeys();
      padVelX = 0;
      padVelY = 0;
      balloonChoices = balloonCandidates();
      showModal(balloonModalHtml(), "balloon", "spot", () =>
        modalAction("close-ride-modal"),
      );
      exitLock();
      updateLockUi();
      return;
    }
    if (
      spot.id === "ferris" ||
      spot.id === "coaster" ||
      spot.id === "carousel"
    ) {
      const ok = Town.startRide(spot.id, {});
      if (ok) {
        Sfx.whistle();
        showToast(
          spot.id === "ferris"
            ? "摩天轮缓缓转起来了，坐稳扶好！随时可下来"
            : spot.id === "carousel"
              ? "旋转木马转起来啦，挑匹木马坐稳扶好！随时可下来"
              : "过山车发车啦，坐稳扶好，抓紧扶手！随时可下来",
          2000,
        );
      }
    }
  }
  // 小商摊：金币达到 150 门槛才允许交易
  function marketModalHtml() {
    const sum = stockSummary();
    const need = Math.max(0, MARKET_MIN - coins);
    const okGate = coins >= MARKET_MIN;
    const chip = (name, n, price, color, crop) =>
      `<span class="mk-chip${crop ? " crop" : ""}" style="--sc:${color}">${name} ×${n}<small>单价 ${price}</small></span>`;
    const fishChips = FISH.filter((f) => (fishStock[f.id] || 0) > 0)
      .map((f) => chip(f.name, fishStock[f.id], f.price, f.color, false))
      .join("");
    const cropChips = CROPS.filter((c) => (cropStock[c.id] || 0) > 0)
      .map((c) => chip(c.name, cropStock[c.id], c.price, c.color, true))
      .join("");
    const dis = (n) => (!okGate || n <= 0 ? "disabled" : "");
    return `<div class="modal-head" style="--hc:#ffb03d;--hd:#a8650c">
        <div class="modal-badge">摊</div>
        <div>
          <div class="modal-kicker">广场小商摊 · 收购鱼和作物</div>
          <h2>在小商摊卖货</h2>
          <div class="modal-skill">收购 NPC 络绎不绝 · 交易门槛 ${MARKET_MIN} 金币</div>
        </div>
      </div>
      <div class="mk-gate ${okGate ? "ok" : "no"}">${TH.iconImg(okGate ? "check" : "coin", null, 18)} ${
        okGate
          ? `当前金币 <b>${coins}</b> 已达标，可以交易`
          : `金币不足 ${MARKET_MIN}，还差 <b>${need}</b> 枚，暂时不能交易；先去训练屋攒够门槛再来`
      }</div>
      <div class="mk-sec">
        <div class="mk-title">鱼篓 · ${sum.fishN} 条 · 估价 ${sum.fishV} 金币</div>
        <div class="mk-list">${fishChips || '<span class="mk-empty">鱼篓空着，去镜湖禁区偷偷钓几条再来</span>'}</div>
      </div>
      <div class="mk-sec">
        <div class="mk-title">作物 · ${sum.cropN} 个 · 估价 ${sum.cropV} 金币</div>
        <div class="mk-list">${cropChips || '<span class="mk-empty">还没有作物，去私人田地偷点玉米和白菜</span>'}</div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-act="close-market" type="button">先不卖了</button>
        <button class="btn btn-ghost" data-act="market-sell" data-kind="fish" type="button" ${dis(sum.fishN)}>卖鱼 · +${sum.fishV}</button>
        <button class="btn btn-ghost" data-act="market-sell" data-kind="crops" type="button" ${dis(sum.cropN)}>卖作物 · +${sum.cropV}</button>
        <button class="btn btn-primary btn-lg" data-act="market-sell" data-kind="all" type="button" ${dis(sum.totalN)}>全部卖出 · +${sum.totalV}</button>
      </div>`;
  }
  function openMarket() {
    if (modalOpen) return;
    paused = true;
    Town.clearKeys();
    padVelX = 0;
    padVelY = 0;
    Sfx.door();
    showModal(marketModalHtml(), "market", "market", () =>
      modalAction("close-market"),
    );
    exitLock();
    updateLockUi();
  }
  function startBalloonRide(who) {
    const c = who ? balloonChoices.find((x) => x.id === who) : null;
    closeModal();
    paused = false;
    Town.clearKeys();
    const ok = Town.startRide("balloon", {
      companion: c ? { id: c.id, name: c.name, avatar: c.avatar } : null,
    });
    updateLockUi();
    if (ok) {
      Sfx.whistle();
      showToast(
        c
          ? `热气球升空！和「${c.name}」一起环游小镇`
          : "热气球升空！独自环游小镇",
        2200,
      );
    }
  }

  // ---------------- 视角切换（第一 / 第三视角） ----------------
  function updateTownTogglesUi() {
    const sb = $("town-sky-btn"),
      pb = $("town-pet-btn"),
      vb = $("town-view-btn"),
      cvb = $("town-vehicle-btn"),
      rb = $("town-run-btn");
    if (sb) {
      const t = "天色：" + (SKY_LABELS[skyMode] || "白天");
      if (sb.textContent !== t) sb.textContent = t;
    }
    if (pb) {
      const t = "小猫：" + (petOn ? "跟随" : "休息");
      if (pb.textContent !== t) pb.textContent = t;
      pb.classList.toggle("on", petOn);
    }
    if (vb) {
      const t = viewMode === "tp" ? "视角：第三" : "视角：第一";
      if (vb.textContent !== t) vb.textContent = t;
      vb.classList.toggle("on", viewMode === "tp");
    }
    if (cvb) {
      const def = activeVehicle ? TH.vehicleById[activeVehicle] : null;
      const t = Town.mounted
        ? `座驾：${def ? def.name : "乘车"} · R 下车`
        : def
          ? `座驾：${def.name} · R 上车`
          : "座驾：步行 · R 上车";
      if (cvb.textContent !== t) cvb.textContent = t;
      cvb.classList.toggle("on", !!Town.mounted);
    }
    if (rb) {
      const t = "跑步：" + (Town.running ? "开" : "关");
      if (rb.textContent !== t) rb.textContent = t;
      rb.classList.toggle("on", !!Town.running);
    }
    // 准星只在第一视角显示：第三视角下它正好压在角色背上，没有意义
    const ch = $("town-crosshair");
    if (ch) ch.classList.toggle("hidden", viewMode === "tp");
  }
  function setViewMode(m) {
    viewMode = m === "tp" ? "tp" : "fp";
    saveGame();
    if (Town.setViewMode) Town.setViewMode(viewMode);
    updateTownTogglesUi();
    return viewMode;
  }
  function toggleViewMode() {
    const next = setViewMode(viewMode === "tp" ? "fp" : "tp");
    Sfx.flip();
    if (!Town.ride)
      showToast(
        next === "tp"
          ? "已切换第三视角：可以看到自己和小猫「阿偷」"
          : "已切换第一视角",
        1800,
      );
    return next;
  }

  // ---------------- 实时排行榜（资产榜 / 时尚榜） ----------------
  function boardStateSafe() {
    const st =
      window.TH && TH.Leaderboard && TH.Leaderboard.state
        ? TH.Leaderboard.state()
        : null;
    return (
      st || {
        online: false,
        connected: false,
        top: [],
        fashionTop: [],
        totalPlayers: 0,
        you: null,
        myId: playerId,
      }
    );
  }
  function boardRowsData() {
    const st = boardStateSafe();
    const tab = normBoardTab(boardTab);
    let list =
      tab === "fashion"
        ? st.fashionTop && st.fashionTop.length
          ? st.fashionTop
          : (st.top || [])
              .slice()
              .sort((a, b) => (b.fashion || 0) - (a.fashion || 0))
              .map((r, i) => Object.assign({}, r, { rank: i + 1 }))
        : st.top || [];
    if (st.online && list.length) {
      const total = st.totalPlayers || list.length;
      let you = st.you ? Object.assign({}, st.you) : null;
      const mine = list.find((r) => r.playerId === playerId);
      if (you && mine) {
        if (tab === "fashion") {
          you.fashionRank = mine.rank;
          you.fashion = mine.fashion;
          you.fashionTotal = total;
        } else {
          you.rank = mine.rank;
          you.coins = mine.coins;
          you.asset = mine.asset;
          you.carVal = mine.carVal;
          you.gearVal = mine.gearVal;
          you.total = total;
        }
      }
      return {
        rows: list,
        total: total,
        online: true,
        connected: !!st.connected,
        you: you,
        tab: tab,
      };
    }
    const me = profileForBoard();
    const row = {
      rank: 1,
      playerId: playerId,
      name: me.name,
      coins: me.coins,
      asset: me.asset,
      vehicles: me.vehicles,
      gear: me.gear,
      carVal: me.carVal,
      gearVal: me.gearVal,
      fashion: me.fashion,
      completed: me.completed,
      avatar: me.avatar,
      updatedAt: Date.now(),
    };
    return {
      rows: [row],
      total: 1,
      online: false,
      connected: false,
      tab: tab,
      you: {
        playerId: playerId,
        rank: 1,
        name: me.name,
        coins: me.coins,
        asset: me.asset,
        carVal: me.carVal,
        gearVal: me.gearVal,
        fashion: me.fashion,
        total: 1,
        fashionRank: 1,
        fashionTotal: 1,
      },
    };
  }
  function assetListText(arr) {
    const en = !!(TH.i18n && TH.i18n.isEn && TH.i18n.isEn());
    if (!Array.isArray(arr) || !arr.length) return en ? "None" : "无";
    return arr
      .map((x) => esc(x.name) + " +" + Math.floor(x.price || 0))
      .join(en ? ", " : "、");
  }
  function boardAvColor(av) {
    const o = TH.outfitById[av && av.outfit];
    return o ? o.color : "#6c4fd1";
  }
  function boardRowsHtml(d) {
    if (!d.rows.length)
      return d.tab === "fashion"
        ? '<div class="board-empty">时尚榜还空着，快去衣橱换身行头！</div>'
        : '<div class="board-empty">资产榜还空着，快去训练赚第一桶金！</div>';
    const fashionTab = d.tab === "fashion";
    return d.rows
      .map((r) => {
        const isMe = r.playerId === playerId;
        const cls = [
          "board-row",
          r.rank === 1
            ? "top1"
            : r.rank === 2
              ? "top2"
              : r.rank === 3
                ? "top3"
                : "",
          isMe ? "me" : "",
          r.demo ? "demo" : "",
          fashionTab ? "by-fashion" : "asset-row",
        ]
          .filter(Boolean)
          .join(" ");
        const ch = String(r.name || "?").slice(0, 1);
        const coinsCell = `<span class="br-coins">${TH.iconImg("coin", null, 14)}${Math.floor(r.coins || 0)}</span>`;
        const fashionCell = `<span class="br-fashion">${Math.floor(r.fashion || 0)}</span>`;
        const assetCell = `<span class="br-asset">${TH.iconImg("coin", null, 15)}${Math.floor(r.asset != null ? r.asset : r.coins || 0)}</span>`;
        const head = `<span class="br-rank">${r.rank}</span><span class="br-name"><span class="br-ava" style="background:${boardAvColor(r.avatar)}">${esc(ch)}</span><b>${esc(r.name)}</b>${isMe ? '<span class="br-tag">我</span>' : ""}${r.demo ? '<span class="br-tag ghost">示范</span>' : ""}</span>`;
        const done = `<span class="br-done">${Math.floor(r.completed || 0)}/5</span>`;
        if (fashionTab)
          return `<div class="${cls}">${head}${fashionCell}${coinsCell}${done}</div>`;
        const detail = `<div class="br-detail"><span><b>金币</b> ${Math.floor(r.coins || 0)}</span><span><b>车辆</b> ${assetListText(r.vehicles)}</span><span><b>装备</b> ${assetListText(r.gear)}</span></div>`;
        return `<div class="${cls}">${head}${assetCell}${coinsCell}${done}${detail}</div>`;
      })
      .join("");
  }
  function boardLiveText(d) {
    if (!d.online) return "离线模式";
    return d.connected ? "实时同步中" : "已连接";
  }
  function boardLiveHtml(d) {
    return `<span class="board-live${d.online ? "" : " off"}" id="board-live"><span class="dot-live"></span>${boardLiveText(d)}</span>`;
  }
  function boardMyRankHtml(d) {
    if (!d.online || !d.you) return "";
    if (d.tab === "fashion") {
      if (!d.you.fashionRank) return "";
      return `<span class="board-myrank" id="board-myrank">我的时尚排名 <b>#${d.you.fashionRank}</b> / ${d.you.fashionTotal || d.total} 位 · 时尚值 ${Math.floor(d.you.fashion || 0)}</span>`;
    }
    if (!d.you.rank) return "";
    const asset = Math.floor(
      d.you.asset != null ? d.you.asset : d.you.coins || 0,
    );
    const carV = Math.floor(d.you.carVal || 0),
      gearV = Math.floor(d.you.gearVal || 0);
    return `<span class="board-myrank" id="board-myrank">我的排名 <b>#${d.you.rank}</b> / ${d.total} 位 · 总资产 ${asset}（金币 ${Math.floor(d.you.coins || 0)} + 车 ${carV} + 装备 ${gearV}）</span>`;
  }
  function boardFootHtml(d) {
    if (d.online) {
      const st = worldStateSafe();
      const who = st.online
        ? ` · <span>此刻</span> <b>${st.online}</b> <span>位学员在小镇里，点右上角「在线」就能看到是谁</span>`
        : "";
      const main =
        d.tab === "fashion"
          ? `共 ${d.total} 位学员参与排名 · 按时尚值从高到低实时排名 · 换上新衣服、商城买新装都会立刻同步给所有在线玩家`
          : `共 ${d.total} 位学员参与排名 · 按总资产从高到低实时排名（资产 = 金币 + 车辆折价 + 装备折价）· 金币、买车、升级装备都会立刻同步给所有在线玩家`;
      return `<span>${main}</span>${who}`;
    }
    return `暂时连不上实时服务器，现在只显示本机存档。在项目文件夹打开终端运行 <code>node server.js</code>，再访问 <code>http://localhost:8788</code>，所有同学就能一起实时冲榜。`;
  }
  function boardHtml() {
    const d = boardRowsData();
    const fashionTab = d.tab === "fashion";
    return `<div class="board-head">
        <div class="board-title"><span class="board-icon">${TH.iconImg(fashionTab ? "shirt" : "crown", null, 26)}</span><div><h2>${fashionTab ? "时尚排行榜" : "资产排行榜"}</h2><small>${fashionTab ? "THIEF'S HOUSE · FASHION RANKING" : "THIEF'S HOUSE · ASSET RANKING"}</small></div></div>
        ${boardLiveHtml(d)}
      </div>
      <div class="board-tabs seg" id="board-tabs">
        <button class="seg-btn${fashionTab ? "" : " active"}" data-act="board-tab" data-tab="asset" type="button">资产榜</button>
        <button class="seg-btn${fashionTab ? " active" : ""}" data-act="board-tab" data-tab="fashion" type="button">时尚榜</button>
      </div>
      <p class="board-note"><span>${fashionTab ? "按时尚值排名：穿上越贵越拉风的衣服和套装，时尚值就越高。" : "按总资产排名：资产 = 金币 + 车辆折价 + 装备折价，资产一样多就比训练徽章数。"}</span> <span>当前学员：</span><b>${esc(playerName || "未登记学员")}</b> ${boardMyRankHtml(d)}</p>
      <div class="board-cols${fashionTab ? " by-fashion" : " asset-cols"}"><span>排名</span><span>学员</span>${fashionTab ? "<span>时尚</span><span>金币</span>" : "<span>资产</span><span>金币</span>"}<span>徽章</span></div>
      <div class="board-list" id="board-list">${boardRowsHtml(d)}</div>
      <p class="board-foot" id="board-foot">${boardFootHtml(d)}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-act="refresh-board" type="button">刷新榜单</button>
        <button class="btn btn-primary btn-lg" data-act="close-board" type="button">知道了</button>
      </div>`;
  }
  function updateBoardLive() {
    const list = $("board-list");
    if (!modalOpen || modalKind !== "board" || !list) return;
    const d = boardRowsData();
    const keepScroll = list.scrollTop;
    list.innerHTML = boardRowsHtml(d);
    list.scrollTop = keepScroll;
    const live = $("board-live");
    if (live) live.outerHTML = boardLiveHtml(d);
    const foot = $("board-foot");
    if (foot) foot.innerHTML = boardFootHtml(d);
    const rank = $("board-myrank");
    if (rank)
      rank.outerHTML =
        boardMyRankHtml(d) ||
        '<span id="board-myrank" class="board-myrank hidden"></span>';
    const note = $("modal .board-note b");
    if (note) note.textContent = playerName || "未登记学员";
  }
  function closeBoardModal() {
    closeModal();
    paused = false;
    updateLockUi();
  }
  function openLeaderboard() {
    if (modalOpen) return;
    paused = true;
    Town.clearKeys();
    showModal(boardHtml(), "board", "board", () => closeBoardModal());
    updateLockUi();
    if (window.TH && TH.Leaderboard) TH.Leaderboard.refresh();
  }

  // ---------------- 在线玩家（小镇里能看到的其他真人） ----------------
  function worldStateSafe() {
    const st =
      window.TH && TH.World && TH.World.state ? TH.World.state() : null;
    return st || { online: 0, connected: false, list: [], myId: playerId };
  }
  function onlineChipText() {
    const st = worldStateSafe();
    if (!st.online) return "在线 0 人";
    return "在线 " + st.online + " 人";
  }
  function updateOnlineUi() {
    const btn = $("town-online-btn");
    if (btn) {
      const st = worldStateSafe();
      const txt = onlineChipText();
      if (btn.textContent !== txt) btn.textContent = txt;
      btn.classList.toggle("live", !!st.online);
    }
    const foot = $("board-foot");
    if (foot && modalOpen && modalKind === "board")
      foot.innerHTML = boardFootHtml(boardRowsData());
    const list = $("online-list");
    if (list && modalOpen && modalKind === "online") {
      const keep = list.scrollTop;
      list.innerHTML = onlineRowsHtml();
      list.scrollTop = keep;
      const c = $("online-count");
      if (c) c.textContent = String(worldStateSafe().online);
    }
  }
  function onlineRowsHtml() {
    const st = worldStateSafe();
    const list = (st.list || []).filter((p) => p && p.playerId);
    if (!list.length)
      return '<div class="board-empty">现在小镇里只有你一个人，把链接发给朋友一起进来逛吧～</div>';
    return list
      .map((p, i) => {
        const isMe = p.playerId === playerId;
        const av = boardAvColor(p.avatar);
        const where =
          window.TH && TH.World && TH.World.modeLabel
            ? TH.World.modeLabel(p.mode)
            : "小镇";
        return `<div class="board-row online-row${isMe ? " me" : ""}"><span class="br-rank">${i + 1}</span>
        <span class="br-name"><span class="br-ava" style="background:${av}">${esc(String(p.name || "?").slice(0, 1))}</span><b>${esc(p.name || (TH.i18n && TH.i18n.isEn() ? "Anonymous Trainee" : "匿名学员"))}</b>${isMe ? '<span class="br-tag">我</span>' : ""}</span>
        <span class="or-where">${esc(where)}</span>
        <span class="br-coins">${TH.iconImg("coin", null, 15)}${Math.floor(p.coins || 0)}</span></div>`;
      })
      .join("");
  }
  function onlineHtml() {
    const st = worldStateSafe();
    return `<div class="board-head">
        <div class="board-title"><span class="board-icon">${TH.iconImg("crown", null, 26)}</span><div><h2>小镇在线玩家</h2><small>THIEF'S HOUSE · WHO IS IN TOWN</small></div></div>
        <span class="board-live${st.online ? "" : " off"}"><span class="dot-live"></span>${st.online ? "实时同步中" : "离线模式"}</span>
      </div>
      <p class="board-note">当前有 <b id="online-count">${st.online}</b> 位学员在小镇里。回到小镇场景就能看到他们的角色走来走去，头顶会显示名字；他们进出训练屋、移动都会实时同步。</p>
      <div class="board-list" id="online-list">${onlineRowsHtml()}</div>
      <p class="board-foot">想和朋友一起逛？把当前网址发给对方，用同一个链接打开就能在同一个小镇里相遇。</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-act="refresh-online" type="button">刷新</button>
        <button class="btn btn-primary btn-lg" data-act="close-online" type="button">回小镇</button>
      </div>`;
  }
  function openOnlinePanel() {
    if (modalOpen) return;
    paused = true;
    Town.clearKeys();
    showModal(onlineHtml(), "board", "online", () => {
      closeModal();
      paused = false;
      updateLockUi();
    });
    updateLockUi();
  }

  // ---------------- 场景切换 ----------------
  function cleanupTraining() {
    Parkour.stop();
    Mole.stop();
    Shoot.stop();
    Spot.stop();
    Memory.stop();
    const pops = $("mole-pops");
    if (pops) pops.innerHTML = "";
    const bn = $("pk-banner");
    if (bn) bn.classList.add("hidden");
    [
      "parkour-hud",
      "mole-hud",
      "shoot-hud",
      "spot-screen",
      "memory-screen",
    ].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add("hidden");
    });
    exitLock();
  }

  function goTitle() {
    cleanupTraining();
    closeModal();
    if (window.TH && TH.Casino) TH.Casino.close();
    mode = "title";
    paused = false;
    activeKey = null;
    currentHouse = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    $("title-screen").classList.remove("hidden");
    document.body.dataset.mode = "title";
    Town.showTitle();
    updateTitleUI();
    applySpotVsLang();
    applyBrandLang();
    openLangGate();
    freeHintUntil = 0;
    lockKey = "";
    updateLockUi();
  }

  function goIntro(showGuide) {
    cleanupTraining();
    closeModal();
    mode = "intro";
    paused = false;
    activeKey = null;
    currentHouse = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    $("intro-screen").classList.remove("hidden");
    document.body.dataset.mode = "intro";
    const inp = $("inp-name"),
      hint = $("name-hint");
    if (inp) {
      inp.value = playerName || "";
      inp.classList.remove("err");
    }
    if (hint) {
      hint.classList.remove("err");
      hint.textContent = NAME_HINT_DEFAULT;
    }
    Town.showTitle();
    freeHintUntil = 0;
    lockKey = "";
    updateLockUi();
    if (showGuide !== false) openGuideModal();
  }
  function submitIntro() {
    const inp = $("inp-name"),
      hint = $("name-hint");
    const name = sanitizeName(inp ? inp.value : "");
    if (!name) {
      if (inp) {
        inp.classList.remove("err");
        void inp.offsetWidth;
        inp.classList.add("err");
        inp.focus();
      }
      if (hint) {
        hint.classList.add("err");
        hint.textContent =
          "请先填写你的真实姓名（1–12 个字），排行榜和毕业证上都会用这个名字。";
      }
      Sfx.wrong();
      return false;
    }
    const changed = name !== playerName;
    playerName = name;
    saveGame();
    queueSync();
    updateTitleUI();
    if (inp) inp.classList.remove("err");
    if (hint) {
      hint.classList.remove("err");
      hint.textContent = NAME_HINT_DEFAULT;
    }
    if (changed) showToast(`登记成功：${playerName}`, 1700);
    Sfx.door();
    goCreate();
    return true;
  }

  function goCreate() {
    cleanupTraining();
    closeModal();
    mode = "create";
    paused = false;
    activeKey = null;
    currentHouse = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    $("create-screen").classList.remove("hidden");
    document.body.dataset.mode = "create";
    renderCreateOptions();
    freeHintUntil = 0;
    lockKey = "";
    updateLockUi();
  }

  function cycleSky() {
    const next = SKY_ORDER[(SKY_ORDER.indexOf(skyMode) + 1) % SKY_ORDER.length];
    skyMode = next;
    saveGame();
    if (Town.setSkyMode) Town.setSkyMode(skyMode);
    if (Town.unblockHouse) Town.unblockHouse(TH.casino.id);
    updateTownTogglesUi();
    Sfx.flip();
    const lk = casinoLockInfo();
    const tail = lk.ok
      ? " · 好运娱乐场开门了"
      : lk.reason === "sky"
        ? " · 娱乐场打烊了"
        : ` · 娱乐场还需五屋全通（${lk.done}/${lk.total}）`;
    showToast(`小镇天色：${SKY_LABELS[skyMode]}${tail}`, 2000);
    return skyMode;
  }
  // 乘坐游乐设施时提前下来（endRide 会同步触发 onRideEnd，用 rideEarly 区分是不是提前下来的）
  function endRideEarly() {
    if (!Town.ride) return false;
    rideEarly = true;
    Sfx.flip();
    try {
      Town.endRide();
    } finally {
      rideEarly = false;
    }
    return true;
  }
  function togglePet() {
    petOn = !petOn;
    saveGame();
    if (Town.setPet) Town.setPet(petOn);
    updateTownTogglesUi();
    Sfx.flip();
    showToast(
      petOn ? "小猫「阿偷」跟着你一起逛小镇" : "小猫「阿偷」去广场长椅休息了",
      1800,
    );
    return petOn;
  }

  // ---------------- 背景音乐：按地点 / 玩法切换风格 ----------------
  function musicLabel() {
    return musicOn ? "音乐：开" : "音乐：关";
  }
  function pauseMusicLabel() {
    return musicOn ? "音乐：开（点击关闭）" : "音乐：关（点击开启）";
  }
  function townZoneScene(x, z) {
    for (let i = 0; i < TOWN_ZONES.length; i++) {
      const zn = TOWN_ZONES[i];
      if (Math.hypot(x - zn.x, z - zn.z) <= zn.r) return zn.scene;
    }
    return skyMode === "night"
      ? "town_night"
      : skyMode === "dusk"
        ? "town_dusk"
        : "town_day";
  }
  function bgmSceneNow() {
    if (mode === "title" || mode === "intro") return "title";
    if (mode === "town") {
      // 户外活动（过山车、摩天轮、热气球、摘菜、钓鱼等）不再单独切歌，只按所在街区/天色播放
      const p = Town.player;
      return townZoneScene(p.x, p.z);
    }
    return mode === "dealer" ? "shop" : mode;
  }
  function updateMusicUi() {
    const t = musicLabel();
    const info = window.Bgm ? Bgm.status() : null;
    const tip =
      info && info.title
        ? `正在播放：${info.title} - ${info.artist}（${info.tag}）· ${info.playlist}`
        : "背景音乐";
    const tb = $("btn-music-title"),
      mb = $("town-music-btn");
    setUiText(tb, t);
    if (tb) {
      tb.classList.toggle("on", musicOn);
      tb.title = tip;
    }
    setUiText(mb, t);
    if (mb) {
      mb.classList.toggle("on", musicOn);
      mb.title = tip;
    }
    setUiText(
      document.querySelector('#modal [data-act="toggle-music"]'),
      pauseMusicLabel(),
    );
  }
  function toggleMusic() {
    musicOn = !musicOn;
    saveGame();
    if (window.Bgm) {
      Bgm.setEnabled(musicOn);
      if (musicOn) Bgm.unlock();
    }
    updateMusicUi();
    Sfx.flip();
    const info = window.Bgm ? Bgm.status() : null;
    showToast(
      musicOn
        ? "背景音乐：已开启" +
            (info && info.title ? ` · ${info.playlist}「${info.title}」` : "")
        : "背景音乐：已关闭，按 M 键或点「音乐」按钮可重新打开",
      2200,
    );
    return musicOn;
  }

  function enterTownFresh() {
    cleanupTraining();
    closeModal();
    if (window.TH && TH.Casino) TH.Casino.close();
    mode = "town";
    paused = false;
    activeKey = null;
    currentHouse = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    $("town-hud").classList.remove("hidden");
    document.body.dataset.mode = "town";
    if (Town.setSkyMode) Town.setSkyMode(skyMode);
    if (Town.setPet) Town.setPet(petOn);
    if (Town.setAvatar) Town.setAvatar(avatarCfg);
    if (Town.setViewMode) Town.setViewMode(viewMode);
    syncRod();
    syncVehicle();
    syncBagUi();
    Town.clearKeys();
    Town.setCompleted(Array.from(completed));
    Town.startExplore({});
    updateStamps();
    updateWalletUi();
    updateLookModeUi();
    updateTownTogglesUi();
    showFreeHint(9000);
    if (!tutorialSeen) startTutorial(true);
    else showGoalToast();
  }

  function enterTownFromHouse(house) {
    cleanupTraining();
    closeModal();
    mode = "town";
    paused = false;
    activeKey = null;
    currentHouse = null;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    $("town-hud").classList.remove("hidden");
    document.body.dataset.mode = "town";
    if (Town.setSkyMode) Town.setSkyMode(skyMode);
    if (Town.setPet) Town.setPet(petOn);
    if (Town.setAvatar) Town.setAvatar(avatarCfg);
    if (Town.setViewMode) Town.setViewMode(viewMode);
    syncRod();
    syncVehicle();
    syncBagUi();
    Town.clearKeys();
    Town.setCompleted(Array.from(completed));
    Town.startExplore(house ? { houseId: house.id } : {});
    updateStamps();
    updateWalletUi();
    updateLookModeUi();
    updateTownTogglesUi();
    showFreeHint(9000);
  }

  function resetParkourHud() {
    lastCountShown = "";
    $("pk-banner").classList.add("hidden");
    $("pk-flash").style.opacity = 0;
    $("pk-pip-1").classList.remove("lost");
    $("pk-pip-2").classList.remove("lost");
    $("pk-bar-fill").style.width = "0%";
    $("pk-runner").style.left = "0%";
    $("pk-dist").textContent = "0 m";
    $("pk-speed").textContent = "45 km/h";
    $("pk-theme").textContent = themeById(parkourTheme).label;
    const pc = $("pk-coins");
    pc.textContent = "0";
    pc.parentElement.classList.remove("bump");
    lastCoinsShown = 0;
  }
  function resetSpotHint() {
    spotHintT = 0;
    spotHintMode = "";
    spotHintText = "";
    const el = $("spot-hint");
    el.textContent = SPOT_HINT_DEFAULT;
    el.className = "spot-hint";
  }

  function startTraining(house) {
    if (!house) return;
    closeModal();
    cleanupTraining();
    currentHouse = house;
    activeKey = house.key;
    mode = house.key;
    paused = false;
    modalOpen = false;
    viewFrozen = false;
    padVelX = 0;
    padVelY = 0;
    hideAllOverlays();
    Town.clearKeys();
    document.body.dataset.mode = mode;
    if (house.key === "parkour") {
      $("parkour-hud").classList.remove("hidden");
      hitHintT = 0;
      Parkour.start(avatarCfg, parkourTheme);
      resetParkourHud();
    } else if (house.key === "mole") {
      $("mole-hud").classList.remove("hidden");
      $("mole-pops").innerHTML = "";
      $("mole-flash").style.opacity = 0;
      const rodCh = net && rod < 1;
      Mole.start(rodCh ? { challenge: true, target: MOLE_ROD_TARGET } : {});
      updateMoleHud();
    } else if (house.key === "shoot") {
      $("shoot-hud").classList.remove("hidden");
      Shoot.start();
      freeHintUntil = performance.now() + 7000;
    } else if (house.key === "spot") {
      $("spot-screen").classList.remove("hidden");
      spotFlashT = 0;
      $("spot-flash").style.opacity = 0;
      resetSpotHint();
      Spot.start(0);
    } else if (house.key === "memory") {
      $("memory-screen").classList.remove("hidden");
      Memory.start(0);
    }
    lockKey = "";
    updateLockUi();
  }

  function restartCurrentTraining() {
    if (!activeKey) return;
    Sfx.click();
    if (activeKey === "spot") {
      resetSpotHint();
      spotFlashT = 0;
      $("spot-flash").style.opacity = 0;
      Spot.restartLevel();
    } else if (activeKey === "memory") {
      Memory.restartLevel();
    } else if (currentHouse) {
      startTraining(currentHouse);
    }
  }
  function retryAfterFail() {
    if (!activeKey) return;
    if (activeKey === "spot" && Spot.state === "failed") {
      resetSpotHint();
      spotFlashT = 0;
      $("spot-flash").style.opacity = 0;
      Spot.restartLevel();
    } else if (currentHouse) {
      startTraining(currentHouse);
    }
  }
  function exitTrainingToTown() {
    const h = currentHouse || (activeKey ? TH.houseByKey[activeKey] : null);
    activeKey = null;
    paused = false;
    if (h) enterTownFromHouse(h);
    else goTitle();
  }

  // ---------------- 训练结果 ----------------
  function markCompleted(key) {
    const wasNew = !completed.has(key);
    if (wasNew) {
      completed.add(key);
      saveGame();
      queueSync();
    }
    Town.setCompleted(Array.from(completed));
    updateTitleUI();
    return wasNew;
  }

  function winRows(key, s, settle) {
    s = s || {};
    if (key === "parkour")
      return [
        ["跑酷地点", s.themeName || "车站"],
        [
          "用时",
          TH.fmtTime(s.time || 0) + " · 被逼近 " + (s.hits || 0) + " 次",
        ],
        ["本场金币", "+" + (s.coins || 0) + " 枚（余额 " + coins + "）"],
      ];
    const cRow = coinRow(settle);
    if (key === "mole")
      return [
        ["剩余时间", Math.ceil(s.timeLeft || 0) + " 秒"],
        ["敲中地鼠", (s.score || 0) + " / " + (s.target || 12)],
        ["误击诱饵", (s.wrongHits || 0) + " 次"],
        cRow,
      ];
    if (key === "shoot")
      return [
        ["命中气球", "9 / 9"],
        ["用掉子弹", (s.shotsLeft !== undefined ? 9 - s.shotsLeft : 9) + " 发"],
        ["剩余时间", Math.ceil(s.timeLeft || 0) + " 秒"],
        cRow,
      ];
    if (key === "spot")
      return [
        ["通过关卡", "3 / 3"],
        ["点错次数", (s.totalWrong || 0) + " 次"],
        ["末关剩余", Math.ceil(s.timeLeft || 0) + " 秒"],
        cRow,
      ];
    if (key === "memory") {
      if (s.bonus)
        return [
          ["加赛关卡", (s.pairs || 12) + " 对"],
          ["步数", (s.moves || 0) + " 步"],
          ["用时", TH.fmtTime(s.elapsed || 0)],
          cRow,
        ];
      return [
        ["通过关卡", "2 / 2"],
        ["末关步数", (s.moves || 0) + " 步"],
        ["末关用时", TH.fmtTime(s.elapsed || 0)],
        cRow,
      ];
    }
    return [];
  }
  function failRows(key, info, settle) {
    info = info || {};
    if (key === "parkour")
      return [
        ["跑酷地点", info.themeName || "车站"],
        ["跑出距离", Math.floor(info.distance || 0) + " m"],
        ["本场金币", "+" + (info.coins || 0) + " 枚（余额 " + coins + "）"],
      ];
    const cRow = coinRow(settle);
    if (key === "mole")
      return [
        ["敲中地鼠", (info.score || 0) + " / " + (info.target || 12)],
        ["误击诱饵", (info.wrongHits || 0) + " 次"],
        ["剩余时间", "0 秒"],
        cRow,
      ];
    if (key === "shoot")
      return [
        ["已打爆气球", (info.popped || 0) + " / " + (info.total || 9)],
        ["剩余子弹", (info.shotsLeft || 0) + " 发"],
        ["目标", "9 发 9 中"],
        cRow,
      ];
    if (key === "spot")
      return [
        ["当前关卡", "第 " + ((info.level || 0) + 1) + " / 3 关"],
        ["已找出", (info.found || 0) + " / " + (info.total || 9)],
        ["目标", "9 / 9"],
        cRow,
      ];
    return [];
  }

  function handleTrainingWin(key, stats) {
    paused = true;
    Town.clearKeys();
    const h = TH.houseByKey[key];
    currentHouse = h;
    activeKey = key;
    stats = stats || {};
    let settle,
      coinToast = "";
    if (key === "parkour") {
      const coinGain = Math.max(0, Math.floor(stats.coins || 0));
      addCoins(coinGain);
      settle = {
        delta: coinGain,
        raw: coinGain,
        balance: coins,
        rule: { desc: "" },
      };
      coinToast =
        coinGain > 0
          ? `赚到 ${coinGain} 枚金币，已存入钱包（余额 ${coins}）`
          : `本场没捡到金币，钱包余额 ${coins}`;
    } else {
      settle = settleTrainingCoins(key, true, stats);
      coinToast =
        settle.delta > 0
          ? `训练通过，奖励 +${settle.delta} 金币（${settle.rule.desc} · 余额 ${coins}）`
          : `本场没有获得金币，钱包余额 ${coins}`;
    }
    // 解锁链：车站跑酷 → 普通渔网；渔网 + 25 秒敲中 20 只地鼠 → 普通鱼竿；神射训练屋 → 基础小偷黑袋
    const unlockRows = [];
    let unlockToast = "";
    if (key === "parkour" && stats.theme === "station" && !net) {
      net = true;
      unlockRows.push(["解锁道具 · 普通渔网", "已放进背包", "unlock-row"]);
      unlockToast =
        "获得「普通渔网」！去 02 反应训练屋，25 秒内敲中 20 只地鼠就能换到普通鱼竿";
    } else if (
      key === "mole" &&
      stats.challenge &&
      (stats.score || 0) >= MOLE_ROD_TARGET &&
      rod < 1
    ) {
      rod = 1;
      syncRod();
      unlockRows.push([
        "解锁道具 · 普通鱼竿",
        `每 ${RODS[1].sec} 秒一条鱼`,
        "unlock-row",
      ]);
      unlockToast = "拿到「普通鱼竿」！去镜湖禁区打开栅栏门就能坐下偷偷钓鱼了";
    } else if (key === "shoot" && bag < 1) {
      bag = 1;
      unlockRows.push([
        "解锁道具 · 基础小偷黑袋",
        `最多装 ${BAGS[1].cap} 个`,
        "unlock-row",
      ]);
      unlockToast =
        "领到「基础小偷黑袋」！去广场「私人田地」偷玉米和白菜，小心田主巡查";
    }
    if (unlockRows.length) saveGame();
    const memBonus = key === "memory" && !!stats.bonus;
    const wasNew = memBonus ? false : markCompleted(key);
    const toastMsg = [coinToast, unlockToast].filter(Boolean).join(" ｜ ");
    if (wasNew && completed.size >= TH.houses.length) {
      showGraduation();
      if (toastMsg) showToast(toastMsg, 3400);
      return;
    }
    const rows = winRows(key, stats, settle).concat(unlockRows);
    const buttons = [];
    if (key === "parkour")
      buttons.push(["pick-theme-result", "选择其他场景的跑酷", "btn-ghost"]);
    if (key === "memory" && !memBonus)
      buttons.push([
        "bonus-level",
        "加赛第 3 关 · 12 对（+50 金币）",
        "btn-ghost",
      ]);
    buttons.push([
      "replay-house",
      memBonus ? "再赛一次" : "再练一次",
      "btn-ghost",
    ]);
    buttons.push(["result-town", "返回小镇", "btn-primary btn-lg"]);
    const html = memBonus
      ? resultHtml(
          "crown",
          `0${h.id} ${h.name} · 加赛`,
          "加赛通过！",
          `12 对卡片全部配完，额外奖励 ${stats.bonus || 50} 金币已经存进钱包！`,
          rows,
          buttons,
        )
      : resultHtml(
          "crown",
          `0${h.id} ${h.name} · 训练通过`,
          "训练通过！",
          TH.houseDoneLines[key] || "干得漂亮！",
          rows,
          buttons,
        );
    showModal(html, "result win", "result", null);
    exitLock();
    Sfx.win();
    if (toastMsg) showToast(toastMsg, unlockToast ? 3600 : 2800);
    if (
      !memBonus &&
      wasNew &&
      completed.size === TH.houses.length &&
      key !== "parkour" &&
      !unlockToast
    )
      showToast("五枚徽章全部集齐！", 2400);
    updateLockUi();
  }

  function handleTrainingFail(key, info) {
    paused = true;
    Town.clearKeys();
    const h = TH.houseByKey[key];
    currentHouse = h;
    activeKey = key;
    info = info || {};
    let gotCoins = 0,
      settle = null,
      fineNote = "";
    if (key === "parkour") {
      gotCoins = Math.max(0, Math.floor(info.coins || 0));
      if (gotCoins > 0) addCoins(gotCoins);
    } else {
      settle = settleTrainingCoins(key, false, info);
      if (settle.delta < 0) {
        fineNote =
          -settle.delta < -settle.raw
            ? `训练失败，本应罚 ${-settle.raw} 枚金币，但钱包里只剩 ${-settle.delta} 枚，已全部扣完（余额 0）。`
            : `训练失败被罚 ${-settle.delta} 枚金币（余额 ${coins}）。`;
      } else if (settle.raw < 0)
        fineNote = `本应罚 ${-settle.raw} 枚金币，但钱包已经空了，这次免罚。`;
    }
    const titles = {
      parkour: "被警察抓住了！",
      mole: "时间到了，没敲够！",
      shoot: "射击训练失败",
      spot: "时间到了，没找齐！",
      memory: "训练失败",
    };
    let title = titles[key] || "训练失败";
    if (key === "parkour" && (info.hits || 0) < 2) title = "训练失败";
    if (key === "mole" && /诱饵/.test(info.reason || ""))
      title = "时间被扣光了！";
    const cleanReason = info.reason
      ? info.reason.replace(/[！!。，,]+$/, "") + "。"
      : "";
    let sub =
      cleanReason + fineNote + "别灰心，调整一下再来一次，一定可以过关！";
    if (key === "parkour" && gotCoins > 0)
      sub =
        cleanReason +
        `不过本场捡到的 ${gotCoins} 枚金币已经存进钱包（余额 ${coins}），可以留着去「小偷衣橱」换新装！`;
    const icon = key === "parkour" ? "cap" : "clock";
    const btn = key === "spot" ? "重新挑战本关" : "重新训练";
    const html = resultHtml(
      icon,
      `0${h.id} ${h.name} · 训练失败`,
      title,
      sub,
      failRows(key, info, settle),
      [
        ["exit-training", "退出训练，回到小镇", "btn-ghost"],
        ["retry", btn, "btn-primary btn-lg"],
      ],
    );
    showModal(html, "result fail", "result", null);
    exitLock();
    updateLockUi();
  }

  function graduationHtml() {
    const r = TH.resolveAvatar(avatarCfg);
    const g = TH.avatarOptions.genders.find((x) => x.id === r.gender);
    const medals = TH.houses
      .map(
        (h) =>
          `<div class="cert-medal"><span class="num" style="background:${h.color}">0${h.id}</span><small>${h.short}</small></div>`,
      )
      .join("");
    return `<div class="cert-border">
        <div class="cert-seal">认证<br>徽章</div>
        <div class="cert-kicker">THIEF'S HOUSE · 小偷之家</div>
        <h2>毕业证书</h2>
        <p class="cert-line">兹证明 <b>${esc(playerName || (g ? g.label : "") + "·" + r.hair.label)}</b> 同学</p>
        <p class="cert-desc">已完成小偷之家全部五项训练：闪避、反应、神射、细节、记忆，成绩优异，正式成为小镇认证的荣誉小偷学员！</p>
        <div class="cert-medals">${medals}</div>
        <div class="modal-actions center">
          <button class="btn btn-ghost" data-act="title" type="button">回到标题页</button>
          <button class="btn btn-primary btn-lg" data-act="graduate-town" type="button">戴上徽章，回小镇逛逛</button>
        </div>
      </div>`;
  }
  function showGraduation() {
    showModal(graduationHtml(), "cert", "result", null);
    exitLock();
    Sfx.win();
    updateLockUi();
  }

  // ---------------- 模块回调 ----------------
  function wireCallbacks() {
    Town.onEnterHouse = (house) => {
      if (house && house.key === "shop") openShop(house);
      else if (house && house.key === "dealer") openDealer(house);
      else if (house && house.key === "casino") {
        const lk = casinoLockInfo();
        if (!lk.ok) {
          Town.blockHouse(house.id);
          Sfx.wrong();
          showToast(lk.text, 2800);
        } else openCasino(house);
      } else openHouseModal(house);
    };
    Town.onSpot = (spot) => {
      handleSpot(spot);
    };
    Town.onRideStart = () => {
      updateLockUi();
    };
    Town.onRideEnd = (type) => {
      const early = rideEarly;
      Sfx.ok();
      const names = {
        balloon: "热气球",
        ferris: "摩天轮",
        carousel: "旋转木马",
        coaster: "过山车",
      };
      const name = names[type] || "过山车";
      const doneTip =
        type === "balloon"
          ? "热气球稳稳落回停靠台，欢迎再来！"
          : type === "ferris"
            ? "摩天轮转完一圈，回到地面啦"
            : type === "carousel"
              ? "旋转木马转完一圈，晕乎乎地回到地面啦"
              : "过山车到站，玩得开心吗？";
      showToast(early ? `已从${name}上下来，回到地面` : doneTip, 2200);
      updateLockUi();
    };
    // 季节每 3 分钟自动切换：自动存档并提示
    Town.onSeasonChange = (s) => {
      const tips = {
        spring: "春天来了：绿树粉花，屏幕飘起淡淡花瓣",
        summer: "夏天来了：树林更茂密，飘起淡淡绿叶",
        autumn: "秋天来了：树叶变黄，落叶飘落",
        winter: "冬天来了：小镇雪白，镜湖结冰、暂停钓鱼",
      };
      saveGame();
      showToast(tips[s] || "季节变化：" + s, 2800);
    };
    // 镜湖偷钓：钓到一条鱼（价高概率低），被巡警抓到时没收本次钓的全部鱼并罚款
    Town.onFish = () => {
      const f = pickFish();
      fishStock[f.id] = (fishStock[f.id] || 0) + 1;
      fishTripIds.push(f.id);
      saveGame();
      Sfx.ok();
      showToast(`钓到一条${f.name}！（小商摊收购价 ${f.price} 金币）`, 2200);
    };
    Town.onLakeCaught = () => {
      const k = fishTripIds.length;
      fishTripIds.forEach((id) => {
        fishStock[id] = Math.max(0, (fishStock[id] || 0) - 1);
        if (!fishStock[id]) delete fishStock[id];
      });
      fishTripIds = [];
      addCoins(-FINE_LAKE);
      saveGame();
      Sfx.wrong();
      showToast(
        k > 0
          ? `被巡警抓住了！被罚 ${FINE_LAKE} 金币，没收本次钓的 ${k} 条鱼，已被请出镜湖禁区（余额 ${coins}）`
          : `被巡警抓住了！被罚 ${FINE_LAKE} 金币，已被请出镜湖禁区（余额 ${coins}）`,
        3000,
      );
    };
    // 私人田地偷菜：被田主抓到时引来警察，扣 100 金币并没收本趟偷的作物；袋里之前几趟攒的不动
    Town.onFieldCaught = () => {
      let k = 0;
      CROPS.forEach((c) => {
        const n = loot[c.id] || 0;
        if (n <= 0) return;
        k += n;
        const left = Math.max(0, (cropStock[c.id] || 0) - n);
        if (left > 0) cropStock[c.id] = left;
        else delete cropStock[c.id];
        loot[c.id] = 0;
      });
      syncBagUi();
      addCoins(-FINE_FIELD);
      saveGame();
      Sfx.wrong();
      showToast(
        k > 0
          ? `被田主抓个正着，引来了警察！罚款 ${FINE_FIELD} 金币，没收本次偷的 ${k} 个作物（余额 ${coins}）`
          : `被田主抓个正着，引来了警察！罚款 ${FINE_FIELD} 金币（余额 ${coins}）`,
        3000,
      );
    };
    // 私人田地偷菜：弯腰拔起、作物飞进背包模型后落袋，才真正计数并刷新背包
    Town.onCropPicked = (kind) => {
      const c = cropById(kind);
      if (!c) return;
      const cap = bag >= 1 ? BAGS[bag].cap : 1;
      const before = (cropStock.corn || 0) + (cropStock.cabbage || 0);
      if (before >= cap) return;
      cropStock[kind] = (cropStock[kind] || 0) + 1;
      loot[kind] = (loot[kind] || 0) + 1; // 本趟计数：只用于被抓时没收
      saveGame();
      Sfx.ok();
      syncBagUi();
      const after = before + 1;
      showToast(
        `${c.name} 装进小偷黑袋！（${after}/${cap}）${after >= cap ? "袋子满了，去小商摊卖掉再来" : "带离田地才算安全，小心田主！"}`,
        2400,
      );
    };

    Parkour.onHit = () => {
      hitHintT = 0.95;
    };
    Parkour.onWin = (s) => handleTrainingWin("parkour", s);
    Parkour.onFail = (info) => handleTrainingFail("parkour", info);

    Mole.onResult = (r) => {
      if (r.type === "good") popText("+1", "good", r.x, r.y);
      else if (r.type === "cop") popText("-2秒", "cop", r.x, r.y);
      else popText("空", "miss", r.x, r.y);
    };
    Mole.onWin = (s) => handleTrainingWin("mole", s);
    Mole.onFail = (info) => handleTrainingFail("mole", info);

    Shoot.onShot = (r) => {
      if (r && r.hit) {
        const ch = $("shoot-crosshair");
        ch.classList.add("hit");
        setTimeout(() => ch.classList.remove("hit"), 140);
      }
    };
    Shoot.onWin = (s) => handleTrainingWin("shoot", s);
    Shoot.onFail = (info) => handleTrainingFail("shoot", info);

    Spot.onFound = (info) => {
      spotHintT = 2.4;
      spotHintMode = "good";
      spotHintText = `找到：${info.label}（${info.count} / ${info.total}）`;
      updateSpotHud(0);
    };
    Spot.onWrong = (info) => {
      spotHintT = 1.6;
      spotHintMode = "bad";
      spotHintText = "点错啦！时间 -3 秒";
      spotFlashT = 0.45;
      updateSpotHud(0);
    };
    Spot.onLevelClear = (info) => {
      paused = true;
      Town.clearKeys();
      const lvName = Spot.levels[info.level].name;
      const rows = [
        ["找到不同", "9 / 9"],
        ["剩余时间", Math.ceil(info.timeLeft) + " 秒"],
        ["点错次数", info.wrong + " 次"],
      ];
      const html = resultHtml(
        "check",
        `细节训练屋 · 第 ${info.level + 1} 关`,
        "这一关全部找齐！",
        `“${lvName}”里的 9 处不同都被你揪出来了。下一幅画藏得更深，准备好了吗？`,
        rows,
        [
          ["exit-training", "退出训练", "btn-ghost"],
          ["next-level", `进入第 ${info.level + 2} 关`, "btn-primary btn-lg"],
        ],
      );
      showModal(html, "result win", "result", null);
      updateLockUi();
    };
    Spot.onWin = (s) => handleTrainingWin("spot", s);
    Spot.onFail = (info) => handleTrainingFail("spot", info);

    Memory.onLevelClear = (info) => {
      paused = true;
      Town.clearKeys();
      const lvName = Memory.levels[info.level].name;
      const nx = Memory.levels[info.next] || {};
      const rows = [
        ["配对完成", info.pairs + " 对"],
        ["本关步数", info.moves + " 步"],
        ["本关用时", TH.fmtTime(info.elapsed)],
      ];
      const sub = nx.bonus
        ? `“${lvName}”完成，再通过下一关就算过关；过关后还有 12 对的加赛关“${nx.name}”，通过了额外奖励 ${nx.bonus} 金币！`
        : `“${lvName}”完成，下一关卡片会更多，记住位置再翻牌。`;
      const html = resultHtml(
        "check",
        `记忆训练屋 · 第 ${info.level + 1} 关`,
        "这一关的卡片全配完了！",
        sub,
        rows,
        [
          ["exit-training", "退出训练", "btn-ghost"],
          [
            "next-level",
            `挑战第 ${info.next + 1} 关（${nx.pairs || 8} 对）`,
            "btn-primary btn-lg",
          ],
        ],
      );
      showModal(html, "result win", "result", null);
      updateLockUi();
    };
    Memory.onWin = (s) => handleTrainingWin("memory", s);
  }

  function popText(text, cls, x, y) {
    const layer = $("mole-pops");
    if (!layer) return;
    const span = document.createElement("span");
    span.className = "float-pop " + cls;
    span.textContent = text;
    span.style.left = x + "px";
    span.style.top = y + "px";
    layer.appendChild(span);
    while (layer.children.length > 14) layer.removeChild(layer.firstChild);
    setTimeout(() => {
      if (span.parentNode) span.parentNode.removeChild(span);
    }, 800);
  }

  // ---------------- HUD 更新 ----------------
  function updateTownHud() {
    const near = Town.nearest;
    const box = $("town-hint"),
      badge = $("town-hint-badge"),
      titleEl = $("town-hint-title"),
      textEl = $("town-hint-text");
    const distEl = $("town-hint-dist"),
      arrow = $("town-hint-arrow");
    const allDone = completed.size >= TH.houses.length;
    // 英文模式下文本节点会被翻译成英文，所以拿「语言 + 中文原文」当缓存键：
    // 两者都没变就不重复写入；切换语言后重新写入中文，交给翻译器换成对应语言
    const lang = TH.i18n ? TH.i18n.getLang() : "zh";
    const setSrc = (el, t) => {
      const k = lang + "|" + t;
      if (el && el.dataset.src !== k) {
        el.dataset.src = k;
        el.textContent = t;
      }
    };
    const arrowChar = (rel) =>
      ["↑", "↖", "←", "↙", "↓", "↘", "→", "↗"][
        (Math.round(rel / (Math.PI / 4)) + 8) % 8
      ];
    const goal = Town.goal;
    if (near && near.dist < 14) {
      const h = near.house,
        done = completed.has(h.key);
      if (box) {
        if (box.dataset.state !== "near") box.dataset.state = "near";
        box.style.setProperty("--hc", h.color);
      }
      setSrc(badge, "0" + h.id);
      setSrc(titleEl, h.name);
      let t;
      if (h.key === "casino") {
        const lk = casinoLockInfo();
        t = lk.ok
          ? "夜场营业中 · 走到门口自动进入"
          : lk.reason === "sky"
            ? "白天不开放 · 用「天色」切到黄昏或夜晚再来"
            : `还差 ${lk.total - lk.done} 栋训练屋通关才开放（${lk.done}/${lk.total}）`;
      } else if (h.key === "shop") t = `${h.skill} · 走到门口自动进入`;
      else if (h.key === "dealer") t = `${h.skill} · 走到门口进展厅看车`;
      else
        t = done
          ? "已通过 · 走到门口可再次训练"
          : `${h.skill} · 走到门口自动进入`;
      setSrc(textEl, t);
      setSrc(distEl, Math.max(1, Math.round(near.dist)) + " 米");
      if (arrow) {
        arrow.classList.remove("hidden");
        const ch = arrowChar(near.rel);
        if (arrow.textContent !== ch) arrow.textContent = ch;
      }
    } else if (goal) {
      // 离屋子还远：指向下一栋要去的训练屋（按编号顺序第一栋还没通关的）
      const h = goal.house;
      if (box) {
        if (box.dataset.state !== "goal") box.dataset.state = "goal";
        box.style.setProperty("--hc", h.color);
      }
      setSrc(badge, "0" + h.id);
      setSrc(titleEl, h.name);
      setSrc(textEl, `下一站 · ${h.skill} · 走到门口自动进入`);
      setSrc(distEl, Math.max(1, Math.round(goal.dist)) + " 米");
      if (arrow) {
        arrow.classList.remove("hidden");
        const ch = arrowChar(goal.rel);
        if (arrow.textContent !== ch) arrow.textContent = ch;
      }
    } else {
      if (box) {
        if (box.dataset.state !== "far") box.dataset.state = "far";
        box.style.setProperty("--hc", "#ffc94a");
      }
      setSrc(badge, "探");
      setSrc(titleEl, allDone ? "小镇巡游" : "小镇探索");
      setSrc(
        textEl,
        allDone
          ? "五栋训练屋全部通过！去摩天轮、过山车、镜湖逛逛，或去娱乐场玩两把"
          : "沿着石板路，找一栋亮着灯的屋子开始训练",
      );
      setSrc(distEl, "—");
      if (arrow) arrow.classList.add("hidden");
    }
    // 交互点提示按钮（乘坐 / 坐下 / 开门 / 跳喷泉 / 钓鱼 / 摘菜 / 卖货；乘坐中可随时提前下来）
    const actBtn = $("town-action-btn");
    if (actBtn) {
      const r = Town.ride,
        s = Town.nearestSpot;
      if (r) {
        actBtn.classList.remove("hidden");
        actBtn.disabled = false;
        setUiText(actBtn, (isCoarse() ? "" : "F / ESC · ") + "提前下来");
      } else if (s) {
        actBtn.classList.remove("hidden");
        actBtn.disabled = false;
        setUiText(actBtn, (isCoarse() ? "" : "F · ") + s.label);
      } else if (!actBtn.classList.contains("hidden")) {
        actBtn.classList.add("hidden");
        actBtn.disabled = false;
      }
    }
    updateTownActivityUi();
    if (frameCount % 3 === 0) Town.drawMinimap($("minimap"));
    if (frameCount % 6 === 0) updateWalletUi();
    if (frameCount % 30 === 0) updateMusicUi();
  }

  // 活动状态卡（偷钓 / 坐着 / 喷泉 / 田地 / 镜湖）与禁区警示条
  function updateTownActivityUi() {
    const ls = Town.lakeState(),
      fs = Town.fieldState();
    // 带着作物离开田地 → 本趟计数清零（作物一直留在袋子里，离田后就不会再被没收）；离开镜湖后“本次渔获”视为安全带回
    if (!fs.inside && (loot.corn || 0) + (loot.cabbage || 0) > 0) {
      const n = (loot.corn || 0) + (loot.cabbage || 0);
      CROPS.forEach((c) => {
        loot[c.id] = 0;
      });
      saveGame();
      Sfx.ok();
      showToast(
        `这 ${n} 个作物安全了（袋里玉米 ${cropStock.corn || 0} · 白菜 ${cropStock.cabbage || 0}），去广场小商摊卖个好价钱吧`,
        2600,
      );
    }
    if (!ls.inside && fishTripIds.length) {
      fishTripIds = [];
      saveGame();
    }
    syncBagUi();
    updateBagCard(fs.inside);

    const ta = $("town-activity"),
      la = $("lake-alert");
    const riding = !!Town.ride;
    let kind = "",
      title = "",
      sub = "",
      fill = -1,
      alert = false;
    let showAlert = false,
      alertKind = "cop",
      alertTitle = "",
      alertText = "";
    if (!riding) {
      if (ls.sitting) {
        const r = RODS[rod >= 1 ? rod : 1];
        kind = "fish";
        title = `偷偷钓鱼中 · ${r.name}`;
        sub = `每 ${ls.fishSec} 秒一条 · 已钓 ${Math.floor(ls.fishProgress)} / ${ls.fishSec} 秒`;
        fill = ls.fishSec > 0 ? (ls.fishProgress / ls.fishSec) * 100 : 0;
      } else if (ls.benchSit) {
        kind = "sit";
        title = "坐在长椅上休息";
        sub = "按 F 或移动键起身";
      } else if (ls.perchTier !== null && ls.perchTier !== undefined) {
        const tier = Math.max(0, Math.min(3, ls.perchTier));
        kind = "perch";
        title = `在喷泉${{ 0: "池沿", 1: "中层", 2: "上层", 3: "顶端" }[tier]}`;
        sub =
          tier >= 3
            ? "到喷泉顶啦！按 F 跳回地面或继续跳"
            : "按 F 往更高一层跳，一共四层";
        fill = ((tier + 1) / 4) * 100;
      } else if (fs.inside) {
        const cap = bag >= 1 ? BAGS[bag].cap : 0,
          carry = (cropStock.corn || 0) + (cropStock.cabbage || 0),
          trip = (loot.corn || 0) + (loot.cabbage || 0);
        kind = "field";
        title = `私人田地 · 袋子 ${carry} / ${cap}`;
        if (fs.picking)
          sub = `正在弯腰拔${fs.pickKind === "corn" ? "玉米" : "白菜"}… 拔起后会飞进背包`;
        else if (fs.warn) sub = "田主正要出门巡查，快躲开！";
        else if (fs.alert)
          sub = "田主正在巡查！被看到会引来警察、罚款 100 并没收作物";
        else
          sub = `田主 ${Math.max(0, 4.4 - (fs.cycleT || 0)).toFixed(1)} 秒后出来巡查（每 10 秒一轮）`;
        fill = TH.clamp(((fs.cycleT || 0) / 10) * 100, 0, 100);
        alert = !!(fs.warn || fs.alert);
        if (alert) {
          showAlert = true;
          alertKind = "field";
          alertTitle = fs.alert ? "田主正在巡查！" : "田主就要出来了！";
          alertText =
            trip > 0
              ? `本趟偷的 ${trip} 个作物赶紧带走，被抓会扣 100 金币并没收`
              : "田主来了，赶紧离开田地，被抓会扣 100 金币";
        }
      } else if (ls.inside) {
        kind = "lake";
        const cop = ls.cop;
        const cyc = ls.period || 180,
          wk = ls.walk || 3,
          st = ls.stay || 4;
        if (ls.frozen) {
          title = "镜湖禁区 · 湖面结冰";
          sub = `冬天不能钓鱼，等春天再来；巡警照样巡逻${cop ? `（约每 ${Math.round(cyc / 60)} 分钟来约 ${wk * 2 + st} 秒，约 ${Math.max(0, cyc - cop.roundT).toFixed(0)} 秒后下一轮）` : ""}`;
        } else {
          title = "镜湖禁区 · 悄悄钓鱼";
          if (cop && cop.phase === "in")
            sub = `巡警正在走来（约 ${Math.max(0, wk - cop.roundT).toFixed(0)} 秒后到达湖边）`;
          else if (cop && cop.phase === "stay")
            sub = `巡警正在湖边停留，约 ${Math.max(0, wk + st - cop.roundT).toFixed(0)} 秒后离开`;
          else if (cop && cop.phase === "out")
            sub = `巡警正在离开，约 ${Math.max(0, cyc - cop.roundT).toFixed(0)} 秒后下一轮（约每 ${Math.round(cyc / 60)} 分钟一次）`;
          else if (cop)
            sub = `巡警休息中 · 安全时段，约 ${Math.max(0, cyc - cop.roundT).toFixed(0)} 秒后下一轮巡逻`;
        }
        fill = TH.clamp(((cop ? cop.roundT : 0) / cyc) * 100, 0, 100);
        alert = !ls.frozen && !!ls.strong;
        if (ls.strong) {
          showAlert = true;
          alertKind = "cop";
          alertTitle = "巡警就在附近！";
          alertText = `马上按 F 起身离开镜湖，被抓会罚 ${FINE_LAKE} 金币并没收本次渔获`;
        } else if (ls.warn) {
          showAlert = true;
          alertKind = "cop";
          alertTitle = "巡警靠近！";
          alertText = "留意感叹号，及时撤离镜湖禁区";
        }
      }
      // 坐着偷钓时同样要给出巡警靠近 / 就在附近的预警
      if (kind === "fish" && ls.inside) {
        if (ls.strong) {
          alert = true;
          showAlert = true;
          alertKind = "cop";
          alertTitle = "巡警就在附近！";
          alertText = `马上按 F 起身离开镜湖，被抓会罚 ${FINE_LAKE} 金币并没收本次渔获`;
        } else if (ls.warn) {
          showAlert = true;
          alertKind = "cop";
          alertTitle = "巡警靠近！";
          alertText = "留意感叹号，及时撤离镜湖禁区";
        }
      }
    }
    if (ta) {
      if (!kind) {
        if (!ta.classList.contains("hidden")) ta.classList.add("hidden");
      } else {
        ta.classList.remove("hidden");
        ta.classList.toggle("alert", alert);
        if (ta.dataset.kind !== kind) ta.dataset.kind = kind;
        const tb = $("ta-title"),
          ts = $("ta-sub"),
          tf = $("ta-fill");
        if (tb && tb.textContent !== title) tb.textContent = title;
        if (ts && ts.textContent !== sub) ts.textContent = sub;
        if (tf) {
          const w = fill < 0 ? "0%" : TH.clamp(fill, 0, 100).toFixed(1) + "%";
          if (tf.style.width !== w) tf.style.width = w;
        }
      }
    }
    if (la) {
      if (!showAlert) {
        if (!la.classList.contains("hidden")) la.classList.add("hidden");
      } else {
        la.classList.remove("hidden");
        if (la.dataset.kind !== alertKind) la.dataset.kind = alertKind;
        const t1 = $("lake-alert-title"),
          t2 = $("lake-alert-text");
        if (t1 && t1.textContent !== alertTitle) t1.textContent = alertTitle;
        if (t2 && t2.textContent !== alertText) t2.textContent = alertText;
      }
    }
  }

  // 左上角背包卡片：袋子就是库存，显示黑袋容量、袋里现有玉米 / 白菜数量与格子进度
  function updateBagCard(inField) {
    const el = $("town-bag");
    if (!el) return;
    if (bag < 1) {
      if (!el.classList.contains("hidden")) el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    const cap = BAGS[bag].cap,
      corn = cropStock.corn || 0,
      cab = cropStock.cabbage || 0,
      carry = corn + cab,
      trip = (loot.corn || 0) + (loot.cabbage || 0);
    const t = $("town-bag-title"),
      it = $("town-bag-items"),
      pips = $("town-bag-pips");
    const title = `${BAGS[bag].name} · ${carry} / ${cap}`;
    if (t && t.textContent !== title) t.textContent = title;
    const items =
      carry === 0
        ? "空袋子 · 去私人田地按 F 摘玉米和白菜"
        : carry >= cap
          ? `玉米 ×${corn} · 白菜 ×${cab} · 袋子满了，去小商摊卖掉再来`
          : inField && trip > 0
            ? `玉米 ×${corn} · 白菜 ×${cab} · 本趟 ${trip} 棵还没带离田地`
            : `玉米 ×${corn} · 白菜 ×${cab} · 去小商摊卖`;
    if (it && it.textContent !== items) it.textContent = items;
    if (pips) {
      let html = "";
      for (let i = 0; i < cap; i++)
        html += `<i class="${i < corn ? "corn" : i < carry ? "cabbage" : ""}"></i>`;
      if (pips.innerHTML !== html) pips.innerHTML = html;
    }
    el.classList.toggle("full", carry >= cap);
  }

  function updateParkourHud(dt) {
    hitHintT = Math.max(0, hitHintT - dt);
    const h = Parkour.getHud();
    const pct = TH.clamp((h.dist / h.goal) * 100, 0, 100);
    $("pk-bar-fill").style.width = pct + "%";
    $("pk-runner").style.left = pct + "%";
    $("pk-dist").textContent = Math.floor(h.dist) + " m";
    $("pk-speed").textContent = Math.round((h.speed || 0) * 3.6) + " km/h";
    $("pk-pip-1").classList.toggle("lost", h.hits >= 1);
    $("pk-pip-2").classList.toggle("lost", h.hits >= 2);
    $("pk-flash").style.opacity = String(
      TH.clamp((h.hitFlash || 0) / 0.6, 0, 1) * 0.55,
    );
    const bn = $("pk-banner");
    let text = "",
      cls = "";
    if (h.state === "countdown") {
      text = String(h.countNum || "");
      cls = "count";
    } else if (h.state === "caught") {
      text = "被警察抓住了！";
      cls = "warn";
    } else if (h.goFlash > 0) {
      text = "GO!";
      cls = "go";
    } else if (hitHintT > 0) {
      text = "差点被抓！稳住！";
      cls = "warn";
    }
    if (text) {
      const key = cls + "|" + text;
      if (bn.dataset.key !== key) {
        bn.dataset.key = key;
        bn.textContent = text;
        bn.className = "pk-banner " + cls;
        if (cls === "go" && lastCountShown !== "GO") {
          lastCountShown = "GO";
          Sfx.ok();
        } else if (cls === "count" && lastCountShown !== text) {
          lastCountShown = text;
          Sfx.tick();
        }
      }
    } else if (!bn.classList.contains("hidden")) {
      bn.classList.add("hidden");
      bn.dataset.key = "";
      if (h.state === "running") lastCountShown = "";
    }
    if (h.coins !== lastCoinsShown) {
      const up = lastCoinsShown >= 0 && h.coins > lastCoinsShown;
      lastCoinsShown = h.coins;
      const el = $("pk-coins");
      el.textContent = String(h.coins);
      if (up) {
        const box = el.parentElement;
        box.classList.remove("bump");
        void box.offsetWidth;
        box.classList.add("bump");
      }
    }
    if (h.themeLabel) {
      const te = $("pk-theme");
      if (te.textContent !== h.themeLabel) te.textContent = h.themeLabel;
    }
  }

  function updateMoleHud() {
    const h = Mole.getHud();
    $("mole-time-text").textContent = h.timeLeft.toFixed(1) + "s";
    $("mole-score").textContent = String(h.score);
    const tEl = $("mole-target");
    if (tEl) {
      const t = String(h.target || 12);
      if (tEl.textContent !== t) tEl.textContent = t;
    }
    const gEl = $("mole-goal");
    if (gEl) {
      const t = h.challenge
        ? `鱼竿挑战：25 秒内敲中 ${h.target || MOLE_ROD_TARGET} 只地鼠`
        : "25 秒内敲中 12 只地鼠";
      if (gEl.textContent !== t) gEl.textContent = t;
    }
    $("mole-time-fill").style.width =
      TH.clamp((h.timeLeft / h.limit) * 100, 0, 100) + "%";
    if (molePanelEl) molePanelEl.classList.toggle("urgent", h.timeLeft <= 6);
    $("mole-flash").style.opacity = String(
      h.hitFlash > 0 ? Math.min(1, h.hitFlash / 0.45) * 0.55 : 0,
    );
  }

  function updateShootHud() {
    const h = Shoot.getHud();
    $("shoot-balloons").textContent = `${h.popped} / ${h.total}`;
    $("shoot-shots").textContent = `${h.shotsLeft} / ${h.shotsMax}`;
    const bd = $("shoot-dots").children,
      sd = $("shoot-shot-dots").children;
    for (let i = 0; i < bd.length; i++)
      bd[i].classList.toggle("on", i < h.popped);
    for (let i = 0; i < sd.length; i++)
      sd[i].classList.toggle("used", i >= h.shotsLeft);
    $("shoot-time-text").textContent = h.timeLeft.toFixed(1) + "s";
    $("shoot-time-fill").style.width =
      TH.clamp((h.timeLeft / h.limit) * 100, 0, 100) + "%";
    const timerEl = $("shoot-time-fill").parentElement;
    timerEl.classList.toggle("urgent", h.timeLeft <= 10);
  }

  function updateSpotHud(dt) {
    dt = dt || 0;
    const h = Spot.getHud();
    $("spot-level").textContent =
      `第 ${h.level + 1} / ${h.levelCount} 关 · ${h.levelName}`;
    $("spot-count").textContent = `已找到 ${h.found} / ${h.total}`;
    const dots = $("spot-dots").children;
    for (let i = 0; i < dots.length; i++)
      dots[i].classList.toggle("on", i < h.found);
    $("spot-time-text").textContent = h.timeLeft.toFixed(1) + "s";
    $("spot-time-fill").style.width =
      TH.clamp((h.timeLeft / h.limit) * 100, 0, 100) + "%";
    $("spot-time-fill").parentElement.classList.toggle(
      "urgent",
      h.timeLeft <= 15,
    );
    spotFlashT = Math.max(0, spotFlashT - dt);
    $("spot-flash").style.opacity = String(
      spotFlashT > 0 ? (spotFlashT / 0.45) * 0.55 : 0,
    );
    if (spotHintT > 0) {
      spotHintT -= dt;
      const el = $("spot-hint");
      el.textContent = spotHintText;
      const cls =
        "spot-hint " +
        (spotHintMode === "good"
          ? "good"
          : spotHintMode === "bad"
            ? "bad"
            : "");
      if (el.className !== cls) el.className = cls;
      if (spotHintT <= 0) resetSpotHint();
    }
  }

  function updateMemoryHud() {
    const h = Memory.getHud();
    $("mem-level").textContent = h.bonus
      ? `加赛关 · ${h.levelName}（${h.pairs} 对，通关 +${h.bonusCoins} 金币）`
      : `第 ${h.level + 1} / ${h.mainCount} 关 · ${h.levelName}`;
    $("mem-pairs").textContent = `已配对 ${h.pairsFound} / ${h.pairs}`;
    $("mem-moves").textContent = `步数 ${h.moves}`;
    $("mem-time").textContent = `用时 ${TH.fmtTime(h.elapsed)}`;
  }

  function updateLockUi() {
    const hintOn = isCoarse() || performance.now() < freeHintUntil;
    const shState = mode === "shoot" ? Shoot.state : "";
    const padLike = isPadLike();
    const key = [
      mode,
      hintOn ? 1 : 0,
      paused ? 1 : 0,
      modalOpen ? 1 : 0,
      shState,
      padLike ? 1 : 0,
      viewFrozen ? 1 : 0,
    ].join("|");
    if (key === lockKey) return;
    lockKey = key;
    const coarse = isCoarse();
    const fb = $("freeze-banner");
    if (fb)
      fb.classList.toggle(
        "hidden",
        !(mode === "town" && viewFrozen && !paused && !modalOpen),
      );
    if (mode === "town") {
      const b = $("lock-banner");
      const show = hintOn && !paused && !modalOpen && !viewFrozen;
      b.classList.toggle("hidden", !show);
      const html = coarse
        ? "<b>拖动画面</b> 环视小镇 · 接上键盘用 <b>WASD</b> 走动 · <b>V</b> 切视角 · 光环处按 <b>F</b> 乘坐 / 互动"
        : padLike
          ? "<b>双指滑动触控板</b> 环视小镇（单指移动不转视角）· <b>单击画面</b> 定格视角 · <b>V</b> 切视角 · 光环处按 <b>F</b> 乘坐 / 互动"
          : "<b>晃动鼠标</b> 环视小镇 · <b>Q / E</b> 转视角 · <b>单击画面</b> 定格视角 · <b>V</b> 切视角 · 光环处按 <b>F</b> 乘坐 / 互动";
      if (b.dataset.html !== html) {
        b.dataset.html = html;
        b.innerHTML = html;
      }
    }
    if (mode === "shoot") {
      const playing = shState === "playing" && !paused && !modalOpen;
      const b = $("shoot-lock-banner");
      b.classList.toggle("hidden", !hintOn || !playing);
      const html = coarse
        ? "<b>拖动画面</b> 环视房间 · <b>点按气球</b> 直接开枪"
        : padLike
          ? "<b>双指滑动触控板</b> 瞄准（单指移动不转视角）· <b>左键 / 空格</b> 开枪 · 打空一发立即失败！"
          : "<b>晃动鼠标</b> 瞄准 · <b>左键 / 空格</b> 开枪 · 打空一发立即失败！";
      if (b.dataset.html !== html) {
        b.dataset.html = html;
        b.innerHTML = html;
      }
      $("shoot-crosshair").classList.toggle("off", !playing);
    }
  }

  // ---------------- 容貌选择 ----------------
  function renderCreateOptions() {
    const o = TH.avatarOptions;
    $("opt-gender").innerHTML = o.genders
      .map(
        (g) =>
          `<button type="button" class="seg-btn ${avatarCfg.gender === g.id ? "active" : ""}" data-opt="gender" data-val="${g.id}">${g.label}</button>`,
      )
      .join("");
    $("opt-hair").innerHTML = o.hairs
      .map(
        (h) =>
          `<button type="button" class="opt-btn ${avatarCfg.hair === h.id ? "active" : ""}" data-opt="hair" data-val="${h.id}">${h.label}</button>`,
      )
      .join("");
    $("opt-haircolor").innerHTML = o.hairColors
      .map(
        (c) =>
          `<button type="button" class="swatch-btn ${avatarCfg.hairColor === c.id ? "active" : ""}" data-opt="haircolor" data-val="${c.id}"><span class="chip" style="background:${c.color}"></span><span>${c.label}</span></button>`,
      )
      .join("");
    $("opt-skin").innerHTML = o.skins
      .map(
        (s) =>
          `<button type="button" class="swatch-btn ${avatarCfg.skin === s.id ? "active" : ""}" data-opt="skin" data-val="${s.id}"><span class="chip" style="background:${s.color}"></span><span>${s.label}</span></button>`,
      )
      .join("");
    $("opt-outfit").innerHTML = o.outfits
      .filter((s) => isOwned(s.id))
      .map(
        (s) =>
          `<button type="button" class="swatch-btn outfit-btn ${avatarCfg.outfit === s.id ? "active" : ""}" data-opt="outfit" data-val="${s.id}"><span class="chip thumb-chip" style="background:linear-gradient(135deg,${s.color} 0 52%,${s.accent} 52% 100%)"><img data-thumb="${s.id}" alt="" draggable="false"></span><span>${s.label}</span></button>`,
      )
      .join("");
    hydrateThumbs($("opt-outfit"));
    $("opt-mask").innerHTML =
      `<button type="button" class="seg-btn ${avatarCfg.mask ? "active" : ""}" data-opt="mask" data-val="1">戴眼罩</button>` +
      `<button type="button" class="seg-btn ${!avatarCfg.mask ? "active" : ""}" data-opt="mask" data-val="0">不戴眼罩</button>`;
    const r = TH.resolveAvatar(avatarCfg);
    const g = o.genders.find((x) => x.id === r.gender) || o.genders[0];
    $("create-summary").textContent =
      `${g.label} · ${r.hairColor.label}${r.hair.label} · ${r.outfit.label}`;
    $("create-fashion").textContent =
      `当前服装：${r.outfit.label} · 时尚值 ${r.outfit.fashion}`;
    AvatarStage.setAvatar(avatarCfg);
  }

  // ---------------- 事件绑定 ----------------
  function wireUI() {
    $("btn-start").addEventListener("click", () => {
      Sfx.click();
      goIntro();
    });
    $("btn-board-title").addEventListener("click", (e) => {
      e.stopPropagation();
      Sfx.click();
      openLeaderboard();
    });
    $("town-board-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      Sfx.click();
      openLeaderboard();
    });
    const onlineBtn = $("town-online-btn");
    if (onlineBtn)
      onlineBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        Sfx.click();
        openOnlinePanel();
      });
    $("btn-intro-back").addEventListener("click", () => {
      Sfx.back();
      goTitle();
    });
    $("btn-intro-guide").addEventListener("click", () => {
      Sfx.click();
      openGuideModal();
    });
    $("btn-intro-tour").addEventListener("click", () => {
      Sfx.click();
      startTutorial(false);
    });
    $("btn-tour-title").addEventListener("click", (e) => {
      e.stopPropagation();
      Sfx.click();
      startTutorial(false);
    });
    const stTitle = $("btn-settings-title");
    if (stTitle)
      stTitle.addEventListener("click", (e) => {
        e.stopPropagation();
        Sfx.click();
        openSettingsModal();
      });
    const langBox = $("title-lang");
    if (langBox)
      langBox.addEventListener("click", (e) => {
        const b = e.target.closest(".tl-btn");
        if (!b) return;
        e.stopPropagation();
        Sfx.click();
        setLangUi(b.dataset.lang);
      });
    const langGate = $("lang-gate");
    if (langGate)
      langGate.addEventListener("click", (e) => {
        const b = e.target.closest(".lg-opt");
        if (!b) return;
        Sfx.click();
        chooseLangAtGate(b.dataset.lang);
      });
    const stTown = $("town-settings-btn");
    if (stTown)
      stTown.addEventListener("click", (e) => {
        e.stopPropagation();
        if (paused || modalOpen) return;
        Sfx.click();
        openSettingsModal();
      });
    $("btn-intro-ok").addEventListener("click", () => {
      submitIntro();
    });
    $("inp-name").addEventListener("input", () => {
      const inp = $("inp-name"),
        hint = $("name-hint");
      inp.classList.remove("err");
      if (hint) {
        hint.classList.remove("err");
        hint.textContent = NAME_HINT_DEFAULT;
      }
    });
    $("inp-name").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitIntro();
      }
    });
    $("btn-create-back").addEventListener("click", () => {
      Sfx.back();
      goIntro(false);
    });
    $("btn-random").addEventListener("click", () => {
      Sfx.flip();
      avatarCfg = TH.randomAvatar();
      renderCreateOptions();
    });
    $("btn-create-ok").addEventListener("click", () => {
      avatarCfg = Object.assign(TH.defaultAvatar(), avatarCfg);
      saveGame();
      queueSync();
      Sfx.door();
      enterTownFresh();
    });
    $("create-screen").addEventListener("click", (e) => {
      const b = e.target.closest("[data-opt]");
      if (!b) return;
      const kind = b.dataset.opt,
        val = b.dataset.val;
      if (kind === "gender") avatarCfg.gender = val === "girl" ? "girl" : "boy";
      else if (kind === "hair") avatarCfg.hair = val;
      else if (kind === "haircolor") avatarCfg.hairColor = val;
      else if (kind === "skin") avatarCfg.skin = val;
      else if (kind === "outfit") {
        if (isOwned(val)) avatarCfg.outfit = val;
      } else if (kind === "mask") avatarCfg.mask = val === "1";
      Sfx.flip();
      renderCreateOptions();
    });

    // 小偷衣橱
    $("shop-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      Sfx.click();
      shopTab = b.dataset.tab;
      renderShop();
    });
    $("shop-grid").addEventListener("click", (e) => {
      const g = e.target.closest("[data-gear]");
      if (g) {
        if (g.disabled) return;
        const res = buyGear(g.dataset.gear, Number(g.dataset.tier));
        if (res.ok) {
          Sfx.buy();
          showToast(
            `升级成功：${res.item.name}（${res.item.desc}）· 余额 ${coins} 金币`,
            2400,
          );
        } else if (res.reason === "poor") {
          Sfx.wrong();
          showToast(`金币不足，还差 ${res.need} 枚`, 1800);
        }
        renderShop();
        return;
      }
      const b = e.target.closest("[data-outfit]");
      if (!b) return;
      const id = b.dataset.outfit;
      if (!TH.outfitById[id]) return;
      shopTrialId = id;
      Sfx.tryOn();
      updateShopPreview();
      renderShop();
    });
    $("btn-shop-buy").addEventListener("click", () => {
      const o = TH.outfitById[shopTrialId];
      if (!o || avatarCfg.outfit === o.id) return;
      if (isOwned(o.id)) {
        equipOutfit(o.id);
        Sfx.tryOn();
        showToast(`已穿上「${o.label}」 · 时尚值 ${currentFashion()}`, 1900);
      } else {
        const res = buyOutfit(o.id);
        if (res.ok) {
          Sfx.buy();
          showToast(
            `买到「${o.label}」！已穿上 · 时尚值 ${currentFashion()}`,
            2200,
          );
        } else if (res.reason === "poor") {
          Sfx.wrong();
          showToast(
            `金币不够，还差 ${o.price - coins} 个，快去跑酷赚金币吧！`,
            2200,
          );
        } else {
          Sfx.wrong();
          showToast("已经拥有这件啦", 1600);
        }
      }
      updateShopPreview();
      renderShop();
    });
    $("btn-shop-revert").addEventListener("click", () => {
      Sfx.flip();
      shopTrialId = avatarCfg.outfit;
      updateShopPreview();
      renderShop();
    });
    $("btn-shop-exit").addEventListener("click", () => {
      closeShop();
    });

    // 极速汽车 4S 店
    $("dealer-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-dtab]");
      if (!b) return;
      Sfx.click();
      dealerTab = b.dataset.dtab;
      renderDealer();
    });
    $("dealer-grid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-vehicle]");
      if (!b) return;
      const id = b.dataset.vehicle;
      if (!TH.vehicleById[id]) return;
      dealerSel = id;
      dealerSkinTrial = vehicleSkinFor(id);
      Sfx.tryOn();
      updateDealerPreview();
      renderDealer();
    });
    $("dealer-skins").addEventListener("click", (e) => {
      const b = e.target.closest("[data-skin]");
      if (!b || !TH.vehicleSkinById[b.dataset.skin]) return;
      dealerSkinTrial = b.dataset.skin;
      Sfx.flip();
      updateDealerPreview();
      renderDealer();
    });
    $("btn-dealer-buy").addEventListener("click", () => {
      dealerBuyAction();
    });
    $("btn-dealer-ride").addEventListener("click", () => {
      if (activeVehicle) closeDealer(true);
    });
    $("btn-dealer-exit").addEventListener("click", () => {
      closeDealer(false);
    });

    [
      "pk-pause-btn",
      "mole-pause-btn",
      "shoot-pause-btn",
      "spot-pause-btn",
      "mem-pause-btn",
    ].forEach((id) => {
      const el = $(id);
      if (el)
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          Sfx.click();
          openPauseModal(mode);
        });
    });
    $("town-pause-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      Sfx.click();
      openPauseModal("town");
    });
    const lookBtn = $("town-look-btn");
    if (lookBtn)
      lookBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        cycleLookMode();
      });
    const skyBtn = $("town-sky-btn");
    if (skyBtn)
      skyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        cycleSky();
      });
    const petBtn = $("town-pet-btn");
    if (petBtn)
      petBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        togglePet();
      });
    const viewBtn = $("town-view-btn");
    if (viewBtn)
      viewBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleViewMode();
      });
    const vehBtn = $("town-vehicle-btn");
    if (vehBtn)
      vehBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (paused || modalOpen) return;
        toggleVehicleAction();
      });
    const runBtn = $("town-run-btn");
    if (runBtn)
      runBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (paused || modalOpen) return;
        const on = Town.setRun(!Town.running);
        Sfx.flip();
        showToast(on ? "跑步已开启（也可以按住 Shift）" : "跑步已关闭", 1500);
        updateTownTogglesUi();
      });
    const actBtn = $("town-action-btn");
    if (actBtn)
      actBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (paused || modalOpen) return;
        if (Town.ride) {
          endRideEarly();
          return;
        }
        if (Town.interact) Town.interact();
      });
    const musicTitleBtn = $("btn-music-title");
    if (musicTitleBtn)
      musicTitleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        Sfx.click();
        toggleMusic();
      });
    const musicTownBtn = $("town-music-btn");
    if (musicTownBtn)
      musicTownBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleMusic();
      });
    $("modal-layer").addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b || b.disabled) return;
      modalAction(b.dataset.act, b.dataset);
    });
    // 设置里的鼠标灵敏度滑块：拖动即生效并写进存档
    $("modal-layer").addEventListener("input", (e) => {
      if (e.target && e.target.id === "settings-sens")
        setLookSens(e.target.value);
    });

    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio, { passive: true });

    // 自由环视：鼠标不点击，只要晃动就能转动视角
    document.addEventListener("mousemove", (e) => {
      // 记下指针位置：直接落在 3D 画面上、且停在左右边缘带内时持续转向（停在按钮 / 卡片上不转）
      if (e.pointerType !== "touch") {
        edgeLook.on = e.target === canvas;
        edgeLook.left = false;
        edgeLook.x = e.clientX;
      }
      if (paused || modalOpen) return;
      if (mode !== "town" && mode !== "shoot") return;
      if (e.pointerType === "touch") return;
      if (isPadLike()) return;
      if (mode === "town" && viewFrozen) return;
      const t = e.target;
      if (t && t.closest && t.closest("button, a, input, .modal, .screen"))
        return;
      const mx = e.movementX || 0,
        my = e.movementY || 0;
      if (!mx && !my) return;
      feedMouseLook(mx, my);
      if (Math.abs(mx) + Math.abs(my) > 2 && freeHintUntil) hideFreeHint();
    });
    // 指针滑出窗口：窗口模式下很容易在边缘被挤出去，再给一点宽限时间后停止边缘转向
    const leaveEdge = () => {
      if (edgeLook.on && !edgeLook.left) {
        edgeLook.left = true;
        edgeLook.grace = EDGE_TURN_GRACE;
      }
    };
    document.documentElement.addEventListener("mouseleave", leaveEdge);
    window.addEventListener("blur", leaveEdge);

    // 触控板：两指滑动产生 wheel 事件；方向跟手（与滚动方向相反），主轴去抖避免斜着滑时乱转
    window.addEventListener(
      "wheel",
      (e) => {
        if (paused || modalOpen) return;
        if (mode !== "town" && mode !== "shoot") return;
        const t = e.target;
        if (t && t.closest && t.closest("button, a, input, .modal, .screen"))
          return;
        const adx = Math.abs(e.deltaX || 0),
          ady = Math.abs(e.deltaY || 0);
        if (!adx && !ady) return;
        if (e.cancelable) e.preventDefault();
        if (e.ctrlKey) {
          setPadDetected();
          return;
        }
        const padSig =
          e.deltaMode === 0 &&
          (adx > 0.01 ||
            (ady > 0 && ady < 48) ||
            (ady > 0 && Math.abs(e.deltaY % 1) > 0.001));
        if (padSig) setPadDetected();
        if (!isPadLike()) return;
        if (mode === "town" && viewFrozen) return;
        let dx = TH.clamp(e.deltaX || 0, -80, 80),
          dy = TH.clamp(e.deltaY || 0, -80, 80);
        if (Math.abs(dx) < Math.abs(dy) * 0.22) dx = 0;
        else if (Math.abs(dy) < Math.abs(dx) * 0.22) dy = 0;
        if (!dx && !dy) return;
        dx = -dx;
        dy = -dy;
        const gain = mode === "town" ? PAD_GAIN_TOWN : PAD_GAIN_SHOOT;
        applyPadLook(dx * gain * PAD_DIRECT, dy * gain * PAD_DIRECT);
        padVelX = TH.clamp(
          padVelX + dx * gain * PAD_FRICTION * PAD_INERTIA,
          -5200,
          5200,
        );
        padVelY = TH.clamp(
          padVelY + dy * gain * PAD_FRICTION * PAD_INERTIA,
          -5200,
          5200,
        );
        if (adx + ady > 1 && freeHintUntil) hideFreeHint();
      },
      { passive: false },
    );

    canvas.addEventListener("pointerdown", (e) => {
      if (
        e.pointerType !== "touch" ||
        (mode !== "shoot" && mode !== "town") ||
        modalOpen ||
        paused
      )
        return;
      touchLook = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
      touchMoved = 0;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (
        !touchLook ||
        e.pointerId !== touchLook.id ||
        (mode !== "shoot" && mode !== "town") ||
        modalOpen ||
        paused
      )
        return;
      const dx = e.clientX - touchLook.x,
        dy = e.clientY - touchLook.y;
      touchLook.x = e.clientX;
      touchLook.y = e.clientY;
      touchLook.moved += Math.abs(dx) + Math.abs(dy);
      if (touchLook.moved <= 6) return;
      if (mode === "town" && viewFrozen) return;
      if (mode === "shoot") Shoot.look(dx * 1.4, dy * 1.4);
      else Town.look(dx * 1.4, dy * 1.4);
    });
    const endTouchLook = (e) => {
      if (!touchLook || e.pointerId !== touchLook.id) return;
      touchMoved = touchLook.moved;
      touchLook = null;
    };
    canvas.addEventListener("pointerup", endTouchLook);
    canvas.addEventListener("pointercancel", endTouchLook);
    canvas.addEventListener("click", (e) => {
      unlockAudio();
      if (modalOpen || paused) return;
      if (mode === "mole") {
        Mole.handleClick(e.clientX, e.clientY);
        return;
      }
      if (mode === "town") {
        const touch =
          e.pointerType === "touch" ||
          !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents);
        if (touch) return;
        Sfx.click();
        setViewFrozen(!viewFrozen);
        return;
      }
      if (mode === "shoot") {
        const touch =
          e.pointerType === "touch" ||
          !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents);
        const tm = touchMoved;
        touchMoved = 0;
        if (touch) {
          if (tm <= 12) Shoot.debug.fireAtScreen(e.clientX, e.clientY);
        } else Shoot.shoot(0, 0);
      }
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // 键盘
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      const tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") {
        if (code === "Escape") {
          e.target.blur();
          if (mode === "intro") {
            Sfx.back();
            goTitle();
          }
        }
        return;
      }
      if (e.repeat) {
        if (
          ["town", "parkour", "shoot", "mole"].includes(mode) &&
          (code === "Space" || code.indexOf("Arrow") === 0)
        )
          e.preventDefault();
        if (
          mode === "mole" ||
          mode === "shoot" ||
          mode === "spot" ||
          mode === "memory"
        )
          return;
      }
      if (code === "Escape") {
        if (modalOpen) {
          if (modalEsc) modalEsc();
          return;
        }
        if (mode === "title") return;
        if (mode === "intro") {
          Sfx.back();
          goTitle();
          return;
        }
        if (mode === "create") {
          Sfx.back();
          goIntro(false);
          return;
        }
        if (mode === "town" && Town.ride) {
          e.preventDefault();
          endRideEarly();
          return;
        }
        if (mode === "shop") {
          closeShop();
          return;
        }
        if (mode === "casino") {
          closeCasino();
          return;
        }
        if (mode === "dealer") {
          closeDealer(false);
          return;
        }
        if (mode === "town" || (activeKey && mode === activeKey)) {
          e.preventDefault();
          openPauseModal(mode);
          return;
        }
        return;
      }
      if (code === "KeyM" && !e.repeat && !modalOpen) {
        toggleMusic();
        return;
      }
      if (code === "KeyP" && !modalOpen && !paused) {
        if (mode === "town" || (activeKey && mode === activeKey)) {
          openPauseModal(mode);
          return;
        }
      }
      if (modalOpen || paused) return;
      if (mode === "town") {
        if (code === "KeyV" && !e.repeat) {
          toggleViewMode();
          return;
        }
        if (code === "KeyQ" || code === "KeyE") {
          turnKeys[code] = true; // 按住 Q / E 左右转视角
          return;
        }
        if (code === "KeyR" && !e.repeat) {
          toggleVehicleAction();
          return;
        }
        if (code === "KeyF" && !e.repeat) {
          if (Town.ride) {
            endRideEarly();
            return;
          }
          if (Town.interact) Town.interact();
          return;
        }
        if (code === "ShiftLeft" || code === "ShiftRight") {
          e.preventDefault();
          Town.setKey(code, true);
          return;
        }
        if (
          [
            "KeyW",
            "KeyA",
            "KeyS",
            "KeyD",
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
          ].includes(code)
        ) {
          e.preventDefault();
          Town.setKey(code, true);
        }
      } else if (mode === "parkour") {
        if (code === "Space" || code.indexOf("Arrow") === 0) e.preventDefault();
        Parkour.onKeyDown(code);
      } else if (mode === "mole") {
        if (Mole.handleKey(code)) e.preventDefault();
      } else if (mode === "shoot") {
        if (code === "KeyQ" || code === "KeyE") {
          turnKeys[code] = true; // 按住 Q / E 左右转视角
          return;
        }
        if (code === "Space") {
          e.preventDefault();
          Shoot.shoot(0, 0);
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "KeyQ" || e.code === "KeyE") turnKeys[e.code] = false;
      if (window.TH && TH.Town) TH.Town.setKey(e.code, false);
    });
    window.addEventListener("blur", () => {
      turnKeys.KeyQ = false;
      turnKeys.KeyE = false;
      if (window.TH && TH.Town) TH.Town.clearKeys();
    });
    document.addEventListener("visibilitychange", () => {
      if (
        document.hidden &&
        !modalOpen &&
        !paused &&
        (mode === "town" || (activeKey && mode === activeKey))
      )
        openPauseModal(mode);
    });
  }

  // ---------------- 四季飘落粒子（很淡，不挡视野；季节切换时重建） ----------------
  const SEASON_FX = {
    spring: {
      n: 16,
      cols: ["#ffd1e3", "#ffe9a8", "#d6ecff", "#ffc2d8"],
      a: [0.26, 0.42],
      r: [3.2, 5.2],
      vy: [15, 24],
      sway: [10, 22],
      kind: "petal",
    },
    summer: {
      n: 14,
      cols: ["#a8e06a", "#7fd45a", "#c4ee8a"],
      a: [0.18, 0.3],
      r: [4.5, 7],
      vy: [14, 24],
      sway: [12, 24],
      kind: "leaf",
    },
    autumn: {
      n: 18,
      cols: ["#ffb03d", "#ff8a3d", "#ffd45c", "#e0603a"],
      a: [0.32, 0.5],
      r: [4.5, 7.5],
      vy: [24, 40],
      sway: [16, 32],
      kind: "leaf",
    },
    winter: {
      n: 28,
      cols: ["#ffffff", "#f2f7ff", "#e4eeff"],
      a: [0.45, 0.75],
      r: [1.6, 3.2],
      vy: [22, 38],
      sway: [6, 16],
      kind: "snow",
    },
  };
  const FX_MODES = { title: 1, intro: 1, create: 1, shop: 1, town: 1 };
  const rndRange = (a, b) => a + Math.random() * (b - a);
  function spawnSeasonPart(cfg, W, H, top) {
    const r = rndRange(cfg.r[0], cfg.r[1]);
    return {
      x: Math.random() * W,
      y: top ? -r * 2 - Math.random() * H * 0.18 : Math.random() * H,
      r: r,
      a: rndRange(cfg.a[0], cfg.a[1]),
      col: cfg.cols[(Math.random() * cfg.cols.length) | 0],
      vy: rndRange(cfg.vy[0], cfg.vy[1]),
      sw: rndRange(cfg.sway[0], cfg.sway[1]),
      ph: Math.random() * Math.PI * 2,
      freq: rndRange(0.5, 1.3),
      rot: Math.random() * Math.PI * 2,
      vr: rndRange(-1.2, 1.2),
    };
  }
  function updateSeasonFx(dt) {
    const cv = $("season-fx");
    if (!cv) return;
    if (!seasonCtx) {
      try {
        seasonCtx = cv.getContext("2d");
      } catch (e) {
        seasonCtx = null;
      }
      if (!seasonCtx) return;
    }
    const ctx = seasonCtx,
      W = cv.width,
      H = cv.height;
    if (!FX_MODES[mode]) {
      if (!seasonFxCleared) {
        ctx.clearRect(0, 0, W, H);
        seasonFxCleared = true;
        seasonParts = [];
      }
      return;
    }
    seasonFxCleared = false;
    const s = (Town && Town.season) || "spring";
    const cfg = SEASON_FX[s] || SEASON_FX.spring;
    if (seasonFxSeason !== s || !seasonParts.length) {
      seasonFxSeason = s;
      seasonParts = [];
      for (let i = 0; i < cfg.n; i++)
        seasonParts.push(spawnSeasonPart(cfg, W, H, false));
    }
    ctx.clearRect(0, 0, W, H);
    const t = (seasonFxT += dt);
    for (let i = 0; i < seasonParts.length; i++) {
      const p = seasonParts[i];
      p.y += p.vy * dt;
      p.x += Math.sin(t * p.freq + p.ph) * p.sw * dt;
      p.rot += p.vr * dt;
      if (p.y - p.r * 2 > H) {
        seasonParts[i] = spawnSeasonPart(cfg, W, H, true);
        continue;
      }
      if (p.x < -30) p.x += W + 40;
      else if (p.x > W + 30) p.x -= W + 40;
      ctx.save();
      ctx.globalAlpha = p.a;
      ctx.fillStyle = p.col;
      ctx.translate(p.x, p.y);
      if (cfg.kind !== "snow") ctx.rotate(p.rot);
      ctx.beginPath();
      if (cfg.kind === "snow") ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      else ctx.ellipse(0, 0, p.r * 1.35, p.r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  function resizeSeasonFx(w, h) {
    const cv = $("season-fx");
    if (!cv) return;
    cv.width = Math.max(1, Math.floor(w));
    cv.height = Math.max(1, Math.floor(h));
    seasonParts = [];
    seasonFxSeason = "";
    seasonFxCleared = false;
  }

  // ---------------- 新手导览视频（首次进镇必看；标题 / 入学须知 / 暂停菜单可重看） ----------------
  const TOUR_SEC = 2.4;
  function tourGeo() {
    const lm = {};
    (Town.debug && Town.debug.landmarks ? Town.debug.landmarks() : []).forEach(
      (l) => {
        lm[l.key] = { x: l.x, z: l.z };
      },
    );
    const zn =
      (Town.debug && Town.debug.zoneInfo ? Town.debug.zoneInfo() : {}) || {};
    const an =
      (Town.debug && Town.debug.anchors ? Town.debug.anchors() : {}) || {};
    const a2 =
      (Town.debug && Town.debug.anchors2 ? Town.debug.anchors2() : {}) || {};
    const lay = Town.layout || {
      world: { minX: -90, maxX: 90, minZ: -90, maxZ: 90 },
      plazaR: 12.6,
      ringR: 23.6,
      outerR: 62.5,
      spawn: { x: 0, z: 23.6, yaw: 0 },
    };
    const al = an.lake || {
      cx: -60.5,
      cz: -60.5,
      rx: 8.4,
      rz: 6.3,
      ang: -Math.PI / 4,
    };
    return {
      world: lay.world,
      plazaR: lay.plazaR,
      ringR: lay.ringR,
      outerR: lay.outerR,
      spawn: lay.spawn,
      lm: lm,
      lake: {
        cx: al.cx,
        cz: al.cz,
        rx: al.rx,
        rz: al.rz,
        ang: typeof al.ang === "number" ? al.ang : -Math.PI / 4,
      },
      field: zn.field || { x: 66.5, z: 32.4, rot: 0, hx: 5.0, hz: 3.8 },
      market: zn.market || { x: 12, z: 15 },
      dock: a2.dock || lm.dock || { x: 21.4, z: 51.8 },
    };
  }
  function tourSlides() {
    const geo = tourGeo();
    const lm = geo.lm;
    const hdef = (k) =>
      k === "shop"
        ? TH.shop
        : k === "casino"
          ? TH.casino
          : k === "dealer"
            ? TH.dealer
            : TH.houseByKey[k];
    const B = (k, label) => {
      const h = hdef(k);
      return { x: h.x, z: h.z, r: 5.4, label: label || h.name, color: h.color };
    };
    const lake = geo.lake,
      field = geo.field,
      market = geo.market;
    const ferris = lm.ferris || { x: 0, z: -72.5 },
      carousel = lm.carousel || { x: 52, z: 52 },
      windmill = lm.windmill || { x: 52.5, z: -52.5 };
    const sakura = lm.sakura || { x: -52, z: 52 },
      clock = lm.clock || { x: -72.5, z: 0 },
      coaster = lm.coaster || { x: 74.5, z: 0 };
    const sp = geo.spawn || { x: 0, z: 23.6 };
    return [
      {
        tag: "第 1 镜 · 小镇总览",
        title: "欢迎来到小偷之家",
        color: "#ffc94a",
        dur: 3.4,
        where: "正中央是中央广场，你出生在南门大道（地图下方白色箭头）",
        what: "五栋训练屋围着广场排成一圈：<b>01 闪避</b>、<b>02 反应</b>、<b>03 神射</b>、<b>04 细节</b>、<b>05 记忆</b>。东南边是粉色的 <b>06 小偷衣橱</b>，正北是红色的 <b>07 好运娱乐场</b>，东北偏东新开了绿色的 <b>08 极速汽车 4S 店</b>。小镇整体扩建了一圈：广场外是训练屋环，再往外是外环大道和公园景区。五栋训练屋全部通过、集齐五枚徽章就能毕业！\n\n地图上每个数字就是对应的房子，跟着石板路走很快就能到。",
        marks: [
          { x: 0, z: 0, r: 10.4, label: "中央广场", color: "#ffc94a" },
          { x: sp.x, z: sp.z, r: 4.2, label: "出生点", color: "#7fe0ff" },
        ],
      },
      {
        tag: "第 2 镜 · 五栋训练屋",
        title: "01 闪避训练屋",
        color: "#3f8cff",
        where: "地图左下（西南）· 蓝屋顶 · 编号 01",
        what: "跑酷躲障碍、甩掉身后的警察，撞两次就被抓；沿途金币全归你。进门可以选<b>车站 / 机场 / 商场</b>三个跑酷地点。\n\n<b>车站通关</b>还能拿到「普通渔网」，是偷钓解锁链的第一步。",
        marks: [B("parkour", "01 闪避训练屋")],
      },
      {
        tag: "第 3 镜 · 五栋训练屋",
        title: "02 反应训练屋",
        color: "#ff8a3d",
        where: "地图正左（正西）· 橙屋顶 · 编号 02",
        what: "25 秒内敲中 12 只地鼠，别敲戴警帽的诱饵鼠。\n\n拿到渔网后，这里会开启「鱼竿挑战」：25 秒敲中 20 只地鼠，就能拿到<b>普通鱼竿</b>（9 秒一条鱼）。",
        marks: [B("mole", "02 反应训练屋")],
      },
      {
        tag: "第 4 镜 · 五栋训练屋",
        title: "03 神射训练屋",
        color: "#2fbfa8",
        where: "地图左上（西北）· 青绿屋顶 · 编号 03",
        what: "9 发子弹打爆 9 个气球，打空一发就失败。\n\n通关后免费领取<b>基础小偷黑袋</b>（装 5 个玉米或白菜），之后就能去私人田地偷菜。",
        marks: [B("shoot", "03 神射训练屋")],
      },
      {
        tag: "第 5 镜 · 五栋训练屋",
        title: "04 细节训练屋",
        color: "#a06bff",
        where: "地图右上（东北）· 紫屋顶 · 编号 04",
        what: "每关两幅几乎一样的画，找出 9 处不同；点错扣 3 秒，一共 3 关，时间用完要重来。",
        marks: [B("spot", "04 细节训练屋")],
      },
      {
        tag: "第 6 镜 · 五栋训练屋",
        title: "05 记忆训练屋",
        color: "#f25f8f",
        where: "地图正右（正东）· 粉屋顶 · 编号 05",
        what: "翻开卡片记住图案位置，把相同的配成一对。\n\n<b>6 对、8 对两关通过就算过关</b>；第 3 关 12 对是加赛，赢了<b>额外奖励 50 金币</b>！",
        marks: [B("memory", "05 记忆训练屋")],
      },
      {
        tag: "第 7 镜 · 逛街与装备",
        title: "06 小偷衣橱",
        color: "#e060d8",
        where: "地图右下（东南）· 亮粉屋顶 · 编号 06",
        what: "用金币换新衣服和整套套装，试穿喜欢再买，时尚值越高时尚排行榜越靠前。\n\n切到「装备升级」页签还能升级：中级鱼竿 90 / 高级鱼竿 150，中级黑袋 60 / 高级黑袋 90。",
        marks: [B("shop", "06 小偷衣橱")],
      },
      {
        tag: "第 8 镜 · 夜场娱乐",
        title: "07 好运娱乐场",
        color: "#d9445a",
        dur: 2.8,
        where: "地图正上（正北）· 红屋顶 · 编号 07",
        what: "老虎机（每次 30 金币）、骰宝猜大小 / 押点数、和 AI 单挑德州扑克。\n\n<b>要五栋训练屋全部通关后才开放</b>，并且要把天色切到<b>黄昏或夜晚</b>才营业——白天门口挂着休息牌。",
        marks: [B("casino", "07 好运娱乐场")],
      },
      {
        tag: "第 9 镜 · 装上车轮",
        title: "08 极速汽车 4S 店",
        color: "#2fa84f",
        dur: 3.0,
        where: "地图东北偏东（广场往东北的放射路上）· 绿屋顶 · 编号 08",
        what: "按住 <b>Shift</b> 就能跑步加速；买了车以后按 <b>R</b> 上车 / 下车。\n\n4S 店展厅里能 3D 试驾 3 档<b>自行车</b>（300 / 390 / 500 金币，走路速度的 1.1 倍）、6 档<b>汽车</b>（1000 / 2500 / 3000 / 5000 / 7500 / 9600 金币）和 10000 金币的<b>赤焰超跑</b>（汽车和跑车统一是走路速度的 1.2 倍）。车模小巧，撞到房屋、树木等遮挡物就开不动。买车时可以挑车身皮肤：原厂漆免费，另有流光金、樱花粉、冰川蓝、霓虹赛博、彩虹独角兽等 12 款单独收费，买下后所有车都能换着用。",
        marks: [B("dealer", "08 极速汽车 4S 店")],
      },
      {
        tag: "第 10 镜 · 潜行三件套",
        title: "镜湖偷钓 · 私人田地 · 小商摊",
        color: "#4fc9f4",
        dur: 3.9,
        where: "镜湖禁区在西北角过河；私人田地在东南外环；小商摊在广场东侧",
        what: "① <b>镜湖</b>：自己打开栅栏门，湖边按 F 坐下偷钓。巡警每 <b>3 分钟</b>才来一轮、每次只在湖边待约 <b>10 秒</b>（走来 3 秒、停留 4 秒、走回 3 秒），感叹号亮起赶紧起身，被抓罚 50 金币并没收本次渔获。\n② <b>私人田地</b>：按 F 摘玉米（20 金币）和白菜（15 金币），田主每 10 秒出门巡查，被抓扣 100 金币。\n③ <b>小商摊</b>：把鱼和作物卖钱，金币满 <b>150</b> 才允许交易。\n冬天湖面结冰，不能钓鱼。",
        marks: [
          {
            x: lake.cx,
            z: lake.cz,
            r: 16.5,
            label: "镜湖禁区（西北）",
            color: "#4fc9f4",
          },
          {
            x: field.x,
            z: field.z,
            r: 6.6,
            label: "私人田地（东南）",
            color: "#9fd86a",
          },
          {
            x: market.x,
            z: market.z,
            r: 6.4,
            label: "小商摊（广场东）",
            color: "#ff8a3d",
          },
        ],
      },
      {
        tag: "第 11 镜 · 环镇景点",
        title: "摩天轮 · 旋转木马 · 过山车 · 热气球",
        color: "#ff7a59",
        dur: 3.9,
        where:
          "都在扩建后的外环：北 摩天轮 · 东南 旋转木马 · 东北 风车花田 · 西南 樱花林 · 西 钟楼 · 东 过山车 · 南门东侧 热气球",
        what: "走到金色光环按 <b>F</b> 乘坐：摩天轮看全镇、旋转木马挑匹木马转圈、风车花田和樱花林拍照、星月钟楼下看时间。\n\n<b>过山车</b>又大又显眼，乘坐时用第三视角追尾镜头，能看到自己坐在小火车里俯冲；<b>热气球</b>能邀请排行榜上的学员一起飞。所有设施中途都能按 F / ESC 随时下来，乘坐时<b>不切换音乐</b>。",
        marks: [
          {
            x: ferris.x,
            z: ferris.z,
            r: 7.6,
            label: "摩天轮",
            color: "#8fa8ff",
          },
          {
            x: coaster.x,
            z: coaster.z,
            r: 6.8,
            label: "过山车",
            color: "#ff5a5f",
          },
          {
            x: carousel.x,
            z: carousel.z,
            r: 6.6,
            label: "旋转木马",
            color: "#ff8fb3",
          },
          {
            x: geo.dock.x,
            z: geo.dock.z,
            r: 5.0,
            label: "热气球",
            color: "#ff7a59",
          },
          {
            x: windmill.x,
            z: windmill.z,
            r: 5.4,
            label: "风车花田",
            color: "#ffd45c",
          },
          {
            x: sakura.x,
            z: sakura.z,
            r: 5.4,
            label: "樱花林",
            color: "#ffa8cf",
          },
          { x: clock.x, z: clock.z, r: 5.0, label: "钟楼", color: "#a9b8ff" },
        ],
      },
      {
        tag: "第 12 镜 · 操作与四季",
        title: "怎么走 · 怎么看 · 四季变化",
        color: "#ffe08a",
        dur: 4.2,
        where: "任何地方都适用",
        what: "「晃动鼠标」或「触控板双指滑动」就能环视，不用点击；单击画面定格视角，再单击恢复。\n\n<b>每 3 分钟换一次季节</b>：春绿树粉花、夏浓荫绿叶、秋金黄落叶、冬白雪皑皑——季节变化时屏幕会飘起很淡的花瓣 / 树叶 / 落叶 / 雪花，冬天镜湖结冰不能钓鱼。",
        keys: "<kbd>WASD</kbd><kbd>方向键 走动</kbd><kbd>Shift 跑步</kbd><kbd>R 上车 / 下车</kbd><kbd>晃鼠标 / 双指 环视</kbd><kbd>单击 定格</kbd><kbd>V 第一 / 第三视角</kbd><kbd>F 互动</kbd><kbd>ESC 暂停 / 下来</kbd><kbd>M 音乐</kbd>",
        marks: [
          { x: sp.x, z: sp.z, r: 4.2, label: "从这出发", color: "#ffe08a" },
        ],
      },
    ];
  }
  function tourHtml() {
    return `<div class="tour-top">
        <span class="tour-rec"><i></i>REC</span>
        <b>新手导览视频 · 小偷之家</b>
        <span class="tour-count" id="tour-count">剩余 32 秒</span>
      </div>
      <div class="tour-stage">
        <canvas id="tour-map" class="tour-map" width="420" height="420" aria-label="小镇导览地图"></canvas>
        <div class="tour-info">
          <div class="tour-pill" id="tour-pill" style="--tc:#ffc94a">第 1 镜</div>
          <h2 id="tour-title"></h2>
          <div class="tour-where" id="tour-where"></div>
          <div class="tour-what" id="tour-what"></div>
          <div class="tour-keys" id="tour-keys"></div>
        </div>
      </div>
      <div class="tour-bar"><div class="tour-fill" id="tour-fill"></div></div>
      <div class="tour-dots" id="tour-dots"></div>
      <div class="tour-actions">
        <span class="tour-note" id="tour-note"></span>
        <button class="btn btn-ghost" id="tour-pause" data-act="tour-pause" type="button">暂停一下</button>
        <button class="btn btn-primary btn-lg" id="tour-finish" data-act="tour-finish" type="button" hidden>开始探索小镇</button>
      </div>`;
  }
  function tourElapsed() {
    if (!tour) return 0;
    if (tour.done) return tour.total;
    let e = 0;
    for (let i = 0; i < tour.idx; i++) e += tour.slides[i].dur || TOUR_SEC;
    return Math.min(
      tour.total,
      e + Math.min(tour.t, tour.slides[tour.idx].dur || TOUR_SEC),
    );
  }
  function startTutorial(auto) {
    if (modalOpen && modalKind === "tutorial") return;
    const pauseBefore = paused;
    paused = true;
    padVelX = 0;
    padVelY = 0;
    Town.clearKeys();
    const slides = tourSlides();
    let total = 0;
    slides.forEach((s) => {
      total += s.dur || TOUR_SEC;
    });
    // 新手导览强制完整观看，不提供跳过；但随时可以暂停，认真看完当前这一镜
    tour = {
      slides: slides,
      idx: 0,
      t: 0,
      total: total,
      done: false,
      animT: 0,
      pauseBefore: pauseBefore,
      canSkip: false,
      paused: false,
      geo: tourGeo(),
      ctx: null,
    };
    showModal(tourHtml(), "tour", "tutorial", null);
    const cv = $("tour-map");
    if (cv) {
      cv.width = 420;
      cv.height = 420;
      tour.ctx = cv.getContext("2d");
    }
    renderTourFrame();
    Sfx.door();
    updateLockUi();
  }
  function renderTourFrame() {
    if (!tour) return;
    const i = tour.idx,
      s = tour.slides[i],
      total = tour.total;
    const elapsed = tourElapsed(),
      prog = total > 0 ? TH.clamp(elapsed / total, 0, 1) : 0;
    const remain = Math.max(0, Math.ceil(total - elapsed));
    const pill = $("tour-pill"),
      title = $("tour-title"),
      where = $("tour-where"),
      what = $("tour-what"),
      keysEl = $("tour-keys");
    const count = $("tour-count"),
      fill = $("tour-fill"),
      dots = $("tour-dots"),
      pbtn = $("tour-pause"),
      fin = $("tour-finish"),
      note = $("tour-note");
    setUiText(pill, s.tag);
    if (pill) pill.style.setProperty("--tc", s.color || "#ffc94a");
    setUiText(title, s.title);
    if (where) {
      const h = "<b>在哪：</b>" + s.where;
      if (where.dataset.h !== h) {
        where.dataset.h = h;
        where.innerHTML = h;
      }
    }
    if (what) {
      const h = String(s.what || "").replace(/\n/g, "<br>");
      if (what.dataset.h !== h) {
        what.dataset.h = h;
        what.innerHTML = h;
      }
    }
    if (keysEl) {
      if (keysEl.dataset.h !== s.keys) {
        keysEl.dataset.h = s.keys || "";
        keysEl.innerHTML = s.keys || "";
      }
    }
    setUiText(
      count,
      tour.done
        ? "播放完毕"
        : tour.paused
          ? "已暂停 · 第 " + (i + 1) + " / " + tour.slides.length + " 镜"
          : "剩余 " + remain + " 秒",
    );
    if (fill) fill.style.width = (prog * 100).toFixed(1) + "%";
    if (dots) {
      if (dots.children.length !== tour.slides.length)
        dots.innerHTML = tour.slides.map(() => "<i></i>").join("");
      for (let k = 0; k < dots.children.length; k++) {
        const cls = tour.done || k < i ? "done" : k === i ? "on" : "";
        if (dots.children[k].className !== cls)
          dots.children[k].className = cls;
      }
    }
    if (pbtn) {
      if (pbtn.hidden !== !!tour.done) pbtn.hidden = !!tour.done;
      setUiText(pbtn, tour.paused ? "继续播放" : "暂停一下");
    }
    if (fin) {
      if (fin.hidden === tour.done) fin.hidden = !tour.done;
      setUiText(
        fin,
        mode === "town"
          ? tour.pauseBefore
            ? "继续探索"
            : "开始探索小镇"
          : mode === "title"
            ? "回到标题"
            : mode === "intro"
              ? "继续登记"
              : "继续",
      );
    }
    setUiText(
      note,
      tour.done
        ? "看完啦！点右边按钮关闭导览。"
        : tour.paused
          ? "已暂停，可以慢慢看这一镜，看完点「继续播放」。"
          : "新手导览要完整看完；想认真看这一镜，随时点「暂停一下」。",
    );
    if (tour.ctx) drawTourMap(tour.ctx, 420, 420, s, tour.animT, tour.geo);
  }
  function stepTour(dt) {
    if (!tour) return;
    tour.animT += dt;
    if (!tour.done && !tour.paused) {
      tour.t += dt;
      const s = tour.slides[tour.idx];
      if (tour.t >= (s.dur || TOUR_SEC)) {
        if (tour.idx < tour.slides.length - 1) {
          tour.idx++;
          tour.t = 0;
          Sfx.flip();
        } else {
          tour.t = 0;
          tour.done = true;
          Sfx.levelUp();
        }
      }
    }
    renderTourFrame();
  }
  function finishTutorial(skipped) {
    const t = tour;
    tour = null;
    tutorialSeen = true;
    saveGame();
    const pb = t ? t.pauseBefore : false;
    closeModal();
    paused = mode === "town" ? false : pb;
    Town.clearKeys();
    updateLockUi();
    if (skipped) Sfx.back();
    else Sfx.ok();
    if (mode === "town") {
      showFreeHint(9000);
      // 首次进镇：导览一结束就告诉新手「训练之外还有三处好玩的」，看完再给下一站指引
      if (!perkCardSeen) openPerkCard();
      else if (!skipped && !showGoalToast())
        showToast("导览看完了，开始探索小镇吧！", 2200);
    }
  }
  // ---------------- 开局玩法预告卡片（只显示一次） ----------------
  // 文案都按「实际解锁条件」写：只有赌场要五枚徽章，偷菜 / 偷钓更早就能玩
  function perkCardHtml() {
    const rows = [
      [
        "crop",
        "#9fd86a",
        "偷菜 · 私人田地",
        "通关 03 神射训练屋就能领到小偷黑袋，去东南边的私人田地拔玉米和白菜，小心田主巡查。",
      ],
      [
        "fish",
        "#4fc9f4",
        "偷钓 · 镜湖",
        "01 闪避训练屋选车站场景通关拿渔网，再到 02 反应训练屋 25 秒敲中 20 只地鼠换鱼竿，就能去西北镜湖坐下偷偷钓鱼。",
      ],
      [
        "dice",
        "#ff8a3d",
        "赌场 · 好运娱乐场",
        "五栋训练屋全部通关，再把右上角「天色」切到黄昏或夜晚才开门：老虎机、骰宝、和 AI 玩德州扑克。",
      ],
    ];
    const list = rows
      .map(
        (r) =>
          `<div class="perk-row"><span class="perk-ico" style="--c:${r[1]}">${TH.iconImg(r[0], null, 30)}</span><div><b>${r[2]}</b><small>${r[3]}</small></div></div>`,
      )
      .join("");
    return `<div class="perk-scroll">
        <div class="modal-head">
          <div class="modal-badge">${TH.iconImg("map", null, 36)}</div>
          <div>
            <div class="modal-kicker">小镇玩法预告</div>
            <h2>训练之外，还有三处好玩的</h2>
          </div>
        </div>
        <div class="perk-list">${list}</div>
      </div>
      <div class="modal-actions center">
        <button class="btn btn-primary btn-lg" data-act="perk-ok" type="button">知道了，先去训练</button>
      </div>`;
  }
  function openPerkCard() {
    paused = true;
    padVelX = 0;
    padVelY = 0;
    Town.clearKeys();
    // ESC 等同点「知道了」，避免习惯按 ESC 的人卡在这里
    showModal(perkCardHtml(), "perk", "spot", () => modalAction("perk-ok"));
    exitLock();
    updateLockUi();
  }
  function drawTourMap(ctx, W, H, slide, animT, geo) {
    const pad = 12;
    const world = geo.world || { minX: -90, maxX: 90, minZ: -90, maxZ: 90 };
    const cx0 = (world.minX + world.maxX) / 2,
      cz0 = (world.minZ + world.maxZ) / 2;
    const span = Math.max(world.maxX - world.minX, world.maxZ - world.minZ);
    const s = (Math.min(W, H) - pad * 2) / span;
    const mx = (x) => W / 2 + (x - cx0) * s,
      mz = (z) => H / 2 + (z - cz0) * s;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#1d1840");
    bg.addColorStop(1, "#141031");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#234a3e";
    ctx.fillRect(
      mx(world.minX),
      mz(world.minZ),
      (world.maxX - world.minX) * s,
      (world.maxZ - world.minZ) * s,
    );
    ctx.strokeStyle = "#c99a5a";
    ctx.lineWidth = 2;
    ctx.strokeRect(
      mx(world.minX),
      mz(world.minZ),
      (world.maxX - world.minX) * s,
      (world.maxZ - world.minZ) * s,
    );
    const ringR = geo.ringR || 23.6,
      outerR = geo.outerR || 62.5,
      plazaR = geo.plazaR || 12.6;
    ctx.strokeStyle = "rgba(255,235,200,.3)";
    ctx.lineWidth = Math.max(2, 3.4 * s);
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), ringR * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,235,200,.24)";
    ctx.lineWidth = Math.max(2, 3.0 * s);
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), outerR * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,235,200,.26)";
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(mx(0), mz(world.maxZ));
    ctx.lineTo(mx(0), mz(plazaR));
    ctx.stroke();
    ctx.lineWidth = 1.9 * s;
    TH.buildings.forEach((h) => {
      ctx.beginPath();
      ctx.moveTo(mx(0), mz(0));
      ctx.lineTo(mx(h.x), mz(h.z));
      ctx.stroke();
    });
    ctx.strokeStyle = "rgba(255,235,200,.2)";
    ctx.lineWidth = 1.7 * s;
    [45, 135, 225, 315].forEach((deg) => {
      const a = (deg * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(mx(Math.cos(a) * ringR), mz(Math.sin(a) * ringR));
      ctx.lineTo(mx(Math.cos(a) * outerR), mz(Math.sin(a) * outerR));
      ctx.stroke();
    });
    ctx.fillStyle = "#6a588c";
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), plazaR * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd45c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), plazaR * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#4fc9f4";
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffc94a";
    ctx.beginPath();
    ctx.arc(mx(0), mz(0), 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
    const lk = geo.lake;
    ctx.save();
    ctx.translate(mx(lk.cx), mz(lk.cz));
    ctx.rotate(-(lk.ang || 0));
    ctx.fillStyle = "#3fa6dd";
    ctx.beginPath();
    ctx.ellipse(0, 0, lk.rx * s, lk.rz * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff7a59";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 0, (lk.rx + 6.2) * s, (lk.rz + 5.4) * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    const fd = geo.field;
    ctx.save();
    ctx.translate(mx(fd.x), mz(fd.z));
    ctx.rotate(-(fd.rot || 0));
    ctx.fillStyle = "#7a5a3a";
    ctx.fillRect(-fd.hx * s, -fd.hz * s, fd.hx * 2 * s, fd.hz * 2 * s);
    ctx.fillStyle = "#9fd86a";
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        ctx.fillRect(
          (-3.0 + c * 2.5) * s,
          (-2.2 + r * 2.2) * s,
          1.5 * s,
          1.0 * s,
        );
    ctx.restore();
    const mk = geo.market;
    ctx.fillStyle = "#ff8a3d";
    ctx.strokeStyle = "#fff4dc";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mx(mk.x), mz(mk.z), Math.max(3, 1.8 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const lm = geo.lm || {};
    const fer = lm.ferris || { x: 0, z: -58 },
      car = lm.carousel || { x: 41.5, z: 41.5 },
      win = lm.windmill || { x: 42, z: -42 };
    const sak = lm.sakura || { x: -41.5, z: 41.5 },
      clk = lm.clock || { x: -58, z: 0 },
      coa = lm.coaster || { x: 59.5, z: 0 };
    ctx.strokeStyle = "#8fa8ff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(mx(fer.x), mz(fer.z), 3.6 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffd45c";
    ctx.beginPath();
    ctx.arc(mx(fer.x), mz(fer.z), 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff8fb3";
    ctx.beginPath();
    ctx.arc(mx(car.x), mz(car.z), 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff4dc";
    ctx.beginPath();
    ctx.arc(mx(car.x), mz(car.z), 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd45c";
    ctx.beginPath();
    ctx.moveTo(mx(win.x), mz(win.z) - 3.8 * s);
    ctx.lineTo(mx(win.x) + 3.3 * s, mz(win.z) + 2.6 * s);
    ctx.lineTo(mx(win.x) - 3.3 * s, mz(win.z) + 2.6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffa8cf";
    [
      [sak.x, sak.z],
      [sak.x - 3.4, sak.z - 3.4],
      [sak.x + 3.4, sak.z + 3.4],
    ].forEach((p) => {
      ctx.beginPath();
      ctx.arc(mx(p[0]), mz(p[1]), 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "#8fa8ff";
    ctx.fillRect(mx(clk.x) - 2.4 * s, mz(clk.z) - 2.4 * s, 4.8 * s, 4.8 * s);
    ctx.fillStyle = "#fff4dc";
    ctx.beginPath();
    ctx.arc(mx(clk.x), mz(clk.z), 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff5a5f";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(mx(coa.x), mz(coa.z), 6.2 * s, 18.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ff7a59";
    ctx.strokeStyle = "#fff4dc";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mx(geo.dock.x), mz(geo.dock.z), 2.0 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    TH.buildings.forEach((d) => {
      ctx.save();
      ctx.translate(mx(d.x), mz(d.z));
      ctx.rotate(-d.rot);
      const w = 8.4 * s,
        hh = 6.0 * s;
      ctx.fillStyle = d.color;
      ctx.strokeStyle = "#fff4dc";
      ctx.lineWidth = 1.5;
      ctx.fillRect(-w / 2, -hh / 2, w, hh);
      ctx.strokeRect(-w / 2, -hh / 2, w, hh);
      ctx.fillStyle = "#fff8e4";
      ctx.font =
        "900 " + Math.round(W * 0.064) + 'px "Arial Black", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(d.id), 0, 0.5);
      ctx.restore();
    });
    const sp = geo.spawn || { x: 0, z: 23.6, yaw: 0 };
    ctx.save();
    ctx.translate(mx(sp.x), mz(sp.z));
    ctx.rotate(-(sp.yaw || 0));
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#1b1730";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 5.5);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-5.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    const pulse = 0.5 + 0.5 * Math.sin(animT * 5.2);
    (slide.marks || []).forEach((m) => {
      const x = mx(m.x),
        y = mz(m.z),
        rp = Math.max(10, m.r * s) + 3 + pulse * 5;
      const col = m.color || slide.color || "#ffc94a";
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.95 - pulse * 0.35;
      ctx.beginPath();
      ctx.arc(x, y, rp, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.22 + pulse * 0.18;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, rp, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (m.label) {
        ctx.font = '900 12px "PingFang SC","Microsoft YaHei",sans-serif';
        const tw = ctx.measureText(m.label).width;
        const below = y < 68;
        const ly = below ? y + rp + 15 : y - rp - 10;
        const lx = TH.clamp(x, tw / 2 + 24, W - tw / 2 - 8);
        const bx = lx - tw / 2 - 7,
          by = ly - 10,
          bw = tw + 14,
          bh = 20;
        ctx.fillStyle = "rgba(16,12,40,.88)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 7);
        else ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = "#fff4dc";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(m.label, lx, ly + 0.5);
      }
    });
  }

  // ---------------- 主循环 ----------------
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - lastFrame) / 1000;
    lastFrame = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.05);
    frameCount++;
    if (window.Bgm) {
      let sc = bgmSceneNow();
      if (mode === "town" && Town.ride) {
        // 乘坐过山车 / 摩天轮 / 旋转木马 / 热气球时锁定当前音乐，不切歌
        if (!bgmRideScene)
          bgmRideScene = (Bgm.status && Bgm.status().scene) || sc;
        sc = bgmRideScene;
      } else bgmRideScene = "";
      Bgm.setScene(sc);
    }
    updateSeasonFx(dt);
    if (tour && modalOpen && modalKind === "tutorial") stepTour(dt);
    const blocked = modalOpen || paused;
    switch (mode) {
      case "title":
      case "intro":
        Town.updateTitle(dt);
        Town.render();
        break;
      case "create":
        AvatarStage.update(dt);
        AvatarStage.render();
        break;
      case "shop":
        AvatarStage.update(dt);
        AvatarStage.render();
        break;
      case "dealer":
        if (Town.vehicleStage) {
          Town.vehicleStage.update(dt);
          Town.vehicleStage.render();
        }
        break;
      case "town":
        if (!blocked) {
          stepPadLook(dt);
          stepLook(dt);
          Town.update(dt);
        }
        if (window.TH && TH.World) TH.World.update(dt);
        Town.render();
        if (!blocked) updateTownHud();
        updateLockUi();
        break;
      case "parkour":
        if (!blocked) Parkour.update(dt);
        Parkour.render();
        if (!blocked) updateParkourHud(dt);
        break;
      case "mole":
        if (!blocked) Mole.update(dt);
        Mole.render();
        if (!blocked) updateMoleHud();
        break;
      case "shoot":
        if (!blocked) {
          stepPadLook(dt);
          stepLook(dt);
          Shoot.update(dt);
        }
        Shoot.render();
        if (!blocked) updateShootHud();
        updateLockUi();
        break;
      case "spot":
        if (!blocked) {
          Spot.update(dt);
          updateSpotHud(dt);
        }
        break;
      case "memory":
        if (!blocked) {
          Memory.update(dt);
          updateMemoryHud();
        }
        break;
      case "casino":
        break;
      default:
        break;
    }
    const cf = $("coaster-fx");
    if (cf) {
      const on =
        mode === "town" &&
        !!Town.ride &&
        Town.ride.type === "coaster" &&
        !paused &&
        !modalOpen;
      if (cf.classList.contains("on") !== on) cf.classList.toggle("on", on);
    }
  }

  // 软件渲染（SwiftShader / llvmpipe 等）自动进入低画质：降低渲染分辨率并关闭毛玻璃，保证可玩
  let lowFx = false;
  function pixelRatioNow() {
    return Math.min(window.devicePixelRatio || 1, lowFx ? 0.625 : 2);
  }
  function detectSoftwareGL(gl) {
    try {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const name = String(
        ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER) || "",
      );
      return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch (e) {
      return false;
    }
  }
  function onResize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    if (!renderer) return;
    renderer.setPixelRatio(pixelRatioNow());
    renderer.setSize(w, h, false);
    Town.resize(w, h);
    AvatarStage.resize(w, h);
    Parkour.resize(w, h);
    Mole.resize(w, h);
    Shoot.resize(w, h);
    resizeSeasonFx(w, h);
  }

  // ---------------- 启动 ----------------
  function boot() {
    canvas = $("scene");
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch (err) {
      $("fatal").classList.remove("hidden");
      console.error("WebGL init failed", err);
      return;
    }
    lowFx = detectSoftwareGL(renderer.getContext());
    if (lowFx) document.body.classList.add("lowfx");
    renderer.setPixelRatio(pixelRatioNow());
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ("outputEncoding" in renderer)
      renderer.outputEncoding = THREE.sRGBEncoding;

    loadSave();
    buildStaticUI();
    if (window.Bgm) Bgm.init({ enabled: musicOn });
    updateMusicUi();
    Town.init(renderer);
    if (Town.restoreSeason) Town.restoreSeason(savedSeason, savedSeasonT);
    if (Town.setSkyMode) Town.setSkyMode(skyMode);
    if (Town.setPet) Town.setPet(petOn);
    syncRod();
    syncVehicle();
    syncBagUi();
    updateTownTogglesUi();
    AvatarStage.init(renderer);
    if (Town.vehicleStage) Town.vehicleStage.init(renderer);
    Parkour.init(renderer);
    Mole.init(renderer);
    Shoot.init(renderer);
    Spot.init();
    Memory.init();
    if (window.TH && TH.Casino) TH.Casino.init();
    wireCallbacks();
    wireUI();
    if (window.TH && TH.Leaderboard) {
      TH.Leaderboard.onUpdate(() => {
        updateBoardLive();
      });
      TH.Leaderboard.start(playerId);
      setTimeout(() => {
        queueSync();
      }, 700);
    }
    if (window.TH && TH.World) {
      TH.World.onUpdate(() => {
        updateOnlineUi();
      });
      TH.World.start(profileForBoard());
    }
    if (TH.OutfitThumbs)
      setTimeout(() => {
        TH.OutfitThumbs.ensure(TH.avatarOptions.outfits.map((o) => o.id));
      }, 900);
    onResize();
    window.addEventListener("resize", onResize);
    goTitle();
    requestAnimationFrame((t) => {
      lastFrame = t;
      requestAnimationFrame(frame);
    });
  }

  // ---------------- 调试接口 ----------------
  TH.Game = {
    get mode() {
      return mode;
    },
    get paused() {
      return paused;
    },
    get modalOpen() {
      return modalOpen;
    },
    get modalKind() {
      return modalKind;
    },
    get activeKey() {
      return activeKey;
    },
    get avatar() {
      return Object.assign({}, avatarCfg);
    },
    get completed() {
      return Array.from(completed);
    },
    get lockUnsupported() {
      return lockUnsupported;
    },
    get coins() {
      return coins;
    },
    get owned() {
      return Array.from(owned);
    },
    get fashion() {
      return currentFashion();
    },
    get parkourTheme() {
      return parkourTheme;
    },
    get playerId() {
      return playerId;
    },
    get playerName() {
      return playerName;
    },
    get lookMode() {
      return lookMode;
    },
    get padLike() {
      return isPadLike();
    },
    get viewFrozen() {
      return viewFrozen;
    },
    get skyMode() {
      return skyMode;
    },
    get petOn() {
      return petOn;
    },
    get musicOn() {
      return musicOn;
    },
    get viewMode() {
      return viewMode;
    },
    get lowFx() {
      return lowFx;
    },
    debug: {
      goTitle,
      goCreate,
      goIntro,
      goTown: enterTownFresh,
      submitIntro,
      setName(n) {
        playerName = sanitizeName(n);
        saveGame();
        queueSync();
        updateTitleUI();
        return playerName;
      },
      getProfile() {
        return profileForBoard();
      },
      openBoard() {
        openLeaderboard();
      },
      closeBoard() {
        modalAction("close-board");
      },
      boardState() {
        const st = boardStateSafe(),
          d = boardRowsData();
        return {
          online: d.online,
          connected: d.connected,
          total: d.total,
          tab: d.tab,
          you: st.you,
          youShown: d.you,
          rows: d.rows.map((r) => ({
            rank: r.rank,
            playerId: r.playerId,
            name: r.name,
            coins: r.coins,
            asset: r.asset,
            vehicles: r.vehicles || [],
            gear: r.gear || [],
            carVal: r.carVal || 0,
            gearVal: r.gearVal || 0,
            fashion: r.fashion,
            completed: r.completed,
            me: r.playerId === playerId,
          })),
          myRankText: (function () {
            const el = $("board-myrank");
            return el ? el.textContent : "";
          })(),
          title: (function () {
            const el = $("modal .board-title h2");
            return el ? el.textContent : "";
          })(),
        };
      },
      boardTab(tab) {
        boardTab = normBoardTab(tab);
        if (modalOpen && modalKind === "board") {
          showModal(boardHtml(), "board", "board", () => closeBoardModal());
          updateLockUi();
        }
        return boardTab;
      },
      coinRule(key, ok, stats) {
        return trainingCoins(key, ok, stats);
      },
      simulateWin(key, stats) {
        handleTrainingWin(key, stats || {});
        return { coins, modalKind };
      },
      simulateFail(key, info) {
        handleTrainingFail(key, info || {});
        return { coins, modalKind };
      },
      enterHouse(id) {
        if (id === 6 || id === "shop") {
          openShop(TH.shop);
          return;
        }
        if (id === 7 || id === "casino") {
          openCasino(TH.casino);
          return;
        }
        if (id === 8 || id === "dealer") {
          openDealer(TH.dealer);
          return;
        }
        const h = TH.houses.find((x) => x.id === id);
        if (h) openHouseModal(h);
      },
      openCasino() {
        openCasino(TH.casino);
      },
      closeCasino() {
        closeCasino();
      },
      casinoState() {
        return window.TH && TH.Casino && TH.Casino.state
          ? TH.Casino.state()
          : null;
      },
      viewState() {
        const vb = $("town-view-btn");
        return {
          viewMode,
          btn: vb ? vb.textContent : "",
          btnOn: vb ? vb.classList.contains("on") : null,
          town: Town.debug.viewState(),
          saved: (function () {
            try {
              return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")
                .viewMode;
            } catch (e) {
              return null;
            }
          })(),
        };
      },
      setViewMode(m) {
        return setViewMode(m);
      },
      toggleView() {
        return toggleViewMode();
      },
      spotState() {
        const ab = $("town-action-btn"),
          s = Town.nearestSpot,
          r = Town.ride;
        return {
          near: s
            ? { id: s.id, name: s.name, label: s.label, x: s.x, z: s.z }
            : null,
          btnHidden: ab ? ab.classList.contains("hidden") : null,
          btnText: ab ? ab.textContent : "",
          btnDisabled: ab ? !!ab.disabled : null,
          ride: r,
          spots: Town.spots,
        };
      },
      teleportToSpot(id) {
        const s = Town.spots.find((x) => x.id === id);
        if (!s) return null;
        if (modalOpen) modalAction("close-ride-modal");
        if (Town.ride) Town.endRide();
        if (mode !== "town") enterTownFresh();
        Town.debug.teleport(s.x, s.z, 0);
        return { x: s.x, z: s.z };
      },
      startRide(type, opts) {
        return Town.startRide(type, opts || {});
      },
      endRide() {
        Town.endRide();
      },
      rideState() {
        return {
          ride: Town.ride,
          town: Town.debug.viewState(),
          btn: $("town-action-btn") ? $("town-action-btn").textContent : "",
        };
      },
      endRideEarly() {
        return endRideEarly();
      },
      setProgress(o) {
        o = o || {};
        if (typeof o.net === "boolean") net = o.net;
        if (Number.isFinite(o.rod))
          rod = Math.max(0, Math.min(3, Math.floor(o.rod)));
        if (Number.isFinite(o.bag))
          bag = Math.max(0, Math.min(3, Math.floor(o.bag)));
        syncRod();
        syncBagUi();
        saveGame();
        return {
          net: net,
          rod: rod,
          bag: bag,
          fishSec: Town.lakeState ? Town.lakeState().fishSec : null,
        };
      },
      gearState() {
        const ls = Town.lakeState ? Town.lakeState() : null;
        return {
          net: net,
          rod: rod,
          bag: bag,
          rodName: RODS[rod].name,
          rodSec: RODS[rod].sec,
          bagName: BAGS[bag].name,
          bagCap: BAGS[bag].cap,
          fishSec: ls ? ls.fishSec : null,
          coins: coins,
        };
      },
      stockState() {
        const s = stockSummary();
        return {
          coins: coins,
          fishStock: Object.assign({}, fishStock),
          cropStock: Object.assign({}, cropStock),
          loot: Object.assign({}, loot),
          fishTrip: fishTripIds.slice(),
          totals: s,
          marketMin: MARKET_MIN,
        };
      },
      setStock(fish, crops) {
        fishStock = {};
        cropStock = {};
        if (fish && typeof fish === "object")
          FISH.forEach((f) => {
            const n = Math.floor(Number(fish[f.id]) || 0);
            if (n > 0) fishStock[f.id] = n;
          });
        if (crops && typeof crops === "object")
          CROPS.forEach((c) => {
            const n = Math.floor(Number(crops[c.id]) || 0);
            if (n > 0) cropStock[c.id] = n;
          });
        saveGame();
        return stockSummary();
      },
      setLoot(o) {
        loot = { corn: 0, cabbage: 0 };
        if (o && typeof o === "object")
          CROPS.forEach((c) => {
            loot[c.id] = Math.max(0, Math.floor(Number(o[c.id]) || 0));
          });
        syncBagUi();
        saveGame();
        return Object.assign({}, loot);
      },
      setNextFish(id) {
        nextFish = id && fishById(id) ? id : null;
        return nextFish;
      },
      fishTable() {
        return FISH.map((f) => ({
          id: f.id,
          name: f.name,
          price: f.price,
          w: f.w,
        }));
      },
      rodTable() {
        return RODS.map((r) => Object.assign({}, r));
      },
      bagTable() {
        return BAGS.map((b) => Object.assign({}, b));
      },
      pickFish() {
        return pickFish();
      },
      openMarket() {
        openMarket();
        return { modalOpen: modalOpen, modalKind: modalKind };
      },
      marketAction(kind) {
        modalAction("market-sell", { kind: kind || "all" });
        return {
          coins: coins,
          stock: stockSummary(),
          modalOpen: modalOpen,
          modalKind: modalKind,
        };
      },
      closeMarket() {
        modalAction("close-market");
        return { modalOpen: modalOpen };
      },
      gearBuy(kind, tier) {
        const r = buyGear(kind, tier);
        if (mode === "shop") renderShop();
        updateWalletUi();
        updateTitleUI();
        return r;
      },
      setSky(m) {
        if (SKY_ORDER.indexOf(m) < 0) return skyMode;
        skyMode = m;
        saveGame();
        if (Town.setSkyMode) Town.setSkyMode(skyMode);
        if (Town.unblockHouse) Town.unblockHouse(TH.casino.id);
        updateTownTogglesUi();
        return skyMode;
      },
      uiState() {
        const ta = $("town-activity"),
          la = $("lake-alert");
        const btn = $("town-action-btn");
        return {
          activity: ta
            ? {
                hidden: ta.classList.contains("hidden"),
                kind: ta.dataset.kind,
                title: $("ta-title") ? $("ta-title").textContent : "",
                sub: $("ta-sub") ? $("ta-sub").textContent : "",
                fill: $("ta-fill") ? $("ta-fill").style.width : "",
                alert: ta.classList.contains("alert"),
              }
            : null,
          lakeAlert: la
            ? {
                hidden: la.classList.contains("hidden"),
                kind: la.dataset.kind,
                title: $("lake-alert-title")
                  ? $("lake-alert-title").textContent
                  : "",
                text: $("lake-alert-text")
                  ? $("lake-alert-text").textContent
                  : "",
              }
            : null,
          actionBtn: btn
            ? {
                hidden: btn.classList.contains("hidden"),
                text: btn.textContent,
                disabled: !!btn.disabled,
              }
            : null,
          toast: $("toast") ? $("toast").textContent : "",
        };
      },
      modalState() {
        const m = $("modal");
        return {
          open: modalOpen,
          kind: modalKind,
          cls: m ? m.className : "",
          title:
            m && m.querySelector("h2") ? m.querySelector("h2").textContent : "",
          rows: m
            ? TH.$$("#modal .result-row").map((el) => ({
                cls: el.className,
                small: el.querySelector("small")
                  ? el.querySelector("small").textContent
                  : "",
                b: el.querySelector("b")
                  ? el.querySelector("b").textContent
                  : "",
              }))
            : [],
          buttons: m
            ? TH.$$("#modal [data-act]").map((el) => ({
                act: el.dataset.act,
                text: el.textContent.trim(),
                disabled: !!el.disabled,
                cls: el.className,
              }))
            : [],
        };
      },
      balloonChoices() {
        return balloonCandidates().map((c) => ({
          id: c.id,
          name: c.name,
          demo: c.demo,
          coins: c.coins,
        }));
      },
      startTraining(key) {
        const h = TH.houseByKey[key];
        if (h) startTraining(h);
      },
      teleportToHouse(id) {
        const h = TH.buildings.find((x) => x.id === id);
        if (!h) return null;
        if (modalOpen) modalAction("skip-house");
        if (mode !== "town") enterTownFromHouse(h);
        Town.debug.goToHouse(id);
        Town.debug.clearBlock();
        const st = Town.debug.getState();
        Town.setSpawn(st.px, st.pz, st.yaw);
        return { px: st.px, pz: st.pz };
      },
      townState() {
        return {
          town: Town.debug.getState(),
          nearest: Town.nearest,
          mode,
          paused,
          modalOpen,
          completed: Array.from(completed),
          coins,
          fashion: currentFashion(),
          parkourTheme,
          petOn,
          skyMode,
          viewMode,
          ride: Town.ride,
          spot: Town.nearestSpot ? Town.nearestSpot.id : null,
          sky: Town.skyState ? Town.skyState() : null,
        };
      },
      padState() {
        return { vx: padVelX, vy: padVelY };
      },
      openGuide() {
        openGuideModal();
      },
      closeGuide() {
        modalAction("guide-ok");
      },
      guideState() {
        const m = $("modal");
        return {
          open: modalOpen,
          kind: modalKind,
          cls: m ? m.className : "",
          h2:
            m && m.querySelector("h2") ? m.querySelector("h2").textContent : "",
          houses: m ? m.querySelectorAll(".g-house").length : 0,
          keys: m ? m.querySelectorAll(".g-key").length : 0,
          mode,
          introHidden: $("intro-screen")
            ? $("intro-screen").classList.contains("hidden")
            : null,
          canScroll: m
            ? m.querySelector(".guide-body")
              ? m.querySelector(".guide-body").scrollHeight >
                m.querySelector(".guide-body").clientHeight + 2
              : false
            : false,
        };
      },
      casinoLock() {
        return casinoLockInfo();
      },
      seasonState() {
        return Town.seasonState ? Town.seasonState() : null;
      },
      setSeason(name, t) {
        const r = Town.debug.setSeason(name, t);
        saveGame();
        return r;
      },
      skipSeason(t) {
        return Town.debug.skipSeasonClock(t);
      },
      seasonInfo() {
        return Town.debug.seasonInfo();
      },
      seasonFxInfo() {
        const cv = $("season-fx"),
          cf = $("coaster-fx");
        return {
          season: Town.season,
          parts: seasonParts.length,
          canvas: cv ? [cv.width, cv.height] : null,
          cleared: seasonFxCleared,
          coasterOn: cf ? cf.classList.contains("on") : null,
          saved: (function () {
            try {
              const d = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
              return { season: d.season, seasonT: d.seasonT };
            } catch (e) {
              return null;
            }
          })(),
        };
      },
      tutorialState() {
        const m = $("modal");
        return {
          seen: tutorialSeen,
          active: !!tour,
          open: modalOpen,
          kind: modalKind,
          idx: tour ? tour.idx : -1,
          t: tour ? +tour.t.toFixed(2) : 0,
          total: tour ? tour.total : 0,
          elapsed: +tourElapsed().toFixed(2),
          done: tour ? tour.done : false,
          canSkip: tour ? tour.canSkip : null,
          title: $("tour-title") ? $("tour-title").textContent : "",
          pill: $("tour-pill") ? $("tour-pill").textContent : "",
          count: $("tour-count") ? $("tour-count").textContent : "",
          fill: $("tour-fill") ? $("tour-fill").style.width : "",
          dots: m ? m.querySelectorAll("#tour-dots i").length : 0,
          slideCount: tour ? tour.slides.length : 0,
          finishHidden: $("tour-finish") ? $("tour-finish").hidden : null,
          pauseHidden: $("tour-pause") ? $("tour-pause").hidden : null,
          pauseText: $("tour-pause") ? $("tour-pause").textContent : "",
          tourPaused: tour ? !!tour.paused : false,
          skipHidden: true,
          finishText: $("tour-finish") ? $("tour-finish").textContent : "",
          canvas: $("tour-map")
            ? [$("tour-map").width, $("tour-map").height]
            : null,
          paused: paused,
          mode: mode,
          saved: (function () {
            try {
              return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")
                .tutorialSeen;
            } catch (e) {
              return null;
            }
          })(),
        };
      },
      skipTutorial() {
        if (tour) finishTutorial(true);
        return TH.Game.debug.tutorialState();
      },
      replayTutorial() {
        tutorialSeen = false;
        if (mode === "title" || mode === "intro" || mode === "town")
          startTutorial(false);
        return TH.Game.debug.tutorialState();
      },
      jumpTutorial(idx) {
        if (!tour) return null;
        tour.idx = Math.max(
          0,
          Math.min(tour.slides.length - 1, Math.floor(Number(idx) || 0)),
        );
        tour.t = 0;
        tour.done = false;
        tour.animT = 0;
        renderTourFrame();
        return TH.Game.debug.tutorialState();
      },
      setTutorialSeen(v) {
        tutorialSeen = !!v;
        saveGame();
        return tutorialSeen;
      },
      setLang(l) {
        const r = setLangUi(l);
        return r;
      },
      langState() {
        const cur = currentLang();
        const btn = document.querySelector("#settings-lang .seg-btn.active");
        return {
          lang: cur,
          htmlLang: document.documentElement.lang,
          title: document.title,
          saved: (function () {
            try {
              return localStorage.getItem("thief_house_lang");
            } catch (e) {
              return null;
            }
          })(),
          settingsBtn: $("btn-settings-title")
            ? $("btn-settings-title").textContent
            : "",
          titleStart: $("btn-start") ? $("btn-start").textContent : "",
          townSettingsBtn: $("town-settings-btn")
            ? $("town-settings-btn").textContent
            : "",
          activeOption: btn ? btn.textContent : "",
          gateOpen: !!(
            $("lang-gate") && !$("lang-gate").classList.contains("hidden")
          ),
          gateRec: (function () {
            const r = document.querySelector("#lang-gate .lg-opt.rec");
            return r ? r.dataset.lang : "";
          })(),
          pillActive: (function () {
            const a = document.querySelector("#title-lang .tl-btn.active");
            return a ? a.dataset.lang : "";
          })(),
          dict: window.TH_I18N_EN ? Object.keys(window.TH_I18N_EN).length : 0,
        };
      },
      cycleSky() {
        return cycleSky();
      },
      togglePet() {
        return togglePet();
      },
      toggleMusic() {
        return toggleMusic();
      },
      bgmState() {
        const st = window.Bgm ? Bgm.status() : null;
        const tb = $("btn-music-title"),
          mb = $("town-music-btn");
        return Object.assign(
          {
            musicOn: musicOn,
            titleBtn: tb ? tb.textContent : "",
            townBtn: mb ? mb.textContent : "",
            saved: (function () {
              try {
                return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")
                  .musicOn;
              } catch (e) {
                return null;
              }
            })(),
          },
          st || {},
        );
      },
      bgmScenes() {
        if (!window.Bgm) return null;
        const out = {};
        Object.keys(Bgm.PLAYLISTS).forEach((k) => {
          out[k] = {
            name: Bgm.PLAYLISTS[k].name,
            style: Bgm.PLAYLISTS[k].style,
            tracks: Bgm.PLAYLISTS[k].tracks.slice(),
          };
        });
        return out;
      },
      bgmNext() {
        if (window.Bgm) Bgm.next();
        return window.Bgm ? Bgm.status() : null;
      },
      bgmVolume(v) {
        return window.Bgm ? Bgm.init({ volume: v }) : null;
      },
      togglesState() {
        const sb = $("town-sky-btn"),
          pb = $("town-pet-btn"),
          vb = $("town-view-btn");
        return {
          skyMode,
          petOn,
          viewMode,
          skyBtn: sb ? sb.textContent : "",
          petBtn: pb ? pb.textContent : "",
          petOnCls: pb ? pb.classList.contains("on") : null,
          viewBtn: vb ? vb.textContent : "",
          viewOnCls: vb ? vb.classList.contains("on") : null,
        };
      },
      modalAction,
      setCompleted(keys) {
        completed = new Set(keys || []);
        Town.setCompleted(Array.from(completed));
        updateTitleUI();
        saveGame();
      },
      clearSave() {
        try {
          localStorage.removeItem(SAVE_KEY);
        } catch (e) {
          /* 忽略 */
        }
      },
      forceLockUnsupported() {
        lockUnsupported = true;
        lockKey = "";
        updateLockUi();
      },
      setLookMode(m) {
        const r = setLookMode(m);
        updateLookModeUi();
        return r;
      },
      cycleLookMode() {
        return cycleLookMode();
      },
      detectPad() {
        return setPadDetected();
      },
      toggleFreeze() {
        setViewFrozen(!viewFrozen, true);
        return viewFrozen;
      },
      setFrozen(v) {
        return setViewFrozen(v, true);
      },
      lookState() {
        const lb = $("lock-banner"),
          fb = $("freeze-banner"),
          btn = $("town-look-btn");
        return {
          lookMode,
          padDetected,
          padLike: isPadLike(),
          viewFrozen,
          label: lookModeLabel(),
          btn: btn ? btn.textContent : "",
          banner: lb ? lb.textContent : "",
          bannerHidden: lb ? lb.classList.contains("hidden") : null,
          freezeHidden: fb ? fb.classList.contains("hidden") : null,
        };
      },
      setLookSens(v) {
        return setLookSens(v);
      },
      lookSensState() {
        const lab = $("settings-sens-val"),
          rng = $("settings-sens");
        return {
          lookSens,
          carryX: lookCarryX,
          carryY: lookCarryY,
          edge: {
            x: edgeLook.x,
            on: edgeLook.on,
            left: !!edgeLook.left,
            t: edgeLook.t,
          },
          turnVel,
          label: lab ? lab.textContent : "",
          slider: rng ? Number(rng.value) : null,
        };
      },
      thumbsState() {
        const o = TH.avatarOptions.outfits;
        return {
          total: o.length,
          ready: o.filter((x) => TH.OutfitThumbs && TH.OutfitThumbs.has(x.id))
            .length,
          failed: !!(
            TH.OutfitThumbs &&
            TH.OutfitThumbs.debug &&
            TH.OutfitThumbs.debug.failed()
          ),
        };
      },
      setCoins(n) {
        coins = Math.max(0, Math.floor(n || 0));
        saveGame();
        queueSync();
        updateWalletUi();
        updateTitleUI();
        if (mode === "shop") {
          renderShop();
          updateShopPreview();
        } else if (mode === "dealer") {
          updateDealerPreview();
          renderDealer();
        }
        return coins;
      },
      addCoins(n) {
        addCoins(n);
        updateWalletUi();
        updateTitleUI();
        if (mode === "shop") {
          renderShop();
          updateShopPreview();
        } else if (mode === "dealer") {
          updateDealerPreview();
          renderDealer();
        }
        return coins;
      },
      setTheme(id) {
        parkourTheme = themeById(id).id;
        saveGame();
        return parkourTheme;
      },
      openShop() {
        openShop(TH.shop);
      },
      closeShop() {
        closeShop();
      },
      openDealer() {
        openDealer(TH.dealer);
      },
      closeDealer() {
        closeDealer(false);
      },
      dealerTab(tab) {
        dealerTab = tab;
        if (mode === "dealer") renderDealer();
        return dealerTab;
      },
      dealerSelect(id) {
        if (TH.vehicleById[id]) {
          dealerSel = id;
          dealerSkinTrial = vehicleSkinFor(id);
          if (mode === "dealer") {
            updateDealerPreview();
            renderDealer();
          }
        }
        return dealerSel;
      },
      dealerSelectSkin(id) {
        if (TH.vehicleSkinById[id]) {
          dealerSkinTrial = id;
          if (mode === "dealer") {
            updateDealerPreview();
            renderDealer();
          }
        }
        return dealerSkinTrial;
      },
      dealerBuy() {
        return dealerBuyAction();
      },
      dealerRide() {
        if (!activeVehicle) return { ok: false, reason: "none" };
        closeDealer(true);
        return { ok: true, mounted: !!Town.mounted };
      },
      setOwnedVehicles(ids, skins) {
        vehicles = new Set();
        carSkins = new Set();
        vehicleSkins = {};
        activeVehicle = "";
        (ids || []).forEach((id) => {
          if (TH.vehicleById[id]) {
            vehicles.add(id);
            vehicleSkins[id] = "stock";
          }
        });
        (skins || []).forEach((id) => {
          const sk = TH.vehicleSkinById[id];
          if (sk && sk.price > 0) carSkins.add(id);
        });
        activeVehicle = vehicles.size ? Array.from(vehicles)[0] : "";
        syncVehicle();
        saveGame();
        queueSync();
        updateTownTogglesUi();
        if (mode === "dealer") {
          updateDealerPreview();
          renderDealer();
        }
        return vehicleInfo();
      },
      setActiveVehicle(id) {
        const ok = setActiveVehicle(id);
        if (mode === "dealer") {
          updateDealerPreview();
          renderDealer();
        }
        return ok ? activeVehicle : false;
      },
      vehicleState() {
        return vehicleInfo();
      },
      vehicleAction() {
        return toggleVehicleAction();
      },
      dealerState() {
        const btn = $("btn-dealer-buy"),
          rideBtn = $("btn-dealer-ride"),
          stage = Town.vehicleStage;
        return {
          mode,
          coins,
          tab: dealerTab,
          sel: dealerSel,
          skin: dealerSkinTrial,
          activeVehicle: activeVehicle,
          ownedVehicles: Array.from(vehicles),
          ownedSkins: Array.from(carSkins),
          vehicleSkins: Object.assign({}, vehicleSkins),
          cards: TH.$$("#dealer-grid .shop-card").map((el) => ({
            id: el.dataset.vehicle,
            cls: el.className,
          })),
          skins: TH.$$("#dealer-skins .skin-chip").map((el) => ({
            id: el.dataset.skin,
            cls: el.className,
            price: el.querySelector(".sk-price")
              ? el.querySelector(".sk-price").textContent
              : "",
          })),
          buyText: btn ? btn.textContent : "",
          buyDisabled: btn ? !!btn.disabled : true,
          rideText: rideBtn ? rideBtn.textContent : "",
          rideDisabled: rideBtn ? !!rideBtn.disabled : true,
          selName: $("dealer-sel-name") ? $("dealer-sel-name").textContent : "",
          selDesc: $("dealer-sel-desc") ? $("dealer-sel-desc").textContent : "",
          trialName: $("dealer-trial-name")
            ? $("dealer-trial-name").textContent
            : "",
          trialMeta: $("dealer-trial-meta")
            ? $("dealer-trial-meta").textContent
            : "",
          stage: stage
            ? { defId: stage.defId, skinId: stage.skinId, mesh: stage.mesh }
            : null,
          visible: $("dealer-screen")
            ? !$("dealer-screen").classList.contains("hidden")
            : null,
          coinsShown: $("dealer-coins") ? $("dealer-coins").textContent : "",
          speedShown: $("dealer-speed") ? $("dealer-speed").textContent : "",
        };
      },
      saveState() {
        try {
          const d = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
          return {
            vehicles: d.vehicles,
            carSkins: d.carSkins,
            vehicleSkins: d.vehicleSkins,
            activeVehicle: d.activeVehicle,
            bag: d.bag,
            loot: d.loot,
          };
        } catch (e) {
          return null;
        }
      },
      bagUi() {
        const el = $("town-bag"),
          vb = $("town-vehicle-btn"),
          rb = $("town-run-btn");
        return {
          hidden: el ? el.classList.contains("hidden") : null,
          title: $("town-bag-title") ? $("town-bag-title").textContent : "",
          items: $("town-bag-items") ? $("town-bag-items").textContent : "",
          pips: TH.$$("#town-bag-pips i").map((i2) => i2.className || "empty"),
          full: el ? el.classList.contains("full") : null,
          vehBtn: vb ? vb.textContent : "",
          vehOn: vb ? vb.classList.contains("on") : null,
          runBtn: rb ? rb.textContent : "",
          runOn: rb ? rb.classList.contains("on") : null,
          bag: Town.bagState ? Town.bagState() : null,
          vehicle: Town.vehicleState ? Town.vehicleState() : null,
        };
      },
      shopTab(tab) {
        shopTab = tab;
        if (mode === "shop") renderShop();
        return shopTab;
      },
      selectOutfit(id) {
        if (mode === "shop" && TH.outfitById[id]) {
          shopTrialId = id;
          updateShopPreview();
          renderShop();
        }
        return shopTrialId;
      },
      buySelected() {
        const b = $("btn-shop-buy");
        if (mode === "shop" && b && !b.disabled) b.click();
        return { coins, equipped: avatarCfg.outfit };
      },
      buyOutfit(id) {
        if (mode !== "shop") return { ok: false, reason: "mode", coins };
        shopTrialId = id;
        const r = buyOutfit(id);
        updateShopPreview();
        renderShop();
        return r.ok
          ? { ok: true, coins, equipped: avatarCfg.outfit }
          : { ok: false, reason: r.reason, coins };
      },
      equipOutfit(id) {
        const ok = equipOutfit(id);
        if (mode === "shop" && TH.outfitById[id]) {
          shopTrialId = id;
          updateShopPreview();
          renderShop();
        }
        return ok;
      },
      shopState() {
        const btn = $("btn-shop-buy");
        return {
          mode,
          coins,
          owned: Array.from(owned),
          fashion: currentFashion(),
          tab: shopTab,
          trial: shopTrialId,
          equipped: avatarCfg.outfit,
          cards: TH.$$("#shop-grid .shop-card").map((el) => ({
            id: el.dataset.outfit,
            cls: el.className,
          })),
          thumbs: TH.$$("#shop-grid .sc-thumb").length,
          thumbsReady: TH.$$("#shop-grid .sc-thumb.ready").length,
          buyText: btn ? btn.textContent : "",
          buyDisabled: btn ? !!btn.disabled : true,
          sel: $("shop-sel-name").textContent,
          selDesc: $("shop-sel-desc").textContent,
          trialName: $("shop-trial-name").textContent,
          trialMeta: $("shop-trial-meta").textContent,
        };
      },
    },
  };

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
