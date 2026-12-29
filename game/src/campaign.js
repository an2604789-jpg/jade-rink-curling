// SPDX-License-Identifier: MIT
// 4-Chapter Living Ice campaign arc, 4 rival Skip personalities, and Brazier choices.

import { TEAM } from './constants.js';

export const RIVAL_SKIPS = {
  shen: {
    id: 'shen',
    name: 'Old Master Shen',
    title: 'Keeper of the Courtyard',
    portrait: './assets/portrait_shen.png',
    style: 'Guard & Patience',
    aiStyle: { difficulty: 0.64, guardBias: 1.38, takeoutBias: 0.72, freezeBias: 1.05, sweepPrecision: 0.70, aimJitter: 0.055, speedJitter: 0.055 },
    calls: {
      opening: 'Set a guard and read the morning frost.',
      guard: 'Center guard — show me your curl around it.',
      draw: 'Soft hands — let frost carry granite home.',
      takeout: 'Clear cleanly when duty calls.',
      sweep: 'Clean lightly — save the pebble.',
      playerGood: 'Clean release! The glaze remembers.',
      endWin: 'Patience held that end.',
      endLose: 'Well drawn around my guard.',
    },
  },
  lin: {
    id: 'lin',
    name: 'Lin Yao',
    title: 'Drift-Ice Navigator',
    portrait: './assets/portrait_lin.png',
    style: 'Swept Track Theft',
    aiStyle: { difficulty: 0.78, guardBias: 1.05, takeoutBias: 0.92, freezeBias: 1.45, sweepPrecision: 0.84, aimJitter: 0.036, speedJitter: 0.040 },
    calls: {
      opening: 'Carve the fastest track — I will ride it back.',
      guard: 'Corner guard up. Watch my swept lane!',
      draw: 'Freeze tight on the lid.',
      takeout: 'Open the port and chase the seam!',
      sweep: 'HARD! Polish that lane down to mirror jade!',
      playerGood: 'Sharp sweep — you stole my line.',
      endWin: 'Thanks for the runway down center ice.',
      endLose: 'Bold curl through the snow!',
    },
  },
  thorne: {
    id: 'thorne',
    name: 'Victor Thorne',
    title: 'Syndicate Pro Skip',
    portrait: './assets/portrait_thorne.png',
    style: 'Heavy Peel & Cracks',
    aiStyle: { difficulty: 0.88, guardBias: 0.65, takeoutBias: 1.55, freezeBias: 0.85, sweepPrecision: 0.90, aimJitter: 0.024, speedJitter: 0.032 },
    calls: {
      opening: 'Watch Peel weight fracture your glaze.',
      guard: 'No guards — open shot only.',
      draw: 'Four-foot bite. Dare to peel it.',
      takeout: 'PEEL! Clear both and split the glaze!',
      sweep: 'HARD! Laser straight into the nose!',
      playerGood: 'Nice hook off the crack.',
      endWin: 'Power cracks the ice under pressure.',
      endLose: 'Clever read of the stress fracture.',
    },
  },
  su: {
    id: 'su',
    name: 'Lady Su',
    title: 'Grandmaster of the Jade Rink',
    portrait: './assets/portrait_su.png',
    style: 'Track Mastery & Hammer',
    aiStyle: { difficulty: 0.96, guardBias: 1.18, takeoutBias: 1.24, freezeBias: 1.32, sweepPrecision: 0.96, aimJitter: 0.015, speedJitter: 0.022 },
    calls: {
      opening: 'Every track you sweep teaches my last rock.',
      guard: 'Center shield set — earn the button.',
      draw: 'Ride the lane. Know when to lift the broom.',
      takeout: 'Open the port — clear and hold shot!',
      sweep: 'HURRY HARD! Hold the track past the crack!',
      playerGood: 'Exquisite timing! Pure courtyard touch.',
      endWin: 'Your own fast track betrayed you.',
      endLose: 'Brilliant — you rode my lane to win.',
    },
  },
};

export const CAMPAIGN_CHAPTERS = [
  {
    index: 0,
    code: 'CH.1',
    title: 'First Frost',
    subtitle: 'Set & Bypass Guards',
    rivalId: 'shen',
    ends: 4,
    iceProfile: { name: 'First Frost', frostLevel: 0.82, crownBias: 0.04, crackSensitivity: 0.85, preCracks: 0, snowfall: 0.15, lanternGlow: 0.72 },
    storyIntro: 'Learn guard play & the 5-Rock Free Guard Zone against Old Master Shen.',
    brazierPrompt: 'Beside the charcoal brazier, Shen offers his whetstone before night snow arrives.',
    brazierChoices: [
      { id: 'polish_band', title: 'Polish Running Band', desc: '-7% drag · faster draws & peels', effect: { frictionMul: 0.93, curlMul: 0.96, label: 'Polished Band' } },
      { id: 'coarse_edge', title: 'Keep Coarse Edge', desc: '+14% curl · tighter late break', effect: { frictionMul: 1.01, curlMul: 1.14, label: 'Coarse Edge' } },
    ],
  },
  {
    index: 1,
    code: 'CH.2',
    title: 'Drifting Snow',
    subtitle: 'Carve & Ride Swept Seams',
    rivalId: 'lin',
    ends: 4,
    iceProfile: { name: 'Drifting Snow', frostLevel: 0.94, crownBias: -0.06, crackSensitivity: 1.0, preCracks: 0, snowfall: 0.65, lanternGlow: 0.88 },
    storyIntro: 'Fresh snow rewards riding swept jade tracks — steal Lin Yao’s fast lanes.',
    brazierPrompt: 'Ahead waits Victor Thorne’s heavy peel game. How do you prep the glaze?',
    brazierChoices: [
      { id: 'temper_ice', title: 'Temper the Glaze', desc: '-25% crack grip & fewer faults', effect: { crackSensMul: 0.75, preCracksDelta: -1, label: 'Tempered Glaze' } },
      { id: 'keep_seams', title: 'Leave Wild Seams', desc: '+12% sweep boost & +8% curl', effect: { sweepBoost: 1.12, curlMul: 1.08, label: 'Wild Seam Boost' } },
    ],
  },
  {
    index: 2,
    code: 'CH.3',
    title: 'Cracked Glaze',
    subtitle: 'Read Kintsugi Stress Cracks',
    rivalId: 'thorne',
    ends: 4,
    iceProfile: { name: 'Cracked Glaze', frostLevel: 0.76, crownBias: 0.08, crackSensitivity: 1.38, preCracks: 1, snowfall: 0.25, lanternGlow: 0.95 },
    storyIntro: 'Heavy collisions fracture the ice into golden kintsugi seams that bend late shots.',
    brazierPrompt: 'Tonight is the Grand Final against Lady Su. Seal the sheet or honor its scars?',
    brazierChoices: [
      { id: 'seal_cracks', title: 'Seal Faults', desc: 'Pure ice finale (0 pre-cracks)', effect: { sealCracks: true, frictionMul: 0.96, label: 'Sealed Pure Ice' } },
      { id: 'honor_scars', title: 'Honor Kintsugi Scars', desc: 'Keep scars & +12% curl precision', effect: { keepScars: true, curlMul: 1.12, honorSpirit: true, label: 'Kintsugi Spirit' } },
    ],
  },
  {
    index: 3,
    code: 'CH.4',
    title: 'The Last Freeze',
    subtitle: 'Out-Ride Lady Su',
    rivalId: 'su',
    ends: 6,
    iceProfile: { name: 'The Last Freeze', frostLevel: 0.86, crownBias: 0.02, crackSensitivity: 1.25, preCracks: 0, snowfall: 0.36, lanternGlow: 1.12 },
    storyIntro: 'Lady Su turns your swept lanes against you. Ride her track — know when to stop.',
    brazierPrompt: 'The last stone rests. The courtyard remembers every swept line.',
    brazierChoices: [],
  },
];

export function pickPlayerSweepCall(carve, intensity) {
  if (intensity > 0.75) {
    if (carve < -0.25) return 'CARVE LEFT — bend inside the guard!';
    if (carve > 0.25) return 'CARVE RIGHT — hold the fast lane!';
    return 'HURRY HARD — ride the jade track!';
  }
  return 'CLEAN — keep frost clear ahead!';
}

export function getTeamDisplayName(team, state) {
  if (team === TEAM.CINNABAR) return state.playerName || 'JADE COURT';
  return state.rival ? state.rival.name.toUpperCase() : 'AMBER GOLD';
}
