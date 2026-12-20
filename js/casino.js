'use strict';
// 好运娱乐场：老虎机（30 金币一次）、骰宝（猜大小 / 押点数 / 围骰）、单挑 AI 德州扑克
(function () {
  const TH = window.TH;
  const $ = (id) => document.getElementById(id);
  const Sfx = window.Sfx || {};
  function sfx(n, a) { try { if (typeof Sfx[n] === 'function') Sfx[n](a); } catch (e) { /* 忽略 */ } }

  const Casino = (window.Casino = {});
  let inited = false, isOpen = false, tab = 'slots', fastAi = false;
  let opts = null;

  function credit(n) {
    n = Math.floor(Number(n) || 0);
    if (!n || !opts) return 0;
    const r = opts.addCoins(n);
    if (r && typeof r.balance === 'number') return r.balance;
    return opts.getCoins();
  }
  function coins() { return opts ? opts.getCoins() : 0; }
  function toast(t, ms) { if (opts && opts.toast) opts.toast(t, ms || 2000); }

  // ============================================================
  // 一、老虎机
  // ============================================================
  const SLOT_COST = 30;
  // 权重合计 100；pay3 = 三连相同奖金，pay2 = 两个相同奖金（金币）。理论返还率约 92.7%
  const SLOT_SYMBOLS = [
    { id: 'cherry', ch: '樱', color: '#ff5d7e', weight: 26, pay3: 150, pay2: 25 },
    { id: 'orange', ch: '橙', color: '#ff9330', weight: 22, pay3: 210, pay2: 30 },
    { id: 'bell', ch: '铃', color: '#f5b21b', weight: 16, pay3: 330, pay2: 45 },
    { id: 'star', ch: '星', color: '#e8b400', weight: 13, pay3: 540, pay2: 60 },
    { id: 'coin', ch: '币', color: '#c98a12', weight: 10, pay3: 1050, pay2: 75 },
    { id: 'diamond', ch: '钻', color: '#1f9bd1', weight: 8, pay3: 1800, pay2: 90 },
    { id: 'seven', ch: '7', color: '#d6234a', weight: 5, pay3: 5400, pay2: 120 },
  ];
  function newSlot() { return { busy: false, pending: null, spins: 0, net: 0, last: null, lastPrize: 0, lastKind: '', history: [], timers: [], intervals: [] }; }
  let slot = newSlot();

  function rollSym() {
    let r = Math.random() * 100, acc = 0;
    for (let i = 0; i < SLOT_SYMBOLS.length; i++) { acc += SLOT_SYMBOLS[i].weight; if (r < acc) return SLOT_SYMBOLS[i]; }
    return SLOT_SYMBOLS[0];
  }
  function symById(id) { for (let i = 0; i < SLOT_SYMBOLS.length; i++) if (SLOT_SYMBOLS[i].id === id) return SLOT_SYMBOLS[i]; return null; }
  function symByCh(ch) { for (let i = 0; i < SLOT_SYMBOLS.length; i++) if (SLOT_SYMBOLS[i].ch === ch) return SLOT_SYMBOLS[i]; return null; }
  function normalizeSym(x) {
    if (x && typeof x === 'object') { return (x.id && symById(x.id)) || (x.ch && symByCh(x.ch)) || SLOT_SYMBOLS[0]; }
    const s = String(x == null ? '' : x);
    return symByCh(s) || symById(s) || symById(s.toLowerCase()) || SLOT_SYMBOLS[0];
  }
  function slotPrize(res) {
    const a = res[0], b = res[1], c = res[2];
    if (a.id === b.id && b.id === c.id) return { prize: a.pay3, kind: 'three', sym: a };
    let pair = null;
    if (a.id === b.id) pair = a; else if (b.id === c.id) pair = b; else if (a.id === c.id) pair = a;
    if (pair) return { prize: pair.pay2, kind: 'pair', sym: pair };
    return { prize: 0, kind: 'none', sym: null };
  }
  function slotRtpTheory() {
    let r = 0;
    for (let i = 0; i < SLOT_SYMBOLS.length; i++) {
      const s = SLOT_SYMBOLS[i], p = s.weight / 100;
      r += (p * p * p * s.pay3) / SLOT_COST + (3 * p * p * (1 - p) * s.pay2) / SLOT_COST;
    }
    return r;
  }

  function paintCell(cell, sym) { cell.textContent = sym.ch; cell.style.setProperty('--sc', sym.color); }
  function paintReels(res) {
    const reels = document.querySelectorAll('#slot-reels .slot-reel');
    for (let i = 0; i < reels.length; i++) {
      const cells = reels[i].querySelectorAll('.slot-cell');
      paintCell(cells[0], rollSym());
      paintCell(cells[1], res && res[i] ? res[i] : rollSym());
      paintCell(cells[2], rollSym());
    }
  }
  function setSlotResult(text, cls) {
    const el = $('slot-result'); if (!el) return;
    el.textContent = text; el.className = 'slot-result' + (cls ? ' ' + cls : '');
  }
  function clearSlotTimers() {
    slot.timers.forEach((t) => clearTimeout(t)); slot.timers = [];
    slot.intervals.forEach((t) => clearInterval(t)); slot.intervals = [];
  }

  function spinSlots(forced) {
    if (!isOpen || !opts) return { ok: false, reason: 'closed' };
    if (slot.busy) return { ok: false, reason: 'busy' };
    if (coins() < SLOT_COST) { toast('金币不够：老虎机每次要 ' + SLOT_COST + ' 金币，去训练屋赚一点再来！', 2400); sfx('wrong'); return { ok: false, reason: 'poor' }; }
    credit(-SLOT_COST);
    const res = (forced && forced.length === 3)
      ? [normalizeSym(forced[0]), normalizeSym(forced[1]), normalizeSym(forced[2])]
      : [rollSym(), rollSym(), rollSym()];
    slot.busy = true; slot.pending = res;
    setSlotResult('老虎机转动中……', '');
    renderSlots(); renderWallet();
    const reels = document.querySelectorAll('#slot-reels .slot-reel');
    const stops = [560, 900, 1260];
    for (let i = 0; i < reels.length; i++) {
      const cells = reels[i].querySelectorAll('.slot-cell');
      const iv = setInterval(() => {
        paintCell(cells[0], rollSym()); paintCell(cells[1], rollSym()); paintCell(cells[2], rollSym());
      }, 70);
      slot.intervals.push(iv);
      const tm = setTimeout(() => {
        clearInterval(iv);
        paintCell(cells[0], rollSym()); paintCell(cells[2], rollSym()); paintCell(cells[1], res[i]);
        if (i === 2) settleSlots(res);
      }, stops[i]);
      slot.timers.push(tm);
    }
    sfx('tick');
    return { ok: true, result: res.map((s) => s.id) };
  }

  function settleSlots(res) {
    clearSlotTimers();
    slot.busy = false; slot.pending = null;
    const r = slotPrize(res);
    const prize = r.prize;
    if (prize > 0) credit(prize);
    slot.spins++; slot.net += prize - SLOT_COST;
    slot.last = res.map((s) => s.id); slot.lastPrize = prize; slot.lastKind = r.kind;
    slot.history.unshift({ res: res.map((s) => s.id), prize: prize });
    if (slot.history.length > 8) slot.history.length = 8;
    if (prize > 0) setSlotResult('中奖！' + (r.kind === 'three' ? '三连「' + r.sym.ch + '」' : '两个「' + r.sym.ch + '」') + ' · 赢得 ' + prize + ' 金币', 'win');
    else setSlotResult('差一点，这次没中。再转一把试试？', 'lose');
    renderSlots(); renderWallet();
    if (prize >= SLOT_COST * 20) sfx('levelUp'); else if (prize > 0) sfx('win'); else sfx('miss');
  }

  function slotsHtml() {
    const reels = [0, 1, 2].map(() => '<div class="slot-reel"><div class="slot-cell"></div><div class="slot-cell mid"></div><div class="slot-cell"></div></div>').join('');
    const rows = SLOT_SYMBOLS.slice().sort((a, b) => b.pay3 - a.pay3).map((s) =>
      '<tr><td><span class="slot-sym" style="--sc:' + s.color + '">' + s.ch + '</span></td><td>三连相同</td><td class="pay-win">' + s.pay3 + '</td><td>两个相同</td><td class="pay-win">' + s.pay2 + '</td></tr>').join('');
    return '<div class="casino-grid slots-grid">' +
      '<div class="game-card">' +
        '<div class="gc-head"><b>幸运三连老虎机</b><small>每次 ' + SLOT_COST + ' 金币 · 三个图案相同中大奖，两个相同也有小奖（中奖线为中间一排）</small></div>' +
        '<div class="slot-machine"><div class="slot-frame"><div class="slot-paytag">中奖线</div><div class="slot-reels" id="slot-reels">' + reels + '</div><div class="slot-paytag right">中奖线</div></div></div>' +
        '<div class="slot-result" id="slot-result">按下按钮转动老虎机</div>' +
        '<div class="slot-actions"><button class="btn btn-primary btn-lg" id="btn-slot-spin" type="button" data-cs-act="slot-spin">转动老虎机 · ' + SLOT_COST + ' 金币</button></div>' +
        '<div class="casino-stats" id="slot-stats"></div>' +
        '<div class="slot-history" id="slot-history"></div>' +
      '</div>' +
      '<div class="game-card">' +
        '<div class="gc-head"><b>赔付表</b><small>中奖金额已换算成金币，每次下注固定 ' + SLOT_COST + ' 金币</small></div>' +
        '<table class="pay-table"><thead><tr><th>图案</th><th>结果</th><th>赢得</th><th>结果</th><th>赢得</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="gc-note">三个滚轮各自独立随机：权重越高越常见，赔付越高越难中。</div>' +
      '</div>' +
    '</div>';
  }

  function renderSlots() {
    const btn = $('btn-slot-spin'); if (!btn) return;
    btn.disabled = slot.busy;
    btn.textContent = slot.busy ? '转动中……' : '转动老虎机 · ' + SLOT_COST + ' 金币';
    const st = $('slot-stats');
    if (st) st.innerHTML = '已转 <b>' + slot.spins + '</b> 把 · 累计盈亏 <b class="' + (slot.net > 0 ? 'up' : slot.net < 0 ? 'down' : '') + '">' + (slot.net > 0 ? '+' : '') + slot.net + '</b> 金币 · 理论返还率 ' + (slotRtpTheory() * 100).toFixed(1) + '%';
    const hist = $('slot-history');
    if (hist) {
      hist.innerHTML = slot.history.length ? slot.history.map((h) => {
        const cells = h.res.map((id) => { const s = symById(id) || SLOT_SYMBOLS[0]; return '<span class="sh-chip" style="--sc:' + s.color + '">' + s.ch + '</span>'; }).join('');
        return '<span class="sh-item' + (h.prize > 0 ? ' hit' : '') + '">' + cells + '<em>' + (h.prize > 0 ? '+' + h.prize : '-' + SLOT_COST) + '</em></span>';
      }).join('') : '<small>还没有记录</small>';
    }
  }

  // ============================================================
  // 二、骰宝（三颗骰子）
  // ============================================================
  const SICBO_CHIPS = [5, 10, 20, 50];
  // 点数总和赔率（1 赔 N，含豹子）
  const SICBO_SUM_ODDS = { 4: 60, 17: 60, 5: 30, 16: 30, 6: 17, 15: 17, 7: 12, 14: 12, 8: 8, 13: 8, 9: 6, 10: 6, 11: 6, 12: 6 };
  const DIE_PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  function newSb() { return { chip: 10, bets: {}, busy: false, pending: null, last: [], lastTotal: 0, lastWin: 0, lastStaked: 0, rounds: 0, net: 0, history: [], timers: [], intervals: [] }; }
  let sb = newSb();

  function randDie() { return 1 + Math.floor(Math.random() * 6); }
  function dieHtml(n) {
    const pips = DIE_PIPS[n] || DIE_PIPS[1];
    let cells = '';
    for (let i = 1; i <= 9; i++) cells += pips.indexOf(i) >= 0 ? '<i class="on"></i>' : '<i></i>';
    return '<div class="die" data-v="' + n + '">' + cells + '</div>';
  }
  function sbTotal() { let t = 0; for (const k in sb.bets) t += sb.bets[k]; return t; }
  function validZone(z) {
    if (z === 'big' || z === 'small' || z === 'triple') return true;
    if (/^sum-(\d+)$/.test(z)) { const s = +z.slice(4); return s >= 4 && s <= 17; }
    if (/^trip-([1-6])$/.test(z)) return true;
    return false;
  }
  function zoneLabel(z) {
    if (z === 'big') return '大';
    if (z === 'small') return '小';
    if (z === 'triple') return '任意围骰';
    if (z.indexOf('sum-') === 0) return '总和 ' + z.slice(4);
    if (z.indexOf('trip-') === 0) { const v = z.slice(5); return '豹子 ' + v + v + v; }
    return z;
  }
  function setSbResult(text, cls) {
    const el = $('sicbo-result'); if (!el) return;
    el.textContent = text; el.className = 'sicbo-result' + (cls ? ' ' + cls : '');
  }
  function clearSbTimers() {
    sb.timers.forEach((t) => clearTimeout(t)); sb.timers = [];
    sb.intervals.forEach((t) => clearInterval(t)); sb.intervals = [];
  }

  function placeBet(zone, amt) {
    if (!isOpen || !opts) return { ok: false, reason: 'closed' };
    if (sb.busy) return { ok: false, reason: 'busy' };
    if (!validZone(zone)) return { ok: false, reason: 'zone' };
    amt = Math.round(Number(amt) || 0);
    if (!(amt > 0)) amt = sb.chip;
    if (coins() < amt) { toast('金币不够下这一注了', 1800); sfx('wrong'); return { ok: false, reason: 'poor' }; }
    credit(-amt);
    sb.bets[zone] = (sb.bets[zone] || 0) + amt;
    sfx('coin');
    renderSicbo(); renderWallet();
    return { ok: true, zone: zone, amount: sb.bets[zone] };
  }
  function clearBets() {
    if (!isOpen || !opts) return { ok: false, reason: 'closed' };
    if (sb.busy) return { ok: false, reason: 'busy' };
    const t = sbTotal();
    if (t > 0) { credit(t); sfx('back'); toast('已清空下注，退还 ' + t + ' 金币', 1500); }
    sb.bets = {};
    renderSicbo(); renderWallet();
    return { ok: true, refund: t };
  }
  function rollDice(forced) {
    if (!isOpen || !opts) return { ok: false, reason: 'closed' };
    if (sb.busy) return { ok: false, reason: 'busy' };
    let dice;
    if (forced && forced.length === 3) dice = forced.map((v) => Math.max(1, Math.min(6, Math.round(Number(v)) || 1)));
    else dice = [randDie(), randDie(), randDie()];
    sb.busy = true; sb.pending = dice;
    setSbResult('骰盅摇动中……', '');
    renderSicbo();
    const box = $('sicbo-dice');
    if (box) box.innerHTML = dieHtml(randDie()) + dieHtml(randDie()) + dieHtml(randDie());
    const iv = setInterval(() => {
      const b = $('sicbo-dice');
      if (b) b.innerHTML = dieHtml(randDie()) + dieHtml(randDie()) + dieHtml(randDie());
    }, 80);
    sb.intervals.push(iv);
    const tm = setTimeout(() => { settleSicbo(dice); }, 820);
    sb.timers.push(tm);
    sfx('tick');
    return { ok: true, dice: dice.slice() };
  }

  function sicboResultOf(dice) {
    const total = dice[0] + dice[1] + dice[2];
    const allSame = dice[0] === dice[1] && dice[1] === dice[2];
    const isBig = total >= 11;
    let payout = 0, staked = 0;
    const wins = [];
    for (const zone in sb.bets) {
      const amt = sb.bets[zone]; staked += amt;
      let ret = 0;
      if (zone === 'big') { if (isBig && !allSame) ret = amt * 2; }
      else if (zone === 'small') { if (!isBig && !allSame) ret = amt * 2; }
      else if (zone === 'triple') { if (allSame) ret = amt * 31; }
      else if (zone.indexOf('sum-') === 0) { if (total === +zone.slice(4)) ret = amt * ((SICBO_SUM_ODDS[+zone.slice(4)] || 0) + 1); }
      else if (zone.indexOf('trip-') === 0) { if (allSame && dice[0] === +zone.slice(5)) ret = amt * 151; }
      if (ret > 0) { payout += ret; wins.push(zoneLabel(zone) + ' 赢 ' + ret); }
    }
    return { total: total, allSame: allSame, isBig: isBig, staked: staked, payout: payout, wins: wins };
  }

  function settleSicbo(dice) {
    clearSbTimers();
    sb.busy = false; sb.pending = null;
    const r = sicboResultOf(dice);
    if (r.payout > 0) credit(r.payout);
    sb.rounds++; sb.net += r.payout - r.staked;
    sb.last = dice.slice(); sb.lastTotal = r.total; sb.lastWin = r.payout; sb.lastStaked = r.staked;
    sb.history.unshift({ dice: dice.slice(), total: r.total, big: r.isBig, triple: r.allSame, win: r.payout, staked: r.staked });
    if (sb.history.length > 10) sb.history.length = 10;
    const box = $('sicbo-dice');
    if (box) box.innerHTML = dieHtml(dice[0]) + dieHtml(dice[1]) + dieHtml(dice[2]);
    const kindTxt = r.allSame ? '围骰！' : (r.isBig ? '大' : '小');
    let msg;
    if (r.staked === 0) msg = '开出 ' + dice.join(' + ') + ' = ' + r.total + ' 点（' + kindTxt + '）。这局没下注。';
    else if (r.payout > r.staked) msg = '开出 ' + dice.join(' + ') + ' = ' + r.total + ' 点（' + kindTxt + '）· 赢得 ' + r.payout + ' 金币！' + (r.wins.length ? '（' + r.wins.join('，') + '）' : '');
    else if (r.payout > 0) msg = '开出 ' + dice.join(' + ') + ' = ' + r.total + ' 点（' + kindTxt + '）· 收回 ' + r.payout + ' 金币。';
    else msg = '开出 ' + dice.join(' + ') + ' = ' + r.total + ' 点（' + (r.allSame ? '围骰，大小通杀' : kindTxt) + '）· 这局押的 ' + r.staked + ' 金币没了。';
    setSbResult(msg, r.payout > r.staked ? 'win' : (r.payout > 0 ? 'even' : 'lose'));
    sb.bets = {};
    renderSicbo(); renderWallet();
    if (r.payout > 0 && r.payout >= r.staked * 5) sfx('levelUp'); else if (r.payout > r.staked) sfx('win'); else if (r.payout > 0) sfx('ok'); else sfx('miss');
  }

  function sicboHtml() {
    const chips = SICBO_CHIPS.map((v) => '<button class="chip-btn' + (v === sb.chip ? ' active' : '') + '" type="button" data-cs-act="sb-chip" data-chip="' + v + '">' + v + '</button>').join('');
    let sums = '';
    for (let s = 4; s <= 17; s++) {
      sums += '<button class="sicbo-zone sum" type="button" data-cs-act="sb-zone" data-zone="sum-' + s + '"><b>' + s + '</b><small>1 赔 ' + SICBO_SUM_ODDS[s] + '</small><span class="sz-bet" data-bet="sum-' + s + '"></span></button>';
    }
    let trips = '';
    for (let v = 1; v <= 6; v++) {
      trips += '<button class="sicbo-zone trip" type="button" data-cs-act="sb-zone" data-zone="trip-' + v + '"><b>' + v + ' ' + v + ' ' + v + '</b><small>1 赔 150</small><span class="sz-bet" data-bet="trip-' + v + '"></span></button>';
    }
    return '<div class="casino-grid sicbo-grid">' +
      '<div class="game-card sicbo-card">' +
        '<div class="gc-head"><b>骰宝</b><small>三颗骰子 · 先选筹码面额，再点下注区域，可押多个区域；下注立即扣币，未开局前可清空退还</small></div>' +
        '<div class="sicbo-stage">' +
          '<div class="sicbo-dice" id="sicbo-dice">' + dieHtml(4) + dieHtml(5) + dieHtml(6) + '</div>' +
          '<div class="sicbo-result" id="sicbo-result">选好筹码，点下面的区域下注</div>' +
        '</div>' +
        '<div class="sicbo-bar">' +
          '<div class="sicbo-chips" id="sicbo-chips"><span class="sc-label">筹码</span>' + chips + '</div>' +
          '<div class="sicbo-actions"><button class="btn btn-primary btn-lg" id="btn-sicbo-roll" type="button" data-cs-act="sb-roll">掷骰子</button><button class="btn btn-ghost" id="btn-sicbo-clear" type="button" data-cs-act="sb-clear">清空下注（退还金币）</button></div>' +
        '</div>' +
        '<div class="sicbo-board" id="sicbo-board">' +
          '<div class="sb-row main">' +
            '<button class="sicbo-zone big" type="button" data-cs-act="sb-zone" data-zone="big"><b>大</b><small>11–17 · 1 赔 1 · 围骰通杀</small><span class="sz-bet" data-bet="big"></span></button>' +
            '<button class="sicbo-zone small" type="button" data-cs-act="sb-zone" data-zone="small"><b>小</b><small>4–10 · 1 赔 1 · 围骰通杀</small><span class="sz-bet" data-bet="small"></span></button>' +
            '<button class="sicbo-zone triple" type="button" data-cs-act="sb-zone" data-zone="triple"><b>任意围骰</b><small>三颗一样 · 1 赔 30</small><span class="sz-bet" data-bet="triple"></span></button>' +
          '</div>' +
          '<div class="sb-sub">点数总和（4–17，含豹子）</div>' +
          '<div class="sb-totals">' + sums + '</div>' +
          '<div class="sb-sub">指定豹子（如 6 6 6）</div>' +
          '<div class="sb-triples">' + trips + '</div>' +
        '</div>' +
        '<div class="casino-stats" id="sicbo-stats"></div>' +
        '<div class="sicbo-history" id="sicbo-history"></div>' +
      '</div>' +
      '<div class="game-card sicbo-rules-card">' +
        '<div class="gc-head"><b>规则速查</b><small>按现实骰宝规则换算成金币</small></div>' +
        '<ul class="rule-list">' +
          '<li><b>大</b>：三颗骰子总点数 11–17，1 赔 1（开出围骰则大小通杀）</li>' +
          '<li><b>小</b>：总点数 4–10，1 赔 1（围骰通杀）</li>' +
          '<li><b>任意围骰</b>：三颗一样（不分点数），1 赔 30</li>' +
          '<li><b>指定豹子</b>：押中具体某个豹子，1 赔 150</li>' +
          '<li><b>点数总和</b>：4/17 赔 60，5/16 赔 30，6/15 赔 17，7/14 赔 12，8/13 赔 8，9–12 赔 6</li>' +
          '<li>小贴士：先点「筹码」选面额，再点区域下注；「清空下注」会把已押金币全额退还</li>' +
        '</ul>' +
      '</div>' +
    '</div>';
  }

  function renderSicbo() {
    const rollBtn = $('btn-sicbo-roll'); if (!rollBtn) return;
    rollBtn.disabled = sb.busy;
    rollBtn.textContent = sb.busy ? '摇骰中……' : '掷骰子';
    const clearBtn = $('btn-sicbo-clear'); if (clearBtn) clearBtn.disabled = sb.busy;
    const chips = document.querySelectorAll('#sicbo-chips .chip-btn');
    for (let i = 0; i < chips.length; i++) chips[i].classList.toggle('active', +chips[i].getAttribute('data-chip') === sb.chip);
    const zones = document.querySelectorAll('#sicbo-board .sicbo-zone');
    for (let i = 0; i < zones.length; i++) zones[i].disabled = sb.busy;
    const bets = document.querySelectorAll('#sicbo-board .sz-bet');
    for (let i = 0; i < bets.length; i++) {
      const z = bets[i].getAttribute('data-bet'), v = sb.bets[z] || 0;
      bets[i].textContent = v > 0 ? v : '';
      bets[i].classList.toggle('has', v > 0);
    }
    const st = $('sicbo-stats');
    if (st) st.innerHTML = '已开 <b>' + sb.rounds + '</b> 局 · 累计盈亏 <b class="' + (sb.net > 0 ? 'up' : sb.net < 0 ? 'down' : '') + '">' + (sb.net > 0 ? '+' : '') + sb.net + '</b> 金币 · 当前下注 <b>' + sbTotal() + '</b> 金币';
    const hist = $('sicbo-history');
    if (hist) {
      hist.innerHTML = sb.history.length ? sb.history.map((h) =>
        '<span class="sbh-item' + (h.win > 0 ? ' hit' : '') + '"><b>' + h.dice.join('·') + '</b><small>' + h.total + ' 点 ' + (h.triple ? '围骰' : h.big ? '大' : '小') + '</small><em>' + (h.win > 0 ? '+' + h.win : (h.staked > 0 ? '-' + h.staked : '—')) + '</em></span>').join('') : '<small>还没有开奖记录</small>';
    }
  }

  // ============================================================
  // 三、单挑 AI 德州扑克（有限注额、无上限加注，双方筹码相同避免边池）
  // ============================================================
  const POKER_BUYIN = 200, SB = 10, BB = 20;
  const RANK_CH = '23456789TJQKA';
  const SUIT_CH = ['s', 'h', 'd', 'c'];
  const SUIT_SYM = ['♠', '♥', '♦', '♣'];
  const POKER_CAT_NAMES = ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺'];
  function newPoker() {
    return {
      seated: false, stack: 0, ai: 0, pot: 0, phase: 'idle', handNo: 0, handStart: 0,
      deck: [], hole: [], aiHole: [], board: [],
      betP: 0, betA: 0, curBet: 0, lastRaise: BB,
      turn: '', actedP: false, actedA: false, busy: false, revealed: false,
      result: '', msg: '', log: [], aiTimer: 0,
      stats: { hands: 0, wins: 0, losses: 0, ties: 0, net: 0 },
    };
  }
  let poker = newPoker();

  function makeDeck() { const d = []; for (let i = 0; i < 52; i++) d.push(i); return d; }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function cardStr(c) { return RANK_CH[c >> 2] + SUIT_CH[c & 3]; }
  function parseCard(x) {
    if (typeof x === 'number' && x >= 0 && x < 52) return x;
    const str = String(x || '').trim();
    if (str.length < 2) return -1;
    const r = RANK_CH.indexOf(str[0].toUpperCase());
    const s = SUIT_CH.indexOf(str[1].toLowerCase());
    if (r < 0 || s < 0) return -1;
    return (r << 2) | s;
  }

  // 7 选 5 的 21 组下标
  const COMBOS5 = [];
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 4; b++) for (let c = b + 1; c < 5; c++) for (let d = c + 1; d < 6; d++) for (let e = d + 1; e < 7; e++) COMBOS5.push([a, b, c, d, e]);

  const _cnt = new Int8Array(13), _kick = new Int8Array(5);
  function eval5(c) {
    let flush = true, mask = 0, distinct = 0;
    const s0 = c[0] & 3;
    _cnt.fill(0);
    for (let i = 0; i < 5; i++) {
      const card = c[i], r = card >> 2;
      if ((card & 3) !== s0) flush = false;
      if (((mask >> r) & 1) === 0) { mask |= 1 << r; distinct++; }
      _cnt[r]++;
    }
    let straightHigh = -1;
    if (distinct === 5) {
      for (let hi = 12; hi >= 4; hi--) {
        const need = 0x1F << (hi - 4);
        if ((mask & need) === need) { straightHigh = hi; break; }
      }
      if (straightHigh < 0 && (mask & 0x100F) === 0x100F) straightHigh = 3;
    }
    let quad = -1, trip = -1, p1 = -1, p2 = -1;
    for (let r = 12; r >= 0; r--) {
      const n = _cnt[r];
      if (n === 4) quad = r;
      else if (n === 3) trip = r;
      else if (n === 2) { if (p1 < 0) p1 = r; else p2 = r; }
    }
    let cat;
    _kick[0] = _kick[1] = _kick[2] = _kick[3] = _kick[4] = -1;
    if (straightHigh >= 0 && flush) { cat = 8; _kick[0] = straightHigh; }
    else if (quad >= 0) {
      cat = 7; _kick[0] = quad;
      for (let r = 12; r >= 0; r--) if (_cnt[r] > 0 && r !== quad) { _kick[1] = r; break; }
    } else if (trip >= 0 && p1 >= 0) { cat = 6; _kick[0] = trip; _kick[1] = p1; }
    else if (flush) {
      cat = 5;
      let j = 0;
      for (let r = 12; r >= 0 && j < 5; r--) if (_cnt[r] > 0) _kick[j++] = r;
    } else if (straightHigh >= 0) { cat = 4; _kick[0] = straightHigh; }
    else if (trip >= 0) {
      cat = 3; _kick[0] = trip;
      let j = 1;
      for (let r = 12; r >= 0 && j < 3; r--) if (_cnt[r] > 0 && r !== trip) _kick[j++] = r;
    } else if (p1 >= 0 && p2 >= 0) {
      cat = 2; _kick[0] = p1; _kick[1] = p2;
      for (let r = 12; r >= 0; r--) if (_cnt[r] > 0 && r !== p1 && r !== p2) { _kick[2] = r; break; }
    } else if (p1 >= 0) {
      cat = 1; _kick[0] = p1;
      let j = 1;
      for (let r = 12; r >= 0 && j < 4; r--) if (_cnt[r] > 0 && r !== p1) _kick[j++] = r;
    } else {
      cat = 0;
      let j = 0;
      for (let r = 12; r >= 0 && j < 5; r--) if (_cnt[r] > 0) _kick[j++] = r;
    }
    let score = cat;
    for (let i = 0; i < 5; i++) score = score * 16 + (_kick[i] >= 0 ? _kick[i] + 1 : 0);
    return score;
  }
  function nameOf(score) {
    const cat = Math.floor(score / 1048576);
    if (cat === 8) { const hi = Math.floor(score / 65536) % 16 - 1; return hi === 12 ? '皇家同花顺' : '同花顺'; }
    return POKER_CAT_NAMES[cat] || '高牌';
  }
  // 摊牌用的详细牌型说明：例如「同花 · A 高」「两对 · K8」「葫芦 · 9 带 4」，让同牌型的胜负一眼可读
  function labelOf(score) {
    const name = nameOf(score);
    const cat = Math.floor(score / 1048576);
    const r0 = Math.floor(score / 65536) % 16 - 1;
    const r1 = Math.floor(score / 4096) % 16 - 1;
    const r2 = Math.floor(score / 256) % 16 - 1;
    const r3 = Math.floor(score / 16) % 16 - 1;
    if (cat === 8) return r0 === 12 ? name : name + ' · ' + RANK_CH[r0] + ' 高';
    if (cat === 4) return name + ' · ' + RANK_CH[r0] + ' 高';
    if (cat === 0 || cat === 5) {
      let s = name + ' ·';
      for (let i = 0; i < 5; i++) { const r = Math.floor(score / Math.pow(16, 4 - i)) % 16 - 1; if (r >= 0) s += ' ' + RANK_CH[r]; }
      return s;
    }
    if (cat === 1) return name + ' · ' + RANK_CH[r0] + '，带 ' + RANK_CH[r1] + ' ' + RANK_CH[r2] + ' ' + RANK_CH[r3];
    if (cat === 3) return name + ' · ' + RANK_CH[r0] + '，带 ' + RANK_CH[r1] + ' ' + RANK_CH[r2];
    if (cat === 7) return name + ' · ' + RANK_CH[r0] + '，带 ' + RANK_CH[r1];
    if (cat === 2) return name + ' · ' + RANK_CH[r0] + RANK_CH[r1];
    if (cat === 6) return name + ' · ' + RANK_CH[r0] + ' 带 ' + RANK_CH[r1];
    return name;
  }
  const _buf5 = [0, 0, 0, 0, 0];
  function evalBest(cards) {
    if (cards.length === 5) { const s = eval5(cards); return { score: s, name: nameOf(s), label: labelOf(s) }; }
    let best = -1;
    for (let k = 0; k < COMBOS5.length; k++) {
      const cb = COMBOS5[k];
      _buf5[0] = cards[cb[0]]; _buf5[1] = cards[cb[1]]; _buf5[2] = cards[cb[2]]; _buf5[3] = cards[cb[3]]; _buf5[4] = cards[cb[4]];
      const s = eval5(_buf5);
      if (s > best) best = s;
    }
    return { score: best, name: nameOf(best), label: labelOf(best) };
  }
  // 蒙特卡洛胜率：随机对手两张 + 随机补齐公共牌
  function equityOf(hole, board, iters) {
    iters = iters || 90;
    const used = new Uint8Array(52);
    let i;
    for (i = 0; i < hole.length; i++) used[hole[i]] = 1;
    for (i = 0; i < board.length; i++) used[board[i]] = 1;
    const base = [];
    for (i = 0; i < 52; i++) if (!used[i]) base.push(i);
    const needBoard = 5 - board.length;
    const take = 2 + needBoard;
    let wins = 0, ties = 0;
    for (let it = 0; it < iters; it++) {
      const d = base.slice();
      for (i = 0; i < take; i++) {
        const j = i + Math.floor(Math.random() * (d.length - i));
        const t = d[i]; d[i] = d[j]; d[j] = t;
      }
      const b = board.slice();
      for (i = 0; i < needBoard; i++) b.push(d[2 + i]);
      const mine = evalBest(hole.concat(b)).score;
      const theirs = evalBest([d[0], d[1]].concat(b)).score;
      if (mine > theirs) wins++; else if (mine === theirs) ties++;
    }
    return (wins + ties * 0.5) / iters;
  }

  function pokerLog(line) {
    poker.log.push(line);
    if (poker.log.length > 80) poker.log.shift();
  }
  function phaseLabel(ph) {
    return { idle: '未入座', preflop: '翻牌前', flop: '翻牌圈', turn: '转牌圈', river: '河牌圈', handover: '本局结束', broke: '筹码不足' }[ph] || ph;
  }
  function cardHtml(c, hidden) {
    if (hidden) return '<div class="pcard back"></div>';
    const r = c >> 2, s = c & 3;
    return '<div class="pcard' + (s === 1 || s === 2 ? ' red' : '') + '"><span class="pc-r">' + RANK_CH[r] + '</span><span class="pc-s">' + SUIT_SYM[s] + '</span></div>';
  }

  function commit(who, amt) {
    const p = poker;
    const me = who === 'player';
    const avail = me ? p.stack : p.ai;
    amt = Math.max(0, Math.min(Math.round(amt), avail));
    if (me) { p.stack -= amt; p.betP += amt; } else { p.ai -= amt; p.betA += amt; }
    p.pot += amt;
    if (p.betP > p.curBet || p.betA > p.curBet) p.curBet = Math.max(p.betP, p.betA);
    return amt;
  }

  function startTurn(who) {
    poker.turn = who;
    poker.busy = who === 'ai';
    renderPoker();
    if (who === 'ai') scheduleAi();
  }

  function finishHand(msg, revealed) {
    const p = poker;
    clearTimeout(p.aiTimer); p.aiTimer = 0;
    const delta = p.stack - p.handStart;
    p.stats.hands++; p.stats.net += delta;
    if (delta > 0) p.stats.wins++; else if (delta < 0) p.stats.losses++; else p.stats.ties++;
    p.phase = 'handover'; p.turn = ''; p.busy = false; p.revealed = !!revealed;
    p.result = msg;
    pokerLog(msg);
    renderPoker(); renderWallet();
    if (delta > 0) sfx('win'); else if (delta < 0) sfx('fail'); else sfx('ok');
  }

  function showdown() {
    const p = poker;
    p.revealed = true;
    const full = p.board.slice();
    const ps = evalBest(p.hole.concat(full));
    const as = evalBest(p.aiHole.concat(full));
    const pot = p.pot;
    let msg;
    if (ps.score > as.score) { p.stack += pot; msg = '摊牌：你以「' + ps.label + '」击败 AI 的「' + as.label + '」，赢得底池 ' + pot + ' 金币！'; }
    else if (ps.score < as.score) { p.ai += pot; msg = '摊牌：AI 以「' + as.label + '」胜过你的「' + ps.label + '」，AI 收下底池 ' + pot + ' 金币。'; }
    else {
      const half = Math.floor(pot / 2);
      p.stack += half; p.ai += pot - half;
      msg = '摊牌：双方都是「' + ps.label + '」，平分底池（你拿回 ' + half + ' 金币）。';
    }
    pokerLog('摊牌 — 你：' + p.hole.map(cardStr).join(' ') + '（' + ps.label + '） / AI：' + p.aiHole.map(cardStr).join(' ') + '（' + as.label + '） / 公共牌：' + full.map(cardStr).join(' '));
    finishHand(msg, true);
  }

  function advanceStreet() {
    const p = poker;
    p.betP = 0; p.betA = 0; p.curBet = 0; p.lastRaise = BB;
    p.actedP = false; p.actedA = false;
    const order = ['preflop', 'flop', 'turn', 'river'];
    const idx = order.indexOf(p.phase);
    if (idx >= 3) { showdown(); return; }
    p.phase = order[idx + 1];
    if (p.phase === 'flop') {
      p.board.push(p.deck.pop(), p.deck.pop(), p.deck.pop());
      pokerLog('翻牌：' + p.board.map(cardStr).join(' '));
    } else {
      const c = p.deck.pop(); p.board.push(c);
      pokerLog((p.phase === 'turn' ? '转牌：' : '河牌：') + cardStr(c));
    }
    const allinLocked = p.stack <= 0 || p.ai <= 0;
    if (allinLocked) {
      p.revealed = true; p.busy = true; p.turn = '';
      renderPoker();
      p.aiTimer = setTimeout(() => { p.aiTimer = 0; advanceStreet(); }, fastAi ? 70 : 850);
      return;
    }
    startTurn('ai');
  }

  function act(who, action, amount) {
    const p = poker;
    if (!p.seated) return { ok: false, reason: 'not_seated' };
    if (p.turn !== who) return { ok: false, reason: 'not_turn' };
    if (order_of(p.phase) < 0) return { ok: false, reason: 'phase' };
    const me = who === 'player';
    const name = me ? '你' : 'AI';
    const myBetK = me ? 'betP' : 'betA', oppBetK = me ? 'betA' : 'betP';
    const myStackK = me ? 'stack' : 'ai', oppStackK = me ? 'ai' : 'stack';
    const toCall = Math.max(0, p.curBet - p[myBetK]);
    const myTotal = p[myStackK] + p[myBetK];
    const maxTo = Math.min(myTotal, p[oppStackK] + p[oppBetK]);
    if (action === 'call') action = toCall === 0 ? 'check' : 'call';
    if (action === 'check' && toCall > 0) action = 'call';
    if (action === 'allin') {
      if (myTotal <= p.curBet) action = toCall > 0 ? 'call' : 'check';
      else { action = 'raise'; amount = maxTo; }
    }
    if (action === 'raise' && maxTo <= p.curBet) action = toCall > 0 ? 'call' : 'check';

    if (action === 'fold') {
      p[oppStackK] += p.pot;
      finishHand(name + '弃牌，' + (me ? 'AI 老千' : '你') + '收下底池 ' + p.pot + ' 金币（未摊牌）', false);
      return { ok: true, action: 'fold' };
    }
    if (action === 'check') {
      if (me) p.actedP = true; else p.actedA = true;
      pokerLog(name + '过牌。');
      sfx('click');
    } else if (action === 'call') {
      const paid = commit(who, toCall);
      if (me) p.actedP = true; else p.actedA = true;
      pokerLog(paid < toCall ? name + '全下 ' + paid + ' 跟注！' : name + '跟注 ' + paid + '。');
      sfx('coin');
    } else if (action === 'raise') {
      let to = Math.round(Number(amount) || 0);
      const minTo = Math.min(maxTo, p.curBet + p.lastRaise);
      if (!(to > p.curBet)) to = minTo;
      to = Math.min(maxTo, Math.max(minTo, to));
      const prev = p.curBet;
      const paid = commit(who, to - p[myBetK]);
      if (p[myBetK] > prev) p.lastRaise = Math.max(BB, p[myBetK] - prev);
      if (me) { p.actedP = true; p.actedA = false; } else { p.actedA = true; p.actedP = false; }
      const allin = (me ? p.stack : p.ai) <= 0;
      pokerLog(allin ? name + '全下到 ' + p[myBetK] + '！' : name + '加注到 ' + p[myBetK] + '（本次投入 ' + paid + '）。');
      sfx('coin');
    } else {
      return { ok: false, reason: 'action' };
    }
    const opp = me ? 'ai' : 'player';
    const allinLocked = (p.stack <= 0 || p.ai <= 0) && p.betP === p.betA;
    if (allinLocked || (p.actedP && p.actedA && p.betP === p.betA)) { advanceStreet(); return { ok: true, action: action }; }
    startTurn(opp);
    return { ok: true, action: action };
  }
  function order_of(ph) { return ['preflop', 'flop', 'turn', 'river'].indexOf(ph); }

  function scheduleAi() {
    const p = poker;
    clearTimeout(p.aiTimer);
    p.aiTimer = setTimeout(() => { p.aiTimer = 0; aiAct(); }, fastAi ? 40 : 520);
  }
  function aiAct() {
    const p = poker;
    if (!p.seated || p.turn !== 'ai') return;
    if (order_of(p.phase) < 0) return;
    const toCall = Math.max(0, p.curBet - p.betA);
    const myTotal = p.ai + p.betA, oppTotal = p.stack + p.betP;
    const maxTo = Math.min(myTotal, oppTotal);
    const canRaise = maxTo > p.curBet && p.ai > 0;
    const eq = equityOf(p.aiHole, p.board, p.board.length === 0 ? 80 : 100);
    const raiseLine = p.board.length === 0 ? 0.60 : (p.board.length === 3 ? 0.67 : 0.72);
    let action = 'check', amount = 0;
    if (canRaise && eq > raiseLine + (Math.random() - 0.5) * 0.05) {
      action = 'raise';
      amount = Math.round((p.curBet + Math.max(p.lastRaise, p.pot * 0.6)) / 10) * 10;
    } else if (toCall > 0) {
      const potOdds = toCall / (p.pot + toCall);
      const cheap = toCall <= BB && eq > 0.22;
      action = (eq > potOdds * 0.92 || cheap) ? 'call' : 'fold';
    }
    const r = act('ai', action, amount);
    if (!r || !r.ok) act('ai', toCall > 0 ? 'call' : 'check', 0);
  }

  function playerAct(action, amount) {
    const p = poker;
    if (!p.seated) return { ok: false, reason: 'not_seated' };
    if (p.turn !== 'player') return { ok: false, reason: 'not_turn' };
    const r = act('player', action, amount);
    renderPoker(); renderWallet();
    return r;
  }

  function pokerSeat() {
    const p = poker;
    if (p.seated) return { ok: false, reason: 'seated' };
    if (!opts) return { ok: false, reason: 'closed' };
    if (coins() < POKER_BUYIN) { toast('入座需带入 ' + POKER_BUYIN + ' 金币，金币不足，先去训练屋赚一点吧', 2400); sfx('wrong'); return { ok: false, reason: 'poor' }; }
    credit(-POKER_BUYIN);
    p.seated = true; p.stack = POKER_BUYIN; p.ai = POKER_BUYIN; p.handNo = 0;
    p.log = []; p.stats = { hands: 0, wins: 0, losses: 0, ties: 0, net: 0 };
    p.result = '';
    sfx('buy');
    toast('已带入 ' + POKER_BUYIN + ' 金币入座，离桌时筹码会自动兑回', 2200);
    pokerLog('你带着 ' + POKER_BUYIN + ' 金币入座，AI「老千」也拍出 ' + POKER_BUYIN + '。');
    pokerNewHand();
    return { ok: true };
  }

  function pokerNewHand() {
    const p = poker;
    if (!p.seated) return { ok: false, reason: 'not_seated' };
    if (!opts) return { ok: false, reason: 'closed' };
    clearTimeout(p.aiTimer); p.aiTimer = 0;
    if (p.stack < BB) {
      if (coins() >= POKER_BUYIN) { credit(-POKER_BUYIN); p.stack += POKER_BUYIN; pokerLog('筹码见底，自动补充：再带入 ' + POKER_BUYIN + ' 金币。'); }
      else { p.phase = 'broke'; p.turn = ''; p.busy = false; p.msg = '筹码不足 20，钱包金币也不够再带入 ' + POKER_BUYIN + '，先离桌去赚金币吧。'; renderPoker(); return { ok: false, reason: 'poor' }; }
    }
    if (p.ai < BB) { p.ai += POKER_BUYIN; pokerLog('AI 补充了 ' + POKER_BUYIN + ' 筹码。'); }
    p.handNo++;
    p.deck = shuffle(makeDeck());
    p.hole = [p.deck.pop(), p.deck.pop()];
    p.aiHole = [p.deck.pop(), p.deck.pop()];
    p.board = [];
    p.pot = 0; p.revealed = false; p.busy = false;
    p.betP = 0; p.betA = 0; p.curBet = 0; p.lastRaise = BB;
    p.actedP = false; p.actedA = false;
    p.result = ''; p.msg = '';
    p.handStart = p.stack;
    // 盲注：玩家小盲 10 先行动，AI 大盲 20
    const sbAmt = Math.min(SB, p.stack), bbAmt = Math.min(BB, p.ai);
    p.stack -= sbAmt; p.betP = sbAmt; p.pot += sbAmt;
    p.ai -= bbAmt; p.betA = bbAmt; p.pot += bbAmt;
    p.curBet = Math.max(p.betP, p.betA); p.lastRaise = Math.max(BB, p.curBet);
    p.phase = 'preflop'; p.turn = 'player'; p.busy = false;
    pokerLog('—— 第 ' + p.handNo + ' 局 —— 你下小盲 ' + sbAmt + '，AI 下大盲 ' + bbAmt + '。');
    sfx('flip');
    if (p.stack <= 0) { p.actedP = true; startTurn('ai'); } else renderPoker();
    renderWallet();
    return { ok: true, handNo: p.handNo };
  }

  function pokerLeave() {
    const p = poker;
    if (!p.seated) return { ok: false, reason: 'not_seated' };
    clearTimeout(p.aiTimer); p.aiTimer = 0;
    const midHand = order_of(p.phase) >= 0;
    const refund = p.stack;
    if (refund > 0) credit(refund);
    p.seated = false; p.phase = 'idle'; p.turn = ''; p.busy = false;
    p.hole = []; p.aiHole = []; p.board = []; p.pot = 0; p.betP = 0; p.betA = 0; p.curBet = 0; p.revealed = false;
    p.msg = '';
    p.result = (midHand ? '中途离桌，当前底池不退。' : '') + '已离桌，兑回 ' + refund + ' 金币到钱包。';
    pokerLog('你离桌了' + (midHand ? '（中途离桌，底池不退）' : '') + '，兑回 ' + refund + ' 金币。');
    if (refund > 0) sfx('coin');
    toast('已离桌，牌桌筹码兑回 ' + refund + ' 金币', 2000);
    renderPoker(); renderWallet();
    return { ok: true, refund: refund };
  }

  function pokerHtml() {
    return '<div class="casino-grid poker-grid">' +
      '<div class="game-card poker-card">' +
        '<div class="gc-head"><b>单挑德州扑克</b><small>你 vs AI「老千」· 盲注 ' + SB + ' / ' + BB + ' · 带入 ' + POKER_BUYIN + ' 金币入座，离桌时筹码兑回金币</small></div>' +
        '<div class="poker-table">' +
          '<div class="poker-seat ai">' +
            '<div class="ps-head"><span class="ps-badge">AI</span><b>老千</b><span class="ps-stack">筹码 <b id="poker-ai-stack">0</b></span><span class="ps-bet" id="poker-ai-bet"></span></div>' +
            '<div class="ps-cards" id="poker-ai-cards"></div>' +
          '</div>' +
          '<div class="poker-middle">' +
            '<div class="poker-pot">底池 <b id="poker-pot">0</b></div>' +
            '<div class="poker-board" id="poker-board"></div>' +
            '<div class="poker-phase" id="poker-phase">未入座</div>' +
          '</div>' +
          '<div class="poker-seat me">' +
            '<div class="ps-head"><span class="ps-badge me">你</span><b id="poker-me-name">小偷</b><span class="ps-stack">筹码 <b id="poker-my-stack">0</b></span><span class="ps-bet" id="poker-my-bet"></span></div>' +
            '<div class="ps-cards" id="poker-my-cards"></div>' +
          '</div>' +
        '</div>' +
        '<div class="poker-result" id="poker-result">带入 200 金币入座，和 AI 单挑德州扑克</div>' +
        '<div class="poker-actions" id="poker-actions"></div>' +
        '<div class="casino-stats" id="poker-stats"></div>' +
      '</div>' +
      '<div class="game-card poker-log-card">' +
        '<div class="gc-head"><b>牌局记录</b><small>牌型从小到大：高牌 &lt; 一对 &lt; 两对 &lt; 三条 &lt; 顺子 &lt; 同花 &lt; 葫芦 &lt; 四条 &lt; 同花顺（你 2 张 + 公共 5 张里挑最大的 5 张）</small></div>' +
        '<div class="poker-log" id="poker-log"></div>' +
      '</div>' +
    '</div>';
  }

  function renderPoker() {
    const p = poker;
    const actBox = $('poker-actions'); if (!actBox) return;
    const nm = $('poker-me-name'); if (nm) nm.textContent = (opts && opts.playerName ? opts.playerName : '小偷') + '（你）';
    const setTxt = (id, t) => { const el = $(id); if (el) el.textContent = t; };
    setTxt('poker-ai-stack', String(p.ai));
    setTxt('poker-my-stack', String(p.stack));
    setTxt('poker-pot', String(p.pot));
    setTxt('poker-ai-bet', p.betA > 0 && order_of(p.phase) >= 0 ? '本轮已下 ' + p.betA : '');
    setTxt('poker-my-bet', p.betP > 0 && order_of(p.phase) >= 0 ? '本轮已下 ' + p.betP : '');
    const aiCards = $('poker-ai-cards');
    if (aiCards) {
      if (p.seated && p.aiHole.length === 2) aiCards.innerHTML = p.revealed ? cardHtml(p.aiHole[0]) + cardHtml(p.aiHole[1]) : cardHtml(0, true) + cardHtml(0, true);
      else aiCards.innerHTML = '';
    }
    const myCards = $('poker-my-cards');
    if (myCards) myCards.innerHTML = p.seated && p.hole.length === 2 ? cardHtml(p.hole[0]) + cardHtml(p.hole[1]) : '';
    const boardEl = $('poker-board');
    if (boardEl) {
      let bh = '';
      for (let i = 0; i < 5; i++) bh += i < p.board.length ? cardHtml(p.board[i]) : '<div class="pcard slot"></div>';
      boardEl.innerHTML = bh;
    }
    const phEl = $('poker-phase');
    if (phEl) {
      let t = phaseLabel(p.phase);
      if (order_of(p.phase) >= 0) t += p.turn === 'player' ? ' · 轮到你' : (p.turn === 'ai' ? ' · AI 思考中' : '');
      phEl.textContent = t;
    }
    const resEl = $('poker-result');
    if (resEl) {
      resEl.textContent = p.result || p.msg || (p.seated ? '小盲 10 / 大盲 20，祝你手气好。' : '带入 ' + POKER_BUYIN + ' 金币入座，和 AI 单挑德州扑克');
      resEl.className = 'poker-result' + (p.result ? (/你.*(赢|收下|平分)/.test(p.result) ? ' win' : /AI.*(赢|收下)/.test(p.result) ? ' lose' : '') : '');
    }
    // 操作按钮
    let html = '';
    if (!p.seated) {
      html += '<button class="btn btn-primary btn-lg" type="button" data-cs-act="pk-seat"' + (coins() < POKER_BUYIN ? ' disabled' : '') + '>入座并带入 ' + POKER_BUYIN + ' 金币</button>';
      html += '<small class="pk-note">' + (coins() < POKER_BUYIN ? '金币不足 ' + POKER_BUYIN + '，先去训练屋或娱乐场其他玩法赚一点' : '入座后筹码独立于钱包，离桌或离开娱乐场会自动兑回') + '</small>';
    } else if (order_of(p.phase) >= 0) {
      if (p.turn === 'player') {
        const toCall = Math.max(0, p.curBet - p.betP);
        const myTotal = p.stack + p.betP, oppTotal = p.ai + p.betA;
        const maxTo = Math.min(myTotal, oppTotal);
        const minTo = Math.min(maxTo, p.curBet + p.lastRaise);
        const potAfterCall = p.pot + toCall;
        let bigTo = Math.round((p.curBet + Math.max(p.lastRaise, potAfterCall * 0.7)) / 10) * 10;
        bigTo = Math.min(maxTo, Math.max(minTo, bigTo));
        html += '<button class="btn btn-danger" type="button" data-cs-act="pk-fold">弃牌</button>';
        if (toCall === 0) html += '<button class="btn btn-primary" type="button" data-cs-act="pk-check">过牌</button>';
        else html += '<button class="btn btn-primary" type="button" data-cs-act="pk-call">跟注 ' + Math.min(toCall, p.stack) + '</button>';
        if (maxTo > p.curBet) {
          html += '<button class="btn btn-ghost pk-raise" type="button" data-cs-act="pk-raise" data-to="' + minTo + '">加注到 ' + minTo + '</button>';
          if (bigTo > minTo) html += '<button class="btn btn-ghost pk-raise" type="button" data-cs-act="pk-raise" data-to="' + bigTo + '">加注到 ' + bigTo + '</button>';
          if (maxTo > bigTo) html += '<button class="btn btn-ghost pk-allin" type="button" data-cs-act="pk-allin">全下 ' + maxTo + '</button>';
        }
        html += '<button class="btn btn-mini" type="button" data-cs-act="pk-leave">离桌兑筹码</button>';
      } else {
        html += '<span class="pk-wait">AI 老千思考中……</span><button class="btn btn-mini" type="button" data-cs-act="pk-leave">离桌兑筹码</button>';
      }
    } else if (p.phase === 'handover') {
      const canNext = p.stack >= BB || coins() >= POKER_BUYIN;
      html += '<button class="btn btn-primary btn-lg" type="button" data-cs-act="pk-next"' + (canNext ? '' : ' disabled') + '>下一局</button>';
      html += '<button class="btn btn-ghost" type="button" data-cs-act="pk-leave">离桌，兑回 ' + p.stack + ' 金币</button>';
      if (p.stack < BB) html += '<small class="pk-note">' + (coins() >= POKER_BUYIN ? '筹码不足 20，下一局会自动再带入 ' + POKER_BUYIN + ' 金币' : '筹码和钱包金币都不够再带入，建议离桌') + '</small>';
    } else {
      html += '<button class="btn btn-ghost" type="button" data-cs-act="pk-leave">离桌，兑回 ' + p.stack + ' 金币</button>';
    }
    actBox.innerHTML = html;
    const stEl = $('poker-stats');
    if (stEl) stEl.innerHTML = '已玩 <b>' + p.stats.hands + '</b> 局 · 胜 <b>' + p.stats.wins + '</b> / 平 <b>' + p.stats.ties + '</b> / 负 <b>' + p.stats.losses + '</b> · 累计盈亏 <b class="' + (p.stats.net > 0 ? 'up' : p.stats.net < 0 ? 'down' : '') + '">' + (p.stats.net > 0 ? '+' : '') + p.stats.net + '</b> 金币';
    const logEl = $('poker-log');
    if (logEl) {
      logEl.innerHTML = p.log.length ? p.log.map((l) => '<div class="pl-line">' + l.replace(/</g, '&lt;') + '</div>').join('') : '<small>还没有牌局记录</small>';
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  // ============================================================
  // 通用：钱包、标签页、开关
  // ============================================================
  function renderWallet() {
    const c = $('casino-coins'); if (c) c.textContent = String(Math.max(0, Math.floor(coins())));
    const s = $('casino-stack'); if (s) s.textContent = String(poker.seated ? poker.stack : 0);
  }
  function renderAll() { renderWallet(); renderSlots(); renderSicbo(); renderPoker(); }

  function setTab(t) {
    if (['slots', 'sicbo', 'poker'].indexOf(t) < 0) t = 'slots';
    tab = t;
    const btns = document.querySelectorAll('#casino-tabs [data-casino-tab]');
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].getAttribute('data-casino-tab') === t);
    ['slots', 'sicbo', 'poker'].forEach((k) => {
      const el = $('casino-panel-' + k);
      if (el) el.classList.toggle('hidden', k !== t);
    });
  }

  function onScreenClick(e) {
    const tabBtn = e.target.closest ? e.target.closest('[data-casino-tab]') : null;
    if (tabBtn) { sfx('click'); setTab(tabBtn.getAttribute('data-casino-tab')); return; }
    const el = e.target.closest ? e.target.closest('[data-cs-act]') : null;
    if (!el || el.disabled) return;
    const a = el.getAttribute('data-cs-act');
    if (a === 'slot-spin') spinSlots();
    else if (a === 'sb-chip') { sb.chip = +el.getAttribute('data-chip') || 10; sfx('tick'); renderSicbo(); }
    else if (a === 'sb-zone') placeBet(el.getAttribute('data-zone'));
    else if (a === 'sb-roll') rollDice();
    else if (a === 'sb-clear') clearBets();
    else if (a === 'pk-seat') pokerSeat();
    else if (a === 'pk-next') { sfx('click'); pokerNewHand(); }
    else if (a === 'pk-leave') pokerLeave();
    else if (a === 'pk-fold') playerAct('fold');
    else if (a === 'pk-check') playerAct('check');
    else if (a === 'pk-call') playerAct('call');
    else if (a === 'pk-raise') playerAct('raise', +el.getAttribute('data-to') || 0);
    else if (a === 'pk-allin') playerAct('allin');
  }

  function init() {
    if (inited) return;
    inited = true;
    const ps = $('casino-panel-slots'), pb = $('casino-panel-sicbo'), pk = $('casino-panel-poker');
    if (ps) ps.innerHTML = slotsHtml();
    if (pb) pb.innerHTML = sicboHtml();
    if (pk) pk.innerHTML = pokerHtml();
    const ci = $('casino-coin-icon'); if (ci && TH.iconImg) ci.innerHTML = TH.iconImg('coin', null, 18);
    const si = $('casino-chip-icon'); if (si && TH.iconImg) si.innerHTML = TH.iconImg('crown', null, 18);
    const scr = $('casino-screen');
    if (scr) scr.addEventListener('click', onScreenClick);
    const exit = $('btn-casino-exit');
    if (exit) exit.addEventListener('click', () => { sfx('back'); if (opts && typeof opts.onExit === 'function') opts.onExit(); });
    renderAll();
  }

  function open(o) {
    if (!inited) init();
    opts = o || {};
    isOpen = true;
    const scr = $('casino-screen'); if (scr) scr.classList.remove('hidden');
    paintReels(null);
    renderAll();
    setTab(tab);
    return true;
  }

  function close() {
    if (slot.busy && slot.pending && opts) settleSlots(slot.pending);
    clearSlotTimers(); slot.busy = false; slot.pending = null;
    if (sb.busy && sb.pending && opts) settleSicbo(sb.pending);
    clearSbTimers(); sb.busy = false; sb.pending = null;
    if (opts && sbTotal() > 0) { credit(sbTotal()); sb.bets = {}; }
    if (poker.seated) pokerLeave();
    clearTimeout(poker.aiTimer); poker.aiTimer = 0; poker.busy = false;
    isOpen = false;
    const scr = $('casino-screen'); if (scr) scr.classList.add('hidden');
    return true;
  }

  function state() {
    const p = poker;
    return {
      open: isOpen, tab: tab, coins: coins(),
      slots: { busy: slot.busy, spins: slot.spins, net: slot.net, last: slot.last ? slot.last.slice() : null, lastPrize: slot.lastPrize, lastKind: slot.lastKind, rtp: +slotRtpTheory().toFixed(4), history: slot.history.slice(0, 5) },
      sicbo: { busy: sb.busy, chip: sb.chip, bets: Object.assign({}, sb.bets), totalBet: sbTotal(), rounds: sb.rounds, net: sb.net, lastDice: sb.last.slice(), lastTotal: sb.lastTotal, lastWin: sb.lastWin, lastStaked: sb.lastStaked, history: sb.history.slice(0, 5) },
      poker: {
        seated: p.seated, stack: p.stack, ai: p.ai, pot: p.pot, phase: p.phase, handNo: p.handNo, turn: p.turn,
        hole: p.hole.map(cardStr), aiHole: p.aiHole.map(cardStr), board: p.board.map(cardStr),
        betP: p.betP, betA: p.betA, curBet: p.curBet, lastRaise: p.lastRaise, revealed: p.revealed, busy: p.busy,
        result: p.result || p.msg || '', stats: Object.assign({}, p.stats), log: p.log.slice(-8),
      },
    };
  }

  const debug = {
    spin: (forced) => spinSlots(forced),
    slotResult: (forced) => { const r = slotPrize([normalizeSym(forced[0]), normalizeSym(forced[1]), normalizeSym(forced[2])]); return { prize: r.prize, kind: r.kind, sym: r.sym ? r.sym.id : null }; },
    slotRtp: () => +slotRtpTheory().toFixed(4),
    setChip: (v) => { sb.chip = Math.max(1, Math.round(Number(v) || 10)); renderSicbo(); return sb.chip; },
    bet: (zone, amt) => placeBet(zone, amt),
    roll: (dice) => rollDice(dice),
    clearBets: () => clearBets(),
    seat: () => pokerSeat(),
    newHand: () => pokerNewHand(),
    leave: () => pokerLeave(),
    act: (a, n) => playerAct(a, n),
    evalCards: (cards) => {
      const cs = (cards || []).map(parseCard).filter((c) => c >= 0);
      if (cs.length !== 5 && cs.length !== 7) return { error: 'need 5 or 7 cards' };
      const r = evalBest(cs);
      return { score: r.score, name: r.name, label: r.label, cat: Math.floor(r.score / 1048576) };
    },
    equity: (hole, board, iters) => {
      const h = (hole || []).map(parseCard).filter((c) => c >= 0);
      const b = (board || []).map(parseCard).filter((c) => c >= 0);
      if (h.length !== 2) return { error: 'need 2 hole cards' };
      return +equityOf(h, b, iters || 300).toFixed(3);
    },
    fastAi: (on) => { fastAi = !!on; return fastAi; },
    setTab: (t) => setTab(t),
    state: () => state(),
    slotState: () => slot, sbState: () => sb, pokerState: () => poker,
  };

  Casino.init = init;
  Casino.open = open;
  Casino.close = close;
  Casino.state = state;
  Casino.isOpen = () => isOpen;
  Casino.debug = debug;
  Casino.SLOT_COST = SLOT_COST;
  Casino.SLOT_SYMBOLS = SLOT_SYMBOLS;
  Casino.SICBO_SUM_ODDS = SICBO_SUM_ODDS;
  Casino.POKER_BUYIN = POKER_BUYIN;
  if (window.TH) window.TH.Casino = Casino;
})();
