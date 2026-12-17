import type { PlayerInput } from '@chicken-heist/shared';
import { clamp } from '@chicken-heist/shared';

export type TouchMoveMode = 'fixed' | 'floating' | 'slide';

export interface TouchControlPrefs {
  mode: TouchMoveMode;
  buttonScale: number;
  opacity: number;
  leftHanded: boolean;
  autoSprint: boolean;
  vibration: boolean;
}

export const DEFAULT_TOUCH_PREFS: TouchControlPrefs = {
  mode: 'floating',
  buttonScale: 1,
  opacity: 0.9,
  leftHanded: false,
  autoSprint: false,
  vibration: true,
};

const TOUCH_PREFS_KEY = 'chicken_heist_touch_v2';

export function loadTouchPrefs(): TouchControlPrefs {
  try {
    const raw = localStorage.getItem(TOUCH_PREFS_KEY);
    if (!raw) return { ...DEFAULT_TOUCH_PREFS };
    return { ...DEFAULT_TOUCH_PREFS, ...(JSON.parse(raw) as Partial<TouchControlPrefs>) };
  } catch {
    return { ...DEFAULT_TOUCH_PREFS };
  }
}

export function saveTouchPrefs(prefs: TouchControlPrefs): void {
  try {
    localStorage.setItem(TOUCH_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignorar en modos privados
  }
}

export interface InputCallbacks {
  onOrbit(deltaYaw: number, deltaPitch: number): void;
  onZoom(delta: number): void;
  onRecenter(): void;
  onToggleCameraMode(): void;
  onToggleDiagnostics(): void;
  onTogglePause(): void;
}

export class InputManager {
  private readonly keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchJump = false;
  private touchSprint = false;
  private touchAction = false;
  private touchAbility = false;
  private touchPush = false;
  private touchPrefs: TouchControlPrefs = loadTouchPrefs();
  private joystickBaseEl: HTMLElement | null = null;
  private joystickKnobEl: HTMLElement | null = null;

  private isMouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  private joystickPointerId: number | null = null;
  private joystickOriginX = 0;
  private joystickOriginY = 0;
  private cameraTouchPointerId: number | null = null;
  private lastCameraTouchX = 0;
  private lastCameraTouchY = 0;
  private readonly activeCanvasTouches = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;

  private readonly cleanups: (() => void)[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: InputCallbacks
  ) {
    this.bindKeyboardAndMouse();
  }

  private bindKeyboardAndMouse(): void {
    const onKeyDown = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'F3') {
        e.preventDefault();
        this.callbacks.onToggleDiagnostics();
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        this.callbacks.onTogglePause();
        return;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        this.callbacks.onRecenter();
      }
      if (e.code === 'KeyV' && !e.repeat) {
        this.callbacks.onToggleCameraMode();
      }
      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent): void => {
      this.keys.delete(e.code);
    };

    const onBlur = (): void => {
      this.clearAllInputs();
    };

    const onVisibilityChange = (): void => {
      if (document.hidden) {
        this.clearAllInputs();
      }
    };

    const onMouseDown = (e: MouseEvent): void => {
      if (e.button === 0 || e.button === 2) {
        this.isMouseDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    };

    const onMouseMove = (e: MouseEvent): void => {
      if (!this.isMouseDragging) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.callbacks.onOrbit(-dx * 0.006, dy * 0.0045);
    };

    const onMouseUp = (): void => {
      this.isMouseDragging = false;
    };

    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      this.callbacks.onZoom(Math.sign(e.deltaY) * 1.15);
    };

    const onContextMenu = (e: MouseEvent): void => {
      e.preventDefault();
    };

    const hideFloatingJoystick = (): void => {
      this.joystickPointerId = null;
      this.touchMoveX = 0;
      this.touchMoveZ = 0;
      if (this.joystickKnobEl) {
        this.joystickKnobEl.style.transform = 'translate(-50%, -50%)';
      }
      if (this.joystickBaseEl && this.touchPrefs.mode !== 'fixed') {
        this.joystickBaseEl.style.opacity = '0';
      }
    };

    const computePinchDist = (): number | null => {
      if (this.activeCanvasTouches.size !== 2) return null;
      const pts = [...this.activeCanvasTouches.values()];
      return Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
    };

    // Control táctil en el lienzo:
    // - 2 dedos: zoom con pellizco (separar = acercar, unir = alejar)
    // - 1 dedo en cualquier zona libre: joystick flotante (por defecto) o deslizamiento continuo
    const onCanvasPointerDown = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault();
      this.activeCanvasTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Si hay 2 dedos en pantalla: activar pinch-to-zoom y pausar movimiento de palanca
      if (this.activeCanvasTouches.size === 2) {
        hideFloatingJoystick();
        this.cameraTouchPointerId = null;
        this.lastPinchDist = computePinchDist();
        return;
      }

      if (this.activeCanvasTouches.size > 2) return;

      const mode = this.touchPrefs.mode;
      // En modo flotante o deslizamiento, aparecer donde el usuario oprima en cualquier parte libre
      if ((mode === 'floating' || mode === 'slide') && this.joystickPointerId === null) {
        this.joystickPointerId = e.pointerId;
        this.joystickOriginX = e.clientX;
        this.joystickOriginY = e.clientY;
        if (this.joystickBaseEl && mode === 'floating') {
          this.joystickBaseEl.style.left = `${e.clientX - 61}px`;
          this.joystickBaseEl.style.top = `${e.clientY - 61}px`;
          this.joystickBaseEl.style.bottom = 'auto';
          this.joystickBaseEl.style.right = 'auto';
          this.joystickBaseEl.style.opacity = String(this.touchPrefs.opacity);
        }
        return;
      }

      if (this.cameraTouchPointerId !== null) return;
      this.cameraTouchPointerId = e.pointerId;
      this.lastCameraTouchX = e.clientX;
      this.lastCameraTouchY = e.clientY;
    };

    const onCanvasPointerMove = (e: PointerEvent): void => {
      if (e.pointerType === 'touch' && this.activeCanvasTouches.has(e.pointerId)) {
        this.activeCanvasTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

        // Zoom con pellizco de 2 dedos (separar = acercar, unir = alejar)
        if (this.activeCanvasTouches.size === 2) {
          e.preventDefault();
          const dist = computePinchDist();
          if (dist !== null && this.lastPinchDist !== null) {
            const delta = dist - this.lastPinchDist;
            if (Math.abs(delta) > 0.5) {
              this.callbacks.onZoom(-delta * 0.045);
            }
          }
          this.lastPinchDist = dist;
          return;
        }
      }

      if (e.pointerId === this.joystickPointerId && this.touchPrefs.mode !== 'fixed') {
        e.preventDefault();
        const maxRadius = 46;
        const dx = e.clientX - this.joystickOriginX;
        const dy = e.clientY - this.joystickOriginY;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          this.touchMoveX = 0;
          this.touchMoveZ = 0;
        } else {
          const clampedDist = Math.min(dist, maxRadius);
          const angle = Math.atan2(dy, dx);
          const nx = Math.cos(angle) * clampedDist;
          const ny = Math.sin(angle) * clampedDist;
          if (this.joystickKnobEl) {
            this.joystickKnobEl.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
          }
          this.touchMoveX = clamp(nx / maxRadius, -1, 1);
          this.touchMoveZ = clamp(ny / maxRadius, -1, 1);
        }
        return;
      }
      if (e.pointerId !== this.cameraTouchPointerId) return;
      const dx = e.clientX - this.lastCameraTouchX;
      const dy = e.clientY - this.lastCameraTouchY;
      this.lastCameraTouchX = e.clientX;
      this.lastCameraTouchY = e.clientY;
      this.callbacks.onOrbit(-dx * 0.007, dy * 0.005);
    };

    const onCanvasPointerEnd = (e: PointerEvent): void => {
      if (this.activeCanvasTouches.has(e.pointerId)) {
        this.activeCanvasTouches.delete(e.pointerId);
        if (this.activeCanvasTouches.size < 2) {
          this.lastPinchDist = null;
        }
      }
      if (e.pointerId === this.joystickPointerId && this.touchPrefs.mode !== 'fixed') {
        hideFloatingJoystick();
      }
      if (e.pointerId === this.cameraTouchPointerId) {
        this.cameraTouchPointerId = null;
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    this.canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    this.canvas.addEventListener('wheel', onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', onContextMenu);
    this.canvas.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerEnd);
    window.addEventListener('pointercancel', onCanvasPointerEnd);

    this.cleanups.push(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      this.canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      this.canvas.removeEventListener('wheel', onWheel);
      this.canvas.removeEventListener('contextmenu', onContextMenu);
      this.canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', onCanvasPointerEnd);
      window.removeEventListener('pointercancel', onCanvasPointerEnd);
    });
  }

  public setTouchPrefs(prefs: TouchControlPrefs): void {
    this.touchPrefs = { ...prefs };
    saveTouchPrefs(this.touchPrefs);
    if (this.joystickBaseEl) {
      if (prefs.mode === 'fixed') {
        this.joystickBaseEl.style.top = '';
        this.joystickBaseEl.style.bottom = '';
        this.joystickBaseEl.style.left = '';
        this.joystickBaseEl.style.right = '';
        this.joystickBaseEl.style.opacity = String(prefs.opacity);
        this.joystickBaseEl.style.pointerEvents = 'auto';
      } else if (prefs.mode === 'floating') {
        this.joystickBaseEl.style.opacity = '0';
        this.joystickBaseEl.style.pointerEvents = 'none';
      } else {
        this.joystickBaseEl.style.opacity = '0';
        this.joystickBaseEl.style.pointerEvents = 'none';
      }
    }
  }

  public getTouchPrefs(): TouchControlPrefs {
    return { ...this.touchPrefs };
  }

  public bindTouchControls(
    joystickBase: HTMLElement,
    joystickKnob: HTMLElement,
    buttons: {
      jump: HTMLElement;
      sprint: HTMLElement;
      action: HTMLElement;
      push: HTMLElement;
      ability: HTMLElement;
    }
  ): void {
    this.joystickBaseEl = joystickBase;
    this.joystickKnobEl = joystickKnob;
    this.setTouchPrefs(this.touchPrefs);
    const maxRadius = 42;

    const resetJoystick = (): void => {
      this.joystickPointerId = null;
      this.touchMoveX = 0;
      this.touchMoveZ = 0;
      joystickKnob.style.transform = 'translate(-50%, -50%)';
    };

    const onJoyDown = (e: PointerEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      if (this.joystickPointerId !== null) return;
      this.joystickPointerId = e.pointerId;
      joystickBase.setPointerCapture(e.pointerId);
      const rect = joystickBase.getBoundingClientRect();
      this.joystickOriginX = rect.left + rect.width * 0.5;
      this.joystickOriginY = rect.top + rect.height * 0.5;
      updateJoy(e.clientX, e.clientY);
    };

    const updateJoy = (clientX: number, clientY: number): void => {
      const dx = clientX - this.joystickOriginX;
      const dy = clientY - this.joystickOriginY;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = Math.atan2(dy, dx);
      const nx = Math.cos(angle) * clampedDist;
      const ny = Math.sin(angle) * clampedDist;

      joystickKnob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
      this.touchMoveX = clamp(nx / maxRadius, -1, 1);
      this.touchMoveZ = clamp(ny / maxRadius, -1, 1);
    };

    const onJoyMove = (e: PointerEvent): void => {
      if (e.pointerId !== this.joystickPointerId) return;
      e.preventDefault();
      updateJoy(e.clientX, e.clientY);
    };

    const onJoyEnd = (e: PointerEvent): void => {
      if (e.pointerId !== this.joystickPointerId) return;
      resetJoystick();
    };

    joystickBase.addEventListener('pointerdown', onJoyDown);
    joystickBase.addEventListener('pointermove', onJoyMove);
    joystickBase.addEventListener('pointerup', onJoyEnd);
    joystickBase.addEventListener('pointercancel', onJoyEnd);
    joystickBase.addEventListener('lostpointercapture', onJoyEnd);

    const bindHoldButton = (el: HTMLElement, setter: (pressed: boolean) => void): void => {
      let activePid: number | null = null;
      const down = (e: PointerEvent): void => {
        e.preventDefault();
        e.stopPropagation();
        if (activePid !== null) return;
        activePid = e.pointerId;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Algunos navegadores no permiten capture en botones sintéticos
        }
        el.classList.add('is-pressed');
        if (this.touchPrefs.vibration && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(14);
        }
        setter(true);
      };
      const up = (e: PointerEvent): void => {
        if (activePid !== null && e.pointerId !== activePid) return;
        activePid = null;
        e.preventDefault();
        el.classList.remove('is-pressed');
        setter(false);
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
      this.cleanups.push(() => {
        el.removeEventListener('pointerdown', down);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        el.removeEventListener('lostpointercapture', up);
      });
    };

    bindHoldButton(buttons.jump, (v) => (this.touchJump = v));
    bindHoldButton(buttons.sprint, (v) => (this.touchSprint = v));
    bindHoldButton(buttons.action, (v) => (this.touchAction = v));
    bindHoldButton(buttons.push, (v) => (this.touchPush = v));
    bindHoldButton(buttons.ability, (v) => (this.touchAbility = v));

    this.cleanups.push(() => {
      joystickBase.removeEventListener('pointerdown', onJoyDown);
      joystickBase.removeEventListener('pointermove', onJoyMove);
      joystickBase.removeEventListener('pointerup', onJoyEnd);
      joystickBase.removeEventListener('pointercancel', onJoyEnd);
    });
  }

  public sampleInput(cameraYaw: number): PlayerInput {
    let moveX = this.touchMoveX;
    let moveZ = this.touchMoveZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const touchMoving = Math.hypot(this.touchMoveX, this.touchMoveZ) > 0.25;
    let jump = this.keys.has('Space') || this.touchJump;
    let sprint =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchSprint ||
      (this.touchPrefs.autoSprint && touchMoving);
    let action = this.keys.has('KeyE') || this.touchAction;
    let ability = this.keys.has('KeyQ') || this.touchAbility;
    let push = this.keys.has('KeyF') || this.touchPush;
    const drop = this.keys.has('KeyR');

    // Soporte Gamepad API con zona muerta
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (pad) {
      const deadzone = 0.16;
      const ax = pad.axes[0] ?? 0;
      const az = pad.axes[1] ?? 0;
      if (Math.abs(ax) > deadzone) moveX += ax;
      if (Math.abs(az) > deadzone) moveZ += az;
      if (pad.buttons[0]?.pressed) jump = true;
      if (pad.buttons[1]?.pressed) push = true;
      if (pad.buttons[2]?.pressed) action = true;
      if (pad.buttons[3]?.pressed) ability = true;
      if (pad.buttons[5]?.pressed || pad.buttons[7]?.pressed) sprint = true;
    }

    return {
      moveX: clamp(moveX, -1, 1),
      moveZ: clamp(moveZ, -1, 1),
      jump,
      sprint,
      action,
      ability,
      push,
      drop,
      cameraYaw,
    };
  }

  public clearAllInputs(): void {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.touchJump = false;
    this.touchSprint = false;
    this.touchAction = false;
    this.touchAbility = false;
    this.touchPush = false;
    this.isMouseDragging = false;
    this.joystickPointerId = null;
    this.cameraTouchPointerId = null;
    this.activeCanvasTouches.clear();
    this.lastPinchDist = null;
  }

  public dispose(): void {
    for (const fn of this.cleanups) fn();
    this.cleanups.length = 0;
  }
}
