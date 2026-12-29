// SPDX-License-Identifier: MIT
// 6 legal curling scenarios anchored by End 6's 3-stone "Ride Their Track" showdown,
// each with independent objective evaluation.

import { TEAM, TEE_X, distToButton } from './constants.js';
import { evaluateHouseStandings, isInHouse } from './rules.js';

export const END6_TRACK_CONSTANTS = {
  seed: 42,
  red14Spec: { team: TEAM.CINNABAR, aimX: 9.47, aimY: -0.62, speed: 5.56, turn: 1, intent: 'takeout' },
  gold15Spec: {
    team: TEAM.GOLD,
    aimX: 9.65,
    aimY: 0.72,
    speed: 3.14,
    turn: -1,
    sweepIntensity: 0.95,
    sweepStartX: 1.4,
    sweepEndX: TEE_X - 0.25,
    intent: 'draw',
    callText: 'Full sweep! Ride the outside port and lock the button!',
  },
  red16Aim: { x: 9.65, y: 0.72, speed: 3.10, turn: -1, releaseX: 4.40 },
  red16OptTicks: 153,
  red16CoverTick: 148,
  red14ImpactTick: 244,
};

export const TACTICAL_SCENARIOS = [
  {
    id: 'last_freeze_track',
    title: 'End 6 · Ride Their Track',
    tag: 'LAST 3 STONES',
    rivalId: 'su',
    seed: 42,
    shotsToPlay: 3,
    desc: 'Tied 3–3, Hammer, 3 rocks left. Peel 14, Gold tracks 15, lift broom on 16 to steal by 1.7 cm.',
    startingHammer: TEAM.CINNABAR,
    hammer: TEAM.CINNABAR,
    end: 6,
    totalEnds: 6,
    scores: { cinnabar: [1, 0, 2, 0, 0], gold: [0, 2, 0, 0, 1] },
    stonesThrown: 13,
    iceProfile: { name: 'The Last Freeze', frostLevel: 0.86, crownBias: 0.02, crackSensitivity: 1.25, preCracks: 0, snowfall: 0.36, lanternGlow: 1.12 },
    stones: [
      { team: TEAM.GOLD, x: TEE_X - 0.18, y: -0.22 },
      { team: TEAM.GOLD, x: TEE_X + 0.16, y: -0.58 },
      { team: TEAM.GOLD, x: 7.15, y: 0.56 },
      { team: TEAM.GOLD, x: TEE_X + 0.95, y: 1.15 },
      { team: TEAM.CINNABAR, x: TEE_X + 0.88, y: -1.12 },
      { team: TEAM.CINNABAR, x: TEE_X - 1.05, y: -1.08 },
      { team: TEAM.CINNABAR, x: 7.45, y: -1.16 },
    ],
    suggestedAim: { aimX: 9.47, aimY: -0.62, speed: 5.56, turn: 1, releaseX: 4.40 },
    scriptedAiShot: { atThrown: 14, spec: END6_TRACK_CONSTANTS.gold15Spec },
    stone16Aim: { ...END6_TRACK_CONSTANTS.red16Aim },
    introCall: 'Stone 14: Peel CW to clear BOTH Gold targets and open the final draw!',
  },
  {
    id: 'double_takeout',
    title: 'The Double Peel',
    tag: 'DOUBLE TAKE-OUT',
    rivalId: 'thorne',
    seed: 113,
    shotsToPlay: 1,
    desc: 'Gold sits two in the house. Peel the front shoulder to clear both and crack the glaze.',
    startingHammer: TEAM.CINNABAR,
    hammer: TEAM.GOLD,
    end: 4,
    totalEnds: 4,
    scores: { cinnabar: [1, 0, 1], gold: [0, 2, 0] },
    stonesThrown: 12,
    iceProfile: { name: 'Cracked Glaze', frostLevel: 0.72, crownBias: 0.02, crackSensitivity: 1.45, preCracks: 0, snowfall: 0.22, lanternGlow: 0.95 },
    stones: [
      { team: TEAM.GOLD, x: 9.47, y: -0.22 },
      { team: TEAM.GOLD, x: 9.81, y: -0.58 },
      { team: TEAM.CINNABAR, x: TEE_X + 0.88, y: -1.18 },
      { team: TEAM.GOLD, x: 7.55, y: 1.06 },
    ],
    suggestedAim: { aimX: 9.47, aimY: -0.63, speed: 5.56, turn: 1, releaseX: 4.0 },
    introCall: 'Peel CW onto the high edge — send both Gold rocks out of play!',
  },
  {
    id: 'come_around_freeze',
    title: 'Come-Around Freeze',
    tag: 'LATE CURL',
    rivalId: 'lin',
    seed: 42,
    shotsToPlay: 1,
    desc: 'Curl behind your center guard to out-draw Gold inside the 4-foot ring.',
    startingHammer: TEAM.CINNABAR,
    hammer: TEAM.CINNABAR,
    end: 3,
    totalEnds: 4,
    scores: { cinnabar: [2, 0], gold: [0, 1] },
    stonesThrown: 9,
    iceProfile: { name: 'Drifting Snow', frostLevel: 0.94, crownBias: -0.05, crackSensitivity: 1.0, preCracks: 0, snowfall: 0.65, lanternGlow: 0.88 },
    stones: [
      { team: TEAM.CINNABAR, x: 7.30, y: 0.02 },
      { team: TEAM.GOLD, x: TEE_X + 0.14, y: 0.04 },
      { team: TEAM.GOLD, x: TEE_X - 0.45, y: -0.88 },
      { team: TEAM.CINNABAR, x: TEE_X + 0.75, y: 0.78 },
    ],
    suggestedAim: { aimX: TEE_X - 0.35, aimY: -0.96, speed: 3.68, turn: 1, releaseX: 5.8 },
    introCall: 'Ride the heavy frost late break — tuck behind the guard to freeze shot rock.',
  },
  {
    id: 'fgz_discipline',
    title: '5-Rock FGZ Trap',
    tag: 'RULES MASTERY',
    rivalId: 'shen',
    seed: 42,
    shotsToPlay: 1,
    desc: '3 rocks thrown — 5-Rock FGZ is LIVE. Draw around Gold’s guard without clearing it.',
    startingHammer: TEAM.CINNABAR,
    hammer: TEAM.CINNABAR,
    end: 2,
    totalEnds: 4,
    scores: { cinnabar: [0], gold: [1] },
    stonesThrown: 3,
    iceProfile: { name: 'First Frost', frostLevel: 0.82, crownBias: 0.04, crackSensitivity: 0.85, preCracks: 0, snowfall: 0.15, lanternGlow: 0.78 },
    stones: [
      { team: TEAM.GOLD, x: 7.15, y: -0.08 },
      { team: TEAM.CINNABAR, x: 7.45, y: 0.86 },
      { team: TEAM.GOLD, x: TEE_X + 0.28, y: -0.24 },
    ],
    suggestedAim: { aimX: TEE_X, aimY: 0.88, speed: 3.56, turn: -1, releaseX: 6.2 },
    introCall: 'FGZ active! Leave Gold’s front guard intact and draw cleanly into the house.',
  },
  {
    id: 'jade_seam_steal',
    title: 'Ride the Jade Seam',
    tag: 'ICE MEMORY',
    rivalId: 'lin',
    seed: 42,
    shotsToPlay: 1,
    desc: 'A swept lane cuts through heavy frost. Drop onto the seam to steal the button.',
    startingHammer: TEAM.CINNABAR,
    hammer: TEAM.GOLD,
    end: 4,
    totalEnds: 4,
    scores: { cinnabar: [1, 0, 1], gold: [0, 2, 0] },
    stonesThrown: 14,
    iceProfile: { name: 'Drifting Snow', frostLevel: 0.96, crownBias: 0.0, crackSensitivity: 1.0, preCracks: 0, snowfall: 0.72, lanternGlow: 0.92 },
    preSweptLane: { y0: -0.35, y1: -0.08 },
    stones: [
      { team: TEAM.GOLD, x: 7.60, y: 0.42 },
      { team: TEAM.GOLD, x: TEE_X + 0.34, y: 0.34 },
      { team: TEAM.CINNABAR, x: TEE_X - 0.56, y: -0.82 },
      { team: TEAM.GOLD, x: TEE_X - 0.18, y: 0.78 },
    ],
    suggestedAim: { aimX: TEE_X, aimY: -0.62, speed: 3.44, turn: 1, releaseX: 6.2 },
    introCall: 'Follow the fast swept lane through the snow to glide onto the four-foot!',
  },
  {
    id: 'hit_and_roll',
    title: 'Hit & Roll to Cover',
    tag: 'PRECISION ROLL',
    rivalId: 'su',
    seed: 42,
    shotsToPlay: 1,
    desc: 'Strike Gold’s biting rock with Board weight to clear it and hold shot.',
    startingHammer: TEAM.CINNABAR,
    hammer: TEAM.GOLD,
    end: 5,
    totalEnds: 6,
    scores: { cinnabar: [0, 2, 0, 1], gold: [1, 0, 2, 0] },
    stonesThrown: 10,
    iceProfile: { name: 'The Last Freeze', frostLevel: 0.80, crownBias: 0.03, crackSensitivity: 1.15, preCracks: 1, snowfall: 0.3, lanternGlow: 1.05 },
    stones: [
      { team: TEAM.CINNABAR, x: 7.55, y: -0.45 },
      { team: TEAM.GOLD, x: TEE_X - 0.10, y: 0.26 },
      { team: TEAM.CINNABAR, x: TEE_X + 0.55, y: -0.58 },
      { team: TEAM.GOLD, x: TEE_X + 0.72, y: 0.84 },
    ],
    suggestedAim: { aimX: TEE_X - 0.10, aimY: 0.44, speed: 4.92, turn: -1, releaseX: 4.8 },
    introCall: 'Hit the shoulder firmly to knock Gold off and take shot rock!',
  },
];

export function evaluateScenarioObjective(scenarioId, state, preSnap, ruleRes) {
  const standings = evaluateHouseStandings(state.stones);
  const preGoldIds = (preSnap?.stones || []).filter((s) => s.inPlay && s.team === TEAM.GOLD).map((s) => s.id);
  const removedGold = preGoldIds.filter((id) => {
    const cur = state.stones.find((s) => s.id === id);
    return !cur || !cur.inPlay;
  }).length;
  const active = state.stones.find((s) => s.id === state.activeStoneId);

  if (scenarioId === 'last_freeze_track') {
    const rTot = state.totalScore(TEAM.CINNABAR) + (standings.shotTeam === TEAM.CINNABAR ? standings.points : 0);
    const gTot = state.totalScore(TEAM.GOLD) + (standings.shotTeam === TEAM.GOLD ? standings.points : 0);
    const passed = rTot > gTot && standings.shotTeam === TEAM.CINNABAR;
    return {
      passed,
      title: passed ? 'TRACK CONQUERED · 4–3 WIN' : 'TRACK MISSED · GOLD HOLDS',
      detail: passed
        ? `Red rides Gold’s lane to win by ${standings.gapCm.toFixed(1)} cm.`
        : 'Release the broom right inside the sweet spot (4.35–5.45 m) to beat Gold.',
    };
  }
  if (scenarioId === 'double_takeout') {
    const passed = removedGold >= 2;
    return {
      passed,
      title: passed ? 'TRUE DOUBLE TAKE-OUT' : `CLEARED ${removedGold} OF 2 TARGETS`,
      detail: passed
        ? `Both Gold rocks removed${state.ice.cracks.length > (preSnap?.crackCount ?? 0) ? ' & glaze fractured' : ''}.`
        : 'Aim slightly higher on the front Gold shoulder with Peel weight.',
    };
  }
  if (scenarioId === 'fgz_discipline') {
    const passed = !ruleRes?.fgzViolation && active && isInHouse(active);
    return {
      passed,
      title: passed ? 'CLEAN FGZ BYPASS' : (ruleRes?.fgzViolation ? 'FGZ VIOLATION' : 'SHORT OF HOUSE'),
      detail: passed
        ? `Guard preserved; shooter rests ${(distToButton(active) * 100).toFixed(1)} cm from button.`
        : 'Curl around Gold’s guard without knocking it out of play.',
    };
  }
  if (scenarioId === 'come_around_freeze') {
    const passed = active && isInHouse(active) && standings.shotTeam === TEAM.CINNABAR && distToButton(active) <= 0.45;
    return {
      passed,
      title: passed ? 'FROZEN SHOT ROCK' : 'NOT SHOT ROCK',
      detail: passed
        ? `Settled ${(distToButton(active) * 100).toFixed(1)} cm from button behind cover.`
        : 'Draw slightly softer/tighter so you finish inside Gold’s rock.',
    };
  }
  if (scenarioId === 'jade_seam_steal') {
    const passed = active && isInHouse(active) && standings.shotTeam === TEAM.CINNABAR;
    return {
      passed,
      title: passed ? 'SEAM STOLEN' : 'CAME UP SHORT / WIDE',
      detail: passed
        ? `Glided down the fast lane to ${(distToButton(active) * 100).toFixed(1)} cm.`
        : 'Keep the stone on the swept glacier-jade seam and sweep early.',
    };
  }
  if (scenarioId === 'hit_and_roll') {
    const passed = removedGold >= 1 && standings.shotTeam === TEAM.CINNABAR;
    return {
      passed,
      title: passed ? 'HIT & STAY FOR SHOT' : 'MISSED TARGET OR ROLL',
      detail: passed
        ? `Cleared ${removedGold} Gold rock and hold shot at ${standings.scoringStones[0].distCm.toFixed(1)} cm.`
        : 'Hit Gold’s biting rock with Board weight so Red stays closer.',
    };
  }
  return { passed: standings.shotTeam === TEAM.CINNABAR, title: 'SHOT COMPLETE', detail: '' };
}
