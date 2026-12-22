import * as THREE from 'three';
import { createPlayerPbrMaterial, createUltraThreeStage, getPbrTexture, setMobileGamepad } from '../engine3d';
import { vexoraSfx } from '../sfx';
import { ActiveMiniGame, DifficultyLevel, MiniGameCallbacks, PlayerSkinId } from '../types';
import {
  ComputedTowerStats,
  ENEMY_VARIANTS,
  EnemyShape,
  EnemyVariantDef,
  ROAD_TRAPS,
  RoadTrapDef,
  TD_DIFFICULTIES,
  TD_MAPS,
  TOWER_ARCHETYPES,
  TargetPriority,
  TdDifficultyId,
  TdMapDef,
  TowerArchetypeDef,
  WavePlan,
  computeTowerStats,
  generateWavePlan,
  getTotalTowerVariantCount,
} from './towerDefenseData';

interface LiveEnemy {
  id: number;
  variant: EnemyVariantDef;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  pathDist: number;
  x: number;
  z: number;
  angle: number;
  slowFactor: number;
  slowTimer: number;
  stunTimer: number;
  dotDps: number;
  dotTimer: number;
  brittleBonus: number;
  brittleTimer: number;
  revealedCamo: boolean;
  dead: boolean;
}

interface PlacedTower {
  id: number;
  arch: TowerArchetypeDef;
  x: number;
  z: number;
  tiers: [number, number, number];
  stats: ComputedTowerStats;
  targetPriority: TargetPriority;
  totalSpent: number;
  kills: number;
  damageDealt: number;
  cooldown: number;
  buffRateMult: number;
  buffRangeMult: number;
  buffCamo: boolean;
  mesh: THREE.Group;
  headGroup: THREE.Group;
  tierRingGroup: THREE.Group;
}

interface PlacedTrap {
  id: number;
  def: RoadTrapDef;
  x: number;
  z: number;
  charges: number;
  mesh: THREE.Mesh;
}

interface LiveProjectile {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetId: number;
  speed: number;
  damage: number;
  splashRadius: number;
  popsArmored: boolean;
  bossBonus: number;
  slowFactor: number;
  slowDuration: number;
  dotDamage: number;
  dotDuration: number;
  stunDuration: number;
  deCamo: boolean;
  brittleBonus: number;
  chainLeft: number;
  sourceTowerId: number;
  color: number;
  life: number;
}

interface BeamFx {
  line: THREE.Line;
  mat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
}

interface ScheduledSpawn {
  time: number;
  variant: EnemyVariantDef;
}

// Shared zero-allocation geometries for all instanced meshes and towers
const SHARED_TD_GEOS = {
  drone: new THREE.OctahedronGeometry(0.55, 0),
  walker: new THREE.BoxGeometry(0.82, 0.72, 0.82),
  speeder: new THREE.ConeGeometry(0.48, 1.05, 5),
  heavy: new THREE.IcosahedronGeometry(0.64, 0),
  shield: new THREE.SphereGeometry(0.74, 10, 8),
  hpBar: new THREE.BoxGeometry(1.0, 0.1, 0.14),
  proj: new THREE.SphereGeometry(0.16, 6, 5),
  pedestal: new THREE.CylinderGeometry(0.56, 0.68, 0.36, 8),
  body: new THREE.CylinderGeometry(0.36, 0.48, 0.62, 8),
  barrel: new THREE.BoxGeometry(0.18, 0.18, 0.82),
  dish: new THREE.ConeGeometry(0.45, 0.25, 10),
  ring: new THREE.TorusGeometry(0.52, 0.06, 6, 16),
  trapBox: new THREE.CylinderGeometry(0.55, 0.62, 0.14, 8),
};

const MAX_ENEMIES_PER_SHAPE = 96;
const MAX_SHIELD_INSTANCES = 140;
const MAX_HP_INSTANCES = 180;
const MAX_PROJECTILES = 220;
const MAX_BEAMS = 24;

function mapPortalDiffToTd(diff: DifficultyLevel): TdDifficultyId {
  if (diff === 'rookie') return 'easy';
  if (diff === 'apex') return 'hard';
  if (diff === 'legend') return 'apex';
  return 'medium';
}

export function createBastionVanguardTD3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  setMobileGamepad(null);

  const stage = createUltraThreeStage(container, {
    theme: 'arena',
    fov: 46,
    quality: callbacks.quality,
    fogDensity: 0.006,
    bgColor: 0x070d1b,
  });

  const baseCamPos = new THREE.Vector3(0, 22.5, 16.5);
  stage.camera.position.copy(baseCamPos);
  stage.camera.lookAt(0, 0, 1.0);

  let currentSkin: PlayerSkinId = callbacks.activeSkin;
  let currentMapIdx = 0;
  let currentDiffId: TdDifficultyId = mapPortalDiffToTd(callbacks.difficulty);

  // Game state
  let paused = false;
  let gameOver = false;
  let victoryReached = false;
  let endlessMode = false;
  let wave = 0;
  let waveActive = false;
  let lives = TD_DIFFICULTIES[currentDiffId].lives;
  let cash = TD_DIFFICULTIES[currentDiffId].startCash;
  let score = 0;
  let speedMult: 1 | 2 | 3 = 1;
  let autoStart = false;
  let autoStartTimer = 0;
  let totalKills = 0;
  let nextEntityId = 1;

  let selectedShopItem: { kind: 'tower'; arch: TowerArchetypeDef } | { kind: 'trap'; trap: RoadTrapDef } | null = null;
  let selectedTowerId: number | null = null;

  let activePlan: WavePlan = generateWavePlan(1);
  let spawnQueue: ScheduledSpawn[] = [];
  let waveClock = 0;

  const enemies: LiveEnemy[] = [];
  const towers: PlacedTower[] = [];
  const traps: PlacedTrap[] = [];

  // Path precomputed segments
  let pathPoints: THREE.Vector2[] = [];
  let segLengths: number[] = [];
  let totalPathLen = 1;

  // Map 3D group
  const mapGroup = new THREE.Group();
  stage.scene.add(mapGroup);
  const towerGroup = new THREE.Group();
  stage.scene.add(towerGroup);
  const trapGroup = new THREE.Group();
  stage.scene.add(trapGroup);

  // Placement ghost & range ring
  const rangeGeo = new THREE.RingGeometry(0.95, 1.0, 40);
  const rangeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
  });
  const rangeRingMesh = new THREE.Mesh(rangeGeo, rangeMat);
  rangeRingMesh.rotation.x = -Math.PI / 2;
  rangeRingMesh.position.y = 0.14;
  rangeRingMesh.visible = false;
  stage.scene.add(rangeRingMesh);

  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.45,
  });
  const ghostMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.5, 12), ghostMat);
  ghostMesh.position.y = 0.25;
  ghostMesh.visible = false;
  stage.scene.add(ghostMesh);

  // =========================================================================
  // ZERO-LAG INSTANCED 3D POOLS (200+ Enemies & Projectiles in <10 Draw Calls)
  // =========================================================================
  const makeInstancedPool = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number
  ): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(geo, mat, count);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.frustumCulled = false;
    im.userData.sharedGeo = true;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < count; i++) {
      im.setMatrixAt(i, zero);
      im.setColorAt(i, white);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    stage.scene.add(im);
    return im;
  };

  const enemyPools: Record<EnemyShape, THREE.InstancedMesh> = {
    drone: makeInstancedPool(
      SHARED_TD_GEOS.drone,
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.28 }),
      MAX_ENEMIES_PER_SHAPE
    ),
    walker: makeInstancedPool(
      SHARED_TD_GEOS.walker,
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.34 }),
      MAX_ENEMIES_PER_SHAPE
    ),
    speeder: makeInstancedPool(
      SHARED_TD_GEOS.speeder,
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.65, roughness: 0.22 }),
      MAX_ENEMIES_PER_SHAPE
    ),
    heavy: makeInstancedPool(
      SHARED_TD_GEOS.heavy,
      new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.72, roughness: 0.25 }),
      MAX_ENEMIES_PER_SHAPE
    ),
  };

  const shieldPool = makeInstancedPool(
    SHARED_TD_GEOS.shield,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, wireframe: true }),
    MAX_SHIELD_INSTANCES
  );

  const hpBarPool = makeInstancedPool(
    SHARED_TD_GEOS.hpBar,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    MAX_HP_INSTANCES
  );

  const projPool = makeInstancedPool(
    SHARED_TD_GEOS.proj,
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    MAX_PROJECTILES
  );

  const projectiles: LiveProjectile[] = Array.from({ length: MAX_PROJECTILES }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    targetId: 0,
    speed: 20,
    damage: 10,
    splashRadius: 0,
    popsArmored: false,
    bossBonus: 1,
    slowFactor: 0,
    slowDuration: 0,
    dotDamage: 0,
    dotDuration: 0,
    stunDuration: 0,
    deCamo: false,
    brittleBonus: 0,
    chainLeft: 0,
    sourceTowerId: 0,
    color: 0x38bdf8,
    life: 0,
  }));
  let projCursor = 0;

  // Pooled laser / chain-lightning beams
  const beamPool: BeamFx[] = [];
  for (let i = 0; i < MAX_BEAMS; i++) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    line.visible = false;
    stage.scene.add(line);
    beamPool.push({ line, mat, life: 0, maxLife: 0.14 });
  }
  let beamCursor = 0;

  const spawnBeam = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: number, dur = 0.12) => {
    const b = beamPool[beamCursor];
    beamCursor = (beamCursor + 1) % MAX_BEAMS;
    const pos = b.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    pos.setXYZ(0, x1, y1, z1);
    pos.setXYZ(1, x2, y2, z2);
    pos.needsUpdate = true;
    b.mat.color.setHex(color);
    b.mat.opacity = 0.92;
    b.life = dur;
    b.maxLife = dur;
    b.line.visible = true;
  };

  // Scratch objects for zero-GC updates
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const tmpVec3 = new THREE.Vector3();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  // =========================================================================
  // MAP BUILDING & PATH MATH
  // =========================================================================
  const clearGroup = (grp: THREE.Group) => {
    while (grp.children.length > 0) {
      const ch = grp.children[0];
      grp.remove(ch);
      ch.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry && !m.userData?.sharedGeo) m.geometry.dispose();
        if (m.material && !m.userData?.sharedMat) {
          const arr = Array.isArray(m.material) ? m.material : [m.material];
          for (const mt of arr) mt.dispose();
        }
      });
    }
  };

  const samplePathPosition = (dist: number): { x: number; z: number; angle: number } => {
    let rem = Math.max(0, dist);
    for (let i = 0; i < segLengths.length; i++) {
      const len = segLengths[i];
      if (rem <= len || i === segLengths.length - 1) {
        const t = len > 0 ? Math.min(1, rem / len) : 0;
        const a = pathPoints[i];
        const b = pathPoints[i + 1];
        return {
          x: a.x + (b.x - a.x) * t,
          z: a.y + (b.y - a.y) * t,
          angle: Math.atan2(b.x - a.x, b.y - a.y),
        };
      }
      rem -= len;
    }
    const last = pathPoints[pathPoints.length - 1] ?? new THREE.Vector2(0, 0);
    return { x: last.x, z: last.y, angle: 0 };
  };

  const distToPath = (x: number, z: number): number => {
    let minD = 999;
    for (let i = 0; i < pathPoints.length - 1; i++) {
      const ax = pathPoints[i].x;
      const az = pathPoints[i].y;
      const bx = pathPoints[i + 1].x;
      const bz = pathPoints[i + 1].y;
      const dx = bx - ax;
      const dz = bz - az;
      const l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
      const px = ax + dx * t;
      const pz = az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < minD) minD = d;
    }
    return minD;
  };

  const buildMap3D = (mapDef: TdMapDef) => {
    clearGroup(mapGroup);
    pathPoints = mapDef.waypoints.map(([x, z]) => new THREE.Vector2(x, z));
    segLengths = [];
    totalPathLen = 0;
    for (let i = 0; i < pathPoints.length - 1; i++) {
      const l = pathPoints[i].distanceTo(pathPoints[i + 1]);
      segLengths.push(l);
      totalPathLen += l;
    }

    // Tactical terrain plateau
    const gridTex = getPbrTexture('metal_grid', 8, 6);
    const groundMat = new THREE.MeshStandardMaterial({
      color: mapDef.groundColor,
      map: gridTex,
      roughness: 0.72,
      metalness: 0.25,
    });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(30, 0.8, 22), groundMat);
    ground.position.y = -0.4;
    mapGroup.add(ground);

    // Glowing border trim
    const trimMat = new THREE.MeshStandardMaterial({
      color: mapDef.borderColor,
      emissive: mapDef.borderColor,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.25,
    });
    const trimN = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.28, 0.35), trimMat);
    trimN.position.set(0, 0.08, -11.0);
    const trimS = trimN.clone();
    trimS.position.set(0, 0.08, 11.0);
    const trimW = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.28, 22.4), trimMat);
    trimW.position.set(-15.0, 0.08, 0);
    const trimE = trimW.clone();
    trimE.position.set(15.0, 0.08, 0);
    mapGroup.add(trimN, trimS, trimW, trimE);

    // Road segments + corner nodes
    const roadMat = new THREE.MeshStandardMaterial({
      color: mapDef.roadColor,
      roughness: 0.82,
      metalness: 0.18,
    });
    const stripeMat = new THREE.MeshBasicMaterial({
      color: mapDef.accentColor,
      transparent: true,
      opacity: 0.42,
    });

    for (let i = 0; i < pathPoints.length - 1; i++) {
      const a = pathPoints[i];
      const b = pathPoints[i + 1];
      const len = a.distanceTo(b);
      const midX = (a.x + b.x) * 0.5;
      const midZ = (a.y + b.y) * 0.5;
      const ang = Math.atan2(b.x - a.x, b.y - a.y);

      const seg = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, len + 0.25), roadMat);
      seg.position.set(midX, 0.03, midZ);
      seg.rotation.y = ang;
      mapGroup.add(seg);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, len), stripeMat);
      stripe.position.set(midX, 0.04, midZ);
      stripe.rotation.y = ang;
      mapGroup.add(stripe);
    }

    // Waypoint corner pads
    for (const pt of pathPoints) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.11, 12), roadMat);
      pad.position.set(pt.x, 0.035, pt.y);
      mapGroup.add(pad);
    }

    // Spawn Portal (Crimson) & Fortress Exit Core (Cyan/Gold)
    const startPt = pathPoints[0];
    const endPt = pathPoints[pathPoints.length - 1];

    const portalArch = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.16, 8, 18, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.85,
        metalness: 0.7,
        roughness: 0.2,
      })
    );
    portalArch.position.set(startPt.x, 0.1, startPt.y);
    portalArch.rotation.y = Math.PI / 2;
    mapGroup.add(portalArch);

    const citadelBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 1.5, 6),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    citadelBase.position.set(endPt.x, 0.75, endPt.y);
    const citadelCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.0,
        metalness: 0.85,
        roughness: 0.15,
      })
    );
    citadelCore.position.set(endPt.x, 1.95, endPt.y);
    citadelCore.name = 'citadelCore';
    mapGroup.add(citadelBase, citadelCore);
  };

  // =========================================================================
  // TOWER 3D MESH & UPGRADE VISUAL EVOLUTION
  // =========================================================================
  const createTowerMesh = (arch: TowerArchetypeDef, x: number, z: number): {
    mesh: THREE.Group;
    headGroup: THREE.Group;
    tierRingGroup: THREE.Group;
  } => {
    const root = new THREE.Group();
    root.position.set(x, 0, z);

    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.72,
      roughness: 0.3,
    });
    const ped = new THREE.Mesh(SHARED_TD_GEOS.pedestal, pedMat);
    ped.position.y = 0.18;
    ped.userData.sharedGeo = true;
    root.add(ped);

    const bodyMat = createPlayerPbrMaterial(currentSkin, arch.color, arch.accent);
    const body = new THREE.Mesh(SHARED_TD_GEOS.body, bodyMat);
    body.position.y = 0.62;
    body.userData.sharedGeo = true;
    root.add(body);

    const headGroup = new THREE.Group();
    headGroup.position.y = 0.96;
    root.add(headGroup);

    const accentMat = new THREE.MeshStandardMaterial({
      color: arch.accent,
      emissive: arch.accent,
      emissiveIntensity: 0.65,
      metalness: 0.78,
      roughness: 0.2,
    });

    if (arch.isSupport || arch.isEconomy) {
      const dish = new THREE.Mesh(SHARED_TD_GEOS.dish, accentMat);
      dish.position.y = 0.24;
      dish.rotation.x = arch.isSupport ? 0.45 : Math.PI;
      dish.userData.sharedGeo = true;
      headGroup.add(dish);
    } else if (arch.isRadial) {
      const ring = new THREE.Mesh(SHARED_TD_GEOS.ring, accentMat);
      ring.rotation.x = Math.PI / 2;
      ring.userData.sharedGeo = true;
      headGroup.add(ring);
    } else {
      const barrel = new THREE.Mesh(SHARED_TD_GEOS.barrel, accentMat);
      barrel.position.set(0, 0.06, 0.36);
      barrel.userData.sharedGeo = true;
      headGroup.add(barrel);
    }

    const tierRingGroup = new THREE.Group();
    root.add(tierRingGroup);

    return { mesh: root, headGroup, tierRingGroup };
  };

  const refreshTowerVisualTier = (t: PlacedTower) => {
    clearGroup(t.tierRingGroup);
    const total = t.stats.totalTier;
    const scaleBoost = 1 + Math.min(0.32, total * 0.055);
    t.mesh.scale.set(scaleBoost, scaleBoost, scaleBoost);

    if (total > 0) {
      const glowColor = total >= 4 ? 0xfacc15 : total >= 2 ? 0x38bdf8 : t.arch.accent;
      const ringMat = new THREE.MeshBasicMaterial({ color: glowColor });
      const count = Math.min(3, Math.ceil(total / 1.5));
      for (let i = 0; i < count; i++) {
        const r = new THREE.Mesh(SHARED_TD_GEOS.ring, ringMat);
        r.rotation.x = Math.PI / 2;
        r.position.y = 0.22 + i * 0.22;
        r.userData.sharedGeo = true;
        t.tierRingGroup.add(r);
      }
    }
  };

  const recomputeSupportBuffs = () => {
    for (const t of towers) {
      t.buffRateMult = 1.0;
      t.buffRangeMult = 1.0;
      t.buffCamo = false;
    }
    for (const src of towers) {
      if (src.stats.buffRate <= 0 && src.stats.buffRange <= 0 && !src.stats.buffCamo) continue;
      for (const dst of towers) {
        if (src.id === dst.id) continue;
        const d = Math.hypot(src.x - dst.x, src.z - dst.z);
        if (d <= src.stats.range) {
          dst.buffRateMult = Math.max(dst.buffRateMult, 1 + src.stats.buffRate);
          dst.buffRangeMult = Math.max(dst.buffRangeMult, 1 + src.stats.buffRange);
          if (src.stats.buffCamo) dst.buffCamo = true;
        }
      }
    }
  };

  // =========================================================================
  // ECONOMY & PLACEMENT HELPERS
  // =========================================================================
  const getScaledCost = (rawCost: number): number => {
    return Math.round((rawCost * TD_DIFFICULTIES[currentDiffId].costMult) / 5) * 5;
  };

  const canPlaceTowerAt = (x: number, z: number): boolean => {
    if (Math.abs(x) > 13.8 || Math.abs(z) > 9.8) return false;
    if (distToPath(x, z) < 1.38) return false;
    for (const t of towers) {
      if (Math.hypot(t.x - x, t.z - z) < 1.35) return false;
    }
    return true;
  };

  const canPlaceTrapAt = (x: number, z: number): boolean => {
    if (Math.abs(x) > 13.5 || Math.abs(z) > 9.8) return false;
    return distToPath(x, z) <= 1.05;
  };

  const canUpgradePath = (t: PlacedTower, pathIdx: number): { ok: boolean; reason?: string } => {
    const cur = t.tiers[pathIdx];
    if (cur >= 3) return { ok: false, reason: 'MAX' };
    // Classic 3-path cross-path rule: max 2 paths upgraded; only 1 path may reach Tier 3
    const otherUpgraded = t.tiers.filter((v, idx) => idx !== pathIdx && v > 0).length;
    if (cur === 0 && otherUpgraded >= 2) {
      return { ok: false, reason: 'LOCKED' };
    }
    const otherTier3 = t.tiers.some((v, idx) => idx !== pathIdx && v >= 3);
    if (cur === 2 && otherTier3) {
      return { ok: false, reason: 'CROSS-CAP' };
    }
    return { ok: true };
  };

  // =========================================================================
  // DOM UI OVERLAYS (TOP BAR, BOTTOM DOCK, TOWER INSPECTOR, MAP/CODEX MODAL)
  // =========================================================================
  const tdRoot = document.createElement('div');
  tdRoot.className = 'vx-td-overlay';
  container.appendChild(tdRoot);

  const topBarEl = document.createElement('div');
  topBarEl.className = 'vx-td-topbar';
  tdRoot.appendChild(topBarEl);

  const inspectorEl = document.createElement('div');
  inspectorEl.className = 'vx-td-inspector hidden';
  tdRoot.appendChild(inspectorEl);

  const dockEl = document.createElement('div');
  dockEl.className = 'vx-td-dock';
  tdRoot.appendChild(dockEl);

  const modalEl = document.createElement('div');
  modalEl.className = 'vx-td-modal-wrap hidden';
  tdRoot.appendChild(modalEl);

  // Hide generic floating HUD from engine3d since TD renders its own crisp tactical HUD
  stage.hudTopEl.classList.add('hidden');

  const updateRangeVisual = () => {
    if (selectedTowerId !== null) {
      const t = towers.find((tw) => tw.id === selectedTowerId);
      if (t) {
        const effRange = Math.min(18, t.stats.range * t.buffRangeMult);
        rangeRingMesh.position.set(t.x, 0.14, t.z);
        rangeRingMesh.scale.set(effRange, effRange, 1);
        rangeMat.color.setHex(0x38bdf8);
        rangeRingMesh.visible = true;
        ghostMesh.visible = false;
        return;
      }
    }
    if (!selectedShopItem) {
      rangeRingMesh.visible = false;
      ghostMesh.visible = false;
    }
  };

  const renderTopBar = () => {
    const diff = TD_DIFFICULTIES[currentDiffId];
    const mapDef = TD_MAPS[currentMapIdx];
    const nextPlan = waveActive ? activePlan : generateWavePlan(wave + 1);
    const waveLabel = endlessMode ? `W${Math.max(1, wave)} (ENDLESS)` : `W${Math.max(1, wave)}/${diff.targetWaves}`;
    topBarEl.innerHTML = `
      <div class="vx-td-stat-group">
        <span class="vx-td-pill" style="color:#f87171">❤️ <strong>${lives}</strong></span>
        <span class="vx-td-pill" style="color:#4ade80">💵 <strong>$${cash}</strong></span>
        <span class="vx-td-pill" style="color:#38bdf8">🌊 <strong>${waveLabel}</strong></span>
        <span class="vx-td-preview" title="Upcoming Wave Intel">${nextPlan.previewText}</span>
      </div>
      <div class="vx-td-ctrl-group">
        <button type="button" class="vx-btn vx-btn-primary vx-td-sm-btn" data-td-wave ${waveActive ? 'disabled' : ''}>
          ${waveActive ? '⚔️ Wave Live' : `▶ Wave ${wave + 1}`}
        </button>
        <button type="button" class="vx-btn vx-td-sm-btn ${speedMult > 1 ? 'vx-btn-accent' : ''}" data-td-speed title="Fast Forward Speed">⏩ ${speedMult}x</button>
        <button type="button" class="vx-btn vx-td-sm-btn ${autoStart ? 'vx-btn-primary' : ''}" data-td-auto title="Auto-Start Waves">🔄 Auto: ${autoStart ? 'ON' : 'OFF'}</button>
        <button type="button" class="vx-btn vx-td-sm-btn" data-td-map title="Change Map & Difficulty">🗺️ ${mapDef.name} (${diff.label})</button>
        <button type="button" class="vx-btn vx-td-sm-btn" data-td-codex title="Browse 120 Towers & 210 Enemies">📖 Codex</button>
      </div>
    `;

    topBarEl.querySelector('[data-td-wave]')?.addEventListener('click', () => {
      vexoraSfx.click();
      launchNextWave();
    });
    topBarEl.querySelector('[data-td-speed]')?.addEventListener('click', () => {
      vexoraSfx.click();
      speedMult = speedMult === 1 ? 2 : speedMult === 2 ? 3 : 1;
      renderTopBar();
    });
    topBarEl.querySelector('[data-td-auto]')?.addEventListener('click', () => {
      vexoraSfx.click();
      autoStart = !autoStart;
      renderTopBar();
    });
    topBarEl.querySelector('[data-td-map]')?.addEventListener('click', () => {
      vexoraSfx.click();
      openMapDifficultyModal();
    });
    topBarEl.querySelector('[data-td-codex]')?.addEventListener('click', () => {
      vexoraSfx.click();
      openCodexModal('towers');
    });
  };

  const renderDock = () => {
    const towerBtns = TOWER_ARCHETYPES.map((arch) => {
      const cost = getScaledCost(arch.cost);
      const affordable = cash >= cost;
      const active = selectedShopItem?.kind === 'tower' && selectedShopItem.arch.id === arch.id;
      return `
        <button type="button" class="vx-td-card ${active ? 'active' : ''} ${affordable ? '' : 'locked'}" data-buy-tower="${arch.id}" title="${arch.name}: ${arch.role}">
          <span class="vx-td-card-ico">${arch.icon}</span>
          <span class="vx-td-card-name">${arch.shortName}</span>
          <span class="vx-td-card-cost">$${cost}</span>
        </button>`;
    }).join('');

    const trapBtns = ROAD_TRAPS.map((trap) => {
      const cost = getScaledCost(trap.cost);
      const affordable = cash >= cost;
      const active = selectedShopItem?.kind === 'trap' && selectedShopItem.trap.id === trap.id;
      return `
        <button type="button" class="vx-td-card trap ${active ? 'active' : ''} ${affordable ? '' : 'locked'}" data-buy-trap="${trap.id}" title="${trap.name}: ${trap.desc}">
          <span class="vx-td-card-ico">${trap.icon}</span>
          <span class="vx-td-card-name">${trap.shortName}</span>
          <span class="vx-td-card-cost">$${cost}</span>
        </button>`;
    }).join('');

    dockEl.innerHTML = `${towerBtns}<div class="vx-td-dock-sep"></div>${trapBtns}`;

    dockEl.querySelectorAll<HTMLButtonElement>('[data-buy-tower]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyTower;
        const arch = TOWER_ARCHETYPES.find((a) => a.id === id);
        if (!arch) return;
        vexoraSfx.click();
        selectedTowerId = null;
        if (selectedShopItem?.kind === 'tower' && selectedShopItem.arch.id === arch.id) {
          selectedShopItem = null;
        } else {
          selectedShopItem = { kind: 'tower', arch };
        }
        renderInspector();
        renderDock();
        updateRangeVisual();
      });
    });

    dockEl.querySelectorAll<HTMLButtonElement>('[data-buy-trap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyTrap;
        const trap = ROAD_TRAPS.find((t) => t.id === id);
        if (!trap) return;
        vexoraSfx.click();
        selectedTowerId = null;
        if (selectedShopItem?.kind === 'trap' && selectedShopItem.trap.id === trap.id) {
          selectedShopItem = null;
        } else {
          selectedShopItem = { kind: 'trap', trap };
        }
        renderInspector();
        renderDock();
        updateRangeVisual();
      });
    });
  };

  const renderInspector = () => {
    if (selectedTowerId === null) {
      inspectorEl.classList.add('hidden');
      return;
    }
    const t = towers.find((tw) => tw.id === selectedTowerId);
    if (!t) {
      selectedTowerId = null;
      inspectorEl.classList.add('hidden');
      return;
    }

    const sellValue = Math.round(t.totalSpent * 0.75);
    const hasCamo = t.stats.detectsCamo || t.buffCamo;
    const effRate = (t.stats.fireRate * t.buffRateMult).toFixed(2);
    const effRange = (t.stats.range * t.buffRangeMult).toFixed(1);

    const pathRows = t.arch.paths
      .map((path, pIdx) => {
        const curTier = t.tiers[pIdx];
        const check = canUpgradePath(t, pIdx);
        const nextDef = curTier < 3 ? path.tiers[curTier] : null;
        const cost = nextDef ? getScaledCost(nextDef.cost) : 0;
        const canBuy = check.ok && nextDef !== null && cash >= cost;
        const pips = [0, 1, 2].map((i) => `<span class="vx-td-pip ${i < curTier ? 'on' : ''}"></span>`).join('');
        return `
          <button type="button" class="vx-td-upg-btn ${canBuy ? 'ready' : ''}" data-upg-path="${pIdx}" ${!canBuy ? 'disabled' : ''}>
            <div class="vx-td-upg-head">
              <span>${path.label}</span>
              <span class="vx-td-pips">${pips}</span>
            </div>
            <div class="vx-td-upg-name">${nextDef ? nextDef.name : 'MAX TIER'}</div>
            <div class="vx-td-upg-desc">${nextDef ? nextDef.desc : 'Path fully upgraded'}</div>
            <div class="vx-td-upg-cost">${!check.ok ? check.reason : `$${cost}`}</div>
          </button>`;
      })
      .join('');

    inspectorEl.innerHTML = `
      <div class="vx-td-insp-head">
        <div>
          <strong>${t.arch.icon} ${t.stats.variantName}</strong>
          <div class="vx-td-insp-sub">${t.arch.name} · Tier ${t.tiers.join('-')} · ${hasCamo ? '👁️Camo ' : ''}${t.stats.popsArmored ? '💥Armor ' : ''}</div>
        </div>
        <button type="button" class="vx-btn vx-td-sm-btn" data-insp-close>✕</button>
      </div>
      <div class="vx-td-insp-stats">
        <span>DMG: <b>${t.stats.damage}</b></span>
        <span>RATE: <b>${effRate}/s</b></span>
        <span>RNG: <b>${effRange}</b></span>
        <span>KILLS: <b>${t.kills}</b></span>
      </div>
      <div class="vx-td-insp-actions">
        <button type="button" class="vx-btn vx-td-sm-btn" data-insp-target>🎯 Target: ${t.targetPriority.toUpperCase()}</button>
        <button type="button" class="vx-btn vx-td-sm-btn" style="color:#f87171;border-color:rgba(248,113,113,0.45)" data-insp-sell>💰 Sell +$${sellValue}</button>
      </div>
      <div class="vx-td-upg-grid">${pathRows}</div>
    `;
    inspectorEl.classList.remove('hidden');

    inspectorEl.querySelector('[data-insp-close]')?.addEventListener('click', () => {
      selectedTowerId = null;
      renderInspector();
      updateRangeVisual();
    });

    inspectorEl.querySelector('[data-insp-target]')?.addEventListener('click', () => {
      const order: TargetPriority[] = ['first', 'strong', 'close', 'last'];
      t.targetPriority = order[(order.indexOf(t.targetPriority) + 1) % order.length];
      vexoraSfx.click();
      renderInspector();
    });

    inspectorEl.querySelector('[data-insp-sell]')?.addEventListener('click', () => {
      cash += sellValue;
      towerGroup.remove(t.mesh);
      const idx = towers.indexOf(t);
      if (idx >= 0) towers.splice(idx, 1);
      selectedTowerId = null;
      recomputeSupportBuffs();
      vexoraSfx.coin();
      stage.particles.burst(tmpVec3.set(t.x, 0.8, t.z), 0xfacc15, 10, 6);
      renderInspector();
      renderTopBar();
      renderDock();
      updateRangeVisual();
    });

    inspectorEl.querySelectorAll<HTMLButtonElement>('[data-upg-path]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pIdx = Number(btn.dataset.upgPath);
        const check = canUpgradePath(t, pIdx);
        if (!check.ok) return;
        const curTier = t.tiers[pIdx];
        const nextDef = t.arch.paths[pIdx].tiers[curTier];
        if (!nextDef) return;
        const cost = getScaledCost(nextDef.cost);
        if (cash < cost) return;
        cash -= cost;
        t.totalSpent += cost;
        t.tiers[pIdx] += 1;
        t.stats = computeTowerStats(t.arch, t.tiers);
        refreshTowerVisualTier(t);
        recomputeSupportBuffs();
        vexoraSfx.powerup();
        stage.particles.burst(tmpVec3.set(t.x, 1.1, t.z), t.arch.accent, 14, 7);
        stage.showFloatingPopup(`⬆️ ${t.stats.variantName}!`, '#4ade80');
        renderInspector();
        renderTopBar();
        renderDock();
        updateRangeVisual();
      });
    });
  };

  const openMapDifficultyModal = () => {
    const mapCards = TD_MAPS.map(
      (m, idx) => `
      <button type="button" class="vx-sig-btn ${idx === currentMapIdx ? 'active' : ''}" data-pick-map="${idx}">
        <span class="vx-sig-icon">🗺️</span>
        <span>
          <span class="vx-sig-title">${m.name} (${m.rating})</span>
          <span class="vx-sig-desc">${m.desc}</span>
        </span>
      </button>`
    ).join('');

    const diffBtns = (Object.keys(TD_DIFFICULTIES) as TdDifficultyId[])
      .map((did) => {
        const d = TD_DIFFICULTIES[did];
        return `
          <button type="button" class="vx-btn ${did === currentDiffId ? 'vx-btn-primary' : ''}" data-pick-diff="${did}">
            ${d.label} (${d.lives}❤️ · $${d.startCash} · ${d.targetWaves}W)
          </button>`;
      })
      .join('');

    modalEl.innerHTML = `
      <div class="vx-td-modal-card">
        <div class="vx-td-insp-head">
          <strong>🗺️ Select 3D Map &amp; Difficulty</strong>
          <button type="button" class="vx-btn vx-td-sm-btn" data-td-modal-close>✕</button>
        </div>
        <div style="font-size:11px;color:#94a3b8;font-weight:700">DIFFICULTY LEVEL (RESETS MATCH)</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">${diffBtns}</div>
        <div style="font-size:11px;color:#94a3b8;font-weight:700;margin-top:6px">6 TACTICAL 3D MAPS</div>
        <div class="vx-sig-grid">${mapCards}</div>
      </div>
    `;
    modalEl.classList.remove('hidden');

    modalEl.querySelector('[data-td-modal-close]')?.addEventListener('click', () => {
      modalEl.classList.add('hidden');
    });
    modalEl.querySelectorAll<HTMLButtonElement>('[data-pick-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentDiffId = btn.dataset.pickDiff as TdDifficultyId;
        vexoraSfx.click();
        modalEl.classList.add('hidden');
        resetMatch();
      });
    });
    modalEl.querySelectorAll<HTMLButtonElement>('[data-pick-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentMapIdx = Number(btn.dataset.pickMap);
        vexoraSfx.click();
        modalEl.classList.add('hidden');
        resetMatch();
      });
    });
  };

  const openCodexModal = (tab: 'towers' | 'enemies') => {
    const totalTowers = getTotalTowerVariantCount();
    const bodyHtml =
      tab === 'towers'
        ? TOWER_ARCHETYPES.map((a) => {
            const pList = a.paths
              .map(
                (p) =>
                  `<div style="font-size:11px;color:#cbd5e1"><b>${p.label}:</b> ${p.tiers.map((u) => `${u.name} ($${u.cost})`).join(' → ')}</div>`
              )
              .join('');
            return `
              <div style="padding:8px;border-radius:10px;background:rgba(15,23,42,0.8);border:1px solid rgba(56,189,248,0.22)">
                <div style="display:flex;justify-content:space-between;font-size:13px">
                  <strong>${a.icon} ${a.name}</strong>
                  <span style="color:#4ade80;font-weight:700">$${a.cost} · 10 Variants</span>
                </div>
                <div style="font-size:11.5px;color:#94a3b8;margin:2px 0 4px">${a.role}</div>
                ${pList}
              </div>`;
          }).join('')
        : ENEMY_VARIANTS.slice(0, 70)
            .map(
              (e) => `
              <div style="display:flex;justify-content:space-between;padding:4px 8px;border-radius:6px;background:rgba(15,23,42,0.75);font-size:11.5px">
                <span>#${e.index} <strong>${e.name}</strong> ${e.boss ? '👑' : ''}${e.armored ? '🛡️' : ''}${e.camo ? '👁️' : ''}${e.regen ? '💚' : ''}</span>
                <span style="color:#94a3b8">HP ${e.hp}${e.shield ? `+${e.shield}S` : ''} · SPD ${e.speed}</span>
              </div>`
            )
            .join('') +
          `<div style="text-align:center;font-size:11.5px;color:#38bdf8;padding:6px">...plus ${ENEMY_VARIANTS.length - 70} Veteran, Apex, Titan &amp; Omega variants (Total: ${ENEMY_VARIANTS.length} unique enemies!)</div>`;

    modalEl.innerHTML = `
      <div class="vx-td-modal-card">
        <div class="vx-td-insp-head">
          <strong>📖 Tactical Codex (${totalTowers} Towers · ${ENEMY_VARIANTS.length} Enemies)</strong>
          <button type="button" class="vx-btn vx-td-sm-btn" data-td-modal-close>✕</button>
        </div>
        <div style="display:flex;gap:6px">
          <button type="button" class="vx-btn vx-td-sm-btn ${tab === 'towers' ? 'vx-btn-primary' : ''}" data-codex-tab="towers">🗼 ${totalTowers} Tower Variants</button>
          <button type="button" class="vx-btn vx-td-sm-btn ${tab === 'enemies' ? 'vx-btn-primary' : ''}" data-codex-tab="enemies">👾 ${ENEMY_VARIANTS.length} Enemy Variants</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:52vh;overflow-y:auto;padding-right:4px">${bodyHtml}</div>
      </div>
    `;
    modalEl.classList.remove('hidden');

    modalEl.querySelector('[data-td-modal-close]')?.addEventListener('click', () => modalEl.classList.add('hidden'));
    modalEl.querySelectorAll<HTMLButtonElement>('[data-codex-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        vexoraSfx.click();
        openCodexModal(btn.dataset.codexTab as 'towers' | 'enemies');
      });
    });
  };

  // =========================================================================
  // WAVE LAUNCHING & COMBAT SIMULATION
  // =========================================================================
  const launchNextWave = () => {
    if (waveActive || gameOver) return;
    wave += 1;
    waveActive = true;
    waveClock = 0;
    activePlan = generateWavePlan(wave);
    spawnQueue = [];

    for (const grp of activePlan.groups) {
      for (let i = 0; i < grp.count; i++) {
        spawnQueue.push({
          time: grp.delay + i * grp.interval,
          variant: grp.variant,
        });
      }
    }
    spawnQueue.sort((a, b) => a.time - b.time);

    vexoraSfx.launch();
    if (activePlan.tags.includes('BOSS')) {
      stage.triggerAiReaction('ai_score', `Dreadnought Boss incoming on Wave ${wave}!`);
      stage.showFloatingPopup(`⚠️ WAVE ${wave}: DREADNOUGHT BOSS!`, '#f43f5e');
    } else if (activePlan.tags.includes('CAMO')) {
      stage.showFloatingPopup(`👁️ WAVE ${wave}: STEALTH CAMO UNITS!`, '#a855f7');
    } else {
      stage.showFloatingPopup(`🌊 WAVE ${wave} LAUNCHED`, '#38bdf8');
    }
    callbacks.onStatus?.(`Wave ${wave} · ${TD_MAPS[currentMapIdx].name} (${TD_DIFFICULTIES[currentDiffId].label})`);
    renderTopBar();
  };

  const damageEnemy = (
    e: LiveEnemy,
    rawDmg: number,
    popsArmored: boolean,
    bossBonus: number,
    sourceTowerId: number,
    opts?: {
      slowFactor?: number;
      slowDuration?: number;
      dotDamage?: number;
      dotDuration?: number;
      stunDuration?: number;
      deCamo?: boolean;
      brittleBonus?: number;
    }
  ) => {
    if (e.dead) return;
    let dmg = rawDmg;
    if (e.variant.armored && !popsArmored) {
      dmg *= 0.25; // Armored units resist standard kinetic fire unless upgraded
    }
    if (e.variant.boss && bossBonus > 1) {
      dmg *= bossBonus;
    }
    if (e.brittleTimer > 0 && e.brittleBonus > 0) {
      dmg *= 1 + e.brittleBonus;
    }

    if (opts) {
      if (opts.slowFactor && opts.slowFactor > 0) {
        const effSlow = e.variant.boss ? opts.slowFactor * 0.45 : opts.slowFactor;
        if (effSlow >= e.slowFactor) {
          e.slowFactor = effSlow;
          e.slowTimer = Math.max(e.slowTimer, opts.slowDuration ?? 2.0);
        }
      }
      if (opts.dotDamage && opts.dotDamage > 0) {
        e.dotDps = Math.max(e.dotDps, opts.dotDamage);
        e.dotTimer = Math.max(e.dotTimer, opts.dotDuration ?? 3.2);
      }
      if (opts.stunDuration && opts.stunDuration > 0) {
        e.stunTimer = Math.max(e.stunTimer, e.variant.boss ? opts.stunDuration * 0.35 : opts.stunDuration);
      }
      if (opts.deCamo) e.revealedCamo = true;
      if (opts.brittleBonus && opts.brittleBonus > 0) {
        e.brittleBonus = Math.max(e.brittleBonus, opts.brittleBonus);
        e.brittleTimer = 3.5;
      }
    }

    if (e.shield > 0) {
      const absorbed = Math.min(e.shield, dmg);
      e.shield -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) {
      e.hp -= dmg;
    }

    const srcTower = towers.find((tw) => tw.id === sourceTowerId);
    if (srcTower) srcTower.damageDealt += Math.round(rawDmg);

    if (e.hp <= 0) {
      e.dead = true;
      totalKills += 1;
      cash += e.variant.reward;
      score += e.variant.boss ? 250 : Math.max(5, Math.round(e.variant.reward * 1.2));
      callbacks.onScore(score);
      if (srcTower) srcTower.kills += 1;

      if (e.variant.boss) {
        vexoraSfx.explosion();
        stage.triggerShake(0.45);
        stage.particles.burst(tmpVec3.set(e.x, 1.0, e.z), 0xfacc15, 24, 11);
        callbacks.onCoinsEarned?.(Math.max(2, Math.round(5 * TD_DIFFICULTIES[currentDiffId].coinMult)), 'Boss Defeated');
        stage.triggerAiReaction('player_win', `Dreadnought destroyed! +$${e.variant.reward}`);
      } else {
        stage.particles.burst(tmpVec3.set(e.x, 0.6, e.z), e.variant.color, 5, 6);
      }
    }
  };

  const pickTargetForTower = (t: PlacedTower): LiveEnemy | null => {
    const effRange = t.stats.range * t.buffRangeMult;
    const canSeeCamo = t.stats.detectsCamo || t.buffCamo;
    let best: LiveEnemy | null = null;
    let bestMetric = -Infinity;

    for (const e of enemies) {
      if (e.dead) continue;
      if (e.variant.camo && !e.revealedCamo && !canSeeCamo) continue;
      const dist = Math.hypot(e.x - t.x, e.z - t.z);
      if (dist > effRange) continue;

      let metric = 0;
      if (t.targetPriority === 'first') metric = e.pathDist;
      else if (t.targetPriority === 'last') metric = -e.pathDist;
      else if (t.targetPriority === 'close') metric = -dist;
      else metric = e.hp + e.shield + (e.variant.boss ? 5000 : 0);

      if (metric > bestMetric) {
        bestMetric = metric;
        best = e;
      }
    }
    return best;
  };

  const fireTower = (t: PlacedTower, target: LiveEnemy) => {
    const s = t.stats;
    t.headGroup.rotation.y = Math.atan2(target.x - t.x, target.z - t.z);

    // Radial pulse towers (Cryo / Flak)
    if (t.arch.isRadial) {
      const rad = s.range * t.buffRangeMult;
      let hits = 0;
      const canSeeCamo = s.detectsCamo || t.buffCamo;
      for (const e of enemies) {
        if (e.dead || hits >= s.pierce) continue;
        if (e.variant.camo && !e.revealedCamo && !canSeeCamo) continue;
        if (Math.hypot(e.x - t.x, e.z - t.z) <= rad) {
          damageEnemy(e, s.damage, s.popsArmored, s.bossBonus, t.id, {
            slowFactor: s.slowFactor,
            slowDuration: s.slowDuration,
            dotDamage: s.dotDamage,
            dotDuration: s.dotDuration,
            stunDuration: s.stunDuration,
            deCamo: s.deCamo,
            brittleBonus: s.brittleBonus,
          });
          hits++;
        }
      }
      stage.particles.burst(tmpVec3.set(t.x, 0.7, t.z), t.arch.projColor, 8, 5, 6, 0.8);
      return;
    }

    // Instant beam / chain-lightning towers (Prism Laser, Pulse Arc Spire, Sniper)
    if (t.arch.isBeam || s.chainCount > 0 || t.arch.id === 'sniper') {
      spawnBeam(t.x, 1.05, t.z, target.x, 0.65, target.z, t.arch.projColor, t.arch.isBeam ? 0.1 : 0.14);
      damageEnemy(target, s.damage, s.popsArmored, s.bossBonus, t.id, {
        slowFactor: s.slowFactor,
        slowDuration: s.slowDuration,
        dotDamage: s.dotDamage,
        dotDuration: s.dotDuration,
        stunDuration: s.stunDuration,
        deCamo: s.deCamo,
        brittleBonus: s.brittleBonus,
      });

      if (s.splashRadius > 0) {
        for (const o of enemies) {
          if (o.dead || o.id === target.id) continue;
          if (Math.hypot(o.x - target.x, o.z - target.z) <= s.splashRadius) {
            damageEnemy(o, s.damage * 0.7, s.popsArmored, s.bossBonus, t.id);
          }
        }
      }

      if (s.chainCount > 0) {
        const visited = new Set<number>([target.id]);
        let prev = target;
        for (let c = 0; c < s.chainCount; c++) {
          let nextE: LiveEnemy | null = null;
          let minD = 4.2;
          for (const cand of enemies) {
            if (cand.dead || visited.has(cand.id)) continue;
            const d = Math.hypot(cand.x - prev.x, cand.z - prev.z);
            if (d < minD) {
              minD = d;
              nextE = cand;
            }
          }
          if (!nextE) break;
          visited.add(nextE.id);
          spawnBeam(prev.x, 0.65, prev.z, nextE.x, 0.65, nextE.z, t.arch.projColor, 0.12);
          damageEnemy(nextE, s.damage * 0.82, s.popsArmored, s.bossBonus, t.id, {
            slowFactor: s.slowFactor,
            slowDuration: s.slowDuration,
            stunDuration: s.stunDuration,
          });
          prev = nextE;
        }
      }
      return;
    }

    // Pooled 3D Projectile
    const p = projectiles[projCursor];
    projCursor = (projCursor + 1) % MAX_PROJECTILES;
    p.active = true;
    p.x = t.x;
    p.y = 1.05;
    p.z = t.z;
    p.targetId = target.id;
    p.speed = t.arch.projSpeed;
    const dx = target.x - t.x;
    const dz = target.z - t.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    p.vx = (dx / len) * p.speed;
    p.vy = 0;
    p.vz = (dz / len) * p.speed;
    p.damage = s.damage;
    p.splashRadius = s.splashRadius;
    p.popsArmored = s.popsArmored;
    p.bossBonus = s.bossBonus;
    p.slowFactor = s.slowFactor;
    p.slowDuration = s.slowDuration;
    p.dotDamage = s.dotDamage;
    p.dotDuration = s.dotDuration;
    p.stunDuration = s.stunDuration;
    p.deCamo = s.deCamo;
    p.brittleBonus = s.brittleBonus;
    p.chainLeft = 0;
    p.sourceTowerId = t.id;
    p.color = t.arch.projColor;
    p.life = 1.6;
  };

  // =========================================================================
  // POINTER / TOUCH INTERACTION (RAYCAST PLACEMENT & TOWER SELECTION)
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPt = new THREE.Vector3();

  const screenToGround = (clientX: number, clientY: number): THREE.Vector3 | null => {
    const rect = stage.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, stage.camera);
    return raycaster.ray.intersectPlane(groundPlane, hitPt);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!selectedShopItem || paused || gameOver) return;
    const pt = screenToGround(e.clientX, e.clientY);
    if (!pt) return;
    ghostMesh.position.set(pt.x, 0.25, pt.z);
    ghostMesh.visible = true;

    if (selectedShopItem.kind === 'tower') {
      const ok = canPlaceTowerAt(pt.x, pt.z) && cash >= getScaledCost(selectedShopItem.arch.cost);
      ghostMat.color.setHex(ok ? 0x22c55e : 0xf43f5e);
      const r = Math.min(18, selectedShopItem.arch.range);
      rangeRingMesh.position.set(pt.x, 0.14, pt.z);
      rangeRingMesh.scale.set(r, r, 1);
      rangeMat.color.setHex(ok ? 0x22c55e : 0xf43f5e);
      rangeRingMesh.visible = true;
    } else {
      const ok = canPlaceTrapAt(pt.x, pt.z) && cash >= getScaledCost(selectedShopItem.trap.cost);
      ghostMat.color.setHex(ok ? 0xfacc15 : 0xf43f5e);
      const r = selectedShopItem.trap.splashRadius;
      rangeRingMesh.position.set(pt.x, 0.14, pt.z);
      rangeRingMesh.scale.set(r, r, 1);
      rangeMat.color.setHex(ok ? 0xfacc15 : 0xf43f5e);
      rangeRingMesh.visible = true;
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (paused || gameOver || e.button === 2) {
      if (e.button === 2) {
        selectedShopItem = null;
        selectedTowerId = null;
        renderDock();
        renderInspector();
        updateRangeVisual();
      }
      return;
    }
    const pt = screenToGround(e.clientX, e.clientY);
    if (!pt) return;

    if (selectedShopItem) {
      if (selectedShopItem.kind === 'tower') {
        const arch = selectedShopItem.arch;
        const cost = getScaledCost(arch.cost);
        if (!canPlaceTowerAt(pt.x, pt.z)) {
          vexoraSfx.hit();
          stage.showFloatingPopup('Cannot place on road or another tower!', '#f43f5e');
          return;
        }
        if (cash < cost) {
          vexoraSfx.hit();
          stage.showFloatingPopup(`Need $${cost - cash} more cash!`, '#facc15');
          return;
        }
        cash -= cost;
        const built = createTowerMesh(arch, pt.x, pt.z);
        towerGroup.add(built.mesh);
        const newTower: PlacedTower = {
          id: nextEntityId++,
          arch,
          x: pt.x,
          z: pt.z,
          tiers: [0, 0, 0],
          stats: computeTowerStats(arch, [0, 0, 0]),
          targetPriority: 'first',
          totalSpent: cost,
          kills: 0,
          damageDealt: 0,
          cooldown: 0,
          buffRateMult: 1,
          buffRangeMult: 1,
          buffCamo: false,
          mesh: built.mesh,
          headGroup: built.headGroup,
          tierRingGroup: built.tierRingGroup,
        };
        towers.push(newTower);
        recomputeSupportBuffs();
        selectedShopItem = null;
        selectedTowerId = newTower.id;
        vexoraSfx.powerup();
        stage.particles.burst(tmpVec3.set(pt.x, 0.7, pt.z), arch.accent, 10, 6);
        renderTopBar();
        renderDock();
        renderInspector();
        updateRangeVisual();
        return;
      } else {
        const trap = selectedShopItem.trap;
        const cost = getScaledCost(trap.cost);
        if (!canPlaceTrapAt(pt.x, pt.z)) {
          vexoraSfx.hit();
          stage.showFloatingPopup('Place road traps directly on the enemy track!', '#facc15');
          return;
        }
        if (cash < cost) {
          vexoraSfx.hit();
          stage.showFloatingPopup(`Need $${cost - cash} more cash!`, '#facc15');
          return;
        }
        cash -= cost;
        const mat = new THREE.MeshStandardMaterial({
          color: trap.color,
          emissive: trap.color,
          emissiveIntensity: 0.75,
          metalness: 0.65,
          roughness: 0.25,
        });
        const mesh = new THREE.Mesh(SHARED_TD_GEOS.trapBox, mat);
        mesh.position.set(pt.x, 0.14, pt.z);
        mesh.userData.sharedGeo = true;
        trapGroup.add(mesh);
        traps.push({
          id: nextEntityId++,
          def: trap,
          x: pt.x,
          z: pt.z,
          charges: trap.charges,
          mesh,
        });
        selectedShopItem = null;
        vexoraSfx.click();
        stage.particles.burst(tmpVec3.set(pt.x, 0.4, pt.z), trap.color, 8, 5);
        renderTopBar();
        renderDock();
        updateRangeVisual();
        return;
      }
    }

    // Otherwise check if clicking/tapping a placed tower to inspect/upgrade
    let hitTower: PlacedTower | null = null;
    let bestD = e.pointerType === 'touch' ? 1.65 : 1.2;
    for (const t of towers) {
      const d = Math.hypot(t.x - pt.x, t.z - pt.z);
      if (d < bestD) {
        bestD = d;
        hitTower = t;
      }
    }
    selectedTowerId = hitTower ? hitTower.id : null;
    if (hitTower) vexoraSfx.click();
    renderInspector();
    updateRangeVisual();
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();
  stage.renderer.domElement.addEventListener('pointermove', onPointerMove);
  stage.renderer.domElement.addEventListener('pointerdown', onPointerDown);
  stage.renderer.domElement.addEventListener('contextmenu', onContextMenu);

  const onKeyDown = (e: KeyboardEvent) => {
    if (paused || gameOver) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!waveActive) launchNextWave();
      else {
        speedMult = speedMult === 1 ? 2 : speedMult === 2 ? 3 : 1;
        renderTopBar();
      }
    } else if (e.code === 'Escape') {
      selectedShopItem = null;
      selectedTowerId = null;
      modalEl.classList.add('hidden');
      renderDock();
      renderInspector();
      updateRangeVisual();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // =========================================================================
  // MAIN SIMULATION STEP (ZERO-LAG INSTANCED RENDERING)
  // =========================================================================
  let uiSyncTimer = 0;
  let animTime = 0;

  const stepSim = (rawDt: number) => {
    if (paused || gameOver) return;
    const simDt = Math.min(0.05, rawDt) * speedMult * stage.getTimeScale();
    animTime += simDt;

    // Spin citadel exit crystal
    const core = mapGroup.getObjectByName('citadelCore');
    if (core) {
      core.rotation.y += simDt * 1.6;
      core.position.y = 1.95 + Math.sin(animTime * 2.5) * 0.14;
    }

    // Auto-start next wave
    if (!waveActive && autoStart && wave > 0) {
      autoStartTimer += rawDt;
      if (autoStartTimer >= 1.4) {
        autoStartTimer = 0;
        launchNextWave();
      }
    }

    // Spawn scheduled enemies
    if (waveActive) {
      waveClock += simDt;
      const diff = TD_DIFFICULTIES[currentDiffId];
      while (spawnQueue.length > 0 && spawnQueue[0].time <= waveClock) {
        const item = spawnQueue.shift()!;
        const v = item.variant;
        const startPos = samplePathPosition(0);
        const scaledHp = Math.max(10, Math.round(v.hp * diff.hpMult));
        const scaledShield = Math.round(v.shield * diff.hpMult);
        enemies.push({
          id: nextEntityId++,
          variant: v,
          hp: scaledHp,
          maxHp: scaledHp,
          shield: scaledShield,
          maxShield: scaledShield,
          pathDist: 0,
          x: startPos.x,
          z: startPos.z,
          angle: startPos.angle,
          slowFactor: 0,
          slowTimer: 0,
          stunTimer: 0,
          dotDps: 0,
          dotTimer: 0,
          brittleBonus: 0,
          brittleTimer: 0,
          revealedCamo: false,
          dead: false,
        });
      }
    }

    // Update enemies
    const diffSpeed = TD_DIFFICULTIES[currentDiffId].speedMult;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) {
        enemies.splice(i, 1);
        continue;
      }
      if (e.slowTimer > 0) {
        e.slowTimer -= simDt;
        if (e.slowTimer <= 0) e.slowFactor = 0;
      }
      if (e.brittleTimer > 0) {
        e.brittleTimer -= simDt;
        if (e.brittleTimer <= 0) e.brittleBonus = 0;
      }
      if (e.dotTimer > 0) {
        e.dotTimer -= simDt;
        damageEnemy(e, e.dotDps * simDt, true, 1, 0);
        if (e.dead) {
          enemies.splice(i, 1);
          continue;
        }
      }
      if (e.variant.regen > 0 && e.hp < e.maxHp && e.dotTimer <= 0) {
        e.hp = Math.min(e.maxHp, e.hp + e.variant.regen * simDt);
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= simDt;
      } else {
        const effSpeed = e.variant.speed * diffSpeed * (1 - e.slowFactor);
        e.pathDist += effSpeed * simDt;
        const pos = samplePathPosition(e.pathDist);
        e.x = pos.x;
        e.z = pos.z;
        e.angle = pos.angle;
      }

      // Check road traps
      for (let ti = traps.length - 1; ti >= 0; ti--) {
        const tr = traps[ti];
        if (Math.hypot(e.x - tr.x, e.z - tr.z) <= 0.85) {
          tr.charges -= 1;
          if (tr.def.splashRadius > 1.0) {
            for (const o of enemies) {
              if (!o.dead && Math.hypot(o.x - tr.x, o.z - tr.z) <= tr.def.splashRadius) {
                damageEnemy(o, tr.def.damage, true, 1, 0, {
                  slowFactor: tr.def.slowFactor,
                  slowDuration: tr.def.slowDuration,
                  deCamo: true,
                });
              }
            }
          } else {
            damageEnemy(e, tr.def.damage, true, 1, 0, { deCamo: true });
          }
          if (tr.charges <= 0) {
            trapGroup.remove(tr.mesh);
            traps.splice(ti, 1);
          }
          if (e.dead) break;
        }
      }
      if (e.dead) {
        enemies.splice(i, 1);
        continue;
      }

      // Reached fortress exit
      if (e.pathDist >= totalPathLen) {
        enemies.splice(i, 1);
        lives = Math.max(0, lives - e.variant.leakCost);
        vexoraSfx.hit();
        stage.triggerShake(0.32);
        if (lives <= 0) {
          gameOver = true;
          const summary = callbacks.onGameOver(score, victoryReached, `Defended to Wave ${wave} (${totalKills} enemies defeated)!`);
          stage.triggerAiReaction('player_lose', `Breached on Wave ${wave}!`);
          stage.showGameOver(
            'FORTRESS BREACHED',
            summary,
            () => resetMatch(),
            callbacks.onOpenShop,
            callbacks.onBackToHub
          );
          return;
        }
      }
    }

    // Update towers
    for (const t of towers) {
      if (t.stats.fireRate <= 0) {
        // Support / Economy ambient rotation
        t.headGroup.rotation.y += simDt * 1.1;
        continue;
      }
      t.cooldown -= simDt;
      if (t.cooldown <= 0) {
        const target = pickTargetForTower(t);
        if (target) {
          fireTower(t, target);
          t.cooldown = 1 / Math.max(0.1, t.stats.fireRate * t.buffRateMult);
        }
      }
    }

    // Update pooled projectiles
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = projectiles[i];
      if (!p.active) continue;
      p.life -= simDt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const tgt = enemies.find((en) => en.id === p.targetId && !en.dead);
      if (tgt) {
        const dx = tgt.x - p.x;
        const dz = tgt.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d <= 0.55) {
          p.active = false;
          if (p.splashRadius > 0) {
            for (const o of enemies) {
              if (!o.dead && Math.hypot(o.x - tgt.x, o.z - tgt.z) <= p.splashRadius) {
                damageEnemy(o, p.damage, p.popsArmored, p.bossBonus, p.sourceTowerId, {
                  slowFactor: p.slowFactor,
                  slowDuration: p.slowDuration,
                  dotDamage: p.dotDamage,
                  dotDuration: p.dotDuration,
                  stunDuration: p.stunDuration,
                  deCamo: p.deCamo,
                  brittleBonus: p.brittleBonus,
                });
              }
            }
            stage.particles.burst(tmpVec3.set(tgt.x, 0.6, tgt.z), p.color, 7, 7);
          } else {
            damageEnemy(tgt, p.damage, p.popsArmored, p.bossBonus, p.sourceTowerId, {
              slowFactor: p.slowFactor,
              slowDuration: p.slowDuration,
              dotDamage: p.dotDamage,
              dotDuration: p.dotDuration,
              stunDuration: p.stunDuration,
              deCamo: p.deCamo,
              brittleBonus: p.brittleBonus,
            });
          }
          continue;
        }
        p.vx = (dx / d) * p.speed;
        p.vz = (dz / d) * p.speed;
      }
      p.x += p.vx * simDt;
      p.z += p.vz * simDt;
    }

    // Update beam effects
    for (const b of beamPool) {
      if (b.life > 0) {
        b.life -= rawDt;
        b.mat.opacity = Math.max(0, b.life / b.maxLife);
        if (b.life <= 0) b.line.visible = false;
      }
    }

    // Check wave completion
    if (waveActive && spawnQueue.length === 0 && enemies.length === 0) {
      waveActive = false;
      const foundryIncome = towers.reduce((s, tw) => s + tw.stats.incomePerWave, 0);
      const waveBonus = activePlan.clearBonus + foundryIncome;
      cash += waveBonus;
      score += 40 + wave * 15;
      callbacks.onScore(score);
      vexoraSfx.win();

      const diff = TD_DIFFICULTIES[currentDiffId];
      const vexCoins = Math.max(1, Math.round((1 + wave * 0.16) * diff.coinMult));
      callbacks.onCoinsEarned?.(vexCoins, `Wave ${wave} Clear`);
      stage.showFloatingPopup(
        `✅ WAVE ${wave} CLEAR! +$${waveBonus}${foundryIncome > 0 ? ` (🏭+$${foundryIncome})` : ''}`,
        '#4ade80'
      );

      if (!endlessMode && wave >= diff.targetWaves) {
        victoryReached = true;
        endlessMode = true;
        callbacks.onCoinsEarned?.(Math.round(25 * diff.coinMult), 'Fortress Victory');
        stage.triggerAiReaction('player_win', `Conquered ${TD_MAPS[currentMapIdx].name} (${diff.label})! Endless Mode unlocked!`);
        stage.showFloatingPopup(`🏆 VICTORY! Endless Mode Active!`, '#facc15');
      }
      renderTopBar();
      renderDock();
      if (selectedTowerId !== null) renderInspector();
    }

    // Throttled HUD refresh while wave is active
    uiSyncTimer += rawDt;
    if (uiSyncTimer >= 0.28) {
      uiSyncTimer = 0;
      renderTopBar();
      renderDock();
      if (selectedTowerId !== null) renderInspector();
    }
  };

  const prevShapeCount: Record<EnemyShape, number> = {
    drone: MAX_ENEMIES_PER_SHAPE,
    walker: MAX_ENEMIES_PER_SHAPE,
    speeder: MAX_ENEMIES_PER_SHAPE,
    heavy: MAX_ENEMIES_PER_SHAPE,
  };
  let prevShieldCount = MAX_SHIELD_INSTANCES;
  let prevHpCount = MAX_HP_INSTANCES;
  const projWasActive = new Uint8Array(MAX_PROJECTILES);
  projWasActive.fill(1);
  const ENEMY_SHAPES: EnemyShape[] = ['drone', 'walker', 'speeder', 'heavy'];

  const syncInstancedMeshes = () => {
    const shapeIdx: Record<EnemyShape, number> = { drone: 0, walker: 0, speeder: 0, heavy: 0 };
    let shieldIdx = 0;
    let hpIdx = 0;

    for (const e of enemies) {
      const sh = e.variant.shape;
      const idx = shapeIdx[sh];
      if (idx < MAX_ENEMIES_PER_SHAPE) {
        shapeIdx[sh] = idx + 1;
        const s = e.variant.scale * 1.35;
        const bob = sh === 'drone' ? 0.68 + Math.sin(animTime * 5 + e.id) * 0.12 : s * 0.56;
        dummy.position.set(e.x, bob, e.z);
        dummy.rotation.set(0, e.angle, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        enemyPools[sh].setMatrixAt(idx, dummy.matrix);

        let col = e.variant.color;
        if (e.slowTimer > 0) col = 0x22d3ee;
        else if (e.dotTimer > 0) col = 0x84cc16;
        else if (e.variant.camo && !e.revealedCamo) col = 0x334155;
        enemyPools[sh].setColorAt(idx, tmpColor.setHex(col));
      }

      if (e.shield > 0 && shieldIdx < MAX_SHIELD_INSTANCES) {
        const s = e.variant.scale * 1.15;
        dummy.position.set(e.x, 0.55, e.z);
        dummy.rotation.set(0, animTime * 2, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        shieldPool.setMatrixAt(shieldIdx++, dummy.matrix);
      }

      if (e.hp < e.maxHp && hpIdx < MAX_HP_INSTANCES) {
        const pct = Math.max(0.05, e.hp / e.maxHp);
        const w = (e.variant.boss ? 2.1 : 0.95) * pct;
        dummy.position.set(e.x, e.variant.scale * 1.35 + 0.45, e.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(w, 1, 1);
        dummy.updateMatrix();
        hpBarPool.setMatrixAt(hpIdx, dummy.matrix);
        hpBarPool.setColorAt(hpIdx, tmpColor.setHex(pct > 0.5 ? 0x22c55e : pct > 0.25 ? 0xfacc15 : 0xef4444));
        hpIdx++;
      }
    }

    // Only clear slots that were previously active, and only upload buffers when dirty
    for (let s = 0; s < ENEMY_SHAPES.length; s++) {
      const sh = ENEMY_SHAPES[s];
      const count = shapeIdx[sh];
      const prev = prevShapeCount[sh];
      if (count > 0 || prev > 0) {
        const pool = enemyPools[sh];
        for (let i = count; i < prev; i++) {
          pool.setMatrixAt(i, zeroMat);
        }
        pool.instanceMatrix.needsUpdate = true;
        if (count > 0 && pool.instanceColor) pool.instanceColor.needsUpdate = true;
        prevShapeCount[sh] = count;
      }
    }

    if (shieldIdx > 0 || prevShieldCount > 0) {
      for (let i = shieldIdx; i < prevShieldCount; i++) shieldPool.setMatrixAt(i, zeroMat);
      shieldPool.instanceMatrix.needsUpdate = true;
      prevShieldCount = shieldIdx;
    }

    if (hpIdx > 0 || prevHpCount > 0) {
      for (let i = hpIdx; i < prevHpCount; i++) hpBarPool.setMatrixAt(i, zeroMat);
      hpBarPool.instanceMatrix.needsUpdate = true;
      if (hpIdx > 0 && hpBarPool.instanceColor) hpBarPool.instanceColor.needsUpdate = true;
      prevHpCount = hpIdx;
    }

    // Projectiles — only touch active or newly-deactivated slots
    let projDirty = false;
    let projColorDirty = false;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = projectiles[i];
      if (p.active) {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        projPool.setMatrixAt(i, dummy.matrix);
        projPool.setColorAt(i, tmpColor.setHex(p.color));
        projWasActive[i] = 1;
        projDirty = true;
        projColorDirty = true;
      } else if (projWasActive[i]) {
        projPool.setMatrixAt(i, zeroMat);
        projWasActive[i] = 0;
        projDirty = true;
      }
    }
    if (projDirty) projPool.instanceMatrix.needsUpdate = true;
    if (projColorDirty && projPool.instanceColor) projPool.instanceColor.needsUpdate = true;
  };

  // =========================================================================
  // RESET & ANIMATION LOOP
  // =========================================================================
  const resetMatch = () => {
    const diff = TD_DIFFICULTIES[currentDiffId];
    paused = false;
    gameOver = false;
    victoryReached = false;
    endlessMode = false;
    wave = 0;
    waveActive = false;
    lives = diff.lives;
    cash = diff.startCash;
    score = 0;
    totalKills = 0;
    autoStartTimer = 0;
    selectedShopItem = null;
    selectedTowerId = null;
    spawnQueue = [];
    enemies.length = 0;
    towers.length = 0;
    traps.length = 0;
    for (const p of projectiles) p.active = false;
    for (const b of beamPool) {
      b.life = 0;
      b.line.visible = false;
    }

    clearGroup(towerGroup);
    clearGroup(trapGroup);
    buildMap3D(TD_MAPS[currentMapIdx]);
    stage.particles.clear();
    stage.hideOverlays();
    modalEl.classList.add('hidden');
    callbacks.onScore(0);
    callbacks.onStatus?.(
      `${TD_MAPS[currentMapIdx].name} · ${diff.label} · 120 Tower Variants & ${ENEMY_VARIANTS.length} Enemies`
    );
    renderTopBar();
    renderDock();
    renderInspector();
    updateRangeVisual();
    syncInstancedMeshes();
  };

  resetMatch();

  let rafId = 0;
  let lastTs = performance.now();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) {
      lastTs = now;
      return;
    }
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    stepSim(dt);
    stage.particles.update(dt);
    stage.applyShake(baseCamPos, dt);
    stage.camera.lookAt(0, 0, 1.0);
    syncInstancedMeshes();
    stage.renderer.render(stage.scene, stage.camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: resetMatch,
    getScore: () => score,
    simStep: (dt) => {
      stepSim(dt);
      stage.particles.update(dt);
      syncInstancedMeshes();
      stage.renderer.render(stage.scene, stage.camera);
    },
    setDifficulty: (d) => {
      currentDiffId = mapPortalDiffToTd(d);
      resetMatch();
    },
    setQuality: (q) => stage.applyQuality(q),
    setPaused: (p) => {
      paused = p;
      stage.showPause(
        paused,
        () => {
          paused = false;
          stage.showPause(false, () => {}, resetMatch, callbacks.onOpenShop);
        },
        resetMatch,
        callbacks.onOpenShop
      );
    },
    setSkin: (sk) => {
      currentSkin = sk;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      stage.renderer.domElement.removeEventListener('pointermove', onPointerMove);
      stage.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      stage.renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      tdRoot.remove();
      stage.dispose();
    },
  };
}
