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
  buildAirHockeyMalletModel,
  buildAirHockeyPuckModel,
  buildBowlingBallModel,
  buildBowlingPinModel,
  buildBoxingMechModel,
  buildRallyCarModel,
  buildSniperDroneModel,
  buildTargetRingModel,
  cachedBasicMat,
  cachedStdMat,
} from '../models3d';
import { vexoraSfx } from '../sfx';
import { mountTouchThumbstickOverlay } from '../touchControls';
import { ActiveMiniGame, DifficultyLevel, MiniGameCallbacks, PlayerSkinId, QualityPreset } from '../types';

// ============================================================================
// #26 APEX DRIFT RALLY 3D — Off-Road Rally Racing with Dust/Mud & Drift Boost
// ============================================================================
export function createApexDriftRally3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;
  const hasOverclock = callbacks.ownedUpgrades.includes('upg_overclock');

  const stage = createUltraThreeStage(container, {
    theme: 'sky',
    fov: 60,
    quality: callbacks.quality,
    fogDensity: 0.012,
    shadowArea: 28,
    bgColor: 0x1e293b,
  });
  const { renderer, scene, camera, particles } = stage;

  // Off-road gravel/dirt ground plane
  const dirtTex = getPbrTexture('asphalt', 12, 60);
  const groundMat = new THREE.MeshStandardMaterial({
    map: dirtTex,
    color: 0x7c5333,
    roughness: 0.88,
    metalness: 0.08,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 260), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -60);
  scene.add(ground);

  // Winding rally track centerline helper
  const trackCenterX = (dist: number) => Math.sin(dist * 0.045) * 6.5 + Math.cos(dist * 0.021) * 3.5;

  // Player & AI Rally Coupes
  let playerMat = createPlayerPbrMaterial(skin, 0xf97316, 0x9a3412);
  const playerCar = buildRallyCarModel(playerMat, false);
  scene.add(playerCar.group);

  const aiMat = cachedStdMat('adr_ai_car', {
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.4,
    metalness: 0.78,
    roughness: 0.22,
  });
  const aiCar = buildRallyCarModel(aiMat, true);
  scene.add(aiCar.group);

  // Pooled road markers, checkpoints & rocks
  const markerGeo = new THREE.BoxGeometry(0.45, 0.9, 0.45);
  const markerMatL = cachedStdMat('adr_mL', { color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.5, metalness: 0.5, roughness: 0.35 });
  const markerMatR = cachedStdMat('adr_mR', { color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5, metalness: 0.5, roughness: 0.35 });
  const gateGeo = new THREE.TorusGeometry(4.8, 0.18, 8, 22, Math.PI);
  const gateMat = cachedStdMat('adr_gate', { color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85, metalness: 0.8, roughness: 0.18 });
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const rockMat = cachedStdMat('adr_rock', { color: 0x57534e, metalness: 0.15, roughness: 0.88 });

  interface RoadSlice {
    dist: number;
    postL: THREE.Mesh;
    postR: THREE.Mesh;
    rock: THREE.Mesh;
  }
  const slices: RoadSlice[] = [];
  for (let i = 0; i < 24; i++) {
    const postL = new THREE.Mesh(markerGeo, markerMatL);
    const postR = new THREE.Mesh(markerGeo, markerMatR);
    const rock = new THREE.Mesh(rockGeo, rockMat);
    postL.userData.sharedGeo = postR.userData.sharedGeo = rock.userData.sharedGeo = true;
    postL.userData.sharedMat = postR.userData.sharedMat = rock.userData.sharedMat = true;
    scene.add(postL, postR, rock);
    slices.push({ dist: i * 5.5, postL, postR, rock });
  }

  interface Gate { dist: number; mesh: THREE.Mesh; passed: boolean }
  const gates: Gate[] = [];
  for (let i = 1; i <= 5; i++) {
    const m = new THREE.Mesh(gateGeo, gateMat);
    m.userData.sharedGeo = true;
    m.userData.sharedMat = true;
    scene.add(m);
    gates.push({ dist: i * 36, mesh: m, passed: false });
  }

  const keys = new Set<string>();
  const baseCamPos = new THREE.Vector3(0, 5.2, 10.2);
  const timer = new THREE.Timer();
  const scratchPos = new THREE.Vector3();

  const STAGE_GOAL = 420;
  let px = 0;
  let pDist = 0;
  let speed = 16;
  let driftCharge = 0;
  let nitro = 100;
  let nitroTimer = 0;
  let aiDist = 4;
  let aiX = 2.2;
  let score = 0;
  let dustTimer = 0;
  let leadNotified = false;
  let gameOver = false;
  let rafId = 0;

  const updateWorldObjects = () => {
    for (const s of slices) {
      while (s.dist < pDist - 12) s.dist += 24 * 5.5;
      const cx = trackCenterX(s.dist);
      const z = pDist - s.dist;
      s.postL.position.set(cx - 5.6, 0.45, z);
      s.postR.position.set(cx + 5.6, 0.45, z);
      const side = Math.sin(s.dist * 1.7) >= 0 ? 1 : -1;
      s.rock.position.set(cx + side * (7.8 + (s.dist % 4)), 0.55, z);
    }
    for (const g of gates) {
      while (g.dist < pDist - 10) {
        g.dist += 5 * 36;
        g.passed = false;
      }
      g.mesh.position.set(trackCenterX(g.dist), 0.1, pDist - g.dist);
    }
  };

  const releaseDrift = () => {
    if (driftCharge >= 0.45 && !paused && !gameOver) {
      nitroTimer = Math.max(nitroTimer, 0.95);
      score += 45;
      callbacks.onScore(score);
      vexoraSfx.coin();
      stage.showFloatingPopup('🔥 DRIFT MINI-BOOST! +45', '#facc15');
    }
    driftCharge = 0;
  };

  const fireNitro = () => {
    if (paused || gameOver || nitro < 28) return;
    nitro = Math.max(0, nitro - 35);
    nitroTimer = 1.65;
    vexoraSfx.launch();
    stage.triggerShake(0.28);
    particles.burst(scratchPos.set(px, 0.5, 2.2), 0xf97316, 16, 10, 6);
  };

  const touchCtrl = mountTouchThumbstickOverlay(container, {
    hints: { up: '▲ GAS', down: '▼ BRK', left: '◀', right: '▶' },
    buttons: [
      { id: 'nitro', label: '⚡ NITRO', tone: 'cyan', onDown: () => fireNitro() },
      { id: 'drift', label: '🔥 DRIFT', tone: 'amber', onUp: () => releaseDrift() },
    ],
  });

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    pDist = 0;
    px = trackCenterX(0) - 1.5;
    speed = 0;
    driftCharge = 0;
    nitro = 100;
    nitroTimer = 0;
    aiDist = 3;
    aiX = trackCenterX(3) + 1.8;
    score = 0;
    leadNotified = false;
    gameOver = false;
    for (let i = 0; i < slices.length; i++) slices[i].dist = i * 5.5;
    for (let i = 0; i < gates.length; i++) {
      gates[i].dist = (i + 1) * 36;
      gates[i].passed = false;
    }
    updateWorldObjects();
    setMobileGamepad(null);
    touchCtrl.setVisible(true);
    callbacks.onScore(0);
    callbacks.onStatus?.('Rally Stage: Push Stick Up / W for Gas, Steer, Drift & Nitro!');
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
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === 'Shift') fireNitro();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'Space') {
      releaseDrift();
    }
    keys.delete(e.code);
  };
  const onBlur = () => {
    keys.clear();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    const stick = touchCtrl.state;
    const gas = keys.has('ArrowUp') || keys.has('KeyW') || (stick.active && stick.y < -0.14);
    const keySteer = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    const steer = keySteer !== 0 ? keySteer : (stick.active && Math.abs(stick.x) > 0.08 ? stick.x : 0);
    const braking = keys.has('ArrowDown') || keys.has('KeyS') || (stick.active && stick.y > 0.28);
    const drifting = (keys.has('Space') || touchCtrl.isButtonHeld('drift')) && Math.abs(steer) > 0.12 && speed > 6;

    nitroTimer = Math.max(0, nitroTimer - dt);
    const topSpd = (nitroTimer > 0 ? 35 : 26) * (hasOverclock ? 1.1 : 1.0);
    if (gas || nitroTimer > 0) {
      speed += (topSpd - speed) * Math.min(1, dt * 3.6);
    } else if (braking) {
      speed = Math.max(0, speed - 26 * dt);
    } else {
      speed = Math.max(0, speed - 12 * dt);
    }

    const centerX = trackCenterX(pDist);
    const offRoad = Math.abs(px - centerX) > 5.2;
    if (offRoad) speed *= Math.max(0.25, 1 - dt * 1.45);

    const steerRate = (drifting ? 18.0 : 14.2) * (0.45 + 0.55 * Math.min(1, speed / 10));
    px += steer * steerRate * dt;
    px = THREE.MathUtils.clamp(px, -16, 16);
    pDist += speed * dt;
    score = Math.max(score, Math.floor(pDist * 1.4));

    if (drifting) {
      driftCharge = Math.min(1, driftCharge + dt * 0.9);
      nitro = Math.min(100, nitro + dt * 14);
    } else {
      nitro = Math.min(100, nitro + dt * 4);
    }

    // Gravel dust & mud particles
    dustTimer -= dt;
    if (dustTimer <= 0 && (drifting || offRoad || nitroTimer > 0)) {
      dustTimer = 0.07;
      const col = nitroTimer > 0 ? 0xf97316 : offRoad ? 0x78350f : 0xd6b588;
      particles.burst(scratchPos.set(px + (Math.random() - 0.5) * 1.1, 0.25, 1.8), col, 5, 4.5, 9, 0.9);
    }

    // Checkpoints
    for (const g of gates) {
      if (!g.passed && pDist >= g.dist) {
        g.passed = true;
        if (Math.abs(px - trackCenterX(g.dist)) < 5.1) {
          score += 60;
          nitro = Math.min(100, nitro + 25);
          callbacks.onScore(score);
          callbacks.onCoinsEarned?.(4, 'Rally Checkpoint');
          vexoraSfx.coin();
          stage.showFloatingPopup('🏁 CHECKPOINT +60', '#38bdf8');
        }
      }
    }

    // Fair AI Rival Rally Car (slides slightly wide in corners, beatable on all difficulties)
    const aiPace = (18.2 + ds.aiSkill * 6.4) * (0.92 + Math.sin(performance.now() * 0.0017) * 0.09);
    aiDist += aiPace * dt;
    const aiTargetX = trackCenterX(aiDist) + Math.sin(aiDist * 0.09) * 1.9;
    aiX += (aiTargetX - aiX) * Math.min(1, dt * 4.5);

    if (!leadNotified && pDist > aiDist + 3) {
      leadNotified = true;
      stage.triggerAiReaction('player_score', 'You overtook the AI Rally Car!');
    } else if (leadNotified && aiDist > pDist + 5) {
      leadNotified = false;
      stage.triggerAiReaction('ai_score', 'AI reclaimed the rally lead!');
    }

    // Position cars & spin wheels
    playerCar.group.position.set(px, 0, 0);
    playerCar.group.rotation.y = -steer * (drifting ? 0.38 : 0.16);
    playerCar.group.rotation.z = steer * 0.06;
    for (const w of playerCar.wheels) w.rotation.x -= speed * dt * 0.7;

    aiCar.group.position.set(aiX, 0, pDist - aiDist);
    aiCar.group.rotation.y = THREE.MathUtils.clamp((trackCenterX(aiDist + 3) - aiX) * 0.08, -0.32, 0.32);
    for (const w of aiCar.wheels) w.rotation.x -= aiPace * dt * 0.7;

    dirtTex.offset.y = -pDist * 0.05;
    updateWorldObjects();

    baseCamPos.set(px * 0.72 + centerX * 0.28, 4.9, 9.8);
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(px * 0.5 + centerX * 0.5, 1.1, -14);

    callbacks.onScore(score);
    const pct = Math.min(100, Math.round((pDist / STAGE_GOAL) * 100));
    const posStr = pDist >= aiDist ? '1st 🥇' : '2nd 🥈';
    stage.hudTopEl.innerHTML = `<span>🏁 ${posStr} · ${pct}%</span><span>⚡ Nitro: ${Math.round(nitro)}%</span><span>💨 ${Math.round(speed * 5)} km/h</span>`;

    if (pDist >= STAGE_GOAL || aiDist >= STAGE_GOAL) {
      gameOver = true;
      const won = pDist >= aiDist;
      if (won) {
        score += 200;
        callbacks.onScore(score);
        vexoraSfx.win();
      } else {
        vexoraSfx.lose();
      }
      stage.triggerAiReaction(won ? 'player_win' : 'player_lose', won ? '1st Place Rally Finish!' : 'AI crossed the finish first');
      const summary = callbacks.onGameOver(
        score,
        won,
        won ? `Won the ${ds.label} Gravel Rally Stage!` : `AI Rally Car finished ahead (${ds.label})`
      );
      touchCtrl.setVisible(false);
      stage.showGameOver(won ? 'Rally Stage Victory!' : 'Stage Complete!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    if (document.hidden) return;
    timer.update(now);
    step(Math.min(0.05, timer.getDelta() * stage.getTimeScale()));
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
      const nextMat = createPlayerPbrMaterial(skin, 0xf97316, 0x9a3412);
      applySkinToTargets(playerCar.skinTargets, nextMat);
      playerMat.dispose();
      playerMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      touchCtrl.destroy();
      groundMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #27 NEON STRIKE BOWLING 3D — Realistic Alley, Lathe Pins & AI Bowler
// ============================================================================
export function createNeonStrikeBowling3D(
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
    fogDensity: 0.014,
    shadowArea: 22,
    bgColor: 0x090d1f,
  });
  const { renderer, scene, camera, particles } = stage;

  // Polished maple bowling lane + neon gutters
  const laneTex = getPbrTexture('wood_walnut', 2, 14);
  const laneMat = new THREE.MeshStandardMaterial({
    map: laneTex,
    color: 0xd9a066,
    roughness: 0.18,
    metalness: 0.12,
  });
  const lane = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.3, 28), laneMat);
  lane.position.set(0, -0.15, -6);
  scene.add(lane);

  const gutterMat = cachedStdMat('nb_gutter', { color: 0x0f172a, metalness: 0.75, roughness: 0.25 });
  const railGlowMat = cachedBasicMat('nb_rail', { color: 0xec4899 });
  for (const side of [-1, 1]) {
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 28), gutterMat);
    gutter.position.set(side * 2.85, -0.22, -6);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 28), railGlowMat);
    rail.position.set(side * 3.35, 0.05, -6);
    scene.add(gutter, rail);
  }

  // Back neon bumper arch
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.14, 10, 24, Math.PI),
    cachedStdMat('nb_arch', { color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.9, metalness: 0.85, roughness: 0.15 })
  );
  arch.position.set(0, 0.2, -19.5);
  scene.add(arch);

  // Aim guide arrow
  const aimGuide = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.04, 5.2),
    cachedBasicMat('nb_aim', { color: 0x38bdf8 })
  );
  aimGuide.position.set(0, 0.04, 3.6);
  scene.add(aimGuide);

  // Bowling ball
  let ballMat = createPlayerPbrMaterial(skin, 0xec4899, 0x9d174d);
  const ballModel = buildBowlingBallModel(ballMat);
  scene.add(ballModel.group);

  // 10 Lathe-sculpted pins
  interface PinState {
    group: THREE.Group;
    x: number;
    z: number;
    vx: number;
    vz: number;
    vy: number;
    fallen: boolean;
    rotX: number;
    rotZ: number;
  }
  const pins: PinState[] = [];
  const pinRows = [
    [0],
    [-0.55, 0.55],
    [-1.1, 0, 1.1],
    [-1.65, -0.55, 0.55, 1.65],
  ];
  for (let r = 0; r < pinRows.length; r++) {
    for (const px0 of pinRows[r]) {
      const g = buildBowlingPinModel();
      scene.add(g);
      pins.push({ group: g, x: px0, z: -14.2 - r * 0.95, vx: 0, vz: 0, vy: 0, fallen: false, rotX: 0, rotZ: 0 });
    }
  }

  // Contextual Mobile Action Bar (works on phones & desktop)
  const mobileBar = document.createElement('div');
  mobileBar.className = 'vx-mobile-action-bar';
  mobileBar.innerHTML = `
    <button type="button" class="vx-touch-btn" data-nb-left>◀ Aim</button>
    <button type="button" class="vx-touch-btn primary" data-nb-roll>🎳 ROLL BALL</button>
    <button type="button" class="vx-touch-btn" data-nb-right>Aim ▶</button>
  `;
  container.appendChild(mobileBar);

  const baseCamPos = new THREE.Vector3(0, 4.4, 11.4);
  const timer = new THREE.Timer();
  const keys = new Set<string>();
  const TOTAL_FRAMES = 5;

  let phase: 'aim' | 'rolling' | 'settle' = 'aim';
  let frame = 1;
  let rollInFrame = 1;
  let score = 0;
  let aiScore = 0;
  let aimX = 0;
  let powerPhase = 0;
  let ballX = 0;
  let ballZ = 6.2;
  let ballVx = 0;
  let ballVz = 0;
  let ballSpin = 0;
  let settleTimer = 0;
  let knockedBeforeRoll = 0;
  let gameOver = false;
  let rafId = 0;

  const resetPins = () => {
    let idx = 0;
    for (let r = 0; r < pinRows.length; r++) {
      for (const px0 of pinRows[r]) {
        const p = pins[idx++];
        p.x = px0;
        p.z = -14.2 - r * 0.95;
        p.vx = 0;
        p.vz = 0;
        p.vy = 0;
        p.fallen = false;
        p.rotX = 0;
        p.rotZ = 0;
        p.group.visible = true;
        p.group.position.set(p.x, 0, p.z);
        p.group.rotation.set(0, 0, 0);
      }
    }
  };

  const prepRoll = () => {
    phase = 'aim';
    ballX = aimX;
    ballZ = 6.2;
    ballVx = 0;
    ballVz = 0;
    ballModel.group.position.set(ballX, 0.46, ballZ);
    aimGuide.visible = true;
  };

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    frame = 1;
    rollInFrame = 1;
    score = 0;
    aiScore = 0;
    aimX = 0;
    gameOver = false;
    resetPins();
    prepRoll();
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('Frame 1/5 • Aim left/right & tap Space / ROLL BALL to bowl!');
  };

  const launchBall = () => {
    if (paused || gameOver || phase !== 'aim') return;
    phase = 'rolling';
    aimGuide.visible = false;
    knockedBeforeRoll = pins.filter((p) => p.fallen).length;
    const power = 0.72 + Math.abs(Math.sin(powerPhase)) * 0.35;
    ballVz = -23 * power;
    ballVx = -aimX * 0.14;
    ballSpin = (aimX >= 0 ? -1 : 1) * 1.45;
    vexoraSfx.launch();
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  let dragging = false;
  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver || phase !== 'aim') return;
    dragging = true;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    aimX = THREE.MathUtils.clamp(nx * 2.2, -2.0, 2.0);
  };
  const onPMove = (e: PointerEvent) => {
    if (!dragging || paused || gameOver || phase !== 'aim') return;
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    aimX = THREE.MathUtils.clamp(nx * 2.2, -2.0, 2.0);
  };
  const onPUp = () => { dragging = false; };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); launchBall(); }
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

  mobileBar.querySelector('[data-nb-left]')?.addEventListener('pointerdown', () => { aimX = Math.max(-2.0, aimX - 0.38); });
  mobileBar.querySelector('[data-nb-right]')?.addEventListener('pointerdown', () => { aimX = Math.min(2.0, aimX + 0.38); });
  mobileBar.querySelector('[data-nb-roll]')?.addEventListener('click', () => launchBall());

  renderer.domElement.addEventListener('pointerdown', onPDown);
  renderer.domElement.addEventListener('pointermove', onPMove);
  window.addEventListener('pointerup', onPUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);

    if (phase === 'aim') {
      powerPhase += dt * 3.1;
      const move = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      aimX = THREE.MathUtils.clamp(aimX + move * 3.2 * dt, -2.0, 2.0);
      ballX = aimX;
      ballModel.group.position.set(ballX, 0.46, ballZ);
      aimGuide.position.set(aimX, 0.04, 3.2);
      const pwrPct = Math.round((0.5 + Math.abs(Math.sin(powerPhase)) * 0.5) * 100);
      stage.hudTopEl.innerHTML = `<span>🎳 Frame ${frame}/${TOTAL_FRAMES} (Roll ${rollInFrame})</span><span>⭐ You: ${score} · 🤖 AI: ${aiScore}</span><span>⚡ Power: ${pwrPct}%</span>`;
    } else if (phase === 'rolling') {
      ballVx += ballSpin * dt * 0.45;
      ballX += ballVx * dt;
      ballZ += ballVz * dt;
      // Gutter clamp
      if (Math.abs(ballX) > 2.35) {
        ballX = Math.sign(ballX) * 2.8;
        ballVx = 0;
        ballSpin = 0;
      }
      ballModel.group.position.set(ballX, 0.46, ballZ);
      ballModel.group.rotation.x += ballVz * dt * 1.4;

      // Ball -> Pin collisions
      for (const p of pins) {
        if (p.fallen) continue;
        const d = Math.hypot(ballX - p.x, ballZ - p.z);
        if (d < 0.78) {
          p.fallen = true;
          const nx = (p.x - ballX) / Math.max(0.01, d);
          const nz = (p.z - ballZ) / Math.max(0.01, d);
          p.vx = nx * 8.5 + (Math.random() - 0.5) * 2.5;
          p.vz = nz * 10.5 - 3.5;
          p.vy = 2.8;
          vexoraSfx.hit();
          particles.burst(p.group.position, 0xfacc15, 6, 6, 10);
        }
      }

      if (ballZ < -19.2) {
        phase = 'settle';
        settleTimer = 1.05;
      }
    } else if (phase === 'settle') {
      settleTimer -= dt;
      if (settleTimer <= 0) {
        const totalKnocked = pins.filter((p) => p.fallen).length;
        const newlyKnocked = totalKnocked - knockedBeforeRoll;
        const isStrike = rollInFrame === 1 && totalKnocked === 10;
        const isSpare = rollInFrame === 2 && totalKnocked === 10;
        const pts = newlyKnocked * 10 + (isStrike ? 50 : isSpare ? 25 : 0);
        score += pts;
        callbacks.onScore(score);

        if (isStrike) {
          vexoraSfx.win();
          stage.triggerShake(0.35);
          stage.showFloatingPopup('🎳 STRIKE! +150', '#facc15');
          stage.triggerAiReaction('player_score', 'STRIKE!');
          callbacks.onCoinsEarned?.(8, 'Bowling Strike');
        } else if (isSpare) {
          vexoraSfx.coin();
          stage.showFloatingPopup('✨ SPARE! +25', '#38bdf8');
        }

        if (isStrike || rollInFrame === 2) {
          // Fair AI Bowler takes its frame
          const aiFramePins = Math.min(10, Math.max(4, Math.round(5 + ds.aiSkill * 4.2 + (Math.random() - 0.45) * 3)));
          const aiFramePts = aiFramePins * 10 + (aiFramePins === 10 ? 35 : 0);
          aiScore += aiFramePts;
          if (aiFramePins === 10) stage.triggerAiReaction('ai_score', 'AI rolled a Strike!');

          frame += 1;
          rollInFrame = 1;
          if (frame > TOTAL_FRAMES) {
            gameOver = true;
            const won = score >= aiScore;
            if (won) vexoraSfx.win(); else vexoraSfx.lose();
            stage.triggerAiReaction(won ? 'player_win' : 'player_lose', `You ${score} vs AI ${aiScore}`);
            const summary = callbacks.onGameOver(
              score,
              won,
              won ? `Outbowled ${ds.label} AI (${score} vs ${aiScore})!` : `AI Bowler won (${aiScore} vs ${score})`
            );
            stage.showGameOver(won ? 'Bowling Champion!' : 'Alley Match Over', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
            return;
          }
          resetPins();
        } else {
          // Hide fallen pins for roll 2
          for (const p of pins) if (p.fallen) p.group.visible = false;
          rollInFrame = 2;
        }
        prepRoll();
      }
    }

    // Pin-to-pin domino physics & tumbling
    for (let i = 0; i < pins.length; i++) {
      const p = pins[i];
      if (!p.fallen || !p.group.visible) continue;
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.group.position.x = p.x;
      p.group.position.z = p.z;
      p.group.position.y = Math.max(0.18, p.group.position.y + p.vy * dt);
      p.rotX = Math.min(Math.PI / 2, p.rotX + dt * 7.5);
      p.rotZ += p.vx * dt * 0.45;
      p.group.rotation.set(p.rotX, 0, p.rotZ);

      for (let j = 0; j < pins.length; j++) {
        if (i === j || pins[j].fallen) continue;
        const o = pins[j];
        if (Math.hypot(p.x - o.x, p.z - o.z) < 0.72) {
          o.fallen = true;
          o.vx = p.vx * 0.65 + (o.x - p.x) * 4;
          o.vz = p.vz * 0.65 - 2.4;
          o.vy = 2.0;
        }
      }
    }

    const camZ = phase === 'rolling' ? Math.max(-4, ballZ + 7.5) : 11.4;
    baseCamPos.set(ballX * 0.35, 4.4, camZ);
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(0, 0.7, -11);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta() * stage.getTimeScale()));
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
      const nextMat = createPlayerPbrMaterial(skin, 0xec4899, 0x9d174d);
      applySkinToTargets(ballModel.skinTargets, nextMat);
      ballMat.dispose();
      ballMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      mobileBar.remove();
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      renderer.domElement.removeEventListener('pointermove', onPMove);
      window.removeEventListener('pointerup', onPUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      laneMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #28 SKYLINE SNIPER 3D — Wind Drift, 2.5x Scope Zoom & Armored Drones
// ============================================================================
export function createSkylineSniper3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'neon',
    fov: 52,
    quality: callbacks.quality,
    fogDensity: 0.011,
    shadowArea: 24,
    bgColor: 0x070d1e,
  });
  const { renderer, scene, camera, particles } = stage;

  // Neon rooftop skyline backdrop
  const bldgMat = cachedStdMat('ss_bldg', { color: 0x111827, metalness: 0.55, roughness: 0.45 });
  const winGlowMat = cachedBasicMat('ss_win', { color: 0x38bdf8 });
  for (let i = -5; i <= 5; i++) {
    const h = 10 + ((Math.abs(i * 7) % 9) * 1.4);
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, h, 4.2), bldgMat);
    b.position.set(i * 5.2, h / 2 - 8, -32 - (Math.abs(i) % 3) * 4);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 4.3), winGlowMat);
    strip.position.set(i * 5.2, h - 8.2, -32 - (Math.abs(i) % 3) * 4);
    scene.add(b, strip);
  }

  // Tactical Scope Crosshair Overlay
  const scopeOverlay = document.createElement('div');
  scopeOverlay.style.cssText =
    'position:absolute;inset:0;pointer-events:none;z-index:20;display:flex;align-items:center;justify-content:center;';
  scopeOverlay.innerHTML = `
    <div data-reticle style="width:74px;height:74px;border-radius:50%;border:2px solid rgba(56,189,248,0.85);box-shadow:0 0 18px rgba(56,189,248,0.35);position:relative;transition:transform 0.15s ease;">
      <div style="position:absolute;left:50%;top:-14px;bottom:-14px;width:1.5px;background:rgba(56,189,248,0.7);transform:translateX(-50%)"></div>
      <div style="position:absolute;top:50%;left:-14px;right:-14px;height:1.5px;background:rgba(56,189,248,0.7);transform:translateY(-50%)"></div>
      <div style="position:absolute;left:50%;top:50%;width:6px;height:6px;border-radius:50%;background:#f43f5e;transform:translate(-50%,-50%)"></div>
    </div>
  `;
  container.appendChild(scopeOverlay);
  const reticleEl = scopeOverlay.querySelector<HTMLElement>('[data-reticle]')!;

  // Mobile Scope + Fire Action Bar
  const mobileBar = document.createElement('div');
  mobileBar.className = 'vx-mobile-action-bar';
  mobileBar.innerHTML = `
    <button type="button" class="vx-touch-btn" data-ss-scope>🔭 2.5x Scope</button>
    <button type="button" class="vx-touch-btn accent" data-ss-fire>🎯 FIRE</button>
  `;
  container.appendChild(mobileBar);

  interface SniperTarget {
    group: THREE.Group;
    rotors: THREE.Mesh[];
    vx: number;
    vy: number;
    z: number;
    isGold: boolean;
    radius: number;
  }
  let targets: SniperTarget[] = [];
  let yaw = 0;
  let pitch = 0;
  let scoped = false;
  let windX = 0.6;
  let timeLeft = 45;
  let score = 0;
  let aiScore = 0;
  let fireCd = 0;
  let windCd = 6;
  let gameOver = false;
  let rafId = 0;
  const timer = new THREE.Timer();
  const baseCamPos = new THREE.Vector3(0, 1.8, 6);
  const raycaster = new THREE.Raycaster();
  const scratchNdc = new THREE.Vector2();

  const clearTargets = () => {
    for (const t of targets) scene.remove(t.group);
    targets = [];
  };

  const spawnTarget = () => {
    const isGold = Math.random() < 0.25;
    const isDrone = Math.random() < 0.65;
    const z = -12 - Math.random() * 14;
    const x = (Math.random() - 0.5) * 14;
    const y = 0.5 + Math.random() * 5.2;
    let group: THREE.Group;
    let rotors: THREE.Mesh[] = [];
    if (isDrone) {
      const dm = buildSniperDroneModel(isGold);
      group = dm.group;
      rotors = dm.rotors;
    } else {
      group = buildTargetRingModel(isGold ? 'gold' : 'normal');
    }
    group.position.set(x, y, z);
    scene.add(group);
    const spd = (1.6 + Math.random() * 2.2) * difficultyScalar(diff).speed;
    targets.push({
      group,
      rotors,
      vx: (Math.random() < 0.5 ? -1 : 1) * spd,
      vy: (Math.random() - 0.5) * 0.9,
      z,
      isGold,
      radius: isDrone ? 1.15 : 1.05,
    });
  };

  const toggleScope = () => {
    scoped = !scoped;
    camera.fov = scoped ? 24 : 52;
    camera.updateProjectionMatrix();
    reticleEl.style.transform = scoped ? 'scale(1.65)' : 'scale(1)';
    vexoraSfx.click();
  };

  const fireShot = () => {
    if (paused || gameOver || fireCd > 0) return;
    fireCd = 0.34;
    vexoraSfx.laser();
    stage.triggerShake(scoped ? 0.14 : 0.24);

    // Apply live crosswind drift in NDC space
    const windShiftNdc = windX * 0.022;
    scratchNdc.set(windShiftNdc, 0);
    raycaster.setFromCamera(scratchNdc, camera);

    let bestHit: SniperTarget | null = null;
    let bestDist = Infinity;
    for (const t of targets) {
      const distToRay = raycaster.ray.distanceToPoint(t.group.position);
      const hitRad = t.radius * (scoped ? 1.18 : 1.02);
      if (distToRay <= hitRad) {
        const d = t.group.position.distanceTo(camera.position);
        if (d < bestDist) {
          bestDist = d;
          bestHit = t;
        }
      }
    }

    if (bestHit) {
      const pts = Math.round((bestHit.isGold ? 90 : 45) * (scoped ? 1.5 : 1.0));
      score += pts;
      callbacks.onScore(score);
      if (bestHit.isGold) callbacks.onCoinsEarned?.(5, 'Golden Drone Sniped');
      vexoraSfx.explosion();
      particles.burst(bestHit.group.position, bestHit.isGold ? 0xfacc15 : 0x38bdf8, 18, 9, 8);
      stage.showFloatingPopup(scoped ? `🎯 SCOPED +${pts}` : `💥 HIT +${pts}`, bestHit.isGold ? '#facc15' : '#38bdf8');
      scene.remove(bestHit.group);
      targets = targets.filter((x) => x !== bestHit);
      spawnTarget();
    } else {
      stage.showFloatingPopup('💨 WIND MISS', '#94a3b8');
    }
  };

  const reset = () => {
    clearTargets();
    particles.clear();
    stage.hideOverlays();
    paused = false;
    yaw = 0;
    pitch = 0.04;
    scoped = false;
    camera.fov = 52;
    camera.updateProjectionMatrix();
    reticleEl.style.transform = 'scale(1)';
    windX = (Math.random() - 0.5) * 3.0;
    timeLeft = 45;
    score = 0;
    aiScore = 0;
    fireCd = 0;
    gameOver = false;
    for (let i = 0; i < 5; i++) spawnTarget();
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('Drag to Aim • Shift / Scope Btn for 2.5x Zoom • Click / Fire to Snipe!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  let dragging = false;
  let lastPx = 0;
  let lastPy = 0;
  let movedDist = 0;
  const onPDown = (e: PointerEvent) => {
    if (paused || gameOver) return;
    if (e.button === 2) { toggleScope(); return; }
    dragging = true;
    lastPx = e.clientX;
    lastPy = e.clientY;
    movedDist = 0;
  };
  const onPMove = (e: PointerEvent) => {
    if (paused || gameOver) return;
    if (!dragging && e.pointerType === 'mouse') {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      yaw = THREE.MathUtils.clamp(-nx * 0.55, -0.58, 0.58);
      pitch = THREE.MathUtils.clamp(-ny * 0.34 + 0.06, -0.25, 0.38);
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastPx;
    const dy = e.clientY - lastPy;
    lastPx = e.clientX;
    lastPy = e.clientY;
    movedDist += Math.hypot(dx, dy);
    const sens = scoped ? 0.0018 : 0.0036;
    yaw = THREE.MathUtils.clamp(yaw - dx * sens, -0.58, 0.58);
    pitch = THREE.MathUtils.clamp(pitch - dy * sens, -0.25, 0.38);
  };
  const onPUp = () => {
    if (dragging && movedDist < 10) fireShot();
    dragging = false;
  };
  const onCtx = (e: Event) => e.preventDefault();
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    if (e.code === 'Space') { e.preventDefault(); fireShot(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') toggleScope();
  };

  mobileBar.querySelector('[data-ss-scope]')?.addEventListener('click', () => toggleScope());
  mobileBar.querySelector('[data-ss-fire]')?.addEventListener('click', () => fireShot());
  renderer.domElement.addEventListener('pointerdown', onPDown);
  renderer.domElement.addEventListener('pointermove', onPMove);
  renderer.domElement.addEventListener('contextmenu', onCtx);
  window.addEventListener('pointerup', onPUp);
  window.addEventListener('keydown', onKeyDown);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    fireCd = Math.max(0, fireCd - dt);
    timeLeft = Math.max(0, timeLeft - dt);
    windCd -= dt;
    if (windCd <= 0) {
      windCd = 6.5;
      windX = (Math.random() - 0.5) * 3.6;
    }

    // Fair AI Spotter score pace
    aiScore += dt * (4.8 + ds.aiSkill * 7.2);

    for (const t of targets) {
      t.group.position.x += t.vx * dt;
      t.group.position.y += t.vy * dt;
      if (Math.abs(t.group.position.x) > 9.5) t.vx *= -1;
      if (t.group.position.y < 0.2 || t.group.position.y > 6.4) t.vy *= -1;
      for (const r of t.rotors) r.rotation.y += dt * 28;
    }

    stage.applyShake(baseCamPos, dt);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;

    const windDir = windX >= 0 ? `→ ${Math.abs(windX).toFixed(1)}` : `← ${Math.abs(windX).toFixed(1)}`;
    stage.hudTopEl.innerHTML = `<span>⏱️ ${Math.ceil(timeLeft)}s</span><span>🌬️ Wind ${windDir}</span><span>🎯 You: ${score} · 🤖 AI: ${Math.floor(aiScore)}</span>`;

    if (timeLeft <= 0) {
      gameOver = true;
      const won = score >= aiScore;
      if (won) vexoraSfx.win(); else vexoraSfx.lose();
      stage.triggerAiReaction(won ? 'player_win' : 'player_lose', `You ${score} vs AI ${Math.floor(aiScore)}`);
      const summary = callbacks.onGameOver(
        score,
        won,
        won ? `Outsniped ${ds.label} AI (${score} vs ${Math.floor(aiScore)})!` : `AI Marksman edged ahead (${Math.floor(aiScore)})`
      );
      stage.showGameOver(won ? 'Contract Complete!' : 'Time Up!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
    }
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta() * stage.getTimeScale()));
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
      scopeOverlay.remove();
      mobileBar.remove();
      clearTargets();
      renderer.domElement.removeEventListener('pointerdown', onPDown);
      renderer.domElement.removeEventListener('pointermove', onPMove);
      renderer.domElement.removeEventListener('contextmenu', onCtx);
      window.removeEventListener('pointerup', onPUp);
      window.removeEventListener('keydown', onKeyDown);
      stage.dispose();
    },
  };
}

// ============================================================================
// #29 HYPER-AIR HOCKEY 3D — High-Speed Illuminated Table vs Fair Reactive AI
// ============================================================================
export function createHyperAirHockey3D(
  container: HTMLElement,
  callbacks: MiniGameCallbacks
): ActiveMiniGame {
  let diff: DifficultyLevel = callbacks.difficulty;
  let skin: PlayerSkinId = callbacks.activeSkin;
  let paused = false;

  const stage = createUltraThreeStage(container, {
    theme: 'arena',
    fov: 48,
    quality: callbacks.quality,
    fogDensity: 0.008,
    shadowArea: 22,
    bgColor: 0x060b18,
  });
  const { renderer, scene, camera, particles } = stage;

  const TW = 9.4;
  const TL = 15.6;
  const GOAL_HALF = 2.05;

  // Illuminated Air Hockey Table surface
  const tableTex = getPbrTexture('metal_grid', 4, 7);
  const tableMat = new THREE.MeshStandardMaterial({
    map: tableTex,
    color: 0x0f172a,
    metalness: 0.45,
    roughness: 0.16,
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(TW, 0.4, TL), tableMat);
  deck.position.y = -0.2;
  scene.add(deck);

  // Center neon line & circle
  const centerLine = new THREE.Mesh(
    new THREE.BoxGeometry(TW - 0.3, 0.03, 0.12),
    cachedBasicMat('ah_cline', { color: 0x38bdf8 })
  );
  centerLine.position.y = 0.02;
  const centerCircle = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.06, 8, 28),
    cachedBasicMat('ah_ccirc', { color: 0x38bdf8 })
  );
  centerCircle.rotation.x = Math.PI / 2;
  centerCircle.position.y = 0.02;
  scene.add(centerLine, centerCircle);

  // Glowing side rails
  const railMat = cachedStdMat('ah_rail', { color: 0x1e293b, emissive: 0x0284c7, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, TL + 0.4), railMat);
    sideRail.position.set(side * (TW / 2 + 0.18), 0.24, 0);
    scene.add(sideRail);

    // End walls leaving goal slot open in middle
    const segW = (TW / 2 - GOAL_HALF);
    for (const end of [-1, 1]) {
      const endSeg = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.48, 0.36), railMat);
      endSeg.position.set(side * (GOAL_HALF + segW / 2), 0.24, end * (TL / 2 + 0.18));
      scene.add(endSeg);
    }
  }

  // Player & AI Mallets + Puck
  let playerMat = createPlayerPbrMaterial(skin, 0x06b6d4, 0x0369a1);
  const playerMallet = buildAirHockeyMalletModel(playerMat, false);
  scene.add(playerMallet.group);

  const aiMat = cachedStdMat('ah_ai_mal', { color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.5, metalness: 0.78, roughness: 0.2 });
  const aiMallet = buildAirHockeyMalletModel(aiMat, true);
  scene.add(aiMallet.group);

  const puck = buildAirHockeyPuckModel();
  scene.add(puck);

  const baseCamPos = new THREE.Vector3(0, 14.5, 11.2);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0, 0.6);

  const raycaster = new THREE.Raycaster();
  const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const scratchNdc = new THREE.Vector2();
  const scratchHit = new THREE.Vector3();
  const keys = new Set<string>();
  const timer = new THREE.Timer();

  const WIN_GOALS = 7;
  let px = 0;
  let pz = 5.2;
  let pvx = 0;
  let pvz = 0;
  let targetPx = 0;
  let targetPz = 5.2;

  let ax = 0;
  let az = -5.2;
  let avx = 0;
  let avz = 0;

  let puckX = 0;
  let puckZ = 0;
  let puckVx = 0;
  let puckVz = 0;
  let playerGoals = 0;
  let aiGoals = 0;
  let score = 0;
  let serveTimer = 0.6;
  let gameOver = false;
  let rafId = 0;

  const resetPuck = (towardPlayer: boolean) => {
    puckX = 0;
    puckZ = towardPlayer ? 1.2 : -1.2;
    puckVx = (Math.random() - 0.5) * 3.5;
    puckVz = towardPlayer ? 4.5 : -4.5;
    serveTimer = 0.55;
  };

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    px = 0; pz = 5.2; targetPx = 0; targetPz = 5.2;
    ax = 0; az = -5.2;
    playerGoals = 0;
    aiGoals = 0;
    score = 0;
    gameOver = false;
    resetPuck(true);
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('Drag / Move Mouse or WASD to smash the puck! First to 7 goals wins!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const updatePointerTarget = (e: PointerEvent) => {
    if (paused || gameOver) return;
    const rect = renderer.domElement.getBoundingClientRect();
    scratchNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(scratchNdc, camera);
    if (raycaster.ray.intersectPlane(tablePlane, scratchHit)) {
      targetPx = THREE.MathUtils.clamp(scratchHit.x, -TW / 2 + 0.85, TW / 2 - 0.85);
      targetPz = THREE.MathUtils.clamp(scratchHit.z, 0.85, TL / 2 - 0.85);
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    keys.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

  renderer.domElement.addEventListener('pointermove', updatePointerTarget);
  renderer.domElement.addEventListener('pointerdown', updatePointerTarget);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const collideMallet = (mx: number, mz: number, mvx: number, mvz: number, isAi: boolean) => {
    const dx = puckX - mx;
    const dz = puckZ - mz;
    const dist = Math.hypot(dx, dz);
    const minDist = 1.28;
    if (dist < minDist && dist > 0.0001) {
      const nx = dx / dist;
      const nz = dz / dist;
      puckX = mx + nx * minDist;
      puckZ = mz + nz * minDist;
      const relSpeed = Math.max(8.5, Math.hypot(puckVx, puckVz) * 0.92 + Math.hypot(mvx, mvz) * 0.72);
      const clampedSpd = Math.min(24, relSpeed);
      puckVx = nx * clampedSpd + mvx * 0.35;
      puckVz = nz * clampedSpd + mvz * 0.35;
      vexoraSfx.hit();
      particles.burst(puck.position, isAi ? 0xf43f5e : 0x38bdf8, 8, 7, 10, 0.75);
    }
  };

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);

    // Keyboard fallback + smooth pointer follow
    const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    const kz = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    if (kx !== 0 || kz !== 0) {
      targetPx = THREE.MathUtils.clamp(targetPx + kx * 14 * dt, -TW / 2 + 0.85, TW / 2 - 0.85);
      targetPz = THREE.MathUtils.clamp(targetPz + kz * 14 * dt, 0.85, TL / 2 - 0.85);
    }
    const prevPx = px;
    const prevPz = pz;
    px += (targetPx - px) * Math.min(1, dt * 18);
    pz += (targetPz - pz) * Math.min(1, dt * 18);
    pvx = (px - prevPx) / Math.max(0.004, dt);
    pvz = (pz - prevPz) / Math.max(0.004, dt);

    // Fair AI Striker (speed capped + slight wobble so bank shots beat it!)
    const prevAx = ax;
    const prevAz = az;
    const aiErr = Math.sin(performance.now() * 0.0032) * (1 - ds.aiSkill) * 1.35;
    const desiredAx = puckZ < 1.2 ? THREE.MathUtils.clamp(puckX + aiErr, -TW / 2 + 0.9, TW / 2 - 0.9) : Math.sin(performance.now() * 0.002) * 1.4;
    const desiredAz = puckZ < 0 && puckZ > -TL / 2 + 0.8 ? THREE.MathUtils.clamp(puckZ - 0.4, -TL / 2 + 1.0, -1.1) : -5.4;
    const aiSpd = (6.8 + ds.aiSkill * 6.5) * dt;
    ax += THREE.MathUtils.clamp(desiredAx - ax, -aiSpd, aiSpd);
    az += THREE.MathUtils.clamp(desiredAz - az, -aiSpd * 0.85, aiSpd * 0.85);
    avx = (ax - prevAx) / Math.max(0.004, dt);
    avz = (az - prevAz) / Math.max(0.004, dt);

    if (serveTimer > 0) {
      serveTimer -= dt;
    } else {
      puckX += puckVx * dt;
      puckZ += puckVz * dt;
      puckVx *= 1 - dt * 0.14;
      puckVz *= 1 - dt * 0.14;

      // Side rail bounce
      if (Math.abs(puckX) > TW / 2 - 0.48) {
        puckX = Math.sign(puckX) * (TW / 2 - 0.48);
        puckVx *= -0.94;
        vexoraSfx.move();
        particles.burst(puck.position, 0x38bdf8, 5, 5, 8, 0.6);
      }

      // End wall bounce or GOAL!
      if (Math.abs(puckZ) > TL / 2 - 0.48) {
        if (Math.abs(puckX) < GOAL_HALF - 0.2) {
          if (puckZ < 0) {
            playerGoals += 1;
            score += 120;
            callbacks.onScore(score);
            callbacks.onCoinsEarned?.(5, 'Air Hockey Goal');
            vexoraSfx.win();
            stage.triggerShake(0.32);
            stage.showFloatingPopup('🏒 GOAL! +120', '#4ade80');
            stage.triggerAiReaction('player_score', `You ${playerGoals} - ${aiGoals} AI`);
            particles.burst(puck.position, 0x4ade80, 20, 10, 8);
          } else {
            aiGoals += 1;
            vexoraSfx.hit();
            stage.triggerShake(0.32);
            stage.showFloatingPopup('🤖 AI GOAL!', '#f43f5e');
            stage.triggerAiReaction('ai_score', `AI ${aiGoals} - ${playerGoals} You`);
            particles.burst(puck.position, 0xf43f5e, 20, 10, 8);
          }

          if (playerGoals >= WIN_GOALS || aiGoals >= WIN_GOALS) {
            gameOver = true;
            const won = playerGoals >= WIN_GOALS;
            if (won) {
              score += 200;
              callbacks.onScore(score);
              vexoraSfx.win();
            } else {
              vexoraSfx.lose();
            }
            stage.triggerAiReaction(won ? 'player_win' : 'player_lose', `${playerGoals} - ${aiGoals}`);
            const summary = callbacks.onGameOver(
              score,
              won,
              won ? `Won ${playerGoals}-${aiGoals} vs ${ds.label} AI!` : `AI Striker won ${aiGoals}-${playerGoals}`
            );
            stage.showGameOver(won ? 'Air Hockey Champion!' : 'Match Complete', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
            return;
          }
          resetPuck(puckZ < 0);
        } else {
          puckZ = Math.sign(puckZ) * (TL / 2 - 0.48);
          puckVz *= -0.94;
          vexoraSfx.move();
        }
      }

      collideMallet(px, pz, pvx, pvz, false);
      collideMallet(ax, az, avx, avz, true);
    }

    playerMallet.group.position.set(px, 0, pz);
    aiMallet.group.position.set(ax, 0, az);
    puck.position.set(puckX, 0, puckZ);
    stage.hudTopEl.innerHTML = `<span>🏒 You: ${playerGoals}</span><span>🤖 AI: ${aiGoals}</span><span>🏆 First to ${WIN_GOALS}</span>`;
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(0, 0, 0.5);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta() * stage.getTimeScale()));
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
      const nextMat = createPlayerPbrMaterial(skin, 0x06b6d4, 0x0369a1);
      applySkinToTargets(playerMallet.skinTargets, nextMat);
      playerMat.dispose();
      playerMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointermove', updatePointerTarget);
      renderer.domElement.removeEventListener('pointerdown', updatePointerTarget);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      tableMat.dispose();
      stage.dispose();
    },
  };
}

// ============================================================================
// #30 TITAN MECH BOXING 3D — Heavyweight Cyber-Ring Boxing with Jabs & Blocks
// ============================================================================
export function createTitanMechBoxing3D(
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
    fogDensity: 0.012,
    shadowArea: 22,
    bgColor: 0x080b18,
  });
  const { renderer, scene, camera, particles } = stage;

  // Boxing Ring Canvas & Neon Ropes
  const ringTex = getPbrTexture('carbon', 4, 4);
  const ringMat = new THREE.MeshStandardMaterial({ map: ringTex, color: 0x1e293b, metalness: 0.35, roughness: 0.45 });
  const ringDeck = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 12), ringMat);
  ringDeck.position.y = -0.4;
  scene.add(ringDeck);

  const postMat = cachedStdMat('tmb_post', { color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.25 });
  const ropeMat = cachedBasicMat('tmb_rope', { color: 0x38bdf8 });
  for (const sx of [-5.8, 5.8]) {
    for (const sz of [-5.8, 5.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 10), postMat);
      post.position.set(sx, 1.4, sz);
      scene.add(post);
    }
  }
  for (const ry of [1.1, 1.85, 2.6]) {
    const rFront = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.08, 0.08), ropeMat);
    rFront.position.set(0, ry, -5.8);
    const rLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 11.6), ropeMat);
    rLeft.position.set(-5.8, ry, 0);
    const rRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 11.6), ropeMat);
    rRight.position.set(5.8, ry, 0);
    scene.add(rFront, rLeft, rRight);
  }

  // Player Titan Mech (foreground, facing -Z toward opponent)
  let playerMat = createPlayerPbrMaterial(skin, 0x06b6d4, 0x0284c7);
  const playerMech = buildBoxingMechModel(playerMat, false);
  playerMech.group.rotation.y = Math.PI;
  playerMech.group.position.set(0, 0, 2.2);
  scene.add(playerMech.group);

  // Enemy Titan Mech (facing +Z toward player)
  const enemyMat = cachedStdMat('tmb_enemy', {
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.4,
    metalness: 0.82,
    roughness: 0.2,
  });
  const enemyMech = buildBoxingMechModel(enemyMat, true);
  enemyMech.group.position.set(0, 0, -2.0);
  scene.add(enemyMech.group);

  // Mobile Boxing Action Bar (Jab, Uppercut, Block)
  const mobileBar = document.createElement('div');
  mobileBar.className = 'vx-mobile-action-bar';
  mobileBar.innerHTML = `
    <button type="button" class="vx-touch-btn primary" data-bx-jab>🥊 JAB</button>
    <button type="button" class="vx-touch-btn accent" data-bx-upper>💥 UPPERCUT</button>
    <button type="button" class="vx-touch-btn" data-bx-block>🛡️ BLOCK</button>
  `;
  container.appendChild(mobileBar);

  const baseCamPos = new THREE.Vector3(0.4, 4.4, 7.6);
  const timer = new THREE.Timer();
  const keys = new Set<string>();
  const scratchPos = new THREE.Vector3();

  let playerHp = 100;
  let enemyHp = 100;
  let stamina = 100;
  let round = 1;
  let score = 0;
  let playerBlocking = false;
  let playerAttackTimer = 0;
  let playerAttackKind: 'none' | 'jab' | 'upper' = 'none';
  let playerWeaveX = 0;

  let enemyState: 'idle' | 'windup' | 'strike' | 'stunned' = 'idle';
  let enemyTimer = 1.1;
  let enemyPunchSide: -1 | 1 = 1;
  let gameOver = false;
  let rafId = 0;

  const reset = () => {
    particles.clear();
    stage.hideOverlays();
    paused = false;
    playerHp = hasShieldUpg ? 125 : 100;
    enemyHp = 100;
    stamina = 100;
    round = 1;
    score = 0;
    playerBlocking = false;
    playerAttackTimer = 0;
    playerAttackKind = 'none';
    playerWeaveX = 0;
    enemyState = 'idle';
    enemyTimer = 1.2;
    gameOver = false;
    enemyMech.group.rotation.x = 0;
    playerMech.group.rotation.x = 0;
    setMobileGamepad(null);
    callbacks.onScore(0);
    callbacks.onStatus?.('J/Click: Jab • K/Space: Uppercut • L/Shift: Block • Block enemy hooks for 2x Counters!');
  };

  const togglePause = () => {
    if (gameOver) return;
    paused = !paused;
    stage.showPause(paused, () => togglePause(), reset, callbacks.onOpenShop);
  };

  const doPlayerPunch = (kind: 'jab' | 'upper') => {
    if (paused || gameOver || playerAttackTimer > 0) return;
    const cost = kind === 'upper' ? 28 : 14;
    if (stamina < cost) return;
    stamina -= cost;
    playerBlocking = false;
    playerAttackKind = kind;
    playerAttackTimer = kind === 'upper' ? (hasOverclock ? 0.34 : 0.44) : (hasOverclock ? 0.2 : 0.26);

    const isCounter = enemyState === 'stunned';
    const baseDmg = kind === 'upper' ? 18 : 9;
    const dmg = isCounter ? Math.round(baseDmg * 1.8) : baseDmg;
    enemyHp = Math.max(0, enemyHp - dmg);
    const pts = dmg * 8;
    score += pts;
    callbacks.onScore(score);

    vexoraSfx.hit();
    stage.triggerShake(kind === 'upper' ? 0.35 : 0.16);
    particles.burst(scratchPos.set(0, 2.4, -1.2), isCounter ? 0xfacc15 : 0x38bdf8, kind === 'upper' ? 18 : 10, 9, 10);
    if (isCounter) {
      stage.showFloatingPopup(`💥 COUNTER ${dmg}!`, '#facc15');
      stage.triggerAiReaction('player_score', 'Massive counter-punch!');
    }

    if (enemyHp <= 0) {
      score += 250 * round;
      callbacks.onScore(score);
      callbacks.onCoinsEarned?.(12, 'Titan K.O.');
      vexoraSfx.win();
      particles.burst(enemyMech.group.position, 0xfacc15, 28, 12, 8);
      if (round < 3) {
        round += 1;
        enemyHp = 100 + (round - 1) * 25;
        playerHp = Math.min(hasShieldUpg ? 125 : 100, playerHp + 35);
        enemyState = 'idle';
        enemyTimer = 1.4;
        stage.showFloatingPopup(`🏆 K.O.! ROUND ${round}`, '#4ade80');
        stage.triggerAiReaction('ai_lose', `Knocked out in Round ${round - 1}!`);
      } else {
        gameOver = true;
        stage.triggerAiReaction('player_win', 'Championship K.O.!');
        const summary = callbacks.onGameOver(score, true, `Swept all 3 Titan Boxing Rounds (${difficultyScalar(diff).label})!`);
        stage.showGameOver('CHAMPIONSHIP K.O.!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
    keys.add(e.code);
    if (e.code === 'KeyJ' || e.code === 'KeyZ') doPlayerPunch('jab');
    if (e.code === 'KeyK' || e.code === 'Space') { e.preventDefault(); doPlayerPunch('upper'); }
    if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') playerBlocking = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
    if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') playerBlocking = false;
  };

  const jabBtn = mobileBar.querySelector('[data-bx-jab]')!;
  const upperBtn = mobileBar.querySelector('[data-bx-upper]')!;
  const blockBtn = mobileBar.querySelector('[data-bx-block]')!;
  jabBtn.addEventListener('pointerdown', (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); doPlayerPunch('jab'); });
  upperBtn.addEventListener('pointerdown', (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); doPlayerPunch('upper'); });
  blockBtn.addEventListener('pointerdown', (e) => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); playerBlocking = true; });
  const endBlock = () => { playerBlocking = false; };
  blockBtn.addEventListener('pointerup', endBlock);
  blockBtn.addEventListener('pointercancel', endBlock);
  blockBtn.addEventListener('pointerleave', endBlock);
  window.addEventListener('pointerup', endBlock, { passive: true });
  window.addEventListener('pointercancel', endBlock, { passive: true });

  const onCanvasClick = () => doPlayerPunch('jab');
  renderer.domElement.addEventListener('pointerdown', onCanvasClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const step = (dt: number) => {
    particles.update(dt);
    if (paused || gameOver) return;

    const ds = difficultyScalar(diff);
    stamina = Math.min(100, stamina + dt * (playerBlocking ? 10 : 26));
    playerAttackTimer = Math.max(0, playerAttackTimer - dt);
    if (playerAttackTimer <= 0) playerAttackKind = 'none';

    const weave = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    playerWeaveX += (weave * 1.1 - playerWeaveX) * Math.min(1, dt * 10);
    playerMech.group.position.x = playerWeaveX;
    playerMech.shieldFx.visible = playerBlocking;

    // Player arm animations
    const punchExt = playerAttackTimer > 0 ? Math.sin((playerAttackTimer / 0.32) * Math.PI) : 0;
    playerMech.leftArm.position.z = 0.15 + (playerAttackKind === 'jab' ? punchExt * 1.55 : playerBlocking ? 0.65 : 0);
    playerMech.rightArm.position.z = 0.15 + (playerAttackKind === 'upper' ? punchExt * 1.7 : playerBlocking ? 0.65 : 0);
    playerMech.rightArm.position.y = 0.36 + (playerAttackKind === 'upper' ? punchExt * 0.95 : 0);

    // Enemy Titan AI State Machine (telegraphed & fair)
    enemyTimer -= dt;
    if (enemyState === 'idle') {
      enemyMech.upperBody.position.y = 2.05 + Math.sin(performance.now() * 0.006) * 0.08;
      enemyMech.leftArm.position.z = 0.15;
      enemyMech.rightArm.position.z = 0.15;
      if (enemyTimer <= 0) {
        enemyState = 'windup';
        enemyPunchSide = Math.random() < 0.5 ? -1 : 1;
        enemyTimer = Math.max(0.45, 0.82 - ds.aiSkill * 0.32);
        stage.showFloatingPopup('⚠️ INCOMING HOOK — BLOCK!', '#f43f5e');
      }
    } else if (enemyState === 'windup') {
      const arm = enemyPunchSide < 0 ? enemyMech.leftArm : enemyMech.rightArm;
      arm.position.z = -0.45;
      enemyMech.upperBody.rotation.y = enemyPunchSide * 0.38;
      if (enemyTimer <= 0) {
        enemyState = 'strike';
        enemyTimer = 0.28;
        const dodged = Math.abs(playerWeaveX) > 0.65;
        if (playerBlocking) {
          enemyState = 'stunned';
          enemyTimer = 1.15;
          score += 40;
          callbacks.onScore(score);
          vexoraSfx.coin();
          particles.burst(scratchPos.set(playerWeaveX, 2.2, 1.2), 0x38bdf8, 14, 8, 8);
          stage.showFloatingPopup('🛡️ BLOCKED! COUNTER NOW!', '#38bdf8');
        } else if (dodged) {
          enemyState = 'stunned';
          enemyTimer = 0.95;
          stage.showFloatingPopup('💨 WEAVE DODGE!', '#4ade80');
        } else {
          const dmg = Math.round(12 + ds.aiSkill * 9 + round * 2);
          playerHp = Math.max(0, playerHp - dmg);
          vexoraSfx.explosion();
          stage.triggerShake(0.42);
          particles.burst(scratchPos.set(playerWeaveX, 2.2, 1.5), 0xf43f5e, 16, 9, 10);
          if (playerHp <= 0) {
            gameOver = true;
            vexoraSfx.lose();
            stage.triggerAiReaction('player_lose', `Knocked out in Round ${round}`);
            const summary = callbacks.onGameOver(score, round >= 2, `Fought to Round ${round} vs ${ds.label} Titan AI`);
            stage.showGameOver('Knocked Out!', summary, reset, callbacks.onOpenShop, callbacks.onBackToHub);
            return;
          }
        }
      }
    } else if (enemyState === 'strike') {
      const arm = enemyPunchSide < 0 ? enemyMech.leftArm : enemyMech.rightArm;
      arm.position.z = 1.65;
      enemyMech.upperBody.rotation.y = -enemyPunchSide * 0.25;
      if (enemyTimer <= 0) {
        enemyState = 'idle';
        enemyMech.upperBody.rotation.y = 0;
        enemyTimer = Math.max(0.7, 1.45 - ds.aiSkill * 0.55);
      }
    } else if (enemyState === 'stunned') {
      enemyMech.upperBody.rotation.z = Math.sin(performance.now() * 0.025) * 0.22;
      if (enemyTimer <= 0) {
        enemyState = 'idle';
        enemyMech.upperBody.rotation.set(0, 0, 0);
        enemyTimer = 0.95;
      }
    }

    stage.hudTopEl.innerHTML = `<span>🥊 HP: ${playerHp}</span><span>⚡ Stamina: ${Math.round(stamina)}%</span><span>🤖 Titan R${round}: ${enemyHp} HP</span>`;
    stage.applyShake(baseCamPos, dt);
    camera.lookAt(0, 2.1, -1.6);
  };

  reset();
  const loop = (now: number) => {
    rafId = requestAnimationFrame(loop);
    timer.update(now);
    step(Math.min(0.05, timer.getDelta() * stage.getTimeScale()));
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
      const nextMat = createPlayerPbrMaterial(skin, 0x06b6d4, 0x0284c7);
      applySkinToTargets(playerMech.skinTargets, nextMat);
      playerMat.dispose();
      playerMat = nextMat;
    },
    destroy: () => {
      cancelAnimationFrame(rafId);
      mobileBar.remove();
      renderer.domElement.removeEventListener('pointerdown', onCanvasClick);
      window.removeEventListener('pointerup', endBlock);
      window.removeEventListener('pointercancel', endBlock);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      ringMat.dispose();
      stage.dispose();
    },
  };
}
