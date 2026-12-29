// SPDX-License-Identifier: MIT
// Core match state machine: campaign progression, Brazier modifiers, 120 Hz stepping,
// juice timers (hit-stop, screen shake, snow/spark bursts), and deterministic replay.

import {
  TEE_X,
  RELEASE_X,
  PHYSICS_DT,
  STONES_PER_TEAM,
  FGZ_ROCK_LIMIT,
  TEAM,
  WEIGHT_PRESETS,
  clamp,
} from './constants.js';
import { LivingIceField } from './livingIce.js';
import { createStone, stepPhysicsFrame, buildDeliveryVelocity, predictShotTrajectory } from './physics.js';
import { captureFgzSnapshot, enforcePostShotRules, evaluateHouseStandings, resolveNextHammer } from './rules.js';
import { CAMPAIGN_CHAPTERS, RIVAL_SKIPS, pickPlayerSweepCall } from './campaign.js';
import { chooseSkipShot } from './skipAI.js';
import { TACTICAL_SCENARIOS } from './scenarios.js';

export class MatchState {
  constructor(audio) {
    this.audio = audio;
    this.mode = 'campaign'; // 'campaign' | 'quick' | 'pvp' | 'scenario'
    this.chapterIndex = 0;
    this.scenarioId = null;
    this.playerName = 'JADE COURT';
    this.rival = RIVAL_SKIPS.shen;
    this.totalEnds = 4;
    this.currentEnd = 1;
    this.hammer = TEAM.CINNABAR;
    this.currentTurn = TEAM.GOLD;
    this.stonesThrownInEnd = 0;
    this.nextStoneId = 1;
    this.scores = { cinnabar: [], gold: [] };
    this.stones = [];
    this.activeStoneId = null;
    this.phase = 'aim'; // 'aim' | 'ai_think' | 'sliding' | 'end_measure' | 'match_over'
    this.seed = 42;
    this.clock = 0;
    this.aiTimer = 0;
    this.aiPlan = null;

    // Campaign persistent Brazier modifiers
    this.brazierMods = {
      frictionMul: 1.0,
      curlMul: 1.0,
      crackSensMul: 1.0,
      sweepBoost: 1.0,
      sealCracks: false,
      keepScars: false,
      honorSpirit: false,
      chosenBadges: [],
    };

    // Player aiming & sweeping controls
    this.aim = {
      x: TEE_X,
      y: -0.44,
      speed: WEIGHT_PRESETS[1].speed, // DRAW default
      turn: 1, // +1 CW In-Turn, -1 CCW Out-Turn
    };
    this.sweep = {
      active: false,
      intensity: 0,
      carve: 0, // -1 left carve, 0 straight carry, +1 right carve
      phase: 0,
      lastCallAt: -10,
    };

    // Visual overlays & juice
    this.showMagnifier = false;
    this.showIceReader = false;
    this.hitStopTimer = 0;
    this.shakeAmp = 0;
    this.particles = [];
    this.impactRings = [];
    this.snowflakes = [];
    this.lastEndSummary = null;
    this.fgzSnap = null;
    this.skipCall = { speaker: '', team: TEAM.CINNABAR, text: '', ttl: 0 };
    this.ruleToast = { text: '', ttl: 0 };

    // Cached prediction paths (recomputed when aim or board changes)
    this.predNatural = null;
    this.predSwept = null;
    this.predDirty = true;

    this.ice = new LivingIceField(this.seed, CAMPAIGN_CHAPTERS[0].iceProfile);
    this._initSnowflakes();
    this.startCampaignChapter(0, true);
  }

  _initSnowflakes() {
    this.snowflakes = [];
    for (let i = 0; i < 56; i++) {
      const s = (i * 1973 + 9277) % 10000;
      this.snowflakes.push({
        x: (s % 1280),
        y: ((s * 37) % 800),
        r: 1.1 + (i % 4) * 0.55,
        vy: 14 + (i % 7) * 5,
        vx: -10 - (i % 5) * 4,
        phase: i * 0.7,
      });
    }
  }

  modifiersForTeam(team) {
    if (team === TEAM.CINNABAR) {
      return {
        frictionMul: this.brazierMods.frictionMul,
        curlMul: this.brazierMods.curlMul,
      };
    }
    return { frictionMul: 1.0, curlMul: 1.0 };
  }

  totalScore(team) {
    return this.scores[team].reduce((a, b) => a + b, 0);
  }

  stonesRemaining(team) {
    // Non-hammer throws stones 0,2,4..14; hammer throws 1,3,5..15
    const nonHammer = this.hammer === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
    const thrown = team === nonHammer
      ? Math.ceil(this.stonesThrownInEnd / 2)
      : Math.floor(this.stonesThrownInEnd / 2);
    return Math.max(0, STONES_PER_TEAM - thrown);
  }

  setSkipCall(speaker, team, text, ttl = 4.6) {
    this.skipCall = { speaker, team, text, ttl };
  }

  setRuleToast(text, ttl = 4.2) {
    this.ruleToast = { text, ttl };
  }

  startCampaignChapter(index, resetMods = false) {
    const idx = clamp(index, 0, CAMPAIGN_CHAPTERS.length - 1);
    const ch = CAMPAIGN_CHAPTERS[idx];
    this.mode = 'campaign';
    this.chapterIndex = idx;
    this.scenarioId = null;
    this.rival = RIVAL_SKIPS[ch.rivalId];
    this.totalEnds = ch.ends;
    if (resetMods) {
      this.brazierMods = {
        frictionMul: 1.0,
        curlMul: 1.0,
        crackSensMul: 1.0,
        sweepBoost: 1.0,
        sealCracks: false,
        keepScars: false,
        honorSpirit: false,
        chosenBadges: [],
      };
    }
    const iceProf = { ...ch.iceProfile };
    iceProf.crackSensitivity = (iceProf.crackSensitivity ?? 1.0) * this.brazierMods.crackSensMul;
    if (this.brazierMods.sealCracks) iceProf.preCracks = 0;
    if (this.brazierMods.keepScars) iceProf.preCracks = Math.max(iceProf.preCracks, 2);

    this.scores = { cinnabar: [], gold: [] };
    this.currentEnd = 1;
    // Player gets hammer on End 1 for engaging opening drama
    this.hammer = TEAM.CINNABAR;
    this.ice.reset(this.seed + idx * 17, iceProf);
    this._startFreshEnd();
    this.setSkipCall(this.rival.name, TEAM.GOLD, this.rival.calls.opening, 5.5);
  }

  startQuickMatch(rivalId = 'lin', ends = 4, isPvp = false) {
    this.mode = isPvp ? 'pvp' : 'quick';
    this.scenarioId = null;
    this.rival = isPvp
      ? { ...RIVAL_SKIPS.su, name: 'AMBER COURT (2P)', title: 'Local Rival Skip' }
      : (RIVAL_SKIPS[rivalId] || RIVAL_SKIPS.lin);
    this.totalEnds = ends;
    this.scores = { cinnabar: [], gold: [] };
    this.currentEnd = 1;
    this.hammer = TEAM.CINNABAR;
    this.ice.reset(this.seed + ends * 13, {
      name: isPvp ? 'Courtyard Match' : `${this.rival.name} Sheet`,
      frostLevel: 0.82,
      crownBias: 0.03,
      crackSensitivity: 1.15,
      preCracks: 0,
      snowfall: 0.30,
      lanternGlow: 0.96,
    });
    this._startFreshEnd();
    this.setSkipCall(
      isPvp ? 'COURTYARD' : this.rival.name,
      TEAM.GOLD,
      isPvp ? 'Two skips, one celadon sheet. Non-hammer throws first!' : this.rival.calls.opening,
      5.0,
    );
  }

  startScenario(scenarioId) {
    const sc = TACTICAL_SCENARIOS.find((s) => s.id === scenarioId) || TACTICAL_SCENARIOS[0];
    this.mode = 'scenario';
    this.scenarioId = sc.id;
    this.rival = RIVAL_SKIPS[sc.rivalId] || RIVAL_SKIPS.su;
    this.totalEnds = sc.totalEnds;
    this.currentEnd = sc.end;
    this.hammer = sc.hammer;
    this.scores = {
      cinnabar: [...sc.scores.cinnabar],
      gold: [...sc.scores.gold],
    };
    this.stonesThrownInEnd = sc.stonesThrown;
    this.nextStoneId = 1;
    this.stones = sc.stones.map((st) => createStone(this.nextStoneId++, st.team, st.x, st.y, 0, 0, 0));
    for (const s of this.stones) {
      s.omega = 0;
      s.crossedHog = true;
    }
    this.ice.reset(this.seed + 71, sc.iceProfile);

    // Optional pre-swept mirror jade track for Ice Memory scenario
    if (sc.preSweptLane) {
      const steps = 65;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const wx = 2.4 + t * 6.8;
        const wy = sc.preSweptLane.y0 + (sc.preSweptLane.y1 - sc.preSweptLane.y0) * t;
        this.ice.applySweep(wx, wy, 3.2, 0.05, 0.92, 0, TEAM.GOLD);
      }
      this.ice.finishActiveTrail();
    }

    this.currentTurn = TEAM.CINNABAR;
    this.activeStoneId = null;
    this.phase = 'aim';
    this.lastEndSummary = null;
    this.aim = {
      x: sc.suggestedAim.aimX,
      y: sc.suggestedAim.aimY,
      speed: sc.suggestedAim.speed,
      turn: sc.suggestedAim.turn,
    };
    this.predDirty = true;
    this.setSkipCall('SCENARIO', TEAM.CINNABAR, sc.introCall, 6.0);
  }

  _startFreshEnd() {
    this.stones = [];
    this.stonesThrownInEnd = 0;
    this.nextStoneId = 1;
    this.activeStoneId = null;
    this.lastEndSummary = null;
    this.particles = [];
    this.impactRings = [];
    // Non-hammer always delivers first rock of an end
    this.currentTurn = this.hammer === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
    this.aim = { x: TEE_X, y: -0.44, speed: WEIGHT_PRESETS[1].speed, turn: 1 };
    this.predDirty = true;
    if (this.currentEnd > 1) {
      // Fresh pebble between ends while preserving subtle battle memory if cracks exist
      this.ice.reset(this.seed + this.currentEnd * 29, this.ice.profile);
    }
    this._prepareTurn();
  }

  _prepareTurn() {
    this.sweep.active = false;
    this.sweep.intensity = 0;
    this.sweep.carve = 0;
    this.aiPlan = null;
    this.predDirty = true;

    const isAiTurn = this.mode !== 'pvp' && this.currentTurn === TEAM.GOLD;
    if (isAiTurn) {
      this.phase = 'ai_think';
      this.aiTimer = 0.65;
    } else {
      this.phase = 'aim';
    }
  }

  setAimTarget(wx, wy) {
    if (this.phase !== 'aim') return;
    this.aim.x = clamp(wx, 5.2, 11.2);
    this.aim.y = clamp(wy, -2.05, 2.05);
    this.predDirty = true;
  }

  nudgeAim(dy) {
    if (this.phase !== 'aim') return;
    this.aim.y = clamp(this.aim.y + dy, -2.05, 2.05);
    this.predDirty = true;
  }

  setWeightSpeed(speed) {
    if (this.phase !== 'aim') return;
    this.aim.speed = clamp(speed, 2.80, 6.10);
    this.predDirty = true;
  }

  setWeightPreset(id) {
    const preset = WEIGHT_PRESETS.find((w) => w.id === id);
    if (preset) this.setWeightSpeed(preset.speed);
  }

  setTurn(turnDir) {
    if (this.phase !== 'aim') return;
    this.aim.turn = turnDir >= 0 ? 1 : -1;
    this.predDirty = true;
  }

  toggleTurn() {
    this.setTurn(-this.aim.turn);
  }

  deliverCurrentShot(overrideSpec = null) {
    if (this.phase !== 'aim' && this.phase !== 'ai_think') return false;
    const spec = overrideSpec || {
      aimX: this.aim.x,
      aimY: this.aim.y,
      speed: this.aim.speed,
      turn: this.aim.turn,
      sweepIntensity: 0,
    };

    this.fgzSnap = captureFgzSnapshot(this.stones, this.currentTurn, this.stonesThrownInEnd);
    const vel = buildDeliveryVelocity(spec.aimX, spec.aimY, spec.speed);
    const stone = createStone(this.nextStoneId++, this.currentTurn, RELEASE_X, 0, vel.vx, vel.vy, spec.turn);
    this.stones.push(stone);
    this.activeStoneId = stone.id;
    this.stonesThrownInEnd += 1;
    this.phase = 'sliding';
    this.audio?.playRelease();

    if (this.mode !== 'pvp' && this.currentTurn === TEAM.GOLD) {
      this.aiPlan = spec;
      const callKey = spec.intent === 'guard' ? 'guard' : spec.intent === 'takeout' ? 'takeout' : 'draw';
      this.setSkipCall(this.rival.name, TEAM.GOLD, this.rival.calls[callKey] || this.rival.calls.draw, 3.6);
    } else if (spec.speed >= 5.2) {
      this.setSkipCall(this.playerName, TEAM.CINNABAR, 'PEEL WEIGHT! Clear the house!', 2.6);
    } else if (spec.speed <= 3.25) {
      this.setSkipCall(this.playerName, TEAM.CINNABAR, 'Guard weight — set the shield cleanly.', 2.6);
    }
    return true;
  }

  setPlayerSweep(active, carve = 0) {
    if (this.phase !== 'sliding') return;
    if (this.mode !== 'pvp' && this.currentTurn === TEAM.GOLD) return;
    this.sweep.active = Boolean(active);
    this.sweep.carve = clamp(carve, -1, 1);
    if (active && this.clock - this.sweep.lastCallAt > 2.2) {
      this.sweep.lastCallAt = this.clock;
      this.setSkipCall('SWEEPERS', this.currentTurn, pickPlayerSweepCall(carve, 0.9), 2.2);
    }
  }

  applyBrazierChoice(choiceId) {
    const ch = CAMPAIGN_CHAPTERS[this.chapterIndex];
    const choice = ch?.brazierChoices?.find((c) => c.id === choiceId);
    if (!choice) return;
    const ef = choice.effect || {};
    if (ef.frictionMul) this.brazierMods.frictionMul *= ef.frictionMul;
    if (ef.curlMul) this.brazierMods.curlMul *= ef.curlMul;
    if (ef.crackSensMul) this.brazierMods.crackSensMul *= ef.crackSensMul;
    if (ef.sweepBoost) this.brazierMods.sweepBoost *= ef.sweepBoost;
    if (ef.sealCracks) this.brazierMods.sealCracks = true;
    if (ef.keepScars) this.brazierMods.keepScars = true;
    if (ef.honorSpirit) this.brazierMods.honorSpirit = true;
    this.brazierMods.chosenBadges.push(ef.label || choice.title);
  }

  proceedAfterEnd() {
    if (this.phase === 'end_measure') {
      if (this.currentEnd >= this.totalEnds || this.mode === 'scenario') {
        this.phase = 'match_over';
      } else {
        this.currentEnd += 1;
        this._startFreshEnd();
      }
      return;
    }
    if (this.phase === 'match_over') {
      if (this.mode === 'campaign' && this.chapterIndex < CAMPAIGN_CHAPTERS.length - 1) {
        const playerWon = this.totalScore(TEAM.CINNABAR) >= this.totalScore(TEAM.GOLD);
        this.startCampaignChapter(playerWon ? this.chapterIndex + 1 : this.chapterIndex, false);
      } else if (this.mode === 'scenario') {
        const idx = TACTICAL_SCENARIOS.findIndex((s) => s.id === this.scenarioId);
        const next = TACTICAL_SCENARIOS[(idx + 1) % TACTICAL_SCENARIOS.length];
        this.startScenario(next.id);
      } else {
        this.startQuickMatch(this.rival?.id || 'lin', this.totalEnds, this.mode === 'pvp');
      }
    }
  }

  ensurePredictions() {
    if (!this.predDirty || this.phase !== 'aim') return;
    const shotSpec = {
      aimX: this.aim.x,
      aimY: this.aim.y,
      speed: this.aim.speed,
      turn: this.aim.turn,
      team: this.currentTurn,
    };
    const mods = this.modifiersForTeam(this.currentTurn);
    this.predNatural = predictShotTrajectory(this.stones, this.ice, shotSpec, mods, false);
    this.predSwept = predictShotTrajectory(this.stones, this.ice, shotSpec, mods, true);
    this.predDirty = false;
  }

  _spawnFrostBurst(wx, wy, count, isCrack = false) {
    for (let i = 0; i < count; i++) {
      const ang = ((i * 2.39996) + this.clock * 9) % (Math.PI * 2);
      const spd = isCrack ? (0.8 + (i % 5) * 0.45) : (0.35 + (i % 4) * 0.22);
      this.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: isCrack ? 0.58 : 0.36,
        maxLife: isCrack ? 0.58 : 0.36,
        size: isCrack ? (2.2 + (i % 3)) : (1.5 + (i % 2)),
        gold: isCrack && i % 3 === 0,
      });
    }
    if (this.particles.length > 180) this.particles.splice(0, this.particles.length - 180);
  }

  // Deterministic fixed-timestep simulation update (used both in real time and shot director)
  update(dtSec) {
    const dt = clamp(dtSec, 0, 0.05);
    this.clock += dt;

    if (this.skipCall.ttl > 0) this.skipCall.ttl = Math.max(0, this.skipCall.ttl - dt);
    if (this.ruleToast.ttl > 0) this.ruleToast.ttl = Math.max(0, this.ruleToast.ttl - dt);
    if (this.shakeAmp > 0) this.shakeAmp = Math.max(0, this.shakeAmp - dt * 16);

    // Update snow ambient particles
    const snowRate = this.ice.profile.snowfall ?? 0.3;
    for (const fl of this.snowflakes) {
      fl.x += (fl.vx * (0.5 + snowRate) + Math.sin(this.clock * 1.4 + fl.phase) * 9) * dt;
      fl.y += fl.vy * (0.6 + snowRate) * dt;
      if (fl.y > 810) { fl.y = -10; fl.x = (fl.x + 317) % 1280; }
      if (fl.x < -10) fl.x = 1290;
    }

    // Update frost bursts & collision shockwaves
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const r = this.impactRings[i];
      r.age += dt;
      if (r.age >= r.duration) this.impactRings.splice(i, 1);
    }

    // Brief 45 ms collision hit-stop juice
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    if (this.phase === 'ai_think') {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        const plan = chooseSkipShot(this, this.seed + this.currentEnd * 19 + this.stonesThrownInEnd * 7);
        this.deliverCurrentShot(plan);
      }
      return;
    }

    if (this.phase === 'aim') {
      this.ensurePredictions();
      this.audio?.updateMotion(0, 0.7, 0, 0);
      return;
    }

    if (this.phase !== 'sliding') {
      this.audio?.updateMotion(0, 0.7, 0, 0);
      return;
    }

    // AI dynamic sweeping during rival delivery
    const activeStone = this.stones.find((s) => s.id === this.activeStoneId);
    if (this.mode !== 'pvp' && this.currentTurn === TEAM.GOLD && this.aiPlan && activeStone?.inPlay) {
      const wantSweep = this.aiPlan.sweepIntensity > 0.25 && activeStone.x > 2.2 && activeStone.x < TEE_X - 0.35;
      this.sweep.active = wantSweep;
      this.sweep.intensity = wantSweep ? this.aiPlan.sweepIntensity : 0;
    } else {
      const targetInt = this.sweep.active ? clamp(0.95 * this.brazierMods.sweepBoost, 0, 1.15) : 0;
      this.sweep.intensity += (targetInt - this.sweep.intensity) * clamp(dt * 14, 0, 1);
    }

    if (this.sweep.active && activeStone?.inPlay && Math.hypot(activeStone.vx, activeStone.vy) > 0.15) {
      this.sweep.phase += dt * 1.15;
      if (Math.floor(this.clock * 28) !== Math.floor((this.clock - dt) * 28)) {
        const spd = Math.hypot(activeStone.vx, activeStone.vy);
        this._spawnFrostBurst(
          activeStone.x + (activeStone.vx / spd) * 0.34,
          activeStone.y + (activeStone.vy / spd) * 0.34,
          3,
          false,
        );
      }
    }

    // Run 120 Hz fixed sub-steps
    const subSteps = Math.max(1, Math.round(dt / PHYSICS_DT));
    const events = [];
    let stillMoving = false;
    const mods = this.modifiersForTeam(this.currentTurn);

    for (let k = 0; k < subSteps; k++) {
      stillMoving = stepPhysicsFrame(this.stones, this.ice, this.activeStoneId, this.sweep, mods, events);
      if (!stillMoving) break;
    }

    // Process impact juice, kintsugi cracks & audio
    for (const ev of events) {
      if (ev.type === 'collision') {
        this.audio?.playGraniteHit(ev.impactSpeed, ev.fractured);
        this._spawnFrostBurst(ev.x, ev.y, ev.fractured ? 18 : 8, ev.fractured);
        this.impactRings.push({
          x: ev.x,
          y: ev.y,
          maxR: ev.fractured ? 0.85 : 0.42,
          age: 0,
          duration: ev.fractured ? 0.52 : 0.30,
          fractured: ev.fractured,
        });
        if (ev.impactSpeed > 1.8) {
          this.shakeAmp = Math.max(this.shakeAmp, clamp(ev.impactSpeed * 1.4, 2, 7.5));
          this.hitStopTimer = ev.fractured ? 0.045 : 0.02;
        }
      }
    }

    let maxSpeed = 0;
    let frostUnder = 0.7;
    for (const s of this.stones) {
      if (!s.inPlay) continue;
      const spd = Math.hypot(s.vx, s.vy);
      if (spd > maxSpeed) {
        maxSpeed = spd;
        frostUnder = this.ice.sample(s.x, s.y).frost;
      }
    }
    this.audio?.updateMotion(maxSpeed, frostUnder, this.sweep.intensity, this.sweep.phase);

    if (!stillMoving) {
      this._onShotSettled();
    }
  }

  _onShotSettled() {
    this.ice.finishActiveTrail();
    this.ice.coolBetweenShots();
    this.sweep.active = false;
    this.sweep.intensity = 0;

    const ruleRes = enforcePostShotRules(this.stones, this.activeStoneId, this.fgzSnap);
    if (ruleRes.notices.length > 0) {
      this.setRuleToast(ruleRes.notices[0], 4.5);
    }

    // Scenario finishes immediately after final stone, or standard end finishes after 16 rocks
    if (this.stonesThrownInEnd >= STONES_PER_TEAM * 2) {
      this._finishEnd();
      return;
    }

    // Alternate turn
    this.currentTurn = this.currentTurn === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
    this._prepareTurn();
  }

  _finishEnd() {
    const standings = evaluateHouseStandings(this.stones);
    const cPts = standings.shotTeam === TEAM.CINNABAR ? standings.points : 0;
    const gPts = standings.shotTeam === TEAM.GOLD ? standings.points : 0;
    this.scores.cinnabar.push(cPts);
    this.scores.gold.push(gPts);

    const { nextHammer, outcomeType } = resolveNextHammer(this.hammer, standings.shotTeam, standings.points);
    this.hammer = nextHammer;

    this.lastEndSummary = {
      end: this.currentEnd,
      shotTeam: standings.shotTeam,
      points: standings.points,
      outcomeType,
      nextHammer,
      scoringStones: standings.scoringStones,
      secondTeamStone: standings.secondTeamStone,
      gapCm: standings.gapCm,
      needsMeasure: standings.needsMeasure,
    };

    const isMatchEnd = this.currentEnd >= this.totalEnds || this.mode === 'scenario';
    this.phase = isMatchEnd ? 'match_over' : 'end_measure';
    this.audio?.playEndBell(cPts > 0);
  }
}
