/* Synthesised sound effects (WebAudio). No audio files needed. */
(function () {
  let ac = null, master = null, on = true, eng = null;
  try { on = localStorage.getItem('luckbirr.plane.sound') !== '0'; } catch (e) {}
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
    get on() { return on; }, set(v) { on = v; try { localStorage.setItem('luckbirr.plane.sound', v ? '1' : '0'); } catch (e) {} if (!v) this.engineStop(); },
    unlock() { ctx(); },
    click() { tone(520, .07, 'triangle', .18); },
    bet() { tone(440, .08, 'square', .12); tone(660, .12, 'square', .12, 0, .07); },
    cancel() { tone(400, .12, 'triangle', .15, -120); },
    tick() { tone(880, .06, 'sine', .18); },
    go() { tone(660, .1, 'square', .15); tone(990, .25, 'square', .15, 0, .08); },
    launch() { noise(1.4, .5, 2400, 200); tone(90, 1.2, 'sawtooth', .12, 180); },
    cash() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, .28, 'triangle', .26, 0, i * .07)); noise(.25, .12, 6000, 2000, .05); },
    crash() { noise(1.1, .9, 3500, 80); tone(120, .8, 'sawtooth', .3, -90); tone(60, 1, 'sine', .4, -30); },
    error() { tone(200, .22, 'sawtooth', .2, -60); },
    engineStart() {
      const a = ctx(); if (!a || !on || eng) return; const n = a.sampleRate * 2 | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
      for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
      const s = a.createBufferSource(); s.buffer = b; s.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 300; f.Q.value = .8;
      const g = a.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(.22, a.currentTime + .4); s.connect(f); f.connect(g); g.connect(master); s.start(); eng = { s, f, g };
    },
    engineSet(m) { if (eng && ac) eng.f.frequency.setTargetAtTime(260 + Math.min(m, 40) * 55, ac.currentTime, .1); },
    engineStop() { if (!eng || !ac) return; const e = eng; eng = null; e.g.gain.cancelScheduledValues(ac.currentTime); e.g.gain.setTargetAtTime(0, ac.currentTime, .06); setTimeout(() => { try { e.s.stop(); } catch (x) {} }, 400); }
  };
})();
