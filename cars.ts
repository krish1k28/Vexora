import * as THREE from 'three';

export interface CarSpec {
  id: string;
  name: string;
  classLabel: string;
  tagline: string;
  price: number;
  // Stat modifiers applied on top of base vehicle physics
  topSpeedMod: number;    // -2 .. +14
  accelMod: number;       // -2 .. +14
  handlingMod: number;    // -1.5 .. +5.5
  nitrousMod: number;     // 0.85 .. 1.45 (charge & efficiency)
  weightMod: number;      // 0.85 .. 1.55 (ram power & stability)
  // Visual silhouette proportions
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  defaultPrimary: number;
  defaultSecondary: number;
  defaultNeon: number;
  cssColor: string;
  secondaryCss: string;
  neonCss: string;
  silhouetteStyle:
    | 'coupe'
    | 'cruiser'
    | 'track_rs'
    | 'mantis'
    | 'muscle'
    | 'phantom'
    | 'volt'
    | 'fang'
    | 'prototype'
    | 'hyperion';
}

export const SHOP_CARS: CarSpec[] = [
  {
    id: 'solaris_gt',
    name: 'SOLARIS GT',
    classLabel: 'STREET COUPE',
    tagline: 'Balanced coastal factory GT',
    price: 0,
    topSpeedMod: 0,
    accelMod: 0,
    handlingMod: 0,
    nitrousMod: 1.0,
    weightMod: 1.0,
    scaleX: 1.0,
    scaleY: 1.0,
    scaleZ: 1.0,
    defaultPrimary: 0x00d9ff,
    defaultSecondary: 0x111827,
    defaultNeon: 0x00ffff,
    cssColor: '#00d9ff',
    secondaryCss: '#111827',
    neonCss: '#00ffff',
    silhouetteStyle: 'coupe',
  },
  {
    id: 'coastal_cruiser',
    name: 'COASTAL CRUISER',
    classLabel: 'BOULEVARD GT',
    tagline: 'Wide-stance open-top cruiser with plush grip',
    price: 160,
    topSpeedMod: 1.5,
    accelMod: 2.5,
    handlingMod: 2.2,
    nitrousMod: 1.05,
    weightMod: 1.12,
    scaleX: 1.12,
    scaleY: 0.92,
    scaleZ: 1.08,
    defaultPrimary: 0xff6b8b,
    defaultSecondary: 0xf8fafc,
    defaultNeon: 0xffe600,
    cssColor: '#ff6b8b',
    secondaryCss: '#f8fafc',
    neonCss: '#ffe600',
    silhouetteStyle: 'cruiser',
  },
  {
    id: 'vipera_rs',
    name: 'VIPERA RS',
    classLabel: 'TRACK COUPE',
    tagline: 'Low-slung apex carver with twin hood vents',
    price: 300,
    topSpeedMod: 4.0,
    accelMod: 4.5,
    handlingMod: 2.8,
    nitrousMod: 1.1,
    weightMod: 0.98,
    scaleX: 1.05,
    scaleY: 0.88,
    scaleZ: 1.06,
    defaultPrimary: 0xef233c,
    defaultSecondary: 0x1e293b,
    defaultNeon: 0xff2a85,
    cssColor: '#ef233c',
    secondaryCss: '#1e293b',
    neonCss: '#ff2a85',
    silhouetteStyle: 'track_rs',
  },
  {
    id: 'turbo_mantis',
    name: 'TURBO MANTIS',
    classLabel: 'DRIFT WEDGE',
    tagline: 'Featherweight corner-shredder with insane drift charge',
    price: 440,
    topSpeedMod: 3.5,
    accelMod: 6.0,
    handlingMod: 4.8,
    nitrousMod: 1.22,
    weightMod: 0.86,
    scaleX: 0.96,
    scaleY: 0.84,
    scaleZ: 0.96,
    defaultPrimary: 0x22c55e,
    defaultSecondary: 0x0f172a,
    defaultNeon: 0x39ff14,
    cssColor: '#22c55e',
    secondaryCss: '#0f172a',
    neonCss: '#39ff14',
    silhouetteStyle: 'mantis',
  },
  {
    id: 'tidebreaker',
    name: 'TIDEBREAKER',
    classLabel: 'HEAVY MUSCLE',
    tagline: 'Supercharged V8 coastal bruiser built for takedowns',
    price: 580,
    topSpeedMod: 6.0,
    accelMod: 5.5,
    handlingMod: 0.4,
    nitrousMod: 1.12,
    weightMod: 1.52,
    scaleX: 1.18,
    scaleY: 1.06,
    scaleZ: 1.12,
    defaultPrimary: 0xf97316,
    defaultSecondary: 0x18181b,
    defaultNeon: 0xffb703,
    cssColor: '#f97316',
    secondaryCss: '#18181b',
    neonCss: '#ffb703',
    silhouetteStyle: 'muscle',
  },
  {
    id: 'neon_phantom',
    name: 'NEON PHANTOM',
    classLabel: 'STEALTH HYPER',
    tagline: 'Long-tail cyber wedge with twin shark fins',
    price: 760,
    topSpeedMod: 8.5,
    accelMod: 7.5,
    handlingMod: 2.6,
    nitrousMod: 1.26,
    weightMod: 1.05,
    scaleX: 1.06,
    scaleY: 0.82,
    scaleZ: 1.16,
    defaultPrimary: 0x1e293b,
    defaultSecondary: 0x7c3aed,
    defaultNeon: 0xc084fc,
    cssColor: '#334155',
    secondaryCss: '#7c3aed',
    neonCss: '#c084fc',
    silhouetteStyle: 'phantom',
  },
  {
    id: 'apex_volt',
    name: 'APEX VOLT',
    classLabel: 'EV HYPERCAR',
    tagline: 'Quad-motor electric rocket with rapid nitrous regen',
    price: 940,
    topSpeedMod: 9.0,
    accelMod: 11.5,
    handlingMod: 3.4,
    nitrousMod: 1.38,
    weightMod: 1.08,
    scaleX: 1.04,
    scaleY: 0.86,
    scaleZ: 1.05,
    defaultPrimary: 0x06b6d4,
    defaultSecondary: 0xf8fafc,
    defaultNeon: 0x7df9ff,
    cssColor: '#06b6d4',
    secondaryCss: '#f8fafc',
    neonCss: '#7df9ff',
    silhouetteStyle: 'volt',
  },
  {
    id: 'midnight_fang',
    name: 'MIDNIGHT FANG',
    classLabel: 'GT3 WIDEBODY',
    tagline: 'Carbon widebody street hunter with rear diffuser',
    price: 1180,
    topSpeedMod: 10.5,
    accelMod: 9.5,
    handlingMod: 3.8,
    nitrousMod: 1.28,
    weightMod: 1.28,
    scaleX: 1.16,
    scaleY: 0.87,
    scaleZ: 1.08,
    defaultPrimary: 0xbe123c,
    defaultSecondary: 0x09090b,
    defaultNeon: 0xf43f5e,
    cssColor: '#be123c',
    secondaryCss: '#09090b',
    neonCss: '#f43f5e',
    silhouetteStyle: 'fang',
  },
  {
    id: 'mirage_s1',
    name: 'MIRAGE S1',
    classLabel: 'PROTOTYPE',
    tagline: 'Endurance canopy rocket built for blistering straights',
    price: 1480,
    topSpeedMod: 12.5,
    accelMod: 11.0,
    handlingMod: 4.0,
    nitrousMod: 1.35,
    weightMod: 1.1,
    scaleX: 1.08,
    scaleY: 0.78,
    scaleZ: 1.2,
    defaultPrimary: 0xfbbf24,
    defaultSecondary: 0x1e1b4b,
    defaultNeon: 0xfff066,
    cssColor: '#fbbf24',
    secondaryCss: '#1e1b4b',
    neonCss: '#fff066',
    silhouetteStyle: 'prototype',
  },
  {
    id: 'hyperion_x',
    name: 'HYPERION X',
    classLabel: 'APEX EXPERIMENTAL',
    tagline: 'Crown-jewel coastal hyper-machine with plasma aero',
    price: 1950,
    topSpeedMod: 14.0,
    accelMod: 13.5,
    handlingMod: 5.0,
    nitrousMod: 1.45,
    weightMod: 1.32,
    scaleX: 1.14,
    scaleY: 0.8,
    scaleZ: 1.18,
    defaultPrimary: 0xf8fafc,
    defaultSecondary: 0x0f172a,
    defaultNeon: 0x00f0ff,
    cssColor: '#f8fafc',
    secondaryCss: '#0f172a',
    neonCss: '#00f0ff',
    silhouetteStyle: 'hyperion',
  },
];

export function getCarById(id: string): CarSpec {
  return SHOP_CARS.find((c) => c.id === id) || SHOP_CARS[0];
}

export interface PaintSwatch {
  id: string;
  name: string;
  hex: number;
  css: string;
}

export const PRIMARY_PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'cyan', name: 'TURQUOISE', hex: 0x00d9ff, css: '#00d9ff' },
  { id: 'crimson', name: 'SCUDERIA', hex: 0xef233c, css: '#ef233c' },
  { id: 'emerald', name: 'JADE', hex: 0x10b981, css: '#10b981' },
  { id: 'sunset', name: 'FLAMINGO', hex: 0xff5e7e, css: '#ff5e7e' },
  { id: 'solar', name: 'SOLAR GOLD', hex: 0xfbbf24, css: '#fbbf24' },
  { id: 'violet', name: 'ULTRAVIOLET', hex: 0x7c3aed, css: '#7c3aed' },
  { id: 'obsidian', name: 'OBSIDIAN', hex: 0x1e293b, css: '#1e293b' },
  { id: 'pearl', name: 'PEARL WHITE', hex: 0xf8fafc, css: '#f8fafc' },
  { id: 'tangerine', name: 'TANGERINE', hex: 0xf97316, css: '#f97316' },
  { id: 'cobalt', name: 'COBALT', hex: 0x2563eb, css: '#2563eb' },
];

export const SECONDARY_PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'carbon', name: 'CARBON', hex: 0x111827, css: '#111827' },
  { id: 'white', name: 'ARCTIC', hex: 0xf8fafc, css: '#f8fafc' },
  { id: 'indigo', name: 'INDIGO', hex: 0x1e1b4b, css: '#1e1b4b' },
  { id: 'gold', name: 'GOLD TRIM', hex: 0xf59e0b, css: '#f59e0b' },
  { id: 'crimson', name: 'RUBY', hex: 0xbe123c, css: '#be123c' },
  { id: 'teal', name: 'TEAL', hex: 0x0d9488, css: '#0d9488' },
];

export const UNDERGLOW_SWATCHES: PaintSwatch[] = [
  { id: 'cyan', name: 'CYAN', hex: 0x00ffff, css: '#00ffff' },
  { id: 'magenta', name: 'HOT PINK', hex: 0xff2a85, css: '#ff2a85' },
  { id: 'lime', name: 'ACID LIME', hex: 0x39ff14, css: '#39ff14' },
  { id: 'gold', name: 'SUN GOLD', hex: 0xffe600, css: '#ffe600' },
  { id: 'violet', name: 'PLASMA', hex: 0xc084fc, css: '#c084fc' },
  { id: 'crimson', name: 'INFERNO', hex: 0xff3b30, css: '#ff3b30' },
  { id: 'off', name: 'OFF', hex: 0x000000, css: '#334155' },
];

/**
 * Builds distinct 3D bodykit silhouette attachments per CarSpec so every car in the shop
 * has an unmistakable 3D silhouette in the Garage turntable and on track.
 */
export function buildCarBodykit(car: CarSpec, neonHex: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CarBodykitGroup';

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.78,
    roughness: 0.24,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.12,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: neonHex,
    emissive: neonHex,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  switch (car.silhouetteStyle) {
    case 'cruiser': {
      // Twin chrome roll-hoops + retro side trim
      for (const sx of [-0.55, 0.55]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 12, Math.PI), chromeMat);
        hoop.position.set(sx, 1.32, 0.45);
        group.add(hoop);
      }
      const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 3.2), chromeMat);
      trimL.position.set(-1.12, 0.62, 0);
      const trimR = trimL.clone();
      trimR.position.x = 1.12;
      group.add(trimL, trimR);
      break;
    }
    case 'track_rs': {
      // Aggressive front carbon splitter + twin hood louver scoops
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.72), carbonMat);
      splitter.position.set(0, 0.24, -2.05);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.05, 0.1), neonMat);
      lip.position.set(0, 0.25, -2.4);
      group.add(splitter, lip);
      for (const sx of [-0.46, 0.46]) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.62), carbonMat);
        vent.position.set(sx, 0.96, -1.05);
        group.add(vent);
      }
      break;
    }
    case 'mantis': {
      // Open-wheel-inspired sidepods + sharp front canards
      for (const sx of [-1.06, 1.06]) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 1.8), carbonMat);
        pod.position.set(sx, 0.45, 0.1);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.07, 1.5), neonMat);
        strip.position.set(sx, 0.52, 0.1);
        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.35), neonMat);
        canard.position.set(sx * 0.95, 0.42, -1.78);
        canard.rotation.z = sx > 0 ? 0.25 : -0.25;
        group.add(pod, strip, canard);
      }
      break;
    }
    case 'muscle': {
      // Massive chrome V8 supercharger blower sticking out of the hood + side exhaust pipes!
      const blower = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 0.92), chromeMat);
      blower.position.set(0, 1.18, -0.95);
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.22), neonMat);
      intake.position.set(0, 1.32, -1.42);
      group.add(blower, intake);
      for (const sx of [-1.22, 1.22]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 8), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(sx, 0.32, 0.1);
        group.add(pipe);
      }
      break;
    }
    case 'phantom': {
      // Twin stealth shark-fin tail stabilizers + rear lightbar
      for (const sx of [-0.72, 0.72]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 1.45), carbonMat);
        fin.position.set(sx, 1.28, 1.25);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 1.48), neonMat);
        edge.position.set(sx, 1.64, 1.25);
        group.add(fin, edge);
      }
      const lightbar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.12), neonMat);
      lightbar.position.set(0, 0.85, 2.08);
      group.add(lightbar);
      break;
    }
    case 'volt': {
      // Glowing electric spine arc + translucent energy diffuser
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 2.6), neonMat);
      spine.position.set(0, 1.36, 0.2);
      const frontArc = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.09, 0.1), neonMat);
      frontArc.position.set(0, 0.56, -2.02);
      const rearArc = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 0.1), neonMat);
      rearArc.position.set(0, 0.65, 2.02);
      group.add(spine, frontArc, rearArc);
      break;
    }
    case 'fang': {
      // Widebody fender flares + quad rear cannon exhausts + fangs splitter
      for (const sx of [-1.18, 1.18]) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 2.7), carbonMat);
        skirt.position.set(sx, 0.34, 0);
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 4), neonMat);
        fang.rotation.x = -Math.PI / 2;
        fang.position.set(sx * 0.75, 0.32, -2.2);
        group.add(skirt, fang);
      }
      for (const sx of [-0.65, -0.35, 0.35, 0.65]) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.38, 8), chromeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(sx, 0.42, 2.1);
        group.add(tip);
      }
      break;
    }
    case 'prototype': {
      // Central Le Mans dorsal shark fin + low wide endurance wing
      const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 1.85), carbonMat);
      dorsal.position.set(0, 1.36, 0.92);
      const dorsalNeon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 1.86), neonMat);
      dorsalNeon.position.set(0, 1.68, 0.92);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.1, 0.52), carbonMat);
      wing.position.set(0, 1.48, 1.82);
      group.add(dorsal, dorsalNeon, wing);
      break;
    }
    case 'hyperion': {
      // Experimental halo wing + twin plasma side-blades + dorsal energy core
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 16, Math.PI), neonMat);
      halo.position.set(0, 1.05, 1.55);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), neonMat);
      core.position.set(0, 1.28, 0.75);
      for (const sx of [-1.22, 1.22]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 2.9), carbonMat);
        blade.position.set(sx, 0.52, 0.05);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 2.7), neonMat);
        glow.position.set(sx, 0.72, 0.05);
        group.add(blade, glow);
      }
      group.add(halo, core);
      break;
    }
    default:
      break;
  }

  return group;
}

/**
 * Creates a glowing neon underglow plane mounted beneath the car chassis.
 */
export function buildUnderglowMesh(hex: number): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.42)');
  grad.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: hex === 0x000000 ? 0x000000 : hex,
    transparent: true,
    opacity: hex === 0x000000 ? 0 : 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.8), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.09;
  mesh.name = 'NeonUnderglow';
  return mesh;
}
