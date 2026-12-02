// All sound is synthesised with WebAudio oscillators — no audio files, so
// the game stays fully offline. The context is created lazily on the first
// effect after a user gesture, which is when browsers allow sound.

export class SoundFX {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return true;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      this.context = new Ctor();
      return true;
    } catch {
      return false;
    }
  }

  tone({ from, to = from, duration = 0.12, type = 'square', volume = 0.06, delay = 0 }) {
    if (this.muted || !this.ensure()) return;
    const ctx = this.context;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  jump() {
    this.tone({ from: 280, to: 560, duration: 0.11, type: 'square', volume: 0.045 });
  }

  doubleJump() {
    this.tone({ from: 420, to: 840, duration: 0.11, type: 'square', volume: 0.045 });
  }

  orb() {
    this.tone({ from: 880, to: 1320, duration: 0.09, type: 'sine', volume: 0.07 });
  }

  nearMiss() {
    this.tone({ from: 1200, to: 300, duration: 0.08, type: 'sawtooth', volume: 0.03 });
  }

  hit() {
    this.tone({ from: 220, to: 55, duration: 0.28, type: 'sawtooth', volume: 0.09 });
  }

  wave() {
    this.tone({ from: 523, duration: 0.09, type: 'square', volume: 0.05 });
    this.tone({ from: 659, duration: 0.09, type: 'square', volume: 0.05, delay: 0.09 });
    this.tone({ from: 784, duration: 0.14, type: 'square', volume: 0.05, delay: 0.18 });
  }

  start() {
    this.tone({ from: 392, duration: 0.08, type: 'square', volume: 0.05 });
    this.tone({ from: 587, duration: 0.12, type: 'square', volume: 0.05, delay: 0.08 });
  }

  gameOver() {
    this.tone({ from: 392, to: 380, duration: 0.16, type: 'triangle', volume: 0.08 });
    this.tone({ from: 311, to: 300, duration: 0.16, type: 'triangle', volume: 0.08, delay: 0.16 });
    this.tone({ from: 233, to: 110, duration: 0.34, type: 'triangle', volume: 0.08, delay: 0.32 });
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
