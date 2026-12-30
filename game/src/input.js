// SPDX-License-Identifier: MIT
// Keyboard + pointer controls using unified camera inverse projection, blur safety,
// release-gate adjustment, camera cycle, and Brazier-aware continue handling.

import { CANVAS_W, CANVAS_H, WEIGHT_PRESETS, screenToWorld } from './constants.js';

export function bindControls(canvas, state, hud, audio, renderer) {
  let draggingAim = false;
  let pointerSweep = false;
  const heldKeys = new Set();

  const canvasCoords = (evt) => {
    const rect = canvas.getBoundingClientRect();
    return {
      sx: ((evt.clientX - rect.left) / rect.width) * CANVAS_W,
      sy: ((evt.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const clearAll = () => {
    draggingAim = false;
    pointerSweep = false;
    heldKeys.clear();
    state.clearHeldInputs();
  };
  hud.onClearInput = clearAll;
  window.addEventListener('blur', clearAll);
  canvas.addEventListener('pointercancel', clearAll);

  canvas.addEventListener('pointerdown', (e) => {
    if (hud.menuOpen) return;
    audio.unlock();
    if (e.button === 2) { state.toggleTurn(); hud.sync(); return; }
    if (e.button !== 0) return;
    if (state.phase === 'aim') {
      draggingAim = true;
      const { sx, sy } = canvasCoords(e);
      const w = screenToWorld(sx, sy, renderer.camera);
      state.setAimTarget(w.x, w.y);
      hud.sync();
    } else if (state.phase === 'sliding') {
      pointerSweep = true;
      state.setPlayerSweep(true, currentCarve());
      hud.sync();
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!draggingAim || state.phase !== 'aim') return;
    const { sx, sy } = canvasCoords(e);
    const w = screenToWorld(sx, sy, renderer.camera);
    state.setAimTarget(w.x, w.y);
  });

  window.addEventListener('pointerup', () => {
    draggingAim = false;
    if (pointerSweep) {
      pointerSweep = false;
      if (!heldKeys.has('Space')) state.setPlayerSweep(false, 0);
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const currentCarve = () => {
    const left = heldKeys.has('KeyA') || heldKeys.has('ArrowLeft');
    const right = heldKeys.has('KeyD') || heldKeys.has('ArrowRight');
    return (right ? 1 : 0) - (left ? 1 : 0);
  };

  window.addEventListener('keydown', (e) => {
    if (hud.menuOpen) {
      if (e.code === 'Escape') hud.closeMenu();
      return;
    }
    if (e.target?.id === 'weight-slider') {
      if (e.code.startsWith('Arrow') || ['Home', 'End', 'PageUp', 'PageDown', 'Tab'].includes(e.code)) return;
      if (e.code === 'Space' || e.code === 'Enter') e.target.blur();
    } else if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')) {
      e.preventDefault();
      return;
    }
    audio.unlock();
    heldKeys.add(e.code);

    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state.phase === 'sliding' && e.code === 'Space') {
        state.setPlayerSweep(true, currentCarve());
      } else if (state.phase === 'aim') {
        state.deliverCurrentShot();
        hud.sync();
      } else if (state.phase === 'end_measure' || state.phase === 'match_over') {
        hud.confirmContinue();
      }
      return;
    }

    if (e.code === 'KeyQ') { state.setTurn(-1); hud.sync(); }
    else if (e.code === 'KeyE') { state.setTurn(1); hud.sync(); }
    else if (e.code === 'KeyC' || e.code === 'KeyZ') { state.cycleCameraMode(); hud.sync(); }
    else if (e.code === 'KeyH') { state.showHud = !state.showHud; hud.sync(); }
    else if (e.code === 'BracketLeft') { state.nudgeReleaseX(-0.25); hud.sync(); }
    else if (e.code === 'BracketRight') { state.nudgeReleaseX(0.25); hud.sync(); }
    else if (e.code === 'Tab') { e.preventDefault(); state.cycleIceView(); hud.sync(); }
    else if (e.code === 'KeyM') { audio.setEnabled(!audio.enabled); hud.sync(); }
    else if (e.code === 'KeyR') {
      clearAll();
      if (state.mode === 'scenario') state.startScenario(state.scenarioId);
      else if (state.mode === 'campaign') state.startCampaignChapter(state.chapterIndex, false, true);
      else state.startQuickMatch(state.rival?.id, state.totalEnds, state.mode === 'pvp');
      hud.sync();
    }
    else if (e.code >= 'Digit1' && e.code <= 'Digit5') {
      const idx = Number(e.code.slice(5)) - 1;
      if (WEIGHT_PRESETS[idx]) { state.setWeightPreset(WEIGHT_PRESETS[idx].id); hud.sync(); }
    }
  });

  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
    if (e.code === 'Space' && !pointerSweep) state.setPlayerSweep(false, 0);
  });

  return function pollContinuousInput(dt) {
    if (state.phase === 'aim') {
      if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) state.nudgeAim(-1.15 * dt);
      if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) state.nudgeAim(1.15 * dt);
    } else if (state.phase === 'sliding' && (heldKeys.has('Space') || pointerSweep)) {
      state.setPlayerSweep(true, currentCarve());
    }
  };
}
