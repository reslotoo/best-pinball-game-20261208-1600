// physics.js — pure pinball physics: vectors, ball step, collisions.
// One job: move a ball and resolve it against segments and circles.
// No DOM, no imports: the caller owns the table data and the timestep.

export function vAdd(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function vSub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function vScale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function vDot(a, b) { return a.x * b.x + a.y * b.y; }
export function vLen(a) { return Math.hypot(a.x, a.y); }
export function vNorm(a) {
  const l = vLen(a) || 1;
  return { x: a.x / l, y: a.y / l };
}

// Closest point on segment AB to point P, plus distance.
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax, aby = by - ay;
  const len2 = abx * abx + aby * aby;
  let t = len2 === 0 ? 0 : ((px - ax) * abx + (py - ay) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + abx * t, cy = ay + aby * t;
  return { x: cx, y: cy, t, d: Math.hypot(px - cx, py - cy) };
}

export class Ball {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.r = 11;
    this.spin = 0;
    this.guided = null; // {path:[{x,y}...], t, dur} while riding a ramp
  }
  speed() { return Math.hypot(this.vx, this.vy); }
}

// Resolve ball vs a wall segment {x1,y1,x2,y2,rest}.
// Returns true when a contact happened this step.
export function collideSegment(ball, s) {
  const c = closestOnSegment(ball.x, ball.y, s.x1, s.y1, s.x2, s.y2);
  const minD = ball.r + (s.radius || 0);
  if (c.d >= minD || c.d === 0) return false;
  const nx = (ball.x - c.x) / c.d, ny = (ball.y - c.y) / c.d;
  // Positional correction: push the ball out of the wall.
  ball.x += nx * (minD - c.d);
  ball.y += ny * (minD - c.d);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const rest = s.rest ?? 0.35;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return true;
}

// Resolve ball vs a circle (bumper / post). Returns the contact normal or null.
export function collideCircle(ball, cx, cy, r, rest = 0.6) {
  const dx = ball.x - cx, dy = ball.y - cy;
  const d = Math.hypot(dx, dy);
  const minD = ball.r + r;
  if (d >= minD || d === 0) return null;
  const nx = dx / d, ny = dy / d;
  ball.x += nx * (minD - d);
  ball.y += ny * (minD - d);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return { x: nx, y: ny };
}

// Flipper: a capsule from a pivot at a given angle. `angVel` (rad/s) adds
// velocity at the contact point so a firing flipper really throws the ball.
export function collideFlipper(ball, pivot, angle, len, radius, angVel) {
  const tip = { x: pivot.x + Math.cos(angle) * len, y: pivot.y + Math.sin(angle) * len };
  const seg = { x1: pivot.x, y1: pivot.y, x2: tip.x, y2: tip.y, rest: 0.2 };
  const before = { x: ball.x, y: ball.y };
  const hit = collideSegment(ball, { ...seg, radius });
  if (!hit) return false;
  // Add flipper surface velocity at the contact point (perpendicular to arm).
  const c = closestOnSegment(before.x, before.y, seg.x1, seg.y1, seg.x2, seg.y2);
  const rx = c.x - pivot.x, ry = c.y - pivot.y;
  const surfVx = -angVel * ry, surfVy = angVel * rx;
  // Only add the part of the surface velocity that pushes the ball away
  // from the flipper face (dot with the push-out normal > 0).
  const nx = ball.x - c.x, ny = ball.y - c.y;
  const nl = Math.hypot(nx, ny) || 1;
  const push = (surfVx * nx + surfVy * ny) / nl;
  if (push > 0) {
    ball.vx += (surfVx * nx * nx) / (nl * nl) * 1.0 + surfVx * 0.35;
    ball.vy += (surfVy * ny * ny) / (nl * nl) * 1.0 + surfVy * 0.35;
    // Cap the boost so a flipper hit stays controllable.
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 1500) { ball.vx *= 1500 / sp; ball.vy *= 1500 / sp; }
  }
  return true;
}

// How many micro-steps to split a step into so the ball never moves more
// than ~8px per micro-step (its radius is 11): without this a fast ball
// tunnels straight through a zero-thickness wall segment.
export function microSteps(ball, dt) {
  const dist = ball.speed() * dt;
  return Math.max(1, Math.min(8, Math.ceil(dist / 8)));
}

// One fixed substep: gravity, drag, integrate, clamp speed.
export function stepBall(ball, dt, gravity, maxSpeed) {
  if (ball.guided) return; // ramp guide owns the position
  ball.vy += gravity * dt;
  const drag = Math.max(0, 1 - 0.12 * dt);
  ball.vx *= drag; ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > maxSpeed) { ball.vx *= maxSpeed / sp; ball.vy *= maxSpeed / sp; }
  ball.spin *= Math.max(0, 1 - 2 * dt);
}
