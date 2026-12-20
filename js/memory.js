'use strict';
// ⑤ 记忆训练屋：记忆翻牌，前两关（6 对 / 8 对）过关，第 3 关（12 对）加赛额外奖励 50 金币
(function () {
  const TH = window.TH;
  const ICONS = ['mask', 'key', 'gem', 'bag', 'watch', 'map', 'cap', 'lock', 'crown', 'boot', 'torch', 'star'];
  const LEVELS = [
    { name: '入门', pairs: 6, cols: 4, rows: 3 },
    { name: '进阶', pairs: 8, cols: 4, rows: 4 },
    { name: '大师·加赛', pairs: 12, cols: 6, rows: 4, bonus: 50 },
  ];
  const TINTS = ['#3f8cff', '#ff8a3d', '#2fbfa8', '#ffc94a', '#a06bff', '#f25f8f', '#56d98b', '#ff6f61', '#4fb0ff', '#e9a52c', '#c95a48', '#5f7cc4'];

  let gridEl, inited = false;
  let level = 0, state = 'idle', active = false;
  let deck = [], cards = [], first = null, second = null, locked = false;
  let matches = 0, moves = 0, elapsed = 0, pending = null, dealTimer = 0;
  let backUrl = '';

  function init() {
    if (inited) return;
    gridEl = document.getElementById('mem-grid');
    if (!gridEl) return;
    backUrl = TH.pixelIcon('mask');
    inited = true;
  }

  function start(lv) {
    init();
    if (!inited) return;
    level = TH.clamp(lv === undefined ? level : lv, 0, LEVELS.length - 1);
    const cfg = LEVELS[level];
    const icons = TH.shuffle(ICONS).slice(0, cfg.pairs);
    const pairs = [];
    icons.forEach((ic, i) => { pairs.push({ icon: ic, tint: TINTS[i % TINTS.length] }); pairs.push({ icon: ic, tint: TINTS[i % TINTS.length] }); });
    deck = TH.shuffle(pairs);
    matches = 0; moves = 0; elapsed = 0; first = null; second = null; pending = null;
    locked = true; dealTimer = 0.55;
    renderGrid(cfg);
    state = 'playing'; active = true;
  }

  function renderGrid(cfg) {
    gridEl.innerHTML = '';
    gridEl.style.setProperty('--cols', cfg.cols);
    gridEl.className = 'mem-grid cols-' + cfg.cols + ' rows-' + cfg.rows;
    cards = deck.map((c, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mem-card';
      btn.dataset.idx = String(i);
      btn.setAttribute('aria-label', '卡片 ' + (i + 1));
      btn.innerHTML =
        '<div class="mem-inner">' +
          '<div class="mem-face mem-back"><img src="' + backUrl + '" alt=""></div>' +
          '<div class="mem-face mem-front" style="--tint:' + c.tint + '"><img src="' + TH.pixelIcon(c.icon) + '" alt=""></div>' +
        '</div>';
      btn.addEventListener('click', (e) => { e.preventDefault(); onCardClick(i); });
      gridEl.appendChild(btn);
      return { el: btn, icon: c.icon, state: 'down' };
    });
  }

  function onCardClick(i) {
    if (state !== 'playing' || !active || locked) return;
    const card = cards[i];
    if (!card || card.state !== 'down') return;
    if (first && first.i === i) return;
    card.state = 'up'; card.el.classList.add('flipped');
    Sfx.flip();
    if (!first) { first = { i, card }; return; }
    second = { i, card };
    moves++;
    locked = true;
    if (first.card.icon === second.card.icon) {
      const a = first, b = second; first = null; second = null;
      pending = { t: 0.34, fn: () => {
        a.card.state = 'matched'; b.card.state = 'matched';
        a.card.el.classList.add('matched'); b.card.el.classList.add('matched');
        matches++;
        Sfx.match();
        if (matches >= LEVELS[level].pairs) levelClear();
        else locked = false;
      }};
    } else {
      const a = first, b = second; first = null; second = null;
      a.card.el.classList.add('wrong'); b.card.el.classList.add('wrong');
      pending = { t: 0.78, fn: () => {
        a.card.state = 'down'; b.card.state = 'down';
        a.card.el.classList.remove('flipped', 'wrong'); b.card.el.classList.remove('flipped', 'wrong');
        Sfx.back();
        locked = false;
      }};
    }
  }

  function levelClear() {
    if (state !== 'playing') return;
    state = 'levelClear'; active = false; locked = true;
    const cfg = LEVELS[level];
    const nextCfg = LEVELS[level + 1];
    Sfx.levelUp();
    if (cfg.bonus) {
      if (Memory.onWin) Memory.onWin({ levels: LEVELS.length, moves, elapsed, pairs: cfg.pairs, bonus: cfg.bonus });
    } else if (nextCfg && !nextCfg.bonus) {
      if (Memory.onLevelClear) Memory.onLevelClear({ level, next: level + 1, moves, elapsed, pairs: cfg.pairs });
    } else {
      if (Memory.onWin) Memory.onWin({ levels: LEVELS.length, moves, elapsed, pairs: cfg.pairs });
    }
  }

  function stop() { state = 'idle'; active = false; pending = null; locked = true; }
  function nextLevel() { if (level < LEVELS.length - 1) start(level + 1); }
  function restartLevel() { start(level); }

  function update(dt) {
    if (!inited || !active) return;
    if (state === 'playing') {
      elapsed += dt;
      if (dealTimer > 0) { dealTimer -= dt; if (dealTimer <= 0 && !first) locked = false; }
      if (pending) {
        pending.t -= dt;
        if (pending.t <= 0) { const fn = pending.fn; pending = null; fn(); }
      }
    }
  }

  function getHud() {
    const cfg = LEVELS[level];
    const mainCount = LEVELS.filter((l) => !l.bonus).length;
    return {
      level, levelName: cfg.name, levelCount: mainCount, mainCount,
      bonus: !!cfg.bonus, bonusCoins: cfg.bonus || 0,
      pairs: cfg.pairs, pairsFound: matches, moves, elapsed, state, lock: locked, cols: cfg.cols,
    };
  }

  function debugMatchAll() {
    if (state !== 'playing') return;
    cards.forEach((c) => { c.state = 'matched'; c.el.classList.add('flipped', 'matched'); });
    matches = LEVELS[level].pairs;
    levelClear();
  }

  const Memory = {
    init, start, stop, update, nextLevel, restartLevel, getHud, levels: LEVELS,
    onLevelClear: null, onWin: null,
    get active() { return active; },
    get state() { return state; },
    get level() { return level; },
    debug: {
      deck() { return deck.map((c) => c.icon); },
      click(i) { onCardClick(i); },
      tiles() { return cards.map((c, i) => ({ i, icon: c.icon, state: c.state })); },
      solvePair() {
        if (state !== 'playing' || locked) return false;
        const down = cards.map((c, i) => ({ c, i })).filter((x) => x.c.state === 'down');
        for (let x = 0; x < down.length; x++) for (let y = x + 1; y < down.length; y++) {
          if (down[x].c.icon === down[y].c.icon) { onCardClick(down[x].i); onCardClick(down[y].i); return true; }
        }
        return false;
      },
      finishPairs() { if (state === 'playing') { locked = false; pending = null; debugMatchAll(); } },
      state() { return { level, state, active, matches, moves, elapsed, locked, pending: pending ? pending.t : 0 }; },
    },
  };
  TH.Memory = Memory;
})();
