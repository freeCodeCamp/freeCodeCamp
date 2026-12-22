import { BlockLabel } from '../config/blocks.js';

// XP is calculated from a user's completion history, not stored, so changing
// these values updates everyone's XP. Avoid lowering them, or users will see
// their XP go down.
export const DEFAULT_CHALLENGE_XP = 5;
export const DAILY_CHALLENGE_XP = 15;

const xpByBlockLabel: Partial<Record<BlockLabel, number>> = {
  [BlockLabel.lecture]: 5,
  [BlockLabel.workshop]: 5,
  [BlockLabel.review]: 5,
  [BlockLabel.warmup]: 5,
  [BlockLabel.learn]: 5,
  [BlockLabel.practice]: 5,
  [BlockLabel.quiz]: 25,
  [BlockLabel.lab]: 100,
  [BlockLabel.exam]: 500
};

// Older curriculum has no block label, so it gets the default.
export function getChallengeXp(blockLabel?: BlockLabel | null): number {
  if (!blockLabel) return DEFAULT_CHALLENGE_XP;
  return xpByBlockLabel[blockLabel] ?? DEFAULT_CHALLENGE_XP;
}

export function getDailyChallengeXp(): number {
  return DAILY_CHALLENGE_XP;
}
