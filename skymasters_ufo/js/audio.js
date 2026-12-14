/* Synthesised sound effects (WebAudio). No audio files needed. */
(function () {
  let ac = null, master = null, on = true, eng = null;
  try { on = localStorage.getItem('skymasters.sound') !== '0'; } catch (e) {}
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume(); return ac;
  }
  function tone(f, d, type = 'sine', vol = .3, slide = 0, delay = 0) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05);
  }
  function noise(d, vol, f0, f1, delay = 0) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + delay, n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
  }
  window.Sfx = {
    get on() { return on; }, set(v) { on = v; try { localStorage.setItem('skymasters.sound', v ? '1' : '0'); } catch (e) {} if (!v) this.engineStop(); },
    unlock() { ctx(); },
    click() { tone(520, .07, 'triangle', .18); },
    bet() { tone(440, .08, 'square', .12); tone(660, .12, 'square', .12, 0, .07); },
    cancel() { tone(400, .12, 'triangle', .15, -120); },
    tick() { tone(880, .06, 'sine', .18); },
    go() { tone(660, .1, 'square', .15); tone(990, .25, 'square', .15, 0, .08); },
    launch() { noise(1.6, .55, 400, 5000); noise(1.2, .35, 5000, 300, 1.0); tone(60, 1.4, 'sawtooth', .16, 260); tone(300, 1.2, 'sine', .08, 900); },
    cash() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, .28, 'triangle', .26, 0, i * .07)); noise(.25, .12, 6000, 2000, .05); },
    crash() { noise(.9, .6, 6000, 300); tone(1400, .7, 'sawtooth', .12, -1300); tone(900, .6, 'sine', .15, -850, .05); tone(80, .9, 'sine', .35, -40); },
    error() { tone(200, .22, 'sawtooth', .2, -60); },
    /* UFO jet engine: rumble + jet roar (filtered noise) + sci-fi hum with wobble. Pitch/brightness follow the multiplier. */
    engineStart(hover) {
      const a = ctx(); if (!a || !on) return; if (eng) { this.engineMode(hover); return; }
      const n = a.sampleRate * 2 | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); let l = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = (l + .06 * w) / 1.06; x[i] = l * 3.2 * .6 + w * .4; }   // brown-ish noise
      const src = a.createBufferSource(); src.buffer = b; src.loop = true;
      const roar = a.createBiquadFilter(); roar.type = 'bandpass'; roar.frequency.value = 500; roar.Q.value = .7;
      const rg = a.createGain(); rg.gain.value = 0; src.connect(roar); roar.connect(rg); rg.connect(master);
      const rum = a.createBiquadFilter(); rum.type = 'lowpass'; rum.frequency.value = 160; const mg = a.createGain(); mg.gain.value = 0; src.connect(rum); rum.connect(mg); mg.connect(master);
      const o1 = a.createOscillator(), o2 = a.createOscillator(), hg = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
      o1.type = 'sawtooth'; o2.type = 'sine'; o1.frequency.value = 74; o2.frequency.value = 148; lfo.frequency.value = 5.5; lg.gain.value = 5; lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
      const hf = a.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 600; hg.gain.value = 0; o1.connect(hf); o2.connect(hf); hf.connect(hg); hg.connect(master);
      src.start(); o1.start(); o2.start(); lfo.start();
      eng = { src, roar, rg, rum, mg, o1, o2, hg, hf, lfo }; this.engineMode(hover); this.engineSet(1);
    },
    engineMode(hover) { if (!eng || !ac) return; const t = ac.currentTime, h = !!hover; eng.rg.gain.setTargetAtTime(h ? .04 : .2, t, .25); eng.mg.gain.setTargetAtTime(h ? .25 : .55, t, .25); eng.hg.gain.setTargetAtTime(h ? .05 : .075, t, .25); },
    engineSet(m) { if (!eng || !ac) return; const t = ac.currentTime, q = Math.min(Math.log(Math.max(1, m)) / Math.log(40), 1); eng.roar.frequency.setTargetAtTime(420 + q * 2600, t, .15); eng.o1.frequency.setTargetAtTime(74 + q * 110, t, .15); eng.o2.frequency.setTargetAtTime(148 + q * 220, t, .15); eng.hf.frequency.setTargetAtTime(600 + q * 1800, t, .15); },
    engineStop() { if (!eng || !ac) return; const e = eng; eng = null; const t = ac.currentTime; [e.rg, e.mg, e.hg].forEach(g => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .08); }); setTimeout(() => { try { e.src.stop(); e.o1.stop(); e.o2.stop(); e.lfo.stop(); } catch (x) {} }, 600); }
  };
})();
