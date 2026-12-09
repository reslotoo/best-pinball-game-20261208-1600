// main.js — WAYANG PINBALL game loop, states, collisions, scoring, HUD.
// One job: run the game. Imports physics/table/missions/audio/render/input.
// States: title → serving → playing → ballover → serving … → gameover.
// ?scene=title|play|multiball|quest|gameover stages a scene for screenshots
// and self-tests; window.__game exposes the state for headless tests.

import { TABLE, SCORE, QUESTS } from './config.js';
import { Ball, stepBall, microSteps, collideSegment, collideCircle, collideFlipper, closestOnSegment } from './physics.js';
import { buildTable, flipperSegment, ORBIT_GATE } from './table.js';
import { Missions } from './missions.js';
import { GamelanAudio } from './audio.js';
import { render } from './render.js';
import { Input } from './input.js';

const SUB_DT = 1 / 120;
const SKILL_POWER = [0.88, 1.0];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.table = buildTable();
    this.missions = new Missions();
    this.audio = new GamelanAudio();
    this.rng = mulberry32(20261208);
    this.phase = 'title'; // title | serving | playing | ballover | gameover | paused
    this.phaseBeforePause = 'title';
    this.balls = [];
    this.score = 0;
    this.ballsLeft = 3;
    this.highScore = Number(localStorage.getItem('wayang-pinball-high') || 0);
    this.flippers = {
      left: { angle: this.table.flipperDefs.left.rest, target: this.table.flipperDefs.left.rest, angVel: 0, down: false },
      right: { angle: this.table.flipperDefs.right.rest, target: this.table.flipperDefs.right.rest, angVel: 0, down: false },
    };
    this.plungerPower = 0;
    this.plungerCharging = false;
    this.plungerDir = 1;
    this.flashes = {};
    this.particles = [];
    this.popups = [];
    this.banners = [];
    this.timeMs = 0;
    this.lastTs = 0;
    this.acc = 0;
    this.serveTimer = 0;
    this.laneCooldown = {};
    this.orbitCooldown = 0;
    this.lockCooldown = 0;
    this.skillCooldown = 0;
    this.multiballBalls = 0;
    this.muted = false;
    this.servingBall = null;
    this.scene = new URLSearchParams(location.search).get('scene') || 'title';
    this._bindHud();
    this.input = new Input(canvas, {
      onFlipper: (side, down) => this.setFlipper(side, down),
      onPlunger: (down) => this.setPlunger(down),
      onStart: () => this.startGame(),
      onRestart: () => this.startGame(),
      onPause: () => this.togglePause(),
      onMute: () => this.toggleMute(),
      onPointerDown: (x, y) => { if (this.phase === 'title') this.startGame(); },
    });
    this._stageScene();
  }

  _bindHud() {
    this.hud = {
      score: document.getElementById('hud-score'),
      high: document.getElementById('hud-high'),
      balls: document.getElementById('hud-balls'),
      mult: document.getElementById('hud-mult'),
      quests: document.getElementById('hud-quests'),
      status: document.getElementById('hud-status'),
      locks: document.getElementById('hud-locks'),
    };
    this._updateHud();
  }

  _updateHud() {
    if (!this.hud.score) return;
    this.hud.score.textContent = this.score.toLocaleString('en-US');
    this.hud.high.textContent = Math.max(this.highScore, this.score).toLocaleString('en-US');
    this.hud.balls.textContent = '●'.repeat(Math.max(0, this.ballsLeft)) + '○'.repeat(Math.max(0, 3 - this.ballsLeft));
    this.hud.mult.textContent = 'x' + this.missions.multiplier;
    this.hud.locks.textContent = 'CANDI ' + '◆'.repeat(this.missions.locks) + '◇'.repeat(3 - this.missions.locks);
    const qs = this.missions.questStatus();
    this.hud.quests.innerHTML = qs.map((q) =>
      `<li class="${q.done ? 'done' : ''}"><b>${q.hero}</b> — ${q.title}: ${q.progress}/${q.need}${q.done ? ' ✓' : ''}</li>`).join('');
    const lit = this.table.lanes.filter((l) => l.lit).map((l) => l.letter).join('');
    this.hud.status.textContent =
      (this.missions.wizard.active ? 'MAHABHARATA WIZARD — all scores x2!  ' : '') +
      (this.missions.multiball.active ? 'MULTIBALL — jackpot lit on ramps!  ' : '') +
      `WAYANG [${lit.padEnd(6, '·')}]`;
  }

  _stageScene() {
    if (this.scene === 'play') {
      this.startGame(true);
      this._serveBall();
      this.launch(0.66);
      // Nudge the ball into the action: place it mid-table with speed.
      if (this.balls[0]) { this.balls[0].x = 450; this.balls[0].y = 500; this.balls[0].vx = -220; this.balls[0].vy = 320; }
    } else if (this.scene === 'multiball') {
      this.startGame(true);
      this.missions.locks = 2;
      this._serveBall();
      this.launch(0.66);
      const lock = this.missions.onLock(this.timeMs);
      this._applyResult(lock, 755, 610);
    } else if (this.scene === 'quest') {
      this.startGame(true);
      this.table.lanes.forEach((l, i) => { if (i < 4) l.lit = true; });
      this.missions.quests.arjun.progress = 2;
      this.missions.quests.bima.progress = 8;
      this.missions.quests.gatot.progress = 1;
      this._serveBall();
      this.launch(0.66);
      if (this.balls[0]) { this.balls[0].x = 450; this.balls[0].y = 850; this.balls[0].vx = 120; this.balls[0].vy = -520; }
      this.banners.push({ text: 'ARJUNA QUEST', sub: '1 more ramp to complete the quest', born: this.timeMs, life: 3000, color: '#f5c95c' });
    } else if (this.scene === 'gameover') {
      this.startGame(true);
      this.score = 1254000;
      this.ballsLeft = 0;
      this._endGame();
    }
    this._updateHud();
  }

  startGame(silent = false) {
    if (this.phase === 'playing' || this.phase === 'serving') return;
    this.audio.ensure();
    this.missions.resetGame();
    this.table = buildTable();
    this.score = 0;
    this.ballsLeft = 3;
    this.balls = [];
    this.popups = [];
    this.banners = [];
    this.particles = [];
    this.multiballBalls = 0;
    this.phase = 'serving';
    this._serveBall();
    if (!silent) this._updateHud();
  }

  _serveBall() {
    const b = new Ball(TABLE.PLUNGER_X, TABLE.PLUNGER_REST_Y + 69);
    b.r = TABLE.BALL_R;
    b.trail = [];
    this.servingBall = b;
    this.balls = [b];
    this.missions.resetBall(this.timeMs);
    this.plungerPower = 0;
    this.plungerCharging = false;
    this.phase = 'serving';
  }

  launch(power) {
    const b = this.servingBall;
    if (!b || this.phase !== 'serving') return false;
    const p = power ?? this.plungerPower;
    b.vy = -(800 + 1500 * p);
    b.vx = 0;
    this.servingBall = null;
    this.plungerPower = 0;
    this.plungerCharging = false;
    this.phase = 'playing';
    this.audio.launch();
    // Skill shot is judged when the ball passes the skill sensor.
    return true;
  }

  setFlipper(side, down) {
    const f = this.flippers[side];
    const def = this.table.flipperDefs[side];
    f.down = down;
    if (side === 'left') f.target = down ? def.rest - def.sweep : def.rest;
    else f.target = down ? def.rest + def.sweep : def.rest;
    if (down) this.audio.flipper();
  }

  setPlunger(down) {
    if (this.phase !== 'serving' || !this.servingBall) return;
    if (down) { this.plungerCharging = true; this.audio.ensure(); }
    else if (this.plungerCharging) { this.launch(); }
  }

  togglePause() {
    if (this.phase === 'paused') { this.phase = this.phaseBeforePause; }
    else if (this.phase === 'playing' || this.phase === 'serving') {
      this.phaseBeforePause = this.phase;
      this.phase = 'paused';
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
  }

  // ---- scoring / events ----
  _applyResult(res, x, y) {
    if (!res) return;
    const pts = Math.round(res.points * this.missions.multiplier);
    if (pts > 0) {
      this.score += pts;
      this.popups.push({ x, y: y - 10, text: '+' + pts.toLocaleString('en-US'), born: this.timeMs, color: '#f5c95c' });
    }
    for (const ev of res.events || []) this._handleEvent(ev, x, y);
    this._updateHud();
  }

  _handleEvent(ev, x, y) {
    const burst = (n, color) => {
      for (let i = 0; i < n; i++) {
        const a = this.rng() * Math.PI * 2;
        const sp = 60 + this.rng() * 220;
        this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, born: this.timeMs, life: 500 + this.rng() * 400, size: 2 + this.rng() * 3, color });
      }
    };
    if (ev === 'bumper') { this.audio.bumper(); burst(10, '#ffd76a'); }
    else if (ev === 'sling') { this.audio.sling(); }
    else if (ev.startsWith('lane-')) { this.audio.lane(); burst(8, '#f5c95c'); }
    else if (ev === 'wayang-complete') {
      this.banners.push({ text: 'WAYANG!', sub: 'All lanes lit — +50,000', born: this.timeMs, life: 2200, color: '#f5c95c' });
      this.audio.quest();
    } else if (ev.startsWith('ramp-')) { this.audio.ramp(); burst(12, '#7dff8a'); }
    else if (ev === 'orbit') { this.audio.orbit(); }
    else if (ev.startsWith('drop-')) { this.audio.target(); burst(8, '#2e7d6b'); }
    else if (ev === 'drops-reset') { this.table.dropTargets.forEach((t) => { t.down = false; }); }
    else if (ev === 'lock') { this.audio.lock(); }
    else if (ev === 'multiball-start') {
      this.banners.push({ text: 'MULTIBALL!', sub: '3 BALLS — JACKPOT 250K ON RAMPS', born: this.timeMs, life: 2600, color: '#f5c95c' });
      this.audio.multiball();
      this._startMultiballBalls();
    } else if (ev === 'jackpot') {
      this.banners.push({ text: 'JACKPOT!', sub: '+250,000', born: this.timeMs, life: 2400, color: '#ffd76a' });
      this.audio.jackpot();
      burst(30, '#ffd76a');
    } else if (ev.startsWith('quest-')) {
      const hero = ev.slice(6);
      this.banners.push({ text: `${hero.toUpperCase()} QUEST DONE!`, sub: '+75,000', born: this.timeMs, life: 2400, color: '#f5c95c' });
      this.audio.quest();
      burst(20, '#f5c95c');
    } else if (ev === 'wizard-start') {
      this.banners.push({ text: 'MAHABHARATA!', sub: 'WIZARD MODE — ALL SCORES x2 FOR 30s', born: this.timeMs, life: 3200, color: '#c94b3a' });
      this.audio.wizard();
      burst(40, '#c94b3a');
    } else if (ev === 'skill-shot') {
      this.banners.push({ text: 'SKILL SHOT!', sub: '+100,000', born: this.timeMs, life: 2400, color: '#7dff8a' });
      this.audio.skillShot();
      burst(24, '#7dff8a');
    } else if (ev === 'outlane-save') {
      this.banners.push({ text: 'SAVED!', sub: 'Outlane save — ball returned', born: this.timeMs, life: 1800, color: '#7dff8a' });
    }
  }

  _startMultiballBalls() {
    // Two extra balls join from the plunger lane with staggered launches.
    for (let i = 0; i < 2; i++) {
      const b = new Ball(TABLE.PLUNGER_X, TABLE.PLUNGER_REST_Y + 69 - i * 40);
      b.r = TABLE.BALL_R;
      b.trail = [];
      b.vy = -(1100 + i * 350);
      b.vx = -40 * (i + 1);
      b.multiballDelay = i * 350;
      this.balls.push(b);
    }
    this.multiballBalls = 2;
  }

  // ---- per-substep physics + rules ----
  _step(dt) {
    this.timeMs += dt * 1000;
    const tickRes = this.missions.tick(this.timeMs);
    if (tickRes.events.includes('wizard-end')) {
      this.banners.push({ text: 'WIZARD OVER', sub: '', born: this.timeMs, life: 1600, color: '#f2e3c2' });
    }
    // Flippers.
    for (const side of ['left', 'right']) {
      const f = this.flippers[side];
      const prev = f.angle;
      const diff = f.target - f.angle;
      const maxStep = TABLE.FLIPPER_SPEED * dt;
      f.angle += Math.max(-maxStep, Math.min(maxStep, diff));
      f.angVel = (f.angle - prev) / dt;
    }
    // Plunger charging (ping-pong 0..1).
    if (this.plungerCharging && this.phase === 'serving') {
      this.plungerPower += this.plungerDir * dt * 1.4;
      if (this.plungerPower >= 1) { this.plungerPower = 1; this.plungerDir = -1; }
      if (this.plungerPower <= 0) { this.plungerPower = 0; this.plungerDir = 1; }
    }
    // Particles.
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
    this.particles = this.particles.filter((p) => this.timeMs - p.born < p.life);
    this.popups = this.popups.filter((p) => this.timeMs - p.born < 900);
    this.banners = this.banners.filter((b) => this.timeMs - b.born < b.life);

    for (const ball of [...this.balls]) {
      if (ball.multiballDelay > 0) { ball.multiballDelay -= dt * 1000; continue; }
      if (ball.guided) { this._stepGuided(ball, dt); continue; }
      // Micro-step so a fast ball never tunnels through a wall.
      const k = microSteps(ball, dt);
      for (let m = 0; m < k; m++) {
        stepBall(ball, dt / k, TABLE.GRAVITY, 2200);
        this._collide(ball, dt / k);
        if (!this.balls.includes(ball)) break; // captured by the lock hole
        if (ball.y > TABLE.DRAIN_Y) break;
      }
      // Trail.
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 14) ball.trail.shift();
      // Drain.
      if (ball.y > TABLE.DRAIN_Y) this._onDrain(ball);
    }
    // Spinner decay.
    const sp = this.table.spinner;
    sp.angle += sp.vel * dt;
    sp.vel *= Math.max(0, 1 - 1.5 * dt);
    if (Math.abs(sp.vel) > 6 && this._spinnerTickReady !== false) {
      // one tick per half turn: handled in _collide via angle crossing
    }
  }

  _stepGuided(ball, dt) {
    const g = ball.guided;
    g.t += dt / g.dur;
    if (g.t >= 1) {
      ball.guided = null;
      ball.x = g.exit.x; ball.y = g.exit.y;
      ball.vx = g.exit.vx; ball.vy = g.exit.vy;
      return;
    }
    // Piecewise-linear interpolation along the path.
    const pts = g.path;
    const segCount = pts.length - 1;
    const f = g.t * segCount;
    const i = Math.min(segCount - 1, Math.floor(f));
    const u = f - i;
    ball.x = pts[i].x + (pts[i + 1].x - pts[i].x) * u;
    ball.y = pts[i].y + (pts[i + 1].y - pts[i].y) * u;
    ball.vx = 0; ball.vy = 0;
  }

  _collide(ball, dt) {
    const t = this.table;
    // Walls.
    for (const w of t.walls) collideSegment(ball, w);
    // Flippers.
    for (const side of ['left', 'right']) {
      const def = t.flipperDefs[side];
      const f = this.flippers[side];
      collideFlipper(ball, { x: def.px, y: def.py }, f.angle, def.len, TABLE.FLIPPER_R, f.angVel);
    }
    // Pop bumpers: active kick away from the centre.
    for (const b of t.bumpers) {
      const n = collideCircle(ball, b.x, b.y, b.r, 0.4);
      if (n) {
        const sp = Math.max(620, ball.speed() * 1.05);
        ball.vx = n.x * sp; ball.vy = n.y * sp;
        this.flashes[b.id] = this.timeMs;
        this._applyResult(this.missions.onBumper(this.timeMs), b.x, b.y);
      }
    }
    // Slingshots: the two upper faces kick the ball down-out.
    for (const s of t.slings) {
      const face = { x1: s.points[0].x, y1: s.points[0].y, x2: s.points[1].x, y2: s.points[1].y, rest: 0.3 };
      if (collideSegment(ball, face)) {
        const dir = s.side === 'left' ? -1 : 1;
        ball.vx += dir * 160; ball.vy += 120;
        this.flashes[s.side] = this.timeMs;
        this._applyResult(this.missions.onSling(this.timeMs), ball.x, ball.y);
      }
    }
    // WAYANG lanes (sensors, with cooldown).
    for (const lane of t.lanes) {
      const d = Math.hypot(ball.x - lane.x, ball.y - lane.y);
      if (d < lane.r + ball.r) {
        const key = lane.id;
        if (!this.laneCooldown[key] || this.timeMs - this.laneCooldown[key] > 700) {
          this.laneCooldown[key] = this.timeMs;
          if (!lane.lit) {
            lane.lit = true;
            this._applyResult(this.missions.onLane(Number(key.split('-')[1]), this.timeMs), lane.x, lane.y);
          }
        }
      }
    }
    // Ramps: gate sensor, needs upward speed.
    for (const r of t.ramps) {
      const d = Math.hypot(ball.x - r.gate.x, ball.y - r.gate.y);
      if (d < r.gate.r + ball.r && ball.vy < -120) {
        const key = r.id;
        if (!this.laneCooldown[key] || this.timeMs - this.laneCooldown[key] > 900) {
          this.laneCooldown[key] = this.timeMs;
          ball.guided = { path: r.path, t: 0, dur: 0.7, exit: r.exit };
          this._applyResult(this.missions.onRamp(r.id, this.timeMs), r.gate.x, r.gate.y);
        }
      }
    }
    // Orbit gate: fast leftward travel along the top arch.
    {
      const d = Math.hypot(ball.x - ORBIT_GATE.x, ball.y - ORBIT_GATE.y);
      if (d < ORBIT_GATE.r && ball.vx < -250 && this.timeMs - this.orbitCooldown > 1200) {
        this.orbitCooldown = this.timeMs;
        this._applyResult(this.missions.onOrbit(this.timeMs), ORBIT_GATE.x, ORBIT_GATE.y);
      }
    }
    // Drop targets: ball vs rectangle (treat top edge + sides as segments).
    for (const tg of t.dropTargets) {
      if (tg.down) continue;
      const hw = tg.w / 2, hh = tg.h / 2;
      const nx = Math.max(tg.x - hw, Math.min(ball.x, tg.x + hw));
      const ny = Math.max(tg.y - hh, Math.min(ball.y, tg.y + hh));
      const d = Math.hypot(ball.x - nx, ball.y - ny);
      if (d < ball.r) {
        tg.down = true;
        // Bounce the ball back down.
        if (ball.vy < 0) ball.vy = -ball.vy * 0.4;
        ball.vy = Math.abs(ball.vy) * 0.5 + 60;
        this._applyResult(this.missions.onDropTarget(tg.id, this.timeMs), tg.x, tg.y);
      }
    }
    // Spinner: ball crossing the spinner line spins it.
    {
      const sp = t.spinner;
      const c = closestOnSegment(ball.x, ball.y, sp.x - Math.sin(sp.angle) * sp.len / 2, sp.y - Math.cos(sp.angle) * sp.len / 2, sp.x + Math.sin(sp.angle) * sp.len / 2, sp.y + Math.cos(sp.angle) * sp.len / 2);
      if (c.d < ball.r + 4) {
        const before = Math.floor(sp.angle / Math.PI);
        sp.vel += ball.vx * 0.02;
        sp.angle += ball.vx * 0.002;
        const after = Math.floor(sp.angle / Math.PI);
        if (after !== before) this._applyResult(this.missions.onSpinnerTick(this.timeMs), sp.x, sp.y);
        ball.vx *= 0.98;
      }
    }
    // Temple lock hole: slow ball near the hole is captured.
    {
      const lk = t.lockHole;
      const d = Math.hypot(ball.x - lk.x, ball.y - lk.y);
      if (d < lk.r && ball.speed() < 520 && this.timeMs - this.lockCooldown > 1500) {
        this.lockCooldown = this.timeMs;
        this._applyResult(this.missions.onLock(this.timeMs), lk.x, lk.y);
        // Captured ball is held, then a fresh ball is served.
        this.balls = this.balls.filter((b) => b !== ball);
        if (this.balls.length === 0) {
          if (this.missions.multiball.active) { /* multiball balls already added */ }
          else { this._serveBall(); this.phase = 'serving'; }
        }
        return;
      }
    }
    // Skill shot sensor on the arch.
    {
      const sh = t.skillHole;
      const d = Math.hypot(ball.x - sh.x, ball.y - sh.y);
      if (d < sh.r + 6 && ball.vx < -200 && this.timeMs - this.skillCooldown > 2000) {
        this.skillCooldown = this.timeMs;
        this._applyResult(this.missions.onSkillShot(this.timeMs), sh.x, sh.y);
      }
    }
    // Outlane save sensors.
    for (const o of t.outlanes) {
      const s = o.sensor;
      const d = Math.hypot(ball.x - s.x, ball.y - s.y);
      if (d < s.r + ball.r && !o.saveLit) {
        o.saveLit = true;
        this._applyResult(this.missions.onOutlaneSave(this.timeMs), s.x, s.y);
      }
    }
    // Ramp miss resets the Arjuna chain when the ball reaches the flippers slow.
    if (ball.y > 1050 && Math.abs(ball.vy) < 60) this.missions.onRampMiss();
  }

  _onDrain(ball) {
    this.balls = this.balls.filter((b) => b !== ball);
    this.audio.drain();
    this.missions.combo = { count: 0, mult: 1, lastHitAt: this.timeMs };
    // Ball save: a fresh ball if the save window is still open.
    if (this.timeMs < this.missions.ballSaveUntil) {
      this.banners.push({ text: 'BALL SAVED', sub: '', born: this.timeMs, life: 1600, color: '#7dff8a' });
      this._serveBall();
      this._updateHud();
      return;
    }
    if (this.balls.length > 0) { this._updateHud(); return; } // multiball continues
    this.missions.multiball.active = false;
    this.ballsLeft -= 1;
    if (this.ballsLeft <= 0) { this._endGame(); return; }
    this._serveBall();
    this._updateHud();
  }

  _endGame() {
    this.phase = 'gameover';
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('wayang-pinball-high', String(this.highScore));
    }
    this.audio.gameOver();
    this._updateHud();
  }

  frame(ts) {
    requestAnimationFrame((t) => this.frame(t));
    if (!this.lastTs) this.lastTs = ts;
    let dt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    if (dt > 0.1) dt = 0.1;
    if (this.phase !== 'paused') {
      this.acc += dt;
      let n = 0;
      while (this.acc >= SUB_DT && n < 40) {
        this._step(SUB_DT);
        this.acc -= SUB_DT;
        n++;
      }
      if (n === 40) this.acc = 0;
    }
    render(this.ctx, {
      table: this.table,
      balls: this.balls,
      flipperAngles: { left: this.flippers.left.angle, right: this.flippers.right.angle },
      flashes: this.flashes,
      particles: this.particles,
      popups: this.popups,
      banners: this.banners,
      missions: this.missions,
      score: this.score,
      ballsLeft: this.ballsLeft,
      mult: this.missions.multiplier,
      timeMs: this.timeMs,
      phase: this.phase,
      highScore: this.highScore,
      plungerPower: this.plungerPower,
      ballSaveActive: this.timeMs < this.missions.ballSaveUntil && this.phase === 'playing',
    });
  }

  // Synchronous stepping for headless tests (no rAF needed).
  stepSync(seconds) {
    const steps = Math.round(seconds / SUB_DT);
    for (let i = 0; i < steps; i++) this._step(SUB_DT);
  }
}

function boot() {
  const canvas = document.getElementById('game');
  canvas.width = TABLE.W;
  canvas.height = TABLE.H;
  const game = new Game(canvas);
  window.__game = game;
  window.__wayang = {
    score: () => game.score,
    phase: () => game.phase,
    balls: () => game.balls.length,
    ballPos: () => game.balls.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy) })),
    launch: (p) => game.launch(p),
    flipper: (side, down) => game.setFlipper(side, down),
    flipperAngles: () => ({ left: game.flippers.left.angle, right: game.flippers.right.angle }),
    setBall: (x, y, vx, vy) => {
      if (!game.balls[0]) return false;
      const b = game.balls[0];
      b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.guided = null;
      return true;
    },
    setBallsLeft: (n) => { game.ballsLeft = n; },
    lanesLit: () => game.table.lanes.map((l) => l.lit),
    dropsDown: () => game.table.dropTargets.map((t) => t.down),
    stepSync: (s) => game.stepSync(s),
    start: () => game.startGame(),
    state: () => ({ score: game.score, phase: game.phase, ballsLeft: game.ballsLeft, mult: game.missions.multiplier, locks: game.missions.locks, wayang: game.table.lanes.map((l) => l.lit) }),
  };
  requestAnimationFrame((t) => game.frame(t));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
