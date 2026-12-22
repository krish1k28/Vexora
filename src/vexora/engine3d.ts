import * as THREE from 'three';
import { vexoraSfx } from './sfx';
import {
  attachCanvasSwipeBridge,
  bindTouchDetection,
  clearFallbackTouchGamepad,
  isTouchDevice,
  normalizeHostGamepadConfig,
  syncFallbackTouchGamepad,
} from './touchControls';
import { VexoraAiReactionEvent, generateVexoraAiReaction } from './vexoraAi';
import {
  BuildBlockItem,
  CameraAnglePreset,
  DifficultyLevel,
  GameMission,
  GameMutatorId,
  GameOverSummary,
  MatchTelemetry,
  PlayerSkinId,
  PowerUpId,
  QualityPreset,
  TimeOfDayPreset,
  TrailStylePreset,
  VisualFilterPreset,
  WeatherPreset,
} from './types';

export type EnvTheme =
  | 'neon'
  | 'sky'
  | 'space'
  | 'dungeon'
  | 'tabletop'
  | 'arena'
  | 'underwater'
  | 'medieval';

export interface UltraStageOptions {
  theme: EnvTheme;
  fov?: number;
  near?: number;
  far?: number;
  quality?: QualityPreset;
  shadowArea?: number;
  fogDensity?: number;
  bgColor?: number;
  savedLayout?: BuildBlockItem[];
  onSaveLayout?: (blocks: BuildBlockItem[]) => void;
  onCoinsEarned?: (coins: number, reason?: string) => void;
  onBuildModeChange?: (isBuilding: boolean) => void;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
  scale: number;
}

// ============================================================================
// ZERO-ALLOCATION INSTANCED PARTICLE POOL (1 Draw Call Total!)
// ============================================================================
const MAX_PARTICLES = 120;

export class ParticleBurst3D {
  private pool: PooledParticle[] = [];
  private instanced: THREE.InstancedMesh;
  private geo: THREE.BoxGeometry;
  private mat: THREE.MeshBasicMaterial;
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private cursor = 0;
  public budgetScale = 1.0;

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.instanced = new THREE.InstancedMesh(this.geo, this.mat, MAX_PARTICLES);
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instanced.frustumCulled = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 1,
        gravity: 12,
        spin: 0,
        scale: 1,
      });
      this.instanced.setMatrixAt(i, zeroMat);
      this.instanced.setColorAt(i, this.tmpColor.setHex(0x38bdf8));
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    scene.add(this.instanced);
  }

  public burst(
    pos: THREE.Vector3,
    color: number,
    count = 12,
    speed = 7,
    gravity = 14,
    scale = 1
  ): void {
    const actualCount = Math.max(3, Math.round(count * this.budgetScale));
    this.tmpColor.setHex(color);
    for (let i = 0; i < actualCount; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const p = this.pool[idx];
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.75;
      const sp = speed * (0.4 + Math.random() * 0.8);
      p.active = true;
      p.x = pos.x;
      p.y = pos.y;
      p.z = pos.z;
      p.vx = Math.cos(theta) * Math.sin(phi) * sp;
      p.vy = Math.cos(phi) * sp + 1.5;
      p.vz = Math.sin(theta) * Math.sin(phi) * sp;
      p.rx = Math.random() * 6;
      p.ry = Math.random() * 6;
      p.life = 0.38 + Math.random() * 0.34;
      p.maxLife = p.life;
      p.gravity = gravity;
      p.spin = (Math.random() - 0.5) * 11;
      p.scale = scale * (0.6 + Math.random() * 0.75);
      this.instanced.setColorAt(idx, this.tmpColor);
    }
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.spin * dt;
      p.ry += p.spin * 0.7 * dt;
      const s = Math.max(0.01, (p.life / p.maxLife) * p.scale);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx, p.ry, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyDirty) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }
  }

  public clear(): void {
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool[i].active = false;
      this.instanced.setMatrixAt(i, zeroMat);
    }
    this.instanced.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.clear();
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ── Procedural PBR Texture Cache (Shared across all 25 games) ────────────────
const textureCache = new Map<string, THREE.CanvasTexture>();
const labelTextureCache = new Map<string, THREE.CanvasTexture>();

export function getPbrTexture(
  kind: 'asphalt' | 'marble_light' | 'marble_dark' | 'wood_walnut' | 'stone_dungeon' | 'metal_grid' | 'carbon',
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const key = `${kind}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;

  if (kind === 'asphalt') {
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const v = 18 + Math.floor(Math.random() * 28);
      g.fillStyle = `rgb(${v},${v + 6},${v + 18})`;
      g.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
    g.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, size - 2, size - 2);
  } else if (kind === 'marble_light') {
    g.fillStyle = '#e8e4da';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 12; i++) {
      g.strokeStyle = `rgba(148, 138, 122, ${0.12 + Math.random() * 0.16})`;
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath();
      g.moveTo(Math.random() * size, 0);
      g.bezierCurveTo(Math.random() * size, size * 0.35, Math.random() * size, size * 0.7, Math.random() * size, size);
      g.stroke();
    }
  } else if (kind === 'marble_dark') {
    g.fillStyle = '#182032';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(148, 163, 184, ${0.1 + Math.random() * 0.18})`;
      g.lineWidth = 1 + Math.random() * 2.5;
      g.beginPath();
      g.moveTo(0, Math.random() * size);
      g.bezierCurveTo(size * 0.35, Math.random() * size, size * 0.7, Math.random() * size, size, Math.random() * size);
      g.stroke();
    }
  } else if (kind === 'wood_walnut') {
    g.fillStyle = '#3b2314';
    g.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 3) {
      const shade = Math.sin(y * 0.08) * 14 + (Math.random() - 0.5) * 10;
      g.fillStyle = `rgb(${58 + shade},${34 + shade * 0.6},${20 + shade * 0.4})`;
      g.fillRect(0, y, size, 3);
    }
  } else if (kind === 'stone_dungeon') {
    g.fillStyle = '#1f2937';
    g.fillRect(0, 0, size, size);
    const rows = 4;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const cw = size / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const shade = 34 + Math.floor(Math.random() * 24);
        g.fillStyle = `rgb(${shade},${shade + 5},${shade + 14})`;
        g.fillRect(col * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
        g.strokeStyle = '#0f172a';
        g.lineWidth = 4;
        g.strokeRect(col * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
  } else if (kind === 'metal_grid') {
    g.fillStyle = '#111827';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    g.lineWidth = 2;
    const step = 32;
    for (let i = 0; i <= size; i += step) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, size);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(size, i);
      g.stroke();
    }
    g.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let x = 4; x < size; x += step) {
      for (let y = 4; y < size; y += step) {
        g.fillRect(x, y, step - 8, step - 8);
      }
    }
  } else {
    g.fillStyle = '#111827';
    g.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 16) {
      for (let x = 0; x < size; x += 16) {
        g.fillStyle = (x + y) % 32 === 0 ? '#1e293b' : '#0f172a';
        g.fillRect(x, y, 8, 8);
        g.fillStyle = '#334155';
        g.fillRect(x + 8, y + 8, 8, 8);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 2;
  textureCache.set(key, tex);
  return tex;
}

export function makeLabelTexture(
  text: string,
  bgColor: string,
  textColor = '#ffffff',
  borderColor = 'rgba(255,255,255,0.28)'
): THREE.CanvasTexture {
  const key = `${text}|${bgColor}|${textColor}|${borderColor}`;
  const cached = labelTextureCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const g = c.getContext('2d')!;
  g.fillStyle = bgColor;
  g.fillRect(0, 0, 192, 192);

  const grad = g.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 192, 192);

  g.strokeStyle = borderColor;
  g.lineWidth = 8;
  g.strokeRect(6, 6, 180, 180);

  g.fillStyle = textColor;
  const fontSize = text.length >= 4 ? 58 : text.length === 3 ? 72 : 94;
  g.font = `bold ${fontSize}px "SpaceMono", "ChakraPetch", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = 8;
  g.fillText(text, 96, 100);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  if (labelTextureCache.size < 64) {
    labelTextureCache.set(key, tex);
  }
  return tex;
}

// ── Player PBR Skin Finish Helper (Fast MeshStandardMaterial for 60FPS) ──────
export function createPlayerPbrMaterial(
  skin: PlayerSkinId,
  defaultColor: number,
  defaultEmissive = 0x000000
): THREE.MeshStandardMaterial {
  if (skin === 'gold') {
    return new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: 0x78350f,
      emissiveIntensity: 0.35,
      metalness: 0.92,
      roughness: 0.16,
    });
  }
  if (skin === 'chrome') {
    return new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      metalness: 0.95,
      roughness: 0.1,
    });
  }
  if (skin === 'crimson') {
    return new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0x9f1239,
      emissiveIntensity: 0.4,
      metalness: 0.76,
      roughness: 0.2,
    });
  }
  if (skin === 'emerald') {
    return new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x065f46,
      emissiveIntensity: 0.42,
      metalness: 0.72,
      roughness: 0.18,
    });
  }
  if (skin === 'obsidian') {
    return new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.5,
      metalness: 0.88,
      roughness: 0.22,
    });
  }
  if (skin === 'plasma') {
    return new THREE.MeshStandardMaterial({
      color: 0xc026d3,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.55,
      metalness: 0.82,
      roughness: 0.14,
    });
  }
  if (skin === 'solar') {
    return new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xd97706,
      emissiveIntensity: 0.52,
      metalness: 0.86,
      roughness: 0.16,
    });
  }
  if (skin === 'celestial') {
    return new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.72,
      metalness: 0.96,
      roughness: 0.06,
    });
  }
  if (skin === 'antimatter') {
    return new THREE.MeshStandardMaterial({
      color: 0x090418,
      emissive: 0xa855f7,
      emissiveIntensity: 0.92,
      metalness: 0.94,
      roughness: 0.08,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: defaultColor,
    emissive: defaultEmissive,
    emissiveIntensity: defaultEmissive ? 0.55 : 0,
    metalness: 0.65,
    roughness: 0.24,
  });
}

// ── Procedural Studio PMREM Environment (Cached per theme) ───────────────────
const envCache = new Map<EnvTheme, THREE.Texture>();

function buildStudioEnvTexture(renderer: THREE.WebGLRenderer, theme: EnvTheme): THREE.Texture {
  const cached = envCache.get(theme);
  if (cached) return cached;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();

  const palette: Record<EnvTheme, { top: number; mid: number; bot: number; panelA: number; panelB: number }> = {
    neon: { top: 0x1e1b4b, mid: 0x0f172a, bot: 0x020617, panelA: 0x38bdf8, panelB: 0xf43f5e },
    sky: { top: 0x0284c7, mid: 0x7dd3fc, bot: 0x1e293b, panelA: 0xffffff, panelB: 0xfef08a },
    space: { top: 0x090d1f, mid: 0x1e1b4b, bot: 0x020617, panelA: 0x60a5fa, panelB: 0xe879f9 },
    dungeon: { top: 0x1c1917, mid: 0x292524, bot: 0x0c0a09, panelA: 0xf97316, panelB: 0xfacc15 },
    tabletop: { top: 0x334155, mid: 0x1e293b, bot: 0x0f172a, panelA: 0xfef3c7, panelB: 0xbae6fd },
    arena: { top: 0x1e293b, mid: 0x0f172a, bot: 0x090d1f, panelA: 0x38bdf8, panelB: 0xfacc15 },
    underwater: { top: 0x083344, mid: 0x0e7490, bot: 0x020617, panelA: 0x22d3ee, panelB: 0x2dd4bf },
    medieval: { top: 0x1e3a5f, mid: 0x475569, bot: 0x1c1917, panelA: 0xfde68a, panelB: 0xf97316 },
  };
  const pal = palette[theme];

  const domeGeo = new THREE.SphereGeometry(20, 12, 10);
  const domeMat = new THREE.MeshBasicMaterial({ color: pal.mid, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const panelGeo = new THREE.PlaneGeometry(12, 6);
  const matA = new THREE.MeshBasicMaterial({ color: pal.panelA, side: THREE.DoubleSide });
  const matB = new THREE.MeshBasicMaterial({ color: pal.panelB, side: THREE.DoubleSide });
  const matTop = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });

  const p1 = new THREE.Mesh(panelGeo, matA);
  p1.position.set(10, 8, 6);
  p1.lookAt(0, 0, 0);
  envScene.add(p1);

  const p2 = new THREE.Mesh(panelGeo, matB);
  p2.position.set(-10, 6, -6);
  p2.lookAt(0, 0, 0);
  envScene.add(p2);

  const p3 = new THREE.Mesh(panelGeo, matTop);
  p3.position.set(0, 14, 0);
  p3.rotation.x = Math.PI / 2;
  envScene.add(p3);

  const rt = pmrem.fromScene(envScene, 0.04);
  domeGeo.dispose();
  domeMat.dispose();
  panelGeo.dispose();
  matA.dispose();
  matB.dispose();
  matTop.dispose();
  pmrem.dispose();
  envCache.set(theme, rt.texture);
  return rt.texture;
}

let detachActiveSwipeBridge: (() => void) | null = null;

export function setMobileGamepad(
  controls: {
    dpad?: true | 'arrows' | 'wasd';
    a?: true | string | { label: string; key: string };
    b?: true | string | { label: string; key: string };
    x?: true | string | { label: string; key: string };
    y?: true | string | { label: string; key: string };
  } | null
): void {
  bindTouchDetection();
  if (detachActiveSwipeBridge) {
    detachActiveSwipeBridge();
    detachActiveSwipeBridge = null;
  }
  try {
    window.pillowfort?.gamepad?.setControls?.(normalizeHostGamepadConfig(controls));
  } catch {
    // Non-fatal outside mobile shell
  }
  syncFallbackTouchGamepad(controls);
  if (controls?.dpad && activeStageInstance) {
    detachActiveSwipeBridge = attachCanvasSwipeBridge(
      activeStageInstance.renderer.domElement,
      controls.dpad === 'wasd' ? 'wasd' : 'arrows'
    );
  }
}

export function difficultyScalar(diff: DifficultyLevel): {
  speed: number;
  aiSkill: number;
  spawnRate: number;
  label: string;
} {
  if (diff === 'rookie') return { speed: 0.90, aiSkill: 0.48, spawnRate: 0.90, label: 'Easy (Rookie)' };
  if (diff === 'apex') return { speed: 1.38, aiSkill: 0.93, spawnRate: 1.42, label: 'Hard (Apex)' };
  if (diff === 'legend') return { speed: 1.82, aiSkill: 1.0, spawnRate: 1.98, label: 'Extreme (Legend)' };
  return { speed: 1.14, aiSkill: 0.74, spawnRate: 1.16, label: 'Normal (Pro)' };
}

export interface BuildModeStub {
  active: boolean;
  blocks: BuildBlockItem[];
  toggle: () => boolean;
  setActive: (isActive: boolean) => boolean;
  update: (dt: number, isPlaying: boolean) => void;
  dispose: () => void;
}

export interface UltraThreeStage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  dirLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  particles: ParticleBurst3D;
  buildMode: BuildModeStub;
  overlay: HTMLDivElement;
  pauseOverlay: HTMLDivElement;
  hudTopEl: HTMLDivElement;
  applyQuality: (q: QualityPreset) => void;
  setWeather: (w: WeatherPreset) => void;
  setTimeOfDay: (tod: TimeOfDayPreset) => void;
  setCameraAngle: (angle: CameraAnglePreset) => void;
  setFov: (fov: number) => void;
  setVisualFilter: (filter: VisualFilterPreset) => void;
  setTrailStyle: (trail: TrailStylePreset) => void;
  setRimLightEnabled: (enabled: boolean) => void;
  setZenHud: (enabled: boolean) => void;
  setAmbientMotes: (enabled: boolean) => void;
  setParticleBudget: (scale: number) => void;
  setDrsEnabled: (enabled: boolean) => void;
  triggerSlowMo: () => void;
  triggerSpecial: (pos?: THREE.Vector3) => boolean;
  triggerOverdrive: () => boolean;
  toggleShield: () => boolean;
  toggleMagnet: () => boolean;
  toggleDoubleScore: () => boolean;
  activatePowerUp: (id: PowerUpId) => void;
  toggleMutator: (id: GameMutatorId) => boolean;
  getMutators: () => GameMutatorId[];
  togglePhotoMode: () => boolean;
  capturePhotoPng: () => void;
  triggerGameFeature: (featureId: string) => boolean;
  getActiveGameFeatures: () => string[];
  getTimeScale: () => number;
  setShakeEnabled: (enabled: boolean) => void;
  setShakeScale: (scale: number) => void;
  togglePerfOverlay: () => boolean;
  showFloatingPopup: (text: string, color?: string) => void;
  triggerAiReaction: (event: VexoraAiReactionEvent, detail?: string) => void;
  notifyScoreProgress: (score: number) => void;
  getMissions: () => GameMission[];
  getTelemetry: () => MatchTelemetry;
  getFeatureState: () => {
    weather: WeatherPreset;
    tod: TimeOfDayPreset;
    camera: CameraAnglePreset;
    fov: number;
    filter: VisualFilterPreset;
    trail: TrailStylePreset;
    shakeScale: number;
    rimLight: boolean;
    zenHud: boolean;
    ambientMotes: boolean;
    particleBudget: number;
    drsEnabled: boolean;
    photoMode: boolean;
    perfOverlay: boolean;
    quality: QualityPreset;
  };
  triggerShake: (amount: number) => void;
  applyShake: (basePos: THREE.Vector3, dt: number) => void;
  tickExtras: (dt: number, isPlaying: boolean) => void;
  showPause: (paused: boolean, onResume: () => void, onRestart: () => void, onShop?: () => void) => void;
  showGameOver: (
    title: string,
    summary: GameOverSummary,
    onRestart: () => void,
    onShop?: () => void,
    onHub?: () => void
  ) => void;
  hideOverlays: () => void;
  resize: () => void;
  dispose: () => void;
}

let sharedMiniRenderer: THREE.WebGLRenderer | null = null;

function getSharedMiniRenderer(): THREE.WebGLRenderer {
  if (!sharedMiniRenderer) {
    const isMobileLike = typeof window !== 'undefined' && (window.innerWidth <= 820 || (navigator.maxTouchPoints ?? 0) > 0);
    sharedMiniRenderer = new THREE.WebGLRenderer({
      antialias: !isMobileLike,
      powerPreference: 'high-performance',
      alpha: false,
    });
    sharedMiniRenderer.outputColorSpace = THREE.SRGBColorSpace;
    sharedMiniRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    sharedMiniRenderer.toneMappingExposure = 1.18;
    sharedMiniRenderer.shadowMap.enabled = false;
    sharedMiniRenderer.shadowMap.autoUpdate = false;
    sharedMiniRenderer.shadowMap.type = THREE.PCFShadowMap;
  }
  return sharedMiniRenderer;
}

// Keep a global active stage reference so the Portal Toolbar can control Build Mode, Weather, Slow-Mo, etc.
let activeStageInstance: UltraThreeStage | null = null;
export function getActiveUltraStage(): UltraThreeStage | null {
  return activeStageInstance;
}

interface NextStageContext {
  gameId?: string;
  savedLayout?: BuildBlockItem[];
  onSaveLayout?: (blocks: BuildBlockItem[]) => void;
  onCoinsEarned?: (coins: number, reason?: string) => void;
  onBuildModeChange?: (isBuilding: boolean) => void;
}
let pendingStageContext: NextStageContext | null = null;
export function setNextStageContext(ctx: NextStageContext | null): void {
  pendingStageContext = ctx;
}

export function createUltraThreeStage(
  container: HTMLElement,
  opts: UltraStageOptions & { gameId?: string }
): UltraThreeStage {
  const ctx = pendingStageContext;
  pendingStageContext = null;
  opts = {
    ...opts,
    gameId: opts.gameId ?? ctx?.gameId,
    savedLayout: opts.savedLayout ?? ctx?.savedLayout,
    onSaveLayout: opts.onSaveLayout ?? ctx?.onSaveLayout,
    onCoinsEarned: opts.onCoinsEarned ?? ctx?.onCoinsEarned,
    onBuildModeChange: opts.onBuildModeChange ?? ctx?.onBuildModeChange,
  };
  container.innerHTML = '';
  container.style.position = 'relative';

  const renderer = getSharedMiniRenderer();

  const w0 = Math.max(240, container.clientWidth || 840);
  const h0 = Math.max(200, container.clientHeight || 520);
  renderer.setSize(w0, h0);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.oncontextmenu = (e) => { e.preventDefault(); return false; };
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const defaultBg: Record<EnvTheme, number> = {
    neon: 0x060a18,
    sky: 0x0c3663,
    space: 0x040612,
    dungeon: 0x110e10,
    tabletop: 0x0b1120,
    arena: 0x0a101f,
    underwater: 0x041e2e,
    medieval: 0x1a2639,
  };
  const baseBgCol = opts.bgColor ?? defaultBg[opts.theme];
  scene.background = new THREE.Color(baseBgCol);
  const baseFogDensity = opts.fogDensity ?? 0.014;
  if (opts.fogDensity !== 0) {
    scene.fog = new THREE.FogExp2(baseBgCol, baseFogDensity);
  }

  let envTex: THREE.Texture | null = null;
  const getEnvTex = (): THREE.Texture => {
    if (!envTex) envTex = buildStudioEnvTexture(renderer, opts.theme);
    return envTex;
  };
  scene.environment = null;

  const camera = new THREE.PerspectiveCamera(
    opts.fov ?? 56,
    w0 / h0,
    opts.near ?? 0.1,
    opts.far ?? 220
  );

  // Physical 3-point + hemisphere light rig
  const hemiColors: Record<EnvTheme, [number, number, number]> = {
    neon: [0x60a5fa, 0x1e1b4b, 1.35],
    sky: [0xe0f2fe, 0x1e3a5f, 1.6],
    space: [0x93c5fd, 0x1e1b4b, 1.2],
    dungeon: [0xfdba74, 0x1c1917, 1.15],
    tabletop: [0xf8fafc, 0x1e293b, 1.55],
    arena: [0x7dd3fc, 0x1e293b, 1.35],
    underwater: [0x38bdf8, 0x042f2e, 1.45],
    medieval: [0xfef3c7, 0x334155, 1.5],
  };
  const [hSky, hGnd, hInt] = hemiColors[opts.theme];
  const hemiLight = new THREE.HemisphereLight(hSky, hGnd, hInt);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
  dirLight.position.set(12, 22, 14);
  dirLight.castShadow = false;
  const sArea = opts.shadowArea ?? 18;
  dirLight.shadow.camera.left = -sArea;
  dirLight.shadow.camera.right = sArea;
  dirLight.shadow.camera.top = sArea;
  dirLight.shadow.camera.bottom = -sArea;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 75;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(
    opts.theme === 'dungeon' || opts.theme === 'medieval' ? 0xf97316 : 0x38bdf8,
    0.9
  );
  rimLight.position.set(-14, 10, -14);
  scene.add(rimLight);

  const particles = new ParticleBurst3D(scene);

  // Weather particle system (single Points draw call, lightweight count)
  const weatherCount = 70;
  const weatherPos = new Float32Array(weatherCount * 3);
  for (let i = 0; i < weatherCount; i++) {
    weatherPos[i * 3] = (Math.random() - 0.5) * 32;
    weatherPos[i * 3 + 1] = Math.random() * 16;
    weatherPos[i * 3 + 2] = (Math.random() - 0.5) * 32;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPos, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.18,
    transparent: true,
    opacity: 0.75,
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  weatherPoints.visible = false;
  scene.add(weatherPoints);

  // Diegetic floating HUD bar inside stage — wrap innerHTML to eliminate 60fps DOM thrashing!
  const hudTopEl = document.createElement('div');
  hudTopEl.className = 'vx-3d-hud';
  const nativeHtmlDesc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  if (nativeHtmlDesc && nativeHtmlDesc.set && nativeHtmlDesc.get) {
    let lastHudHtml = '';
    let lastHudWriteTs = 0;
    Object.defineProperty(hudTopEl, 'innerHTML', {
      configurable: true,
      get() {
        return nativeHtmlDesc.get!.call(this);
      },
      set(val: string) {
        if (val === lastHudHtml) return;
        const now = performance.now();
        if (lastHudHtml !== '' && now - lastHudWriteTs < 95) return;
        lastHudHtml = val;
        lastHudWriteTs = now;
        nativeHtmlDesc.set!.call(this, val);
      },
    });
  }
  container.appendChild(hudTopEl);

  // Floating popup layer for combos, coins, missions
  const popupLayer = document.createElement('div');
  popupLayer.className = 'vx-popup-layer';
  container.appendChild(popupLayer);

  // Optional FPS/Performance pill
  const perfEl = document.createElement('div');
  perfEl.className = 'vx-perf-badge hidden';
  container.appendChild(perfEl);

  // Compact Corner Reactive AI Badge (never center-screen spam)
  const aiReactEl = document.createElement('div');
  aiReactEl.className = 'vx-ai-react-badge hidden';
  container.appendChild(aiReactEl);

  let aiReactHideTimer: number | null = null;
  let lastScoreReactTs = 0;
  let lastOutcomeReactTs = 0;

  const triggerAiReaction = (event: VexoraAiReactionEvent, detail?: string) => {
    const now = performance.now();
    const isScoreEvent = event === 'player_score' || event === 'ai_score';
    if (isScoreEvent && now - lastScoreReactTs < 6500) return;
    if (isScoreEvent) lastScoreReactTs = now;
    else lastOutcomeReactTs = now;

    const r = generateVexoraAiReaction(event, { detail });
    aiReactEl.style.borderColor = r.tone;
    aiReactEl.innerHTML = `
      <span class="vx-ai-react-icon">${r.icon}</span>
      <div>
        <span class="vx-ai-react-tag" style="color:${r.tone}">VEXORA AI</span>
        <span>${r.text}</span>
      </div>
    `;
    aiReactEl.classList.remove('hidden');
    if (aiReactHideTimer) window.clearTimeout(aiReactHideTimer);
    aiReactHideTimer = window.setTimeout(() => {
      aiReactEl.classList.add('hidden');
    }, isScoreEvent ? 3400 : 4600);
  };

  // Game Over / Victory Summary Overlay
  const overlay = document.createElement('div');
  overlay.className = 'vx-game-overlay hidden';
  container.appendChild(overlay);

  // Pause Overlay
  const pauseOverlay = document.createElement('div');
  pauseOverlay.className = 'vx-game-overlay hidden';
  container.appendChild(pauseOverlay);

  let lastPopupText = '';
  let lastPopupTs = 0;
  const popupHistory = new Map<string, number>();

  const showFloatingPopup = (text: string, color = '#facc15') => {
    const now = performance.now();
    // Deduplicate identical messages within 2.2s and rate-limit rapid bursts (650ms)
    const prevSame = popupHistory.get(text) ?? 0;
    if (now - prevSame < 2200) return;
    if (text === lastPopupText && now - lastPopupTs < 2200) return;
    if (now - lastPopupTs < 650) return;

    lastPopupText = text;
    lastPopupTs = now;
    popupHistory.set(text, now);
    if (popupHistory.size > 24) {
      const oldestKey = popupHistory.keys().next().value;
      if (oldestKey !== undefined) popupHistory.delete(oldestKey);
    }

    // Never pile up more than 2 compact corner popups
    while (popupLayer.children.length >= 2) {
      popupLayer.firstElementChild?.remove();
    }

    const el = document.createElement('div');
    el.className = 'vx-float-pop';
    el.style.color = color;
    el.textContent = text;
    popupLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 950);
  };

  // Build Mode is exclusive to the flagship racing Track Builder; non-racing stages use a zero-overhead stub
  const buildMode: BuildModeStub = {
    active: false,
    blocks: [],
    toggle: () => false,
    setActive: () => false,
    update: () => {},
    dispose: () => {},
  };

  // Ambient Starfield / Dust Motes (1 lightweight Points draw call, off by default in Turbo)
  const moteCount = 48;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 44;
    motePos[i * 3 + 1] = 1 + Math.random() * 18;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xe2e8f0,
    size: 0.14,
    transparent: true,
    opacity: 0.55,
  });
  const ambientMotesPoints = new THREE.Points(moteGeo, moteMat);
  ambientMotesPoints.visible = false;
  scene.add(ambientMotesPoints);

  // Live Combo / Overdrive mini-badge (throttled DOM updates, zero 60fps thrashing)
  const statusStripEl = document.createElement('div');
  statusStripEl.className = 'vx-combo-strip hidden';
  container.appendChild(statusStripEl);

  // Photo Mode banner
  const photoBannerEl = document.createElement('div');
  photoBannerEl.className = 'vx-photo-banner hidden';
  photoBannerEl.innerHTML = `
    <span>📸 3D PHOTO MODE</span>
    <button type="button" class="vx-btn vx-btn-primary" data-photo-snap style="padding:4px 10px;font-size:11.5px">⬇ Save PNG</button>
    <button type="button" class="vx-btn" data-photo-exit style="padding:4px 10px;font-size:11.5px">✕ Exit</button>
  `;
  container.appendChild(photoBannerEl);

  // ── 50-Feature Runtime State ─────────────────────────────────────────────
  let currentQuality: QualityPreset = opts.quality ?? 'auto';
  let currentWeather: WeatherPreset = 'clear';
  let currentTod: TimeOfDayPreset = 'day';
  let currentAngle: CameraAnglePreset = 'standard';
  let currentFov = opts.fov ?? 56;
  let currentFilter: VisualFilterPreset = 'none';
  let currentTrail: TrailStylePreset = 'none';
  let smoothModeActive = true;
  let shakeScale = 1.0;
  let rimLightOn = true;
  let zenHudOn = false;
  let ambientMotesOn = false;
  let particleBudgetUser = 1.0;
  let drsEnabled = true;
  let drsScale = 1.0;
  let drsSlowTicks = 0;
  let drsActive = false;
  let showPerf = false;
  let photoMode = false;

  // Gameplay & Combat 50-Feature State
  let slowMoTimer = 0;
  let specialCooldown = 0;
  let overdrivePct = 25;
  let overdriveTimer = 0;
  let combo = 0;
  let maxCombo = 0;
  let comboDecayTimer = 0;
  let crits = 0;
  let shieldActive = false;
  let magnetTimer = 0;
  let doubleScoreTimer = 0;
  let secondWindReady = true;
  let specialsUsed = 0;
  let coinsEarnedSession = 0;
  let timeAlive = 0;
  let lastScoreValue = 0;
  let lastScoreCheckpoint = 0;
  let trailSpawnAccum = 0;

  const activeMutators = new Set<GameMutatorId>();
  const activeGameFeatures = new Set<string>();

  // Telemetry & FPS tracking
  let fpsAccum = 0;
  let fpsFrames = 0;
  let latestFps = 60;
  let latestFrameMs = 16.6;
  let lastStripText = '';
  let lastStripUpdateTs = 0;

  // 5 Per-Game Live Match Missions
  const missions: GameMission[] = [
    { id: 'm1', label: 'Score 150+ points', target: 150, progress: 0, rewardCoins: 4, completed: false },
    { id: 'm2', label: 'Score 500+ points', target: 500, progress: 0, rewardCoins: 8, completed: false },
    { id: 'm3', label: 'Reach a 4x Combo Streak', target: 4, progress: 0, rewardCoins: 6, completed: false },
    { id: 'm4', label: 'Trigger Special or Overdrive', target: 1, progress: 0, rewardCoins: 5, completed: false },
    { id: 'm5', label: 'Trigger a Signature Game Feature', target: 1, progress: 0, rewardCoins: 5, completed: false },
  ];

  const grantCoins = (amount: number, reason: string) => {
    const turboMult = activeMutators.has('turbo_pace') ? 1.15 : 1.0;
    const hcMult = activeMutators.has('hardcore_ai') ? 1.15 : 1.0;
    const magMult = magnetTimer > 0 ? 1.2 : 1.0;
    const finalCoins = Math.max(1, Math.round(amount * turboMult * hcMult * magMult));
    coinsEarnedSession += finalCoins;
    opts.onCoinsEarned?.(finalCoins, reason);
  };

  const completeMissionCheck = () => {
    for (const m of missions) {
      if (!m.completed && m.progress >= m.target) {
        m.completed = true;
        vexoraSfx.mission();
        grantCoins(m.rewardCoins, `Mission: ${m.label}`);
        showFloatingPopup(`🎯 MISSION CLEAR! +${m.rewardCoins} 🪙`, '#4ade80');
      }
    }
  };

  const refreshComboStrip = (force = false) => {
    const now = performance.now();
    if (!force && now - lastStripUpdateTs < 180) return;
    lastStripUpdateTs = now;
    if (zenHudOn || photoMode) {
      statusStripEl.classList.add('hidden');
      return;
    }
    const tags: string[] = [];
    if (combo >= 2) tags.push(`🔥 ${combo}x COMBO`);
    if (overdriveTimer > 0) tags.push(`⚡ OVERDRIVE ${overdriveTimer.toFixed(1)}s`);
    else if (overdrivePct >= 100) tags.push(`⚡ OVERDRIVE READY [X]`);
    if (combo >= 5) tags.push(`🌈 FEVER`);
    if (shieldActive) tags.push(`🛡️ AEGIS`);
    if (magnetTimer > 0) tags.push(`🧲 MAGNET`);
    if (doubleScoreTimer > 0) tags.push(`2️⃣ 2X`);
    if (slowMoTimer > 0) tags.push(`⏱️ SLOW-MO`);

    const text = tags.join(' · ');
    if (text === lastStripText) return;
    lastStripText = text;
    if (!text) {
      statusStripEl.classList.add('hidden');
    } else {
      statusStripEl.textContent = text;
      statusStripEl.classList.remove('hidden');
      statusStripEl.classList.toggle('fever', combo >= 5 || overdriveTimer > 0);
    }
  };

  const notifyScoreProgress = (score: number) => {
    const delta = score - lastScoreValue;
    lastScoreValue = score;
    if (delta > 0) {
      combo = Math.min(10, combo + 1);
      if (combo > maxCombo) maxCombo = combo;
      comboDecayTimer = 4.2;
      overdrivePct = Math.min(100, overdrivePct + Math.min(18, Math.max(4, delta * 0.25)));

      // Lucky Golden Crit (audio + coin reward without popup spam)
      if (delta >= 10 && Math.random() < (doubleScoreTimer > 0 ? 0.3 : 0.15)) {
        crits += 1;
        vexoraSfx.crit();
        grantCoins(5, 'Golden Crit');
      }

      // Dynamic Streak Audio (visual combo is already shown in the corner status strip)
      if (combo === 3) {
        vexoraSfx.combo(3);
      } else if (combo === 5) {
        vexoraSfx.fever();
      } else if (combo === 8) {
        vexoraSfx.overdrive();
      } else if (combo === 10) {
        vexoraSfx.win();
        showFloatingPopup('👑 10x MAX STREAK', '#facc15');
      }
    }

    missions[0].progress = Math.max(missions[0].progress, score);
    missions[1].progress = Math.max(missions[1].progress, score);
    missions[2].progress = Math.max(missions[2].progress, maxCombo);

    if (score >= lastScoreCheckpoint + 100) {
      lastScoreCheckpoint = Math.floor(score / 100) * 100;
      grantCoins(8, 'Score Milestone');
    }
    completeMissionCheck();
    refreshComboStrip();
  };

  const getBaseDprCap = (q: QualityPreset, isMobileLike: boolean): number => {
    if (q === 'turbo') return isMobileLike ? 0.62 : 0.75;
    if (q === 'balanced') return isMobileLike ? 0.74 : 0.9;
    if (q === 'auto') return isMobileLike ? 0.78 : 1.05;
    if (q === 'high') return isMobileLike ? 0.92 : 1.2;
    return isMobileLike ? 1.05 : 1.4;
  };

  const applyQuality = (q: QualityPreset) => {
    currentQuality = q;
    const isMobileLike = window.innerWidth <= 820 || isTouchDevice();
    const disableShadows = isMobileLike || q === 'turbo' || q === 'balanced' || q === 'auto';
    smoothModeActive = isMobileLike || q === 'turbo' || q === 'balanced';

    const dprCap = getBaseDprCap(q, isMobileLike) * (drsEnabled ? drsScale : 1.0);
    renderer.setPixelRatio(Math.max(0.55, Math.min(window.devicePixelRatio || 1, dprCap)));

    // Only use PMREM IBL environment on desktop High / Ultra — huge GPU fragment speedup on mobile & Turbo/Balanced/Auto!
    scene.environment = !isMobileLike && (q === 'high' || q === 'ultra') ? getEnvTex() : null;

    if (disableShadows) {
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      dirLight.castShadow = false;
      const baseBudget = isMobileLike ? 0.3 : q === 'turbo' ? 0.35 : q === 'balanced' ? 0.5 : 0.7;
      particles.budgetScale = baseBudget * particleBudgetUser;
      weatherPoints.visible = !isMobileLike && q !== 'turbo' && !smoothModeActive && currentWeather !== 'clear' && currentWeather !== 'fog';
    } else {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.autoUpdate = true;
      dirLight.castShadow = true;
      particles.budgetScale = (q === 'ultra' ? 1.0 : 0.85) * particleBudgetUser;
      const mapSize = q === 'ultra' ? 1024 : 512;
      if (dirLight.shadow.mapSize.width !== mapSize) {
        dirLight.shadow.mapSize.set(mapSize, mapSize);
        if (dirLight.shadow.map) {
          dirLight.shadow.map.dispose();
          dirLight.shadow.map = null;
        }
      }
      weatherPoints.visible = currentWeather !== 'clear' && currentWeather !== 'fog';
    }
  };
  applyQuality(currentQuality);

  const setWeather = (w: WeatherPreset) => {
    currentWeather = w;
    if (w === 'clear') {
      weatherPoints.visible = false;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.density = baseFogDensity;
    } else if (w === 'fog') {
      weatherPoints.visible = false;
      scene.fog = new THREE.FogExp2(baseBgCol, Math.max(0.028, baseFogDensity * 2.1));
    } else if (w === 'rain') {
      weatherMat.color.setHex(0x7dd3fc);
      weatherPoints.visible = currentQuality !== 'turbo';
      if (scene.fog instanceof THREE.FogExp2) scene.fog.density = baseFogDensity * 1.35;
    } else if (w === 'storm') {
      weatherMat.color.setHex(0x38bdf8);
      weatherPoints.visible = currentQuality !== 'turbo';
      if (scene.fog instanceof THREE.FogExp2) scene.fog.density = baseFogDensity * 1.7;
    } else if (w === 'embers') {
      weatherMat.color.setHex(0xf97316);
      weatherPoints.visible = currentQuality !== 'turbo';
    } else if (w === 'snow') {
      weatherMat.color.setHex(0xf8fafc);
      weatherPoints.visible = currentQuality !== 'turbo';
      if (scene.fog instanceof THREE.FogExp2) scene.fog.density = baseFogDensity * 1.25;
    }
    showFloatingPopup(`🌦️ Weather: ${w.toUpperCase()}`, '#7dd3fc');
  };

  const setTimeOfDay = (tod: TimeOfDayPreset) => {
    currentTod = tod;
    if (tod === 'day') {
      dirLight.color.setHex(0xffffff);
      dirLight.intensity = 2.55;
      hemiLight.intensity = 1.55;
      scene.background = new THREE.Color(baseBgCol);
    } else if (tod === 'sunset') {
      dirLight.color.setHex(0xfb923c);
      dirLight.intensity = 2.75;
      hemiLight.intensity = 1.25;
      scene.background = new THREE.Color(0x2d142c);
    } else if (tod === 'midnight') {
      dirLight.color.setHex(0x93c5fd);
      dirLight.intensity = 1.85;
      hemiLight.intensity = 1.0;
      scene.background = new THREE.Color(0x030712);
    } else if (tod === 'synthwave') {
      dirLight.color.setHex(0xf472b6);
      dirLight.intensity = 2.4;
      hemiLight.intensity = 1.3;
      scene.background = new THREE.Color(0x160a2e);
    } else if (tod === 'emerald_cyber') {
      dirLight.color.setHex(0x34d399);
      dirLight.intensity = 2.35;
      hemiLight.intensity = 1.28;
      scene.background = new THREE.Color(0x031c1a);
    } else {
      dirLight.color.setHex(0xfde047);
      dirLight.intensity = 2.85;
      hemiLight.intensity = 1.48;
      scene.background = new THREE.Color(0x281c0f);
    }
    if (scene.fog instanceof THREE.FogExp2 && scene.background instanceof THREE.Color) {
      scene.fog.color.copy(scene.background);
    }
    showFloatingPopup(`🌅 Lighting: ${tod.replace('_', ' ').toUpperCase()}`, '#f472b6');
  };

  const setCameraAngle = (angle: CameraAnglePreset) => {
    currentAngle = angle;
    currentFov =
      angle === 'wide' ? 72 : angle === 'cinematic' ? 46 : angle === 'dynamic' ? 62 : angle === 'overhead' ? 54 : (opts.fov ?? 56);
    camera.fov = currentFov;
    camera.updateProjectionMatrix();
    showFloatingPopup(`🎥 Camera: ${angle.toUpperCase()}`, '#38bdf8');
  };

  const setFov = (fov: number) => {
    currentFov = Math.max(42, Math.min(88, Math.round(fov)));
    camera.fov = currentFov;
    camera.updateProjectionMatrix();
  };

  const applyCanvasTransformAndFilter = () => {
    const mirror = activeMutators.has('mirror_fx') ? 'scaleX(-1)' : '';
    renderer.domElement.style.transform = mirror;
    const filterMap: Record<VisualFilterPreset, string> = {
      none: '',
      vivid: 'contrast(1.16) saturate(1.38)',
      noir: 'grayscale(0.92) contrast(1.24)',
      crt: 'contrast(1.12) saturate(1.18) brightness(1.04)',
      sunset_warm: 'sepia(0.28) saturate(1.32) hue-rotate(-8deg)',
      high_contrast: 'contrast(1.34) brightness(1.06)',
    };
    renderer.domElement.style.filter = filterMap[currentFilter];
    container.classList.toggle('vx-crt-scanlines', currentFilter === 'crt');
  };

  const setVisualFilter = (filter: VisualFilterPreset) => {
    currentFilter = filter;
    applyCanvasTransformAndFilter();
    showFloatingPopup(`🎞️ Filter: ${filter.replace('_', ' ').toUpperCase()}`, '#c084fc');
  };

  const setTrailStyle = (trail: TrailStylePreset) => {
    currentTrail = trail;
    showFloatingPopup(`☄️ Trail Aura: ${trail.toUpperCase()}`, '#38bdf8');
  };

  const setRimLightEnabled = (enabled: boolean) => {
    rimLightOn = enabled;
    rimLight.visible = enabled;
  };

  const setZenHud = (enabled: boolean) => {
    zenHudOn = enabled;
    hudTopEl.classList.toggle('hidden', enabled || photoMode);
    refreshComboStrip(true);
  };

  const setAmbientMotes = (enabled: boolean) => {
    ambientMotesOn = enabled;
    ambientMotesPoints.visible = enabled && currentQuality !== 'turbo';
  };

  const setParticleBudget = (scale: number) => {
    particleBudgetUser = Math.max(0.2, Math.min(1.5, scale));
    applyQuality(currentQuality);
  };

  const setDrsEnabled = (enabled: boolean) => {
    drsEnabled = enabled;
    if (!enabled) {
      drsScale = 1.0;
      drsActive = false;
    }
    applyQuality(currentQuality);
  };

  const triggerSlowMo = () => {
    slowMoTimer = 3.5;
    vexoraSfx.slowMo();
    showFloatingPopup('⏱️ CHRONO SLOW-MO!', '#38bdf8');
    refreshComboStrip(true);
  };

  const triggerSpecial = (pos?: THREE.Vector3): boolean => {
    if (specialCooldown > 0) {
      showFloatingPopup(`⏳ Recharge: ${specialCooldown.toFixed(1)}s`, '#94a3b8');
      return false;
    }
    specialCooldown = 6.5;
    specialsUsed += 1;
    vexoraSfx.special();
    particles.burst(pos ?? new THREE.Vector3(0, 1.2, 0), 0x38bdf8, 24, 12, activeMutators.has('low_grav') ? 4 : 8, 1.3);
    triggerShake(0.42);
    missions[3].progress = 1;
    completeMissionCheck();
    grantCoins(10, 'Hyper-Pulse Bonus');
    showFloatingPopup('💥 HYPER-PULSE SHOCKWAVE! +10 🪙', '#38bdf8');
    return true;
  };

  const triggerOverdrive = (): boolean => {
    if (overdriveTimer > 0) return false;
    overdrivePct = 0;
    overdriveTimer = 6.5;
    specialsUsed += 1;
    vexoraSfx.overdrive();
    particles.burst(new THREE.Vector3(0, 1.4, 0), 0xfacc15, 28, 13, 5, 1.35);
    triggerShake(0.36);
    missions[3].progress = 1;
    completeMissionCheck();
    grantCoins(12, 'Overdrive Surge');
    showFloatingPopup('⚡ OVERDRIVE FURY ACTIVE! 2X', '#facc15');
    refreshComboStrip(true);
    return true;
  };

  const toggleShield = (): boolean => {
    shieldActive = !shieldActive;
    vexoraSfx.shield();
    if (shieldActive) {
      particles.burst(new THREE.Vector3(0, 1.2, 0), 0x38bdf8, 16, 8, 4, 1.1);
      showFloatingPopup('🛡️ AEGIS SHIELD ENGAGED', '#38bdf8');
    } else {
      showFloatingPopup('🛡️ Aegis Shield Disengaged', '#94a3b8');
    }
    refreshComboStrip(true);
    return shieldActive;
  };

  const toggleMagnet = (): boolean => {
    magnetTimer = magnetTimer > 0 ? 0 : 12.0;
    vexoraSfx.powerup();
    showFloatingPopup(magnetTimer > 0 ? '🧲 COIN MAGNET ACTIVE (12s)' : '🧲 Coin Magnet Off', '#facc15');
    refreshComboStrip(true);
    return magnetTimer > 0;
  };

  const toggleDoubleScore = (): boolean => {
    doubleScoreTimer = doubleScoreTimer > 0 ? 0 : 12.0;
    vexoraSfx.powerup();
    showFloatingPopup(doubleScoreTimer > 0 ? '2️⃣ 2X SCORE SURGE (12s)' : '2️⃣ 2x Surge Off', '#4ade80');
    refreshComboStrip(true);
    return doubleScoreTimer > 0;
  };

  const activatePowerUp = (id: PowerUpId) => {
    vexoraSfx.powerup();
    if (id === 'turbo_core') {
      overdriveTimer = Math.max(overdriveTimer, 5.5);
      particles.burst(new THREE.Vector3(0, 1.2, 0), 0x38bdf8, 22, 11, 5, 1.2);
      showFloatingPopup('🚀 TURBO CORE ACTIVATED!', '#38bdf8');
    } else if (id === 'magnet_surge') {
      magnetTimer = 12.0;
      grantCoins(15, 'Magnet Surge');
      particles.burst(new THREE.Vector3(0, 1.2, 0), 0xfacc15, 22, 10, 5, 1.15);
      showFloatingPopup('🧲 MAGNET SURGE! +15 🪙', '#facc15');
    } else if (id === 'time_freeze') {
      slowMoTimer = 4.2;
      vexoraSfx.slowMo();
      particles.burst(new THREE.Vector3(0, 1.2, 0), 0x22d3ee, 20, 8, 2, 1.1);
      showFloatingPopup('❄️ TIME FREEZE (4.2s)!', '#22d3ee');
    } else if (id === 'nova_bomb') {
      specialsUsed += 1;
      vexoraSfx.explosion();
      particles.burst(new THREE.Vector3(0, 1.5, 0), 0xf43f5e, 32, 15, 6, 1.45);
      triggerShake(0.5);
      grantCoins(12, 'Nova Blast');
      showFloatingPopup('💥 NOVA BLAST SHOCKWAVE!', '#f43f5e');
    } else if (id === 'gold_rush') {
      doubleScoreTimer = 12.0;
      grantCoins(18, 'Gold Rush');
      particles.burst(new THREE.Vector3(0, 1.4, 0), 0xf59e0b, 26, 12, 6, 1.25);
      showFloatingPopup('🪙 GOLD RUSH! 2X +18 🪙', '#facc15');
    }
    missions[3].progress = 1;
    completeMissionCheck();
    refreshComboStrip(true);
  };

  const toggleMutator = (id: GameMutatorId): boolean => {
    if (activeMutators.has(id)) {
      activeMutators.delete(id);
    } else {
      if (id === 'turbo_pace') activeMutators.delete('zen_pace');
      if (id === 'zen_pace') activeMutators.delete('turbo_pace');
      activeMutators.add(id);
    }
    applyCanvasTransformAndFilter();
    const on = activeMutators.has(id);
    vexoraSfx.click();
    showFloatingPopup(`🎛️ ${id.replace('_', ' ').toUpperCase()}: ${on ? 'ON' : 'OFF'}`, on ? '#38bdf8' : '#94a3b8');
    return on;
  };

  const capturePhotoPng = () => {
    try {
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `vexora-${opts.gameId ?? '3d'}-${Date.now()}.png`;
      a.click();
      vexoraSfx.photoSnap();
      showFloatingPopup('📸 3D Snapshot Saved!', '#4ade80');
    } catch {
      showFloatingPopup('📸 Snapshot Ready', '#38bdf8');
    }
  };

  const togglePhotoMode = (): boolean => {
    photoMode = !photoMode;
    hudTopEl.classList.toggle('hidden', photoMode || zenHudOn);
    photoBannerEl.classList.toggle('hidden', !photoMode);
    refreshComboStrip(true);
    if (photoMode) {
      vexoraSfx.photoSnap();
      showFloatingPopup('📸 PHOTO MODE — Click Save PNG!', '#38bdf8');
    }
    return photoMode;
  };

  photoBannerEl.querySelector('[data-photo-snap]')?.addEventListener('click', capturePhotoPng);
  photoBannerEl.querySelector('[data-photo-exit]')?.addEventListener('click', () => {
    if (photoMode) togglePhotoMode();
  });

  // Execute Game-Specific Signature Features with real 3D/gameplay effects
  const triggerGameFeature = (featureId: string): boolean => {
    missions[4].progress = 1;
    completeMissionCheck();

    const wasOn = activeGameFeatures.has(featureId);
    const toggle = () => {
      if (wasOn) activeGameFeatures.delete(featureId);
      else activeGameFeatures.add(featureId);
      return !wasOn;
    };

    // Map signature feature IDs cleanly to real 3D / gameplay actions
    if (featureId.includes('slow') || featureId.includes('chrono') || featureId.includes('frost') || featureId.includes('airbrake') || featureId.includes('deadeye') || featureId.includes('bullet') || featureId.includes('jam')) {
      triggerSlowMo();
      return true;
    }
    if (featureId.includes('shield') || featureId.includes('aegis') || featureId.includes('ward') || featureId.includes('reactive') || featureId.includes('pressure') || featureId.includes('cloud_net') || featureId.includes('barrel')) {
      return toggleShield();
    }
    if (featureId.includes('mag') || featureId.includes('salvage') || featureId.includes('coin') || featureId.includes('chest') || featureId.includes('orb_rain') || featureId.includes('ufo_bait') || featureId.includes('altitude')) {
      activatePowerUp('magnet_surge');
      return true;
    }
    if (featureId.includes('emp') || featureId.includes('nova') || featureId.includes('shock') || featureId.includes('boom') || featureId.includes('repulsor') || featureId.includes('artillery') || featureId.includes('warp') || featureId.includes('sonar')) {
      activatePowerUp('nova_bomb');
      return true;
    }
    if (featureId.includes('over') || featureId.includes('rush') || featureId.includes('surge') || featureId.includes('2x') || featureId.includes('laser') || featureId.includes('multiball') || featureId.includes('jetpack') || featureId.includes('phase') || featureId.includes('dash') || featureId.includes('arrow')) {
      triggerOverdrive();
      return true;
    }
    if (featureId.includes('cam') || featureId.includes('top') || featureId.includes('wide') || featureId.includes('fov') || featureId.includes('frame') || featureId.includes('cinematic')) {
      const on = toggle();
      const targetAngle: CameraAnglePreset = featureId.includes('cinematic')
        ? 'cinematic'
        : featureId.includes('wide') || featureId.includes('fov') || featureId.includes('frame')
        ? 'wide'
        : 'overhead';
      setCameraAngle(on ? targetAngle : 'standard');
      return on;
    }
    if (featureId.includes('sunset') || featureId.includes('gold') || featureId.includes('torch') || featureId.includes('parlor') || featureId.includes('night') || featureId.includes('synth') || featureId.includes('bio') || featureId.includes('steel') || featureId.includes('dojo')) {
      const on = toggle();
      const targetTod: TimeOfDayPreset = featureId.includes('night') || featureId.includes('dojo') || featureId.includes('steel')
        ? 'midnight'
        : featureId.includes('synth')
        ? 'synthwave'
        : featureId.includes('bio')
        ? 'emerald_cyber'
        : featureId.includes('gold') || featureId.includes('torch')
        ? 'golden_hour'
        : 'sunset';
      setTimeOfDay(on ? targetTod : 'day');
      return on;
    }
    if (featureId.includes('crt') || featureId.includes('hi_') || featureId.includes('high_') || featureId.includes('vivid') || featureId.includes('chrome_glow') || featureId.includes('lock_on') || featureId.includes('holo_hi')) {
      const on = toggle();
      const filt: VisualFilterPreset = featureId.includes('crt') ? 'crt' : featureId.includes('vivid') || featureId.includes('chrome') ? 'vivid' : 'high_contrast';
      setVisualFilter(on ? filt : 'none');
      return on;
    }
    if (featureId.includes('trail') || featureId.includes('tail') || featureId.includes('katana') || featureId.includes('afterburn') || featureId.includes('prism') || featureId.includes('aura')) {
      const on = toggle();
      const tr: TrailStylePreset = featureId.includes('flame') || featureId.includes('afterburn') || featureId.includes('katana') ? 'flame' : featureId.includes('plasma') || featureId.includes('warp') ? 'plasma' : 'rainbow';
      setTrailStyle(on ? tr : 'none');
      return on;
    }
    if (featureId.includes('grav') || featureId.includes('feather')) {
      return toggleMutator('low_grav');
    }
    if (featureId.includes('zen') || featureId.includes('study')) {
      const on = toggle();
      setZenHud(on);
      return on;
    }
    if (featureId.includes('ember') || featureId.includes('volcano')) {
      const on = toggle();
      setWeather(on ? 'embers' : 'clear');
      return on;
    }
    if (featureId.includes('lofi') || featureId.includes('bgm') || featureId.includes('boss_synth') || featureId.includes('boss_bgm')) {
      const on = toggle();
      const mood = featureId.includes('boss') ? 'boss' : featureId.includes('calm') ? 'ambient' : 'lofi';
      vexoraSfx.setBgm(on, on ? mood : 'off');
      showFloatingPopup(on ? `🎵 ${mood.toUpperCase()} BGM ON` : '🎵 BGM OFF', '#c084fc');
      return on;
    }
    if (featureId.includes('snap')) {
      togglePhotoMode();
      return true;
    }
    if (featureId.includes('star')) {
      const on = toggle();
      setAmbientMotes(on);
      return on;
    }

    // Default exciting signature burst
    activatePowerUp('gold_rush');
    return true;
  };

  const resize = () => {
    const w = Math.max(200, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', resize);

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  let shakeMag = 0;
  const triggerShake = (amount: number) => {
    if (shakeScale <= 0.01) return;
    shakeMag = Math.max(shakeMag, amount * shakeScale);
  };

  const applyShake = (basePos: THREE.Vector3, dt: number) => {
    const ox = currentAngle === 'cinematic' ? 1.4 : 0;
    const oy = currentAngle === 'wide' ? 2.0 : currentAngle === 'cinematic' ? -0.6 : currentAngle === 'overhead' ? 6.5 : 0;
    const oz = currentAngle === 'wide' ? 2.4 : currentAngle === 'dynamic' ? -0.9 : currentAngle === 'overhead' ? -2.2 : 0;
    if (shakeScale > 0.01 && shakeMag > 0.001) {
      camera.position.set(
        basePos.x + ox + (Math.random() - 0.5) * shakeMag,
        basePos.y + oy + (Math.random() - 0.5) * shakeMag,
        basePos.z + oz + (Math.random() - 0.5) * shakeMag * 0.5
      );
      shakeMag = Math.max(0, shakeMag - dt * 3.2);
    } else {
      camera.position.set(basePos.x + ox, basePos.y + oy, basePos.z + oz);
    }
  };

  const trailColors: Record<Exclude<TrailStylePreset, 'none'>, number[]> = {
    cyan: [0x38bdf8, 0x06b6d4],
    flame: [0xf97316, 0xfacc15],
    plasma: [0xc026d3, 0xa855f7],
    rainbow: [0x38bdf8, 0x22c55e, 0xfacc15, 0xf43f5e, 0xa855f7],
  };
  const trailScratchVec = new THREE.Vector3();

  const tickExtras = (dt: number, isPlaying: boolean) => {
    if (document.hidden) return;
    if (isPlaying && !photoMode) {
      timeAlive += dt;
    }
    if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - dt);
    if (specialCooldown > 0) specialCooldown = Math.max(0, specialCooldown - dt);
    if (overdriveTimer > 0) overdriveTimer = Math.max(0, overdriveTimer - dt);
    if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
    if (doubleScoreTimer > 0) doubleScoreTimer = Math.max(0, doubleScoreTimer - dt);
    if (comboDecayTimer > 0) {
      comboDecayTimer -= dt;
      if (comboDecayTimer <= 0) {
        combo = 0;
      }
    }

    buildMode.update(dt, isPlaying);

    // Emit lightweight instanced aura trail particles (zero extra draw calls or allocations!)
    if (isPlaying && !photoMode && currentTrail !== 'none' && currentQuality !== 'turbo') {
      trailSpawnAccum += dt;
      if (trailSpawnAccum >= 0.14) {
        trailSpawnAccum = 0;
        const palette = trailColors[currentTrail];
        const col = palette[Math.floor(Math.random() * palette.length)];
        trailScratchVec.set((Math.random() - 0.5) * 1.4, 0.6, (Math.random() - 0.5) * 1.4);
        particles.burst(trailScratchVec, col, 2, 2.2, activeMutators.has('low_grav') ? 1.5 : 5, 0.75);
      }
    }

    if (weatherPoints.visible) {
      const attr = weatherGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const speedY =
        currentWeather === 'embers'
          ? 2.4
          : currentWeather === 'snow'
          ? -3.2
          : currentWeather === 'storm'
          ? -18
          : -11;
      for (let i = 0; i < weatherCount; i++) {
        let y = arr[i * 3 + 1] + speedY * dt;
        if (speedY < 0 && y < 0) y = 16;
        if (speedY > 0 && y > 16) y = 0;
        arr[i * 3 + 1] = y;
      }
      attr.needsUpdate = true;
    }

    if (ambientMotesPoints.visible) {
      ambientMotesPoints.rotation.y += dt * 0.08;
    }

    // Adaptive Auto-DRS FPS Governor & Live Perf Telemetry
    if (dt > 0) {
      fpsAccum += dt;
      fpsFrames++;
      if (fpsAccum >= 0.65) {
        latestFps = Math.round(fpsFrames / fpsAccum);
        latestFrameMs = (fpsAccum / fpsFrames) * 1000;
        fpsAccum = 0;
        fpsFrames = 0;

        if (drsEnabled && currentQuality !== 'ultra') {
          if (latestFrameMs > 23.5) {
            drsSlowTicks += 1;
            if (drsSlowTicks >= 2 && drsScale > 0.65) {
              drsScale = Math.max(0.65, Number((drsScale * 0.86).toFixed(2)));
              drsActive = true;
              drsSlowTicks = 0;
              applyQuality(currentQuality);
            }
          } else if (latestFrameMs < 14.5 && drsScale < 1.0) {
            drsSlowTicks = 0;
            drsScale = Math.min(1.0, Number((drsScale + 0.08).toFixed(2)));
            drsActive = drsScale < 0.99;
            applyQuality(currentQuality);
          } else {
            drsSlowTicks = 0;
          }
        }

        if (showPerf) {
          const calls = renderer.info.render.calls;
          const tris = renderer.info.render.triangles;
          perfEl.textContent = `${latestFps} FPS (${latestFrameMs.toFixed(1)}ms) · ${calls} draws · ${tris} tris · DPR ${renderer.getPixelRatio().toFixed(2)}${drsActive ? ' [DRS]' : ''}`;
        }
      }
    }
    refreshComboStrip();
  };

  const hideOverlays = () => {
    overlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
  };

  const showPause = (
    paused: boolean,
    onResume: () => void,
    onRestart: () => void,
    onShop?: () => void
  ) => {
    if (!paused) {
      pauseOverlay.classList.add('hidden');
      return;
    }
    pauseOverlay.innerHTML = `
      <div class="vx-summary-card">
        <div class="vx-summary-kicker">PAUSED</div>
        <h3>Game Paused</h3>
        <p style="color:#94a3b8;font-size:13px;margin:0">Switch 3D Quality to Turbo (0-Lag) anytime for maximum FPS.</p>
        <div class="vx-summary-actions">
          <button type="button" class="vx-btn vx-btn-primary" data-resume>▶ Resume</button>
          <button type="button" class="vx-btn" data-restart>↻ Restart</button>
          ${onShop ? '<button type="button" class="vx-btn vx-btn-accent" data-shop>🛒 Vexora Shop</button>' : ''}
        </div>
      </div>
    `;
    pauseOverlay.classList.remove('hidden');
    pauseOverlay.querySelector('[data-resume]')?.addEventListener('click', () => {
      vexoraSfx.click();
      onResume();
    });
    pauseOverlay.querySelector('[data-restart]')?.addEventListener('click', () => {
      vexoraSfx.click();
      pauseOverlay.classList.add('hidden');
      onRestart();
    });
    pauseOverlay.querySelector('[data-shop]')?.addEventListener('click', () => {
      vexoraSfx.click();
      onShop?.();
    });
  };

  const showGameOver = (
    title: string,
    summary: GameOverSummary,
    onRestart: () => void,
    onShop?: () => void,
    onHub?: () => void
  ) => {
    setMobileGamepad(null);
    overlay.innerHTML = `
      <div class="vx-summary-card">
        <div class="vx-summary-kicker">${summary.won ? '🏆 VICTORY' : '⚡ MATCH COMPLETE'}</div>
        <h3>${title}</h3>
        ${summary.aiNote ? `<div class="vx-ai-note">${summary.aiNote}</div>` : ''}
        <div class="vx-summary-stats">
          <div class="vx-summary-stat">
            <span>SCORE</span>
            <strong>${summary.finalScore}</strong>
          </div>
          <div class="vx-summary-stat">
            <span>COINS</span>
            <strong style="color:#facc15">+${summary.coinsEarned} 🪙</strong>
          </div>
          <div class="vx-summary-stat">
            <span>MAX COMBO</span>
            <strong style="color:#38bdf8">${Math.max(1, maxCombo)}x 🔥</strong>
          </div>
        </div>
        <div class="vx-summary-actions">
          <button type="button" class="vx-btn vx-btn-primary" data-replay>↻ Play Again</button>
          ${onShop ? '<button type="button" class="vx-btn vx-btn-accent" data-shop>🛒 Shop</button>' : ''}
          ${onHub ? '<button type="button" class="vx-btn" data-hub>🏠 Portal</button>' : ''}
        </div>
      </div>
    `;
    overlay.classList.remove('hidden');
    overlay.querySelector('[data-replay]')?.addEventListener('click', () => {
      vexoraSfx.click();
      overlay.classList.add('hidden');
      onRestart();
    });
    overlay.querySelector('[data-shop]')?.addEventListener('click', () => {
      vexoraSfx.click();
      onShop?.();
    });
    overlay.querySelector('[data-hub]')?.addEventListener('click', () => {
      vexoraSfx.click();
      onHub?.();
    });
  };

  const dispose = () => {
    if (activeStageInstance === stageObj) activeStageInstance = null;
    if (aiReactHideTimer) {
      window.clearTimeout(aiReactHideTimer);
      aiReactHideTimer = null;
    }
    setMobileGamepad(null);
    clearFallbackTouchGamepad();
    window.removeEventListener('resize', resize);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    renderer.domElement.style.transform = '';
    renderer.domElement.style.filter = '';
    container.classList.remove('vx-crt-scanlines');
    buildMode.dispose();
    particles.dispose();
    weatherGeo.dispose();
    weatherMat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    if (dirLight.shadow.map) {
      dirLight.shadow.map.dispose();
      dirLight.shadow.map = null;
    }
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && mesh.geometry !== weatherGeo && mesh.geometry !== moteGeo && !mesh.userData?.sharedGeo) {
        mesh.geometry.dispose();
      }
      if (mesh.material && !mesh.userData?.sharedMat) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          m.dispose();
        }
      }
    });
    scene.environment = null;
    renderer.renderLists?.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };

  // Automatically tick Build Mode animations, weather, cooldowns, DRS & combos inside every game's particles.update(dt)
  const origParticlesUpdate = particles.update.bind(particles);
  particles.update = (dt: number) => {
    origParticlesUpdate(dt);
    tickExtras(dt, !buildMode.active);
  };

  const stageObj: UltraThreeStage = {
    renderer,
    scene,
    camera,
    dirLight,
    hemiLight,
    particles,
    buildMode,
    overlay,
    pauseOverlay,
    hudTopEl,
    applyQuality,
    setWeather,
    setTimeOfDay,
    setCameraAngle,
    setFov,
    setVisualFilter,
    setTrailStyle,
    setRimLightEnabled,
    setZenHud,
    setAmbientMotes,
    setParticleBudget,
    setDrsEnabled,
    triggerSlowMo,
    triggerSpecial,
    triggerOverdrive,
    toggleShield,
    toggleMagnet,
    toggleDoubleScore,
    activatePowerUp,
    toggleMutator,
    getMutators: () => Array.from(activeMutators),
    togglePhotoMode,
    capturePhotoPng,
    triggerGameFeature,
    getActiveGameFeatures: () => Array.from(activeGameFeatures),
    getTimeScale: () => {
      if (photoMode) return 0;
      let scale = slowMoTimer > 0 ? 0.42 : 1.0;
      if (activeMutators.has('turbo_pace')) scale *= 1.35;
      else if (activeMutators.has('zen_pace')) scale *= 0.78;
      if (overdriveTimer > 0) scale *= 1.12;
      return scale;
    },
    setShakeEnabled: (enabled) => {
      shakeScale = enabled ? 1.0 : 0.0;
    },
    setShakeScale: (scale) => {
      shakeScale = Math.max(0, Math.min(1.5, scale));
    },
    togglePerfOverlay: () => {
      showPerf = !showPerf;
      perfEl.classList.toggle('hidden', !showPerf);
      return showPerf;
    },
    showFloatingPopup,
    triggerAiReaction,
    notifyScoreProgress,
    getMissions: () => missions,
    getTelemetry: () => ({
      score: lastScoreValue,
      combo,
      maxCombo,
      crits,
      overdrivePct: Math.round(overdrivePct),
      overdriveActive: overdriveTimer > 0,
      feverActive: combo >= 5,
      shieldActive,
      magnetActive: magnetTimer > 0,
      doubleScoreActive: doubleScoreTimer > 0,
      secondWindReady,
      specialsUsed,
      coinsEarned: coinsEarnedSession,
      timeAlive,
      fps: latestFps,
      frameMs: Number(latestFrameMs.toFixed(1)),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      dpr: Number(renderer.getPixelRatio().toFixed(2)),
      drsActive,
    }),
    getFeatureState: () => ({
      weather: currentWeather,
      tod: currentTod,
      camera: currentAngle,
      fov: currentFov,
      filter: currentFilter,
      trail: currentTrail,
      shakeScale,
      rimLight: rimLightOn,
      zenHud: zenHudOn,
      ambientMotes: ambientMotesOn,
      particleBudget: particleBudgetUser,
      drsEnabled,
      photoMode,
      perfOverlay: showPerf,
      quality: currentQuality,
    }),
    triggerShake,
    applyShake,
    tickExtras,
    showPause,
    showGameOver,
    hideOverlays,
    resize,
    dispose,
  };

  activeStageInstance = stageObj;
  return stageObj;
}
