import { AudioVolumes, RadioStation } from './types';

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private hatBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private stopped = false;
  private paused = false;
  public muted = false;
  public radioStation: RadioStation = 'sunset_synthwave';
  public volumes: AudioVolumes = { master: 0.75, music: 0.7, sfx: 0.85 };

  // Procedural Coastal Radio sequencer state
  private radioStep = 0;
  private radioAccum = 0;
  private sirenCooldown = 0;
  private lastGear = 1;
  private boostEnergy = 0;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.silenceContinuous(true);
        } else if (!this.stopped && !this.paused && this.unlocked) {
          if (this.ctx && this.ctx.state === 'suspended') {
            void this.ctx.resume().catch(() => {});
          }
          this.applyVolumes();
        }
      });
    }
  }

  private silenceContinuous(suspendCtx: boolean): void {
    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const gainNode of [this.engineGain, this.driftGain, this.masterGain, this.radioGain]) {
        if (gainNode) {
          try {
            gainNode.gain.cancelScheduledValues(now);
            gainNode.gain.setValueAtTime(0, now);
          } catch {
            // Ignore scheduling errors
          }
        }
      }
      if (suspendCtx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    }
    if (this.bgmAudio && !this.bgmAudio.paused) {
      try {
        this.bgmAudio.pause();
      } catch {
        // Ignore pause errors
      }
    }
  }

  /** Immediately stop and suspend all racing audio when leaving the racing game back to the hub. */
  public stopAll(): void {
    this.stopped = true;
    this.paused = true;
    this.radioAccum = 0;
    this.boostEnergy = 0;
    this.lastGear = 1;
    this.silenceContinuous(true);
    if (this.bgmAudio) {
      try {
        this.bgmAudio.currentTime = 0;
      } catch {
        // Ignore reset errors
      }
    }
  }

  /** Pause or resume racing audio during mid-match pause without resetting BGM position. */
  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.silenceContinuous(true);
    } else if (!this.stopped && this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.applyVolumes();
    }
  }

  /** Re-enable racing audio when entering Blocky Drift Speedway again. */
  public resumeFromStop(): void {
    this.stopped = false;
    this.paused = false;
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.applyVolumes();
    }
  }

  public unlock(): void {
    this.stopped = false;
    if (this.unlocked) {
      if (!this.paused && this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.applyVolumes();
      return;
    }
    this.unlocked = true;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted || this.stopped || this.paused ? 0 : 0.62 * this.volumes.master * this.volumes.sfx;
        this.masterGain.connect(this.ctx.destination);

        this.radioFilter = this.ctx.createBiquadFilter();
        this.radioFilter.type = 'lowpass';
        this.radioFilter.frequency.value = 3400;
        this.radioFilter.Q.value = 1.1;

        this.radioGain = this.ctx.createGain();
        this.radioGain.gain.value =
          this.muted || this.stopped || this.paused || this.radioStation === 'off'
            ? 0
            : 0.55 * this.volumes.master * this.volumes.music;
        this.radioFilter.connect(this.radioGain);
        this.radioGain.connect(this.ctx.destination);

        this.setupContinuousLoops();
      }
    } catch {
      this.ctx = null;
    }

    try {
      this.bgmAudio = new Audio('assets/audio/bgm_speedway.mp3');
      this.bgmAudio.loop = true;
      this.syncBgmVolume();
      if (!this.muted && !this.stopped && !this.paused && this.radioStation === 'sunset_synthwave') {
        void this.bgmAudio.play().catch(() => {});
      }
    } catch {
      this.bgmAudio = null;
    }
  }

  public setVolumes(next: Partial<AudioVolumes>): void {
    if (typeof next.master === 'number') this.volumes.master = Math.max(0, Math.min(1, next.master));
    if (typeof next.music === 'number') this.volumes.music = Math.max(0, Math.min(1, next.music));
    if (typeof next.sfx === 'number') this.volumes.sfx = Math.max(0, Math.min(1, next.sfx));
    this.applyVolumes();
  }

  private applyVolumes(): void {
    const silent = this.muted || this.stopped || this.paused;
    if (this.ctx && this.masterGain) {
      const sfxTarget = silent ? 0 : 0.62 * this.volumes.master * this.volumes.sfx;
      this.masterGain.gain.setTargetAtTime(sfxTarget, this.ctx.currentTime, 0.04);
    }
    if (this.ctx && this.radioGain) {
      const musTarget =
        silent || this.radioStation === 'off' ? 0 : 0.55 * this.volumes.master * this.volumes.music;
      this.radioGain.gain.setTargetAtTime(musTarget, this.ctx.currentTime, 0.05);
    }
    this.syncBgmVolume();
  }

  private syncBgmVolume(): void {
    if (!this.bgmAudio) return;
    const targetVol =
      this.muted || this.stopped || this.paused || this.radioStation !== 'sunset_synthwave'
        ? 0
        : Math.min(1, 0.22 * this.volumes.master * this.volumes.music);
    this.bgmAudio.volume = targetVol;
    if (targetVol > 0 && this.unlocked && this.bgmAudio.paused) {
      void this.bgmAudio.play().catch(() => {});
    } else if (targetVol === 0 && !this.bgmAudio.paused) {
      this.bgmAudio.pause();
    }
  }

  public setRadioStation(station: RadioStation): void {
    this.radioStation = station;
    this.radioStep = 0;
    this.radioAccum = 0;
    this.applyVolumes();
  }

  public cycleRadioStation(): RadioStation {
    const order: RadioStation[] = [
      'sunset_synthwave',
      'neon_drift',
      'coastal_bassline',
      'midnight_rush',
      'off',
    ];
    const next = order[(order.indexOf(this.radioStation) + 1) % order.length];
    this.setRadioStation(next);
    this.playUiClick();
    return next;
  }

  /**
   * Lively, reactive multi-track synthwave/arcade sequencer.
   * `energy` (0..1) opens the master filter and adds upper harmonic sparkle during Nitrous/Overdrive/Boosts!
   */
  public updateRadio(dt: number, active: boolean, energy = 0): void {
    if (this.sirenCooldown > 0) this.sirenCooldown -= dt;
    this.boostEnergy += (Math.max(0, Math.min(1, energy)) - this.boostEnergy) * Math.min(1, dt * 6);

    if (this.radioFilter && this.ctx) {
      const targetCutoff = 2600 + this.boostEnergy * 6800;
      this.radioFilter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.08);
    }

    if (!active || this.muted || this.radioStation === 'off' || !this.ctx || !this.radioFilter) return;
    if (this.ctx.state !== 'running') return;

    const bpmMap: Record<Exclude<RadioStation, 'off'>, number> = {
      sunset_synthwave: 124,
      neon_drift: 138,
      coastal_bassline: 116,
      midnight_rush: 144,
    };
    const bpm = bpmMap[this.radioStation];
    const stepDur = 60 / bpm / 4; // 16th note
    this.radioAccum += dt;
    if (this.radioAccum < stepDur) return;
    this.radioAccum -= stepDur;

    const step = this.radioStep % 16;
    const bar = Math.floor(this.radioStep / 16) % 4;
    this.radioStep = (this.radioStep + 1) % 64;
    const now = this.ctx.currentTime;
    const boostSparkle = this.boostEnergy > 0.35;

    if (this.radioStation === 'sunset_synthwave') {
      // Upbeat Sunset Synthwave (A minor -> F -> C -> G) with driving 16th bass + soaring lead + hats
      const bassRoots = [55.0, 43.65, 65.41, 49.0];
      const leadMelodies = [
        [440, 0, 523.25, 0, 659.25, 587.33, 523.25, 0],
        [349.23, 0, 440, 0, 523.25, 0, 659.25, 587.33],
        [523.25, 0, 659.25, 0, 783.99, 659.25, 587.33, 0],
        [392.0, 0, 493.88, 0, 587.33, 659.25, 783.99, 0],
      ];
      const root = bassRoots[bar];
      // Driving 16th-note octave bass
      const bassFreq = step % 2 === 0 ? root : root * 2;
      this.playSynthNote(bassFreq, 'sawtooth', step % 2 === 0 ? 0.16 : 0.11, stepDur * 1.15, 720 + this.boostEnergy * 900, now);

      // Lead melody on 8th steps
      if (step % 2 === 0) {
        const note = leadMelodies[bar][step >> 1];
        if (note > 0) {
          this.playSynthNote(note, 'triangle', 0.11, stepDur * 2.1, 3200, now);
          if (boostSparkle) {
            this.playSynthNote(note * 2, 'sine', 0.05, stepDur * 1.4, 5200, now);
          }
        }
      }
      // Four-on-the-floor kick, punchy snare, crisp offbeat hi-hat
      if (step % 4 === 0) this.playDrumKick(now, 0.28);
      if (step === 4 || step === 12) this.playDrumSnare(now, 0.14);
      if (step % 2 === 1) this.playHiHat(now, step % 4 === 2 ? 0.08 : 0.05);
    } else if (this.radioStation === 'neon_drift') {
      // High-octane Euro-Arcade Drift (138 BPM, D minor -> Bb -> C -> A)
      const roots = [73.42, 58.27, 65.41, 55.0];
      const root = roots[bar];
      // Rapid octave-pumping eurobeat bass
      const oct = step % 2 === 0 ? 1 : 2;
      this.playSynthNote(root * oct, 'sawtooth', 0.15, stepDur * 0.95, 1100 + this.boostEnergy * 1100, now);

      // Fast 16th arcade arpeggio
      const arpScale = [4, 5, 6, 8, 6, 5, 6, 9, 8, 6, 5, 4, 6, 8, 10, 8];
      const arpFreq = root * arpScale[step];
      this.playSynthNote(arpFreq, 'square', 0.065, stepDur * 0.9, 2800, now);

      if (step % 4 === 0) this.playDrumKick(now, 0.3);
      if (step === 4 || step === 12) this.playDrumSnare(now, 0.16);
      if (step % 2 === 1) this.playHiHat(now, 0.075);
      if (boostSparkle && step === 0) {
        this.playSynthNote(root * 8, 'sawtooth', 0.08, stepDur * 3.5, 4200, now);
      }
    } else if (this.radioStation === 'coastal_bassline') {
      // Funky Coastal House / Tropical Bassline (116 BPM)
      const roots = [65.41, 73.42, 82.41, 55.0]; // C2, D2, E2, A1
      const root = roots[bar];
      // Funky syncopated house bass
      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 14) {
        const mult = step === 14 ? 1.5 : 1;
        this.playSynthNote(root * mult, 'triangle', 0.21, stepDur * 2.2, 620, now);
      }
      // Bright tropical chord stabs
      if (step === 0 || step === 6 || step === 11) {
        this.playSynthNote(root * 4, 'triangle', 0.075, stepDur * 2.0, 2400, now);
        this.playSynthNote(root * 5, 'sine', 0.065, stepDur * 2.0, 2600, now);
        this.playSynthNote(root * 6, 'triangle', 0.055, stepDur * 2.0, 2800, now);
      }
      if (step % 4 === 0) this.playDrumKick(now, 0.25);
      if (step === 4 || step === 12) this.playDrumSnare(now, 0.11);
      if (step % 2 === 1) this.playHiHat(now, 0.055);
    } else {
      // Midnight Rush (144 BPM intense breakbeat + darkwave bass)
      const roots = [41.2, 49.0, 43.65, 55.0]; // E1, G1, F1, A1
      const root = roots[bar];
      if (step === 0 || step === 6 || step === 8 || step === 12) {
        this.playSynthNote(root, 'sawtooth', 0.19, stepDur * 2.6, 850 + this.boostEnergy * 1200, now);
      }
      // Tense 16th cyber pulse
      const ratios = [4, 6, 8, 6, 4, 6, 9, 8];
      if (step % 2 === 0 || boostSparkle) {
        this.playSynthNote(root * ratios[step % ratios.length], 'sawtooth', 0.07, stepDur * 0.9, 2600, now);
      }
      // Breakbeat kick/snare pattern
      if (step === 0 || step === 10) this.playDrumKick(now, 0.3);
      if (step === 4 || step === 12 || step === 15) this.playDrumSnare(now, 0.16);
      if (step % 2 === 0) this.playHiHat(now, 0.065);
    }
  }

  private playSynthNote(
    freq: number,
    type: OscillatorType,
    vol: number,
    dur: number,
    cutoff: number,
    now: number
  ): void {
    if (!this.ctx || !this.radioFilter) return;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.radioFilter);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playDrumKick(now: number, vol: number): void {
    if (!this.ctx || !this.radioFilter) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.11);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.radioFilter);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private playDrumSnare(now: number, vol: number): void {
    if (!this.ctx || !this.radioFilter) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.075);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.radioFilter);
    osc.start(now);
    osc.stop(now + 0.12);
    if (this.hatBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.hatBuffer;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.55, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      noise.connect(ng);
      ng.connect(this.radioFilter);
      noise.start(now);
      noise.stop(now + 0.1);
    }
  }

  private playHiHat(now: number, vol: number): void {
    if (!this.ctx || !this.radioFilter || !this.hatBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.hatBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.radioFilter);
    src.start(now);
    src.stop(now + 0.055);
  }

  private setupContinuousLoops(): void {
    if (!this.ctx || !this.masterGain) return;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 520;
    this.engineGain.connect(this.engineFilter);
    this.engineFilter.connect(this.masterGain);

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 65;
    this.engineOsc.connect(this.engineGain);
    this.engineOsc.start();

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 130;
    this.engineOsc2.connect(this.engineGain);
    this.engineOsc2.start();

    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const hatLen = Math.floor(this.ctx.sampleRate * 0.12);
    this.hatBuffer = this.ctx.createBuffer(1, hatLen, this.ctx.sampleRate);
    const hd = this.hatBuffer.getChannelData(0);
    for (let i = 0; i < hatLen; i++) {
      hd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.025));
    }

    this.driftNoise = this.ctx.createBufferSource();
    this.driftNoise.buffer = noiseBuf;
    this.driftNoise.loop = true;

    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1400;
    this.driftFilter.Q.value = 2.5;

    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;

    this.driftNoise.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.masterGain);
    this.driftNoise.start();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.applyVolumes();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public updateEngine(speedRatio: number, drifting: boolean, driftTier: number, active: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineOsc2 || !this.driftGain || !this.driftFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.driftGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    const clamped = Math.max(0, Math.min(1.65, speedRatio));
    // Simulate 6 automatic gears with realistic RPM sawtooth climb & upshift chirp
    const gear = Math.max(1, Math.min(6, Math.floor(clamped * 4.2) + 1));
    if (gear > this.lastGear && clamped > 0.25) {
      this.playGearShift();
    }
    this.lastGear = gear;
    const gearFrac = (clamped * 4.2) - Math.floor(clamped * 4.2);
    const rpmNorm = gear === 6 ? Math.min(1.2, 0.55 + (clamped - 1.15) * 1.2) : 0.35 + gearFrac * 0.65;
    const baseFreq = 56 + rpmNorm * 118 + gear * 10;

    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.045);
    if (this.engineFilter) {
      this.engineFilter.frequency.setTargetAtTime(420 + rpmNorm * 650, now, 0.05);
    }
    this.engineGain.gain.setTargetAtTime(0.055 + clamped * 0.045, now, 0.06);

    const targetDriftGain = drifting ? 0.075 + driftTier * 0.025 : 0;
    this.driftGain.gain.setTargetAtTime(targetDriftGain, now, 0.04);
    this.driftFilter.frequency.setTargetAtTime(1200 + driftTier * 480, now, 0.05);
  }

  private playGearShift(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.06);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playNitrousStart(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.32);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playOverdriveIgnite(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const seq = [261.63, 392.0, 523.25, 783.99, 1046.5];
    seq.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.035;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.2);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playChallengeComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 880, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playPhotoShutter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.hatBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.hatBuffer;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      src.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.09);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.07);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playElimination(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.48);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  public playNearMiss(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.14);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playPropSmash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.12);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playSirenPulse(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.sirenCooldown > 0) return;
    this.sirenCooldown = 0.85;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.linearRampToValueAtTime(920, now + 0.24);
    osc.frequency.linearRampToValueAtTime(660, now + 0.48);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public playCountdown(isGo: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = isGo ? [523.25, 659.25, 783.99, 1046.5] : [440];
    const dur = isGo ? 0.48 : 0.2;
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isGo ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(isGo ? 0.16 : 0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  public playCoinPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [987.77, 1318.51];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playDriftTier(tier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = tier === 1 ? 587 : tier === 2 ? 784 : 1046;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.12);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBoost(power = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190 * power, now);
    osc.frequency.exponentialRampToValueAtTime(760 * Math.min(1.4, power), now + 0.28);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playStuntSpin(combo: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 520 + Math.min(combo, 5) * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.5, now + 0.16);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playStuntLand(clean: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (clean) {
      const notes = [587.33, 880, 1174.66];
      notes.forEach((f, i) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.04;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } else {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.26);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playGrappleFire(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.32);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playMorph(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [330, 493.88, 659.25, 987.77];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playTakedown(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.55);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playThunder(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.85);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 180;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public playItemPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playBrickLaunch(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playSlimeDrop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.18);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playEmpZap(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.55);

    lfo.type = 'square';
    lfo.frequency.value = 38;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(g);
    g.connect(this.masterGain);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.6);
    osc.stop(now + 0.6);
  }

  public playHyperStar(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const seq = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
    seq.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playUiClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playUnlock(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playSpinOut(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.65);

    lfo.frequency.value = 14;
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    osc.connect(g);
    g.connect(this.masterGain);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.72);
    osc.stop(now + 0.72);
  }

  public playShieldBlock(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.18);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playLap(isFinal: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const seq = isFinal ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25];
    seq.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Dual-tone sporty coastal coupe horn (F4 + A4 major third) with quick double-honk
    const bursts = [0, 0.16];
    for (const offset of bursts) {
      const dur = offset === 0 ? 0.11 : 0.24;
      for (const freq of [349.23, 440.0]) {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + offset);
        filt.type = 'lowpass';
        filt.frequency.value = 1850;
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.18, now + offset + 0.015);
        g.gain.setValueAtTime(0.16, now + offset + dur - 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.masterGain);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      }
    }
  }

  public playRevPreview(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.24);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.58);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(420, now);
    filt.frequency.exponentialRampToValueAtTime(2100, now + 0.24);
    filt.frequency.exponentialRampToValueAtTime(520, now + 0.58);
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playAchievement(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880.0, 1174.66, 1760.0];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const seq = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    const times = [0, 0.1, 0.2, 0.32, 0.46, 0.56, 0.72];
    seq.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + times[i];
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.47);
    });
  }
}
