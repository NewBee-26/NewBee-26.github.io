'use strict';
// 全部音效由 WebAudio 实时合成，不依赖外部音频文件
(function () {
  const Sfx = (window.Sfx = {});
  let ctx = null;
  let noiseBuf = null;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      const len = ctx.sampleRate * 1.0;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  }
  function unlock() {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }
  function tone(freq, dur, o) {
    if (!ctx) return;
    o = o || {};
    const t0 = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(o.vol || 0.2, 0.0004), t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, o) {
    if (!ctx || !noiseBuf) return;
    o = o || {};
    const t0 = ctx.currentTime + (o.when || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.slideTo) f.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
    f.Q.value = o.q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  Sfx.unlock = unlock;
  Sfx.click = () => { unlock(); tone(520, 0.07, { type: 'triangle', vol: 0.2, slideTo: 760 }); };
  Sfx.back = () => { unlock(); tone(420, 0.08, { type: 'triangle', vol: 0.16, slideTo: 280 }); };
  Sfx.hover = () => tone(880, 0.035, { type: 'sine', vol: 0.04 });
  Sfx.ok = () => { unlock(); [660, 880, 1175].forEach((f, i) => tone(f, 0.15, { type: 'triangle', vol: 0.24, when: i * 0.07 })); };
  Sfx.levelUp = () => { unlock(); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.26, when: i * 0.09 })); };
  Sfx.win = () => { unlock(); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i === 4 ? 0.6 : 0.18, { type: 'triangle', vol: 0.28, when: i * 0.11 })); };
  Sfx.fail = () => { unlock(); [392, 330, 262, 196].forEach((f, i) => tone(f, i === 3 ? 0.55 : 0.22, { type: 'sawtooth', vol: 0.16, when: i * 0.16 })); };
  Sfx.wrong = () => { tone(210, 0.18, { type: 'sawtooth', vol: 0.14, slideTo: 120 }); };
  Sfx.empty = () => { tone(230, 0.09, { type: 'sine', vol: 0.1, slideTo: 160 }); };
  Sfx.tick = () => { tone(1040, 0.045, { type: 'triangle', vol: 0.12 }); };
  Sfx.tickUrgent = () => { tone(1320, 0.055, { type: 'square', vol: 0.08 }); };
  Sfx.jump = () => { tone(330, 0.17, { type: 'triangle', vol: 0.17, slideTo: 760 }); };
  Sfx.slide = () => { noise(0.22, { type: 'bandpass', freq: 780, slideTo: 260, vol: 0.2, q: 1.2 }); };
  Sfx.land = () => { tone(110, 0.07, { type: 'sine', vol: 0.14, slideTo: 70 }); };
  Sfx.hit = () => {
    tone(160, 0.24, { type: 'sawtooth', vol: 0.22, slideTo: 70 });
    noise(0.18, { type: 'lowpass', freq: 700, vol: 0.26 });
  };
  Sfx.whistle = () => {
    tone(1650, 0.14, { type: 'triangle', vol: 0.16, slideTo: 1900 });
    tone(1900, 0.22, { type: 'triangle', vol: 0.16, slideTo: 1350, when: 0.14 });
  };
  Sfx.bonk = () => {
    tone(420, 0.1, { type: 'triangle', vol: 0.22, slideTo: 150 });
    noise(0.06, { type: 'lowpass', freq: 1400, vol: 0.2 });
  };
  Sfx.pop = () => {
    noise(0.09, { type: 'bandpass', freq: 1600, slideTo: 500, vol: 0.34, q: 0.7 });
    tone(520, 0.1, { type: 'triangle', vol: 0.2, slideTo: 1300 });
  };
  Sfx.shoot = () => {
    noise(0.16, { type: 'lowpass', freq: 2800, slideTo: 320, vol: 0.38 });
    tone(160, 0.16, { type: 'sawtooth', vol: 0.22, slideTo: 45 });
  };
  Sfx.shootEmpty = () => { tone(240, 0.05, { type: 'square', vol: 0.08 }); noise(0.04, { freq: 2000, vol: 0.08 }); };
  Sfx.flip = () => { noise(0.05, { type: 'highpass', freq: 1800, vol: 0.12 }); tone(620, 0.06, { type: 'triangle', vol: 0.1 }); };
  Sfx.match = () => { [784, 1047, 1319].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.22, when: i * 0.06 })); };
  Sfx.miss = () => { tone(300, 0.12, { type: 'triangle', vol: 0.14, slideTo: 200 }); };
  Sfx.step = (alt) => { tone(alt ? 95 : 82, 0.055, { type: 'sine', vol: 0.055 }); };
  Sfx.door = () => { tone(220, 0.18, { type: 'triangle', vol: 0.18, slideTo: 440 }); tone(660, 0.12, { type: 'sine', vol: 0.1, when: 0.12 }); };
  Sfx.found = () => { [660, 880, 1175].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.24, when: i * 0.06 })); };
  Sfx.coin = () => {
    tone(1175, 0.07, { type: 'triangle', vol: 0.18 });
    tone(1568, 0.14, { type: 'triangle', vol: 0.18, when: 0.055 });
  };
  Sfx.buy = () => { unlock(); [659, 880, 1175, 1568].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.24, when: i * 0.075 })); };
  Sfx.tryOn = () => { unlock(); noise(0.1, { type: 'bandpass', freq: 1500, slideTo: 2600, vol: 0.14, q: 1.0 }); tone(740, 0.08, { type: 'triangle', vol: 0.12, when: 0.03 }); };
})();
