// Synthesised sound: every effect is oscillators and filtered noise, nothing is loaded.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.out = null;
  }

  /** Create or resume the audio graph; call from a user gesture. */
  unlock() {
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.out = this.ctx.createGain();
        this.out.gain.value = 0.55;
        this.out.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  /** A pitched blip: frequency glides from f0 to f1 over `seconds`. */
  blip(f0, f1, seconds, type = 'sine', volume = 0.12, delay = 0) {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + seconds);
    osc.connect(gain).connect(this.out);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  /** A decaying noise burst through a lowpass: impact texture. */
  hiss(seconds = 0.12, volume = 0.12, cutoff = 900) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.out);
    source.start(now);
  }

  breakBlock() {
    this.hiss(0.16, 0.16, 850);
    this.blip(180, 55, 0.14, 'square', 0.055);
  }

  place() {
    this.blip(310, 540, 0.09, 'sine', 0.1);
    this.hiss(0.06, 0.05, 1400);
  }

  flip() {
    this.blip(120, 960, 0.55, 'sawtooth', 0.055);
    this.blip(60, 420, 0.5, 'triangle', 0.06);
  }

  crystal() {
    this.blip(880, 880, 0.1, 'sine', 0.11);
    this.blip(1320, 1320, 0.16, 'sine', 0.1, 0.09);
    this.blip(1760, 1760, 0.22, 'sine', 0.06, 0.18);
  }

  jump() {
    this.blip(300, 520, 0.11, 'sine', 0.045);
  }

  land() {
    this.blip(130, 65, 0.1, 'triangle', 0.055);
  }

  lose() {
    this.blip(420, 48, 0.9, 'sawtooth', 0.09);
    this.hiss(0.5, 0.08, 500);
  }

  win() {
    [523, 659, 784, 1046, 1318].forEach((freq, i) => {
      this.blip(freq, freq, 0.24, 'sine', 0.1, i * 0.11);
    });
  }
}
