// Input handling: keyboard and mouse steering

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = {};
    this.mouse = { x: 0, y: 0, locked: false, dx: 0, dy: 0 };
    this.hasInteracted = false;
    this.actionFlags = 0;

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      this.hasInteracted = true;
      if (['Space', 'Enter'].includes(e.code)) {
        this.actionFlags |= ACTION_CONFIRM;
      }
      if (['KeyP'].includes(e.code)) {
        this.actionFlags |= ACTION_PAUSE;
      }
      if (['KeyR'].includes(e.code)) {
        this.actionFlags |= ACTION_RESTART;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    canvas.addEventListener('click', () => {
      this.hasInteracted = true;
      this.actionFlags |= ACTION_CONFIRM;
      if (!this.mouse.locked && document.pointerLockElement !== canvas) {
        try {
          canvas.requestPointerLock();
        } catch (e) {
          // pointer lock might fail without direct user activation or in tests
        }
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.mouse.locked = document.pointerLockElement === canvas;
    });

    document.addEventListener('mousemove', (e) => {
      this.hasInteracted = true;
      if (this.mouse.locked) {
        this.mouse.dx += e.movementX;
        this.mouse.dy += e.movementY;
      } else {
        const rect = canvas.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
      }
    });
  }

  isDown(code) {
    return !!this.keys[code];
  }

  getPitch() {
    let p = 0;
    if (this.isDown('ArrowUp') || this.isDown('KeyW')) p -= 1;
    if (this.isDown('ArrowDown') || this.isDown('KeyS')) p += 1;
    if (this.mouse.locked) {
      p += this.mouse.dy * 0.05;
      this.mouse.dy = 0;
    }
    return Math.max(-1, Math.min(1, p));
  }

  getRoll() {
    let r = 0;
    if (this.isDown('ArrowLeft') || this.isDown('KeyA')) r -= 1;
    if (this.isDown('ArrowRight') || this.isDown('KeyD')) r += 1;
    if (this.mouse.locked) {
      r += this.mouse.dx * 0.05;
      this.mouse.dx = 0;
    }
    return Math.max(-1, Math.min(1, r));
  }

  getThrottleDelta() {
    let t = 0;
    if (this.isDown('ShiftLeft') || this.isDown('ShiftRight') || this.isDown('KeyQ')) t += 1;
    if (this.isDown('ControlLeft') || this.isDown('ControlRight') || this.isDown('KeyE')) t -= 1;
    return t;
  }

  takeActions() {
    const flags = this.actionFlags;
    this.actionFlags = 0;
    return flags;
  }
}

export function createInput(canvas) {
  return new Input(canvas);
}
