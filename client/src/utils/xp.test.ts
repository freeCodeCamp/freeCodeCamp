import { describe, it, expect } from 'vitest';
import { BlockLabel } from '@freecodecamp/shared/config/blocks';
import {
  DAILY_CHALLENGE_XP,
  DEFAULT_CHALLENGE_XP,
  getChallengeXp
} from '@freecodecamp/shared/utils/xp';
import { buildXpMap, calculateXp, xpMapBlockLabels } from './xp';

describe('xpMapBlockLabels', () => {
  it('lists every block label worth more than the default', () => {
    const labelsAboveDefault = Object.values(BlockLabel).filter(
      label => getChallengeXp(label) !== DEFAULT_CHALLENGE_XP
    );

    expect([...xpMapBlockLabels].sort()).toEqual(labelsAboveDefault.sort());
  });
});

describe('buildXpMap', () => {
  it('only keeps challenges worth more than the default', () => {
    const xpMap = buildXpMap([
      { challenge: { id: 'lab-id', blockLabel: BlockLabel.lab } },
      { challenge: { id: 'quiz-id', blockLabel: BlockLabel.quiz } },
      { challenge: { id: 'lecture-id', blockLabel: BlockLabel.lecture } },
      { challenge: { id: 'old-id', blockLabel: null } }
    ]);

    expect(xpMap).toEqual(
      new Map([
        ['lab-id', getChallengeXp(BlockLabel.lab)],
        ['quiz-id', getChallengeXp(BlockLabel.quiz)]
      ])
    );
  });
});

describe('calculateXp', () => {
  const xpMap = new Map([['lab-id', 50]]);

  it('returns 0 with no completions', () => {
    expect(calculateXp([], [], xpMap)).toBe(0);
  });

  it('adds the XP for each completed challenge', () => {
    const completedChallenges = [{ id: 'lab-id' }, { id: 'old-id' }];

    expect(calculateXp(completedChallenges, [], xpMap)).toBe(
      50 + DEFAULT_CHALLENGE_XP
    );
  });

  it('adds the XP for each completed daily challenge', () => {
    const completedDailyCodingChallenges = [
      { id: 'daily-1' },
      { id: 'daily-2' }
    ];

    expect(calculateXp([], completedDailyCodingChallenges, xpMap)).toBe(
      2 * DAILY_CHALLENGE_XP
    );
  });
});
