// input.js — keyboard + mouse input for WAYANG PINBALL.
// One job: turn device events into game actions. No game logic.
// Keys: Z / ArrowLeft = left flipper, Slash or ArrowRight = right flipper,
// Space / ArrowDown = plunger (hold to charge, release to launch),
// Enter = start / confirm, R = restart, P/Esc = pause, M = mute.
// Mouse: click left/right half = flippers; click+hold on the plunger lane
// charges, release launches; click anywhere on the title screen starts.

export class Input {
  constructor(canvas, hooks) {
    this.hooks = hooks; // {onFlipper(side, down), onPlunger(down), onStart, onRestart, onPause, onMute}
    this.leftDown = false;
    this.rightDown = false;
    this.plungerDown = false;
    this._bind(canvas);
  }

  _bind(canvas) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key;
      if (k === 'z' || k === 'Z' || k === 'ArrowLeft') { this.leftDown = true; this.hooks.onFlipper('left', true); e.preventDefault(); }
      else if (k === '/' || k === 'ArrowRight') { this.rightDown = true; this.hooks.onFlipper('right', true); e.preventDefault(); }
      else if (k === ' ' || k === 'ArrowDown') { this.plungerDown = true; this.hooks.onPlunger(true); e.preventDefault(); }
      else if (k === 'Enter') { this.hooks.onStart(); }
      else if (k === 'r' || k === 'R') { this.hooks.onRestart(); }
      else if (k === 'p' || k === 'P' || k === 'Escape') { this.hooks.onPause(); }
      else if (k === 'm' || k === 'M') { this.hooks.onMute(); }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key;
      if (k === 'z' || k === 'Z' || k === 'ArrowLeft') { this.leftDown = false; this.hooks.onFlipper('left', false); }
      else if (k === '/' || k === 'ArrowRight') { this.rightDown = false; this.hooks.onFlipper('right', false); }
      else if (k === ' ' || k === 'ArrowDown') { this.plungerDown = false; this.hooks.onPlunger(false); }
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      // Plunger lane is the right ~11% of the table.
      if (x > 0.88) { this.plungerDown = true; this.hooks.onPlunger(true); return; }
      if (x < 0.5) { this.leftDown = true; this.hooks.onFlipper('left', true); }
      else { this.rightDown = true; this.hooks.onFlipper('right', true); }
      this.hooks.onPointerDown(x, y);
    });
    const up = (e) => {
      if (this.leftDown) { this.leftDown = false; this.hooks.onFlipper('left', false); }
      if (this.rightDown) { this.rightDown = false; this.hooks.onFlipper('right', false); }
      if (this.plungerDown) { this.plungerDown = false; this.hooks.onPlunger(false); }
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
