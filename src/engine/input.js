const PREVENT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.dragging = false;
    this.locked = false;
    this.enabled = false;
    this.allowLock = true;
    this.virtualKeys = new Set();
    this.gamepadPrev = [];
    this.onPause = null;

    window.addEventListener('keydown', (e) => {
      if (PREVENT_KEYS.has(e.code)) e.preventDefault();
      if (e.code === 'Escape') return;
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (this.enabled && this.onKeyDown) this.onKeyDown(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || !this.allowLock) return;
      if (e.button === 0) {
        this.dragging = true;
        this.requestLock();
      }
    });

    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.locked || this.dragging) {
        this.mouseDX += e.movementX || 0;
        this.mouseDY += e.movementY || 0;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (wasLocked && !this.locked && this.onLockLost) this.onLockLost();
    });
  }

  requestLock() {
    if (!this.allowLock) return;
    if (!this.canvas.requestPointerLock || this.locked) return;
    try {
      const result = this.canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // Pointer lock can be unavailable (e.g. embedded frame); drag-to-look still works.
    }
  }

  releaseLock() {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
  }

  pollGamepad(dt = 0) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    let pad = null;
    try {
      const pads = navigator.getGamepads();
      for (const p of pads) {
        if (p && p.connected) {
          pad = p;
          break;
        }
      }
    } catch {
      return;
    }
    this.virtualKeys.clear();
    if (!pad) {
      this.gamepadPrev = [];
      return;
    }
    const pressed = (i) => !!pad.buttons[i]?.pressed;
    const prev = this.gamepadPrev;
    const edge = (i) => {
      const now = pressed(i);
      const was = !!prev[i];
      prev[i] = now;
      return now && !was;
    };
    const deadzone = 0.28;
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    if (ax < -deadzone) this.virtualKeys.add('KeyA');
    if (ax > deadzone) this.virtualKeys.add('KeyD');
    if (ay < -deadzone) this.virtualKeys.add('KeyW');
    if (ay > deadzone) this.virtualKeys.add('KeyS');
    const rx = pad.axes[2] || 0;
    const ry = pad.axes[3] || 0;
    if (Math.abs(rx) > 0.18) this.mouseDX += rx * dt * 900;
    if (Math.abs(ry) > 0.18) this.mouseDY += ry * dt * 700;
    if (pressed(6)) this.virtualKeys.add('ShiftLeft');

    const map = { 0: 'Space', 1: 'KeyC', 2: 'KeyE', 3: 'KeyV', 5: 'KeyQ' };
    for (const [idx, code] of Object.entries(map)) {
      if (edge(Number(idx))) this.pressed.add(code);
    }
    const startNow = pressed(9);
    const startWas = !!prev[9];
    prev[9] = startNow;
    if (startNow && !startWas && this.onPause) this.onPause();
  }

  down(code) {
    return this.keys.has(code) || this.virtualKeys.has(code);
  }

  pressedOnce(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  consumeMouse() {
    const d = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return d;
  }

  clearFrame() {
    this.pressed.clear();
    this.consumeMouse();
  }

  reset() {
    this.keys.clear();
    this.virtualKeys.clear();
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.dragging = false;
  }
}
