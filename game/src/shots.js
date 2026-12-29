// SPDX-License-Identifier: MIT
// Deterministic real-simulation screenshot director (?shot=cover|aim|impact|measure).
// Every shot reaches its exact framing via live 120 Hz physics, sweeping, impacts & caliper rules.

import { TEAM, TEE_X } from './constants.js';
import { createStone } from './physics.js';
import { CAMPAIGN_CHAPTERS, RIVAL_SKIPS } from './campaign.js';

function simulateTicks(state, ticks, sweepDuring = false, carve = 0) {
  for (let i = 0; i < ticks; i++) {
    if (sweepDuring && state.phase === 'sliding') {
      state.sweep.active = true;
      state.sweep.intensity = 0.96;
      state.sweep.carve = carve;
    }
    state.update(1 / 60);
  }
}

function setupCleanCh4CoverBoard(state) {
  const ch = CAMPAIGN_CHAPTERS[3]; // Chapter 4: The Last Freeze vs. Lady Su
  state.startCampaignChapter(3, true);
  state.currentEnd = 4;
  state.totalEnds = 6;
  state.hammer = TEAM.CINNABAR;
  state.scores = { cinnabar: [1, 0, 2], gold: [0, 2, 1] };
  state.ice.reset(42, { ...ch.iceProfile, preCracks: 0, snowfall: 0.36, lanternGlow: 1.12 });

  // Clean classic End 4 position: 2 staggered guards + 6 stones battling cleanly inside the house
  state.stones = [
    createStone(1, TEAM.GOLD, 6.90, 0.36, 0, 0, 0),
    createStone(2, TEAM.CINNABAR, 7.55, 0.88, 0, 0, 0),
    createStone(3, TEAM.GOLD, TEE_X - 0.14, 0.24, 0, 0, 0),
    createStone(4, TEAM.CINNABAR, TEE_X + 0.34, -0.34, 0, 0, 0),
    createStone(5, TEAM.GOLD, TEE_X + 0.62, 0.68, 0, 0, 0),
    createStone(6, TEAM.CINNABAR, TEE_X - 0.56, 0.78, 0, 0, 0),
    createStone(7, TEAM.GOLD, TEE_X + 0.96, -0.54, 0, 0, 0),
    createStone(8, TEAM.CINNABAR, TEE_X - 0.92, -0.94, 0, 0, 0),
  ];
  for (let i = 0; i < state.stones.length; i++) {
    state.stones[i].omega = 0;
    state.stones[i].angle = (i * 0.95) - 1.1;
    state.stones[i].crossedHog = true;
  }
  state.nextStoneId = 9;
  state.stonesThrownInEnd = 8;
  state.currentTurn = TEAM.CINNABAR;
  state.phase = 'aim';

  // One subtle prior crack in upper house from earlier exchange (restrained, non-cluttered)
  state.ice.addImpactCrack(TEE_X + 0.50, -0.92, 0.62, 42);
  state.ice.cracks[0].glow = 0.55;
}

export function applyShotScenario(shotName, state, hud) {
  document.body.classList.add('shot-mode');
  hud.closeMenu();

  if (shotName === 'cover') {
    // Shot 1 (Cover 768x480): Clean, dramatic mid-sheet sweep drawing past guards into a busy house
    setupCleanCh4CoverBoard(state);
    state.aim = { x: TEE_X, y: -0.78, speed: 3.68, turn: 1 };
    state.deliverCurrentShot();
    // Stop cleanly at mid-FGZ approach (x ~ 6.2 m) with an unmistakable sweeping trail & clear house ahead
    simulateTicks(state, 96, true, 0);
    state.setSkipCall('SWEEPERS', TEAM.CINNABAR, 'HURRY HARD — open the polished jade seam!', 10);
    state.showMagnifier = false;
    state.showIceReader = false;
  } else if (shotName === 'aim') {
    state.startScenario('fgz_discipline');
    state.aim = { x: TEE_X, y: 0.90, speed: 2.94, turn: -1 };
    state.predDirty = true;
    state.ensurePredictions();
    state.showIceReader = true;
    state.showMagnifier = false;
    state.setSkipCall('OLD MASTER SHEN', TEAM.GOLD, 'FGZ active — sweep cleanly past my guard to the button!', 10);
  } else if (shotName === 'impact') {
    // Shot 3: Ch.3 Victor Thorne heavy Peel Double Take-out cracking the glaze + razor-sharp 2x House Zoom
    state.startScenario('double_takeout');
    state.rival = RIVAL_SKIPS.thorne;
    state.aim = { x: TEE_X - 0.22, y: -0.34, speed: 5.72, turn: 1 };
    state.deliverCurrentShot();
    let hitFrames = -1;
    for (let i = 0; i < 240; i++) {
      state.sweep.active = i < 55;
      state.sweep.intensity = i < 55 ? 0.85 : 0;
      state.update(1 / 60);
      if (hitFrames < 0 && state.impactRings.length > 0) hitFrames = 0;
      else if (hitFrames >= 0) {
        hitFrames += 1;
        if (hitFrames >= 6) break;
      }
    }
    state.showMagnifier = true;
    state.showIceReader = false;
    state.setSkipCall('VICTOR THORNE', TEAM.GOLD, 'PEEL WEIGHT! Crack the glaze and clear both!', 10);
  } else if (shotName === 'measure') {
    // Shot 4: Real last-rock draw beating Gold by centimeters -> Brass Caliper + Warm Brazier Choice Card
    state.startCampaignChapter(2, true);
    state.currentEnd = 4;
    state.totalEnds = 4;
    state.hammer = TEAM.CINNABAR;
    state.scores = { cinnabar: [1, 0, 2], gold: [0, 2, 1] };
    state.stones = [
      createStone(1, TEAM.GOLD, 7.15, 0.48, 0, 0, 0),
      createStone(2, TEAM.GOLD, TEE_X + 0.14, 0.30, 0, 0, 0),        // Gold 33.1 cm (lower-right of button)
      createStone(3, TEAM.CINNABAR, TEE_X + 0.88, -0.78, 0, 0, 0),
      createStone(4, TEAM.GOLD, TEE_X - 0.86, 0.94, 0, 0, 0),
      createStone(5, TEAM.CINNABAR, TEE_X - 0.98, -0.88, 0, 0, 0),
    ];
    for (const s of state.stones) { s.omega = 0; s.crossedHog = true; }
    state.nextStoneId = 6;
    state.stonesThrownInEnd = 15;
    state.currentTurn = TEAM.CINNABAR;
    state.phase = 'aim';
    // Tuned real physics delivery so Red settles inside ~15 cm (upper-left of button) to win 4-3!
    state.aim = { x: TEE_X, y: -0.68, speed: 3.52, turn: 1 };
    state.deliverCurrentShot();
    for (let i = 0; i < 420 && state.phase === 'sliding'; i++) {
      state.sweep.active = i > 30 && i < 105;
      state.sweep.intensity = state.sweep.active ? 0.88 : 0;
      state.update(1 / 60);
    }
    state.skipCall.ttl = 0; // clean banner area during Brazier & Caliper showcase
    state.showMagnifier = false;
    state.showIceReader = false;
  }

  hud.sync();
}
