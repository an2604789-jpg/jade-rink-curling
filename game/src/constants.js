// SPDX-License-Identifier: MIT
// World Curling proportions, sheet viewport geometry, weight bands, and theme palettes.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Uniform scale (100 px = 1.00 m): circular house (366 px diameter) & crisp overhead stones
export const PX_PER_M = 100;
export const SHEET_X0 = 42;
export const SHEET_Y0 = 162; // 4.75 m -> 475 px, centered around y = 400
export const SHEET_LEN_M = 11.96; // 1196 px -> x: 42..1238
export const SHEET_WID_M = 4.75;  // 475 px  -> y: 162..637
export const SHEET_HALF_W = SHEET_WID_M * 0.5; // 2.375 m

// Key sheet markings (meters from left Hack wall)
export const HACK_X = 0.42;
export const RELEASE_X = 0.90;
export const HOG_LINE_X = 3.85;
export const TEE_X = 9.65;        // Button center at screen x = 1007
export const BACK_LINE_X = 11.48; // TEE_X + 1.83

// Official WCF house radii (meters)
export const HOUSE_R12 = 1.83;
export const HOUSE_R8 = 1.22;
export const HOUSE_R4 = 0.61;
export const BUTTON_R = 0.16;

// Granite stone geometry (unified for physics, rules, and rendering)
export const STONE_R = 0.175; // 35 px visual diameter; clear granite & handle in thumbnails
export const STONE_MASS = 19.1; // ~42 lb Ailsa Craig granite
export const STONE_RESTITUTION = 0.87;
export const STOP_SPEED = 0.022;

// Fixed sub-step simulation rate
export const PHYSICS_HZ = 120;
export const PHYSICS_DT = 1 / PHYSICS_HZ;

// Authentic curling weight bands (delivery release speed m/s)
export const WEIGHT_PRESETS = [
  { id: 'guard', label: 'GUARD', speed: 3.12, note: 'Free Guard Zone shield' },
  { id: 'draw',  label: 'DRAW',  speed: 3.58, note: 'Button draw weight' },
  { id: 'hack',  label: 'HACK',  speed: 4.18, note: 'Control tap & hit-stay' },
  { id: 'board', label: 'BOARD', speed: 4.92, note: 'Firm take-out & roll' },
  { id: 'peel',  label: 'PEEL',  speed: 5.82, note: 'Heavy clear & ice fracture' },
];

export const TEAM = {
  CINNABAR: 'cinnabar',
  GOLD: 'gold',
};

export const STONES_PER_TEAM = 8; // 16 rocks per end, authentic regulation curling
export const FGZ_ROCK_LIMIT = 5;  // World Curling 5-Rock Free Guard Zone

export const PALETTE = {
  celadonLight: '#d9eef1',
  celadonMid: '#c4e2e8',
  indigoRing: '#1e4d78',
  cinnabarRing: '#bf392d',
  paperRing: '#f4f7f8',
  goldTrim: '#d9a43c',
  lineInk: 'rgba(26, 54, 74, 0.42)',
  hogCrimson: 'rgba(176, 46, 38, 0.72)',
  jadeTrack: 'rgba(30, 118, 140, 0.34)',
  kintsugiGold: '#f2ca68',
  kintsugiCyan: '#eefcff',
};

export function worldToScreen(wx, wy) {
  return {
    x: SHEET_X0 + wx * PX_PER_M,
    y: SHEET_Y0 + (wy + SHEET_HALF_W) * PX_PER_M,
  };
}

export function screenToWorld(sx, sy) {
  return {
    x: (sx - SHEET_X0) / PX_PER_M,
    y: (sy - SHEET_Y0) / PX_PER_M - SHEET_HALF_W,
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function distToButton(stone) {
  return Math.hypot(stone.x - TEE_X, stone.y);
}
