// missions.js — WAYANG PINBALL rules engine: WAYANG lanes, 4 hero quests,
// temple locks, multiball, combos, wizard mode, ball save.
// One job: pure game rules. No DOM, no rendering, no audio.
// Every method returns { points, events: [string] } — the caller applies
// points (× combo multiplier) and shows the events.

import { SCORE, QUESTS } from './config.js';

export class Missions {
  constructor() {
    this.resetGame();
  }

  resetGame() {
    this.wayang = [false, false, false, false, false, false];
    this.quests = {};
    for (const q of QUESTS) this.quests[q.id] = { progress: 0, done: false };
    this.activeQuest = 'arjun';
    this.locks = 0;
    this.multiball = { active: false, jackpotLit: false, jackpots: 0 };
    this.combo = { count: 0, mult: 1, lastHitAt: 0 };
    this.ballSaveUntil = 0; // game-time ms; 0 = inactive
    this.wizard = { active: false, until: 0 };
    this.skillShotArmed = false;
    this.skillShotUntil = 0; // skill shot only counts shortly after launch
    this.bumpersHit = 0;
    this.rampsInRow = 0;
    this.orbits = 0;
    this.dropsDown = 0;
    this.timeMs = 0;
  }

  resetBall(nowMs) {
    this.rampsInRow = 0;
    this.combo = { count: 0, mult: 1, lastHitAt: nowMs };
    this.ballSaveUntil = nowMs + 12000;
    this.skillShotArmed = true;
    this.skillShotUntil = nowMs + 4000;
  }

  tick(nowMs) {
    this.timeMs = nowMs;
    if (this.wizard.active && nowMs > this.wizard.until) {
      this.wizard.active = false;
      return { points: 0, events: ['wizard-end'] };
    }
    if (this.combo.count > 0 && nowMs - this.combo.lastHitAt > 4000) {
      this.combo = { count: 0, mult: 1, lastHitAt: nowMs };
    }
    return { points: 0, events: [] };
  }

  comboHit(nowMs) {
    if (nowMs - this.combo.lastHitAt > 4000) this.combo.count = 0;
    this.combo.count += 1;
    this.combo.lastHitAt = nowMs;
    this.combo.mult = Math.min(5, 1 + Math.floor(this.combo.count / 4));
    return this.combo.mult;
  }

  get multiplier() {
    return this.wizard.active ? this.combo.mult * 2 : this.combo.mult;
  }

  onLane(index, nowMs) {
    const events = [];
    let points = 0;
    if (this.wayang[index]) return { points, events };
    this.wayang[index] = true;
    points += SCORE.lane;
    this.comboHit(nowMs);
    events.push(`lane-${index}`);
    if (this.wayang.every(Boolean)) {
      points += SCORE.wayangComplete;
      events.push('wayang-complete');
      this.wayang = [false, false, false, false, false, false];
      events.push('quest-advance');
    }
    return { points, events };
  }

  onBumper(nowMs) {
    this.bumpersHit += 1;
    this.comboHit(nowMs);
    const events = ['bumper'];
    let points = SCORE.bumper;
    const q = this.quests.bima;
    if (!q.done) {
      q.progress += 1;
      if (q.progress >= 9) {
        q.done = true;
        points += SCORE.questComplete;
        events.push('quest-bima');
        events.push(...this._checkWizard());
      }
    }
    return { points, events };
  }

  onSling(nowMs) {
    this.comboHit(nowMs);
    return { points: SCORE.sling, events: ['sling'] };
  }

  onRamp(id, nowMs) {
    this.comboHit(nowMs);
    const events = [`ramp-${id}`];
    let points = SCORE.ramp;
    this.rampsInRow += 1;
    if (this.multiball.jackpotLit) {
      points += SCORE.jackpot;
      this.multiball.jackpots += 1;
      events.push('jackpot');
      this.multiball.jackpotLit = false;
      events.push('jackpot-off');
    }
    const q = this.quests.arjun;
    if (!q.done && this.rampsInRow >= 3) {
      q.done = true;
      q.progress = 3;
      points += SCORE.questComplete;
      events.push('quest-arjun');
      events.push(...this._checkWizard());
    } else if (!q.done) {
      q.progress = this.rampsInRow;
    }
    return { points, events };
  }

  onRampMiss() {
    this.rampsInRow = 0;
    return { points: 0, events: [] };
  }

  onOrbit(nowMs) {
    this.comboHit(nowMs);
    const events = ['orbit'];
    let points = SCORE.orbit;
    this.orbits += 1;
    if (this.multiball.jackpotLit) {
      points += SCORE.jackpot;
      this.multiball.jackpots += 1;
      events.push('jackpot');
      this.multiball.jackpotLit = false;
    }
    const q = this.quests.gatot;
    if (!q.done) {
      q.progress = Math.min(2, this.orbits);
      if (this.orbits >= 2) {
        q.done = true;
        points += SCORE.questComplete;
        events.push('quest-gatot');
        events.push(...this._checkWizard());
      }
    }
    return { points, events };
  }

  onDropTarget(id, nowMs) {
    this.comboHit(nowMs);
    const events = [`drop-${id}`];
    let points = SCORE.dropTarget;
    this.dropsDown += 1;
    const q = this.quests.srikandi;
    if (!q.done && this.dropsDown >= 3) {
      q.done = true;
      q.progress = 3;
      points += SCORE.questComplete + SCORE.dropAllBonus;
      events.push('quest-srikandi');
      events.push('drops-reset');
      events.push(...this._checkWizard());
    } else if (!q.done) {
      q.progress = this.dropsDown;
    }
    return { points, events };
  }

  onSpinnerTick(nowMs) {
    this.comboHit(nowMs);
    return { points: SCORE.spinnerTick, events: ['spinner'] };
  }

  onLock(nowMs) {
    const events = ['lock'];
    let points = SCORE.lock;
    this.locks += 1;
    if (this.locks >= 3) {
      this.locks = 0;
      this.multiball.active = true;
      this.multiball.jackpotLit = true;
      events.push('multiball-start');
    } else {
      events.push(`lock-${this.locks}`);
    }
    return { points, events };
  }

  onSkillShot(nowMs) {
    if (!this.skillShotArmed || nowMs > this.skillShotUntil) return { points: 0, events: [] };
    this.skillShotArmed = false;
    return { points: SCORE.skillShot, events: ['skill-shot'] };
  }

  onOutlaneSave(nowMs) {
    return { points: SCORE.outlaneSave, events: ['outlane-save'] };
  }

  _checkWizard() {
    if (QUESTS.every((q) => this.quests[q.id].done) && !this.wizard.active) {
      this.wizard.active = true;
      this.wizard.until = this.timeMs + 30000;
      return ['wizard-start'];
    }
    return [];
  }

  questStatus() {
    return QUESTS.map((q) => ({
      id: q.id, hero: q.hero, title: q.title, goal: q.goal,
      progress: this.quests[q.id].progress, need: q.need,
      done: this.quests[q.id].done,
    }));
  }
}
