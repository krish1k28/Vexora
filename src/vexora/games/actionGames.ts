import * as THREE from 'three';
import {
  createPlayerPbrMaterial,
  createUltraThreeStage,
  difficultyScalar,
  getPbrTexture,
  setMobileGamepad,
} from '../engine3d';
import {
  applySkinToTargets,
  buildAeroplaneModel,
  buildBattleTankModel,
  buildDefenseTurretModel,
  buildSpikedMineModel,
  buildStarfighterModel,
  buildTargetRingModel,
  buildUfoSaucerModel,
  cachedBasicMat,
  cachedStdMat,
} from '../models3d';
import { vexoraSfx } from '../sfx';
import { mountTouchThumbstickOverlay } from '../touchControls';
import {
  ActiveMiniGame,
  DifficultyLevel,
  MiniGameCallbacks,
  PlayerSkinId,
  QualityPreset,
} from '../types';

// ============================================================================
// #9 CYBER SLASH 3D — 3D Plasma Dojo Slicing + AI Sensei Combo Challenger
// ============================================================================
export function createCyberSlash(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');

  const stage = createUltraThreeStage(container, {
    theme: 'neon',
    fov: 54,
    quality: callbacks.quality,
    fogDensity: 0.015,
    shadowArea: 16,
  });
  const { renderer, scene, camera, particles } = stage;

  // Dojo neon backdrop grid
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 22),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('metal_grid', 8, 6), roughness: 0.4, metalness: 0.65 })
  );
  wall.position.set(0, 0, -6);
  wall.receiveShadow = true;
  scene.add(wall);

  const baseCamPos = new THREE.Vector3(0, 0, 12);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0);

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const slicePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const scratchWorldPt = new THREE.Vector3();

  // Shared orb, ring, and hemisphere geometries & materials (zero per-spawn allocation)
  const orbCoreGeo = new THREE.SphereGeometry(0.64, 14, 12);
  const orbRingGeo = new THREE.TorusGeometry(0.76, 0.09, 8, 18);
  const halfGeo = new THREE.SphereGeometry(0.58, 10, 8, 0, Math.PI);
  const orbColors = [0x22c55e, 0xfacc15, 0xa855f7];
  const orbMats = orbColors.map((c) =>
    cachedStdMat(`cs_orb_${c}`, { color: c, emissive: c, emissiveIntensity: 0.48, metalness: 0.78, roughness: 0.16 })
  );
  const chronoMat = cachedStdMat('cs_chrono', {
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.65,
    metalness: 0.85,
    roughness: 0.12,
  });
  const ringAccentMat = cachedBasicMat('cs_ring', { color: 0xe2e8f0 });

  interface Orb {
    group: THREE.Group;
    mat: THREE.Material;
    vx: number;
    vy: number;
    kind: 'orb' | 'chrono' | 'bomb';
    sliced: boolean;
  }
  interface HalfPiece {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    life: number;
  }

  let orbs: Orb[] = [];
  let halves: HalfPiece[] = [];
  let score = 0;
  let lives = 3;
  let combo = 0;
  let slowTimer = 0;
  let spawnCd = 0.5;
  let aiSenseiTarget = 350;
  let slicing = false;
  let gameOver = false;
  let rafId = 0;
  const timer = new THREE.Timer();

  const bladeDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  bladeDot.visible = false;
  scene.add(bladeDot);

  const clearOrbs = () => {
    for (const o of orbs) scene.remove(o.group);
    for (const h of halves) scene.remove(h.mesh);
    orbs = [];
    halves = [];
  };

  const reset = () => {
    clearOrbs();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    score = 0;
    lives = hasShieldUpg ? 4 : 3;
    combo = 0;
    slowTimer = 0;
    spawnCd = 0.45;
    aiSenseiTarget = Math.round(120 + difficultyScalar(diff).aiSkill * 240);
    gameOver = false;
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.(`Swipe/Click 3D Cyber Cores! Beat AI Sensei Target: ${aiSenseiTarget}`);
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const spawnOrb = () => {
    const roll = Math.random();
    const bombChance = diff === 'rookie' ? 0.13 : diff === 'pro' ? 0.17 : 0.21;
    const kind: Orb['kind'] = roll < bombChance ? 'bomb' : roll < bombChance + 0.12 ? 'chrono' : 'orb';
    let group: THREE.Group;
    let mat: THREE.Material;
    if (kind === 'bomb') {
      group = buildSpikedMineModel(0xf43f5e);
      mat = chronoMat;
    } else {
      group = new THREE.Group();
      mat = kind === 'chrono' ? chronoMat : orbMats[Math.floor(Math.random() * orbMats.length)];
      const core = new THREE.Mesh(orbCoreGeo, mat);
      core.userData.sharedGeo = true;
      core.userData.sharedMat = true;
      const ring = new THREE.Mesh(orbRingGeo, ringAccentMat);
      ring.userData.sharedGeo = true;
      ring.userData.sharedMat = true;
      group.add(core, ring);
    }
    const x = (Math.random() - 0.5) * 11;
    group.position.set(x, -6.2, (Math.random() - 0.5) * 1.4);
    group.userData.orbRef = true;
    scene.add(group);
    orbs.push({
      group,
      mat,
      vx: -x * 0.25 + (Math.random() - 0.5) * 2.5,
      vy: 11.2 + Math.random() * 3.4,
      kind,
      sliced: false,
    });
  };

  const trySliceAt = (clientX: number, clientY: number) => {
    if (paused || gameOver) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(pointerNdc, camera);

    raycaster.ray.intersectPlane(slicePlane, scratchWorldPt);
    bladeDot.position.copy(scratchWorldPt);
    bladeDot.visible = true;

    const activeGroups = orbs.filter((o) => !o.sliced).map((o) => o.group);
    if (activeGroups.length === 0) return;
    const hits = raycaster.intersectObjects(activeGroups, true);
    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      while (cur && !cur.userData?.orbRef) cur = cur.parent;
      const orb = cur ? orbs.find((o) => o.group === cur) : undefined;
      if (!orb || orb.sliced) continue;
      orb.sliced = true;
      orb.group.visible = false;
      if (orb.kind === 'bomb') {
        lives -= 1;
        combo = 0;
        vexoraSfx.explosion();
        stage.triggerShake(0.45);
        particles.burst(orb.group.position, 0xf43f5e, 22, 11, 10);
        if (lives <= 0) {
          gameOver = true;
          const summary = callbacks.onGameOver(score, score >= aiSenseiTarget, `AI Sensei Target: ${aiSenseiTarget}`);
          stage.showGameOver('EMP Mine Detonated!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          return;
        }
      } else {
        combo += 1;
        const pts = (orb.kind === 'chrono' ? 35 : 20) + Math.min(40, combo * 5);
        score += pts;
        callbacks.onScore(score);
        if (orb.kind === 'chrono') slowTimer = 3.5;
        vexoraSfx.coin();
        particles.burst(orb.group.position, 0x38bdf8, 14, 8, 10);
        for (const side of [-1, 1]) {
          const hm = new THREE.Mesh(halfGeo, orb.mat);
          hm.userData.sharedGeo = true;
          hm.userData.sharedMat = true;
          hm.position.copy(orb.group.position);
          hm.rotation.y = side > 0 ? 0 : Math.PI;
          scene.add(hm);
          halves.push({ mesh: hm, vx: side * 3.5, vy: 2.5, life: 0.65 });
        }
      }
    }
  };

  const onPDown = (e: PointerEvent) => { slicing = true; trySliceAt(e.clientX, e.clientY); };
  const onPMove = (e: PointerEvent) => { if (slicing) trySliceAt(e.clientX, e.clientY); };
  const onPUp = () => { slicing = false; bladeDot.visible = false; };
  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('pointermove', onPMove);
  window.addEventListener('pointerup', onPUp);
  window.addEventListener('keydown', onKeyDown);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    slowTimer = Math.max(0, slowTimer - dt);
    const simDt = dt * (slowTimer > 0 ? 0.5 : 1.0);

    spawnCd -= simDt;
    if (spawnCd <= 0) {
      const burstCount = Math.random() < 0.45 ? 2 : 1;
      for (let k = 0; k < burstCount; k++) spawnOrb();
      spawnCd = Math.max(0.38, 1.05 / ds.spawnRate);
    }

    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.vy -= 12.5 * simDt;
      o.group.position.x += o.vx * simDt;
      o.group.position.y += o.vy * simDt;
      o.group.rotation.x += simDt * 2.5;
      o.group.rotation.y += simDt * 3;
      if (o.group.position.y < -7.5) {
        if (!o.sliced && o.kind === 'orb') {
          combo = 0;
        }
        scene.remove(o.group);
        orbs.splice(i, 1);
      }
    }
    for (let i = halves.length - 1; i >= 0; i--) {
      const h = halves[i];
      h.life -= dt;
      h.vy -= 14 * dt;
      h.mesh.position.x += h.vx * dt;
      h.mesh.position.y += h.vy * dt;
      h.mesh.rotation.z += dt * 7;
      if (h.life <= 0) {
        scene.remove(h.mesh);
        halves.splice(i, 1);
      }
    }

    stage.hudTopEl.innerHTML = `
      <span>❤️ ${lives}</span>
      <span>⚔️ Combo ${combo}x</span>
      <span>🤖 Sensei Goal: ${aiSenseiTarget}</span>
    `;
    stage.applyShake(baseCamPos, dt);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta()));
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    destroy: () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('pointermove', onPMove);
      window.removeEventListener('pointerup', onPUp);
      window.removeEventListener('keydown', onKeyDown);
      clearOrbs();
      orbCoreGeo.dispose();
      orbRingGeo.dispose();
      halfGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #10 METEOR DODGE 3D — 3D Magma Asteroids + AI Hunter Drones
// ============================================================================
export function createMeteorDodge(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');

  const stage = createUltraThreeStage(container, {
    theme: 'space',
    fov: 56,
    quality: callbacks.quality,
    fogDensity: 0.011,
    shadowArea: 18,
  });
  const { renderer, scene, camera, particles } = stage;

  let podMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
  const podModel = buildStarfighterModel(podMat, { scale: 0.68 });
  const pod = podModel.group;
  scene.add(pod);

  // Shared hazard geometries & materials (zero per-spawn allocation)
  const shieldGeo = new THREE.OctahedronGeometry(0.55, 0);
  const meteorGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const shieldMat = cachedStdMat('md_shield', {
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.55,
    metalness: 0.8,
    roughness: 0.18,
  });
  const meteorMat = cachedStdMat('md_meteor', {
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.45,
    metalness: 0.65,
    roughness: 0.35,
  });
  const hunterMat = cachedStdMat('md_hunter', {
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 0.5,
    metalness: 0.82,
    roughness: 0.2,
  });

  const baseCamPos = new THREE.Vector3(0, 12, 10.5);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, -2);

  interface Hazard { obj: THREE.Object3D; vx: number; vz: number; kind: 'meteor' | 'hunter' | 'shield'; grazed?: boolean }
  let hazards: Hazard[] = [];
  let px = 0;
  let pz = 4;
  let shields = 1;
  let nearMisses = 0;
  let score = 0;
  let spawnCd = 0.4;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();

  const clearHazards = () => {
    for (const h of hazards) scene.remove(h.obj);
    hazards = [];
  };

  const reset = () => {
    clearHazards();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    px = 0;
    pz = 4;
    shields = hasShieldUpg ? 2 : 1;
    nearMisses = 0;
    score = 0;
    spawnCd = 0.35;
    gameOver = false;
    pod.position.set(px, 0.5, pz);
    setMobileGamepad({ dpad: 'wasd' });
    callbacks.onScore(0);
    callbacks.onStatus?.('Skim past 3D meteors for Near-Miss bonuses & evade AI Hunter Drones!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'wasd' });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); else keys.add(e.code); };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let pointerDragging = false;
  const moveToPointer = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    px = THREE.MathUtils.clamp((((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1) * 7.5, -7.5, 7.5);
    pz = THREE.MathUtils.clamp((((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1) * 5.2, -3.5, 5.5);
  };
  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver) return;
    pointerDragging = true;
    moveToPointer(e);
  };
  const onPMove = (e: PointerEvent) => {
    if (paused || gameOver) return;
    if (e.pointerType === 'touch' && !pointerDragging) return;
    moveToPointer(e);
  };
  const onPUp = () => { pointerDragging = false; };
  renderer.domElement.addEventListener('pointermove', onPMove);
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('pointerup', onPUp);
  window.addEventListener('pointercancel', onPUp);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    const mx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    const mz = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    px = THREE.MathUtils.clamp(px + mx * 10.5 * dt, -7.5, 7.5);
    pz = THREE.MathUtils.clamp(pz + mz * 9.5 * dt, -3.5, 5.5);
    pod.position.set(px, 0.5, pz);
    pod.rotation.z = -mx * 0.42;

    score += dt * 18;
    callbacks.onScore(Math.floor(score));

    spawnCd -= dt;
    if (spawnCd <= 0) {
      const roll = Math.random();
      const kind: Hazard['kind'] = roll < 0.1 ? 'shield' : roll < 0.34 ? 'hunter' : 'meteor';
      let obj: THREE.Object3D;
      if (kind === 'hunter') {
        const hm = buildStarfighterModel(hunterMat, { enemy: true, scale: 0.52 });
        hm.group.rotation.y = Math.PI;
        obj = hm.group;
      } else {
        const m = new THREE.Mesh(kind === 'shield' ? shieldGeo : meteorGeo, kind === 'shield' ? shieldMat : meteorMat);
        m.userData.sharedGeo = true;
        m.userData.sharedMat = true;
        if (kind === 'meteor') m.scale.setScalar(0.85 + Math.random() * 0.5);
        obj = m;
      }
      obj.position.set((Math.random() - 0.5) * 15, 0.5, -18);
      scene.add(obj);
      hazards.push({ obj, vx: (Math.random() - 0.5) * 2.0, vz: (10 + Math.random() * 5.2) * ds.speed, kind });
      spawnCd = Math.max(0.34, 0.78 / ds.spawnRate);
    }

    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      if (h.kind === 'hunter') {
        if (h.obj.position.z < pz - 2.2) {
          h.vx = THREE.MathUtils.clamp(h.vx + Math.sign(px - h.obj.position.x) * 2.8 * ds.aiSkill * dt, -5.2, 5.2);
        }
        h.obj.rotation.z = THREE.MathUtils.clamp(-h.vx * 0.08, -0.5, 0.5);
      } else {
        h.obj.rotation.x += dt * 2;
        h.obj.rotation.y += dt * 2.5;
      }
      h.obj.position.x += h.vx * dt;
      h.obj.position.z += h.vz * dt;

      const d = Math.hypot(px - h.obj.position.x, pz - h.obj.position.z);
      if (d < 1.15) {
        if (h.kind === 'shield') {
          shields = Math.min(4, shields + 1);
          vexoraSfx.coin();
          particles.burst(h.obj.position, 0x38bdf8, 12, 7, 4);
        } else if (shields > 1) {
          shields -= 1;
          vexoraSfx.hit();
          stage.triggerShake(0.3);
          particles.burst(pod.position, 0x38bdf8, 14, 8, 4);
        } else {
          gameOver = true;
          vexoraSfx.explosion();
          stage.triggerShake(0.5);
          particles.burst(pod.position, 0xf97316, 24, 11, 4);
          const summary = callbacks.onGameOver(Math.floor(score), nearMisses >= 4, `Near Misses: ${nearMisses} (${ds.label} AI Hunters)`);
          stage.showGameOver('Shuttle Impact!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          break;
        }
        scene.remove(h.obj);
        hazards.splice(i, 1);
        continue;
      } else if (!h.grazed && h.kind !== 'shield' && d < 2.25) {
        h.grazed = true;
        nearMisses += 1;
        score += 25;
        vexoraSfx.coin();
        particles.burst(pod.position, 0xfacc15, 8, 6, 2);
      }

      if (h.obj.position.z > 10) {
        scene.remove(h.obj);
        hazards.splice(i, 1);
      }
    }

    stage.hudTopEl.innerHTML = `<span>🛡️ ${shields}</span><span>✨ Near Misses: ${nearMisses}</span><span>🤖 ${ds.label}</span>`;
    stage.applyShake(baseCamPos, dt);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta()));
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => Math.floor(score),
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
      applySkinToTargets(podModel.skinTargets, nextMat);
      podMat.dispose();
      podMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPMove);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('pointerup', onPUp);
      window.removeEventListener('pointercancel', onPUp);
      clearHazards();
      shieldGeo.dispose();
      meteorGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #11 LASER REFLEX 3D — 3D Holographic Range + AI Marksman Ghost
// ============================================================================
export function createLaserReflex(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'arena',
    fov: 54,
    quality: callbacks.quality,
    fogDensity: 0.014,
    shadowArea: 18,
  });
  const { renderer, scene, camera, particles } = stage;

  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 18),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('metal_grid', 8, 5), roughness: 0.35, metalness: 0.7 })
  );
  backWall.position.z = -5;
  backWall.receiveShadow = true;
  scene.add(backWall);

  // Foreground 3D Laser Defense Cannon that aims at zapped targets
  const cannonMat = cachedStdMat('lr_cannon', {
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.4,
    metalness: 0.85,
    roughness: 0.2,
  });
  const cannonModel = buildDefenseTurretModel(cannonMat);
  cannonModel.group.position.set(0, -4.3, 6.2);
  cannonModel.group.scale.setScalar(0.85);
  scene.add(cannonModel.group);

  const baseCamPos = new THREE.Vector3(0, 0, 11.5);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const beamOrigin = new THREE.Vector3(0, -3.7, 5.8);

  interface Target { group: THREE.Group; kind: 'normal' | 'gold' | 'decoy'; life: number; maxLife: number }
  let targets: Target[] = [];
  let score = 0;
  let streak = 0;
  let timeLeft = 35;
  let aiScore = 0;
  let spawnCd = 0.25;
  let gameOver = false;
  let rafId = 0;
  const timer = new THREE.Timer();

  const beamGeo = new THREE.BufferGeometry().setFromPoints([beamOrigin, new THREE.Vector3(0, 0, 0)]);
  const beamLine = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
  beamLine.visible = false;
  scene.add(beamLine);
  let beamTimer = 0;

  const clearTargets = () => {
    for (const t of targets) scene.remove(t.group);
    targets = [];
  };

  const reset = () => {
    clearTargets();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    score = 0;
    streak = 0;
    timeLeft = 35;
    aiScore = 0;
    spawnCd = 0.2;
    gameOver = false;
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('Zap 3D Holographic Targets & Outscore the AI Marksman!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const spawnTarget = () => {
    const roll = Math.random();
    const kind: Target['kind'] = roll < 0.16 ? 'decoy' : roll < 0.32 ? 'gold' : 'normal';
    const group = buildTargetRingModel(kind);
    group.position.set((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 6.5, (Math.random() - 0.5) * 2.5);
    group.userData.targetRef = true;
    scene.add(group);
    const maxLife = (kind === 'gold' ? 1.85 : 2.65) / Math.max(0.85, difficultyScalar(diff).speed);
    targets.push({ group, kind, life: maxLife, maxLife });
  };

  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(targets.map((t) => t.group), true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur && !cur.userData?.targetRef) cur = cur.parent;
      const idx = cur ? targets.findIndex((t) => t.group === cur) : -1;
      if (idx >= 0) {
        const t = targets[idx];
        cannonModel.group.lookAt(t.group.position);
        beamGeo.setFromPoints([beamOrigin, t.group.position]);
        beamLine.visible = true;
        beamTimer = 0.08;
        if (t.kind === 'decoy') {
          streak = 0;
          score = Math.max(0, score - 25);
          vexoraSfx.hit();
          stage.triggerShake(0.25);
          particles.burst(t.group.position, 0xa855f7, 12, 8, 6);
        } else {
          streak += 1;
          const pts = (t.kind === 'gold' ? 60 : 25) + Math.min(40, streak * 4);
          score += pts;
          if (t.kind === 'gold') timeLeft = Math.min(45, timeLeft + 1.5);
          vexoraSfx.laser();
          particles.burst(t.group.position, t.kind === 'gold' ? 0xfacc15 : 0x38bdf8, 14, 8, 6);
        }
        callbacks.onScore(score);
        scene.remove(t.group);
        targets.splice(idx, 1);
      }
    }
  };
  const onKeyDown = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('keydown', onKeyDown);

  const step = (dt: number) => {
    particles.update(dt);
    if (beamTimer > 0) {
      beamTimer -= dt;
      if (beamTimer <= 0) beamLine.visible = false;
    }
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    timeLeft -= dt;
    aiScore += dt * (7.5 + ds.aiSkill * 12.5);

    spawnCd -= dt;
    if (spawnCd <= 0 && targets.length < 6) {
      spawnTarget();
      spawnCd = 0.52 / ds.spawnRate;
    }

    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      t.life -= dt;
      const ratio = Math.max(0.15, t.life / t.maxLife);
      t.group.scale.setScalar(ratio);
      t.group.rotation.z += dt * 2.5;
      if (t.life <= 0) {
        scene.remove(t.group);
        targets.splice(i, 1);
      }
    }

    stage.hudTopEl.innerHTML = `<span>⏱️ ${Math.max(0, timeLeft).toFixed(1)}s</span><span>🔥 ${streak}x</span><span>🤖 AI Marksman: ${Math.floor(aiScore)}</span>`;
    stage.applyShake(baseCamPos, dt);

    if (timeLeft <= 0) {
      gameOver = true;
      const won = score >= Math.floor(aiScore);
      if (won) vexoraSfx.win(); else vexoraSfx.lose();
      const summary = callbacks.onGameOver(score, won, won ? `Beat AI Marksman (${Math.floor(aiScore)})!` : `AI Marksman scored ${Math.floor(aiScore)}`);
      stage.showGameOver('Range Session Complete!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta()));
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    destroy: () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('keydown', onKeyDown);
      clearTargets();
      beamGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #12 TANK ARENA 3D — 3D Armored Tanks + Ricochet Shells + Flanking AI
// ============================================================================
export function createTankArena(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'arena',
    fov: 50,
    quality: callbacks.quality,
    fogDensity: 0.01,
    shadowArea: 22,
  });
  const { renderer, scene, camera, particles } = stage;

  const W = 20;
  const H = 15;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('asphalt', 6, 5), roughness: 0.55, metalness: 0.35 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Arena perimeter border trim so wall boundaries are unmistakable
  const borderMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const borderConfigs: [number, number, number, number][] = [
    [0, -H / 2 - 0.25, W + 1, 0.5],
    [0, H / 2 + 0.25, W + 1, 0.5],
    [-W / 2 - 0.25, 0, 0.5, H + 1],
    [W / 2 + 0.25, 0, 0.5, H + 1],
  ];
  for (const [bx, bz, bw, bd] of borderConfigs) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.0, bd), borderMat);
    b.position.set(bx, 0.5, bz);
    b.userData.sharedMat = true;
    scene.add(b);
  }

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.45 });
  const coverBoxes = [
    { x: -4.5, z: -2.2, w: 2.2, d: 1.2 },
    { x: 4.5, z: 2.2, w: 2.2, d: 1.2 },
    { x: 0, z: 0, w: 1.6, d: 3.4 },
  ];
  for (const c of coverBoxes) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(c.w, 1.3, c.d), wallMat);
    m.position.set(c.x, 0.65, c.z);
    m.userData.sharedMat = true;
    scene.add(m);
  }

  let playerMat = createPlayerPbrMaterial(skin, 0x84cc16, 0x3f6212);
  const playerTank = buildBattleTankModel(playerMat, false);
  scene.add(playerTank.group);

  // Shared enemy tank, HP bar & shell resources (zero per-shot allocation!)
  const enemyTankMat = cachedStdMat('tk_enemy', {
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 0.35,
    metalness: 0.78,
    roughness: 0.22,
  });
  const shellGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const playerShellMat = cachedBasicMat('tk_pshell', { color: 0xfacc15 });
  const enemyShellMat = cachedBasicMat('tk_eshell', { color: 0xf43f5e });
  const hpBgGeo = new THREE.PlaneGeometry(1.3, 0.18);
  const hpFgGeo = new THREE.PlaneGeometry(1.24, 0.13);
  const hpBgMat = cachedBasicMat('tk_hpbg', { color: 0x0f172a, side: THREE.DoubleSide });
  const hpFgMat = cachedBasicMat('tk_hpfg', { color: 0xf43f5e, side: THREE.DoubleSide });

  const baseCamPos = new THREE.Vector3(0, 16.5, 13.5);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0.5);

  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const scratchNdc = new THREE.Vector2();
  const scratchHit = new THREE.Vector3();
  const scratchPos = new THREE.Vector3();

  interface AiTank {
    group: THREE.Group;
    turret: THREE.Group;
    hpBar: THREE.Mesh;
    x: number;
    z: number;
    hp: number;
    maxHp: number;
    fireCd: number;
    flankSign: number;
    stuckTimer: number;
    unstuckTimer: number;
    unstuckAng: number;
    lastCheckX: number;
    lastCheckZ: number;
    moveAng: number;
  }
  interface Shell {
    mesh: THREE.Mesh;
    vx: number;
    vz: number;
    enemy: boolean;
    bounces: number;
    life: number;
  }

  let aiTanks: AiTank[] = [];
  let shells: Shell[] = [];
  let px = -7;
  let pz = 0;
  let aimAngle = 0;
  let hp = 4;
  let maxHp = 4;
  let wave = 1;
  let waveTransition = 0;
  let score = 0;
  let fireCd = 0;
  let invulnTimer = 0;
  let gameOver = false;
  let pointerHeld = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();

  const hitsCover = (x: number, z: number, pad = 0.6) =>
    coverBoxes.some((c) => Math.abs(x - c.x) < c.w / 2 + pad && Math.abs(z - c.z) < c.d / 2 + pad);

  const isInsideArena = (x: number, z: number, pad = 0.95) =>
    Math.abs(x) <= W / 2 - pad && Math.abs(z) <= H / 2 - pad;

  const isWalkable = (x: number, z: number, pad = 0.78) =>
    isInsideArena(x, z, pad + 0.15) && !hitsCover(x, z, pad);

  const hasLineOfSight = (x1: number, z1: number, x2: number, z2: number): boolean => {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.ceil(dist / 0.45));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (hitsCover(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 0.25)) return false;
    }
    return true;
  };

  const distPointToSeg = (
    px0: number,
    pz0: number,
    ax: number,
    az: number,
    bx: number,
    bz: number
  ): number => {
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    if (l2 <= 1e-6) return Math.hypot(px0 - ax, pz0 - az);
    const t = Math.max(0, Math.min(1, ((px0 - ax) * dx + (pz0 - az) * dz) / l2));
    return Math.hypot(px0 - (ax + dx * t), pz0 - (az + dz * t));
  };

  const clearWave = () => {
    for (const a of aiTanks) scene.remove(a.group);
    for (const s of shells) scene.remove(s.mesh);
    aiTanks = [];
    shells = [];
  };

  const spawnWave = () => {
    clearWave();
    const count = Math.min(7, 2 + wave);
    const botHp = diff === 'legend' ? 3 + Math.floor(wave / 2) : diff === 'apex' ? 2 + Math.floor(wave / 2) : 2 + Math.floor((wave - 1) / 3);
    const spawnSpots: [number, number][] = [
      [7.2, -4.5],
      [7.2, 0.0],
      [7.2, 4.5],
      [2.5, -5.2],
      [2.5, 5.2],
      [-2.5, -5.2],
      [-2.5, 5.2],
    ];
    for (let i = 0; i < count; i++) {
      const t = buildBattleTankModel(enemyTankMat, true);
      let [ax, az] = spawnSpots[i % spawnSpots.length];
      if (Math.hypot(ax - px, az - pz) < 4.5) {
        ax = px > 0 ? -7.2 : 7.2;
        az = (i % 2 === 0 ? 1 : -1) * 4.2;
      }
      // Floating HP bar above enemy tank
      const barHolder = new THREE.Group();
      barHolder.position.set(0, 1.9, 0);
      barHolder.rotation.x = -0.65;
      const bg = new THREE.Mesh(hpBgGeo, hpBgMat);
      bg.userData.sharedGeo = true;
      bg.userData.sharedMat = true;
      const fg = new THREE.Mesh(hpFgGeo, hpFgMat);
      fg.position.z = 0.02;
      fg.userData.sharedGeo = true;
      fg.userData.sharedMat = true;
      barHolder.add(bg, fg);
      t.group.add(barHolder);

      t.group.position.set(ax, 0, az);
      scene.add(t.group);
      aiTanks.push({
        group: t.group,
        turret: t.turret,
        hpBar: fg,
        x: ax,
        z: az,
        hp: botHp,
        maxHp: botHp,
        fireCd: 1.0 + Math.random() * 0.9,
        flankSign: i % 2 === 0 ? 1 : -1,
        stuckTimer: 0,
        unstuckTimer: 0,
        unstuckAng: Math.atan2(px - ax, pz - az),
        lastCheckX: ax,
        lastCheckZ: az,
        moveAng: Math.atan2(px - ax, pz - az),
      });
    }
    stage.showFloatingPopup(`🛡️ WAVE ${wave} · ${count} AI TANKS`, '#84cc16');
    callbacks.onStatus?.(`Wave ${wave} • Destroy all ${count} AI Tanks to advance!`);
  };

  const fireShell = (x: number, z: number, angle: number, enemy: boolean) => {
    const m = new THREE.Mesh(shellGeo, enemy ? enemyShellMat : playerShellMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    let sx = x + Math.sin(angle) * 0.9;
    let sz = z + Math.cos(angle) * 0.9;
    if (!isInsideArena(sx, sz, 0.35) || hitsCover(sx, sz, 0.22)) {
      sx = x;
      sz = z;
    }
    m.position.set(sx, 0.7, sz);
    scene.add(m);
    const ds = difficultyScalar(diff);
    const spd = enemy ? (diff === 'legend' ? 14.5 : 10.5 * ds.speed) : 18.5;
    shells.push({
      mesh: m,
      vx: Math.sin(angle) * spd,
      vz: Math.cos(angle) * spd,
      enemy,
      bounces: 1,
      life: 4.0,
    });
  };

  let pointerMoved = false;
  const playerFire = () => {
    if (paused || gameOver || fireCd > 0) return;
    fireCd = hasOverclock ? 0.22 : 0.32;
    if (aiTanks.length > 0 && !pointerMoved) {
      let best = aiTanks[0];
      let bestScore = Infinity;
      for (const a of aiTanks) {
        const d = Math.hypot(a.x - px, a.z - pz);
        const losBonus = hasLineOfSight(px, pz, a.x, a.z) ? 0 : 12;
        if (d + losBonus < bestScore) {
          bestScore = d + losBonus;
          best = a;
        }
      }
      aimAngle = Math.atan2(best.x - px, best.z - pz);
    }
    vexoraSfx.laser();
    fireShell(px, pz, aimAngle, false);
  };

  const touchCtrl = mountTouchThumbstickOverlay(container, {
    hints: { up: '▲', down: '▼', left: '◀', right: '▶' },
    buttons: [{ id: 'fire', label: '🔥 FIRE', tone: 'rose', onDown: () => playerFire() }],
  });

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    px = -7;
    pz = 0;
    maxHp = hasShieldUpg ? 5 : 4;
    hp = maxHp;
    wave = 1;
    waveTransition = 0;
    score = 0;
    fireCd = 0;
    invulnTimer = 0;
    gameOver = false;
    pointerHeld = false;
    playerTank.group.position.set(px, 0, pz);
    spawnWave();
    setMobileGamepad(null);
    touchCtrl.setVisible(true);
    callbacks.onScore(0);
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    touchCtrl.setVisible(!paused);
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onPMove = (e: PointerEvent) => {
    if (paused || gameOver) return;
    if (e.pointerType === 'mouse') pointerMoved = true;
    const rect = renderer.domElement.getBoundingClientRect();
    scratchNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -(((e.clientY - rect.top) / rect.height) * 2 - 1)
    );
    raycaster.setFromCamera(scratchNdc, camera);
    if (raycaster.ray.intersectPlane(groundPlane, scratchHit)) {
      aimAngle = Math.atan2(scratchHit.x - px, scratchHit.z - pz);
    }
  };
  const onPDown = (e: PointerEvent) => {
    onPMove(e);
    pointerHeld = true;
    playerFire();
  };
  const onPUp = () => {
    pointerHeld = false;
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      togglePause();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      playerFire();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  renderer.domElement.addEventListener('pointermove', onPMove);
  renderer.domElement.addEventListener('pointerdown', onPDown);
  window.addEventListener('pointerup', onPUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    fireCd = Math.max(0, fireCd - dt);
    invulnTimer = Math.max(0, invulnTimer - dt);

    // Player movement (Keyboard + Virtual Thumbstick) with smooth axis sliding
    let mx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    let mz = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    if (touchCtrl.state.active && touchCtrl.state.mag > 0.12) {
      mx += touchCtrl.state.x;
      mz += touchCtrl.state.y;
      pointerMoved = false;
    }
    const len = Math.hypot(mx, mz);
    if (len > 0.05) {
      const s = Math.min(1, len);
      mx = (mx / len) * s;
      mz = (mz / len) * s;
      playerTank.group.rotation.y = Math.atan2(mx, mz);
      const tryX = THREE.MathUtils.clamp(px + mx * 6.8 * dt, -W / 2 + 0.9, W / 2 - 0.9);
      if (!hitsCover(tryX, pz, 0.72)) px = tryX;
      const tryZ = THREE.MathUtils.clamp(pz + mz * 6.8 * dt, -H / 2 + 0.9, H / 2 - 0.9);
      if (!hitsCover(px, tryZ, 0.72)) pz = tryZ;
    }
    playerTank.group.position.set(px, 0, pz);
    playerTank.turret.rotation.y = aimAngle - playerTank.group.rotation.y;

    if (keys.has('Space') || pointerHeld || touchCtrl.isButtonHeld('fire')) {
      playerFire();
    }

    // Wave transition countdown
    if (waveTransition > 0) {
      waveTransition -= dt;
      if (waveTransition <= 0) {
        spawnWave();
      }
    }

    // Smart AI Tank steering with obstacle avoidance, line-of-sight & unstuck recovery
    const botSpeed = (2.7 + Math.min(1.4, (wave - 1) * 0.15)) * ds.speed;
    for (let idx = 0; idx < aiTanks.length; idx++) {
      const a = aiTanks[idx];
      const angToPlayer = Math.atan2(px - a.x, pz - a.z);
      a.turret.rotation.y = angToPlayer - a.group.rotation.y;
      const dist = Math.hypot(px - a.x, pz - a.z);
      const canSeePlayer = hasLineOfSight(a.x, a.z, px, pz);

      // Unstuck detector: if bot barely moved in 0.55s, pick a fresh escape vector
      a.stuckTimer += dt;
      if (a.stuckTimer >= 0.55) {
        const moved = Math.hypot(a.x - a.lastCheckX, a.z - a.lastCheckZ);
        a.lastCheckX = a.x;
        a.lastCheckZ = a.z;
        a.stuckTimer = 0;
        if (moved < 0.2) {
          a.flankSign *= -1;
          a.unstuckTimer = 1.15;
          // Steer toward open center + perpendicular escape
          const toCenter = Math.atan2(-a.x, -a.z);
          a.unstuckAng = toCenter + a.flankSign * 0.65;
        }
      }

      let desiredAng: number;
      if (a.unstuckTimer > 0) {
        a.unstuckTimer -= dt;
        desiredAng = a.unstuckAng;
      } else if (!canSeePlayer) {
        // Seek around cover toward player using flankSign
        desiredAng = angToPlayer + a.flankSign * 0.55;
      } else if (dist < 4.8) {
        // Circle-strafe at close range
        desiredAng = angToPlayer + a.flankSign * (Math.PI * 0.52);
      } else if (dist > 8.5) {
        // Close distance aggressively
        desiredAng = angToPlayer + a.flankSign * 0.18;
      } else {
        // Tactical diagonal flank
        desiredAng = angToPlayer + a.flankSign * 0.65;
      }

      // Probe candidate angles for a clear path (avoids cover boxes AND arena walls!)
      let chosenAng = desiredAng;
      const offsets = [0, 0.45 * a.flankSign, -0.45 * a.flankSign, 0.95 * a.flankSign, -0.95 * a.flankSign, 1.5 * a.flankSign, -1.5 * a.flankSign, Math.PI];
      for (const off of offsets) {
        const cand = desiredAng + off;
        const lookX = a.x + Math.sin(cand) * 1.65;
        const lookZ = a.z + Math.cos(cand) * 1.65;
        if (isWalkable(lookX, lookZ, 0.8)) {
          chosenAng = cand;
          break;
        }
      }

      // Gentle bot-to-bot separation so tanks don't pile up
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < aiTanks.length; j++) {
        if (j === idx) continue;
        const o = aiTanks[j];
        const sdx = a.x - o.x;
        const sdz = a.z - o.z;
        const sd = Math.hypot(sdx, sdz);
        if (sd > 0.01 && sd < 2.2) {
          sepX += (sdx / sd) * (2.2 - sd) * 1.4;
          sepZ += (sdz / sd) * (2.2 - sd) * 1.4;
        }
      }

      const vx = Math.sin(chosenAng) * botSpeed + sepX;
      const vz = Math.cos(chosenAng) * botSpeed + sepZ;
      const nx = THREE.MathUtils.clamp(a.x + vx * dt, -W / 2 + 1.0, W / 2 - 1.0);
      const nz = THREE.MathUtils.clamp(a.z + vz * dt, -H / 2 + 1.0, H / 2 - 1.0);

      // Independent axis sliding so bots glide cleanly around corners
      if (!hitsCover(nx, a.z, 0.74)) a.x = nx;
      if (!hitsCover(a.x, nz, 0.74)) a.z = nz;

      // Safety pop-out if somehow overlapping cover
      if (hitsCover(a.x, a.z, 0.65)) {
        const toCenter = Math.atan2(-a.x, -a.z);
        a.x += Math.sin(toCenter) * 2.5 * dt;
        a.z += Math.cos(toCenter) * 2.5 * dt;
      }

      a.moveAng = Math.atan2(vx, vz);
      a.group.rotation.y = a.moveAng;
      a.group.position.set(a.x, 0, a.z);

      // Only fire when bot has line-of-sight to player (no endless shooting into walls!)
      a.fireCd -= dt;
      if (a.fireCd <= 0 && (canSeePlayer || dist < 3.2)) {
        const baseCd = diff === 'legend' ? 0.95 : diff === 'apex' ? 1.45 : 2.1;
        a.fireCd = baseCd + Math.random() * 0.55;
        const spread = diff === 'legend' ? 0.06 : Math.max(0.1, 0.4 - ds.aiSkill * 0.26);
        fireShell(a.x, a.z, angToPlayer + (Math.random() - 0.5) * spread, true);
      }
    }

    // Update shells with swept segment collision & clean axis-aware ricochet
    for (let i = shells.length - 1; i >= 0; i--) {
      const s = shells[i];
      s.life -= dt;
      const prevX = s.mesh.position.x;
      const prevZ = s.mesh.position.z;
      let curX = prevX + s.vx * dt;
      let curZ = prevZ + s.vz * dt;
      let remove = s.life <= 0;

      // Arena perimeter wall bounce
      if (!remove && Math.abs(curX) > W / 2 - 0.25) {
        if (s.bounces > 0) {
          s.vx *= -1;
          curX = Math.sign(curX) * (W / 2 - 0.28);
          s.bounces--;
          vexoraSfx.move();
        } else {
          remove = true;
        }
      }
      if (!remove && Math.abs(curZ) > H / 2 - 0.25) {
        if (s.bounces > 0) {
          s.vz *= -1;
          curZ = Math.sign(curZ) * (H / 2 - 0.28);
          s.bounces--;
          vexoraSfx.move();
        } else {
          remove = true;
        }
      }

      // Cover box axis-aware ricochet (pushes shell cleanly outside box so it doesn't die next frame!)
      if (!remove) {
        for (const c of coverBoxes) {
          const halfW = c.w / 2 + 0.22;
          const halfD = c.d / 2 + 0.22;
          const dx = curX - c.x;
          const dz = curZ - c.z;
          if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
            if (s.bounces > 0) {
              const overlapX = halfW - Math.abs(dx);
              const overlapZ = halfD - Math.abs(dz);
              if (overlapX < overlapZ) {
                s.vx *= -1;
                curX = c.x + Math.sign(dx || 1) * (halfW + 0.05);
              } else {
                s.vz *= -1;
                curZ = c.z + Math.sign(dz || 1) * (halfD + 0.05);
              }
              s.bounces--;
              vexoraSfx.move();
              particles.burst(scratchPos.set(curX, 0.7, curZ), 0x94a3b8, 5, 5, 8, 0.5);
            } else {
              remove = true;
            }
            break;
          }
        }
      }

      s.mesh.position.x = curX;
      s.mesh.position.z = curZ;

      // Reliable swept hit detection against AI tanks / Player tank
      if (!remove && !s.enemy) {
        for (let j = aiTanks.length - 1; j >= 0; j--) {
          const a = aiTanks[j];
          if (distPointToSeg(a.x, a.z, prevX, prevZ, curX, curZ) < 1.15) {
            remove = true;
            a.hp -= 1;
            const ratio = Math.max(0.01, a.hp / a.maxHp);
            a.hpBar.scale.x = ratio;
            a.hpBar.position.x = -(1 - ratio) * 0.62;
            if (a.hp <= 0) {
              scene.remove(a.group);
              aiTanks.splice(j, 1);
              score += 100;
              callbacks.onScore(score);
              vexoraSfx.explosion();
              particles.burst(scratchPos.set(a.x, 0.7, a.z), 0xf97316, 18, 9, 10);
            } else {
              vexoraSfx.hit();
              particles.burst(s.mesh.position, 0xfacc15, 8, 6, 10);
            }
            break;
          }
        }
      } else if (!remove && s.enemy) {
        if (distPointToSeg(px, pz, prevX, prevZ, curX, curZ) < 1.08) {
          remove = true;
          if (invulnTimer <= 0) {
            hp -= 1;
            invulnTimer = 0.45;
            vexoraSfx.hit();
            stage.triggerShake(0.35);
            particles.burst(playerTank.group.position, 0xf43f5e, 16, 9, 10);
            if (hp <= 0) {
              gameOver = true;
              touchCtrl.setVisible(false);
              vexoraSfx.lose();
              const summary = callbacks.onGameOver(
                score,
                wave >= 2,
                `Cleared ${wave - 1} AI Tank Waves (${ds.label})`
              );
              stage.showGameOver('Tank Destroyed!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
            }
          }
        }
      }

      if (remove) {
        scene.remove(s.mesh);
        shells.splice(i, 1);
      }
    }

    // Wave cleared -> schedule next wave with announcement
    if (!gameOver && aiTanks.length === 0 && waveTransition <= 0) {
      wave += 1;
      hp = Math.min(maxHp, hp + 1);
      score += 150;
      callbacks.onScore(score);
      vexoraSfx.win();
      waveTransition = 1.25;
      stage.showFloatingPopup(`✅ WAVE ${wave - 1} CLEARED! +1 Armor`, '#4ade80');
      callbacks.onStatus?.(`Wave ${wave - 1} Cleared! Preparing Wave ${wave}...`);
    }

    stage.hudTopEl.innerHTML = `<span>🛡️ Armor: ${'♥'.repeat(Math.max(0, hp))}</span><span>🌊 Wave ${wave}</span><span>🤖 AI Tanks: ${aiTanks.length}</span>`;
    stage.applyShake(baseCamPos, dt);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta()));
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => {
      step(dt);
      renderer.render(scene, camera);
    },
    setDifficulty: (d) => {
      diff = d;
    },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => {
      if (p !== paused) togglePause();
    },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x84cc16, 0x3f6212);
      applySkinToTargets(playerTank.skinTargets, nextMat);
      playerMat.dispose();
      playerMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointermove', onPMove);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      window.removeEventListener('pointerup', onPUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      touchCtrl.destroy();
      clearWave();
      shellGeo.dispose();
      hpBgGeo.dispose();
      hpFgGeo.dispose();
      wallMat.dispose();
      borderMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #13 FLAPPY JET 3D — Realistic Multi-Part 3D Aeroplane + Skyline Pylons + AI Ghost
// ============================================================================
export function createFlappyJet(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'sky',
    fov: 56,
    quality: callbacks.quality,
    fogDensity: 0.014,
    shadowArea: 20,
    bgColor: 0x0e1d3d,
  });
  const { renderer, scene, camera, particles } = stage;

  // Realistic multi-part 3D Aeroplane (horizontal fuselage, swept wings, tail fin + stabilizers, tinted canopy, cowling, spinning propeller)
  let jetMat = createPlayerPbrMaterial(skin, 0xfbbf24, 0xd97706);
  const jetModel = buildAeroplaneModel(jetMat, { scale: 0.88 });
  const jet = jetModel.group;
  scene.add(jet);

  // Matching translucent Hologram AI Ghost Aeroplane
  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.65,
    metalness: 0.8,
    roughness: 0.12,
  });
  const aiJetModel = buildAeroplaneModel(ghostMat, { isGhost: true, scale: 0.72 });
  const aiJet = aiJetModel.group;
  scene.add(aiJet);

  // Shared skyline pylon & ring geometries/materials (zero per-gate allocation!)
  const pylonGeo = new THREE.BoxGeometry(1.3, 12, 1.3);
  const pylonCapGeo = new THREE.BoxGeometry(1.56, 0.36, 1.56);
  const ringGeo = new THREE.TorusGeometry(0.75, 0.12, 10, 20);
  const pylonMat = cachedStdMat('fj_pylon', {
    color: 0x3b82f6,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.35,
    metalness: 0.82,
    roughness: 0.2,
  });
  const pylonCapMat = cachedStdMat('fj_cap', {
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.75,
    metalness: 0.88,
    roughness: 0.16,
  });
  const ringMat = cachedStdMat('fj_ring', {
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.9,
    metalness: 0.92,
    roughness: 0.1,
  });

  const baseCamPos = new THREE.Vector3(0, 0, 14);
  camera.position.copy(baseCamPos);
  camera.lookAt(1.5, 0, 0);

  interface Gate {
    top: THREE.Group;
    bot: THREE.Group;
    ring: THREE.Mesh;
    x: number;
    gapY: number;
    gapH: number;
    passed: boolean;
    aiPassed: boolean;
    ringTaken: boolean;
  }
  let gates: Gate[] = [];
  let jy = 0;
  let vy = 0;
  let aiY = 0.4;
  let aiVy = 4.5;
  let aiAlive = true;
  let aiRespawnTimer = 0;
  let aiReactionTimer = 0;
  let aiMisjudge = 0;
  let aiScore = 0;
  let score = 0;
  let spawnCd = 0;
  let gameOver = false;
  let rafId = 0;
  const timer = new THREE.Timer();
  const scratchPos = new THREE.Vector3();

  const clearGates = () => {
    for (const g of gates) { scene.remove(g.top); scene.remove(g.bot); scene.remove(g.ring); }
    gates = [];
  };

  const makePylon = (isTop: boolean): THREE.Group => {
    const grp = new THREE.Group();
    const shaft = new THREE.Mesh(pylonGeo, pylonMat);
    shaft.userData.sharedGeo = true;
    shaft.userData.sharedMat = true;
    const cap = new THREE.Mesh(pylonCapGeo, pylonCapMat);
    cap.position.y = isTop ? -5.85 : 5.85;
    cap.userData.sharedGeo = true;
    cap.userData.sharedMat = true;
    grp.add(shaft, cap);
    return grp;
  };

  const spawnGate = (x = 14) => {
    const gapY = (Math.random() - 0.5) * 5.0;
    const gapH = Math.max(3.6, 4.25 - (difficultyScalar(diff).speed - 0.9) * 0.5);
    const top = makePylon(true);
    top.position.set(x, gapY + gapH / 2 + 6, 0);
    const bot = makePylon(false);
    bot.position.set(x, gapY - gapH / 2 - 6, 0);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.userData.sharedGeo = true;
    ring.userData.sharedMat = true;
    ring.position.set(x, gapY, 0);
    scene.add(top, bot, ring);
    gates.push({ top, bot, ring, x, gapY, gapH, passed: false, aiPassed: false, ringTaken: false });
  };

  const reset = () => {
    clearGates();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    jy = 0;
    vy = 5.5;
    aiY = 0.5;
    aiVy = 5.0;
    aiAlive = true;
    aiRespawnTimer = 0;
    aiReactionTimer = 0.2;
    aiMisjudge = 0;
    aiScore = 0;
    score = 0;
    spawnCd = 0.2;
    gameOver = false;
    jet.position.set(-3.2, 0, 0);
    jet.rotation.set(0, 0, 0);
    aiJet.visible = true;
    aiJet.position.set(-0.8, aiY, -1.4);
    spawnGate(10);
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('Tap / Space to thrust • Outfly the AI Rival Jet & thread golden rings!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const boost = () => {
    if (paused) return;
    if (gameOver) { reset(); return; }
    vy = 8.4;
    vexoraSfx.jump();
    particles.burst(scratchPos.set(-4.3, jy, 0), 0xfbbf24, 7, 5, 6, 0.7);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); boost(); }
  };
  const onPDown = () => boost();
  window.addEventListener('keydown', onKeyDown);
  renderer.domElement.addEventListener('pointerdown', onPDown);

  const step = (dt: number) => {
    particles.update(dt);
    jetModel.propeller.rotation.x += dt * 34;
    aiJetModel.propeller.rotation.x += dt * 30;
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    vy -= 21 * dt;
    jy += vy * dt;
    jet.position.set(-3.2, jy, 0);
    jet.rotation.z = THREE.MathUtils.clamp(vy * 0.055, -0.52, 0.52);
    jet.rotation.x = THREE.MathUtils.clamp(vy * 0.032, -0.3, 0.3);

    // Realistic physics-based AI Rival Jet (reaction delay + occasional altitude misjudgment + real crashes!)
    if (aiAlive) {
      aiVy -= 21 * dt;
      aiY += aiVy * dt;
      aiReactionTimer -= dt;
      if (aiReactionTimer <= 0) {
        // Longer reaction delay & larger misjudgment on Rookie; still fallible on Pro & Apex
        const baseDelay = diff === 'rookie' ? 0.30 : diff === 'apex' ? 0.14 : 0.21;
        aiReactionTimer = baseDelay + Math.random() * 0.14;
        const errMag = diff === 'rookie' ? 1.55 : diff === 'apex' ? 0.68 : 1.05;
        if (Math.random() < (diff === 'rookie' ? 0.52 : diff === 'apex' ? 0.24 : 0.36)) {
          aiMisjudge = (Math.random() - 0.5) * errMag * 2;
        } else {
          aiMisjudge *= 0.45;
        }
        const nextGate = gates.find((g) => g.x > -1.3);
        const desiredY = (nextGate ? nextGate.gapY : 0) + aiMisjudge;
        if (aiY < desiredY - 0.35 || (aiY < -4.2 && aiVy < 0)) {
          // Occasional mistimed weak/strong flap
          aiVy = 7.8 + (Math.random() - 0.5) * (diff === 'rookie' ? 1.6 : 0.85);
        }
      }
      aiJet.position.set(-0.8, aiY, -1.4);
      aiJet.rotation.z = THREE.MathUtils.clamp(aiVy * 0.052, -0.5, 0.5);

      if (Math.abs(aiY) > 6.6) {
        aiAlive = false;
        aiJet.visible = false;
        aiRespawnTimer = 4.2;
        particles.burst(aiJet.position, 0x38bdf8, 16, 8, 8);
        stage.triggerAiReaction('ai_lose', 'AI Rival stalled out!');
      }
    } else {
      aiRespawnTimer -= dt;
      if (aiRespawnTimer <= 0) {
        const upcoming = gates.find((g) => g.x > 1.5);
        aiY = upcoming ? upcoming.gapY : 0;
        aiVy = 4.5;
        aiAlive = true;
        aiJet.visible = true;
      }
    }

    spawnCd -= dt;
    if (spawnCd <= 0) {
      spawnGate(14);
      spawnCd = 1.9 / ds.speed;
    }

    for (let i = gates.length - 1; i >= 0; i--) {
      const g = gates[i];
      g.x -= 6.5 * ds.speed * dt;
      g.top.position.x = g.x;
      g.bot.position.x = g.x;
      g.ring.position.x = g.x;
      g.ring.rotation.y += dt * 3;

      // AI Rival Gate Scoring & Real Pylon Collision
      if (aiAlive) {
        if (!g.aiPassed && g.x < -0.8) {
          g.aiPassed = true;
          aiScore += 15;
          if (aiScore > score && aiScore % 45 === 0) {
            stage.triggerAiReaction('ai_score', `AI ${aiScore} pts`);
          }
        }
        if (Math.abs(g.x - -0.8) < 0.95 && Math.abs(aiY - g.gapY) > g.gapH * 0.44) {
          aiAlive = false;
          aiJet.visible = false;
          aiRespawnTimer = 4.5;
          score += 35;
          callbacks.onScore(score);
          vexoraSfx.explosion();
          particles.burst(aiJet.position, 0x38bdf8, 18, 9, 8);
          stage.showFloatingPopup('🤖 AI CRASHED! +35', '#4ade80');
          stage.triggerAiReaction('ai_lose', 'AI hit a pylon!');
        }
      }

      if (!g.ringTaken && Math.abs(g.x - -3.2) < 0.9 && Math.abs(jy - g.gapY) < 1.1) {
        g.ringTaken = true;
        g.ring.visible = false;
        score += 30;
        callbacks.onScore(score);
        vexoraSfx.coin();
        particles.burst(g.ring.position, 0xfacc15, 12, 7, 6);
      }
      if (!g.passed && g.x < -3.2) {
        g.passed = true;
        score += 15;
        callbacks.onScore(score);
      }
      if (Math.abs(g.x - -3.2) < 1.0 && Math.abs(jy - g.gapY) > g.gapH * 0.46) {
        gameOver = true;
        vexoraSfx.explosion();
        stage.triggerShake(0.45);
        particles.burst(jet.position, 0xf43f5e, 22, 10, 8);
        const won = score > aiScore || score >= 120;
        stage.triggerAiReaction(won ? 'player_win' : 'player_lose', `You ${score} vs AI ${aiScore}`);
        const summary = callbacks.onGameOver(
          score,
          won,
          won ? `Outflew ${ds.label} AI (${score} vs ${aiScore})!` : `AI Rival edged ahead (${aiScore} vs ${score})`
        );
        stage.showGameOver('Pylon Collision!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
        break;
      }
      if (g.x < -14) {
        scene.remove(g.top); scene.remove(g.bot); scene.remove(g.ring);
        gates.splice(i, 1);
      }
    }

    if (!gameOver && Math.abs(jy) > 6.8) {
      gameOver = true;
      vexoraSfx.lose();
      const won = score > aiScore || score >= 120;
      stage.triggerAiReaction(won ? 'player_win' : 'player_lose', `You ${score} vs AI ${aiScore}`);
      const summary = callbacks.onGameOver(
        score,
        won,
        won ? `Beat ${ds.label} AI (${score} vs ${aiScore})!` : `Altitude limit hit • AI: ${aiScore}`
      );
      stage.showGameOver('Flight Terminated!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }

    stage.hudTopEl.innerHTML = `<span>✈️ You: ${score}</span><span>🤖 AI: ${aiScore}${aiAlive ? '' : ' (CRASHED!)'}</span>`;
    stage.applyShake(baseCamPos, dt);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta()));
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0xfbbf24, 0xd97706);
      applySkinToTargets(jetModel.skinTargets, nextMat);
      jetMat.dispose();
      jetMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      clearGates();
      pylonGeo.dispose();
      pylonCapGeo.dispose();
      ringGeo.dispose();
      ghostMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #14 ASTEROIDS BLITZ 3D — 3D Zero-G Interceptor + Fracturing Rocks + AI UFO
// ============================================================================
export function createAsteroidsBlitz(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'space',
    fov: 52,
    quality: callbacks.quality,
    fogDensity: 0.008,
    shadowArea: 22,
  });
  const { renderer, scene, camera, particles } = stage;

  let shipMat = createPlayerPbrMaterial(skin, 0x6366f1, 0x4338ca);
  const shipModel = buildStarfighterModel(shipMat, { scale: 0.68 });
  // Rotate so starfighter nose faces +Z to align with sin(angle), cos(angle)
  shipModel.group.rotation.y = Math.PI;
  const shipHolder = new THREE.Group();
  shipHolder.add(shipModel.group);
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.55 })
  );
  shieldDome.visible = false;
  shipHolder.add(shieldDome);
  scene.add(shipHolder);

  // Shared asteroid & bullet geometries/materials (zero per-shot allocation!)
  const rockGeo = new THREE.DodecahedronGeometry(0.58, 0);
  const rockMat = cachedStdMat('ab_rock', {
    color: 0x64748b,
    emissive: 0x1e293b,
    emissiveIntensity: 0.35,
    metalness: 0.68,
    roughness: 0.4,
  });
  const bulletGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const playerBulletMat = cachedBasicMat('ab_pbul', { color: 0x38bdf8 });
  const enemyBulletMat = cachedBasicMat('ab_ebul', { color: 0xf43f5e });

  const baseCamPos = new THREE.Vector3(0, 19, 8);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0);

  interface Rock { mesh: THREE.Mesh; vx: number; vz: number; size: number }
  interface Bullet { mesh: THREE.Mesh; vx: number; vz: number; life: number; enemy?: boolean }

  let rocks: Rock[] = [];
  let bullets: Bullet[] = [];
  let ufoMesh: THREE.Group | null = null;
  let ufoFireCd = 2;
  let sx = 0;
  let sz = 0;
  let svx = 0;
  let svz = 0;
  let angle = 0;
  let lives = 3;
  let shieldTimer = 0;
  let shieldCd = 0;
  let fireCd = 0;
  let wave = 1;
  let waveTransition = 0;
  let score = 0;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();

  const WRAP_X = 10.4;
  const WRAP_Z = 7.4;

  const clearSpace = () => {
    for (const r of rocks) scene.remove(r.mesh);
    for (const b of bullets) scene.remove(b.mesh);
    if (ufoMesh) { scene.remove(ufoMesh); ufoMesh = null; }
    rocks = [];
    bullets = [];
  };

  const spawnRock = (x: number, z: number, size: number) => {
    const mesh = new THREE.Mesh(rockGeo, rockMat);
    mesh.userData.sharedGeo = true;
    mesh.userData.sharedMat = true;
    mesh.scale.setScalar(size);
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    const a = Math.random() * Math.PI * 2;
    const waveSpeedMult = 1 + (wave - 1) * 0.12;
    const sp = (2.2 + (3 - size) * 1.15) * difficultyScalar(diff).speed * waveSpeedMult;
    rocks.push({ mesh, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, size });
  };

  const spawnWave = () => {
    const largeCount = Math.min(11, 3 + wave);
    for (let i = 0; i < largeCount; i++) {
      const ang = (i / largeCount) * Math.PI * 2 + Math.random() * 0.35;
      let rx = Math.cos(ang) * 8.4;
      let rz = Math.sin(ang) * 6.0;
      // Keep newly spawned asteroids at a safe distance from the player ship
      if (Math.hypot(rx - sx, rz - sz) < 4.2) {
        rx = -rx;
        rz = -rz;
      }
      spawnRock(rx, rz, 3);
    }
    if (wave >= 3) {
      const extraMed = Math.min(4, wave - 2);
      for (let k = 0; k < extraMed; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rx = Math.cos(ang) * 9.0;
        const rz = Math.sin(ang) * 6.4;
        if (Math.hypot(rx - sx, rz - sz) >= 4.0) {
          spawnRock(rx, rz, 2);
        }
      }
    }
    if (ufoMesh) {
      scene.remove(ufoMesh);
      ufoMesh = null;
    }
    ufoMesh = buildUfoSaucerModel(0xf43f5e);
    ufoMesh.position.set(sx >= 0 ? -9.5 : 9.5, 0, sz >= 0 ? -5.8 : 5.8);
    ufoFireCd = Math.max(0.9, 2.0 - wave * 0.12);
    scene.add(ufoMesh);
    shieldTimer = Math.max(shieldTimer, 1.4);
    stage.showFloatingPopup(`☄️ WAVE ${wave} · ${largeCount} ASTEROIDS`, '#38bdf8');
    callbacks.onStatus?.(`Wave ${wave} • Clear all ${rocks.length} asteroids & UFO to advance!`);
  };

  const triggerShield = () => {
    if (paused || gameOver || shieldCd > 0) return;
    shieldTimer = 2.2;
    shieldCd = 6;
    vexoraSfx.launch();
  };

  const fire = () => {
    if (paused || gameOver || fireCd > 0) return;
    fireCd = hasOverclock ? 0.14 : 0.2;
    vexoraSfx.laser();
    const m = new THREE.Mesh(bulletGeo, playerBulletMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    m.position.set(sx + Math.sin(angle) * 0.9, 0, sz + Math.cos(angle) * 0.9);
    scene.add(m);
    bullets.push({ mesh: m, vx: Math.sin(angle) * 19.5, vz: Math.cos(angle) * 19.5, life: 1.15 });
  };

  const touchCtrl = mountTouchThumbstickOverlay(container, {
    hints: { up: '▲', down: '▼', left: '◀', right: '▶' },
    buttons: [
      { id: 'shield', label: '🛡️ SHIELD', tone: 'violet', onDown: () => triggerShield() },
      { id: 'fire', label: '🔥 FIRE', tone: 'rose', onDown: () => fire() },
    ],
  });

  // Direct canvas touch-drag steering & thrust fallback anywhere on the playfield
  let canvasDragPid: number | null = null;
  let dragTargetX = 0;
  let dragTargetZ = 0;
  const updateCanvasTarget = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    dragTargetX = nx * WRAP_X;
    dragTargetZ = ny * WRAP_Z;
  };
  const onCanvasDown = (e: PointerEvent) => {
    if (paused || gameOver || e.pointerType === 'mouse') return;
    canvasDragPid = e.pointerId;
    updateCanvasTarget(e.clientX, e.clientY);
  };
  const onCanvasMove = (e: PointerEvent) => {
    if (canvasDragPid !== e.pointerId || paused || gameOver) return;
    updateCanvasTarget(e.clientX, e.clientY);
  };
  const onCanvasUp = (e: PointerEvent) => {
    if (canvasDragPid === e.pointerId) canvasDragPid = null;
  };
  renderer.domElement.addEventListener('pointerdown', onCanvasDown);
  renderer.domElement.addEventListener('pointermove', onCanvasMove);
  window.addEventListener('pointerup', onCanvasUp);
  window.addEventListener('pointercancel', onCanvasUp);

  const reset = () => {
    clearSpace();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    sx = 0; sz = 0; svx = 0; svz = 0; angle = 0;
    lives = hasShieldUpg ? 4 : 3;
    shieldTimer = 1.6;
    shieldCd = 0;
    wave = 1;
    waveTransition = 0;
    score = 0;
    gameOver = false;
    spawnWave();
    setMobileGamepad(null);
    touchCtrl.setVisible(true);
    callbacks.onScore(0);
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(null);
    touchCtrl.setVisible(!paused);
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    keys.add(e.code);
    if (e.code === 'Space') { e.preventDefault(); fire(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === 'Shift') {
      triggerShield();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const wrap = (v: number, lim: number) => (v > lim ? -lim : v < -lim ? lim : v);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    fireCd = Math.max(0, fireCd - dt);
    shieldTimer = Math.max(0, shieldTimer - dt);
    shieldCd = Math.max(0, shieldCd - dt);
    shieldDome.visible = shieldTimer > 0;

    if (keys.has('ArrowLeft') || keys.has('KeyA')) angle += 3.6 * dt;
    if (keys.has('ArrowRight') || keys.has('KeyD')) angle -= 3.6 * dt;
    if (keys.has('ArrowUp') || keys.has('KeyW')) {
      svx += Math.sin(angle) * 12 * dt;
      svz += Math.cos(angle) * 12 * dt;
    }

    // Smooth 360° Virtual Thumbstick: points nose toward stick angle & thrusts proportionally
    if (touchCtrl.state.active && touchCtrl.state.mag > 0.14) {
      const targetAngle = Math.atan2(touchCtrl.state.x, touchCtrl.state.y);
      let diffAng = targetAngle - angle;
      while (diffAng > Math.PI) diffAng -= Math.PI * 2;
      while (diffAng < -Math.PI) diffAng += Math.PI * 2;
      angle += THREE.MathUtils.clamp(diffAng, -9 * dt, 9 * dt);
      const thrust = 12.5 * Math.min(1, touchCtrl.state.mag);
      svx += Math.sin(angle) * thrust * dt;
      svz += Math.cos(angle) * thrust * dt;
    } else if (canvasDragPid !== null) {
      const dx = dragTargetX - sx;
      const dz = dragTargetZ - sz;
      if (Math.hypot(dx, dz) > 0.6) {
        const targetAngle = Math.atan2(dx, dz);
        let diffAng = targetAngle - angle;
        while (diffAng > Math.PI) diffAng -= Math.PI * 2;
        while (diffAng < -Math.PI) diffAng += Math.PI * 2;
        angle += THREE.MathUtils.clamp(diffAng, -8 * dt, 8 * dt);
        svx += Math.sin(angle) * 10.5 * dt;
        svz += Math.cos(angle) * 10.5 * dt;
      }
    }

    svx *= 0.985;
    svz *= 0.985;
    sx = wrap(sx + svx * dt, WRAP_X);
    sz = wrap(sz + svz * dt, WRAP_Z);
    shipHolder.position.set(sx, 0, sz);
    shipHolder.rotation.y = angle;
    if (keys.has('Space') || touchCtrl.isButtonHeld('fire')) fire();

    // Wave transition countdown
    if (waveTransition > 0) {
      waveTransition -= dt;
      if (waveTransition <= 0) {
        spawnWave();
      }
    }

    if (ufoMesh) {
      const ufoMoveSpd = (3.0 + (wave - 1) * 0.35) * ds.speed;
      ufoMesh.position.x = wrap(ufoMesh.position.x + ufoMoveSpd * dt, WRAP_X);
      ufoMesh.rotation.y += dt * 3;
      ufoFireCd -= dt;
      if (ufoFireCd <= 0) {
        const baseCd = diff === 'legend' ? 0.95 : Math.max(1.4, 2.7 / Math.max(0.35, ds.aiSkill) - (wave - 1) * 0.1);
        ufoFireCd = Math.max(0.85, baseCd);
        const spread = (Math.random() - 0.5) * (diff === 'legend' ? 0.1 : 0.65 - ds.aiSkill * 0.45);
        const ang = Math.atan2(sx - ufoMesh.position.x, sz - ufoMesh.position.z) + spread;
        const bm = new THREE.Mesh(bulletGeo, enemyBulletMat);
        bm.userData.sharedGeo = true;
        bm.userData.sharedMat = true;
        bm.position.copy(ufoMesh.position);
        scene.add(bm);
        const ufoSpd = (diff === 'legend' ? 13.5 : 8.5 + ds.aiSkill * 2.5) + (wave - 1) * 0.4;
        bullets.push({ mesh: bm, vx: Math.sin(ang) * ufoSpd, vz: Math.cos(ang) * ufoSpd, life: 1.9, enemy: true });
      }
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.life -= dt;
      b.mesh.position.x = wrap(b.mesh.position.x + b.vx * dt, WRAP_X);
      b.mesh.position.z = wrap(b.mesh.position.z + b.vz * dt, WRAP_Z);
      let rem = b.life <= 0;

      if (!rem && !b.enemy) {
        if (ufoMesh && Math.hypot(b.mesh.position.x - ufoMesh.position.x, b.mesh.position.z - ufoMesh.position.z) < 1.35) {
          rem = true;
          score += 180;
          callbacks.onScore(score);
          vexoraSfx.win();
          particles.burst(ufoMesh.position, 0xf43f5e, 20, 10, 2);
          scene.remove(ufoMesh);
          ufoMesh = null;
        } else {
          for (let j = rocks.length - 1; j >= 0; j--) {
            const r = rocks[j];
            const dist = Math.hypot(b.mesh.position.x - r.mesh.position.x, b.mesh.position.z - r.mesh.position.z);
            if (dist < r.size * 0.72 + 0.34) {
              rem = true;
              score += (4 - r.size) * 25;
              callbacks.onScore(score);
              vexoraSfx.explosion();
              particles.burst(r.mesh.position, 0x94a3b8, 12, 8, 2);
              const rx = r.mesh.position.x;
              const rz = r.mesh.position.z;
              const sz2 = r.size - 1;
              scene.remove(r.mesh);
              rocks.splice(j, 1);
              if (sz2 >= 1) {
                spawnRock(rx, rz, sz2);
                spawnRock(rx, rz, sz2);
              }
              break;
            }
          }
        }
      } else if (!rem && b.enemy && shieldTimer <= 0) {
        if (Math.hypot(b.mesh.position.x - sx, b.mesh.position.z - sz) < 0.95) {
          rem = true;
          lives -= 1;
          shieldTimer = 1.6;
          vexoraSfx.hit();
          stage.triggerShake(0.35);
          if (lives <= 0) {
            gameOver = true;
            touchCtrl.setVisible(false);
            const summary = callbacks.onGameOver(score, wave >= 2, `Cleared ${wave - 1} Asteroid Waves`);
            stage.showGameOver('Interceptor Lost!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          }
        }
      }

      if (rem) { scene.remove(b.mesh); bullets.splice(i, 1); }
    }

    for (const r of rocks) {
      r.mesh.position.x = wrap(r.mesh.position.x + r.vx * dt, WRAP_X);
      r.mesh.position.z = wrap(r.mesh.position.z + r.vz * dt, WRAP_Z);
      r.mesh.rotation.x += dt * 1.4;
      r.mesh.rotation.y += dt * 1.8;
      if (shieldTimer <= 0 && Math.hypot(r.mesh.position.x - sx, r.mesh.position.z - sz) < r.size * 0.55 + 0.55) {
        lives -= 1;
        shieldTimer = 1.8;
        vexoraSfx.hit();
        stage.triggerShake(0.4);
        particles.burst(shipHolder.position, 0xf43f5e, 16, 9, 2);
        if (lives <= 0) {
          gameOver = true;
          touchCtrl.setVisible(false);
          const summary = callbacks.onGameOver(score, wave >= 2, `Survived to Wave ${wave}`);
          stage.showGameOver('Hull Breached!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          break;
        }
      }
    }

    // Reliable Wave 2+ progression when all asteroids are cleared
    if (!gameOver && rocks.length === 0 && waveTransition <= 0) {
      wave += 1;
      score += 200;
      callbacks.onScore(score);
      vexoraSfx.win();
      waveTransition = 1.5;
      stage.showFloatingPopup(`✅ WAVE ${wave - 1} CLEARED! WAVE ${wave} NEXT`, '#4ade80');
      callbacks.onStatus?.(`Wave ${wave - 1} Cleared! Preparing Wave ${wave}...`);
    }

    stage.hudTopEl.innerHTML = `<span>❤️ ${lives}</span><span>☄️ W${wave}</span><span>🪨 ${rocks.length}</span><span>${shieldTimer > 0 ? '🛡️ ACTIVE' : shieldCd > 0 ? `🛡️ ${shieldCd.toFixed(1)}s` : '🛡️ READY'}</span>`;
    stage.applyShake(baseCamPos, dt);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    timer.update(now);
    step(Math.min(0.05, timer.getDelta()));
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => score,
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x6366f1, 0x4338ca);
      applySkinToTargets(shipModel.skinTargets, nextMat);
      shipMat.dispose();
      shipMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onCanvasDown);
      renderer.domElement.removeEventListener('pointermove', onCanvasMove);
      window.removeEventListener('pointerup', onCanvasUp);
      window.removeEventListener('pointercancel', onCanvasUp);
      touchCtrl.destroy();
      clearSpace();
      rockGeo.dispose();
      bulletGeo.dispose();
      stage.dispose();
    },
  };
}
