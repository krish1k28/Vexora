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
  buildBatteringRamModel,
  buildBattleMechModel,
  buildDungeonKnightModel,
  buildParkourRunnerModel,
  buildSpikedMineModel,
  buildStarfighterModel,
  buildSubmarineModel,
  buildTreasureChestModel,
} from '../models3d';
import { vexoraSfx } from '../sfx';
import { addNormalizedKey, deleteNormalizedKey, mountTouchThumbstickOverlay } from '../touchControls';
import {
  ActiveMiniGame,
  DifficultyLevel,
  MiniGameCallbacks,
  PlayerSkinId,
  QualityPreset,
} from '../types';

// ============================================================================
// #21 CYBER MECH ARENA 3D — Articulated PBR Mech Combat + Flanking AI Waves
// ============================================================================
export function createCyberMechArena3D(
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
    fov: 56,
    quality: callbacks.quality,
    fogDensity: 0.014,
    shadowArea: 22,
  });
  const { renderer, scene, camera, particles } = stage;

  const floorTex = getPbrTexture('metal_grid', 8, 8);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.3, metalness: 0.72 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const borderMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4 });
  const wallConfigs: [number, number, number, number][] = [
    [0, -16.5, 34, 1],
    [0, 16.5, 34, 1],
    [-16.5, 0, 1, 34],
    [16.5, 0, 1, 34],
  ];
  for (const [x, z, w, d] of wallConfigs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), borderMat);
    wall.position.set(x, 1.1, z);
    wall.userData.sharedMat = true;
    scene.add(wall);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), trimMat);
    trim.position.set(x, 2.25, z);
    trim.userData.sharedMat = true;
    scene.add(trim);
  }

  const pillarGeo = new THREE.BoxGeometry(2.2, 2.8, 2.2);
  const pillarPositions: [number, number][] = [[-7, -6], [7, -6], [-7, 6], [7, 6]];
  for (const [px, pz] of pillarPositions) {
    const p = new THREE.Mesh(pillarGeo, borderMat);
    p.position.set(px, 1.4, pz);
    p.userData.sharedGeo = true;
    p.userData.sharedMat = true;
    scene.add(p);
  }

  // Articulated Player Battle Mech
  let mechMat = createPlayerPbrMaterial(skin, 0x06b6d4, 0x0284c7);
  const mechModel = buildBattleMechModel(mechMat, false);
  const { group: mechGroup, upperBody, leftLeg, rightLeg } = mechModel;
  scene.add(mechGroup);

  const enemyMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.2,
  });
  const bossMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.65,
    metalness: 0.92,
    roughness: 0.14,
  });
  const bulletGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const pBulletMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const eBulletMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.85,
    metalness: 0.9,
    roughness: 0.15,
  });
  const hpBgGeo = new THREE.PlaneGeometry(1.5, 0.2);
  const hpFgGeo = new THREE.PlaneGeometry(1.42, 0.14);
  const hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide });
  const hpFgMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
  const hpBossMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, side: THREE.DoubleSide });

  // Red vignette flash on player hit
  const hitFlashEl = document.createElement('div');
  hitFlashEl.style.cssText =
    'position:absolute;inset:0;pointer-events:none;z-index:7;background:radial-gradient(circle,transparent 48%,rgba(244,63,94,0.48) 100%);opacity:0;transition:opacity 0.14s ease;';
  container.appendChild(hitFlashEl);
  let hitFlashTimer = 0;

  interface MechEnemy {
    group: THREE.Group;
    hpBar: THREE.Mesh;
    hp: number;
    maxHp: number;
    speed: number;
    fireTimer: number;
    hitFlash: number;
    flankDir: number;
    isBoss: boolean;
  }
  interface Bolt {
    mesh: THREE.Mesh;
    vx: number;
    vz: number;
    fromPlayer: boolean;
    life: number;
  }
  interface CoinDrop {
    mesh: THREE.Mesh;
    life: number;
  }

  let enemies: MechEnemy[] = [];
  let bolts: Bolt[] = [];
  let coins: CoinDrop[] = [];
  let score = 0;
  let wave = 1;
  let waveTransition = 0;
  let combo = 1;
  let comboTimer = 0;
  let maxHp = hasShieldUpg ? 130 : 100;
  let hp = maxHp;
  let invulnTimer = 0;
  let dashCd = 0;
  let dashBurstTimer = 0;
  let empCd = 0;
  let fireCd = 0;
  let aimAngle = 0;
  let gameOver = false;
  let walkCycle = 0;
  let rafId = 0;
  let lastTime = performance.now();

  const keys = new Set<string>();
  const raycaster = new THREE.Raycaster();
  const mouseNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let pointerAimActive = false;
  let pointerHeld = false;
  let pointerWorld = new THREE.Vector3(0, 0, -6);

  const hitsPillar = (x: number, z: number, pad: number): boolean =>
    pillarPositions.some(([px, pz]) => Math.abs(x - px) < 1.1 + pad && Math.abs(z - pz) < 1.1 + pad);

  const resolvePillars = (pos: THREE.Vector3, pad: number): void => {
    for (const [px, pz] of pillarPositions) {
      const half = 1.1 + pad;
      const dx = pos.x - px;
      const dz = pos.z - pz;
      if (Math.abs(dx) < half && Math.abs(dz) < half) {
        if (half - Math.abs(dx) < half - Math.abs(dz)) {
          pos.x = px + Math.sign(dx || 1) * half;
        } else {
          pos.z = pz + Math.sign(dz || 1) * half;
        }
      }
    }
  };

  const spawnWave = (w: number) => {
    const ds = difficultyScalar(diff);
    const count = Math.min(9, 2 + w);
    for (let i = 0; i < count; i++) {
      const isBoss = w % 3 === 0 && i === 0;
      const em = buildBattleMechModel(isBoss ? bossMat : enemyMat, true);
      const g = em.group;
      if (isBoss) g.scale.setScalar(1.38);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      g.position.set(Math.cos(ang) * 13.0, 0, Math.sin(ang) * 13.0);
      resolvePillars(g.position, isBoss ? 1.2 : 0.85);

      // 3D floating health bar
      const barHolder = new THREE.Group();
      barHolder.position.set(0, isBoss ? 3.2 : 2.7, 0);
      barHolder.rotation.x = -0.65;
      const bg = new THREE.Mesh(hpBgGeo, hpBgMat);
      bg.userData.sharedGeo = true;
      bg.userData.sharedMat = true;
      const fg = new THREE.Mesh(hpFgGeo, isBoss ? hpBossMat : hpFgMat);
      fg.position.z = 0.02;
      fg.userData.sharedGeo = true;
      fg.userData.sharedMat = true;
      barHolder.add(bg, fg);
      g.add(barHolder);

      scene.add(g);
      const diffHpMult = diff === 'legend' ? 1.55 : diff === 'apex' ? 1.25 : diff === 'rookie' ? 0.8 : 1.0;
      const eHp = isBoss
        ? Math.round((95 + w * 18) * diffHpMult)
        : Math.max(24, Math.round((32 + w * 9) * diffHpMult));
      enemies.push({
        group: g,
        hpBar: fg,
        hp: eHp,
        maxHp: eHp,
        speed: (isBoss ? 3.1 : 4.2 + Math.random() * 1.1) * ds.speed,
        fireTimer: 0.9 + Math.random() * 0.9,
        hitFlash: 0,
        flankDir: i % 2 === 0 ? 1 : -1,
        isBoss,
      });
    }
    stage.showFloatingPopup(`⚔️ MECH WAVE ${w}`, '#38bdf8');
  };

  const firePlayerCannons = () => {
    if (fireCd > 0 || gameOver || paused || stage.buildMode.active) return;
    fireCd = hasOverclock ? 0.14 : 0.19;
    vexoraSfx.laser();
    const dx = -Math.sin(aimAngle);
    const dz = -Math.cos(aimAngle);
    for (const side of [-0.65, 0.65]) {
      const m = new THREE.Mesh(bulletGeo, pBulletMat);
      m.userData.sharedGeo = true;
      m.userData.sharedMat = true;
      m.position.set(
        mechGroup.position.x + Math.cos(aimAngle) * side + dx * 0.9,
        1.3,
        mechGroup.position.z - Math.sin(aimAngle) * side + dz * 0.9
      );
      scene.add(m);
      bolts.push({ mesh: m, vx: dx * 30, vz: dz * 30, fromPlayer: true, life: 1.5 });
    }
  };

  const triggerDash = () => {
    if (paused || gameOver || dashCd > 0) return;
    dashCd = hasOverclock ? 1.25 : 1.7;
    dashBurstTimer = 0.16;
    invulnTimer = Math.max(invulnTimer, 0.25);
    vexoraSfx.jump();
    particles.burst(mechGroup.position, 0x38bdf8, 14, 9, 4, 0.9);
  };

  const triggerEmpPulse = () => {
    if (paused || gameOver || empCd > 0) return;
    empCd = hasOverclock ? 5.5 : 7.0;
    stage.triggerSpecial(mechGroup.position);
    vexoraSfx.explosion();
    stage.triggerShake(0.45);
    particles.burst(mechGroup.position, 0xa855f7, 24, 13, 6, 1.1);
    stage.showFloatingPopup('💥 EMP SHOCKWAVE!', '#c084fc');
    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      const d = Math.hypot(e.group.position.x - mechGroup.position.x, e.group.position.z - mechGroup.position.z);
      if (d < 10.0) {
        e.hp -= 55;
        e.hitFlash = 0.16;
        const ratio = Math.max(0.01, e.hp / e.maxHp);
        e.hpBar.scale.x = ratio;
        e.hpBar.position.x = -(1 - ratio) * 0.71;
        if (e.hp <= 0) {
          particles.burst(e.group.position, e.isBoss ? 0xa855f7 : 0xf43f5e, 18, 11, 10, 1.2);
          combo = Math.min(8, combo + 1);
          comboTimer = 4.0;
          score += (e.isBoss ? 250 : 60) * combo;
          callbacks.onScore(score);
          scene.remove(e.group);
          enemies.splice(j, 1);
        }
      }
    }
  };

  const touchCtrl = mountTouchThumbstickOverlay(container, {
    hints: { up: '▲', down: '▼', left: '◀', right: '▶' },
    buttons: [
      { id: 'emp', label: '💥 EMP', tone: 'violet', onDown: () => triggerEmpPulse() },
      { id: 'dash', label: '⚡ DASH', tone: 'amber', onDown: () => triggerDash() },
      { id: 'fire', label: '🔥 FIRE', tone: 'rose', onDown: () => firePlayerCannons() },
    ],
  });

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    touchCtrl.setVisible(!paused);
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const reset = () => {
    for (const e of enemies) scene.remove(e.group);
    for (const b of bolts) scene.remove(b.mesh);
    for (const c of coins) scene.remove(c.mesh);
    enemies = [];
    bolts = [];
    coins = [];
    score = 0;
    wave = 1;
    waveTransition = 0;
    combo = 1;
    comboTimer = 0;
    maxHp = hasShieldUpg ? 130 : 100;
    hp = maxHp;
    invulnTimer = 0;
    dashCd = 0;
    dashBurstTimer = 0;
    empCd = 0;
    fireCd = 0;
    hitFlashTimer = 0;
    hitFlashEl.style.opacity = '0';
    gameOver = false;
    paused = false;
    pointerHeld = false;
    mechGroup.position.set(0, 0, 4);
    stage.hideOverlays();
    particles.clear();
    callbacks.onScore(0);
    spawnWave(1);
    setMobileGamepad(null);
    touchCtrl.setVisible(true);
  };

  const baseCamPos = new THREE.Vector3(0, 14, 15);
  const updateHud = () => {
    const hpPct = Math.max(0, Math.round((hp / maxHp) * 100));
    const hpCol = hpPct > 50 ? '#4ade80' : hpPct > 25 ? '#facc15' : '#f43f5e';
    stage.hudTopEl.innerHTML = `
      <span>🤖 <strong style="color:${hpCol}">${Math.max(0, Math.round(hp))}/${maxHp}</strong></span>
      <span>⚔️ W${wave}</span>
      <span>🔥 ${combo}x</span>
      <span>🎯 ${enemies.length}</span>
      <span>⚡ ${dashCd > 0 ? `${dashCd.toFixed(1)}s` : 'DASH'}</span>
      <span>💥 ${empCd > 0 ? `${empCd.toFixed(1)}s` : 'EMP'}</span>
    `;
    callbacks.onStatus?.(
      `Cyber Mech Arena 3D · Wave ${wave} · WASD/Stick Move · Click/Space Fire · Shift Dash · E EMP`
    );
  };

  const damagePlayer = (amount: number) => {
    if (invulnTimer > 0 || gameOver) return;
    hp = Math.max(0, hp - amount);
    invulnTimer = 0.42;
    hitFlashTimer = 0.22;
    hitFlashEl.style.opacity = '1';
    vexoraSfx.hit();
    stage.triggerShake(0.38);
    particles.burst(mechGroup.position, 0xf43f5e, 12, 8, 9, 0.85);
    if (hp <= 0) {
      gameOver = true;
      touchCtrl.setVisible(false);
      vexoraSfx.lose();
      const summary = callbacks.onGameOver(
        score,
        wave >= 4,
        `Reached Mech Wave ${wave} with ${combo}x peak combo!`
      );
      stage.showGameOver('MECH REACTOR OFFLINE', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }
  };

  const step = (rawDt: number) => {
    if (hitFlashTimer > 0) {
      hitFlashTimer -= rawDt;
      if (hitFlashTimer <= 0) hitFlashEl.style.opacity = '0';
    }
    if (paused || gameOver || stage.buildMode.active) {
      particles.update(0.016);
      return;
    }
    const dt = rawDt * stage.getTimeScale();
    if (fireCd > 0) fireCd -= dt;
    if (dashCd > 0) dashCd -= dt;
    if (dashBurstTimer > 0) dashBurstTimer -= dt;
    if (empCd > 0) empCd -= dt;
    if (invulnTimer > 0) invulnTimer -= dt;
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    // Gather Desktop Keyboard + Mobile Thumbstick + Hardware Gamepad input
    let mx = 0;
    let mz = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;

    if (touchCtrl.state.active && touchCtrl.state.mag > 0.12) {
      mx += touchCtrl.state.x;
      mz += touchCtrl.state.y;
      pointerAimActive = false;
    }

    let padFire = false;
    let padDash = false;
    let padEmp = false;
    try {
      const pads = navigator.getGamepads?.();
      const pad = pads ? Array.from(pads).find((p) => p && p.connected) : null;
      if (pad) {
        if (Math.abs(pad.axes[0] ?? 0) > 0.18) mx += pad.axes[0];
        if (Math.abs(pad.axes[1] ?? 0) > 0.18) mz += pad.axes[1];
        if (Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) > 0.25) {
          aimAngle = Math.atan2(-pad.axes[2], -pad.axes[3]);
          pointerAimActive = false;
        }
        padFire = Boolean(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed);
        padDash = Boolean(pad.buttons[1]?.pressed || pad.buttons[4]?.pressed);
        padEmp = Boolean(pad.buttons[2]?.pressed || pad.buttons[3]?.pressed);
      }
    } catch {
      // Ignore gamepad access errors
    }

    if ((keys.has('ShiftLeft') || keys.has('ShiftRight') || padDash) && dashCd <= 0 && (mx !== 0 || mz !== 0)) {
      triggerDash();
    }

    const baseSpeed = hasOverclock ? 11.4 : 9.8;
    const speed = dashBurstTimer > 0 ? 32 : baseSpeed;
    if (mx !== 0 || mz !== 0) {
      const len = Math.hypot(mx, mz);
      const scale = Math.min(1, len);
      mechGroup.position.x = Math.max(-14.8, Math.min(14.8, mechGroup.position.x + (mx / len) * scale * speed * dt));
      mechGroup.position.z = Math.max(-14.8, Math.min(14.8, mechGroup.position.z + (mz / len) * scale * speed * dt));
      resolvePillars(mechGroup.position, 0.85);
      walkCycle += dt * 11;
      leftLeg.rotation.x = Math.sin(walkCycle) * 0.45;
      rightLeg.rotation.x = -Math.sin(walkCycle) * 0.45;
    } else {
      leftLeg.rotation.x *= 0.85;
      rightLeg.rotation.x *= 0.85;
    }

    if (pointerAimActive) {
      aimAngle = Math.atan2(mechGroup.position.x - pointerWorld.x, mechGroup.position.z - pointerWorld.z);
    } else if (enemies.length > 0) {
      let nearest = enemies[0];
      let bestD = Infinity;
      for (const e of enemies) {
        const d =
          (mechGroup.position.x - e.group.position.x) ** 2 +
          (mechGroup.position.z - e.group.position.z) ** 2;
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      aimAngle = Math.atan2(
        mechGroup.position.x - nearest.group.position.x,
        mechGroup.position.z - nearest.group.position.z
      );
    }
    upperBody.rotation.y = aimAngle;

    if (keys.has('Space') || pointerHeld || touchCtrl.isButtonHeld('fire') || padFire) {
      firePlayerCannons();
    }
    if (keys.has('KeyE') || keys.has('KeyQ') || padEmp) {
      triggerEmpPulse();
    }

    // Wave transition
    if (waveTransition > 0) {
      waveTransition -= dt;
      if (waveTransition <= 0) {
        spawnWave(wave);
      }
    }

    // Update bolts with accurate 2D XZ collision & pillar blocking
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
      let hit =
        b.life <= 0 ||
        Math.abs(b.mesh.position.x) > 16 ||
        Math.abs(b.mesh.position.z) > 16 ||
        hitsPillar(b.mesh.position.x, b.mesh.position.z, 0.18);

      if (hit && hitsPillar(b.mesh.position.x, b.mesh.position.z, 0.18)) {
        particles.burst(b.mesh.position, b.fromPlayer ? 0x38bdf8 : 0xfb7185, 4, 5, 8, 0.5);
      }

      if (!hit && b.fromPlayer) {
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const xzDist = Math.hypot(
            b.mesh.position.x - e.group.position.x,
            b.mesh.position.z - e.group.position.z
          );
          if (xzDist < (e.isBoss ? 1.9 : 1.35)) {
            e.hp -= 18;
            e.hitFlash = 0.12;
            const ratio = Math.max(0.01, e.hp / e.maxHp);
            e.hpBar.scale.x = ratio;
            e.hpBar.position.x = -(1 - ratio) * 0.71;
            particles.burst(b.mesh.position, 0x38bdf8, 6, 6, 8, 0.7);
            vexoraSfx.hit();
            hit = true;
            if (e.hp <= 0) {
              particles.burst(e.group.position, e.isBoss ? 0xa855f7 : 0xf43f5e, 18, 11, 10, 1.25);
              vexoraSfx.explosion();
              stage.triggerShake(e.isBoss ? 0.55 : 0.25);
              const cm = new THREE.Mesh(coinGeo, coinMat);
              cm.userData.sharedGeo = true;
              cm.userData.sharedMat = true;
              cm.rotation.x = Math.PI / 2;
              cm.position.set(e.group.position.x, 0.8, e.group.position.z);
              scene.add(cm);
              coins.push({ mesh: cm, life: 12 });

              combo = Math.min(8, combo + 1);
              comboTimer = 4.0;
              score += (e.isBoss ? 250 : 60) * combo;
              callbacks.onScore(score);
              scene.remove(e.group);
              enemies.splice(j, 1);
            }
            break;
          }
        }
      } else if (!hit && !b.fromPlayer) {
        const xzDist = Math.hypot(
          b.mesh.position.x - mechGroup.position.x,
          b.mesh.position.z - mechGroup.position.z
        );
        if (xzDist < 1.25) {
          const dmg = diff === 'rookie' ? 8 : diff === 'pro' ? 12 : diff === 'apex' ? 16 : 24;
          damagePlayer(dmg);
          hit = true;
        }
      }

      if (hit) {
        scene.remove(b.mesh);
        bolts.splice(i, 1);
      }
    }

    const dsStep = difficultyScalar(diff);
    for (const e of enemies) {
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        const sc = e.isBoss ? 1.38 : 1.0;
        e.group.scale.setScalar(e.hitFlash > 0 ? sc * 1.08 : sc);
      }
      const dx = mechGroup.position.x - e.group.position.x;
      const dz = mechGroup.position.z - e.group.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      e.group.rotation.y = Math.atan2(-dx, -dz);
      const desired = e.isBoss ? 7 : 5.5;
      const moveScale = dist > desired ? 1 : -0.35;
      e.group.position.x += ((dx / dist) * moveScale - (dz / dist) * 0.45 * e.flankDir) * e.speed * dt;
      e.group.position.z += ((dz / dist) * moveScale + (dx / dist) * 0.45 * e.flankDir) * e.speed * dt;
      e.group.position.x = Math.max(-14.5, Math.min(14.5, e.group.position.x));
      e.group.position.z = Math.max(-14.5, Math.min(14.5, e.group.position.z));
      resolvePillars(e.group.position, e.isBoss ? 1.15 : 0.85);

      // Melee ram damage if enemy mech closes directly into player
      if (dist < (e.isBoss ? 2.0 : 1.45)) {
        const contactDmg = diff === 'legend' ? 18 : diff === 'apex' ? 12 : 8;
        damagePlayer(contactDmg);
      }

      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = (e.isBoss ? 1.15 : 1.9) / dsStep.spawnRate;
        const m = new THREE.Mesh(bulletGeo, eBulletMat);
        m.userData.sharedGeo = true;
        m.userData.sharedMat = true;
        m.position.set(e.group.position.x, 1.25, e.group.position.z);
        scene.add(m);
        const baseAng = Math.atan2(dx, dz);
        const spread = (Math.random() - 0.5) * (diff === 'legend' ? 0.08 : 0.44 - dsStep.aiSkill * 0.3);
        const boltSpd = (diff === 'legend' ? 16.5 : 12.0 * dsStep.speed);
        bolts.push({
          mesh: m,
          vx: Math.sin(baseAng + spread) * boltSpd,
          vz: Math.cos(baseAng + spread) * boltSpd,
          fromPlayer: false,
          life: 2.3,
        });
      }
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.life -= dt;
      c.mesh.rotation.z += dt * 3.5;
      const dist = Math.hypot(
        c.mesh.position.x - mechGroup.position.x,
        c.mesh.position.z - mechGroup.position.z
      );
      if (dist < 1.9) {
        vexoraSfx.coin();
        callbacks.onCoinsEarned?.(2, 'Mech Core Coin');
        hp = Math.min(maxHp, hp + 8);
        scene.remove(c.mesh);
        coins.splice(i, 1);
      } else if (c.life <= 0) {
        scene.remove(c.mesh);
        coins.splice(i, 1);
      }
    }

    if (!gameOver && enemies.length === 0 && waveTransition <= 0) {
      wave++;
      score += 120;
      hp = Math.min(maxHp, hp + 15);
      callbacks.onScore(score);
      vexoraSfx.win();
      waveTransition = 1.3;
      stage.showFloatingPopup(`✅ WAVE ${wave - 1} CLEARED! +15 HP`, '#4ade80');
    }

    baseCamPos.set(mechGroup.position.x * 0.55, 13.5, mechGroup.position.z * 0.55 + 13.5);
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(mechGroup.position.x * 0.6, 0.8, mechGroup.position.z * 0.6);
    particles.update(dt);
    updateHud();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      togglePause();
      return;
    }
    keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      firePlayerCannons();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const rect = renderer.domElement.getBoundingClientRect();
    mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouseNdc, camera);
    if (raycaster.ray.intersectPlane(groundPlane, pointerWorld)) {
      pointerAimActive = true;
    }
  };
  const onPointerDown = (e: PointerEvent) => {
    if (stage.buildMode.active) return;
    if (e.pointerType === 'mouse') {
      onPointerMove(e);
      pointerHeld = true;
      firePlayerCannons();
    }
  };
  const onPointerUp = () => {
    pointerHeld = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    renderer.render(scene, camera);
  };

  reset();
  rafId = requestAnimationFrame(animate);

  return {
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      touchCtrl.destroy();
      hitFlashEl.remove();
      pillarGeo.dispose();
      borderMat.dispose();
      trimMat.dispose();
      enemyMat.dispose();
      bossMat.dispose();
      bulletGeo.dispose();
      pBulletMat.dispose();
      eBulletMat.dispose();
      coinGeo.dispose();
      coinMat.dispose();
      hpBgGeo.dispose();
      hpFgGeo.dispose();
      hpBgMat.dispose();
      hpFgMat.dispose();
      hpBossMat.dispose();
      stage.dispose();
    },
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
      const nextMat = createPlayerPbrMaterial(s, 0x06b6d4, 0x0284c7);
      applySkinToTargets(mechModel.skinTargets, nextMat);
      mechMat.dispose();
      mechMat = nextMat;
    },
    toggleBuildMode: () => stage.buildMode.toggle(),
    setWeather: (w) => stage.setWeather(w),
    setTimeOfDay: (t) => stage.setTimeOfDay(t),
    setCameraAngle: (a) => stage.setCameraAngle(a),
    triggerSlowMo: () => stage.triggerSlowMo(),
    triggerSpecial: () => {
      triggerEmpPulse();
    },
  };
}

// ============================================================================
// #22 ABYSSAL SUB COMMAND 3D — Deep-Sea Submarine Explorer & Torpedo Combat
// ============================================================================
export function createAbyssalSubCommand3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'underwater',
    fov: 60,
    quality: callbacks.quality,
    fogDensity: 0.022,
    shadowArea: 22,
  });
  const { renderer, scene, camera, particles } = stage;

  const bedTex = getPbrTexture('stone_dungeon', 10, 24);
  const seabed = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 150),
    new THREE.MeshStandardMaterial({ map: bedTex, color: 0x0e7490, roughness: 0.65, metalness: 0.2 })
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.set(0, -4.5, -55);
  seabed.receiveShadow = true;
  scene.add(seabed);

  const reefMat = new THREE.MeshStandardMaterial({
    color: 0x155e75,
    emissive: 0x0891b2,
    emissiveIntensity: 0.35,
    roughness: 0.5,
  });
  const reefPillars: THREE.Mesh[] = [];
  const reefGeo = new THREE.ConeGeometry(2.4, 9, 7);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const m = new THREE.Mesh(reefGeo, reefMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    m.position.set(side * (9 + Math.random() * 6), -1.2, -i * 10);
    scene.add(m);
    reefPillars.push(m);
  }

  // Realistic Multi-Part Deep-Sea Submarine (conning tower, periscope, dive planes, cruciform tail fins, 4-blade brass propeller, zero PointLight!)
  let subMat = createPlayerPbrMaterial(skin, 0xf59e0b, 0x92400e);
  const subModel = buildSubmarineModel(subMat, false);
  const subGroup = subModel.group;
  const prop = subModel.propeller;
  // Translucent volumetric headlight cone (fast zero-light shader cost!)
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 5.5, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  beamCone.rotation.x = -Math.PI / 2;
  beamCone.position.set(0, 0.05, -4.1);
  subGroup.add(beamCone);
  scene.add(subGroup);

  const torpGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.95, 8);
  const torpMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const enemySubMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.55, metalness: 0.85 });

  interface SubEntity {
    obj: THREE.Group;
    kind: 'mine' | 'hunter' | 'treasure';
    hp: number;
    vx: number;
  }
  interface Torpedo {
    mesh: THREE.Mesh;
    life: number;
  }

  let entities: SubEntity[] = [];
  let torps: Torpedo[] = [];
  let score = 0;
  let depth = 120;
  let hullHp = hasShieldUpg ? 4 : 3;
  let fireCd = 0;
  let sonarCd = 0;
  let spawnTimer = 0;
  let gameOver = false;
  let rafId = 0;
  let lastTime = performance.now();
  const keys = new Set<string>();

  const fireTorpedo = () => {
    if (fireCd > 0 || gameOver || paused || stage.buildMode.active) return;
    fireCd = hasOverclock ? 0.2 : 0.28;
    vexoraSfx.laser();
    const m = new THREE.Mesh(torpGeo, torpMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    m.rotation.x = Math.PI / 2;
    m.position.set(subGroup.position.x, subGroup.position.y - 0.15, subGroup.position.z - 1.4);
    scene.add(m);
    torps.push({ mesh: m, life: 2.2 });
  };

  const reset = () => {
    for (const e of entities) scene.remove(e.obj);
    for (const t of torps) scene.remove(t.mesh);
    entities = [];
    torps = [];
    score = 0;
    depth = 120;
    hullHp = hasShieldUpg ? 4 : 3;
    fireCd = 0;
    sonarCd = 0;
    spawnTimer = 0.6;
    gameOver = false;
    paused = false;
    subGroup.position.set(0, 0.8, 4);
    stage.hideOverlays();
    particles.clear();
    callbacks.onScore(0);
    setMobileGamepad({
      dpad: 'wasd',
      a: { label: 'TORP', key: 'Space' },
      b: { label: 'SONAR', key: 'ShiftLeft' },
    });
  };

  const baseCamPos = new THREE.Vector3(0, 3.8, 11.2);

  const step = (rawDt: number) => {
    if (paused || gameOver || stage.buildMode.active) {
      particles.update(0.016);
      return;
    }
    const dt = rawDt * stage.getTimeScale();
    const ds = difficultyScalar(diff);
    prop.rotation.z += dt * 22;
    if (fireCd > 0) fireCd -= dt;
    if (sonarCd > 0) sonarCd -= dt;

    let vx = 0;
    let vy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) vy += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) vy -= 1;

    subGroup.position.x = Math.max(-7.2, Math.min(7.2, subGroup.position.x + vx * 9.5 * dt));
    subGroup.position.y = Math.max(-2.6, Math.min(4.2, subGroup.position.y + vy * 7.2 * dt));
    subGroup.rotation.z = THREE.MathUtils.lerp(subGroup.rotation.z, -vx * 0.28, dt * 8);
    subGroup.rotation.x = THREE.MathUtils.lerp(subGroup.rotation.x, vy * 0.2, dt * 8);

    if (keys.has('Space')) fireTorpedo();
    if ((keys.has('ShiftLeft') || keys.has('ShiftRight')) && sonarCd <= 0) {
      sonarCd = 5.0;
      stage.triggerSpecial(subGroup.position);
      for (const e of entities) {
        if (e.kind !== 'treasure' && e.obj.position.z > -22) {
          e.hp = 0;
        }
      }
    }

    const scrollSpd = 15 * ds.speed;
    depth += dt * 4.5;
    for (const r of reefPillars) {
      r.position.z += scrollSpd * dt;
      if (r.position.z > 14) r.position.z -= 140;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = Math.max(0.52, 1.05 / ds.spawnRate);
      const roll = Math.random();
      const kind: 'mine' | 'hunter' | 'treasure' = roll < 0.28 ? 'treasure' : roll < 0.65 ? 'mine' : 'hunter';
      let obj: THREE.Group;
      if (kind === 'treasure') {
        obj = buildTreasureChestModel();
        obj.scale.setScalar(1.2);
      } else if (kind === 'mine') {
        obj = buildSpikedMineModel(0xf43f5e);
      } else {
        const hs = buildSubmarineModel(enemySubMat, true);
        hs.group.rotation.y = Math.PI;
        hs.group.scale.setScalar(0.82);
        obj = hs.group;
      }
      obj.position.set((Math.random() - 0.5) * 13, -1.8 + Math.random() * 5.2, -52);
      scene.add(obj);
      entities.push({
        obj,
        kind,
        hp: kind === 'hunter' ? (diff === 'rookie' ? 1 : 2) : 1,
        vx: kind === 'hunter' ? (Math.random() - 0.5) * 3.8 * ds.speed : 0,
      });
    }

    for (let i = torps.length - 1; i >= 0; i--) {
      const t = torps[i];
      t.life -= dt;
      t.mesh.position.z -= 38 * dt;
      let remove = t.life <= 0 || t.mesh.position.z < -62;
      if (!remove) {
        for (let j = entities.length - 1; j >= 0; j--) {
          const e = entities[j];
          if (e.kind === 'treasure') continue;
          if (t.mesh.position.distanceTo(e.obj.position) < 1.5) {
            e.hp--;
            remove = true;
            if (e.hp <= 0) {
              particles.burst(e.obj.position, 0x22d3ee, 14, 9, 5, 1.1);
              vexoraSfx.explosion();
              score += e.kind === 'hunter' ? 85 : 40;
              callbacks.onScore(score);
              callbacks.onCoinsEarned?.(e.kind === 'hunter' ? 5 : 2, 'Abyssal Bounty');
              scene.remove(e.obj);
              entities.splice(j, 1);
            }
            break;
          }
        }
      }
      if (remove) {
        scene.remove(t.mesh);
        torps.splice(i, 1);
      }
    }

    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i];
      e.obj.position.z += scrollSpd * dt;
      e.obj.position.x += e.vx * dt;
      if (Math.abs(e.obj.position.x) > 7.2) e.vx *= -1;
      if (e.kind === 'treasure' || e.kind === 'mine') e.obj.rotation.y += dt * 2.2;

      if (e.hp <= 0) {
        particles.burst(e.obj.position, 0x22d3ee, 10, 7, 4, 0.9);
        score += 35;
        callbacks.onScore(score);
        scene.remove(e.obj);
        entities.splice(i, 1);
        continue;
      }

      if (e.obj.position.distanceTo(subGroup.position) < 1.55) {
        if (e.kind === 'treasure') {
          vexoraSfx.coin();
          score += 75;
          callbacks.onScore(score);
          callbacks.onCoinsEarned?.(10, 'Sunken Treasure');
          stage.showFloatingPopup('+10 🪙 TREASURE!', '#facc15');
          particles.burst(e.obj.position, 0xfacc15, 14, 8, 4, 1);
        } else {
          hullHp--;
          vexoraSfx.hit();
          stage.triggerShake(0.4);
          particles.burst(subGroup.position, 0xf43f5e, 14, 9, 4, 1);
          if (hullHp <= 0) {
            gameOver = true;
            vexoraSfx.lose();
            const sum = callbacks.onGameOver(score, score >= 400, `Reached Abyssal Depth ${Math.floor(depth)}m!`);
            stage.showGameOver('HULL BREACHED', sum, reset, callbacks.onOpenShop, callbacks.onBackToHub);
          }
        }
        scene.remove(e.obj);
        entities.splice(i, 1);
        continue;
      }

      if (e.obj.position.z > 12) {
        scene.remove(e.obj);
        entities.splice(i, 1);
      }
    }

    score += Math.floor(dt * 12);
    callbacks.onScore(score);

    baseCamPos.set(subGroup.position.x * 0.45, subGroup.position.y * 0.4 + 2.8, 10.6);
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(subGroup.position.x * 0.5, subGroup.position.y * 0.5, -12);
    particles.update(dt);
    stage.hudTopEl.innerHTML = `
      <span>🔱 HULL <strong>${'💙'.repeat(Math.max(0, hullHp))}</strong></span>
      <span>🌊 DEPTH <strong>${Math.floor(depth)}m</strong></span>
      <span>⚡ SONAR <strong>${sonarCd <= 0 ? 'READY' : Math.ceil(sonarCd) + 's'}</strong></span>
    `;
    callbacks.onStatus?.(`Abyssal Sub Command 3D · Depth ${Math.floor(depth)}m · Space Torpedo · Shift Sonar Pulse`);
  };

  const onKeyDown = (e: KeyboardEvent) => addNormalizedKey(keys, e);
  const onKeyUp = (e: KeyboardEvent) => deleteNormalizedKey(keys, e);
  const onPointerDown = () => {
    if (!stage.buildMode.active) fireTorpedo();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    renderer.render(scene, camera);
  };

  reset();
  rafId = requestAnimationFrame(animate);

  return {
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      reefGeo.dispose();
      reefMat.dispose();
      torpGeo.dispose();
      torpMat.dispose();
      enemySubMat.dispose();
      stage.dispose();
    },
    getScore: () => score,
    simStep: (dt) => step(dt),
    setDifficulty: (d) => (diff = d),
    setQuality: (q) => stage.applyQuality(q),
    setPaused: (p) => {
      paused = p;
      stage.showPause(p, () => {
        paused = false;
        stage.showPause(false, () => {}, reset);
      }, reset, callbacks.onOpenShop);
    },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(s, 0xf59e0b, 0x92400e);
      applySkinToTargets(subModel.skinTargets, nextMat);
      subMat.dispose();
      subMat = nextMat;
    },
    toggleBuildMode: () => stage.buildMode.toggle(),
    setWeather: (w) => stage.setWeather(w),
    setTimeOfDay: (t) => stage.setTimeOfDay(t),
    setCameraAngle: (a) => stage.setCameraAngle(a),
    triggerSlowMo: () => stage.triggerSlowMo(),
    triggerSpecial: () => { stage.triggerSpecial(subGroup.position); },
  };
}

// ============================================================================
// #23 SKYWARD PARKOUR 3D — High-Altitude Gravity Rooftop Runner + AI Rival
// ============================================================================
export function createSkywardParkour3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'sky',
    fov: 64,
    quality: callbacks.quality,
    fogDensity: 0.009,
    shadowArea: 24,
  });
  const { renderer, scene, camera, particles } = stage;

  // Articulated Player Parkour Free-Runner
  let runnerMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0284c7);
  const runnerModel = buildParkourRunnerModel(runnerMat, false);
  const runnerGroup = runnerModel.group;
  scene.add(runnerGroup);

  // Articulated AI Parkour Rival Ghost
  const rivalMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.85,
  });
  const rivalModel = buildParkourRunnerModel(rivalMat, true);
  const rivalGroup = rivalModel.group;
  scene.add(rivalGroup);

  const roofGeo = new THREE.BoxGeometry(1, 1, 1);
  const roofMat = new THREE.MeshStandardMaterial({
    map: getPbrTexture('metal_grid', 2, 4),
    color: 0x334155,
    metalness: 0.7,
    roughness: 0.28,
  });
  const padGeo = new THREE.BoxGeometry(2.2, 0.22, 2.2);
  const padMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.2 });
  const coinGeo = new THREE.TorusGeometry(0.38, 0.1, 8, 14);
  const coinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.95, metalness: 0.9 });

  interface RoofPlat {
    mesh: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    hasJumpPad: boolean;
    padMesh?: THREE.Mesh;
  }
  interface SkyCoin {
    mesh: THREE.Mesh;
    collected: boolean;
  }

  let roofs: RoofPlat[] = [];
  let skyCoins: SkyCoin[] = [];
  let score = 0;
  let combo = 1;
  let vy = 0;
  let jumpsLeft = 2;
  let dashCd = 0;
  let dashTimer = 0;
  let furthestZ = 0;
  let runCycle = 0;
  let gameOver = false;
  let rafId = 0;
  let lastTime = performance.now();
  const keys = new Set<string>();

  const spawnRoof = (zCenter: number, forceCenter = false) => {
    const w = forceCenter ? 6.5 : 4.2 + Math.random() * 2.8;
    const d = forceCenter ? 14 : 9 + Math.random() * 6;
    const x = forceCenter ? 0 : (Math.random() - 0.5) * 7.5;
    const y = forceCenter ? 0 : (Math.random() - 0.45) * 2.2;
    const m = new THREE.Mesh(roofGeo, roofMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    m.scale.set(w, 16, d);
    m.position.set(x, y - 8, zCenter);
    scene.add(m);

    const hasJumpPad = !forceCenter && Math.random() < 0.35;
    let padMesh: THREE.Mesh | undefined;
    if (hasJumpPad) {
      padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.userData.sharedGeo = true;
      padMesh.userData.sharedMat = true;
      padMesh.position.set(x, y + 0.12, zCenter - d * 0.25);
      scene.add(padMesh);
    }
    roofs.push({ mesh: m, x, y, z: zCenter, w, d, hasJumpPad, padMesh });

    for (let i = 0; i < 3; i++) {
      const cm = new THREE.Mesh(coinGeo, coinMat);
      cm.userData.sharedGeo = true;
      cm.userData.sharedMat = true;
      cm.position.set(x, y + 1.4 + (i === 1 ? 0.5 : 0), zCenter + 2 - i * 2.4);
      scene.add(cm);
      skyCoins.push({ mesh: cm, collected: false });
    }
  };

  const reset = () => {
    for (const r of roofs) {
      scene.remove(r.mesh);
      if (r.padMesh) scene.remove(r.padMesh);
    }
    for (const c of skyCoins) scene.remove(c.mesh);
    roofs = [];
    skyCoins = [];
    score = 0;
    combo = 1;
    vy = 0;
    jumpsLeft = 2;
    dashCd = 0;
    dashTimer = 0;
    furthestZ = 0;
    gameOver = false;
    paused = false;
    runnerGroup.position.set(0, 0.1, 2);
    rivalGroup.position.set(1.5, 0.1, -2);
    stage.hideOverlays();
    particles.clear();
    callbacks.onScore(0);

    spawnRoof(0, true);
    let nextZ = -13;
    for (let i = 0; i < 10; i++) {
      spawnRoof(nextZ);
      nextZ -= 14 + Math.random() * 4;
    }
    furthestZ = nextZ;

    setMobileGamepad({
      dpad: 'wasd',
      a: { label: 'JUMP', key: 'Space' },
      b: { label: 'DASH', key: 'ShiftLeft' },
    });
  };

  const triggerJump = () => {
    if (gameOver || paused || stage.buildMode.active) return;
    if (jumpsLeft > 0) {
      vy = jumpsLeft === 2 ? 12.2 : 11.2;
      jumpsLeft--;
      vexoraSfx.jump();
      particles.burst(runnerGroup.position, 0x38bdf8, 8, 6, 8, 0.7);
    }
  };

  const baseCamPos = new THREE.Vector3(0, 5.5, 9.5);

  const step = (rawDt: number) => {
    if (paused || gameOver || stage.buildMode.active) {
      particles.update(0.016);
      return;
    }
    const dt = rawDt * stage.getTimeScale();
    const ds = difficultyScalar(diff);
    if (dashCd > 0) dashCd -= dt;
    if (dashTimer > 0) dashTimer -= dt;

    let sx = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
    if ((keys.has('ShiftLeft') || keys.has('ShiftRight')) && dashCd <= 0) {
      dashCd = hasOverclock ? 1.8 : 2.5;
      dashTimer = 0.28;
      vy = Math.max(vy, 2.5);
      vexoraSfx.special();
      particles.burst(runnerGroup.position, 0xfacc15, 14, 9, 4, 0.9);
    }

    const fwdSpeed = (dashTimer > 0 ? 26 : 14.8) * Math.min(1.06, ds.speed);
    runnerGroup.position.z -= fwdSpeed * dt;
    runnerGroup.position.x += sx * 10.5 * dt;
    runnerGroup.rotation.z = THREE.MathUtils.lerp(runnerGroup.rotation.z, -sx * 0.24, dt * 8);

    // Animate running legs & arms
    runCycle += dt * (dashTimer > 0 ? 22 : 14);
    const swing = Math.sin(runCycle) * 0.65;
    runnerModel.leftLeg.rotation.x = swing;
    runnerModel.rightLeg.rotation.x = -swing;
    runnerModel.leftArm.rotation.x = -swing * 0.8;
    runnerModel.rightArm.rotation.x = swing * 0.8;
    rivalModel.leftLeg.rotation.x = -swing;
    rivalModel.rightLeg.rotation.x = swing;

    vy -= 28 * dt;
    runnerGroup.position.y += vy * dt;

    for (const r of roofs) {
      const inX = Math.abs(runnerGroup.position.x - r.x) <= r.w * 0.5 + 0.35;
      const inZ = Math.abs(runnerGroup.position.z - r.z) <= r.d * 0.5 + 0.35;
      if (inX && inZ && vy <= 0 && runnerGroup.position.y <= r.y + 0.35 && runnerGroup.position.y >= r.y - 1.2) {
        runnerGroup.position.y = r.y;
        vy = 0;
        jumpsLeft = 2;
        if (r.hasJumpPad && r.padMesh && runnerGroup.position.distanceTo(r.padMesh.position) < 1.8) {
          vy = 18.5;
          jumpsLeft = 1;
          combo = Math.min(8, combo + 1);
          vexoraSfx.powerup();
          particles.burst(r.padMesh.position, 0xfacc15, 14, 9, 8, 1);
          stage.showFloatingPopup(`⚡ LAUNCH PAD! ${combo}x`, '#facc15');
        }
      }
    }

    while (furthestZ > runnerGroup.position.z - 120) {
      spawnRoof(furthestZ);
      furthestZ -= 14 + Math.random() * 4.5;
    }
    for (let i = roofs.length - 1; i >= 0; i--) {
      if (roofs[i].z > runnerGroup.position.z + 24) {
        scene.remove(roofs[i].mesh);
        if (roofs[i].padMesh) scene.remove(roofs[i].padMesh!);
        roofs.splice(i, 1);
      }
    }

    for (let i = skyCoins.length - 1; i >= 0; i--) {
      const c = skyCoins[i];
      c.mesh.rotation.y += dt * 3.5;
      if (!c.collected && c.mesh.position.distanceTo(runnerGroup.position) < 1.45) {
        c.collected = true;
        vexoraSfx.coin();
        score += 25 * combo;
        callbacks.onScore(score);
        callbacks.onCoinsEarned?.(3, 'Rooftop Coin');
        scene.remove(c.mesh);
        skyCoins.splice(i, 1);
      } else if (c.mesh.position.z > runnerGroup.position.z + 18) {
        scene.remove(c.mesh);
        skyCoins.splice(i, 1);
      }
    }

    const rivalStumble = Math.sin(performance.now() * 0.0013) < -0.6 ? 0.65 : 1.0;
    const rivalSpd = (12.8 + ds.aiSkill * 3.0) * rivalStumble;
    rivalGroup.position.z -= rivalSpd * dt;
    if (rivalGroup.position.z > runnerGroup.position.z + 16) {
      // Player cleanly overtook the AI Rival! Award bonus and respawn next rival ahead
      score += 100;
      callbacks.onScore(score);
      stage.showFloatingPopup('🏆 RIVAL OVERTAKEN! +100', '#4ade80');
      vexoraSfx.coin();
      rivalGroup.position.z = runnerGroup.position.z - 14;
    } else if (rivalGroup.position.z < runnerGroup.position.z - 22) {
      rivalGroup.position.z = runnerGroup.position.z - 22;
    }
    const nearestRoof = roofs.find((r) => Math.abs(r.z - rivalGroup.position.z) < r.d * 0.6);
    if (nearestRoof) {
      rivalGroup.position.x = THREE.MathUtils.lerp(rivalGroup.position.x, nearestRoof.x, dt * 4);
      rivalGroup.position.y = THREE.MathUtils.lerp(
        rivalGroup.position.y,
        nearestRoof.y + Math.abs(Math.sin(performance.now() * 0.006)) * 2.2,
        dt * 8
      );
    }

    score = Math.max(score, Math.floor(-runnerGroup.position.z * 2.2));
    callbacks.onScore(score);

    if (runnerGroup.position.y < -9) {
      gameOver = true;
      vexoraSfx.lose();
      const sum = callbacks.onGameOver(score, score >= 450, `Cleared ${Math.floor(-runnerGroup.position.z)}m across the skyline!`);
      stage.showGameOver('FALL FROM SKYLINE', sum, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }

    baseCamPos.set(runnerGroup.position.x * 0.65, runnerGroup.position.y + 4.8, runnerGroup.position.z + 9.2);
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(runnerGroup.position.x * 0.7, runnerGroup.position.y + 1.2, runnerGroup.position.z - 10);
    particles.update(dt);
    stage.hudTopEl.innerHTML = `
      <span>🏃 DIST <strong>${Math.max(0, Math.floor(-runnerGroup.position.z))}m</strong></span>
      <span>🔥 COMBO <strong>${combo}x</strong></span>
      <span>⚡ DASH <strong>${dashCd <= 0 ? 'READY' : Math.ceil(dashCd) + 's'}</strong></span>
    `;
    callbacks.onStatus?.(`Skyward Parkour 3D · Space Double-Jump · Shift Air-Dash · Hit Gold Launch Pads!`);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const wasSpace = keys.has('Space');
    const code = addNormalizedKey(keys, e);
    if (code === 'Space' && !wasSpace) triggerJump();
  };
  const onKeyUp = (e: KeyboardEvent) => deleteNormalizedKey(keys, e);
  const onPointerDown = () => {
    if (!stage.buildMode.active) triggerJump();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    renderer.render(scene, camera);
  };

  reset();
  rafId = requestAnimationFrame(animate);

  return {
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      roofGeo.dispose();
      roofMat.dispose();
      padGeo.dispose();
      padMat.dispose();
      coinGeo.dispose();
      coinMat.dispose();
      rivalMat.dispose();
      stage.dispose();
    },
    getScore: () => score,
    simStep: (dt) => step(dt),
    setDifficulty: (d) => (diff = d),
    setQuality: (q) => stage.applyQuality(q),
    setPaused: (p) => {
      paused = p;
      stage.showPause(p, () => {
        paused = false;
        stage.showPause(false, () => {}, reset);
      }, reset, callbacks.onOpenShop);
    },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(s, 0x38bdf8, 0x0284c7);
      applySkinToTargets(runnerModel.skinTargets, nextMat);
      runnerMat.dispose();
      runnerMat = nextMat;
    },
    toggleBuildMode: () => stage.buildMode.toggle(),
    setWeather: (w) => stage.setWeather(w),
    setTimeOfDay: (t) => stage.setTimeOfDay(t),
    setCameraAngle: (a) => stage.setCameraAngle(a),
    triggerSlowMo: () => stage.triggerSlowMo(),
    triggerSpecial: () => { stage.triggerSpecial(runnerGroup.position); },
  };
}

// ============================================================================
// #24 STARFORGE DOGFIGHTER 3D — Orbital Ring Space Combat + Homing Missiles
// ============================================================================
export function createStarforgeDogfighter3D(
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
    fov: 62,
    quality: callbacks.quality,
    fogDensity: 0.008,
    shadowArea: 22,
  });
  const { renderer, scene, camera, particles } = stage;

  const ringStation = new THREE.Mesh(
    new THREE.TorusGeometry(26, 1.3, 12, 42),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
      metalness: 0.88,
      roughness: 0.22,
    })
  );
  ringStation.position.set(0, 6, -55);
  scene.add(ringStation);

  const starPos = new Float32Array(180 * 3);
  for (let i = 0; i < 180; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 90;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 55;
    starPos[i * 3 + 2] = -Math.random() * 90;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.25 })));

  // Realistic Twin-Engine Starfighter
  let shipMat = createPlayerPbrMaterial(skin, 0x38bdf8, 0x0369a1);
  const shipModel = buildStarfighterModel(shipMat, { scale: 1.05 });
  const shipGroup = shipModel.group;
  scene.add(shipGroup);

  const laserGeo = new THREE.BoxGeometry(0.14, 0.14, 1.8);
  const pLaserMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const missileMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const eLaserMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const fighterMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0x9f1239,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.16,
  });

  interface EnemyFighter {
    obj: THREE.Group;
    hp: number;
    vx: number;
    vy: number;
    fireTimer: number;
  }
  interface Laser {
    mesh: THREE.Mesh;
    vz: number;
    homing: boolean;
    fromPlayer: boolean;
    life: number;
  }

  let fighters: EnemyFighter[] = [];
  let lasers: Laser[] = [];
  let score = 0;
  let hull = hasShieldUpg ? 5 : 4;
  let fireCd = 0;
  let missileCd = 0;
  let rollTimer = 0;
  let spawnTimer = 0;
  let gameOver = false;
  let rafId = 0;
  let lastTime = performance.now();
  const keys = new Set<string>();

  const fireLasers = (homing = false) => {
    if (gameOver || paused || stage.buildMode.active) return;
    if (homing) {
      if (missileCd > 0) return;
      missileCd = hasOverclock ? 2.4 : 3.2;
      vexoraSfx.special();
      const m = new THREE.Mesh(laserGeo, missileMat);
      m.userData.sharedGeo = true;
      m.userData.sharedMat = true;
      m.scale.set(1.8, 1.8, 1.4);
      m.position.set(shipGroup.position.x, shipGroup.position.y, shipGroup.position.z - 1.2);
      scene.add(m);
      lasers.push({ mesh: m, vz: -42, homing: true, fromPlayer: true, life: 2.5 });
      return;
    }
    if (fireCd > 0) return;
    fireCd = hasOverclock ? 0.12 : 0.17;
    vexoraSfx.laser();
    for (const side of [-1.45, 1.45]) {
      const m = new THREE.Mesh(laserGeo, pLaserMat);
      m.userData.sharedGeo = true;
      m.userData.sharedMat = true;
      m.position.set(shipGroup.position.x + side, shipGroup.position.y, shipGroup.position.z - 0.8);
      scene.add(m);
      lasers.push({ mesh: m, vz: -58, homing: false, fromPlayer: true, life: 1.6 });
    }
  };

  const reset = () => {
    for (const f of fighters) scene.remove(f.obj);
    for (const l of lasers) scene.remove(l.mesh);
    fighters = [];
    lasers = [];
    score = 0;
    hull = hasShieldUpg ? 5 : 4;
    fireCd = 0;
    missileCd = 0;
    rollTimer = 0;
    spawnTimer = 0.5;
    gameOver = false;
    paused = false;
    shipGroup.position.set(0, 1, 5);
    stage.hideOverlays();
    particles.clear();
    callbacks.onScore(0);
    setMobileGamepad({
      dpad: 'wasd',
      a: { label: 'FIRE', key: 'Space' },
      b: { label: 'ROLL', key: 'ShiftLeft' },
      x: { label: 'MISSILE', key: 'KeyE' },
    });
  };

  const baseCamPos = new THREE.Vector3(0, 3.6, 12.2);

  const step = (rawDt: number) => {
    if (paused || gameOver || stage.buildMode.active) {
      particles.update(0.016);
      return;
    }
    const dt = rawDt * stage.getTimeScale();
    const ds = difficultyScalar(diff);
    ringStation.rotation.z += dt * 0.18;

    if (fireCd > 0) fireCd -= dt;
    if (missileCd > 0) missileCd -= dt;
    if (rollTimer > -1.2) rollTimer = Math.max(-1.2, rollTimer - dt);

    let vx = 0;
    let vy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) vx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) vx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) vy += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) vy -= 1;

    shipGroup.position.x = Math.max(-9, Math.min(9, shipGroup.position.x + vx * 12.5 * dt));
    shipGroup.position.y = Math.max(-3.5, Math.min(6.5, shipGroup.position.y + vy * 10 * dt));

    if ((keys.has('ShiftLeft') || keys.has('ShiftRight')) && rollTimer <= -1.2) {
      rollTimer = 0.6;
      vexoraSfx.jump();
    }
    if (rollTimer > 0) {
      shipGroup.rotation.z += dt * 13;
    } else {
      shipGroup.rotation.z = THREE.MathUtils.lerp(shipGroup.rotation.z, -vx * 0.55, dt * 8);
    }

    if (keys.has('Space')) fireLasers(false);
    if (keys.has('KeyE')) fireLasers(true);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = Math.max(0.6, 1.3 / ds.spawnRate);
      const em = buildStarfighterModel(fighterMat, { enemy: true, scale: 0.78 });
      em.group.rotation.y = Math.PI;
      em.group.position.set((Math.random() - 0.5) * 16, (Math.random() - 0.3) * 7, -52);
      scene.add(em.group);
      fighters.push({
        obj: em.group,
        hp: diff === 'rookie' ? 1 : 2,
        vx: (Math.random() - 0.5) * 5.2 * ds.speed,
        vy: (Math.random() - 0.5) * 2.6 * ds.speed,
        fireTimer: 1.3 + Math.random(),
      });
    }

    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i];
      l.life -= dt;
      l.mesh.position.z += l.vz * dt;
      if (l.homing && fighters.length > 0) {
        const target = fighters[0].obj.position;
        l.mesh.position.x = THREE.MathUtils.lerp(l.mesh.position.x, target.x, dt * 6);
        l.mesh.position.y = THREE.MathUtils.lerp(l.mesh.position.y, target.y, dt * 6);
      }

      let hit = l.life <= 0 || l.mesh.position.z < -65 || l.mesh.position.z > 14;
      if (!hit && l.fromPlayer) {
        for (let j = fighters.length - 1; j >= 0; j--) {
          const f = fighters[j];
          if (l.mesh.position.distanceTo(f.obj.position) < 1.65) {
            f.hp -= l.homing ? 4 : 1;
            hit = true;
            if (f.hp <= 0) {
              particles.burst(f.obj.position, 0xf43f5e, 16, 11, 4, 1.2);
              vexoraSfx.explosion();
              score += l.homing ? 120 : 75;
              callbacks.onScore(score);
              callbacks.onCoinsEarned?.(5, 'Interceptor Takedown');
              scene.remove(f.obj);
              fighters.splice(j, 1);
            }
            break;
          }
        }
      } else if (!hit && !l.fromPlayer && rollTimer <= 0) {
        if (l.mesh.position.distanceTo(shipGroup.position) < 1.35) {
          hull--;
          vexoraSfx.hit();
          stage.triggerShake(0.38);
          particles.burst(shipGroup.position, 0xf43f5e, 14, 9, 4, 1);
          hit = true;
        }
      }
      if (hit) {
        scene.remove(l.mesh);
        lasers.splice(i, 1);
      }
    }

    for (let i = fighters.length - 1; i >= 0; i--) {
      const f = fighters[i];
      f.obj.position.z += 15 * ds.speed * dt;
      f.obj.position.x += f.vx * dt;
      f.obj.position.y += f.vy * dt;
      f.obj.rotation.z = THREE.MathUtils.clamp(-f.vx * 0.08, -0.5, 0.5);
      if (Math.abs(f.obj.position.x) > 9.5) f.vx *= -1;
      if (f.obj.position.y < -3 || f.obj.position.y > 6.5) f.vy *= -1;
      f.fireTimer -= dt;
      if (f.fireTimer <= 0 && f.obj.position.z < 0) {
        f.fireTimer = 2.1 / ds.spawnRate;
        const em = new THREE.Mesh(laserGeo, eLaserMat);
        em.userData.sharedGeo = true;
        em.userData.sharedMat = true;
        em.position.copy(f.obj.position);
        scene.add(em);
        lasers.push({ mesh: em, vz: 20 + ds.aiSkill * 6, homing: false, fromPlayer: false, life: 2.2 });
      }
      if (f.obj.position.z > 12) {
        scene.remove(f.obj);
        fighters.splice(i, 1);
      }
    }

    if (hull <= 0) {
      gameOver = true;
      vexoraSfx.lose();
      const sum = callbacks.onGameOver(score, score >= 500, 'Orbital Wing neutralized — launch again to beat your record!');
      stage.showGameOver('STARFIGHTER DOWN', sum, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }

    baseCamPos.set(shipGroup.position.x * 0.45, shipGroup.position.y * 0.4 + 2.4, 11.4);
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(shipGroup.position.x * 0.5, shipGroup.position.y * 0.5, -18);
    particles.update(dt);
    stage.hudTopEl.innerHTML = `
      <span>🚀 HULL <strong>${'🛡️'.repeat(Math.max(0, hull))}</strong></span>
      <span>🎯 LOCK <strong>${missileCd <= 0 ? 'MISSILE READY' : Math.ceil(missileCd) + 's'}</strong></span>
      <span>🌀 ROLL <strong>${rollTimer > 0 ? 'ACTIVE' : 'SHIFT'}</strong></span>
    `;
    callbacks.onStatus?.(`Starforge Dogfighter 3D · Space Lasers · E Homing Missile · Shift Barrel Roll`);
  };

  const onKeyDown = (e: KeyboardEvent) => addNormalizedKey(keys, e);
  const onKeyUp = (e: KeyboardEvent) => deleteNormalizedKey(keys, e);
  const onPointerDown = () => {
    if (!stage.buildMode.active) fireLasers(false);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    renderer.render(scene, camera);
  };

  reset();
  rafId = requestAnimationFrame(animate);

  return {
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      laserGeo.dispose();
      pLaserMat.dispose();
      missileMat.dispose();
      eLaserMat.dispose();
      fighterMat.dispose();
      stage.dispose();
    },
    getScore: () => score,
    simStep: (dt) => step(dt),
    setDifficulty: (d) => (diff = d),
    setQuality: (q) => stage.applyQuality(q),
    setPaused: (p) => {
      paused = p;
      stage.showPause(p, () => {
        paused = false;
        stage.showPause(false, () => {}, reset);
      }, reset, callbacks.onOpenShop);
    },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(s, 0x38bdf8, 0x0369a1);
      applySkinToTargets(shipModel.skinTargets, nextMat);
      shipMat.dispose();
      shipMat = nextMat;
    },
    toggleBuildMode: () => stage.buildMode.toggle(),
    setWeather: (w) => stage.setWeather(w),
    setTimeOfDay: (t) => stage.setTimeOfDay(t),
    setCameraAngle: (a) => stage.setCameraAngle(a),
    triggerSlowMo: () => stage.triggerSlowMo(),
    triggerSpecial: () => { stage.triggerSpecial(shipGroup.position); },
  };
}

// ============================================================================
// #25 BASTION SIEGE 3D — Medieval Castle Defense + Trebuchet & Arrow Volley
// ============================================================================
export function createBastionSiege3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasShieldUpg = callbacks.ownedUpgrades.includes('upg_shield_core');
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'medieval',
    fov: 54,
    quality: callbacks.quality,
    fogDensity: 0.011,
    shadowArea: 24,
  });
  const { renderer, scene, camera, particles } = stage;

  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 44),
    new THREE.MeshStandardMaterial({
      map: getPbrTexture('stone_dungeon', 8, 10),
      color: 0x475569,
      roughness: 0.72,
    })
  );
  field.rotation.x = -Math.PI / 2;
  field.receiveShadow = true;
  scene.add(field);

  // Towering 3D Stone Citadel Wall + Crenellations + Twin Watchtowers
  let castleMat = createPlayerPbrMaterial(skin, 0x94a3b8, 0x1e293b);
  const castleTargets: THREE.Mesh[] = [];
  const stoneWall = new THREE.Mesh(new THREE.BoxGeometry(20, 4.2, 2.6), castleMat);
  stoneWall.position.set(0, 2.1, 10.5);
  scene.add(stoneWall);
  castleTargets.push(stoneWall);

  const merlonGeo = new THREE.BoxGeometry(1.4, 0.9, 0.8);
  for (let mx = -7.5; mx <= 7.5; mx += 2.5) {
    const merlon = new THREE.Mesh(merlonGeo, castleMat);
    merlon.position.set(mx, 4.6, 9.6);
    merlon.userData.sharedGeo = true;
    scene.add(merlon);
    castleTargets.push(merlon);
  }

  for (const tx of [-9.5, 9.5]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 7.2, 10), castleMat);
    tower.position.set(tx, 3.6, 10.5);
    scene.add(tower);
    castleTargets.push(tower);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.4, 2.8, 10),
      new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.4 })
    );
    roof.position.set(tx, 8.5, 10.5);
    scene.add(roof);
  }

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 20),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  reticle.rotation.x = -Math.PI / 2;
  reticle.position.set(0, 0.08, -2);
  scene.add(reticle);

  const knightMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, metalness: 0.75, roughness: 0.25 });
  const boulderGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.4,
  });

  interface Invader {
    obj: THREE.Group;
    hp: number;
    speed: number;
    isRam: boolean;
  }
  interface Boulder {
    mesh: THREE.Mesh;
    tx: number;
    tz: number;
    t: number;
  }

  let invaders: Invader[] = [];
  let boulders: Boulder[] = [];
  let score = 0;
  let wave = 1;
  let gateHp = hasShieldUpg ? 140 : 100;
  let maxGateHp = gateHp;
  let fireCd = 0;
  let volleyCd = 0;
  let spawnTimer = 0;
  let gameOver = false;
  let rafId = 0;
  let lastTime = performance.now();
  const keys = new Set<string>();
  const raycaster = new THREE.Raycaster();
  const mouseNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const scratchPt = new THREE.Vector3();

  const launchBoulder = (tx: number, tz: number) => {
    if (fireCd > 0 || gameOver || paused || stage.buildMode.active) return;
    fireCd = hasOverclock ? 0.32 : 0.44;
    vexoraSfx.jump();
    const m = new THREE.Mesh(boulderGeo, boulderMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    m.position.set(0, 5.2, 10);
    scene.add(m);
    boulders.push({ mesh: m, tx, tz, t: 0 });
  };

  const triggerArrowRain = () => {
    if (volleyCd > 0 || gameOver || paused || stage.buildMode.active) return;
    volleyCd = 7.0;
    stage.triggerSpecial(reticle.position);
    for (let i = invaders.length - 1; i >= 0; i--) {
      const inv = invaders[i];
      if (inv.obj.position.distanceTo(reticle.position) < 7.5) {
        inv.hp -= 3;
        particles.burst(inv.obj.position, 0xfacc15, 8, 7, 10, 0.8);
      }
    }
  };

  const reset = () => {
    for (const inv of invaders) scene.remove(inv.obj);
    for (const b of boulders) scene.remove(b.mesh);
    invaders = [];
    boulders = [];
    score = 0;
    wave = 1;
    maxGateHp = hasShieldUpg ? 140 : 100;
    gateHp = maxGateHp;
    fireCd = 0;
    volleyCd = 0;
    spawnTimer = 0.6;
    gameOver = false;
    paused = false;
    reticle.position.set(0, 0.08, -2);
    stage.hideOverlays();
    particles.clear();
    callbacks.onScore(0);
    setMobileGamepad({
      dpad: 'arrows',
      a: { label: 'FIRE', key: 'Space' },
      b: { label: 'ARROWS', key: 'KeyQ' },
      x: { label: 'REPAIR', key: 'KeyE' },
    });
  };

  const baseCamPos = new THREE.Vector3(0, 15.5, 19.5);

  const step = (rawDt: number) => {
    if (paused || gameOver || stage.buildMode.active) {
      particles.update(0.016);
      return;
    }
    const dt = rawDt * stage.getTimeScale();
    const ds = difficultyScalar(diff);
    if (fireCd > 0) fireCd -= dt;
    if (volleyCd > 0) volleyCd -= dt;

    let rx = 0;
    let rz = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) rx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) rx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) rz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) rz += 1;
    reticle.position.x = Math.max(-11, Math.min(11, reticle.position.x + rx * 14 * dt));
    reticle.position.z = Math.max(-16, Math.min(8, reticle.position.z + rz * 14 * dt));

    if (keys.has('Space')) launchBoulder(reticle.position.x, reticle.position.z);
    if (keys.has('KeyQ')) triggerArrowRain();
    if (keys.has('KeyE') && gateHp < maxGateHp && score >= 50) {
      gateHp = Math.min(maxGateHp, gateHp + 15);
      score -= 30;
      vexoraSfx.powerup();
      stage.showFloatingPopup('🛠️ GATE REPAIRED +15 HP', '#4ade80');
      keys.delete('KeyE');
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = Math.max(0.72, (1.7 - wave * 0.07) / ds.spawnRate);
      const ramChance = diff === 'rookie' ? 0.16 : diff === 'pro' ? 0.22 : 0.28;
      const isRam = Math.random() < ramChance;
      const obj = isRam ? buildBatteringRamModel() : buildDungeonKnightModel(knightMat, true).group;
      obj.position.set((Math.random() - 0.5) * 16, 0, -18);
      scene.add(obj);
      invaders.push({
        obj,
        hp: isRam ? 3 + Math.floor(wave / 2) : 1,
        speed: (isRam ? 2.2 : 3.9 + wave * 0.22) * ds.speed,
        isRam,
      });
    }

    for (let i = boulders.length - 1; i >= 0; i--) {
      const b = boulders[i];
      b.t += dt * 1.9;
      const p = Math.min(1, b.t);
      b.mesh.position.x = THREE.MathUtils.lerp(0, b.tx, p);
      b.mesh.position.z = THREE.MathUtils.lerp(10, b.tz, p);
      b.mesh.position.y = 5.2 * (1 - p) + Math.sin(p * Math.PI) * 7.5;
      b.mesh.rotation.x += dt * 7;

      if (p >= 1) {
        vexoraSfx.explosion();
        stage.triggerShake(0.28);
        particles.burst(b.mesh.position, 0xf97316, 16, 10, 12, 1.15);
        for (const inv of invaders) {
          if (Math.hypot(inv.obj.position.x - b.tx, inv.obj.position.z - b.tz) < 3.4) {
            inv.hp -= 2;
          }
        }
        scene.remove(b.mesh);
        boulders.splice(i, 1);
      }
    }

    for (let i = invaders.length - 1; i >= 0; i--) {
      const inv = invaders[i];
      if (inv.hp <= 0) {
        particles.burst(inv.obj.position, 0xfacc15, 12, 8, 10, 0.9);
        score += inv.isRam ? 90 : 40;
        callbacks.onScore(score);
        callbacks.onCoinsEarned?.(inv.isRam ? 6 : 2, 'Siege Defense');
        if (score >= wave * 350) {
          wave++;
          stage.showFloatingPopup(`🏰 SIEGE WAVE ${wave}!`, '#facc15');
        }
        scene.remove(inv.obj);
        invaders.splice(i, 1);
        continue;
      }

      inv.obj.position.z += inv.speed * dt;
      if (inv.obj.position.z >= 8.8) {
        const ramDmg = diff === 'apex' ? 20 : 15;
        const knightDmg = diff === 'apex' ? 10 : 7;
        gateHp -= inv.isRam ? ramDmg : knightDmg;
        vexoraSfx.hit();
        stage.triggerShake(0.4);
        particles.burst(inv.obj.position, 0xf43f5e, 14, 8, 10, 1);
        scene.remove(inv.obj);
        invaders.splice(i, 1);
      }
    }

    if (gateHp <= 0) {
      gameOver = true;
      vexoraSfx.lose();
      const sum = callbacks.onGameOver(score, wave >= 4, `Defended the Bastion through Siege Wave ${wave}!`);
      stage.showGameOver('CITADEL BREACHED', sum, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }

    stage.applyShake(baseCamPos, dt);
    camera.lookAt(0, 1.2, -2);
    particles.update(dt);
    stage.hudTopEl.innerHTML = `
      <span>🏰 GATE <strong>${Math.max(0, Math.round(gateHp))}/${maxGateHp}</strong></span>
      <span>⚔️ WAVE <strong>${wave}</strong></span>
      <span>🏹 VOLLEY <strong>${volleyCd <= 0 ? 'READY (Q)' : Math.ceil(volleyCd) + 's'}</strong></span>
    `;
    callbacks.onStatus?.(`Bastion Siege 3D · Click/Space Launch Trebuchet · Q Arrow Rain · E Repair Gate`);
  };

  const onKeyDown = (e: KeyboardEvent) => addNormalizedKey(keys, e);
  const onKeyUp = (e: KeyboardEvent) => deleteNormalizedKey(keys, e);
  const onPointerMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouseNdc, camera);
    if (raycaster.ray.intersectPlane(groundPlane, scratchPt)) {
      reticle.position.x = Math.max(-11, Math.min(11, scratchPt.x));
      reticle.position.z = Math.max(-16, Math.min(8, scratchPt.z));
    }
  };
  const onPointerDown = (e: PointerEvent) => {
    if (stage.buildMode.active) return;
    onPointerMove(e);
    launchBoulder(reticle.position.x, reticle.position.z);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    step(dt);
    renderer.render(scene, camera);
  };

  reset();
  rafId = requestAnimationFrame(animate);

  return {
    restart: reset,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      merlonGeo.dispose();
      knightMat.dispose();
      boulderGeo.dispose();
      boulderMat.dispose();
      stage.dispose();
    },
    getScore: () => score,
    simStep: (dt) => step(dt),
    setDifficulty: (d) => (diff = d),
    setQuality: (q) => stage.applyQuality(q),
    setPaused: (p) => {
      paused = p;
      stage.showPause(p, () => {
        paused = false;
        stage.showPause(false, () => {}, reset);
      }, reset, callbacks.onOpenShop);
    },
    setSkin: (s) => {
      skin = s;
      const nextMat = createPlayerPbrMaterial(s, 0x94a3b8, 0x1e293b);
      applySkinToTargets(castleTargets, nextMat);
      castleMat.dispose();
      castleMat = nextMat;
    },
    toggleBuildMode: () => stage.buildMode.toggle(),
    setWeather: (w) => stage.setWeather(w),
    setTimeOfDay: (t) => stage.setTimeOfDay(t),
    setCameraAngle: (a) => stage.setCameraAngle(a),
    triggerSlowMo: () => stage.triggerSlowMo(),
    triggerSpecial: () => { triggerArrowRain(); },
  };
}
