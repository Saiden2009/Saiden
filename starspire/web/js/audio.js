/* Звёздный шпиль — звук: все эффекты и музыка синтезируются WebAudio на лету, без файлов.
   Музыка генеративная: у каждого края свой лад и темп, у боссов — тревожный вариант. */
(function (root) {
  'use strict';
  const SS = root.SS;
  const A = SS.audio = {};
  let ac = null, master = null, sfx = null, mus = null, comp = null, noiseBuf = null;
  let on = { sound: true, music: true };
  let unlocked = false;
  const last = {}; // троттлинг

  function ctx() {
    if (ac) return ac;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC(); } catch (e) { return null; }
    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master = ac.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    comp.connect(ac.destination);
    sfx = ac.createGain();
    sfx.gain.value = on.sound ? 0.55 : 0;
    sfx.connect(master);
    mus = ac.createGain();
    mus.gain.value = 0;
    mus.connect(master);
    // шум для ударов и шорохов
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 1, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }

  A.init = function (settings) { A.apply(settings); };
  A.apply = function (s) {
    on.sound = !!s.sound;
    on.music = !!s.music;
    if (!ac) return;
    const t = ac.currentTime;
    sfx.gain.setTargetAtTime(on.sound ? 0.55 : 0, t, 0.05);
    mus.gain.setTargetAtTime(on.music && !hidden ? MUSIC_VOL : 0, t, 0.4);
    if (on.music) startMusic();
  };
  // первый жест пользователя включает звук (так требуют браузеры)
  A.unlock = function () {
    if (!ctx()) return;
    if (ac.state === 'suspended') ac.resume();
    if (!unlocked) {
      unlocked = true;
      // тихий пустой звук для iOS/Android
      const o = ac.createOscillator(), g = ac.createGain();
      g.gain.value = 0.0001;
      o.connect(g);
      g.connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + 0.02);
      A.apply(on);
    }
  };
  let hidden = false;
  A.pause = function () { hidden = true; if (ac && ac.state === 'running') ac.suspend(); };
  A.resume = function () {
    hidden = false;
    if (ac && unlocked) { ac.resume(); mus.gain.setTargetAtTime(on.music ? MUSIC_VOL : 0, ac.currentTime, 0.4); }
  };

  // ---------------------------------------------------------------------------
  // Кирпичики синтеза
  // ---------------------------------------------------------------------------
  function env(g, t, a, peak, dec, sus) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus || 0.0001), t + a + dec);
  }
  function tone(type, f0, f1, dur, vol, o) {
    o = o || {};
    const t = (o.at || ac.currentTime) + (o.delay || 0);
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    env(g, t, o.a || 0.004, vol, dur);
    let node = osc;
    if (o.lp) {
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      f.Q.value = o.q || 0.7;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.out || sfx);
    osc.start(t);
    osc.stop(t + (o.a || 0.004) + dur + 0.05);
  }
  function noise(dur, vol, o) {
    o = o || {};
    const t = (o.at || ac.currentTime) + (o.delay || 0);
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f0 || 1200, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    f.Q.value = o.q || 1;
    const g = ac.createGain();
    env(g, t, o.a || 0.003, vol, dur);
    src.connect(f);
    f.connect(g);
    g.connect(o.out || sfx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + (o.a || 0.003) + dur + 0.05);
  }
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12); // MIDI → Гц

  // ---------------------------------------------------------------------------
  // Звуки
  // ---------------------------------------------------------------------------
  const GAP = { shoot: 0.07, arrow: 0.09, coin: 0.05, kill: 0.04, hit: 0.12, impact: 0.05, ball: 0.15, shard: 0.1, chain: 0.12, arcane: 0.12, holy: 0.3, miss: 0.2, boom: 0.08, dmg: 0.2 };
  const S = {
    shoot() { tone('sine', 1250 + Math.random() * 200, 620, 0.09, 0.06); tone('triangle', 2500, 1400, 0.05, 0.02); },
    arrow() { noise(0.08, 0.07, { f0: 4000, f1: 1800, q: 2 }); tone('triangle', 900, 1300, 0.05, 0.03); },
    ball() { tone('sine', 160, 60, 0.18, 0.2); noise(0.12, 0.08, { type: 'lowpass', f0: 900, f1: 200 }); },
    shard() { tone('sine', 2200, 2900, 0.12, 0.04); tone('sine', 3300, 3000, 0.1, 0.025, { delay: 0.03 }); },
    holy() { [72, 76, 79].forEach((m, i) => tone('sine', N(m), N(m), 0.3, 0.035, { delay: i * 0.02, a: 0.02 })); },
    chain() { noise(0.16, 0.09, { f0: 3000, f1: 900, q: 3 }); noise(0.1, 0.06, { f0: 6000, q: 4, delay: 0.04 }); },
    arcane() { tone('triangle', 1500, 2400, 0.12, 0.035); tone('sine', 760, 1200, 0.15, 0.025, { delay: 0.02 }); },
    impact() { tone('sine', 520, 240, 0.06, 0.04); },
    kill() { tone('triangle', 320 + Math.random() * 80, 680, 0.08, 0.06); noise(0.06, 0.04, { f0: 1800, q: 0.8 }); },
    coin() { const b = 1900 + Math.random() * 150; tone('square', b, b, 0.04, 0.018, { lp: 5000 }); tone('square', b * 1.5, b * 1.5, 0.07, 0.016, { delay: 0.045, lp: 5000 }); },
    hit() { tone('sine', 110, 48, 0.22, 0.22); noise(0.14, 0.09, { type: 'lowpass', f0: 1400, f1: 200 }); },
    miss() { noise(0.1, 0.04, { f0: 2500, f1: 5000, q: 3 }); },
    boom() { tone('sine', 120, 34, 0.4, 0.32); noise(0.45, 0.2, { type: 'lowpass', f0: 2400, f1: 120 }); },
    meteor() { noise(0.55, 0.12, { f0: 500, f1: 3000, q: 1.5 }); },
    storm() { for (let i = 0; i < 4; i++) noise(0.18, 0.14, { f0: 3500 - i * 500, f1: 600, q: 2, delay: i * 0.06 }); tone('sine', 70, 40, 0.6, 0.25, { delay: 0.05 }); },
    blizzard() { noise(1.2, 0.12, { f0: 800, f1: 5000, q: 0.8, a: 0.2 }); [88, 91, 95, 100].forEach((m, i) => tone('sine', N(m), N(m), 0.5, 0.025, { delay: 0.1 + i * 0.08 })); },
    heal() { [67, 71, 74, 79].forEach((m, i) => tone('triangle', N(m), N(m), 0.35, 0.05, { delay: i * 0.07, a: 0.01 })); },
    rain() { for (let i = 0; i < 6; i++) tone('sine', 2400 + i * 180, 1400, 0.09, 0.03, { delay: i * 0.06 }); },
    coinRain() { for (let i = 0; i < 9; i++) { const b = 1700 + Math.random() * 600; tone('square', b, b, 0.05, 0.014, { delay: i * 0.06, lp: 5000 }); } },
    starfall() { tone('sine', 2600, 500, 0.35, 0.06); noise(0.3, 0.07, { f0: 6000, f1: 1500, q: 2 }); },
    wave() { tone('sawtooth', N(62), N(62), 0.22, 0.05, { lp: 1600, a: 0.03 }); tone('sawtooth', N(69), N(69), 0.36, 0.05, { lp: 1800, a: 0.03, delay: 0.16 }); },
    boss() { [38, 45, 50].forEach((m) => tone('sawtooth', N(m), N(m) * 0.98, 1.4, 0.07, { lp: 700, a: 0.08 })); tone('sine', 60, 35, 0.9, 0.3); noise(0.8, 0.08, { type: 'lowpass', f0: 600, f1: 100, a: 0.05 }); },
    bossDown() { [60, 64, 67, 72, 76].forEach((m, i) => tone('triangle', N(m), N(m), 0.5, 0.06, { delay: i * 0.08 })); tone('sine', 90, 40, 0.6, 0.25); },
    perk() { [76, 79, 83, 88].forEach((m, i) => tone('sine', N(m), N(m), 0.4, 0.05, { delay: i * 0.06, a: 0.01 })); noise(0.5, 0.03, { f0: 7000, q: 3, a: 0.05 }); },
    offer() { [72, 79, 84].forEach((m, i) => tone('triangle', N(m), N(m), 0.5, 0.05, { delay: i * 0.1, a: 0.01 })); },
    reroll() { noise(0.2, 0.06, { f0: 1200, f1: 4000, q: 2 }); tone('triangle', 600, 1200, 0.15, 0.04); },
    buy() { tone('triangle', 880, 1320, 0.06, 0.06); tone('sine', 1760, 1760, 0.05, 0.03, { delay: 0.04 }); },
    forge() { tone('square', 220, 200, 0.05, 0.05, { lp: 2500 }); noise(0.12, 0.1, { f0: 3000, q: 4 }); tone('sine', 1650, 1650, 0.4, 0.04, { delay: 0.03 }); },
    unlock() { [67, 72, 76, 79, 84].forEach((m, i) => tone('triangle', N(m), N(m), 0.45, 0.06, { delay: i * 0.07 })); },
    deny() { tone('square', 160, 120, 0.12, 0.04, { lp: 900 }); },
    tab() { tone('sine', 1100, 900, 0.04, 0.035); },
    tier() { [60, 67, 72, 76].forEach((m) => tone('triangle', N(m), N(m), 0.9, 0.04, { a: 0.03 })); [84, 88, 91].forEach((m, i) => tone('sine', N(m), N(m), 0.4, 0.03, { delay: 0.2 + i * 0.08 })); },
    revive() { tone('sawtooth', 200, 1200, 0.8, 0.06, { lp: 2500 }); [72, 76, 79, 84].forEach((m, i) => tone('sine', N(m), N(m), 0.6, 0.05, { delay: 0.3 + i * 0.07 })); },
    newEnemy() { tone('triangle', N(74), N(74), 0.2, 0.04); tone('triangle', N(70), N(70), 0.3, 0.04, { delay: 0.12 }); },
    firstKill() { [79, 84, 91].forEach((m, i) => tone('sine', N(m), N(m), 0.35, 0.045, { delay: i * 0.06 })); },
    shards() { for (let i = 0; i < 6; i++) tone('sine', N(84 + i * 2), N(84 + i * 2), 0.3, 0.035, { delay: i * 0.05 }); },
    over() { [64, 60, 57, 52].forEach((m, i) => tone('triangle', N(m), N(m), 0.6, 0.06, { delay: i * 0.22, lp: 2000 })); tone('sine', 80, 40, 1.2, 0.2); },
    split() { tone('sine', 300, 700, 0.12, 0.06); tone('sine', 360, 800, 0.12, 0.05, { delay: 0.05 }); },
    summon() { tone('sawtooth', 120, 240, 0.5, 0.05, { lp: 800 }); noise(0.5, 0.05, { f0: 400, f1: 1500, q: 2 }); },
    enemyShot() { noise(0.25, 0.05, { f0: 700, f1: 300, q: 1 }); }
  };
  A.play = function (name) {
    if (!on.sound || !ac || !unlocked || hidden || ac.state !== 'running') return;
    const fn = S[name];
    if (!fn) return;
    const t = ac.currentTime;
    const gap = GAP[name] || 0.03;
    if (last[name] && t - last[name] < gap) return;
    last[name] = t;
    try { fn(); } catch (e) { /* звук не должен ронять игру */ }
  };

  // события движка → звуки
  const SHOT = { arrow: 'arrow', ball: 'ball', shard: 'shard', arcane: 'arcane' };
  A.onEvent = function (ev) {
    switch (ev.t) {
      case 'fire': A.play('shoot'); break;
      case 'impact': A.play(ev.k === 'bolt' ? 'impact' : SHOT[ev.k] ? 'impact' : 'impact'); break;
      case 'kill': A.play(ev.boss ? 'bossDown' : 'kill'); if (ev.boss) setBoss(false); break;
      case 'hit': A.play('hit'); break;
      case 'miss': A.play('miss'); break;
      case 'boom': A.play(ev.big ? 'boom' : 'ball'); break;
      case 'chain': A.play('chain'); break;
      case 'holy': A.play('holy'); break;
      case 'storm': A.play('storm'); break;
      case 'blizzard': A.play('blizzard'); break;
      case 'heal': A.play('heal'); break;
      case 'coinRain': A.play('coinRain'); break;
      case 'starfall': A.play('starfall'); break;
      case 'skill': if (ev.hero === 'aria') A.play('rain'); break;
      case 'wave': A.play(ev.boss ? 'boss' : 'wave'); setBiome(ev.biome); if (ev.boss) setBoss(true); break;
      case 'offer': A.play('offer'); break;
      case 'perk': A.play('perk'); break;
      case 'tier': A.play('tier'); break;
      case 'revive': A.play('revive'); break;
      case 'newEnemy': A.play('newEnemy'); break;
      case 'firstKill': A.play('firstKill'); break;
      case 'meteorCast': A.play('meteor'); break;
      case 'over': A.play('over'); setBoss(false); break;
      case 'split': A.play('split'); break;
      case 'summon': A.play('summon'); break;
      case 'heroJoin': A.play('unlock'); break;
    }
  };

  // ---------------------------------------------------------------------------
  // Музыка
  // ---------------------------------------------------------------------------
  const MUSIC_VOL = 0.3;
  // лады: ступени от тоники; аккорды — ступени лада
  const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], harm: [0, 2, 3, 5, 7, 8, 11]
  };
  const STYLE = {
    valley: { root: 60, mode: 'major', bpm: 92, prog: [0, 4, 5, 3], bell: 0.7, pad: 'triangle' },
    swamp: { root: 57, mode: 'dorian', bpm: 80, prog: [0, 3, 6, 4], bell: 0.5, pad: 'triangle' },
    necro: { root: 57, mode: 'harm', bpm: 74, prog: [0, 5, 3, 4], bell: 0.45, pad: 'sawtooth' },
    winter: { root: 64, mode: 'minor', bpm: 78, prog: [0, 5, 2, 6], bell: 0.85, pad: 'sine' },
    ash: { root: 53, mode: 'phrygian', bpm: 96, prog: [0, 1, 0, 6], bell: 0.4, pad: 'sawtooth' },
    abyss: { root: 59, mode: 'lydian', bpm: 70, prog: [0, 1, 4, 3], bell: 0.6, pad: 'sine' }
  };
  let style = STYLE.valley, boss = false, playing = false, timer = null;
  let nextT = 0, step = 0, bar = 0, melIdx = 4;
  function setBiome(id) { if (STYLE[id]) style = STYLE[id]; }
  function setBoss(b) { boss = b; }
  A.setBiome = setBiome;
  A.setBoss = setBoss;

  function startMusic() {
    if (playing || !ac || !unlocked) return;
    playing = true;
    nextT = ac.currentTime + 0.1;
    step = 0;
    timer = setInterval(schedule, 60);
  }
  function scale(deg, oct) {
    const m = MODES[boss ? 'harm' : style.mode];
    const n = m.length;
    const o = Math.floor(deg / n);
    return style.root + (boss ? -3 : 0) + m[((deg % n) + n) % n] + 12 * (o + (oct || 0));
  }
  function schedule() {
    if (!ac || hidden || !on.music) return;
    const bpm = boss ? style.bpm * 1.18 : style.bpm;
    const st = 60 / bpm / 2; // восьмая
    while (nextT < ac.currentTime + 0.25) {
      playStep(nextT, st);
      nextT += st;
      step++;
      if (step % 16 === 0) bar++;
    }
  }
  function playStep(t, st) {
    const out = mus;
    const prog = boss ? [0, 5, 3, 4] : style.prog;
    const chordDeg = prog[bar % prog.length];
    const s = step % 16;
    // пэд: аккорд на такт
    if (s === 0) {
      for (const d of [0, 2, 4]) {
        const f = N(scale(chordDeg + d, -1));
        tone(style.pad, f, f, st * 16, boss ? 0.05 : 0.04, { at: t, a: st * 3, lp: boss ? 900 : 1300, out, detune: (Math.random() - 0.5) * 10 });
        tone('sine', f * 1.003, f * 1.003, st * 16, 0.03, { at: t, a: st * 4, out });
      }
      // бас
      const b = N(scale(chordDeg, -2));
      tone('triangle', b, b, st * 7, 0.11, { at: t, a: 0.02, out });
      tone('triangle', b, b, st * 7, 0.09, { at: t + st * 8, a: 0.02, out });
    }
    // перебор колокольчиком
    if (Math.random() < (s % 2 === 0 ? style.bell : style.bell * 0.35)) {
      melIdx += [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
      if (melIdx < 0) melIdx = 2;
      if (melIdx > 11) melIdx = 9;
      const tonesInChord = [chordDeg, chordDeg + 2, chordDeg + 4];
      let deg = melIdx;
      if (s % 4 === 0) deg = tonesInChord[Math.floor(Math.random() * 3)] + 7; // на сильную долю — звук аккорда
      const f = N(scale(deg, 0));
      tone('triangle', f, f, st * 2.6, 0.045, { at: t, a: 0.005, out });
      tone('sine', f * 2, f * 2, st * 1.6, 0.012, { at: t, a: 0.005, out });
    }
    // ударные у босса
    if (boss) {
      if (s % 4 === 0) tone('sine', 120, 40, 0.25, 0.22, { at: t, out });
      if (s % 2 === 1) noise(0.05, 0.035, { at: t, f0: 7000, q: 1, out });
      if (s === 6 || s === 14) noise(0.12, 0.07, { at: t, f0: 1800, q: 0.8, out });
    } else if (s % 8 === 4 && Math.random() < 0.6) noise(0.04, 0.02, { at: t, f0: 8000, q: 1.5, out });
  }
})(typeof window !== 'undefined' ? window : globalThis);
