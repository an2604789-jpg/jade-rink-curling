// SPDX-License-Identifier: MIT
// Living Celadon Ice Field: persistent swept frost-clearing jade tracks + heavy-impact kintsugi stress cracks.

import { SHEET_LEN_M, SHEET_WID_M, SHEET_HALF_W, clamp } from './constants.js';

const GRID_W = 120; // 10 cm cells along sheet length
const GRID_H = 48;  // ~10 cm cells across sheet width

export class LivingIceField {
  constructor(seed = 1, profile = null) {
    this.width = GRID_W;
    this.height = GRID_H;
    // frost: 0 = polished mirror jade seam (fast, straight), 1 = fresh pebbled snow frost (slower, high curl)
    this.frost = new Float32Array(GRID_W * GRID_H);
    this.baseFrost = new Float32Array(GRID_W * GRID_H);
    // micro-slope crown: subtle real ice-maker camber (positive pushes gently outward/inward)
    this.crown = new Float32Array(GRID_W * GRID_H);
    // Visual persistent sweep trail strokes & kintsugi impact fracture trees
    this.brushTrails = [];
    this.cracks = [];
    this.profile = profile || {
      name: 'First Frost',
      frostLevel: 0.72,
      crownBias: 0.0,
      crackSensitivity: 1.0,
      preCracks: 0,
    };
    this.reset(seed, this.profile);
  }

  reset(seed = 1, profile = this.profile) {
    this.profile = { ...this.profile, ...profile };
    this.brushTrails = [];
    this.cracks = [];
    const base = clamp(this.profile.frostLevel ?? 0.72, 0.25, 1.0);
    const crownAmp = this.profile.crownBias ?? 0;

    for (let gy = 0; gy < GRID_H; gy++) {
      const ny = (gy + 0.5) / GRID_H * 2 - 1; // -1..1 across sheet
      for (let gx = 0; gx < GRID_W; gx++) {
        const nx = (gx + 0.5) / GRID_W;
        const idx = gy * GRID_W + gx;
        const wave = Math.sin(nx * 14.3 + seed * 1.7) * Math.cos(ny * 5.2 - seed * 0.9);
        const micro = Math.sin(nx * 37.1 + ny * 21.7 + seed * 3.1) * 0.05;
        const edgeFrost = Math.abs(ny) > 0.72 ? (Math.abs(ny) - 0.72) * 0.45 : 0;
        const f = clamp(base + wave * 0.07 + micro + edgeFrost, 0.22, 1.0);
        this.frost[idx] = f;
        this.baseFrost[idx] = f;
        // Subtle crown slope (authentic curling sheet fall)
        this.crown[idx] = crownAmp * ny * (0.4 + 0.6 * nx);
      }
    }

    // Optional pre-existing stress fractures (e.g., Chapter 3 / kept kintsugi cracks)
    if (this.profile.preCracks > 0) {
      const anchors = [
        { x: 7.4, y: -0.42, energy: 0.85 },
        { x: 9.1, y: 0.58, energy: 0.92 },
        { x: 8.3, y: -0.10, energy: 0.78 },
      ];
      for (let i = 0; i < Math.min(this.profile.preCracks, anchors.length); i++) {
        this.addImpactCrack(anchors[i].x, anchors[i].y, anchors[i].energy, seed + i * 19);
      }
    }
  }

  cellIndex(wx, wy) {
    const gx = clamp(Math.floor((wx / SHEET_LEN_M) * GRID_W), 0, GRID_W - 1);
    const gy = clamp(Math.floor(((wy + SHEET_HALF_W) / SHEET_WID_M) * GRID_H), 0, GRID_H - 1);
    return { gx, gy, idx: gy * GRID_W + gx };
  }

  // Sweep clears frost ahead of moving stone, carving a persistent polished jade track
  applySweep(wx, wy, vx, vy, intensity = 1.0, carveBias = 0, team = 'cinnabar') {
    const speed = Math.hypot(vx, vy);
    if (speed < 0.05 || intensity <= 0.01) return;
    const dirX = vx / speed;
    const dirY = vy / speed;
    const perpX = -dirY;
    const perpY = dirX;
    // Sweep pad sits 0.34 m ahead of stone, shifted slightly laterally when carving
    const sx = wx + dirX * 0.34 + perpX * carveBias * 0.14;
    const sy = wy + dirY * 0.34 + perpY * carveBias * 0.14;

    const radiusCells = 3;
    const { gx: cx, gy: cy } = this.cellIndex(sx, sy);
    for (let dy = -radiusCells; dy <= radiusCells; dy++) {
      const gy = cy + dy;
      if (gy < 0 || gy >= GRID_H) continue;
      for (let dx = -radiusCells; dx <= radiusCells; dx++) {
        const gx = cx + dx;
        if (gx < 0 || gx >= GRID_W) continue;
        const d = Math.hypot(dx, dy);
        if (d > radiusCells) continue;
        const falloff = (1 - d / (radiusCells + 0.3)) * intensity;
        const idx = gy * GRID_W + gx;
        // Melt & clear pebble frost down to mirror jade minimum (0.06)
        this.frost[idx] = Math.max(0.06, this.frost[idx] - falloff * 0.16);
      }
    }

    // Record high-resolution calligraphic brush ribbon point
    const last = this.brushTrails[this.brushTrails.length - 1];
    if (last && last.active && Math.hypot(sx - last.lastX, sy - last.lastY) < 0.75) {
      if (Math.hypot(sx - last.lastX, sy - last.lastY) >= 0.055) {
        last.points.push({ x: sx, y: sy, w: 0.24 + intensity * 0.14, heat: intensity });
        last.lastX = sx;
        last.lastY = sy;
      }
    } else {
      this.brushTrails.push({
        active: true,
        team,
        age: 0,
        lastX: sx,
        lastY: sy,
        points: [{ x: sx, y: sy, w: 0.24 + intensity * 0.14, heat: intensity }],
      });
      if (this.brushTrails.length > 36) this.brushTrails.shift();
    }
  }

  finishActiveTrail() {
    for (const t of this.brushTrails) t.active = false;
  }

  // Heavy granite collision fractures the glaze into kintsugi stress veins
  addImpactCrack(wx, wy, impactStrength, seed = 7) {
    const sens = this.profile.crackSensitivity ?? 1.0;
    const power = clamp(impactStrength * sens, 0.35, 1.5);
    const branches = [];
    const rayCount = 4 + Math.floor(power * 2);
    let s = Math.floor(Math.abs(wx * 913 + wy * 571 + seed * 37)) + 1;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967295;
    };

    for (let i = 0; i < rayCount; i++) {
      let ang = (i / rayCount) * Math.PI * 2 + (rand() - 0.5) * 0.48;
      const segs = 3 + Math.floor(rand() * 2);
      const pts = [{ x: wx, y: wy }];
      let px = wx;
      let py = wy;
      const stepLen = (0.10 + rand() * 0.08) * (0.72 + power * 0.36);
      for (let k = 0; k < segs; k++) {
        ang += (rand() - 0.5) * 0.52;
        px = clamp(px + Math.cos(ang) * stepLen, 0.2, SHEET_LEN_M - 0.2);
        py = clamp(py + Math.sin(ang) * stepLen, -SHEET_HALF_W + 0.12, SHEET_HALF_W - 0.12);
        pts.push({ x: px, y: py });
      }
      branches.push(pts);
    }

    this.cracks.push({
      x: wx,
      y: wy,
      radius: 0.34 + power * 0.34,
      strength: power,
      glow: 1.0,
      branches,
    });
    if (this.cracks.length > 10) this.cracks.shift();
  }

  // Slow refreeze between throws while preserving readable ice memory throughout the end
  coolBetweenShots() {
    for (let i = 0; i < this.frost.length; i++) {
      this.frost[i] = this.frost[i] + (this.baseFrost[i] - this.frost[i]) * 0.16;
    }
    for (const t of this.brushTrails) {
      t.active = false;
      t.age = Math.min(8, t.age + 1);
    }
    for (const c of this.cracks) {
      c.glow = Math.max(0.32, c.glow * 0.72);
    }
  }

  // Sample local ice physics modifiers at world coordinates (wx, wy)
  sample(wx, wy) {
    const { idx } = this.cellIndex(wx, wy);
    const frost = this.frost[idx];
    const crown = this.crown[idx];

    // Check proximity to kintsugi fracture lines (adds subtle bite/grip + micro-deflection)
    let crackGrip = 0;
    let crackDeflect = 0;
    for (let i = 0; i < this.cracks.length; i++) {
      const c = this.cracks[i];
      const dx = wx - c.x;
      const dy = wy - c.y;
      const d = Math.hypot(dx, dy);
      if (d < c.radius) {
        const w = (1 - d / c.radius) * c.strength;
        crackGrip = Math.max(crackGrip, w);
        crackDeflect += (dy >= 0 ? 1 : -1) * w * 0.18;
      }
    }

    // Polished jade track (frost ~0.08) cuts friction by ~33% and straightens curl by ~46%
    const frictionMul = 0.67 + frost * 0.42 + crackGrip * 0.18;
    const curlMul = 0.54 + frost * 0.56 + crackGrip * 0.28;
    return { frost, crown, crackGrip, crackDeflect, frictionMul, curlMul };
  }

  // Deep-clone grid for deterministic side-effect-free trajectory prediction
  cloneForSim() {
    const copy = Object.create(LivingIceField.prototype);
    copy.width = this.width;
    copy.height = this.height;
    copy.frost = new Float32Array(this.frost);
    copy.baseFrost = this.baseFrost;
    copy.crown = this.crown;
    copy.brushTrails = [];
    copy.cracks = this.cracks;
    copy.profile = this.profile;
    return copy;
  }
}
