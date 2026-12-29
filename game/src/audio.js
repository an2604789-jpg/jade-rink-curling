// SPDX-License-Identifier: MIT
// Pure procedural Web Audio soundscape: Granite "Roar" rumble, frost broom sweep,
// granite collision clack, kintsugi ice fracture crackle, and brass end bell.

import { clamp } from './constants.js';

export class CurlingAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.unlocked = false;
    this.roarGain = null;
    this.roarFilter = null;
    this.sweepGain = null;
    this.sweepFilter = null;
  }

  unlock() {
    if (!this.enabled || this.unlocked) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.unlocked = true;
      this._initLoops();
    } catch {
      this.unlocked = false;
    }
  }

  _createNoiseBuffer(seconds = 2) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.4 + white * 0.25;
    }
    return buf;
  }

  _initLoops() {
    const noiseBuf = this._createNoiseBuffer(2.5);

    // 1. "The Roar" — low-pitched granite rumble over pebbled ice
    const roarSrc = this.ctx.createBufferSource();
    roarSrc.buffer = noiseBuf;
    roarSrc.loop = true;
    this.roarFilter = this.ctx.createBiquadFilter();
    this.roarFilter.type = 'bandpass';
    this.roarFilter.frequency.value = 145;
    this.roarFilter.Q.value = 1.6;
    this.roarGain = this.ctx.createGain();
    this.roarGain.gain.value = 0.0001;
    roarSrc.connect(this.roarFilter).connect(this.roarGain).connect(this.ctx.destination);
    roarSrc.start();

    // 2. Bamboo broom frost sweep hiss
    const sweepSrc = this.ctx.createBufferSource();
    sweepSrc.buffer = noiseBuf;
    sweepSrc.loop = true;
    this.sweepFilter = this.ctx.createBiquadFilter();
    this.sweepFilter.type = 'highpass';
    this.sweepFilter.frequency.value = 1850;
    this.sweepGain = this.ctx.createGain();
    this.sweepGain.gain.value = 0.0001;
    sweepSrc.connect(this.sweepFilter).connect(this.sweepGain).connect(this.ctx.destination);
    sweepSrc.start();
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled && this.ctx && this.roarGain && this.sweepGain) {
      const now = this.ctx.currentTime;
      this.roarGain.gain.setTargetAtTime(0.0001, now, 0.05);
      this.sweepGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
  }

  updateMotion(maxSpeed, frostUnderStone, sweepIntensity, sweepPhase) {
    if (!this.enabled || !this.unlocked || !this.ctx || !this.roarGain) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;

    const roarVol = maxSpeed > 0.05 ? clamp((maxSpeed / 5.5) * (0.09 + frostUnderStone * 0.14), 0, 0.24) : 0.0001;
    const roarFreq = 95 + clamp(maxSpeed * 42, 0, 260) + frostUnderStone * 75;
    this.roarGain.gain.setTargetAtTime(roarVol, now, 0.04);
    this.roarFilter.frequency.setTargetAtTime(roarFreq, now, 0.05);

    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(sweepPhase * 11));
    const swVol = sweepIntensity > 0.05 && maxSpeed > 0.08 ? clamp(sweepIntensity * 0.13 * pulse, 0, 0.16) : 0.0001;
    this.sweepGain.gain.setTargetAtTime(swVol, now, 0.03);
    this.sweepFilter.frequency.setTargetAtTime(1600 + pulse * 900, now, 0.04);
  }

  playRelease() {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(84, now + 0.14);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playGraniteHit(impactSpeed, fractured = false) {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const amp = clamp(impactSpeed / 5.2, 0.16, 1.0);

    // Crisp resonant granite clack (dual inharmonic partials)
    const freqs = [920, 1680, 2740];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i] * (0.96 + amp * 0.08), now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.72, now + 0.085);
      g.gain.setValueAtTime((0.22 / (i + 1)) * amp, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.10);
    }

    // Kintsugi ice fracture crystalline crackle
    if (fractured) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(3400, now + 0.015);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.28);
      g.gain.setValueAtTime(0.08 * amp, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.30);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + 0.015);
      osc.stop(now + 0.32);
    }
  }

  playEndBell(scoredByPlayer) {
    if (!this.enabled || !this.unlocked || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = scoredByPlayer ? [523.25, 659.25, 783.99] : [440, 392];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}
