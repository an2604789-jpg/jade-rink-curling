// SPDX-License-Identifier: MIT
// Unified End 6 3-stone screenshot director: all 4 contact-sheet images come from
// one continuous 120 Hz physics replay of "last_freeze_track" (seed=42).

import { TEAM } from './constants.js';
import { END6_TRACK_CONSTANTS } from './scenarios.js';

function advanceUntilSettled(state, maxFrames = 600) {
  for (let i = 0; i < maxFrames && state.phase === 'sliding'; i++) state.update(1 / 60);
}

export function replayEnd6To(stage, state) {
  const c = END6_TRACK_CONSTANTS;
  state.startScenario('last_freeze_track');
  state.aim = {
    x: c.red14Spec.aimX,
    y: c.red14Spec.aimY,
    speed: c.red14Spec.speed,
    turn: c.red14Spec.turn,
    releaseX: c.red16Aim.releaseX,
  };

  // Stone 14 (Red Peel CW) -> true double take-out + kintsugi fracture
  state.deliverCurrentShot(c.red14Spec);
  if (stage === 'impact') {
    while (state.shotTick < c.red14ImpactTick && state.phase === 'sliding') state.update(1 / 120);
    state.hideLiveHint = true;
    state.cameraOverride = { cx: 9.95, cy: -0.36, zoom: 3.25, screenCy: 440 };
    state.setSkipCall('STONE 14 · PEEL 5.56', TEAM.CINNABAR, 'DOUBLE TAKE-OUT — both Gold rocks flying out!', 10);
    return;
  }
  advanceUntilSettled(state);

  // Stone 15 (Gold Draw CCW, full sweep) -> carves persistent blue-gold fast track & rests at 27.6 cm
  state.aiTimer = 0;
  state.deliverCurrentShot(c.gold15Spec);
  advanceUntilSettled(state);

  // Stone 16 (Red Draw CCW) -> ride Gold's lane, release at 4.40 m / 153 ticks
  state.aim = { ...c.red16Aim };
  state.predDirty = true;
  state.ensurePredictions();
  if (stage === 'aim') {
    state.cameraOverride = { cx: 6.90, cy: 0.02, zoom: 1.24, screenCy: 406 };
    state.setSkipCall('STONE 16 · READ TRACK', TEAM.CINNABAR, 'No sweep short (111 cm) · Lift at 4.4 m to win!', 10);
    return;
  }

  state.deliverCurrentShot({
    aimX: c.red16Aim.x,
    aimY: c.red16Aim.y,
    speed: c.red16Aim.speed,
    turn: c.red16Aim.turn,
    scriptedTicks: c.red16OptTicks,
  });

  if (stage === 'cover') {
    while (state.shotTick < c.red16CoverTick && state.phase === 'sliding') state.update(1 / 120);
    state.hideLiveHint = false;
    state.cameraOverride = { cx: 6.80, cy: 0.04, zoom: 1.24, screenCy: 400 };
    state.setSkipCall('RIDE THEIR TRACK', TEAM.CINNABAR, 'Stone 16 sweeping Gold’s lane — lift broom at 4.4 m!', 10);
    return;
  }

  // Stage === 'measure': continue straight through natural release at tick 153 to rest (4-3, 1.8 cm!)
  advanceUntilSettled(state, 900);
  state.brazierOpen = false;
  state.skipCall.ttl = 0;
  state.cameraOverride = { cx: 9.65, cy: -0.04, zoom: 4.55, screenCy: 392 };
}

export function applyShotScenario(shotName, state, hud, renderer) {
  document.body.classList.add('shot-mode');
  document.body.dataset.shot = shotName;
  hud.closeMenu();
  state.showIceReader = false;
  replayEnd6To(shotName, state);
  if (renderer) renderer.camera = { ...state.cameraOverride };
  hud.sync();
}
