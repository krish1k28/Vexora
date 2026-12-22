import { CursorTrailId, HomepageSkinId } from './types';

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  hue: number;
}

interface BgMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  alpha: number;
  hue: number;
}

interface TrailNode {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  hue: number;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'dot' | 'star' | 'petal';
  rot: number;
  vrot: number;
}

interface TapRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

/**
 * High-FPS Canvas2D Animated Homepage Skin Backdrop + Desktop Mouse Trail & Mobile Tap/Swipe FX.
 * Automatically pauses when the user launches a 3D game or tabs away (zero gameplay overhead).
 */
export class VexoraHubEffects {
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private fxCanvas: HTMLCanvasElement;
  private fxCtx: CanvasRenderingContext2D;

  private skin: HomepageSkinId = 'default';
  private trail: CursorTrailId = 'neon_spark';
  private active = true;
  private rafId = 0;
  private lastTs = performance.now();
  private elapsed = 0;
  private w = 1280;
  private h = 720;

  private stars: Star[] = [];
  private motes: BgMote[] = [];
  private matrixCols: number[] = [];
  private trailNodes: TrailNode[] = [];
  private fxParticles: FxParticle[] = [];
  private ripples: TapRipple[] = [];

  private lastPointerX = -999;
  private lastPointerY = -999;
  private hueClock = 0;

  constructor(_rootEl: HTMLElement) {
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.id = 'vexora-bg-canvas';
    this.bgCanvas.setAttribute('aria-hidden', 'true');
    this.bgCanvas.style.pointerEvents = 'none';
    this.bgCanvas.style.userSelect = 'none';
    this.bgCanvas.style.touchAction = 'none';
    document.body.appendChild(this.bgCanvas);
    this.bgCtx = this.bgCanvas.getContext('2d')!;

    this.fxCanvas = document.createElement('canvas');
    this.fxCanvas.id = 'vexora-fx-canvas';
    this.fxCanvas.setAttribute('aria-hidden', 'true');
    this.fxCanvas.style.pointerEvents = 'none';
    this.fxCanvas.style.userSelect = 'none';
    this.fxCanvas.style.touchAction = 'none';
    document.body.appendChild(this.fxCanvas);
    this.fxCtx = this.fxCanvas.getContext('2d')!;

    this.resize();
    this.seedBackdropEntities();
    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this.onPointerDown, { passive: true });

    this.rafId = requestAnimationFrame(this.loop);
  }

  public setSkin(skin: HomepageSkinId, rootEl: HTMLElement): void {
    this.skin = skin;
    rootEl.dataset.homeSkin = skin;
    this.seedBackdropEntities();
  }

  public setTrail(trail: CursorTrailId): void {
    this.trail = trail;
    if (trail === 'none') {
      this.trailNodes.length = 0;
      this.fxParticles.length = 0;
      this.ripples.length = 0;
      this.fxCtx.clearRect(0, 0, this.w, this.h);
    }
  }

  public setActive(isHubVisible: boolean): void {
    this.active = isHubVisible;
    this.bgCanvas.style.display = isHubVisible ? 'block' : 'none';
    this.fxCanvas.style.display = isHubVisible ? 'block' : 'none';
    if (!isHubVisible) {
      this.trailNodes.length = 0;
      this.fxParticles.length = 0;
      this.ripples.length = 0;
      this.fxCtx.clearRect(0, 0, this.w, this.h);
      this.bgCtx.clearRect(0, 0, this.w, this.h);
    } else {
      this.lastTs = performance.now();
    }
  }

  private onResize = (): void => {
    this.resize();
    this.seedBackdropEntities();
  };

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = Math.max(320, window.innerWidth);
    this.h = Math.max(320, window.innerHeight);

    this.bgCanvas.width = Math.floor(this.w * dpr);
    this.bgCanvas.height = Math.floor(this.h * dpr);
    this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.fxCanvas.width = Math.floor(this.w * dpr);
    this.fxCanvas.height = Math.floor(this.h * dpr);
    this.fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private seedBackdropEntities(): void {
    this.stars = [];
    const starCount = this.skin === 'aurora' || this.skin === 'abyssal_void' ? 120 : 65;
    for (let i = 0; i < starCount; i++) {
      this.stars.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        r: 0.7 + Math.random() * 1.9,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.8,
        hue: 175 + Math.random() * 90,
      });
    }

    this.motes = [];
    const moteCount =
      this.skin === 'sakura_drift'
        ? 44
        : this.skin === 'crystal_frost'
          ? 56
          : this.skin === 'solar_flare' || this.skin === 'royal_gold'
            ? 48
            : 32;
    for (let i = 0; i < moteCount; i++) {
      this.motes.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        vx: (Math.random() - 0.5) * 28,
        vy: this.skin === 'solar_flare' ? -(22 + Math.random() * 44) : 18 + Math.random() * 34,
        size: 3 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.4,
        alpha: 0.35 + Math.random() * 0.55,
        hue: Math.random() * 360,
      });
    }

    const colW = 24;
    const cols = Math.ceil(this.w / colW);
    this.matrixCols = Array.from({ length: cols }, () => Math.random() * this.h);
  }

  private trailPalette(): { line: string; spark: string; ring: string; shape: FxParticle['shape'] } {
    switch (this.trail) {
      case 'aurora_ribbon':
        return {
          line: `hsl(${155 + Math.sin(this.hueClock * 2.4) * 55}, 95%, 64%)`,
          spark: '#34d399',
          ring: '#38bdf8',
          shape: 'star',
        };
      case 'solar_ember':
        return {
          line: `hsl(${24 + Math.sin(this.hueClock * 4) * 18}, 100%, 60%)`,
          spark: '#fb923c',
          ring: '#facc15',
          shape: 'dot',
        };
      case 'sakura_petals':
        return {
          line: '#f472b6',
          spark: '#fbcfe8',
          ring: '#f9a8d4',
          shape: 'petal',
        };
      case 'plasma_bolt':
        return {
          line: '#e879f9',
          spark: '#38bdf8',
          ring: '#c084fc',
          shape: 'star',
        };
      case 'rainbow_prism': {
        const h = (this.hueClock * 110) % 360;
        return {
          line: `hsl(${h}, 95%, 64%)`,
          spark: `hsl(${(h + 60) % 360}, 100%, 72%)`,
          ring: `hsl(${(h + 140) % 360}, 95%, 65%)`,
          shape: 'star',
        };
      }
      case 'void_singularity':
        return {
          line: '#a855f7',
          spark: '#e879f9',
          ring: '#7c3aed',
          shape: 'star',
        };
      default:
        return {
          line: '#38bdf8',
          spark: '#7dd3fc',
          ring: '#38bdf8',
          shape: 'dot',
        };
    }
  }

  private spawnBurst(x: number, y: number, count: number, isTap: boolean): void {
    if (this.trail === 'none') return;
    const pal = this.trailPalette();
    if (isTap && this.ripples.length < 18) {
      this.ripples.push({
        x,
        y,
        radius: 6,
        maxRadius: this.trail === 'void_singularity' ? 72 : 54,
        life: 0.48,
        maxLife: 0.48,
        color: pal.ring,
      });
    }
    for (let i = 0; i < count; i++) {
      if (this.fxParticles.length >= 90) this.fxParticles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = (isTap ? 45 : 18) + Math.random() * (isTap ? 120 : 48);
      const life = (isTap ? 0.45 : 0.34) + Math.random() * 0.28;
      this.fxParticles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + (pal.shape === 'petal' ? 24 : 0),
        size: (isTap ? 3.5 : 2.2) + Math.random() * 3.2,
        life,
        maxLife: life,
        color: i % 2 === 0 ? pal.spark : pal.line,
        shape: pal.shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
      });
    }
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.active || this.trail === 'none') return;
    const x = e.clientX;
    const y = e.clientY;
    const dist = Math.hypot(x - this.lastPointerX, y - this.lastPointerY);
    if (dist < 4) return;
    this.lastPointerX = x;
    this.lastPointerY = y;

    if (this.trailNodes.length >= 28) this.trailNodes.shift();
    this.trailNodes.push({
      x,
      y,
      life: 0.34,
      maxLife: 0.34,
      hue: (this.hueClock * 110) % 360,
    });

    if (dist > 14 || e.pointerType === 'touch') {
      this.spawnBurst(x, y, e.pointerType === 'touch' ? 3 : 2, false);
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.active || this.trail === 'none') return;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.trailNodes.push({
      x: e.clientX,
      y: e.clientY,
      life: 0.38,
      maxLife: 0.38,
      hue: (this.hueClock * 110) % 360,
    });
    // Crisp tap/click ripple + burst (especially vivid on mobile touch!)
    this.spawnBurst(e.clientX, e.clientY, e.pointerType === 'touch' ? 14 : 9, true);
  };

  private drawBackdrop(dt: number): void {
    const g = this.bgCtx;
    const w = this.w;
    const h = this.h;
    const t = this.elapsed;

    g.clearRect(0, 0, w, h);

    if (this.skin === 'aurora') {
      // Deep arctic night sky
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#020916');
      sky.addColorStop(0.55, '#05152b');
      sky.addColorStop(1, '#040a18');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Twinkling starfield
      for (const s of this.stars) {
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        g.fillStyle = `hsla(${s.hue}, 85%, 90%, ${tw.toFixed(2)})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }

      // Flowing multi-band Aurora Borealis curtains
      g.save();
      g.globalCompositeOperation = 'screen';
      const bands = [
        { yBase: h * 0.26, amp: 52, freq: 0.0032, spd: 0.55, c1: 'rgba(16, 255, 178, 0.32)', c2: 'rgba(56, 189, 248, 0.14)' },
        { yBase: h * 0.38, amp: 66, freq: 0.0024, spd: -0.42, c1: 'rgba(56, 189, 248, 0.26)', c2: 'rgba(168, 85, 247, 0.18)' },
        { yBase: h * 0.20, amp: 40, freq: 0.0042, spd: 0.72, c1: 'rgba(52, 211, 153, 0.28)', c2: 'rgba(232, 121, 249, 0.14)' },
      ];
      for (const b of bands) {
        const grad = g.createLinearGradient(0, b.yBase - 140, 0, b.yBase + 170);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.35, b.c1);
        grad.addColorStop(0.7, b.c2);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(0, b.yBase + 180);
        for (let x = 0; x <= w; x += 28) {
          const y =
            b.yBase +
            Math.sin(x * b.freq + t * b.spd) * b.amp +
            Math.cos(x * b.freq * 1.8 - t * b.spd * 0.7) * (b.amp * 0.42);
          g.lineTo(x, y);
        }
        g.lineTo(w, b.yBase + 180);
        g.closePath();
        g.fill();
      }
      g.restore();
    } else if (this.skin === 'cyber_grid') {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#09031c');
      sky.addColorStop(0.52, '#1a093b');
      sky.addColorStop(1, '#070414');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      // Synthwave sun glow on horizon
      const hy = h * 0.48;
      const sunGrad = g.createRadialGradient(w * 0.5, hy, 10, w * 0.5, hy, Math.min(w, h) * 0.36);
      sunGrad.addColorStop(0, 'rgba(236, 72, 153, 0.42)');
      sunGrad.addColorStop(0.55, 'rgba(168, 85, 247, 0.16)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sunGrad;
      g.fillRect(0, 0, w, h);

      // Scrolling perspective neon laser grid
      g.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      g.lineWidth = 1.2;
      const offset = (t * 48) % 44;
      for (let i = 0; i < 16; i++) {
        const frac = ((i * 44 + offset) / (16 * 44));
        const y = hy + frac * frac * (h - hy);
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      g.strokeStyle = 'rgba(236, 72, 153, 0.22)';
      for (let i = -8; i <= 8; i++) {
        g.beginPath();
        g.moveTo(w * 0.5 + i * 36, hy);
        g.lineTo(w * 0.5 + i * 210, h);
        g.stroke();
      }
    } else if (this.skin === 'sakura_drift') {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1a0b24');
      sky.addColorStop(0.55, '#2b1034');
      sky.addColorStop(1, '#12081c');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      for (const m of this.motes) {
        m.x += (m.vx + Math.sin(t + m.rot) * 18) * dt;
        m.y += m.vy * dt;
        m.rot += m.vrot * dt;
        if (m.y > h + 20) { m.y = -15; m.x = Math.random() * w; }
        if (m.x > w + 20) m.x = -15;
        if (m.x < -20) m.x = w + 15;
        g.save();
        g.translate(m.x, m.y);
        g.rotate(m.rot);
        g.fillStyle = `rgba(249, 168, 212, ${m.alpha.toFixed(2)})`;
        g.beginPath();
        g.ellipse(0, 0, m.size, m.size * 0.55, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    } else if (this.skin === 'solar_flare') {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1c0806');
      sky.addColorStop(0.5, '#2c100a');
      sky.addColorStop(1, '#0f0504');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      const pulse = 0.85 + 0.15 * Math.sin(t * 1.8);
      const flare = g.createRadialGradient(w * 0.78, h * 0.16, 12, w * 0.78, h * 0.16, Math.max(w, h) * 0.55 * pulse);
      flare.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
      flare.addColorStop(0.45, 'rgba(249, 115, 22, 0.18)');
      flare.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = flare;
      g.fillRect(0, 0, w, h);

      for (const m of this.motes) {
        m.y += m.vy * dt;
        m.x += Math.sin(t * 2 + m.rot) * 20 * dt;
        if (m.y < -15) { m.y = h + 15; m.x = Math.random() * w; }
        g.fillStyle = `rgba(251, 146, 60, ${m.alpha.toFixed(2)})`;
        g.beginPath();
        g.arc(m.x, m.y, m.size * 0.45, 0, Math.PI * 2);
        g.fill();
      }
    } else if (this.skin === 'matrix_pulse') {
      g.fillStyle = '#030d09';
      g.fillRect(0, 0, w, h);
      g.font = 'bold 13px "SpaceMono", monospace';
      const colW = 24;
      for (let i = 0; i < this.matrixCols.length; i++) {
        this.matrixCols[i] += (70 + (i % 5) * 24) * dt;
        if (this.matrixCols[i] > h + 80) this.matrixCols[i] = -Math.random() * 140;
        const y = this.matrixCols[i];
        const x = i * colW;
        for (let k = 0; k < 6; k++) {
          const ch = (i + k + Math.floor(t * 6)) % 2 === 0 ? '1' : '0';
          g.fillStyle = k === 0 ? 'rgba(134, 239, 172, 0.65)' : `rgba(16, 185, 129, ${(0.35 - k * 0.05).toFixed(2)})`;
          g.fillText(ch, x, y - k * 18);
        }
      }
    } else if (this.skin === 'crystal_frost') {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#041426');
      sky.addColorStop(0.55, '#0b2540');
      sky.addColorStop(1, '#040e1c');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      for (const m of this.motes) {
        m.y += m.vy * 0.85 * dt;
        m.x += Math.sin(t * 1.4 + m.rot) * 16 * dt;
        if (m.y > h + 15) { m.y = -15; m.x = Math.random() * w; }
        g.fillStyle = `rgba(186, 230, 253, ${m.alpha.toFixed(2)})`;
        g.beginPath();
        g.arc(m.x, m.y, m.size * 0.42, 0, Math.PI * 2);
        g.fill();
      }
    } else if (this.skin === 'abyssal_void') {
      const sky = g.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.42, Math.max(w, h) * 0.72);
      sky.addColorStop(0, '#1e0b3a');
      sky.addColorStop(0.55, '#0b041c');
      sky.addColorStop(1, '#020108');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      for (const s of this.stars) {
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        g.fillStyle = `rgba(216, 180, 254, ${tw.toFixed(2)})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }
      g.save();
      g.translate(w * 0.5, h * 0.42);
      for (let r = 0; r < 4; r++) {
        g.rotate(t * (0.12 + r * 0.05) * (r % 2 === 0 ? 1 : -1));
        g.strokeStyle = `rgba(168, 85, 247, ${(0.22 - r * 0.03).toFixed(2)})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(0, 0, 140 + r * 95, 58 + r * 36, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    } else if (this.skin === 'royal_gold') {
      const sky = g.createLinearGradient(0, 0, w, h);
      sky.addColorStop(0, '#181104');
      sky.addColorStop(0.5, '#261a06');
      sky.addColorStop(1, '#0e0a03');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);

      const waveGrad = g.createLinearGradient(0, 0, w, 0);
      waveGrad.addColorStop(0, 'rgba(250, 204, 21, 0.05)');
      waveGrad.addColorStop(0.5 + 0.3 * Math.sin(t * 0.7), 'rgba(250, 204, 21, 0.24)');
      waveGrad.addColorStop(1, 'rgba(245, 158, 11, 0.05)');
      g.fillStyle = waveGrad;
      g.fillRect(0, 0, w, h);

      for (const m of this.motes) {
        m.y -= Math.abs(m.vy) * 0.6 * dt;
        if (m.y < -10) { m.y = h + 10; m.x = Math.random() * w; }
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.5 + m.rot));
        g.fillStyle = `rgba(253, 224, 71, ${(m.alpha * tw).toFixed(2)})`;
        g.beginPath();
        g.arc(m.x, m.y, m.size * 0.42, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      // Default subtle animated deep-space starfield
      for (const s of this.stars) {
        const tw = 0.2 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        g.fillStyle = `rgba(186, 230, 253, ${(tw * 0.55).toFixed(2)})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r * 0.9, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  private drawFxOverlay(dt: number): void {
    const g = this.fxCtx;
    g.clearRect(0, 0, this.w, this.h);
    if (this.trail === 'none') return;

    const pal = this.trailPalette();

    // Update & draw smooth glowing cursor/swipe ribbon
    for (let i = this.trailNodes.length - 1; i >= 0; i--) {
      this.trailNodes[i].life -= dt;
      if (this.trailNodes[i].life <= 0) this.trailNodes.splice(i, 1);
    }
    if (this.trailNodes.length >= 2) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (let i = 1; i < this.trailNodes.length; i++) {
        const a = this.trailNodes[i - 1];
        const b = this.trailNodes[i];
        const ratio = Math.max(0, b.life / b.maxLife);
        g.strokeStyle =
          this.trail === 'rainbow_prism'
            ? `hsla(${b.hue}, 95%, 64%, ${(ratio * 0.78).toFixed(2)})`
            : pal.line;
        g.globalAlpha = ratio * 0.72;
        g.lineWidth = Math.max(1.2, ratio * 6.5);
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
      g.restore();
    }

    // Update & draw expanding tap/click ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const rad = r.radius + (r.maxRadius - r.radius) * (1 - (1 - p) * (1 - p));
      g.save();
      g.globalAlpha = (1 - p) * 0.75;
      g.strokeStyle = r.color;
      g.lineWidth = 2.4 * (1 - p * 0.6);
      g.beginPath();
      g.arc(r.x, r.y, rad, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    // Update & draw particles (sparks, stars, petals)
    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const p = this.fxParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.fxParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.rot += p.vrot * dt;
      const alpha = Math.max(0, p.life / p.maxLife);
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = p.color;
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      if (p.shape === 'petal') {
        g.beginPath();
        g.ellipse(0, 0, p.size * 1.35, p.size * 0.72, 0, 0, Math.PI * 2);
        g.fill();
      } else if (p.shape === 'star') {
        g.beginPath();
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 2;
          g.lineTo(Math.cos(ang) * p.size * 1.4, Math.sin(ang) * p.size * 1.4);
          g.lineTo(Math.cos(ang + Math.PI / 4) * p.size * 0.45, Math.sin(ang + Math.PI / 4) * p.size * 0.45);
        }
        g.closePath();
        g.fill();
      } else {
        g.beginPath();
        g.arc(0, 0, p.size * 0.8, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    if (!this.active || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.elapsed += dt;
    this.hueClock += dt;

    this.drawBackdrop(dt);
    this.drawFxOverlay(dt);
  };

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerdown', this.onPointerDown);
    this.bgCanvas.remove();
    this.fxCanvas.remove();
  }
}
