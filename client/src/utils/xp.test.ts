import { describe, it, expect } from 'vitest';
import { BlockLabel } from '@freecodecamp/shared/config/blocks';
import {
  buildXpMap,
  calculateXp,
  DAILY_CHALLENGE_XP,
  DEFAULT_CHALLENGE_XP,
  getChallengeXp,
  getLevelProgress,
  getTotalXpForLevel,
  xpMapBlockLabels
} from './xp';

describe('getChallengeXp', () => {
  it('returns the value for a block label', () => {
    expect(getChallengeXp(BlockLabel.quiz)).toBe(25);
    expect(getChallengeXp(BlockLabel.lab)).toBe(100);
  });

  it('returns the default for other block labels and no block label', () => {
    expect(getChallengeXp(BlockLabel.lecture)).toBe(DEFAULT_CHALLENGE_XP);
    expect(getChallengeXp(null)).toBe(DEFAULT_CHALLENGE_XP);
    expect(getChallengeXp()).toBe(DEFAULT_CHALLENGE_XP);
  });
});

describe('getLevelProgress', () => {
  it('levels up exactly at the XP needed for each level', () => {
    for (let level = 1; level <= 100; level++) {
      const xp = getTotalXpForLevel(level);
      expect(getLevelProgress(xp).level).toBe(level);
      expect(getLevelProgress(xp - 1).level).toBe(Math.max(level - 1, 1));
    }
  });

  it('returns the progress towards the next level', () => {
    expect(getLevelProgress(0)).toEqual({
      level: 1,
      xpIntoLevel: 0,
      xpForNextLevel: 50
    });
    expect(getLevelProgress(175)).toEqual({
      level: 3,
      xpIntoLevel: 25,
      xpForNextLevel: 150
    });
  });
});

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
  it('adds up the XP for completed challenges and daily challenges', () => {
    const xpMap = new Map([['lab-id', 50]]);

    expect(
      calculateXp(
        [{ id: 'lab-id' }, { id: 'old-id' }],
        [{ id: 'daily-1' }, { id: 'daily-2' }],
        xpMap
      )
    ).toBe(50 + DEFAULT_CHALLENGE_XP + 2 * DAILY_CHALLENGE_XP);
  });
});
