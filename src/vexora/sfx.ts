import { BgmMoodPreset } from './types';

class VexoraSfxEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public bgmEnabled = false;
  public bgmMood: BgmMoodPreset = 'off';
  public hapticsEnabled = true;
  public masterVolume = 1.0;

  private bgmOsc: OscillatorNode | null = null;
  private bgmSubOsc: OscillatorNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private sfxGain: GainNode | null = null;
  private activeOscs = new Set<OscillatorNode>();
  private lastToneAt = new Map<string, number>();

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.ctx && this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => {});
        } else if (!document.hidden && this.ctx && this.ctx.state === 'suspended' && this.bgmEnabled) {
          void this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = 1.0;
          this.sfxGain.connect(this.ctx.destination);
        } catch {
          this.ctx = null;
          this.sfxGain = null;
        }
      }
    }
    if (this.ctx && !this.sfxGain) {
      try {
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 1.0;
        this.sfxGain.connect(this.ctx.destination);
      } catch {
        this.sfxGain = null;
      }
    }
    if (this.ctx && this.sfxGain) {
      try {
        this.sfxGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.sfxGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
      } catch {
        // ignore
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  /** Immediately silence and stop all active mini-game BGM loops and scheduled/ringing SFX nodes. */
  public stopAll(): void {
    this.bgmEnabled = false;
    this.bgmMood = 'off';
    this.stopBgmNodes();

    for (const osc of this.activeOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore already-stopped nodes
      }
    }
    this.activeOscs.clear();

    if (this.ctx && this.sfxGain) {
      try {
        const now = this.ctx.currentTime;
        this.sfxGain.gain.cancelScheduledValues(now);
        this.sfxGain.gain.setValueAtTime(0, now);
      } catch {
        // ignore
      }
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public vibrate(ms = 14): void {
    if (!this.hapticsEnabled) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // Unsupported on iOS/desktop
    }
  }

  public setBgm(active: boolean, mood?: BgmMoodPreset): void {
    const nextMood: BgmMoodPreset = !active ? 'off' : (mood ?? (this.bgmMood === 'off' ? 'synth' : this.bgmMood));
    this.bgmMood = nextMood;
    this.bgmEnabled = nextMood !== 'off';
    this.stopBgmNodes();

    if (!this.bgmEnabled || !this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    try {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      const moodCfg: Record<Exclude<BgmMoodPreset, 'off'>, { type: OscillatorType; notes: number[]; tempoMs: number; cutoff: number; vol: number }> = {
        synth: { type: 'sawtooth', notes: [55, 65.4, 73.4, 82.4, 73.4, 65.4], tempoMs: 420, cutoff: 260, vol: 0.022 },
        lofi: { type: 'triangle', notes: [110, 130.8, 146.8, 164.8], tempoMs: 680, cutoff: 320, vol: 0.02 },
        boss: { type: 'sawtooth', notes: [61.7, 65.4, 73.4, 61.7, 82.4, 73.4], tempoMs: 240, cutoff: 420, vol: 0.025 },
        ambient: { type: 'sine', notes: [82.4, 98.0, 110.0, 98.0], tempoMs: 1100, cutoff: 240, vol: 0.018 },
      };
      const cfg = moodCfg[nextMood as Exclude<BgmMoodPreset, 'off'>];

      osc.type = cfg.type;
      sub.type = 'sine';
      osc.frequency.setValueAtTime(cfg.notes[0], ctx.currentTime);
      sub.frequency.setValueAtTime(cfg.notes[0] * 0.5, ctx.currentTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cfg.cutoff, ctx.currentTime);
      gain.gain.setValueAtTime(cfg.vol * this.masterVolume, ctx.currentTime);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      sub.start();

      this.bgmOsc = osc;
      this.bgmSubOsc = sub;
      this.bgmGain = gain;

      let step = 0;
      this.bgmTimer = window.setInterval(() => {
        if (!this.ctx || !this.bgmOsc || !this.bgmSubOsc || document.hidden) return;
        step = (step + 1) % cfg.notes.length;
        const f = cfg.notes[step];
        const t = this.ctx.currentTime;
        this.bgmOsc.frequency.setTargetAtTime(f, t, 0.04);
        this.bgmSubOsc.frequency.setTargetAtTime(f * 0.5, t, 0.04);
      }, cfg.tempoMs);
    } catch {
      // ignore
    }
  }

  private stopBgmNodes(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    for (const node of [this.bgmOsc, this.bgmSubOsc]) {
      if (node) {
        try {
          node.stop();
          node.disconnect();
        } catch {
          // ignore
        }
      }
    }
    this.bgmOsc = null;
    this.bgmSubOsc = null;
    if (this.bgmGain) {
      try {
        this.bgmGain.disconnect();
      } catch {
        // ignore
      }
      this.bgmGain = null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    slideTo?: number,
    delay = 0,
    throttleKey?: string
  ): void {
    if (!this.enabled || this.masterVolume <= 0.01) return;
    if (throttleKey) {
      const nowMs = performance.now();
      const prev = this.lastToneAt.get(throttleKey) ?? 0;
      if (nowMs - prev < 35) return;
      this.lastToneAt.set(throttleKey, nowMs);
    }
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const v = Math.max(0.0002, volume * this.masterVolume);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(v, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      this.activeOscs.add(osc);
      osc.onended = () => {
        this.activeOscs.delete(osc);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public click(): void {
    this.tone(620, 0.05, 'triangle', 0.06, 840, 0, 'click');
  }

  public launch(): void {
    this.tone(330, 0.12, 'triangle', 0.08, 660, 0);
    this.tone(660, 0.16, 'sine', 0.08, 990, 0.08);
  }

  public coin(): void {
    this.tone(880, 0.08, 'square', 0.05, 1180, 0, 'coin');
    this.tone(1320, 0.14, 'square', 0.05, 1560, 0.06);
  }

  public jump(): void {
    this.tone(240, 0.14, 'sine', 0.07, 560, 0, 'jump');
  }

  public laser(): void {
    this.tone(920, 0.09, 'sawtooth', 0.05, 220, 0, 'laser');
  }

  public hit(): void {
    this.vibrate(18);
    this.tone(180, 0.14, 'sawtooth', 0.08, 65, 0, 'hit');
  }

  public explosion(): void {
    this.vibrate(28);
    this.tone(140, 0.24, 'sawtooth', 0.09, 38, 0, 'exp');
    this.tone(95, 0.26, 'square', 0.06, 30, 0.03);
  }

  public move(): void {
    this.tone(420, 0.045, 'triangle', 0.05, 480, 0, 'move');
  }

  public win(): void {
    this.vibrate(20);
    this.tone(523, 0.12, 'triangle', 0.08, 523, 0);
    this.tone(659, 0.12, 'triangle', 0.08, 659, 0.1);
    this.tone(784, 0.14, 'triangle', 0.09, 784, 0.2);
    this.tone(1046, 0.28, 'sine', 0.1, 1046, 0.32);
  }

  public lose(): void {
    this.tone(320, 0.14, 'sawtooth', 0.06, 260, 0);
    this.tone(240, 0.18, 'sawtooth', 0.06, 170, 0.13);
    this.tone(160, 0.26, 'triangle', 0.07, 90, 0.28);
  }

  public spinTick(): void {
    this.tone(760, 0.03, 'square', 0.04, 520, 0, 'spin');
  }

  public buildPlace(): void {
    this.tone(440, 0.07, 'triangle', 0.07, 660, 0);
    this.tone(660, 0.08, 'sine', 0.06, 880, 0.05);
  }

  public buildDelete(): void {
    this.tone(360, 0.08, 'sawtooth', 0.05, 160);
  }

  public combo(mult: number): void {
    const base = Math.min(1200, 440 + mult * 95);
    this.tone(base, 0.09, 'triangle', 0.06, base * 1.25, 0, 'combo');
  }

  public slowMo(): void {
    this.tone(520, 0.28, 'sine', 0.07, 130);
  }

  public special(): void {
    this.vibrate(22);
    this.tone(280, 0.14, 'sawtooth', 0.07, 940, 0);
    this.tone(940, 0.2, 'triangle', 0.07, 420, 0.1);
  }

  public mission(): void {
    this.tone(587, 0.1, 'triangle', 0.07, 587, 0);
    this.tone(880, 0.16, 'sine', 0.08, 1174, 0.09);
  }

  public powerup(): void {
    this.tone(480, 0.1, 'sine', 0.06, 960, 0, 'pow');
    this.tone(720, 0.12, 'triangle', 0.06, 1280, 0.06);
  }

  public overdrive(): void {
    this.vibrate(30);
    this.tone(220, 0.14, 'sawtooth', 0.07, 880, 0);
    this.tone(440, 0.18, 'triangle', 0.08, 1320, 0.08);
    this.tone(880, 0.22, 'sine', 0.07, 1760, 0.16);
  }

  public crit(): void {
    this.tone(1046, 0.07, 'triangle', 0.06, 1568, 0, 'crit');
  }

  public shield(): void {
    this.tone(360, 0.15, 'sine', 0.06, 720, 0, 'shield');
  }

  public photoSnap(): void {
    this.tone(1200, 0.04, 'square', 0.05, 420);
  }

  public fever(): void {
    this.tone(587, 0.1, 'triangle', 0.07, 880, 0);
    this.tone(880, 0.14, 'sine', 0.07, 1318, 0.08);
  }
}

export const vexoraSfx = new VexoraSfxEngine();
