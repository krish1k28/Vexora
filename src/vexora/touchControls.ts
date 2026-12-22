// Universal Mobile Touch & Virtual Gamepad Fallback for Vexora 3D Games
// - Detects touch / coarse-pointer devices reliably (including late first-touch on hybrid devices)
// - Defers to window.pillowfort.gamepad ONLY when a real (non-stub) host gamepad is active
// - Renders a sleek, multi-touch, slide-capable fallback virtual gamepad when host gamepad is absent/stubbed
// - Provides reliable thumbstick + swipe gesture helpers with touch-action: none & non-passive touch guards

export interface VirtualGamepadConfig {
  dpad?: true | 'arrows' | 'wasd';
  a?: true | string | { label: string; key: string };
  b?: true | string | { label: string; key: string };
  x?: true | string | { label: string; key: string };
  y?: true | string | { label: string; key: string };
}

let detectedTouch = false;
let touchListenerBound = false;
const firstTouchCallbacks: Array<() => void> = [];
let lastRequestedControls: VirtualGamepadConfig | null = null;

export function isTouchDevice(): boolean {
  if (detectedTouch) return true;
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia?.('(pointer: coarse)').matches) return true;
    if (window.matchMedia?.('(any-pointer: coarse)').matches) return true;
  } catch {
    // Ignore matchMedia errors
  }
  return (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
}

export function bindTouchDetection(onFirstTouch?: () => void): void {
  if (onFirstTouch) {
    if (detectedTouch) onFirstTouch();
    else firstTouchCallbacks.push(onFirstTouch);
  }
  if (touchListenerBound || typeof window === 'undefined') return;
  touchListenerBound = true;
  const markTouch = () => {
    if (!detectedTouch) {
      detectedTouch = true;
      document.body.classList.add('vx-touch-active');
      const cbs = firstTouchCallbacks.splice(0, firstTouchCallbacks.length);
      for (const cb of cbs) cb();
      // If a game already requested virtual gamepad controls before the first touch, mount them now.
      if (lastRequestedControls && !fallbackRootEl) {
        syncFallbackTouchGamepad(lastRequestedControls);
      }
    }
  };
  if (isTouchDevice()) {
    document.body.classList.add('vx-touch-active');
  }
  window.addEventListener('touchstart', markTouch, { passive: true });
  window.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') markTouch();
    },
    { passive: true }
  );
}

/**
 * Returns true ONLY when the Pillowfort host touch gamepad is actually loaded AND active
 * (not a no-op stub `function() {}` installed on non-host / desktop / tablet environments).
 */
export function hasActiveHostTouchGamepad(): boolean {
  if (typeof window === 'undefined') return false;
  const fn = window.pillowfort?.gamepad?.setControls;
  if (typeof fn !== 'function') return false;
  try {
    const src = Function.prototype.toString.call(fn).trim();
    if (/^function\s*\([^)]*\)\s*\{\s*\}$/.test(src)) return false;
    if (/^\([^)]*\)\s*=>\s*\{\s*\}$/.test(src)) return false;
  } catch {
    // Proceed if toString is restricted
  }
  return true;
}

/**
 * Normalizes a KeyboardEvent into canonical `e.code`-style tokens (e.g. 'Space', 'ShiftLeft', 'KeyE', 'ArrowUp')
 * so games respond consistently to physical keyboards, Pillowfort's host touch gamepad, and our fallback gamepad.
 */
export function resolveCanonicalKeyCode(e: KeyboardEvent): string {
  if (e.code) {
    if (e.code === 'Shift') return 'ShiftLeft';
    if (e.code.length === 1 && /[a-zA-Z]/.test(e.code)) return `Key${e.code.toUpperCase()}`;
    return e.code;
  }
  const k = e.key;
  if (!k) return '';
  if (k === ' ' || k === 'Spacebar' || k === 'Space') return 'Space';
  if (k === 'Shift') return 'ShiftLeft';
  if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Enter' || k === 'Escape') {
    return k;
  }
  if (k.length === 1 && /[a-zA-Z]/.test(k)) return `Key${k.toUpperCase()}`;
  if (k.length === 1 && /[0-9]/.test(k)) return `Digit${k}`;
  return k;
}

export function addNormalizedKey(keys: Set<string>, e: KeyboardEvent): string {
  const code = resolveCanonicalKeyCode(e);
  if (code) keys.add(code);
  if (e.code && e.code !== code) keys.add(e.code);
  if (e.key === 'Shift') keys.add('ShiftLeft');
  if (e.key === ' ') keys.add('Space');
  return code;
}

export function deleteNormalizedKey(keys: Set<string>, e: KeyboardEvent): string {
  const code = resolveCanonicalKeyCode(e);
  if (code) keys.delete(code);
  if (e.code) keys.delete(e.code);
  if (e.key === 'Shift') {
    keys.delete('Shift');
    keys.delete('ShiftLeft');
    keys.delete('ShiftRight');
  }
  if (e.key === ' ') keys.delete('Space');
  return code;
}

/**
 * Normalizes button key strings to the format expected by window.pillowfort.gamepad.setControls
 * ('A'-'Z', '0'-'9', 'Space', 'Enter', 'Shift', 'ArrowUp', etc.).
 */
export function normalizeHostGamepadConfig(controls: VirtualGamepadConfig | null): VirtualGamepadConfig | null {
  if (!controls) return null;
  const normKey = (key: string): string => {
    if (key === 'ShiftLeft' || key === 'ShiftRight') return 'Shift';
    if (/^Key[A-Z]$/.test(key)) return key.slice(3);
    if (/^Digit[0-9]$/.test(key)) return key.slice(5);
    return key;
  };
  const normBtn = (btn: true | string | { label: string; key: string } | undefined) => {
    if (!btn || btn === true || typeof btn === 'string') return btn;
    return { label: btn.label, key: normKey(btn.key) };
  };
  return {
    dpad: controls.dpad,
    a: normBtn(controls.a),
    b: normBtn(controls.b),
    x: normBtn(controls.x),
    y: normBtn(controls.y),
  };
}

function dispatchSyntheticKey(type: 'keydown' | 'keyup', code: string): void {
  const keyMap: Record<string, string> = {
    ArrowUp: 'ArrowUp',
    ArrowDown: 'ArrowDown',
    ArrowLeft: 'ArrowLeft',
    ArrowRight: 'ArrowRight',
    KeyW: 'w',
    KeyA: 'a',
    KeyS: 's',
    KeyD: 'd',
    Space: ' ',
    ShiftLeft: 'Shift',
    Shift: 'Shift',
    KeyE: 'e',
    KeyF: 'f',
    KeyQ: 'q',
    KeyX: 'x',
    KeyY: 'y',
    KeyZ: 'z',
    Enter: 'Enter',
  };
  const normalizedCode = code === 'Shift' ? 'ShiftLeft' : code.length === 1 ? `Key${code.toUpperCase()}` : code;
  const key = keyMap[normalizedCode] ?? keyMap[code] ?? code;
  const ev = new KeyboardEvent(type, {
    key,
    code: normalizedCode,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(ev);
}

function resolveButton(
  btn: true | string | { label: string; key: string } | undefined,
  defaultLabel: string,
  defaultKey: string
): { label: string; key: string } | null {
  if (!btn) return null;
  if (btn === true) return { label: defaultLabel, key: defaultKey };
  if (typeof btn === 'string') return { label: btn, key: defaultKey };
  return { label: btn.label || defaultLabel, key: btn.key || defaultKey };
}

/**
 * Adds non-passive touchstart/touchmove + contextmenu guards on an interactive touch control
 * so iOS Safari / Android Chrome never scroll, zoom, or show callout menus during thumb holds/drags.
 */
export function guardTouchControlElement(el: HTMLElement): () => void {
  const preventTouch = (e: TouchEvent) => {
    if (e.cancelable) e.preventDefault();
  };
  const preventCtx = (e: Event) => {
    e.preventDefault();
  };
  el.addEventListener('touchstart', preventTouch, { passive: false });
  el.addEventListener('touchmove', preventTouch, { passive: false });
  el.addEventListener('contextmenu', preventCtx);
  return () => {
    el.removeEventListener('touchstart', preventTouch);
    el.removeEventListener('touchmove', preventTouch);
    el.removeEventListener('contextmenu', preventCtx);
  };
}

let fallbackRootEl: HTMLDivElement | null = null;
let fallbackCleanupFns: Array<() => void> = [];
const activeCodes = new Set<string>();

function setSyntheticCodeHeld(code: string, held: boolean, el?: HTMLElement | null): void {
  if (held) {
    if (!activeCodes.has(code)) {
      activeCodes.add(code);
      el?.classList.add('pressed');
      dispatchSyntheticKey('keydown', code);
    }
  } else {
    if (activeCodes.has(code)) {
      activeCodes.delete(code);
      el?.classList.remove('pressed');
      dispatchSyntheticKey('keyup', code);
    }
  }
}

function releaseAllSyntheticKeys(): void {
  for (const code of activeCodes) {
    dispatchSyntheticKey('keyup', code);
  }
  activeCodes.clear();
}

export function clearFallbackTouchGamepad(): void {
  lastRequestedControls = null;
  for (const fn of fallbackCleanupFns) fn();
  fallbackCleanupFns = [];
  releaseAllSyntheticKeys();
  if (fallbackRootEl) {
    fallbackRootEl.remove();
    fallbackRootEl = null;
  }
}

export function syncFallbackTouchGamepad(controls: VirtualGamepadConfig | null): void {
  for (const fn of fallbackCleanupFns) fn();
  fallbackCleanupFns = [];
  releaseAllSyntheticKeys();
  if (fallbackRootEl) {
    fallbackRootEl.remove();
    fallbackRootEl = null;
  }
  lastRequestedControls = controls;

  // Never duplicate a real, active host Pillowfort touch gamepad!
  if (!controls || !isTouchDevice() || hasActiveHostTouchGamepad()) return;

  const root = document.createElement('div');
  root.id = 'vx-fallback-gamepad';
  root.className = 'vx-fallback-gamepad';

  const bindHold = (el: HTMLElement, code: string) => {
    const activePids = new Set<number>();
    const unguard = guardTouchControlElement(el);
    const press = (e: PointerEvent) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      activePids.add(e.pointerId);
      setSyntheticCodeHeld(code, true, el);
    };
    const release = (e: PointerEvent) => {
      if (!activePids.has(e.pointerId)) return;
      activePids.delete(e.pointerId);
      if (activePids.size === 0) {
        setSyntheticCodeHeld(code, false, el);
      }
    };
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointercancel', release, { passive: true });
    fallbackCleanupFns.push(() => {
      unguard();
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    });
  };

  if (controls.dpad) {
    const isWasd = controls.dpad === 'wasd';
    const upCode = isWasd ? 'KeyW' : 'ArrowUp';
    const downCode = isWasd ? 'KeyS' : 'ArrowDown';
    const leftCode = isWasd ? 'KeyA' : 'ArrowLeft';
    const rightCode = isWasd ? 'KeyD' : 'ArrowRight';

    const dpad = document.createElement('div');
    dpad.className = 'vx-vpad-dpad';
    dpad.innerHTML = `
      <button type="button" class="vx-vpad-btn vx-vpad-up" aria-label="Up">▲</button>
      <button type="button" class="vx-vpad-btn vx-vpad-left" aria-label="Left">◀</button>
      <button type="button" class="vx-vpad-btn vx-vpad-right" aria-label="Right">▶</button>
      <button type="button" class="vx-vpad-btn vx-vpad-down" aria-label="Down">▼</button>
    `;
    const upEl = dpad.querySelector<HTMLElement>('.vx-vpad-up')!;
    const downEl = dpad.querySelector<HTMLElement>('.vx-vpad-down')!;
    const leftEl = dpad.querySelector<HTMLElement>('.vx-vpad-left')!;
    const rightEl = dpad.querySelector<HTMLElement>('.vx-vpad-right')!;

    // Slide-capable D-pad: players can either tap directions or slide their thumb across the pad smoothly!
    const unguardDpad = guardTouchControlElement(dpad);
    let dpadPid: number | null = null;

    const updateDpadFromPoint = (clientX: number, clientY: number) => {
      const rect = dpad.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dead = Math.max(10, rect.width * 0.12);
      const nx = dx / (rect.width * 0.5);
      const ny = dy / (rect.height * 0.5);
      const dist = Math.hypot(dx, dy);
      if (dist < dead) {
        setSyntheticCodeHeld(upCode, false, upEl);
        setSyntheticCodeHeld(downCode, false, downEl);
        setSyntheticCodeHeld(leftCode, false, leftEl);
        setSyntheticCodeHeld(rightCode, false, rightEl);
        return;
      }
      setSyntheticCodeHeld(leftCode, nx < -0.26, leftEl);
      setSyntheticCodeHeld(rightCode, nx > 0.26, rightEl);
      setSyntheticCodeHeld(upCode, ny < -0.26, upEl);
      setSyntheticCodeHeld(downCode, ny > 0.26, downEl);
    };

    const clearDpad = () => {
      dpadPid = null;
      setSyntheticCodeHeld(upCode, false, upEl);
      setSyntheticCodeHeld(downCode, false, downEl);
      setSyntheticCodeHeld(leftCode, false, leftEl);
      setSyntheticCodeHeld(rightCode, false, rightEl);
    };

    const onDpadDown = (e: PointerEvent) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      dpadPid = e.pointerId;
      try {
        dpad.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      updateDpadFromPoint(e.clientX, e.clientY);
    };
    const onDpadMove = (e: PointerEvent) => {
      if (dpadPid !== e.pointerId) return;
      updateDpadFromPoint(e.clientX, e.clientY);
    };
    const onDpadEnd = (e: PointerEvent) => {
      if (dpadPid !== e.pointerId) return;
      clearDpad();
    };

    dpad.addEventListener('pointerdown', onDpadDown);
    dpad.addEventListener('pointermove', onDpadMove);
    dpad.addEventListener('pointerup', onDpadEnd);
    dpad.addEventListener('pointercancel', onDpadEnd);
    window.addEventListener('pointermove', onDpadMove, { passive: true });
    window.addEventListener('pointerup', onDpadEnd, { passive: true });
    window.addEventListener('pointercancel', onDpadEnd, { passive: true });
    fallbackCleanupFns.push(() => {
      unguardDpad();
      window.removeEventListener('pointermove', onDpadMove);
      window.removeEventListener('pointerup', onDpadEnd);
      window.removeEventListener('pointercancel', onDpadEnd);
    });

    root.appendChild(dpad);
  }

  const actions = [
    { spec: resolveButton(controls.a, 'A', 'Space'), cls: 'vx-vpad-a' },
    { spec: resolveButton(controls.b, 'B', 'ShiftLeft'), cls: 'vx-vpad-b' },
    { spec: resolveButton(controls.x, 'X', 'KeyX'), cls: 'vx-vpad-x' },
    { spec: resolveButton(controls.y, 'Y', 'KeyY'), cls: 'vx-vpad-y' },
  ].filter((item): item is { spec: { label: string; key: string }; cls: string } => item.spec !== null);

  if (actions.length > 0) {
    const cluster = document.createElement('div');
    cluster.className = 'vx-vpad-actions';
    for (const item of actions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vx-vpad-btn vx-vpad-act ${item.cls}`;
      btn.textContent = item.spec.label;
      bindHold(btn, item.spec.key);
      cluster.appendChild(btn);
    }
    root.appendChild(cluster);
  }

  const onBlur = () => {
    releaseAllSyntheticKeys();
    root.querySelectorAll('.vx-vpad-btn.pressed').forEach((el) => el.classList.remove('pressed'));
  };
  window.addEventListener('blur', onBlur);
  fallbackCleanupFns.push(() => window.removeEventListener('blur', onBlur));

  document.body.appendChild(root);
  fallbackRootEl = root;
}

/**
 * Lightweight swipe gesture recognizer for 3D canvas games.
 * Dispatches brief directional arrow/WASD key pulses as soon as a touch swipe crosses threshold
 * so mobile players can swipe anywhere on the canvas in runners, snake, 2048, and arcade games.
 */
export function attachCanvasSwipeBridge(
  canvas: HTMLElement,
  mode: 'arrows' | 'wasd' = 'arrows'
): () => void {
  let startX = 0;
  let startY = 0;
  let tracking = false;
  let firedInGesture = false;
  let activePointerId = -1;
  const timers: number[] = [];

  const pulseKey = (code: string) => {
    dispatchSyntheticKey('keydown', code);
    const id = window.setTimeout(() => {
      dispatchSyntheticKey('keyup', code);
    }, 95);
    timers.push(id);
  };

  const tryTriggerSwipe = (clientX: number, clientY: number, minDist: number) => {
    const dx = clientX - startX;
    const dy = clientY - startY;
    const dist = Math.hypot(dx, dy);
    if (dist < minDist) return false;
    const isWasd = mode === 'wasd';
    if (Math.abs(dx) > Math.abs(dy)) {
      pulseKey(dx > 0 ? (isWasd ? 'KeyD' : 'ArrowRight') : isWasd ? 'KeyA' : 'ArrowLeft');
    } else {
      pulseKey(dy > 0 ? (isWasd ? 'KeyS' : 'ArrowDown') : isWasd ? 'KeyW' : 'ArrowUp');
    }
    return true;
  };

  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    tracking = true;
    firedInGesture = false;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
  };

  const onMove = (e: PointerEvent) => {
    if (!tracking || firedInGesture || e.pointerId !== activePointerId) return;
    if (tryTriggerSwipe(e.clientX, e.clientY, 34)) {
      firedInGesture = true;
    }
  };

  const onUp = (e: PointerEvent) => {
    if (!tracking || e.pointerId !== activePointerId) return;
    if (!firedInGesture) {
      tryTriggerSwipe(e.clientX, e.clientY, 26);
    }
    tracking = false;
    firedInGesture = false;
    activePointerId = -1;
  };

  const onCancel = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId) return;
    tracking = false;
    firedInGesture = false;
    activePointerId = -1;
  };

  canvas.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('pointercancel', onCancel, { passive: true });

  return () => {
    for (const id of timers) clearTimeout(id);
    timers.length = 0;
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  };
}

export interface ThumbstickActionButton {
  id: string;
  label: string;
  tone?: 'cyan' | 'rose' | 'amber' | 'violet';
  onDown?: () => void;
  onUp?: () => void;
}

export interface ThumbstickOverlayOptions {
  hints?: { up?: string; down?: string; left?: string; right?: string };
  buttons?: ThumbstickActionButton[];
}

export interface ThumbstickOverlayHandle {
  readonly state: { x: number; y: number; mag: number; active: boolean };
  isButtonHeld: (id: string) => boolean;
  setVisible: (visible: boolean) => void;
  destroy: () => void;
}

/**
 * Mounts a sleek, zero-conflict, multi-touch virtual analog thumbstick + compact action buttons
 * directly inside a 3D game stage container. Shown automatically on touch devices.
 */
export function mountTouchThumbstickOverlay(
  container: HTMLElement,
  opts: ThumbstickOverlayOptions = {}
): ThumbstickOverlayHandle {
  bindTouchDetection();
  const state = { x: 0, y: 0, mag: 0, active: false };
  const heldButtons = new Set<string>();
  const cleanupFns: Array<() => void> = [];

  const root = document.createElement('div');
  root.className = 'vx-stick-overlay';

  const hints = opts.hints ?? {};
  const stickWrap = document.createElement('div');
  stickWrap.className = 'vx-stick-zone';
  stickWrap.innerHTML = `
    <div class="vx-stick-base" role="slider" aria-label="Virtual Joystick">
      ${hints.up ? `<span class="vx-stick-hint up">${hints.up}</span>` : ''}
      ${hints.down ? `<span class="vx-stick-hint down">${hints.down}</span>` : ''}
      ${hints.left ? `<span class="vx-stick-hint left">${hints.left}</span>` : ''}
      ${hints.right ? `<span class="vx-stick-hint right">${hints.right}</span>` : ''}
      <div class="vx-stick-knob"></div>
    </div>
  `;
  root.appendChild(stickWrap);

  const baseEl = stickWrap.querySelector<HTMLElement>('.vx-stick-base')!;
  const knobEl = stickWrap.querySelector<HTMLElement>('.vx-stick-knob')!;
  cleanupFns.push(guardTouchControlElement(baseEl));
  let stickPid: number | null = null;

  const resetStick = () => {
    stickPid = null;
    state.x = 0;
    state.y = 0;
    state.mag = 0;
    state.active = false;
    baseEl.classList.remove('active');
    knobEl.style.transform = 'translate3d(0px, 0px, 0px)';
  };

  const updateStick = (clientX: number, clientY: number) => {
    const rect = baseEl.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(22, rect.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    state.x = dx / maxR;
    state.y = dy / maxR;
    state.mag = Math.min(1, dist / maxR);
    state.active = true;
    knobEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;
  };

  const onStickMove = (e: PointerEvent) => {
    if (stickPid !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };
  const onStickEnd = (e: PointerEvent) => {
    if (stickPid !== e.pointerId) return;
    resetStick();
  };

  baseEl.addEventListener('pointerdown', (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    stickPid = e.pointerId;
    try {
      baseEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    baseEl.classList.add('active');
    updateStick(e.clientX, e.clientY);
  });
  baseEl.addEventListener('pointermove', onStickMove);
  baseEl.addEventListener('pointerup', onStickEnd);
  baseEl.addEventListener('pointercancel', onStickEnd);
  window.addEventListener('pointermove', onStickMove, { passive: true });
  window.addEventListener('pointerup', onStickEnd, { passive: true });
  window.addEventListener('pointercancel', onStickEnd, { passive: true });
  cleanupFns.push(() => {
    window.removeEventListener('pointermove', onStickMove);
    window.removeEventListener('pointerup', onStickEnd);
    window.removeEventListener('pointercancel', onStickEnd);
  });

  const btnSpecs = opts.buttons ?? [];
  if (btnSpecs.length > 0) {
    const actZone = document.createElement('div');
    actZone.className = 'vx-stick-actions';
    for (const spec of btnSpecs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vx-stick-btn tone-${spec.tone ?? 'cyan'}`;
      btn.textContent = spec.label;
      cleanupFns.push(guardTouchControlElement(btn));
      const activePids = new Set<number>();

      btn.addEventListener('pointerdown', (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        activePids.add(e.pointerId);
        if (!heldButtons.has(spec.id)) {
          heldButtons.add(spec.id);
          btn.classList.add('pressed');
          spec.onDown?.();
        }
      });
      const release = (e: PointerEvent) => {
        if (!activePids.has(e.pointerId)) return;
        activePids.delete(e.pointerId);
        if (activePids.size === 0 && heldButtons.has(spec.id)) {
          heldButtons.delete(spec.id);
          btn.classList.remove('pressed');
          spec.onUp?.();
        }
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      window.addEventListener('pointerup', release, { passive: true });
      window.addEventListener('pointercancel', release, { passive: true });
      cleanupFns.push(() => {
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
      });
      actZone.appendChild(btn);
    }
    root.appendChild(actZone);
  }

  const onBlur = () => {
    resetStick();
    heldButtons.clear();
    root.querySelectorAll('.vx-stick-btn.pressed').forEach((el) => el.classList.remove('pressed'));
  };
  window.addEventListener('blur', onBlur);

  container.appendChild(root);

  return {
    state,
    isButtonHeld: (id: string) => heldButtons.has(id),
    setVisible: (visible: boolean) => {
      root.classList.toggle('hidden', !visible);
      if (!visible) onBlur();
    },
    destroy: () => {
      window.removeEventListener('blur', onBlur);
      for (const fn of cleanupFns) fn();
      cleanupFns.length = 0;
      resetStick();
      heldButtons.clear();
      root.remove();
    },
  };
}
