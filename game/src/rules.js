// SPDX-License-Identifier: MIT
// Authentic World Curling rules: 5-Rock Free Guard Zone enforcement, Hog Line checks,
// micrometer caliper scoring, Hammer handover, and Blank End retention.

import {
  HOG_LINE_X,
  TEE_X,
  HOUSE_R12,
  STONE_R,
  FGZ_ROCK_LIMIT,
  TEAM,
  distToButton,
} from './constants.js';

// A stone touches the house if its center is within 12-ft radius + stone radius (biters count!)
export function isInHouse(stone) {
  if (!stone.inPlay) return false;
  return distToButton(stone) <= HOUSE_R12 + STONE_R;
}

// Free Guard Zone: past the far hog line, short of the tee line, and NOT touching the house
export function isInFreeGuardZone(stone) {
  if (!stone.inPlay) return false;
  return stone.x >= HOG_LINE_X + STONE_R && stone.x < TEE_X && !isInHouse(stone);
}

// Snapshot pre-shot FGZ opponent guards before the 1st..5th rock of an end is delivered
export function captureFgzSnapshot(stones, throwingTeam, stonesThrownBefore) {
  const fgzActive = stonesThrownBefore < FGZ_ROCK_LIMIT;
  if (!fgzActive) return { active: false, protectedIds: [], snapshot: [] };
  const opp = throwingTeam === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
  const protectedIds = stones
    .filter((s) => s.inPlay && s.team === opp && isInFreeGuardZone(s))
    .map((s) => s.id);
  const snapshot = stones.map((s) => ({ ...s }));
  return { active: true, protectedIds, snapshot };
}

// Evaluate Hog Line violation & 5-Rock Free Guard Zone violation after all stones settle
export function enforcePostShotRules(stones, activeStoneId, fgzSnap) {
  const notices = [];

  // 1. Hog Line check on the delivered stone
  const delivered = stones.find((s) => s.id === activeStoneId);
  if (delivered && delivered.inPlay && !delivered.crossedHog) {
    delivered.inPlay = false;
    notices.push('HOG LINE VIOLATION — Stone failed to clear the far hog line and is removed.');
  }

  // 2. 5-Rock Free Guard Zone check: if an opponent's protected guard was removed from play,
  // remove the delivered stone and restore all prior stones to their exact pre-shot positions.
  if (fgzSnap?.active && fgzSnap.protectedIds.length > 0) {
    const violated = fgzSnap.protectedIds.some((pid) => {
      const st = stones.find((s) => s.id === pid);
      return !st || !st.inPlay;
    });
    if (violated) {
      // Restore pre-shot stone state and remove the offending thrown stone
      const restored = fgzSnap.snapshot.map((s) => ({ ...s }));
      stones.length = 0;
      for (const s of restored) stones.push(s);
      notices.push('5-ROCK FREE GUARD ZONE VIOLATION — Guard restored & shooter removed.');
      return { fgzViolation: true, notices };
    }
  }

  return { fgzViolation: false, notices };
}

// Rank all stones currently biting the house from closest to Button outward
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
    .sort((a, b) => a.centerDistM - b.centerDistM);

  if (biting.length === 0) {
    return {
      shotTeam: null,
      points: 0,
      scoringStones: [],
      secondTeamStone: null,
      allHouse: [],
      needsMeasure: false,
    };
  }

  const shotTeam = biting[0].team;
  const scoringStones = [];
  let secondTeamStone = null;
  for (const item of biting) {
    if (item.team === shotTeam) {
      scoringStones.push(item);
    } else {
      secondTeamStone = item;
      break;
    }
  }

  // Brass micrometer caliper activates on any end with stones from both teams or close decision
  const gapCm = secondTeamStone ? Math.abs(secondTeamStone.distCm - biting[0].distCm) : 999;
  const needsMeasure = Boolean(secondTeamStone && gapCm < 85);

  return {
    shotTeam,
    points: scoringStones.length,
    scoringStones,
    secondTeamStone,
    allHouse: biting,
    gapCm,
    needsMeasure,
  };
}

// Official Hammer handover: scoring team gives up Hammer; Blank End (0-0) retains Hammer
export function resolveNextHammer(currentHammer, scoringTeam, points) {
  if (!scoringTeam || points === 0) {
    return { nextHammer: currentHammer, outcomeType: 'blank' };
  }
  const nextHammer = scoringTeam === TEAM.CINNABAR ? TEAM.GOLD : TEAM.CINNABAR;
  const outcomeType = scoringTeam === currentHammer ? 'score' : 'steal';
  return { nextHammer, outcomeType };
}
