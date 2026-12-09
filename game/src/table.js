// table.js — WAYANG PINBALL table layout: every wall, bumper, lane, ramp,
// target, hole and flipper, built from config.js numbers.
// One job: the static geometry of the table. No physics, no rendering.

import { TABLE } from './config.js';

function seg(x1, y1, x2, y2, rest = 0.35, radius = 0) {
  return { x1, y1, x2, y2, rest, radius };
}

// Arch points: ellipse arc, center (450, 230), rx 400, ry 175,
// from the left wall top (50, 230) over the top (450, 55) to (850, 230).
function archPoints(n = 28) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (i / n) * Math.PI; // PI -> 0
    pts.push({ x: 450 + Math.cos(a) * 400, y: 230 - Math.sin(a) * 175 });
  }
  return pts;
}

export function buildTable() {
  const walls = [];
  const arch = archPoints();
  for (let i = 0; i < arch.length - 1; i++) {
    walls.push(seg(arch[i].x, arch[i].y, arch[i + 1].x, arch[i + 1].y, 0.4));
  }
  // Side walls (down to where the outlane outer slants begin).
  walls.push(seg(50, 230, 50, 1080, 0.35));
  walls.push(seg(850, 230, 850, 1280, 0.35));
  // Plunger lane divider (right channel x 800..850), top open so the ball
  // can cross over the arch into the playfield.
  walls.push(seg(800, 240, 800, 1080, 0.3));
  // Plunger lane floor stop.
  walls.push(seg(800, 1280, 850, 1280, 0.3));
  // Outlane outer slants: the playfield edge slants inward toward the drain.
  walls.push(seg(50, 1080, 130, 1195, 0.35));
  walls.push(seg(800, 1080, 770, 1195, 0.35));
  // Outlane dividers: the channel between the outer slant and the divider
  // is the outlane (drains); divider..slingshot is the inlane (feeds flipper).
  walls.push(seg(180, 1050, 225, 1195, 0.35));
  walls.push(seg(720, 1050, 675, 1195, 0.35));
  // Inlane guide walls from the dividers down to the flippers.
  walls.push(seg(225, 1195, 270, 1225, 0.3));
  walls.push(seg(675, 1195, 630, 1225, 0.3));
  // Slingshot faces (the two upper edges of each triangle; the triangle
  // bodies are drawn in render.js and kicked in main.js).
  walls.push(seg(250, 1090, 325, 1055, 0.55));
  walls.push(seg(325, 1055, 325, 1170, 0.55));
  walls.push(seg(650, 1090, 575, 1055, 0.55));
  walls.push(seg(575, 1055, 575, 1170, 0.55));
  // Upper playfield guide: a rail under the WAYANG lanes that keeps the
  // ball from falling straight down the middle too fast.
  walls.push(seg(230, 500, 300, 540, 0.4));
  walls.push(seg(670, 500, 600, 540, 0.4));
  // Orbit return rails: a ball coming down from the top arch is guided
  // toward the WAYANG lanes instead of hugging the side wall to the drain.
  walls.push(seg(110, 340, 250, 430, 0.4));
  walls.push(seg(790, 340, 650, 430, 0.4));
  // Temple lock enclosure (open at the bottom-left so the ball can enter).
  walls.push(seg(720, 560, 790, 560, 0.4));
  walls.push(seg(790, 560, 790, 660, 0.4));
  walls.push(seg(720, 660, 790, 660, 0.4));

  const slings = [
    { side: 'left', points: [{ x: 250, y: 1090 }, { x: 325, y: 1055 }, { x: 325, y: 1170 }] },
    { side: 'right', points: [{ x: 650, y: 1090 }, { x: 575, y: 1055 }, { x: 575, y: 1170 }] },
  ];

  const bumpers = [
    { x: 300, y: 320, r: 34, id: 'bumper-left' },
    { x: 450, y: 260, r: 34, id: 'bumper-mid' },
    { x: 600, y: 320, r: 34, id: 'bumper-right' },
  ];

  // WAYANG rollover lanes, arc across the upper-middle playfield.
  const letters = ['W', 'A', 'Y', 'A', 'N', 'G'];
  const lanes = letters.map((letter, i) => ({
    x: 250 + i * 80, y: 430, r: 22, letter, id: `lane-${i}`, lit: false,
  }));

  // Ramps: sensor gate + guided return path back to the left inlane.
  const ramps = [
    {
      id: 'ramp-center', name: 'Candi Ramp',
      gate: { x: 450, y: 640, r: 30 }, dir: { x: 0, y: -1 },
      path: [{ x: 450, y: 640 }, { x: 450, y: 500 }, { x: 380, y: 420 },
             { x: 280, y: 470 }, { x: 200, y: 560 }, { x: 175, y: 700 }],
      exit: { x: 175, y: 720, vx: -40, vy: 320 },
    },
    {
      id: 'ramp-right', name: 'Naga Ramp',
      gate: { x: 700, y: 880, r: 30 }, dir: { x: 0.3, y: -1 },
      path: [{ x: 700, y: 880 }, { x: 720, y: 720 }, { x: 680, y: 560 },
             { x: 600, y: 460 }, { x: 480, y: 440 }, { x: 360, y: 480 }],
      exit: { x: 350, y: 500, vx: -160, vy: 240 },
    },
  ];

  const dropTargets = [0, 1, 2].map((i) => ({
    x: 350 + i * 70, y: 560, w: 46, h: 18, id: `drop-${i}`, down: false,
  }));

  const spinner = { x: 450, y: 700, len: 64, angle: 0, vel: 0 };

  const outlanes = [
    { side: 'left', x0: 55, x1: 190, y0: 1060, y1: 1195, saveLit: false, sensor: { x: 125, y: 1090, r: 24 } },
    { side: 'right', x0: 710, x1: 845, y0: 1060, y1: 1195, saveLit: false, sensor: { x: 752, y: 1090, r: 24 } },
  ];

  const lockHole = { x: 755, y: 610, r: 24 };
  const skillHole = { x: 450, y: 140, r: 30 };

  const flipperDefs = {
    left: { px: 330, py: 1240, len: TABLE.FLIPPER_LEN, rest: TABLE.FLIPPER_REST, sweep: TABLE.FLIPPER_SWEEP, side: 'left' },
    right: { px: 570, py: 1240, len: TABLE.FLIPPER_LEN, rest: Math.PI - TABLE.FLIPPER_REST, sweep: TABLE.FLIPPER_SWEEP, side: 'right' },
  };

  const plunger = { x: TABLE.PLUNGER_X, y: TABLE.PLUNGER_REST_Y, power: 0 };

  return {
    walls, slings, bumpers, lanes, ramps, dropTargets, spinner, outlanes,
    lockHole, skillHole, flipperDefs, plunger,
  };
}

export function flipperSegment(def, angle) {
  return {
    x1: def.px, y1: def.py,
    x2: def.px + Math.cos(angle) * def.len,
    y2: def.py + Math.sin(angle) * def.len,
  };
}

// Orbit sensor: the ball travelling fast left along the top arch.
export const ORBIT_GATE = { x: 170, y: 210, r: 34 };
