/* Synthesised sound effects (WebAudio) — no audio files. */
(function () {
  let ac = null, master = null, on = true, amb = null;
  try { on = localStorage.getItem('rabbitroad.sound') !== '0'; } catch (e) {}
  function ctx() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .6; master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  function tone(f, d, type = 'sine', vol = .25, slide = 0, delay = 0) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05);
  }
  function noise(d, vol, f0, f1, delay = 0, type = 'lowpass') {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + delay, n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
  }
  window.Sfx = {
    get on() { return on; }, set(v) { on = v; try { localStorage.setItem('rabbitroad.sound', v ? '1' : '0'); } catch (e) {} if (!v) this.ambStop(); else this.ambStart(); },
    unlock() { ctx(); this.ambStart(); },
    click() { tone(520, .07, 'triangle', .16); },
    bet() { tone(440, .08, 'square', .1); tone(660, .12, 'square', .1, 0, .07); },
    hop() { tone(260, .22, 'sine', .28, 520); tone(520, .1, 'triangle', .1, 200, .05); },
    land() { tone(110, .14, 'sine', .35, -50); noise(.12, .22, 1800, 300); },
    cluck() { tone(620, .06, 'square', .06, 180); tone(780, .06, 'square', .06, -200, .08); },
    burn() { noise(1.1, .55, 5000, 200); noise(.8, .35, 3000, 120, .1, 'bandpass'); tone(420, .9, 'sawtooth', .16, -360); tone(90, .6, 'sine', .35, -40); },
    cash() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, .26, 'triangle', .24, 0, i * .07)); noise(.3, .1, 7000, 2500, .05, 'highpass'); },
    coin(i = 0) { tone(1320 + i * 90, .12, 'triangle', .1, 400, i * .04); },
    win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .3, 'square', .1, 0, i * .09)); },
    honk() { tone(400, .2, 'sawtooth', .1); tone(500, .2, 'sawtooth', .08); tone(400, .18, 'sawtooth', .1, 0, .26); tone(500, .18, 'sawtooth', .08, 0, .26); },
    crash() { noise(.35, .5, 3000, 150); tone(120, .3, 'square', .3, -70); tone(70, .5, 'sine', .4, -30); noise(.5, .25, 900, 100, .05, 'bandpass'); },
    error() { tone(200, .22, 'sawtooth', .18, -60); },
    ambStart() { const a = ctx(); if (!a || !on || amb) return; const n = a.sampleRate * 2 | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + .04 * (Math.random() * 2 - 1)) / 1.04; x[i] = l * 3; }
      const s = a.createBufferSource(); s.buffer = b; s.loop = true; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = a.createGain(); g.gain.value = .0; g.gain.linearRampToValueAtTime(.16, a.currentTime + 1.5); s.connect(f); f.connect(g); g.connect(master); s.start(); amb = { s, g }; },
    ambStop() { if (!amb || !ac) return; const e = amb; amb = null; e.g.gain.setTargetAtTime(0, ac.currentTime, .1); setTimeout(() => { try { e.s.stop(); } catch (x) {} }, 500); }
  };
})();
