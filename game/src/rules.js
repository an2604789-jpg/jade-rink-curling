// SPDX-License-Identifier: MIT
// World Curling rules: single-source end/hammer derivation, board validation,
// 5-Rock Free Guard Zone, Hog Line checks, and dead-tie-aware micrometer scoring.

import {
  HOG_LINE_X,
  TEE_X,
  HOUSE_R12,
  STONE_R,
  FGZ_ROCK_LIMIT,
  STONES_PER_TEAM,
  TEAM,
  TIE_EPS_M,
  distToButton,
} from './constants.js';

export function deriveEndState(scores, totalEnds, stonesThrown = 0, startingHammer = TEAM.CINNABAR) {
  const rArr = scores?.cinnabar ?? [];
  const gArr = scores?.gold ?? [];
  if (rArr.length !== gArr.length) {
    return { valid: false, error: 'Score history length mismatch between teams.' };
  }
  let hammer = startingHammer;
  for (let i = 0; i < rArr.length; i++) {
    const r = rArr[i];
    const g = gArr[i];
    if (r < 0 || g < 0 || !Number.isInteger(r) || !Number.isInteger(g)) {
      return { valid: false, error: `End ${i + 1} has invalid negative or fractional score.` };
    }
    if (r > 0 && g > 0) {
      return { valid: false, error: `End ${i + 1} illegal: both teams scored (${r} and ${g}).` };
    }
    const scorer = r > 0 ? TEAM.CINNABAR : g > 0 ? TEAM.GOLD : null;
    hammer = resolveNextHammer(hammer, scorer, Math.max(r, g)).nextHammer;
  }
  if (stonesThrown < 0 || stonesThrown > STONES_PER_TEAM * 2) {
    return { valid: false, error: `Invalid stonesThrown count: ${stonesThrown}.` };
  }
  const currentEnd = rArr.length + 1;
  const nonHammer = hammer === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
  const currentTurn = stonesThrown % 2 === 0 ? nonHammer : hammer;
  const nonHammerThrown = Math.ceil(stonesThrown / 2);
  const hammerThrown = Math.floor(stonesThrown / 2);
  const cinnabarThrown = hammer === TEAM.CINNABAR ? hammerThrown : nonHammerThrown;
  const goldThrown = hammer === TEAM.GOLD ? hammerThrown : nonHammerThrown;
  return {
    valid: true,
    currentEnd,
    hammer,
    nonHammer,
    currentTurn,
    cinnabarThrown,
    goldThrown,
    cinnabarRemaining: Math.max(0, STONES_PER_TEAM - cinnabarThrown),
    goldRemaining: Math.max(0, STONES_PER_TEAM - goldThrown),
    fgzActive: stonesThrown < FGZ_ROCK_LIMIT,
    isExtraEnd: currentEnd > totalEnds,
  };
}

export function validateBoardState(state, startingHammer = TEAM.CINNABAR) {
  const isPostEnd = state.phase === 'end_measure' || state.phase === 'match_over';
  if (isPostEnd) {
    const completed = state.scores.cinnabar.length;
    const dDone = deriveEndState(
      { cinnabar: state.scores.cinnabar.slice(0, completed), gold: state.scores.gold.slice(0, completed) },
      state.totalEnds,
      0,
      startingHammer,
    );
    if (!dDone.valid) return dDone;
    if (state.hammer !== dDone.hammer) {
      return { valid: false, error: `Post-end hammer mismatch: got ${state.hammer}, expected ${dDone.hammer}.` };
    }
    return { valid: true, derived: dDone };
  }
  const d = deriveEndState(state.scores, state.totalEnds, state.stonesThrownInEnd, startingHammer);
  if (!d.valid) return d;
  if (state.currentEnd !== d.currentEnd) {
    return { valid: false, error: `End mismatch: got ${state.currentEnd}, expected ${d.currentEnd}.` };
  }
  if (state.hammer !== d.hammer) {
    return { valid: false, error: `Hammer mismatch: got ${state.hammer}, expected ${d.hammer}.` };
  }
  if ((state.phase === 'aim' || state.phase === 'ai_think') && state.currentTurn !== d.currentTurn) {
    return { valid: false, error: `Turn mismatch at stone ${state.stonesThrownInEnd + 1}: got ${state.currentTurn}, expected ${d.currentTurn}.` };
  }
  const liveRed = state.stones.filter((s) => s.inPlay && s.team === TEAM.CINNABAR).length;
  const liveGold = state.stones.filter((s) => s.inPlay && s.team === TEAM.GOLD).length;
  if (liveRed > d.cinnabarThrown || liveGold > d.goldThrown) {
    return { valid: false, error: `Live stones (${liveRed}R/${liveGold}G) exceed thrown (${d.cinnabarThrown}R/${d.goldThrown}G).` };
  }
  if (liveRed + liveGold > state.stonesThrownInEnd) {
    return { valid: false, error: 'Total live stones exceed stonesThrownInEnd.' };
  }
  return { valid: true, derived: d };
}

export function enforcePostShotRules(stones, activeStoneId, fgzSnap) {
  const notices = [];
  const delivered = stones.find((s) => s.id === activeStoneId);
  if (delivered && delivered.inPlay && !delivered.crossedHog) {
    delivered.inPlay = false;
    notices.push('HOG LINE VIOLATION — Stone failed to clear hog line and is removed.');
  }
  if (fgzSnap?.active && fgzSnap.protectedIds.length > 0) {
    const violated = fgzSnap.protectedIds.some((pid) => {
      const st = stones.find((s) => s.id === pid);
      return !st || !st.inPlay;
    });
    if (violated) {
      const restored = fgzSnap.snapshot.map((s) => ({ ...s }));
      stones.length = 0;
      for (const s of restored) stones.push(s);
      notices.push('5-ROCK FGZ VIOLATION — Guard restored & shooter removed.');
      return { fgzViolation: true, notices };
    }
  }
  return { fgzViolation: false, notices };
}

export function evaluateHouseStandings(stones) {
  const biting = stones
    .filter((s) => isInHouse(s))
    .map((s) => ({
      stone: s,
      team: s.team,
      centerDistM: distToButton(s),
      edgeDistCm: Math.max(0, (distToButton(s) - STONE_R) * 100),
      distCm: distToButton(s) * 100,
    }))
    .sort((a, b) => (a.centerDistM - b.centerDistM) || (a.stone.id - b.stone.id));

  if (biting.length === 0) {
    return {
      shotTeam: null,
      points: 0,
      isTieMeasure: false,
      scoringStones: [],
      decidingStone: null,
      decidingRank: 0,
      secondTeamStone: null,
      secondRank: null,
      allHouse: [],
      gapCm: 999,
      needsMeasure: false,
    };
  }

  const first = biting[0];
  const oppBest = biting.find((item) => item.team !== first.team) || null;
  if (oppBest && Math.abs(oppBest.centerDistM - first.centerDistM) <= TIE_EPS_M) {
    return {
      shotTeam: null,
      points: 0,
      isTieMeasure: true,
      tiedStones: [first, oppBest],
      scoringStones: [],
      decidingStone: first,
      decidingRank: 1,
      secondTeamStone: oppBest,
      secondRank: 1,
      allHouse: biting,
      gapCm: 0,
      needsMeasure: true,
    };
  }

  const scoringStones = [];
  for (const item of biting) {
    if (item.team === first.team && (!oppBest || item.centerDistM < oppBest.centerDistM - TIE_EPS_M)) {
      scoringStones.push(item);
    } else {
      break;
    }
  }
  const decidingStone = scoringStones[scoringStones.length - 1];
  const decidingRank = scoringStones.length;
  const secondRank = oppBest ? scoringStones.length + 1 : null;
  const gapCm = oppBest ? Math.abs(oppBest.distCm - decidingStone.distCm) : 999;
  const needsMeasure = Boolean(oppBest && gapCm < 85);

  return {
    shotTeam: first.team,
    points: scoringStones.length,
    isTieMeasure: false,
    scoringStones,
    decidingStone,
    decidingRank,
    secondTeamStone: oppBest,
    secondRank,
    allHouse: biting,
    gapCm,
    needsMeasure,
  };
}

export function resolveNextHammer(currentHammer, scoringTeam, points) {
  if (!scoringTeam || points === 0) {
    return { nextHammer: currentHammer, outcomeType: 'blank' };
  }
  const nextHammer = scoringTeam === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
  return { nextHammer, outcomeType: scoringTeam === currentHammer ? 'score' : 'steal' };
}

export function isInHouse(stone) {
  return Boolean(stone.inPlay && distToButton(stone) <= HOUSE_R12 + STONE_R);
}

export function isInFreeGuardZone(stone) {
  return Boolean(stone.inPlay && stone.x >= HOG_LINE_X + STONE_R && stone.x < TEE_X && !isInHouse(stone));
}

export function captureFgzSnapshot(stones, throwingTeam, stonesThrownBefore) {
  if (stonesThrownBefore >= FGZ_ROCK_LIMIT) return { active: false, protectedIds: [], snapshot: [] };
  const opp = throwingTeam === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
  const protectedIds = stones.filter((s) => s.inPlay && s.team === opp && isInFreeGuardZone(s)).map((s) => s.id);
  return { active: true, protectedIds, snapshot: stones.map((s) => ({ ...s })) };
}
