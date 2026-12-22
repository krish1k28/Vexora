import * as THREE from 'three';
import { GaragePartSlot, ModularLoadout } from './types';

export interface GaragePartDef {
  id: string;
  slot: GaragePartSlot;
  name: string;
  tagline: string;
  speedMod: number;      // additive to base maxSpeed (base ~68)
  accelMod: number;      // additive to base accel (base ~42)
  gripMod: number;       // additive to lateral steer responsiveness (base ~17.5)
  ramMod: number;        // ramming / takedown weight factor (base 1.0)
  driftChargeMod: number;// multiplier bonus to drift charge rate
  statSummary: string;
}

export const DEFAULT_LOADOUT: ModularLoadout = {
  booster: 'booster_none',
  bumper: 'bumper_none',
  spoiler: 'spoiler_none',
};

export const GARAGE_PARTS: GaragePartDef[] = [
  // === BOOSTERS ===
  {
    id: 'booster_none',
    slot: 'booster',
    name: 'STOCK EXHAUST',
    tagline: 'Balanced factory twin pipes',
    speedMod: 0,
    accelMod: 0,
    gripMod: 0,
    ramMod: 0,
    driftChargeMod: 0,
    statSummary: 'BALANCED',
  },
  {
    id: 'booster_twin',
    slot: 'booster',
    name: 'TWIN NITRO PODS',
    tagline: 'Compact dual-burn thrusters',
    speedMod: 4.5,
    accelMod: 6,
    gripMod: -1.0,
    ramMod: 0.05,
    driftChargeMod: 0,
    statSummary: '+SPD +ACC -GRIP',
  },
  {
    id: 'booster_mega',
    slot: 'booster',
    name: 'OVERSIZED BOOSTERS',
    tagline: 'Absurd twin plasma turbines',
    speedMod: 9.0,
    accelMod: 11,
    gripMod: -2.4,
    ramMod: 0.15,
    driftChargeMod: 0,
    statSummary: '++SPD ++ACC --GRIP',
  },

  // === BUMPERS ===
  {
    id: 'bumper_none',
    slot: 'bumper',
    name: 'STOCK NOSE',
    tagline: 'Lightweight angular splitter',
    speedMod: 0,
    accelMod: 0,
    gripMod: 0,
    ramMod: 0,
    driftChargeMod: 0,
    statSummary: 'BALANCED',
  },
  {
    id: 'bumper_ram',
    slot: 'bumper',
    name: 'HEAVY RAM BAR',
    tagline: 'Reinforced steel bash frame',
    speedMod: -1.5,
    accelMod: -2,
    gripMod: 0.5,
    ramMod: 0.45,
    driftChargeMod: 0,
    statSummary: '+RAM -ACC',
  },
  {
    id: 'bumper_spikes',
    slot: 'bumper',
    name: 'SPIKED BUMPERS',
    tagline: 'Serrated takedown war-plow',
    speedMod: -3.2,
    accelMod: -4,
    gripMod: 0.8,
    ramMod: 0.95,
    driftChargeMod: 0,
    statSummary: '++RAM -SPD -ACC',
  },

  // === SPOILERS ===
  {
    id: 'spoiler_none',
    slot: 'spoiler',
    name: 'CLEAN DECK',
    tagline: 'Low-drag minimalist tail',
    speedMod: 0,
    accelMod: 0,
    gripMod: 0,
    ramMod: 0,
    driftChargeMod: 0,
    statSummary: 'BALANCED',
  },
  {
    id: 'spoiler_aero',
    slot: 'spoiler',
    name: 'AERO GT WING',
    tagline: 'Downforce cornering blade',
    speedMod: -1.2,
    accelMod: 1,
    gripMod: 2.6,
    ramMod: 0,
    driftChargeMod: 0.16,
    statSummary: '+GRIP +DRIFT -SPD',
  },
  {
    id: 'spoiler_absurd',
    slot: 'spoiler',
    name: 'ABSURD SPOILER',
    tagline: 'Triple-deck neon sky-tower',
    speedMod: -2.8,
    accelMod: 2,
    gripMod: 4.8,
    ramMod: 0.1,
    driftChargeMod: 0.32,
    statSummary: '++GRIP ++DRIFT -SPD',
  },
];

export function getPartById(id: string): GaragePartDef {
  return GARAGE_PARTS.find((p) => p.id === id) || GARAGE_PARTS[0];
}

export function getPartsBySlot(slot: GaragePartSlot): GaragePartDef[] {
  return GARAGE_PARTS.filter((p) => p.slot === slot);
}

export interface ComputedVehicleStats {
  speedMod: number;
  accelMod: number;
  gripMod: number;
  ramPower: number; // 1.0 base
  driftChargeMult: number; // 1.0 base
  // Normalized 0..100 for Garage UI bars
  speedPct: number;
  accelPct: number;
  gripPct: number;
  ramPct: number;
}

export function computePartStats(loadout: ModularLoadout): ComputedVehicleStats {
  const b = getPartById(loadout.booster);
  const f = getPartById(loadout.bumper);
  const s = getPartById(loadout.spoiler);

  const speedMod = b.speedMod + f.speedMod + s.speedMod;
  const accelMod = b.accelMod + f.accelMod + s.accelMod;
  const gripMod = b.gripMod + f.gripMod + s.gripMod;
  const ramPower = 1.0 + b.ramMod + f.ramMod + s.ramMod;
  const driftChargeMult = 1.0 + b.driftChargeMod + f.driftChargeMod + s.driftChargeMod;

  return {
    speedMod,
    accelMod,
    gripMod,
    ramPower,
    driftChargeMult,
    speedPct: Math.max(20, Math.min(100, Math.round(62 + speedMod * 3.8))),
    accelPct: Math.max(20, Math.min(100, Math.round(60 + accelMod * 3.0))),
    gripPct: Math.max(20, Math.min(100, Math.round(58 + gripMod * 7.2))),
    ramPct: Math.max(20, Math.min(100, Math.round(35 + (ramPower - 1.0) * 52))),
  };
}

/**
 * Builds distinct low-poly angular 3D attachments for the Modular Frankenstein Garage.
 * Chassis faces -Z forward in local space (matching TrackSystem basis: right, normal, -tangent).
 */
export function buildModularPartsGroup(loadout: ModularLoadout, neonHex: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ModularPartsGroup';

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.28,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.88,
    roughness: 0.16,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: neonHex,
    emissive: neonHex,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xff8c00,
    emissive: 0xff5500,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // 1. BOOSTERS (Rear: +Z)
  if (loadout.booster === 'booster_twin') {
    for (const side of [-0.62, 0.62]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.1, 8), metalMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side, 0.82, 1.85);
      pod.castShadow = true;
      group.add(pod);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.3, 8), flameMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(side, 0.82, 2.45);
      group.add(nozzle);
    }
  } else if (loadout.booster === 'booster_mega') {
    for (const side of [-0.78, 0.78]) {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 1.75, 8), darkMetalMat);
      housing.rotation.x = Math.PI / 2;
      housing.position.set(side, 0.98, 1.95);
      housing.castShadow = true;
      group.add(housing);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.24, 8), neonMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(side, 0.98, 1.65);
      group.add(band);

      const core = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.75, 8), flameMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(side, 0.98, 3.05);
      group.add(core);
    }
    // Cross strut connecting oversized turbines
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.36), metalMat);
    strut.position.set(0, 0.98, 1.65);
    group.add(strut);
  }

  // 2. BUMPERS (Front: -Z)
  if (loadout.bumper === 'bumper_ram') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.42, 0.45), metalMat);
    bar.position.set(0, 0.55, -2.05);
    bar.castShadow = true;
    group.add(bar);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.48), neonMat);
    glowStrip.position.set(0, 0.58, -2.06);
    group.add(glowStrip);
  } else if (loadout.bumper === 'bumper_spikes') {
    const plow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.52), darkMetalMat);
    plow.position.set(0, 0.56, -2.12);
    plow.castShadow = true;
    group.add(plow);

    // 5 aggressive forward chrome spikes
    const spikeGeo = new THREE.ConeGeometry(0.18, 0.85, 5);
    spikeGeo.rotateX(-Math.PI / 2);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(spikeGeo, i % 2 === 0 ? chromeMat : neonMat);
      spike.position.set(i * 0.54, 0.58, -2.72);
      spike.castShadow = true;
      group.add(spike);
    }
  }

  // 3. SPOILERS (Rear top: +Z, +Y)
  if (loadout.spoiler === 'spoiler_aero') {
    for (const side of [-0.72, 0.72]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.75, 0.28), darkMetalMat);
      post.position.set(side, 1.38, 1.42);
      group.add(post);
    }
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.12, 0.55), metalMat);
    wing.position.set(0, 1.76, 1.48);
    wing.rotation.x = 0.14;
    wing.castShadow = true;
    group.add(wing);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.08, 0.1), neonMat);
    edge.position.set(0, 1.79, 1.75);
    group.add(edge);
  } else if (loadout.spoiler === 'spoiler_absurd') {
    // Comically tall triple-deck sky-scraper spoiler!
    for (const side of [-0.88, 0.88]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.25, 0.42), darkMetalMat);
      pylon.position.set(side, 2.1, 1.45);
      pylon.castShadow = true;
      group.add(pylon);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.55, 0.95), neonMat);
      endplate.position.set(side * 1.48, 2.55, 1.55);
      group.add(endplate);
    }
    const tiers = [1.85, 2.5, 3.15];
    tiers.forEach((y, idx) => {
      const w = 2.7 + idx * 0.25;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.58), idx === 2 ? neonMat : metalMat);
      blade.position.set(0, y, 1.48 + idx * 0.08);
      blade.rotation.x = 0.16;
      blade.castShadow = true;
      group.add(blade);
    });
  }

  return group;
}

export interface MorphVisuals {
  gliderGroup: THREE.Group;
  hoverGroup: THREE.Group;
  monsterGroup: THREE.Group;
}

/**
 * Builds toggleable vehicle morph attachments (Glider wings, Hovercraft pontoons, Monster wheels).
 */
export function buildMorphVisuals(neonHex: number): MorphVisuals {
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.3 });
  const gliderMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const hoverMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.85,
    metalness: 0.15,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xff7b00,
    emissive: 0xff5500,
    emissiveIntensity: 1.3,
    roughness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: neonHex,
    emissive: neonHex,
    emissiveIntensity: 1.4,
  });

  // 1. Glider Wings
  const gliderGroup = new THREE.Group();
  gliderGroup.visible = false;
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.35), gliderMat);
    wing.position.set(side * 2.15, 1.12, 0.15);
    wing.rotation.z = side * -0.1;
    wing.rotation.y = side * -0.22;
    wing.castShadow = true;
    gliderGroup.add(wing);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.55, 1.15), accentMat);
    tip.position.set(side * 3.4, 1.28, 0.42);
    gliderGroup.add(tip);
  }
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.65), gliderMat);
  tailFin.position.set(0, 1.55, 1.9);
  gliderGroup.add(tailFin);

  // 2. Hovercraft / Boat Pontoons
  const hoverGroup = new THREE.Group();
  hoverGroup.visible = false;
  for (const side of [-1.22, 1.22]) {
    const pontoon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 3.85), hoverMat);
    pontoon.position.set(side, 0.34, 0.05);
    pontoon.castShadow = true;
    hoverGroup.add(pontoon);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 4), hoverMat);
    bow.rotation.x = -Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.position.set(side, 0.36, -2.25);
    hoverGroup.add(bow);
  }
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.1, 6, 12), darkMat);
  fanRing.position.set(0, 1.25, 1.85);
  hoverGroup.add(fanRing);

  // 3. Monster Truck Oversized Wheels
  const monsterGroup = new THREE.Group();
  monsterGroup.visible = false;
  const wheelGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.68, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.72, 8);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPositions: Array<[number, number, number]> = [
    [-1.45, 0.85, -1.28],
    [1.45, 0.85, -1.28],
    [-1.45, 0.85, 1.32],
    [1.45, 0.85, 1.32],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wx, wy, wz);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(wx, wy, wz);
    monsterGroup.add(tire, rim);
  }
  const liftAxle = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 2.7), darkMat);
  liftAxle.position.set(0, 0.85, 0);
  monsterGroup.add(liftAxle);

  return { gliderGroup, hoverGroup, monsterGroup };
}
