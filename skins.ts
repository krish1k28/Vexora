import * as THREE from 'three';

export interface SkinDef {
  id: string;
  name: string;
  tagline: string;
  price: number;
  primary: number;
  secondary: number;
  neon: number;
  cssColor: string;
  secondaryCss: string;
  neonCss: string;
  metalness: number;
  roughness: number;
}

export const PLAYER_SKINS: SkinDef[] = [
  {
    id: 'neon_striker',
    name: 'COASTAL TURQUOISE',
    tagline: 'Ocean-glass GT factory coupe',
    price: 0,
    primary: 0x00d9ff,
    secondary: 0x111827,
    neon: 0x00ffff,
    cssColor: '#00d9ff',
    secondaryCss: '#111827',
    neonCss: '#00ffff',
    metalness: 0.65,
    roughness: 0.18,
  },
  {
    id: 'cybermint',
    name: 'EMERALD BAY',
    tagline: 'Metallic palm-jade street tuner',
    price: 120,
    primary: 0x10b981,
    secondary: 0x0f172a,
    neon: 0x34f5c5,
    cssColor: '#10b981',
    secondaryCss: '#1e293b',
    neonCss: '#34f5c5',
    metalness: 0.68,
    roughness: 0.17,
  },
  {
    id: 'crimson_blitz',
    name: 'CORAL SCUDERIA',
    tagline: 'High-heat coastal apex coupe',
    price: 180,
    primary: 0xef233c,
    secondary: 0xf8fafc,
    neon: 0xff2a85,
    cssColor: '#ef233c',
    secondaryCss: '#f8fafc',
    neonCss: '#ff2a85',
    metalness: 0.64,
    roughness: 0.16,
  },
  {
    id: 'sunset_drift',
    name: 'SUNSET FLAMINGO',
    tagline: 'Golden-hour boulevard cruiser',
    price: 240,
    primary: 0xff5e7e,
    secondary: 0x2e1065,
    neon: 0xffb703,
    cssColor: '#ff5e7e',
    secondaryCss: '#2e1065',
    neonCss: '#ffb703',
    metalness: 0.6,
    roughness: 0.18,
  },
  {
    id: 'shadow_voxel',
    name: 'MIDNIGHT PHANTOM',
    tagline: 'Stealth obsidian carbon spec',
    price: 320,
    primary: 0x1e293b,
    secondary: 0x7c3aed,
    neon: 0xc084fc,
    cssColor: '#334155',
    secondaryCss: '#7c3aed',
    neonCss: '#c084fc',
    metalness: 0.78,
    roughness: 0.15,
  },
  {
    id: 'golden_prism',
    name: 'SOLARIS GOLD',
    tagline: 'Champion chrome-gold edition',
    price: 500,
    primary: 0xfbbf24,
    secondary: 0x1e1b4b,
    neon: 0xfff066,
    cssColor: '#fbbf24',
    secondaryCss: '#1e1b4b',
    neonCss: '#fff066',
    metalness: 0.85,
    roughness: 0.12,
  },
];

export function getSkinById(id: string): SkinDef {
  return PLAYER_SKINS.find((s) => s.id === id) || PLAYER_SKINS[0];
}

interface CachedPaintMats {
  primary: THREE.MeshStandardMaterial[];
  secondary: THREE.MeshStandardMaterial[];
  neon: THREE.MeshStandardMaterial[];
  brake: THREE.MeshStandardMaterial[];
}

const paintCache = new WeakMap<THREE.Object3D, CachedPaintMats>();

function getCachedPaintMats(model: THREE.Object3D): CachedPaintMats {
  let cached = paintCache.get(model);
  if (cached) return cached;
  cached = { primary: [], secondary: [], neon: [], brake: [] };
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!mat || !mat.isMeshStandardMaterial) return;
    if (mat.name.startsWith('PrimaryPaint')) cached!.primary.push(mat);
    else if (mat.name.startsWith('SecondaryPaint')) cached!.secondary.push(mat);
    else if (mat.name.startsWith('NeonTrim')) cached!.neon.push(mat);
    else if (mat.name.startsWith('BrakeLight')) cached!.brake.push(mat);
  });
  paintCache.set(model, cached);
  return cached;
}

export function applySkinToChassis(model: THREE.Object3D, skin: SkinDef): void {
  const mats = getCachedPaintMats(model);
  for (const mat of mats.primary) {
    mat.color.setHex(skin.primary);
    mat.metalness = skin.metalness;
    mat.roughness = skin.roughness;
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  }
  for (const mat of mats.secondary) {
    mat.color.setHex(skin.secondary);
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  }
  for (const mat of mats.neon) {
    mat.color.setHex(skin.neon);
    mat.emissive.setHex(skin.neon);
    mat.emissiveIntensity = 1.9;
  }
}

export function applyCustomColorsToChassis(
  model: THREE.Object3D,
  primaryHex: number,
  secondaryHex: number,
  neonHex: number,
  metalness = 0.68,
  roughness = 0.16
): void {
  const mats = getCachedPaintMats(model);
  for (const mat of mats.primary) {
    mat.color.setHex(primaryHex);
    mat.metalness = metalness;
    mat.roughness = roughness;
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  }
  for (const mat of mats.secondary) {
    mat.color.setHex(secondaryHex);
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  }
  for (const mat of mats.neon) {
    mat.color.setHex(neonHex);
    mat.emissive.setHex(neonHex);
    mat.emissiveIntensity = 1.95;
  }
}

export function setBrakeLightGlow(model: THREE.Object3D, intensity: number): void {
  const mats = getCachedPaintMats(model);
  for (const mat of mats.brake) {
    mat.emissiveIntensity = intensity;
  }
}

const _c1 = new THREE.Color();
const _c2 = new THREE.Color();

export function applyRainbowOverride(model: THREE.Object3D, hue: number): void {
  _c1.setHSL(hue % 1, 1.0, 0.56);
  _c2.setHSL((hue + 0.35) % 1, 1.0, 0.62);
  const mats = getCachedPaintMats(model);
  for (const mat of mats.primary) {
    mat.color.copy(_c1);
    mat.emissive.copy(_c1);
    mat.emissiveIntensity = 0.85;
  }
  for (const mat of mats.secondary) {
    mat.color.copy(_c2);
    mat.emissive.copy(_c2);
    mat.emissiveIntensity = 0.55;
  }
  for (const mat of mats.neon) {
    mat.color.setHex(0xffffff);
    mat.emissive.copy(_c1);
    mat.emissiveIntensity = 2.4;
  }
}
