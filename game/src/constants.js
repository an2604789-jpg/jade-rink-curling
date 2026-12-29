// SPDX-License-Identifier: MIT
// World Curling proportions, sheet viewport geometry, weight bands, and theme palettes.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Uniform scale (100 px = 1.00 m): circular house (366 px diameter) & crisp overhead stones
export const PX_PER_M = 100;
export const SHEET_X0 = 42;
export const SHEET_Y0 = 162; // 4.75 m -> 475 px, centered around y = 400
export const SHEET_LEN_M = 11.96;
export const SHEET_WID_M = 4.75;
export const SHEET_HALF_W = SHEET_WID_M * 0.5;
export const DEFAULT_CAMERA = { cx: 5.98, cy: 0.0, zoom: 1.0, screenCy: 400 };
export const TIE_EPS_M = 0.0005;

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

export function worldToScreen(wx, wy, cam = DEFAULT_CAMERA) {
  const scale = PX_PER_M * cam.zoom;
  return {
    x: CANVAS_W * 0.5 + (wx - cam.cx) * scale,
    y: (cam.screenCy ?? 400) + (wy - cam.cy) * scale,
  };
}

export function screenToWorld(sx, sy, cam = DEFAULT_CAMERA) {
  const scale = PX_PER_M * cam.zoom;
  return {
    x: cam.cx + (sx - CANVAS_W * 0.5) / scale,
    y: cam.cy + (sy - (cam.screenCy ?? 400)) / scale,
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function distToButton(stone) {
  return Math.hypot(stone.x - TEE_X, stone.y);
}
