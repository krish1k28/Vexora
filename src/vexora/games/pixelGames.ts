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
  buildAlienInvaderModel,
  buildDefenseTurretModel,
  buildDungeonKnightModel,
  buildMagneticPaddleModel,
  buildTreasureChestModel,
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
// #5 PIXEL DUNGEON DASH 3D — Torchlit 3D Voxel Vaults + Chasing AI Sentinels
// ============================================================================
export function createPixelDungeonDash(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'dungeon',
    fov: 50,
    quality: callbacks.quality,
    fogDensity: 0.015,
    shadowArea: 18,
  });
  const { renderer, scene, camera, particles } = stage;

  const ARENA_W = 18;
  const ARENA_H = 12;

  const floorTex = getPbrTexture('stone_dungeon', 6, 4);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_W, ARENA_H),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.15 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ map: floorTex, color: 0x64748b, roughness: 0.8 });
  const borderSpecs: [number, number, number, number][] = [
    [0, -ARENA_H / 2 - 0.3, ARENA_W + 1.2, 0.6],
    [0, ARENA_H / 2 + 0.3, ARENA_W + 1.2, 0.6],
    [-ARENA_W / 2 - 0.3, 0, 0.6, ARENA_H],
    [ARENA_W / 2 + 0.3, 0, 0.6, ARENA_H],
  ];
  for (const [x, z, w, d] of borderSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.5, d), wallMat);
    wall.position.set(x, 0.75, z);
    wall.userData.sharedMat = true;
    scene.add(wall);
  }

  // Animated emissive corner torch sconces (0 extra PointLights = huge GPU speedup!)
  const flames: THREE.Mesh[] = [];
  const sconceGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.75, 6);
  const sconceMat = cachedStdMat('dd_sconce', { color: 0x334155, metalness: 0.8, roughness: 0.35 });
  const flameGeo = new THREE.ConeGeometry(0.24, 0.6, 6);
  const flameMat = cachedBasicMat('dd_flame', { color: 0xfacc15 });
  for (const [tx, tz] of [[-8.2, -5.2], [8.2, -5.2], [-8.2, 5.2], [8.2, 5.2]]) {
    const sconce = new THREE.Mesh(sconceGeo, sconceMat);
    sconce.position.set(tx, 1.4, tz);
    sconce.userData.sharedGeo = true;
    sconce.userData.sharedMat = true;
    scene.add(sconce);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(tx, 1.98, tz);
    flame.userData.sharedGeo = true;
    flame.userData.sharedMat = true;
    scene.add(flame);
    flames.push(flame);
  }

  // Player Armored Dungeon Knight
  let heroMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
  const heroModel = buildDungeonKnightModel(heroMat, false);
  const hero = heroModel.group;
  scene.add(hero);

  // Shared dungeon pillar & monster resources (zero per-floor allocation!)
  const pillarGeo = new THREE.BoxGeometry(1.4, 2.2, 1.4);
  const slimeGeo = new THREE.SphereGeometry(0.55, 12, 10);
  const slimeEyeGeo = new THREE.SphereGeometry(0.1, 6, 6);
  const slimeMat = cachedStdMat('dd_slime', {
    color: 0x22c55e,
    emissive: 0x15803d,
    emissiveIntensity: 0.48,
    metalness: 0.25,
    roughness: 0.2,
  });
  const slimeEyeMat = cachedBasicMat('dd_seye', { color: 0xfef08a });
  const sentinelMat = cachedStdMat('dd_sent', {
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 0.45,
    metalness: 0.8,
    roughness: 0.22,
  });

  const portalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.14, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.4 })
  );
  portalRing.position.set(7.2, 1.0, -4.2);
  scene.add(portalRing);

  const baseCamPos = new THREE.Vector3(0, 14.5, 11.5);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0.5);

  interface Pillar { mesh: THREE.Mesh; x: number; z: number; r: number }
  interface Chest { obj: THREE.Group; x: number; z: number; taken: boolean }
  interface Monster { obj: THREE.Object3D; x: number; z: number; vx: number; vz: number; kind: 'slime' | 'sentinel' }

  let pillars: Pillar[] = [];
  let chests: Chest[] = [];
  let monsters: Monster[] = [];
  let floorNum = 1;
  let score = 0;
  let hp = 3;
  let px = -7;
  let pz = 4;
  let dashTimer = 0;
  let dashCd = 0;
  let invuln = 0;
  let portalOpen = false;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();
  const scratchPos = new THREE.Vector3();

  const clearFloor = () => {
    for (const p of pillars) scene.remove(p.mesh);
    for (const c of chests) scene.remove(c.obj);
    for (const m of monsters) scene.remove(m.obj);
    pillars = [];
    chests = [];
    monsters = [];
  };

  const buildFloor = (lvl: number) => {
    clearFloor();
    px = -7.2;
    pz = 4.2;
    portalOpen = false;
    portalRing.visible = false;

    const pillarCoords = [[-3.5, -1.5], [3.5, 1.5], [0, -3.2], [0, 2.8], [-4.2, 2.8], [4.2, -2.5]];
    for (const [x, z] of pillarCoords) {
      const mesh = new THREE.Mesh(pillarGeo, wallMat);
      mesh.position.set(x, 1.1, z);
      mesh.userData.sharedGeo = true;
      mesh.userData.sharedMat = true;
      scene.add(mesh);
      pillars.push({ mesh, x, z, r: 0.95 });
    }

    const chestCount = 5 + Math.min(5, lvl);
    for (let i = 0; i < chestCount; i++) {
      const cx = (Math.random() - 0.5) * (ARENA_W - 3.5);
      const cz = (Math.random() - 0.5) * (ARENA_H - 3);
      if (Math.hypot(cx - px, cz - pz) < 3) continue;
      const obj = buildTreasureChestModel();
      obj.position.set(cx, 0.24, cz);
      scene.add(obj);
      chests.push({ obj, x: cx, z: cz, taken: false });
    }

    const ds = difficultyScalar(diff);
    const mCount = 3 + lvl;
    for (let i = 0; i < mCount; i++) {
      const isSentinel = i % 2 === 1;
      const mx = (Math.random() - 0.2) * (ARENA_W - 4);
      const mz = (Math.random() - 0.5) * (ARENA_H - 3);
      let obj: THREE.Object3D;
      if (isSentinel) {
        const sm = buildDungeonKnightModel(sentinelMat, true);
        sm.group.scale.setScalar(0.88);
        obj = sm.group;
      } else {
        const sg = new THREE.Group();
        const body = new THREE.Mesh(slimeGeo, slimeMat);
        body.scale.set(1.05, 0.78, 1.05);
        body.position.y = 0.42;
        body.userData.sharedGeo = true;
        body.userData.sharedMat = true;
        const eyeL = new THREE.Mesh(slimeEyeGeo, slimeEyeMat);
        eyeL.position.set(-0.18, 0.52, 0.46);
        eyeL.userData.sharedGeo = true;
        eyeL.userData.sharedMat = true;
        const eyeR = new THREE.Mesh(slimeEyeGeo, slimeEyeMat);
        eyeR.position.set(0.18, 0.52, 0.46);
        eyeR.userData.sharedGeo = true;
        eyeR.userData.sharedMat = true;
        sg.add(body, eyeL, eyeR);
        obj = sg;
      }
      obj.position.set(mx, 0, mz);
      scene.add(obj);
      const ang = Math.random() * Math.PI * 2;
      const spd = (isSentinel ? 3.2 : 2.3) * ds.speed;
      monsters.push({ obj, x: mx, z: mz, vx: Math.cos(ang) * spd, vz: Math.sin(ang) * spd, kind: isSentinel ? 'sentinel' : 'slime' });
    }
  };

  const triggerDash = () => {
    if (paused || gameOver || dashCd > 0) return;
    dashTimer = 0.24;
    dashCd = hasOverclock ? 0.9 : 1.3;
    vexoraSfx.jump();
    particles.burst(scratchPos.set(hero.position.x, hero.position.y + 0.6, hero.position.z), 0x38bdf8, 10, 6, 8);
  };

  const touchCtrl = mountTouchThumbstickOverlay(container, {
    hints: { up: '▲', down: '▼', left: '◀', right: '▶' },
    buttons: [{ id: 'dash', label: '⚡ DASH', tone: 'cyan', onDown: () => triggerDash() }],
  });

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    floorNum = 1;
    score = 0;
    hp = hasShieldUpg ? 4 : 3;
    dashTimer = 0;
    dashCd = 0;
    invuln = 0;
    gameOver = false;
    buildFloor(1);
    setMobileGamepad(null);
    touchCtrl.setVisible(true);
    callbacks.onScore(0);
    callbacks.onStatus?.('Floor 1 • Loot all gold chests to open the 3D Exit Portal!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(null);
    touchCtrl.setVisible(!paused);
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
      else triggerDash();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const step = (dt: number) => {
    particles.update(dt);
    const t = performance.now() * 0.008;
    for (let i = 0; i < flames.length; i++) {
      const s = 0.88 + Math.sin(t * 1.4 + i * 1.9) * 0.16;
      flames[i].scale.set(1, s, 1);
    }
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    dashTimer = Math.max(0, dashTimer - dt);
    dashCd = Math.max(0, dashCd - dt);
    invuln = Math.max(0, invuln - dt);

    let mx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    let mz = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    if (mx === 0 && mz === 0 && touchCtrl.state.active && touchCtrl.state.mag > 0.14) {
      mx = touchCtrl.state.x;
      mz = touchCtrl.state.y;
    }
    const len = Math.hypot(mx, mz);
    if (len > 0) {
      mx /= len;
      mz /= len;
      hero.rotation.y = Math.atan2(mx, mz);
    }
    const moveSpd = (dashTimer > 0 ? 14.5 : hasOverclock ? 7.2 : 6.2);
    let nx = THREE.MathUtils.clamp(px + mx * moveSpd * dt, -ARENA_W / 2 + 0.7, ARENA_W / 2 - 0.7);
    let nz = THREE.MathUtils.clamp(pz + mz * moveSpd * dt, -ARENA_H / 2 + 0.7, ARENA_H / 2 - 0.7);
    for (const p of pillars) {
      if (Math.hypot(nx - p.x, nz - p.z) < p.r + 0.45) {
        nx = px;
        nz = pz;
        break;
      }
    }
    px = nx;
    pz = nz;
    hero.position.set(px, dashTimer > 0 ? 0.3 : 0, pz);
    hero.visible = invuln <= 0 || Math.floor(invuln * 16) % 2 === 0;

    let remaining = 0;
    for (const c of chests) {
      if (c.taken) continue;
      c.obj.rotation.y += dt * 1.6;
      if (Math.hypot(px - c.x, pz - c.z) < 1.05) {
        c.taken = true;
        c.obj.visible = false;
        score += 50 * floorNum;
        callbacks.onScore(score);
        vexoraSfx.coin();
        particles.burst(c.obj.position, 0xfacc15, 14, 7, 10);
      } else {
        remaining++;
      }
    }
    if (remaining === 0 && !portalOpen) {
      portalOpen = true;
      portalRing.visible = true;
      vexoraSfx.win();
      callbacks.onStatus?.(`Portal Ignited! Reach the green 3D portal for Floor ${floorNum + 1}!`);
    }
    if (portalOpen) {
      portalRing.rotation.y += dt * 3;
      if (Math.hypot(px - portalRing.position.x, pz - portalRing.position.z) < 1.3) {
        floorNum += 1;
        score += 150;
        callbacks.onScore(score);
        vexoraSfx.launch();
        buildFloor(floorNum);
        callbacks.onStatus?.(`Floor ${floorNum} • Deeper Vault & Smarter AI Sentinels!`);
      }
    }

    for (const m of monsters) {
      const distToPlayer = Math.hypot(px - m.x, pz - m.z);
      if (distToPlayer < 4.5 * ds.aiSkill + 1.8) {
        const chaseSpd = (m.kind === 'sentinel' ? 3.1 : 2.1) * ds.speed;
        const targetVx = ((px - m.x) / Math.max(0.1, distToPlayer)) * chaseSpd;
        const targetVz = ((pz - m.z) / Math.max(0.1, distToPlayer)) * chaseSpd;
        const turnRate = Math.min(1, dt * (2.2 + ds.aiSkill * 3.0));
        m.vx += (targetVx - m.vx) * turnRate;
        m.vz += (targetVz - m.vz) * turnRate;
      }
      const nextMx = m.x + m.vx * dt;
      const nextMz = m.z + m.vz * dt;
      const hitPillar = pillars.some((p) => Math.hypot(nextMx - p.x, nextMz - p.z) < p.r + 0.42);
      if (hitPillar) {
        m.vx *= -0.85;
        m.vz *= -0.85;
      } else {
        m.x = nextMx;
        m.z = nextMz;
      }
      if (m.x < -ARENA_W / 2 + 0.7 || m.x > ARENA_W / 2 - 0.7) m.vx *= -1;
      if (m.z < -ARENA_H / 2 + 0.7 || m.z > ARENA_H / 2 - 0.7) m.vz *= -1;
      m.obj.position.set(m.x, Math.abs(Math.sin(t + m.x)) * 0.2, m.z);
      m.obj.rotation.y = Math.atan2(m.vx, m.vz);

      if (distToPlayer < 0.98 && dashTimer <= 0 && invuln <= 0) {
        hp -= 1;
        invuln = 1.2;
        vexoraSfx.hit();
        stage.triggerShake(0.35);
        particles.burst(scratchPos.set(hero.position.x, 0.7, hero.position.z), 0xf43f5e, 16, 8, 10);
        if (hp <= 0) {
          gameOver = true;
          touchCtrl.setVisible(false);
          vexoraSfx.lose();
          const summary = callbacks.onGameOver(score, floorNum >= 3, `Reached Dungeon Floor ${floorNum} (${ds.label} AI)`);
          stage.showGameOver('Vault Run Ended!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          break;
        }
      }
    }

    stage.hudTopEl.innerHTML = `
      <span>❤️ ${hp}</span>
      <span>🏰 Floor ${floorNum}</span>
      <span>💰 Chests: ${remaining}</span>
      <span>${dashCd > 0 ? `Dash ${dashCd.toFixed(1)}s` : 'SPACE: DASH'}</span>
    `;
    stage.applyShake(baseCamPos, dt);
  };

  reset();

  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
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
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
      applySkinToTargets(heroModel.skinTargets, nextMat);
      heroMat.dispose();
      heroMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      touchCtrl.destroy();
      clearFloor();
      sconceGeo.dispose();
      flameGeo.dispose();
      pillarGeo.dispose();
      slimeGeo.dispose();
      slimeEyeGeo.dispose();
      wallMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #6 RETRO INVADERS 3D — 3D Metallic Alien Armada + AI Commander Dives
// ============================================================================
export function createRetroInvaders(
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
    fogDensity: 0.012,
    shadowArea: 20,
  });
  const { renderer, scene, camera, particles } = stage;

  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 22),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('metal_grid', 8, 8), roughness: 0.35, metalness: 0.7 })
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.z = -1;
  deck.receiveShadow = true;
  scene.add(deck);

  // Player Heavy Twin-Barrel Orbital Defense Turret
  let turretMat = createPlayerPbrMaterial(skin, 0x22c55e, 0x15803d);
  const turretModel = buildDefenseTurretModel(turretMat);
  const turret = turretModel.group;
  scene.add(turret);

  // Classic Multi-Part Flying Saucer Mystery UFO
  const ufo = buildUfoSaucerModel(0xfacc15);
  ufo.visible = false;
  scene.add(ufo);

  // Shared bunker & shot geometries/materials (zero per-shot allocation!)
  const bunkerGeo = new THREE.BoxGeometry(2.4, 0.9, 0.8);
  const bunkerMat = cachedStdMat('ri_bunker', {
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.4,
    metalness: 0.5,
    roughness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const shotGeo = new THREE.BoxGeometry(0.18, 0.18, 0.9);
  const pShotMat = cachedBasicMat('ri_pshot', { color: 0x4ade80 });
  const eShotMat = cachedBasicMat('ri_eshot', { color: 0xf43f5e });

  const baseCamPos = new THREE.Vector3(0, 12.5, 14.5);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, -1.5);

  interface Alien { obj: THREE.Group; row: number; col: number; alive: boolean; diving?: boolean }
  interface Bunker { mesh: THREE.Mesh; hp: number }
  interface Shot { mesh: THREE.Mesh; enemy: boolean; vz: number }

  let aliens: Alien[] = [];
  let bunkers: Bunker[] = [];
  let shots: Shot[] = [];
  let px = 0;
  let lives = 3;
  let score = 0;
  let wave = 1;
  let swarmDir = 1;
  let fireCd = 0;
  let enemyFireCd = 0.9;
  let ufoTimer = 10;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();

  const clearWave = () => {
    for (const a of aliens) scene.remove(a.obj);
    for (const b of bunkers) scene.remove(b.mesh);
    for (const s of shots) scene.remove(s.mesh);
    aliens = [];
    bunkers = [];
    shots = [];
  };

  const spawnWave = () => {
    clearWave();
    const rowCols = [0xf43f5e, 0xa855f7, 0x38bdf8, 0x22c55e];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        const obj = buildAlienInvaderModel(rowCols[r], r === 0);
        obj.position.set((c - 3.5) * 1.95, 0.65, -8.5 + r * 1.55);
        scene.add(obj);
        aliens.push({ obj, row: r, col: c, alive: true });
      }
    }
    for (const bx of [-5.5, 0, 5.5]) {
      const bm = new THREE.Mesh(bunkerGeo, bunkerMat);
      bm.userData.sharedGeo = true;
      bm.userData.sharedMat = true;
      bm.position.set(bx, 0.45, 4.2);
      scene.add(bm);
      bunkers.push({ mesh: bm, hp: 5 });
    }
  };

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    px = 0;
    lives = hasShieldUpg ? 4 : 3;
    score = 0;
    wave = 1;
    swarmDir = 1;
    fireCd = 0;
    ufo.visible = false;
    ufoTimer = 8;
    gameOver = false;
    spawnWave();
    setMobileGamepad({ dpad: 'arrows', a: { label: 'Fire', key: 'Space' } });
    callbacks.onScore(0);
    callbacks.onStatus?.('Wave 1 • Defend the 3D Orbital Perimeter!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'arrows', a: { label: 'Fire', key: 'Space' } });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const firePlayer = () => {
    if (paused || gameOver || fireCd > 0) return;
    fireCd = hasOverclock ? 0.2 : 0.27;
    vexoraSfx.laser();
    const m = new THREE.Mesh(shotGeo, pShotMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    m.position.set(px, 0.55, 6.2);
    scene.add(m);
    shots.push({ mesh: m, enemy: false, vz: -26 });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (gameOver) reset();
      else firePlayer();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let touchDragging = false;
  const onPointerMove = (e: PointerEvent) => {
    if (paused || gameOver) return;
    if (e.pointerType === 'touch' && !touchDragging) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    px = THREE.MathUtils.clamp(nx * 8.5, -8.5, 8.5);
  };
  const onPointerDown = (e: PointerEvent) => {
    touchDragging = true;
    onPointerMove(e);
    firePlayer();
  };
  const onPointerUp = () => {
    touchDragging = false;
  };
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    const mx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    px = THREE.MathUtils.clamp(px + mx * (hasOverclock ? 12.5 : 10.5) * dt, -8.5, 8.5);
    turret.position.set(px, 0, 7.1);

    fireCd = Math.max(0, fireCd - dt);
    if (keys.has('Space')) firePlayer();

    ufoTimer -= dt;
    if (!ufo.visible && ufoTimer <= 0) {
      ufo.visible = true;
      ufo.position.set(-11, 1.1, -9.8);
      ufoTimer = 14;
    }
    if (ufo.visible) {
      ufo.position.x += 6.2 * dt;
      ufo.rotation.y += dt * 4;
      if (ufo.position.x > 11) ufo.visible = false;
    }

    const alive = aliens.filter((a) => a.alive);
    if (alive.length === 0) {
      wave += 1;
      score += 200;
      callbacks.onScore(score);
      vexoraSfx.win();
      spawnWave();
      callbacks.onStatus?.(`Wave ${wave} • AI Armada Speed Upgraded!`);
      return;
    }

    const swarmSpd = (1.7 + wave * 0.38 + (32 - alive.length) * 0.08) * ds.speed;
    let hitEdge = false;
    for (const a of alive) {
      if (a.diving) {
        a.obj.position.z += 5.8 * ds.speed * dt;
        a.obj.position.x += Math.sign(px - a.obj.position.x) * 2.0 * ds.aiSkill * dt;
        a.obj.rotation.z += dt * 6;
        if (Math.abs(a.obj.position.x - px) < 1.0 && Math.abs(a.obj.position.z - 7.1) < 1.0) {
          a.diving = false;
          a.obj.position.z = -8.5;
          a.obj.rotation.z = 0;
          lives -= 1;
          vexoraSfx.hit();
          stage.triggerShake(0.35);
          particles.burst(turret.position, 0xf43f5e, 16, 9, 10);
          if (lives <= 0) {
            gameOver = true;
            vexoraSfx.lose();
            const summary = callbacks.onGameOver(score, wave >= 2, `Reached Wave ${wave} (${ds.label} AI)`);
            stage.showGameOver('Defense Turret Destroyed!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
            return;
          }
        } else if (a.obj.position.z > 8.2) {
          a.diving = false;
          a.obj.position.z = -8.5;
          a.obj.rotation.z = 0;
        }
      } else {
        a.obj.position.x += swarmDir * swarmSpd * dt;
        if (Math.abs(a.obj.position.x) > 8.6) hitEdge = true;
        if (a.obj.position.z > 6.2) {
          gameOver = true;
          vexoraSfx.lose();
          const summary = callbacks.onGameOver(score, wave >= 3, `Held ${wave} Alien Waves (${ds.label} AI)`);
          stage.showGameOver('Perimeter Breached!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          return;
        }
      }
    }
    if (hitEdge) {
      swarmDir *= -1;
      for (const a of alive) if (!a.diving) a.obj.position.z += 0.55;
    }

    enemyFireCd -= dt;
    if (enemyFireCd <= 0 && alive.length > 0) {
      enemyFireCd = Math.max(0.55, (1.45 - wave * 0.07) / Math.max(0.35, ds.aiSkill));
      const shooter = alive[Math.floor(Math.random() * alive.length)];
      if (shooter.row === 0 && !shooter.diving && Math.random() < 0.18 * ds.aiSkill) {
        shooter.diving = true;
      } else {
        const m = new THREE.Mesh(shotGeo, eShotMat);
        m.userData.sharedGeo = true;
        m.userData.sharedMat = true;
        m.position.copy(shooter.obj.position);
        scene.add(m);
        shots.push({ mesh: m, enemy: true, vz: 11.5 * ds.speed });
      }
    }

    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.mesh.position.z += s.vz * dt;
      let remove = s.mesh.position.z < -12 || s.mesh.position.z > 10;

      for (const b of bunkers) {
        if (b.hp > 0 && Math.abs(s.mesh.position.x - b.mesh.position.x) < 1.3 && Math.abs(s.mesh.position.z - b.mesh.position.z) < 0.65) {
          b.hp -= 1;
          b.mesh.scale.y = Math.max(0.01, b.hp / 5);
          if (b.hp <= 0) b.mesh.visible = false;
          remove = true;
          particles.burst(s.mesh.position, 0x38bdf8, 8, 5, 10);
          break;
        }
      }

      if (!remove && !s.enemy) {
        if (ufo.visible && s.mesh.position.distanceTo(ufo.position) < 1.2) {
          ufo.visible = false;
          score += 180;
          callbacks.onScore(score);
          vexoraSfx.win();
          particles.burst(ufo.position, 0xfacc15, 20, 10, 8);
          remove = true;
        } else {
          for (const a of alive) {
            if (s.mesh.position.distanceTo(a.obj.position) < 0.95) {
              a.alive = false;
              a.obj.visible = false;
              score += (4 - a.row) * 15;
              callbacks.onScore(score);
              vexoraSfx.explosion();
              particles.burst(a.obj.position, 0xf43f5e, 12, 8, 10);
              remove = true;
              break;
            }
          }
        }
      } else if (!remove && s.enemy) {
        if (Math.abs(s.mesh.position.x - px) < 0.95 && Math.abs(s.mesh.position.z - 7.1) < 0.85) {
          lives -= 1;
          remove = true;
          vexoraSfx.hit();
          stage.triggerShake(0.35);
          particles.burst(turret.position, 0x22c55e, 16, 9, 10);
          if (lives <= 0) {
            gameOver = true;
            vexoraSfx.lose();
            const summary = callbacks.onGameOver(score, wave >= 2, `Reached Wave ${wave} (${ds.label} AI)`);
            stage.showGameOver('Defense Turret Destroyed!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          }
        }
      }

      if (remove) {
        scene.remove(s.mesh);
        shots.splice(i, 1);
      }
    }

    stage.hudTopEl.innerHTML = `
      <span>🛡️ Lives: ${'♥'.repeat(Math.max(0, lives))}</span>
      <span>🌊 Wave ${wave}</span>
      <span>👾 Left: ${alive.length}</span>
    `;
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
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x22c55e, 0x15803d);
      applySkinToTargets(turretModel.skinTargets, nextMat);
      turretMat.dispose();
      turretMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      clearWave();
      bunkerGeo.dispose();
      shotGeo.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #7 PIXEL SNAKE TURBO 3D — Reflective 3D Cyber-Arena + AI Rival Viper
// ============================================================================
export function createPixelSnakeTurbo(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'neon',
    fov: 50,
    quality: callbacks.quality,
    fogDensity: 0.012,
    shadowArea: 18,
  });
  const { renderer, scene, camera, particles } = stage;

  const GRID = 18;
  const CELL = 0.95;
  const HALF = (GRID * CELL) / 2;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(GRID * CELL + 0.6, 0.4, GRID * CELL + 0.6),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('metal_grid', 6, 6), roughness: 0.25, metalness: 0.65 })
  );
  board.position.y = -0.2;
  board.receiveShadow = true;
  scene.add(board);

  const borderMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.9 });
  for (const [x, z, w, d] of [
    [0, -HALF - 0.2, GRID * CELL + 0.8, 0.3],
    [0, HALF + 0.2, GRID * CELL + 0.8, 0.3],
    [-HALF - 0.2, 0, 0.3, GRID * CELL + 0.8],
    [HALF + 0.2, 0, 0.3, GRID * CELL + 0.8],
  ] as [number, number, number, number][]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), borderMat);
    rail.position.set(x, 0.25, z);
    scene.add(rail);
  }

  const baseCamPos = new THREE.Vector3(0, 15.5, 13.5);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0.6);

  const segGeo = new THREE.SphereGeometry(0.44, 10, 8);
  const eyeGeo = new THREE.SphereGeometry(0.11, 6, 6);
  const eyeMat = cachedBasicMat('sn_eye', { color: 0xfef08a });
  let playerMat = createPlayerPbrMaterial(skin, 0x10b981, 0x059669);
  const aiMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.55, metalness: 0.8, roughness: 0.18 });

  const appleGroup = new THREE.Group();
  const appleBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.9, metalness: 0.85, roughness: 0.12 })
  );
  const appleLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.24, 0.08),
    cachedBasicMat('sn_leaf', { color: 0x22c55e })
  );
  appleLeaf.position.set(0.08, 0.44, 0);
  appleLeaf.rotation.z = -0.35;
  appleLeaf.userData.sharedMat = true;
  appleGroup.add(appleBody, appleLeaf);
  scene.add(appleGroup);

  const makeSnakeHead = (mat: THREE.Material, sharedMat: boolean): THREE.Group => {
    const g = new THREE.Group();
    const snout = new THREE.Mesh(segGeo, mat);
    snout.scale.set(1.15, 0.92, 1.25);
    snout.userData.sharedGeo = true;
    if (sharedMat) snout.userData.sharedMat = true;
    const eL = new THREE.Mesh(eyeGeo, eyeMat);
    eL.position.set(-0.24, 0.2, 0.28);
    eL.userData.sharedGeo = true;
    eL.userData.sharedMat = true;
    const eR = new THREE.Mesh(eyeGeo, eyeMat);
    eR.position.set(0.24, 0.2, 0.28);
    eR.userData.sharedGeo = true;
    eR.userData.sharedMat = true;
    g.add(snout, eL, eR);
    return g;
  };

  interface Pt { x: number; y: number }
  let snake: Pt[] = [];
  let aiSnake: Pt[] = [];
  let snakeMeshes: THREE.Object3D[] = [];
  let aiMeshes: THREE.Object3D[] = [];
  let dir: Pt = { x: 1, y: 0 };
  let nextDir: Pt = { x: 1, y: 0 };
  let aiDir: Pt = { x: -1, y: 0 };
  let apple: Pt = { x: 12, y: 9 };
  let score = 0;
  let aiKills = 0;
  let tickAcc = 0;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();
  const scratchWorld = new THREE.Vector3();

  const setWorldPos = (target: THREE.Vector3, p: Pt): THREE.Vector3 =>
    target.set((p.x - GRID / 2 + 0.5) * CELL, 0.38, (p.y - GRID / 2 + 0.5) * CELL);

  const syncMeshes = () => {
    while (snakeMeshes.length < snake.length) {
      const m = snakeMeshes.length === 0 ? makeSnakeHead(playerMat, false) : new THREE.Mesh(segGeo, playerMat);
      if ((m as THREE.Mesh).isMesh) m.userData.sharedGeo = true;
      scene.add(m);
      snakeMeshes.push(m);
    }
    while (snakeMeshes.length > snake.length) {
      scene.remove(snakeMeshes.pop()!);
    }
    snake.forEach((p, i) => {
      setWorldPos(snakeMeshes[i].position, p);
      if (i === 0) snakeMeshes[i].rotation.y = Math.atan2(dir.x, dir.y);
      else snakeMeshes[i].scale.setScalar(Math.max(0.65, 0.96 - i * 0.015));
    });

    while (aiMeshes.length < aiSnake.length) {
      const m = aiMeshes.length === 0 ? makeSnakeHead(aiMat, true) : new THREE.Mesh(segGeo, aiMat);
      if ((m as THREE.Mesh).isMesh) {
        m.userData.sharedGeo = true;
        m.userData.sharedMat = true;
      }
      scene.add(m);
      aiMeshes.push(m);
    }
    while (aiMeshes.length > aiSnake.length) {
      scene.remove(aiMeshes.pop()!);
    }
    aiSnake.forEach((p, i) => {
      setWorldPos(aiMeshes[i].position, p);
      if (i === 0) aiMeshes[i].rotation.y = Math.atan2(aiDir.x, aiDir.y);
      else aiMeshes[i].scale.setScalar(Math.max(0.65, 0.92 - i * 0.015));
    });
    setWorldPos(appleGroup.position, apple);
  };

  const spawnApple = () => {
    for (let k = 0; k < 50; k++) {
      const ax = Math.floor(Math.random() * GRID);
      const ay = Math.floor(Math.random() * GRID);
      if (!snake.some((s) => s.x === ax && s.y === ay) && !aiSnake.some((s) => s.x === ax && s.y === ay)) {
        apple = { x: ax, y: ay };
        return;
      }
    }
  };

  const respawnAi = () => {
    aiSnake = [{ x: GRID - 4, y: GRID - 4 }, { x: GRID - 3, y: GRID - 4 }, { x: GRID - 2, y: GRID - 4 }];
    aiDir = { x: -1, y: 0 };
  };

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    snake = [{ x: 5, y: 9 }, { x: 4, y: 9 }, { x: 3, y: 9 }];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    respawnAi();
    spawnApple();
    score = 0;
    aiKills = 0;
    tickAcc = 0;
    gameOver = false;
    syncMeshes();
    setMobileGamepad({ dpad: 'arrows', a: { label: 'Turbo', key: 'Space' } });
    callbacks.onScore(0);
    callbacks.onStatus?.('Outgrow & cut off the AI Rival Viper!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'arrows', a: { label: 'Turbo', key: 'Space' } });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const setDirSafe = (nx: number, ny: number) => {
    if (dir.x === -nx && dir.y === -ny) return;
    nextDir = { x: nx, y: ny };
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    keys.add(e.code);
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); setDirSafe(0, -1); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); setDirSafe(0, 1); }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); setDirSafe(-1, 0); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); setDirSafe(1, 0); }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let sx0 = 0;
  let sy0 = 0;
  const onPDown = (e: PointerEvent) => { sx0 = e.clientX; sy0 = e.clientY; };
  const onPUp = (e: PointerEvent) => {
    const dx = e.clientX - sx0;
    const dy = e.clientY - sy0;
    if (Math.hypot(dx, dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) setDirSafe(dx > 0 ? 1 : -1, 0);
    else setDirSafe(0, dy > 0 ? 1 : -1);
  };
  renderer.domElement.addEventListener('pointerdown', onPDown);
  renderer.domElement.addEventListener('pointerup', onPUp);

  const stepTick = () => {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (
      head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID ||
      snake.some((s) => s.x === head.x && s.y === head.y) ||
      aiSnake.some((s) => s.x === head.x && s.y === head.y)
    ) {
      gameOver = true;
      vexoraSfx.explosion();
      particles.burst(setWorldPos(scratchWorld, snake[0]), 0xf43f5e, 22, 9, 10);
      stage.triggerShake(0.4);
      const summary = callbacks.onGameOver(score, aiKills >= 1, `Length: ${snake.length} • AI Vipers Shattered: ${aiKills}`);
      stage.showGameOver('Serpent Crash!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      return;
    }
    snake.unshift(head);
    if (head.x === apple.x && head.y === apple.y) {
      score += 35;
      callbacks.onScore(score);
      vexoraSfx.coin();
      particles.burst(setWorldPos(scratchWorld, apple), 0xfacc15, 14, 7, 10);
      spawnApple();
    } else {
      snake.pop();
    }

    const ds = difficultyScalar(diff);
    const aiSkipsTick =
      (diff === 'rookie' && Math.random() < 0.28) || (diff === 'pro' && Math.random() < 0.12);
    if (!aiSkipsTick) {
      const ah = aiSnake[0];
      const dirs: Pt[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
      const safeDirs: { d: Pt; dist: number }[] = [];
      for (const d of dirs) {
        if (d.x === -aiDir.x && d.y === -aiDir.y) continue;
        const nx = ah.x + d.x;
        const ny = ah.y + d.y;
        if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
        if (aiSnake.some((s) => s.x === nx && s.y === ny) || snake.some((s) => s.x === nx && s.y === ny)) continue;
        safeDirs.push({ d, dist: Math.abs(nx - apple.x) + Math.abs(ny - apple.y) });
      }
      let bestDir = aiDir;
      if (safeDirs.length > 0) {
        safeDirs.sort((a, b) => a.dist - b.dist);
        const mistakeChance = diff === 'rookie' ? 0.65 : diff === 'pro' ? 0.38 : 0.16;
        if (Math.random() < mistakeChance) {
          bestDir = safeDirs[Math.floor(Math.random() * safeDirs.length)].d;
        } else {
          bestDir = safeDirs[0].d;
        }
      }
      aiDir = bestDir;
      const nextAi = { x: ah.x + aiDir.x, y: ah.y + aiDir.y };
      if (
        nextAi.x < 0 || nextAi.x >= GRID || nextAi.y < 0 || nextAi.y >= GRID ||
        snake.some((s) => s.x === nextAi.x && s.y === nextAi.y) ||
        aiSnake.some((s) => s.x === nextAi.x && s.y === nextAi.y)
      ) {
        aiKills += 1;
        score += 150;
        callbacks.onScore(score);
        vexoraSfx.win();
        particles.burst(setWorldPos(scratchWorld, ah), 0xf43f5e, 20, 9, 10);
        callbacks.onStatus?.(`AI Viper Takedown! +150 Bonus!`);
        respawnAi();
      } else {
        aiSnake.unshift(nextAi);
        if (nextAi.x === apple.x && nextAi.y === apple.y) {
          spawnApple();
        } else {
          aiSnake.pop();
        }
      }
    }
    syncMeshes();
  };

  const step = (dt: number) => {
    particles.update(dt);
    appleGroup.rotation.y += dt * 3;
    appleGroup.position.y = 0.48 + Math.sin(performance.now() * 0.006) * 0.14;
    if (paused || gameOver) return;

    const turbo = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
    const stepTime = (turbo ? 0.09 : 0.155) / Math.min(1.04, difficultyScalar(diff).speed);
    tickAcc += dt;
    while (tickAcc >= stepTime) {
      tickAcc -= stepTime;
      stepTick();
      if (gameOver) break;
    }

    stage.hudTopEl.innerHTML = `
      <span>🐍 Length: ${snake.length}</span>
      <span>🤖 AI Takedowns: ${aiKills}</span>
      <span>${turbo ? '🔥 TURBO' : 'SHIFT: TURBO'}</span>
    `;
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
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0x10b981, 0x059669);
      for (const m of snakeMeshes) {
        if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).material = nextMat;
        else if (m.children[0] && (m.children[0] as THREE.Mesh).isMesh) (m.children[0] as THREE.Mesh).material = nextMat;
      }
      playerMat.dispose();
      playerMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      renderer.domElement.removeEventListener('pointerup', onPUp);
      segGeo.dispose();
      eyeGeo.dispose();
      aiMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #8 8-BIT BRICK BREAKER 3D — Chrome Breakout + PBR Bricks + AI Blocker Drone
// ============================================================================
export function createBrickBreaker(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');

  const stage = createUltraThreeStage(container, {
    theme: 'arena',
    fov: 50,
    quality: callbacks.quality,
    fogDensity: 0.01,
    shadowArea: 20,
  });
  const { renderer, scene, camera, particles } = stage;

  const W = 16;
  const H = 18;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.MeshStandardMaterial({ map: getPbrTexture('carbon', 6, 6), roughness: 0.3, metalness: 0.65 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.14 });
  for (const [x, z, w, d] of [
    [-W / 2 - 0.25, 0, 0.5, H + 0.5],
    [W / 2 + 0.25, 0, 0.5, H + 0.5],
    [0, -H / 2 - 0.25, W + 1, 0.5],
  ] as [number, number, number, number][]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), railMat);
    wall.position.set(x, 0.4, z);
    wall.userData.sharedMat = true;
    scene.add(wall);
  }

  // Sculpted Chrome Magnetic Bumper Paddle
  let paddleMat = createPlayerPbrMaterial(skin, 0xec4899, 0xbe185d);
  const paddleModel = buildMagneticPaddleModel(paddleMat, 3.2);
  const paddle = paddleModel.group;
  paddle.position.set(0, 0.3, 7.6);
  scene.add(paddle);

  // Crimson AI Defense Shield Drone
  const aiBlockerMat = cachedStdMat('bb_aiblock', {
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 0.7,
    metalness: 0.85,
    roughness: 0.15,
  });
  const aiBlockerModel = buildMagneticPaddleModel(aiBlockerMat, 2.1);
  const aiBlocker = aiBlockerModel.group;
  aiBlocker.position.set(0, 0.35, 0.6);
  scene.add(aiBlocker);

  // Shared brick geometry & 5 row materials (zero per-stage allocation!)
  const brickGeo = new THREE.BoxGeometry(1.65, 0.55, 0.82);
  const rowCols = [0xf43f5e, 0xf97316, 0xfacc15, 0x22c55e, 0x38bdf8];
  const brickMats = rowCols.map((c, idx) =>
    cachedStdMat(`bb_row_${idx}`, {
      color: c,
      emissive: c,
      emissiveIntensity: 0.25,
      metalness: idx === 0 ? 0.92 : 0.65,
      roughness: 0.16,
    })
  );

  const baseCamPos = new THREE.Vector3(0, 15.8, 13.8);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0.6);

  interface Brick { mesh: THREE.Mesh; hp: number; alive: boolean }
  interface Ball { mesh: THREE.Mesh; vx: number; vz: number }

  let bricks: Brick[] = [];
  let balls: Ball[] = [];
  let px = 0;
  let lives = 3;
  let score = 0;
  let stageNum = 1;
  let gameOver = false;
  let rafId = 0;
  const keys = new Set<string>();
  const timer = new THREE.Timer();

  const ballGeo = new THREE.SphereGeometry(0.36, 12, 10);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.1, metalness: 0.8, roughness: 0.1 });

  const clearStage = () => {
    for (const b of bricks) scene.remove(b.mesh);
    for (const bl of balls) scene.remove(bl.mesh);
    bricks = [];
    balls = [];
  };

  const spawnBall = (x = 0, z = 6.6) => {
    const m = new THREE.Mesh(ballGeo, ballMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    m.position.set(x, 0.36, z);
    scene.add(m);
    const spd = 11.5 * difficultyScalar(diff).speed;
    balls.push({ mesh: m, vx: (Math.random() - 0.5) * 6, vz: -spd });
  };

  const buildBricks = () => {
    clearStage();
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 8; c++) {
        const hp = r === 0 ? 2 : 1;
        const m = new THREE.Mesh(brickGeo, brickMats[r]);
        m.userData.sharedGeo = true;
        m.userData.sharedMat = true;
        m.position.set((c - 3.5) * 1.85, 0.32, -6.8 + r * 1.1);
        scene.add(m);
        bricks.push({ mesh: m, hp, alive: true });
      }
    }
    spawnBall(px, 6.6);
  };

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    px = 0;
    lives = hasShieldUpg ? 4 : 3;
    score = 0;
    stageNum = 1;
    gameOver = false;
    buildBricks();
    setMobileGamepad({ dpad: 'arrows', a: { label: 'Multi', key: 'Space' } });
    callbacks.onScore(0);
    callbacks.onStatus?.('Smash 3D PBR Bricks & Outplay the AI Defense Drone!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    setMobileGamepad(paused ? null : { dpad: 'arrows', a: { label: 'Multi', key: 'Space' } });
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    keys.add(e.code);
    if (e.code === 'Space' && !paused && !gameOver && balls.length === 1 && score >= 100) {
      e.preventDefault();
      spawnBall(px, 6.5);
      vexoraSfx.launch();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const onPointerMove = (e: PointerEvent) => {
    if (paused || gameOver) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    px = THREE.MathUtils.clamp(nx * 6.4, -6.2, 6.2);
  };
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerMove);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    const mx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    px = THREE.MathUtils.clamp(px + mx * 13 * dt, -6.2, 6.2);
    paddle.position.x = px;

    const targetBall = balls[0];
    if (targetBall) {
      const wobble = Math.sin(performance.now() * 0.0021) * (1 - ds.aiSkill) * 2.2;
      const desiredX = THREE.MathUtils.clamp(targetBall.mesh.position.x + wobble, -5.8, 5.8);
      const maxStep = (2.6 + ds.aiSkill * 3.0) * dt;
      const deltaX = THREE.MathUtils.clamp(desiredX - aiBlocker.position.x, -maxStep, maxStep);
      aiBlocker.position.x = THREE.MathUtils.clamp(aiBlocker.position.x + deltaX, -5.8, 5.8);
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;

      if (b.mesh.position.x < -W / 2 + 0.4 || b.mesh.position.x > W / 2 - 0.4) {
        b.vx *= -1;
        b.mesh.position.x = THREE.MathUtils.clamp(b.mesh.position.x, -W / 2 + 0.4, W / 2 - 0.4);
        vexoraSfx.move();
      }
      if (b.mesh.position.z < -H / 2 + 0.4) {
        b.vz = Math.abs(b.vz);
        vexoraSfx.move();
      }

      if (b.vz > 0 && Math.abs(b.mesh.position.z - paddle.position.z) < 0.72 && Math.abs(b.mesh.position.x - px) < 1.9) {
        b.vz = -Math.abs(b.vz);
        b.vx = (b.mesh.position.x - px) * 5.2;
        vexoraSfx.jump();
        particles.burst(b.mesh.position, 0xec4899, 8, 5, 10, 0.7);
      }

      if (b.vz < 0 && Math.abs(b.mesh.position.z - aiBlocker.position.z) < 0.58 && Math.abs(b.mesh.position.x - aiBlocker.position.x) < 1.25) {
        b.vz = Math.abs(b.vz);
        vexoraSfx.hit();
        particles.burst(b.mesh.position, 0xf43f5e, 10, 6, 10, 0.7);
      }

      for (const br of bricks) {
        if (!br.alive) continue;
        if (Math.abs(b.mesh.position.x - br.mesh.position.x) < 1.05 && Math.abs(b.mesh.position.z - br.mesh.position.z) < 0.65) {
          b.vz *= -1;
          br.hp -= 1;
          if (br.hp <= 0) {
            br.alive = false;
            br.mesh.visible = false;
            score += 25;
            callbacks.onScore(score);
            vexoraSfx.coin();
            particles.burst(br.mesh.position, 0xfacc15, 12, 7, 10);
            if (Math.random() < 0.14 && balls.length < 3) spawnBall(br.mesh.position.x, br.mesh.position.z);
          } else {
            vexoraSfx.hit();
          }
          break;
        }
      }

      if (b.mesh.position.z > H / 2 + 1) {
        scene.remove(b.mesh);
        balls.splice(i, 1);
      }
    }

    if (balls.length === 0) {
      lives -= 1;
      vexoraSfx.hit();
      stage.triggerShake(0.32);
      if (lives <= 0) {
        gameOver = true;
        vexoraSfx.lose();
        const summary = callbacks.onGameOver(score, stageNum >= 2, `Reached Stage ${stageNum} vs ${ds.label} AI Drone`);
        stage.showGameOver('Breakout Complete!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      } else {
        spawnBall(px, 6.6);
      }
    }

    const left = bricks.filter((b) => b.alive).length;
    if (left === 0) {
      stageNum += 1;
      score += 200;
      callbacks.onScore(score);
      vexoraSfx.win();
      buildBricks();
    }

    stage.hudTopEl.innerHTML = `
      <span>❤️ ${lives}</span>
      <span>🧱 Stage ${stageNum} (${left} left)</span>
      <span>⚡ Balls: ${balls.length}</span>
    `;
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
    simStep: (dt) => { step(dt); renderer.render(scene, camera); },
    setDifficulty: (d) => { diff = d; },
    setQuality: (q: QualityPreset) => stage.applyQuality(q),
    setPaused: (p) => { if (p !== paused) togglePause(); },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(skin, 0xec4899, 0xbe185d);
      applySkinToTargets(paddleModel.skinTargets, nextMat);
      paddleMat.dispose();
      paddleMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerMove);
      clearStage();
      railMat.dispose();
      brickGeo.dispose();
      ballGeo.dispose();
      ballMat.dispose();
      stage.dispose();
    },
  };
}
