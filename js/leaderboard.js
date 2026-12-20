'use strict';
// 实时排行榜客户端：拉取资产榜 + 时尚榜 + SSE 订阅 + 上报自己的资料
// 没有实时服务器时自动降级为离线模式（只显示本机存档），不影响单机游玩
(function () {
  const TH = window.TH;

  let online = false, connected = false, everOnline = false;
  let top = [], fashionTop = [], totalPlayers = 0, serverTime = 0, you = null, myId = '';
  const listeners = [];
  let es = null, pushTimer = 0, pendingProfile = null, pushing = false, lastSent = '';
  // 有些反向代理会缓冲 SSE，3.5 秒收不到消息就自动改成轮询，排行榜仍然是实时的
  let lastMsgAt = 0, pollTimer = 0, pollMode = false;

  function snapshot() {
    return { online: online, connected: connected, top: top, fashionTop: fashionTop, totalPlayers: totalPlayers, serverTime: serverTime, you: you, myId: myId };
  }
  function emit() { listeners.forEach((fn) => { try { fn(snapshot()); } catch (e) { /* 忽略单个监听器错误 */ } }); }
  function httpBase() { return (location.protocol === 'http:' || location.protocol === 'https:') ? '' : null; }

  function computeYou() {
    if (!myId) return null;
    let base = (you && you.playerId === myId) ? Object.assign({}, you) : null;
    const mine = top.find((r) => r.playerId === myId);
    if (mine) {
      base = base || {};
      base.rank = mine.rank; base.coins = mine.coins; base.asset = mine.asset; base.carVal = mine.carVal; base.gearVal = mine.gearVal; base.total = totalPlayers;
    }
    const mineF = fashionTop.find((r) => r.playerId === myId);
    if (mineF) { base = base || {}; base.fashionRank = mineF.rank; base.fashion = mineF.fashion; base.fashionTotal = totalPlayers; }
    return base;
  }

  function applyBoard(data) {
    if (!data || !Array.isArray(data.top)) return;
    top = data.top;
    if (Array.isArray(data.fashionTop)) fashionTop = data.fashionTop;
    totalPlayers = data.totalPlayers || data.top.length;
    if (data.serverTime) serverTime = data.serverTime;
    if (data.you && data.you.playerId === myId) you = data.you;
    emit();
  }

  function fetchInitial() {
    const base = httpBase();
    if (base === null) { online = false; emit(); return; }
    let ctrl = null, timer = 0;
    try { ctrl = new AbortController(); timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { /* 忽略 */ } }, 12000); } catch (e) { ctrl = null; }
    const url = '/functions/v1/app/api/leaderboard' + (myId ? '?playerId=' + encodeURIComponent(myId) : '');
    fetch(base + url, ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' })
      .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then((d) => {
        clearTimeout(timer);
        everOnline = true; online = true;
        if (d && d.you && d.you.playerId === myId) you = d.you;
        applyBoard(d);
        if (!pollMode) connectStream();
      })
      .catch(() => {
        clearTimeout(timer);
        if (!everOnline) { online = false; connected = false; emit(); }
      });
  }

  function connectStream() {
    if (es || typeof EventSource === 'undefined') return;
    try {
      es = new EventSource('/functions/v1/app/api/leaderboard/stream');
      es.onopen = () => { connected = true; online = true; everOnline = true; emit(); };
      es.onmessage = (ev) => {
        try {
          const d = JSON.parse(ev.data);
          lastMsgAt = Date.now();
          connected = true; online = true; everOnline = true;
          applyBoard(d);
        } catch (e) { /* 忽略坏消息 */ }
      };
      es.onerror = () => {
        connected = false;
        emit();
        // 彻底断开时由 EventSource 自动重连；若服务器一直没起来则退回离线
        if (!everOnline) { online = false; closeStream(); }
      };
      // 3.5 秒还收不到一条消息：多半是链路把 SSE 缓冲了，改用 4 秒一次的轮询
      setTimeout(() => {
        if (pollMode || lastMsgAt) return;
        pollMode = true;
        closeStream();
        if (!pollTimer) pollTimer = setInterval(fetchInitial, 4000);
        connected = true; online = true;
        fetchInitial();
      }, 3500);
    } catch (e) { connected = false; }
  }
  function closeStream() {
    if (!es) return;
    try { es.close(); } catch (e) { /* 忽略 */ }
    es = null;
  }

  function flush() {
    const base = httpBase();
    if (base === null || pushing) return;
    const p = pendingProfile; pendingProfile = null;
    if (!p) return;
    const body = JSON.stringify(p);
    if (body === lastSent && online) return;
    pushing = true;
    let ctrl = null, timer = 0;
    try { ctrl = new AbortController(); timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { /* 忽略 */ } }, 12000); } catch (e) { ctrl = null; }
    fetch(base + '/functions/v1/app/api/leaderboard/update', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body,
      signal: ctrl ? ctrl.signal : undefined,
    })
      .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then((d) => {
        clearTimeout(timer);
        pushing = false;
        if (d && d.ok) {
          lastSent = body;
          everOnline = true; online = true;
          if (d.you) you = Object.assign({ playerId: p.playerId }, d.you);
          if (!es) connectStream();
          applyBoard(d);
        }
        if (pendingProfile) flush();
      })
      .catch(() => {
        clearTimeout(timer);
        pushing = false;
        pendingProfile = pendingProfile || p;
        if (!everOnline) { online = false; connected = false; emit(); }
      });
  }

  function push(profile) {
    if (!profile || !profile.playerId) return;
    myId = profile.playerId;
    pendingProfile = profile;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flush, 260);
  }

  TH.Leaderboard = {
    start(playerId) {
      if (playerId) myId = playerId;
      fetchInitial();
    },
    identify(playerId) { myId = playerId || ''; },
    push: push,
    refresh() { fetchInitial(); },
    state() { const s = snapshot(); s.you = computeYou() || s.you; return s; },
    onUpdate(fn) { if (typeof fn === 'function') listeners.push(fn); },
  };
})();
