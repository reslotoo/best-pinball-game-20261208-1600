// render.js — WAYANG PINBALL canvas rendering: batik table, wayang
// silhouettes, lit lanes, flippers, ball, particles, banners.
// One job: draw one frame from the view state. No game logic, no input.

import { THEME } from './config.js';
import { flipperSegment } from './table.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBatik(ctx, W, H, t) {
  ctx.fillStyle = THEME.bg;
  ctx.fillRect(0, 0, W, H);
  // Subtle batik diamond lattice.
  ctx.strokeStyle = 'rgba(217,164,65,0.12)';
  ctx.lineWidth = 1;
  const s = 46;
  for (let y = -s; y < H + s; y += s) {
    for (let x = -s; x < W + s; x += s) {
      const ox = ((y / s) % 2 === 0) ? 0 : s / 2;
      ctx.beginPath();
      ctx.moveTo(x + ox + s / 2, y);
      ctx.lineTo(x + ox + s, y + s / 2);
      ctx.lineTo(x + ox + s / 2, y + s);
      ctx.lineTo(x + ox, y + s / 2);
      ctx.closePath();
      ctx.stroke();
    }
  }
  // Warm glow at the top, cool shadow at the drain.
  const g = ctx.createRadialGradient(450, 240, 60, 450, 240, 620);
  g.addColorStop(0, 'rgba(245,201,92,0.14)');
  g.addColorStop(1, 'rgba(245,201,92,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Soft gold glow in the middle so the table never reads as empty dark space.
  const g2 = ctx.createRadialGradient(450, 800, 40, 450, 800, 520);
  g2.addColorStop(0, 'rgba(245,201,92,0.07)');
  g2.addColorStop(1, 'rgba(245,201,92,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
}

function drawWayangSilhouette(ctx, x, y, scale, flip) {
  // A stylised wayang puppet profile: tall crown, long nose, curved arm.
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.fillStyle = 'rgba(26,18,8,0.85)';
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Crown.
  ctx.moveTo(0, -150);
  ctx.lineTo(26, -110); ctx.lineTo(14, -96); ctx.lineTo(34, -70);
  ctx.lineTo(10, -58); ctx.lineTo(22, -20); ctx.lineTo(-6, -34);
  ctx.lineTo(-16, 10); ctx.lineTo(6, 30); ctx.lineTo(-8, 60);
  ctx.lineTo(10, 86); ctx.lineTo(-4, 110); ctx.lineTo(0, 150);
  ctx.lineTo(-24, 120); ctx.lineTo(-14, 84); ctx.lineTo(-30, 52);
  ctx.lineTo(-12, 26); ctx.lineTo(-26, -8); ctx.lineTo(-8, -30);
  ctx.lineTo(-20, -64); ctx.lineTo(-2, -84); ctx.lineTo(-14, -116);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function render(ctx, view) {
  const { table, balls, flipperAngles, flashes, particles, popups, banners,
    missions, score, ballsLeft, mult, timeMs, phase } = view;
  const W = 900, H = 1400;
  ctx.clearRect(0, 0, W, H);
  drawBatik(ctx, W, H, timeMs);

  // Wayang silhouettes flanking the upper playfield.
  drawWayangSilhouette(ctx, 115, 340, 0.8, false);
  drawWayangSilhouette(ctx, 785, 340, 0.8, true);

  // Gunungan (wayang mountain) watermark in the lower-middle playfield,
  // and a gong ring around the spinner: decoration only, drawn behind play.
  ctx.save();
  ctx.strokeStyle = 'rgba(217,164,65,0.28)';
  ctx.fillStyle = 'rgba(217,164,65,0.09)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(330, 1080);
  ctx.quadraticCurveTo(450, 820, 570, 1080);
  ctx.quadraticCurveTo(450, 1000, 330, 1080);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(380, 1080);
  ctx.quadraticCurveTo(450, 920, 520, 1080);
  ctx.quadraticCurveTo(450, 1020, 380, 1080);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(450, 700, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(450, 700, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // ---- Ramps (raised lanes, drawn under the playfield pieces) ----
  for (const r of table.ramps) {
    ctx.beginPath();
    ctx.moveTo(r.path[0].x, r.path[0].y);
    for (const p of r.path.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = 'rgba(217,164,65,0.4)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,201,92,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r.path[0].x, r.path[0].y);
    for (const p of r.path.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    const labelAt = r.id === 'ramp-center' ? { x: 545, y: 655 } : { x: 600, y: 905 };
    ctx.fillStyle = THEME.gold;
    ctx.font = 'bold 13px serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.name.toUpperCase() + ' 15K', labelAt.x, labelAt.y);
  }

  // ---- Walls: gold rails ----
  ctx.lineCap = 'round';
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 7;
  for (const w of table.walls) {
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(245,201,92,0.35)';
  ctx.lineWidth = 2;
  for (const w of table.walls) {
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
  }

  // ---- Skill hole + lock hole (temple) ----
  const sh = table.skillHole;
  ctx.beginPath();
  ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2);
  ctx.fillStyle = '#241a10';
  ctx.fill();
  ctx.strokeStyle = THEME.goldBright;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = THEME.goldBright;
  ctx.font = 'bold 15px serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKILL 100K', sh.x, sh.y - sh.r - 8);

  const lk = table.lockHole;
  ctx.beginPath();
  ctx.arc(lk.x, lk.y, lk.r, 0, Math.PI * 2);
  ctx.fillStyle = '#2a140f';
  ctx.fill();
  ctx.strokeStyle = missions.locks > 0 ? THEME.goldBright : THEME.red;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = THEME.cream;
  ctx.font = 'bold 13px serif';
  ctx.fillText('CANDI', lk.x, lk.y - lk.r - 6);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(lk.x - 22 + i * 22, lk.y + lk.r + 14, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < missions.locks ? THEME.goldBright : '#3a2a18';
    ctx.fill();
  }

  // ---- WAYANG lanes ----
  for (const lane of table.lanes) {
    ctx.beginPath();
    ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
    ctx.fillStyle = lane.lit ? THEME.laneLit : '#241a10';
    ctx.fill();
    ctx.strokeStyle = lane.lit ? '#fff2c0' : THEME.gold;
    ctx.lineWidth = lane.lit ? 4 : 2;
    ctx.stroke();
    ctx.fillStyle = lane.lit ? '#241a10' : THEME.gold;
    ctx.font = 'bold 22px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lane.letter, lane.x, lane.y + 1);
  }
  ctx.textBaseline = 'alphabetic';

  // ---- Pop bumpers ----
  for (const b of table.bumpers) {
    const flash = flashes[b.id] || 0;
    const heat = Math.max(0, 1 - (timeMs - flash) / 220);
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = heat > 0 ? '#ffd76a' : THEME.red;
    ctx.fill();
    ctx.strokeStyle = THEME.goldBright;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = heat > 0 ? '#fff6d8' : '#5d1d16';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1000', b.x, b.y + b.r + 16);
  }

  // ---- Slingshots ----
  for (const s of table.slings) {
    const flash = flashes[s.side] || 0;
    const heat = Math.max(0, 1 - (timeMs - flash) / 180);
    ctx.beginPath();
    ctx.moveTo(s.points[0].x, s.points[0].y);
    ctx.lineTo(s.points[1].x, s.points[1].y);
    ctx.lineTo(s.points[2].x, s.points[2].y);
    ctx.closePath();
    ctx.fillStyle = heat > 0 ? THEME.redBright : THEME.red;
    ctx.fill();
    ctx.strokeStyle = THEME.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---- Drop targets ----
  for (const t of table.dropTargets) {
    ctx.save();
    ctx.translate(t.x, t.y);
    if (t.down) ctx.translate(0, 8);
    rr(ctx, -t.w / 2, -t.h / 2, t.w, t.h, 4);
    ctx.fillStyle = t.down ? '#3a2a18' : THEME.teal;
    ctx.fill();
    ctx.strokeStyle = THEME.goldBright;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // ---- Spinner ----
  const sp = table.spinner;
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(sp.angle);
  ctx.fillStyle = THEME.goldBright;
  rr(ctx, -4, -sp.len / 2, 8, sp.len, 4);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = THEME.red;
  ctx.fill();

  // ---- Outlane save lights ----
  for (const o of table.outlanes) {
    const s = o.sensor;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = o.saveLit ? THEME.laneLit : '#241a10';
    ctx.fill();
    ctx.strokeStyle = THEME.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = o.saveLit ? '#241a10' : THEME.gold;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAVE', s.x, s.y + 4);
  }

  // ---- Plunger lane + power meter ----
  ctx.fillStyle = '#241a10';
  ctx.fillRect(802, 1180, 46, 100);
  ctx.strokeStyle = THEME.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(802, 1180, 46, 100);
  if (view.plungerPower > 0) {
    const h = 96 * view.plungerPower;
    ctx.fillStyle = view.plungerPower > 0.88 ? '#7dff8a' : THEME.goldBright;
    ctx.fillRect(806, 1276 - h, 38, h);
  }
  ctx.fillStyle = THEME.gold;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PLUNGER', 825, 1300);

  // ---- Flippers ----
  for (const side of ['left', 'right']) {
    const def = table.flipperDefs[side];
    const segm = flipperSegment(def, flipperAngles[side]);
    ctx.beginPath();
    ctx.moveTo(segm.x1, segm.y1);
    ctx.lineTo(segm.x2, segm.y2);
    ctx.strokeStyle = THEME.goldBright;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(segm.x1, segm.y1);
    ctx.lineTo(segm.x2, segm.y2);
    ctx.strokeStyle = '#8a5a1d';
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(def.px, def.py, 12, 0, Math.PI * 2);
    ctx.fillStyle = THEME.red;
    ctx.fill();
    ctx.strokeStyle = THEME.goldBright;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---- Ball trail + balls ----
  for (const b of balls) {
    if (b.trail) {
      for (let i = 0; i < b.trail.length; i++) {
        const p = b.trail[i];
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.r * (0.4 + 0.4 * (i / b.trail.length)), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(232,232,232,${0.12 * (i / b.trail.length)})`;
        ctx.fill();
      }
    }
    // Soft gold glow so the ball reads at a glance, even shrunk.
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 2.1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245,201,92,0.18)';
    ctx.fill();
    const g = ctx.createRadialGradient(b.x - 4, b.y - 5, 2, b.x, b.y, b.r + 2);
    g.addColorStop(0, THEME.ballHi);
    g.addColorStop(0.6, THEME.ball);
    g.addColorStop(1, '#9a9a9a');
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // ---- Particles ----
  for (const p of particles) {
    const life = Math.max(0, 1 - (timeMs - p.born) / p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * life + 1, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = life;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ---- Score popups ----
  ctx.textAlign = 'center';
  for (const p of popups) {
    const life = Math.max(0, 1 - (timeMs - p.born) / 900);
    ctx.globalAlpha = life;
    ctx.font = 'bold 22px serif';
    ctx.fillStyle = p.color || THEME.goldBright;
    ctx.fillText(p.text, p.x, p.y - (1 - life) * 40);
    ctx.globalAlpha = 1;
  }

  // ---- Banners (JACKPOT / quest / wizard) ----
  let by = 660;
  for (const bn of banners) {
    const life = Math.max(0, 1 - (timeMs - bn.born) / bn.life);
    ctx.globalAlpha = Math.min(1, life * 2);
    ctx.font = 'bold 54px serif';
    ctx.fillStyle = bn.color || THEME.goldBright;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 8;
    ctx.textAlign = 'center';
    ctx.strokeText(bn.text, 450, by);
    ctx.fillText(bn.text, 450, by);
    if (bn.sub) {
      ctx.font = 'bold 24px serif';
      ctx.fillStyle = THEME.cream;
      ctx.strokeText(bn.sub, 450, by + 38);
      ctx.fillText(bn.sub, 450, by + 38);
    }
    ctx.globalAlpha = 1;
    by += 110;
  }

  // ---- Drain label + ball-save indicator ----
  ctx.fillStyle = THEME.red;
  ctx.font = 'bold 16px serif';
  ctx.textAlign = 'center';
  ctx.fillText('DRAIN', 450, 1378);
  if (view.ballSaveActive) {
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 20px serif';
    ctx.fillText('BALL SAVE', 450, 1345);
  }
  if (phase === 'title') {
    ctx.fillStyle = 'rgba(10,6,2,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = THEME.goldBright;
    ctx.font = 'bold 84px serif';
    ctx.textAlign = 'center';
    ctx.fillText('WAYANG', 450, 560);
    ctx.fillText('PINBALL', 450, 650);
    ctx.fillStyle = THEME.cream;
    ctx.font = '26px serif';
    ctx.fillText('Shadow-puppet pinball — light the WAYANG lanes,', 450, 720);
    ctx.fillText('finish 4 hero quests, wake Mahabharata.', 450, 756);
    ctx.fillStyle = THEME.goldBright;
    ctx.font = 'bold 30px serif';
    ctx.fillText('Press ENTER or click to play', 450, 850);
    ctx.fillStyle = THEME.cream;
    ctx.font = '20px sans-serif';
    ctx.fillText('Z / ← left flipper · / / → right flipper · SPACE plunger', 450, 920);
    ctx.fillText('Mouse: click left/right half = flippers · hold right edge = plunger', 450, 950);
    if (view.highScore > 0) {
      ctx.fillStyle = THEME.goldBright;
      ctx.font = 'bold 26px serif';
      ctx.fillText(`HIGH SCORE  ${view.highScore.toLocaleString('en-US')}`, 450, 1010);
    }
  }
}
