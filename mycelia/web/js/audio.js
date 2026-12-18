/* Грибница — звук: синтез на WebAudio, без файлов */
(function (root) {
  'use strict';
  const M = root.MYC = root.MYC || {};

  const A = M.audio = {
    ctx: null, master: null, sfx: null, music: null, delay: null,
    soundOn: true, musicOn: true,
    lastTap: 0, musicTimer: null, nextChord: 0, chordIdx: 0
  };

  // пентатоника ре-дорийского лада
  const SCALE = [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0];
  const CHORDS = [[0, 2, 4, 7], [1, 3, 5, 8], [2, 4, 6, 9], [0, 3, 5, 7], [1, 4, 6, 8]];

  A.unlock = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    try {
      A.ctx = new AC();
    } catch (e) { return; }
    const c = A.ctx;
    A.master = c.createGain();
    A.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    A.master.connect(comp);
    comp.connect(c.destination);

    A.sfx = c.createGain();
    A.sfx.gain.value = A.soundOn ? 0.55 : 0;
    A.sfx.connect(A.master);

    // эхо для атмосферы
    A.delay = c.createDelay(1.5);
    A.delay.delayTime.value = 0.38;
    const fb = c.createGain();
    fb.gain.value = 0.32;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    A.delay.connect(lp);
    lp.connect(fb);
    fb.connect(A.delay);
    const wet = c.createGain();
    wet.gain.value = 0.35;
    lp.connect(wet);
    wet.connect(A.master);

    A.music = c.createGain();
    A.music.gain.value = 0;
    A.music.connect(A.master);
    A.music.connect(A.delay);
    if (A.musicOn) A.startMusic();
  };

  A.setSound = function (on) {
    A.soundOn = on;
    if (A.sfx) A.sfx.gain.setTargetAtTime(on ? 0.55 : 0, A.ctx.currentTime, 0.05);
  };

  A.setMusic = function (on) {
    A.musicOn = on;
    if (!A.ctx) return;
    if (on) A.startMusic(); else A.stopMusic();
  };

  function env(g, t, a, peak, d) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function tone(freq, opts) {
    const c = A.ctx;
    const o = opts || {};
    const t = c.currentTime + (o.at || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(freq * o.slide, t + (o.a || 0.005) + (o.d || 0.2));
    if (o.detune) osc.detune.value = o.detune;
    env(g, t, o.a || 0.005, o.v || 0.2, o.d || 0.2);
    osc.connect(g);
    let out = g;
    if (o.lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      g.connect(f);
      out = f;
    }
    out.connect(o.bus || A.sfx);
    if (o.echo) out.connect(A.delay);
    osc.start(t);
    osc.stop(t + (o.a || 0.005) + (o.d || 0.2) + 0.05);
  }

  function noise(dur, opts) {
    const c = A.ctx;
    const o = opts || {};
    const t = c.currentTime + (o.at || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = o.ftype || 'bandpass';
    f.frequency.setValueAtTime(o.f0 || 800, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    f.Q.value = o.q || 1;
    const g = c.createGain();
    env(g, t, o.a || 0.01, o.v || 0.1, Math.max(0.02, dur - (o.a || 0.01)));
    src.connect(f);
    f.connect(g);
    g.connect(A.sfx);
    if (o.echo) g.connect(A.delay);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  A.play = function (name, p) {
    if (!A.ctx || !A.soundOn || A.ctx.state !== 'running') return;
    const r = Math.random();
    switch (name) {
      case 'tap': {
        const now = performance.now();
        if (now - A.lastTap < 45) return;
        A.lastTap = now;
        const f = 420 * Math.pow(2, (r * 7 | 0) / 12 + 0.25);
        tone(f, { type: 'sine', v: 0.16, a: 0.004, d: 0.11, slide: 0.55, lp: 2600 });
        tone(f * 2, { type: 'sine', v: 0.03, a: 0.002, d: 0.05 });
        break;
      }
      case 'buy': {
        const tier = (p && p.tier) || 0;
        const base = SCALE[4 + (tier % 6)];
        tone(base, { type: 'triangle', v: 0.13, d: 0.16, lp: 3000 });
        tone(base * 1.5, { type: 'triangle', v: 0.1, d: 0.22, at: 0.055, lp: 3000, echo: true });
        break;
      }
      case 'upgrade': {
        [0, 2, 4].forEach((k, i) => tone(SCALE[6 + k], { type: 'triangle', v: 0.11, d: 0.28, at: i * 0.06, echo: true, lp: 3500 }));
        tone(SCALE[13], { type: 'sine', v: 0.05, d: 0.5, at: 0.18, echo: true });
        break;
      }
      case 'mutation': {
        tone(SCALE[0], { type: 'sine', v: 0.18, a: 0.01, d: 0.9, echo: true });
        [5, 7, 9, 12].forEach((k, i) => tone(SCALE[k], { type: 'sine', v: 0.06, d: 0.6, at: 0.05 + i * 0.07, echo: true }));
        break;
      }
      case 'firefly': {
        [9, 11, 12, 13, 11].forEach((k, i) => tone(SCALE[k] * 1.0, { type: 'sine', v: 0.07, d: 0.35, at: i * 0.05, echo: true }));
        noise(0.4, { f0: 6000, f1: 9000, q: 3, v: 0.03, echo: true });
        break;
      }
      case 'achieve': {
        tone(880, { type: 'sine', v: 0.12, a: 0.005, d: 1.2, echo: true });
        tone(1318.5, { type: 'sine', v: 0.05, a: 0.005, d: 0.9, at: 0.09, echo: true });
        tone(1760, { type: 'sine', v: 0.03, a: 0.005, d: 0.7, at: 0.18, echo: true });
        break;
      }
      case 'prestige': {
        noise(1.6, { f0: 200, f1: 3200, q: 0.8, v: 0.12, a: 0.6, echo: true });
        [0, 4, 7, 9, 11].forEach((k, i) => tone(SCALE[k], { type: 'sine', v: 0.09, a: 0.3, d: 2.2, at: 0.3 + i * 0.12, echo: true }));
        break;
      }
      case 'ark': {
        [0, 2, 4, 7].forEach((k, i) => tone(SCALE[k] / 2, { type: 'triangle', v: 0.1, a: 0.08, d: 2.4, at: i * 0.02, lp: 1800, echo: true }));
        [7, 9, 11, 13].forEach((k, i) => tone(SCALE[k], { type: 'sine', v: 0.05, a: 0.02, d: 1.6, at: 0.4 + i * 0.15, echo: true }));
        break;
      }
      case 'era': {
        [4, 6, 8, 11].forEach((k, i) => tone(SCALE[k], { type: 'sine', v: 0.08, a: 0.02, d: 1.4, at: i * 0.16, echo: true }));
        break;
      }
      case 'click': {
        tone(1200, { type: 'sine', v: 0.05, a: 0.002, d: 0.04 });
        break;
      }
      case 'deny': {
        tone(180, { type: 'triangle', v: 0.08, a: 0.004, d: 0.09, slide: 0.8 });
        break;
      }
      case 'ffappear': {
        tone(SCALE[12], { type: 'sine', v: 0.04, d: 0.5, echo: true });
        tone(SCALE[13], { type: 'sine', v: 0.03, d: 0.5, at: 0.12, echo: true });
        break;
      }
      default: break;
    }
  };

  // ---------------- генеративная фоновая музыка ----------------
  function pad(freq, t, dur, vol) {
    const c = A.ctx;
    [-6, 5].forEach((det) => {
      const o = c.createOscillator();
      const g = c.createGain();
      const f = c.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = det;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(380, t);
      f.frequency.linearRampToValueAtTime(900, t + dur * 0.5);
      f.frequency.linearRampToValueAtTime(380, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f);
      f.connect(g);
      g.connect(A.music);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
  }

  function pluck(freq, t, vol) {
    const c = A.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g);
    g.connect(A.music);
    o.start(t);
    o.stop(t + 1.7);
  }

  function scheduleMusic() {
    if (!A.ctx || !A.musicOn) return;
    const c = A.ctx;
    const now = c.currentTime;
    while (A.nextChord < now + 1.5) {
      const t = Math.max(A.nextChord, now + 0.05);
      const ch = CHORDS[A.chordIdx % CHORDS.length];
      A.chordIdx += 1 + (Math.random() < 0.3 ? 1 : 0);
      const dur = 9;
      ch.forEach((k, i) => pad(SCALE[k] / 2, t + i * 0.08, dur, 0.022));
      // капли
      const drops = 2 + (Math.random() * 3 | 0);
      for (let i = 0; i < drops; i++) {
        const k = ch[(Math.random() * ch.length) | 0] + 7;
        pluck(SCALE[Math.min(SCALE.length - 1, k)], t + 1 + Math.random() * 6.5, 0.035 + Math.random() * 0.03);
      }
      A.nextChord = t + 7.5;
    }
  }

  A.startMusic = function () {
    if (!A.ctx) return;
    A.music.gain.setTargetAtTime(0.85, A.ctx.currentTime, 1.5);
    if (A.nextChord < A.ctx.currentTime) A.nextChord = A.ctx.currentTime + 0.3;
    if (!A.musicTimer) A.musicTimer = setInterval(scheduleMusic, 1000);
    scheduleMusic();
  };

  A.stopMusic = function () {
    if (!A.ctx) return;
    A.music.gain.setTargetAtTime(0, A.ctx.currentTime, 0.4);
    if (A.musicTimer) { clearInterval(A.musicTimer); A.musicTimer = null; }
  };

  A.suspend = function () {
    if (A.ctx && A.ctx.state === 'running') A.ctx.suspend();
  };
  A.resume = function () {
    if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
  };

  // ---------------- вибрация ----------------
  A.vibroOn = true;
  A.vibrate = function (ms) {
    if (!A.vibroOn) return;
    try {
      if (root.MyceliaNative && root.MyceliaNative.vibrate) root.MyceliaNative.vibrate(ms | 0);
      else if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(ms);
    } catch (e) { /* нет вибрации */ }
  };
})(typeof window !== 'undefined' ? window : globalThis);
