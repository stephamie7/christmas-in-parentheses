/**
 * Procedural Web Audio synthesizer for music-box chimes, ribbon plucks, and open/close cues.
 * Zero external audio assets required; defaults to muted until user activates sound.
 */

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

export class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
  }

  _ensureContext() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) {
      const ctx = this._ensureContext();
      if (ctx) {
        this.playOpen();
      }
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  playNote(freq = 523.25, type = 'sine', duration = 0.45, peakGain = 0.08, delay = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    // Subtle harmonic overtone for celesta / music-box warmth
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 2, now);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    sub.connect(subGain);
    subGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    sub.start(now);
    osc.stop(now + duration + 0.02);
    sub.stop(now + duration + 0.02);
  }

  playOpen() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playNote(f, 'sine', 0.48, 0.055, idx * 0.055);
    });
  }

  playClose() {
    const notes = [783.99, 659.25, 523.25];
    notes.forEach((f, idx) => {
      this.playNote(f, 'triangle', 0.32, 0.045, idx * 0.05);
    });
  }

  playPluck(ratio = 0.5) {
    const idx = Math.max(0, Math.min(PENTATONIC.length - 1, Math.floor(ratio * PENTATONIC.length)));
    this.playNote(PENTATONIC[idx], 'triangle', 0.38, 0.048, 0);
  }

  playCubeNote(index = 0) {
    const freq = PENTATONIC[index % PENTATONIC.length];
    this.playNote(freq, 'sine', 0.55, 0.065, 0);
  }

  playSparkle(variant = 0) {
    const bases = [
      [783.99, 1046.5, 1318.51],
      [659.25, 880.0, 1174.66],
      [880.0, 1174.66, 1567.98],
    ];
    const seq = bases[variant % bases.length];
    seq.forEach((f, idx) => {
      this.playNote(f, 'sine', 0.52, 0.052, idx * 0.06);
    });
  }

  playChord(freqs = [523.25, 659.25, 783.99]) {
    freqs.forEach((f, idx) => {
      this.playNote(f, 'sine', 0.65, 0.04, idx * 0.03);
    });
  }
}
