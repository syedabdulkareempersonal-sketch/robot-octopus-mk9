/**
 * Procedural WebAudio Mechanical Foley & Hydro-Acoustic Synthesizer
 * Generates real-time hydraulic servo whirs, titanium latch clicks,
 * optical stepping ticks, and hydrodynamic propulsion pulses with zero external audio files.
 */
export class MechanicalAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
  }

  toggle() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.playClick(920, 0.04);
    }
    return this.enabled;
  }

  playClick(freq = 840, dur = 0.035) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.35, now + dur);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  playModeTransition(mode) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (mode === 'MANTLE_OPEN') {
      // Hydraulic unlatch click + servo sweep
      this.playClick(620, 0.05);
      this._playServoSweep(180, 420, 0.45, 0.1);
    } else if (mode === 'OPTICS_OPEN') {
      // Precision optical barrel stepping ticks
      for (let i = 0; i < 4; i++) {
        setTimeout(() => this.playClick(1150 + i * 180, 0.025), i * 65);
      }
    } else if (mode === 'ARM_R2_APART') {
      // Staggered axial separation clicks
      for (let i = 0; i < 6; i++) {
        setTimeout(() => this.playClick(740 + i * 90, 0.03), i * 48);
      }
    } else if (mode === 'TEARDOWN') {
      // Deep pneumatic release + cascading part separation wave
      this._playServoSweep(320, 95, 0.55, 0.14);
      for (let i = 0; i < 8; i++) {
        setTimeout(() => this.playClick(520 + i * 110, 0.035), i * 55);
      }
    } else if (mode === 'JETTING' || mode === 'DEPARTING') {
      // Hydrodynamic low-end propulsion pulse
      this._playServoSweep(140, 58, 0.48, 0.16);
    } else {
      // HOLDING re-assembly lock
      this._playServoSweep(240, 360, 0.28, 0.09);
      setTimeout(() => this.playClick(880, 0.04), 180);
    }
  }

  _playServoSweep(fStart, fEnd, dur, vol = 0.1) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
}
