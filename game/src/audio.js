// LUMEN SWARM — WebAudio oscillator synth sound effects.
// No audio files anywhere: every sound is a shaped oscillator.
// The context is created lazily on the first user gesture (browsers block
// audio before that) and every call is guarded, so headless runs and
// muted play never throw. M toggles `muted`.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // One shaped tone: oscillator type, start/end frequency, duration,
  // peak gain. All effects below are built from this.
  tone(type, f0, f1, dur, gain) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(1, f0), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  laser() {
    this.tone('square', 880, 220, 0.09, 0.06);
  }

  explosion() {
    this.tone('sawtooth', 160, 40, 0.28, 0.16);
    this.tone('triangle', 90, 30, 0.32, 0.14);
  }

  hit() {
    this.tone('sawtooth', 220, 55, 0.35, 0.2);
  }

  pickup() {
    this.tone('sine', 660, 660, 0.07, 0.1);
    setTimeout(() => this.tone('sine', 990, 990, 0.1, 0.1), 60);
  }

  wave() {
    // Rising arpeggio at wave start.
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.tone('triangle', f, f, 0.14, 0.09), i * 90);
    });
  }

  gameover() {
    // Slow descent.
    [392, 330, 262, 196].forEach((f, i) => {
      setTimeout(() => this.tone('sawtooth', f, f * 0.94, 0.3, 0.12), i * 220);
    });
  }

  dash() {
    this.tone('sine', 300, 900, 0.12, 0.07);
  }

  bomb() {
    this.tone('sawtooth', 120, 30, 0.6, 0.22);
    this.tone('sine', 1200, 100, 0.5, 0.1);
  }
}
