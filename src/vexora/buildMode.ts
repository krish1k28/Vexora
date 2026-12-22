import * as THREE from 'three';
import { vexoraSfx } from './sfx';
import { BuildBlockItem, BuildBlockKind } from './types';

export interface BuildPieceDef {
  kind: BuildBlockKind;
  label: string;
  icon: string;
  color: number;
  emissive: number;
  desc: string;
}

export const BUILD_PIECES: BuildPieceDef[] = [
  { kind: 'wall', label: 'Wall', icon: '🧱', color: 0x64748b, emissive: 0x0f172a, desc: 'Armored cover barrier' },
  { kind: 'boost', label: 'Boost', icon: '⚡', color: 0x06b6d4, emissive: 0x0ea5e9, desc: 'Turbo speed pad (+bonus)' },
  { kind: 'ramp', label: 'Ramp', icon: '🔺', color: 0xf59e0b, emissive: 0xd97706, desc: 'Angled stunt launch ramp' },
  { kind: 'turret', label: 'Turret', icon: '🔫', color: 0x22c55e, emissive: 0x16a34a, desc: 'Auto-defense plasma turret' },
  { kind: 'mine', label: 'Hazard', icon: '💣', color: 0xf43f5e, emissive: 0xe11d48, desc: 'Explosive tactical mine' },
  { kind: 'coin_beacon', label: 'Coin', icon: '🪙', color: 0xfacc15, emissive: 0xca8a04, desc: 'Generates Vexora Coins!' },
  { kind: 'shield_pylon', label: 'Shield', icon: '🛡️', color: 0x38bdf8, emissive: 0x0284c7, desc: 'Regenerative Aegis pylon' },
  { kind: 'target', label: 'Target', icon: '🎯', color: 0xa855f7, emissive: 0x9333ea, desc: 'Bonus score target (+50)' },
];

export interface GameBuildPreviewConfig {
  gameId: string;
  title: string;
  icon: string;
  themeLabel: string;
  primaryColor: number;
  secondaryColor: number;
  accentCss: string;
  dioramaType:
    | 'racing'
    | 'chess'
    | 'checkers'
    | 'grid_xo'
    | 'connect4'
    | 'minefield'
    | 'prisms'
    | 'mech'
    | 'submarine'
    | 'parkour'
    | 'starfighter'
    | 'citadel'
    | 'runner'
    | 'skyhop'
    | 'orbital'
    | 'dungeon'
    | 'invaders'
    | 'snake'
    | 'bricks'
    | 'slash'
    | 'meteor'
    | 'laser'
    | 'tank'
    | 'jet'
    | 'asteroids';
  recommended: BuildBlockKind[];
  presetBlocks: Omit<BuildBlockItem, 'id'>[];
}

const PREVIEW_CATALOG: Record<string, Omit<GameBuildPreviewConfig, 'gameId'>> = {
  'blocky-drift-speedway': {
    title: 'Blocky Drift Speedway',
    icon: '🏎️',
    themeLabel: 'Coastal Drift Circuit Preview',
    primaryColor: 0x06b6d4,
    secondaryColor: 0xf59e0b,
    accentCss: '#06b6d4',
    dioramaType: 'racing',
    recommended: ['boost', 'ramp', 'coin_beacon'],
    presetBlocks: [
      { kind: 'boost', x: 0, y: 0, z: -4, rotY: 0 },
      { kind: 'ramp', x: 4, y: 0, z: 0, rotY: 0 },
      { kind: 'coin_beacon', x: -4, y: 0, z: 0, rotY: 0 },
    ],
  },
  'vexora-chess': {
    title: 'Chess 3D',
    icon: '♟️',
    themeLabel: 'Royal Marble Chessboard Diorama',
    primaryColor: 0xfacc15,
    secondaryColor: 0x38bdf8,
    accentCss: '#facc15',
    dioramaType: 'chess',
    recommended: ['shield_pylon', 'coin_beacon', 'wall'],
    presetBlocks: [
      { kind: 'shield_pylon', x: -5, y: 0, z: -5, rotY: 0 },
      { kind: 'shield_pylon', x: 5, y: 0, z: -5, rotY: 0 },
      { kind: 'coin_beacon', x: -5, y: 0, z: 5, rotY: 0 },
      { kind: 'coin_beacon', x: 5, y: 0, z: 5, rotY: 0 },
    ],
  },
  'vexora-checkers': {
    title: 'Checkers 3D',
    icon: '🔴',
    themeLabel: 'Walnut Crown Tabletop Preview',
    primaryColor: 0xf43f5e,
    secondaryColor: 0x38bdf8,
    accentCss: '#f43f5e',
    dioramaType: 'checkers',
    recommended: ['coin_beacon', 'shield_pylon', 'target'],
    presetBlocks: [
      { kind: 'coin_beacon', x: -5, y: 0, z: 0, rotY: 0 },
      { kind: 'coin_beacon', x: 5, y: 0, z: 0, rotY: 0 },
    ],
  },
  'tic-tac-toe-ultimate': {
    title: 'Tic-Tac-Toe 3D',
    icon: '❌',
    themeLabel: 'Neon Holo-Grid Arena Preview',
    primaryColor: 0x38bdf8,
    secondaryColor: 0xf472b6,
    accentCss: '#38bdf8',
    dioramaType: 'grid_xo',
    recommended: ['target', 'coin_beacon', 'shield_pylon'],
    presetBlocks: [
      { kind: 'target', x: -4, y: 0, z: -4, rotY: 0 },
      { kind: 'target', x: 4, y: 0, z: 4, rotY: 0 },
      { kind: 'coin_beacon', x: 4, y: 0, z: -4, rotY: 0 },
    ],
  },
  'connect-four': {
    title: 'Connect Four 3D',
    icon: '🟡',
    themeLabel: 'Cobalt Drop-Frame Showcase',
    primaryColor: 0x3b82f6,
    secondaryColor: 0xfacc15,
    accentCss: '#3b82f6',
    dioramaType: 'connect4',
    recommended: ['coin_beacon', 'shield_pylon', 'boost'],
    presetBlocks: [
      { kind: 'coin_beacon', x: -5, y: 0, z: 2, rotY: 0 },
      { kind: 'coin_beacon', x: 5, y: 0, z: 2, rotY: 0 },
    ],
  },
  minesweeper: {
    title: 'Minesweeper 3D',
    icon: '💣',
    themeLabel: 'Tactical Steel Minefield Preview',
    primaryColor: 0xf43f5e,
    secondaryColor: 0x64748b,
    accentCss: '#f43f5e',
    dioramaType: 'minefield',
    recommended: ['mine', 'shield_pylon', 'coin_beacon'],
    presetBlocks: [
      { kind: 'mine', x: -6, y: 0, z: -6, rotY: 0 },
      { kind: 'mine', x: 6, y: 0, z: -6, rotY: 0 },
      { kind: 'shield_pylon', x: 0, y: 0, z: -6, rotY: 0 },
    ],
  },
  '2048-neon': {
    title: '2048 Neon 3D',
    icon: '🔢',
    themeLabel: 'Crystal Prism Matrix Preview',
    primaryColor: 0xa855f7,
    secondaryColor: 0xf59e0b,
    accentCss: '#a855f7',
    dioramaType: 'prisms',
    recommended: ['coin_beacon', 'boost', 'target'],
    presetBlocks: [
      { kind: 'coin_beacon', x: -5, y: 0, z: -5, rotY: 0 },
      { kind: 'coin_beacon', x: 5, y: 0, z: -5, rotY: 0 },
    ],
  },
  'cyber-mech-arena': {
    title: 'Cyber Mech Arena 3D',
    icon: '🤖',
    themeLabel: 'Hex Mech Combat Pit Preview',
    primaryColor: 0x06b6d4,
    secondaryColor: 0xf43f5e,
    accentCss: '#06b6d4',
    dioramaType: 'mech',
    recommended: ['turret', 'wall', 'shield_pylon'],
    presetBlocks: [
      { kind: 'turret', x: -5, y: 0, z: -5, rotY: 0 },
      { kind: 'turret', x: 5, y: 0, z: -5, rotY: 0 },
      { kind: 'wall', x: -4, y: 0, z: 3, rotY: 0 },
      { kind: 'wall', x: 4, y: 0, z: 3, rotY: 0 },
      { kind: 'shield_pylon', x: 0, y: 0, z: 6, rotY: 0 },
    ],
  },
  'abyssal-sub-command': {
    title: 'Abyssal Sub Command 3D',
    icon: '🚤',
    themeLabel: 'Deep-Sea Sonar Trench Preview',
    primaryColor: 0x0ea5e9,
    secondaryColor: 0x2dd4bf,
    accentCss: '#0ea5e9',
    dioramaType: 'submarine',
    recommended: ['coin_beacon', 'mine', 'shield_pylon'],
    presetBlocks: [
      { kind: 'coin_beacon', x: -5, y: 0, z: -4, rotY: 0 },
      { kind: 'coin_beacon', x: 5, y: 0, z: -4, rotY: 0 },
      { kind: 'shield_pylon', x: 0, y: 0, z: 4, rotY: 0 },
      { kind: 'mine', x: -3, y: 0, z: 2, rotY: 0 },
    ],
  },
  'skyward-parkour': {
    title: 'Skyward Parkour 3D',
    icon: '🏃',
    themeLabel: 'Skyline Launch-Pad Course Preview',
    primaryColor: 0x38bdf8,
    secondaryColor: 0xfacc15,
    accentCss: '#38bdf8',
    dioramaType: 'parkour',
    recommended: ['ramp', 'boost', 'coin_beacon'],
    presetBlocks: [
      { kind: 'boost', x: 0, y: 0, z: -2, rotY: 0 },
      { kind: 'ramp', x: 0, y: 0, z: -5, rotY: 0 },
      { kind: 'coin_beacon', x: 3, y: 0, z: -3, rotY: 0 },
      { kind: 'coin_beacon', x: -3, y: 0, z: -3, rotY: 0 },
    ],
  },
  'starforge-dogfighter': {
    title: 'Starforge Dogfighter 3D',
    icon: '🚀',
    themeLabel: 'Orbital Warp-Gate Sector Preview',
    primaryColor: 0x6366f1,
    secondaryColor: 0xec4899,
    accentCss: '#6366f1',
    dioramaType: 'starfighter',
    recommended: ['turret', 'target', 'boost'],
    presetBlocks: [
      { kind: 'turret', x: -6, y: 0, z: 0, rotY: 0 },
      { kind: 'turret', x: 6, y: 0, z: 0, rotY: 0 },
      { kind: 'target', x: 0, y: 0, z: -6, rotY: 0 },
    ],
  },
  'bastion-siege': {
    title: 'Bastion Siege 3D',
    icon: '🏰',
    themeLabel: 'Fortified Citadel Courtyard Preview',
    primaryColor: 0xf59e0b,
    secondaryColor: 0x94a3b8,
    accentCss: '#f59e0b',
    dioramaType: 'citadel',
    recommended: ['wall', 'turret', 'mine'],
    presetBlocks: [
      { kind: 'wall', x: -3, y: 0, z: -5, rotY: 0 },
      { kind: 'wall', x: 3, y: 0, z: -5, rotY: 0 },
      { kind: 'turret', x: -5, y: 0, z: -3, rotY: 0 },
      { kind: 'turret', x: 5, y: 0, z: -3, rotY: 0 },
      { kind: 'mine', x: 0, y: 0, z: -7, rotY: 0 },
    ],
  },
  'neon-cube-runner-3d': {
    title: 'Neon Cube Runner 3D',
    icon: '🧊',
    themeLabel: '3-Lane Cyber Highway Preview',
    primaryColor: 0x22d3ee,
    secondaryColor: 0xa855f7,
    accentCss: '#22d3ee',
    dioramaType: 'runner',
    recommended: ['boost', 'ramp', 'coin_beacon'],
    presetBlocks: [
      { kind: 'boost', x: 0, y: 0, z: -4, rotY: 0 },
      { kind: 'coin_beacon', x: -3, y: 0, z: -2, rotY: 0 },
      { kind: 'coin_beacon', x: 3, y: 0, z: -2, rotY: 0 },
    ],
  },
  'sky-hopper-3d': {
    title: 'Sky Hopper 3D',
    icon: '☁️',
    themeLabel: 'Cloud-Step Bounce Platforms Preview',
    primaryColor: 0x38bdf8,
    secondaryColor: 0x4ade80,
    accentCss: '#38bdf8',
    dioramaType: 'skyhop',
    recommended: ['ramp', 'coin_beacon', 'boost'],
    presetBlocks: [
      { kind: 'ramp', x: -3, y: 0, z: 0, rotY: 0 },
      { kind: 'ramp', x: 3, y: 0, z: 0, rotY: 0 },
      { kind: 'coin_beacon', x: 0, y: 0, z: -3, rotY: 0 },
    ],
  },
  'orbital-blaster-3d': {
    title: 'Orbital Blaster 3D',
    icon: '🛸',
    themeLabel: 'Deep-Space Defense Ring Preview',
    primaryColor: 0x818cf8,
    secondaryColor: 0x38bdf8,
    accentCss: '#818cf8',
    dioramaType: 'orbital',
    recommended: ['turret', 'target', 'shield_pylon'],
    presetBlocks: [
      { kind: 'turret', x: -5, y: 0, z: 2, rotY: 0 },
      { kind: 'turret', x: 5, y: 0, z: 2, rotY: 0 },
      { kind: 'target', x: 0, y: 0, z: -5, rotY: 0 },
    ],
  },
  'pixel-dungeon-dash': {
    title: 'Pixel Dungeon Dash 3D',
    icon: '🗝️',
    themeLabel: 'Torch-Lit Stone Crypt Preview',
    primaryColor: 0xf97316,
    secondaryColor: 0xfacc15,
    accentCss: '#f97316',
    dioramaType: 'dungeon',
    recommended: ['wall', 'turret', 'coin_beacon'],
    presetBlocks: [
      { kind: 'wall', x: -4, y: 0, z: -2, rotY: 0 },
      { kind: 'wall', x: 4, y: 0, z: -2, rotY: 0 },
      { kind: 'coin_beacon', x: 0, y: 0, z: -5, rotY: 0 },
    ],
  },
  'retro-invaders': {
    title: 'Retro Invaders 3D',
    icon: '👾',
    themeLabel: 'Voxel Armada Bunker Preview',
    primaryColor: 0x4ade80,
    secondaryColor: 0xa855f7,
    accentCss: '#4ade80',
    dioramaType: 'invaders',
    recommended: ['wall', 'turret', 'shield_pylon'],
    presetBlocks: [
      { kind: 'wall', x: -4, y: 0, z: 3, rotY: 0 },
      { kind: 'wall', x: 0, y: 0, z: 3, rotY: 0 },
      { kind: 'wall', x: 4, y: 0, z: 3, rotY: 0 },
    ],
  },
  'pixel-snake-turbo': {
    title: 'Pixel Snake Turbo 3D',
    icon: '🐍',
    themeLabel: 'Neon Grid Slither Arena Preview',
    primaryColor: 0x22c55e,
    secondaryColor: 0xfacc15,
    accentCss: '#22c55e',
    dioramaType: 'snake',
    recommended: ['boost', 'coin_beacon', 'wall'],
    presetBlocks: [
      { kind: 'coin_beacon', x: -4, y: 0, z: -4, rotY: 0 },
      { kind: 'coin_beacon', x: 4, y: 0, z: 4, rotY: 0 },
      { kind: 'boost', x: 0, y: 0, z: 0, rotY: 0 },
    ],
  },
  '8-bit-brick-breaker': {
    title: '8-Bit Brick Breaker 3D',
    icon: '🧱',
    themeLabel: 'Prism Brick Wall Court Preview',
    primaryColor: 0xec4899,
    secondaryColor: 0x38bdf8,
    accentCss: '#ec4899',
    dioramaType: 'bricks',
    recommended: ['target', 'coin_beacon', 'boost'],
    presetBlocks: [
      { kind: 'target', x: -3, y: 0, z: -4, rotY: 0 },
      { kind: 'target', x: 3, y: 0, z: -4, rotY: 0 },
      { kind: 'coin_beacon', x: 0, y: 0, z: -6, rotY: 0 },
    ],
  },
  'cyber-slash': {
    title: 'Cyber Slash 3D',
    icon: '⚔️',
    themeLabel: 'Dojo Katana Slice Stage Preview',
    primaryColor: 0xf43f5e,
    secondaryColor: 0x38bdf8,
    accentCss: '#f43f5e',
    dioramaType: 'slash',
    recommended: ['target', 'coin_beacon', 'shield_pylon'],
    presetBlocks: [
      { kind: 'target', x: -4, y: 0, z: -3, rotY: 0 },
      { kind: 'target', x: 4, y: 0, z: -3, rotY: 0 },
    ],
  },
  'meteor-dodge': {
    title: 'Meteor Dodge 3D',
    icon: '☄️',
    themeLabel: 'Orbital Debris Field Preview',
    primaryColor: 0xf97316,
    secondaryColor: 0x38bdf8,
    accentCss: '#f97316',
    dioramaType: 'meteor',
    recommended: ['shield_pylon', 'boost', 'coin_beacon'],
    presetBlocks: [
      { kind: 'shield_pylon', x: -4, y: 0, z: 2, rotY: 0 },
      { kind: 'shield_pylon', x: 4, y: 0, z: 2, rotY: 0 },
      { kind: 'coin_beacon', x: 0, y: 0, z: -3, rotY: 0 },
    ],
  },
  'laser-reflex': {
    title: 'Laser Reflex 3D',
    icon: '🎯',
    themeLabel: 'Holographic Target Gallery Preview',
    primaryColor: 0xa855f7,
    secondaryColor: 0x38bdf8,
    accentCss: '#a855f7',
    dioramaType: 'laser',
    recommended: ['target', 'coin_beacon', 'turret'],
    presetBlocks: [
      { kind: 'target', x: -5, y: 0, z: -4, rotY: 0 },
      { kind: 'target', x: 0, y: 0, z: -5, rotY: 0 },
      { kind: 'target', x: 5, y: 0, z: -4, rotY: 0 },
    ],
  },
  'tank-arena': {
    title: 'Tank Arena 3D',
    icon: '🛡️',
    themeLabel: 'Armored Ricochet Fortress Preview',
    primaryColor: 0x22c55e,
    secondaryColor: 0xf59e0b,
    accentCss: '#22c55e',
    dioramaType: 'tank',
    recommended: ['wall', 'turret', 'mine'],
    presetBlocks: [
      { kind: 'wall', x: -4, y: 0, z: 0, rotY: 0 },
      { kind: 'wall', x: 4, y: 0, z: 0, rotY: 0 },
      { kind: 'turret', x: 0, y: 0, z: -5, rotY: 0 },
      { kind: 'mine', x: 0, y: 0, z: 4, rotY: 0 },
    ],
  },
  'flappy-jet': {
    title: 'Flappy Jet 3D',
    icon: '✈️',
    themeLabel: 'Neon Energy Gate Canyon Preview',
    primaryColor: 0x0ea5e9,
    secondaryColor: 0xfacc15,
    accentCss: '#0ea5e9',
    dioramaType: 'jet',
    recommended: ['boost', 'coin_beacon', 'target'],
    presetBlocks: [
      { kind: 'boost', x: 0, y: 0, z: -2, rotY: 0 },
      { kind: 'coin_beacon', x: 3, y: 0, z: -3, rotY: 0 },
      { kind: 'coin_beacon', x: -3, y: 0, z: -3, rotY: 0 },
    ],
  },
  'asteroids-blitz': {
    title: 'Asteroids Blitz 3D',
    icon: '🌌',
    themeLabel: 'Deep-Space Asteroid Belt Preview',
    primaryColor: 0x60a5fa,
    secondaryColor: 0xf43f5e,
    accentCss: '#60a5fa',
    dioramaType: 'asteroids',
    recommended: ['turret', 'shield_pylon', 'coin_beacon'],
    presetBlocks: [
      { kind: 'turret', x: -5, y: 0, z: -4, rotY: 0 },
      { kind: 'turret', x: 5, y: 0, z: -4, rotY: 0 },
      { kind: 'shield_pylon', x: 0, y: 0, z: 0, rotY: 0 },
    ],
  },
};

export function getBuildPreviewConfig(gameId?: string): GameBuildPreviewConfig {
  const id = gameId && PREVIEW_CATALOG[gameId] ? gameId : 'cyber-mech-arena';
  return { gameId: id, ...PREVIEW_CATALOG[id] };
}

// Shared geometries for zero-allocation Build Mode placement
const sharedBuildGeos = {
  wall: new THREE.BoxGeometry(1.8, 1.4, 0.7),
  boost: new THREE.BoxGeometry(1.8, 0.16, 2.0),
  ramp: new THREE.ConeGeometry(1.2, 1.1, 4),
  turretBase: new THREE.CylinderGeometry(0.55, 0.72, 0.6, 8),
  turretHead: new THREE.BoxGeometry(0.45, 0.35, 1.1),
  mine: new THREE.OctahedronGeometry(0.55, 0),
  coin: new THREE.CylinderGeometry(0.48, 0.48, 0.16, 12),
  pylon: new THREE.CylinderGeometry(0.28, 0.45, 1.8, 8),
  ring: new THREE.TorusGeometry(0.62, 0.08, 8, 16),
  target: new THREE.TorusGeometry(0.65, 0.14, 10, 18),
  targetCore: new THREE.SphereGeometry(0.32, 10, 8),
};

// Helper to build a lightweight, game-specific 3D holographic diorama centerpiece for Build Mode
function createGamePreviewDiorama(cfg: GameBuildPreviewConfig): THREE.Group {
  const root = new THREE.Group();
  root.position.set(0, 0.08, 0);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: cfg.primaryColor,
    emissive: cfg.primaryColor,
    emissiveIntensity: 0.45,
    metalness: 0.7,
    roughness: 0.25,
    transparent: true,
    opacity: 0.65,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: cfg.secondaryColor,
    emissive: cfg.secondaryColor,
    emissiveIntensity: 0.55,
    metalness: 0.75,
    roughness: 0.2,
    transparent: true,
    opacity: 0.72,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: cfg.primaryColor,
    wireframe: true,
    transparent: true,
    opacity: 0.35,
  });

  // Base holographic boundary ring tailored to the game's color palette
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.0, 32), primaryMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.02;
  root.add(baseRing);

  const showcase = new THREE.Group();
  showcase.name = 'previewShowcase';
  showcase.position.set(0, 2.4, -7.2);
  root.add(showcase);

  const t = cfg.dioramaType;
  if (t === 'chess' || t === 'checkers') {
    const boardPlinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 3.6), primaryMat);
    showcase.add(boardPlinth);
    const kingStem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 1.3, 12), secondaryMat);
    kingStem.position.set(-0.6, 0.76, 0);
    const kingTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.14), secondaryMat);
    kingTop.position.set(-0.6, 1.55, 0);
    const queenStem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.1, 12), primaryMat);
    queenStem.position.set(0.65, 0.66, 0);
    const queenOrb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), secondaryMat);
    queenOrb.position.set(0.65, 1.32, 0);
    showcase.add(kingStem, kingTop, queenStem, queenOrb);
  } else if (t === 'mech' || t === 'tank') {
    const hexBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.24, 6), primaryMat);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.85), secondaryMat);
    torso.position.y = 1.25;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 0.35), primaryMat);
    armL.position.set(-0.82, 1.2, 0.2);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 0.35), primaryMat);
    armR.position.set(0.82, 1.2, 0.2);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.55), primaryMat);
    head.position.y = 2.05;
    showcase.add(hexBase, torso, armL, armR, head);
  } else if (t === 'submarine') {
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 2.0, 6, 12), primaryMat);
    hull.rotation.z = Math.PI / 2;
    hull.position.y = 0.8;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.4), secondaryMat);
    tower.position.set(0.2, 1.45, 0);
    const sonar = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.06, 8, 24), secondaryMat);
    sonar.rotation.x = Math.PI / 2;
    showcase.add(hull, tower, sonar);
  } else if (t === 'starfighter' || t === 'orbital' || t === 'asteroids' || t === 'jet') {
    const gate = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.14, 10, 24), primaryMat);
    gate.position.y = 1.3;
    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 6), secondaryMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.y = 1.3;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.65), primaryMat);
    wing.position.set(0, 1.3, 0.2);
    showcase.add(gate, fuselage, wing);
  } else if (t === 'citadel' || t === 'dungeon') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 0.5), primaryMat);
    wall.position.y = 0.6;
    const tL = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 2.0, 8), secondaryMat);
    tL.position.set(-1.6, 1.0, 0);
    const tR = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 2.0, 8), secondaryMat);
    tR.position.set(1.6, 1.0, 0);
    showcase.add(wall, tL, tR);
  } else if (t === 'racing' || t === 'runner' || t === 'parkour' || t === 'skyhop') {
    const trackArc = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.28, 8, 24), primaryMat);
    trackArc.rotation.x = Math.PI / 2;
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.36, 1.45), secondaryMat);
    car.position.set(0, 0.55, 1.85);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.1, 8, 16, Math.PI), secondaryMat);
    arch.position.set(0, 0.2, -1.85);
    showcase.add(trackArc, car, arch);
  } else if (t === 'connect4' || t === 'grid_xo' || t === 'bricks' || t === 'prisms') {
    for (let i = 0; i < 3; i++) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45 + i * 0.55, 0.7), i % 2 === 0 ? primaryMat : secondaryMat);
      col.position.set((i - 1) * 1.1, (0.45 + i * 0.55) / 2, 0);
      showcase.add(col);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.1, 0.9), wireMat);
    frame.position.y = 1.05;
    showcase.add(frame);
  } else {
    // Invaders / Snake / Slash / Meteor / Laser / Minefield
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), secondaryMat);
    orb.position.y = 1.25;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.08, 8, 24), primaryMat);
    halo.position.y = 1.25;
    halo.rotation.x = Math.PI / 3;
    showcase.add(orb, halo);
  }

  return root;
}

export class UniversalBuildMode3D {
  public active = false;
  public blocks: BuildBlockItem[] = [];
  public previewConfig: GameBuildPreviewConfig;
  private selectedKind: BuildBlockKind = 'wall';
  private rotY = 0;
  private gridSnap = true;
  private eraseMode = false;

  private group = new THREE.Group();
  private previewGroup: THREE.Group;
  private meshMap = new Map<string, THREE.Object3D>();
  private gridHelper: THREE.GridHelper;
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private toolbarEl: HTMLDivElement;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;
  private onSave?: (blocks: BuildBlockItem[]) => void;
  private onPlaytestToggle?: (isBuilding: boolean) => void;
  private onCoinTick?: (coins: number, reason: string) => void;
  private coinTickTimer = 0;
  private animTime = 0;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    container: HTMLElement,
    domElement: HTMLElement,
    initialBlocks: BuildBlockItem[] = [],
    callbacks: {
      gameId?: string;
      onSave?: (blocks: BuildBlockItem[]) => void;
      onPlaytestToggle?: (isBuilding: boolean) => void;
      onCoinTick?: (coins: number, reason: string) => void;
    } = {}
  ) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.onSave = callbacks.onSave;
    this.onPlaytestToggle = callbacks.onPlaytestToggle;
    this.onCoinTick = callbacks.onCoinTick;
    this.previewConfig = getBuildPreviewConfig(callbacks.gameId);
    this.selectedKind = this.previewConfig.recommended[0] ?? 'wall';

    this.scene.add(this.group);

    this.gridHelper = new THREE.GridHelper(32, 32, this.previewConfig.primaryColor, 0x1e293b);
    this.gridHelper.position.y = 0.04;
    this.gridHelper.visible = false;
    this.scene.add(this.gridHelper);

    this.previewGroup = createGamePreviewDiorama(this.previewConfig);
    this.previewGroup.visible = false;
    this.scene.add(this.previewGroup);

    this.toolbarEl = document.createElement('div');
    this.toolbarEl.className = 'vx-build-bar hidden';
    container.appendChild(this.toolbarEl);

    if (initialBlocks.length > 0) {
      this.loadBlocks(initialBlocks);
    }

    this.renderToolbar();
    this.domElement.addEventListener('pointerdown', this.handlePointerDown);
  }

  private createBlockMesh(item: BuildBlockItem): THREE.Object3D {
    const def = BUILD_PIECES.find((p) => p.kind === item.kind) ?? BUILD_PIECES[0];
    const root = new THREE.Group();
    root.position.set(item.x, item.y, item.z);
    root.rotation.y = item.rotY;
    root.userData.buildId = item.id;
    root.userData.buildKind = item.kind;

    const mat = new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: def.emissive,
      emissiveIntensity: item.kind === 'wall' ? 0.15 : 0.72,
      metalness: 0.72,
      roughness: 0.24,
    });

    if (item.kind === 'wall') {
      const m = new THREE.Mesh(sharedBuildGeos.wall, mat);
      m.position.y = 0.7;
      root.add(m);
    } else if (item.kind === 'boost') {
      const m = new THREE.Mesh(sharedBuildGeos.boost, mat);
      m.position.y = 0.09;
      root.add(m);
    } else if (item.kind === 'ramp') {
      const m = new THREE.Mesh(sharedBuildGeos.ramp, mat);
      m.position.y = 0.55;
      m.rotation.y = Math.PI / 4;
      root.add(m);
    } else if (item.kind === 'turret') {
      const base = new THREE.Mesh(sharedBuildGeos.turretBase, mat);
      base.position.y = 0.3;
      const head = new THREE.Mesh(
        sharedBuildGeos.turretHead,
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x22c55e,
          emissiveIntensity: 0.9,
          metalness: 0.85,
          roughness: 0.2,
        })
      );
      head.position.set(0, 0.78, 0.2);
      head.name = 'turretHead';
      root.add(base, head);
    } else if (item.kind === 'mine') {
      const m = new THREE.Mesh(sharedBuildGeos.mine, mat);
      m.position.y = 0.55;
      root.add(m);
    } else if (item.kind === 'coin_beacon') {
      const m = new THREE.Mesh(sharedBuildGeos.coin, mat);
      m.rotation.x = Math.PI / 2;
      m.position.y = 0.95;
      m.name = 'spinPart';
      root.add(m);
    } else if (item.kind === 'shield_pylon') {
      const pylon = new THREE.Mesh(sharedBuildGeos.pylon, mat);
      pylon.position.y = 0.9;
      const ring = new THREE.Mesh(sharedBuildGeos.ring, mat);
      ring.position.y = 1.45;
      ring.rotation.x = Math.PI / 2;
      ring.name = 'spinPart';
      root.add(pylon, ring);
    } else {
      const ring = new THREE.Mesh(sharedBuildGeos.target, mat);
      ring.position.y = 1.1;
      const core = new THREE.Mesh(
        sharedBuildGeos.targetCore,
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.1,
        })
      );
      core.position.y = 1.1;
      root.add(ring, core);
    }

    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.sharedGeo = true;
      }
    });
    return root;
  }

  public loadBlocks(items: BuildBlockItem[]): void {
    this.clearMeshes();
    this.blocks = items.map((b) => ({ ...b }));
    for (const item of this.blocks) {
      const obj = this.createBlockMesh(item);
      this.group.add(obj);
      this.meshMap.set(item.id, obj);
    }
    this.renderToolbar();
  }

  private disposeObjectMaterials(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m.dispose();
      }
    });
  }

  private clearMeshes(): void {
    for (const obj of this.meshMap.values()) {
      this.group.remove(obj);
      this.disposeObjectMaterials(obj);
    }
    this.meshMap.clear();
  }

  public setActive(isActive: boolean): boolean {
    this.active = isActive;
    this.gridHelper.visible = isActive;
    this.previewGroup.visible = isActive;
    this.toolbarEl.classList.toggle('hidden', !isActive);
    this.onPlaytestToggle?.(isActive);
    this.renderToolbar();
    return this.active;
  }

  public toggle(): boolean {
    return this.setActive(!this.active);
  }

  public loadGamePreset(): void {
    const presetItems: BuildBlockItem[] = this.previewConfig.presetBlocks.map((b, idx) => ({
      ...b,
      id: `preset_${Date.now()}_${idx}`,
    }));
    this.loadBlocks(presetItems);
    vexoraSfx.win();
  }

  public update(dt: number, isPlaying: boolean): void {
    this.animTime += dt;

    if (this.previewGroup.visible) {
      const sc = this.previewGroup.getObjectByName('previewShowcase');
      if (sc) {
        sc.rotation.y += dt * 0.85;
        sc.position.y = 2.4 + Math.sin(this.animTime * 2.2) * 0.2;
      }
    }

    if (this.blocks.length === 0) return;

    let coinBeacons = 0;
    let turrets = 0;
    for (const b of this.blocks) {
      const obj = this.meshMap.get(b.id);
      if (!obj) continue;
      if (b.kind === 'coin_beacon') {
        coinBeacons++;
        const sp = obj.getObjectByName('spinPart');
        if (sp) {
          sp.rotation.z += dt * 2.8;
          sp.position.y = 0.95 + Math.sin(this.animTime * 3.5 + b.x) * 0.16;
        }
      } else if (b.kind === 'turret') {
        turrets++;
        const hd = obj.getObjectByName('turretHead');
        if (hd) hd.rotation.y = Math.sin(this.animTime * 2.1 + b.z) * 1.1;
      } else if (b.kind === 'shield_pylon') {
        const sp = obj.getObjectByName('spinPart');
        if (sp) {
          sp.rotation.z -= dt * 2.2;
          sp.position.y = 1.45 + Math.sin(this.animTime * 2.6) * 0.14;
        }
      } else if (b.kind === 'mine') {
        obj.rotation.y += dt * 1.5;
      }
    }

    if (isPlaying && !this.active && (coinBeacons > 0 || turrets > 0)) {
      this.coinTickTimer += dt;
      if (this.coinTickTimer >= 5.5) {
        this.coinTickTimer = 0;
        const earned = Math.min(12, coinBeacons * 2 + turrets);
        if (earned > 0) {
          this.onCoinTick?.(earned, 'Custom Build Bonus');
        }
      }
    }
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.active) return;
    if (e.button !== 0) return;
    // Prevent underlying game click handlers from firing while placing/erasing build blocks
    e.stopImmediatePropagation();

    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.eraseMode) {
      const hits = this.raycaster.intersectObjects(Array.from(this.meshMap.values()), true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur && !cur.userData.buildId) cur = cur.parent;
        const id = cur?.userData.buildId as string | undefined;
        if (id) {
          this.removeBlock(id);
          vexoraSfx.buildDelete();
        }
      }
      return;
    }

    const hitPt = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hitPt)) return;

    const cx = Math.max(-14, Math.min(14, hitPt.x));
    const cz = Math.max(-14, Math.min(14, hitPt.z));
    const x = this.gridSnap ? Math.round(cx) : Math.round(cx * 2) / 2;
    const z = this.gridSnap ? Math.round(cz) : Math.round(cz * 2) / 2;

    if (this.blocks.length >= 48) {
      vexoraSfx.hit();
      return;
    }

    const item: BuildBlockItem = {
      id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: this.selectedKind,
      x,
      y: 0,
      z,
      rotY: this.rotY,
    };
    this.blocks.push(item);
    const mesh = this.createBlockMesh(item);
    this.group.add(mesh);
    this.meshMap.set(item.id, mesh);
    vexoraSfx.buildPlace();
    this.renderToolbar();
  };

  private removeBlock(id: string): void {
    const idx = this.blocks.findIndex((b) => b.id === id);
    if (idx >= 0) this.blocks.splice(idx, 1);
    const obj = this.meshMap.get(id);
    if (obj) {
      this.group.remove(obj);
      this.disposeObjectMaterials(obj);
      this.meshMap.delete(id);
    }
    this.renderToolbar();
  }

  private renderToolbar(): void {
    const cfg = this.previewConfig;
    const recSet = new Set(cfg.recommended);
    const piecesHtml = BUILD_PIECES.map(
      (p) => `
      <button type="button" class="vx-build-chip ${!this.eraseMode && this.selectedKind === p.kind ? 'active' : ''}" data-bpiece="${p.kind}" title="${p.desc}${recSet.has(p.kind) ? ' (Recommended for this game)' : ''}">
        <span>${p.icon}</span><span>${p.label}</span>${recSet.has(p.kind) ? '<span style="color:#facc15;font-size:10px">★</span>' : ''}
      </button>`
    ).join('');

    this.toolbarEl.innerHTML = `
      <div class="vx-build-preview-card" style="border-color:${cfg.accentCss}66">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:20px">${cfg.icon}</span>
          <div>
            <div style="font-size:12px;font-weight:700;color:#f8fafc">${cfg.title} · <span style="color:${cfg.accentCss}">${cfg.themeLabel}</span></div>
            <div style="font-size:10.5px;color:#94a3b8">Live 3D Diorama Preview active · ★ = Recommended pieces (${this.blocks.length}/48 blocks)</div>
          </div>
        </div>
        <button type="button" class="vx-build-chip vx-build-preset" data-bpreset>✨ Load ${cfg.icon} Preset</button>
      </div>
      <div class="vx-build-row">
        <span class="vx-build-badge">🛠️ 3D BUILD MODE · Click arena to place</span>
        <div class="vx-build-actions">
          <button type="button" class="vx-build-chip ${this.eraseMode ? 'active' : ''}" data-berase>🧹 Erase</button>
          <button type="button" class="vx-build-chip" data-brot>↻ Rot ${Math.round((this.rotY * 180) / Math.PI)}°</button>
          <button type="button" class="vx-build-chip ${this.gridSnap ? 'active' : ''}" data-bsnap>⊞ Snap</button>
          <button type="button" class="vx-build-chip" data-bundo>↶ Undo</button>
          <button type="button" class="vx-build-chip" data-bclear>🗑 Clear</button>
          <button type="button" class="vx-build-chip vx-build-save" data-bsave>💾 Save</button>
          <button type="button" class="vx-build-chip vx-build-play" data-bplay>▶ Playtest</button>
        </div>
      </div>
      <div class="vx-build-pieces">${piecesHtml}</div>
    `;

    this.toolbarEl.querySelector('[data-bpreset]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.loadGamePreset();
    });

    this.toolbarEl.querySelectorAll<HTMLButtonElement>('[data-bpiece]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.eraseMode = false;
        this.selectedKind = btn.dataset.bpiece as BuildBlockKind;
        vexoraSfx.click();
        this.renderToolbar();
      });
    });

    this.toolbarEl.querySelector('[data-berase]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.eraseMode = !this.eraseMode;
      vexoraSfx.click();
      this.renderToolbar();
    });

    this.toolbarEl.querySelector('[data-brot]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.rotY = (this.rotY + Math.PI / 2) % (Math.PI * 2);
      vexoraSfx.click();
      this.renderToolbar();
    });

    this.toolbarEl.querySelector('[data-bsnap]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.gridSnap = !this.gridSnap;
      vexoraSfx.click();
      this.renderToolbar();
    });

    this.toolbarEl.querySelector('[data-bundo]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const last = this.blocks[this.blocks.length - 1];
      if (last) {
        this.removeBlock(last.id);
        vexoraSfx.buildDelete();
      }
    });

    this.toolbarEl.querySelector('[data-bclear]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.clearMeshes();
      this.blocks = [];
      vexoraSfx.buildDelete();
      this.renderToolbar();
    });

    this.toolbarEl.querySelector('[data-bsave]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onSave?.(this.blocks.map((b) => ({ ...b })));
      vexoraSfx.win();
    });

    this.toolbarEl.querySelector('[data-bplay]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onSave?.(this.blocks.map((b) => ({ ...b })));
      vexoraSfx.launch();
      this.setActive(false);
    });
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.clearMeshes();
    this.scene.remove(this.group);
    this.scene.remove(this.previewGroup);
    this.previewGroup.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m.dispose();
      }
    });
    this.scene.remove(this.gridHelper);
    this.gridHelper.geometry.dispose();
    if (Array.isArray(this.gridHelper.material)) {
      this.gridHelper.material.forEach((m) => m.dispose());
    } else {
      this.gridHelper.material.dispose();
    }
    this.toolbarEl.remove();
  }
}
