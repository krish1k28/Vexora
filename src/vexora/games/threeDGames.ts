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
  buildHoverRacerModel,
  buildSkyJumperModel,
  buildStarfighterModel,
  cachedStdMat,
} from '../models3d';
import { vexoraSfx } from '../sfx';
import {
  ActiveMiniGame,
  DifficultyLevel,
  MiniGameCallbacks,
  PlayerSkinId,
  QualityPreset,
} from '../types';

// ============================================================================
// #2 NEON CUBE RUNNER 3D — Ultra PBR Cyber-Highway + AI Pace Drone
// ============================================================================
export function createNeonCubeRunner3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'neon',
    fov: 62,
    quality: callbacks.quality,
    fogDensity: 0.016,
    shadowArea: 20,
  });
  const { renderer, scene, camera, particles } = stage;

  // Reflective PBR asphalt highway
  const roadTex = getPbrTexture('asphalt', 4, 36);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 160),
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.28,
      metalness: 0.55,
    })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.z = -62;
  road.receiveShadow = true;
  scene.add(road);

  // Chrome side guardrails + glowing neon lane strips (shared geos)
  const railGeo = new THREE.BoxGeometry(0.35, 0.7, 160);
  const stripGeo = new THREE.BoxGeometry(0.08, 0.04, 160);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.16 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  for (const x of [-5.2, 5.2]) {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(x, 0.35, -62);
    rail.userData.sharedGeo = true;
    rail.userData.sharedMat = true;
    scene.add(rail);
  }
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    const strip = new THREE.Mesh(stripGeo, neonMat);
    strip.position.set(x, 0.03, -62);
    strip.userData.sharedGeo = true;
    strip.userData.sharedMat = true;
    scene.add(strip);
  }

  // Overhead neon speed arches (shared geos/mats)
  const arches: THREE.Group[] = [];
  const archPostGeo = new THREE.BoxGeometry(0.4, 5.4, 0.4);
  const archTopGeo = new THREE.BoxGeometry(11.6, 0.35, 0.4);
  const archMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2 });
  const archGlowMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 1.5 });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const leftP = new THREE.Mesh(archPostGeo, archMat);
    leftP.position.set(-5.6, 2.7, 0);
    leftP.userData.sharedGeo = true;
    leftP.userData.sharedMat = true;
    const rightP = new THREE.Mesh(archPostGeo, archMat);
    rightP.position.set(5.6, 2.7, 0);
    rightP.userData.sharedGeo = true;
    rightP.userData.sharedMat = true;
    const topB = new THREE.Mesh(archTopGeo, archGlowMat);
    topB.position.set(0, 5.4, 0);
    topB.userData.sharedGeo = true;
    topB.userData.sharedMat = true;
    g.add(leftP, rightP, topB);
    g.position.z = -i * 18;
    scene.add(g);
    arches.push(g);
  }

  // Player realistic Hover Sports Interceptor (no expensive PointLight!)
  let playerBodyMat = createPlayerPbrMaterial(skin, 0x00f0ff, 0x0284c7);
  const playerModel = buildHoverRacerModel(playerBodyMat);
  const playerGroup = playerModel.group;
  scene.add(playerGroup);

  // Crimson AI Rival Recon Interceptor + halo
  const aiMat = cachedStdMat('ncr_ai', {
    color: 0xf43f5e,
    emissive: 0xbe123c,
    emissiveIntensity: 0.6,
    metalness: 0.85,
    roughness: 0.18,
  });
  const aiModel = buildStarfighterModel(aiMat, { enemy: true, scale: 0.56 });
  const aiGroup = aiModel.group;
  const aiRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.07, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.2 })
  );
  aiRing.rotation.x = Math.PI / 2;
  aiGroup.add(aiRing);
  scene.add(aiGroup);

  // Shared obstacle & energy orb geometries & materials (zero per-row allocation!)
  const lowBarGeo = new THREE.BoxGeometry(2.35, 0.95, 0.85);
  const tallBarGeo = new THREE.BoxGeometry(2.35, 2.55, 0.95);
  const orbGeo = new THREE.OctahedronGeometry(0.55, 0);
  const lowBarMat = cachedStdMat('ncr_low', {
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.72,
  });
  const tallBarMat = cachedStdMat('ncr_tall', {
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.72,
  });
  const orbMat = cachedStdMat('ncr_orb', {
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.0,
    metalness: 0.8,
    roughness: 0.1,
  });

  const baseCamPos = new THREE.Vector3(0, 4.6, 7.8);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 1.2, -12);

  const LANES = [-3, 0, 3];
  interface Obstacle {
    mesh: THREE.Mesh;
    lane: number;
    kind: 'tall' | 'low' | 'orb';
    collected?: boolean;
  }

  let obstacles: Obstacle[] = [];
  let laneIdx = 1;
  let playerX = 0;
  let playerY = 0.28;
  let vy = 0;
  let shields = 1;
  let boostTimer = 0;
  let boostCd = 0;
  let aiLane = 2;
  let aiX = 3;
  let aiZ = -7;
  let aiOvertakes = 0;
  let speed = 24;
  let score = 0;
  let mult = 1;
  let spawnTimer = 0;
  let gameOver = false;
  let rafId = 0;
  const timer = new THREE.Timer();
  const scratchPos = new THREE.Vector3();

  const clearObstacles = () => {
    for (const o of obstacles) scene.remove(o.mesh);
    obstacles = [];
  };

  const applyControls = () => {
    setMobileGamepad({
      dpad: 'arrows',
      a: { label: 'Jump', key: 'Space' },
      b: { label: 'Boost', key: 'ShiftLeft' },
    });
  };

  const reset = () => {
    clearObstacles();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    laneIdx = 1;
    playerX = 0;
    playerY = 0.28;
    vy = 0;
    shields = hasShieldUpg ? 2 : 1;
    boostTimer = 0;
    boostCd = 0;
    aiLane = 2;
    aiX = 3;
    aiZ = -7;
    aiOvertakes = 0;
    speed = 24 * difficultyScalar(diff).speed;
    score = 0;
    mult = 1;
    spawnTimer = 0.45;
    gameOver = false;
    playerGroup.position.set(0, 0.28, 0);
    playerGroup.rotation.set(0, 0, 0);
    aiGroup.position.set(aiX, 1.1, aiZ);
    applyControls();
    callbacks.onScore(0);
    callbacks.onStatus?.(`Diff: ${difficultyScalar(diff).label} • Outpace the AI Drone!`);
  };

  const triggerJump = () => {
    if (paused) return;
    if (gameOver) {
      reset();
      return;
    }
    if (playerY <= 0.34) {
      vy = 14.2;
      vexoraSfx.jump();
      particles.burst(scratchPos.set(playerX, 0.2, 0.4), 0x38bdf8, 8, 4, 10, 0.7);
    }
  };

  const triggerBoost = () => {
    if (paused || gameOver || boostCd > 0) return;
    boostTimer = hasOverclock ? 1.8 : 1.4;
    boostCd = hasOverclock ? 3.2 : 4.2;
    vexoraSfx.launch();
    particles.burst(scratchPos.set(playerX, playerY, 0.6), 0xfacc15, 14, 9, 6, 0.9);
  };

  const spawnRow = () => {
    const blocked = new Set<number>();
    const count = Math.random() < 0.42 * difficultyScalar(diff).spawnRate ? 2 : 1;
    while (blocked.size < count) {
      blocked.add(Math.floor(Math.random() * 3));
    }
    for (const ln of blocked) {
      const isLow = Math.random() < 0.44;
      const mesh = new THREE.Mesh(isLow ? lowBarGeo : tallBarGeo, isLow ? lowBarMat : tallBarMat);
      mesh.userData.sharedGeo = true;
      mesh.userData.sharedMat = true;
      mesh.position.set(LANES[ln], isLow ? 0.5 : 1.3, -95);
      scene.add(mesh);
      obstacles.push({ mesh, lane: ln, kind: isLow ? 'low' : 'tall' });
    }
    const freeLanes = [0, 1, 2].filter((l) => !blocked.has(l));
    if (freeLanes.length > 0 && Math.random() < 0.78) {
      const orbLane = freeLanes[Math.floor(Math.random() * freeLanes.length)];
      const mesh = new THREE.Mesh(orbGeo, orbMat);
      mesh.userData.sharedGeo = true;
      mesh.userData.sharedMat = true;
      mesh.position.set(LANES[orbLane], 1.15, -95);
      scene.add(mesh);
      obstacles.push({ mesh, lane: orbLane, kind: 'orb' });
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      togglePause();
      return;
    }
    if (paused) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      laneIdx = Math.max(0, laneIdx - 1);
      vexoraSfx.move();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      laneIdx = Math.min(2, laneIdx + 1);
      vexoraSfx.move();
    } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      triggerJump();
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === 'Shift') {
      triggerBoost();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  let touchStartX = 0;
  let touchStartY = 0;
  const onPointerDown = (e: PointerEvent) => {
    touchStartX = e.clientX;
    touchStartY = e.clientY;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (paused) return;
    const dx = e.clientX - touchStartX;
    const dy = e.clientY - touchStartY;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) {
      laneIdx = dx > 0 ? Math.min(2, laneIdx + 1) : Math.max(0, laneIdx - 1);
      vexoraSfx.move();
    } else if (dy < -25 || (Math.abs(dx) < 18 && Math.abs(dy) < 18)) {
      triggerJump();
    }
  };
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'arrows', a: { label: 'Jump', key: 'Space' }, b: { label: 'Boost', key: 'ShiftLeft' } });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    boostTimer = Math.max(0, boostTimer - dt);
    boostCd = Math.max(0, boostCd - dt);
    const activeSpeed = speed * (boostTimer > 0 ? 1.48 : 1.0);
    speed = Math.min(54 * ds.speed, speed + dt * 0.65 * ds.speed);
    score += dt * (boostTimer > 0 ? 32 : 16) * mult;
    callbacks.onScore(Math.floor(score));

    roadTex.offset.y -= dt * activeSpeed * 0.14;
    for (const a of arches) {
      a.position.z += activeSpeed * dt;
      if (a.position.z > 12) a.position.z -= 8 * 18;
    }

    const targetX = LANES[laneIdx];
    playerX += (targetX - playerX) * Math.min(1, dt * 15);
    vy -= 34 * dt;
    playerY += vy * dt;
    if (playerY < 0.28) {
      playerY = 0.28;
      vy = 0;
    }
    playerGroup.position.set(playerX, playerY, 0);
    playerGroup.rotation.z = (playerX - targetX) * 0.24;
    playerGroup.rotation.x = boostTimer > 0 ? -0.14 : 0;

    let dangerAhead = false;
    let clippedObstacle = false;
    for (const o of obstacles) {
      if (o.kind !== 'orb' && o.lane === aiLane) {
        if (o.mesh.position.z < aiZ + 2 && o.mesh.position.z > aiZ - 14) {
          dangerAhead = true;
        }
        if (Math.abs(o.mesh.position.z - aiZ) < 1.1 && Math.abs(o.mesh.position.x - aiX) < 1.1) {
          clippedObstacle = true;
        }
      }
    }
    if (dangerAhead && Math.random() < 0.35 + ds.aiSkill * 0.55) {
      const safe = [0, 1, 2].filter(
        (l) => !obstacles.some((o) => o.kind !== 'orb' && o.lane === l && Math.abs(o.mesh.position.z - aiZ) < 12)
      );
      if (safe.length > 0) aiLane = safe[Math.floor(Math.random() * safe.length)];
    }
    if (clippedObstacle) {
      aiZ += 3.2 * dt * 10;
      particles.burst(scratchPos.set(aiX, 1.1, aiZ), 0xf43f5e, 6, 5, 6, 0.7);
    }
    aiX += (LANES[aiLane] - aiX) * Math.min(1, dt * (6.5 + ds.aiSkill * 5));
    aiZ += (boostTimer > 0 ? 7.5 : -0.65 * ds.aiSkill) * dt;
    if (aiZ > 4) {
      aiOvertakes += 1;
      score += 120;
      aiZ = -24;
      vexoraSfx.coin();
      particles.burst(scratchPos.set(aiX, 1.2, 0), 0xfacc15, 16, 8, 8);
      callbacks.onStatus?.(`AI Drone Overtaken! (+120) • Streak x${aiOvertakes}`);
    } else if (aiZ < -24) {
      aiZ = -24;
    }
    aiGroup.position.set(aiX, 1.15 + Math.sin(performance.now() * 0.008) * 0.2, aiZ);
    aiRing.rotation.z += dt * 4;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnRow();
      spawnTimer = Math.max(0.36, (1.15 - (speed - 22) * 0.022) / ds.spawnRate);
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.mesh.position.z += activeSpeed * dt;
      if (o.kind === 'orb') o.mesh.rotation.y += dt * 3.5;

      if (Math.abs(o.mesh.position.z) < 0.95 && Math.abs(o.mesh.position.x - playerX) < 1.05) {
        if (o.kind === 'orb' && !o.collected) {
          o.collected = true;
          o.mesh.visible = false;
          mult = Math.min(8, mult + 1);
          score += 50 * mult;
          vexoraSfx.coin();
          particles.burst(o.mesh.position, 0x38bdf8, 12, 7, 10);
          callbacks.onStatus?.(`Multiplier ${mult}x • Shields: ${shields} • AI Overtakes: ${aiOvertakes}`);
        } else if (o.kind === 'tall' || (o.kind === 'low' && playerY < 0.92)) {
          if (boostTimer > 0) {
            o.mesh.visible = false;
            score += 40;
            vexoraSfx.hit();
            particles.burst(o.mesh.position, 0xfacc15, 14, 10, 12);
            stage.triggerShake(0.22);
          } else if (shields > 1) {
            shields -= 1;
            o.mesh.visible = false;
            vexoraSfx.hit();
            particles.burst(playerGroup.position, 0x38bdf8, 16, 9, 10);
            stage.triggerShake(0.35);
            callbacks.onStatus?.(`Aegis Shield Absorbed Hit! Shields left: ${shields}`);
          } else {
            gameOver = true;
            vexoraSfx.explosion();
            particles.burst(playerGroup.position, 0xf43f5e, 24, 12, 12);
            stage.triggerShake(0.5);
            const finalScore = Math.floor(score);
            const summary = callbacks.onGameOver(
              finalScore,
              aiOvertakes >= 2,
              `AI Pace Drones Overtaken: ${aiOvertakes} (${ds.label})`
            );
            stage.showGameOver('Neon Run Complete!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
            break;
          }
        }
      }
      if (o.mesh.position.z > 12) {
        scene.remove(o.mesh);
        obstacles.splice(i, 1);
      }
    }

    stage.hudTopEl.innerHTML = `
      <span>⚡ ${mult}x</span>
      <span>🛡️ ${shields}</span>
      <span>🤖 Overtakes: ${aiOvertakes}</span>
      <span>${boostTimer > 0 ? '🔥 BOOST' : boostCd > 0 ? `CD ${boostCd.toFixed(1)}s` : 'SHIFT: BOOST'}</span>
    `;
    baseCamPos.x = playerX * 0.28;
    stage.applyShake(baseCamPos, dt);
  };

  reset();

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    const dt = Math.min(0.05, timer.getDelta());
    step(dt);
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  return {
    restart: reset,
    getScore: () => Math.floor(score),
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
      const nextMat = createPlayerPbrMaterial(skin, 0x00f0ff, 0x0284c7);
      applySkinToTargets(playerModel.skinTargets, nextMat);
      playerBodyMat.dispose();
      playerBodyMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      clearObstacles();
      railGeo.dispose();
      stripGeo.dispose();
      railMat.dispose();
      neonMat.dispose();
      archPostGeo.dispose();
      archTopGeo.dispose();
      archMat.dispose();
      archGlowMat.dispose();
      lowBarGeo.dispose();
      tallBarGeo.dispose();
      orbGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #3 SKY HOPPER 3D — Sunlit PBR Sky Islands + AI Rival Climber
// ============================================================================
export function createSkyHopper3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'sky',
    fov: 58,
    quality: callbacks.quality,
    fogDensity: 0.011,
    shadowArea: 18,
  });
  const { renderer, scene, camera, particles } = stage;

  const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, metalness: 0.02 });
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const cm = new THREE.Mesh(cloudGeo, cloudMat);
    cm.scale.set(3.2 + Math.random() * 4, 1.1, 2.2 + Math.random() * 2);
    cm.position.set((Math.random() - 0.5) * 26, i * 4.5, -10 - Math.random() * 14);
    cm.userData.sharedGeo = true;
    cm.userData.sharedMat = true;
    scene.add(cm);
    clouds.push(cm);
  }

  // Player realistic Jetpack Sky-Jumper Mech
  let playerMat = createPlayerPbrMaterial(skin, 0x22d3ee, 0x0284c7);
  const playerModel = buildSkyJumperModel(playerMat, false);
  const playerGroup = playerModel.group;
  scene.add(playerGroup);

  // AI Rival Crimson Sky-Bot
  const aiBotMat = cachedStdMat('sh_aibot', {
    color: 0xf43f5e,
    emissive: 0xbe123c,
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.16,
  });
  const aiBotModel = buildSkyJumperModel(aiBotMat, true);
  const aiBot = aiBotModel.group;
  scene.add(aiBot);

  // Shared platform & gem geometries/materials (zero per-platform allocation!)
  const platGeo = new THREE.BoxGeometry(2.7, 0.44, 2.1);
  const gemGeo = new THREE.OctahedronGeometry(0.4, 0);
  const platNormalMat = cachedStdMat('sh_plat_n', { color: 0x6366f1, emissive: 0x4f46e5, emissiveIntensity: 0.22, roughness: 0.18, metalness: 0.72 });
  const platMovingMat = cachedStdMat('sh_plat_m', { color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.72 });
  const platSpringMat = cachedStdMat('sh_plat_s', { color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.16, metalness: 0.82 });
  const gemMat = cachedStdMat('sh_gem', { color: 0xfde047, emissive: 0xeab308, emissiveIntensity: 0.85, metalness: 0.9, roughness: 0.1 });

  interface Platform {
    mesh: THREE.Mesh;
    kind: 'normal' | 'spring' | 'moving';
    baseX: number;
    phase: number;
    gem?: THREE.Mesh;
  }

  let platforms: Platform[] = [];
  let px = 0;
  let py = 1.6;
  let vx = 0;
  let vy = 0;
  let maxH = 0;
  let bonus = 0;
  let aiY = 2;
  let aiX = 2.5;
  let highestY = 0;
  let score = 0;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();
  const baseCamPos = new THREE.Vector3(0, 4, 11.5);
  const scratchPos = new THREE.Vector3();

  const clearPlatforms = () => {
    for (const p of platforms) {
      scene.remove(p.mesh);
      if (p.gem) scene.remove(p.gem);
    }
    platforms = [];
  };

  const spawnPlatform = (y: number, forceCenter = false) => {
    const roll = Math.random();
    const kind: Platform['kind'] = forceCenter
      ? 'normal'
      : roll < 0.2
      ? 'spring'
      : roll < 0.48
      ? 'moving'
      : 'normal';
    const baseX = forceCenter ? 0 : (Math.random() - 0.5) * 9.2;
    const mat = kind === 'spring' ? platSpringMat : kind === 'moving' ? platMovingMat : platNormalMat;
    const mesh = new THREE.Mesh(platGeo, mat);
    mesh.userData.sharedGeo = true;
    mesh.userData.sharedMat = true;
    mesh.position.set(baseX, y, 0);
    scene.add(mesh);

    let gem: THREE.Mesh | undefined;
    if (!forceCenter && Math.random() < 0.42) {
      gem = new THREE.Mesh(gemGeo, gemMat);
      gem.userData.sharedGeo = true;
      gem.userData.sharedMat = true;
      gem.position.set(baseX, y + 1.05, 0);
      scene.add(gem);
    }
    platforms.push({ mesh, kind, baseX, phase: Math.random() * Math.PI * 2, gem });
  };

  const reset = () => {
    clearPlatforms();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    px = 0;
    py = 1.6;
    vx = 0;
    vy = 11.2;
    maxH = 0;
    bonus = 0;
    aiY = 2.5;
    aiX = 2.6;
    highestY = 0;
    score = 0;
    gameOver = false;
    spawnPlatform(0, true);
    for (let i = 1; i <= 18; i++) {
      highestY = i * 2.25;
      spawnPlatform(highestY);
    }
    setMobileGamepad({ dpad: 'arrows', a: { label: 'Boost', key: 'Space' } });
    callbacks.onScore(0);
    callbacks.onStatus?.('Bounce up the 3D Sky Tower & outclimb the AI Sky-Bot!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'arrows', a: { label: 'Boost', key: 'Space' } });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      togglePause();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space' && !paused) {
      e.preventDefault();
      if (gameOver) reset();
      else if (vy < 4) {
        vy = 10.5;
        vexoraSfx.jump();
      }
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let dragging = false;
  const onPointerMove = (e: PointerEvent) => {
    if (!dragging || gameOver || paused) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const norm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    px = THREE.MathUtils.clamp(norm * 5.8, -5.8, 5.8);
  };
  const onPointerDown = (e: PointerEvent) => {
    dragging = true;
    onPointerMove(e);
  };
  const onPointerUp = () => {
    dragging = false;
  };
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    const steerSpd = hasOverclock ? 12.0 : 10.6;
    const move =
      (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
      (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    vx = move * steerSpd;
    px += vx * dt;
    if (px < -6.2) px = 6.2;
    if (px > 6.2) px = -6.2;

    const prevY = py;
    vy -= 22.5 * dt;
    py += vy * dt;

    for (let i = platforms.length - 1; i >= 0; i--) {
      const p = platforms[i];
      if (p.mesh.position.y < maxH - 15) {
        scene.remove(p.mesh);
        if (p.gem) scene.remove(p.gem);
        platforms.splice(i, 1);
        continue;
      }
      if (p.kind === 'moving') {
        p.phase += dt * 1.9 * ds.speed;
        p.mesh.position.x = p.baseX + Math.sin(p.phase) * 2.3;
        if (p.gem) p.gem.position.x = p.mesh.position.x;
      }
      if (p.gem && p.gem.visible) {
        p.gem.rotation.y += dt * 3;
        if (Math.hypot(px - p.gem.position.x, py - p.gem.position.y) < 1.05) {
          p.gem.visible = false;
          bonus += 45;
          vexoraSfx.coin();
          particles.burst(p.gem.position, 0xfacc15, 12, 6, 8);
        }
      }
      if (
        vy < 0 &&
        prevY >= p.mesh.position.y + 0.3 &&
        py <= p.mesh.position.y + 0.88 &&
        Math.abs(px - p.mesh.position.x) < 1.55
      ) {
        vy = p.kind === 'spring' ? 19.2 : 12.6;
        if (p.kind === 'spring') {
          vexoraSfx.launch();
          particles.burst(scratchPos.set(px, p.mesh.position.y + 0.3, 0), 0xfacc15, 16, 8, 10);
          callbacks.onStatus?.('GOLDEN SPRING BOOST! +3x Jump Height');
        } else {
          vexoraSfx.jump();
          particles.burst(scratchPos.set(px, p.mesh.position.y + 0.3, 0), 0x38bdf8, 8, 4, 10, 0.7);
        }
      }
    }

    const aiPause = Math.sin(performance.now() * 0.0011) < -0.55 ? 0.35 : 1.0;
    aiY += dt * (1.35 + ds.aiSkill * 1.45) * aiPause;
    aiX = Math.sin(performance.now() * 0.0022) * 4.4;
    aiBot.position.set(aiX, aiY + Math.abs(Math.sin(performance.now() * 0.006)) * 1.2, -0.6);
    aiBot.rotation.y += dt * 2.5;

    if (py > maxH) {
      maxH = py;
      while (highestY < maxH + 24) {
        highestY += 2.25;
        spawnPlatform(highestY);
      }
    }
    score = Math.floor(maxH * 12) + bonus;
    callbacks.onScore(score);

    playerGroup.position.set(px, py, 0);
    playerGroup.scale.set(vy > 4 ? 0.92 : 1.05, vy > 4 ? 1.12 : 0.94, 1);

    baseCamPos.y = Math.max(4, maxH + 2.2);
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(0, Math.max(2, maxH + 0.8), 0);
    stage.dirLight.position.set(10, baseCamPos.y + 14, 12);
    stage.dirLight.target.position.set(0, maxH, 0);
    stage.dirLight.target.updateMatrixWorld();

    for (const c of clouds) {
      if (c.position.y < maxH - 18) c.position.y += 63;
    }

    const aheadOfAi = maxH >= aiY;
    stage.hudTopEl.innerHTML = `
      <span>⛰️ ${Math.floor(maxH)}m</span>
      <span>🤖 AI: ${Math.floor(aiY)}m (${aheadOfAi ? 'LEAD' : 'CHASE'})</span>
      <span>💎 +${bonus}</span>
    `;

    if (py < maxH - 10.5) {
      gameOver = true;
      vexoraSfx.lose();
      const summary = callbacks.onGameOver(
        score,
        aheadOfAi && maxH > 20,
        aheadOfAi ? `Outclimbed AI Sky-Bot by ${Math.floor(maxH - aiY)}m!` : `AI Sky-Bot reached ${Math.floor(aiY)}m.`
      );
      stage.showGameOver('Sky Climb Complete!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }
  };

  reset();

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    const dt = Math.min(0.05, timer.getDelta());
    step(dt);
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
      const nextMat = createPlayerPbrMaterial(skin, 0x22d3ee, 0x0284c7);
      applySkinToTargets(playerModel.skinTargets, nextMat);
      playerMat.dispose();
      playerMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      clearPlatforms();
      cloudGeo.dispose();
      cloudMat.dispose();
      platGeo.dispose();
      gemGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #4 ORBITAL BLASTER 3D — Deep-Space PBR Starfighter vs AI Squadrons
// ============================================================================
export function createOrbitalBlaster3D(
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
    fov: 60,
    quality: callbacks.quality,
    fogDensity: 0.009,
    shadowArea: 22,
  });
  const { renderer, scene, camera, particles } = stage;

  // Lightweight starfield (260 points instead of 900)
  const STAR_COUNT = 260;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 90;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 60;
    starPos[i * 3 + 2] = -Math.random() * 140;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.35 }));
  scene.add(stars);

  // Realistic Twin-Engine Starfighter
  let shipMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
  const shipModel = buildStarfighterModel(shipMat, { scale: 0.94 });
  const ship = shipModel.group;
  scene.add(ship);

  const baseCamPos = new THREE.Vector3(0, 2.5, 8.8);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, -24);

  interface Bolt {
    mesh: THREE.Mesh;
    fromEnemy?: boolean;
    vx: number;
    vy: number;
    vz: number;
  }
  interface Enemy {
    obj: THREE.Object3D;
    kind: 'drone' | 'crystal' | 'shield';
    hp: number;
    vx: number;
    fireCd: number;
  }

  let bolts: Bolt[] = [];
  let enemies: Enemy[] = [];
  let sx = 0;
  let sy = 0;
  let hull = 3;
  let score = 0;
  let wave = 1;
  let fireCd = 0;
  let spawnCd = 0;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();
  const scratchDir = new THREE.Vector3();

  const clearAll = () => {
    for (const b of bolts) scene.remove(b.mesh);
    for (const e of enemies) scene.remove(e.obj);
    bolts = [];
    enemies = [];
  };

  // Shared bolt & enemy geometries/materials (zero per-spawn allocation!)
  const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.5, 6);
  boltGeo.rotateX(Math.PI / 2);
  const playerBoltMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const enemyBoltMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const shieldGeo = new THREE.OctahedronGeometry(0.62, 0);
  const crystalGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const shieldMat = cachedStdMat('ob_shield', { color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.55, metalness: 0.8, roughness: 0.18 });
  const crystalMat = cachedStdMat('ob_crystal', { color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45, metalness: 0.78, roughness: 0.2 });
  const droneMat = cachedStdMat('ob_drone', { color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.5, metalness: 0.82, roughness: 0.18 });

  const fire = () => {
    if (paused || gameOver || fireCd > 0) return;
    fireCd = hasOverclock ? 0.13 : 0.18;
    vexoraSfx.laser();
    for (const ox of [-1.25, 1.25]) {
      const m = new THREE.Mesh(boltGeo, playerBoltMat);
      m.userData.sharedGeo = true;
      m.userData.sharedMat = true;
      m.position.set(sx + ox, sy, -0.8);
      scene.add(m);
      bolts.push({ mesh: m, vx: 0, vy: 0, vz: -72 });
    }
  };

  const spawnEnemy = () => {
    const ds = difficultyScalar(diff);
    const roll = Math.random();
    const kind: Enemy['kind'] = roll < 0.12 ? 'shield' : roll < 0.48 ? 'crystal' : 'drone';
    let obj: THREE.Object3D;
    if (kind === 'drone') {
      const dm = buildStarfighterModel(droneMat, { enemy: true, scale: 0.72 });
      dm.group.rotation.y = Math.PI;
      obj = dm.group;
    } else {
      const m = new THREE.Mesh(kind === 'shield' ? shieldGeo : crystalGeo, kind === 'shield' ? shieldMat : crystalMat);
      m.userData.sharedGeo = true;
      m.userData.sharedMat = true;
      obj = m;
    }
    obj.position.set((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 6.5, -85);
    scene.add(obj);
    enemies.push({
      obj,
      kind,
      hp: kind === 'crystal' ? 2 : 1,
      vx: (Math.random() - 0.5) * 3.5 * ds.aiSkill,
      fireCd: 1.2 + Math.random() * 1.4,
    });
  };

  const reset = () => {
    clearAll();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    sx = 0;
    sy = 0;
    hull = hasShieldUpg ? 4 : 3;
    score = 0;
    wave = 1;
    fireCd = 0;
    spawnCd = 0.5;
    gameOver = false;
    ship.position.set(0, 0, 0);
    setMobileGamepad({ dpad: 'wasd', a: { label: 'Fire', key: 'Space' } });
    callbacks.onScore(0);
    callbacks.onStatus?.(`Hull: ${hull} • Blast AI Fighter Squadrons!`);
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'wasd', a: { label: 'Fire', key: 'Space' } });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      togglePause();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      if (gameOver) reset();
      else fire();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let pointerDown = false;
  const onPointerMove = (e: PointerEvent) => {
    if (gameOver || paused) return;
    if (!pointerDown && e.pointerType === 'touch') return;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    sx = THREE.MathUtils.clamp(nx * 5.8, -5.8, 5.8);
    sy = THREE.MathUtils.clamp(ny * 3.4, -3.4, 3.4);
  };
  const onPointerDown = (e: PointerEvent) => {
    pointerDown = true;
    onPointerMove(e);
    fire();
  };
  const onPointerUp = () => {
    pointerDown = false;
  };
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    const spd = hasOverclock ? 11.2 : 9.4;
    const mx =
      (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
      (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    const my =
      (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) -
      (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
    sx = THREE.MathUtils.clamp(sx + mx * spd * dt, -5.8, 5.8);
    sy = THREE.MathUtils.clamp(sy + my * spd * dt, -3.4, 3.4);
    ship.position.set(sx, sy, 0);
    ship.rotation.z = -mx * 0.38;
    ship.rotation.x = my * 0.22;

    fireCd = Math.max(0, fireCd - dt);
    if (keys.has('Space') || pointerDown) fire();

    const arr = starGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < STAR_COUNT; i++) {
      arr[i * 3 + 2] += 26 * dt;
      if (arr[i * 3 + 2] > 5) arr[i * 3 + 2] = -135;
    }
    starGeo.attributes.position.needsUpdate = true;

    wave = 1 + Math.floor(score / 400);
    spawnCd -= dt;
    if (spawnCd <= 0) {
      spawnEnemy();
      spawnCd = Math.max(0.42, (1.02 - wave * 0.04) / ds.spawnRate);
    }

    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.fromEnemy && b.mesh.position.distanceTo(ship.position) < 1.1) {
        scene.remove(b.mesh);
        bolts.splice(i, 1);
        hull -= 1;
        vexoraSfx.hit();
        stage.triggerShake(0.35);
        particles.burst(ship.position, 0xf43f5e, 14, 8, 2);
        if (hull <= 0) {
          gameOver = true;
          vexoraSfx.explosion();
          const summary = callbacks.onGameOver(score, wave >= 3, `Survived to Wave ${wave} (${ds.label} AI)`);
          stage.showGameOver('Starfighter Down!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
        }
        continue;
      }
      if (b.mesh.position.z < -95 || b.mesh.position.z > 12) {
        scene.remove(b.mesh);
        bolts.splice(i, 1);
      }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.obj.position.z += (19 + wave * 1.6) * ds.speed * dt;
      if (e.kind === 'drone') {
        const dx = sx - e.obj.position.x;
        e.obj.position.x += (e.vx + Math.sign(dx) * 1.4 * ds.aiSkill) * dt;
        e.fireCd -= dt;
        if (e.fireCd <= 0 && e.obj.position.z > -55 && e.obj.position.z < -12) {
          e.fireCd = Math.max(1.6, 2.4 / Math.max(0.35, ds.aiSkill));
          const m = new THREE.Mesh(boltGeo, enemyBoltMat);
          m.userData.sharedGeo = true;
          m.userData.sharedMat = true;
          m.position.copy(e.obj.position);
          scene.add(m);
          const aimSpread = (1 - ds.aiSkill) * 0.32 + 0.06;
          scratchDir
            .copy(ship.position)
            .sub(e.obj.position)
            .normalize();
          scratchDir.x += (Math.random() - 0.5) * aimSpread;
          scratchDir.y += (Math.random() - 0.5) * aimSpread;
          scratchDir.normalize();
          const boltSpd = 18 + ds.aiSkill * 6;
          bolts.push({
            mesh: m,
            fromEnemy: true,
            vx: scratchDir.x * boltSpd,
            vy: scratchDir.y * boltSpd,
            vz: scratchDir.z * boltSpd,
          });
        }
      } else {
        e.obj.rotation.x += dt * 2.2;
        e.obj.rotation.y += dt * 1.8;
      }

      let hit = false;
      for (let j = bolts.length - 1; j >= 0; j--) {
        const b = bolts[j];
        if (b.fromEnemy) continue;
        if (b.mesh.position.distanceTo(e.obj.position) < 1.35) {
          scene.remove(b.mesh);
          bolts.splice(j, 1);
          e.hp -= 1;
          if (e.hp <= 0) {
            hit = true;
            score += e.kind === 'crystal' ? 60 : e.kind === 'drone' ? 40 : 25;
            callbacks.onScore(score);
            vexoraSfx.explosion();
            particles.burst(e.obj.position, e.kind === 'crystal' ? 0xf59e0b : 0xf43f5e, 16, 9, 2);
          } else {
            vexoraSfx.hit();
          }
          break;
        }
      }
      if (hit) {
        scene.remove(e.obj);
        enemies.splice(i, 1);
        continue;
      }

      if (e.obj.position.distanceTo(ship.position) < 1.35) {
        if (e.kind === 'shield') {
          hull = Math.min(5, hull + 1);
          vexoraSfx.coin();
          particles.burst(ship.position, 0x22c55e, 12, 7, 2);
        } else {
          hull -= 1;
          vexoraSfx.hit();
          stage.triggerShake(0.35);
          particles.burst(ship.position, 0xf43f5e, 16, 9, 2);
        }
        scene.remove(e.obj);
        enemies.splice(i, 1);
        if (hull <= 0) {
          gameOver = true;
          vexoraSfx.explosion();
          const summary = callbacks.onGameOver(score, wave >= 3, `Cleared ${wave} AI Waves`);
          stage.showGameOver('Orbital Mission Complete!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          break;
        }
        continue;
      }

      if (e.obj.position.z > 10) {
        scene.remove(e.obj);
        enemies.splice(i, 1);
      }
    }

    stage.hudTopEl.innerHTML = `
      <span>🛡️ Hull: ${'♥'.repeat(Math.max(0, hull))}</span>
      <span>🌊 Wave ${wave}</span>
      <span>🤖 ${ds.label} AI</span>
    `;
    baseCamPos.x = sx * 0.25;
    baseCamPos.y = 2.5 + sy * 0.2;
    stage.applyShake(baseCamPos, dt);
  };

  reset();

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    const dt = Math.min(0.05, timer.getDelta());
    step(dt);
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
      const nextMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
      applySkinToTargets(shipModel.skinTargets, nextMat);
      shipMat.dispose();
      shipMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      clearAll();
      boltGeo.dispose();
      playerBoltMat.dispose();
      enemyBoltMat.dispose();
      shieldGeo.dispose();
      crystalGeo.dispose();
      stage.dispose();
    },
  };
}
