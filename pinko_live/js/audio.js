/* Synthesised sound effects (WebAudio) — no audio files. */
(function () {
  let ac = null, master = null, on = true;
  try { on = localStorage.getItem('pinko.sound') !== '0'; } catch (e) {}
  function ctx() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .6; master.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume(); return ac; }
  function tone(f, d, type = 'sine', vol = .25, slide = 0, delay = 0) {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05);
  }
  function noise(d, vol, f0, f1, delay = 0, type = 'lowpass') {
    const a = ctx(); if (!a || !on) return; const t = a.currentTime + delay, n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
  }
  window.Sfx = {
    get on() { return on; }, set(v) { on = v; try { localStorage.setItem('pinko.sound', v ? '1' : '0'); } catch (e) {} },
    unlock() { ctx(); },
    click() { tone(520, .06, 'triangle', .14); },
    chip() { tone(1900, .05, 'square', .06); tone(1250, .08, 'triangle', .12, -300, .02); noise(.05, .12, 6000, 2500, 0, 'highpass'); },
    deal() { noise(.13, .3, 5200, 1500, 0, 'bandpass'); tone(180, .06, 'sine', .08); },
    flip() { noise(.09, .22, 4200, 1800, 0, 'bandpass'); },
    tick() { tone(900, .04, 'square', .05); },
    peg(i = 0) { tone(620 + i * 55, .05, 'triangle', .07); },
    shuffle() { for (let i = 0; i < 6; i++) noise(.09, .16, 4000, 1500, i * .07, 'bandpass'); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .28, 'triangle', .2, 0, i * .08)); noise(.3, .1, 7000, 3000, .05, 'highpass'); },
    big() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, .32, 'square', .09, 0, i * .09)); },
    coin(i = 0) { tone(1320 + i * 90, .12, 'triangle', .1, 400, i * .04); },
    lose() { tone(220, .35, 'sine', .2, -90); tone(165, .4, 'sine', .15, -60, .12); },
    tie() { tone(660, .15, 'triangle', .18); tone(660, .15, 'triangle', .18, 0, .18); tone(880, .3, 'triangle', .18, 0, .36); },
    spinTick() { tone(300 + Math.random() * 60, .04, 'square', .03); },
    stop() { tone(150, .1, 'sine', .3, -60); noise(.06, .15, 3000, 800); },
    lever() { tone(240, .25, 'sawtooth', .12, -120); noise(.2, .12, 1200, 300); },
    error() { tone(200, .2, 'sawtooth', .16, -60); }
  };
})();
