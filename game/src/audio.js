// Synthesised sound: no audio files, everything is oscillators and noise
// shaped into chimes, thuds and a soft garden pad. Starts on first input,
// as browsers require, and M mutes it.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startPad();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, { type = 'sine', at = 0, dur = 0.18, vol = 0.16, slide = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ at = 0, dur = 0.16, vol = 0.12, freq = 900 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  startPad() {
    // A slow two-note garden pad, very quiet, under everything.
    const gain = this.ctx.createGain();
    gain.gain.value = 0.028;
    gain.connect(this.master);
    const notes = [196, 294, 392];
    this.padNodes = notes.map((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.07 + i * 0.045;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain).connect(gain.gain);
      osc.connect(gain);
      osc.start();
      lfo.start();
      return osc;
    });
  }

  play(event) {
    if (!this.ctx || this.muted) return;
    switch (event) {
      case 'gem':
        this.tone(1318, { type: 'sine', dur: 0.14, vol: 0.1 });
        this.tone(1975, { type: 'sine', at: 0.05, dur: 0.16, vol: 0.07 });
        break;
      case 'shard':
        [880, 1174, 1568].forEach((f, i) => this.tone(f, { type: 'triangle', at: i * 0.07, dur: 0.24, vol: 0.12 }));
        break;
      case 'key':
        [659, 880, 1318].forEach((f, i) => this.tone(f, { type: 'square', at: i * 0.08, dur: 0.16, vol: 0.05 }));
        break;
      case 'unlock':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, { type: 'triangle', at: i * 0.1, dur: 0.34, vol: 0.13 }));
        break;
      case 'hurt':
        this.tone(220, { type: 'sawtooth', dur: 0.24, vol: 0.12, slide: -120 });
        this.noise({ dur: 0.14, vol: 0.1, freq: 500 });
        break;
      case 'dash':
        this.noise({ dur: 0.18, vol: 0.07, freq: 1600 });
        break;
      case 'locked':
        this.tone(196, { type: 'square', dur: 0.12, vol: 0.06 });
        this.tone(185, { type: 'square', at: 0.13, dur: 0.16, vol: 0.06 });
        break;
      case 'clear':
        [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, { type: 'triangle', at: i * 0.11, dur: 0.42, vol: 0.13 }));
        break;
      case 'over':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, { type: 'triangle', at: i * 0.18, dur: 0.4, vol: 0.12 }));
        break;
      case 'step':
        this.noise({ dur: 0.045, vol: 0.016, freq: 700 });
        break;
      default:
        break;
    }
  }
}
