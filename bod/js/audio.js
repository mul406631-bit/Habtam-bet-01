/* =====================================================================
   Tolo Birr — synthesized sound effects (WebAudio, no audio files)
   ===================================================================== */
window.Sfx = (function () {
  let ctx = null, master = null, enabled = true, lastTick = 0;
  try { enabled = localStorage.getItem('bookofdunes.sound') !== '0'; } catch (e) {}

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = .55;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
  }
  function unlock() { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); }

  function tone(freq, dur, o) {
    if (!ctx || !enabled) return;
    o = o || {};
    const t = ctx.currentTime + (o.when || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const v = o.vol == null ? .2 : o.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + (o.att || .008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + .05);
  }
  function noise(dur, o) {
    if (!ctx || !enabled) return;
    o = o || {};
    const t = ctx.currentTime + (o.when || 0), len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = o.ftype || 'bandpass';
    f.frequency.setValueAtTime(o.f0 || 800, t); f.frequency.exponentialRampToValueAtTime(o.f1 || 3000, t + dur);
    f.Q.value = o.q || 1.2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || .2, t + (o.att || .05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }

  const api = {
    unlock,
    get enabled() { return enabled; },
    setEnabled(v) { enabled = !!v; try { localStorage.setItem('bookofdunes.sound', v ? '1' : '0'); } catch (e) {} },
    click() { tone(660, .07, { type: 'triangle', vol: .12, to: 440 }); },
    plus() { tone(520, .06, { type: 'triangle', vol: .12 }); tone(780, .08, { type: 'triangle', vol: .1, when: .05 }); },
    minus() { tone(520, .06, { type: 'triangle', vol: .12 }); tone(350, .08, { type: 'triangle', vol: .1, when: .05 }); },
    error() { tone(180, .18, { type: 'sawtooth', vol: .12, to: 120 }); tone(150, .2, { type: 'sawtooth', vol: .1, when: .12, to: 100 }); },
    spinStart() {
      noise(1.6, { f0: 300, f1: 2600, vol: .22, att: .5, q: .8 });
      tone(110, 1.2, { type: 'sawtooth', vol: .05, to: 330, att: .4 });
    },
    tick(speed) {
      if (!ctx || !enabled) return;
      const now = ctx.currentTime; if (now - lastTick < .028) return; lastTick = now;
      const s = Math.min(1, speed || .5);
      tone(1500 + s * 700, .045, { type: 'square', vol: .045 + .03 * s, to: 700 });
      tone(240, .05, { type: 'triangle', vol: .06 });
    },
    stop() { tone(220, .3, { type: 'triangle', vol: .12, to: 110 }); },
    reelStart() { noise(.9, { f0: 200, f1: 1800, vol: .14, att: .25, q: .7 }); tone(90, .5, { type: 'sawtooth', vol: .05, to: 220, att: .2 }); },
    reelStop() { tone(150, .16, { type: 'triangle', vol: .2, to: 60 }); noise(.07, { f0: 1800, f1: 600, vol: .11, att: .005, q: 1.5 }); },
    big() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(f, .5, { type: 'sawtooth', vol: .05, when: i * .12 }); tone(f, .5, { type: 'triangle', vol: .12, when: i * .12 }); }); },
    win(level) {
      const base = level >= 2 ? 392 : 523.25;
      const seq = [1, 1.25, 1.5, 2, 2.5, 3];
      seq.slice(0, level >= 1 ? 6 : 4).forEach((m, i) => {
        tone(base * m, .32, { type: 'triangle', vol: .17, when: i * .09 });
        tone(base * m * 2, .22, { type: 'sine', vol: .06, when: i * .09 });
      });
      for (let i = 0; i < 10 + level * 6; i++) tone(1800 + Math.random() * 3000, .1, { type: 'sine', vol: .045, when: .4 + i * .06 });
      if (level >= 1) {
        [0, .5, 1].forEach((w, i) => { tone(base, .9, { type: 'sawtooth', vol: .045, when: .55 + w }); tone(base * 1.5, .9, { type: 'sawtooth', vol: .035, when: .55 + w }); tone(base * 2, .9, { type: 'square', vol: .02, when: .55 + w }); });
      }
    },
    coin() { tone(1250 + Math.random() * 200, .1, { type: 'square', vol: .045 }); tone(1900 + Math.random() * 300, .14, { type: 'sine', vol: .07, when: .05 }); },
    collect() { for (let i = 0; i < 6; i++) tone(900 + i * 140, .09, { type: 'triangle', vol: .09, when: i * .045 }); },
    bonus() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, { type: 'triangle', vol: .14, when: i * .1 })); }
  };
  return api;
})();
