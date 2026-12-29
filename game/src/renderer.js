// SPDX-License-Identifier: MIT
// Overhead Celadon Snow Courtyard renderer v2: translucent ice-over-rings sheen,
// feathered mirror-jade sweep ribbons, 3-layer kintsugi ice fractures, articulated sweepers,
// smart collision-aware prediction arcs, native 2x House Zoom lens, and brass micrometer caliper.

import {
  CANVAS_W,
  CANVAS_H,
  PX_PER_M,
  SHEET_X0,
  SHEET_Y0,
  SHEET_LEN_M,
  SHEET_WID_M,
  SHEET_HALF_W,
  HACK_X,
  RELEASE_X,
  HOG_LINE_X,
  TEE_X,
  BACK_LINE_X,
  HOUSE_R12,
  HOUSE_R8,
  HOUSE_R4,
  BUTTON_R,
  STONE_R,
  TEAM,
  FGZ_ROCK_LIMIT,
  PALETTE,
  worldToScreen,
  clamp,
} from './constants.js';
import { evaluateHouseStandings } from './rules.js';

// Symmetrical outer-wing lanterns leaving center (x=340..940) 100% clear for skip calls
const LANTERN_POSITIONS = [
  { x: 115, y: 134 }, { x: 290, y: 134 }, { x: 990, y: 134 }, { x: 1165, y: 134 },
  { x: 115, y: 665 }, { x: 290, y: 665 }, { x: 990, y: 665 }, { x: 1165, y: 665 },
];

export class RinkRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = {};
    this.assetsReady = false;
    this._frostCanvas = document.createElement('canvas');
    this._frostCanvas.width = 120;
    this._frostCanvas.height = 48;
    this._frostCtx = this._frostCanvas.getContext('2d');
    this._frostImg = this._frostCtx.createImageData(120, 48);
  }

  async loadAssets() {
    const manifest = {
      base: './assets/courtyard_ice_base.png',
      stoneCinnabar: './assets/stone_cinnabar.png',
      stoneGold: './assets/stone_gold.png',
      handleCinnabar: './assets/handle_cinnabar.png',
      handleGold: './assets/handle_gold.png',
    };
    const entries = await Promise.all(
      Object.entries(manifest).map(([key, src]) => new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve([key, img]);
        img.onerror = () => resolve([key, null]);
        img.src = src;
      })),
    );
    for (const [k, img] of entries) this.assets[k] = img;
    this.assetsReady = true;
  }

  render(state) {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    if (state.shakeAmp > 0.1) {
      ctx.translate(Math.sin(state.clock * 78) * state.shakeAmp, Math.cos(state.clock * 91) * state.shakeAmp * 0.7);
    }

    this._drawCourtyardBackdrop(ctx);
    this._drawSheetMarkings(ctx, state);
    this._drawLivingFrostLayer(ctx, state);
    this._drawBrushTrails(ctx, state);
    this._drawKintsugiCracks(ctx, state);
    this._drawIceGlazeSheen(ctx);

    if (state.showIceReader) this._drawIceReaderOverlay(ctx, state);
    if (state.phase === 'aim') {
      this._drawPredictionLines(ctx, state);
      this._drawSkipsBroom(ctx, state);
    }

    const standings = evaluateHouseStandings(state.stones);
    const shotRockId = standings.scoringStones[0]?.stone.id ?? null;
    this._drawStones(ctx, state, shotRockId);
    this._drawSweepers(ctx, state);
    this._drawEffects(ctx, state);

    if (state.phase === 'end_measure' || state.phase === 'match_over') {
      this._drawBrassCaliper(ctx, state);
    }

    this._drawCourtyardDetails(ctx, state);

    if (state.showMagnifier) {
      this._drawHouseMagnifier(ctx, state, shotRockId);
    }
    ctx.restore();
  }

  _drawCourtyardBackdrop(ctx) {
    if (this.assets.base) {
      ctx.drawImage(this.assets.base, 0, 0, CANVAS_W, CANVAS_H);
    } else {
      ctx.fillStyle = '#18242c';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = PALETTE.celadonLight;
      ctx.fillRect(SHEET_X0, SHEET_Y0, SHEET_LEN_M * PX_PER_M, SHEET_WID_M * PX_PER_M);
    }
    const sw = SHEET_LEN_M * PX_PER_M;
    const sh = SHEET_WID_M * PX_PER_M;
    ctx.strokeStyle = 'rgba(18, 36, 46, 0.62)';
    ctx.lineWidth = 3;
    ctx.strokeRect(SHEET_X0, SHEET_Y0, sw, sh);
    ctx.strokeStyle = 'rgba(245, 252, 255, 0.50)';
    ctx.lineWidth = 1;
    ctx.strokeRect(SHEET_X0 + 2, SHEET_Y0 + 2, sw - 4, sh - 4);
  }

  _drawSheetMarkings(ctx, state) {
    const sw = SHEET_LEN_M * PX_PER_M;
    const sh = SHEET_WID_M * PX_PER_M;
    const cy = SHEET_Y0 + SHEET_HALF_W * PX_PER_M;
    const hogPx = SHEET_X0 + HOG_LINE_X * PX_PER_M;
    const teePx = SHEET_X0 + TEE_X * PX_PER_M;
    const backPx = SHEET_X0 + BACK_LINE_X * PX_PER_M;
    const hackPx = SHEET_X0 + HACK_X * PX_PER_M;

    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET_X0 + 1, SHEET_Y0 + 1, sw - 2, sh - 2);
    ctx.clip();

    const fgzActive = state.stonesThrownInEnd < FGZ_ROCK_LIMIT;
    if (fgzActive) {
      ctx.fillStyle = 'rgba(28, 128, 152, 0.05)';
      ctx.fillRect(hogPx, SHEET_Y0, teePx - hogPx, sh);
    }

    // Sub-surface glazed house rings (translucent so celadon ice depth breathes through)
    const drawRing = (rM, fill, stroke) => {
      ctx.beginPath();
      ctx.arc(teePx, cy, rM * PX_PER_M, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    };
    drawRing(HOUSE_R12, 'rgba(29, 77, 118, 0.78)', 'rgba(18, 46, 74, 0.55)');
    drawRing(HOUSE_R8, 'rgba(234, 245, 247, 0.88)', 'rgba(30, 77, 120, 0.25)');
    drawRing(HOUSE_R4, 'rgba(186, 54, 42, 0.80)', 'rgba(128, 30, 22, 0.42)');
    drawRing(BUTTON_R, 'rgba(248, 250, 247, 0.96)', 'rgba(217, 164, 60, 0.95)');

    ctx.strokeStyle = PALETTE.lineInk;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hackPx, cy);
    ctx.lineTo(backPx + 20, cy);
    ctx.moveTo(teePx, SHEET_Y0);
    ctx.lineTo(teePx, SHEET_Y0 + sh);
    ctx.moveTo(backPx, SHEET_Y0);
    ctx.lineTo(backPx, SHEET_Y0 + sh);
    ctx.stroke();

    ctx.fillStyle = PALETTE.hogCrimson;
    ctx.fillRect(hogPx - 3.5, SHEET_Y0, 7, sh);

    // Hack footrests
    ctx.fillStyle = '#253540';
    ctx.fillRect(hackPx - 8, cy - 28, 12, 18);
    ctx.fillRect(hackPx - 8, cy + 10, 12, 18);
    ctx.strokeStyle = 'rgba(217, 164, 60, 0.78)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(hackPx - 8, cy - 28, 12, 18);
    ctx.strokeRect(hackPx - 8, cy + 10, 12, 18);

    ctx.font = '700 10px Consolas, monospace';
    ctx.fillStyle = 'rgba(24, 52, 68, 0.54)';
    ctx.textAlign = 'center';
    ctx.fillText('HOG LINE', hogPx + 36, SHEET_Y0 + 16);
    if (fgzActive) {
      ctx.fillStyle = 'rgba(22, 102, 124, 0.72)';
      ctx.fillText('FREE GUARD ZONE (5-ROCK)', (hogPx + teePx - HOUSE_R12 * PX_PER_M) * 0.5, SHEET_Y0 + 16);
    }
    ctx.fillStyle = 'rgba(24, 52, 68, 0.50)';
    ctx.fillText('TEE', teePx + 16, SHEET_Y0 + 16);
    ctx.fillText('BACK', backPx + 20, SHEET_Y0 + 16);
    ctx.restore();
  }

  _drawLivingFrostLayer(ctx, state) {
    const ice = state.ice;
    const data = this._frostImg.data;
    for (let i = 0; i < ice.frost.length; i++) {
      const f = ice.frost[i];
      const o = i * 4;
      if (f < 0.44) {
        const t = (0.44 - f) / 0.38;
        data[o] = 22; data[o + 1] = 122; data[o + 2] = 144;
        data[o + 3] = Math.round(clamp(t * 78, 0, 84));
      } else {
        const t = (f - 0.44) / 0.56;
        data[o] = 246; data[o + 1] = 252; data[o + 2] = 255;
        data[o + 3] = Math.round(clamp(t * 62, 0, 68));
      }
    }
    this._frostCtx.putImageData(this._frostImg, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this._frostCanvas, SHEET_X0, SHEET_Y0, SHEET_LEN_M * PX_PER_M, SHEET_WID_M * PX_PER_M);
    ctx.restore();
  }

  // Translucent celadon-glass surface sheen & warm lantern edge bounce laid OVER rings
  _drawIceGlazeSheen(ctx) {
    const sw = SHEET_LEN_M * PX_PER_M;
    const sh = SHEET_WID_M * PX_PER_M;
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET_X0 + 1, SHEET_Y0 + 1, sw - 2, sh - 2);
    ctx.clip();

    // Diagonal overhead skylight gloss across rings & sheet
    const g = ctx.createLinearGradient(SHEET_X0 + 120, SHEET_Y0, SHEET_X0 + sw - 120, SHEET_Y0 + sh);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    g.addColorStop(0.35, 'rgba(220, 248, 252, 0.02)');
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.11)');
    g.addColorStop(0.75, 'rgba(200, 236, 244, 0.02)');
    g.addColorStop(1, 'rgba(255, 244, 214, 0.07)');
    ctx.fillStyle = g;
    ctx.fillRect(SHEET_X0, SHEET_Y0, sw, sh);

    // Warm amber reflections cast onto the sheet edges from all 8 courtyard lanterns
    for (const lp of LANTERN_POSITIONS) {
      const ry = lp.y < 400 ? SHEET_Y0 + 20 : SHEET_Y0 + sh - 20;
      const rg = ctx.createRadialGradient(lp.x, ry, 4, lp.x, ry, 105);
      rg.addColorStop(0, 'rgba(255, 206, 118, 0.22)');
      rg.addColorStop(0.55, 'rgba(240, 168, 72, 0.07)');
      rg.addColorStop(1, 'rgba(240, 168, 72, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(lp.x, ry, 105, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Seamless single-stroke melted emerald-jade sweep ribbon (zero segmented cap ripples!)
  _drawBrushTrails(ctx, state) {
    const trails = state.ice.brushTrails;
    if (!trails.length) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET_X0 + 1, SHEET_Y0 + 1, SHEET_LEN_M * PX_PER_M - 2, SHEET_WID_M * PX_PER_M - 2);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const trail of trails) {
      const pts = trail.points;
      if (pts.length < 2) continue;
      const fade = trail.active ? 1.0 : clamp(0.68 - trail.age * 0.10, 0.22, 0.68);
      const sp = pts.map((pt) => worldToScreen(pt.x, pt.y));
      const pFirst = sp[0];
      const pLast = sp[sp.length - 1];

      const traceSmooth = (offsetPx = 0) => {
        ctx.beginPath();
        for (let i = 0; i < sp.length; i++) {
          const prev = sp[Math.max(0, i - 1)];
          const next = sp[Math.min(sp.length - 1, i + 1)];
          const ang = Math.atan2(next.y - prev.y, next.x - prev.x) + Math.PI * 0.5;
          const ox = sp[i].x + Math.cos(ang) * offsetPx;
          const oy = sp[i].y + Math.sin(ang) * offsetPx;
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
        }
      };

      const makeFadeGrad = (rgbaMid, rgbaEnd) => {
        const g = ctx.createLinearGradient(pFirst.x, pFirst.y, pLast.x, pLast.y);
        g.addColorStop(0, 'rgba(240, 252, 255, 0)');
        g.addColorStop(0.16, rgbaMid);
        g.addColorStop(1, rgbaEnd);
        return g;
      };

      const baseW = trail.active ? 25 : 18;
      // 1. Soft brushed frost halo
      traceSmooth(0);
      ctx.strokeStyle = makeFadeGrad(`rgba(248, 254, 255, ${(0.34 * fade).toFixed(3)})`, `rgba(248, 254, 255, ${(0.42 * fade).toFixed(3)})`);
      ctx.lineWidth = baseW + 9;
      ctx.stroke();

      // 2. Smooth translucent mirror-jade melted ice band
      traceSmooth(0);
      ctx.strokeStyle = makeFadeGrad(`rgba(16, 128, 150, ${(0.28 * fade).toFixed(3)})`, `rgba(14, 132, 156, ${(0.40 * fade).toFixed(3)})`);
      ctx.lineWidth = baseW;
      ctx.stroke();

      // 3. Silky longitudinal wet-ice specular filaments (calligraphic flow)
      for (const [off, w, alpha] of [[-5.5, 2.0, 0.56], [0, 3.2, 0.42], [5.5, 1.8, 0.52]]) {
        traceSmooth(off);
        ctx.strokeStyle = makeFadeGrad(`rgba(224, 253, 255, ${(alpha * 0.65 * fade).toFixed(3)})`, `rgba(232, 254, 255, ${(alpha * fade).toFixed(3)})`);
        ctx.lineWidth = w;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 3-layer kintsugi stress ice fractures: subsurface cyan depth + crystalline edge + tapered gold vein
  _drawKintsugiCracks(ctx, state) {
    const cracks = state.ice.cracks;
    if (!cracks.length) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET_X0 + 1, SHEET_Y0 + 1, SHEET_LEN_M * PX_PER_M - 2, SHEET_WID_M * PX_PER_M - 2);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const c of cracks) {
      const center = worldToScreen(c.x, c.y);
      const rad = c.radius * PX_PER_M * 0.78;
      const grad = ctx.createRadialGradient(center.x, center.y, 1, center.x, center.y, rad);
      grad.addColorStop(0, `rgba(250, 224, 146, ${(0.22 * c.glow).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(42, 168, 192, ${(0.12 * c.glow).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(42, 168, 192, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(center.x, center.y, rad, 0, Math.PI * 2);
      ctx.fill();

      for (const branch of c.branches) {
        for (let i = 1; i < branch.length; i++) {
          const a = worldToScreen(branch[i - 1].x, branch[i - 1].y);
          const b = worldToScreen(branch[i].x, branch[i].y);
          const decay = clamp(1 - (i - 1) / branch.length, 0.22, 1);

          // Layer 1: Sub-surface turquoise shadow offset (+2, +2.5 px for ice thickness)
          ctx.strokeStyle = `rgba(18, 78, 98, ${(0.34 * decay).toFixed(3)})`;
          ctx.lineWidth = 2.6 * decay;
          ctx.beginPath();
          ctx.moveTo(a.x + 2, a.y + 2.5);
          ctx.lineTo(b.x + 2, b.y + 2.5);
          ctx.stroke();

          // Layer 2: Crisp crystalline ice-white refraction edge
          ctx.strokeStyle = `rgba(232, 252, 255, ${(0.88 * decay).toFixed(3)})`;
          ctx.lineWidth = 1.9 * decay;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // Layer 3: Hairline luminous kintsugi gold leaf along inner spine
          if (i <= branch.length - 1) {
            ctx.strokeStyle = `rgba(246, 206, 102, ${(0.92 * decay * (0.55 + 0.45 * c.glow)).toFixed(3)})`;
            ctx.lineWidth = Math.max(0.6, 1.15 * decay);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
  }

  // Readable frost-topography streamlines & camber indicators (Tab key)
  _drawIceReaderOverlay(ctx, state) {
    const sw = SHEET_LEN_M * PX_PER_M;
    const sh = SHEET_WID_M * PX_PER_M;
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET_X0 + 1, SHEET_Y0 + 1, sw - 2, sh - 2);
    ctx.clip();

    // Flow streamlines showing curl & subtle frost speed contours
    for (let lane = -1.6; lane <= 1.61; lane += 0.64) {
      ctx.beginPath();
      for (let x = 2.0; x <= 9.2; x += 0.4) {
        const s = state.ice.sample(x, lane);
        const bend = s.crown * 1.4 + Math.sin(x * 0.7 + lane) * 0.04;
        const p = worldToScreen(x, lane + bend);
        if (x === 2.0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      const midFrost = state.ice.sample(6.0, lane).frost;
      ctx.strokeStyle = midFrost < 0.55 ? 'rgba(18, 168, 194, 0.52)' : 'rgba(26, 86, 114, 0.24)';
      ctx.lineWidth = midFrost < 0.55 ? 2.2 : 1.3;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Compact Frost/Keen Legend pill in top-left of ice apron
    const lx = SHEET_X0 + 14;
    const ly = SHEET_Y0 + 26;
    ctx.fillStyle = 'rgba(16, 28, 36, 0.84)';
    ctx.strokeStyle = 'rgba(91, 194, 207, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(lx, ly, 212, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 10.5px Consolas, monospace';
    ctx.fillStyle = '#9beaf4';
    ctx.textAlign = 'left';
    const frostPct = Math.round((state.ice.profile.frostLevel ?? 0.8) * 100);
    ctx.fillText(`ICE READER · FROST ${frostPct}% · KEEN`, lx + 10, ly + 15);
    ctx.restore();
  }

  _pickClearLabelOffset(ep, stones, preferY = -24) {
    const candidates = [
      { dx: 22, dy: preferY },
      { dx: -102, dy: preferY },
      { dx: 22, dy: -preferY },
      { dx: -102, dy: -preferY },
    ];
    let best = candidates[0];
    let bestMinD = -1;
    for (const c of candidates) {
      const cx = clamp(ep.x + c.dx + 38, SHEET_X0 + 48, CANVAS_W - 56);
      const cy = clamp(ep.y + c.dy, SHEET_Y0 + 22, SHEET_Y0 + SHEET_WID_M * PX_PER_M - 22);
      let minD = Infinity;
      for (const s of stones) {
        if (!s.inPlay) continue;
        const sp = worldToScreen(s.x, s.y);
        minD = Math.min(minD, Math.hypot(cx - sp.x, cy - sp.y));
      }
      if (minD > bestMinD) { bestMinD = minD; best = { x: cx - 38, y: cy }; }
    }
    return best;
  }

  _drawPredictionLines(ctx, state) {
    state.ensurePredictions();
    const drawCurve = (pred, stroke, bgPill, dash, label, preferY) => {
      if (!pred || pred.path.length < 2) return;
      ctx.save();
      ctx.beginPath();
      const p0 = worldToScreen(pred.path[0].x, pred.path[0].y);
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < pred.path.length; i++) {
        const p = worldToScreen(pred.path[i].x, pred.path[i].y);
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.6;
      ctx.setLineDash(dash);
      ctx.stroke();
      ctx.setLineDash([]);

      // High-contrast contact ghost stone if predicted path strikes another granite rock
      if (pred.firstHit) {
        const hp = worldToScreen(pred.firstHit.x, pred.firstHit.y);
        ctx.strokeStyle = 'rgba(186, 62, 24, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, STONE_R * PX_PER_M, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fff5d6';
        ctx.strokeStyle = '#d4581e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Predicted resting ghost ring
      const end = pred.path[pred.path.length - 1];
      const ep = worldToScreen(end.x, end.y);
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, STONE_R * PX_PER_M, 0, Math.PI * 2);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Smart stone-avoiding pill label so text is never occluded by any rock
      if (label) {
        const pos = this._pickClearLabelOffset(ep, state.stones, preferY);
        ctx.font = '800 10.5px Consolas, monospace';
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = bgPill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(pos.x, pos.y - 11, tw, 19, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f8f5ec';
        ctx.textAlign = 'left';
        ctx.fillText(label, pos.x + 6, pos.y + 2);
      }
      ctx.restore();
    };

    drawCurve(state.predSwept, 'rgba(18, 152, 180, 0.94)', 'rgba(12, 34, 44, 0.90)', [8, 5], 'FULL SWEEP', -28);
    drawCurve(state.predNatural, 'rgba(202, 58, 44, 0.94)', 'rgba(38, 16, 16, 0.90)', [5, 5], 'NATURAL', 26);

    const rel = worldToScreen(RELEASE_X, 0);
    this._drawSingleStone(ctx, {
      team: state.currentTurn,
      x: RELEASE_X,
      y: 0,
      angle: state.aim.turn > 0 ? -0.4 : 0.4,
    }, false, 0.96);

    // Crisp turn-direction arc arrow around delivery rock
    ctx.save();
    ctx.strokeStyle = state.currentTurn === TEAM.CINNABAR ? '#d64436' : '#d69c28';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (state.aim.turn > 0) ctx.arc(rel.x, rel.y, 26, -Math.PI * 0.72, Math.PI * 0.25);
    else ctx.arc(rel.x, rel.y, 26, Math.PI * 0.72, -Math.PI * 0.25, true);
    ctx.stroke();
    ctx.restore();
  }

  _drawSkipsBroom(ctx, state) {
    const p = worldToScreen(state.aim.x, state.aim.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    const pulse = 1 + Math.sin(state.clock * 4) * 0.08;

    // Clean aiming reticle cross + ring
    ctx.strokeStyle = 'rgba(217, 164, 60, 0.92)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 16 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Grounded Skip's bamboo broom silhouette
    ctx.fillStyle = 'rgba(16, 28, 36, 0.30)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 12, 4.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.rotate(-0.2);
    ctx.fillStyle = state.currentTurn === TEAM.CINNABAR ? '#ba362a' : '#cc9426';
    ctx.beginPath();
    ctx.roundRect(-11, -4.5, 22, 7.5, 3);
    ctx.fill();
    ctx.strokeStyle = '#f8e6bd';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
    // Bamboo shaft angled upward
    ctx.strokeStyle = '#d8b468';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(24, -30);
    ctx.stroke();
    ctx.restore();
  }

  _drawStones(ctx, state, shotRockId) {
    for (const s of state.stones) {
      if (!s.inPlay) continue;
      this._drawSingleStone(ctx, s, s.id === shotRockId, 1.0);
    }
  }

  _drawSingleStone(ctx, stone, isShotRock, alpha = 1.0) {
    const p = worldToScreen(stone.x, stone.y);
    const r = STONE_R * PX_PER_M;
    const isRed = stone.team === TEAM.CINNABAR;
    const bodyImg = isRed ? this.assets.stoneCinnabar : this.assets.stoneGold;
    const handleImg = isRed ? this.assets.handleCinnabar : this.assets.handleGold;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (isShotRock) {
      ctx.strokeStyle = 'rgba(246, 206, 108, 0.95)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft grounded shadow + subtle cool ice underside reflection
    ctx.fillStyle = 'rgba(14, 34, 46, 0.34)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3.2, p.y + 4.8, r * 1.02, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    if (bodyImg && handleImg) {
      const size = r * 2.18;
      ctx.drawImage(bodyImg, p.x - size * 0.5, p.y - size * 0.5, size, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(stone.angle || 0);
      ctx.drawImage(handleImg, -size * 0.5, -size * 0.5, size, size);
      ctx.restore();
    } else {
      ctx.fillStyle = isRed ? '#c93d30' : '#d9a43c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Articulated overhead sweepers with bent sleeves & individual angled brooms; step clear of impacts
  _drawSweepers(ctx, state) {
    if (state.phase !== 'sliding') return;
    if (state.impactRings.length > 0) return; // keep house collision zone 100% uncluttered during impacts!
    const stone = state.stones.find((s) => s.id === state.activeStoneId && s.inPlay);
    if (!stone || stone.x > TEE_X - 0.65) return;
    const spd = Math.hypot(stone.vx, stone.vy);
    if (spd < 0.14) return;

    const dirX = stone.vx / spd;
    const dirY = stone.vy / spd;
    const perpX = -dirY;
    const perpY = dirX;
    const sweeping = state.sweep.active || state.sweep.intensity > 0.15;
    const osc = sweeping ? Math.sin(state.sweep.phase * 15) : 0;

    const isRed = stone.team === TEAM.CINNABAR;
    const sash = isRed ? '#d44537' : '#e2b144';
    const robe = isRed ? '#223744' : '#2f343e';

    for (const side of [-1, 1]) {
      // Staggered flanking formation: lead sweeper slightly ahead, second sweeper flanking opposite side
      const wx = stone.x + dirX * (0.48 + side * 0.16) + perpX * side * 0.56;
      const wy = stone.y + dirY * (0.48 + side * 0.16) + perpY * side * 0.56;
      const bp = worldToScreen(wx, wy);
      const padWorldX = stone.x + dirX * (0.34 + side * 0.08) + perpX * (osc * 0.13 * side + side * 0.05 + state.sweep.carve * 0.10);
      const padWorldY = stone.y + dirY * (0.34 + side * 0.08) + perpY * (osc * 0.13 * side + side * 0.05 + state.sweep.carve * 0.10);
      const pad = worldToScreen(padWorldX, padWorldY);
      const faceAng = Math.atan2(pad.y - bp.y, pad.x - bp.x);

      ctx.save();
      ctx.fillStyle = 'rgba(14, 30, 40, 0.24)';
      ctx.beginPath();
      ctx.ellipse(bp.x + 3, bp.y + 4, 15, 11, faceAng, 0, Math.PI * 2);
      ctx.fill();

      // Independent angled bamboo shaft extending slightly past grip
      ctx.strokeStyle = '#caa358';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bp.x - Math.cos(faceAng) * 10, bp.y - Math.sin(faceAng) * 10);
      ctx.lineTo(pad.x, pad.y);
      ctx.stroke();

      // Sweeping brush pad
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(Math.atan2(dirY, dirX) + Math.PI * 0.5);
      ctx.fillStyle = sweeping ? '#f3fdff' : '#586c77';
      ctx.beginPath();
      ctx.roundRect(-9, -3, 18, 6, 2);
      ctx.fill();
      ctx.fillStyle = sash;
      ctx.fillRect(-7.5, -1.8, 15, 2.4);
      ctx.restore();

      // Articulated bent winter-robe arms gripping the broom + shoulders + cap
      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.rotate(faceAng);
      ctx.strokeStyle = robe;
      ctx.lineWidth = 4.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -10); ctx.lineTo(6, -11); ctx.lineTo(15, -2);
      ctx.moveTo(-2, 10);  ctx.lineTo(5, 9);   ctx.lineTo(10, 2);
      ctx.stroke();
      ctx.fillStyle = robe;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 8.5, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = sash;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.fillStyle = '#e7dfd0';
      ctx.beginPath();
      ctx.arc(1.5, 0, 6.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b222a';
      ctx.beginPath();
      ctx.arc(2.2, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }
  }

  _drawEffects(ctx, state) {
    for (const r of state.impactRings) {
      const t = r.age / r.duration;
      const p = worldToScreen(r.x, r.y);
      const rad = (0.14 + r.maxR * t) * PX_PER_M;
      ctx.save();
      // Soft feathered outer halo + crisp delicate core shockwave ring
      ctx.strokeStyle = r.fractured
        ? `rgba(246, 212, 118, ${(0.28 * (1 - t)).toFixed(3)})`
        : `rgba(220, 250, 255, ${(0.24 * (1 - t)).toFixed(3)})`;
      ctx.lineWidth = r.fractured ? 5.2 : 3.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = r.fractured
        ? `rgba(252, 224, 138, ${(0.92 * (1 - t)).toFixed(3)})`
        : `rgba(240, 253, 255, ${(0.82 * (1 - t)).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Fine crystalline frost spray shards (crisp small ice splinters, not giant white blobs)
    for (const pt of state.particles) {
      const p = worldToScreen(pt.x, pt.y);
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.gold
        ? `rgba(248, 214, 118, ${a.toFixed(3)})`
        : `rgba(240, 252, 255, ${(a * 0.88).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.min(2.2, pt.size * 0.72), 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle courtyard winter snowfall
    const snowVis = clamp(state.ice.profile.snowfall ?? 0.3, 0.08, 1);
    ctx.fillStyle = `rgba(245, 252, 255, ${(0.22 + snowVis * 0.36).toFixed(3)})`;
    const count = Math.floor(state.snowflakes.length * snowVis);
    for (let i = 0; i < count; i++) {
      const fl = state.snowflakes[i];
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Brass Micrometer Caliper with stone-anchored leader lines that NEVER cross any third stone
  _drawBrassCaliper(ctx, state) {
    const sum = state.lastEndSummary;
    if (!sum || !sum.scoringStones || sum.scoringStones.length === 0) return;

    const btn = worldToScreen(TEE_X, 0);
    const first = sum.scoringStones[0];
    const second = sum.secondTeamStone;
    const otherStones = state.stones.filter((s) => s.inPlay);

    const segDistToPt = (ax, ay, bx, by, px, py) => {
      const dx = bx - ax, dy = by - ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
      return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    };

    ctx.save();
    const drawCaliperArm = (entry, color, rankLabel, preferDir) => {
      const sp = worldToScreen(entry.stone.x, entry.stone.y);
      const radPx = entry.centerDistM * PX_PER_M;
      const ang = Math.atan2(sp.y - btn.y, sp.x - btn.x);

      // Graduated dashed brass arc
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, radPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Solid brass micrometer beam from Button pivot to measured stone edge
      const edgeDist = Math.max(8, radPx - STONE_R * PX_PER_M);
      const ex = btn.x + Math.cos(ang) * edgeDist;
      const ey = btn.y + Math.sin(ang) * edgeDist;
      ctx.strokeStyle = 'rgba(20, 14, 4, 0.55)';
      ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.moveTo(btn.x, btn.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(btn.x, btn.y); ctx.lineTo(ex, ey); ctx.stroke();

      // Jaw tangency tick on stone edge
      const px = -Math.sin(ang), py = Math.cos(ang);
      ctx.beginPath();
      ctx.moveTo(ex - px * 7, ey - py * 7);
      ctx.lineTo(ex + px * 7, ey + py * 7);
      ctx.stroke();

      // Anchor leader from measured stone's own outer rim toward clearest unobstructed quadrant
      const text = `${rankLabel} ${entry.distCm.toFixed(1)} cm`;
      ctx.font = '800 11.5px Consolas, monospace';
      const tw = ctx.measureText(text).width + 14;
      const dirs = [
        preferDir,
        { dx: -155, dy: -96 },
        { dx: 76, dy: -110 },
        { dx: 82, dy: 88 },
        { dx: -165, dy: 92 },
        { dx: 112, dy: 0 },
      ];
      let bestPill = null;
      let bestScore = -Infinity;
      for (const d of dirs) {
        const lx = clamp(sp.x + d.dx, SHEET_X0 + 490, CANVAS_W - tw - 18);
        const ly = clamp(sp.y + d.dy, SHEET_Y0 + 24, SHEET_Y0 + SHEET_WID_M * PX_PER_M - 24);
        const ax = lx + (lx + tw * 0.5 < sp.x ? tw : 0);
        const rimAng = Math.atan2(ly - sp.y, ax - sp.x);
        const sx0 = sp.x + Math.cos(rimAng) * (STONE_R * PX_PER_M + 2);
        const sy0 = sp.y + Math.sin(rimAng) * (STONE_R * PX_PER_M + 2);
        let minClear = Infinity;
        for (const st of otherStones) {
          if (st.id === entry.stone.id) continue;
          const op = worldToScreen(st.x, st.y);
          minClear = Math.min(minClear, segDistToPt(sx0, sy0, ax, ly, op.x, op.y));
          minClear = Math.min(minClear, Math.hypot(lx + tw * 0.5 - op.x, ly - op.y));
        }
        const score = minClear - Math.hypot(ax - sx0, ly - sy0) * 0.12;
        if (score > bestScore) { bestScore = score; bestPill = { lx, ly, ax, sx0, sy0 }; }
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bestPill.sx0, bestPill.sy0);
      ctx.lineTo(bestPill.ax, bestPill.ly);
      ctx.stroke();

      ctx.fillStyle = 'rgba(16, 25, 32, 0.94)';
      ctx.beginPath();
      ctx.roundRect(bestPill.lx, bestPill.ly - 12, tw, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#faf5e8';
      ctx.textAlign = 'left';
      ctx.fillText(text, bestPill.lx + 7, bestPill.ly + 3);
    };

    if (second) {
      drawCaliperArm(second, 'rgba(186, 226, 236, 0.92)', '#2 GOLD', { dx: 78, dy: 72 });
    }
    drawCaliperArm(first, '#f5cc6c', sum.shotTeam === TEAM.CINNABAR ? '#1 RED' : '#1 GOLD', { dx: -158, dy: -92 });

    // Central brass micrometer spindle knob on the Button
    ctx.fillStyle = '#d8a238';
    ctx.beginPath(); ctx.arc(btn.x, btn.y, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#241804'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fff0bc';
    ctx.beginPath(); ctx.arc(btn.x - 1.5, btn.y - 1.5, 3.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawCourtyardDetails(ctx, state) {
    const glowMul = state.ice.profile.lanternGlow ?? 0.95;
    const flicker = 0.95 + Math.sin(state.clock * 3.1) * 0.05;

    // 8 symmetrical warm paper lanterns flanking outer wings (zero overlap with center skip call)
    for (const lp of LANTERN_POSITIONS) {
      const rad = 36 * glowMul * flicker;
      const g = ctx.createRadialGradient(lp.x, lp.y, 3, lp.x, lp.y, rad);
      g.addColorStop(0, 'rgba(255, 224, 140, 0.92)');
      g.addColorStop(0.45, 'rgba(232, 152, 58, 0.36)');
      g.addColorStop(1, 'rgba(232, 152, 58, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fad682';
      ctx.strokeStyle = '#6c3816';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(lp.x, lp.y, 8.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a2212';
      ctx.fillRect(lp.x - 5, lp.y - 12, 10, 2.5);
      ctx.fillRect(lp.x - 4, lp.y + 9.5, 8, 2.5);
    }

    // Expressive gnarled winter plum branches on far courtyard corners (strictly off-sheet)
    const drawPlumBranch = (ox, oy, flipX, flipY) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(flipX, flipY);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#251c20';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(28, 18, 52, -4, 86, 12);
      ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(30, 10);
      ctx.quadraticCurveTo(46, 26, 66, 24);
      ctx.moveTo(54, 4);
      ctx.quadraticCurveTo(68, -6, 80, -4);
      ctx.stroke();

      const blossoms = [
        [24, 9, 4.6], [42, 14, 5.2], [58, 22, 4.4], [68, 6, 5.0], [82, 12, 4.2], [75, -4, 3.8],
      ];
      for (const [bx, by, br] of blossoms) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          ctx.fillStyle = '#cf444e';
          ctx.beginPath();
          ctx.arc(bx + Math.cos(a) * br * 0.55, by + Math.sin(a) * br * 0.55, br * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffe9b8';
        ctx.beginPath();
        ctx.arc(bx, by, br * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawPlumBranch(8, 124, 1, 1);
    drawPlumBranch(1272, 676, -1, -1);
  }

  // Native crisp 2x vector/sprite re-render House Zoom Magnifier (zero blurry pixel upscaling!)
  _drawHouseMagnifier(ctx, state, shotRockId) {
    const lx = 166;
    const ly = 496; // safely inside sheet apron, well clear of bottom rail & lanterns
    const lr = 92;
    const zoom = 1.85;
    const houseCenter = worldToScreen(TEE_X, 0);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.56)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fillStyle = '#c8e4ea';
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(lx, ly, lr - 4, 0, Math.PI * 2);
    ctx.clip();

    // Transform coordinate space so native draw routines render razor-sharp at 1.85x!
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(zoom, zoom);
    ctx.translate(-houseCenter.x, -houseCenter.y);
    this._drawSheetMarkings(ctx, state);
    this._drawBrushTrails(ctx, state);
    this._drawKintsugiCracks(ctx, state);
    this._drawStones(ctx, state, shotRockId);
    this._drawEffects(ctx, state);
    ctx.restore();

    // Subtle convex glass reflection arc
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(lx, ly, lr - 9, -Math.PI * 0.82, -Math.PI * 0.34);
    ctx.stroke();
    ctx.restore();

    // Brass bezel & crisp caption inside sheet boundary
    ctx.save();
    ctx.strokeStyle = '#e8bd62';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(16, 25, 32, 0.94)';
    ctx.strokeStyle = '#d9a43c';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(lx - 66, ly + lr - 13, 132, 21, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 10.5px Consolas, monospace';
    ctx.fillStyle = '#f5cc6c';
    ctx.textAlign = 'center';
    ctx.fillText('HOUSE ZOOM ×1.85', lx, ly + lr + 1);
    ctx.restore();
  }
}
