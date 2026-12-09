// audio.js — gamelan-inspired WebAudio synth for WAYANG PINBALL.
// One job: all sound, synthesized live. No audio files, no network.
// Pelog-ish pentatonic scale on metallophone-like voices (sine + harmonic
// decay), a low gong, and a wooden kendang-ish thump (filtered noise burst).

const SCALE = [0, 2, 4, 7, 9]; // pelog-flavoured pentatonic steps
const BASE = 220; // A3

function midiToFreq(semi) {
  return BASE * Math.pow(2, semi / 12);
}

export class GamelanAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._note = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.35;
  }

  _tone(freq, dur, vol, type = 'sine', when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    // Metallic shimmer: a faint octave partial.
    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2.76;
    g2.gain.setValueAtTime(0, t0);
    g2.gain.linearRampToValueAtTime(vol * 0.18, t0 + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.6);
    osc2.connect(g2);
    g2.connect(this.master);
    osc2.start(t0);
    osc2.stop(t0 + dur * 0.6 + 0.05);
  }

  _thump(vol = 0.5, freq = 140) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.12);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.2);
  }

  _gong() {
    // Low gong: stacked low sines with a long decay.
    this._tone(55, 3.2, 0.5, 'sine');
    this._tone(82.5, 2.4, 0.3, 'sine');
    this._tone(110, 1.8, 0.18, 'triangle');
  }

  _scaleNote(step, octave = 0) {
    const idx = ((step % SCALE.length) + SCALE.length) % SCALE.length;
    const oct = octave + Math.floor(step / SCALE.length);
    return midiToFreq(SCALE[idx] + oct * 12);
  }

  flipper() { this._thump(0.35, 180); }
  bumper() {
    this._note += 1;
    this._tone(this._scaleNote(this._note, 1), 0.5, 0.4);
    this._thump(0.3, 200);
  }
  sling() { this._tone(this._scaleNote(2, 0), 0.18, 0.25); }
  lane() { this._tone(this._scaleNote(this._note + 2, 1), 0.7, 0.35); }
  ramp() {
    const n = this._note;
    this._tone(this._scaleNote(n, 1), 0.4, 0.35);
    this._tone(this._scaleNote(n + 2, 1), 0.5, 0.35, 'sine', 0.07);
    this._tone(this._scaleNote(n + 4, 1), 0.6, 0.3, 'sine', 0.14);
  }
  orbit() { this._tone(this._scaleNote(this._note + 4, 2), 0.9, 0.3); }
  target() { this._tone(this._scaleNote(1, 1), 0.3, 0.35); this._thump(0.3, 160); }
  lock() { this._tone(this._scaleNote(0, 1), 0.8, 0.4); this._tone(this._scaleNote(4, 1), 0.8, 0.35, 'sine', 0.1); }
  jackpot() {
    [0, 2, 4, 7, 9, 12].forEach((s, i) => this._tone(this._scaleNote(s, 1), 0.7, 0.35, 'sine', i * 0.06));
    this._gong();
  }
  quest() {
    [0, 4, 7, 12].forEach((s, i) => this._tone(this._scaleNote(s, 1), 0.9, 0.35, 'sine', i * 0.09));
  }
  wizard() { this._gong(); this.quest(); }
  multiball() { this._gong(); [0, 2, 4].forEach((s, i) => this._tone(this._scaleNote(s, 2), 0.6, 0.3, 'sine', i * 0.08)); }
  skillShot() { this._tone(this._scaleNote(9, 2), 1.2, 0.4); this._tone(this._scaleNote(12, 2), 1.2, 0.35, 'sine', 0.1); }
  drain() {
    this._tone(this._scaleNote(4, 0), 0.5, 0.3);
    this._tone(this._scaleNote(0, 0), 0.9, 0.3, 'sine', 0.12);
  }
  launch() { this._thump(0.4, 120); }
  gameOver() {
    [7, 4, 2, 0].forEach((s, i) => this._tone(this._scaleNote(s, 0), 1.0, 0.3, 'sine', i * 0.16));
    this._gong();
  }
}
