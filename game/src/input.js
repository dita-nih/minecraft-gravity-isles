// Input: keyboard state, pointer-lock mouse look, block actions and hotbar selection.

const DIGIT = /^(?:Digit|Numpad)([1-7])$/;

export class Input {
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.locked = false;
    this.keys = {
      forward: false,
      back: false,
      left: false,
      right: false,
      jump: false,
      sprint: false,
    };

    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.onKeyUp(event));
    document.addEventListener('mousemove', (event) => this.onLookAt(event));
    canvas.addEventListener('mousedown', (event) => this.onMouseDown(event));
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.handlers.onCycle?.(event.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.handlers.onLockChange?.(this.locked);
    });
  }

  requestLock() {
    if (document.pointerLockElement === this.canvas) return;
    const pending = this.canvas.requestPointerLock?.();
    if (pending && typeof pending.catch === 'function') pending.catch(() => {});
  }

  onKeyDown(event) {
    const held = this.keys;
    if (event.code === 'KeyW' || event.code === 'ArrowUp') held.forward = true;
    else if (event.code === 'KeyS' || event.code === 'ArrowDown') held.back = true;
    else if (event.code === 'KeyA' || event.code === 'ArrowLeft') held.left = true;
    else if (event.code === 'KeyD' || event.code === 'ArrowRight') held.right = true;
    else if (event.code === 'Space') {
      held.jump = true;
      event.preventDefault();
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      held.sprint = true;
    }

    if (event.repeat) return;

    const digit = DIGIT.exec(event.code);
    if (digit) this.handlers.onDigit?.(Number(digit[1]) - 1);
    else if (event.code === 'KeyE') this.handlers.onFlip?.();
    else if (event.code === 'KeyR') this.handlers.onRestart?.();
  }

  onKeyUp(event) {
    const held = this.keys;
    if (event.code === 'KeyW' || event.code === 'ArrowUp') held.forward = false;
    else if (event.code === 'KeyS' || event.code === 'ArrowDown') held.back = false;
    else if (event.code === 'KeyA' || event.code === 'ArrowLeft') held.left = false;
    else if (event.code === 'KeyD' || event.code === 'ArrowRight') held.right = false;
    else if (event.code === 'Space') held.jump = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.sprint = false;
  }

  onLookAt(event) {
    if (!this.locked) return;
    this.handlers.onLook?.(event.movementX || 0, event.movementY || 0);
  }

  onMouseDown(event) {
    if (!this.locked) {
      this.requestLock();
      return;
    }
    this.handlers.onAction?.(event.button);
  }
}
