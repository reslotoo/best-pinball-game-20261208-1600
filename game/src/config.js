// config.js — WAYANG PINBALL table geometry + scoring table.
// One job: every number the table, physics and rules share lives here.
export const TABLE = {
  W: 900,
  H: 1400,
  BALL_R: 11,
  GRAVITY: 1500, // px/s^2 downward
  MAX_SPEED: 1500,
  DRAG: 0.12, // per second
  FLIPPER_LEN: 105,
  FLIPPER_R: 14,
  FLIPPER_REST: 0.52, // rad below horizontal (pointing toward drain gap)
  FLIPPER_SWEEP: 0.95, // rad the flipper rotates when fired
  FLIPPER_SPEED: 24, // rad/s snap speed
  BALL_SAVE_SECS: 12,
  PLUNGER_X: 825,
  PLUNGER_REST_Y: 1200,
  DRAIN_Y: 1330,
};

export const SCORE = {
  bumper: 1000,
  sling: 100,
  lane: 5000, // per WAYANG letter
  wayangComplete: 50000,
  ramp: 15000,
  orbit: 10000,
  dropTarget: 5000,
  dropAllBonus: 25000,
  spinnerTick: 100,
  skillShot: 100000,
  lock: 25000,
  jackpot: 250000,
  wizardJackpot: 500000,
  questComplete: 75000,
  wizardStart: 100000,
  outlaneSave: 10000,
};

export const QUESTS = [
  { id: 'arjun', hero: 'Arjuna', title: 'Panah Arjuna', goal: 'Hit 3 ramps in a row', need: 3, kind: 'ramp' },
  { id: 'bima', hero: 'Bima', title: 'Gada Bima', goal: 'Hit 9 pop bumpers', need: 9, kind: 'bumper' },
  { id: 'gatot', hero: 'Gatotkaca', title: 'Sayap Gatotkaca', goal: 'Fly 2 orbits', need: 2, kind: 'orbit' },
  { id: 'srikandi', hero: 'Srikandi', title: 'Busur Srikandi', goal: 'Drop all 3 targets', need: 3, kind: 'target' },
];

export const THEME = {
  bg: '#14100a',
  bgPanel: '#1d150c',
  gold: '#d9a441',
  goldBright: '#f5c95c',
  red: '#8e2f27',
  redBright: '#c94b3a',
  teal: '#2e7d6b',
  cream: '#f2e3c2',
  ink: '#1a1208',
  violet: '#6b4fa1',
  laneLit: '#ffd76a',
  ball: '#e8e8e8',
  ballHi: '#ffffff',
};

export const LETTERS = ['W', 'A', 'Y', 'A', 'N', 'G'];
