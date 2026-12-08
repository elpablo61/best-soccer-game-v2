// input.js — keyboard and mouse, nothing else. One job: turn raw events
// into the game's questions: which way, pass, shoot, sprint, restart.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = 640;
    this.mouseY = 400;
    this.mouseClicked = false; // consumed by main.js once per click
    this.mouseDown = false;
    this.shootHeld = false;
    this.shootPressed = false; // edge: the frame the shoot key went down
    this.shootReleased = false; // edge: the frame the shoot key came up
    this.passPressed = false; // edge: the frame the pass key went down
    this.restartPressed = false;
    this.pausePressed = false;
    this.mutePressed = false;
    this.anyPressed = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      this.anyPressed = true;
      if (e.key === 'x' || e.key === 'X') this.passPressed = true;
      if (e.key === 'c' || e.key === 'C') {
        this.shootHeld = true;
        this.shootPressed = true;
      }
      if (e.key === 'r' || e.key === 'R') this.restartPressed = true;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') this.pausePressed = true;
      if (e.key === 'm' || e.key === 'M') this.mutePressed = true;
      if (e.key === 'Enter') this.restartPressed = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      if (e.key === 'c' || e.key === 'C') {
        this.shootHeld = false;
        this.shootReleased = true;
      }
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouseDown = true;
      this.mouseClicked = true;
      this.anyPressed = true;
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Movement direction from WASD or the arrow keys, normalised. */
  moveDir() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0 };
    return { x: x / len, y: y / len };
  }

  get sprint() {
    return this.keys.has('shift');
  }

  /** Clear the one-frame edges after the game has read them. */
  endFrame() {
    this.passPressed = false;
    this.shootPressed = false;
    this.shootReleased = false;
    this.restartPressed = false;
    this.pausePressed = false;
    this.mutePressed = false;
    this.mouseClicked = false;
    this.anyPressed = false;
  }
}
