import { describe, it, expect } from 'vitest';
import { BlockLabel } from '@freecodecamp/shared/config/blocks';
import {
  DAILY_CHALLENGE_XP,
  DEFAULT_CHALLENGE_XP,
  getChallengeXp
} from '@freecodecamp/shared/utils/xp';
import {
  buildXpMap,
  calculateXp,
  getXpForChallengeId,
  xpMapBlockLabels
} from './xp';

describe('xpMapBlockLabels', () => {
  it('lists every block label worth more than the default', () => {
    const labelsAboveDefault = Object.values(BlockLabel).filter(
      label => getChallengeXp(label) !== DEFAULT_CHALLENGE_XP
    );

    expect([...xpMapBlockLabels].sort()).toEqual(labelsAboveDefault.sort());
  });
});

describe('buildXpMap', () => {
  const nodes = [
    { challenge: { id: 'lab-id', blockLabel: BlockLabel.lab } },
    { challenge: { id: 'quiz-id', blockLabel: BlockLabel.quiz } },
    { challenge: { id: 'lecture-id', blockLabel: BlockLabel.lecture } },
    { challenge: { id: 'old-id', blockLabel: null } }
  ];

  it('maps challenges worth more than the default to their XP', () => {
    const xpMap = buildXpMap(nodes);

    expect(xpMap.get('lab-id')).toBe(getChallengeXp(BlockLabel.lab));
    expect(xpMap.get('quiz-id')).toBe(getChallengeXp(BlockLabel.quiz));
  });

  it('leaves out challenges worth the default', () => {
    const xpMap = buildXpMap(nodes);

    expect(xpMap.has('lecture-id')).toBe(false);
    expect(xpMap.has('old-id')).toBe(false);
    expect(xpMap.size).toBe(2);
  });

  it('keeps one entry for a challenge listed in more than one superblock', () => {
    const xpMap = buildXpMap([nodes[0], nodes[0]]);

    expect(xpMap.size).toBe(1);
  });
});

describe('getXpForChallengeId', () => {
  const xpMap = new Map([['lab-id', 50]]);

  it('returns the XP for a challenge in the map', () => {
    expect(getXpForChallengeId(xpMap, 'lab-id')).toBe(50);
  });

  it('returns the default for any other challenge', () => {
    expect(getXpForChallengeId(xpMap, 'unknown-id')).toBe(DEFAULT_CHALLENGE_XP);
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
