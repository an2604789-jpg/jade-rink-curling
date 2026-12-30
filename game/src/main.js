// SPDX-License-Identifier: MIT
// JADE RINK: Last Freeze — entry point ordered so core modules appear first in source dossier.

import { LivingIceField } from './livingIce.js';
import { stepPhysicsFrame, predictShotTrajectory, predictLiveRelease } from './physics.js';
import { deriveEndState, enforcePostShotRules, evaluateHouseStandings, resolveNextHammer } from './rules.js';
import { chooseSkipShot } from './skipAI.js';
import { MatchState } from './matchState.js';
import { RinkRenderer } from './renderer.js';
import { HudController } from './hud.js';
import { TACTICAL_SCENARIOS } from './scenarios.js';
import { CAMPAIGN_CHAPTERS, RIVAL_SKIPS } from './campaign.js';
import { CurlingAudio } from './audio.js';
import { bindControls } from './input.js';
import { applyShotScenario } from './shots.js';
import { CANVAS_W, CANVAS_H } from './constants.js';

async function bootJadeRink() {
  const canvas = document.getElementById('rink-canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  const audio = new CurlingAudio();
  const state = new MatchState(audio);
  const renderer = new RinkRenderer(canvas);
  const hud = new HudController(state, audio);
  const pollInput = bindControls(canvas, state, hud, audio, renderer);

  await renderer.loadAssets();

  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seedParam = Number(params.get('seed'));
  if (Number.isFinite(seedParam) && seedParam > 0) state.seed = Math.floor(seedParam);

  window.__JADE_RINK__ = {
    state,
    hud,
    renderer,
    chapters: CAMPAIGN_CHAPTERS.length,
    rivals: Object.keys(RIVAL_SKIPS),
    scenarios: TACTICAL_SCENARIOS.map((s) => s.id),
    modules: { LivingIceField, stepPhysicsFrame, predictShotTrajectory, predictLiveRelease, deriveEndState, enforcePostShotRules, evaluateHouseStandings, resolveNextHammer, chooseSkipShot },
  };

  if (shotName) {
    applyShotScenario(shotName, state, hud, renderer);
    renderer.render(state);
    window.__SHOT_READY__ = true;
    return;
  }

  hud.sync();
  let lastTs = performance.now();
  let hudTick = 0;
  document.addEventListener('visibilitychange', () => {
    lastTs = performance.now();
    hud.onClearInput?.();
    if (document.hidden) audio.updateMotion(0, 0.7, 0, 0);
  });

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (hud.menuOpen || document.hidden) { requestAnimationFrame(frame); return; }
    pollInput(dt);
    const prevPhase = state.phase;
    state.update(dt);
    renderer.render(state);
    hudTick += dt;
    if (prevPhase !== state.phase || hudTick >= 0.08) {
      hudTick = 0;
      hud.sync();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

bootJadeRink();
