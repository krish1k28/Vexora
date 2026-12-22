import * as THREE from 'three';

// ============================================================================
// VEXORA SHARED 3D MODEL LIBRARY — Realistic Multi-Part Low-Lag 3D Models
// Every geometry and accent material is cached and tagged with
// userData.sharedGeo / userData.sharedMat so stage.dispose() never leaks or
// destroys shared GPU buffers.
// ============================================================================

const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();

function cachedGeo<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) {
    g = factory();
    geoCache.set(key, g);
  }
  return g;
}

export function cachedStdMat(
  key: string,
  params: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  let m = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial(params);
    matCache.set(key, m);
  }
  return m;
}

export function cachedBasicMat(
  key: string,
  params: THREE.MeshBasicMaterialParameters
): THREE.MeshBasicMaterial {
  let m = matCache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) {
    m = new THREE.MeshBasicMaterial(params);
    matCache.set(key, m);
  }
  return m;
}

function makeMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  sharedMat = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.userData.sharedGeo = true;
  if (sharedMat) m.userData.sharedMat = true;
  return m;
}

// Common shared accent materials
const darkMetalMat = () =>
  cachedStdMat('dark_metal', { color: 0x1e293b, metalness: 0.85, roughness: 0.24 });
const gunmetalMat = () =>
  cachedStdMat('gunmetal', { color: 0x334155, metalness: 0.8, roughness: 0.28 });
const chromeMat = () =>
  cachedStdMat('chrome', { color: 0xe2e8f0, metalness: 0.94, roughness: 0.14 });
const glassCanopyMat = () =>
  cachedStdMat('glass_canopy', {
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.08,
  });
const darkGlassMat = () =>
  cachedStdMat('dark_glass', {
    color: 0x0f172a,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
    metalness: 0.95,
    roughness: 0.06,
  });
const glowCyanMat = () =>
  cachedBasicMat('glow_cyan', { color: 0x38bdf8 });
const glowAmberMat = () =>
  cachedBasicMat('glow_amber', { color: 0xfacc15 });
const glowOrangeMat = () =>
  cachedBasicMat('glow_orange', { color: 0xf97316 });
const glowRedMat = () =>
  cachedBasicMat('glow_red', { color: 0xf43f5e });
const glowGreenMat = () =>
  cachedBasicMat('glow_green', { color: 0x22c55e });
const rubberTrackMat = () =>
  cachedStdMat('rubber_track', { color: 0x111827, metalness: 0.25, roughness: 0.85 });
const woodMat = () =>
  cachedStdMat('timber_wood', { color: 0x78350f, metalness: 0.15, roughness: 0.72 });
const goldTrimMat = () =>
  cachedStdMat('gold_trim', {
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.16,
  });

export interface SkinnedModel {
  group: THREE.Group;
  skinTargets: THREE.Mesh[];
}

export function applySkinToTargets(targets: THREE.Mesh[], nextMat: THREE.Material): void {
  for (const m of targets) {
    m.material = nextMat;
  }
}

// ============================================================================
// 1. REALISTIC 3D AEROPLANE (Flappy Jet 3D — Horizontal Fuselage + Wings + Tail + Spinning Propeller)
// Oriented facing +X (flight direction), Y up, Z wingspan
// ============================================================================
export interface AeroplaneModel extends SkinnedModel {
  propeller: THREE.Group;
}

export function buildAeroplaneModel(
  primaryMat: THREE.Material,
  options?: { isGhost?: boolean; scale?: number }
): AeroplaneModel {
  const isGhost = options?.isGhost ?? false;
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const accentMat = isGhost ? primaryMat : darkMetalMat();
  const canopyM = isGhost ? primaryMat : glassCanopyMat();
  const propM = isGhost ? primaryMat : chromeMat();
  const cowlM = isGhost ? primaryMat : gunmetalMat();

  // Streamlined horizontal fuselage (cylinder along X)
  const fuseGeo = cachedGeo('plane_fuse', () => {
    const g = new THREE.CylinderGeometry(0.24, 0.34, 1.45, 12);
    g.rotateZ(-Math.PI / 2);
    return g;
  });
  const fuselage = makeMesh(fuseGeo, primaryMat, isGhost);
  fuselage.position.set(0.05, 0, 0);
  group.add(fuselage);
  skinTargets.push(fuselage);

  // Tapered rear tailboom
  const tailBoomGeo = cachedGeo('plane_tailboom', () => {
    const g = new THREE.CylinderGeometry(0.11, 0.24, 0.9, 10);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const tailBoom = makeMesh(tailBoomGeo, primaryMat, isGhost);
  tailBoom.position.set(-0.98, 0.04, 0);
  group.add(tailBoom);
  skinTargets.push(tailBoom);

  // Engine cowling nose
  const cowlGeo = cachedGeo('plane_cowl', () => {
    const g = new THREE.CylinderGeometry(0.26, 0.34, 0.34, 12);
    g.rotateZ(-Math.PI / 2);
    return g;
  });
  const cowling = makeMesh(cowlGeo, cowlM, true);
  cowling.position.set(0.92, 0, 0);
  group.add(cowling);

  // Nose spinner cone
  const spinnerGeo = cachedGeo('plane_spinner', () => {
    const g = new THREE.ConeGeometry(0.16, 0.28, 10);
    g.rotateZ(-Math.PI / 2);
    return g;
  });
  const spinner = makeMesh(spinnerGeo, isGhost ? primaryMat : glowRedMat(), true);
  spinner.position.set(1.2, 0, 0);
  group.add(spinner);

  // Spinning 3-blade front propeller assembly
  const propeller = new THREE.Group();
  propeller.position.set(1.12, 0, 0);
  const bladeGeo = cachedGeo('plane_blade', () => new THREE.BoxGeometry(0.04, 0.92, 0.11));
  const b1 = makeMesh(bladeGeo, propM, true);
  const b2 = makeMesh(bladeGeo, propM, true);
  b2.rotation.x = Math.PI / 3;
  const b3 = makeMesh(bladeGeo, propM, true);
  b3.rotation.x = -Math.PI / 3;
  propeller.add(b1, b2, b3);
  group.add(propeller);

  // Swept/tapered main wings (left & right with slight dihedral)
  const wingGeo = cachedGeo('plane_wing', () => new THREE.BoxGeometry(0.72, 0.08, 1.32));
  const wingTipGeo = cachedGeo('plane_wingtip', () => new THREE.BoxGeometry(0.46, 0.07, 0.42));

  for (const side of [-1, 1]) {
    const w = makeMesh(wingGeo, primaryMat, isGhost);
    w.position.set(0.12, -0.04, side * 0.86);
    w.rotation.x = -side * 0.06;
    w.rotation.y = -side * 0.14;
    group.add(w);
    skinTargets.push(w);

    const tip = makeMesh(wingTipGeo, accentMat, true);
    tip.position.set(-0.02, 0.01, side * 1.62);
    tip.rotation.x = -side * 0.08;
    tip.rotation.y = -side * 0.22;
    group.add(tip);

    if (!isGhost) {
      const navLight = makeMesh(
        cachedGeo('plane_nav', () => new THREE.SphereGeometry(0.06, 6, 6)),
        side < 0 ? glowRedMat() : glowGreenMat(),
        true
      );
      navLight.position.set(0.02, 0.03, side * 1.82);
      group.add(navLight);
    }
  }

  // Tinted raised cockpit canopy
  const canopyGeo = cachedGeo('plane_canopy', () => new THREE.SphereGeometry(0.28, 12, 10));
  const canopy = makeMesh(canopyGeo, canopyM, true);
  canopy.scale.set(1.85, 0.85, 0.88);
  canopy.position.set(0.16, 0.25, 0);
  group.add(canopy);

  // Vertical tail fin (rudder)
  const vFinGeo = cachedGeo('plane_vfin', () => new THREE.BoxGeometry(0.55, 0.68, 0.07));
  const vFin = makeMesh(vFinGeo, primaryMat, isGhost);
  vFin.position.set(-1.24, 0.36, 0);
  vFin.rotation.z = 0.24;
  group.add(vFin);
  skinTargets.push(vFin);

  // Horizontal tail stabilizers (elevators)
  const hStabGeo = cachedGeo('plane_hstab', () => new THREE.BoxGeometry(0.38, 0.06, 1.05));
  const hStab = makeMesh(hStabGeo, accentMat, true);
  hStab.position.set(-1.25, 0.08, 0);
  group.add(hStab);

  // Underbelly exhaust / landing skid
  if (!isGhost) {
    const skidGeo = cachedGeo('plane_skid', () => new THREE.BoxGeometry(0.55, 0.09, 0.14));
    const skid = makeMesh(skidGeo, accentMat, true);
    skid.position.set(0.18, -0.34, 0);
    group.add(skid);
  }

  if (options?.scale) group.scale.setScalar(options.scale);
  return { group, skinTargets, propeller };
}

// ============================================================================
// 2. SLEEK HOVER SPORTS INTERCEPTOR (Neon Cube Runner 3D)
// Oriented facing -Z
// ============================================================================
export function buildHoverRacerModel(primaryMat: THREE.Material): SkinnedModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const chassis = makeMesh(
    cachedGeo('hr_chassis', () => new THREE.BoxGeometry(1.18, 0.42, 1.85)),
    primaryMat,
    false
  );
  chassis.position.set(0, 0.26, 0);
  skinTargets.push(chassis);

  const nose = makeMesh(
    cachedGeo('hr_nose', () => new THREE.BoxGeometry(0.92, 0.26, 0.72)),
    primaryMat,
    false
  );
  nose.position.set(0, 0.2, -1.08);
  nose.rotation.x = 0.18;
  skinTargets.push(nose);

  const canopy = makeMesh(
    cachedGeo('hr_canopy', () => new THREE.BoxGeometry(0.76, 0.34, 0.86)),
    darkGlassMat(),
    true
  );
  canopy.position.set(0, 0.56, -0.08);

  const spoilerWing = makeMesh(
    cachedGeo('hr_spoiler', () => new THREE.BoxGeometry(1.36, 0.08, 0.3)),
    darkMetalMat(),
    true
  );
  spoilerWing.position.set(0, 0.66, 0.82);

  const strutGeo = cachedGeo('hr_strut', () => new THREE.BoxGeometry(0.08, 0.26, 0.18));
  const podGeo = cachedGeo('hr_pod', () => new THREE.BoxGeometry(0.24, 0.26, 1.35));
  const exhaustGeo = cachedGeo('hr_exh', () => {
    const g = new THREE.CylinderGeometry(0.15, 0.11, 0.24, 10);
    g.rotateX(Math.PI / 2);
    return g;
  });

  for (const side of [-1, 1]) {
    const strut = makeMesh(strutGeo, darkMetalMat(), true);
    strut.position.set(side * 0.44, 0.52, 0.82);
    const pod = makeMesh(podGeo, gunmetalMat(), true);
    pod.position.set(side * 0.66, 0.2, 0.12);
    const exh = makeMesh(exhaustGeo, glowCyanMat(), true);
    exh.position.set(side * 0.32, 0.24, 0.98);
    group.add(strut, pod, exh);
  }

  group.add(chassis, nose, canopy, spoilerWing);
  return { group, skinTargets };
}

// ============================================================================
// 3. TWIN-ENGINE STARFIGHTER (Orbital Blaster 3D, Starforge Dogfighter 3D, Meteor Dodge, Asteroids Blitz)
// Oriented facing -Z (or +Z if rotated by caller)
// ============================================================================
export function buildStarfighterModel(
  primaryMat: THREE.Material,
  options?: { enemy?: boolean; scale?: number }
): SkinnedModel {
  const isEnemy = options?.enemy ?? false;
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  // Tapered fuselage
  const fuseGeo = cachedGeo('sf_fuse', () => {
    const g = new THREE.CylinderGeometry(0.16, 0.42, 2.25, 10);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const fuse = makeMesh(fuseGeo, primaryMat, isEnemy);
  skinTargets.push(fuse);

  // Sharp nose tip
  const noseGeo = cachedGeo('sf_nose', () => {
    const g = new THREE.ConeGeometry(0.16, 0.55, 10);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const nose = makeMesh(noseGeo, isEnemy ? darkMetalMat() : chromeMat(), true);
  nose.position.set(0, 0, -1.38);

  // Bubble canopy
  const canopy = makeMesh(
    cachedGeo('sf_canopy', () => new THREE.SphereGeometry(0.3, 10, 8)),
    isEnemy ? glowRedMat() : glassCanopyMat(),
    true
  );
  canopy.scale.set(0.88, 0.72, 1.65);
  canopy.position.set(0, 0.24, -0.18);

  // Swept delta wings + wingtip blasters + twin engine nacelles
  const wingGeo = cachedGeo('sf_wing', () => new THREE.BoxGeometry(1.18, 0.09, 0.86));
  const gunGeo = cachedGeo('sf_gun', () => {
    const g = new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6);
    g.rotateX(Math.PI / 2);
    return g;
  });
  const engineGeo = cachedGeo('sf_eng', () => {
    const g = new THREE.CylinderGeometry(0.16, 0.19, 0.65, 8);
    g.rotateX(Math.PI / 2);
    return g;
  });
  const finGeo = cachedGeo('sf_fin', () => new THREE.BoxGeometry(0.07, 0.48, 0.58));

  for (const side of [-1, 1]) {
    const wing = makeMesh(wingGeo, isEnemy ? primaryMat : darkMetalMat(), true);
    wing.position.set(side * 0.86, -0.02, 0.26);
    wing.rotation.y = side * 0.28;
    group.add(wing);

    const gun = makeMesh(gunGeo, chromeMat(), true);
    gun.position.set(side * 1.42, -0.02, -0.05);
    group.add(gun);

    const eng = makeMesh(engineGeo, gunmetalMat(), true);
    eng.position.set(side * 0.44, -0.04, 0.88);
    group.add(eng);

    const flame = makeMesh(
      cachedGeo('sf_flame', () => new THREE.SphereGeometry(0.13, 8, 6)),
      isEnemy ? glowRedMat() : glowOrangeMat(),
      true
    );
    flame.position.set(side * 0.44, -0.04, 1.24);
    group.add(flame);

    const fin = makeMesh(finGeo, primaryMat, isEnemy);
    fin.position.set(side * 0.42, 0.26, 0.82);
    fin.rotation.z = -side * 0.26;
    group.add(fin);
    skinTargets.push(fin);
  }

  group.add(fuse, nose, canopy);
  if (options?.scale) group.scale.setScalar(options.scale);
  return { group, skinTargets };
}

// ============================================================================
// 4. JETPACK SKY-JUMPER MECH (Sky Hopper 3D)
// ============================================================================
export function buildSkyJumperModel(primaryMat: THREE.Material, isAi = false): SkinnedModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const torso = makeMesh(
    cachedGeo('sj_torso', () => new THREE.BoxGeometry(0.68, 0.62, 0.48)),
    primaryMat,
    isAi
  );
  torso.position.y = 0.05;
  skinTargets.push(torso);

  const head = makeMesh(
    cachedGeo('sj_head', () => new THREE.SphereGeometry(0.32, 12, 10)),
    primaryMat,
    isAi
  );
  head.position.y = 0.56;
  skinTargets.push(head);

  const visor = makeMesh(
    cachedGeo('sj_visor', () => new THREE.BoxGeometry(0.46, 0.18, 0.16)),
    isAi ? glowAmberMat() : glowCyanMat(),
    true
  );
  visor.position.set(0, 0.58, 0.24);

  const packGeo = cachedGeo('sj_pack', () => new THREE.CylinderGeometry(0.14, 0.16, 0.56, 8));
  const bootGeo = cachedGeo('sj_boot', () => new THREE.BoxGeometry(0.24, 0.36, 0.34));
  for (const side of [-1, 1]) {
    const pack = makeMesh(packGeo, gunmetalMat(), true);
    pack.position.set(side * 0.2, 0.08, -0.32);
    const nozzle = makeMesh(
      cachedGeo('sj_noz', () => new THREE.ConeGeometry(0.11, 0.24, 6)),
      glowOrangeMat(),
      true
    );
    nozzle.rotation.x = Math.PI;
    nozzle.position.set(side * 0.2, -0.28, -0.32);
    const boot = makeMesh(bootGeo, darkMetalMat(), true);
    boot.position.set(side * 0.2, -0.4, 0.04);
    group.add(pack, nozzle, boot);
  }

  group.add(torso, head, visor);
  return { group, skinTargets };
}

// ============================================================================
// 5. ARMORED BATTLE TANK (Tank Arena 3D)
// Oriented facing +Z
// ============================================================================
export interface TankModel extends SkinnedModel {
  turret: THREE.Group;
}

export function buildBattleTankModel(primaryMat: THREE.Material, isEnemy = false): TankModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  // Sloped lower + upper hull
  const hull = makeMesh(
    cachedGeo('tk_hull', () => new THREE.BoxGeometry(1.16, 0.44, 1.72)),
    primaryMat,
    isEnemy
  );
  hull.position.set(0, 0.36, 0);
  skinTargets.push(hull);

  const glacis = makeMesh(
    cachedGeo('tk_glacis', () => new THREE.BoxGeometry(1.08, 0.24, 0.46)),
    primaryMat,
    isEnemy
  );
  glacis.position.set(0, 0.34, 0.86);
  glacis.rotation.x = 0.42;
  skinTargets.push(glacis);

  // Armored side tracks + road wheel detail
  const trackGeo = cachedGeo('tk_track', () => new THREE.BoxGeometry(0.32, 0.42, 1.88));
  const fenderGeo = cachedGeo('tk_fender', () => new THREE.BoxGeometry(0.36, 0.09, 1.92));
  for (const side of [-1, 1]) {
    const track = makeMesh(trackGeo, rubberTrackMat(), true);
    track.position.set(side * 0.66, 0.22, 0);
    const fender = makeMesh(fenderGeo, gunmetalMat(), true);
    fender.position.set(side * 0.66, 0.46, 0);
    group.add(track, fender);
  }

  // Rotating turret + mantlet + barrel + muzzle brake + cupola
  const turret = new THREE.Group();
  turret.position.set(0, 0.66, -0.05);

  const turretBody = makeMesh(
    cachedGeo('tk_turret', () => new THREE.BoxGeometry(0.92, 0.38, 1.04)),
    primaryMat,
    isEnemy
  );
  skinTargets.push(turretBody);

  const cupola = makeMesh(
    cachedGeo('tk_cupola', () => new THREE.CylinderGeometry(0.22, 0.25, 0.16, 10)),
    gunmetalMat(),
    true
  );
  cupola.position.set(-0.2, 0.24, -0.12);

  const mantlet = makeMesh(
    cachedGeo('tk_mantlet', () => new THREE.BoxGeometry(0.46, 0.24, 0.22)),
    darkMetalMat(),
    true
  );
  mantlet.position.set(0, 0.02, 0.54);

  const barrel = makeMesh(
    cachedGeo('tk_barrel', () => {
      const g = new THREE.CylinderGeometry(0.08, 0.1, 1.28, 8);
      g.rotateX(Math.PI / 2);
      return g;
    }),
    gunmetalMat(),
    true
  );
  barrel.position.set(0, 0.03, 1.12);

  const muzzle = makeMesh(
    cachedGeo('tk_muzzle', () => {
      const g = new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8);
      g.rotateX(Math.PI / 2);
      return g;
    }),
    darkMetalMat(),
    true
  );
  muzzle.position.set(0, 0.03, 1.76);

  turret.add(turretBody, cupola, mantlet, barrel, muzzle);
  group.add(hull, glacis, turret);
  return { group, skinTargets, turret };
}

// ============================================================================
// 6. ARTICULATED BATTLE MECH (Cyber Mech Arena 3D)
// ============================================================================
export interface MechModel extends SkinnedModel {
  upperBody: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export function buildBattleMechModel(primaryMat: THREE.Material, isEnemy = false): MechModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const legGeo = cachedGeo('mc_leg', () => new THREE.BoxGeometry(0.36, 0.92, 0.42));
  const footGeo = cachedGeo('mc_foot', () => new THREE.BoxGeometry(0.46, 0.22, 0.66));

  const makeLeg = (x: number) => {
    const lg = new THREE.Group();
    lg.position.set(x, 0.92, 0);
    const shin = makeMesh(legGeo, gunmetalMat(), true);
    shin.position.y = -0.42;
    const foot = makeMesh(footGeo, darkMetalMat(), true);
    foot.position.set(0, -0.82, -0.08);
    lg.add(shin, foot);
    return lg;
  };
  const leftLeg = makeLeg(-0.44);
  const rightLeg = makeLeg(0.44);

  const pelvis = makeMesh(
    cachedGeo('mc_pelvis', () => new THREE.BoxGeometry(1.02, 0.34, 0.72)),
    darkMetalMat(),
    true
  );
  pelvis.position.y = 0.98;

  const upperBody = new THREE.Group();
  upperBody.position.y = 1.38;

  const torso = makeMesh(
    cachedGeo('mc_torso', () => new THREE.BoxGeometry(1.32, 0.96, 1.02)),
    primaryMat,
    isEnemy
  );
  skinTargets.push(torso);

  const head = makeMesh(
    cachedGeo('mc_head', () => new THREE.BoxGeometry(0.58, 0.42, 0.56)),
    primaryMat,
    isEnemy
  );
  head.position.set(0, 0.66, -0.05);
  skinTargets.push(head);

  const visor = makeMesh(
    cachedGeo('mc_visor', () => new THREE.BoxGeometry(0.5, 0.16, 0.14)),
    isEnemy ? glowRedMat() : glowCyanMat(),
    true
  );
  visor.position.set(0, 0.68, -0.32);

  const pauldronGeo = cachedGeo('mc_pauldron', () => new THREE.BoxGeometry(0.48, 0.52, 0.76));
  const cannonGeo = cachedGeo('mc_cannon', () => {
    const g = new THREE.CylinderGeometry(0.11, 0.14, 1.32, 8);
    g.rotateX(Math.PI / 2);
    return g;
  });
  for (const side of [-1, 1]) {
    const pauldron = makeMesh(pauldronGeo, primaryMat, isEnemy);
    pauldron.position.set(side * 0.88, 0.24, 0);
    skinTargets.push(pauldron);
    const cannon = makeMesh(cannonGeo, gunmetalMat(), true);
    cannon.position.set(side * 0.96, -0.1, -0.52);
    const muzzle = makeMesh(
      cachedGeo('mc_muz', () => new THREE.SphereGeometry(0.12, 6, 6)),
      isEnemy ? glowRedMat() : glowCyanMat(),
      true
    );
    muzzle.position.set(side * 0.96, -0.1, -1.2);
    upperBody.add(pauldron, cannon, muzzle);
  }

  upperBody.add(torso, head, visor);
  group.add(leftLeg, rightLeg, pelvis, upperBody);
  return { group, skinTargets, upperBody, leftLeg, rightLeg };
}

// ============================================================================
// 7. DEEP-SEA SUBMARINE (Abyssal Sub Command 3D)
// Oriented facing -Z
// ============================================================================
export interface SubModel extends SkinnedModel {
  propeller: THREE.Group;
}

export function buildSubmarineModel(primaryMat: THREE.Material, isEnemy = false): SubModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const hullGeo = cachedGeo('sub_hull', () => {
    const g = new THREE.CapsuleGeometry(0.58, 1.85, 8, 14);
    g.rotateX(Math.PI / 2);
    return g;
  });
  const hull = makeMesh(hullGeo, primaryMat, isEnemy);
  skinTargets.push(hull);

  // Conning tower (sail) + periscope
  const tower = makeMesh(
    cachedGeo('sub_tower', () => new THREE.BoxGeometry(0.42, 0.72, 0.92)),
    primaryMat,
    isEnemy
  );
  tower.position.set(0, 0.68, -0.15);
  skinTargets.push(tower);

  const periscope = makeMesh(
    cachedGeo('sub_peri', () => new THREE.CylinderGeometry(0.05, 0.06, 0.45, 6)),
    chromeMat(),
    true
  );
  periscope.position.set(0, 1.18, -0.2);

  // Glass bow observation dome
  const viewport = makeMesh(
    cachedGeo('sub_view', () => new THREE.SphereGeometry(0.44, 12, 10)),
    isEnemy ? glowRedMat() : glassCanopyMat(),
    true
  );
  viewport.position.set(0, 0.04, -1.22);

  // Bow dive planes + stern cruciform fins
  const divePlane = makeMesh(
    cachedGeo('sub_dive', () => new THREE.BoxGeometry(1.75, 0.08, 0.36)),
    gunmetalMat(),
    true
  );
  divePlane.position.set(0, 0.04, -0.65);

  const sternH = makeMesh(
    cachedGeo('sub_sh', () => new THREE.BoxGeometry(1.25, 0.08, 0.38)),
    gunmetalMat(),
    true
  );
  sternH.position.set(0, 0, 1.25);

  const sternV = makeMesh(
    cachedGeo('sub_sv', () => new THREE.BoxGeometry(0.08, 1.15, 0.38)),
    gunmetalMat(),
    true
  );
  sternV.position.set(0, 0.05, 1.25);

  // 4-blade brass/chrome rear propeller
  const propeller = new THREE.Group();
  propeller.position.set(0, 0, 1.56);
  const pBladeGeo = cachedGeo('sub_pblade', () => new THREE.BoxGeometry(0.88, 0.14, 0.05));
  const pb1 = makeMesh(pBladeGeo, goldTrimMat(), true);
  const pb2 = makeMesh(pBladeGeo, goldTrimMat(), true);
  pb2.rotation.z = Math.PI / 2;
  propeller.add(pb1, pb2);

  group.add(hull, tower, periscope, viewport, divePlane, sternH, sternV, propeller);
  return { group, skinTargets, propeller };
}

// ============================================================================
// 8. ARTICULATED PARKOUR RUNNER (Skyward Parkour 3D)
// ============================================================================
export interface RunnerModel extends SkinnedModel {
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

export function buildParkourRunnerModel(primaryMat: THREE.Material, isRival = false): RunnerModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const torso = makeMesh(
    cachedGeo('pr_torso', () => new THREE.BoxGeometry(0.56, 0.68, 0.34)),
    primaryMat,
    isRival
  );
  torso.position.y = 0.96;
  skinTargets.push(torso);

  const head = makeMesh(
    cachedGeo('pr_head', () => new THREE.SphereGeometry(0.26, 10, 8)),
    primaryMat,
    isRival
  );
  head.position.y = 1.52;
  skinTargets.push(head);

  const visor = makeMesh(
    cachedGeo('pr_visor', () => new THREE.BoxGeometry(0.38, 0.14, 0.14)),
    isRival ? glowRedMat() : glowAmberMat(),
    true
  );
  visor.position.set(0, 1.54, -0.2);

  const pack = makeMesh(
    cachedGeo('pr_pack', () => new THREE.BoxGeometry(0.38, 0.46, 0.2)),
    darkMetalMat(),
    true
  );
  pack.position.set(0, 1.0, 0.24);

  const legGeo = cachedGeo('pr_leg', () => new THREE.BoxGeometry(0.2, 0.62, 0.24));
  const armGeo = cachedGeo('pr_arm', () => new THREE.BoxGeometry(0.16, 0.54, 0.18));

  const leftLeg = makeMesh(legGeo, darkMetalMat(), true);
  leftLeg.position.set(-0.16, 0.34, 0);
  const rightLeg = makeMesh(legGeo, darkMetalMat(), true);
  rightLeg.position.set(0.16, 0.34, 0);
  const leftArm = makeMesh(armGeo, primaryMat, isRival);
  leftArm.position.set(-0.38, 0.96, 0);
  skinTargets.push(leftArm);
  const rightArm = makeMesh(armGeo, primaryMat, isRival);
  rightArm.position.set(0.38, 0.96, 0);
  skinTargets.push(rightArm);

  group.add(torso, head, visor, pack, leftLeg, rightLeg, leftArm, rightArm);
  return { group, skinTargets, leftLeg, rightLeg, leftArm, rightArm };
}

// ============================================================================
// 9. DUNGEON KNIGHT & MONSTERS (Pixel Dungeon Dash 3D & Bastion Siege 3D)
// ============================================================================
export function buildDungeonKnightModel(primaryMat: THREE.Material, isEnemy = false): SkinnedModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const torso = makeMesh(
    cachedGeo('kn_torso', () => new THREE.BoxGeometry(0.68, 0.78, 0.46)),
    primaryMat,
    isEnemy
  );
  torso.position.y = 0.64;
  skinTargets.push(torso);

  const helm = makeMesh(
    cachedGeo('kn_helm', () => new THREE.BoxGeometry(0.52, 0.5, 0.52)),
    primaryMat,
    isEnemy
  );
  helm.position.y = 1.28;
  skinTargets.push(helm);

  const plume = makeMesh(
    cachedGeo('kn_plume', () => new THREE.BoxGeometry(0.12, 0.24, 0.46)),
    isEnemy ? glowRedMat() : glowAmberMat(),
    true
  );
  plume.position.set(0, 1.62, -0.04);

  const visor = makeMesh(
    cachedGeo('kn_visor', () => new THREE.BoxGeometry(0.42, 0.12, 0.08)),
    isEnemy ? glowRedMat() : glowCyanMat(),
    true
  );
  visor.position.set(0, 1.3, 0.26);

  // Broadsword in right hand
  const blade = makeMesh(
    cachedGeo('kn_blade', () => new THREE.BoxGeometry(0.1, 0.85, 0.14)),
    chromeMat(),
    true
  );
  blade.position.set(0.5, 0.92, 0.35);
  blade.rotation.x = 0.5;

  // Heater shield on left arm
  const shield = makeMesh(
    cachedGeo('kn_shield', () => new THREE.BoxGeometry(0.12, 0.62, 0.48)),
    isEnemy ? darkMetalMat() : goldTrimMat(),
    true
  );
  shield.position.set(-0.46, 0.68, 0.14);

  group.add(torso, helm, plume, visor, blade, shield);
  return { group, skinTargets };
}

export function buildBatteringRamModel(): THREE.Group {
  const group = new THREE.Group();
  const roofL = makeMesh(
    cachedGeo('ram_roof', () => new THREE.BoxGeometry(1.1, 0.14, 2.7)),
    woodMat(),
    true
  );
  roofL.position.set(-0.48, 1.35, 0);
  roofL.rotation.z = 0.55;
  const roofR = makeMesh(
    cachedGeo('ram_roof', () => new THREE.BoxGeometry(1.1, 0.14, 2.7)),
    woodMat(),
    true
  );
  roofR.position.set(0.48, 1.35, 0);
  roofR.rotation.z = -0.55;

  const log = makeMesh(
    cachedGeo('ram_log', () => {
      const g = new THREE.CylinderGeometry(0.24, 0.26, 3.1, 8);
      g.rotateX(Math.PI / 2);
      return g;
    }),
    woodMat(),
    true
  );
  log.position.set(0, 0.68, 0.18);

  const ironCap = makeMesh(
    cachedGeo('ram_cap', () => {
      const g = new THREE.ConeGeometry(0.28, 0.48, 8);
      g.rotateX(Math.PI / 2);
      return g;
    }),
    gunmetalMat(),
    true
  );
  ironCap.position.set(0, 0.68, 1.85);

  const wheelGeo = cachedGeo('ram_wheel', () => {
    const g = new THREE.CylinderGeometry(0.36, 0.36, 0.18, 10);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-0.85, 0.85]) {
      const w = makeMesh(wheelGeo, rubberTrackMat(), true);
      w.position.set(sx, 0.36, sz);
      group.add(w);
    }
  }
  group.add(roofL, roofR, log, ironCap);
  return group;
}

// ============================================================================
// 10. ORBITAL DEFENSE TURRET, ALIEN INVADERS & UFO SAUCER (Retro Invaders & Asteroids)
// ============================================================================
export function buildDefenseTurretModel(primaryMat: THREE.Material): SkinnedModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const base = makeMesh(
    cachedGeo('dt_base', () => new THREE.BoxGeometry(1.75, 0.42, 1.1)),
    primaryMat,
    false
  );
  base.position.y = 0.22;
  skinTargets.push(base);

  const dome = makeMesh(
    cachedGeo('dt_dome', () => new THREE.CylinderGeometry(0.48, 0.64, 0.38, 12)),
    primaryMat,
    false
  );
  dome.position.y = 0.56;
  skinTargets.push(dome);

  const barrelGeo = cachedGeo('dt_barrel', () => {
    const g = new THREE.CylinderGeometry(0.1, 0.13, 1.15, 8);
    g.rotateX(Math.PI / 2);
    return g;
  });
  for (const side of [-0.26, 0.26]) {
    const b = makeMesh(barrelGeo, chromeMat(), true);
    b.position.set(side, 0.58, -0.68);
    group.add(b);
  }
  const core = makeMesh(
    cachedGeo('dt_core', () => new THREE.SphereGeometry(0.18, 8, 6)),
    glowCyanMat(),
    true
  );
  core.position.set(0, 0.78, 0);
  group.add(base, dome, core);
  return { group, skinTargets };
}

export function buildAlienInvaderModel(colorHex: number, isCommander: boolean): THREE.Group {
  const group = new THREE.Group();
  const mat = cachedStdMat(`alien_${colorHex}`, {
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.38,
    metalness: 0.8,
    roughness: 0.2,
  });

  const head = makeMesh(
    cachedGeo(isCommander ? 'al_cmd' : 'al_body', () =>
      isCommander ? new THREE.OctahedronGeometry(0.48, 0) : new THREE.BoxGeometry(0.84, 0.48, 0.6)
    ),
    mat,
    true
  );
  group.add(head);

  const wingGeo = cachedGeo('al_wing', () => new THREE.BoxGeometry(0.32, 0.16, 0.42));
  const eyeGeo = cachedGeo('al_eye', () => new THREE.SphereGeometry(0.09, 6, 6));
  for (const side of [-1, 1]) {
    const wing = makeMesh(wingGeo, darkMetalMat(), true);
    wing.position.set(side * 0.56, -0.05, 0);
    wing.rotation.z = side * 0.35;
    const eye = makeMesh(eyeGeo, glowAmberMat(), true);
    eye.position.set(side * 0.2, 0.08, 0.3);
    group.add(wing, eye);
  }
  return group;
}

export function buildUfoSaucerModel(colorHex = 0xfacc15): THREE.Group {
  const group = new THREE.Group();
  const hullMat = cachedStdMat(`ufo_${colorHex}`, {
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.5,
    metalness: 0.9,
    roughness: 0.14,
  });
  const disc = makeMesh(
    cachedGeo('ufo_disc', () => new THREE.CylinderGeometry(0.52, 1.15, 0.32, 14)),
    hullMat,
    true
  );
  const bottom = makeMesh(
    cachedGeo('ufo_bot', () => new THREE.CylinderGeometry(1.12, 0.48, 0.2, 14)),
    darkMetalMat(),
    true
  );
  bottom.position.y = -0.22;
  const dome = makeMesh(
    cachedGeo('ufo_dome', () => new THREE.SphereGeometry(0.48, 10, 8)),
    glassCanopyMat(),
    true
  );
  dome.position.y = 0.18;
  group.add(disc, bottom, dome);
  return group;
}

// ============================================================================
// 11. SPIKED SEA / EMP MINE + BANDED TREASURE CHEST + MAGNETIC PADDLE
// ============================================================================
export function buildSpikedMineModel(colorHex = 0xf43f5e): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = cachedStdMat(`mine_${colorHex}`, {
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.55,
    metalness: 0.78,
    roughness: 0.22,
  });
  const core = makeMesh(
    cachedGeo('mine_core', () => new THREE.IcosahedronGeometry(0.58, 0)),
    bodyMat,
    true
  );
  group.add(core);
  const spikeGeo = cachedGeo('mine_spike', () => new THREE.ConeGeometry(0.11, 0.38, 6));
  const dirs: [number, number, number, number, number][] = [
    [0, 0.64, 0, 0, 0],
    [0, -0.64, 0, Math.PI, 0],
    [0.64, 0, 0, 0, -Math.PI / 2],
    [-0.64, 0, 0, 0, Math.PI / 2],
    [0, 0, 0.64, Math.PI / 2, 0],
    [0, 0, -0.64, -Math.PI / 2, 0],
  ];
  for (const [x, y, z, rx, rz] of dirs) {
    const sp = makeMesh(spikeGeo, darkMetalMat(), true);
    sp.position.set(x, y, z);
    sp.rotation.set(rx, 0, rz);
    group.add(sp);
  }
  return group;
}

export function buildTreasureChestModel(): THREE.Group {
  const group = new THREE.Group();
  const base = makeMesh(
    cachedGeo('ch_base', () => new THREE.BoxGeometry(0.84, 0.44, 0.62)),
    woodMat(),
    true
  );
  const lid = makeMesh(
    cachedGeo('ch_lid', () => {
      const g = new THREE.CylinderGeometry(0.31, 0.31, 0.84, 8, 1, false, 0, Math.PI);
      g.rotateZ(Math.PI / 2);
      return g;
    }),
    goldTrimMat(),
    true
  );
  lid.position.y = 0.22;
  const clasp = makeMesh(
    cachedGeo('ch_clasp', () => new THREE.BoxGeometry(0.16, 0.22, 0.1)),
    goldTrimMat(),
    true
  );
  clasp.position.set(0, 0.14, 0.32);
  group.add(base, lid, clasp);
  return group;
}

export function buildMagneticPaddleModel(primaryMat: THREE.Material, width = 3.2): SkinnedModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];
  const main = makeMesh(
    cachedGeo(`pad_main_${width}`, () => new THREE.BoxGeometry(width * 0.72, 0.42, 0.66)),
    primaryMat,
    false
  );
  skinTargets.push(main);

  const capGeo = cachedGeo('pad_cap', () => new THREE.CylinderGeometry(0.32, 0.32, 0.44, 10));
  for (const side of [-1, 1]) {
    const cap = makeMesh(capGeo, chromeMat(), true);
    cap.position.set(side * (width * 0.38), 0, 0);
    group.add(cap);
  }
  const rail = makeMesh(
    cachedGeo(`pad_rail_${width}`, () => new THREE.BoxGeometry(width * 0.66, 0.12, 0.14)),
    glowCyanMat(),
    true
  );
  rail.position.set(0, 0.08, -0.34);
  group.add(main, rail);
  return { group, skinTargets };
}

export function buildTargetRingModel(kind: 'normal' | 'gold' | 'decoy'): THREE.Group {
  const group = new THREE.Group();
  const col = kind === 'decoy' ? 0xa855f7 : kind === 'gold' ? 0xfacc15 : 0x38bdf8;
  const mat = cachedStdMat(`tgt_${kind}`, {
    color: col,
    emissive: col,
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.15,
  });
  const outer = makeMesh(
    cachedGeo('tgt_outer', () => new THREE.TorusGeometry(0.95, 0.16, 10, 20)),
    mat,
    true
  );
  const inner = makeMesh(
    cachedGeo('tgt_inner', () => new THREE.TorusGeometry(0.5, 0.1, 8, 16)),
    chromeMat(),
    true
  );
  group.add(outer, inner);
  if (kind === 'decoy') {
    const barGeo = cachedGeo('tgt_x', () => new THREE.BoxGeometry(1.5, 0.16, 0.14));
    const b1 = makeMesh(barGeo, glowRedMat(), true);
    b1.rotation.z = Math.PI / 4;
    const b2 = makeMesh(barGeo, glowRedMat(), true);
    b2.rotation.z = -Math.PI / 4;
    group.add(b1, b2);
  } else {
    const core = makeMesh(
      cachedGeo('tgt_core', () => new THREE.SphereGeometry(0.24, 8, 8)),
      kind === 'gold' ? glowAmberMat() : glowCyanMat(),
      true
    );
    group.add(core);
  }
  return group;
}

export function buildFlagBeaconModel(): THREE.Group {
  const group = new THREE.Group();
  const base = makeMesh(
    cachedGeo('flg_base', () => new THREE.CylinderGeometry(0.26, 0.3, 0.08, 8)),
    darkMetalMat(),
    true
  );
  const pole = makeMesh(
    cachedGeo('flg_pole', () => new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6)),
    chromeMat(),
    true
  );
  pole.position.y = 0.36;
  const pennant = makeMesh(
    cachedGeo('flg_pen', () => new THREE.BoxGeometry(0.38, 0.24, 0.05)),
    glowRedMat(),
    true
  );
  pennant.position.set(0.19, 0.56, 0);
  group.add(base, pole, pennant);
  return group;
}

// ============================================================================
// 12. ULTRA-REALISTIC OFF-ROAD RALLY COUPE (Apex Drift Rally 3D)
// Oriented facing -Z (forward), Y up
// ============================================================================
export interface RallyCarModel extends SkinnedModel {
  wheels: THREE.Group[];
  headlights: THREE.Mesh[];
}

export function buildRallyCarModel(primaryMat: THREE.Material, isRival = false): RallyCarModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];
  const wheels: THREE.Group[] = [];
  const headlights: THREE.Mesh[] = [];

  // Sculpted lower body tub + flared wheel arches
  const chassis = makeMesh(
    cachedGeo('rc_chassis', () => new THREE.BoxGeometry(1.78, 0.5, 3.65)),
    primaryMat,
    isRival
  );
  chassis.position.set(0, 0.56, 0);
  skinTargets.push(chassis);

  // Sloped hood with turbo intake scoop
  const hood = makeMesh(
    cachedGeo('rc_hood', () => new THREE.BoxGeometry(1.62, 0.18, 1.25)),
    primaryMat,
    isRival
  );
  hood.position.set(0, 0.82, -1.06);
  hood.rotation.x = 0.08;
  skinTargets.push(hood);

  const hoodScoop = makeMesh(
    cachedGeo('rc_scoop', () => new THREE.BoxGeometry(0.54, 0.14, 0.48)),
    darkMetalMat(),
    true
  );
  hoodScoop.position.set(0, 0.94, -1.02);

  // Cabin greenhouse + tinted glass windshield & side windows
  const cabin = makeMesh(
    cachedGeo('rc_cabin', () => new THREE.BoxGeometry(1.42, 0.54, 1.56)),
    darkGlassMat(),
    true
  );
  cabin.position.set(0, 1.06, 0.14);

  const roof = makeMesh(
    cachedGeo('rc_roof', () => new THREE.BoxGeometry(1.46, 0.1, 1.48)),
    primaryMat,
    isRival
  );
  roof.position.set(0, 1.34, 0.16);
  skinTargets.push(roof);

  // Roof-mounted 4-lamp rally light pod
  const lightBar = makeMesh(
    cachedGeo('rc_lbar', () => new THREE.BoxGeometry(1.16, 0.12, 0.24)),
    darkMetalMat(),
    true
  );
  lightBar.position.set(0, 1.44, -0.42);
  const lampGeo = cachedGeo('rc_lamp', () => new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10));
  for (const lx of [-0.42, -0.14, 0.14, 0.42]) {
    const lamp = makeMesh(lampGeo, glowAmberMat(), true);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 1.44, -0.55);
    group.add(lamp);
    headlights.push(lamp);
  }

  // Front bash bar & skid plate + twin LED headlights
  const bumper = makeMesh(
    cachedGeo('rc_bumper', () => new THREE.BoxGeometry(1.86, 0.26, 0.28)),
    gunmetalMat(),
    true
  );
  bumper.position.set(0, 0.42, -1.86);

  const hlGeo = cachedGeo('rc_hl', () => new THREE.BoxGeometry(0.36, 0.14, 0.08));
  const tlGeo = cachedGeo('rc_tl', () => new THREE.BoxGeometry(0.42, 0.14, 0.08));
  for (const side of [-1, 1]) {
    const hl = makeMesh(hlGeo, glowCyanMat(), true);
    hl.position.set(side * 0.62, 0.68, -1.84);
    group.add(hl);
    headlights.push(hl);

    const tl = makeMesh(tlGeo, glowRedMat(), true);
    tl.position.set(side * 0.6, 0.68, 1.84);
    group.add(tl);

    // Flared rally fender arches
    const archF = makeMesh(
      cachedGeo('rc_arch', () => new THREE.BoxGeometry(0.22, 0.28, 0.86)),
      darkMetalMat(),
      true
    );
    archF.position.set(side * 0.94, 0.58, -1.16);
    const archR = makeMesh(
      cachedGeo('rc_arch', () => new THREE.BoxGeometry(0.22, 0.28, 0.86)),
      darkMetalMat(),
      true
    );
    archR.position.set(side * 0.94, 0.58, 1.12);
    group.add(archF, archR);
  }

  // Twin-deck carbon rear rally wing + endplates
  const wingDeck = makeMesh(
    cachedGeo('rc_wing', () => new THREE.BoxGeometry(1.76, 0.08, 0.36)),
    darkMetalMat(),
    true
  );
  wingDeck.position.set(0, 1.32, 1.66);
  const strutGeo = cachedGeo('rc_wstrut', () => new THREE.BoxGeometry(0.08, 0.52, 0.28));
  for (const side of [-1, 1]) {
    const st = makeMesh(strutGeo, primaryMat, isRival);
    st.position.set(side * 0.62, 1.04, 1.66);
    skinTargets.push(st);
    group.add(st);
  }

  // Twin chrome rally exhaust pipes
  const exhGeo = cachedGeo('rc_exh', () => {
    const g = new THREE.CylinderGeometry(0.08, 0.09, 0.34, 8);
    g.rotateX(Math.PI / 2);
    return g;
  });
  for (const side of [-0.36, 0.36]) {
    const exh = makeMesh(exhGeo, chromeMat(), true);
    exh.position.set(side, 0.34, 1.9);
    group.add(exh);
  }

  // 4 Knobby off-road rally wheels with gold alloy rims
  const tireGeo = cachedGeo('rc_tire', () => {
    const g = new THREE.CylinderGeometry(0.4, 0.4, 0.32, 14);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const rimGeo = cachedGeo('rc_rim', () => {
    const g = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const wheelCoords: [number, number, number][] = [
    [-0.95, 0.4, -1.16],
    [0.95, 0.4, -1.16],
    [-0.95, 0.4, 1.12],
    [0.95, 0.4, 1.12],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const tire = makeMesh(tireGeo, rubberTrackMat(), true);
    const rim = makeMesh(rimGeo, isRival ? chromeMat() : goldTrimMat(), true);
    wg.add(tire, rim);
    group.add(wg);
    wheels.push(wg);
  }

  group.add(chassis, hood, hoodScoop, cabin, roof, lightBar, bumper, wingDeck);
  return { group, skinTargets, wheels, headlights };
}

// ============================================================================
// 13. LATHE-SCULPTED BOWLING PIN & PBR BOWLING BALL (Neon Strike Bowling 3D)
// ============================================================================
export function buildBowlingPinModel(): THREE.Group {
  const group = new THREE.Group();
  const pinGeo = cachedGeo('bp_lathe', () => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.24, 0.26),
      new THREE.Vector2(0.26, 0.52),
      new THREE.Vector2(0.18, 0.82),
      new THREE.Vector2(0.11, 1.05),
      new THREE.Vector2(0.14, 1.24),
      new THREE.Vector2(0.15, 1.38),
      new THREE.Vector2(0.08, 1.5),
      new THREE.Vector2(0.0, 1.54),
    ];
    return new THREE.LatheGeometry(pts, 16);
  });
  const ivoryMat = cachedStdMat('bp_ivory', {
    color: 0xf8fafc,
    metalness: 0.12,
    roughness: 0.14,
  });
  const body = makeMesh(pinGeo, ivoryMat, true);

  // Twin crimson neck stripes
  const stripeGeo = cachedGeo('bp_stripe', () => new THREE.TorusGeometry(0.125, 0.022, 8, 16));
  const stripeMat = cachedStdMat('bp_red', {
    color: 0xef4444,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.4,
    metalness: 0.25,
    roughness: 0.25,
  });
  const s1 = makeMesh(stripeGeo, stripeMat, true);
  s1.rotation.x = Math.PI / 2;
  s1.position.y = 1.02;
  const s2 = makeMesh(stripeGeo, stripeMat, true);
  s2.rotation.x = Math.PI / 2;
  s2.position.y = 1.11;

  group.add(body, s1, s2);
  return group;
}

export function buildBowlingBallModel(primaryMat: THREE.Material): SkinnedModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];
  const sphere = makeMesh(
    cachedGeo('bb_sphere', () => new THREE.SphereGeometry(0.46, 20, 16)),
    primaryMat,
    false
  );
  skinTargets.push(sphere);

  const holeGeo = cachedGeo('bb_hole', () => new THREE.CylinderGeometry(0.055, 0.055, 0.06, 8));
  const holeMat = darkMetalMat();
  const holes: [number, number, number][] = [
    [-0.08, 0.43, 0.1],
    [0.08, 0.43, 0.1],
    [0.0, 0.42, -0.11],
  ];
  for (const [hx, hy, hz] of holes) {
    const h = makeMesh(holeGeo, holeMat, true);
    h.position.set(hx, hy, hz);
    group.add(h);
  }
  group.add(sphere);
  return { group, skinTargets };
}

// ============================================================================
// 14. ARMORED QUAD-ROTOR SNIPER DRONE (Skyline Sniper 3D)
// ============================================================================
export interface SniperDroneModel {
  group: THREE.Group;
  rotors: THREE.Mesh[];
}

export function buildSniperDroneModel(isGold = false): SniperDroneModel {
  const group = new THREE.Group();
  const rotors: THREE.Mesh[] = [];

  const bodyMat = isGold
    ? goldTrimMat()
    : cachedStdMat('sd_body', { color: 0x334155, metalness: 0.88, roughness: 0.22 });

  const core = makeMesh(
    cachedGeo('sd_core', () => new THREE.OctahedronGeometry(0.56, 1)),
    bodyMat,
    true
  );
  core.scale.set(1.25, 0.7, 1.0);

  // Glowing bullseye optical eye lens
  const eyeRing = makeMesh(
    cachedGeo('sd_ering', () => new THREE.TorusGeometry(0.24, 0.05, 8, 16)),
    chromeMat(),
    true
  );
  eyeRing.position.set(0, 0, 0.46);
  const eyeCore = makeMesh(
    cachedGeo('sd_ecore', () => new THREE.SphereGeometry(0.18, 10, 8)),
    isGold ? glowAmberMat() : glowRedMat(),
    true
  );
  eyeCore.position.set(0, 0, 0.46);

  // 4 angled rotor arms + spinning translucent rotor discs
  const armGeo = cachedGeo('sd_arm', () => new THREE.BoxGeometry(0.12, 0.1, 0.95));
  const rotorGeo = cachedGeo('sd_rotor', () => new THREE.BoxGeometry(0.72, 0.03, 0.1));
  const rotorMat = chromeMat();
  const corners: [number, number][] = [
    [-0.78, -0.58],
    [0.78, -0.58],
    [-0.78, 0.58],
    [0.78, 0.58],
  ];
  for (const [cx, cz] of corners) {
    const arm = makeMesh(armGeo, darkMetalMat(), true);
    arm.position.set(cx * 0.55, 0.12, cz * 0.55);
    arm.rotation.y = Math.atan2(cx, cz);
    const r = makeMesh(rotorGeo, rotorMat, true);
    r.position.set(cx, 0.26, cz);
    group.add(arm, r);
    rotors.push(r);
  }

  group.add(core, eyeRing, eyeCore);
  return { group, rotors };
}

// ============================================================================
// 15. AIR HOCKEY MALLET & GLOWING PUCK (Hyper-Air Hockey 3D)
// ============================================================================
export function buildAirHockeyMalletModel(primaryMat: THREE.Material, isAi = false): SkinnedModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  const base = makeMesh(
    cachedGeo('ah_base', () => new THREE.CylinderGeometry(0.78, 0.84, 0.24, 24)),
    primaryMat,
    isAi
  );
  base.position.y = 0.12;
  skinTargets.push(base);

  const rim = makeMesh(
    cachedGeo('ah_rim', () => new THREE.TorusGeometry(0.8, 0.06, 8, 24)),
    isAi ? glowRedMat() : glowCyanMat(),
    true
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.14;

  const handle = makeMesh(
    cachedGeo('ah_handle', () => new THREE.CylinderGeometry(0.28, 0.34, 0.44, 16)),
    chromeMat(),
    true
  );
  handle.position.y = 0.42;

  const cap = makeMesh(
    cachedGeo('ah_cap', () => new THREE.SphereGeometry(0.28, 12, 8)),
    primaryMat,
    isAi
  );
  cap.scale.set(1, 0.55, 1);
  cap.position.y = 0.64;
  skinTargets.push(cap);

  group.add(base, rim, handle, cap);
  return { group, skinTargets };
}

export function buildAirHockeyPuckModel(): THREE.Group {
  const group = new THREE.Group();
  const disc = makeMesh(
    cachedGeo('ah_puck', () => new THREE.CylinderGeometry(0.46, 0.46, 0.18, 20)),
    darkMetalMat(),
    true
  );
  disc.position.y = 0.09;
  const ring = makeMesh(
    cachedGeo('ah_pring', () => new THREE.TorusGeometry(0.44, 0.055, 8, 20)),
    glowAmberMat(),
    true
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  group.add(disc, ring);
  return group;
}

// ============================================================================
// 16. HEAVYWEIGHT TITAN BOXING MECH (Titan Mech Boxing 3D)
// ============================================================================
export interface BoxingMechModel extends SkinnedModel {
  upperBody: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shieldFx: THREE.Mesh;
}

export function buildBoxingMechModel(primaryMat: THREE.Material, isEnemy = false): BoxingMechModel {
  const group = new THREE.Group();
  const skinTargets: THREE.Mesh[] = [];

  // Braced heavy legs
  const legGeo = cachedGeo('bm_leg', () => new THREE.BoxGeometry(0.54, 1.35, 0.62));
  const footGeo = cachedGeo('bm_foot', () => new THREE.BoxGeometry(0.68, 0.28, 0.92));
  for (const side of [-1, 1]) {
    const leg = makeMesh(legGeo, gunmetalMat(), true);
    leg.position.set(side * 0.62, 0.72, 0);
    const foot = makeMesh(footGeo, darkMetalMat(), true);
    foot.position.set(side * 0.62, 0.14, 0.12);
    group.add(leg, foot);
  }

  const waist = makeMesh(
    cachedGeo('bm_waist', () => new THREE.CylinderGeometry(0.76, 0.88, 0.45, 12)),
    darkMetalMat(),
    true
  );
  waist.position.y = 1.48;

  const upperBody = new THREE.Group();
  upperBody.position.y = 2.05;

  // Armored chest chassis + glowing reactor core
  const chest = makeMesh(
    cachedGeo('bm_chest', () => new THREE.BoxGeometry(1.92, 1.24, 1.26)),
    primaryMat,
    isEnemy
  );
  skinTargets.push(chest);

  const reactor = makeMesh(
    cachedGeo('bm_react', () => new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14)),
    isEnemy ? glowRedMat() : glowCyanMat(),
    true
  );
  reactor.rotation.x = Math.PI / 2;
  reactor.position.set(0, 0.12, 0.64);

  // Armored head + glowing boxing visor
  const head = makeMesh(
    cachedGeo('bm_head', () => new THREE.BoxGeometry(0.76, 0.62, 0.74)),
    primaryMat,
    isEnemy
  );
  head.position.set(0, 0.96, 0.04);
  skinTargets.push(head);

  const visor = makeMesh(
    cachedGeo('bm_visor', () => new THREE.BoxGeometry(0.64, 0.2, 0.14)),
    isEnemy ? glowAmberMat() : glowCyanMat(),
    true
  );
  visor.position.set(0, 0.98, 0.4);

  // Articulated boxing arms with oversized hydraulic gauntlets
  const makeBoxingArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.28, 0.36, 0.15);

    const pauldron = makeMesh(
      cachedGeo('bm_pauld', () => new THREE.SphereGeometry(0.46, 12, 10)),
      primaryMat,
      isEnemy
    );
    skinTargets.push(pauldron);

    const forearm = makeMesh(
      cachedGeo('bm_fore', () => new THREE.BoxGeometry(0.44, 0.46, 1.05)),
      gunmetalMat(),
      true
    );
    forearm.position.set(0, -0.24, 0.56);

    const glove = makeMesh(
      cachedGeo('bm_glove', () => new THREE.SphereGeometry(0.46, 14, 12)),
      isEnemy
        ? cachedStdMat('bm_glove_e', { color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.25 })
        : cachedStdMat('bm_glove_p', { color: 0x06b6d4, emissive: 0x0369a1, emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.22 }),
      true
    );
    glove.scale.set(1.05, 0.95, 1.22);
    glove.position.set(0, -0.18, 1.24);

    arm.add(pauldron, forearm, glove);
    return arm;
  };

  const leftArm = makeBoxingArm(-1);
  const rightArm = makeBoxingArm(1);

  const shieldFx = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 16, 12),
    new THREE.MeshBasicMaterial({
      color: isEnemy ? 0xf43f5e : 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    })
  );
  shieldFx.visible = false;
  shieldFx.position.set(0, 0.2, 0.45);

  upperBody.add(chest, reactor, head, visor, leftArm, rightArm, shieldFx);
  group.add(waist, upperBody);
  return { group, skinTargets, upperBody, leftArm, rightArm, shieldFx };
}

