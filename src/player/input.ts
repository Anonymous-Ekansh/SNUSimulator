export type InputAction = 'pause' | 'map' | 'front' | 'view' | 'bike' | 'fly' | 'rope' | 'fullscreen' | 'interact';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Keyboard, mouse (pointer lock or drag) and touch input. Movement input is
 * read each frame; look deltas accumulate and are consumed by the controller.
 */
export class InputManager {
  private readonly canvas: HTMLCanvasElement;
  private keys = new Set<string>();
  private enabled = false;
  private dragging = false;
  private touchLookId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private lookDx = 0;
  private lookDy = 0;
  private jumpQueued = false;
  private joyX = 0;
  private joyY = 0;
  private touchSprint = false;
  private touchLift = 0;

  onAction: (action: InputAction) => void = () => {};
  onPointerLock: (locked: boolean) => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    addEventListener('keydown', this.handleKeyDown);
    addEventListener('keyup', this.handleKeyUp);
    addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    addEventListener('mousemove', this.handleMouseMove);
    addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('pointerdown', this.handleTouchDown);
    canvas.addEventListener('pointermove', this.handleTouchMove);
    canvas.addEventListener('pointerup', this.handleTouchUp);
    canvas.addEventListener('pointercancel', this.handleTouchUp);
    canvas.addEventListener('lostpointercapture', this.handleTouchUp);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.joyX = 0;
      this.joyY = 0;
      this.touchSprint = false;
      this.dragging = false;
      this.lookDx = 0;
      this.lookDy = 0;
      this.jumpQueued = false;
      this.touchLift = 0;
      this.touchLookId = null;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (isTypingTarget(event.target)) return;
    const code = event.code;
    const isAction =
      code === 'KeyC' || code === 'KeyP' || code === 'KeyM' || code === 'KeyV' || code === 'KeyB' || code === 'KeyF' || code === 'KeyG' || code === 'KeyR' || code === 'KeyE';
    // Pause key also works while paused so the player can resume with the keyboard.
    if (this.enabled || code === 'KeyP') {
      if (isAction && !event.repeat) {
        if (code === 'KeyP') this.onAction('pause');
        else if (this.enabled) {
          if (code === 'KeyM') this.onAction('map');
          else if (code === 'KeyC') this.onAction('front');
          else if (code === 'KeyV') this.onAction('view');
          else if (code === 'KeyB') this.onAction('bike');
          else if (code === 'KeyG') this.onAction('fly');
          else if (code === 'KeyR') this.onAction('rope');
          else if (code === 'KeyE') this.onAction('interact');
          else if (code === 'KeyF') this.onAction('fullscreen');
        }
      }
    }
    if (!this.enabled) return;
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (code === 'Space' && !event.repeat) this.jumpQueued = true;
    this.keys.add(code);
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.dragging = false;
    this.joyX = 0;
    this.joyY = 0;
    this.touchSprint = false;
    this.touchLookId = null;
    this.touchLift = 0;
  };

  private handlePointerLockChange = (): void => {
    this.onPointerLock(document.pointerLockElement === this.canvas);
  };

  requestPointerLock(): void {
    if (document.pointerLockElement === this.canvas) return;
    try {
      const result = this.canvas.requestPointerLock?.() as unknown;
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch(() => {});
      }
    } catch {
      // Pointer lock can be blocked; drag-look and touch still work.
    }
  }

  releasePointerLock(): void {
    if (document.pointerLockElement === this.canvas) {
      try { document.exitPointerLock?.(); } catch { /* ignore */ }
    }
    this.dragging = false;
  }

  private handleMouseDown = (event: MouseEvent): void => {
    if (!this.enabled || event.button !== 0) return;
    this.dragging = true;
    if (document.pointerLockElement !== this.canvas) this.requestPointerLock();
  };

  private handleMouseMove = (event: MouseEvent): void => {
    if (!this.enabled) return;
    if (document.pointerLockElement === this.canvas || this.dragging) {
      this.lookDx += event.movementX || 0;
      this.lookDy += event.movementY || 0;
    }
  };

  private handleMouseUp = (): void => {
    this.dragging = false;
  };

  private handleContextMenu = (event: Event): void => {
    event.preventDefault();
  };

  private handleTouchDown = (event: PointerEvent): void => {
    if (!this.enabled || event.pointerType !== 'touch') return;
    event.preventDefault();
    if (this.touchLookId !== null) return;
    this.touchLookId = event.pointerId;
    this.lastTouchX = event.clientX;
    this.lastTouchY = event.clientY;
    try { this.canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }
  };

  private handleTouchMove = (event: PointerEvent): void => {
    if (!this.enabled || event.pointerId !== this.touchLookId) return;
    const dx = event.clientX - this.lastTouchX;
    const dy = event.clientY - this.lastTouchY;
    this.lastTouchX = event.clientX;
    this.lastTouchY = event.clientY;
    // Touch drags need a little more travel than a mouse for the same turn.
    this.lookDx += dx * 1.45;
    this.lookDy += dy * 1.45;
  };

  private handleTouchUp = (event: PointerEvent): void => {
    if (event.pointerId === this.touchLookId) this.touchLookId = null;
  };

  // ---- Touch UI hooks ----
  setJoystick(x: number, y: number): void {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  toggleSprintMode(): boolean {
    this.touchSprint = !this.touchSprint;
    return this.touchSprint;
  }

  queueJump(): void {
    if (this.enabled) this.jumpQueued = true;
  }

  addLook(dx: number, dy: number): void {
    this.lookDx += dx;
    this.lookDy += dy;
  }

  // ---- Frame queries ----
  move(): { x: number; y: number } {
    let x = this.joyX;
    let y = this.joyY;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  setTouchLift(direction: -1 | 0 | 1): void {
    this.touchLift = this.enabled ? direction : 0;
  }

  lift(): number {
    return this.touchLift || Number(this.keys.has('Space')) - Number(this.keys.has('KeyQ'));
  }

  sprintDown(): boolean {
    return this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  consumeJump(): boolean {
    const value = this.jumpQueued;
    this.jumpQueued = false;
    return value;
  }

  consumeLook(): { dx: number; dy: number } {
    const dx = this.lookDx;
    const dy = this.lookDy;
    this.lookDx = 0;
    this.lookDy = 0;
    return { dx, dy };
  }

  resetTransient(): void {
    this.keys.clear();
    this.lookDx = 0;
    this.lookDy = 0;
    this.jumpQueued = false;
    this.joyX = 0;
    this.joyY = 0;
    this.touchSprint = false;
  }
}
