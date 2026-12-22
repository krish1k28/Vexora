import * as THREE from 'three';
import { RaceSimulation } from './simulation';
import { SocialUiController } from './socialUi';
import { VEXORA_GAMES } from './vexora/catalog';
import { VexoraPortal } from './vexora/hubUi';
import { bindTouchDetection, guardTouchControlElement, isTouchDevice } from './vexora/touchControls';
import {
  GameMode,
  GaragePartSlot,
  GraphicsQuality,
  InputState,
  ItemType,
  MorphState,
  PhotoFilter,
  WeatherPhase,
  WeatherSelection,
} from './types';

const keys = new Set<string>();
const touchState = {
  accelerate: false,
  brake: false,
  left: false,
  right: false,
  steerAxis: 0,
  drift: false,
  nitrous: false,
  useItem: false,
};

function clearTouchState(): void {
  touchState.accelerate = false;
  touchState.brake = false;
  touchState.left = false;
  touchState.right = false;
  touchState.steerAxis = 0;
  touchState.drift = false;
  touchState.nitrous = false;
  touchState.useItem = false;
  document.querySelectorAll('#racing-touch-controls .rt-btn.pressed').forEach((el) => {
    el.classList.remove('pressed');
  });
  const base = document.getElementById('rt-joystick');
  const knob = document.getElementById('rt-stick-knob');
  base?.classList.remove('active');
  if (knob) knob.style.transform = 'translate3d(0px, 0px, 0px)';
}

function bindRacingTouchControls(onAudioUnlock: () => void): void {
  const root = document.getElementById('racing-touch-controls');
  if (!root) return;

  type ButtonAction = 'drift' | 'nitrous' | 'useItem';
  const activeButtons = new Map<number, { action: ButtonAction; el: HTMLElement }>();

  const recomputeButtons = () => {
    touchState.drift = false;
    touchState.nitrous = false;
    touchState.useItem = false;
    for (const entry of activeButtons.values()) {
      touchState[entry.action] = true;
    }
  };

  // Single unified virtual joystick: Push UP = Gas, DOWN = Brake/Reverse, LEFT/RIGHT = Analog Steer
  const stickBase = document.getElementById('rt-joystick');
  const stickKnob = document.getElementById('rt-stick-knob');
  let stickPointerId: number | null = null;

  const resetStick = () => {
    stickPointerId = null;
    touchState.accelerate = false;
    touchState.brake = false;
    touchState.left = false;
    touchState.right = false;
    touchState.steerAxis = 0;
    stickBase?.classList.remove('active');
    if (stickKnob) stickKnob.style.transform = 'translate3d(0px, 0px, 0px)';
  };

  const updateStick = (clientX: number, clientY: number) => {
    if (!stickBase) return;
    const rect = stickBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(24, rect.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    if (stickKnob) {
      stickKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;
    }
    touchState.steerAxis = Math.abs(nx) > 0.08 ? Math.max(-1, Math.min(1, nx)) : 0;
    touchState.left = nx < -0.1;
    touchState.right = nx > 0.1;
    // Pushing UP or steering left/right applies throttle; pulling DOWN brakes/reverses
    touchState.brake = ny > 0.28;
    touchState.accelerate = !touchState.brake && (ny < -0.1 || dist > 10);
  };

  if (stickBase) {
    guardTouchControlElement(stickBase);
    const moveStick = (e: PointerEvent) => {
      if (stickPointerId !== e.pointerId) return;
      updateStick(e.clientX, e.clientY);
    };
    const endStick = (e: PointerEvent) => {
      if (stickPointerId !== e.pointerId) return;
      resetStick();
    };
    stickBase.addEventListener('pointerdown', (e) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      onAudioUnlock();
      stickPointerId = e.pointerId;
      try {
        stickBase.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      stickBase.classList.add('active');
      updateStick(e.clientX, e.clientY);
    });
    stickBase.addEventListener('pointermove', moveStick);
    stickBase.addEventListener('pointerup', endStick);
    stickBase.addEventListener('pointercancel', endStick);
    window.addEventListener('pointermove', moveStick, { passive: true });
    window.addEventListener('pointerup', endStick, { passive: true });
    window.addEventListener('pointercancel', endStick, { passive: true });
  }

  // Compact Drift / Nitro / Item action buttons
  const buttons = root.querySelectorAll<HTMLButtonElement>('[data-rt]');
  buttons.forEach((btn) => {
    const action = btn.dataset.rt as ButtonAction;
    if (!action) return;
    guardTouchControlElement(btn);
    btn.addEventListener('pointerdown', (e) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      onAudioUnlock();
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      activeButtons.set(e.pointerId, { action, el: btn });
      btn.classList.add('pressed');
      recomputeButtons();
    });

    const release = (e: PointerEvent) => {
      const prev = activeButtons.get(e.pointerId);
      if (prev) {
        prev.el.classList.remove('pressed');
        activeButtons.delete(e.pointerId);
        recomputeButtons();
      }
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointercancel', release, { passive: true });
  });

  window.addEventListener('blur', () => {
    keys.clear();
    activeButtons.clear();
    clearTouchState();
  });
}

function readInput(): InputState {
  let accelerate = keys.has('KeyW') || keys.has('ArrowUp') || keys.has('w') || touchState.accelerate;
  let brake = keys.has('KeyS') || keys.has('ArrowDown') || keys.has('s') || touchState.brake;
  let left = keys.has('KeyA') || keys.has('ArrowLeft') || keys.has('a') || touchState.left;
  let right = keys.has('KeyD') || keys.has('ArrowRight') || keys.has('d') || touchState.right;
  let drift = keys.has('Space') || touchState.drift;
  let nitrous = keys.has('KeyF') || keys.has('ShiftLeft') || keys.has('ShiftRight') || touchState.nitrous;
  let useItem = keys.has('KeyE') || keys.has('Enter') || touchState.useItem;
  const horn = keys.has('KeyH');
  const stuntRollLeft = keys.has('KeyQ');
  const stuntRollRight = keys.has('KeyE');
  const keyRight = keys.has('KeyD') || keys.has('ArrowRight') || keys.has('d');
  const keyLeft = keys.has('KeyA') || keys.has('ArrowLeft') || keys.has('a');
  const keySteer = (keyRight ? 1 : 0) - (keyLeft ? 1 : 0);
  let steerAxis = keySteer !== 0 ? keySteer : touchState.steerAxis;

  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const ax0 = pad.axes[0] ?? 0;
      if (Math.abs(ax0) > 0.15) {
        steerAxis = Math.max(-1, Math.min(1, ax0));
        left = steerAxis < -0.2;
        right = steerAxis > 0.2;
      }
      if (pad.buttons[0]?.pressed || pad.buttons[7]?.pressed) accelerate = true;
      if (pad.buttons[1]?.pressed || pad.buttons[6]?.pressed) brake = true;
      if (pad.buttons[4]?.pressed) drift = true;
      if (pad.buttons[5]?.pressed) nitrous = true;
      if (pad.buttons[2]?.pressed || pad.buttons[3]?.pressed) useItem = true;
      break;
    }
  } catch {
    // Ignore gamepad permission errors
  }

  return { accelerate, brake, left, right, drift, nitrous, useItem, horn, stuntRollLeft, stuntRollRight, steerAxis };
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const confettiCanvas = document.getElementById('confetti-canvas') as HTMLCanvasElement;
  const sim = new RaceSimulation(canvas, confettiCanvas);

  const applyTouchCopy = () => {
    const tip = document.getElementById('countdown-tip');
    if (tip) tip.textContent = 'PUSH STICK UP ON "1" FOR LAUNCH BOOST!';
    const driftLbl = document.getElementById('drift-label');
    if (driftLbl && driftLbl.textContent?.includes('SPACE')) driftLbl.textContent = 'HOLD DRIFT TO CHARGE';
    const nitroLbl = document.getElementById('nitro-label');
    if (nitroLbl && nitroLbl.textContent?.includes('[F]')) nitroLbl.textContent = 'TAP NITRO WHEN READY';
  };
  bindTouchDetection(applyTouchCopy);
  if (isTouchDevice()) applyTouchCopy();
  bindRacingTouchControls(() => sim.audio.unlock());

  const handleResize = () => {
    sim.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', handleResize);
  handleResize();

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    sim.setPaused(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    sim.setPaused(false);
  });

  // Pointer interactions: Track Builder 3D placement + Photo Mode free-orbit drag
  let photoDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (sim.screen === 'track_builder') {
      sim.handleBuilderCanvasClick(e.clientX, e.clientY);
    } else if (sim.photoMode) {
      photoDragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    }
  });
  window.addEventListener('pointermove', (e) => {
    if (!photoDragging || !sim.photoMode) return;
    sim.dragPhotoOrbit(e.clientX - lastPointerX, e.clientY - lastPointerY);
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  });
  window.addEventListener('pointerup', () => {
    photoDragging = false;
  });

  let portal: VexoraPortal | null = null;

  window.addEventListener('keydown', (e) => {
    // Only process flagship racing hotkeys when racing is active
    if (portal && !portal.isPlayingRacing()) return;

    // Allow typing in Track Builder track name input without intercepting keys
    const activeTag = (document.activeElement?.tagName || '').toUpperCase();
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    const wasDown = keys.has(e.code);
    keys.add(e.code);
    const lowKey = e.key?.length === 1 ? e.key.toLowerCase() : e.key;
    if (lowKey) keys.add(lowKey);
    if (wasDown) return;

    if (e.code === 'KeyM') {
      sim.audio.toggleMute();
    } else if (e.code === 'KeyC') {
      if (sim.screen === 'playing' || sim.screen === 'countdown') {
        sim.cycleCameraMode();
      }
    } else if (e.code === 'KeyR') {
      if (sim.screen === 'playing' || sim.screen === 'countdown') {
        sim.cycleRadioStation();
      }
    } else if (e.code === 'KeyV') {
      if (sim.screen === 'playing' || sim.screen === 'countdown') {
        sim.togglePhotoMode();
      }
    } else if (e.code === 'KeyP') {
      sim.togglePause();
    } else if (e.code === 'Escape') {
      if (socialUi?.hasOpenModal()) socialUi.closeAllModals(true);
      else if (sim.screen === 'garage') sim.closeGarage();
      else if (sim.screen === 'track_builder') sim.closeTrackBuilder();
      else if (sim.photoMode) sim.togglePhotoMode();
      else if (sim.screen === 'playing' || sim.screen === 'countdown') sim.togglePause();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    const lowKey = e.key?.length === 1 ? e.key.toLowerCase() : e.key;
    if (lowKey) keys.delete(lowKey);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mode as GameMode;
      sim.setMode(m);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-weather-sel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = btn.dataset.weatherSel as WeatherSelection;
      sim.setWeatherSelection(w);
    });
  });

  const diffPrevBtn = document.getElementById('diff-prev-btn');
  const diffNextBtn = document.getElementById('diff-next-btn');
  diffPrevBtn?.addEventListener('click', () => {
    sim.setDifficultyTier(sim.getSnapshot().difficultyTier - 1);
  });
  diffNextBtn?.addEventListener('click', () => {
    sim.setDifficultyTier(sim.getSnapshot().difficultyTier + 1);
  });

  const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  const titleGarageBtn = document.getElementById('title-garage-btn') as HTMLButtonElement;
  const titleBuilderBtn = document.getElementById('title-builder-btn') as HTMLButtonElement;
  const nextRaceBtn = document.getElementById('next-race-btn') as HTMLButtonElement;
  const resultsGarageBtn = document.getElementById('results-garage-btn') as HTMLButtonElement;
  const restartBtn = document.getElementById('restart-btn') as HTMLButtonElement;
  const muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;

  let socialUi: SocialUiController | null = null;

  startBtn.addEventListener('click', () => {
    socialUi?.closeAllModals(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
    sim.startRace();
    canvas.focus();
  });

  titleGarageBtn.addEventListener('click', () => {
    socialUi?.closeAllModals(false);
    sim.openGarage('title');
  });

  titleBuilderBtn.addEventListener('click', () => {
    socialUi?.closeAllModals(false);
    sim.openTrackBuilder();
  });

  nextRaceBtn.addEventListener('click', () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    sim.nextRace();
    canvas.focus();
  });

  resultsGarageBtn.addEventListener('click', () => {
    sim.openGarage('gameover');
  });

  restartBtn.addEventListener('click', () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    sim.restartRace();
    canvas.focus();
  });

  muteBtn.addEventListener('click', () => {
    sim.audio.unlock();
    sim.audio.toggleMute();
  });

  await sim.init();
  socialUi = new SocialUiController(sim);
  sim.setPaused(true);

  document.body.classList.add('vx-portal-open');
  portal = new VexoraPortal({
    enterRacing: () => {
      keys.clear();
      clearTouchState();
      (document.activeElement as HTMLElement | null)?.blur?.();
      document.body.classList.remove('vx-portal-open');
      sim.audio.resumeFromStop();
      sim.setPaused(false);
      sim.resize(window.innerWidth, window.innerHeight);
      if (sim.screen === 'title') {
        sim.startRace();
      }
      canvas.focus();
    },
    exitRacing: () => {
      keys.clear();
      clearTouchState();
      document.body.classList.add('vx-portal-open');
      socialUi?.closeAllModals(false);
      sim.setPaused(true);
      sim.audio.stopAll();
    },
    getRacingScore: () => {
      const snap = sim.getSnapshot();
      return Math.round(snap.score ?? 0);
    },
    triggerRacingFeature: (featureId: string) => {
      if (featureId === 'gs_nitro') sim.triggerNitrous();
      else if (featureId === 'gs_stunt') sim.launchPlayerStunt();
      else if (featureId === 'gs_homing') sim.givePlayerItem('homing_brick');
      else if (featureId === 'gs_radio') sim.cycleRadioStation();
      else if (featureId === 'gs_garage') sim.openGarage();
      else if (featureId === 'gs_builder') sim.openTrackBuilder();
    },
    setRacingDifficulty: (d) => {
      const tier = d === 'rookie' ? 2 : d === 'apex' ? 8 : d === 'legend' ? 10 : 5;
      sim.setDifficultyTier(tier);
    },
    setRacingQuality: (q) => {
      const mapped: GraphicsQuality =
        q === 'turbo' ? 'ultra_low' : q === 'balanced' ? 'performance' : q === 'ultra' || q === 'high' ? 'high' : 'auto';
      sim.setGraphicsQuality(mapped, true);
    },
    toggleRacingPhotoMode: () => {
      sim.togglePhotoMode();
    },
  });

  // Render an initial frame on the flagship Three.js canvas at startup
  sim.render();

  const gameHandle = {
    get state() {
      const snap = sim.getSnapshot();
      if (!portal || portal.isPlayingRacing()) {
        return { ...snap, activeGame: 'blocky-drift-speedway', totalGames: VEXORA_GAMES.length };
      }
      return {
        ...snap,
        screen: portal.isInHub() ? ('title' as const) : ('playing' as const),
        score: portal.getCurrentScore(),
        activeGame: portal.getActiveGameId(),
        totalGames: VEXORA_GAMES.length,
      };
    },
    sim(seconds: number) {
      const fixedDt = 1 / 60;
      const steps = Math.max(1, Math.round(seconds / fixedDt));
      if (portal && !portal.isPlayingRacing()) {
        for (let i = 0; i < steps; i++) {
          portal.simActiveMiniGame(fixedDt);
        }
        return;
      }
      const inp = readInput();
      for (let i = 0; i < steps; i++) {
        sim.step(fixedDt, inp);
      }
      sim.render();
    },
    launchGame(id: string) {
      portal?.launchGame(id);
    },
    backToHub() {
      portal?.backToHub();
    },
    openAi(prompt?: string) {
      portal?.openAiDrawer(prompt);
    },
    pause() {
      sim.setPaused(true);
    },
    resume() {
      sim.setPaused(false);
    },
    togglePause() {
      sim.togglePause();
    },
    startRace(mode?: GameMode) {
      portal?.launchGame('blocky-drift-speedway');
      sim.startRace(mode);
    },
    restartRace() {
      sim.restartRace();
    },
    nextRace() {
      sim.nextRace();
    },
    setMode(mode: GameMode) {
      sim.setMode(mode);
    },
    setDifficultyTier(tier: number) {
      sim.setDifficultyTier(tier);
    },
    setWeatherSelection(sel: WeatherSelection) {
      sim.setWeatherSelection(sel);
    },
    setGraphicsQuality(quality: GraphicsQuality) {
      sim.setGraphicsQuality(quality, true);
    },
    cycleCameraMode() {
      return sim.cycleCameraMode();
    },
    cycleRadioStation() {
      return sim.cycleRadioStation();
    },
    triggerNitrous() {
      sim.triggerNitrous();
    },
    triggerHorn() {
      sim.triggerHorn();
    },
    togglePhotoMode() {
      sim.togglePhotoMode();
    },
    setPhotoFilter(filter: PhotoFilter) {
      sim.setPhotoFilter(filter);
    },
    openGarage() {
      sim.openGarage();
    },
    closeGarage() {
      sim.closeGarage();
    },
    openTrackBuilder() {
      sim.openTrackBuilder();
    },
    closeTrackBuilder() {
      sim.closeTrackBuilder();
    },
    addCoins(amount: number) {
      sim.addCoins(amount);
    },
    selectSkin(skinId: string) {
      sim.selectOrBuySkin(skinId);
    },
    selectCar(carId: string) {
      sim.selectOrBuyCar(carId);
    },
    equipPart(slot: GaragePartSlot, partId: string) {
      sim.equipPart(slot, partId);
    },
    giveItem(item: ItemType) {
      sim.givePlayerItem(item);
    },
    triggerSpinOut() {
      sim.triggerPlayerSpinOut();
    },
    triggerMorph(morph: MorphState) {
      sim.triggerPlayerMorph(morph);
    },
    setWeather(weather: WeatherPhase) {
      sim.setWeatherOverride(weather);
    },
    launchStunt() {
      sim.launchPlayerStunt();
    },
    triggerTakedownCam() {
      sim.triggerDebugTakedownCam();
    },
    finishRaceNow() {
      sim.finishRaceNow();
    },
  };
  window.game = gameHandle;

  const timer = new THREE.Timer();
  function loop(now: number): void {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    timer.update(now);
    if (!portal || portal.isPlayingRacing()) {
      const dt = Math.min(timer.getDelta(), 0.05);
      sim.step(dt, readInput());
      sim.render();
    }
  }
  requestAnimationFrame(loop);
}

void bootstrap();
