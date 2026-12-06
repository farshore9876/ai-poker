/* ===== 背景音乐 =====
   内置「轻爵士」：用 Web Audio 现场合成的爵士三重奏（电钢琴和弦 + 行走贝斯 + 鼓刷），
   每 8 小节换一段和弦进行，不需要音频文件、不需要联网，也没有版权问题。
   也可以放你自己的歌：web/assets/music/ 里的 mp3 / m4a / ogg / wav / flac。
   用法：BGM.setEnabled(true)、BGM.setVolume(0.4)、BGM.setSource('jazz' | 'file:名字.mp3' | 'shuffle')、
        BGM.setFiles([...])、BGM.duck(0.4)（有人说话时压低音乐，1 = 恢复）
   浏览器要求「用户点过页面」之后才能出声，第一次点击时会自动开始。 */
const BGM = (() => {
  const KEY = 'ai-poker-bgm';
  let enabled = true, volume = 0.4, source = 'jazz', files = [];
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { enabled = s.on !== false; if (typeof s.vol === 'number') volume = s.vol; if (s.src) source = s.src; } } catch (e) {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: enabled, vol: volume, src: source })); } catch (e) {} };

  let ctx = null, master = null, duckG = null, jazzOut = null, band = null, timer = 0, nextBar = 0;
  let audio = null, mediaNode = null, curFile = '', started = false, duckLevel = 1, filesKnown = false;
  const listeners = [];
  const emit = (type, info) => listeners.forEach(fn => { try { fn(type, info); } catch (e) {} });

  /* ---------------- 乐队：给一个 AudioContext 和输出节点，就能一小节一小节地排音符 ---------------- */
  function makeBand(ac, dest, seed) {
    let rs = seed || (Math.random() * 1e9) >>> 0;
    const rand = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
    const pick = a => a[Math.floor(rand() * a.length)];
    const BPM = 94, BEAT = 60 / BPM, SW = 2 / 3;   // 摇摆八分音符：后半拍落在三连音的第三个
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

    // 混响：一段衰减的噪声当「房间」
    const verb = ac.createConvolver();
    const len = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (rand() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb.buffer = ir;
    const verbIn = ac.createGain(); verbIn.gain.value = 0.22; verbIn.connect(verb);
    const verbOut = ac.createGain(); verbOut.gain.value = 0.55; verb.connect(verbOut); verbOut.connect(dest);
    const warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 7200; warm.Q.value = 0.4;
    warm.connect(dest); warm.connect(verbIn);
    const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; }
    const bus = (g, pan) => { const n = ac.createGain(); n.gain.value = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; n.connect(p); p.connect(warm); } else n.connect(warm); return n; };
    const keys = bus(0.32, -0.18), bass = bus(0.40, 0.05), drums = bus(0.40, 0.22), vibes = bus(0.16, 0.3);
    // 电钢琴的颤音
    const trem = ac.createOscillator(), tremDepth = ac.createGain(), keysTrem = ac.createGain();
    trem.frequency.value = 4.6; tremDepth.gain.value = 0.12; trem.connect(tremDepth); tremDepth.connect(keysTrem.gain);
    keysTrem.gain.value = 0.88; keysTrem.connect(keys); trem.start();

    // 和弦：根音（MIDI）+ 音程
    const Q = { m9: [3, 7, 10, 14], m7: [3, 7, 10], d13: [4, 10, 14, 21], d9: [4, 7, 10, 14], d7b9: [4, 7, 10, 13], M9: [4, 7, 11, 14], M69: [4, 9, 14], hd: [3, 6, 10] };
    const N = { C: 48, Db: 49, D: 50, Eb: 51, E: 52, F: 53, Gb: 54, G: 55, Ab: 56, A: 57, Bb: 58, B: 59 };
    const ch = (r, q) => ({ root: N[r], q: Q[q] });
    // 每段 8 小节，一小节一个或两个和弦
    const PROGS = [
      [[ch('D', 'm9')], [ch('G', 'd13')], [ch('C', 'M9')], [ch('A', 'd7b9')], [ch('D', 'm9')], [ch('G', 'd13')], [ch('C', 'M69')], [ch('C', 'M9')]],
      [[ch('F', 'M9')], [ch('E', 'm7'), ch('A', 'd7b9')], [ch('D', 'm9')], [ch('G', 'd13')], [ch('C', 'M9')], [ch('A', 'm9')], [ch('D', 'm9'), ch('G', 'd13')], [ch('C', 'M69')]],
      [[ch('A', 'm9')], [ch('D', 'd9')], [ch('G', 'M9')], [ch('C', 'M9')], [ch('Gb', 'hd')], [ch('B', 'd7b9')], [ch('E', 'm9')], [ch('E', 'm9')]],
      [[ch('C', 'M9')], [ch('A', 'm9')], [ch('D', 'm9')], [ch('G', 'd13')], [ch('E', 'm7')], [ch('A', 'd7b9')], [ch('D', 'm9'), ch('G', 'd13')], [ch('C', 'M9')]],
      [[ch('Eb', 'M9')], [ch('C', 'm9')], [ch('F', 'm9')], [ch('Bb', 'd13')], [ch('Eb', 'M9')], [ch('Ab', 'M9')], [ch('F', 'm9'), ch('Bb', 'd13')], [ch('Eb', 'M69')]]
    ];
    const COMP = [  // 电钢琴伴奏节奏：[第几拍, 持续几拍, 力度]
      [[0, 1.5, .75], [1 + SW, 1.6, .6]],
      [[0, 2.6, .7], [2 + SW, 1.0, .5]],
      [[1, .55, .55], [2 + SW, 1.2, .65]],
      [[0, 3.6, .62]],
      [[0, .55, .7], [1 + SW, .5, .45], [3, .9, .55]]
    ];
    let prog = PROGS[0], progIdx = 0, barInSec = 0, shift = 0, lastVoicing = null, melodyOn = false, melNote = 76;

    function voicing(c) {
      let notes = c.q.map(i => { let m = c.root + i; while (m < 55) m += 12; while (m > 72) m -= 12; return m; }).sort((a, b) => a - b);
      notes = [...new Set(notes)];
      if (lastVoicing) {   // 跟上一个和弦挨得近一点，听起来更顺
        const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
        const d = avg(notes) - avg(lastVoicing);
        if (d > 6) notes = notes.map(m => m - 12); else if (d < -6) notes = notes.map(m => m + 12);
        notes = notes.map(m => (m < 52 ? m + 12 : m > 76 ? m - 12 : m)).sort((a, b) => a - b);
      }
      lastVoicing = notes; return notes;
    }
    function ep(t, m, dur, vel) {   // 电钢琴：正弦 + 二次泛音 + 一点点「叮」
      const f = mtof(m), g = ac.createGain(), o1 = ac.createOscillator(), o2 = ac.createOscillator(), o3 = ac.createOscillator(), g2 = ac.createGain(), g3 = ac.createGain();
      o1.type = 'sine'; o1.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.0; o3.type = 'sine'; o3.frequency.value = f * 7.1;
      g2.gain.value = 0.22; g3.gain.setValueAtTime(0.08, t); g3.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o1.connect(g); o2.connect(g2); g2.connect(g); o3.connect(g3); g3.connect(g);
      const peak = 0.11 * vel, end = t + dur * BEAT;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
      g.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.9); g.gain.setTargetAtTime(0.0001, end, 0.12);
      g.connect(keysTrem);
      [o1, o2, o3].forEach(o => { o.start(t); o.stop(end + 0.8); });
    }
    function pluck(t, m, vel) {     // 低音提琴：三角波过低通，拨一下就衰减
      const f = mtof(m), o = ac.createOscillator(), s = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(), gs = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f; s.type = 'sine'; s.frequency.value = f; gs.gain.value = 0.6;
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(380, t + 0.25); lp.Q.value = 2;
      o.connect(lp); s.connect(gs); gs.connect(g); lp.connect(g);
      const peak = 0.34 * vel;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(peak * 0.4, t + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t + BEAT * 0.98);
      g.connect(bass); [o, s].forEach(x => { x.start(t); x.stop(t + BEAT + 0.05); });
    }
    function noise(t, dur, type, freq, q, gain, attack) {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noiseBuf; src.playbackRate.value = 0.9 + rand() * 0.2;
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + (attack || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(drums);
      src.start(t, rand() * 0.5); src.stop(t + dur + 0.02);
    }
    function ride(t, accent) {     // 叮叮——叮：节拍器一样的「叮当」镲
      noise(t, accent ? 0.42 : 0.22, 'bandpass', 8200, 0.9, accent ? 0.16 : 0.1);
      const o = ac.createOscillator(), hp = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = 3150 + rand() * 40; hp.type = 'highpass'; hp.frequency.value = 5000;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(accent ? 0.025 : 0.016, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(hp); hp.connect(g); g.connect(drums); o.start(t); o.stop(t + 0.32);
    }
    function vibe(t, m, vel) {     // 颤音琴：偶尔来一小段旋律
      const f = mtof(m), o = ac.createOscillator(), o4 = ac.createOscillator(), g = ac.createGain(), g4 = ac.createGain();
      o.type = 'sine'; o.frequency.value = f; o4.type = 'sine'; o4.frequency.value = f * 4; g4.gain.value = 0.12;
      o.connect(g); o4.connect(g4); g4.connect(g);
      const peak = 0.5 * vel;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      g.connect(vibes); [o, o4].forEach(x => { x.start(t); x.stop(t + 1.35); });
    }

    function scheduleBar(t) {
      if (barInSec === 0) {   // 新的一段：换一个和弦进行，偶尔换个调
        let k; do { k = Math.floor(rand() * PROGS.length); } while (k === progIdx && PROGS.length > 1);
        progIdx = k; prog = PROGS[k]; shift = pick([0, 0, 0, 2, -2, 5]); melodyOn = rand() < 0.65;
      }
      const bar = prog[barInSec].map(c => ({ root: c.root + shift, q: c.q }));
      const next = prog[(barInSec + 1) % 8].map(c => ({ root: c.root + shift, q: c.q }))[0];
      const at = beat => t + beat * BEAT;
      const chordAt = beat => (bar.length > 1 && beat >= 2 ? bar[1] : bar[0]);
      // 电钢琴伴奏
      const halves = bar.length > 1 ? [[0, bar[0]], [2, bar[1]]] : [[0, bar[0]]];
      if (bar.length > 1) {
        for (const [b0, c] of halves) { const v = voicing(c); const vel = 0.55 + rand() * 0.2; v.forEach((m, n) => ep(at(b0) + n * 0.008, m, 1.6, vel)); }
      } else {
        const pat = pick(COMP), v = voicing(bar[0]);
        pat.forEach(([b, d, vel]) => v.forEach((m, n) => ep(at(b) + n * 0.009, m, d, vel * (0.9 + rand() * 0.2))));
      }
      // 行走贝斯：1 拍根音，中间走和弦音，第 4 拍用半音靠近下一小节的根音
      const low = r => { let m = r; while (m > 47) m -= 12; while (m < 36) m += 12; return m; };
      for (let b = 0; b < 4; b++) {
        const c = chordAt(b), r = low(c.root);
        let m;
        if (b === 0 || (bar.length > 1 && b === 2)) m = r;
        else if (b === 3) { const nr = low(next.root); m = nr + (rand() < 0.5 ? 1 : -1); if (rand() < 0.3) m = nr + 7 - 12 * (nr + 7 > 50); }
        else { const tones = [c.q[0], 7, c.q[2] || 10, 12].map(i => r + i); m = pick(tones); while (m > 52) m -= 12; }
        pluck(at(b), m, b === 0 ? 1 : 0.82 + rand() * 0.12);
        if (rand() < 0.12 && b < 3) pluck(at(b + SW), m + (rand() < .5 ? 2 : -1), 0.45);   // 偶尔加一个装饰音
      }
      // 鼓刷：叮叮——叮，2、4 拍踩镲和刷子
      [0, 1, 1 + SW, 2, 3, 3 + SW].forEach(b => ride(at(b), b === 1 || b === 3));
      [1, 3].forEach(b => { noise(at(b), 0.06, 'highpass', 8500, 0.7, 0.07); noise(at(b) - 0.02, 0.32, 'bandpass', 2600, 0.6, 0.07, 0.05); });
      [0, 2].forEach(b => noise(at(b), 0.5, 'bandpass', 1800, 0.5, 0.025, 0.12));   // 刷子在鼓面上轻轻扫
      // 颤音琴旋律：每段一半小节吹几句
      if (melodyOn && (barInSec % 4 < 3) && rand() < 0.75) {
        const c = bar[0], tones = [0, ...c.q].map(i => c.root + i);
        const pool = []; tones.forEach(m => { for (let o = 60; o <= 86; o += 12) { const n = (m % 12) + o; if (n >= 72 && n <= 86) pool.push(n); } });
        pool.sort((a, b) => a - b);
        const slots = pick([[0, SW, 1 + SW], [SW, 1, 2], [2, 2 + SW, 3 + SW], [0, 1 + SW, 2 + SW, 3], [1, 2]]);
        slots.forEach(b => {
          const near = pool.filter(n => Math.abs(n - melNote) <= 5);
          melNote = (near.length ? pick(near) : pick(pool)) || melNote;
          vibe(at(b), melNote, 0.6 + rand() * 0.3);
        });
      }
      barInSec = (barInSec + 1) % 8;
      return 4 * BEAT;
    }
    return { scheduleBar, barDur: 4 * BEAT, stop() { try { trem.stop(); } catch (e) {} } };
  }

  /* ---------------- 播放控制 ---------------- */
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0;
      duckG = ctx.createGain(); duckG.gain.value = duckLevel;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
      duckG.connect(master); master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return ctx;
  }
  const vol = () => volume * 1.2;
  function fadeTo(v, s) { if (master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(v, ctx.currentTime, s || 0.4); } }

  function startJazz() {
    if (band) return;
    jazzOut = ctx.createGain(); jazzOut.gain.value = 2.4; jazzOut.connect(duckG);
    band = makeBand(ctx, jazzOut);
    nextBar = ctx.currentTime + 0.15;
    const tick = () => { if (!band) return; while (nextBar < ctx.currentTime + 0.9) nextBar += band.scheduleBar(nextBar); };
    tick(); timer = setInterval(tick, 200);
  }
  function stopJazz() {
    if (!band) return;
    clearInterval(timer); timer = 0;
    const o = jazzOut, b = band; band = null; jazzOut = null;
    o.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    setTimeout(() => { try { o.disconnect(); b.stop(); } catch (e) {} }, 1500);
  }
  function fileUrl(name) { return 'assets/music/' + encodeURIComponent(name); }
  function playFile(name) {
    if (!audio) {
      audio = new Audio(); audio.preload = 'auto';
      audio.addEventListener('ended', () => { if (source === 'shuffle') playFile(nextShuffle()); });
      audio.addEventListener('error', () => { if (!curFile) return; emit('error', { file: curFile }); curFile = ''; source = 'jazz'; persist(); emit('source', source); if (enabled) startJazz(); });
      // 自己的歌一般混得比内置爵士响，先压低一点，两种来源听起来差不多大声
      try { mediaNode = ctx.createMediaElementSource(audio); const fg = ctx.createGain(); fg.gain.value = 0.42; mediaNode.connect(fg); fg.connect(duckG); } catch (e) { mediaNode = null; }
    }
    curFile = name; audio.loop = source !== 'shuffle';
    audio.src = fileUrl(name); audio.currentTime = 0;
    const p = audio.play(); if (p && p.catch) p.catch(() => {});
    emit('track', name);
  }
  function nextShuffle() {
    if (!files.length) return '';
    if (files.length === 1) return files[0];
    let n; do { n = files[Math.floor(Math.random() * files.length)]; } while (n === curFile);
    return n;
  }
  function stopFile() { if (audio) { audio.pause(); } curFile = ''; }

  function apply() {
    if (!enabled) { fadeTo(0, 0.3); setTimeout(() => { if (!enabled) { stopJazz(); stopFile(); } }, 900); return; }
    if (!started || !ensure()) return;
    const want = source.startsWith('file:') ? source.slice(5) : source, isFile = source.startsWith('file:');
    if ((isFile || want === 'shuffle') && !filesKnown) return;   // 歌单还没拿到，先等一下
    if ((isFile && !files.includes(want)) || (want === 'shuffle' && !files.length)) {
      if (isFile) emit('error', { file: want, missing: true });
      source = 'jazz'; persist(); emit('source', source);
    }
    if (source === 'jazz') { stopFile(); startJazz(); }
    else {
      stopJazz();
      if (source === 'shuffle') { if (!curFile || !audio || audio.loop) playFile(nextShuffle()); else if (audio.paused) audio.play().catch(() => {}); }
      else if (curFile !== want) playFile(want);
      else if (audio && audio.paused) audio.play().catch(() => {});
    }
    fadeTo(vol(), 0.5);
  }
  const begin = () => { if (started) return; started = true; apply(); };
  ['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, begin, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); if (audio && !audio.paused) { audio.pause(); audio._wasPlaying = true; } }
    else if (enabled && started) { ctx.resume(); if (band) nextBar = Math.max(nextBar, ctx.currentTime + 0.1); if (audio && audio._wasPlaying) { audio._wasPlaying = false; audio.play().catch(() => {}); } }
  });

  // 离线渲染一段，测试和「试听」用：返回 AudioBuffer
  async function render(seconds, seed) {
    const sr = 44100, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new OAC(2, Math.ceil(sr * seconds), sr);
    const out = oc.createGain(); out.gain.value = 2.4 * 0.5;
    const comp = oc.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    out.connect(comp); comp.connect(oc.destination);
    const b = makeBand(oc, out, seed);
    let t = 0.05; while (t < seconds) t += b.scheduleBar(t);
    return oc.startRendering();
  }

  return {
    get enabled() { return enabled; }, get volume() { return volume; }, get source() { return source; }, get files() { return files.slice(); },
    get playing() { return !!(enabled && started && ctx && (band || (audio && !audio.paused))); },
    get track() { return band ? 'jazz' : curFile; },
    get duckLevel() { return duckLevel; },
    setEnabled(v) { enabled = !!v; persist(); if (enabled) { started = true; } apply(); },
    setVolume(v) { volume = Math.max(0, Math.min(1, +v || 0)); persist(); if (enabled && master) fadeTo(vol(), 0.08); },
    setSource(s) { source = s || 'jazz'; persist(); if (audio && source === 'shuffle') audio.loop = false; curFile = source === 'shuffle' ? curFile : ''; apply(); },
    setFiles(list) { files = (list || []).slice(); filesKnown = true; if (started) apply(); },
    duck(level) { duckLevel = Math.max(0.05, Math.min(1, level)); if (duckG) duckG.gain.setTargetAtTime(duckLevel, ctx.currentTime, duckLevel < 1 ? 0.15 : 0.6); },
    next() { if (source === 'shuffle' && files.length) playFile(nextShuffle()); },
    on(fn) { listeners.push(fn); },
    fileUrl, render
  };
})();
window.BGM = BGM;
