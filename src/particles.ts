import * as THREE from 'three';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  color: string;
}

export class ParticleSystem {
  private readonly maxParticles = 420;
  private activeBudget = 420;
  private qualityMode: 'high' | 'performance' | 'ultra_low' = 'high';
  private readonly particles: Particle[] = [];
  private readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly tmpVel = new THREE.Vector3();
  private cursor = 0;

  // Pooled road skid marks (zero runtime allocation!)
  private readonly maxSkids = 160;
  private skidBudget = 160;
  private readonly skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;
  private skidNeedsUpload = false;

  // 2D Victory Confetti & Nitrous Speed Lines Overlay
  private confettiCanvas: HTMLCanvasElement;
  private confettiCtx: CanvasRenderingContext2D | null;
  private confetti: ConfettiPiece[] = [];
  private confettiActive = false;
  private speedLinesIntensity = 0;
  private speedLinesOverdrive = false;
  private speedLinesTime = 0;
  private speedLinesHadDraw = false;

  constructor(scene: THREE.Scene, confettiCanvas: HTMLCanvasElement) {
    // Smooth low-poly octahedron sparks/flames/smoke
    const geo = new THREE.OctahedronGeometry(0.24, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const zeroColor = new THREE.Color(0xffffff);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        life: 0.4,
        size: 1,
        color: zeroColor.clone(),
        gravity: 16,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, zeroColor);
    }
    scene.add(this.mesh);

    // Pooled skid marks ribbon quads
    const skidGeo = new THREE.PlaneGeometry(0.38, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0f1c,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.skidMesh.frustumCulled = false;
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.skidMesh);

    this.confettiCanvas = confettiCanvas;
    this.confettiCtx = confettiCanvas.getContext('2d');
  }

  public setQuality(quality: 'high' | 'performance' | 'ultra_low'): void {
    this.qualityMode = quality;
    this.activeBudget = quality === 'ultra_low' ? 75 : quality === 'performance' ? 160 : this.maxParticles;
    this.skidBudget = quality === 'ultra_low' ? 40 : quality === 'performance' ? 96 : this.maxSkids;
    if (this.cursor >= this.activeBudget) this.cursor = 0;
    if (this.skidCursor >= this.skidBudget) this.skidCursor = 0;
  }

  public setSpeedLines(intensity: number, overdrive = false): void {
    this.speedLinesIntensity = Math.max(0, Math.min(1, intensity));
    this.speedLinesOverdrive = overdrive;
  }

  public emitSkidMark(pos: THREE.Vector3, quat: THREE.Quaternion, widthScale = 1.0): void {
    const idx = this.skidCursor;
    this.skidCursor = (this.skidCursor + 1) % this.skidBudget;
    this.dummy.position.copy(pos);
    this.dummy.quaternion.copy(quat);
    this.dummy.scale.set(widthScale, 1, 1);
    this.dummy.updateMatrix();
    this.skidMesh.setMatrixAt(idx, this.dummy.matrix);
    this.skidNeedsUpload = true;
  }

  public clearSkidMarks(): void {
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.maxSkids; i++) {
      this.skidMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidNeedsUpload = false;
    this.skidCursor = 0;
  }

  public emitTireSmoke(pos: THREE.Vector3, backDir: THREE.Vector3, tintHex = 0xe2e8f0): void {
    if (this.qualityMode === 'ultra_low' && Math.random() > 0.45) return;
    this.tmpVel.set(
      backDir.x * 4.5 + (Math.random() - 0.5) * 2.2,
      1.8 + Math.random() * 1.6,
      backDir.z * 4.5 + (Math.random() - 0.5) * 2.2
    );
    this.emit(pos, this.tmpVel, tintHex, 1.35 + Math.random() * 0.65, 0.34 + Math.random() * 0.18, -2.5);
  }

  public emit(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    size = 1.0,
    life = 0.45,
    gravity = 14
  ): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.activeBudget;
    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.age = 0;
    p.life = life;
    p.size = size;
    p.color.setHex(colorHex);
    p.gravity = gravity;
  }

  public burst(pos: THREE.Vector3, colorHex: number, count = 16, speed = 14, size = 1.15): void {
    const scale = this.qualityMode === 'ultra_low' ? 0.32 : this.qualityMode === 'performance' ? 0.55 : 1;
    const scaledCount = Math.max(3, Math.round(count * scale));
    for (let i = 0; i < scaledCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() * 0.75 + 0.25) * speed;
      const spd = (Math.random() * 0.7 + 0.4) * speed;
      this.tmpVel.set(Math.cos(a) * spd, elev, Math.sin(a) * spd);
      this.emit(
        pos,
        this.tmpVel,
        colorHex,
        size * (0.65 + Math.random() * 0.7),
        0.35 + Math.random() * 0.35,
        22
      );
    }
  }

  public launchVictoryConfetti(): void {
    this.confettiActive = true;
    this.confetti = [];
    const w = this.confettiCanvas.width || window.innerWidth;
    const h = this.confettiCanvas.height || window.innerHeight;
    const palette = ['#00f0ff', '#ff2a85', '#ffe600', '#39ff14', '#ff7b00', '#a855f7', '#ffffff'];
    const total = this.qualityMode === 'ultra_low' ? 55 : this.qualityMode === 'performance' ? 110 : 190;

    for (let i = 0; i < total; i++) {
      const isCannon = i < total * 0.55;
      const fromLeft = i % 2 === 0;
      const startX = isCannon
        ? fromLeft
          ? w * (0.04 + Math.random() * 0.25)
          : w * (0.71 + Math.random() * 0.25)
        : Math.random() * w;
      const startY = isCannon ? h * (0.12 + Math.random() * 0.55) : -Math.random() * h * 0.3;
      const vx = isCannon
        ? (fromLeft ? 1 : -1) * (120 + Math.random() * 280)
        : (Math.random() - 0.5) * 180;
      const vy = isCannon ? -(80 + Math.random() * 240) : 120 + Math.random() * 200;

      this.confetti.push({
        x: startX,
        y: startY,
        vx,
        vy,
        size: 8 + Math.random() * 9,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 11,
        color: palette[i % palette.length],
      });
    }
  }

  public clearVictoryConfetti(): void {
    this.confettiActive = false;
    this.confetti = [];
    if (this.confettiCtx) {
      this.confettiCtx.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
    }
  }

  public resizeConfetti(width: number, height: number): void {
    this.confettiCanvas.width = width;
    this.confettiCanvas.height = height;
  }

  public update(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.size * (1 - p.age / p.life);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.age * 7, p.age * 5, p.age * 9);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }

    if (anyDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) {
        this.mesh.instanceColor.needsUpdate = true;
      }
    }

    if (this.skidNeedsUpload) {
      this.skidMesh.instanceMatrix.needsUpdate = true;
      this.skidNeedsUpload = false;
    }

    // 2D Overlay: Confetti + High-Speed / Nitrous Radial Speed Lines
    if (!this.confettiCtx) return;
    const ctx = this.confettiCtx;
    const w = this.confettiCanvas.width;
    const h = this.confettiCanvas.height;

    const shouldDrawSpeed = !this.confettiActive && this.speedLinesIntensity > 0.04;
    if (this.confettiActive || shouldDrawSpeed || this.speedLinesHadDraw) {
      ctx.clearRect(0, 0, w, h);
      this.speedLinesHadDraw = false;
    }

    if (shouldDrawSpeed) {
      this.speedLinesHadDraw = true;
      this.speedLinesTime += dt * 15;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const outerR = Math.hypot(cx, cy);
      const lineCount =
        this.qualityMode === 'ultra_low' ? 12 : this.qualityMode === 'performance' ? 18 : 30;
      ctx.save();
      ctx.lineWidth = this.speedLinesOverdrive ? 2.8 : 2.1;
      for (let i = 0; i < lineCount; i++) {
        const ang = (i / lineCount) * Math.PI * 2 + Math.sin(this.speedLinesTime * 0.5 + i) * 0.04;
        const pulse = (Math.sin(this.speedLinesTime + i * 2.1) + 1) * 0.5;
        const innerR = outerR * (0.48 + pulse * 0.22);
        const alpha = this.speedLinesIntensity * (0.16 + pulse * 0.34);
        ctx.strokeStyle = this.speedLinesOverdrive
          ? i % 2 === 0
            ? `rgba(255, 230, 0, ${alpha})`
            : `rgba(255, 42, 133, ${alpha})`
          : i % 2 === 0
            ? `rgba(56, 189, 248, ${alpha})`
            : `rgba(192, 132, 252, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.confettiActive) {
      for (const c of this.confetti) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= 0.992;
        c.vy = Math.min(c.vy + 160 * dt, 340);
        c.angle += c.spin * dt;
        if (c.y > h + 24) {
          c.y = -20;
          c.x = Math.random() * w;
          c.vy = 130 + Math.random() * 190;
        }
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size * 0.5, -c.size * 0.35, c.size, c.size * 0.7);
        ctx.restore();
      }
    }
  }
}
