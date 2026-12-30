// SPDX-License-Identifier: MIT
// World Curling proportions, sheet geometry, camera projection, weight presets & palettes.
export const CANVAS_W = 1280, CANVAS_H = 800, PX_PER_M = 100;
export const SHEET_X0 = 42, SHEET_Y0 = 162, SHEET_LEN_M = 11.96, SHEET_WID_M = 4.75, SHEET_HALF_W = SHEET_WID_M * 0.5;
export const DEFAULT_CAMERA = { cx: 5.98, cy: 0.0, zoom: 1.0, screenCy: 400 };
export const TIE_EPS_M = 0.0005;
export const HACK_X = 0.42, RELEASE_X = 0.90, HOG_LINE_X = 3.85, TEE_X = 9.65, BACK_LINE_X = 11.48;
export const HOUSE_R12 = 1.83, HOUSE_R8 = 1.22, HOUSE_R4 = 0.61, BUTTON_R = 0.16;
export const STONE_R = 0.175, STONE_MASS = 19.1, STONE_RESTITUTION = 0.87, STOP_SPEED = 0.022;
export const PHYSICS_HZ = 120, PHYSICS_DT = 1 / PHYSICS_HZ;
export const WEIGHT_PRESETS = [
  { id: 'guard', label: 'GUARD', speed: 3.12, note: 'FGZ shield' },
  { id: 'draw', label: 'DRAW', speed: 3.58, note: 'Button draw' },
  { id: 'hack', label: 'HACK', speed: 4.18, note: 'Control tap' },
  { id: 'board', label: 'BOARD', speed: 4.92, note: 'Firm take-out' },
  { id: 'peel', label: 'PEEL', speed: 5.82, note: 'Heavy clear' },
];
export const TEAM = { CINNABAR: 'cinnabar', GOLD: 'gold' };
export const STONES_PER_TEAM = 8, FGZ_ROCK_LIMIT = 5;
export const PALETTE = {
  celadonLight: '#d9eef1', celadonMid: '#c4e2e8', indigoRing: '#1e4d78', cinnabarRing: '#bf392d',
  paperRing: '#f4f7f8', goldTrim: '#d9a43c', lineInk: 'rgba(26,54,74,0.42)', hogCrimson: 'rgba(176,46,38,0.72)',
  jadeTrack: 'rgba(30,118,140,0.34)', kintsugiGold: '#f2ca68', kintsugiCyan: '#eefcff',
};
export function worldToScreen(wx, wy, cam = DEFAULT_CAMERA) {
  const s = PX_PER_M * cam.zoom;
  return { x: CANVAS_W * 0.5 + (wx - cam.cx) * s, y: (cam.screenCy ?? 400) + (wy - cam.cy) * s };
}
export function screenToWorld(sx, sy, cam = DEFAULT_CAMERA) {
  const s = PX_PER_M * cam.zoom;
  return { x: cam.cx + (sx - CANVAS_W * 0.5) / s, y: cam.cy + (sy - (cam.screenCy ?? 400)) / s };
}
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const distToButton = (stone) => Math.hypot(stone.x - TEE_X, stone.y);
