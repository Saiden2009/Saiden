// Процедурные звуки на WebAudio — никаких файлов, работают офлайн.
import { rand } from './math.js';

export class Sfx {
  constructor() {
    this.ctx = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Петля пилы
    this.sawGain = ctx.createGain();
    this.sawGain.gain.value = 0;
    this.sawGain.connect(this.master);
    const sawOsc = ctx.createOscillator();
    sawOsc.type = 'sawtooth';
    sawOsc.frequency.value = 210;
    const sawOsc2 = ctx.createOscillator();
    sawOsc2.type = 'square';
    sawOsc2.frequency.value = 423;
    const sawFilter = ctx.createBiquadFilter();
    sawFilter.type = 'bandpass';
    sawFilter.frequency.value = 1400;
    sawFilter.Q.value = 0.7;
    const sawNoise = ctx.createBufferSource();
    sawNoise.buffer = this.noiseBuf;
    sawNoise.loop = true;
    const sawNoiseF = ctx.createBiquadFilter();
    sawNoiseF.type = 'highpass';
    sawNoiseF.frequency.value = 3000;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.35;
    sawOsc.connect(sawFilter);
    sawOsc2.connect(sawFilter);
    sawNoise.connect(sawNoiseF).connect(nGain).connect(this.sawGain);
    sawFilter.connect(this.sawGain);
    sawOsc.start();
    sawOsc2.start();
    sawNoise.start();

    // Петля мотора
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.engGain.connect(this.master);
    this.engOsc = ctx.createOscillator();
    this.engOsc.type = 'sawtooth';
    this.engOsc.frequency.value = 45;
    const engF = ctx.createBiquadFilter();
    engF.type = 'lowpass';
    engF.frequency.value = 420;
    this.engOsc.connect(engF).connect(this.engGain);
    this.engOsc.start();
  }

  get ok() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  _noise(dur, { type = 'bandpass', freq = 1000, q = 1, gain = 0.5, attack = 0.002, when = 0, freqEnd } = {}) {
    if (!this.ok || gain <= 0.001) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  _tone(f0, f1, dur, { type = 'sine', gain = 0.3, when = 0, attack = 0.003 } = {}) {
    if (!this.ok || gain <= 0.001) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  chop(vol = 1, pitch = 1) {
    this._noise(0.09, { freq: 2000 * pitch, q: 0.9, gain: 0.55 * vol });
    this._tone(170 * pitch, 60, 0.16, { gain: 0.6 * vol });
    this._noise(0.05, { type: 'lowpass', freq: 500, gain: 0.4 * vol, when: 0.01 });
  }

  swish() {
    this._noise(0.2, { freq: 700, freqEnd: 2600, q: 1.5, gain: 0.12, attack: 0.05 });
  }

  crack(vol = 1) {
    let t = 0;
    for (let i = 0; i < 12; i++) {
      t += rand(0.02, 0.09);
      this._noise(0.035, { type: 'highpass', freq: rand(1800, 3500), gain: rand(0.15, 0.45) * vol, when: t });
    }
  }

  fall(vol = 1) {
    this._tone(85, 32, 0.9, { gain: 0.9 * vol });
    this._noise(1.1, { type: 'lowpass', freq: 380, gain: 0.7 * vol, attack: 0.01 });
    this._noise(0.6, { type: 'highpass', freq: 3000, gain: 0.15 * vol, when: 0.05, attack: 0.02 });
  }

  leaves(vol = 1) {
    this._noise(0.25, { type: 'highpass', freq: 3500, gain: 0.13 * vol, attack: 0.03 });
  }

  ding() {
    this._tone(1318, 1318, 0.55, { gain: 0.25 });
    this._tone(1760, 1760, 0.7, { gain: 0.22, when: 0.09 });
    this._tone(2637, 2637, 0.4, { gain: 0.06, when: 0.09 });
  }

  thunk(vol = 1) {
    this._tone(220, 120, 0.1, { type: 'triangle', gain: 0.25 * vol });
    this._noise(0.06, { type: 'lowpass', freq: 800, gain: 0.25 * vol });
  }

  error() {
    this._tone(180, 150, 0.18, { type: 'square', gain: 0.07 });
  }

  step(vol = 1) {
    this._noise(0.07, { type: 'lowpass', freq: 450, gain: 0.08 * vol, attack: 0.005 });
  }

  grind() {
    this._noise(0.9, { type: 'bandpass', freq: 4200, q: 3, gain: 0.25, attack: 0.05 });
  }

  setSaw(level) {
    if (!this.ok) return;
    this.sawGain.gain.setTargetAtTime(level * 0.09, this.ctx.currentTime, 0.12);
  }

  setEngine(level, speed) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.engGain.gain.setTargetAtTime(level * 0.16, t, 0.15);
    this.engOsc.frequency.setTargetAtTime(42 + Math.abs(speed) * 5, t, 0.1);
  }
}
