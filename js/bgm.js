'use strict';
// 分场景背景音乐：17 首本地曲目按音乐风格编成各地点/玩法的播放列表，切场景时淡出淡入、曲终自动下一首
(function () {
  const Bgm = (window.Bgm = {});
  const BASE = 'audio/bgm/';

  // 曲库：key 为短 id，file 指向 audio/bgm/ 下的本地文件；cue 为开场直接切入的秒数（高潮/副歌起点）
  const TRACKS = {
    whiplash:  { file: 'whiplash.mp3',           title: 'Whiplash',                       artist: 'aespa',                    tag: 'K-pop 高能' },
    belong:    { file: 'you-belong-with-me.mp3', title: 'You Belong With Me',             artist: 'Taylor Swift',             tag: '轻快乡村流行' },
    cruel:     { file: 'cruel-summer.mp3',       title: 'Cruel Summer',                   artist: 'Taylor Swift',             tag: '合成器流行' },
    happy:     { file: 'not-truly-happy.mp3',    title: '你不是真正的快乐',               artist: '五月天',                   tag: '摇滚抒情' },
    message:   { file: 'love-message.mp3',       title: '爱情讯息',                       artist: '郭静',                     tag: '温柔华语流行' },
    noif:      { file: 'no-if.mp3',              title: '可惜没如果',                     artist: '林俊杰',                   tag: '安静抒情' },
    ambush:    { file: 'ambush.mp3',             title: '十面埋伏',                       artist: '陈奕迅',                   tag: '戏剧张力' },
    zhouxuan:  { file: 'zhou-xuan.mp3',          title: '周旋',                           artist: '王以太 / 艾热',            tag: '说唱律动' },
    haiyu:     { file: 'hai-yu-ni.mp3',          title: '海屿你',                         artist: '马也_Crabbit',             tag: '浪漫 chill', cue: 61.0 },
    baoyu:     { file: 'baoyu.mp3',              title: '暴雨',                           artist: 'TOYOKI / mac ova seas',    tag: 'Trap 夜行', cue: 27.7 },
    coldwar:   { file: 'leng-zhan.mp3',          title: '冷战',                           artist: 'TizzyT / 万妮达',          tag: 'R&B 说唱' },
    half:      { file: 'yi-ban-yi-ban.mp3',      title: '一半一半',                       artist: 'Top Barry / INDEcompany',  tag: '轻快嘻哈' },
    nobroke:   { file: 'no-broke-boys.mp3',      title: 'No broke boys, no new friends', artist: 'Deepfaith',                tag: 'Phonk 高燃' },
    despacito: { file: 'despacito.mp3',          title: 'Despacito',                      artist: 'Luis Fonsi / Daddy Yankee', tag: '拉丁派对', cue: 64.0 },
    sunny:     { file: 'qing-tian-yu-tian.mp3',  title: '像晴天像雨天',                   artist: '汪苏泷',                   tag: '甜流行' },
    kitsch:    { file: 'kitsch.mp3',             title: 'Kitsch',                         artist: 'IVE',                      tag: 'K-pop 俏皮' },
    mario:     { file: 'mario-bgm.mp3',          title: '地上BGM',                        artist: '近藤浩治',                 tag: '8-bit 像素芯片' },
  };

  // 场景 → 播放列表（第一首为该场景的招牌曲）
  const PLAYLISTS = {
    title:      { name: '小镇序章',         style: '8-bit 像素芯片 · 轻快甜流行',       tracks: ['mario', 'sunny', 'belong'] },
    create:     { name: '打造容貌',         style: '青春轻快 · 甜流行',                 tracks: ['belong', 'sunny', 'kitsch'] },
    shop:       { name: '小偷衣橱',         style: '时尚俏皮 · 合成器流行',             tracks: ['cruel', 'kitsch', 'whiplash'] },
    town_day:   { name: '小镇白天',         style: '拉丁派对 · 明亮轻快',               tracks: ['despacito', 'cruel', 'sunny'] },
    town_dusk:  { name: '小镇黄昏',         style: '落日浪漫 · 温柔流行',               tracks: ['haiyu', 'sunny', 'message'] },
    town_night: { name: '小镇夜晚',         style: '夜行氛围 · Trap 与抒情',            tracks: ['baoyu', 'happy', 'coldwar'] },
    funfair:    { name: '摩天轮与游乐场',   style: '派对浪漫 · 俏皮流行',               tracks: ['kitsch', 'despacito', 'haiyu'] },
    nature:     { name: '镜湖与风车花田',   style: '田园治愈 · 浪漫 chill',              tracks: ['message', 'haiyu', 'sunny'] },
    parkour:    { name: '闪避训练屋',       style: '高燃冲刺 · Phonk 与 K-pop',         tracks: ['nobroke', 'whiplash', 'zhouxuan', 'ambush'] },
    mole:       { name: '反应训练屋',       style: '说唱节奏 · 像素芯片',               tracks: ['zhouxuan', 'mario', 'half'] },
    shoot:      { name: '神射训练屋',       style: '酷感律动 · R&B 说唱',               tracks: ['coldwar', 'half', 'cruel'] },
    spot:       { name: '细节训练屋',       style: '安静专注 · 抒情',                   tracks: ['noif', 'message'] },
    memory:     { name: '记忆训练屋',       style: '轻快甜心 · 青春流行',               tracks: ['sunny', 'belong', 'mario'] },
    casino:     { name: '好运娱乐场',       style: 'Phonk 高燃 · 派对律动',             tracks: ['nobroke', 'zhouxuan', 'whiplash', 'despacito', 'coldwar'] },
    lake:       { name: '镜湖禁区',         style: '夜行氛围 · R&B 说唱',               tracks: ['coldwar', 'baoyu', 'noif'] },
    field:      { name: '私人田地',         style: '轻快嘻哈 · 说唱律动',               tracks: ['half', 'zhouxuan', 'sunny'] },
    market:     { name: '广场小商摊',       style: '甜流行 · 轻快乡村',                 tracks: ['sunny', 'belong', 'message'] },
  };

  const FADE_IN = 0.9, FADE_OUT = 0.55, TICK = 50;
  let MAX_VOL = 0.42;
  let enabled = true, unlocked = false, scene = '', trackId = '', index = 0;
  let cur = null, outs = [], timer = 0, pending = false, failStreak = 0, lastErr = '';
  const ctxIndex = {};
  const scenePos = {}; // 每个场景离开时记住的曲目与播放进度，回来时续播

  function idsOf(sc) { const p = PLAYLISTS[sc]; return p ? p.tracks : []; }
  function urlOf(id) { return BASE + TRACKS[id].file; }
  function ensureTimer() { if (!timer) timer = setInterval(step, TICK); }
  function kill(o) {
    const a = o && o.audio; if (!a) return;
    try { a.pause(); a.removeAttribute('src'); a.load(); } catch (e) { /* 忽略 */ }
  }

  function step() {
    let active = false;
    const up = (TICK / 1000) / FADE_IN, down = (TICK / 1000) / FADE_OUT;
    if (cur) {
      const target = (enabled && unlocked) ? 1 : 0;
      if (cur.vol < target) { cur.vol = Math.min(target, cur.vol + up); active = true; }
      else if (cur.vol > target) { cur.vol = Math.max(target, cur.vol - down); active = true; }
      try { cur.audio.volume = cur.vol * MAX_VOL; } catch (e) { /* 忽略 */ }
    }
    for (let i = outs.length - 1; i >= 0; i--) {
      const o = outs[i];
      o.vol -= down;
      if (o.vol <= 0) { kill(o); outs.splice(i, 1); }
      else { try { o.audio.volume = o.vol * MAX_VOL; } catch (e) { /* 忽略 */ } active = true; }
    }
    if (!active) { clearInterval(timer); timer = 0; }
  }

  function rememberPos() {
    if (!cur || !scene) return;
    const a = cur.audio;
    const t = Number(a.currentTime) || 0;
    if (!a.ended && t > 0.4) scenePos[scene] = { id: cur.id, time: t };
  }

  function fadeOutCurrent(keepPos) {
    if (!cur) return;
    if (keepPos !== false) rememberPos();
    outs.push(cur); cur = null;
    ensureTimer();
  }

  function attemptPlay(item) {
    let p;
    try { p = item.audio.play(); } catch (e) { pending = true; return; }
    if (p && typeof p.then === 'function') {
      p.then(() => { if (cur === item) { pending = false; lastErr = ''; failStreak = 0; } })
        .catch(() => { if (cur === item) pending = true; });
    } else if (cur === item) { pending = false; failStreak = 0; }
  }

  function onError(item) {
    if (cur !== item) return;
    cur = null; trackId = '';
    kill(item);
    const saved = scenePos[scene];
    if (saved && saved.id === item.id) scenePos[scene] = null;
    failStreak++;
    lastErr = '加载失败：' + ((TRACKS[item.id] || {}).file || item.id);
    const ids = idsOf(scene);
    if (failStreak >= ids.length) return;
    nextTrack();
  }

  function playCurrent(startAt) {
    fadeOutCurrent();
    const ids = idsOf(scene);
    if (!ids.length) { trackId = ''; return; }
    if (failStreak >= ids.length) { trackId = ''; return; }
    index = ((index % ids.length) + ids.length) % ids.length;
    const id = ids[index];
    const a = new Audio();
    a.preload = 'auto';
    a.volume = 0;
    const item = { id: id, audio: a, vol: 0 };
    ctxIndex[scene] = index;
    trackId = id; cur = item; pending = false;
    a.addEventListener('playing', () => { if (cur === item) { pending = false; failStreak = 0; lastErr = ''; } });
    a.addEventListener('ended', () => {
      if (cur !== item) return;
      scenePos[scene] = null;
      nextTrack();
    });
    a.addEventListener('error', () => onError(item));
    // 没有续播进度时，若这首歌设定了高潮/招牌句起点（cue），直接从那句开始播
    const cue = Math.max(0, Number((TRACKS[id] || {}).cue) || 0);
    const wantAt = Math.max(0, startAt > 0.3 ? Number(startAt) || 0 : cue);
    if (wantAt > 0.3) {
      const applySeek = () => {
        if (cur !== item) return;
        try {
          const dur = a.duration;
          const limit = isFinite(dur) && dur > 3 ? dur - 1.0 : wantAt;
          a.currentTime = Math.min(wantAt, Math.max(0, limit));
        } catch (e) { /* 忽略 */ }
      };
      a.addEventListener('loadedmetadata', applySeek, { once: true });
      a.addEventListener('canplay', applySeek, { once: true });
    }
    a.src = urlOf(id);
    ensureTimer();
    attemptPlay(item);
  }

  function nextTrack() {
    const ids = idsOf(scene);
    if (!ids.length) return;
    fadeOutCurrent(false);
    index = (index + 1) % ids.length;
    playCurrent();
  }

  // 进入场景：如果之前离开时记下了曲目和进度，就从那一刻接着播；否则按该场景上次的曲目顺序从头播
  function startScene(sc) {
    const ids = idsOf(sc);
    const saved = scenePos[sc];
    let startAt = 0;
    if (saved && saved.id && ids.indexOf(saved.id) >= 0 && saved.time > 0.6) {
      index = ids.indexOf(saved.id);
      startAt = saved.time;
    } else {
      index = ctxIndex[sc] || 0;
    }
    scenePos[sc] = null;
    playCurrent(startAt);
  }

  // 切换场景：相同场景不打断；不同场景记下当前进度、淡出旧曲、淡入新场景（优先续播上次离开时的进度）
  function setScene(sc) {
    if (!PLAYLISTS[sc] || sc === scene) return scene;
    rememberPos();
    fadeOutCurrent(false);
    scene = sc; failStreak = 0; lastErr = '';
    if (enabled && unlocked) startScene(sc);
    else trackId = '';
    return scene;
  }

  function unlock() {
    unlocked = true;
    if (!enabled || !scene) return;
    if (!cur) startScene(scene);
    else if (pending && cur.audio.paused) { attemptPlay(cur); ensureTimer(); }
  }

  function setEnabled(on) {
    on = !!on;
    if (enabled === on) return enabled;
    enabled = on;
    if (enabled) {
      if (!cur && scene && unlocked) startScene(scene);
      else if (cur) { ensureTimer(); attemptPlay(cur); }
    } else {
      pending = false; rememberPos(); fadeOutCurrent(false); trackId = '';
    }
    return enabled;
  }

  function init(opts) {
    opts = opts || {};
    if (opts.enabled === false) enabled = false;
    if (opts.enabled === true) enabled = true;
    if (Number.isFinite(opts.volume)) MAX_VOL = Math.max(0, Math.min(1, opts.volume));
    return { enabled: enabled, maxVol: MAX_VOL };
  }

  function status() {
    const ids = idsOf(scene), pl = scene ? PLAYLISTS[scene] : null, t = trackId ? TRACKS[trackId] : null;
    return {
      scene: scene, playlist: pl ? pl.name : '', style: pl ? pl.style : '', sceneTracks: ids.slice(),
      index: index, trackId: trackId, title: t ? t.title : '', artist: t ? t.artist : '', tag: t ? t.tag : '',
      enabled: enabled, unlocked: unlocked, pending: pending,
      playing: !!(cur && !cur.audio.paused && !cur.audio.ended),
      volume: cur ? +(cur.audio.volume).toFixed(3) : 0, maxVol: MAX_VOL,
      src: trackId ? urlOf(trackId) : '', currentTime: cur ? +(cur.audio.currentTime || 0).toFixed(2) : 0,
      duration: cur && isFinite(cur.audio.duration) ? +(cur.audio.duration).toFixed(2) : 0,
      readyState: cur ? cur.audio.readyState : 0, fadingOut: outs.length, lastErr: lastErr,
      savedPos: Object.keys(scenePos).reduce((m, k) => {
        if (scenePos[k]) m[k] = { trackId: scenePos[k].id, time: +scenePos[k].time.toFixed(2) };
        return m;
      }, {}),
    };
  }

  Bgm.TRACKS = TRACKS;
  Bgm.PLAYLISTS = PLAYLISTS;
  Bgm.init = init;
  Bgm.setScene = setScene;
  Bgm.setEnabled = setEnabled;
  Bgm.unlock = unlock;
  Bgm.status = status;
  Bgm.next = nextTrack;
  if (window.TH) window.TH.Bgm = Bgm;
})();
