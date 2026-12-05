import { AlertStage, WorldId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxVol = 0.7;
  private musicVol = 0.45;

  private musicTimer: number | null = null;
  private currentWorld: WorldId | 'menu' = 'menu';
  private alertStage: AlertStage = 'NORMAL';
  private urgent = false;
  private step = 0;
  private lastFootstepMs = 0;

  private ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.musicGain.gain.value = this.musicVol;
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setVolumes(sfx: number, music: number) {
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.musicVol = Math.max(0, Math.min(1, music));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.03);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 0.05);
    }
  }

  public setMusicContext(world: WorldId | 'menu', alert: AlertStage = 'NORMAL', urgent = false) {
    const changed = this.currentWorld !== world;
    this.currentWorld = world;
    this.alertStage = alert;
    this.urgent = urgent;
    if (changed && this.musicTimer !== null) {
      this.stopMusic();
      this.startMusic(world);
    }
  }

  public startMusic(world: WorldId | 'menu') {
    this.currentWorld = world;
    if (typeof window === 'undefined') return;
    if (this.musicTimer !== null) return;

    const scales: Record<WorldId | 'menu', number[]> = {
      menu: [130.81, 155.56, 196.0, 233.08, 261.63, 196.0, 155.56, 174.61], // C minor moody
      world1: [146.83, 174.61, 220.0, 261.63, 293.66, 220.0, 196.0, 174.61], // D minor museum stealth
      world2: [110.0, 130.81, 164.81, 220.0, 261.63, 246.94, 196.0, 164.81], // A minor neon pulse
      world3: [98.0, 116.54, 146.83, 155.56, 196.0, 155.56, 130.81, 110.0], // G phrygian lab
      world4: [164.81, 196.0, 246.94, 293.66, 329.63, 293.66, 246.94, 220.0], // E minor express tempo
      world5: [123.47, 146.83, 185.0, 220.0, 246.94, 233.08, 185.0, 146.83], // B minor tower tension
    };

    const tickMusic = () => {
      if (this.musicVol <= 0.01) {
        this.musicTimer = window.setTimeout(tickMusic, 260);
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || !this.musicGain) {
        this.musicTimer = window.setTimeout(tickMusic, 260);
        return;
      }

      const notes = scales[this.currentWorld] || scales.world1;
      const note = notes[this.step % notes.length];
      const now = ctx.currentTime;

      // Bass / Arpeggio oscillator
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();

      osc.type =
        this.alertStage === 'LOCKDOWN'
          ? 'sawtooth'
          : this.currentWorld === 'world2'
          ? 'sawtooth'
          : this.currentWorld === 'world3'
          ? 'triangle'
          : 'sine';

      const freq = this.alertStage === 'LOCKDOWN' ? note * 1.5 : note;
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(
        this.alertStage === 'LOCKDOWN'
          ? 1800
          : this.alertStage === 'SUSPICIOUS' || this.urgent
          ? 1100
          : 550,
        now
      );

      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + 0.24);

      // Train rhythm click for World 4 or high-alert hi-hat
      if (this.currentWorld === 'world4' || this.alertStage !== 'NORMAL' || this.urgent) {
        const sub = ctx.createOscillator();
        const subEnv = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(this.step % 2 === 0 ? 75 : 110, now);
        subEnv.gain.setValueAtTime(0.04, now);
        subEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        sub.connect(subEnv);
        subEnv.connect(this.musicGain);
        sub.start(now);
        sub.stop(now + 0.08);
      }

      this.step++;
      const interval =
        this.alertStage === 'LOCKDOWN'
          ? 155
          : this.urgent || this.alertStage === 'SUSPICIOUS'
          ? 190
          : this.currentWorld === 'world4'
          ? 200
          : 260;

      this.musicTimer = window.setTimeout(tickMusic, interval);
    };

    this.musicTimer = window.setTimeout(tickMusic, 100);
  }

  public stopMusic() {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.2
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.sfxVol <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playFootstep() {
    const nowMs = performance.now();
    if (nowMs - this.lastFootstepMs < 230) return;
    this.lastFootstepMs = nowMs;
    this.playTone(110 + Math.random() * 25, 60, 0.045, 'triangle', 0.04);
  }

  public playUiClick() {
    this.playTone(620, 880, 0.05, 'sine', 0.08);
  }

  public playPlateToggle(active: boolean) {
    this.playTone(active ? 420 : 280, active ? 560 : 210, 0.09, 'triangle', 0.14);
  }

  public playDoorOpen() {
    this.playTone(180, 420, 0.22, 'sawtooth', 0.11);
  }

  public playTerminalComplete() {
    this.playTone(523.25, 659.25, 0.12, 'sine', 0.16);
    setTimeout(() => this.playTone(783.99, 1046.5, 0.18, 'sine', 0.16), 90);
  }

  public playPickup(isSpecial = false) {
    if (isSpecial) {
      this.playTone(587.33, 880, 0.14, 'triangle', 0.18);
      setTimeout(() => this.playTone(880, 1174.66, 0.22, 'sine', 0.18), 100);
    } else {
      this.playTone(660, 990, 0.12, 'sine', 0.14);
    }
  }

  public playAbility() {
    this.playTone(320, 960, 0.2, 'sawtooth', 0.14);
  }

  public playRewind() {
    this.playTone(880, 220, 0.35, 'sawtooth', 0.16);
    setTimeout(() => this.playTone(440, 880, 0.22, 'sine', 0.14), 160);
  }

  public playAlert(stage: AlertStage) {
    if (stage === 'SUSPICIOUS') {
      this.playTone(480, 620, 0.14, 'triangle', 0.15);
    } else if (stage === 'LOCKDOWN') {
      this.playTone(740, 520, 0.18, 'sawtooth', 0.22);
      setTimeout(() => this.playTone(740, 520, 0.18, 'sawtooth', 0.22), 180);
    }
  }

  public playParadox() {
    this.playTone(220, 55, 0.45, 'sawtooth', 0.28);
    setTimeout(() => this.playTone(165, 45, 0.4, 'square', 0.22), 60);
    setTimeout(() => this.playTone(940, 120, 0.35, 'sawtooth', 0.18), 120);
  }

  public playMissionComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n, 0.25, 'triangle', 0.16), idx * 95);
    });
  }

  public playMissionFail() {
    this.playTone(300, 140, 0.28, 'sawtooth', 0.18);
    setTimeout(() => this.playTone(220, 95, 0.38, 'sawtooth', 0.18), 180);
  }
}

export const soundEngine = new SoundEngine();
