/* ===== 牌桌音效：全部用 Web Audio 现场合成，不需要音频文件、不需要联网 =====
   用法：SFX.chips(4)、SFX.deal()、SFX.flip()、SFX.check()、SFX.fold()、SFX.allin()、
        SFX.collect()、SFX.shuffle()、SFX.turn()、SFX.pop()、SFX.win()
   浏览器要求「用户点过页面」之后才能出声，第一次点击时会自动解锁。 */
const SFX = (() => {
  let ctx = null, out = null, noiseBuf = null;
  let enabled = true, volume = 0.75;
  try { const s = JSON.parse(localStorage.getItem('ai-poker-sfx') || 'null'); if (s) { enabled = s.on !== false; volume = typeof s.vol === 'number' ? s.vol : volume; } } catch (e) {}
  const persist = () => { try { localStorage.setItem('ai-poker-sfx', JSON.stringify({ on: enabled, vol: volume })); } catch (e) {} };

  function ready() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      out = ctx.createGain(); out.gain.value = volume;
      out.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx.state === 'running' ? ctx : null;
  }
  const unlock = () => { if (enabled) ready(); };
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { passive: true }));

  const rnd = (a, b) => a + Math.random() * (b - a);
  // 一段带包络的噪声，经过滤波器
  function noise(t, dur, { type = 'bandpass', freq = 3000, freqEnd = null, q = 1, gain = 0.5, attack = 0.002 } = {}) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = rnd(0.9, 1.1);
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }
  function tone(t, freq, dur, { gain = 0.2, type = 'sine', freqEnd = null, attack = 0.004 } = {}) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  // 一枚陶瓷筹码碰到另一枚：极短的脆响 + 几个高频共振
  function clack(t, level = 1) {
    const k = rnd(0.9, 1.12);
    noise(t, 0.012, { type: 'highpass', freq: 3500, gain: 0.35 * level });
    noise(t, 0.045, { freq: 2350 * k, q: 9, gain: 0.55 * level });
    noise(t, 0.035, { freq: 4700 * k, q: 12, gain: 0.4 * level });
    noise(t, 0.025, { freq: 7600 * k, q: 14, gain: 0.25 * level });
    tone(t, 3150 * k, 0.03, { gain: 0.05 * level });
  }
  function slide(t, dur, gain = 0.12) { noise(t, dur, { freq: 1600, freqEnd: 900, q: 0.8, gain, attack: dur * 0.3 }); }
  function thud(t, gain = 0.5) {
    tone(t, 150, 0.09, { gain, freqEnd: 70 });
    noise(t, 0.04, { type: 'lowpass', freq: 700, gain: gain * 0.6 });
  }
  const play = fn => { const c = ready(); if (c) { try { fn(c.currentTime + 0.01); } catch (e) {} } };

  return {
    get enabled() { return enabled; },
    get volume() { return volume; },
    setEnabled(v) { enabled = !!v; persist(); if (enabled) ready(); },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (out) out.gain.value = volume; persist(); },
    // 下注：n 枚筹码一枚枚落下，最后在桌上稳住
    chips(n = 3) {
      play(t => {
        n = Math.max(1, Math.min(9, n));
        slide(t, 0.09, 0.05);
        let at = t + 0.03;
        for (let k = 0; k < n; k++) { clack(at, (1 - k * 0.06) * rnd(0.75, 1)); at += rnd(0.028, 0.07); }
        clack(at + 0.02, 0.45);
      });
    },
    // 全下：一大摞筹码推出去
    allin() {
      play(t => {
        slide(t, 0.45, 0.22); thud(t + 0.02, 0.35);
        for (let k = 0; k < 14; k++) clack(t + 0.05 + k * rnd(0.022, 0.04), rnd(0.5, 1));
        thud(t + 0.48, 0.25);
      });
    },
    // 赢家收底池：筹码哗啦啦滑过来
    collect() {
      play(t => {
        slide(t, 0.7, 0.16);
        let at = t + 0.08;
        for (let k = 0; k < 18; k++) { clack(at, rnd(0.35, 0.9)); at += k % 4 === 3 ? rnd(0.07, 0.12) : rnd(0.018, 0.04); }
      });
    },
    // 发一张牌：「唰」一下 + 落在桌上
    deal() {
      play(t => {
        noise(t, 0.085, { freq: 5200, freqEnd: 1400, q: 0.7, gain: 0.3, attack: 0.01 });
        noise(t + 0.075, 0.03, { type: 'lowpass', freq: 900, gain: 0.25 });
      });
    },
    // 翻开一张牌：清脆的「啪」
    flip() {
      play(t => {
        noise(t, 0.05, { freq: 3800, freqEnd: 1800, q: 0.9, gain: 0.25, attack: 0.006 });
        noise(t + 0.045, 0.018, { type: 'highpass', freq: 2500, gain: 0.35 });
        noise(t + 0.05, 0.03, { freq: 1100, q: 2, gain: 0.25 });
      });
    },
    // 过牌：手指敲两下桌子
    check() { play(t => { thud(t, 0.55); thud(t + 0.13, 0.45); }); },
    // 弃牌：把牌往前一丢
    fold() {
      play(t => {
        noise(t, 0.2, { freq: 2600, freqEnd: 700, q: 0.7, gain: 0.18, attack: 0.03 });
        noise(t + 0.18, 0.03, { type: 'lowpass', freq: 800, gain: 0.18 });
      });
    },
    // 洗牌：一串细碎的洗牌声
    shuffle() {
      play(t => {
        noise(t, 0.6, { freq: 3200, q: 0.6, gain: 0.07, attack: 0.15 });
        for (let k = 0; k < 26; k++) noise(t + k * rnd(0.018, 0.026), 0.012, { freq: rnd(2500, 4500), q: 3, gain: rnd(0.12, 0.25) });
        noise(t + 0.66, 0.04, { type: 'lowpass', freq: 800, gain: 0.3 });
      });
    },
    // 轮到你：轻轻的「叮」
    turn() { play(t => { tone(t, 1046.5, 0.5, { gain: 0.09 }); tone(t + 0.09, 1568, 0.6, { gain: 0.07 }); }); },
    // 表情包弹出：小小的「啵」
    pop() { play(t => tone(t, 520, 0.07, { gain: 0.12, freqEnd: 1100, attack: 0.003 })); },
    // 你赢了：一小段上行和弦
    win() { play(t => { [1046.5, 1318.5, 1568, 2093].forEach((f, k) => tone(t + k * 0.08, f, 0.5, { gain: 0.07 })); }); }
  };
})();
