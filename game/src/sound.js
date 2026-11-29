// sound.js — every sound is synthesised with WebAudio at the moment it is
// needed: a short noise thump for a landed hit, a dull tick for a blocked one,
// a low sweep for a knockout. No audio files, nothing loaded. Browsers require
// a user gesture before audio may start, so the context wakes on first input.

export class SoundKit {
  constructor() {
    this.ctx = null;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
  }

  blip(freqFrom, freqTo, seconds, type, gain) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds);
  }

  noise(seconds, gain, lowpass) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t);
  }

  swing() { this.blip(700, 240, 0.07, 'triangle', 0.05); }
  hit() { this.noise(0.12, 0.5, 900); this.blip(220, 60, 0.12, 'square', 0.22); }
  blocked() { this.noise(0.06, 0.25, 2400); this.blip(340, 300, 0.05, 'square', 0.1); }
  ko() { this.blip(320, 38, 0.7, 'sawtooth', 0.3); this.noise(0.4, 0.4, 500); }
  bell() { this.blip(880, 860, 0.3, 'sine', 0.16); this.blip(1320, 1300, 0.22, 'sine', 0.08); }
}
