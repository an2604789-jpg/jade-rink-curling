// SPDX-License-Identifier: MIT
// 4-Chapter Story Bonspiel (Jade Rink: Last Freeze), 4 Rival Skip personalities,
// zero-interrupt on-ice skip calls, and Brazier decisions that physically shape the next match.

import { TEAM } from './constants.js';

export const RIVAL_SKIPS = {
  shen: {
    id: 'shen',
    name: 'Old Master Shen',
    title: 'Keeper of the Courtyard',
    portrait: './assets/portrait_shen.png',
    style: 'Guard & Patience',
    aiStyle: {
      difficulty: 0.64,
      guardBias: 1.38,
      takeoutBias: 0.72,
      freezeBias: 1.05,
      sweepPrecision: 0.70,
      aimJitter: 0.055,
      speedJitter: 0.055,
    },
    calls: {
      opening: 'Read the morning frost before you throw.',
      guard: 'A center guard — show me your curl around it.',
      draw: 'Soft hands — let celadon frost carry it home.',
      takeout: 'Even a quiet stone clears when duty calls.',
      sweep: 'Clean it lightly! Don’t wake the snow.',
      playerGood: 'Clean release! The glaze remembers your touch.',
      endWin: 'Patience won that end. Tea awaits by the brazier.',
      endLose: 'Well drawn! My guards could not hold you.',
    },
  },
  lin: {
    id: 'lin',
    name: 'Lin Yao',
    title: 'Drift-Ice Navigator',
    portrait: './assets/portrait_lin.png',
    style: 'Come-Around & Seam Theft',
    aiStyle: {
      difficulty: 0.78,
      guardBias: 1.05,
      takeoutBias: 0.92,
      freezeBias: 1.45,
      sweepPrecision: 0.84,
      aimJitter: 0.036,
      speedJitter: 0.040,
    },
    calls: {
      opening: 'Fresh snow tonight — carve the fastest jade seam!',
      guard: 'Corner guard set. Watch me ride your swept lane!',
      draw: 'Freeze tight on the lid! No room for a take-out.',
      takeout: 'Clear the port and open my fast lane!',
      sweep: 'HURRY HARD! Strip frost down to mirror jade!',
      playerGood: 'Sharp sweep! You stole my line right out of the snow.',
      endWin: 'You left a polished runway down center ice.',
      endLose: 'Bold curl through the snow! True courtyard skill.',
    },
  },
  thorne: {
    id: 'thorne',
    name: 'Victor Thorne',
    title: 'Syndicate Pro Skip',
    portrait: './assets/portrait_thorne.png',
    style: 'Heavy Peel & Fracture Ice',
    aiStyle: {
      difficulty: 0.88,
      guardBias: 0.65,
      takeoutBias: 1.55,
      freezeBias: 0.85,
      sweepPrecision: 0.90,
      aimJitter: 0.024,
      speedJitter: 0.032,
    },
    calls: {
      opening: 'Watch what pro Peel weight does to your glaze.',
      guard: 'No guards — I’ll take the open shot instead.',
      draw: 'Sit on the four-foot and dare you to hit it.',
      takeout: 'PEEL WEIGHT! Shatter the house and crack the glaze!',
      sweep: 'HARD! Keep it laser straight into the nose!',
      playerGood: 'Lucky hook off the crack. Hold against my next cannon.',
      endWin: 'Power beats poetry. Your ice cracks under weight.',
      endLose: 'Clever — you hooked off my own fracture crack.',
    },
  },
  su: {
    id: 'su',
    name: 'Lady Su',
    title: 'Grandmaster of the Jade Rink',
    portrait: './assets/portrait_su.png',
    style: 'Master Strategy & Last-Rock Drama',
    aiStyle: {
      difficulty: 0.96,
      guardBias: 1.18,
      takeoutBias: 1.24,
      freezeBias: 1.32,
      sweepPrecision: 0.96,
      aimJitter: 0.015,
      speedJitter: 0.022,
    },
    calls: {
      opening: 'Lanterns lit for the Last Freeze. Play for hammer.',
      guard: 'A center shield — test your draw and courage.',
      draw: 'Breathe out. Let late break carry granite home.',
      takeout: 'Double lane open — hit and roll behind cover!',
      sweep: 'HURRY HARD! Hold the line past the kintsugi seam!',
      playerGood: 'Exquisite weight! Your grandfather would be proud.',
      endWin: 'Control the hammer, control the winter.',
      endLose: 'Magnificent stone! Even the brass caliper bows.',
    },
  },
};

export const CAMPAIGN_CHAPTERS = [
  {
    index: 0,
    code: 'CH.1',
    title: 'First Frost',
    subtitle: 'Courtyard Dawn · Thick Pebbled Frost',
    rivalId: 'shen',
    ends: 4,
    iceProfile: {
      name: 'First Frost',
      frostLevel: 0.82,
      crownBias: 0.04,
      crackSensitivity: 0.85,
      preCracks: 0,
      snowfall: 0.15,
      lanternGlow: 0.72,
    },
    storyIntro: 'Before the courtyard melts for good, Old Master Shen tests whether your grandfather’s heirloom granite stones still answer a steady hand.',
    brazierPrompt: 'Beside the glowing charcoal brazier, Shen pours hot oolong and offers his whetstone before the night snow arrives.',
    brazierChoices: [
      {
        id: 'polish_band',
        title: 'Polish the Running Band',
        desc: '-7% friction · faster ice & heavier take-outs next chapter',
        effect: { frictionMul: 0.93, curlMul: 0.96, label: 'Polished Band (-7% drag)' },
      },
      {
        id: 'coarse_edge',
        title: 'Keep Coarse Pebble Edge',
        desc: '+14% curl · sharper late break around stubborn guards',
        effect: { frictionMul: 1.01, curlMul: 1.14, label: 'Coarse Edge (+14% curl)' },
      },
    ],
  },
  {
    index: 1,
    code: 'CH.2',
    title: 'Drifting Snow',
    subtitle: 'Midnight Flurries · Sweep Fast Jade Seams',
    rivalId: 'lin',
    ends: 4,
    iceProfile: {
      name: 'Drifting Snow',
      frostLevel: 0.94,
      crownBias: -0.06,
      crackSensitivity: 1.0,
      preCracks: 0,
      snowfall: 0.65,
      lanternGlow: 0.88,
    },
    storyIntro: 'Wind-borne flakes dust the celadon pond. Lin Yao dares you to carve mirror-fast jade lanes through the frost—and fight over every track left behind.',
    brazierPrompt: 'Warm tea steams between two brooms. Ahead lies Victor Thorne’s brutal peel game—how do you prepare the courtyard sheet?',
    brazierChoices: [
      {
        id: 'temper_ice',
        title: 'Flood & Temper the Glaze',
        desc: 'Cleaner ice & milder cracks (-25% crack grip) next chapter',
        effect: { crackSensMul: 0.75, preCracksDelta: -1, label: 'Tempered Glaze' },
      },
      {
        id: 'keep_seams',
        title: 'Leave Wild Winter Seams',
        desc: '+10% sweep boost · exploit bold lanes & sharp fractures',
        effect: { sweepBoost: 1.12, curlMul: 1.08, label: 'Wild Seam Boost' },
      },
    ],
  },
  {
    index: 2,
    code: 'CH.3',
    title: 'Cracked Glaze',
    subtitle: 'Warming Front · Kintsugi Stress Fractures',
    rivalId: 'thorne',
    ends: 4,
    iceProfile: {
      name: 'Cracked Glaze',
      frostLevel: 0.76,
      crownBias: 0.08,
      crackSensitivity: 1.38,
      preCracks: 1,
      snowfall: 0.25,
      lanternGlow: 0.95,
    },
    storyIntro: 'Developer Victor Thorne arrives with factory-lathed stones and ruthless Peel weight. Every heavy collision splits the warming sheet into glowing kintsugi fractures.',
    brazierPrompt: 'Thorne leaves his cup half-full, grudgingly nodding at your granite. Tonight is the Grand Final against Lady Su—what is your spirit?',
    brazierChoices: [
      {
        id: 'seal_cracks',
        title: 'Seal Faults for Pure Ice',
        desc: 'Start the Final with smooth celadon ice (0 pre-cracks)',
        effect: { sealCracks: true, frictionMul: 0.96, label: 'Sealed Pure Ice' },
      },
      {
        id: 'honor_scars',
        title: 'Honor the Kintsugi Scars',
        desc: 'Keep the courtyard’s battle scars & +12% late-break precision',
        effect: { keepScars: true, curlMul: 1.12, honorSpirit: true, label: 'Kintsugi Spirit (+12% curl)' },
      },
    ],
  },
  {
    index: 3,
    code: 'CH.4',
    title: 'The Last Freeze',
    subtitle: 'Lantern Finale · Full Living Courtyard Ice',
    rivalId: 'su',
    ends: 6,
    iceProfile: {
      name: 'The Last Freeze',
      frostLevel: 0.84,
      crownBias: 0.05,
      crackSensitivity: 1.25,
      preCracks: 1,
      snowfall: 0.42,
      lanternGlow: 1.12,
    },
    storyIntro: 'Paper lanterns ring the eaves under falling plum snow. Lady Su steps to the hack with your grandfather’s blessing: win the silver cup to keep the Jade Rink alive.',
    brazierPrompt: 'The last stone rests. Win or lose, the courtyard remembers every track swept across its celadon heart.',
    brazierChoices: [],
  },
];

export function pickPlayerSweepCall(carve, intensity) {
  if (intensity > 0.75) {
    if (carve < -0.25) return 'CARVE LEFT — bend it inside the guard!';
    if (carve > 0.25) return 'CARVE RIGHT — hold the outside jade lane!';
    return 'HURRY HARD!! Open the polished jade seam!';
  }
  return 'CLEAN — keep the frost clear ahead of the rock!';
}

export function getTeamDisplayName(team, state) {
  if (team === TEAM.CINNABAR) return state.playerName || 'JADE COURT';
  return state.rival ? state.rival.name.toUpperCase() : 'AMBER GOLD';
}
