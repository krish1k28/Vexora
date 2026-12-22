import * as THREE from 'three';
import { CustomTrackConfig, CustomTrackShape, MorphState, TrackSegmentPreset } from './types';

export interface TrackFrame {
  t: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number;
  bankAngle: number;
}

export function createScratchFrame(): TrackFrame {
  return {
    t: 0,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(0, 0, -1),
    normal: new THREE.Vector3(0, 1, 0),
    right: new THREE.Vector3(1, 0, 0),
    curvature: 0,
    bankAngle: 0,
  };
}

export interface BoostPadDef {
  t: number;
  lateral: number;
  length: number;
  width: number;
  mesh: THREE.Mesh;
}

export interface StuntRampDef {
  t: number;
  lateral: number;
  length: number;
  width: number;
  launchVel: number;
  mesh: THREE.Group;
}

export interface MorphPadDef {
  t: number;
  lateral: number;
  length: number;
  width: number;
  targetMorph: Exclude<MorphState, 'standard'>;
  sectionEndT: number;
  mesh: THREE.Group;
}

export interface ShortcutBarrierDef {
  t: number;
  lateral: number;
  width: number;
  mesh: THREE.Group;
  active: boolean;
  respawnTimer: number;
  worldPos: THREE.Vector3;
}

export interface CrushableBlockDef {
  t: number;
  lateral: number;
  mesh: THREE.Mesh;
  active: boolean;
  respawnTimer: number;
  worldPos: THREE.Vector3;
}

export interface DestructiblePropDef {
  kind: 'cone' | 'barrier';
  instanceIndex: number;
  t: number;
  lateral: number;
  restPos: THREE.Vector3;
  restQuat: THREE.Quaternion;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  state: 'intact' | 'flying' | 'respawning';
  timer: number;
}

export const PRESET_TRACK_SHAPES: Record<Exclude<CustomTrackShape, 'custom_spline'>, Array<[number, number, number]>> = {
  speedway: [
    [0, 10, 0],
    [0, 10, -95],
    [42, 16, -170],
    [135, 26, -195],
    [215, 20, -145],
    [230, 8, -55],
    [165, 3, 20],
    [195, 14, 115],
    [140, 26, 190],
    [40, 22, 185],
    [-35, 12, 130],
    [-28, 10, 65],
  ],
  sky_oval: [
    [0, 12, 0],
    [0, 14, -110],
    [55, 24, -195],
    [165, 30, -195],
    [225, 22, -110],
    [225, 14, 0],
    [175, 18, 110],
    [65, 20, 135],
    [-15, 14, 85],
  ],
  figure_eight: [
    [0, 10, 0],
    [0, 10, -90],
    [70, 24, -165],
    [170, 28, -140],
    [195, 18, -40],
    [100, 22, 30], // elevated coastal overpass
    [10, 8, 95],
    [45, 6, 190],
    [155, 14, 205],
    [195, 12, 115],
    [100, 4, 30], // underpass
    [-15, 8, 55],
  ],
  twister: [
    [0, 10, 0],
    [0, 12, -95],
    [-70, 22, -160],
    [25, 30, -220],
    [135, 24, -170],
    [95, 12, -85],
    [195, 16, -35],
    [235, 28, 65],
    [145, 24, 155],
    [55, 12, 115],
    [-40, 16, 155],
    [-65, 10, 70],
  ],
  stunt_park: [
    [0, 10, 0],
    [0, 14, -100],
    [65, 34, -185],
    [175, 48, -175],
    [245, 22, -85],
    [195, 10, 15],
    [115, 32, 75],
    [165, 46, 175],
    [75, 20, 220],
    [-35, 14, 165],
    [-45, 10, 75],
  ],
  canyon_drift: [
    [0, 12, 0],
    [0, 14, -95],
    [-85, 24, -155],
    [-15, 32, -235],
    [110, 26, -210],
    [175, 16, -120],
    [90, 14, -45],
    [195, 22, 45],
    [140, 28, 165],
    [25, 18, 195],
    [-65, 12, 120],
  ],
  hyper_loop: [
    [0, 12, 0],
    [0, 18, -110],
    [70, 48, -195],
    [190, 62, -170],
    [250, 34, -60],
    [180, 14, 40],
    [230, 42, 150],
    [120, 56, 220],
    [0, 24, 175],
    [-55, 14, 85],
  ],
  coastal_bridge: [
    [0, 18, 0],
    [0, 24, -130],
    [60, 30, -230],
    [185, 28, -230],
    [255, 22, -120],
    [245, 18, 25],
    [185, 24, 150],
    [65, 24, 175],
    [-25, 20, 105],
  ],
};

export function createBlankStarterWaypoints(): Array<[number, number, number]> {
  return [
    [0, 10, 0],
    [0, 10, -90],
    [95, 14, -140],
    [180, 12, -70],
    [150, 10, 45],
    [55, 10, 80],
  ];
}

export function autoCloseLoopWaypoints(
  waypoints: Array<[number, number, number]>
): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = waypoints.map((p) => [p[0], p[1], p[2]]);
  if (pts.length < 3 || pts.length >= 34) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const dist = Math.hypot(first[0] - last[0], first[2] - last[2]);
  if (dist > 130) {
    const mx = Math.round((first[0] + last[0]) * 0.5);
    const my = Math.round((first[1] + last[1]) * 0.5);
    const mz = Math.round((first[2] + last[2]) * 0.5);
    pts.push([mx, Math.max(6, Math.min(82, my)), mz]);
  }
  return pts;
}

export function smoothWaypoints(
  waypoints: Array<[number, number, number]>
): Array<[number, number, number]> {
  const n = waypoints.length;
  if (n < 4) return waypoints;
  return waypoints.map((cur, i) => {
    const prev = waypoints[(i - 1 + n) % n];
    const next = waypoints[(i + 1) % n];
    return [
      Math.round(cur[0] * 0.6 + (prev[0] + next[0]) * 0.2),
      Math.round(Math.max(6, Math.min(82, cur[1] * 0.6 + (prev[1] + next[1]) * 0.2))),
      Math.round(cur[2] * 0.6 + (prev[2] + next[2]) * 0.2),
    ];
  });
}

export function reverseWaypoints(
  waypoints: Array<[number, number, number]>
): Array<[number, number, number]> {
  if (waypoints.length < 4) return waypoints;
  const [first, ...rest] = waypoints;
  return [first, ...rest.reverse()];
}

export function mirrorWaypoints(
  waypoints: Array<[number, number, number]>
): Array<[number, number, number]> {
  if (waypoints.length < 4) return waypoints;
  const avgX = waypoints.reduce((s, p) => s + p[0], 0) / waypoints.length;
  return waypoints.map((p) => [
    Math.round(Math.max(-360, Math.min(360, avgX * 2 - p[0]))),
    p[1],
    p[2],
  ]);
}

export function scaleWaypoints(
  waypoints: Array<[number, number, number]>,
  factor: number
): Array<[number, number, number]> {
  if (waypoints.length < 4) return waypoints;
  const cx = waypoints.reduce((s, p) => s + p[0], 0) / waypoints.length;
  const cz = waypoints.reduce((s, p) => s + p[2], 0) / waypoints.length;
  return waypoints.map((p) => [
    Math.round(Math.max(-360, Math.min(360, cx + (p[0] - cx) * factor))),
    Math.round(Math.max(6, Math.min(82, p[1]))),
    Math.round(Math.max(-360, Math.min(360, cz + (p[2] - cz) * factor))),
  ]);
}

export function generateRandomWaypoints(): Array<[number, number, number]> {
  const count = 9 + Math.floor(Math.random() * 4);
  const pts: Array<[number, number, number]> = [];
  const baseRadius = 125 + Math.random() * 45;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const rad = baseRadius * (0.72 + Math.random() * 0.56);
    const x = Math.round(Math.cos(angle) * rad + 75);
    const z = Math.round(Math.sin(angle) * rad - 10);
    const y = Math.round(10 + Math.sin(angle * 2 + Math.random()) * 14 + 10);
    pts.push([
      Math.max(-320, Math.min(320, x)),
      Math.max(8, Math.min(54, y)),
      Math.max(-320, Math.min(320, z)),
    ]);
  }
  return pts;
}

export function appendTrackSegment(
  waypoints: Array<[number, number, number]>,
  preset: TrackSegmentPreset
): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = waypoints.map((p) => [p[0], p[1], p[2]]);
  if (pts.length < 2 || pts.length >= 32) return pts;

  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  let dx = last[0] - prev[0];
  let dz = last[2] - prev[2];
  const len = Math.hypot(dx, dz) || 1;
  dx /= len;
  dz /= len;
  // Right perpendicular in XZ
  const rx = -dz;
  const rz = dx;

  const clampPt = (x: number, y: number, z: number): [number, number, number] => [
    Math.round(Math.max(-360, Math.min(360, x))),
    Math.round(Math.max(6, Math.min(82, y))),
    Math.round(Math.max(-360, Math.min(360, z))),
  ];

  switch (preset) {
    case 'straight':
      pts.push(clampPt(last[0] + dx * 85, last[1], last[2] + dz * 85));
      break;
    case 'left_curve':
      pts.push(clampPt(last[0] + dx * 60 - rx * 55, last[1] + 4, last[2] + dz * 60 - rz * 55));
      break;
    case 'right_curve':
      pts.push(clampPt(last[0] + dx * 60 + rx * 55, last[1] + 4, last[2] + dz * 60 + rz * 55));
      break;
    case 'hairpin':
      pts.push(clampPt(last[0] + dx * 55 + rx * 28, last[1] + 6, last[2] + dz * 55 + rz * 28));
      pts.push(clampPt(last[0] + dx * 20 + rx * 82, last[1] + 2, last[2] + dz * 20 + rz * 82));
      break;
    case 'ramp_elev':
      pts.push(clampPt(last[0] + dx * 70, last[1] + 24, last[2] + dz * 70));
      pts.push(clampPt(last[0] + dx * 135, Math.max(10, last[1] + 4), last[2] + dz * 135));
      break;
    case 'split_sbend':
      pts.push(clampPt(last[0] + dx * 50 + rx * 45, last[1] + 6, last[2] + dz * 50 + rz * 45));
      pts.push(clampPt(last[0] + dx * 105 - rx * 38, last[1] - 2, last[2] + dz * 105 - rz * 38));
      break;
    case 'sky_loop':
      pts.push(clampPt(last[0] + dx * 45 + rx * 30, last[1] + 34, last[2] + dz * 45 + rz * 30));
      pts.push(clampPt(last[0] + dx * 20 + rx * 78, last[1] + 54, last[2] + dz * 20 + rz * 78));
      pts.push(clampPt(last[0] + dx * 85 + rx * 62, last[1] + 18, last[2] + dz * 85 + rz * 62));
      break;
    case 'corkscrew':
      pts.push(clampPt(last[0] + dx * 52 + rx * 42, last[1] + 16, last[2] + dz * 52 + rz * 42));
      pts.push(clampPt(last[0] + dx * 24 + rx * 92, last[1] + 34, last[2] + dz * 24 + rz * 92));
      pts.push(clampPt(last[0] - dx * 22 + rx * 66, last[1] + 44, last[2] - dz * 22 + rz * 66));
      pts.push(clampPt(last[0] + dx * 45 + rx * 18, last[1] + 14, last[2] + dz * 45 + rz * 18));
      break;
    case 'split_fork':
      pts.push(clampPt(last[0] + dx * 48 - rx * 52, last[1] + 8, last[2] + dz * 48 - rz * 52));
      pts.push(clampPt(last[0] + dx * 108 + rx * 52, last[1] + 12, last[2] + dz * 108 + rz * 52));
      pts.push(clampPt(last[0] + dx * 160, last[1] + 4, last[2] + dz * 160));
      break;
    case 'tunnel_sec':
      pts.push(clampPt(last[0] + dx * 65, Math.max(8, last[1] - 4), last[2] + dz * 65));
      pts.push(clampPt(last[0] + dx * 130, last[1], last[2] + dz * 130));
      break;
    case 'sky_bridge':
      pts.push(clampPt(last[0] + dx * 70, last[1] + 22, last[2] + dz * 70));
      pts.push(clampPt(last[0] + dx * 145, last[1] + 22, last[2] + dz * 145));
      break;
    case 'chicane':
      pts.push(clampPt(last[0] + dx * 38 + rx * 30, last[1], last[2] + dz * 38 + rz * 30));
      pts.push(clampPt(last[0] + dx * 76 - rx * 30, last[1], last[2] + dz * 76 - rz * 30));
      pts.push(clampPt(last[0] + dx * 114, last[1], last[2] + dz * 114));
      break;
    case 'mega_jump':
      pts.push(clampPt(last[0] + dx * 60, last[1] + 34, last[2] + dz * 60));
      pts.push(clampPt(last[0] + dx * 135, Math.max(8, last[1] - 6), last[2] + dz * 135));
      break;
  }

  return pts.slice(0, 34);
}

export interface StaticTrackTrapDef {
  kind: 'oil' | 'slime';
  t: number;
  lateral: number;
}

export class TrackSystem {
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly totalLength: number;
  public readonly roadWidth: number;
  public readonly halfWidth: number;
  public readonly surfaceType: 'asphalt' | 'wet' | 'sand' | 'ice' | 'dirt' | 'neon_glass' | 'boost_strip';
  public readonly surfaceGrip: number;
  public readonly surfaceSpeedMult: number;
  public readonly bankBias: number;
  public readonly samples: TrackFrame[] = [];
  public readonly sampleCount: number;
  public readonly group = new THREE.Group();
  public readonly boostPads: BoostPadDef[] = [];
  public readonly stuntRamps: StuntRampDef[] = [];
  public readonly morphPads: MorphPadDef[] = [];
  public readonly shortcutBarriers: ShortcutBarrierDef[] = [];
  public readonly crushables: CrushableBlockDef[] = [];
  public readonly destructibles: DestructiblePropDef[] = [];
  public readonly customBladeTs: number[] = [];
  public readonly customCrateCoords: Array<{ t: number; lateral: number }> = [];
  public readonly customCoinCoords: Array<{ t: number; lateral: number }> = [];
  public readonly customStaticTraps: StaticTrackTrapDef[] = [];
  public readonly minimapPoints: Array<{ x: number; z: number }> = [];

  public roadMesh!: THREE.Mesh;
  public roadMaterial!: THREE.MeshStandardMaterial;

  private lowDetail: boolean;
  private boostMaterials: THREE.MeshStandardMaterial[] = [];
  private waterMaterials: THREE.MeshStandardMaterial[] = [];
  private oceanMaterial: THREE.MeshStandardMaterial | null = null;
  private oceanTime = 0;

  private coneInstMesh: THREE.InstancedMesh | null = null;
  private barrierInstMesh: THREE.InstancedMesh | null = null;
  private readonly propDummy = new THREE.Object3D();

  public readonly nitroCanisters: Array<{ t: number; lateral: number; mesh: THREE.Group; active: boolean; respawnTimer: number }> = [];

  constructor(
    asphaltTexture: THREE.Texture | null,
    customConfig?: CustomTrackConfig | null,
    lowDetail = false,
    options?: { mirrorX?: boolean; reverseDir?: boolean; extraStuntRamps?: boolean }
  ) {
    this.lowDetail = lowDetail;
    this.sampleCount = lowDetail ? 260 : 440;

    const widthPreset = customConfig?.roadWidthPreset || 'standard';
    this.roadWidth = widthPreset === 'narrow' ? 16 : widthPreset === 'highway' ? 30 : 22;
    this.halfWidth = this.roadWidth * 0.5;
    this.bankBias = customConfig?.bankBias ?? 0;
    this.surfaceType = customConfig?.surfaceType || 'asphalt';
    this.surfaceGrip =
      this.surfaceType === 'ice'
        ? 0.56
        : this.surfaceType === 'wet'
          ? 0.72
          : this.surfaceType === 'dirt'
            ? 0.78
            : this.surfaceType === 'sand'
              ? 0.84
              : this.surfaceType === 'neon_glass'
                ? 0.92
                : 1.0;
    this.surfaceSpeedMult =
      this.surfaceType === 'boost_strip'
        ? 1.14
        : this.surfaceType === 'neon_glass'
          ? 1.05
          : this.surfaceType === 'ice'
            ? 1.03
            : this.surfaceType === 'dirt'
              ? 0.96
              : this.surfaceType === 'sand'
                ? 0.93
                : 1.0;

    let waypoints: Array<[number, number, number]>;
    if (customConfig && customConfig.waypoints && customConfig.waypoints.length >= 4) {
      waypoints = customConfig.waypoints;
    } else {
      const shape =
        customConfig && customConfig.shape !== 'custom_spline' ? customConfig.shape : 'speedway';
      waypoints = PRESET_TRACK_SHAPES[shape] || PRESET_TRACK_SHAPES.speedway;
    }

    if (options?.mirrorX) {
      waypoints = mirrorWaypoints(waypoints);
    }
    if (options?.reverseDir) {
      waypoints = reverseWaypoints(waypoints);
    }

    const pts = waypoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    this.totalLength = this.curve.getLength();

    this.buildFrames();
    this.buildMinimapPoints();
    this.buildRoadMesh(asphaltTexture);
    this.buildGuardRails();
    this.buildViaductPiers();

    if (customConfig) {
      this.buildCustomPieces(customConfig);
    } else {
      this.buildDefaultTrackFeatures(Boolean(options?.extraStuntRamps));
    }

    this.buildCoastalCityEnvironment();
    this.buildDestructibleProps();
  }

  private buildDefaultTrackFeatures(extraStuntRamps = false): void {
    const padDefs = [
      { t: 0.08, lateral: 0 },
      { t: 0.25, lateral: -3.2 },
      { t: 0.45, lateral: 2.8 },
      { t: 0.68, lateral: 0 },
      { t: 0.90, lateral: -2.2 },
    ];
    for (const p of padDefs) this.addBoostPad(p.t, p.lateral);

    this.addStuntRamp(0.16, 0, extraStuntRamps ? 33 : 23, extraStuntRamps);
    this.addStuntRamp(0.41, -1.5, extraStuntRamps ? 35 : 25, extraStuntRamps);
    this.addStuntRamp(0.71, 1.5, extraStuntRamps ? 34 : 24, extraStuntRamps);
    this.addStuntRamp(0.94, 0, extraStuntRamps ? 32 : 22, extraStuntRamps);

    if (extraStuntRamps) {
      this.addStuntRamp(0.05, 0, 34, true);
      this.addStuntRamp(0.29, 0, 36, true);
      this.addStuntRamp(0.57, 0, 35, true);
      this.addStuntRamp(0.83, 0, 34, true);
    }

    this.addMorphPad(0.30, 0, 'glider', 0.39);
    this.addMorphPad(0.55, 0, 'hovercraft', 0.65);
    this.addMorphPad(0.77, 0, 'monster', 0.87);

    // 3 High-Risk Smashable Shortcut Neon Barriers!
    this.addShortcutBarrier(0.21, -5.8);
    this.addShortcutBarrier(0.50, 5.8);
    this.addShortcutBarrier(0.83, -5.6);

    this.addLoopGate(0.48);
  }

  private buildCustomPieces(config: CustomTrackConfig): void {
    if (config.pieces.length === 0) {
      this.addBoostPad(0.1, 0);
      this.addStuntRamp(0.25, 0, 24);
      this.addShortcutBarrier(0.55, -5.2);
      return;
    }
    for (const piece of config.pieces) {
      switch (piece.type) {
        case 'boost_pad':
          this.addBoostPad(piece.t, piece.lateral);
          break;
        case 'stunt_ramp':
          this.addStuntRamp(piece.t, piece.lateral, 24);
          break;
        case 'mega_ramp':
          this.addStuntRamp(piece.t, piece.lateral, 36, true);
          break;
        case 'glider_pad':
          this.addMorphPad(piece.t, piece.lateral, 'glider', (piece.t + 0.09) % 1);
          break;
        case 'hover_pad':
          this.addMorphPad(piece.t, piece.lateral, 'hovercraft', (piece.t + 0.09) % 1);
          break;
        case 'monster_pad':
          this.addMorphPad(piece.t, piece.lateral, 'monster', (piece.t + 0.09) % 1);
          break;
        case 'loop_gate':
          this.addLoopGate(piece.t);
          break;
        case 'checkpoint_gate':
          this.addCheckpointGate(piece.t);
          break;
        case 'blade_hazard':
          this.customBladeTs.push(piece.t);
          break;
        case 'oil_trap':
          this.customStaticTraps.push({ kind: 'oil', t: piece.t, lateral: piece.lateral });
          break;
        case 'slime_trap':
          this.customStaticTraps.push({ kind: 'slime', t: piece.t, lateral: piece.lateral });
          break;
        case 'item_crate':
          this.customCrateCoords.push({ t: piece.t, lateral: piece.lateral });
          break;
        case 'coin_line':
          for (let k = 0; k < 5; k++) {
            this.customCoinCoords.push({
              t: (piece.t + k * 0.008) % 1,
              lateral: piece.lateral,
            });
          }
          break;
        case 'shortcut_barrier':
          this.addShortcutBarrier(piece.t, piece.lateral);
          break;
        case 'cone_cluster':
          this.addShortcutBarrier(piece.t, piece.lateral, true);
          break;
        case 'palm_tree':
          this.addCustomSceneryProp('palm_tree', piece.t, piece.lateral);
          break;
        case 'billboard_prop':
          this.addCustomSceneryProp('billboard_prop', piece.t, piece.lateral);
          break;
        case 'building_prop':
          this.addCustomSceneryProp('building_prop', piece.t, piece.lateral);
          break;
        case 'streetlamp_prop':
          this.addCustomSceneryProp('streetlamp_prop', piece.t, piece.lateral);
          break;
        case 'tunnel_arch':
          this.addTunnelArch(piece.t);
          break;
        case 'bridge_pylon':
          this.addBridgePylon(piece.t);
          break;
        case 'traffic_lane':
          this.addShortcutBarrier(piece.t, piece.lateral, true);
          break;
        case 'speed_ring':
          this.addSpeedRing(piece.t, piece.lateral);
          break;
        case 'nitro_canister':
          this.addNitroCanister(piece.t, piece.lateral);
          break;
      }
    }
  }

  private buildFrames(): void {
    const worldUp = new THREE.Vector3(0, 1, 0);
    const rawCurvature: number[] = [];

    const positions: THREE.Vector3[] = [];
    const tangents: THREE.Vector3[] = [];
    for (let i = 0; i < this.sampleCount; i++) {
      const t = i / this.sampleCount;
      positions.push(this.curve.getPointAt(t));
      tangents.push(this.curve.getTangentAt(t).normalize());
    }

    for (let i = 0; i < this.sampleCount; i++) {
      const prev = tangents[(i - 2 + this.sampleCount) % this.sampleCount];
      const next = tangents[(i + 2) % this.sampleCount];
      const cur = tangents[i];
      const delta = new THREE.Vector3().subVectors(next, prev);
      const flatRight = new THREE.Vector3().crossVectors(cur, worldUp).normalize();
      rawCurvature.push(delta.dot(flatRight));
    }

    for (let i = 0; i < this.sampleCount; i++) {
      let sum = 0;
      const win = 8;
      for (let k = -win; k <= win; k++) {
        sum += rawCurvature[(i + k + this.sampleCount) % this.sampleCount];
      }
      const avgCurv = sum / (win * 2 + 1);
      const bankAngle = THREE.MathUtils.clamp(-avgCurv * 1.45 + this.bankBias * 0.28, -0.42, 0.42);

      const tangent = tangents[i];
      const flatRight = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
      const flatNormal = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();

      const qBank = new THREE.Quaternion().setFromAxisAngle(tangent, bankAngle);
      const right = flatRight.clone().applyQuaternion(qBank).normalize();
      const normal = flatNormal.clone().applyQuaternion(qBank).normalize();

      this.samples.push({
        t: i / this.sampleCount,
        position: positions[i],
        tangent,
        normal,
        right,
        curvature: avgCurv,
        bankAngle,
      });
    }
  }

  private buildMinimapPoints(): void {
    const step = 4;
    for (let i = 0; i < this.sampleCount; i += step) {
      const p = this.samples[i].position;
      this.minimapPoints.push({ x: p.x, z: p.z });
    }
  }

  /** Zero-allocation spline sampler for 60fps hot loops! */
  public sampleAtInto(t: number, out: TrackFrame): TrackFrame {
    const wrapped = ((t % 1) + 1) % 1;
    const fIdx = wrapped * this.sampleCount;
    const i0 = Math.floor(fIdx) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const alpha = fIdx - Math.floor(fIdx);

    const a = this.samples[i0];
    const b = this.samples[i1];

    out.t = wrapped;
    out.position.lerpVectors(a.position, b.position, alpha);
    out.tangent.lerpVectors(a.tangent, b.tangent, alpha).normalize();
    out.normal.lerpVectors(a.normal, b.normal, alpha).normalize();
    out.right.crossVectors(out.tangent, out.normal).normalize();
    out.curvature = a.curvature + (b.curvature - a.curvature) * alpha;
    out.bankAngle = a.bankAngle + (b.bankAngle - a.bankAngle) * alpha;
    return out;
  }

  public sampleAt(t: number): TrackFrame {
    return this.sampleAtInto(t, createScratchFrame());
  }

  public getWorldPoint(t: number, lateral: number, heightOffset = 0): THREE.Vector3 {
    const frame = this.sampleAt(t);
    return frame.position
      .clone()
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.normal, heightOffset);
  }

  public projectPointToTrack(point: THREE.Vector3): { t: number; lateral: number } {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.sampleCount; i++) {
      const dSq = this.samples[i].position.distanceToSquared(point);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const frame = this.samples[bestIdx];
    const rel = new THREE.Vector3().subVectors(point, frame.position);
    const maxLat = Math.max(5.5, this.halfWidth - 2.2);
    const lateral = THREE.MathUtils.clamp(rel.dot(frame.right), -maxLat, maxLat);
    return { t: frame.t, lateral: Math.round(lateral * 10) / 10 };
  }

  private buildRoadMesh(asphaltTexture: THREE.Texture | null): void {
    const n = this.sampleCount;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const repeatV = this.totalLength / 18;

    for (let i = 0; i <= n; i++) {
      const frame = this.samples[i % n];
      const v = (i / n) * repeatV;

      const leftPos = frame.position.clone().addScaledVector(frame.right, -this.halfWidth);
      const rightPos = frame.position.clone().addScaledVector(frame.right, this.halfWidth);

      positions.push(leftPos.x, leftPos.y, leftPos.z, rightPos.x, rightPos.y, rightPos.z);
      normals.push(
        frame.normal.x, frame.normal.y, frame.normal.z,
        frame.normal.x, frame.normal.y, frame.normal.z
      );
      uvs.push(0, v, 1, v);

      if (i < n) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);

    if (asphaltTexture) {
      asphaltTexture.wrapS = THREE.RepeatWrapping;
      asphaltTexture.wrapT = THREE.RepeatWrapping;
      asphaltTexture.anisotropy = this.lowDetail ? 1 : 4;
    }

    const surfaceStyles: Record<
      'asphalt' | 'wet' | 'sand' | 'ice' | 'dirt' | 'neon_glass' | 'boost_strip',
      { color: number; roughness: number; metalness: number; emissive: number; emissiveIntensity: number; opacity?: number }
    > = {
      asphalt: { color: 0x9aa4b8, roughness: 0.62, metalness: 0.14, emissive: 0x000000, emissiveIntensity: 0 },
      wet: { color: 0x4b5c7a, roughness: 0.14, metalness: 0.72, emissive: 0x0a1c33, emissiveIntensity: 0.25 },
      sand: { color: 0xe6c387, roughness: 0.92, metalness: 0.04, emissive: 0x3b2a12, emissiveIntensity: 0.12 },
      ice: {
        color: 0xa5f3fc,
        roughness: 0.08,
        metalness: 0.35,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.28,
      },
      dirt: {
        color: 0xb4693e,
        roughness: 0.95,
        metalness: 0.02,
        emissive: 0x2c1408,
        emissiveIntensity: 0.08,
      },
      neon_glass: {
        color: 0x164e63,
        roughness: 0.12,
        metalness: 0.65,
        emissive: 0x00e5ff,
        emissiveIntensity: 0.42,
        opacity: 0.86,
      },
      boost_strip: {
        color: 0x1e1b4b,
        roughness: 0.2,
        metalness: 0.5,
        emissive: 0xff2a85,
        emissiveIntensity: 0.48,
      },
    };
    const style = surfaceStyles[this.surfaceType];

    this.roadMaterial = new THREE.MeshStandardMaterial({
      color: style.color,
      map: this.surfaceType === 'asphalt' || this.surfaceType === 'wet' ? asphaltTexture || undefined : undefined,
      roughness: style.roughness,
      metalness: style.metalness,
      emissive: style.emissive,
      emissiveIntensity: style.emissiveIntensity,
      transparent: Boolean(style.opacity),
      opacity: style.opacity ?? 1,
      side: THREE.DoubleSide,
    });

    this.roadMesh = new THREE.Mesh(geom, this.roadMaterial);
    this.roadMesh.receiveShadow = !this.lowDetail;
    this.group.add(this.roadMesh);

    this.buildLaneMarkings();
    this.buildStartFinishLine();
  }

  private buildLaneMarkings(): void {
    // Crisp golden-amber double center dashes + white shoulder lines (1 InstancedMesh)
    const dashGeo = new THREE.BoxGeometry(0.28, 0.04, 3.6);
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffa600,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const count = 96;
    const inst = new THREE.InstancedMesh(dashGeo, dashMat, count);
    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();

    for (let i = 0; i < count; i++) {
      const frame = this.sampleAt((i + 0.5) / count);
      dummy.position.copy(frame.position).addScaledVector(frame.normal, 0.05);
      mat4.makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      dummy.quaternion.setFromRotationMatrix(mat4);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
  }

  private buildStartFinishLine(): void {
    const frame = this.sampleAt(0);
    const cols = 12;
    const rows = 2;
    const tileW = (this.roadWidth - 0.8) / cols;
    const tileL = 1.65;
    const group = new THREE.Group();
    group.position.copy(frame.position).addScaledVector(frame.normal, 0.06);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);

    const tileGeo = new THREE.BoxGeometry(tileW * 0.98, 0.05, tileL * 0.96);
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

    const whiteInst = new THREE.InstancedMesh(tileGeo, whiteMat, 12);
    const blackInst = new THREE.InstancedMesh(tileGeo, blackMat, 12);
    const dummy = new THREE.Object3D();
    let wi = 0;
    let bi = 0;

    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        dummy.position.set(
          -(this.roadWidth - 0.8) / 2 + tileW * (c + 0.5),
          0,
          (r - 0.5) * tileL
        );
        dummy.updateMatrix();
        if ((c + r) % 2 === 0) whiteInst.setMatrixAt(wi++, dummy.matrix);
        else blackInst.setMatrixAt(bi++, dummy.matrix);
      }
    }
    whiteInst.instanceMatrix.needsUpdate = true;
    blackInst.instanceMatrix.needsUpdate = true;
    group.add(whiteInst, blackInst);
    this.group.add(group);
  }

  private buildGuardRails(): void {
    // Coastal concrete Jersey barriers + sleek coral/turquoise accent curbs (InstancedMesh)
    const count = 140;
    const segLen = (this.totalLength / count) * 0.97;
    const curbGeo = new THREE.BoxGeometry(0.82, 0.68, segLen);
    const matConcrete = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.65,
      metalness: 0.08,
    });
    const matCoral = new THREE.MeshStandardMaterial({
      color: 0xff5e7e,
      emissive: 0xff2a6d,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const matTeal = new THREE.MeshStandardMaterial({
      color: 0x00d9ff,
      emissive: 0x00a8cc,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });

    const instConcrete = new THREE.InstancedMesh(curbGeo, matConcrete, count * 2);
    const instCoral = new THREE.InstancedMesh(curbGeo, matCoral, count);
    const instTeal = new THREE.InstancedMesh(curbGeo, matTeal, count);

    let concIdx = 0;
    let coralIdx = 0;
    let tealIdx = 0;
    const dummy = new THREE.Object3D();
    const basis = new THREE.Matrix4();

    for (let i = 0; i < count; i++) {
      const frame = this.sampleAt((i + 0.5) / count);
      basis.makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      dummy.quaternion.setFromRotationMatrix(basis);

      for (const side of [-1, 1]) {
        dummy.position
          .copy(frame.position)
          .addScaledVector(frame.right, side * (this.halfWidth + 0.42))
          .addScaledVector(frame.normal, 0.32);
        dummy.updateMatrix();

        if (i % 3 === 0) {
          if (side < 0) instTeal.setMatrixAt(tealIdx++, dummy.matrix);
          else instCoral.setMatrixAt(coralIdx++, dummy.matrix);
        } else {
          instConcrete.setMatrixAt(concIdx++, dummy.matrix);
        }
      }
    }
    instConcrete.count = concIdx;
    instCoral.count = coralIdx;
    instTeal.count = tealIdx;
    instConcrete.instanceMatrix.needsUpdate = true;
    instCoral.instanceMatrix.needsUpdate = true;
    instTeal.instanceMatrix.needsUpdate = true;
    this.group.add(instConcrete, instCoral, instTeal);

    // Sleek metallic highway guard cables with subtle neon accent
    for (const side of [-1, 1]) {
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i < 110; i++) {
        const frame = this.sampleAt(i / 110);
        railPts.push(
          frame.position
            .clone()
            .addScaledVector(frame.right, side * (this.halfWidth + 0.58))
            .addScaledVector(frame.normal, 1.12)
        );
      }
      const railCurve = new THREE.CatmullRomCurve3(railPts, true);
      const tubeGeo = new THREE.TubeGeometry(railCurve, 180, 0.11, 5, true);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: side < 0 ? 0x00e5ff : 0xff6b9d,
        emissive: side < 0 ? 0x00b4d8 : 0xff2a6d,
        emissiveIntensity: 0.95,
        metalness: 0.5,
        roughness: 0.25,
      });
      this.group.add(new THREE.Mesh(tubeGeo, tubeMat));
    }
  }

  private buildViaductPiers(): void {
    // Sleek concrete coastal causeway deck beams & cylindrical support piers into the bay
    const count = 48;
    const deckGeo = new THREE.BoxGeometry(this.roadWidth + 1.2, 1.2, 2.4);
    const pierGeo = new THREE.CylinderGeometry(1.1, 1.4, 34, 8);
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.72,
      metalness: 0.1,
    });

    const deckInst = new THREE.InstancedMesh(deckGeo, concreteMat, count);
    const pierInst = new THREE.InstancedMesh(pierGeo, concreteMat, count);
    const dummy = new THREE.Object3D();
    const basis = new THREE.Matrix4();

    for (let i = 0; i < count; i++) {
      const frame = this.sampleAt(i / count);
      basis.makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());

      dummy.position.copy(frame.position).addScaledVector(frame.normal, -0.75);
      dummy.quaternion.setFromRotationMatrix(basis);
      dummy.updateMatrix();
      deckInst.setMatrixAt(i, dummy.matrix);

      // Vertical support column straight down into ocean
      dummy.position.set(frame.position.x, frame.position.y - 17.5, frame.position.z);
      dummy.quaternion.identity();
      dummy.updateMatrix();
      pierInst.setMatrixAt(i, dummy.matrix);
    }
    deckInst.instanceMatrix.needsUpdate = true;
    pierInst.instanceMatrix.needsUpdate = true;
    this.group.add(deckInst, pierInst);
  }

  private createBuildingFacadeTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    // Modern coastal glass tower facade
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#273554');
    grad.addColorStop(0.5, '#1e2b45');
    grad.addColorStop(1, '#182138');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Horizontal glass window bands with warm golden & cyan coastal reflections
    for (let row = 0; row < 28; row++) {
      const y = row * 18 + 4;
      for (let col = 0; col < 8; col++) {
        const x = col * 32 + 5;
        const r = Math.sin(row * 13.7 + col * 7.3);
        if (r > 0.35) {
          ctx.fillStyle = r > 0.72 ? '#ffe5a3' : '#7df9ff';
        } else if (r > -0.15) {
          ctx.fillStyle = '#3c527a';
        } else {
          ctx.fillStyle = '#253452';
        }
        ctx.fillRect(x, y, 22, 10);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private createBillboardTexture(title: string, subtitle: string, bgA: string, bgB: string, accent: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 512, 192);
    g.addColorStop(0, bgA);
    g.addColorStop(1, bgB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 176);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 80);

    ctx.fillStyle = accent;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(subtitle, 256, 138);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildCoastalCityEnvironment(): void {
    // 1. Shimmering Coastal Bay / Ocean Water Plane
    const waterGeo = new THREE.PlaneGeometry(1800, 1800);
    waterGeo.rotateX(-Math.PI / 2);
    this.oceanMaterial = new THREE.MeshStandardMaterial({
      color: 0x0a6c8f,
      emissive: 0x063852,
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.68,
    });
    const water = new THREE.Mesh(waterGeo, this.oceanMaterial);
    water.position.set(100, -8.5, 0);
    this.group.add(water);

    // 2. Sandy Coastal Islands / Beachfront Promenades under skyline clusters (InstancedMesh)
    const islandGeo = new THREE.CylinderGeometry(1, 1.18, 2.2, 16);
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xe9c996,
      roughness: 0.88,
      metalness: 0.04,
    });
    const islandDefs: Array<[number, number, number]> = [
      [-95, -75, 58],
      [95, -105, 52],
      [295, -80, 62],
      [110, 100, 56],
      [265, 165, 54],
      [-95, 155, 58],
      [185, -265, 66],
      [-65, -225, 52],
      [35, 255, 62],
    ];
    const islandInst = new THREE.InstancedMesh(islandGeo, sandMat, islandDefs.length);
    const dummy = new THREE.Object3D();
    islandDefs.forEach(([x, z, r], i) => {
      dummy.position.set(x, -7.8, z);
      dummy.scale.set(r, 1, r * 0.85);
      dummy.rotation.set(0, i * 0.6, 0);
      dummy.updateMatrix();
      islandInst.setMatrixAt(i, dummy.matrix);
    });
    islandInst.instanceMatrix.needsUpdate = true;
    this.group.add(islandInst);

    // 3. Coastal City Skyline High-Rises (100% InstancedMesh — sleek glass towers + neon crown bands!)
    const facadeTex = this.createBuildingFacadeTexture();
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      map: facadeTex,
      emissiveMap: facadeTex,
      emissive: 0xffd6a5,
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.55,
    });

    const crownGeo = new THREE.BoxGeometry(1.03, 1.4, 1.03);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    const towerSpecs: Array<[number, number, number, number, number]> = [];
    // Cluster sleek coastal towers on the sandy islands
    islandDefs.forEach(([ix, iz, r], idx) => {
      const count = 4 + (idx % 2);
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + idx * 0.7;
        const dist = k === 0 ? 4 : r * (0.36 + (k % 2) * 0.22);
        const bx = ix + Math.cos(ang) * dist;
        const bz = iz + Math.sin(ang) * dist;
        const w = 13 + ((idx * 7 + k * 5) % 12);
        const d = 13 + ((idx * 5 + k * 9) % 12);
        const h = 38 + ((idx * 17 + k * 23) % 68);
        towerSpecs.push([bx, bz, w, h, d]);
      }
    });

    const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, towerSpecs.length);
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, towerSpecs.length);
    const crownColors = [0xff5e7e, 0x00e5ff, 0xffd166, 0xa855f7, 0x34f5c5];
    const tmpColor = new THREE.Color();

    towerSpecs.forEach(([x, z, w, h, d], i) => {
      dummy.position.set(x, -7.2 + h * 0.5, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, (i % 4) * 0.35, 0);
      dummy.updateMatrix();
      towerInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, -7.2 + h + 0.7, z);
      dummy.scale.set(w, 1, d);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      tmpColor.setHex(crownColors[i % crownColors.length]);
      crownInst.setColorAt(i, tmpColor);
    });
    towerInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    this.group.add(towerInst, crownInst);

    // 4. Palm-Lined Boulevard & Coastal Islets (InstancedMesh: trunks + drooping tropical palm frond crowns!)
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 9.5, 6);
    trunkGeo.translate(0, 4.75, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x855a3c, roughness: 0.9 });

    // Build a single merged 7-frond drooping tropical palm crown BufferGeometry (1 draw call for all palms!)
    const frondPositions: number[] = [];
    const frondNormals: number[] = [];
    const frondIndices: number[] = [];
    const numFronds = 7;
    let vOff = 0;
    for (let f = 0; f < numFronds; f++) {
      const ang = (f / numFronds) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // 4 segments along each drooping frond blade
      const segs = [
        { r: 0.1, y: 0.2, w: 0.32 },
        { r: 1.5, y: 0.65, w: 0.68 },
        { r: 3.1, y: 0.15, w: 0.56 },
        { r: 4.5, y: -1.15, w: 0.08 },
      ];
      for (let s = 0; s < segs.length; s++) {
        const { r, y, w } = segs[s];
        const px = ca * r;
        const pz = sa * r;
        const lx = -sa * w;
        const lz = ca * w;
        // Left edge, center ridge (slightly raised), right edge
        frondPositions.push(px - lx, y - 0.12, pz - lz);
        frondPositions.push(px, y + 0.08, pz);
        frondPositions.push(px + lx, y - 0.12, pz + lz);
        frondNormals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      }
      for (let s = 0; s < segs.length - 1; s++) {
        const b = vOff + s * 3;
        frondIndices.push(b, b + 1, b + 3, b + 1, b + 4, b + 3);
        frondIndices.push(b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
      }
      vOff += segs.length * 3;
    }
    const frondGeo = new THREE.BufferGeometry();
    frondGeo.setAttribute('position', new THREE.Float32BufferAttribute(frondPositions, 3));
    frondGeo.setAttribute('normal', new THREE.Float32BufferAttribute(frondNormals, 3));
    frondGeo.setIndex(frondIndices);
    frondGeo.computeVertexNormals();

    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });

    const palmCount = this.lowDetail ? 36 : 72;
    const roadPalms = this.lowDetail ? 24 : 48;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmCount);
    const basis = new THREE.Matrix4();

    let pIdx = 0;
    let fIdx = 0;
    for (let i = 0; i < roadPalms; i++) {
      const t = (i + 0.25) / roadPalms;
      const frame = this.sampleAt(t);
      const side = i % 2 === 0 ? -1 : 1;
      const scale = 0.88 + (i % 3) * 0.2;
      const pos = frame.position
        .clone()
        .addScaledVector(frame.right, side * (this.halfWidth + 2.6))
        .addScaledVector(frame.normal, -0.4);

      dummy.position.copy(pos);
      dummy.rotation.set((i % 3 - 1) * 0.08, i * 1.1, side * -0.14);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(pIdx++, dummy.matrix);

      const topOffset = new THREE.Vector3(side * 1.1 * scale, 9.2 * scale, 0);
      dummy.position.copy(pos).add(topOffset);
      dummy.rotation.set(0.06, i * 0.85, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      frondInst.setMatrixAt(fIdx++, dummy.matrix);
    }
    for (let i = 0; i < palmCount - roadPalms; i++) {
      const isl = islandDefs[i % islandDefs.length];
      const ang = i * 1.9;
      const rad = isl[2] * 0.72;
      const pos = new THREE.Vector3(isl[0] + Math.cos(ang) * rad, -6.8, isl[1] + Math.sin(ang) * rad);
      const scale = 1.25 + (i % 3) * 0.25;
      dummy.position.copy(pos);
      dummy.rotation.set(0.08, ang, -0.12);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(pIdx++, dummy.matrix);

      const top = pos.clone().add(new THREE.Vector3(0.9 * scale, 9.2 * scale, 0));
      dummy.position.copy(top);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      frondInst.setMatrixAt(fIdx++, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    this.group.add(trunkInst, frondInst);

    // 5. Sleek Coastal Boulevard Streetlights (InstancedMesh)
    const lightCount = this.lowDetail ? 22 : 44;
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.6, 6);
    poleGeo.translate(0, 3.8, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
    const lampGeo = new THREE.BoxGeometry(1.5, 0.22, 0.48);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd166,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lightCount);
    const lampInst = new THREE.InstancedMesh(lampGeo, lampMat, lightCount);

    for (let i = 0; i < lightCount; i++) {
      const frame = this.sampleAt((i + 0.5) / lightCount);
      const side = i % 2 === 0 ? 1 : -1;
      basis.makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      dummy.quaternion.setFromRotationMatrix(basis);
      dummy.scale.setScalar(1);

      dummy.position
        .copy(frame.position)
        .addScaledVector(frame.right, side * (this.halfWidth + 1.15))
        .addScaledVector(frame.normal, 0.2);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position
        .copy(frame.position)
        .addScaledVector(frame.right, side * (this.halfWidth + 0.35))
        .addScaledVector(frame.normal, 7.7);
      dummy.updateMatrix();
      lampInst.setMatrixAt(i, dummy.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    lampInst.instanceMatrix.needsUpdate = true;
    this.group.add(poleInst, lampInst);

    // 6. Original Fictional Coastal Neon Billboards along the boulevard
    const billboards = [
      { t: 0.06, side: 1, title: 'SOLARIS GT', sub: 'COASTAL HYPER-COUPE', a: '#0f172a', b: '#4c1d95', accent: '#00f0ff' },
      { t: 0.22, side: -1, title: 'PALM WAVE', sub: 'SUNSET SYNTH RADIO 98.4', a: '#4a044e', b: '#be185d', accent: '#ffe600' },
      { t: 0.38, side: 1, title: 'TURBO BAY', sub: 'NITROUS TUNING WORKS', a: '#082f49', b: '#0e7490', accent: '#34f5c5' },
      { t: 0.57, side: -1, title: 'NEON TIDE', sub: 'BAYFRONT BEACH CLUB', a: '#3b0764', b: '#9d174d', accent: '#ff6b9d' },
      { t: 0.74, side: 1, title: 'COASTLINE 99', sub: 'MIDNIGHT APEX SERIES', a: '#1e1b4b', b: '#1d4ed8', accent: '#38bdf8' },
      { t: 0.91, side: -1, title: 'SUNRISE APEX', sub: 'GRAND PRIX BOULEVARD', a: '#451a03', b: '#b45309', accent: '#fde047' },
    ];
    const boardGeo = new THREE.BoxGeometry(11.5, 4.4, 0.45);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    const legGeo = new THREE.CylinderGeometry(0.24, 0.28, 7.5, 6);

    for (const bb of billboards) {
      const frame = this.sampleAt(bb.t);
      const grp = new THREE.Group();
      grp.position
        .copy(frame.position)
        .addScaledVector(frame.right, bb.side * (this.halfWidth + 5.8))
        .addScaledVector(frame.normal, 0.0);
      basis.makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      grp.quaternion.setFromRotationMatrix(basis);
      // Angle slightly toward oncoming drivers
      grp.rotateY(bb.side * -0.42);

      const tex = this.createBillboardTexture(bb.title, bb.sub, bb.a, bb.b, bb.accent);
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });

      const panel = new THREE.Mesh(boardGeo, [frameMat, frameMat, frameMat, frameMat, faceMat, faceMat]);
      panel.position.y = 8.4;
      grp.add(panel);

      for (const lx of [-3.6, 3.6]) {
        const leg = new THREE.Mesh(legGeo, frameMat);
        leg.position.set(lx, 3.75, 0);
        grp.add(leg);
      }
      this.group.add(grp);
    }
  }

  private buildDestructibleProps(): void {
    // Instanced destructible traffic cones & striped barriers along the highway shoulders!
    const coneCount = 36;
    const barrierCount = 16;

    const coneGeo = new THREE.ConeGeometry(0.45, 1.15, 8);
    coneGeo.translate(0, 0.58, 0);
    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      emissive: 0xff4500,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.coneInstMesh = new THREE.InstancedMesh(coneGeo, coneMat, coneCount);
    this.coneInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.coneInstMesh);

    const barGeo = new THREE.BoxGeometry(2.1, 1.05, 0.42);
    barGeo.translate(0, 0.52, 0);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xff2a6d,
      emissive: 0xd9166b,
      emissiveIntensity: 0.4,
      roughness: 0.4,
    });
    this.barrierInstMesh = new THREE.InstancedMesh(barGeo, barMat, barrierCount);
    this.barrierInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.barrierInstMesh);

    const basis = new THREE.Matrix4();

    // Place clusters of 3 cones along track shoulders
    for (let i = 0; i < coneCount; i++) {
      const cluster = Math.floor(i / 3);
      const inCluster = i % 3;
      const t = (0.04 + cluster * 0.08 + inCluster * 0.005) % 1;
      const side = cluster % 2 === 0 ? 1 : -1;
      const lateral = side * (this.halfWidth - 2.15);
      const frame = this.sampleAt(t);
      const pos = frame.position
        .clone()
        .addScaledVector(frame.right, lateral)
        .addScaledVector(frame.normal, 0.05);
      basis.makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      const quat = new THREE.Quaternion().setFromRotationMatrix(basis);

      this.propDummy.position.copy(pos);
      this.propDummy.quaternion.copy(quat);
      this.propDummy.scale.setScalar(1);
      this.propDummy.updateMatrix();
      this.coneInstMesh.setMatrixAt(i, this.propDummy.matrix);

      this.destructibles.push({
        kind: 'cone',
        instanceIndex: i,
        t,
        lateral,
        restPos: pos.clone(),
        restQuat: quat.clone(),
        pos: pos.clone(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        state: 'intact',
        timer: 0,
      });
    }
    this.coneInstMesh.instanceMatrix.needsUpdate = true;

    // Place smashable neon shoulder barriers
    for (let i = 0; i < barrierCount; i++) {
      const t = (0.07 + i * 0.06) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      const lateral = side * (this.halfWidth - 2.35);
      const frame = this.sampleAt(t);
      const pos = frame.position
        .clone()
        .addScaledVector(frame.right, lateral)
        .addScaledVector(frame.normal, 0.05);
      basis.makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
      const quat = new THREE.Quaternion().setFromRotationMatrix(basis);

      this.propDummy.position.copy(pos);
      this.propDummy.quaternion.copy(quat);
      this.propDummy.scale.setScalar(1);
      this.propDummy.updateMatrix();
      this.barrierInstMesh.setMatrixAt(i, this.propDummy.matrix);

      this.destructibles.push({
        kind: 'barrier',
        instanceIndex: i,
        t,
        lateral,
        restPos: pos.clone(),
        restQuat: quat.clone(),
        pos: pos.clone(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        state: 'intact',
        timer: 0,
      });
    }
    this.barrierInstMesh.instanceMatrix.needsUpdate = true;
  }

  public smashProp(prop: DestructiblePropDef, impactForward: THREE.Vector3, sideDir: number): void {
    if (prop.state !== 'intact') return;
    prop.state = 'flying';
    prop.timer = 1.15;
    prop.pos.copy(prop.restPos);
    prop.vel
      .copy(impactForward)
      .multiplyScalar(28 + Math.random() * 14)
      .add(new THREE.Vector3(sideDir * (10 + Math.random() * 8), 12 + Math.random() * 6, 0));
    prop.rot.set(0, 0, 0);
    prop.rotVel.set(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 18
    );
  }

  private createChevronTexture(colorA: string, colorB: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#071326';
    ctx.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 4; y++) {
      const base = y * 128;
      ctx.fillStyle = y % 2 === 0 ? colorA : colorB;
      ctx.beginPath();
      ctx.moveTo(28, base + 105);
      ctx.lineTo(128, base + 22);
      ctx.lineTo(228, base + 105);
      ctx.lineTo(228, base + 65);
      ctx.lineTo(128, base - 10);
      ctx.lineTo(28, base + 65);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private addBoostPad(t: number, lateral: number): void {
    const tex = this.createChevronTexture('#00ffaa', '#ffe600');
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    this.boostMaterials.push(mat);

    const padGeo = new THREE.PlaneGeometry(4.4, 9.5);
    padGeo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(padGeo, mat);
    const frame = this.sampleAt(t);
    mesh.position
      .copy(frame.position)
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.normal, 0.09);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    mesh.quaternion.setFromRotationMatrix(basis);
    this.group.add(mesh);

    this.boostPads.push({ t, lateral, length: 9.5, width: 4.4, mesh });
  }

  private addStuntRamp(t: number, lateral: number, launchVel: number, isMega = false): void {
    const group = new THREE.Group();
    const width = isMega ? 7.8 : 6.2;
    const length = isMega ? 11.4 : 8.4;
    const height = isMega ? 3.4 : 2.1;

    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(length, 0);
    shape.lineTo(length, height);
    shape.closePath();
    const extrude = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
    extrude.translate(-length * 0.5, 0, -width * 0.5);
    extrude.rotateY(Math.PI / 2);

    const rampMat = new THREE.MeshStandardMaterial({
      color: isMega ? 0x2e1065 : 0x1e293b,
      roughness: 0.35,
      metalness: 0.5,
    });
    const wedge = new THREE.Mesh(extrude, rampMat);
    wedge.receiveShadow = !this.lowDetail;
    group.add(wedge);

    const tex = this.createChevronTexture(isMega ? '#00f0ff' : '#ff2a85', '#ffe600');
    const topMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: isMega ? 2.1 : 1.7,
      roughness: 0.2,
    });
    this.boostMaterials.push(topMat);

    const slopeLen = Math.hypot(length, height);
    const topDeck = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.5, slopeLen), topMat);
    topDeck.rotation.x = -Math.PI / 2 + Math.atan2(height, length);
    topDeck.position.set(0, height * 0.53, 0);
    group.add(topDeck);

    const railCol = isMega ? 0x00f0ff : 0xff2a85;
    const railMat = new THREE.MeshStandardMaterial({
      color: railCol,
      emissive: railCol,
      emissiveIntensity: 1.9,
    });
    for (const side of [-width * 0.5, width * 0.5]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.45, slopeLen), railMat);
      rail.rotation.x = Math.atan2(height, length);
      rail.position.set(side, height * 0.59, 0);
      group.add(rail);
    }

    const frame = this.sampleAt(t);
    group.position
      .copy(frame.position)
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.normal, 0.06);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);

    this.stuntRamps.push({ t, lateral, length, width, launchVel, mesh: group });
  }

  private addMorphPad(
    t: number,
    lateral: number,
    targetMorph: Exclude<MorphState, 'standard'>,
    sectionEndT: number
  ): void {
    const colorMap = {
      glider: { hex: 0x38bdf8, a: '#38bdf8', b: '#e0f2fe' },
      hovercraft: { hex: 0x06b6d4, a: '#06b6d4', b: '#67e8f9' },
      monster: { hex: 0xff7b00, a: '#ff7b00', b: '#ffe600' },
    }[targetMorph];

    const group = new THREE.Group();
    const width = 10.5;
    const length = 8.5;

    const tex = this.createChevronTexture(colorMap.a, colorMap.b);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 1.8,
      roughness: 0.18,
    });
    this.boostMaterials.push(mat);

    const pad = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.12;
    group.add(pad);

    const archMat = new THREE.MeshStandardMaterial({
      color: colorMap.hex,
      emissive: colorMap.hex,
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.85,
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(width * 0.56, 0.28, 6, 16, Math.PI), archMat);
    arch.position.set(0, 0.2, 0);
    group.add(arch);

    const frame = this.sampleAt(t);
    group.position
      .copy(frame.position)
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.normal, 0.05);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);

    this.morphPads.push({ t, lateral, length, width, targetMorph, sectionEndT, mesh: group });

    if (targetMorph === 'hovercraft') {
      this.buildEnergyRiverSection(t, sectionEndT);
    } else if (targetMorph === 'monster') {
      this.buildMonsterRoughSection(t, sectionEndT);
    }
  }

  private buildEnergyRiverSection(startT: number, endT: number): void {
    const segs = 20;
    const waterTex = this.createChevronTexture('#0891b2', '#22d3ee');
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      map: waterTex,
      emissive: 0x0891b2,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
      metalness: 0.4,
    });
    this.waterMaterials.push(waterMat);

    const dtSpan = ((endT - startT) + 1) % 1;
    const segLen = (dtSpan * this.totalLength) / segs;
    const tileGeo = new THREE.PlaneGeometry(this.roadWidth - 1.2, segLen + 0.6);
    tileGeo.rotateX(-Math.PI / 2);

    // InstancedMesh instead of 20 separate draw calls!
    const inst = new THREE.InstancedMesh(tileGeo, waterMat, segs);
    const dummy = new THREE.Object3D();
    const basis = new THREE.Matrix4();

    for (let i = 0; i < segs; i++) {
      const tt = (startT + (dtSpan * (i + 0.5)) / segs) % 1;
      const f = this.sampleAt(tt);
      dummy.position.copy(f.position).addScaledVector(f.normal, 0.11);
      basis.makeBasis(f.right, f.normal, f.tangent.clone().negate());
      dummy.quaternion.setFromRotationMatrix(basis);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
  }

  private buildMonsterRoughSection(startT: number, endT: number): void {
    const dtSpan = ((endT - startT) + 1) % 1;
    const blockGeo = new THREE.CylinderGeometry(1.15, 1.35, 1.5, 8);
    const blockMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x9a3412,
      emissiveIntensity: 0.65,
      roughness: 0.55,
      metalness: 0.25,
    });

    const lanes = [-5.5, 0, 5.5];
    for (let row = 0; row < 4; row++) {
      const tt = (startT + dtSpan * (0.2 + row * 0.2)) % 1;
      for (let l = 0; l < 2; l++) {
        const lat = lanes[(row + l) % lanes.length];
        const f = this.sampleAt(tt);
        const worldPos = f.position
          .clone()
          .addScaledVector(f.right, lat)
          .addScaledVector(f.normal, 0.8);
        const mesh = new THREE.Mesh(blockGeo, blockMat);
        mesh.position.copy(worldPos);
        const basis = new THREE.Matrix4().makeBasis(f.right, f.normal, f.tangent.clone().negate());
        mesh.quaternion.setFromRotationMatrix(basis);
        this.group.add(mesh);

        this.crushables.push({
          t: tt,
          lateral: lat,
          mesh,
          active: true,
          respawnTimer: 0,
          worldPos,
        });
      }
    }
  }

  private addLoopGate(t: number): void {
    const frame = this.sampleAt(t);
    const group = new THREE.Group();
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff2a85,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const outer = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.52, 8, 22), ringMat);
    outer.position.y = 12.2;
    const inner = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.28, 6, 18), cyanMat);
    inner.position.y = 12.2;
    group.add(outer, inner);

    group.position.copy(frame.position);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);
  }

  private addCheckpointGate(t: number): void {
    const frame = this.sampleAt(t);
    const group = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffe600,
      emissive: 0xffb703,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const half = this.halfWidth + 0.6;
    for (const side of [-half, half]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 10.5, 0.9), postMat);
      post.position.set(side, 5.25, 0);
      group.add(post);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.96, 9.5, 0.28), goldMat);
      strip.position.set(side, 5.25, 0);
      group.add(strip);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth + 2.2, 1.35, 0.95), goldMat);
    header.position.set(0, 10.3, 0);
    group.add(header);

    group.position.copy(frame.position);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);
  }

  private addTunnelArch(t: number): void {
    const frame = this.sampleAt(t);
    const group = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.72,
      roughness: 0.28,
      side: THREE.DoubleSide,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const radius = this.halfWidth + 1.4;
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 26, 12, 1, true, 0, Math.PI),
      shellMat
    );
    shell.rotation.z = Math.PI / 2;
    shell.rotation.y = Math.PI / 2;
    shell.position.y = 0.2;
    group.add(shell);

    for (const zOff of [-10, 0, 10]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.15, 0.28, 6, 14, Math.PI), ribMat);
      rib.position.set(0, 0.2, zOff);
      group.add(rib);
    }

    group.position.copy(frame.position);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);
  }

  private addBridgePylon(t: number): void {
    const frame = this.sampleAt(t);
    const group = new THREE.Group();
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.45, roughness: 0.35 });
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffe600,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    });
    const half = this.halfWidth + 1.2;
    for (const sx of [-half, half]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), towerMat);
      tower.position.set(sx, 11, 0);
      group.add(tower);
      for (const cz of [-10, 10]) {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 22, 5), cableMat);
        cable.position.set(sx, 10.5, cz * 0.5);
        cable.rotation.x = cz > 0 ? -0.45 : 0.45;
        group.add(cable);
      }
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth + 3.6, 1.4, 1.2), towerMat);
    cross.position.set(0, 18.5, 0);
    group.add(cross);

    group.position.copy(frame.position);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);
  }

  private addSpeedRing(t: number, lateral: number): void {
    const frame = this.sampleAt(t);
    const group = new THREE.Group();
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffe600,
      emissive: 0xff8c00,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.34, 8, 18), ringMat);
    ring.position.set(0, 3.8, 0);
    group.add(ring);

    const worldPos = frame.position.clone().addScaledVector(frame.right, lateral);
    group.position.copy(worldPos);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);

    // Also register a boost pad underneath so driving or flying through grants a burst!
    this.addBoostPad(t, lateral);
  }

  private addNitroCanister(t: number, lateral: number): void {
    const frame = this.sampleAt(t);
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.9,
      metalness: 0.5,
      roughness: 0.2,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xffe600, emissive: 0xffb703, emissiveIntensity: 1.4 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.7, 10), bodyMat);
    tank.position.y = 1.3;
    group.add(tank);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 0.4, 8), capMat);
    cap.position.y = 2.3;
    group.add(cap);

    const worldPos = frame.position.clone().addScaledVector(frame.right, lateral);
    group.position.copy(worldPos);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);

    this.nitroCanisters.push({ t, lateral, mesh: group, active: true, respawnTimer: 0 });
  }

  private addCustomSceneryProp(
    kind: 'palm_tree' | 'billboard_prop' | 'building_prop' | 'streetlamp_prop',
    t: number,
    lateral: number
  ): void {
    const frame = this.sampleAt(t);
    const side = lateral >= 0 ? 1 : -1;
    const edgeDist =
      kind === 'building_prop'
        ? this.halfWidth + 14
        : kind === 'billboard_prop'
          ? this.halfWidth + 5.8
          : kind === 'palm_tree'
            ? this.halfWidth + 2.8
            : this.halfWidth + 1.4;

    const grp = new THREE.Group();
    grp.position
      .copy(frame.position)
      .addScaledVector(frame.right, side * edgeDist)
      .addScaledVector(frame.normal, -0.2);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    grp.quaternion.setFromRotationMatrix(basis);

    if (kind === 'palm_tree') {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.36, 9.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x855a3c, roughness: 0.9 })
      );
      trunk.position.y = 4.75;
      grp.add(trunk);
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(3.4, 2.2, 7),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 })
      );
      crown.position.y = 9.4;
      grp.add(crown);
    } else if (kind === 'streetlamp_prop') {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.17, 7.6, 6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 })
      );
      pole.position.y = 3.8;
      grp.add(pole);
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.26, 0.52),
        new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd166, emissiveIntensity: 2.1 })
      );
      lamp.position.set(side * -0.8, 7.6, 0);
      grp.add(lamp);
    } else if (kind === 'billboard_prop') {
      const tex = this.createBillboardTexture('CUSTOM GP', 'SOLARIS COAST BUILDER', '#0f172a', '#6d28d9', '#00f0ff');
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.9,
      });
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(11, 4.2, 0.45), [
        frameMat,
        frameMat,
        frameMat,
        frameMat,
        faceMat,
        faceMat,
      ]);
      panel.position.y = 8.0;
      grp.add(panel);
      const legGeo = new THREE.CylinderGeometry(0.24, 0.28, 7.0, 6);
      for (const lx of [-3.4, 3.4]) {
        const leg = new THREE.Mesh(legGeo, frameMat);
        leg.position.set(lx, 3.5, 0);
        grp.add(leg);
      }
      grp.rotateY(side * -0.35);
    } else {
      const h = 34;
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(14, h, 14),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: 0x0f172a,
          roughness: 0.3,
          metalness: 0.6,
        })
      );
      tower.position.y = h * 0.5 - 6;
      grp.add(tower);
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(14.5, 1.4, 14.5),
        new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.8 })
      );
      crown.position.y = h - 5.3;
      grp.add(crown);
    }
    this.group.add(grp);
  }

  private addShortcutBarrier(t: number, lateral: number, coneStyle = false): void {
    const frame = this.sampleAt(t);
    const group = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.75,
      roughness: 0.25,
    });
    const gateColor = coneStyle ? 0xff7b00 : 0x39ff14;
    const beamMat = new THREE.MeshStandardMaterial({
      color: gateColor,
      emissive: gateColor,
      emissiveIntensity: 1.9,
      transparent: true,
      opacity: 0.82,
      roughness: 0.15,
    });

    if (coneStyle) {
      const coneGeo = new THREE.ConeGeometry(0.45, 1.35, 6);
      for (const ox of [-1.2, 0, 1.2]) {
        const c = new THREE.Mesh(coneGeo, beamMat);
        c.position.set(ox, 0.7, 0);
        group.add(c);
      }
    } else {
      for (const sx of [-2.4, 2.4]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), postMat);
        post.position.set(sx, 1.6, 0);
        group.add(post);
      }
      const glass = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.3, 0.18), beamMat);
      glass.position.set(0, 1.5, 0);
      group.add(glass);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 0.4), postMat);
      topBar.position.set(0, 3.15, 0);
      group.add(topBar);
    }

    const worldPos = frame.position
      .clone()
      .addScaledVector(frame.right, lateral)
      .addScaledVector(frame.normal, 0.08);
    group.position.copy(worldPos);
    const basis = new THREE.Matrix4().makeBasis(frame.right, frame.normal, frame.tangent.clone().negate());
    group.quaternion.setFromRotationMatrix(basis);
    this.group.add(group);

    this.shortcutBarriers.push({
      t,
      lateral,
      width: coneStyle ? 3.2 : 4.8,
      mesh: group,
      active: true,
      respawnTimer: 0,
      worldPos,
    });
  }

  public resetDestructibles(): void {
    for (const sb of this.shortcutBarriers) {
      sb.active = true;
      sb.respawnTimer = 0;
      sb.mesh.visible = true;
    }
    let conesDirty = false;
    let barsDirty = false;
    for (const prop of this.destructibles) {
      if (prop.state !== 'intact') {
        prop.state = 'intact';
        prop.timer = 0;
        prop.pos.copy(prop.restPos);
        this.propDummy.position.copy(prop.restPos);
        this.propDummy.quaternion.copy(prop.restQuat);
        this.propDummy.scale.setScalar(1);
        this.propDummy.updateMatrix();
        if (prop.kind === 'cone' && this.coneInstMesh) {
          this.coneInstMesh.setMatrixAt(prop.instanceIndex, this.propDummy.matrix);
          conesDirty = true;
        } else if (prop.kind === 'barrier' && this.barrierInstMesh) {
          this.barrierInstMesh.setMatrixAt(prop.instanceIndex, this.propDummy.matrix);
          barsDirty = true;
        }
      }
    }
    if (conesDirty && this.coneInstMesh) this.coneInstMesh.instanceMatrix.needsUpdate = true;
    if (barsDirty && this.barrierInstMesh) this.barrierInstMesh.instanceMatrix.needsUpdate = true;
  }

  public update(dt: number): void {
    this.oceanTime += dt;
    if (this.oceanMaterial) {
      this.oceanMaterial.emissiveIntensity = 0.42 + Math.sin(this.oceanTime * 1.6) * 0.08;
    }

    for (const mat of this.boostMaterials) {
      if (mat.map) mat.map.offset.y -= dt * 2.4;
    }
    for (const mat of this.waterMaterials) {
      if (mat.map) mat.map.offset.y -= dt * 1.4;
    }
    for (const sb of this.shortcutBarriers) {
      if (!sb.active) {
        sb.respawnTimer -= dt;
        if (sb.respawnTimer <= 0) {
          sb.active = true;
          sb.mesh.visible = true;
        }
      }
    }
    for (const c of this.crushables) {
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          c.mesh.visible = true;
        }
      }
    }
    for (const nc of this.nitroCanisters) {
      if (!nc.active) {
        nc.respawnTimer -= dt;
        if (nc.respawnTimer <= 0) {
          nc.active = true;
          nc.mesh.visible = true;
        }
      } else {
        nc.mesh.rotation.y += dt * 2.1;
      }
    }

    // Update flying / respawning instanced destructible props
    let conesDirty = false;
    let barsDirty = false;
    for (const prop of this.destructibles) {
      if (prop.state === 'intact') continue;

      if (prop.state === 'flying') {
        prop.timer -= dt;
        prop.vel.y -= 28 * dt;
        prop.pos.addScaledVector(prop.vel, dt);
        prop.rot.x += prop.rotVel.x * dt;
        prop.rot.y += prop.rotVel.y * dt;
        prop.rot.z += prop.rotVel.z * dt;

        if (prop.timer <= 0) {
          prop.state = 'respawning';
          prop.timer = 9.0;
          this.propDummy.scale.set(0, 0, 0);
        } else {
          this.propDummy.position.copy(prop.pos);
          this.propDummy.rotation.copy(prop.rot);
          this.propDummy.scale.setScalar(Math.min(1, prop.timer * 2.5));
        }
        this.propDummy.updateMatrix();
        if (prop.kind === 'cone' && this.coneInstMesh) {
          this.coneInstMesh.setMatrixAt(prop.instanceIndex, this.propDummy.matrix);
          conesDirty = true;
        } else if (prop.kind === 'barrier' && this.barrierInstMesh) {
          this.barrierInstMesh.setMatrixAt(prop.instanceIndex, this.propDummy.matrix);
          barsDirty = true;
        }
      } else if (prop.state === 'respawning') {
        prop.timer -= dt;
        if (prop.timer <= 0) {
          prop.state = 'intact';
          prop.pos.copy(prop.restPos);
          this.propDummy.position.copy(prop.restPos);
          this.propDummy.quaternion.copy(prop.restQuat);
          this.propDummy.scale.setScalar(1);
          this.propDummy.updateMatrix();
          if (prop.kind === 'cone' && this.coneInstMesh) {
            this.coneInstMesh.setMatrixAt(prop.instanceIndex, this.propDummy.matrix);
            conesDirty = true;
          } else if (prop.kind === 'barrier' && this.barrierInstMesh) {
            this.barrierInstMesh.setMatrixAt(prop.instanceIndex, this.propDummy.matrix);
            barsDirty = true;
          }
        }
      }
    }
    if (conesDirty && this.coneInstMesh) this.coneInstMesh.instanceMatrix.needsUpdate = true;
    if (barsDirty && this.barrierInstMesh) this.barrierInstMesh.instanceMatrix.needsUpdate = true;
  }
}
