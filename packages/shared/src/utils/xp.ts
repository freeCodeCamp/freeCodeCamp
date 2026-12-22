import { BlockLabel } from '../config/blocks.js';

// XP is calculated from completedChallenges. So changing these values
// updates everyone's XP. Avoid lowering them, or users will see their
// XP go down.
export const DEFAULT_CHALLENGE_XP = 5;
export const DAILY_CHALLENGE_XP = 15;

// Everything else gets the default.
const xpByBlockLabel: Partial<Record<BlockLabel, number>> = {
  [BlockLabel.quiz]: 25,
  [BlockLabel.lab]: 100,
  [BlockLabel.exam]: 500
};

export function getChallengeXp(blockLabel?: BlockLabel | null): number {
  if (!blockLabel) return DEFAULT_CHALLENGE_XP;
  return xpByBlockLabel[blockLabel] ?? DEFAULT_CHALLENGE_XP;
}

// Each level costs 50 XP more than the one before: level 2 needs 50 XP total,
// level 3 needs 150, etc.
const LEVEL_XP_STEP = 50;

export function getTotalXpForLevel(level: number): number {
  return (LEVEL_XP_STEP / 2) * level * (level - 1);
}

export function getLevelProgress(xp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
} {
  let level = 1;
  while (getTotalXpForLevel(level + 1) <= xp) level++;
  return {
    level,
    xpIntoLevel: xp - getTotalXpForLevel(level),
    xpForNextLevel: getTotalXpForLevel(level + 1) - getTotalXpForLevel(level)
  };
}
