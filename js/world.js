'use strict';
// 小镇联机：把自己的位置实时告诉服务器，并把其他在线玩家画成 3D 角色放进小镇
// 依赖 server.js 的 /api/world/update（上报）与 /api/world/stream（SSE 广播）
// 没有服务器时自动退化成单机，不影响任何原有玩法
(function () {
  const TH = window.TH;

  const SEND_MS = 260;        // 上报间隔（约 4 次/秒，服务器上限 5 次/秒）
  const MAX_REMOTE = 20;      // 同屏最多画 20 个其他玩家
  const LABEL_FAR = 46;       // 超过这个距离就不画名字牌，省性能
  const MODE_LABEL = {
    title: '大厅', create: '登记入档', town: '小镇', parkour: '闪避训练屋', mole: '反应训练屋',
    shoot: '射击训练屋', spot: '找不同训练屋', memory: '记忆训练屋', casino: '好运娱乐场',
    shop: '衣橱', dealer: '4S 店',
  };

  let self = { playerId: '', name: '', avatar: {}, coins: 0, fashion: 0, completed: 0 };
  let connected = false, everOnline = false, online = 0;
  let remotes = new Map();    // playerId -> { data, rig, label, tx, tz, tyaw, spawnAt }
  let onlineList = [];        // [{ playerId, name, avatar, coins, fashion, mode }]
  const listeners = [];

  let es = null, sendTimer = 0, sending = false, lastBody = '';
  let tWorld = 0, sceneRef = null;
  // 实时通道：优先 SSE；经过会缓冲流的反向代理（比如某些隧道/网关）时自动改成轮询，保证一样是实时的
  let lastMsgAt = 0, watchdog = 0, pollTimer = 0, pulling = false;
  const POLL_MS = 450;
  const startedAt = Date.now();

  function snapshot() {
    return {
      online: online, connected: connected, online_list: onlineList,
      players: Array.from(remotes.values()).map((r) => ({ playerId: r.data.playerId, name: r.data.name, mode: r.data.mode })),
      myId: self.playerId,
    };
  }
  function emit() { listeners.forEach((fn) => { try { fn(snapshot()); } catch (e) { /* 单个监听器出错不影响别人 */ } }); }

  function httpBase() { return (location.protocol === 'http:' || location.protocol === 'https:') ? '' : null; }

  // ---------------- 排版名字牌 ----------------
  function makeLabel(text, col) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 72;
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(27,23,48,.9)';
    const x0 = 10, y0 = 8, w = 236, hh = 54, r = 18;
    c.beginPath();
    c.moveTo(x0 + r, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + hh, r); c.arcTo(x0 + w, y0 + hh, x0, y0 + hh, r);
    c.arcTo(x0, y0 + hh, x0, y0, r); c.arcTo(x0, y0, x0 + w, y0, r); c.closePath(); c.fill();
    c.strokeStyle = col || '#7fe3c6'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#fff4dc'; c.font = '800 30px "PingFang SC", "Hiragino Sans GB", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(text || '学员').slice(0, 8), 128, 37);
    const tex = new THREE.CanvasTexture(cv);
    if (THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set(2.3, 0.65, 1);
    return sp;
  }

  function dropRig(rec) {
    if (!rec) return;
    if (rec.rig && rec.rig.parent) rec.rig.parent.remove(rec.rig);
    if (rec.rig) {
      rec.rig.traverse((o) => {
        if (o.isMesh) {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material.dispose) o.material.dispose();
        }
      });
    }
    if (rec.label && rec.label.material) {
      if (rec.label.material.map) rec.label.material.map.dispose();
      rec.label.material.dispose();
    }
    rec.rig = null; rec.label = null;
  }

  function ensureScene() {
    const sc = TH.Town && TH.Town.scene3d;
    if (sc) sceneRef = sc;
    return sceneRef;
  }

  function spawnRemote(p) {
    const scene = ensureScene();
    if (!scene || !TH.buildThief) return null;
    let rig;
    try { rig = TH.buildThief(TH.resolveAvatar(p.avatar || {})); } catch (e) { rig = null; }
    if (!rig) return null;
    rig.userData.dynamic = true;
    rig.position.set(p.x, 0, p.z);
    rig.rotation.set(0, p.yaw || 0, 0);
    scene.add(rig);
    const label = makeLabel(p.name, '#7fe3c6');
    label.position.set(0, 2.12, 0);
    rig.add(label);
    return { rig: rig, label: label };
  }

  function syncRemotes(list) {
    const seen = new Set();
    // 先按距离排序，近的优先占同屏名额
    const mine = selfPos();
    const arr = list
      .filter((p) => p && p.playerId && p.playerId !== self.playerId)
      .map((p) => ({ p: p, d: mine ? Math.hypot((p.x || 0) - mine.x, (p.z || 0) - mine.z) : 0 }))
      .sort((a, b) => a.d - b.d)
      .slice(0, MAX_REMOTE)
      .map((o) => o.p);

    arr.forEach((p) => {
      seen.add(p.playerId);
      let rec = remotes.get(p.playerId);
      if (!rec) {
        rec = { data: p, rig: null, label: null, tx: p.x || 0, tz: p.z || 0, tyaw: p.yaw || 0, spawnAt: performance.now(), inTown: p.mode === 'town' };
        const made = spawnRemote(p);
        if (made) { rec.rig = made.rig; rec.label = made.label; }
        remotes.set(p.playerId, rec);
      } else {
        rec.data = p;
        if (!rec.rig) {
          const made = spawnRemote(p);
          if (made) { rec.rig = made.rig; rec.label = made.label; }
        }
      }
      // 目标位置（位置突变就算进来/传送，直接吸附，避免横穿整个小镇）
      const jump = Math.hypot((p.x || 0) - rec.tx, (p.z || 0) - rec.tz);
      rec.tx = p.x || 0; rec.tz = p.z || 0; rec.tyaw = p.yaw || 0;
      rec.inTown = p.mode === 'town';
      if (jump > 12) { rec.snap = true; }
    });

    remotes.forEach((rec, id) => {
      if (!seen.has(id)) { dropRig(rec); remotes.delete(id); }
    });
  }

  // ---------------- 上报自己 ----------------
  function selfPos() {
    if (!TH.Town || !TH.Town.exploreNow) return null;
    const s = TH.Town.exploreNow;
    if (!s) return null;
    return { x: s.px || 0, z: s.pz || 0, yaw: s.yaw || 0, mode: s.mode || 'title', moving: !!s.moving };
  }

  function push() {
    const base = httpBase();
    if (base === null || !self.playerId || sending) return;
    const pos = selfPos();
    if (!pos) return;
    const body = JSON.stringify({
      playerId: self.playerId, name: self.name || '匿名学员', avatar: self.avatar || {},
      x: pos.x, z: pos.z, yaw: pos.yaw, moving: pos.moving, mode: pos.mode,
      coins: self.coins || 0, fashion: self.fashion || 0, completed: self.completed || 0,
    });
    if (body === lastBody) return;
    sending = true;
    try {
      fetch(base + '/functions/v1/app/api/world/update', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, cache: 'no-store',
      })
        .then((r) => { sending = false; if (r.ok) { lastBody = body; everOnline = true; } })
        .catch(() => { sending = false; });
    } catch (e) {
      sending = false;
    }
  }

  function applyWorld(d) {
    if (!d || !Array.isArray(d.players)) return;
    lastMsgAt = Date.now();
    connected = true; online = d.online || d.players.length;
    onlineList = d.players
      .map((p) => ({ playerId: p.playerId, name: p.name, avatar: p.avatar || {}, coins: p.coins || 0, fashion: p.fashion || 0, mode: p.mode || 'town' }))
      .sort((a, b) => (b.coins || 0) - (a.coins || 0));
    syncRemotes(d.players);
    emit();
  }

  function pullOnce() {
    if (pulling) return;
    const base = httpBase();
    if (base === null) return;
    pulling = true;
    try {
      fetch(base + '/functions/v1/app/api/world/players', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { pulling = false; if (d) applyWorld(d); })
        .catch(() => { pulling = false; });
    } catch (e) { pulling = false; }
  }

  function startPolling() {
    if (pollTimer) return;
    if (es) { try { es.close(); } catch (e) { /* 忽略 */ } es = null; }
    connected = true;
    pollTimer = setInterval(pullOnce, POLL_MS);
    pullOnce();
  }

  function connect() {
    if ((es || pollTimer) || typeof EventSource === 'undefined' || httpBase() === null) return;
    try {
      es = new EventSource('/functions/v1/app/api/world/stream');
      es.onopen = () => { connected = true; emit(); };
      es.onmessage = (ev) => {
        let d;
        try { d = JSON.parse(ev.data); } catch (e) { return; }
        applyWorld(d);
      };
      es.onerror = () => { connected = false; emit(); };
      // 3 秒还没收到一条消息，就认为这条链路被缓冲了，改用轮询
      if (watchdog) clearInterval(watchdog);
      watchdog = setInterval(() => {
        if (pollTimer) { clearInterval(watchdog); watchdog = 0; return; }
        if (!lastMsgAt && Date.now() - startedAt > 3200) startPolling();
      }, 800);
    } catch (e) { connected = false; startPolling(); }
  }

  // ---------------- 每帧：让远处的其他玩家动起来 ----------------
  function update(dt) {
    tWorld += dt;
    if (!remotes.size) return;
    const now = performance.now();
    const gy = TH.Town && TH.Town.groundY ? TH.Town.groundY : null;
    const me = selfPos();
    remotes.forEach((rec) => {
      const rig = rec.rig;
      if (!rig) return;
      const wantVisible = rec.inTown;
      rig.visible = wantVisible;
      if (!wantVisible) { if (rec.label) rec.label.visible = false; return; }

      const age = (now - rec.spawnAt) / 1000;
      if (rec.snap || age < 0.35) {
        rig.position.x = rec.tx; rig.position.z = rec.tz;
        rec.snap = false;
      } else {
        const k = 1 - Math.exp(-Math.min(dt, 0.06) * 9);
        rig.position.x += (rec.tx - rig.position.x) * k;
        rig.position.z += (rec.tz - rig.position.z) * k;
      }
      const dx = rec.tx - rig.position.x, dz = rec.tz - rig.position.z;
      const speed = Math.hypot(dx, dz);
      const moving = speed > 0.12;

      // 朝向：按目标朝向做最短角插值
      let dy = rec.tyaw - rig.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      rig.rotation.y += dy * Math.min(1, dt * 8);

      const baseY = gy ? gy(rig.position.x, rig.position.z) : 0;
      const bob = TH.animateRig ? TH.animateRig(rig, moving ? 'run' : 'idle', tWorld + rec.spawnAt * 0.001, moving ? 0.55 : 0.82) : 0;
      rig.position.y = baseY + (bob || 0);

      if (rec.label) {
        rec.label.position.set(0, 2.12 - (bob || 0), 0);
        rec.label.visible = !me || Math.hypot(rig.position.x - me.x, rig.position.z - me.z) < LABEL_FAR;
      }
    });
  }

  function onUpdate(fn) { if (typeof fn === 'function') listeners.push(fn); }

  TH.World = {
    // 启动：profile 用和排行榜一样的玩家资料
    start(profile) {
      if (!profile || !profile.playerId) return;
      self = Object.assign({}, self, profile);
      if (httpBase() === null) return;
      connect();
      if (!sendTimer) sendTimer = setInterval(push, SEND_MS);
      push();
    },
    setSelf(profile) {
      if (!profile) return;
      if (profile.playerId) self.playerId = profile.playerId;
      if (profile.name !== undefined) self.name = profile.name;
      if (profile.avatar) self.avatar = profile.avatar;
      if (profile.coins !== undefined) self.coins = profile.coins;
      if (profile.fashion !== undefined) self.fashion = profile.fashion;
      if (profile.completed !== undefined) self.completed = profile.completed;
      lastBody = '';
      // 第一次进游戏时 playerId 可能是空的，等有了身份再真正连上
      if (self.playerId && httpBase() !== null) {
        connect();
        if (!sendTimer) sendTimer = setInterval(push, SEND_MS);
      }
    },
    update: update,
    state() {
      return {
        online: online, connected: connected, list: onlineList,
        others: Array.from(remotes.values()).map((r) => r.data),
        myId: self.playerId,
      };
    },
    modeLabel(m) { return MODE_LABEL[m] || '小镇'; },
    onUpdate: onUpdate,
    // 调试/截图用
    _remotes() { return remotes.size; },
    _dbg() { return { playerId: self.playerId, name: self.name, timer: !!sendTimer, es: !!es, connected: connected, lastBody: lastBody.slice(0, 60), sending: sending }; },
  };
})();
