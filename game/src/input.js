// LUMEN SWARM — keyboard + mouse state.
// Held keys live in `keys`; keys pressed since the last frame live in
// `pressed` (edge-triggered, so Enter/P/E/Shift fire once per press).
// The main loop calls endFrame() after each update to clear the edges.

import { VIEW_W, VIEW_H } from './config.js';

const PREVENTED = [
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
];

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false };
    this.clicked = false; // left button pressed this frame
    this.rightPressed = false; // right button pressed this frame (dash)
    this.doubleClicked = false; // double-click this frame (nova bomb)

    window.addEventListener('keydown', (e) => {
      if (PREVENTED.includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        this.pressed.add(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouse.down = true;
        this.clicked = true;
      } else if (e.button === 2) {
        this.rightPressed = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('dblclick', () => {
      this.doubleClicked = true;
    });
  }

  // Normalised WASD / arrow movement vector, {x, y} each in [-1, 1].
  axis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get firing() {
    return this.mouse.down || this.keys.has('Space');
  }

  get dashQueued() {
    return this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight') || this.rightPressed;
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
    this.clicked = false;
    this.rightPressed = false;
    this.doubleClicked = false;
  }
}
